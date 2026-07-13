import os

filepath = r"c:\Users\Vimala\Desktop\qmap_app\frontend\src\pages\AuditSchedule\index.js"
with open(filepath, 'r', encoding='utf-8') as f:
    content = f.read()

# Restore the draggable attributes to the agenda item row
old_agenda_row = '<div key={item.id} style={st.agendaItemRow}>'
new_agenda_row = """<div 
                          key={item.id} 
                          style={{ ...st.agendaItemRow, cursor: "grab" }}
                          draggable
                          onDragStart={(e) => handleDragStart(e, item.id)}
                          onDragOver={handleDragOver}
                          onDrop={(e) => handleDrop(e, item.id)}
                          onDragEnd={handleDragEnd}
                        >"""

if old_agenda_row in content:
    content = content.replace(old_agenda_row, new_agenda_row)

with open(filepath, 'w', encoding='utf-8') as f:
    f.write(content)

print("Audit Agenda drag-and-drop functionality restored.")
