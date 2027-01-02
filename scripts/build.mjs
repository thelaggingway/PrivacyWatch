#!/usr/bin/env node
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { buildManifest } from './lib/manifest.mjs';
import { logoMap } from './lib/logos.mjs';
import { evidenceCues } from './lib/evidence.mjs';
import { renderBrief, renderSitemap, SITE, rightsSummaryInfo } from './lib/briefs.mjs';
import { homeSeo, regionFilter, renderHome, renderNotFound, renderLlmsTxt, renderBriefMarkdown } from './lib/site.mjs';
import { loadDossiers } from './lib/dossiers.mjs';
import { renderCard, renderPrintCard, renderLogoPng, printLogoHref, assertWellFormed, SHAPES } from './lib/cards.mjs';
import { renderCompare } from './lib/compare.mjs';
import { renderCustomComparePage } from './lib/compare-matrix.mjs';
import { resolveOgCards } from './lib/og.mjs';
import { buildSearchIndex } from './lib/search-index.mjs';
import {
  checkSocialMeta, selectDirectoryCard, applyDirectoryCard,
  DIRECTORY_CARD_TIERS, OG_IMAGE_COMPARE_PATH, OG_IMAGE_COMPARE_ALT, OG_IMAGE_WIDTH, OG_IMAGE_HEIGHT,
} from './lib/social.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');
const dist = path.join(root, 'dist');

const FILES = [
  'compare.html',
  'api-docs.html',
  'providers.json',
  'robots.txt',
  '_headers',
  '_redirects',
];

const HOME_ALIASES = [
  { file: 'directory.html', path: '/directory' },
  { file: 'ai-privacy.html', path: '/ai-privacy' },
];

const DIRS = ['assets', 'api', 'og'];

function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const from = path.join(src, entry.name);
    const to = path.join(dest, entry.name);
    if (entry.isDirectory()) copyDir(from, to);
    else fs.copyFileSync(from, to);
  }
}

fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });

const dataset = JSON.parse(fs.readFileSync(path.join(root, 'providers.json'), 'utf-8'));
const providerCues = Object.fromEntries(dataset.providers.map(p => [p.id, evidenceCues(p.id)]));
function injectComparisonData(html) {
  const cues = providerCues;
  const json = JSON.stringify(logoMap());
  const needle = /const LOGO_MAP = \/\*LOGO_MAP\*\/[\s\S]*?;/;
  if (!needle.test(html)) {
    console.error('Failed to inject LOGO_MAP into compare.html (marker missing)');
    process.exit(1);
  }
  const rightsNeedle = /let rightsSummaryInfo = \/\*RIGHTS_SUMMARY_FN\*\/[^;]*;/;
  if (!rightsNeedle.test(html)) {
    console.error('Failed to inject RIGHTS_SUMMARY_FN into compare.html (marker missing)');
    process.exit(1);
  }
  return html.replace(needle, `const LOGO_MAP = /*LOGO_MAP*/ ${json};`)
    .replace(rightsNeedle, () => `const rightsSummaryInfo = ${rightsSummaryInfo.toString()};`)
    .replace('<!--REGION_FILTER-->', () => regionFilter(dataset.providers))
    .replace('/*EVIDENCE_CUES*/ {}', () => JSON.stringify(cues).replace(/</g, '\\u003c'));
}

for (const file of FILES) {
  const src = path.join(root, file);
  if (!fs.existsSync(src)) {
    console.error(`Missing required file: ${file}`);
    process.exit(1);
  }
  if (file === 'compare.html') {
    fs.writeFileSync(path.join(dist, file), injectComparisonData(fs.readFileSync(src, 'utf-8')));
  } else {
    fs.copyFileSync(src, path.join(dist, file));
  }
}

for (const dir of DIRS) {
  const src = path.join(root, dir);
  if (!fs.existsSync(src)) {
    console.error(`Missing required directory: ${dir}`);
    process.exit(1);
  }
  copyDir(src, path.join(dist, dir));
}

// OpenAPI spec carries the dataset version.
const specPath = path.join(dist, 'api', 'v1', 'openapi.json');
const spec = JSON.parse(fs.readFileSync(specPath, 'utf-8'));
spec.info.version = dataset.meta.version;
fs.writeFileSync(specPath, JSON.stringify(spec, null, 2) + '\n');

// Derived watch manifest for the watcher Worker — always in sync with providers.json.
const providers = dataset.providers || [];
const directoryCard = selectDirectoryCard(providers);
if (directoryCard.note) console.log(directoryCard.note);
if (directoryCard.warning) console.warn(directoryCard.warning);
// Per-page link-preview cards (scripts/lib/og.mjs). A card whose PNG is not
// rendered for the current data falls back to the directory card.
const og = resolveOgCards(providers, root);
if (og.missing.length) console.warn(`Link-preview cards not rendered for current data (${og.missing.length}): ${og.missing.slice(0, 8).join(', ')}${og.missing.length > 8 ? ', …' : ''} — run npm run og and commit og/cards; using the directory card for those pages.`);
const legacyCompareCard = { imagePath: OG_IMAGE_COMPARE_PATH, imageAlt: OG_IMAGE_COMPARE_ALT };
const cardFor = (rel) => og.byPage.get(rel) || (rel === 'compare/chatgpt-vs-api.html' ? legacyCompareCard : rel === 'compare/custom.html' ? (og.byPage.get('compare.html') || directoryCard) : directoryCard);
const manifest = buildManifest(providers);
fs.writeFileSync(path.join(dist, 'watch-urls.json'), JSON.stringify(manifest, null, 2) + '\n');
fs.writeFileSync(path.join(dist, 'search-index.json'), JSON.stringify(buildSearchIndex(providers)) + '\n');

// Static pages carry the directory card; stamp the tier selected for this build.
for (const file of ['compare.html', 'api-docs.html']) {
  const filePath = path.join(dist, file);
  fs.writeFileSync(filePath, applyDirectoryCard(fs.readFileSync(filePath, 'utf-8'), cardFor(file), SITE));
}

// Per-provider brief pages: dist/p/{id}.html, served at /p/{id}.
const dossiers = loadDossiers(root);
const apiDossiersDir = path.join(dist, 'api', 'v1', 'dossiers');
fs.mkdirSync(apiDossiersDir, { recursive: true });
for (const [id, dossier] of dossiers) {
  fs.writeFileSync(path.join(apiDossiersDir, `${id}.json`), JSON.stringify(dossier, null, 2) + '\n');
}
const siblingsByName = new Map();
const peersByCategory = new Map();
for (const p of providers) {
  if (!siblingsByName.has(p.name)) siblingsByName.set(p.name, []);
  siblingsByName.get(p.name).push({ id: p.id, surface: p.surface, surfaceType: p.surfaceType, rating: p.rating });
  if (!peersByCategory.has(p.category)) peersByCategory.set(p.category, []);
  peersByCategory.get(p.category).push({ id: p.id, name: p.name, surface: p.surface, rating: p.rating });
}
for (const list of peersByCategory.values()) {
  list.sort((a, b) =>
    a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }) ||
    a.surface.localeCompare(b.surface, 'en', { sensitivity: 'base' }));
}
const briefsDir = path.join(dist, 'p');
fs.mkdirSync(briefsDir, { recursive: true });
for (const p of providers) {
  const siblings = siblingsByName.get(p.name) || [];
  const categoryPeers = peersByCategory.get(p.category) || [];
  const briefMeta = { lastUpdated: dataset.meta?.lastUpdated, siblings, categoryPeers, directoryCard, ogCard: cardFor(`p/${p.id}.html`) };
  fs.writeFileSync(path.join(briefsDir, `${p.id}.html`), renderBrief(p, briefMeta, dossiers.get(p.id) ?? null));
  fs.writeFileSync(path.join(briefsDir, `${p.id}.md`), renderBriefMarkdown(p, briefMeta, dossiers.get(p.id) ?? null));
}

// One-pager cards: dist/cards/{id}-{shape}.svg (share) and -print.svg (the PNG
// source), served at /cards/. The brief page draws the print SVG on a canvas.
const cardsDir = path.join(dist, 'cards');
fs.mkdirSync(cardsDir, { recursive: true });
const logoCache = new Map();
const logoFor = (name) => {
  if (!logoCache.has(name)) logoCache.set(name, renderLogoPng(root, name));
  return logoCache.get(name);
};
let cardCount = 0;
for (const p of providers) {
  const siblings = siblingsByName.get(p.name) || [];
  const options = { dossier: dossiers.get(p.id) ?? null, siblings: siblings.filter((s) => s.id !== p.id) };
  options.printLogo = printLogoHref(root, p.name, p.id, 'portrait');
  for (const shape of Object.keys(SHAPES)) {
    fs.writeFileSync(path.join(cardsDir, `${p.id}-${shape}.svg`), assertWellFormed(renderCard(p, shape, options)));
    fs.writeFileSync(path.join(cardsDir, `${p.id}-${shape}-print.svg`), renderPrintCard(p, shape, options));
    const png = logoFor(p.name);
    if (png) fs.writeFileSync(path.join(cardsDir, `${p.id}-${shape}-logo.png`), Buffer.from(png, 'base64'));
    cardCount += 1;
  }
}

// Directory home page, llms.txt and 404, all static so agents read them without JavaScript.
const siteMeta = { lastUpdated: dataset.meta?.lastUpdated, version: dataset.meta?.version, directoryCard };
fs.writeFileSync(path.join(dist, 'index.html'), renderHome(providers, { ...siteMeta, ogCard: cardFor('index.html') }));
// Clean aliases for sharing: same directory page, canonical home, distinct og:url.
for (const alias of HOME_ALIASES) {
  fs.writeFileSync(path.join(dist, alias.file), renderHome(providers, {
    ...siteMeta, ogCard: cardFor(alias.file), canonical: `${SITE}/`, ogUrl: `${SITE}${alias.path}`,
  }));
}
fs.writeFileSync(path.join(dist, '404.html'), renderNotFound({ ...siteMeta, ogCard: cardFor('404.html') }));

// Focused ChatGPT vs OpenAI API comparison, generated from the existing dossiers.
const compareDir = path.join(dist, 'compare');
fs.mkdirSync(compareDir, { recursive: true });
fs.writeFileSync(path.join(compareDir, 'chatgpt-vs-api.html'), renderCompare(providers, dossiers, { ...siteMeta, ogCard: cardFor('compare/chatgpt-vs-api.html') }));
fs.writeFileSync(path.join(compareDir, 'custom.html'), renderCustomComparePage({ ...siteMeta, ogCard: cardFor('compare/custom.html'), evidenceCues: providerCues }));

const llmsIntro = fs.readFileSync(path.join(root, 'llms-intro.md'), 'utf-8');
fs.writeFileSync(path.join(dist, 'llms.txt'), renderLlmsTxt(providers, siteMeta, llmsIntro));
// llms-full.txt: the llms.txt index followed by every Markdown brief, in dataset order.
fs.writeFileSync(path.join(dist, 'llms-full.txt'), [
  fs.readFileSync(path.join(dist, 'llms.txt'), 'utf-8').trimEnd(),
  'Licence: The Fine Print\'s own text and data are CC BY-SA 4.0 (attribution: "The Fine Print by WyrdWerk — https://thefineprint.dev"). Verbatim policy quotes below are excerpts of third-party documents, included for verification; they belong to their owners and are not covered by that licence.',
  ...providers.map((p) => fs.readFileSync(path.join(briefsDir, `${p.id}.md`), 'utf-8').trimEnd()),
].join('\n\n---\n\n') + '\n');

// Sitemap is generated here so it always covers the tracker plus every brief page.
fs.writeFileSync(path.join(dist, 'sitemap.xml'), renderSitemap(providers, { lastUpdated: dataset.meta?.lastUpdated }));

// Every server-rendered HTML page must carry one complete social card. This is
// the build-time SEO guard so a page or static file cannot ship without it.
function htmlFiles(dir, base = '') {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = base ? `${base}/${entry.name}` : entry.name;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...htmlFiles(full, rel));
    else if (entry.name.endsWith('.html')) out.push(rel);
  }
  return out.sort();
}
function pngSize(file) {
  const buf = fs.readFileSync(file);
  if (buf.length < 24 || buf.toString('ascii', 1, 4) !== 'PNG') return null;
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}
const socialErrors = [];
const htmlPages = htmlFiles(dist);
for (const rel of htmlPages) {
  const html = fs.readFileSync(path.join(dist, rel), 'utf-8');
  const expected = cardFor(rel);
  const alias = HOME_ALIASES.find((candidate) => candidate.file === rel);
  const homePage = rel === 'index.html' || Boolean(alias);
  socialErrors.push(...checkSocialMeta(html, {
    file: rel, site: SITE,
    expectedImagePath: expected.imagePath,
    expectedImageAlt: expected.imageAlt,
    expectedTitle: homePage ? homeSeo(providers).title : undefined,
    expectedOgTitle: homePage ? 'Who trains on your prompts?' : undefined,
    expectedOgUrl: rel === 'index.html' ? `${SITE}/` : alias ? `${SITE}${alias.path}` : undefined,
  }));
}
for (const imagePath of new Set([...DIRECTORY_CARD_TIERS.map((tier) => tier.imagePath), OG_IMAGE_COMPARE_PATH, ...[...og.byPage.values()].map((c) => c.imagePath)])) {
  const file = path.join(dist, imagePath.replace(/^\//, ''));
  if (!fs.existsSync(file)) {
    socialErrors.push(`missing built preview image ${imagePath}`);
    continue;
  }
  const size = pngSize(file);
  if (!size) socialErrors.push(`${imagePath} is not a PNG`);
  else if (size.width !== OG_IMAGE_WIDTH || size.height !== OG_IMAGE_HEIGHT) {
    socialErrors.push(`${imagePath} is ${size.width}×${size.height}, expected ${OG_IMAGE_WIDTH}×${OG_IMAGE_HEIGHT}`);
  }
}
if (socialErrors.length) {
  console.error(`❌ social preview check failed (${socialErrors.length} issue(s)):`);
  for (const error of socialErrors) console.error(' -', error);
  process.exit(1);
}

console.log(`Built production artifact in dist/ (${FILES.length} files + ${DIRS.length} dirs, home + 404 + llms.txt, ${providers.length} briefs + Markdown twins, ${cardCount} cards, ${dossiers.size} deep dossiers, ChatGPT comparison, watch manifest: ${manifest.urls.length} distinct URLs, social cards verified for ${htmlPages.length} HTML pages, directory card ${directoryCard.key}, ${og.byPage.size} pages with their own link card)`);
