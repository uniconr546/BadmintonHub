"use client";

import React, { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { EmptyState, ErrorState, LoadingState, StatusBadge } from "@/components/ui/States";
import { useToast } from "@/context/ToastContext";
import { api, ApiError } from "@/lib/api";
import { formatDateTime, formatVND } from "@/lib/format";
import type { Order } from "@/types";

export default function AdminOrdersPage() {
  const toast = useToast();
  const [orders, setOrders] = useState<Order[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [payFilter, setPayFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<number | null>(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (statusFilter) params.set("status", statusFilter);
      if (payFilter) params.set("payment_status", payFilter);
      const q = params.toString() ? `?${params.toString()}` : "";
      const res = await api.get<Order[]>(`/orders/${q}`);
      setOrders(res.data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Không thể tải danh sách đơn hàng.");
    } finally {
      setLoading(false);
    }
  }, [statusFilter, payFilter]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const handleStatusChange = async (orderId: number, newStatus: Order["status"]) => {
    if (
      newStatus === "Cancelled" &&
      !window.confirm(`Hủy đơn hàng #OD${orderId}? Số lượng tồn kho sẽ tự động được hoàn lại.`)
    ) {
      return;
    }
    setUpdatingId(orderId);
    try {
      await api.patch(`/orders/${orderId}/status/`, { status: newStatus });
      toast.success(`Đã cập nhật trạng thái đơn #OD${orderId} → ${newStatus}.`);
      await loadOrders();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Cập nhật trạng thái đơn thất bại.");
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <AdminShell
      title="Quản lý đơn hàng"
      subtitle="Theo dõi và cập nhật tiến trình xử lý, giao nhận đơn hàng sản phẩm"
      allowedRoles={["Admin", "Staff"]}
    >
      <div className="bg-white rounded-2xl border border-slate-200 p-4 mb-6 flex flex-wrap items-end gap-3 shadow-sm">
        <div>
          <label className="block text-xs font-semibold text-slate-500 mb-1">Trạng thái đơn</label>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-10 px-3 rounded-xl border border-slate-300 text-sm bg-white"
          >
            <option value="">Tất cả</option>
            <option value="Pending">Chờ xác nhận</option>
            <option value="Confirmed">Đã xác nhận</option>
            <option value="Processing">Đang xử lý</option>
            <option value="Shipping">Đang giao hàng</option>
            <option value="Completed">Hoàn thành</option>
            <option value="Cancelled">Đã hủy</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-500 mb-1">Thanh toán</label>
          <select
            value={payFilter}
            onChange={(e) => setPayFilter(e.target.value)}
            className="h-10 px-3 rounded-xl border border-slate-300 text-sm bg-white"
          >
            <option value="">Tất cả</option>
            <option value="Pending">Chờ xác nhận</option>
            <option value="Paid">Đã thanh toán</option>
            <option value="Failed">Thất bại</option>
            <option value="Refunded">Đã hoàn tiền</option>
          </select>
        </div>
        <button
          type="button"
          onClick={loadOrders}
          className="h-10 inline-flex items-center gap-1.5 px-4 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 ml-auto"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Làm mới
        </button>
      </div>

      {loading && <LoadingState message="Đang tải danh sách đơn hàng..." />}
      {!loading && error && <ErrorState message={error} onRetry={loadOrders} />}

      {!loading && !error && orders.length === 0 && (
        <EmptyState title="Chưa có đơn hàng nào" description="Đơn hàng của khách sẽ hiển thị tại đây." />
      )}

      {!loading && !error && orders.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Mã đơn</th>
                  <th className="px-4 py-3">Khách hàng & Địa chỉ</th>
                  <th className="px-4 py-3">Chi tiết sản phẩm</th>
                  <th className="px-4 py-3">Tổng tiền</th>
                  <th className="px-4 py-3">Thanh toán</th>
                  <th className="px-4 py-3">Trạng thái</th>
                  <th className="px-4 py-3 text-right">Cập nhật</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {orders.map((ord) => (
                  <tr key={ord.order_id} className="hover:bg-slate-50/50">
                    <td className="px-4 py-3 font-mono text-xs">
                      <div className="font-bold text-slate-900">#OD{ord.order_id}</div>
                      <div className="text-[11px] text-slate-400">{formatDateTime(ord.order_date)}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{ord.user_name}</div>
                      <div className="text-xs text-slate-500">{ord.shipping_address || "-"}</div>
                      {ord.note && <div className="text-[11px] text-slate-400 italic">{ord.note}</div>}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 space-y-0.5">
                      {ord.details.map((d) => (
                        <div key={d.order_detail_id}>
                          {d.product_name} × {d.quantity} ({formatVND(d.price)})
                        </div>
                      ))}
                    </td>
                    <td className="px-4 py-3 font-bold text-emerald-700">{formatVND(ord.total_amount)}</td>
                    <td className="px-4 py-3"><StatusBadge status={ord.payment_status} /></td>
                    <td className="px-4 py-3"><StatusBadge status={ord.status} /></td>
                    <td className="px-4 py-3 text-right">
                      <select
                        disabled={
                          updatingId === ord.order_id ||
                          ord.status === "Cancelled" ||
                          ord.status === "Completed"
                        }
                        value={ord.status}
                        onChange={(e) =>
                          handleStatusChange(ord.order_id, e.target.value as Order["status"])
                        }
                        className="h-9 px-2.5 rounded-lg border border-slate-300 text-xs bg-white font-medium disabled:opacity-50"
                      >
                        <option value="Pending">Chờ xác nhận</option>
                        <option value="Confirmed">Đã xác nhận</option>
                        <option value="Processing">Đang xử lý</option>
                        <option value="Shipping">Đang giao hàng</option>
                        <option value="Completed">Hoàn thành</option>
                        <option value="Cancelled">Đã hủy</option>
                      </select>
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
