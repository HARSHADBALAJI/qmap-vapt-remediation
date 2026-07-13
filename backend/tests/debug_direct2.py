import django, os
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'qmap_backend.settings')
django.setup()

from accounts.serializers import ChangePasswordSerializer

# Test direct serializer validation
serializer = ChangePasswordSerializer(data={
    'old_password': 'FreshInit@123',
    'new_password': ' Leading1!',
    'confirm_password': ' Leading1!'
})
valid = serializer.is_valid()
print(f'Serializer valid: {valid}')
print(f'Serializer errors: {serializer.errors}')
if valid:
    print(f'Validated data new_password: "{serializer.validated_data["new_password"]}"')
    print(f'Validated data confirm_password: "{serializer.validated_data["confirm_password"]}"')

# Also test trailing space
serializer2 = ChangePasswordSerializer(data={
    'old_password': 'FreshInit@123',
    'new_password': 'Trailing1! ',
    'confirm_password': 'Trailing1! '
})
valid2 = serializer2.is_valid()
print(f'\nTrailing space - Valid: {valid2}')
print(f'Errors: {serializer2.errors}')
