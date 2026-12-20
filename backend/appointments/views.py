from datetime import datetime
from django.contrib.auth import get_user_model
from django.db import IntegrityError, transaction
from django.db.models import Q
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from accounts.permissions import IsDoctor
from accounts.serializers import format_user_display_name
from .models import Appointment
from .serializers import AppointmentSerializer

User = get_user_model()

CLINIC_TIME_SLOTS = [
    '09:00',
    '09:30',
    '10:00',
    '10:30',
    '11:00',
    '11:30',
    '13:30',
    '14:00',
    '14:30',
    '15:00',
    '15:30',
    '16:00',
    '16:30',
]

VALID_STATUSES = {choice[0].lower(): choice[0] for choice in Appointment.STATUS_CHOICES}


class AppointmentViewSet(viewsets.ModelViewSet):
    serializer_class = AppointmentSerializer

    def get_permissions(self):
        if self.action == 'destroy':
            return [IsAuthenticated(), IsDoctor()]
        return [IsAuthenticated()]

    def get_queryset(self):
        user = self.request.user
        if not user or not user.is_authenticated:
            return Appointment.objects.none()

        role = getattr(user, 'role', '')
        base_qs = Appointment.objects.select_related('doctor', 'doctor__doctor_profile', 'patient')

        if role == 'doctor':
            queryset = base_qs.filter(doctor=user)
        elif role == 'patient':
            queryset = base_qs.filter(patient=user)
        elif role == 'admin' or user.is_superuser:
            queryset = base_qs
        else:
            return Appointment.objects.none()

        queryset = queryset.order_by('-appointment_date', '-appointment_time')

        if self.action == 'list':
            status_param = self.request.query_params.get('status')
            date_param = self.request.query_params.get('date')
            search_param = self.request.query_params.get('search')

            if status_param and status_param.strip().lower() != 'all':
                normalized = VALID_STATUSES.get(status_param.strip().lower())
                if not normalized:
                    raise ValidationError(
                        {"status": f"Invalid status '{status_param}'. Allowed values: Pending, Confirmed, Cancelled, Completed."}
                    )
                queryset = queryset.filter(status=normalized)

            if date_param:
                try:
                    parsed_date = datetime.strptime(date_param.strip(), '%Y-%m-%d').date()
                except ValueError:
                    raise ValidationError({"date": "Invalid date format. Expected YYYY-MM-DD."})
                queryset = queryset.filter(appointment_date=parsed_date)

            if search_param and search_param.strip():
                term = search_param.strip()
                queryset = queryset.filter(
                    Q(patient_name__icontains=term)
                    | Q(category__icontains=term)
                    | Q(notes__icontains=term)
                )

        return queryset

    def perform_create(self, serializer):
        user = self.request.user
        role = getattr(user, 'role', '')

        try:
            with transaction.atomic():
                if role == 'doctor':
                    patient_name = serializer.validated_data.get('patient_name', '').strip()
                    serializer.save(
                        doctor=user,
                        patient=None,
                        patient_name=patient_name,
                        status='Confirmed',
                    )
                else:
                    patient_name = format_user_display_name(user)
                    serializer.save(
                        patient=user,
                        patient_name=patient_name,
                        status='Pending',
                    )
        except IntegrityError:
            raise ValidationError(
                {"appointment_time": ["This time slot is already booked for the selected doctor."]}
            )

    @action(detail=True, methods=['post'], url_path='cancel')
    def cancel(self, request, pk=None):
        appointment = self.get_object()
        if appointment.status not in ('Pending', 'Confirmed'):
            return Response(
                {"detail": f"Cannot cancel an appointment with status '{appointment.status}'."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        appointment.status = 'Cancelled'
        appointment.save(update_fields=['status'])
        serializer = self.get_serializer(appointment)
        return Response(serializer.data, status=status.HTTP_200_OK)

    @action(detail=False, methods=['get'], url_path='available-slots')
    def available_slots(self, request):
        doctor_id = request.query_params.get('doctor')
        date_str = request.query_params.get('date')

        if not doctor_id:
            raise ValidationError({"doctor": "Query parameter 'doctor' is required."})
        if not date_str:
            raise ValidationError({"date": "Query parameter 'date' is required."})

        try:
            doctor_pk = int(doctor_id)
        except (TypeError, ValueError):
            raise ValidationError({"doctor": "Doctor ID must be an integer."})

        try:
            doctor = User.objects.get(pk=doctor_pk, role='doctor', is_active=True)
        except User.DoesNotExist:
            raise ValidationError({"doctor": "Selected doctor was not found."})

        try:
            target_date = datetime.strptime(date_str.strip(), '%Y-%m-%d').date()
        except ValueError:
            raise ValidationError({"date": "Invalid date format. Expected YYYY-MM-DD."})

        now = timezone.localtime(timezone.now())
        if target_date < now.date():
            raise ValidationError({"date": "Cannot query available slots for a past date."})

        booked_times = set(
            Appointment.objects.filter(
                doctor=doctor,
                appointment_date=target_date,
            )
            .exclude(status='Cancelled')
            .values_list('appointment_time', flat=True)
        )
        booked_formatted = {t.strftime('%H:%M') for t in booked_times}

        all_slots = []
        available = []
        booked = []

        for slot in CLINIC_TIME_SLOTS:
            slot_time = datetime.strptime(slot, '%H:%M').time()
            slot_dt = timezone.make_aware(
                datetime.combine(target_date, slot_time),
                timezone.get_current_timezone(),
            )
            is_past = slot_dt <= now
            is_booked = slot in booked_formatted
            is_available = (not is_booked) and (not is_past)

            all_slots.append(
                {
                    "time": slot,
                    "available": is_available,
                    "booked": is_booked,
                    "past": is_past,
                }
            )
            if is_available:
                available.append(slot)
            if is_booked:
                booked.append(slot)

        return Response(
            {
                "doctor": doctor.id,
                "date": target_date.isoformat(),
                "available_slots": available,
                "booked_slots": booked,
                "all_slots": all_slots,
            },
            status=status.HTTP_200_OK,
        )
