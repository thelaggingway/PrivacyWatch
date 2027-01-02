// Per-provider brief pages. Pure functions: rows in, HTML strings out. No I/O.
//
// One static page per providers.json row, generated at build into dist/p/{id}.html
// and served at /p/{id}. The look matches compare.html (same CSS variables, Inter,
// localStorage/data-theme theme toggle).

import { EVIDENCE_FIELDS } from './v2-fields.mjs';
import { reviewed, evidenceTopics } from './evidence.mjs';
import { logoMap } from './logos.mjs';
import { socialMeta, DEFAULT_DIRECTORY_CARD } from './social.mjs';

export const SITE = 'https://thefineprint.dev';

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

function rightsSection(row) {
  const r = row.rights;
  if (!r) return '';
  const keys = Object.keys(RIGHTS_LABEL).filter((k) => r[k] !== undefined);
  const items = keys.map((k) => `<dt>${escapeHtml(RIGHTS_LABEL[k])}</dt><dd><div class="field-label">${escapeHtml(rightsValueText(k, r[k]))}</div></dd>`).join('\n        ');
  return `<section class="brief-section" id="rights">
      <h2>Content &amp; IP rights</h2>
      <p class="section-note">Contract rights from the reviewed Terms of Service on content ownership, licences and IP. Licence wording on training can differ from actual training practice above. Silent means the reviewed Terms do not address that point; a missing section means ToS rights were not researched or readable.</p>
      <dl class="spec">
        <dt>Summary</dt><dd><div class="field-label">${escapeHtml(r.label)}</div><p class="field-detail">${escapeHtml(r.detail)}</p></dd>
        ${items}
      </dl>
      <p class="section-note" style="margin-top:10px;"><a class="source-link" href="#evidence">See verbatim rights quotes and retrieval dates in Evidence ↓</a></p>
    </section>`;
}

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
    variable: () => 'Retention varies by plan, feature or record type',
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
  'rights.inputOwnership': {
    'user-retains': () => 'User retains input ownership',
    'provider-claims': () => 'Provider claims input ownership',
    'tier-dependent': () => 'Input ownership depends on plan tier',
    'third-party-model-terms': () => 'Input ownership follows model provider terms',
    silent: () => 'Terms silent on input ownership',
  },
  'rights.outputOwnership': {
    'user-owns': () => 'User owns outputs',
    'provider-owns': () => 'Provider owns outputs',
    'shared-or-nonexclusive': () => 'Shared or non-exclusive output rights',
    'license-to-use-only': () => 'Outputs licensed for use, not owned',
    'tier-dependent': () => 'Output ownership depends on plan tier',
    'third-party-model-terms': () => 'Output ownership follows model provider terms',
    silent: () => 'Terms silent on output ownership',
  },
  'rights.outputUniqueness': {
    'non-unique-disclaimed': () => 'Outputs may be non-unique (disclaimed)',
    silent: () => 'Terms silent on output uniqueness',
  },
  'rights.contentLicenseScope': {
    'service-only': () => 'Service-only content license',
    'service-and-improvement': () => 'License covers service and improvement',
    'business-purposes': () => 'License covers broader business purposes',
    'any-purpose': () => 'License covers any purpose',
    'tier-dependent': () => 'License scope depends on plan tier',
    silent: () => 'Terms silent on license scope',
  },
  'rights.contentLicenseTraining': {
    'expressly-permitted': () => 'Content license expressly permits training',
    'excluded-from-license': () => 'Training excluded from content license',
    'not-named': () => 'Content license does not name training',
    'tier-dependent': () => 'Training license scope depends on plan tier',
    silent: () => 'Terms silent on training in license',
  },
  'rights.licenseTerminationSurvival': {
    'survives-termination': () => 'Content license survives termination',
    'partially-survives': () => 'License partly survives termination',
    'ends-on-termination': () => 'License ends on termination',
    'not-stated': () => 'License survival after termination not stated',
    silent: () => 'Terms silent on license survival',
  },
  'rights.optOutLicenseEffect': {
    'prospective-only': () => 'Opt-out applies going forward only (prior license kept)',
    'revokes-existing': () => 'Opt-out revokes prior license rights',
    'not-stated': () => 'Opt-out effect on prior license not stated',
    silent: () => 'Terms silent on opt-out license effect',
  },
  'rights.derivedDataRights': {
    'broad-or-perpetual-aggregate-use': () => 'Broad or perpetual use of derived or aggregate data',
    'restricted-or-service-only': () => 'Derived data use restricted to service',
    silent: () => 'Terms silent on derived data rights',
  },
  'rights.contentConfidentiality': {
    'treated-as-confidential': () => 'User content treated as confidential',
    'non-confidential-designated': () => 'Some user content designated non-confidential',
    'feedback-excluded': () => 'Feedback excluded from confidentiality',
    silent: () => 'Terms silent on content confidentiality',
  },
  'rights.thirdPartyContentSharing': {
    'third-party-independent-use-or-training': () => 'Third parties can use or train on content independently',
    'advertising-or-marketing-partners': () => 'Content shared with ad or marketing partners',
    'service-providers-only': () => 'Third-party access limited to service providers',
    'tier-dependent': () => 'Third-party sharing depends on plan tier',
    silent: () => 'Terms silent on third-party content sharing',
  },
  'rights.feedbackRights': {
    'broad-license': () => 'Broad rights to user feedback',
    'limited-or-no-rights': () => 'Limited or no rights to feedback',
    'treated-like-user-content': () => 'Feedback treated like user content',
    silent: () => 'Terms silent on feedback rights',
  },
  'rights.ipIndemnity': {
    'provider-to-user': () => 'Provider indemnifies user for IP claims',
    'user-to-provider': () => 'User indemnifies provider for IP claims',
    mutual: () => 'Mutual IP indemnity',
    'tier-dependent': () => 'IP indemnity depends on plan tier',
    silent: () => 'Terms silent on IP indemnity',
  },
};

export const RIGHTS_LABEL = {
  inputOwnership: 'Input ownership',
  outputOwnership: 'Output ownership',
  outputUniqueness: 'Output uniqueness disclaimed',
  contentLicenseScope: 'Content license scope',
  contentLicenseTraining: 'Training in content license',
  licenseModifiers: 'License modifiers',
  licenseTerminationSurvival: 'License after termination',
  optOutLicenseEffect: 'Opt-out effect on license',
  derivedDataRights: 'Derived / aggregate data',
  waiversAndRights: 'Rights waivers',
  contentConfidentiality: 'Content confidentiality',
  thirdPartyContentSharing: 'Third-party content sharing',
  feedbackRights: 'Feedback rights',
  ipIndemnity: 'IP indemnity',
};

export const RIGHTS_TAG_LABEL = {
  perpetual: 'Perpetual',
  irrevocable: 'Irrevocable',
  'royalty-free': 'Royalty-free',
  transferable: 'Transferable',
  sublicensable: 'Sublicensable',
  worldwide: 'Worldwide',
  'non-exclusive': 'Non-exclusive',
  exclusive: 'Exclusive',
  'moral-rights': 'Moral rights waived',
  'publicity-or-portrait-rights': 'Publicity / likeness rights',
  'prior-review-or-approval': 'Prior review / approval',
};

// Short reader-facing label for one rights subfield value. Undefined means the
// subfield was not researched (distinct from "silent" in the reviewed ToS).
export function rightsValueText(key, value) {
  if (value === undefined || value === null) return 'Not researched';
  if (Array.isArray(value)) return value.map((t) => RIGHTS_TAG_LABEL[t] ?? t).join(', ');
  if (value === 'silent') return 'Silent (ToS does not address)';
  const entry = PLAIN[`rights.${key}`]?.[value];
  return typeof entry === 'function' ? (entry({}) ?? String(value)) : String(value);
}

// Compact summary for the main /compare Rights column (license scope, output
// ownership and notable license modifiers). Self-contained with no module
// closure references so scripts/build.mjs can inline it into compare.html and
// tests can verify the browser-serialized copy matches the module function.
export function rightsSummaryInfo(row) {
  const SCOPE = {
    'service-only': ['Service-only license', 0],
    'service-and-improvement': ['Service + improvement license', 1],
    'business-purposes': ['Business-purpose license', 2],
    'any-purpose': ['Any-purpose license', 3],
    'tier-dependent': ['Tier-dependent license', 4],
    silent: ['Silent on license scope', 5],
  };
  const OUTPUT = {
    'user-owns': ['User owns outputs', 0],
    'provider-owns': ['Provider owns outputs', 1],
    'shared-or-nonexclusive': ['Shared output rights', 2],
    'license-to-use-only': ['Outputs licensed, not owned', 3],
    'tier-dependent': ['Output rights vary by tier', 4],
    'third-party-model-terms': ['Outputs follow model terms', 5],
    silent: ['Outputs: ToS silent', 6],
  };
  const TAG_ORDER = ['perpetual', 'irrevocable', 'sublicensable', 'exclusive', 'transferable', 'royalty-free', 'worldwide', 'non-exclusive'];
  const TAG_TEXT = {
    perpetual: 'Perpetual', irrevocable: 'Irrevocable', sublicensable: 'Sublicensable',
    exclusive: 'Exclusive', transferable: 'Transferable', 'royalty-free': 'Royalty-free',
    worldwide: 'Worldwide', 'non-exclusive': 'Non-exclusive',
  };
  const r = row && row.rights;
  if (!r) {
    if (row && row.clientOnly) {
      return {
        main: 'Client-only tool', sub: 'Upstream model terms apply', tags: [], muted: false, filterKey: 'client-only',
        title: 'Local / client-only surface: vendor content terms are not a hosted content license; upstream model provider terms apply.',
        sortKey: '6|7',
      };
    }
    return {
      main: 'Not researched', sub: '', tags: [], muted: true, filterKey: 'not-researched',
      title: 'ToS content and IP rights not researched for this profile',
      sortKey: '7|7',
    };
  }
  const scope = SCOPE[r.contentLicenseScope] || ['License scope not researched', 7];
  const scopeKey = r.contentLicenseScope && Object.prototype.hasOwnProperty.call(SCOPE, r.contentLicenseScope) ? r.contentLicenseScope : 'not-researched';
  const out = OUTPUT[r.outputOwnership] || ['', 7];
  const tags = TAG_ORDER.filter((t) => Array.isArray(r.licenseModifiers) && r.licenseModifiers.includes(t)).map((t) => TAG_TEXT[t]);
  const title = r.label ? r.label + (tags.length ? ' | Modifiers: ' + tags.join(', ') : '') : '';
  return {
    main: scope[0],
    sub: out[0],
    tags,
    muted: r.contentLicenseScope === 'silent',
    filterKey: scopeKey,
    title,
    sortKey: String(scope[1]) + '|' + String(out[1]),
  };
}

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

// A default that covers only some requests needs the provider's scope qualifiers.
export function scopedDefaults(row) {
  if (!row.clientOnly && row.retention?.kind !== 'variable' && row.training?.default && row.retention?.kind && row.zdr?.access &&
      !(row.zdr.status === 'partial' && row.zdr.access === 'default')) return null;
  return [
    `Training: ${row.training.label}`,
    `Retention: ${row.retention.label}`,
    `Zero data retention: ${row.zdr.label}`,
  ];
}

// Short sentences for the "At a glance" box, built from the structured fields.
export function plainEnglish(row) {
  const out = scopedDefaults(row) ?? [];
  const training = row.training ?? {};
  if (!out.length) {
    let sentence = say(PLAIN['training.default'][training.default], row);
    if (sentence) {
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
  }

  if (row.clientOnly) out.push(`Processing location: ${row.location.label}`);
  else if (row.location?.regions?.length) out.push(regionPhrase(row.location.regions));
  else if (row.location?.label && !row.location.regions) out.push(`Processing location: ${row.location.label}`);
  else if (row.location) out.push(regionPhrase(row.location.regions));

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
  const label = r ? r.label : escapeHtml(row.rating);
  const cls = RATING[row.rating] ? row.rating : 'unverified';
  const flag = row.incident
    ? ' <span class="incident-flag" title="Confirmed security incident or government action">▲ Incident</span>'
    : '';
  return `<span class="badge badge-rating badge-${cls}">${label}</span>${flag}`;
}

function logoHtml(row) {
  const slug = logoMap()[row.name];
  if (!slug) return '';
  return `<img class="brief-logo" src="/assets/logos/${attr(slug)}.png" alt="${attr(row.name)} logo" width="44" height="44" onerror="this.style.display='none'">`;
}

// Training, retention, ZDR and location as one spec table: field name, finding, detail.
function detailsSection(row) {
  const fields = [
    ['Training', row.training],
    ['Retention', row.retention],
    ['Zero data retention', row.zdr],
    ['Location', row.location],
  ].filter(([, f]) => f?.label || f?.detail);
  if (!fields.length) return '';
  const items = fields.map(([title, f]) => {
    const labelHtml = f.label ? `<div class="field-label">${escapeHtml(f.label)}</div>` : '';
    const detailHtml = f.detail ? `<p class="field-detail">${escapeHtml(f.detail)}</p>` : '';
    return `<dt>${escapeHtml(title)}</dt><dd>${labelHtml}${detailHtml}</dd>`;
  }).join('\n        ');
  return `<section class="brief-section" id="details">
      <h2>Policy details</h2>
      <dl class="spec">
        ${items}
      </dl>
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
  return `<section class="brief-section" id="compliance">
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
    return background ? `<section class="brief-section" id="incidents"><h2>Incidents</h2>${background}</section>` : '';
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
  return `<section class="brief-section" id="incidents">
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
  rights: 'Content & IP rights',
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

export function subprocessorNoticeInfo(sp) {
  sp = sp || {};
  const s = String(sp.summary || '');
  if (!s.trim()) return { label: '', sub: '', signature: '__none__' };
  const words = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, forty: 40, sixty: 60, ninety: 90 };
  const num = (w) => { const k = String(w).toLowerCase(); return words[k] !== undefined ? String(words[k]) : String(w); };
  const make = (label, sub = '') => ({ label, sub, signature: label + '|' + sub });

  // Non-current / future-effective regimes first so they never appear as active terms.
  if (/future-effective/i.test(s)) {
    const fm = s.match(/(\d+)[-\s]day\s+notice/i) || s.match(/at\s+least\s+(\d+)\s+days/i);
    const label = fm ? num(fm[1]) + " days' notice (future DPA)" : 'Future-effective DPA only';
    const sub = /excludes?\s+AI\s+model/i.test(s) ? 'Excludes AI model providers' : 'Not active yet';
    return make(label, sub);
  }
  if (/not\s+presumed\s+active/i.test(s)) {
    const fm = s.match(/(\d+)[-\s]day\s+notice/i);
    return make(fm ? num(fm[1]) + " days' notice (DPA only)" : 'Contractual DPA notice', 'Not active by default');
  }

  // Multi-regime months + days (e.g., Azure 6 months ordinary vs 30 days AI).
  const mm = s.match(/(\d+|six|twelve)\s+months?\s+for\s+([A-Za-z]+)\s+subprocessors?\s+and\s+(\d+)\s+(calendar\s+|business\s+)?days\s+for\s+([A-Za-z]+)\s+subprocessors?/i);
  if (mm) {
    const unit = mm[4] ? mm[4].trim().toLowerCase() + ' ' : '';
    return make(num(mm[1]) + ' months (' + mm[2] + ') / ' + num(mm[3]) + ' ' + unit + 'days (' + mm[5] + ')');
  }
  const moOnly = s.match(/notice\s+(?:is\s+)?(?:of\s+)?(\d+|six|twelve)\s+months/i) || s.match(/(\d+|six|twelve)\s+months?['\s]+\s*notice/i);
  if (moOnly) return make(num(moOnly[1]) + " months' notice");

  // Business / working / calendar units first (never flatten these into plain days).
  const unitRules = [
    [/at\s+least\s+(\d+|ten)\s+(business|working|calendar)\s+days['’]?\s+(?:advance\s+)?notice/i, true],
    [/(\d+|ten)\s+(business|working|calendar)\s+days['’]?\s+(?:advance\s+)?notice/i, false],
  ];
  for (const [re, least] of unitRules) {
    const m = s.match(re);
    if (!m) continue;
    const label = (least ? 'At least ' : '') + num(m[1]) + ' ' + m[2].toLowerCase() + " days' notice";
    return finish(label);
  }

  // Plain-day advance notice phrases (ordered, explicit alternatives with whitespace inside).
  const plainRules = [
    { re: /advance\s+(?:email\s+)?notice\s+at\s+least\s+(\d+)\s+days/i, least: true },
    { re: /notice\s+(?:is\s+|of\s+)?at\s+least\s+(\d+)\s+days/i, least: true },
    { re: /at\s+least\s+(\d+)\s+days['’]?\s+(?:advance\s+email\s+|advance\s+email|advance\s+|prior\s+)?notice/i, least: true },
    { re: /(\d+)[-\s]days?\s+(?:advance\s+|change\s+)?notice/i, least: false },
    { re: /(\d+)\s+days['’]\s+(?:advance\s+email\s+|prior\s+written\s+|advance\s+|prior\s+)?notice/i, least: false },
    { re: /(\d+)\s+days\s+(?:advance\s+)?email\s+notice/i, least: false },
    { re: /at\s+least\s+(\d+)\s+days\s+before\s+(?:engaging|a\s+new|an\s+additional|authorization|changes?)/i, least: true },
  ];
  for (const { re, least } of plainRules) {
    const m = s.match(re);
    if (!m) continue;
    const label = (least ? 'At least ' : '') + num(m[1]) + " days' notice";
    return finish(label);
  }

  // Fallbacks: unnumbered advance notice, objection-only windows, explicit none, or unstated.
  const ob = s.match(/(\d+)[-\s]day\s+(?:written\s+)?objection\s+window/i)
    || s.match(/objection\s+within\s+(\d+)\s+days/i)
    || s.match(/within\s+(\d+)\s+days\s+to\s+object/i)
    || s.match(/(\d+)\s+days\s+after\s+notice\s+to\s+object/i)
    || s.match(/(\d+)\s+days\s+to\s+object/i)
    || s.match(/(\d+)\s+days\s+to\s+approve/i);
  if (ob) {
    const n = num(ob[1]);
    let sub;
    if (/approve/i.test(ob[0])) sub = n + ' days to approve/reject';
    else if (/to\s+object|objection\s+within/i.test(ob[0])) sub = 'Object within ' + n + ' days';
    else sub = n + '-day objection window';
    const label = /prior\s+notice|material\s+change\s+is\s+notified|change\s+is\s+notified/i.test(s) ? 'Notice stated (no day count)' : 'Advance window not stated';
    return make(label, sub);
  }
  const isNeg = /does\s+not\s+(?:set|specify|give|publish|supply)[^.;]{0,60}notice|(?:\bno\b|\bnot\b|\bwithout\b)[^.;]{0,130}\b(?:change|advance)?[-\s]?notice\b|\bwithout\s+a\s+notice\s+period\b|\bno\s+(?:fixed\s+)?notice\b|Neither[^.]{0,60}notice|notice\s+period\b[^.]{0,30}not\s+(?:asserted|established)/i.test(s);
  if (isNeg && !/promises\s+advance\s+notice/i.test(s)) {
    return make('Not set in summary', '');
  }
  if (/\badvance[-\s]notice\b|\bchange[-\s]notice\b|\bchange\s+notice\b|\bsubprocessor\s+notice\b|\bnotice\s+period\b|\bnotice\s+(?:of|before|for)\s+(?:changes|additions|new\s+|a\s+new|subprocessor)|\bnotice\s+is\s+promised/i.test(s)) {
    return make('No day count stated', 'No numeric window in summary');
  }
  return make('Not stated in summary', '');

  function finish(label) {
    let sub = '';
    if (/urgent/i.test(s) && /\bbusiness\s+days\b/i.test(s)) {
      const um = s.match(/(\d+)\s+business\s+days\s+after\s+the\s+fact/i) || s.match(/within\s+(\d+)\s+business\s+days\s+after/i);
      if (um) sub = 'Urgent: ' + num(um[1]) + ' business days after';
    }
    if (/model\s+providers?\s+(?:are|is)\s+excluded/i.test(s)) sub = 'Model providers excluded';
    const nexus = s.match(/Nexus\s+DPA\s+shortens[^.]{0,40}?(\d+)\s+days/i);
    if (nexus) sub = 'Nexus DPA: ' + nexus[1] + ' days';
    const wnb = s.match(/([A-Z&]+)\s+DPA\s+does\s+not\s+set\s+a\s+fixed\s+notice\s+period/i);
    if (wnb) sub = wnb[1] + ' DPA: no fixed window';
    if (/excluded\s+from\s+(?:that|the)\s+notice\s+and\s+objection|excludes\s+new\s+models/i.test(s) && !sub) sub = 'Exceptions apply';
    if (/ordinary\s+unsigned\s+accounts/i.test(s) && !sub) sub = 'Not asserted for unsigned accounts';
    return make(label, sub);
  }
}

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
    const ratingText = r ? r.label : s.rating;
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

function categoryNavData(row, peers) {
  if (!Array.isArray(peers) || peers.length < 2) return null;
  const idx = peers.findIndex((p) => p.id === row.id);
  if (idx < 0) return null;
  const nameCounts = new Map();
  for (const p of peers) nameCounts.set(p.name, (nameCounts.get(p.name) || 0) + 1);
  const labelFor = (p) => ((nameCounts.get(p.name) || 0) > 1 && p.surface ? `${p.name} (${p.surface})` : p.name);
  return {
    peers,
    idx,
    prev: idx > 0 ? peers[idx - 1] : null,
    next: idx < peers.length - 1 ? peers[idx + 1] : null,
    labelFor,
  };
}

function categoryRail(row, nav) {
  if (!nav) return '';
  const { peers, prev, next, labelFor } = nav;
  const catHref = `/?cat=${attr(row.category)}#directory`;
  const compareHref = `/compare?cat=${attr(row.category)}`;
  const options = peers.map((p) => {
    const r = RATING[p.rating]?.label ?? p.rating;
    const sel = p.id === row.id ? ' selected' : '';
    return `<option value="/p/${attr(p.id)}"${sel}>${escapeHtml(`${labelFor(p)} · ${r}`)}</option>`;
  }).join('\n        ');
  const prevLink = prev
    ? `<a class="cat-step" href="/p/${attr(prev.id)}" title="${attr(labelFor(prev))}">← ${escapeHtml(labelFor(prev))}</a>`
    : '<span class="cat-step cat-step-empty" aria-hidden="true"></span>';
  const nextLink = next
    ? `<a class="cat-step cat-step-next" href="/p/${attr(next.id)}" title="${attr(labelFor(next))}">${escapeHtml(labelFor(next))} →</a>`
    : '<span class="cat-step cat-step-empty" aria-hidden="true"></span>';
  return `<nav class="cat-rail" aria-label="Browse ${attr(row.categoryLabel)}">
      <p class="toc-title"><a href="${catHref}">In ${escapeHtml(row.categoryLabel)}</a> <span class="cat-rail-count">(${peers.length})</span></p>
      <label class="sr-only" for="catJump">Switch provider in ${escapeHtml(row.categoryLabel)}</label>
      <select class="cat-jump" id="catJump" onchange="if(this.value)window.location.href=this.value">
        ${options}
      </select>
      <div class="cat-steps">${prevLink}${nextLink}</div>
      <a class="cat-rail-compare" href="${compareHref}">Compare all ${escapeHtml(row.categoryLabel)} →</a>
    </nav>`;
}

function categoryFooterNav(row, nav) {
  if (!nav) return '';
  const { peers, idx, prev, next, labelFor } = nav;
  const catHref = `/?cat=${attr(row.category)}#directory`;
  const compareHref = `/compare?cat=${attr(row.category)}`;
  const card = (peer, dir) => {
    if (!peer) return '<div class="cat-card cat-card-empty" aria-hidden="true"></div>';
    const r = RATING[peer.rating];
    const cls = r ? peer.rating : 'unverified';
    const ratingLabel = r ? r.label : peer.rating;
    const eyebrow = dir === 'prev' ? `← Previous in ${row.categoryLabel}` : `Next in ${row.categoryLabel} →`;
    return `<a class="cat-card cat-card-${dir}" href="/p/${attr(peer.id)}">
        <span class="cat-card-kicker">${escapeHtml(eyebrow)}</span>
        <span class="cat-card-name">${escapeHtml(labelFor(peer))}</span>
        <span class="badge badge-${cls}">${escapeHtml(ratingLabel)}</span>
      </a>`;
  };
  let chipPeers = peers.filter((p) => p.id !== row.id);
  let truncated = false;
  if (peers.length > 16) {
    const start = Math.max(0, Math.min(idx - 4, peers.length - 9));
    chipPeers = peers.slice(start, start + 9).filter((p) => p.id !== row.id);
    truncated = true;
  }
  const chips = chipPeers.map((p) => {
    const cls = RATING[p.rating] ? p.rating : 'unverified';
    return `<a class="peer-chip" href="/p/${attr(p.id)}"><i class="peer-dot peer-dot-${cls}" aria-hidden="true"></i>${escapeHtml(labelFor(p))}</a>`;
  }).join('\n      ');
  const moreChip = truncated ? `<a class="peer-chip peer-chip-all" href="${catHref}">View all ${peers.length} →</a>` : '';
  return `<nav class="cat-nav" aria-label="More in ${attr(row.categoryLabel)}">
    <div class="cat-nav-head">
      <p class="toc-title">More in ${escapeHtml(row.categoryLabel)}</p>
      <div class="cat-nav-actions">
        <a href="${catHref}">All ${escapeHtml(row.categoryLabel)} (${peers.length})</a>
        <a href="${compareHref}">Compare table →</a>
      </div>
    </div>
    <div class="cat-cards">
      ${card(prev, 'prev')}
      ${card(next, 'next')}
    </div>
    <div class="peer-chips">
      ${chips}${moreChip ? `\n      ${moreChip}` : ''}
    </div>
  </nav>`;
}

// Dossier prose is stored as one string; split it into sentences and group
// them into short paragraphs so long overviews read as text, not a wall.
const ABBREV = /(?:\b(?:e\.g|i\.e|etc|Inc|Ltd|Pte|Co|Corp|vs|No|St|approx|fka|Mr|Ms|Dr|Art|Sec|cf)|\b[A-Z])\.$/;
function sentences(text) {
  const out = [];
  for (const part of String(text).split(/(?<=[.!?])\s+(?=["'(“]?[A-Z0-9])/)) {
    if (out.length && ABBREV.test(out[out.length - 1])) out[out.length - 1] += ` ${part}`;
    else out.push(part);
  }
  return out;
}

function proseHtml(text, { lead = false, max = 320, cls = '' } = {}) {
  const open = cls ? `<p class="${cls}">` : '<p>';
  const esc = (t) => escapeHtml(t).replace(/\b\d{4}-\d{2}-\d{2}\b/g, '<span class="nowrap">$&</span>');
  const list = sentences(text);
  const html = [];
  if (lead && list.length > 2) html.push(`<p class="lead">${esc(list.shift())}</p>`);
  let para = '';
  for (const s of list) {
    if (para && para.length + s.length > max) { html.push(`${open}${esc(para)}</p>`); para = s; }
    else para = para ? `${para} ${s}` : s;
  }
  if (para) html.push(`${open}${esc(para)}</p>`);
  return html.join('\n      ');
}

function topicSection(row, dossier) {
  const topics = evidenceTopics(row, dossier);
  return `<section class="brief-section" id="topics" aria-label="Evidence by topic">
    <div class="section-head"><h2>Evidence by topic</h2><span class="dossier-updated">Reviewed ${formatDate(reviewed)}</span></div>
    <p class="section-note">These labels describe what the documents establish. They do not change the privacy rating.</p>
    ${topics.map(({ field, title, claims }) => `<div id="${field}-evidence" class="evidence-topic">${claims.map(c => {
      const heading = c.scope ? `${title} · ${c.scope}` : title;
      const action = c.sources.some(s => s.quote) ? 'Read source clauses' : 'View documents';
      return `<article class="policy-claim">
        <h3>${escapeHtml(heading)} <span>${escapeHtml(c.label)}</span></h3>
        <p>${escapeHtml(c.reason)}</p>
        ${c.sources.length ? `<details><summary aria-label="${action} for ${attr(heading)}">${action} (${c.sources.length})</summary>
          ${c.sources.map(s => `<figure class="exhibit"><figcaption><a class="source-link" href="${attr(s.url)}">${escapeHtml(s.title)} ↗</a>${s.retrieved ? ` Retrieved ${escapeHtml(formatDate(s.retrieved))}` : ''}</figcaption>
            ${s.quote ? `<blockquote>${escapeHtml(s.quote)}</blockquote>` : ''}</figure>`).join('')}
        </details>` : ''}
      </article>`;
    }).join('')}</div>`).join('')}
  </section>`;
}

function dossierSummarySection(dossier) {
  if (!dossier?.summary) return '';
  const contact = dossier.corporate?.privacyContact;
  const sources = (dossier.sources ?? []).filter(s => s.status === 'active' && ['terms', 'privacy', 'dpa'].includes(s.role));
  return `<section class="dossier-summary" id="overview" aria-label="Deep dossier overview">
      <div class="section-head">
        <h2>Deep dossier overview</h2>
        <span class="dossier-updated">Updated ${escapeHtml(formatDate(dossier.lastUpdated))}</span>
      </div>
      <div class="prose">
      ${dossier.summary.split(/\n\n+/).map((p, i) => proseHtml(p, { lead: i === 0 })).join('\n      ')}
      ${contact ? `<p><strong>Privacy contact:</strong> ${escapeHtml(contact)}</p>` : ''}
      ${sources.length ? `<p>${sources.slice(0, 3).map(s => `<a class="source-link" href="${attr(s.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(s.title)} ↗</a>`).join(' · ')}</p>` : ''}
      </div>
    </section>`;
}

// The dossier's keyPoints, shown above the overview; they are what the
// one-pager cards print as "The short version".
function shortVersionSection(dossier) {
  const points = (dossier?.keyPoints ?? []).filter((p) => typeof p === 'string' && p.trim());
  if (!points.length) return '';
  return `<section class="short-version" id="short-version" aria-label="The short version">
      <h2>The short version</h2>
      <ol class="numbered">
        ${points.map((p) => `<li>${escapeHtml(p)}</li>`).join('\n        ')}
      </ol>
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
    const noticeLabel = subprocessorNoticeInfo(sp).label;
    if (noticeLabel) metaParts.push(noticeLabel);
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
      ${proseHtml(sp.summary, { cls: 'field-detail' })}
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
        ${proseHtml(c.summary, { cls: 'field-detail' })}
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
  // Exhibits are numbered in field order, so "Exhibit 1" is always the first training quote.
  const entries = EVIDENCE_FIELDS.flatMap((field) => evidence.filter((e) => e.field === field));
  const exhibits = entries.map((e, i) => {
    const heading = EVIDENCE_TITLE[e.field] ?? e.field;
    const quote = e.quote && e.quote.trim()
      ? `<blockquote>${escapeHtml(e.quote)}</blockquote>`
      : '<p class="evidence-empty">No verbatim quote — documents are silent on this field.</p>';
    return `<figure class="exhibit">
        <figcaption><span>Exhibit ${i + 1} · ${escapeHtml(heading)}</span><span>Retrieved ${escapeHtml(formatDate(e.retrieved))}</span></figcaption>
        ${quote}
        <div class="evidence-meta"><a class="source-link" href="${attr(e.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(e.url)}</a></div>
      </figure>`;
  }).join('\n      ');
  return `<section class="brief-section" id="evidence">
      <h2>Evidence</h2>
      <p class="section-note">Verbatim quotes from the provider's own documents, with the date we retrieved them.</p>
      ${exhibits}
    </section>`;
}

function glanceBox(row) {
  const sentences = plainEnglish(row);
  if (!sentences.length) return '';
  const items = sentences.map((s) => `<li>${escapeHtml(s)}</li>`).join('\n        ');
  return `<section class="brief-section" id="glance" aria-label="At a glance">
      <h2>At a glance</h2>
      <ol class="numbered">
        ${items}
      </ol>
    </section>`;
}

function head(row, meta) {
  const site = meta.site || SITE;
  const card = meta.ogCard || meta.directoryCard || DEFAULT_DIRECTORY_CARD;
  const canonical = `${site}/p/${row.id}`;
  // Search snippets answer the question people search for ("does X store data",
  // "X zero data retention"): training, retention and ZDR first, then the rating.
  const title = `${row.name} ${row.surface} privacy: training, data retention & ZDR | The Fine Print`;
  const answers = plainEnglish(row).slice(0, 3).map((s) => s.charAt(0).toLowerCase() + s.slice(1)).join('; ');
  const description = `${row.name} ${row.surface}: ${answers}. Rated ${RATING[row.rating]?.label ?? row.rating} from its own policies; verified ${formatDate(row.sourceDate)}, with sources.`;
  return `  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${attr(description)}" />
  <link rel="canonical" href="${attr(canonical)}" />
${socialMeta({
    title, description, canonical, site, type: 'article',
    imagePath: card.imagePath, imageAlt: card.imageAlt,
  })}
  <meta name="theme-color" content="#FBFAF7" />
  <link rel="alternate" type="text/markdown" href="/p/${attr(row.id)}.md" />
  <link rel="alternate" type="application/json" href="/api/v1/providers/${attr(row.id)}" />
  <link rel="describedby" href="/llms.txt" />
${FONTS}
  <script type="application/ld+json">${jsonLd(briefJsonLd(row, site))}</script>
  <script type="application/ld+json">${jsonLd({
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Directory', item: `${site}/` },
      { '@type': 'ListItem', position: 2, name: row.categoryLabel || row.category, item: `${site}/?cat=${encodeURIComponent(row.category || '')}` },
      { '@type': 'ListItem', position: 3, name: `${row.name} ${row.surface}`, item: canonical },
    ],
  })}</script>`;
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
    license: 'https://creativecommons.org/licenses/by-sa/4.0/',
    // Google validates the parent Dataset too, so it needs its own description.
    isPartOf: {
      '@type': 'Dataset',
      name: 'The Fine Print',
      alternateName: 'PrivacyWatch',
      description: 'Data privacy, retention, zero data retention and model-training policies for AI providers, with verbatim evidence quotes from their own documents.',
      url: `${site}/`,
      license: 'https://creativecommons.org/licenses/by-sa/4.0/',
      creator: { '@type': 'Organization', name: 'WyrdWerk', url: 'https://wyrdwerk.com' },
    },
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

// Fraunces (headlines), Inter Tight (text) and IBM Plex Mono (labels, data).
export const FONTS = `  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,700;9..144,800&family=IBM+Plex+Mono:wght@400;500;600&family=Inter+Tight:wght@400;500;600;700&display=swap" rel="stylesheet" />`;

// current: 'Directory', 'Compare' or 'API' marks that link as the page you are on.
export const header = (current = '') => {
  const link = (href, label) => `<a href="${href}"${label === current ? ' aria-current="page"' : ''}>${label}</a>`;
  return `<!-- HEADER -->
<header class="header">
  <div class="header-inner">
    <a href="/" class="logo"><span class="logo-wordmark">The Fine <span>Print</span></span></a>
    <div class="header-meta">
      <form class="global-search" role="search" action="/" method="get">
        <div class="global-search-box">
          <input type="search" name="q" class="global-search-input" placeholder="Search directory…" autocomplete="off" spellcheck="false" aria-label="Search directory" aria-expanded="false" aria-autocomplete="list" />
          <button type="submit" class="global-search-btn" aria-label="Search" title="Search directory">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
          </button>
        </div>
        <div class="global-search-results" role="listbox" aria-label="Directory matches" hidden></div>
      </form>
      ${link('/', 'Directory')}
      ${link('/compare', 'Compare')}
      ${link('/api-docs', 'API')}
      <a class="gh" href="https://github.com/thelaggingway/PrivacyWatch" target="_blank" rel="noopener">GitHub ↗</a>
      <button type="button" class="theme-toggle" id="themeToggle" aria-label="Switch to light mode" title="Switch theme">
        <svg class="icon-moon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M21 14.3A9 9 0 1 1 9.7 3 7 7 0 0 0 21 14.3z"/></svg>
        <svg class="icon-sun" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg>
      </button>
    </div>
  </div>
</header>`;
};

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
      ctx.fillStyle = '#FBFAF7';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      try { canvas.toBlob(function (blob) { blob ? resolve(blob) : reject(new Error('toBlob failed')); }, 'image/png'); }
      catch (err) { reject(err); }
    }).catch(function () { return svgBlob; });
  }

  // The page's CSP allows data: images but not blob: ones, so files become data URLs.
  function dataUrl(blob) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () { resolve(reader.result); };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }

  // An SVG drawn as an image loads no other files, so the print card's logo and
  // fonts are fetched here and written into the SVG as data URLs. A file that
  // fails to load is left as it was: the card then draws without the logo, or
  // in fallback fonts.
  function inlineFile(path) {
    return fetch(path, { credentials: 'same-origin' })
      .then(function (res) { if (!res.ok) throw new Error('HTTP ' + res.status); return res.blob(); })
      .then(dataUrl)
      .catch(function () { return path; });
  }

  function inlineAssets(svgBlob) {
    return svgBlob.text().then(function (text) {
      var re = /(\\/cards\\/[^"]+\\.png|\\/assets\\/fonts\\/[\\w.-]+\\.woff2)/g;
      var paths = (text.match(re) || []).filter(function (p, i, all) { return all.indexOf(p) === i; });
      if (!paths.length) return svgBlob;
      return Promise.all(paths.map(inlineFile)).then(function (urls) {
        paths.forEach(function (p, i) { text = text.split(p).join(urls[i]); });
        return new Blob([text], { type: 'image/svg+xml' });
      });
    }).catch(function () { return svgBlob; });
  }

  // The share card (foreignObject layout) is the fallback; the print card is drawn
  // onto the canvas because browsers taint canvases for foreignObject SVGs.
  function download(shape) {
    var base = 'thefineprint-' + id + '-' + shape;
    var share = '/cards/' + id + '-' + shape + '.svg';
    toggle.setAttribute('aria-busy', 'true');
    fetch('/cards/' + id + '-' + shape + '-print.svg', { credentials: 'same-origin' })
      .then(function (res) { if (res.ok) return res.blob().then(inlineAssets); return fetch(share, { credentials: 'same-origin' }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.blob(); }); })
      .then(function (svgBlob) {
        return dataUrl(svgBlob).then(function (url) {
          var img = new Image();
          img.onload = function () {
            toPng(img, svgBlob).then(function (blob) {
              save(blob, base + (blob.type === 'image/png' ? '.png' : '.svg'));
            });
          };
          img.onerror = function () { save(svgBlob, base + '.svg'); };
          img.src = url;
        });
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

// Marks the contents-list link of the section the reader is in.
const TOC_JS = `<script>
(function () {
  var root = document.documentElement;
  var headerEl = document.querySelector('.header');
  function syncOffset() {
    var h = headerEl ? headerEl.offsetHeight : 62;
    root.style.setProperty('--brief-anchor-offset', (h + 20) + 'px');
    return h;
  }
  syncOffset();
  if (window.ResizeObserver && headerEl) {
    new ResizeObserver(function () { syncOffset(); }).observe(headerEl);
  }
  window.addEventListener('resize', syncOffset);
  function alignHash() {
    if (!window.location.hash) return;
    var raw = window.location.hash.slice(1);
    var id = raw;
    try { id = decodeURIComponent(raw); } catch (e) { id = raw; }
    var target = id ? document.getElementById(id) : '';
    if (target) { syncOffset(); target.scrollIntoView({ block: 'start' }); }
  }
  window.addEventListener('load', alignHash);

  var links = Array.prototype.slice.call(document.querySelectorAll('.toc a'));
  if (!links.length || !('IntersectionObserver' in window)) return;
  var byId = {};
  links.forEach(function (a) { byId[a.getAttribute('href').slice(1)] = a; });
  function mark(id) {
    links.forEach(function (a) { a.setAttribute('aria-current', byId[id] === a ? 'true' : 'false'); });
  }
  var topBand = Math.max(72, syncOffset() - 12);
  var observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) { if (e.isIntersecting) mark(e.target.id); });
  }, { rootMargin: '-' + topBand + 'px 0px -65% 0px' });
  Object.keys(byId).forEach(function (id) {
    var el = document.getElementById(id);
    if (el) observer.observe(el);
  });
  mark(links[0].getAttribute('href').slice(1));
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
    if (meta) meta.setAttribute('content', currentTheme() === 'dark' ? '#111215' : '#FBFAF7');
  }
  sync();
  document.getElementById('themeToggle').addEventListener('click', function () {
    var theme = currentTheme() === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem('pw-theme', theme); } catch (_) { /* ignore */ }
    sync();
  });
})();
</script>
<script src="/assets/search.js" defer></script>`;

export const STYLE = `<style>
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

    :root {
      color-scheme: light;
      /* Mix palette (Data Desk type, Spec Sheet structure) — shared with compare.html and api-docs.html */
      --bg: #FBFAF7;
      --surface: #FFFFFF;
      --surface-hover: #F4F2ED;
      --border: #E3E1DB;
      --border-light: #EEECE7;
      --rule-strong: #15151A;
      --text-primary: #15151A;
      --text-secondary: #3C3C44;
      --text-muted: #62626A;
      --accent: #1D4E89;
      --accent-hover: #163D6C;
      --accent-faint: rgba(29,78,137,.08);
      --clean-text: #15803D;
      --guarded-text: #A16207;
      --caution-text: #C2410C;
      --high-risk-text: #B91C1C;
      --unverified-text: #62626A;
      --detail-bg: #F4F2ED;
      --notes-bg: #FBF5E6; --notes-border: #E9D9A8; --notes-text: #6B4E0A;
      --incident-bg: #FDF1F0; --incident-border: #F0C9C5; --incident-text: #8F1D1D;
      --input-bg: #FFFFFF;
      --font: 'Inter Tight', system-ui, -apple-system, sans-serif;
      --font-display: 'Fraunces', Georgia, serif;
      --font-mono: 'IBM Plex Mono', ui-monospace, monospace;
      --radius: 4px;
      --shadow-sm: none;
    }

    body { font-family: var(--font); background: var(--bg); color: var(--text-primary); font-size: 15px; line-height: 1.55; -webkit-font-smoothing: antialiased; }
    code { font-family: var(--font-mono); font-size: .9em; }

    /* ── MASTHEAD ── */
    .header { background: var(--surface); border-bottom: 1px solid var(--border); position: sticky; top: 0; z-index: 100; }
    .header-inner { max-width: 1160px; margin: 0 auto; padding: 0 32px; display: flex; align-items: center; justify-content: space-between; gap: 24px; height: 62px; }
    .logo { text-decoration: none; }
    .logo-wordmark { font-family: var(--font-display); font-size: 22px; font-weight: 800; color: var(--text-primary); letter-spacing: -.02em; }
    .logo-wordmark span { color: var(--accent); }
    .header-meta { font-size: 14px; color: var(--text-secondary); display: flex; align-items: center; gap: 22px; }
    .header-meta a { color: var(--text-secondary); text-decoration: none; }
    .header-meta a:hover { color: var(--accent); }
    .header-meta a[aria-current="page"] { color: var(--text-primary); font-weight: 600; text-decoration: underline 2px var(--accent); text-underline-offset: 8px; }
    .global-search { position: relative; display: flex; align-items: center; }
    .global-search-box { display: flex; align-items: center; border: 1px solid var(--border); border-radius: var(--radius); background: var(--input-bg, var(--bg)); overflow: hidden; transition: border-color .15s; }
    .global-search-box:focus-within { border-color: var(--accent); box-shadow: 0 0 0 2px var(--accent-faint, rgba(29,78,137,.12)); }
    .global-search-input { width: 176px; padding: 6px 8px 6px 10px; border: 0; background: transparent; color: var(--text-primary); font: inherit; font-size: 13.5px; outline: none; transition: width .15s; }
    .global-search-input:focus { width: 224px; }
    .global-search-input::placeholder { color: var(--text-muted); }
    .global-search-btn { display: inline-flex; align-items: center; justify-content: center; width: 32px; height: 32px; border: 0; border-left: 1px solid var(--border); background: transparent; color: var(--text-secondary); cursor: pointer; flex: none; }
    .global-search-btn:hover { color: var(--accent); background: var(--surface-hover, rgba(0,0,0,.04)); }
    .global-search-btn:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; }
    .global-search-results { position: absolute; top: calc(100% + 6px); right: 0; width: min(440px, calc(100vw - 24px)); max-height: 70vh; overflow-y: auto; background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius); box-shadow: 0 12px 32px rgba(0,0,0,.14); z-index: 200; }
    .global-search-results[hidden] { display: none; }
    .gs-item { display: flex; flex-direction: column; gap: 3px; padding: 9px 12px; text-decoration: none; color: var(--text-primary); border-bottom: 1px solid var(--border-light, var(--border)); }
    .gs-item:hover, .gs-item.is-active { background: var(--surface-hover, rgba(0,0,0,.04)); color: var(--text-primary); }
    .gs-row { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; }
    .gs-title { font-size: 13.5px; min-width: 0; }
    .gs-title strong { font-weight: 600; color: var(--text-primary); }
    .gs-surface { color: var(--text-secondary); font-size: 12.5px; }
    .gs-meta { display: inline-flex; align-items: center; gap: 6px; flex: none; }
    .gs-cat { font-family: var(--font-mono); font-size: 10px; text-transform: uppercase; letter-spacing: .05em; color: var(--text-muted); }
    .gs-item .badge { display: inline-flex; align-items: center; padding: 1px 6px; border-radius: var(--radius); border: 1px solid currentColor; font-family: var(--font-mono); font-size: 10px; font-weight: 600; text-transform: uppercase; letter-spacing: .06em; line-height: 1.5; }
    .gs-item .badge-clean { color: var(--clean-text); } .gs-item .badge-guarded { color: var(--guarded-text); } .gs-item .badge-caution { color: var(--caution-text); } .gs-item .badge-high-risk { color: var(--high-risk-text); } .gs-item .badge-unverified { color: var(--unverified-text); }
    .gs-snip { font-size: 12px; color: var(--text-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .gs-footer { font-size: 12.5px; font-weight: 600; color: var(--accent); border-bottom: 0; background: var(--bg); }
    .gs-footer:hover, .gs-footer.is-active { color: var(--accent); }
    .gs-empty { padding: 12px; font-size: 13px; color: var(--text-secondary); border-bottom: 1px solid var(--border); }
    .theme-toggle {
      display: inline-flex; align-items: center; justify-content: center;
      flex: 0 0 34px; width: 34px; height: 34px; min-width: 34px;
      border-radius: var(--radius); border: 1px solid var(--border);
      background: var(--surface); color: var(--text-primary); cursor: pointer;
    }
    .theme-toggle:hover { border-color: var(--accent); color: var(--accent); }
    .theme-toggle:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
    .theme-toggle .icon-sun, html[data-theme="dark"] .theme-toggle .icon-moon { display: none; }
    html[data-theme="dark"] .theme-toggle .icon-sun { display: block; }

    /* ── LAYOUT ── */
    .wrap { max-width: 1160px; margin: 0 auto; padding: 36px 32px 56px; }
    .kicker, .crumb { font-family: var(--font-mono); font-size: 11px; text-transform: uppercase; letter-spacing: .08em; color: var(--text-muted); }
    .crumb a { color: var(--text-muted); text-decoration: none; }
    .crumb a:hover { color: var(--accent); }

    .brief-head { display: flex; align-items: flex-end; gap: 18px; flex-wrap: wrap; margin-top: 18px; padding-bottom: 18px; border-bottom: 1.5px solid var(--rule-strong); }
    .brief-head .card-menu { flex: none; }
    .brief-logo { width: 52px; height: 52px; border-radius: 8px; flex-shrink: 0; align-self: center; }
    .brief-title { min-width: 0; }
    .brief-title h1 { font-family: var(--font-display); font-size: 46px; font-weight: 700; line-height: 1; letter-spacing: -.03em; margin-top: 6px; }
    .brief-sub { margin-top: 12px; display: flex; align-items: center; gap: 10px; flex-wrap: wrap; font-size: 13px; color: var(--text-secondary); }
    .brief-cat-link { color: var(--text-secondary); text-decoration: none; border-bottom: 1px dashed var(--border); }
    .brief-cat-link:hover { color: var(--accent); border-bottom-color: var(--accent); }

    /* Ratings are outlined stamps; the colour carries the rating in every view. */
    .badge { display: inline-flex; align-items: center; gap: 4px; padding: 2px 7px; border: 1.5px solid currentColor; border-radius: var(--radius); font-family: var(--font-mono); font-size: 10.5px; font-weight: 600; letter-spacing: .07em; text-transform: uppercase; line-height: 1.35; white-space: nowrap; color: var(--text-muted); background: transparent; }
    .badge-clean { color: var(--clean-text); }
    .badge-guarded { color: var(--guarded-text); }
    .badge-caution { color: var(--caution-text); }
    .badge-high-risk { color: var(--high-risk-text); }
    .badge-unverified { color: var(--unverified-text); }
    .badge-api, .badge-consumer { color: var(--text-secondary); border-width: 1px; }
    .brief-sub .badge-api, .brief-sub .badge-consumer { white-space: normal; overflow-wrap: anywhere; max-width: 100%; line-height: 1.4; text-align: left; }
    .badge-dossier { color: var(--accent); border-width: 1px; }
    .brief-sub .badge-rating { font-size: 12.5px; padding: 4px 10px; }
    .incident-flag { font-family: var(--font-mono); font-size: 10.5px; font-weight: 600; letter-spacing: .07em; text-transform: uppercase; color: var(--high-risk-text); cursor: help; white-space: nowrap; }

    .sibling-bar { margin-top: 18px; display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
    .sibling-label { font-family: var(--font-mono); font-size: 11px; text-transform: uppercase; letter-spacing: .08em; color: var(--text-muted); white-space: nowrap; }
    .sibling-pills { display: flex; flex-wrap: wrap; border: 1.5px solid var(--rule-strong); border-radius: var(--radius); overflow: hidden; }
    .sibling-pill { display: inline-flex; align-items: center; gap: 8px; padding: 7px 14px; border-right: 1.5px solid var(--rule-strong); background: var(--surface); color: var(--text-primary); font-size: 13.5px; text-decoration: none; }
    .sibling-pill:last-child { border-right: 0; }
    .sibling-pill:hover { background: var(--surface-hover); }
    .sibling-pill.sibling-active { background: var(--text-primary); color: var(--bg); }
    .sibling-meta { font-size: 12px; opacity: .8; }

    .brief-grid { display: grid; grid-template-columns: 196px minmax(0, 1fr); gap: 56px; margin-top: 32px; }
    .brief-rail { position: sticky; top: 92px; align-self: start; display: grid; gap: 24px; }
    .toc-title { font-family: var(--font-mono); font-size: 11px; text-transform: uppercase; letter-spacing: .08em; color: var(--text-muted); margin-bottom: 10px; }
    .toc-title a { color: inherit; text-decoration: none; }
    .toc-title a:hover { color: var(--accent); }
    .toc ol { list-style: none; counter-reset: toc; display: grid; gap: 8px; }
    .toc li { counter-increment: toc; }
    .toc a { display: block; padding-left: 11px; border-left: 3px solid transparent; font-family: var(--font-mono); font-size: 12px; color: var(--text-muted); text-decoration: none; line-height: 1.4; }
    .toc a::before { content: counter(toc, decimal-leading-zero) " "; }
    .toc a:hover { color: var(--accent); }
    .toc a[aria-current="true"] { border-left-color: var(--accent); color: var(--text-primary); font-weight: 600; }
    .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
    .cat-rail { padding-top: 18px; border-top: 1px solid var(--border); display: grid; grid-template-columns: minmax(0, 1fr); gap: 10px; min-width: 0; }
    .cat-rail .toc-title { margin-bottom: 0; }
    .cat-rail-count { font-weight: 400; opacity: .8; }
    .cat-jump { width: 100%; padding: 6px 8px; border: 1px solid var(--border); border-radius: var(--radius); background: var(--input-bg, var(--surface)); color: var(--text-primary); font-family: var(--font-mono); font-size: 11.5px; cursor: pointer; }
    .cat-jump:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
    .cat-steps { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 8px; }
    .cat-step { font-family: var(--font-mono); font-size: 11.5px; color: var(--text-secondary); text-decoration: none; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .cat-step:hover { color: var(--accent); }
    .cat-step-next { text-align: right; }
    .cat-rail-compare { font-family: var(--font-mono); font-size: 11.5px; color: var(--accent); text-decoration: none; }
    .cat-rail-compare:hover { text-decoration: underline; }
    .cat-nav { margin-top: 36px; padding-top: 22px; border-top: 1.5px solid var(--rule-strong); display: grid; gap: 14px; }
    .cat-nav-head { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
    .cat-nav-head .toc-title { margin-bottom: 0; }
    .cat-nav-actions { display: flex; gap: 14px; flex-wrap: wrap; font-family: var(--font-mono); font-size: 11.5px; }
    .cat-nav-actions a { color: var(--accent); text-decoration: none; }
    .cat-nav-actions a:hover { text-decoration: underline; }
    .cat-cards { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
    .cat-card { display: flex; flex-direction: column; align-items: flex-start; gap: 6px; padding: 12px 14px; border: 1px solid var(--border); border-radius: var(--radius); background: var(--surface); color: var(--text-primary); text-decoration: none; }
    .cat-card:hover { border-color: var(--accent); background: var(--surface-hover); }
    .cat-card-next { align-items: flex-end; text-align: right; }
    .cat-card-empty { visibility: hidden; pointer-events: none; }
    .cat-card-kicker { font-family: var(--font-mono); font-size: 10.5px; text-transform: uppercase; letter-spacing: .07em; color: var(--text-muted); }
    .cat-card-name { font-size: 15px; font-weight: 600; color: var(--text-primary); }
    .peer-chips { display: flex; flex-wrap: wrap; gap: 7px; }
    .peer-chip { display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border: 1px solid var(--border); border-radius: var(--radius); background: var(--surface); color: var(--text-secondary); font-size: 12.5px; text-decoration: none; }
    .peer-chip:hover { border-color: var(--accent); color: var(--text-primary); }
    .peer-chip-all { font-family: var(--font-mono); font-size: 11.5px; color: var(--accent); border-color: var(--accent); }
    .peer-dot { width: 7px; height: 7px; border-radius: 50%; flex-shrink: 0; background: var(--unverified-text); }
    .peer-dot-clean { background: var(--clean-text); }
    .peer-dot-guarded { background: var(--guarded-text); }
    .peer-dot-caution { background: var(--caution-text); }
    .peer-dot-high-risk { background: var(--high-risk-text); }
    .brief-main { min-width: 0; counter-reset: sec; }

    .card-menu { margin-left: auto; position: relative; }
    .card-menu-toggle { display: inline-flex; align-items: center; gap: 6px; padding: 7px 12px; border-radius: var(--radius); border: 1.5px solid var(--rule-strong); background: var(--surface); color: var(--text-primary); font-family: var(--font-mono); font-size: 11px; font-weight: 500; letter-spacing: .06em; text-transform: uppercase; cursor: pointer; white-space: nowrap; }
    .card-menu-toggle:hover, .card-menu-toggle[aria-expanded="true"] { border-color: var(--accent); color: var(--accent); background: var(--accent-faint); }
    .card-menu-toggle:focus-visible, .card-menu-item:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
    .card-menu-toggle[aria-busy="true"] { opacity: .7; cursor: progress; }
    .card-menu-list { position: absolute; right: 0; top: calc(100% + 4px); z-index: 20; min-width: 190px; padding: 4px; background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius); box-shadow: 0 6px 18px rgba(13,23,37,.12); }
    .card-menu-list[hidden] { display: none; }
    .card-menu-item { display: flex; justify-content: space-between; align-items: baseline; gap: 16px; width: 100%; padding: 7px 9px; border: 0; border-radius: 4px; background: transparent; color: var(--text-primary); font: inherit; font-size: 13px; text-align: left; cursor: pointer; }
    .card-menu-item:hover { background: var(--accent-faint); color: var(--accent); }
    .card-menu-detail { font-size: 11px; color: var(--text-muted); font-variant-numeric: tabular-nums; }

    /* Numbered rows: the short version and the plain-English glance */
    .numbered { list-style: none; counter-reset: n; }
    .numbered li { counter-increment: n; display: grid; grid-template-columns: 36px minmax(0, 1fr); padding: 10px 0; border-bottom: 1px solid var(--border); font-size: 15px; line-height: 1.55; color: var(--text-primary); }
    .numbered li::before { content: counter(n, decimal-leading-zero); font-family: var(--font-mono); font-size: 11px; color: var(--text-muted); padding-top: 4px; }

    .dossier-updated { font-family: var(--font-mono); font-size: 11px; color: var(--text-muted); text-transform: uppercase; letter-spacing: .06em; }
    .prose { padding-top: 14px; max-width: 68ch; overflow-wrap: anywhere; }
    .evidence-topic { scroll-margin-top: var(--brief-anchor-offset, 84px); overflow-wrap: anywhere; }
    .policy-claim { margin: 20px 0; padding-left: 16px; border-left: 3px solid var(--accent); }
    .brief-section .policy-claim h3 { display: flex; flex-wrap: wrap; gap: 4px 16px; align-items: baseline; font: inherit; font-size: 18px; font-weight: 600; text-transform: none; letter-spacing: normal; color: var(--text-primary); }
    .policy-claim h3 span { font: 500 12px/1.5 var(--font-mono); color: var(--accent); }
    .policy-claim p { max-width: 72ch; margin: 6px 0; line-height: 1.55; }
    .policy-claim summary { cursor: pointer; color: var(--accent); font-weight: 600; padding: 4px 0; }
    .policy-claim summary:focus-visible { outline: 2px solid var(--accent); outline-offset: 3px; }
    .policy-claim summary:hover { text-decoration: underline; }
    .prose p { font-size: 15.5px; color: var(--text-primary); line-height: 1.7; }
    .prose p + p { margin-top: 14px; }
    .prose .lead { font-family: var(--font-display); font-size: 21px; font-weight: 500; line-height: 1.4; letter-spacing: -.01em; padding-left: 16px; border-left: 3px solid var(--accent); margin-bottom: 18px; }
    .field-detail + .field-detail { margin-top: 8px; }
    .nowrap { white-space: nowrap; }

    .table-wrap { overflow-x: auto; border-top: 1.5px solid var(--rule-strong); background: transparent; }
    .dossier-table { width: 100%; border-collapse: collapse; font-size: 13.5px; }
    .dossier-table th, .dossier-table td { padding: 10px 12px 10px 0; text-align: left; vertical-align: top; border-bottom: 1px solid var(--border); line-height: 1.45; }
    .dossier-table thead th { font-family: var(--font-mono); font-size: 10.5px; font-weight: 500; text-transform: uppercase; letter-spacing: .07em; color: var(--text-muted); background: transparent; border-bottom: 1.5px solid var(--rule-strong); white-space: nowrap; }
    .dossier-table tbody tr:last-child th, .dossier-table tbody tr:last-child td { border-bottom: none; }
    .dossier-table tbody th { font-weight: 600; color: var(--text-primary); min-width: 170px; }
    .dossier-table tbody td { color: var(--text-secondary); }
    .matrix-link { color: var(--accent); text-decoration: none; font-weight: 600; }
    .matrix-link:hover { text-decoration: underline; }
    .matrix-note { font-size: 11.5px; font-weight: 400; color: var(--text-muted); margin-top: 3px; line-height: 1.4; }

    .gap-list { list-style: none; display: grid; gap: 10px; padding-top: 12px; }
    .gap-card { padding: 12px 14px; background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius); }
    .gap-card.gap-conflict { border-left: 3px solid var(--high-risk-text); }
    .gap-card.gap-gap { border-left: 3px solid var(--caution-text); }
    .gap-card.gap-carve-out { border-left: 3px solid var(--guarded-text); }
    .gap-card.gap-term { border-left: 3px solid var(--text-muted); }
    .gap-head { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 6px; }
    .gap-topic { font-size: 14.5px; font-weight: 600; color: var(--text-primary); }
    .gap-card p { font-size: 14px; color: var(--text-secondary); line-height: 1.55; margin-bottom: 6px; }
    .gap-links { font-size: 11px; color: var(--text-muted); margin-top: 4px; }

    .sp-head { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin: 12px 0 8px; }
    .sp-meta { font-size: 13px; color: var(--text-muted); }
    .vendor-chips { display: flex; flex-wrap: wrap; gap: 6px; margin: 10px 0 14px; }
    .vendor-chip { font-size: 12px; color: var(--text-secondary); background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius); padding: 2px 8px; }

    .change-list { list-style: none; }
    .change-item { display: grid; grid-template-columns: 130px minmax(0, 1fr); gap: 4px 18px; padding: 14px 0; border-bottom: 1px solid var(--border); }
    .change-item > * { grid-column: 2; }
    .change-head { grid-column: 1; grid-row: 1 / span 6; display: flex; flex-direction: column; gap: 6px; align-items: flex-start; }
    .change-date { font-family: var(--font-mono); font-size: 12px; font-weight: 500; color: var(--text-primary); }
    .change-compared { font-family: var(--font-mono); font-size: 11px; color: var(--text-muted); }
    .change-title { font-size: 15px; font-weight: 600; color: var(--text-primary); }
    .change-quote { margin-top: 8px; }
    .quote-label { font-family: var(--font-mono); font-size: 10.5px; color: var(--text-muted); margin-bottom: 3px; text-transform: uppercase; letter-spacing: .07em; }

    .kv-grid { display: grid; grid-template-columns: 190px minmax(0, 1fr); }
    .kv-item { display: contents; }
    .kv-item dt, .kv-item dd { padding: 11px 0; border-bottom: 1px solid var(--border); }
    .kv-item dt { font-family: var(--font-mono); font-size: 10.5px; text-transform: uppercase; letter-spacing: .07em; color: var(--text-muted); padding-top: 14px; }
    .kv-item dd { font-size: 14.5px; color: var(--text-primary); line-height: 1.5; }

    .method-pill { display: inline-block; font-family: var(--font-mono); font-size: 10.5px; padding: 1px 6px; border-radius: var(--radius); border: 1px solid var(--border); color: var(--text-secondary); white-space: nowrap; }
    .col-nowrap { white-space: nowrap; }

    /* Sections: numbered serif headings over a heavy rule */
    :is(.brief-section, .short-version, .dossier-summary) { margin-bottom: 40px; scroll-margin-top: var(--brief-anchor-offset, 84px); }
    :is(.brief-section, .short-version, .dossier-summary) > h2, .section-head > h2 { font-family: var(--font-display); font-size: 24px; font-weight: 700; letter-spacing: -.01em; line-height: 1.2; display: flex; align-items: baseline; gap: 12px; }
    :is(.brief-section, .short-version, .dossier-summary) > h2::before, .section-head > h2::before { counter-increment: sec; content: counter(sec, decimal-leading-zero); font-family: var(--font-mono); font-size: 11px; font-weight: 500; color: var(--text-muted); letter-spacing: .06em; }
    :is(.brief-section, .short-version, .dossier-summary) > h2, .section-head { padding-bottom: 9px; border-bottom: 1.5px solid var(--rule-strong); }
    .section-head { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
    .brief-section h3 { font-family: var(--font-mono); font-size: 11px; font-weight: 500; text-transform: uppercase; letter-spacing: .07em; color: var(--text-muted); margin: 18px 0 6px; }
    .field-label { font-size: 15px; font-weight: 600; color: var(--text-primary); margin-bottom: 4px; overflow-wrap: anywhere; }
    .field-detail { font-size: 14.5px; color: var(--text-secondary); line-height: 1.6; max-width: 72ch; overflow-wrap: anywhere; }
    .section-note { font-size: 13px; color: var(--text-muted); margin: 10px 0 4px; }

    /* Spec table: field name on the left, finding on the right */
    .spec { display: grid; grid-template-columns: 190px minmax(0, 1fr); }
    .spec dt, .spec dd { padding: 13px 0; border-bottom: 1px solid var(--border); }
    .spec dt { font-family: var(--font-mono); font-size: 10.5px; text-transform: uppercase; letter-spacing: .07em; color: var(--text-muted); padding-top: 16px; }

    .compliance-list { list-style: none; }
    .compliance-list li { display: grid; grid-template-columns: 190px minmax(0, 1fr); padding: 11px 0; border-bottom: 1px solid var(--border); font-size: 14.5px; color: var(--text-secondary); }
    .compliance-key { font-family: var(--font-mono); font-size: 10.5px; text-transform: uppercase; letter-spacing: .07em; color: var(--text-muted); padding-top: 3px; }

    .incident-list { list-style: none; display: grid; gap: 12px; padding-top: 12px; }
    .incident-item { padding: 12px 14px; background: var(--incident-bg); border: 1px solid var(--incident-border); border-radius: var(--radius); }
    .incident-head { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 6px; }
    .incident-date { font-size: 12px; font-weight: 700; color: var(--incident-text); }
    .incident-type { font-size: 12px; color: var(--incident-text); text-transform: capitalize; }
    .incident-item p { font-size: 13px; color: var(--incident-text); line-height: 1.55; margin-bottom: 6px; }
    .incident-background { margin-top: 10px; font-size: 12px; color: var(--text-secondary); line-height: 1.55; }

    /* Evidence: each quote is a numbered exhibit with its source and date */
    .exhibit { margin-top: 14px; border: 1.5px solid var(--rule-strong); border-radius: var(--radius); background: var(--surface); overflow: hidden; }
    .exhibit figcaption { display: flex; justify-content: space-between; gap: 12px; flex-wrap: wrap; padding: 7px 12px; border-bottom: 1.5px solid var(--rule-strong); font-family: var(--font-mono); font-size: 10.5px; text-transform: uppercase; letter-spacing: .07em; color: var(--text-primary); }
    .exhibit blockquote { margin: 0; padding: 12px 14px 6px; border: 0; background: none; font-size: 15px; color: var(--text-primary); }
    .exhibit .evidence-meta, .exhibit .evidence-empty { padding: 0 14px 11px; }
    .exhibit .evidence-empty { padding-top: 12px; }
    blockquote { margin: 0 0 4px; padding: 10px 14px; border-left: 3px solid var(--accent); background: var(--surface); border-radius: 0 var(--radius) var(--radius) 0; font-size: 14px; color: var(--text-secondary); line-height: 1.6; overflow-wrap: anywhere; }
    .evidence-meta { font-family: var(--font-mono); font-size: 11px; color: var(--text-muted); word-break: break-word; }
    .evidence-empty { font-size: 13px; color: var(--text-muted); font-style: italic; margin-bottom: 4px; }

    .source-link { color: var(--accent); font-size: 12px; text-decoration: none; word-break: break-word; }
    .source-link:hover { text-decoration: underline; }

    .brief-notes { margin-bottom: 32px; padding: 12px 14px; background: var(--notes-bg); border: 1px solid var(--notes-border); border-radius: var(--radius); font-size: 13.5px; color: var(--notes-text); line-height: 1.55; overflow-wrap: anywhere; }

    .brief-meta { padding-top: 14px; border-top: 1.5px solid var(--rule-strong); font-size: 13px; color: var(--text-muted); display: grid; gap: 6px; }
    .brief-meta .links { display: flex; gap: 14px; flex-wrap: wrap; }
    .not-legal { margin-top: 20px; font-size: 13px; color: var(--text-muted); }

    footer { border-top: 1px solid var(--border); background: var(--surface); }
    .footer-inner { max-width: 1160px; margin: 0 auto; padding: 20px 32px; font-size: 13px; color: var(--text-muted); }
    .footer-inner a { color: var(--text-muted); text-decoration: none; }
    .footer-inner a:hover { color: var(--accent); }

    /* ── DARK MODE ── */
    html[data-theme="dark"] {
      color-scheme: dark;
      --bg: #111215;
      --surface: #1A1B1F;
      --surface-hover: #222329;
      --border: #2E2F35;
      --border-light: #222329;
      --rule-strong: #E9E7E1;
      --text-primary: #EEECE7;
      --text-secondary: #C4C2BB;
      --text-muted: #9D9B93;
      --accent: #8DB4F0;
      --accent-hover: #A9C6F4;
      --accent-faint: rgba(141,180,240,.12);
      --clean-text: #5CC98A;
      --guarded-text: #E2B547;
      --caution-text: #F0915A;
      --high-risk-text: #F28B82;
      --unverified-text: #9D9B93;
      --detail-bg: #1A1B1F;
      --notes-bg: #2A2414; --notes-border: #4A3E1C; --notes-text: #E9CF86;
      --incident-bg: #2A1617; --incident-border: #5A2A2A; --incident-text: #F4A9A2;
      --input-bg: #1A1B1F;
    }

    html[data-theme="dark"] .brief-logo { background: #F4F2EC; padding: 6px; }
    @media (prefers-color-scheme: dark) {
      html:not([data-theme]) .brief-logo { background: #F4F2EC; padding: 6px; }
      html:not([data-theme]) {
        color-scheme: dark;
        --bg: #111215;
        --surface: #1A1B1F;
        --surface-hover: #222329;
        --border: #2E2F35;
        --border-light: #222329;
        --rule-strong: #E9E7E1;
        --text-primary: #EEECE7;
        --text-secondary: #C4C2BB;
        --text-muted: #9D9B93;
        --accent: #8DB4F0;
        --accent-hover: #A9C6F4;
        --accent-faint: rgba(141,180,240,.12);
        --clean-text: #5CC98A;
        --guarded-text: #E2B547;
        --caution-text: #F0915A;
        --high-risk-text: #F28B82;
        --unverified-text: #9D9B93;
        --detail-bg: #1A1B1F;
        --notes-bg: #2A2414; --notes-border: #4A3E1C; --notes-text: #E9CF86;
        --incident-bg: #2A1617; --incident-border: #5A2A2A; --incident-text: #F4A9A2;
        --input-bg: #1A1B1F;
      }
    }

    @media (max-width: 900px) {
      .brief-grid { grid-template-columns: minmax(0, 1fr); gap: 20px; margin-top: 24px; }
      .brief-rail { position: static; gap: 16px; grid-template-columns: minmax(0, 1fr); min-width: 0; }
      .toc { min-width: 0; }
      .toc ol { display: flex; gap: 6px; overflow-x: auto; padding-bottom: 4px; }
      .toc a { border: 1px solid var(--border); border-radius: var(--radius); padding: 4px 9px; white-space: nowrap; }
      .toc a[aria-current="true"] { border-color: var(--accent); }
    }

    @media (max-width: 900px) {
      .global-search-input { width: 136px; }
      .global-search-input:focus { width: 168px; }
    }

    @media (max-width: 640px) {
      .header-inner, .wrap, .footer-inner { padding-left: 18px; padding-right: 18px; }
      .header-inner { height: auto; padding-top: 10px; padding-bottom: 10px; flex-wrap: wrap; gap: 8px 12px; }
      .logo { order: 1; margin-right: auto; }
      .logo-wordmark { font-size: 20px; white-space: nowrap; }
      .header-meta { display: contents; }
      .header-meta > a, .header-meta > .theme-toggle { order: 2; }
      .header-meta a[href="/"], .header-meta .gh { display: none; }
      .global-search { order: 3; flex: 1 0 100%; width: 100%; }
      .global-search-box { width: 100%; }
      .global-search-input, .global-search-input:focus { flex: 1 1 auto; width: auto; font-size: 14px; padding: 7px 8px 7px 10px; }
      .global-search-btn { width: 34px; height: 34px; }
      .global-search-results { left: 0; right: 0; width: 100%; }
      .wrap { padding-top: 22px; }
      .brief-title h1 { font-size: 32px; }
      .brief-head .card-menu { margin-left: 0; min-width: 190px; }
      .card-menu-list { left: 0; right: auto; }
      .spec, .kv-grid { grid-template-columns: minmax(0, 1fr); }
      .spec dt, .kv-item dt { border-bottom: 0; padding-bottom: 0; }
      .compliance-list li { grid-template-columns: minmax(0, 1fr); gap: 4px; }
      .change-item { grid-template-columns: minmax(0, 1fr); }
      .change-item > *, .change-head { grid-column: 1; grid-row: auto; flex-direction: row; }
      .sibling-pills { flex-direction: column; width: 100%; }
      .sibling-pill { border-right: 0; border-bottom: 1.5px solid var(--rule-strong); }
      .sibling-pill:last-child { border-bottom: 0; }
      .cat-cards { grid-template-columns: minmax(0, 1fr); }
      .cat-card-empty { display: none; }
      .cat-card-next { align-items: flex-start; text-align: left; }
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
  // Each section with its short contents-list label; empty sections drop out of both.
  const sections = [
    ['glance', 'At a glance', glanceBox(row)],
    ['topics', 'Evidence by topic', topicSection(row, dossier)],
    ['short-version', 'Short version', shortVersionSection(dossier)],
    ['overview', 'Overview', dossierSummarySection(dossier)],
    ['details', 'Policy details', detailsSection(row)],
    ['rights', 'Content & IP rights', rightsSection(row)],
    ['compliance', 'Compliance', complianceSection(row)],
    ['incidents', 'Incidents', incidentsSection(row)],
    ['matrix', 'Tier matrix', matrixSection(dossier)],
    ['contract-gaps', 'Contract gaps', contractGapsSection(dossier)],
    ['subprocessors', 'Subprocessors', subprocessorsSection(dossier)],
    ['changelog', 'Policy changes', changelogSection(dossier)],
    ['corporate', 'Legal entity', corporateSection(dossier)],
    ['sources', 'Tracked sources', trackedSourcesSection(dossier)],
    ['evidence', 'Evidence', evidenceSection(row)],
  ].filter(([, , html]) => html);

  const catNav = categoryNavData(row, meta.categoryPeers);
  const catHref = `/?cat=${attr(row.category)}#directory`;
  const compareCatHref = `/compare?cat=${attr(row.category)}`;

  return `<body>
${header('Directory')}

<main class="wrap">
  <nav class="crumb" aria-label="Breadcrumb"><a href="/">Directory</a> / <a href="${catHref}">${escapeHtml(row.categoryLabel)}</a> / <span aria-current="page">${escapeHtml(row.name)}</span></nav>

  <div class="brief-head">
    ${logoHtml(row)}
    <div class="brief-title">
      <p class="kicker">Provider brief · last verified ${escapeHtml(formatDate(row.sourceDate))}</p>
      <h1>${escapeHtml(row.name)}</h1>
      <div class="brief-sub">
        <span class="badge ${surfaceClass}">${escapeHtml(row.surface)}</span>
        <a class="brief-cat-link" href="${catHref}">${escapeHtml(row.categoryLabel)}</a>
        ${ratingBadge(row)}
        ${dossierBadge}
      </div>
    </div>
    ${cardMenu(row)}
  </div>

  ${row.clientOnly ? '<p class="section-note"><strong>Does the tool vendor keep your content?</strong> We assume your model provider has zero data retention (ZDR) enabled. ZDR here covers prompts, code, files and responses. History on your own device or server does not count. We report usage metadata separately.</p>' : ''}
  ${siblingSwitcher(row, meta.siblings)}

  <div class="brief-grid">
    <aside class="brief-rail">
      <nav class="toc" aria-label="On this page">
        <p class="toc-title">On this page</p>
        <ol>
          ${sections.map(([sid, label]) => `<li><a href="#${sid}">${escapeHtml(label)}</a></li>`).join('\n          ')}
        </ol>
      </nav>
      ${categoryRail(row, catNav)}
    </aside>
    <div class="brief-main">
  ${sections.map(([, , html]) => html).join('\n\n  ')}

  ${notes}

  ${categoryFooterNav(row, catNav)}

  <div class="brief-meta">
    <div><strong>Last verified:</strong> ${escapeHtml(formatDate(row.sourceDate))}</div>
    <div class="links">
      <a class="source-link" href="/">Back to tracker</a>
      <a class="source-link" href="${catHref}">All ${escapeHtml(row.categoryLabel)}</a>
      <a class="source-link" href="${compareCatHref}">Compare ${escapeHtml(row.categoryLabel)}</a>
      <a class="source-link" href="/api/v1/providers/${id}">JSON ↗</a>
      <a class="source-link" href="${attr(row.sourceUrl)}" target="_blank" rel="noopener noreferrer">Official source ↗</a>
      ${row.privacyUrl ? `<a class="source-link" href="${attr(row.privacyUrl)}" target="_blank" rel="noopener noreferrer">Privacy policy ↗</a>` : ''}
    </div>
    ${related}
  </div>

  <p class="not-legal">Not legal advice. This is a good-faith summary of public documents; policies change, so always verify with the primary sources linked above.</p>
    </div>
  </div>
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
${TOC_JS}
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
  urls.push(`  <url>\n    <loc>${escapeHtml(site)}/compare/custom</loc>\n    <lastmod>${escapeHtml(rootLastmod)}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.7</priority>\n  </url>`);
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
