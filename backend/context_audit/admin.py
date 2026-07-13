from django.contrib import admin
from .models import BusinessUnit, UserContextProfile, Department, AuditPlan, AuditSlot, AuditFinding, AuditReportMeta

@admin.register(BusinessUnit)
class BusinessUnitAdmin(admin.ModelAdmin):
    list_display = ('name', 'unit_type')
    list_filter = ('unit_type',)
    search_fields = ('name',)

@admin.register(UserContextProfile)
class UserContextProfileAdmin(admin.ModelAdmin):
    list_display = ('user', 'role', 'unit')
    list_filter = ('role',)
    search_fields = ('user__email',)

@admin.register(Department)
class DepartmentAdmin(admin.ModelAdmin):
    list_display = ('name',)
    search_fields = ('name',)

@admin.register(AuditPlan)
class AuditPlanAdmin(admin.ModelAdmin):
    list_display = ('audit_type', 'created_by', 'created_at')
    list_filter = ('audit_type',)

@admin.register(AuditSlot)
class AuditSlotAdmin(admin.ModelAdmin):
    list_display = ('unit_name', 'month', 'year', 'status', 'audit_type')
    list_filter = ('status', 'audit_type', 'month')

@admin.register(AuditFinding)
class AuditFindingAdmin(admin.ModelAdmin):
    list_display = ('audit_slot', 'category', 'status')
    list_filter = ('status', 'category')

@admin.register(AuditReportMeta)
class AuditReportMetaAdmin(admin.ModelAdmin):
    list_display = ('audit_slot', 'document_number', 'is_preview_saved')
