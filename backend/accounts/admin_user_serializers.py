from rest_framework import serializers
from django.contrib.auth.models import User
from .models import UserProfile, Delegation
from context_audit.models import UserContextProfile, BusinessUnit

# ADDED FOR SUPER ADMIN MODULE
class AdminUserListSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(source='profile.full_name', read_only=True)
    phone_number = serializers.CharField(source='profile.phone_number', read_only=True)
    role = serializers.CharField(source='profile.role', read_only=True)
    unit_name = serializers.CharField(source='profile.unit_name', read_only=True)
    is_active = serializers.BooleanField(read_only=True)
    date_joined = serializers.DateTimeField(read_only=True)
    last_login = serializers.DateTimeField(read_only=True)

    class Meta:
        model = User
        fields = ('id', 'full_name', 'email', 'phone_number', 'role', 'unit_name', 'is_active', 'date_joined', 'last_login')

# ADDED FOR SUPER ADMIN MODULE
class AdminUserCreateSerializer(serializers.Serializer):
    full_name = serializers.CharField(required=True)
    email = serializers.EmailField(required=True)
    phone_number = serializers.CharField(required=False, allow_blank=True, default='')
    role = serializers.CharField(required=True)
    password = serializers.CharField(required=True, write_only=True, trim_whitespace=False)
    is_active = serializers.BooleanField(default=True)
    unit_name = serializers.CharField(required=False, allow_blank=True, allow_null=True, default='')

    def validate_email(self, value):
        if User.objects.filter(email=value).exists():
            raise serializers.ValidationError("A user with this email already exists.")
        return value

    def validate_password(self, value):
        if value != value.strip():
            raise serializers.ValidationError("Password must not contain leading or trailing spaces.")
        email = self.initial_data.get('email', '')
        if value == email:
            raise serializers.ValidationError("Password must not match the email address.")
        from django.contrib.auth.password_validation import validate_password
        from django.core.exceptions import ValidationError
        try:
            validate_password(value)
        except ValidationError as e:
            raise serializers.ValidationError(' '.join(e.messages))
        return value

    def create(self, validated_data):
        full_name = validated_data.pop('full_name')
        phone_number = validated_data.pop('phone_number', '')
        role = validated_data.pop('role')
        is_active = validated_data.pop('is_active', True)
        password = validated_data.pop('password')
        email = validated_data['email']
        unit_name = validated_data.pop('unit_name', '')

        user = User.objects.create_user(
            username=email,
            email=email,
            password=password,
            is_active=is_active
        )
        UserProfile.objects.create(
            user=user,
            role=role,
            full_name=full_name,
            phone_number=phone_number,
            unit_name=unit_name
        )

        # Auto-create UserContextProfile based on role and unit
        self._create_context_profile(user, role, unit_name)

        from .models import save_password_history
        save_password_history(user)

        return user

    def _get_context_role(self, role):
        mapping = {
            'Super Admin': 'super_admin',
            'HQ QA Manager': 'hq_qa_manager',
            'Internal QA Manager': 'qms_coordinator',
            'Auditor': 'auditor',
            'Auditee': 'hod',
        }
        return mapping.get(role)

    def _resolve_unit(self, unit_name):
        if not (unit_name and unit_name.strip()):
            return None
        unit, _ = BusinessUnit.objects.get_or_create(
            name=unit_name.strip(),
            defaults={'unit_type': 'project'}
        )
        return unit

    def _create_context_profile(self, user, role, unit_name):
        if role == 'Super Admin':
            return

        context_role = self._get_context_role(role)
        unit = self._resolve_unit(unit_name)

        if context_role:
            UserContextProfile.objects.create(
                user=user,
                unit=unit,
                role=context_role
            )

# ADDED FOR SUPER ADMIN MODULE
class AdminUserUpdateSerializer(serializers.Serializer):
    full_name = serializers.CharField(required=False)
    phone_number = serializers.CharField(required=False, allow_blank=True)
    role = serializers.CharField(required=False)
    is_active = serializers.BooleanField(required=False)
    password = serializers.CharField(required=False, write_only=True, trim_whitespace=False)
    unit_name = serializers.CharField(required=False, allow_blank=True, allow_null=True)

    def validate_password(self, value):
        if value != value.strip():
            raise serializers.ValidationError("Password must not contain leading or trailing spaces.")
        user = self.instance
        if user and value == user.email:
            raise serializers.ValidationError("Password must not match the email address.")
        from django.contrib.auth.password_validation import validate_password
        from django.core.exceptions import ValidationError
        try:
            validate_password(value, user=user)
        except ValidationError as e:
            raise serializers.ValidationError(' '.join(e.messages))
        return value

    def update(self, instance, validated_data):
        profile = instance.profile
        profile_data = {}
        if 'full_name' in validated_data:
            profile_data['full_name'] = validated_data.pop('full_name')
        if 'phone_number' in validated_data:
            profile_data['phone_number'] = validated_data.pop('phone_number')
        if 'role' in validated_data:
            role = validated_data.pop('role')
            if role != profile.role:
                profile_data['role'] = role
        if 'is_active' in validated_data:
            instance.is_active = validated_data.pop('is_active')
        if 'password' in validated_data:
            instance.set_password(validated_data.pop('password'))
            from .models import save_password_history
            save_password_history(instance)
        if 'unit_name' in validated_data:
            unit_name = validated_data.pop('unit_name')
            if unit_name != (profile.unit_name or ''):
                profile_data['unit_name'] = unit_name

        instance.save()

        if profile_data:
            for attr, value in profile_data.items():
                setattr(profile, attr, value)
            profile.save()

        if 'role' in profile_data or 'unit_name' in profile_data:
            self._sync_context_profile(instance, profile_data.get('role', profile.role), profile_data.get('unit_name', profile.unit_name))

        return instance

    def _get_context_role(self, role):
        mapping = {
            'Super Admin': 'super_admin',
            'HQ QA Manager': 'hq_qa_manager',
            'Internal QA Manager': 'qms_coordinator',
            'Auditor': 'auditor',
            'Auditee': 'hod',
        }
        return mapping.get(role)

    def _resolve_unit(self, unit_name):
        if not (unit_name and unit_name.strip()):
            return None
        unit, _ = BusinessUnit.objects.get_or_create(
            name=unit_name.strip(),
            defaults={'unit_type': 'project'}
        )
        return unit

    def _sync_context_profile(self, user, role, unit_name):
        from context_audit.models import UserContextProfile

        if role == 'Super Admin':
            UserContextProfile.objects.filter(user=user).delete()
            return

        context_role = self._get_context_role(role)
        unit = self._resolve_unit(unit_name)

        # Replace all context profiles for this user with a fresh one
        UserContextProfile.objects.filter(user=user).delete()
        if context_role:
            UserContextProfile.objects.create(
                user=user,
                unit=unit,
                role=context_role
            )

# ADDED FOR SUPER ADMIN MODULE
class AdminResetPasswordSerializer(serializers.Serializer):
    new_password = serializers.CharField(required=True, trim_whitespace=False)

    def validate_new_password(self, value):
        if value != value.strip():
            raise serializers.ValidationError("Password must not contain leading or trailing spaces.")
        from django.contrib.auth.password_validation import validate_password
        from django.core.exceptions import ValidationError
        try:
            validate_password(value)
        except ValidationError as e:
            raise serializers.ValidationError(' '.join(e.messages))
        return value

# ADDED FOR SUPER ADMIN MODULE
class DelegationSerializer(serializers.ModelSerializer):
    delegator_name = serializers.CharField(source='delegator.profile.full_name', read_only=True)
    delegate_name = serializers.CharField(source='delegate.profile.full_name', read_only=True)
    delegator_email = serializers.EmailField(source='delegator.email', read_only=True)
    delegate_email = serializers.EmailField(source='delegate.email', read_only=True)
    delegator_role = serializers.CharField(source='delegator.profile.role', read_only=True)
    delegate_role = serializers.CharField(source='delegate.profile.role', read_only=True)

    class Meta:
        model = Delegation
        fields = '__all__'
        read_only_fields = ('created_at', 'updated_at')

    def validate(self, data):
        delegator = data.get('delegator')
        delegate = data.get('delegate')
        if delegator is not None and delegate is not None and delegator == delegate:
            raise serializers.ValidationError("User cannot delegate to themselves.")

        start = data.get('start_date')
        end = data.get('end_date')
        if end and start and end <= start:
            raise serializers.ValidationError("End date must be after start date.")

        if delegate is not None and not delegate.is_active:
            raise serializers.ValidationError("Delegate user must be active.")

        if delegator is not None and delegate is not None:
            reverse_exists = Delegation.objects.filter(
                delegator=delegate,
                delegate=delegator,
                status='active'
            ).exists()
            if reverse_exists:
                raise serializers.ValidationError("Circular delegation is not allowed.")

        if delegate is not None and start and end:
            overlapping = Delegation.objects.filter(
                delegate=delegate,
                status='active',
                start_date__lte=end,
                end_date__gte=start,
            )
            if self.instance:
                overlapping = overlapping.exclude(pk=self.instance.pk)
            if overlapping.exists():
                raise serializers.ValidationError(
                    "Delegate already has an active delegation during this period."
                )

        return data
