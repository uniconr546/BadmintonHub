from rest_framework.permissions import BasePermission


class IsAuthenticatedUser(BasePermission):
    message = "Vui long dang nhap de thuc hien chuc nang nay."

    def has_permission(self, request, view):
        return bool(request.user and getattr(request.user, "is_authenticated", False))


class IsAdmin(BasePermission):
    message = "Chi Quan tri vien (Admin) moi co quyen thuc hien thao tac nay."

    def has_permission(self, request, view):
        return bool(
            request.user
            and getattr(request.user, "is_authenticated", False)
            and getattr(request.user, "role_name", "") == "Admin"
        )


class IsStaffOrAdmin(BasePermission):
    message = "Chi Nhan vien (Staff) hoac Quan tri vien (Admin) moi co quyen thuc hien thao tac nay."

    def has_permission(self, request, view):
        return bool(
            request.user
            and getattr(request.user, "is_authenticated", False)
            and getattr(request.user, "role_name", "") in ("Staff", "Admin")
        )


class IsCustomer(BasePermission):
    message = "Chuc nang nay danh cho Khach hang."

    def has_permission(self, request, view):
        return bool(
            request.user
            and getattr(request.user, "is_authenticated", False)
            and getattr(request.user, "role_name", "") == "Customer"
        )
