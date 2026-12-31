(function () {
  var forms = document.querySelectorAll('.global-search');
  if (!forms.length) return;

  var RATING_LABEL = {
    clean: 'Clean',
    guarded: 'Guarded',
    caution: 'Caution',
    'high-risk': 'High Risk',
    unverified: 'Unverified',
  };

  var indexPromise = null;
  var indexData = null;

  function loadIndex() {
    if (indexData) return Promise.resolve(indexData);
    if (!indexPromise) {
      indexPromise = fetch('/search-index.json', { credentials: 'same-origin' })
        .then(function (res) {
          if (!res.ok) throw new Error('HTTP ' + res.status);
          return res.json();
        })
        .then(function (rows) {
          indexData = rows.map(function (r) {
            var nameL = (r.name || '').toLowerCase();
            var idL = (r.id || '').toLowerCase();
            var aliasL = (r.aliases || []).join(' ').toLowerCase();
            var surfaceL = (r.surface || '').toLowerCase();
            var catL = ((r.category || '') + ' ' + (r.categoryLabel || '')).toLowerCase();
            var tagL = ((r.rating || '') + ' ' + (r.tags || []).join(' ')).toLowerCase();
            var bodyL = (r.body || '').toLowerCase();
            return {
              raw: r,
              nameL: nameL,
              idL: idL,
              aliasL: aliasL,
              surfaceL: surfaceL,
              catL: catL,
              tagL: tagL,
              bodyL: bodyL,
              allL: [idL, nameL, aliasL, surfaceL, catL, tagL, bodyL].join(' '),
            };
          });
          return indexData;
        })
        .catch(function () {
          indexPromise = null;
          return [];
        });
    }
    return indexPromise;
  }

  function escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function snippetFor(item, tokens) {
    var body = item.raw.body || '';
    var bodyL = item.bodyL;
    var bestIdx = -1;
    for (var i = 0; i < tokens.length; i++) {
      var t = tokens[i];
      if (item.nameL.indexOf(t) !== -1 || item.surfaceL.indexOf(t) !== -1) continue;
      var idx = bodyL.indexOf(t);
      if (idx !== -1) { bestIdx = idx; break; }
    }
    if (bestIdx === -1) return item.raw.gist || '';
    var start = Math.max(0, bestIdx - 28);
    var end = Math.min(body.length, bestIdx + 68);
    var prefix = start > 0 ? '…' : '';
    var suffix = end < body.length ? '…' : '';
    return prefix + body.slice(start, end).trim() + suffix;
  }

  function searchRecords(rows, query) {
    var trimmed = query.trim().toLowerCase();
    if (!trimmed) return { total: 0, items: [] };
    var tokens = trimmed.split(/\s+/).filter(Boolean);
    var matches = [];

    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      var ok = true;
      for (var j = 0; j < tokens.length; j++) {
        if (r.allL.indexOf(tokens[j]) === -1) { ok = false; break; }
      }
      if (!ok) continue;

      var score = 0;
      if (r.idL === trimmed || r.nameL === trimmed) score += 120;
      else if (r.nameL.indexOf(trimmed) === 0 || r.idL.indexOf(trimmed) === 0) score += 70;
      else if (r.nameL.indexOf(trimmed) !== -1 || r.aliasL.indexOf(trimmed) !== -1) score += 45;

      for (var k = 0; k < tokens.length; k++) {
        var t = tokens[k];
        if (r.nameL.indexOf(t) === 0 || r.aliasL.indexOf(t) === 0) score += 32;
        else if (r.nameL.indexOf(t) !== -1 || r.aliasL.indexOf(t) !== -1 || r.idL.indexOf(t) !== -1) score += 22;
        if (r.surfaceL.indexOf(t) !== -1) score += 14;
        if (r.catL.indexOf(t) !== -1 || r.tagL.indexOf(t) !== -1) score += 12;
        if (r.bodyL.indexOf(t) !== -1) score += 4;
      }
      matches.push({ item: r, score: score });
    }

    matches.sort(function (a, b) {
      return b.score - a.score ||
        a.item.raw.name.localeCompare(b.item.raw.name) ||
        a.item.raw.surface.localeCompare(b.item.raw.surface);
    });

    return {
      total: matches.length,
      items: matches.slice(0, 8).map(function (m) {
        return {
          raw: m.item.raw,
          snippet: snippetFor(m.item, tokens),
        };
      }),
    };
  }

  function applyOnDirectory(query) {
    var dirInput = document.getElementById('q');
    var dirSection = document.getElementById('directory');
    if (!dirInput || !dirSection) return false;
    dirInput.value = query;
    dirInput.dispatchEvent(new Event('input', { bubbles: true }));
    dirSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return true;
  }

  forms.forEach(function (form) {
    var input = form.querySelector('.global-search-input');
    var list = form.querySelector('.global-search-results');
    if (!input || !list) return;

    var activeIndex = -1;
    var lastQuery = '';

    var initialQ = new URLSearchParams(window.location.search).get('q');
    if (initialQ && document.getElementById('directory')) {
      input.value = initialQ;
    }

    function close() {
      list.hidden = true;
      input.setAttribute('aria-expanded', 'false');
      input.removeAttribute('aria-activedescendant');
      activeIndex = -1;
    }

    function updateActive() {
      var options = list.querySelectorAll('.gs-item');
      options.forEach(function (el, idx) {
        var active = idx === activeIndex;
        el.setAttribute('aria-selected', active ? 'true' : 'false');
        el.classList.toggle('is-active', active);
        if (active) {
          input.setAttribute('aria-activedescendant', el.id);
          el.scrollIntoView({ block: 'nearest' });
        }
      });
      if (activeIndex < 0) input.removeAttribute('aria-activedescendant');
    }

    function render(query, result) {
      if (!query.trim()) { close(); return; }
      var qEnc = encodeURIComponent(query.trim());
      var dirHref = '/?q=' + qEnc + '#directory';
      var html = '';

      if (!result.items.length) {
        html = '<div class="gs-empty">No directory matches for <strong>' + escapeHtml(query.trim()) + '</strong>.</div>' +
          '<a class="gs-footer gs-item" id="gs-opt-all" role="option" aria-selected="false" href="' + dirHref + '">Browse all providers in Directory →</a>';
      } else {
        for (var i = 0; i < result.items.length; i++) {
          var entry = result.items[i].raw;
          var snippet = result.items[i].snippet;
          var rClass = 'badge-' + escapeHtml(entry.rating);
          var rLabel = RATING_LABEL[entry.rating] || entry.rating;
          html += '<a class="gs-item" id="gs-opt-' + i + '" role="option" aria-selected="false" href="/p/' + encodeURIComponent(entry.id) + '">' +
            '<span class="gs-row">' +
              '<span class="gs-title"><strong>' + escapeHtml(entry.name) + '</strong> <span class="gs-surface">' + escapeHtml(entry.surface) + '</span></span>' +
              '<span class="gs-meta"><span class="gs-cat">' + escapeHtml(entry.categoryLabel) + '</span><span class="badge ' + rClass + '">' + escapeHtml(rLabel) + '</span></span>' +
            '</span>' +
            (snippet ? '<span class="gs-snip">' + escapeHtml(snippet) + '</span>' : '') +
          '</a>';
        }
        var moreLabel = result.total > result.items.length
          ? 'See all ' + result.total + ' matches in Directory →'
          : 'Open ' + result.total + (result.total === 1 ? ' match' : ' matches') + ' in Directory →';
        html += '<a class="gs-footer gs-item" id="gs-opt-all" role="option" aria-selected="false" href="' + dirHref + '">' + escapeHtml(moreLabel) + '</a>';
      }

      list.innerHTML = html;
      list.hidden = false;
      input.setAttribute('aria-expanded', 'true');
      activeIndex = -1;
    }

    function runSearch() {
      var val = input.value;
      lastQuery = val;
      if (!val.trim()) { close(); return; }
      loadIndex().then(function (rows) {
        if (input.value !== lastQuery) return;
        render(val, searchRecords(rows, val));
      });
    }

    input.addEventListener('focus', function () {
      loadIndex();
      if (input.value.trim()) runSearch();
    });

    input.addEventListener('input', runSearch);

    input.addEventListener('keydown', function (e) {
      if (list.hidden) return;
      var options = list.querySelectorAll('.gs-item');
      if (!options.length) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        activeIndex = (activeIndex + 1) % options.length;
        updateActive();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        activeIndex = activeIndex <= 0 ? options.length - 1 : activeIndex - 1;
        updateActive();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        close();
      } else if (e.key === 'Enter' && activeIndex >= 0 && options[activeIndex]) {
        e.preventDefault();
        var href = options[activeIndex].getAttribute('href');
        if (options[activeIndex].classList.contains('gs-footer') && applyOnDirectory(input.value.trim())) {
          close();
        } else if (href) {
          window.location.href = href;
        }
      }
    });

    list.addEventListener('click', function (e) {
      var footer = e.target.closest('.gs-footer');
      if (footer && applyOnDirectory(input.value.trim())) {
        e.preventDefault();
        close();
      }
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var q = input.value.trim();
      if (!q) { input.focus(); return; }
      close();
      if (applyOnDirectory(q)) return;
      window.location.href = '/?q=' + encodeURIComponent(q) + '#directory';
    });

    document.addEventListener('click', function (e) {
      if (!form.contains(e.target)) close();
    });
  });
})();
