from rest_framework import serializers
from bookings.models import Booking, BookingDetail


class BookingDetailSerializer(serializers.ModelSerializer):
    court_id = serializers.IntegerField(source="court.court_id", read_only=True)
    court_name = serializers.CharField(source="court.court_name", read_only=True)
    time_slot_id = serializers.IntegerField(source="time_slot.time_slot_id", read_only=True)
    start_time = serializers.TimeField(source="time_slot.start_time", format="%H:%M", read_only=True)
    end_time = serializers.TimeField(source="time_slot.end_time", format="%H:%M", read_only=True)

    class Meta:
        model = BookingDetail
        fields = [
            "booking_detail_id",
            "court_id",
            "court_name",
            "time_slot_id",
            "start_time",
            "end_time",
            "price",
        ]


class BookingSerializer(serializers.ModelSerializer):
    user_id = serializers.IntegerField(source="user.user_id", read_only=True)
    user_name = serializers.CharField(source="user.full_name", read_only=True)
    user_email = serializers.EmailField(source="user.email", read_only=True)
    user_phone = serializers.CharField(source="user.phone", read_only=True)
    details = BookingDetailSerializer(many=True, read_only=True)

    class Meta:
        model = Booking
        fields = [
            "booking_id",
            "user_id",
            "user_name",
            "user_email",
            "user_phone",
            "booking_date",
            "total_amount",
            "status",
            "payment_status",
            "created_at",
            "details",
        ]


class BookingItemInputSerializer(serializers.Serializer):
    court_id = serializers.IntegerField()
    time_slot_id = serializers.IntegerField()


class BookingCreateSerializer(serializers.Serializer):
    booking_date = serializers.DateField()
    items = BookingItemInputSerializer(many=True, allow_empty=False)


class BookingStatusUpdateSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=["Pending", "Confirmed", "Completed", "Cancelled"])
