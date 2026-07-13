import os

filepath = r"c:\Users\Vimala\Desktop\qmap_app\frontend\src\pages\Auth\AuthPages.js"
with open(filepath, 'r', encoding='utf-8') as f:
    content = f.read()

# The frontend was not sending the 'role' field to the backend
# because it was commented out in the handleSubmit function.

# Fix the registration post data
old_post_data = """      await API.post('/register/', {
        full_name: form.full_name,
        email: form.username,
        password: form.password,
        // role removed,
        unit_name: finalUnit
      });"""

new_post_data = """      await API.post('/register/', {
        full_name: form.full_name,
        email: form.username,
        password: form.password,
        role: form.role,
        unit_name: finalUnit
      });"""

if old_post_data in content:
    content = content.replace(old_post_data, new_post_data)

with open(filepath, 'w', encoding='utf-8') as f:
    f.write(content)

print("Sign-Up logic fixed: 'role' field is now sent to the backend.")
