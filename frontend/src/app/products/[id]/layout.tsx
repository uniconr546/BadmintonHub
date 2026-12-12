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
    const res = await fetch(`${API_BASE_URL}/products/${id}/`, { next: { revalidate: 300 } });
    if (res.ok) {
      const json = await res.json();
      const product = json?.data;
      if (product?.product_name) {
        const title = `${product.product_name} - Sản Phẩm Cầu Lông Chính Hãng`;
        const description =
          product.description ||
          `Mua ${product.product_name} chính hãng tại cửa hàng BadmintonHub. Kiểm tra tồn kho thực tế và đặt mua nhanh chóng.`;
        return {
          title,
          description,
          alternates: { canonical: `/products/${id}` },
          openGraph: {
            title,
            description,
            images: [product.image_url || "/images/products/yonex-racket.jpg"],
          },
        };
      }
    }
  } catch {
    // Fallback neu backend khong phan hoi luc build/crawl
  }

  return {
    title: `Chi tiết sản phẩm cầu lông #${id}`,
    description: "Xem thông tin chi tiết và đặt mua sản phẩm cầu lông chính hãng tại BadmintonHub.",
    alternates: { canonical: `/products/${id}` },
  };
}

export default function ProductDetailLayout({ children }: { children: React.ReactNode }) {
  return children;
}