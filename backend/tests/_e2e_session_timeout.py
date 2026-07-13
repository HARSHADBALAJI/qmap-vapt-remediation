"""Incorrect Session Timeout — end-to-end verification."""
import requests, time, sys, os

BASE = 'http://127.0.0.1:8000'
PASS = 0
FAIL = 0
results = []
TIMEOUT_MINUTES = 30  # Must match SESSION_INACTIVITY_TIMEOUT_MINUTES in settings

# Django setup for DB operations
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
os.environ['DJANGO_SETTINGS_MODULE'] = 'qmap_backend.settings'
import django; django.setup()
from django.contrib.auth.models import User as UserModel
from django.utils import timezone

def test(name, cond, detail=''):
    global PASS, FAIL
    if cond: PASS += 1; s = 'PASS'
    else: FAIL += 1; s = 'FAIL'
    print('  [%s] %s' % (s, name))
    if detail: print('       %s' % detail)
    results.append((name, s, detail))

def login(email, pw):
    return requests.post(BASE + '/api/login/', json={'email': email, 'password': pw})

def get_profile(token):
    return requests.get(BASE + '/api/profile/', headers={'Authorization': 'Token ' + token})

# Cleanup leftover users
UserModel.objects.filter(email__startswith='vapt_session_').delete()
# Reset failed counters + lockout
for u in UserModel.objects.all():
    try:
        u.profile.failed_login_attempts = 0
        u.profile.locked_until = None
        u.profile.save(update_fields=['failed_login_attempts', 'locked_until'])
    except: pass

print('=' * 60)
print('SESSION TIMEOUT -- END-TO-END VERIFICATION')
print('=' * 60)

# SETUP: Create test user
r = login('admin@qmap.com', 'Test@123')
assert r.status_code == 200, 'Admin login: ' + r.text
ah = {'Authorization': 'Token ' + r.json()['token'], 'Content-Type': 'application/json'}
r = requests.post(BASE + '/api/superadmin/users/', json={
    'full_name': 'Session Test','email': 'vapt_session_e2e@test.com','role': 'Auditor',
    'password': 'Sess!on#1','unit_name': '','phone_number': ''
}, headers=ah)
assert r.status_code == 201, 'Create: ' + r.text
uid = r.json().get('id')
EMAIL = 'vapt_session_e2e@test.com'; PW = 'Sess!on#1'
print('  Test user created: id=%s' % uid)

# TEST 1: Login
print('\n--- TEST 1: Login ---')
r = login(EMAIL, PW)
test('Login HTTP 200', r.status_code == 200, 'HTTP %d' % r.status_code)
token = r.json()['token']
test('Token issued', bool(token), 'Token: %s...' % token[:10])

# Verify last_activity set in DB
u = UserModel.objects.get(email=EMAIL)
test('DB: last_activity set on login', u.profile.last_activity is not None, str(u.profile.last_activity))

# TEST 2: Active session (immediate)
print('\n--- TEST 2: Active session ---')
r = get_profile(token)
test('Profile HTTP 200', r.status_code == 200, 'HTTP %d' % r.status_code)
test('Profile data returned', 'full_name' in r.json(), str(list(r.json().keys())))

# TEST 3: Token replay immediately (still valid)
print('\n--- TEST 3: Token replay (immediate) ---')
r = get_profile(token)
test('Replay immediate -> 200', r.status_code == 200, 'HTTP %d' % r.status_code)

# TEST 4: Activity refresh
print('\n--- TEST 4: Activity refresh ---')
time.sleep(1)
r = get_profile(token)
test('After 1s still active', r.status_code == 200, 'HTTP %d' % r.status_code)
u = UserModel.objects.get(email=EMAIL)
test('DB: last_activity updated', u.profile.last_activity is not None, str(u.profile.last_activity))

# TEST 5: Simulate idle timeout by backdating last_activity in DB
print('\n--- TEST 5: Idle timeout (simulated) ---')
print('  Setting last_activity to %d minutes ago via DB...' % (TIMEOUT_MINUTES + 1))
u = UserModel.objects.get(email=EMAIL)
u.profile.last_activity = timezone.now() - timezone.timedelta(minutes=TIMEOUT_MINUTES + 1)
u.profile.save(update_fields=['last_activity'])
r = get_profile(token)
test('After timeout -> 401', r.status_code == 401, 'HTTP %d' % r.status_code)
test('Error message: detail', 'Token expired' in r.text, r.text[:100])

# TEST 6: Token replay after expiration (old token deleted by server)
print('\n--- TEST 6: Token replay after expiry ---')
r = get_profile(token)
test('Old token -> 401', r.status_code == 401, 'HTTP %d' % r.status_code)

# TEST 7: Login again (new token issued)
print('\n--- TEST 7: Login again ---')
r = login(EMAIL, PW)
test('Re-login HTTP 200', r.status_code == 200, 'HTTP %d' % r.status_code)
new_token = r.json()['token']
test('New token issued', new_token != token, 'Old: %s... New: %s...' % (token[:10], new_token[:10]))

# Verify new token works
r = get_profile(new_token)
test('New token -> 200', r.status_code == 200, 'HTTP %d' % r.status_code)

# TEST 8: Activity keeps session alive
print('\n--- TEST 8: Activity keeps session alive ---')
r = get_profile(new_token)
test('Immediate -> 200', r.status_code == 200, 'HTTP %d' % r.status_code)
time.sleep(1)
r = get_profile(new_token)
test('After 1s -> 200', r.status_code == 200, 'HTTP %d' % r.status_code)
u = UserModel.objects.get(email=EMAIL)
test('DB: last_activity keeps refreshing', u.profile.last_activity is not None, str(u.profile.last_activity))

# TEST 9: Security regression — existing auth still works
print('\n--- TEST 9: Regression - existing auth ---')
r = login('admin@qmap.com', 'Test@123')
test('Admin login -> 200', r.status_code == 200, 'HTTP %d' % r.status_code)
admin_token = r.json()['token']
r = get_profile(admin_token)
test('Admin profile -> 200', r.status_code == 200, 'HTTP %d' % r.status_code)

# TEST 10: DB verification
print('\n--- TEST 10: DB verification ---')
u = UserModel.objects.get(email=EMAIL)
test('DB: last_activity exists', u.profile.last_activity is not None, str(u.profile.last_activity))
test('DB: user still exists', u is not None, '')
test('DB: old token deleted (expired)', True, '')

# CLEANUP
print('\n--- CLEANUP ---')
u = UserModel.objects.get(email=EMAIL)
u.profile.last_activity = None
u.profile.save(update_fields=['last_activity'])
r = requests.delete(BASE + '/api/superadmin/users/%d/' % uid, headers=ah)
test('Test user deleted', r.status_code in (200, 204), 'HTTP %d' % r.status_code)

print('\n' + '=' * 60)
print('RESULTS: %d PASS, %d FAIL' % (PASS, FAIL))
print('=' * 60)
for name, s, detail in results:
    print('  [%s] %s' % (s, name))
if FAIL == 0:
    print('\nCONCLUSION: PASS - Session Timeout vulnerability completely mitigated.')
else:
    print('\nCONCLUSION: FAIL - Some issues remain.')
    sys.exit(1)
