import os
import sys
from pathlib import Path

BASE_DIR = str(Path(__file__).resolve().parent.parent)
if BASE_DIR not in sys.path:
    sys.path.insert(0, BASE_DIR)
from datetime import date, timedelta
from decimal import Decimal

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")

import django

django.setup()

from django.db import DatabaseError, connection
from rest_framework.test import APIClient

from bookings.models import Booking
from courts.models import TimeSlot
from orders.models import Order
from payments.models import Payment
from products.models import Inventory, InventoryTransaction
from users.models import User


class TestRunner:
    def __init__(self):
        self.client = APIClient()
        self.passed = 0
        self.failed = 0
        self.created_user_ids = []
        self.created_booking_ids = []
        self.created_order_ids = []
        self.created_payment_ids = []
        self.initial_max_inv_tx_id = (
            InventoryTransaction.objects.order_by("-transaction_id")
            .values_list("transaction_id", flat=True)
            .first()
            or 0
        )
        self.initial_inventory = {
            inv.product_id: inv.quantity for inv in Inventory.objects.all()
        }

    def check(self, name, condition, detail=""):
        if condition:
            self.passed += 1
            print(f"  [PASS] {name}")
        else:
            self.failed += 1
            print(f"  [FAIL] {name} -> {detail}")
            raise AssertionError(f"{name}: {detail}")

    def auth_header(self, token):
        return {"HTTP_AUTHORIZATION": f"Bearer {token}"}

    def login(self, email, password):
        res = self.client.post(
            "/api/v1/auth/login/",
            {"email": email, "password": password},
            format="json",
        )
        self.check(f"Login {email}", res.status_code == 200 and res.json().get("success"), res.content)
        data = res.json()["data"]
        return data["tokens"]["access"], data["tokens"]["refresh"], data["user"]

    def cleanup(self):
        print("\n[CLEANUP] Dang don dep du lieu phien kiem thu de giu sach BadmintonHubDB...")
        with connection.cursor() as cursor:
            if self.created_payment_ids:
                ids = ",".join(str(i) for i in set(self.created_payment_ids))
                cursor.execute(f"DELETE FROM Payments WHERE PaymentID IN ({ids})")
            if self.created_booking_ids:
                ids = ",".join(str(i) for i in set(self.created_booking_ids))
                cursor.execute(f"DELETE FROM Payments WHERE BookingID IN ({ids})")
                cursor.execute(f"DELETE FROM Bookings WHERE BookingID IN ({ids})")
            if self.created_order_ids:
                ids = ",".join(str(i) for i in set(self.created_order_ids))
                cursor.execute(f"DELETE FROM Payments WHERE OrderID IN ({ids})")
                cursor.execute(f"DELETE FROM Orders WHERE OrderID IN ({ids})")

            cursor.execute(
                "DELETE FROM InventoryTransactions WHERE TransactionID > %s",
                [self.initial_max_inv_tx_id],
            )
            for prod_id, qty in self.initial_inventory.items():
                cursor.execute(
                    "UPDATE Inventory SET Quantity = %s WHERE ProductID = %s",
                    [qty, prod_id],
                )

            if self.created_user_ids:
                ids = ",".join(str(i) for i in set(self.created_user_ids))
                cursor.execute(f"DELETE FROM Carts WHERE UserID IN ({ids})")
                cursor.execute(f"DELETE FROM Users WHERE UserID IN ({ids})")

        print(
            f"  [CLEANUP OK] Bookings={Booking.objects.count()}, Orders={Order.objects.count()}, "
            f"Payments={Payment.objects.count()}, Users={User.objects.count()}, "
            f"Product1_Stock={Inventory.objects.get(product_id=1).quantity}"
        )

    def run(self):
        try:
            # 1. Health Check
            print("\n[TC01] Health Check & SQL Server")
            res = self.client.get("/api/v1/health/")
            body = res.json()
            self.check(
                "GET /api/v1/health/ (BadmintonHubDB, 17 bang)",
                res.status_code == 200
                and body["data"]["database"] == "BadmintonHubDB"
                and body["data"]["table_count"] == 17,
                body,
            )

            # 2. Auth & JWT
            print("\n[TC02] Auth, Dang ky, Dang nhap & JWT")
            test_email = "e2e_customer_test@badmintonhub.vn"
            res = self.client.post(
                "/api/v1/auth/register/",
                {
                    "full_name": "Khach Kiem Thu E2E",
                    "email": test_email,
                    "password": "TestUser@123",
                    "phone": "0909999888",
                    "address": "TP.HCM",
                },
                format="json",
            )
            self.check("POST /api/v1/auth/register/ (201)", res.status_code == 201, res.content)
            reg_data = res.json()["data"]
            self.created_user_ids.append(reg_data["user"]["user_id"])
            reg_access = reg_data["tokens"]["access"]
            reg_refresh = reg_data["tokens"]["refresh"]

            res_dup = self.client.post(
                "/api/v1/auth/register/",
                {"full_name": "Trung Email", "email": test_email, "password": "TestUser@123"},
                format="json",
            )
            self.check("Dang ky trung email bi chan (409)", res_dup.status_code == 409, res_dup.content)

            res_bad_login = self.client.post(
                "/api/v1/auth/login/",
                {"email": "admin@badmintonhub.vn", "password": "WrongPassword"},
                format="json",
            )
            self.check("Dang nhap sai mat khau bi chan (401)", res_bad_login.status_code == 401, res_bad_login.content)

            admin_token, _, admin_user = self.login("admin@badmintonhub.vn", "Admin@123")
            staff_token, _, staff_user = self.login("staff@badmintonhub.vn", "Staff@123")
            cust_a_token, _, cust_a = self.login("nguyenvana@gmail.com", "User@123")
            cust_b_token, _, cust_b = self.login("tranvanb@gmail.com", "User@123")

            res_ref = self.client.post("/api/v1/auth/refresh/", {"refresh": reg_refresh}, format="json")
            self.check("POST /api/v1/auth/refresh/ (200)", res_ref.status_code == 200 and "access" in res_ref.json()["data"], res_ref.content)

            res_no_auth = self.client.get("/api/v1/auth/me/")
            self.check("GET /api/v1/auth/me/ khong token -> 401", res_no_auth.status_code == 401, res_no_auth.content)

            res_me = self.client.patch(
                "/api/v1/auth/me/",
                {"full_name": "Khach E2E Updated"},
                format="json",
                **self.auth_header(reg_access),
            )
            self.check(
                "PATCH /api/v1/auth/me/ cap nhat ho so (200)",
                res_me.status_code == 200 and res_me.json()["data"]["full_name"] == "Khach E2E Updated",
                res_me.content,
            )

            res_logout = self.client.post(
                "/api/v1/auth/logout/", {"refresh": reg_refresh}, format="json", **self.auth_header(reg_access)
            )
            self.check("POST /api/v1/auth/logout/ (200)", res_logout.status_code == 200, res_logout.content)

            # 3. Phan quyen RBAC
            print("\n[TC03] Phan quyen RBAC (Customer / Staff / Admin)")
            self.check(
                "Customer bi chan GET /api/v1/users/ (403)",
                self.client.get("/api/v1/users/", **self.auth_header(cust_a_token)).status_code == 403,
            )
            self.check(
                "Staff bi chan GET /api/v1/users/ (403)",
                self.client.get("/api/v1/users/", **self.auth_header(staff_token)).status_code == 403,
            )
            self.check(
                "Staff bi chan GET /api/v1/dashboard/summary/ (403)",
                self.client.get("/api/v1/dashboard/summary/", **self.auth_header(staff_token)).status_code == 403,
            )
            self.check(
                "Admin truy cap GET /api/v1/users/ (200)",
                self.client.get("/api/v1/users/", **self.auth_header(admin_token)).status_code == 200,
            )
            self.check(
                "Staff truy cap GET /api/v1/inventory/ (200)",
                self.client.get("/api/v1/inventory/", **self.auth_header(staff_token)).status_code == 200,
            )

            # 4. San, Khung gio & Gia san
            print("\n[TC04] San, 16 Khung gio (co 12:00-13:00) & Bang gia")
            res_slots = self.client.get("/api/v1/time-slots/")
            slots_data = res_slots.json()["data"]
            noon_slot = next((s for s in slots_data if s["label"] == "12:00 - 13:00"), None)
            self.check(
                "GET /api/v1/time-slots/ co du 16 khung va khung 12:00 - 13:00",
                res_slots.status_code == 200 and len(slots_data) == 16 and noon_slot is not None,
                len(slots_data),
            )
            res_lookup = self.client.get(
                f"/api/v1/court-prices/lookup/?court_id=3&time_slot_id={noon_slot['time_slot_id']}&date={date.today().isoformat()}"
            )
            self.check(
                "Tra cuu gia San 3 (VIP) khung 12:00-13:00 == 120000",
                res_lookup.status_code == 200 and res_lookup.json()["data"]["price"] == 120000.0,
                res_lookup.content,
            )
            res_price_ov = self.client.post(
                "/api/v1/court-prices/",
                {
                    "court_id": 1,
                    "time_slot_id": 1,
                    "price": 90000,
                    "effective_date": "2026-06-01",
                },
                format="json",
                **self.auth_header(admin_token),
            )
            self.check(
                "Chan cau hinh gia san chong lan ngay hieu luc (409)",
                res_price_ov.status_code == 409,
                res_price_ov.content,
            )

            # 5. Dat san, chong trung lich RQ18 (2 tang) & Huy san
            print("\n[TC05] Dat san, chong trung lich RQ18 (Backend + SQL Trigger) & Huy san")
            tomorrow = (date.today() + timedelta(days=1)).isoformat()
            res_avail = self.client.get(f"/api/v1/bookings/availability/?date={tomorrow}")
            self.check(
                "GET /api/v1/bookings/availability/ (200, 3 san)",
                res_avail.status_code == 200 and len(res_avail.json()["data"]) == 3,
                res_avail.content,
            )

            slot_08 = TimeSlot.objects.get(start_time="08:00:00")
            slot_09 = TimeSlot.objects.get(start_time="09:00:00")

            res_bk1 = self.client.post(
                "/api/v1/bookings/",
                {
                    "booking_date": tomorrow,
                    "items": [
                        {"court_id": 1, "time_slot_id": slot_08.time_slot_id},
                        {"court_id": 1, "time_slot_id": slot_09.time_slot_id},
                    ],
                },
                format="json",
                **self.auth_header(cust_a_token),
            )
            self.check("Customer A dat San 1 (2 khung lien tiep) -> 201", res_bk1.status_code == 201, res_bk1.content)
            bk1 = res_bk1.json()["data"]
            self.created_booking_ids.append(bk1["booking_id"])
            self.check(
                "Tong tien dat san dung 160.000d & chot 2 chi tiet",
                Decimal(str(bk1["total_amount"])) == Decimal("160000.00") and len(bk1["details"]) == 2,
                bk1,
            )

            res_bk_dup = self.client.post(
                "/api/v1/bookings/",
                {
                    "booking_date": tomorrow,
                    "items": [{"court_id": 1, "time_slot_id": slot_08.time_slot_id}],
                },
                format="json",
                **self.auth_header(cust_b_token),
            )
            self.check(
                "Tang 1 (Backend Service) chan dat trung lich RQ18 (409)",
                res_bk_dup.status_code == 409,
                res_bk_dup.content,
            )

            # Kiem tra truc tiep Tang 2: SQL Trigger TRG_BookingDetails_PreventOverlap
            trigger_blocked = False
            with connection.cursor() as cursor:
                cursor.execute(
                    """
                    SET NOCOUNT ON;
                    INSERT INTO Bookings (UserID, BookingDate, TotalAmount, Status, PaymentStatus)
                    VALUES (%s, %s, 80000, 'Pending', 'Pending');
                    SELECT CAST(SCOPE_IDENTITY() AS INT);
                    """,
                    [cust_b["user_id"], tomorrow],
                )
                probe_bk_id = cursor.fetchone()[0]
                self.created_booking_ids.append(probe_bk_id)
                try:
                    cursor.execute(
                        "INSERT INTO BookingDetails (BookingID, CourtID, TimeSlotID, Price) VALUES (%s, 1, %s, 80000)",
                        [probe_bk_id, slot_08.time_slot_id],
                    )
                except DatabaseError as db_err:
                    trigger_blocked = "RQ18" in str(db_err)
            self.check(
                "Tang 2 (SQL Trigger TRG_BookingDetails_PreventOverlap) chan chen trung lich RQ18",
                trigger_blocked,
                "Trigger khong chan giao dich trung lich!",
            )

            res_other_view = self.client.get(
                f"/api/v1/bookings/{bk1['booking_id']}/",
                **self.auth_header(cust_b_token),
            )
            self.check("Customer B bi chan xem phieu dat san cua Customer A (403)", res_other_view.status_code == 403)

            res_cancel = self.client.post(
                f"/api/v1/bookings/{bk1['booking_id']}/cancel/",
                **self.auth_header(cust_a_token),
            )
            self.check(
                "Customer A huy dat san -> 200 (Status=Cancelled)",
                res_cancel.status_code == 200 and res_cancel.json()["data"]["status"] == "Cancelled",
                res_cancel.content,
            )

            res_bk2 = self.client.post(
                "/api/v1/bookings/",
                {
                    "booking_date": tomorrow,
                    "items": [{"court_id": 1, "time_slot_id": slot_08.time_slot_id}],
                },
                format="json",
                **self.auth_header(cust_b_token),
            )
            self.check("Sau khi huy, Customer B dat lai dung khung gio do -> 201", res_bk2.status_code == 201, res_bk2.content)
            bk2 = res_bk2.json()["data"]
            self.created_booking_ids.append(bk2["booking_id"])

            # 6. Thanh toan dat san (XOR + Mock Gateway)
            print("\n[TC06] Thanh toan dat san (Rang buoc XOR + Mock Gateway Callback)")
            res_xor_both = self.client.post(
                "/api/v1/payments/",
                {"booking_id": bk2["booking_id"], "order_id": 1, "payment_method": "Online"},
                format="json",
                **self.auth_header(cust_b_token),
            )
            self.check("Vi pham XOR (truyen ca booking_id & order_id) -> 400", res_xor_both.status_code == 400)

            res_xor_none = self.client.post(
                "/api/v1/payments/",
                {"payment_method": "Cash"},
                format="json",
                **self.auth_header(cust_b_token),
            )
            self.check("Vi pham XOR (khong truyen booking_id & order_id) -> 400", res_xor_none.status_code == 400)

            res_pay_bk = self.client.post(
                "/api/v1/payments/",
                {"booking_id": bk2["booking_id"], "payment_method": "Online"},
                format="json",
                **self.auth_header(cust_b_token),
            )
            self.check("Tao thanh toan Online cho dat san -> 201", res_pay_bk.status_code == 201, res_pay_bk.content)
            pay_bk = res_pay_bk.json()["data"]
            self.created_payment_ids.append(pay_bk["payment_id"])

            res_cb = self.client.post(
                f"/api/v1/payments/{pay_bk['payment_id']}/mock-callback/",
                {"result": "Paid"},
                format="json",
                **self.auth_header(cust_b_token),
            )
            cb_data = res_cb.json()["data"]
            self.check(
                "Mock Gateway Callback -> Paid & sinh TransactionCode",
                res_cb.status_code == 200 and cb_data["payment_status"] == "Paid" and bool(cb_data["transaction_code"]),
                res_cb.content,
            )

            bk2_refreshed = Booking.objects.get(booking_id=bk2["booking_id"])
            self.check(
                "Dong bo Bookings: PaymentStatus=Paid & Status=Confirmed",
                bk2_refreshed.payment_status == "Paid" and bk2_refreshed.status == "Confirmed",
                (bk2_refreshed.status, bk2_refreshed.payment_status),
            )

            res_dup_pay = self.client.post(
                "/api/v1/payments/",
                {"booking_id": bk2["booking_id"], "payment_method": "Cash"},
                format="json",
                **self.auth_header(cust_b_token),
            )
            self.check("Chan thanh toan dup cho phieu da Paid (409)", res_dup_pay.status_code == 409)

            # 7. San pham, Gio hang, Don hang, Ton kho, Thanh toan quay & Dashboard
            print("\n[TC07] San pham, Gio hang, Don hang, Ton kho, Thanh toan tai quay & Dashboard")
            res_prod = self.client.get("/api/v1/products/?search=Yonex&sort=price_asc")
            self.check(
                "GET /api/v1/products/ tim kiem Yonex (200)",
                res_prod.status_code == 200 and len(res_prod.json()["data"]) >= 1,
                res_prod.content,
            )

            stock_before = Inventory.objects.get(product_id=1).quantity
            res_over_cart = self.client.post(
                "/api/v1/cart/items/",
                {"product_id": 1, "quantity": stock_before + 10},
                format="json",
                **self.auth_header(cust_a_token),
            )
            self.check("Chan them vao gio vuot ton kho (400)", res_over_cart.status_code == 400)

            res_add_cart = self.client.post(
                "/api/v1/cart/items/",
                {"product_id": 1, "quantity": 2},
                format="json",
                **self.auth_header(cust_a_token),
            )
            self.check(
                "Them 2 Vot Yonex vao gio (201, tong 3.000.000d)",
                res_add_cart.status_code == 201 and res_add_cart.json()["data"]["total_amount"] == 3000000.0,
                res_add_cart.content,
            )

            res_order = self.client.post(
                "/api/v1/orders/",
                {"shipping_address": "123 Le Loi, Quan 1, TP.HCM", "note": "Giao gio hanh chinh"},
                format="json",
                **self.auth_header(cust_a_token),
            )
            self.check("Tao don hang tu gio hang -> 201", res_order.status_code == 201, res_order.content)
            order_data = res_order.json()["data"]
            self.created_order_ids.append(order_data["order_id"])

            stock_after_order = Inventory.objects.get(product_id=1).quantity
            self.check(
                f"Ton kho tu dong tru ({stock_before} -> {stock_before - 2})",
                stock_after_order == stock_before - 2,
                stock_after_order,
            )

            res_cart_after = self.client.get("/api/v1/cart/", **self.auth_header(cust_a_token))
            self.check(
                "Gio hang tu dong lam trong sau khi dat don",
                res_cart_after.json()["data"]["total_items"] == 0,
            )

            res_pay_ord = self.client.post(
                "/api/v1/payments/",
                {"order_id": order_data["order_id"], "payment_method": "Cash"},
                format="json",
                **self.auth_header(cust_a_token),
            )
            self.check("Tao thanh toan tien mat cho don hang -> 201", res_pay_ord.status_code == 201, res_pay_ord.content)
            pay_ord = res_pay_ord.json()["data"]
            self.created_payment_ids.append(pay_ord["payment_id"])

            res_confirm = self.client.post(
                f"/api/v1/payments/{pay_ord['payment_id']}/confirm/",
                {"payment_status": "Paid"},
                format="json",
                **self.auth_header(staff_token),
            )
            confirm_data = res_confirm.json()["data"]
            self.check(
                "Staff xac nhan thanh toan -> luu ConfirmedBy & Paid",
                res_confirm.status_code == 200
                and confirm_data["payment_status"] == "Paid"
                and confirm_data["confirmed_by_id"] == staff_user["user_id"],
                res_confirm.content,
            )

            # Kiem tra Dashboard doanh thu hop nhat (80.000 dat san + 3.000.000 ban hang = 3.080.000)
            res_dash = self.client.get("/api/v1/dashboard/summary/", **self.auth_header(admin_token))
            dash_metrics = res_dash.json()["data"]["metrics"]
            self.check(
                "Dashboard doanh thu hop nhat chinh xac (Booking=80k, Product=3000k, Total=3080k)",
                res_dash.status_code == 200
                and dash_metrics["booking_revenue"] == 80000.0
                and dash_metrics["product_revenue"] == 3000000.0
                and dash_metrics["total_revenue"] == 3080000.0,
                dash_metrics,
            )

            # Huy don hang -> Hoan ton kho + Refunded
            res_cancel_ord = self.client.post(
                f"/api/v1/orders/{order_data['order_id']}/cancel/",
                **self.auth_header(cust_a_token),
            )
            stock_after_cancel = Inventory.objects.get(product_id=1).quantity
            self.check(
                "Huy don hang -> Status=Cancelled, PaymentStatus=Refunded, hoan ton kho",
                res_cancel_ord.status_code == 200
                and res_cancel_ord.json()["data"]["status"] == "Cancelled"
                and res_cancel_ord.json()["data"]["payment_status"] == "Refunded"
                and stock_after_cancel == stock_before,
                (res_cancel_ord.json(), stock_after_cancel),
            )

            # 8. Quan ly kho & chong ton kho am
            print("\n[TC08] Quan ly kho, canh bao & chong ton kho am")
            res_neg_stock = self.client.post(
                "/api/v1/inventory/transactions/",
                {"product_id": 1, "transaction_type": "Export", "quantity": 9999, "note": "Test xuat am"},
                format="json",
                **self.auth_header(staff_token),
            )
            self.check("Chan xuat kho vuot ton (khong cho ton am -> 400)", res_neg_stock.status_code == 400)

            res_alerts = self.client.get("/api/v1/inventory/alerts/", **self.auth_header(staff_token))
            self.check("Staff xem canh bao ton kho thap (200)", res_alerts.status_code == 200)

            res_tx_staff = self.client.get("/api/v1/inventory/transactions/", **self.auth_header(staff_token))
            self.check("Staff bi chan xem lich su kho theo UC 4.4 (403)", res_tx_staff.status_code == 403)

            res_tx_admin = self.client.get("/api/v1/inventory/transactions/", **self.auth_header(admin_token))
            self.check("Admin xem lich su nhap/xuat kho (200)", res_tx_admin.status_code == 200)

            print(f"\n=========================================================")
            print(f"  KET QUA KIEM THU: {self.passed} PASS / {self.failed} FAIL")
            print(f"=========================================================")
        finally:
            self.cleanup()


if __name__ == "__main__":
    runner = TestRunner()
    try:
        runner.run()
    except Exception as exc:
        print(f"\n[LOI KIEM THU] {exc}")
        sys.exit(1)