export type RoleName = "Customer" | "Staff" | "Admin";

export interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
  errors?: Record<string, unknown> | string;
  meta?: Record<string, unknown>;
}

export interface Role {
  role_id: number;
  role_name: RoleName;
  description: string | null;
}

export interface User {
  user_id: number;
  role_id: number;
  role_name: RoleName;
  full_name: string;
  email: string;
  phone: string | null;
  address: string | null;
  status: boolean;
  email_verified?: boolean;
  created_at: string;
}

export interface AuthTokens {
  access: string;
  refresh: string;
}

export interface RegisterResponse {
  user: User;
  requires_email_verification: boolean;
}

export interface AuthResponse {
  user: User;
  tokens: AuthTokens;
}

export interface CourtType {
  court_type_id: number;
  type_name: string;
  description: string | null;
}

export interface TimeSlot {
  time_slot_id: number;
  start_time: string;
  end_time: string;
  label: string;
}

export interface CourtTimeSlotPrice {
  time_slot_id: number;
  start_time: string;
  end_time: string;
  label: string;
  price: number | null;
}

export interface Court {
  court_id: number;
  court_type_id: number;
  court_type_name: string;
  court_name: string;
  description: string | null;
  image_url: string | null;
  status: "Available" | "Maintenance" | "Inactive";
  base_price: number | null;
  created_at: string;
  price_date?: string;
  time_slot_prices?: CourtTimeSlotPrice[];
}

export interface CourtPrice {
  price_id: number;
  court_id: number;
  court_name: string;
  time_slot_id: number;
  start_time: string;
  end_time: string;
  price: string | number;
  effective_date: string;
  end_date: string | null;
}

export interface AvailabilitySlot {
  time_slot_id: number;
  start_time: string;
  end_time: string;
  label: string;
  price: number | null;
  is_available: boolean;
  is_booked: boolean;
  is_expired: boolean;
}

export interface CourtAvailability {
  court_id: number;
  court_name: string;
  court_type_id: number;
  court_type_name: string;
  description: string | null;
  image_url: string | null;
  status: string;
  booking_date: string;
  slots: AvailabilitySlot[];
}

export interface BookingDetail {
  booking_detail_id: number;
  court_id: number;
  court_name: string;
  time_slot_id: number;
  start_time: string;
  end_time: string;
  price: string | number;
}

export interface Booking {
  booking_id: number;
  user_id: number;
  user_name: string;
  user_email: string;
  user_phone: string | null;
  booking_date: string;
  total_amount: string | number;
  status: "Pending" | "Confirmed" | "Completed" | "Cancelled";
  payment_status: "Pending" | "Paid" | "Failed" | "Refunded";
  created_at: string;
  details: BookingDetail[];
}

export interface Category {
  category_id: number;
  category_name: string;
  description: string | null;
  status: boolean;
  email_verified?: boolean;
}

export interface Product {
  product_id: number;
  category_id: number;
  category_name: string;
  product_name: string;
  price: string | number;
  description: string | null;
  image_url: string | null;
  status: boolean;
  email_verified?: boolean;
  stock_quantity: number;
  min_threshold: number;
  is_low_stock: boolean;
  created_at: string;
}

export interface InventoryItem {
  inventory_id: number;
  product_id: number;
  product_name: string;
  category_name: string;
  price: string | number;
  product_status: boolean;
  quantity: number;
  min_threshold: number;
  is_low_stock: boolean;
  updated_at: string;
}

export interface InventoryTransaction {
  transaction_id: number;
  product_id: number;
  product_name: string;
  user_id: number | null;
  user_name: string | null;
  transaction_type: "Import" | "Export";
  quantity: number;
  note: string | null;
  created_at: string;
}

export interface CartItem {
  cart_item_id: number;
  product_id: number;
  product_name: string;
  image_url: string | null;
  quantity: number;
  price: string | number;
  current_price: string | number;
  stock_quantity: number;
  subtotal: number;
}

export interface Cart {
  cart_id: number;
  user_id: number;
  created_at: string;
  updated_at: string;
  total_items: number;
  total_amount: number;
  items: CartItem[];
}

export interface OrderDetail {
  order_detail_id: number;
  product_id: number;
  product_name: string;
  image_url: string | null;
  quantity: number;
  price: string | number;
  subtotal: number;
}

export interface Order {
  order_id: number;
  user_id: number;
  user_name: string;
  user_email: string;
  user_phone: string | null;
  order_date: string;
  total_amount: string | number;
  status: "Pending" | "Confirmed" | "Processing" | "Shipping" | "Completed" | "Cancelled";
  payment_status: "Pending" | "Paid" | "Failed" | "Refunded";
  shipping_address: string | null;
  note: string | null;
  details: OrderDetail[];
}

export interface BankTransferInfo {
  bank_id: string;
  bank_name: string;
  account_no: string;
  account_name: string;
  amount: number;
  transfer_content: string;
  reference_code: string;
  qr_url: string | null;
}
export interface Payment {
  payment_id: number;
  target_type: "Booking" | "Order" | null;
  booking_id: number | null;
  order_id: number | null;
  customer_name: string | null;
  confirmed_by_id: number | null;
  confirmed_by_name: string | null;
  amount: string | number;
  payment_method: "Cash" | "BankTransfer" | "EWallet" | "Online";
  payment_status: "Pending" | "Paid" | "Failed" | "Refunded";
  transaction_code: string | null;
  payment_date: string | null;
  created_at: string;
    bank_transfer_info?: BankTransferInfo | null;
}

export interface DashboardSummary {
  filter: {
    period: string;
    from_date: string | null;
    to_date: string | null;
  };
  metrics: {
    booking_revenue: number;
    product_revenue: number;
    total_revenue: number;
    total_bookings: number;
    total_orders: number;
    total_products: number;
    low_stock_count: number;
  };
  revenue_by_date: Array<{ date: string; revenue: number }>;
  recent_bookings: Booking[];
  recent_orders: Order[];
  low_stock_products: InventoryItem[];
}
