import os

filepath = r"c:\Users\Vimala\Desktop\qmap_app\frontend\src\pages\AuditSchedule\index.js"
with open(filepath, 'r', encoding='utf-8') as f:
    content = f.read()

# Update handleAuditorAccept to notify specific Dept HODs/Coordinators

old_notif_block = """    addNotif(` Auditor finalized dates for ${modal.row}.`, 'qa_manager', null, k);
    addNotif(` Audit Schedule proposed for ${modal.row}. Please review and confirm.`, 'auditee', null, k);
    setShowDateStep(false);
    setModal(null);"""

new_notif_block = """    addNotif(` Auditor finalized dates for ${modal.row}.`, 'qa_manager', null, k);
    addNotif(` Audit Schedule proposed for ${modal.row}. Please review and confirm.`, 'auditee', null, k);
    
    // NOTIFY SPECIFIC DEPARTMENTS
    if (auditorDepts && auditorDepts.length > 0) {
      auditorDepts.forEach(deptName => {
        const set = ROLE_GROUPS.DEPT_USER_CHART[deptName];
        if (set) {
           if (set.HOD) addNotif(` New Audit scheduled for your department (${deptName}) in ${modal.row}.`, 'auditee', set.HOD, k);
           if (set.COORDINATOR) addNotif(` New Audit scheduled for your department (${deptName}) in ${modal.row}.`, 'auditee', set.COORDINATOR, k);
        }
      });
    }

    setShowDateStep(false);
    setModal(null);"""

if old_notif_block in content:
    content = content.replace(old_notif_block, new_notif_block)

with open(filepath, 'w', encoding='utf-8') as f:
    f.write(content)

print("Department-level notifications integrated into the scheduling workflow.")
