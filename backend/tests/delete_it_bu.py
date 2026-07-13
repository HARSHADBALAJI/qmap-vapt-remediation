import os
import django
import sys

sys.path.append(r"c:\Users\Vimala\Desktop\qmap_app\backend")
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "qmap_backend.settings")
django.setup()

from context_audit.models import BusinessUnit

try:
    bu = BusinessUnit.objects.get(name='it', unit_type='hq_function')
    bu.delete()
    print("Deleted 'it' HQ function from the database.")
except BusinessUnit.DoesNotExist:
    print("'it' HQ function does not exist in the database.")
except Exception as e:
    print(f"Error: {e}")
