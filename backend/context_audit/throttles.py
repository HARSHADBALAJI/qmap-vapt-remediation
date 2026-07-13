import logging

from rest_framework.throttling import SimpleRateThrottle

logger = logging.getLogger('context_audit')


class BusinessUnitCreateUserThrottle(SimpleRateThrottle):
    scope = 'create_business_unit_user'

    def get_cache_key(self, request, view):
        if request.user and request.user.is_authenticated:
            return f'bu_create_user_{request.user.pk}'
        return None

    def allow_request(self, request, view):
        allowed = super().allow_request(request, view)
        if not allowed:
            user_id = request.user.pk if request.user else 'anonymous'
            logger.warning(
                'Rate limit exceeded: user %s on POST /api/audit/units/ (scope: %s)',
                user_id, self.scope
            )
        return allowed


class BusinessUnitCreateIPThrottle(SimpleRateThrottle):
    scope = 'create_business_unit_ip'

    def get_cache_key(self, request, view):
        return self.get_ident(request)

    def allow_request(self, request, view):
        allowed = super().allow_request(request, view)
        if not allowed:
            ip = self.get_ident(request)
            logger.warning(
                'Rate limit exceeded: IP %s on POST /api/audit/units/ (scope: %s)',
                ip, self.scope
            )
        return allowed
