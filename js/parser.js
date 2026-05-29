/* parser.js — Telegram Desktop JSON export -> normalized, author-grouped text.
 * Pure module (no DOM). Attaches TWC.parser. */
(function (root) {
  'use strict';
  const TWC = (root.TWC = root.TWC || {});

  // Entity types whose text is dropped by default (noise for a word cloud).
  // Toggled off when the user enables "include links & code".
  const EXCLUDED_ENTITY_TYPES = new Set([
    'link', 'text_link', 'url', 'email', 'phone', 'phone_number',
    'code', 'pre', 'bank_card'
  ]);

  const UNKNOWN_ID = '__unknown__';
  const UNKNOWN_NAME = 'Unknown';

  /* 'single' | 'full' | 'unknown' */
  function detectShape(json) {
    if (json && Array.isArray(json.messages)) return 'single';
    if (json && json.chats && Array.isArray(json.chats.list)) return 'full';
    return 'unknown';
  }

  /* Returns an array of { name, type, id, messages } chat objects. */
  function extractChats(json) {
    const shape = detectShape(json);
    if (shape === 'single') {
      return [{
        name: json.name || 'Chat',
        type: json.type || 'chat',
        id: json.id,
        messages: json.messages
      }];
    }
    if (shape === 'full') {
      return json.chats.list
        .filter(function (c) { return c && Array.isArray(c.messages); })
        .map(function (c) {
          return {
            name: c.name || 'Chat',
            type: c.type || 'chat',
            id: c.id,
            messages: c.messages
          };
        });
    }
    return [];
  }

  /* Reconstruct plain text from a message's `text` field, which is either a
   * string or an array of strings and {type,text} objects. When includeLinks
   * is false, the text of noise entity types (urls, code, ...) is dropped. */
  function extractPlainText(message, includeLinks) {
    const text = message && message.text;
    if (typeof text === 'string') return text;
    if (!Array.isArray(text)) return '';
    let out = '';
    for (let i = 0; i < text.length; i++) {
      const part = text[i];
      if (typeof part === 'string') {
        out += part;
      } else if (part && typeof part.text === 'string') {
        if (includeLinks || !EXCLUDED_ENTITY_TYPES.has(part.type)) {
          out += part.text;
        }
      }
    }
    return out;
  }

  /* A countable message: a real user message with non-empty text. */
  function isRealMessage(message, includeLinks) {
    if (!message || message.type !== 'message') return false;
    return extractPlainText(message, includeLinks).trim().length > 0;
  }

  function authorKey(message) {
    return {
      id: (message && message.from_id != null) ? String(message.from_id) : UNKNOWN_ID,
      name: (message && message.from != null) ? String(message.from) : UNKNOWN_NAME
    };
  }

  /* Single O(n) pass over one chat's messages. Stores raw extracted strings
   * (not tokens) per author so re-tokenizing on a control change is cheap. */
  function parseChat(chat, opts) {
    const includeLinks = !!(opts && opts.includeLinks);
    const messages = (chat && chat.messages) || [];

    const authors = new Map();   // id -> { id, name, messageCount, texts: [] }
    const everyone = { messageCount: 0, texts: [] };
    let firstUnix = null;
    let lastUnix = null;

    for (let i = 0; i < messages.length; i++) {
      const msg = messages[i];
      if (!isRealMessage(msg, includeLinks)) continue;

      const txt = extractPlainText(msg, includeLinks);
      const key = authorKey(msg);

      let author = authors.get(key.id);
      if (!author) {
        author = { id: key.id, name: key.name, messageCount: 0, texts: [] };
        authors.set(key.id, author);
      }
      // Last write wins on display name (handles a renamed user).
      author.name = key.name;
      author.messageCount++;
      author.texts.push(txt);

      everyone.messageCount++;
      everyone.texts.push(txt);

      const unix = Number(msg.date_unixtime);
      if (!Number.isNaN(unix)) {
        if (firstUnix === null || unix < firstUnix) firstUnix = unix;
        if (lastUnix === null || unix > lastUnix) lastUnix = unix;
      }
    }

    return {
      meta: {
        name: (chat && chat.name) || 'Chat',
        type: (chat && chat.type) || 'chat',
        id: chat && chat.id,
        messageCount: everyone.messageCount,
        dateRange: { firstUnix: firstUnix, lastUnix: lastUnix }
      },
      authors: authors,
      everyone: everyone
    };
  }

  TWC.parser = {
    EXCLUDED_ENTITY_TYPES: EXCLUDED_ENTITY_TYPES,
    UNKNOWN_ID: UNKNOWN_ID,
    detectShape: detectShape,
    extractChats: extractChats,
    extractPlainText: extractPlainText,
    isRealMessage: isRealMessage,
    authorKey: authorKey,
    parseChat: parseChat
  };
})(typeof window !== 'undefined' ? window : globalThis);
