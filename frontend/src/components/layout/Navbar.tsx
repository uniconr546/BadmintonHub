"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  ShoppingCart,
  User as UserIcon,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, cartCount, logout } = useAuth();
  const toast = useToast();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { href: "/", label: "Trang chủ" },
    { href: "/booking", label: "Đặt sân" },
    { href: "/products", label: "Sản phẩm" },
    { href: "/bookings", label: "Lịch đặt sân" },
    { href: "/orders", label: "Đơn hàng" },
  ];

  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));
  const isStaffOrAdmin = user && (user.role_name === "Admin" || user.role_name === "Staff");

  const handleLogout = async () => {
    await logout();
    toast.info("Đã đăng xuất khỏi hệ thống.");
    setMobileOpen(false);
    router.push("/");
  };

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-slate-200 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <Link href="/" className="text-xl font-bold text-emerald-600 tracking-tight shrink-0">
          Badminton Hub
        </Link>

        <nav className="hidden md:flex items-center gap-6">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`text-sm font-medium transition ${
                isActive(item.href)
                  ? "text-emerald-600 font-semibold"
                  : "text-slate-700 hover:text-emerald-600"
              }`}
            >
              {item.label}
            </Link>
          ))}
          <Link
            href="/cart"
            className={`relative inline-flex items-center gap-1.5 text-sm font-medium transition ${
              isActive("/cart")
                ? "text-emerald-600 font-semibold"
                : "text-slate-700 hover:text-emerald-600"
            }`}
          >
            <ShoppingCart className="w-4 h-4" />
            <span>Giỏ hàng</span>
            {cartCount > 0 && (
              <span className="ml-0.5 inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 text-xs font-bold rounded-full bg-emerald-600 text-white">
                {cartCount}
              </span>
            )}
          </Link>
        </nav>

        <div className="hidden md:flex items-center gap-3">
          {isStaffOrAdmin && (
            <Link
              href={user.role_name === "Admin" ? "/admin" : "/admin/bookings"}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium bg-slate-900 text-white hover:bg-slate-800 transition"
            >
              <LayoutDashboard className="w-4 h-4" />
              Quản trị
            </Link>
          )}
          {user ? (
            <div className="flex items-center gap-2">
              <Link
                href="/profile"
                className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 text-sm font-medium text-slate-700 hover:border-emerald-500 hover:text-emerald-700 transition"
              >
                <UserIcon className="w-4 h-4 text-emerald-600" />
                <span className="max-w-[140px] truncate">{user.full_name}</span>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                title="Đăng xuất"
                className="p-2 rounded-lg border border-slate-200 text-slate-500 hover:text-rose-600 hover:border-rose-200 transition"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                href="/register"
                className="px-3.5 py-2 rounded-lg text-sm font-medium text-slate-700 hover:text-emerald-600 transition"
              >
                Đăng ký
              </Link>
              <Link
                href="/login"
                className="px-4 py-2 rounded-lg text-sm font-semibold bg-emerald-600 text-white hover:bg-emerald-700 transition shadow-sm"
              >
                Đăng nhập
              </Link>
            </div>
          )}
        </div>

        <button
          type="button"
          className="md:hidden p-2 rounded-lg text-slate-700 hover:bg-slate-100"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label="Mở menu điều hướng"
        >
          {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-2">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={`block px-3 py-2 rounded-lg text-sm font-medium ${
                isActive(item.href)
                  ? "bg-emerald-50 text-emerald-700 font-semibold"
                  : "text-slate-700 hover:bg-slate-50"
              }`}
            >
              {item.label}
            </Link>
          ))}
          <Link
            href="/cart"
            onClick={() => setMobileOpen(false)}
            className="flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <span className="inline-flex items-center gap-2">
              <ShoppingCart className="w-4 h-4" /> Giỏ hàng
            </span>
            {cartCount > 0 && (
              <span className="px-2 py-0.5 text-xs font-bold rounded-full bg-emerald-600 text-white">
                {cartCount}
              </span>
            )}
          </Link>

          <div className="pt-3 border-t border-slate-200 space-y-2">
            {isStaffOrAdmin && (
              <Link
                href={user.role_name === "Admin" ? "/admin" : "/admin/bookings"}
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium bg-slate-900 text-white"
              >
                <LayoutDashboard className="w-4 h-4" />
                Bảng điều khiển quản trị
              </Link>
            )}
            {user ? (
              <>
                <Link
                  href="/profile"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  <UserIcon className="w-4 h-4 text-emerald-600" />
                  {user.full_name} ({user.role_name})
                </Link>
                <Link
                  href="/payments"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Package className="w-4 h-4 text-emerald-600" />
                  Lịch sử thanh toán
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-rose-600 hover:bg-rose-50"
                >
                  <LogOut className="w-4 h-4" />
                  Đăng xuất
                </button>
              </>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Link
                  href="/register"
                  onClick={() => setMobileOpen(false)}
                  className="text-center px-3 py-2 rounded-lg text-sm font-medium border border-slate-300 text-slate-700"
                >
                  Đăng ký
                </Link>
                <Link
                  href="/login"
                  onClick={() => setMobileOpen(false)}
                  className="text-center px-3 py-2 rounded-lg text-sm font-semibold bg-emerald-600 text-white"
                >
                  Đăng nhập
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
