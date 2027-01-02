import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  socialMeta, checkSocialMeta, selectDirectoryCard, directoryImageAlt, applyDirectoryCard,
  DIRECTORY_CARD_TIERS, DEFAULT_DIRECTORY_CARD,
  OG_IMAGE_COMPARE_PATH, OG_IMAGE_COMPARE_ALT, OG_IMAGE_ALT, OG_IMAGE_WIDTH, OG_IMAGE_HEIGHT,
} from '../scripts/lib/social.mjs';
import { renderHome, renderNotFound } from '../scripts/lib/site.mjs';
import { renderBrief, SITE } from '../scripts/lib/briefs.mjs';
import { renderCompare } from '../scripts/lib/compare.mjs';
import { renderCustomComparePage } from '../scripts/lib/compare-matrix.mjs';
import { loadDossiers } from '../scripts/lib/dossiers.mjs';
import { ogCards } from '../scripts/lib/og.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');
const dataset = JSON.parse(fs.readFileSync(path.join(root, 'providers.json'), 'utf-8'));
const rows = dataset.providers;
const dossiers = loadDossiers(root);
const meta = { lastUpdated: dataset.meta.lastUpdated, version: dataset.meta.version };

const makeProviders = (products, providers) => (providers === 0
  ? []
  : Array.from({ length: products }, (_, i) => ({ name: `Provider ${i % providers}` })));

test('directory card tiers pick the highest tier with both thresholds met, including mixed and fallback cases', () => {
  const cases = [
    { products: 120, providers: 100, key: '120-100', note: true, warning: false },
    { products: 119, providers: 100, key: '110-90', note: false, warning: false },
    { products: 120, providers: 99, key: '110-90', note: false, warning: false },
    { products: 110, providers: 90, key: '110-90', note: false, warning: false },
    { products: 109, providers: 90, key: '100-80', note: false, warning: true },
    { products: 110, providers: 89, key: '100-80', note: false, warning: true },
    { products: 100, providers: 80, key: '100-80', note: false, warning: true },
    { products: 99, providers: 80, key: 'nocount', note: false, warning: true },
    { products: 100, providers: 79, key: 'nocount', note: false, warning: true },
    { products: 125, providers: 95, key: '110-90', note: false, warning: false },
    { products: 105, providers: 105, key: '100-80', note: false, warning: true },
    { products: 125, providers: 85, key: '100-80', note: false, warning: true },
    { products: 95, providers: 75, key: 'nocount', note: false, warning: true },
    { products: 0, providers: 0, key: 'nocount', note: false, warning: true },
  ];
  for (const { products, providers, key, note, warning } of cases) {
    const card = selectDirectoryCard(makeProviders(products, providers));
    assert.equal(card.key, key, `${products}/${providers}: wrong tier`);
    assert.equal(card.products, products);
    assert.equal(card.providers, providers);
    assert.equal(card.imagePath, DIRECTORY_CARD_TIERS.find((tier) => tier.key === key).imagePath);
    assert.equal(card.imageAlt, DIRECTORY_CARD_TIERS.find((tier) => tier.key === key).imageAlt);
    assert.equal(Boolean(card.note), note, `${products}/${providers}: note`);
    assert.equal(Boolean(card.warning), warning, `${products}/${providers}: warning`);
    assert.equal(directoryImageAlt(makeProviders(products, providers)), card.imageAlt);
  }
  const today = selectDirectoryCard(rows);
  assert.equal(today.key, '120-100');
  assert.equal(today.products, 156);
  assert.equal(today.providers, 122);
  assert.equal(today.imagePath, '/og/og-directory-120-100-v2.png');
  assert.equal(today.imageAlt, 'The Fine Print: Who trains on your prompts? 120+ products · 100+ providers');
  assert.ok(today.note);
  assert.equal(today.warning, null);
});

test('all four directory card images exist at 1200x630', () => {
  for (const tier of DIRECTORY_CARD_TIERS) {
    const file = path.join(root, tier.imagePath.replace(/^\//, ''));
    assert.ok(fs.existsSync(file), `${tier.key}: missing ${tier.imagePath}`);
    const buf = fs.readFileSync(file);
    assert.equal(buf.toString('ascii', 1, 4), 'PNG', `${tier.key}: not a PNG`);
    assert.equal(buf.readUInt32BE(16), OG_IMAGE_WIDTH);
    assert.equal(buf.readUInt32BE(20), OG_IMAGE_HEIGHT);
  }
});

test('homepage title and description differ from the pre-refresh card', () => {
  const html = renderHome(rows, meta);
  const providers = new Set(rows.map((r) => r.name)).size;
  assert.ok(html.includes('<title>Which AI tools train on your data? Privacy ratings for 150+ AI products | The Fine Print</title>'));
  assert.ok(html.includes('<meta property="og:title" content="Who trains on your prompts?" />'));
  assert.ok(html.includes('<meta name="twitter:title" content="Who trains on your prompts?" />'));
  assert.ok(html.includes('<meta name="description" content="Does ChatGPT, Claude, Gemini or DeepSeek train on your prompts? We rate 150+ AI products from 120+ providers on training, data retention and zero data retention (ZDR), quoting their own policies." />'));
  assert.ok(!html.includes(`Who stores your prompts? Who trains on them? ${providers} LLM providers`));
});

test('_headers gives HTML routes one Cache-Control value and separate asset caching', () => {
  const headers = fs.readFileSync(path.join(root, '_headers'), 'utf-8');
  const blocks = new Map(headers.split(/\n\s*\n/).map((block) => {
    const lines = block.trim().split('\n');
    return [lines[0].trim(), lines.slice(1)];
  }));
  assert.ok(!blocks.get('/*').some((line) => /^\s*Cache-Control:/i.test(line)), 'global block must not add Cache-Control');
  for (const route of ['/', '/index.html', '/directory', '/directory.html', '/ai-privacy', '/ai-privacy.html', '/compare', '/compare.html', '/compare/*', '/api-docs', '/api-docs.html', '/p/*', '/404.html']) {
    const lines = blocks.get(route);
    assert.ok(lines, `${route}: missing rule`);
    const values = lines.filter((line) => /^\s*Cache-Control:/i.test(line));
    assert.equal(values.length, 1, `${route}: expected one Cache-Control`);
    assert.match(values[0], /public, max-age=0, must-revalidate/);
  }
  for (const route of ['/assets/*', '/og/*', '/cards/*']) {
    assert.ok(blocks.get(route)?.some((line) => /^\s*Cache-Control:/i.test(line)), `${route}: missing Cache-Control`);
  }
});

test('clean share aliases keep home canonical but give the card their own og:url', () => {
  const card = selectDirectoryCard(rows);
  for (const [file, path] of [['directory.html', '/directory'], ['ai-privacy.html', '/ai-privacy']]) {
    const html = renderHome(rows, { ...meta, canonical: `${SITE}/`, ogUrl: `${SITE}${path}` });
    assert.ok(html.includes(`<link rel="canonical" href="${SITE}/" />`), `${file}: canonical`);
    assert.ok(html.includes(`<meta property="og:url" content="${SITE}${path}" />`), `${file}: og:url`);
    assert.ok(html.includes('<title>Which AI tools train on your data? Privacy ratings for 150+ AI products | The Fine Print</title>'));
    assert.ok(html.includes('<meta property="og:title" content="Who trains on your prompts?" />'));
    assert.deepEqual(checkSocialMeta(html, {
      file, site: SITE,
      expectedImagePath: card.imagePath,
      expectedImageAlt: card.imageAlt,
      expectedTitle: 'Which AI tools train on your data? Privacy ratings for 150+ AI products | The Fine Print',
      expectedOgTitle: 'Who trains on your prompts?',
      expectedOgUrl: `${SITE}${path}`,
    }), [], file);
  }
});

test('socialMeta emits one complete large-card set with an absolute versioned image URL', () => {
  const html = socialMeta({
    title: 'Page title',
    ogTitle: 'Title & test',
    description: 'A "quoted" description',
    canonical: `${SITE}/example`,
    site: SITE,
    imagePath: DEFAULT_DIRECTORY_CARD.imagePath,
    imageAlt: DEFAULT_DIRECTORY_CARD.imageAlt,
  });
  assert.ok(html.includes('<meta name="twitter:card" content="summary_large_image" />'));
  assert.ok(html.includes('<meta property="og:title" content="Title &amp; test" />'));
  assert.ok(html.includes('<meta name="twitter:title" content="Title &amp; test" />'));
  assert.ok(html.includes(`<meta property="og:image" content="${SITE}${DEFAULT_DIRECTORY_CARD.imagePath}" />`));
  assert.ok(html.includes(`<meta name="twitter:image" content="${SITE}${DEFAULT_DIRECTORY_CARD.imagePath}" />`));
  assert.ok(html.includes(`<meta property="og:image:alt" content="${DEFAULT_DIRECTORY_CARD.imageAlt}" />`));
  assert.ok(html.includes(`<meta name="twitter:image:alt" content="${DEFAULT_DIRECTORY_CARD.imageAlt}" />`));
  assert.ok(html.includes('<meta property="og:site_name" content="The Fine Print" />'));
  assert.ok(html.includes('<meta property="og:image:type" content="image/png" />'));
  assert.ok(html.includes('content="A &quot;quoted&quot; description"'));
  assert.ok(!html.includes('<meta name="twitter:card" content="summary" />'));
  assert.equal(OG_IMAGE_ALT, 'The Fine Print: Who trains on your prompts?');
});

test('checkSocialMeta enforces required tags, consistency, absolute image and expected page image and alt', () => {
  const card = selectDirectoryCard(rows);
  const valid = renderHome(rows, meta);
  const homeOpts = {
    file: 'index.html', site: SITE,
    expectedImagePath: card.imagePath, expectedImageAlt: card.imageAlt,
    expectedTitle: 'Which AI tools train on your data? Privacy ratings for 150+ AI products | The Fine Print',
    expectedOgTitle: 'Who trains on your prompts?',
  };
  assert.deepEqual(checkSocialMeta(valid, homeOpts), []);

  const missingImage = valid.replace(/  <meta name="twitter:image"[^\n]*\n/, '');
  assert.ok(checkSocialMeta(missingImage, homeOpts).some((e) => e.includes('missing twitter:image')));

  const missingAlt = valid.replace(/  <meta property="og:image:alt"[^\n]*\n/, '');
  assert.ok(checkSocialMeta(missingAlt, homeOpts).some((e) => e.includes('missing og:image:alt')));

  const missingSiteName = valid.replace(/  <meta property="og:site_name"[^\n]*\n/, '');
  assert.ok(checkSocialMeta(missingSiteName, homeOpts).some((e) => e.includes('missing og:site_name')));

  const missingImageType = valid.replace(/  <meta property="og:image:type"[^\n]*\n/, '');
  assert.ok(checkSocialMeta(missingImageType, homeOpts).some((e) => e.includes('missing og:image:type')));

  const missingTwitterAlt = valid.replace(/  <meta name="twitter:image:alt"[^\n]*\n/, '');
  assert.ok(checkSocialMeta(missingTwitterAlt, homeOpts).some((e) => e.includes('missing twitter:image:alt')));

  const wrongTitle = valid.replace('<title>Which AI tools train on your data? Privacy ratings for 150+ AI products | The Fine Print</title>', '<title>Old title</title>');
  assert.ok(checkSocialMeta(wrongTitle, homeOpts).some((e) => e.includes('does not match expected title')));

  const wrongOgTitle = valid.replace('<meta property="og:title" content="Who trains on your prompts?"', '<meta property="og:title" content="Old social title"');
  assert.ok(checkSocialMeta(wrongOgTitle, homeOpts).some((e) => e.includes('does not match expected social title')));

  const summary = valid.replace('content="summary_large_image"', 'content="summary"');
  assert.ok(checkSocialMeta(summary, { file: 'x', site: SITE }).some((e) => e.includes('summary_large_image')));

  const relative = valid.replace(`content="${SITE}${card.imagePath}"`, `content="${card.imagePath}"`);
  assert.ok(checkSocialMeta(relative, { file: 'x', site: SITE }).some((e) => e.includes('absolute URL')));

  const wrongPageImage = checkSocialMeta(valid, { file: 'x', site: SITE, expectedImagePath: OG_IMAGE_COMPARE_PATH });
  assert.ok(wrongPageImage.some((e) => e.includes('does not match expected')));

  const wrongAlt = checkSocialMeta(valid, { ...homeOpts, expectedImageAlt: OG_IMAGE_COMPARE_ALT });
  assert.ok(wrongAlt.some((e) => e.includes('og:image:alt does not match')));

  const duplicate = valid.replace('  <meta property="og:image"', `  <meta property="og:image" content="${SITE}${OG_IMAGE_COMPARE_PATH}" />\n  <meta property="og:image"`);
  assert.ok(checkSocialMeta(duplicate, homeOpts).some((e) => e.includes('duplicate og:image')));

  const titleMismatch = valid.replace('<meta property="og:title" content="', '<meta property="og:title" content="Wrong — ');
  assert.ok(checkSocialMeta(titleMismatch, homeOpts).some((e) => e.includes('og:title does not match')));
});

test('applyDirectoryCard stamps static pages with the selected tier and alt', () => {
  const staticHtml = fs.readFileSync(path.join(root, 'compare.html'), 'utf-8');
  const lowerTier = selectDirectoryCard(makeProviders(105, 105));
  const stamped = applyDirectoryCard(staticHtml, lowerTier, SITE);
  assert.ok(stamped.includes(`content="${SITE}${lowerTier.imagePath}"`));
  assert.ok(stamped.includes(`content="${lowerTier.imageAlt}"`));
  assert.ok(!stamped.includes('og-directory-110-90-v2.png'));
  const noCount = selectDirectoryCard(makeProviders(99, 79));
  const stampedNoCount = applyDirectoryCard(staticHtml, noCount, SITE);
  assert.ok(stampedNoCount.includes(`content="${SITE}/og/og-directory-nocount-v2.png"`));
  assert.ok(stampedNoCount.includes(`content="${OG_IMAGE_ALT}"`));
});

test('every generated page and both static pages carry the intended card image and alt', () => {
  const card = selectDirectoryCard(rows);
  const row = rows.find((r) => r.id === 'openai-api');
  const pages = [
    { file: 'index.html', html: renderHome(rows, meta), expected: card, expectedTitle: 'Which AI tools train on your data? Privacy ratings for 150+ AI products | The Fine Print', expectedOgTitle: 'Who trains on your prompts?', expectedOgUrl: `${SITE}/` },
    { file: 'directory.html', html: renderHome(rows, { ...meta, canonical: `${SITE}/`, ogUrl: `${SITE}/directory` }), expected: card, expectedTitle: 'Which AI tools train on your data? Privacy ratings for 150+ AI products | The Fine Print', expectedOgTitle: 'Who trains on your prompts?', expectedOgUrl: `${SITE}/directory` },
    { file: 'ai-privacy.html', html: renderHome(rows, { ...meta, canonical: `${SITE}/`, ogUrl: `${SITE}/ai-privacy` }), expected: card, expectedTitle: 'Which AI tools train on your data? Privacy ratings for 150+ AI products | The Fine Print', expectedOgTitle: 'Who trains on your prompts?', expectedOgUrl: `${SITE}/ai-privacy` },
    { file: '404.html', html: renderNotFound({ ...meta, directoryCard: card }), expected: card },
    { file: 'p.js', html: renderBrief(row, { ...meta, directoryCard: card }, dossiers.get(row.id)), expected: card },
    { file: 'compare/chatgpt-vs-api.html', html: renderCompare(rows, dossiers, { ...meta, directoryCard: card }), expected: { imagePath: OG_IMAGE_COMPARE_PATH, imageAlt: OG_IMAGE_COMPARE_ALT } },
    { file: 'compare/custom.html', html: renderCustomComparePage({ ...meta, ogCard: (() => { const c = ogCards(rows, root).find((card) => card.key === 'compare'); return { imagePath: c.imagePath, imageAlt: c.alt }; })() }), expected: (() => { const c = ogCards(rows, root).find((card) => card.key === 'compare'); return { imagePath: c.imagePath, imageAlt: c.alt }; })() },
    { file: 'compare.html', html: fs.readFileSync(path.join(root, 'compare.html'), 'utf-8'), expected: card },
    { file: 'api-docs.html', html: fs.readFileSync(path.join(root, 'api-docs.html'), 'utf-8'), expected: card },
  ];
  for (const { file, html, expected, expectedTitle, expectedOgTitle, expectedOgUrl } of pages) {
    assert.deepEqual(checkSocialMeta(html, {
      file, site: SITE,
      expectedImagePath: expected.imagePath,
      expectedImageAlt: expected.imageAlt,
      expectedTitle,
      expectedOgTitle,
      expectedOgUrl,
    }), [], file);
    assert.ok(html.includes('<meta name="twitter:card" content="summary_large_image" />'), `${file}: large card missing`);
  }
  const compare = renderCompare(rows, dossiers, { ...meta, directoryCard: card });
  assert.ok(compare.includes(OG_IMAGE_COMPARE_PATH), 'comparison page must use its own card');
  assert.ok(!compare.includes(`content="${SITE}${card.imagePath}"`), 'comparison page must not use the default card');
  for (const { file, html } of pages.filter((entry) => entry.file !== 'compare/chatgpt-vs-api.html' && entry.file !== 'compare/custom.html')) {
    assert.ok(!html.includes(OG_IMAGE_COMPARE_PATH), `${file}: must not use the comparison card`);
  }
});

test('link-preview cards: a data change renames the card, and an unrendered card is not used', async () => {
  const { ogCards, resolveOgCards } = await import('../scripts/lib/og.mjs');
  const row = rows.find((r) => r.id === 'openai-api');
  const before = ogCards([row], root).find((c) => c.key === 'p-openai-api');
  const changed = { ...row, rating: row.rating === 'clean' ? 'caution' : 'clean' };
  const after = ogCards([changed], root).find((c) => c.key === 'p-openai-api');
  assert.notEqual(after.file, before.file);
  // A row nobody rendered a PNG for falls back (no entry), and is reported missing.
  const { byPage, missing } = resolveOgCards([changed], root);
  assert.equal(byPage.has('p/openai-api.html'), false);
  assert.ok(missing.includes('p-openai-api'));
  // Brief text from providers.json is escaped inside the card HTML.
  const tricky = ogCards([{ ...row, surface: '<b>API</b>' }], root).find((c) => c.key === 'p-openai-api');
  assert.ok(tricky.html.includes('&lt;b&gt;API&lt;/b&gt;') && !tricky.html.includes('<b>API</b>'));
});
