import type { Metadata } from "next";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/+$/, "") || "http://127.0.0.1:8000/api/v1";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  try {
    const res = await fetch(`${API_BASE_URL}/courts/${id}/`, { next: { revalidate: 300 } });
    if (res.ok) {
      const json = await res.json();
      const court = json?.data;
      if (court?.court_name) {
        const title = `${court.court_name} - Đặt Sân Cầu Lông`;
        const description =
          court.description ||
          `Đặt ${court.court_name} (${court.court_type_name || "Sân cầu lông"}) trực tuyến theo khung giờ tại BadmintonHub.`;
        return {
          title,
          description,
          alternates: { canonical: `/courts/${id}` },
          openGraph: {
            title,
            description,
            images: [court.image_url || "/images/courts/court-01.jpg"],
          },
        };
      }
    }
  } catch {
    // Fallback neu backend khong phan hoi luc build/crawl
  }

  return {
    title: `Chi tiết sân cầu lông #${id}`,
    description: "Xem bảng giá khung giờ và đặt sân cầu lông trực tuyến tại BadmintonHub.",
    alternates: { canonical: `/courts/${id}` },
  };
}

export default function CourtDetailLayout({ children }: { children: React.ReactNode }) {
  return children;
}