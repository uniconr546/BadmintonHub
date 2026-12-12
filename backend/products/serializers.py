from rest_framework import serializers
from products.models import Category, Inventory, InventoryTransaction, Product


class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = ["category_id", "category_name", "description", "status"]


class ProductSerializer(serializers.ModelSerializer):
    category_id = serializers.IntegerField(source="category.category_id", read_only=True)
    category_name = serializers.CharField(source="category.category_name", read_only=True)
    stock_quantity = serializers.SerializerMethodField()
    min_threshold = serializers.SerializerMethodField()
    is_low_stock = serializers.SerializerMethodField()

    class Meta:
        model = Product
        fields = [
            "product_id",
            "category_id",
            "category_name",
            "product_name",
            "price",
            "description",
            "image_url",
            "status",
            "stock_quantity",
            "min_threshold",
            "is_low_stock",
            "created_at",
        ]

    def _get_inv(self, obj):
        try:
            return obj.inventory
        except Inventory.DoesNotExist:
            return None

    def get_stock_quantity(self, obj):
        inv = self._get_inv(obj)
        return inv.quantity if inv else 0

    def get_min_threshold(self, obj):
        inv = self._get_inv(obj)
        return inv.min_threshold if inv else 0

    def get_is_low_stock(self, obj):
        inv = self._get_inv(obj)
        if not inv:
            return True
        return inv.quantity <= inv.min_threshold


class ProductWriteSerializer(serializers.Serializer):
    category_id = serializers.IntegerField()
    product_name = serializers.CharField(max_length=150)
    price = serializers.DecimalField(max_digits=18, decimal_places=2, min_value=0)
    description = serializers.CharField(max_length=500, required=False, allow_blank=True, allow_null=True)
    image_url = serializers.CharField(max_length=500, required=False, allow_blank=True, allow_null=True)
    status = serializers.BooleanField(required=False, default=True)
    initial_quantity = serializers.IntegerField(min_value=0, required=False, default=0)
    min_threshold = serializers.IntegerField(min_value=0, required=False, default=10)


class InventorySerializer(serializers.ModelSerializer):
    product_id = serializers.IntegerField(source="product.product_id", read_only=True)
    product_name = serializers.CharField(source="product.product_name", read_only=True)
    category_name = serializers.CharField(source="product.category.category_name", read_only=True)
    price = serializers.DecimalField(source="product.price", max_digits=18, decimal_places=2, read_only=True)
    product_status = serializers.BooleanField(source="product.status", read_only=True)
    is_low_stock = serializers.SerializerMethodField()

    class Meta:
        model = Inventory
        fields = [
            "inventory_id",
            "product_id",
            "product_name",
            "category_name",
            "price",
            "product_status",
            "quantity",
            "min_threshold",
            "is_low_stock",
            "updated_at",
        ]

    def get_is_low_stock(self, obj):
        return obj.quantity <= obj.min_threshold


class InventoryTransactionSerializer(serializers.ModelSerializer):
    product_id = serializers.IntegerField(source="product.product_id", read_only=True)
    product_name = serializers.CharField(source="product.product_name", read_only=True)
    user_id = serializers.IntegerField(source="user.user_id", read_only=True, allow_null=True)
    user_name = serializers.SerializerMethodField()

    class Meta:
        model = InventoryTransaction
        fields = [
            "transaction_id",
            "product_id",
            "product_name",
            "user_id",
            "user_name",
            "transaction_type",
            "quantity",
            "note",
            "created_at",
        ]

    def get_user_name(self, obj):
        return obj.user.full_name if obj.user_id else None


class InventoryMovementSerializer(serializers.Serializer):
    product_id = serializers.IntegerField()
    transaction_type = serializers.ChoiceField(choices=["Import", "Export"])
    quantity = serializers.IntegerField(min_value=1)
    note = serializers.CharField(max_length=255, required=False, allow_blank=True, allow_null=True)


class InventoryThresholdUpdateSerializer(serializers.Serializer):
    min_threshold = serializers.IntegerField(min_value=0)
