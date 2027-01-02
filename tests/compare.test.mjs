import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderCompare } from '../scripts/lib/compare.mjs';
import {
  MIN_COMPARE, MAX_COMPARE, COMPARE_VIEWS, ALWAYS_SHOW_ROWS,
  parseCompareIds, parseCompareView, parsePlanSlots, formatPlanSlots,
  rowSignature, summarizeRows,
  sourceDetails, dateLineFor, evidenceForField, renderCustomComparePage,
} from '../scripts/lib/compare-matrix.mjs';
import { loadDossiers } from '../scripts/lib/dossiers.mjs';
import { OG_IMAGE_COMPARE_PATH } from '../scripts/lib/social.mjs';
import { subprocessorNoticeInfo, rightsSummaryInfo } from '../scripts/lib/briefs.mjs';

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
  assert.ok(html.includes('<title>ChatGPT vs OpenAI API — The Fine Print</title>'));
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
  assert.ok(html.includes(`content="https://thefineprint.dev${OG_IMAGE_COMPARE_PATH}"`));
  assert.ok(html.includes('content="The Fine Print: ChatGPT vs OpenAI API — Which uses your chats to train models?"'));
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

test('custom compare ID and plan parsers cap, dedupe and filter cleanly', () => {
  assert.equal(MIN_COMPARE, 2);
  assert.equal(MAX_COMPARE, 6);
  const known = new Set(['amp', 'amp-enterprise', 'openai-api', 'anthropic-api', 'google-vertex', 'xai-api', 'mistral', 'deepseek-api']);
  const eight = 'amp, openai-api,amp,missing,anthropic-api,google-vertex,xai-api,mistral,deepseek-api';
  assert.deepEqual(parseCompareIds(eight, known), ['amp', 'openai-api', 'anthropic-api', 'google-vertex', 'xai-api', 'mistral']);
  assert.deepEqual(parseCompareIds(eight, known, 4), ['amp', 'openai-api', 'anthropic-api', 'google-vertex']);
  assert.deepEqual(parseCompareIds('amp,missing', known), ['amp']);
  assert.deepEqual(parseCompareIds('a,b,a', null, 3), ['a', 'b']);
  assert.deepEqual(parseCompareIds('a,b', known), []);
  assert.deepEqual(parseCompareIds('', known), []);
  assert.deepEqual(parseCompareIds('a,b,c', null, 3), ['a', 'b', 'c']);

  assert.deepEqual(parsePlanSlots('2,-,0,4,-,1', 6), [2, null, 0, 4, null, 1]);
  assert.deepEqual(parsePlanSlots('2,-,0,4', 4), [2, null, 0, 4]);
  assert.deepEqual(parsePlanSlots('-1,abc', 2), [null, null]);
  assert.deepEqual(parsePlanSlots('', 3), [null, null, null]);
  assert.equal(formatPlanSlots([2, null, 0]), '2,-,0');
});

test('comparison views, row signatures and difference summaries never conflate silent with missing', () => {
  assert.equal(parseCompareView('rights'), 'rights');
  assert.equal(parseCompareView('privacy'), 'privacy');
  assert.equal(parseCompareView('bogus'), 'full');
  assert.equal(parseCompareView(undefined), 'full');
  assert.equal(Object.keys(COMPARE_VIEWS).length, 3);
  assert.ok(ALWAYS_SHOW_ROWS.includes('keyPoints'));

  const a = { training: { default: 'off' }, retention: { kind: 'fixed', days: 7 }, rights: { contentLicenseScope: 'service-only', licenseModifiers: ['sublicensable', 'perpetual'] } };
  const b = { training: { default: 'off' }, retention: { kind: 'fixed', days: 30 }, rights: { contentLicenseScope: 'service-only', licenseModifiers: ['perpetual', 'sublicensable'] } };
  // Retention days differ (7 vs 30) while modifiers match regardless of tag order.
  assert.equal(rowSignature('trainingDefault', a, {}), rowSignature('trainingDefault', b, {}));
  assert.notEqual(rowSignature('retention', a, {}), rowSignature('retention', b, {}));
  assert.equal(rowSignature('rights:licenseModifiers', a, {}), rowSignature('rights:licenseModifiers', b, {}));

  // Missing rights group vs explicit silent must differ so diff-only never hides that distinction.
  const missingRights = { training: { default: 'off' } };
  const silentRights = { training: { default: 'off' }, rights: { contentLicenseScope: 'silent' } };
  assert.notEqual(rowSignature('rights:contentLicenseScope', missingRights, {}), rowSignature('rights:contentLicenseScope', silentRights, {}));

  const sum = summarizeRows(['trainingDefault', 'retention', 'keyPoints'], [a, b], [{ subprocessor: {} }, {}], ['keyPoints']);
  assert.deepEqual(sum.differing, ['retention']);
  assert.deepEqual(sum.identical, ['trainingDefault']);
  assert.equal(sum.comparable, 2);
});

test('custom compare source details keep dated links honest for untracked URLs', () => {
  const d = dossiers.get('amp-enterprise');
  const terms = sourceDetails(d, 'https://ampcode.com/terms');
  assert.equal(terms.tracked, true);
  assert.ok(dateLineFor(terms).includes('Retrieved '));
  const untracked = sourceDetails(d, 'https://untracked.example/doc');
  assert.equal(untracked.tracked, false);
  assert.equal(dateLineFor(untracked), 'Retrieval date not recorded in dossier');
  assert.equal(sourceDetails(d, null), null);
});

test('custom compare page emits valid social card, scripts and complete rights label maps', () => {
  const page = renderCustomComparePage({ ...meta, ogCard: { imagePath: OG_IMAGE_COMPARE_PATH, imageAlt: 'Compare card' } });
  assert.ok(page.startsWith('<!DOCTYPE html>'));
  assert.ok(page.includes(`<link rel="canonical" href="https://thefineprint.dev/compare/custom" />`));
  assert.ok(page.includes(`content="https://thefineprint.dev${OG_IMAGE_COMPARE_PATH}"`));
  assert.ok(page.includes('id="cmAddBtn"') && page.includes('id="cmPickers"') && page.includes('id="cmResults"'));
  assert.ok(page.includes('/compare/custom?ids=amp,amp-enterprise'));
  assert.ok(page.includes('/compare/custom?ids=openai-chatgpt,openai-api'), 'ChatGPT vs OpenAI API preset');
  assert.ok(page.includes('/compare/custom?ids=xai-grok-consumer,xai-api'), 'Grok app vs Grok API preset');
  assert.ok(page.includes('/compare/custom?ids=openai-chatgpt,openai-api,xai-grok-consumer,xai-api'), 'OpenAI + Grok app vs API preset');
  assert.ok(page.includes('<optgroup label=') || page.includes('optgroup'), 'optgroup markup in client script');
  assert.ok(page.includes('<tr class="cm-pin-head" aria-hidden="true">') || page.includes('class="cm-pin-head" aria-hidden="true"'), 'compact frozen provider row markup');
  assert.ok(page.includes('cm-full-head') && page.includes('pinMatrixHead'), 'pinMatrixHead wiring present');
  const pinRowDecl = page.match(/var pinRow = '([^']+)'/);
  assert.ok(pinRowDecl && !pinRowDecl[1].includes('data-cm-row-key'), 'frozen strip excluded from rowSignature/diff row keys');

  assert.ok(!page.includes('</script><script>'));

  const scripts = [...page.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).filter((s) => s.trim());
  assert.ok(scripts.length >= 2);
  const sandboxWindow = {};
  for (const code of scripts) {
    // Syntax check every inline script (throws on syntax error).
    new Function(code);
  }

  // Deterministic scroll-position checks on serialized pinMatrixHead against stub DOM.
  const clientSrc = scripts.find((s) => s.includes('function pinMatrixHead()'));
  const fnMatch = clientSrc.match(/function pinMatrixHead\(\) \{[\s\S]*?\n  \}/);
  assert.ok(fnMatch, 'pinMatrixHead function found in client script');
  function pinTopAt(fullBottom, tableBottom, pinH, headerBottom) {
    const cells = [{ style: {} }, { style: {} }, { style: {} }];
    const pinRow = { children: cells, getBoundingClientRect: () => ({ height: pinH }) };
    const fullRow = { getBoundingClientRect: () => ({ bottom: fullBottom }) };
    const table = {
      tHead: {},
      getBoundingClientRect: () => ({ height: 2500, bottom: tableBottom }),
      querySelector: (sel) => (sel.includes('cm-pin-head') ? pinRow : sel.includes('cm-full-head') ? fullRow : null),
    };
    const doc = {
      getElementById: (id) => (id === 'cmMatrixHolder' ? { querySelector: () => table } : null),
      querySelector: (sel) => (sel === '.header' ? { getBoundingClientRect: () => ({ bottom: headerBottom }) } : null),
    };
    new Function('document', `${fnMatch[0]}; pinMatrixHead();`)(doc);
    const y = cells[0].style.transform === '' ? 0 : parseFloat(cells[0].style.transform.match(/-?[\d.]+/)[0]);
    return { naturalTop: fullBottom, top: fullBottom + y };
  }
  assert.equal(pinTopAt(900, 3000, 46, 63).top, 900, 'natural position before pin threshold');
  assert.equal(pinTopAt(-100, 2000, 46, 63).top, 63, 'pins flush at header bottom');
  assert.equal(pinTopAt(-500, 100, 46, 63).top, 54, 'bottom clamp keeps strip bottom at table bottom');
  assert.equal(pinTopAt(-500, 20, 46, 63).top, -26, 'scrolls away with table once table bottom passes');
  assert.equal(pinTopAt(-139, 1800, 45, 140).top, 140, 'adapts to 140px mobile header');
  // Execute only the pure config assignment and verify label coverage.
  const cfgScript = scripts.find((s) => s.includes('window.__CM_CONFIG__ ='));
  new Function('window', cfgScript)(sandboxWindow);
  const cfg = sandboxWindow.__CM_CONFIG__;
  assert.equal(cfg.maxCompare, MAX_COMPARE);
  assert.equal(cfg.minCompare, MIN_COMPARE);
  assert.equal(Object.keys(cfg.rightsLabels).length, 14);
  for (const [key, map] of Object.entries(cfg.rightsText)) {
    for (const [val, text] of Object.entries(map)) {
      assert.equal(typeof text, 'string', `rights label ${key}=${val}`);
      assert.ok(text.length > 0 && !text.includes('undefined') && !text.includes('null'), `bad rights label ${key}=${val}: ${text}`);
    }
  }
});

test('/compare checkbox markup stays in sync with comparison limits and valid script syntax', () => {
  const compareHtml = fs.readFileSync(path.join(root, 'compare.html'), 'utf-8');
  assert.ok(compareHtml.includes(`const COMPARE_MAX = ${MAX_COMPARE};`), 'COMPARE_MAX constant matches module MAX_COMPARE');
  assert.ok(compareHtml.includes('class="compare-check"') && compareHtml.includes('id="compareBar"') && compareHtml.includes('/compare/custom'));
  assert.ok(compareHtml.includes('(2–6 profiles)') && !compareHtml.includes('2–4'));
  assert.ok(compareHtml.includes('data-sort="rights"'));
  assert.ok(compareHtml.indexOf('data-sort="zdr"') < compareHtml.indexOf('data-sort="rights"'), 'Rights column sits after ZDR');
  assert.ok(compareHtml.indexOf('data-sort="rights"') < compareHtml.indexOf('data-sort="location"'), 'Rights column sits before Location');
  assert.ok(compareHtml.includes('colspan="10"') && !compareHtml.includes('colspan="9"'));

  const inlineScripts = [...compareHtml.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).filter((s) => s.includes('toggleCompareSelect'));
  assert.equal(inlineScripts.length, 1);
  assert.doesNotThrow(() => new Function(inlineScripts[0]));

  // Simulate the build-time RIGHTS_SUMMARY_FN injection and verify both script
  // syntax and that the inlined browser helper matches the module on all rows.
  const markerRe = /let rightsSummaryInfo = \/\*RIGHTS_SUMMARY_FN\*\/[^;]*;/;
  assert.ok(markerRe.test(inlineScripts[0]), 'RIGHTS_SUMMARY_FN marker present and single-statement');
  const builtScript = inlineScripts[0].replace(markerRe, () => `const rightsSummaryInfo = ${rightsSummaryInfo.toString()};`);
  assert.doesNotThrow(() => new Function(builtScript));
  const decl = builtScript.match(/const rightsSummaryInfo = function rightsSummaryInfo[\s\S]*?\n\};/);
  assert.ok(decl, 'injected rightsSummaryInfo function declaration found');
  const inlinedFn = new Function(`${decl[0]}; return rightsSummaryInfo;`)();
  for (const row of rows) assert.deepEqual(inlinedFn(row), rightsSummaryInfo(row), row.id);

  // Spot-check evidence grouping used for per-field cell quotes.
  const sample = rows.find((r) => r.id === 'amp-enterprise');
  assert.ok(evidenceForField(sample, 'rights').every((e) => e.field === 'rights'));
});

test('rightsSummaryInfo orders license scope cleanly and separates silent, client-only and missing', () => {
  const scopes = ['service-only', 'service-and-improvement', 'business-purposes', 'any-purpose', 'tier-dependent', 'silent'];
  const infos = scopes.map((contentLicenseScope) => rightsSummaryInfo({ rights: { contentLicenseScope, outputOwnership: 'user-owns', licenseModifiers: 'silent', label: 'L' } }));
  assert.deepEqual(infos.map((i) => i.main), [
    'Service-only license', 'Service + improvement license', 'Business-purpose license',
    'Any-purpose license', 'Tier-dependent license', 'Silent on license scope',
  ]);
  for (let i = 1; i < infos.length; i++) assert.ok(infos[i - 1].sortKey < infos[i].sortKey, `sort order ${scopes[i - 1]} < ${scopes[i]}`);
  assert.equal(infos[5].muted, true);
  assert.equal(infos[5].sub, 'User owns outputs');

  // Priority-ordered modifier chips regardless of array order.
  const tagged = rightsSummaryInfo({ rights: { contentLicenseScope: 'service-only', outputOwnership: 'license-to-use-only', label: 'L', licenseModifiers: ['non-exclusive', 'sublicensable', 'irrevocable', 'perpetual', 'worldwide'] } });
  assert.deepEqual(tagged.tags, ['Perpetual', 'Irrevocable', 'Sublicensable', 'Worldwide', 'Non-exclusive']);
  assert.equal(tagged.sub, 'Outputs licensed, not owned');

  const silentScope = rightsSummaryInfo({ rights: { contentLicenseScope: 'silent', outputOwnership: 'silent', licenseModifiers: 'silent' } });
  const clientOnly = rightsSummaryInfo({ id: 'pi', clientOnly: true });
  const notResearched = rightsSummaryInfo({ id: 'nex-agi' });
  assert.equal(clientOnly.main, 'Client-only tool');
  assert.equal(notResearched.main, 'Not researched');
  assert.equal(new Set([silentScope.main, clientOnly.main, notResearched.main]).size, 3);
  assert.equal(new Set([silentScope.sortKey, clientOnly.sortKey, notResearched.sortKey]).size, 3);
  assert.ok(infos[5].sortKey < clientOnly.sortKey && clientOnly.sortKey < notResearched.sortKey);

  // Standalone serialization never touches module closures.
  const standalone = new Function(`return (${rightsSummaryInfo.toString()});`)();
  for (const row of rows) assert.deepEqual(standalone(row), rightsSummaryInfo(row), `standalone ${row.id}`);
});

test('/compare license scope dropdown options and filterKey buckets stay in sync', () => {
  const compareHtml = fs.readFileSync(path.join(root, 'compare.html'), 'utf-8');
  const selectBlock = compareHtml.match(/<select id="licenseScope"[\s\S]*?<\/select>/);
  assert.ok(selectBlock, '#licenseScope dropdown present');
  const optionValues = [...selectBlock[0].matchAll(/<option value="([^"]+)">/g)].map((m) => m[1]);
  const expectedOptions = ['all', 'service-only', 'service-and-improvement', 'business-purposes', 'any-purpose', 'tier-dependent', 'silent', 'client-only', 'not-researched'];
  assert.deepEqual(optionValues, expectedOptions);
  assert.ok(compareHtml.includes("params.set('license', activeLicenseScope)"), 'license filter syncs to URL');

  // Mobile category grid must not use a dark rule background that fills empty cells.
  const mobileBlock = compareHtml.match(/@media \(max-width: 768px\) \{[\s\S]*?\n    \}/);
  assert.ok(mobileBlock);
  const filterTabsRule = mobileBlock[0].match(/\.filter-tabs \{[^}]*\}/)[0];
  assert.ok(!filterTabsRule.includes('background: var(--rule-strong)'), 'mobile tab grid has no dark empty cells');
  assert.ok(filterTabsRule.includes('background: var(--surface)'), 'mobile tab grid uses surface background');

  const counts = {};
  for (const row of rows) {
    const info = rightsSummaryInfo(row);
    assert.ok(optionValues.includes(info.filterKey), `${row.id} filterKey in dropdown options`);
    counts[info.filterKey] = (counts[info.filterKey] || 0) + 1;
  }
  assert.deepEqual(counts, {
    'service-only': 54, 'service-and-improvement': 29, 'business-purposes': 28,
    'any-purpose': 1, 'tier-dependent': 29, silent: 7, 'client-only': 6, 'not-researched': 2,
  });

  // Unbuilt fallback helper also computes filterKey identically on every dataset row.
  const fallbackStmt = compareHtml.match(/let rightsSummaryInfo = \/\*RIGHTS_SUMMARY_FN\*\/[^;]*;/)[0];
  const fallbackFn = new Function(`${fallbackStmt.replace('let rightsSummaryInfo =', 'var fn =')}; return fn;`)();
  for (const row of rows) assert.equal(fallbackFn(row).filterKey, rightsSummaryInfo(row).filterKey, `fallback ${row.id}`);
});

test('subprocessor notice labels keep business/working day units and never mislabel objection windows', () => {
  assert.equal(subprocessorNoticeInfo(dossiers.get('amp').subprocessors).label, "At least 10 business days' notice");
  assert.equal(subprocessorNoticeInfo(dossiers.get('cursor-privacy-on').subprocessors).label, "30 business days' notice");
  const perp = subprocessorNoticeInfo(dossiers.get('perplexity-api').subprocessors);
  assert.equal(perp.label, "10 business days' notice");
  assert.ok(perp.sub.includes('Model providers'));
  assert.equal(subprocessorNoticeInfo(dossiers.get('alibaba-qwen').subprocessors).label, "At least 10 working days' notice");
  const az = subprocessorNoticeInfo(dossiers.get('azure').subprocessors);
  assert.ok(az.label.includes('months') && az.label.includes('30 days') && !az.label.includes('-day notice'));
  assert.ok(subprocessorNoticeInfo(dossiers.get('openrouter').subprocessors).label.includes('future'));
  assert.ok(subprocessorNoticeInfo(dossiers.get('zro-free').subprocessors).sub.includes('Not active'));

  const mistral = subprocessorNoticeInfo(dossiers.get('mistral').subprocessors);
  assert.equal(mistral.label, 'Advance window not stated');
  assert.ok(mistral.sub.includes('10'));

  // Difference signatures compare the exact unit-bearing output, not raw noticeDays numbers.
  assert.notEqual(rowSignature('subNotice', {}, dossiers.get('daytona')), rowSignature('subNotice', {}, dossiers.get('mistral')));
  assert.notEqual(
    rowSignature('subNotice', {}, dossiers.get('perplexity-api')),
    rowSignature('subNotice', {}, { subprocessors: { summary: "10 days' notice before new subprocessor" } }),
  );

  // Serialized browser function must return byte-identical results to module helper.
  const page = renderCustomComparePage({ meta });
  const block = [...page.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).find((s) => s.includes('var subprocessorNoticeInfo ='));
  assert.ok(block, 'serialized helper block missing');
  const bodyOnly = block.replace(/;\(function customCompareClient[\s\S]*$/, '');
  const browserFns = new Function(`${bodyOnly}; return { subprocessorNoticeInfo, rowSignature };`)();
  for (const id of ['amp', 'cursor-privacy-on', 'azure', 'openrouter', 'zro-free', 'mistral', 'perplexity-api', 'alibaba-qwen']) {
    const sp = dossiers.get(id).subprocessors;
    assert.deepEqual(browserFns.subprocessorNoticeInfo(sp), subprocessorNoticeInfo(sp), id);
    assert.equal(browserFns.rowSignature('subNotice', {}, dossiers.get(id)), rowSignature('subNotice', {}, dossiers.get(id)), id);
  }
});
