# Linguaversee Academy

A mobile-first, static language-learning site for **English → German**, **German → English**, **English → Hindi**, and **Hindi → English**. Each course has 365 daily lessons with one word and one everyday sentence. The site uses only HTML, CSS, and vanilla JavaScript; there is no site build step, backend, or database.

## Project structure

```text
.
├── index.html                    # Accessible app shell, SEO and social metadata
├── styles.css                    # Responsive design, themes, and Devanagari font rules
├── app.js                        # Course switcher, lessons, audio, quizzes, and local progress
├── lessons-en-de.json            # 365 English → German lessons
├── lessons-de-en.json            # 365 German → English lessons
├── lessons-en-hi.json            # 365 English → Hindi lessons
├── lessons-hi-en.json            # 365 Hindi → English lessons
├── scripts/
│   ├── build-course-catalogs.py  # Regenerates the four catalogs in 30-day batches
│   └── check-course-data.js      # Checks shape, levels, uniqueness, reviews, and audio paths
├── generate-audio.js             # Optional Groq English audio generator
├── worker/worker.js               # Optional Cloudflare speech-check proxy
├── daily-use-sentences.json       # Additional daily-sentence practice page
├── manifest.webmanifest           # Installable PWA metadata
├── sw.js                          # Offline app-shell and course-data cache
├── favicon.svg
└── audio/
    ├── en-de/
    ├── de-en/
    ├── en-hi/
    └── hi-en/
```

`lessons.json` and `lessons-hindi.json` are retained as source material for the catalog generator. The website itself loads the four direction-specific `lessons-*.json` files.

## Run locally

Serve the repository over HTTP; `file://` pages cannot load the JSON catalogs or service worker.

```sh
python3 -m http.server 8000
```

Open `http://localhost:8000`. No dependencies are needed to run the site. Lessons, favorites, theme, audio settings, and progress are stored in the visitor's browser. The Groq key is optional and is never included in the repository or site files.

## Courses and content

Each catalog contains exactly 365 records, with the course direction reflected in its word, translation, examples, explanation language, and audio script. The level map is:

| Level | Days |
| --- | --- |
| A1 | 1–70 |
| A2 | 71–140 |
| B1 | 141–210 |
| B2 | 211–270 |
| C1 | 271–320 |
| C2 | 321–365 |

Every seventh day is a revision day with a recap of the previous six lessons and a five-question quiz. Every 30th day has a ten-question review test. Day 210 includes both. Each normal lesson has a three-question mini quiz.

### Regenerate and validate the catalogs

The catalog generator writes each course file in consecutive batches of up to 30 lessons, appending each batch to that course's output until Day 365.

```sh
python3 -m pip install cmudict
python3 scripts/build-course-catalogs.py
node scripts/check-course-data.js
```

The checker verifies JSON validity, all 365 day numbers and level assignments, required non-empty fields, unique words and sentences, quiz/revision counts, and audio paths. Update the source lesson material before regenerating; the generator overwrites only the four generated `lessons-*.json` files.

To revise a lesson, update that day's entry in `lessons.json` (English/German), `lessons-hindi.json` (Hindi/English), and, for the English/German daily sentence, `daily-use-sentences.json`. Preserve the day numbers and bilingual translations, then regenerate and run the checker. The course catalogs are generated outputs; avoid editing them directly unless you also make the same change to the source data and generator.

## Audio and pronunciation

The browser first tries the course's pre-generated audio file. If it is unavailable, the player tries any generated per-segment file, then (for English segments only) optional Groq Orpheus speech when the visitor has supplied their own key, then browser speech synthesis. German and Hindi are never sent to Groq TTS. Browser speech uses the language-matched voice when available, with a selectable voice and speed. Segments are separated by 400 ms, and the active script segment is highlighted.

The audio scripts use the course's bilingual pattern, for example:

```text
In English we say hello, and in German we say Hallo.
Auf Deutsch sagen wir Hallo, und auf Englisch sagen wir hello.
In English we say thank you, and in Hindi we say धन्यवाद.
हिंदी में हम कहते हैं धन्यवाद, और अंग्रेज़ी में हम कहते हैं thank you.
```

Recordings are optional. Put your own files in the matching `audio/<course>/` folder, using names such as `day-001-word.mp3`, `day-001-sentence.mp3`, `day-001-word-slow.mp3`, and `day-001-sentence-slow.mp3`. Slow files should use a comfortable slower pace. The site works without recordings and without an API key; available browser voices depend on the visitor's device.

### Generate English speech files (optional)

The script uses `groq-sdk`, reads a selected course catalog, skips existing segment files, splits speech into chunks of at most 200 characters, retries rate-limit responses, and writes an updated JSON catalog with the generated file paths.

```sh
npm install groq-sdk
export GROQ_API_KEY="your-own-key"
node generate-audio.js lessons-en-de.json lessons-en-de-with-audio.json
```

The generated key is only read from the process environment. Never commit it or put it in a front-end file. Use the visitor-side settings only with a key they supplied themselves; the site stores that key only in their local browser storage.

### Optional pronunciation check

`worker/worker.js` is an optional Cloudflare Worker proxy for microphone-based transcription. The browser requests microphone access only after the visitor selects **Speak it**. The Worker sends the recording to Groq Whisper and returns a transcript; the page compares it locally with the lesson word.

1. Deploy `worker/worker.js` as a Cloudflare Worker.
2. Set the Worker variable `ALLOWED_ORIGIN` to the exact origin serving the site (for example `https://your-name.github.io`).
3. Add `GROQ_API_KEY` as a Worker **secret**; do not use a plain-text front-end setting for this secret.
4. Bind a Cloudflare rate limiter named `RATE_LIMITER` (for example, 10 requests per IP per minute).
5. In a lesson's audio settings, enter the deployed Worker URL and save. This URL is stored only in that browser.

The Worker rejects other origins, limits recordings to 5 MB, allows only English, German, and Hindi transcription, and returns a generic error if the upstream service fails. Speech checking requires a deployed Worker and is not needed for any other site feature.

## Progress and offline use

The service worker caches the app shell, all four course catalogs, and the additional sentence catalog for offline use after the first successful load. Browser speech voices may still require an installed device voice. Progress, streaks, favorites, theme, and audio preferences are local to the current browser and are wrapped in storage error handling.

## Deploy

The repository root is the static publish directory. No build command is required.

### GitHub Pages

1. Push the repository to GitHub.
2. Open **Settings → Pages**.
3. Choose **Deploy from a branch**, select the branch and `/ (root)`, then save.
4. Wait for the deployment and open the Pages URL.

### Netlify

1. Import the repository or drag the project folder into Netlify.
2. Set the publish directory to the repository root.
3. Leave the build command empty and deploy.

### Cloudflare Pages

1. Create a Pages project from the repository.
2. Set the build output directory to `/`.
3. Leave the build command empty and deploy.

The static site is suitable for GitHub Pages, Netlify, and Cloudflare Pages. The optional speech-check Worker is deployed separately; the core lessons, audio fallback, progress, and offline behavior do not depend on it.
