import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  htmlToMarkdown,
  sidecarKeys,
  archiveMarkdownBatch,
  archiveDirectMarkdown,
  pruneSnapshots,
} from '../worker/src/archive.js';
import worker from '../worker/src/index.js';

function sha(s) {
  return crypto.createHash('sha256').update(s).digest('hex');
}

function makeKV(initial = {}) {
  const store = new Map(Object.entries(initial));
  return {
    store,
    async get(key, type) {
      if (!store.has(key)) return null;
      const v = store.get(key);
      return type === 'json' ? JSON.parse(v) : v;
    },
    async put(key, val) {
      store.set(key, String(val));
    },
  };
}

function makeR2(initial = {}, { failPutPrefix = null } = {}) {
  const store = new Map();
  for (const [key, entry] of Object.entries(initial)) {
    const body = typeof entry === 'string' ? entry : entry.body;
    const uploaded = typeof entry === 'string' ? new Date('2026-12-01T00:00:00Z') : new Date(entry.uploaded);
    store.set(key, { body, uploaded });
  }
  return {
    store,
    async get(key) {
      if (!store.has(key)) return null;
      const { body } = store.get(key);
      return { async text() { return typeof body === 'string' ? body : new TextDecoder().decode(body); } };
    },
    async put(key, val) {
      if (failPutPrefix && key.startsWith(failPutPrefix)) throw new Error('injected R2 put error');
      const body = typeof val === 'string' ? val : new TextDecoder().decode(val);
      store.set(key, { body, uploaded: new Date() });
    },
    async list({ prefix = '' } = {}) {
      const objects = [];
      for (const [key, { uploaded }] of store.entries()) {
        if (key.startsWith(prefix)) objects.push({ key, uploaded });
      }
      objects.sort((a, b) => (a.key < b.key ? -1 : 1));
      return { objects, truncated: false };
    },
    async delete(keys) {
      const arr = Array.isArray(keys) ? keys : [keys];
      for (const k of arr) store.delete(k);
    },
  };
}

test('htmlToMarkdown keeps legal structure and strips scripts, nav, and styles', () => {
  const html = `
    <html><head><style>body{color:red}</style></head><body>
      <nav><a href="/home">Nav link</a></nav>
      <main>
        <h1>Terms of Service</h1>
        <p>We do <strong>not</strong> train on <a href="https://example.com/dpa">API data</a> &amp; outputs.</p>
        <ul><li>30-day retention</li><li>ZDR on request</li></ul>
        <blockquote>No model training by default.</blockquote>
        <table>
          <tr><th>Tier</th><th>Retention</th></tr>
          <tr><td>API</td><td>30 days</td></tr>
        </table>
      </main>
      <script>alert("xss")</script>
      <footer>Copyright 2026</footer>
    </body></html>
  `;
  const md = htmlToMarkdown(html);
  assert.ok(md.includes('# Terms of Service'));
  assert.ok(md.includes('[API data](https://example.com/dpa) & outputs.'));
  assert.ok(md.includes('- 30-day retention'));
  assert.ok(md.includes('> No model training by default.'));
  assert.ok(md.includes('| Tier | Retention |'));
  assert.ok(md.includes('| API | 30 days |'));
  assert.ok(!md.includes('Nav link'));
  assert.ok(!md.includes('alert("xss")'));
  assert.ok(!md.includes('Copyright 2026'));
});

test('sidecarKeys parses valid snapshot HTML keys and rejects malformed keys', () => {
  const u = sha('https://example.com/terms');
  const h = sha('v1');
  const parsed = sidecarKeys(`snapshots/${u}/${h}.html`);
  assert.equal(parsed.mdKey, `snapshots/${u}/${h}.md`);
  assert.equal(parsed.metaKey, `snapshots/${u}/${h}.meta.json`);
  assert.equal(sidecarKeys('snapshots/bad/key.html'), null);
  assert.equal(sidecarKeys(`snapshots/${u}/${h}.md`), null);
});

test('archiveMarkdownBatch generates .md and .meta.json sidecars and is idempotent', async () => {
  const url = 'https://example.com/terms';
  const u = sha(url);
  const h = sha('v1');
  const htmlKey = `snapshots/${u}/${h}.html`;

  const env = {
    WATCH_STATE: makeKV({
      watcher: JSON.stringify({
        entries: {
          [url]: { seen: true, hash: h, lastSnapshotKey: htmlKey, etag: '"e1"', lastModified: null },
        },
        events: [],
      }),
    }),
    SNAPSHOTS: makeR2({
      [htmlKey]: '<h1>Terms</h1><p>No training on API inputs.</p>',
    }),
  };

  const r1 = await archiveMarkdownBatch(env, { limit: 8, now: '2026-12-10T00:00:00Z' });
  assert.equal(r1.processed, 1);
  assert.equal(r1.remaining, 0);
  assert.equal(r1.errors, 0);

  const md = env.SNAPSHOTS.store.get(`snapshots/${u}/${h}.md`)?.body;
  const meta = JSON.parse(env.SNAPSHOTS.store.get(`snapshots/${u}/${h}.meta.json`)?.body);
  assert.ok(md.includes('# Terms'));
  assert.ok(md.includes('No training on API inputs.'));
  assert.equal(meta.url, url);
  assert.equal(meta.contentHash, h);
  assert.equal(meta.fetchMethod, 'worker-html-snapshot');

  const r2 = await archiveMarkdownBatch(env, { limit: 8 });
  assert.equal(r2.processed, 0);
  assert.equal(r2.remaining, 0);
});

test('archiveMarkdownBatch does not advance archivedMdHash on R2 put failure', async () => {
  const url = 'https://example.com/terms';
  const u = sha(url);
  const h = sha('v1');
  const htmlKey = `snapshots/${u}/${h}.html`;

  const env = {
    WATCH_STATE: makeKV({
      watcher: JSON.stringify({
        entries: { [url]: { seen: true, hash: h, lastSnapshotKey: htmlKey } },
        events: [],
      }),
    }),
    SNAPSHOTS: makeR2({ [htmlKey]: '<p>Hi</p>' }, { failPutPrefix: `snapshots/${u}/` }),
  };

  const r = await archiveMarkdownBatch(env, { limit: 8 });
  assert.equal(r.processed, 0);
  assert.equal(r.errors, 1);
  assert.equal(r.remaining, 1);
  const state = await env.WATCH_STATE.get('watcher', 'json');
  assert.equal(state.entries[url].archivedMdHash, undefined);
});

test('archiveDirectMarkdown stores external Markdown sidecars under content-addressed keys', async () => {
  const env = { SNAPSHOTS: makeR2() };
  const url = 'https://trust.anthropic.com/subprocessors';
  const res = await archiveDirectMarkdown(env, {
    url,
    markdown: '# Subprocessors\n\n- AWS\n- GCP',
    fetchMethod: 'firecrawl',
    effectiveDate: '2026-12-10',
  });
  assert.ok(env.SNAPSHOTS.store.has(res.mdKey));
  assert.ok(env.SNAPSHOTS.store.has(res.metaKey));
  const meta = JSON.parse(env.SNAPSHOTS.store.get(res.metaKey).body);
  assert.equal(meta.fetchMethod, 'firecrawl');
  assert.equal(meta.effectiveDate, '2026-12-10');
});

test('pruneSnapshots keeps current + newest previous sibling sets and protects unreported events', async () => {
  const url = 'https://example.com/terms';
  const u = sha(url);
  const hOldest = sha('v1');
  const hUnreported = sha('v2');
  const hPrev = sha('v3');
  const hCurrent = sha('v4');

  const r2Init = {};
  for (const [h, ts] of [
    [hOldest, '2026-01-01T00:00:00Z'],
    [hUnreported, '2026-04-01T00:00:00Z'],
    [hPrev, '2026-09-01T00:00:00Z'],
    [hCurrent, '2026-12-01T00:00:00Z'],
  ]) {
    r2Init[`snapshots/${u}/${h}.html`] = { body: `<p>${h}</p>`, uploaded: ts };
    r2Init[`snapshots/${u}/${h}.md`] = { body: h, uploaded: ts };
    r2Init[`snapshots/${u}/${h}.meta.json`] = { body: '{}', uploaded: ts };
  }

  const env = {
    WATCH_STATE: makeKV({
      watcher: JSON.stringify({
        entries: { [url]: { seen: true, hash: hCurrent, lastSnapshotKey: `snapshots/${u}/${hCurrent}.html` } },
        events: [{ url, oldHash: hUnreported, newHash: hPrev, reported: false }],
      }),
    }),
    SNAPSHOTS: makeR2(r2Init),
  };

  // Dry run reports deletions without modifying R2
  const dry = await pruneSnapshots(env, { keep: 2, dryRun: true });
  assert.equal(dry.objectsDeleted, 3); // only hOldest (3 sibling files) is eligible
  assert.equal(env.SNAPSHOTS.store.size, 12);

  // Real run deletes hOldest (3 files) and keeps hCurrent, hPrev, and hUnreported (protected)
  const real = await pruneSnapshots(env, { keep: 2, dryRun: false });
  assert.equal(real.objectsDeleted, 3);
  assert.ok(!env.SNAPSHOTS.store.has(`snapshots/${u}/${hOldest}.html`));
  assert.ok(!env.SNAPSHOTS.store.has(`snapshots/${u}/${hOldest}.md`));
  assert.ok(env.SNAPSHOTS.store.has(`snapshots/${u}/${hCurrent}.html`));
  assert.ok(env.SNAPSHOTS.store.has(`snapshots/${u}/${hPrev}.md`));
  assert.ok(env.SNAPSHOTS.store.has(`snapshots/${u}/${hUnreported}.html`));
});

test('pruneSnapshots expires stale URLs after staleDays while retaining recent stale URLs', async () => {
  const urlExpired = 'https://example.com/old-removed';
  const urlRecent = 'https://example.com/recent-removed';
  const uExp = sha(urlExpired);
  const uRec = sha(urlRecent);
  const h1 = sha('a');
  const h2 = sha('b');

  const env = {
    WATCH_STATE: makeKV({
      watcher: JSON.stringify({
        entries: {
          [urlExpired]: { seen: true, stale: true, checkedAt: '2026-08-01T00:00:00Z', hash: h1 },
          [urlRecent]: { seen: true, stale: true, checkedAt: '2026-11-20T00:00:00Z', hash: h2 },
        },
        events: [],
      }),
    }),
    SNAPSHOTS: makeR2({
      [`snapshots/${uExp}/${h1}.html`]: { body: 'old', uploaded: '2026-07-01T00:00:00Z' },
      [`snapshots/${uRec}/${h2}.html`]: { body: 'rec', uploaded: '2026-11-01T00:00:00Z' },
    }),
  };

  const now = Date.parse('2026-12-10T00:00:00Z');
  const res = await pruneSnapshots(env, { keep: 2, staleDays: 90, now });
  assert.equal(res.objectsDeleted, 1);
  assert.ok(!env.SNAPSHOTS.store.has(`snapshots/${uExp}/${h1}.html`));
  assert.ok(env.SNAPSHOTS.store.has(`snapshots/${uRec}/${h2}.html`));
});

test('Worker /__ops/archive-markdown and /__ops/prune enforce OPS_TOKEN auth', async () => {
  const envNoToken = { WATCH_STATE: makeKV(), SNAPSHOTS: makeR2() };
  const r503 = await worker.fetch(new Request('https://w.example/__ops/prune', { method: 'POST' }), envNoToken);
  assert.equal(r503.status, 503);

  const env = { OPS_TOKEN: 'secret-tok', WATCH_STATE: makeKV(), SNAPSHOTS: makeR2() };
  const r401 = await worker.fetch(
    new Request('https://w.example/__ops/archive-markdown', { method: 'POST', headers: { 'x-ops-token': 'wrong' } }),
    env,
  );
  assert.equal(r401.status, 401);

  const r200 = await worker.fetch(
    new Request('https://w.example/__ops/archive-markdown', {
      method: 'POST',
      headers: { 'x-ops-token': 'secret-tok', 'content-type': 'application/json' },
      body: JSON.stringify({ url: 'https://example.com/p', markdown: '# Policy', fetchMethod: 'keenable' }),
    }),
    env,
  );
  assert.equal(r200.status, 200);
  const body = await r200.json();
  assert.equal(body.ok, true);
  assert.equal(body.mode, 'direct');

  const rPrune = await worker.fetch(
    new Request('https://w.example/__ops/prune', {
      method: 'POST',
      headers: { 'x-ops-token': 'secret-tok', 'content-type': 'application/json' },
      body: JSON.stringify({ dryRun: true }),
    }),
    env,
  );
  assert.equal(rPrune.status, 200);
  const pruneBody = await rPrune.json();
  assert.equal(pruneBody.ok, true);
  assert.equal(pruneBody.done, true);
});
