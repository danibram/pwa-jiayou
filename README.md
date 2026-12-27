# 加油 · Hanzi HSK

A phone-first progressive web app for Spanish speakers learning Chinese. It covers the HSK 2.0 word lists for levels 1 to 6, the characters behind them, and their stroke order. The interface is in Spanish.

## What it does

### Words in Hoy

- Opciones → Palabras de Hoy controls which levels supply daily words and reviews. Starting a level from the river adds its words to Hoy.
- The character grid covers all 6,500 dictionary entries. Filter by HSK level, all HSK characters or characters outside HSK. The level filter only affects this screen and the writing round it opens. The app loads character data as needed and keeps one writing history per character.
- Opciones → Usar sin internet saves material for offline use. Downloads leave the daily word selection and writing history unchanged.
- "Extra" holds words outside HSK, curated in the content editor (`apps/editor/`). It is always in the list picker, even while empty, so a learner who ticks it gets the words later releases add. Writing practice includes characters outside HSK whenever the dictionary has stroke data. Learners do not add or correct words in the app.
- A word has one progress record no matter how many lists contain it.

### Daily review

- Home shows what is due today, a goal ring, the streak and an activity calendar. The daily budget is 20 new words and 8 new characters.
- A session holds up to 20 words. New words are taught in groups of three, then recalled, and reviews are woven between the groups so a session never opens with twenty introductions.
- By default, new words offer "Ya la sé" for a quick meaning check or "Enséñamela" to open the lesson. You can turn off the question in Opciones → Estudio.
- Prompts vary. Some cards ask for the meaning, some show the Spanish and ask for the word, some play audio only, and some are a pick-one-of-four.
- Grade yourself with Otra vez, Difícil or Bien (keys 1, 2, 3). Intervals start at 1 and 3 days and then multiply by an ease factor. A card counts as mastered at a 21-day interval. A miss resets it and lowers the ease.
- Missed cards come back four cards later. Words missed at some point and not yet stable form the "weak" set, reachable from Home.
- A session you leave is saved and can be resumed from Home.

### Browse

- Buscar searches all HSK levels, Extra and the character dictionary by Chinese, pinyin or Spanish.
- [Temas](docs/vision/temas-y-listas.md) lets learners explore the full catalogue by topic, HSK level and list. Editors manage topics and public lists. Learners create personal lists and can practise words outside their selected levels without scheduling reviews.
- Every word opens its characters. A character sheet shows the gloss HSK uses, the dictionary definition, radical, stroke count, an example word, and the other words that use it.
- Home shows a word of the day.
- The bottom menu opens Hoy, Temas, Caracteres and Buscar. It hides in sessions, topics, words and settings. In Caracteres, tap a character to hear it, read its entry or write it. Practicar trazos starts a writing session.
- Temas and Listas each show their own recent shortcuts under "Practicado hace poco".
- Mi progreso shows words recalled and characters written from memory across the catalogue. The garden tracks each HSK level separately. The Caracteres grid compares listening and writing. "Solo de oído" counts unaided listening hits on single-character words that the learner has yet to write from memory. For longer words, tapping a character shows the word the learner recognized. "De memoria" includes every character written correctly in a review without hints. "Dominados" uses the writing schedule's mastery threshold.
- A topic, level or list switches between its words and its characters. Search and level filters appear from 20 words up.

### Escribir (stroke order)

- Ver plays the stroke order, plus a step-by-step view. Arrow keys move between characters.
- Calcar lets you trace over a guide. A mistake shakes the grid. Two misses on a stroke show where it starts, three draw the stroke for you, and eight misses in all reveal the whole character.
- De memoria gives you an empty grid. The result feeds the character schedule.

### Audio

On Konae, Opciones → Voz offers four modes. "Hàndiǎn" plays recordings tagged zdic.net. By default, each tap cycles through the four recorded voices while online. Turn off "Alternar voces" to use the selected mode. "China" plays recordings by Chen Wang. "Taiwán" alternates a woman and a man from the CNS11643 open data set. "Voz del dispositivo" uses the device's Chinese voice. Clips are per syllable, and a syllable with no clip falls back to the character's citation tone and then to TTS. The policy and the refresh scripts are in [docs/audio.md](docs/audio.md).

### Offline and updates

- The service worker precaches the home screen and core study code. The app loads screens, level lists, audio and strokes as needed. Changing the selected levels leaves downloads on the device.
- In Opciones → Usar sin internet, choose levels or select the levels you study and press "Descargar selección". Keep the app open while it saves the screens, fonts, words, audio and strokes. You can study during the download. Retry to pick up missing files. "Solo trazos" saves strokes separately.
- The banner offers app updates. Dictionary updates run automatically on launch, reconnect, return to the foreground and hourly. The app verifies changed lists and file groups by SHA-256 before switching editions.

### Accounts and backup

You can study as a guest. Clearing browser data removes the guest history. On [Konae](konae/README.md), sign in from the welcome screen or Opciones to merge that history into your account. Jiāyóu saves new answers in IndexedDB and syncs them when online. Your account also syncs personal lists, favourites, selected levels and study pace. Downloads and paused sessions stay on this device.

Copia de seguridad in Opciones saves a JSON file with the learning log, levels, lists, favourites and study pace. Signed-in learners can merge a backup. Guests can also replace their local history.

### Look and feel

- Blue and green on silk, painted by day (light theme) and by night (dark theme). Words of up to three characters sit on a porcelain plate on screens at least 700 px tall. Opciones offers automatic, day and night.
- Pinyin is coloured by tone.
- Characters render in LXGW WenKai, subset to the app's characters, so printed shapes match handwritten strokes.
- Installable PWA, portrait first, judged at a 390px viewport.

## Data

[content/seed.sqlite](content/seed.sqlite) contains one reviewed dictionary release. New installations copy the relational tables and generate download packs from them. For an existing installation with character cards, follow the [SQLite migration guide](konae/README.md#diccionario-relacional-en-sqlite). Tests and standalone builds read the same file. The public PWA downloads the version published by the editor and caches it on the device.

| List | Words | Characters |
| --- | ---: | ---: |
| HSK 1 | 158 | 174 |
| HSK 2 | 154 | 173 |
| HSK 3 | 300 | 270 |
| HSK 4 | 595 | 444 |
| HSK 5 | 1,298 | 619 |
| HSK 6 | 2,500 | 970 |
| Outside HSK | 44 | 3,850 |

Word and character levels are independent. Sources, licences and reading rules are in [docs/data/vocabulary.md](docs/data/vocabulary.md).

Character glosses are curated in Spanish for HSK 1 to 3. HSK 4 to 6 come from HanziDB with machine translation plus curated overrides. The content editor manages corrections and publishes revisions to SQLite.

## Getting started

You need Node.js 24 or newer and npm. `.nvmrc` selects Node.js 24, which CI also uses.

```bash
git clone https://github.com/danibram/pwa-jiayou.git
cd pwa-jiayou
npm install
npm run dev
```

```bash
npm test              # app tests, watch mode
npm run typecheck     # tsc --noEmit in the app and the editor
npm run build         # app: typecheck, then vite build into apps/web/dist
npm run check         # app tests and build, then editor tests and typecheck
npm run seed:konae    # once, before the first local editor session
npm run editor        # Konae dev server, open /editor.html
```

## Deployment

We deploy Jiāyóu only to [Konae](https://jiayou.konae.app/). Follow the [Konae deployment guide](konae/README.md) to release the app and editor. Code deployments preserve the live dictionary. Publish catalogue changes separately through the [Konae editor](https://jiayou.konae.app/editor.html).

## Content pipelines

Edit the dictionary in Konae. To prepare a new seed, follow the [SQLite export guide](konae/README.md#actualizar-la-base-inicial). The export includes one publication and excludes user data, drafts and older revisions.

The optional vocabulary import scripts write candidate lists to `.cache/vocabulary/`. The app and tests ignore that folder. Vite generates the standalone HSK packs from SQLite during the build.

To refresh local media, run `npm run strokes` and `npm run media-packs`.

### Audio

Two Python scripts refresh the CNS11643 and Chen Wang recordings, and [docs/audio.md](docs/audio.md) has the steps. Run `npm run media-packs` afterwards.

### Font

`scripts/hanzi-chars.mjs` lists the HSK and interface characters. Its header shows how to rebuild `apps/web/public/fonts/wenkai-hsk.woff2` with pyftsubset.

The dictionary loads `wenkai-general.woff2` for additional characters. To rebuild it, collect the Han characters from `readSeed().characters` in `scripts/seed-catalog.mjs`, including traditional forms, radicals and notes. Exclude the code points in the HSK font with FontTools' `TTFont.getBestCmap()`. Run the same pyftsubset command on LXGW WenKai Medium 1.530 with the remaining characters and the new output filename.

### Content editor

See [apps/editor/README.md](apps/editor/README.md) for editing and publishing content.

## Project layout

An npm workspaces monorepo. Run every command from the repository root. Packages ship as TypeScript source with `.ts` relative imports, so Vite, Vitest and Node 24 scripts import them without a build step.

```
apps/
├── web/                   the PWA (Solid, Vite, Workbox)
│   ├── src/
│   │   ├── pages/         Home, Progreso, Caracteres, Trazos, Vocabulario, VocabularyReview, Listas, Opciones, Acerca
│   │   ├── components/    StrokeCanvas (hanzi-writer), learning cards, CharacterDetailSheet, ProgressBackup, …
│   │   ├── stores/        learningStore and the session controller, vocabularyStore, characterStore
│   │   ├── persistence/   IndexedDB learning log, settings, device id
│   │   ├── utils/         levelPacks (downloads and cache), speech, search, theme
│   │   └── data/          catalog readers, topics, word order and audio references
│   ├── public/            packs, audio, strokes, fonts, icons
│   └── tests/             vitest, jsdom
└── editor/                local content editor
packages/
├── chinese/               @jiayou/chinese: pinyin, tones, sandhi, word ids, sound-alikes, glosses
├── content/               @jiayou/content: content types, word and snapshot checks, revisions, pack manifest
└── learning/              @jiayou/learning: FSRS-7, event log rules, sessions, evaluation, backup, progress
content/                   SQLite seed for installations, tests and standalone builds
scripts/                   data pipelines
docs/                      audio, vocabulary data, specs, vision, research
```

## Analytics

Production builds send page and screen views, list choices and download failures, study starts and completions, exceptions, and Web Vitals to PostHog EU. Jiāyóu uses cookieless analytics and disables autocapture, person profiles, and session recording. The study events carry counts and study modes. Development and loopback builds send nothing.

The Konae study dashboard filters events to `jiayou.konae.app`. A session starts when the app saves its first study card and completes when the learner reaches the summary. Resuming a saved session adds no start. The one-hour funnel uses PostHog's cookieless visitor estimates.

## Licences and credits

- Vocabulary lists from [Complete HSK Vocabulary](https://github.com/drkameleon/complete-hsk-vocabulary) (MIT). Translated definitions derive from CC-CEDICT and are shared under CC BY-SA 4.0.
- Character lists from [HanziDB](http://hanzidb.org). Spanish glosses were written for this project.
- Stroke data from hanzi-writer-data, derived from Make Me a Hanzi and Arphic fonts, under the Arphic Public License (`docs/licenses/hanzi-writer-data-ARPHICPL.txt`).
- Woman and man voices from CNS11643, Ministry of Digital Affairs, Taiwan, under the Taiwan open government data licence v1.
- Chen Wang voice from [audio-cmn](https://github.com/hugolpz/audio-cmn), CC BY-SA 3.0, copied unchanged.
- Font LXGW WenKai, SIL Open Font License (`docs/licenses/LXGW-WenKai-OFL.txt`).

See Acerca de in the app for all voice sources, [docs/audio.md](docs/audio.md) for Hàndiǎn and its terms, and `apps/web/public/audio/NOTICE.txt` for CNS11643 and Chen Wang.

## License

MIT
