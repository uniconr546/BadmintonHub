"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CreditCard, Loader2, MapPin, Package, XCircle } from "lucide-react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { EmptyState, ErrorState, LoadingState, StatusBadge } from "@/components/ui/States";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { api, ApiError } from "@/lib/api";
import { formatDateTime, formatVND } from "@/lib/format";
import type { Order } from "@/types";

export default function MyOrdersPage() {
  const { user } = useAuth();
  const toast = useToast();

  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<number | null>(null);

  const loadOrders = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<Order[]>("/orders/?mine=1");
      setOrders(res.data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Không thể tải danh sách đơn hàng.");
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const handleCancelOrder = async (orderId: number) => {
    if (
      !window.confirm(
        `Bạn có chắc muốn hủy đơn hàng #OD${orderId}? Số lượng sản phẩm sẽ được tự động hoàn lại vào kho.`
      )
    ) {
      return;
    }
    setCancellingId(orderId);
    try {
      await api.post(`/orders/${orderId}/cancel/`);
      toast.success(`Đã hủy đơn hàng #OD${orderId} và hoàn lại tồn kho.`);
      await loadOrders();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Hủy đơn hàng thất bại.");
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <ProtectedRoute>
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Đơn hàng của tôi</h1>
            <p className="text-sm text-slate-500 mt-1">
              Theo dõi trạng thái xử lý, giao hàng, thanh toán và hủy đơn khi chưa giao
            </p>
          </div>
          <Link
            href="/products"
            className="px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 transition"
          >
            Tiếp tục mua sắm
          </Link>
        </div>

        {loading && <LoadingState message="Đang tải lịch sử đơn hàng..." />}
        {!loading && error && <ErrorState message={error} onRetry={loadOrders} />}

        {!loading && !error && orders.length === 0 && (
          <EmptyState
            title="Bạn chưa có đơn hàng nào"
            description="Hãy thêm trang thiết bị cầu lông vào giỏ hàng để đặt mua ngay."
            action={
              <Link
                href="/products"
                className="inline-flex items-center px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700"
              >
                Xem sản phẩm
              </Link>
            }
          />
        )}

        {!loading && !error && orders.length > 0 && (
          <div className="space-y-4">
            {orders.map((order) => {
              const canCancel = ["Pending", "Confirmed", "Processing"].includes(order.status);
              const canPay = order.status !== "Cancelled" && order.payment_status !== "Paid";

              return (
                <div
                  key={order.order_id}
                  className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-100">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-bold text-slate-900">#OD{order.order_id}</span>
                        <StatusBadge status={order.status} />
                        <StatusBadge status={order.payment_status} />
                      </div>
                      <p className="text-xs text-slate-500 mt-1.5">
                        Đặt lúc: {formatDateTime(order.order_date)}
                      </p>
                      {order.shipping_address && (
                        <p className="text-xs text-slate-600 mt-1 inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          {order.shipping_address}
                        </p>
                      )}
                      {order.note && (
                        <p className="text-xs text-slate-500 mt-0.5 italic">Ghi chú: {order.note}</p>
                      )}
                    </div>

                    <div className="text-right">
                      <p className="text-xs text-slate-500">Tổng giá trị</p>
                      <p className="text-lg font-extrabold text-emerald-600">
                        {formatVND(order.total_amount)}
                      </p>
                    </div>
                  </div>

                  <div className="py-3 space-y-2">
                    {order.details.map((d) => (
                      <div
                        key={d.order_detail_id}
                        className="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between gap-3 text-sm"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <Package className="w-4 h-4 text-emerald-600 shrink-0" />
                          <span className="font-semibold text-slate-800 truncate">{d.product_name}</span>
                          <span className="text-xs text-slate-500 shrink-0">
                            x{d.quantity} ({formatVND(d.price)})
                          </span>
                        </div>
                        <span className="font-semibold text-emerald-700 shrink-0">
                          {formatVND(d.subtotal)}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex flex-wrap justify-end gap-2">
                    {canPay && (
                      <Link
                        href={`/payment?order_id=${order.order_id}`}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 transition"
                      >
                        <CreditCard className="w-4 h-4" /> Thanh toán ngay
                      </Link>
                    )}
                    {canCancel && (
                      <button
                        type="button"
                        disabled={cancellingId === order.order_id}
                        onClick={() => handleCancelOrder(order.order_id)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-rose-200 text-rose-600 text-xs font-semibold hover:bg-rose-50 disabled:opacity-50 transition"
                      >
                        {cancellingId === order.order_id ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <XCircle className="w-4 h-4" />
                        )}
                        Hủy đơn hàng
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
