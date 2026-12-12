from django.urls import path
from courts.views import (
    CourtDetailView,
    CourtListCreateView,
    CourtPriceDetailView,
    CourtPriceListCreateView,
    CourtPriceLookupView,
    CourtTypeDetailView,
    CourtTypeListCreateView,
    TimeSlotDetailView,
    TimeSlotListCreateView,
)

urlpatterns = [
    path("court-types/", CourtTypeListCreateView.as_view(), name="court-type-list"),
    path("court-types/<int:court_type_id>/", CourtTypeDetailView.as_view(), name="court-type-detail"),
    path("courts/", CourtListCreateView.as_view(), name="court-list"),
    path("courts/<int:court_id>/", CourtDetailView.as_view(), name="court-detail"),
    path("time-slots/", TimeSlotListCreateView.as_view(), name="time-slot-list"),
    path("time-slots/<int:time_slot_id>/", TimeSlotDetailView.as_view(), name="time-slot-detail"),
    path("court-prices/", CourtPriceListCreateView.as_view(), name="court-price-list"),
    path("court-prices/lookup/", CourtPriceLookupView.as_view(), name="court-price-lookup"),
    path("court-prices/<int:price_id>/", CourtPriceDetailView.as_view(), name="court-price-detail"),
]
