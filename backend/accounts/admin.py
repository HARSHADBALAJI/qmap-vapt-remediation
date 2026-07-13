from django.contrib import admin
from .models import UserProfile, Delegation, Notification, RegistrationWhitelist

@admin.register(UserProfile)
class UserProfileAdmin(admin.ModelAdmin):
    list_display = ('user', 'full_name', 'role', 'unit_name')
    list_filter = ('role',)
    search_fields = ('user__email', 'full_name', 'unit_name')

@admin.register(Delegation)
class DelegationAdmin(admin.ModelAdmin):
    list_display = ('delegator', 'delegate', 'start_date', 'end_date', 'status')
    list_filter = ('status',)

@admin.register(Notification)
class NotificationAdmin(admin.ModelAdmin):
    list_display = ('user', 'is_read', 'created_at')
    list_filter = ('is_read',)

@admin.register(RegistrationWhitelist)
class RegistrationWhitelistAdmin(admin.ModelAdmin):
    list_display = ('email', 'role', 'created_at')
    list_filter = ('role',)
    search_fields = ('email',)
