from rest_framework import serializers
from payments.models import Payment
from payments.services import build_bank_transfer_info


class PaymentSerializer(serializers.ModelSerializer):
    booking_id = serializers.IntegerField(source="booking.booking_id", read_only=True, allow_null=True)
    order_id = serializers.IntegerField(source="order.order_id", read_only=True, allow_null=True)
    confirmed_by_id = serializers.IntegerField(source="confirmed_by.user_id", read_only=True, allow_null=True)
    confirmed_by_name = serializers.SerializerMethodField()
    target_type = serializers.SerializerMethodField()
    customer_name = serializers.SerializerMethodField()
    bank_transfer_info = serializers.SerializerMethodField()

    class Meta:
        model = Payment
        fields = [
            "payment_id",
            "target_type",
            "booking_id",
            "order_id",
            "customer_name",
            "confirmed_by_id",
            "confirmed_by_name",
            "amount",
            "payment_method",
            "payment_status",
            "transaction_code",
            "payment_date",
            "created_at",
            "bank_transfer_info",
        ]

    def get_confirmed_by_name(self, obj):
        return obj.confirmed_by.full_name if obj.confirmed_by_id else None

    def get_target_type(self, obj):
        if obj.booking_id is not None:
            return "Booking"
        if obj.order_id is not None:
            return "Order"
        return None

    def get_bank_transfer_info(self, obj):
        return build_bank_transfer_info(obj)

    def get_customer_name(self, obj):
        if obj.booking_id is not None and obj.booking:
            return obj.booking.user.full_name
        if obj.order_id is not None and obj.order:
            return obj.order.user.full_name
        return None


class PaymentCreateSerializer(serializers.Serializer):
    booking_id = serializers.IntegerField(required=False, allow_null=True)
    order_id = serializers.IntegerField(required=False, allow_null=True)
    payment_method = serializers.ChoiceField(choices=["Cash", "BankTransfer", "EWallet", "Online"])

    def validate(self, attrs):
        booking_id = attrs.get("booking_id")
        order_id = attrs.get("order_id")
        if (booking_id is None and order_id is None) or (booking_id is not None and order_id is not None):
            raise serializers.ValidationError(
                "Rang buoc XOR: Phai truyen dung 1 trong 2 truong booking_id HOAC order_id."
            )
        return attrs


class PaymentConfirmSerializer(serializers.Serializer):
    payment_status = serializers.ChoiceField(choices=["Paid", "Failed", "Refunded"], default="Paid")
    transaction_code = serializers.CharField(max_length=100, required=False, allow_blank=True, allow_null=True)
