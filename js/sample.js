/* sample.js — tiny synthetic single-chat export for the "Load sample" button.
 * Inlined (not fetched) so the app works by double-clicking index.html with
 * no server. Exercises: a service message, multiple authors, array-form text
 * with a kept bold entity and a dropped link entity, emoji, a media-only
 * message (no text), stopwords, and repeated words. */
(function (root) {
  'use strict';
  const TWC = (root.TWC = root.TWC || {});

  TWC.SAMPLE = {
    name: 'Sample Group',
    type: 'private_group',
    id: 100200300,
    messages: [
      {
        id: 1, type: 'service', date: '2021-01-01T10:00:00',
        date_unixtime: '1609495200', actor: 'Alice', actor_id: 'user1',
        action: 'create_group', title: 'Sample Group', text: ''
      },
      {
        id: 2, type: 'message', date: '2021-01-01T10:01:00',
        date_unixtime: '1609495260', from: 'Alice', from_id: 'user1',
        text: 'Hello everyone! This is the important kickoff meeting 🎉',
        text_entities: []
      },
      {
        id: 3, type: 'message', date: '2021-01-01T10:02:00',
        date_unixtime: '1609495320', from: 'Bob', from_id: 'user2',
        text: ['Check this out: ', { type: 'bold', text: 'important' }, ' update'],
        text_entities: [{ type: 'bold', text: 'important' }]
      },
      {
        id: 4, type: 'message', date: '2021-01-01T10:03:00',
        date_unixtime: '1609495380', from: 'Bob', from_id: 'user2',
        text: ['see ', { type: 'link', text: 'https://example.com/page' }],
        text_entities: [{ type: 'link', text: 'https://example.com/page' }]
      },
      {
        id: 5, type: 'message', date: '2021-01-01T10:04:00',
        date_unixtime: '1609495440', from: 'Carol', from_id: 'user3',
        text: 'lol 😂😂 yeah totally agree agree agree',
        text_entities: []
      },
      {
        id: 6, type: 'message', date: '2021-01-01T10:05:00',
        date_unixtime: '1609495500', from: 'Alice', from_id: 'user1',
        file: '(File not included.)', media_type: 'photo',
        text: '', text_entities: []
      },
      {
        id: 7, type: 'message', date: '2021-01-01T10:06:00',
        date_unixtime: '1609495560', from: 'Carol', from_id: 'user3',
        text: 'the the the and and important data wins',
        text_entities: []
      },
      {
        id: 8, type: 'message', date: '2021-01-01T10:07:00',
        date_unixtime: '1609495620', from: 'Bob', from_id: 'user2',
        text: 'important important data project launch 🚀',
        text_entities: []
      }
    ]
  };
})(typeof window !== 'undefined' ? window : globalThis);
