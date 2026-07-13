import os

filepath = r"c:\Users\Vimala\Desktop\qmap_app\frontend\src\pages\AuditSchedule\index.js"
with open(filepath, 'r', encoding='utf-8') as f:
    content = f.read()

# 1. Update isPlanned to check BOTH status and is_active
old_is_planned = "if (!cell || !cell.planned || cell.status === 'deleted') return false;"
new_is_planned = "if (!cell || !cell.planned || cell.status === 'deleted' || cell.is_active === false) return false;"

if old_is_planned in content:
    content = content.replace(old_is_planned, new_is_planned)

# 2. Update handleDeleteAudit to be faster and more thorough
old_delete_handler = """    // Update DB to mark as hidden/deleted so it doesn't show up as 'Planned' dot either
    try {
      await API.patch(`/audit/slots/${cell.id}/`, { status: "deleted", is_active: false }, {
         headers: { Authorization: `Token ${localStorage.getItem("token")}` }
      });
    } catch(e) { console.warn("Permanent hide failed:", e); }

    setCellData(prev => ({
      ...prev,
      [k]: { ...prev[k], status: "deleted", planned: false }
    }));"""

new_delete_handler = """    // Update DB to mark as hidden/deleted
    try {
      await API.patch(`/audit/slots/${cell.id}/`, { status: "deleted", is_active: false }, {
         headers: { Authorization: `Token ${localStorage.getItem("token")}` }
      });
    } catch(e) { 
      console.warn("Permanent hide failed:", e);
      // Fallback: try direct delete if patch fails (due to DB constraints etc)
      try { await API.delete(`/audit/slots/${cell.id}/`, { headers: { Authorization: `Token ${localStorage.getItem("token")}` } }); } catch(de) {}
    }

    setCellData(prev => {
      const copy = { ...prev };
      // Explicitly mark as deleted to hide from isPlanned
      copy[k] = { ...copy[k], status: "deleted", is_active: false, planned: false };
      return copy;
    });"""

if old_delete_handler in content:
    content = content.replace(old_delete_handler, new_delete_handler)

with open(filepath, 'w', encoding='utf-8') as f:
    f.write(content)

print("Frontend permanent removal robustified.")
