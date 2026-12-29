import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  SHAPES, renderCard, renderPrintCard, shortVersion, splitSentences, logoFile, logoImagePath, CARD_SITE, assertWellFormed,
} from '../scripts/lib/cards.mjs';
import { renderBrief, CARD_SHAPES, CARD_JS } from '../scripts/lib/briefs.mjs';
import { renderBriefMarkdown } from '../scripts/lib/site.mjs';
import { loadDossiers } from '../scripts/lib/dossiers.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');
const dataset = JSON.parse(fs.readFileSync(path.join(root, 'providers.json'), 'utf-8'));
const rows = dataset.providers;
const dossiers = loadDossiers(root);
const byId = new Map(rows.map((r) => [r.id, r]));

const siblingsFor = (row) => rows.filter((r) => r.name === row.name && r.id !== row.id).map((r) => ({ id: r.id }));
const optionsFor = (row, dossier = dossiers.get(row.id) ?? null) => ({
  dossier, siblings: siblingsFor(row),
});
const render = (row, shape, dossier) => renderCard(row, shape, optionsFor(row, dossier));
const printOptions = (row, shape, dossier = dossiers.get(row.id) ?? null) => ({
  dossier, siblings: siblingsFor(row), printLogo: logoFile(root, row.name) ? logoImagePath(row.id, shape) : '',
});
const baseDossier = (id, extra = {}) => ({
  providerId: id,
  lastUpdated: '2026-12-10',
  summary: 'Summary sentence one. Summary sentence two.',
  ...extra,
});

test('every provider has a logo file for its cards', () => {
  for (const row of rows) assert.ok(logoFile(root, row.name), `${row.id}: no logo file`);
});

test('every providers.json row renders all three shapes at the exact page size', () => {
  assert.deepEqual(Object.keys(SHAPES), ['portrait', 'landscape', 'a4']);
  assert.deepEqual(Object.values(SHAPES).map((s) => [s.width, s.height]), [[1080, 1350], [1200, 630], [794, 1123]]);
  for (const row of rows) {
    for (const [shape, { width, height }] of Object.entries(SHAPES)) {
      const svg = render(row, shape);
      assert.ok(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"'), `${row.id} ${shape}: not an SVG`);
      assert.ok(svg.includes(`width="${width}" height="${height}"`), `${row.id} ${shape}: wrong page size`);
      assert.ok(svg.includes(`<foreignObject x="0" y="0" width="${width}" height="${height}">`), `${row.id} ${shape}: no foreignObject`);
      assert.ok(!/LAYOUT OVERFLOW/.test(svg), `${row.id} ${shape}: layout does not fit`);
      assert.doesNotThrow(() => assertWellFormed(svg), `${row.id} ${shape}: not well-formed XML`);
      // A dossier may say a term "is undefined"; only a leaked value ("undefined,") is a bug.
      assert.ok(!/undefined/.test(svg.replace(/undefined,/g, '')), `${row.id} ${shape}: rendered "undefined"`);
      assert.ok(!/\bnull\b/.test(svg), `${row.id} ${shape}: rendered "null"`);
      assert.ok(svg.includes(`class="logo" src="${logoImagePath(row.id, shape)}"`), `${row.id} ${shape}: logo path missing`);
    }
  }
});

test('a raw entity such as &nbsp; is caught as malformed XML', () => {
  assert.throws(() => assertWellFormed('<svg><foreignObject><div>a&nbsp;b</div></foreignObject></svg>'), /unescaped &nbsp;/);
  assert.throws(() => assertWellFormed('<svg><foreignObject><div>a & b</div></foreignObject></svg>'), /unescaped/);
  assert.throws(() => assertWellFormed('<svg><foreignObject><div>a</span></foreignObject></svg>'), /mismatched/);
  assert.doesNotThrow(() => assertWellFormed('<svg><foreignObject><div>a &amp; b<br/></div></foreignObject></svg>'));
});

test('cards carry the header, four tiles and the footer watermark', () => {
  const row = byId.get('deepseek-api');
  for (const shape of Object.keys(SHAPES)) {
    const svg = render(row, shape);
    assert.ok(svg.includes('DeepSeek'), `${shape}: name missing`);
    assert.ok(svg.includes('API · Inference'), `${shape}: surface and category missing`);
    assert.ok(svg.includes('High Risk'), `${shape}: rating badge missing`);
    assert.ok(svg.includes('▲ Incident'), `${shape}: incident marker missing`);
    for (const tile of ['Training', 'Retention', 'Zero data retention', 'Location']) {
      assert.ok(svg.includes(`>${tile}</div>`), `${shape}: ${tile} tile missing`);
    }
    assert.equal((svg.match(/class="tile"/g) ?? []).length, 4, `${shape}: expected four tiles`);
    assert.ok(svg.includes('The short version'), `${shape}: short version missing`);
    assert.ok(svg.includes('7 confirmed incidents'), `${shape}: incident line missing`);
    assert.ok(svg.includes('DeepSeek has 2 products rated separately'), `${shape}: sibling note missing`);
    for (const fact of ['The Fine Print', 'by WyrdWerk', `${CARD_SITE}/p/deepseek-api`, `Verified ${row.sourceDate}`, 'CC BY-SA 4.0', 'Not legal advice']) {
      assert.ok(svg.includes(fact), `${shape}: footer missing "${fact}"`);
    }
  }
});

test('watch-out rules per shape: portrait fills, landscape a few, A4 up to 8', () => {
  const row = byId.get('deepseek-api');
  const many = baseDossier(row.id, {
    contractGaps: Array.from({ length: 12 }, (_, i) => ({ topic: `Topic ${i + 1}`, severity: 'gap', summary: 's' })),
  });
  const landscape = render(row, 'landscape', many);
  const shownLandscape = (landscape.match(/class="gap"/g) ?? []).length;
  assert.ok(shownLandscape >= 1 && shownLandscape <= 2, `landscape: expected 1 or 2 warnings, got ${shownLandscape}`);
  const portrait = render(row, 'portrait', many);
  const shownPortrait = (portrait.match(/class="gap"/g) ?? []).length;
  assert.ok(shownPortrait >= 1 && shownPortrait < 12, `portrait: expected some but not all warnings, got ${shownPortrait}`);
  assert.ok(portrait.includes(`+ ${12 - shownPortrait} more in the full dossier`), 'portrait: overflow count missing');
  assert.ok(portrait.includes('>Contract gap<'), 'portrait: severity label missing');
  const a4 = render(row, 'a4', many);
  assert.equal((a4.match(/class="gap"/g) ?? []).length, 8, 'a4 should show up to 8 warnings');
  assert.ok(a4.includes('+ 4 more in the full dossier'), 'a4: overflow count missing');
});

test('portrait and A4 show compliance chips; landscape does not', () => {
  const row = byId.get('deepseek-api');
  assert.ok(render(row, 'portrait').includes('class="chip"'));
  assert.ok(render(row, 'a4').includes('>Compliance</div>'));
  assert.ok(!render(row, 'landscape').includes('class="chip"'));
});

test('values from providers.json and dossiers are escaped everywhere', () => {
  const evil = '<script>alert("x")</script> & <img src=x onerror=alert(1)>';
  const row = {
    ...byId.get('openai-api'),
    id: 'evil-api',
    name: evil,
    surface: evil,
    categoryLabel: evil,
    sourceDate: evil,
  };
  const dossier = baseDossier('evil-api', {
    summary: evil,
    keyPoints: [evil, evil, evil],
    contractGaps: [{ topic: evil, severity: 'conflict', summary: 's' }],
  });
  for (const shape of Object.keys(SHAPES)) {
    const svg = renderCard(row, shape, { dossier, siblings: [] });
    assert.ok(!/<script>alert/.test(svg), `${shape}: raw script tag leaked`);
    assert.ok(!/<img src=x/.test(svg), `${shape}: raw img tag leaked`);
    assert.ok(!/<foreignObject[^>]*>[^]*<script>/.test(svg), `${shape}: script inside the card`);
    assert.ok(svg.includes('&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;'), `${shape}: escaped text missing`);
  }
});

test('short version uses complete keyPoints, else two summary sentences capped at 300', () => {
  const row = byId.get('anthropic-api');
  const keyPoints = ['First point.', 'Second point.', 'Third point.'];
  assert.deepEqual(shortVersion(row, baseDossier(row.id, { keyPoints })), keyPoints);
  const two = baseDossier(row.id, { summary: 'One sentence here, long enough to read. A second sentence follows. A third must be dropped.' });
  assert.deepEqual(shortVersion(row, two), ['One sentence here, long enough to read. A second sentence follows.']);
  const long = `${'word '.repeat(80)}end. Another sentence.`;
  const capped = shortVersion(row, baseDossier(row.id, { summary: long }));
  assert.equal(capped.length, 1);
  assert.ok(capped[0].length <= 300, `capped bullet is ${capped[0].length} characters`);
  assert.ok(capped[0].endsWith('…'));
  // A partial or invalid keyPoints set is not trusted.
  assert.deepEqual(shortVersion(row, baseDossier(row.id, { keyPoints: ['Only one.'] })), ['Summary sentence one. Summary sentence two.']);
  assert.deepEqual(shortVersion(row, null), shortVersion(row, undefined));
  assert.ok(shortVersion(row, null).length > 0, 'falls back to the structured fields when there is no dossier');
  assert.ok(render(row, 'portrait', baseDossier(row.id, { keyPoints })).includes('Third point.'));
});

test('sentence splitting does not break on abbreviations', () => {
  assert.deepEqual(
    splitSentences('States by Carbon Copy Markets Inc. This dossier covers the rest.'),
    ['States by Carbon Copy Markets Inc.', 'This dossier covers the rest.'],
  );
  assert.deepEqual(splitSentences('See e.g. the DPA. Then this.'), ['See e.g. the DPA.', 'Then this.']);
  assert.deepEqual(splitSentences('Filed in the U.S. courts. Done.'), ['Filed in the U.S. courts.', 'Done.']);
  assert.deepEqual(splitSentences('The price is 3.5 dollars per call. Fine.'), ['The price is 3.5 dollars per call.', 'Fine.']);
});

test('the landscape card always fits, even with four long bullets and an incident line', () => {
  const row = byId.get('deepseek-api');
  const long = Array.from({ length: 4 }, (_, i) => `${'Long plain-English sentence number ' + i + ' '}${'filler '.repeat(30)}end.`);
  const svg = render(row, 'landscape', baseDossier(row.id, { keyPoints: long.map((p) => p.slice(0, 160)) }));
  assert.ok(!svg.includes('LAYOUT OVERFLOW'));
});

test('brief page offers a download menu and the script targets the built card files', () => {
  const row = byId.get('deepseek-api');
  const html = renderBrief(row, { lastUpdated: dataset.meta.lastUpdated }, dossiers.get(row.id));
  assert.ok(html.includes('aria-controls="cardMenu"'), 'menu toggle missing');
  assert.ok(html.includes('id="cardMenu" role="menu"'), 'menu list missing');
  assert.deepEqual(CARD_SHAPES.map((s) => s.shape), Object.keys(SHAPES));
  for (const { shape, label } of CARD_SHAPES) {
    assert.ok(html.includes(`data-card-shape="${shape}"`), `${shape}: menu item missing`);
    assert.ok(html.includes(`>${label}<`), `${shape}: label missing`);
  }
  assert.ok(CARD_JS('x-api').includes("'/cards/' + id + '-' + shape + '-print.svg'"), 'script must fetch the print card');
  assert.ok(CARD_JS('x-api').includes("var share = '/cards/' + id + '-' + shape + '.svg'"), 'script must fall back to the share card');
  assert.ok(CARD_JS('x-api').includes("'thefineprint-' + id + '-' + shape"), 'script must name the download');
  assert.ok(CARD_JS('x-api').includes("'.svg'"), 'script must fall back to the SVG');
  // The page CSP allows data: images but not blob: ones; a blob: image fails and the download falls back to SVG.
  assert.ok(CARD_JS('x-api').includes('reader.readAsDataURL(blob)'), 'script must load the card as a data URL');
});

test('keyPoints appear on the brief page above the overview and in the Markdown', () => {
  const row = byId.get('capy');
  const keyPoints = ['Bullet alpha.', 'Bullet beta.', 'Bullet gamma.'];
  const dossier = baseDossier(row.id, { ...dossiers.get(row.id), keyPoints });
  const html = renderBrief(row, {}, dossier);
  const shortAt = html.indexOf('class="short-version"');
  assert.ok(shortAt > 0, 'short version section missing');
  assert.ok(shortAt < html.indexOf('class="dossier-summary"'), 'short version must come before the overview');
  for (const p of keyPoints) assert.ok(html.includes(p));
  const md = renderBriefMarkdown(row, {}, dossier);
  assert.ok(md.includes('## The short version'));
  assert.ok(md.indexOf('## The short version') < md.indexOf('## Overview'));
  for (const p of keyPoints) assert.ok(md.includes(`- ${p}`));
  // No keyPoints yet: no empty section, the summary still renders.
  const plain = renderBrief(row, {}, baseDossier(row.id, { summary: 'Only the summary.' }));
  assert.ok(!plain.includes('class="short-version"'));
  assert.ok(plain.includes('Only the summary.'));
});

test('every row gets a print card for the PNG download: SVG primitives only, no foreignObject', () => {
  const foreignObject = /<foreignObject/;
  for (const row of rows) {
    for (const [shape, { width, height }] of Object.entries(SHAPES)) {
      const svg = renderPrintCard(row, shape, printOptions(row, shape));
      assert.ok(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"'), `${row.id} ${shape}: not an SVG`);
      assert.ok(svg.includes(`width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"`), `${row.id} ${shape}: wrong page size`);
      assert.ok(!foreignObject.test(svg), `${row.id} ${shape}: print card must not use foreignObject`);
      assert.ok(!/LAYOUT OVERFLOW/.test(svg), `${row.id} ${shape}: layout does not fit`);
      // A dossier may say a term "is undefined"; only a leaked value ("undefined,") is a bug.
      assert.ok(!/undefined/.test(svg.replace(/undefined,/g, '')), `${row.id} ${shape}: rendered "undefined"`);
      assert.ok(!/\bnull\b/.test(svg), `${row.id} ${shape}: rendered "null"`);
      assert.ok(svg.includes(`<image href="/cards/${row.id}-${shape}-logo.png"`), `${row.id} ${shape}: logo missing`);
      for (const fact of ['THE SHORT VERSION', 'by WyrdWerk', `${CARD_SITE}/p/${row.id}`, `Verified ${row.sourceDate}`, 'CC BY-SA 4.0', 'Not legal advice']) {
        assert.ok(svg.includes(fact), `${row.id} ${shape}: missing "${fact}"`);
      }
    }
  }
});

test('print cards escape text, and keep every element inside the page', () => {
  const evil = '<script>alert("x")</script> & <img src=x onerror=alert(1)>';
  const row = { ...byId.get('openai-api'), id: 'evil-api', name: evil, surface: evil, categoryLabel: evil, sourceDate: evil };
  const dossier = baseDossier('evil-api', { summary: evil, keyPoints: [evil, evil, evil], contractGaps: [{ topic: evil, severity: 'conflict', summary: 's' }] });
  for (const shape of Object.keys(SHAPES)) {
    const svg = renderPrintCard(row, shape, { dossier, siblings: [], printLogo: logoImagePath(row.id, shape) });
    assert.ok(!/<script>alert/.test(svg), `${shape}: raw script tag leaked`);
    assert.ok(!/<img src=x/.test(svg), `${shape}: raw img tag leaked`);
    assert.ok(svg.includes('&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;'), `${shape}: escaped text missing`);
    const { width, height } = SHAPES[shape];
    // The background and footer band are full-bleed; every other rect must stay on the page.
    let rects = 0;
    for (const m of svg.matchAll(/<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)"/g)) {
      rects += 1;
      if (rects <= 2) continue;
      assert.ok(Number(m[1]) + Number(m[3]) <= width + 0.01, `${shape}: rect overflows horizontally`);
      assert.ok(Number(m[2]) + Number(m[4]) <= height + 0.01, `${shape}: rect overflows vertically`);
    }
    for (const m of svg.matchAll(/<text x="([\d.]+)" y="([\d.]+)"/g)) {
      assert.ok(Number(m[1]) <= width && Number(m[2]) <= height, `${shape}: text outside the page`);
      assert.ok(Number(m[1]) >= 0 && Number(m[2]) >= 0, `${shape}: negative text position`);
    }
  }
});

test('cards use the site fonts, and every font they name ships in assets/fonts', () => {
  const row = byId.get('openai-api');
  for (const svg of [render(row, 'portrait'), renderPrintCard(row, 'portrait', printOptions(row, 'portrait'))]) {
    const files = [...svg.matchAll(/url\(\/assets\/fonts\/([\w.-]+\.woff2)\)/g)].map((m) => m[1]);
    for (const family of ['Fraunces', 'Inter Tight', 'IBM Plex Mono']) assert.ok(svg.includes(`font-family:'${family}'`), `${family} not declared`);
    assert.ok(files.length >= 4, 'font files missing from @font-face');
    for (const file of files) assert.ok(fs.existsSync(path.join(root, 'assets', 'fonts', file)), `${file} not in assets/fonts`);
  }
  assert.ok(CARD_JS('x-api').includes('\\/assets\\/fonts\\/'), 'download script must inline the fonts');
});
