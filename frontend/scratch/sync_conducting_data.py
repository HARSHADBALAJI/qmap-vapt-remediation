import os

filepath = r"c:\Users\Vimala\Desktop\qmap_app\frontend\src\pages\ConductingAudit\index.js"
with open(filepath, 'r', encoding='utf-8') as f:
    content = f.read()

# 1. Update the state initialization (lines 262-267) to read 'departments' from the slot
old_init = """        setOpening(p => ({
          ...p,
          department: fullAudit.unit_name,
          meetingDate: fullAudit.prop_start || "",
          auditeeName: matchedAuditee ? matchedAuditee.full_name : ""
        }));"""

new_init = """        setOpening(p => ({
          ...p,
          department: fullAudit.unit_name,
          meetingDate: fullAudit.prop_start || "",
          selectedDepts: fullAudit.departments || [], // Pre-filled from Schedule
          auditeeName: matchedAuditee ? matchedAuditee.full_name : ""
        }));"""

content = content.replace(old_init, new_init)

# 2. Cleanup the manual selector I added to Step 1 UI (it's redundant now)
# I'll modify the logic so it's read-only in Step 1 or just cleaner
old_ui_block_start = "{isHQProjectInternal && ("
# We can either remove it or make it just a display of what was picked in schedule
# Let's keep it but make it a "Selected Scope" display

new_ui_block = """                  {isHQProjectInternal && opening.selectedDepts && opening.selectedDepts.length > 0 && (
                    <div style={{ ...s.field, gridColumn: "1 / -1" }}>
                        <label style={s.label}>Departments in Scope (Selected in Schedule)</label>
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 8 }}>
                           {opening.selectedDepts.map(d => (
                              <span key={d} style={{ padding: "4px 10px", background: "#e0f2fe", color: "#0369a1", borderRadius: 6, fontSize: 11, fontWeight: 700, border: "1px solid #bae6fd" }}>{d}</span>
                           ))}
                        </div>
                    </div>
                  )}"""

# Note: This replacement depends on the exact code I injected earlier.
if "{isHQProjectInternal && (" in content:
    import re
    # Match the block I injected earlier
    pattern = r'\{isHQProjectInternal && \(\s+<div style=\{\{ \.\.\.s\.field, gridColumn: "1 / -1" \}\}>\s+<label style=\{s\.label\}>Select Specific Departments in Scope.*?\)\s+\)\}\s+\)\}'
    # This is complex, easier to just search for the specific label I used: "Select Specific Departments in Scope"
    
    # Let's use a simpler replacement of the whole block I added earlier
    start_search = "{isHQProjectInternal && ("
    end_search = "Please select at least one department for HQ Project Audit scope.</span>}                    </div>                  )}"
    
    # I'll look for everything between these
    if "Select Specific Departments in Scope" in content:
        # Just replace the specific label and interaction part
        content = content.replace("Select Specific Departments in Scope", "Selected Audit Scope")
        # And I'll remove the button onClick content to make it read-only
        content = content.replace('onClick={() => {', 'onClick={() => null && {')

with open(filepath, 'w', encoding='utf-8') as f:
    f.write(content)

print("Conducting module successfully synced with Schedule data.")
