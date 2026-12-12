import hashlib
import hmac
import secrets
from datetime import datetime, timedelta
from django.conf import settings
from django.contrib.auth.hashers import check_password, make_password
from django.db import connection, transaction
from rest_framework import status
from core.exceptions import BusinessError
from users.email_service import send_otp_email
from users.models import EmailOTP, Role, User


def _ensure_user_cart(user_id):
    with connection.cursor() as cursor:
        cursor.execute(
            """
            IF NOT EXISTS (SELECT 1 FROM Carts WHERE UserID = %s)
            BEGIN
                INSERT INTO Carts (UserID) VALUES (%s);
            END
            """,
            [user_id, user_id],
        )


def _hash_otp(user_id, purpose, otp_code):
    raw = f"{user_id}:{purpose}:{otp_code}:{settings.SECRET_KEY}".encode("utf-8")
    return hashlib.sha256(raw).hexdigest()


def create_and_send_otp(user, purpose):
    cooldown = getattr(settings, "OTP_RESEND_COOLDOWN_SECONDS", 60)
    expire_minutes = getattr(settings, "OTP_EXPIRE_MINUTES", 10)
    now = datetime.now()

    latest = EmailOTP.objects.filter(user=user, purpose=purpose).order_by("-created_at").first()
    if latest and latest.used_at is None and (now - latest.created_at).total_seconds() < cooldown:
        wait_sec = int(cooldown - (now - latest.created_at).total_seconds()) + 1
        raise BusinessError(
            f"Vui lòng đợi {wait_sec} giây trước khi yêu cầu gửi lại mã OTP.",
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
        )

    EmailOTP.objects.filter(user=user, purpose=purpose, used_at__isnull=True).update(used_at=now)

    otp_code = f"{secrets.randbelow(1000000):06d}"
    EmailOTP.objects.create(
        user=user,
        purpose=purpose,
        otp_hash=_hash_otp(user.user_id, purpose, otp_code),
        expires_at=now + timedelta(minutes=expire_minutes),
        used_at=None,
        attempt_count=0,
    )
    try:
        send_otp_email(user, otp_code, purpose)
    except Exception as exc:
        raise BusinessError(
            f"Không thể gửi email xác thực OTP ({str(exc)}). Vui lòng kiểm tra cấu hình Gmail SMTP.",
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )


def _verify_otp_record(user, purpose, otp_code):
    now = datetime.now()
    otp_record = (
        EmailOTP.objects.filter(user=user, purpose=purpose, used_at__isnull=True)
        .order_by("-created_at")
        .first()
    )
    if not otp_record:
        raise BusinessError("Không tìm thấy mã OTP hợp lệ. Vui lòng yêu cầu gửi lại mã mới.")

    if otp_record.expires_at < now:
        otp_record.used_at = now
        otp_record.save(update_fields=["used_at"])
        raise BusinessError("Mã OTP đã hết hạn. Vui lòng yêu cầu gửi lại mã mới.")

    if otp_record.attempt_count >= 5:
        otp_record.used_at = now
        otp_record.save(update_fields=["used_at"])
        raise BusinessError("Bạn đã nhập sai OTP quá 5 lần. Vui lòng yêu cầu gửi lại mã mới.")

    expected_hash = _hash_otp(user.user_id, purpose, otp_code.strip())
    if not hmac.compare_digest(otp_record.otp_hash, expected_hash):
        otp_record.attempt_count += 1
        otp_record.save(update_fields=["attempt_count"])
        remaining = max(0, 5 - otp_record.attempt_count)
        raise BusinessError(f"Mã OTP không chính xác. Bạn còn {remaining} lần thử.")

    otp_record.used_at = now
    otp_record.save(update_fields=["used_at"])


@transaction.atomic
def register_customer(validated_data):
    email = validated_data["email"]
    if User.objects.filter(email__iexact=email).exists():
        raise BusinessError("Email da duoc dang ky trong he thong.", status_code=status.HTTP_409_CONFLICT)

    customer_role = Role.objects.filter(role_name="Customer").first()
    if not customer_role:
        raise BusinessError(
            "Khong tim thay vai tro Customer trong co so du lieu.",
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )

    user = User.objects.create(
        role=customer_role,
        full_name=validated_data["full_name"],
        email=email,
        password_hash=make_password(validated_data["password"]),
        phone=validated_data.get("phone") or None,
        address=validated_data.get("address") or None,
        status=True,
        email_verified=False,
    )
    _ensure_user_cart(user.user_id)
    create_and_send_otp(user, "REGISTER")
    return User.objects.select_related("role").get(user_id=user.user_id)


@transaction.atomic
def verify_register_otp(email, otp_code):
    user = User.objects.select_related("role").filter(email__iexact=email.strip().lower()).first()
    if not user:
        raise BusinessError("Thông tin xác thực không hợp lệ.", status_code=status.HTTP_400_BAD_REQUEST)
    if user.email_verified:
        raise BusinessError("Email này đã được xác thực trước đó. Bạn có thể đăng nhập ngay.")

    _verify_otp_record(user, "REGISTER", otp_code)
    user.email_verified = True
    user.save(update_fields=["email_verified"])
    return user


def resend_register_otp(email):
    user = User.objects.select_related("role").filter(email__iexact=email.strip().lower()).first()
    if not user:
        return
    if user.email_verified:
        raise BusinessError("Email này đã được xác thực trước đó. Bạn có thể đăng nhập ngay.")
    create_and_send_otp(user, "REGISTER")


def _safe_check_password(raw_password, encoded):
    try:
        return check_password(raw_password, encoded)
    except ValueError:
        return False


def authenticate_user(email, password):
    user = User.objects.select_related("role").filter(email__iexact=email).first()
    if not user or not _safe_check_password(password, user.password_hash):
        raise BusinessError("Email hoac mat khau khong chinh xac.", status_code=status.HTTP_401_UNAUTHORIZED)
    if not user.status:
        raise BusinessError(
            "Tai khoan cua ban da bi khoa. Vui long lien he quan tri vien.",
            status_code=status.HTTP_403_FORBIDDEN,
        )
    if not user.email_verified:
        raise BusinessError(
            "Email của bạn chưa được xác thực. Vui lòng nhập mã OTP đã gửi đến email để kích hoạt tài khoản.",
            status_code=status.HTTP_403_FORBIDDEN,
            errors={"code": "EMAIL_NOT_VERIFIED", "email": user.email},
        )
    return user


def request_change_password_otp(user, current_password, new_password):
    if not _safe_check_password(current_password, user.password_hash):
        raise BusinessError("Mat khau hien tai khong dung.", status_code=status.HTTP_400_BAD_REQUEST)
    if current_password == new_password:
        raise BusinessError("Mat khau moi khong duoc trung voi mat khau hien tai.", status_code=status.HTTP_400_BAD_REQUEST)
    create_and_send_otp(user, "CHANGE_PASSWORD")


@transaction.atomic
def confirm_change_password_otp(user, current_password, new_password, otp_code):
    if not _safe_check_password(current_password, user.password_hash):
        raise BusinessError("Mat khau hien tai khong dung.", status_code=status.HTTP_400_BAD_REQUEST)
    _verify_otp_record(user, "CHANGE_PASSWORD", otp_code)
    user.password_hash = make_password(new_password)
    user.save(update_fields=["password_hash"])
    return user


@transaction.atomic
def admin_create_user(validated_data):
    email = validated_data["email"]
    if User.objects.filter(email__iexact=email).exists():
        raise BusinessError("Email da ton tai trong he thong.", status_code=status.HTTP_409_CONFLICT)

    role = Role.objects.filter(role_id=validated_data["role_id"]).first()
    if not role:
        raise BusinessError("Vai tro (RoleID) khong ton tai.", status_code=status.HTTP_400_BAD_REQUEST)

    user = User.objects.create(
        role=role,
        full_name=validated_data["full_name"].strip(),
        email=email,
        password_hash=make_password(validated_data["password"]),
        phone=validated_data.get("phone") or None,
        address=validated_data.get("address") or None,
        status=validated_data.get("status", True),
        email_verified=True,
    )
    _ensure_user_cart(user.user_id)
    return User.objects.select_related("role").get(user_id=user.user_id)


@transaction.atomic
def admin_update_user(target_user, validated_data, actor_user):
    if "role_id" in validated_data:
        role = Role.objects.filter(role_id=validated_data["role_id"]).first()
        if not role:
            raise BusinessError("Vai tro (RoleID) khong ton tai.", status_code=status.HTTP_400_BAD_REQUEST)
        if target_user.user_id == actor_user.user_id and role.role_name != "Admin":
            raise BusinessError("Khong the tu ha quyen Admin cua chinh ban.", status_code=status.HTTP_400_BAD_REQUEST)
        target_user.role = role

    if "status" in validated_data:
        if target_user.user_id == actor_user.user_id and not validated_data["status"]:
            raise BusinessError("Khong the tu khoa tai khoan cua chinh ban.", status_code=status.HTTP_400_BAD_REQUEST)
        target_user.status = validated_data["status"]

    if "full_name" in validated_data:
        target_user.full_name = validated_data["full_name"].strip()
    if "phone" in validated_data:
        target_user.phone = validated_data["phone"] or None
    if "address" in validated_data:
        target_user.address = validated_data["address"] or None
    if "password" in validated_data:
        target_user.password_hash = make_password(validated_data["password"])

    target_user.save()
    return User.objects.select_related("role").get(user_id=target_user.user_id)

@transaction.atomic
def admin_delete_user(target_user, actor_user):
    if target_user.user_id == actor_user.user_id:
        raise BusinessError("Không thể tự xóa tài khoản của chính bạn.", status_code=status.HTTP_400_BAD_REQUEST)

    from bookings.models import Booking
    from orders.models import Order
    from payments.models import Payment
    from products.models import InventoryTransaction

    if Booking.objects.filter(user_id=target_user.user_id).exists() or Order.objects.filter(user_id=target_user.user_id).exists():
        raise BusinessError(
            "Không thể xóa vĩnh viễn tài khoản đã có lịch sử đặt sân hoặc đơn hàng. Vui lòng sử dụng chức năng Khóa tài khoản.",
            status_code=status.HTTP_409_CONFLICT,
        )

    InventoryTransaction.objects.filter(user_id=target_user.user_id).update(user=None)
    Payment.objects.filter(confirmed_by_id=target_user.user_id).update(confirmed_by=None)
    target_user.delete()
