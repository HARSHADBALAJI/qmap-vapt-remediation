import os
import django
import sys

sys.path.append(r"c:\Users\Vimala\Desktop\qmap_app\backend")
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "qmap_backend.settings")
django.setup()

from context_audit.models import AuditSlot, AuditPlan, BusinessUnit

print("Fetching all Audit Plans and building valid combinations...")
valid_combinations = set()

for plan in AuditPlan.objects.all():
    is_hq = plan.audit_type == 'hq'
    units = []
    unit_ids = []

    if is_hq:
        raw_hq = plan.hq_functions or []
        raw_proj = plan.projects or []
        all_raw = raw_hq + raw_proj
        
        if plan.business_units.exists():
            for bu in plan.business_units.all():
                units.append(bu.name.strip().lower())
                unit_ids.append(bu.id)
        
        for val in all_raw:
            val_str = str(val).strip()
            if val_str and val_str.lower() not in units:
                units.append(val_str.lower())
            try:
                bu_id = int(val)
                bu = BusinessUnit.objects.get(id=bu_id)
                if bu.name.strip().lower() not in units:
                    units.append(bu.name.strip().lower())
                if bu_id not in unit_ids:
                    unit_ids.append(bu_id)
            except (ValueError, BusinessUnit.DoesNotExist, TypeError):
                pass
    else:
        for p_val in plan.projects:
            p_names = [str(p_val).strip()]
            try:
                bu = BusinessUnit.objects.get(id=int(p_val))
                if bu.name.strip() not in p_names:
                    p_names.append(bu.name.strip())
            except (ValueError, BusinessUnit.DoesNotExist, TypeError):
                pass
            
            for p in p_names:
                for d in plan.departments:
                    d_name = str(d).strip()
                    units.append(f"{p} — {d_name}".lower())
                    units.append(f"{p} - {d_name}".lower())
                    units.append(f"{p}—{d_name}".lower())

    for full_month_str in (plan.audit_months or []):
        parts = str(full_month_str).strip().split()
        if len(parts) >= 2:
            m = parts[-2].lower()
            y = parts[-1].lower()
            for u in units:
                valid_combinations.add((u, m, y))

print(f"Total valid combinations: {len(valid_combinations)}")

orphaned_slots = []
for slot in AuditSlot.objects.all():
    key = (slot.unit_name.lower(), slot.month.lower(), slot.year.lower())
    if key not in valid_combinations:
        orphaned_slots.append(slot)

print(f"Found {len(orphaned_slots)} orphaned slots.")
for slot in orphaned_slots:
    print(f"Deleting Orphaned Slot: {slot.id} - {slot.unit_name} {slot.month} {slot.year} (Status: {slot.status})")
    slot.delete()

print("Cleanup complete.")
