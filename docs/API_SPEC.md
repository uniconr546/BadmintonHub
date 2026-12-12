# TÀI LIỆU RESTful API – BADMINTON HUB (BACKEND PHẦN 2A)

- **Base URL:** `http://127.0.0.1:8000/api/v1`
- **Xác thực:** `Authorization: Bearer <access_token>` (JWT HS256)
- **CORS Allowed Origins:** `http://localhost:3000`, `http://127.0.0.1:3000`
- **Định dạng JSON chuẩn:**
  - Thành công: `{"success": true, "message": "...", "data": ...}`
  - Thất bại: `{"success": false, "message": "...", "errors": ...}`

## Tài khoản mẫu kiểm thử (sau Bước 4)
- **Admin:** `admin@badmintonhub.vn` / `Admin@123`
- **Staff:** `staff@badmintonhub.vn` / `Staff@123`
- **Customer:** `nguyenvana@gmail.com`, `tranvanb@gmail.com`, `levanc@gmail.com` / `User@123`

## 1. Hệ thống & Xác thực / Người dùng (`users`)
| Method | Endpoint | Quyền | Chức năng |
| :--- | :--- | :--- | :--- |
| GET | `/health/` | Public | Kiểm tra trạng thái Backend & SQL Server |
| POST | `/auth/register/` | Public | Đăng ký Customer mới + khởi tạo Cart 1-1 |
| POST | `/auth/login/` | Public | Đăng nhập trả `{user, tokens: {access, refresh}}` |
| POST | `/auth/refresh/` | Public | Làm mới access token từ `refresh` |
| POST | `/auth/logout/` | Authenticated | Đăng xuất |
| GET, PATCH, PUT | `/auth/me/` | Authenticated | Xem / cập nhật hồ sơ cá nhân |
| POST | `/auth/change-password/` | Authenticated | Đổi mật khẩu (`current_password`, `new_password`) |
| GET | `/roles/` | Admin | Danh sách vai trò |
| GET, POST | `/users/` | Admin | Danh sách (lọc `search`, `role_id`, `role_name`, `status`) / tạo tài khoản |
| GET, PATCH, PUT, DELETE | `/users/<user_id>/` | Admin | Xem / sửa / khóa mềm tài khoản (`Status=0`) |

## 2. Sân cầu lông, Khung giờ & Bảng giá (`courts`)
| Method | Endpoint | Quyền | Chức năng |
| :--- | :--- | :--- | :--- |
| GET, POST | `/court-types/` | Public (GET) / Admin | Danh sách / thêm loại sân |
| GET, PUT, PATCH, DELETE | `/court-types/<court_type_id>/` | Public (GET) / Admin | Chi tiết / sửa / xóa loại sân |
| GET, POST | `/courts/` | Public (GET) / Admin | Danh sách (lọc `court_type_id`, `status`, `search`) / thêm sân |
| GET, PUT, PATCH, DELETE | `/courts/<court_id>/` | Public (GET) / Admin | Chi tiết sân kèm bảng giá theo ngày (`?date=YYYY-MM-DD`) / sửa / ngừng hoạt động (`Inactive`) |
| GET, POST | `/time-slots/` | Public (GET) / Admin | Danh sách 16 khung giờ (`06:00`–`22:00`) / thêm khung giờ |
| GET, PUT, DELETE | `/time-slots/<time_slot_id>/` | Public (GET) / Admin | Chi tiết / sửa / xóa khung giờ |
| GET, POST | `/court-prices/` | Public (GET) / Admin | Danh sách / thiết lập giá (chặn chồng lấn ngày hiệu lực) |
| GET | `/court-prices/lookup/` | Public | Tra cứu giá theo `court_id`, `time_slot_id`, `date` |
| GET, PUT, PATCH, DELETE | `/court-prices/<price_id>/` | Admin | Quản lý mức giá cụ thể |

## 3. Đặt sân & Chống trùng lịch RQ18 (`bookings`)
| Method | Endpoint | Quyền | Chức năng |
| :--- | :--- | :--- | :--- |
| GET | `/bookings/availability/` | Public | Kiểm tra sân trống theo `date`, `court_id`, `court_type_id`, `time_slot_id` |
| GET, POST | `/bookings/` | Authenticated | Danh sách phiếu (Customer chỉ thấy của mình; Staff/Admin thấy tất cả, hỗ trợ `?mine=1`) / Đặt 1 hoặc nhiều khung giờ (chống trùng lịch 2 tầng) |
| GET | `/bookings/<booking_id>/` | Owner / Staff / Admin | Chi tiết phiếu đặt sân |
| POST | `/bookings/<booking_id>/cancel/` | Owner / Staff / Admin | Hủy sân, giải phóng khung giờ (nếu đã `Paid` chuyển `Refunded`) |
| PATCH | `/bookings/<booking_id>/status/` | Staff / Admin | Cập nhật trạng thái (`Pending`, `Confirmed`, `Completed`, `Cancelled`) |

## 4. Sản phẩm & Tồn kho (`products`)
| Method | Endpoint | Quyền | Chức năng |
| :--- | :--- | :--- | :--- |
| GET, POST | `/categories/` | Public (GET) / Admin | Danh sách / thêm danh mục |
| GET, PUT, PATCH, DELETE | `/categories/<category_id>/` | Public (GET) / Admin | Chi tiết / sửa / ẩn hoặc xóa danh mục |
| GET, POST | `/products/` | Public (GET) / Admin | Danh sách (lọc `category_id`, `search`, `sort=price_asc|price_desc|name_asc|name_desc|newest`) / thêm SP + tạo Inventory 1-1 |
| GET, PUT, PATCH, DELETE | `/products/<product_id>/` | Public (GET) / Admin | Chi tiết SP kèm `stock_quantity`, `is_low_stock` / sửa / ngừng bán (`Status=0`) |
| GET | `/inventory/` | Staff / Admin | Danh sách tồn kho (`?low_stock=1`, `?search=...`) |
| GET | `/inventory/alerts/` | Staff / Admin | Danh sách cảnh báo sắp hết hàng (`Quantity <= MinThreshold`) |
| PATCH | `/inventory/<product_id>/threshold/` | Admin | Cập nhật ngưỡng cảnh báo `min_threshold` |
| GET, POST | `/inventory/transactions/` | Admin (GET) / Staff & Admin (POST) | Xem lịch sử kho / Ghi nhận phiếu `Import` hoặc `Export` (chặn tồn âm) |

## 5. Giỏ hàng & Đơn hàng (`orders`)
| Method | Endpoint | Quyền | Chức năng |
| :--- | :--- | :--- | :--- |
| GET | `/cart/` | Authenticated | Xem giỏ hàng cá nhân và tổng tiền |
| POST | `/cart/items/` | Authenticated | Thêm sản phẩm (`product_id`, `quantity`), kiểm tra tồn kho |
| PATCH, DELETE | `/cart/items/<cart_item_id>/` | Authenticated | Cập nhật số lượng / xóa sản phẩm khỏi giỏ |
| GET, POST | `/orders/` | Authenticated | Lịch sử đơn hàng / Tạo đơn từ giỏ (trừ kho + ghi `Export` nguyên tử) |
| GET | `/orders/<order_id>/` | Owner / Staff / Admin | Chi tiết đơn hàng |
| POST | `/orders/<order_id>/cancel/` | Owner / Staff / Admin | Hủy đơn chưa giao, hoàn tồn kho + ghi `Import` |
| PATCH | `/orders/<order_id>/status/` | Staff / Admin | Cập nhật trạng thái (`Pending`, `Confirmed`, `Processing`, `Shipping`, `Completed`, `Cancelled`) |

## 6. Thanh toán XOR & Mock Gateway (`payments`)
| Method | Endpoint | Quyền | Chức năng |
| :--- | :--- | :--- | :--- |
| GET, POST | `/payments/` | Authenticated | Lịch sử thanh toán / Tạo yêu cầu thanh toán (`booking_id` XOR `order_id`, `payment_method`: `Cash|BankTransfer|EWallet|Online`) |
| GET | `/payments/<payment_id>/` | Owner / Staff / Admin | Chi tiết giao dịch thanh toán |
| POST | `/payments/<payment_id>/confirm/` | Staff / Admin | Xác nhận thanh toán tại quầy/CK (lưu `ConfirmedBy`, đồng bộ `Bookings`/`Orders`) |
| POST | `/payments/<payment_id>/mock-callback/` | Owner / Staff / Admin | Mô phỏng Cổng thanh toán trực tuyến (`result`: `Paid|Failed`), tự sinh `TransactionCode` |

## 7. Thống kê & Dashboard (`dashboard`)
| Method | Endpoint | Quyền | Chức năng |
| :--- | :--- | :--- | :--- |
| GET | `/dashboard/summary/` | Admin | Thống kê doanh thu đặt sân, doanh thu sản phẩm, tổng doanh thu, biểu đồ theo ngày, cảnh báo tồn thấp, đặt sân & đơn hàng gần đây (hỗ trợ `?period=day|week|month` hoặc `?from_date=YYYY-MM-DD&to_date=YYYY-MM-DD`) |