from django.utils.cache import patch_cache_control


def private_api(get_response):
    """Keep invite-authorized data and auth tokens out of shared browser caches."""
    def middleware(request):
        response = get_response(request)
        if request.path.startswith("/api/"):
            patch_cache_control(response, private=True, no_store=True)
        return response

    return middleware
