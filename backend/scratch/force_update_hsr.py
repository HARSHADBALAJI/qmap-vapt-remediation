import os
import sys
import django

# Add the backend directory to sys.path
sys.path.append(r"c:\Users\Vimala\Desktop\qmap_app\backend")

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'qmap_backend.settings')
django.setup()

from context_audit.models import AuditSlot

# Force update HSR C6 for April 2026
slot = AuditSlot.objects.filter(unit_name="HSR C6", month="April").first()
if slot:
    # Set some sample departments to see if it fetches
    slot.departments = ["Quality", "Production", "EHS", "Stores"]
    slot.save()
    print("Database updated for HSR C6 with sample departments.")
else:
    print("Slot not found.")
