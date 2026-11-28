import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  // Admin is crawlable so search engines can read its noindex meta tag.
  const publicRules = { allow: "/", disallow: "/api" };

  return {
    rules: [
      { userAgent: "*", ...publicRules },
      { userAgent: "OAI-SearchBot", ...publicRules },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
