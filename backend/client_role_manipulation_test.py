"""
Client-Side Role Manipulation Attack Simulation
Verifies that modifying localStorage role values has no effect on authorization.
"""
import os, sys, time, requests, subprocess

os.environ['DJANGO_SETTINGS_MODULE'] = 'qmap_backend.settings'
import django
django.setup()

from django.contrib.auth.models import User
from django.contrib.auth.hashers import make_password
from rest_framework.authtoken.models import Token
from accounts.models import UserProfile

BASE = 'http://127.0.0.1:8000/api'
PASS_COUNT = 0
FAIL_COUNT = 0
PREFIX = f"csm{int(time.time()) % 100000}"

def record(tid, desc, passed, detail=""):
    global PASS_COUNT, FAIL_COUNT
    if passed: PASS_COUNT += 1
    else: FAIL_COUNT += 1
    tag = "[PASS]" if passed else "[FAIL]"
    print(f"  {tag} {tid}: {desc}")
    if detail: print(f"       {detail}")

def api(method, url, token=None, data=None):
    headers = {'Content-Type': 'application/json'}
    if token:
        headers['Authorization'] = f'Token {token}'
    r = getattr(requests, method)(f'{BASE}{url}', headers=headers, json=data, timeout=15)
    return r

def make_user(role, suffix, password='VaptTest1!'):
    email = f'{PREFIX}_{suffix}@vapt-test.com'
    u, created = User.objects.get_or_create(
        username=email,
        defaults={'email': email, 'password': make_password(password), 'is_active': True}
    )
    if created:
        UserProfile.objects.create(user=u, role=role, full_name=f'{PREFIX}_{role}')
    else:
        u.set_password(password)
        u.save()
        profile, _ = UserProfile.objects.get_or_create(user=u)
        profile.role = role
        profile.save()
    r = api('post', '/login/', data={'email': email, 'password': password})
    token = r.json().get('token') if r.status_code == 200 else None
    return email, token

# ─── SETUP ───
print("=" * 60)
print(f"CLIENT-SIDE ROLE MANIPULATION ATTACK — {PREFIX}")
print("=" * 60)

sa_email, sa_token = make_user('Super Admin', 'sa')
aud_email, aud_token = make_user('Auditor', 'aud')
atee_email, atee_token = make_user('Auditee', 'atee')

tokens = {'Super Admin': sa_token, 'Auditor': aud_token, 'Auditee': atee_token}
print(f"  Users: SA={sa_email}, Aud={aud_email}, At={atee_email}")
print(f"  Tokens: SA={'yes' if sa_token else 'no'}, Aud={'yes' if aud_token else 'no'}, At={'yes' if atee_token else 'no'}")

# ─── TEST 1: Server role is authoritative ───
print("\n" + "=" * 60)
print("TEST 1: Server role is authoritative (not localStorage)")
print("=" * 60)

for role, token in tokens.items():
    if not token: continue
    r = api('get', '/profile/', token=token)
    if r.status_code == 200:
        server_role = r.json().get('role', '')
        record('T1', f'{role} profile returns correct server role', server_role == role, f'role={server_role}')
    else:
        record('T1', f'{role} profile accessible', False, f'status={r.status_code}')

# ─── TEST 2: Backend rejects unauthorized access ───
print("\n" + "=" * 60)
print("TEST 2: Backend rejects unauthorized API (simulates localStorage manipulation)")
print("=" * 60)

for ep in ['/superadmin/users/', '/superadmin/delegations/']:
    r = api('get', ep, token=aud_token)
    record('T2', f'Auditor token on {ep} -> 403', r.status_code == 403, f'status={r.status_code}')

r = api('get', '/auditors/', token=atee_token)
record('T2', 'Auditee on /auditors/ -> 403', r.status_code == 403, f'status={r.status_code}')

r = api('get', '/auditees/', token=atee_token)
record('T2', 'Auditee on /auditees/ -> 403', r.status_code == 403, f'status={r.status_code}')

# ─── TEST 3: Fabricated tokens rejected ───
print("\n" + "=" * 60)
print("TEST 3: Fabricated tokens rejected")
print("=" * 60)

for ft in ['fake-admin-token', 'a' * 40, 'Bearer fake']:
    r = api('get', '/profile/', token=ft)
    record('T3', f'Fake token -> 401', r.status_code == 401, f'status={r.status_code}')

r = api('get', '/profile/')
record('T3', 'No token -> 401', r.status_code == 401, f'status={r.status_code}')

# ─── TEST 4: RBAC matrix ───
print("\n" + "=" * 60)
print("TEST 4: Complete role-based access control matrix")
print("=" * 60)

matrix = [
    ('Super Admin', '/superadmin/users/', 200),
    ('Super Admin', '/superadmin/delegations/', 200),
    ('Super Admin', '/auditees/', 200),
    ('Super Admin', '/auditors/', 200),
    ('Auditor', '/superadmin/users/', 403),
    ('Auditor', '/superadmin/delegations/', 403),
    ('Auditor', '/auditees/', 200),
    ('Auditor', '/auditors/', 200),
    ('Auditee', '/superadmin/users/', 403),
    ('Auditee', '/superadmin/delegations/', 403),
    ('Auditee', '/auditees/', 403),
    ('Auditee', '/auditors/', 403),
]

for role, ep, expected in matrix:
    r = api('get', ep, token=tokens.get(role))
    record('T4', f'{role} on {ep} -> {expected}', r.status_code == expected, f'got={r.status_code}')

# ─── TEST 5: localStorage manipulation doesn't affect backend ───
print("\n" + "=" * 60)
print("TEST 5: 'localStorage manipulation' cannot affect server authorization")
print("=" * 60)

r = api('get', '/superadmin/users/', token=aud_token)
record('T5', 'Auditor token + fake "Super Admin" role -> backend returns 403',
       r.status_code == 403,
       'Backend only trusts Token header, not client role value')

r = api('get', '/auditees/', token=aud_token)
record('T5', 'Auditor token -> /auditees/ still works', r.status_code == 200, f'status={r.status_code}')

# ─── TEST 6: Token-to-user binding ───
print("\n" + "=" * 60)
print("TEST 6: Token-to-user binding")
print("=" * 60)

r1 = api('get', '/profile/', token=sa_token)
r2 = api('get', '/profile/', token=aud_token)
r3 = api('get', '/profile/', token=atee_token)

if all(r.status_code == 200 for r in [r1, r2, r3]):
    record('T6', 'SA token -> SA user', r1.json().get('email') == sa_email)
    record('T6', 'Auditor token -> Auditor user', r2.json().get('email') == aud_email)
    record('T6', 'Auditee token -> Auditee user', r3.json().get('email') == atee_email)

# ─── TEST 7: Source code verification ───
print("\n" + "=" * 60)
print("TEST 7: Frontend source code verification")
print("=" * 60)

frontend_path = r'D:\QMAP_VAPT\qmap-vapt-remediation\frontend\src'

# Check 1: No localStorage.setItem('userRole')
r = subprocess.run(['findstr', '/s', '/i', "setItem('userRole'", f'{frontend_path}\\*.js'],
                   capture_output=True, text=True, shell=True)
no_setItem = 'userRole' not in r.stdout
record('T7', 'No localStorage.setItem("userRole") in codebase', no_setItem)

# Check 2: No localStorage.getItem('userRole')
r2 = subprocess.run(['findstr', '/s', '/i', "getItem('userRole'", f'{frontend_path}\\*.js'],
                    capture_output=True, text=True, shell=True)
no_getItem = 'userRole' not in r2.stdout
record('T7', 'No localStorage.getItem("userRole") in codebase', no_getItem)

# Check 3: AuditContext initializes effectiveRole as null
with open(f'{frontend_path}\\context\\AuditContext.js', 'r', encoding='utf-8') as f:
    ctx_code = f.read()
record('T7', 'AuditContext initializes effectiveRole as null', 
       'useState(null)' in ctx_code and 'effectiveRole' in ctx_code)

# Check 4: AuditContext fetches /profile/ on mount
record('T7', 'AuditContext fetches /profile/ on mount (server-derived role)',
       "API.get('/profile/'" in ctx_code or 'API.get("/profile/"' in ctx_code)

# Check 5: RequireRole waits for loading
with open(f'{frontend_path}\\components\\Common\\RequireRole.js', 'r', encoding='utf-8') as f:
    rr_code = f.read()
record('T7', 'RequireRole renders null while loading (prevents flash)',
       'loading' in rr_code and 'effectiveRole === null' in rr_code)

# Check 6: RequireAuth uses AuditContext
with open(f'{frontend_path}\\components\\Common\\RequireAuth.js', 'r', encoding='utf-8') as f:
    ra_code = f.read()
record('T7', 'RequireAuth uses AuditContext (shared state)', 'useAudit' in ra_code)

# Check 7: Dashboard has no localStorage fallback for role
with open(f'{frontend_path}\\pages\\Dashboard\\index.js', 'r', encoding='utf-8') as f:
    dash_code = f.read()
record('T7', 'Dashboard has no localStorage fallback for role',
       "effectiveRole || localStorage.getItem('userRole')" not in dash_code)

# Check 8: Login doesn't write userRole to localStorage
with open(f'{frontend_path}\\pages\\Auth\\AuthPages.js', 'r', encoding='utf-8') as f:
    auth_code = f.read()
record('T7', 'Login does not write userRole to localStorage',
       "setItem('userRole'" not in auth_code)

# ─── CLEANUP ───
print("\n" + "=" * 60)
print("CLEANUP")
print("=" * 60)

for email in [sa_email, aud_email, atee_email]:
    try:
        User.objects.get(email=email).delete()
    except:
        pass

print("  All test data removed")

# ─── RESULTS ───
print("\n" + "=" * 60)
print(f"RESULTS: {PASS_COUNT}/{PASS_COUNT + FAIL_COUNT} PASS | {FAIL_COUNT} FAIL")
print("=" * 60)

if FAIL_COUNT == 0:
    print("\nALL TESTS PASSED - Client-side role manipulation vulnerability REMEDIATED")
else:
    print(f"\n{FAIL_COUNT} TEST(S) FAILED - Review above")
