import logging
from django.db.models import Q
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken

from core.authentication import generate_tokens_for_user, refresh_access_token
from core.exceptions import BusinessError
from core.permissions import IsAdmin, IsAuthenticatedUser
from core.responses import api_response
from users.models import Role, User
from users.serializers import (
    AdminUserCreateSerializer,
    AdminUserUpdateSerializer,
    ChangePasswordOtpConfirmSerializer,
    ChangePasswordSerializer,
    ResendOtpSerializer,
    VerifyEmailOtpSerializer,
    LoginSerializer,
    ProfileUpdateSerializer,
    RefreshTokenSerializer,
    RegisterSerializer,
    RoleSerializer,
    UserSerializer,
)
from users.services import (
    admin_create_user,
    admin_delete_user,
    admin_update_user,
    authenticate_user,
    confirm_change_password_otp,
    request_change_password_otp,
    resend_register_otp,
    verify_register_otp,
    register_customer,
)

logger = logging.getLogger(__name__)


class RegisterView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = register_customer(serializer.validated_data)
        return api_response(
            data={
                "user": UserSerializer(user).data,
                "requires_email_verification": True,
            },
            message="Đăng ký thành công. Vui lòng kiểm tra email để lấy mã OTP xác thực tài khoản.",
            status_code=status.HTTP_201_CREATED,
        )


class VerifyEmailOtpView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = VerifyEmailOtpSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = verify_register_otp(
            serializer.validated_data["email"],
            serializer.validated_data["otp_code"],
        )
        return api_response(
            data={"user": UserSerializer(user).data},
            message="Xác thực email thành công. Bạn có thể đăng nhập ngay bây giờ.",
        )


class ResendEmailOtpView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = ResendOtpSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        resend_register_otp(serializer.validated_data["email"])
        return api_response(
            message="Nếu email đã đăng ký và chưa xác thực, mã OTP mới đã được gửi đến hộp thư của bạn."
        )


class LoginView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = authenticate_user(
            serializer.validated_data["email"],
            serializer.validated_data["password"],
        )
        tokens = generate_tokens_for_user(user)
        logger.info("User %s (%s) logged in", user.email, user.role_name)
        return api_response(
            data={
                "user": UserSerializer(user).data,
                "tokens": tokens,
            },
            message="Dang nhap thanh cong.",
        )


class RefreshTokenView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = RefreshTokenSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        tokens = refresh_access_token(serializer.validated_data["refresh"])
        return api_response(data=tokens, message="Lam moi token thanh cong.")


class LogoutView(APIView):
    permission_classes = [IsAuthenticatedUser]

    def post(self, request):
        raw_refresh = request.data.get("refresh")
        if raw_refresh:
            try:
                RefreshToken(raw_refresh)
            except TokenError:
                pass
        logger.info("User %s logged out", request.user.email)
        return api_response(message="Dang xuat thanh cong.")


class MeProfileView(APIView):
    permission_classes = [IsAuthenticatedUser]

    def get(self, request):
        return api_response(data=UserSerializer(request.user).data)

    def put(self, request):
        return self._update_profile(request)

    def patch(self, request):
        return self._update_profile(request)

    def _update_profile(self, request):
        serializer = ProfileUpdateSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        user = request.user
        data = serializer.validated_data
        if "full_name" in data:
            user.full_name = data["full_name"]
        if "phone" in data:
            user.phone = data["phone"] or None
        if "address" in data:
            user.address = data["address"] or None
        user.save()
        return api_response(
            data=UserSerializer(user).data,
            message="Cap nhat thong tin ca nhan thanh cong.",
        )


class RequestChangePasswordOtpView(APIView):
    permission_classes = [IsAuthenticatedUser]

    def post(self, request):
        serializer = ChangePasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        request_change_password_otp(
            request.user,
            serializer.validated_data["current_password"],
            serializer.validated_data["new_password"],
        )
        return api_response(
            message="Mã OTP xác nhận đổi mật khẩu đã được gửi tới email của bạn."
        )


class ChangePasswordView(APIView):
    permission_classes = [IsAuthenticatedUser]

    def post(self, request):
        serializer = ChangePasswordOtpConfirmSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        confirm_change_password_otp(
            request.user,
            serializer.validated_data["current_password"],
            serializer.validated_data["new_password"],
            serializer.validated_data["otp_code"],
        )
        return api_response(message="Đổi mật khẩu thành công.")


class RoleListView(APIView):
    permission_classes = [IsAdmin]

    def get(self, request):
        roles = Role.objects.all()
        return api_response(data=RoleSerializer(roles, many=True).data)


class AdminUserListCreateView(APIView):
    permission_classes = [IsAdmin]

    def get(self, request):
        qs = User.objects.select_related("role").all()
        search = request.query_params.get("search", "").strip()
        role_id = request.query_params.get("role_id")
        role_name = request.query_params.get("role_name")
        status_param = request.query_params.get("status")

        if search:
            qs = qs.filter(
                Q(full_name__icontains=search)
                | Q(email__icontains=search)
                | Q(phone__icontains=search)
            )
        if role_id:
            qs = qs.filter(role_id=role_id)
        if role_name:
            qs = qs.filter(role__role_name__iexact=role_name)
        if status_param is not None and status_param != "":
            qs = qs.filter(status=status_param.lower() in ("true", "1"))

        return api_response(data=UserSerializer(qs, many=True).data)

    def post(self, request):
        serializer = AdminUserCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = admin_create_user(serializer.validated_data)
        return api_response(
            data=UserSerializer(user).data,
            message="Tao tai khoan thanh cong.",
            status_code=status.HTTP_201_CREATED,
        )


class AdminUserDetailView(APIView):
    permission_classes = [IsAdmin]

    def _get_user(self, user_id):
        user = User.objects.select_related("role").filter(user_id=user_id).first()
        if not user:
            raise BusinessError("Khong tim thay nguoi dung.", status_code=status.HTTP_404_NOT_FOUND)
        return user

    def get(self, request, user_id):
        user = self._get_user(user_id)
        return api_response(data=UserSerializer(user).data)

    def put(self, request, user_id):
        return self._update(request, user_id)

    def patch(self, request, user_id):
        return self._update(request, user_id)

    def _update(self, request, user_id):
        target = self._get_user(user_id)
        serializer = AdminUserUpdateSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        updated = admin_update_user(target, serializer.validated_data, request.user)
        return api_response(
            data=UserSerializer(updated).data,
            message="Cap nhat tai khoan thanh cong.",
        )

    def delete(self, request, user_id):
        target = self._get_user(user_id)
        email = target.email
        admin_delete_user(target, request.user)
        return api_response(
            data={"deleted_user_id": user_id, "email": email},
            message=f"Đã xóa vĩnh viễn tài khoản {email}.",
        )
