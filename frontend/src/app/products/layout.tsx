import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sản Phẩm Cầu Lông Chính Hãng - Vợt, Cầu, Phụ Kiện",
  description:
    "Mua sắm sản phẩm cầu lông chính hãng tại BadmintonHub: vợt cầu lông, ống cầu thi đấu, giày, quấn cán và phụ kiện đồng bộ tồn kho thực tế.",
  keywords: ["sản phẩm cầu lông", "vợt cầu lông", "phụ kiện cầu lông", "ống cầu lông", "BadmintonHub"],
  alternates: { canonical: "/products" },
};

export default function ProductsLayout({ children }: { children: React.ReactNode }) {
  return children;
}