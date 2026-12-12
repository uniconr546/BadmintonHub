"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Loader2, Pencil, Plus, Trash2, Upload } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { ErrorState, LoadingState, StatusBadge } from "@/components/ui/States";
import { useToast } from "@/context/ToastContext";
import { api, ApiError } from "@/lib/api";
import { formatDate, formatVND, getTodayISO } from "@/lib/format";
import type { Court, CourtPrice, CourtType, TimeSlot } from "@/types";

export default function AdminCourtsPage() {
  const toast = useToast();
  const [tab, setTab] = useState<"courts" | "types" | "prices">("courts");
  const [courts, setCourts] = useState<Court[]>([]);
  const [courtTypes, setCourtTypes] = useState<CourtType[]>([]);
  const [timeSlots, setTimeSlots] = useState<TimeSlot[]>([]);
  const [prices, setPrices] = useState<CourtPrice[]>([]);
  const [filterCourtId, setFilterCourtId] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);

  // Court Form
  const [editingCourtId, setEditingCourtId] = useState<number | null>(null);
  const [courtForm, setCourtForm] = useState({
    court_type_id: "",
    court_name: "",
    description: "",
    image_url: "/images/courts/court-01.jpg",
    status: "Available" as "Available" | "Maintenance" | "Inactive",
  });

  // CourtType Form
  const [editingTypeId, setEditingTypeId] = useState<number | null>(null);
  const [typeForm, setTypeForm] = useState({ type_name: "", description: "" });

  // CourtPrice Form
  const [priceForm, setPriceForm] = useState({
    court_id: "",
    time_slot_id: "",
    price: "80000",
    effective_date: getTodayISO(),
    end_date: "",
  });

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [cRes, ctRes, tsRes, pRes] = await Promise.all([
        api.get<Court[]>("/courts/"),
        api.get<CourtType[]>("/court-types/"),
        api.get<TimeSlot[]>("/time-slots/"),
        api.get<CourtPrice[]>(filterCourtId ? `/court-prices/?court_id=${filterCourtId}` : "/court-prices/"),
      ]);
      setCourts(cRes.data);
      setCourtTypes(ctRes.data);
      setTimeSlots(tsRes.data);
      setPrices(pRes.data);
      if (ctRes.data.length > 0 && !courtForm.court_type_id) {
        setCourtForm((prev) => ({ ...prev, court_type_id: String(ctRes.data[0].court_type_id) }));
      }
      if (cRes.data.length > 0 && !priceForm.court_id) {
        setPriceForm((prev) => ({ ...prev, court_id: String(cRes.data[0].court_id) }));
      }
      if (tsRes.data.length > 0 && !priceForm.time_slot_id) {
        setPriceForm((prev) => ({ ...prev, time_slot_id: String(tsRes.data[0].time_slot_id) }));
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Không thể tải dữ liệu quản lý sân.");
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterCourtId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleUploadCourtImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImg(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await api.postForm<{ url: string }>("/uploads/image/", fd);
      setCourtForm((prev) => ({ ...prev, image_url: res.data.url }));
      toast.success("Tải ảnh sân lên thành công.");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Tải ảnh thất bại.");
    } finally {
      setUploadingImg(false);
      e.target.value = "";
    }
  };

  const handleSaveCourt = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        court_type_id: Number(courtForm.court_type_id),
        court_name: courtForm.court_name.trim(),
        description: courtForm.description.trim() || null,
        image_url: courtForm.image_url.trim() || null,
        status: courtForm.status,
      };
      if (editingCourtId) {
        await api.patch(`/courts/${editingCourtId}/`, payload);
        toast.success("Cập nhật sân thành công.");
      } else {
        await api.post("/courts/", payload);
        toast.success("Thêm sân cầu lông mới thành công.");
      }
      setEditingCourtId(null);
      setCourtForm({
        court_type_id: courtTypes[0] ? String(courtTypes[0].court_type_id) : "",
        court_name: "",
        description: "",
        image_url: "/images/courts/court-01.jpg",
        status: "Available",
      });
      await loadAll();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Lưu thông tin sân thất bại.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeactivateCourt = async (court: Court) => {
    if (!window.confirm(`Chuyển "${court.court_name}" sang trạng thái Ngừng hoạt động (Inactive)?`)) return;
    try {
      await api.delete(`/courts/${court.court_id}/`);
      toast.success(`Đã chuyển "${court.court_name}" sang trạng thái Inactive.`);
      await loadAll();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Thao tác thất bại.");
    }
  };

  const handleSaveType = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        type_name: typeForm.type_name.trim(),
        description: typeForm.description.trim() || null,
      };
      if (editingTypeId) {
        await api.patch(`/court-types/${editingTypeId}/`, payload);
        toast.success("Cập nhật loại sân thành công.");
      } else {
        await api.post("/court-types/", payload);
        toast.success("Thêm loại sân mới thành công.");
      }
      setEditingTypeId(null);
      setTypeForm({ type_name: "", description: "" });
      await loadAll();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Lưu loại sân thất bại.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteType = async (ct: CourtType) => {
    if (!window.confirm(`Xóa loại sân "${ct.type_name}"?`)) return;
    try {
      await api.delete(`/court-types/${ct.court_type_id}/`);
      toast.success("Đã xóa loại sân.");
      await loadAll();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Không thể xóa loại sân.");
    }
  };

  const handleCreatePrice = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post("/court-prices/", {
        court_id: Number(priceForm.court_id),
        time_slot_id: Number(priceForm.time_slot_id),
        price: Number(priceForm.price),
        effective_date: priceForm.effective_date,
        end_date: priceForm.end_date || null,
      });
      toast.success("Thiết lập mức giá mới thành công.");
      await loadAll();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Không thể thiết lập giá.");
    } finally {
      setSaving(false);
    }
  };

  const handleQuickEditPrice = async (cp: CourtPrice) => {
    const input = window.prompt(
      `Nhập mức giá mới (VNĐ) cho ${cp.court_name} (${cp.start_time.slice(0, 5)}-${cp.end_time.slice(0, 5)}):`,
      String(Math.round(Number(cp.price)))
    );
    if (input === null) return;
    const num = Number(input);
    if (Number.isNaN(num) || num < 0) {
      toast.error("Giá không hợp lệ.");
      return;
    }
    try {
      await api.patch(`/court-prices/${cp.price_id}/`, { price: num });
      toast.success("Đã cập nhật mức giá.");
      await loadAll();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Cập nhật giá thất bại.");
    }
  };

  const handleDeletePrice = async (priceId: number) => {
    if (!window.confirm(`Xóa mức giá #${priceId}?`)) return;
    try {
      await api.delete(`/court-prices/${priceId}/`);
      toast.success("Đã xóa mức giá.");
      await loadAll();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Xóa mức giá thất bại.");
    }
  };

  return (
    <AdminShell
      title="Quản lý sân & Bảng giá"
      subtitle="Cấu hình danh sách sân, loại sân và bảng giá theo 16 khung giờ"
      allowedRoles={["Admin"]}
    >
      <div className="flex flex-wrap gap-2 mb-6">
        {[
          { key: "courts", label: `Sân cầu lông (${courts.length})` },
          { key: "types", label: `Loại sân (${courtTypes.length})` },
          { key: "prices", label: `Bảng giá khung giờ (${prices.length})` },
        ].map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key as "courts" | "types" | "prices")}
            className={`px-4 py-2 rounded-xl text-sm font-semibold transition ${
              tab === item.key
                ? "bg-emerald-600 text-white shadow-sm"
                : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {loading && <LoadingState message="Đang tải dữ liệu sân..." />}
      {!loading && error && <ErrorState message={error} onRetry={loadAll} />}

      {!loading && !error && tab === "courts" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          <form
            onSubmit={handleSaveCourt}
            className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3.5 shadow-sm"
          >
            <h2 className="text-base font-bold text-slate-900">
              {editingCourtId ? `Cập nhật sân #${editingCourtId}` : "Thêm sân cầu lông mới"}
            </h2>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Loại sân *</label>
              <select
                required
                value={courtForm.court_type_id}
                onChange={(e) => setCourtForm({ ...courtForm, court_type_id: e.target.value })}
                className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm bg-white"
              >
                {courtTypes.map((ct) => (
                  <option key={ct.court_type_id} value={ct.court_type_id}>
                    {ct.type_name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Tên sân *</label>
              <input
                type="text"
                required
                value={courtForm.court_name}
                onChange={(e) => setCourtForm({ ...courtForm, court_name: e.target.value })}
                placeholder="Sân cầu lông 4"
                className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Hình ảnh sân</label>
              <div className="flex items-center gap-3 mb-2">
                <div className="w-16 h-16 rounded-xl border border-slate-200 overflow-hidden bg-slate-50 shrink-0">
                  <img
                    src={courtForm.image_url || "/images/courts/court-01.jpg"}
                    alt="Xem trước"
                    className="w-full h-full object-cover"
                  />
                </div>
                <label className="flex-1 cursor-pointer inline-flex items-center justify-center gap-2 h-10 px-3 rounded-xl border border-dashed border-emerald-400 bg-emerald-50/60 text-emerald-700 text-xs font-semibold hover:bg-emerald-50">
                  {uploadingImg ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                  {uploadingImg ? "Đang tải ảnh..." : "Chọn ảnh từ máy tính"}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    onChange={handleUploadCourtImage}
                    disabled={uploadingImg}
                    className="hidden"
                  />
                </label>
              </div>
              <input
                type="text"
                value={courtForm.image_url}
                onChange={(e) => setCourtForm({ ...courtForm, image_url: e.target.value })}
                placeholder="Hoặc dán đường dẫn ảnh..."
                className="w-full h-9 px-3 rounded-xl border border-slate-300 text-xs text-slate-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Trạng thái</label>
              <select
                value={courtForm.status}
                onChange={(e) =>
                  setCourtForm({
                    ...courtForm,
                    status: e.target.value as "Available" | "Maintenance" | "Inactive",
                  })
                }
                className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm bg-white"
              >
                <option value="Available">Available (Hoạt động)</option>
                <option value="Maintenance">Maintenance (Bảo trì)</option>
                <option value="Inactive">Inactive (Ngừng hoạt động)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Mô tả</label>
              <textarea
                rows={2}
                value={courtForm.description}
                onChange={(e) => setCourtForm({ ...courtForm, description: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={saving}
                className="flex-1 h-10 inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-60"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                {editingCourtId ? "Lưu cập nhật" : "Thêm sân"}
              </button>
              {editingCourtId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingCourtId(null);
                    setCourtForm({
                      court_type_id: courtTypes[0] ? String(courtTypes[0].court_type_id) : "",
                      court_name: "",
                      description: "",
                      image_url: "/images/courts/court-01.jpg",
                      status: "Available",
                    });
                  }}
                  className="px-3 h-10 rounded-xl border border-slate-300 text-xs font-semibold text-slate-600"
                >
                  Hủy
                </button>
              )}
            </div>
          </form>

          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3">Sân</th>
                    <th className="px-4 py-3">Loại sân</th>
                    <th className="px-4 py-3">Giá từ</th>
                    <th className="px-4 py-3">Trạng thái</th>
                    <th className="px-4 py-3 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {courts.map((c) => (
                    <tr key={c.court_id}>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <img
                            src={c.image_url || "/images/courts/court-01.jpg"}
                            alt={c.court_name}
                            className="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0"
                          />
                          <div>
                            <div className="font-bold text-slate-900">{c.court_name}</div>
                            <div className="text-xs text-slate-500 line-clamp-1">{c.description}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">{c.court_type_name}</td>
                      <td className="px-4 py-3 font-semibold text-emerald-700">
                        {c.base_price !== null ? formatVND(c.base_price) : "-"}
                      </td>
                      <td className="px-4 py-3"><StatusBadge status={c.status} /></td>
                      <td className="px-4 py-3 text-right whitespace-nowrap space-x-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCourtId(c.court_id);
                            setCourtForm({
                              court_type_id: String(c.court_type_id),
                              court_name: c.court_name,
                              description: c.description || "",
                              image_url: c.image_url || "",
                              status: c.status,
                            });
                          }}
                          className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:text-emerald-600"
                          title="Chỉnh sửa"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeactivateCourt(c)}
                          className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:text-rose-600"
                          title="Ngừng hoạt động"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {!loading && !error && tab === "types" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          <form
            onSubmit={handleSaveType}
            className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3.5 shadow-sm"
          >
            <h2 className="text-base font-bold text-slate-900">
              {editingTypeId ? `Cập nhật loại sân #${editingTypeId}` : "Thêm loại sân mới"}
            </h2>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Tên loại sân *</label>
              <input
                type="text"
                required
                value={typeForm.type_name}
                onChange={(e) => setTypeForm({ ...typeForm, type_name: e.target.value })}
                className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Mô tả</label>
              <textarea
                rows={3}
                value={typeForm.description}
                onChange={(e) => setTypeForm({ ...typeForm, description: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={saving}
                className="flex-1 h-10 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700"
              >
                {editingTypeId ? "Lưu cập nhật" : "Thêm loại sân"}
              </button>
              {editingTypeId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingTypeId(null);
                    setTypeForm({ type_name: "", description: "" });
                  }}
                  className="px-3 h-10 rounded-xl border border-slate-300 text-xs font-semibold text-slate-600"
                >
                  Hủy
                </button>
              )}
            </div>
          </form>

          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">ID</th>
                  <th className="px-4 py-3">Tên loại sân</th>
                  <th className="px-4 py-3">Mô tả</th>
                  <th className="px-4 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {courtTypes.map((ct) => (
                  <tr key={ct.court_type_id}>
                    <td className="px-4 py-3 font-mono">{ct.court_type_id}</td>
                    <td className="px-4 py-3 font-bold text-slate-900">{ct.type_name}</td>
                    <td className="px-4 py-3 text-slate-600">{ct.description || "-"}</td>
                    <td className="px-4 py-3 text-right whitespace-nowrap space-x-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingTypeId(ct.court_type_id);
                          setTypeForm({ type_name: ct.type_name, description: ct.description || "" });
                        }}
                        className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:text-emerald-600"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteType(ct)}
                        className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:text-rose-600"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {!loading && !error && tab === "prices" && (
        <div className="space-y-6">
          <form
            onSubmit={handleCreatePrice}
            className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm"
          >
            <h2 className="text-base font-bold text-slate-900 mb-4">Thiết lập mức giá mới theo khung giờ</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Sân</label>
                <select
                  value={priceForm.court_id}
                  onChange={(e) => setPriceForm({ ...priceForm, court_id: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  {courts.map((c) => (
                    <option key={c.court_id} value={c.court_id}>
                      {c.court_name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Khung giờ</label>
                <select
                  value={priceForm.time_slot_id}
                  onChange={(e) => setPriceForm({ ...priceForm, time_slot_id: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  {timeSlots.map((ts) => (
                    <option key={ts.time_slot_id} value={ts.time_slot_id}>
                      {ts.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Giá (VNĐ)</label>
                <input
                  type="number"
                  min={0}
                  step={5000}
                  required
                  value={priceForm.price}
                  onChange={(e) => setPriceForm({ ...priceForm, price: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Ngày hiệu lực</label>
                <input
                  type="date"
                  required
                  value={priceForm.effective_date}
                  onChange={(e) => setPriceForm({ ...priceForm, effective_date: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Đến ngày (tùy chọn)</label>
                <input
                  type="date"
                  value={priceForm.end_date}
                  onChange={(e) => setPriceForm({ ...priceForm, end_date: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={saving}
                className="h-10 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700"
              >
                + Thêm giá
              </button>
            </div>
          </form>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between gap-4">
              <span className="text-sm font-bold text-slate-900">Danh sách bảng giá hiện hành</span>
              <select
                value={filterCourtId}
                onChange={(e) => setFilterCourtId(e.target.value)}
                className="h-9 px-3 rounded-lg border border-slate-300 text-xs bg-white"
              >
                <option value="">Tất cả sân</option>
                {courts.map((c) => (
                  <option key={c.court_id} value={c.court_id}>
                    {c.court_name}
                  </option>
                ))}
              </select>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3">Sân</th>
                    <th className="px-4 py-3">Khung giờ</th>
                    <th className="px-4 py-3">Đơn giá</th>
                    <th className="px-4 py-3">Hiệu lực</th>
                    <th className="px-4 py-3 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {prices.map((cp) => (
                    <tr key={cp.price_id}>
                      <td className="px-4 py-2.5 font-semibold text-slate-900">{cp.court_name}</td>
                      <td className="px-4 py-2.5">
                        {cp.start_time.slice(0, 5)} - {cp.end_time.slice(0, 5)}
                      </td>
                      <td className="px-4 py-2.5 font-bold text-emerald-700">{formatVND(cp.price)}</td>
                      <td className="px-4 py-2.5 text-xs text-slate-500">
                        {formatDate(cp.effective_date)} → {cp.end_date ? formatDate(cp.end_date) : "Vô thời hạn"}
                      </td>
                      <td className="px-4 py-2.5 text-right whitespace-nowrap space-x-2">
                        <button
                          type="button"
                          onClick={() => handleQuickEditPrice(cp)}
                          className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:text-emerald-600"
                          title="Sửa giá nhanh"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeletePrice(cp.price_id)}
                          className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:text-rose-600"
                          title="Xóa"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
