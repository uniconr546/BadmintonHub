from rest_framework.authentication import BaseAuthentication
from rest_framework.exceptions import AuthenticationFailed
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import AccessToken, RefreshToken


def generate_tokens_for_user(user):
    refresh = RefreshToken()
    refresh["user_id"] = user.user_id
    refresh["email"] = user.email
    refresh["role"] = user.role_name

    access = refresh.access_token
    access["user_id"] = user.user_id
    access["email"] = user.email
    access["role"] = user.role_name

    return {
        "access": str(access),
        "refresh": str(refresh),
    }


def refresh_access_token(raw_refresh_token):
    from users.models import User

    try:
        refresh = RefreshToken(raw_refresh_token)
    except TokenError:
        raise AuthenticationFailed("Refresh token khong hop le hoac da het han.")

    user_id = refresh.get("user_id")
    if not user_id:
        raise AuthenticationFailed("Token thieu thong tin nguoi dung.")

    user = User.objects.select_related("role").filter(user_id=user_id).first()
    if not user:
        raise AuthenticationFailed("Tai khoan khong ton tai.")
    if not user.status:
        raise AuthenticationFailed("Tai khoan da bi khoa.")

    access = refresh.access_token
    access["user_id"] = user.user_id
    access["email"] = user.email
    access["role"] = user.role_name

    return {
        "access": str(access),
        "refresh": str(refresh),
    }


class CustomJWTAuthentication(BaseAuthentication):
    keyword = "Bearer"

    def authenticate(self, request):
        auth_header = request.headers.get("Authorization")
        if not auth_header:
            return None

        parts = auth_header.strip().split()
        if len(parts) != 2 or parts[0] != self.keyword:
            raise AuthenticationFailed("Header Authorization phai co dinh dang: Bearer <token>.")

        raw_token = parts[1]
        try:
            validated_token = AccessToken(raw_token)
        except TokenError:
            raise AuthenticationFailed("Access token khong hop le hoac da het han.")

        user_id = validated_token.get("user_id")
        if not user_id:
            raise AuthenticationFailed("Token khong chua thong tin nguoi dung hop le.")

        from users.models import User

        user = User.objects.select_related("role").filter(user_id=user_id).first()
        if not user:
            raise AuthenticationFailed("Nguoi dung khong ton tai trong he thong.")
        if not user.status:
            raise AuthenticationFailed("Tai khoan da bi khoa.")

        return (user, validated_token)

    def authenticate_header(self, request):
        return self.keyword
