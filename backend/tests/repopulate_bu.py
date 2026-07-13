import os
import django

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'qmap_backend.settings')
django.setup()

from context_audit.models import BusinessUnit

# Exact lists from your masterData.js
projects = [
    'MADP-7', 'MDLRP', 'MHGEP', 'MMIA', 'MPRRP 03', 'MPSB', 'MRBP', 
    'MVDP', 'MVIAL', 'NMIAL', 'SIGS', 'MABP', 'MAHSR P4-X & Y', 
    'MAHSR C-6', 'MHRP', 'MLRP', 'KDBP', 'MSBP'
]

hq_functions = [
    'CMPC', 'Competency Cell', 'Contracts and Claims', 'Digital',
    'EDRC', 'Formwork', 'ISD', 'L&D', 'O&M', 'PCF',
    'Project Control', 'QMC', 'QMS', 'Risk Management', 'SCM', 'Tendering'
]

print("Populating Business Units...")

# 1. Add Projects
for p in projects:
    bu, created = BusinessUnit.objects.get_or_create(name=p, unit_type='project')
    if created:
        print(f"Added Project: {p}")

# 2. Add HQ Functions
for h in hq_functions:
    bu, created = BusinessUnit.objects.get_or_create(name=h, unit_type='hq_function')
    if created:
        print(f"Added HQ Function: {h}")

print("\nSUCCESS: All Projects and HQ Functions are now in the database and will show up in dropdowns.")
