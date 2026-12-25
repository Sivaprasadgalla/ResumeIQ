export function normalizeText(text: string) {
  return text
    .normalize("NFC")
    .replace(/\r\n?/g, "\n")
    .replace(/[^\S\n]+/gu, " ")
    .replace(/[\p{Cc}\p{Cf}]/gu, (c) => (c === "\n" ? c : ""))
    .split("\n")
    .map((line) => line.trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
const isYearList = (value: string) =>
  (value.match(/\d+/g) ?? []).every((run) => /^(?:19|20)\d{2}$/.test(run));

export function redactContacts(
  text: string,
  onFound?: (kind: "email" | "phone", value: string) => void,
) {
  const mask = (kind: "email" | "phone") => (value: string) => {
    onFound?.(kind, value.trim());
    return `[${kind}]`;
  };
  return (
    text
      .replace(/[\w.%+-]{1,64}@[\w.-]+\.[a-z]{2,}/gi, mask("email"))
      // International numbers with any grouping, such as +91 98765 43210.
      .replace(/(?<![\w+])\+\d(?:[ .()-]*\d){7,14}(?!\w)/g, mask("phone"))
      // Ten-digit numbers written as two groups of five.
      .replace(/(?<!\w)(?:(?:0|91)[ -]?)?\d{5}[ .-]\d{5}(?!\w)/g, mask("phone"))
      .replace(
        /(?<![\w])(?:\+?\d[ .()-]*)?(?:\(?\d{2,4}\)?[ .-]*){2,3}\d{3,4}(?![\w])/g,
        (match) => {
          const digits = match.replace(/\D/g, "").length;
          return digits >= 10 && digits <= 15 && !isYearList(match)
            ? mask("phone")(match)
            : match;
        },
      )
  );
}
