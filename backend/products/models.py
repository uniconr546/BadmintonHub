from django.db import models
from users.models import User


class Category(models.Model):
    category_id = models.AutoField(db_column="CategoryID", primary_key=True)
    category_name = models.CharField(db_column="CategoryName", max_length=100, unique=True)
    description = models.CharField(db_column="Description", max_length=255, null=True, blank=True)
    status = models.BooleanField(db_column="Status", default=True)

    class Meta:
        managed = False
        db_table = "Categories"
        ordering = ["category_id"]

    def __str__(self):
        return self.category_name


class Product(models.Model):
    product_id = models.AutoField(db_column="ProductID", primary_key=True)
    category = models.ForeignKey(
        Category, models.DO_NOTHING, db_column="CategoryID", related_name="products"
    )
    product_name = models.CharField(db_column="ProductName", max_length=150)
    price = models.DecimalField(db_column="Price", max_digits=18, decimal_places=2)
    description = models.CharField(db_column="Description", max_length=500, null=True, blank=True)
    image_url = models.CharField(db_column="ImageURL", max_length=500, null=True, blank=True)
    status = models.BooleanField(db_column="Status", default=True)
    created_at = models.DateTimeField(db_column="CreatedAt", auto_now_add=True)

    class Meta:
        managed = False
        db_table = "Products"
        ordering = ["-created_at", "product_id"]

    def __str__(self):
        return self.product_name


class Inventory(models.Model):
    inventory_id = models.AutoField(db_column="InventoryID", primary_key=True)
    product = models.OneToOneField(
        Product, models.DO_NOTHING, db_column="ProductID", related_name="inventory"
    )
    quantity = models.IntegerField(db_column="Quantity", default=0)
    min_threshold = models.IntegerField(db_column="MinThreshold", default=10)
    updated_at = models.DateTimeField(db_column="UpdatedAt")

    class Meta:
        managed = False
        db_table = "Inventory"
        ordering = ["product_id"]


class InventoryTransaction(models.Model):
    TYPE_CHOICES = (
        ("Import", "Import"),
        ("Export", "Export"),
    )

    transaction_id = models.AutoField(db_column="TransactionID", primary_key=True)
    product = models.ForeignKey(
        Product, models.DO_NOTHING, db_column="ProductID", related_name="inventory_transactions"
    )
    user = models.ForeignKey(
        User, models.DO_NOTHING, db_column="UserID", null=True, blank=True, related_name="inventory_transactions"
    )
    transaction_type = models.CharField(db_column="TransactionType", max_length=20, choices=TYPE_CHOICES)
    quantity = models.IntegerField(db_column="Quantity")
    note = models.CharField(db_column="Note", max_length=255, null=True, blank=True)
    created_at = models.DateTimeField(db_column="CreatedAt", auto_now_add=True)

    class Meta:
        managed = False
        db_table = "InventoryTransactions"
        ordering = ["-created_at", "-transaction_id"]
