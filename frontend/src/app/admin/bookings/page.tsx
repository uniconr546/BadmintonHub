"use client";

import React, { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { EmptyState, ErrorState, LoadingState, StatusBadge } from "@/components/ui/States";
import { useToast } from "@/context/ToastContext";
import { api, ApiError } from "@/lib/api";
import { formatDate, formatVND } from "@/lib/format";
import type { Booking } from "@/types";

export default function AdminBookingsPage() {
  const toast = useToast();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [dateFilter, setDateFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<number | null>(null);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (dateFilter) params.set("date", dateFilter);
      if (statusFilter) params.set("status", statusFilter);
      const q = params.toString() ? `?${params.toString()}` : "";
      const res = await api.get<Booking[]>(`/bookings/${q}`);
      setBookings(res.data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Không thể tải danh sách đặt sân.");
    } finally {
      setLoading(false);
    }
  }, [dateFilter, statusFilter]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const handleStatusChange = async (bookingId: number, newStatus: Booking["status"]) => {
    setUpdatingId(bookingId);
    try {
      await api.patch(`/bookings/${bookingId}/status/`, { status: newStatus });
      toast.success(`Đã cập nhật trạng thái phiếu #BK${bookingId} → ${newStatus}.`);
      await loadBookings();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Cập nhật trạng thái thất bại.");
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <AdminShell
      title="Quản lý đặt sân"
      subtitle="Theo dõi, xác nhận, hoàn tất hoặc hủy lịch đặt sân của khách hàng"
      allowedRoles={["Admin", "Staff"]}
    >
      <div className="bg-white rounded-2xl border border-slate-200 p-4 mb-6 flex flex-wrap items-end gap-3 shadow-sm">
        <div>
          <label className="block text-xs font-semibold text-slate-500 mb-1">Ngày đặt sân</label>
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="h-10 px-3 rounded-xl border border-slate-300 text-sm"
          />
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
            <option value="Confirmed">Đã xác nhận</option>
            <option value="Completed">Hoàn thành</option>
            <option value="Cancelled">Đã hủy</option>
          </select>
        </div>
        <button
          type="button"
          onClick={() => {
            setDateFilter("");
            setStatusFilter("");
          }}
          className="h-10 px-3.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          Xóa lọc
        </button>
        <button
          type="button"
          onClick={loadBookings}
          className="h-10 inline-flex items-center gap-1.5 px-4 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 ml-auto"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Làm mới
        </button>
      </div>

      {loading && <LoadingState message="Đang tải danh sách phiếu đặt sân..." />}
      {!loading && error && <ErrorState message={error} onRetry={loadBookings} />}

      {!loading && !error && bookings.length === 0 && (
        <EmptyState
          title="Chưa có phiếu đặt sân phù hợp"
          description="Thử xóa bộ lọc hoặc chờ khách hàng tạo phiếu đặt sân mới."
        />
      )}

      {!loading && !error && bookings.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Mã</th>
                  <th className="px-4 py-3">Khách hàng</th>
                  <th className="px-4 py-3">Ngày & Chi tiết sân</th>
                  <th className="px-4 py-3">Tổng tiền</th>
                  <th className="px-4 py-3">Thanh toán</th>
                  <th className="px-4 py-3">Trạng thái phiếu</th>
                  <th className="px-4 py-3 text-right">Cập nhật</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {bookings.map((bk) => (
                  <tr key={bk.booking_id} className="hover:bg-slate-50/50">
                    <td className="px-4 py-3 font-mono font-bold text-slate-900">#BK{bk.booking_id}</td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{bk.user_name}</div>
                      <div className="text-xs text-slate-500">{bk.user_phone || bk.user_email}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-800">{formatDate(bk.booking_date)}</div>
                      <div className="text-xs text-slate-500 mt-0.5 space-y-0.5">
                        {bk.details.map((d) => (
                          <div key={d.booking_detail_id}>
                            {d.court_name}: {d.start_time} - {d.end_time} ({formatVND(d.price)})
                          </div>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-bold text-emerald-700">{formatVND(bk.total_amount)}</td>
                    <td className="px-4 py-3"><StatusBadge status={bk.payment_status} /></td>
                    <td className="px-4 py-3"><StatusBadge status={bk.status} /></td>
                    <td className="px-4 py-3 text-right">
                      <select
                        disabled={updatingId === bk.booking_id}
                        value={bk.status}
                        onChange={(e) =>
                          handleStatusChange(bk.booking_id, e.target.value as Booking["status"])
                        }
                        className="h-9 px-2.5 rounded-lg border border-slate-300 text-xs bg-white font-medium"
                      >
                        <option value="Pending">Chờ xác nhận</option>
                        <option value="Confirmed">Đã xác nhận</option>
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
