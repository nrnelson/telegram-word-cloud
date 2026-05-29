# Telegram Word Cloud

Turn a Telegram chat export into word clouds — one for the whole group and one
for each participant — right in your browser.

🔒 **100% local.** The chat JSON is read and processed entirely in your
browser with the `FileReader` API. Nothing is uploaded, fetched, or sent
anywhere. There is no backend and no analytics. You can run it with your network
disconnected.

## Features

- **Drag & drop** a Telegram `result.json` (or click to pick a file).
- **Overall + per-person** clouds — switch with the participant tabs.
- A **summary panel**: message count, date range, and per-person word / unique /
  emoji counts and top words.
- **Live controls**: max words, minimum word length, remove common words
  (stopwords) on/off, include emoji, include links & code, color scheme,
  background, rotation, and size scaling (sqrt / log / linear).
- **Download PNG** of any cloud (high-DPI / Retina-crisp), or **Download all**
  to export every participant's cloud at once. An optional **title band** (the
  person's name, or "Everyone") can be added to the downloaded images — toggle
  it with "Title on downloads".
- **No content filtering** — every word is rendered exactly as written.
  (Removing *stopwords* like "the/and" is a separate, optional readability
  toggle; it never touches profanity.)

## Run it

The simplest way:

- **Double-click `index.html`** to open it in your browser. That's it — no
  install, no server, fully offline.

If your browser blocks anything when opened directly via `file://`, serve the
folder with any static server, e.g.:

```sh
cd telegram-word-cloud
python3 -m http.server 8000
# then open http://localhost:8000/
```

Click **“Load sample data”** to see it working with a tiny built-in example
before loading your own export.

## How to export a chat from Telegram

The JSON export is produced by **Telegram Desktop** (the desktop app — the
mobile apps can't export to JSON).

1. Open the chat you want in Telegram Desktop.
2. Click the **⋮** (three dots) menu in the top-right corner of the chat.
3. Choose **Export chat history**. The **Chat export settings** dialog opens.
4. In that dialog:
   - **Uncheck all the media** (Photos, Videos, Voice messages, Video messages,
     Stickers, GIFs, Files). This app only uses text, so skipping media makes
     the export far smaller and faster.
   - Drag the **Size limit** slider to its maximum (4000 MB) so nothing is
     skipped. (It caps media downloads; with media unchecked it doesn't matter,
     but maxing it is a safe habit.)
   - Set **Format:** to **JSON** (machine-readable). This is the important one.
   - Set **Path:** to where you want the file written (default is
     `Downloads/Telegram Desktop`).
   - **Set the date range — don't trust the default.** **From:** defaults to
     only recent history, *not* the beginning of the chat, so leaving it as-is
     leaves out everything older. Click **From:** and pick a date *before the
     group was created* (scroll the calendar back to an early year), and leave
     **to:** as `present`, to capture the full history.
5. Click **Export**. Telegram creates a folder like
   `ChatExport_YYYY-MM-DD` at the chosen path containing **`result.json`**.
6. Drop that `result.json` onto this app (or click to choose it).

Both shapes of export work: a single-chat export (top-level `messages`) and a
full account export (top-level `chats.list`). For a full export the largest
chat is used.

## Project layout

```
index.html            App shell + script includes
css/styles.css        Styling
js/
  parser.js           Telegram JSON -> normalized, author-grouped text (pure)
  tokenizer.js        text -> tokens (Intl.Segmenter + regex fallback) (pure)
  stopwords.js        NLTK English stopword set (data)
  frequency.js        tokens -> frequency maps + per-author stats (pure)
  scale.js            counts -> weighted [word, weight] list for the cloud (pure)
  cloud.js            wordcloud2.js wrapper, high-DPI canvas, PNG export (DOM)
  ui.js               summary panel, tabs, controls, status (DOM)
  sample.js           inlined demo export (data)
  main.js             controller / app state (DOM)
vendor/wordcloud2.js  bundled rendering library (MIT, unmodified)
```

The `js/parser.js`, `tokenizer.js`, `frequency.js`, `scale.js`, `stopwords.js`,
and `sample.js` modules are pure (no DOM) and can be unit-tested in Node.

## Defaults

Common words removed (toggle off to include) · minimum word length 3 · top 150
words · balanced (sqrt) scaling · emoji off · links & code excluded (toggle on to
include) · white background · title on downloads (toggle off to omit). Profanity
and slurs are always kept.

## License

MIT — see [LICENSE](LICENSE). Bundles
[wordcloud2.js](https://github.com/timdream/wordcloud2.js) by Tim Chien and
contributors (MIT).
