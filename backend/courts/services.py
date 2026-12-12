from datetime import date
from django.db.models import Q
from rest_framework import status
from core.exceptions import BusinessError
from courts.models import Court, CourtPrice, CourtType, TimeSlot


def validate_court_price_overlap(court_id, time_slot_id, effective_date, end_date=None, exclude_price_id=None):
    max_date = date(9999, 12, 31)
    new_end = end_date or max_date

    existing_prices = CourtPrice.objects.filter(court_id=court_id, time_slot_id=time_slot_id)
    if exclude_price_id is not None:
        existing_prices = existing_prices.exclude(price_id=exclude_price_id)

    for item in existing_prices:
        existing_end = item.end_date or max_date
        if effective_date <= existing_end and new_end >= item.effective_date:
            raise BusinessError(
                f"Khoang thoi gian ap dung gia bi chong lan voi muc gia hien co (PriceID={item.price_id}, tu {item.effective_date} den {item.end_date or 'khong thoi han'}). Vui long cap nhat EndDate cua gia cu truoc.",
                status_code=status.HTTP_409_CONFLICT,
            )


def get_effective_price(court_id, time_slot_id, target_date):
    return (
        CourtPrice.objects.filter(
            court_id=court_id,
            time_slot_id=time_slot_id,
            effective_date__lte=target_date,
        )
        .filter(Q(end_date__isnull=True) | Q(end_date__gte=target_date))
        .order_by("-effective_date", "-price_id")
        .first()
    )


def create_court(validated_data):
    court_type = CourtType.objects.filter(court_type_id=validated_data["court_type_id"]).first()
    if not court_type:
        raise BusinessError("Loai san (CourtTypeID) khong ton tai.")
    if Court.objects.filter(court_name__iexact=validated_data["court_name"].strip()).exists():
        raise BusinessError("Ten san da ton tai.", status_code=status.HTTP_409_CONFLICT)

    court = Court.objects.create(
        court_type=court_type,
        court_name=validated_data["court_name"].strip(),
        description=validated_data.get("description") or None,
        image_url=validated_data.get("image_url") or None,
        status=validated_data.get("status", "Available"),
    )
    return Court.objects.select_related("court_type").get(court_id=court.court_id)


def update_court(court, validated_data):
    if "court_type_id" in validated_data:
        court_type = CourtType.objects.filter(court_type_id=validated_data["court_type_id"]).first()
        if not court_type:
            raise BusinessError("Loai san (CourtTypeID) khong ton tai.")
        court.court_type = court_type
    if "court_name" in validated_data:
        new_name = validated_data["court_name"].strip()
        if Court.objects.filter(court_name__iexact=new_name).exclude(court_id=court.court_id).exists():
            raise BusinessError("Ten san da ton tai.", status_code=status.HTTP_409_CONFLICT)
        court.court_name = new_name
    if "description" in validated_data:
        court.description = validated_data["description"] or None
    if "image_url" in validated_data:
        court.image_url = validated_data["image_url"] or None
    if "status" in validated_data:
        court.status = validated_data["status"]

    court.save()
    return Court.objects.select_related("court_type").get(court_id=court.court_id)


def create_court_price(validated_data):
    court = Court.objects.filter(court_id=validated_data["court_id"]).first()
    if not court:
        raise BusinessError("San khong ton tai.")
    time_slot = TimeSlot.objects.filter(time_slot_id=validated_data["time_slot_id"]).first()
    if not time_slot:
        raise BusinessError("Khung gio khong ton tai.")

    validate_court_price_overlap(
        court.court_id,
        time_slot.time_slot_id,
        validated_data["effective_date"],
        validated_data.get("end_date"),
    )
    cp = CourtPrice.objects.create(
        court=court,
        time_slot=time_slot,
        price=validated_data["price"],
        effective_date=validated_data["effective_date"],
        end_date=validated_data.get("end_date"),
    )
    return CourtPrice.objects.select_related("court", "time_slot").get(price_id=cp.price_id)


def update_court_price(court_price, validated_data):
    court_id = validated_data.get("court_id", court_price.court_id)
    time_slot_id = validated_data.get("time_slot_id", court_price.time_slot_id)
    effective_date = validated_data.get("effective_date", court_price.effective_date)
    end_date = validated_data.get("end_date", court_price.end_date)

    if end_date is not None and end_date < effective_date:
        raise BusinessError("EndDate phai lon hon hoac bang EffectiveDate.")

    validate_court_price_overlap(
        court_id,
        time_slot_id,
        effective_date,
        end_date,
        exclude_price_id=court_price.price_id,
    )
    court_price.court_id = court_id
    court_price.time_slot_id = time_slot_id
    if "price" in validated_data:
        court_price.price = validated_data["price"]
    court_price.effective_date = effective_date
    court_price.end_date = end_date
    court_price.save()
    return CourtPrice.objects.select_related("court", "time_slot").get(price_id=court_price.price_id)
