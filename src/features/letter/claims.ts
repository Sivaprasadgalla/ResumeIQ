import { normalizeForEvidence } from "@/lib/scoring/engine";

export type LetterClaim = {
  sentence: string;
  /** Position of the first occurrence in the letter. */
  start: number;
  /** Words from the sentence that the resume does not contain. */
  terms: string[];
};

export type LetterSources = {
  resume: string;
  job: string;
  /** Job title, company and other names the applicant entered. */
  names: string[];
};

// Self-assessment is a claim wherever it appears.
const STRENGTH =
  "extensive|expert|deep|proven|speciali[sz]|instrumental|integral|led\\b|spearhead|mentor";
// Outcomes and scope are claims unless the sentence is about future work.
const OUTCOME =
  "architect|consisten|stabil|efficien|streamlin|improv|increas|reduc|enhanc|optimi[sz]|accelerat|maximi[sz]|minimi[sz]|ensur|robust|scalab|seamless|strateg|rigorous|sharpen|complex|productiv|velocity|impact|significant|quality|user-focused|lead(?!\\p{L}*\\s+to\\b)";
const INTENT =
  /\b(?:eager|interested|interest in|look forward|looking forward|excited|opportunity|drawn to|hope to|thank you|appreciate)\b/i;
const NUMBER_WORDS: Record<string, string> = Object.fromEntries(
  "two three four five six seven eight nine ten eleven twelve"
    .split(" ")
    .map((word, index) => [word, String(index + 2)]),
);

function numbers(text: string): { shown: string; value: string }[] {
  const pattern = new RegExp(
    `\\d+(?:[.,]\\d+)*|\\b(?:${Object.keys(NUMBER_WORDS).join("|")})\\b`,
    "gi",
  );
  return Array.from(text.matchAll(pattern), ([shown]) => ({
    shown,
    value: NUMBER_WORDS[shown.toLowerCase()] ?? shown.replace(/,/g, ""),
  }));
}

function sentences(letter: string) {
  const found: { sentence: string; start: number }[] = [];
  for (const line of letter.matchAll(/[^\n]+/g)) {
    // Greetings and sign-offs make no claims about the applicant.
    if (/^\s*dear\b/i.test(line[0])) continue;
    let start = line.index;
    for (const part of line[0].split(/(?<=[.!?]\s+)(?=\p{Lu})/u)) {
      const sentence = part.trim();
      if (sentence.split(/\s+/).length >= 4)
        found.push({
          sentence,
          start: start + part.length - part.trimStart().length,
        });
      start += part.length;
    }
  }
  return found;
}

/**
 * Lists sentences whose numbers, names or claim wording are absent from the
 * resume. It compares words only, so it can miss a claim or flag a true one.
 */
export function findUnsupportedClaims(
  letter: string,
  sources: LetterSources,
): LetterClaim[] {
  const resume = normalizeForEvidence(sources.resume);
  const given = normalizeForEvidence(sources.names.join(" "));
  const job = normalizeForEvidence(sources.job);
  const known = new Set(
    numbers(sources.resume + " " + sources.names.join(" ")).map((n) => n.value),
  );
  const seen = new Set<string>();
  const claims: LetterClaim[] = [];

  for (const { sentence, start } of sentences(letter)) {
    if (seen.has(sentence)) continue;
    seen.add(sentence);
    const intent = INTENT.test(sentence);
    const terms = numbers(sentence)
      .filter((n) => !known.has(n.value))
      .map((n) => n.shown);

    const wording = new RegExp(
      `(?<![\\p{L}-])(${intent ? STRENGTH : STRENGTH + "|" + OUTCOME})[\\p{L}-]*`,
      "giu",
    );
    for (const [word, matched] of sentence.matchAll(wording)) {
      // Compare the shared stem so "improved" supports "improving".
      const stem = matched.toLowerCase();
      const inResume = resume
        .split(" ")
        .some((token) =>
          stem === "led" ? token === stem : token.startsWith(stem),
        );
      if (!inResume) terms.push(word);
    }

    const allowed = `${resume} ${given}${intent ? " " + job : ""}`;
    for (const [name] of sentence.matchAll(
      /(?<=[\p{L}\p{N},)] )\p{Lu}[\p{L}\p{N}+#.]*/gu,
    )) {
      const term = normalizeForEvidence(name).replace(/[./-]+$/, "");
      if (term.length > 1 && !allowed.includes(term.replace(/s$/, "")))
        terms.push(name.replace(/\.$/, ""));
    }
    if (terms.length)
      claims.push({ sentence, start, terms: [...new Set(terms)] });
  }
  return claims;
}
