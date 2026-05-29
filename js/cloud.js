/* cloud.js — wordcloud2.js render wrapper, high-DPI canvas sizing, PNG export.
 * DOM-facing. Attaches TWC.cloud. Depends on global WordCloud (vendor lib). */
(function (root) {
  'use strict';
  const TWC = (root.TWC = root.TWC || {});

  const PALETTES = {
    sunset: ['#ff6b6b', '#f06595', '#cc5de8', '#845ef7', '#5c7cfa', '#fab005'],
    ocean: ['#0b7285', '#1098ad', '#0ca678', '#15aabf', '#1c7ed6', '#4263eb'],
    forest: ['#2b8a3e', '#37b24d', '#66a80f', '#74b816', '#099268', '#0c8599'],
    mono: ['#212529', '#343a40', '#495057', '#5c636a', '#6c757d']
  };

  /* Build the wordcloud2 `color` option from a scheme name. */
  function buildColor(scheme) {
    if (scheme === 'random-dark' || scheme === 'random-light') return scheme;
    const palette = PALETTES[scheme];
    if (!palette) return 'random-dark';
    return function () { return palette[Math.floor(Math.random() * palette.length)]; };
  }

  /* High-DPI: size the backing store to css*dpr while keeping CSS size fixed,
   * so the on-screen cloud and the downloaded PNG are both crisp on Retina. */
  function setupCanvas(canvas, cssW, cssH) {
    const dpr = root.devicePixelRatio || 1;
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    canvas.style.width = cssW + 'px';
    canvas.style.height = cssH + 'px';
    return dpr;
  }

  // Track the in-flight render so a superseded one doesn't leave a hung promise
  // (the library does NOT emit 'wordcloudstop' when interrupted/stopped).
  let pending = null; // { canvas, onStop, resolve }

  function cancelPending() {
    if (pending) {
      pending.canvas.removeEventListener('wordcloudstop', pending.onStop);
      const r = pending.resolve;
      pending = null;
      r({ superseded: true });
    }
  }

  function clearCanvas(canvas, backgroundColor) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = backgroundColor || '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  /* render(canvas, list, opts) -> Promise<{superseded:boolean}>
   * opts: { dpr, fontFamily, colorScheme, backgroundColor, minWeight,
   *         rotateRatio, rotationSteps, shape } */
  function render(canvas, list, opts) {
    opts = opts || {};
    const WordCloud = root.WordCloud;

    // Stop any running loop and resolve the previous (now-superseded) promise.
    if (WordCloud && typeof WordCloud.stop === 'function') WordCloud.stop();
    cancelPending();

    const bg = opts.backgroundColor || '#ffffff';

    if (!WordCloud || (typeof WordCloud.isSupported === 'function' && !WordCloud.isSupported())) {
      return Promise.reject(new Error('Word cloud rendering is not supported in this browser.'));
    }

    if (!list || list.length === 0) {
      clearCanvas(canvas, bg);
      return Promise.resolve({ superseded: false, empty: true });
    }

    const dpr = opts.dpr || root.devicePixelRatio || 1;
    const minWeight = opts.minWeight == null ? 8 : opts.minWeight;

    return new Promise(function (resolve) {
      const onStop = function () {
        canvas.removeEventListener('wordcloudstop', onStop);
        if (pending && pending.onStop === onStop) pending = null;
        resolve({ superseded: false });
      };
      canvas.addEventListener('wordcloudstop', onStop);
      pending = { canvas: canvas, onStop: onStop, resolve: resolve };

      WordCloud(canvas, {
        list: list,
        // weights from scale.js are intended CSS px; map to device px via dpr.
        weightFactor: dpr,
        gridSize: Math.max(4, Math.round(8 * dpr)),
        // wordcloud2 SKIPS a word when fontSize <= minSize (note the <=).
        // The smallest word has fontSize = minWeight*dpr, so the floor must be
        // strictly below that or every floor-weight word is dropped.
        minSize: Math.max(1, Math.floor((minWeight - 1) * dpr)),
        fontFamily: opts.fontFamily ||
          '"Trebuchet MS", "Segoe UI", Helvetica, Arial, sans-serif',
        color: buildColor(opts.colorScheme || 'random-dark'),
        backgroundColor: bg,
        rotateRatio: opts.rotateRatio == null ? 0.1 : opts.rotateRatio,
        rotationSteps: opts.rotationSteps == null ? 2 : opts.rotationSteps,
        shape: opts.shape || 'circle',
        drawOutOfBound: false,
        shrinkToFit: true,
        clearCanvas: true,
        abortThreshold: 8000
      });
    });
  }

  function sanitize(name) {
    return String(name).replace(/[^\w.-]+/g, '_').replace(/^_+|_+$/g, '') || 'cloud';
  }

  /* Pick a readable title color (dark or white) for the given background. */
  function titleColor(backgroundColor) {
    const hex = String(backgroundColor || '#ffffff').replace('#', '');
    if (hex.length < 6) return '#1a1d29';
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return lum > 0.55 ? '#1a1d29' : '#ffffff';
  }

  /* Return a new canvas with a title band above a copy of the cloud canvas.
   * Sizing is relative to the image width so it scales with the export. */
  function withTitle(srcCanvas, title, backgroundColor) {
    const w = srcCanvas.width;
    const fontSize = Math.max(18, Math.round(w * 0.05));
    const bandH = Math.round(fontSize * 2.2);
    const out = document.createElement('canvas');
    out.width = w;
    out.height = srcCanvas.height + bandH;
    const ctx = out.getContext('2d');
    ctx.fillStyle = backgroundColor || '#ffffff';
    ctx.fillRect(0, 0, out.width, out.height);
    ctx.drawImage(srcCanvas, 0, bandH);
    ctx.fillStyle = titleColor(backgroundColor);
    ctx.font = '700 ' + fontSize +
      'px "Segoe UI", system-ui, -apple-system, Helvetica, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(title), out.width / 2, bandH / 2);
    return out;
  }

  /* Trigger a browser download of the canvas as a PNG. The canvas is never
   * tainted (text on a solid background, no cross-origin assets).
   * opts: { showTitle, backgroundColor } — when showTitle, the label is drawn
   * as a title band on top of the exported image. */
  function exportPng(canvas, label, opts) {
    opts = opts || {};
    const source = opts.showTitle
      ? withTitle(canvas, label, opts.backgroundColor)
      : canvas;
    const url = source.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = 'wordcloud-' + sanitize(label) + '.png';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  TWC.cloud = {
    setupCanvas: setupCanvas,
    render: render,
    exportPng: exportPng,
    PALETTES: PALETTES
  };
})(typeof window !== 'undefined' ? window : globalThis);
