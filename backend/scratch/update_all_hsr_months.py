import os
import sys
import django

# Add the backend directory to sys.path
sys.path.append(r"c:\Users\Vimala\Desktop\qmap_app\backend")

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'qmap_backend.settings')
django.setup()

from context_audit.models import AuditSlot

# Force update ALL HSR C6 slots
slots = AuditSlot.objects.filter(unit_name="HSR C6")
print(f"Updating {slots.count()} slots for HSR C6...")
for s in slots:
    s.departments = ["Quality", "Production", "EHS", "Stores", "Planning"]
    s.save()
    print(f"  -> Updated {s.month}")

print("All HSR C6 slots now have sample departments for verification.")
