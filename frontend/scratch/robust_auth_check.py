import os

filepath = r"c:\Users\Vimala\Desktop\qmap_app\backend\accounts\serializers.py"
with open(filepath, 'r', encoding='utf-8') as f:
    content = f.read()

# Make the authorization check more robust by stripping whitespace and ignoring case
old_validate_logic = """        mapping = getattr(settings, 'ROLE_EMAIL_MAPPING', {})
        allowed_emails = mapping.get(role, [])
        
        if allowed_emails and email not in allowed_emails:
            raise serializers.ValidationError({
                "email": f"This email is not authorized to register as a {role}."
            })"""

new_validate_logic = """        mapping = getattr(settings, 'ROLE_EMAIL_MAPPING', {})
        # Normalize the check by stripping whitespace and converting to lowercase
        allowed_emails = [e.strip().lower() for e in mapping.get(role, [])]
        clean_email = email.strip().lower()
        
        if allowed_emails and clean_email not in allowed_emails:
            raise serializers.ValidationError({
                "email": f"This email is not authorized to register as a {role}."
            })"""

if old_validate_logic in content:
    content = content.replace(old_validate_logic, new_validate_logic)

with open(filepath, 'w', encoding='utf-8') as f:
    f.write(content)

print("Backend authorization logic updated to be case-insensitive and trim spaces.")
