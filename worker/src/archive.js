// Private R2 Markdown sidecar archiver and 2-version snapshot retention job.
// Designed to run ONLY on authenticated /__ops routes (never inside the 10ms
// watcher cron) so free-plan CPU and 50-subrequest limits are never threatened.
//
// Key layout under the existing SNAPSHOTS R2 bucket:
//   snapshots/<urlHash>/<contentHash>.html       (written by watcher runCheck)
//   snapshots/<urlHash>/<contentHash>.md         (Markdown sidecar)
//   snapshots/<urlHash>/<contentHash>.meta.json  (provenance metadata)

const SNAPSHOT_HTML_RE = /^(snapshots\/[0-9a-f]{64}\/)([0-9a-f]{64})\.html$/;
const SNAPSHOT_ANY_RE = /^(snapshots\/[0-9a-f]{64}\/)([0-9a-f]{64})\.(html|md|meta\.json)$/;
const MAX_ARCHIVE_BATCH = 8;
const MAX_PRUNE_BATCH = 15;
const MAX_DIRECT_MD_BYTES = 512 * 1024;
const MS_PER_DAY = 86_400_000;

async function sha256Hex(str) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function sidecarKeys(htmlKey) {
  const m = SNAPSHOT_HTML_RE.exec(String(htmlKey ?? ''));
  if (!m) return null;
  const [, prefix, contentHash] = m;
  return {
    prefix,
    contentHash,
    htmlKey,
    mdKey: `${prefix}${contentHash}.md`,
    metaKey: `${prefix}${contentHash}.meta.json`,
  };
}

function decodeEntities(text) {
  return text
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, n) => {
      const code = Number(n);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    });
}

function stripTags(html) {
  return decodeEntities(html.replace(/<[^>]+>/g, '')).replace(/[ \t]+/g, ' ').trim();
}

// Lightweight, deterministic HTML-to-Markdown converter for legal pages.
// Keeps headings, paragraphs, lists, blockquotes, links, and simple tables
// while stripping scripts, styles, SVGs, and page chrome.
export function htmlToMarkdown(html) {
  if (typeof html !== 'string' || !html.trim()) return '';
  let s = html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style|noscript|svg|nav|header|footer|aside|template)\b[^>]*>[\s\S]*?<\/\1>/gi, '\n');

  // Tables -> GFM rows
  s = s.replace(/<table\b[^>]*>([\s\S]*?)<\/table>/gi, (_, tableHtml) => {
    const rows = [];
    const rowRe = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi;
    let rm;
    while ((rm = rowRe.exec(tableHtml)) !== null) {
      const cells = [];
      const cellRe = /<(t[hd])\b[^>]*>([\s\S]*?)<\/\1>/gi;
      let cm;
      while ((cm = cellRe.exec(rm[1])) !== null) {
        cells.push(stripTags(cm[2]).replace(/\|/g, '\\|'));
      }
      if (cells.length) rows.push(cells);
    }
    if (!rows.length) return '\n';
    const cols = Math.max(...rows.map((r) => r.length));
    const pad = (r) => Array.from({ length: cols }, (_, i) => r[i] ?? '');
    const lines = [
      `| ${pad(rows[0]).join(' | ')} |`,
      `| ${Array(cols).fill('---').join(' | ')} |`,
      ...rows.slice(1).map((r) => `| ${pad(r).join(' | ')} |`),
    ];
    return `\n\n${lines.join('\n')}\n\n`;
  });

  // Links -> [text](href)
  s = s.replace(/<a\b[^>]*href\s*=\s*(?:"([^"]*)"|'([^']*)')[^>]*>([\s\S]*?)<\/a>/gi, (_, h1, h2, inner) => {
    const href = (h1 ?? h2 ?? '').trim();
    const label = stripTags(inner);
    if (!label) return '';
    if (!href || href.startsWith('javascript:') || href.startsWith('#')) return label;
    return `[${label}](${href})`;
  });

  // Headings
  for (let level = 1; level <= 6; level++) {
    const hashes = '#'.repeat(level);
    const re = new RegExp(`<h${level}\\b[^>]*>([\\s\\S]*?)<\\/h${level}>`, 'gi');
    s = s.replace(re, (_, inner) => {
      const text = stripTags(inner);
      return text ? `\n\n${hashes} ${text}\n\n` : '\n';
    });
  }

  // Blockquotes
  s = s.replace(/<blockquote\b[^>]*>([\s\S]*?)<\/blockquote>/gi, (_, inner) => {
    const text = stripTags(inner);
    return text ? `\n\n> ${text.replace(/\n+/g, '\n> ')}\n\n` : '\n';
  });

  // List items, paragraphs, line breaks, horizontal rules
  s = s
    .replace(/<li\b[^>]*>([\s\S]*?)<\/li>/gi, (_, inner) => {
      const text = stripTags(inner);
      return text ? `\n- ${text}` : '';
    })
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<hr\s*\/?>/gi, '\n\n---\n\n')
    .replace(/<\/(p|div|section|article|main|ul|ol|dl|dt|dd)>/gi, '\n\n')
    .replace(/<[^>]+>/g, '');

  return decodeEntities(s)
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n[ \t]+/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

// Convert existing R2 raw HTML snapshots into .md + .meta.json sidecars.
export async function archiveMarkdownBatch(env, { limit = MAX_ARCHIVE_BATCH, now = new Date().toISOString() } = {}) {
  const cap = Math.max(1, Math.min(MAX_ARCHIVE_BATCH, Number(limit) || MAX_ARCHIVE_BATCH));
  const state = await env.WATCH_STATE.get('watcher', 'json');
  if (!state?.entries) {
    return { processed: 0, remaining: 0, errors: 0, subrequests: 0 };
  }

  const pending = Object.entries(state.entries)
    .filter(([, e]) => e.seen && e.hash && e.lastSnapshotKey && e.archivedMdHash !== e.hash && sidecarKeys(e.lastSnapshotKey))
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));

  const batch = pending.slice(0, cap);
  let processed = 0;
  let errors = 0;
  let subrequests = 0;
  const encoder = new TextEncoder();

  for (const [url, entry] of batch) {
    const keys = sidecarKeys(entry.lastSnapshotKey);
    try {
      const obj = await env.SNAPSHOTS.get(keys.htmlKey);
      subrequests++;
      if (!obj) {
        errors++;
        continue;
      }
      const html = await obj.text();
      const markdown = htmlToMarkdown(html);
      const mdBytes = encoder.encode(markdown);
      const meta = {
        url,
        contentHash: keys.contentHash,
        htmlKey: keys.htmlKey,
        mdKey: keys.mdKey,
        archivedAt: now,
        fetchMethod: 'worker-html-snapshot',
        htmlBytes: encoder.encode(html).byteLength,
        mdBytes: mdBytes.byteLength,
        etag: entry.etag ?? null,
        lastModified: entry.lastModified ?? null,
      };
      await env.SNAPSHOTS.put(keys.mdKey, mdBytes, {
        httpMetadata: { contentType: 'text/markdown; charset=utf-8' },
      });
      subrequests++;
      await env.SNAPSHOTS.put(keys.metaKey, encoder.encode(JSON.stringify(meta, null, 2)), {
        httpMetadata: { contentType: 'application/json; charset=utf-8' },
      });
      subrequests++;
      entry.archivedMdHash = entry.hash;
      entry.lastMdKey = keys.mdKey;
      processed++;
    } catch {
      errors++;
    }
  }

  if (processed > 0) {
    await env.WATCH_STATE.put('watcher', JSON.stringify(state));
  }

  const remaining = Object.values(state.entries)
    .filter((e) => e.seen && e.hash && e.lastSnapshotKey && e.archivedMdHash !== e.hash && sidecarKeys(e.lastSnapshotKey))
    .length;

  return { processed, remaining, errors, subrequests };
}

// Direct sidecar ingestion for offline 4-tier fetchers (native-md, keenable, firecrawl, browser)
// so JS-rendered legal pages get clean Markdown in the same private R2 layout.
export async function archiveDirectMarkdown(env, { url, markdown, contentHash = null, fetchMethod = 'external', effectiveDate = null, now = new Date().toISOString() }) {
  if (typeof url !== 'string' || !url.startsWith('https://')) {
    throw new Error('url must be an https URL');
  }
  if (typeof markdown !== 'string' || !markdown.trim()) {
    throw new Error('markdown must be a non-empty string');
  }
  const encoder = new TextEncoder();
  const mdBytes = encoder.encode(markdown);
  if (mdBytes.byteLength > MAX_DIRECT_MD_BYTES) {
    throw new Error(`markdown exceeds ${MAX_DIRECT_MD_BYTES} bytes`);
  }

  const urlHash = await sha256Hex(url);
  const resolvedHash = typeof contentHash === 'string' && /^[0-9a-f]{64}$/.test(contentHash)
    ? contentHash
    : await sha256Hex(markdown.trim());
  const prefix = `snapshots/${urlHash}/`;
  const mdKey = `${prefix}${resolvedHash}.md`;
  const metaKey = `${prefix}${resolvedHash}.meta.json`;
  const meta = {
    url,
    contentHash: resolvedHash,
    htmlKey: null,
    mdKey,
    archivedAt: now,
    fetchMethod,
    effectiveDate: effectiveDate ?? null,
    mdBytes: mdBytes.byteLength,
  };

  await env.SNAPSHOTS.put(mdKey, mdBytes, {
    httpMetadata: { contentType: 'text/markdown; charset=utf-8' },
  });
  await env.SNAPSHOTS.put(metaKey, encoder.encode(JSON.stringify(meta, null, 2)), {
    httpMetadata: { contentType: 'application/json; charset=utf-8' },
  });

  return { url, urlHash, contentHash: resolvedHash, mdKey, metaKey, mdBytes: mdBytes.byteLength };
}

// Weekly 2-version retention job (current + newest previous per URL).
// Groups .html / .md / .meta.json siblings by contentHash so they are kept or
// deleted atomically. Unreported events' hashes are always protected.
export async function pruneSnapshots(env, {
  keep = 2,
  staleDays = 90,
  limit = MAX_PRUNE_BATCH,
  cursor = 0,
  dryRun = false,
  now = Date.now(),
} = {}) {
  const keepCount = Math.max(1, Math.min(10, Number(keep) || 2));
  const cap = Math.max(1, Math.min(MAX_PRUNE_BATCH, Number(limit) || MAX_PRUNE_BATCH));
  const start = Math.max(0, Number(cursor) || 0);
  const state = await env.WATCH_STATE.get('watcher', 'json');
  if (!state?.entries) {
    return {
      dryRun: Boolean(dryRun),
      prefixesChecked: 0,
      versionsKept: 0,
      objectsDeleted: 0,
      nextCursor: 0,
      done: true,
      totalPrefixes: 0,
      errors: 0,
    };
  }

  // Build protected hashes per URL from unreported events so no pending diff loses its snapshot.
  const protectedByUrl = new Map();
  for (const ev of state.events ?? []) {
    if (ev.reported) continue;
    if (!protectedByUrl.has(ev.url)) protectedByUrl.set(ev.url, new Set());
    if (ev.oldHash) protectedByUrl.get(ev.url).add(ev.oldHash);
    if (ev.newHash) protectedByUrl.get(ev.url).add(ev.newHash);
  }

  const allUrls = Object.keys(state.entries).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const slice = allUrls.slice(start, start + cap);
  let prefixesChecked = 0;
  let versionsKept = 0;
  let objectsDeleted = 0;
  let errors = 0;

  for (const url of slice) {
    const entry = state.entries[url];
    const urlHash = await sha256Hex(url);
    const prefix = `snapshots/${urlHash}/`;
    const protectedHashes = new Set(protectedByUrl.get(url) ?? []);

    const staleTimestamp = entry?.stale ? (entry.staleSince || entry.checkedAt) : null;
    const staleAt = staleTimestamp ? Date.parse(staleTimestamp) : NaN;
    const expiredStale = Number.isFinite(staleAt) && (now - staleAt) >= staleDays * MS_PER_DAY;
    if (!expiredStale && entry?.hash) protectedHashes.add(entry.hash);

    try {
      const listed = await env.SNAPSHOTS.list({ prefix });
      prefixesChecked++;
      const groups = new Map();
      for (const obj of listed?.objects ?? []) {
        const m = SNAPSHOT_ANY_RE.exec(obj.key);
        if (!m) continue;
        const hash = m[2];
        const uploadedMs = obj.uploaded ? new Date(obj.uploaded).getTime() : 0;
        if (!groups.has(hash)) groups.set(hash, { hash, keys: [], latestUpload: uploadedMs });
        const g = groups.get(hash);
        g.keys.push(obj.key);
        if (uploadedMs > g.latestUpload) g.latestUpload = uploadedMs;
      }

      const toKeep = new Set();
      for (const h of protectedHashes) {
        if (groups.has(h)) toKeep.add(h);
      }

      if (!expiredStale) {
        const candidates = [...groups.values()]
          .filter((g) => !toKeep.has(g.hash))
          .sort((a, b) => b.latestUpload - a.latestUpload);
        for (const c of candidates) {
          if (toKeep.size >= keepCount) break;
          toKeep.add(c.hash);
        }
      }

      versionsKept += toKeep.size;
      const deleteKeys = [];
      for (const [hash, g] of groups.entries()) {
        if (!toKeep.has(hash)) deleteKeys.push(...g.keys);
      }

      if (deleteKeys.length) {
        if (!dryRun) {
          await env.SNAPSHOTS.delete(deleteKeys);
        }
        objectsDeleted += deleteKeys.length;
      }
    } catch {
      errors++;
    }
  }

  const nextCursor = start + slice.length;
  const done = nextCursor >= allUrls.length;
  return {
    dryRun: Boolean(dryRun),
    prefixesChecked,
    versionsKept,
    objectsDeleted,
    nextCursor: done ? 0 : nextCursor,
    done,
    totalPrefixes: allUrls.length,
    errors,
  };
}
