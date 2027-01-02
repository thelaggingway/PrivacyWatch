// Downloadable comparison summary cards for /compare/custom. Pure, native SVG
// primitives only (<rect>, <text>, <image> — never <foreignObject>) so drawing on a
// canvas never taints in Safari. Functions below are serialized into the page's
// inline script via compareCardScriptHeader(), so they must not read module-level
// variables: all constants live inside function bodies and runtime data/config
// arrives via arguments.

import { charWidth, textWidth, textLines } from './cards.mjs';

// Field order, labels and pinned core rows per comparison view. Pool excludes
// ALWAYS_SHOW_ROWS (keyPoints, complianceQuotes, rightsEvidence) so comparable
// counts match summarizeRows on the live matrix (26 full / 12 privacy / 14 rights).
export function compareCardMeta() {
  return {
    core: {
      full: ['trainingDefault', 'retention', 'zdr'],
      privacy: ['trainingDefault', 'retention', 'zdr'],
      rights: ['rights:inputOwnership', 'rights:outputOwnership', 'rights:contentLicenseScope'],
    },
    priority: {
      full: [
        'trainingDefault', 'retention', 'zdr',
        'trainingOptOut', 'rights:inputOwnership', 'rights:outputOwnership', 'rights:contentLicenseScope',
        'rights:contentLicenseTraining', 'rights:licenseModifiers', 'location', 'subNotice',
        'rights:optOutLicenseEffect', 'rights:ipIndemnity', 'rights:licenseTerminationSurvival',
        'rights:derivedDataRights', 'rights:contentConfidentiality', 'rights:thirdPartyContentSharing',
        'rights:feedbackRights', 'dpa', 'hipaaBaa', 'soc2', 'rights:outputUniqueness',
        'rights:waiversAndRights', 'clientOnly', 'subList', 'subCount',
      ],
      privacy: [
        'trainingDefault', 'retention', 'zdr', 'trainingOptOut', 'clientOnly', 'location', 'subNotice',
        'dpa', 'hipaaBaa', 'soc2', 'subList', 'subCount',
      ],
      rights: [
        'rights:inputOwnership', 'rights:outputOwnership', 'rights:contentLicenseScope',
        'rights:contentLicenseTraining', 'rights:licenseModifiers', 'rights:optOutLicenseEffect',
        'rights:ipIndemnity', 'rights:licenseTerminationSurvival', 'rights:derivedDataRights',
        'rights:thirdPartyContentSharing', 'rights:feedbackRights', 'rights:contentConfidentiality',
        'rights:outputUniqueness', 'rights:waiversAndRights',
      ],
    },
    labels: {
      trainingDefault: 'Trains on your data?',
      trainingOptOut: 'Opt-out method',
      retention: 'Data retention',
      zdr: 'Zero data retention',
      clientOnly: 'Client-only scope',
      location: 'Data location',
      dpa: 'Public DPA',
      soc2: 'SOC 2 report',
      hipaaBaa: 'HIPAA BAA',
      subList: 'Subprocessor list',
      subCount: 'Listed subprocessors',
      subNotice: 'Subprocessor notice',
      'rights:inputOwnership': 'Input ownership',
      'rights:outputOwnership': 'Output ownership',
      'rights:outputUniqueness': 'Output uniqueness',
      'rights:contentLicenseScope': 'Content license scope',
      'rights:contentLicenseTraining': 'Training in license',
      'rights:licenseModifiers': 'License modifiers',
      'rights:licenseTerminationSurvival': 'License after termination',
      'rights:optOutLicenseEffect': 'Opt-out license effect',
      'rights:derivedDataRights': 'Derived / aggregate data',
      'rights:contentConfidentiality': 'Content confidentiality',
      'rights:thirdPartyContentSharing': 'Third-party sharing',
      'rights:feedbackRights': 'Feedback rights',
      'rights:ipIndemnity': 'IP indemnity',
      'rights:waiversAndRights': 'Rights waivers',
    },
    titles: {
      full: 'Privacy, ZDR & content rights',
      privacy: 'Privacy, training & retention',
      rights: 'Content & IP rights (Terms)',
    },
    viewLabels: { full: 'Full comparison', privacy: 'Privacy & ZDR', rights: 'Content & IP rights' },
  };
}

// One cell's card text. Retention ALWAYS uses row.retention.label (the scoped
// human label from providers.json, e.g. threads vs inference vs batch scope)
// rather than bare 'Fixed: N days' / 'Until deleted' pills. `missing` is true only
// for unresearched/missing values, never for 'silent' (a reviewed finding).
export function compareCardCellText(key, row, dossier, cfg, noticeInfoFn) {
  var r = row || {};
  var d = dossier || {};
  var ret = function (text, sub, tone, missing) { return { text: String(text || ''), sub: sub ? String(sub) : '', tone: tone || 'neutral', missing: Boolean(missing) }; };

  if (key === 'trainingDefault') {
    var t = r.training || {};
    var tTone = { off: 'good', 'opt-in': 'good', on: 'bad', permitted: 'bad', conflicting: 'bad', 'tier-dependent': 'warn', silent: 'warn' };
    var tText = t.label || (t.default && cfg.trainingDefault[t.default]) || 'Not researched';
    return ret(tText, '', tTone[t.default] || 'muted', !t.label && t.default === undefined);
  }
  if (key === 'retention') {
    var rt = r.retention || {};
    var rTone = { none: 'good', transient: 'good', fixed: 'neutral', 'until-deleted': 'warn', indefinite: 'bad', variable: 'warn', silent: 'warn' };
    var rText = rt.label || (rt.kind && cfg.retentionKind[rt.kind]) || 'Not researched';
    return ret(rText, '', rTone[rt.kind] || 'muted', !rt.label && rt.kind === undefined);
  }
  if (key === 'zdr') {
    var z = r.zdr || {};
    if (z.status === undefined) return ret('Not researched', '', 'muted', true);
    var st = (cfg.zdrStatus && cfg.zdrStatus[z.status]) || String(z.status);
    var acc = z.access && z.access !== 'none' && z.status !== 'none' ? ((cfg.zdrAccess && cfg.zdrAccess[z.access]) || z.access) : '';
    var zTone = z.status === 'full' ? 'good' : z.status === 'partial' ? 'warn' : 'muted';
    return ret(st + (acc ? ' · ' + acc : ''), z.label || '', zTone, false);
  }
  if (key.indexOf('rights:') === 0) {
    var sub = key.slice(7);
    var v = r.rights ? r.rights[sub] : undefined;
    if (v === undefined || v === null) return ret('Not researched', '', 'muted', true);
    if (v === 'silent') return ret('ToS silent', '', 'muted', false);
    if (Array.isArray(v)) {
      var tags = v.map(function (tag) { return (cfg.rightsTagLabels && cfg.rightsTagLabels[tag]) || tag; });
      return ret(tags.join(', '), '', 'neutral', false);
    }
    var txt = (cfg.rightsText && cfg.rightsText[sub] && cfg.rightsText[sub][v]) || String(v);
    return ret(txt, '', 'neutral', false);
  }
  if (key === 'trainingOptOut') {
    var oo = r.training ? r.training.optOut : undefined;
    if (oo === undefined) return ret('Not researched', '', 'muted', true);
    return ret((cfg.trainingOptOut && cfg.trainingOptOut[oo]) || String(oo), '', oo === 'none' ? 'bad' : 'neutral', false);
  }
  if (key === 'clientOnly') return ret(r.clientOnly ? 'Local / client only' : 'Hosted service', '', 'neutral', false);
  if (key === 'location') {
    var loc = r.location || {};
    return ret(loc.label || 'Not researched', '', 'neutral', loc.label === undefined);
  }
  if (key === 'dpa' || key === 'soc2' || key === 'hipaaBaa') {
    var cv = r.compliance ? r.compliance[key] : undefined;
    if (cv === undefined) return ret('Not researched', '', 'muted', true);
    return ret((cfg.compliance && cfg.compliance[key] && cfg.compliance[key][cv]) || String(cv), '', cv === 'none' || cv === 'silent' ? 'muted' : 'neutral', false);
  }
  if (key === 'subList') {
    var sp = d.subprocessors;
    if (!sp || sp.listType === undefined) return ret('Not stated', '', 'muted', true);
    return ret((cfg.listTypeLabel && cfg.listTypeLabel[sp.listType]) || String(sp.listType), '', 'neutral', false);
  }
  if (key === 'subCount') {
    var spc = d.subprocessors;
    if (!spc || typeof spc.count !== 'number') return ret('Not stated', '', 'muted', true);
    return ret(String(spc.count) + ' listed', '', 'neutral', false);
  }
  if (key === 'subNotice') {
    var spn = d.subprocessors;
    if (!spn) return ret('Not stated in dossier', '', 'muted', true);
    var info = noticeInfoFn(spn);
    return ret(info.label || 'Not stated in summary', info.sub || '', 'neutral', false);
  }
  return ret('Not researched', '', 'muted', true);
}

// Builds pure model for a comparison card from already-loaded rows + dossiers.
// input: { rows, dossiers, view, manualFields (null = auto), cfg }
// deps: { summarizeRows, noticeInfo }
export function compareCardModel(input, deps) {
  var meta = compareCardMeta();
  var view = input.view === 'rights' || input.view === 'privacy' ? input.view : 'full';
  var cfg = input.cfg || {};
  var rows = input.rows || [];
  var ds = input.dossiers || [];
  var n = rows.length;
  var prio = meta.priority[view];
  var coreKeys = meta.core[view];
  var sum = deps.summarizeRows(prio, rows, ds, []);

  function makeRow(k) {
    var isCore = coreKeys.indexOf(k) !== -1;
    var cells = rows.map(function (r, i) { return compareCardCellText(k, r, ds[i], cfg, deps.noticeInfo); });
    return { key: k, label: meta.labels[k] || k, core: isCore, shared: sum.identical.indexOf(k) !== -1, cells: cells };
  }

  // Auto pool: pinned core rows first, then researched value differences, then
  // differences that involve an unresearched ('Not researched') value so gaps in
  // our research never crowd out substantive terms differences.
  var coreRows = coreKeys.map(makeRow);
  var diffObjs = prio.filter(function (k) {
    return coreKeys.indexOf(k) === -1 && sum.differing.indexOf(k) !== -1;
  }).map(makeRow);
  var researchedDiffs = diffObjs.filter(function (r) { return !r.cells.some(function (c) { return c.missing; }); });
  var coverageDiffs = diffObjs.filter(function (r) { return r.cells.some(function (c) { return c.missing; }); });
  var autoCandidates = coreRows.concat(researchedDiffs, coverageDiffs);

  var manualActive = Array.isArray(input.manualFields) && input.manualFields.length > 0;
  var candidates = manualActive
    ? prio.filter(function (k) { return input.manualFields.indexOf(k) !== -1; }).map(makeRow)
    : autoCandidates;

  var columns = rows.map(function (r) {
    var hasLogo = Boolean(cfg.logoSlugs && cfg.logoSlugs[r.name]);
    return {
      id: r.id,
      name: r.name,
      surface: r.surface,
      categoryLabel: r.categoryLabel,
      rating: r.rating,
      ratingLabel: (cfg.rating && cfg.rating[r.rating]) || r.rating,
      incident: Boolean(r.incident),
      sourceDate: r.sourceDate || '',
      logoPath: hasLogo ? '/cards/' + r.id + '-landscape-logo.png' : '',
    };
  });

  var sharedClean = sum.identical.filter(function (k) { return k !== 'subCount' && k !== 'subList' && k !== 'clientOnly'; });
  var sharedLabels = sharedClean.slice(0, 4).map(function (k) { return meta.labels[k] || k; });
  var sharedNote = sharedLabels.length
    ? 'Shared across all ' + n + ': ' + sharedLabels.join(', ') + (sharedClean.length > 4 ? ' (+' + (sharedClean.length - 4) + ' more)' : '')
    : 'Compare shared fields and scope notes on the live comparison';

  return {
    view: view,
    title: meta.titles[view],
    viewLabel: meta.viewLabels[view],
    manual: manualActive,
    n: n,
    comparable: sum.comparable,
    differingCount: sum.differing.length,
    summaryLine: n + ' profiles · ' + sum.differing.length + ' of ' + sum.comparable + ' comparable fields differ',
    summaryNotice: 'SUMMARY ONLY: condensed comparison, not full terms. Training, retention and ZDR cover specific data scopes (e.g. threads vs inference). Read the live comparison for full text, exceptions and verbatim quotes.',
    sharedNote: sharedNote,
    columns: columns,
    candidates: candidates,
    autoKeys: autoCandidates.map(function (r) { return r.key; }),
    allViewKeys: prio.slice(),
    fontCss: cfg.cardFontCss || '',
  };
}

// Renders pure native SVG (no foreignObject) and measures every block before
// placing it so content never overflows the canvas or collides with the footer.
// Core rows keep full scope text untruncated; non-core rows cap lines for space.
// Returns { svg, fits, keptKeys, omittedLabels, height, usedBottom, footerTop }.
export function renderCompareCardSvg(model, shape) {
  var dims = {
    landscape: { W: 1200, H: 630, edge: 26, brandSize: 20, titleSize: 23, sumSize: 10.5, badgeSize: 9.5, iconS: 28,
      nameSize: 16, surfSize: 11, bodyBase: 13.5, minBody: 10, padY: 6, footSize: 10.5 },
    portrait: { W: 1080, H: 1350, edge: 34, brandSize: 26, titleSize: 30, sumSize: 12.5, badgeSize: 11, iconS: 36,
      nameSize: 20, surfSize: 13, bodyBase: 17.5, minBody: 11, padY: 10, footSize: 13 },
    a4: { W: 794, H: 1123, edge: 26, brandSize: 19, titleSize: 21, sumSize: 10, badgeSize: 8.5, iconS: 26,
      nameSize: 14, surfSize: 10, bodyBase: 13, minBody: 9.5, padY: 6, footSize: 10.5 },
  };
  var D = dims[shape] || dims.landscape;
  var W = D.W, H = D.H, edge = D.edge, IW = W - edge * 2;
  var n = Math.max(1, model.columns.length);
  var labelW = shape === 'landscape' ? (n >= 5 ? 155 : 190) : shape === 'portrait' ? (n >= 5 ? 180 : 225) : (n >= 5 ? 92 : 112);
  var colW = (IW - labelW) / n;
  var cellPadX = shape === 'a4' && n >= 5 ? 8 : 10;
  var labelTextW = labelW - 10;

  var SANS = "'Inter Tight',Helvetica Neue,Arial,sans-serif";
  var SERIF = "Fraunces,Georgia,serif";
  var MONO = "'IBM Plex Mono',Menlo,monospace";
  var PAPER = '#FBFAF7', INK = '#15151A', MUTED = '#62626A', ACCENT = '#1D4E89', RULE = '#E3E1DB', RED = '#B91C1C';
  var TONES = { good: '#15803D', warn: '#A16207', bad: '#B91C1C', muted: '#62626A', neutral: '#15151A' };
  var RATING_INK = { clean: '#15803D', guarded: '#A16207', caution: '#C2410C', 'high-risk': '#B91C1C', unverified: '#62626A' };

  function esc(s) {
    return String(s === undefined || s === null ? '' : s).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '').replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function f1(v) { return Math.round(v * 100) / 100; }
  function fontStack(f) { return f === 'serif' ? SERIF : f === 'mono' ? MONO : SANS; }
  function txt(x, y, str, size, weight, fill, family, anchor) {
    return '<text x="' + f1(x) + '" y="' + f1(y) + '" font-family="' + fontStack(family || 'sans') + '" font-size="' + f1(size) + '" font-weight="' + (weight || 400) + '" fill="' + fill + '"' + (anchor ? ' text-anchor="' + anchor + '"' : '') + '>' + esc(str) + '</text>';
  }
  function capLines(arr, max, width, size, weight, family) {
    if (arr.length <= max) return arr;
    var last = arr[max - 1].replace(/[\s,;:–—-]+$/, '');
    while (last.length > 1 && textWidth(last + '…', size, weight, family || 'sans') > width) last = last.slice(0, -1);
    var out = arr.slice(0, max);
    out[max - 1] = last + '…';
    return out;
  }

  var parts = [];
  parts.push('<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="' + PAPER + '"/>');

  // 1. Brand masthead.
  var y = edge;
  parts.push('<text x="' + edge + '" y="' + f1(y + D.brandSize) + '" font-family="' + SERIF + '" font-size="' + D.brandSize + '" font-weight="800" xml:space="preserve"><tspan fill="' + INK + '">The Fine </tspan><tspan fill="' + ACCENT + '">Print</tspan></text>');
  var rightTag = 'PROVIDER COMPARISON · ' + String(model.viewLabel).toUpperCase();
  parts.push(txt(W - edge, y + D.brandSize - 2, rightTag, D.sumSize - 0.5, 500, MUTED, 'mono', 'end'));
  y += D.brandSize + 9;
  parts.push('<rect x="' + edge + '" y="' + f1(y) + '" width="' + IW + '" height="2.5" fill="' + INK + '"/>');
  y += 11;

  // 2. Title + summary count.
  var titleLH = D.titleSize * 1.15;
  parts.push(txt(edge, y + D.titleSize, model.title, D.titleSize, 800, INK, 'serif'));
  var sumBase = y + titleLH + D.sumSize * 1.35;
  parts.push(txt(edge, sumBase, model.summaryLine + (model.manual ? ' · custom fields' : ''), D.sumSize, 500, MUTED, 'mono'));
  y = sumBase + D.sumSize * 1.1 + 10;

  // 3. Prominent scope / summary-only notice banner above the table.
  var bannerSize = shape === 'portrait' ? 13 : 11;
  var bannerLH = bannerSize * 1.38;
  var bannerPadY = 7;
  var bLines = textLines(model.summaryNotice, bannerSize, IW - 32, 600, 'sans');
  var bannerH = bLines.length * bannerLH + bannerPadY * 2;
  parts.push('<rect x="' + edge + '" y="' + f1(y) + '" width="' + IW + '" height="' + f1(bannerH) + '" fill="#F3EFE6"/>');
  parts.push('<rect x="' + edge + '" y="' + f1(y) + '" width="5" height="' + f1(bannerH) + '" fill="' + ACCENT + '"/>');
  bLines.forEach(function (ln, i) {
    parts.push(txt(edge + 14, y + bannerPadY + bannerSize * 0.95 + i * bannerLH, ln, bannerSize, 600, INK, 'sans'));
  });
  y += bannerH + 10;
  var bodyTopY = y;

  // 4. Footer budget reserved up front so the table can never touch the footer.
  var footSize = D.footSize, footSubSize = footSize - 1;
  var footLH = footSize * 1.38, footSubLH = footSubSize * 1.32;
  var rightW = Math.max(textWidth('thefineprint.dev', footSize, 600, 'mono'), textWidth('Not legal advice', footSubSize, 500, 'mono')) + 24;
  var lw = IW - rightW - 20;
  var leftFootH = 2 * footLH + 4 + 2 * footSubLH;
  var rightFootH = footLH + 3 + footSubLH;
  var legendSize = Math.max(9, footSubSize - 0.5);
  var legendH = legendSize * 1.3 + 8;
  var footH = legendH + 2 + 8 + Math.max(leftFootH, rightFootH) + 4;
  var footerTopY = H - edge - footH;

  // 5. Column header block measurement (height from wrapped name + surface + stamp).
  var iconS = D.iconS;
  var nameSize = n >= 5 ? D.nameSize - 1.5 : D.nameSize;
  var surfSize = n >= 5 ? D.surfSize - 0.5 : D.surfSize;
  var nameLH = nameSize * 1.12, surfLH = surfSize * 1.25;
  var stSize = D.badgeSize, stampH = stSize + 8;
  var colHeads = model.columns.map(function (col) {
    var hasLogo = Boolean(col.logoPath);
    var textW = Math.max(30, colW - 2 * cellPadX - (hasLogo ? iconS + 8 : 0));
    var nL = capLines(textLines(col.name, nameSize, textW, 800, 'serif'), 2, textW, nameSize, 800, 'serif');
    var sL = capLines(textLines(col.surface, surfSize, textW, 400, 'sans'), 2, textW, surfSize, 400, 'sans');
    var stampLabel = String(col.ratingLabel).toUpperCase();
    var stampW = textWidth(stampLabel, stSize, 600, 'mono') + 12;
    var incW = col.incident ? textWidth('▲ INCIDENT', stSize - 1, 600, 'mono') : 0;
    var incInline = Boolean(col.incident) && (stampW + 8 + incW <= colW - 2 * cellPadX);
    var incExtraH = col.incident && !incInline ? stSize * 1.55 : 0;
    var topBlockH = Math.max(hasLogo ? iconS : 0, nL.length * nameLH + (sL.length ? 3 + sL.length * surfLH : 0));
    return { col: col, textW: textW, nL: nL, sL: sL, stampW: stampW, stampLabel: stampLabel, incInline: incInline, incExtraH: incExtraH, topBlockH: topBlockH };
  });
  var maxProvH = Math.max.apply(null, colHeads.map(function (h) { return h.topBlockH + 6 + stampH + h.incExtraH; }).concat([20]));
  var headRowH = 8 + maxProvH + 8;

  // 6. Row measurement with adaptive body size until pinned core rows fit budget.
  var tableBudgetH = (footerTopY - 10) - bodyTopY;
  var rowsBudgetH = tableBudgetH - headRowH;
  var size = D.bodyBase;

  function measureAll(sz) {
    var sS = Math.max(9.5, sz * 0.78), sLH = sS * 1.25, lS = Math.max(10, sz * 0.84), lLH = lS * 1.25, tLH = sz * 1.25;
    return model.candidates.map(function (r) {
      var labelLines = textLines(r.label, lS, labelTextW, 600, 'sans');
      var sharedH = r.shared ? lS + 5 : 0;
      var labelBlockH = labelLines.length * lLH + sharedH;
      var wraps = r.cells.map(function (c) {
        var tL = textLines(c.text, sz, colW - 2 * cellPadX, 600, 'sans');
        if (!r.core) tL = capLines(tL, 3, colW - 2 * cellPadX, sz, 600, 'sans');
        var sL = c.sub ? textLines(c.sub, sS, colW - 2 * cellPadX, 400, 'sans') : [];
        if (!r.core) sL = capLines(sL, 2, colW - 2 * cellPadX, sS, 400, 'sans');
        return { tL: tL, sL: sL };
      });
      var cellBlocks = wraps.map(function (w) { return w.tL.length * tLH + (w.sL.length ? 3 + w.sL.length * sLH : 0); });
      var maxCellH = Math.max.apply(null, cellBlocks.concat([sz]));
      return { row: r, h: Math.max(labelBlockH, maxCellH) + D.padY * 2, contentH: Math.max(labelBlockH, maxCellH), labelBlockH: labelBlockH, labelLines: labelLines, wraps: wraps, cellBlocks: cellBlocks, sz: sz, sS: sS, sLH: sLH, lS: lS, lLH: lLH, tLH: tLH };
    });
  }

  var measured = measureAll(size);
  var coreSum = measured.filter(function (m) { return m.row.core; }).reduce(function (a, m) { return a + m.h; }, 0);
  while (coreSum > rowsBudgetH && size > D.minBody + 0.01) {
    size = Math.max(D.minBody, size - 0.5);
    measured = measureAll(size);
    coreSum = measured.filter(function (m) { return m.row.core; }).reduce(function (a, m) { return a + m.h; }, 0);
  }

  var keepSet = {};
  measured.forEach(function (m) { if (m.row.core) keepSet[m.row.key] = true; });
  var usedSum = coreSum;
  measured.forEach(function (m) {
    if (m.row.core || keepSet[m.row.key]) return;
    if (usedSum + m.h <= rowsBudgetH) { keepSet[m.row.key] = true; usedSum += m.h; }
  });
  var keptMeasured = measured.filter(function (m) { return keepSet[m.row.key]; });
  var omittedLabels = measured.filter(function (m) { return !keepSet[m.row.key]; }).map(function (m) { return m.row.label; });

  var maxExtra = shape === 'landscape' ? 26 : 44;
  var slack = Math.max(0, rowsBudgetH - usedSum);
  var extraPerRow = keptMeasured.length ? Math.min(maxExtra, Math.floor(slack / keptMeasured.length)) : 0;

  // 7. Draw table header background, vertical rules, and rows.
  var actualSum = keptMeasured.reduce(function (a, m) { return a + m.h + extraPerRow; }, 0);
  var tableBottomY = bodyTopY + headRowH + actualSum;

  parts.push('<rect x="' + edge + '" y="' + f1(bodyTopY) + '" width="' + IW + '" height="' + f1(headRowH) + '" fill="#F4F2ED"/>');
  // Core row tints behind cell text.
  var drawCursor = bodyTopY + headRowH;
  keptMeasured.forEach(function (m) {
    if (m.row.core) parts.push('<rect x="' + edge + '" y="' + f1(drawCursor) + '" width="' + IW + '" height="' + f1(m.h + extraPerRow) + '" fill="#F4F6FA"/>');
    drawCursor += m.h + extraPerRow;
  });
  // Vertical column hairlines.
  for (var ci = 1; ci <= n; ci++) {
    var vx = edge + labelW + (ci - 1) * colW;
    parts.push('<rect x="' + f1(vx) + '" y="' + f1(bodyTopY) + '" width="1" height="' + f1(tableBottomY - bodyTopY) + '" fill="' + RULE + '"/>');
  }
  // Header label + cells.
  parts.push(txt(edge, bodyTopY + 8 + nameSize, 'ATTRIBUTE', Math.max(9.5, D.sumSize - 1), 500, MUTED, 'mono'));
  colHeads.forEach(function (ch, i) {
    var col = ch.col;
    var cellX = edge + labelW + i * colW;
    var baseX = cellX + cellPadX;
    var hasLogo = Boolean(col.logoPath);
    var textX = hasLogo ? baseX + iconS + 8 : baseX;
    if (hasLogo) {
      parts.push('<rect x="' + f1(baseX) + '" y="' + f1(bodyTopY + 8) + '" width="' + iconS + '" height="' + iconS + '" rx="6" fill="#FFFFFF" stroke="' + RULE + '"/>');
      parts.push('<image href="' + esc(col.logoPath) + '" x="' + f1(baseX + 1) + '" y="' + f1(bodyTopY + 9) + '" width="' + f1(iconS - 2) + '" height="' + f1(iconS - 2) + '" preserveAspectRatio="xMidYMid meet"/>');
    }
    ch.nL.forEach(function (ln, li) {
      parts.push(txt(textX, bodyTopY + 8 + nameSize + li * nameLH, ln, nameSize, 800, INK, 'serif'));
    });
    var sTop = bodyTopY + 8 + ch.nL.length * nameLH + 3;
    ch.sL.forEach(function (ln, si) {
      parts.push(txt(textX, sTop + surfSize + si * surfLH, ln, surfSize, 400, MUTED, 'sans'));
    });
    var stY = bodyTopY + 8 + ch.topBlockH + 6;
    var inkCol = RATING_INK[col.rating] || MUTED;
    parts.push('<rect x="' + f1(baseX) + '" y="' + f1(stY) + '" width="' + f1(ch.stampW) + '" height="' + f1(stampH) + '" rx="4" fill="none" stroke="' + inkCol + '" stroke-width="1.6"/>');
    parts.push(txt(baseX + ch.stampW / 2, stY + stSize * 1.32, ch.stampLabel, stSize, 600, inkCol, 'mono', 'middle'));
    if (col.incident) {
      var incX = ch.incInline ? baseX + ch.stampW + 8 : baseX;
      var incY = ch.incInline ? stY + stSize * 1.32 : stY + stampH + stSize * 1.15;
      parts.push(txt(incX, incY, '▲ INCIDENT', stSize - 1, 600, RED, 'mono'));
    }
  });

  // Header bottom rule + body rows.
  parts.push('<rect x="' + edge + '" y="' + f1(bodyTopY + headRowH - 2) + '" width="' + IW + '" height="2" fill="' + INK + '"/>');
  var rowTop = bodyTopY + headRowH;
  keptMeasured.forEach(function (m) {
    var rowH = m.h + extraPerRow;
    var labelTop = rowTop + (rowH - m.labelBlockH) / 2;
    m.labelLines.forEach(function (ln, li) {
      parts.push(txt(edge, labelTop + m.lS + li * m.lLH, ln, m.lS, 600, INK, 'sans'));
    });
    if (m.row.shared) {
      parts.push(txt(edge, labelTop + m.labelLines.length * m.lLH + m.lS, 'SHARED', Math.max(9, m.lS - 2), 500, MUTED, 'mono'));
    }
    m.wraps.forEach(function (w, ci) {
      var cx = edge + labelW + ci * colW + cellPadX;
      var tone = m.row.cells[ci].tone || 'neutral';
      var fill = TONES[tone] || INK;
      var cellTop = rowTop + (rowH - m.cellBlocks[ci]) / 2;
      w.tL.forEach(function (ln, ti) {
        parts.push(txt(cx, cellTop + m.sz + ti * m.tLH, ln, m.sz, 600, fill, 'sans'));
      });
      var subTop = cellTop + w.tL.length * m.tLH + 3;
      w.sL.forEach(function (ln, si) {
        parts.push(txt(cx, subTop + m.sS + si * m.sLH, ln, m.sS, 400, MUTED, 'sans'));
      });
    });
    rowTop += rowH;
    parts.push('<rect x="' + edge + '" y="' + f1(rowTop - 1) + '" width="' + IW + '" height="1" fill="' + RULE + '"/>');
  });
  parts.push('<rect x="' + edge + '" y="' + f1(tableBottomY - 2) + '" width="' + IW + '" height="2" fill="' + INK + '"/>');

  // 8. Footer (legend above rule, shared labels, omitted fields note, site + not-legal line).
  parts.push(txt(edge, footerTopY + legendSize, 'Core rows tinted · ToS silent = reviewed, not addressed · Not researched = not yet checked', legendSize, 400, MUTED, 'sans'));
  parts.push('<rect x="' + edge + '" y="' + f1(footerTopY + legendH) + '" width="' + IW + '" height="2" fill="' + INK + '"/>');
  var footBaseY = footerTopY + legendH + 2 + 8;
  var omittedStr;
  if (omittedLabels.length) {
    var firstOmit = omittedLabels.slice(0, 3).join(', ');
    omittedStr = 'Also on live sheet: ' + firstOmit + (omittedLabels.length > 3 ? ' and ' + (omittedLabels.length - 3) + ' more fields' : '');
  } else if (model.manual) {
    omittedStr = 'Custom field selection shown · Pair with Copy share link for verbatim quotes';
  } else {
    omittedStr = 'All differing fields for this view fit on card · Pair with Copy share link for quotes';
  }
  var sharedLines = capLines(textLines(model.sharedNote, footSize, lw, 600, 'sans'), 2, lw, footSize, 600, 'sans');
  var omitLines = capLines(textLines(omittedStr, footSubSize, lw, 400, 'sans'), 2, lw, footSubSize, 400, 'sans');
  sharedLines.forEach(function (ln, i) {
    parts.push(txt(edge, footBaseY + footSize + i * footLH, ln, footSize, 600, INK, 'sans'));
  });
  omitLines.forEach(function (ln, i) {
    parts.push(txt(edge, footBaseY + 2 * footLH + 4 + footSubSize + i * footSubLH, ln, footSubSize, 400, MUTED, 'sans'));
  });
  parts.push(txt(W - edge, footBaseY + footSize, 'thefineprint.dev', footSize, 600, ACCENT, 'mono', 'end'));
  parts.push(txt(W - edge, footBaseY + footLH + 3 + footSubSize, 'Not legal advice', footSubSize, 500, MUTED, 'mono', 'end'));

  var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '"><title>' + esc(model.title + ' — The Fine Print') + '</title><style>' + (model.fontCss || '') + '</style>' + parts.join('') + '</svg>';
  var fits = coreSum <= rowsBudgetH + 0.5 && tableBottomY <= footerTopY;
  return { svg: svg, fits: fits, keptKeys: keptMeasured.map(function (m) { return m.row.key; }), omittedLabels: omittedLabels, height: H, usedBottom: f1(tableBottomY), footerTop: f1(footerTopY) };
}

// Serializes card pure functions + text helpers in dependency order as top-level
// `var` declarations. Used verbatim in the /compare/custom inline script AND in
// unit tests so Node tests run byte-identical code to the browser.
export function compareCardScriptHeader() {
  return [
    ['charWidth', charWidth],
    ['textWidth', textWidth],
    ['textLines', textLines],
    ['compareCardMeta', compareCardMeta],
    ['compareCardCellText', compareCardCellText],
    ['compareCardModel', compareCardModel],
    ['renderCompareCardSvg', renderCompareCardSvg],
  ].map(function (pair) { return 'var ' + pair[0] + ' = ' + pair[1].toString() + ';'; }).join('\n');
}
