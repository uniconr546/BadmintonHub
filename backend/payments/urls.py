from django.urls import path
from payments.views import (
    PaymentConfirmView,
    PaymentDetailView,
    PaymentListCreateView,
)

urlpatterns = [
    path("payments/", PaymentListCreateView.as_view(), name="payment-list-create"),
    path("payments/<int:payment_id>/", PaymentDetailView.as_view(), name="payment-detail"),
    path("payments/<int:payment_id>/confirm/", PaymentConfirmView.as_view(), name="payment-confirm"),
]
