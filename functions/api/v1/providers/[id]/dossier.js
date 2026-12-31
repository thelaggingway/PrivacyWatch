// GET /api/v1/providers/{id}/dossier — structured deep dossier for one provider surface.

import { jsonResponse, loadDataset, loadDossier, metaOf } from '../../../../../scripts/lib/api.mjs';

export async function onRequestGet({ request, env, params }) {
  const dataset = await loadDataset(env, request, '/api/v1/providers/{id}/dossier');
  if (!dataset) return jsonResponse({ error: 'dataset unavailable' }, 502);

  const row = (dataset.providers ?? []).find((p) => p.id === params.id);
  if (!row) return jsonResponse({ error: `unknown provider id "${params.id}"` }, 404);

  const res = await loadDossier(env, request, row.id, '/api/v1/providers/{id}/dossier');
  if (res.error) return jsonResponse({ error: 'dossier unavailable' }, 502);
  if (res.notFound || !res.dossier) {
    return jsonResponse({ error: `no dossier available for provider "${row.id}"` }, 404);
  }

  return jsonResponse({ meta: metaOf(dataset), data: res.dossier });
}
