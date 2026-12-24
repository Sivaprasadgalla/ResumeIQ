/** Canonical public origin, or undefined outside a production deployment. */
export function publicOrigin() {
  if (process.env.SITE_URL) return process.env.SITE_URL;
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return process.env.VERCEL_ENV === "production" && host
    ? "https://" + host
    : undefined;
}
