from django.db import connection
from django.urls import include, path
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from core.responses import api_response


@api_view(["GET"])
@permission_classes([AllowAny])
def health_check(request):
    with connection.cursor() as cursor:
        cursor.execute(
            "SELECT DB_NAME(), (SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_TYPE = 'BASE TABLE')"
        )
        db_name, table_count = cursor.fetchone()
    return api_response(
        data={"database": db_name, "table_count": table_count},
        message="Badminton Hub Backend API is running",
    )


urlpatterns = [
    path("api/v1/health/", health_check, name="health-check"),
    path("api/v1/", include("users.urls")),
    path("api/v1/", include("courts.urls")),
    path("api/v1/", include("bookings.urls")),
    path("api/v1/", include("products.urls")),
    path("api/v1/", include("orders.urls")),
    path("api/v1/", include("payments.urls")),
    path("api/v1/", include("dashboard.urls")),
]
