import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderBrief, renderSitemap, plainEnglish, PLAIN, escapeHtml, SITE } from '../scripts/lib/briefs.mjs';
import { VOCAB } from '../scripts/lib/v2-fields.mjs';
import { loadDossiers } from '../scripts/lib/dossiers.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataset = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'providers.json'), 'utf-8'));
const rows = dataset.providers;
const root = path.join(__dirname, '..');
// A dossier may say a term "is undefined"; only a leaked value is a bug, so the
// dossier's own bullets are taken out before the check.
const withoutDossierProse = (html, dossier) => (dossier?.keyPoints ?? []).reduce((h, p) => h.split(p).join(''), html);
const meta = { lastUpdated: dataset.meta.lastUpdated };

const base = () => ({
  id: 'x-api',
  name: 'X',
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
  privacyUrl: 'https://x.example/privacy',
  sourceDate: '2026-09-30',
  incidents: [],
  evidence: [],
});

test('every providers.json row renders a brief with no undefined/null text', () => {
  for (const row of rows) {
    const html = withoutDossierProse(renderBrief(row, meta), loadDossiers(root).get(row.id));
    assert.ok(html.startsWith('<!DOCTYPE html>'), `${row.id}: not a full document`);
    assert.ok(!/undefined/.test(html), `${row.id}: rendered "undefined"`);
    assert.ok(!/\bnull\b/.test(html), `${row.id}: rendered "null"`);
    assert.ok(html.includes(`<link rel="canonical" href="${SITE}/p/${row.id}" />`), `${row.id}: missing canonical`);
    assert.ok(html.includes(`href="/api/v1/providers/${row.id}"`), `${row.id}: missing JSON link`);
    assert.ok(html.includes('Not legal advice'), `${row.id}: missing not-legal-advice line`);
    assert.ok(html.includes('Back to tracker'), `${row.id}: missing back link`);
  }
});

test('escapes every value from the row', () => {
  const row = base();
  row.training = { label: '<b>Off</b>', detail: '<script>alert(1)</script>', default: 'off', optOut: 'not-needed' };
  row.name = 'Evil <img src=x onerror=alert(2)>';
  row.notes = 'a "quoted" & <i>note</i>';
  row.incidents = [{
    date: '2026-01',
    type: 'breach',
    confirmed: true,
    summary: '<script>alert(3)</script>',
    sourceUrl: 'https://x.example/a?b=1&c=2',
  }];
  row.evidence = [{ field: 'training', url: 'https://x.example/a?b=1&c=2', quote: '<script>alert(4)</script>', retrieved: '2026-09-30' }];
  row.compliance = { dpa: 'public' };
  const html = renderBrief(row, meta);
  assert.ok(!/<script>alert/.test(html), 'raw script tag leaked into output');
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'), 'detail not escaped');
  assert.ok(html.includes('&lt;script&gt;alert(3)&lt;/script&gt;'), 'incident summary not escaped');
  assert.ok(html.includes('&lt;script&gt;alert(4)&lt;/script&gt;'), 'evidence quote not escaped');
  assert.ok(html.includes('Evil &lt;img src=x onerror=alert(2)&gt;'), 'name not escaped');
  assert.ok(html.includes('a &quot;quoted&quot; &amp; &lt;i&gt;note&lt;/i&gt;'), 'notes not escaped');
  assert.ok(html.includes('href="https://x.example/a?b=1&amp;c=2"'), 'url not attribute-escaped');
  assert.equal(escapeHtml('<&>"\''), '&lt;&amp;&gt;&quot;&#39;');
  assert.equal(escapeHtml(null), '');
});

test('plainEnglish phrases every VOCAB value without undefined/null', () => {
  const builders = {
    'training.default': (v) => { const r = base(); r.training.default = v; r.training.optOut = 'setting'; return r; },
    'training.optOut': (v) => { const r = base(); r.training.default = 'on'; r.training.optOut = v; return r; },
    'retention.kind': (v) => { const r = base(); r.retention = { label: 'l', detail: 'd', kind: v }; if (v === 'fixed') r.retention.days = 7; return r; },
    'zdr.access': (v) => { const r = base(); r.zdr.access = v; return r; },
    'compliance.dpa': (v) => { const r = base(); r.compliance = { dpa: v }; return r; },
    'compliance.soc2': (v) => { const r = base(); r.compliance = { soc2: v }; return r; },
    'compliance.hipaaBaa': (v) => { const r = base(); r.compliance = { hipaaBaa: v }; return r; },
    'incidents.type': (v) => { const r = base(); r.incidents = [{ date: '2026-01', type: v, confirmed: true, summary: 's', sourceUrl: 'https://x.example/i' }]; return r; },
    'rights.inputOwnership': (v) => { const r = base(); r.rights = { label: 'l', detail: 'd', inputOwnership: v }; return r; },
    'rights.outputOwnership': (v) => { const r = base(); r.rights = { label: 'l', detail: 'd', outputOwnership: v }; return r; },
    'rights.outputUniqueness': (v) => { const r = base(); r.rights = { label: 'l', detail: 'd', outputUniqueness: v }; return r; },
    'rights.contentLicenseScope': (v) => { const r = base(); r.rights = { label: 'l', detail: 'd', contentLicenseScope: v }; return r; },
    'rights.contentLicenseTraining': (v) => { const r = base(); r.rights = { label: 'l', detail: 'd', contentLicenseTraining: v }; return r; },
    'rights.licenseTerminationSurvival': (v) => { const r = base(); r.rights = { label: 'l', detail: 'd', licenseTerminationSurvival: v }; return r; },
    'rights.optOutLicenseEffect': (v) => { const r = base(); r.rights = { label: 'l', detail: 'd', optOutLicenseEffect: v }; return r; },
    'rights.derivedDataRights': (v) => { const r = base(); r.rights = { label: 'l', detail: 'd', derivedDataRights: v }; return r; },
    'rights.contentConfidentiality': (v) => { const r = base(); r.rights = { label: 'l', detail: 'd', contentConfidentiality: v }; return r; },
    'rights.thirdPartyContentSharing': (v) => { const r = base(); r.rights = { label: 'l', detail: 'd', thirdPartyContentSharing: v }; return r; },
    'rights.feedbackRights': (v) => { const r = base(); r.rights = { label: 'l', detail: 'd', feedbackRights: v }; return r; },
    'rights.ipIndemnity': (v) => { const r = base(); r.rights = { label: 'l', detail: 'd', ipIndemnity: v }; return r; },
  };
  for (const [field, values] of Object.entries(VOCAB)) {
    assert.ok(builders[field], `no test builder for ${field}`);
    assert.deepEqual(Object.keys(PLAIN[field]).sort(), [...values].sort(), `${field}: PLAIN does not cover the vocabulary`);
    for (const value of values) {
      assert.equal(typeof PLAIN[field][value], 'function', `${field}.${value}: no phrase`);
      const sentences = plainEnglish(builders[field](value));
      assert.ok(sentences.length > 0, `${field}.${value}: no sentence produced`);
      const text = sentences.join(' ');
      assert.ok(!/undefined|\bnull\b/.test(text), `${field}.${value}: "${text}"`);
      assert.ok(text.trim().length > 0);
    }
  }
});

test('plainEnglish reads the structured fields', () => {
  const row = base();
  assert.deepEqual(plainEnglish(row), [
    'Does not train on your data by default',
    'Keeps your data for 30 days',
    'Zero data retention: on by default',
    'Processing location: the US',
  ]);

  row.training = { label: 'On', detail: 'd', default: 'on', optOut: 'setting' };
  assert.equal(plainEnglish(row)[0], 'Trains on your data by default; you can opt out in settings');

  row.training = { label: 'Permitted', detail: 'd', default: 'permitted', optOut: 'none' };
  assert.equal(plainEnglish(row)[0], "Terms allow training on your data but don't say it happens by default; there is no opt-out");

  row.training = { label: 'Off', detail: 'd', default: 'off', optOut: 'setting' };
  assert.equal(plainEnglish(row)[0], 'Does not train on your data by default');

  row.zdr = { label: 'l', detail: 'd', status: 'none', access: 'self-serve' };
  assert.ok(plainEnglish(row).includes('Zero data retention: switch it on yourself'));

  row.location = { label: 'l', flag: '❓', detail: 'd', regions: [] };
  assert.ok(plainEnglish(row).includes('Processing location not disclosed'));

  row.training = { label: 'l', detail: 'd', default: 'silent', optOut: 'silent' };
  assert.ok(plainEnglish(row).some((s) => s.includes("Documents don't say")));
});

test('partial default ZDR keeps scope and storage exceptions in the summary', () => {
  const row = base();
  row.training = { default: 'permitted', label: 'Off on covered endpoints only' };
  row.retention = { kind: 'transient', label: 'Transient except for batch files' };
  row.zdr = { status: 'partial', access: 'default', label: 'Synchronous requests only' };
  const summary = plainEnglish(row).join(' ');
  assert.match(summary, /Off on covered endpoints only/);
  assert.match(summary, /Transient except for batch files/);
  assert.match(summary, /Synchronous requests only/);
  assert.doesNotMatch(summary, /only while your request is in flight/);
});

test('incident background renders inside the Incidents section', () => {
  const withIncidents = rows.find((r) => r.incidents.length && r.incidentDetail);
  const html = renderBrief(withIncidents, meta);
  const marker = 'class="incident-background"';
  assert.ok(html.includes(marker), 'missing incident background');
  assert.ok(html.indexOf('<h2>Incidents</h2>') < html.indexOf(marker), 'background is outside the Incidents section');

  const onlyBackground = base();
  onlyBackground.incidentDetail = 'Mar 2023: something happened.';
  const bare = renderBrief(onlyBackground, meta);
  assert.ok(bare.includes('<h2>Incidents</h2>'));
  assert.ok(bare.includes('Mar 2023: something happened.'));
});

test('sitemap lists the tracker root, /compare, the ChatGPT comparison, /api-docs and every brief page', () => {
  const xml = renderSitemap(rows, meta);
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.ok(locs.includes(`${SITE}/api-docs`));
  assert.ok(locs.includes(`${SITE}/compare`));
  assert.ok(locs.includes(`${SITE}/compare/chatgpt-vs-api`));
  assert.ok(locs.includes(`${SITE}/compare/custom`));
  assert.equal(locs.length, 5 + rows.length);
  assert.equal(locs[0], `${SITE}/`);
  for (const row of rows) {
    assert.ok(locs.includes(`${SITE}/p/${row.id}`), `${row.id}: missing from sitemap`);
    assert.ok(xml.includes(`<loc>${SITE}/p/${row.id}</loc>\n    <lastmod>${row.sourceDate}</lastmod>`), `${row.id}: lastmod is not sourceDate`);
  }
});

test('long incident histories collapse to one at-a-glance line', () => {
  const r = structuredClone(rows.find((x) => x.id === 'deepseek-api'));
  const lines = plainEnglish(r).filter((l) => /incident|allegation|Confirmed|Alleged/.test(l));
  assert.equal(lines.length, 1);
  assert.match(lines[0], /^\d+ confirmed incidents \(.+ – .+\); see Incidents below$/);
});

test('short incident lists name each one without doubling "alleged"', () => {
  const r = structuredClone(rows.find((x) => x.id === 'deepseek-api'));
  r.incidents = [
    { date: '2026-02', type: 'allegation', confirmed: false, summary: 's', sourceUrl: 'https://n.example' },
    { date: '2026-03', type: 'breach', confirmed: false, summary: 's', sourceUrl: 'https://n.example' },
  ];
  const lines = plainEnglish(r).filter((l) => /allegation|breach/.test(l));
  assert.deepEqual(lines, ['Unconfirmed allegation of misconduct (Feb 2026)', 'Alleged breach (Mar 2026)']);
});

test('sibling-surface switcher renders for multi-surface families and hides for single-surface rows', () => {
  const api = rows.find((x) => x.id === 'anthropic-api');
  const consumer = rows.find((x) => x.id === 'anthropic-claude');
  const siblings = [
    { id: api.id, surface: api.surface, surfaceType: api.surfaceType, rating: api.rating },
    { id: consumer.id, surface: consumer.surface, surfaceType: consumer.surfaceType, rating: consumer.rating },
  ];
  const html = renderBrief(api, { ...meta, siblings });
  assert.ok(html.includes('Surfaces for Anthropic:'), 'missing switcher label');
  assert.ok(html.includes('aria-current="page"'), 'current surface not marked active');
  assert.ok(html.includes('href="/p/anthropic-claude"'), 'missing link to sibling surface');

  const solo = renderBrief(rows.find((x) => x.id === 'inco-api'), { ...meta, siblings: [{ id: 'inco-api', surface: 'API', surfaceType: 'api', rating: 'caution' }] });
  assert.ok(!solo.includes('class="sibling-bar"'), 'switcher should not render for single-surface rows');
});

test('category breadcrumb links to filtered directory and category peers render rail + prev/next nav', () => {
  const sandboxes = rows
    .filter((x) => x.category === 'sandboxes')
    .sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }));
  const peers = sandboxes.map((p) => ({ id: p.id, name: p.name, surface: p.surface, rating: p.rating }));
  const instabox = sandboxes.find((x) => x.id === 'instabox');
  const html = renderBrief(instabox, { ...meta, categoryPeers: peers });
  assert.ok(html.includes('href="/?cat=sandboxes#directory">Sandboxes</a>'), 'breadcrumb category should link to filtered directory');
  assert.ok(html.includes('href="/compare?cat=sandboxes"'), 'missing compare-category link');
  assert.ok(html.includes('class="cat-rail"'), 'missing sidebar category rail');
  assert.ok(html.includes('<select class="cat-jump"'), 'missing category jump select');
  assert.ok(html.includes('value="/p/instabox" selected'), 'current provider should be selected in jump menu');
  assert.ok(html.includes('class="cat-nav"'), 'missing bottom category nav');
  assert.ok(html.includes('href="/p/e2b"'), 'missing previous peer link');
  assert.ok(html.includes('href="/p/sprites"'), 'missing next peer link');

  const withoutPeers = renderBrief(instabox, meta);
  assert.ok(withoutPeers.includes('href="/?cat=sandboxes#directory">Sandboxes</a>'), 'breadcrumb link should render without peers');
  assert.ok(!withoutPeers.includes('class="cat-rail"'), 'category rail should not render when peers are absent');
  assert.ok(!withoutPeers.includes('class="cat-nav"'), 'bottom category nav should not render when peers are absent');
});

test('brief mobile rail CSS cannot stretch tracks past container and TOC anchors always resolve', () => {
  const sample = renderBrief(rows.find((r) => r.id === 'amp'), meta);
  assert.ok(sample.includes('.cat-rail { padding-top: 18px; border-top: 1px solid var(--border); display: grid; grid-template-columns: minmax(0, 1fr); gap: 10px; min-width: 0; }'), 'cat-rail explicit 1fr track');
  assert.ok(sample.includes('.brief-rail { position: static; gap: 16px; grid-template-columns: minmax(0, 1fr); min-width: 0; }'), 'mobile brief-rail explicit 1fr track');
  assert.ok(sample.includes('.toc { min-width: 0; }'), 'mobile toc min-width 0');
  assert.ok(sample.includes('.brief-sub .badge-api, .brief-sub .badge-consumer { white-space: normal;'), 'long surface badges can wrap');
  assert.ok(sample.includes('scroll-margin-top: var(--brief-anchor-offset, 84px);'), 'scroll margin tracks header offset variable');
  const bqRule = sample.match(/\n {4}blockquote \{[^}]*\}/)[0];
  assert.ok(bqRule.includes('overflow-wrap: anywhere;'), 'blockquote long tokens wrap');
  const notesRule = sample.match(/\n {4}\.brief-notes \{[^}]*\}/)[0];
  assert.ok(notesRule.includes('overflow-wrap: anywhere;'), 'brief notes long tokens wrap');

  const dossiers = loadDossiers(root);
  for (const row of rows) {
    const peers = rows.filter((p) => p.category === row.category).map((p) => ({ id: p.id, name: p.name, surface: p.surface, rating: p.rating }));
    const html = renderBrief(row, { ...meta, categoryPeers: peers }, dossiers.get(row.id));
    const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));
    const tocHrefs = [...html.matchAll(/<nav class="toc"[\s\S]*?<\/nav>/g)].flatMap((b) => [...b[0].matchAll(/href="#([^"]+)"/g)].map((m) => m[1]));
    assert.ok(tocHrefs.length > 0, `${row.id}: TOC rendered`);
    for (const h of tocHrefs) assert.ok(ids.has(h), `${row.id}: TOC target #${h} exists`);
    assert.equal(tocHrefs.includes('rights'), Boolean(row.rights), `${row.id}: rights TOC entry matches rights section`);
    assert.equal(ids.has('rights'), Boolean(row.rights), `${row.id}: #rights section matches rights data`);
  }

  // Syntax-check all inline scripts on a rendered brief (including TOC_JS).
  const inlineScripts = [...sample.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).filter((s) => s.trim());
  assert.ok(inlineScripts.some((s) => s.includes('--brief-anchor-offset') && s.includes('ResizeObserver')), 'dynamic header offset script present');
  for (const s of inlineScripts) assert.doesNotThrow(() => new Function(s));
});

