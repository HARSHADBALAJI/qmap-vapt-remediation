import os
import re
from urllib.parse import parse_qs, urlencode
from django.shortcuts import redirect


class SecurityHeadersMiddleware:
    """
    Adds cache-control and security headers to all responses
    (excluding static/media files which should cache normally).

    Cache-Control: prevents browsers from caching dynamic/authenticated content.
    Pragma: HTTP/1.0 backward-compatible cache prevention.
    Expires: sets a past date so content is always considered stale.
    Permissions-Policy: restricts browser API access for defense in depth.
    Strict-Transport-Security: added when IS_BEHIND_TLS_PROXY=true.
    """

    def __init__(self, get_response):
        self.get_response = get_response
        self._behind_tls = os.environ.get('IS_BEHIND_TLS_PROXY', 'false').lower() == 'true'

    def __call__(self, request):
        response = self.get_response(request)

        # Allow normal caching for static/media files
        path = request.path
        if path.startswith('/static/') or path.startswith('/media/'):
            return response

        # Cache-control: prevent browser caching
        response['Cache-Control'] = 'no-store, no-cache, must-revalidate, private'
        response['Pragma'] = 'no-cache'
        response['Expires'] = '0'

        # Permissions-Policy: disable all unnecessary browser features
        if 'Permissions-Policy' not in response:
            response['Permissions-Policy'] = (
                'geolocation=(), camera=(), microphone=(), '
                'payment=(), usb=(), '
                'accelerometer=(), gyroscope=(), magnetometer=(), '
                'display-capture=(), midi=(), '
                'serial=(), hid=(), bluetooth=(), '
                'clipboard-read=(), clipboard-write=(), '
                'browsing-topics=(), xr-spatial-tracking=(), '
                'fullscreen=(self)'
            )

        # Cross-Origin-Embedder-Policy: enable cross-origin isolation
        # credentialless loads cross-origin resources without credentials
        # instead of blocking them (unlike require-corp), preserving
        # functionality with CDN resources.
        if 'Cross-Origin-Embedder-Policy' not in response:
            response['Cross-Origin-Embedder-Policy'] = 'credentialless'

        # Referrer-Policy: minimize leakage of sensitive URL parameters
        # (such as password reset uid/token).  strict-origin-when-cross-origin
        # sends the full URL as referrer only on same-origin requests; on
        # cross-origin requests only the origin is sent (no path/query).
        if 'Referrer-Policy' not in response:
            response['Referrer-Policy'] = 'strict-origin-when-cross-origin'

        # HSTS: only when deployed behind a TLS-terminating proxy
        if self._behind_tls and 'Strict-Transport-Security' not in response:
            response['Strict-Transport-Security'] = 'max-age=63072000; includeSubDomains; preload'

        return response


class AdminLoginNextSanitizerMiddleware:
    """
    Validates the `next` parameter on /admin/login/ to prevent
    Form Action Hijacking and Open Redirect.

    Strictly requires `next` to be an absolute internal path starting
    with '/' and NOT starting with '//'.

    - GET:  redirects to a clean URL (/admin/login/) if `next` is invalid.
    - POST: replaces the invalid `next` in request.POST with '' so the
            admin LoginView's get_redirect_url() falls back to the
            default safe redirect (/admin/).
    """

    def __init__(self, get_response):
        self.get_response = get_response

    @staticmethod
    def _is_unsafe(val):
        if not val:
            return False
        stripped = val.strip()
        if not stripped:
            return True
        if not stripped.startswith('/'):
            return True
        if stripped.startswith('//'):
            return True
        if '\r' in stripped or '\n' in stripped:
            return True
        # Detect CRLF at any encoding depth: %0d, %250d, %25250d, etc.
        if re.search(r'%(?:25)*0[daA]', val, re.IGNORECASE):
            return True
        return False

    def __call__(self, request):
        path = request.path

        # --- Strips invalid `next` from query string (affects GET + POST) ---
        if path == '/admin/login/' and 'next' in request.META.get('QUERY_STRING', ''):
            qs = request.META.get('QUERY_STRING', '')
            params = parse_qs(qs)
            next_vals = params.pop('next', [])
            if next_vals:
                val = next_vals[0]
                if self._is_unsafe(val):
                    request.META['QUERY_STRING'] = (
                        urlencode(params, doseq=True) if params else ''
                    )
                    if request.method == 'GET':
                        clean = request.path
                        if request.META['QUERY_STRING']:
                            clean += '?' + request.META['QUERY_STRING']
                        return redirect(clean)
                else:
                    # Valid next — put it back
                    params['next'] = next_vals
            else:
                # next was empty in QS, leave removed
                pass

        # --- Sanitises `next` in POST body ---
        if (
            request.method == 'POST'
            and path == '/admin/login/'
            and request.META.get('CONTENT_TYPE', '').startswith(
                'application/x-www-form-urlencoded'
            )
        ):
            _ = request.POST  # trigger lazy parse
            if 'next' in request.POST:
                val = request.POST['next']
                if self._is_unsafe(val):
                    copy = request.POST.copy()
                    copy['next'] = ''
                    request.POST = copy

        return self.get_response(request)
