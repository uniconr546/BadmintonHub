"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Loader2, Pencil, Plus, Trash2, Upload } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { ErrorState, LoadingState } from "@/components/ui/States";
import { useToast } from "@/context/ToastContext";
import { api, ApiError } from "@/lib/api";
import { formatVND } from "@/lib/format";
import type { Category, Product } from "@/types";

export default function AdminProductsPage() {
  const toast = useToast();
  const [tab, setTab] = useState<"products" | "categories">("products");
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);

  const [editingProductId, setEditingProductId] = useState<number | null>(null);
  const [prodForm, setProdForm] = useState({
    category_id: "",
    product_name: "",
    price: "350000",
    description: "",
    image_url: "/images/products/yonex-racket.jpg",
    status: true,
    initial_quantity: "10",
    min_threshold: "5",
  });

  const [editingCatId, setEditingCatId] = useState<number | null>(null);
  const [catForm, setCatForm] = useState({
    category_name: "",
    description: "",
    status: true,
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [pRes, cRes] = await Promise.all([
        api.get<Product[]>("/products/"),
        api.get<Category[]>("/categories/"),
      ]);
      setProducts(pRes.data);
      setCategories(cRes.data);
      if (cRes.data.length > 0 && !prodForm.category_id) {
        setProdForm((prev) => ({ ...prev, category_id: String(cRes.data[0].category_id) }));
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Không thể tải danh sách sản phẩm.");
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const resetProdForm = () => {
    setEditingProductId(null);
    setProdForm({
      category_id: categories[0] ? String(categories[0].category_id) : "",
      product_name: "",
      price: "350000",
      description: "",
      image_url: "/images/products/yonex-racket.jpg",
      status: true,
      initial_quantity: "10",
      min_threshold: "5",
    });
  };

  const handleUploadProductImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImg(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await api.postForm<{ url: string }>("/uploads/image/", fd);
      setProdForm((prev) => ({ ...prev, image_url: res.data.url }));
      toast.success("Tải ảnh sản phẩm lên thành công.");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Tải ảnh thất bại.");
    } finally {
      setUploadingImg(false);
      e.target.value = "";
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        category_id: Number(prodForm.category_id),
        product_name: prodForm.product_name.trim(),
        price: Number(prodForm.price),
        description: prodForm.description.trim() || null,
        image_url: prodForm.image_url.trim() || null,
        status: prodForm.status,
      };
      if (editingProductId) {
        await api.patch(`/products/${editingProductId}/`, payload);
        toast.success("Cập nhật sản phẩm thành công.");
      } else {
        payload.initial_quantity = Number(prodForm.initial_quantity) || 0;
        payload.min_threshold = Number(prodForm.min_threshold) || 10;
        await api.post("/products/", payload);
        toast.success("Thêm sản phẩm mới và khởi tạo tồn kho thành công.");
      }
      resetProdForm();
      await loadData();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Lưu sản phẩm thất bại.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeactivateProduct = async (p: Product) => {
    if (!window.confirm(`Ngừng kinh doanh sản phẩm "${p.product_name}"?`)) return;
    try {
      await api.delete(`/products/${p.product_id}/`);
      toast.success(`Đã ngừng kinh doanh "${p.product_name}".`);
      await loadData();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Thao tác thất bại.");
    }
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        category_name: catForm.category_name.trim(),
        description: catForm.description.trim() || null,
        status: catForm.status,
      };
      if (editingCatId) {
        await api.patch(`/categories/${editingCatId}/`, payload);
        toast.success("Cập nhật danh mục thành công.");
      } else {
        await api.post("/categories/", payload);
        toast.success("Thêm danh mục mới thành công.");
      }
      setEditingCatId(null);
      setCatForm({ category_name: "", description: "", status: true });
      await loadData();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Lưu danh mục thất bại.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCategory = async (cat: Category) => {
    if (!window.confirm(`Xóa / ẩn danh mục "${cat.category_name}"?`)) return;
    try {
      const res = await api.delete(`/categories/${cat.category_id}/`);
      toast.success(res.message || "Đã xử lý danh mục.");
      await loadData();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Không thể xóa danh mục.");
    }
  };

  return (
    <AdminShell
      title="Quản lý sản phẩm & Danh mục"
      subtitle="Thêm, sửa, ngừng bán sản phẩm và quản lý danh mục cửa hàng"
      allowedRoles={["Admin"]}
    >
      <div className="flex gap-2 mb-6">
        <button
          type="button"
          onClick={() => setTab("products")}
          className={`px-4 py-2 rounded-xl text-sm font-semibold transition ${
            tab === "products"
              ? "bg-emerald-600 text-white shadow-sm"
              : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
          }`}
        >
          Sản phẩm ({products.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("categories")}
          className={`px-4 py-2 rounded-xl text-sm font-semibold transition ${
            tab === "categories"
              ? "bg-emerald-600 text-white shadow-sm"
              : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
          }`}
        >
          Danh mục ({categories.length})
        </button>
      </div>

      {loading && <LoadingState message="Đang tải dữ liệu sản phẩm..." />}
      {!loading && error && <ErrorState message={error} onRetry={loadData} />}

      {!loading && !error && tab === "products" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          <form
            onSubmit={handleSaveProduct}
            className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3.5 shadow-sm"
          >
            <h2 className="text-base font-bold text-slate-900">
              {editingProductId ? `Cập nhật sản phẩm #${editingProductId}` : "Thêm sản phẩm mới"}
            </h2>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Danh mục *</label>
              <select
                required
                value={prodForm.category_id}
                onChange={(e) => setProdForm({ ...prodForm, category_id: e.target.value })}
                className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm bg-white"
              >
                {categories.map((cat) => (
                  <option key={cat.category_id} value={cat.category_id}>
                    {cat.category_name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Tên sản phẩm *</label>
              <input
                type="text"
                required
                value={prodForm.product_name}
                onChange={(e) => setProdForm({ ...prodForm, product_name: e.target.value })}
                placeholder="Vợt cầu lông Victor"
                className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Giá bán (VNĐ) *</label>
              <input
                type="number"
                min={0}
                step={1000}
                required
                value={prodForm.price}
                onChange={(e) => setProdForm({ ...prodForm, price: e.target.value })}
                className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            {!editingProductId && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Tồn ban đầu</label>
                  <input
                    type="number"
                    min={0}
                    value={prodForm.initial_quantity}
                    onChange={(e) => setProdForm({ ...prodForm, initial_quantity: e.target.value })}
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Ngưỡng cảnh báo</label>
                  <input
                    type="number"
                    min={0}
                    value={prodForm.min_threshold}
                    onChange={(e) => setProdForm({ ...prodForm, min_threshold: e.target.value })}
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Hình ảnh sản phẩm</label>
              <div className="flex items-center gap-3 mb-2">
                <div className="w-16 h-16 rounded-xl border border-slate-200 overflow-hidden bg-slate-50 shrink-0">
                  <img
                    src={prodForm.image_url || "/images/products/yonex-racket.jpg"}
                    alt="Xem trước"
                    className="w-full h-full object-cover"
                  />
                </div>
                <label className="flex-1 cursor-pointer inline-flex items-center justify-center gap-2 h-10 px-3 rounded-xl border border-dashed border-emerald-400 bg-emerald-50/60 text-emerald-700 text-xs font-semibold hover:bg-emerald-50">
                  {uploadingImg ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                  {uploadingImg ? "Đang tải ảnh..." : "Chọn ảnh từ máy tính"}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    onChange={handleUploadProductImage}
                    disabled={uploadingImg}
                    className="hidden"
                  />
                </label>
              </div>
              <input
                type="text"
                value={prodForm.image_url}
                onChange={(e) => setProdForm({ ...prodForm, image_url: e.target.value })}
                placeholder="Hoặc dán đường dẫn ảnh..."
                className="w-full h-9 px-3 rounded-xl border border-slate-300 text-xs text-slate-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Mô tả</label>
              <textarea
                rows={2}
                value={prodForm.description}
                onChange={(e) => setProdForm({ ...prodForm, description: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={prodForm.status}
                onChange={(e) => setProdForm({ ...prodForm, status: e.target.checked })}
                className="rounded border-slate-300 text-emerald-600"
              />
              Đang kinh doanh (hiển thị trên cửa hàng)
            </label>
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={saving}
                className="flex-1 h-10 inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-60"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                {editingProductId ? "Lưu cập nhật" : "Thêm sản phẩm"}
              </button>
              {editingProductId && (
                <button
                  type="button"
                  onClick={resetProdForm}
                  className="px-3 h-10 rounded-xl border border-slate-300 text-xs font-semibold text-slate-600"
                >
                  Hủy
                </button>
              )}
            </div>
          </form>

          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3">Sản phẩm</th>
                    <th className="px-4 py-3">Danh mục</th>
                    <th className="px-4 py-3">Giá bán</th>
                    <th className="px-4 py-3">Tồn kho</th>
                    <th className="px-4 py-3">Trạng thái</th>
                    <th className="px-4 py-3 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {products.map((p) => (
                    <tr key={p.product_id}>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <img
                            src={p.image_url || "/images/products/yonex-racket.jpg"}
                            alt={p.product_name}
                            className="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0"
                          />
                          <div>
                            <div className="font-bold text-slate-900">{p.product_name}</div>
                            <div className="text-xs text-slate-500 line-clamp-1">{p.description}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">{p.category_name}</td>
                      <td className="px-4 py-3 font-semibold text-emerald-700">{formatVND(p.price)}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`font-bold ${p.is_low_stock ? "text-rose-600" : "text-slate-800"}`}
                        >
                          {p.stock_quantity}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                            p.status
                              ? "bg-emerald-100 text-emerald-700 border-emerald-200"
                              : "bg-slate-100 text-slate-600 border-slate-200"
                          }`}
                        >
                          {p.status ? "Đang bán" : "Ngừng bán"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap space-x-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingProductId(p.product_id);
                            setProdForm({
                              category_id: String(p.category_id),
                              product_name: p.product_name,
                              price: String(Math.round(Number(p.price))),
                              description: p.description || "",
                              image_url: p.image_url || "",
                              status: p.status,
                              initial_quantity: String(p.stock_quantity),
                              min_threshold: String(p.min_threshold),
                            });
                          }}
                          className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:text-emerald-600"
                          title="Sửa sản phẩm"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeactivateProduct(p)}
                          className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:text-rose-600"
                          title="Ngừng bán"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {!loading && !error && tab === "categories" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          <form
            onSubmit={handleSaveCategory}
            className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3.5 shadow-sm"
          >
            <h2 className="text-base font-bold text-slate-900">
              {editingCatId ? `Cập nhật danh mục #${editingCatId}` : "Thêm danh mục mới"}
            </h2>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Tên danh mục *</label>
              <input
                type="text"
                required
                value={catForm.category_name}
                onChange={(e) => setCatForm({ ...catForm, category_name: e.target.value })}
                className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Mô tả</label>
              <textarea
                rows={3}
                value={catForm.description}
                onChange={(e) => setCatForm({ ...catForm, description: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={catForm.status}
                onChange={(e) => setCatForm({ ...catForm, status: e.target.checked })}
                className="rounded border-slate-300 text-emerald-600"
              />
              Hiển thị danh mục
            </label>
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={saving}
                className="flex-1 h-10 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700"
              >
                {editingCatId ? "Lưu cập nhật" : "Thêm danh mục"}
              </button>
              {editingCatId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingCatId(null);
                    setCatForm({ category_name: "", description: "", status: true });
                  }}
                  className="px-3 h-10 rounded-xl border border-slate-300 text-xs font-semibold text-slate-600"
                >
                  Hủy
                </button>
              )}
            </div>
          </form>

          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">ID</th>
                  <th className="px-4 py-3">Tên danh mục</th>
                  <th className="px-4 py-3">Mô tả</th>
                  <th className="px-4 py-3">Trạng thái</th>
                  <th className="px-4 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {categories.map((cat) => (
                  <tr key={cat.category_id}>
                    <td className="px-4 py-3 font-mono">{cat.category_id}</td>
                    <td className="px-4 py-3 font-bold text-slate-900">{cat.category_name}</td>
                    <td className="px-4 py-3 text-slate-600">{cat.description || "-"}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                          cat.status
                            ? "bg-emerald-100 text-emerald-700 border-emerald-200"
                            : "bg-slate-100 text-slate-600 border-slate-200"
                        }`}
                      >
                        {cat.status ? "Hiển thị" : "Đang ẩn"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap space-x-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCatId(cat.category_id);
                          setCatForm({
                            category_name: cat.category_name,
                            description: cat.description || "",
                            status: cat.status,
                          });
                        }}
                        className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:text-emerald-600"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteCategory(cat)}
                        className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:text-rose-600"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
