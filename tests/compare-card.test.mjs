import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { compareCardMeta, compareCardModel, renderCompareCardSvg, compareCardScriptHeader } from '../scripts/lib/compare-card.mjs';
import { subprocessorNoticeInfo } from '../scripts/lib/briefs.mjs';
import { assertWellFormed } from '../scripts/lib/cards.mjs';
import { renderCustomComparePage, summarizeRows } from '../scripts/lib/compare-matrix.mjs';
import { loadDossiers } from '../scripts/lib/dossiers.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');
const dataset = JSON.parse(fs.readFileSync(path.join(root, 'providers.json'), 'utf-8'));
const rows = dataset.providers;
const byId = new Map(rows.map((r) => [r.id, r]));
const dossiers = loadDossiers(root);

// Extract real __CM_CONFIG__ from the page so card cfg matches browser exactly.
const page = renderCustomComparePage({ meta: dataset.meta });
const cfgScript = [...page.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).find((s) => s.includes('window.__CM_CONFIG__ ='));
const win = {};
new Function('window', cfgScript)(win);
const cfg = win.__CM_CONFIG__;

const deps = { summarizeRows, noticeInfo: subprocessorNoticeInfo };
const ser = new Function(`${compareCardScriptHeader()}; return { compareCardMeta, compareCardModel, renderCompareCardSvg };`)();

function inputFor(ids, view = 'full', manualFields = null) {
  return {
    rows: ids.map((id) => byId.get(id)),
    dossiers: ids.map((id) => dossiers.get(id) || null),
    view,
    manualFields,
    cfg,
  };
}

test('card candidate pools match view comparable counts (26 full / 12 privacy / 14 rights)', () => {
  const meta = compareCardMeta();
  assert.equal(meta.priority.full.length, 26);
  assert.equal(new Set(meta.priority.full).size, 26);
  assert.equal(meta.priority.privacy.length, 12);
  assert.equal(new Set(meta.priority.privacy).size, 12);
  assert.equal(meta.priority.rights.length, 14);
  assert.equal(new Set(meta.priority.rights).size, 14);
  for (const k of Object.keys(cfg.rightsLabels)) {
    assert.ok(meta.priority.rights.includes(`rights:${k}`), `rights pool missing ${k}`);
    assert.ok(meta.priority.full.includes(`rights:${k}`), `full pool missing rights:${k}`);
  }
  for (const k of ['trainingDefault', 'trainingOptOut', 'retention', 'zdr', 'clientOnly', 'location', 'dpa', 'soc2', 'hipaaBaa', 'subList', 'subCount', 'subNotice']) {
    assert.ok(meta.priority.full.includes(k), `full pool missing ${k}`);
  }
  for (const view of ['full', 'privacy', 'rights']) {
    for (const k of meta.priority[view]) {
      assert.ok(typeof meta.labels[k] === 'string' && meta.labels[k].length > 0 && meta.labels[k] !== k && !meta.labels[k].startsWith('rights:'), `human label required for ${k}`);
    }
  }

  for (const [view, count] of [['full', 26], ['privacy', 12], ['rights', 14]]) {
    const m = compareCardModel(inputFor(['openai-chatgpt', 'openai-api', 'xai-grok-consumer', 'xai-api'], view), deps);
    assert.equal(m.comparable, count, `${view} comparable matches matrix`);
    assert.equal(m.allViewKeys.length, count);
    assert.ok(m.candidates.slice(0, meta.core[view].length).every((r) => r.core), `${view} core rows first`);
  }
});

test('retention and ZDR cards keep scope labels and never emit bare duration pills', () => {
  const ids = ['amp', 'amp-enterprise', 'openai-api', 'openai-chatgpt', 'cursor-privacy-on'];
  const m = compareCardModel(inputFor(ids, 'full'), deps);
  const retRow = m.candidates.find((r) => r.key === 'retention');
  const zdrRow = m.candidates.find((r) => r.key === 'zdr');
  assert.ok(retRow && zdrRow);
  retRow.cells.forEach((c, i) => assert.equal(c.text, rows.find((r) => r.id === ids[i]).retention.label));
  zdrRow.cells.forEach((c, i) => assert.equal(c.sub, byId.get(ids[i]).zdr.label));

  const ampRet = retRow.cells[0].text;
  assert.ok(ampRet.includes('Threads') && ampRet.includes('MDR'), `amp retention scope explicit: ${ampRet}`);
  assert.ok(m.summaryNotice.includes('SUMMARY ONLY') && m.summaryNotice.includes('scopes'));

  // Every non-core retention representation never reduces to bare Fixed/Until pills.
  for (const c of retRow.cells) assert.ok(!/^Fixed: \d+ days$/.test(c.text) && c.text !== 'Until deleted');
});

test('silent is distinct from missing and coverage-gap differences rank after researched ones', () => {
  const a = structuredClone(byId.get('openai-chatgpt'));
  const b = structuredClone(byId.get('openai-api'));
  a.rights = { ...(a.rights || {}), outputOwnership: 'silent' };
  b.rights = { ...(b.rights || {}), outputOwnership: undefined };
  // Synthetic comparison using meta/cell helper directly via model on real differing pair:
  const m = compareCardModel(inputFor(['cursor-privacy-on', 'amp-enterprise', 'openai-api'], 'full'), deps);
  const silentCell = m.candidates.flatMap((r) => r.cells).find((c) => c.text === 'ToS silent');
  const notResCell = m.candidates.flatMap((r) => r.cells).find((c) => c.text === 'Not researched');
  assert.ok(silentCell && !silentCell.missing, 'ToS silent is a reviewed finding');
  assert.ok(notResCell && notResCell.missing, 'Not researched flagged as coverage gap');

  // Verify researched differences appear before coverage differences after core rows.
  let seenCoverage = false;
  const coreLen = metaCoreLen(m.view);
  m.candidates.slice(coreLen).forEach((r) => {
    const hasMissing = r.cells.some((c) => c.missing);
    if (hasMissing) seenCoverage = true;
    else assert.equal(seenCoverage, false, `researched diff ${r.key} should precede coverage diffs`);
  });
  function metaCoreLen(view) { return compareCardMeta().core[view].length; }
});

test('native SVG layout never uses foreignObject, is XML well-formed and never overflows across shapes/views/counts', () => {
  const hardestIds = [...rows]
    .sort((a, b) => (b.training.label.length + b.retention.label.length + b.zdr.label.length) - (a.training.label.length + a.retention.label.length + a.zdr.label.length))
    .slice(0, 6)
    .map((r) => r.id);

  const selections = [
    ['cursor-privacy-on', 'amp-enterprise', 'openai-api'],
    ['openai-chatgpt', 'openai-api'],
    ['openai-chatgpt', 'openai-api', 'xai-grok-consumer', 'xai-api'],
    ['openai-chatgpt', 'openai-api', 'xai-grok-consumer', 'xai-api', 'amp', 'amp-enterprise'],
    hardestIds,
    // 8 rows where all three core rows have maximum possible combined length:
    [...rows].sort((a, b) => b.retention.label.length - a.retention.label.length).slice(0, 6).map((r) => r.id),
    // Manual narrow rights-only or shared-only fields:
    ['anthropic-api', 'mistral'],
  ];
  // 12 deterministic random profile combinations (2–6 surfaces each).
  let seed = 20270102;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let k = 0; k < 12; k++) {
    const targetN = 2 + Math.floor(rand() * 5);
    const picked = new Set();
    while (picked.size < targetN) picked.add(rows[Math.floor(rand() * rows.length)].id);
    selections.push([...picked]);
  }

  let totalRenders = 0;
  for (const ids of selections) {
    for (const view of ['full', 'privacy', 'rights']) {
      for (const shape of ['landscape', 'portrait', 'a4']) {
        const model = ser.compareCardModel(inputFor(ids, view), deps);
        const res = ser.renderCompareCardSvg(model, shape);
        const tag = `${ids.length} profiles ${view} ${shape}`;
        totalRenders += 1;
        assert.equal(res.fits, true, `${tag}: fits flag must be true`);
        assert.ok(res.usedBottom <= res.footerTop - 5, `${tag}: table bottom ${res.usedBottom} above footer ${res.footerTop}`);
        assert.ok(!res.svg.includes('<foreignObject'), `${tag}: no foreignObject`);
        assert.doesNotThrow(() => assertWellFormed(res.svg), `${tag}: well-formed XML`);
        if (!model.manual) {
          for (const k of compareCardMeta().core[view]) assert.ok(res.keptKeys.includes(k), `${tag}: core row ${k} kept`);
        }
        // Logo <image> count matches logoPath columns (missing logos draw text-only cleanly).
        const imgCount = (res.svg.match(/<image /g) || []).length;
        assert.equal(imgCount, model.columns.filter((c) => c.logoPath).length, `${tag}: logo images match logoPath`);
      }
    }
  }
  assert.ok(totalRenders >= 100, `ran ${totalRenders} renders`);
});

test('serialized script header runs standalone and matches module output byte-for-byte', () => {
  const ids = ['openai-chatgpt', 'openai-api', 'xai-grok-consumer', 'xai-api'];
  for (const view of ['full', 'privacy', 'rights']) {
    for (const shape of ['landscape', 'portrait', 'a4']) {
      const m1 = compareCardModel(inputFor(ids, view), deps);
      const s1 = renderCompareCardSvg(m1, shape);
      const m2 = ser.compareCardModel(inputFor(ids, view), deps);
      const s2 = ser.renderCompareCardSvg(m2, shape);
      assert.equal(s2.svg, s1.svg, `${view}/${shape} serialized svg matches module`);
      assert.deepEqual(s2.keptKeys, s1.keptKeys);
    }
  }
});

test('page emits download menu, field panel and serialized card code inline', () => {
  assert.ok(page.includes('id="cmCardMenuToggle"') && page.includes('id="cmCardMenu"'), 'download menu present');
  assert.equal([...page.matchAll(/data-cm-card-shape="(landscape|portrait|a4)"/g)].length, 3, 'three shape buttons');
  assert.ok(page.includes('id="cmFieldsPanel"') && page.includes('id="cmFieldsGrid"') && page.includes('id="cmFieldsAutoBtn"'), 'field chooser panel present');
  assert.ok(page.includes('var renderCompareCardSvg =') && page.includes('function downloadCompareCard(shape)'), 'card functions inlined in client script');
  const inlineScripts = [...page.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).filter((s) => s.trim());
  for (const s of inlineScripts) assert.doesNotThrow(() => new Function(s), 'inline script syntax valid');
});

test('manual field selection overrides auto pick and respects order/fit', () => {
  const manual = ['rights:ipIndemnity', 'location'];
  const m = compareCardModel(inputFor(['cursor-privacy-on', 'amp-enterprise', 'openai-api'], 'full', manual), deps);
  assert.equal(m.manual, true);
  assert.deepEqual(m.candidates.map((r) => r.key), ['location', 'rights:ipIndemnity']);
  for (const shape of ['landscape', 'portrait', 'a4']) {
    const res = renderCompareCardSvg(m, shape);
    assert.deepEqual(res.keptKeys, ['location', 'rights:ipIndemnity'], `${shape} manual fields both fit`);
    assert.equal(res.omittedLabels.length, 0);
  }
});
