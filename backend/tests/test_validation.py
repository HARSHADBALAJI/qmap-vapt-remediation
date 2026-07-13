import urllib.request, json, sys, os

token = sys.argv[1].strip()

def req(method, path, data=None):
    url = f"http://127.0.0.1:8000{path}"
    body = json.dumps(data).encode() if data else None
    req = urllib.request.Request(url, data=body, method=method,
        headers={
            "Authorization": f"Token {token}",
            "Content-Type": "application/json"
        })
    try:
        resp = urllib.request.urlopen(req)
        return resp.status, json.loads(resp.read().decode()), None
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

print("=" * 60)
print("IMPROPER INPUT VALIDATION - HQ FUNCTIONS TESTS")
print("=" * 60)

# ============================================================
print("\n--- Test 1: Valid Input ---")
# Valid HQ function names
valid_names = [
    "QMS",
    "SCM Department",
    "Digital & IT",
    "O'Connor Site",
    "Design-Engineering",
    "HQ Function (Test)",
    "Sector 5 / Phase 2",
    "IT_Services",
    "R&D Lab #3",
    "Procurement+Logistics",
    "Engineering;Design",
    "Planning,Monitoring",
    "Quality Control:Level 1",
    "Site - A (Main)"
]
for name in valid_names:
    status, body, err = req("POST", "/api/audit/units/", {"name": name, "unit_type": "hq_function"})
    if status == 201:
        print(f"  OK: '{name}' -> HTTP {status}")
    elif status == 400:
        print(f"  REJECTED: '{name}' -> {body}")
        failed += 1
    else:
        print(f"  UNEXPECTED: '{name}' -> HTTP {status} - {body}")

# Verify by listing
status, body, err = req("GET", "/api/audit/hq-functions/")
check("GET /api/audit/hq-functions/ returns 200", status == 200)

# ============================================================
print("\n--- Test 2: Invalid Input (Business Rule Violations) ---")

# Too short (< 2 chars)
status, body, err = req("POST", "/api/audit/units/", {"name": "X", "unit_type": "hq_function"})
check("Rejects single-char name", status == 400, f"got {status}: {body}")

# Too long (> 255 chars)
long_name = "A" * 256
status, body, err = req("POST", "/api/audit/units/", {"name": long_name, "unit_type": "hq_function"})
check("Rejects >255 char name", status == 400, f"got {status}: {body}")

# Empty name
status, body, err = req("POST", "/api/audit/units/", {"name": "", "unit_type": "hq_function"})
check("Rejects empty name", status == 400, f"got {status}: {body}")

# Missing name
status, body, err = req("POST", "/api/audit/units/", {"unit_type": "hq_function"})
check("Rejects missing name", status == 400, f"got {status}: {body}")

# Invalid unit_type
status, body, err = req("POST", "/api/audit/units/", {"name": "Test", "unit_type": "invalid"})
check("Rejects invalid unit_type", status == 400, f"got {status}: {body}")

# ============================================================
print("\n--- Test 3: Special Characters ---")

# Characters that SHOULD be rejected for a name field
rejected_chars = [
    ("<script>alert(1)</script>", "HTML script tag"),
    ('" onclick="alert(1)"', "double-quote + event handler"),
    ("`backtick`", "backtick"),
    ("{braces}", "curly braces"),
    ("[brackets]", "square brackets"),
    ("pipe|value", "pipe"),
    ("back\\slash", "backslash"),
    ("dollar$ign", "dollar sign"),
    ("percent%", "percent"),
    ("caret^test", "caret"),
    ("tilde~test", "tilde"),
    ("exclaim!test", "exclamation"),
    ("question?mark", "question mark"),
    ("star*test", "asterisk"),
    ("at@sign", "at sign"),
]
for val, desc in rejected_chars:
    status, body, err = req("POST", "/api/audit/units/", {"name": val, "unit_type": "hq_function"})
    if status == 400:
        print(f"  REJECTED: {desc} '{val[:30]}' (OK)")
    else:
        print(f"  ACCEPTED: {desc} '{val[:30]}' -> HTTP {status} - SHOULD BE REJECTED")
        failed += 1

# ============================================================
print("\n--- Test 4: Security Payloads ---")
payloads = [
    ("<script>alert('xss')</script>", "XSS script tag"),
    ("' OR 1=1 --", "SQL injection OR"),
    ("\"; DROP TABLE users --", "SQL injection DROP"),
    ("javascript:alert(1)", "javascript protocol"),
    ("<img src=x onerror=alert(1)>", "XSS img onerror"),
    ("../../etc/passwd", "path traversal"),
    ("{{7*7}}", "template injection"),
    ("${7*7}", "JS template injection"),
    ("<svg/onload=alert(1)>", "XSS svg onload"),
    ("-1' UNION SELECT * FROM users--", "SQL injection UNION"),
]
for val, desc in payloads:
    status, body, err = req("POST", "/api/audit/units/", {"name": val, "unit_type": "hq_function"})
    if status == 400:
        print(f"  REJECTED: {desc} (OK)")
    else:
        print(f"  ACCEPTED: {desc} -> HTTP {status} - SHOULD BE REJECTED")
        failed += 1

# ============================================================
print("\n--- Test 5: Database Verification ---")
# Check that no malicious records were created
status, body, err = req("GET", "/api/audit/hq-functions/")
if status == 200 and isinstance(body, list):
    malicious = [b for b in body if "<script>" in str(b.get("name", ""))]
    check("No script tags in stored data", len(malicious) == 0, f"found {len(malicious)}")
    # Check valid records exist
    valid_found = [b for b in body if b.get("name") in valid_names]
    print(f"  Valid HQ functions created: {len(valid_found)}/{len(valid_names)}")
else:
    print(f"  FAIL: Could not list hq-functions - {status}")

# ============================================================
print("\n--- Test 6: Frontend Synchronization (Backend) ---")
# Verify error response structure matches frontend expectations
status, body, err = req("POST", "/api/audit/units/", {"name": "", "unit_type": "hq_function"})
if status == 400 and isinstance(body, dict):
    has_name_error = "name" in body
    check("Error response has 'name' field (matches frontend)", has_name_error)
    print(f"  Error format: {json.dumps(body, indent=2)[:200]}")
else:
    print(f"  Error response: {body}")

# ============================================================
print("\n--- Test 7: Regression - Other Endpoints Unaffected ---")
# GET list still works
status, body, err = req("GET", "/api/audit/units/")
check("GET /api/audit/units/ lists OK", status == 200)

# GET hq-functions still works
status, body, err = req("GET", "/api/audit/hq-functions/")
check("GET /api/audit/hq-functions/ lists OK", status == 200)

# ============================================================
print("\n" + "=" * 60)
print("SUMMARY")
print("=" * 60)
print(f"Passed: {passed}")
print(f"Failed: {failed}")

if failed == 0:
    print("\nALL TESTS PASSED - Validation correctly enforced")
else:
    print(f"\n{failed} test(s) failed - review required")
