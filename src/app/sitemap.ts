import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: "https://rajeem-wa-akthar.vercel.app/",
      lastModified: "2026-12-14",
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: "https://rajeem-wa-akthar.vercel.app/privacy",
      lastModified: "2026-12-14",
      changeFrequency: "monthly",
      priority: 0.5,
    },
  ];
}
