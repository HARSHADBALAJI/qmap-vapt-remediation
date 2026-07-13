from django.db import models
from django.contrib.auth.models import User

class BusinessUnit(models.Model):
    UNIT_TYPES = [
        ('project', 'Project / Site'),
        ('hq_function', 'HQ Function / Department'),
    ]
    name = models.CharField(max_length=255, unique=True, db_index=True)
    unit_type = models.CharField(max_length=20, choices=UNIT_TYPES)
    
    def __str__(self):
        return f"{self.name} ({self.unit_type})"

class UserContextProfile(models.Model):
    ROLE_CHOICES = [
        ('hq_qa_manager', 'HQ QA Manager'),
        ('auditor', 'Auditor'),
        ('hod', 'HOD / Auditee'),
        ('qms_coordinator', 'QMS Coordinator (HQ Projects)'),
        ('project_manager', 'Project Manager / Director'),
        ('qms_coordinator_hq', 'QMS Coordinator (HQ Functions)'),
    ]
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='context_profiles')
    unit = models.ForeignKey(BusinessUnit, on_delete=models.CASCADE, null=True, blank=True, help_text="Null means global scope")
    role = models.CharField(max_length=30, choices=ROLE_CHOICES)
    
    class Meta:
        unique_together = ('user', 'unit', 'role')

    def __str__(self):
        return f"{self.user.username} - {self.role} @ {self.unit.name if self.unit else 'Global'}"

class Department(models.Model):
    name = models.CharField(max_length=255, unique=True, db_index=True)

    def __str__(self):
        return self.name

class ProjectAssignment(models.Model):
    ROLE_CHOICES = [
        ('internal_qa_manager', 'Internal QA Manager'),
        ('project_manager', 'Project Manager'),
        ('qms_coordinator', 'QMS Coordinator'),
        ('hod', 'Dept HOD'),
        ('coordinator', 'Dept Coordinator'),
        ('hq_hod', 'HQ Function HOD'),
        ('hq_coordinator', 'HQ Function Coordinator'),
    ]
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='assignments')
    unit = models.ForeignKey(BusinessUnit, on_delete=models.CASCADE, null=True, blank=True)
    department = models.ForeignKey(Department, on_delete=models.CASCADE, null=True, blank=True)
    role = models.CharField(max_length=30, choices=ROLE_CHOICES)

    class Meta:
        unique_together = ('user', 'unit', 'department', 'role')

    def __str__(self):
        return f"{self.user.email} - {self.role} @ {self.unit.name if self.unit else 'Global'}"

class AuditPlan(models.Model):
    AUDIT_TYPE_CHOICES = [
        ('internal', 'Internal Audit'),
        ('hq', 'HQ Audit'),
    ]

    audit_type = models.CharField(max_length=20, choices=AUDIT_TYPE_CHOICES)
    created_by = models.ForeignKey(User, on_delete=models.CASCADE, related_name='audit_plans')
    created_at = models.DateTimeField(auto_now_add=True)

    # Transitioning to ID-based linking
    business_units = models.ManyToManyField(BusinessUnit, related_name='assigned_plans', blank=True)
    
    # Still keep these for backward compatibility during migration
    projects = models.JSONField(default=list, blank=True)
    departments = models.JSONField(default=list, blank=True)
    hq_functions = models.JSONField(default=list, blank=True)
    audit_months = models.JSONField(default=list)

class AuditSlot(models.Model):
    STATUS_CHOICES = [
        ('assigned', 'Assigned'),
        ('aud_accepted', 'Auditor Accepted'),
        ('auditee_accepted', 'Auditee Accepted'),
        ('agenda_shared', 'Agenda Shared'),
        ('date_change_requested', 'Date Change Requested'),
        ('confirmed', 'Confirmed'),
        ('opening_meeting', 'Opening Meeting'),
        ('conducting', 'Audit Checklist In-Progress'),
        ('closing_meeting', 'Closeout Meeting'),
        ('under_review', 'Under Review'),
        ('needs_correction', 'Needs Correction'),
        ('auditor_review', 'Auditor Verification Recap'),
        ('auditee_reply', 'Auditee Responding'),
        ('final_review', 'Final Evidence Review'),
        ('closed', 'Audit Closed'),
        # Module 5 Statuses
        ('not_sent', 'Not Sent'),
        ('waiting_for_auditee', 'Waiting for Auditee'),
        ('responded_by_auditee', 'Responded by Auditee'),
        ('sent_to_reviewer', 'Sent to Reviewer'),
        ('decision_pending', 'Decision Pending'),
    ]

    unit_name = models.CharField(max_length=255, db_index=True) 
    business_unit = models.ForeignKey(BusinessUnit, on_delete=models.SET_NULL, null=True, blank=True)
    
    month = models.CharField(max_length=20, db_index=True)   
    year = models.CharField(max_length=4, db_index=True)      
    status = models.CharField(max_length=50, choices=STATUS_CHOICES, null=True, blank=True, default='not_sent', db_index=True)
    audit_type = models.CharField(max_length=20, default='hq', db_index=True) # 'internal' or 'hq'
    auditor = models.JSONField(default=list, blank=True)
    
    prop_start = models.DateField(null=True, blank=True)
    prop_end = models.DateField(null=True, blank=True)
    
    new_prop_start = models.DateField(null=True, blank=True)
    new_prop_end = models.DateField(null=True, blank=True)
    requested_by = models.CharField(max_length=50, null=True, blank=True)
    change_reason = models.TextField(null=True, blank=True)
    
    history = models.JSONField(default=list, blank=True)
    agenda = models.JSONField(default=list, blank=True)
    departments = models.JSONField(default=list, blank=True)
    lead_auditor = models.CharField(max_length=255, null=True, blank=True)
    support_auditors = models.JSONField(default=list, blank=True)
    execution_data = models.JSONField(default=dict, blank=True)
    
    is_active = models.BooleanField(default=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ('unit_name', 'month', 'year', 'audit_type')

    def save(self, *args, **kwargs):
        # Derive lead_auditor and support_auditors from auditor (which is always [lead, ...support] by construction)
        if isinstance(self.auditor, list) and len(self.auditor) > 0:
            self.lead_auditor = self.auditor[0]
            self.support_auditors = self.auditor[1:]
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.unit_name} - {self.month} {self.year}"

class AuditFinding(models.Model):
    STATUS_CHOICES = [
        ('not_sent', 'Not Sent'),
        ('waiting_for_auditee', 'Waiting for Auditee'),
        ('responded_by_auditee', 'Responded by Auditee'),
        ('sent_to_reviewer', 'Sent to Reviewer'),
        ('decision_pending', 'Decision Pending'),
    ]
    audit_slot = models.ForeignKey(AuditSlot, on_delete=models.CASCADE, related_name='findings_m5')
    clause = models.CharField(max_length=100, null=True, blank=True)
    description = models.TextField(null=True, blank=True)
    category = models.CharField(max_length=100, null=True, blank=True)
    status = models.CharField(max_length=50, choices=STATUS_CHOICES, default='not_sent')
    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"Finding for {self.audit_slot.unit_name} - {self.status}"

class AuditReportMeta(models.Model):
    audit_slot = models.OneToOneField(AuditSlot, on_delete=models.CASCADE, related_name="report_meta")
    document_number = models.CharField(max_length=100, null=True, blank=True)
    job_code = models.CharField(max_length=100, null=True, blank=True)
    project_head = models.CharField(max_length=100, null=True, blank=True)
    project_status = models.CharField(max_length=100, null=True, blank=True)
    date_of_report = models.DateField(null=True, blank=True)
    
    site_photo = models.TextField(null=True, blank=True) 
    auditor_designation = models.CharField(max_length=100, null=True, blank=True)
    auditor_signature = models.TextField(null=True, blank=True)
    annexure_photos = models.JSONField(default=list, blank=True) 
    
    ai_summary = models.JSONField(default=dict, blank=True)
    finding_categories = models.JSONField(default=dict, blank=True)
    execution_summary_text = models.TextField(null=True, blank=True)
    auditor_details = models.JSONField(default=list, blank=True)
    is_preview_saved = models.BooleanField(default=False)
    is_sent_to_reviewer = models.BooleanField(default=False)
    reviewer_decision = models.CharField(max_length=50, null=True, blank=True)
    reviewer_comments = models.TextField(null=True, blank=True)
    
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Report Meta for Audit {self.audit_slot.id}"
