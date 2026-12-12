"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Award,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Trophy,
  Users,
} from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { formatVND, getTodayISO } from "@/lib/format";
import { EmptyState, ErrorState, LoadingState, StatusBadge } from "@/components/ui/States";
import type { Court, Product, TimeSlot } from "@/types";

const PROMO_BANNERS = [
  {
    badge: "Hệ thống sân chuẩn thi đấu",
    title: "Sân thảm PVC cao cấp – Ánh sáng chống chói",
    subtitle:
      "Trải nghiệm mặt sân tiêu chuẩn với độ bám tối ưu, khoảng cách giữa các sân rộng rãi, hệ thống đèn LED chống lóa giúp bạn thi đấu hết mình.",
    ctaLabel: "Đặt sân ngay",
    ctaHref: "/booking",
    gradient: "from-emerald-700 via-emerald-600 to-teal-700",
    image: "/images/courts/court-01.jpg",
    highlight: "16 khung giờ / ngày (06:00 – 22:00)",
  },
  {
    badge: "Đặt lịch thông minh 24/7",
    title: "Chọn nhiều khung giờ – Thanh toán VietQR minh bạch",
    subtitle:
      "Kiểm tra lịch trống tức thì, đặt liên tiếp nhiều khung giờ chỉ trong một lần thao tác và thanh toán nhanh chóng qua mã QR ngân hàng.",
    ctaLabel: "Xem lịch trống hôm nay",
    ctaHref: "/booking",
    gradient: "from-slate-900 via-emerald-900 to-teal-800",
    image: "/images/courts/court-01.jpg",
    highlight: "Chống trùng lịch 2 tầng tự động",
  },
  {
    badge: "Cửa hàng chính hãng BadmintonHub",
    title: "Vợt cầu lông, cầu thi đấu & phụ kiện chính hãng",
    subtitle:
      "Đa dạng mẫu mã vợt, giày, quấn cán, cước đan và ống cầu chất lượng cao. Tồn kho đồng bộ thời gian thực, nhận hàng tại sân hoặc giao tận nơi.",
    ctaLabel: "Khám phá cửa hàng",
    ctaHref: "/products",
    gradient: "from-teal-700 via-emerald-700 to-cyan-800",
    image: "/images/products/yonex-racket.jpg",
    highlight: "Cam kết chính hãng 100%",
  },
];

export default function HomePage() {
  const router = useRouter();
  const [courts, setCourts] = useState<Court[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [timeSlots, setTimeSlots] = useState<TimeSlot[]>([]);
  const [selectedDate, setSelectedDate] = useState<string>(getTodayISO());
  const [selectedSlotId, setSelectedSlotId] = useState<string>("");
  const [activeBanner, setActiveBanner] = useState<number>(0);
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

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveBanner((prev) => (prev + 1) % PROMO_BANNERS.length);
    }, 5500);
    return () => clearInterval(timer);
  }, []);

  const handleQuickSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (selectedDate) params.set("date", selectedDate);
    if (selectedSlotId) params.set("time_slot_id", selectedSlotId);
    router.push(`/booking?${params.toString()}`);
  };

  const currentBanner = PROMO_BANNERS[activeBanner];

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
        {/* Promotional Banner Slider + 2 Mini Banners */}
        <section className="space-y-5">
          <div
            className={`relative rounded-3xl overflow-hidden bg-gradient-to-r ${currentBanner.gradient} text-white shadow-md`}
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 items-center">
              <div className="lg:col-span-7 p-7 sm:p-10 space-y-4">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold text-emerald-50">
                  <Trophy className="w-3.5 h-3.5" />
                  {currentBanner.badge}
                </span>
                <h2 className="text-2xl sm:text-3xl font-extrabold leading-snug">
                  {currentBanner.title}
                </h2>
                <p className="text-sm sm:text-base text-white/85 leading-relaxed max-w-xl">
                  {currentBanner.subtitle}
                </p>
                <div className="pt-2 flex flex-wrap items-center gap-4">
                  <Link
                    href={currentBanner.ctaHref}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white text-emerald-800 text-sm font-bold hover:bg-emerald-50 transition shadow-sm"
                  >
                    {currentBanner.ctaLabel}
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                  <span className="text-xs font-medium text-emerald-100 bg-black/20 px-3 py-1.5 rounded-lg">
                    {currentBanner.highlight}
                  </span>
                </div>
              </div>

              <div className="lg:col-span-5 h-56 lg:h-80 relative bg-black/15">
                <img
                  src={currentBanner.image}
                  alt={currentBanner.title}
                  className="w-full h-full object-cover opacity-90"
                />
                <div className="absolute inset-0 bg-gradient-to-t lg:bg-gradient-to-r from-black/40 via-transparent to-transparent" />
              </div>
            </div>

            {/* Slider Controls */}
            <button
              type="button"
              onClick={() =>
                setActiveBanner((prev) => (prev - 1 + PROMO_BANNERS.length) % PROMO_BANNERS.length)
              }
              aria-label="Banner trước"
              className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/30 hover:bg-black/50 text-white flex items-center justify-center transition"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => setActiveBanner((prev) => (prev + 1) % PROMO_BANNERS.length)}
              aria-label="Banner tiếp theo"
              className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/30 hover:bg-black/50 text-white flex items-center justify-center transition"
            >
              <ChevronRight className="w-5 h-5" />
            </button>

            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-2">
              {PROMO_BANNERS.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActiveBanner(idx)}
                  aria-label={`Chuyển đến banner ${idx + 1}`}
                  className={`h-2 rounded-full transition-all ${
                    idx === activeBanner ? "w-7 bg-white" : "w-2 bg-white/45 hover:bg-white/75"
                  }`}
                />
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <Link
              href="/booking"
              className="group relative rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-teal-50 p-6 flex items-center justify-between gap-4 hover:shadow-md transition"
            >
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                  Dành cho CLB & Nhóm bạn
                </span>
                <h3 className="text-lg font-extrabold text-slate-900 mt-1 group-hover:text-emerald-700 transition">
                  Đặt sân nhóm – Chọn nhiều giờ liền kề
                </h3>
                <p className="text-sm text-slate-600 mt-1">
                  Xem nhanh tình trạng từng sân theo 16 khung giờ từ 06:00 đến 22:00 mỗi ngày.
                </p>
              </div>
              <span className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 group-hover:translate-x-0.5 transition">
                <ArrowRight className="w-5 h-5" />
              </span>
            </Link>

            <Link
              href="/products"
              className="group relative rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50 to-orange-50 p-6 flex items-center justify-between gap-4 hover:shadow-md transition"
            >
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-amber-700">
                  BadmintonHub Store
                </span>
                <h3 className="text-lg font-extrabold text-slate-900 mt-1 group-hover:text-amber-700 transition">
                  Phụ kiện cầu lông chuẩn thi đấu
                </h3>
                <p className="text-sm text-slate-600 mt-1">
                  Vợt, ống cầu, quấn cán, cước đan và phụ kiện chính hãng luôn sẵn hàng tại quầy.
                </p>
              </div>
              <span className="w-10 h-10 rounded-xl bg-amber-600 text-white flex items-center justify-center shrink-0 group-hover:translate-x-0.5 transition">
                <ShoppingBag className="w-5 h-5" />
              </span>
            </Link>
          </div>
        </section>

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

            {/* Brand Introduction Section */}
            <section
              id="gioi-thieu"
              className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden"
            >
              <div className="grid grid-cols-1 lg:grid-cols-12">
                <div className="lg:col-span-7 p-7 sm:p-10 space-y-5">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold">
                    <Award className="w-3.5 h-3.5" />
                    Về thương hiệu BadmintonHub
                  </span>
                  <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 leading-tight">
                    Nền tảng kết nối cộng đồng cầu lông hiện đại & chuyên nghiệp
                  </h2>
                  <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                    <strong>BadmintonHub</strong> ra đời với mục tiêu mang đến trải nghiệm chơi cầu lông trọn vẹn nhất:
                    từ việc tra cứu lịch sân trống theo thời gian thực, đặt sân nhanh không lo trùng lịch, cho đến
                    mua sắm vợt, cầu và phụ kiện chính hãng ngay trong cùng một hệ thống.
                  </p>
                  <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                    Chúng tôi chú trọng đầu tư hệ thống sân bãi đạt chuẩn, bảng giá minh bạch theo từng khung giờ và
                    quy trình vận hành số hóa giúp người chơi tiết kiệm tối đa thời gian chờ đợi.
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                      <Users className="w-5 h-5 text-emerald-600 mb-2" />
                      <div className="text-lg font-extrabold text-slate-900">Tận tâm</div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Hỗ trợ đặt lịch, đổi lịch & chăm sóc người chơi chu đáo.
                      </p>
                    </div>
                    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                      <ShieldCheck className="w-5 h-5 text-emerald-600 mb-2" />
                      <div className="text-lg font-extrabold text-slate-900">Minh bạch</div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Giá theo từng khung giờ rõ ràng, xác nhận thanh toán nhanh.
                      </p>
                    </div>
                    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                      <MapPin className="w-5 h-5 text-emerald-600 mb-2" />
                      <div className="text-lg font-extrabold text-slate-900">Trọn gói</div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Kết hợp đặt sân, cửa hàng phụ kiện & quản lý lịch cá nhân.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-5 bg-gradient-to-br from-emerald-600 to-teal-700 p-7 sm:p-10 text-white flex flex-col justify-between gap-6">
                  <div>
                    <h3 className="text-lg font-bold text-emerald-50">Cam kết vận hành tại BadmintonHub</h3>
                    <p className="text-sm text-emerald-100/90 mt-1">
                      Mọi giao dịch đặt sân và đơn hàng đều được đồng bộ tự động trên hệ thống.
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-white/10 backdrop-blur-sm rounded-2xl p-4 border border-white/15">
                      <div className="text-2xl font-extrabold">06:00 – 22:00</div>
                      <div className="text-xs text-emerald-100 mt-1">Hoạt động liên tục mỗi ngày</div>
                    </div>
                    <div className="bg-white/10 backdrop-blur-sm rounded-2xl p-4 border border-white/15">
                      <div className="text-2xl font-extrabold">16 khung giờ</div>
                      <div className="text-xs text-emerald-100 mt-1">Linh hoạt giờ thường & giờ vàng</div>
                    </div>
                    <div className="bg-white/10 backdrop-blur-sm rounded-2xl p-4 border border-white/15">
                      <div className="text-2xl font-extrabold">VietQR 24/7</div>
                      <div className="text-xs text-emerald-100 mt-1">Thanh toán tiện lợi, rõ ràng</div>
                    </div>
                    <div className="bg-white/10 backdrop-blur-sm rounded-2xl p-4 border border-white/15">
                      <div className="text-2xl font-extrabold">100%</div>
                      <div className="text-xs text-emerald-100 mt-1">Phụ kiện cầu lông chính hãng</div>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-3">
                    <Link
                      href="/booking"
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white text-emerald-700 text-sm font-bold hover:bg-emerald-50 transition"
                    >
                      Trải nghiệm đặt sân
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  </div>
                </div>
              </div>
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