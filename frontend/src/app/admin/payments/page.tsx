"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, RefreshCw, XCircle } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { EmptyState, ErrorState, LoadingState, StatusBadge } from "@/components/ui/States";
import { useToast } from "@/context/ToastContext";
import { api, ApiError } from "@/lib/api";
import { formatDateTime, formatVND, getStatusLabel } from "@/lib/format";
import type { Payment } from "@/types";

export default function AdminPaymentsPage() {
  const toast = useToast();
  const [payments, setPayments] = useState<Payment[]>([]);
  const [targetType, setTargetType] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const loadPayments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (targetType) params.set("target_type", targetType);
      if (statusFilter) params.set("payment_status", statusFilter);
      const q = params.toString() ? `?${params.toString()}` : "";
      const res = await api.get<Payment[]>(`/payments/${q}`);
      setPayments(res.data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Không thể tải danh sách giao dịch thanh toán.");
    } finally {
      setLoading(false);
    }
  }, [targetType, statusFilter]);

  useEffect(() => {
    loadPayments();
  }, [loadPayments]);

  const handleConfirm = async (paymentId: number, newStatus: "Paid" | "Failed") => {
    const label = newStatus === "Paid" ? "xác nhận ĐÃ THANH TOÁN" : "đánh dấu THẤT BẠI";
    if (!window.confirm(`Bạn có chắc muốn ${label} cho giao dịch #${paymentId}?`)) return;
    setBusyId(paymentId);
    try {
      await api.post(`/payments/${paymentId}/confirm/`, { payment_status: newStatus });
      toast.success(`Đã cập nhật giao dịch #${paymentId} thành ${newStatus}.`);
      await loadPayments();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Xác nhận thanh toán thất bại.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AdminShell
      title="Quản lý thanh toán"
      subtitle="Đối soát và xác nhận giao dịch thanh toán đặt sân & đơn hàng (lưu vết ConfirmedBy)"
      allowedRoles={["Admin", "Staff"]}
    >
      <div className="bg-white rounded-2xl border border-slate-200 p-4 mb-6 flex flex-wrap items-end gap-3 shadow-sm">
        <div>
          <label className="block text-xs font-semibold text-slate-500 mb-1">Đối tượng</label>
          <select
            value={targetType}
            onChange={(e) => setTargetType(e.target.value)}
            className="h-10 px-3 rounded-xl border border-slate-300 text-sm bg-white"
          >
            <option value="">Tất cả</option>
            <option value="Booking">Đặt sân (Booking)</option>
            <option value="Order">Đơn hàng (Order)</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-500 mb-1">Trạng thái</label>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-10 px-3 rounded-xl border border-slate-300 text-sm bg-white"
          >
            <option value="">Tất cả trạng thái</option>
            <option value="Pending">Chờ xác nhận</option>
            <option value="Paid">Đã thanh toán</option>
            <option value="Failed">Thất bại</option>
            <option value="Refunded">Đã hoàn tiền</option>
          </select>
        </div>
        <button
          type="button"
          onClick={loadPayments}
          className="h-10 inline-flex items-center gap-1.5 px-4 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 ml-auto"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Làm mới
        </button>
      </div>

      {loading && <LoadingState message="Đang tải danh sách thanh toán..." />}
      {!loading && error && <ErrorState message={error} onRetry={loadPayments} />}

      {!loading && !error && payments.length === 0 && (
        <EmptyState
          title="Chưa có giao dịch thanh toán nào"
          description="Các yêu cầu thanh toán từ khách hàng sẽ hiển thị tại đây để nhân viên xác nhận."
        />
      )}

      {!loading && !error && payments.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Mã GD</th>
                  <th className="px-4 py-3">Khách hàng</th>
                  <th className="px-4 py-3">Đối tượng (XOR)</th>
                  <th className="px-4 py-3">Phương thức</th>
                  <th className="px-4 py-3">Số tiền</th>
                  <th className="px-4 py-3">Trạng thái</th>
                  <th className="px-4 py-3">Xác nhận bởi</th>
                  <th className="px-4 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payments.map((p) => (
                  <tr key={p.payment_id} className="hover:bg-slate-50/50">
                    <td className="px-4 py-3 font-mono text-xs">
                      <div className="font-bold text-slate-900">#{p.payment_id}</div>
                      {p.transaction_code && (
                        <div className="text-[11px] text-slate-400">{p.transaction_code}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-800">{p.customer_name || "-"}</td>
                    <td className="px-4 py-3 font-medium">
                      {p.booking_id ? `Đặt sân #BK${p.booking_id}` : `Đơn hàng #OD${p.order_id}`}
                    </td>
                    <td className="px-4 py-3">{getStatusLabel(p.payment_method)}</td>
                    <td className="px-4 py-3 font-bold text-emerald-700">{formatVND(p.amount)}</td>
                    <td className="px-4 py-3"><StatusBadge status={p.payment_status} /></td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      <div>{p.confirmed_by_name || (p.payment_status === "Paid" ? "Đã đối soát" : "-")}</div>
                      <div className="text-[11px] text-slate-400">
                        {formatDateTime(p.payment_date || p.created_at)}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {p.payment_status === "Pending" ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busyId === p.payment_id}
                            onClick={() => handleConfirm(p.payment_id, "Paid")}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" /> Đã thu
                          </button>
                          <button
                            type="button"
                            disabled={busyId === p.payment_id}
                            onClick={() => handleConfirm(p.payment_id, "Failed")}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 text-rose-600 text-xs font-semibold hover:bg-rose-50 disabled:opacity-50"
                          >
                            <XCircle className="w-3.5 h-3.5" /> Thất bại
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">Đã xử lý</span>
                      )}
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
