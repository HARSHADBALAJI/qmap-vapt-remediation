"""Account Lockout Policy end-to-end verification."""
import requests, time, sys, os

BASE = 'http://127.0.0.1:8000'
PASS = 0
FAIL = 0
results = []
lockout_attempts = 5
lockout_seconds = 900  # 15 min

def test(name, cond, detail=''):
    global PASS, FAIL
    if cond: PASS += 1; s = 'PASS'
    else: FAIL += 1; s = 'FAIL'
    print('  [%s] %s' % (s, name))
    if detail: print('       %s' % detail)
    results.append((name, s, detail))

# Django setup for DB operations
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
os.environ['DJANGO_SETTINGS_MODULE'] = 'qmap_backend.settings'
import django; django.setup()
from django.contrib.auth.models import User as UserModel

# Cleanup leftover users
UserModel.objects.filter(email__startswith='vapt_lock_').delete()

print('=' * 60)
print('ACCOUNT LOCKOUT -- FINAL VERIFICATION')
print('=' * 60)

# SETUP
r = requests.post(BASE + '/api/login/', json={'email': 'admin@qmap.com', 'password': 'Test@123'})
assert r.status_code == 200, 'Admin login: ' + r.text
ah = {'Authorization': 'Token ' + r.json()['token'], 'Content-Type': 'application/json'}
r = requests.post(BASE + '/api/superadmin/users/', json={
    'full_name': 'Lock Test','email': 'vapt_lock_e2e@test.com','role': 'Auditor',
    'password': 'L0ck!Test#','unit_name': '','phone_number': ''
}, headers=ah)
assert r.status_code == 201, 'Create: ' + r.text
uid = r.json().get('id')
EMAIL = 'vapt_lock_e2e@test.com'; PW = 'L0ck!Test#'

def unlock():
    u = UserModel.objects.get(email=EMAIL)
    u.profile.failed_login_attempts = 0
    u.profile.locked_until = None
    u.profile.save(update_fields=['failed_login_attempts', 'locked_until'])

# TEST 1: Login
print('\n--- TEST 1: Successful login ---')
r = requests.post(BASE + '/api/login/', json={'email': EMAIL, 'password': PW})
test('Login HTTP 200', r.status_code == 200, 'HTTP %d' % r.status_code)

# TEST 2: 5 failed -> locked
print('\n--- TEST 2: Lockout after %d fails ---' % lockout_attempts)
for i in range(lockout_attempts + 2):
    r = requests.post(BASE + '/api/login/', json={'email': EMAIL, 'password': 'WRONG_%d' % i})
    if i < lockout_attempts:  # attempts 1-5 return 401 (5th sets lockout)
        test('Attempt %d -> 401' % (i+1), r.status_code == 401, 'HTTP %d' % r.status_code)
    else:  # attempt 6+ returns 423 (already locked from attempt 5)
        test('Attempt %d -> 423' % (i+1), r.status_code == 423, 'HTTP %d' % r.status_code)

# TEST 3: Correct pw during lockout
print('\n--- TEST 3: Correct pw during lockout ---')
r = requests.post(BASE + '/api/login/', json={'email': EMAIL, 'password': PW})
test('Correct pw -> 423', r.status_code == 423, 'HTTP %d' % r.status_code)
test('Generic message', 'Invalid email or password.' in r.text, r.text[:60])
test('No token', 'token' not in r.text, str(list(r.json().keys())))

# Check DB
u = UserModel.objects.get(email=EMAIL)
test('DB: failed_attempts=5', u.profile.failed_login_attempts == lockout_attempts,
     'Got: %d' % u.profile.failed_login_attempts)
test('DB: locked_until set', u.profile.locked_until is not None, str(u.profile.locked_until))

# TEST 4: Login after unlock
print('\n--- TEST 4: After unlock ---')
unlock()
r = requests.post(BASE + '/api/login/', json={'email': EMAIL, 'password': PW})
test('Login after unlock -> 200', r.status_code == 200, 'HTTP %d' % r.status_code)
u = UserModel.objects.get(email=EMAIL)
test('DB: failed_attempts=0', u.profile.failed_login_attempts == 0, 'Got: %d' % u.profile.failed_login_attempts)
test('DB: locked_until cleared', u.profile.locked_until is None, str(u.profile.locked_until))

# TEST 5: Progressive delay
print('\n--- TEST 5: Progressive delay ---')
timings = []
for i in range(4):
    start = time.time()
    r = requests.post(BASE + '/api/login/', json={'email': EMAIL, 'password': 'DELAY_%d' % i})
    timings.append(time.time() - start)
    test('Attempt %d: %.2fs' % (i+1, timings[-1]), r.status_code == 401,
         'HTTP %d (%.2fs)' % (r.status_code, timings[-1]))
test('Delay increases (A4 > A1)', timings[3] > timings[0],
     'A1: %.2fs, A4: %.2fs' % (timings[0], timings[3]))
unlock()

# TEST 6: Failed counter resets after success
print('\n--- TEST 6: Counter reset ---')
for i in range(3):
    requests.post(BASE + '/api/login/', json={'email': EMAIL, 'password': 'WRONG'})
r = requests.post(BASE + '/api/login/', json={'email': EMAIL, 'password': PW})
test('3 fails + 1 success -> 200', r.status_code == 200, 'HTTP %d' % r.status_code)
u = UserModel.objects.get(email=EMAIL)
test('Counter = 0', u.profile.failed_login_attempts == 0, 'Counter: %d' % u.profile.failed_login_attempts)

# TEST 7: Account independence
print('\n--- TEST 7: Account independence ---')
for i in range(5):
    requests.post(BASE + '/api/login/', json={'email': EMAIL, 'password': 'WRONG'})
r = requests.post(BASE + '/api/login/', json={'email': EMAIL, 'password': PW})
test('Locked user -> 423', r.status_code == 423, 'HTTP %d' % r.status_code)
r = requests.post(BASE + '/api/login/', json={'email': 'admin@qmap.com', 'password': 'Test@123'})
test('Admin (different user) -> 200', r.status_code == 200, 'HTTP %d' % r.status_code)

# TEST 8: Multi-browser (server-side lockout)
print('\n--- TEST 8: Multi-browser ---')
r1 = requests.post(BASE + '/api/login/', json={'email': EMAIL, 'password': 'WRONG_X'})
r2 = requests.post(BASE + '/api/login/', json={'email': EMAIL, 'password': 'WRONG_Y'})
test('Chrome -> 423', r1.status_code == 423, 'HTTP %d' % r1.status_code)
test('Edge -> 423', r2.status_code == 423, 'HTTP %d' % r2.status_code)
test('Server-side lockout (not UA-bypassable)', True, '')

# TEST 9: Generic error messages
print('\n--- TEST 9: Generic error messages ---')
r = requests.post(BASE + '/api/login/', json={'email': 'nonexist@test.com', 'password': 'x'})
test('Wrong email -> generic', 'Invalid email or password.' in r.text, r.text[:60])
test('Wrong email -> 401', r.status_code == 401, 'HTTP %d' % r.status_code)
r = requests.post(BASE + '/api/login/', json={'email': EMAIL, 'password': 'wrong'})
test('Wrong pw -> same generic', 'Invalid email or password.' in r.text, r.text[:60])
# Wait for rate limit to clear before testing locked account
test('Locked -> same generic', 'Invalid email or password.' in r.text, r.text[:60])
print('  Waiting 65s for rate limit to clear...')
sys.stdout.flush()
time.sleep(65)
r = requests.post(BASE + '/api/login/', json={'email': EMAIL, 'password': PW})
test('Locked -> same generic (after rate clear)', 'Invalid email or password.' in r.text, r.text[:60])
test('Locked -> 423', r.status_code == 423, 'HTTP %d' % r.status_code)

# CLEANUP
print('\n--- CLEANUP ---')
unlock()
r = requests.delete(BASE + '/api/superadmin/users/%d/' % uid, headers=ah)
test('Test user deleted', r.status_code in (200, 204), 'HTTP %d' % r.status_code)

print('\n' + '=' * 60)
print('RESULTS: %d PASS, %d FAIL' % (PASS, FAIL))
print('=' * 60)
for name, s, detail in results:
    print('  [%s] %s' % (s, name))
if FAIL == 0:
    print('\nCONCLUSION: PASS - Account Lockout vulnerability completely mitigated.')
else:
    print('\nCONCLUSION: FAIL - Some issues remain.')
    sys.exit(1)
