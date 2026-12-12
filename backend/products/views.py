from datetime import datetime
from django.db.models import F, Q
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.views import APIView

from core.exceptions import BusinessError
from core.permissions import IsAdmin, IsStaffOrAdmin
from core.responses import api_response
from products.models import Category, Inventory, InventoryTransaction, Product
from products.serializers import (
    CategorySerializer,
    InventoryMovementSerializer,
    InventorySerializer,
    InventoryThresholdUpdateSerializer,
    InventoryTransactionSerializer,
    ProductSerializer,
    ProductWriteSerializer,
)
from products.services import (
    create_product_with_inventory,
    record_inventory_movement,
    update_product,
)


class CategoryListCreateView(APIView):
    def get_permissions(self):
        if self.request.method == "GET":
            return [AllowAny()]
        return [IsAdmin()]

    def get(self, request):
        qs = Category.objects.all()
        status_param = request.query_params.get("status")
        if status_param is not None and status_param != "":
            qs = qs.filter(status=status_param.lower() in ("true", "1"))
        return api_response(data=CategorySerializer(qs, many=True).data)

    def post(self, request):
        serializer = CategorySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        cat = serializer.save()
        return api_response(
            data=CategorySerializer(cat).data,
            message="Them danh muc san pham thanh cong.",
            status_code=status.HTTP_201_CREATED,
        )


class CategoryDetailView(APIView):
    def get_permissions(self):
        if self.request.method == "GET":
            return [AllowAny()]
        return [IsAdmin()]

    def _get_obj(self, category_id):
        obj = Category.objects.filter(category_id=category_id).first()
        if not obj:
            raise BusinessError("Khong tim thay danh muc san pham.", status_code=status.HTTP_404_NOT_FOUND)
        return obj

    def get(self, request, category_id):
        return api_response(data=CategorySerializer(self._get_obj(category_id)).data)

    def put(self, request, category_id):
        obj = self._get_obj(category_id)
        serializer = CategorySerializer(obj, data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return api_response(data=serializer.data, message="Cap nhat danh muc thanh cong.")

    def patch(self, request, category_id):
        obj = self._get_obj(category_id)
        serializer = CategorySerializer(obj, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return api_response(data=serializer.data, message="Cap nhat danh muc thanh cong.")

    def delete(self, request, category_id):
        obj = self._get_obj(category_id)
        if Product.objects.filter(category_id=category_id).exists():
            obj.status = False
            obj.save(update_fields=["status"])
            return api_response(
                data=CategorySerializer(obj).data,
                message="Danh muc dang co san pham nen da chuyen sang trang thai an (Status=0).",
            )
        obj.delete()
        return api_response(message="Xoa danh muc thanh cong.")


class ProductListCreateView(APIView):
    def get_permissions(self):
        if self.request.method == "GET":
            return [AllowAny()]
        return [IsAdmin()]

    def get(self, request):
        qs = Product.objects.select_related("category", "inventory").all()
        category_id = request.query_params.get("category_id")
        search = request.query_params.get("search", "").strip()
        status_param = request.query_params.get("status")
        sort_param = request.query_params.get("sort", "newest")

        if category_id:
            qs = qs.filter(category_id=category_id)
        if search:
            qs = qs.filter(Q(product_name__icontains=search) | Q(description__icontains=search))
        if status_param is not None and status_param != "":
            qs = qs.filter(status=status_param.lower() in ("true", "1"))
        elif not (request.user and getattr(request.user, "role_name", "") in ("Admin", "Staff")):
            qs = qs.filter(status=True)

        sort_map = {
            "price_asc": "price",
            "price_desc": "-price",
            "name_asc": "product_name",
            "name_desc": "-product_name",
            "newest": "-created_at",
        }
        qs = qs.order_by(sort_map.get(sort_param, "-created_at"))
        return api_response(data=ProductSerializer(qs, many=True).data)

    def post(self, request):
        serializer = ProductWriteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        product = create_product_with_inventory(serializer.validated_data, request.user)
        return api_response(
            data=ProductSerializer(product).data,
            message="Them san pham thanh cong.",
            status_code=status.HTTP_201_CREATED,
        )


class ProductDetailView(APIView):
    def get_permissions(self):
        if self.request.method == "GET":
            return [AllowAny()]
        return [IsAdmin()]

    def _get_obj(self, product_id):
        obj = Product.objects.select_related("category", "inventory").filter(product_id=product_id).first()
        if not obj:
            raise BusinessError("Khong tim thay san pham.", status_code=status.HTTP_404_NOT_FOUND)
        return obj

    def get(self, request, product_id):
        return api_response(data=ProductSerializer(self._get_obj(product_id)).data)

    def put(self, request, product_id):
        obj = self._get_obj(product_id)
        serializer = ProductWriteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        updated = update_product(obj, serializer.validated_data)
        return api_response(data=ProductSerializer(updated).data, message="Cap nhat san pham thanh cong.")

    def patch(self, request, product_id):
        obj = self._get_obj(product_id)
        serializer = ProductWriteSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        updated = update_product(obj, serializer.validated_data)
        return api_response(data=ProductSerializer(updated).data, message="Cap nhat san pham thanh cong.")

    def delete(self, request, product_id):
        obj = self._get_obj(product_id)
        obj.status = False
        obj.save(update_fields=["status"])
        return api_response(
            data=ProductSerializer(obj).data,
            message="Da ngung kinh doanh san pham (Status=0).",
        )


class InventoryListView(APIView):
    permission_classes = [IsStaffOrAdmin]

    def get(self, request):
        qs = Inventory.objects.select_related("product__category").all()
        low_stock_only = request.query_params.get("low_stock", "").lower() in ("true", "1")
        search = request.query_params.get("search", "").strip()

        if low_stock_only:
            qs = qs.filter(quantity__lte=F("min_threshold"))
        if search:
            qs = qs.filter(product__product_name__icontains=search)

        return api_response(data=InventorySerializer(qs, many=True).data)


class InventoryLowStockAlertsView(APIView):
    permission_classes = [IsStaffOrAdmin]

    def get(self, request):
        qs = Inventory.objects.select_related("product__category").filter(
            quantity__lte=F("min_threshold")
        )
        return api_response(data=InventorySerializer(qs, many=True).data)


class InventoryThresholdUpdateView(APIView):
    permission_classes = [IsAdmin]

    def patch(self, request, product_id):
        inv = Inventory.objects.select_related("product__category").filter(product_id=product_id).first()
        if not inv:
            raise BusinessError("Khong tim thay ban ghi ton kho cua san pham nay.", status_code=status.HTTP_404_NOT_FOUND)
        serializer = InventoryThresholdUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        inv.min_threshold = serializer.validated_data["min_threshold"]
        inv.updated_at = datetime.now()
        inv.save(update_fields=["min_threshold", "updated_at"])
        return api_response(
            data=InventorySerializer(inv).data,
            message="Cap nhat nguong canh bao ton kho thanh cong.",
        )


class InventoryTransactionListCreateView(APIView):
    def get_permissions(self):
        if self.request.method == "GET":
            return [IsAdmin()]
        return [IsStaffOrAdmin()]

    def get(self, request):
        qs = InventoryTransaction.objects.select_related("product", "user").all()
        product_id = request.query_params.get("product_id")
        tx_type = request.query_params.get("transaction_type")

        if product_id:
            qs = qs.filter(product_id=product_id)
        if tx_type:
            qs = qs.filter(transaction_type=tx_type)

        return api_response(data=InventoryTransactionSerializer(qs, many=True).data)

    def post(self, request):
        serializer = InventoryMovementSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        inv, tx = record_inventory_movement(
            product_id=serializer.validated_data["product_id"],
            transaction_type=serializer.validated_data["transaction_type"],
            quantity=serializer.validated_data["quantity"],
            actor_user=request.user,
            note=serializer.validated_data.get("note"),
        )
        return api_response(
            data={
                "inventory": InventorySerializer(inv).data,
                "transaction": InventoryTransactionSerializer(tx).data,
            },
            message="Ghi nhan giao dich kho thanh cong.",
            status_code=status.HTTP_201_CREATED,
        )
