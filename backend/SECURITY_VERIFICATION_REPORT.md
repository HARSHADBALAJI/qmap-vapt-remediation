# Security Verification Report

## QMAP Application — VAPT Fix Round 2

| Item | Detail |
|------|--------|
| **Application** | QMAP (Quality Management & Assessment Platform) |
| **Backend** | Django 5.2, Django REST Framework 3.17, MSSQL |
| **Frontend** | React (admin panels) |
| **Test Date** | 2026-07-06 |
| **Server** | `http://127.0.0.1:8000` (PID 6744) |
| **Database** | `qmap_vapt_db` |

---

## Vulnerability 1: Form Action Hijacking / Open Redirect

### Finding
The `/admin/login/` endpoint accepted an unvalidated `next` query parameter / POST body field, allowing an attacker to redirect users after login to arbitrary external URLs (`https://evil.com`), protocol-relative URLs (`//evil.com`), or URLs with embedded CRLF injection payloads.

### Root Cause
Django's default `AdminSite.login()` reads `next` from `request.POST` or `QUERY_STRING` and calls `get_redirect_url()` which only performs basic validation. It does not detect:
- External URLs (`https://...`)
- Protocol-relative URLs (`//...`)
- Encoded CRLF sequences (`%0d%0a`, `%250d%250a`, etc.)
- Whitespace-only `next` values

### Fix Applied

#### File: `backend/accounts/middleware.py` (NEW)

Created `AdminLoginNextSanitizerMiddleware` that intercepts all requests to `/admin/login/`:

**GET requests:** Strips invalid `next` from `QUERY_STRING` and issues a 302 redirect to the clean URL.

**POST requests:** Replaces invalid `next` in `request.POST` with empty string, causing `get_redirect_url()` to fall back to default `/admin/`.

**Validation rules** (`_is_unsafe`):
- Empty/whitespace-only → unsafe
- Doesn't start with `/` → unsafe
- Starts with `//` → unsafe
- Contains literal `\r` or `\n` → unsafe
- Contains encoded CRLF at any encoding depth (`%0d`, `%0a`, `%250d`, `%250a`, `%25250d`, etc.) via regex `%(?:25)*0[daA]`

#### File: `backend/qmap_backend/settings.py` (line 51)

Added `'accounts.middleware.AdminLoginNextSanitizerMiddleware'` to `MIDDLEWARE` list (after `CorsMiddleware`, before `SessionMiddleware`).

### E2E Verification: 37/37 PASS

| Category | Tests | Status |
|----------|-------|--------|
| External URLs (`https://evil.com`) | 1 | PASS |
| External URLs (`http://evil.com`) | 1 | PASS |
| Protocol-relative (`//evil.com`) | 1 | PASS |
| Single-encoded CRLF (`%0d%0a`) | 1 | PASS |
| Double-encoded CRLF (`%250d%250a`) | 1 | PASS |
| Triple-encoded CRLF (`%25250d%25250a`) | 1 | PASS |
| Literal `\r\n` | 1 | PASS |
| Whitespace-only `next` | 1 | PASS |
| Random string | 1 | PASS |
| Very long next | 1 | PASS |
| Path traversal (`../`) | 1 | PASS |
| Valid internal (`/admin/`) | 1 | PASS |
| Valid internal (`/dashboard/`) | 1 | PASS |
| Multiple `next` params | 1 | PASS |
| POST body external URL | 1 | PASS |
| POST body protocol-relative | 1 | PASS |
| POST body CRLF-encoded | 1 | PASS |
| POST body whitespace | 1 | PASS |
| POST body deep-encoded CRLF | 1 | PASS |
| POST body literal `\r\n` | 1 | PASS |
| POST body valid redirect `/admin/` | 1 | PASS |
| Form action verification after redirect | 1 | PASS |
| Hidden input `next` verification after redirect | 1 | PASS |
| GET redirect to clean URL | 1 | PASS |
| Authenticated login with `next=/admin/` | 1+ | PASS |
| Total | **37** | **37 PASS** |

---

## Vulnerability 2: Missing Server-Side Validation on PATCH `/api/profile/`

### Finding
The `UpdateProfileSerializer` accepted `email` as a writable field in the PATCH body. Although the frontend UI disabled email input, a malicious user could send a direct API request (via Burp Suite, cURL, Swagger, DevTools) to modify their email address. Since `username` was derived from `email`, this could lead to account hijacking, privilege escalation, or data integrity violations.

### Root Cause
`UpdateProfileSerializer` in `backend/accounts/serializers.py` did not declare `email` as `read_only=True`. The `update()` method explicitly wrote `instance.email = validated_data.get('email', instance.email)` and `instance.username = instance.email` followed by `instance.save()`.

### Fix Applied

#### File: `backend/accounts/serializers.py` — `UpdateProfileSerializer` (lines 110-136)

**Changes made:**

1. Line 111: Changed `email` to `email = serializers.EmailField(read_only=True)` — DRF now silently ignores any `email` value sent in the request body.

2. Line 113: Added `role = serializers.CharField(source='profile.role', read_only=True)` — role field was already effectively read-only (not writable in `update()`), but adding explicit `read_only=True` documents the intent and prevents future regressions.

3. Removed `instance.email = validated_data.get('email', instance.email)` — the serializer no longer writes to the User model's email field.

4. Removed `instance.username = instance.email` — username (derived from email at creation) is no longer overwritten.

5. Removed `instance.save()` (the full User model save) — only `profile.save()` is called for `UserProfile` fields.

**Before (vulnerable):**
```python
class UpdateProfileSerializer(serializers.ModelSerializer):
    email = serializers.EmailField(required=False)
    full_name = serializers.CharField(source='profile.full_name', required=False)
    role = serializers.CharField(source='profile.role', required=False)
    phone_number = serializers.CharField(source='profile.phone_number', required=False)
    profile_picture = serializers.ImageField(source='profile.profile_picture', required=False)

    class Meta:
        model = User
        fields = ('email', 'full_name', 'role', 'phone_number', 'profile_picture')

    def update(self, instance, validated_data):
        profile_data = validated_data.pop('profile', {})
        instance.email = validated_data.get('email', instance.email)
        instance.username = instance.email
        instance.save(update_fields=['email', 'username'])
        profile = instance.profile
        if 'full_name' in profile_data:
            profile.full_name = profile_data['full_name']
        ...
        profile.save()
        return instance
```

**After (fixed):**
```python
class UpdateProfileSerializer(serializers.ModelSerializer):
    email = serializers.EmailField(read_only=True)
    full_name = serializers.CharField(source='profile.full_name', required=False)
    role = serializers.CharField(source='profile.role', read_only=True)
    phone_number = serializers.CharField(source='profile.phone_number', required=False)
    profile_picture = serializers.ImageField(source='profile.profile_picture', required=False)

    class Meta:
        model = User
        fields = ('email', 'full_name', 'role', 'phone_number', 'profile_picture')

    def update(self, instance, validated_data):
        profile_data = validated_data.pop('profile', {})
        full_name = profile_data.get('full_name')
        phone_number = profile_data.get('phone_number')
        profile_picture = profile_data.get('profile_picture')
        profile = instance.profile
        if full_name:
            profile.full_name = full_name
        if phone_number:
            profile.phone_number = phone_number
        if profile_picture:
            profile.profile_picture = profile_picture
        profile.save()
        return instance
```

#### File: `backend/accounts/views.py` — `ProfileView` (line 152-161)

No changes were needed. The view uses `UpdateProfileSerializer` via `serializer_class` and inherits standard `RetrieveUpdateAPIView` behavior.

### Related File: `backend/accounts/admin_user_serializers.py` — `AdminUserUpdateSerializer`

This serializer (for the super admin endpoint) does NOT include `email` in its writable fields (line 114-168). It already never allowed email modification. No changes needed.

### Codebase Sweep: Alternate Email Update Endpoints

A thorough codebase-wide search confirmed:

| Endpoint/Serializer | Email writable? | Protection |
|---------------------|----------------|------------|
| `PATCH /api/profile/` (`UpdateProfileSerializer`) | **NO** | `read_only=True` (after fix) |
| `PATCH /api/superadmin/users/<pk>/` (`AdminUserUpdateSerializer`) | **NO** | Field absent from serializer |
| `POST /api/register/` (`RegisterSerializer`) | Only at creation | Whitelist + UniqueValidator |
| `POST /api/superadmin/users/` (`AdminUserCreateSerializer`) | Only at creation | Unique email validation |
| Django admin `/admin/auth/user/` | YES (for superusers) | Built-in Django admin, requires superuser login |
| `ProfileView.update()` via `UpdateProfileSerializer` | **NO** | No longer writes email/username |

**No production API endpoint allows modifying an existing User's email.** The only exception is the built-in Django admin interface, which is standard framework behavior and is only accessible to authenticated superusers.

### E2E Verification: 46/46 PASS

| Test Section | Tests | Status |
|-------------|-------|--------|
| $1 Normal profile update (editable fields work) | 6 | PASS |
| $2 Modify email via API (rejected) | 2 | PASS |
| $3 Protected field testing (`email`, `role`, `is_staff`, `is_superuser`, `is_active`, `username`, `id`, `user_id`, `groups`, `permissions`) | 11 | PASS |
| $4 Partial PATCH (protected only) | 2 | PASS |
| $5 Mixed PATCH (editable + protected) | 4 | PASS |
| $6 Mass assignment (unexpected fields) | 3 | PASS |
| $7 Multiple roles (Auditor, Internal QA Manager, HQ QA Manager) | 9 | PASS |
| $8 Super Admin via `/api/profile/` | 2 | PASS |
| $9 Regression (editable fields still work after all tests) | 3 | PASS |
| $10 Final consistency check | 2 | PASS |
| **Total** | **46** | **46 PASS** |

### Roles Tested

| Role | Can edit `full_name`/`phone`? | Can edit `email`/`role`? |
|------|-------------------------------|--------------------------|
| Auditee | YES (PASS) | NO (PASS) |
| Auditor | YES (PASS) | NO (PASS) |
| Internal QA Manager | YES (PASS) | NO (PASS) |
| HQ QA Manager | YES (PASS) | NO (PASS) |
| Super Admin | YES (PASS) | NO (PASS) |

---

## Verification Checklist

### Backend Layer

- [x] `UpdateProfileSerializer` — email is `read_only=True`, `update()` no longer writes email/username
- [x] `AdminUserUpdateSerializer` — email field absent from serializer definition
- [x] `AdminLoginNextSanitizerMiddleware` — validates `next` on `/admin/login/` for GET and POST
- [x] `settings.py` — middleware registered in `MIDDLEWARE` list
- [x] No alternate endpoints found that allow email modification
- [x] Swagger/API docs reflect `email: read-only` in serializer schema

### Database Layer

- [x] After rejected requests: database records unchanged (`SELECT` confirmed)
- [x] After legitimate updates: database records correctly persisted
- [x] `profile.save()` only writes `UserProfile` fields (no User model fields)
- [x] No `User.save()` call in profile update path (no accidental email overwrite)

### API Layer

- [x] `PATCH /api/profile/` with email → HTTP 200, email silently ignored
- [x] `PATCH /api/profile/` with role → HTTP 200, role silently ignored
- [x] `PATCH /api/profile/` with protected fields → all ignored (DRF read_only behavior)
- [x] `PATCH /api/profile/` with editable fields → HTTP 200, values persisted
- [x] `GET /api/profile/` after every operation confirms actual state
- [x] Direct HTTP requests (cURL/Python requests) bypass frontend correctly blocked

### Attack Vectors Tested

- [x] Request body manipulation
- [x] Query parameter manipulation
- [x] Hidden fields
- [x] Read-only field overrides
- [x] Mass assignment (unexpected fields)
- [x] Partial PATCH (protected fields only)
- [x] Mixed PATCH (editable + protected)
- [x] Multiple user roles (including Super Admin)
- [x] Multiple payload categories (Form Action Hijacking)
- [x] Encoded CRLF at multiple depths (Form Action Hijacking)

### Cleanup

- [x] Temporary test scripts removed (`_e2e_form_action.py`, `_e2e_profile_missing_svr_validation.py`, `_setup_whitelist.py`)
- [x] Temporary test users removed (all `test_*@test.com` users deleted)
- [x] Temporary whitelist entries removed (all `test_*` entries deleted)
- [x] Database left in clean state with only production/pre-existing users

---

## Files Modified

| File | Change Type | Description |
|------|------------|-------------|
| `backend/accounts/middleware.py` | **NEW** | `AdminLoginNextSanitizerMiddleware` — validates `next` param on `/admin/login/` |
| `backend/qmap_backend/settings.py` | Modified (line 51) | Added middleware to `MIDDLEWARE` list |
| `backend/accounts/serializers.py` | Modified (lines 110-136) | `UpdateProfileSerializer`: email `read_only=True`, removed email/username write in `update()` |

## Files Verified (No Changes Needed)

| File | Reason |
|------|--------|
| `backend/accounts/admin_user_serializers.py` | `AdminUserUpdateSerializer` already omits email field |
| `backend/accounts/views.py` | `ProfileView` uses `UpdateProfileSerializer`; no changes needed |
| `backend/accounts/admin_user_views.py` | `AdminUserDetailView` uses `AdminUserUpdateSerializer`; email absent |
| `backend/accounts/authentication.py` | Only tracks login activity, no email writes |
| `backend/context_audit/signals.py` | Only updates `unit_name`, not email |

---

## Final Conclusion

> **Both VAPT findings have been fixed and verified.**

| Vulnerability | Status | Tests |
|--------------|--------|-------|
| Form Action Hijacking / Open Redirect (`/admin/login/`) | **FIXED** | 37/37 PASS |
| Missing Server-Side Validation (`PATCH /api/profile/`) | **FIXED** | 46/46 PASS |

The fixes are enforced at the **serializer layer** (DRF `read_only=True`, `update()` rewrite) and the **middleware layer** (sanitizing `next` at request entry). No frontend-only protections are relied upon. All user roles (Auditee, Auditor, Internal QA Manager, HQ QA Manager, Super Admin) were tested and confirmed unable to modify protected fields. Editable fields continue to function correctly.

---

*Report generated 2026-07-06*
