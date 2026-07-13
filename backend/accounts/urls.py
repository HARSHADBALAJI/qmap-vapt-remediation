from django.urls import path, include
from .views import (
    RegisterView, LoginView, LogoutView, ProfileView, ChangePasswordView,
    RequestPasswordResetEmail, ResetPasswordConfirm, AuditorListView, AuditeeListView,
    NotificationListView, CreateNotificationView, MarkNotificationReadView,
    ActiveDelegationsView, EndDelegationView, CaptchaChallengeView
)

urlpatterns = [
    path('register/', RegisterView.as_view(), name='register'),
    path('login/', LoginView.as_view(), name='login'),
    path('captcha-challenge/', CaptchaChallengeView.as_view(), name='captcha-challenge'),
    path('logout/', LogoutView.as_view(), name='logout'),
    path('profile/', ProfileView.as_view(), name='profile'),
    path('change-password/', ChangePasswordView.as_view(), name='change-password'),
    path('request-reset-email/', RequestPasswordResetEmail.as_view(), name='request-reset-email'),
    path('reset-password-confirm/', ResetPasswordConfirm.as_view(), name='reset-password-confirm'),
    path('auditors/', AuditorListView.as_view(), name='auditor-list'),
    path('auditees/', AuditeeListView.as_view(), name='auditee-list'),
    path('notifications/', NotificationListView.as_view(), name='notification-list'),
    path('notifications/create/', CreateNotificationView.as_view(), name='notification-create'),
    path('notifications/<int:pk>/read/', MarkNotificationReadView.as_view(), name='notification-read'),
    path('delegations/active/', ActiveDelegationsView.as_view(), name='active-delegations'),
    path('delegations/<int:pk>/end/', EndDelegationView.as_view(), name='end-delegation'),
]

# ADDED FOR SUPER ADMIN MODULE
urlpatterns += [
    path('', include('accounts.admin_user_urls')),
]
