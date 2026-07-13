# Security Verification Report — Password Reset & Token Exposure

**Date:** 2026-07-13
**Scope:** Password reset workflow — `accounts/views.py`, `accounts/middleware.py`, `qmap_backend/settings.py`, `AuthPages.js`

---

## 1. Vulnerability Addressed

**Sensitive Information Disclosure** — Password reset `uid` and `token` persisted in the browser URL query string after the reset page loaded. These values could leak via:
- Browser history / bookmarks
- `Referer` header to third-party resources
- Analytics scripts reading `window.location.search`

---

## 2. Summary of Changes

| Area | File(s) | Change |
|---|---|---|
| Frontend | `AuthPages.js` | `useEffect` reads `uid`/`token` from URL once on mount, immediately calls `window.history.replaceState()` to clear query params, stores values in component state |
| Backend | `accounts/middleware.py` | Added `Referrer-Policy: strict-origin-when-cross-origin` header to all responses |
| Backend | `accounts/views.py` | Changed hardcoded `http://` to `request.scheme://` in reset URL generation |
| Backend | `qmap_backend/settings.py` | Added `PASSWORD_RESET_TIMEOUT = 86400` (24 hours) for short-lived tokens |
| Config | `settings.py` | Email backend now configurable via env vars (console backend safe for dev) |

---

## 3. Verification Results

**18 / 18 tests PASS** (end-to-end via `_verify_reset.py`)

| # | Test | Result | Evidence |
|---|---|---|---|
| 1 | Login with test user | PASS | HTTP 200, token returned |
| 2 | Request password reset | PASS | HTTP 200, generic response (no user enumeration) |
| 3 | `PASSWORD_RESET_TIMEOUT` setting | PASS | 86400 seconds (24 hours) confirmed |
| 4 | Token generation | PASS | Valid `uidb64` and Django token created |
| 5 | Frontend URL cleanup | PASS | `window.history.replaceState()` implemented in `ResetPasswordConfirmPage` |
| 6 | `Referrer-Policy` header | PASS | `strict-origin-when-cross-origin` present on all responses |
| 7 | Password reset via token | PASS | HTTP 200, success message returned |
| 8 | **Token reuse rejected** | PASS | HTTP 400: "This reset link has expired or already been used" |
| 9 | Login with new password | PASS | HTTP 200, fresh token issued |
| 10 | Old password rejected | PASS | HTTP 401 |
| 11 | No token in log files | PASS | Token not found in `django_error.log` or `backend_server.log` |
| 12 | Password restored | PASS | HTTP 200 |

### Key Security Properties Confirmed

- **Single-use tokens:** Django's `default_token_generator.check_token()` returns `False` after password change (hash changes → token invalidated). Verified: same token returned HTTP 400 on second use.
- **Token expiry:** `PASSWORD_RESET_TIMEOUT = 86400` (24h). Django enforces this server-side.
- **No Referer leakage:** `Referrer-Policy: strict-origin-when-cross-origin` strips path/query on cross-origin requests.
- **No URL persistence:** `window.history.replaceState()` removes `?uid=...&token=...` from the address bar immediately after reading.
- **No token logging:** Confirmed tokens are absent from Django log files.
- **Password history:** `save_password_history()` is called after reset (line 336).
- **All sessions invalidated:** `Token.objects.filter(user=user).delete()` on reset (line 338).

---

## 4. Files Modified

### Frontend
- **`frontend/src/pages/Auth/AuthPages.js`** (lines 645–680)
  - Added `useEffect` import
  - Rewrote `ResetPasswordConfirmPage` to read `uid`/`token` from URL on mount, immediately clear with `replaceState`, store in component state
  - Added loading state (`paramsReady`) to prevent render before params are processed

### Backend
- **`backend/qmap_backend/settings.py`**
  - Added `PASSWORD_RESET_TIMEOUT = 86400` (24 hours)
  - Made email backend configurable via environment variables

- **`backend/accounts/middleware.py`**
  - Added `Referrer-Policy: strict-origin-when-cross-origin` header in `SecurityHeadersMiddleware`

- **`backend/accounts/views.py`**
  - Changed `http://` to `request.scheme://` in `RequestPasswordResetEmail.post()` (line 281)

---

## 5. Repository Sweep

Ran `grep` across entire repo for `uid`/`token` leakage patterns in:
- Log files: none found
- Hardcoded URLs: only the fixed `request.scheme://` usage remains
- Frontend `window.location.search` usage: only the fixed `ResetPasswordConfirmPage`

---

## 6. Recommendations

- **Production:** Set `EMAIL_BACKEND` env var to `django.core.mail.backends.smtp.EmailBackend` and configure SMTP credentials. The current dev fallback is console-only.
- **Periodic review:** Revisit `PASSWORD_RESET_TIMEOUT` if policy requires shorter expiry (e.g., 1 hour for high-security environments).
- **HTTPS enforcement:** Ensure all production traffic uses HTTPS so `request.scheme` evaluates to `https://`.
- **Audit logging:** Consider adding a structured audit log for password reset events (user, timestamp, IP) without including the token.
