const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const levels = [
  [1, 70, "A1"], [71, 140, "A2"], [141, 210, "B1"],
  [211, 270, "B2"], [271, 320, "C1"], [321, 365, "C2"],
];
const required = [
  "day", "level", "type", "word", "partOfSpeech", "translation", "ipa",
  "phonetic", "stress", "definition", "wordExamples", "synonym", "antonym",
  "wordPronunciationTip", "sentence", "sentenceTranslation", "sentenceIpa",
  "sentencePhonetic", "usage", "tone", "alternatives", "dialogue",
  "commonMistake", "quiz", "audio",
];
const courses = ["en-de", "de-en", "en-hi", "hi-en"];
const segmentLanguages = {
  "en-de": ["en-US", "de-DE"],
  "de-en": ["de-DE", "en-US"],
  "en-hi": ["en-US", "hi-IN"],
  "hi-en": ["hi-IN", "en-US"],
};
let total = 0;

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function hasEmptyValue(value, location) {
  if (value === null || value === undefined || value === "") {
    throw new Error(`Empty value at ${location}`);
  }
  if (Array.isArray(value)) {
    assert(value.length > 0, `Empty array at ${location}`);
    value.forEach((item, index) => hasEmptyValue(item, `${location}[${index}]`));
  } else if (typeof value === "object") {
    for (const [key, child] of Object.entries(value)) hasEmptyValue(child, `${location}.${key}`);
  }
}

for (const course of courses) {
  const filename = path.join(root, `lessons-${course}.json`);
  const lessons = JSON.parse(fs.readFileSync(filename, "utf8"));
  assert(Array.isArray(lessons) && lessons.length === 365, `${course}: expected 365 lessons`);
  const words = new Set();
  const sentences = new Set();
  lessons.forEach((lesson, index) => {
    const location = `${course} day ${index + 1}`;
    assert(lesson.day === index + 1, `${location}: missing or out-of-order day`);
    const level = levels.find(([start, end]) => lesson.day >= start && lesson.day <= end)?.[2];
    assert(lesson.level === level, `${location}: incorrect level`);
    assert(["lesson", "revision", "test"].includes(lesson.type), `${location}: invalid type`);
    required.forEach((field) => assert(Object.hasOwn(lesson, field), `${location}: missing ${field}`));
    hasEmptyValue(lesson, location);
    const word = lesson.word.normalize("NFC").trim().toLocaleLowerCase();
    const sentence = lesson.sentence.normalize("NFC").trim().toLocaleLowerCase();
    assert(!words.has(word), `${location}: duplicate word "${lesson.word}"`);
    assert(!sentences.has(sentence), `${location}: duplicate sentence "${lesson.sentence}"`);
    words.add(word);
    sentences.add(sentence);
    assert(lesson.quiz.length === 3, `${location}: expected 3 mini-quiz questions`);
    lesson.quiz.forEach((question) => {
      assert(question.options.length === 3, `${location}: mini-quiz needs 3 options`);
      assert(question.answerIndex >= 0 && question.answerIndex < question.options.length, `${location}: invalid answer index`);
    });
    if (lesson.day % 7 === 0) {
      assert(lesson.type === "revision" || lesson.day % 30 === 0, `${location}: missing revision type`);
      assert(lesson.review.length === 6 && lesson.revisionQuiz.length === 5, `${location}: incomplete revision`);
      lesson.revisionQuiz.forEach((question) => assert(question.options.length >= 2, `${location}: revision question needs answer choices`));
    }
    if (lesson.day % 30 === 0) {
      assert(lesson.type === "test", `${location}: missing test type`);
      assert(lesson.reviewTest.length === 10, `${location}: incomplete review test`);
      lesson.reviewTest.forEach((question) => assert(question.options.length >= 2, `${location}: test question needs answer choices`));
    }
    for (const kind of ["word", "sentence"]) {
      const track = lesson.audio[kind];
      assert(track.segments.length === 2, `${location}: ${kind} must have two language segments`);
      assert(track.segments.map((segment) => segment.lang).join(",") === segmentLanguages[course].join(","), `${location}: incorrect segment languages`);
      assert(track.script.endsWith("."), `${location}: audio script needs sentence punctuation`);
      assert(track.file.endsWith(`day-${String(lesson.day).padStart(3, "0")}-${kind}.mp3`), `${location}: wrong audio path`);
    }
  });
  total += lessons.length;
  console.log(`${course}: ${lessons.length} lessons, ${words.size} unique words, ${sentences.size} unique sentences`);
}

console.log(`Validated ${total} lessons across ${courses.length} courses.`);
