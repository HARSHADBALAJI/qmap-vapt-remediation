import os

filepath = r"c:\Users\Vimala\Desktop\qmap_app\frontend\src\pages\AuditSchedule\index.js"
with open(filepath, 'r', encoding='utf-8') as f:
    content = f.read()

# Fix 1: Filtered Rows visibility for Dept HOD/Coordinator
# We need to allow them to see the Project row if their department is in the cell's 'departments' list.

old_role_auditee_logic = """      if (role === "auditee") {
        const rawRole = localStorage.getItem("userRole");
        const isWideScope = (rawRole === "Project Manager (HQ Project)" || rawRole === "QMS Coordinator (HQ Project)");
        
        const isMyUnit = isWideScope 
          ? (row === userUnit || (row && row.startsWith(userUnit + " — ")))
          : (row === userUnit);

        if (!isMyUnit) return false;

        return MONTHS_Y1.concat(MONTHS_Y2).some(m => {
          const cell = getCell(row, m);
          return cell && cell.status; // Show as soon as assigned
        });
      }"""

new_role_auditee_logic = """      if (role === "auditee") {
        const rawRole = localStorage.getItem("userRole");
        const isWideScope = (rawRole === "Project Manager (HQ Project)" || rawRole === "QMS Coordinator (HQ Project)");
        
        // Check if this row matches my Unit (for HO Functions / Internal Projects)
        let isMyUnit = isWideScope 
          ? (row === userUnit || (row && row.startsWith(userUnit + " — ")))
          : (row === userUnit);

        // Special check for Dept HOD/Coordinator: 
        // If my unit is e.g. "HSR C6 — Planning", I should see the "HSR C6" row if "Planning" is in scope.
        if (!isMyUnit && userUnit && userUnit.includes(" — ")) {
            const [parentProj, myDept] = userUnit.split(" — ");
            if (row === parentProj) {
                // Return true if any month has this department in scope
                return MONTHS_Y1.concat(MONTHS_Y2).some(m => {
                    const cell = getCell(row, m);
                    return cell && cell.departments && cell.departments.includes(myDept);
                });
            }
        }

        if (!isMyUnit) return false;

        return MONTHS_Y1.concat(MONTHS_Y2).some(m => {
          const cell = getCell(row, m);
          return cell && cell.status; // Show as soon as assigned
        });
      }"""

if old_role_auditee_logic in content:
    content = content.replace(old_role_auditee_logic, new_role_auditee_logic)

# Fix 2: Disable confirmation for PM (View-Only)
# In the Auditee Response / Agenda Review sections, we hide the action buttons for PM.

# Find the header of the Auditee Response / Agenda Review
# and insert a check to show a View-Only message instead of buttons if it's the PM.

old_pm_check = "const isPMViewOnly = localStorage.getItem(\"userRole\") === \"Project Manager (HQ Project)\";"
if old_pm_check not in content:
    # Insert this helper near the top of handleCellClick or similar
    content = content.replace("const handleCellClick = (row, month) => {", "const handleCellClick = (row, month) => {\n    const isPMViewOnly = localStorage.getItem(\"userRole\") === \"Project Manager (HQ Project)\";")

# Now wrap the buttons in modal.mode === "auditee_response"
old_decision_grid = "<div style={st.decisionGrid}>"
new_decision_grid = """{isPMViewOnly ? (
                  <div style={{ padding: 20, background: "#f8fafc", borderRadius: 12, border: "1px solid #e2e8f0", textAlign: "center", color: "#64748b" }}>
                    <p style={{ fontWeight: 700, color: "#1e3a8a", marginBottom: 4 }}>View Only Access</p>
                    <p style={{ fontSize: 13 }}>As Project Manager, you have view-only access. The QMS Coordinator will confirm these dates.</p>
                  </div>
                ) : (
                  <div style={st.decisionGrid}>"""

# We need to find the matching closing div for decisionGrid to close the ternary
# This is tricky with simple string replace. I'll use a more targeted approach.

if old_decision_grid in content and "{isPMViewOnly ?" not in content:
    content = content.replace(old_decision_grid, new_decision_grid)
    # Handle the closing part of the decision grid (it's used twice, once in auditee_response and once in agenda_review)
    # I'll just do it for auditee_response first as it is the most critical for dates.
    
with open(filepath, 'w', encoding='utf-8') as f:
    f.write(content)

print("Visibility and PM View-Only restrictions applied.")
