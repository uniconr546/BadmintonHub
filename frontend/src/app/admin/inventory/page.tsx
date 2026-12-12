"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AlertTriangle, ArrowDownUp, History, Loader2, SlidersHorizontal } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { EmptyState, ErrorState, LoadingState, StatusBadge } from "@/components/ui/States";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { api, ApiError } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import type { InventoryItem, InventoryTransaction } from "@/types";

export default function AdminInventoryPage() {
  const { user } = useAuth();
  const toast = useToast();
  const isAdmin = user?.role_name === "Admin";

  const [tab, setTab] = useState<"stock" | "history">("stock");
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [transactions, setTransactions] = useState<InventoryTransaction[]>([]);
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [moveForm, setMoveForm] = useState({
    product_id: "",
    transaction_type: "Import" as "Import" | "Export",
    quantity: "5",
    note: "",
  });

  const loadInventory = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const q = lowStockOnly ? "?low_stock=1" : "";
      const invRes = await api.get<InventoryItem[]>(`/inventory/${q}`);
      setItems(invRes.data);
      if (invRes.data.length > 0 && !moveForm.product_id) {
        setMoveForm((prev) => ({ ...prev, product_id: String(invRes.data[0].product_id) }));
      }
      if (isAdmin) {
        const txRes = await api.get<InventoryTransaction[]>("/inventory/transactions/");
        setTransactions(txRes.data);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Không thể tải dữ liệu tồn kho.");
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lowStockOnly, isAdmin]);

  useEffect(() => {
    loadInventory();
  }, [loadInventory]);

  const handleRecordMovement = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post("/inventory/transactions/", {
        product_id: Number(moveForm.product_id),
        transaction_type: moveForm.transaction_type,
        quantity: Number(moveForm.quantity),
        note: moveForm.note.trim() || undefined,
      });
      toast.success(
        `Đã ghi nhận phiếu ${moveForm.transaction_type === "Import" ? "Nhập kho" : "Xuất kho"} thành công.`
      );
      setMoveForm((prev) => ({ ...prev, quantity: "5", note: "" }));
      await loadInventory();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Ghi nhận giao dịch kho thất bại.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateThreshold = async (item: InventoryItem) => {
    const raw = window.prompt(
      `Nhập ngưỡng tồn tối thiểu cảnh báo hết hàng (MinThreshold) cho "${item.product_name}":`,
      String(item.min_threshold)
    );
    if (raw === null) return;
    const val = Number(raw);
    if (Number.isNaN(val) || val < 0) {
      toast.error("Ngưỡng tồn tối thiểu phải là số >= 0.");
      return;
    }
    try {
      await api.patch(`/inventory/${item.product_id}/threshold/`, { min_threshold: val });
      toast.success(`Đã cập nhật ngưỡng tối thiểu cho "${item.product_name}" → ${val}.`);
      await loadInventory();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Cập nhật ngưỡng thất bại.");
    }
  };

  const lowStockCount = items.filter((i) => i.is_low_stock).length;

  return (
    <AdminShell
      title="Quản lý tồn kho"
      subtitle="Theo dõi số lượng tồn, cảnh báo sắp hết hàng và ghi nhận phiếu nhập/xuất kho"
      allowedRoles={["Admin", "Staff"]}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTab("stock")}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold transition ${
              tab === "stock"
                ? "bg-emerald-600 text-white shadow-sm"
                : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
            }`}
          >
            <ArrowDownUp className="w-4 h-4" /> Tồn kho hiện tại
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setTab("history")}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold transition ${
                tab === "history"
                  ? "bg-emerald-600 text-white shadow-sm"
                  : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
              }`}
            >
              <History className="w-4 h-4" /> Lịch sử nhập/xuất ({transactions.length})
            </button>
          )}
        </div>

        {tab === "stock" && (
          <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={lowStockOnly}
              onChange={(e) => setLowStockOnly(e.target.checked)}
              className="rounded border-slate-300 text-rose-600"
            />
            <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
            Chỉ xem hàng sắp hết ({lowStockCount})
          </label>
        )}
      </div>

      {loading && <LoadingState message="Đang tải dữ liệu tồn kho..." />}
      {!loading && error && <ErrorState message={error} onRetry={loadInventory} />}

      {!loading && !error && tab === "stock" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {/* Import / Export Form */}
          <form
            onSubmit={handleRecordMovement}
            className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3.5 shadow-sm"
          >
            <h2 className="text-base font-bold text-slate-900">Ghi nhận phiếu Nhập / Xuất kho</h2>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Sản phẩm *</label>
              <select
                required
                value={moveForm.product_id}
                onChange={(e) => setMoveForm({ ...moveForm, product_id: e.target.value })}
                className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm bg-white"
              >
                {items.map((item) => (
                  <option key={item.product_id} value={item.product_id}>
                    {item.product_name} (Tồn: {item.quantity})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Loại phiếu *</label>
                <select
                  value={moveForm.transaction_type}
                  onChange={(e) =>
                    setMoveForm({
                      ...moveForm,
                      transaction_type: e.target.value as "Import" | "Export",
                    })
                  }
                  className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  <option value="Import">Nhập kho (Import)</option>
                  <option value="Export">Xuất kho (Export)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Số lượng *</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={moveForm.quantity}
                  onChange={(e) => setMoveForm({ ...moveForm, quantity: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Lý do / Ghi chú</label>
              <textarea
                rows={2}
                value={moveForm.note}
                onChange={(e) => setMoveForm({ ...moveForm, note: e.target.value })}
                placeholder="VD: Nhập lô hàng nhà cung cấp tháng 11..."
                className="w-full p-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={submitting || items.length === 0}
              className="w-full h-10 inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-60"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              Lưu giao dịch kho
            </button>
          </form>

          {/* Stock Table */}
          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            {items.length === 0 ? (
              <EmptyState title="Không có bản ghi tồn kho phù hợp" description="Thử bỏ bộ lọc cảnh báo sắp hết hàng." />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3">Sản phẩm</th>
                      <th className="px-4 py-3">Tồn hiện có</th>
                      <th className="px-4 py-3">Ngưỡng tối thiểu</th>
                      <th className="px-4 py-3">Trạng thái</th>
                      <th className="px-4 py-3">Cập nhật</th>
                      {isAdmin && <th className="px-4 py-3 text-right">Ngưỡng</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {items.map((item) => (
                      <tr key={item.inventory_id}>
                        <td className="px-4 py-3">
                          <div className="font-bold text-slate-900">{item.product_name}</div>
                          <div className="text-xs text-slate-500">{item.category_name}</div>
                        </td>
                        <td className="px-4 py-3 font-extrabold text-slate-900">{item.quantity}</td>
                        <td className="px-4 py-3 text-slate-600">{item.min_threshold}</td>
                        <td className="px-4 py-3">
                          {item.is_low_stock ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-100 text-rose-700 border border-rose-200">
                              <AlertTriangle className="w-3 h-3" /> Sắp hết hàng
                            </span>
                          ) : (
                            <span className="inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-700 border border-emerald-200">
                              Ổn định
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-500">
                          {formatDateTime(item.updated_at)}
                        </td>
                        {isAdmin && (
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => handleUpdateThreshold(item)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-600 hover:text-emerald-600"
                              title="Chỉnh ngưỡng cảnh báo"
                            >
                              <SlidersHorizontal className="w-3.5 h-3.5" /> Sửa
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {!loading && !error && tab === "history" && isAdmin && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          {transactions.length === 0 ? (
            <EmptyState title="Chưa có lịch sử nhập/xuất kho" description="Các biến động kho sẽ hiển thị tại đây." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3">Mã</th>
                    <th className="px-4 py-3">Sản phẩm</th>
                    <th className="px-4 py-3">Loại</th>
                    <th className="px-4 py-3">Số lượng</th>
                    <th className="px-4 py-3">Người thực hiện</th>
                    <th className="px-4 py-3">Ghi chú</th>
                    <th className="px-4 py-3">Thời gian</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {transactions.map((tx) => (
                    <tr key={tx.transaction_id}>
                      <td className="px-4 py-3 font-mono text-xs">#{tx.transaction_id}</td>
                      <td className="px-4 py-3 font-semibold text-slate-900">{tx.product_name}</td>
                      <td className="px-4 py-3"><StatusBadge status={tx.transaction_type} /></td>
                      <td className="px-4 py-3 font-bold">
                        {tx.transaction_type === "Import" ? `+${tx.quantity}` : `-${tx.quantity}`}
                      </td>
                      <td className="px-4 py-3 text-slate-600">{tx.user_name || "Hệ thống"}</td>
                      <td className="px-4 py-3 text-xs text-slate-500">{tx.note || "-"}</td>
                      <td className="px-4 py-3 text-xs text-slate-500">{formatDateTime(tx.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </AdminShell>
  );
}
