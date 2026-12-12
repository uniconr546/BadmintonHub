from django.urls import path
from products.views import (
    CategoryDetailView,
    CategoryListCreateView,
    InventoryListView,
    InventoryLowStockAlertsView,
    InventoryThresholdUpdateView,
    InventoryTransactionListCreateView,
    ProductDetailView,
    ProductListCreateView,
)

urlpatterns = [
    path("categories/", CategoryListCreateView.as_view(), name="category-list"),
    path("categories/<int:category_id>/", CategoryDetailView.as_view(), name="category-detail"),
    path("products/", ProductListCreateView.as_view(), name="product-list"),
    path("products/<int:product_id>/", ProductDetailView.as_view(), name="product-detail"),
    path("inventory/", InventoryListView.as_view(), name="inventory-list"),
    path("inventory/alerts/", InventoryLowStockAlertsView.as_view(), name="inventory-alerts"),
    path("inventory/<int:product_id>/threshold/", InventoryThresholdUpdateView.as_view(), name="inventory-threshold"),
    path("inventory/transactions/", InventoryTransactionListCreateView.as_view(), name="inventory-transactions"),
]
