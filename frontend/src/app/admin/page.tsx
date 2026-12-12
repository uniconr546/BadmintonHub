"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CalendarCheck,
  DollarSign,
  Package,
  RefreshCw,
  ShoppingBag,
  TrendingUp,
} from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { EmptyState, ErrorState, LoadingState, StatusBadge } from "@/components/ui/States";
import { api, ApiError } from "@/lib/api";
import { formatDate, formatVND } from "@/lib/format";
import type { DashboardSummary } from "@/types";

export default function AdminDashboardPage() {
  const [period, setPeriod] = useState<string>("all");
  const [fromDate, setFromDate] = useState<string>("");
  const [toDate, setToDate] = useState<string>("");
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadSummary = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (fromDate || toDate) {
        if (fromDate) params.set("from_date", fromDate);
        if (toDate) params.set("to_date", toDate);
      } else if (period !== "all") {
        params.set("period", period);
      }
      const query = params.toString() ? `?${params.toString()}` : "";
      const res = await api.get<DashboardSummary>(`/dashboard/summary/${query}`);
      setSummary(res.data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Không thể tải dữ liệu Dashboard.");
    } finally {
      setLoading(false);
    }
  }, [period, fromDate, toDate]);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  const maxDailyRevenue =
    summary && summary.revenue_by_date.length > 0
      ? Math.max(...summary.revenue_by_date.map((r) => r.revenue), 1)
      : 1;

  return (
    <AdminShell
      title="Dashboard"
      subtitle="Tổng quan hoạt động và doanh thu hệ thống Badminton Hub"
      allowedRoles={["Admin"]}
    >
      {/* Period Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 mb-6 flex flex-wrap items-end justify-between gap-4 shadow-sm">
        <div className="flex flex-wrap gap-2">
          {[
            { value: "all", label: "Tất cả" },
            { value: "day", label: "Hôm nay" },
            { value: "week", label: "7 ngày" },
            { value: "month", label: "Tháng này" },
          ].map((p) => (
            <button
              key={p.value}
              type="button"
              onClick={() => {
                setFromDate("");
                setToDate("");
                setPeriod(p.value);
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition ${
                !fromDate && !toDate && period === p.value
                  ? "bg-emerald-600 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-end gap-2">
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">Từ ngày</label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="h-9 px-3 rounded-lg border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">Đến ngày</label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="h-9 px-3 rounded-lg border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
          <button
            type="button"
            onClick={loadSummary}
            className="h-9 inline-flex items-center gap-1.5 px-3.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Làm mới
          </button>
        </div>
      </div>

      {loading && <LoadingState message="Đang tổng hợp số liệu thống kê..." />}
      {!loading && error && <ErrorState message={error} onRetry={loadSummary} />}

      {!loading && !error && summary && (
        <div className="space-y-6">
          {/* KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-slate-500 uppercase">Tổng doanh thu</p>
                <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <DollarSign className="w-5 h-5" />
                </div>
              </div>
              <p className="text-2xl font-extrabold text-slate-900 mt-2">
                {formatVND(summary.metrics.total_revenue)}
              </p>
              <div className="mt-2 pt-2 border-t border-slate-100 flex justify-between text-xs text-slate-500">
                <span>Đặt sân: {formatVND(summary.metrics.booking_revenue)}</span>
                <span>Bán hàng: {formatVND(summary.metrics.product_revenue)}</span>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-slate-500 uppercase">Lượt đặt sân</p>
                <div className="w-9 h-9 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
                  <CalendarCheck className="w-5 h-5" />
                </div>
              </div>
              <p className="text-2xl font-extrabold text-slate-900 mt-2">
                {summary.metrics.total_bookings}
              </p>
              <p className="text-xs text-slate-500 mt-2">Phiếu đặt sân hợp lệ (không tính đã hủy)</p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-slate-500 uppercase">Đơn hàng</p>
                <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                  <Package className="w-5 h-5" />
                </div>
              </div>
              <p className="text-2xl font-extrabold text-slate-900 mt-2">
                {summary.metrics.total_orders}
              </p>
              <p className="text-xs text-slate-500 mt-2">Đơn hàng sản phẩm đang hoạt động</p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-slate-500 uppercase">Sản phẩm & Kho</p>
                <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                  <ShoppingBag className="w-5 h-5" />
                </div>
              </div>
              <p className="text-2xl font-extrabold text-slate-900 mt-2">
                {summary.metrics.total_products}
              </p>
              <p
                className={`text-xs mt-2 font-medium ${
                  summary.metrics.low_stock_count > 0 ? "text-rose-600" : "text-emerald-600"
                }`}
              >
                {summary.metrics.low_stock_count > 0
                  ? `${summary.metrics.low_stock_count} sản phẩm sắp hết hàng`
                  : "Tồn kho ổn định"}
              </p>
            </div>
          </div>

          {/* Revenue Chart + Low Stock Alerts */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-bold text-slate-900 inline-flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-emerald-600" />
                  Doanh thu đã thanh toán theo ngày
                </h2>
              </div>

              {summary.revenue_by_date.length === 0 ? (
                <p className="text-sm text-slate-500 py-10 text-center">
                  Chưa có giao dịch thanh toán thành công trong khoảng thời gian đã chọn.
                </p>
              ) : (
                <div className="space-y-3">
                  {summary.revenue_by_date.map((item) => {
                    const pct = Math.max(6, Math.round((item.revenue / maxDailyRevenue) * 100));
                    return (
                      <div key={item.date} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="font-medium text-slate-600">{formatDate(item.date)}</span>
                          <span className="font-bold text-emerald-700">{formatVND(item.revenue)}</span>
                        </div>
                        <div className="h-3 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-emerald-500 rounded-full transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-bold text-slate-900 inline-flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-500" />
                  Cảnh báo sắp hết hàng
                </h2>
                <Link href="/admin/inventory" className="text-xs font-semibold text-emerald-600 hover:underline">
                  Quản lý kho
                </Link>
              </div>
              {summary.low_stock_products.length === 0 ? (
                <p className="text-sm text-slate-500 py-8 text-center">
                  Tất cả sản phẩm đều trên ngưỡng tồn tối thiểu.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {summary.low_stock_products.map((item) => (
                    <li key={item.inventory_id} className="py-2.5 flex items-center justify-between text-sm">
                      <div className="min-w-0 pr-2">
                        <p className="font-semibold text-slate-800 truncate">{item.product_name}</p>
                        <p className="text-xs text-slate-500">Ngưỡng tối thiểu: {item.min_threshold}</p>
                      </div>
                      <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-700 shrink-0">
                        Còn {item.quantity}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Recent Bookings */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-slate-900">Đặt sân gần đây</h2>
              <Link href="/admin/bookings" className="text-xs font-semibold text-emerald-600 hover:underline">
                Xem tất cả
              </Link>
            </div>
            {summary.recent_bookings.length === 0 ? (
              <EmptyState title="Chưa có phiếu đặt sân nào" description="Dữ liệu đặt sân mới nhất sẽ hiển thị tại đây." />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="text-xs uppercase text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="py-3 pr-4">Mã</th>
                      <th className="py-3 pr-4">Khách hàng</th>
                      <th className="py-3 pr-4">Sân & Khung giờ</th>
                      <th className="py-3 pr-4">Ngày</th>
                      <th className="py-3 pr-4">Tổng tiền</th>
                      <th className="py-3 pr-4">Trạng thái</th>
                      <th className="py-3">Thanh toán</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {summary.recent_bookings.map((bk) => (
                      <tr key={bk.booking_id}>
                        <td className="py-3 pr-4 font-mono font-bold text-slate-900">#BK{bk.booking_id}</td>
                        <td className="py-3 pr-4">{bk.user_name}</td>
                        <td className="py-3 pr-4 text-xs text-slate-600">
                          {bk.details.map((d) => `${d.court_name} (${d.start_time}-${d.end_time})`).join(", ")}
                        </td>
                        <td className="py-3 pr-4">{formatDate(bk.booking_date)}</td>
                        <td className="py-3 pr-4 font-semibold text-emerald-700">{formatVND(bk.total_amount)}</td>
                        <td className="py-3 pr-4"><StatusBadge status={bk.status} /></td>
                        <td className="py-3"><StatusBadge status={bk.payment_status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Recent Orders */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-slate-900">Đơn hàng gần đây</h2>
              <Link href="/admin/orders" className="text-xs font-semibold text-emerald-600 hover:underline">
                Xem tất cả
              </Link>
            </div>
            {summary.recent_orders.length === 0 ? (
              <EmptyState title="Chưa có đơn hàng nào" description="Đơn hàng mua sản phẩm mới nhất sẽ hiển thị tại đây." />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="text-xs uppercase text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="py-3 pr-4">Mã</th>
                      <th className="py-3 pr-4">Khách hàng</th>
                      <th className="py-3 pr-4">Tổng tiền</th>
                      <th className="py-3 pr-4">Trạng thái</th>
                      <th className="py-3">Thanh toán</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {summary.recent_orders.map((ord) => (
                      <tr key={ord.order_id}>
                        <td className="py-3 pr-4 font-mono font-bold text-slate-900">#OD{ord.order_id}</td>
                        <td className="py-3 pr-4">{ord.user_name}</td>
                        <td className="py-3 pr-4 font-semibold text-emerald-700">{formatVND(ord.total_amount)}</td>
                        <td className="py-3 pr-4"><StatusBadge status={ord.status} /></td>
                        <td className="py-3"><StatusBadge status={ord.payment_status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </AdminShell>
  );
}
