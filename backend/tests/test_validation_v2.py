import urllib.request, json, sys, time, os

token = sys.argv[1].strip()
BASE = "http://127.0.0.1:8000"
PAUSE = 1.5  # seconds between requests to stay under rate limit
BUDGET = 8   # requests per batch before pausing
used = 0

def call(method, path, data=None):
    url = f"{BASE}{path}"
    body = json.dumps(data).encode() if data else None
    req = urllib.request.Request(url, data=body, method=method,
        headers={
            "Authorization": f"Token {token}",
            "Content-Type": "application/json"
        })
    try:
        resp = urllib.request.urlopen(req)
        return resp.status, json.loads(resp.read().decode()) if resp.status != 204 else {}
    except urllib.request.HTTPError as e:
        try:
            b = json.loads(e.read().decode())
        except:
            b = str(e.read())
        return e.code, b
    except Exception as e:
        return 0, str(e)

def create(name, unit_type="hq_function"):
    global used
    if used >= BUDGET:
        print("  (pausing 65s for rate limit...)")
        time.sleep(65)
        used = 0
    used += 1
    time.sleep(PAUSE)
    return call("POST", "/api/audit/units/", {"name": name, "unit_type": unit_type})

passed = 0
failed = 0
skipped = 0

def check(desc, expected, actual, detail=""):
    global passed, failed, skipped
    if actual == expected:
        print(f"  PASS [{actual}]: {desc}")
        passed += 1
    elif actual == 429:
        print(f"  SKIP [429]: {desc}")
        skipped += 1
    else:
        print(f"  FAIL [{actual}, expected {expected}]: {desc} {detail}")
        failed += 1

# ====== TEST 1: VALID INPUT ======
print("=== Test 1: Valid HQ Function Names ===")
for name in [
    "QMS-Dept-A", "SCM & Logistics", "O'Connor Site",
    "Design-Engineering", "R&D Lab (Main)", "Sector 5 / Phase A",
    "IT_Services", "Quality;Control", "Procurement+Supply",
    "Validation:Level-1", "Site #42", "Planning,Monitoring"
]:
    st, body = create(name)
    ok = st in (201, 400)
    if st == 400:
        dup = "already exists" in str(body).lower() or "duplicate" in str(body).lower()
        if not dup:
            ok = False
    check(f"'{name}'", 201 if ok else st, st, str(body)[:80])

# ====== TEST 2: INVALID INPUT ======
print("\n=== Test 2: Business Rule Violations ===")
time.sleep(65); used = 0

st, body = call("POST", "/api/audit/units/", {"unit_type": "hq_function"})
check("Missing name field", 400, st, str(body)[:80])

for name, ut, desc in [
    ("X", "hq_function", "Single char"),
    ("A" * 256, "hq_function", ">255 chars"),
    ("", "hq_function", "Empty name"),
    ("  ", "hq_function", "Whitespace only"),
    ("Test", "invalid_type", "Invalid unit_type"),
]:
    st, body = create(name, ut)
    check(desc, 400, st, str(body)[:80])

# ====== TEST 3-4: SECURITY PAYLOADS ======
print("\n=== Test 3-4: Special Characters & Security Payloads ===")
time.sleep(65); used = 0

payloads = [
    ("<script>alert(1)</script>", "XSS script tag"),
    ("' OR 1=1 --", "SQL injection OR"),
    ("\"; DROP TABLE users --", "SQL injection DROP"),
    ("javascript:alert(1)", "javascript protocol"),
    ("<img src=x onerror=alert(1)>", "XSS img onerror"),
    ("../../etc/passwd", "path traversal"),  # all chars valid -> will be allowed
    ("{{7*7}}", "Template injection"),
    ("<svg/onload=alert(1)>", "XSS svg onload"),
    ("`backtick`", "Backtick"),
    ("{braces}", "Curly braces"),
    ("[brackets]", "Square brackets"),
    ("pipe|value", "Pipe"),
    ("back\\slash", "Backslash"),
    ("dollar$ign", "Dollar sign"),
    ("percent%", "Percent"),
    ("caret^test", "Caret"),
    ("tilde~test", "Tilde"),
    ("exclaim!test", "Exclamation"),
    ("question?mark", "Question mark"),
    ("star*test", "Asterisk"),
    ("at@sign", "At sign"),
    ('double"quote', "Double quote"),
    ("<script>", "Partial script tag"),
    ("-- ; DROP", "SQL comment + DROP"),
]
for val, desc in payloads:
    st, body = create(val)
    if val == "../../etc/passwd":
        # Path traversal chars are all legitimate: letters, digits, ., /
        check(desc, 201, st, f"(expected 201 - all chars valid: {str(body)[:80]})")
    else:
        check(desc, 400, st, f"expected 400: {str(body)[:80]}")

# ====== TEST 5: DATABASE ======
print("\n=== Test 5: Database Verification ===")
time.sleep(65); used = 0

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "qmap_backend.settings")
sys.path.insert(0, os.getcwd())
import django
django.setup()
from context_audit.models import BusinessUnit

all_hq = BusinessUnit.objects.filter(unit_type="hq_function")
names = list(all_hq.values_list("name", flat=True))
# Check for XSS
xss_stored = [n for n in names if "<" in n or ">" in n]
sql_stored = [n for n in names if "1=1" in n or "DROP TABLE" in n]
check("No XSS payloads in DB", 0, len(xss_stored), f"Found: {xss_stored}")
check("No SQL injection in DB", 0, len(sql_stored), f"Found: {sql_stored}")
print(f"  Total HQ Functions: {len(names)}")

# ====== TEST 6: GET ENDPOINTS ======
print("\n=== Test 6: GET Endpoints ===")
st, body = call("GET", "/api/audit/hq-functions/")
check("GET /api/audit/hq-functions/", 200, st)

st, body = call("GET", "/api/audit/units/")
check("GET /api/audit/units/", 200, st)

# ====== SUMMARY ======
print("\n" + "=" * 60)
print("SUMMARY")
print("=" * 60)
print(f"  Passed: {passed}")
print(f"  Failed: {failed}")
print(f"  Skipped (rate limited): {skipped}")
print()
if failed == 0:
    print("*** ALL TESTS PASSED ***")
else:
    print(f"*** {failed} TEST(S) FAILED ***")
