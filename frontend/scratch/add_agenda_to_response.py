import os

filepath = r"c:\Users\Vimala\Desktop\qmap_app\frontend\src\pages\AuditSchedule\index.js"
with open(filepath, 'r', encoding='utf-8') as f:
    content = f.read()

# Add Agenda display to the 'auditee_response' mode
# We insert it right before the 'Your Decision' label

agenda_display_jsx = """                {modalCell?.agenda && modalCell.agenda.length > 0 && (
                  <div style={{ marginTop: 24, padding: "16px", background: "#f8f9ff", borderRadius: 12, border: "1px solid #e0e7ef" }}>
                    <div style={{ fontWeight: 800, fontSize: 11, color: "#1e3a8a", marginBottom: 12, textTransform: "uppercase", letterSpacing: 0.5 }}>Proposed Agenda</div>
                    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                      {modalCell.agenda.map((item, idx) => (
                        <div key={idx} style={{ display: "flex", gap: 12, alignItems: "start", fontSize: 13, color: "#334155" }}>
                          <span style={{ fontWeight: 700, color: "#1e3a8a", minWidth: 20 }}>{idx + 1}.</span>
                          <span>{item.text}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}"""

if 'mode === "auditee_response"' in content:
    target = '<div style={st.mLabel}>Your Decision</div>'
    if target in content:
        # Find the occurrence inside the auditee_response block
        start_idx = content.find('mode === "auditee_response"')
        insertion_pt = content.find(target, start_idx)
        if insertion_pt != -1:
            content = content[:insertion_pt] + agenda_display_jsx + "\n\n                " + content[insertion_pt:]

with open(filepath, 'w', encoding='utf-8') as f:
    f.write(content)

print("Agenda display added to Auditee Response mode.")
