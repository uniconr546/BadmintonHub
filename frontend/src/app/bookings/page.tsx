"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CalendarDays, CreditCard, Loader2, XCircle } from "lucide-react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { EmptyState, ErrorState, LoadingState, StatusBadge } from "@/components/ui/States";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { api, ApiError } from "@/lib/api";
import { formatDate, formatDateTime, formatVND } from "@/lib/format";
import type { Booking } from "@/types";

export default function MyBookingsPage() {
  const { user } = useAuth();
  const toast = useToast();

  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<number | null>(null);

  const loadBookings = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<Booking[]>("/bookings/?mine=1");
      setBookings(res.data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Không thể tải lịch sử đặt sân.");
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const handleCancel = async (bookingId: number) => {
    if (!window.confirm(`Bạn có chắc muốn hủy phiếu đặt sân #BK${bookingId}? Khung giờ sẽ được giải phóng.`)) {
      return;
    }
    setCancellingId(bookingId);
    try {
      await api.post(`/bookings/${bookingId}/cancel/`);
      toast.success(`Đã hủy phiếu đặt sân #BK${bookingId}.`);
      await loadBookings();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Hủy đặt sân thất bại.");
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <ProtectedRoute>
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Lịch đặt sân của tôi</h1>
            <p className="text-sm text-slate-500 mt-1">
              Theo dõi trạng thái phiếu đặt sân, thanh toán và hủy sân khi cần
            </p>
          </div>
          <Link
            href="/booking"
            className="px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 transition"
          >
            + Đặt sân mới
          </Link>
        </div>

        {loading && <LoadingState message="Đang tải lịch sử đặt sân..." />}
        {!loading && error && <ErrorState message={error} onRetry={loadBookings} />}

        {!loading && !error && bookings.length === 0 && (
          <EmptyState
            title="Bạn chưa có lịch đặt sân nào"
            description="Hãy chọn ngày và khung giờ phù hợp để đặt sân cầu lông ngay."
            action={
              <Link
                href="/booking"
                className="inline-flex items-center px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700"
              >
                Đặt sân ngay
              </Link>
            }
          />
        )}

        {!loading && !error && bookings.length > 0 && (
          <div className="space-y-4">
            {bookings.map((bk) => {
              const canCancel = bk.status === "Pending" || bk.status === "Confirmed";
              const canPay = bk.status !== "Cancelled" && bk.payment_status !== "Paid";

              return (
                <div
                  key={bk.booking_id}
                  className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-100">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-slate-900">#BK{bk.booking_id}</span>
                        <StatusBadge status={bk.status} />
                        <StatusBadge status={bk.payment_status} />
                      </div>
                      <p className="text-xs text-slate-500 mt-1.5 inline-flex items-center gap-1.5">
                        <CalendarDays className="w-3.5 h-3.5 text-emerald-600" />
                        Ngày chơi: <strong className="text-slate-700">{formatDate(bk.booking_date)}</strong>
                        <span>•</span>
                        Tạo lúc: {formatDateTime(bk.created_at)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-slate-500">Tổng tiền</p>
                      <p className="text-lg font-extrabold text-emerald-600">
                        {formatVND(bk.total_amount)}
                      </p>
                    </div>
                  </div>

                  <div className="py-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {bk.details.map((d) => (
                      <div
                        key={d.booking_detail_id}
                        className="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between text-sm"
                      >
                        <div>
                          <span className="font-semibold text-slate-800">{d.court_name}</span>
                          <span className="text-slate-400 mx-2">|</span>
                          <span className="text-slate-600">
                            {d.start_time} - {d.end_time}
                          </span>
                        </div>
                        <span className="font-semibold text-emerald-700">{formatVND(d.price)}</span>
                      </div>
                    ))}
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex flex-wrap justify-end gap-2">
                    {canPay && (
                      <Link
                        href={`/payment?booking_id=${bk.booking_id}`}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 transition"
                      >
                        <CreditCard className="w-4 h-4" /> Thanh toán ngay
                      </Link>
                    )}
                    {canCancel && (
                      <button
                        type="button"
                        disabled={cancellingId === bk.booking_id}
                        onClick={() => handleCancel(bk.booking_id)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-rose-200 text-rose-600 text-xs font-semibold hover:bg-rose-50 disabled:opacity-50 transition"
                      >
                        {cancellingId === bk.booking_id ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <XCircle className="w-4 h-4" />
                        )}
                        Hủy đặt sân
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </ProtectedRoute>
  );
}
