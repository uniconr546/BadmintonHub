from django.db import models
from courts.models import Court, TimeSlot
from users.models import User


class Booking(models.Model):
    STATUS_CHOICES = (
        ("Pending", "Pending"),
        ("Confirmed", "Confirmed"),
        ("Completed", "Completed"),
        ("Cancelled", "Cancelled"),
    )
    PAYMENT_STATUS_CHOICES = (
        ("Pending", "Pending"),
        ("Paid", "Paid"),
        ("Failed", "Failed"),
        ("Refunded", "Refunded"),
    )

    booking_id = models.AutoField(db_column="BookingID", primary_key=True)
    user = models.ForeignKey(User, models.DO_NOTHING, db_column="UserID", related_name="bookings")
    booking_date = models.DateField(db_column="BookingDate")
    total_amount = models.DecimalField(db_column="TotalAmount", max_digits=18, decimal_places=2, default=0)
    status = models.CharField(db_column="Status", max_length=20, choices=STATUS_CHOICES, default="Pending")
    payment_status = models.CharField(
        db_column="PaymentStatus", max_length=20, choices=PAYMENT_STATUS_CHOICES, default="Pending"
    )
    created_at = models.DateTimeField(db_column="CreatedAt", auto_now_add=True)

    class Meta:
        managed = False
        db_table = "Bookings"
        ordering = ["-created_at", "-booking_id"]


class BookingDetail(models.Model):
    booking_detail_id = models.AutoField(db_column="BookingDetailID", primary_key=True)
    booking = models.ForeignKey(Booking, models.CASCADE, db_column="BookingID", related_name="details")
    court = models.ForeignKey(Court, models.DO_NOTHING, db_column="CourtID", related_name="booking_details")
    time_slot = models.ForeignKey(
        TimeSlot, models.DO_NOTHING, db_column="TimeSlotID", related_name="booking_details"
    )
    price = models.DecimalField(db_column="Price", max_digits=18, decimal_places=2)

    class Meta:
        managed = False
        db_table = "BookingDetails"
        ordering = ["booking_detail_id"]
