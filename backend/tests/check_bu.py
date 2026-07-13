import os
import django
import sys

sys.path.append(r"c:\Users\Vimala\Desktop\qmap_app\backend")
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "qmap_backend.settings")
django.setup()

from context_audit.models import BusinessUnit

print("--- HQ Functions ---")
for bu in BusinessUnit.objects.filter(unit_type='hq_function'):
    print(f"ID: {bu.id}, Name: '{bu.name}'")
