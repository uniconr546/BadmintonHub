from django.db import models


class CourtType(models.Model):
    court_type_id = models.AutoField(db_column="CourtTypeID", primary_key=True)
    type_name = models.CharField(db_column="TypeName", max_length=100, unique=True)
    description = models.CharField(db_column="Description", max_length=255, null=True, blank=True)

    class Meta:
        managed = False
        db_table = "CourtTypes"
        ordering = ["court_type_id"]

    def __str__(self):
        return self.type_name


class Court(models.Model):
    STATUS_CHOICES = (
        ("Available", "Available"),
        ("Maintenance", "Maintenance"),
        ("Inactive", "Inactive"),
    )

    court_id = models.AutoField(db_column="CourtID", primary_key=True)
    court_type = models.ForeignKey(
        CourtType, models.DO_NOTHING, db_column="CourtTypeID", related_name="courts"
    )
    court_name = models.CharField(db_column="CourtName", max_length=100, unique=True)
    description = models.CharField(db_column="Description", max_length=255, null=True, blank=True)
    image_url = models.CharField(db_column="ImageURL", max_length=500, null=True, blank=True)
    status = models.CharField(
        db_column="Status", max_length=20, choices=STATUS_CHOICES, default="Available"
    )
    created_at = models.DateTimeField(db_column="CreatedAt", auto_now_add=True)

    class Meta:
        managed = False
        db_table = "Courts"
        ordering = ["court_id"]

    def __str__(self):
        return self.court_name


class TimeSlot(models.Model):
    time_slot_id = models.AutoField(db_column="TimeSlotID", primary_key=True)
    start_time = models.TimeField(db_column="StartTime")
    end_time = models.TimeField(db_column="EndTime")

    class Meta:
        managed = False
        db_table = "TimeSlots"
        ordering = ["start_time", "end_time"]

    def __str__(self):
        return f"{self.start_time.strftime('%H:%M')} - {self.end_time.strftime('%H:%M')}"


class CourtPrice(models.Model):
    price_id = models.AutoField(db_column="PriceID", primary_key=True)
    court = models.ForeignKey(
        Court, models.DO_NOTHING, db_column="CourtID", related_name="prices"
    )
    time_slot = models.ForeignKey(
        TimeSlot, models.DO_NOTHING, db_column="TimeSlotID", related_name="prices"
    )
    price = models.DecimalField(db_column="Price", max_digits=18, decimal_places=2)
    effective_date = models.DateField(db_column="EffectiveDate")
    end_date = models.DateField(db_column="EndDate", null=True, blank=True)

    class Meta:
        managed = False
        db_table = "CourtPrices"
        ordering = ["court_id", "time_slot_id", "-effective_date"]
