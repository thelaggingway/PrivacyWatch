// Compact search index for the global header search and Directory filtering.
// Emitted to dist/search-index.json at build time and shared with site.mjs so
// instant dropdown results and /?q=...#directory filtering match the same rows.

const REGION_NAMES = {
  EU: 'eu europe european',
  US: 'us usa united states',
  UK: 'uk united kingdom',
  CN: 'cn china chinese',
  JP: 'jp japan',
  SG: 'sg singapore',
  IN: 'in india',
  AU: 'au australia',
  CA: 'ca canada',
  CH: 'ch switzerland',
  GLOBAL: 'global',
};

export function complianceTags(row) {
  const tags = [];
  const c = row.compliance || {};
  if (c.dpa && c.dpa !== 'none' && c.dpa !== 'silent') tags.push('dpa');
  if (c.soc2 && c.soc2 !== 'none' && c.soc2 !== 'silent') tags.push('soc2', 'soc 2');
  if (c.hipaaBaa && c.hipaaBaa !== 'none' && c.hipaaBaa !== 'silent') tags.push('hipaa', 'baa');
  if (row.zdr?.status === 'full' || row.zdr?.status === 'partial') tags.push('zdr', 'zero data retention');
  if (row.training?.default === 'off') tags.push('no-training');
  if (row.clientOnly) tags.push('client-only', 'local', 'byok');
  if (row.incident) tags.push('incident');
  return tags;
}

export function rowSearchText(row) {
  const regions = (row.location?.regions ?? []).map((r) => REGION_NAMES[r] || r.toLowerCase());
  const parts = [
    row.id,
    row.name,
    row.surface,
    row.surfaceType,
    row.category,
    row.categoryLabel,
    row.rating,
    ...(row.aliases ?? []),
    ...complianceTags(row),
    ...regions,
    row.training?.label,
    row.training?.detail,
    row.retention?.label,
    row.retention?.detail,
    row.zdr?.label,
    row.zdr?.detail,
    row.location?.label,
    row.location?.detail,
    row.notes,
  ].filter(Boolean);
  return parts.join(' ').replace(/\s+/g, ' ').trim().toLowerCase();
}

export function buildSearchIndex(providers) {
  return providers.map((row) => {
    const body = [
      row.training?.label,
      row.training?.detail,
      row.retention?.label,
      row.retention?.detail,
      row.zdr?.label,
      row.zdr?.detail,
      row.location?.label,
      row.location?.detail,
      row.notes,
    ].filter(Boolean).join(' · ').replace(/\s+/g, ' ').trim();

    const gist = [row.training?.label, row.retention?.label].filter(Boolean).join(' · ');
    const entry = {
      id: row.id,
      name: row.name,
      surface: row.surface,
      category: row.category,
      categoryLabel: row.categoryLabel,
      rating: row.rating,
      gist,
      tags: [...new Set([
        row.surfaceType,
        ...complianceTags(row),
        ...(row.location?.regions ?? []).flatMap((r) => (REGION_NAMES[r] || r.toLowerCase()).split(' ')),
      ].filter(Boolean))],
      body,
    };
    if (row.aliases?.length) entry.aliases = row.aliases;
    return entry;
  });
}
