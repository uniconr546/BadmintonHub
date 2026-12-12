import type { MetadataRoute } from "next";

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "") || "https://badmintonhub.vercel.app";
const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/+$/, "") || "http://127.0.0.1:8000/api/v1";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: `${SITE_URL}/`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 1.0,
    },
    {
      url: `${SITE_URL}/booking`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.95,
    },
    {
      url: `${SITE_URL}/products`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.9,
    },
  ];

  const dynamicRoutes: MetadataRoute.Sitemap = [];

  try {
    const courtsRes = await fetch(`${API_BASE_URL}/courts/`, { next: { revalidate: 3600 } });
    if (courtsRes.ok) {
      const json = await courtsRes.json();
      const courts = Array.isArray(json?.data) ? json.data : [];
      for (const c of courts) {
        if (c?.court_id) {
          dynamicRoutes.push({
            url: `${SITE_URL}/courts/${c.court_id}`,
            lastModified: now,
            changeFrequency: "weekly",
            priority: 0.8,
          });
        }
      }
    }
  } catch {
    // Bo qua neu backend dang ngu khi build
  }

  try {
    const prodRes = await fetch(`${API_BASE_URL}/products/`, { next: { revalidate: 3600 } });
    if (prodRes.ok) {
      const json = await prodRes.json();
      const products = Array.isArray(json?.data) ? json.data : [];
      for (const p of products) {
        if (p?.product_id) {
          dynamicRoutes.push({
            url: `${SITE_URL}/products/${p.product_id}`,
            lastModified: now,
            changeFrequency: "weekly",
            priority: 0.8,
          });
        }
      }
    }
  } catch {
    // Bo qua neu backend dang ngu khi build
  }

  return [...staticRoutes, ...dynamicRoutes];
}