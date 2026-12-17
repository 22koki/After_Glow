from django.conf import settings
from django.conf.urls.static import static
from django.http import FileResponse, JsonResponse
from django.urls import include, path

urlpatterns = [
    path("api/health/", lambda request: JsonResponse({"status": "ok", "app": "Afterglow"})),
    path("api/", include("afterglow.urls")),
]

# Serve just the public site in development. Never mount the project root or MEDIA_ROOT.
if settings.DEBUG:
    public = settings.BASE_DIR.parent / "frontend"
    urlpatterns += [
        path("", lambda request: FileResponse((public / "index.html").open("rb"))),
    ] + static("/", document_root=public)
