from datetime import timedelta
from unittest.mock import patch

from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.hashers import check_password, get_hasher, identify_hasher, make_password
from django.core.cache import cache
from django.db import OperationalError
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APIClient, APITestCase
from rest_framework_simplejwt.tokens import AccessToken, RefreshToken

from accounts.models import DoctorProfile

User = get_user_model()


class AuthenticationAndSecurityTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.password = "StrongPass1!"
        self.doctor_user = User.objects.create_user(
            email="doctor.test@example.com",
            password=self.password,
            first_name="Ali",
            last_name="Kaya",
            role="doctor",
        )
        DoctorProfile.objects.create(user=self.doctor_user, specialty_polyclinic="Kardiyoloji")

        self.patient_user = User.objects.create_user(
            email="patient.test@example.com",
            password=self.password,
            first_name="Zeynep",
            last_name="Aydin",
            role="patient",
        )

        self.csrf_url = reverse("auth_csrf")
        self.me_url = reverse("auth_me")
        self.doctors_url = reverse("accounts_doctors")
        self.register_url = reverse("auth_register")
        self.login_url = reverse("auth_login")
        self.refresh_url = reverse("token_refresh")
        self.logout_url = reverse("auth_logout")
        self.protected_url = "/api/appointments/"

    def test_argon2_password_hasher_loaded_and_working(self):
        hasher = get_hasher("default")
        self.assertEqual(hasher.algorithm, "argon2")
        encoded = make_password(self.password)
        self.assertTrue(encoded.startswith("argon2$"))
        self.assertEqual(identify_hasher(encoded).algorithm, "argon2")
        self.assertTrue(check_password(self.password, encoded))

    def test_register_sets_httponly_cookies_and_hides_tokens_from_json(self):
        response = self.client.post(
            self.register_url,
            {
                "email": "New.Patient@Example.com",
                "password": self.password,
                "first_name": "Deniz",
                "last_name": "Yilmaz",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertNotIn("access", response.data)
        self.assertNotIn("refresh", response.data)
        self.assertEqual(response.data["role"], "patient")
        self.assertIn(settings.SIMPLE_JWT["AUTH_COOKIE"], response.cookies)
        self.assertIn(settings.SIMPLE_JWT["AUTH_COOKIE_REFRESH"], response.cookies)
        self.assertTrue(response.cookies[settings.SIMPLE_JWT["AUTH_COOKIE"]]["httponly"])
        self.assertTrue(response.cookies[settings.SIMPLE_JWT["AUTH_COOKIE_REFRESH"]]["httponly"])

        created = User.objects.get(email="new.patient@example.com")
        self.assertEqual(created.role, "patient")
        self.assertTrue(created.password.startswith("argon2$"))

        # Case-insensitive duplicate registration must fail
        dup = self.client.post(
            self.register_url,
            {
                "email": "new.patient@example.com",
                "password": self.password,
                "first_name": "Deniz",
                "last_name": "Yilmaz",
            },
            format="json",
        )
        self.assertEqual(dup.status_code, status.HTTP_400_BAD_REQUEST)

    def test_register_rejects_password_similar_to_user_attributes(self):
        response = self.client.post(
            self.register_url,
            {
                "email": "selim.demir@example.com",
                "password": "Selim12!",
                "first_name": "Selim",
                "last_name": "Demir",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("password", response.data)

    def test_login_sets_cookies_hides_tokens_and_rejects_bad_credentials_with_401(self):
        bad_res = self.client.post(
            self.login_url,
            {"email": self.doctor_user.email, "password": "WrongPassword1!"},
            format="json",
        )
        self.assertEqual(bad_res.status_code, status.HTTP_401_UNAUTHORIZED)

        response = self.client.post(
            self.login_url,
            {"email": self.doctor_user.email, "password": self.password},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertNotIn("access", response.data)
        self.assertNotIn("refresh", response.data)
        self.assertEqual(response.data["role"], "doctor")
        self.assertNotIn("password", response.data["user"])

        me_res = self.client.get(self.me_url)
        self.assertEqual(me_res.status_code, status.HTTP_200_OK)
        self.assertEqual(me_res.data["email"], self.doctor_user.email)
        self.assertEqual(me_res.data["specialty_polyclinic"], "Kardiyoloji")

    def test_doctors_endpoint_lists_only_active_doctors_without_sensitive_data(self):
        res = self.client.get(self.doctors_url)
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res.data), 1)
        self.assertEqual(res.data[0]["id"], self.doctor_user.id)
        self.assertEqual(res.data[0]["specialty_polyclinic"], "Kardiyoloji")
        self.assertNotIn("password", res.data[0])
        self.assertNotIn("email", res.data[0])

    def test_refresh_token_from_httponly_cookie_and_rotation(self):
        login_res = self.client.post(
            self.login_url,
            {"email": self.doctor_user.email, "password": self.password},
            format="json",
        )
        self.assertEqual(login_res.status_code, status.HTTP_200_OK)
        old_refresh = login_res.cookies[settings.SIMPLE_JWT["AUTH_COOKIE_REFRESH"]].value

        refresh_res = self.client.post(self.refresh_url)
        self.assertEqual(refresh_res.status_code, status.HTTP_200_OK)
        self.assertNotIn("refresh", refresh_res.data)
        self.assertNotIn("access", refresh_res.data)
        new_refresh = refresh_res.cookies[settings.SIMPLE_JWT["AUTH_COOKIE_REFRESH"]].value
        self.assertNotEqual(old_refresh, new_refresh)

        # Reusing rotated old refresh token must fail
        self.client.cookies[settings.SIMPLE_JWT["AUTH_COOKIE_REFRESH"]] = old_refresh
        reused = self.client.post(self.refresh_url)
        self.assertEqual(reused.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_expired_and_invalid_access_token_behavior(self):
        self.assertEqual(self.client.get(self.me_url).status_code, status.HTTP_401_UNAUTHORIZED)

        expired = AccessToken.for_user(self.doctor_user)
        expired.set_exp(lifetime=timedelta(seconds=-10))
        self.client.cookies[settings.SIMPLE_JWT["AUTH_COOKIE"]] = str(expired)

        denied = self.client.get(self.protected_url)
        self.assertEqual(denied.status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertNotIn("expired", str(denied.data).lower())

        # AllowAny login still works with expired cookie
        login_res = self.client.post(
            self.login_url,
            {"email": self.doctor_user.email, "password": self.password},
            format="json",
        )
        self.assertEqual(login_res.status_code, status.HTTP_200_OK)

    def test_csrf_protection_enforced_for_cookie_authenticated_unsafe_requests(self):
        csrf_client = APIClient(enforce_csrf_checks=True)

        # Fetch CSRF cookie
        csrf_res = csrf_client.get(self.csrf_url)
        self.assertEqual(csrf_res.status_code, status.HTTP_200_OK)
        csrf_token = csrf_res.cookies["csrftoken"].value

        # Login to get HttpOnly cookies
        login_res = csrf_client.post(
            self.login_url,
            {"email": self.patient_user.email, "password": self.password},
            format="json",
            HTTP_X_CSRFTOKEN=csrf_token,
        )
        self.assertEqual(login_res.status_code, status.HTTP_200_OK)
        csrf_token = csrf_client.cookies["csrftoken"].value

        # Safe GET works with cookie
        self.assertEqual(csrf_client.get(self.me_url).status_code, status.HTTP_200_OK)

        # Unsafe POST without X-CSRFToken header MUST be rejected with 403
        no_csrf_refresh = csrf_client.post(self.refresh_url)
        self.assertEqual(no_csrf_refresh.status_code, status.HTTP_403_FORBIDDEN)

        no_csrf_logout = csrf_client.post(self.logout_url)
        self.assertEqual(no_csrf_logout.status_code, status.HTTP_403_FORBIDDEN)

        # Unsafe POST with valid X-CSRFToken succeeds
        with_csrf_refresh = csrf_client.post(self.refresh_url, HTTP_X_CSRFTOKEN=csrf_token)
        self.assertEqual(with_csrf_refresh.status_code, status.HTTP_200_OK)

        with_csrf_logout = csrf_client.post(self.logout_url, HTTP_X_CSRFTOKEN=csrf_token)
        self.assertEqual(with_csrf_logout.status_code, status.HTTP_200_OK)

    def test_logout_blacklists_token_clears_cookies_and_allows_relogin(self):
        login_res = self.client.post(
            self.login_url,
            {"email": self.doctor_user.email, "password": self.password},
            format="json",
        )
        refresh_before = login_res.cookies[settings.SIMPLE_JWT["AUTH_COOKIE_REFRESH"]].value

        logout_res = self.client.post(self.logout_url)
        self.assertEqual(logout_res.status_code, status.HTTP_200_OK)
        self.assertTrue(logout_res.data["token_blacklisted"])
        self.assertEqual(logout_res.cookies[settings.SIMPLE_JWT["AUTH_COOKIE"]].value, "")
        self.assertEqual(logout_res.cookies[settings.SIMPLE_JWT["AUTH_COOKIE_REFRESH"]].value, "")

        self.assertEqual(self.client.get(self.me_url).status_code, status.HTTP_401_UNAUTHORIZED)

        self.client.cookies[settings.SIMPLE_JWT["AUTH_COOKIE_REFRESH"]] = refresh_before
        self.assertEqual(self.client.post(self.refresh_url).status_code, status.HTTP_401_UNAUTHORIZED)

        relogin = self.client.post(
            self.login_url,
            {"email": self.doctor_user.email, "password": self.password},
            format="json",
        )
        self.assertEqual(relogin.status_code, status.HTTP_200_OK)

    def test_logout_does_not_claim_blacklisted_when_tables_missing(self):
        self.client.post(
            self.login_url,
            {"email": self.doctor_user.email, "password": self.password},
            format="json",
        )
        with patch.object(RefreshToken, "blacklist", side_effect=OperationalError("no such table")):
            logout_res = self.client.post(self.logout_url)
        self.assertEqual(logout_res.status_code, status.HTTP_200_OK)
        self.assertFalse(logout_res.data["token_blacklisted"])

    def test_patch_me_updates_name_and_blocks_role_escalation(self):
        self.client.post(
            self.login_url,
            {"email": self.patient_user.email, "password": self.password},
            format="json",
        )
        # Attempt role escalation -> 403
        bad = self.client.patch(self.me_url, {"role": "doctor"}, format="json")
        self.assertEqual(bad.status_code, status.HTTP_403_FORBIDDEN)

        # Legitimate profile update -> 200
        ok = self.client.patch(
            self.me_url,
            {"first_name": "Zeynep Nur", "last_name": "Aydin"},
            format="json",
        )
        self.assertEqual(ok.status_code, status.HTTP_200_OK)
        self.assertEqual(ok.data["first_name"], "Zeynep Nur")
        self.assertEqual(ok.data["role"], "patient")
