"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Loader2, Minus, Plus, Trash2 } from "lucide-react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/States";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { api, ApiError } from "@/lib/api";
import { formatVND } from "@/lib/format";
import type { Cart, Order } from "@/types";

export default function CartPage() {
  const router = useRouter();
  const { user, refreshCartCount } = useAuth();
  const toast = useToast();

  const [cart, setCart] = useState<Cart | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyItemId, setBusyItemId] = useState<number | null>(null);

  const [shippingAddress, setShippingAddress] = useState("");
  const [note, setNote] = useState("");
  const [creatingOrder, setCreatingOrder] = useState(false);

  useEffect(() => {
    if (user?.address && !shippingAddress) {
      setShippingAddress(user.address);
    }
  }, [user, shippingAddress]);

  const loadCart = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<Cart>("/cart/");
      setCart(res.data);
      await refreshCartCount();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Không thể tải giỏ hàng.");
    } finally {
      setLoading(false);
    }
  }, [user, refreshCartCount]);

  useEffect(() => {
    loadCart();
  }, [loadCart]);

  const handleUpdateQty = async (cartItemId: number, newQty: number) => {
    if (newQty < 1) return;
    setBusyItemId(cartItemId);
    try {
      const res = await api.patch<Cart>(`/cart/items/${cartItemId}/`, { quantity: newQty });
      setCart(res.data);
      await refreshCartCount();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Cập nhật số lượng thất bại.");
    } finally {
      setBusyItemId(null);
    }
  };

  const handleRemoveItem = async (cartItemId: number) => {
    setBusyItemId(cartItemId);
    try {
      const res = await api.delete<Cart>(`/cart/items/${cartItemId}/`);
      setCart(res.data);
      await refreshCartCount();
      toast.info("Đã xóa sản phẩm khỏi giỏ hàng.");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Không thể xóa sản phẩm.");
    } finally {
      setBusyItemId(null);
    }
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shippingAddress.trim()) {
      toast.error("Vui lòng nhập địa chỉ giao hàng.");
      return;
    }
    setCreatingOrder(true);
    try {
      const res = await api.post<Order>("/orders/", {
        shipping_address: shippingAddress.trim(),
        note: note.trim() || undefined,
      });
      await refreshCartCount();
      toast.success(`Đặt hàng thành công (#OD${res.data.order_id})! Chuyển sang bước thanh toán.`);
      router.push(`/payment?order_id=${res.data.order_id}`);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Tạo đơn hàng thất bại.");
      await loadCart();
    } finally {
      setCreatingOrder(false);
    }
  };

  return (
    <ProtectedRoute>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-slate-900">Giỏ hàng của bạn</h1>
          <p className="text-sm text-slate-500 mt-1">
            Kiểm tra sản phẩm, điều chỉnh số lượng và nhập địa chỉ giao hàng để tạo đơn
          </p>
        </div>

        {loading && <LoadingState message="Đang tải giỏ hàng..." />}
        {!loading && error && <ErrorState message={error} onRetry={loadCart} />}

        {!loading && !error && (!cart || cart.items.length === 0) && (
          <EmptyState
            title="Giỏ hàng đang trống"
            description="Hãy ghé cửa hàng để chọn vợt, giày, ống cầu hoặc phụ kiện cầu lông yêu thích."
            action={
              <Link
                href="/products"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700"
              >
                Khám phá sản phẩm <ArrowRight className="w-4 h-4" />
              </Link>
            }
          />
        )}

        {!loading && !error && cart && cart.items.length > 0 && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
            {/* Cart Items */}
            <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm divide-y divide-slate-100">
              {cart.items.map((item) => (
                <div key={item.cart_item_id} className="p-5 flex flex-col sm:flex-row gap-4 items-start sm:items-center">
                  <img
                    src={item.image_url || "/images/products/yonex-racket.jpg"}
                    alt={item.product_name}
                    className="w-20 h-20 rounded-xl object-cover bg-slate-100 shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <Link
                      href={`/products/${item.product_id}`}
                      className="text-base font-bold text-slate-900 hover:text-emerald-600"
                    >
                      {item.product_name}
                    </Link>
                    <p className="text-sm text-emerald-600 font-semibold mt-0.5">
                      {formatVND(item.current_price)}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Tồn kho hiện có: {item.stock_quantity}
                    </p>
                  </div>

                  <div className="flex items-center gap-4 self-end sm:self-center">
                    <div className="inline-flex items-center border border-slate-300 rounded-xl overflow-hidden">
                      <button
                        type="button"
                        disabled={busyItemId === item.cart_item_id || item.quantity <= 1}
                        onClick={() => handleUpdateQty(item.cart_item_id, item.quantity - 1)}
                        className="p-2 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-10 text-center text-sm font-semibold">{item.quantity}</span>
                      <button
                        type="button"
                        disabled={
                          busyItemId === item.cart_item_id || item.quantity >= item.stock_quantity
                        }
                        onClick={() => handleUpdateQty(item.cart_item_id, item.quantity + 1)}
                        className="p-2 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="w-28 text-right font-bold text-slate-900">
                      {formatVND(item.subtotal)}
                    </div>

                    <button
                      type="button"
                      disabled={busyItemId === item.cart_item_id}
                      onClick={() => handleRemoveItem(item.cart_item_id)}
                      className="p-2 text-slate-400 hover:text-rose-600 transition"
                      aria-label="Xóa khỏi giỏ hàng"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Order Checkout Form */}
            <form
              onSubmit={handleCheckout}
              className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4 lg:sticky lg:top-24"
            >
              <h2 className="text-lg font-bold text-slate-900">Thông tin đặt hàng</h2>

              <div className="space-y-2 text-sm py-3 border-y border-slate-100">
                <div className="flex justify-between text-slate-600">
                  <span>Tổng số lượng</span>
                  <span className="font-semibold text-slate-900">{cart.total_items} sản phẩm</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-600 font-medium">Tổng thanh toán</span>
                  <span className="text-xl font-extrabold text-emerald-600">
                    {formatVND(cart.total_amount)}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Địa chỉ giao hàng *
                </label>
                <input
                  type="text"
                  required
                  value={shippingAddress}
                  onChange={(e) => setShippingAddress(e.target.value)}
                  placeholder="Số nhà, đường, quận/huyện, TP.HCM"
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Ghi chú đơn hàng
                </label>
                <textarea
                  rows={3}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Ví dụ: Giao giờ hành chính hoặc nhận trực tiếp tại sân..."
                  className="w-full p-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <button
                type="submit"
                disabled={creatingOrder}
                className="w-full h-12 inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 text-white font-semibold text-sm hover:bg-emerald-700 disabled:opacity-60 transition shadow-sm"
              >
                {creatingOrder && <Loader2 className="w-4 h-4 animate-spin" />}
                {creatingOrder ? "Đang tạo đơn hàng..." : "Xác nhận đặt hàng"}
              </button>
            </form>
          </div>
        )}
      </div>
    </ProtectedRoute>
  );
}
