"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Loader2, Minus, PackageCheck, Plus, ShoppingCart } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { formatVND } from "@/lib/format";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { ErrorState, LoadingState } from "@/components/ui/States";
import type { Product } from "@/types";

export default function ProductDetailPage() {
  const params = useParams<{ id: string }>();
  const productId = params?.id;
  const router = useRouter();
  const { user, refreshCartCount } = useAuth();
  const toast = useToast();

  const [product, setProduct] = useState<Product | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadProduct = useCallback(async () => {
    if (!productId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<Product>(`/products/${productId}/`, false);
      setProduct(res.data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Không thể tải chi tiết sản phẩm.");
    } finally {
      setLoading(false);
    }
  }, [productId]);

  useEffect(() => {
    loadProduct();
  }, [loadProduct]);

  const handleAdd = async (goToCart: boolean) => {
    if (!product) return;
    if (!user) {
      toast.info("Vui lòng đăng nhập để mua sản phẩm.");
      router.push(`/login?next=${encodeURIComponent(`/products/${product.product_id}`)}`);
      return;
    }
    setSubmitting(true);
    try {
      await api.post("/cart/items/", { product_id: product.product_id, quantity });
      await refreshCartCount();
      toast.success(`Đã thêm ${quantity} x "${product.product_name}" vào giỏ hàng.`);
      if (goToCart) {
        router.push("/cart");
      }
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Không thể thêm vào giỏ hàng.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <Link
        href="/products"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-emerald-600 mb-6"
      >
        <ArrowLeft className="w-4 h-4" /> Quay lại danh sách sản phẩm
      </Link>

      {loading && <LoadingState message="Đang tải chi tiết sản phẩm..." />}
      {!loading && error && <ErrorState message={error} onRetry={loadProduct} />}

      {!loading && !error && product && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden grid grid-cols-1 md:grid-cols-2">
          <div className="h-72 md:h-auto bg-slate-100">
            <img
              src={product.image_url || "/images/products/yonex-racket.jpg"}
              alt={product.product_name}
              className="w-full h-full object-cover"
            />
          </div>

          <div className="p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <span className="inline-block px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                {product.category_name}
              </span>
              <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-3">
                {product.product_name}
              </h1>
              <p className="text-2xl font-extrabold text-emerald-600 mt-3">
                {formatVND(product.price)}
              </p>

              <div className="mt-4 inline-flex items-center gap-2 text-sm">
                <PackageCheck
                  className={`w-4 h-4 ${product.stock_quantity > 0 ? "text-emerald-600" : "text-rose-600"}`}
                />
                {product.stock_quantity > 0 ? (
                  <span className="text-slate-700">
                    Còn hàng: <strong>{product.stock_quantity}</strong> sản phẩm trong kho
                  </span>
                ) : (
                  <span className="text-rose-600 font-semibold">Tạm hết hàng</span>
                )}
              </div>

              <div className="mt-5 pt-5 border-t border-slate-100">
                <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Mô tả sản phẩm
                </h2>
                <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                  {product.description || "Sản phẩm cầu lông chính hãng, đảm bảo chất lượng thi đấu."}
                </p>
              </div>
            </div>

            <div className="mt-8 pt-6 border-t border-slate-100 space-y-4">
              {product.stock_quantity > 0 && product.status && (
                <div className="flex items-center gap-4">
                  <span className="text-sm font-medium text-slate-700">Số lượng:</span>
                  <div className="inline-flex items-center border border-slate-300 rounded-xl overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      className="p-2.5 text-slate-600 hover:bg-slate-100"
                      aria-label="Giảm số lượng"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <input
                      type="number"
                      min={1}
                      max={product.stock_quantity}
                      value={quantity}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        if (!Number.isNaN(val)) {
                          setQuantity(Math.min(product.stock_quantity, Math.max(1, val)));
                        }
                      }}
                      className="w-14 text-center text-sm font-semibold focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.min(product.stock_quantity, q + 1))}
                      className="p-2.5 text-slate-600 hover:bg-slate-100"
                      aria-label="Tăng số lượng"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={submitting || product.stock_quantity <= 0 || !product.status}
                  onClick={() => handleAdd(false)}
                  className="h-11 inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-600 text-emerald-700 font-semibold text-sm hover:bg-emerald-50 disabled:opacity-50 transition"
                >
                  {submitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <ShoppingCart className="w-4 h-4" />
                  )}
                  Thêm vào giỏ
                </button>
                <button
                  type="button"
                  disabled={submitting || product.stock_quantity <= 0 || !product.status}
                  onClick={() => handleAdd(true)}
                  className="h-11 inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 text-white font-semibold text-sm hover:bg-emerald-700 disabled:opacity-50 transition shadow-sm"
                >
                  Mua ngay
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
