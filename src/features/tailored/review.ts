import { redactContacts } from "@/lib/pdf/text";
import { resumeLines, sharedWords, wordStems } from "@/lib/resume/verify";
import { normalizeForEvidence, skillTokens } from "@/lib/scoring/engine";
import { findNames, findTerms } from "@/lib/scoring/job-terms";
import type { EvaluatedRequirement } from "@/schemas/analysis";
import type { TailoredResume } from "@/schemas/tailored-resume";

const PROFILE_LINK =
  /(?:https?:\/\/)?(?:www\.)?(?:linkedin\.com\/in|github\.com|gitlab\.com|behance\.net|dribbble\.com)\/[\w./%-]*[\w%-]/gi;

const SITE = "(?:https?:\\/\\/)?(?:[\\w-]+\\.)+[a-z]{2,}(?:\\/[\\w./%-]*)?";
const LABELLED_SITE = new RegExp(
  `(?:website|portfolio|site|blog)\\s*[:|–-]\\s*(${SITE})`,
  "i",
);
const HEADER_SITE = /(?<![\w@.])(?:https?:\/\/|www\.)[\w-]+\.[\w./%-]*[\w%]/gi;

/** A personal site is labelled, or sits with the details at the top. */
function findWebsite(text: string): string[] {
  const top = text.split("\n").slice(0, 15).join("\n");
  const site =
    text.match(LABELLED_SITE)?.[1] ??
    (top.match(HEADER_SITE) ?? []).find((link) => !link.match(PROFILE_LINK));
  return site ? [site] : [];
}

/**
 * Finds contact details in the original text. This runs in the browser, so the
 * email address and phone number are never sent for processing.
 */
export function findContactDetails(text: string): string[] {
  const found: { email: string[]; phone: string[] } = { email: [], phone: [] };
  redactContacts(text, (kind, value) => found[kind].push(value));
  // Later addresses and numbers usually belong to references.
  return [
    ...new Set([
      ...found.email.slice(0, 1),
      ...found.phone.slice(0, 1),
      ...findWebsite(text),
      ...(text.match(PROFILE_LINK) ?? []).slice(0, 3),
    ]),
  ];
}

const IGNORED_LINE =
  /\[(?:email|phone)\]|linkedin\.com|github\.com|^page \d+|^(?:website|portfolio|site|blog)\s*:/i;
const LABELLED_LIST = /^[\p{L}\s&/-]{2,40}:\s*(?=.*,)/u;

/** Items of a plain list such as "React, Jest, Git", or none for a sentence. */
function listItems(line: string): string[] {
  const items = line.split(",").map((item) => item.trim());
  return items.length >= 3 &&
    items.every((item) => item && item.split(/\s+/).length <= 3)
    ? items
    : [];
}

/**
 * Original lines the new resume leaves out. A sentence needs one new line that
 * covers most of it. A list such as "Tools: Jest, PHP" needs every item, which
 * the new resume can spread over several groups.
 */
export function findOmittedLines(source: string, text: string): string[] {
  const tokens = new Set(skillTokens(text));
  const blocks = text.split("\n");
  return resumeLines(redactContacts(source).normalize("NFKC")).filter(
    (line) => {
      if (IGNORED_LINE.test(line)) return false;
      const labelled = LABELLED_LIST.test(line);
      const items = listItems(line);
      if (labelled || items.length) {
        const complete = skillTokens(line.replace(LABELLED_LIST, "")).every(
          (token) => tokens.has(token),
        );
        if (complete) return false;
        // Three short parts can also be a job line: "Developer, Leeds, UK".
        if (labelled || items.length > 3) return true;
      }
      return (
        wordStems(line).filter((stem) => stem.length >= 3).length >= 3 &&
        !blocks.some((block) => sharedWords(line, block) >= 0.5)
      );
    },
  );
}

/** Splits job terms by whether the resume names them. "A or B" needs one. */
export function findJobTerms(
  requirements: EvaluatedRequirement[],
  text: string,
) {
  const tokens = new Set(skillTokens(text));
  const stems = new Set(wordStems(text));
  const known = findNames(text);
  const includes = (token: string) =>
    tokens.has(token) || wordStems(token).every((stem) => stems.has(stem));
  /** Known names may be spelled differently; other words must all appear. */
  const nameKnown = (part: string) => {
    const found = findTerms(part);
    const rest = found.reduceRight(
      (value, { start, end }) => value.slice(0, start) + " " + value.slice(end),
      part,
    );
    return (
      found.length > 0 &&
      found.every(({ name }) => known.has(name)) &&
      skillTokens(rest).every(includes)
    );
  };
  const present: string[] = [];
  const missing: string[] = [];
  for (const { category, name, evidence } of requirements) {
    if (category === "experience") continue;
    // "BSc" satisfies "Bachelor's degree", which shares none of its words.
    const qualified =
      category === "qualifications" && sharedWords(evidence ?? "", text) === 1;
    const named =
      qualified ||
      name.split(/\s+or\s+|\s*[,/]\s*(?=\p{L}{2})/iu).some((part) => {
        const wanted = skillTokens(part);
        return nameKnown(part) || (wanted.length > 0 && wanted.every(includes));
      });
    (named ? present : missing).push(name);
  }
  return { present, missing };
}

/** Gaps that commonly stop an application being read or answered. */
export function findResumeIssues(resume: TailoredResume, text: string) {
  const issues: string[] = [];
  if (!resume.name.trim()) issues.push("Add your name.");
  if (!/[^\s@]+@[^\s@]+\.[^\s@]+/.test(resume.contact))
    issues.push("Add an email address.");
  if (!/\d(?:[ .()-]*\d){6,}/.test(resume.contact))
    issues.push("Add a phone number.");
  for (const section of resume.sections)
    if (section.kind === "experience")
      for (const entry of section.entries)
        if (!entry.dates.trim())
          issues.push(
            `Add dates for "${entry.title || entry.organization || "one job"}".`,
          );
  const words = normalizeForEvidence(text).split(" ").length;
  if (words > 1000)
    issues.push(
      `Consider shortening it. ${words} words is more than two pages.`,
    );
  return issues;
}
