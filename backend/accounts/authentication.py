from rest_framework.authentication import TokenAuthentication
from rest_framework.authentication import get_authorization_header
from rest_framework.exceptions import AuthenticationFailed
from django.conf import settings
from django.utils import timezone


class ExpiringTokenAuthentication(TokenAuthentication):
    def authenticate_credentials(self, key):
        user, token = super().authenticate_credentials(key)
        profile = user.profile
        now = timezone.now()
        timeout_minutes = getattr(settings, 'SESSION_INACTIVITY_TIMEOUT_MINUTES', 30)

        if profile.last_activity is not None:
            elapsed_seconds = (now - profile.last_activity).total_seconds()
            if elapsed_seconds > timeout_minutes * 60:
                token.delete()
                raise AuthenticationFailed('Token expired due to inactivity')

        profile.last_activity = now
        profile.save(update_fields=['last_activity'])

        return (user, token)
