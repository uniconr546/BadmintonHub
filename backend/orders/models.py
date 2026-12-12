from django.db import models
from products.models import Product
from users.models import User


class Cart(models.Model):
    cart_id = models.AutoField(db_column="CartID", primary_key=True)
    user = models.OneToOneField(User, models.CASCADE, db_column="UserID", related_name="cart")
    created_at = models.DateTimeField(db_column="CreatedAt", auto_now_add=True)
    updated_at = models.DateTimeField(db_column="UpdatedAt")

    class Meta:
        managed = False
        db_table = "Carts"


class CartItem(models.Model):
    cart_item_id = models.AutoField(db_column="CartItemID", primary_key=True)
    cart = models.ForeignKey(Cart, models.CASCADE, db_column="CartID", related_name="items")
    product = models.ForeignKey(Product, models.DO_NOTHING, db_column="ProductID", related_name="cart_items")
    quantity = models.IntegerField(db_column="Quantity")
    price = models.DecimalField(db_column="Price", max_digits=18, decimal_places=2)

    class Meta:
        managed = False
        db_table = "CartItems"
        ordering = ["cart_item_id"]


class Order(models.Model):
    STATUS_CHOICES = (
        ("Pending", "Pending"),
        ("Confirmed", "Confirmed"),
        ("Processing", "Processing"),
        ("Shipping", "Shipping"),
        ("Completed", "Completed"),
        ("Cancelled", "Cancelled"),
    )
    PAYMENT_STATUS_CHOICES = (
        ("Pending", "Pending"),
        ("Paid", "Paid"),
        ("Failed", "Failed"),
        ("Refunded", "Refunded"),
    )

    order_id = models.AutoField(db_column="OrderID", primary_key=True)
    user = models.ForeignKey(User, models.DO_NOTHING, db_column="UserID", related_name="orders")
    order_date = models.DateTimeField(db_column="OrderDate", auto_now_add=True)
    total_amount = models.DecimalField(db_column="TotalAmount", max_digits=18, decimal_places=2, default=0)
    status = models.CharField(db_column="Status", max_length=30, choices=STATUS_CHOICES, default="Pending")
    payment_status = models.CharField(
        db_column="PaymentStatus", max_length=20, choices=PAYMENT_STATUS_CHOICES, default="Pending"
    )
    shipping_address = models.CharField(db_column="ShippingAddress", max_length=255, null=True, blank=True)
    note = models.CharField(db_column="Note", max_length=500, null=True, blank=True)

    class Meta:
        managed = False
        db_table = "Orders"
        ordering = ["-order_date", "-order_id"]


class OrderDetail(models.Model):
    order_detail_id = models.AutoField(db_column="OrderDetailID", primary_key=True)
    order = models.ForeignKey(Order, models.CASCADE, db_column="OrderID", related_name="details")
    product = models.ForeignKey(Product, models.DO_NOTHING, db_column="ProductID", related_name="order_details")
    quantity = models.IntegerField(db_column="Quantity")
    price = models.DecimalField(db_column="Price", max_digits=18, decimal_places=2)

    class Meta:
        managed = False
        db_table = "OrderDetails"
        ordering = ["order_detail_id"]
