import os
import sys
import django

# Add the backend directory to sys.path
sys.path.append(r"c:\Users\Vimala\Desktop\qmap_app\backend")

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'qmap_backend.settings')
django.setup()

from context_audit.models import AuditSlot

slots = AuditSlot.objects.filter(is_active=True).exclude(status='deleted')
print(f"Total active slots: {slots.count()}")
for s in slots:
    print(f"Unit: {s.unit_name} | Month: {s.month} | Status: {s.status}")
    print(f"  Departments: {s.departments}")
    print(f"  Agenda Count: {len(s.agenda) if s.agenda else 0}")
    print("-" * 20)
