import type { MetadataRoute } from "next";
export default function sitemap(): MetadataRoute.Sitemap {
  return process.env.SITE_URL
    ? ["/", "/privacy"].map((path) => ({
        url: new URL(path, process.env.SITE_URL).href,
      }))
    : [];
}
