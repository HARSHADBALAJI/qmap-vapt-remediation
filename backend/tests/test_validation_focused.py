import urllib.request, json, sys, time, os

token = sys.argv[1].strip()
BASE = "http://127.0.0.1:8000"

def req(method, path, data=None):
    url = f"{BASE}{path}"
    body = json.dumps(data).encode() if data else None
    req = urllib.request.Request(url, data=body, method=method,
        headers={
            "Authorization": f"Token {token}",
            "Content-Type": "application/json"
        })
    try:
        resp = urllib.request.urlopen(req)
        return resp.status, json.loads(resp.read().decode()) if resp.status != 204 else {}, None
    except urllib.request.HTTPError as e:
        try:
            b = json.loads(e.read().decode())
        except:
            b = str(e.read())
        return e.code, b, None
    except Exception as e:
        return 0, None, str(e)

passed = 0
failed = 0

def check(test_name, condition, detail=""):
    global passed, failed
    if condition:
        print(f"  PASS: {test_name}")
        passed += 1
    else:
        print(f"  FAIL: {test_name} - {detail}")
        failed += 1

# Rate-limit-aware: we have 10/min budget. Each batch stays <= 8 requests.
BUDGET = 8
used = 0

def budgeted(name, unit_type="hq_function"):
    global used
    if used >= BUDGET:
        print(f"  SKIP: rate budget used, waiting...")
        time.sleep(65)
        used = 0
    used += 1
    return req("POST", "/api/audit/units/", {"name": name, "unit_type": unit_type})

print("=" * 60)
print("IMPROPER INPUT VALIDATION - FOCUSED TESTS")
print("=" * 60)

# ======== TEST 1: VALID INPUT ========
print("\n--- Test 1: Valid HQ Function Names ---")
valid = [
    ("QMS-Validation", "name with hyphen"),
    ("SCM & Logistics", "name with ampersand"),
    ("O'Connor Office", "name with apostrophe"),
    ("Design Engineering", "name with space"),
    ("R&D Lab (Main)", "name with parentheses"),
    ("Sector 5 / Phase A", "name with slash"),
    ("IT_Services", "name with underscore"),
    ("Quality;Control", "name with semicolon"),
]
for name, desc in valid:
    status, body, err = budgeted(name)
    ok = status in (201, 400)
    if status == 400:
        dup = "already exists" in str(body).lower()
        ok = dup  # duplicate is OK (means validation passed, DB constraint)
    check(f"Valid: {desc}", ok, f"got {status}: {body}")
    if status == 201:
        print(f"    Created: {name}")
    elif status == 400:
        print(f"    (duplicate OK): {name} - {body}")

# ======== TEST 2: INVALID INPUT ========
print("\n--- Test 2: Business Rule Violations ---")
time.sleep(65); used = 0

invalid = [
    ("X", "hq_function", "single char name"),
    ("A" * 256, "hq_function", ">255 chars"),
    ("", "hq_function", "empty name"),
    ("ValidName", "invalid_type", "invalid unit_type"),
]
# Test missing name separately
status, body, err = req("POST", "/api/audit/units/", {"unit_type": "hq_function"})
check("Missing name field", status == 400, f"got {status}: {body}")
used = 1

for name, ut, desc in invalid:
    status, body, err = budgeted(name, ut)
    check(f"Rejects {desc}", status == 400, f"got {status}: {body}")

# ======== TEST 3-4: SECURITY PAYLOADS ========
print("\n--- Test 3-4: Special Characters & Security Payloads ---")
time.sleep(65); used = 0

payloads = [
    ("<script>alert(1)</script>", "XSS script tag"),
    ("' OR 1=1 --", "SQL injection"),
    ('"; DROP TABLE users --', "SQL injection DROP"),
    ("javascript:alert(1)", "javascript protocol"),
    ("<img src=x onerror=alert(1)>", "XSS img onerror"),
    ("../../etc/passwd", "path traversal"),
    ("{{7*7}}", "template injection"),
    ("<svg/onload=alert(1)>", "XSS svg onload"),
    ("`backtick`", "backtick"),
    ("{braces}", "curly braces"),
]
for val, desc in payloads:
    status, body, err = budgeted(val)
    check(f"Rejects {desc}", status == 400, f"got {status}: {body}")

# ======== TEST 5: DATABASE ========
print("\n--- Test 5: Database Verification ---")
time.sleep(65); used = 0

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "qmap_backend.settings")
sys.path.insert(0, os.getcwd())
import django
django.setup()
from context_audit.models import BusinessUnit

all_hq = BusinessUnit.objects.filter(unit_type="hq_function")
names_list = list(all_hq.values_list("name", flat=True))

# No XSS payloads stored
bad_stored = [n for n in names_list if "<" in n or ">" in n or "script" in n.lower() and n not in valid]
check("No HTML/script in stored data", len(bad_stored) == 0, f"Found: {bad_stored}")

# No SQL injection stored
sql_stored = [n for n in names_list if "1=1" in n or "DROP" in n or "UNION" in n]
check("No SQL injection in stored data", len(sql_stored) == 0, f"Found: {sql_stored}")

print(f"  Total HQ Functions in DB: {len(names_list)}")
print(f"  Sample: {names_list[:5]}")

# ======== TEST 6: GET still works ========
print("\n--- Test 6: GET Endpoints Still Work ---")
status, body, err = req("GET", "/api/audit/hq-functions/")
check("GET /api/audit/hq-functions/", status == 200, f"got {status}")
status, body, err = req("GET", "/api/audit/units/")
check("GET /api/audit/units/", status == 200, f"got {status}")

# ======== SUMMARY ========
print("\n" + "=" * 60)
print("SUMMARY")
print("=" * 60)
print(f"Passed: {passed}")
print(f"Failed: {failed}")
if failed == 0:
    print("\n*** ALL TESTS PASSED ***")
else:
    print(f"\n*** {failed} TEST(S) FAILED ***")
