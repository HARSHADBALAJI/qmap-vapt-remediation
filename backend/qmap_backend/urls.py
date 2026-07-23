"""
URL configuration for qmap_backend project.

The `urlpatterns` list routes URLs to views. For more information please see:
    https://docs.djangoproject.com/en/5.2/topics/http/urls/
Examples:
Function views
    1. Add an import:  from my_app import views
    2. Add a URL to urlpatterns:  path('', views.home, name='home')
Class-based views
    1. Add an import:  from other_app.views import Home
    2. Add a URL to urlpatterns:  path('', Home.as_view(), name='home')
Including another URLconf
    1. Import the include() function: from django.urls import include, path
    2. Add a URL to urlpatterns:  path('blog/', include('blog.urls'))
"""
from django.contrib import admin
from django.urls import path, include, re_path
from django.conf import settings
from django.conf.urls.static import static
from django.views.generic import TemplateView
from django.http import JsonResponse, Http404


def server_error(request):
    return JsonResponse({'detail': 'An unexpected error occurred.'}, status=500)


def not_found(request, exception):
    return JsonResponse({'detail': 'Not found.'}, status=404)


handler500 = server_error
handler404 = not_found

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/', include('accounts.urls')),
    path('api/audit/', include('context_audit.urls')),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
    urlpatterns += static(settings.STATIC_URL, document_root=settings.STATIC_ROOT)

# Catch-all must be the absolute last route.
# API paths that don't match any explicit pattern must return 404,
# not fall through to the SPA TemplateView (which would 500 on missing template).
def spa_catch_all(request, **kwargs):
    if request.path.startswith('/api/') or request.path.startswith('/api'):
        raise Http404
    return TemplateView.as_view(template_name='index.html')(request, **kwargs)

urlpatterns += [
    re_path(r'^.*$', spa_catch_all),
]
