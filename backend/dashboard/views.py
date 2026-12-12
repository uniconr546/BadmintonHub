from rest_framework.views import APIView

from core.permissions import IsAdmin
from core.responses import api_response
from dashboard.services import get_dashboard_summary


class DashboardSummaryView(APIView):
    permission_classes = [IsAdmin]

    def get(self, request):
        period = request.query_params.get("period")
        from_date = request.query_params.get("from_date")
        to_date = request.query_params.get("to_date")
        data = get_dashboard_summary(period=period, from_date_str=from_date, to_date_str=to_date)
        return api_response(data=data)
