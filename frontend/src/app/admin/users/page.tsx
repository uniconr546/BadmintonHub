"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Loader2, Lock, Pencil, Trash2, Unlock, UserPlus } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { ErrorState, LoadingState } from "@/components/ui/States";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { api, ApiError } from "@/lib/api";
import { formatDate, getStatusLabel } from "@/lib/format";
import type { Role, User } from "@/types";

export default function AdminUsersPage() {
  const { user: currentUser } = useAuth();
  const toast = useToast();

  const [users, setUsers] = useState<User[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [editingUserId, setEditingUserId] = useState<number | null>(null);
  const [form, setForm] = useState({
    role_id: "1",
    full_name: "",
    email: "",
    password: "",
    phone: "",
    address: "",
    status: true,
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (roleFilter) params.set("role_id", roleFilter);
      const q = params.toString() ? `?${params.toString()}` : "";

      const [uRes, rRes] = await Promise.all([
        api.get<User[]>(`/users/${q}`),
        api.get<Role[]>("/roles/"),
      ]);
      setUsers(uRes.data);
      setRoles(rRes.data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Không thể tải danh sách tài khoản.");
    } finally {
      setLoading(false);
    }
  }, [search, roleFilter]);

  useEffect(() => {
    const t = setTimeout(() => loadData(), 200);
    return () => clearTimeout(t);
  }, [loadData]);

  const resetForm = () => {
    setEditingUserId(null);
    setForm({
      role_id: roles[0] ? String(roles[0].role_id) : "1",
      full_name: "",
      email: "",
      password: "",
      phone: "",
      address: "",
      status: true,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingUserId) {
        const payload: Record<string, unknown> = {
          role_id: Number(form.role_id),
          full_name: form.full_name.trim(),
          phone: form.phone.trim() || null,
          address: form.address.trim() || null,
          status: form.status,
        };
        if (form.password.trim()) payload.password = form.password.trim();
        await api.patch(`/users/${editingUserId}/`, payload);
        toast.success("Cập nhật tài khoản thành công.");
      } else {
        await api.post("/users/", {
          role_id: Number(form.role_id),
          full_name: form.full_name.trim(),
          email: form.email.trim(),
          password: form.password,
          phone: form.phone.trim() || null,
          address: form.address.trim() || null,
          status: form.status,
        });
        toast.success("Tạo tài khoản mới thành công.");
      }
      resetForm();
      await loadData();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Lưu tài khoản thất bại.");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleLock = async (target: User) => {
    const actionLabel = target.status ? "khóa" : "mở khóa";
    if (!window.confirm(`Bạn có chắc muốn ${actionLabel} tài khoản "${target.email}"?`)) return;
    try {
      await api.patch(`/users/${target.user_id}/`, { status: !target.status });
      toast.success(`Đã ${actionLabel} tài khoản "${target.email}".`);
      await loadData();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Thao tác thất bại.");
    }
  };

  const handleDeleteUser = async (target: User) => {
    if (!window.confirm(`CẢNH BÁO: Bạn có chắc muốn XÓA VĨNH VIỄN tài khoản "${target.email}"? Thao tác này không thể hoàn tác.`)) {
      return;
    }
    try {
      await api.delete(`/users/${target.user_id}/`);
      toast.success(`Đã xóa tài khoản "${target.email}".`);
      if (editingUserId === target.user_id) {
        resetForm();
      }
      await loadData();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Xóa tài khoản thất bại.");
    }
  };

  return (
    <AdminShell
      title="Quản lý tài khoản"
      subtitle="Quản lý người dùng, phân quyền Customer / Staff / Admin và trạng thái hoạt động"
      allowedRoles={["Admin"]}
    >
      <div className="bg-white rounded-2xl border border-slate-200 p-4 mb-6 flex flex-wrap gap-3 shadow-sm">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Tìm theo họ tên, email, SĐT..."
          className="flex-1 min-w-[220px] h-10 px-3.5 rounded-xl border border-slate-300 text-sm"
        />
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="h-10 px-3 rounded-xl border border-slate-300 text-sm bg-white"
        >
          <option value="">Tất cả vai trò</option>
          {roles.map((r) => (
            <option key={r.role_id} value={r.role_id}>
              {getStatusLabel(r.role_name)} ({r.role_name})
            </option>
          ))}
        </select>
      </div>

      {loading && <LoadingState message="Đang tải danh sách tài khoản..." />}
      {!loading && error && <ErrorState message={error} onRetry={loadData} />}

      {!loading && !error && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          <form
            onSubmit={handleSubmit}
            className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3.5 shadow-sm"
          >
            <h2 className="text-base font-bold text-slate-900">
              {editingUserId ? `Cập nhật tài khoản #${editingUserId}` : "Tạo tài khoản mới"}
            </h2>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Vai trò *</label>
              <select
                value={form.role_id}
                onChange={(e) => setForm({ ...form, role_id: e.target.value })}
                className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm bg-white"
              >
                {roles.map((r) => (
                  <option key={r.role_id} value={r.role_id}>
                    {getStatusLabel(r.role_name)} ({r.role_name})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Họ và tên *</label>
              <input
                type="text"
                required
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Email *</label>
              <input
                type="email"
                required={!editingUserId}
                disabled={Boolean(editingUserId)}
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm disabled:bg-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                {editingUserId ? "Đặt lại mật khẩu (để trống nếu giữ nguyên)" : "Mật khẩu *"}
              </label>
              <input
                type="password"
                required={!editingUserId}
                minLength={6}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Số điện thoại</label>
                <input
                  type="text"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Địa chỉ</label>
                <input
                  type="text"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={saving}
                className="flex-1 h-10 inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-60"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
                {editingUserId ? "Lưu thay đổi" : "Tạo tài khoản"}
              </button>
              {editingUserId && (
                <button
                  type="button"
                  onClick={resetForm}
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
                    <th className="px-4 py-3">Người dùng</th>
                    <th className="px-4 py-3">Vai trò</th>
                    <th className="px-4 py-3">Trạng thái</th>
                    <th className="px-4 py-3">Ngày tạo</th>
                    <th className="px-4 py-3 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map((u) => {
                    const isSelf = currentUser?.user_id === u.user_id;
                    return (
                      <tr key={u.user_id}>
                        <td className="px-4 py-3">
                          <div className="font-bold text-slate-900">{u.full_name}</div>
                          <div className="text-xs text-slate-500">{u.email}</div>
                          {u.phone && <div className="text-xs text-slate-400">{u.phone}</div>}
                        </td>
                        <td className="px-4 py-3">
                          <span className="inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">
                            {getStatusLabel(u.role_name)}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                              u.status
                                ? "bg-emerald-100 text-emerald-700 border-emerald-200"
                                : "bg-rose-100 text-rose-700 border-rose-200"
                            }`}
                          >
                            {u.status ? "Hoạt động" : "Đã khóa"}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-500">{formatDate(u.created_at)}</td>
                        <td className="px-4 py-3 text-right whitespace-nowrap space-x-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingUserId(u.user_id);
                              setForm({
                                role_id: String(u.role_id),
                                full_name: u.full_name,
                                email: u.email,
                                password: "",
                                phone: u.phone || "",
                                address: u.address || "",
                                status: u.status,
                              });
                            }}
                            className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:text-emerald-600"
                            title="Sửa tài khoản"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          {!isSelf && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleToggleLock(u)}
                                className={`p-1.5 rounded-lg border border-slate-200 ${
                                  u.status
                                    ? "text-slate-600 hover:text-amber-600"
                                    : "text-emerald-600 hover:bg-emerald-50"
                                }`}
                                title={u.status ? "Khóa tài khoản" : "Mở khóa tài khoản"}
                              >
                                {u.status ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteUser(u)}
                                className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
                                title="Xóa vĩnh viễn tài khoản"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
