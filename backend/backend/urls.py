from django.conf import settings
from django.contrib import admin
from django.http import HttpResponse, JsonResponse
from django.urls import include, path, re_path
from accounts.views import DoctorListView


def health_check(_request):
    return JsonResponse({"status": "ok"})


def serve_spa_index(_request):
    index_path = settings.FRONTEND_DIST_DIR / 'index.html'
    return HttpResponse(index_path.read_text(encoding='utf-8'), content_type='text/html; charset=utf-8')


urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/health/', health_check, name='health_check'),
    path('api/auth/', include('accounts.urls')),
    path('api/accounts/doctors/', DoctorListView.as_view(), name='accounts_doctors'),
    path('api/appointments/', include('appointments.urls')),
]

if (settings.FRONTEND_DIST_DIR / 'index.html').is_file():
    urlpatterns += [
        re_path(r'^(?!api/|admin/|static/).*$', serve_spa_index, name='spa_index'),
    ]
