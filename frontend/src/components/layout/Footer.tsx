import Link from "next/link";

export function Footer() {
  return (
    <footer className="bg-slate-900 text-slate-300 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 md:grid-cols-3 gap-8">
        <div>
          <h3 className="text-lg font-bold text-emerald-400">Badminton Hub</h3>
          <p className="mt-2 text-sm text-slate-400 leading-relaxed">
            Hệ thống quản lý, đặt sân cầu lông trực tuyến và kinh doanh trang thiết bị, phụ kiện cầu lông chính hãng.
          </p>
        </div>

        <div>
          <h4 className="text-sm font-semibold text-white uppercase tracking-wider">Liên kết</h4>
          <ul className="mt-3 space-y-2 text-sm text-slate-400">
            <li>
              <Link href="/" className="hover:text-emerald-400 transition">
                Trang chủ
              </Link>
            </li>
            <li>
              <Link href="/booking" className="hover:text-emerald-400 transition">
                Đặt sân
              </Link>
            </li>
            <li>
              <Link href="/products" className="hover:text-emerald-400 transition">
                Sản phẩm
              </Link>
            </li>
            <li>
              <Link href="/bookings" className="hover:text-emerald-400 transition">
                Lịch đặt sân
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h4 className="text-sm font-semibold text-white uppercase tracking-wider">Liên hệ</h4>
          <ul className="mt-3 space-y-2 text-sm text-slate-400">
            <li>Hotline: 0123 456 789</li>
            <li>Email: badmintonhub@gmail.com</li>
            <li>Địa chỉ: TP. Hồ Chí Minh</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-slate-800 py-4 text-center text-xs text-slate-500">
        © 2026 Badminton Hub. All rights reserved.
      </div>
    </footer>
  );
}
