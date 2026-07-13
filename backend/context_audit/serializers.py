import re

from rest_framework import serializers
from .models import BusinessUnit, UserContextProfile, AuditPlan, AuditSlot, AuditReportMeta, Department, ProjectAssignment
from .sanitizer import sanitize_text, sanitize_json_value

# Allowlist pattern for BusinessUnit names (projects, HQ functions).
# Permits: letters, digits, spaces, and common business-name punctuation.
_BUSINESS_UNIT_NAME_RE = re.compile(
    r'^[a-zA-Z0-9\s\'\-.(),&\/:;_+#]+$'
)

class BusinessUnitSerializer(serializers.ModelSerializer):
    class Meta:
        model = BusinessUnit
        fields = '__all__'

    def validate_name(self, value):
        value = value.strip()
        if len(value) < 2:
            raise serializers.ValidationError(
                'Name must be at least 2 characters long.'
            )
        if len(value) > 255:
            raise serializers.ValidationError(
                'Name must not exceed 255 characters.'
            )
        if not _BUSINESS_UNIT_NAME_RE.match(value):
            allowed = 'letters, digits, spaces, and the following characters: \' - . ( ) , & / : ; _ # +'
            raise serializers.ValidationError(
                f'Name contains invalid characters. Only {allowed} are allowed.'
            )
        return value

    def validate_unit_type(self, value):
        valid = [c[0] for c in BusinessUnit.UNIT_TYPES]
        if value not in valid:
            raise serializers.ValidationError(
                f'Invalid unit type. Must be one of: {", ".join(valid)}.'
            )
        return value

    def to_representation(self, instance):
        data = super().to_representation(instance)
        if isinstance(data.get('name'), str):
            data['name'] = sanitize_text(data['name'])
        return data

class DepartmentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Department
        fields = '__all__'

class ProjectAssignmentSerializer(serializers.ModelSerializer):
    user_email = serializers.EmailField(source='user.email', read_only=True)
    unit_name = serializers.CharField(source='unit.name', read_only=True, allow_null=True)
    department_name = serializers.CharField(source='department.name', read_only=True, allow_null=True)

    class Meta:
        model = ProjectAssignment
        fields = ['id', 'user', 'user_email', 'unit', 'unit_name', 'department', 'department_name', 'role']

class UserContextProfileSerializer(serializers.ModelSerializer):
    unit_name = serializers.CharField(source='unit.name', read_only=True)
    user_name = serializers.CharField(source='user.username', read_only=True)
    class Meta:
        model = UserContextProfile
        fields = ['id', 'user', 'user_name', 'unit', 'unit_name', 'role']

class AuditReportMetaSerializer(serializers.ModelSerializer):
    class Meta:
        model = AuditReportMeta
        fields = '__all__'

    def to_internal_value(self, data):
        data = data.copy()
        for field_name, value in list(data.items()):
            if value is None:
                continue
            if isinstance(value, str):
                data[field_name] = sanitize_text(value)
            elif isinstance(value, (list, dict)):
                data[field_name] = sanitize_json_value(value)
        return super().to_internal_value(data)

class AuditSlotSerializer(serializers.ModelSerializer):
    business_unit_name = serializers.SerializerMethodField()
    report_meta_info = serializers.SerializerMethodField()

    class Meta:
        model = AuditSlot
        fields = '__all__'
    
    def get_business_unit_name(self, obj):
        return obj.business_unit.name if obj.business_unit else None
    
    def get_report_meta_info(self, obj):
        try:
            meta = obj.report_meta
            return {
                "is_preview_saved": meta.is_preview_saved,
                "is_sent_to_reviewer": meta.is_sent_to_reviewer,
                "reviewer_decision": meta.reviewer_decision
            }
        except AuditReportMeta.DoesNotExist:
            return None

    def to_internal_value(self, data):
        from rest_framework.serializers import ValidationError

        data = data.copy()
        for field_name, value in list(data.items()):
            if value is None:
                continue
            if isinstance(value, str):
                sanitized = sanitize_text(value)
                data[field_name] = sanitized
            elif isinstance(value, (list, dict)):
                sanitized = sanitize_json_value(value)
                data[field_name] = sanitized
                if field_name == 'auditor' and isinstance(sanitized, list):
                    max_len = AuditSlot._meta.get_field('lead_auditor').max_length
                    for item in sanitized:
                        if isinstance(item, str) and len(item) > max_len:
                            raise ValidationError({
                                field_name: [
                                    f'Each auditor name must be at most {max_len} characters.'
                                ]
                            })
        return super().to_internal_value(data)

class AuditSlotListSerializer(serializers.ModelSerializer):
    """Lite version for list views (Schedule) to skip heavy JSON fields."""
    business_unit_name = serializers.SerializerMethodField()
    sent_to_auditee = serializers.SerializerMethodField()
    sent_to_auditee_m5 = serializers.SerializerMethodField()
    report_meta_info = serializers.SerializerMethodField()

    class Meta:
        model = AuditSlot
        exclude = ('execution_data',)

    def to_representation(self, instance):
        data = super().to_representation(instance)
        for field_name, value in list(data.items()):
            if value is None:
                continue
            if isinstance(value, str):
                data[field_name] = sanitize_text(value)
            elif isinstance(value, (list, dict)):
                data[field_name] = sanitize_json_value(value)
        return data

    def get_business_unit_name(self, obj):
        return obj.business_unit.name if obj.business_unit else None

    def get_sent_to_auditee(self, obj):
        # Avoid triggering a lazy load of a potentially massive deferred field in list view
        if hasattr(obj, '_deferred_fields') and 'execution_data' in obj._deferred_fields:
            return False
        ed = obj.execution_data or {}
        return ed.get('sentToAuditee', False)
    
    def get_sent_to_auditee_m5(self, obj):
        if hasattr(obj, '_deferred_fields') and 'execution_data' in obj._deferred_fields:
            return False
        ed = obj.execution_data or {}
        return ed.get('sentToAuditeeModule5', False)
    
    def get_report_meta_info(self, obj):
        try:
            meta = obj.report_meta
            return {
                "is_preview_saved": meta.is_preview_saved,
                "is_sent_to_reviewer": meta.is_sent_to_reviewer,
                "reviewer_decision": meta.reviewer_decision
            }
        except AuditReportMeta.DoesNotExist:
            return None

class BusinessUnitLookupField(serializers.RelatedField):
    def get_queryset(self):
        return BusinessUnit.objects.all()

    def to_internal_value(self, data):
        if not data:
            return None
        
        # Try ID first, then name
        try:
            return BusinessUnit.objects.get(id=int(data))
        except (ValueError, TypeError):
            pass
        except BusinessUnit.DoesNotExist:
            raise serializers.ValidationError(f"BusinessUnit with id={data} not found.")
        
        # If int conversion failed, data is a string (name)
        
        # Treat as name — must already exist (created by Super Admin)
        name = str(data).strip()
        if not name:
            return None
        
        try:
            return BusinessUnit.objects.get(name__iexact=name)
        except BusinessUnit.DoesNotExist:
            raise serializers.ValidationError(
                f"Project '{name}' does not exist. Only projects created by Super Admin can be used."
            )

    def to_representation(self, value):
        return value.id

class AuditPlanSerializer(serializers.ModelSerializer):
    created_by_name = serializers.SerializerMethodField()
    business_units = BusinessUnitLookupField(many=True, required=False)
    business_unit_details = BusinessUnitSerializer(source='business_units', many=True, read_only=True)

    class Meta:
        model = AuditPlan
        fields = (
            'id', 'audit_type', 'projects', 'departments', 'hq_functions', 
            'audit_months', 'business_units', 'business_unit_details', 'created_at', 'created_by_name'
        )
        read_only_fields = ('created_at', 'created_by_name')

    def get_created_by_name(self, obj):
        profile = getattr(obj.created_by, 'profile', None)
        if profile and profile.full_name:
            return profile.full_name
        return obj.created_by.email.split('@')[0]

    def create(self, validated_data):
        user = self.context['request'].user
        # Extract many-to-many field if present in validated_data
        b_units = validated_data.pop('business_units', [])
        plan = AuditPlan.objects.create(created_by=user, **validated_data)
        if b_units:
            plan.business_units.set(b_units)
        return plan
