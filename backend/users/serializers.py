from rest_framework import serializers
from users.models import Role, User


class RoleSerializer(serializers.ModelSerializer):
    class Meta:
        model = Role
        fields = ["role_id", "role_name", "description"]


class UserSerializer(serializers.ModelSerializer):
    role_id = serializers.IntegerField(source="role.role_id", read_only=True)
    role_name = serializers.CharField(source="role.role_name", read_only=True)

    class Meta:
        model = User
        fields = [
            "user_id",
            "role_id",
            "role_name",
            "full_name",
            "email",
            "phone",
            "address",
            "status",
            "email_verified",
            "created_at",
        ]


class RegisterSerializer(serializers.Serializer):
    full_name = serializers.CharField(max_length=100)
    email = serializers.EmailField(max_length=100)
    password = serializers.CharField(min_length=6, max_length=128, write_only=True)
    phone = serializers.CharField(max_length=20, required=False, allow_blank=True, allow_null=True)
    address = serializers.CharField(max_length=255, required=False, allow_blank=True, allow_null=True)

    def validate_email(self, value):
        return value.strip().lower()

    def validate_full_name(self, value):
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError("Ho ten khong duoc de trong.")
        return cleaned


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField(max_length=100)
    password = serializers.CharField(max_length=128, write_only=True)

    def validate_email(self, value):
        return value.strip().lower()


class RefreshTokenSerializer(serializers.Serializer):
    refresh = serializers.CharField()


class ProfileUpdateSerializer(serializers.Serializer):
    full_name = serializers.CharField(max_length=100, required=False)
    phone = serializers.CharField(max_length=20, required=False, allow_blank=True, allow_null=True)
    address = serializers.CharField(max_length=255, required=False, allow_blank=True, allow_null=True)

    def validate_full_name(self, value):
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError("Ho ten khong duoc de trong.")
        return cleaned


class ChangePasswordSerializer(serializers.Serializer):
    current_password = serializers.CharField(max_length=128, write_only=True)
    new_password = serializers.CharField(min_length=6, max_length=128, write_only=True)


class AdminUserCreateSerializer(serializers.Serializer):
    role_id = serializers.IntegerField()
    full_name = serializers.CharField(max_length=100)
    email = serializers.EmailField(max_length=100)
    password = serializers.CharField(min_length=6, max_length=128, write_only=True)
    phone = serializers.CharField(max_length=20, required=False, allow_blank=True, allow_null=True)
    address = serializers.CharField(max_length=255, required=False, allow_blank=True, allow_null=True)
    status = serializers.BooleanField(required=False, default=True)

    def validate_email(self, value):
        return value.strip().lower()


class AdminUserUpdateSerializer(serializers.Serializer):
    role_id = serializers.IntegerField(required=False)
    full_name = serializers.CharField(max_length=100, required=False)
    phone = serializers.CharField(max_length=20, required=False, allow_blank=True, allow_null=True)
    address = serializers.CharField(max_length=255, required=False, allow_blank=True, allow_null=True)
    status = serializers.BooleanField(required=False)
    password = serializers.CharField(min_length=6, max_length=128, required=False, write_only=True)

class VerifyEmailOtpSerializer(serializers.Serializer):
    email = serializers.EmailField(max_length=100)
    otp_code = serializers.RegexField(regex=r"^\d{6}$", error_messages={"invalid": "Mã OTP phải gồm đúng 6 chữ số."})

    def validate_email(self, value):
        return value.strip().lower()


class ResendOtpSerializer(serializers.Serializer):
    email = serializers.EmailField(max_length=100)

    def validate_email(self, value):
        return value.strip().lower()


class ChangePasswordOtpConfirmSerializer(serializers.Serializer):
    current_password = serializers.CharField(max_length=128, write_only=True)
    new_password = serializers.CharField(min_length=6, max_length=128, write_only=True)
    otp_code = serializers.RegexField(regex=r"^\d{6}$", error_messages={"invalid": "Mã OTP phải gồm đúng 6 chữ số."})
