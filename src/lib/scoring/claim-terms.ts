/**
 * Word stems shared by the resume rewrite filter and the cover letter check.
 * Keep them here so one check cannot miss a claim the other one catches.
 */

/** Whether normalized source text contains a name, allowing close variants. */
export function mentionsName(source: string, name: string) {
  // Match "rest" as a word, because "interest" and "restaurant" contain it.
  if (name === "restful")
    return /(?<![\p{L}\p{N}])rest(?:ful)?(?![\p{L}\p{N}])/u.test(source);
  // Drop a plural "s" and a "js" suffix, but keep short names such as "aws".
  const stem = name
    .replace(/(?<=.{3})s$/, "")
    .replace(/(?<=.{3})\.?js$/, "")
    .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  // Longer names may take a suffix ("docker", "dockerized"). Shorter ones must
  // be whole words, so "java" is not found in "javascript".
  const end = stem.length >= 5 ? "" : "(?:s|\\.?js)?(?![\\p{L}\\p{N}+#])";
  return new RegExp(`(?<![\\p{L}\\p{N}])${stem}${end}`, "u").test(source);
}

const NUMBER_WORDS: Record<string, string> = Object.fromEntries(
  "two three four five six seven eight nine ten eleven twelve"
    .split(" ")
    .map((word, index) => [word, String(index + 2)]),
);

/** Numbers in digits or words, with the text shown and a comparable value. */
export function findNumbers(text: string): { shown: string; value: string }[] {
  const pattern = new RegExp(
    `\\d+(?:[.,]\\d+)*|\\b(?:${Object.keys(NUMBER_WORDS).join("|")})\\b`,
    "gi",
  );
  return Array.from(text.matchAll(pattern), ([shown]) => ({
    shown,
    value: NUMBER_WORDS[shown.toLowerCase()] ?? shown.replace(/,/g, ""),
  }));
}

const SHARED_WORK =
  /\b(?:help|assist|contribut|participat|involved|supported|exposure|familiar|basic|learning|took part|part of|collaborat|partner|worked with|aided)/i;

// Building something does not show who designed, managed or owned it.
const OWNERSHIP =
  /\b(?:manag(?:ed?|es|ing)|design(?:ed|ing)|direct(?:ed|ing)|head(?:ed|ing)|own(?:ed|ing))\b/gi;

/** Whether a rewrite claims more of a task than the original line does. */
export function overstatesRole(original: string, improved: string) {
  if (SHARED_WORK.test(original) && !SHARED_WORK.test(improved)) return true;
  const line = original.toLowerCase();
  return (improved.match(OWNERSHIP) ?? []).some(
    // "Designs" and "design of" support "designed".
    (verb) =>
      !line.includes(verb.toLowerCase().replace(/(?:ed|es|ing|e)$/, "")),
  );
}

/** Seniority and self-assessment. */
export const STRENGTH_TERMS =
  "extensive|expert|deep|proven|speciali[sz]|instrumental|integral|led\\b|spearhead|mentor|coach|supervis|overs(?:ee|aw)|guidance|effective";

/** Outcomes, scale and scope. */
export const OUTCOME_TERMS =
  "architect|consisten|stabil|efficien|streamlin|improv|increas|reduc|decreas|boost|enhanc|optimi[sz]|accelerat|maximi[sz]|minimi[sz]|driv|data-driven|decision-making|ensur|result|robust|scalab|seamless|strateg|rigorous|sharpen|complex|productiv|velocity|impact|significant|quality|high-performance|user-focused";
