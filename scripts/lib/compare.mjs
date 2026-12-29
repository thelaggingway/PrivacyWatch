// Focused comparison page at /compare/chatgpt-vs-api. Built from the existing
// openai-chatgpt and openai-api dossiers so every claim and date stays tied to
// the tracked data; unknowns are called out rather than filled in.

import {
  SITE, STYLE, THEME_SCRIPT, THEME_JS, FONTS, header, RATING, GAP_SEVERITY,
  escapeHtml, formatDate, jsonLd,
} from './briefs.mjs';
import {
  socialMeta, OG_IMAGE_COMPARE_PATH, OG_IMAGE_COMPARE_ALT,
} from './social.mjs';

const attr = escapeHtml;

function slugify(value) {
  return String(value ?? '').toLowerCase().normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'plan';
}

function getDossier(dossiers, id) {
  if (dossiers instanceof Map) return dossiers.get(id);
  return dossiers?.[id];
}

function sourceDetails(dossier, url) {
  if (!url) return null;
  const tracked = (dossier.sources ?? []).find((s) => s.url === url);
  if (tracked) {
    return {
      title: tracked.title,
      url,
      retrieved: tracked.retrieved ?? null,
      effectiveDate: tracked.effectiveDate ?? null,
      tracked: true,
    };
  }
  let title = url;
  try {
    const parsed = new URL(url);
    title = `${parsed.hostname}${parsed.pathname === '/' ? '' : parsed.pathname}`;
  } catch { /* keep the raw URL */ }
  return { title, url, retrieved: null, effectiveDate: null, tracked: false };
}

function dateLine(source) {
  if (!source?.retrieved) return 'Retrieval date not recorded in dossier';
  const bits = [];
  if (source.effectiveDate) bits.push(`Effective ${formatDate(source.effectiveDate)}`);
  bits.push(`Retrieved ${formatDate(source.retrieved)}`);
  return bits.join(' · ');
}

function plansFor(dossier) {
  const used = new Set();
  return (dossier.matrix ?? []).map((m) => {
    const base = slugify(m.label);
    let id = base;
    let n = 2;
    while (used.has(id)) id = `${base}-${n++}`;
    used.add(id);
    const source = sourceDetails(dossier, m.sourceUrl);
    return {
      id,
      label: m.label,
      processor: m.processor ?? '',
      training: m.training,
      retention: m.retention,
      zdr: m.zdr ?? 'Not stated in dossier',
      hipaa: m.hipaa ?? 'Not stated in dossier',
      notes: m.notes ?? '',
      source,
      sourceDate: dateLine(source),
    };
  });
}

const isUnknown = (value) => /\bnot stated\b/i.test(String(value ?? ''));

function fieldHtml(label, key, value, wide = false) {
  const unknown = isUnknown(value) ? ' <span class="vs-unknown">Unknown</span>' : '';
  return `<div class="vs-field${wide ? ' vs-field-wide' : ''}">
          <dt>${escapeHtml(label)}</dt>
          <dd data-field="${attr(key)}">${escapeHtml(value)}${unknown}</dd>
        </div>`;
}

function planPanel(side, plan) {
  const surfaceClass = side.row.surfaceType === 'api' ? 'badge-api' : 'badge-consumer';
  const notes = plan.notes || 'No notes in dossier';
  return `<div class="vs-panel" id="panel-${side.key}" data-panel="${side.key}" aria-live="polite">
        <div class="vs-panel-head">
          <span class="badge ${surfaceClass}">${escapeHtml(side.row.name)} ${escapeHtml(side.row.surface)}</span>
          <span class="vs-panel-kicker">Selected ${escapeHtml(side.noun)}</span>
        </div>
        <h3 class="vs-plan-title" data-field="label">${escapeHtml(plan.label)}</h3>
        ${plan.processor ? `<p class="vs-processor">Processor: <span data-field="processor">${escapeHtml(plan.processor)}</span></p>` : ''}
        <dl class="vs-fields">
        ${fieldHtml('Training default', 'training', plan.training)}
        ${fieldHtml('Retention', 'retention', plan.retention)}
        ${fieldHtml('Zero data retention', 'zdr', plan.zdr)}
        ${fieldHtml('HIPAA / health data', 'hipaa', plan.hipaa)}
        ${fieldHtml('Notes & exceptions', 'notes', notes, true)}
        </dl>
        <div class="vs-source">
          <span class="vs-source-label">Source</span>
          <a class="source-link" data-field="source" href="${attr(plan.source?.url ?? '#')}" target="_blank" rel="noopener noreferrer">${escapeHtml(plan.source?.title ?? 'Not stated in dossier')} ↗</a>
          <span class="vs-source-date" data-field="sourceDate">${escapeHtml(plan.sourceDate)}</span>
        </div>
      </div>`;
}

function planSelect(side) {
  return `<div class="vs-control">
        <label class="vs-select-label" for="${side.key}Plan">${escapeHtml(side.selectLabel)}</label>
        <select class="vs-select" id="${side.key}Plan" data-plan-select="${side.key}">
          ${side.plans.map((plan, i) => `<option value="${attr(plan.id)}"${i === 0 ? ' selected' : ''}>${escapeHtml(plan.label)}</option>`).join('\n          ')}
        </select>
      </div>`;
}

function glanceCard(side) {
  const rating = RATING[side.row.rating] ?? { label: side.row.rating };
  const badge = `<span class="badge badge-${attr(side.row.rating)}">${escapeHtml(rating.label)}</span>`;
  const points = side.dossier.keyPoints?.length
    ? `<div class="vs-glance-points">
          <h3>The short version</h3>
          <ul>${side.dossier.keyPoints.map((p) => `<li>${escapeHtml(p)}</li>`).join('')}</ul>
        </div>`
    : '';
  return `<article class="vs-glance-card">
        <div class="vs-glance-head">
          <div>
            <div class="vs-glance-title">${escapeHtml(side.row.name)} ${escapeHtml(side.row.surface)} ${badge}</div>
            <div class="vs-glance-sub">${escapeHtml(side.row.categoryLabel)} · Dossier updated ${escapeHtml(formatDate(side.dossier.lastUpdated))}</div>
          </div>
        </div>
        ${points}
        <a class="source-link" href="/p/${attr(side.row.id)}">Read the full ${escapeHtml(side.row.name)} ${escapeHtml(side.row.surface)} dossier →</a>
      </article>`;
}

function gapSource(dossier, url, fallback) {
  if (!url) return '';
  const source = sourceDetails(dossier, url);
  const title = source?.title || fallback;
  return `<div class="vs-gap-source"><a class="source-link" href="${attr(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(title)} ↗</a><span class="vs-source-date">${escapeHtml(dateLine(source))}</span></div>`;
}

function gapCard(side, gap) {
  const sev = GAP_SEVERITY[gap.severity] ?? { label: gap.severity, cls: 'badge-unverified', cardCls: 'gap-term' };
  const links = [
    gapSource(side.dossier, gap.contractSource, 'Contract source'),
    gapSource(side.dossier, gap.docSource, 'Docs source'),
  ].filter(Boolean).join('');
  return `<li class="gap-card ${sev.cardCls}">
          <div class="gap-head">
            <span class="badge ${sev.cls}">${escapeHtml(sev.label)}</span>
            <span class="gap-topic">${escapeHtml(gap.topic)}</span>
          </div>
          <p>${escapeHtml(gap.summary)}</p>
          ${links ? `<div class="vs-gap-links">${links}</div>` : ''}
        </li>`;
}

function exceptionsColumn(side) {
  const gaps = side.dossier.contractGaps ?? [];
  return `<div class="vs-gap-col">
        <h3>${escapeHtml(side.label)}</h3>
        <ul class="gap-list">
          ${gaps.map((gap) => gapCard(side, gap)).join('\n          ')}
        </ul>
      </div>`;
}

function unknownItems() {
  return [
    ['ChatGPT', 'The consumer rows (Free, Go, Plus/Pro, Codex, Daybreak Blue) give a 30-day deletion window for deleted chats, but the dossiers do not state how long chats you do not delete are kept.'],
    ['ChatGPT', 'Business, Enterprise/Edu, Healthcare/Teachers and Work defer retention to admins, workspaces or members; the dossiers do not give a fixed period. Business HIPAA is “Not stated” and Work HIPAA is “Workspace-dependent”.'],
    ['ChatGPT', 'Temporary chat may keep a copy for up to 30 days for safety; the dossier does not state what triggers keeping it.'],
    ['OpenAI API', 'Standard API application-state retention varies by endpoint, with no single default in the dossier. Private Retention with PSP and Safety Retention say encrypted abuse logs are retained without giving a duration.'],
    ['Sources', 'The ChatGPT Work row cites the Work admin FAQ at learn.chatgpt.com, which is not in the dossier’s tracked-sources list, so no retrieval date is recorded for it.'],
  ];
}

function datedSourcesTable(sides) {
  const rows = sides.flatMap((side) => (side.dossier.sources ?? []).map((s) => ({ side: side.label, ...s })));
  const body = rows.map((s) => `<tr>
            <th scope="row"><a class="matrix-link" href="${attr(s.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(s.title)} ↗</a></th>
            <td>${escapeHtml(s.side)}</td>
            <td>${escapeHtml(s.role)}</td>
            <td class="col-nowrap">${escapeHtml(s.effectiveDate ? formatDate(s.effectiveDate) : '—')}</td>
            <td class="col-nowrap">${escapeHtml(formatDate(s.retrieved))}</td>
          </tr>`).join('\n          ');
  return `<div class="table-wrap">
        <table class="dossier-table">
          <thead>
            <tr>
              <th>Document</th>
              <th>Surface</th>
              <th>Role</th>
              <th>Effective</th>
              <th>Retrieved</th>
            </tr>
          </thead>
          <tbody>
          ${body}
          </tbody>
        </table>
      </div>`;
}

const COMPARE_STYLE = `<style>
    .vs-wrap { max-width: 980px; }
    .back { display: inline-block; font-family: var(--font-mono); font-size: 11px; text-transform: uppercase; letter-spacing: .08em; color: var(--text-muted); text-decoration: none; }
    .back:hover { color: var(--accent); }
    .vs-hero h1 { font-family: var(--font-display); font-size: 40px; font-weight: 800; line-height: 1.05; letter-spacing: -.03em; margin-top: 12px; }
    .vs-hero h1 .vs-versus { color: var(--accent); }
    .vs-lede { margin-top: 8px; font-size: 13.5px; color: var(--text-secondary); line-height: 1.6; max-width: 72ch; }
    .vs-meta { margin-top: 8px; font-size: 12px; color: var(--text-muted); display: flex; gap: 4px 12px; flex-wrap: wrap; }
    .vs-glance-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin: 18px 0 40px; }
    .vs-glance-card { padding: 14px 16px; background: var(--surface); border: 1px solid var(--border); border-radius: 10px; box-shadow: var(--shadow-sm); min-width: 0; }
    .vs-glance-title { font-size: 15px; font-weight: 700; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .vs-glance-sub { margin-top: 4px; font-size: 11.5px; color: var(--text-muted); }
    .vs-glance-points { margin-top: 12px; }
    .vs-glance-points h3 { font-size: 10.5px; font-weight: 700; text-transform: uppercase; letter-spacing: .5px; color: var(--accent); margin-bottom: 5px; }
    .vs-glance-points ul { padding-left: 18px; display: grid; gap: 3px; }
    .vs-glance-points li { font-size: 12.5px; line-height: 1.5; color: var(--text-primary); }
    .vs-glance-card > .source-link { display: inline-block; margin-top: 12px; }
    .vs-controls { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin-top: 12px; }
    .vs-control { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
    .vs-select-label { font-size: 10.5px; font-weight: 700; text-transform: uppercase; letter-spacing: .4px; color: var(--text-muted); }
    .vs-select { width: 100%; padding: 8px 10px; border: 1px solid var(--border); border-radius: var(--radius); background: var(--input-bg); color: var(--text-primary); font: inherit; font-size: 13px; }
    .vs-select:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
    .vs-panels { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin-top: 10px; }
    .vs-panel { padding: 14px 16px; background: var(--surface); border: 1px solid var(--border); border-radius: 10px; box-shadow: var(--shadow-sm); min-width: 0; }
    .vs-panel-head { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .vs-panel-kicker { font-size: 11px; color: var(--text-muted); }
    .vs-plan-title { margin-top: 8px; font-size: 16px; line-height: 1.3; font-weight: 700; }
    .vs-processor { margin-top: 2px; font-size: 12px; color: var(--text-muted); }
    .vs-fields { margin-top: 12px; display: grid; gap: 10px; }
    .vs-field dt { font-size: 10.5px; font-weight: 700; text-transform: uppercase; letter-spacing: .4px; color: var(--text-muted); margin-bottom: 2px; }
    .vs-field dd { font-size: 13px; color: var(--text-primary); line-height: 1.5; overflow-wrap: anywhere; }
    .vs-unknown { display: inline-block; margin-left: 4px; padding: 1px 6px; border-radius: 999px; font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: .3px; border: 1px solid currentColor; color: var(--unverified-text); vertical-align: middle; }
    .vs-source { margin-top: 12px; padding-top: 10px; border-top: 1px solid var(--border-light); display: flex; flex-wrap: wrap; gap: 4px 8px; align-items: baseline; font-size: 12px; }
    .vs-source-label { font-weight: 700; color: var(--text-muted); text-transform: uppercase; font-size: 10.5px; letter-spacing: .4px; }
    .vs-source-date { font-size: 11px; color: var(--text-muted); }
    .vs-note { margin-top: 10px; font-size: 11.5px; color: var(--text-muted); line-height: 1.5; }
    .vs-gap-columns { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin-top: 12px; }
    .vs-gap-col h3 { font-size: 12px; font-weight: 700; color: var(--text-secondary); margin-bottom: 8px; }
    .vs-gap-col .gap-list { gap: 8px; }
    .vs-gap-col .gap-card { padding: 11px 13px; }
    .vs-gap-links { display: flex; flex-direction: column; gap: 4px; margin-top: 6px; }
    .vs-gap-source { display: flex; flex-direction: column; gap: 1px; }
    .vs-gap-source .vs-source-date { font-size: 10.5px; }
    .vs-unknowns { margin-top: 12px; padding: 14px 16px; background: var(--notes-bg); border: 1px solid var(--notes-border); border-radius: var(--radius); color: var(--notes-text); }
    .vs-unknowns h2 { font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: .5px; margin-bottom: 8px; }
    .vs-unknowns ul { display: grid; gap: 6px; padding-left: 18px; font-size: 12.5px; line-height: 1.55; }
    @media (max-width: 700px) {
      .vs-glance-grid, .vs-controls, .vs-panels, .vs-gap-columns { grid-template-columns: 1fr; }
    }
    @media (max-width: 640px) {
      .vs-hero h1 { font-size: 30px; }
    }
    @media (max-width: 480px) {
      .header-inner { gap: 8px; padding-left: 12px; padding-right: 12px; }
      .logo { flex: none; }
      .logo-wordmark { font-size: 18px; white-space: nowrap; }
      .header-meta { gap: 6px; font-size: 11px; }
      .header-meta a { white-space: nowrap; }
    }
  </style>`;

const COMPARE_JS = `<script>
(function () {
  var data = window.__PRIVACY_WATCH_COMPARE__ || {};
  function setField(panel, key, value) {
    var el = panel.querySelector('[data-field="' + key + '"]');
    if (!el) return;
    el.textContent = value == null ? '' : String(value);
    if (/\\bnot stated\\b/i.test(el.textContent)) {
      var tag = document.createElement('span');
      tag.className = 'vs-unknown';
      tag.textContent = 'Unknown';
      el.appendChild(document.createTextNode(' '));
      el.appendChild(tag);
    }
  }
  function updateUrl() {
    try {
      var params = new URLSearchParams(window.location.search);
      var chatgpt = document.getElementById('chatgptPlan');
      var api = document.getElementById('apiPlan');
      if (chatgpt) params.set('chatgpt', chatgpt.value);
      if (api) params.set('api', api.value);
      history.replaceState(null, '', window.location.pathname + '?' + params.toString());
    } catch (_) { /* ignore */ }
  }
  function apply(side, syncUrl) {
    var select = document.getElementById(side + 'Plan');
    var panel = document.getElementById('panel-' + side);
    if (!select || !panel) return;
    var plan = data[side] && data[side][select.value];
    if (!plan) return;
    setField(panel, 'label', plan.label);
    setField(panel, 'processor', plan.processor || '');
    setField(panel, 'training', plan.training);
    setField(panel, 'retention', plan.retention);
    setField(panel, 'zdr', plan.zdr);
    setField(panel, 'hipaa', plan.hipaa);
    setField(panel, 'notes', plan.notes || 'No notes in dossier');
    var source = panel.querySelector('[data-field="source"]');
    if (source) {
      source.href = plan.source && plan.source.url ? plan.source.url : '#';
      source.textContent = (plan.source && plan.source.title ? plan.source.title : 'Not stated in dossier') + ' ↗';
    }
    setField(panel, 'sourceDate', plan.sourceDate);
    if (syncUrl) updateUrl();
  }
  try {
    var params = new URLSearchParams(window.location.search);
    ['chatgpt', 'api'].forEach(function (side) {
      var select = document.getElementById(side + 'Plan');
      var wanted = params.get(side);
      if (select && wanted && data[side] && data[side][wanted]) select.value = wanted;
    });
  } catch (_) { /* ignore */ }
  document.querySelectorAll('[data-plan-select]').forEach(function (select) {
    select.addEventListener('change', function () {
      apply(select.getAttribute('data-plan-select'), true);
    });
  });
  ['chatgpt', 'api'].forEach(function (side) { apply(side, false); });
})();
</script>`;

function head(site, title, description, canonical, card) {
  return `  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${attr(description)}" />
  <link rel="canonical" href="${attr(canonical)}" />
${socialMeta({
    title, description, canonical, site,
    imagePath: card?.imagePath || OG_IMAGE_COMPARE_PATH,
    imageAlt: card?.imageAlt || OG_IMAGE_COMPARE_ALT,
    type: 'website',
  })}
  <meta name="theme-color" content="#FBFAF7" />
  <link rel="describedby" href="/llms.txt" />
${FONTS}`;
}

export function renderCompare(providers, dossiers, meta = {}) {
  const rows = providers ?? [];
  const chatgptRow = rows.find((row) => row.id === 'openai-chatgpt');
  const apiRow = rows.find((row) => row.id === 'openai-api');
  const chatgptDossier = getDossier(dossiers, 'openai-chatgpt');
  const apiDossier = getDossier(dossiers, 'openai-api');
  if (!chatgptRow || !apiRow || !chatgptDossier || !apiDossier) {
    throw new Error('ChatGPT vs API comparison needs the openai-chatgpt and openai-api rows and dossiers');
  }
  const site = meta.site || SITE;
  const sides = [
    {
      key: 'chatgpt', label: 'ChatGPT', noun: 'ChatGPT plan',
      selectLabel: 'Choose a ChatGPT plan', row: chatgptRow, dossier: chatgptDossier,
    },
    {
      key: 'api', label: 'OpenAI API', noun: 'OpenAI API setting',
      selectLabel: 'Choose an OpenAI API setting or endpoint', row: apiRow, dossier: apiDossier,
    },
  ];
  for (const side of sides) side.plans = plansFor(side.dossier);

  const title = 'ChatGPT vs OpenAI API — PrivacyWatch';
  const description = 'Compare ChatGPT plans with OpenAI API settings on training defaults, retention and documented exceptions, using dated sources from PrivacyWatch dossiers.';
  const canonical = `${site}/compare/chatgpt-vs-api`;
  const payload = Object.fromEntries(sides.map((side) => [
    side.key,
    Object.fromEntries(side.plans.map((plan) => [plan.id, plan])),
  ]));
  const latestDate = [chatgptDossier.lastUpdated, apiDossier.lastUpdated].filter(Boolean).sort().pop();

  const unknowns = unknownItems();

  return `<!DOCTYPE html>
<html lang="en" data-theme="light">
<head>
${head(site, title, description, canonical, meta.ogCard)}
${THEME_SCRIPT}
${STYLE}
${COMPARE_STYLE}
</head>
<body>
${header('Compare')}

<main class="wrap vs-wrap">
  <a class="back" href="/compare">← Back to compare</a>

  <div class="vs-hero">
    <h1>ChatGPT <span class="vs-versus">vs</span> OpenAI API</h1>
    <p class="vs-lede">Which uses your chats to train models? Same company, different defaults. Switch a ChatGPT plan and an OpenAI API setting to compare training, retention and the exceptions documented in the PrivacyWatch dossiers.</p>
    <div class="vs-meta">
      <span>ChatGPT dossier updated ${escapeHtml(formatDate(chatgptDossier.lastUpdated))}</span>
      <span>OpenAI API dossier updated ${escapeHtml(formatDate(apiDossier.lastUpdated))}</span>
      <span>All facts and dates come from those dossiers</span>
    </div>
  </div>

  <div class="vs-glance-grid">
    ${sides.map((side) => glanceCard(side)).join('\n    ')}
  </div>

  <section class="brief-section" aria-labelledby="compare-plans">
    <h2 id="compare-plans">Compare a plan</h2>
    <p class="section-note">Pick one option on each side. Values are copied from the dossier tier matrices; “Unknown” marks wording the dossier leaves unstated.</p>
    <div class="vs-controls">
      ${sides.map((side) => planSelect(side)).join('\n      ')}
    </div>
    <div class="vs-panels">
      ${sides.map((side) => planPanel(side, side.plans[0])).join('\n      ')}
    </div>
    <p class="vs-note">Selections are saved in the page URL, so you can share a specific comparison. The full tier matrix and evidence quotes live on each <a class="source-link" href="/p/openai-chatgpt">ChatGPT</a> and <a class="source-link" href="/p/openai-api">OpenAI API</a> dossier.</p>
  </section>

  <section class="brief-section" aria-labelledby="exceptions">
    <h2 id="exceptions">Exceptions &amp; contract gaps</h2>
    <p class="section-note">Documented carve-outs, gaps and undefined terms for both surfaces, with the dated source for each.</p>
    <div class="vs-gap-columns">
      ${sides.map((side) => exceptionsColumn(side)).join('\n      ')}
    </div>
  </section>

  <section class="brief-section" aria-labelledby="unknowns">
    <h2 id="unknowns">What the dossiers do not state</h2>
    <div class="vs-unknowns">
      <ul>
        ${unknowns.map(([side, text]) => `<li><strong>${escapeHtml(side)}:</strong> ${escapeHtml(text)}</li>`).join('\n        ')}
      </ul>
    </div>
  </section>

  <section class="brief-section" aria-labelledby="sources">
    <h2 id="sources">Dated sources</h2>
    <p class="section-note">Tracked primary sources from both dossiers, with the date each was retrieved and any effective date recorded.</p>
    ${datedSourcesTable(sides)}
  </section>

  <div class="brief-meta">
    <div><strong>Last verified:</strong> ${escapeHtml(formatDate(latestDate))} (ChatGPT ${escapeHtml(formatDate(chatgptRow.sourceDate))} · API ${escapeHtml(formatDate(apiRow.sourceDate))})</div>
    <div class="links">
      <a class="source-link" href="/">Directory</a>
      <a class="source-link" href="/compare">Compare all providers</a>
      <a class="source-link" href="/p/openai-chatgpt">ChatGPT dossier</a>
      <a class="source-link" href="/p/openai-api">OpenAI API dossier</a>
    </div>
  </div>

  <p class="not-legal">Not legal advice. This comparison summarises the linked PrivacyWatch dossiers and their dated primary sources; policies change, so verify with the primary sources linked above.</p>
</main>

<footer>
  <div class="footer-inner">
    Maintained by <a href="https://wyrdwerk.com" target="_blank" rel="noopener">WyrdWerk</a> ·
    <a href="https://github.com/thelaggingway/PrivacyWatch" target="_blank" rel="noopener">GitHub</a> ·
    Not legal advice · Policies change — always verify with primary sources
  </div>
</footer>

${THEME_JS}
<script>window.__PRIVACY_WATCH_COMPARE__ = ${jsonLd(payload)};</script>
${COMPARE_JS}
</body>
</html>
`;
}
