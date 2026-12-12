from django.urls import path
from products.excel_and_upload import (
    ImageServeView,
    ImageUploadView,
    InventoryExportExcelView,
    InventoryImportExcelView,
    InventoryImportTemplateView,
)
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
    path("uploads/image/", ImageUploadView.as_view(), name="image-upload"),
    path("uploads/image/<int:image_id>/", ImageServeView.as_view(), name="image-serve"),
    path("categories/", CategoryListCreateView.as_view(), name="category-list"),
    path("categories/<int:category_id>/", CategoryDetailView.as_view(), name="category-detail"),
    path("products/", ProductListCreateView.as_view(), name="product-list"),
    path("products/<int:product_id>/", ProductDetailView.as_view(), name="product-detail"),
    path("inventory/", InventoryListView.as_view(), name="inventory-list"),
    path("inventory/alerts/", InventoryLowStockAlertsView.as_view(), name="inventory-alerts"),
    path("inventory/<int:product_id>/threshold/", InventoryThresholdUpdateView.as_view(), name="inventory-threshold"),
    path("inventory/transactions/", InventoryTransactionListCreateView.as_view(), name="inventory-transactions"),
    path("inventory/export-excel/", InventoryExportExcelView.as_view(), name="inventory-export-excel"),
    path("inventory/import-template/", InventoryImportTemplateView.as_view(), name="inventory-import-template"),
    path("inventory/import-excel/", InventoryImportExcelView.as_view(), name="inventory-import-excel"),
]