"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowLeft,
  CalendarCheck,
  CreditCard,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Package,
  ShoppingBag,
  Users,
  Warehouse,
  X,
} from "lucide-react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import type { RoleName } from "@/types";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: RoleName[];
}

const ADMIN_NAV: NavItem[] = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard, roles: ["Admin"] },
  { href: "/admin/courts", label: "Quản lý sân & giá", icon: MapPin, roles: ["Admin"] },
  { href: "/admin/bookings", label: "Quản lý đặt sân", icon: CalendarCheck, roles: ["Admin", "Staff"] },
  { href: "/admin/products", label: "Quản lý sản phẩm", icon: ShoppingBag, roles: ["Admin"] },
  { href: "/admin/orders", label: "Quản lý đơn hàng", icon: Package, roles: ["Admin", "Staff"] },
  { href: "/admin/inventory", label: "Quản lý tồn kho", icon: Warehouse, roles: ["Admin", "Staff"] },
  { href: "/admin/payments", label: "Quản lý thanh toán", icon: CreditCard, roles: ["Admin", "Staff"] },
  { href: "/admin/users", label: "Tài khoản", icon: Users, roles: ["Admin"] },
];

export function AdminShell({
  title,
  subtitle,
  allowedRoles = ["Admin", "Staff"],
  children,
}: {
  title: string;
  subtitle?: string;
  allowedRoles?: RoleName[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const toast = useToast();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const visibleNav = ADMIN_NAV.filter((item) => (user ? item.roles.includes(user.role_name) : false));

  const isActive = (href: string) =>
    href === "/admin" ? pathname === "/admin" : pathname.startsWith(href);

  const handleLogout = async () => {
    await logout();
    toast.info("Đã đăng xuất.");
    router.push("/login");
  };

  return (
    <ProtectedRoute allowedRoles={allowedRoles}>
      <div className="min-h-screen flex bg-slate-100">
        {sidebarOpen && (
          <div
            className="fixed inset-0 z-30 bg-black/50 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        <aside
          className={`fixed lg:static inset-y-0 left-0 z-40 w-64 bg-slate-900 text-slate-200 flex flex-col transition-transform lg:translate-x-0 ${
            sidebarOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          <div className="p-5 border-b border-slate-800 flex items-center justify-between">
            <div>
              <Link href="/" className="text-lg font-bold text-emerald-400">
                Badminton Hub
              </Link>
              <p className="text-xs text-slate-400 mt-0.5">
                {user?.role_name === "Admin" ? "Admin Panel" : "Staff Panel"}
              </p>
            </div>
            <button
              type="button"
              className="lg:hidden text-slate-400 hover:text-white"
              onClick={() => setSidebarOpen(false)}
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
            {visibleNav.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setSidebarOpen(false)}
                  className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition ${
                    active
                      ? "bg-emerald-600 text-white shadow-sm"
                      : "text-slate-300 hover:bg-slate-800 hover:text-white"
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="p-3 border-t border-slate-800 space-y-1">
            <Link
              href="/"
              className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Trang khách hàng</span>
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-rose-400 hover:bg-slate-800 hover:text-rose-300 transition"
            >
              <LogOut className="w-4 h-4" />
              <span>Đăng xuất</span>
            </button>
          </div>
        </aside>

        <div className="flex-1 flex flex-col min-w-0">
          <header className="bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
                onClick={() => setSidebarOpen(true)}
                aria-label="Mở menu quản trị"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <h1 className="text-lg sm:text-xl font-bold text-slate-900 truncate">{title}</h1>
                {subtitle && <p className="text-xs text-slate-500 truncate">{subtitle}</p>}
              </div>
            </div>

            {user && (
              <Link
                href="/profile"
                className="px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-sm font-medium text-slate-700 hover:border-emerald-500 transition shrink-0"
              >
                {user.full_name} ({user.role_name === "Admin" ? "Quản trị viên" : "Nhân viên"})
              </Link>
            )}
          </header>

          <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
        </div>
      </div>
    </ProtectedRoute>
  );
}
