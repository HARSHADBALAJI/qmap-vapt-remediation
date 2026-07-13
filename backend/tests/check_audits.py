import os
import django

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'qmap_backend.settings')
django.setup()

from context_audit.models import AuditSlot

audits = AuditSlot.objects.filter(unit_name__icontains='Digital')
for a in audits:
    ed = a.execution_data or {}
    print(f"ID: {a.id} | Month/Year: {a.month} {a.year} | Status: {a.status}")
    print(f"  sentToAuditeeModule5: {ed.get('sentToAuditeeModule5')}")
    print(f"  auditeeSubmitted: {ed.get('auditeeSubmitted')}")
    print(f"  sentToReviewer: {ed.get('sentToReviewer')}")
    print(f"  reviewerDecision: {ed.get('reviewerDecision')}")
    print("-" * 50)
