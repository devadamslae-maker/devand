#!/usr/bin/env python3
"""Build four static, direction-specific lesson catalogs in 30-day batches."""

import json
import re
from pathlib import Path

import cmudict

ROOT = Path(__file__).resolve().parent.parent
LEVELS = [(1, 70, "A1"), (71, 140, "A2"), (141, 210, "B1"),
          (211, 270, "B2"), (271, 320, "C1"), (321, 365, "C2")]
COURSES = ("en-de", "de-en", "en-hi", "hi-en")
ARPABET = {
    "AA": "ɑ", "AE": "æ", "AH": "ʌ", "AO": "ɔ", "AW": "aʊ", "AY": "aɪ",
    "EH": "ɛ", "ER": "ɝ", "EY": "eɪ", "IH": "ɪ", "IY": "i", "OW": "oʊ",
    "OY": "ɔɪ", "UH": "ʊ", "UW": "u", "B": "b", "CH": "tʃ", "D": "d",
    "DH": "ð", "F": "f", "G": "ɡ", "HH": "h", "JH": "dʒ", "K": "k",
    "L": "l", "M": "m", "N": "n", "NG": "ŋ", "P": "p", "R": "ɹ",
    "S": "s", "SH": "ʃ", "T": "t", "TH": "θ", "V": "v", "W": "w",
    "Y": "j", "Z": "z", "ZH": "ʒ",
}
EASY = {
    "AA": "a", "AE": "ä", "AH": "a", "AO": "o", "AW": "au", "AY": "ai",
    "EH": "e", "ER": "ör", "EY": "ei", "IH": "i", "IY": "ii", "OW": "ou",
    "OY": "oi", "UH": "u", "UW": "uu", "B": "b", "CH": "tsch", "D": "d",
    "DH": "dh", "F": "f", "G": "g", "HH": "h", "JH": "dsch", "K": "k",
    "L": "l", "M": "m", "N": "n", "NG": "ng", "P": "p", "R": "r",
    "S": "s", "SH": "sch", "T": "t", "TH": "th", "V": "w", "W": "w",
    "Y": "j", "Z": "s", "ZH": "sch",
}
DEVANAGARI = {
    "a": "अ", "ɑ": "आ", "æ": "ऐ", "ʌ": "अ", "ɔ": "ऑ", "oʊ": "ओ",
    "u": "ऊ", "ʊ": "उ", "i": "ई", "ɪ": "इ", "eɪ": "ए", "ɛ": "ए",
    "aɪ": "आइ", "aʊ": "आउ", "ɔɪ": "ऑइ", "ɝ": "अर", "b": "ब", "tʃ": "च",
    "d": "ड", "ð": "द", "f": "फ", "ɡ": "ग", "h": "ह", "dʒ": "ज",
    "k": "क", "l": "ल", "m": "म", "n": "न", "ŋ": "ङ", "p": "प",
    "ɹ": "र", "s": "स", "ʃ": "श", "t": "ट", "θ": "थ", "v": "व",
    "w": "व", "j": "य", "z": "ज़", "ʒ": "झ",
}
PRONUNCIATIONS = cmudict.dict()


def english_pronunciation(word):
    pronunciations = PRONUNCIATIONS.get(re.sub(r"[^a-z']", "", word.lower()))
    if not pronunciations:
        letters = re.sub(r"[^A-Za-z]", "", word).lower()
        return f"/{letters or 'word'}/", letters or word
    ipa, phonetic = [], []
    for phone in pronunciations[0]:
        stress = phone[-1:] if phone[-1:].isdigit() else ""
        symbol = phone[:-1] if stress else phone
        if stress == "1":
            ipa.append("ˈ")
        elif stress == "2":
            ipa.append("ˌ")
        ipa.append(ARPABET.get(symbol, symbol.lower()))
        phonetic.append(EASY.get(symbol, symbol.lower()))
    return f"/{''.join(ipa)}/", "-".join(phonetic)


def german_ipa(word):
    value = word.lower()
    for spelling, sound in (("sch", "ʃ"), ("tsch", "tʃ"), ("ch", "ç"),
                            ("ei", "aɪ"), ("ie", "iː"), ("eu", "ɔʏ"),
                            ("äu", "ɔʏ"), ("au", "aʊ"), ("ä", "ɛ"),
                            ("ö", "øː"), ("ü", "yː"), ("w", "v"),
                            ("z", "ts"), ("j", "j"), ("r", "ʁ")):
        value = value.replace(spelling, sound)
    return f"/{value}/"


def devanagari_ipa(text):
    consonants = {
        "क": "k", "ख": "kʰ", "ग": "ɡ", "घ": "ɡʰ", "ङ": "ŋ", "च": "tʃ",
        "छ": "tʃʰ", "ज": "dʒ", "झ": "dʒʰ", "ञ": "ɲ", "ट": "ʈ", "ठ": "ʈʰ",
        "ड": "ɖ", "ढ": "ɖʰ", "ण": "ɳ", "त": "t̪", "थ": "t̪ʰ", "द": "d̪",
        "ध": "d̪ʰ", "न": "n", "प": "p", "फ": "pʰ", "ब": "b", "भ": "bʰ",
        "म": "m", "य": "j", "र": "r", "ल": "l", "व": "ʋ", "श": "ʃ",
        "ष": "ʂ", "स": "s", "ह": "ɦ", "क़": "q", "ख़": "x", "ग़": "ɣ",
        "ज़": "z", "ड़": "ɽ", "ढ़": "ɽʰ", "फ़": "f",
    }
    vowels = {"अ": "ə", "आ": "aː", "इ": "ɪ", "ई": "iː", "उ": "ʊ",
              "ऊ": "uː", "ऋ": "r̩", "ए": "eː", "ऐ": "ɛː", "ओ": "oː", "औ": "ɔː"}
    marks = {"ा": "aː", "ि": "ɪ", "ी": "iː", "ु": "ʊ", "ू": "uː",
             "ृ": "r̩", "े": "eː", "ै": "ɛː", "ो": "oː", "ौ": "ɔː",
             "ं": "ŋ", "ँ": "̃", "ः": "h"}
    result = []
    chars = list(text)
    i = 0
    while i < len(chars):
        pair = "".join(chars[i:i + 2])
        char = chars[i]
        if pair in consonants:
            result.append(consonants[pair])
            i += 2
            continue
        if char in consonants:
            result.append(consonants[char])
            if i + 1 < len(chars) and chars[i + 1] == "्":
                i += 2
                continue
            if i + 1 < len(chars) and chars[i + 1] in marks:
                i += 1
                continue
            result.append("ə")
        elif char in vowels:
            result.append(vowels[char])
        elif char in marks:
            result.append(marks[char])
        elif char.isspace():
            result.append(" ")
        i += 1
    return f"/{''.join(result).strip() or 'ə'}/"


def level_for(day):
    return next(level for start, end, level in LEVELS if start <= day <= end)


def nonempty(value, fallback):
    if value is None or value == "" or value == [] or value == {}:
        return fallback
    return value


def make_audio(course, day, kind, english, target, target_lang, source_lang):
    english = english.strip().rstrip(" .!?।")
    target = target.strip().rstrip(" .!?।")
    ending = "."
    if course == "en-de":
        script = f"In English we say {english}, and in German we say {target}."
        segments = [
            {"lang": "en-US", "text": f"In English we say {english}, and in German we say"},
            {"lang": "de-DE", "text": f"{target}."},
        ]
    elif course == "de-en":
        script = f"Auf Deutsch sagen wir {target}, und auf Englisch sagen wir {english}."
        segments = [
            {"lang": "de-DE", "text": f"Auf Deutsch sagen wir {target}, und auf Englisch sagen wir"},
            {"lang": "en-US", "text": f"{english}."},
        ]
    elif course == "en-hi":
        script = f"In English we say {english}, and in Hindi we say {target}{ending}"
        segments = [
            {"lang": "en-US", "text": f"In English we say {english}, and in Hindi we say"},
            {"lang": "hi-IN", "text": f"{target}{ending}"},
        ]
    else:
        script = f"हिंदी में हम कहते हैं {target}, और अंग्रेज़ी में हम कहते हैं {english}."
        segments = [
            {"lang": "hi-IN", "text": f"हिंदी में हम कहते हैं {target}, और अंग्रेज़ी में हम कहते हैं"},
            {"lang": "en-US", "text": f"{english}."},
        ]
    path = f"audio/{course}/day-{day:03}-{kind}"
    return {
        "script": script,
        "segments": segments,
        "file": f"{path}.mp3",
        "fileSlow": f"{path}-slow.mp3",
    }


def target_tip(course, word):
    if course in ("en-de", "en-hi"):
        return ("For th, let the tongue lightly touch the teeth; keep w rounded, "
                "make r smooth, and let h begin with a gentle breath.")
    if course == "de-en":
        return "Sprich den Wortakzent deutlich aus und achte auf den Unterschied zwischen englischem w und deutschem w."
    return "अंग्रेज़ी के v/w और th पर ध्यान दें; स्वर की लंबाई साफ़ रखें और s-clusters को अलग-अलग न तोड़ें।"


def make_quiz(day, word, translation, sentence, sentence_translation, pool, explain):
    previous = [entry for entry in pool if entry["day"] != day]
    distractors = [entry["translation"] for entry in previous
                   if entry["translation"].casefold() != translation.casefold()]
    choices = list(dict.fromkeys([translation, *distractors[:2]]))
    choices = choices[:3]
    if len(choices) < 3:
        choices += ["another meaning", "a different expression"][:3 - len(choices)]
    sentence_choices = list(dict.fromkeys([sentence_translation, *[
        entry["sentenceTranslation"] for entry in previous
        if entry["sentenceTranslation"] != sentence_translation
    ]]))[:3]
    while len(sentence_choices) < 3:
        sentence_choices.append(["A different sentence", "Another everyday phrase"][len(sentence_choices) - 1])
    word_choices = list(dict.fromkeys([word, *[
        entry["word"] for entry in previous if entry["word"] != word
    ]]))[:3]
    word_fallbacks = ["another word", "a different word"] if explain == "en" else ["ein anderes Wort", "noch ein Wort"] if explain == "de" else ["दूसरा शब्द", "एक और शब्द"]
    while len(word_choices) < 3:
        word_choices.append(word_fallbacks[len(word_choices) - 1])
    return [
        {
            "question": (f"What does “{word}” mean?" if explain == "en" else
                         f"Was bedeutet „{word}“?" if explain == "de" else
                         f"“{word}” का अर्थ क्या है?"),
            "options": choices,
            "answerIndex": 0,
            "explanation": (f"“{word}” means “{translation}”." if explain == "en" else
                            f"„{word}“ bedeutet „{translation}“." if explain == "de" else
                            f"“{word}” का अर्थ “{translation}” है।"),
        },
        {
            "question": (f"Which sentence matches “{sentence}”?" if explain == "en" else
                         f"Welcher Satz entspricht „{sentence}“?" if explain == "de" else
                         f"“{sentence}” का सही अनुवाद कौन-सा है?"),
            "options": sentence_choices,
            "answerIndex": 0,
            "explanation": sentence_translation,
        },
        {
            "question": (f"Which word did you learn today?" if explain == "en" else
                         f"Welches Wort hast du heute gelernt?" if explain == "de" else
                         "आज आपने कौन-सा शब्द सीखा?"),
            "options": word_choices,
            "answerIndex": 0,
            "explanation": word,
        },
    ]


def build_record(course, day, english, german, hindi, sentence_en, sentence_de,
                 sentence_hi, source_en, source_hi, pool):
    if course in ("en-hi", "hi-en") and day == 3:
        english, hindi = "thank you", "धन्यवाद"
    explain = "de" if course == "de-en" else "hi" if course == "hi-en" else "en"
    if course == "en-de":
        word, translation, sentence, sentence_translation = english, german, sentence_en, sentence_de
        ipa, phonetic = english_pronunciation(english)
    elif course == "de-en":
        word, translation, sentence, sentence_translation = german, english, sentence_de, sentence_en
        ipa, phonetic = german_ipa(german), german
    elif course == "en-hi":
        word, translation, sentence, sentence_translation = english, hindi, sentence_en, sentence_hi
        ipa, phonetic = english_pronunciation(english)
    else:
        word, translation, sentence, sentence_translation = hindi, english, sentence_hi, sentence_en
        ipa, phonetic = devanagari_ipa(hindi), hindi

    if any(entry["word"].casefold() == word.casefold() for entry in pool):
        gloss = f"English: {english}" if course in ("de-en", "hi-en") else english
        word = f"{word} ({gloss})"
        if course == "de-en":
            ipa, phonetic = german_ipa(word), word
        elif course == "hi-en":
            ipa, phonetic = devanagari_ipa(hindi), hindi

    level = level_for(day)
    part = nonempty(source_en.get("partOfSpeech"), "expression")
    definition_en = nonempty(source_en.get("englishDefinition") or source_hi.get("definition"),
                             f"A useful everyday word meaning {english}.")
    definition = (f"Das Wort „{word}“ bedeutet „{translation}“."
                  if explain == "de" else
                  f"“{word}” का अर्थ “{translation}” है।"
                  if explain == "hi" else definition_en)
    examples = []
    for index in range(2):
        german_example = source_en.get("examples", [])[index]
        hindi_example = source_hi.get("wordExamples", [])[index]
        if course in ("en-hi", "hi-en"):
            example_en, example_hi = hindi_example["en"], hindi_example["hi"]
            example_de = german_example["german"]
        else:
            example_en, example_de = german_example["sentence"], german_example["german"]
            example_hi = hindi_example["hi"]
        if course == "de-en":
            examples.append({"text": example_de, "translation": example_en})
        elif course == "hi-en":
            examples.append({"text": example_hi, "translation": example_en})
        elif course == "en-hi":
            examples.append({"text": example_en, "translation": example_hi})
        else:
            examples.append({"text": example_en, "translation": example_de})

    pronunciation_tip = target_tip(course, word)
    synonyms = {"hello": "hi", "big": "large", "small": "little", "happy": "glad",
                "sad": "unhappy", "begin": "start", "end": "finish", "fast": "quick"}
    synonym = nonempty(source_hi.get("synonym"), synonyms.get(english.lower(), f"a related word for {english}"))
    antonym = nonempty(source_hi.get("antonym"), "No direct antonym; meaning depends on context.")
    if course == "de-en":
        synonym = "Kein direktes Synonym angegeben"
        antonym = "Kein direktes Antonym angegeben"
    elif course == "hi-en":
        synonym = "इस शब्द का सटीक पर्याय उपलब्ध नहीं है।"
        antonym = "इस शब्द का सीधा विलोम उपलब्ध नहीं है।"
    usage = nonempty(source_en.get("phraseUsage") or source_hi.get("usage"),
                     f"Use “{sentence}” in a suitable everyday situation.")
    if explain == "de":
        usage = f"Verwende diesen Satz in einer passenden Alltagssituation: „{sentence}“."
    elif explain == "hi":
        usage = f"इस वाक्य को उपयुक्त रोज़मर्रा की स्थिति में प्रयोग करें: “{sentence}”。"
    tone = nonempty(source_en.get("tone") or source_hi.get("tone"), "neutral")

    if course in ("en-hi", "hi-en"):
        sentence_en = source_hi["sentence"]
        sentence_hi = source_hi["sentenceHindi"]
        if course == "hi-en":
            sentence, sentence_translation = sentence_hi, sentence_en
        else:
            sentence, sentence_translation = sentence_en, sentence_hi
        sentence_ipa = source_hi["sentenceIpa"] if course == "en-hi" else devanagari_ipa(sentence_hi)
        sentence_phonetic = source_hi["sentencePhonetic"] if course == "en-hi" else sentence_hi
    elif course == "de-en":
        sentence_ipa = german_ipa(sentence)
        sentence_phonetic = sentence
    else:
        sentence_ipa = source_en["_dailyIpa"]
        sentence_phonetic = source_en["_dailyGermanPhonetic"]

    mistake = {
        "en": {
            "wrong": f"Using “{word}” in every situation.",
            "correct": f"Use “{word}” when it fits the context.",
            "note": "Avoid translating word for word; follow the example sentence.",
        },
        "de": {
            "wrong": f"„{word}“ in jeder Situation verwenden.",
            "correct": f"Verwende „{word}“ nur, wenn es zum Kontext passt.",
            "note": "Übersetze nicht Wort für Wort; orientiere dich am Beispielsatz.",
        },
        "hi": {
            "wrong": f"हर स्थिति में “{word}” का प्रयोग करना।",
            "correct": f"“{word}” का प्रयोग संदर्भ के अनुसार करें।",
            "note": "शब्दों का अनुवाद एक-एक करके न करें; उदाहरण के वाक्य को आधार बनाएं।",
        },
    }[explain]
    record = {
        "day": day,
        "level": level,
        "type": "test" if day % 30 == 0 else "revision" if day % 7 == 0 else "lesson",
        "word": word,
        "partOfSpeech": part,
        "translation": translation,
        "ipa": ipa,
        "phonetic": phonetic,
        "stress": nonempty(source_hi.get("stress"), "Listen and repeat the stressed syllable."),
        "definition": definition,
        "wordExamples": examples,
        "synonym": synonym,
        "antonym": antonym,
        "wordPronunciationTip": pronunciation_tip,
        "sentence": sentence,
        "sentenceTranslation": sentence_translation,
        "sentenceIpa": nonempty(sentence_ipa, f"/{sentence}/"),
        "sentencePhonetic": nonempty(sentence_phonetic, sentence),
        "usage": usage,
        "tone": tone,
        "alternatives": [],
        "dialogue": [],
        "commonMistake": mistake,
        "quiz": make_quiz(day, word, translation, sentence, sentence_translation, pool, explain),
        "audio": {
            "word": make_audio(course, day, "word", english, german if course in ("en-de", "de-en") else hindi,
                               "de-DE" if course in ("en-de", "de-en") else "hi-IN", "en-US"),
            "sentence": make_audio(course, day, "sentence", sentence_en, sentence_de if course in ("en-de", "de-en") else sentence_hi,
                                   "de-DE" if course in ("en-de", "de-en") else "hi-IN", "en-US"),
        },
        "explainLanguage": explain,
    }
    if course in ("en-de", "de-en"):
        alternatives = source_en["_dailyAlternatives"]
        dialogue = source_en["_dailyDialogue"]
        for item in alternatives:
            pair = {"text": item["sentence"], "translation": item["german"]}
            if course == "de-en":
                pair = {"text": item["german"], "translation": item["sentence"]}
            record["alternatives"].append(pair)
        for item in dialogue:
            pair = {"text": item["sentence"], "translation": item["german"]}
            if course == "de-en":
                pair = {"text": item["german"], "translation": item["sentence"]}
            record["dialogue"].append(pair)
    else:
        alternatives = source_hi.get("wordExamples", [])
        dialogue = source_hi.get("dialogue", [])
        for item in alternatives:
            pair = {"text": item["en"], "translation": item["hi"]}
            if course == "hi-en":
                pair = {"text": item["hi"], "translation": item["en"]}
            record["alternatives"].append(pair)
        for item in dialogue:
            pair = {"text": item["en"], "translation": item["hi"]}
            if course == "hi-en":
                pair = {"text": item["hi"], "translation": item["en"]}
            record["dialogue"].append(pair)
    record["alternatives"] = record["alternatives"][:2]
    record["dialogue"] = record["dialogue"][:2]
    if day % 7 == 0:
        record["review"] = [
            {
                "day": item["day"], "word": item["word"], "translation": item["translation"],
                "sentence": item["sentence"], "sentenceTranslation": item["sentenceTranslation"],
            }
            for item in pool[-6:]
        ]
        record["revisionQuiz"] = [
            {
                "question": (f"Review Day {item['day']}: what does “{item['word']}” mean?"
                             if explain == "en" else
                             f"Wiederholung, Tag {item['day']}: Was bedeutet „{item['word']}“?"
                             if explain == "de" else
                             f"पुनरावृत्ति, दिन {item['day']}: “{item['word']}” का अर्थ क्या है?"),
                "options": [item["translation"], *[
                    previous["translation"] for previous in pool[-6:]
                    if previous["translation"] != item["translation"]
                ][:2]],
                "answerIndex": 0,
                "explanation": item["translation"],
            }
            for item in (pool[-6], pool[-4], pool[-1], pool[-2], pool[-3])
        ]
    if day % 30 == 0:
        record["reviewTest"] = [
            {
                "question": (f"Review Day {item['day']}: translate “{item['sentence']}”."
                             if explain == "en" else
                             f"Test, Tag {item['day']}: Übersetze „{item['sentence']}“."
                             if explain == "de" else
                             f"परीक्षण, दिन {item['day']}: “{item['sentence']}” का अनुवाद करें।"),
                "options": [item["sentenceTranslation"], *[
                    previous["sentenceTranslation"] for previous in pool[-10:]
                    if previous["sentenceTranslation"] != item["sentenceTranslation"]
                ][:2]],
                "answerIndex": 0,
                "explanation": item["sentenceTranslation"],
            }
            for item in pool[-10:]
        ]
    return record


def main():
    english_german = json.loads((ROOT / "lessons.json").read_text(encoding="utf-8"))
    hindi_english = json.loads((ROOT / "lessons-hindi.json").read_text(encoding="utf-8"))
    sentences = json.loads((ROOT / "daily-use-sentences.json").read_text(encoding="utf-8"))
    sources = {}
    for day in range(1, 366):
        en = english_german[day - 1]
        hi = hindi_english[day - 1]
        daily = sentences[day - 1]
        sources[day] = {
            "en": en, "hi": hi,
            "word_en": en["word"],
            "word_de": en["germanMeaning"],
            "word_hi": hi["hindiMeaning"],
            "sentence_en": daily["sentence"],
            "sentence_de": daily["german"],
            "sentence_hi": hi["sentenceHindi"],
        }
        en["_dailyIpa"] = daily["ipa"]
        en["_dailyGermanPhonetic"] = daily["germanPhonetic"]
        en["_dailyAlternatives"] = daily["alternatives"]
        en["_dailyDialogue"] = daily["dialogue"]

    for course in COURSES:
        output = ROOT / f"lessons-{course}.json"
        pool = []
        with output.open("w", encoding="utf-8") as file:
            file.write("[\n")
            for batch_start in range(1, 366, 30):
                batch_end = min(365, batch_start + 29)
                chunk = []
                for day in range(batch_start, batch_end + 1):
                    source = sources[day]
                    chunk.append(build_record(
                        course, day, source["word_en"], source["word_de"], source["word_hi"],
                        source["sentence_en"], source["sentence_de"], source["sentence_hi"],
                        source["en"], source["hi"], pool,
                    ))
                    pool.append(chunk[-1])
                for record_index, record in enumerate(chunk):
                    if pool[0]["day"] != 1 or record["day"] != len(pool) - len(chunk) + record_index + 1:
                        raise ValueError(f"Unexpected day ordering for {course}: {record['day']}")
                    if record["day"] > 1:
                        file.write(",\n")
                    file.write("  " + json.dumps(record, ensure_ascii=False))
            file.write("\n]\n")
        print(f"Wrote {len(pool)} lessons to {output.name} in 30-day batches.")


if __name__ == "__main__":
    main()
