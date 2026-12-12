from rest_framework import status
from rest_framework.views import APIView

from core.exceptions import BusinessError
from core.permissions import IsAuthenticatedUser, IsStaffOrAdmin
from core.responses import api_response
from orders.models import Order
from orders.serializers import (
    CartItemAddSerializer,
    CartItemUpdateSerializer,
    CartSerializer,
    OrderCreateSerializer,
    OrderSerializer,
    OrderStatusUpdateSerializer,
)
from orders.services import (
    add_item_to_cart,
    cancel_order,
    create_order_from_cart,
    get_or_create_user_cart,
    remove_cart_item,
    update_cart_item,
    update_order_status,
)


class CartView(APIView):
    permission_classes = [IsAuthenticatedUser]

    def get(self, request):
        cart = get_or_create_user_cart(request.user)
        return api_response(data=CartSerializer(cart).data)


class CartItemAddView(APIView):
    permission_classes = [IsAuthenticatedUser]

    def post(self, request):
        serializer = CartItemAddSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        cart = add_item_to_cart(
            user=request.user,
            product_id=serializer.validated_data["product_id"],
            quantity=serializer.validated_data["quantity"],
        )
        return api_response(
            data=CartSerializer(cart).data,
            message="Da them san pham vao gio hang.",
            status_code=status.HTTP_201_CREATED,
        )


class CartItemDetailView(APIView):
    permission_classes = [IsAuthenticatedUser]

    def patch(self, request, cart_item_id):
        serializer = CartItemUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        cart = update_cart_item(
            user=request.user,
            cart_item_id=cart_item_id,
            quantity=serializer.validated_data["quantity"],
        )
        return api_response(
            data=CartSerializer(cart).data,
            message="Cap nhat so luong gio hang thanh cong.",
        )

    def delete(self, request, cart_item_id):
        cart = remove_cart_item(user=request.user, cart_item_id=cart_item_id)
        return api_response(
            data=CartSerializer(cart).data,
            message="Da xoa san pham khoi gio hang.",
        )


class OrderListCreateView(APIView):
    permission_classes = [IsAuthenticatedUser]

    def get(self, request):
        qs = Order.objects.select_related("user").prefetch_related("details__product")
        is_manager = request.user.role_name in ("Staff", "Admin")
        mine_only = request.query_params.get("mine", "").lower() in ("true", "1")

        if not is_manager or mine_only:
            qs = qs.filter(user_id=request.user.user_id)
        else:
            user_id = request.query_params.get("user_id")
            if user_id:
                qs = qs.filter(user_id=user_id)

        status_param = request.query_params.get("status")
        payment_status = request.query_params.get("payment_status")
        if status_param:
            qs = qs.filter(status=status_param)
        if payment_status:
            qs = qs.filter(payment_status=payment_status)

        return api_response(data=OrderSerializer(qs, many=True).data)

    def post(self, request):
        serializer = OrderCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        order = create_order_from_cart(
            user=request.user,
            shipping_address=serializer.validated_data["shipping_address"],
            note=serializer.validated_data.get("note"),
        )
        return api_response(
            data=OrderSerializer(order).data,
            message="Tao don hang thanh cong.",
            status_code=status.HTTP_201_CREATED,
        )


class OrderDetailView(APIView):
    permission_classes = [IsAuthenticatedUser]

    def get(self, request, order_id):
        order = (
            Order.objects.select_related("user")
            .prefetch_related("details__product")
            .filter(order_id=order_id)
            .first()
        )
        if not order:
            raise BusinessError("Khong tim thay don hang.", status_code=status.HTTP_404_NOT_FOUND)
        if request.user.role_name not in ("Staff", "Admin") and order.user_id != request.user.user_id:
            raise BusinessError("Ban khong co quyen xem don hang nay.", status_code=status.HTTP_403_FORBIDDEN)
        return api_response(data=OrderSerializer(order).data)


class OrderCancelView(APIView):
    permission_classes = [IsAuthenticatedUser]

    def post(self, request, order_id):
        order = Order.objects.filter(order_id=order_id).first()
        if not order:
            raise BusinessError("Khong tim thay don hang.", status_code=status.HTTP_404_NOT_FOUND)
        updated = cancel_order(order, request.user)
        return api_response(
            data=OrderSerializer(updated).data,
            message="Huy don hang thanh cong va da hoan lai ton kho.",
        )


class OrderStatusUpdateView(APIView):
    permission_classes = [IsStaffOrAdmin]

    def patch(self, request, order_id):
        order = Order.objects.filter(order_id=order_id).first()
        if not order:
            raise BusinessError("Khong tim thay don hang.", status_code=status.HTTP_404_NOT_FOUND)
        serializer = OrderStatusUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        updated = update_order_status(order, serializer.validated_data["status"], request.user)
        return api_response(
            data=OrderSerializer(updated).data,
            message="Cap nhat trang thai don hang thanh cong.",
        )
