# Optional course recordings

The app looks for course-specific MP3s under `en-de/`, `de-en/`, `en-hi/`, and `hi-en/`. For each course and day, use:

- `day-001-word.mp3`
- `day-001-sentence.mp3`
- `day-001-word-slow.mp3`
- `day-001-sentence-slow.mp3`

Slow recordings should contain the target-language word or sentence twice at 0.7x speed. When a file is missing, the browser's speech synthesis reads the bilingual JSON segments in their specified languages, with a 400 ms pause between segments.
