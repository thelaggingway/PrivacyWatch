#!/usr/bin/env node
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { buildManifest } from './lib/manifest.mjs';
import { logoMap } from './lib/logos.mjs';
import { renderBrief, renderSitemap } from './lib/briefs.mjs';
import { renderHome, renderNotFound, renderLlmsTxt, renderBriefMarkdown } from './lib/site.mjs';
import { loadDossiers } from './lib/dossiers.mjs';
import { renderCard, renderPrintCard, renderLogoPng, printLogoHref, assertWellFormed, SHAPES } from './lib/cards.mjs';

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

const DIRS = ['assets', 'api'];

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

function injectLogoMap(html) {
  const json = JSON.stringify(logoMap());
  const needle = /const LOGO_MAP = \/\*LOGO_MAP\*\/[\s\S]*?;/;
  if (!needle.test(html)) {
    console.error('Failed to inject LOGO_MAP into compare.html (marker missing)');
    process.exit(1);
  }
  return html.replace(needle, `const LOGO_MAP = /*LOGO_MAP*/ ${json};`);
}

for (const file of FILES) {
  const src = path.join(root, file);
  if (!fs.existsSync(src)) {
    console.error(`Missing required file: ${file}`);
    process.exit(1);
  }
  if (file === 'compare.html') {
    fs.writeFileSync(path.join(dist, file), injectLogoMap(fs.readFileSync(src, 'utf-8')));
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
const dataset = JSON.parse(fs.readFileSync(path.join(root, 'providers.json'), 'utf-8'));
const specPath = path.join(dist, 'api', 'v1', 'openapi.json');
const spec = JSON.parse(fs.readFileSync(specPath, 'utf-8'));
spec.info.version = dataset.meta.version;
fs.writeFileSync(specPath, JSON.stringify(spec, null, 2) + '\n');

// Derived watch manifest for the watcher Worker — always in sync with providers.json.
const providers = dataset.providers || [];
const manifest = buildManifest(providers);
fs.writeFileSync(path.join(dist, 'watch-urls.json'), JSON.stringify(manifest, null, 2) + '\n');

// Per-provider brief pages: dist/p/{id}.html, served at /p/{id}.
const dossiers = loadDossiers(root);
const siblingsByName = new Map();
for (const p of providers) {
  if (!siblingsByName.has(p.name)) siblingsByName.set(p.name, []);
  siblingsByName.get(p.name).push({ id: p.id, surface: p.surface, surfaceType: p.surfaceType, rating: p.rating });
}
const briefsDir = path.join(dist, 'p');
fs.mkdirSync(briefsDir, { recursive: true });
for (const p of providers) {
  const siblings = siblingsByName.get(p.name) || [];
  const briefMeta = { lastUpdated: dataset.meta?.lastUpdated, siblings };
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
const siteMeta = { lastUpdated: dataset.meta?.lastUpdated, version: dataset.meta?.version };
fs.writeFileSync(path.join(dist, 'index.html'), renderHome(providers, siteMeta));
fs.writeFileSync(path.join(dist, '404.html'), renderNotFound(siteMeta));
const llmsIntro = fs.readFileSync(path.join(root, 'llms-intro.md'), 'utf-8');
fs.writeFileSync(path.join(dist, 'llms.txt'), renderLlmsTxt(providers, siteMeta, llmsIntro));

// Sitemap is generated here so it always covers the tracker plus every brief page.
fs.writeFileSync(path.join(dist, 'sitemap.xml'), renderSitemap(providers, { lastUpdated: dataset.meta?.lastUpdated }));

console.log(`Built production artifact in dist/ (${FILES.length} files + ${DIRS.length} dirs, home + 404 + llms.txt, ${providers.length} briefs + Markdown twins, ${cardCount} cards, ${dossiers.size} deep dossiers, watch manifest: ${manifest.urls.length} distinct URLs)`);
