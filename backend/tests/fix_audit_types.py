import os
import django

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'qmap_backend.settings')
django.setup()

from context_audit.models import AuditSlot

def fix_audit_types():
    hq_functions = [
        'CMPC', 'Competency Cell', 'Contracts and Claims', 'Digital',
        'EDRC', 'Formwork', 'ISD', 'L&D', 'O&M', 'PCF',
        'Project Control', 'QBC', 'QMS', 'Risk Management', 'SCM', 'Tendering',
    ]
    hq_names = [f.lower().strip() for f in hq_functions]
    
    slots = AuditSlot.objects.all()
    updated_count = 0
    for s in slots:
        name = s.unit_name.lower().strip()
        if ' — ' in s.unit_name:
            s.audit_type = 'internal'
        elif name in hq_names:
            s.audit_type = 'hq'
        else:
            # If it's a project (no dash, not in HQ), it's internal
            s.audit_type = 'internal'
        
        s.save()
        updated_count += 1
    
    print(f"Successfully updated {updated_count} audit slots.")

if __name__ == "__main__":
    fix_audit_types()
