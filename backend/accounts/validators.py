import re
from django.core.exceptions import ValidationError
from django.utils.translation import gettext as _


class ComplexityValidator:
    """Validates password meets character class requirements."""

    def __init__(self, require_upper=True, require_lower=True,
                 require_digit=True, require_special=True):
        self.require_upper = require_upper
        self.require_lower = require_lower
        self.require_digit = require_digit
        self.require_special = require_special

    def validate(self, password, user=None):
        if self.require_upper and not re.search(r'[A-Z]', password):
            raise ValidationError(
                _('Password must contain at least one uppercase letter (A-Z).'),
                code='password_missing_upper',
            )
        if self.require_lower and not re.search(r'[a-z]', password):
            raise ValidationError(
                _('Password must contain at least one lowercase letter (a-z).'),
                code='password_missing_lower',
            )
        if self.require_digit and not re.search(r'\d', password):
            raise ValidationError(
                _('Password must contain at least one digit (0-9).'),
                code='password_missing_digit',
            )
        if self.require_special and not re.search(r'[!@#$%^&*(),.?":{}|<>~`_\-+=\[\]\\;\'/]', password):
            raise ValidationError(
                _('Password must contain at least one special character.'),
                code='password_missing_special',
            )

    def get_help_text(self):
        parts = []
        if self.require_upper:
            parts.append('uppercase letter')
        if self.require_lower:
            parts.append('lowercase letter')
        if self.require_digit:
            parts.append('digit')
        if self.require_special:
            parts.append('special character')
        return _('Password must contain %(classes)s.') % {'classes': ', '.join(parts)}


class PasswordHistoryValidator:
    """Validates password is not one of the last N passwords."""

    def __init__(self, history_length=5):
        self.history_length = history_length

    def validate(self, password, user=None):
        if user is None or not user.pk:
            return
        from .models import PasswordHistory
        recent = PasswordHistory.objects.filter(user=user).order_by('-created_at')[:self.history_length]
        for entry in recent:
            if entry.check_password(password):
                raise ValidationError(
                    _('You have used this password recently. Please choose a different password.'),
                    code='password_recently_used',
                )

    def get_help_text(self):
        return _('Your password cannot be one of your last %d passwords.') % self.history_length


class MaxLengthValidator:
    """Validates password does not exceed maximum length."""

    def __init__(self, max_length=128):
        self.max_length = max_length

    def validate(self, password, user=None):
        if len(password) > self.max_length:
            raise ValidationError(
                _('Password must be at most %(max_length)d characters long.') % {'max_length': self.max_length},
                code='password_too_long',
            )

    def get_help_text(self):
        return _('Password must be at most %d characters long.') % self.max_length
