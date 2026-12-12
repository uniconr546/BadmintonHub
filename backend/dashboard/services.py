from datetime import date, datetime, time, timedelta
from decimal import Decimal
from django.db.models import F, Sum
from django.db.models.functions import TruncDate

from bookings.models import Booking
from bookings.serializers import BookingSerializer
from core.exceptions import BusinessError
from orders.models import Order
from orders.serializers import OrderSerializer
from payments.models import Payment
from products.models import Inventory, Product
from products.serializers import InventorySerializer


def _resolve_date_range(period=None, from_date_str=None, to_date_str=None):
    today = date.today()
    if from_date_str or to_date_str:
        try:
            start_d = date.fromisoformat(from_date_str) if from_date_str else date(2000, 1, 1)
            end_d = date.fromisoformat(to_date_str) if to_date_str else today
        except ValueError:
            raise BusinessError("Dinh dang ngay loc khong hop le (can YYYY-MM-DD).")
        if start_d > end_d:
            raise BusinessError("from_date khong duoc lon hon to_date.")
        return start_d, end_d

    if period == "day":
        return today, today
    if period == "week":
        return today - timedelta(days=6), today
    if period == "month":
        return today.replace(day=1), today
    return None, None


def get_dashboard_summary(period=None, from_date_str=None, to_date_str=None):
    start_d, end_d = _resolve_date_range(period, from_date_str, to_date_str)

    paid_payments = Payment.objects.filter(payment_status="Paid")
    bookings_qs = Booking.objects.exclude(status="Cancelled")
    orders_qs = Order.objects.exclude(status="Cancelled")

    if start_d and end_d:
        start_dt = datetime.combine(start_d, time.min)
        end_dt = datetime.combine(end_d, time.max)
        paid_payments = paid_payments.filter(payment_date__gte=start_dt, payment_date__lte=end_dt)
        bookings_qs = bookings_qs.filter(booking_date__gte=start_d, booking_date__lte=end_d)
        orders_qs = orders_qs.filter(order_date__gte=start_dt, order_date__lte=end_dt)

    booking_revenue = (
        paid_payments.filter(booking_id__isnull=False).aggregate(total=Sum("amount")).get("total")
        or Decimal("0.00")
    )
    product_revenue = (
        paid_payments.filter(order_id__isnull=False).aggregate(total=Sum("amount")).get("total")
        or Decimal("0.00")
    )
    total_revenue = booking_revenue + product_revenue

    daily_rows = (
        paid_payments.filter(payment_date__isnull=False)
        .annotate(day=TruncDate("payment_date"))
        .values("day")
        .annotate(total=Sum("amount"))
        .order_by("day")
    )
    revenue_by_date = [
        {"date": row["day"].isoformat(), "revenue": float(row["total"] or 0)}
        for row in daily_rows
        if row["day"] is not None
    ]

    low_stock_qs = Inventory.objects.select_related("product__category").filter(
        quantity__lte=F("min_threshold")
    )
    recent_bookings = (
        Booking.objects.select_related("user")
        .prefetch_related("details__court", "details__time_slot")
        .all()[:5]
    )
    recent_orders = (
        Order.objects.select_related("user")
        .prefetch_related("details__product")
        .all()[:5]
    )

    return {
        "filter": {
            "period": period or "all",
            "from_date": start_d.isoformat() if start_d else None,
            "to_date": end_d.isoformat() if end_d else None,
        },
        "metrics": {
            "booking_revenue": float(booking_revenue),
            "product_revenue": float(product_revenue),
            "total_revenue": float(total_revenue),
            "total_bookings": bookings_qs.count(),
            "total_orders": orders_qs.count(),
            "total_products": Product.objects.filter(status=True).count(),
            "low_stock_count": low_stock_qs.count(),
        },
        "revenue_by_date": revenue_by_date,
        "recent_bookings": BookingSerializer(recent_bookings, many=True).data,
        "recent_orders": OrderSerializer(recent_orders, many=True).data,
        "low_stock_products": InventorySerializer(low_stock_qs, many=True).data,
    }
