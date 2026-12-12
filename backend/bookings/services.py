from datetime import date, datetime
from decimal import Decimal
from django.db import connection, transaction
from rest_framework import status

from bookings.models import Booking, BookingDetail
from core.exceptions import BusinessError
from courts.models import Court, TimeSlot
from courts.services import get_effective_price


def get_court_availability(booking_date, court_id=None, court_type_id=None, time_slot_id=None):
    courts_qs = Court.objects.select_related("court_type").filter(status="Available")
    if court_id:
        courts_qs = courts_qs.filter(court_id=court_id)
    if court_type_id:
        courts_qs = courts_qs.filter(court_type_id=court_type_id)

    slots_qs = TimeSlot.objects.all()
    if time_slot_id:
        slots_qs = slots_qs.filter(time_slot_id=time_slot_id)

    courts = list(courts_qs)
    slots = list(slots_qs)

    booked_details = list(
        BookingDetail.objects.select_related("time_slot", "booking")
        .filter(booking__booking_date=booking_date)
        .exclude(booking__status="Cancelled")
    )

    booked_by_court = {}
    for bd in booked_details:
        booked_by_court.setdefault(bd.court_id, []).append(
            (bd.time_slot.start_time, bd.time_slot.end_time)
        )

    now = datetime.now()
    is_past_date = booking_date < date.today()
    is_today = booking_date == date.today()

    result = []
    for court in courts:
        court_booked_ranges = booked_by_court.get(court.court_id, [])
        slot_entries = []
        for slot in slots:
            is_overlapped = any(
                slot.start_time < ex_end and slot.end_time > ex_start
                for ex_start, ex_end in court_booked_ranges
            )
            is_expired = is_past_date or (is_today and slot.end_time <= now.time())
            cp = get_effective_price(court.court_id, slot.time_slot_id, booking_date)
            is_available = (not is_overlapped) and (not is_expired) and (cp is not None)
            slot_entries.append(
                {
                    "time_slot_id": slot.time_slot_id,
                    "start_time": slot.start_time.strftime("%H:%M"),
                    "end_time": slot.end_time.strftime("%H:%M"),
                    "label": f"{slot.start_time.strftime('%H:%M')} - {slot.end_time.strftime('%H:%M')}",
                    "price": float(cp.price) if cp else None,
                    "is_available": is_available,
                    "is_booked": is_overlapped,
                    "is_expired": is_expired,
                }
            )
        result.append(
            {
                "court_id": court.court_id,
                "court_name": court.court_name,
                "court_type_id": court.court_type_id,
                "court_type_name": court.court_type.type_name,
                "description": court.description,
                "image_url": court.image_url,
                "status": court.status,
                "booking_date": booking_date.isoformat(),
                "slots": slot_entries,
            }
        )
    return result


@transaction.atomic
def create_booking(user, booking_date, items):
    today = date.today()
    if booking_date < today:
        raise BusinessError("Khong the dat san cho ngay trong qua khu.")

    now_time = datetime.now().time()
    seen_pairs = set()
    resolved_items = []
    per_court_slots = {}

    for item in items:
        pair = (item["court_id"], item["time_slot_id"])
        if pair in seen_pairs:
            raise BusinessError("Danh sach khung gio dat bi trung lap.")
        seen_pairs.add(pair)

        court = Court.objects.filter(court_id=item["court_id"]).first()
        if not court:
            raise BusinessError(f"San (CourtID={item['court_id']}) khong ton tai.")
        if court.status != "Available":
            raise BusinessError(
                f"San '{court.court_name}' hien dang o trang thai '{court.status}', khong the dat."
            )

        slot = TimeSlot.objects.filter(time_slot_id=item["time_slot_id"]).first()
        if not slot:
            raise BusinessError(f"Khung gio (TimeSlotID={item['time_slot_id']}) khong ton tai.")

        if booking_date == today and slot.end_time <= now_time:
            raise BusinessError(
                f"Khung gio {slot.start_time.strftime('%H:%M')} - {slot.end_time.strftime('%H:%M')} hom nay da qua."
            )

        for existing_slot in per_court_slots.get(court.court_id, []):
            if slot.start_time < existing_slot.end_time and slot.end_time > existing_slot.start_time:
                raise BusinessError(
                    f"Cac khung gio chon cho '{court.court_name}' bi chong lan nhau.",
                    status_code=status.HTTP_409_CONFLICT,
                )
        per_court_slots.setdefault(court.court_id, []).append(slot)

        overlap_exists = (
            BookingDetail.objects.filter(
                court_id=court.court_id,
                booking__booking_date=booking_date,
                time_slot__start_time__lt=slot.end_time,
                time_slot__end_time__gt=slot.start_time,
            )
            .exclude(booking__status="Cancelled")
            .exists()
        )
        if overlap_exists:
            raise BusinessError(
                f"Loi trung lich (RQ18): '{court.court_name}' da duoc dat trong khung gio {slot.start_time.strftime('%H:%M')} - {slot.end_time.strftime('%H:%M')} ngay {booking_date.isoformat()}.",
                status_code=status.HTTP_409_CONFLICT,
            )

        cp = get_effective_price(court.court_id, slot.time_slot_id, booking_date)
        if not cp:
            raise BusinessError(
                f"Chua cau hinh gia cho '{court.court_name}' khung gio {slot.start_time.strftime('%H:%M')} - {slot.end_time.strftime('%H:%M')} ngay {booking_date.isoformat()}."
            )

        resolved_items.append((court, slot, Decimal(cp.price)))

    total_amount = sum((price for _, _, price in resolved_items), Decimal("0.00"))

    with connection.cursor() as cursor:
        cursor.execute(
            """
            SET NOCOUNT ON;
            INSERT INTO Bookings (UserID, BookingDate, TotalAmount, Status, PaymentStatus)
            VALUES (%s, %s, %s, 'Pending', 'Pending');
            SELECT CAST(SCOPE_IDENTITY() AS INT);
            """,
            [user.user_id, booking_date, total_amount],
        )
        booking_id = cursor.fetchone()[0]

        for court, slot, price in resolved_items:
            cursor.execute(
                """
                SET NOCOUNT ON;
                INSERT INTO BookingDetails (BookingID, CourtID, TimeSlotID, Price)
                VALUES (%s, %s, %s, %s);
                """,
                [booking_id, court.court_id, slot.time_slot_id, price],
            )

    return (
        Booking.objects.select_related("user")
        .prefetch_related("details__court", "details__time_slot")
        .get(booking_id=booking_id)
    )


@transaction.atomic
def cancel_booking(booking, actor):
    is_owner = booking.user_id == actor.user_id
    is_staff_or_admin = actor.role_name in ("Staff", "Admin")
    if not (is_owner or is_staff_or_admin):
        raise BusinessError("Ban khong co quyen huy phieu dat san nay.", status_code=status.HTTP_403_FORBIDDEN)

    if booking.status == "Cancelled":
        raise BusinessError("Phieu dat san nay da duoc huy truoc do.")
    if booking.status == "Completed":
        raise BusinessError("Khong the huy phieu dat san da hoan thanh.")

    booking.status = "Cancelled"
    if booking.payment_status == "Paid":
        booking.payment_status = "Refunded"
        with connection.cursor() as cursor:
            cursor.execute(
                "UPDATE Payments SET PaymentStatus = 'Refunded' WHERE BookingID = %s AND PaymentStatus = 'Paid'",
                [booking.booking_id],
            )
    booking.save(update_fields=["status", "payment_status"])
    return (
        Booking.objects.select_related("user")
        .prefetch_related("details__court", "details__time_slot")
        .get(booking_id=booking.booking_id)
    )


@transaction.atomic
def update_booking_status(booking, new_status):
    if booking.status == "Completed" and new_status in ("Pending", "Cancelled"):
        raise BusinessError("Khong the chuyen phieu da hoan thanh ve Pending hoac Cancelled.")

    booking.status = new_status
    if new_status == "Cancelled" and booking.payment_status == "Paid":
        booking.payment_status = "Refunded"
        with connection.cursor() as cursor:
            cursor.execute(
                "UPDATE Payments SET PaymentStatus = 'Refunded' WHERE BookingID = %s AND PaymentStatus = 'Paid'",
                [booking.booking_id],
            )
    booking.save(update_fields=["status", "payment_status"])
    return (
        Booking.objects.select_related("user")
        .prefetch_related("details__court", "details__time_slot")
        .get(booking_id=booking.booking_id)
    )
