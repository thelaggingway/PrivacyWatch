// Site-level pages generated at build. Pure functions: rows in, strings out. No I/O.
//
// - renderHome: the Directory home page (one line per provider family, grouped by
//   category), static HTML so agents read it without running JavaScript.
// - renderLlmsTxt: /llms.txt (https://llmstxt.org) — a hand-written intro plus a
//   generated list of every surface, linking to its Markdown brief.
// - renderBriefMarkdown: /p/{id}.md — the Markdown twin of each brief page.
// - renderNotFound: /404.html, so unknown URLs return a real 404.

import { logoMap } from './logos.mjs';
import { reviewed, evidenceTopics, evidenceCues } from './evidence.mjs';
import {
  SITE, RATING, STYLE, THEME_SCRIPT, THEME_JS, FONTS, header,
  escapeHtml, plainEnglish, scopedDefaults, formatDate, jsonLd, GAP_SEVERITY, LIST_TYPE_LABEL,
  RIGHTS_LABEL, rightsValueText, subprocessorNoticeInfo,
} from './briefs.mjs';
import { socialMeta, selectDirectoryCard, DEFAULT_DIRECTORY_CARD } from './social.mjs';
import { rowSearchText } from './search-index.mjs';

export const CATEGORY_ORDER = ['Coding Tools', 'Inference', 'Gateways', 'Apps & Agents', 'Compute', 'Sandboxes'];

export function regionFilter(providers) {
  const regions = [...new Set(providers.flatMap(p => p.location?.regions ?? []))].sort();
  const names = new Intl.DisplayNames(['en'], { type: 'region' });
  return `<select id="region" aria-label="Processing region">
    <option value="">All regions</option>
    ${regions.map(r => `<option value="${escapeHtml(r)}">${escapeHtml(r === 'GLOBAL' ? 'Global' : names.of(r))}</option>`).join('')}
  </select>`;
}

// ── One-line gist from the structured fields ─────────────────────────────────

const TRAIN = {
  off: 'No training by default', on: 'Trains by default', permitted: 'Terms allow training',
  'opt-in': 'Trains only if you opt in', 'tier-dependent': 'Training depends on plan',
  silent: 'Training not stated', conflicting: 'Documents conflict on training',
};
const KEEP = {
  none: () => 'not stored', transient: () => 'not stored after the request',
  fixed: (row) => `kept ${row.retention.days} days`, 'until-deleted': () => 'kept until you delete it',
  indefinite: () => 'kept indefinitely', silent: () => 'retention not stated',
};
const ZDR = {
  default: 'ZDR by default', 'self-serve': 'ZDR self-serve', approval: 'ZDR on approval',
  enterprise: 'ZDR on Enterprise only', none: 'no ZDR', silent: 'ZDR not stated',
};

export function gist(row) {
  if (row.clientOnly) return `Vendor content ZDR: ${row.zdr.label}. ${row.retention.label}. Assumes upstream ZDR`;
  const scoped = scopedDefaults(row);
  if (scoped) return scoped.join('. ');
  const parts = [
    TRAIN[row.training?.default],
    KEEP[row.retention?.kind]?.(row),
    ZDR[row.zdr?.access],
  ].filter(Boolean);
  return parts.join(', ');
}

// Families are rows sharing a name within one category, in providers.json order.
export function families(providers) {
  const byKey = new Map();
  for (const p of providers) {
    const key = `${p.categoryLabel}\u0000${p.name}`;
    if (!byKey.has(key)) byKey.set(key, { name: p.name, category: p.categoryLabel, rows: [] });
    byKey.get(key).rows.push(p);
  }
  return [...byKey.values()].sort((a, b) =>
    (CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category)) ||
    a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }));
}

// ── Shared HTML bits ──────────────────────────────────────────────────────────

const attr = escapeHtml;
const RATING_ORDER = Object.keys(RATING);

// Every rating, as the legend shows it. Kept in sync with README "Rating system".
export const RATING_LEGEND = [
  ['clean', 'Clean — training off, ZDR available'],
  ['guarded', 'Guarded — safe with caveats'],
  ['caution', 'Caution — training on, vague retention, or opaque docs'],
  ['high-risk', 'High Risk — training on with a weak opt-out, a breach, or a government ban'],
  ['unverified', 'Unverified — docs never address API data'],
];

// The home page's answer to "Does it train on my prompts?", from training.default.
// Home page title and description use rounded-down counts ("100+ AI products
// from 90+ providers") so the search snippet only changes at a new threshold.
export function homeSeo(providers) {
  const products = `${Math.floor(providers.length / 50) * 50}+`;
  const makers = `${Math.floor(new Set(providers.map((p) => p.name)).size / 10) * 10}+`;
  return {
    title: `Which AI tools train on your data? Privacy ratings for ${products} AI products | The Fine Print`,
    description: `Does ChatGPT, Claude, Gemini or DeepSeek train on your prompts? We rate ${products} AI products from ${makers} providers on training, data retention and zero data retention (ZDR), quoting their own policies.`,
  };
}

const ANSWER = {
  off: ['No', 'no'], on: ['Yes', 'yes'], permitted: ['Allowed', 'yes'],
  'opt-in': ['Opt-in only', 'maybe'], 'tier-dependent': ['Depends', 'maybe'],
  conflicting: ['Unclear', 'maybe'], silent: ['Not stated', 'maybe'],
};

export function trainingAnswer(row) {
  return ANSWER[row.training?.default] ?? ['Not stated', 'maybe'];
}

function badge(rating) {
  const r = RATING[rating];
  const cls = r ? rating : 'unverified';
  return `<span class="badge badge-${cls}">${r ? r.label : escapeHtml(rating)}</span>`;
}

function logo(name) {
  const slug = logoMap()[name];
  return slug
    ? `<img class="fam-logo" src="/assets/logos/${attr(slug)}.png" alt="" width="28" height="28" loading="lazy" onerror="this.style.visibility='hidden'">`
    : '<span class="fam-logo" aria-hidden="true"></span>';
}

function pageHead({
  site, title, ogTitle = title, description, canonical, ogUrl = canonical,
  imagePath = DEFAULT_DIRECTORY_CARD.imagePath,
  imageAlt = DEFAULT_DIRECTORY_CARD.imageAlt,
  extra = '',
}) {
  return `  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${attr(description)}" />
  <link rel="canonical" href="${attr(canonical)}" />
${socialMeta({ title, ogTitle, description, canonical, ogUrl, site, imagePath, imageAlt })}
  <meta name="theme-color" content="#FBFAF7" />
  <link rel="describedby" href="/llms.txt" />
${FONTS}
${extra}`;
}

const FOOTER = `<footer>
  <div class="footer-inner">
    Maintained by <a href="https://wyrdwerk.com" target="_blank" rel="noopener">WyrdWerk</a> ·
    <a href="https://github.com/thelaggingway/PrivacyWatch" target="_blank" rel="noopener">GitHub</a> ·
    <a href="/api-docs">API</a> ·
    <a href="/llms.txt">llms.txt</a> ·
    Not legal advice · Policies change — always verify with primary sources
  </div>
</footer>`;

// ── Directory home page ───────────────────────────────────────────────────────

const HOME_STYLE = `<style>
    .hero { display: grid; grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr); gap: 64px; align-items: center; padding: 20px 0 40px; }
    .hero h1 { font-family: var(--font-display); font-weight: 800; font-size: 76px; line-height: .98; letter-spacing: -.035em; margin: 12px 0 20px; text-wrap: balance; }
    .dek { font-size: 19px; line-height: 1.5; color: var(--text-secondary); max-width: 42ch; }
    .dek strong { color: var(--text-primary); }
    .hero-links { margin-top: 22px; display: flex; gap: 22px; flex-wrap: wrap; font-size: 15px; font-weight: 600; }
    .hero-links a { color: var(--accent); text-decoration: none; }
    .hero-links a + a { color: var(--text-secondary); font-weight: 500; }
    .hero-links a:hover { text-decoration: underline; }
    .waffle { display: grid; grid-template-columns: repeat(16, 1fr); gap: 6px; }
    .waffle i { aspect-ratio: 1; border-radius: 50%; display: block; }
    .r-clean { background: var(--clean-text); } .r-guarded { background: var(--guarded-text); } .r-caution { background: var(--caution-text); }
    .r-high-risk { background: var(--high-risk-text); } .r-unverified { background: var(--unverified-text); }
    .legend { margin-top: 14px; display: flex; gap: 6px 18px; flex-wrap: wrap; font-size: 13.5px; color: var(--text-secondary); }
    .legend span { display: inline-flex; align-items: center; gap: 6px; }
    .legend i { width: 10px; height: 10px; border-radius: 50%; display: inline-block; flex: none; }
    .waffle-cap { margin-top: 8px; font-size: 12.5px; color: var(--text-muted); }

    .stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 32px; padding-bottom: 44px; }
    .stats div { border-top: 2px solid var(--rule-strong); padding-top: 12px; }
    .stats b { display: block; font-family: var(--font-display); font-weight: 800; font-size: 54px; line-height: 1; letter-spacing: -.03em; }
    .stats .stat-alert { color: var(--high-risk-text); }
    .stats p { margin-top: 8px; font-size: 15.5px; color: var(--text-secondary); max-width: 30ch; }

    .how { border-top: 1px solid var(--border); padding: 14px 0 40px; display: grid; grid-template-columns: 190px minmax(0, 1fr); gap: 8px 24px; }
    .how h2 { font-family: var(--font-mono); font-size: 11px; font-weight: 500; text-transform: uppercase; letter-spacing: .08em; color: var(--text-muted); padding-top: 4px; }
    .how ul { list-style: none; display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 8px 28px; }
    .how li { font-size: 14px; color: var(--text-secondary); display: flex; gap: 10px; align-items: baseline; }
    .how .badge { flex: none; min-width: 86px; justify-content: center; }

    .list-head { display: flex; justify-content: space-between; align-items: baseline; gap: 16px; flex-wrap: wrap; border-top: 2px solid var(--rule-strong); padding-top: 14px; }
    .list-head h2 { font-family: var(--font-display); font-weight: 800; font-size: 32px; letter-spacing: -.02em; line-height: 1.1; }
    .list-sticky { margin-top: 14px; position: sticky; top: 62px; z-index: 5; background: var(--bg); border-bottom: 1px solid var(--border); }
    .toolbar { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; padding: 10px 0; border-bottom: 1px solid var(--border); }
    .search { flex: 1 1 220px; max-width: 320px; padding: 8px 12px; border: 1px solid var(--border); border-radius: var(--radius); background: var(--input-bg); color: var(--text-primary); font: inherit; font-size: 14px; }
    .search:focus-visible, .rating-filter:focus-visible, .tabs button:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
    .toolbar select { max-width: 100%; padding: 8px 10px; border: 1px solid var(--border); border-radius: var(--radius); background: var(--input-bg); color: var(--text-primary); font: inherit; font-size: 14px; cursor: pointer; }
    #region { width: 140px; }
    .tabs { display: flex; gap: 6px; flex-wrap: wrap; }
    .tabs button { font: inherit; font-size: 13.5px; border: 1px solid var(--border); background: var(--surface); color: var(--text-primary); padding: 6px 12px; border-radius: var(--radius); cursor: pointer; }
    .tabs button[aria-pressed="true"] { background: var(--text-primary); border-color: var(--text-primary); color: var(--bg); }
    .count { font-size: 13px; color: var(--text-muted); }

    .cols { display: grid; grid-template-columns: 220px 190px 110px minmax(0, 1fr); gap: 16px; padding: 14px 0 8px; font-family: var(--font-mono); font-size: 10.5px; text-transform: uppercase; letter-spacing: .07em; color: var(--text-muted); }
    .cat { margin-top: 18px; }
    .cat-head { display: flex; align-items: baseline; gap: 10px; padding-bottom: 6px; }
    .cat-head h2 { font-family: var(--font-display); font-size: 20px; font-weight: 700; }
    .cat-head span { font-size: 13px; color: var(--text-muted); }
    .fam { display: grid; grid-template-columns: 220px minmax(0, 1fr); gap: 16px; border-top: 1px solid var(--border); align-items: start; }
    .cat .fam:last-child { border-bottom: 1px solid var(--border); }
    .fam-id { display: flex; align-items: center; gap: 10px; padding: 14px 0; min-width: 0; flex-wrap: wrap; }
    .fam-logo { width: 26px; height: 26px; border-radius: 6px; display: block; flex: none; }
    .fam-name { font-size: 15.5px; font-weight: 600; color: var(--text-primary); text-decoration: none; }
    .fam-name:hover { color: var(--accent); }
    .chips { display: grid; }
    .chip { display: grid; grid-template-columns: 190px 110px minmax(0, 1fr) 20px; gap: 16px; align-items: baseline; padding: 14px 0; color: var(--text-primary); text-decoration: none; }
    .chip + .chip { border-top: 1px dashed var(--border); }
    .chip:hover .chip-surface { color: var(--accent); text-decoration: underline; }
    .chip:hover .chip-go { color: var(--accent); transform: translateX(3px); }
    .chip-surface { font-size: 14.5px; color: var(--text-secondary); }
    .ans { font-family: var(--font-display); font-weight: 800; font-size: 24px; line-height: 1; letter-spacing: -.02em; white-space: nowrap; }
    .ans-no { color: var(--clean-text); } .ans-yes { color: var(--caution-text); } .ans-maybe { color: var(--text-muted); font-size: 18px; }
    .chip-why { font-size: 14px; color: var(--text-secondary); display: flex; gap: 10px; align-items: baseline; }
    .chip-why > :first-child { flex: none; }
    .evidence-cues { display: flex; flex-wrap: wrap; gap: 2px 12px; margin-top: 5px; font: 500 11.5px/1.5 var(--font-mono); color: var(--accent); }
    .evidence-cues b { font-weight: 500; color: var(--text-muted); }
    .chip-go { color: var(--text-muted); transition: transform .15s; }
    .empty { margin-top: 24px; color: var(--text-secondary); }
    .empty a { color: var(--accent); }
    .agents { margin-top: 36px; font-size: 13px; color: var(--text-muted); }
    .agents a { color: var(--accent); }
    [hidden] { display: none !important; }
    .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }

    @media (max-width: 980px) {
      .hero { grid-template-columns: minmax(0, 1fr); gap: 28px; }
      .cols { display: none; }
      .fam { grid-template-columns: minmax(0, 1fr); gap: 0; }
      .fam-id { padding: 14px 0 2px; }
      .chip { grid-template-columns: minmax(0, 1fr) auto; gap: 6px 12px; padding: 8px 0 12px; }
      .chip + .chip { border-top: 0; }
      .chip-why { grid-column: 1 / -1; }
      .chip-go { display: none; }
    }
    @media (max-width: 640px) {
      .hero { padding-top: 6px; }
      .hero h1 { font-size: 44px; margin: 8px 0 14px; }
      .dek { font-size: 16.5px; }
      .waffle { gap: 4px; }
      .stats { grid-template-columns: minmax(0, 1fr); gap: 0; padding-bottom: 28px; }
      .stats div { display: grid; grid-template-columns: 70px minmax(0, 1fr); align-items: baseline; border-top: 1px solid var(--border); padding: 10px 0; }
      .stats b { font-size: 34px; }
      .stats p { margin: 0; font-size: 14.5px; }
      .how { grid-template-columns: minmax(0, 1fr); }
      .how ul { grid-template-columns: minmax(0, 1fr); }
      .list-head h2 { font-size: 26px; }
      .list-sticky { position: static; border-bottom: 0; }
      .search { max-width: none; }
    }
  </style>`;

function familyHtml(fam) {
  const first = fam.rows[0];
  const flag = fam.rows.some((r) => r.incident)
    ? ' <span class="incident-flag" title="Confirmed security incident or government action">▲ Incident</span>'
    : '';
  const search = [fam.name, fam.category, ...fam.rows.flatMap(r => [r.surface, ...(r.aliases ?? [])])].join(' ').toLowerCase();
  const ratings = [...new Set(fam.rows.map((r) => r.rating))].join(' ');
  const chips = fam.rows.map((r) => {
    const [answer, kind] = trainingAnswer(r);
    const cues = Object.entries(evidenceCues(r.id)).map(([field, cue]) => {
      const name = field === 'zdr' ? 'ZDR' : field[0].toUpperCase() + field.slice(1);
      return `<span data-field="${field}"><b>${name}:</b> ${escapeHtml(cue.replaceAll(' evidence', ''))}</span>`;
    }).join('');
    return `<a class="chip" href="/p/${attr(r.id)}" data-rating="${attr(r.rating)}" data-regions="${attr((r.location?.regions ?? []).join(' '))}" data-search="${attr(rowSearchText(r))}">
          <span class="chip-surface">${escapeHtml(r.surface)}</span>
          <span class="ans ans-${kind}" title="Does it train on my prompts?">${escapeHtml(answer)}</span>
          <span class="chip-why">${badge(r.rating)}<span>${escapeHtml(gist(r))}<span class="evidence-cues">Evidence ${cues}</span></span></span>
          <span class="chip-go" aria-hidden="true">→</span>
        </a>`;
  }).join('\n        ');
  return `<div class="fam" data-cat="${attr(fam.category)}" data-search="${attr(search)}" data-ratings="${attr(ratings)}">
      <div class="fam-id">${logo(fam.name)}<a class="fam-name" href="/p/${attr(first.id)}">${escapeHtml(fam.name)}</a>${flag}</div>
      <div class="chips">
        ${chips}
      </div>
    </div>`;
}

export function renderHome(providers, meta = {}) {
  const site = meta.site || SITE;
  const canonical = meta.canonical || `${site}/`;
  const ogUrl = meta.ogUrl || canonical;
  const card = meta.ogCard || meta.directoryCard || selectDirectoryCard(providers);
  const fams = families(providers);
  const providerCount = new Set(providers.map((p) => p.name)).size;
  const cats = CATEGORY_ORDER.filter((c) => fams.some((f) => f.category === c));
  const slugByLabel = new Map();
  for (const p of providers) {
    if (p.categoryLabel && p.category && !slugByLabel.has(p.categoryLabel)) {
      slugByLabel.set(p.categoryLabel, p.category);
    }
  }
  const counts = Object.fromEntries(RATING_ORDER.map((r) => [r, providers.filter((p) => p.rating === r).length]));
  const trainingOff = providers.filter((p) => p.training?.default === 'off').length;
  const noZdr = providers.filter((p) => p.zdr?.status === 'none').length;
  const { title, description } = homeSeo(providers);
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'Dataset',
    name: 'The Fine Print — LLM Data Privacy Tracker',
    alternateName: 'PrivacyWatch',
    description: `Data privacy, retention, and model training policies for ${providers.length} provider surfaces across ${cats.length} categories (${cats.join(', ')}). Tracks training use, retention, zero data retention, and data location, with verbatim evidence quotes.`,
    url: canonical,
    dateModified: meta.lastUpdated,
    version: meta.version,
    keywords: ['LLM', 'AI', 'data retention', 'privacy', 'training data', 'ZDR', 'model training'],
    isAccessibleForFree: true,
    license: 'https://creativecommons.org/licenses/by-sa/4.0/',
    creator: { '@type': 'Organization', name: 'WyrdWerk', url: 'https://wyrdwerk.com' },
    distribution: [
      { '@type': 'DataDownload', encodingFormat: 'application/json', contentUrl: `${site}/providers.json` },
      { '@type': 'DataDownload', encodingFormat: 'text/markdown', contentUrl: `${site}/llms.txt` },
    ],
  };
  const sections = cats.map((c) => {
    const list = fams.filter((f) => f.category === c);
    const surfaces = list.reduce((n, f) => n + f.rows.length, 0);
    return `<section class="cat" data-cat="${attr(c)}">
      <div class="cat-head"><h2>${escapeHtml(c)}</h2><span class="cat-count">${list.length} providers · ${surfaces} products</span></div>
      ${list.map(familyHtml).join('\n      ')}
    </section>`;
  }).join('\n    ');

  return `<!DOCTYPE html>
<html lang="en" data-theme="light">
<head>
${pageHead({
    site,
    title,
    ogTitle: 'Who trains on your prompts?',
    description,
    canonical,
    ogUrl,
    imagePath: card.imagePath,
    imageAlt: card.imageAlt,
    extra: `  <link rel="alternate" type="text/markdown" href="/llms.txt" />
  <link rel="alternate" type="application/json" href="/providers.json" />
  <script type="application/ld+json">${jsonLd(ld)}</script>`,
  })}
${THEME_SCRIPT}
${STYLE}
${HOME_STYLE}
</head>
<body>
${header('Directory')}

<main class="wrap">
  <section class="hero">
    <div>
      <p class="kicker">We read the AI fine print so you don't · primary sources only</p>
      <h1>Who trains on your prompts?</h1>
      <p class="dek">We read the privacy policy, terms and API docs of <strong>${providerCount} AI providers</strong> so you don't have to. ${counts.clean} of their ${providers.length} products earn a Clean rating.</p>
      <p class="hero-links"><a href="/compare">Compare all ${providers.length} →</a><a href="#how">How we rate</a></p>
    </div>
    <figure>
      <div class="waffle" role="img" aria-label="${attr(RATING_ORDER.filter((r) => counts[r]).map((r) => `${counts[r]} ${RATING[r].label}`).join(', '))}">
        ${RATING_ORDER.map((r) => `<i class="r-${r}"></i>`.repeat(counts[r] || 0)).join('')}
      </div>
      <figcaption>
        <div class="legend" aria-hidden="true">${RATING_ORDER.filter((r) => counts[r]).map((r) => `<span><i class="r-${r}"></i>${RATING[r].label} ${counts[r]}</span>`).join('')}</div>
        <p class="waffle-cap">One dot per product · ${providers.length} products from ${providerCount} providers</p>
      </figcaption>
    </figure>
  </section>

  <section class="stats" aria-label="Key numbers">
    <div><b>${trainingOff}</b><p>products keep training off by default</p></div>
    <div><b>${noZdr}</b><p>have no documented zero-data-retention option</p></div>
    <div><b class="stat-alert">${counts['high-risk']}</b><p>rated High Risk</p></div>
  </section>

  <section class="how" id="how">
    <h2>How we rate</h2>
    <ul>
      ${RATING_LEGEND.map(([k, label]) => `<li>${badge(k)}<span>${escapeHtml(label.split(' — ')[1])}</span></li>`).join('\n      ')}
    </ul>
  </section>

  <div class="list-head" id="directory" style="scroll-margin-top:72px"><h2>Does it train on my prompts?</h2></div>
  <div class="list-sticky">
  <div class="toolbar">
    <input class="search" type="search" id="q" placeholder="Search ${providerCount} providers…" autocomplete="off" aria-label="Search providers" />
    <div class="tabs" role="group" aria-label="Category">
      <button type="button" data-tab="" data-slug="" aria-pressed="true">All</button>
      ${cats.map((c) => `<button type="button" data-tab="${attr(c)}" data-slug="${attr(slugByLabel.get(c) || '')}" aria-pressed="false">${escapeHtml(c)}</button>`).join('\n      ')}
    </div>
    <label class="sr-only" for="rating">Filter by rating</label>
    <select class="rating-filter" id="rating">
      <option value="">All ratings</option>
      ${RATING_ORDER.map((r) => `<option value="${attr(r)}">${escapeHtml(`${RATING[r].emoji} ${RATING[r].label} (${counts[r]})`)}</option>`).join('\n      ')}
    </select>
    ${regionFilter(providers)}
    <span class="count" id="count" aria-live="polite"></span>
  </div>

  <div class="cols" aria-hidden="true"><span>Provider</span><span>Product</span><span>Trains on prompts?</span><span>Rating and terms</span></div>
  </div>
  <div id="dir">
    ${sections}
  </div>
  <p class="empty" id="empty" hidden>No provider matches. Try another name or rating, or <a href="/compare">compare all products</a>.</p>

  <p class="agents">For agents and scripts: <a href="/llms.txt">llms.txt</a> · <a href="/providers.json">providers.json</a> · <a href="/api-docs">JSON API</a> · every dossier also as Markdown at <code>/p/&lt;id&gt;.md</code>. Updated ${escapeHtml(formatDate(meta.lastUpdated))} · v${escapeHtml(meta.version)}</p>
</main>

${FOOTER}

${THEME_JS}
<script>
(function () {
  var q = document.getElementById('q');
  var rating = document.getElementById('rating');
  var tabs = document.querySelectorAll('[data-tab]');
  var fams = document.querySelectorAll('.fam');
  var cats = document.querySelectorAll('.cat');
  var region = document.getElementById('region');
  var state = { q: '', tab: '', rating: '' };
  var tabBySlug = {};
  var slugByTab = {};
  tabs.forEach(function (t) {
    if (t.dataset.slug) {
      tabBySlug[t.dataset.slug.toLowerCase()] = t.dataset.tab;
      slugByTab[t.dataset.tab] = t.dataset.slug;
    }
    if (t.dataset.tab) tabBySlug[t.dataset.tab.toLowerCase()] = t.dataset.tab;
  });
  function syncUrl() {
    var params = new URLSearchParams(window.location.search);
    if (state.tab && slugByTab[state.tab]) params.set('cat', slugByTab[state.tab]);
    else params.delete('cat');
    if (state.q) params.set('q', state.q);
    else params.delete('q');
    if (state.rating) params.set('rating', state.rating);
    else params.delete('rating');
    if (region.value) params.set('region', region.value);
    else params.delete('region');
    var qs = params.toString();
    history.replaceState(null, '', window.location.pathname + (qs ? '?' + qs : '') + window.location.hash);
  }
  function matchesTokens(haystack, tokens) {
    for (var i = 0; i < tokens.length; i++) {
      if (!haystack.includes(tokens[i])) return false;
    }
    return true;
  }
  function apply() {
    var shown = 0;
    var tokens = state.q ? state.q.split(/\s+/).filter(Boolean) : [];
    fams.forEach(function (f) {
      f.querySelectorAll('.chip').forEach(function (chip) {
        var chipText = chip.dataset.search || f.dataset.search || '';
        chip.hidden = (!!state.rating && chip.dataset.rating !== state.rating) ||
          (!!region.value && !chip.dataset.regions.split(' ').includes(region.value)) ||
          (tokens.length > 0 && !matchesTokens(chipText, tokens));
      });
      var first = f.querySelector('.chip:not([hidden])');
      f.hidden = !first || (!!state.tab && f.dataset.cat !== state.tab);
      if (!f.hidden) {
        f.querySelector('.fam-name').href = first.href;
        shown++;
      }
    });
    cats.forEach(function (c) {
      var visible = c.querySelectorAll('.fam:not([hidden])');
      c.hidden = !visible.length;
      var products = 0;
      visible.forEach(function (f) {
        products += f.querySelectorAll('.chip:not([hidden])').length || 1;
      });
      var count = c.querySelector('.cat-count');
      if (count) count.textContent = visible.length + ' providers · ' + products + ' products';
    });
    tabs.forEach(function (t) { t.setAttribute('aria-pressed', String(t.dataset.tab === state.tab)); });
    document.getElementById('empty').hidden = shown > 0;
    document.getElementById('count').textContent = shown === fams.length ? '' : shown + ' shown';
  }
  var headerSearch = document.querySelector('.global-search-input');
  q.addEventListener('input', function () {
    state.q = q.value.trim().toLowerCase();
    if (headerSearch && headerSearch.value !== q.value) headerSearch.value = q.value;
    apply();
    syncUrl();
  });
  tabs.forEach(function (t) { t.addEventListener('click', function () { state.tab = t.dataset.tab; apply(); syncUrl(); }); });
  rating.addEventListener('change', function () { state.rating = rating.value; apply(); syncUrl(); });
  region.addEventListener('change', function () { apply(); syncUrl(); });
  var initial = new URLSearchParams(window.location.search);
  var initialCat = (initial.get('cat') || '').trim().toLowerCase();
  if (initialCat && tabBySlug[initialCat]) state.tab = tabBySlug[initialCat];
  var initialQ = initial.get('q') || '';
  if (initialQ) { q.value = initialQ; state.q = initialQ.trim().toLowerCase(); }
  rating.value = initial.get('rating') || '';
  if (rating.selectedIndex < 0) rating.selectedIndex = 0;
  state.rating = rating.value;
  region.value = initial.get('region') || '';
  if (region.selectedIndex < 0) region.selectedIndex = 0;
  apply();
})();
</script>
</body>
</html>
`;
}

// ── 404 ───────────────────────────────────────────────────────────────────────

export function renderNotFound(meta = {}) {
  const site = meta.site || SITE;
  const card = meta.ogCard || meta.directoryCard || DEFAULT_DIRECTORY_CARD;
  return `<!DOCTYPE html>
<html lang="en" data-theme="light">
<head>
${pageHead({ site, title: 'Not found — The Fine Print', description: 'This page does not exist.', canonical: `${site}/`, imagePath: card.imagePath, imageAlt: card.imageAlt, extra: '  <meta name="robots" content="noindex" />' })}
${THEME_SCRIPT}
${STYLE}
</head>
<body>
${header()}

<main class="wrap">
  <h1 style="font-size:22px;font-weight:700">Page not found</h1>
  <p style="margin-top:8px;color:var(--text-secondary)">There is no page at this address. Provider pages live at <code>/p/&lt;id&gt;</code>, and their Markdown versions at <code>/p/&lt;id&gt;.md</code>.</p>
  <p style="margin-top:12px"><a class="source-link" href="/">Browse all providers</a> · <a class="source-link" href="/compare">Compare</a> · <a class="source-link" href="/llms.txt">llms.txt</a></p>
</main>

${THEME_JS}
</body>
</html>
`;
}

// ── llms.txt ──────────────────────────────────────────────────────────────────

const oneLine = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();

// intro: the hand-written top of the file (H1, summary blockquote, guidance), from llms-intro.md.
export function renderLlmsTxt(providers, meta = {}, intro = '') {
  const site = meta.site || SITE;
  const fams = families(providers);
  const out = [intro.trim(), ''];
  out.push(`Dataset version ${meta.version}, last updated ${meta.lastUpdated}. ${new Set(providers.map((p) => p.name)).size} providers, ${providers.length} surfaces.`, '');
  out.push('## Data and API', '');
  out.push(`- [providers.json](${site}/providers.json): The full dataset, every row with structured fields and evidence quotes.`);
  out.push(`- [llms-full.txt](${site}/llms-full.txt): Every Markdown brief below in one file, for loading the whole dataset as text.`);
  out.push(`- [JSON API](${site}/api/v1/providers): Filterable summaries; add \`fields=full\` for complete rows, or fetch \`/api/v1/providers/{id}\`.`);
  out.push(`- [OpenAPI spec](${site}/api/v1/openapi.json): Machine-readable description of the API.`);
  out.push(`- [API reference](${site}/api-docs): Human-readable API docs with the filter table.`);
  for (const c of CATEGORY_ORDER) {
    const list = fams.filter((f) => f.category === c);
    if (!list.length) continue;
    out.push('', `## ${c}`, '');
    for (const f of list) {
      for (const r of f.rows) {
        const rating = RATING[r.rating]?.label ?? r.rating;
        const flag = r.incident ? ' Incident on record.' : '';
        out.push(`- [${oneLine(r.name)} — ${oneLine(r.surface)}](${site}/p/${r.id}.md): ${rating}. ${gist(r)}.${flag}`);
      }
    }
  }
  return out.join('\n') + '\n';
}

// ── Markdown brief ────────────────────────────────────────────────────────────

const quote = (s) => oneLine(s) ? `> ${oneLine(s)}` : '';

export function renderBriefMarkdown(row, meta = {}, dossier = null) {
  const site = meta.site || SITE;
  const rating = RATING[row.rating]?.label ?? row.rating;
  const L = [];
  const push = (...lines) => L.push(...lines);
  const section = (title) => push('', `## ${title}`, '');

  push(`# ${oneLine(row.name)} — ${oneLine(row.surface)}`, '');
  push(`> ${rating}${row.incident ? ' (incident on record)' : ''}. ${gist(row)}. ${row.categoryLabel}. Last verified ${row.sourceDate}.`, '');
  push(`HTML page: ${site}/p/${row.id} · JSON: ${site}/api/v1/providers/${row.id} · All providers: ${site}/llms.txt`);

  const siblings = (meta.siblings ?? []).filter((s) => s.id !== row.id);
  if (siblings.length) {
    push('', `Other ${oneLine(row.name)} surfaces: ${siblings.map((s) => `[${oneLine(s.surface)}](${site}/p/${s.id}.md) (${RATING[s.rating]?.label ?? s.rating})`).join(', ')}`);
  }

  section('At a glance');
  for (const s of plainEnglish(row)) push(`- ${s}`);

  section('Evidence by topic');
  push(`Reviewed ${reviewed}`);
  for (const { title, claims } of evidenceTopics(row, dossier)) {
    for (const c of claims) {
      push('', `### ${title} · ${c.scope ? `${c.scope} · ` : ''}${c.label}`, '', c.reason);
      for (const s of c.sources) {
        push('', `[${oneLine(s.title)}](${s.url})${s.retrieved ? ` · Retrieved ${s.retrieved}` : ''}`);
        if (s.quote) push('', `> ${oneLine(s.quote)}`);
      }
    }
  }

  if (dossier?.keyPoints?.length) {
    section('The short version');
    for (const p of dossier.keyPoints) push(`- ${oneLine(p)}`);
  }

  if (dossier?.summary) {
    section('Overview');
    push(dossier.summary.split(/\n\n+/).map(oneLine).join('\n\n'));
    if (dossier.corporate?.privacyContact) push('', `**Privacy contact:** ${oneLine(dossier.corporate.privacyContact)}`);
  }

  for (const [title, f] of [['Training', row.training], ['Retention', row.retention], ['Zero data retention', row.zdr], ['Location', row.location]]) {
    if (!f?.label && !f?.detail) continue;
    section(title);
    if (f.label) push(`**${oneLine(f.label)}**`, '');
    if (f.detail) push(oneLine(f.detail));
  }

  if (row.rights) {
    section('Content & IP rights');
    if (row.rights.label) push(`**${oneLine(row.rights.label)}**`, '');
    if (row.rights.detail) push(oneLine(row.rights.detail), '');
    for (const key of Object.keys(RIGHTS_LABEL)) {
      if (row.rights[key] === undefined) continue;
      push(`- **${RIGHTS_LABEL[key]}:** ${oneLine(rightsValueText(key, row.rights[key]))}`);
    }
  }

  if ((row.incidents ?? []).length) {
    section('Incidents');
    for (const i of row.incidents) push(`- ${i.date} · ${i.type}${i.confirmed ? ' (confirmed)' : ' (unconfirmed)'}: ${oneLine(i.summary)}${i.sourceUrl ? ` Source: ${i.sourceUrl}` : ''}`);
  }

  if (dossier?.matrix?.length) {
    section('Tier matrix');
    for (const m of dossier.matrix) {
      push(`### ${oneLine(m.label)}`, '');
      for (const [k, v] of [['Processor', m.processor], ['Training', m.training], ['Retention', m.retention], ['ZDR', m.zdr], ['HIPAA', m.hipaa], ['Notes', m.notes], ['Source', m.sourceUrl]]) {
        if (v) push(`- ${k}: ${oneLine(v)}`);
      }
      push('');
    }
    L.pop();
  }

  if (dossier?.contractGaps?.length) {
    section('Contract gaps');
    for (const g of dossier.contractGaps) {
      const severity = GAP_SEVERITY[g.severity]?.label ?? g.severity;
      push(`### ${oneLine(g.topic)}${severity ? ` (${severity})` : ''}`, '', oneLine(g.summary));
      if (g.quote) push('', quote(g.quote));
      const src = [g.docSource, g.contractSource].filter(Boolean).join(' · ');
      if (src) push('', `Source: ${src}`);
      push('');
    }
    L.pop();
  }

  const sp = dossier?.subprocessors;
  if (sp || dossier?.relays?.length) {
    section('Subprocessors');
    if (sp) {
      const notice = subprocessorNoticeInfo(sp);
      const facts = [sp.listType && (LIST_TYPE_LABEL[sp.listType]?.label ?? sp.listType), sp.count != null && `${sp.count} listed`, notice.label && (notice.sub ? `${notice.label} (${notice.sub})` : notice.label), sp.url].filter(Boolean);
      if (facts.length) push(facts.join(' · '), '');
      if (sp.summary) push(oneLine(sp.summary));
      if (sp.namedVendors?.length) push('', `Named vendors: ${sp.namedVendors.map(oneLine).join(', ')}`);
    }
    for (const r of dossier?.relays ?? []) {
      push('', `- Relay: ${oneLine(r.model)} — ${oneLine(r.mode)}; operator: ${oneLine(r.operator)}; jurisdiction: ${oneLine(r.jurisdiction)}.${r.notes ? ` ${oneLine(r.notes)}` : ''}${r.sourceUrl ? ` Source: ${r.sourceUrl}` : ''}`);
    }
  }

  if (dossier?.changelog?.length) {
    section('Policy changes');
    for (const c of dossier.changelog) {
      push(`### ${c.date}: ${oneLine(c.title)}`, '', oneLine(c.summary));
      for (const q of c.quotes ?? []) push('', `${oneLine(q.label)}:`, quote(q.text));
      if (c.sourceUrl) push('', `Source: ${c.sourceUrl}`);
      push('');
    }
    L.pop();
  }

  const corp = dossier?.corporate;
  if (corp) {
    section('Corporate and legal entity');
    for (const [k, v] of [['Legal entity', corp.entity], ['Jurisdiction', corp.jurisdiction], ['Address', corp.address], ['Parent / related entity', corp.parentEntity], ['Governing law', corp.governingLaw], ['Dispute resolution', corp.disputeResolution], ['EU / UK representative', corp.euUkRep], ['Privacy contact', corp.privacyContact]]) {
      if (v) push(`- ${k}: ${oneLine(v)}`);
    }
  }

  if (dossier?.sources?.length) {
    section('Tracked sources');
    for (const s of dossier.sources) {
      const facts = [s.role, s.status, s.effectiveDate && `effective ${s.effectiveDate}`, s.retrieved && `retrieved ${s.retrieved}`].filter(Boolean).join(', ');
      push(`- [${oneLine(s.title)}](${s.url})${facts ? ` (${facts})` : ''}${s.notes ? `: ${oneLine(s.notes)}` : ''}`);
    }
  }

  if (row.evidence?.length) {
    section('Evidence');
    for (const e of row.evidence) {
      push(`- ${e.field} — ${e.url}${e.retrieved ? ` (retrieved ${e.retrieved})` : ''}`);
      if (e.quote) push(`  ${quote(e.quote)}`);
    }
  }

  if (row.notes) { section('Notes'); push(oneLine(row.notes)); }

  section('Sources');
  push(`- Primary source: ${row.sourceUrl}`);
  if (row.privacyUrl) push(`- Privacy policy: ${row.privacyUrl}`);
  for (const u of row.relatedUrls ?? []) push(`- Related: ${u}`);
  push('', 'Not legal advice. A good-faith summary of public documents; policies change, so verify with the primary sources above. Data licence: CC BY-SA 4.0.');
  return L.join('\n') + '\n';
}
