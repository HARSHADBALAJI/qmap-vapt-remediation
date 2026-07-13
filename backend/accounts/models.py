from django.db import models
from django.contrib.auth.models import User

class UserProfile(models.Model):
    ROLES = (
        ('Super Admin', 'Super Admin'),
        ('HQ QA Manager', 'HQ QA Manager'),
        ('Internal QA Manager', 'Internal QA Manager'),
        ('Auditor', 'Auditor'),
        ('Auditee', 'Auditee'),
    )
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='profile')
    full_name = models.CharField(max_length=100, blank=True, null=True)
    phone_number = models.CharField(max_length=15, blank=True, null=True)
    profile_picture = models.ImageField(upload_to='profile_pics/', blank=True, null=True)
    role = models.CharField(max_length=20, choices=ROLES)
    unit_name = models.CharField(max_length=100, blank=True, null=True)
    failed_login_attempts = models.IntegerField(default=0)
    locked_until = models.DateTimeField(null=True, blank=True)
    last_failed_login = models.DateTimeField(null=True, blank=True)
    last_activity = models.DateTimeField(null=True, blank=True)

    def __str__(self):
        return f"{self.user.username} - {self.role}"

# ADDED FOR SUPER ADMIN MODULE
class Delegation(models.Model):
    STATUS_CHOICES = [
        ('active', 'Active'),
        ('expired', 'Expired'),
        ('cancelled', 'Cancelled'),
    ]
    delegator = models.ForeignKey(User, on_delete=models.CASCADE, related_name='delegations_given')
    delegate = models.ForeignKey(User, on_delete=models.CASCADE, related_name='delegations_received')
    start_date = models.DateField()
    end_date = models.DateField()
    auto_remove = models.BooleanField(default=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='active')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.delegator.profile.full_name} -> {self.delegate.profile.full_name}"

class Notification(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='notifications')
    message = models.TextField()
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Notif for {self.user.username} - {self.message[:20]}"

class PasswordHistory(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='password_history')
    password_hash = models.CharField(max_length=255)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "Password History"
        verbose_name_plural = "Password History"
        ordering = ['-created_at']

    def check_password(self, raw_password):
        from django.contrib.auth.hashers import check_password
        return check_password(raw_password, self.password_hash)

    def __str__(self):
        return f"Password for {self.user.email} @ {self.created_at}"


def save_password_history(user):
    """Save the user's current password hash and trim history to last 5."""
    PasswordHistory.objects.create(
        user=user,
        password_hash=user.password
    )
    HISTORY_LENGTH = 5
    entries = list(PasswordHistory.objects.filter(user=user).order_by('-created_at'))
    if len(entries) > HISTORY_LENGTH:
        for entry in entries[HISTORY_LENGTH:]:
            entry.delete()


class RegistrationWhitelist(models.Model):
    email = models.EmailField(unique=True, db_index=True)
    role = models.CharField(max_length=50)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "Registration Whitelist Entry"
        verbose_name_plural = "Registration Whitelist"

    def __str__(self):
        return f"{self.email} -> {self.role}"
