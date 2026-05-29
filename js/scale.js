/* scale.js — turn a word->count Map into a weighted [word, weight] list for
 * wordcloud2.js. Pure module (no DOM). Attaches TWC.scale.
 *
 * Goals: keep the largest word from dwarfing everything (dampening transform),
 * drop the long tail (top-N cap), and map weights into a readable px range. */
(function (root) {
  'use strict';
  const TWC = (root.TWC = root.TWC || {});

  function damp(count, transform) {
    switch (transform) {
      case 'log': return Math.log(count + 1);
      case 'linear': return count;
      case 'sqrt':
      default: return Math.sqrt(count);
    }
  }

  /* scaleCounts(countsMap, {
   *   maxWords=150, transform='sqrt', minWeight=8, maxWeight=96, minFrequency=1
   * }) -> Array<[word, weight]>  (weight ~ intended px font size) */
  function scaleCounts(countsMap, opts) {
    opts = opts || {};
    const maxWords = opts.maxWords == null ? 150 : opts.maxWords;
    const transform = opts.transform || 'sqrt';
    const minWeight = opts.minWeight == null ? 8 : opts.minWeight;
    const maxWeight = opts.maxWeight == null ? 96 : opts.maxWeight;
    const minFrequency = opts.minFrequency == null ? 1 : opts.minFrequency;

    let entries = Array.from(countsMap.entries())
      .filter(function (e) { return e[1] >= minFrequency; })
      .sort(function (a, b) { return b[1] - a[1]; })
      .slice(0, maxWords);

    if (entries.length === 0) return [];

    const damped = entries.map(function (e) { return damp(e[1], transform); });
    let tMin = Infinity, tMax = -Infinity;
    for (let i = 0; i < damped.length; i++) {
      if (damped[i] < tMin) tMin = damped[i];
      if (damped[i] > tMax) tMax = damped[i];
    }
    const span = (tMax - tMin) || 1; // guard: all-equal frequencies / single word

    return entries.map(function (e, i) {
      const weight = minWeight + ((damped[i] - tMin) / span) * (maxWeight - minWeight);
      return [e[0], Math.round(weight)];
    });
  }

  TWC.scale = { scaleCounts: scaleCounts };
})(typeof window !== 'undefined' ? window : globalThis);
