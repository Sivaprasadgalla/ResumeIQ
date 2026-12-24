/**
 * Word stems shared by the resume rewrite filter and the cover letter check.
 * Keep them here so one check cannot miss a claim the other one catches.
 */

/** Whether normalized source text contains a name, allowing close variants. */
export function mentionsName(source: string, name: string) {
  // Match "rest" as a word, because "interest" and "restaurant" contain it.
  if (name === "restful")
    return /(?<![\p{L}\p{N}])rest(?:ful)?(?![\p{L}\p{N}])/u.test(source);
  return source.includes(name.replace(/s$/, ""));
}

/** Seniority and self-assessment. */
export const STRENGTH_TERMS =
  "extensive|expert|deep|proven|speciali[sz]|instrumental|integral|led\\b|spearhead|mentor|coach|supervis|overs(?:ee|aw)|guidance|effective";

/** Outcomes, scale and scope. */
export const OUTCOME_TERMS =
  "architect|consisten|stabil|efficien|streamlin|improv|increas|reduc|decreas|boost|enhanc|optimi[sz]|accelerat|maximi[sz]|minimi[sz]|driv|data-driven|decision-making|ensur|result|robust|scalab|seamless|strateg|rigorous|sharpen|complex|productiv|velocity|impact|significant|quality|high-performance|user-focused";
