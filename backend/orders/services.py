from datetime import datetime
from decimal import Decimal
from django.db import connection, transaction
from rest_framework import status

from core.exceptions import BusinessError
from orders.models import Cart, CartItem, Order, OrderDetail
from products.models import Inventory, InventoryTransaction, Product


def get_or_create_user_cart(user):
    cart = Cart.objects.filter(user_id=user.user_id).first()
    if not cart:
        cart = Cart.objects.create(user=user, updated_at=datetime.now())
    return (
        Cart.objects.prefetch_related("items__product__inventory")
        .get(cart_id=cart.cart_id)
    )


@transaction.atomic
def add_item_to_cart(user, product_id, quantity):
    product = Product.objects.select_related("inventory").filter(product_id=product_id).first()
    if not product:
        raise BusinessError("San pham khong ton tai.", status_code=status.HTTP_404_NOT_FOUND)
    if not product.status:
        raise BusinessError("San pham nay da ngung kinh doanh.")

    stock_qty = product.inventory.quantity if hasattr(product, "inventory") else 0
    cart = get_or_create_user_cart(user)
    cart_item = CartItem.objects.filter(cart_id=cart.cart_id, product_id=product.product_id).first()

    new_qty = (cart_item.quantity + quantity) if cart_item else quantity
    if new_qty > stock_qty:
        raise BusinessError(
            f"So luong yeu cau ({new_qty}) vuot qua ton kho hien co ({stock_qty}) cua san pham '{product.product_name}'."
        )

    if cart_item:
        cart_item.quantity = new_qty
        cart_item.price = product.price
        cart_item.save(update_fields=["quantity", "price"])
    else:
        CartItem.objects.create(
            cart=cart,
            product=product,
            quantity=new_qty,
            price=product.price,
        )

    cart.updated_at = datetime.now()
    cart.save(update_fields=["updated_at"])
    return get_or_create_user_cart(user)


@transaction.atomic
def update_cart_item(user, cart_item_id, quantity):
    cart = get_or_create_user_cart(user)
    cart_item = CartItem.objects.select_related("product__inventory").filter(
        cart_item_id=cart_item_id, cart_id=cart.cart_id
    ).first()
    if not cart_item:
        raise BusinessError("Khong tim thay san pham trong gio hang.", status_code=status.HTTP_404_NOT_FOUND)

    if not cart_item.product.status:
        raise BusinessError("San pham nay da ngung kinh doanh.")

    stock_qty = cart_item.product.inventory.quantity if hasattr(cart_item.product, "inventory") else 0
    if quantity > stock_qty:
        raise BusinessError(
            f"So luong yeu cau ({quantity}) vuot qua ton kho hien co ({stock_qty}) cua san pham '{cart_item.product.product_name}'."
        )

    cart_item.quantity = quantity
    cart_item.price = cart_item.product.price
    cart_item.save(update_fields=["quantity", "price"])

    cart.updated_at = datetime.now()
    cart.save(update_fields=["updated_at"])
    return get_or_create_user_cart(user)


@transaction.atomic
def remove_cart_item(user, cart_item_id):
    cart = get_or_create_user_cart(user)
    cart_item = CartItem.objects.filter(cart_item_id=cart_item_id, cart_id=cart.cart_id).first()
    if not cart_item:
        raise BusinessError("Khong tim thay san pham trong gio hang.", status_code=status.HTTP_404_NOT_FOUND)
    cart_item.delete()
    cart.updated_at = datetime.now()
    cart.save(update_fields=["updated_at"])
    return get_or_create_user_cart(user)


@transaction.atomic
def create_order_from_cart(user, shipping_address, note=None):
    cart = get_or_create_user_cart(user)
    items = list(CartItem.objects.select_related("product").filter(cart_id=cart.cart_id))
    if not items:
        raise BusinessError("Gio hang dang trong. Vui long them san pham truoc khi dat hang.")

    product_ids = sorted(item.product_id for item in items)
    inventories = {
        inv.product_id: inv
        for inv in Inventory.objects.select_for_update().filter(product_id__in=product_ids)
    }

    total_amount = Decimal("0.00")
    line_records = []
    for item in items:
        product = item.product
        if not product.status:
            raise BusinessError(f"San pham '{product.product_name}' da ngung kinh doanh.")
        inv = inventories.get(product.product_id)
        if not inv or inv.quantity < item.quantity:
            avail = inv.quantity if inv else 0
            raise BusinessError(
                f"San pham '{product.product_name}' khong du ton kho (hien co: {avail}, dat mua: {item.quantity})."
            )
        unit_price = Decimal(product.price)
        total_amount += unit_price * item.quantity
        line_records.append((product, inv, item.quantity, unit_price))

    order = Order.objects.create(
        user=user,
        total_amount=total_amount,
        status="Pending",
        payment_status="Pending",
        shipping_address=shipping_address,
        note=note or None,
    )

    now = datetime.now()
    for product, inv, qty, unit_price in line_records:
        OrderDetail.objects.create(
            order=order,
            product=product,
            quantity=qty,
            price=unit_price,
        )
        inv.quantity -= qty
        inv.updated_at = now
        inv.save(update_fields=["quantity", "updated_at"])

        InventoryTransaction.objects.create(
            product=product,
            user=user,
            transaction_type="Export",
            quantity=qty,
            note=f"Xuat kho cho don hang #{order.order_id}",
        )

    CartItem.objects.filter(cart_id=cart.cart_id).delete()
    cart.updated_at = now
    cart.save(update_fields=["updated_at"])

    return (
        Order.objects.select_related("user")
        .prefetch_related("details__product")
        .get(order_id=order.order_id)
    )


def _restore_inventory_for_order(order, actor_user):
    details = list(OrderDetail.objects.select_related("product").filter(order_id=order.order_id))
    product_ids = sorted(d.product_id for d in details)
    inventories = {
        inv.product_id: inv
        for inv in Inventory.objects.select_for_update().filter(product_id__in=product_ids)
    }
    now = datetime.now()
    for detail in details:
        inv = inventories.get(detail.product_id)
        if inv:
            inv.quantity += detail.quantity
            inv.updated_at = now
            inv.save(update_fields=["quantity", "updated_at"])
        InventoryTransaction.objects.create(
            product=detail.product,
            user=actor_user,
            transaction_type="Import",
            quantity=detail.quantity,
            note=f"Hoan ton kho do huy don hang #{order.order_id}",
        )


@transaction.atomic
def cancel_order(order, actor):
    is_owner = order.user_id == actor.user_id
    is_manager = actor.role_name in ("Staff", "Admin")
    if not (is_owner or is_manager):
        raise BusinessError("Ban khong co quyen huy don hang nay.", status_code=status.HTTP_403_FORBIDDEN)

    if order.status == "Cancelled":
        raise BusinessError("Don hang nay da bi huy truoc do.")
    if order.status in ("Shipping", "Completed"):
        raise BusinessError("Khong the huy don hang dang giao hoac da hoan thanh.")

    _restore_inventory_for_order(order, actor)

    order.status = "Cancelled"
    if order.payment_status == "Paid":
        order.payment_status = "Refunded"
        with connection.cursor() as cursor:
            cursor.execute(
                "UPDATE Payments SET PaymentStatus = 'Refunded' WHERE OrderID = %s AND PaymentStatus = 'Paid'",
                [order.order_id],
            )
    order.save(update_fields=["status", "payment_status"])
    return (
        Order.objects.select_related("user")
        .prefetch_related("details__product")
        .get(order_id=order.order_id)
    )


@transaction.atomic
def update_order_status(order, new_status, actor):
    if order.status == "Cancelled" and new_status != "Cancelled":
        raise BusinessError("Khong the khoi phuc don hang da huy.")
    if order.status == "Completed" and new_status != "Completed":
        raise BusinessError("Khong the thay doi trang thai don hang da hoan thanh.")

    if new_status == "Cancelled":
        return cancel_order(order, actor)

    order.status = new_status
    order.save(update_fields=["status"])
    return (
        Order.objects.select_related("user")
        .prefetch_related("details__product")
        .get(order_id=order.order_id)
    )
