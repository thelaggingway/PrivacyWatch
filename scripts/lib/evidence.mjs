import training from './training-review.json' with { type: 'json' };
import retention from './retention-review.json' with { type: 'json' };
import zdr from './zdr-review.json' with { type: 'json' };
import location from './location-review.json' with { type: 'json' };

// Editorial assessments of specific questions, independent of the privacy rating.
const reviews = { training, retention, zdr, location };
const titles = { training: 'Training', retention: 'Retention', zdr: 'Zero data retention', location: 'Location' };
const labels = { direct: 'Direct evidence', limited: 'Limited evidence', conflicting: 'Conflicting evidence', unstated: 'Not stated', unreviewed: 'Not reviewed' };
export const reviewed = '2026-12-29';
// The summary rows cite the product pages but omit these decisive clauses.
// Keep the extra excerpts with the review, outside the public API dataset.
const runwayEnterprise = {
  url: 'https://runway.com/enterprise-terms', retrieved: '2026-12-29',
  quote: 'Runway may not use Customer Content as training data for the Services.',
};
const additional = {
  runway: { training: [{
    url: 'https://runway.com/terms-of-use', retrieved: '2026-12-29',
    quote: 'You acknowledge that Inputs and Outputs may be used by the Company to train and improve its AI models, algorithms and related technology, products and services (including for labeling, classification, content moderation and model training purposes)',
  }, runwayEnterprise] },
  'runway-enterprise': { training: [runwayEnterprise] },
  'meta-llama-api': { zdr: [{
    url: 'https://dev.meta.ai/legal/zero-data-retention-terms', retrieved: '2026-12-29',
    quote: 'Meta may retain Content flagged by automated safety classifiers for up to thirty (30) days to assess whether a policy violation has occurred, unless longer retention is required to comply with applicable law or as reasonably necessary to protect Meta’s products or services or any third-party from harm',
  }, {
    url: 'https://dev.meta.ai/help/policies-and-privacy/zero-data-retention', retrieved: '2026-12-29',
    quote: 'If a request is flagged for an Acceptable Use Policy violation, Meta may retain the associated inputs and outputs for up to 2 years for abuse detection, integrity and content-safety enforcement, and to meet legal obligations',
  }] },
};
const fish = 'https://fish.audio/enterprise-terms/';
const terms = 'https://platform.stepfun.ai/docs/en/agreement/userservice';
const assessments = {
  'fish-audio-enterprise': [
    {
      scope: 'Raw audio without ZDR', label: 'Limited evidence',
      reason: 'Fish Audio can improve models using anonymized aggregates. Its public terms allow training on content, but neither document establishes routine training on raw enterprise recordings.',
      citations: [
        ['Customer agreement §4.2', fish, 'providing and/or improving'],
        ['Customer agreement §4.1', fish, 'trained or fine-tuned on Aggregated Data'],
        ['User terms', 'https://fish.audio/terms/', 'Usage Data and Content'],
      ],
    },
    {
      scope: 'Eligible requests with ZDR', label: 'Direct evidence',
      reason: 'With zero data retention (ZDR) enabled, the enterprise agreement bars training and new aggregates from eligible customer materials. Earlier derivatives and features that require retention are excluded. The agreement does not say whether this overrides the separate user terms.',
      citations: [
        ['Customer agreement §4.4', fish, 'will not use Customer Materials'],
        ['Customer agreement §4.4', fish, 'will not derive'],
        ['Customer agreement §4.4', fish, 'will control for so long'],
      ],
    },
  ],
  'moonshot-kimi-api': [
    {
      scope: 'Standard API default', label: 'Limited evidence',
      reason: 'The international terms allow training unless restricted in writing. They do not say whether Kimi routinely trains on standard API requests.',
      citations: [
        ['API terms', 'https://platform.kimi.ai/docs/agreement/modeluse', 'Unless otherwise expressly agreed'],
        ['API terms', 'https://platform.kimi.ai/docs/agreement/modeluse', 'requires restrictions'],
      ],
    },
    {
      scope: 'Enterprise default', label: 'Direct evidence',
      reason: 'Kimi says training is off by default for enterprise customers, even before they enable zero data retention.',
      citations: [['Product guide', 'https://platform.kimi.ai/docs/guide/zero-data-retention', 'By default,']],
    },
  ],
  stepfun: [
    {
      scope: 'Standard API default', label: 'Limited evidence',
      reason: 'StepFun has broad rights to use prompts, outputs and logs. It does not say whether standard accounts participate by default or how to opt out.',
      citations: [
        ['Service terms', terms, 'otherwise use all Output'],
        ['Privacy policy', 'https://platform.stepfun.ai/docs/en/agreement/userprivacy', 'evaluate and improve'],
      ],
    },
    {
      scope: 'Program permission', label: 'Direct evidence',
      reason: 'StepFun explicitly permits training in certain programs, including early access. That permission does not establish that every participant’s data is used.',
      citations: [['Service terms', terms, 'in certain programs']],
    },
  ],
  'cursor-privacy-off': [{
    scope: 'Consent', label: 'Conflicting evidence',
    reason: 'Cursor says turning Privacy Mode off allows training. Its terms require explicit consent. Neither says whether switching it off counts as consent or which setting individuals start with.',
    citations: [
      ['Data use guide', 'https://cursor.com/data-use', 'choose to turn off'],
      ['Terms of service', 'https://cursor.com/terms-of-service', 'EXPLICITLY AGREED'],
    ],
  }],
  openinference: [{
    scope: 'Training opt-out', label: 'Conflicting evidence',
    reason: 'The privacy policy rules out training. The terms refer back to that policy but also offer an opt-out without saying when it applies. That option alone does not establish training by default.',
    citations: [
      ['Privacy policy', 'https://www.openinference.ai/privacy', 'transiently generating'],
      ['Terms of service §8', 'https://www.openinference.ai/terms', 'in accordance with'],
      ['Terms of service §8', 'https://www.openinference.ai/terms', 'Training opt-out'],
    ],
  }],
};

function trainingClaims(row) {
  return (assessments[row.id] ?? []).map(({ citations, ...claim }) => ({
    ...claim,
    sources: citations.map(([title, url, fragment]) => {
      const matches = row.evidence.filter(e => e.field === 'training' && e.url === url && e.quote?.includes(fragment));
      if (matches.length !== 1) throw new Error(`${row.id}: check training citation for ${title}`);
      return { title, ...matches[0] };
    }),
  }));
}

export function evidenceCues(id) {
  return Object.fromEntries(Object.entries(reviews).map(([field, rows]) => {
    const scoped = field === 'training' && assessments[id];
    const cue = scoped ? scoped.map(c => `${c.scope}: ${c.label.toLowerCase()}`).join(' · ')
      : labels[rows[id]?.[0] ?? 'unreviewed'];
    return [field, cue];
  }));
}

export function evidenceTopics(row, dossier) {
  return Object.entries(reviews).map(([field, rows]) => {
    const title = titles[field];
    if (field === 'training' && assessments[row.id]) return { field, title, claims: trainingClaims(row) };
    const [status, reason] = rows[row.id] ?? ['unreviewed', 'We have not assessed the evidence for this question yet.'];
    const entries = (row.evidence ?? []).filter(e => e.field === field);
    entries.push(...(additional[row.id]?.[field] ?? []));
    if (!labels[status] || !reason || (status === 'direct' && !entries.some(e => e.quote))) {
      throw new Error(`${row.id}: check ${field} assessment and citations`);
    }
    const sources = entries.map(e => {
      const doc = dossier?.sources?.find(s => s.url === e.url);
      return { ...e, title: doc?.title ?? e.url };
    });
    if (!sources.length && status !== 'unreviewed') {
      for (const url of new Set([row.sourceUrl, row.privacyUrl].filter(Boolean))) {
        const doc = dossier?.sources?.find(s => s.url === url);
        sources.push({ url, title: doc?.title ?? url, retrieved: doc?.retrieved });
      }
    }
    return { field, title, claims: [{ label: labels[status], reason, sources }] };
  });
}
