from django.urls import path
from bookings.views import (
    BookingCancelView,
    BookingDetailView,
    BookingListCreateView,
    BookingStatusUpdateView,
    CourtAvailabilityView,
)

urlpatterns = [
    path("bookings/availability/", CourtAvailabilityView.as_view(), name="booking-availability"),
    path("bookings/", BookingListCreateView.as_view(), name="booking-list-create"),
    path("bookings/<int:booking_id>/", BookingDetailView.as_view(), name="booking-detail"),
    path("bookings/<int:booking_id>/cancel/", BookingCancelView.as_view(), name="booking-cancel"),
    path("bookings/<int:booking_id>/status/", BookingStatusUpdateView.as_view(), name="booking-status"),
]
