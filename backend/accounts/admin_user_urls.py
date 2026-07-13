from django.urls import path
from .admin_user_views import (
    AdminUserListCreateView,
    AdminUserDetailView,
    AdminUserResetPasswordView,
    DelegationListCreateView,
    DelegationDetailView,
)

# ADDED FOR SUPER ADMIN MODULE
urlpatterns = [
    path('superadmin/users/', AdminUserListCreateView.as_view(), name='superadmin-user-list'),
    path('superadmin/users/<int:pk>/', AdminUserDetailView.as_view(), name='superadmin-user-detail'),
    path('superadmin/users/<int:pk>/reset-password/', AdminUserResetPasswordView.as_view(), name='superadmin-user-reset-password'),
    path('superadmin/delegations/', DelegationListCreateView.as_view(), name='superadmin-delegation-list'),
    path('superadmin/delegations/<int:pk>/', DelegationDetailView.as_view(), name='superadmin-delegation-detail'),
]
