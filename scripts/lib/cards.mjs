// One-pager cards: one page per provider surface in three shapes, rendered as
// SVG so the build needs no browser and no dependencies.
//
// The layout is HTML inside a <foreignObject>; system fonts only, and the
// provider logo is inlined as a data URL so an <img> of the SVG never taints a
// canvas. The brief page loads the same SVG, draws it on a 2x canvas and
// downloads a PNG.
//
// Cards must never overflow. Every block's height is budgeted from estimated
// line counts before it is placed, and warnings are trimmed (then the short
// version) until the column fits.

import fs from 'node:fs';
import path from 'node:path';
import { plainEnglish, RATING, GAP_SEVERITY, escapeHtml } from './briefs.mjs';
import { logoMap } from './logos.mjs';
import { evidenceTopics } from './evidence.mjs';
import { KEY_POINTS_MIN, KEY_POINTS_MAX } from './dossiers.mjs';

export const SHAPES = {
  portrait: { width: 1080, height: 1350, label: 'Portrait', detail: '1080 × 1350' },
  landscape: { width: 1200, height: 630, label: 'Landscape', detail: '1200 × 630' },
  a4: { width: 794, height: 1123, label: 'A4', detail: '794 × 1123' },
};

export const CARD_SITE = 'thefineprint.dev';

// ── Content ──────────────────────────────────────────────────────────────────

// The site's light theme: paper, ink, one blue accent, and outlined rating stamps
// in the same inks as the brief pages and link cards.
const C = { paper: '#FBFAF7', ink: '#15151A', text: '#3C3C44', muted: '#62626A', accent: '#1D4E89', rule: '#E3E1DB', tag: '#C9C6BE', red: '#B91C1C' };
const INK = { clean: '#15803D', guarded: '#A16207', caution: '#C2410C', 'high-risk': '#B91C1C', unverified: '#62626A' };
const TONE = { good: '#15803D', warn: '#A16207', bad: '#B91C1C', neutral: '#62626A' };
const TRAINING_TONE = { off: 'good', 'opt-in': 'good', on: 'bad', permitted: 'bad', conflicting: 'bad', 'tier-dependent': 'warn', silent: 'warn' };
const RETENTION_TONE = { none: 'good', transient: 'good', fixed: 'good', 'until-deleted': 'warn', indefinite: 'bad', silent: 'bad' };
const ZDR_TONE = { default: 'good', 'self-serve': 'good', approval: 'warn', enterprise: 'warn', none: 'bad', silent: 'bad' };

const FALLBACK_SENTENCES = 2;
const FALLBACK_MAX = 300;
const FALLBACK_MIN = 40;

// Abbreviations whose full stop does not end a sentence.
const ABBREVIATIONS = new Set([
  'inc', 'corp', 'ltd', 'co', 'llc', 'plc', 'gmbh', 'ag', 'sa', 'bv', 'pbc',
  'e.g', 'i.e', 'etc', 'vs', 'v', 'no', 'nos', 'art', 'sec', 'fig', 'approx',
  'u.s', 'u.k', 'e.u', 'st', 'jr', 'sr', 'dr', 'mr', 'mrs', 'ms',
]);

// Company suffixes end a sentence only before a word that opens one.
const CORPORATE_SUFFIXES = new Set(['inc', 'corp', 'ltd', 'co', 'llc', 'plc', 'gmbh', 'ag', 'bv', 'pbc']);
const STARTERS = new Set(['This', 'The', 'It', 'Its', 'They', 'Their', 'That', 'These', 'Those', 'Under', 'In', 'No', 'Data', 'Customers', 'Users', 'Our', 'All', 'Any', 'If', 'When', 'While']);

function endsSentence(text, dot) {
  if (dot + 1 < text.length && !/\s/.test(text[dot + 1])) return false;
  const before = text.slice(0, dot);
  const word = /([A-Za-z][A-Za-z.]*)$/.exec(before)?.[1] ?? '';
  const nextWord = /^\s*([A-Z][a-z]+)\b/.exec(text.slice(dot + 1))?.[1] ?? '';
  // "Inc." and friends usually continue a sentence ("… Inc. of San Francisco"),
  // unless the next word starts a new one ("Inc. This dossier …").
  if (ABBREVIATIONS.has(word.toLowerCase()) && !CORPORATE_SUFFIXES.has(word.toLowerCase())) return false;
  if (CORPORATE_SUFFIXES.has(word.toLowerCase()) && !STARTERS.has(nextWord)) return false;
  if (word.length === 1 && /[A-Z]/.test(word)) return false; // initials such as "J."
  if (/^\d+$/.test(word) && /^\.\d/.test(text.slice(dot))) return false; // decimals
  return true;
}

export function splitSentences(text) {
  const s = String(text ?? '').replace(/\s+/g, ' ').trim();
  const out = [];
  let start = 0;
  for (let i = 0; i < s.length; i += 1) {
    if (!/[.!?]/.test(s[i])) continue;
    const next = s[i + 1];
    if (next !== undefined && !/\s/.test(next)) continue;
    if (s[i] === '.' && !endsSentence(s, i)) continue;
    const sentence = s.slice(start, i + 1).trim();
    if (sentence) out.push(sentence);
    start = i + 1;
  }
  const rest = s.slice(start).trim();
  if (rest) out.push(rest);
  return out;
}

function cap(text, max) {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const space = cut.lastIndexOf(' ');
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,;:–-]+$/, '')}…`;
}

// The short version: the dossier's keyPoints when present, otherwise the first
// two sentences of its summary, then the reviewed findings or structured fields.
export function shortVersion(row, dossier) {
  // Only a complete, validated set is used; a partial draft falls back to the summary.
  const points = Array.isArray(dossier?.keyPoints) ? dossier.keyPoints.filter((p) => typeof p === 'string' && p.trim()) : [];
  if (points.length >= KEY_POINTS_MIN && points.length <= KEY_POINTS_MAX) return points.map((p) => p.trim());
  const sentences = splitSentences(dossier?.summary ?? '');
  // A short lead sentence ("Documents were replaced in 2026.") is not a summary;
  // keep adding sentences until the fallback carries something to read.
  const two = sentences.slice(0, FALLBACK_SENTENCES).join(' ');
  const k = two.length < FALLBACK_MIN ? sentences.length : FALLBACK_SENTENCES;
  if (sentences.length) {
    const picked = sentences.slice(0, k).join(' ');
    return [cap(picked, FALLBACK_MAX)];
  }
  const findings = evidenceTopics(row, dossier).flatMap(topic => topic.claims)
    .filter(claim => claim.label !== 'Not reviewed').map(claim => claim.reason);
  return findings.length ? findings : plainEnglish(row).slice(0, 2);
}

function tileValue(sentence, prefix) {
  const text = String(sentence ?? '').replace(prefix, '');
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : 'Not disclosed';
}

export function cardModel(row, { dossier = null, siblings = [] } = {}) {
  const pe = plainEnglish(row);
  const incidentSentence = pe.find((s) => /incident|allegation/i.test(s))?.replace(/; see Incidents below/, '');
  const tiles = [
    ['Training', tileValue(pe[0], 'Training: '), TRAINING_TONE[row.training?.default]],
    ['Retention', tileValue(pe[1], 'Retention: '), RETENTION_TONE[row.retention?.kind]],
    ['Zero data retention', tileValue(pe[2], 'Zero data retention: '), ZDR_TONE[row.zdr?.access]],
    ['Location', tileValue(pe[3], 'Processing location: '), 'neutral'],
  ];
  const compliance = pe.slice(4).filter((s) => !/incident|allegation/i.test(s));
  const gaps = (dossier?.contractGaps ?? []).map((g) => ({
    label: GAP_SEVERITY[g.severity]?.label ?? String(g.severity),
    topic: String(g.topic ?? ''),
  }));
  const family = siblings.length + 1;
  return {
    id: row.id,
    name: row.name,
    surface: row.clientOnly ? 'Vendor content only, assuming upstream ZDR' : row.surface,
    category: row.categoryLabel,
    rating: row.rating,
    ratingLabel: RATING[row.rating]?.label ?? row.rating,
    incident: Boolean(row.incident),
    incidentLine: row.incident && incidentSentence ? incidentSentence : '',
    tiles,
    short: shortVersion(row, dossier),
    gaps,
    compliance,
    sourceDate: row.sourceDate,
    siblings: family > 1 ? `${row.name} has ${family} products rated separately` : '',
  };
}

// ── Layout ───────────────────────────────────────────────────────────────────

// The site's fonts, self-hosted (Latin subsets) under /assets/fonts. A card
// opened directly loads them from there; the brief page's download script
// writes them into the SVG as data URLs first, because an SVG drawn as an image
// fetches nothing. The stacks fall back to system fonts if a font is missing.
const FONT_FACES = [
  ['Fraunces', 800, 'fraunces-800.woff2'],
  ['Inter Tight', '400 600', 'inter-tight.woff2'],
  ['IBM Plex Mono', 500, 'ibm-plex-mono-500.woff2'],
  ['IBM Plex Mono', 600, 'ibm-plex-mono-600.woff2'],
];
export const FONT_CSS = FONT_FACES.map(([family, weight, file]) => `@font-face{font-family:'${family}';font-weight:${weight};font-style:normal;src:url(/assets/fonts/${file}) format('woff2')}`).join('\n');
const SERIF = "Fraunces, Georgia, 'Times New Roman', serif";
const SANS = "'Inter Tight', 'Helvetica Neue', Arial, system-ui, sans-serif";
const MONO = "'IBM Plex Mono', ui-monospace, Menlo, Consolas, 'DejaVu Sans Mono', monospace";

const CSS = `${FONT_CSS}
*{box-sizing:border-box;margin:0;padding:0}
.card{position:relative;line-height:1.35;background:${C.paper};color:${C.ink};font-family:${SANS};display:flex;flex-direction:column;overflow:hidden}
.body{flex:1 1 auto;min-height:0;display:flex;flex-direction:column;overflow:hidden}
.top{display:flex;gap:16px;align-items:center;flex:none;border-bottom:2px solid ${C.ink}}
.logo{flex:none;border-radius:10px;background:#fff;object-fit:contain;border:1px solid ${C.rule}}
.titles{min-width:0}
.name{font-family:${SERIF};font-weight:800;line-height:1.08;letter-spacing:-.02em;overflow-wrap:anywhere}
.sub,.tl,.h,.gk,.inc{font-family:${MONO};text-transform:uppercase;letter-spacing:.08em}
.sub{color:${C.muted};margin-top:6px;font-weight:500}
.stamp{flex:none;margin-left:auto;text-align:right}
.badge{display:inline-block;border:2px solid currentColor;border-radius:6px;font-family:${MONO};font-weight:600;text-transform:uppercase;letter-spacing:.08em;line-height:1;white-space:nowrap}
.inc{color:${C.red};font-weight:600;margin-top:8px;white-space:nowrap}
.tiles{flex:none;display:grid}
.tile{border-top:1.5px solid ${C.ink};display:flex;gap:10px;min-width:0}
.tile i{flex:none;border-radius:50%;margin-top:.3em}
.tl{color:${C.muted};font-weight:500;line-height:1.2;margin-bottom:4px}
.tv{font-weight:600;line-height:1.25}
.h{flex:none;font-weight:600;color:${C.accent}}
ul{flex:none;list-style:none}
li{position:relative;line-height:1.35;padding-left:1.05em;overflow-wrap:anywhere;color:${C.text}}
li::before{content:"";position:absolute;left:.1em;top:.55em;width:.34em;height:.34em;background:${C.accent}}
.gaps{flex:none;display:flex;flex-direction:column}
.gap{display:flex;gap:10px;align-items:baseline;line-height:1.3;color:${C.text}}
.gk{flex:none;font-weight:600;border:1px solid ${C.tag};border-radius:3px;padding:1px 6px;color:${C.ink};white-space:nowrap}
.more{color:${C.muted}}
.flag{flex:none;border-left:4px solid ${C.red};color:${C.red};font-weight:600;line-height:1.3}
.chips{flex:none;display:block}
.chip{display:inline-block;vertical-align:top;margin:0 .6em .6em 0;border:1px solid ${C.rule};border-radius:4px;line-height:1.3;color:${C.text}}
.foot{flex:none;background:${C.paper};color:${C.ink};border-top:2px solid ${C.ink};display:flex;justify-content:space-between;align-items:flex-end;gap:28px;line-height:1.4}
.foot b{font-family:${SERIF};font-weight:800;letter-spacing:-.01em}
.foot b span{color:${C.accent}}
.foot .m{color:${C.muted}}
.foot .u{font-family:${MONO};color:${C.accent};white-space:nowrap}
.foot .r{text-align:right;max-width:62%;flex:none}
.foot .l{min-width:0}`;

// Estimated width of one character at a given size, a little wider than the
// site's fonts so Arial or Georgia still fit if a font fails to load: sans text
// about 0.5em (Inter Tight is narrower), bold serif 0.58em, mono capitals 0.6em
// plus letter spacing; CJK and full-width punctuation take a full em.
export function charWidth(ch, size, weight, family = 'sans') {
  if (/[⺀-鿿가-힯＀-￯　-〿]/.test(ch)) return size;
  if (family === 'mono') return size * 0.69;
  if (family === 'serif') return size * (weight >= 600 ? 0.58 : 0.55);
  return size * (weight >= 600 ? 0.51 : 0.49);
}

// Estimated line count for a block of text at a given size.
function lines(text, size, width, weight = 600, family = 'sans') {
  if (!text) return 0;
  return String(text).split('\n').reduce((n, part) => n + Math.max(1, Math.ceil([...part].reduce((w, ch) => w + charWidth(ch, size, weight, family), 0) / width)), 0);
}

// The rating stamp: mono capitals inside an outlined box.
function stampWidth(label, size) {
  return textWidth(label.toUpperCase(), size, 600, 'mono') + size * 1.5 + 4;
}

// Space under the masthead before its rule.
const ruleGap = (s) => Math.round(s.gap * 0.8);

function measure(m, L) {
  const s = L.s;
  const head = Math.max(s.logo, lines(m.name, s.name, L.headWidth, 800, 'serif') * s.name * 1.08 + (s.small + 2) * 1.4 + 6 + 6) + ruleGap(s) + 2;
  const tileRows = Math.ceil(m.tiles.length / L.cols);
  const tileH = Math.max(
    s.pad * 2 + s.small * 1.4 + s.body * 1.5 + 4,
    s.pad * 2 + Math.max(...m.tiles.map(([, v]) => lines(v, s.body, L.tileWidth, 600))) * s.body * 1.25 + s.small * 1.2,
  );
  const tilesH = tileRows * tileH + (tileRows - 1) * s.gap;
  // A bullet's height is its wrapped lines plus the space below it; the last one
  // has no space, so the block ends where the text does.
  const shortH = (list) => (list.length ? s.small * 1.35 + 8 + list.reduce((h, p) => h + lines(p, s.body, L.textWidth - s.body * 1.05, 400) * s.body * 1.5 + s.body * 0.4, 0) - s.body * 0.4 : 0);
  const gapsH = (list) => {
    const shown = list.slice(0, L.gaps);
    if (!shown.length) return 0;
    // A row's height comes from its tag (bold, small) or its text, whichever is taller.
    const rows = shown.reduce((h, g) => h + Math.max(Math.max(lines(g.topic, s.body, L.textWidth - s.body * 5, 400), 1) * s.body * 1.36 + 2, (s.small - 1) * 1.6) + s.body * 0.45, 0);
    return s.small * 1.35 + 8 + rows + (list.length > shown.length ? s.small * 1.45 : 0);
  };
  const flagH = m.incidentLine ? lines(m.incidentLine, s.body, L.textWidth - s.pad * 2, 600) * s.body * 1.36 + s.pad * 1.6 + 2 : 0;
  const chipH = (chips) => {
    if (!chips.length) return 0;
    let rowCount = 1;
    let x = s.small * 0.6;
    for (const c of chips) {
      const w = chipWidth(c, s.small);
      if (x > s.small * 0.6 && x + w > L.textWidth) { rowCount += 1; x = s.small * 0.6; }
      x += w;
    }
    // Inline-block chips sit on the text baseline, so the box grows from the
    // heading by about one line box per row regardless of the chip height.
    // The last row adds its own line box below the chips, hence one extra row.
    return s.small * 1.35 + 8 + (rowCount + 1) * (s.small * 1.3 + s.small * 0.6);
  };
  // Inline-block chips leave the chip box short by the descender line; the
  // browser still lays that line box out below them, hence the extra row.
  return {
    head: head + 4,
    tilesH: tilesH + 4,
    shortH: (l) => shortH(l) + 4,
    gapsH: (l) => gapsH(l) + 4,
    flagH: flagH + 4,
    chipH: (c) => (c.length ? chipH(c) + s.small * 2 : 0),
  };
}

function layout(m, L) {
  const s = L.s;
  const mz = measure(m, L);
  const gaps = s.gap;
  // Header and tiles always show; everything below them is optional. The room is
  // what is left under them, so it can be compared with the blocks directly.
  const room = L.bodyHeight - mz.head - mz.tilesH - (L.chips && m.compliance.length ? s.small * 1.3 : 0);
  const nShort = Math.min(L.short, m.short.length);
  const chipH = L.chips && m.compliance.length ? mz.chipH(m.compliance) : 0;
  // Height of the column below the header: only the blocks that are still drawn.
  const drawn = (n, nGaps) => mz.shortH(m.short.slice(0, n)) + mz.gapsH(m.gaps.slice(0, nGaps)) + mz.flagH + chipH
    + gaps * [n, nGaps, mz.flagH, chipH].filter(Boolean).length;
  let nGaps = Math.min(L.gaps, m.gaps.length);
  let n = nShort;
  // The short version always shows at least one bullet: warnings go first, then
  // its own bullets give way one at a time, and only then the chips and the
  // incident line, until the column fits.
  while (drawn(n, nGaps) > room && nGaps > 0) nGaps -= 1;
  while (drawn(n, nGaps) > room && n > 1) n -= 1;
  // Keep the short version whenever it fits on its own: it is the block right
  // after the tiles, so it cannot run into the footer.
  if (drawn(nShort, 0) <= room) n = nShort;
  return { nShort: n, nGaps, withFlag: true, overflow: drawn(n, nGaps) > room };
}

const esc = escapeHtml;

function header(m, L, logo = L.logo) {
  const s = L.s;
  const ink = INK[m.rating] ?? INK.unverified;
  return `<div class="top" style="padding-bottom:${ruleGap(s)}px">
  <img class="logo" src="${logo}" alt="" style="width:${s.logo}px;height:${s.logo}px"/>
  <div class="titles"><div class="name" style="font-size:${s.name}px">${esc(m.name)}</div>
  <div class="sub" style="font-size:${s.small}px">${esc(m.surface)} · ${esc(m.category)}</div></div>
  <div class="stamp"><span class="badge" style="color:${ink};font-size:${s.badge}px;padding:${s.badge * 0.5}px ${s.badge * 0.65}px">${esc(m.ratingLabel)}</span>${m.incident ? `<div class="inc" style="font-size:${s.small}px">▲ Incident</div>` : ''}</div>
</div>`;
}

function tiles(m, L) {
  const s = L.s;
  return `<div class="tiles" style="grid-template-columns:repeat(${L.cols},1fr);gap:${s.gap}px">${m.tiles.map(([label, value, tone]) =>
    `<div class="tile" style="padding:${s.pad}px 0"><i style="background:${TONE[tone] ?? TONE.neutral};width:${s.small * 0.75}px;height:${s.small * 0.75}px"></i><div style="min-width:0"><div class="tl" style="font-size:${s.small}px">${esc(label)}</div><div class="tv" style="font-size:${s.body}px">${esc(value)}</div></div></div>`).join('')}</div>`;
}

function shortList(m, L, n) {
  if (!n) return '';
  const s = L.s;
  return `<div class="h" style="font-size:${s.small}px">The short version</div><ul style="font-size:${s.body}px">${m.short.slice(0, n).map((p) => `<li style="margin-bottom:${s.body * 0.4}px">${esc(p)}</li>`).join('')}</ul>`;
}

function gaps(m, L, n) {
  if (!n) return '';
  const s = L.s;
  const shown = m.gaps.slice(0, n);
  const more = m.gaps.length - shown.length;
  return `<div class="h" style="font-size:${s.small}px">Watch out for</div><div class="gaps" style="font-size:${s.body}px">${shown.map((g) =>
    `<div class="gap" style="margin-bottom:${s.body * 0.45}px"><span class="gk" style="font-size:${s.small - 1}px">${esc(g.label)}</span><span>${esc(g.topic)}</span></div>`).join('')}${more > 0 ? `<div class="more" style="font-size:${s.small}px">+ ${more} more in the full dossier</div>` : ''}</div>`;
}

function flag(m, L) {
  if (!m.incidentLine) return '';
  const s = L.s;
  return `<div class="flag" style="font-size:${s.body}px;padding:${s.pad * 0.5}px ${s.pad}px"><span>▲&#160;${esc(m.incidentLine)}</span></div>`;
}

function chips(m, L) {
  if (!L.chips || !m.compliance.length) return '';
  const s = L.s;
  const heading = L.chipsHeading ? `<div class="h" style="font-size:${s.small}px">Compliance</div>` : '';
  return `${heading}<div class="chips" style="font-size:${s.small}px;gap:${s.small * 0.6}px">${m.compliance.map((c) => `<span class="chip" style="padding:${s.small * 0.18}px ${s.small * 0.7}px">${esc(c)}</span>`).join('')}</div>`;
}

function footer(m, L) {
  const s = L.s;
  const right = `Verified ${esc(m.sourceDate)} · CC BY-SA 4.0<br/>Not legal advice${m.siblings ? ` · ${esc(m.siblings)}` : ''}`;
  return `<div class="foot" style="padding:${s.pad * 1.1}px ${L.edge}px;font-size:${s.small}px"><div class="l"><b style="font-size:${s.small + 5}px">The Fine <span>Print</span></b> <span class="m">by WyrdWerk</span><div class="m u" style="font-size:${Math.min(s.small, (L.textWidth * 0.40) / Math.max(1, textWidth(`${CARD_SITE}/p/${m.id}`, 1, 400, 'mono')))}px">${esc(CARD_SITE)}/p/${esc(m.id)}</div></div><div class="m r">${right}</div></div>`;
}

function columnBody(m, L, fit, logo) {
  return `<div class="body" style="padding:${L.edge * 0.9}px ${L.edge}px ${L.s.space}px;gap:${L.s.space}px">
  ${header(m, L, logo)}
  ${tiles(m, L)}
  ${shortList(m, L, fit.nShort)}
  ${gaps(m, L, fit.nGaps)}
  ${flag(m, L)}
  ${chips(m, L)}
</div>`;
}

// Landscape: header and tiles on the left, the short version and the incident
// line on the right, no warnings. The right column's height is budgeted on its
// own; bullets are dropped (never clipped) if they do not fit.
function landscapeBody(m, L, fit, logo) {
  const s = L.s;
  const mz = measure(m, L);
  const colW = L.textWidth / 2 - s.gap;
  const shortH = (list) => (list.length ? s.small * 1.35 + 8 : 0) + list.reduce((h, p) => h + lines(p, s.body, colW - s.body * 1.05, 400) * s.body * 1.5, 0);
  // The right column's share of the page: the body, minus the block gaps and the
  // column's own share of the line box left below the columns.
  const room = L.bodyHeight - Math.max(mz.head, s.logo) - s.space - s.body - 4 - 21;
  // The short version always shows; the warnings and the incident line give way.
  // The flag keeps its ▲ on the first line, so it gets a little less width.
  const flagBoxH = m.incidentLine ? lines(m.incidentLine, s.body, colW - s.pad * 2 - s.body * 1.6, 600) * s.body * 1.36 + s.pad * 1.6 + 2 + s.space : 0;
  const warnH = (n) => (n ? s.small * 1.35 + 8 + m.gaps.slice(0, n).reduce((h, g) => h + Math.max(lines(g.topic, s.body, colW - s.body * 5, 400), 1) * s.body * 1.36 + s.body * 0.45, 0) + (m.gaps.length > n ? s.small * 1.45 : 0) : 0);
  let n = Math.min(L.short, m.short.length);
  while (n > 1 && shortH(m.short.slice(0, n)) > room) n -= 1;
  let nGaps = Math.min(L.gaps, m.gaps.length);
  while (nGaps > 0 && shortH(m.short.slice(0, n)) + warnH(nGaps) + flagBoxH > room) nGaps -= 1;
  const withFlag = shortH(m.short.slice(0, n)) + warnH(nGaps) + flagBoxH <= room;
  // One tile per row in the left column; the row shrinks if the column would run long.
  const tileRow = Math.max(s.pad * 2 + s.small * 1.4 + s.body * 1.5 + 4,
    s.pad * 2 + Math.max(...m.tiles.map(([, v]) => lines(v, s.body, L.textWidth / 2 - s.gap - s.pad * 2 - s.small * 0.75 - 10, 600))) * s.body * 1.25 + s.small * 1.2);
  const rows = m.tiles.length;
  const rowH = Math.min(tileRow, (room - (rows - 1) * s.gap) / rows);
  const overflow = shortH(m.short.slice(0, n)) > room || rows * rowH + (rows - 1) * s.gap > room;
  return `<div class="body" style="padding:${L.edge * 0.9}px ${L.edge}px ${L.s.space}px;gap:${L.s.space}px">
  ${header(m, L, logo)}
  <div class="cols" style="display:grid;grid-template-columns:${L.textWidth / 2 - s.gap}px ${colW}px;gap:${s.gap * 2}px;align-items:start;min-height:0;flex:1 1 auto">
    <div>${tiles(m, { ...L, cols: 1 })}</div>
    <div>${shortList(m, { ...L, textWidth: colW }, n)}${gaps(m, { ...L, textWidth: colW }, nGaps)}${withFlag ? flag(m, { ...L, textWidth: colW }) : ''}</div>
  </div>
  ${overflow ? `<div style="flex:none;color:#9f1239;font-size:12px">LAYOUT OVERFLOW</div>` : ''}
</div>`;
}

const LAYOUTS = {
  portrait: { cols: 2, short: 4, gaps: 4, chips: true, chipsHeading: false, edge: 56,
    s: { logo: 88, name: 48, small: 18, body: 24, badge: 20, pad: 18, gap: 18, space: 18 }, body: columnBody },
  landscape: { cols: 1, short: 2, gaps: 2, chips: false, chipsHeading: false, edge: 44,
    s: { logo: 64, name: 38, small: 15, body: 20, badge: 17, pad: 13, gap: 14, space: 14 }, body: landscapeBody },
  a4: { cols: 2, short: 4, gaps: 8, chips: true, chipsHeading: true, edge: 44,
    s: { logo: 60, name: 32, small: 13, body: 16.5, badge: 14, pad: 13, gap: 13, space: 13 }, body: columnBody },
};

// Page budget: the footer keeps its own band at the bottom, the body gets the
// rest. In landscape the footer is part of the flow instead.
function layoutFor(shape, ratingLabel) {
  const base = LAYOUTS[shape];
  const { width, height } = SHAPES[shape];
  const edge = base.edge;
  const textWidth = width - edge * 2;
  const L = { ...base, width, height, textWidth, headWidth: textWidth - base.s.logo - 16 - stampWidth(ratingLabel, base.s.badge) - 16 };
  L.tileWidth = (textWidth - (base.cols - 1) * base.s.gap) / base.cols - base.s.pad * 2 - base.s.small * 0.75 - 10;
  L.footerH = Math.ceil((base.s.small + 5) * 1.4 + base.s.small * 1.4 + base.s.pad * 2.2);
  L.bodyHeight = height - L.footerH - edge * 1.8 - base.s.space;
  if (shape === 'landscape') L.bodyHeight = height - edge * 0.9 - base.s.space;
  return L;
}

function fitCard(row, shape, options) {
  const m = cardModel(row, options);
  const L = layoutFor(shape, m.ratingLabel);
  const fit = layout(m, L);
  return { L, m, fit };
}

// The SVG served at /cards/<id>-<shape>.svg: the approved HTML layout inside a
// foreignObject, for sharing as an image and for browsers that save it directly.
export function renderCard(row, shape, options = {}) {
  if (!SHAPES[shape]) throw new Error(`unknown card shape: ${shape}`);
  const { L, m, fit } = fitCard(row, shape, options);
  const logo = options.logo ?? logoImagePath(m.id, shape);
  L.logo = logo;
  const overflow = LAYOUTS[shape].body === landscapeBody ? '' : (fit.overflow ? '<div style="position:absolute;left:8px;top:8px;color:#9f1239;font-size:12px">LAYOUT OVERFLOW</div>' : '');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${L.width}" height="${L.height}" viewBox="0 0 ${L.width} ${L.height}">
<title>${esc(`${m.name} ${m.surface} — ${m.ratingLabel} — The Fine Print`)}</title>
<foreignObject x="0" y="0" width="${L.width}" height="${L.height}">
<div xmlns="http://www.w3.org/1999/xhtml"><style>${CSS}</style><div class="card" style="width:${L.width}px;height:${L.height}px">
${LAYOUTS[shape].body(m, L, fit, logo)}
${footer(m, L)}${overflow}
</div></div>
</foreignObject>
</svg>`;
}

// The SVG the page draws onto a canvas for the PNG download. Chrome taints a
// canvas for any SVG that contains a foreignObject, so this is the same card
// built from SVG primitives and <text>, line-wrapped with the same estimates.
export function textWidth(text, size, weight, family = 'sans') {
  return [...text].reduce((w, ch) => w + charWidth(ch, size, weight, family), 0);
}

// Same greedy wrap as the browser: words keep their spaces; a word wider than
// the line is broken between characters.
export function textLines(text, size, width, weight = 400, family = 'sans') {
  const out = [];
  let line = '';
  const push = () => { if (line) out.push(line); line = ''; };
  for (const word of String(text).split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word;
    if (textWidth(next, size, weight, family) <= width) { line = next; continue; }
    push();
    let piece = '';
    for (const ch of word) {
      if (piece && textWidth(piece + ch, size, weight, family) > width) { out.push(piece); piece = ''; }
      piece += ch;
    }
    line = piece;
  }
  push();
  return out.length ? out : [''];
}

const fmt = (n) => Number(n.toFixed(2));


// Chip width: text at the body's size ratio plus padding, then the row gap.
// Sized for wide fallback fonts (DejaVu Sans runs about 0.56em), so a card drawn
// without the site's fonts still keeps every label inside its chip.
function chipWidth(text, size) {
  return textWidth(text, size, 400) * 1.14 + size * 1.4 + size * 0.6;
}

const FAMILY = { sans: SANS, serif: SERIF, mono: MONO };

// Mono text gets the letter spacing of the site's labels.
function svgText(x, y, text, { size, weight = 400, fill = C.ink, anchor = 'start', spacing, family = 'sans' } = {}) {
  const extra = family === 'mono' ? ` letter-spacing="${fmt(spacing ?? size * 0.08)}"` : (spacing ? ` letter-spacing="${spacing}"` : '');
  return `<text x="${fmt(x)}" y="${fmt(y)}" font-family="${FAMILY[family]}" font-size="${fmt(size)}" font-weight="${weight}" fill="${fill}"${anchor !== 'start' ? ` text-anchor="${anchor}"` : ''}${extra}>${esc(text)}</text>`;
}

export function renderPrintCard(row, shape, options = {}) {
  if (!SHAPES[shape]) throw new Error(`unknown card shape: ${shape}`);
  const { L, m } = fitCard(row, shape, options);
  const s = L.s;
  const { width: W, height: H } = L;
  const parts = [`<rect x="0" y="0" width="${W}" height="${H}" fill="${C.paper}"/>`];
  const footH = L.footerH;
  const footY = H - footH;
  parts.push(`<rect x="0" y="${footY}" width="${W}" height="${footH}" fill="${C.paper}"/>`);

  const logo = options.printLogo ?? '';
  if (logo) {
    parts.push(`<rect x="${fmt(L.edge)}" y="${fmt(L.edge * 0.9)}" width="${s.logo}" height="${s.logo}" rx="10" fill="#fff" stroke="${C.rule}"/>`);
    parts.push(`<image href="${esc(logo)}" x="${fmt(L.edge + 1)}" y="${fmt(L.edge * 0.9 + 1)}" width="${s.logo - 2}" height="${s.logo - 2}"/>`);
  }

  const header = (x, y, avail) => {
    // Rating stamp on the right, with the incident marker under it.
    const ink = INK[m.rating] ?? INK.unverified;
    const label = m.ratingLabel.toUpperCase();
    const badgeW = stampWidth(label, s.badge);
    const badgeH = s.badge * 2;
    const incH = m.incident ? s.small * 1.6 : 0;
    const badgeX = L.edge + L.textWidth - badgeW;
    const badgeY = y + Math.max(0, (s.logo - badgeH - incH) / 2);
    parts.push(`<rect x="${fmt(badgeX)}" y="${fmt(badgeY)}" width="${fmt(badgeW)}" height="${fmt(badgeH)}" rx="5" fill="none" stroke="${ink}" stroke-width="2.5"/>`);
    parts.push(svgText(badgeX + badgeW / 2, badgeY + s.badge * 1.36, label, { size: s.badge, weight: 600, fill: ink, family: 'mono', anchor: 'middle' }));
    if (m.incident) parts.push(svgText(L.edge + L.textWidth, badgeY + badgeH + s.small * 1.35, '▲ INCIDENT', { size: s.small, weight: 600, fill: C.red, family: 'mono', anchor: 'end' }));
    const nameLines = textLines(m.name, s.name, Math.min(avail, badgeX - 16 - x), 800, 'serif').slice(0, 2);
    nameLines.forEach((line, i) => parts.push(svgText(x, y + s.name * 1.0 + i * s.name * 1.08, line, { size: s.name, weight: 800, family: 'serif', spacing: fmt(-s.name * 0.02) })));
    const subY = y + s.name * 1.0 + (nameLines.length - 1) * s.name * 1.08 + s.small * 1.4 + 6;
    // A long product line shrinks to fit, down to three quarters size, then ends in an ellipsis.
    const subText = `${m.surface} · ${m.category}`.toUpperCase();
    const subW = Math.min(avail, badgeX - 16 - x);
    const subSize = Math.max(s.small * 0.75, Math.min(s.small, subW / textWidth(subText, 1, 500, 'mono')));
    const subLines = textLines(subText, subSize, subW, 500, 'mono');
    const sub = subLines.length > 1 ? textLines(subText, subSize, subW - subSize, 500, 'mono')[0].replace(/[\s·,(–-]+$/, '') + '…' : subLines[0];
    parts.push(svgText(x, subY, sub, { size: subSize, weight: 500, fill: C.muted, family: 'mono' }));
    const h = Math.max(s.logo, badgeY - y + badgeH + incH, subY - y + s.small * 0.35) + ruleGap(s);
    parts.push(`<rect x="${fmt(L.edge)}" y="${fmt(y + h)}" width="${fmt(L.textWidth)}" height="2" fill="${C.ink}"/>`);
    return h + 2;
  };

  const drawTile = (x, y, w, h, [label, value, tone], rowH = tileH) => {
    // A rule across the top instead of a box, like the brief page's spec rows.
    parts.push(`<rect x="${fmt(x)}" y="${fmt(y)}" width="${fmt(w)}" height="1.5" fill="${C.ink}"/>`);
    const r = s.small * 0.33;
    parts.push(`<circle cx="${fmt(x + r)}" cy="${fmt(y + s.pad + s.small * 0.62)}" r="${fmt(r)}" fill="${TONE[tone] ?? TONE.neutral}"/>`);
    const tx = x + s.small * 0.75 + 10;
    parts.push(svgText(tx, y + s.pad + s.small * 0.95, label.toUpperCase(), { size: s.small, weight: 500, fill: C.muted, family: 'mono' }));
    // A squeezed row shrinks its text, in half-pixel steps and rewrapping at each
    // size, only as far as it must to stay above the next row.
    const valueW = w - s.small * 0.75 - 20;
    const room = rowH - s.pad - s.small * 1.35 - s.pad * 0.5;
    const fits = (size) => size * 1.1 + (textLines(value, size, valueW, 600).length - 1) * size * 1.25 <= room;
    let size = s.body;
    while (size > s.small * 0.8 && !fits(size)) size -= 0.5;
    textLines(value, size, valueW, 600).forEach((line, i) =>
      parts.push(svgText(tx, y + s.pad + s.small * 1.35 + size * 1.1 + i * size * 1.25, line, { size, weight: 600 })));
  };

  const tileW = shape === 'landscape' ? L.textWidth / 2 - s.gap : (L.textWidth - (L.cols - 1) * s.gap) / L.cols;
  const tileH = Math.max(s.pad * 2 + s.small * 1.35 + s.body * 1.45 + 4,
    s.pad * 2 + Math.max(...m.tiles.map(([, v]) => textLines(v, s.body, tileW - s.pad * 2 - s.small * 0.75 - 20, 600).length)) * s.body * 1.25 + s.small * 1.35 + 4);
  // Landscape puts tiles and the short version side by side, so its tiles are half width.
  const tiles = (x, y, cols = L.cols, rowH = tileH) => {
    const rows = Math.ceil(m.tiles.length / cols);
    m.tiles.forEach((t, i) => drawTile(x + (i % cols) * (tileW + s.gap), y + Math.floor(i / cols) * (rowH + s.gap), tileW, rowH, t, rowH));
    return rows * rowH + (rows - 1) * s.gap;
  };

  const heading = (x, y, text) => {
    parts.push(svgText(x, y + s.small * 1.0, text.toUpperCase(), { size: s.small, weight: 600, fill: C.accent, family: 'mono' }));
    return s.small * 1.35;
  };

  const shortList = (x, y, width, n, maxLines = Infinity) => {
    let cursor = y;
    cursor += heading(x, cursor, 'The short version') + 8;
    for (const point of m.short.slice(0, n)) {
      let lines = textLines(point, s.body, width - s.body * 1.05);
      if (lines.length > maxLines) lines = [...lines.slice(0, maxLines), `${lines[maxLines - 1].replace(/[\s,;:–-]+$/, '')}…`];
      parts.push(`<rect x="${fmt(x + s.body * 0.12)}" y="${fmt(cursor + s.body * 0.48)}" width="${fmt(s.body * 0.34)}" height="${fmt(s.body * 0.34)}" fill="${C.accent}"/>`);
      lines.forEach((line, i) => parts.push(svgText(x + s.body * 1.05, cursor + s.body * 1.1 + i * s.body * 1.35, line, { size: s.body, fill: C.text })));
      cursor += lines.length * s.body * 1.35 + s.body * 0.4;
    }
    return cursor - y;
  };

  const gaps = (x, y, n) => {
    if (!n) return 0;
    let cursor = y;
    cursor += heading(x, cursor, 'Watch out for') + 8;
    for (const g of m.gaps.slice(0, n)) {
      const label = g.label.toUpperCase();
      const tagW = textWidth(label, s.small - 1, 600, 'mono') + 14;
      parts.push(`<rect x="${fmt(x)}" y="${fmt(cursor + 1)}" width="${fmt(tagW)}" height="${fmt((s.small - 1) * 1.3 + 4)}" rx="3" fill="none" stroke="${C.tag}"/>`);
      parts.push(svgText(x + 7, cursor + (s.small - 1) * 1.1 + 2, label, { size: s.small - 1, weight: 600, family: 'mono' }));
      const lines = textLines(g.topic, s.body, L.textWidth - tagW - 16);
      lines.forEach((line, i) => parts.push(svgText(x + tagW + 16, cursor + s.body * 1.05 + i * s.body * 1.3, line, { size: s.body, fill: C.text })));

      cursor += Math.max(lines.length * s.body * 1.3, 1) + s.body * 0.45;
    }
    const more = m.gaps.length - Math.min(n, m.gaps.length);
    if (more > 0) {
      parts.push(svgText(x, cursor + s.small * 0.9, `+ ${more} more in the full dossier`, { size: s.small, fill: C.muted }));
      cursor += s.small * 1.45;
    }
    return cursor - y;
  };

  const flag = (x, y, width = L.textWidth) => {
    if (!m.incidentLine) return 0;
    const lines = textLines(`▲ ${m.incidentLine}`, s.body, width - s.pad * 2 - s.body * 1.6, 600);
    const h = lines.length * s.body * 1.3 + s.pad + 2;
    parts.push(`<rect x="${fmt(x)}" y="${fmt(y)}" width="4" height="${fmt(h)}" fill="${C.red}"/>`);
    lines.forEach((line, i) => parts.push(svgText(x + s.pad, y + s.pad * 0.5 + s.body * 1.05 + i * s.body * 1.3, line, { size: s.body, weight: 600, fill: C.red })));
    return h;
  };

  // dry: measure only. A drawing pass keeps every chip, the last one included.
  const chips = (x, y, withHeading, dry = false) => {
    if (!L.chips || !m.compliance.length) return 0;
    const mark = parts.length;
    let cursor = y;
    if (withHeading) cursor += heading(x, cursor, 'Compliance') + 8;
    let cx = x;
    let row = 0;
    const gap = s.small * 0.6;
    const h = s.small * 1.3 + s.small * 0.36;
    for (const c of m.compliance) {
      const w = chipWidth(c, s.small);
      if (cx > x && cx + w > x + L.textWidth) { row += 1; cx = x; }
      const cy = cursor + row * (h + gap);
      parts.push(`<rect x="${fmt(cx)}" y="${fmt(cy)}" width="${fmt(w)}" height="${fmt(h)}" rx="4" fill="none" stroke="${C.rule}"/>`);
      // Centred, so the room left for wider fonts splits evenly on both sides.
      parts.push(svgText(cx + w / 2, cy + s.small * 1.08, c, { size: s.small, fill: C.text, anchor: 'middle' }));
      cx += w + gap;
    }
    if (dry) parts.length = mark;
    return cursor - y + (row + 1) * (h + gap) - gap;
  };

  // Footer: an ink rule, the wordmark with "Print" in the accent, and the facts.
  parts.push(`<rect x="0" y="${footY}" width="${W}" height="2" fill="${C.ink}"/>`);
  const footBase = footY + s.pad * 1.1;
  const brandSize = s.small + 5;
  const brandY = footBase + brandSize * 1.0;
  // One text run, so "by WyrdWerk" follows the wordmark in whatever font draws it.
  parts.push(`<text x="${fmt(L.edge)}" y="${fmt(brandY)}" font-family="${SERIF}" font-size="${fmt(brandSize)}" font-weight="800" fill="${C.ink}">The Fine <tspan fill="${C.accent}">Print</tspan><tspan font-family="${SANS}" font-size="${fmt(s.small)}" font-weight="400" fill="${C.muted}"> by WyrdWerk</tspan></text>`);
  // Keep the whole watermark: shrink the URL line if the ID is long.
  const url = `${CARD_SITE}/p/${m.id}`;
  const urlSize = Math.min(s.small, (L.textWidth * 0.40) / Math.max(1, textWidth(url, 1, 500, 'mono')));
  parts.push(svgText(L.edge, brandY + s.small * 1.45, url, { size: urlSize, weight: 500, fill: C.accent, family: 'mono', spacing: 0.01 }));
  parts.push(svgText(W - L.edge, brandY - brandSize * 0.15, `Verified ${m.sourceDate} · CC BY-SA 4.0`, { size: s.small, fill: C.muted, anchor: 'end' }));
  parts.push(svgText(W - L.edge, brandY + s.small * 1.45, `Not legal advice${m.siblings ? ` · ${m.siblings}` : ''}`, { size: s.small, fill: C.muted, anchor: 'end' }));

  const left = L.edge;
  const top = L.edge * 0.9;
  const footerTop = H - L.footerH;
  // Draw the card and report how far down the page it reached, so the fitting
  // loop can tell whether anything ran into the footer.
  const draw = (shortN, gapN, chipOn, flagOn, gap, keep = false, shortLines = Infinity) => {
    const mark = parts.length;
    let end = top;
    if (shape === 'landscape') {
      // Header spans the page; below it the tiles sit left and the short version right.
      const headH = header(left + s.logo + 16, top, L.headWidth);
      const colX = left + L.textWidth / 2 + s.gap;
      const colW = L.textWidth / 2 - s.gap;
      const bodyTop = top + Math.max(headH, s.logo) + s.space;
      // One tile per row; shrink the row if a full-height column would reach the footer.
      const room = H - L.footerH - s.space - bodyTop;
      const rowH = Math.min(tileH, (room - (m.tiles.length - 1) * s.gap) / m.tiles.length);
      tiles(left, bodyTop, 1, rowH);
      let y = bodyTop;
      if (shortN) y += shortList(colX, y, colW, shortN, shortLines) + gap;
      if (gapN) y += gaps(colX, y, gapN) + gap;
      if (flagOn && m.incidentLine) y += flag(colX, y, colW);
      end = Math.max(end, y);
    } else {
      let y = top;
      y += header(left + s.logo + 16, y, L.headWidth) + gap;
      y += tiles(left, y) + gap;
      if (shortN) y += shortList(left, y, L.textWidth, shortN, shortLines) + gap;
      if (gapN) y += gaps(left, y, gapN) + gap;
      if (flagOn && m.incidentLine) y += flag(left, y) + gap;
      if (chipOn) y += chips(left, y, L.chipsHeading, !keep);
      end = y;
    }
    if (!keep) parts.length = mark;
    return end;
  };
  // The short version never disappears. When the card overflows, it loses one
  // bullet at a time (keeping at least one), then the compliance chips, the
  // incident line and the warnings give way in the order the fit chose. Only a
  // card that still overflows with a single bullet grows smaller, down to 1.0.
  const fit = layout(m, L);
  const maxShort = Math.max(1, fit.nShort);
  let shortN = maxShort;
  let gapN = fit.nGaps;
  let chipOn = true;
  let flagOn = Boolean(fit.withFlag);
  let gap = s.space;
  let end = draw(shortN, gapN, chipOn, flagOn, gap);
  while (end > footerTop && shortN > 1) { shortN -= 1; end = draw(shortN, gapN, chipOn, flagOn, gap); }
  if (end > footerTop && chipOn) { chipOn = false; end = draw(shortN, gapN, chipOn, flagOn, gap); }
  if (end > footerTop && flagOn) { flagOn = false; end = draw(shortN, gapN, chipOn, flagOn, gap); }
  if (end > footerTop && gapN > 0) { gapN = 0; end = draw(shortN, gapN, chipOn, flagOn, gap); }
  let cutLines = Infinity;
  if (end > footerTop) {
    // Shrink the spaces between blocks first.
    gap = Math.max(6, s.space - (end - footerTop) / 4);
    end = draw(shortN, gapN, chipOn, flagOn, gap);
  }
  if (end > footerTop) {
    // One bullet left with nothing else to drop: cut it to the lines that fit.
    const full = textLines(m.short[0], s.body, L.textWidth - s.body * 1.05).length;
    for (let k = full - 1; k >= 1; k -= 1) {
      cutLines = k;
      end = draw(shortN, gapN, chipOn, flagOn, gap, false, k);
      if (end <= footerTop) break;
    }
  }
  draw(shortN, gapN, chipOn, flagOn, gap, true, cutLines);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<title>${esc(`${m.name} ${m.surface} — ${m.ratingLabel} — The Fine Print`)}</title>
<style>${FONT_CSS}</style>
${parts.join('\n')}
</svg>`;
}

// ── Build helpers ────────────────────────────────────────────────────────────

export function logoFile(root, name) {
  const slug = logoMap()[name];
  if (!slug) return '';
  const file = path.join(root, 'assets', 'logos', `${slug}.png`);
  return fs.existsSync(file) ? file : '';
}

// The build copies the provider logo beside each card, and the card points at
// that same-origin file. An <img> inside a foreignObject taints the canvas in
// some browsers (Chrome 159 taints data URLs there), a same-origin file does not.
export function logoImagePath(id, shape) {
  return `/cards/${id}-${shape}-logo.png`;
}

// The print card loads its logo only when the build wrote one.
export function printLogoHref(root, name, id, shape) {
  return logoFile(root, name) ? logoImagePath(id, shape) : '';
}

export function renderLogoPng(root, name) {
  const file = logoFile(root, name);
  return file ? fs.readFileSync(file).toString('base64') : '';
}

export function cardPath(id, shape) {
  return `/cards/${id}-${shape}.svg`;
}

// The download uses the print SVG, so a missing print file falls back to the share card.
export function printCardPath(id, shape) {
  return `/cards/${id}-${shape}-print.svg`;
}

// A share card must parse as XML: one unescaped entity (&nbsp; and friends) in
// the foreignObject makes browsers drop the rest of the page.
const HTML_VOID = new Set(['br', 'img', 'input', 'meta', 'link', 'hr']);

export function assertWellFormed(svg) {
  const stack = [];
  const body = svg.replace(/<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
  const re = /<(\/?)([a-zA-Z][\w:-]*)((?:[^>"']|"[^"]*"|'[^']*')*?)(\/?)>|&([#\da-zA-Z]+);/g;
  let m;
  let last = 0;
  while ((m = re.exec(body))) {
    const text = body.slice(last, m.index);
    if (/&/.test(text)) throw new Error(`unescaped & before ${m[0].slice(0, 40)}`);
    if (text.includes('<') && !/^<!\[CDATA\[/.test(text)) throw new Error(`stray < before ${m[0].slice(0, 40)}`);
    last = re.lastIndex;
    if (m[5] && !/^(amp|lt|gt|quot|#\d+|#x[\da-f]+)$/i.test(m[5])) throw new Error(`unescaped &${m[5]};`);
    if (!m[2]) continue;
    if (m[1] === '/') {
      if (stack.pop() !== m[2]) throw new Error(`mismatched </${m[2]}>`);
    } else if (!m[4] && !HTML_VOID.has(m[2].toLowerCase())) {
      stack.push(m[2]);
    }
  }
  if (stack.length) throw new Error(`unclosed <${stack[stack.length - 1]}>`);
  if (/&/.test(body.slice(last))) throw new Error('unescaped & at the end');
  return svg;
}
