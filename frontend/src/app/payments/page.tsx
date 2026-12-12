"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { EmptyState, ErrorState, LoadingState, StatusBadge } from "@/components/ui/States";
import { useAuth } from "@/context/AuthContext";
import { api, ApiError } from "@/lib/api";
import { formatDateTime, formatVND, getStatusLabel } from "@/lib/format";
import type { Payment } from "@/types";

export default function PaymentHistoryPage() {
  const { user } = useAuth();
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadPayments = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<Payment[]>("/payments/?mine=1");
      setPayments(res.data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Không thể tải lịch sử thanh toán.");
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadPayments();
  }, [loadPayments]);

  return (
    <ProtectedRoute>
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-slate-900">Lịch sử thanh toán</h1>
          <p className="text-sm text-slate-500 mt-1">
            Danh sách toàn bộ giao dịch đặt sân và đơn hàng bạn đã thực hiện
          </p>
        </div>

        {loading && <LoadingState message="Đang tải lịch sử thanh toán..." />}
        {!loading && error && <ErrorState message={error} onRetry={loadPayments} />}

        {!loading && !error && payments.length === 0 && (
          <EmptyState
            title="Chưa có giao dịch thanh toán nào"
            description="Lịch sử thanh toán sẽ hiển thị tại đây ngay khi bạn thanh toán đặt sân hoặc đơn hàng."
          />
        )}

        {!loading && !error && payments.length > 0 && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="px-5 py-3.5">Mã GD</th>
                    <th className="px-5 py-3.5">Đối tượng</th>
                    <th className="px-5 py-3.5">Phương thức</th>
                    <th className="px-5 py-3.5">Số tiền</th>
                    <th className="px-5 py-3.5">Trạng thái</th>
                    <th className="px-5 py-3.5">Người xác nhận</th>
                    <th className="px-5 py-3.5">Thời gian</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {payments.map((p) => (
                    <tr key={p.payment_id} className="hover:bg-slate-50/60">
                      <td className="px-5 py-3.5 font-mono text-xs">
                        <div className="font-bold text-slate-900">#{p.payment_id}</div>
                        {p.transaction_code && (
                          <div className="text-[11px] text-slate-400">{p.transaction_code}</div>
                        )}
                      </td>
                      <td className="px-5 py-3.5 font-medium text-slate-800">
                        {p.booking_id ? `Đặt sân #BK${p.booking_id}` : `Đơn hàng #OD${p.order_id}`}
                      </td>
                      <td className="px-5 py-3.5">{getStatusLabel(p.payment_method)}</td>
                      <td className="px-5 py-3.5 font-bold text-emerald-700">
                        {formatVND(p.amount)}
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusBadge status={p.payment_status} />
                      </td>
                      <td className="px-5 py-3.5 text-slate-600">
                        {p.confirmed_by_name || (p.payment_status === "Paid" ? "Đã đối soát" : "-")}
                      </td>
                      <td className="px-5 py-3.5 text-slate-500">
                        {formatDateTime(p.payment_date || p.created_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </ProtectedRoute>
  );
}
