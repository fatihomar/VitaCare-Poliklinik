import re
from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers
from rest_framework.exceptions import AuthenticationFailed
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

User = get_user_model()


def format_user_display_name(user):
    full = f"{user.first_name} {user.last_name}".strip()
    if full:
        return full
    local_part = user.email.split('@')[0] if user.email else 'User'
    return local_part.replace('.', ' ').replace('_', ' ').title()


class UserMeSerializer(serializers.ModelSerializer):
    full_name = serializers.SerializerMethodField()
    specialty_polyclinic = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = (
            'id',
            'email',
            'first_name',
            'last_name',
            'full_name',
            'role',
            'specialty_polyclinic',
        )
        read_only_fields = fields

    def get_full_name(self, obj):
        return format_user_display_name(obj)

    def get_specialty_polyclinic(self, obj):
        profile = getattr(obj, 'doctor_profile', None)
        return profile.specialty_polyclinic if profile else None


class UserProfileUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ('first_name', 'last_name')

    def validate_first_name(self, value):
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError("First name cannot be blank.")
        return cleaned

    def validate_last_name(self, value):
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError("Last name cannot be blank.")
        return cleaned


class DoctorListSerializer(serializers.ModelSerializer):
    full_name = serializers.SerializerMethodField()
    specialty_polyclinic = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ('id', 'first_name', 'last_name', 'full_name', 'specialty_polyclinic')
        read_only_fields = fields

    def get_full_name(self, obj):
        name = format_user_display_name(obj)
        return name if name.lower().startswith('dr.') else f"Dr. {name}"

    def get_specialty_polyclinic(self, obj):
        profile = getattr(obj, 'doctor_profile', None)
        return profile.specialty_polyclinic if profile else 'Genel Poliklinik'


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, required=True, style={'input_type': 'password'})

    class Meta:
        model = User
        fields = ('email', 'password', 'first_name', 'last_name')
        extra_kwargs = {
            'first_name': {'required': True},
            'last_name': {'required': True},
        }

    def validate_email(self, value):
        normalized = value.strip().lower()
        if User.objects.filter(email__iexact=normalized).exists():
            raise serializers.ValidationError("A user with this email already exists.")
        return normalized

    def validate_first_name(self, value):
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError("First name cannot be blank.")
        return cleaned

    def validate_last_name(self, value):
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError("Last name cannot be blank.")
        return cleaned

    def validate(self, attrs):
        password = attrs.get('password', '')
        errors = []
        if len(password) < 8:
            errors.append("Password must be at least 8 characters long.")
        if not re.search(r'[A-Z]', password):
            errors.append("Password must contain at least one uppercase letter.")
        if not re.search(r'[a-z]', password):
            errors.append("Password must contain at least one lowercase letter.")
        if not re.search(r'[0-9]', password):
            errors.append("Password must contain at least one number.")
        if not re.search(r'[!@#$%^&*(),.?":{}|<>]', password):
            errors.append("Password must contain at least one special character.")

        if errors:
            raise serializers.ValidationError({"password": errors})

        temp_user = User(
            email=attrs.get('email', ''),
            first_name=attrs.get('first_name', ''),
            last_name=attrs.get('last_name', ''),
        )
        try:
            validate_password(password, user=temp_user)
        except DjangoValidationError as exc:
            raise serializers.ValidationError({"password": list(exc.messages)})

        return attrs

    def create(self, validated_data):
        return User.objects.create_user(
            email=validated_data['email'],
            password=validated_data['password'],
            first_name=validated_data.get('first_name', ''),
            last_name=validated_data.get('last_name', ''),
            role='patient',
        )


class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    def validate(self, attrs):
        if 'email' in attrs and isinstance(attrs['email'], str):
            attrs = dict(attrs)
            attrs['email'] = attrs['email'].strip().lower()
        try:
            data = super().validate(attrs)
        except Exception:
            # Generic 401 message to prevent user enumeration
            raise AuthenticationFailed(
                "Invalid credentials provided. Please check your email and password."
            )

        data['email'] = self.user.email
        data['role'] = getattr(self.user, 'role', 'patient')
        return data
