from django.db import models
from bookings.models import Booking
from orders.models import Order
from users.models import User


class Payment(models.Model):
    METHOD_CHOICES = (
        ("Cash", "Cash"),
        ("BankTransfer", "BankTransfer"),
        ("EWallet", "EWallet"),
        ("Online", "Online"),
    )
    STATUS_CHOICES = (
        ("Pending", "Pending"),
        ("Paid", "Paid"),
        ("Failed", "Failed"),
        ("Refunded", "Refunded"),
    )

    payment_id = models.AutoField(db_column="PaymentID", primary_key=True)
    booking = models.ForeignKey(
        Booking, models.DO_NOTHING, db_column="BookingID", null=True, blank=True, related_name="payments"
    )
    order = models.ForeignKey(
        Order, models.DO_NOTHING, db_column="OrderID", null=True, blank=True, related_name="payments"
    )
    confirmed_by = models.ForeignKey(
        User, models.DO_NOTHING, db_column="ConfirmedBy", null=True, blank=True, related_name="confirmed_payments"
    )
    amount = models.DecimalField(db_column="Amount", max_digits=18, decimal_places=2)
    payment_method = models.CharField(db_column="PaymentMethod", max_length=30, choices=METHOD_CHOICES)
    payment_status = models.CharField(
        db_column="PaymentStatus", max_length=20, choices=STATUS_CHOICES, default="Pending"
    )
    transaction_code = models.CharField(db_column="TransactionCode", max_length=100, null=True, blank=True)
    payment_date = models.DateTimeField(db_column="PaymentDate", null=True, blank=True)
    created_at = models.DateTimeField(db_column="CreatedAt", auto_now_add=True)

    class Meta:
        managed = False
        db_table = "Payments"
        ordering = ["-created_at", "-payment_id"]
