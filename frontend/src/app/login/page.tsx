"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2, Lock, Mail } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { ApiError } from "@/lib/api";
import { LoadingState } from "@/components/ui/States";

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextUrl = searchParams.get("next");
  const { login } = useAuth();
  const toast = useToast();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setUnverifiedEmail(null);
    setSubmitting(true);
    try {
      const user = await login(email.trim(), password);
      toast.success(`Chào mừng ${user.full_name} đã quay lại!`);
      if (nextUrl && nextUrl.startsWith("/")) {
        router.push(nextUrl);
      } else if (user.role_name === "Admin") {
        router.push("/admin");
      } else if (user.role_name === "Staff") {
        router.push("/admin/bookings");
      } else {
        router.push("/");
      }
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Đăng nhập thất bại.";
      setError(msg);
      if (err instanceof ApiError && err.errors && typeof err.errors === "object" && "code" in err.errors) {
        const errObj = err.errors as { code?: string; email?: string };
        if (errObj.code === "EMAIL_NOT_VERIFIED") {
          setUnverifiedEmail(errObj.email || email.trim());
        }
      }
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-12 sm:py-16">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8">
        <div className="text-center mb-6">
          <h1 className="text-2xl font-bold text-slate-900">Đăng nhập Badminton Hub</h1>
          <p className="text-sm text-slate-500 mt-1">
            Đăng nhập để đặt sân, theo dõi đơn hàng và quản lý tài khoản
          </p>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700 space-y-2">
            <p>{error}</p>
            {unverifiedEmail && (
              <Link
                href={`/verify-email?email=${encodeURIComponent(unverifiedEmail)}`}
                className="inline-block px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
              >
                Nhập mã OTP / Gửi lại mã xác thực
              </Link>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="email@example.com"
                className="w-full h-11 pl-10 pr-3.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Mật khẩu</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Nhập mật khẩu"
                className="w-full h-11 pl-10 pr-3.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full h-11 inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 text-white font-semibold text-sm hover:bg-emerald-700 disabled:opacity-60 transition"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            {submitting ? "Đang xác thực..." : "Đăng nhập"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-600">
          Chưa có tài khoản?{" "}
          <Link href="/register" className="font-semibold text-emerald-600 hover:text-emerald-700">
            Đăng ký ngay
          </Link>
        </p>

        <div className="mt-6 pt-5 border-t border-slate-100">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">
            Tài khoản kiểm thử nhanh (đồ án)
          </p>
          <div className="grid grid-cols-1 gap-1.5 text-xs text-slate-600">
            <button
              type="button"
              onClick={() => {
                setEmail("nguyenvana@gmail.com");
                setPassword("User@123");
              }}
              className="text-left px-3 py-1.5 rounded-lg bg-slate-50 hover:bg-emerald-50 hover:text-emerald-700 transition"
            >
              Khách hàng: <span className="font-mono">nguyenvana@gmail.com</span> / User@123
            </button>
            <button
              type="button"
              onClick={() => {
                setEmail("staff@badmintonhub.vn");
                setPassword("Staff@123");
              }}
              className="text-left px-3 py-1.5 rounded-lg bg-slate-50 hover:bg-emerald-50 hover:text-emerald-700 transition"
            >
              Nhân viên: <span className="font-mono">staff@badmintonhub.vn</span> / Staff@123
            </button>
            <button
              type="button"
              onClick={() => {
                setEmail("admin@badmintonhub.vn");
                setPassword("Admin@123");
              }}
              className="text-left px-3 py-1.5 rounded-lg bg-slate-50 hover:bg-emerald-50 hover:text-emerald-700 transition"
            >
              Quản trị viên: <span className="font-mono">admin@badmintonhub.vn</span> / Admin@123
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<LoadingState message="Đang tải trang đăng nhập..." />}>
      <LoginFormContent />
    </Suspense>
  );
}
