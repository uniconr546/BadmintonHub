import logging
from django.db import DatabaseError, IntegrityError
from django.http import Http404
from rest_framework import status
from rest_framework.exceptions import (
    APIException,
    AuthenticationFailed,
    NotAuthenticated,
    NotFound,
    PermissionDenied,
    ValidationError,
)
from rest_framework.response import Response
from rest_framework.views import exception_handler

logger = logging.getLogger(__name__)


class BusinessError(APIException):
    status_code = status.HTTP_400_BAD_REQUEST
    default_detail = "Loi nghiep vu."
    default_code = "business_error"

    def __init__(self, detail=None, status_code=None, errors=None):
        if status_code is not None:
            self.status_code = status_code
        self.custom_errors = errors
        super().__init__(detail=detail or self.default_detail)


def _extract_first_error_message(detail):
    if isinstance(detail, dict):
        for key, value in detail.items():
            sub = _extract_first_error_message(value)
            if sub:
                return f"{key}: {sub}" if key != "non_field_errors" else sub
    elif isinstance(detail, list) and detail:
        return _extract_first_error_message(detail[0])
    elif detail:
        return str(detail)
    return "Du lieu khong hop le."


def custom_exception_handler(exc, context):
    if isinstance(exc, BusinessError):
        payload = {
            "success": False,
            "message": str(exc.detail),
        }
        if exc.custom_errors is not None:
            payload["errors"] = exc.custom_errors
        return Response(payload, status=exc.status_code)

    if isinstance(exc, (IntegrityError, DatabaseError)):
        raw_msg = str(exc)
        logger.warning("Database error caught: %s", raw_msg)
        if "RQ18" in raw_msg or "trùng lịch" in raw_msg.lower():
            return Response(
                {
                    "success": False,
                    "message": "Loi trung lich (RQ18): San da duoc dat trong khung gio nay. Vui long chon san hoac khung gio khac.",
                },
                status=status.HTTP_409_CONFLICT,
            )
        if "CK_Inventory_Quantity" in raw_msg:
            return Response(
                {
                    "success": False,
                    "message": "So luong ton kho khong duoc phep am.",
                },
                status=status.HTTP_400_BAD_REQUEST,
            )
        if "CK_Payments_Reference_XOR" in raw_msg:
            return Response(
                {
                    "success": False,
                    "message": "Giao dich thanh toan chi duoc lien ket voi 1 phieu dat san HOAC 1 don hang.",
                },
                status=status.HTTP_400_BAD_REQUEST,
            )
        if "UNIQUE" in raw_msg.upper() or "DUPLICATE KEY" in raw_msg.upper():
            return Response(
                {
                    "success": False,
                    "message": "Du lieu bi trung lap voi ban ghi da ton tai trong he thong.",
                },
                status=status.HTTP_409_CONFLICT,
            )
        return Response(
            {
                "success": False,
                "message": "Loi thao tac co so du lieu.",
                "errors": raw_msg,
            },
            status=status.HTTP_400_BAD_REQUEST,
        )

    response = exception_handler(exc, context)
    if response is None:
        logger.exception("Unhandled exception: %s", exc)
        return Response(
            {
                "success": False,
                "message": "Loi he thong noi bo. Vui long thu lai sau.",
            },
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )

    if isinstance(exc, ValidationError):
        message = _extract_first_error_message(response.data)
        return Response(
            {
                "success": False,
                "message": message,
                "errors": response.data,
            },
            status=response.status_code,
        )

    if isinstance(exc, (NotAuthenticated, AuthenticationFailed)):
        return Response(
            {
                "success": False,
                "message": str(exc.detail) if getattr(exc, "detail", None) else "Vui long dang nhap de tiep tuc.",
            },
            status=status.HTTP_401_UNAUTHORIZED,
        )

    if isinstance(exc, PermissionDenied):
        return Response(
            {
                "success": False,
                "message": str(exc.detail) if getattr(exc, "detail", None) else "Ban khong co quyen thuc hien thao tac nay.",
            },
            status=status.HTTP_403_FORBIDDEN,
        )

    if isinstance(exc, (Http404, NotFound)):
        return Response(
            {
                "success": False,
                "message": "Khong tim thay du lieu yeu cau.",
            },
            status=status.HTTP_404_NOT_FOUND,
        )

    return Response(
        {
            "success": False,
            "message": _extract_first_error_message(response.data),
            "errors": response.data,
        },
        status=response.status_code,
    )
