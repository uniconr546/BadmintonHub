from datetime import date
from django.db.models import Min, Q
from rest_framework import serializers
from courts.models import Court, CourtPrice, CourtType, TimeSlot


class CourtTypeSerializer(serializers.ModelSerializer):
    class Meta:
        model = CourtType
        fields = ["court_type_id", "type_name", "description"]


class CourtSerializer(serializers.ModelSerializer):
    court_type_id = serializers.IntegerField(source="court_type.court_type_id", read_only=True)
    court_type_name = serializers.CharField(source="court_type.type_name", read_only=True)
    base_price = serializers.SerializerMethodField()

    class Meta:
        model = Court
        fields = [
            "court_id",
            "court_type_id",
            "court_type_name",
            "court_name",
            "description",
            "image_url",
            "status",
            "base_price",
            "created_at",
        ]

    def get_base_price(self, obj):
        today = date.today()
        agg = CourtPrice.objects.filter(
            court_id=obj.court_id,
            effective_date__lte=today,
        ).filter(
            Q(end_date__isnull=True) | Q(end_date__gte=today)
        ).aggregate(min_price=Min("price"))
        val = agg.get("min_price")
        if val is None:
            fallback = CourtPrice.objects.filter(court_id=obj.court_id).aggregate(min_price=Min("price"))
            val = fallback.get("min_price")
        return float(val) if val is not None else None


class CourtWriteSerializer(serializers.Serializer):
    court_type_id = serializers.IntegerField()
    court_name = serializers.CharField(max_length=100)
    description = serializers.CharField(max_length=255, required=False, allow_blank=True, allow_null=True)
    image_url = serializers.CharField(max_length=500, required=False, allow_blank=True, allow_null=True)
    status = serializers.ChoiceField(choices=["Available", "Maintenance", "Inactive"], default="Available")


class TimeSlotSerializer(serializers.ModelSerializer):
    label = serializers.SerializerMethodField()

    class Meta:
        model = TimeSlot
        fields = ["time_slot_id", "start_time", "end_time", "label"]

    def get_label(self, obj):
        return f"{obj.start_time.strftime('%H:%M')} - {obj.end_time.strftime('%H:%M')}"

    def validate(self, attrs):
        start_time = attrs.get("start_time", getattr(self.instance, "start_time", None))
        end_time = attrs.get("end_time", getattr(self.instance, "end_time", None))
        if start_time and end_time and start_time >= end_time:
            raise serializers.ValidationError("Gio bat dau phai nho hon gio ket thuc.")
        return attrs


class CourtPriceSerializer(serializers.ModelSerializer):
    court_id = serializers.IntegerField(source="court.court_id", read_only=True)
    court_name = serializers.CharField(source="court.court_name", read_only=True)
    time_slot_id = serializers.IntegerField(source="time_slot.time_slot_id", read_only=True)
    start_time = serializers.TimeField(source="time_slot.start_time", read_only=True)
    end_time = serializers.TimeField(source="time_slot.end_time", read_only=True)

    class Meta:
        model = CourtPrice
        fields = [
            "price_id",
            "court_id",
            "court_name",
            "time_slot_id",
            "start_time",
            "end_time",
            "price",
            "effective_date",
            "end_date",
        ]


class CourtPriceWriteSerializer(serializers.Serializer):
    court_id = serializers.IntegerField()
    time_slot_id = serializers.IntegerField()
    price = serializers.DecimalField(max_digits=18, decimal_places=2, min_value=0)
    effective_date = serializers.DateField()
    end_date = serializers.DateField(required=False, allow_null=True)

    def validate(self, attrs):
        effective_date = attrs.get("effective_date")
        end_date = attrs.get("end_date")
        if effective_date and end_date and end_date < effective_date:
            raise serializers.ValidationError("EndDate phai lon hon hoac bang EffectiveDate.")
        return attrs
