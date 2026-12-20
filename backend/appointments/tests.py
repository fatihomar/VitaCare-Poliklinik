from datetime import timedelta

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.urls import reverse
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from accounts.models import DoctorProfile
from appointments.models import Appointment

User = get_user_model()


class AppointmentWorkflowAndSecurityTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.password = "StrongPass1!"
        self.login_url = reverse("auth_login")
        self.appointments_url = "/api/appointments/"
        self.slots_url = "/api/appointments/available-slots/"

        self.doctor1 = User.objects.create_user(
            email="doc1@example.com",
            password=self.password,
            first_name="Ahmet",
            last_name="Yilmaz",
            role="doctor",
        )
        DoctorProfile.objects.create(user=self.doctor1, specialty_polyclinic="Dahiliye")

        self.doctor2 = User.objects.create_user(
            email="doc2@example.com",
            password=self.password,
            first_name="Ayse",
            last_name="Demir",
            role="doctor",
        )
        DoctorProfile.objects.create(user=self.doctor2, specialty_polyclinic="Kardiyoloji")

        self.patient1 = User.objects.create_user(
            email="pat1@example.com",
            password=self.password,
            first_name="Can",
            last_name="Ozturk",
            role="patient",
        )
        self.patient2 = User.objects.create_user(
            email="pat2@example.com",
            password=self.password,
            first_name="Elif",
            last_name="Sahin",
            role="patient",
        )

        self.future_date = (timezone.localdate() + timedelta(days=5)).isoformat()
        self.past_date = (timezone.localdate() - timedelta(days=2)).isoformat()

    def _login(self, email):
        cache.clear()
        res = self.client.post(
            self.login_url,
            {"email": email, "password": self.password},
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)

    def test_booking_rejects_non_doctor_user(self):
        self._login(self.patient1.email)
        res = self.client.post(
            self.appointments_url,
            {
                "doctor": self.patient2.id,
                "category": "Dahiliye",
                "appointment_date": self.future_date,
                "appointment_time": "10:00",
            },
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("doctor", res.data)

    def test_booking_rejects_past_date(self):
        self._login(self.patient1.email)
        res = self.client.post(
            self.appointments_url,
            {
                "doctor": self.doctor1.id,
                "category": "Dahiliye",
                "appointment_date": self.past_date,
                "appointment_time": "10:00",
            },
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_double_booking_prevented_and_cancelled_slot_rebookable(self):
        self._login(self.patient1.email)
        create_res = self.client.post(
            self.appointments_url,
            {
                "doctor": self.doctor1.id,
                "category": "Dahiliye",
                "appointment_date": self.future_date,
                "appointment_time": "10:00",
                "notes": "Bas agrisi sikayeti",
            },
            format="json",
        )
        self.assertEqual(create_res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(create_res.data["notes"], "Bas agrisi sikayeti")
        self.assertEqual(create_res.data["patient"], self.patient1.id)
        appt_id = create_res.data["id"]

        # Second patient tries to book same doctor + date + time -> rejected
        self._login(self.patient2.email)
        conflict_res = self.client.post(
            self.appointments_url,
            {
                "doctor": self.doctor1.id,
                "category": "Dahiliye",
                "appointment_date": self.future_date,
                "appointment_time": "10:00",
            },
            format="json",
        )
        self.assertEqual(conflict_res.status_code, status.HTTP_400_BAD_REQUEST)

        # Patient 1 cancels appointment -> slot becomes bookable again
        self._login(self.patient1.email)
        cancel_res = self.client.post(f"{self.appointments_url}{appt_id}/cancel/")
        self.assertEqual(cancel_res.status_code, status.HTTP_200_OK)
        self.assertEqual(cancel_res.data["status"], "Cancelled")

        # Patient 2 can now book the freed slot
        self._login(self.patient2.email)
        rebook_res = self.client.post(
            self.appointments_url,
            {
                "doctor": self.doctor1.id,
                "category": "Dahiliye",
                "appointment_date": self.future_date,
                "appointment_time": "10:00",
            },
            format="json",
        )
        self.assertEqual(rebook_res.status_code, status.HTTP_201_CREATED)

    def test_patient_privacy_and_role_permissions(self):
        self._login(self.patient1.email)
        created = self.client.post(
            self.appointments_url,
            {
                "doctor": self.doctor1.id,
                "category": "Dahiliye",
                "appointment_date": self.future_date,
                "appointment_time": "11:00",
            },
            format="json",
        ).data
        appt_id = created["id"]

        # Patient can update notes on own Pending appointment
        notes_patch = self.client.patch(
            f"{self.appointments_url}{appt_id}/",
            {"notes": "Guncellenmis sikayet notu"},
            format="json",
        )
        self.assertEqual(notes_patch.status_code, status.HTTP_200_OK)
        self.assertEqual(notes_patch.data["notes"], "Guncellenmis sikayet notu")

        # Patient cannot change doctor or set Confirmed
        bad_patch = self.client.patch(
            f"{self.appointments_url}{appt_id}/",
            {"doctor": self.doctor2.id, "status": "Confirmed"},
            format="json",
        )
        self.assertEqual(bad_patch.status_code, status.HTTP_400_BAD_REQUEST)

        # Patient cannot hard-delete
        del_res = self.client.delete(f"{self.appointments_url}{appt_id}/")
        self.assertEqual(del_res.status_code, status.HTTP_403_FORBIDDEN)

        # Patient 2 cannot list, view, patch, or cancel Patient 1's appointment
        self._login(self.patient2.email)
        list_res = self.client.get(self.appointments_url)
        self.assertEqual(list_res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(list_res.data), 0)

        self.assertEqual(
            self.client.get(f"{self.appointments_url}{appt_id}/").status_code,
            status.HTTP_404_NOT_FOUND,
        )
        self.assertEqual(
            self.client.post(f"{self.appointments_url}{appt_id}/cancel/").status_code,
            status.HTTP_404_NOT_FOUND,
        )

    def test_doctor_scoping_and_status_transitions(self):
        self._login(self.patient1.email)
        appt_id = self.client.post(
            self.appointments_url,
            {
                "doctor": self.doctor1.id,
                "category": "Dahiliye",
                "appointment_date": self.future_date,
                "appointment_time": "14:00",
            },
            format="json",
        ).data["id"]

        # Doctor 2 cannot view or update Doctor 1's appointment
        self._login(self.doctor2.email)
        self.assertEqual(len(self.client.get(self.appointments_url).data), 0)
        self.assertEqual(
            self.client.patch(
                f"{self.appointments_url}{appt_id}/",
                {"status": "Confirmed"},
                format="json",
            ).status_code,
            status.HTTP_404_NOT_FOUND,
        )

        # Doctor 1 confirms then completes appointment
        self._login(self.doctor1.email)
        confirm_res = self.client.patch(
            f"{self.appointments_url}{appt_id}/",
            {"status": "Confirmed"},
            format="json",
        )
        self.assertEqual(confirm_res.status_code, status.HTTP_200_OK)
        self.assertEqual(confirm_res.data["status"], "Confirmed")

        complete_res = self.client.patch(
            f"{self.appointments_url}{appt_id}/",
            {"status": "Completed"},
            format="json",
        )
        self.assertEqual(complete_res.status_code, status.HTTP_200_OK)

        # Completed appointment cannot be cancelled or reverted
        invalid_transition = self.client.patch(
            f"{self.appointments_url}{appt_id}/",
            {"status": "Cancelled"},
            format="json",
        )
        self.assertEqual(invalid_transition.status_code, status.HTTP_400_BAD_REQUEST)

    def test_invalid_date_query_returns_400_not_500(self):
        self._login(self.doctor1.email)
        res = self.client.get(f"{self.appointments_url}?date=not-a-date")
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("date", res.data)

    def test_available_slots_excludes_booked_and_rejects_invalid_params(self):
        Appointment.objects.create(
            patient=self.patient1,
            patient_name="Can Ozturk",
            doctor=self.doctor1,
            appointment_date=self.future_date,
            appointment_time="10:00",
            category="Dahiliye",
            status="Confirmed",
        )
        self._login(self.patient2.email)

        res = self.client.get(f"{self.slots_url}?doctor={self.doctor1.id}&date={self.future_date}")
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertIn("10:00", res.data["booked_slots"])
        self.assertNotIn("10:00", res.data["available_slots"])
        self.assertIn("09:00", res.data["available_slots"])

        # Past date rejected with 400
        past_res = self.client.get(f"{self.slots_url}?doctor={self.doctor1.id}&date={self.past_date}")
        self.assertEqual(past_res.status_code, status.HTTP_400_BAD_REQUEST)

        # Non-doctor rejected with 400
        bad_doc = self.client.get(f"{self.slots_url}?doctor={self.patient1.id}&date={self.future_date}")
        self.assertEqual(bad_doc.status_code, status.HTTP_400_BAD_REQUEST)
