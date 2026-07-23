"""Load fixture data - simplified approach using update_or_create for all models."""
import os, sys, django, json
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'qmap_backend.settings')
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
django.setup()

from django.contrib.auth.models import User
from accounts.models import UserProfile, RegistrationWhitelist, Notification
from context_audit.models import BusinessUnit, AuditPlan, AuditSlot, AuditReportMeta, Department, ProjectAssignment, UserContextProfile

MODEL_MAP = {
    'auth.user': User, 'accounts.userprofile': UserProfile,
    'accounts.registrationwhitelist': RegistrationWhitelist,
    'accounts.notification': Notification,
    'context_audit.businessunit': BusinessUnit, 'context_audit.department': Department,
    'context_audit.usercontextprofile': UserContextProfile,
    'context_audit.projectassignment': ProjectAssignment,
    'context_audit.auditplan': AuditPlan, 'context_audit.auditslot': AuditSlot,
    'context_audit.auditreportmeta': AuditReportMeta,
}

# FK field -> (field_name, RelatedModel)
FK_DEPS = {
    'accounts.userprofile': {'user': User},
    'accounts.notification': {'user': User},
    'context_audit.usercontextprofile': {'user': User, 'unit': BusinessUnit},
    'context_audit.projectassignment': {'user': User, 'unit': BusinessUnit, 'department': Department},
    'context_audit.auditplan': {'created_by': User},
    'context_audit.auditslot': {'business_unit': BusinessUnit},
    'context_audit.auditreportmeta': {'audit_slot': AuditSlot},
}

LOAD_ORDER = [
    'auth.user', 'accounts.registrationwhitelist',
    'accounts.userprofile', 'accounts.notification',
    'context_audit.businessunit', 'context_audit.department',
    'context_audit.usercontextprofile', 'context_audit.projectassignment',
    'context_audit.auditplan', 'context_audit.auditslot',
    'context_audit.auditreportmeta',
]

def load_file(path):
    with open(path, 'r', encoding='utf-8') as f:
        items = json.load(f)

    items.sort(key=lambda o: LOAD_ORDER.index(o['model']) if o['model'] in LOAD_ORDER else 99)
    
    loaded = skipped = errors = 0
    
    for item in items:
        model_label = item['model']
        pk = item['pk']
        fields = item.get('fields', {})
        
        Model = MODEL_MAP.get(model_label)
        if not Model:
            skipped += 1
            continue
        
        # Remove M2M fields
        fields.pop('groups', None)
        fields.pop('user_permissions', None)
        
        # Resolve FK references
        fk_defs = FK_DEPS.get(model_label, {})
        resolved = {}
        skip = False
        for fname, fval in fields.items():
            if fname in fk_defs:
                RelatedModel = fk_defs[fname]
                try:
                    resolved[fname] = RelatedModel.objects.get(pk=fval)
                except RelatedModel.DoesNotExist:
                    print(f"  WARN {model_label} pk={pk}: FK {fname}={fval} not found, skipping")
                    skip = True
                    break
            elif fname == 'business_units' and model_label == 'context_audit.auditplan':
                continue  # M2M handled separately
            else:
                resolved[fname] = fval
        
        if skip:
            errors += 1
            continue
        
        # Special handling for User: must set PK explicitly
        if model_label == 'auth.user':
            try:
                obj, created = User.objects.update_or_create(pk=pk, defaults=resolved)
            except Exception as e:
                print(f"  ERR {model_label} pk={pk}: {e}")
                errors += 1
                continue
        else:
            try:
                obj, created = Model.objects.update_or_create(pk=pk, defaults=resolved)
            except Exception as e:
                print(f"  ERR {model_label} pk={pk}: {e}")
                errors += 1
                continue
        
        # Handle M2M for AuditPlan.business_units
        if model_label == 'context_audit.auditplan' and 'business_units' in fields:
            m2m_pks = fields['business_units']
            if isinstance(m2m_pks, list) and m2m_pks:
                bu_ids = BusinessUnit.objects.filter(pk__in=m2m_pks).values_list('pk', flat=True)
                obj.business_units.set(bu_ids)
        
        loaded += 1
    
    return loaded, skipped, errors

fixtures_dir = os.path.dirname(os.path.abspath(__file__))

print("=" * 60)
print("LOADING DATA")
print("=" * 60)

for fname in ['data.json', 'missing_data.json']:
    fpath = os.path.join(fixtures_dir, fname)
    if os.path.exists(fpath):
        print(f"\n--- {fname} ---")
        l, s, e = load_file(fpath)
        print(f"  OK: {l}, Skip: {s}, Err: {e}")

print("\n" + "=" * 60)
print("TABLE COUNTS")
print("=" * 60)
for name, model in [
    ('Users', User), ('Whitelist', RegistrationWhitelist),
    ('BusinessUnits', BusinessUnit), ('Departments', Department),
    ('ContextProfiles', UserContextProfile), ('Assignments', ProjectAssignment),
    ('AuditPlans', AuditPlan), ('AuditSlots', AuditSlot),
    ('ReportMetas', AuditReportMeta), ('Notifications', Notification),
]:
    print(f"  {name:20s}: {model.objects.count()}")
