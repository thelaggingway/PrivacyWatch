// Per-provider brief pages. Pure functions: rows in, HTML strings out. No I/O.
//
// One static page per providers.json row, generated at build into dist/p/{id}.html
// and served at /p/{id}. The look matches compare.html (same CSS variables, Inter,
// localStorage/data-theme theme toggle).

import { EVIDENCE_FIELDS } from './v2-fields.mjs';
import { logoMap } from './logos.mjs';
import { socialMeta, DEFAULT_DIRECTORY_CARD } from './social.mjs';

export const SITE = 'https://privacywatch.wyrdwerk.com';

// Card shapes offered on each brief page; scripts/lib/cards.mjs renders them.
export const CARD_SHAPES = [
  { shape: 'portrait', label: 'Portrait', detail: '1080 × 1350' },
  { shape: 'landscape', label: 'Landscape', detail: '1200 × 630' },
  { shape: 'a4', label: 'A4', detail: '794 × 1123' },
];

// Same badge colours/labels as compare.html.
export const RATING = {
  clean: { emoji: '🟢', label: 'Clean' },
  guarded: { emoji: '🟡', label: 'Guarded' },
  caution: { emoji: '🟠', label: 'Caution' },
  'high-risk': { emoji: '🔴', label: 'High Risk' },
  unverified: { emoji: '⚫', label: 'Unverified' },
};

const COMPLIANCE_LABEL = { dpa: 'DPA', soc2: 'SOC 2', hipaaBaa: 'HIPAA BAA' };

const COMPLIANCE_VALUE = {
  dpa: { public: 'Published publicly', 'on-request': 'Available on request', enterprise: 'Enterprise plans', none: 'Not offered', silent: 'Not documented' },
  soc2: { type1: 'Type 1', type2: 'Type 2', none: 'None', silent: 'Not documented' },
  hipaaBaa: { available: 'Available', enterprise: 'Enterprise plans', none: 'None', silent: 'Not documented' },
};

const REGION_LABEL = {
  AE: 'the UAE', AU: 'Australia', BR: 'Brazil', CA: 'Canada', CN: 'China',
  DE: 'Germany', ES: 'Spain', EU: 'the EU/EEA', FI: 'Finland', FR: 'France',
  GB: 'the UK', GLOBAL: 'anywhere (global)', HK: 'Hong Kong', ID: 'Indonesia',
  IN: 'India', JP: 'Japan', KR: 'South Korea', MY: 'Malaysia', NL: 'the Netherlands',
  SG: 'Singapore', US: 'the US',
};

// ── Plain English ─────────────────────────────────────────────────────────────
// One entry per value in VOCAB (plus the location.regions cases). Each entry is a
// function of the row so retention can use its `days`. `null` means "nothing worth
// saying" (e.g. training is already off, so an opt-out clause is noise).
export const PLAIN = {
  'training.default': {
    off: () => 'Does not train on your data by default',
    on: () => 'Trains on your data by default',
    permitted: () => "Terms allow training on your data but don't say it happens by default",
    'opt-in': () => 'Only trains on your data if you opt in',
    'tier-dependent': () => 'Whether they train on your data depends on your plan tier',
    silent: () => "Documents don't say whether they train on your data",
    conflicting: () => 'Documents conflict on whether they train on your data',
  },
  'training.optOut': {
    setting: () => 'you can opt out in settings',
    'api-param': () => 'you can opt out with an API parameter',
    email: () => 'you can opt out by email',
    contract: () => 'opting out requires a contract',
    'not-needed': () => null,
    none: () => 'there is no opt-out',
    silent: () => "documents don't say how to opt out",
  },
  'retention.kind': {
    none: () => 'Does not keep your data',
    transient: () => 'Keeps your data only while your request is in flight',
    fixed: (row) => `Keeps your data for ${row.retention.days} days`,
    'until-deleted': () => 'Keeps your data until you delete it',
    indefinite: () => 'Keeps your data indefinitely',
    silent: () => "Documents don't say how long your data is kept",
  },
  'zdr.access': {
    default: () => 'Zero data retention: on by default',
    'self-serve': () => 'Zero data retention: switch it on yourself',
    approval: () => 'Zero data retention: requires their approval',
    enterprise: () => 'Zero data retention: enterprise plans only',
    none: () => 'No zero data retention option',
    silent: () => "Documents don't say whether zero data retention is available",
  },
  'compliance.dpa': {
    public: () => 'Data processing addendum published publicly',
    'on-request': () => 'Data processing addendum available on request',
    enterprise: () => 'Data processing addendum for enterprise plans',
    none: () => 'No data processing addendum offered',
    silent: () => "Documents don't say whether a data processing addendum is offered",
  },
  'compliance.soc2': {
    type1: () => 'SOC 2 Type 1 report',
    type2: () => 'SOC 2 Type 2 report',
    none: () => 'No SOC 2 report',
    silent: () => "Documents don't say whether they hold SOC 2",
  },
  'compliance.hipaaBaa': {
    available: () => 'HIPAA BAA available',
    enterprise: () => 'HIPAA BAA for enterprise plans',
    none: () => 'No HIPAA BAA',
    silent: () => "Documents don't say whether a HIPAA BAA is available",
  },
  'incidents.type': {
    breach: () => 'breach',
    regulatory: () => 'regulatory action',
    ban: () => 'government ban',
    allegation: () => 'allegation of misconduct',
  },
};

const TRAINED_DEFAULTS = new Set(['on', 'permitted', 'tier-dependent', 'conflicting']);

function say(entry, row) {
  if (typeof entry !== 'function') return null;
  return entry(row) || null;
}

export function formatMonth(value) {
  const m = /^(\d{4})-(\d{2})/.exec(String(value ?? ''));
  if (!m) return String(value ?? '');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const name = months[Number(m[2]) - 1];
  return name ? `${name} ${m[1]}` : m[0];
}

export function formatDate(value) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value ?? ''));
  if (!m) return String(value ?? '');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const name = months[Number(m[2]) - 1];
  return name ? `${name} ${Number(m[3])}, ${m[1]}` : m[0];
}

function regionPhrase(regions) {
  if (!Array.isArray(regions) || regions.length === 0) return 'Processing location not disclosed';
  const names = regions.map((r) => REGION_LABEL[r] ?? r);
  return `Processing location: ${names.join(', ')}`;
}

// Short sentences for the "At a glance" box, built from the structured fields.
export function plainEnglish(row) {
  const out = [];
  const training = row.training ?? {};

  const primary = say(PLAIN['training.default'][training.default], row);
  if (primary) {
    let sentence = primary;
    if (TRAINED_DEFAULTS.has(training.default)) {
      const clause = say(PLAIN['training.optOut'][training.optOut], row);
      if (clause) sentence += `; ${clause}`;
    }
    out.push(sentence);
  }

  const retention = say(PLAIN['retention.kind'][row.retention?.kind], row);
  if (retention) out.push(retention);

  const zdr = say(PLAIN['zdr.access'][row.zdr?.access], row);
  if (zdr) out.push(zdr);

  if (row.location && 'regions' in row.location) out.push(regionPhrase(row.location.regions));

  for (const key of ['dpa', 'soc2', 'hipaaBaa']) {
    const value = row.compliance?.[key];
    const sentence = say(PLAIN[`compliance.${key}`][value], row);
    if (sentence) out.push(sentence);
  }

  const incidents = (row.incidents ?? []).filter((inc) => PLAIN['incidents.type'][inc.type]);
  if (incidents.length > 2) {
    // Long histories collapse to one line; the Incidents section lists each one.
    const confirmed = incidents.filter((inc) => inc.confirmed).length;
    const parts = [];
    if (confirmed) parts.push(`${confirmed} confirmed incident${confirmed === 1 ? '' : 's'}`);
    if (incidents.length - confirmed) parts.push(`${incidents.length - confirmed} unconfirmed allegation${incidents.length - confirmed === 1 ? '' : 's'}`);
    const dates = incidents.map((inc) => inc.date).sort();
    out.push(`${parts.join(' and ')} (${formatMonth(dates[0])} – ${formatMonth(dates[dates.length - 1])}); see Incidents below`);
  } else {
    for (const inc of incidents) {
      const type = say(PLAIN['incidents.type'][inc.type], row);
      const status = inc.confirmed ? 'Confirmed' : inc.type === 'allegation' ? 'Unconfirmed' : 'Alleged';
      out.push(`${status} ${type} (${formatMonth(inc.date)})`);
    }
  }

  return out;
}

// ── HTML ──────────────────────────────────────────────────────────────────────

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function escapeHtml(value) {
  if (value == null) return '';
  return String(value).replace(/[&<>"']/g, (c) => ESCAPES[c]);
}

function attr(value) {
  return escapeHtml(value);
}

function ratingBadge(row) {
  const r = RATING[row.rating];
  const label = r ? `${r.emoji} ${r.label}` : escapeHtml(row.rating);
  const cls = RATING[row.rating] ? row.rating : 'unverified';
  const flag = row.incident
    ? ' <span class="incident-flag" title="Confirmed security incident or government action" aria-label="Confirmed security incident or government action">🚩</span>'
    : '';
  return `<span class="badge badge-${cls}">${label}</span>${flag}`;
}

function logoHtml(row) {
  const slug = logoMap()[row.name];
  if (!slug) return '';
  return `<img class="brief-logo" src="/assets/logos/${attr(slug)}.png" alt="${attr(row.name)} logo" width="44" height="44" onerror="this.style.display='none'">`;
}

function fieldSection(title, label, detail) {
  if (!label && !detail) return '';
  const labelHtml = label ? `<div class="field-label">${escapeHtml(label)}</div>` : '';
  const detailHtml = detail ? `<p class="field-detail">${escapeHtml(detail)}</p>` : '';
  return `<section class="brief-section">
      <h2>${escapeHtml(title)}</h2>
      ${labelHtml}
      ${detailHtml}
    </section>`;
}

function complianceSection(row) {
  const keys = Object.keys(COMPLIANCE_LABEL).filter((k) => row.compliance?.[k] !== undefined);
  if (!keys.length) return '';
  const items = keys.map((k) => {
    const value = row.compliance[k];
    const text = COMPLIANCE_VALUE[k]?.[value] ?? value;
    return `<li><span class="compliance-key">${escapeHtml(COMPLIANCE_LABEL[k])}</span> <span class="compliance-value">${escapeHtml(text)}</span></li>`;
  }).join('\n        ');
  return `<section class="brief-section">
      <h2>Compliance</h2>
      <ul class="compliance-list">
        ${items}
      </ul>
    </section>`;
}

function incidentsSection(row) {
  const incidents = row.incidents ?? [];
  const background = row.incidentDetail
    ? `<p class="incident-background">${escapeHtml(row.incidentDetail)}</p>`
    : '';
  if (!incidents.length) {
    return background ? `<section class="brief-section"><h2>Incidents</h2>${background}</section>` : '';
  }
  const items = incidents.map((inc) => {
    const type = PLAIN['incidents.type'][inc.type];
    const typeText = typeof type === 'function' ? type(row) : inc.type;
    const status = inc.confirmed ? 'Confirmed' : inc.type === 'allegation' ? 'Unconfirmed' : 'Alleged';
    return `<li class="incident-item">
        <div class="incident-head">
          <span class="incident-date">${escapeHtml(formatMonth(inc.date))}</span>
          <span class="badge ${inc.confirmed ? 'badge-high-risk' : 'badge-unverified'}">${escapeHtml(status)}</span>
          <span class="incident-type">${escapeHtml(typeText)}</span>
        </div>
        <p>${escapeHtml(inc.summary)}</p>
        <a class="source-link" href="${attr(inc.sourceUrl)}" target="_blank" rel="noopener noreferrer">Source ↗</a>
      </li>`;
  }).join('\n      ');
  return `<section class="brief-section">
      <h2>Incidents</h2>
      <ul class="incident-list">
      ${items}
      </ul>
      ${background}
    </section>`;
}

const EVIDENCE_TITLE = {
  training: 'Training',
  retention: 'Retention',
  zdr: 'Zero data retention',
  location: 'Location',
  compliance: 'Compliance',
  incidents: 'Incidents',
};

export const GAP_SEVERITY = {
  conflict: { label: 'Conflict', cls: 'badge-high-risk', cardCls: 'gap-conflict' },
  gap: { label: 'Contract gap', cls: 'badge-caution', cardCls: 'gap-gap' },
  'carve-out': { label: 'Carve-out', cls: 'badge-guarded', cardCls: 'gap-carve-out' },
  'undefined-term': { label: 'Undefined term', cls: 'badge-unverified', cardCls: 'gap-term' },
};

export const LIST_TYPE_LABEL = {
  public: { label: 'Public list', cls: 'badge-clean' },
  'on-request': { label: 'Available on request', cls: 'badge-guarded' },
  silent: { label: 'Not disclosed', cls: 'badge-unverified' },
};

const FETCH_METHOD_LABEL = {
  'native-md': 'Native .md',
  keenable: 'Keenable',
  firecrawl: 'Firecrawl',
  browser: 'Browser',
  html: 'HTML',
};

function siblingSwitcher(row, siblings) {
  if (!Array.isArray(siblings) || siblings.length < 2) return '';
  const pills = siblings.map((s) => {
    const r = RATING[s.rating];
    const ratingText = r ? `${r.emoji} ${r.label}` : s.rating;
    const typeLabel = s.surfaceType === 'api' ? 'Commercial / API' : 'Consumer';
    if (s.id === row.id) {
      return `<span class="sibling-pill sibling-active" aria-current="page"><strong>${escapeHtml(s.surface)}</strong> <span class="sibling-meta">${escapeHtml(typeLabel)} · ${escapeHtml(ratingText)}</span></span>`;
    }
    return `<a class="sibling-pill" href="/p/${attr(s.id)}"><strong>${escapeHtml(s.surface)}</strong> <span class="sibling-meta">${escapeHtml(typeLabel)} · ${escapeHtml(ratingText)}</span></a>`;
  }).join('\n      ');
  return `<nav class="sibling-bar" aria-label="Other surfaces from ${attr(row.name)}">
      <span class="sibling-label">Surfaces for ${escapeHtml(row.name)}:</span>
      <div class="sibling-pills">
      ${pills}
      </div>
    </nav>`;
}

function dossierNav(dossier) {
  if (!dossier) return '';
  const links = [];
  if (dossier.matrix?.length) links.push(['#matrix', 'Tier matrix']);
  if (dossier.contractGaps?.length) links.push(['#contract-gaps', 'Contract gaps']);
  if (dossier.subprocessors || dossier.relays?.length) links.push(['#subprocessors', 'Subprocessors']);
  if (dossier.changelog?.length) links.push(['#changelog', 'Policy changes']);
  if (dossier.corporate) links.push(['#corporate', 'Legal entity']);
  if (dossier.sources?.length) links.push(['#sources', 'Tracked sources']);
  links.push(['#evidence', 'Evidence']);
  const items = links.map(([href, label]) => `<a href="${href}">${escapeHtml(label)}</a>`).join('\n      ');
  return `<nav class="dossier-nav" aria-label="Dossier sections">
      ${items}
    </nav>`;
}

function dossierSummarySection(dossier) {
  if (!dossier?.summary) return '';
  return `<section class="dossier-summary" aria-label="Deep dossier overview">
      <div class="dossier-summary-head">
        <h2>Deep dossier overview</h2>
        <span class="dossier-updated">Updated ${escapeHtml(formatDate(dossier.lastUpdated))}</span>
      </div>
      <p>${escapeHtml(dossier.summary)}</p>
    </section>`;
}

// The dossier's keyPoints, shown above the overview; they are what the
// one-pager cards print as "The short version".
function shortVersionSection(dossier) {
  const points = (dossier?.keyPoints ?? []).filter((p) => typeof p === 'string' && p.trim());
  if (!points.length) return '';
  return `<section class="short-version" aria-label="The short version">
      <h2>The short version</h2>
      <ul>
        ${points.map((p) => `<li>${escapeHtml(p)}</li>`).join('\n        ')}
      </ul>
    </section>`;
}

function cardMenu(row) {
  const items = CARD_SHAPES.map(({ shape, label, detail }) =>
    `<button type="button" class="card-menu-item" role="menuitem" data-card-shape="${attr(shape)}"><span>${escapeHtml(label)}</span><span class="card-menu-detail">${escapeHtml(detail)}</span></button>`).join('\n        ');
  return `<div class="card-menu">
      <button type="button" class="card-menu-toggle" id="cardMenuToggle" aria-haspopup="true" aria-expanded="false" aria-controls="cardMenu" aria-label="Download image">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/></svg>
        Download image
      </button>
      <div class="card-menu-list" id="cardMenu" role="menu" aria-label="Card shape" hidden>
        ${items}
      </div>
    </div>`;
}

function matrixSection(dossier) {
  const rows = dossier?.matrix ?? [];
  if (!rows.length) return '';
  const hasProcessor = rows.some((r) => r.processor);
  const hasZdr = rows.some((r) => r.zdr);
  const hasHipaa = rows.some((r) => r.hipaa);
  const bodyRows = rows.map((r) => {
    const labelCell = r.sourceUrl
      ? `<a class="matrix-link" href="${attr(r.sourceUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(r.label)} ↗</a>`
      : escapeHtml(r.label);
    const notesHtml = r.notes ? `<div class="matrix-note">${escapeHtml(r.notes)}</div>` : '';
    return `<tr>
            <th scope="row">${labelCell}${notesHtml}</th>
            ${hasProcessor ? `<td>${escapeHtml(r.processor ?? '—')}</td>` : ''}
            <td>${escapeHtml(r.training)}</td>
            <td>${escapeHtml(r.retention)}</td>
            ${hasZdr ? `<td>${escapeHtml(r.zdr ?? '—')}</td>` : ''}
            ${hasHipaa ? `<td>${escapeHtml(r.hipaa ?? '—')}</td>` : ''}
          </tr>`;
  }).join('\n          ');
  return `<section class="brief-section" id="matrix">
      <h2>Tier, surface &amp; setting matrix</h2>
      <div class="table-wrap">
        <table class="dossier-table">
          <thead>
            <tr>
              <th>Surface / state</th>
              ${hasProcessor ? '<th>Processor</th>' : ''}
              <th>Training</th>
              <th>Retention</th>
              ${hasZdr ? '<th>ZDR</th>' : ''}
              ${hasHipaa ? '<th>HIPAA</th>' : ''}
            </tr>
          </thead>
          <tbody>
          ${bodyRows}
          </tbody>
        </table>
      </div>
    </section>`;
}

function contractGapsSection(dossier) {
  const gaps = dossier?.contractGaps ?? [];
  if (!gaps.length) return '';
  const items = gaps.map((g) => {
    const sev = GAP_SEVERITY[g.severity] ?? { label: g.severity, cls: 'badge-unverified', cardCls: 'gap-term' };
    const quote = g.quote ? `<blockquote>${escapeHtml(g.quote)}</blockquote>` : '';
    const links = [];
    if (g.contractSource) links.push(`<a class="source-link" href="${attr(g.contractSource)}" target="_blank" rel="noopener noreferrer">Contract source ↗</a>`);
    if (g.docSource) links.push(`<a class="source-link" href="${attr(g.docSource)}" target="_blank" rel="noopener noreferrer">Docs source ↗</a>`);
    const linksHtml = links.length ? `<div class="gap-links">${links.join(' · ')}</div>` : '';
    return `<li class="gap-card ${sev.cardCls}">
        <div class="gap-head">
          <span class="badge ${sev.cls}">${escapeHtml(sev.label)}</span>
          <span class="gap-topic">${escapeHtml(g.topic)}</span>
        </div>
        <p>${escapeHtml(g.summary)}</p>
        ${quote}
        ${linksHtml}
      </li>`;
  }).join('\n      ');
  return `<section class="brief-section" id="contract-gaps">
      <h2>Contract vs. documentation gaps &amp; conflicts</h2>
      <ul class="gap-list">
      ${items}
      </ul>
    </section>`;
}

function subprocessorsSection(dossier) {
  const sp = dossier?.subprocessors;
  const relays = dossier?.relays ?? [];
  if (!sp && !relays.length) return '';

  let spHtml = '';
  if (sp) {
    const badge = LIST_TYPE_LABEL[sp.listType] ?? { label: sp.listType, cls: 'badge-unverified' };
    const metaParts = [];
    if (sp.count != null) metaParts.push(`${sp.count} listed`);
    if (sp.noticeDays != null) metaParts.push(`${sp.noticeDays}-day notice`);
    const metaText = metaParts.length ? `<span class="sp-meta">${escapeHtml(metaParts.join(' · '))}</span>` : '';
    const urlLink = sp.url
      ? ` <a class="source-link" href="${attr(sp.url)}" target="_blank" rel="noopener noreferrer">Official list ↗</a>`
      : '';
    const chips = sp.namedVendors?.length
      ? `<div class="vendor-chips">${sp.namedVendors.map((v) => `<span class="vendor-chip">${escapeHtml(v)}</span>`).join('')}</div>`
      : '';
    spHtml = `<div class="sp-head">
        <span class="badge ${badge.cls}">${escapeHtml(badge.label)}</span>
        ${metaText}${urlLink}
      </div>
      <p class="field-detail">${escapeHtml(sp.summary)}</p>
      ${chips}`;
  }

  let relaysHtml = '';
  if (relays.length) {
    const rows = relays.map((r) => {
      const modelCell = r.sourceUrl
        ? `<a class="matrix-link" href="${attr(r.sourceUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(r.model)} ↗</a>`
        : escapeHtml(r.model);
      return `<tr>
            <th scope="row">${modelCell}</th>
            <td>${escapeHtml(r.mode ?? '—')}</td>
            <td>${escapeHtml(r.operator)}</td>
            <td>${escapeHtml(r.jurisdiction)}</td>
            <td>${escapeHtml(r.notes ?? '—')}</td>
          </tr>`;
    }).join('\n          ');
    relaysHtml = `<h3>Third-party model relays</h3>
      <div class="table-wrap">
        <table class="dossier-table">
          <thead>
            <tr>
              <th>Model</th>
              <th>Mode</th>
              <th>Operator</th>
              <th>Jurisdiction</th>
              <th>Notes</th>
            </tr>
          </thead>
          <tbody>
          ${rows}
          </tbody>
        </table>
      </div>`;
  }

  const heading = relays.length ? 'Subprocessors &amp; model relays' : 'Subprocessors';
  return `<section class="brief-section" id="subprocessors">
      <h2>${heading}</h2>
      ${spHtml}
      ${relaysHtml}
    </section>`;
}

function changelogSection(dossier) {
  const entries = dossier?.changelog ?? [];
  if (!entries.length) return '';
  const items = entries.map((c) => {
    const compared = c.comparedTo ? `<span class="change-compared">vs. ${escapeHtml(formatDate(c.comparedTo))}</span>` : '';
    const quotes = (c.quotes ?? []).map((q) => {
      const lbl = q.label ? `<div class="quote-label">${escapeHtml(q.label)}</div>` : '';
      return `<div class="change-quote">${lbl}<blockquote>${escapeHtml(q.text)}</blockquote></div>`;
    }).join('\n        ');
    return `<li class="change-item">
        <div class="change-head">
          <span class="change-date">${escapeHtml(formatDate(c.date))}</span>
          ${compared}
        </div>
        <div class="change-title">${escapeHtml(c.title)}</div>
        <p class="field-detail">${escapeHtml(c.summary)}</p>
        ${quotes}
        <div class="evidence-meta"><a class="source-link" href="${attr(c.sourceUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(c.sourceUrl)} ↗</a></div>
      </li>`;
  }).join('\n      ');
  return `<section class="brief-section" id="changelog">
      <h2>Policy change history</h2>
      <ul class="change-list">
      ${items}
      </ul>
    </section>`;
}

function corporateSection(dossier) {
  const corp = dossier?.corporate;
  if (!corp) return '';
  const pairs = [
    ['Legal entity', corp.entity],
    ['Jurisdiction', corp.jurisdiction],
    ['Address', corp.address],
    ['Parent / related entity', corp.parentEntity],
    ['Governing law', corp.governingLaw],
    ['Dispute resolution', corp.disputeResolution],
    ['EU / UK representative', corp.euUkRep],
    ['Privacy contact', corp.privacyContact],
  ].filter(([, v]) => v);
  const items = pairs.map(([k, v]) => `<div class="kv-item">
        <dt>${escapeHtml(k)}</dt>
        <dd>${escapeHtml(v)}</dd>
      </div>`).join('\n      ');
  return `<section class="brief-section" id="corporate">
      <h2>Corporate &amp; legal entity</h2>
      <dl class="kv-grid">
      ${items}
      </dl>
    </section>`;
}

function trackedSourcesSection(dossier) {
  const sources = dossier?.sources ?? [];
  if (!sources.length) return '';
  const rows = sources.map((s) => {
    const method = FETCH_METHOD_LABEL[s.fetchMethod] ?? s.fetchMethod;
    const statusBadge = s.status === 'dead'
      ? ' <span class="badge badge-caution">Dead URL</span>'
      : s.status === 'embedded'
        ? ' <span class="badge badge-unverified">Embedded</span>'
        : '';
    const notesHtml = s.notes ? `<div class="matrix-note">${escapeHtml(s.notes)}</div>` : '';
    return `<tr>
            <th scope="row"><a class="matrix-link" href="${attr(s.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(s.title)} ↗</a>${statusBadge}${notesHtml}</th>
            <td>${escapeHtml(s.role)}</td>
            <td class="col-nowrap">${escapeHtml(s.effectiveDate ? formatDate(s.effectiveDate) : '—')}</td>
            <td class="col-nowrap">${escapeHtml(formatDate(s.retrieved))}</td>
            <td><span class="method-pill">${escapeHtml(method)}</span></td>
          </tr>`;
  }).join('\n          ');
  return `<section class="brief-section" id="sources">
      <h2>Tracked primary sources &amp; archive</h2>
      <p class="section-note">Watched source snapshots are archived privately in R2; verified excerpts and clause-level diffs are published on this page.</p>
      <div class="table-wrap">
        <table class="dossier-table">
          <thead>
            <tr>
              <th>Document</th>
              <th>Role</th>
              <th>Effective</th>
              <th>Retrieved</th>
              <th>Fetcher</th>
            </tr>
          </thead>
          <tbody>
          ${rows}
          </tbody>
        </table>
      </div>
    </section>`;
}

function evidenceSection(row) {
  const evidence = row.evidence ?? [];
  if (!evidence.length) return '';
  const groups = EVIDENCE_FIELDS
    .map((field) => ({ field, entries: evidence.filter((e) => e.field === field) }))
    .filter((g) => g.entries.length);
  const blocks = groups.map(({ field, entries }) => {
    const quotes = entries.map((e) => {
      const quote = e.quote && e.quote.trim()
        ? `<blockquote>${escapeHtml(e.quote)}</blockquote>`
        : '<p class="evidence-empty">No verbatim quote — documents are silent on this field.</p>';
      return `<div class="evidence-entry">
          ${quote}
          <div class="evidence-meta"><a class="source-link" href="${attr(e.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(e.url)}</a> · retrieved ${escapeHtml(formatDate(e.retrieved))}</div>
        </div>`;
    }).join('\n        ');
    const heading = EVIDENCE_TITLE[field] ?? field;
    return `<div class="evidence-group">
        <h3>${escapeHtml(heading)}</h3>
        ${quotes}
      </div>`;
  }).join('\n      ');
  return `<section class="brief-section" id="evidence">
      <h2>Evidence</h2>
      <p class="section-note">Verbatim quotes from the provider's own documents, with the date we retrieved them.</p>
      ${blocks}
    </section>`;
}

function glanceBox(row) {
  const sentences = plainEnglish(row);
  if (!sentences.length) return '';
  const items = sentences.map((s) => `<li>${escapeHtml(s)}</li>`).join('\n        ');
  return `<section class="glance" aria-label="At a glance">
      <h2>At a glance</h2>
      <ul>
        ${items}
      </ul>
    </section>`;
}

function head(row, meta) {
  const site = meta.site || SITE;
  const card = meta.directoryCard || DEFAULT_DIRECTORY_CARD;
  const canonical = `${site}/p/${row.id}`;
  const title = `${row.name} ${row.surface} — privacy brief — PrivacyWatch`;
  const description = `${row.name} ${row.surface}: model training, data retention, zero data retention and processing location, with sources. Last verified ${row.sourceDate}.`;
  return `  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${attr(description)}" />
  <link rel="canonical" href="${attr(canonical)}" />
${socialMeta({
    title, description, canonical, site, type: 'article',
    imagePath: card.imagePath, imageAlt: card.imageAlt,
  })}
  <meta name="theme-color" content="#F8F5F0" />
  <link rel="alternate" type="text/markdown" href="/p/${attr(row.id)}.md" />
  <link rel="alternate" type="application/json" href="/api/v1/providers/${attr(row.id)}" />
  <link rel="describedby" href="/llms.txt" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <script type="application/ld+json">${jsonLd(briefJsonLd(row, site))}</script>`;
}

// Escapes "<" so a value can never close the surrounding <script> element.
export function jsonLd(value) {
  return JSON.stringify(value).replace(/</g, '\\u003c');
}

// schema.org Dataset for one row, pointing agents at its JSON and Markdown forms.
export function briefJsonLd(row, site = SITE) {
  const rating = RATING[row.rating]?.label ?? row.rating;
  return {
    '@context': 'https://schema.org',
    '@type': 'Dataset',
    name: `${row.name} ${row.surface}: privacy and data use`,
    description: `${rating}. ${plainEnglish(row).join('. ')}.`,
    url: `${site}/p/${row.id}`,
    identifier: row.id,
    dateModified: row.sourceDate,
    keywords: [row.name, row.surface, row.categoryLabel, rating, 'LLM privacy', 'data retention', 'model training'],
    isAccessibleForFree: true,
    license: 'https://creativecommons.org/licenses/by/4.0/',
    isPartOf: { '@type': 'Dataset', name: 'PrivacyWatch', url: `${site}/` },
    creator: { '@type': 'Organization', name: 'WyrdWerk', url: 'https://wyrdwerk.com' },
    citation: [row.sourceUrl, row.privacyUrl].filter(Boolean),
    distribution: [
      { '@type': 'DataDownload', encodingFormat: 'application/json', contentUrl: `${site}/api/v1/providers/${row.id}` },
      { '@type': 'DataDownload', encodingFormat: 'text/markdown', contentUrl: `${site}/p/${row.id}.md` },
    ],
  };
}

export const THEME_SCRIPT = `  <script>
    (function () {
      try {
        var t = localStorage.getItem('pw-theme');
        document.documentElement.dataset.theme = (t === 'dark') ? 'dark' : 'light';
      } catch (_) {
        document.documentElement.dataset.theme = 'light';
      }
    })();
  </script>`;

export const HEADER = `<!-- HEADER -->
<header class="header">
  <div class="header-inner">
    <a href="/" class="logo">
      <svg class="logo-mark" viewBox="0 0 28 28" fill="none" aria-hidden="true">
        <rect width="28" height="28" rx="6" fill="var(--logo-mark-bg)"/>
        <path d="M6 22L14 6L22 22M9 16H19" stroke="var(--accent)" stroke-width="2" stroke-linecap="round"/>
      </svg>
      <span class="logo-wordmark">Privacy<span>Watch</span></span>
    </a>
    <div class="header-meta">
      <a href="/">Directory</a>
      <a href="/compare">Compare</a>
      <a href="/api-docs">API</a>
      <a href="https://github.com/thelaggingway/PrivacyWatch" target="_blank" rel="noopener">GitHub ↗</a>
      <button type="button" class="theme-toggle" id="themeToggle" aria-label="Switch to light mode" title="Switch theme">
        <svg class="icon-moon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M21 14.3A9 9 0 1 1 9.7 3 7 7 0 0 0 21 14.3z"/></svg>
        <svg class="icon-sun" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg>
      </button>
    </div>
  </div>
</header>`;

// "Download image" menu: loads the same SVG the build writes to /cards/, draws it
// on a 2x canvas and downloads a PNG. Safari has tainted canvases for SVG
// images, and a browser can refuse toBlob, so both paths fall back to the SVG.
export const CARD_JS = (id) => `<script>
(function () {
  var id = ${jsonLd(String(id))};
  var wrap = document.querySelector('.card-menu');
  var toggle = document.getElementById('cardMenuToggle');
  var list = document.getElementById('cardMenu');
  if (!wrap || !toggle || !list) return;
  var lastFocus = false;

  function setOpen(open) {
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    list.hidden = !open;
    if (open) {
      lastFocus = document.activeElement;
      var first = list.querySelector('.card-menu-item');
      if (first) first.focus();
    } else if (lastFocus) {
      lastFocus.focus();
      lastFocus = false;
    }
  }

  function closeIfOutside(event) {
    if (!wrap.contains(event.target)) setOpen(false);
  }

  toggle.addEventListener('click', function () {
    setOpen(list.hidden);
  });
  document.addEventListener('click', closeIfOutside);
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && !list.hidden) {
      event.preventDefault();
      setOpen(false);
      toggle.focus();
    }
  });
  toggle.addEventListener('keydown', function (event) {
    if (event.key === 'ArrowDown' && list.hidden) {
      event.preventDefault();
      setOpen(true);
    }
  });
  list.addEventListener('keydown', function (event) {
    var items = Array.prototype.slice.call(list.querySelectorAll('.card-menu-item'));
    var i = items.indexOf(document.activeElement);
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      var next = event.key === 'ArrowDown' ? (i + 1) % items.length : (i - 1 + items.length) % items.length;
      items[next].focus();
    } else if (event.key === 'Tab') {
      setOpen(false);
    }
  });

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
      ctx.fillStyle = '#F8F5F0';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      try { canvas.toBlob(function (blob) { blob ? resolve(blob) : reject(new Error('toBlob failed')); }, 'image/png'); }
      catch (err) { reject(err); }
    }).catch(function () { return svgBlob; });
  }

  // The share card (foreignObject layout) is the fallback; the print card is drawn
  // onto the canvas because browsers taint canvases for foreignObject SVGs.
  function download(shape) {
    var base = 'privacywatch-' + id + '-' + shape;
    var share = '/cards/' + id + '-' + shape + '.svg';
    toggle.setAttribute('aria-busy', 'true');
    fetch('/cards/' + id + '-' + shape + '-print.svg', { credentials: 'same-origin' })
      .then(function (res) { if (res.ok) return res.blob(); return fetch(share, { credentials: 'same-origin' }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.blob(); }); })
      .then(function (svgBlob) {
        var url = URL.createObjectURL(svgBlob);
        var img = new Image();
        img.onload = function () {
          toPng(img, svgBlob).then(function (blob) {
            URL.revokeObjectURL(url);
            save(blob, base + (blob.type === 'image/png' ? '.png' : '.svg'));
          });
        };
        img.onerror = function () {
          URL.revokeObjectURL(url);
          save(svgBlob, base + '.svg');
        };
        img.src = url;
      })
      .catch(function () { window.location.href = share; })
      .then(function () { toggle.removeAttribute('aria-busy'); });
  }

  list.addEventListener('click', function (event) {
    var item = event.target.closest('.card-menu-item');
    if (!item) return;
    setOpen(false);
    toggle.focus();
    download(item.getAttribute('data-card-shape'));
  });
})();
</script>`;

export const THEME_JS = `<script>
(function () {
  function currentTheme() {
    return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
  }
  function sync() {
    var btn = document.getElementById('themeToggle');
    if (!btn) return;
    var next = currentTheme() === 'dark' ? 'light' : 'dark';
    btn.setAttribute('aria-label', 'Switch to ' + next + ' mode');
    btn.title = 'Switch to ' + next + ' mode';
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', currentTheme() === 'dark' ? '#0D1725' : '#F8F5F0');
  }
  sync();
  document.getElementById('themeToggle').addEventListener('click', function () {
    var theme = currentTheme() === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem('pw-theme', theme); } catch (_) { /* ignore */ }
    sync();
  });
})();
</script>`;

export const STYLE = `<style>
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

    :root {
      color-scheme: light;
      /* WyrdWerk light palette — shared with compare.html */
      --bg: #F8F5F0;
      --surface: #FFFFFF;
      --surface-hover: #F3F7FB;
      --border: #E0D6CA;
      --border-light: #EDE6DC;
      --text-primary: #0D1725;
      --text-secondary: #486680;
      --text-muted: #486680;
      --accent: #1E6E8E;
      --accent-hover: #2A7A9A;
      --accent-faint: rgba(30,110,142,.12);
      --clean-bg: #dcfce7; --clean-text: #15803d;
      --guarded-bg: #fef9c3; --guarded-text: #854d0e;
      --caution-bg: #ffedd5; --caution-text: #9a3412;
      --high-risk-bg: #fee2e2; --high-risk-text: #991b1b;
      --unverified-bg: #EDE6DC; --unverified-text: #486680;
      --api-badge-bg: #E4F1F6; --api-badge-text: #1E6E8E;
      --consumer-badge-bg: #ede9fe; --consumer-badge-text: #6b21a8;
      --detail-bg: #F3EEE7;
      --notes-bg: #fff8e1; --notes-border: #fde68a; --notes-text: #92400e;
      --incident-bg: #fff1f2; --incident-border: #fecdd3; --incident-text: #9f1239;
      --input-bg: #FFFFFF;
      --logo-mark-bg: #0D1725;
      --font: 'Inter', -apple-system, sans-serif;
      --radius: 6px;
      --shadow-sm: 0 1px 3px rgba(13,23,37,.08), 0 1px 2px rgba(13,23,37,.05);
    }

    body { font-family: var(--font); background: var(--bg); color: var(--text-primary); font-size: 14px; line-height: 1.5; }

    /* ── HEADER ── */
    .header { background: var(--surface); border-bottom: 1px solid var(--border); position: sticky; top: 0; z-index: 100; }
    .header-inner { max-width: 860px; margin: 0 auto; padding: 0 24px; display: flex; align-items: center; justify-content: space-between; height: 56px; }
    .logo { display: flex; align-items: center; gap: 10px; text-decoration: none; }
    .logo-mark { width: 28px; height: 28px; }
    .logo-wordmark { font-size: 15px; font-weight: 700; color: var(--text-primary); letter-spacing: -.3px; }
    .logo-wordmark span { color: var(--accent); }
    .header-meta { font-size: 12px; color: var(--text-muted); display: flex; align-items: center; gap: 12px; }
    .header-meta a { color: var(--text-muted); text-decoration: none; }
    .header-meta a:hover { color: var(--accent); }
    .theme-toggle {
      display: inline-flex; align-items: center; justify-content: center;
      flex: 0 0 32px; width: 32px; height: 32px; min-width: 32px;
      border-radius: 6px; border: 1px solid var(--border);
      background: var(--surface); color: var(--text-primary); cursor: pointer;
    }
    .theme-toggle:hover { border-color: var(--accent); color: var(--accent); background: var(--accent-faint); }
    .theme-toggle:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
    .theme-toggle .icon-sun, html[data-theme="dark"] .theme-toggle .icon-moon { display: none; }
    html[data-theme="dark"] .theme-toggle .icon-sun { display: block; }

    /* ── LAYOUT ── */
    .wrap { max-width: 860px; margin: 0 auto; padding: 24px 24px 48px; }
    .back { display: inline-block; font-size: 12px; color: var(--accent); text-decoration: none; margin-bottom: 16px; }
    .back:hover { text-decoration: underline; }

    .brief-head { display: flex; align-items: flex-start; gap: 14px; flex-wrap: wrap; }
    .brief-head .card-menu { flex: none; }
    .brief-logo { width: 44px; height: 44px; border-radius: 9px; flex-shrink: 0; }
    .brief-title { min-width: 0; }
    .brief-title h1 { font-size: 22px; font-weight: 700; line-height: 1.2; }
    .brief-sub { margin-top: 6px; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; font-size: 12px; color: var(--text-secondary); }

    .badge { display: inline-flex; align-items: center; gap: 4px; padding: 2px 8px; border-radius: 20px; font-size: 11px; font-weight: 600; white-space: nowrap; }
    .badge-clean { background: var(--clean-bg); color: var(--clean-text); }
    .badge-guarded { background: var(--guarded-bg); color: var(--guarded-text); }
    .badge-caution { background: var(--caution-bg); color: var(--caution-text); }
    .badge-high-risk { background: var(--high-risk-bg); color: var(--high-risk-text); }
    .badge-unverified { background: var(--unverified-bg); color: var(--unverified-text); }
    .badge-api { background: var(--api-badge-bg); color: var(--api-badge-text); }
    .badge-consumer { background: var(--consumer-badge-bg); color: var(--consumer-badge-text); }
    .badge-dossier { background: var(--accent-faint); color: var(--accent); }
    .incident-flag { font-size: 12px; cursor: help; }

    .sibling-bar { margin-top: 14px; padding: 10px 12px; background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius); display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
    .sibling-label { font-size: 11.5px; font-weight: 700; text-transform: uppercase; letter-spacing: .4px; color: var(--text-muted); white-space: nowrap; }
    .sibling-pills { display: flex; gap: 8px; flex-wrap: wrap; }
    .sibling-pill { display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: var(--radius); border: 1px solid var(--border); background: var(--bg); color: var(--text-primary); font-size: 12px; text-decoration: none; }
    .sibling-pill:hover { border-color: var(--accent); color: var(--accent); background: var(--accent-faint); }
    .sibling-pill.sibling-active { border-color: var(--accent); background: var(--accent-faint); color: var(--text-primary); }
    .sibling-meta { font-size: 11px; color: var(--text-secondary); }

    .card-menu { margin-left: auto; position: relative; }
    .card-menu-toggle { display: inline-flex; align-items: center; gap: 6px; padding: 5px 11px; border-radius: var(--radius); border: 1px solid var(--border); background: var(--surface); color: var(--text-secondary); font: inherit; font-size: 12px; font-weight: 600; cursor: pointer; white-space: nowrap; }
    .card-menu-toggle:hover, .card-menu-toggle[aria-expanded="true"] { border-color: var(--accent); color: var(--accent); background: var(--accent-faint); }
    .card-menu-toggle:focus-visible, .card-menu-item:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
    .card-menu-toggle[aria-busy="true"] { opacity: .7; cursor: progress; }
    .card-menu-list { position: absolute; right: 0; top: calc(100% + 4px); z-index: 20; min-width: 190px; padding: 4px; background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius); box-shadow: 0 6px 18px rgba(13,23,37,.12); }
    .card-menu-list[hidden] { display: none; }
    .card-menu-item { display: flex; justify-content: space-between; align-items: baseline; gap: 16px; width: 100%; padding: 7px 9px; border: 0; border-radius: 4px; background: transparent; color: var(--text-primary); font: inherit; font-size: 13px; text-align: left; cursor: pointer; }
    .card-menu-item:hover { background: var(--accent-faint); color: var(--accent); }
    .card-menu-detail { font-size: 11px; color: var(--text-muted); font-variant-numeric: tabular-nums; }

    .short-version { margin-top: 18px; padding: 14px 16px; background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius); box-shadow: var(--shadow-sm); }
    .short-version h2 { font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: .5px; color: var(--accent); margin-bottom: 6px; }
    .short-version ul { padding-left: 18px; }
    .short-version li { font-size: 13px; line-height: 1.6; color: var(--text-primary); }
    .short-version li::marker { color: var(--accent); }

    .dossier-nav { margin-top: 14px; display: flex; gap: 6px; flex-wrap: wrap; }
    .dossier-nav a { font-size: 12px; color: var(--text-secondary); background: var(--surface); border: 1px solid var(--border); border-radius: 999px; padding: 3px 10px; text-decoration: none; }
    .dossier-nav a:hover { border-color: var(--accent); color: var(--accent); background: var(--accent-faint); }

    .dossier-summary { margin-top: 18px; padding: 14px 16px; background: var(--surface); border: 1px solid var(--border); border-left: 3px solid var(--accent); border-radius: var(--radius); box-shadow: var(--shadow-sm); }
    .dossier-summary-head { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; flex-wrap: wrap; margin-bottom: 6px; }
    .dossier-summary h2 { font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: .5px; color: var(--accent); }
    .dossier-updated { font-size: 11px; color: var(--text-muted); }
    .dossier-summary p { font-size: 13px; color: var(--text-primary); line-height: 1.6; }

    .table-wrap { overflow-x: auto; border: 1px solid var(--border); border-radius: var(--radius); background: var(--surface); box-shadow: var(--shadow-sm); }
    .dossier-table { width: 100%; border-collapse: collapse; font-size: 12.5px; }
    .dossier-table th, .dossier-table td { padding: 9px 11px; text-align: left; vertical-align: top; border-bottom: 1px solid var(--border-light); line-height: 1.45; }
    .dossier-table thead th { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: .4px; color: var(--text-muted); background: var(--detail-bg); border-bottom: 1px solid var(--border); white-space: nowrap; }
    .dossier-table tbody tr:last-child th, .dossier-table tbody tr:last-child td { border-bottom: none; }
    .dossier-table tbody th { font-weight: 600; color: var(--text-primary); min-width: 170px; }
    .dossier-table tbody td { color: var(--text-secondary); }
    .matrix-link { color: var(--accent); text-decoration: none; font-weight: 600; }
    .matrix-link:hover { text-decoration: underline; }
    .matrix-note { font-size: 11.5px; font-weight: 400; color: var(--text-muted); margin-top: 3px; line-height: 1.4; }

    .gap-list { list-style: none; display: grid; gap: 10px; }
    .gap-card { padding: 12px 14px; background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius); box-shadow: var(--shadow-sm); }
    .gap-card.gap-conflict { border-left: 3px solid var(--high-risk-text); }
    .gap-card.gap-gap { border-left: 3px solid var(--caution-text); }
    .gap-card.gap-carve-out { border-left: 3px solid var(--guarded-text); }
    .gap-card.gap-term { border-left: 3px solid var(--text-muted); }
    .gap-head { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 6px; }
    .gap-topic { font-size: 13px; font-weight: 600; color: var(--text-primary); }
    .gap-card p { font-size: 13px; color: var(--text-secondary); line-height: 1.55; margin-bottom: 6px; }
    .gap-links { font-size: 11px; color: var(--text-muted); margin-top: 4px; }

    .sp-head { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 8px; }
    .sp-meta { font-size: 12px; color: var(--text-muted); }
    .vendor-chips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }
    .vendor-chip { font-size: 11.5px; color: var(--text-secondary); background: var(--surface); border: 1px solid var(--border); border-radius: 999px; padding: 2px 9px; }

    .change-list { list-style: none; display: grid; gap: 12px; }
    .change-item { padding: 12px 14px; background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius); box-shadow: var(--shadow-sm); }
    .change-head { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 4px; }
    .change-date { font-size: 12px; font-weight: 700; color: var(--accent); }
    .change-compared { font-size: 11px; color: var(--text-muted); }
    .change-title { font-size: 13.5px; font-weight: 600; color: var(--text-primary); margin-bottom: 6px; }
    .change-quote { margin-top: 8px; }
    .quote-label { font-size: 11px; font-weight: 600; color: var(--text-muted); margin-bottom: 3px; text-transform: uppercase; letter-spacing: .3px; }

    .kv-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 10px; }
    .kv-item { padding: 10px 12px; background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius); }
    .kv-item dt { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: .4px; color: var(--text-muted); margin-bottom: 3px; }
    .kv-item dd { font-size: 13px; color: var(--text-primary); line-height: 1.45; }

    .method-pill { display: inline-block; font-size: 11px; font-weight: 500; padding: 1px 7px; border-radius: 4px; background: var(--detail-bg); border: 1px solid var(--border); color: var(--text-secondary); white-space: nowrap; }
    .col-nowrap { white-space: nowrap; }

    .card { background: var(--surface); border: 1px solid var(--border); border-radius: 10px; box-shadow: var(--shadow-sm); }
    .glance { margin-top: 20px; padding: 16px 18px; background: var(--detail-bg); border: 1px solid var(--border); border-radius: 10px; }
    .glance h2 { font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: .5px; color: var(--text-muted); margin-bottom: 8px; }
    .glance ul { list-style: none; display: grid; gap: 6px; }
    .glance li { position: relative; padding-left: 18px; font-size: 13px; color: var(--text-primary); }
    .glance li::before { content: '•'; position: absolute; left: 4px; color: var(--accent); }

    .brief-section { margin-top: 24px; scroll-margin-top: 72px; }
    .brief-section h2 { font-size: 13px; font-weight: 700; text-transform: uppercase; letter-spacing: .5px; color: var(--text-muted); margin-bottom: 8px; }
    .brief-section h3 { font-size: 12px; font-weight: 600; color: var(--text-secondary); margin: 14px 0 6px; }
    .field-label { font-size: 13px; font-weight: 600; color: var(--text-primary); margin-bottom: 4px; }
    .field-detail { font-size: 13px; color: var(--text-secondary); line-height: 1.6; }
    .section-note { font-size: 12px; color: var(--text-muted); margin-bottom: 8px; }

    .compliance-list { list-style: none; display: grid; gap: 6px; }
    .compliance-list li { font-size: 13px; color: var(--text-secondary); }
    .compliance-key { font-weight: 600; color: var(--text-primary); }

    .incident-list { list-style: none; display: grid; gap: 12px; }
    .incident-item { padding: 12px 14px; background: var(--incident-bg); border: 1px solid var(--incident-border); border-radius: var(--radius); }
    .incident-head { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 6px; }
    .incident-date { font-size: 12px; font-weight: 700; color: var(--incident-text); }
    .incident-type { font-size: 12px; color: var(--incident-text); text-transform: capitalize; }
    .incident-item p { font-size: 13px; color: var(--incident-text); line-height: 1.55; margin-bottom: 6px; }
    .incident-background { margin-top: 10px; font-size: 12px; color: var(--text-secondary); line-height: 1.55; }

    .evidence-entry { margin-bottom: 10px; }
    blockquote { margin: 0 0 4px; padding: 10px 14px; border-left: 3px solid var(--accent); background: var(--surface); border-radius: 0 var(--radius) var(--radius) 0; font-size: 13px; color: var(--text-secondary); line-height: 1.6; }
    .evidence-meta { font-size: 11px; color: var(--text-muted); word-break: break-word; }
    .evidence-empty { font-size: 12px; color: var(--text-muted); font-style: italic; margin-bottom: 4px; }

    .source-link { color: var(--accent); font-size: 11px; text-decoration: none; word-break: break-word; }
    .source-link:hover { text-decoration: underline; }

    .brief-notes { margin-top: 24px; padding: 12px 14px; background: var(--notes-bg); border: 1px solid var(--notes-border); border-radius: var(--radius); font-size: 12px; color: var(--notes-text); line-height: 1.55; }

    .brief-meta { margin-top: 24px; padding-top: 16px; border-top: 1px solid var(--border); font-size: 12px; color: var(--text-muted); display: grid; gap: 6px; }
    .brief-meta .links { display: flex; gap: 12px; flex-wrap: wrap; }
    .not-legal { margin-top: 20px; font-size: 12px; color: var(--text-muted); }

    footer { border-top: 1px solid var(--border); background: var(--surface); }
    .footer-inner { max-width: 860px; margin: 0 auto; padding: 20px 24px; font-size: 12px; color: var(--text-muted); }
    .footer-inner a { color: var(--text-muted); text-decoration: none; }
    .footer-inner a:hover { color: var(--accent); }

    /* ── DARK MODE ── */
    html[data-theme="dark"] {
      color-scheme: dark;
      --bg: #0D1725;
      --surface: #152233;
      --surface-hover: #1A2B3F;
      --border: #2A3F55;
      --border-light: #1A2B3F;
      --text-primary: #F8F5F0;
      --text-secondary: #9BB3C4;
      --text-muted: #7A93A8;
      --accent: #4BA3C3;
      --accent-hover: #6BB5CE;
      --accent-faint: rgba(75,163,195,.18);
      --clean-bg: #14532d; --clean-text: #86efac;
      --guarded-bg: #422006; --guarded-text: #fcd34d;
      --caution-bg: #431407; --caution-text: #fdba74;
      --high-risk-bg: #450a0a; --high-risk-text: #fca5a5;
      --unverified-bg: #1A2B3F; --unverified-text: #9BB3C4;
      --api-badge-bg: #16384A; --api-badge-text: #8EC9DC;
      --consumer-badge-bg: #2e1065; --consumer-badge-text: #ddd6fe;
      --detail-bg: #152233;
      --notes-bg: #422006; --notes-border: #78350f; --notes-text: #fcd34d;
      --incident-bg: #4c0519; --incident-border: #881337; --incident-text: #fda4af;
      --input-bg: #1A2B3F;
      --logo-mark-bg: #0D1725;
      --shadow-sm: 0 1px 3px rgba(0,0,0,.3), 0 1px 2px rgba(0,0,0,.2);
    }

    @media (prefers-color-scheme: dark) {
      html:not([data-theme]) {
        color-scheme: dark;
        --bg: #0D1725;
        --surface: #152233;
        --surface-hover: #1A2B3F;
        --border: #2A3F55;
        --border-light: #1A2B3F;
        --text-primary: #F8F5F0;
        --text-secondary: #9BB3C4;
        --text-muted: #7A93A8;
        --accent: #4BA3C3;
        --accent-hover: #6BB5CE;
        --accent-faint: rgba(75,163,195,.18);
        --clean-bg: #14532d; --clean-text: #86efac;
        --guarded-bg: #422006; --guarded-text: #fcd34d;
        --caution-bg: #431407; --caution-text: #fdba74;
        --high-risk-bg: #450a0a; --high-risk-text: #fca5a5;
        --unverified-bg: #1A2B3F; --unverified-text: #9BB3C4;
        --api-badge-bg: #16384A; --api-badge-text: #8EC9DC;
        --consumer-badge-bg: #2e1065; --consumer-badge-text: #ddd6fe;
        --detail-bg: #152233;
        --notes-bg: #422006; --notes-border: #78350f; --notes-text: #fcd34d;
        --incident-bg: #4c0519; --incident-border: #881337; --incident-text: #fda4af;
        --input-bg: #1A2B3F;
        --logo-mark-bg: #0D1725;
        --shadow-sm: 0 1px 3px rgba(0,0,0,.3), 0 1px 2px rgba(0,0,0,.2);
      }
    }

    @media (max-width: 640px) {
      .header-inner, .wrap, .footer-inner { padding-left: 16px; padding-right: 16px; }
      .header-meta a:first-child { display: none; }
    }
  </style>`;

function body(row, meta = {}, dossier = null) {
  const id = escapeHtml(row.id);
  const surfaceClass = row.surfaceType === 'api' ? 'badge-api' : 'badge-consumer';
  const dossierBadge = dossier ? '<span class="badge badge-dossier">Deep dossier</span>' : '';
  const related = Array.isArray(row.relatedUrls) && row.relatedUrls.length
    ? `<div class="links">Related: ${row.relatedUrls.map((u) => `<a class="source-link" href="${attr(u)}" target="_blank" rel="noopener noreferrer">${escapeHtml(u)}</a>`).join(' · ')}</div>`
    : '';
  const notes = row.notes ? `<div class="brief-notes">📌 ${escapeHtml(row.notes)}</div>` : '';

  return `<body>
${HEADER}

<main class="wrap">
  <a class="back" href="/">← Back to tracker</a>

  <div class="brief-head">
    ${logoHtml(row)}
    <div class="brief-title">
      <h1>${escapeHtml(row.name)}</h1>
      <div class="brief-sub">
        <span class="badge ${surfaceClass}">${escapeHtml(row.surface)}</span>
        <span>${escapeHtml(row.categoryLabel)}</span>
        ${ratingBadge(row)}
        ${dossierBadge}
      </div>
    </div>
    ${cardMenu(row)}
  </div>

  ${siblingSwitcher(row, meta.siblings)}
  ${glanceBox(row)}
  ${dossierNav(dossier)}
  ${shortVersionSection(dossier)}
  ${dossierSummarySection(dossier)}

  ${fieldSection('Training', row.training?.label, row.training?.detail)}
  ${fieldSection('Retention', row.retention?.label, row.retention?.detail)}
  ${fieldSection('Zero data retention', row.zdr?.label, row.zdr?.detail)}
  ${fieldSection('Location', row.location?.label, row.location?.detail)}

  ${complianceSection(row)}
  ${incidentsSection(row)}

  ${matrixSection(dossier)}
  ${contractGapsSection(dossier)}
  ${subprocessorsSection(dossier)}
  ${changelogSection(dossier)}
  ${corporateSection(dossier)}
  ${trackedSourcesSection(dossier)}

  ${evidenceSection(row)}

  ${notes}

  <div class="brief-meta">
    <div><strong>Last verified:</strong> ${escapeHtml(formatDate(row.sourceDate))}</div>
    <div class="links">
      <a class="source-link" href="/">Back to tracker</a>
      <a class="source-link" href="/api/v1/providers/${id}">JSON ↗</a>
      <a class="source-link" href="${attr(row.sourceUrl)}" target="_blank" rel="noopener noreferrer">Official source ↗</a>
      ${row.privacyUrl ? `<a class="source-link" href="${attr(row.privacyUrl)}" target="_blank" rel="noopener noreferrer">Privacy policy ↗</a>` : ''}
    </div>
    ${related}
  </div>

  <p class="not-legal">Not legal advice. This is a good-faith summary of public documents; policies change, so always verify with the primary sources linked above.</p>
</main>

<footer>
  <div class="footer-inner">
    Maintained by <a href="https://wyrdwerk.com" target="_blank" rel="noopener">WyrdWerk</a> ·
    <a href="https://github.com/thelaggingway/PrivacyWatch" target="_blank" rel="noopener">GitHub</a> ·
    Not legal advice · Policies change — always verify with primary sources
  </div>
</footer>

${THEME_JS}
${CARD_JS(row.id)}
</body>`;
}

// Full standalone HTML document for one provider row.
export function renderBrief(row, meta = {}, dossier = null) {
  return `<!DOCTYPE html>
<html lang="en" data-theme="light">
<head>
${head(row, meta)}
${THEME_SCRIPT}
${STYLE}
</head>
${body(row, meta, dossier)}
</html>
`;
}

// Sitemap covering the tracker root, the API docs page and every brief page.
export function renderSitemap(providers, meta = {}) {
  const site = meta.site || SITE;
  const rootLastmod = meta.lastUpdated || '';
  const urls = [`  <url>\n    <loc>${escapeHtml(site)}/</loc>\n    <lastmod>${escapeHtml(rootLastmod)}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>1.0</priority>\n  </url>`];
  urls.push(`  <url>\n    <loc>${escapeHtml(site)}/compare</loc>\n    <lastmod>${escapeHtml(rootLastmod)}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.8</priority>\n  </url>`);
  urls.push(`  <url>\n    <loc>${escapeHtml(site)}/compare/chatgpt-vs-api</loc>\n    <lastmod>${escapeHtml(rootLastmod)}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.7</priority>\n  </url>`);
  urls.push(`  <url>\n    <loc>${escapeHtml(site)}/api-docs</loc>\n    <lastmod>${escapeHtml(rootLastmod)}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>0.5</priority>\n  </url>`);
  for (const p of providers) {
    urls.push(`  <url>\n    <loc>${escapeHtml(site)}/p/${escapeHtml(p.id)}</loc>\n    <lastmod>${escapeHtml(p.sourceDate || rootLastmod)}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>0.6</priority>\n  </url>`);
  }
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>
`;
}
