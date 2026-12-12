import json
import os
import sys
from datetime import datetime
from pathlib import Path

BASE_DIR = str(Path(__file__).resolve().parent.parent)
if BASE_DIR not in sys.path:
    sys.path.insert(0, BASE_DIR)

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")

import django

django.setup()

from django.conf import settings
from django.db import transaction

from courts.models import Court, CourtType
from orders.models import Order
from products.models import Category, InventoryTransaction, Product
from users.models import Role, User


def fix_mojibake(text):
    if not text or not isinstance(text, str):
        return text
    for enc in ("cp1252", "latin1"):
        try:
            candidate = text.encode(enc).decode("utf-8")
            if candidate != text:
                return candidate
        except (UnicodeEncodeError, UnicodeDecodeError):
            continue
    return text


CANONICAL_ROLES = {
    1: ("Customer", "Khách hàng đặt sân và mua sản phẩm"),
    2: ("Staff", "Nhân viên hỗ trợ vận hành và xác nhận thanh toán"),
    3: ("Admin", "Quản trị viên toàn hệ thống"),
}

CANONICAL_USERS = {
    "admin@badmintonhub.vn": ("Nguyễn Duy Lân", "TP. Hồ Chí Minh"),
    "staff@badmintonhub.vn": ("Trần Minh Quân", "TP. Hồ Chí Minh"),
    "nguyenvana@gmail.com": ("Nguyễn Văn A", "Quận Tân Bình, TP.HCM"),
    "tranvanb@gmail.com": ("Trần Văn B", "Quận 7, TP.HCM"),
    "levanc@gmail.com": ("Lê Văn C", "Quận Bình Thạnh, TP.HCM"),
}

CANONICAL_COURT_TYPES = {
    1: ("Sân tiêu chuẩn", "Sân cầu lông tiêu chuẩn, không gian rộng rãi"),
    2: ("Sân VIP", "Sân cầu lông chất lượng cao, ánh sáng và thảm thi đấu"),
}

CANONICAL_COURTS = {
    1: ("Sân cầu lông 1", "Sân tiêu chuẩn, không gian rộng rãi."),
    2: ("Sân cầu lông 2", "Sân tiêu chuẩn, không gian rộng rãi."),
    3: ("Sân cầu lông 3", "Sân VIP, thảm thi đấu đạt chuẩn."),
}

CANONICAL_CATEGORIES = {
    1: ("Vợt cầu lông", "Các dòng vợt cầu lông chính hãng"),
    2: ("Giày", "Giày cầu lông chuyên dụng bám sân"),
    3: ("Quả cầu", "Ống cầu lông tập luyện và thi đấu"),
    4: ("Phụ kiện", "Quấn cán, cước đan, túi vợt và quần áo thể thao"),
}

CANONICAL_PRODUCTS = {
    1: ("Vợt cầu lông Yonex", "Vợt cầu lông Yonex trợ lực tốt, phù hợp người chơi phong trào và bán chuyên"),
    2: ("Giày cầu lông", "Giày cầu lông đế cao su chống trượt, êm chân"),
    3: ("Ống cầu lông", "Ống cầu lông 12 quả bay ổn định cho thi đấu"),
    4: ("Vợt cầu lông Li-Ning", "Vợt cầu lông Li-Ning khung carbon bền bỉ"),
    5: ("Áo cầu lông thể thao", "Áo thể thao thấm hút mồ hôi nhanh"),
}


def main():
    backup_dir = Path(settings.PROJECT_ROOT) / "logs" / "backups"
    backup_dir.mkdir(parents=True, exist_ok=True)
    ts = datetime.now().strftime("%Y%m%d_%H%M%S")
    snap_path = backup_dir / f"db_text_before_fix_encoding_{ts}.json"
    snap_data = {
        "courts": list(Court.objects.values("court_id", "court_name", "description")),
        "court_types": list(CourtType.objects.values("court_type_id", "type_name", "description")),
        "categories": list(Category.objects.values("category_id", "category_name", "description")),
        "products": list(Product.objects.values("product_id", "product_name", "description")),
        "users": list(User.objects.values("user_id", "email", "full_name", "address")),
    }
    snap_path.write_text(json.dumps(snap_data, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"  [BACKUP] Da luu snapshot tai: {snap_path}")

    updated = 0
    with transaction.atomic():
        for role in Role.objects.all():
            if role.role_id in CANONICAL_ROLES:
                r_name, r_desc = CANONICAL_ROLES[role.role_id]
            else:
                r_name, r_desc = fix_mojibake(role.role_name), fix_mojibake(role.description)
            if role.role_name != r_name or role.description != r_desc:
                role.role_name, role.description = r_name, r_desc
                role.save(update_fields=["role_name", "description"])
                updated += 1

        for u in User.objects.all():
            key = (u.email or "").lower()
            if key in CANONICAL_USERS:
                fn, addr = CANONICAL_USERS[key]
            else:
                fn, addr = fix_mojibake(u.full_name), fix_mojibake(u.address)
            if u.full_name != fn or u.address != addr:
                u.full_name, u.address = fn, addr
                u.save(update_fields=["full_name", "address"])
                updated += 1

        for ct in CourtType.objects.all():
            if ct.court_type_id in CANONICAL_COURT_TYPES:
                t_name, t_desc = CANONICAL_COURT_TYPES[ct.court_type_id]
            else:
                t_name, t_desc = fix_mojibake(ct.type_name), fix_mojibake(ct.description)
            if ct.type_name != t_name or ct.description != t_desc:
                ct.type_name, ct.description = t_name, t_desc
                ct.save(update_fields=["type_name", "description"])
                updated += 1

        for c in Court.objects.all():
            if c.court_id in CANONICAL_COURTS:
                c_name, c_desc = CANONICAL_COURTS[c.court_id]
            else:
                c_name, c_desc = fix_mojibake(c.court_name), fix_mojibake(c.description)
            if c.court_name != c_name or c.description != c_desc:
                c.court_name, c.description = c_name, c_desc
                c.save(update_fields=["court_name", "description"])
                updated += 1

        for cat in Category.objects.all():
            if cat.category_id in CANONICAL_CATEGORIES:
                cat_name, cat_desc = CANONICAL_CATEGORIES[cat.category_id]
            else:
                cat_name, cat_desc = fix_mojibake(cat.category_name), fix_mojibake(cat.description)
            if cat.category_name != cat_name or cat.description != cat_desc:
                cat.category_name, cat.description = cat_name, cat_desc
                cat.save(update_fields=["category_name", "description"])
                updated += 1

        for p in Product.objects.all():
            if p.product_id in CANONICAL_PRODUCTS:
                p_name, p_desc = CANONICAL_PRODUCTS[p.product_id]
            else:
                p_name, p_desc = fix_mojibake(p.product_name), fix_mojibake(p.description)
            if p.product_name != p_name or p.description != p_desc:
                p.product_name, p.description = p_name, p_desc
                p.save(update_fields=["product_name", "description"])
                updated += 1

        for tx in InventoryTransaction.objects.all():
            if tx.transaction_id in (1, 2, 3, 4, 5):
                new_note = "Nhập lô hàng đầu kỳ"
            else:
                new_note = fix_mojibake(tx.note)
            if tx.note != new_note:
                tx.note = new_note
                tx.save(update_fields=["note"])
                updated += 1

        for o in Order.objects.all():
            new_addr = fix_mojibake(o.shipping_address)
            new_note = fix_mojibake(o.note)
            if o.shipping_address != new_addr or o.note != new_note:
                o.shipping_address, o.note = new_addr, new_note
                o.save(update_fields=["shipping_address", "note"])
                updated += 1

    print(f"  [OK] Da chuan hoa tieng Viet Unicode cho {updated} ban ghi trong BadmintonHubDB.")
    print("  --- KIEM TRA LAI DU LIEU TRONG SQL SERVER ---")
    for c in Court.objects.select_related("court_type").all():
        print(f"    Court #{c.court_id}: {c.court_name} | {c.court_type.type_name} | {c.description}")
    for p in Product.objects.select_related("category").all():
        print(f"    Product #{p.product_id}: {p.product_name} | {p.category.category_name}")


if __name__ == "__main__":
    main()