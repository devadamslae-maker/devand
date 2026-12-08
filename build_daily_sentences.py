import json
import re
from pathlib import Path

import cmudict

LEVELS = [(1, 70, "A1"), (71, 140, "A2"), (141, 210, "B1"), (211, 270, "B2"), (271, 320, "C1"), (321, 365, "C2")]

ARPABET = {
    "AA": "ɑ", "AE": "æ", "AH": "ʌ", "AO": "ɔ", "AW": "aʊ", "AY": "aɪ", "EH": "ɛ",
    "ER": "ɝ", "EY": "eɪ", "IH": "ɪ", "IY": "i", "OW": "oʊ", "OY": "ɔɪ", "UH": "ʊ",
    "UW": "u", "B": "b", "CH": "tʃ", "D": "d", "DH": "ð", "F": "f", "G": "ɡ", "HH": "h",
    "JH": "dʒ", "K": "k", "L": "l", "M": "m", "N": "n", "NG": "ŋ", "P": "p", "R": "ɹ",
    "S": "s", "SH": "ʃ", "T": "t", "TH": "θ", "V": "v", "W": "w", "Y": "j", "Z": "z", "ZH": "ʒ",
}
EASY = {
    "AA": ("a", "A"), "AE": ("ä", "Ä"), "AH": ("a", "A"), "AO": ("o", "O"), "AW": ("au", "AU"),
    "AY": ("ai", "AI"), "EH": ("e", "E"), "ER": ("ör", "ÖR"), "EY": ("ei", "EI"), "IH": ("i", "I"),
    "IY": ("ii", "II"), "OW": ("ou", "OU"), "OY": ("oi", "OI"), "UH": ("u", "U"), "UW": ("uu", "UU"),
    "B": ("b", "b"), "CH": ("tsch", "tsch"), "D": ("d", "d"), "DH": ("dh", "dh"), "F": ("f", "f"),
    "G": ("g", "g"), "HH": ("h", "h"), "JH": ("dsch", "dsch"), "K": ("k", "k"), "L": ("l", "l"),
    "M": ("m", "m"), "N": ("n", "n"), "NG": ("ng", "ng"), "P": ("p", "p"), "R": ("r", "r"),
    "S": ("s", "s"), "SH": ("sch", "sch"), "T": ("t", "t"), "TH": ("th", "th"), "V": ("w", "w"),
    "W": ("w", "w"), "Y": ("j", "j"), "Z": ("s", "s"), "ZH": ("sch", "sch"),
}
PRONUNCIATIONS = cmudict.dict()
MISTAKES = {
    "A1": [
        'Common mistake: “How you say …?” leaves out the helping verb. Ask “How do you say …?”',
        'Common mistake: German speakers may say “I listened the word”. Use “I heard the word”.',
        'Common mistake: “Could you use …?” is followed by a noun or “in a sentence”, not “using”.',
        'Common mistake: with a pronoun, say “I wrote it down”, not “I wrote down it”.',
    ],
    "A2": [
        'Common mistake: “Explain me” copies German word order. Say “Explain it to me” or “explain what it means”.',
        'Common mistake: say “how to use it”, not “how use it”. Keep “to” before the verb.',
        'Common mistake: “I heard” is the simple past; do not say “I heared”.',
        'Common mistake: “look up a word” means search for its meaning; “look for” means search for the thing itself.',
    ],
    "B1": [
        'Common mistake: “I came acrossed …” adds an unnecessary -ed. “Came across” is already the past form.',
        'Common mistake: use “in an email” for the medium and “to my manager” for the recipient.',
        'Common mistake: say “discuss the topic”, not “discuss about the topic”.',
        'Common mistake: “look up” is a separable phrasal verb: “look the word up” or “look up the word”.',
    ],
    "B2": [
        'Common mistake: “depends of” is a direct translation of German “abhängen von”. The English collocation is “depends on”.',
        'Common mistake: “clarify” takes a point or meaning as its object; say “clarify what we mean”, not “clarify us”.',
        'Common mistake: say “identify an issue as important”, not “identify about an issue”.',
        'Common mistake: “address an issue” means deal with it; do not add “about” after “address”.',
    ],
    "C1": [
        'Common mistake: “clarify me” is not the usual construction. Say “clarify this for me” or “clarify what you mean”.',
        'Common mistake: “distinguish A from B” is the standard pattern; avoid “distinguish between A from B”.',
        'Common mistake: do not translate “interpret differently” as “interpret other”; use the adverb “differently”.',
        'Common mistake: “capture an issue” is figurative here and means represent it fully, not literally seize it.',
    ],
    "C2": [
        'Common mistake: “I am not convinced” is a tactful way to express doubt; it is less confrontational than “you are wrong”.',
        'Common mistake: “nuance” means a subtle shade of meaning, not simply the main definition.',
        'Common mistake: “for the sake of precision” is a set phrase; do not replace “sake” with “reason”.',
        'Common mistake: “emphasis” is the focus or importance placed on a point, not the same as “stress” in every context.',
    ],
}
KEYWORDS = {
    "A1": [("say", "sagen"), ("hear", "hören"), ("use", "verwenden"), ("write down", "aufschreiben")],
    "A2": [("explain", "erklären"), ("use", "verwenden"), ("hear", "hören"), ("look up", "nachschlagen")],
    "B1": [("come across", "auf etwas stoßen"), ("email", "E-Mail"), ("discuss", "besprechen"), ("look up", "nachschlagen")],
    "B2": [("context", "Kontext"), ("clarify", "klären"), ("issue", "Thema"), ("address", "angehen")],
    "C1": [("clarify", "präzisieren"), ("distinguish", "unterscheiden"), ("interpret", "interpretieren"), ("capture", "erfassen")],
    "C2": [("convinced", "überzeugt"), ("nuance", "Nuance"), ("precision", "Genauigkeit"), ("emphasis", "Betonung")],
}
USAGE = {
    "A1": [
        "Use this question when asking for a translation.",
        "Use this when talking about a word you heard in an everyday place.",
        "Use this when asking someone for an example.",
        "Use this when making a note of new vocabulary.",
    ],
    "A2": [
        "Use this polite question when you need an explanation.",
        "Use this when asking how a word works in a sentence.",
        "Use this when describing something you heard while travelling.",
        "Use this when explaining that you checked a word's meaning.",
    ],
    "B1": [
        "Use this when talking about a word you found while reading.",
        "Use this when describing your word choice in a work email.",
        "Use this when reporting what came up in a meeting.",
        "Use this when describing a final check before sending a report.",
    ],
    "B2": [
        "Use this when explaining why context matters to meaning.",
        "Use this when asking a group to agree on a definition before deciding.",
        "Use this when summarizing the main concern in a report.",
        "Use this to acknowledge someone's point and then raise an unresolved issue.",
    ],
    "C1": [
        "Use this tactful, formal question to ask for a precise explanation.",
        "Use this when carefully separating one concept from a related one.",
        "Use this to express a considered difference in interpretation.",
        "Use this when evaluating whether a term expresses an issue fully.",
    ],
    "C2": [
        "Use this tactful expression to signal a reservation about word choice.",
        "Use this when drawing attention to a subtle shade of meaning.",
        "Use this formal phrase when choosing a precise description.",
        "Use this when explaining how word choice subtly affects an argument.",
    ],
}
TONE = {
    "A1": ["neutral", "neutral", "neutral", "neutral"],
    "A2": ["neutral", "neutral", "neutral", "neutral"],
    "B1": ["neutral", "formal", "neutral", "formal"],
    "B2": ["neutral", "neutral", "formal", "neutral"],
    "C1": ["formal", "formal", "formal", "formal"],
    "C2": ["formal", "formal", "formal", "formal"],
}
DIALOGUE_REPLIES = {
    "A1": [
        ("It means “{meaning}”.", "Es bedeutet „{meaning}“."),
        ("That is a useful word to know.", "Das ist ein nützliches Wort."),
        ("Sure—let's practise it together.", "Gern, lass uns das gemeinsam üben."),
        ("Good idea. Reviewing it later will help.", "Gute Idee. Es hilft, das Wort später zu wiederholen."),
    ],
    "A2": [
        ("It means “{meaning}”.", "Es bedeutet „{meaning}“."),
        ("Let's try it in an example.", "Lass es uns in einem Beispiel versuchen."),
        ("What was the whole sentence?", "Wie lautete der ganze Satz?"),
        ("A dictionary can help you check the meaning.", "Ein Wörterbuch hilft dir, die Bedeutung nachzuschlagen."),
    ],
    "B1": [
        ("What did the writer mean by it?", "Was meinte der Verfasser damit?"),
        ("That sounds clear in the email.", "Das klingt in der E-Mail klar."),
        ("Was there anything else on the agenda?", "Stand noch etwas anderes auf der Tagesordnung?"),
        ("Good idea; it's worth checking before you send it.", "Gute Idee; es lohnt sich, das vor dem Absenden zu überprüfen."),
    ],
    "B2": [
        ("Agreed—the surrounding text matters.", "Einverstanden – der umgebende Text ist wichtig."),
        ("That should help us make a consistent decision.", "Das sollte uns helfen, eine einheitliche Entscheidung zu treffen."),
        ("Let's make sure we deal with it in the final draft.", "Stellen wir sicher, dass wir es im endgültigen Entwurf behandeln."),
        ("I agree; let's decide who will take it forward.", "Ich stimme zu; legen wir fest, wer sich darum kümmert."),
    ],
    "C1": [
        ("Certainly. I am referring to its narrower legal meaning.", "Gern. Ich beziehe mich auf die engere rechtliche Bedeutung."),
        ("Exactly; the distinction is important here.", "Genau; die Unterscheidung ist hier wichtig."),
        ("That is a reasonable interpretation as well.", "Das ist ebenfalls eine vertretbare Interpretation."),
        ("Then perhaps we should define the term more carefully.", "Dann sollten wir den Begriff vielleicht genauer definieren."),
    ],
    "C2": [
        ("I see what you mean; another term may serve us better.", "Ich verstehe, was Sie meinen; ein anderer Begriff passt möglicherweise besser."),
        ("Yes, and that nuance changes the tone considerably.", "Ja, und diese Nuance verändert den Ton erheblich."),
        ("That phrasing is precise without being overly technical.", "Diese Formulierung ist präzise, ohne übermäßig technisch zu sein."),
        ("Quite so; the emphasis changes how the claim is received.", "In der Tat; die Betonung verändert, wie die Aussage aufgenommen wird."),
    ],
}

# Each level rotates through varied, everyday contexts and sentence structures.
SCENARIOS = {
    "A1": [
        ('How do you say “{word}” in German?', 'Wie sagt man „{word}“ auf Deutsch?',
         'What does “{word}” mean?', 'Was bedeutet „{word}“?',
         'Could you use “{word}” in a sentence?', 'Könntest du „{word}“ in einem Satz verwenden?'),
        ('I heard “{word}” at the market today.', 'Ich habe heute auf dem Markt „{word}“ gehört.',
         'Someone said “{word}” when we were at the market.', 'Jemand hat „{word}“ gesagt, als wir auf dem Markt waren.',
         'I heard someone use “{word}” this morning.', 'Ich habe heute Morgen gehört, wie jemand „{word}“ verwendet hat.'),
        ('Could you use “{word}” in a short sentence?', 'Könntest du „{word}“ in einem kurzen Satz verwenden?',
         'Can you give me an example with “{word}”?', 'Kannst du mir ein Beispiel mit „{word}“ geben?',
         'How do I use “{word}” here?', 'Wie verwende ich „{word}“ hier?'),
        ('I wrote “{word}” down so I can remember it.', 'Ich habe „{word}“ aufgeschrieben, damit ich es mir merken kann.',
         'I put “{word}” in my vocabulary notebook.', 'Ich habe „{word}“ in mein Vokabelheft geschrieben.',
         'I noted down “{word}” for later.', 'Ich habe mir „{word}“ für später notiert.'),
    ],
    "A2": [
        ('Could you explain what “{word}” means?', 'Könntest du erklären, was „{word}“ bedeutet?',
         'Can you tell me what “{word}” means?', 'Kannst du mir sagen, was „{word}“ bedeutet?',
         'Would you explain the meaning of “{word}”?', 'Würdest du die Bedeutung von „{word}“ erklären?'),
        ('I am not sure how to use “{word}” in a sentence.', 'Ich bin mir nicht sicher, wie ich „{word}“ in einem Satz verwende.',
         'I do not know how to use “{word}” yet.', 'Ich weiß noch nicht, wie ich „{word}“ verwende.',
         'Could you show me how “{word}” is used?', 'Könntest du mir zeigen, wie „{word}“ verwendet wird?'),
        ('I heard “{word}” on the bus this morning.', 'Ich habe „{word}“ heute Morgen im Bus gehört.',
         'Someone used “{word}” during the journey.', 'Jemand hat „{word}“ während der Fahrt verwendet.',
         'I heard the word “{word}” while I was travelling.', 'Ich habe das Wort „{word}“ unterwegs gehört.'),
        ('I looked up “{word}” after our conversation.', 'Ich habe „{word}“ nach unserem Gespräch nachgeschlagen.',
         'I checked the meaning of “{word}” later.', 'Ich habe die Bedeutung von „{word}“ später nachgeschaut.',
         'I searched for “{word}” when I got home.', 'Ich habe zu Hause nach „{word}“ gesucht.'),
    ],
    "B1": [
        ('I came across “{word}” in an article today.', 'Ich bin heute in einem Artikel auf „{word}“ gestoßen.',
         'I found “{word}” in an article I was reading.', 'Ich habe „{word}“ in einem Artikel gefunden, den ich gerade gelesen habe.',
         'I noticed the word “{word}” in today’s news.', 'Mir ist das Wort „{word}“ heute in den Nachrichten aufgefallen.'),
        ('I used “{word}” in an email to my manager.', 'Ich habe „{word}“ in einer E-Mail an meine Führungskraft verwendet.',
         'I included “{word}” in my email to the team.', 'Ich habe „{word}“ in meine E-Mail an das Team aufgenommen.',
         'I chose “{word}” for the message I sent at work.', 'Ich habe „{word}“ für die Nachricht gewählt, die ich bei der Arbeit verschickt habe.'),
        ('We discussed “{word}” during this morning’s meeting.', 'Wir haben „{word}“ in der heutigen Morgenbesprechung besprochen.',
         'The team talked about “{word}” at the meeting.', 'Das Team hat das Thema „{word}“ in der Besprechung diskutiert.',
         '“{word}” came up in our meeting today.', '„{word}“ kam heute in unserer Besprechung zur Sprache.'),
        ('I had to look up “{word}” before I sent the report.', 'Ich musste „{word}“ nachschlagen, bevor ich den Bericht verschickt habe.',
         'I checked “{word}” before finishing my report.', 'Ich habe „{word}“ überprüft, bevor ich meinen Bericht fertiggestellt habe.',
         'I made sure I understood “{word}” before the call.', 'Ich habe sichergestellt, dass ich „{word}“ vor dem Anruf verstanden habe.'),
    ],
    "B2": [
        ('The meaning of “{word}” depends on the context.', 'Die Bedeutung von „{word}“ hängt vom Kontext ab.',
         '“{word}” can mean different things in different contexts.', '„{word}“ kann in verschiedenen Zusammenhängen Unterschiedliches bedeuten.',
         'You have to consider the context when interpreting “{word}”.', 'Bei der Interpretation von „{word}“ muss man den Kontext berücksichtigen.'),
        ('We should clarify “{word}” before making a decision.', 'Wir sollten „{word}“ klären, bevor wir eine Entscheidung treffen.',
         'Let’s define what we mean by “{word}” before we decide.', 'Lass uns festlegen, was wir mit „{word}“ meinen, bevor wir entscheiden.',
         'We need to agree on the meaning of “{word}” first.', 'Wir müssen uns zuerst auf die Bedeutung von „{word}“ einigen.'),
        ('The report identifies “{word}” as a key issue.', 'Der Bericht bezeichnet „{word}“ als ein zentrales Thema.',
         '“{word}” is one of the main points in the report.', '„{word}“ ist einer der Hauptpunkte des Berichts.',
         'The report draws attention to “{word}”.', 'Der Bericht lenkt die Aufmerksamkeit auf „{word}“.'),
        ('I see your point, but we still need to address “{word}”.', 'Ich verstehe deinen Standpunkt, aber wir müssen „{word}“ trotzdem noch angehen.',
         'That is a fair point; however, “{word}” remains unresolved.', 'Das ist ein berechtigter Einwand; „{word}“ ist jedoch weiterhin ungeklärt.',
         'I agree with part of your argument, although “{word}” needs attention.', 'Ich stimme einem Teil deiner Argumentation zu, auch wenn „{word}“ noch berücksichtigt werden muss.'),
    ],
    "C1": [
        ('Could you clarify what you mean by “{word}”?', 'Könnten Sie präzisieren, was Sie mit „{word}“ meinen?',
         'Would you mind clarifying how you are using “{word}”?', 'Wären Sie so freundlich zu erläutern, wie Sie „{word}“ verwenden?',
         'Could you be more specific about “{word}”?', 'Könnten Sie „{word}“ genauer erläutern?'),
        ('We should distinguish “{word}” from its closest equivalent.', 'Wir sollten „{word}“ von seinem ähnlichsten Gegenstück unterscheiden.',
         'It is important to distinguish “{word}” from a related concept.', 'Es ist wichtig, „{word}“ von einem verwandten Konzept abzugrenzen.',
         '“{word}” should not be confused with a similar term.', '„{word}“ sollte nicht mit einem ähnlichen Begriff verwechselt werden.'),
        ('In this context, I would interpret “{word}” somewhat differently.', 'In diesem Zusammenhang würde ich „{word}“ etwas anders interpretieren.',
         'My interpretation of “{word}” differs slightly in this case.', 'Meine Interpretation von „{word}“ weicht in diesem Fall leicht ab.',
         'Here, “{word}” seems to carry a different implication.', 'Hier scheint „{word}“ eine andere Bedeutung anzunehmen.'),
        ('The term “{word}” may not fully capture the issue.', 'Der Begriff „{word}“ erfasst das Problem möglicherweise nicht vollständig.',
         '“{word}” does not quite convey the distinction we need.', '„{word}“ bringt die Unterscheidung, die wir benötigen, nicht ganz zum Ausdruck.',
         'We may need a more precise term than “{word}”.', 'Möglicherweise brauchen wir einen präziseren Begriff als „{word}“.'),
    ],
    "C2": [
        ('I am not convinced “{word}” is quite the right term here.', 'Ich bin nicht überzeugt, dass „{word}“ hier ganz der passende Begriff ist.',
         'I am not sure “{word}” is the most precise choice in this context.', 'Ich bin mir nicht sicher, ob „{word}“ in diesem Zusammenhang die präziseste Wahl ist.',
         '“{word}” may not be the best fit for what we are trying to express.', '„{word}“ passt möglicherweise nicht optimal zu dem, was wir ausdrücken möchten.'),
        ('The word “{word}” carries a nuance that can easily be overlooked.', 'Das Wort „{word}“ trägt eine Nuance in sich, die leicht übersehen werden kann.',
         'There is a subtle implication in the word “{word}”.', 'Das Wort „{word}“ hat eine subtile Nebenbedeutung.',
         '“{word}” conveys more than its literal meaning.', '„{word}“ vermittelt mehr als seine wörtliche Bedeutung.'),
        ('For the sake of precision, I would describe this as “{word}”.', 'Der Genauigkeit halber würde ich dies als „{word}“ bezeichnen.',
         'A more exact description would be “{word}”.', 'Eine genauere Beschreibung wäre „{word}“.',
         'To be precise, “{word}” is the term I would use.', 'Genau genommen würde ich den Begriff „{word}“ verwenden.'),
        ('The choice of “{word}” subtly shifts the emphasis of the argument.', 'Die Wahl von „{word}“ verschiebt die Gewichtung der Argumentation auf subtile Weise.',
         'Using “{word}” changes the tone slightly, though the meaning remains clear.', 'Die Verwendung von „{word}“ verändert den Ton leicht, obwohl die Bedeutung klar bleibt.',
         '“{word}” lends the argument a subtly different tone.', '„{word}“ verleiht der Argumentation einen subtil anderen Ton.'),
    ],
}

BRITISH = {"neighbor": "neighbour", "neighborhood": "neighbourhood", "behavior": "behaviour"}


def pronunciation(sentence):
    ipa_words, easy_words = [], []
    normalized_sentence = sentence.replace("’", "'")
    for token in re.findall(r"[A-Za-z]+(?:'[A-Za-z]+)?|[.,?!;:]", normalized_sentence):
        if token in ".,?!;:":
            ipa_words[-1] += token
            easy_words[-1] += token
            continue
        pronunciations = PRONUNCIATIONS.get(token.lower())
        if pronunciations is None:
            raise ValueError(f"No pronunciation is available for {token!r} in {sentence!r}.")
        phones = pronunciations[0]
        ipa, easy = [], []
        for phone in phones:
            base = re.sub(r"\d$", "", phone)
            stress = phone[-1] if phone[-1].isdigit() else "0"
            symbol = "ə" if base == "AH" and stress == "0" else "ɚ" if base == "ER" and stress == "0" else ARPABET[base]
            if stress == "1":
                ipa.append("ˈ")
            elif stress == "2":
                ipa.append("ˌ")
            ipa.append(symbol)
            normal, stressed = EASY[base]
            easy.append(stressed if stress in ("1", "2") and base in {
                "AA", "AE", "AH", "AO", "AW", "AY", "EH", "ER", "EY", "IH", "IY", "OW", "OY", "UH", "UW"
            } else normal)
        ipa_words.append("".join(ipa))
        easy_words.append("".join(easy))
    return f"/{' '.join(ipa_words)}/", " ".join(easy_words)


def pronunciation_tip(sentence):
    words = re.findall(r"[a-z]+", sentence.lower())
    if any(word.startswith("th") for word in words):
        return 'For “th”, place your tongue lightly between your teeth; do not replace it with /s/ or /z/.'
    if any(word.startswith("w") for word in words):
        return 'For English “w”, round your lips; do not use the German /v/ sound.'
    if any("r" in word for word in words):
        return 'Keep the American English r smooth and unrolled; the tongue tip should not tap the roof of your mouth.'
    if any(word.startswith("h") for word in words):
        return 'Give the h a light breath; do not drop it or replace it with a strong German ch.'
    return 'Link the words smoothly, then give the main content word a little more stress than “a”, “the”, and other small grammar words.'


def first_month_reply(sentence):
    normalized = sentence.lower()
    if "thank you" in normalized:
        return "You're welcome.", "Gern geschehen."
    if "please" in normalized or normalized.startswith("could you"):
        return "Of course.", "Natürlich."
    if normalized.startswith(("hello", "good morning", "hi")):
        return "Hi! Nice to meet you.", "Hallo! Schön, dich kennenzulernen."
    if "question" in normalized:
        return "Of course. What would you like to know?", "Natürlich. Was möchtest du wissen?"
    if "weather" in normalized:
        return "I hope it stays that way.", "Ich hoffe, das bleibt so."
    return "That sounds good.", "Das klingt gut."


def quiz_question(question, correct, distractors, seed):
    options = [correct, *[
        option for option in dict.fromkeys(distractors)
        if option != correct
    ][:3]]
    shift = seed % len(options)
    options = options[shift:] + options[:shift]
    return {
        "question": question,
        "options": options,
        "answerIndex": options.index(correct),
        "explanation": correct,
    }


def build():
    lessons = json.loads(Path("lessons.json").read_text(encoding="utf-8"))
    rows = json.loads(Path("daily-use-sentences.json").read_text(encoding="utf-8"))
    for row, lesson in zip(rows, lessons):
        day = row["day"]
        level = next(level for start, end, level in LEVELS if start <= day <= end)
        level_start = next(start for start, _, name in LEVELS if start <= day and name == level)
        slot = (day - level_start) % 4
        word = lesson["word"]
        if day <= 30:
            sentence = lesson["examples"][0]["sentence"]
            german = lesson["examples"][0]["german"]
            if day == 30:
                sentence = "I practice English every day."
        else:
            scenario = SCENARIOS[level][slot]
            sentence = scenario[0].format(word=word)
            german = scenario[1].format(word=word)
            row["alternatives"] = [
                {"sentence": scenario[index].format(word=word), "german": scenario[index + 1].format(word=word)}
                for index in (2, 4)
            ]
        meaning = lesson["germanMeaning"]
        row["keyWords"] = [{"word": word, "meaning": meaning}]
        if day > 30:
            row["keyWords"].append({"word": KEYWORDS[level][slot][0], "meaning": KEYWORDS[level][slot][1]})
        row["usage"] = USAGE[level][slot] if day > 30 else "Use this natural sentence in an everyday conversation."
        row["tone"] = TONE[level][slot] if day > 30 else "neutral"
        reply, reply_german = (
            first_month_reply(sentence) if day <= 30 else DIALOGUE_REPLIES[level][slot]
        )
        reply = reply.format(meaning=meaning)
        reply_german = reply_german.format(meaning=meaning)
        row.update({
            "level": level,
            "sentence": sentence,
            "german": german,
            "ipa": pronunciation(sentence)[0],
            "germanPhonetic": pronunciation(sentence)[1],
            "pronunciationTip": pronunciation_tip(sentence),
            "commonMistake": MISTAKES[level][slot] if day > 30 else "Avoid translating the sentence word for word from German; follow the English word order shown here.",
            "dialogue": [
                {"speaker": "A", "sentence": sentence, "german": german},
                {"speaker": "B", "sentence": reply, "german": reply_german},
            ],
        })
        row["dayType"] = (
            "revision-and-review-test" if day % 7 == 0 and day % 30 == 0
            else "review-test" if day % 30 == 0
            else "revision-day" if day % 7 == 0
            else "daily"
        )
        if word in BRITISH:
            row["britishAlternative"] = {"word": BRITISH[word], "note": f"British English spelling of “{word}”."}
        elif day == 30:
            row["britishAlternative"] = {
                "word": "practise",
                "note": "British English verb spelling; American English uses “practice” for both the noun and verb.",
            }

    for row in rows:
        day = row["day"]
        if day % 7 == 0:
            review_days = list(range(max(1, day - 6), day))
            revisit_days = [day - 7 if day > 7 else 1, day - 14 if day > 14 else 2]
            reviewed = [rows[n - 1] for n in review_days]
            revisited = [rows[n - 1] for n in revisit_days]
            row["reviewedDays"] = review_days
            row["revisitedDays"] = revisit_days
            row["reviewSentences"] = [
                {"day": item["day"], "sentence": item["sentence"], "german": item["german"]}
                for item in reviewed
            ]
            row["revisitedSentences"] = [
                {"day": item["day"], "sentence": item["sentence"], "german": item["german"]}
                for item in revisited
            ]
            row["revisionQuiz"] = []
            for item in (reviewed[0], reviewed[2], reviewed[-1]):
                wrong = list(dict.fromkeys(
                    prior["german"] for prior in reviewed if prior["german"] != item["german"]
                ))[:2]
                row["revisionQuiz"].append(quiz_question(
                    f'Translate this sentence into German: {item["sentence"]}',
                    item["german"], wrong, day + item["day"],
                ))
            for item in revisited:
                wrong_sentences = [
                    prior["sentence"] for prior in rows[:day - 1]
                    if prior["day"] not in revisit_days and prior["sentence"] != item["sentence"]
                ][:2]
                row["revisionQuiz"].append(quiz_question(
                    f'Which sentence did you practise on Day {item["day"]}?',
                    item["sentence"], wrong_sentences, day + item["day"],
                ))
        if day % 30 == 0:
            row["reviewQuestions"] = []
            for prior in rows[day - 11:day - 1]:
                wrong = list(dict.fromkeys(
                    candidate["german"] for candidate in rows[:day - 1] if candidate["german"] != prior["german"]
                ))[-3:]
                row["reviewQuestions"].append(quiz_question(
                    f'Translate this sentence into German: {prior["sentence"]}',
                    prior["german"], wrong, day + prior["day"],
                ))
    Path("daily-use-sentences.json").write_text(json.dumps(rows, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Updated {len(rows)} distinct daily-use sentences.")


if __name__ == "__main__":
    build()
