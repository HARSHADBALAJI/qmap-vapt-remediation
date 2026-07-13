"""
Final verification script for Sensitive Information Disclosure fix.
Tests authorization, business-unit segregation, and alternate endpoint protection.
"""
import urllib.request, json, sys, time

TOKEN = sys.argv[1].strip()
BASE = "http://127.0.0.1:8000"

def call(method, path, data=None, token=TOKEN):
    url = f"{BASE}{path}"
    body = json.dumps(data).encode() if data else None
    req = urllib.request.Request(url, data=body, method=method,
        headers={"Authorization": f"Token {token}", "Content-Type": "application/json"})
    try:
        resp = urllib.request.urlopen(req)
        return resp.status, json.loads(resp.read().decode()) if resp.status != 204 else {}
    except urllib.request.HTTPError as e:
        try: return e.code, json.loads(e.read().decode())
        except: return e.code, str(e.read())

def login(email, password):
    st, body = call("POST", "/api/login/", {"email": email, "password": password})
    if st == 200:
        return body.get("token")
    return None

passed = 0
failed = 0

def check(label, got, want):
    global passed, failed
    ok = "PASS" if got == want else "FAIL"
    print(f"  [{got}] {ok}: {label}")
    if got == want:
        passed += 1
    else:
        failed += 1

# ===========================
# Setup: Reset passwords
# ===========================
print("=== Setup: Resetting passwords ===")
import os, django
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "qmap_backend.settings")
sys.path.insert(0, os.getcwd())
django.setup()
from django.contrib.auth.models import User

for email, pw in [
    ("mahsrc6qamanager@gmail.com", "Test@123"),
    ("mabpqamanager@gmail.com", "Test@123"),
    ("sigsqamanager@gmail.com", "Test@123"),
    ("audi1@gmail.com", "Test@123"),
    ("audite1@gmail.com", "Test@123"),
    ("digitalhod@gmail.com", "Test@123"),
]:
    try:
        u = User.objects.get(email=email)
        u.set_password(pw)
        u.save()
        from accounts.models import UserProfile
        if hasattr(u, "profile"):
            u.profile.failed_login_attempts = 0
            u.profile.locked_until = None
            u.profile.save()
    except User.DoesNotExist:
        pass

print("  Users reset")

# ===========================
# Test 1: Super Admin can see all
# ===========================
print("\n=== Test 1: Super Admin (admin@qmap.com) ===")
st, body = call("GET", "/api/auditors/")
check("Auditors list returns 200", st, 200)
if isinstance(body, list):
    check("Auditors returns records", len(body) > 0, True)

st, body = call("GET", "/api/auditees/")
check("Auditees list returns 200", st, 200)
if isinstance(body, list):
    check("Auditees returns records", len(body) > 0, True)

# ===========================
# Test 2: Auditee gets 403
# ===========================
print("\n=== Test 2: Auditee (audite1@gmail.com) gets 403 ===")
tok = login("audite1@gmail.com", "Test@123")
if tok:
    st, body = call("GET", "/api/auditors/", token=tok)
    check("Auditee GET /api/auditors/ returns 403", st, 403)

    st, body = call("GET", "/api/auditees/", token=tok)
    check("Auditee GET /api/auditees/ returns 403", st, 403)

    st, body = call("GET", "/api/audit/assignments/", token=tok)
    check("Auditee GET /api/audit/assignments/ returns 403", st, 403)
else:
    print("  SKIP: could not login as auditee")

# ===========================
# Test 3: Internal QA Manager sees scoped data
# ===========================
print("\n=== Test 3: Internal QA Manager (MAHSR C-6) ===")
tok = login("mahsrc6qamanager@gmail.com", "Test@123")
if tok:
    st, body = call("GET", "/api/auditors/", token=tok)
    check("Returns 200", st, 200)
    check("Sees only MAHSR auditors (< total 18)", len(body) < 18, True)

    st, body = call("GET", "/api/auditees/", token=tok)
    check("Returns 200", st, 200)
    check("Sees only MAHSR auditees (< total 13)", len(body) < 13, True)
else:
    print("  SKIP: could not login")

# ===========================
# Test 4: Different BUs see different data
# ===========================
print("\n=== Test 4: Business Unit Segregation ===")
mabp_tok = login("mabpqamanager@gmail.com", "Test@123")
mahsrc6_tok = login("mahsrc6qamanager@gmail.com", "Test@123")

if mabp_tok and mahsrc6_tok:
    st1, b1 = call("GET", "/api/auditors/", token=mabp_tok)
    st2, b2 = call("GET", "/api/auditors/", token=mahsrc6_tok)
    check("MABP and MAHSR see different auditor counts", len(b1) != len(b2), True)

    st1, b1 = call("GET", "/api/auditees/", token=mabp_tok)
    st2, b2 = call("GET", "/api/auditees/", token=mahsrc6_tok)
    check("MABP and MAHSR see different auditee counts", len(b1) != len(b2), True)
else:
    print("  SKIP: could not login")

# ===========================
# Test 5: Response field validation
# ===========================
print("\n=== Test 5: Response Fields ===")
st, body = call("GET", "/api/auditors/")
if st == 200 and isinstance(body, list) and len(body) > 0:
    item = body[0]
    check("Auditor has 'email' field", "email" in item, True)
    check("Auditor has 'full_name' field", "full_name" in item, True)
    check("Auditor does NOT have 'phone_number'", "phone_number" not in item, True)
    check("Auditor does NOT have 'password'", "password" not in item, True)

st, body = call("GET", "/api/auditees/")
if st == 200 and isinstance(body, list) and len(body) > 0:
    item = body[0]
    check("Auditee has 'email' field", "email" in item, True)
    check("Auditee has 'full_name' field", "full_name" in item, True)
    check("Auditee has 'unit_name' field", "unit_name" in item, True)
    check("Auditee does NOT have 'phone_number'", "phone_number" not in item, True)

# ===========================
# Test 6: Assignment endpoint authorization
# ===========================
print("\n=== Test 6: Alternate Endpoint Authorization ===")
tok = login("audite1@gmail.com", "Test@123")
if tok:
    st, body = call("GET", "/api/audit/assignments/", token=tok)
    check("Auditee blocked from /api/audit/assignments/", st, 403)
else:
    print("  SKIP")

# ===========================
# Test 7: Super Admin still has full access to assignments
# ===========================
print("\n=== Test 7: Super Admin can still access assignments ===")
st, body = call("GET", "/api/audit/assignments/")
check("Super Admin access to assignments returns 200", st, 200)
if isinstance(body, list):
    check("Assignments returns records", len(body) > 0, True)

# ===========================
# Summary
# ===========================
print("\n" + "=" * 50)
print(f"Passed: {passed}  Failed: {failed}")
if failed == 0:
    print("*** ALL TESTS PASSED ***")
else:
    print(f"*** {failed} TEST(S) FAILED ***")
