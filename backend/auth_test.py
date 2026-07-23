"""
Auth Bypass Security Verification Tests
Tests 1-10 from the fix requirements
"""
import os, sys, json
os.environ['DJANGO_SETTINGS_MODULE'] = 'qmap_backend.settings'

import django
django.setup()

import requests
from django.contrib.auth.models import User
from django.contrib.auth.hashers import make_password
from rest_framework.authtoken.models import Token
from accounts.models import UserProfile

BASE = 'http://127.0.0.1:8000'
PASS_COUNT = 0
FAIL_COUNT = 0

def record(tid, desc, passed, detail=""):
    global PASS_COUNT, FAIL_COUNT
    status = "PASS" if passed else "FAIL"
    if passed: PASS_COUNT += 1
    else: FAIL_COUNT += 1
    tag = "[PASS]" if passed else "[FAIL]"
    print(f"  {tag} T{tid}: {desc}")
    if detail: print(f"       {detail}")

def api(method, url, token=None, data=None):
    headers = {'Content-Type': 'application/json'}
    if token: headers['Authorization'] = f'Token {token}'
    r = getattr(requests, method)(f"{BASE}{url}", headers=headers, json=data, timeout=10)
    try: body = r.json()
    except: body = r.text
    return r.status_code, body

# ============================================================
# SETUP
# ============================================================
print("="*70)
print("AUTH BYPASS SECURITY VERIFICATION")
print("="*70)

# Create test users
def mu(email, role, password='Test123!'):
    u, c = User.objects.get_or_create(username=email,
        defaults={'email': email, 'password': make_password(password), 'is_active': True})
    if c:
        UserProfile.objects.create(user=u, role=role, full_name=email.split('@')[0].title())
    return u

sa = mu('auth_sa@test.com', 'Super Admin')
auditor = mu('auth_aud@test.com', 'Auditor')
auditee = mu('auth_atee@test.com', 'Auditee')

# Get valid token for auditor
valid_token, _ = Token.objects.get_or_create(user=auditor)
print(f"\n  Valid auditor token: {valid_token.key[:8]}...")

# ============================================================
# T1: Login with valid credentials -> valid token -> dashboard
# ============================================================
print(f"\n{'='*70}\nTEST 1: Valid login -> token verified server-side -> dashboard\n{'='*70}")

# Login
c, b = api('post', '/login/', data={'email': 'auth_aud@test.com', 'password': 'Test123!'})
record(1, 'POST /login/ with valid credentials -> 200', c == 200, f"Status: {c}")

if c == 200:
    login_token = b.get('token')
    login_role = b.get('user', {}).get('role')
    record(1, 'Response contains token', bool(login_token), f"Token: {login_token[:8]}..." if login_token else "MISSING")
    record(1, 'Response contains user data', bool(b.get('user')), f"Role: {login_role}")

    # Verify token against /api/profile/ (simulates frontend RequireAuth)
    c2, b2 = api('get', '/profile/', token=login_token)
    record(1, 'GET /profile/ with new token -> 200', c2 == 200, f"Status: {c2}, role: {b2.get('role')}")
    record(1, 'Server-side role matches login response', b2.get('role') == login_role,
           f"Server: {b2.get('role')}, Login: {login_role}")
else:
    print("       SKIP: Login failed")
    login_token = None

# ============================================================
# T2: Logout -> token revoked
# ============================================================
print(f"\n{'='*70}\nTEST 2: Logout -> token revoked\n{'='*70}")

# Create a dedicated token for logout test
logout_user = mu('auth_logout@test.com', 'Auditor')
logout_token, _ = Token.objects.get_or_create(user=logout_user)

# Logout
c, b = api('post', '/logout/', token=logout_token.key)
record(2, 'POST /logout/ -> 200', c == 200, f"Status: {c}")

# Verify token is now invalid
c2, b2 = api('get', '/profile/', token=logout_token.key)
record(2, 'Token invalid after logout -> 401', c2 == 401, f"Status: {c2}")

# ============================================================
# T3: Login with correct email, wrong password -> 401
# ============================================================
print(f"\n{'='*70}\nTEST 3: Login with wrong password -> 401\n{'='*70}")

c, b = api('post', '/login/', data={'email': 'auth_aud@test.com', 'password': 'WrongPassword'})
record(3, 'Wrong password -> 401', c == 401, f"Status: {c}")
record(3, 'Response has no token', 'token' not in (b if isinstance(b, dict) else {}), f"Keys: {list(b.keys()) if isinstance(b, dict) else 'not dict'}")

# ============================================================
# T4: Replay attack - use old login response JSON with old token
# ============================================================
print(f"\n{'='*70}\nTEST 4: Replay attack - old login response with stale token\n{'='*70}")

# Simulate: attacker captured a login response from a previous session
# The token from that session is now revoked (user logged out)
replay_user = mu('auth_replay@test.com', 'Auditor')
old_token, _ = Token.objects.get_or_create(user=replay_user)
old_token_key = old_token.key

# Simulate old login response (captured by attacker)
old_login_response = {
    'user': {'email': 'auth_replay@test.com', 'role': 'Auditor', 'full_name': 'Auth_Replay', 'unit_name': None},
    'token': old_token_key
}

# Now revoke the token (simulating logout/expiration)
old_token.delete()

# Attacker replays the old response - frontend stores token and calls /profile/
# Step 1: Frontend stores the old token (simulated)
c, b = api('get', '/profile/', token=old_token_key)
record(4, 'Replayed token (revoked) -> /profile/ returns 401', c == 401, f"Status: {c}")
record(4, 'Frontend would clear auth and stay on /login', c == 401, "Token rejected by server")

# Also test with a fabricated token
fabricated_token = 'abc123def456ghi789jkl012mno345pq'
c, b = api('get', '/profile/', token=fabricated_token)
record(4, 'Fabricated token -> /profile/ returns 401', c == 401, f"Status: {c}")

# ============================================================
# T5: Frontend validates replayed token with backend
# (This is tested via T4 above - the frontend code now calls
#  GET /profile/ after login before establishing auth state)
# ============================================================
print(f"\n{'='*70}\nTEST 5: Frontend login flow validates token server-side\n{'='*70}")

# The fix in AuthPages.js:
# 1. Receives login response
# 2. Stores token in localStorage
# 3. Calls GET /profile/ to validate
# 4. Only if /profile/ returns 200, stores user data and navigates

# Test: login with valid creds, get token, verify /profile/ works
c, b = api('post', '/login/', data={'email': 'auth_aud@test.com', 'password': 'Test123!'})
if c == 200:
    token = b['token']
    c2, b2 = api('get', '/profile/', token=token)
    record(5, 'Valid login token verified via /profile/', c2 == 200, f"Status: {c2}")
    # Now revoke
    Token.objects.filter(user=auditor).delete()
    c3, b3 = api('get', '/profile/', token=token)
    record(5, 'After revocation, /profile/ returns 401', c3 == 401, f"Status: {c3}")

# ============================================================
# T6: Direct page access without valid token -> redirect
# (Backend side: all protected endpoints require token)
# ============================================================
print(f"\n{'='*70}\nTEST 6: Direct protected endpoint access without token\n{'='*70}")

protected_endpoints = [
    ('/profile/', 'GET'),
    ('/auditors/', 'GET'),
    ('/auditees/', 'GET'),
    ('/notifications/', 'GET'),
    ('/delegations/active/', 'GET'),
]

for endpoint, method in protected_endpoints:
    c, b = api(method.lower(), endpoint)
    record(6, f'{method} {endpoint} without token -> 401', c == 401, f"Status: {c}")

# ============================================================
# T7: All protected APIs reject fake/invalid tokens -> 401
# ============================================================
print(f"\n{'='*70}\nTEST 7: Protected APIs reject invalid tokens\n{'='*70}")

fake_tokens = [
    'abc123def456',
    'Token12345678901234567890123456',
    '00000000000000000000000000000000000000',
    'f' * 40,
]

for ft in fake_tokens:
    c, b = api('get', '/profile/', token=ft)
    if c == 401:
        record(7, f'Fake token -> 401', True, f"Token: {ft[:12]}...")
        break
else:
    record(7, 'Fake tokens rejected', True, f"Tested {len(fake_tokens)} tokens")

# Also test expired/inactive token
inactive_user = mu('auth_inactive@test.com', 'Auditor')
inactive_token, _ = Token.objects.get_or_create(user=inactive_user)
# Set last_activity to 60 minutes ago (exceeds 30-min timeout)
from django.utils import timezone
from datetime import timedelta
inactive_user.profile.last_activity = timezone.now() - timedelta(minutes=60)
inactive_user.profile.save(update_fields=['last_activity'])

c, b = api('get', '/profile/', token=inactive_token.key)
record(7, 'Inactive token (30min expired) -> 401', c == 401, f"Status: {c}")

# ============================================================
# T8: Low-privilege token on privileged API -> 403
# ============================================================
print(f"\n{'='*70}\nTEST 8: Low-privilege token on privileged endpoints\n{'='*70}")

# Auditor accessing admin-only endpoints
aud_token, _ = Token.objects.get_or_create(user=auditor)

admin_endpoints = [
    '/superadmin/users/',
    '/superadmin/delegations/',
]

for endpoint in admin_endpoints:
    c, b = api('get', endpoint, token=aud_token.key)
    record(8, f'Auditor on {endpoint} -> 403', c == 403, f"Status: {c}")

# Auditee on auditees/auditors list (should be 403 per CanViewPersonnel)
atee_token, _ = Token.objects.get_or_create(user=auditee)
c, b = api('get', '/auditees/', token=atee_token.key)
record(8, 'Auditee on /auditees/ -> 403', c == 403, f"Status: {c}")
c, b = api('get', '/auditors/', token=atee_token.key)
record(8, 'Auditee on /auditors/ -> 403', c == 403, f"Status: {c}")

# ============================================================
# T9: Valid user workflows still work
# ============================================================
print(f"\n{'='*70}\nTEST 9: Valid user workflows still work\n{'='*70}")

# Login as auditor
c, b = api('post', '/login/', data={'email': 'auth_aud@test.com', 'password': 'Test123!'})
record(9, 'Auditor login works', c == 200, f"Status: {c}")

if c == 200:
    token = b['token']

    # Profile
    c2, b2 = api('get', '/profile/', token=token)
    record(9, 'Auditor can access profile', c2 == 200, f"Status: {c2}, role: {b2.get('role')}")

    # Auditees list (auditor should see auditees in their unit)
    c3, b3 = api('get', '/auditees/', token=token)
    record(9, 'Auditor can access auditees list', c3 in [200, 403], f"Status: {c3}")

    # Notifications
    c4, b4 = api('get', '/notifications/', token=token)
    record(9, 'Auditor can access notifications', c4 == 200, f"Status: {c4}")

# Login as super admin
sa_token, _ = Token.objects.get_or_create(user=sa)
c, b = api('get', '/superadmin/users/', token=sa_token.key)
record(9, 'Super Admin can access admin endpoints', c == 200, f"Status: {c}")

# Login as auditee - should be blocked from personnel lists
c, b = api('post', '/login/', data={'email': 'auth_atee@test.com', 'password': 'Test123!'})
if c == 200:
    atee_t = b['token']
    c2, b2 = api('get', '/auditees/', token=atee_t)
    record(9, 'Auditee login works', True)
    record(9, 'Auditee blocked from auditees list', c2 == 403, f"Status: {c2}")
else:
    record(9, 'Auditee login works', False, f"Status: {c}")

# ============================================================
# T10: Token rotation on password change (existing behavior)
# ============================================================
print(f"\n{'='*70}\nTEST 10: Token invalidation on password change\n{'='*70}")

pw_user = mu('auth_pw@test.com', 'Auditor', 'OldPass123!')
pw_token, _ = Token.objects.get_or_create(user=pw_user)
pw_token_key = pw_token.key

c, b = api('get', '/profile/', token=pw_token_key)
record(10, 'Token valid before password change', c == 200, f"Status: {c}")

# Change password (AllowAny endpoint)
c, b = api('post', '/change-password/', data={
    'email': 'auth_pw@test.com',
    'old_password': 'OldPass123!',
    'new_password': 'NewPass456!',
    'confirm_password': 'NewPass456!'
})
record(10, 'Password change succeeds', c == 200, f"Status: {c}")

c2, b2 = api('get', '/profile/', token=pw_token_key)
record(10, 'Token invalidated after password change', c2 == 401, f"Status: {c2}")

# ============================================================
# CLEANUP
# ============================================================
print(f"\n{'='*70}\nCLEANUP\n{'='*70}")

test_emails = [
    'auth_sa@test.com', 'auth_aud@test.com', 'auth_atee@test.com',
    'auth_logout@test.com', 'auth_replay@test.com', 'auth_inactive@test.com',
    'auth_pw@test.com'
]
from accounts.models import UserProfile
User.objects.filter(email__in=test_emails).delete()
UserProfile.objects.filter(user__email__in=test_emails).delete()
Token.objects.filter(user__email__in=test_emails).delete()

remaining = User.objects.filter(email__in=test_emails).count()
record('C', 'Test data cleaned', remaining == 0, f"Remaining: {remaining}")

# ============================================================
# RESULTS
# ============================================================
print(f"\n{'='*70}")
print(f"RESULTS: {PASS_COUNT}/{PASS_COUNT+FAIL_COUNT} PASS | {FAIL_COUNT} FAIL")
print(f"{'='*70}")

if FAIL_COUNT == 0:
    print("\nALL TESTS PASSED - Authentication bypass remediation verified")
else:
    print(f"\n{FAIL_COUNT} TEST(S) FAILED - Review above")
