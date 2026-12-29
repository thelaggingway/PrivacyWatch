// Renders the link-preview cards (scripts/lib/og.mjs) to og/cards/*.png with
// headless Chrome. Only cards whose file is missing are rendered; files no
// card uses any more are deleted. Run after any data change, then commit og/.
//
//   npm run og                 # Chrome from $CHROME, or found on PATH
//   CHROME=/path/to/chrome npm run og

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { ogCards, OG_CARD_DIR } from './lib/og.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dataset = JSON.parse(fs.readFileSync(path.join(root, 'providers.json'), 'utf-8'));
const outDir = path.join(root, OG_CARD_DIR);
fs.mkdirSync(outDir, { recursive: true });

function findChrome() {
  if (process.env.CHROME) return process.env.CHROME;
  for (const name of ['google-chrome', 'chromium', 'chromium-browser', 'chrome']) {
    try { return execFileSync('which', [name], { encoding: 'utf-8' }).trim(); } catch { /* next */ }
  }
  throw new Error('Chrome not found: set CHROME to a Chrome or Chromium binary.');
}

const cards = ogCards(dataset.providers || [], root);
const wanted = new Set(cards.map((c) => c.file));
const todo = cards.filter((c) => !fs.existsSync(path.join(outDir, c.file)));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pw-og-'));
const chrome = todo.length ? findChrome() : null;

for (const card of todo) {
  const html = path.join(tmp, `${card.key}.html`);
  fs.writeFileSync(html, card.html);
  execFileSync(chrome, [
    '--headless', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1',
    '--window-size=1200,630', '--virtual-time-budget=8000', '--run-all-compositor-stages-before-draw',
    `--screenshot=${path.join(outDir, card.file)}`, `file://${html}`,
  ], { stdio: 'ignore' });
  console.log(`rendered ${card.file}`);
}

let removed = 0;
for (const file of fs.readdirSync(outDir)) {
  if (file.endsWith('.png') && !wanted.has(file)) { fs.unlinkSync(path.join(outDir, file)); removed++; }
}
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`${cards.length} cards: ${todo.length} rendered, ${cards.length - todo.length} up to date, ${removed} stale removed.`);
