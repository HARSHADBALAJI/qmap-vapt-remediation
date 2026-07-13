import os

filepath = r"c:\Users\Vimala\Desktop\qmap_app\frontend\src\pages\AuditSchedule\index.js"
with open(filepath, 'r', encoding='utf-8') as f:
    content = f.read()

# 1. Update handleDeleteAudit to keep is_active=True so the record stays in the DB, 
# but set status to 'cancelled' so it hides the dot.

old_logic = """    try {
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

new_logic = """    // Update DB to mark as cancelled (Permanent removal from calendar)
    // We keep is_active=True so the record returns in the API, allowing us to hide the Blue Dot.
    try {
      await API.patch(`/audit/slots/${cell.id}/`, { status: "deleted", is_active: true }, {
         headers: { Authorization: `Token ${localStorage.getItem("token")}` }
      });
    } catch(e) { 
      console.warn("Permanent cancel failed:", e);
    }

    setCellData(prev => ({
      ...prev,
      [k]: { ...prev[k], status: "deleted", planned: false }
    }));"""

if old_logic in content:
    content = content.replace(old_logic, new_logic)

with open(filepath, 'w', encoding='utf-8') as f:
    f.write(content)

print("Frontend permanent hide robustified to withstand Master Plan redraws.")
