from decimal import Decimal
from rest_framework import serializers
from orders.models import Cart, CartItem, Order, OrderDetail


class CartItemSerializer(serializers.ModelSerializer):
    product_id = serializers.IntegerField(source="product.product_id", read_only=True)
    product_name = serializers.CharField(source="product.product_name", read_only=True)
    image_url = serializers.CharField(source="product.image_url", read_only=True)
    current_price = serializers.DecimalField(
        source="product.price", max_digits=18, decimal_places=2, read_only=True
    )
    stock_quantity = serializers.SerializerMethodField()
    subtotal = serializers.SerializerMethodField()

    class Meta:
        model = CartItem
        fields = [
            "cart_item_id",
            "product_id",
            "product_name",
            "image_url",
            "quantity",
            "price",
            "current_price",
            "stock_quantity",
            "subtotal",
        ]

    def get_stock_quantity(self, obj):
        try:
            return obj.product.inventory.quantity
        except Exception:
            return 0

    def get_subtotal(self, obj):
        return float(Decimal(obj.product.price) * obj.quantity)


class CartSerializer(serializers.ModelSerializer):
    items = CartItemSerializer(many=True, read_only=True)
    total_items = serializers.SerializerMethodField()
    total_amount = serializers.SerializerMethodField()

    class Meta:
        model = Cart
        fields = ["cart_id", "user_id", "created_at", "updated_at", "total_items", "total_amount", "items"]

    def get_total_items(self, obj):
        return sum(item.quantity for item in obj.items.all())

    def get_total_amount(self, obj):
        total = sum((Decimal(item.product.price) * item.quantity for item in obj.items.all()), Decimal("0.00"))
        return float(total)


class CartItemAddSerializer(serializers.Serializer):
    product_id = serializers.IntegerField()
    quantity = serializers.IntegerField(min_value=1, default=1)


class CartItemUpdateSerializer(serializers.Serializer):
    quantity = serializers.IntegerField(min_value=1)


class OrderDetailSerializer(serializers.ModelSerializer):
    product_id = serializers.IntegerField(source="product.product_id", read_only=True)
    product_name = serializers.CharField(source="product.product_name", read_only=True)
    image_url = serializers.CharField(source="product.image_url", read_only=True)
    subtotal = serializers.SerializerMethodField()

    class Meta:
        model = OrderDetail
        fields = [
            "order_detail_id",
            "product_id",
            "product_name",
            "image_url",
            "quantity",
            "price",
            "subtotal",
        ]

    def get_subtotal(self, obj):
        return float(Decimal(obj.price) * obj.quantity)


class OrderSerializer(serializers.ModelSerializer):
    user_id = serializers.IntegerField(source="user.user_id", read_only=True)
    user_name = serializers.CharField(source="user.full_name", read_only=True)
    user_email = serializers.EmailField(source="user.email", read_only=True)
    user_phone = serializers.CharField(source="user.phone", read_only=True)
    details = OrderDetailSerializer(many=True, read_only=True)

    class Meta:
        model = Order
        fields = [
            "order_id",
            "user_id",
            "user_name",
            "user_email",
            "user_phone",
            "order_date",
            "total_amount",
            "status",
            "payment_status",
            "shipping_address",
            "note",
            "details",
        ]


class OrderCreateSerializer(serializers.Serializer):
    shipping_address = serializers.CharField(max_length=255)
    note = serializers.CharField(max_length=500, required=False, allow_blank=True, allow_null=True)

    def validate_shipping_address(self, value):
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError("Dia chi giao hang khong duoc de trong.")
        return cleaned


class OrderStatusUpdateSerializer(serializers.Serializer):
    status = serializers.ChoiceField(
        choices=["Pending", "Confirmed", "Processing", "Shipping", "Completed", "Cancelled"]
    )
