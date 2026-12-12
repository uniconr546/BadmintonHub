import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Đặt Sân Cầu Lông Online - Xem Lịch Trống & Bảng Giá",
  description:
    "Tra cứu lịch sân cầu lông trống theo ngày và 16 khung giờ từ 06:00 đến 22:00. Đặt sân cầu lông online nhanh chóng, chống trùng lịch tự động tại BadmintonHub.",
  keywords: ["đặt sân cầu lông", "lịch sân cầu lông", "giá thuê sân cầu lông", "BadmintonHub"],
  alternates: { canonical: "/booking" },
};

export default function BookingLayout({ children }: { children: React.ReactNode }) {
  return children;
}