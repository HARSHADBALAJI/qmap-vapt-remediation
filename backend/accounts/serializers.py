from rest_framework import serializers
from django.contrib.auth.models import User
from .models import UserProfile
from rest_framework.validators import UniqueValidator

class UserSerializer(serializers.ModelSerializer):
    role = serializers.CharField(source='profile.role')
    full_name = serializers.CharField(source='profile.full_name', required=False)
    phone_number = serializers.CharField(source='profile.phone_number', required=False)
    profile_picture = serializers.ImageField(source='profile.profile_picture', required=False)
    unit_name = serializers.CharField(source='profile.unit_name', required=False)

    class Meta:
        model = User
        fields = ('id', 'username', 'email', 'role', 'full_name', 'phone_number', 'profile_picture', 'unit_name')

class RegisterSerializer(serializers.ModelSerializer):
    email = serializers.EmailField(
        required=True,
        validators=[UniqueValidator(queryset=User.objects.all(), message="A user with this email already exists.")]
    )
    # Role is now automatically determined from email mapping, not user input
    full_name = serializers.CharField(required=True)
    phone_number = serializers.CharField(required=False)

    unit_name = serializers.CharField(required=False, allow_blank=True, allow_null=True)

    class Meta:
        model = User
        fields = ('password', 'email', 'full_name', 'phone_number', 'unit_name')
        extra_kwargs = {
            'password': {'write_only': True}
        }

    def validate_password(self, value):
        stripped = value.strip()
        if stripped != value:
            raise serializers.ValidationError("Password must not contain leading or trailing spaces.")
        from django.contrib.auth.password_validation import validate_password
        from django.core.exceptions import ValidationError
        try:
            validate_password(value)
        except ValidationError as e:
            raise serializers.ValidationError(' '.join(e.messages))
        return value

    def validate(self, data):
        from .models import RegistrationWhitelist
        email = data.get('email')
        clean_email = email.strip().lower()

        # Priority order: first matching entry wins
        # Entries inserted in priority order, but explicitly sort for safety
        ROLE_PRIORITY = ['Super Admin', 'HQ QA Manager', 'Internal QA Manager', 'Auditor', 'Auditee']
        entries = RegistrationWhitelist.objects.filter(email__iexact=clean_email)
        entry = None
        for role in ROLE_PRIORITY:
            entry = entries.filter(role=role).first()
            if entry:
                break

        if not entry:
            raise serializers.ValidationError({
                "email": "This email is not authorized for QMAP. Please contact your administrator."
            })

        data['role'] = entry.role
        return data

    def create(self, validated_data):
        role = validated_data.pop('role')
        full_name = validated_data.pop('full_name')
        unit_name = validated_data.pop('unit_name', '')
        phone_number = validated_data.get('phone_number', '')
        email = validated_data['email']
        user = User.objects.create_user(
            username=email,
            email=email,
            password=validated_data['password']
        )
        UserProfile.objects.create(user=user, role=role, full_name=full_name, phone_number=phone_number, unit_name=unit_name)
        from .models import save_password_history
        save_password_history(user)
        return user

class ChangePasswordSerializer(serializers.Serializer):
    email = serializers.EmailField(required=False) # For forgot password flow
    old_password = serializers.CharField(required=True, trim_whitespace=False)
    new_password = serializers.CharField(required=True, trim_whitespace=False)
    confirm_password = serializers.CharField(required=True, trim_whitespace=False)

    def validate_old_password(self, value):
        if value != value.strip():
            raise serializers.ValidationError("Current password must not contain leading or trailing spaces.")
        return value

    def validate_new_password(self, value):
        if value != value.strip():
            raise serializers.ValidationError("Password must not contain leading or trailing spaces.")
        return value

    def validate_confirm_password(self, value):
        return value.strip()

    def validate(self, data):
        if data['new_password'] != data['confirm_password']:
            raise serializers.ValidationError({"confirm_password": "Passwords do not match."})
        return data

class UpdateProfileSerializer(serializers.ModelSerializer):
    email = serializers.EmailField(read_only=True)
    full_name = serializers.CharField(source='profile.full_name', required=False)
    role = serializers.CharField(source='profile.role', read_only=True)
    phone_number = serializers.CharField(source='profile.phone_number', required=False)
    profile_picture = serializers.ImageField(source='profile.profile_picture', required=False)

    class Meta:
        model = User
        fields = ('email', 'full_name', 'role', 'phone_number', 'profile_picture')

    def update(self, instance, validated_data):
        profile_data = validated_data.pop('profile', {})
        full_name = profile_data.get('full_name')
        phone_number = profile_data.get('phone_number')
        profile_picture = profile_data.get('profile_picture')

        profile = instance.profile
        if full_name:
            profile.full_name = full_name
        if phone_number:
            profile.phone_number = phone_number
        if profile_picture:
            profile.profile_picture = profile_picture
        profile.save()

        return instance

from .models import Notification
class NotificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Notification
        fields = '__all__'
