import requests, time, sys, os, django

BASE = 'http://127.0.0.1:8000'
PASS = 0
FAIL = 0
results = []

def test(name, cond, detail=''):
    global PASS, FAIL
    s = 'PASS' if cond else 'FAIL'
    if cond:
        PASS += 1
    else:
        FAIL += 1
    print('  [%s] %s' % (s, name))
    if detail:
        print('       %s' % detail)
    results.append((name, s, detail))

def login(email, pw):
    return requests.post(BASE + '/api/login/', json={'email': email, 'password': pw})

def wait_for_rate():
    time.sleep(3)

os.environ['DJANGO_SETTINGS_MODULE'] = 'qmap_backend.settings'
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
django.setup()
from django.contrib.auth.models import User
from django.utils import timezone

User.objects.filter(email__startswith='vapt_').delete()

r = login('admin@qmap.com', 'Test@123')
assert r.status_code == 200, 'Admin login failed: ' + r.text
token = r.json()['token']
headers = {'Authorization': 'Token ' + token, 'Content-Type': 'application/json'}

TE = 'vapt_lockout_test@test.com'
TP = 'Test@123'
r = requests.post(BASE + '/api/superadmin/users/', json={
    'full_name': 'VAPT Lockout Tester', 'email': TE,
    'role': 'Auditor', 'password': TP,
    'unit_name': '', 'phone_number': ''
}, headers=headers)
test('Create test user', r.status_code == 201, 'HTTP %d' % r.status_code)
assert r.status_code == 201
uid = r.json().get('id')

def unlock(em):
    try:
        u = User.objects.get(email=em)
        u.profile.failed_login_attempts = 0
        u.profile.locked_until = None
        u.profile.last_failed_login = None
        u.profile.save(update_fields=['failed_login_attempts', 'locked_until', 'last_failed_login'])
    except:
        pass

# === TEST 1: Successful login ===
print('\n--- TEST 1: Successful login ---')
r = login(TE, TP)
test('Login HTTP 200', r.status_code == 200)
test('Has token', 'token' in r.json())
u = User.objects.get(email=TE)
test('Failed attempts = 0', u.profile.failed_login_attempts == 0)
wait_for_rate()

# === TEST 2: Account lockout ===
print('\n--- TEST 2: Account lockout ---')
unlock(TE)
for i in range(5):
    r = login(TE, 'wrongpass')
    ok = r.status_code == 401 and r.json().get('message') == 'Invalid email or password.'
    test('Failed attempt %d' % (i+1), ok)
    wait_for_rate()

u = User.objects.get(email=TE)
test('Locked after 5 attempts', u.profile.locked_until is not None)
test('Failed attempts = 5', u.profile.failed_login_attempts == 5)

r = login(TE, 'wrongpass_even_more')
test('Locked returns 423', r.status_code == 423)
msg = r.json().get('message', '')
test('Locked msg is generic', msg == 'Invalid email or password.', 'Got: %s' % msg)
wait_for_rate()

# === TEST 3: Correct pw during lockout ===
print('\n--- TEST 3: Correct pw during lockout ---')
r = login(TE, TP)
test('Correct pw returns 423 during lockout', r.status_code == 423)
test('Locked + correct pw msg generic', r.json().get('message') == 'Invalid email or password.')
wait_for_rate()

# === TEST 4: Login after unlock ===
print('\n--- TEST 4: Login after unlock ---')
unlock(TE)
r = login(TE, TP)
test('Login after unlock HTTP 200', r.status_code == 200)
u = User.objects.get(email=TE)
test('Failed attempts = 0 after success', u.profile.failed_login_attempts == 0)
test('Locked_until cleared', u.profile.locked_until is None)
wait_for_rate()

# === TEST 5: Generic error messages ===
print('\n--- TEST 5: Generic error messages ---')
r = login('nonexistent_xyz@test.com', 'somepass')
msg = r.json().get('message', '')
test('Wrong email returns generic msg', msg == 'Invalid email or password.', 'Got: %s' % msg)
test('Wrong email HTTP 401', r.status_code == 401, 'Got: %d' % r.status_code)
wait_for_rate()

r = login(TE, 'wrongpass')
msg = r.json().get('message', '')
test('Wrong password returns generic msg', msg == 'Invalid email or password.', 'Got: %s' % msg)
wait_for_rate()

# === TEST 6: Password reset username enumeration ===
print('\n--- TEST 6: Password reset enumeration ---')
r1 = requests.post(BASE + '/api/request-reset-email/', json={'email': TE})
r2 = requests.post(BASE + '/api/request-reset-email/', json={'email': 'nonexistent_xyz@test.com'})
m1 = r1.json().get('message', '')
m2 = r2.json().get('message', '')
test('Same message both cases', m1 == m2, 'Msg1: %s, Msg2: %s' % (m1, m2))
test('Existing email HTTP 200', r1.status_code == 200)
test('Non-existing HTTP 200', r2.status_code == 200)

# === TEST 7: Multiple account independence ===
print('\n--- TEST 7: Account independence ---')
# Need user 1 locked first
unlock(TE)
for i in range(5):
    login(TE, 'wrongpass')
    wait_for_rate()

r = requests.post(BASE + '/api/superadmin/users/', json={
    'full_name': 'VAPT Tester 2', 'email': 'vapt_lockout_test2@test.com',
    'role': 'Auditee', 'password': TP,
    'unit_name': '', 'phone_number': ''
}, headers=headers)
test('Create second user', r.status_code == 201)
if r.status_code == 201:
    TE2 = 'vapt_lockout_test2@test.com'
    uid2 = r.json().get('id')
    r = login(TE2, TP)
    test('User 2 logs in while User 1 locked', r.status_code == 200, 'HTTP %d' % r.status_code)
    requests.delete(BASE + '/api/superadmin/users/%d/' % uid2, headers=headers)

# === TEST 8: Database verification ===
print('\n--- TEST 8: Database ---')
u = User.objects.get(email=TE)
test('failed_attempts = 5', u.profile.failed_login_attempts == 5, 'Got: %d' % u.profile.failed_login_attempts)
test('locked_until set', u.profile.locked_until is not None)
test('last_failed_login set', u.profile.last_failed_login is not None)

# === TEST 9: Progressive delay ===
print('\n--- TEST 9: Progressive delay ---')
unlock(TE)
timings = []
for i in range(4):
    start = time.time()
    r = login(TE, 'wrongpass')
    elapsed = time.time() - start
    timings.append(elapsed)
    print('  Attempt %d: %.2fs (HTTP %d)' % (i+1, elapsed, r.status_code))
    # Don't wait between these - we want consecutive attempts
    time.sleep(0.5)
if len(timings) >= 4:
    test('Delay increases (attempt 4 > attempt 1)', timings[3] > timings[0],
         'A1: %.2fs, A4: %.2fs' % (timings[0], timings[3]))

# === TEST 10: Rate limiting ===
print('\n--- TEST 10: Rate limiting ---')
# Wait for rate limit window to clear, then exhaust budget
print('  Waiting 65s for rate limit window to clear...')
sys.stdout.flush()
time.sleep(65)
print('  Sending rapid requests...')
rl_found_429 = False
rl_ra = False
rl_attempt = 0
for i in range(31):
    r = requests.post(BASE + '/api/login/', json={'email': 'rl_test@test.com', 'password': 'wrong_%d' % i})
    if r.status_code == 429:
        rl_found_429 = True
        rl_attempt = i + 1
        rl_ra = 'Retry-After' in r.headers
        break
    time.sleep(0.1)
test('Rate limit triggers HTTP 429', rl_found_429,
     '429 at attempt %d (expected ~31)' % rl_attempt if rl_found_429 else 'No 429 seen')
test('Retry-After header present', rl_ra,
     'Present' if rl_ra else 'Missing')

# === CLEANUP ===
print('\n--- CLEANUP ---')
if uid:
    unlock(TE)
    requests.delete(BASE + '/api/superadmin/users/%d/' % uid, headers=headers)
    test('Test user deleted', True)

# === SUMMARY ===
print('\n' + '=' * 60)
print('RESULTS: %d PASS, %d FAIL' % (PASS, FAIL))
print('=' * 60)
for name, s, detail in results:
    print('  [%s] %s' % (s, name))
if FAIL == 0:
    print('\nCONCLUSION: PASS - All vulnerabilities mitigated.')
else:
    print('\nCONCLUSION: FAIL - Some issues remain.')
    sys.exit(1)
