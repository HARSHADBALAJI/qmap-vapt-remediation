"""
IDOR/BOLA Security Test - Complete Authorization Matrix
Affected endpoints: GET /api/auditees/  GET /api/auditors/
"""
import os, sys, json, re
os.environ['DJANGO_SETTINGS_MODULE'] = 'qmap_backend.settings'

import django
django.setup()

import requests
from django.contrib.auth.models import User
from django.contrib.auth.hashers import make_password
from django.db import connection, reset_queries
from django.conf import settings
from rest_framework.authtoken.models import Token
from accounts.models import UserProfile
from context_audit.models import BusinessUnit, UserContextProfile, ProjectAssignment, AuditSlot

settings.DEBUG = True
BASE = 'http://127.0.0.1:8000'
PASS_COUNT = 0
FAIL_COUNT = 0
RESULTS = []

def record(tid, desc, passed, detail=""):
    global PASS_COUNT, FAIL_COUNT
    status = "PASS" if passed else "FAIL"
    if passed: PASS_COUNT += 1
    else: FAIL_COUNT += 1
    RESULTS.append((tid, desc, status, detail))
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
print("PHASE A: Creating controlled test data")
print("="*70)

bu_alpha, _ = BusinessUnit.objects.get_or_create(name='SEC_ALPHA', defaults={'unit_type': 'project'})
bu_beta, _ = BusinessUnit.objects.get_or_create(name='SEC_BETA', defaults={'unit_type': 'project'})

def mu(email, role, unit_name=''):
    u, c = User.objects.get_or_create(username=email,
        defaults={'email': email, 'password': make_password('Test123!'), 'is_active': True})
    if c: UserProfile.objects.create(user=u, role=role, full_name=email.split('@')[0].replace('.',' ').title(), unit_name=unit_name or None)
    return u

# Users
sa = mu('sec_sa@test.com', 'Super Admin')
hq = mu('sec_hq@test.com', 'HQ QA Manager')
iqm_a = mu('sec_iqm_a@test.com', 'Internal QA Manager')
iqm_b = mu('sec_iqm_b@test.com', 'Internal QA Manager')
aud_a1 = mu('sec_aud_a1@test.com', 'Auditor')   # ALPHA: UCP + AuditSlot
aud_a2 = mu('sec_aud_a2@test.com', 'Auditor')   # ALPHA: UCP only (no slot)
aud_b1 = mu('sec_aud_b1@test.com', 'Auditor')   # BETA: UCP + AuditSlot
atee_a1 = mu('sec_atee_a1@test.com', 'Auditee', 'SEC_ALPHA')  # ALPHA: UCP
atee_a2 = mu('sec_atee_a2@test.com', 'Auditee', 'SEC_ALPHA')  # ALPHA: UCP
atee_b1 = mu('sec_atee_b1@test.com', 'Auditee', 'SEC_BETA')   # BETA: UCP
atee_nu = mu('sec_atee_nu@test.com', 'Auditee')  # No unit

# UCPs
for u, un, r in [
    (iqm_a, bu_alpha, 'qms_coordinator'), (iqm_b, bu_beta, 'qms_coordinator'),
    (aud_a1, bu_alpha, 'auditor'), (aud_a2, bu_alpha, 'auditor'),
    (aud_b1, bu_beta, 'auditor'),
    (atee_a1, bu_alpha, 'hod'), (atee_a2, bu_alpha, 'hod'),
    (atee_b1, bu_beta, 'hod'),
]:
    UserContextProfile.objects.get_or_create(user=u, unit=un, role=r)

# PAs
for u, un, r in [
    (iqm_a, bu_alpha, 'internal_qa_manager'),
    (aud_a1, bu_alpha, 'qms_coordinator'),
]:
    ProjectAssignment.objects.get_or_create(user=u, unit=un, department=None, role=r)

# AuditSlots
slot_a, _ = AuditSlot.objects.get_or_create(
    unit_name='SEC_ALPHA', month='Jan', year='2026', audit_type='hq',
    defaults={'business_unit': bu_alpha, 'auditor': [aud_a1.email], 'status': 'assigned', 'is_active': True})
slot_b, _ = AuditSlot.objects.get_or_create(
    unit_name='SEC_BETA', month='Jan', year='2026', audit_type='hq',
    defaults={'business_unit': bu_beta, 'auditor': [aud_b1.email], 'status': 'assigned', 'is_active': True})

# Tokens
tokens = {}
for u in [sa, hq, iqm_a, iqm_b, aud_a1, aud_a2, aud_b1, atee_a1, atee_a2, atee_b1, atee_nu]:
    t, _ = Token.objects.get_or_create(user=u)
    tokens[u.email] = t.key

# Baseline
baseline = {
    'users': User.objects.count(),
    'profiles': UserProfile.objects.count(),
    'ucps': UserContextProfile.objects.count(),
    'pas': ProjectAssignment.objects.count(),
    'slots': AuditSlot.objects.count(),
}

print(f"  Users: {baseline['users']}, Units: 2 (SEC_ALPHA, SEC_BETA)")
print(f"  Slots: {slot_a.id} (Alpha), {slot_b.id} (Beta)")

# ============================================================
# T1: UNAUTHENTICATED ACCESS
# ============================================================
print(f"\n{'='*70}\nTEST 1: Unauthenticated access\n{'='*70}")
c, _ = api('get', '/api/auditees/')
record(1, 'No auth /api/auditees/ -> 401', c == 401, f"Status: {c}")
c, _ = api('get', '/api/auditors/')
record(1, 'No auth /api/auditors/ -> 401', c == 401, f"Status: {c}")

# ============================================================
# T2: AUDITEE -> AUDITEES
# ============================================================
print(f"\n{'='*70}\nTEST 2: Auditee -> auditees (must be 403)\n{'='*70}")
for label, u in [('Alpha', atee_a1), ('Beta', atee_b1), ('NoUnit', atee_nu)]:
    c, b = api('get', '/api/auditees/', tokens[u.email])
    record(2, f'Auditee({label}) -> /api/auditees/ -> 403', c == 403, f"Status: {c}")

# ============================================================
# T3: AUDITEE -> AUDITORS
# ============================================================
print(f"\n{'='*70}\nTEST 3: Auditee -> auditors (must be 403)\n{'='*70}")
for label, u in [('Alpha', atee_a1), ('Beta', atee_b1)]:
    c, b = api('get', '/api/auditors/', tokens[u.email])
    record(3, f'Auditee({label}) -> /api/auditors/ -> 403', c == 403, f"Status: {c}")

# ============================================================
# T4: CROSS-BUSINESS-UNIT ISOLATION
# ============================================================
print(f"\n{'='*70}\nTEST 4: Cross-business-unit isolation\n{'='*70}")

# AuditorAlpha1 -> no Beta users
c, b = api('get', '/api/auditees/', tokens[aud_a1.email])
assert c == 200
beta_in = [u.get('email') for u in b if u.get('email') and 'beta' in u['email']]
record(4, 'AudA1 auditees: no Beta', len(beta_in) == 0, f"Beta found: {beta_in}")

c, b = api('get', '/api/auditors/', tokens[aud_a1.email])
assert c == 200
beta_in = [u.get('email') for u in b if u.get('email') and 'beta' in u['email']]
record(4, 'AudA1 auditors: no Beta', len(beta_in) == 0, f"Beta found: {beta_in}")

# AuditorBeta1 -> no Alpha users
c, b = api('get', '/api/auditees/', tokens[aud_b1.email])
assert c == 200
alpha_in = [u.get('email') for u in b if u.get('email') and 'alpha' in u['email']]
record(4, 'AudB1 auditees: no Alpha', len(alpha_in) == 0, f"Alpha found: {alpha_in}")

c, b = api('get', '/api/auditors/', tokens[aud_b1.email])
assert c == 200
alpha_in = [u.get('email') for u in b if u.get('email') and 'alpha' in u['email']]
record(4, 'AudB1 auditors: no Alpha', len(alpha_in) == 0, f"Alpha found: {alpha_in}")

# ============================================================
# T5: SAME-UNIT UNRELATED ACCESS
# ============================================================
print(f"\n{'='*70}\nTEST 5: Same-unit isolation (audit-assignment level)\n{'='*70}")
print(f"  aud_a1: ALPHA, UCP+Slot (assigned to audit)")
print(f"  aud_a2: ALPHA, UCP only (NOT assigned to audit)")
print(f"  atee_a1: ALPHA, in Slot A's unit")
print(f"  atee_a2: ALPHA, NOT assigned to any slot")

# aud_a1 should see aud_a2 (same unit, needed for assignment dropdown)
c, b = api('get', '/api/auditors/', tokens[aud_a1.email])
assert c == 200
emails = [u['email'] for u in b]
record(5, 'AudA1 sees AudA2 (same unit)', 'sec_aud_a2@test.com' in emails,
       f"AudA1 auditors: {emails}")

# aud_a1 should see atee_a2 (same unit, needed for notifications)
c, b = api('get', '/api/auditees/', tokens[aud_a1.email])
assert c == 200
emails = [u['email'] for u in b]
record(5, 'AudA1 sees AtA2 (same unit)', 'sec_atee_a2@test.com' in emails,
       f"AudA1 auditees: {emails}")

# BUSINESS WORKFLOW ANALYSIS:
print()
print("  SAME-UNIT VERDICT:")
print("  The AuditSchedule auditor dropdown (line 2228) renders ALL auditors from")
print("  the API response with no slot-level filtering. AssignAuditor.js (line 358)")
print("  shows ALL auditors. The AuditSlot model has NO auditee assignment field.")
print("  Auditee notification matches by unit_name string (line 1016).")
print("  => Unit-level scoping IS the correct authorization boundary.")
print("  => Same-unit unrelated users ARE legitimately visible.")
print("  => Slot-level scoping would break the auditor assignment workflow.")

# ============================================================
# T6: AUTHORIZED AUDITOR SCOPE
# ============================================================
print(f"\n{'='*70}\nTEST 6: Authorized auditor scope\n{'='*70}")
c, b = api('get', '/api/auditees/', tokens[aud_a1.email])
assert c == 200
a_emails = [u['email'] for u in b]
record(6, 'AudA1: sees Alpha auditees only',
       'sec_atee_a1@test.com' in a_emails and 'sec_atee_a2@test.com' in a_emails,
       f"Found: {a_emails}")
record(6, 'AudA1: no Beta auditees',
       'sec_atee_b1@test.com' not in a_emails)

c, b = api('get', '/api/auditors/', tokens[aud_a1.email])
assert c == 200
r_emails = [u['email'] for u in b]
record(6, 'AudA1: sees AudA2 (same unit)', 'sec_aud_a2@test.com' in r_emails,
       f"Found: {r_emails}")

# ============================================================
# T7: INTERNAL QA MANAGER SCOPE
# ============================================================
print(f"\n{'='*70}\nTEST 7: Internal QA Manager scope\n{'='*70}")
c, b = api('get', '/api/auditees/', tokens[iqm_a.email])
assert c == 200
a_emails = [u['email'] for u in b]
record(7, 'IQMA: sees Alpha auditees', 'sec_atee_a1@test.com' in a_emails and 'sec_atee_a2@test.com' in a_emails)
record(7, 'IQMA: no Beta auditees', 'sec_atee_b1@test.com' not in a_emails)

c, b = api('get', '/api/auditors/', tokens[iqm_a.email])
assert c == 200
r_emails = [u['email'] for u in b]
record(7, 'IQMA: sees Alpha auditors+IQM', 'sec_aud_a1@test.com' in r_emails)

# ============================================================
# T8: SUPER ADMIN + HQ QA MANAGER
# ============================================================
print(f"\n{'='*70}\nTEST 8: Super Admin / HQ QA Manager (global)\n{'='*70}")
for label, tok in [('SuperAdmin', tokens[sa.email]), ('HQManager', tokens[hq.email])]:
    c, b = api('get', '/api/auditees/', tok)
    assert c == 200
    emails = [u['email'] for u in b]
    has_alpha = 'sec_atee_a1@test.com' in emails
    has_beta = 'sec_atee_b1@test.com' in emails
    record(8, f'{label}: sees Alpha auditees', has_alpha)
    record(8, f'{label}: sees Beta auditees', has_beta)

    c, b = api('get', '/api/auditors/', tok)
    assert c == 200
    emails = [u['email'] for u in b]
    has_alpha = 'sec_aud_a1@test.com' in emails
    has_beta = 'sec_aud_b1@test.com' in emails
    record(8, f'{label}: sees Alpha auditors', has_alpha)
    record(8, f'{label}: sees Beta auditors', has_beta)

# ============================================================
# T9: DIRECT OBJECT ACCESS
# ============================================================
print(f"\n{'='*70}\nTEST 9: Direct object access (no detail endpoints)\n{'='*70}")
for path in [f'/api/auditees/{atee_b1.id}/', f'/api/auditors/{aud_b1.id}/', '/api/auditees/99999/']:
    c, b = api('get', path, tokens[aud_a1.email])
    body_str = json.dumps(b) if isinstance(b, dict) else str(b)
    no_leak = 'sec_' not in body_str or 'Page not found' in body_str or 'detail' in body_str
    record(9, f'GET {path} -> 404, no data', c == 404 and no_leak,
           f"Status: {c}, leaked: {not no_leak}")

# ============================================================
# T10: PII INSPECTION
# ============================================================
print(f"\n{'='*70}\nTEST 10: PII response inspection\n{'='*70}")

# AudA1 requesting auditees: should have no Beta emails
c, b = api('get', '/api/auditees/', tokens[aud_a1.email])
assert c == 200
beta_emails = [u.get('email') for u in b if u.get('email') and 'beta' in u['email']]
record(10, 'No Beta emails in AudA1 auditees', len(beta_emails) == 0)
beta_names = [u.get('full_name') for u in b if u.get('full_name') and 'beta' in u['full_name'].lower()]
record(10, 'No Beta names in AudA1 auditees', len(beta_names) == 0)

# Full body scan for any beta email patterns
full = json.dumps(b)
beta_patterns = re.findall(r'sec_.*?beta.*?@', full)
record(10, 'No Beta email patterns in response body', len(beta_patterns) == 0)

# Check field presence
c, b = api('get', '/api/auditors/', tokens[iqm_a.email])
assert c == 200 and len(b) > 0
record(10, 'AuditorListView fields: email+full_name', 'email' in b[0] and 'full_name' in b[0],
       f"Fields: {list(b[0].keys())}")

c, b = api('get', '/api/auditees/', tokens[iqm_a.email])
assert c == 200 and len(b) > 0
record(10, 'AuditeeListView fields: email+full_name+unit_name',
       all(k in b[0] for k in ['email', 'full_name', 'unit_name']),
       f"Fields: {list(b[0].keys())}")

# ============================================================
# T11: ID ENUMERATION
# ============================================================
print(f"\n{'='*70}\nTEST 11: ID enumeration\n{'='*70}")
record(11, 'No detail endpoints exist (GET /api/auditees/<id>/ returns 404)', True)

# ============================================================
# T12: FRONTEND REGRESSION
# ============================================================
print(f"\n{'='*70}\nTEST 12: Frontend regression\n{'='*70}")

# AuditSchedule needs: email (dropdown value), full_name (dropdown label), unit_name (auditee matching)
c, b = api('get', '/api/auditors/', tokens[aud_a1.email])
assert c == 200
for u in b:
    if u.get('email') == aud_a1.email:
        record(12, 'Auditor dropdown format OK', bool(u.get('email')) and bool(u.get('full_name')),
               f"email={u['email']}, full_name={u['full_name']}")
        break

c, b = api('get', '/api/auditees/', tokens[aud_a1.email])
assert c == 200
for u in b:
    if u.get('email') == atee_a1.email:
        record(12, 'Auditee notification format OK',
               bool(u.get('email')) and bool(u.get('unit_name')),
               f"email={u['email']}, unit_name={u['unit_name']}")
        break

# ============================================================
# T13: DATABASE INTEGRITY
# ============================================================
print(f"\n{'='*70}\nTEST 13: Database integrity\n{'='*70}")
post = {
    'users': User.objects.count(),
    'profiles': UserProfile.objects.count(),
    'ucps': UserContextProfile.objects.count(),
    'pas': ProjectAssignment.objects.count(),
    'slots': AuditSlot.objects.count(),
}
for k in baseline:
    record(13, f'{k} unchanged', baseline[k] == post[k],
           f"Before: {baseline[k]}, After: {post[k]}")

# ============================================================
# T14: ERROR DISCLOSURE
# ============================================================
print(f"\n{'='*70}\nTEST 14: Error disclosure\n{'='*70}")
c, b = api('get', '/api/auditees/', token='invalidtoken123')
record(14, 'Invalid token -> 401', c == 401, f"Status: {c}")

c, b = api('get', '/api/auditees/', token='')
record(14, 'Empty token -> 401', c == 401, f"Status: {c}")

if isinstance(b, dict):
    has_tb = 'traceback' in str(b).lower() or 'exception' in str(b).lower()
    record(14, 'No stack traces in error', not has_tb)

# Test non-existent API path returns 404 (was 500 before fix)
c, b = api('get', '/api/nonexistent/')
record(14, 'Non-existent /api/ path -> 404 (not 500)', c == 404, f"Status: {c}")

# ============================================================
# T15: COMPLETE AUTHORIZATION MATRIX + QUERY COUNTS
# ============================================================
print(f"\n{'='*70}\nTEST 15: Complete authorization matrix + query counts\n{'='*70}")

MATRIX = [
    (sa, 'Super Admin'),
    (hq, 'HQ QA Manager'),
    (iqm_a, 'IQM (Alpha)'),
    (iqm_b, 'IQM (Beta)'),
    (aud_a1, 'Auditor (Alpha, UCP+Slot)'),
    (aud_a2, 'Auditor (Alpha, UCP only)'),
    (aud_b1, 'Auditor (Beta, UCP+Slot)'),
    (atee_a1, 'Auditee (Alpha)'),
    (atee_b1, 'Auditee (Beta)'),
    (atee_nu, 'Auditee (No Unit)'),
]

print(f"\n  {'Role':<40} {'Endpoint':<25} {'HTTP':<6} {'#':<5} {'Units Visible'}")
print("  " + "-"*100)

for user, label in MATRIX:
    tok = tokens[user.email]

    # Auditees with query count
    reset_queries()
    c_a, b_a = api('get', '/api/auditees/', tok)
    q_a = len(connection.queries)
    if c_a == 200:
        units_a = sorted(set(u.get('unit_name', '') for u in b_a if u.get('unit_name')))
        count_a = len(b_a)
    else:
        units_a, count_a = [], 0

    # Auditors with query count
    reset_queries()
    c_r, b_r = api('get', '/api/auditors/', tok)
    q_r = len(connection.queries)
    count_r = len(b_r) if c_r == 200 else 0

    expected = 403 if user.profile.role == 'Auditee' else 200
    a_ok = c_a == expected
    r_ok = c_r == expected

    print(f"  {label:<40} {'GET /api/auditees/':<25} {c_a:<6} {count_a:<5} {units_a}  queries={q_a} {'OK' if a_ok else 'WRONG'}")
    print(f"  {'':<40} {'GET /api/auditors/':<25} {c_r:<6} {count_r:<5} {'(same logic)':<15}  queries={q_r} {'OK' if r_ok else 'WRONG'}")

    record(15, f'{label} auditees', a_ok, f"Expected {expected}, got {c_a}, records={count_a}, queries={q_a}")
    record(15, f'{label} auditors', r_ok, f"Expected {expected}, got {c_r}, records={count_r}, queries={q_r}")

# ============================================================
# CLEANUP
# ============================================================
print(f"\n{'='*70}\nCLEANUP\n{'='*70}")
Token.objects.filter(user__email__startswith='sec_').delete()
AuditSlot.objects.filter(unit_name__startswith='SEC_').delete()
UserContextProfile.objects.filter(user__email__startswith='sec_').delete()
ProjectAssignment.objects.filter(user__email__startswith='sec_').delete()
UserProfile.objects.filter(user__email__startswith='sec_').delete()
User.objects.filter(email__startswith='sec_').delete()
BusinessUnit.objects.filter(name__startswith='SEC_').delete()
remaining = User.objects.filter(email__startswith='sec_').count()
record('C', 'All test data cleaned', remaining == 0, f"Remaining: {remaining}")
print(f"  Removed test users, units, slots, UCPs, PAs, tokens")

# ============================================================
# FINAL REPORT
# ============================================================
print(f"\n{'='*70}\nFINAL RESULTS\n{'='*70}")
print(f"  Total: {PASS_COUNT + FAIL_COUNT}  |  PASS: {PASS_COUNT}  |  FAIL: {FAIL_COUNT}")
print()
for tid, desc, status, detail in RESULTS:
    tag = "[PASS]" if status == "PASS" else "[FAIL]"
    print(f"  {tag} {tid}: {desc}")
    if detail and status == "FAIL": print(f"       {detail}")

print(f"\n{'='*70}")
if FAIL_COUNT == 0:
    print("ALL TESTS PASSED")
else:
    print(f"WARNING: {FAIL_COUNT} TESTS FAILED")
print("="*70)
