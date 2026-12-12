"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Search, ShoppingCart } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { formatVND } from "@/lib/format";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/States";
import type { Category, Product } from "@/types";

export default function ProductsPage() {
  const router = useRouter();
  const { user, refreshCartCount } = useAuth();
  const toast = useToast();

  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [sort, setSort] = useState("newest");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [addingId, setAddingId] = useState<number | null>(null);

  useEffect(() => {
    api
      .get<Category[]>("/categories/?status=1", false)
      .then((res) => setCategories(res.data))
      .catch(() => {});
  }, []);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (categoryId) params.set("category_id", categoryId);
      if (sort) params.set("sort", sort);
      params.set("status", "1");

      const res = await api.get<Product[]>(`/products/?${params.toString()}`, false);
      setProducts(res.data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Không thể tải danh sách sản phẩm.");
    } finally {
      setLoading(false);
    }
  }, [search, categoryId, sort]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadProducts();
    }, 250);
    return () => clearTimeout(timer);
  }, [loadProducts]);

  const handleAddToCart = async (product: Product) => {
    if (!user) {
      toast.info("Vui lòng đăng nhập để thêm sản phẩm vào giỏ hàng.");
      router.push(`/login?next=${encodeURIComponent("/products")}`);
      return;
    }
    setAddingId(product.product_id);
    try {
      await api.post("/cart/items/", { product_id: product.product_id, quantity: 1 });
      await refreshCartCount();
      toast.success(`Đã thêm "${product.product_name}" vào giỏ hàng.`);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Không thể thêm vào giỏ hàng.");
    } finally {
      setAddingId(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-slate-900">Sản phẩm</h1>
        <p className="text-sm text-slate-500 mt-1">
          Trang thiết bị và phụ kiện cầu lông chính hãng – cập nhật tồn kho trực tiếp
        </p>
      </div>

      {/* Filter Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 mb-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm kiếm sản phẩm..."
              className="w-full h-11 pl-10 pr-3.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            <option value="">Tất cả danh mục</option>
            {categories.map((cat) => (
              <option key={cat.category_id} value={cat.category_id}>
                {cat.category_name}
              </option>
            ))}
          </select>

          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            <option value="newest">Sắp xếp: Mới nhất</option>
            <option value="price_asc">Giá: Thấp đến cao</option>
            <option value="price_desc">Giá: Cao đến thấp</option>
            <option value="name_asc">Tên: A → Z</option>
            <option value="name_desc">Tên: Z → A</option>
          </select>
        </div>
      </div>

      {loading && <LoadingState message="Đang tải danh sách sản phẩm..." />}
      {!loading && error && <ErrorState message={error} onRetry={loadProducts} />}

      {!loading && !error && products.length === 0 && (
        <EmptyState
          title="Không tìm thấy sản phẩm phù hợp"
          description="Hãy thử từ khóa hoặc danh mục khác."
          action={
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setCategoryId("");
                setSort("newest");
              }}
              className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700"
            >
              Xóa bộ lọc
            </button>
          }
        />
      )}

      {!loading && !error && products.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {products.map((product) => {
            const outOfStock = product.stock_quantity <= 0;
            return (
              <div
                key={product.product_id}
                className="bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition overflow-hidden flex flex-col"
              >
                <Link href={`/products/${product.product_id}`} className="block h-52 bg-slate-100 overflow-hidden">
                  <img
                    src={product.image_url || "/images/products/yonex-racket.jpg"}
                    alt={product.product_name}
                    className="w-full h-full object-cover hover:scale-105 transition duration-300"
                  />
                </Link>

                <div className="p-5 flex-1 flex flex-col">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-emerald-600">
                      {product.category_name}
                    </span>
                    <span
                      className={`text-xs font-medium ${
                        outOfStock ? "text-rose-600" : "text-slate-500"
                      }`}
                    >
                      {outOfStock ? "Hết hàng" : `Còn ${product.stock_quantity} SP`}
                    </span>
                  </div>

                  <Link
                    href={`/products/${product.product_id}`}
                    className="text-lg font-bold text-slate-900 mt-1 hover:text-emerald-600 transition"
                  >
                    {product.product_name}
                  </Link>

                  <p className="text-sm text-slate-500 mt-1.5 line-clamp-2 flex-1">
                    {product.description || "Trang thiết bị cầu lông chính hãng."}
                  </p>

                  <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                    <span className="text-lg font-extrabold text-emerald-600">
                      {formatVND(product.price)}
                    </span>
                    <button
                      type="button"
                      disabled={outOfStock || addingId === product.product_id}
                      onClick={() => handleAddToCart(product)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50 transition"
                    >
                      {addingId === product.product_id ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <ShoppingCart className="w-4 h-4" />
                      )}
                      {outOfStock ? "Hết hàng" : "Thêm vào giỏ"}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
