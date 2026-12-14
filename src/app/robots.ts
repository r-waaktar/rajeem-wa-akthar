import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/privacy"],
        disallow: ["/admin", "/portal", "/api/", "/account-deletion"],
      },
    ],
    sitemap: "https://rajeem-wa-akthar.vercel.app/sitemap.xml",
  };
}
