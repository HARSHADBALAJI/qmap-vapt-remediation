from datetime import date
from django.db import models 
from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.exceptions import ValidationError
from django.contrib.auth.models import User
from .models import UserProfile, Delegation, Notification
from .permissions import IsSuperAdmin
from .admin_user_serializers import (
    AdminUserListSerializer,
    AdminUserCreateSerializer,
    AdminUserUpdateSerializer,
    AdminResetPasswordSerializer,
    DelegationSerializer,
)

# ADDED FOR SUPER ADMIN MODULE
class AdminUserListCreateView(generics.ListCreateAPIView):
    permission_classes = (permissions.IsAuthenticated, IsSuperAdmin)

    def get_serializer_class(self):
        if self.request.method == 'POST':
            return AdminUserCreateSerializer
        return AdminUserListSerializer

    def get_queryset(self):
        return User.objects.filter(profile__isnull=False).select_related('profile').order_by('-date_joined')

    def list(self, request, *args, **kwargs):
        queryset = self.get_queryset()
        serializer = AdminUserListSerializer(queryset, many=True)
        return Response(serializer.data)

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        output = AdminUserListSerializer(user)
        return Response(output.data, status=status.HTTP_201_CREATED)

# ADDED FOR SUPER ADMIN MODULE
class AdminUserDetailView(generics.RetrieveUpdateDestroyAPIView):
    permission_classes = (permissions.IsAuthenticated, IsSuperAdmin)
    queryset = User.objects.filter(profile__isnull=False).select_related('profile')

    def get_serializer_class(self):
        if self.request.method in ('PATCH', 'PUT'):
            return AdminUserUpdateSerializer
        return AdminUserListSerializer

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop('partial', False)
        instance = self.get_object()
        # Block disabling a user who has active delegations
        if request.data.get('is_active') is False:
            active_delegations = Delegation.objects.filter(
                models.Q(delegator=instance) | models.Q(delegate=instance),
                status='active',
                end_date__gte=date.today()
            )
            if active_delegations.exists():
                return Response(
                    {'message': 'Cannot disable user with active delegations. Revoke or wait for delegations to expire first.'},
                    status=status.HTTP_409_CONFLICT
                )
        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        self.perform_update(serializer)
        # Invalidate auth tokens when disabling
        if request.data.get('is_active') is False:
            from rest_framework.authtoken.models import Token
            Token.objects.filter(user=instance).delete()
        return Response(serializer.data)

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        active_delegations = Delegation.objects.filter(
            models.Q(delegator=instance) | models.Q(delegate=instance),
            status='active',
            end_date__gte=date.today()
        )
        if active_delegations.exists():
            return Response(
                {'message': 'Cannot delete user with active delegations. Cancel or wait for delegations to expire first.'},
                status=status.HTTP_409_CONFLICT
            )
        return super().destroy(request, *args, **kwargs)

    def perform_destroy(self, instance):
        try:
            instance.profile.delete()
        except UserProfile.DoesNotExist:
            pass
        instance.delete()
    

# ADDED FOR SUPER ADMIN MODULE
class AdminUserResetPasswordView(APIView):
    permission_classes = (permissions.IsAuthenticated, IsSuperAdmin)

    def post(self, request, pk):
        try:
            user = User.objects.get(pk=pk)
        except User.DoesNotExist:
            return Response({'message': 'User not found'}, status=status.HTTP_404_NOT_FOUND)

        serializer = AdminResetPasswordSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        new_password = serializer.validated_data['new_password']

        from django.contrib.auth.password_validation import validate_password
        from django.core.exceptions import ValidationError
        try:
            validate_password(new_password, user=user)
        except ValidationError as e:
            return Response({'new_password': e.messages}, status=status.HTTP_400_BAD_REQUEST)

        user.set_password(new_password)
        user.save()

        from .models import save_password_history
        save_password_history(user)

        from rest_framework.authtoken.models import Token
        Token.objects.filter(user=user).delete()

        return Response({'message': 'Password reset successfully. User will need to log in again.'}, status=status.HTTP_200_OK)

# ADDED FOR SUPER ADMIN MODULE
class DelegationListCreateView(generics.ListCreateAPIView):
    permission_classes = (permissions.IsAuthenticated, IsSuperAdmin)
    serializer_class = DelegationSerializer

    def get_queryset(self):
        self._auto_expire_delegations()
        queryset =  Delegation.objects.all().select_related('delegator__profile', 'delegate__profile').order_by('-created_at')
        user_id = self.request.query_params.get('user_id')
        if user_id is not None:
            try:
                user_id = int(user_id)
            except (ValueError, TypeError, OverflowError):
                raise ValidationError({'user_id': 'Must be a valid integer.'})
            if user_id <= 0 or user_id > 2147483647:
                raise ValidationError({'user_id': 'Must be a positive integer.'})
            queryset = queryset.filter(models.Q(delegator_id=user_id) | models.Q(delegate_id=user_id))
        return queryset
    def perform_create(self, serializer):
        delegation = serializer.save()
        Notification.objects.create(
            user=delegation.delegate,
            message=f"You have been assigned as a delegate by {delegation.delegator.profile.full_name or delegation.delegator.email} (role: {delegation.delegator.profile.role}) from {delegation.start_date} to {delegation.end_date}."
        )
    def _auto_expire_delegations(self):
        today = date.today()
        expired = Delegation.objects.filter(
            end_date__lt=today,
            status='active'
        )
        for del_item in expired:
            delegator_name = del_item.delegator.profile.full_name or del_item.delegator.email
            if del_item.auto_remove:
                Notification.objects.create(
                    user=del_item.delegate,
                    message=f"Your delegation from {delegator_name} (role: {del_item.delegator.profile.role}) has ended as of {del_item.end_date}."
                )
                del_item.delete()
            else:
                del_item.status = 'expired'
                del_item.save(update_fields=['status'])
                Notification.objects.create(
                    user=del_item.delegate,
                    message=f"Your delegation from {delegator_name} (role: {del_item.delegator.profile.role}) has ended as of {del_item.end_date}. Period: {del_item.start_date} to {del_item.end_date}."
                )

# ADDED FOR SUPER ADMIN MODULE
class DelegationDetailView(generics.RetrieveUpdateDestroyAPIView):
    permission_classes = (permissions.IsAuthenticated, IsSuperAdmin)
    serializer_class = DelegationSerializer

    def get_queryset(self):
        self._auto_expire_delegations()
        return Delegation.objects.all().select_related('delegator__profile', 'delegate__profile')

    def perform_update(self, serializer):
        instance = serializer.save()
        if instance.status == 'expired' and 'status' in serializer.validated_data:
            delegator_name = instance.delegator.profile.full_name or instance.delegator.email
            Notification.objects.create(
                user=instance.delegate,
                message=f"Your delegation from {delegator_name} (role: {instance.delegator.profile.role}) has been ended. Period: {instance.start_date} to {instance.end_date}."
            )
    
    def perform_destroy(self, instance):
        delegator_name = instance.delegator.profile.full_name or instance.delegator.email
        Notification.objects.create(
            user=instance.delegate,
            message=f"Your delegation from {delegator_name} (role: {instance.delegator.profile.role}) has been revoked. Period: {instance.start_date} to {instance.end_date}."
        )
        instance.delete()
    def _auto_expire_delegations(self):
        today = date.today()
        expired = Delegation.objects.filter(
            end_date__lt=today,
            status='active'
        )
        for del_item in expired:
            delegator_name = del_item.delegator.profile.full_name or del_item.delegator.email
            if del_item.auto_remove:
                Notification.objects.create(
                    user=del_item.delegate,
                    message=f"Your delegation from {delegator_name} (role: {del_item.delegator.profile.role}) has ended as of {del_item.end_date}."
                )
                del_item.delete()
            else:
                del_item.status = 'expired'
                del_item.save(update_fields=['status'])
                Notification.objects.create(
                    user=del_item.delegate,
                    message=f"Your delegation from {delegator_name} (role: {del_item.delegator.profile.role}) has ended as of {del_item.end_date}. Period: {del_item.start_date} to {del_item.end_date}."
                )
