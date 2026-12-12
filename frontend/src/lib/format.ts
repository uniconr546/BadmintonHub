export function formatVND(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === "") return "0đ";
  const num = typeof value === "string" ? Number(value) : value;
  if (Number.isNaN(num)) return "0đ";
  return `${Math.round(num).toLocaleString("vi-VN")}đ`;
}

export function formatDate(isoDate: string | null | undefined): string {
  if (!isoDate) return "-";
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString("vi-VN");
}

export function formatDateTime(isoDateTime: string | null | undefined): string {
  if (!isoDateTime) return "-";
  const d = new Date(isoDateTime);
  if (Number.isNaN(d.getTime())) return isoDateTime;
  return d.toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export const STATUS_LABELS: Record<string, string> = {
  Available: "Hoạt động",
  Maintenance: "Bảo trì",
  Inactive: "Ngừng hoạt động",
  Pending: "Chờ xác nhận",
  Confirmed: "Đã xác nhận",
  Processing: "Đang xử lý",
  Shipping: "Đang giao hàng",
  Completed: "Hoàn thành",
  Cancelled: "Đã hủy",
  Paid: "Đã thanh toán",
  Failed: "Thất bại",
  Refunded: "Đã hoàn tiền",
  Import: "Nhập kho",
  Export: "Xuất kho",
  Cash: "Tiền mặt",
  BankTransfer: "Chuyển khoản",
  EWallet: "Ví điện tử",
  Online: "Cổng trực tuyến",
  Customer: "Khách hàng",
  Staff: "Nhân viên",
  Admin: "Quản trị viên",
};

export function getStatusLabel(code: string | null | undefined): string {
  if (!code) return "-";
  return STATUS_LABELS[code] ?? code;
}

export function getStatusBadgeClass(code: string | null | undefined): string {
  switch (code) {
    case "Available":
    case "Confirmed":
    case "Completed":
    case "Paid":
    case "Import":
      return "bg-emerald-100 text-emerald-700 border-emerald-200";
    case "Pending":
    case "Processing":
    case "Maintenance":
      return "bg-amber-100 text-amber-800 border-amber-200";
    case "Shipping":
      return "bg-sky-100 text-sky-700 border-sky-200";
    case "Cancelled":
    case "Failed":
    case "Inactive":
    case "Export":
      return "bg-rose-100 text-rose-700 border-rose-200";
    case "Refunded":
      return "bg-purple-100 text-purple-700 border-purple-200";
    default:
      return "bg-slate-100 text-slate-700 border-slate-200";
  }
}
