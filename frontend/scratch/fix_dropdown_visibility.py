import os

filepath = r"c:\Users\Vimala\Desktop\qmap_app\frontend\src\pages\AuditSchedule\index.js"
with open(filepath, 'r', encoding='utf-8') as f:
    content = f.read()

# Add menuPortalTarget and zIndex to fix the overflow/visibility issue
old_select_code = 'placeholder=\"Search and select departments...\"'
new_select_code = 'placeholder=\"Search and select departments...\" menuPortalTarget={document.body}'

if old_select_code in content:
    content = content.replace(old_select_code, new_select_code)

# Also add the menuPortal zIndex to the styles object
old_style_end = "fontSize: 12\n                            })\n                          }}"
new_style_end = """fontSize: 12
                            }),
                            menuPortal: (base) => ({ ...base, zIndex: 9999 })
                          }}"""

if old_style_end in content:
    content = content.replace(old_style_end, new_style_end)

with open(filepath, 'w', encoding='utf-8') as f:
    f.write(content)

print("Dropdown visibility fixed with menu portal.")
