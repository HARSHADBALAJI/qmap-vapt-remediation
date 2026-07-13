import django, os, sys
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'qmap_backend.settings')
sys.path.insert(0, os.path.dirname(__file__))
django.setup()

from accounts.serializers import ChangePasswordSerializer

s = ChangePasswordSerializer(data={
    'old_password': 'x',
    'new_password': ' Leading1!',
    'confirm_password': ' Leading1!'
})
v = s.is_valid()
print(f'Valid: {v}')
print(f'Errors: {s.errors}')
if v:
    print(f'new_password: "{s.validated_data["new_password"]}"')
    print(f'confirm_password: "{s.validated_data["confirm_password"]}"')

# Also test without leading space
s2 = ChangePasswordSerializer(data={
    'old_password': 'x',
    'new_password': 'GoodP@ss1',
    'confirm_password': 'GoodP@ss1'
})
v2 = s2.is_valid()
print(f'\nNormal test - Valid: {v2}')
print(f'Errors: {s2.errors}')
sys.stdout.flush()
