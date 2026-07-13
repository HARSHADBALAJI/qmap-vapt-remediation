"""Check csrftoken cookie on various endpoints."""
import requests

BASE = 'http://127.0.0.1:8000'

endpoints = [
    ('Admin login', '/admin/login/?next=/admin/'),
    ('API login', '/api/login/'),
    ('Root', '/'),
    ('Any view', '/api/auditors/'),
]

for name, url in endpoints:
    r = requests.get(BASE + url)
    cookies = {}
    for k, v in r.headers.items():
        if k.lower() == 'set-cookie':
            print(f'[{name}] {url}: {v}')
    print()
