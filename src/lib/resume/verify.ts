import {
  addsUnsupportedClaim,
  evidenceOccursInSource,
  findAbsentTerms,
  normalizeForEvidence,
  skillTokens,
} from "@/lib/scoring/engine";
import {
  findNumbers,
  mentionsName,
  overstatesRole,
  STRENGTH_TERMS,
} from "@/lib/scoring/claim-terms";
import { SECTION_HEADINGS } from "@/schemas/tailored-resume";
import type {
  ResumeEntry,
  SectionKind,
  TailoredModelOutput,
  TailoredResult,
} from "@/schemas/tailored-resume";

const BULLET = /^[\s•●▪■◦‣·*–—-]+/u;
const SELF_PRAISE = new RegExp(`\\b(?:${STRENGTH_TERMS})`, "i");
const PLACEHOLDER = /\[(?:email|phone)\]/g;
const flat = (value: string | null | undefined) =>
  (value ?? "").replace(PLACEHOLDER, "").replace(/\s+/g, " ").trim();
const TECH_LABEL = /^(?:tech(?:nical|nology)? ?stack|technologies)\s*:\s*/i;
const clean = (value: string) => flat(value).replace(BULLET, "");

/**
 * Splits resume text into short lines the model can cite by number. Some PDFs
 * extract as one long line, so those are also split at bullets and sentences.
 */
export function resumeLines(text: string): string[] {
  return text
    .split(/\n|(?=[•●▪■◦‣])/u)
    .flatMap((line) =>
      line.length > 240 ? line.split(/(?<=[.;!?])\s+/) : [line],
    )
    .map((line) => line.trim())
    .filter((line) => /[\p{L}\p{N}]/u.test(line));
}

/** Compares words by a short stem, so "testing" and "tests" are the same. */
export function wordStems(value: string): string[] {
  return (normalizeForEvidence(value).match(/[\p{L}\p{N}+#]+/gu) ?? []).map(
    (word) =>
      word.length > 4 ? word.replace(/(?:ing|ed|es|s)$/, "").slice(0, 7) : word,
  );
}
const contentStems = (value: string) =>
  wordStems(value).filter((stem) => stem.length >= 3);

/** Share of the content words in `value` that also occur in `other`. */
export function sharedWords(value: string, other: string): number {
  const wanted = new Set(contentStems(value));
  if (!wanted.size) return 0;
  const found = new Set(contentStems(other));
  return [...wanted].filter((stem) => found.has(stem)).length / wanted.size;
}

/** Numbers a rewrite must keep. Years can move to the dates of an entry. */
function measures(value: string) {
  return findNumbers(value)
    .map((number) => number.value)
    .filter((number) => !/^(?:19|20)\d{2}$/.test(number));
}

/**
 * Checks a generated resume against its source. Facts absent from the source
 * are removed, and a rewrite that adds a claim returns to the original wording.
 * Word comparison cannot prove accuracy, so the applicant still reviews it.
 */
export function verifyTailoredResume(
  output: TailoredModelOutput,
  lines: string[],
  gaps: string[],
  job: string,
): TailoredResult {
  const sourceText = lines.join("\n");
  const source = normalizeForEvidence(sourceText);
  const sourceStems = new Set(wordStems(sourceText));
  const sourceSkills = new Set(skillTokens(sourceText));
  const absent = findAbsentTerms(sourceText, gaps, job);
  const removed: string[] = [];
  const toCheck: string[] = [];
  const changes: { before: string; after: string }[] = [];
  let restored = 0;

  const known = (value: string) => {
    const stems = wordStems(value);
    return stems.length > 0 && stems.every((stem) => sourceStems.has(stem));
  };
  const fact = (value: string | null) => {
    const text = flat(value);
    return text && known(text) ? text : "";
  };

  function closestLine(text: string) {
    let best = { line: "", score: 0 };
    for (const line of lines) {
      const score = sharedWords(text, line);
      if (score > best.score) best = { line, score };
    }
    return best.score >= 0.5 ? clean(best.line) : "";
  }

  function bullet(item: { text: string; lines: number[] }): string {
    const written = clean(item.text);
    const text = TECH_LABEL.test(written)
      ? written.replace(/\.$/, "")
      : written;
    if (!text) return "";
    const cited = [...new Set(item.lines)]
      .filter((n) => Number.isInteger(n) && n >= 1 && n <= lines.length)
      .sort((a, b) => a - b)
      .slice(0, 8);
    let original = clean(cited.map((n) => clean(lines[n - 1])).join(" "));
    if (sharedWords(text, original) < 0.3) original = closestLine(text);
    if (!original) {
      removed.push(text.slice(0, 300));
      return "";
    }
    const kept = new Set(measures(text));
    if (
      text.length > 600 ||
      addsUnsupportedClaim(original, text, source, absent) ||
      overstatesRole(original, text) ||
      measures(original).some((number) => !kept.has(number))
    ) {
      restored++;
      return original.slice(0, 2000);
    }
    const words = (value: string) =>
      normalizeForEvidence(value).replace(/[./-]+$/, "");
    if (words(original) === words(text)) return original;
    // Renaming the label of a list is not a rewrite to review.
    if (
      words(original.replace(TECH_LABEL, "")) ===
      words(text.replace(TECH_LABEL, ""))
    )
      return text;
    changes.push({ before: original.slice(0, 2000), after: text });
    return text;
  }

  /** The facts of one entry should sit together in the source. */
  function together(entry: ResumeEntry) {
    const wanted = wordStems(
      [entry.title, entry.organization, entry.dates].join(" "),
    );
    return lines.some((_, start) => {
      const near = new Set(wordStems(lines.slice(start, start + 6).join(" ")));
      return wanted.every((stem) => near.has(stem));
    });
  }

  const sections = new Map<SectionKind, ResumeEntry[]>();
  for (const section of output.sections.slice(0, 20)) {
    const entries = sections.get(section.kind) ?? [];
    for (const item of section.entries.slice(0, 40)) {
      const entry: ResumeEntry = {
        title: fact(item.title),
        organization: fact(item.organization),
        location: fact(item.location),
        dates: fact(item.dates),
        bullets: [...new Set(item.bullets.slice(0, 40).map(bullet))].filter(
          Boolean,
        ),
      };
      // Models sometimes repeat the entry itself as its only bullet.
      const header = [
        entry.title,
        entry.organization,
        entry.location,
        entry.dates,
      ].join(" ");
      entry.bullets = entry.bullets.filter(
        (line) => sharedWords(line, header) < 1,
      );
      const label =
        entry.title || entry.organization || flat(item.title).slice(0, 160);
      for (const field of ["title", "organization", "dates"] as const)
        if (flat(item[field]) && !entry[field])
          toCheck.push(
            `The ${field} for "${label}" did not match your resume and was left blank.`,
          );
      if (!entry.title && !entry.organization && !entry.bullets.length) {
        if (label) removed.push(label);
        continue;
      }
      // "Key Achievements" under the heading "Achievements" adds nothing.
      if (
        !entry.organization &&
        sharedWords(entry.title, "Key " + SECTION_HEADINGS[section.kind]) === 1
      )
        entry.title = "";
      if (!together(entry))
        toCheck.push(
          `Compare these with your original: ${[entry.title, entry.organization, entry.dates].filter(Boolean).join(", ")}.`,
        );
      entries.push(entry);
    }
    if (entries.length) sections.set(section.kind, entries);
  }

  const skills = output.skills.slice(0, 30).flatMap((group) => {
    const items = [
      ...new Set(group.items.map(flat).filter((item) => item.length <= 80)),
    ].filter((item) => {
      const tokens = skillTokens(item);
      const supported =
        evidenceOccursInSource(item, source) ||
        known(item) ||
        (tokens.length > 0 && tokens.every((token) => sourceSkills.has(token)));
      const name = normalizeForEvidence(item);
      if (supported && !absent.some((term) => mentionsName(name, term)))
        return true;
      if (item) removed.push(item);
      return false;
    });
    const label = flat(group.label).replace(/:$/, "").slice(0, 60);
    const plain =
      /^[\p{L}\s&/,+-]+$/u.test(label) &&
      !SELF_PRAISE.test(label) &&
      !absent.some((term) => mentionsName(normalizeForEvidence(label), term));
    return items.length ? [(plain ? label + ": " : "") + items.join(", ")] : [];
  });

  const summary = flat(output.summary)
    .split(/(?<=[.!?])\s+(?=\p{Lu})/u)
    .filter((sentence) => {
      if (!sentence) return false;
      if (!addsUnsupportedClaim(sourceText, sentence, source, absent))
        return true;
      removed.push(sentence.slice(0, 300));
      return false;
    })
    .join(" ")
    .slice(0, 1500);

  const name = flat(output.applicantName);
  return {
    resume: {
      name:
        name.length <= 120 && evidenceOccursInSource(name, source) ? name : "",
      headline: fact(output.headline).slice(0, 160),
      contact: fact(output.location).slice(0, 160),
      summary,
      skills,
      sections: Array.from(sections, ([kind, entries]) => ({ kind, entries })),
    },
    review: {
      changes,
      restored,
      removed: [...new Set(removed)],
      toCheck: [...new Set(toCheck)],
    },
  };
}
