/* main.js — controller. Wires DOM events to the pure modules, owns app state.
 * The only orchestrator and the only holder of mutable state. */
(function (root) {
  'use strict';
  const TWC = (root.TWC = root.TWC || {});

  const state = {
    rawChat: null,    // chosen chat object { name, type, id, messages }
    parsed: null,     // TWC.parser.parseChat result (depends on includeLinks)
    freq: null,       // TWC.frequency.buildAuthorFrequencies result
    selection: 'everyone'
  };

  let canvas;

  function $(id) { return document.getElementById(id); }

  function tokenOpts(c) {
    return {
      removeStopwords: c.removeStopwords,
      includeEmoji: c.includeEmoji,
      minLength: c.minLength
    };
  }

  // ---- load pipeline ----

  function handleFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onerror = function () { TWC.ui.showError('Could not read that file.'); };
    reader.onload = function () {
      let json;
      try {
        json = JSON.parse(reader.result);
      } catch (e) {
        TWC.ui.showError('That file is not valid JSON. Export your chat from Telegram as JSON (machine-readable).');
        return;
      }
      loadJson(json);
    };
    reader.readAsText(file);
  }

  function loadJson(json) {
    TWC.ui.clearError();
    const shape = TWC.parser.detectShape(json);
    if (shape === 'unknown') {
      TWC.ui.showError('This does not look like a Telegram JSON export (no "messages" or "chats" found).');
      return;
    }
    const chats = TWC.parser.extractChats(json);
    if (!chats.length) {
      TWC.ui.showError('No chats with messages were found in that export.');
      return;
    }
    // Multiple chats (full account export): use the largest by message count.
    state.rawChat = chats.reduce(function (best, c) {
      return (!best || c.messages.length > best.messages.length) ? c : best;
    }, null);

    state.selection = 'everyone';
    // Reveal the workspace BEFORE rendering so the first sizeCanvas() measures
    // the laid-out frame width. Otherwise the frame is display:none, clientWidth
    // is 0, and the cloud renders into the small square fallback canvas — which
    // is why the first cloud looked rectangular and later ones oval.
    TWC.ui.showWorkspace(true);
    reparseAndRender();
  }

  // ---- recompute tiers ----

  // includeLinks changes what text is extracted -> full reparse.
  function reparseAndRender() {
    if (!state.rawChat) return;
    const c = TWC.ui.readControls();
    state.parsed = TWC.parser.parseChat(state.rawChat, { includeLinks: c.includeLinks });
    state.freq = TWC.frequency.buildAuthorFrequencies(state.parsed, tokenOpts(c));

    // Selection may have vanished (e.g. an author whose only text was a link).
    if (state.selection !== 'everyone' && !state.freq.byAuthor.has(state.selection)) {
      state.selection = 'everyone';
    }
    TWC.ui.renderSummary(state.parsed.meta, state.freq);
    TWC.ui.renderTabs(state.freq, state.selection, onSelectTab);
    rerender();
  }

  // token-affecting (minLength / stopwords / emoji): recount, keep tabs.
  function recomputeAndRender() {
    if (!state.parsed) return;
    const c = TWC.ui.readControls();
    state.freq = TWC.frequency.buildAuthorFrequencies(state.parsed, tokenOpts(c));
    TWC.ui.renderSummary(state.parsed.meta, state.freq);
    rerender();
  }

  function currentStats() {
    if (!state.freq) return null;
    return state.selection === 'everyone'
      ? state.freq.everyone
      : state.freq.byAuthor.get(state.selection);
  }

  function currentLabel() {
    if (state.selection === 'everyone') return 'Everyone';
    const s = state.freq && state.freq.byAuthor.get(state.selection);
    return s ? s.name : 'cloud';
  }

  function sizeCanvas() {
    const frame = $('canvas-frame');
    // clientWidth includes the frame's padding; subtract it so the backing
    // store matches the visible inner width (avoids a slightly squished cloud).
    const cs = root.getComputedStyle(frame);
    const padX = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
    const inner = frame.clientWidth - padX;
    const cssW = Math.max(320, inner > 0 ? inner : 860);
    const cssH = Math.max(280, Math.min(640, Math.round(cssW * 0.62)));
    return TWC.cloud.setupCanvas(canvas, cssW, cssH);
  }

  function rerender() {
    const stats = currentStats();
    if (!stats) return;
    const c = TWC.ui.readControls();
    const list = TWC.scale.scaleCounts(stats.counts, {
      maxWords: c.maxWords,
      transform: c.transform,
      minWeight: 8,
      maxWeight: 96
    });

    TWC.ui.setDownloadEnabled(false);

    if (!list.length) {
      const dpr = sizeCanvas();
      TWC.cloud.render(canvas, [], { dpr: dpr, backgroundColor: c.backgroundColor });
      TWC.ui.showCloudMessage('Not enough words to build a cloud for ' + currentLabel() + '.');
      return;
    }

    TWC.ui.showCloudMessage('');
    TWC.ui.setBusy(true);
    const dpr = sizeCanvas();
    TWC.cloud.render(canvas, list, {
      dpr: dpr,
      colorScheme: c.colorScheme,
      backgroundColor: c.backgroundColor,
      rotateRatio: c.rotateRatio,
      rotationSteps: c.rotationSteps,
      minWeight: 8
    }).then(function (res) {
      if (res && res.superseded) return; // a newer render took over
      TWC.ui.setBusy(false);
      TWC.ui.setDownloadEnabled(true);
    }).catch(function (err) {
      TWC.ui.setBusy(false);
      TWC.ui.showError(err.message || 'Failed to render the word cloud.');
    });
  }

  // ---- event handlers ----

  function onSelectTab(id) {
    state.selection = id;
    rerender();
  }

  // Controls that change tokenization vs. just appearance.
  const REPARSE = { includeLinks: true };
  const RECOMPUTE = { minLength: true, removeStopwords: true, includeEmoji: true };

  function onControlChange(name) {
    if (!state.rawChat) return;
    if (REPARSE[name]) reparseAndRender();
    else if (RECOMPUTE[name]) recomputeAndRender();
    else rerender(); // cosmetic: maxWords, color, background, rotation, transform
  }

  function onDownload() {
    if ($('download').disabled) return;
    const c = TWC.ui.readControls();
    TWC.cloud.exportPng(canvas, currentLabel(), {
      showTitle: c.showTitle,
      backgroundColor: c.backgroundColor
    });
  }

  async function onDownloadAll() {
    if (!state.freq) return;
    const views = ['everyone'].concat(Array.from(state.freq.byAuthor.keys()));
    const original = state.selection;
    for (let i = 0; i < views.length; i++) {
      const stats = views[i] === 'everyone' ? state.freq.everyone : state.freq.byAuthor.get(views[i]);
      if (!stats || stats.counts.size === 0) continue;
      const c = TWC.ui.readControls();
      const list = TWC.scale.scaleCounts(stats.counts, {
        maxWords: c.maxWords, transform: c.transform, minWeight: 8, maxWeight: 96
      });
      if (!list.length) continue;
      const dpr = sizeCanvas();
      await TWC.cloud.render(canvas, list, {
        dpr: dpr, colorScheme: c.colorScheme, backgroundColor: c.backgroundColor,
        rotateRatio: c.rotateRatio, rotationSteps: c.rotationSteps, minWeight: 8
      });
      const label = views[i] === 'everyone' ? 'Everyone' : stats.name;
      TWC.cloud.exportPng(canvas, label, {
        showTitle: c.showTitle,
        backgroundColor: c.backgroundColor
      });
    }
    // Restore the on-screen selection.
    state.selection = original;
    rerender();
  }

  // ---- init ----

  function init() {
    canvas = $('cloud');

    const fileInput = $('file-input');
    const dropzone = $('dropzone');

    fileInput.addEventListener('change', function () {
      if (fileInput.files && fileInput.files[0]) handleFile(fileInput.files[0]);
    });

    dropzone.addEventListener('click', function (e) {
      if (e.target.closest('#load-sample')) return; // let the sample button handle its own click
      fileInput.click();
    });
    dropzone.addEventListener('dragover', function (e) {
      e.preventDefault();
      dropzone.classList.add('dragover');
    });
    dropzone.addEventListener('dragleave', function () {
      dropzone.classList.remove('dragover');
    });
    dropzone.addEventListener('drop', function (e) {
      e.preventDefault();
      dropzone.classList.remove('dragover');
      const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (f) handleFile(f);
    });

    $('load-sample').addEventListener('click', function (e) {
      e.stopPropagation();
      loadJson(TWC.SAMPLE);
    });

    TWC.ui.bindControls(onControlChange);
    $('download').addEventListener('click', onDownload);
    const dlAll = $('download-all');
    if (dlAll) dlAll.addEventListener('click', onDownloadAll);

    // Re-render on resize so the cloud refills the (possibly resized) canvas.
    let resizeTimer = null;
    root.addEventListener('resize', function () {
      if (!state.freq) return;
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(rerender, 200);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  TWC.main = { state: state }; // exposed for debugging
})(typeof window !== 'undefined' ? window : globalThis);
