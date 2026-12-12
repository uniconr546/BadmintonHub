import json
from datetime import date, datetime, time
from decimal import Decimal
from pathlib import Path

from django.conf import settings
from django.contrib.auth.hashers import check_password, make_password
from django.core.management.base import BaseCommand
from django.db import connection, transaction

from courts.models import Court, CourtPrice, TimeSlot
from users.models import User


DEMO_PASSWORDS = {
    "admin@badmintonhub.vn": "Admin@123",
    "staff@badmintonhub.vn": "Staff@123",
    "nguyenvana@gmail.com": "User@123",
    "tranvanb@gmail.com": "User@123",
    "levanc@gmail.com": "User@123",
}


class Command(BaseCommand):
    help = "Bo sung an toan khung gio 12:00-13:00, gia tuong ung, chuan hoa PasswordHash tai khoan mau va dong bo Carts."

    def _backup_snapshot(self):
        backup_dir = Path(settings.PROJECT_ROOT) / "logs" / "backups"
        backup_dir.mkdir(parents=True, exist_ok=True)
        ts = datetime.now().strftime("%Y%m%d_%H%M%S")
        snapshot_path = backup_dir / f"db_snapshot_before_step4_{ts}.json"

        snapshot = {
            "timestamp": ts,
            "time_slots": [
                {
                    "time_slot_id": s.time_slot_id,
                    "start_time": s.start_time.strftime("%H:%M:%S"),
                    "end_time": s.end_time.strftime("%H:%M:%S"),
                }
                for s in TimeSlot.objects.all()
            ],
            "court_prices_count": CourtPrice.objects.count(),
            "users": [
                {
                    "user_id": u.user_id,
                    "email": u.email,
                    "role_id": u.role_id,
                    "status": u.status,
                    "hash_parts": len((u.password_hash or "").split("$")),
                }
                for u in User.objects.all()
            ],
        }
        snapshot_path.write_text(json.dumps(snapshot, indent=2, ensure_ascii=False), encoding="utf-8")
        self.stdout.write(f"  [BACKUP] Da luu snapshot truoc cap nhat tai: {snapshot_path}")

    def handle(self, *args, **options):
        self._backup_snapshot()

        with transaction.atomic():
            noon_start = time(12, 0)
            noon_end = time(13, 0)
            noon_slot = TimeSlot.objects.filter(start_time=noon_start, end_time=noon_end).first()
            if not noon_slot:
                noon_slot = TimeSlot.objects.create(start_time=noon_start, end_time=noon_end)
                self.stdout.write(
                    f"  [OK] Da bo sung khung gio 12:00 - 13:00 (TimeSlotID={noon_slot.time_slot_id})."
                )
            else:
                self.stdout.write(
                    f"  [GIU NGUYEN] Khung gio 12:00 - 13:00 da ton tai (TimeSlotID={noon_slot.time_slot_id})."
                )

            added_prices = 0
            for court in Court.objects.select_related("court_type").all():
                exists = CourtPrice.objects.filter(
                    court_id=court.court_id, time_slot_id=noon_slot.time_slot_id
                ).exists()
                if not exists:
                    is_vip = "vip" in (court.court_type.type_name or "").lower() or court.court_type_id == 2
                    price_val = Decimal("120000.00") if is_vip else Decimal("80000.00")
                    CourtPrice.objects.create(
                        court=court,
                        time_slot=noon_slot,
                        price=price_val,
                        effective_date=date(2026, 1, 1),
                        end_date=None,
                    )
                    added_prices += 1
            self.stdout.write(f"  [OK] Da bo sung {added_prices} muc gia cho khung 12:00 - 13:00.")

            updated_users = 0
            for email, raw_pwd in DEMO_PASSWORDS.items():
                user = User.objects.filter(email__iexact=email).first()
                if not user:
                    continue
                parts = (user.password_hash or "").split("$")
                is_invalid_django_hash = len(parts) < 4 or "sample" in (user.password_hash or "")
                if is_invalid_django_hash:
                    user.password_hash = make_password(raw_pwd)
                    user.save(update_fields=["password_hash"])
                    updated_users += 1
            self.stdout.write(f"  [OK] Da chuan hoa PasswordHash PBKDF2 cho {updated_users} tai khoan mau.")

            with connection.cursor() as cursor:
                cursor.execute(
                    """
                    INSERT INTO Carts (UserID)
                    SELECT u.UserID
                    FROM Users u
                    WHERE NOT EXISTS (SELECT 1 FROM Carts c WHERE c.UserID = u.UserID);
                    """
                )
            self.stdout.write("  [OK] Da dong bo gio hang 1-1 (Carts) cho tat ca tai khoan hien co.")

        self.stdout.write("\n  --- XAC MINH SAU CAP NHAT ---")
        self.stdout.write(f"  TimeSlots   : {TimeSlot.objects.count()} (ky vong: 16)")
        self.stdout.write(f"  CourtPrices : {CourtPrice.objects.count()} (ky vong: 48)")

        all_pwd_ok = True
        for email, raw_pwd in DEMO_PASSWORDS.items():
            user = User.objects.select_related("role").filter(email__iexact=email).first()
            ok = bool(user and check_password(raw_pwd, user.password_hash))
            all_pwd_ok = all_pwd_ok and ok
            self.stdout.write(f"  Auth check  : {email:<25} ({user.role_name if user else 'N/A':<8}) -> {'OK' if ok else 'FAIL'}")

        if not all_pwd_ok:
            raise RuntimeError("Co tai khoan mau chua xac thuc duoc mat khau!")