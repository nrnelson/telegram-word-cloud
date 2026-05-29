/* ui.js — DOM helpers: summary panel, participant tabs, controls, status.
 * DOM-facing, no business logic. Attaches TWC.ui. */
(function (root) {
  'use strict';
  const TWC = (root.TWC = root.TWC || {});

  function $(id) { return document.getElementById(id); }

  function fmtDate(unix) {
    if (unix == null || Number.isNaN(unix)) return '?';
    const d = new Date(unix * 1000);
    return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  }

  function el(tag, className, text) {
    const e = document.createElement(tag);
    if (className) e.className = className;
    if (text != null) e.textContent = text;
    return e;
  }

  /* Fill the summary panel from chat meta + frequency stats. */
  function renderSummary(meta, freq) {
    const wrap = $('summary');
    wrap.innerHTML = '';

    const head = el('div', 'summary-head');
    head.appendChild(el('h2', null, meta.name));
    const sub = el('div', 'summary-sub');
    sub.textContent = meta.type.replace(/_/g, ' ') +
      ' · ' + freq.everyone.messageCount.toLocaleString() + ' messages' +
      ' · ' + fmtDate(meta.dateRange.firstUnix) + ' – ' + fmtDate(meta.dateRange.lastUnix);
    head.appendChild(sub);
    wrap.appendChild(head);

    const everyoneStats = el('div', 'summary-stats');
    everyoneStats.appendChild(stat('Words', freq.everyone.wordCount));
    everyoneStats.appendChild(stat('Unique', freq.everyone.uniqueWords));
    everyoneStats.appendChild(stat('Emoji', freq.everyone.emojiCount));
    everyoneStats.appendChild(stat('People', freq.byAuthor.size));
    wrap.appendChild(everyoneStats);

    const list = el('table', 'people-table');
    const thead = el('tr');
    ['Participant', 'Messages', 'Words', 'Emoji', 'Top words'].forEach(function (h) {
      thead.appendChild(el('th', null, h));
    });
    list.appendChild(thead);

    const authors = Array.from(freq.byAuthor.values())
      .sort(function (a, b) { return b.messageCount - a.messageCount; });
    authors.forEach(function (a) {
      const tr = el('tr');
      tr.appendChild(el('td', 'p-name', a.name));
      tr.appendChild(el('td', 'p-num', a.messageCount.toLocaleString()));
      tr.appendChild(el('td', 'p-num', a.wordCount.toLocaleString()));
      tr.appendChild(el('td', 'p-num', String(a.emojiCount)));
      tr.appendChild(el('td', 'p-top', a.topWords.slice(0, 5).map(function (w) { return w[0]; }).join(', ')));
      list.appendChild(tr);
    });
    wrap.appendChild(list);

    wrap.hidden = false;
  }

  function stat(label, value) {
    const s = el('div', 'stat');
    s.appendChild(el('div', 'stat-val', Number(value).toLocaleString()));
    s.appendChild(el('div', 'stat-label', label));
    return s;
  }

  /* Build Everyone + per-author tabs. onSelect(id) gets 'everyone' or author id. */
  function renderTabs(freq, currentId, onSelect) {
    const wrap = $('tabs');
    wrap.innerHTML = '';

    const items = [{ id: 'everyone', name: 'Everyone', n: freq.everyone.messageCount }];
    Array.from(freq.byAuthor.values())
      .sort(function (a, b) { return b.messageCount - a.messageCount; })
      .forEach(function (a) { items.push({ id: a.id, name: a.name, n: a.messageCount }); });

    items.forEach(function (item) {
      const b = el('button', 'tab', null);
      b.appendChild(el('span', 'tab-name', item.name));
      b.appendChild(el('span', 'tab-count', String(item.n)));
      b.dataset.id = item.id;
      if (item.id === currentId) b.classList.add('active');
      b.addEventListener('click', function () {
        Array.prototype.forEach.call(wrap.children, function (c) { c.classList.remove('active'); });
        b.classList.add('active');
        onSelect(item.id);
      });
      wrap.appendChild(b);
    });

    wrap.hidden = false;
  }

  const ROTATION = {
    none: { rotateRatio: 0, rotationSteps: 0 },
    some: { rotateRatio: 0.3, rotationSteps: 2 },
    lots: { rotateRatio: 0.6, rotationSteps: 2 }
  };

  /* Read every control into a flat options object. */
  function readControls() {
    const rot = ROTATION[$('ctl-rotation').value] || ROTATION.some;
    return {
      maxWords: Number($('ctl-maxwords').value),
      minLength: Number($('ctl-minlength').value),
      removeStopwords: $('ctl-stopwords').checked,
      includeEmoji: $('ctl-emoji').checked,
      includeLinks: $('ctl-links').checked,
      colorScheme: $('ctl-color').value,
      backgroundColor: $('ctl-bg').value,
      rotateRatio: rot.rotateRatio,
      rotationSteps: rot.rotationSteps,
      transform: $('ctl-transform').value,
      showTitle: $('ctl-title').checked
    };
  }

  // Which logical control each input id maps to (so main can classify changes).
  const CONTROL_NAMES = {
    'ctl-maxwords': 'maxWords',
    'ctl-minlength': 'minLength',
    'ctl-stopwords': 'removeStopwords',
    'ctl-emoji': 'includeEmoji',
    'ctl-links': 'includeLinks',
    'ctl-color': 'colorScheme',
    'ctl-bg': 'backgroundColor',
    'ctl-rotation': 'rotation',
    'ctl-transform': 'transform'
  };

  function bindControls(onChange) {
    let timer = null;
    Object.keys(CONTROL_NAMES).forEach(function (id) {
      const node = $(id);
      const name = CONTROL_NAMES[id];
      const isRange = node.type === 'range';
      const evt = (isRange || node.tagName === 'SELECT') ? 'input' : 'change';
      node.addEventListener(evt, function () {
        // Live-update the numeric readout next to sliders.
        const out = $(id + '-val');
        if (out) out.textContent = node.value;
        if (isRange) {
          if (timer) clearTimeout(timer);
          timer = setTimeout(function () { onChange(name); }, 150);
        } else {
          onChange(name);
        }
      });
    });
  }

  function setDownloadEnabled(on) { $('download').disabled = !on; }

  function setBusy(on) { $('busy').hidden = !on; }

  function showError(msg) {
    const e = $('error');
    e.textContent = msg;
    e.hidden = !msg;
  }

  function clearError() { showError(''); }

  function showCloudMessage(msg) {
    const m = $('cloud-message');
    m.textContent = msg || '';
    m.hidden = !msg;
  }

  function showWorkspace(on) {
    $('workspace').hidden = !on;
  }

  TWC.ui = {
    renderSummary: renderSummary,
    renderTabs: renderTabs,
    readControls: readControls,
    bindControls: bindControls,
    setDownloadEnabled: setDownloadEnabled,
    setBusy: setBusy,
    showError: showError,
    clearError: clearError,
    showCloudMessage: showCloudMessage,
    showWorkspace: showWorkspace
  };
})(typeof window !== 'undefined' ? window : globalThis);
