from django.urls import path
from users.views import (
    AdminUserDetailView,
    AdminUserListCreateView,
    ChangePasswordView,
    LoginView,
    LogoutView,
    MeProfileView,
    RefreshTokenView,
    RegisterView,
    RequestChangePasswordOtpView,
    ResendEmailOtpView,
    RoleListView,
    VerifyEmailOtpView,
)

urlpatterns = [
    path("auth/register/", RegisterView.as_view(), name="auth-register"),
    path("auth/verify-email/", VerifyEmailOtpView.as_view(), name="auth-verify-email"),
    path("auth/resend-verification/", ResendEmailOtpView.as_view(), name="auth-resend-verification"),
    path("auth/login/", LoginView.as_view(), name="auth-login"),
    path("auth/refresh/", RefreshTokenView.as_view(), name="auth-refresh"),
    path("auth/logout/", LogoutView.as_view(), name="auth-logout"),
    path("auth/me/", MeProfileView.as_view(), name="auth-me"),
    path("auth/change-password/request-otp/", RequestChangePasswordOtpView.as_view(), name="auth-change-password-otp"),
    path("auth/change-password/confirm/", ChangePasswordView.as_view(), name="auth-change-password-confirm"),
    path("auth/change-password/", ChangePasswordView.as_view(), name="auth-change-password"),
    path("roles/", RoleListView.as_view(), name="role-list"),
    path("users/", AdminUserListCreateView.as_view(), name="admin-user-list"),
    path("users/<int:user_id>/", AdminUserDetailView.as_view(), name="admin-user-detail"),
]