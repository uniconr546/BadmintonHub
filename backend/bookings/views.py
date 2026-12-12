from datetime import date
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.views import APIView

from bookings.models import Booking
from bookings.serializers import (
    BookingCreateSerializer,
    BookingSerializer,
    BookingStatusUpdateSerializer,
)
from bookings.services import (
    cancel_booking,
    create_booking,
    get_court_availability,
    update_booking_status,
)
from core.exceptions import BusinessError
from core.permissions import IsAuthenticatedUser, IsStaffOrAdmin
from core.responses import api_response


def _parse_date_param(raw_value):
    if not raw_value:
        return date.today()
    try:
        return date.fromisoformat(raw_value)
    except ValueError:
        raise BusinessError("Dinh dang ngay khong hop le (can YYYY-MM-DD).")


class CourtAvailabilityView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        booking_date = _parse_date_param(request.query_params.get("date"))
        court_id = request.query_params.get("court_id")
        court_type_id = request.query_params.get("court_type_id")
        time_slot_id = request.query_params.get("time_slot_id")

        data = get_court_availability(
            booking_date=booking_date,
            court_id=int(court_id) if court_id else None,
            court_type_id=int(court_type_id) if court_type_id else None,
            time_slot_id=int(time_slot_id) if time_slot_id else None,
        )
        return api_response(data=data)


class BookingListCreateView(APIView):
    permission_classes = [IsAuthenticatedUser]

    def get(self, request):
        qs = Booking.objects.select_related("user").prefetch_related(
            "details__court", "details__time_slot"
        )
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
        booking_date = request.query_params.get("date")

        if status_param:
            qs = qs.filter(status=status_param)
        if payment_status:
            qs = qs.filter(payment_status=payment_status)
        if booking_date:
            qs = qs.filter(booking_date=_parse_date_param(booking_date))

        return api_response(data=BookingSerializer(qs, many=True).data)

    def post(self, request):
        serializer = BookingCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        booking = create_booking(
            user=request.user,
            booking_date=serializer.validated_data["booking_date"],
            items=serializer.validated_data["items"],
        )
        return api_response(
            data=BookingSerializer(booking).data,
            message="Dat san thanh cong.",
            status_code=status.HTTP_201_CREATED,
        )


class BookingDetailView(APIView):
    permission_classes = [IsAuthenticatedUser]

    def get(self, request, booking_id):
        booking = (
            Booking.objects.select_related("user")
            .prefetch_related("details__court", "details__time_slot")
            .filter(booking_id=booking_id)
            .first()
        )
        if not booking:
            raise BusinessError("Khong tim thay phieu dat san.", status_code=status.HTTP_404_NOT_FOUND)
        if request.user.role_name not in ("Staff", "Admin") and booking.user_id != request.user.user_id:
            raise BusinessError("Ban khong co quyen xem phieu dat san nay.", status_code=status.HTTP_403_FORBIDDEN)
        return api_response(data=BookingSerializer(booking).data)


class BookingCancelView(APIView):
    permission_classes = [IsAuthenticatedUser]

    def post(self, request, booking_id):
        booking = Booking.objects.filter(booking_id=booking_id).first()
        if not booking:
            raise BusinessError("Khong tim thay phieu dat san.", status_code=status.HTTP_404_NOT_FOUND)
        updated = cancel_booking(booking, request.user)
        return api_response(
            data=BookingSerializer(updated).data,
            message="Huy dat san thanh cong. Khung gio da duoc giai phong.",
        )


class BookingStatusUpdateView(APIView):
    permission_classes = [IsStaffOrAdmin]

    def patch(self, request, booking_id):
        booking = Booking.objects.filter(booking_id=booking_id).first()
        if not booking:
            raise BusinessError("Khong tim thay phieu dat san.", status_code=status.HTTP_404_NOT_FOUND)
        serializer = BookingStatusUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        updated = update_booking_status(booking, serializer.validated_data["status"])
        return api_response(
            data=BookingSerializer(updated).data,
            message="Cap nhat trang thai dat san thanh cong.",
        )
