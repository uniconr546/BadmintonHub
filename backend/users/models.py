from django.db import models


class Role(models.Model):
    role_id = models.AutoField(db_column="RoleID", primary_key=True)
    role_name = models.CharField(db_column="RoleName", max_length=50, unique=True)
    description = models.CharField(db_column="Description", max_length=255, null=True, blank=True)

    class Meta:
        managed = False
        db_table = "Roles"
        ordering = ["role_id"]

    def __str__(self):
        return self.role_name


class User(models.Model):
    user_id = models.AutoField(db_column="UserID", primary_key=True)
    role = models.ForeignKey(Role, models.DO_NOTHING, db_column="RoleID", related_name="users")
    full_name = models.CharField(db_column="FullName", max_length=100)
    email = models.EmailField(db_column="Email", max_length=100, unique=True)
    password_hash = models.CharField(db_column="PasswordHash", max_length=255)
    phone = models.CharField(db_column="Phone", max_length=20, null=True, blank=True)
    address = models.CharField(db_column="Address", max_length=255, null=True, blank=True)
    status = models.BooleanField(db_column="Status", default=True)
    email_verified = models.BooleanField(db_column="EmailVerified", default=False)
    created_at = models.DateTimeField(db_column="CreatedAt", auto_now_add=True)

    class Meta:
        managed = False
        db_table = "Users"
        ordering = ["-created_at"]

    @property
    def id(self):
        return self.user_id

    @property
    def is_authenticated(self):
        return True

    @property
    def is_anonymous(self):
        return False

    @property
    def is_active(self):
        return bool(self.status)

    @property
    def role_name(self):
        return self.role.role_name if self.role_id else ""

    def __str__(self):
        return f"{self.full_name} ({self.email})"

class EmailOTP(models.Model):
    PURPOSE_CHOICES = (
        ("REGISTER", "REGISTER"),
        ("CHANGE_PASSWORD", "CHANGE_PASSWORD"),
    )

    otp_id = models.AutoField(db_column="OTPID", primary_key=True)
    user = models.ForeignKey(User, models.CASCADE, db_column="UserID", related_name="email_otps")
    purpose = models.CharField(db_column="Purpose", max_length=30, choices=PURPOSE_CHOICES)
    otp_hash = models.CharField(db_column="OTPHash", max_length=255)
    expires_at = models.DateTimeField(db_column="ExpiresAt")
    used_at = models.DateTimeField(db_column="UsedAt", null=True, blank=True)
    attempt_count = models.IntegerField(db_column="AttemptCount", default=0)
    created_at = models.DateTimeField(db_column="CreatedAt", auto_now_add=True)

    class Meta:
        managed = False
        db_table = "EmailOTPs"
        ordering = ["-created_at"]
