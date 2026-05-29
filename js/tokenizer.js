/* tokenizer.js — text -> tokens. Pure module (no DOM). Attaches TWC.tokenizer.
 * Uses Intl.Segmenter when available (correct word/emoji boundaries across
 * languages) with a Unicode-aware regex fallback. */
(function (root) {
  'use strict';
  const TWC = (root.TWC = root.TWC || {});

  const EMOJI_RE = /\p{Extended_Pictographic}/gu;
  const WORD_RE = /[\p{L}\p{N}'-]+/gu;          // letters, numbers, ' and - (contractions)
  const TRIM_RE = /^['-]+|['-]+$/g;             // strip leading/trailing ' or -

  // Constructing a Segmenter is expensive; build it once. undefined locale
  // keeps it locale-agnostic so mixed-language chats segment sensibly.
  let _segmenter;
  let _segmenterTried = false;
  function getSegmenter() {
    if (!_segmenterTried) {
      _segmenterTried = true;
      try {
        if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
          _segmenter = new Intl.Segmenter(undefined, { granularity: 'word' });
        }
      } catch (e) {
        _segmenter = undefined;
      }
    }
    return _segmenter;
  }

  /* All emoji in `text`, one token per pictographic code point. Used for the
   * per-person emoji stat regardless of the cloud's emoji toggle. */
  function extractEmoji(text) {
    if (!text) return [];
    return text.match(EMOJI_RE) || [];
  }

  /* tokenize(text, { lowercase=true, includeEmoji=false, minLength=3 })
   * Returns word tokens (>= minLength), plus emoji tokens when includeEmoji. */
  function tokenize(text, opts) {
    opts = opts || {};
    const lowercase = opts.lowercase !== false;
    const includeEmoji = !!opts.includeEmoji;
    const minLength = opts.minLength == null ? 3 : opts.minLength;
    if (!text) return [];

    const tokens = [];
    const seg = getSegmenter();

    if (seg) {
      for (const part of seg.segment(text)) {
        if (!part.isWordLike) continue;
        let w = part.segment;
        if (lowercase) w = w.toLowerCase();
        w = w.replace(TRIM_RE, '');
        if (w.length >= minLength) tokens.push(w);
      }
    } else {
      let m;
      WORD_RE.lastIndex = 0;
      while ((m = WORD_RE.exec(text)) !== null) {
        let w = m[0];
        if (lowercase) w = w.toLowerCase();
        w = w.replace(TRIM_RE, '');
        if (w.length >= minLength) tokens.push(w);
      }
    }

    if (includeEmoji) {
      const emoji = extractEmoji(text);
      for (let i = 0; i < emoji.length; i++) tokens.push(emoji[i]);
    }

    return tokens;
  }

  TWC.tokenizer = {
    tokenize: tokenize,
    extractEmoji: extractEmoji,
    hasSegmenter: function () { return !!getSegmenter(); }
  };
})(typeof window !== 'undefined' ? window : globalThis);
