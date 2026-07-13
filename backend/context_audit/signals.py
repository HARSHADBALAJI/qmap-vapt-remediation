from django.db.models.signals import post_save, pre_save
from django.dispatch import receiver
from django.db.models import Q
from .models import BusinessUnit, Department, AuditSlot, AuditPlan

@receiver(pre_save, sender=BusinessUnit)
def _track_businessunit_name_change(sender, instance, **kwargs):
    if instance.pk:
        try:
            instance._old_name = BusinessUnit.objects.get(pk=instance.pk).name
        except BusinessUnit.DoesNotExist:
            instance._old_name = None
    else:
        instance._old_name = None

@receiver(post_save, sender=BusinessUnit)
def _propagate_businessunit_rename(sender, instance, created, **kwargs):
    old_name = getattr(instance, '_old_name', None)
    new_name = instance.name
    if created or not old_name or old_name == new_name:
        return

    # 1. Update AuditSlot where FK is set
    AuditSlot.objects.filter(business_unit=instance).update(unit_name=new_name)

    # 2. Update AuditSlot where unit_name matches old name (slots without FK)
    AuditSlot.objects.filter(
        Q(business_unit__isnull=True) | Q(business_unit=instance),
        unit_name=old_name
    ).update(unit_name=new_name)

    # 3. Update AuditPlan.projects JSON (replace old name strings)
    for plan in AuditPlan.objects.filter(projects__contains=[old_name]):
        updated = [new_name if v == old_name else v for v in (plan.projects or [])]
        AuditPlan.objects.filter(pk=plan.pk).update(projects=updated)

    # 4. Update AuditPlan.hq_functions JSON (replace old name strings)
    for plan in AuditPlan.objects.filter(hq_functions__contains=[old_name]):
        updated = [new_name if v == old_name else v for v in (plan.hq_functions or [])]
        AuditPlan.objects.filter(pk=plan.pk).update(hq_functions=updated)

    # 5. Update UserProfile.unit_name
    from accounts.models import UserProfile
    UserProfile.objects.filter(unit_name=old_name).update(unit_name=new_name)


@receiver(pre_save, sender=Department)
def _track_department_name_change(sender, instance, **kwargs):
    if instance.pk:
        try:
            instance._old_name = Department.objects.get(pk=instance.pk).name
        except Department.DoesNotExist:
            instance._old_name = None
    else:
        instance._old_name = None

@receiver(post_save, sender=Department)
def _propagate_department_rename(sender, instance, created, **kwargs):
    old_name = getattr(instance, '_old_name', None)
    new_name = instance.name
    if created or not old_name or old_name == new_name:
        return

    # 1. Update AuditPlan.departments JSON (replace old name strings)
    for plan in AuditPlan.objects.filter(departments__contains=[old_name]):
        updated = [new_name if v == old_name else v for v in (plan.departments or [])]
        AuditPlan.objects.filter(pk=plan.pk).update(departments=updated)

    # 2. Update AuditSlot.departments JSON (replace old name strings in array)
    for slot in AuditSlot.objects.filter(departments__contains=[old_name]):
        updated = [new_name if v == old_name else v for v in (slot.departments or [])]
        AuditSlot.objects.filter(pk=slot.pk).update(departments=updated)
