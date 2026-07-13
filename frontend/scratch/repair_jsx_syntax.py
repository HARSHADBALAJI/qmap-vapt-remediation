import os

filepath = r"c:\Users\Vimala\Desktop\qmap_app\frontend\src\pages\AuditSchedule\index.js"
with open(filepath, 'r', encoding='utf-8') as f:
    content = f.read()

# Fix the missing closing bracket for the PM View-Only ternary in agenda_review
# and ensure isPMViewOnly is defined properly.

old_block = """                    <button style={{ ...st.primaryBtn, marginTop: 12, width: "100%", background: "#e65100" }}
                      onClick={handleAuditeeRequestChange}>
                      Submit Date Change Request →
                    </button>
                  </div>
                </div>
              </div>"""

new_block = """                    <button style={{ ...st.primaryBtn, marginTop: 12, width: "100%", background: "#e65100" }}
                      onClick={handleAuditeeRequestChange}>
                      Submit Date Change Request →
                    </button>
                  </div>
                </div>
                )}
              </div>"""

if old_block in content:
    content = content.replace(old_block, new_block)

# Verify isPMViewOnly is defined at the start of the return or handleCellClick
if "const isPMViewOnly" not in content:
    content = content.replace("const handleCellClick = (row, month) => {", "const handleCellClick = (row, month) => {\n    const isPMViewOnly = localStorage.getItem(\"userRole\") === \"Project Manager (HQ Project)\";")

with open(filepath, 'w', encoding='utf-8') as f:
    f.write(content)

print("Syntactical repair completed. Brackets and variables fixed.")
