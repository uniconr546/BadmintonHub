"use client";

import React, { useEffect, useState } from "react";
import { KeyRound, Loader2, Receipt, User as UserIcon } from "lucide-react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { EmptyState, LoadingState, StatusBadge } from "@/components/ui/States";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { api, ApiError } from "@/lib/api";
import { formatDateTime, formatVND, getStatusLabel } from "@/lib/format";
import type { Payment, User } from "@/types";

export default function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const toast = useToast();

  const [tab, setTab] = useState<"info" | "password" | "payments">("info");
  const [profileForm, setProfileForm] = useState({ full_name: "", phone: "", address: "" });
  const [savingProfile, setSavingProfile] = useState(false);

  const [pwdForm, setPwdForm] = useState({
    current_password: "",
    new_password: "",
    confirm_password: "",
  });
  const [savingPwd, setSavingPwd] = useState(false);
  const [pwdOtpStep, setPwdOtpStep] = useState(false);
  const [pwdOtpCode, setPwdOtpCode] = useState("");

  const [payments, setPayments] = useState<Payment[]>([]);
  const [loadingPayments, setLoadingPayments] = useState(false);

  useEffect(() => {
    if (user) {
      setProfileForm({
        full_name: user.full_name || "",
        phone: user.phone || "",
        address: user.address || "",
      });
    }
  }, [user]);

  useEffect(() => {
    if (tab === "payments" && user) {
      setLoadingPayments(true);
      api
        .get<Payment[]>("/payments/?mine=1")
        .then((res) => setPayments(res.data))
        .catch((err) => toast.error(err instanceof ApiError ? err.message : "Không thể tải lịch sử thanh toán."))
        .finally(() => setLoadingPayments(false));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, user]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await api.patch<User>("/auth/me/", profileForm);
      await refreshUser();
      toast.success("Cập nhật thông tin cá nhân thành công.");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Cập nhật thông tin thất bại.");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleRequestPasswordOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pwdForm.new_password.length < 6) {
      toast.error("Mật khẩu mới phải có ít nhất 6 ký tự.");
      return;
    }
    if (pwdForm.new_password !== pwdForm.confirm_password) {
      toast.error("Xác nhận mật khẩu mới không khớp.");
      return;
    }
    setSavingPwd(true);
    try {
      await api.post("/auth/change-password/request-otp/", {
        current_password: pwdForm.current_password,
        new_password: pwdForm.new_password,
      });
      setPwdOtpStep(true);
      setPwdOtpCode("");
      toast.success("Mã OTP xác nhận đổi mật khẩu đã được gửi tới email của bạn.");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Không thể gửi mã OTP.");
    } finally {
      setSavingPwd(false);
    }
  };

  const handleConfirmChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(pwdOtpCode.trim())) {
      toast.error("Mã OTP phải gồm đúng 6 chữ số.");
      return;
    }
    setSavingPwd(true);
    try {
      await api.post("/auth/change-password/confirm/", {
        current_password: pwdForm.current_password,
        new_password: pwdForm.new_password,
        otp_code: pwdOtpCode.trim(),
      });
      setPwdForm({ current_password: "", new_password: "", confirm_password: "" });
      setPwdOtpCode("");
      setPwdOtpStep(false);
      toast.success("Đổi mật khẩu thành công.");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Xác nhận đổi mật khẩu thất bại.");
    } finally {
      setSavingPwd(false);
    }
  };

  return (
    <ProtectedRoute>
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-slate-900">Tài khoản cá nhân</h1>
          <p className="text-sm text-slate-500 mt-1">
            Quản lý hồ sơ cá nhân, mật khẩu và lịch sử thanh toán của bạn
          </p>
        </div>

        <div className="flex flex-wrap gap-2 mb-6">
          <button
            type="button"
            onClick={() => setTab("info")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition ${
              tab === "info"
                ? "bg-emerald-600 text-white shadow-sm"
                : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
            }`}
          >
            <UserIcon className="w-4 h-4" /> Thông tin cá nhân
          </button>
          <button
            type="button"
            onClick={() => setTab("password")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition ${
              tab === "password"
                ? "bg-emerald-600 text-white shadow-sm"
                : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
            }`}
          >
            <KeyRound className="w-4 h-4" /> Đổi mật khẩu
          </button>
          <button
            type="button"
            onClick={() => setTab("payments")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition ${
              tab === "payments"
                ? "bg-emerald-600 text-white shadow-sm"
                : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
            }`}
          >
            <Receipt className="w-4 h-4" /> Lịch sử thanh toán
          </button>
        </div>

        {tab === "info" && user && (
          <form
            onSubmit={handleSaveProfile}
            className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-sm"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Email đăng nhập</label>
                <input
                  type="email"
                  value={user.email}
                  disabled
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-500 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Vai trò</label>
                <input
                  type="text"
                  value={getStatusLabel(user.role_name)}
                  disabled
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-500 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Họ và tên *</label>
                <input
                  type="text"
                  required
                  value={profileForm.full_name}
                  onChange={(e) => setProfileForm({ ...profileForm, full_name: e.target.value })}
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Số điện thoại</label>
                <input
                  type="tel"
                  value={profileForm.phone}
                  onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Địa chỉ</label>
              <input
                type="text"
                value={profileForm.address}
                onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })}
                className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-60 transition"
            >
              {savingProfile && <Loader2 className="w-4 h-4 animate-spin" />}
              Lưu thay đổi
            </button>
          </form>
        )}

        {tab === "password" && (
          !pwdOtpStep ? (
            <form
              onSubmit={handleRequestPasswordOtp}
              className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-sm max-w-lg"
            >
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Mật khẩu hiện tại *</label>
                <input
                  type="password"
                  required
                  value={pwdForm.current_password}
                  onChange={(e) => setPwdForm({ ...pwdForm, current_password: e.target.value })}
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Mật khẩu mới *</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={pwdForm.new_password}
                  onChange={(e) => setPwdForm({ ...pwdForm, new_password: e.target.value })}
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Xác nhận mật khẩu mới *</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={pwdForm.confirm_password}
                  onChange={(e) => setPwdForm({ ...pwdForm, confirm_password: e.target.value })}
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <button
                type="submit"
                disabled={savingPwd}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-60 transition"
              >
                {savingPwd && <Loader2 className="w-4 h-4 animate-spin" />}
                Gửi mã OTP xác nhận
              </button>
            </form>
          ) : (
            <form
              onSubmit={handleConfirmChangePassword}
              className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-sm max-w-lg"
            >
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
                Mã OTP 6 chữ số đã được gửi đến email <strong>{user?.email}</strong>. Vui lòng nhập mã để hoàn tất đổi mật khẩu.
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Mã OTP (6 chữ số) *</label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={pwdOtpCode}
                  onChange={(e) => setPwdOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  placeholder="000000"
                  className="w-full h-12 px-4 text-center font-mono text-xl font-bold tracking-[0.4em] rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div className="flex flex-wrap gap-3">
                <button
                  type="submit"
                  disabled={savingPwd}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-60 transition"
                >
                  {savingPwd && <Loader2 className="w-4 h-4 animate-spin" />}
                  Xác nhận đổi mật khẩu
                </button>
                <button
                  type="button"
                  onClick={() => setPwdOtpStep(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 text-sm font-semibold hover:bg-slate-50"
                >
                  Quay lại
                </button>
              </div>
            </form>
          )
        )}

        {tab === "payments" && (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
            {loadingPayments ? (
              <LoadingState message="Đang tải lịch sử thanh toán..." />
            ) : payments.length === 0 ? (
              <EmptyState
                title="Chưa có giao dịch thanh toán"
                description="Các giao dịch thanh toán đặt sân hoặc đơn hàng của bạn sẽ hiển thị tại đây."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="text-xs uppercase text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="py-3 pr-4">Mã GD</th>
                      <th className="py-3 pr-4">Đối tượng</th>
                      <th className="py-3 pr-4">Phương thức</th>
                      <th className="py-3 pr-4">Số tiền</th>
                      <th className="py-3 pr-4">Trạng thái</th>
                      <th className="py-3">Thời gian</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {payments.map((p) => (
                      <tr key={p.payment_id}>
                        <td className="py-3 pr-4 font-mono text-xs text-slate-700">
                          #{p.payment_id}
                          {p.transaction_code && (
                            <div className="text-[11px] text-slate-400">{p.transaction_code}</div>
                          )}
                        </td>
                        <td className="py-3 pr-4">
                          {p.booking_id ? `Đặt sân #BK${p.booking_id}` : `Đơn hàng #OD${p.order_id}`}
                        </td>
                        <td className="py-3 pr-4">{getStatusLabel(p.payment_method)}</td>
                        <td className="py-3 pr-4 font-semibold text-emerald-700">
                          {formatVND(p.amount)}
                        </td>
                        <td className="py-3 pr-4">
                          <StatusBadge status={p.payment_status} />
                        </td>
                        <td className="py-3 text-slate-500">
                          {formatDateTime(p.payment_date || p.created_at)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </ProtectedRoute>
  );
}
