import uuid
from datetime import datetime
from urllib.parse import quote
from django.conf import settings
from django.db import transaction
from rest_framework import status

from bookings.models import Booking
from core.exceptions import BusinessError
from orders.models import Order
from payments.models import Payment


def _sync_target_payment_status(payment, new_status):
    if payment.booking_id is not None:
        booking = Booking.objects.get(booking_id=payment.booking_id)
        booking.payment_status = new_status
        if new_status == "Paid" and booking.status == "Pending":
            booking.status = "Confirmed"
        booking.save(update_fields=["payment_status", "status"])
    elif payment.order_id is not None:
        order = Order.objects.get(order_id=payment.order_id)
        order.payment_status = new_status
        if new_status == "Paid" and order.status == "Pending":
            order.status = "Confirmed"
        order.save(update_fields=["payment_status", "status"])


@transaction.atomic
def create_payment_request(actor, booking_id=None, order_id=None, payment_method="Cash"):
    if (booking_id is None) == (order_id is None):
        raise BusinessError("Rang buoc XOR: Chi duoc lien ket voi booking_id HOAC order_id.")

    is_manager = actor.role_name in ("Staff", "Admin")
    booking = None
    order = None
    amount = None

    if booking_id is not None:
        booking = Booking.objects.select_related("user").filter(booking_id=booking_id).first()
        if not booking:
            raise BusinessError("Khong tim thay phieu dat san.", status_code=status.HTTP_404_NOT_FOUND)
        if not is_manager and booking.user_id != actor.user_id:
            raise BusinessError("Ban khong co quyen tao thanh toan cho phieu dat san nay.", status_code=status.HTTP_403_FORBIDDEN)
        if booking.status == "Cancelled":
            raise BusinessError("Khong the thanh toan cho phieu dat san da huy.")
        if booking.payment_status == "Paid" or Payment.objects.filter(booking_id=booking_id, payment_status="Paid").exists():
            raise BusinessError("Phieu dat san nay da duoc thanh toan.", status_code=status.HTTP_409_CONFLICT)
        amount = booking.total_amount
    else:
        order = Order.objects.select_related("user").filter(order_id=order_id).first()
        if not order:
            raise BusinessError("Khong tim thay don hang.", status_code=status.HTTP_404_NOT_FOUND)
        if not is_manager and order.user_id != actor.user_id:
            raise BusinessError("Ban khong co quyen tao thanh toan cho don hang nay.", status_code=status.HTTP_403_FORBIDDEN)
        if order.status == "Cancelled":
            raise BusinessError("Khong the thanh toan cho don hang da huy.")
        if order.payment_status == "Paid" or Payment.objects.filter(order_id=order_id, payment_status="Paid").exists():
            raise BusinessError("Don hang nay da duoc thanh toan.", status_code=status.HTTP_409_CONFLICT)
        amount = order.total_amount

    payment = Payment.objects.create(
        booking=booking,
        order=order,
        confirmed_by=None,
        amount=amount,
        payment_method=payment_method,
        payment_status="Pending",
        transaction_code=None,
        payment_date=None,
    )
    if payment_method == "BankTransfer":
        ref_prefix = f"BK{booking.booking_id}" if booking else f"OD{order.order_id}"
        payment.transaction_code = f"BH{payment.payment_id}{ref_prefix}"
        payment.save(update_fields=["transaction_code"])
    return (
        Payment.objects.select_related("booking__user", "order__user", "confirmed_by")
        .get(payment_id=payment.payment_id)
    )


@transaction.atomic
def confirm_payment_manual(payment, actor, new_status="Paid", transaction_code=None):
    if payment.payment_status == "Paid" and new_status == "Paid":
        raise BusinessError("Giao dich nay da duoc xac nhan thanh toan truoc do.")
    if payment.payment_status == "Refunded":
        raise BusinessError("Khong the cap nhat giao dich da hoan tien.")

    if payment.booking_id is not None and payment.booking.status == "Cancelled" and new_status == "Paid":
        raise BusinessError("Khong the xac nhan thanh toan cho phieu dat san da huy.")
    if payment.order_id is not None and payment.order.status == "Cancelled" and new_status == "Paid":
        raise BusinessError("Khong the xac nhan thanh toan cho don hang da huy.")

    if new_status == "Paid":
        if payment.booking_id is not None and Payment.objects.filter(
            booking_id=payment.booking_id, payment_status="Paid"
        ).exclude(payment_id=payment.payment_id).exists():
            raise BusinessError("Phieu dat san da co giao dich thanh toan thanh cong khac.", status_code=status.HTTP_409_CONFLICT)
        if payment.order_id is not None and Payment.objects.filter(
            order_id=payment.order_id, payment_status="Paid"
        ).exclude(payment_id=payment.payment_id).exists():
            raise BusinessError("Don hang da co giao dich thanh toan thanh cong khac.", status_code=status.HTTP_409_CONFLICT)

    payment.payment_status = new_status
    payment.confirmed_by = actor
    if transaction_code:
        payment.transaction_code = transaction_code
    elif new_status == "Paid" and not payment.transaction_code:
        payment.transaction_code = f"BH-STAFF-{datetime.now().strftime('%Y%m%d%H%M%S')}-{payment.payment_id}"
    if new_status == "Paid":
        payment.payment_date = datetime.now()

    payment.save(update_fields=["payment_status", "confirmed_by", "transaction_code", "payment_date"])
    _sync_target_payment_status(payment, new_status)

    return (
        Payment.objects.select_related("booking__user", "order__user", "confirmed_by")
        .get(payment_id=payment.payment_id)
    )


def build_bank_transfer_info(payment):
    if payment.payment_method != "BankTransfer":
        return None
    bank_id = getattr(settings, "BANK_ID", "")
    bank_name = getattr(settings, "BANK_NAME", "")
    account_no = getattr(settings, "BANK_ACCOUNT_NO", "")
    account_name = getattr(settings, "BANK_ACCOUNT_NAME", "")
    template = getattr(settings, "BANK_QR_TEMPLATE", "compact2") or "compact2"

    ref_code = payment.transaction_code
    if not ref_code:
        ref_prefix = f"BK{payment.booking_id}" if payment.booking_id else f"OD{payment.order_id}"
        ref_code = f"BH{payment.payment_id}{ref_prefix}"

    amount_int = int(round(float(payment.amount)))
    qr_url = None
    if bank_id and account_no:
        qr_url = (
            f"https://img.vietqr.io/image/{quote(bank_id)}-{quote(account_no)}-{quote(template)}.png"
            f"?amount={amount_int}&addInfo={quote(ref_code)}&accountName={quote(account_name)}"
        )

    return {
        "bank_id": bank_id,
        "bank_name": bank_name,
        "account_no": account_no,
        "account_name": account_name,
        "amount": amount_int,
        "transfer_content": ref_code,
        "reference_code": ref_code,
        "qr_url": qr_url,
    }
