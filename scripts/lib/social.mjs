// Social link-preview metadata shared by every HTML page, plus the build check
// that enforces it. X's crawler does not run JavaScript, so these tags must be
// in the server-rendered head.

export const OG_IMAGE_WIDTH = 1200;
export const OG_IMAGE_HEIGHT = 630;
export const OG_IMAGE_COMPARE_PATH = '/og/og-chatgpt-vs-api-v1.png';
export const OG_IMAGE_COMPARE_ALT = 'PrivacyWatch: ChatGPT vs OpenAI API — Which uses your chats to train models?';
export const OG_IMAGE_ALT = 'PrivacyWatch: Who trains on your prompts?';

// Versioned paths: X caches by image URL, so a new design gets a new filename.
// Tiers are ordered highest first; the selected card is the highest tier whose
// product and provider thresholds are both met. The no-count card is the floor.
export const DIRECTORY_CARD_TIERS = [
  {
    key: '120-100', minProducts: 120, minProviders: 100,
    imagePath: '/og/og-directory-120-100-v1.png',
    imageAlt: `${OG_IMAGE_ALT} 120+ products · 100+ providers`,
  },
  {
    key: '110-90', minProducts: 110, minProviders: 90,
    imagePath: '/og/og-directory-110-90-v1.png',
    imageAlt: `${OG_IMAGE_ALT} 110+ products · 90+ providers`,
  },
  {
    key: '100-80', minProducts: 100, minProviders: 80,
    imagePath: '/og/og-directory-100-80-v1.png',
    imageAlt: `${OG_IMAGE_ALT} 100+ products · 80+ providers`,
  },
  {
    key: 'nocount', minProducts: 0, minProviders: 0,
    imagePath: '/og/og-directory-nocount-v1.png',
    imageAlt: OG_IMAGE_ALT,
  },
];
export const DEFAULT_DIRECTORY_CARD = DIRECTORY_CARD_TIERS.find((tier) => tier.key === '110-90');

export function directoryCounts(providers = []) {
  return {
    products: Array.isArray(providers) ? providers.length : 0,
    providers: new Set((providers ?? []).map((p) => p.name)).size,
  };
}

export function selectDirectoryCard(providers = []) {
  const counts = directoryCounts(providers);
  const tier = DIRECTORY_CARD_TIERS.find((candidate) =>
    counts.products >= candidate.minProducts && counts.providers >= candidate.minProviders);
  const card = { ...tier, ...counts, note: null, warning: null };
  if (tier.key === '120-100') {
    card.note = `Directory card note: data has ${counts.products} products and ${counts.providers} providers, qualifying for the 120+/100+ card.`;
  } else if (tier.key === '100-80') {
    card.warning = `Directory card warning: data has ${counts.products} products and ${counts.providers} providers, below 110+/90+; falling back to the 100+/80+ card.`;
  } else if (tier.key === 'nocount') {
    card.warning = `Directory card warning: data has ${counts.products} products and ${counts.providers} providers, below 100+/80+; using the no-count card.`;
  }
  return card;
}

export function directoryImageAlt(providers = []) {
  return selectDirectoryCard(providers).imageAlt;
}

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const attr = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ESCAPES[c]);

export function socialMeta({
  title,
  description,
  canonical,
  site,
  imagePath = DEFAULT_DIRECTORY_CARD.imagePath,
  imageAlt = DEFAULT_DIRECTORY_CARD.imageAlt,
  type = 'website',
}) {
  const image = /^https?:\/\//.test(imagePath) ? imagePath : `${site}${imagePath}`;
  return `  <meta property="og:title" content="${attr(title)}" />
  <meta property="og:description" content="${attr(description)}" />
  <meta property="og:type" content="${attr(type)}" />
  <meta property="og:url" content="${attr(canonical)}" />
  <meta property="og:image" content="${attr(image)}" />
  <meta property="og:image:width" content="${OG_IMAGE_WIDTH}" />
  <meta property="og:image:height" content="${OG_IMAGE_HEIGHT}" />
  <meta property="og:image:alt" content="${attr(imageAlt)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${attr(title)}" />
  <meta name="twitter:description" content="${attr(description)}" />
  <meta name="twitter:image" content="${attr(image)}" />`;
}

// Static HTML pages carry the current directory-card URL and alt; stamp them
// with the tier selected for this build so every page matches the dataset.
export function applyDirectoryCard(html, card, site = 'https://privacywatch.wyrdwerk.com') {
  const escapedSite = site.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pathRe = new RegExp(`${escapedSite}/og/og-directory-(?:100-80|110-90|120-100|nocount)-v1\\.png`, 'g');
  return html
    .replace(pathRe, `${site}${card.imagePath}`)
    .replace(/<meta property="og:image:alt" content="[^"]*" \/>/g, `<meta property="og:image:alt" content="${attr(card.imageAlt)}" />`);
}

function metaEntries(html) {
  const entries = [];
  for (const match of html.matchAll(/<meta\b[^>]*>/gi)) {
    const tag = match[0];
    const key = /\b(?:property|name)=["']([^"']+)["']/i.exec(tag)?.[1];
    const content = /\bcontent=["']([^"']*)["']/i.exec(tag)?.[1] ?? '';
    if (key) entries.push({ key: key.toLowerCase(), content });
  }
  const title = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1]?.trim() ?? '';
  return { title, entries };
}

// Returns a list of human-readable problems; empty means the page is valid.
export function checkSocialMeta(html, {
  file = 'page',
  site = 'https://privacywatch.wyrdwerk.com',
  expectedImagePath,
  expectedImageAlt,
} = {}) {
  const errors = [];
  const { title, entries } = metaEntries(html);
  const values = (key) => entries.filter((entry) => entry.key === key).map((entry) => entry.content);
  const get = (key) => values(key)[0] ?? '';
  const need = (key) => {
    const found = values(key);
    if (!found.length) errors.push(`${file}: missing ${key}`);
    else if (found.length > 1) errors.push(`${file}: duplicate ${key}`);
    else if (!found[0]) errors.push(`${file}: empty ${key}`);
  };

  if (!title) errors.push(`${file}: missing <title>`);
  need('description');
  for (const key of ['og:title', 'og:description', 'og:image', 'og:image:alt', 'twitter:card', 'twitter:title', 'twitter:description', 'twitter:image']) {
    need(key);
  }

  if (get('twitter:card') && get('twitter:card') !== 'summary_large_image') {
    errors.push(`${file}: twitter:card must be summary_large_image`);
  }
  if (title && get('og:title') && get('og:title') !== title) errors.push(`${file}: og:title does not match <title>`);
  if (title && get('twitter:title') && get('twitter:title') !== title) errors.push(`${file}: twitter:title does not match <title>`);
  const description = get('description');
  if (description && get('og:description') && get('og:description') !== description) errors.push(`${file}: og:description does not match meta description`);
  if (description && get('twitter:description') && get('twitter:description') !== description) errors.push(`${file}: twitter:description does not match meta description`);

  if (expectedImageAlt !== undefined && get('og:image:alt') && get('og:image:alt') !== attr(expectedImageAlt)) {
    errors.push(`${file}: og:image:alt does not match expected image`);
  }

  const image = get('og:image');
  const twitterImage = get('twitter:image');
  if (image && twitterImage && image !== twitterImage) errors.push(`${file}: twitter:image does not match og:image`);
  if (image) {
    let url = null;
    try {
      url = new URL(image);
    } catch {
      errors.push(`${file}: og:image must be an absolute URL`);
    }
    if (url) {
      if (url.protocol !== 'https:') errors.push(`${file}: og:image must use https`);
      if (url.origin !== site) errors.push(`${file}: og:image must be on ${site}`);
      if (expectedImagePath && url.pathname !== expectedImagePath) {
        errors.push(`${file}: og:image path ${url.pathname} does not match expected ${expectedImagePath}`);
      }
    }
  }
  return errors;
}
