const LEVELS = [
  { id: "A1", name: "Beginner", start: 1, end: 70, description: "Build your first everyday words and phrases." },
  { id: "A2", name: "Elementary", start: 71, end: 140, description: "Handle familiar topics with more confidence." },
  { id: "B1", name: "Intermediate", start: 141, end: 210, description: "Share experiences, plans, and opinions." },
  { id: "B2", name: "Upper-intermediate", start: 211, end: 270, description: "Express ideas clearly in varied situations." },
  { id: "C1", name: "Advanced", start: 271, end: 320, description: "Use English flexibly and with precision." },
  { id: "C2", name: "Expert", start: 321, end: 365, description: "Refine nuance, fluency, and range." }
];
const STORAGE_KEYS = {
  learned: "linguaversee.learned.v1",
  favorites: "linguaversee.favorites.v1",
  theme: "linguaversee.theme.v1",
  speed: "linguaversee.speed.v1",
  voice: "linguaversee.voice.v1",
  direction: "linguaversee.direction.v1",
  groqKey: "linguaversee.groq-key.v1",
  workerUrl: "linguaversee.worker-url.v1"
};
const SOUND_GUIDE = [
  { group: "German ↔ English", sound: "th", ipa: "/θ/ as in think", german: "Kein deutsches Gegenstück", tip: "Zungenspitze leicht zwischen die Zähne, Luft ausströmen lassen – ohne Stimme.", sample: "think" },
  { group: "German ↔ English", sound: "th", ipa: "/ð/ as in this", german: "Kein deutsches Gegenstück", tip: "Wie /θ/, aber mit Stimme. Die Zungenspitze bleibt leicht zwischen den Zähnen.", sample: "this" },
  { group: "German ↔ English", sound: "w", ipa: "/w/ as in water", german: "Nicht wie deutsches w /v/", tip: "Lippen runden und leicht öffnen. Der Ton gleitet direkt in den Vokal.", sample: "water" },
  { group: "German ↔ English", sound: "v", ipa: "/v/ as in very", german: "Ähnlich dem deutschen w", tip: "Obere Zähne berühren sanft die Unterlippe; die Stimme ist an.", sample: "very" },
  { group: "German ↔ English", sound: "r", ipa: "/r/ as in red", german: "Nicht rollen oder tippen", tip: "Zunge bleibt entspannt und berührt den Gaumen nicht. Lippen leicht runden.", sample: "red" },
  { group: "German ↔ English", sound: "h", ipa: "/h/ as in hello", german: "Ein hörbarer, sanfter Luftstoß", tip: "Beginne mit einem leichten Hauch; lass das h nicht weg.", sample: "hello" },
  { group: "German ↔ English", sound: "i / iː", ipa: "sit / seat", german: "Kurzes und langes i unterscheiden", tip: "Bei “sit” kurz und locker; bei “seat” lang und gespannt.", sample: "ship, sheep" },
  { group: "German ↔ English", sound: "æ", ipa: "/æ/ as in cat", german: "Offener als deutsches ä", tip: "Mund weiter öffnen und Zunge vorn tief halten.", sample: "cat" },
  { group: "Hindi ↔ English", sound: "v / w", ipa: "/v/ vs /w/", german: "हिंदी का व दोनों ध्वनियों के करीब सुनाई दे सकता है", tip: "For /v/, touch the upper teeth to the lower lip. For /w/, round the lips without touching the teeth.", sample: "vine, wine" },
  { group: "Hindi ↔ English", sound: "th", ipa: "/θ/ and /ð/", german: "अंग्रेज़ी th, हिंदी के aspirated थ/ध से अलग है", tip: "Place the tongue lightly between the teeth; do not replace /θ/ with a puffed /t̪ʰ/.", sample: "thin, then" },
  { group: "Hindi ↔ English", sound: "vowels", ipa: "/ɪ/ vs /iː/", german: "स्वर की गुणवत्ता और लंबाई दोनों पर ध्यान दें", tip: "Keep “ship” short and relaxed; make “sheep” longer and tenser.", sample: "ship, sheep" },
  { group: "Hindi ↔ English", sound: "s-clusters", ipa: "/str/ as in street", german: "शब्द के शुरू में s के बाद अतिरिक्त स्वर न जोड़ें", tip: "Start the /s/ before /t/ and /r/; do not insert an extra vowel.", sample: "street" }
];

const app = document.querySelector("#app");
const nav = document.querySelector("#primary-nav");
let lessons = [];
let courseCatalogs = {};
let dailySentences = [];
let currentAudio = null;
let availableVoices = [];
let directionChangeToken = 0;
let toastTimer;
let lastAudioRequest = null;
let speechPauseTimer = null;
let playbackSequence = 0;

function readStorage(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch (error) {
    console.warn(`Could not read ${key} from local storage.`, error);
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    showToast("Your browser couldn't save this change.");
    console.error(`Could not save ${key} to local storage.`, error);
  }
}

function getLearned() {
  return readStorage(STORAGE_KEYS.learned, {});
}

function getFavorites() {
  return readStorage(STORAGE_KEYS.favorites, []);
}

function currentDirection() {
  return readStorage(STORAGE_KEYS.direction, "en-de");
}

function learnedStorageKey(day, direction = currentDirection()) {
  return `${direction}:${day}`;
}

function isLessonLearned(day, learned = getLearned()) {
  return Boolean(learned[learnedStorageKey(day)] || (currentDirection() === "en-de" && learned[day]));
}

function currentLearnedEntries(learned = getLearned()) {
  const direction = currentDirection();
  const prefix = `${direction}:`;
  return Object.entries(learned).filter(([key, date]) =>
    (key.startsWith(prefix) || (direction === "en-de" && /^\d+$/.test(key)))
      && typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date));
}

function favoriteStorageKey(type, day, direction = currentDirection()) {
  return `${direction}:${type}:${day}`;
}

function isFavorite(type, day) {
  const favorites = getFavorites();
  return favorites.includes(favoriteStorageKey(type, day))
    || (currentDirection() === "en-de" && favorites.includes(`${type}:${day}`));
}

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function levelForDay(day) {
  return LEVELS.find((level) => day >= level.start && day <= level.end);
}

function lessonForDay(day) {
  return lessons.find((lesson) => lesson.day === Number(day));
}

function lessonCopy(lesson) {
  const direction = readStorage(STORAGE_KEYS.direction, "en-de");
  const examples = lesson.examples || [];
  if (direction === "hi-en") {
    return {
      word: lesson.hindiMeaning,
      wordTranslation: lesson.word,
      phrase: lesson.phraseHindi,
      phraseTranslation: lesson.phrase,
      definition: lesson.courseDefinition,
      usage: lesson.courseUsage,
      pronunciationTip: lesson.wordPronunciationTip,
      ipa: lesson.courseIpa,
      phonetic: lesson.coursePhonetic,
      sentenceIpa: lesson.courseSentenceIpa,
      sentencePhonetic: lesson.courseSentencePhonetic,
      examples: examples.map((example) => ({ sentence: example.hindi, translation: example.sentence })),
      language: "hi-IN",
      translationLanguage: "en-US",
      explanationLanguage: "hi"
    };
  }
  if (direction === "de-en") {
    return {
      word: lesson.germanMeaning,
      wordTranslation: lesson.word,
      phrase: lesson.phraseGerman,
      phraseTranslation: lesson.phrase,
      definition: lesson.courseDefinition,
      usage: lesson.courseUsage,
      pronunciationTip: lesson.wordPronunciationTip,
      ipa: lesson.courseIpa,
      phonetic: lesson.coursePhonetic,
      sentenceIpa: lesson.courseSentenceIpa,
      sentencePhonetic: lesson.courseSentencePhonetic,
      examples: examples.map((example) => ({ sentence: example.german, translation: example.sentence })),
      language: "de-DE",
      translationLanguage: "en-US",
      explanationLanguage: "de"
    };
  }
  const hindi = direction === "en-hi";
  return {
    word: lesson.word,
    wordTranslation: hindi ? lesson.hindiMeaning : lesson.germanMeaning,
    phrase: lesson.phrase,
    phraseTranslation: hindi ? lesson.phraseHindi : lesson.phraseGerman,
    definition: lesson.englishDefinition,
    usage: hindi ? lesson.courseUsage : lesson.phraseUsage,
    pronunciationTip: lesson.pronunciationTip,
    ipa: lesson.ipa,
    phonetic: lesson.germanPhonetic,
    sentenceIpa: hindi ? lesson.courseSentenceIpa : lesson.sentenceIpa,
    sentencePhonetic: hindi ? lesson.courseSentencePhonetic : lesson.germanSentencePhonetic,
    examples: examples.map((example) => ({
      sentence: example.sentence,
      translation: hindi ? example.hindi : example.german
    })),
    language: "en-US",
    translationLanguage: hindi ? "hi-IN" : "de-DE",
    explanationLanguage: "en"
  };
}

function lessonAudioMarkup(lesson, kind) {
  const direction = readStorage(STORAGE_KEYS.direction, "en-de");
  return audioScriptMarkup(getAudioTrack(lesson, kind, direction), kind);
}

function getAudioTrack(record, kind, direction) {
  return record.audio?.courses?.[direction]?.[kind]
    || record.audio?.[direction]?.[kind]
    || record.audio?.[kind];
}

function audioScriptMarkup(track, kind) {
  if (!track) return "";
  return `<p class="audio-script" data-audio-script="${kind}">${track.segments.map((segment, index) => `<span lang="${escapeHtml(segment.lang)}" class="audio-script-segment${index === track.segments.length - 1 ? " audio-script-target" : ""}" data-script-segment="${index}">${escapeHtml(segment.text)}</span>`).join(" ")}</p>`;
}

function dailySentenceCopy(entry) {
  const direction = readStorage(STORAGE_KEYS.direction, "en-de");
  const hindi = courseCatalogs["en-hi"]?.[entry.day - 1];
  const hindiReverse = courseCatalogs["hi-en"]?.[entry.day - 1];
  if (direction === "de-en") return { sentence: entry.german, translation: entry.sentence };
  if (direction === "en-hi") return { sentence: hindi?.sentence || entry.sentence, translation: hindi?.sentenceTranslation || entry.german };
  if (direction === "hi-en") return { sentence: hindiReverse?.sentence || entry.german, translation: hindiReverse?.sentenceTranslation || entry.sentence };
  return { sentence: entry.sentence, translation: entry.german };
}

function normalizeChatText(value) {
  return String(value).normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase().replace(/[^\p{L}\p{M}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();
}

function findChatLesson(query) {
  const queryWords = new Set(query.split(" "));
  const matches = [];
  lessons.forEach((lesson) => {
    const copy = lessonCopy(lesson);
    const terms = [
      { text: copy.word, score: 4 },
      { text: copy.wordTranslation, score: 3 },
      { text: copy.phrase, score: 2 },
      { text: copy.phraseTranslation, score: 1 }
    ];
    terms.forEach(({ text, score }) => {
      const term = normalizeChatText(text);
      if (!term) return;
      const words = term.split(" ");
      if (words.length === 1 && term.length < 3 && !/[^\u0000-\u007f]/u.test(term)) return;
      const isMatch = words.length === 1 ? queryWords.has(term) : query.includes(term);
      if (isMatch) matches.push({ lesson, copy, termLength: Array.from(term).length, score });
    });
  });
  matches.sort((a, b) => b.score - a.score || b.termLength - a.termLength);
  return matches[0];
}

function getChatbotReply(message) {
  const direction = readStorage(STORAGE_KEYS.direction, "en-de");
  const language = direction === "de-en" ? "de" : direction === "hi-en" ? "hi" : "en";
  const replies = {
    en: {
      greeting: "Hi! I’m your offline language helper. Ask about a course word, today’s lesson, pronunciation, or site features.",
      lesson: (copy) => `In this course, “${copy.word}” means “${copy.wordTranslation}”. Example: “${copy.phrase}” — “${copy.phraseTranslation}”.`,
      today: (copy) => `Today’s word is “${copy.word}” (${copy.wordTranslation}). Sentence: “${copy.phrase}” — “${copy.phraseTranslation}”.`,
      sentence: (copy) => `Today’s sentence is “${copy.sentence}” — “${copy.translation}”.`,
      pronunciation: "Use Play word or Play sentence in a lesson. Choose Slow to hear the target language at a slower pace; Repeat replays the last audio.",
      directions: "Choose a course from the language selector in the header: English → German, German → English, English → Hindi, or Hindi → English.",
      quiz: "Each lesson has a quick quiz. Open today’s lesson to try it.",
      progress: "Your completed lessons are on My progress, and saved words are under Favorites.",
      help: "I can look up words and phrases in the selected course, show today’s lesson or sentence, and explain pronunciation or course switching.",
      fallback: "I can help with course vocabulary, today’s lesson or sentence, pronunciation, quizzes, progress, and course directions. Try “What does hello mean?”"
    },
    de: {
      greeting: "Hallo! Ich bin deine Offline-Sprachhilfe. Frag mich nach Kurswörtern, der heutigen Lektion, Aussprache oder Funktionen der Website.",
      lesson: (copy) => `In diesem Kurs bedeutet „${copy.word}“ „${copy.wordTranslation}“. Beispiel: „${copy.phrase}“ — „${copy.phraseTranslation}“.`,
      today: (copy) => `Das heutige Wort ist „${copy.word}“ (${copy.wordTranslation}). Satz: „${copy.phrase}“ — „${copy.phraseTranslation}“.`,
      sentence: (copy) => `Der heutige Satz lautet „${copy.sentence}“ — „${copy.translation}“.`,
      pronunciation: "Wähle in einer Lektion „Wort abspielen“ oder „Satz abspielen“. Mit „Langsam“ hörst du die Zielsprache langsamer; „Wiederholen“ spielt die letzte Audioausgabe erneut ab.",
      directions: "Wähle den Kurs über die Sprachauswahl im Kopfbereich: Englisch → Deutsch, Deutsch → Englisch, Englisch → Hindi oder Hindi → Englisch.",
      quiz: "Jede Lektion hat ein kurzes Quiz. Öffne die heutige Lektion, um es auszuprobieren.",
      progress: "Abgeschlossene Lektionen findest du unter „Mein Fortschritt“, gespeicherte Wörter unter „Favoriten“.",
      help: "Ich kann Wörter und Wendungen im ausgewählten Kurs nachschlagen, die heutige Lektion oder den Satz zeigen und bei Aussprache oder Kurswechsel helfen.",
      fallback: "Ich helfe bei Kursvokabeln, der heutigen Lektion oder dem Satz, Aussprache, Quiz, Fortschritt und Kursrichtungen. Frag zum Beispiel: „Was bedeutet hello?“"
    },
    hi: {
      greeting: "नमस्ते! मैं आपकी ऑफ़लाइन भाषा सहायक हूँ। शब्दों, आज के पाठ, उच्चारण या वेबसाइट की सुविधाओं के बारे में पूछें।",
      lesson: (copy) => `इस कोर्स में “${copy.word}” का अर्थ “${copy.wordTranslation}” है। उदाहरण: “${copy.phrase}” — “${copy.phraseTranslation}”。`,
      today: (copy) => `आज का शब्द “${copy.word}” है (${copy.wordTranslation})। वाक्य: “${copy.phrase}” — “${copy.phraseTranslation}”。`,
      sentence: (copy) => `आज का वाक्य है “${copy.sentence}” — “${copy.translation}”。`,
      pronunciation: "पाठ में “Play word” या “Play sentence” चुनें। लक्ष्य भाषा को धीरे सुनने के लिए “Slow” और पिछली ध्वनि दोबारा सुनने के लिए “Repeat” चुनें।",
      directions: "ऊपर भाषा चयन से कोर्स चुनें: English → German, German → English, English → Hindi या Hindi → English।",
      quiz: "हर पाठ में छोटा क्विज़ है। इसे आज़माने के लिए आज का पाठ खोलें।",
      progress: "पूरे किए गए पाठ “My progress” में और सहेजे गए शब्द “Favorites” में मिलेंगे।",
      help: "मैं चुने हुए कोर्स के शब्द और वाक्य खोज सकती हूँ, आज का पाठ या वाक्य दिखा सकती हूँ और उच्चारण या कोर्स बदलने में मदद कर सकती हूँ।",
      fallback: "मैं शब्दों, आज के पाठ या वाक्य, उच्चारण, क्विज़, प्रगति और कोर्स दिशा में मदद कर सकती हूँ। पूछें: “आज का शब्द क्या है?”"
    }
  }[language];
  const query = normalizeChatText(message);
  const day = Math.min(365, dayOfYear());
  const lesson = lessonForDay(day);

  if (/^(hi|hello|hey|hallo|नमस्ते|नमस्कार)$/.test(query)) return { text: replies.greeting };
  if (/(today|todays|heute|आज)/u.test(query) && /(sentence|satz|वाक्य)/u.test(query)) {
    const entry = dailySentences[day - 1];
    return entry
      ? { text: replies.sentence(dailySentenceCopy(entry)), href: `#sentence/${day}`, linkLabel: language === "de" ? "Satz öffnen" : language === "hi" ? "वाक्य खोलें" : "Open sentence" }
      : { text: replies.fallback };
  }
  if (/(today|todays|heute|आज|daily|tageswort)/u.test(query)) {
    return lesson
      ? { text: replies.today(lessonCopy(lesson)), href: `#lesson/${day}`, linkLabel: language === "de" ? "Lektion öffnen" : language === "hi" ? "पाठ खोलें" : "Open lesson" }
      : { text: replies.fallback };
  }
  if (/(pronunciation|pronounce|audio|speak|aussprache|उच्चारण|बोलने)/u.test(query)) {
    return { text: replies.pronunciation, href: `#lesson/${day}`, linkLabel: language === "de" ? "Lektion öffnen" : language === "hi" ? "पाठ खोलें" : "Open lesson" };
  }
  if (/(switch|change|course|direction|wechsel|kurs|richtung|बदल|कोर्स)/u.test(query)) return { text: replies.directions };
  if (/(quiz|test|fragen|क्विज़|प्रश्न)/u.test(query)) {
    return { text: replies.quiz, href: `#lesson/${day}`, linkLabel: language === "de" ? "Lektion öffnen" : language === "hi" ? "पाठ खोलें" : "Open lesson" };
  }
  if (/(progress|learned|favorite|fortschritt|favorit|प्रगति|पसंदीदा)/u.test(query)) {
    return { text: replies.progress, href: "#progress", linkLabel: language === "de" ? "Fortschritt ansehen" : language === "hi" ? "प्रगति देखें" : "View progress" };
  }
  if (/(help|what can you do|hilfe|मदद|सहायता)/u.test(query)) return { text: replies.help };

  const match = findChatLesson(query);
  if (match) {
    return {
      text: replies.lesson(match.copy),
      href: `#lesson/${match.lesson.day}`,
      linkLabel: language === "de" ? `Lektion ${formatDay(match.lesson.day)} öffnen` : language === "hi" ? `पाठ ${formatDay(match.lesson.day)} खोलें` : `Open day ${formatDay(match.lesson.day)}`
    };
  }
  return { text: replies.fallback };
}

function addChatMessage(text, sender, linkLabel = "", href = "") {
  const messages = document.querySelector("#chatbot-messages");
  const message = document.createElement("div");
  message.className = `chatbot-message is-${sender}`;
  message.append(document.createTextNode(text));
  if (linkLabel && href) {
    const link = document.createElement("a");
    link.className = "chatbot-message-link";
    link.href = href;
    link.textContent = linkLabel;
    message.append(document.createElement("br"), link);
  }
  messages.append(message);
  messages.scrollTop = messages.scrollHeight;
}

function setupChatbot() {
  const panel = document.querySelector("#chatbot-panel");
  const toggle = document.querySelector("#chatbot-toggle");
  const input = document.querySelector("#chatbot-input");
  const form = document.querySelector("#chatbot-form");
  const close = document.querySelector("#chatbot-close");
  const language = readStorage(STORAGE_KEYS.direction, "en-de") === "de-en" ? "de" : readStorage(STORAGE_KEYS.direction, "en-de") === "hi-en" ? "hi" : "en";
  const greeting = {
    en: "Hi! I’m your offline language helper. Ask about a course word, today’s lesson, pronunciation, or site features.",
    de: "Hallo! Ich bin deine Offline-Sprachhilfe. Frag mich nach Kurswörtern, der heutigen Lektion, Aussprache oder Funktionen der Website.",
    hi: "नमस्ते! मैं आपकी ऑफ़लाइन भाषा सहायक हूँ। शब्दों, आज के पाठ, उच्चारण या वेबसाइट की सुविधाओं के बारे में पूछें।"
  }[language];
  addChatMessage(greeting, "bot");

  const setOpen = (open) => {
    panel.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
    toggle.querySelector("span:last-child").textContent = open ? "Close chat" : "Ask Lingua";
    toggle.setAttribute("aria-label", open ? "Close language helper" : "Open language helper");
    if (open) input.focus();
    else toggle.focus();
  };
  toggle.addEventListener("click", () => setOpen(panel.hidden));
  close.addEventListener("click", () => setOpen(false));
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !panel.hidden) setOpen(false);
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const message = input.value.trim();
    if (!message) return;
    addChatMessage(message, "user");
    input.value = "";
    const reply = getChatbotReply(message);
    addChatMessage(reply.text, "bot", reply.linkLabel, reply.href);
  });
  document.querySelectorAll("[data-chat-prompt]").forEach((button) => {
    button.addEventListener("click", () => {
      input.value = button.dataset.chatPrompt;
      form.requestSubmit();
    });
  });
}

function germanPartOfSpeech(partOfSpeech) {
  const value = partOfSpeech.toLowerCase();
  if (value.includes("noun")) return "Substantiv";
  if (value.includes("verb")) return "Verb";
  if (value.includes("adjective")) return "Adjektiv";
  if (value.includes("adverb")) return "Adverb";
  if (value.includes("interjection")) return "Ausruf";
  return "Wortart";
}

function dayOfYear(date = new Date()) {
  const start = Date.UTC(date.getFullYear(), 0, 0);
  const current = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.min(365, Math.floor((current - start) / 86400000));
}

function todayDateKey(date = new Date()) {
  const local = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  return `${local.getFullYear()}-${String(local.getMonth() + 1).padStart(2, "0")}-${String(local.getDate()).padStart(2, "0")}`;
}

function formatDay(day) {
  return String(day).padStart(3, "0");
}

function showToast(message) {
  const region = document.querySelector("#toast-region");
  region.textContent = message;
  region.classList.add("is-visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => region.classList.remove("is-visible"), 2600);
}

function navigate(hash) {
  window.location.hash = hash;
}

function currentRoute() {
  const route = window.location.hash.replace(/^#\/?/, "").split("?")[0];
  const segments = route.split("/");
  return { page: segments[0] || "home", id: segments[1] || "" };
}

function setActiveNav(page) {
  document.querySelectorAll("[data-nav]").forEach((link) => {
    const active = link.dataset.nav === page
      || (page === "lesson" && link.dataset.nav === "library")
      || (page === "sentence" && link.dataset.nav === "sentences");
    link.classList.toggle("is-active", active);
    if (active) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
  const direction = currentDirection();
  document.querySelector("#favorite-count").textContent = String(getFavorites().filter((key) =>
    key.startsWith(`${direction}:`) || (direction === "en-de" && key.split(":").length === 2)
  ).length);
}

function setupDirection() {
  const select = document.querySelector("#direction-select");
  const direction = readStorage(STORAGE_KEYS.direction, "en-de");
  select.value = direction;
  select.addEventListener("change", async () => {
    const token = ++directionChangeToken;
    const previousDirection = readStorage(STORAGE_KEYS.direction, "en-de");
    try {
      await loadCourseCatalog(select.value);
      if (token !== directionChangeToken) return;
      stopCurrentAudio();
      lastAudioRequest = null;
      writeStorage(STORAGE_KEYS.direction, select.value);
      applyLessonDirection();
      render();
    } catch (error) {
      if (token !== directionChangeToken) return;
      select.value = previousDirection;
      showToast("That course couldn't load. Check your connection and try again.");
      console.error("Could not switch course.", error);
    }
  });
}

async function loadCourseCatalog(direction) {
  if (courseCatalogs[direction]) return;
  const response = await fetch(`lessons-${direction}.json`);
  if (!response.ok) throw new Error(`Course data request failed (${response.status}).`);
  const data = await response.json();
  if (!Array.isArray(data) || data.length !== 365) throw new Error(`${direction} must contain exactly 365 lessons.`);
  data.forEach((lesson, index) => {
    if (lesson.day !== index + 1) throw new Error(`${direction} is missing Day ${index + 1}.`);
  });
  courseCatalogs[direction] = data;
}

function applyLessonDirection() {
  const direction = readStorage(STORAGE_KEYS.direction, "en-de");
  const records = courseCatalogs[direction] || [];
  lessons = records.map((record) => normalizeCourseLesson(record, direction));
  document.documentElement.lang = { "en-de": "en", "de-en": "de", "en-hi": "en", "hi-en": "hi" }[direction];
}

function render() {
  if (!lessons.length) return;
  const { page, id } = currentRoute();
  setActiveNav(page);
  nav.classList.remove("is-open");
  document.querySelector(".menu-toggle").setAttribute("aria-expanded", "false");
  if (page === "lesson") return renderLesson(Number(id));
  if (page === "sentences") return renderSentenceLibrary();
  if (page === "sentence") return renderSentence(Number(id));
  if (page === "library") return renderLibrary();
  if (page === "progress") return renderProgress();
  if (page === "pronunciation") return renderPronunciation();
  if (page === "favorites") return renderFavorites();
  if (page === "about") return renderAbout();
  return renderHome();
}

function renderHome() {
  const today = dayOfYear();
  const lesson = lessonForDay(today);
  const level = levelForDay(today);
  const learned = getLearned();
  const availableCount = lessons.length;
  const direction = readStorage(STORAGE_KEYS.direction, "en-de");
  const homeCopy = {
    "en-de": ["A little English, every day", "One useful English word and one real-life sentence, clearly explained in English."],
    "de-en": ["Deutsch und Englisch, jeden Tag", "Lerne Deutsch mit englischen Übersetzungen – ein nützliches Wort und ein echter Satz nach dem anderen."],
    "en-hi": ["A little English, every day", "Learn useful English words and everyday sentences with clear English explanations and Hindi translations."],
    "hi-en": ["हर दिन थोड़ी अंग्रेज़ी", "हिंदी में समझाए गए उपयोगी अंग्रेज़ी शब्द और रोज़मर्रा के वाक्य सीखें।"]
  }[direction];
  app.innerHTML = `
    <section class="hero">
      <div class="hero-copy">
        <span class="eyebrow"><span class="status-dot"></span> ${homeCopy[0]}</span>
        <h1>Small steps.<br><span>Big confidence.</span></h1>
        <p>${homeCopy[1]}</p>
        <div class="hero-actions">
          <a class="button button-gold" href="${lesson ? `#lesson/${today}` : `#library?level=${level.id}`}">${lesson ? "Start today's lesson" : "Explore today's level"} <span aria-hidden="true">→</span></a>
          <a class="text-link" href="https://www.instagram.com/linguaversee_academy" target="_blank" rel="noopener noreferrer">Follow on Instagram ↗</a>
        </div>
        <div class="hero-proof"><span class="proof-icon">✦</span><span>One word + one sentence a day</span><span class="proof-separator">·</span><span>Beginner to expert</span></div>
      </div>
      <div class="hero-art" aria-hidden="true">
        <div class="orbit orbit-one"></div><div class="orbit orbit-two"></div>
        <div class="orbit-card orbit-card-word"><span>WORD</span><strong>${reverseDirection ? "Willkommen" : "hello"}</strong><small>${reverseDirection ? "welcome" : "/həˈloʊ/"}</small></div>
        <div class="orbit-card orbit-card-phrase"><span>PHRASE</span><strong>${reverseDirection ? "Wie geht es dir?" : "How are you?"}</strong><small>${reverseDirection ? "How are you?" : "Wie geht's dir?"}</small></div>
        <span class="spark spark-one">✦</span><span class="spark spark-two">✳</span><span class="spark spark-three">✦</span>
        <span class="art-caption">learn a little. speak a lot.</span>
      </div>
    </section>

    <form class="home-search card" id="home-search-form">
      <div class="home-search-copy"><span class="eyebrow">A WORD YOU'RE LOOKING FOR?</span><strong>Find your next lesson</strong></div>
      <label class="home-search-input"><span class="sr-only">Search lessons</span><input id="home-search-query" type="search" placeholder="Search in English or German…" autocomplete="off"></label>
      <label class="home-search-level"><span class="sr-only">Choose a level</span><select id="home-search-level"><option value="all">All levels</option>${LEVELS.map((item) => `<option value="${item.id}">${item.id} · ${item.name}</option>`).join("")}</select></label>
      <button class="button button-primary" type="submit">Search <span aria-hidden="true">→</span></button>
    </form>

    <section class="today-section section-block">
      <div class="section-heading">
        <div><span class="eyebrow">YOUR DAILY MOMENT</span><h2>Today's lesson</h2></div>
        <span class="date-pill">${new Intl.DateTimeFormat("en", { weekday: "long", month: "short", day: "numeric" }).format(new Date())}</span>
      </div>
      ${lesson ? lessonPreview(lesson, true) : `
        <div class="card lesson-unavailable">
          <div class="unavailable-icon">✦</div>
          <div><span class="lesson-day">DAY ${today} · ${level.id} ${level.name}</span><h3>Your next lesson is on its way.</h3>
          <p>Lesson ${today} hasn't been published yet. Browse the ${availableCount} ready-to-learn lessons while we prepare more.</p>
          <a class="text-link" href="#library">Explore the lesson library →</a></div>
        </div>`}
    </section>

    <section class="section-block level-section">
      <div class="section-heading"><div><span class="eyebrow">YOUR LEARNING PATH</span><h2>Find your level</h2></div><a class="text-link" href="#library">All lessons →</a></div>
      <div class="level-grid">${LEVELS.map((item) => {
        const total = lessons.filter((entry) => entry.level === item.id).length;
        const done = lessons.filter((entry) => entry.level === item.id && isLessonLearned(entry.day, learned)).length;
        return `<button class="level-card" data-level="${item.id}" type="button">
          <span class="level-code">${item.id}</span><span class="level-range">DAYS ${formatDay(item.start)}–${formatDay(item.end)}</span>
          <strong>${item.name}</strong><span>${item.description}</span>
          <span class="level-card-foot">${total ? `${done}/${total} lessons completed` : "No lessons published"} <span aria-hidden="true">↗</span></span>
        </button>`;
      }).join("")}</div>
    </section>

    <section class="section-block home-bottom">
      <div class="mini-progress"><div class="mini-progress-icon">✦</div><div><span class="eyebrow">YOUR MOMENTUM</span><h3>${currentLearnedEntries(learned).length ? `${currentLearnedEntries(learned).length} lesson${currentLearnedEntries(learned).length === 1 ? "" : "s"} learned so far` : "Your language journey starts here."}</h3><p>Every little practice adds up. Pick up where you left off.</p></div><a class="button button-outline" href="#progress">See my progress</a></div>
    </section>`;

  app.querySelectorAll("[data-level]").forEach((button) => {
    button.addEventListener("click", () => navigate(`library?level=${button.dataset.level}`));
  });
  document.querySelector("#home-search-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const query = document.querySelector("#home-search-query").value.trim();
    const selectedLevel = document.querySelector("#home-search-level").value;
    const params = new URLSearchParams();
    if (selectedLevel !== "all") params.set("level", selectedLevel);
    if (query) params.set("q", query);
    const queryString = params.toString();
    navigate(`library${queryString ? `?${queryString}` : ""}`);
  });
}

function lessonPreview(lesson, featured = false) {
  const copy = lessonCopy(lesson);
  const learned = isLessonLearned(lesson.day);
  return `<article class="card lesson-preview ${featured ? "lesson-preview-featured" : ""}">
    <div class="lesson-preview-top"><span class="lesson-day">DAY ${formatDay(lesson.day)} · ${lesson.level} ${levelForDay(lesson.day).name}</span>${learned ? '<span class="learned-badge">✓ Learned</span>' : '<span class="new-badge">READY WHEN YOU ARE</span>'}</div>
    <div class="preview-content">
      <div class="preview-word"><div class="item-label">WORD OF THE DAY</div><h3 lang="${copy.language}">${escapeHtml(copy.word)}</h3><p class="pronunciation-line">${copy.language === "en-US" ? `${lesson.ipa ? `${escapeHtml(lesson.ipa)} · ` : ""}<span>${escapeHtml(lesson.partOfSpeech)}${lesson.ipa ? "" : " · listen for pronunciation"}</span>` : `<span>${escapeHtml(germanPartOfSpeech(lesson.partOfSpeech))} · ${copy.language === "hi-IN" ? "हिन्दी" : "Deutsch"}</span>`}</p><p class="translation" lang="${copy.translationLanguage}">${escapeHtml(copy.wordTranslation)}</p></div>
      <div class="preview-divider"></div>
      <div class="preview-phrase"><div class="item-label">SENTENCE OF THE DAY</div><h3 lang="${copy.language}">“${escapeHtml(copy.phrase)}”</h3><p class="translation" lang="${copy.translationLanguage}">${escapeHtml(copy.phraseTranslation)}</p><p class="phrase-usage">${escapeHtml(copy.usage)}</p></div>
    </div>
    <div class="preview-bottom"><span>⏱ 5 min · ${getLessonQuiz(lesson).length} quick questions</span><a class="button button-primary" href="#lesson/${lesson.day}">Open lesson <span aria-hidden="true">→</span></a></div>
  </article>`;
}

function renderLesson(day) {
  const lesson = lessonForDay(day);
  const level = levelForDay(day);
  if (!lesson) {
    app.innerHTML = `<div class="empty-state page-empty"><span class="empty-icon">✦</span><span class="eyebrow">${day >= 1 && day <= 365 ? `DAY ${formatDay(day)} · ${level ? `${level.id} ${level.name}` : "ENGLISH"}` : "LESSON NOT FOUND"}</span><h1>This lesson isn't available.</h1><p>Choose one of the ${lessons.length} lessons in the library, covering days 1–365.</p><a class="button button-primary" href="#library">Browse the lesson library</a></div>`;
    return;
  }
  const learned = isLessonLearned(lesson.day);
  const copy = lessonCopy(lesson);
  const isHindi = copy.language === "hi-IN";
  const isGerman = copy.language === "de-DE";
  const typeLabel = lesson.type === "revision" ? "REVISION DAY" : lesson.type === "test" ? "REVIEW TEST" : "DAILY LESSON";
  const previous = lessonForDay(day - 1);
  const next = lessonForDay(day + 1);
  app.innerHTML = `
    <div class="lesson-page">
      <a class="back-link" href="#library">← Lesson library</a>
      <div class="lesson-title-row"><div><span class="eyebrow">${typeLabel}</span><h1>Day ${formatDay(day)} <span class="title-divider">/</span> <span class="level-title">${lesson.level} · ${level.name}</span></h1></div><span class="date-pill">1 WORD · 1 SENTENCE</span></div>
      <article class="card lesson-detail-card">
        <div class="detail-grid">
          <section class="detail-word">
            <div class="item-label">WORD OF THE DAY</div><div class="word-title-row"><h2 lang="${copy.language}">${escapeHtml(copy.word)}</h2></div>
            <div class="audio-button-row"><button class="button button-outline button-small" type="button" data-audio="word">▶ Play word</button><button class="button button-soft button-small" type="button" data-audio="word-slow">Slow</button></div>
            ${lessonAudioMarkup(lesson, "word")}
            <p class="ipa-line">${escapeHtml(copy.ipa)} <span>${escapeHtml(copy.phonetic)}</span></p>
            <p class="part-line">${escapeHtml(lesson.partOfSpeech)}</p>
            <p class="translation" lang="${copy.translationLanguage}">${escapeHtml(copy.wordTranslation)}</p>
            <div class="definition"><span class="item-label">${copy.explanationLanguage === "de" ? "ERKLÄRUNG AUF DEUTSCH" : copy.explanationLanguage === "hi" ? "हिंदी में अर्थ" : "IN SIMPLE ENGLISH"}</span><p>${escapeHtml(copy.definition)}</p></div>
            <p class="word-details"><strong>Synonym:</strong> ${escapeHtml(lesson.synonym)} <span aria-hidden="true">·</span> <strong>Antonym:</strong> ${escapeHtml(lesson.antonym)}</p>
            <button class="favorite-button" type="button" data-favorite="${favoriteStorageKey("word", day)}">${favoriteButtonLabel("word", day)}</button>
          </section>
          <section class="detail-phrase">
            <div class="item-label">SENTENCE OF THE DAY</div><div class="word-title-row"><h2 lang="${copy.language}">“${escapeHtml(copy.phrase)}”</h2></div>
            <div class="audio-button-row"><button class="button button-outline button-small" type="button" data-audio="sentence">▶ Play sentence</button><button class="button button-soft button-small" type="button" data-audio="sentence-slow">Slow</button></div>
            ${lessonAudioMarkup(lesson, "sentence")}
            <p class="translation phrase-translation" lang="${copy.translationLanguage}">${escapeHtml(copy.phraseTranslation)}</p>
            <div class="phrase-meta"><span class="tone-chip">${escapeHtml(lesson.tone || "neutral")}</span><p>${escapeHtml(copy.usage)}</p></div>
            <div class="sentence-pronunciation"><p><strong>IPA</strong> ${escapeHtml(copy.sentenceIpa)}</p><p><strong>Phonetic</strong> ${escapeHtml(copy.sentencePhonetic)}</p></div>
            <button class="favorite-button" type="button" data-favorite="${favoriteStorageKey("phrase", day)}">${favoriteButtonLabel("phrase", day)}</button>
          </section>
        </div>
        <div class="audio-controls">
          <label>Speaking speed <select class="speed-select" aria-label="Speaking speed"><option value="0.7">Slow</option><option value="0.85">Careful</option><option value="1">Natural</option><option value="1.15">Quick</option></select></label>
          <label>Voice <select class="voice-select" aria-label="Speech voice"></select></label>
          <button class="button button-small button-soft" type="button" data-audio="repeat">↻ Repeat</button>
        </div>
      </article>
      <section class="card tip-card"><div class="tip-icon">◖</div><div><span class="item-label">${isHindi ? "हिन्दी उच्चारण" : isGerman ? "DEUTSCHE AUSSPRACHE" : "PRONUNCIATION TIP"}</span><p lang="${isHindi ? "hi-IN" : isGerman ? "de-DE" : "en-US"}">${escapeHtml(copy.pronunciationTip)}</p></div></section>
      <section class="section-block examples-section">
        <div class="section-heading"><div><span class="eyebrow">SAY IT IN CONTEXT</span><h2>Examples</h2></div><button class="button button-outline button-small" type="button" data-audio="examples">▶ Play all</button></div>
        <div class="example-list">${copy.examples.map((example, index) => `<article class="example-row"><span class="example-number">0${index + 1}</span><div class="example-copy"><p lang="${copy.language}">${escapeHtml(example.sentence)}</p><span lang="${copy.translationLanguage}">${escapeHtml(example.translation)}</span></div><button class="round-audio round-audio-small" type="button" data-audio="example-${index + 1}" aria-label="Play example ${index + 1}">▶</button></article>`).join("")}</div>
      </section>
      <section class="section-block">
        <div class="section-heading"><div><span class="eyebrow">SAY IT ANOTHER WAY</span><h2>Sentence alternatives</h2></div></div>
        <div class="example-list">${lesson.courseAlternatives.map((item) => `<article class="example-row"><div class="example-copy"><p lang="${copy.language}">${escapeHtml(item.text)}</p><span lang="${copy.translationLanguage}">${escapeHtml(item.translation)}</span></div></article>`).join("")}</div>
      </section>
      <section class="section-block">
        <div class="section-heading"><div><span class="eyebrow">TRY IT IN A CONVERSATION</span><h2>Mini dialogue</h2></div></div>
        <div class="example-list">${lesson.courseDialogue.map((item) => `<article class="example-row"><div class="example-copy"><p lang="${copy.language}">${escapeHtml(item.text)}</p><span lang="${copy.translationLanguage}">${escapeHtml(item.translation)}</span></div></article>`).join("")}</div>
      </section>
      <section class="card tip-card mistake-card"><div class="tip-icon">!</div><div><span class="item-label">COMMON MISTAKE</span><p lang="${copy.explanationLanguage === "hi" ? "hi-IN" : copy.explanationLanguage === "de" ? "de-DE" : "en-US"}"><strong>${escapeHtml(lesson.courseCommonMistake.wrong)}</strong></p><p lang="${copy.explanationLanguage === "hi" ? "hi-IN" : copy.explanationLanguage === "de" ? "de-DE" : "en-US"}">${escapeHtml(lesson.courseCommonMistake.correct)} ${escapeHtml(lesson.courseCommonMistake.note)}</p></div></section>
      <section class="section-block quiz-section">
        <div class="section-heading"><div><span class="eyebrow">QUICK CHECK</span><h2>Mini quiz</h2></div><span class="quiz-score" aria-live="polite">0 / ${getAllLessonQuestions(lesson).length} correct</span></div>
        <div class="quiz-list">${getLessonQuiz(lesson).map((question, index) => `<fieldset class="quiz-question" data-question="${index}"><legend><span class="quiz-number">${index + 1}</span>${escapeHtml(question.question)}</legend><div class="quiz-options">${question.options.map((option, optionIndex) => `<button type="button" class="quiz-option" data-answer="${optionIndex}">${escapeHtml(option)}</button>`).join("")}</div><p class="quiz-feedback" aria-live="polite"></p></fieldset>`).join("")}</div>
      </section>
      ${lesson.review?.length ? `<section class="section-block"><div class="section-heading"><div><span class="eyebrow">RECAP · PREVIOUS SIX DAYS</span><h2>Revision day</h2></div></div><div class="example-list">${lesson.review.map((item) => `<article class="example-row"><span class="example-number">${formatDay(item.day)}</span><div class="example-copy"><p lang="${copy.language}">${escapeHtml(item.word)} <span aria-hidden="true">—</span> <span lang="${copy.translationLanguage}">${escapeHtml(item.translation)}</span></p><span lang="${copy.language}">${escapeHtml(item.sentence)} <span aria-hidden="true">·</span> <span lang="${copy.translationLanguage}">${escapeHtml(item.sentenceTranslation)}</span></span></div></article>`).join("")}</div>${renderExtraQuiz(lesson.revisionQuiz, "5-question revision quiz", 3)}</section>` : ""}
      ${lesson.reviewTest?.length ? `<section class="section-block">${renderExtraQuiz(lesson.reviewTest, "10-question review test", getLessonQuiz(lesson).length + (lesson.revisionQuiz?.length || 0))}</section>` : ""}
      <details class="audio-settings card"><summary>Audio &amp; pronunciation settings</summary><p>Groq audio is optional and used only when you provide your own key. It is stored only in this browser.</p><form id="audio-settings-form"><label>My Groq API key <input id="groq-key" type="password" autocomplete="off" placeholder="Paste your own key (optional)"></label><label>Speech-check Worker URL <input id="worker-url" type="url" autocomplete="url" placeholder="https://your-worker.example.workers.dev"></label><button class="button button-outline button-small" type="submit">Save settings</button></form><button class="button button-soft button-small" type="button" id="speak-check">Speak it</button><p id="speak-result" role="status"></p></details>
      <div class="lesson-navigation">
        ${previous ? `<a class="button button-outline" href="#lesson/${previous.day}">← Previous day <span>Day ${formatDay(previous.day)}</span></a>` : `<span></span>`}
        <button class="button ${learned ? "button-learned" : "button-gold"} mark-learned" type="button">${learned ? "✓ Learned" : "✓ Mark as learned"}</button>
        ${next ? `<a class="button button-primary" href="#lesson/${next.day}">Next day <span>Day ${formatDay(next.day)} →</span></a>` : `<a class="button button-outline" href="#library">All 365 lessons <span>Library →</span></a>`}
      </div>
    </div>`;
  setupLessonInteractions(lesson);
  setupAudioSettings(copy);
}

function renderExtraQuiz(questions = [], title, startIndex) {
  if (!questions.length) return "";
  return `<div class="section-heading"><div><span class="eyebrow">REVIEW</span><h3>${escapeHtml(title)}</h3></div></div><div class="quiz-list">${questions.map((question, index) => {
    const number = startIndex + index;
    return `<fieldset class="quiz-question" data-question="${number}"><legend><span class="quiz-number">${index + 1}</span>${escapeHtml(question.question)}</legend><div class="quiz-options">${question.options.map((option, optionIndex) => `<button type="button" class="quiz-option" data-answer="${optionIndex}">${escapeHtml(option)}</button>`).join("")}</div><p class="quiz-feedback" aria-live="polite"></p></fieldset>`;
  }).join("")}</div>`;
}

function getAllLessonQuestions(lesson) {
  return [...getLessonQuiz(lesson), ...(lesson.revisionQuiz || []), ...(lesson.reviewTest || [])];
}

function getLessonQuiz(lesson) {
  return lesson.quiz;
}

function favoriteButtonLabel(type, day) {
  const isSaved = isFavorite(type, day);
  return `${isSaved ? "♥ Saved" : "♡ Save"} ${type}`;
}

function toggleFavorite(key) {
  const favorites = getFavorites();
  const parts = key.split(":");
  const direction = parts.length === 3 ? parts[0] : currentDirection();
  const type = parts.length === 3 ? parts[1] : parts[0];
  const day = parts.length === 3 ? parts[2] : parts[1];
  const currentKey = favoriteStorageKey(type, day, direction);
  const legacyKey = `${type}:${day}`;
  const alreadySaved = favorites.includes(currentKey)
    || (direction === "en-de" && favorites.includes(legacyKey));
  const nextFavorites = alreadySaved
    ? favorites.filter((item) => item !== currentKey && !(direction === "en-de" && item === legacyKey))
    : [...favorites, currentKey];
  writeStorage(STORAGE_KEYS.favorites, nextFavorites);
  [currentKey, legacyKey].forEach((favoriteKey) => {
    document.querySelectorAll(`[data-favorite="${favoriteKey}"]`).forEach((button) => {
      button.innerHTML = favoriteButtonLabel(type, day);
    });
  });
  document.querySelector("#favorite-count").textContent = String(nextFavorites.filter((item) =>
    item.startsWith(`${direction}:`) || (direction === "en-de" && item.split(":").length === 2)
  ).length);
  showToast(alreadySaved ? "Removed from your favorites." : "Saved to your favorites.");
}

function setupLessonInteractions(lesson) {
  const speed = document.querySelector(".speed-select");
  const savedSpeed = readStorage(STORAGE_KEYS.speed, 1);
  speed.value = String(savedSpeed);
  speed.addEventListener("change", () => writeStorage(STORAGE_KEYS.speed, Number(speed.value)));
  setupVoiceSelect();
  document.querySelectorAll("[data-audio]").forEach((button) => {
    button.addEventListener("click", () => playLessonAudio(lesson, button.dataset.audio));
  });
  document.querySelectorAll("[data-favorite]").forEach((button) => {
    button.addEventListener("click", () => toggleFavorite(button.dataset.favorite));
  });
  document.querySelector(".mark-learned").addEventListener("click", () => markLearned(lesson.day));
  const quiz = getAllLessonQuestions(lesson);
  const answered = new Set();
  let score = 0;
  document.querySelectorAll(".quiz-question").forEach((questionEl) => {
    questionEl.querySelectorAll(".quiz-option").forEach((button) => {
      button.addEventListener("click", () => {
        const questionIndex = Number(questionEl.dataset.question);
        if (answered.has(questionIndex)) return;
        answered.add(questionIndex);
        const question = quiz[questionIndex];
        const selected = Number(button.dataset.answer);
        const correct = selected === question.answerIndex;
        if (correct) score += 1;
        questionEl.querySelectorAll(".quiz-option").forEach((option) => {
          option.disabled = true;
          if (Number(option.dataset.answer) === question.answerIndex) option.classList.add("is-correct");
          else if (option === button && !correct) option.classList.add("is-wrong");
        });
        const feedback = questionEl.querySelector(".quiz-feedback");
        feedback.textContent = `${correct ? "Correct!" : "Not quite."} ${question.explanation}`;
        feedback.className = `quiz-feedback ${correct ? "feedback-correct" : "feedback-wrong"}`;
        document.querySelector(".quiz-score").textContent = `${score} / ${quiz.length} correct`;
      });
    });
  });
}

function markLearned(day) {
  const learned = getLearned();
  const key = learnedStorageKey(day);
  const legacyKey = String(day);
  if (learned[key] || (currentDirection() === "en-de" && learned[legacyKey])) {
    delete learned[key];
    if (currentDirection() === "en-de") delete learned[legacyKey];
    showToast("Lesson removed from your completed list.");
  } else {
    learned[key] = todayDateKey();
    showToast("Lovely work — lesson marked as learned!");
  }
  writeStorage(STORAGE_KEYS.learned, learned);
  renderLesson(day);
}

function setupVoiceSelect() {
  const select = document.querySelector(".voice-select");
  if (!select) return;
  const preferred = readStorage(STORAGE_KEYS.voice, "auto");
  const localeOptions = [
    ["auto", "Automatic · match each language"],
    ["en-US", "English — US"],
    ["en-GB", "English — UK"],
    ["de-DE", "Deutsch"],
    ["hi-IN", "हिन्दी"],
  ];
  select.innerHTML = `${localeOptions.map(([value, label]) => `<option value="${value}">${label}</option>`).join("")}${availableVoices.map((voice) => `<option value="${escapeHtml(voice.name)}">${escapeHtml(voice.name)} (${escapeHtml(voice.lang)})</option>`).join("")}`;
  select.value = [...select.options].some((option) => option.value === preferred) ? preferred : "auto";
  select.addEventListener("change", () => writeStorage(STORAGE_KEYS.voice, select.value));
}

function compareSpeech(expected, actual) {
  const normalize = (value) => [...value.toLocaleLowerCase().normalize("NFC")
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, "").replace(/\s+/g, " ").trim()];
  const left = normalize(expected);
  const right = normalize(actual);
  if (!left.length) return 0;
  const row = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let i = 1; i <= left.length; i += 1) {
    let previous = row[0];
    row[0] = i;
    for (let j = 1; j <= right.length; j += 1) {
      const current = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, previous + (left[i - 1] === right[j - 1] ? 0 : 1));
      previous = current;
    }
  }
  return Math.max(0, Math.round((1 - row[right.length] / Math.max(left.length, right.length, 1)) * 100));
}

function setupAudioSettings(copy) {
  const keyInput = document.querySelector("#groq-key");
  const workerInput = document.querySelector("#worker-url");
  keyInput.value = readStorage(STORAGE_KEYS.groqKey, "");
  workerInput.value = readStorage(STORAGE_KEYS.workerUrl, "");
  document.querySelector("#audio-settings-form").addEventListener("submit", (event) => {
    event.preventDefault();
    writeStorage(STORAGE_KEYS.groqKey, keyInput.value.trim());
    writeStorage(STORAGE_KEYS.workerUrl, workerInput.value.trim());
    showToast("Audio settings saved in this browser.");
  });
  document.querySelector("#speak-check").addEventListener("click", async (event) => {
    const workerUrl = workerInput.value.trim();
    const result = document.querySelector("#speak-result");
    if (!workerUrl) {
      result.textContent = "Add your deployed Worker URL above before recording.";
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      result.textContent = "This browser does not support microphone recording.";
      return;
    }
    const button = event.currentTarget;
    button.disabled = true;
    button.textContent = "Listening…";
    result.textContent = "Say the word clearly after the recording starts.";
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      const chunks = [];
      recorder.addEventListener("dataavailable", (recordEvent) => {
        if (recordEvent.data.size) chunks.push(recordEvent.data);
      });
      recorder.addEventListener("stop", async () => {
        stream.getTracks().forEach((track) => track.stop());
        button.disabled = false;
        button.textContent = "Speak it";
        try {
          const audioBlob = new Blob(chunks, { type: recorder.mimeType || "audio/webm" });
          const form = new FormData();
          form.append("audio", audioBlob, "pronunciation.webm");
          form.append("language", copy.language.slice(0, 2));
          result.textContent = "Checking your pronunciation…";
          const response = await fetch(workerUrl, { method: "POST", body: form });
          if (!response.ok) throw new Error(`Speech check failed (${response.status}).`);
          const data = await response.json();
          if (typeof data.text !== "string" || !data.text.trim()) throw new Error("The speech service returned no transcript.");
          const score = compareSpeech(copy.word, data.text);
          result.textContent = `Heard “${data.text}” · ${score}% match. ${score >= 85 ? "Great clarity—keep practising!" : "Try speaking a little more slowly and clearly."}`;
        } catch (error) {
          console.error("Speech check failed.", error);
          result.textContent = error.message || "Speech check failed. Check the Worker URL and try again.";
        }
      }, { once: true });
      recorder.addEventListener("error", () => {
        stream.getTracks().forEach((track) => track.stop());
        button.disabled = false;
        button.textContent = "Speak it";
        result.textContent = "Recording failed. Check microphone permissions and try again.";
      }, { once: true });
      recorder.start();
      window.setTimeout(() => {
        if (recorder.state === "recording") recorder.stop();
      }, 4500);
    } catch (error) {
      stream?.getTracks().forEach((track) => track.stop());
      button.disabled = false;
      button.textContent = "Speak it";
      result.textContent = error.message || "Microphone access was not available.";
    }
  });
}

function playLessonAudio(lesson, action) {
  if (action === "repeat") {
    if (lastAudioRequest?.track) {
      playAudioScript(lastAudioRequest.track, lastAudioRequest.kind, lastAudioRequest.slow);
      return;
    }
    action = lastAudioRequest || "word";
  }
  if (["word", "sentence", "word-slow", "sentence-slow"].includes(action)) {
    const slow = action.endsWith("-slow");
    const kind = slow ? action.slice(0, -5) : action;
    const direction = readStorage(STORAGE_KEYS.direction, "en-de");
    const track = getAudioTrack(lesson, kind, direction);
    if (!track) {
      showToast("The audio script for this course isn't available.");
      return;
    }
    lastAudioRequest = { track, kind, slow };
    playAudioScript(track, kind, slow);
    return;
  }
  lastAudioRequest = action;
  const speed = Number(document.querySelector(".speed-select")?.value || readStorage(STORAGE_KEYS.speed, 1));
  const copy = lessonCopy(lesson);
  let text = "";
  let recordingName = "";
  if (action === "word") {
    text = copy.word;
    recordingName = `day-${formatDay(lesson.day)}-word${copy.language === "de-DE" ? "-de" : copy.language === "hi-IN" ? "-hi" : ""}.mp3`;
  } else if (action === "phrase") {
    text = copy.phrase;
    recordingName = `day-${formatDay(lesson.day)}-phrase${copy.language === "de-DE" ? "-de" : copy.language === "hi-IN" ? "-hi" : ""}.mp3`;
  } else if (action === "examples") {
    playExampleSequence(lesson, speed, 0, copy);
    return;
  } else if (action.startsWith("example-")) {
    const index = Number(action.split("-")[1]) - 1;
    const example = lesson.examples[index];
    if (!example) return;
    text = copy.examples[index].sentence;
    recordingName = `day-${formatDay(lesson.day)}-example-${index + 1}${copy.language === "de-DE" ? "-de" : copy.language === "hi-IN" ? "-hi" : ""}.mp3`;
  }
  playText(text, recordingName, speed, undefined, copy.language);
}

function setAudioScriptHighlight(kind, activeIndex = null) {
  const script = document.querySelector(`[data-audio-script="${kind}"]`);
  if (!script) return;
  script.classList.toggle("is-playing", activeIndex !== null);
  script.querySelectorAll(".audio-script-segment").forEach((segment, index) => {
    segment.classList.toggle("is-active", index === activeIndex);
  });
}

function voiceForLanguage(language) {
  const prefix = language.slice(0, 2).toLowerCase();
  const selected = document.querySelector(".voice-select")?.value;
  return availableVoices.find((voice) => (voice.name === selected || voice.lang.toLowerCase() === selected.toLowerCase()) && voice.lang.toLowerCase().startsWith(prefix))
    || availableVoices.find((voice) => voice.lang.toLowerCase().startsWith(prefix));
}

function splitAudioText(text, maxLength = 200) {
  const chunks = [];
  let remainder = text.trim();
  while (remainder.length > maxLength) {
    let splitAt = remainder.lastIndexOf(" ", maxLength);
    if (splitAt < 1) splitAt = maxLength;
    chunks.push(remainder.slice(0, splitAt).trim());
    remainder = remainder.slice(splitAt).trim();
  }
  if (remainder) chunks.push(remainder);
  return chunks;
}

async function getGroqAudio(text) {
  const apiKey = readStorage(STORAGE_KEYS.groqKey, "").trim();
  if (!apiKey) throw new Error("Add your own Groq API key in audio settings to enable this voice.");
  let cache;
  let cacheKey;
  try {
    if ("caches" in window && window.crypto?.subtle) {
      cache = await caches.open("linguaversee-groq-audio-v1");
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
      const hash = [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
      cacheKey = new Request(`${location.origin}/__linguaversee-audio/${hash}`);
      const cached = await cache.match(cacheKey);
      if (cached) return cached.blob();
    }
  } catch (error) {
    console.warn("Could not read the optional audio cache.", error);
  }
  const response = await fetch("https://api.groq.com/openai/v1/audio/speech", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: "canopylabs/orpheus-v1-english",
      voice: "autumn",
      input: text,
      response_format: "wav"
    })
  });
  if (!response.ok) throw new Error(`Groq audio request failed (${response.status}).`);
  const blob = await response.blob();
  if (cache && cacheKey) {
    try {
      await cache.put(cacheKey, new Response(blob, { headers: { "Content-Type": blob.type || "audio/wav" } }));
    } catch (error) {
      console.warn("Could not cache optional Groq audio.", error);
    }
  }
  return blob;
}

function playSegmentWithFallback(segment, speed, sequence, onEnd) {
  const files = segment.files || (segment.file ? [segment.file] : []);
  const playFile = (index) => {
    if (sequence !== playbackSequence) return;
    if (index >= files.length) return useRemoteOrBrowserVoice();
    const audio = new Audio(files[index]);
    currentAudio = audio;
    audio.playbackRate = speed;
    audio.onended = () => {
      if (sequence !== playbackSequence) return;
      currentAudio = null;
      onEnd();
    };
    const fallback = () => {
      if (sequence !== playbackSequence) return;
      currentAudio = null;
      playFile(index + 1);
    };
    audio.onerror = fallback;
    audio.play().catch(fallback);
  };
  const useRemoteOrBrowserVoice = async () => {
    if (sequence !== playbackSequence) return;
    if (segment.lang.toLowerCase().startsWith("en") && readStorage(STORAGE_KEYS.groqKey, "")) {
      try {
        const chunks = splitAudioText(segment.text);
        for (const chunk of chunks) {
          if (sequence !== playbackSequence) return;
          const blob = await getGroqAudio(chunk);
          await new Promise((resolve, reject) => {
            const url = URL.createObjectURL(blob);
            const audio = new Audio(url);
            currentAudio = audio;
            audio.playbackRate = speed;
            const cleanup = () => {
              URL.revokeObjectURL(url);
              if (currentAudio === audio) currentAudio = null;
            };
            audio.onended = () => { cleanup(); resolve(); };
            audio.onerror = () => { cleanup(); reject(new Error("Groq audio playback failed.")); };
            audio.play().catch((error) => { cleanup(); reject(error); });
          });
        }
        if (sequence === playbackSequence) onEnd();
        return;
      } catch (error) {
        console.warn("Optional Groq speech was unavailable; using browser speech.", error);
        showToast("Groq audio is unavailable; trying your browser voice.");
      }
    }
    if (!("speechSynthesis" in window)) {
      showToast("Speech isn't available in this browser. Add a recording to enable audio.");
      return;
    }
    const utterance = new SpeechSynthesisUtterance(segment.text);
    const voice = voiceForLanguage(segment.lang);
    utterance.voice = voice || null;
    utterance.lang = voice?.lang || segment.lang;
    utterance.rate = speed;
    utterance.onend = () => {
      if (sequence === playbackSequence) onEnd();
    };
    utterance.onerror = () => {
      if (sequence === playbackSequence) showToast("Speech playback failed. Try another voice or recording.");
    };
    window.speechSynthesis.speak(utterance);
  };
  playFile(0);
}

function playAudioScript(track, kind, slow = false) {
  stopCurrentAudio();
  const sequence = playbackSequence;
  const audio = new Audio(slow ? track.fileSlow : track.file);
  currentAudio = audio;
  audio.playbackRate = slow ? 1 : Number(document.querySelector(".speed-select")?.value || readStorage(STORAGE_KEYS.speed, 1));
  let fellBack = false;
  const fallback = () => {
    if (fellBack || sequence !== playbackSequence) return;
    fellBack = true;
    currentAudio = null;
    const targetIndex = track.segments.length - 1;
    const segments = slow
      ? [{ ...track.segments[targetIndex], displayIndex: targetIndex }, { ...track.segments[targetIndex], displayIndex: targetIndex }]
      : track.segments.map((segment, index) => ({ ...segment, displayIndex: index }));
    const speed = slow ? 0.7 : Number(document.querySelector(".speed-select")?.value || readStorage(STORAGE_KEYS.speed, 1));
    const speakSegment = (index) => {
      if (sequence !== playbackSequence) return;
      if (index >= segments.length) {
        setAudioScriptHighlight(kind);
        return;
      }
      const segment = segments[index];
      setAudioScriptHighlight(kind, segment.displayIndex);
      playSegmentWithFallback(segment, speed, sequence, () => {
        if (index + 1 < segments.length) {
          speechPauseTimer = window.setTimeout(() => speakSegment(index + 1), 400);
        } else {
          setAudioScriptHighlight(kind);
        }
      });
    };
    speakSegment(0);
  };
  audio.onplay = () => setAudioScriptHighlight(kind, track.segments.length - 1);
  audio.onended = () => {
    if (sequence !== playbackSequence) return;
    currentAudio = null;
    setAudioScriptHighlight(kind);
  };
  audio.onerror = fallback;
  audio.play().catch(fallback);
}

function playExampleSequence(lesson, speed, index, copy = lessonCopy(lesson)) {
  if (index >= copy.examples.length) return;
  const example = copy.examples[index];
  const name = `day-${formatDay(lesson.day)}-example-${index + 1}${copy.language === "de-DE" ? "-de" : copy.language === "hi-IN" ? "-hi" : ""}.mp3`;
  playText(example.sentence, name, speed, () => playExampleSequence(lesson, speed, index + 1, copy), copy.language);
}

function playText(text, recordingName, speed, onEnd, language = (readStorage(STORAGE_KEYS.direction, "en-de") === "de-en" ? "de-DE" : readStorage(STORAGE_KEYS.direction, "en-de") === "hi-en" ? "hi-IN" : "en-US")) {
  stopCurrentAudio();
  const audio = new Audio(`audio/${recordingName}`);
  currentAudio = audio;
  audio.playbackRate = speed;
  let fellBack = false;
  const fallback = () => {
    if (fellBack) return;
    fellBack = true;
    if ("speechSynthesis" in window) {
      const utterance = new SpeechSynthesisUtterance(language === "de-DE" ? text.replace(/\s*\/\s*/g, " oder ") : text);
      const selectedVoice = document.querySelector(".voice-select")?.value;
      const savedVoice = readStorage(STORAGE_KEYS.voice, language);
      const candidate = selectedVoice || savedVoice;
      const voice = availableVoices.find((item) => item.name === candidate && item.lang.toLowerCase().startsWith(language.slice(0, 2)))
        || (candidate.toLowerCase().startsWith(language.slice(0, 2)) && availableVoices.find((item) => item.lang.toLowerCase() === candidate.toLowerCase()))
        || availableVoices.find((item) => item.lang.toLowerCase().startsWith(language.slice(0, 2)));
      if (voice) utterance.voice = voice;
      utterance.lang = voice?.lang || language;
      utterance.rate = speed;
      utterance.onend = () => { if (onEnd) onEnd(); };
      utterance.onerror = () => showToast("Speech playback failed. Try another voice or audio recording.");
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(utterance);
    } else {
      showToast("Speech isn't available in this browser. Add an MP3 recording to enable audio.");
    }
  };
  audio.onended = () => { currentAudio = null; if (onEnd) onEnd(); };
  audio.onerror = fallback;
  audio.play().catch(fallback);
}

function stopCurrentAudio() {
  playbackSequence += 1;
  window.clearTimeout(speechPauseTimer);
  speechPauseTimer = null;
  if (currentAudio) {
    currentAudio.pause();
    currentAudio = null;
  }
  document.querySelectorAll(".audio-script").forEach((script) => {
    script.classList.remove("is-playing");
    script.querySelectorAll(".audio-script-segment").forEach((segment) => segment.classList.remove("is-active"));
  });
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();
}

function markLearnedDateMap() {
  return currentLearnedEntries();
}

function calculateStreak() {
  const dates = new Set(markLearnedDateMap().map(([, date]) => date));
  const cursor = new Date();
  const today = todayDateKey(cursor);
  if (!dates.has(today)) cursor.setDate(cursor.getDate() - 1);
  let streak = 0;
  while (dates.has(todayDateKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

function renderLibrary() {
  const params = new URLSearchParams(window.location.hash.split("?")[1] || "");
  const level = params.get("level") || "all";
  app.innerHTML = `
    <section class="page-heading"><span class="eyebrow">YOUR PERSONAL STUDY SHELF</span><h1>The lesson library<span class="heading-dot">.</span></h1><p>Explore all ${lessons.length} daily lessons. Filter by level, search a topic, and keep track as you go.</p></section>
    <section class="library-tools card">
      <label class="search-field"><span aria-hidden="true">⌕</span><span class="sr-only">Search lessons</span><input id="lesson-search" type="search" placeholder="Search words, phrases or meaning…" autocomplete="off"></label>
      <label class="filter-label">Level <select id="level-filter">${'<option value="all">All levels</option>' + LEVELS.map((item) => `<option value="${item.id}" ${level === item.id ? "selected" : ""}>${item.id} · ${item.name}</option>`).join("")}</select></label>
      <label class="filter-label">Show <select id="learned-filter"><option value="all">All lessons</option><option value="unlearned">Not learned</option><option value="learned">Learned</option></select></label>
    </section>
    <div class="library-results"><span id="results-count"></span><span>365 lessons · Days 001–365</span></div>
    <section class="library-grid" id="library-grid" aria-live="polite"></section>
    <div class="library-endnote"><span>✦</span><p>Your complete 365-day learning path is here. Keep going one small lesson at a time.</p><a href="https://www.instagram.com/linguaversee_academy" target="_blank" rel="noopener noreferrer">Follow along on Instagram ↗</a></div>`;
  const search = document.querySelector("#lesson-search");
  const levelSelect = document.querySelector("#level-filter");
  const learnedSelect = document.querySelector("#learned-filter");
  search.value = params.get("q") || "";
  const renderResults = () => {
    const query = search.value.trim().toLowerCase();
    const selectedLevel = levelSelect.value;
    const learnedFilter = learnedSelect.value;
    const learned = getLearned();
    const results = lessons.filter((lesson) => {
      const searchable = [lesson.word, lesson.germanMeaning, lesson.hindiMeaning, lesson.phrase, lesson.phraseGerman, lesson.phraseHindi, lesson.englishDefinition].join(" ").toLowerCase();
      return (!query || searchable.includes(query))
        && (selectedLevel === "all" || lesson.level === selectedLevel)
        && (learnedFilter === "all" || (learnedFilter === "learned" ? isLessonLearned(lesson.day, learned) : !isLessonLearned(lesson.day, learned)));
    });
    document.querySelector("#results-count").textContent = `${results.length} lesson${results.length === 1 ? "" : "s"}`;
    document.querySelector("#library-grid").innerHTML = results.length ? results.map((lesson) => {
      const done = isLessonLearned(lesson.day, learned);
      const copy = lessonCopy(lesson);
      return `<a class="library-card card" href="#lesson/${lesson.day}">
        <div class="library-card-top"><span class="level-chip">${lesson.level}</span><span class="lesson-card-day">DAY ${formatDay(lesson.day)}</span>${done ? '<span class="learned-dot" aria-label="Learned">✓</span>' : ""}</div>
        <h2 lang="${copy.language}">${escapeHtml(copy.word)}</h2><p class="library-meaning" lang="${copy.translationLanguage}">${escapeHtml(copy.wordTranslation)}</p>
        <div class="library-card-divider"></div><p class="library-phrase" lang="${copy.language}">${escapeHtml(copy.phrase)}</p><span class="library-card-bottom" lang="${copy.translationLanguage}">${escapeHtml(copy.phraseTranslation)} <span>→</span></span>
      </a>`;
    }).join("") : `<div class="empty-state"><span class="empty-icon">⌕</span><h2>No lessons found</h2><p>Try a different word, phrase, or filter.</p></div>`;
  };
  search.addEventListener("input", renderResults);
  levelSelect.addEventListener("change", renderResults);
  learnedSelect.addEventListener("change", renderResults);
  renderResults();
}

function renderSentenceLibrary() {
  const today = Math.min(365, dayOfYear());
  const todaysSentence = dailySentences[today - 1];
  const todayCopy = dailySentenceCopy(todaysSentence);
  app.innerHTML = `
    <section class="page-heading"><span class="eyebrow">365 DAYS OF EVERYDAY LANGUAGE</span><h1>Daily use sentences<span class="heading-dot">.</span></h1><p>Learn a natural sentence each day with course-specific audio and quick review practice.</p></section>
    <section class="sentence-of-day card">
      <div class="sentence-feature-top"><span class="eyebrow">TODAY · DAY ${formatDay(today)}</span><span class="level-chip">${todaysSentence.level}</span></div>
      <h2>${escapeHtml(todayCopy.sentence)}</h2><p>${escapeHtml(todayCopy.translation)}</p>
      <a class="button button-gold" href="#sentence/${today}">Open today's sentence <span aria-hidden="true">→</span></a>
    </section>
    <section class="library-tools card sentence-filters">
      <label class="search-field"><span aria-hidden="true">⌕</span><span class="sr-only">Search sentences</span><input id="sentence-search" type="search" placeholder="Search sentences…" autocomplete="off"></label>
      <label class="filter-label">Level <select id="sentence-level"><option value="all">All levels</option>${LEVELS.map((level) => `<option value="${level.id}">${level.id} · ${level.name}</option>`).join("")}</select></label>
    </section>
    <div class="library-results"><span id="sentence-results-count"></span><span>365 daily sentences</span></div>
    <section class="sentence-library-grid" id="sentence-library-grid" aria-live="polite"></section>`;
  const search = document.querySelector("#sentence-search");
  const levelFilter = document.querySelector("#sentence-level");
  const updateResults = () => {
    const query = search.value.trim().toLocaleLowerCase();
    const level = levelFilter.value;
    const results = dailySentences.filter((entry) => {
      const copy = dailySentenceCopy(entry);
      return (!query || `${copy.sentence} ${copy.translation}`.toLocaleLowerCase().includes(query))
        && (level === "all" || entry.level === level);
    });
    document.querySelector("#sentence-results-count").textContent = `${results.length} sentence${results.length === 1 ? "" : "s"}`;
    document.querySelector("#sentence-library-grid").innerHTML = results.map((entry) => {
      const copy = dailySentenceCopy(entry);
      return `<a class="sentence-library-card card" href="#sentence/${entry.day}">
        <div class="sentence-card-top"><span class="level-chip">${entry.level}</span><span>DAY ${formatDay(entry.day)}</span>${entry.dayType !== "daily" ? `<i>${entry.dayType.replaceAll("-", " ")}</i>` : ""}</div>
        <h2>${escapeHtml(copy.sentence)}</h2><p>${escapeHtml(copy.translation)}</p><span class="sentence-card-link">Open sentence →</span>
      </a>`;
    }).join("");
  };
  search.addEventListener("input", updateResults);
  levelFilter.addEventListener("change", updateResults);
  updateResults();
}

function renderSentence(day) {
  const entry = dailySentences[day - 1];
  if (!entry || entry.day !== day) {
    app.innerHTML = `<div class="empty-state page-empty"><span class="empty-icon">!</span><h1>Sentence not found.</h1><p>Choose a day from the 365-day sentence library.</p><a class="button button-primary" href="#sentences">Browse daily sentences</a></div>`;
    return;
  }
  const direction = readStorage(STORAGE_KEYS.direction, "en-de");
  const audioTrack = getAudioTrack(entry, "sentence", direction);
  const copy = dailySentenceCopy(entry);
  const quiz = [...(entry.revisionQuiz || []), ...(entry.reviewQuestions || [])];
  app.innerHTML = `
    <div class="lesson-page">
      <a class="back-link" href="#sentences">← All daily sentences</a>
      <div class="lesson-title-row"><div><span class="eyebrow">${entry.dayType === "daily" ? "TODAY'S SENTENCE PRACTICE" : escapeHtml(entry.dayType.replaceAll("-", " ").toUpperCase())}</span><h1>Day ${formatDay(day)} <span class="title-divider">/</span> <span class="level-title">${entry.level}</span></h1></div><span class="date-pill">${direction.toUpperCase()} · 1 SENTENCE</span></div>
      <article class="card daily-sentence-detail">
        <span class="item-label">DAILY-USE SENTENCE</span>
        <h2>${escapeHtml(copy.sentence)}</h2>
        <p class="daily-sentence-translation">${escapeHtml(copy.translation)}</p>
        <div class="audio-button-row"><button class="button button-outline button-small" type="button" data-sentence-audio="play">▶ Play sentence</button><button class="button button-soft button-small" type="button" data-sentence-audio="slow">Slow</button><button class="button button-soft button-small" type="button" data-sentence-audio="repeat">↻ Repeat</button></div>
        ${audioScriptMarkup(audioTrack, "sentence")}
        ${entry.britishAlternative ? `<p class="british-note"><strong>British English:</strong> ${escapeHtml(entry.britishAlternative.word)} — ${escapeHtml(entry.britishAlternative.note)}</p>` : ""}
        <div class="sentence-pronunciation"><span class="item-label">IPA · GENERAL AMERICAN</span><p>${escapeHtml(entry.ipa)}</p><span class="item-label">GERMAN-FRIENDLY PHONETIC GUIDE</span><p>${escapeHtml(entry.germanPhonetic)}</p></div>
      </article>
      <section class="card tip-card"><div class="tip-icon">◖</div><div><span class="item-label">PRONUNCIATION TIP</span><p>${escapeHtml(entry.pronunciationTip)}</p></div></section>
      <section class="section-block sentence-detail-grid">
        <article class="card sentence-info-card"><span class="item-label">KEY WORDS</span>${entry.keyWords.map((item) => `<p><strong>${escapeHtml(item.word)}</strong><span>${escapeHtml(item.meaning)}</span></p>`).join("")}</article>
        <article class="card sentence-info-card"><span class="item-label">WHEN TO USE IT · ${escapeHtml(entry.tone.toUpperCase())}</span><p>${escapeHtml(entry.usage)}</p></article>
      </section>
      <section class="section-block">
        <div class="section-heading"><div><span class="eyebrow">SAY IT ANOTHER WAY</span><h2>Alternatives</h2></div></div>
        <div class="example-list">${entry.alternatives.map((alternative) => `<article class="example-row"><div class="example-copy"><p>${escapeHtml(alternative.sentence)}</p><span>${escapeHtml(alternative.german)}</span></div></article>`).join("")}</div>
      </section>
      <section class="section-block">
        <div class="section-heading"><div><span class="eyebrow">TRY IT IN A CONVERSATION</span><h2>Mini dialogue</h2></div></div>
        <div class="example-list">${entry.dialogue.map((line) => `<article class="example-row"><span class="example-number">${escapeHtml(line.speaker)}</span><div class="example-copy"><p>${escapeHtml(line.sentence)}</p><span>${escapeHtml(line.german)}</span></div></article>`).join("")}</div>
      </section>
      <section class="card tip-card mistake-card"><div class="tip-icon">!</div><div><span class="item-label">A COMMON MISTAKE</span><p>${escapeHtml(entry.commonMistake)}</p></div></section>
      ${entry.reviewSentences ? `<section class="section-block"><div class="section-heading"><div><span class="eyebrow">LOOK BACK AT THE LAST SIX DAYS</span><h2>Weekly revision</h2></div></div><div class="example-list">${entry.reviewSentences.map((review) => `<article class="example-row"><span class="example-number">${formatDay(review.day)}</span><div class="example-copy"><p>${escapeHtml(review.sentence)}</p><span>${escapeHtml(review.german)}</span></div></article>`).join("")}</div>${entry.revisitedSentences ? `<div class="section-heading"><div><span class="eyebrow">SPACED REVIEW</span><h3>From earlier weeks</h3></div></div><div class="example-list">${entry.revisitedSentences.map((review) => `<article class="example-row"><span class="example-number">${formatDay(review.day)}</span><div class="example-copy"><p>${escapeHtml(review.sentence)}</p><span>${escapeHtml(review.german)}</span></div></article>`).join("")}</div>` : ""}</section>` : ""}
      ${quiz.length ? `<section class="section-block quiz-section"><div class="section-heading"><div><span class="eyebrow">${entry.reviewQuestions ? `${entry.revisionQuiz ? "WEEKLY REVISION + " : ""}10-QUESTION REVIEW TEST` : "WEEKLY REVISION"}</span><h2>Quick quiz</h2></div><span class="quiz-score" aria-live="polite">0 / ${quiz.length} correct</span></div><div class="quiz-list">${quiz.map((question, index) => `<fieldset class="quiz-question" data-question="${index}"><legend><span class="quiz-number">${index + 1}</span>${escapeHtml(question.question)}</legend><div class="quiz-options">${question.options.map((option, optionIndex) => `<button type="button" class="quiz-option" data-answer="${optionIndex}">${escapeHtml(option)}</button>`).join("")}</div><p class="quiz-feedback" aria-live="polite"></p></fieldset>`).join("")}</div></section>` : ""}
      <div class="lesson-navigation"><a class="button button-outline" href="#sentence/${Math.max(1, day - 1)}">← Previous day</a><span class="audio-file-name">${escapeHtml(entry.audioFile)}</span><a class="button button-primary" href="#sentence/${Math.min(365, day + 1)}">Next day →</a></div>
    </div>`;
  document.querySelectorAll("[data-sentence-audio]").forEach((button) => {
    button.addEventListener("click", () => {
      const action = button.dataset.sentenceAudio;
      if (action === "repeat" && lastAudioRequest?.track) {
        playAudioScript(lastAudioRequest.track, lastAudioRequest.kind, lastAudioRequest.slow);
        return;
      }
      const slow = action === "slow";
      if (audioTrack) {
        lastAudioRequest = { track: audioTrack, kind: "sentence", slow };
        playAudioScript(audioTrack, "sentence", slow);
      } else {
        showToast("The audio script for this course isn't available.");
      }
    });
  });
  if (quiz.length) setupSentenceQuiz(quiz);
}

function setupSentenceQuiz(quiz) {
  let score = 0;
  const answered = new Set();
  document.querySelectorAll(".quiz-question").forEach((questionEl) => {
    questionEl.querySelectorAll(".quiz-option").forEach((button) => {
      button.addEventListener("click", () => {
        const index = Number(questionEl.dataset.question);
        if (answered.has(index)) return;
        answered.add(index);
        const correct = Number(button.dataset.answer) === quiz[index].answerIndex;
        if (correct) score += 1;
        questionEl.querySelectorAll(".quiz-option").forEach((option) => {
          option.disabled = true;
          if (Number(option.dataset.answer) === quiz[index].answerIndex) option.classList.add("is-correct");
          else if (option === button) option.classList.add("is-wrong");
        });
        questionEl.querySelector(".quiz-feedback").textContent = `${correct ? "Correct!" : "Not quite."} ${quiz[index].explanation}`;
        questionEl.querySelector(".quiz-feedback").className = `quiz-feedback ${correct ? "feedback-correct" : "feedback-wrong"}`;
        document.querySelector(".quiz-score").textContent = `${score} / ${quiz.length} correct`;
      });
    });
  });
}

function renderProgress() {
  const learned = getLearned();
  const completed = lessons.filter((lesson) => isLessonLearned(lesson.day, learned)).length;
  const streak = calculateStreak();
  app.innerHTML = `
    <section class="page-heading"><span class="eyebrow">LOOK HOW FAR YOU'VE COME</span><h1>Your progress<span class="heading-dot">.</span></h1><p>Every lesson is a small win. Your progress is saved only on this device.</p></section>
    <section class="stats-grid">
      <article class="stat-card card"><span class="stat-icon">✦</span><strong>${streak}</strong><span>day streak</span><small>${streak ? "You're building a lovely habit." : "Complete a lesson today to start."}</small></article>
      <article class="stat-card card"><span class="stat-icon">✓</span><strong>${completed}</strong><span>lessons completed</span><small>out of ${lessons.length} published lessons</small></article>
      <article class="stat-card card"><span class="stat-icon">◉</span><strong>${Math.round(completed / lessons.length * 100)}%</strong><span>of this batch</span><small>Keep going at your own pace.</small></article>
    </section>
    <section class="section-block progress-levels"><div class="section-heading"><div><span class="eyebrow">YOUR LEARNING PATH</span><h2>Progress by level</h2></div><span class="progress-legend"><i></i> Lessons learned</span></div>
      <div class="card progress-list">${LEVELS.map((level) => {
        const allAtLevel = lessons.filter((lesson) => lesson.level === level.id);
        const done = allAtLevel.filter((lesson) => isLessonLearned(lesson.day, learned)).length;
        const percent = allAtLevel.length ? Math.round(done / allAtLevel.length * 100) : 0;
        return `<div class="progress-row"><div class="progress-level-name"><span class="level-chip">${level.id}</span><div><strong>${level.name}</strong><small>Days ${formatDay(level.start)}–${formatDay(level.end)}</small></div></div><div class="progress-track" role="progressbar" aria-label="${level.id} lessons completed" aria-valuenow="${percent}" aria-valuemin="0" aria-valuemax="100"><span style="width:${percent}%"></span></div><span class="progress-count">${allAtLevel.length ? `${done}/${allAtLevel.length}` : "Soon"}</span></div>`;
      }).join("")}</div>
    </section>
    <section class="progress-note"><span>✦</span><p>Streaks count consecutive calendar days on which you mark at least one lesson as learned.</p><a class="button button-primary" href="#library">Choose a lesson →</a></section>`;
}

function renderPronunciation() {
  app.innerHTML = `
    <section class="page-heading"><span class="eyebrow">SOUNDS THAT OPEN DOORS</span><h1>Pronunciation guide<span class="heading-dot">.</span></h1><p>Compare English sounds with German and Hindi, listen to examples, then try them out loud.</p></section>
    <div class="pronunciation-intro card"><span class="pronunciation-spark">✦</span><div><strong>Listen, then repeat</strong><p>Choose an example and practise at a comfortable speed.</p></div><label class="filter-label">Speaking speed <select class="sound-speed"><option value="0.7">Slow</option><option value="0.85">Careful</option><option value="1">Natural</option></select></label></div>
    <section class="sound-grid">${SOUND_GUIDE.map((item, index) => `<article class="sound-card card"><span class="sound-group">${escapeHtml(item.group)}</span><div class="sound-card-top"><span class="sound-code">${escapeHtml(item.sound)}</span><button class="round-audio round-audio-small" type="button" data-sound="${index}" aria-label="Hear ${escapeHtml(item.sample)}">▶</button></div><span class="sound-ipa">${escapeHtml(item.ipa)}</span><p class="sound-german" lang="${item.group.startsWith("Hindi") ? "hi-IN" : "de-DE"}">${escapeHtml(item.german)}</p><p>${escapeHtml(item.tip)}</p><span class="sound-sample">Try: <strong>${escapeHtml(item.sample)}</strong></span></article>`).join("")}</section>
    <section class="pronunciation-foot"><span>Don't worry about sounding perfect.</span><p>Clear, kind communication is the goal. The confidence comes with practice.</p></section>`;
  const speedSelect = document.querySelector(".sound-speed");
  speedSelect.value = String(readStorage(STORAGE_KEYS.speed, 1));
  speedSelect.addEventListener("change", () => writeStorage(STORAGE_KEYS.speed, Number(speedSelect.value)));
  document.querySelectorAll("[data-sound]").forEach((button) => {
    button.addEventListener("click", () => {
      const sample = SOUND_GUIDE[Number(button.dataset.sound)].sample;
      const speed = Number(speedSelect.value);
      playText(sample, `guide-${button.dataset.sound}.mp3`, speed, undefined, "en-US");
    });
  });
}

function renderFavorites() {
  const favorites = getFavorites();
  const direction = currentDirection();
  const items = favorites.map((key) => {
    const parts = key.split(":");
    const savedDirection = parts.length === 3 ? parts[0] : "en-de";
    const type = parts.length === 3 ? parts[1] : parts[0];
    const dayText = parts.length === 3 ? parts[2] : parts[1];
    if (savedDirection !== direction) return null;
    const lesson = lessonForDay(dayText);
    if (!lesson) return null;
    const copy = lessonCopy(lesson);
    return { key, type, lesson, copy, text: type === "word" ? copy.word : copy.phrase, translation: type === "word" ? copy.wordTranslation : copy.phraseTranslation };
  }).filter(Boolean);
  app.innerHTML = `<section class="page-heading"><span class="eyebrow">KEEP THE GOOD ONES CLOSE</span><h1>Your favorites<span class="heading-dot">.</span></h1><p>Save the words and phrases you want to revisit. Your list stays on this device.</p></section>
    ${items.length ? `<section class="favorites-grid">${items.map((item) => `<article class="favorite-card card"><div class="favorite-card-top"><span class="level-chip">${item.lesson.level}</span><button class="remove-favorite" type="button" data-remove="${item.key}" aria-label="Remove ${escapeHtml(item.text)} from favorites">×</button></div><span class="item-label">${item.type === "word" ? "WORD" : "SENTENCE"} · DAY ${formatDay(item.lesson.day)}</span><h2 lang="${item.copy.language}">${escapeHtml(item.text)}</h2><p lang="${item.copy.translationLanguage}">${escapeHtml(item.translation)}</p><a class="text-link" href="#lesson/${item.lesson.day}">Open lesson →</a></article>`).join("")}</section>` : `<div class="empty-state card"><span class="empty-icon">♡</span><h2>Your favorites will live here.</h2><p>Save a word or phrase from any lesson and it will be ready when you need it.</p><a class="button button-primary" href="#library">Explore lessons</a></div>`}`;
  document.querySelectorAll("[data-remove]").forEach((button) => button.addEventListener("click", () => toggleFavorite(button.dataset.remove)));
}

function renderAbout() {
  app.innerHTML = `
    <section class="about-hero"><span class="eyebrow">A WARM WELCOME TO YOUR NEXT CHAPTER</span><h1>Four course directions.<br><span>One day at a time.</span></h1><p>Linguaversee Academy offers English ↔ German and English ↔ Hindi lessons, with explanations in the learner's language and one useful word plus one real-life sentence each day.</p><a class="button button-gold" href="https://www.instagram.com/linguaversee_academy" target="_blank" rel="noopener noreferrer">Follow on Instagram ↗</a></section>
    <section class="about-grid section-block">
      <article class="about-card card"><span class="about-number">01</span><span class="eyebrow">OUR APPROACH</span><h2>Little, lovely lessons.</h2><p>Language learning doesn't need to feel overwhelming. Each daily lesson brings one word, one phrase, real examples, a pronunciation tip, and a quick quiz into one approachable five-minute practice.</p></article>
      <article class="about-card card"><span class="about-number">02</span><span class="eyebrow">MADE FOR YOU</span><h2>Choose your language path.</h2><p>Switch between English → German, German → English, English → Hindi, and Hindi → English. Translations, examples, quizzes, and speech follow your course.</p></article>
      <article class="about-card card"><span class="about-number">03</span><span class="eyebrow">HOW TO LEARN</span><h2>Listen. Say it. Come back.</h2><p>Listen to each word, repeat it aloud, try the example sentences, and take the mini quiz. Mark your lesson as learned and revisit favorites whenever you like.</p></article>
    </section>
    <section class="about-cta"><div><span class="eyebrow">YOUR NEXT WORD IS WAITING</span><h2>Ready for a little English today?</h2></div><a class="button button-primary" href="#home">Find today's lesson →</a></section>`;
}

function setupTheme() {
  const saved = readStorage(STORAGE_KEYS.theme, "light");
  document.documentElement.dataset.theme = saved;
  updateThemeButton(saved);
  document.querySelector(".theme-toggle").addEventListener("click", () => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    writeStorage(STORAGE_KEYS.theme, next);
    updateThemeButton(next);
  });
}

function updateThemeButton(theme) {
  const button = document.querySelector(".theme-toggle");
  button.innerHTML = `<span aria-hidden="true">${theme === "dark" ? "☀" : "☾"}</span>`;
  button.setAttribute("aria-label", `Switch to ${theme === "dark" ? "light" : "dark"} mode`);
}

function normalizeCourseLesson(raw, direction) {
  const isEnglishFirst = direction === "en-de" || direction === "en-hi";
  const isHindiReverse = direction === "hi-en";
  const word = isEnglishFirst ? raw.word : raw.translation;
  const germanMeaning = direction === "de-en" ? raw.word : raw.translation;
  const hindiMeaning = isHindiReverse ? raw.word : raw.translation;
  const phrase = isEnglishFirst ? raw.sentence : raw.sentenceTranslation;
  const phraseGerman = direction === "de-en" ? raw.sentence : raw.sentenceTranslation;
  const phraseHindi = isHindiReverse ? raw.sentence : raw.sentenceTranslation;
  const examples = raw.wordExamples.map((example) => {
    if (direction === "de-en") {
      return { sentence: example.translation, german: example.text, hindi: example.translation };
    }
    if (isHindiReverse) {
      return { sentence: example.translation, german: example.translation, hindi: example.text };
    }
    if (direction === "en-hi") {
      return { sentence: example.text, german: example.translation, hindi: example.translation };
    }
    return { sentence: example.text, german: example.translation, hindi: example.translation };
  });
  const directionData = {
    ipa: raw.ipa,
    germanPhonetic: raw.phonetic,
    hindiPhonetic: raw.phonetic,
    sentenceIpa: raw.sentenceIpa,
    germanSentencePhonetic: raw.sentencePhonetic,
    sentenceHindiPhonetic: raw.sentencePhonetic,
    courseIpa: raw.ipa,
    coursePhonetic: raw.phonetic,
    courseSentenceIpa: raw.sentenceIpa,
    courseSentencePhonetic: raw.sentencePhonetic,
    courseDefinition: raw.definition,
    courseUsage: raw.usage,
    courseAlternatives: raw.alternatives,
    courseDialogue: raw.dialogue,
    courseCommonMistake: raw.commonMistake,
    wordPronunciationTip: raw.wordPronunciationTip,
  };
  return {
    ...raw,
    ...directionData,
    word,
    partOfSpeech: raw.partOfSpeech,
    germanMeaning,
    hindiMeaning,
    englishDefinition: raw.definition,
    pronunciationTip: raw.wordPronunciationTip,
    phrase,
    phraseGerman,
    phraseHindi,
    phraseUsage: raw.usage,
    tone: raw.tone,
    examples,
    quiz: raw.quiz,
    audio: raw.audio,
  };
}

function setupNavigation() {
  window.addEventListener("hashchange", () => {
    stopCurrentAudio();
    lastAudioRequest = null;
    render();
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
  document.querySelector(".menu-toggle").addEventListener("click", (event) => {
    const isOpen = nav.classList.toggle("is-open");
    event.currentTarget.setAttribute("aria-expanded", String(isOpen));
    event.currentTarget.setAttribute("aria-label", isOpen ? "Close navigation" : "Open navigation");
  });
  nav.addEventListener("click", (event) => {
    if (event.target.closest("a")) {
      nav.classList.remove("is-open");
      document.querySelector(".menu-toggle").setAttribute("aria-expanded", "false");
    }
  });
}

async function initialize() {
  setupTheme();
  setupNavigation();
  setupDirection();
  setupChatbot();
  if ("speechSynthesis" in window) {
    availableVoices = window.speechSynthesis.getVoices();
    window.speechSynthesis.addEventListener?.("voiceschanged", () => {
      availableVoices = window.speechSynthesis.getVoices();
    });
  }
  try {
    const direction = readStorage(STORAGE_KEYS.direction, "en-de");
    const [, sentenceResponse] = await Promise.all([
      loadCourseCatalog(direction),
      fetch("daily-use-sentences.json?v=3")
    ]);
    if (!sentenceResponse.ok) throw new Error(`Daily sentence data request failed (${sentenceResponse.status}).`);
    const sentenceData = await sentenceResponse.json();
    if (!Array.isArray(sentenceData)) throw new Error("Daily sentence data must be a JSON array.");
    dailySentences = sentenceData.sort((a, b) => a.day - b.day);
    applyLessonDirection();
    render();
  } catch (error) {
    console.error("Could not load lesson data.", error);
    app.innerHTML = `<div class="empty-state page-empty"><span class="empty-icon">!</span><h1>We couldn't open the lessons.</h1><p>Check that <code>lessons.json</code> is available, then refresh the page. When testing locally, use a static server rather than opening the file directly.</p></div>`;
  }
}

initialize();

if ("serviceWorker" in navigator && location.protocol !== "file:") {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch((error) => console.error("Service worker registration failed.", error));
  });
}
