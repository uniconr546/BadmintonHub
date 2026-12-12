"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Calendar, Clock, Search, ShieldCheck, ShoppingBag, Sparkles } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { formatVND, getTodayISO } from "@/lib/format";
import { EmptyState, ErrorState, LoadingState, StatusBadge } from "@/components/ui/States";
import type { Court, Product, TimeSlot } from "@/types";

export default function HomePage() {
  const router = useRouter();
  const [courts, setCourts] = useState<Court[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [timeSlots, setTimeSlots] = useState<TimeSlot[]>([]);
  const [selectedDate, setSelectedDate] = useState<string>(getTodayISO());
  const [selectedSlotId, setSelectedSlotId] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [courtsRes, slotsRes, productsRes] = await Promise.all([
        api.get<Court[]>("/courts/", false),
        api.get<TimeSlot[]>("/time-slots/", false),
        api.get<Product[]>("/products/?sort=newest", false),
      ]);
      setCourts(courtsRes.data);
      setTimeSlots(slotsRes.data);
      setProducts(productsRes.data.slice(0, 3));
      if (slotsRes.data.length > 0 && !selectedSlotId) {
        setSelectedSlotId(String(slotsRes.data[0].time_slot_id));
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Không thể tải dữ liệu trang chủ.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleQuickSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (selectedDate) params.set("date", selectedDate);
    if (selectedSlotId) params.set("time_slot_id", selectedSlotId);
    router.push(`/booking?${params.toString()}`);
  };

  return (
    <div>
      {/* Hero Section */}
      <section className="bg-gradient-to-br from-emerald-600 via-emerald-600 to-teal-700 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-24">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-emerald-50 text-xs font-semibold mb-4">
              <Sparkles className="w-3.5 h-3.5" />
              Đặt sân thông minh – Chống trùng lịch tức thì
            </span>
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight">
              Đặt sân cầu lông nhanh chóng và tiện lợi
            </h1>
            <p className="mt-4 text-base sm:text-lg text-emerald-50/90 leading-relaxed">
              Tìm sân trống theo ngày, chọn nhiều khung giờ liên tiếp, thanh toán minh bạch và mua sắm phụ kiện cầu lông chính hãng ngay trên Badminton Hub.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                href="/booking"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white text-emerald-700 font-semibold text-sm hover:bg-emerald-50 transition shadow-sm"
              >
                Đặt sân ngay
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/products"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-700/60 border border-white/25 text-white font-semibold text-sm hover:bg-emerald-700 transition"
              >
                <ShoppingBag className="w-4 h-4" />
                Xem cửa hàng
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Quick Search Box */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-12 relative z-10">
        <form
          onSubmit={handleQuickSearch}
          className="bg-white rounded-2xl shadow-lg border border-slate-200 p-5 sm:p-6"
        >
          <h2 className="text-base font-bold text-slate-900 mb-4">Tìm sân cầu lông nhanh</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-emerald-600" />
                  Ngày đặt sân
                </span>
              </label>
              <input
                type="date"
                min={getTodayISO()}
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                required
                className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-emerald-600" />
                  Khung giờ (16 khung 06:00 – 22:00)
                </span>
              </label>
              <select
                value={selectedSlotId}
                onChange={(e) => setSelectedSlotId(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
              >
                <option value="">Tất cả khung giờ</option>
                {timeSlots.map((slot) => (
                  <option key={slot.time_slot_id} value={slot.time_slot_id}>
                    {slot.label}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              className="h-11 inline-flex items-center justify-center gap-2 px-6 rounded-xl bg-emerald-600 text-white font-semibold text-sm hover:bg-emerald-700 transition shadow-sm"
            >
              <Search className="w-4 h-4" />
              Tìm sân trống
            </button>
          </div>
        </form>
      </section>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-14">
        {loading && <LoadingState message="Đang tải danh sách sân và sản phẩm từ máy chủ..." />}
        {!loading && error && <ErrorState message={error} onRetry={loadData} />}

        {!loading && !error && (
          <>
            {/* Featured Courts */}
            <section>
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h2 className="text-2xl font-bold text-slate-900">Sân nổi bật</h2>
                  <p className="text-sm text-slate-500 mt-0.5">
                    Dữ liệu đồng bộ trực tiếp từ hệ thống bảng giá Badminton Hub
                  </p>
                </div>
                <Link
                  href="/booking"
                  className="text-sm font-semibold text-emerald-600 hover:text-emerald-700 inline-flex items-center gap-1"
                >
                  Xem tất cả <ArrowRight className="w-4 h-4" />
                </Link>
              </div>

              {courts.length === 0 ? (
                <EmptyState title="Chưa có sân cầu lông" description="Hiện chưa có sân nào được mở trên hệ thống." />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {courts.map((court) => (
                    <div
                      key={court.court_id}
                      className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm hover:shadow-md transition flex flex-col"
                    >
                      <div className="relative h-48 bg-slate-100 overflow-hidden">
                        <img
                          src={court.image_url || "/images/courts/court-01.jpg"}
                          alt={court.court_name}
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute top-3 left-3">
                          <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-white/90 text-emerald-800 shadow-sm">
                            {court.court_type_name}
                          </span>
                        </div>
                        <div className="absolute top-3 right-3">
                          <StatusBadge status={court.status} />
                        </div>
                      </div>

                      <div className="p-5 flex-1 flex flex-col">
                        <Link
                          href={`/courts/${court.court_id}`}
                          className="text-lg font-bold text-slate-900 hover:text-emerald-600 transition"
                        >
                          {court.court_name}
                        </Link>
                        <p className="text-sm text-slate-500 mt-1 line-clamp-2 flex-1">
                          {court.description || "Mặt sân đạt chuẩn, ánh sáng tốt, không gian thoáng đãng."}
                        </p>

                        <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between gap-2">
                          <div>
                            <p className="text-xs text-slate-400">Giá từ</p>
                            <p className="text-base font-bold text-emerald-600">
                              {court.base_price !== null ? `${formatVND(court.base_price)} / giờ` : "Liên hệ"}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <Link
                              href={`/courts/${court.court_id}`}
                              className="px-3 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
                            >
                              Chi tiết
                            </Link>
                            <Link
                              href={`/booking?court_id=${court.court_id}&date=${selectedDate}`}
                              className="px-3.5 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 transition"
                            >
                              Đặt sân
                            </Link>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Featured Products */}
            <section>
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h2 className="text-2xl font-bold text-slate-900">Trang thiết bị & Phụ kiện</h2>
                  <p className="text-sm text-slate-500 mt-0.5">
                    Đồng bộ tồn kho thực tế, đặt mua nhanh chóng
                  </p>
                </div>
                <Link
                  href="/products"
                  className="text-sm font-semibold text-emerald-600 hover:text-emerald-700 inline-flex items-center gap-1"
                >
                  Cửa hàng <ArrowRight className="w-4 h-4" />
                </Link>
              </div>

              {products.length === 0 ? (
                <EmptyState title="Chưa có sản phẩm" description="Cửa hàng đang cập nhật thêm sản phẩm mới." />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {products.map((product) => (
                    <Link
                      key={product.product_id}
                      href={`/products/${product.product_id}`}
                      className="group bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm hover:shadow-md transition flex flex-col"
                    >
                      <div className="h-44 bg-slate-100 overflow-hidden">
                        <img
                          src={product.image_url || "/images/products/yonex-racket.jpg"}
                          alt={product.product_name}
                          className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                        />
                      </div>
                      <div className="p-5 flex-1 flex flex-col">
                        <span className="text-xs font-semibold text-emerald-600">{product.category_name}</span>
                        <h3 className="text-base font-bold text-slate-900 mt-1 group-hover:text-emerald-700 transition">
                          {product.product_name}
                        </h3>
                        <p className="text-xs text-slate-500 mt-1 line-clamp-2 flex-1">
                          {product.description || "Sản phẩm cầu lông chính hãng."}
                        </p>
                        <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                          <span className="text-base font-bold text-emerald-600">
                            {formatVND(product.price)}
                          </span>
                          <span className="text-xs text-slate-500">
                            Còn {product.stock_quantity} sản phẩm
                          </span>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </section>

            {/* Value Props */}
            <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <div className="bg-white p-6 rounded-2xl border border-slate-200">
                <ShieldCheck className="w-8 h-8 text-emerald-600 mb-3" />
                <h3 className="font-bold text-slate-900">Chống trùng lịch 2 tầng</h3>
                <p className="text-sm text-slate-500 mt-1">
                  Kiểm tra trùng giờ tại cả Backend và SQL Trigger (RQ18), bảo đảm lịch đặt chính xác tuyệt đối.
                </p>
              </div>
              <div className="bg-white p-6 rounded-2xl border border-slate-200">
                <Clock className="w-8 h-8 text-emerald-600 mb-3" />
                <h3 className="font-bold text-slate-900">16 khung giờ linh hoạt</h3>
                <p className="text-sm text-slate-500 mt-1">
                  Mở cửa liên tục từ 06:00 đến 22:00 (bao gồm khung 12:00 – 13:00), minh bạch giá giờ thường & giờ vàng.
                </p>
              </div>
              <div className="bg-white p-6 rounded-2xl border border-slate-200">
                <ShoppingBag className="w-8 h-8 text-emerald-600 mb-3" />
                <h3 className="font-bold text-slate-900">Tồn kho thời gian thực</h3>
                <p className="text-sm text-slate-500 mt-1">
                  Giỏ hàng, đơn hàng và kho hàng đồng bộ nguyên tử, tự động hoàn kho khi hủy đơn hợp lệ.
                </p>
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
