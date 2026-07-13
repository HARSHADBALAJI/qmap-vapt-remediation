from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    AuditPlanViewSet, AuditSlotViewSet, BusinessUnitViewSet,
    UserContextProfileViewSet, DepartmentViewSet,
    HqFunctionReadOnlyViewSet, HqProjectReadOnlyViewSet,
    ProjectAssignmentViewSet
)

router = DefaultRouter()
router.register(r'plans', AuditPlanViewSet, basename='audit-plan')
router.register(r'slots', AuditSlotViewSet, basename='audit-slot')
router.register(r'units', BusinessUnitViewSet, basename='business-unit')
router.register(r'profiles', UserContextProfileViewSet, basename='user-profile')
router.register(r'departments', DepartmentViewSet, basename='department')
router.register(r'hq-functions', HqFunctionReadOnlyViewSet, basename='hq-function')
router.register(r'hq-projects', HqProjectReadOnlyViewSet, basename='hq-project')
router.register(r'assignments', ProjectAssignmentViewSet, basename='project-assignment')

urlpatterns = [
    path('', include(router.urls)),
]
