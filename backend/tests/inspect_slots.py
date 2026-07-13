
import os
import django

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'qmap_backend.settings')
django.setup()

from context_audit.models import AuditSlot

slots = AuditSlot.objects.all().order_by('-id')[:10]
for s in slots:
    print(f"ID: {s.id}, Unit: '{s.unit_name}', Month: '{s.month}', Year: '{s.year}', Status: {s.status}")
