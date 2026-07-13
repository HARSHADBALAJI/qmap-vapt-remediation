import urllib.request, json, re

# Reset admin's failed attempts
import django, os
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'qmap_backend.settings')
django.setup()
from accounts.models import UserProfile
profile = UserProfile.objects.get(user_id=8)
profile.failed_login_attempts = 0
profile.save()
print('Reset failed_login_attempts to 0')

url = 'http://127.0.0.1:8000/api/login/'
email = 'admin@qmap.com'
correct_pw = 'Test@123'

# Fail 3 times
for i in range(3):
    data = json.dumps({'email': email, 'password': 'wrong'}).encode()
    req = urllib.request.Request(url, data=data, headers={'Content-Type': 'application/json'})
    try:
        resp = urllib.request.urlopen(req)
        print(f'Fail {i+1}: {resp.status}')
    except urllib.error.HTTPError as e:
        print(f'Fail {i+1}: {e.code} {e.read().decode()[:100]}')

# Get captcha challenge
resp = urllib.request.urlopen('http://127.0.0.1:8000/api/captcha-challenge/')
chal = json.loads(resp.read())
challenge = chal['challenge']
token = chal['token']
print(f'\nChallenge: {challenge}')
print(f'Token: {token[:30]}...')

# Solve the math challenge
match = re.search(r'What is (\d+)\s*\+\s*(\d+)\?', challenge)
if match:
    answer = str(int(match.group(1)) + int(match.group(2)))
    print(f'Answer: {answer}')
    
    # Login with correct password + captcha
    data = json.dumps({
        'email': email,
        'password': correct_pw,
        'captcha_answer': answer,
        'captcha_token': token
    }).encode()
    req = urllib.request.Request(url, data=data, headers={'Content-Type': 'application/json'})
    try:
        resp = urllib.request.urlopen(req)
        body = json.loads(resp.read())
        print(f'\nLogin success! Token: {body["token"][:30]}...')
    except urllib.error.HTTPError as e:
        print(f'\nLogin failed: {e.code} {e.read().decode()[:200]}')
else:
    print(f'Could not parse challenge: {challenge}')
