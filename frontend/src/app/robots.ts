import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const siteUrl =
    process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "") || "https://badmintonhub.vercel.app";

  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/booking", "/products", "/courts/", "/products/"],
        disallow: [
          "/admin/",
          "/api/",
          "/profile",
          "/cart",
          "/orders",
          "/bookings",
          "/payment",
          "/payments",
          "/verify-email",
        ],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}