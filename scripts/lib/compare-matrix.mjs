// Custom comparison sheet at /compare/custom. Uses only existing public data:
// /providers.json (full rows, evidence and rights groups) and the static per-provider
// dossier JSON already emitted to dist/api/v1/dossiers/{id}.json by the build.
// No new Functions, no new data sourcing.

import { SITE, RATING, STYLE, THEME_SCRIPT, THEME_JS, FONTS, GAP_SEVERITY, LIST_TYPE_LABEL, header, escapeHtml, jsonLd, RIGHTS_LABEL, RIGHTS_TAG_LABEL, rightsValueText, subprocessorNoticeInfo } from './briefs.mjs';
import { socialMeta, DEFAULT_DIRECTORY_CARD } from './social.mjs';
import { VOCAB } from './v2-fields.mjs';
import { logoMap } from './logos.mjs';
import { FONT_CSS } from './cards.mjs';
import { compareCardScriptHeader } from './compare-card.mjs';

export const MIN_COMPARE = 2;
export const MAX_COMPARE = 6;
export const DEFAULT_COMPARE_IDS = ['openai-chatgpt', 'anthropic-claude'];

export const COMPARE_VIEWS = {
  full: 'Full comparison',
  privacy: 'Privacy & ZDR',
  rights: 'Content & IP rights',
};

export const ALWAYS_SHOW_ROWS = ['keyPoints', 'complianceQuotes', 'rightsEvidence'];

export function parseCompareView(value) {
  const key = String(value ?? '');
  return Object.prototype.hasOwnProperty.call(COMPARE_VIEWS, key) ? key : 'full';
}

// Pure, self-contained row signature from underlying structured values so
// difference-only filtering never conflates "silent" with missing and treats tag
// arrays order-insensitively. Also serialized into the browser bundle verbatim.
export function rowSignature(key, r, d) {
  r = r || {};
  d = d || {};
  if (key.startsWith('rights:')) {
    const sub = key.slice(7);
    if (!r.rights || r.rights[sub] === undefined || r.rights[sub] === null) return '__missing__';
    const v = r.rights[sub];
    return Array.isArray(v) ? JSON.stringify([...v].sort()) : JSON.stringify(v);
  }
  if (key === 'trainingDefault') return String(r.training && r.training.default !== undefined ? r.training.default : '__missing__');
  if (key === 'trainingOptOut') return String(r.training && r.training.optOut !== undefined ? r.training.optOut : '__missing__');
  if (key === 'retention') return String(r.retention && r.retention.kind !== undefined ? r.retention.kind : '__missing__') + ':' + String(r.retention && r.retention.days != null ? r.retention.days : '');
  if (key === 'zdr') return String(r.zdr && r.zdr.status !== undefined ? r.zdr.status : '__missing__') + ':' + String(r.zdr && r.zdr.access !== undefined ? r.zdr.access : '');
  if (key === 'clientOnly') return String(Boolean(r.clientOnly));
  if (key === 'location') return (r.location && r.location.regions ? r.location.regions.slice().sort().join(',') : '') + '|' + String(r.location && r.location.label ? r.location.label : '');
  if (key === 'dpa' || key === 'soc2' || key === 'hipaaBaa') return String(r.compliance && r.compliance[key] !== undefined ? r.compliance[key] : '__missing__');
  const sp = d.subprocessors || {};
  if (key === 'subList') return String(sp.listType !== undefined ? sp.listType : '__missing__');
  if (key === 'subCount') return String(typeof sp.count === 'number' ? sp.count : '__missing__');
  if (key === 'subNotice') return subprocessorNoticeInfo(d.subprocessors).signature;
  return '__key:' + key;
}

// Splits keys into differing vs identical across selected rows (excluding alwaysShow keys).
export function summarizeRows(keys, rows, dossiers, alwaysShowKeys) {
  const always = Array.isArray(alwaysShowKeys) ? alwaysShowKeys : [];
  const differing = [];
  const identical = [];
  for (const key of keys || []) {
    if (always.includes(key)) continue;
    const sigs = (rows || []).map((r, i) => rowSignature(key, r, (dossiers || [])[i] || {}));
    const same = sigs.length > 0 && sigs.every((s) => s === sigs[0]);
    if (same) identical.push(key);
    else differing.push(key);
  }
  return { differing, identical, comparable: differing.length + identical.length };
}

// Accepts comma-separated string or string array; filters to known IDs when given,
// deduplicates preserving order and caps at `max`.
export function parseCompareIds(input, knownIds = null, max = MAX_COMPARE) {
  const limit = Number.isInteger(max) && max >= 1 ? max : MAX_COMPARE;
  const raw = Array.isArray(input) ? input : String(input ?? '').split(',');
  const known = knownIds == null ? null : (knownIds instanceof Set ? knownIds : new Set(knownIds));
  const out = [];
  for (const item of raw) {
    for (const part of String(item ?? '').split(',')) {
      const id = part.trim();
      if (!id || out.includes(id)) continue;
      if (known && !known.has(id)) continue;
      out.push(id);
      if (out.length >= limit) return out;
    }
  }
  return out;
}

// Plan slot list for ?plans= query param ('-' or empty = no plan row selected for that slot).
export function parsePlanSlots(input, slots) {
  const n = Math.max(0, Math.floor(Number(slots) || 0));
  const parts = String(input ?? '').split(',');
  return Array.from({ length: n }, (_, i) => {
    const raw = (parts[i] ?? '').trim();
    if (!raw || raw === '-' || !/^\d+$/.test(raw)) return null;
    return Number(raw);
  });
}

export function formatPlanSlots(slots) {
  return slots.map((v) => (Number.isInteger(v) && v >= 0 ? String(v) : '-')).join(',');
}

export function sourceDetails(dossier, url) {
  if (!url) return null;
  const tracked = (dossier?.sources ?? []).find((s) => s.url === url);
  if (tracked) {
    return { title: tracked.title, url, retrieved: tracked.retrieved ?? null, effectiveDate: tracked.effectiveDate ?? null, tracked: true };
  }
  let title = url;
  try {
    const parsed = new URL(url);
    title = `${parsed.hostname}${parsed.pathname === '/' ? '' : parsed.pathname}`;
  } catch { /* keep raw url */ }
  return { title, url, retrieved: null, effectiveDate: null, tracked: false };
}

export function formatDateText(value) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value ?? ''));
  if (!m) return String(value ?? '');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const name = months[Number(m[2]) - 1];
  return name ? `${name} ${Number(m[3])}, ${m[1]}` : m[0];
}

export function dateLineFor(source) {
  if (!source?.retrieved) return 'Retrieval date not recorded in dossier';
  const bits = [];
  if (source.effectiveDate) bits.push(`Effective ${formatDateText(source.effectiveDate)}`);
  bits.push(`Retrieved ${formatDateText(source.retrieved)}`);
  return bits.join(' · ');
}

export function evidenceForField(row, field) {
  return (row?.evidence ?? []).filter((e) => e.field === field);
}

function buildConfig() {
  const rightsText = {};
  for (const key of Object.keys(RIGHTS_LABEL)) {
    const vocab = VOCAB[`rights.${key}`];
    rightsText[key] = {};
    if (vocab) for (const v of vocab) rightsText[key][v] = rightsValueText(key, v);
  }
  return {
    minCompare: MIN_COMPARE,
    maxCompare: MAX_COMPARE,
    defaultIds: DEFAULT_COMPARE_IDS,
    rating: Object.fromEntries(Object.entries(RATING).map(([k, v]) => [k, v.label])),
    ratingCls: { clean: 'badge-clean', guarded: 'badge-guarded', caution: 'badge-caution', 'high-risk': 'badge-high-risk', unverified: 'badge-unverified' },
    trainingDefault: { off: 'Off by default', on: 'On by default', permitted: 'Allowed, default unstated', 'opt-in': 'Opt-in only', 'tier-dependent': 'Varies by tier', silent: 'Silent', conflicting: 'Conflicting' },
    trainingOptOut: { setting: 'Settings toggle', 'api-param': 'API parameter', email: 'By email', contract: 'Contract required', 'not-needed': 'Not needed', none: 'No opt-out', silent: 'Silent' },
    retentionKind: { none: 'Not kept', transient: 'In-flight only', fixed: 'Fixed period', 'until-deleted': 'Until deleted', indefinite: 'Indefinite', variable: 'Varies', silent: 'Silent' },
    zdrStatus: { full: 'Full', partial: 'Partial', none: 'None' },
    zdrAccess: { default: 'Default', 'self-serve': 'Self-serve', approval: 'Approval', enterprise: 'Enterprise', none: 'None', silent: 'Silent' },
    compliance: {
      dpa: { public: 'Public DPA', 'on-request': 'On request', enterprise: 'Enterprise', none: 'None', silent: 'Silent' },
      soc2: { type1: 'Type 1', type2: 'Type 2', none: 'None', silent: 'Silent' },
      hipaaBaa: { available: 'Available', enterprise: 'Enterprise', none: 'None', silent: 'Silent' },
    },
    rightsLabels: RIGHTS_LABEL,
    rightsText,
    rightsTagLabels: RIGHTS_TAG_LABEL,
    gapSeverity: GAP_SEVERITY,
    listTypeLabel: Object.fromEntries(Object.entries(LIST_TYPE_LABEL).map(([k, v]) => [k, v.label])),
    views: COMPARE_VIEWS,
    alwaysRows: ALWAYS_SHOW_ROWS,
    rowLabels: {
      keyPoints: 'Key points',
      trainingDefault: 'Training default',
      trainingOptOut: 'Opt-out method',
      retention: 'Data retention',
      zdr: 'Zero data retention',
      clientOnly: 'Client-only scope',
      location: 'Data location',
      dpa: 'Public DPA',
      soc2: 'SOC 2 report',
      hipaaBaa: 'HIPAA BAA',
      subList: 'Subprocessor list',
      subCount: 'Listed subprocessors',
      subNotice: 'Subprocessor notice',
      complianceQuotes: 'Compliance quotes',
      rightsEvidence: 'Rights summary & quotes',
    },
    logoSlugs: logoMap(),
    cardFontCss: FONT_CSS,
    cues: {},
  };
}

const CM_STYLE = `<style>
    .cm-wrap { max-width: 1280px; }
    .cm-back { display: inline-block; font-family: var(--font-mono); font-size: 11px; text-transform: uppercase; letter-spacing: .08em; color: var(--text-muted); text-decoration: none; margin-bottom: 8px; }
    .cm-back:hover { color: var(--accent); }
    .cm-hero h1 { font-family: var(--font-display); font-size: 38px; font-weight: 800; line-height: 1.08; letter-spacing: -.03em; margin-top: 8px; }
    .cm-lede { margin-top: 10px; font-size: 14px; color: var(--text-secondary); line-height: 1.6; max-width: 78ch; }
    .cm-lede a { color: var(--accent); }
    .cm-controls { margin-top: 20px; padding: 16px; background: var(--surface); border: 1px solid var(--border); border-radius: 10px; }
    .cm-pickers { display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 10px; }
    .cm-picker { min-width: 0; }
    .cm-picker label { display: block; font-size: 10.5px; font-weight: 700; text-transform: uppercase; letter-spacing: .04em; color: var(--text-muted); margin-bottom: 4px; }
    .cm-select { width: 100%; padding: 8px 9px; border: 1px solid var(--border); border-radius: var(--radius); background: var(--input-bg); color: var(--text-primary); font: inherit; font-size: 13px; scroll-margin-top: 84px; }
    .cm-select:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
    .cm-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; margin-top: 12px; }
    .cm-btn { display: inline-flex; align-items: center; gap: 6px; padding: 8px 12px; border: 1px solid var(--border); border-radius: var(--radius); background: var(--bg); color: var(--text-primary); font: inherit; font-size: 13px; font-weight: 600; cursor: pointer; text-decoration: none; scroll-margin-top: 84px; }
    .cm-btn:hover { border-color: var(--accent); color: var(--accent); }
    .cm-btn-primary { background: var(--text-primary); color: var(--bg); border-color: var(--text-primary); }
    .cm-btn-primary:hover { background: var(--accent); color: #fff; border-color: var(--accent); }
    .cm-btn[disabled] { opacity: .5; cursor: not-allowed; }
    .cm-presets { margin-top: 12px; font-size: 12.5px; color: var(--text-muted); display: flex; flex-wrap: wrap; gap: 6px 12px; align-items: center; }
    .cm-presets a { color: var(--accent); text-decoration: none; }
    .cm-presets a:hover { text-decoration: underline; }
    .cm-status { margin: 14px 0 6px; font-size: 13px; color: var(--text-secondary); }
    .cm-view-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 20px; scroll-margin-top: 96px; }
    .cm-view-tab { display: inline-flex; align-items: center; padding: 8px 13px; border: 1px solid var(--border); border-radius: var(--radius); background: var(--surface); color: var(--text-primary); font: inherit; font-size: 13px; font-weight: 600; cursor: pointer; scroll-margin-top: 84px; }
    .cm-view-tab[aria-pressed="true"] { background: var(--text-primary); color: var(--bg); border-color: var(--text-primary); }
    .cm-diff-bar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 18px; padding: 10px 14px; border: 1px solid var(--border); border-radius: 10px; background: var(--surface); margin-top: 10px; font-size: 12.5px; color: var(--text-primary); line-height: 1.5; scroll-margin-top: 96px; }
    .cm-diff-toggle { display: inline-flex; align-items: center; gap: 6px; font-weight: 600; cursor: pointer; white-space: nowrap; }
    .cm-diff-toggle input { width: 15px; height: 15px; margin: 0; accent-color: var(--accent); cursor: pointer; scroll-margin-top: 84px; }
    .cm-sec { margin-top: 28px; }
    .cm-sec > h2 { font-family: var(--font-display); font-size: 24px; font-weight: 700; letter-spacing: -.02em; margin-bottom: 6px; }
    .cm-table-wrap { overflow-x: auto; border: 1px solid var(--border); border-radius: 10px; background: var(--bg); margin-top: 12px; -webkit-overflow-scrolling: touch; scroll-margin-top: 112px; }
    .cm-table { border-collapse: separate; border-spacing: 0; width: 100%; table-layout: fixed; font-size: 13px; }
    .cm-label-col { width: 190px; }
    .cm-table th, .cm-table td { border-bottom: 1px solid var(--border); border-right: 1px solid var(--border); padding: 11px 12px; vertical-align: top; text-align: left; }
    .cm-table th:last-child, .cm-table td:last-child { border-right: 0; }
    .cm-table tbody tr:last-child > * { border-bottom: 0; }
    .cm-col-head { background: var(--surface); }
    .cm-provider-head { display: flex; align-items: center; gap: 9px; min-width: 0; }
    .cm-provider-head img { flex: none; border-radius: 6px; }
    .cm-provider-name { font-size: 15px; font-weight: 700; color: var(--text-primary); line-height: 1.25; }
    .cm-provider-surface { font-size: 11.5px; font-weight: 400; color: var(--text-muted); margin-top: 2px; }
    .cm-head-meta { margin-top: 8px; display: flex; flex-wrap: wrap; align-items: center; gap: 5px; }
    .cm-head-links { margin-top: 8px; font-size: 12px; }
    .cm-head-links a { color: var(--accent); text-decoration: none; }
    .cm-head-links a:hover { text-decoration: underline; }
    .cm-val { font-weight: 600; line-height: 1.45; overflow-wrap: anywhere; }
    .cm-val-warn { font-weight: 600; line-height: 1.45; overflow-wrap: anywhere; background: rgba(161, 98, 7, .09); border-left: 3px solid #A16207; padding: 6px 8px; border-radius: 0 6px 6px 0; }
    .cm-row-head { width: 190px; position: sticky; left: 0; z-index: 2; background: var(--bg); font-weight: 600; color: var(--text-primary); box-shadow: 1px 0 0 var(--border); }
    .cm-table .cm-pin-head td { padding: 6px 12px; background: var(--surface); border-bottom: 2px solid var(--rule-strong); vertical-align: middle; position: relative; z-index: 4; }
    .cm-table .cm-pin-head td.cm-pin-label { position: sticky; left: 0; z-index: 6; font-family: var(--font-mono); font-size: 10.5px; font-weight: 600; text-transform: uppercase; letter-spacing: .06em; color: var(--text-muted); box-shadow: 1px 0 0 var(--border); }
    .cm-pin-inner { display: flex; align-items: center; gap: 8px; min-width: 0; }
    .cm-pin-inner img { flex: none; width: 24px; height: 24px; border-radius: 5px; }
    .cm-pin-txt { min-width: 0; }
    .cm-pin-name { font-size: 13px; font-weight: 700; line-height: 1.2; color: var(--text-primary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .cm-pin-surf { font-size: 11.5px; font-weight: 400; line-height: 1.3; color: var(--text-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-top: 1px; }
    .cm-group-cell { background: var(--surface) !important; font-family: var(--font-mono); font-size: 11px; text-transform: uppercase; letter-spacing: .06em; color: var(--accent) !important; padding: 9px 12px !important; }
    .cm-sub { font-size: 12px; color: var(--text-secondary); margin-top: 5px; line-height: 1.45; overflow-wrap: anywhere; }
    .cm-muted { color: var(--text-muted); font-size: 12.5px; font-weight: 400; }
    .cm-tags { display: flex; flex-wrap: wrap; gap: 4px; }
    .cm-tag { display: inline-block; padding: 2px 7px; border-radius: 999px; font-size: 11px; font-weight: 600; border: 1px solid var(--border); background: var(--surface); color: var(--text-primary); }
    .cm-tag-hot { border-color: #A16207; color: #A16207; }
    .cm-more { margin-top: 8px; }
    .cm-more summary { font-size: 11.5px; color: var(--accent); cursor: pointer; font-weight: 600; list-style: none; }
    .cm-more summary::-webkit-details-marker { display: none; }
    .cm-more summary::before { content: '+ '; font-family: var(--font-mono); }
    .cm-more[open] summary::before { content: '− '; }
    .cm-detail-text { font-size: 12.5px; line-height: 1.55; color: var(--text-secondary); margin-top: 6px; }
    .cm-more blockquote { margin: 8px 0 4px; padding: 8px 10px; border-left: 3px solid var(--accent); background: var(--surface); font-size: 12.5px; line-height: 1.5; color: var(--text-primary); }
    .cm-ev-meta { font-size: 11px; color: var(--text-muted); margin-bottom: 8px; overflow-wrap: anywhere; }
    .cm-ev-meta a { color: var(--accent); text-decoration: none; }
    .cm-points { margin: 0; padding-left: 16px; display: grid; gap: 4px; font-size: 12.5px; line-height: 1.45; font-weight: 400; }
    .cm-plan-select { margin-top: 8px; font-size: 12px; padding: 5px 6px; }
    .cm-plan-scroll { overflow-x: auto; margin-top: 10px; }
    .cm-plan-grid { display: grid; gap: 12px; }
    .cm-plan-card { padding: 14px 16px; background: var(--surface); border: 1px solid var(--border); border-radius: 10px; min-width: 0; }
    .cm-plan-card h3 { font-size: 15px; margin-bottom: 4px; }
    .cm-plan-fields { display: grid; gap: 8px; margin-top: 10px; }
    .cm-plan-fields dt { font-size: 10.5px; font-weight: 700; text-transform: uppercase; letter-spacing: .04em; color: var(--text-muted); }
    .cm-plan-fields dd { font-size: 13px; line-height: 1.5; margin: 2px 0 0; overflow-wrap: anywhere; }
    .cm-gaps-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(270px, 1fr)); gap: 12px; margin-top: 10px; }
    .cm-gaps-col h3 { font-size: 13.5px; margin-bottom: 8px; }
    .cm-gaps-col .gap-card { padding: 11px 13px; }
    .cm-gaps-col .gap-card p { margin-top: 6px; font-size: 12.5px; line-height: 1.5; }
    .cm-gaps-col .gap-card blockquote { margin-top: 8px; font-size: 12px; }
    .cm-gaps-col .gap-list { display: grid; gap: 8px; list-style: none; padding: 0; margin: 0; }
    .cm-note { font-size: 12px; color: var(--text-muted); line-height: 1.5; margin-top: 8px; }
    .cm-actions .cm-card-menu { margin-left: 0; position: relative; }
    .cm-card-menu-list { min-width: 200px; }
    .cm-card-menu-list .card-menu-item > span:first-child { white-space: nowrap; }
    .cm-card-menu-list .card-menu-detail { white-space: nowrap; }
    .cm-card-status { font-size: 12px; color: var(--text-secondary); line-height: 1.4; max-width: 100%; overflow-wrap: anywhere; }
    .cm-fields-panel { margin-top: 14px; padding-top: 10px; border-top: 1px solid var(--border); font-size: 13px; }
    .cm-fields-summary { cursor: pointer; font-weight: 600; color: var(--text-primary); padding: 4px 0; }
    .cm-fields-summary span { font-weight: 400; color: var(--text-muted); margin-left: 4px; }
    .cm-fields-actions { margin: 8px 0 10px; display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
    .cm-fields-reset { padding: 5px 10px; font-size: 12px; }
    .cm-fields-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 5px 14px; min-width: 0; }
    .cm-field-item { display: flex; align-items: baseline; gap: 7px; min-width: 0; padding: 3px 0; font-size: 12.5px; color: var(--text-primary); cursor: pointer; }
    .cm-field-item input { flex: none; width: 14px; height: 14px; margin: 0; accent-color: var(--accent); cursor: pointer; }
    .cm-field-name { min-width: 0; overflow-wrap: anywhere; }
    .cm-field-meta { font-family: var(--font-mono); font-size: 10px; color: var(--text-muted); flex: none; }
    @media (max-width: 700px) {
      .cm-hero h1 { font-size: 29px; }
      .cm-label-col { width: 124px; }
      .cm-row-head { font-size: 12px; padding: 9px 10px; }
      .cm-controls { padding: 12px; }
    }
  </style>`;

// Self-contained browser entry point (no module closures; reads window.__CM_CONFIG__).
function customCompareClient() {
  var cfg = window.__CM_CONFIG__ || {};
  var state = {
    providers: [],
    byId: {},
    dossiers: {},
    dossierPromises: {},
    selected: [],
    planSlots: [],
    overflowNotice: false,
    view: 'full',
    diffOnly: false,
    cardFields: null,
    cardPanelKey: '',
    token: 0,
  };

  function esc(value) {
    if (value === undefined || value === null) return '';
    return String(value).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function attr(value) { return esc(value); }

  function formatDate(value) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ''));
    if (!m) return String(value || 'not recorded');
    var months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return (months[Number(m[2]) - 1] || m[2]) + ' ' + Number(m[3]) + ', ' + m[1];
  }

  function parseIdsParam(str) {
    var raw = String(str || '').split(',');
    var out = [];
    for (var i = 0; i < raw.length; i++) {
      var id = raw[i].trim();
      if (id && out.indexOf(id) === -1) out.push(id);
    }
    return out;
  }

  function parsePlanParam(str, n) {
    var parts = String(str || '').split(',');
    var out = [];
    for (var i = 0; i < n; i++) {
      var p = (parts[i] || '').trim();
      if (!p || p === '-' || !/^\d+$/.test(p)) out.push(null);
      else out.push(Number(p));
    }
    return out;
  }

  function formatPlanParam() {
    return state.planSlots.map(function (v) { return Number.isInteger(v) ? String(v) : '-'; }).join(',');
  }

  function syncUrl() {
    try {
      var params = new URLSearchParams(window.location.search);
      if (state.selected.length) params.set('ids', state.selected.join(','));
      else params.delete('ids');
      var anyPlan = state.planSlots.some(function (v) { return Number.isInteger(v); });
      if (anyPlan) params.set('plans', formatPlanParam());
      else params.delete('plans');
      if (state.view && state.view !== 'full') params.set('view', state.view);
      else params.delete('view');
      if (state.diffOnly) params.set('diff', '1');
      else params.delete('diff');
      var qs = params.toString();
      window.history.replaceState(null, '', window.location.pathname + (qs ? '?' + qs : ''));
    } catch (_) { /* ignore */ }
  }

  function sourceDetails(dossier, url) {
    if (!url) return null;
    var list = (dossier && dossier.sources) || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].url === url) {
        var s = list[i];
        return { title: s.title || url, url: url, retrieved: s.retrieved || null, effectiveDate: s.effectiveDate || null, tracked: true };
      }
    }
    return { title: url, url: url, retrieved: null, effectiveDate: null, tracked: false };
  }

  function dateLine(source) {
    if (!source || !source.retrieved) return 'Retrieval date not recorded in dossier';
    var bits = [];
    if (source.effectiveDate) bits.push('Effective ' + formatDate(source.effectiveDate));
    bits.push('Retrieved ' + formatDate(source.retrieved));
    return bits.join(' · ');
  }

  function badge(text, cls) {
    return '<span class="badge ' + (cls || 'badge-unverified') + '">' + esc(text) + '</span>';
  }

  function evidenceListHtml(row, field) {
    var all = (row && row.evidence) || [];
    var items = [];
    for (var i = 0; i < all.length; i++) if (all[i].field === field) items.push(all[i]);
    if (!items.length) return '<p class="cm-detail-text">No verbatim quotes recorded for this field.</p>';
    return items.map(function (e) {
      var meta = '<a href="' + attr(e.url) + '" target="_blank" rel="noopener noreferrer">Source ↗</a> · Retrieved ' + esc(formatDate(e.retrieved));
      if (e.quote) return '<blockquote>' + esc(e.quote) + '</blockquote><div class="cm-ev-meta">' + meta + '</div>';
      return '<p class="cm-detail-text">Source read; silent on this field (no verbatim excerpt needed).</p><div class="cm-ev-meta">' + meta + '</div>';
    }).join('');
  }

  function fieldDetailBlock(row, field) {
    var all = (row && row.evidence) || [];
    var count = 0;
    for (var i = 0; i < all.length; i++) if (all[i].field === field) count++;
    var detail = (row && row[field] && row[field].detail) ? '<p class="cm-detail-text">' + esc(row[field].detail) + '</p>' : '';
    return '<details class="cm-more"><summary>Detail &amp; quotes (' + count + ')</summary>' + detail + evidenceListHtml(row, field) + '</details>';
  }

  function rightsCellHtml(row, key) {
    if (!row.rights || row.rights[key] === undefined) return badge('Not researched', 'badge-unverified');
    var v = row.rights[key];
    if (v === 'silent') return badge('Silent', 'badge-unverified') + '<div class="cm-muted" style="margin-top:4px;">ToS silent</div>';
    if (Array.isArray(v)) {
      var hotTags = key === 'licenseModifiers';
      var tags = v.map(function (t) {
        var label = (cfg.rightsTagLabels && cfg.rightsTagLabels[t]) || t;
        var hot = hotTags && (t === 'perpetual' || t === 'irrevocable' || t === 'sublicensable');
        return '<span class="cm-tag' + (hot ? ' cm-tag-hot' : '') + '">' + esc(label) + '</span>';
      }).join('');
      return '<div class="cm-tags">' + tags + '</div>';
    }
    var txt = (cfg.rightsText && cfg.rightsText[key] && cfg.rightsText[key][v]) || v;
    var warn = v === 'any-purpose' || v === 'third-party-independent-use-or-training' || v === 'provider-claims' || v === 'broad-or-perpetual-aggregate-use' || v === 'non-confidential-designated' || v === 'prospective-only';
    return '<div class="' + (warn ? 'cm-val-warn' : 'cm-val') + '">' + esc(txt) + '</div>';
  }

  function fieldCellHtml(row, primary, secondary, fieldForEvidence, extraHtml) {
    var inner = primary;
    if (secondary) inner += '<div class="cm-sub">' + esc(secondary) + '</div>';
    if (extraHtml) inner += extraHtml;
    if (fieldForEvidence) inner += fieldDetailBlock(row, fieldForEvidence);
    return '<td>' + inner + '</td>';
  }

  function cueLineHtml(row, field) {
    var c = cfg.cues && cfg.cues[row.id];
    var text = c ? c[field] : '';
    return text ? '<div class="cm-muted" style="font-size:11px;margin-top:3px;">' + esc(text) + '</div>' : '';
  }

  function badgeTone(map, value) {
    var tones = {
      trainingDefault: { off: 'badge-clean', on: 'badge-high-risk', permitted: 'badge-caution', 'opt-in': 'badge-guarded', 'tier-dependent': 'badge-guarded', silent: 'badge-unverified', conflicting: 'badge-caution' },
      retentionKind: { none: 'badge-clean', transient: 'badge-clean', fixed: 'badge-guarded', 'until-deleted': 'badge-guarded', indefinite: 'badge-caution', variable: 'badge-unverified', silent: 'badge-unverified' },
      dpa: { public: 'badge-clean', 'on-request': 'badge-guarded', enterprise: 'badge-guarded', none: 'badge-caution', silent: 'badge-unverified' },
      soc2: { type1: 'badge-clean', type2: 'badge-clean', none: 'badge-caution', silent: 'badge-unverified' },
      hipaaBaa: { available: 'badge-clean', enterprise: 'badge-guarded', none: 'badge-caution', silent: 'badge-unverified' },
      zdrStatus: { full: 'badge-clean', partial: 'badge-guarded', none: 'badge-unverified' },
    };
    return (tones[map] && tones[map][value]) || 'badge-unverified';
  }

  function viewsForGroup(groupId) {
    if (groupId === 'summary') return 'full privacy rights';
    if (groupId === 'rights') return 'full rights';
    return 'full privacy';
  }

  function groupRow(label, cols, groupId) {
    return '<tr data-cm-group-banner="' + attr(groupId) + '" data-cm-views="' + viewsForGroup(groupId) + '"><th class="cm-group-cell" colspan="' + (cols + 1) + '">' + esc(label) + '</th></tr>';
  }

  function rowWrap(key, label, cellsHtml, groupId) {
    return '<tr data-cm-row-key="' + attr(key) + '" data-cm-group="' + attr(groupId) + '" data-cm-views="' + viewsForGroup(groupId) + '"><th scope="row" class="cm-row-head">' + esc(label) + '</th>' + cellsHtml + '</tr>';
  }

  function planOptionsHtml(dossier, selectedIdx) {
    var opts = ['<option value="">Profile summary (no plan row)</option>'];
    var matrix = (dossier && dossier.matrix) || [];
    for (var i = 0; i < matrix.length; i++) {
      opts.push('<option value="' + i + '"' + (selectedIdx === i ? ' selected' : '') + '>' + esc(matrix[i].label) + '</option>');
    }
    return opts.join('');
  }

  function renderMatrix(ids, dossiers) {
    var rows = ids.map(function (id) { return state.byId[id]; });
    var n = rows.length;
    var colgroup = '<colgroup><col class="cm-label-col">' + rows.map(function () { return '<col>'; }).join('') + '</colgroup>';

    var headCells = rows.map(function (r, i) {
      var slug = cfg.logoSlugs && cfg.logoSlugs[r.name];
      var logo = slug ? '<img src="/assets/logos/' + attr(slug) + '.png" alt="" width="34" height="34">' : '';
      var ratingLabel = (cfg.rating && cfg.rating[r.rating]) || r.rating;
      var ratingCls = (cfg.ratingCls && cfg.ratingCls[r.rating]) || 'badge-unverified';
      var flag = r.incident ? ' <span class="incident-flag">▲ Incident</span>' : '';
      return '<th class="cm-col-head"><div class="cm-provider-head">' + logo + '<div><div class="cm-provider-name">' + esc(r.name) + '</div><div class="cm-provider-surface">' + esc(r.surface) + '</div></div></div>' +
        '<div class="cm-head-meta">' + badge(ratingLabel, ratingCls) + flag + '<span class="cm-muted">' + esc(r.categoryLabel) + '</span></div>' +
        '<div class="cm-head-links"><a href="/p/' + attr(r.id) + '">Full brief →</a> · <a href="/api/v1/providers/' + attr(r.id) + '" target="_blank" rel="noopener noreferrer">JSON ↗</a></div>' +
        '<div class="cm-muted" style="margin-top:6px;">Verified ' + esc(formatDate(r.sourceDate)) + '</div>' +
        '<select class="cm-select cm-plan-select" data-cm-plan="' + i + '" aria-label="Optional plan or tier row for ' + attr(r.name + ' ' + r.surface) + '">' +
        planOptionsHtml(dossiers[i], state.planSlots[i]) +
        '</select></th>';
    }).join('');

    // Compact identity row pinned to viewport while scrolling long matrix. Sits inside
    // the same <table> so column widths and horizontal scrolling stay 1:1 with body cells.
    var pinCells = rows.map(function (r) {
      var slug = cfg.logoSlugs && cfg.logoSlugs[r.name];
      var logo = slug ? '<img src="/assets/logos/' + attr(slug) + '.png" alt="" width="24" height="24">' : '';
      return '<td class="cm-pin-cell" title="' + attr(r.name + ' — ' + r.surface) + '"><div class="cm-pin-inner">' + logo +
        '<div class="cm-pin-txt"><div class="cm-pin-name">' + esc(r.name) + '</div><div class="cm-pin-surf">' + esc(r.surface) + '</div></div></div></td>';
    }).join('');
    var pinRow = '<tr class="cm-pin-head" aria-hidden="true"><td class="cm-pin-cell cm-pin-label">Provider</td>' + pinCells + '</tr>';

    var html = '<section class="cm-sec" style="margin-top:16px;"><h2>Side-by-side matrix</h2>' +
      '<div class="cm-table-wrap"><table class="cm-table" style="min-width:' + (190 + n * 230) + 'px">' + colgroup +
      '<thead><tr class="cm-full-head"><th class="cm-row-head">Attribute</th>' + headCells + '</tr>' + pinRow + '</thead><tbody>';

    html += rowWrap('keyPoints', 'Key points', rows.map(function (r, i) {
      var d = dossiers[i];
      if (d && d.keyPoints && d.keyPoints.length) {
        return '<td><ul class="cm-points">' + d.keyPoints.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul></td>';
      }
      return '<td class="cm-muted">See full brief for summary.</td>';
    }).join(''), 'summary');

    html += groupRow('Privacy, training & retention', n, 'privacy');
    html += rowWrap('trainingDefault', 'Trains on your data?', rows.map(function (r) {
      var td = r.training ? r.training.default : 'silent';
      return fieldCellHtml(r, badge((cfg.trainingDefault && cfg.trainingDefault[td]) || td, badgeTone('trainingDefault', td)), r.training ? r.training.label : '', 'training', cueLineHtml(r, 'training'));
    }).join(''), 'privacy');

    html += rowWrap('trainingOptOut', 'How to opt out', rows.map(function (r) {
      var oo = r.training ? r.training.optOut : 'silent';
      return '<td>' + badge((cfg.trainingOptOut && cfg.trainingOptOut[oo]) || oo, oo === 'none' ? 'badge-caution' : oo === 'silent' ? 'badge-unverified' : 'badge-clean') + '</td>';
    }).join(''), 'privacy');

    html += rowWrap('retention', 'Data retention', rows.map(function (r) {
      var kind = r.retention ? r.retention.kind : 'silent';
      var main = (cfg.retentionKind && cfg.retentionKind[kind]) || kind;
      if (kind === 'fixed' && r.retention && r.retention.days) main = 'Fixed: ' + r.retention.days + ' days';
      return fieldCellHtml(r, badge(main, badgeTone('retentionKind', kind)), r.retention ? r.retention.label : '', 'retention', cueLineHtml(r, 'retention'));
    }).join(''), 'privacy');

    html += rowWrap('zdr', 'Zero data retention', rows.map(function (r) {
      var st = r.zdr ? r.zdr.status : 'none';
      var acc = r.zdr ? r.zdr.access : 'none';
      var main = (cfg.zdrStatus && cfg.zdrStatus[st]) || st;
      if (st !== 'none' && acc && acc !== 'none') main += ' · ' + ((cfg.zdrAccess && cfg.zdrAccess[acc]) || acc);
      return fieldCellHtml(r, badge(main, badgeTone('zdrStatus', st)), r.zdr ? r.zdr.label : '', 'zdr', cueLineHtml(r, 'zdr'));
    }).join(''), 'privacy');

    html += rowWrap('clientOnly', 'Client-only scope', rows.map(function (r) {
      return '<td>' + (r.clientOnly ? '<div style="font-weight:600;">Local / client only</div><div class="cm-sub">Rated assuming upstream model ZDR. Local history stays on your device.</div>' : '<span class="cm-muted">Hosted service row</span>') + '</td>';
    }).join(''), 'privacy');

    html += groupRow('Location, compliance & subprocessors', n, 'compliance');
    html += rowWrap('location', 'Data location', rows.map(function (r) {
      var chips = (r.location && r.location.regions && r.location.regions.length)
        ? '<div class="cm-tags" style="margin-top:6px;">' + r.location.regions.map(function (reg) { return '<span class="cm-tag">' + esc(reg) + '</span>'; }).join('') + '</div>' : '';
      var primary = '<div style="font-weight:600;">' + esc((r.location && r.location.flag ? r.location.flag + ' ' : '') + (r.location ? r.location.label : '')) + '</div>' + chips;
      return fieldCellHtml(r, primary, '', 'location', cueLineHtml(r, 'location'));
    }).join(''), 'compliance');

    ['dpa', 'soc2', 'hipaaBaa'].forEach(function (ck, idx) {
      var labels = ['Public DPA', 'SOC 2 report', 'HIPAA BAA'];
      html += rowWrap(ck, labels[idx], rows.map(function (r) {
        var val = r.compliance && r.compliance[ck];
        if (val === undefined || val === null) return '<td>' + badge('Not researched', 'badge-unverified') + '</td>';
        var txt = (cfg.compliance && cfg.compliance[ck] && cfg.compliance[ck][val]) || val;
        return '<td>' + badge(txt, badgeTone(ck, val)) + '</td>';
      }).join(''), 'compliance');
    });

    html += rowWrap('subList', 'Subprocessor list', rows.map(function (_r, i) {
      var sp = dossiers[i] && dossiers[i].subprocessors;
      if (!sp || !sp.listType) return '<td><span class="cm-muted">Not stated in dossier</span></td>';
      var label = (cfg.listTypeLabel && cfg.listTypeLabel[sp.listType]) || sp.listType;
      return '<td>' + badge(label, sp.listType === 'public' ? 'badge-clean' : sp.listType === 'on-request' ? 'badge-guarded' : 'badge-unverified') + '</td>';
    }).join(''), 'compliance');

    html += rowWrap('subCount', 'Listed subprocessors', rows.map(function (_r, i) {
      var sp = dossiers[i] && dossiers[i].subprocessors;
      return '<td>' + (sp && typeof sp.count === 'number' ? '<span class="cm-val">' + esc(sp.count) + '</span>' : '<span class="cm-muted">Not stated</span>') + '</td>';
    }).join(''), 'compliance');

    html += rowWrap('subNotice', 'Subprocessor notice', rows.map(function (r, i) {
      var info = subprocessorNoticeInfo(dossiers[i] && dossiers[i].subprocessors);
      var labelText = info.label || 'Not stated in summary';
      return '<td><div class="cm-val">' + esc(labelText) + '</div>' + (info.sub ? '<div class="cm-sub">' + esc(info.sub) + '</div>' : '') + '<div class="cm-head-links" style="margin-top:4px;"><a href="/p/' + attr(r.id) + '#subprocessors">Summary & sources ↗</a></div></td>';
    }).join(''), 'compliance');

    html += rowWrap('complianceQuotes', 'Compliance quotes', rows.map(function (r) {
      var count = (r.evidence || []).filter(function (e) { return e.field === 'compliance'; }).length;
      return '<td><details class="cm-more"><summary>Compliance quotes (' + count + ')</summary><p class="cm-detail-text">Covers DPA, SOC 2 and HIPAA BAA entries together (they share a compliance tag).</p>' + evidenceListHtml(r, 'compliance') + '</details></td>';
    }).join(''), 'compliance');

    html += groupRow('Content & IP rights (from Terms)', n, 'rights');
    var rKeys = Object.keys(cfg.rightsLabels || {});
    rKeys.forEach(function (key) {
      html += rowWrap('rights:' + key, cfg.rightsLabels[key], rows.map(function (r) {
        return '<td>' + rightsCellHtml(r, key) + '</td>';
      }).join(''), 'rights');
    });

    html += rowWrap('rightsEvidence', 'Rights summary & quotes', rows.map(function (r) {
      var all = r.evidence || [];
      var count = 0;
      for (var i = 0; i < all.length; i++) if (all[i].field === 'rights') count++;
      var txt = r.rights ? esc(r.rights.label) : 'ToS rights were not researched or not readable for this profile.';
      return '<td><div class="cm-muted" style="margin-bottom:4px;">' + txt + '</div><details class="cm-more"><summary>Verbatim rights quotes (' + count + ')</summary>' + (r.rights && r.rights.detail ? '<p class="cm-detail-text">' + esc(r.rights.detail) + '</p>' : '') + evidenceListHtml(r, 'rights') + '</details></td>';
    }).join(''), 'rights');

    html += '</tbody></table></div>';
    html += '<p class="cm-note">Pills summarise structured fields. <strong>Silent</strong> means the provider\'s reviewed ToS does not address that item; <strong>Not researched</strong> means we have not established ToS rights for that profile (or its ToS is not readable). Licence wording on training can differ from training practice. Open "Detail &amp; quotes" under a cell for verbatim evidence and retrieval dates.</p></section>';
    return html;
  }

  function renderPlansSection(ids, dossiers) {
    var anyPlan = state.planSlots.some(function (v) { return Number.isInteger(v); });
    if (!anyPlan) return '';
    var n = ids.length;
    var cards = ids.map(function (id, i) {
      var d = dossiers[i];
      var idx = state.planSlots[i];
      var m = d && d.matrix && Number.isInteger(idx) ? d.matrix[idx] : null;
      if (!m) {
        return '<div class="cm-plan-card"><h3>' + esc(state.byId[id].name) + '</h3><p class="cm-muted" style="margin-top:8px;">Profile summary shown in the main matrix above. Choose a plan or tier row in the column header to add a plan-level comparison here.</p></div>';
      }
      var src = sourceDetails(d, m.sourceUrl);
      var fields = [
        ['Training default', m.training],
        ['Retention', m.retention],
        ['Zero data retention', m.zdr],
        ['HIPAA / health data', m.hipaa],
        ['Notes & exceptions', m.notes || 'No notes in dossier'],
      ].map(function (pair) {
        return '<div><dt>' + esc(pair[0]) + '</dt><dd>' + esc(pair[1] || 'Not stated in dossier') + '</dd></div>';
      }).join('');
      return '<div class="cm-plan-card"><h3>' + esc(m.label) + '</h3>' +
        (m.processor ? '<div class="cm-muted">Processor: ' + esc(m.processor) + '</div>' : '') +
        '<dl class="cm-plan-fields">' + fields + '</dl>' +
        '<div class="cm-ev-meta" style="margin-top:10px;"><a href="' + attr(src ? src.url : '#') + '" target="_blank" rel="noopener noreferrer">' + esc(src ? src.title : 'Source') + ' ↗</a><br>' + esc(dateLine(src)) + '</div></div>';
    }).join('');
    return '<section class="cm-sec"><h2>Selected plan / tier comparison</h2>' +
      '<p class="section-note">Plan-level summaries copied from each dossier\'s tier matrix. These show source links and retrieval dates; verbatim evidence quotes are attached at profile level in the main matrix above.</p>' +
      '<div class="cm-plan-scroll"><div class="cm-plan-grid" style="grid-template-columns:repeat(' + n + ',minmax(0,1fr));min-width:' + (n * 250) + 'px">' + cards + '</div></div></section>';
  }

  function renderGapsSection(ids, dossiers) {
    var cols = ids.map(function (id, i) {
      var d = dossiers[i];
      var gaps = (d && d.contractGaps) || [];
      var body = gaps.length ? gaps.map(function (g) {
        var sev = (cfg.gapSeverity && cfg.gapSeverity[g.severity]) || { label: g.severity || 'Gap', cls: 'badge-unverified', cardCls: '' };
        var links = [];
        if (g.contractSource) {
          var cs = sourceDetails(d, g.contractSource);
          links.push('<a href="' + attr(cs.url) + '" target="_blank" rel="noopener noreferrer">Contract source ↗</a>' + (cs.retrieved ? ' <span class="cm-muted">(' + esc(formatDate(cs.retrieved)) + ')</span>' : ''));
        }
        if (g.docSource && g.docSource !== g.contractSource) {
          var ds = sourceDetails(d, g.docSource);
          links.push('<a href="' + attr(ds.url) + '" target="_blank" rel="noopener noreferrer">Docs source ↗</a>' + (ds.retrieved ? ' <span class="cm-muted">(' + esc(formatDate(ds.retrieved)) + ')</span>' : ''));
        }
        return '<li class="gap-card ' + attr(sev.cardCls || '') + '"><div class="gap-head"><span class="badge ' + attr(sev.cls) + '">' + esc(sev.label) + '</span><span class="gap-topic">' + esc(g.topic) + '</span></div><p>' + esc(g.summary) + '</p>' +
          (g.quote ? '<blockquote>' + esc(g.quote) + '</blockquote>' : '') +
          (links.length ? '<div style="margin-top:6px;font-size:12px;">' + links.join(' · ') + '</div>' : '') + '</li>';
      }).join('') : '<li class="cm-muted">No contract gaps listed in dossier.</li>';
      return '<div class="cm-gaps-col"><h3>' + esc(state.byId[id].name) + ' <span class="cm-muted">(' + esc(state.byId[id].surface) + ')</span></h3><ul class="gap-list">' + body + '</ul></div>';
    }).join('');
    return '<section class="cm-sec"><h2>Exceptions &amp; contract gaps</h2><p class="section-note">Documented carve-outs, gaps and conflicts from each deep dossier, with source links.</p><div class="cm-gaps-grid">' + cols + '</div></section>';
  }

  function renderSourcesSection(ids, dossiers) {
    var rowsHtml = '';
    for (var i = 0; i < ids.length; i++) {
      var d = dossiers[i];
      var sources = (d && d.sources) || [];
      for (var j = 0; j < sources.length; j++) {
        var s = sources[j];
        rowsHtml += '<tr><th scope="row"><a class="matrix-link" href="' + attr(s.url) + '" target="_blank" rel="noopener noreferrer">' + esc(s.title) + ' ↗</a></th><td>' + esc(state.byId[ids[i]].name + ' · ' + state.byId[ids[i]].surface) + '</td><td>' + esc(s.role) + '</td><td class="col-nowrap">' + esc(s.effectiveDate ? formatDate(s.effectiveDate) : '—') + '</td><td class="col-nowrap">' + esc(s.retrieved ? formatDate(s.retrieved) : '—') + '</td></tr>';
      }
    }
    return '<section class="cm-sec"><h2>Dated primary sources</h2><p class="section-note">Tracked primary sources from the selected dossiers, with retrieval and effective dates.</p><div class="table-wrap"><table class="dossier-table"><thead><tr><th>Document</th><th>Profile</th><th>Role</th><th>Effective</th><th>Retrieved</th></tr></thead><tbody>' + rowsHtml + '</tbody></table></div></section>';
  }

  function renderPickerBar() {
    var wrap = document.getElementById('cmPickers');
    // Group surfaces into <optgroup> by provider family in first-appearance order so
    // variants (OpenAI API vs ChatGPT, Grok API vs Grok.com) sit together in dropdowns.
    var groups = [];
    var groupIndex = Object.create(null);
    for (var gi = 0; gi < state.providers.length; gi++) {
      var gp = state.providers[gi];
      var gname = gp.name || 'Other';
      if (!groupIndex[gname]) { groupIndex[gname] = { name: gname, rows: [] }; groups.push(groupIndex[gname]); }
      groupIndex[gname].rows.push(gp);
    }
    var optsHtml = groups.map(function (g) {
      return '<optgroup label="' + attr(g.name) + '">' + g.rows.map(function (p) {
        return '<option value="' + attr(p.id) + '">' + esc(p.name + ' — ' + p.surface) + '</option>';
      }).join('') + '</optgroup>';
    }).join('');
    wrap.innerHTML = state.selected.map(function (id, i) {
      return '<div class="cm-picker"><label for="cmSelect-' + i + '">Profile ' + (i + 1) + '</label>' +
        '<select class="cm-select" id="cmSelect-' + i + '" data-cm-picker="' + i + '">' + optsHtml + '</select></div>';
    }).join('');
    var sels = wrap.querySelectorAll('[data-cm-picker]');
    for (var si = 0; si < sels.length; si++) sels[si].value = state.selected[si];
    document.getElementById('cmAddBtn').disabled = state.selected.length >= cfg.maxCompare;
    var cardToggle = document.getElementById('cmCardMenuToggle');
    if (cardToggle) cardToggle.disabled = state.selected.length < cfg.minCompare;
  }

  function currentDossiers() {
    return state.selected.map(function (id) { return state.dossiers[id] || null; });
  }

  function renderPlanHolder() {
    document.getElementById('cmPlanHolder').innerHTML = renderPlansSection(state.selected, currentDossiers());
    syncUrl();
  }

  function rowLabelText(key) {
    if (key.indexOf('rights:') === 0) return (cfg.rightsLabels && cfg.rightsLabels[key.slice(7)]) || key.slice(7);
    return (cfg.rowLabels && cfg.rowLabels[key]) || key;
  }

  // Pin the compact provider row to just below the sticky site header while scrolling
  // down the matrix, and release it before the last row bottom. .cm-table-wrap only
  // scrolls horizontally (overflow-x: auto traps native vertical sticky), so position
  // via transform from the untransformed full-header row bottom to avoid drift.
  function pinMatrixHead() {
    var holder = document.getElementById('cmMatrixHolder');
    var table = holder ? holder.querySelector('table.cm-table') : null;
    if (!table || !table.tHead) return;
    var pinRow = table.querySelector('tr.cm-pin-head');
    var fullRow = table.querySelector('tr.cm-full-head');
    if (!pinRow || !fullRow) return;
    var tableRect = table.getBoundingClientRect();
    if (!tableRect.height) return;

    var siteHeader = document.querySelector('.header');
    var stickyTop = siteHeader ? siteHeader.getBoundingClientRect().bottom : 0;
    var naturalTop = fullRow.getBoundingClientRect().bottom;
    var pinH = pinRow.getBoundingClientRect().height;
    var maxDy = Math.max(0, (tableRect.bottom - pinH) - naturalTop);
    var dy = Math.round(Math.max(0, Math.min(stickyTop - naturalTop, maxDy)) * 2) / 2;
    var nextVal = dy > 0 ? 'translateY(' + dy + 'px)' : '';

    var cells = pinRow.children;
    for (var i = 0; i < cells.length; i++) {
      if (cells[i].style.transform !== nextVal) cells[i].style.transform = nextVal;
    }
  }

  function applyMatrixVisibility() {
    var holder = document.getElementById('cmMatrixHolder');
    var diffBar = document.getElementById('cmDiffBar');
    if (!holder || !diffBar) return;
    renderCardFieldsPanel();

    var domRows = [].slice.call(holder.querySelectorAll('tr[data-cm-row-key]'));
    if (!domRows.length || !state.selected.length) {
      diffBar.style.display = 'none';
      return;
    }
    diffBar.style.display = '';

    var inView = function (el) {
      return String(el.getAttribute('data-cm-views') || 'full').split(' ').indexOf(state.view) !== -1;
    };
    var viewKeys = domRows.filter(inView).map(function (el) { return el.getAttribute('data-cm-row-key'); });
    var rows = state.selected.map(function (id) { return state.byId[id]; });
    var dossiers = currentDossiers();
    var sum = summarizeRows(viewKeys, rows, dossiers, cfg.alwaysRows || []);

    domRows.forEach(function (tr) {
      var key = tr.getAttribute('data-cm-row-key');
      var hideDiff = state.diffOnly && sum.identical.indexOf(key) !== -1 && (cfg.alwaysRows || []).indexOf(key) === -1;
      tr.style.display = (!inView(tr) || hideDiff) ? 'none' : '';
    });

    ['privacy', 'compliance', 'rights'].forEach(function (gid) {
      var banner = holder.querySelector('tr[data-cm-group-banner="' + gid + '"]');
      if (!banner) return;
      var children = [].slice.call(holder.querySelectorAll('tr[data-cm-group="' + gid + '"]'));
      var anyVisible = children.some(function (r) { return r.style.display !== 'none'; });
      banner.style.display = anyVisible ? '' : 'none';
    });

    var summaryEl = document.getElementById('cmDiffSummary');
    var msg = sum.comparable + ' comparable fields across ' + rows.length + ' profiles: ' + sum.differing.length + ' differ, ' + sum.identical.length + ' shared.';
    if (sum.comparable === 0) {
      msg = 'View summary rows for these ' + rows.length + ' profiles below.';
    } else if (sum.identical.length && state.diffOnly) {
      msg = 'Showing ' + sum.differing.length + ' differing field(s) out of ' + sum.comparable + ' (' + sum.identical.length + ' shared hidden).';
    } else if (sum.identical.length) {
      var labels = sum.identical.map(rowLabelText);
      msg += ' Shared: ' + labels.slice(0, 4).join(', ') + (labels.length > 4 ? ' and ' + (labels.length - 4) + ' more.' : '.');
    }
    summaryEl.textContent = msg;

    var box = document.getElementById('cmDiffOnly');
    if (box) box.checked = Boolean(state.diffOnly);
    document.querySelectorAll('#cmViewBar [data-cm-view]').forEach(function (btn) {
      btn.setAttribute('aria-pressed', btn.getAttribute('data-cm-view') === state.view ? 'true' : 'false');
    });
    syncUrl();
    pinMatrixHead();
  }

  function buildCardModel() {
    var ids = state.selected.filter(function (id) { return Boolean(state.byId[id]); });
    return compareCardModel({
      rows: ids.map(function (id) { return state.byId[id]; }),
      dossiers: ids.map(function (id) { return state.dossiers[id] || null; }),
      view: state.view,
      manualFields: state.cardFields,
      cfg: cfg,
    }, { summarizeRows: summarizeRows, noticeInfo: subprocessorNoticeInfo });
  }

  function renderCardFieldsPanel() {
    var grid = document.getElementById('cmFieldsGrid');
    var sumEl = document.getElementById('cmFieldsSummary');
    var autoBtn = document.getElementById('cmFieldsAutoBtn');
    if (!grid || !sumEl || !autoBtn) return;
    var ids = state.selected.filter(function (id) { return Boolean(state.byId[id]); });
    if (ids.length < cfg.minCompare) {
      grid.innerHTML = '';
      sumEl.textContent = 'select at least ' + cfg.minCompare + ' profiles first';
      autoBtn.disabled = true;
      state.cardPanelKey = '';
      return;
    }
    var model = buildCardModel();
    var rowObjs = ids.map(function (id) { return state.byId[id]; });
    var dObjs = ids.map(function (id) { return state.dossiers[id] || null; });
    var sumAll = summarizeRows(model.allViewKeys, rowObjs, dObjs, []);
    var sharedSet = sumAll.identical;
    var metaInfo = compareCardMeta();
    var panelKey = model.view + '|' + ids.join(',') + '|' + sharedSet.join(',');

    if (state.cardPanelKey !== panelKey) {
      grid.innerHTML = model.allViewKeys.map(function (k) {
        var isCore = metaInfo.core[model.view].indexOf(k) !== -1;
        var tag = isCore ? 'core' : (sharedSet.indexOf(k) !== -1 ? 'same' : '');
        return '<label class="cm-field-item"><input type="checkbox" data-cm-card-field="' + attr(k) + '"><span class="cm-field-name">' + esc(metaInfo.labels[k] || k) + '</span>' + (tag ? '<span class="cm-field-meta">' + tag + '</span>' : '') + '</label>';
      }).join('');
      state.cardPanelKey = panelKey;
    }
    var checkedKeys = Array.isArray(state.cardFields) ? state.cardFields : model.autoKeys;
    var inputs = grid.querySelectorAll('input[data-cm-card-field]');
    for (var i = 0; i < inputs.length; i++) {
      var k = inputs[i].getAttribute('data-cm-card-field');
      inputs[i].checked = checkedKeys.indexOf(k) !== -1;
    }
    if (Array.isArray(state.cardFields)) {
      sumEl.textContent = state.cardFields.length + (state.cardFields.length === 1 ? ' field selected' : ' fields selected') + ' (custom)';
      autoBtn.disabled = false;
    } else {
      sumEl.textContent = 'auto-highlighted for ' + model.viewLabel;
      autoBtn.disabled = true;
    }
  }

  function downloadCompareCard(shape) {
    var toggle = document.getElementById('cmCardMenuToggle');
    var statusEl = document.getElementById('cmCardStatus');
    if (shape !== 'landscape' && shape !== 'portrait' && shape !== 'a4') return;
    if (state.selected.length < cfg.minCompare) return;

    function dataUrl(blob) {
      return new Promise(function (resolve, reject) {
        var reader = new FileReader();
        reader.onload = function () { resolve(reader.result); };
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
    }
    function inlineFile(path) {
      return fetch(path, { credentials: 'same-origin' })
        .then(function (res) { if (!res.ok) throw new Error('HTTP ' + res.status); return res.blob(); })
        .then(dataUrl)
        .catch(function () { return path; });
    }
    function inlineAssets(svgText) {
      var re = /(\/cards\/[^"]+\.png|\/assets\/fonts\/[\w.-]+\.woff2)/g;
      var paths = (svgText.match(re) || []).filter(function (p, i, all) { return all.indexOf(p) === i; });
      if (!paths.length) return Promise.resolve(new Blob([svgText], { type: 'image/svg+xml' }));
      return Promise.all(paths.map(inlineFile)).then(function (urls) {
        paths.forEach(function (p, i) { svgText = svgText.split(p).join(urls[i]); });
        return new Blob([svgText], { type: 'image/svg+xml' });
      });
    }
    function save(blob, filename) {
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    }
    function toPng(img, svgBlob) {
      return new Promise(function (resolve, reject) {
        var canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth * 2;
        canvas.height = img.naturalHeight * 2;
        var ctx = canvas.getContext('2d');
        if (!ctx) { reject(new Error('no 2d context')); return; }
        ctx.fillStyle = '#FBFAF7';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        try { canvas.toBlob(function (blob) { blob ? resolve(blob) : reject(new Error('toBlob failed')); }, 'image/png'); }
        catch (err) { reject(err); }
      }).catch(function () { return svgBlob; });
    }

    var model = buildCardModel();
    var res = renderCompareCardSvg(model, shape);
    var slug = state.selected.join('-').replace(/[^a-z0-9-]/gi, '').slice(0, 48);
    var base = 'thefineprint-compare-' + slug + '-' + shape;
    var pxLabel = shape === 'landscape' ? '2400×1260' : shape === 'portrait' ? '2160×2700' : '1588×2246';
    toggle.setAttribute('aria-busy', 'true');
    if (statusEl) statusEl.textContent = 'Building card image…';

    inlineAssets(res.svg).then(function (svgBlob) {
      return dataUrl(svgBlob).then(function (url) { return { blob: svgBlob, url: url }; });
    }).then(function (pack) {
      var img = new Image();
      img.onload = function () {
        toPng(img, pack.blob).then(function (outBlob) {
          var isPng = outBlob.type === 'image/png';
          save(outBlob, base + (isPng ? '.png' : '.svg'));
          if (statusEl) {
            statusEl.textContent = 'Downloaded ' + (isPng ? 'PNG (' + pxLabel + ')' : 'SVG') + ' with ' + res.keptKeys.length + ' fields' + (res.omittedLabels.length ? ' (' + res.omittedLabels.length + ' more noted on card)' : '') + '.';
          }
          toggle.removeAttribute('aria-busy');
        });
      };
      img.onerror = function () {
        save(pack.blob, base + '.svg');
        if (statusEl) statusEl.textContent = 'Downloaded SVG card (browser PNG fallback).';
        toggle.removeAttribute('aria-busy');
      };
      img.src = pack.url;
    }).catch(function () {
      toggle.removeAttribute('aria-busy');
      if (statusEl) statusEl.textContent = 'Could not build card image. Try Copy share link instead.';
    });
  }

  function setStatusText() {
    var statusEl = document.getElementById('cmStatus');
    var msg = '';
    var valid = state.selected.filter(function (id) { return Boolean(state.byId[id]); });
    if (valid.length < cfg.minCompare) {
      msg = 'Select ' + (cfg.minCompare - valid.length) + ' more profile(s) to build the comparison sheet (' + cfg.minCompare + ' to ' + cfg.maxCompare + ' profiles side by side).';
    } else {
      var loadedCount = valid.filter(function (id) { return Boolean(state.dossiers[id]); }).length;
      msg = 'Comparing ' + valid.length + ' profiles side by side (' + loadedCount + ' deep dossiers loaded). The share link updates as you change selections.';
    }
    if (state.overflowNotice) msg = 'Showing first ' + cfg.maxCompare + ' profiles (up to ' + cfg.maxCompare + ' per sheet). ' + msg;
    statusEl.textContent = msg;
  }

  async function renderAll() {
    var myToken = ++state.token;
    renderPickerBar();
    var valid = state.selected.filter(function (id) { return Boolean(state.byId[id]); });
    if (valid.length < cfg.minCompare) {
      state.selected = valid;
      state.planSlots = state.selected.map(function () { return null; });
      document.getElementById('cmMatrixHolder').innerHTML = '';
      document.getElementById('cmPlanHolder').innerHTML = '';
      document.getElementById('cmGapsHolder').innerHTML = '';
      document.getElementById('cmSourcesHolder').innerHTML = '';
      document.getElementById('cmDiffBar').style.display = 'none';
      setStatusText();
      syncUrl();
      renderCardFieldsPanel();
      return;
    }

    document.getElementById('cmStatus').textContent = 'Loading dossier data…';
    await Promise.all(valid.map(function (id) { return loadDossier(id); }));
    if (myToken !== state.token) return;

    var dossiers = valid.map(function (id) { return state.dossiers[id] || null; });
    document.getElementById('cmMatrixHolder').innerHTML = renderMatrix(valid, dossiers);
    document.getElementById('cmGapsHolder').innerHTML = renderGapsSection(valid, dossiers);
    document.getElementById('cmSourcesHolder').innerHTML = renderSourcesSection(valid, dossiers);
    renderPlanHolder();
    applyMatrixVisibility();
    setStatusText();
  }

  function loadDossier(id) {
    if (state.dossiers[id]) return Promise.resolve(state.dossiers[id]);
    if (state.dossierPromises[id]) return state.dossierPromises[id];
    state.dossierPromises[id] = fetch('/api/v1/dossiers/' + encodeURIComponent(id) + '.json')
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (json) {
        state.dossiers[id] = json;
        return json;
      })
      .catch(function (err) {
        console.warn('Dossier load failed for', id, err);
        state.dossiers[id] = null;
        return null;
      });
    return state.dossierPromises[id];
  }

  function applyUrlToState(isInitial) {
    var params = new URLSearchParams(window.location.search);
    var v = params.get('view');
    state.view = v && cfg.views && cfg.views[v] ? v : 'full';
    state.diffOnly = params.get('diff') === '1';
    var idsParam = params.get('ids');
    state.overflowNotice = false;
    if (idsParam !== null) {
      var rawIds = parseIdsParam(idsParam);
      var valid = [];
      for (var i = 0; i < rawIds.length; i++) {
        if (state.byId[rawIds[i]] && valid.indexOf(rawIds[i]) === -1) valid.push(rawIds[i]);
      }
      state.overflowNotice = valid.length > cfg.maxCompare;
      state.selected = valid.slice(0, cfg.maxCompare);
      state.planSlots = parsePlanParam(params.get('plans') || '', state.selected.length);
    } else if (isInitial) {
      state.selected = cfg.defaultIds.filter(function (id) { return Boolean(state.byId[id]); });
      state.planSlots = state.selected.map(function () { return null; });
    }
  }

  function bindEvents() {
    document.getElementById('cmPickers').addEventListener('change', function (e) {
      var sel = e.target.closest('[data-cm-picker]');
      if (!sel) return;
      var slot = Number(sel.getAttribute('data-cm-picker'));
      var nextId = sel.value;
      var otherIdx = state.selected.indexOf(nextId);
      if (otherIdx !== -1 && otherIdx !== slot) {
        var tmp = state.selected[slot];
        state.selected[slot] = nextId;
        state.selected[otherIdx] = tmp;
        state.planSlots[slot] = null;
        state.planSlots[otherIdx] = null;
      } else {
        state.selected[slot] = nextId;
        state.planSlots[slot] = null;
      }
      state.overflowNotice = false;
      renderAll();
    });

    document.getElementById('cmMatrixHolder').addEventListener('change', function (e) {
      var planSel = e.target.closest('[data-cm-plan]');
      if (!planSel) return;
      var slot = Number(planSel.getAttribute('data-cm-plan'));
      state.planSlots[slot] = planSel.value === '' ? null : Number(planSel.value);
      renderPlanHolder();
    });

    document.getElementById('cmAddBtn').addEventListener('click', function () {
      if (state.selected.length >= cfg.maxCompare) return;
      var next = state.providers.find(function (p) { return state.selected.indexOf(p.id) === -1; });
      if (next) {
        state.selected.push(next.id);
        state.planSlots.push(null);
        state.overflowNotice = false;
        renderAll();
      }
    });

    document.getElementById('cmViewBar').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-cm-view]');
      if (!btn) return;
      var next = btn.getAttribute('data-cm-view');
      if (cfg.views && cfg.views[next]) state.view = next;
      applyMatrixVisibility();
    });

    document.getElementById('cmDiffOnly').addEventListener('change', function () {
      state.diffOnly = this.checked;
      applyMatrixVisibility();
    });

    document.getElementById('cmCopyBtn').addEventListener('click', function () {
      var btn = this;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(window.location.href).then(function () {
          btn.textContent = 'Copied link ✓';
          setTimeout(function () { btn.textContent = 'Copy share link'; }, 1600);
        }, function () {
          btn.textContent = 'Copy from address bar';
        });
      }
    });

    window.addEventListener('popstate', function () {
      applyUrlToState(false);
      renderAll();
    });

    window.addEventListener('scroll', pinMatrixHead, { passive: true });
    window.addEventListener('resize', pinMatrixHead);

    var cardToggle = document.getElementById('cmCardMenuToggle');
    var cardMenu = document.getElementById('cmCardMenu');
    var cardWrap = cardToggle && cardToggle.closest('.cm-card-menu');
    function setCardMenuOpen(open) {
      if (!cardToggle || !cardMenu) return;
      cardToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      cardMenu.hidden = !open;
    }
    if (cardToggle && cardMenu) {
      cardToggle.addEventListener('click', function (e) {
        e.stopPropagation();
        setCardMenuOpen(cardMenu.hidden);
      });
      cardMenu.addEventListener('click', function (e) {
        var item = e.target.closest('[data-cm-card-shape]');
        if (!item) return;
        setCardMenuOpen(false);
        cardToggle.focus();
        downloadCompareCard(item.getAttribute('data-cm-card-shape'));
      });
      document.addEventListener('click', function (e) {
        if (cardWrap && !cardWrap.contains(e.target)) setCardMenuOpen(false);
      });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && !cardMenu.hidden) { setCardMenuOpen(false); cardToggle.focus(); }
      });
    }

    var fieldsGrid = document.getElementById('cmFieldsGrid');
    if (fieldsGrid) {
      fieldsGrid.addEventListener('change', function (e) {
        var inp = e.target.closest('input[data-cm-card-field]');
        if (!inp) return;
        var checked = {};
        var onInputs = fieldsGrid.querySelectorAll('input[data-cm-card-field]:checked');
        for (var ci = 0; ci < onInputs.length; ci++) checked[onInputs[ci].getAttribute('data-cm-card-field')] = true;
        var model = buildCardModel();
        var ordered = model.allViewKeys.filter(function (k) { return checked[k]; });
        if (!ordered.length) { inp.checked = true; return; }
        state.cardFields = ordered;
        renderCardFieldsPanel();
      });
    }
    var autoBtn = document.getElementById('cmFieldsAutoBtn');
    if (autoBtn) {
      autoBtn.addEventListener('click', function () {
        state.cardFields = null;
        renderCardFieldsPanel();
      });
    }
  }

  async function start() {
    var statusEl = document.getElementById('cmStatus');
    try {
      var res = await fetch('/providers.json');
      if (!res.ok) throw new Error('HTTP ' + res.status);
      var json = await res.json();
      state.providers = (json && json.providers) || [];
      state.byId = {};
      for (var i = 0; i < state.providers.length; i++) state.byId[state.providers[i].id] = state.providers[i];
      applyUrlToState(true);
      bindEvents();
      await renderAll();
    } catch (err) {
      console.error('Comparison page failed to load data:', err);
      statusEl.innerHTML = 'Could not load provider data. <a href="/compare">Open the main comparison table →</a>';
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
}

export function renderCustomComparePage(meta = {}) {
  const site = meta.site || SITE;
  const card = meta.ogCard || DEFAULT_DIRECTORY_CARD;
  const title = 'Compare AI providers side by side — The Fine Print';
  const description = `Build a custom side-by-side comparison of ${MIN_COMPARE} to ${MAX_COMPARE} AI products or plan surfaces across training defaults, retention, zero data retention, content & IP licenses, compliance and contract gaps, backed by verbatim quotes and dated sources.`;
  const canonical = `${site}/compare/custom`;

  const cfg = buildConfig();
  cfg.cues = meta.evidenceCues || {};

  const viewButtons = Object.entries(COMPARE_VIEWS).map(([key, label]) => `<button type="button" class="cm-view-tab" data-cm-view="${escapeHtml(key)}" aria-pressed="${key === 'full' ? 'true' : 'false'}">${escapeHtml(label)}</button>`).join('\n        ');

  return `<!DOCTYPE html>
<html lang="en" data-theme="light">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}" />
  <link rel="canonical" href="${escapeHtml(canonical)}" />
${socialMeta({
    title, description, canonical, site,
    imagePath: card.imagePath,
    imageAlt: card.imageAlt,
    type: 'website',
  })}
  <meta name="theme-color" content="#FBFAF7" />
  <link rel="describedby" href="/llms.txt" />
${FONTS}
${THEME_SCRIPT}
${STYLE}
${CM_STYLE}
</head>
<body>
${header('Compare')}

<main class="wrap cm-wrap">
  <a class="cm-back" href="/compare">← Back to all providers</a>
  <div class="cm-hero">
    <h1>Compare profiles side by side</h1>
    <p class="cm-lede">Pick <strong>${MIN_COMPARE} to ${MAX_COMPARE} profiles</strong> — individual surfaces in our directory such as <code>openai-chatgpt</code> vs <code>openai-api</code>, <code>amp</code> vs <code>amp-enterprise</code>, or three rival APIs. Compare training, retention, ZDR, location, compliance and content &amp; IP license terms from our existing research, with verbatim quotes and retrieval dates. Or tick checkboxes on the <a href="/compare">comparison table</a> to send profiles here directly.</p>
  </div>

  <section class="cm-controls" aria-label="Comparison pickers">
    <div class="cm-pickers" id="cmPickers"></div>
    <div class="cm-actions">
      <button type="button" class="cm-btn" id="cmAddBtn">+ Add profile</button>
      <button type="button" class="cm-btn cm-btn-primary" id="cmCopyBtn">Copy share link</button>
      <div class="card-menu cm-card-menu">
        <button type="button" class="card-menu-toggle" id="cmCardMenuToggle" aria-haspopup="true" aria-expanded="false" aria-controls="cmCardMenu" aria-label="Download comparison image">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/></svg>
          Download image
        </button>
        <div class="card-menu-list cm-card-menu-list" id="cmCardMenu" role="menu" aria-label="Comparison card shape" hidden>
          <button type="button" class="card-menu-item" role="menuitem" data-cm-card-shape="landscape"><span>Landscape</span><span class="card-menu-detail">1200 × 630</span></button>
          <button type="button" class="card-menu-item" role="menuitem" data-cm-card-shape="portrait"><span>Portrait</span><span class="card-menu-detail">1080 × 1350</span></button>
          <button type="button" class="card-menu-item" role="menuitem" data-cm-card-shape="a4"><span>A4</span><span class="card-menu-detail">794 × 1123</span></button>
        </div>
      </div>
      <a class="cm-btn" href="/compare">Tick on comparison table →</a>
      <span id="cmCardStatus" class="cm-card-status" role="status" aria-live="polite"></span>
    </div>
    <div class="cm-presets">
      <span>Try a preset:</span>
      <a href="/compare/custom?ids=openai-chatgpt,openai-api">ChatGPT vs OpenAI API</a>
      <a href="/compare/custom?ids=xai-grok-consumer,xai-api">Grok app vs Grok API</a>
      <a href="/compare/custom?ids=openai-chatgpt,openai-api,xai-grok-consumer,xai-api">OpenAI + Grok: app vs API</a>
      <a href="/compare/custom?ids=openai-chatgpt,anthropic-claude">ChatGPT vs Claude (consumer)</a>
      <a href="/compare/custom?ids=openai-chatgpt,anthropic-claude,xai-grok-consumer">ChatGPT vs Claude vs Grok</a>
      <a href="/compare/custom?ids=openai-api,anthropic-api,google-vertex">OpenAI vs Anthropic vs Vertex APIs</a>
      <a href="/compare/custom?ids=amp,amp-enterprise">Amp Hobby/Teams vs Amp Enterprise</a>
      <span class="cm-muted">(up to ${MAX_COMPARE} per sheet)</span>
    </div>
    <details class="cm-fields-panel" id="cmFieldsPanel">
      <summary class="cm-fields-summary">Card image fields:<span id="cmFieldsSummary">auto-highlighted for this view</span></summary>
      <p class="cm-note">Choose rows for the downloaded image card. Cards keep scoped retention labels and a summary-only notice, and list any fields that do not fit under <em>Also on live sheet</em>. Ticking here never changes the live matrix rows.</p>
      <div class="cm-fields-actions">
        <button type="button" class="cm-btn cm-fields-reset" id="cmFieldsAutoBtn">Reset to auto-highlight</button>
      </div>
      <div class="cm-fields-grid" id="cmFieldsGrid"></div>
    </details>
  </section>

  <div class="cm-view-bar" id="cmViewBar" role="group" aria-label="Comparison matrix view">
        ${viewButtons}
  </div>

  <p class="cm-status" id="cmStatus" role="status" aria-live="polite">Loading provider data…</p>

  <div class="cm-diff-bar" id="cmDiffBar" style="display:none;">
    <span id="cmDiffSummary"></span>
    <label class="cm-diff-toggle" for="cmDiffOnly"><input type="checkbox" id="cmDiffOnly"> Show differences only</label>
  </div>

  <div id="cmResults">
    <div id="cmMatrixHolder"></div>
    <div id="cmPlanHolder"></div>
    <div id="cmGapsHolder"></div>
    <div id="cmSourcesHolder"></div>
  </div>

  <noscript>
    <div class="cm-sec"><p><strong>JavaScript is needed to build custom combinations.</strong> You can still compare rows on <a href="/compare">Compare all providers</a> or read individual <a href="/p/${DEFAULT_COMPARE_IDS[0]}">brief</a> pages.</p></div>
  </noscript>

  <p class="not-legal" style="margin-top:28px;">Not legal advice. This page summarises The Fine Print dataset and its linked deep dossiers. Policies change; always verify with the primary sources linked above.</p>
</main>

<footer>
  <div class="footer-inner">
    Maintained by <a href="https://wyrdwerk.com" target="_blank" rel="noopener">WyrdWerk</a> ·
    <a href="https://github.com/thelaggingway/PrivacyWatch" target="_blank" rel="noopener">GitHub</a> ·
    Not legal advice · Policies change — always verify with primary sources
  </div>
</footer>

${THEME_JS}
<script>window.__CM_CONFIG__ = ${jsonLd(cfg)};</script>
<script>
var subprocessorNoticeInfo = ${subprocessorNoticeInfo.toString()};
${compareCardScriptHeader()}
var rowSignature = ${rowSignature.toString()};
var summarizeRows = ${summarizeRows.toString()};
;(${customCompareClient.toString()})();
</script>
</body>
</html>
`;
}
