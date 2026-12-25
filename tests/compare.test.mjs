import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderCompare } from '../scripts/lib/compare.mjs';
import { loadDossiers } from '../scripts/lib/dossiers.mjs';
import { OG_IMAGE_COMPARE_PATH } from '../scripts/lib/social.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');
const dataset = JSON.parse(fs.readFileSync(path.join(root, 'providers.json'), 'utf-8'));
const rows = dataset.providers;
const dossiers = loadDossiers(root);
const meta = { lastUpdated: dataset.meta.lastUpdated, version: dataset.meta.version };
const html = renderCompare(rows, dossiers, meta);
const gpt = dossiers.get('openai-chatgpt');
const api = dossiers.get('openai-api');

test('comparison page is self-contained, renders both selectors and defaults to the first plan on each side', () => {
  assert.ok(html.startsWith('<!DOCTYPE html>'));
  assert.ok(html.includes('<title>ChatGPT vs OpenAI API — PrivacyWatch</title>'));
  assert.ok(html.includes('ChatGPT <span class="vs-versus">vs</span> OpenAI API'));
  assert.ok(html.includes('id="chatgptPlan"'));
  assert.ok(html.includes('id="apiPlan"'));
  for (const plan of [...gpt.matrix, ...api.matrix]) {
    assert.ok(html.includes(plan.label), `missing plan label: ${plan.label}`);
  }
  assert.ok(html.includes(`<option value="chatgpt-free-ad-supported" selected>ChatGPT Free (ad-supported)</option>`));
  assert.ok(html.includes(`<option value="standard-api-global-api-openai-com" selected>Standard API, Global (api.openai.com)</option>`));
  for (const heading of ['Training default', 'Retention', 'Zero data retention', 'HIPAA / health data', 'Notes &amp; exceptions']) {
    assert.ok(html.includes(heading), `missing field: ${heading}`);
  }
  assert.ok(html.includes(`content="https://privacywatch.wyrdwerk.com${OG_IMAGE_COMPARE_PATH}"`));
  assert.ok(html.includes('content="PrivacyWatch: ChatGPT vs OpenAI API — Which uses your chats to train models?"'));
  assert.ok(html.includes('<meta name="twitter:card" content="summary_large_image" />'));
  assert.ok(html.includes('window.__PRIVACY_WATCH_COMPARE__'));
});

test('comparison page includes the dossiers\' short versions, exceptions, unknowns and dated sources', () => {
  for (const point of [...gpt.keyPoints, ...api.keyPoints]) {
    assert.ok(html.includes(point.replace(/&/g, '&amp;')), `missing key point: ${point}`);
  }
  for (const gap of [...gpt.contractGaps, ...api.contractGaps]) {
    assert.ok(html.includes(gap.topic), `missing contract gap: ${gap.topic}`);
    assert.ok(html.includes(gap.summary.replace(/'/g, '&#39;')), `missing gap summary: ${gap.topic}`);
  }
  assert.ok(html.includes('What the dossiers do not state'));
  assert.ok(html.includes('Not stated'));
  assert.ok(html.includes('Workspace-dependent'));
  assert.ok(html.includes('Retrieval date not recorded in dossier'));
  for (const source of [...gpt.sources, ...api.sources]) {
    assert.ok(html.includes(source.title), `missing source title: ${source.title}`);
  }
  assert.ok(html.includes('Dec 10, 2026'));
  assert.ok(html.includes('Dec 11, 2026'));
  assert.ok(html.includes('Dated sources'));
  assert.ok(html.includes('/p/openai-chatgpt'));
  assert.ok(html.includes('/p/openai-api'));
});

test('comparison page escapes dossier-derived values in HTML and embedded script data', () => {
  const evil = '<script>alert("x")</script> & <img src=x onerror=alert(1)>';
  const evilRows = structuredClone(rows);
  const evilDossiers = new Map(dossiers);
  const evilGpt = structuredClone(gpt);
  const evilApi = structuredClone(api);
  evilGpt.matrix[0].label = evil;
  evilGpt.matrix[0].training = evil;
  evilGpt.matrix[0].retention = evil;
  evilGpt.matrix[0].notes = evil;
  evilGpt.contractGaps[0].topic = evil;
  evilGpt.contractGaps[0].summary = evil;
  evilGpt.sources[0].title = evil;
  evilApi.matrix[0].sourceUrl = 'https://example.com/?a=1&b=2';
  evilApi.sources[0].title = evil;
  evilDossiers.set('openai-chatgpt', evilGpt);
  evilDossiers.set('openai-api', evilApi);

  const out = renderCompare(evilRows, evilDossiers, meta);
  assert.ok(!/<script>alert/.test(out), 'raw script leaked');
  assert.ok(!/<img src=x onerror/.test(out), 'raw img leaked');
  assert.ok(out.includes('&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;'), 'escaped text missing');
  assert.ok(!out.includes('</script><script>'), 'embedded JSON closed its script');
});

test('comparison page fails loudly when either OpenAI dossier or row is missing', () => {
  const withoutApi = rows.filter((r) => r.id !== 'openai-api');
  assert.throws(() => renderCompare(withoutApi, dossiers, meta), /openai-chatgpt and openai-api/);
  const missingDossier = new Map(dossiers);
  missingDossier.delete('openai-chatgpt');
  assert.throws(() => renderCompare(rows, missingDossier, meta), /openai-chatgpt and openai-api/);
});
