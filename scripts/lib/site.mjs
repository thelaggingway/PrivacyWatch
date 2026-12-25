// Site-level pages generated at build. Pure functions: rows in, strings out. No I/O.
//
// - renderHome: the Directory home page (one line per provider family, grouped by
//   category), static HTML so agents read it without running JavaScript.
// - renderLlmsTxt: /llms.txt (https://llmstxt.org) — a hand-written intro plus a
//   generated list of every surface, linking to its Markdown brief.
// - renderBriefMarkdown: /p/{id}.md — the Markdown twin of each brief page.
// - renderNotFound: /404.html, so unknown URLs return a real 404.

import { logoMap } from './logos.mjs';
import {
  SITE, RATING, STYLE, THEME_SCRIPT, THEME_JS, HEADER,
  escapeHtml, plainEnglish, formatDate, jsonLd, GAP_SEVERITY, LIST_TYPE_LABEL,
} from './briefs.mjs';
import { socialMeta, selectDirectoryCard, DEFAULT_DIRECTORY_CARD } from './social.mjs';

export const CATEGORY_ORDER = ['US Frontier', 'Chinese', 'Inference', 'Coding Tools'];

// ── One-line gist from the structured fields ─────────────────────────────────

const TRAIN = {
  off: 'No training by default', on: 'Trains by default', permitted: 'Terms allow training',
  'opt-in': 'Trains only if you opt in', 'tier-dependent': 'Training depends on plan',
  silent: 'Training not stated', conflicting: 'Documents conflict on training',
};
const KEEP = {
  none: () => 'not stored', transient: () => 'not stored after the request',
  fixed: (row) => `kept ${row.retention.days} days`, 'until-deleted': () => 'kept until you delete it',
  indefinite: () => 'kept indefinitely', silent: () => 'retention not stated',
};
const ZDR = {
  default: 'ZDR by default', 'self-serve': 'ZDR self-serve', approval: 'ZDR on approval',
  enterprise: 'ZDR on Enterprise only', none: 'no ZDR', silent: 'ZDR not stated',
};
const ZDR_ORDER = Object.keys(ZDR);

export function gist(row) {
  const parts = [
    TRAIN[row.training?.default],
    KEEP[row.retention?.kind]?.(row),
    ZDR[row.zdr?.access],
  ].filter(Boolean);
  return parts.join(', ');
}

// Families are rows sharing a name within one category, in providers.json order.
export function families(providers) {
  const byKey = new Map();
  for (const p of providers) {
    const key = `${p.categoryLabel}\u0000${p.name}`;
    if (!byKey.has(key)) byKey.set(key, { name: p.name, category: p.categoryLabel, rows: [] });
    byKey.get(key).rows.push(p);
  }
  return [...byKey.values()].sort((a, b) =>
    (CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category)) ||
    a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }));
}

function familyGist(fam) {
  if (fam.rows.length === 1) return gist(fam.rows[0]);
  const trainings = new Set(fam.rows.map((r) => r.training?.default));
  if (trainings.size === 1) {
    const best = fam.rows.map((r) => r.zdr?.access).sort((a, b) => ZDR_ORDER.indexOf(a) - ZDR_ORDER.indexOf(b))[0];
    const scope = fam.rows.length === 2 ? 'both' : `all ${fam.rows.length}`;
    return `${TRAIN[fam.rows[0].training?.default]} on ${scope}; ${ZDR[best]}`;
  }
  const lower = (s) => s.charAt(0).toLowerCase() + s.slice(1);
  return fam.rows.map((r) => `${r.surface}: ${lower(TRAIN[r.training?.default] ?? 'training not stated')}`).join('; ');
}

// ── Shared HTML bits ──────────────────────────────────────────────────────────

const attr = escapeHtml;
const RATING_ORDER = ['clean', 'guarded', 'caution', 'high-risk', 'unverified'];

// Every rating, as the legend shows it. Kept in sync with README "Rating system".
export const RATING_LEGEND = [
  ['clean', '#16a34a', 'Clean — training off, ZDR available'],
  ['guarded', '#ca8a04', 'Guarded — safe with caveats'],
  ['caution', '#ea580c', 'Caution — training on, vague retention, or opaque docs'],
  ['high-risk', '#dc2626', 'High Risk — training on with a weak opt-out, a breach, or a government ban'],
  ['unverified', '#94a3b8', 'Unverified — docs never address API data'],
];
const DOT = Object.fromEntries(RATING_LEGEND.map(([k, c]) => [k, c]));

function badge(rating) {
  const r = RATING[rating];
  const cls = r ? rating : 'unverified';
  return `<span class="badge badge-${cls}">${r ? `${r.emoji} ${r.label}` : escapeHtml(rating)}</span>`;
}

function logo(name) {
  const slug = logoMap()[name];
  return slug
    ? `<img class="fam-logo" src="/assets/logos/${attr(slug)}.png" alt="" width="28" height="28" loading="lazy" onerror="this.style.visibility='hidden'">`
    : '<span class="fam-logo" aria-hidden="true"></span>';
}

function pageHead({
  site, title, ogTitle = title, description, canonical, ogUrl = canonical,
  imagePath = DEFAULT_DIRECTORY_CARD.imagePath,
  imageAlt = DEFAULT_DIRECTORY_CARD.imageAlt,
  extra = '',
}) {
  return `  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${attr(description)}" />
  <link rel="canonical" href="${attr(canonical)}" />
${socialMeta({ title, ogTitle, description, canonical, ogUrl, site, imagePath, imageAlt })}
  <meta name="theme-color" content="#F8F5F0" />
  <link rel="describedby" href="/llms.txt" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet" />
${extra}`;
}

const FOOTER = `<footer>
  <div class="footer-inner">
    Maintained by <a href="https://wyrdwerk.com" target="_blank" rel="noopener">WyrdWerk</a> ·
    <a href="https://github.com/thelaggingway/PrivacyWatch" target="_blank" rel="noopener">GitHub</a> ·
    <a href="/api-docs">API</a> ·
    <a href="/llms.txt">llms.txt</a> ·
    Not legal advice · Policies change — always verify with primary sources
  </div>
</footer>`;

// ── Directory home page ───────────────────────────────────────────────────────

const HOME_STYLE = `<style>
    .hero h1 { font-size: 24px; font-weight: 700; line-height: 1.2; }
    .hero p { margin-top: 8px; color: var(--text-secondary); font-size: 14px; max-width: 68ch; }
    .hero p strong { color: var(--text-primary); }
    .hero a, .fam a, .legend a { color: var(--accent); text-decoration: none; }
    .hero a:hover, .fam a:hover, .legend a:hover { text-decoration: underline; }
    .legend { margin-top: 16px; display: flex; gap: 6px 14px; flex-wrap: wrap; font-size: 12px; color: var(--text-secondary); }
    .legend span { display: inline-flex; align-items: center; gap: 6px; }
    .legend i { width: 8px; height: 8px; border-radius: 50%; display: inline-block; flex: none; }
    .toolbar { margin-top: 20px; display: flex; gap: 8px; flex-wrap: wrap; align-items: center; position: sticky; top: 56px; z-index: 5; background: var(--bg); padding: 8px 0; }
    .search { flex: 1 1 220px; max-width: 320px; padding: 7px 10px; border: 1px solid var(--border); border-radius: var(--radius); background: var(--input-bg); color: var(--text-primary); font: inherit; font-size: 13px; }
    .search:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
    .rating-filter { max-width: 100%; padding: 7px 10px; border: 1px solid var(--border); border-radius: var(--radius); background: var(--input-bg); color: var(--text-primary); font: inherit; font-size: 13px; cursor: pointer; }
    .rating-filter:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
    .tabs { display: flex; gap: 2px; padding: 2px; background: var(--border-light); border-radius: var(--radius); flex-wrap: wrap; }
    .tabs button { font: inherit; font-size: 12px; border: 0; background: none; color: var(--text-secondary); padding: 4px 10px; border-radius: 4px; cursor: pointer; }
    .tabs button[aria-pressed="true"] { background: var(--surface); color: var(--text-primary); box-shadow: var(--shadow-sm); }
    .tabs button:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
    .count { font-size: 12px; color: var(--text-muted); }
    .cat { margin-top: 22px; }
    .cat-head { display: flex; align-items: baseline; gap: 8px; padding-bottom: 6px; border-bottom: 1px solid var(--border); }
    .cat-head h2 { font-size: 15px; font-weight: 700; }
    .cat-head span { font-size: 12px; color: var(--text-muted); }
    .fam { display: grid; grid-template-columns: 28px minmax(0, 1fr) auto; gap: 2px 12px; padding: 10px 0; border-bottom: 1px solid var(--border-light); align-items: start; }
    .fam-logo { width: 28px; height: 28px; border-radius: 6px; grid-row: span 3; display: block; }
    .fam-title { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; min-width: 0; }
    .fam-name { font-size: 14px; font-weight: 600; }
    .fam-surface { font-size: 12px; color: var(--text-secondary); }
    .fam-more { font-size: 12px; white-space: nowrap; grid-column: 3; grid-row: 1; }
    .chips { display: flex; gap: 5px; flex-wrap: wrap; grid-column: 2 / 4; margin-top: 4px; }
    .chip { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; padding: 2px 9px 2px 7px; border-radius: 999px; border: 1px solid var(--border); background: var(--surface); color: var(--text-primary) !important; text-decoration: none !important; }
    .chip:hover { border-color: var(--accent); background: var(--accent-faint); }
    .chip i { width: 8px; height: 8px; border-radius: 50%; display: inline-block; flex: none; }
    .gist { grid-column: 2 / 4; font-size: 12.5px; color: var(--text-secondary); margin-top: 3px; }
    .empty { margin-top: 24px; color: var(--text-secondary); }
    .empty a { color: var(--accent); }
    .agents { margin-top: 32px; font-size: 12px; color: var(--text-muted); }
    .agents a { color: var(--accent); }
    [hidden] { display: none !important; }
    .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
    footer { border-top: 1px solid var(--border); }
    .footer-inner { max-width: 860px; margin: 0 auto; padding: 16px 24px; font-size: 12px; color: var(--text-muted); }
    .footer-inner a { color: var(--text-muted); }
    @media (max-width: 560px) { .fam-more { display: none; } .toolbar { position: static; } }
  </style>`;

function familyHtml(fam) {
  const first = fam.rows[0];
  const single = fam.rows.length === 1;
  const flag = fam.rows.some((r) => r.incident)
    ? ' <span class="incident-flag" title="Confirmed security incident or government action" aria-label="Confirmed security incident or government action">🚩</span>'
    : '';
  const search = [fam.name, fam.category, ...fam.rows.map((r) => r.surface)].join(' ').toLowerCase();
  const ratings = [...new Set(fam.rows.map((r) => r.rating))].join(' ');
  const title = single
    ? `<a class="fam-name" href="/p/${attr(first.id)}">${escapeHtml(fam.name)}</a>${flag} ${badge(first.rating)} <span class="fam-surface">${escapeHtml(first.surface)}</span>`
    : `<a class="fam-name" href="/p/${attr(first.id)}">${escapeHtml(fam.name)}</a>${flag}`;
  const chips = single ? '' : `<div class="chips">${fam.rows.map((r) =>
    `<a class="chip" href="/p/${attr(r.id)}" data-rating="${attr(r.rating)}" title="${attr(`${r.surface}: ${RATING[r.rating]?.label ?? r.rating}`)}"><i style="background:${DOT[r.rating] ?? DOT.unverified}" aria-hidden="true"></i>${escapeHtml(r.surface)}<span class="sr-only"> (${escapeHtml(RATING[r.rating]?.label ?? r.rating)})</span></a>`).join('')}</div>`;
  return `<div class="fam" data-cat="${attr(fam.category)}" data-search="${attr(search)}" data-ratings="${attr(ratings)}">
        ${logo(fam.name)}
        <div class="fam-title">${title}</div>
        <a class="fam-more" href="/p/${attr(first.id)}">Dossier</a>
        ${chips}
        <div class="gist">${escapeHtml(familyGist(fam))}</div>
      </div>`;
}

export function renderHome(providers, meta = {}) {
  const site = meta.site || SITE;
  const canonical = meta.canonical || `${site}/`;
  const ogUrl = meta.ogUrl || canonical;
  const card = meta.directoryCard || selectDirectoryCard(providers);
  const fams = families(providers);
  const providerCount = new Set(providers.map((p) => p.name)).size;
  const cats = CATEGORY_ORDER.filter((c) => fams.some((f) => f.category === c));
  const counts = Object.fromEntries(RATING_ORDER.map((r) => [r, providers.filter((p) => p.rating === r).length]));
  const description = `Track model training, data retention, and zero data retention across ${providerCount} LLM providers and ${providers.length} products, with evidence quoted from primary sources.`;
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'Dataset',
    name: 'PrivacyWatch — LLM Data Privacy Tracker',
    description: `Data privacy, retention, and model training policies for ${providers.length} provider surfaces across ${cats.length} categories (${cats.join(', ')}). Tracks training use, retention, zero data retention, and data location, with verbatim evidence quotes.`,
    url: canonical,
    dateModified: meta.lastUpdated,
    version: meta.version,
    keywords: ['LLM', 'AI', 'data retention', 'privacy', 'training data', 'ZDR', 'model training'],
    isAccessibleForFree: true,
    license: 'https://creativecommons.org/licenses/by/4.0/',
    creator: { '@type': 'Organization', name: 'WyrdWerk', url: 'https://wyrdwerk.com' },
    distribution: [
      { '@type': 'DataDownload', encodingFormat: 'application/json', contentUrl: `${site}/providers.json` },
      { '@type': 'DataDownload', encodingFormat: 'text/markdown', contentUrl: `${site}/llms.txt` },
    ],
  };
  const sections = cats.map((c) => {
    const list = fams.filter((f) => f.category === c);
    const surfaces = list.reduce((n, f) => n + f.rows.length, 0);
    return `<section class="cat" data-cat="${attr(c)}">
      <div class="cat-head"><h2>${escapeHtml(c)}</h2><span class="cat-count">${list.length} providers · ${surfaces} products</span></div>
      ${list.map(familyHtml).join('\n      ')}
    </section>`;
  }).join('\n    ');

  return `<!DOCTYPE html>
<html lang="en" data-theme="light">
<head>
${pageHead({
    site,
    title: 'Who trains on your prompts? | PrivacyWatch',
    ogTitle: 'Who trains on your prompts?',
    description,
    canonical,
    ogUrl,
    imagePath: card.imagePath,
    imageAlt: card.imageAlt,
    extra: `  <link rel="alternate" type="text/markdown" href="/llms.txt" />
  <link rel="alternate" type="application/json" href="/providers.json" />
  <script type="application/ld+json">${jsonLd(ld)}</script>`,
  })}
${THEME_SCRIPT}
${STYLE}
${HOME_STYLE}
</head>
<body>
${HEADER}

<main class="wrap">
  <div class="hero">
    <h1>PrivacyWatch</h1>
    <p>Who stores your prompts? Who trains on them? <strong>${providerCount} providers, ${providers.length} products</strong>, each with an in-depth dossier: training, retention, tier matrix, contract gaps, subprocessors and policy changes, researched from primary sources. <a href="/compare">Compare all side by side</a></p>
    <div class="legend" aria-label="Rating key">
      ${RATING_LEGEND.map(([k, c, label]) => `<span><i style="background:${c}" aria-hidden="true"></i>${escapeHtml(label)}${counts[k] ? ` (${counts[k]})` : ''}</span>`).join('\n      ')}
    </div>
  </div>

  <div class="toolbar">
    <input class="search" type="search" id="q" placeholder="Search ${providerCount} providers…" autocomplete="off" aria-label="Search providers" />
    <div class="tabs" role="group" aria-label="Category">
      <button type="button" data-tab="" aria-pressed="true">All</button>
      ${cats.map((c) => `<button type="button" data-tab="${attr(c)}" aria-pressed="false">${escapeHtml(c)}</button>`).join('\n      ')}
    </div>
    <label class="sr-only" for="rating">Filter by rating</label>
    <select class="rating-filter" id="rating">
      <option value="">All ratings</option>
      ${RATING_ORDER.map((r) => `<option value="${attr(r)}">${escapeHtml(`${RATING[r].emoji} ${RATING[r].label} (${counts[r]})`)}</option>`).join('\n      ')}
    </select>
    <span class="count" id="count" aria-live="polite"></span>
  </div>

  <div id="dir">
    ${sections}
  </div>
  <p class="empty" id="empty" hidden>No provider matches. Try another name or rating, or <a href="/compare">compare all products</a>.</p>

  <p class="agents">For agents and scripts: <a href="/llms.txt">llms.txt</a> · <a href="/providers.json">providers.json</a> · <a href="/api-docs">JSON API</a> · every dossier also as Markdown at <code>/p/&lt;id&gt;.md</code>. Updated ${escapeHtml(formatDate(meta.lastUpdated))} · v${escapeHtml(meta.version)}</p>
</main>

${FOOTER}

${THEME_JS}
<script>
(function () {
  var q = document.getElementById('q');
  var rating = document.getElementById('rating');
  var tabs = document.querySelectorAll('[data-tab]');
  var fams = document.querySelectorAll('.fam');
  var cats = document.querySelectorAll('.cat');
  var RATINGS = ['clean', 'guarded', 'caution', 'high-risk', 'unverified'];
  var state = { q: '', tab: '', rating: '' };
  function syncUrl() {
    var params = new URLSearchParams(window.location.search);
    if (state.rating) params.set('rating', state.rating);
    else params.delete('rating');
    var qs = params.toString();
    history.replaceState(null, '', window.location.pathname + (qs ? '?' + qs : '') + window.location.hash);
  }
  function apply() {
    var shown = 0;
    fams.forEach(function (f) {
      var ratings = ' ' + (f.dataset.ratings || '') + ' ';
      var ok = (!state.tab || f.dataset.cat === state.tab) &&
        (!state.q || f.dataset.search.indexOf(state.q) !== -1) &&
        (!state.rating || ratings.indexOf(' ' + state.rating + ' ') !== -1);
      f.hidden = !ok;
      f.querySelectorAll('.chip').forEach(function (chip) {
        chip.hidden = !!state.rating && chip.dataset.rating !== state.rating;
      });
      if (ok) shown++;
    });
    cats.forEach(function (c) {
      var visible = c.querySelectorAll('.fam:not([hidden])');
      c.hidden = !visible.length;
      var products = 0;
      visible.forEach(function (f) {
        products += f.querySelectorAll('.chip:not([hidden])').length || 1;
      });
      var count = c.querySelector('.cat-count');
      if (count) count.textContent = visible.length + ' providers · ' + products + ' products';
    });
    tabs.forEach(function (t) { t.setAttribute('aria-pressed', String(t.dataset.tab === state.tab)); });
    document.getElementById('empty').hidden = shown > 0;
    document.getElementById('count').textContent = shown === fams.length ? '' : shown + ' shown';
  }
  q.addEventListener('input', function () { state.q = q.value.trim().toLowerCase(); apply(); });
  tabs.forEach(function (t) { t.addEventListener('click', function () { state.tab = t.dataset.tab; apply(); }); });
  rating.addEventListener('change', function () { state.rating = rating.value; apply(); syncUrl(); });
  var initial = new URLSearchParams(window.location.search).get('rating');
  if (RATINGS.indexOf(initial) !== -1) { state.rating = initial; rating.value = initial; }
  apply();
})();
</script>
</body>
</html>
`;
}

// ── 404 ───────────────────────────────────────────────────────────────────────

export function renderNotFound(meta = {}) {
  const site = meta.site || SITE;
  const card = meta.directoryCard || DEFAULT_DIRECTORY_CARD;
  return `<!DOCTYPE html>
<html lang="en" data-theme="light">
<head>
${pageHead({ site, title: 'Not found — PrivacyWatch', description: 'This page does not exist.', canonical: `${site}/`, imagePath: card.imagePath, imageAlt: card.imageAlt, extra: '  <meta name="robots" content="noindex" />' })}
${THEME_SCRIPT}
${STYLE}
</head>
<body>
${HEADER}

<main class="wrap">
  <h1 style="font-size:22px;font-weight:700">Page not found</h1>
  <p style="margin-top:8px;color:var(--text-secondary)">There is no page at this address. Provider pages live at <code>/p/&lt;id&gt;</code>, and their Markdown versions at <code>/p/&lt;id&gt;.md</code>.</p>
  <p style="margin-top:12px"><a class="source-link" href="/">Browse all providers</a> · <a class="source-link" href="/compare">Compare</a> · <a class="source-link" href="/llms.txt">llms.txt</a></p>
</main>

${THEME_JS}
</body>
</html>
`;
}

// ── llms.txt ──────────────────────────────────────────────────────────────────

const oneLine = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();

// intro: the hand-written top of the file (H1, summary blockquote, guidance), from llms-intro.md.
export function renderLlmsTxt(providers, meta = {}, intro = '') {
  const site = meta.site || SITE;
  const fams = families(providers);
  const out = [intro.trim(), ''];
  out.push(`Dataset version ${meta.version}, last updated ${meta.lastUpdated}. ${new Set(providers.map((p) => p.name)).size} providers, ${providers.length} surfaces.`, '');
  out.push('## Data and API', '');
  out.push(`- [providers.json](${site}/providers.json): The full dataset, every row with structured fields and evidence quotes.`);
  out.push(`- [JSON API](${site}/api/v1/providers): Filterable summaries; add \`fields=full\` for complete rows, or fetch \`/api/v1/providers/{id}\`.`);
  out.push(`- [OpenAPI spec](${site}/api/v1/openapi.json): Machine-readable description of the API.`);
  out.push(`- [API reference](${site}/api-docs): Human-readable API docs with the filter table.`);
  for (const c of CATEGORY_ORDER) {
    const list = fams.filter((f) => f.category === c);
    if (!list.length) continue;
    out.push('', `## ${c}`, '');
    for (const f of list) {
      for (const r of f.rows) {
        const rating = RATING[r.rating]?.label ?? r.rating;
        const flag = r.incident ? ' Incident on record.' : '';
        out.push(`- [${oneLine(r.name)} — ${oneLine(r.surface)}](${site}/p/${r.id}.md): ${rating}. ${gist(r)}.${flag}`);
      }
    }
  }
  return out.join('\n') + '\n';
}

// ── Markdown brief ────────────────────────────────────────────────────────────

const quote = (s) => oneLine(s) ? `> ${oneLine(s)}` : '';

export function renderBriefMarkdown(row, meta = {}, dossier = null) {
  const site = meta.site || SITE;
  const rating = RATING[row.rating]?.label ?? row.rating;
  const L = [];
  const push = (...lines) => L.push(...lines);
  const section = (title) => push('', `## ${title}`, '');

  push(`# ${oneLine(row.name)} — ${oneLine(row.surface)}`, '');
  push(`> ${rating}${row.incident ? ' (incident on record)' : ''}. ${gist(row)}. ${row.categoryLabel}. Last verified ${row.sourceDate}.`, '');
  push(`HTML page: ${site}/p/${row.id} · JSON: ${site}/api/v1/providers/${row.id} · All providers: ${site}/llms.txt`);

  const siblings = (meta.siblings ?? []).filter((s) => s.id !== row.id);
  if (siblings.length) {
    push('', `Other ${oneLine(row.name)} surfaces: ${siblings.map((s) => `[${oneLine(s.surface)}](${site}/p/${s.id}.md) (${RATING[s.rating]?.label ?? s.rating})`).join(', ')}`);
  }

  section('At a glance');
  for (const s of plainEnglish(row)) push(`- ${s}`);

  if (dossier?.keyPoints?.length) {
    section('The short version');
    for (const p of dossier.keyPoints) push(`- ${oneLine(p)}`);
  }

  if (dossier?.summary) { section('Overview'); push(oneLine(dossier.summary)); }

  for (const [title, f] of [['Training', row.training], ['Retention', row.retention], ['Zero data retention', row.zdr], ['Location', row.location]]) {
    if (!f?.label && !f?.detail) continue;
    section(title);
    if (f.label) push(`**${oneLine(f.label)}**`, '');
    if (f.detail) push(oneLine(f.detail));
  }

  if ((row.incidents ?? []).length) {
    section('Incidents');
    for (const i of row.incidents) push(`- ${i.date} · ${i.type}${i.confirmed ? ' (confirmed)' : ' (unconfirmed)'}: ${oneLine(i.summary)}${i.sourceUrl ? ` Source: ${i.sourceUrl}` : ''}`);
  }

  if (dossier?.matrix?.length) {
    section('Tier matrix');
    for (const m of dossier.matrix) {
      push(`### ${oneLine(m.label)}`, '');
      for (const [k, v] of [['Processor', m.processor], ['Training', m.training], ['Retention', m.retention], ['ZDR', m.zdr], ['HIPAA', m.hipaa], ['Notes', m.notes], ['Source', m.sourceUrl]]) {
        if (v) push(`- ${k}: ${oneLine(v)}`);
      }
      push('');
    }
    L.pop();
  }

  if (dossier?.contractGaps?.length) {
    section('Contract gaps');
    for (const g of dossier.contractGaps) {
      const severity = GAP_SEVERITY[g.severity]?.label ?? g.severity;
      push(`### ${oneLine(g.topic)}${severity ? ` (${severity})` : ''}`, '', oneLine(g.summary));
      if (g.quote) push('', quote(g.quote));
      const src = [g.docSource, g.contractSource].filter(Boolean).join(' · ');
      if (src) push('', `Source: ${src}`);
      push('');
    }
    L.pop();
  }

  const sp = dossier?.subprocessors;
  if (sp || dossier?.relays?.length) {
    section('Subprocessors');
    if (sp) {
      const facts = [sp.listType && (LIST_TYPE_LABEL[sp.listType]?.label ?? sp.listType), sp.count != null && `${sp.count} listed`, sp.noticeDays != null && `${sp.noticeDays}-day notice`, sp.url].filter(Boolean);
      if (facts.length) push(facts.join(' · '), '');
      if (sp.summary) push(oneLine(sp.summary));
      if (sp.namedVendors?.length) push('', `Named vendors: ${sp.namedVendors.map(oneLine).join(', ')}`);
    }
    for (const r of dossier?.relays ?? []) {
      push('', `- Relay: ${oneLine(r.model)} — ${oneLine(r.mode)}; operator: ${oneLine(r.operator)}; jurisdiction: ${oneLine(r.jurisdiction)}.${r.notes ? ` ${oneLine(r.notes)}` : ''}${r.sourceUrl ? ` Source: ${r.sourceUrl}` : ''}`);
    }
  }

  if (dossier?.changelog?.length) {
    section('Policy changes');
    for (const c of dossier.changelog) {
      push(`### ${c.date}: ${oneLine(c.title)}`, '', oneLine(c.summary));
      for (const q of c.quotes ?? []) push('', `${oneLine(q.label)}:`, quote(q.text));
      if (c.sourceUrl) push('', `Source: ${c.sourceUrl}`);
      push('');
    }
    L.pop();
  }

  const corp = dossier?.corporate;
  if (corp) {
    section('Corporate and legal entity');
    for (const [k, v] of [['Legal entity', corp.entity], ['Jurisdiction', corp.jurisdiction], ['Address', corp.address], ['Parent / related entity', corp.parentEntity], ['Governing law', corp.governingLaw], ['Dispute resolution', corp.disputeResolution], ['EU / UK representative', corp.euUkRep], ['Privacy contact', corp.privacyContact]]) {
      if (v) push(`- ${k}: ${oneLine(v)}`);
    }
  }

  if (dossier?.sources?.length) {
    section('Tracked sources');
    for (const s of dossier.sources) {
      const facts = [s.role, s.status, s.effectiveDate && `effective ${s.effectiveDate}`, s.retrieved && `retrieved ${s.retrieved}`].filter(Boolean).join(', ');
      push(`- [${oneLine(s.title)}](${s.url})${facts ? ` (${facts})` : ''}${s.notes ? `: ${oneLine(s.notes)}` : ''}`);
    }
  }

  if (row.evidence?.length) {
    section('Evidence');
    for (const e of row.evidence) {
      push(`- ${e.field} — ${e.url}${e.retrieved ? ` (retrieved ${e.retrieved})` : ''}`);
      if (e.quote) push(`  ${quote(e.quote)}`);
    }
  }

  if (row.notes) { section('Notes'); push(oneLine(row.notes)); }

  section('Sources');
  push(`- Primary source: ${row.sourceUrl}`);
  if (row.privacyUrl) push(`- Privacy policy: ${row.privacyUrl}`);
  for (const u of row.relatedUrls ?? []) push(`- Related: ${u}`);
  push('', 'Not legal advice. A good-faith summary of public documents; policies change, so verify with the primary sources above. Data licence: CC BY 4.0.');
  return L.join('\n') + '\n';
}
