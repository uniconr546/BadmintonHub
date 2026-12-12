from rest_framework import status
from rest_framework.response import Response


def api_response(data=None, message="Thanh cong", status_code=status.HTTP_200_OK, meta=None):
    payload = {
        "success": True,
        "message": message,
        "data": data,
    }
    if meta is not None:
        payload["meta"] = meta
    return Response(payload, status=status_code)


def api_error(message="Co loi xay ra", errors=None, status_code=status.HTTP_400_BAD_REQUEST):
    payload = {
        "success": False,
        "message": message,
    }
    if errors is not None:
        payload["errors"] = errors
    return Response(payload, status=status_code)
