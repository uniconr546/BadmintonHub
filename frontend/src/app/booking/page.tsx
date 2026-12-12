"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Calendar, CheckCircle2, Clock, Filter, Loader2, Trash2 } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { formatVND, getTodayISO } from "@/lib/format";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/States";
import type { Booking, CourtAvailability, CourtType, TimeSlot } from "@/types";

interface SelectedSlotItem {
  court_id: number;
  court_name: string;
  time_slot_id: number;
  label: string;
  price: number;
}

function BookingPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user } = useAuth();
  const toast = useToast();

  const [bookingDate, setBookingDate] = useState<string>(searchParams.get("date") || getTodayISO());
  const [selectedCourtTypeId, setSelectedCourtTypeId] = useState<string>(
    searchParams.get("court_type_id") || ""
  );
  const [selectedSlotFilterId, setSelectedSlotFilterId] = useState<string>(
    searchParams.get("time_slot_id") || ""
  );
  const initialCourtId = searchParams.get("court_id") || "";

  const [courtTypes, setCourtTypes] = useState<CourtType[]>([]);
  const [timeSlots, setTimeSlots] = useState<TimeSlot[]>([]);
  const [availability, setAvailability] = useState<CourtAvailability[]>([]);
  const [selectedItems, setSelectedItems] = useState<SelectedSlotItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      api.get<CourtType[]>("/court-types/", false),
      api.get<TimeSlot[]>("/time-slots/", false),
    ])
      .then(([ctRes, tsRes]) => {
        setCourtTypes(ctRes.data);
        setTimeSlots(tsRes.data);
      })
      .catch(() => {
        // Loi se duoc hien thi khi tai lich trong
      });
  }, []);

  const fetchAvailability = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      params.set("date", bookingDate);
      if (selectedCourtTypeId) params.set("court_type_id", selectedCourtTypeId);
      if (selectedSlotFilterId) params.set("time_slot_id", selectedSlotFilterId);
      if (initialCourtId) params.set("court_id", initialCourtId);

      const res = await api.get<CourtAvailability[]>(`/bookings/availability/?${params.toString()}`, false);
      setAvailability(res.data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Không thể kiểm tra lịch sân trống.");
    } finally {
      setLoading(false);
    }
  }, [bookingDate, selectedCourtTypeId, selectedSlotFilterId, initialCourtId]);

  useEffect(() => {
    setSelectedItems([]);
    fetchAvailability();
  }, [fetchAvailability]);

  const toggleSlot = (court: CourtAvailability, slot: CourtAvailability["slots"][number]) => {
    if (!slot.is_available || slot.price === null) return;
    setSelectedItems((prev) => {
      const exists = prev.some(
        (i) => i.court_id === court.court_id && i.time_slot_id === slot.time_slot_id
      );
      if (exists) {
        return prev.filter(
          (i) => !(i.court_id === court.court_id && i.time_slot_id === slot.time_slot_id)
        );
      }
      return [
        ...prev,
        {
          court_id: court.court_id,
          court_name: court.court_name,
          time_slot_id: slot.time_slot_id,
          label: slot.label,
          price: slot.price!,
        },
      ];
    });
  };

  const totalAmount = useMemo(
    () => selectedItems.reduce((sum, item) => sum + item.price, 0),
    [selectedItems]
  );

  const handleConfirmBooking = async () => {
    if (selectedItems.length === 0) {
      toast.error("Vui lòng chọn ít nhất 1 khung giờ trống.");
      return;
    }
    if (!user) {
      toast.info("Vui lòng đăng nhập để xác nhận đặt sân.");
      router.push(`/login?next=${encodeURIComponent(`/booking?date=${bookingDate}`)}`);
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post<Booking>("/bookings/", {
        booking_date: bookingDate,
        items: selectedItems.map((i) => ({
          court_id: i.court_id,
          time_slot_id: i.time_slot_id,
        })),
      });
      toast.success(`Đặt sân thành công (#BK${res.data.booking_id})! Chuyển sang bước thanh toán.`);
      router.push(`/payment?booking_id=${res.data.booking_id}`);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Đặt sân thất bại.";
      toast.error(msg);
      await fetchAvailability();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-slate-900">Đặt sân cầu lông</h1>
        <p className="text-sm text-slate-500 mt-1">
          Chọn ngày, lọc khung giờ hoặc loại sân, sau đó chọn một hoặc nhiều khung giờ trống để đặt sân ngay.
        </p>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 mb-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              <span className="inline-flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-emerald-600" /> Ngày đặt sân
              </span>
            </label>
            <input
              type="date"
              min={getTodayISO()}
              value={bookingDate}
              onChange={(e) => setBookingDate(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-emerald-600" /> Khung giờ
              </span>
            </label>
            <select
              value={selectedSlotFilterId}
              onChange={(e) => setSelectedSlotFilterId(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="">Tất cả 16 khung giờ (06:00 – 22:00)</option>
              {timeSlots.map((slot) => (
                <option key={slot.time_slot_id} value={slot.time_slot_id}>
                  {slot.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              <span className="inline-flex items-center gap-1">
                <Filter className="w-3.5 h-3.5 text-emerald-600" /> Loại sân
              </span>
            </label>
            <select
              value={selectedCourtTypeId}
              onChange={(e) => setSelectedCourtTypeId(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="">Tất cả loại sân</option>
              {courtTypes.map((ct) => (
                <option key={ct.court_type_id} value={ct.court_type_id}>
                  {ct.type_name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-4 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-white border border-emerald-500" /> Còn trống
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-emerald-600" /> Đang chọn
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-rose-100 border border-rose-300" /> Đã được đặt
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-slate-200" /> Quá giờ
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
        {/* Courts & Slot Grid */}
        <div className="lg:col-span-2 space-y-6">
          {loading && <LoadingState message="Đang kiểm tra lịch sân trống..." />}
          {!loading && error && <ErrorState message={error} onRetry={fetchAvailability} />}
          {!loading && !error && availability.length === 0 && (
            <EmptyState
              title="Không tìm thấy sân phù hợp"
              description="Vui lòng thử chọn loại sân hoặc ngày đặt sân khác."
            />
          )}

          {!loading &&
            !error &&
            availability.map((court) => {
              const minPrice = court.slots
                .map((s) => s.price)
                .filter((p): p is number => p !== null)
                .sort((a, b) => a - b)[0];

              return (
                <div
                  key={court.court_id}
                  className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-3 border-b border-slate-100">
                    <div className="h-44 sm:h-auto bg-slate-100">
                      <img
                        src={court.image_url || "/images/courts/court-01.jpg"}
                        alt={court.court_name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="sm:col-span-2 p-5 flex flex-col justify-between">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="text-xs font-semibold text-emerald-600">
                              {court.court_type_name}
                            </span>
                            <h2 className="text-xl font-bold text-slate-900 mt-0.5">
                              {court.court_name}
                            </h2>
                          </div>
                          <Link
                            href={`/courts/${court.court_id}?date=${bookingDate}`}
                            className="text-xs font-semibold text-emerald-600 hover:underline shrink-0"
                          >
                            Xem chi tiết
                          </Link>
                        </div>
                        <p className="text-sm text-slate-500 mt-1.5">
                          {court.description || "Sân đạt tiêu chuẩn thi đấu, không gian thoáng rộng."}
                        </p>
                      </div>
                      <p className="mt-3 text-base font-bold text-emerald-600">
                        {minPrice !== undefined ? `Từ ${formatVND(minPrice)} / giờ` : "Chưa có bảng giá"}
                      </p>
                    </div>
                  </div>

                  <div className="p-5">
                    <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-3">
                      Chọn khung giờ ngày {bookingDate}
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {court.slots.map((slot) => {
                        const isSelected = selectedItems.some(
                          (i) => i.court_id === court.court_id && i.time_slot_id === slot.time_slot_id
                        );
                        let btnClass =
                          "border-emerald-200 bg-white text-slate-800 hover:border-emerald-500 hover:bg-emerald-50";
                        if (isSelected) {
                          btnClass = "border-emerald-600 bg-emerald-600 text-white shadow-sm";
                        } else if (slot.is_booked) {
                          btnClass = "border-rose-200 bg-rose-50 text-rose-400 cursor-not-allowed";
                        } else if (!slot.is_available) {
                          btnClass = "border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed";
                        }

                        return (
                          <button
                            key={slot.time_slot_id}
                            type="button"
                            disabled={!slot.is_available}
                            onClick={() => toggleSlot(court, slot)}
                            className={`p-2.5 rounded-xl border text-left transition ${btnClass}`}
                          >
                            <div className="text-xs font-bold">{slot.label}</div>
                            <div
                              className={`text-[11px] mt-0.5 ${
                                isSelected
                                  ? "text-emerald-50"
                                  : slot.is_booked
                                    ? "text-rose-500 font-medium"
                                    : "text-slate-500"
                              }`}
                            >
                              {slot.is_booked
                                ? "Đã đặt"
                                : slot.is_expired
                                  ? "Quá giờ"
                                  : slot.price !== null
                                    ? formatVND(slot.price)
                                    : "Chưa có giá"}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })}
        </div>

        {/* Sticky Summary Box */}
        <aside className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 lg:sticky lg:top-24">
          <h3 className="text-lg font-bold text-slate-900">Phiếu đặt sân của bạn</h3>
          <p className="text-xs text-slate-500 mt-1">Ngày sử dụng: {bookingDate}</p>

          {selectedItems.length === 0 ? (
            <div className="my-6 py-8 text-center border border-dashed border-slate-200 rounded-xl text-sm text-slate-500">
              Hãy bấm vào các khung giờ còn trống ở bên trái để thêm vào phiếu đặt sân.
            </div>
          ) : (
            <ul className="my-4 divide-y divide-slate-100 max-h-72 overflow-y-auto">
              {selectedItems.map((item) => (
                <li
                  key={`${item.court_id}-${item.time_slot_id}`}
                  className="py-3 flex items-center justify-between gap-2 text-sm"
                >
                  <div>
                    <p className="font-semibold text-slate-800">{item.court_name}</p>
                    <p className="text-xs text-slate-500">{item.label}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-emerald-700">{formatVND(item.price)}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedItems((prev) =>
                          prev.filter(
                            (x) =>
                              !(x.court_id === item.court_id && x.time_slot_id === item.time_slot_id)
                          )
                        )
                      }
                      className="text-slate-400 hover:text-rose-600"
                      aria-label="Bỏ chọn khung giờ"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <div className="pt-4 border-t border-slate-200 flex items-center justify-between">
            <span className="text-sm font-medium text-slate-600">
              Tổng cộng ({selectedItems.length} khung giờ)
            </span>
            <span className="text-xl font-extrabold text-emerald-600">{formatVND(totalAmount)}</span>
          </div>

          <button
            type="button"
            disabled={selectedItems.length === 0 || submitting}
            onClick={handleConfirmBooking}
            className="mt-5 w-full h-12 inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 text-white font-semibold text-sm hover:bg-emerald-700 disabled:opacity-50 transition shadow-sm"
          >
            {submitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <CheckCircle2 className="w-4 h-4" />
            )}
            {submitting ? "Đang tạo phiếu đặt sân..." : "Xác nhận đặt sân"}
          </button>

          {!user && (
            <p className="mt-3 text-xs text-center text-slate-500">
              Bạn sẽ được chuyển đến trang đăng nhập trước khi hoàn tất phiếu đặt sân.
            </p>
          )}
        </aside>
      </div>
    </div>
  );
}

export default function BookingPage() {
  return (
    <Suspense fallback={<LoadingState message="Đang tải trang đặt sân..." />}>
      <BookingPageContent />
    </Suspense>
  );
}
