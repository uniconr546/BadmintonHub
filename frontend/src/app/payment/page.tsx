"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Banknote,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Loader2,
  QrCode,
  RefreshCw,
  XCircle,
} from "lucide-react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { ErrorState, LoadingState, StatusBadge } from "@/components/ui/States";
import { useToast } from "@/context/ToastContext";
import { api, ApiError } from "@/lib/api";
import { formatDate, formatDateTime, formatVND, getStatusLabel } from "@/lib/format";
import type { Booking, Order, Payment } from "@/types";

type MethodValue = "BankTransfer" | "Cash";

const METHODS: Array<{
  value: MethodValue;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    value: "BankTransfer",
    label: "Chuyển khoản ngân hàng (Quét mã QR)",
    desc: "Quét mã QR bằng ứng dụng ngân hàng với đúng số tiền và nội dung chuyển khoản",
    icon: Building2,
  },
  {
    value: "Cash",
    label: "Tiền mặt tại quầy",
    desc: "Thanh toán trực tiếp tại quầy lễ tân khi đến sân hoặc nhận hàng",
    icon: Banknote,
  },
];

function PaymentPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const bookingIdParam = searchParams.get("booking_id");
  const orderIdParam = searchParams.get("order_id");
  const toast = useToast();

  const [booking, setBooking] = useState<Booking | null>(null);
  const [order, setOrder] = useState<Order | null>(null);
  const [method, setMethod] = useState<MethodValue>("BankTransfer");
  const [activePayment, setActivePayment] = useState<Payment | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [transferCompleted, setTransferCompleted] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadTarget = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (bookingIdParam && !orderIdParam) {
        const res = await api.get<Booking>(`/bookings/${bookingIdParam}/`);
        setBooking(res.data);
        setOrder(null);
        const listRes = await api.get<Payment[]>(`/payments/?booking_id=${bookingIdParam}`);
        const latest = listRes.data.find((p) => p.payment_status === "Paid" || p.payment_status === "Pending");
        if (latest) setActivePayment(latest);
      } else if (orderIdParam && !bookingIdParam) {
        const res = await api.get<Order>(`/orders/${orderIdParam}/`);
        setOrder(res.data);
        setBooking(null);
        const listRes = await api.get<Payment[]>(`/payments/?order_id=${orderIdParam}`);
        const latest = listRes.data.find((p) => p.payment_status === "Paid" || p.payment_status === "Pending");
        if (latest) setActivePayment(latest);
      } else {
        setError("Thiếu thông tin đối tượng thanh toán (cần truyền booking_id HOẶC order_id).");
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Không thể tải thông tin thanh toán.");
    } finally {
      setLoading(false);
    }
  }, [bookingIdParam, orderIdParam]);

  useEffect(() => {
    loadTarget();
  }, [loadTarget]);

  const checkPaymentStatus = useCallback(
    async (silent = false) => {
      if (!activePayment) return;
      if (!silent) setCheckingStatus(true);
      try {
        const res = await api.get<Payment>(`/payments/${activePayment.payment_id}/`);
        setActivePayment(res.data);
        if (res.data.payment_status === "Paid") {
          await loadTarget();
          toast.success(booking ? "Đặt sân thành công!" : "Thanh toán đơn hàng thành công!");
        } else if (!silent) {
          toast.info("Giao dịch đang chờ nhân viên đối soát.");
        }
      } catch (err) {
        if (!silent) {
          toast.error(err instanceof ApiError ? err.message : "Không thể kiểm tra trạng thái thanh toán.");
        }
      } finally {
        if (!silent) setCheckingStatus(false);
      }
    },
    [activePayment, booking, loadTarget, toast]
  );

  useEffect(() => {
    if (!activePayment || activePayment.payment_status !== "Pending" || transferCompleted) return;
    const timer = setInterval(() => {
      checkPaymentStatus(true);
    }, 8000);
    return () => clearInterval(timer);
  }, [activePayment, checkPaymentStatus, transferCompleted]);

  const targetAmount = booking ? booking.total_amount : order ? order.total_amount : 0;
  const targetPaymentStatus = booking ? booking.payment_status : order?.payment_status;
  const targetStatus = booking ? booking.status : order?.status;
  const isAlreadyPaid = targetPaymentStatus === "Paid";

  useEffect(() => {
    if (!transferCompleted && !isAlreadyPaid) return;
    const timer = setTimeout(() => {
      router.push("/");
    }, 2500);
    return () => clearTimeout(timer);
  }, [transferCompleted, isAlreadyPaid, router]);

  const handleConfirmTransferDone = () => {
    setTransferCompleted(true);
    toast.success(booking ? "Đặt sân thành công! Đang chuyển về trang chủ..." : "Đặt hàng thành công! Đang chuyển về trang chủ...");
  };

  const handleCopy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(key);
      toast.success("Đã sao chép vào bộ nhớ tạm.");
      setTimeout(() => setCopiedField(null), 2000);
    } catch {
      toast.error("Không thể sao chép tự động, vui lòng sao chép thủ công.");
    }
  };

  const handleCreatePayment = async () => {
    setSubmitting(true);
    try {
      const payload: Record<string, unknown> = { payment_method: method };
      if (booking) payload.booking_id = booking.booking_id;
      if (order) payload.order_id = order.order_id;

      const res = await api.post<Payment>("/payments/", payload);
      setActivePayment(res.data);
      if (method === "BankTransfer") {
        toast.info("Đã tạo mã QR chuyển khoản. Vui lòng quét mã để thanh toán.");
      } else {
        toast.success("Đã tạo yêu cầu thanh toán tại quầy.");
      }
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Không thể khởi tạo thanh toán.");
    } finally {
      setSubmitting(false);
    }
  };

  const bankInfo = activePayment?.bank_transfer_info;

  return (
    <ProtectedRoute>
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-slate-900">Thanh toán giao dịch</h1>
          <p className="text-sm text-slate-500 mt-1">
            Mỗi giao dịch thanh toán gắn duy nhất với 1 phiếu đặt sân hoặc 1 đơn hàng (ràng buộc XOR)
          </p>
        </div>

        {loading && <LoadingState message="Đang tải thông tin giao dịch..." />}
        {!loading && error && <ErrorState message={error} onRetry={loadTarget} />}

        {!loading && !error && (booking || order) && (
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">
            <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
              <div className="flex items-center justify-between">
                <span className="font-mono font-bold text-slate-900">
                  {booking ? `Đặt sân #BK${booking.booking_id}` : `Đơn hàng #OD${order?.order_id}`}
                </span>
                <StatusBadge status={targetPaymentStatus} />
              </div>

              {booking && (
                <div className="text-sm space-y-2">
                  <p className="text-slate-600">
                    Ngày chơi: <strong className="text-slate-900">{formatDate(booking.booking_date)}</strong>
                  </p>
                  <div className="space-y-1.5 pt-2 border-t border-slate-100">
                    {booking.details.map((d) => (
                      <div key={d.booking_detail_id} className="flex justify-between text-xs">
                        <span className="text-slate-700">
                          {d.court_name} ({d.start_time} - {d.end_time})
                        </span>
                        <span className="font-semibold text-slate-900">{formatVND(d.price)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {order && (
                <div className="text-sm space-y-2">
                  <p className="text-slate-600">
                    Giao tới: <strong className="text-slate-900">{order.shipping_address}</strong>
                  </p>
                  <div className="space-y-1.5 pt-2 border-t border-slate-100">
                    {order.details.map((d) => (
                      <div key={d.order_detail_id} className="flex justify-between text-xs gap-2">
                        <span className="text-slate-700 truncate">
                          {d.product_name} x{d.quantity}
                        </span>
                        <span className="font-semibold text-slate-900 shrink-0">
                          {formatVND(d.subtotal)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="pt-4 border-t border-slate-200 flex items-center justify-between">
                <span className="text-sm font-medium text-slate-600">Số tiền cần thanh toán</span>
                <span className="text-xl font-extrabold text-emerald-600">
                  {formatVND(targetAmount)}
                </span>
              </div>
            </div>

            <div className="lg:col-span-3 bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
              {isAlreadyPaid || transferCompleted ? (
                <div className="text-center py-6 space-y-3">
                  <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                    <CheckCircle2 className="w-8 h-8" />
                  </div>
                  <h2 className="text-xl font-bold text-slate-900">
                    {booking ? "Đặt sân thành công!" : "Đặt hàng thành công!"}
                  </h2>
                  <p className="text-sm text-slate-600">
                    {isAlreadyPaid
                      ? "Giao dịch thanh toán của bạn đã được xác nhận."
                      : "Đã ghi nhận thông tin chuyển khoản. Nhân viên sẽ đối soát và xác nhận đơn cho bạn."}
                  </p>
                  {activePayment?.transaction_code && (
                    <p className="text-sm text-slate-600">
                      Mã giao dịch:{" "}
                      <span className="font-mono font-bold text-emerald-700">
                        {activePayment.transaction_code}
                      </span>
                    </p>
                  )}
                  {activePayment?.payment_date && (
                    <p className="text-xs text-slate-500">
                      Thời gian: {formatDateTime(activePayment.payment_date)}
                    </p>
                  )}
                  <p className="text-xs text-emerald-700 font-medium">
                    Đang tự động chuyển về trang chủ...
                  </p>
                  <div className="pt-3 flex flex-wrap justify-center gap-3">
                    <Link
                      href="/"
                      className="px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700"
                    >
                      Về trang chủ ngay
                    </Link>
                    <Link
                      href={booking ? "/bookings" : "/orders"}
                      className="px-5 py-2.5 rounded-xl border border-slate-300 text-slate-700 text-sm font-semibold hover:bg-slate-50"
                    >
                      {booking ? "Xem lịch đặt sân" : "Xem đơn hàng của tôi"}
                    </Link>
                  </div>
                </div>
              ) : targetStatus === "Cancelled" ? (
                <div className="text-center py-8">
                  <XCircle className="w-10 h-10 text-rose-500 mx-auto mb-2" />
                  <h2 className="text-lg font-bold text-slate-900">Giao dịch đã bị hủy</h2>
                  <p className="text-sm text-slate-500 mt-1">
                    Không thể thanh toán cho phiếu đặt sân hoặc đơn hàng đã hủy.
                  </p>
                </div>
              ) : activePayment && activePayment.payment_status === "Pending" ? (
                <div className="space-y-5">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <div>
                      <h2 className="text-lg font-bold text-slate-900">
                        Yêu cầu thanh toán #{activePayment.payment_id}
                      </h2>
                      <p className="text-xs text-slate-500">
                        Phương thức: {getStatusLabel(activePayment.payment_method)}
                      </p>
                    </div>
                    <StatusBadge status={activePayment.payment_status} />
                  </div>

                  {activePayment.payment_method === "BankTransfer" && bankInfo ? (
                    <div className="space-y-4">
                      <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 flex items-start gap-3">
                        <Clock className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                        <div className="text-xs text-emerald-900 leading-relaxed">
                          <p className="font-bold text-sm">Đang chờ thanh toán chuyển khoản</p>
                          <p className="mt-0.5">
                            Vui lòng mở ứng dụng ngân hàng và quét mã QR bên dưới. Sau khi chuyển tiền xong,
                            hãy bấm nút <strong>&quot;Tôi đã chuyển khoản xong&quot;</strong> để hoàn tất.
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-center bg-slate-50 rounded-2xl p-5 border border-slate-200">
                        <div className="flex flex-col items-center justify-center bg-white rounded-xl p-3 border border-slate-200 shadow-sm">
                          {bankInfo.qr_url ? (
                            <img
                              src={bankInfo.qr_url}
                              alt="Mã QR chuyển khoản ngân hàng"
                              className="w-52 h-52 object-contain"
                            />
                          ) : (
                            <div className="w-52 h-52 flex flex-col items-center justify-center text-slate-400 text-xs text-center p-4">
                              <QrCode className="w-10 h-10 mb-2" />
                              Chưa cấu hình đầy đủ thông tin ngân hàng trên máy chủ.
                            </div>
                          )}
                          <span className="text-[11px] text-slate-500 mt-2">
                            Quét bằng app ngân hàng hỗ trợ VietQR
                          </span>
                        </div>

                        <div className="space-y-3 text-sm">
                          <div>
                            <p className="text-xs text-slate-500">Ngân hàng</p>
                            <p className="font-bold text-slate-900">{bankInfo.bank_name || "-"}</p>
                          </div>
                          <div>
                            <p className="text-xs text-slate-500">Chủ tài khoản</p>
                            <p className="font-bold text-slate-900">{bankInfo.account_name || "-"}</p>
                          </div>
                          <div>
                            <p className="text-xs text-slate-500">Số tài khoản</p>
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-bold text-slate-900">
                                {bankInfo.account_no || "-"}
                              </span>
                              {bankInfo.account_no && (
                                <button
                                  type="button"
                                  onClick={() => handleCopy("acc", bankInfo.account_no)}
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white border border-slate-200 text-xs text-slate-600 hover:bg-slate-100"
                                >
                                  {copiedField === "acc" ? (
                                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                                  ) : (
                                    <Copy className="w-3.5 h-3.5" />
                                  )}
                                  Sao chép
                                </button>
                              )}
                            </div>
                          </div>
                          <div>
                            <p className="text-xs text-slate-500">Số tiền</p>
                            <p className="font-extrabold text-emerald-700 text-base">
                              {formatVND(bankInfo.amount)}
                            </p>
                          </div>
                          <div>
                            <p className="text-xs text-slate-500">Nội dung chuyển khoản (bắt buộc)</p>
                            <div className="flex items-center gap-2 mt-0.5">
                              <span className="font-mono font-bold px-2.5 py-1 rounded-lg bg-amber-100 text-amber-900 border border-amber-200">
                                {bankInfo.transfer_content}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleCopy("content", bankInfo.transfer_content)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white border border-slate-200 text-xs text-slate-600 hover:bg-slate-100"
                              >
                                {copiedField === "content" ? (
                                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                                Sao chép
                              </button>
                            </div>
                          </div>
                          <div>
                            <p className="text-xs text-slate-500">Mã giao dịch đối chiếu</p>
                            <p className="font-mono text-xs font-semibold text-slate-700">
                              #{activePayment.payment_id} ({bankInfo.reference_code})
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                        <button
                          type="button"
                          onClick={handleConfirmTransferDone}
                          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 shadow-sm"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          Tôi đã chuyển khoản xong
                        </button>
                        <button
                          type="button"
                          disabled={checkingStatus}
                          onClick={() => checkPaymentStatus(false)}
                          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50 disabled:opacity-60"
                        >
                          {checkingStatus ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <RefreshCw className="w-4 h-4" />
                          )}
                          Kiểm tra trạng thái
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-2xl bg-amber-50 border border-amber-200 p-5 space-y-2 text-sm text-amber-900">
                      <p className="font-bold">Đang chờ nhân viên xác nhận thanh toán</p>
                      <p className="text-xs leading-relaxed">
                        Yêu cầu thanh toán bằng <strong>{getStatusLabel(activePayment.payment_method)}</strong>{" "}
                        đã được ghi nhận vào hệ thống. Nhân viên hoặc Quản trị viên sẽ xác nhận khi bạn
                        thanh toán tại quầy.
                      </p>
                      <div className="pt-3 flex gap-3">
                        <Link
                          href={booking ? "/bookings" : "/orders"}
                          className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                        >
                          Quay lại danh sách
                        </Link>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  <h2 className="text-lg font-bold text-slate-900">Chọn phương thức thanh toán</h2>
                  {activePayment?.payment_status === "Failed" && (
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
                      Giao dịch trước đó bị thất bại. Vui lòng chọn phương thức và thử thanh toán lại.
                    </div>
                  )}

                  <div className="space-y-2.5">
                    {METHODS.map((item) => {
                      const Icon = item.icon;
                      const active = method === item.value;
                      return (
                        <button
                          key={item.value}
                          type="button"
                          onClick={() => setMethod(item.value)}
                          className={`w-full text-left p-4 rounded-xl border transition flex items-start gap-3 ${
                            active
                              ? "border-emerald-600 bg-emerald-50/70 ring-1 ring-emerald-600"
                              : "border-slate-200 hover:border-emerald-300 bg-white"
                          }`}
                        >
                          <Icon
                            className={`w-5 h-5 mt-0.5 shrink-0 ${
                              active ? "text-emerald-600" : "text-slate-400"
                            }`}
                          />
                          <div>
                            <p className="text-sm font-bold text-slate-900">{item.label}</p>
                            <p className="text-xs text-slate-500 mt-0.5">{item.desc}</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleCreatePayment}
                    className="w-full h-12 inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 text-white font-semibold text-sm hover:bg-emerald-700 disabled:opacity-60 transition shadow-sm"
                  >
                    {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                    {submitting ? "Đang khởi tạo thanh toán..." : "Tiếp tục thanh toán"}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </ProtectedRoute>
  );
}

export default function PaymentPage() {
  return (
    <Suspense fallback={<LoadingState message="Đang tải trang thanh toán..." />}>
      <PaymentPageContent />
    </Suspense>
  );
}