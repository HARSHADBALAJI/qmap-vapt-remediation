import os
import sys

# We'll just use the Serializer directly to see what it outputs
sys.path.append(r"c:\Users\Vimala\Desktop\qmap_app\backend")
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'qmap_backend.settings')
import django
django.setup()

from context_audit.models import AuditSlot
from context_audit.serializers import AuditSlotListSerializer

slot = AuditSlot.objects.filter(unit_name="HSR C6", month="April").first()
if slot:
    serializer = AuditSlotListSerializer(slot)
    print("Serialized Data:")
    import json
    print(json.dumps(serializer.data, indent=2))
else:
    print("Slot not found.")
