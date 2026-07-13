from rest_framework import permissions

def _get_role(request):
    if not request.user.is_authenticated:
        return None
    if not hasattr(request.user, 'profile'):
        return None
    return request.user.profile.role

class IsSuperAdmin(permissions.BasePermission):
    def has_permission(self, request, view):
        return _get_role(request) == 'Super Admin'

class IsHQManager(permissions.BasePermission):
    def has_permission(self, request, view):
        return _get_role(request) == 'HQ QA Manager'

class IsInternalQAManager(permissions.BasePermission):
    def has_permission(self, request, view):
        return _get_role(request) == 'Internal QA Manager'

class IsAuditor(permissions.BasePermission):
    def has_permission(self, request, view):
        return _get_role(request) == 'Auditor'

class IsAuditee(permissions.BasePermission):
    def has_permission(self, request, view):
        return _get_role(request) == 'Auditee'

class IsQAOrInternalManager(permissions.BasePermission):
    def has_permission(self, request, view):
        role = _get_role(request)
        return role in ('Super Admin', 'HQ QA Manager', 'Internal QA Manager', 'Auditor')

class CanViewPersonnel(permissions.BasePermission):
    """Allow access to personnel lists only for users who need it.
    
    Denies Auditees and unauthenticated users.
    """
    def has_permission(self, request, view):
        role = _get_role(request)
        return role in ('Super Admin', 'HQ QA Manager', 'Internal QA Manager', 'Auditor')
