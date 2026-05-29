/* frequency.js — tokens -> frequency maps + per-author stats.
 * Pure module (no DOM). Uses TWC.tokenizer and TWC.STOPWORDS.
 * Attaches TWC.frequency. */
(function (root) {
  'use strict';
  const TWC = (root.TWC = root.TWC || {});

  function tokenizerOf() { return TWC.tokenizer; }
  function stopwordsOf() { return TWC.STOPWORDS || new Set(); }

  /* Count tokens across an array of message strings.
   * opts: { removeStopwords=true, includeEmoji=false, minLength=3 } */
  function countTokens(texts, opts) {
    opts = opts || {};
    const removeStopwords = opts.removeStopwords !== false;
    const tokenizer = tokenizerOf();
    const stops = stopwordsOf();
    const counts = new Map();

    for (let i = 0; i < texts.length; i++) {
      const tokens = tokenizer.tokenize(texts[i], {
        includeEmoji: !!opts.includeEmoji,
        minLength: opts.minLength == null ? 3 : opts.minLength
      });
      for (let j = 0; j < tokens.length; j++) {
        const t = tokens[j];
        // Stopwords are filler words only; emoji are never stopwords.
        if (removeStopwords && stops.has(t)) continue;
        counts.set(t, (counts.get(t) || 0) + 1);
      }
    }
    return counts;
  }

  function topN(counts, n) {
    return Array.from(counts.entries())
      .sort(function (a, b) { return b[1] - a[1]; })
      .slice(0, n);
  }

  function emojiCount(texts) {
    const tokenizer = tokenizerOf();
    let total = 0;
    for (let i = 0; i < texts.length; i++) {
      total += tokenizer.extractEmoji(texts[i]).length;
    }
    return total;
  }

  function statsFor(texts, messageCount, opts) {
    const counts = countTokens(texts, opts);
    let wordCount = 0;
    counts.forEach(function (c) { wordCount += c; });
    return {
      counts: counts,
      messageCount: messageCount,
      wordCount: wordCount,
      uniqueWords: counts.size,
      emojiCount: emojiCount(texts),
      topWords: topN(counts, 10)
    };
  }

  /* Build frequency data for everyone + each author from a parsed chat.
   * Returns { everyone: <stats>, byAuthor: Map<id, <stats> + {id,name}> }.
   * This is the single recompute entry point for token-affecting controls. */
  function buildAuthorFrequencies(parsed, opts) {
    const everyone = statsFor(parsed.everyone.texts, parsed.everyone.messageCount, opts);
    const byAuthor = new Map();
    parsed.authors.forEach(function (author, id) {
      const s = statsFor(author.texts, author.messageCount, opts);
      s.id = author.id;
      s.name = author.name;
      byAuthor.set(id, s);
    });
    return { everyone: everyone, byAuthor: byAuthor };
  }

  TWC.frequency = {
    countTokens: countTokens,
    buildAuthorFrequencies: buildAuthorFrequencies,
    topN: topN
  };
})(typeof window !== 'undefined' ? window : globalThis);
