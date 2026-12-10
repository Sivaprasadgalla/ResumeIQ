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
export function redactContacts(text: string) {
  return text
    .replace(/[\w.%+-]{1,64}@[\w.-]+\.[a-z]{2,}/gi, "[email]")
    .replace(
      /(?<![\w])(?:\+?\d[ .()-]*)?(?:\(?\d{2,4}\)?[ .-]*){2,3}\d{3,4}(?![\w])/g,
      (match) => {
        const digits = match.replace(/\D/g, "").length;
        return digits >= 10 && digits <= 15 ? "[phone]" : match;
      },
    );
}
