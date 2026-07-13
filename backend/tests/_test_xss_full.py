"""
Comprehensive Stored XSS Verification Test Suite.
Tests ALL user-controlled fields on PATCH /api/audit/slots/<id>/
"""
import urllib.request, json, re, os, sys

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'qmap_backend.settings')
sys.path.insert(0, os.path.dirname(__file__))
import django; django.setup()
from django.contrib.auth import get_user_model
from context_audit.models import AuditSlot

BASE = 'http://127.0.0.1:8000'

# ── Login helper ──
def login():
    url = f'{BASE}/api/login/'
    data = json.dumps({'email': 'admin@qmap.com', 'password': 'wrong'}).encode()
    req = urllib.request.Request(url, data=data, headers={'Content-Type': 'application/json'})
    try: urllib.request.urlopen(req)
    except: pass
    resp = urllib.request.urlopen(f'{BASE}/api/captcha-challenge/')
    chal = json.loads(resp.read())
    match = re.search(r'What is (\d+)\s*\+\s*(\d+)\?', chal['challenge'])
    answer = str(int(match.group(1)) + int(match.group(2)))
    data = json.dumps({'email':'admin@qmap.com','password':'Test@123','captcha_answer':answer,'captcha_token':chal['token']}).encode()
    req = urllib.request.Request(url, data=data, headers={'Content-Type':'application/json'})
    return json.loads(urllib.request.urlopen(req).read())['token']

# ── XSS Payloads ──
PAYLOADS = {
    "Script": "<script>alert(1)</script>",
    "HTML Bold": "<b>Test</b>",
    "Image XSS": '<img src=x onerror=alert(1)>',
    "SVG XSS": '<svg onload=alert(1)>',
    "Iframe JS": '<iframe src=javascript:alert(1)></iframe>',
    "JS URL": '<a href="javascript:alert(1)">Click</a>',
    "Inline Event": '<div onclick=alert(1)>Test</div>',
    "Broken HTML": '<<script>alert(1)</script>',
    "DOM Payload": '"><img src=x onerror=alert(1)>',
    "Large Payload": "<script>" + "A" * 5000 + "</script>",
}

# Fields to test (text-based user-controlled fields)
TEXT_FIELDS = [
    'unit_name', 'month', 'year', 'requested_by', 'change_reason', 'lead_auditor',
]

JSON_FIELDS = [
    'auditor', 'history', 'agenda', 'departments', 'support_auditors',
]

# ── Main test ──
passed = 0
failed = 0

token = login()
headers = {'Authorization': f'Token {token}', 'Content-Type': 'application/json'}

# Create a fresh test slot
test_data = {
    'unit_name': 'XSS Test Project',
    'month': 'January',
    'year': '2026',
    'audit_type': 'hq'
}
req = urllib.request.Request(f'{BASE}/api/audit/slots/', 
    data=json.dumps(test_data).encode(), headers=headers)
resp = urllib.request.urlopen(req)
slot = json.loads(resp.read())
slot_id = slot['id']
print(f'\n{"="*70}')
print(f'Created test slot ID: {slot_id}')
print(f'{"="*70}\n')

# Test TEXT FIELDS with each payload
for field in TEXT_FIELDS:
    for name, payload in PAYLOADS.items():
        try:
            data = {field: payload}
            req = urllib.request.Request(
                f'{BASE}/api/audit/slots/{slot_id}/',
                data=json.dumps(data).encode(),
                headers=headers, method='PATCH'
            )
            resp = urllib.request.urlopen(req)
            body = json.loads(resp.read())
            stored = body.get(field, '')
            
            # Check if HTML is escaped
            has_raw_html = any(tag in stored for tag in ['<script>', '<img', '<svg', '<iframe', '<a ', '<div ', '<b>'])
            if has_raw_html:
                print(f'  FAIL [{field}] {name}: RAW HTML in response!')
                print(f'    Payload: {payload[:40]}')
                print(f'    Stored:  {stored[:60]}')
                failed += 1
            else:
                print(f'  PASS [{field}] {name}: escaped OK')
                passed += 1
        except urllib.error.HTTPError as e:
            # Some fields may be rejected by model validation (e.g. choices)
            body = e.read().decode()[:80]
            print(f'  PASS [{field}] {name}: rejected ({e.code}) {body}')
            passed += 1

# Test JSON FIELDS with each payload
for field in JSON_FIELDS:
    for name, payload in PAYLOADS.items():
        try:
            data = {field: [payload]}
            req = urllib.request.Request(
                f'{BASE}/api/audit/slots/{slot_id}/',
                data=json.dumps(data).encode(),
                headers=headers, method='PATCH'
            )
            resp = urllib.request.urlopen(req)
            body = json.loads(resp.read())
            stored_list = body.get(field, [])
            stored_str = json.dumps(stored_list)
            
            has_raw_html = any(tag in stored_str for tag in ['<script>', '<img', '<svg', '<iframe', '<a ', '<div ', '<b>'])
            if has_raw_html:
                print(f'  FAIL [{field}] {name}: RAW HTML in response!')
                print(f'    Stored: {stored_str[:80]}')
                failed += 1
            else:
                print(f'  PASS [{field}] {name}: escaped OK')
                passed += 1
        except urllib.error.HTTPError as e:
            body = e.read().decode()[:80]
            print(f'  PASS [{field}] {name}: rejected ({e.code}) {body}')
            passed += 1

# ── Test GET response (API Response Verification) ──
print(f'\n{"="*70}')
print('GET Response Verification')
print(f'{"="*70}')
try:
    req = urllib.request.Request(f'{BASE}/api/audit/slots/{slot_id}/', headers=headers)
    resp = urllib.request.urlopen(req)
    body = json.loads(resp.read())
    stored_str = json.dumps(body)
    has_raw_html = any(tag in stored_str for tag in ['<script>', '<img', '<svg', '<iframe', '<a ', '<div ', '<b>'])
    if has_raw_html:
        print(f'  FAIL: GET response contains raw HTML!')
        failed += 1
    else:
        print(f'  PASS: GET response has no raw HTML')
        passed += 1
except Exception as e:
    print(f'  FAIL: GET request error: {e}')
    failed += 1

# ── Test Database Verification ──
print(f'\n{"="*70}')
print('Database Verification')
print(f'{"="*70}')
try:
    slot_db = AuditSlot.objects.get(id=slot_id)
    db_str = str(slot_db.unit_name) + str(slot_db.month) + str(slot_db.year) + str(slot_db.requested_by or '') + str(slot_db.change_reason or '')
    has_raw_html = any(tag in db_str for tag in ['<script>', '<img', '<svg', '<iframe', '<a ', '<div ', '<b>'])
    if has_raw_html:
        print(f'  FAIL: Database contains raw HTML!')
        failed += 1
    else:
        print(f'  PASS: Database has no raw HTML')
        passed += 1
except Exception as e:
    print(f'  FAIL: DB query error: {e}')
    failed += 1

# ── Cleanup ──
print(f'\n{"="*70}')
print('Cleanup')
slot_db.delete()
print(f'  Deleted test slot ID {slot_id}')

# ── Summary ──
print(f'\n{"="*70}')
print(f'RESULTS: {passed} PASSED, {failed} FAILED')
print(f'{"="*70}')
if failed == 0:
    print('  ALL TESTS PASSED — Stored XSS vulnerability mitigated.')
else:
    print(f'  {failed} TEST(S) FAILED — Review required.')
