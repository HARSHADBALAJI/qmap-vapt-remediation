import os

filepath = r"c:\Users\Vimala\Desktop\qmap_app\frontend\src\pages\AuditSchedule\index.js"
with open(filepath, 'r', encoding='utf-8') as f:
    content = f.read()

# 1. Correct the deletion URL
old_delete_line = "await API.delete(`/context_audit/audit-slots/${cell.id}/`"
new_delete_line = "await API.delete(`/audit/slots/${cell.id}/`"

if old_delete_line in content:
    content = content.replace(old_delete_line, new_delete_line)

# 2. Add permanent removal logic (mark as 'deleted' status instead of just deleting)
# This way the frontend can skip the 'Planned' dot for this cell.

old_save_logic = """    setCellData(prev => {
      const copy = { ...prev };
      delete copy[k];
      return copy;
    });"""

new_save_logic = """    // Update DB to mark as hidden/deleted so it doesn't show up as 'Planned' dot either
    try {
      await API.patch(`/audit/slots/${cell.id}/`, { status: "deleted", is_active: false }, {
         headers: { Authorization: `Token ${localStorage.getItem("token")}` }
      });
    } catch(e) { console.warn("Permanent hide failed:", e); }

    setCellData(prev => ({
      ...prev,
      [k]: { ...prev[k], status: "deleted", planned: false }
    }));"""

if old_save_logic in content:
    content = content.replace(old_save_logic, new_save_logic)

# 3. Update the isPlanned check to skip 'deleted' slots
old_is_planned = """  const isPlanned = (row, month) => {
    const cell = getCell(row, month);
    if (!cell || !cell.planned) return false;"""

new_is_planned = """  const isPlanned = (row, month) => {
    const cell = getCell(row, month);
    if (!cell || !cell.planned || cell.status === 'deleted') return false;"""

if old_is_planned in content:
    content = content.replace(old_is_planned, new_is_planned)

with open(filepath, 'w', encoding='utf-8') as f:
    f.write(content)

print("Delete URL corrected and permanent removal logic implemented.")
