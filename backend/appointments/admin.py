from django.contrib import admin
from .models import Appointment


@admin.register(Appointment)
class AppointmentAdmin(admin.ModelAdmin):
    list_display = (
        'id',
        'patient_name',
        'patient',
        'doctor',
        'appointment_date',
        'appointment_time',
        'category',
        'status',
    )
    list_filter = ('status', 'appointment_date', 'category')
    search_fields = ('patient_name', 'patient__email', 'doctor__email', 'notes')
