import os
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from accounts.models import DoctorProfile

User = get_user_model()


class Command(BaseCommand):
    help = 'Creates an initial doctor account when INITIAL_DOCTOR_EMAIL and INITIAL_DOCTOR_PASSWORD are set.'

    def handle(self, *args, **options):
        email = os.environ.get('INITIAL_DOCTOR_EMAIL', '').strip().lower()
        password = os.environ.get('INITIAL_DOCTOR_PASSWORD', '').strip()
        first_name = os.environ.get('INITIAL_DOCTOR_FIRST_NAME', 'Fatih').strip()
        last_name = os.environ.get('INITIAL_DOCTOR_LAST_NAME', 'Omer').strip()
        specialty = os.environ.get('INITIAL_DOCTOR_SPECIALTY', 'Dahiliye Uzmanı').strip()

        if not email or not password:
            self.stdout.write('INITIAL_DOCTOR_EMAIL/PASSWORD not set; skipping initial doctor creation.')
            return

        user, created = User.objects.get_or_create(
            email=email,
            defaults={
                'first_name': first_name,
                'last_name': last_name,
                'role': 'doctor',
                'is_staff': True,
                'is_superuser': True,
            },
        )
        if created:
            user.set_password(password)
            user.save()
            self.stdout.write(self.style.SUCCESS(f'Created initial doctor account: {email}'))
        else:
            self.stdout.write(f'Doctor account already exists: {email}')

        DoctorProfile.objects.get_or_create(
            user=user,
            defaults={'specialty_polyclinic': specialty},
        )
