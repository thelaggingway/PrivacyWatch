// Link-preview (og:image) cards in the site's design, one per page: the home
// page, Compare, the API docs, the ChatGPT vs API comparison and every brief.
//
// X and Discord need a PNG, and the build has no browser, so the PNGs are
// rendered ahead of time by scripts/render-og.mjs (headless Chrome) into
// og/cards/ and committed. Each file name ends in a hash of the card's HTML:
// when the data behind a card changes, its name changes, so link-preview
// caches fetch the new image. The build uses a card only when the file for the
// current hash exists, and otherwise falls back to the directory card.

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { RATING, escapeHtml, formatDate } from './briefs.mjs';
import { ANSWER } from './site.mjs';
import { logoMap } from './logos.mjs';

export const OG_CARD_DIR = 'og/cards';
const RATING_ORDER = ['clean', 'guarded', 'caution', 'high-risk', 'unverified'];
const INK = { clean: '#15803D', guarded: '#A16207', caution: '#C2410C', 'high-risk': '#B91C1C', unverified: '#62626A' };
const ANSWER_INK = { no: '#15803D', yes: '#C2410C', maybe: '#3C3C44' };

const FONTS = 'https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,700;9..144,800&family=IBM+Plex+Mono:wght@500;600&family=Inter+Tight:wght@400;500;600&display=block';

function page(body) {
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8" />
<link href="${FONTS}" rel="stylesheet" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: 1200px; height: 630px; overflow: hidden; }
  body { background: #FBFAF7; color: #15151A; font-family: 'Inter Tight', Arial, sans-serif; padding: 52px 64px 44px; display: flex; flex-direction: column; }
  .top { display: flex; justify-content: space-between; align-items: baseline; padding-bottom: 18px; border-bottom: 3px solid #15151A; }
  .brand { font-family: Fraunces, Georgia, serif; font-weight: 800; font-size: 34px; letter-spacing: -.02em; }
  .brand span { color: #1D4E89; }
  .mono { font-family: 'IBM Plex Mono', monospace; font-size: 17px; font-weight: 500; letter-spacing: .08em; text-transform: uppercase; color: #62626A; }
  .stamp { display: inline-block; font-family: 'IBM Plex Mono', monospace; font-weight: 600; letter-spacing: .08em; text-transform: uppercase; border: 3px solid currentColor; border-radius: 6px; line-height: 1; }
  h1 { font-family: Fraunces, Georgia, serif; font-weight: 800; letter-spacing: -.03em; line-height: 1.02; }
  .foot { margin-top: auto; display: flex; justify-content: space-between; align-items: baseline; padding-top: 16px; border-top: 1.5px solid #E3E1DB; }
  .clamp { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; }
</style></head><body>
${body}
</body></html>
`;
}

const top = (right) => `<div class="top"><div class="brand">The Fine <span>Print</span></div><div class="mono">${escapeHtml(right)}</div></div>`;
const foot = (left, right = 'thefineprint.dev') => `<div class="foot"><div class="mono">${escapeHtml(left)}</div><div class="mono" style="color:#1D4E89">${escapeHtml(right)}</div></div>`;

function waffle(providers, { cols, size, gap }) {
  const dots = RATING_ORDER.flatMap((r) => Array(providers.filter((p) => p.rating === r).length).fill(r));
  return `<div style="display:grid;grid-template-columns:repeat(${cols},${size}px);gap:${gap}px">${dots.map((r) => `<i style="display:block;width:${size}px;height:${size}px;border-radius:50%;background:${INK[r]}"></i>`).join('')}</div>`;
}

function legend(providers) {
  return RATING_ORDER.filter((r) => providers.some((p) => p.rating === r)).map((r) =>
    `<span style="display:inline-flex;align-items:center;gap:8px;margin-right:22px"><i style="width:14px;height:14px;border-radius:50%;background:${INK[r]}"></i>${escapeHtml(RATING[r].label)} ${providers.filter((p) => p.rating === r).length}</span>`).join('');
}

function logoDataUrl(root, name) {
  const slug = logoMap()[name];
  if (!slug) return '';
  const file = path.join(root, 'assets', 'logos', `${slug}.png`);
  return fs.existsSync(file) ? `data:image/png;base64,${fs.readFileSync(file).toString('base64')}` : '';
}

function homeCard(providers) {
  const providerCount = new Set(providers.map((p) => p.name)).size;
  const clean = providers.filter((p) => p.rating === 'clean').length;
  return page(`${top('We read the AI fine print so you don\'t')}
<div style="display:flex;gap:56px;align-items:center;margin-top:40px">
  <div style="flex:1">
    <h1 style="font-size:92px">Who trains on your prompts?</h1>
    <p style="margin-top:24px;font-size:28px;line-height:1.35;color:#3C3C44">${providers.length} AI products from ${providerCount} providers, rated from their own policies. ${clean} earn a Clean rating.</p>
  </div>
  <div>${waffle(providers, { cols: 14, size: 22, gap: 7 })}</div>
</div>
${foot(legendText(providers))}`);
}

const legendText = (providers) => RATING_ORDER.filter((r) => providers.some((p) => p.rating === r))
  .map((r) => `${RATING[r].label} ${providers.filter((p) => p.rating === r).length}`).join(' · ');

function compareCard(providers) {
  return page(`${top('Compare · every product side by side')}
<div style="margin-top:40px">
  <h1 style="font-size:96px">Compare all ${providers.length}</h1>
  <p style="margin-top:20px;font-size:30px;line-height:1.35;color:#3C3C44;max-width:900px">Training, retention, zero data retention and location for every AI product we track, sourced from primary documents.</p>
</div>
<div style="margin-top:34px">${waffle(providers, { cols: 38, size: 20, gap: 7 })}</div>
<div style="margin-top:18px;font-size:22px;color:#3C3C44">${legend(providers)}</div>
${foot('Primary sources only')}`);
}

function apiCard(providers) {
  return page(`${top('Free · no key · read-only')}
<div style="margin-top:44px">
  <h1 style="font-size:96px">The Fine Print API</h1>
  <p style="margin-top:22px;font-size:30px;line-height:1.35;color:#3C3C44;max-width:960px">JSON for ${providers.length} AI products: training, retention, zero data retention and location, each backed by verbatim evidence quotes.</p>
</div>
<div style="margin-top:36px;background:#15151A;color:#F4F2EC;border-radius:10px;padding:22px 28px;font-family:'IBM Plex Mono',monospace;font-size:24px">GET /api/v1/providers?training=off&amp;zdr=self-serve</div>
${foot('OpenAPI 3.1 · CC BY-SA 4.0 data')}`);
}

function chatgptVsApiCard(chatgpt, api) {
  const side = (row, label) => {
    const [answer, kind] = ANSWER[row.training?.default] ?? ['Not stated', 'maybe'];
    return `<div style="flex:1;border-top:3px solid #15151A;padding-top:18px">
      <div class="mono">${escapeHtml(label)}</div>
      <div style="display:flex;align-items:baseline;justify-content:space-between;margin-top:14px">
        <div style="font-family:Fraunces,serif;font-weight:800;font-size:72px;letter-spacing:-.02em;color:${ANSWER_INK[kind]}">${escapeHtml(answer)}</div>
        <span class="stamp" style="color:${INK[row.rating]};font-size:20px;padding:9px 12px">${escapeHtml(RATING[row.rating]?.label ?? row.rating)}</span>
      </div>
      <div style="margin-top:8px;font-size:24px;color:#3C3C44" class="clamp">${escapeHtml(row.training?.label ?? '')}</div>
    </div>`;
  };
  return page(`${top('Same company, different defaults')}
<h1 style="font-size:84px;margin-top:36px">ChatGPT <span style="color:#1D4E89">vs</span> OpenAI API</h1>
<p style="margin-top:12px;font-size:30px;color:#3C3C44">Which one trains on your chats?</p>
<div style="display:flex;gap:48px;margin-top:34px">${side(chatgpt, 'ChatGPT')}${side(api, 'OpenAI API')}</div>`);
}

function briefCard(row, root) {
  const [answer, kind] = ANSWER[row.training?.default] ?? ['Not stated', 'maybe'];
  const logo = logoDataUrl(root, row.name);
  const rating = RATING[row.rating]?.label ?? row.rating;
  const cell = (label, value) => `<div style="flex:1;min-width:0;border-top:1.5px solid #15151A;padding-top:12px"><div class="mono" style="font-size:15px">${escapeHtml(label)}</div><div class="clamp" style="margin-top:6px;font-size:25px;font-weight:600;line-height:1.25">${escapeHtml(value || 'Not stated')}</div></div>`;
  const nameSize = row.name.length > 22 ? 58 : row.name.length > 14 ? 70 : 82;
  return page(`${top(`Privacy brief · verified ${formatDate(row.sourceDate)}`)}
<div style="display:flex;align-items:center;gap:24px;margin-top:34px">
  ${logo ? `<img src="${logo}" alt="" style="width:84px;height:84px;border-radius:14px;flex:none" />` : ''}
  <div style="min-width:0">
    <h1 style="font-size:${nameSize}px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHtml(row.name)}</h1>
    <div style="margin-top:6px;font-size:28px;color:#3C3C44;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHtml(row.surface)} · ${escapeHtml(row.categoryLabel || row.category || '')}</div>
  </div>
</div>
<div style="display:flex;align-items:flex-end;justify-content:space-between;margin-top:30px">
  <div>
    <div class="mono">Trains on your prompts?</div>
    <div style="font-family:Fraunces,serif;font-weight:800;font-size:104px;line-height:1;letter-spacing:-.03em;margin-top:8px;color:${ANSWER_INK[kind]}">${escapeHtml(answer)}</div>
  </div>
  <div style="text-align:right">
    <span class="stamp" style="color:${INK[row.rating] ?? '#62626A'};font-size:40px;padding:16px 22px">${escapeHtml(rating)}</span>
    ${row.incident ? '<div class="mono" style="margin-top:12px;color:#B91C1C;font-weight:600">▲ Incident on record</div>' : ''}
  </div>
</div>
<div style="display:flex;gap:32px;margin-top:auto">
  ${cell('Retention', row.retention?.label)}
  ${cell('Zero data retention', row.zdr?.label)}
  ${cell('Location', row.location?.label)}
</div>`);
}

// Every card the site uses: { key, page, html, alt }. `page` is the dist HTML
// file(s) the card belongs to.
export function ogCards(providers, root) {
  const cards = [
    { key: 'home', pages: ['index.html', 'directory.html', 'ai-privacy.html', '404.html'], html: homeCard(providers), alt: `The Fine Print: Who trains on your prompts? ${providers.length} AI products rated` },
    { key: 'compare', pages: ['compare.html'], html: compareCard(providers), alt: `The Fine Print: compare all ${providers.length} AI products on training, retention and zero data retention` },
    { key: 'api', pages: ['api-docs.html'], html: apiCard(providers), alt: 'The Fine Print API: free, read-only JSON for AI privacy policies' },
  ];
  const chatgpt = providers.find((p) => p.id === 'openai-chatgpt');
  const api = providers.find((p) => p.id === 'openai-api');
  if (chatgpt && api) {
    cards.push({ key: 'chatgpt-vs-api', pages: ['compare/chatgpt-vs-api.html'], html: chatgptVsApiCard(chatgpt, api), alt: 'The Fine Print: ChatGPT vs OpenAI API — which one trains on your chats?' });
  }
  for (const row of providers) {
    const [answer] = ANSWER[row.training?.default] ?? ['Not stated'];
    cards.push({
      key: `p-${row.id}`, pages: [`p/${row.id}.html`], html: briefCard(row, root),
      alt: `The Fine Print brief: ${row.name} ${row.surface}. Trains on your prompts? ${answer}. Rated ${RATING[row.rating]?.label ?? row.rating}.`,
    });
  }
  return cards.map((card) => {
    const hash = crypto.createHash('sha256').update(card.html).digest('hex').slice(0, 10);
    return { ...card, file: `${card.key}-${hash}.png`, imagePath: `/${OG_CARD_DIR}/${card.key}-${hash}.png` };
  });
}

// Map of dist page → { imagePath, imageAlt } for cards whose PNG is rendered,
// plus the keys of cards that are missing (stale or never rendered).
export function resolveOgCards(providers, root) {
  const byPage = new Map();
  const missing = [];
  for (const card of ogCards(providers, root)) {
    if (!fs.existsSync(path.join(root, OG_CARD_DIR, card.file))) { missing.push(card.key); continue; }
    for (const p of card.pages) byPage.set(p, { imagePath: card.imagePath, imageAlt: card.alt });
  }
  return { byPage, missing };
}
