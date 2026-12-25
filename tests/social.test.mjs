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
import { loadDossiers } from '../scripts/lib/dossiers.mjs';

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
  assert.equal(today.key, '110-90');
  assert.equal(today.products, 112);
  assert.equal(today.providers, 91);
  assert.equal(today.imagePath, '/og/og-directory-110-90-v1.png');
  assert.equal(today.imageAlt, 'PrivacyWatch: Who trains on your prompts? 110+ products · 90+ providers');
  assert.equal(today.note, null);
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

test('socialMeta emits one complete large-card set with an absolute versioned image URL', () => {
  const html = socialMeta({
    title: 'Title & test',
    description: 'A "quoted" description',
    canonical: `${SITE}/example`,
    site: SITE,
    imagePath: DEFAULT_DIRECTORY_CARD.imagePath,
    imageAlt: DEFAULT_DIRECTORY_CARD.imageAlt,
  });
  assert.ok(html.includes('<meta name="twitter:card" content="summary_large_image" />'));
  assert.ok(html.includes(`<meta property="og:image" content="${SITE}${DEFAULT_DIRECTORY_CARD.imagePath}" />`));
  assert.ok(html.includes(`<meta name="twitter:image" content="${SITE}${DEFAULT_DIRECTORY_CARD.imagePath}" />`));
  assert.ok(html.includes(`<meta property="og:image:alt" content="${DEFAULT_DIRECTORY_CARD.imageAlt}" />`));
  assert.ok(html.includes('content="Title &amp; test"'));
  assert.ok(html.includes('content="A &quot;quoted&quot; description"'));
  assert.ok(!html.includes('<meta name="twitter:card" content="summary" />'));
  assert.equal(OG_IMAGE_ALT, 'PrivacyWatch: Who trains on your prompts?');
});

test('checkSocialMeta enforces required tags, consistency, absolute image and expected page image and alt', () => {
  const card = selectDirectoryCard(rows);
  const valid = renderHome(rows, meta);
  assert.deepEqual(checkSocialMeta(valid, {
    file: 'index.html', site: SITE,
    expectedImagePath: card.imagePath, expectedImageAlt: card.imageAlt,
  }), []);

  const missingImage = valid.replace(/  <meta name="twitter:image"[^\n]*\n/, '');
  assert.ok(checkSocialMeta(missingImage, { file: 'x', site: SITE }).some((e) => e.includes('missing twitter:image')));

  const missingAlt = valid.replace(/  <meta property="og:image:alt"[^\n]*\n/, '');
  assert.ok(checkSocialMeta(missingAlt, { file: 'x', site: SITE }).some((e) => e.includes('missing og:image:alt')));

  const summary = valid.replace('content="summary_large_image"', 'content="summary"');
  assert.ok(checkSocialMeta(summary, { file: 'x', site: SITE }).some((e) => e.includes('summary_large_image')));

  const relative = valid.replace(`content="${SITE}${card.imagePath}"`, `content="${card.imagePath}"`);
  assert.ok(checkSocialMeta(relative, { file: 'x', site: SITE }).some((e) => e.includes('absolute URL')));

  const wrongPageImage = checkSocialMeta(valid, { file: 'x', site: SITE, expectedImagePath: OG_IMAGE_COMPARE_PATH });
  assert.ok(wrongPageImage.some((e) => e.includes('does not match expected')));

  const wrongAlt = checkSocialMeta(valid, { file: 'x', site: SITE, expectedImageAlt: OG_IMAGE_COMPARE_ALT });
  assert.ok(wrongAlt.some((e) => e.includes('og:image:alt does not match')));

  const duplicate = valid.replace('  <meta property="og:image"', `  <meta property="og:image" content="${SITE}${OG_IMAGE_COMPARE_PATH}" />\n  <meta property="og:image"`);
  assert.ok(checkSocialMeta(duplicate, { file: 'x', site: SITE }).some((e) => e.includes('duplicate og:image')));

  const titleMismatch = valid.replace('<meta property="og:title" content="', '<meta property="og:title" content="Wrong — ');
  assert.ok(checkSocialMeta(titleMismatch, { file: 'x', site: SITE }).some((e) => e.includes('og:title does not match')));
});

test('applyDirectoryCard stamps static pages with the selected tier and alt', () => {
  const staticHtml = fs.readFileSync(path.join(root, 'compare.html'), 'utf-8');
  const lowerTier = selectDirectoryCard(makeProviders(105, 105));
  const stamped = applyDirectoryCard(staticHtml, lowerTier, SITE);
  assert.ok(stamped.includes(`content="${SITE}${lowerTier.imagePath}"`));
  assert.ok(stamped.includes(`content="${lowerTier.imageAlt}"`));
  assert.ok(!stamped.includes('og-directory-110-90-v1.png'));
  const noCount = selectDirectoryCard(makeProviders(99, 79));
  const stampedNoCount = applyDirectoryCard(staticHtml, noCount, SITE);
  assert.ok(stampedNoCount.includes(`content="${SITE}/og/og-directory-nocount-v1.png"`));
  assert.ok(stampedNoCount.includes(`content="${OG_IMAGE_ALT}"`));
});

test('every generated page and both static pages carry the intended card image and alt', () => {
  const card = selectDirectoryCard(rows);
  const row = rows.find((r) => r.id === 'openai-api');
  const pages = [
    ['index.html', renderHome(rows, meta), card],
    ['404.html', renderNotFound({ ...meta, directoryCard: card }), card],
    ['p.js', renderBrief(row, { ...meta, directoryCard: card }, dossiers.get(row.id)), card],
    ['compare/chatgpt-vs-api.html', renderCompare(rows, dossiers, { ...meta, directoryCard: card }), { imagePath: OG_IMAGE_COMPARE_PATH, imageAlt: OG_IMAGE_COMPARE_ALT }],
    ['compare.html', fs.readFileSync(path.join(root, 'compare.html'), 'utf-8'), card],
    ['api-docs.html', fs.readFileSync(path.join(root, 'api-docs.html'), 'utf-8'), card],
  ];
  for (const [file, html, expected] of pages) {
    assert.deepEqual(checkSocialMeta(html, {
      file, site: SITE,
      expectedImagePath: expected.imagePath,
      expectedImageAlt: expected.imageAlt,
    }), [], file);
    assert.ok(html.includes('<meta name="twitter:card" content="summary_large_image" />'), `${file}: large card missing`);
  }
  const compare = renderCompare(rows, dossiers, { ...meta, directoryCard: card });
  assert.ok(compare.includes(OG_IMAGE_COMPARE_PATH), 'comparison page must use its own card');
  assert.ok(!compare.includes(`content="${SITE}${card.imagePath}"`), 'comparison page must not use the default card');
  for (const [file, html] of pages.filter(([file]) => file !== 'compare/chatgpt-vs-api.html')) {
    assert.ok(!html.includes(OG_IMAGE_COMPARE_PATH), `${file}: must not use the comparison card`);
  }
});
