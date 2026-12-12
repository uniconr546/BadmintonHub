from datetime import datetime
from django.db import transaction
from rest_framework import status

from core.exceptions import BusinessError
from products.models import Category, Inventory, InventoryTransaction, Product


@transaction.atomic
def create_product_with_inventory(validated_data, actor_user):
    category = Category.objects.filter(category_id=validated_data["category_id"]).first()
    if not category:
        raise BusinessError("Danh muc san pham (CategoryID) khong ton tai.")

    initial_qty = validated_data.get("initial_quantity", 0)
    min_threshold = validated_data.get("min_threshold", 10)

    product = Product.objects.create(
        category=category,
        product_name=validated_data["product_name"].strip(),
        price=validated_data["price"],
        description=validated_data.get("description") or None,
        image_url=validated_data.get("image_url") or None,
        status=validated_data.get("status", True),
    )

    now = datetime.now()
    Inventory.objects.create(
        product=product,
        quantity=initial_qty,
        min_threshold=min_threshold,
        updated_at=now,
    )

    if initial_qty > 0:
        InventoryTransaction.objects.create(
            product=product,
            user=actor_user,
            transaction_type="Import",
            quantity=initial_qty,
            note="Nhap ton kho ban dau khi tao san pham",
        )

    return Product.objects.select_related("category", "inventory").get(product_id=product.product_id)


@transaction.atomic
def update_product(product, validated_data):
    if "category_id" in validated_data:
        category = Category.objects.filter(category_id=validated_data["category_id"]).first()
        if not category:
            raise BusinessError("Danh muc san pham (CategoryID) khong ton tai.")
        product.category = category
    if "product_name" in validated_data:
        product.product_name = validated_data["product_name"].strip()
    if "price" in validated_data:
        product.price = validated_data["price"]
    if "description" in validated_data:
        product.description = validated_data["description"] or None
    if "image_url" in validated_data:
        product.image_url = validated_data["image_url"] or None
    if "status" in validated_data:
        product.status = validated_data["status"]

    product.save()
    return Product.objects.select_related("category", "inventory").get(product_id=product.product_id)


@transaction.atomic
def record_inventory_movement(product_id, transaction_type, quantity, actor_user=None, note=None):
    if quantity <= 0:
        raise BusinessError("So luong giao dich kho phai lon hon 0.")

    product = Product.objects.filter(product_id=product_id).first()
    if not product:
        raise BusinessError(f"San pham (ProductID={product_id}) khong ton tai.", status_code=status.HTTP_404_NOT_FOUND)

    inv = Inventory.objects.select_for_update().filter(product_id=product_id).first()
    now = datetime.now()
    if not inv:
        inv = Inventory.objects.create(product=product, quantity=0, min_threshold=10, updated_at=now)
        inv = Inventory.objects.select_for_update().get(inventory_id=inv.inventory_id)

    if transaction_type == "Export":
        if inv.quantity < quantity:
            raise BusinessError(
                f"Khong du ton kho cho san pham '{product.product_name}' (hien co: {inv.quantity}, yeu cau xuat: {quantity})."
            )
        inv.quantity -= quantity
    elif transaction_type == "Import":
        inv.quantity += quantity
    else:
        raise BusinessError("Loai giao dich kho phai la 'Import' hoac 'Export'.")

    inv.updated_at = now
    inv.save(update_fields=["quantity", "updated_at"])

    tx = InventoryTransaction.objects.create(
        product=product,
        user=actor_user,
        transaction_type=transaction_type,
        quantity=quantity,
        note=note or None,
    )
    inv = Inventory.objects.select_related("product__category").get(inventory_id=inv.inventory_id)
    tx = InventoryTransaction.objects.select_related("product", "user").get(transaction_id=tx.transaction_id)
    return inv, tx
