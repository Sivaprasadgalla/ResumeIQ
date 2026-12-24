import type { MetadataRoute } from "next";
import { publicOrigin } from "@/lib/site";
export default function sitemap(): MetadataRoute.Sitemap {
  const origin = publicOrigin();
  return origin
    ? ["/", "/privacy"].map((path) => ({ url: new URL(path, origin).href }))
    : [];
}
