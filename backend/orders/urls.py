from django.urls import path
from orders.views import (
    CartItemAddView,
    CartItemDetailView,
    CartView,
    OrderCancelView,
    OrderDetailView,
    OrderListCreateView,
    OrderStatusUpdateView,
)

urlpatterns = [
    path("cart/", CartView.as_view(), name="cart-detail"),
    path("cart/items/", CartItemAddView.as_view(), name="cart-item-add"),
    path("cart/items/<int:cart_item_id>/", CartItemDetailView.as_view(), name="cart-item-detail"),
    path("orders/", OrderListCreateView.as_view(), name="order-list-create"),
    path("orders/<int:order_id>/", OrderDetailView.as_view(), name="order-detail"),
    path("orders/<int:order_id>/cancel/", OrderCancelView.as_view(), name="order-cancel"),
    path("orders/<int:order_id>/status/", OrderStatusUpdateView.as_view(), name="order-status"),
]
