from django.conf import settings
from rest_framework import exceptions
from rest_framework.authentication import CSRFCheck
from rest_framework.exceptions import AuthenticationFailed
from rest_framework_simplejwt.authentication import JWTAuthentication
from rest_framework_simplejwt.exceptions import InvalidToken, TokenError


def enforce_csrf(request):
    """
    Enforce Django CSRF validation for cookie-based authentication.
    """
    def dummy_get_response(req):
        return None

    check = CSRFCheck(dummy_get_response)
    # Populates request.META['CSRF_COOKIE'], which is checked in process_view()
    check.process_request(request)
    reason = check.process_view(request, None, (), {})
    if reason:
        raise exceptions.PermissionDenied(f'CSRF Failed: {reason}')


class CookieJWTAuthentication(JWTAuthentication):
    def authenticate(self, request):
        header = self.get_header(request)
        used_cookie = False

        # Check if token is in Authorization header first
        if header is not None:
            raw_token = self.get_raw_token(header)
        else:
            # Otherwise read access token from HttpOnly cookie
            raw_token = request.COOKIES.get(settings.SIMPLE_JWT['AUTH_COOKIE'])
            used_cookie = bool(raw_token)

        if not raw_token:
            return None

        try:
            validated_token = self.get_validated_token(raw_token)
            user = self.get_user(validated_token)
        except (InvalidToken, TokenError, AuthenticationFailed):
            # Return None so AllowAny endpoints remain accessible with stale cookies,
            # while protected endpoints still reject unauthenticated requests with 401.
            return None

        if used_cookie:
            enforce_csrf(request)

        return user, validated_token
