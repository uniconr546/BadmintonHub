from django.db.models import Q
from rest_framework import status
from rest_framework.views import APIView

from core.exceptions import BusinessError
from core.permissions import IsAuthenticatedUser, IsStaffOrAdmin
from core.responses import api_response
from payments.models import Payment
from payments.serializers import (
    PaymentConfirmSerializer,
    PaymentCreateSerializer,
    PaymentSerializer,
)
from payments.services import (
    confirm_payment_manual,
    create_payment_request,
)


class PaymentListCreateView(APIView):
    permission_classes = [IsAuthenticatedUser]

    def get(self, request):
        qs = Payment.objects.select_related("booking__user", "order__user", "confirmed_by")
        is_manager = request.user.role_name in ("Staff", "Admin")
        mine_only = request.query_params.get("mine", "").lower() in ("true", "1")

        if not is_manager or mine_only:
            qs = qs.filter(
                Q(booking__user_id=request.user.user_id) | Q(order__user_id=request.user.user_id)
            )

        target_type = request.query_params.get("target_type")
        payment_status = request.query_params.get("payment_status")
        payment_method = request.query_params.get("payment_method")
        booking_id = request.query_params.get("booking_id")
        order_id = request.query_params.get("order_id")

        if target_type == "Booking":
            qs = qs.filter(booking_id__isnull=False)
        elif target_type == "Order":
            qs = qs.filter(order_id__isnull=False)
        if payment_status:
            qs = qs.filter(payment_status=payment_status)
        if payment_method:
            qs = qs.filter(payment_method=payment_method)
        if booking_id:
            qs = qs.filter(booking_id=booking_id)
        if order_id:
            qs = qs.filter(order_id=order_id)

        return api_response(data=PaymentSerializer(qs, many=True).data)

    def post(self, request):
        serializer = PaymentCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        payment = create_payment_request(
            actor=request.user,
            booking_id=serializer.validated_data.get("booking_id"),
            order_id=serializer.validated_data.get("order_id"),
            payment_method=serializer.validated_data["payment_method"],
        )
        data = PaymentSerializer(payment).data
        return api_response(
            data=data,
            message="Tao yeu cau thanh toan thanh cong.",
            status_code=status.HTTP_201_CREATED,
        )


class PaymentDetailView(APIView):
    permission_classes = [IsAuthenticatedUser]

    def get(self, request, payment_id):
        payment = (
            Payment.objects.select_related("booking__user", "order__user", "confirmed_by")
            .filter(payment_id=payment_id)
            .first()
        )
        if not payment:
            raise BusinessError("Khong tim thay giao dich thanh toan.", status_code=status.HTTP_404_NOT_FOUND)
        owner_id = payment.booking.user_id if payment.booking_id else payment.order.user_id
        if request.user.role_name not in ("Staff", "Admin") and owner_id != request.user.user_id:
            raise BusinessError("Ban khong co quyen xem giao dich thanh toan nay.", status_code=status.HTTP_403_FORBIDDEN)
        return api_response(data=PaymentSerializer(payment).data)


class PaymentConfirmView(APIView):
    permission_classes = [IsStaffOrAdmin]

    def post(self, request, payment_id):
        payment = (
            Payment.objects.select_related("booking", "order")
            .filter(payment_id=payment_id)
            .first()
        )
        if not payment:
            raise BusinessError("Khong tim thay giao dich thanh toan.", status_code=status.HTTP_404_NOT_FOUND)
        serializer = PaymentConfirmSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        updated = confirm_payment_manual(
            payment=payment,
            actor=request.user,
            new_status=serializer.validated_data["payment_status"],
            transaction_code=serializer.validated_data.get("transaction_code"),
        )
        return api_response(
            data=PaymentSerializer(updated).data,
            message="Xac nhan trang thai thanh toan thanh cong.",
        )
