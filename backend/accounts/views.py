from django.conf import settings
from django.contrib.auth import get_user_model
from django.db import transaction, IntegrityError, OperationalError, ProgrammingError
from django.middleware.csrf import get_token
from rest_framework import status
from rest_framework.exceptions import AuthenticationFailed, ValidationError
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import InvalidToken, TokenError
from rest_framework_simplejwt.serializers import TokenRefreshSerializer
from rest_framework_simplejwt.tokens import RefreshToken
from .authentication import enforce_csrf
from .serializers import (
    CustomTokenObtainPairSerializer,
    DoctorListSerializer,
    RegisterSerializer,
    UserMeSerializer,
    UserProfileUpdateSerializer,
)

User = get_user_model()


def _set_jwt_cookies(response, access_token=None, refresh_token=None):
    cookie_path = settings.SIMPLE_JWT.get('AUTH_COOKIE_PATH', '/')
    cookie_domain = settings.SIMPLE_JWT.get('AUTH_COOKIE_DOMAIN', None)
    cookie_secure = settings.SIMPLE_JWT['AUTH_COOKIE_SECURE']
    cookie_httponly = settings.SIMPLE_JWT['AUTH_COOKIE_HTTP_ONLY']
    cookie_samesite = settings.SIMPLE_JWT['AUTH_COOKIE_SAMESITE']

    if access_token is not None:
        response.set_cookie(
            key=settings.SIMPLE_JWT['AUTH_COOKIE'],
            value=str(access_token),
            max_age=int(settings.SIMPLE_JWT['ACCESS_TOKEN_LIFETIME'].total_seconds()),
            path=cookie_path,
            domain=cookie_domain,
            secure=cookie_secure,
            httponly=cookie_httponly,
            samesite=cookie_samesite,
        )
    if refresh_token is not None:
        response.set_cookie(
            key=settings.SIMPLE_JWT['AUTH_COOKIE_REFRESH'],
            value=str(refresh_token),
            max_age=int(settings.SIMPLE_JWT['REFRESH_TOKEN_LIFETIME'].total_seconds()),
            path=cookie_path,
            domain=cookie_domain,
            secure=cookie_secure,
            httponly=cookie_httponly,
            samesite=cookie_samesite,
        )


def _clear_jwt_cookies(response):
    cookie_path = settings.SIMPLE_JWT.get('AUTH_COOKIE_PATH', '/')
    cookie_domain = settings.SIMPLE_JWT.get('AUTH_COOKIE_DOMAIN', None)
    cookie_samesite = settings.SIMPLE_JWT['AUTH_COOKIE_SAMESITE']
    response.delete_cookie(
        settings.SIMPLE_JWT['AUTH_COOKIE'],
        path=cookie_path,
        domain=cookie_domain,
        samesite=cookie_samesite,
    )
    response.delete_cookie(
        settings.SIMPLE_JWT['AUTH_COOKIE_REFRESH'],
        path=cookie_path,
        domain=cookie_domain,
        samesite=cookie_samesite,
    )


class CSRFTokenView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        token = get_token(request)
        return Response({"csrfToken": token}, status=status.HTTP_200_OK)


class CurrentUserView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = User.objects.select_related('doctor_profile').get(pk=request.user.pk)
        get_token(request)
        return Response(UserMeSerializer(user).data, status=status.HTTP_200_OK)

    def patch(self, request):
        forbidden = {'role', 'email', 'is_staff', 'is_superuser', 'google_sub'}
        if any(field in request.data for field in forbidden):
            return Response(
                {"detail": "You are not permitted to modify protected account fields."},
                status=status.HTTP_403_FORBIDDEN,
            )

        user = User.objects.select_related('doctor_profile').get(pk=request.user.pk)
        serializer = UserProfileUpdateSerializer(user, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(UserMeSerializer(user).data, status=status.HTTP_200_OK)


class DoctorListView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        doctors = (
            User.objects.filter(role='doctor', is_active=True)
            .select_related('doctor_profile')
            .order_by('id')
        )
        specialty = request.query_params.get('specialty')
        if specialty:
            doctors = doctors.filter(
                doctor_profile__specialty_polyclinic__icontains=specialty.strip()
            )
        serializer = DoctorListSerializer(doctors, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)


class RegisterView(APIView):
    permission_classes = [AllowAny]
    throttle_scope = 'auth'

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        if serializer.is_valid():
            try:
                with transaction.atomic():
                    user = serializer.save()
                    refresh = RefreshToken.for_user(user)
                    get_token(request)

                    response = Response(
                        {
                            "message": "User registered successfully.",
                            "user": UserMeSerializer(user).data,
                            "role": user.role,
                        },
                        status=status.HTTP_201_CREATED,
                    )
                    _set_jwt_cookies(
                        response,
                        access_token=refresh.access_token,
                        refresh_token=refresh,
                    )
                    return response

            except IntegrityError:
                return Response(
                    {"email": ["A user with this email already exists."]},
                    status=status.HTTP_400_BAD_REQUEST,
                )

        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class LoginView(APIView):
    permission_classes = [AllowAny]
    throttle_scope = 'auth'

    def post(self, request):
        serializer = CustomTokenObtainPairSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        user = User.objects.select_related('doctor_profile').get(pk=serializer.user.pk)
        access_token = serializer.validated_data.get('access')
        refresh_token = serializer.validated_data.get('refresh')
        get_token(request)

        response = Response(
            {
                "message": "Logged in successfully.",
                "user": UserMeSerializer(user).data,
                "role": user.role,
            },
            status=status.HTTP_200_OK,
        )
        _set_jwt_cookies(response, access_token=access_token, refresh_token=refresh_token)
        return response


class CookieTokenRefreshView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        enforce_csrf(request)

        refresh_token = request.COOKIES.get(settings.SIMPLE_JWT['AUTH_COOKIE_REFRESH'])
        if not refresh_token:
            return Response(
                {"detail": "Refresh token not provided."},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        serializer = TokenRefreshSerializer(data={"refresh": refresh_token})
        try:
            serializer.is_valid(raise_exception=True)
        except (TokenError, InvalidToken, AuthenticationFailed, ValidationError, User.DoesNotExist):
            return Response(
                {"detail": "Invalid or expired refresh token."},
                status=status.HTTP_401_UNAUTHORIZED,
            )
        except (OperationalError, ProgrammingError):
            return Response(
                {"detail": "Token refresh service unavailable pending database migrations."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        access_token = serializer.validated_data.get('access')
        new_refresh_token = serializer.validated_data.get('refresh')

        response = Response(
            {"message": "Token refreshed successfully."},
            status=status.HTTP_200_OK,
        )
        _set_jwt_cookies(response, access_token=access_token, refresh_token=new_refresh_token)
        return response


class LogoutView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        if (
            settings.SIMPLE_JWT['AUTH_COOKIE'] in request.COOKIES
            or settings.SIMPLE_JWT['AUTH_COOKIE_REFRESH'] in request.COOKIES
        ):
            enforce_csrf(request)

        refresh_token = request.COOKIES.get(settings.SIMPLE_JWT['AUTH_COOKIE_REFRESH'])
        token_blacklisted = False
        blacklist_pending_migrations = False

        if refresh_token and 'rest_framework_simplejwt.token_blacklist' in settings.INSTALLED_APPS:
            try:
                token = RefreshToken(refresh_token)
                token.blacklist()
                token_blacklisted = True
            except (TokenError, InvalidToken):
                pass
            except (OperationalError, ProgrammingError):
                blacklist_pending_migrations = True

        if blacklist_pending_migrations:
            payload = {
                "message": "Session cookies cleared, but refresh token was not blacklisted because token blacklist migrations have not been applied.",
                "token_blacklisted": False,
            }
        else:
            payload = {
                "message": "Successfully logged out.",
                "token_blacklisted": token_blacklisted,
            }

        response = Response(payload, status=status.HTTP_200_OK)
        _clear_jwt_cookies(response)
        return response
