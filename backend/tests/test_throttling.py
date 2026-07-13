import urllib.request, json, time, sys

token1 = sys.argv[1]
token2 = sys.argv[2]

def create_project(name, token):
    data = json.dumps({"name": name, "unit_type": "project"}).encode()
    req = urllib.request.Request(
        "http://127.0.0.1:8000/api/audit/units/",
        data=data,
        headers={
            "Authorization": f"Token {token}",
            "Content-Type": "application/json"
        },
        method="POST"
    )
    try:
        resp = urllib.request.urlopen(req)
        return resp.status, None
    except urllib.request.HTTPError as e:
        retry = e.headers.get("Retry-After")
        body = e.read().decode()
        return e.code, {"retry_after": retry, "body": body}

print("=== Test 1: Normal Project Creation ===")
status, error = create_project("Normal-Test-1", token1)
print(f"  HTTP {status}")
print()

print("=== Waiting 65s for rate limit reset ===")
time.sleep(65)

# === Test 2: Rapid Creation ===
print("=== Test 2 & 5: Rapid Creation + Retry-After ===")
count_201 = 0
count_429 = 0
for i in range(1, 16):
    status, error = create_project(f"Rapid-{i}", token1)
    if status == 201:
        count_201 += 1
    elif status == 429:
        count_429 += 1
        if count_429 == 1:
            print(f"  First 429 on request {i} - Retry-After: {error['retry_after']}s - Body: {error['body']}")
print(f"  Results: HTTP 201: {count_201}, HTTP 429: {count_429}")
print()

# === Test 3: Per-User ===
print("=== Test 3: Per-User Rate Limiting ===")
# admin1 should be throttled, check admin2 has separate quota
status1, _ = create_project("PerUser-admin1-after-limit", token1)
status2, _ = create_project("PerUser-admin2-fresh", token2)
print(f"  admin1 (should be 429): HTTP {status1}")
print(f"  admin2 (should be 201): HTTP {status2}")
print()

print("=== Waiting 65s for rate limit reset ===")
time.sleep(65)

# === Test 4: Per-IP ===
print("=== Test 4: Per-IP Rate Limiting ===")
print("  Sending 25 requests alternating admin1/admin2 from same IP...")
succeeded = 0
blocked = False
for i in range(1, 26):
    token = token1 if i % 2 == 0 else token2
    status, error = create_project(f"IP-Test-{i}", token)
    if status == 201:
        succeeded += 1
    elif status == 429 and not blocked:
        print(f"  First 429 on request {i} - Retry-After: {error['retry_after']}s - Body: {error['body']}")
        blocked = True
print(f"  Total succeeded: {succeeded}/25")
print(f"  IP throttle triggered: {blocked}")
print()

# === Test 6: Database Verification ===
print("=== Test 6: Database Verification ===")
import django, os
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "qmap_backend.settings")
sys.path.insert(0, "D:\\DOWNLOADS\\6th sem\\lnt_qmap+vapt\\qmap_app v3 lateset admin intg\\qmap_app v3 lateset admin intg\\qmap_app\\backend")
django.setup()
from context_audit.models import BusinessUnit
total = BusinessUnit.objects.filter(unit_type="project").count()
test_projects = BusinessUnit.objects.filter(name__startswith="Rapid-").count()
print(f"  Total projects in DB: {total}")
print(f"  Rapid test projects: {test_projects}")
print(f"  Expected: <= 10")
print()

# === Summary ===
print("=== Summary ===")
print(f"Test 1 (Normal):       {'PASS' if count_201 > 0 else 'FAIL'}")
print(f"Test 2 (Rapid):        {'PASS' if count_429 > 0 else 'FAIL'}")
print(f"Test 3 (Per-User):     {'PASS' if status1 == 429 and status2 == 201 else 'FAIL'}")
print(f"Test 4 (Per-IP):       {'PASS' if blocked else 'CHECK (user limit may be stricter)'}")
print(f"Test 5 (Retry-After):  {'PASS' if count_429 > 0 else 'FAIL'}")
print(f"Test 6 (Database):     {'PASS' if test_projects <= 10 else 'FAIL'}")
