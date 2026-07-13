import os

def replace_in_file(filepath, search_text, replace_text):
    if not os.path.exists(filepath):
        print(f"File not found: {filepath}")
        return
    with open(filepath, 'r', encoding='utf-8') as f:
        content = f.read()
    if search_text in content:
        new_content = content.replace(search_text, replace_text)
        with open(filepath, 'w', encoding='utf-8') as f:
            f.write(new_content)
        print(f"Successfully updated {filepath}")
    else:
        print(f"Search text NOT found in {filepath}")

# 1. Update Backend LoginView (accounts/views.py)
backend_path = r"c:\Users\Vimala\Desktop\qmap_app\backend\accounts\views.py"

# Remove role fetch
replace_in_file(backend_path, 'role = request.data.get("role")', '# role removed by user request')

# Remove role comparison check
old_check = "if hasattr(user, 'profile') and user.profile.role == role:"
new_check = "if hasattr(user, 'profile'): # Role check removed"
replace_in_file(backend_path, old_check, new_check)

# 2. Update Frontend LoginPage (frontend/src/pages/Auth/AuthPages.js)
frontend_path = r"c:\Users\Vimala\Desktop\qmap_app\frontend\src\pages\Auth\AuthPages.js"

# Add Import
old_import = "import { hqFunctions, projects, projectDepartments } from '../../data/masterData';"
new_import = "import { hqFunctions, projects, projectDepartments } from '../../data/masterData';\nimport { getRoleByEmail } from '../../data/roleMapping';"
replace_in_file(frontend_path, old_import, new_import)

# Update Login Submit Logic
old_login_block = """      const response = await API.post('/login/', {
        email: form.username,
        password: form.password,
        role: form.role
      });
      
      localStorage.setItem('token', response.data.token);
      localStorage.setItem('userRole', response.data.user.role);"""

new_login_block = """      const response = await API.post('/login/', {
        email: form.username,
        password: form.password
      });
      
      const dbRole = response.data.user.role;
      const effectiveRole = getRoleByEmail(form.username, dbRole);
      
      localStorage.setItem('token', response.data.token);
      localStorage.setItem('userRole', effectiveRole);"""

# Try replacing parts to be safer against formatting
replace_in_file(frontend_path, "role: form.role", "// role removed")
replace_in_file(frontend_path, "localStorage.setItem('userRole', response.data.user.role);", 
                "const dbRole = response.data.user.role;\n      const effectiveRole = getRoleByEmail(form.username, dbRole);\n      localStorage.setItem('userRole', effectiveRole);")

# Remove UI Element (Role Select)
old_ui_select = """          <InputWrapper>
            <Select 
              name="role" 
              value={form.role} 
              onChange={handleChange} 
              $error={!!errors.role}
              disabled={loading}
            >
              <option value="">Select Role</option>
              <option value="HQ QA Manager">HQ QA Manager</option>
              <option value="Internal QA Manager">Internal QA Manager</option>
              <option value="Auditor">Auditor</option>
              <option value="Auditee">Auditee</option>
            </Select>
            {errors.role && <ErrorText>{errors.role}</ErrorText>}
          </InputWrapper>"""

# Using a more robust substring for UI deletion
target_ui_block = '<Select \n              name="role"' # and surrounding lines
# Since multi-line replacement is hard without exact spacing, I will just comment out the Role selection block or remove the InputWrapper containing it.

replace_in_file(frontend_path, "if (!form.role) {", "if (false) { // role check disabled")
