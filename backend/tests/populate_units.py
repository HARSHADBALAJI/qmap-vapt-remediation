import os
import django

# Setup Django project
import sys
sys.path.append(os.getcwd())
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'qmap_backend.settings') # Assuming this is the settings name
django.setup()

from context_audit.models import BusinessUnit, Department

projects = [
  'HSR C6', 'HSR P4 (X&Y)', 'K-Ride C2', 'NABP', 'NADP-7',
  'MIDLRP', 'MHCEP', 'MMA', 'APRPP', 'APRRP 03',
  'MPSB', 'MRFP', 'MVDF', 'MVIAL', 'NMAL', 'SGS',
  'MABP', 'MADP Z7', 'MMIA', 'MAHSR P4-X & Y', 'MAHSR C-6',
  'MDLRP', 'MHGEP', 'MHRP', 'MPRRP EPC - 03', 'MLRP','MPSB',
  'MRBP', 'MVDP', 'NMIAL', 'SIGS'
]

hq_functions = [
  'CMPC', 'Competency Cell', 'Contracts and Claims', 'Digital',
  'EDRC', 'Formwork', 'ISD', 'L&D', 'O&M', 'PCF',
  'Project Control', 'QBC', 'QMS', 'Risk Management', 'SCM', 'Tendering',
]

def populate():
    print("Populating Business Units...")
    for p in set(projects):
        obj, created = BusinessUnit.objects.get_or_create(name=p, unit_type='project')
        if created: print(f"Created Project: {p}")

    for h in set(hq_functions):
        obj, created = BusinessUnit.objects.get_or_create(name=h, unit_type='hq_function')
        if created: print(f"Created HQ Function: {h}")
    
    print("Done.")

DEPARTMENTS = [
    'Planning', 'Stores', 'P&M', 'Precasting', 'Safety',
    'Quality', 'Execution', 'IR & Admin', 'Accounts',
    'QC', 'Formwork', 'EDRC', 'CMPC', 'SCM',
]

def populate_departments():
    print("Populating Departments...")
    for d in DEPARTMENTS:
        obj, created = Department.objects.get_or_create(name=d)
        if created:
            print(f"Created Department: {d}")
    print("Done.")

if __name__ == '__main__':
    populate()
    populate_departments()
