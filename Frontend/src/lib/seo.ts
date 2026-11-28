import type { Metadata } from "next";

export const SITE_URL = "https://www.namangupta.app";
export const SITE_NAME = "Naman Gupta";
export const SITE_DESCRIPTION =
  "Explore Naman Gupta's software engineering work, including ChefGPT, Gramify, and Git Commit Tracker. Ask his portfolio guide about the projects and decisions behind them.";

export function pageMetadata({
  title,
  description,
  path,
}: {
  title: string;
  description: string;
  path: string;
}): Metadata {
  const url = new URL(path, SITE_URL).toString();

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      locale: "en_US",
      siteName: SITE_NAME,
      title,
      description,
      url,
      images: [{ url: `${SITE_URL}/opengraph-image`, width: 1200, height: 630, alt: `${SITE_NAME} portfolio preview` }],
    },
    twitter: { card: "summary_large_image", title, description, images: [`${SITE_URL}/opengraph-image`] },
  };
}
