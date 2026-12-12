"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, KeyRound, Loader2, Mail, RefreshCw } from "lucide-react";
import { LoadingState } from "@/components/ui/States";
import { useToast } from "@/context/ToastContext";
import { api, ApiError } from "@/lib/api";

function VerifyEmailContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialEmail = searchParams.get("email") || "";
  const toast = useToast();

  const [email, setEmail] = useState(initialEmail);
  const [otpCode, setOtpCode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [verified, setVerified] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!/^\d{6}$/.test(otpCode.trim())) {
      setError("Mã OTP phải gồm đúng 6 chữ số.");
      return;
    }
    setSubmitting(true);
    try {
      await api.post(
        "/auth/verify-email/",
        { email: email.trim(), otp_code: otpCode.trim() },
        false
      );
      setVerified(true);
      toast.success("Xác thực email thành công! Bạn có thể đăng nhập ngay.");
      setTimeout(() => router.push("/login"), 2000);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Xác thực OTP thất bại.";
      setError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (!email.trim()) {
      setError("Vui lòng nhập địa chỉ email để gửi lại mã OTP.");
      return;
    }
    setResending(true);
    setError(null);
    try {
      await api.post("/auth/resend-verification/", { email: email.trim() }, false);
      setCooldown(60);
      toast.success("Mã OTP mới đã được gửi đến email của bạn.");
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Không thể gửi lại mã OTP.";
      setError(msg);
      toast.error(msg);
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-12 sm:py-16">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8">
        {verified ? (
          <div className="text-center space-y-4 py-4">
            <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h1 className="text-xl font-bold text-slate-900">Xác thực email thành công!</h1>
            <p className="text-sm text-slate-600">
              Tài khoản của bạn đã được kích hoạt. Đang chuyển đến trang đăng nhập...
            </p>
            <Link
              href="/login"
              className="inline-block px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700"
            >
              Đăng nhập ngay
            </Link>
          </div>
        ) : (
          <>
            <div className="text-center mb-6">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-3">
                <KeyRound className="w-6 h-6" />
              </div>
              <h1 className="text-2xl font-bold text-slate-900">Xác thực mã OTP</h1>
              <p className="text-sm text-slate-500 mt-1">
                Nhập mã OTP 6 chữ số đã được gửi đến email của bạn để hoàn tất đăng ký
              </p>
            </div>

            {error && (
              <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">
                {error}
              </div>
            )}

            <form onSubmit={handleVerify} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Email đăng ký</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="email@gmail.com"
                    className="w-full h-11 pl-10 pr-3.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Mã OTP (6 chữ số)</label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  placeholder="000000"
                  className="w-full h-12 px-4 text-center font-mono text-xl font-bold tracking-[0.4em] rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-11 inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 text-white font-semibold text-sm hover:bg-emerald-700 disabled:opacity-60 transition"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                {submitting ? "Đang xác thực..." : "Xác nhận mã OTP"}
              </button>
            </form>

            <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between text-xs">
              <button
                type="button"
                disabled={resending || cooldown > 0}
                onClick={handleResend}
                className="inline-flex items-center gap-1.5 font-semibold text-emerald-600 hover:text-emerald-700 disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${resending ? "animate-spin" : ""}`} />
                {cooldown > 0 ? `Gửi lại sau ${cooldown}s` : "Gửi lại mã OTP"}
              </button>
              <Link href="/login" className="text-slate-500 hover:text-slate-700">
                Quay lại đăng nhập
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<LoadingState message="Đang tải trang xác thực OTP..." />}>
      <VerifyEmailContent />
    </Suspense>
  );
}