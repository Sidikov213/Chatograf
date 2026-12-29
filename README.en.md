# Chatograph

**A year in review for your chats.** Drop an export from Telegram, WhatsApp or Instagram and get statistics plus story-style cards. Everything is computed in the browser: your messages never leave your device.

[Open in Telegram](https://t.me/ChatografBot?startapp) · [Website](https://sidikov213.github.io/Chatograf/) · [Русская версия](README.md)

**On your phone.** Select messages, copy them, choose “Paste text” and tap “See my recap”. On iPhone, Copy may be under Share. Tap “Add excerpt” to include another moment from the same chat. See word and emoji totals plus speaker counts if the copied text includes names. Only totals and emoji appear on the PNG.

**Full year.** Open a chat in Telegram Desktop → ⋮ → Export chat history. Deselect media and export as HTML or JSON. Drop the chat folder on the website or choose “Full chat” → “Telegram folder”. The files stay on your computer.

**Multiple chats.** Open an account-wide `result.json` or an HTML folder with chat subdirectories. Search by chat name and choose a year to see message counts for that year. “Back to chats” keeps your search, year and page without reloading the archive.

**Send a recap to a phone.** Choose “Save for a friend” → “Link”. Copy it or display the QR code. The recipient can [open all six pages](https://sidikov213.github.io/Chatograf/gift/#r-AeoP1QKbAfD-Ab8enQMFBf4HuASFAjsEADSfAa4C7wLpA-wD6ATXBY0FsQWmBIkF1ASVBbYI5AiTB6EK6SjBGJ0SywuQCQIgAEkBegPNAg) without signing in or importing a chat. Pasted excerpts have “Share a link” below the card for a one-image gift.

![Cards from the demo chat](docs/img/cards-en.png)

## What it does

- **Recap for a friend.** Open a sample on the home page or use the dashboard to preview and save a six-page HTML keepsake or a 1080 × 1920 PNG. The HTML file opens offline without JavaScript.
- **Year selection.** Even one message counts. The suggested period is the previous year in January and February and the current year otherwise. If unavailable, the newest year in the export is used. Select another period to see individual years or the whole chat.
- **Telegram Mini App.** `dist/telegram/index.html` includes the Telegram bridge, native Back button, theme and safe area handling. See [bot setup](docs/TELEGRAM.md).

- **A 12-card story** at 1080×1920: how many messages, who writes most, month by month, peak hour, streaks and silence, reply speed, words and emoji of the year, media, awards, summary. Save any card as a PNG, or all of them as a ZIP or a video (MP4 where the browser can, WebM otherwise).
- **A dashboard**: activity calendar, messages by month and person, weekday × hour, reply time, who starts conversations and who has the last word, top and signature words, emoji and reactions, media, links, records, and a per-person table you can download as CSV or JSON.
- **25 awards**: Night Owl, Early Bird, Lightning, Voice of the Chat, Novelist and more. An award is given only for a clear lead over everyone else.
- **Word search**: who says "love", "deadline" or "pizza" more, and how that changed month by month.
- **Hide names**: cards and tables say "Person 1", "Person 2", and quoted messages disappear.
- Russian and English interface, light and dark themes, phone and desktop.

![Dashboard](docs/img/dashboard-en.png)

## Privacy

Chatograph never reads the clipboard. You paste the text yourself. The field clears after calculation and your device manages its own clipboard. The tab keeps counts including word, speaker and emoji frequencies and a fingerprint for detecting duplicates. Speakers are inferred from formatting and identical names are combined. Dates and message counts appear only when all excerpts have recognised timestamps.

One card can include up to 24 excerpts of at most 250,000 characters each, with a combined limit of one million characters. Exact duplicates are rejected. Partially overlapping selections count shared messages twice. If recognised time ranges overlap, you will see a warning. Expand the excerpt list to remove a selection. The recap covers only pasted messages.

The gift omits names and the title by default. You can explicitly include them when dashboard anonymity is off. Only selected aggregate statistics are included. No raw messages, quotes, frequent words, URLs from the conversation or user identifiers are embedded. Review the preview before sharing. Other exports have different contents.

In Telegram, select the export in the Mini App. Never send it to the bot. If a WebView blocks downloads, use the PNG option or open the site in a regular browser and select the file again.

Processing runs locally. The page is a single HTML file (about 500 KB including fonts) that reads your file through the File API and keeps everything in the tab's memory.

You can check this without trusting the author:

1. `dist/index.html` carries a Content-Security-Policy with `default-src 'none'` and `connect-src 'none'`. The browser itself blocks any network request from the page, and the one script allowed to run is pinned by its SHA-256.
2. Open the page, go offline, then load a chat. It works.
3. The automated test `e2e/smoke.mjs` runs the whole flow offline and fails if the page makes a single request.

Chatograph does not persist the conversation. Only the language preference goes to `localStorage`.

**Links and QR codes.** Everything after `#` is part of the gift. The browser requests the viewer page without that fragment. A recap includes the year or all-time flag, participant count, active days, streak, hourly message counts, top participant counts by rank, fastest reply figures and totals for words, emoji and photos. An excerpt link includes five totals and up to three frequent emoji with counts. Links always omit names, the chat title and messages.

Anyone with the link or a picture of the QR code can read or change the numbers. Links cannot be revoked and may remain in browser history, a chat or the clipboard. Share only with people you trust.

## Supported files

| From | What to export | How |
|---|---|---|
| Telegram | `result.json` | Telegram Desktop → chat → ⋮ → "Export chat history" → no media, format "Machine-readable JSON". A whole-account export works too: you get to pick the chat. |
| Telegram | `messages.html`, `messages2.html`… | The same export in HTML format. Select all the files at once. |
| WhatsApp | `.txt` or `.zip` | Chat → "Export chat" → "Without media". Android and iPhone, 12- and 24-hour clocks; day/month order is detected. |
| Instagram, Messenger | `message_1.json`… | "Download your information" in JSON format, folder `messages/inbox/<chat>`. |

Pick the file, drop it on the page or paste it from the clipboard. You can also drop the whole export folder: the right files are found inside. ZIP archives are read without unpacking them whole: from a multi-gigabyte export with media, only the chat file is extracted.

## Running it

A ready build is in the repository: open `dist/index.html` in a browser.

To build it yourself (Node 20+):

```bash
npm install
npm run build        # web, Telegram Mini App and Artifact
npm test             # unit tests, including simulated Bot API
npm run serve        # http://localhost:4173
```

End-to-end test in a browser (needs Playwright with Chromium):

```bash
npx playwright install chromium
npm run e2e          # add -- --video to record the story as well
npm run e2e:recap    # privacy, year selection, gift and Telegram host simulation
npm run e2e:paste    # pasted excerpts, PNG and Telegram folder picker
npm run e2e:picker   # 207 chats, search, year and back navigation
npm run e2e:links    # link and QR controls, viewing and saving gifts
```

## Deploying

Publish all of `dist/`, including `gift/index.html` for opening shared links. The analyser still works as a standalone `dist/index.html`. Set `CHATOGRAPH_SITE` to the public site address including its base path when building for your own host.

```bash
CHATOGRAPH_SITE=example.com CHATOGRAPH_REPO=https://github.com/you/chatograph npm run build
```

- `CHATOGRAPH_SITE` is the address printed on the cards and used for `og:image`. Without it, the cards show the address the page was opened from.
- `CHATOGRAPH_REPO` is the "Source code" link in the header.

`dist/` also holds `og.png` and `og-en.png` (1200×630) for link previews; regenerate them with `node tools/media.mjs`.

A GitHub Pages workflow is included at `.github/workflows/pages.yml`. Enable Pages once in the repository settings (Settings → Pages → Source: GitHub Actions) and the site is rebuilt on every push to `main`. The address on the cards comes from the Pages URL; set the repository variable `CHATOGRAPH_SITE` for a custom domain. The launch plan and post drafts (in Russian) are in [docs/LAUNCH.md](docs/LAUNCH.md). A vertical promo video with a Russian voice-over, and the project it is rendered from, are in [promo/](promo/).

## How the numbers are counted

- **Time** is whatever the exporter's clock showed. Time zones are not converted, so the result does not depend on where the page is opened.
- **Words** are counted only in a person's own messages. A forward is a message, but not the sender's words. Links are not words.
- **A conversation** ends after six hours of silence. Whoever writes next "started" the new one; whoever wrote last "had the last word".
- **Reply time** is the gap between a message and the previous message from someone else, within a conversation. The median is shown.
- **A streak** is consecutive days with at least one message each.
- **Top words** exclude articles, prepositions and pronouns (Russian, English, Ukrainian, Uzbek). Laughter ("haha", "lol") is counted separately.
- **Signature words** are what a person uses far more than everyone else (a smoothed frequency ratio).
- **Awards** go to people with at least 20 messages and 1% of the total, and only with a clear lead over the runner-up.

## Layout

```
src/core/     DOM-free logic: parsers, ZIP, statistics, awards, demo chat
src/i18n/     ru/en dictionaries, plurals, number and date formats
src/story/    canvas cards, player, PNG / ZIP / video export
src/ui/       landing page, dashboard, HTML/CSS charts
test/         unit tests (node --test)
e2e/          end-to-end test in Chromium
tools/        export-file generator for tests, pictures, local server
build.mjs     single-file build: esbuild, fonts as base64, CSP with the script hash
```

The build inlines fonts from `@fontsource-variable` and bundles the app with `esbuild`. Only the Mini App includes `@tma.js/bridge`. All runtime resources are embedded. Playwright tests can use an existing Chrome installation via `CHATOGRAPH_CHROME`.

## What has not been verified

- Telegram host events were simulated in Chrome. Launching from a live bot profile, picking files, saving and sharing from physical devices need a separate check.

The project was built and tested in headless Chromium. Not checked on real devices:

- Safari on iPhone and macOS: layout, the system share sheet, video recording.
- WhatsApp exports in languages other than Russian and English: line headers are parsed by a general rule, but attachment placeholders ("image omitted" and the like) are known only for some languages.
- The Telegram HTML export was verified against the Telegram Desktop source code and one real file from 2020; reactions, forwards and media only against the source.
- Saving files inside a claude.ai Artifact was checked with a simulated host.

Known limitations:

- The HTML export has no user ids, so two people with the same name merge into one.
- WhatsApp does not mark forwarded messages, so their text counts as the sender's words.
- AM/PM markers in Chinese, Japanese and Korean are not recognised.

## Next

- Install as an app and accept a file from the Android share sheet, so WhatsApp's "Export chat" opens the recap directly.
- Discord and VK exports.
- More interface languages: the dictionaries are in `src/i18n/`.

## Licences

Code: MIT, see [LICENSE](LICENSE). The Unbounded and Onest fonts: SIL Open Font License 1.1, texts in [licenses/](licenses/).

Chatograph is not affiliated with Telegram, WhatsApp or Meta.
