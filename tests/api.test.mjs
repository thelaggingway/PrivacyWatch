import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { summarize, filterProviders } from '../scripts/lib/api.mjs';
import { onRequestGet } from '../functions/api/v1/providers/index.js';
import { onRequestGet as getOne } from '../functions/api/v1/providers/[id].js';
import { onRequestGet as getDossier } from '../functions/api/v1/providers/[id]/dossier.js';
import { onRequestGet as getMeta } from '../functions/api/v1/meta.js';

const row = (id, o = {}) => ({
  id,
  name: id.toUpperCase(),
  surface: 'API',
  surfaceType: 'api',
  category: 'inference',
  categoryLabel: 'Inference',
  rating: 'clean',
  incident: false,
  training: { label: 'Off', detail: 'd', default: 'off', optOut: 'not-needed' },
  retention: { label: '30 days', detail: 'd', kind: 'fixed', days: 30 },
  zdr: { label: 'Yes', detail: 'd', status: 'full', access: 'default' },
  location: { label: 'US', flag: '🇺🇸', detail: 'd', regions: ['US'] },
  sourceUrl: 'https://x.example/terms',
  sourceDate: '2026-09-30',
  evidence: [{ field: 'training', url: 'https://x.example/terms', quote: 'q', retrieved: '2026-09-30' }],
  ...o,
});

const rows = [
  row('a'),
  row('b', { rating: 'caution', category: 'chinese', training: { label: 'On', detail: 'd', default: 'on', optOut: 'email' }, location: { label: 'CN', flag: '🇨🇳', detail: 'd', regions: ['CN'] }, incident: true }),
  row('c', { retention: { label: 'Silent', detail: 'd', kind: 'silent' }, location: { label: '?', flag: '❓', detail: 'd', regions: [] } }),
  row('d', { retention: { label: '90 days', detail: 'd', kind: 'fixed', days: 90 }, surfaceType: 'consumer', location: { label: 'EU', flag: '🇪🇺', detail: 'd', regions: ['EU', 'GLOBAL'] } }),
];

test('summarize keeps the structured core and links to the full row', () => {
  const s = summarize(rows[0]);
  assert.deepEqual(s, {
    id: 'a', name: 'A', surface: 'API', surfaceType: 'api', category: 'inference', rating: 'clean', incident: false,
    training: 'off', trainingOptOut: 'not-needed', retention: 'fixed', retentionDays: 30, zdr: 'default',
    regions: ['US'], compliance: null, sourceDate: '2026-09-30',
    url: '/api/v1/providers/a', dossierUrl: '/api/v1/providers/a/dossier', briefUrl: '/p/a', markdownUrl: '/p/a.md',
  });
  assert.equal(summarize(rows[2]).retentionDays, null);
});

test('no params returns every row', () => {
  assert.deepEqual(filterProviders(rows, new URLSearchParams()).data.map((r) => r.id), ['a', 'b', 'c', 'd']);
});

test('product filters preserve regional links and distinguish clients from inference services', async () => {
  const { providers } = (await import('../providers.json', { with: { type: 'json' } })).default;
  const ids = (query) => filterProviders(providers, new URLSearchParams(query)).data?.map(r => r.id) ?? [];
  const direct = ids('category=coding&rating=clean&training=off&retention=none&zdr=default');
  assert.ok(direct.includes('pi') && direct.includes('opencode-agent'));
  assert.ok(!direct.includes('opencode-hosted'));
  const relay = filterProviders(providers, new URLSearchParams('ids=paseo,paseo-hub&zdr=default')).data;
  assert.deepEqual(relay.map(r => [r.id, r.clientOnly, r.retention]), [['paseo', true, 'transient']]);
  assert.ok(ids('retention=variable').includes('claude-code-personal'));
  assert.ok(!ids('maxRetentionDays=30').includes('claude-code-personal'));
  assert.ok(!ids('maxRetentionDays=7').includes('codex'));
  assert.ok(ids('category=inference').includes('neuralwatt'));
  assert.ok(!ids('category=coding').includes('neuralwatt'));
  assert.ok(ids('category=gateways').includes('opencode-go'));
  assert.ok(ids('category=gateways&surfaceType=api').includes('opencode-zen'));
  assert.ok(ids('category=gateways').includes('openrouter'));
  assert.ok(ids('category=coding').includes('opencode-agent'));
  assert.ok(ids('category=us-frontier').includes('openai-api'));
  assert.ok(ids('category=chinese&surfaceType=consumer').includes('deepseek-consumer'));
  assert.ok(ids('category=apps').includes('deepseek-consumer'));
});

test('category=sandboxes filters real sandbox rows', () => {
  const realRows = JSON.parse(fs.readFileSync(new URL('../providers.json', import.meta.url), 'utf8')).providers;
  const ids = filterProviders(realRows, new URLSearchParams('category=sandboxes')).data.map((r) => r.id);
  for (const id of ['e2b', 'daytona', 'instabox', 'blaxel', 'sprites']) {
    assert.ok(ids.includes(id), `expected ${id} in category=sandboxes`);
  }
});

test('filters combine with AND; commas and repeats mean OR', () => {
  const ids = (q) => filterProviders(rows, new URLSearchParams(q)).data.map((r) => r.id);
  assert.deepEqual(ids('rating=caution'), ['b']);
  assert.deepEqual(ids('rating=clean,caution&category=chinese'), ['b']);
  assert.deepEqual(ids('training=off&training=on'), ['a', 'b', 'c', 'd']);
  assert.deepEqual(ids('surfaceType=consumer'), ['d']);
  assert.deepEqual(ids('incident=true'), ['b']);
  assert.deepEqual(ids('incident=false&region=US'), ['a']);
  assert.deepEqual(ids('region=EU'), ['d']);
  assert.deepEqual(ids('retention=silent'), ['c']);
  assert.deepEqual(ids('zdr=default&ids=a,d'), ['a', 'd']);
});

test('maxRetentionDays only matches fixed retention within the limit', () => {
  const ids = (q) => filterProviders(rows, new URLSearchParams(q)).data.map((r) => r.id);
  assert.deepEqual(ids('maxRetentionDays=30'), ['a', 'b']);
  assert.deepEqual(ids('maxRetentionDays=90'), ['a', 'b', 'd']);
});

test('fields=full returns complete rows including evidence', () => {
  const out = filterProviders(rows, new URLSearchParams('ids=a&fields=full'));
  assert.equal(out.data[0].evidence.length, 1);
  assert.equal(out.data[0].training.label, 'Off');
});

test('invalid values produce a 400-style error listing what is allowed', () => {
  const bad = (q) => filterProviders(rows, new URLSearchParams(q)).error;
  assert.match(bad('rating=great'), /rating.*clean/);
  assert.match(bad('training=maybe'), /training.*opt-in/);
  assert.match(bad('maxRetentionDays=-3'), /maxRetentionDays/);
  assert.match(bad('incident=yes'), /incident/);
  assert.match(bad('fields=some'), /fields/);
  assert.match(bad('colour=red'), /unknown parameter "colour"/);
});

function ctx(query, data = { meta: { version: '9.9.9', lastUpdated: '2026-09-30' }, providers: rows }) {
  const request = new Request(`https://pw.example/api/v1/providers${query}`);
  const env = { ASSETS: { fetch: async (req) => {
    assert.equal(new URL(req.url ?? req).pathname, '/providers.json');
    return new Response(JSON.stringify(data), { headers: { 'content-type': 'application/json' } });
  } } };
  return { request, env };
}

test('function: 200 with meta wrapper, CORS and cache headers', async () => {
  const res = await onRequestGet(ctx('?rating=caution'));
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('access-control-allow-origin'), '*');
  assert.match(res.headers.get('cache-control'), /max-age/);
  const body = await res.json();
  assert.deepEqual(body.meta, { version: '9.9.9', lastUpdated: '2026-09-30', count: 1, license: 'CC-BY-SA-4.0' });
  assert.equal(body.data[0].id, 'b');
});

test('function: 400 on bad params, 502 when the dataset cannot be read', async () => {
  const res = await onRequestGet(ctx('?rating=great'));
  assert.equal(res.status, 400);
  assert.match((await res.json()).error, /rating/);
  const broken = ctx('');
  broken.env.ASSETS.fetch = async () => new Response('nope', { status: 500 });
  assert.equal((await onRequestGet(broken)).status, 502);
});

test('function: /providers/{id} returns the full row or 404', async () => {
  const ok = await getOne({ ...ctx(''), params: { id: 'b' } });
  assert.equal(ok.status, 200);
  const body = await ok.json();
  assert.equal(body.data.training.optOut, 'email');
  assert.equal(body.meta.license, 'CC-BY-SA-4.0');
  const missing = await getOne({ ...ctx(''), params: { id: 'nope' } });
  assert.equal(missing.status, 404);
});

test('function: /meta describes counts, vocabularies and endpoints', async () => {
  const body = await (await getMeta(ctx(''))).json();
  assert.equal(body.count, 4);
  assert.equal(body.counts.rating.caution, 1);
  assert.ok(body.vocabularies['training.default'].includes('opt-in'));
  assert.equal(body.endpoints.provider, '/api/v1/providers/{id}');
  assert.equal(body.endpoints.dossier, '/api/v1/providers/{id}/dossier');
  assert.ok(body.filters.soc2.includes('type2'));
  assert.ok(body.filters.q);
});

test('compliance, clientOnly, and q text filters work on real dataset rows', () => {
  const realRows = JSON.parse(fs.readFileSync(new URL('../providers.json', import.meta.url), 'utf8')).providers;
  const ids = (q) => filterProviders(realRows, new URLSearchParams(q)).data.map((r) => r.id);
  const sandboxSoc2 = ids('category=sandboxes&soc2=type2&dpa=public');
  assert.ok(sandboxSoc2.includes('daytona') && sandboxSoc2.includes('sprites'));
  assert.ok(!sandboxSoc2.includes('instabox'));
  assert.ok(ids('category=sandboxes&dpa=on-request&hipaaBaa=available').includes('instabox'));
  assert.ok(ids('hipaaBaa=available').includes('anthropic-api'));
  assert.ok(ids('clientOnly=true').includes('paseo'));
  assert.ok(!ids('clientOnly=false').includes('paseo'));
  assert.deepEqual(ids('q=instabox'), ['instabox']);
  assert.match(filterProviders(realRows, new URLSearchParams('soc2=type3')).error, /soc2.*type2/);
});

test('rights filters and summary distinguish silent from unresearched rows', () => {
  const realRows = JSON.parse(fs.readFileSync(new URL('../providers.json', import.meta.url), 'utf8')).providers;
  const ids = (q) => filterProviders(realRows, new URLSearchParams(q)).data.map((r) => r.id);
  // neuralwatt read its ToS and recorded silent; aider has no hosted ToS in scope so rights is missing.
  assert.ok(ids('licenseScope=silent').includes('neuralwatt'));
  assert.ok(!ids('licenseScope=silent').includes('aider'));
  assert.ok(ids('licenseScope=service-only').every((id) => realRows.find((r) => r.id === id).rights.contentLicenseScope === 'service-only'));
  assert.ok(ids('optOutLicenseEffect=prospective-only').length > 0);
  assert.match(filterProviders(realRows, new URLSearchParams('licenseScope=forever')).error, /licenseScope/);

  const summary = summarize(realRows.find((r) => r.id === 'neuralwatt'));
  assert.equal(summary.rights.contentLicenseScope, 'silent');
  assert.equal(summary.rights.label, undefined);
  const unresearchedSummary = summarize(realRows.find((r) => r.id === 'aider'));
  assert.equal(unresearchedSummary.rights, undefined);

  // OpenAPI Summary contract must match summarize() omitting rights when unresearched.
  const spec = JSON.parse(fs.readFileSync(new URL('../api/v1/openapi.json', import.meta.url), 'utf8'));
  const summarySchema = spec.components.schemas.Summary;
  assert.equal(summarySchema.properties.rights.type, 'object');
  assert.ok(!(summarySchema.required ?? []).includes('rights'));
});

test('function: /providers/{id}/dossier and ?include=dossier serve dossiers with proper errors', async () => {
  const sampleDossier = { providerId: 'a', lastUpdated: '2026-12-31', summary: 'Deep summary', keyPoints: ['One', 'Two', 'Three'] };
  const makeCtx = (pathAndQuery, dossierMap = { a: sampleDossier }) => {
    const request = new Request(`https://pw.example${pathAndQuery}`);
    const env = {
      ASSETS: {
        fetch: async (req) => {
          const p = new URL(req.url ?? req).pathname;
          if (p === '/providers.json') {
            return new Response(JSON.stringify({ meta: { version: '9.9.9', lastUpdated: '2026-12-31' }, providers: rows }), {
              headers: { 'content-type': 'application/json' },
            });
          }
          const m = p.match(/^\/api\/v1\/dossiers\/([a-z0-9-]+)\.json$/);
          if (m && dossierMap[m[1]]) {
            return new Response(JSON.stringify(dossierMap[m[1]]), { headers: { 'content-type': 'application/json' } });
          }
          return new Response('not found', { status: 404 });
        },
      },
    };
    return { request, env };
  };

  const dRes = await getDossier({ ...makeCtx('/api/v1/providers/a/dossier'), params: { id: 'a' } });
  assert.equal(dRes.status, 200);
  const dBody = await dRes.json();
  assert.equal(dBody.data.summary, 'Deep summary');
  assert.equal(dBody.meta.license, 'CC-BY-SA-4.0');

  const noDossier = await getDossier({ ...makeCtx('/api/v1/providers/b/dossier'), params: { id: 'b' } });
  assert.equal(noDossier.status, 404);

  const inc = await getOne({ ...makeCtx('/api/v1/providers/a?include=dossier'), params: { id: 'a' } });
  assert.equal(inc.status, 200);
  const incBody = await inc.json();
  assert.equal(incBody.data.dossier.summary, 'Deep summary');

  const incMissing = await getOne({ ...makeCtx('/api/v1/providers/b?include=dossier'), params: { id: 'b' } });
  assert.equal(incMissing.status, 200);
  assert.equal((await incMissing.json()).data.dossier, null);

  const badInc = await getOne({ ...makeCtx('/api/v1/providers/a?include=bogus'), params: { id: 'a' } });
  assert.equal(badInc.status, 400);
});
