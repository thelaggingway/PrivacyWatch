// GET /api/v1/providers/{id} — one full provider row, including evidence[] and incidents[].
// Optional ?include=dossier embeds the structured deep dossier (tierMatrix, contractGaps, subprocessors, etc.).

import { jsonResponse, loadDataset, loadDossier, metaOf } from '../../../../scripts/lib/api.mjs';

export async function onRequestGet({ request, env, params }) {
  const url = new URL(request.url);
  const includes = url.searchParams.getAll('include').flatMap((v) => v.split(',')).map((v) => v.trim()).filter(Boolean);
  const badInclude = includes.find((v) => v !== 'dossier');
  if (badInclude !== undefined) {
    return jsonResponse({ error: `include "${badInclude}" is not valid; allowed: dossier` }, 400);
  }

  const dataset = await loadDataset(env, request, '/api/v1/providers/{id}');
  if (!dataset) return jsonResponse({ error: 'dataset unavailable' }, 502);

  const row = (dataset.providers ?? []).find((p) => p.id === params.id);
  if (!row) return jsonResponse({ error: `unknown provider id "${params.id}"` }, 404);

  if (includes.includes('dossier')) {
    const res = await loadDossier(env, request, row.id, '/api/v1/providers/{id}');
    if (res.error) return jsonResponse({ error: 'dossier unavailable' }, 502);
    return jsonResponse({ meta: metaOf(dataset), data: { ...row, dossier: res.dossier ?? null } });
  }

  return jsonResponse({ meta: metaOf(dataset), data: row });
}
