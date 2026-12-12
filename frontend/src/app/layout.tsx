import type { Metadata } from "next";
import { ToastProvider } from "@/context/ToastContext";
import { AuthProvider } from "@/context/AuthContext";
import { AppShell } from "@/components/layout/AppShell";
import "./globals.css";

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "") || "https://badmintonhub.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "BadmintonHub - Đặt Sân Cầu Lông Online & Sản Phẩm Cầu Lông Chính Hãng",
    template: "%s | BadmintonHub",
  },
  description:
    "BadmintonHub - Hệ thống đặt sân cầu lông trực tuyến nhanh chóng từ 06:00 đến 22:00, chống trùng lịch tức thì, giá minh bạch và cung cấp vợt, cầu, phụ kiện cầu lông chính hãng.",
  keywords: [
    "sân cầu lông",
    "đặt sân cầu lông",
    "đặt sân cầu lông online",
    "thuê sân cầu lông",
    "sản phẩm cầu lông",
    "vợt cầu lông chính hãng",
    "phụ kiện cầu lông",
    "BadmintonHub",
  ],
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "vi_VN",
    url: SITE_URL,
    siteName: "BadmintonHub",
    title: "BadmintonHub - Đặt Sân Cầu Lông Online & Sản Phẩm Cầu Lông Chính Hãng",
    description:
      "Tìm sân cầu lông trống theo ngày, chọn nhiều khung giờ liên tiếp, thanh toán VietQR minh bạch và mua sắm phụ kiện cầu lông chính hãng.",
    images: [
      {
        url: "/images/courts/court-01.jpg",
        width: 1200,
        height: 630,
        alt: "Sân cầu lông BadmintonHub",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "BadmintonHub - Đặt Sân Cầu Lông & Phụ Kiện Chính Hãng",
    description:
      "Đặt sân cầu lông trực tuyến 06:00 – 22:00, chống trùng lịch tức thì và mua sắm sản phẩm cầu lông chính hãng.",
    images: ["/images/courts/court-01.jpg"],
  },
  verification: {
    google: process.env. <meta name="google-site-verification" content="NMcGszFfHnFkJDlISBjQ7RNWOt3I56DAcAeyxbVFV0E" />|| undefined,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SportsActivityLocation",
        name: "BadmintonHub",
        description:
          "Hệ thống sân cầu lông đạt chuẩn thi đấu, đặt sân cầu lông online 16 khung giờ mỗi ngày và cửa hàng phụ kiện cầu lông chính hãng.",
        url: SITE_URL,
        openingHours: "Mo-Su 06:00-22:00",
        sport: "Badminton",
        priceRange: "$$",
      },
      {
        "@type": "WebSite",
        name: "BadmintonHub",
        url: SITE_URL,
        potentialAction: {
          "@type": "SearchAction",
          target: `${SITE_URL}/products?search={search_term_string}`,
          "query-input": "required name=search_term_string",
        },
      },
    ],
  };

  return (
    <html lang="vi">
      <body className="min-h-screen bg-slate-50 text-slate-900">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <ToastProvider>
          <AuthProvider>
            <AppShell>{children}</AppShell>
          </AuthProvider>
        </ToastProvider>
      </body>
    </html>
  );
}