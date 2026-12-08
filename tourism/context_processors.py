from django.conf import settings


def feature_flags(request):
    """Exposes feature flags and mode configuration to all Django templates."""
    return {
        'FEATURE_FLAGS': getattr(settings, 'FEATURE_FLAGS', {}),
        'MINOR_PROJECT_MODE': getattr(settings, 'MINOR_PROJECT_MODE', False),
    }
