from datetime import datetime
from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework import serializers
from accounts.serializers import format_user_display_name
from .models import Appointment

User = get_user_model()

VALID_DOCTOR_TRANSITIONS = {
    'Pending': {'Confirmed', 'Cancelled'},
    'Confirmed': {'Completed', 'Cancelled'},
    'Cancelled': set(),
    'Completed': set(),
}


class AppointmentSerializer(serializers.ModelSerializer):
    doctor = serializers.PrimaryKeyRelatedField(queryset=User.objects.all(), required=False)
    doctor_name = serializers.SerializerMethodField()
    doctor_specialty = serializers.SerializerMethodField()
    patient_name = serializers.CharField(max_length=200, required=False, allow_blank=True)

    class Meta:
        model = Appointment
        fields = [
            'id',
            'patient',
            'patient_name',
            'doctor',
            'doctor_name',
            'doctor_specialty',
            'appointment_date',
            'appointment_time',
            'category',
            'status',
            'notes',
            'created_at',
        ]
        read_only_fields = ['id', 'patient', 'created_at']

    def get_doctor_name(self, obj):
        name = format_user_display_name(obj.doctor)
        return name if name.lower().startswith('dr.') else f"Dr. {name}"

    def get_doctor_specialty(self, obj):
        profile = getattr(obj.doctor, 'doctor_profile', None)
        return profile.specialty_polyclinic if profile else 'Genel Poliklinik'

    def validate_doctor(self, value):
        if not value.is_active or getattr(value, 'role', '') != 'doctor':
            raise serializers.ValidationError("Selected user is not an active doctor.")
        return value

    def validate_notes(self, value):
        if value is None:
            return ''
        return value.strip()

    def validate(self, attrs):
        request = self.context.get('request')
        user = getattr(request, 'user', None)
        user_role = getattr(user, 'role', '') if user and user.is_authenticated else ''

        if self.instance is not None:
            # Updating an existing appointment
            if 'doctor' in attrs and attrs['doctor'] != self.instance.doctor:
                raise serializers.ValidationError({"doctor": "Changing the assigned doctor is not permitted."})

            if user_role == 'patient':
                forbidden_fields = {
                    field for field in attrs.keys()
                    if field not in ('status', 'notes')
                }
                if forbidden_fields:
                    raise serializers.ValidationError(
                        {"detail": "Patients can only update notes or cancel their appointments."}
                    )
                if self.instance.status not in ('Pending', 'Confirmed'):
                    raise serializers.ValidationError(
                        {"status": f"Cannot modify an appointment with status '{self.instance.status}'."}
                    )
                if 'status' in attrs and attrs['status'] != 'Cancelled':
                    raise serializers.ValidationError(
                        {"status": "Patients can only set appointment status to Cancelled."}
                    )
                return attrs

            if user_role == 'doctor':
                if 'status' in attrs and attrs['status'] != self.instance.status:
                    allowed = VALID_DOCTOR_TRANSITIONS.get(self.instance.status, set())
                    if attrs['status'] not in allowed:
                        raise serializers.ValidationError(
                            {"status": f"Cannot transition appointment from '{self.instance.status}' to '{attrs['status']}'."}
                        )
                return attrs

            return attrs

        # Creating a new appointment
        doctor = attrs.get('doctor')
        if user_role == 'doctor':
            # Doctor creating on their own schedule
            doctor = user
            attrs['doctor'] = user
            if not (attrs.get('patient_name') or '').strip():
                raise serializers.ValidationError(
                    {"patient_name": "Patient name is required when a doctor creates an appointment."}
                )
        elif doctor is None:
            raise serializers.ValidationError({"doctor": "This field is required."})

        appt_date = attrs.get('appointment_date')
        appt_time = attrs.get('appointment_time')

        if appt_date and appt_time:
            combined_naive = datetime.combine(appt_date, appt_time)
            combined_aware = timezone.make_aware(combined_naive, timezone.get_current_timezone())
            if combined_aware <= timezone.now():
                raise serializers.ValidationError(
                    {"appointment_date": "Appointments cannot be booked in the past."}
                )

            if doctor is not None:
                conflict_exists = (
                    Appointment.objects.filter(
                        doctor=doctor,
                        appointment_date=appt_date,
                        appointment_time=appt_time,
                    )
                    .exclude(status='Cancelled')
                    .exists()
                )
                if conflict_exists:
                    raise serializers.ValidationError(
                        {"appointment_time": "This time slot is already booked for the selected doctor."}
                    )

        return attrs
