import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadDossiers, validateDossier, DOSSIER_VOCAB } from '../scripts/lib/dossiers.mjs';
import { renderBrief } from '../scripts/lib/briefs.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');
const dataset = JSON.parse(fs.readFileSync(path.join(root, 'providers.json'), 'utf-8'));
const providerMap = new Map(dataset.providers.map((p) => [p.id, p]));
const providerIds = new Set(providerMap.keys());
const dossiers = loadDossiers(root);

test('all dossiers/*.json files pass validation and match providers.json ids', () => {
  assert.ok(dossiers.size >= 3, 'expected at least the 3 pilot dossiers');
  for (const [filenameId, dossier] of dossiers.entries()) {
    const errors = validateDossier(dossier, { providerIds, filenameId });
    assert.deepEqual(errors, [], `${filenameId}: ${errors.join('; ')}`);
  }
});

test('every dossier renders cleanly into /p/<id> with no undefined/null text', () => {
  for (const [id, dossier] of dossiers.entries()) {
    const row = providerMap.get(id);
    // The dossier may say a term "is undefined"; take its own text out first.
    const html = (dossier.keyPoints ?? []).reduce((h, p) => h.split(p).join(''), renderBrief(row, { lastUpdated: dataset.meta.lastUpdated }, dossier));
    assert.ok(html.includes('Deep dossier'), `${id}: missing Deep dossier badge`);
    assert.ok(html.includes('id="matrix"'), `${id}: missing matrix section`);
    assert.ok(html.includes('id="sources"'), `${id}: missing tracked sources section`);
    assert.ok(!/undefined/.test(html), `${id}: rendered "undefined"`);
    assert.ok(!/\bnull\b/.test(html), `${id}: rendered "null"`);
  }
});

test('validateDossier catches bad providerId, mismatched filename, bad URL, and invalid vocab', () => {
  const bad = {
    providerId: 'missing-provider',
    lastUpdated: '2026/12/10',
    summary: '',
    corporate: { entity: '', jurisdiction: '' },
    sources: [{ title: 'T', url: 'http://insecure.example', role: 'invalid', fetchMethod: 'magic', retrieved: 'bad' }],
    matrix: [{ label: '', training: 'off', retention: '30d', sourceUrl: 'not-a-url' }],
    contractGaps: [{ topic: 'G', severity: 'bogus', summary: 's', contractSource: 'http://bad' }],
    subprocessors: { listType: 'unknown', summary: 's', noticeDays: -1 },
    relays: [{ model: '', operator: 'Op', jurisdiction: 'US' }],
    changelog: [{ date: 'bad', title: 't', summary: 's', sourceUrl: 'http://bad' }],
  };
  const errs = validateDossier(bad, { providerIds, filenameId: 'other-id' });
  assert.ok(errs.some((e) => e.includes('must match filename')));
  assert.ok(errs.some((e) => e.includes('does not exist in providers.json')));
  assert.ok(errs.some((e) => e.includes('lastUpdated must be YYYY-MM-DD')));
  assert.ok(errs.some((e) => e.includes('sources[0].url must be an https URL')));
  assert.ok(errs.some((e) => e.includes('sources[0].role invalid')));
  assert.ok(errs.some((e) => e.includes('sources[0].fetchMethod invalid')));
  assert.ok(errs.some((e) => e.includes('contractGaps[0].severity invalid')));
  assert.ok(errs.some((e) => e.includes('subprocessors.listType invalid')));
  assert.ok(errs.some((e) => e.includes('subprocessors.noticeDays')));
  assert.ok(errs.some((e) => e.includes('changelog[0].date')));
});

test('validateDossier rejects unknown properties and non-string optional fields', () => {
  const malformed = {
    providerId: 'anthropic-api',
    lastUpdated: '2026-12-10',
    summary: 'ok',
    extraRootKey: true,
    corporate: { entity: 'Anthropic', jurisdiction: 'US', address: { street: '123 Main' } },
    sources: [{ title: 'T', url: 'https://example.com', role: 'terms', fetchMethod: 'html', retrieved: '2026-12-10', notes: 42 }],
    matrix: [{ label: 'API', training: 'off', retention: '30d', processor: ['nested'] }],
  };
  const errs = validateDossier(malformed, { providerIds, filenameId: 'anthropic-api' });
  assert.ok(errs.some((e) => e.includes('unexpected property "extraRootKey"')));
  assert.ok(errs.some((e) => e.includes('corporate.address must be a string')));
  assert.ok(errs.some((e) => e.includes('sources[0].notes must be a string')));
  assert.ok(errs.some((e) => e.includes('matrix[0].processor must be a string')));
});

test('renderBrief escapes HTML in every dossier field', () => {
  const row = providerMap.get('anthropic-api');
  const evilDossier = {
    providerId: row.id,
    lastUpdated: '2026-12-10',
    summary: '<script>alert("summary")</script>\n\nAsk about cache coverage.',
    corporate: {
      entity: '<img src=x onerror=alert(1)>',
      jurisdiction: 'US & <EU>',
      privacyContact: 'Privacy <desk@example.com>',
      governingLaw: '<b>CA</b>',
    },
    sources: [{
      title: '<script>alert("src")</script>',
      url: 'https://example.com/a?x=1&y=2',
      role: DOSSIER_VOCAB['sources.role'][0],
      fetchMethod: DOSSIER_VOCAB['sources.fetchMethod'][0],
      retrieved: '2026-12-10',
      notes: '<i>note</i>',
    }],
    matrix: [{
      label: '<script>alert("m")</script>',
      training: 'Off & <safe>',
      retention: '30d',
      notes: '<svg onload=alert(1)>',
    }],
    contractGaps: [{
      topic: '<script>alert("g")</script>',
      severity: 'conflict',
      summary: '<b>gap</b>',
      quote: '"quoted" <script>alert("q")</script>',
    }],
    subprocessors: {
      listType: 'public',
      summary: '<em>sp</em>',
      namedVendors: ['<script>alert("v")</script>'],
    },
    relays: [{
      model: '<script>alert("r")</script>',
      operator: 'Op',
      jurisdiction: 'SG',
    }],
    changelog: [{
      date: '2026-12-10',
      title: '<script>alert("c")</script>',
      summary: 'diff',
      sourceUrl: 'https://example.com/diff?a=1&b=2',
      quotes: [{ label: '<b>old</b>', text: '<script>alert("cq")</script>' }],
    }],
  };
  const html = renderBrief(row, { lastUpdated: '2026-12-10' }, evilDossier);
  assert.ok(!/<script>alert/.test(html), 'raw script tag leaked from dossier');
  assert.ok(!/<img src=x onerror/.test(html), 'raw img onerror leaked from dossier');
  assert.ok(!/<svg onload/.test(html), 'raw svg onload leaked from dossier');
  assert.ok(html.includes('&lt;script&gt;alert(&quot;summary&quot;)&lt;/script&gt;'));
  const overview = html.split('class="dossier-summary"')[1].split('</section>')[0];
  assert.ok(overview.includes('<p>Ask about cache coverage.</p>'));
  assert.ok(overview.includes('Privacy &lt;desk@example.com&gt;'));
  assert.ok(html.includes('href="https://example.com/a?x=1&amp;y=2"'));
});

test('validateDossier accepts 3-4 keyPoints and rejects bad shapes', () => {
  const base = providerMap.get('anthropic-api');
  const dossier = {
    providerId: base.id,
    lastUpdated: '2026-12-10',
    summary: 'ok',
    corporate: { entity: 'Anthropic', jurisdiction: 'US' },
    sources: [{ title: 'T', url: 'https://example.com', role: 'terms', fetchMethod: 'html', retrieved: '2026-12-10' }],
    matrix: [{ label: 'API', training: 'off', retention: '30d' }],
  };
  assert.deepEqual(validateDossier({ ...dossier, keyPoints: ['One.', 'Two.', 'Three.'] }, { providerIds, filenameId: base.id }), []);
  assert.deepEqual(validateDossier({ ...dossier, keyPoints: ['One.', 'Two.', 'Three.', 'Four.'] }, { providerIds, filenameId: base.id }), []);
  const tooFew = validateDossier({ ...dossier, keyPoints: ['One.', 'Two.'] }, { providerIds, filenameId: base.id });
  assert.ok(tooFew.some((e) => e.includes('keyPoints must have 3-4 entries')));
  const tooMany = validateDossier({ ...dossier, keyPoints: ['a', 'b', 'c', 'd', 'e'] }, { providerIds, filenameId: base.id });
  assert.ok(tooMany.some((e) => e.includes('keyPoints must have 3-4 entries')));
  const tooLong = validateDossier({ ...dossier, keyPoints: ['a', 'b', 'x'.repeat(161)] }, { providerIds, filenameId: base.id });
  assert.ok(tooLong.some((e) => e.includes('keyPoints[2] is 161 characters')));
  const bad = validateDossier({ ...dossier, keyPoints: ['a', 'b', 42] }, { providerIds, filenameId: base.id });
  assert.ok(bad.some((e) => e.includes('keyPoints[2] must be a non-empty string')));
  const notArray = validateDossier({ ...dossier, keyPoints: 'Three bullets' }, { providerIds, filenameId: base.id });
  assert.ok(notArray.some((e) => e.includes('keyPoints must be an array')));
});
