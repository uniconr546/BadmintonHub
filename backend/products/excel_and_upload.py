import io
from datetime import datetime
from django.db import connection, transaction
from django.http import HttpResponse
from openpyxl import Workbook, load_workbook
from openpyxl.styles import Alignment, Font, PatternFill
from rest_framework import status
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.permissions import AllowAny
from rest_framework.views import APIView

from core.exceptions import BusinessError
from core.permissions import IsAdmin, IsStaffOrAdmin
from core.responses import api_response
from products.models import Inventory, InventoryTransaction, Product
from products.services import record_inventory_movement

ALLOWED_IMAGE_TYPES = {
    "image/jpeg": ".jpg",
    "image/jpg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "image/gif": ".gif",
}
MAX_IMAGE_BYTES = 5 * 1024 * 1024  # 5 MB


def _ensure_uploaded_images_table():
    with connection.cursor() as cursor:
        cursor.execute(
            """
            IF OBJECT_ID('dbo.UploadedImages', 'U') IS NULL
            BEGIN
                CREATE TABLE dbo.UploadedImages (
                    ImageID INT IDENTITY(1,1) PRIMARY KEY,
                    FileName NVARCHAR(255) NOT NULL,
                    ContentType VARCHAR(100) NOT NULL,
                    ImageData VARBINARY(MAX) NOT NULL,
                    CreatedAt DATETIME NOT NULL DEFAULT GETDATE()
                );
            END
            """
        )


class ImageUploadView(APIView):
    permission_classes = [IsAdmin]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request):
        file_obj = request.FILES.get("file") or request.FILES.get("image")
        if not file_obj:
            raise BusinessError("Vui long chon file anh de tai len.")

        content_type = (file_obj.content_type or "").lower().split(";")[0].strip()
        if content_type not in ALLOWED_IMAGE_TYPES:
            raise BusinessError("Chi ho tro dinh dang anh JPG, PNG, WebP hoac GIF.")

        if file_obj.size > MAX_IMAGE_BYTES:
            raise BusinessError("Kich thuoc anh khong duoc vuot qua 5 MB.")

        raw_bytes = file_obj.read()
        if not raw_bytes:
            raise BusinessError("File anh rong.")

        _ensure_uploaded_images_table()
        safe_name = (file_obj.name or f"image{ALLOWED_IMAGE_TYPES[content_type]}")[:250]

        with connection.cursor() as cursor:
            cursor.execute(
                """
                INSERT INTO dbo.UploadedImages (FileName, ContentType, ImageData)
                OUTPUT INSERTED.ImageID
                VALUES (%s, %s, %s)
                """,
                [safe_name, content_type, raw_bytes],
            )
            image_id = cursor.fetchone()[0]

        image_url = request.build_absolute_uri(f"/api/v1/uploads/image/{image_id}/")
        return api_response(
            data={"image_id": image_id, "url": image_url},
            message="Tai anh len thanh cong.",
            status_code=status.HTTP_201_CREATED,
        )


class ImageServeView(APIView):
    permission_classes = [AllowAny]

    def get(self, request, image_id):
        _ensure_uploaded_images_table()
        with connection.cursor() as cursor:
            cursor.execute(
                "SELECT FileName, ContentType, ImageData FROM dbo.UploadedImages WHERE ImageID = %s",
                [image_id],
            )
            row = cursor.fetchone()

        if not row:
            return HttpResponse("Khong tim thay anh.", status=404)

        file_name, content_type, image_data = row
        resp = HttpResponse(bytes(image_data), content_type=content_type)
        resp["Content-Disposition"] = f'inline; filename="{file_name}"'
        resp["Cache-Control"] = "public, max-age=31536000"
        return resp


def _style_header(ws, headers):
    ws.append(headers)
    fill = PatternFill(start_color="059669", end_color="059669", fill_type="solid")
    font = Font(bold=True, color="FFFFFF")
    for cell in ws[1]:
        cell.fill = fill
        cell.font = font
        cell.alignment = Alignment(horizontal="center", vertical="center")
    ws.row_dimensions[1].height = 24


def _auto_fit_columns(ws):
    for col in ws.columns:
        max_len = 0
        col_letter = col[0].column_letter
        for cell in col:
            val_str = str(cell.value or "")
            if len(val_str) > max_len:
                max_len = len(val_str)
        ws.column_dimensions[col_letter].width = min(max(max_len + 4, 12), 45)


class InventoryExportExcelView(APIView):
    permission_classes = [IsStaffOrAdmin]

    def get(self, request):
        low_stock_only = request.query_params.get("low_stock", "").lower() in ("true", "1")
        qs = Inventory.objects.select_related("product__category").all().order_by("product_id")
        if low_stock_only:
            from django.db.models import F
            qs = qs.filter(quantity__lte=F("min_threshold"))

        wb = Workbook()
        ws_stock = wb.active
        ws_stock.title = "TonKho"
        _style_header(
            ws_stock,
            [
                "MaSP",
                "TenSanPham",
                "DanhMuc",
                "GiaBan",
                "TonHienCo",
                "NguongToiThieu",
                "TrangThaiTon",
                "TrangThaiBan",
                "CapNhatLuc",
            ],
        )

        for inv in qs:
            p = inv.product
            is_low = inv.quantity <= inv.min_threshold
            ws_stock.append(
                [
                    p.product_id,
                    p.product_name,
                    p.category.category_name if p.category_id else "",
                    float(p.price),
                    inv.quantity,
                    inv.min_threshold,
                    "Sap het hang" if is_low else "On dinh",
                    "Dang ban" if p.status else "Ngung ban",
                    inv.updated_at.strftime("%Y-%m-%d %H:%M:%S") if inv.updated_at else "",
                ]
            )
            ws_stock.cell(row=ws_stock.max_row, column=4).number_format = "#,##0"
            ws_stock.cell(row=ws_stock.max_row, column=5).number_format = "#,##0"
            ws_stock.cell(row=ws_stock.max_row, column=6).number_format = "#,##0"
        _auto_fit_columns(ws_stock)

        ws_tx = wb.create_sheet(title="LichSuNhapXuat")
        _style_header(
            ws_tx,
            [
                "MaPhieu",
                "MaSP",
                "TenSanPham",
                "LoaiPhieu",
                "SoLuong",
                "NguoiThucHien",
                "GhiChu",
                "ThoiGian",
            ],
        )
        tx_qs = InventoryTransaction.objects.select_related("product", "user").all()
        for tx in tx_qs:
            ws_tx.append(
                [
                    tx.transaction_id,
                    tx.product_id,
                    tx.product.product_name if tx.product_id else "",
                    tx.transaction_type,
                    tx.quantity,
                    tx.user.full_name if tx.user_id else "He thong",
                    tx.note or "",
                    tx.created_at.strftime("%Y-%m-%d %H:%M:%S") if tx.created_at else "",
                ]
            )
            ws_tx.cell(row=ws_tx.max_row, column=5).number_format = "#,##0"
        _auto_fit_columns(ws_tx)

        buf = io.BytesIO()
        wb.save(buf)
        buf.seek(0)

        filename = f"BaoCao_TonKho_BadmintonHub_{datetime.now().strftime('%Y%m%d_%H%M')}.xlsx"
        resp = HttpResponse(
            buf.getvalue(),
            content_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        )
        resp["Content-Disposition"] = f'attachment; filename="{filename}"'
        return resp


class InventoryImportTemplateView(APIView):
    permission_classes = [IsStaffOrAdmin]

    def get(self, request):
        wb = Workbook()
        ws = wb.active
        ws.title = "NhapXuatKho"
        _style_header(ws, ["ProductID", "TenSanPham", "LoaiGiaoDich", "SoLuong", "GhiChu"])

        first_inv = Inventory.objects.select_related("product").order_by("product_id").first()
        if first_inv:
            ws.append(
                [
                    first_inv.product_id,
                    first_inv.product.product_name,
                    "Import",
                    10,
                    "Vi du nhap kho tu file Excel (co the xoa/sua dong nay)",
                ]
            )
        else:
            ws.append([1, "Ten san pham", "Import", 10, "Vi du nhap kho"])
        _auto_fit_columns(ws)

        ws_ref = wb.create_sheet(title="DanhSachSanPham")
        _style_header(ws_ref, ["ProductID", "TenSanPham", "TonHienCo", "HuongDan"])
        for idx, inv in enumerate(Inventory.objects.select_related("product").order_by("product_id")):
            guide = (
                "LoaiGiaoDich chap nhan: Import (hoac Nhap) / Export (hoac Xuat)"
                if idx == 0
                else ""
            )
            ws_ref.append([inv.product_id, inv.product.product_name, inv.quantity, guide])
        _auto_fit_columns(ws_ref)

        buf = io.BytesIO()
        wb.save(buf)
        buf.seek(0)

        resp = HttpResponse(
            buf.getvalue(),
            content_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        )
        resp["Content-Disposition"] = 'attachment; filename="Mau_NhapXuatKho_BadmintonHub.xlsx"'
        return resp


def _normalize_header(val):
    return str(val or "").strip().lower().replace(" ", "").replace("_", "")


def _normalize_tx_type(raw):
    val = str(raw or "").strip().lower()
    if val in ("import", "nhap", "nhap kho", "nhập", "nhập kho"):
        return "Import"
    if val in ("export", "xuat", "xuat kho", "xuất", "xuất kho"):
        return "Export"
    return None


class InventoryImportExcelView(APIView):
    permission_classes = [IsStaffOrAdmin]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request):
        file_obj = request.FILES.get("file")
        if not file_obj:
            raise BusinessError("Vui long chon file Excel (.xlsx) de tai len.")
        if not (file_obj.name or "").lower().endswith(".xlsx"):
            raise BusinessError("Chi ho tro dinh dang file Excel .xlsx.")

        try:
            wb = load_workbook(filename=io.BytesIO(file_obj.read()), data_only=True)
        except Exception:
            raise BusinessError("Khong the doc file Excel. Vui long kiem tra lai dinh dang .xlsx.")

        ws = wb.active
        rows = list(ws.iter_rows(values_only=True))
        if len(rows) < 2:
            raise BusinessError("File Excel khong co du lieu giao dich.")

        header_map = {}
        for idx, cell_val in enumerate(rows[0]):
            key = _normalize_header(cell_val)
            if key in ("productid", "masp", "id"):
                header_map["product_id"] = idx
            elif key in ("tensanpham", "productname", "sanpham"):
                header_map["product_name"] = idx
            elif key in ("loaigiaodich", "loaiphieu", "loai", "transactiontype", "type"):
                header_map["transaction_type"] = idx
            elif key in ("soluong", "quantity", "qty"):
                header_map["quantity"] = idx
            elif key in ("ghichu", "note", "lydo"):
                header_map["note"] = idx

        if "transaction_type" not in header_map or "quantity" not in header_map:
            raise BusinessError(
                "Thieu cot bat buoc. File Excel can co it nhat cac cot: ProductID (hoac TenSanPham), LoaiGiaoDich, SoLuong."
            )
        if "product_id" not in header_map and "product_name" not in header_map:
            raise BusinessError("File Excel can co cot ProductID hoac TenSanPham.")

        products_by_id = {p.product_id: p for p in Product.objects.all()}
        products_by_name = {p.product_name.strip().lower(): p for p in products_by_id.values()}

        parsed_rows = []
        errors = []

        for row_num, row in enumerate(rows[1:], start=2):
            if not row or all(v is None or str(v).strip() == "" for v in row):
                continue

            raw_pid = row[header_map["product_id"]] if "product_id" in header_map else None
            raw_pname = row[header_map["product_name"]] if "product_name" in header_map else None
            raw_type = row[header_map["transaction_type"]]
            raw_qty = row[header_map["quantity"]]
            raw_note = row[header_map["note"]] if "note" in header_map else None

            product = None
            if raw_pid is not None and str(raw_pid).strip() != "":
                try:
                    pid = int(float(raw_pid))
                    product = products_by_id.get(pid)
                except (ValueError, TypeError):
                    errors.append(f"Dong {row_num}: ProductID '{raw_pid}' khong hop le.")
                    continue
            elif raw_pname is not None and str(raw_pname).strip() != "":
                product = products_by_name.get(str(raw_pname).strip().lower())

            if not product:
                errors.append(f"Dong {row_num}: Khong tim thay san pham (ProductID={raw_pid}, Ten={raw_pname}).")
                continue

            tx_type = _normalize_tx_type(raw_type)
            if not tx_type:
                errors.append(
                    f"Dong {row_num}: LoaiGiaoDich '{raw_type}' khong hop le (chi dung Import/Nhap hoac Export/Xuat)."
                )
                continue

            try:
                qty = int(float(raw_qty))
            except (ValueError, TypeError):
                qty = 0
            if qty <= 0:
                errors.append(f"Dong {row_num}: SoLuong phai la so nguyen > 0.")
                continue

            note = str(raw_note).strip() if raw_note is not None else ""
            parsed_rows.append((row_num, product.product_id, tx_type, qty, note or "Nhap/Xuat tu file Excel"))

        if errors:
            raise BusinessError("Du lieu Excel khong hop le:\n" + "\n".join(errors[:10]))

        if not parsed_rows:
            raise BusinessError("Khong co dong du lieu hop le nao trong file Excel.")

        import_count = 0
        export_count = 0

        with transaction.atomic():
            for row_num, pid, tx_type, qty, note in parsed_rows:
                try:
                    record_inventory_movement(
                        product_id=pid,
                        transaction_type=tx_type,
                        quantity=qty,
                        actor_user=request.user,
                        note=note,
                    )
                    if tx_type == "Import":
                        import_count += 1
                    else:
                        export_count += 1
                except BusinessError as exc:
                    raise BusinessError(f"Dong {row_num}: {exc.message}")

        return api_response(
            data={
                "processed_count": len(parsed_rows),
                "import_count": import_count,
                "export_count": export_count,
            },
            message=f"Da xu ly thanh cong {len(parsed_rows)} dong ({import_count} nhap, {export_count} xuat).",
            status_code=status.HTTP_201_CREATED,
        )