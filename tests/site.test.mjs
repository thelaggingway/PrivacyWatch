import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderHome, renderLlmsTxt, renderBriefMarkdown, renderNotFound } from '../scripts/lib/site.mjs';
import { renderBrief, SITE } from '../scripts/lib/briefs.mjs';
import { loadDossiers } from '../scripts/lib/dossiers.mjs';
import { buildSearchIndex, rowSearchText } from '../scripts/lib/search-index.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');
const dataset = JSON.parse(fs.readFileSync(path.join(root, 'providers.json'), 'utf-8'));
const rows = dataset.providers;
const meta = { lastUpdated: dataset.meta.lastUpdated, version: dataset.meta.version };
const intro = fs.readFileSync(path.join(root, 'llms-intro.md'), 'utf-8');
const dossiers = loadDossiers(root);

test('the directory and both brief formats cover all four questions for each product', () => {
  const home = renderHome(rows, meta);
  for (const row of rows) {
    const chip = home.split(`class="chip" href="/p/${row.id}"`)[1].split('</a>')[0];
    const html = renderBrief(row, meta, dossiers.get(row.id));
    const md = renderBriefMarkdown(row, meta, dossiers.get(row.id));
    for (const field of ['training', 'retention', 'zdr', 'location']) {
      assert.ok(chip.includes(`data-field="${field}"`), `${row.id} ${field}`);
      assert.ok(html.includes(`id="${field}-evidence"`));
      assert.ok(md.includes(`### ${field.toUpperCase() === 'ZDR' ? 'Zero data retention' : field[0].toUpperCase() + field.slice(1)} · `));
    }
    assert.ok(!md.includes('Not reviewed'), row.id);
  }
});

test('training assessments follow the product and cite both sides of a dispute', () => {
  const off = rows.find(r => r.id === 'cursor-privacy-off');
  const sibling = rows.find(r => r.name === off.name && r.id !== off.id);
  assert.ok(!renderBrief(sibling, meta).includes('Conflicting evidence'));
  for (const text of [renderBrief(off, meta), renderBriefMarkdown(off, meta)]) {
    const section = text.split('Evidence by topic').at(-1).split(/<\/section>|\n## /)[0];
    assert.ok(section.includes('Conflicting evidence'));
    assert.ok(section.includes('https://cursor.com/data-use'));
    assert.ok(section.includes('https://cursor.com/terms-of-service'));
  }
  assert.throws(() => renderBrief({...off, evidence: []}, meta), /citation/);
});

const ldBlocks = (html) => [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));

test('home page lists every provider and links every surface without running JavaScript', () => {
  const html = renderHome(rows, meta);
  const markup = html.replace(/<script[\s\S]*?<\/script>/g, '');
  for (const row of rows) {
    assert.ok(markup.includes(`href="/p/${row.id}"`), `${row.id}: no link on the home page`);
  }
  for (const name of new Set(rows.map((r) => r.name))) {
    const escaped = name.replace(/&/g, '&amp;');
    assert.ok(markup.includes(`>${escaped}</a>`), `${name}: name missing from the home page`);
  }
  assert.ok(html.includes('href="/compare"'));
  assert.match(html, /<select class="rating-filter" id="rating">[\s\S]*<option value="caution">🟠 Caution \(\d+\)<\/option>/);
  assert.match(html, /<div class="fam" data-cat="[^"]*" data-search="[^"]*" data-ratings="[a-z -]+">/);
  assert.match(html, /<a class="chip" href="\/p\/[^"]*" data-rating="[a-z-]+"/);
  const [ld] = ldBlocks(html);
  assert.equal(ld.dateModified, meta.lastUpdated);
  assert.ok(!html.includes('data in China'), 'legend must not say China storage alone is High Risk');
});

test('llms.txt follows the spec order and links a Markdown brief for every surface', () => {
  const txt = renderLlmsTxt(rows, meta, intro);
  const lines = txt.split('\n');
  assert.equal(lines[0], '# The Fine Print', 'H1 must come first');
  const firstH2 = lines.findIndex((l) => l.startsWith('## '));
  assert.ok(lines.slice(1, firstH2).some((l) => l.startsWith('> ')), 'summary blockquote must precede the sections');
  assert.ok(!lines.slice(1).some((l) => l.startsWith('# ')), 'only one H1');
  for (const row of rows) {
    const link = `](${SITE}/p/${row.id}.md)`;
    const hits = lines.filter((l) => l.includes(link));
    assert.equal(hits.length, 1, `${row.id}: expected exactly one llms.txt entry`);
    if (row.zdr.status === 'partial' && row.zdr.access === 'default') {
      assert.ok(hits[0].includes(row.zdr.label), `${row.id}: missing ZDR limits`);
    }
    assert.ok(lines.indexOf(hits[0]) > firstH2, `${row.id}: entry must sit in an H2 file-list section`);
  }
});

test('every Markdown brief renders its evidence and dossier with no undefined values', () => {
  for (const row of rows) {
    const dossier = dossiers.get(row.id) ?? null;
    const md = renderBriefMarkdown(row, meta, dossier);
    assert.ok(md.startsWith(`# ${row.name}`), `${row.id}: missing title`);
    for (const p of dossier?.keyPoints ?? []) assert.ok(md.includes(p), `${row.id}: missing key point`);
    // The dossier may say a term "is undefined"; take its own text out first.
    const own = (dossier?.keyPoints ?? []).reduce((h, p) => h.split(p).join(''), md);
    assert.ok(!/\bundefined\b|\[object Object\]|: null\b/.test(own), `${row.id}: leaked an empty value`);
    for (const e of row.evidence ?? []) {
      if (e.quote) assert.ok(md.includes(e.quote.replace(/\s+/g, ' ').trim()), `${row.id}: missing evidence quote for ${e.field}`);
    }
    if (dossiers.has(row.id)) assert.ok(md.includes('## Overview'), `${row.id}: dossier summary missing`);
  }
});

test('brief JSON-LD parses, points at the Markdown and JSON forms, and cannot close its script tag', () => {
  const row = structuredClone(rows.find((r) => r.id === 'capy'));
  row.surface = 'Evil </script><script>alert(1)</script>';
  const html = renderBrief(row, meta, null);
  assert.ok(!html.includes('</script><script>alert(1)'), 'raw value escaped its script element');
  const [ld] = ldBlocks(html);
  assert.equal(ld.identifier, 'capy');
  assert.deepEqual(ld.distribution.map((d) => d.contentUrl), [`${SITE}/api/v1/providers/capy`, `${SITE}/p/capy.md`]);
  assert.ok(html.includes('<link rel="alternate" type="text/markdown" href="/p/capy.md" />'));
});

test('404 page is not indexed and links back to the directory', () => {
  const html = renderNotFound(meta);
  assert.ok(html.includes('noindex'));
  assert.ok(html.includes('href="/"'));
});

test('directory tabs carry category slugs and sync cat/q filters to the URL', () => {
  const html = renderHome(rows, meta);
  assert.ok(html.includes('id="directory"'), 'missing directory anchor');
  assert.ok(html.includes('data-tab="Sandboxes" data-slug="sandboxes"'), 'Sandboxes tab missing slug');
  assert.ok(html.includes("params.set('cat',"), 'directory script should sync cat param to URL');
  assert.ok(html.includes("initial.get('cat')"), 'directory script should restore cat param from URL');
});

test('global header search renders across every page and indexes directory records', () => {
  const home = renderHome(rows, meta);
  const brief = renderBrief(rows[0], meta, dossiers.get(rows[0].id));
  const notFound = renderNotFound(meta);
  const compare = fs.readFileSync(path.join(root, 'compare.html'), 'utf-8');
  const apiDocs = fs.readFileSync(path.join(root, 'api-docs.html'), 'utf-8');
  for (const [label, html] of [['home', home], ['brief', brief], ['404', notFound], ['compare', compare], ['api-docs', apiDocs]]) {
    assert.ok(html.includes('class="global-search"'), `${label}: missing global-search form`);
    assert.ok(html.includes('class="global-search-btn"'), `${label}: missing magnifying glass submit button`);
    assert.ok(html.includes('/assets/search.js'), `${label}: missing search.js script`);
  }

  const index = buildSearchIndex(rows);
  assert.equal(index.length, rows.length);
  const mistral = index.find((r) => r.id === 'mistral');
  assert.ok(mistral, 'mistral missing from search index');
  assert.ok(mistral.tags.includes('zdr'), 'mistral should have zdr tag');
  assert.ok(mistral.tags.includes('dpa'), 'mistral should have dpa tag');
  assert.ok(mistral.body.toLowerCase().includes('preview'), 'mistral search body should include preview text');

  const mistralRow = rows.find((r) => r.id === 'mistral');
  const text = rowSearchText(mistralRow);
  assert.ok(text.includes('mistral') && text.includes('zdr') && text.includes('preview') && text.includes('europe'));
});


