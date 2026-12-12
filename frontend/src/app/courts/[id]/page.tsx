"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Calendar, Clock } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { formatVND, getTodayISO } from "@/lib/format";
import { ErrorState, LoadingState, StatusBadge } from "@/components/ui/States";
import type { Court } from "@/types";

export default function CourtDetailPage() {
  const params = useParams<{ id: string }>();
  const courtId = params?.id;

  const [selectedDate, setSelectedDate] = useState<string>(getTodayISO());
  const [court, setCourt] = useState<Court | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadCourt = useCallback(async () => {
    if (!courtId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<Court>(`/courts/${courtId}/?date=${selectedDate}`, false);
      setCourt(res.data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Không thể tải thông tin chi tiết sân.");
    } finally {
      setLoading(false);
    }
  }, [courtId, selectedDate]);

  useEffect(() => {
    loadCourt();
  }, [loadCourt]);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <Link
        href="/booking"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-emerald-600 mb-6"
      >
        <ArrowLeft className="w-4 h-4" /> Quay lại danh sách đặt sân
      </Link>

      {loading && <LoadingState message="Đang tải thông tin sân..." />}
      {!loading && error && <ErrorState message={error} onRetry={loadCourt} />}

      {!loading && !error && court && (
        <div className="space-y-8">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden grid grid-cols-1 md:grid-cols-2">
            <div className="h-64 md:h-auto bg-slate-100">
              <img
                src={court.image_url || "/images/courts/court-01.jpg"}
                alt={court.court_name}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-6 sm:p-8 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    {court.court_type_name}
                  </span>
                  <StatusBadge status={court.status} />
                </div>
                <h1 className="text-3xl font-bold text-slate-900 mt-3">{court.court_name}</h1>
                <p className="text-sm text-slate-600 mt-3 leading-relaxed">
                  {court.description || "Mặt sân tiêu chuẩn thi đấu, hệ thống chiếu sáng chống chói."}
                </p>
              </div>

              <div className="mt-6 pt-5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-xs text-slate-500">Giá khởi điểm</p>
                  <p className="text-2xl font-extrabold text-emerald-600">
                    {court.base_price !== null ? `${formatVND(court.base_price)} / giờ` : "Liên hệ"}
                  </p>
                </div>
                <Link
                  href={`/booking?court_id=${court.court_id}&date=${selectedDate}`}
                  className="px-6 py-3 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 transition shadow-sm"
                >
                  Kiểm tra lịch trống & Đặt sân
                </Link>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
              <div>
                <h2 className="text-lg font-bold text-slate-900 inline-flex items-center gap-2">
                  <Clock className="w-5 h-5 text-emerald-600" />
                  Bảng giá theo khung giờ
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Hiển thị mức giá hiệu lực cho ngày đã chọn
                </p>
              </div>

              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-emerald-600" />
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="h-10 px-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {(court.time_slot_prices || []).map((slot) => (
                <div
                  key={slot.time_slot_id}
                  className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-col justify-between"
                >
                  <span className="text-xs font-semibold text-slate-700">{slot.label}</span>
                  <span className="text-base font-bold text-emerald-600 mt-1">
                    {slot.price !== null ? formatVND(slot.price) : "Chưa cấu hình"}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
