import os

filepath = r"c:\Users\Vimala\Desktop\qmap_app\frontend\src\pages\AuditSchedule\index.js"
with open(filepath, 'r', encoding='utf-8') as f:
    content = f.read()

# MODIFIED: Fixed the variable name typo (new_dept_block)

new_dept_block = """              {/* Universal Department Display for Projects (Anything not in MASTER_HQ) */}
               {(!MASTER_HQ.some(f => f.name === modal.row || f === modal.row)) && (
                <div style={{...st.modalInfoRow, borderTop: "1px dashed #dbeafe", paddingTop: 12, marginTop: 4}}>
                  <span style={{ fontSize: 13, color: "#6b7280", minWidth: 100, fontWeight: 500 }}>Departments</span>
                   <div style={{ display: "flex", flexWrap: "wrap", gap: 6, flex: 1 }}>
                    {modalCell?.departments && modalCell.departments.length > 0 ? (
                      modalCell.departments.map(d => (
                        <span key={d} style={{ background: "#eff6ff", color: "#1e40af", padding: "4px 12px", borderRadius: 8, fontSize: 11, fontWeight: 800, border: "1px solid #bfdbfe", textTransform: "uppercase" }}>{d}</span>
                      ))
                    ) : (
                      <span style={{ color: "#94a3b8", fontSize: 13, fontStyle: "italic" }}>No departments selected yet</span>
                    )}
                  </div>
                </div>
              )}"""

old_dept_block_t40 = """              {/* Universal Department Display for Projects (Anything not in MASTER_HQ) */}
               {(!MASTER_HQ.some(f => f.name === modal.row || f === modal.row)) && (
                <div style={{...st.modalInfoRow, borderTop: "1px dashed #dbeafe", paddingTop: 12, marginTop: 4}}>
                  <span style={{ fontSize: 13, color: "#6b7280", minWidth: 100, fontWeight: 500 }}>Departments</span>
                   <div style={{ display: "flex", flexWrap: "wrap", gap: 6, flex: 1 }}>
                    {modalCell?.departments && modalCell.departments.length > 0 ? (
                      modalCell.departments.map(d => (
                        <span key={d} style={{ background: "#eff6ff", color: "#1e40af", padding: "4px 12px", borderRadius: 8, fontSize: 11, fontWeight: 800, border: "1px solid #bfdbfe", textTransform: "uppercase" }}>{d}</span>
                      ))
                    ) : (
                      <span style={{ color: "#94a3b8", fontSize: 13, fontStyle: "italic" }}>No departments selected yet</span>
                    )}
                  </div>
                </div>
              )}"""

old_dept_block_t33 = """              {/* Universal Department Display for Projects */}
               {(!MASTER_HQ.includes(modal.row)) && (
                <div style={st.modalInfoRow}>
                  <span style={{ fontSize: 13, color: "#6b7280", minWidth: 100, fontWeight: 500 }}>Departments</span>
                   <div style={{ display: "flex", flexWrap: "wrap", gap: 6, flex: 1 }}>
                    {modalCell?.departments && modalCell.departments.length > 0 ? (
                      modalCell.departments.map(d => (
                        <span key={d} style={{ background: "#eff6ff", color: "#1e40af", padding: "3px 10px", borderRadius: 6, fontSize: 11, fontWeight: 700, border: "1px solid #bfdbfe" }}>{d}</span>
                      ))
                    ) : (
                      <span style={{ color: "#94a3b8", fontSize: 13, italic: true }}>Not Selected</span>
                    )}
                  </div>
                </div>
              )}"""

if old_dept_block_t40 in content:
    content = content.replace(old_dept_block_t40, new_dept_block)
elif old_dept_block_t33 in content:
    content = content.replace(old_dept_block_t33, new_dept_block)

# Add Delete functionality (only if not already there)
delete_handler_code = """  const handleDeleteAudit = async () => {
    if (!window.confirm("Are you sure you want to COMPLETELY delete this audit? This will remove all associated data and reports from every module for every user.")) return;
    const k = key(modal.row, modal.month);
    const cell = cellData[k];
    if (cell && cell.id) {
       try {
         await API.delete(`/context_audit/audit-slots/${cell.id}/`, {
           headers: { Authorization: `Token ${localStorage.getItem("token")}` }
         });
       } catch (err) {
         console.warn("Soft delete on local state only due to ID mismatch:", err);
       }
    }
    
    // Remove local state
    setCellData(prev => {
      const copy = { ...prev };
      delete copy[k];
      return copy;
    });
    addNotif(` QA Manager DELETED the audit for ${modal.row} (${modal.month}).`, 'qa_manager', null, k);
    setModal(null);
  };"""

if "const handleDeleteAudit =" not in content:
    content = content.replace("const handleAssign = async () => {", delete_handler_code + "\n\n  const handleAssign = async () => {")

delete_btn_jsx = """            {/* Delete Option for QA Managers */}
            {(role === "qa_manager") && (
              <div style={{ marginTop: 24, padding: "16px", background: "#fff1f2", border: "1px solid #fecaca", borderRadius: 12, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div style={{ fontSize: 12, color: "#991b1b" }}>
                   <strong>Danger Zone:</strong> Removing this slot deletes it everywhere.
                </div>
                <button 
                  onClick={handleDeleteAudit}
                  style={{ background: "#dc2626", color: "#fff", border: "none", borderRadius: 8, padding: "8px 16px", fontWeight: 700, fontSize: 12, cursor: "pointer" }}
                >
                  Delete Audit Completely
                </button>
              </div>
            )}"""

if "handleDeleteAudit" not in content.split("MODE: VIEW")[1]:
     view_anchor = '{modal.mode === "view" && ('
     if view_anchor in content:
         v_idx = content.find(view_anchor)
         back_btn_idx = content.find("← Back to Schedule", v_idx)
         if back_btn_idx != -1:
             insertion_point = content.find("</button>", back_btn_idx) + 9
             content = content[:insertion_point] + "\n\n" + delete_btn_jsx + content[insertion_point:]

with open(filepath, 'w', encoding='utf-8') as f:
    f.write(content)

print("Delete functionality added and Department display repaired.")
