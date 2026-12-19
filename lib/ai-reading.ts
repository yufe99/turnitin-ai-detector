// The per-paragraph AI-writing reading that runs in the visitor's browser.
// Pure, deterministic functions: the same text always gives the same numbers,
// which is what lets two runs on the same draft be compared.
//
// It is an independent reading, not a model of any other detector's output.
// Each paragraph is scored on measurable properties of its wording:
//   - how densely it uses connectives (however, therefore, moreover ...)
//   - how uniform its sentence lengths are
//   - how often it uses list-and-contrast frames ("not only ... but also",
//     "various factors", "plays a crucial role", "it is important to note")
//   - how few specifics it carries (numbers, names, dates, quotations)
// The four contribute in fixed weights, so the number can be explained.

export type SignalName =
  | "Connective density"
  | "Sentence-length uniformity"
  | "List-and-contrast frames"
  | "General claims, few specifics";

export type Signal = {
  name: SignalName;
  /** Share of the paragraph's score this signal is responsible for, 0-1. */
  weight: number;
  /** What the signal measured, in words a writer can check. */
  detail: string;
};

export type ParagraphReading = {
  index: number;
  score: number;
  words: number;
  sentences: number;
  signals: Signal[];
  revision: string;
  text: string;
};

export type DraftReading = {
  score: number;
  words: number;
  paragraphs: ParagraphReading[];
};

const CONNECTIVES = [
  "however",
  "moreover",
  "furthermore",
  "therefore",
  "thus",
  "additionally",
  "consequently",
  "in addition",
  "nevertheless",
  "nonetheless",
  "overall",
  "in conclusion",
  "ultimately",
  "firstly",
  "secondly",
  "finally",
  "similarly",
  "likewise",
  "in summary",
  "on the whole",
];

const FRAMES = [
  "not only",
  "but also",
  "on the one hand",
  "on the other hand",
  "various",
  "a range of",
  "a number of",
  "as well as",
  "plays a role",
  "played a role",
  "plays a key role",
  "plays a crucial role",
  "plays a significant role",
  "play a role",
  "play a key role",
  "play a crucial role",
  "it is important to note",
  "it is worth noting",
  "in order to",
  "the fact that",
  "in today's",
  "in the modern",
  "complex and multifaceted",
  "further research is necessary",
  "continue to develop",
  "significant impact",
  "wide range",
  "ever-evolving",
  "delve into",
  "navigate the",
  "underscores",
  "fosters",
  "landscape of",
];

const GENERIC_PHRASES = [
  "it is important to note",
  "it is worth noting",
  "complex and multifaceted",
  "further research is necessary",
  "plays a role",
  "play a role",
  "plays a crucial role",
  "plays a key role",
  "in order to",
  "various factors",
  "many challenges",
  "wide range",
  "significant impact",
  "in today's",
  "the realm of",
  "the landscape of",
  "a deeper understanding",
];

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Count non-overlapping, case-insensitive occurrences of any phrase. */
function countPhrases(text: string, phrases: string[]): number {
  let total = 0;
  for (const phrase of phrases) {
    const re = new RegExp(`\\b${escapeRegExp(phrase)}\\b`, "gi");
    const found = text.match(re);
    if (found) total += found.length;
  }
  return total;
}

export function splitParagraphs(draft: string): string[] {
  const normalised = draft.replace(/\r\n?/g, "\n");
  let blocks = normalised
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter((block) => block.length > 0);
  if (blocks.length === 1) {
    // A draft pasted one paragraph per line still has paragraphs.
    const lines = normalised
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line.length > 0);
    if (lines.length > 1 && lines.every((line) => line.split(/\s+/).length >= 8)) {
      blocks = lines;
    }
  }
  return blocks;
}

function splitSentences(paragraph: string): string[] {
  return paragraph
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length > 0);
}

function words(paragraph: string): string[] {
  return paragraph.split(/\s+/).filter((word) => word.length > 0);
}

/** Numbers, capitalised words that are not sentence openings, quotations, years. */
function countSpecifics(sentences: string[]): number {
  let specifics = 0;
  for (const sentence of sentences) {
    specifics += (sentence.match(/\b\d[\d,.%-]*/g) ?? []).length;
    if (/["“”]/.test(sentence)) specifics += 1;
    if (/\b(19|20)\d{2}\b/.test(sentence)) specifics += 1;
    const tokens = sentence.replace(/^[^A-Za-z]+/, "").split(/\s+/).slice(1);
    for (const token of tokens) {
      if (/^[A-Z][a-z]{2,}$/.test(token)) specifics += 1;
    }
  }
  return specifics;
}

function scoreParagraph(index: number, text: string): ParagraphReading {
  const sentenceList = splitSentences(text);
  const wordList = words(text);
  const sentenceCount = Math.max(sentenceList.length, 1);
  const wordCount = Math.max(wordList.length, 1);

  const lengths = sentenceList.map((sentence) => words(sentence).length);
  const mean = lengths.reduce((sum, value) => sum + value, 0) / sentenceCount;
  const variance =
    lengths.reduce((sum, value) => sum + (value - mean) ** 2, 0) / sentenceCount;
  const sd = Math.sqrt(variance);
  const uniformity = clamp(1 - sd / Math.max(mean, 1), 0, 1);

  const connectives = countPhrases(text, CONNECTIVES);
  const connectiveDensity = connectives / sentenceCount;

  const frames = countPhrases(text, FRAMES);
  const framesPer100 = (frames / wordCount) * 100;

  const specifics = countSpecifics(sentenceList);
  const specificsPer100 = (specifics / wordCount) * 100;

  const connectiveScore = clamp(connectiveDensity / 0.5, 0, 1);
  const uniformityScore = clamp((uniformity - 0.2) / 0.6, 0, 1);
  const frameScore = clamp(framesPer100 / 3, 0, 1);
  const specificityScore = clamp(specificsPer100 / 4, 0, 1);
  const vaguenessScore = 1 - specificityScore;

  const contributions: Signal[] = [
    {
      name: "Connective density",
      weight: connectiveScore * 0.3,
      detail:
        connectives === 0
          ? "no linking phrases such as however or therefore"
          : `${connectives} linking ${connectives === 1 ? "phrase" : "phrases"} (however, therefore, moreover) across ${sentenceCount} ${sentenceCount === 1 ? "sentence" : "sentences"}`,
    },
    {
      name: "Sentence-length uniformity",
      weight: uniformityScore * 0.25,
      detail: `sentences run ${Math.round(mean)} words on average and vary by about ${Math.round(sd)}`,
    },
    {
      name: "List-and-contrast frames",
      weight: frameScore * 0.25,
      detail:
        frames === 0
          ? "no list-and-contrast frames"
          : `${frames} frame${frames === 1 ? "" : "s"} of the kind generated text leans on (various factors, plays a crucial role, it is important to note)`,
    },
    {
      name: "General claims, few specifics",
      weight: vaguenessScore * 0.2,
      detail:
        specifics === 0
          ? "no names, numbers, dates or quotations"
          : `${specifics} specific${specifics === 1 ? "" : "s"} (names, numbers, dates, quotations) in ${wordCount} words`,
    },
  ];

  const raw =
    0.3 * connectiveScore +
    0.25 * uniformityScore +
    0.25 * frameScore +
    0.2 * vaguenessScore;
  const score = Math.round(clamp(raw * 100, 3, 97));

  const top = [...contributions].sort((a, b) => b.weight - a.weight);
  const signals: Signal[] = top
    .filter((signal, position) => signal.weight > 0.02 || position < 2)
    .slice(0, 3);

  return {
    index,
    score,
    words: wordList.length,
    sentences: sentenceList.length,
    signals,
    revision: suggestRevision(text, sentenceList, top[0]),
    text,
  };
}

function suggestRevision(
  text: string,
  sentences: string[],
  leading: Signal | undefined,
): string {
  const lower = text.toLowerCase();
  const generic = GENERIC_PHRASES.find((phrase) => lower.includes(phrase));
  const first = sentences[0] ?? text;
  const opening = first.split(/[,;:]/)[0].trim();
  const openingHead =
    opening.length > 4 && opening.length < 90 ? opening : first.slice(0, 70).trim();

  if (generic) {
    return `Rewrite the sentence that says “${generic}” as one fact: what happened, to whom, and when. Then cut “${openingHead}” into two sentences and put the detail only you could give — a date, a name or a number — in the second.`;
  }
  if (leading?.name === "Sentence-length uniformity") {
    return `Break the even rhythm: cut “${openingHead}” into two sentences of different lengths, and give one of them a detail a reader could check — a date, a name or a number.`;
  }
  if (leading?.name === "Connective density") {
    return `Drop the linking phrases and let the sentences carry the connection themselves. Start with “${openingHead}” as a plain statement and add one specific after it.`;
  }
  return `Start from “${openingHead}” and add one detail only you could give — a date, a name, a number or something you saw — so a reader learns something they could check.`;
}

export function readDraft(draft: string): DraftReading {
  const paragraphs = splitParagraphs(draft);
  const readings = paragraphs.map((paragraph, position) =>
    scoreParagraph(position + 1, paragraph),
  );
  const totalWords = readings.reduce((sum, reading) => sum + reading.words, 0);
  const score = readings.length
    ? Math.round(
        readings.reduce((sum, reading) => sum + reading.score, 0) / readings.length,
      )
    : 0;
  return { score, words: totalWords, paragraphs: readings };
}

export function countWords(draft: string): number {
  return words(draft).length;
}
