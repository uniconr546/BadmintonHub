from datetime import date
from django.db.models import Q
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.views import APIView

from core.exceptions import BusinessError
from core.permissions import IsAdmin
from core.responses import api_response
from courts.models import Court, CourtPrice, CourtType, TimeSlot
from courts.serializers import (
    CourtPriceSerializer,
    CourtPriceWriteSerializer,
    CourtSerializer,
    CourtTypeSerializer,
    CourtWriteSerializer,
    TimeSlotSerializer,
)
from courts.services import (
    create_court,
    create_court_price,
    get_effective_price,
    update_court,
    update_court_price,
)


def _parse_iso_date(raw_value, default_today=False):
    if not raw_value:
        if default_today:
            return date.today()
        raise BusinessError("Thieu tham so ngay (dinh dang YYYY-MM-DD).")
    try:
        return date.fromisoformat(raw_value)
    except ValueError:
        raise BusinessError("Dinh dang ngay khong hop le. Vui long dung YYYY-MM-DD.")


class CourtTypeListCreateView(APIView):
    def get_permissions(self):
        if self.request.method == "GET":
            return [AllowAny()]
        return [IsAdmin()]

    def get(self, request):
        items = CourtType.objects.all()
        return api_response(data=CourtTypeSerializer(items, many=True).data)

    def post(self, request):
        serializer = CourtTypeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        item = serializer.save()
        return api_response(
            data=CourtTypeSerializer(item).data,
            message="Them loai san thanh cong.",
            status_code=status.HTTP_201_CREATED,
        )


class CourtTypeDetailView(APIView):
    def get_permissions(self):
        if self.request.method == "GET":
            return [AllowAny()]
        return [IsAdmin()]

    def _get_obj(self, court_type_id):
        obj = CourtType.objects.filter(court_type_id=court_type_id).first()
        if not obj:
            raise BusinessError("Khong tim thay loai san.", status_code=status.HTTP_404_NOT_FOUND)
        return obj

    def get(self, request, court_type_id):
        return api_response(data=CourtTypeSerializer(self._get_obj(court_type_id)).data)

    def put(self, request, court_type_id):
        obj = self._get_obj(court_type_id)
        serializer = CourtTypeSerializer(obj, data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return api_response(data=serializer.data, message="Cap nhat loai san thanh cong.")

    def patch(self, request, court_type_id):
        obj = self._get_obj(court_type_id)
        serializer = CourtTypeSerializer(obj, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return api_response(data=serializer.data, message="Cap nhat loai san thanh cong.")

    def delete(self, request, court_type_id):
        obj = self._get_obj(court_type_id)
        if Court.objects.filter(court_type_id=court_type_id).exists():
            raise BusinessError("Khong the xoa loai san dang co san su dung.")
        obj.delete()
        return api_response(message="Xoa loai san thanh cong.")


class CourtListCreateView(APIView):
    def get_permissions(self):
        if self.request.method == "GET":
            return [AllowAny()]
        return [IsAdmin()]

    def get(self, request):
        qs = Court.objects.select_related("court_type").all()
        court_type_id = request.query_params.get("court_type_id")
        status_param = request.query_params.get("status")
        search = request.query_params.get("search", "").strip()

        if court_type_id:
            qs = qs.filter(court_type_id=court_type_id)
        if status_param:
            qs = qs.filter(status=status_param)
        if search:
            qs = qs.filter(Q(court_name__icontains=search) | Q(description__icontains=search))

        return api_response(data=CourtSerializer(qs, many=True).data)

    def post(self, request):
        serializer = CourtWriteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        court = create_court(serializer.validated_data)
        return api_response(
            data=CourtSerializer(court).data,
            message="Them san cau long thanh cong.",
            status_code=status.HTTP_201_CREATED,
        )


class CourtDetailView(APIView):
    def get_permissions(self):
        if self.request.method == "GET":
            return [AllowAny()]
        return [IsAdmin()]

    def _get_obj(self, court_id):
        obj = Court.objects.select_related("court_type").filter(court_id=court_id).first()
        if not obj:
            raise BusinessError("Khong tim thay san cau long.", status_code=status.HTTP_404_NOT_FOUND)
        return obj

    def get(self, request, court_id):
        court = self._get_obj(court_id)
        target_date = _parse_iso_date(request.query_params.get("date"), default_today=True)
        slots = TimeSlot.objects.all()
        slot_prices = []
        for ts in slots:
            cp = get_effective_price(court.court_id, ts.time_slot_id, target_date)
            slot_prices.append(
                {
                    "time_slot_id": ts.time_slot_id,
                    "start_time": ts.start_time.strftime("%H:%M"),
                    "end_time": ts.end_time.strftime("%H:%M"),
                    "label": f"{ts.start_time.strftime('%H:%M')} - {ts.end_time.strftime('%H:%M')}",
                    "price": float(cp.price) if cp else None,
                }
            )
        data = CourtSerializer(court).data
        data["price_date"] = target_date.isoformat()
        data["time_slot_prices"] = slot_prices
        return api_response(data=data)

    def put(self, request, court_id):
        court = self._get_obj(court_id)
        serializer = CourtWriteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        updated = update_court(court, serializer.validated_data)
        return api_response(data=CourtSerializer(updated).data, message="Cap nhat san thanh cong.")

    def patch(self, request, court_id):
        court = self._get_obj(court_id)
        serializer = CourtWriteSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        updated = update_court(court, serializer.validated_data)
        return api_response(data=CourtSerializer(updated).data, message="Cap nhat san thanh cong.")

    def delete(self, request, court_id):
        court = self._get_obj(court_id)
        court.status = "Inactive"
        court.save(update_fields=["status"])
        return api_response(
            data=CourtSerializer(court).data,
            message="Da chuyen san sang trang thai Inactive (ngung hoat dong).",
        )


class TimeSlotListCreateView(APIView):
    def get_permissions(self):
        if self.request.method == "GET":
            return [AllowAny()]
        return [IsAdmin()]

    def get(self, request):
        slots = TimeSlot.objects.all()
        return api_response(data=TimeSlotSerializer(slots, many=True).data)

    def post(self, request):
        serializer = TimeSlotSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        slot = serializer.save()
        return api_response(
            data=TimeSlotSerializer(slot).data,
            message="Them khung gio thanh cong.",
            status_code=status.HTTP_201_CREATED,
        )


class TimeSlotDetailView(APIView):
    def get_permissions(self):
        if self.request.method == "GET":
            return [AllowAny()]
        return [IsAdmin()]

    def _get_obj(self, time_slot_id):
        obj = TimeSlot.objects.filter(time_slot_id=time_slot_id).first()
        if not obj:
            raise BusinessError("Khong tim thay khung gio.", status_code=status.HTTP_404_NOT_FOUND)
        return obj

    def get(self, request, time_slot_id):
        return api_response(data=TimeSlotSerializer(self._get_obj(time_slot_id)).data)

    def put(self, request, time_slot_id):
        obj = self._get_obj(time_slot_id)
        serializer = TimeSlotSerializer(obj, data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return api_response(data=serializer.data, message="Cap nhat khung gio thanh cong.")

    def delete(self, request, time_slot_id):
        obj = self._get_obj(time_slot_id)
        if CourtPrice.objects.filter(time_slot_id=time_slot_id).exists():
            raise BusinessError("Khong the xoa khung gio da duoc gan bang gia.")
        obj.delete()
        return api_response(message="Xoa khung gio thanh cong.")


class CourtPriceListCreateView(APIView):
    def get_permissions(self):
        if self.request.method == "GET":
            return [AllowAny()]
        return [IsAdmin()]

    def get(self, request):
        qs = CourtPrice.objects.select_related("court", "time_slot").all()
        court_id = request.query_params.get("court_id")
        time_slot_id = request.query_params.get("time_slot_id")
        active_date = request.query_params.get("date")

        if court_id:
            qs = qs.filter(court_id=court_id)
        if time_slot_id:
            qs = qs.filter(time_slot_id=time_slot_id)
        if active_date:
            d = _parse_iso_date(active_date)
            qs = qs.filter(effective_date__lte=d).filter(Q(end_date__isnull=True) | Q(end_date__gte=d))

        return api_response(data=CourtPriceSerializer(qs, many=True).data)

    def post(self, request):
        serializer = CourtPriceWriteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        cp = create_court_price(serializer.validated_data)
        return api_response(
            data=CourtPriceSerializer(cp).data,
            message="Thiet lap gia san thanh cong.",
            status_code=status.HTTP_201_CREATED,
        )


class CourtPriceDetailView(APIView):
    permission_classes = [IsAdmin]

    def _get_obj(self, price_id):
        obj = CourtPrice.objects.select_related("court", "time_slot").filter(price_id=price_id).first()
        if not obj:
            raise BusinessError("Khong tim thay ban ghi gia san.", status_code=status.HTTP_404_NOT_FOUND)
        return obj

    def get(self, request, price_id):
        return api_response(data=CourtPriceSerializer(self._get_obj(price_id)).data)

    def put(self, request, price_id):
        obj = self._get_obj(price_id)
        serializer = CourtPriceWriteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        updated = update_court_price(obj, serializer.validated_data)
        return api_response(data=CourtPriceSerializer(updated).data, message="Cap nhat gia san thanh cong.")

    def patch(self, request, price_id):
        obj = self._get_obj(price_id)
        serializer = CourtPriceWriteSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        updated = update_court_price(obj, serializer.validated_data)
        return api_response(data=CourtPriceSerializer(updated).data, message="Cap nhat gia san thanh cong.")

    def delete(self, request, price_id):
        obj = self._get_obj(price_id)
        obj.delete()
        return api_response(message="Xoa muc gia san thanh cong.")


class CourtPriceLookupView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        court_id = request.query_params.get("court_id")
        time_slot_id = request.query_params.get("time_slot_id")
        target_date = _parse_iso_date(request.query_params.get("date"), default_today=True)
        if not court_id or not time_slot_id:
            raise BusinessError("Can truyen du court_id va time_slot_id.")

        cp = get_effective_price(int(court_id), int(time_slot_id), target_date)
        if not cp:
            raise BusinessError(
                "Chua cau hinh gia cho san va khung gio nay vao ngay da chon.",
                status_code=status.HTTP_404_NOT_FOUND,
            )

        return api_response(
            data={
                "price_id": cp.price_id,
                "court_id": cp.court_id,
                "time_slot_id": cp.time_slot_id,
                "date": target_date.isoformat(),
                "price": float(cp.price),
            }
        )
