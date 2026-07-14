import logging

from django.shortcuts import render
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework import permissions
from django.db import transaction
from django.db.models import Q
from accounts.permissions import IsSuperAdmin, IsHQManager, IsInternalQAManager, IsAuditor, IsAuditee, IsQAOrInternalManager, CanViewPersonnel
from .sanitizer import sanitize_text, sanitize_json_value
import json
import base64
from io import BytesIO
from django.http import HttpResponse

logger = logging.getLogger('context_audit')
from django.template.loader import render_to_string
try:
    from xhtml2pdf import pisa
except ImportError:
    pisa = None

from .models import BusinessUnit, UserContextProfile, AuditPlan, AuditSlot, AuditReportMeta, Department, ProjectAssignment
from .serializers import (
    BusinessUnitSerializer, UserContextProfileSerializer, AuditPlanSerializer, 
    AuditSlotSerializer, AuditSlotListSerializer, AuditReportMetaSerializer,
    DepartmentSerializer, ProjectAssignmentSerializer
)

class BusinessUnitViewSet(viewsets.ModelViewSet):
    serializer_class = BusinessUnitSerializer
    queryset = BusinessUnit.objects.all().order_by('name')

    def get_permissions(self):
        if self.action in ('create', 'update', 'partial_update', 'destroy'):
            return [IsAuthenticated(), IsSuperAdmin()]
        return [IsAuthenticated()]

    def get_throttles(self):
        if self.action == 'create':
            from .throttles import BusinessUnitCreateUserThrottle, BusinessUnitCreateIPThrottle
            return [BusinessUnitCreateUserThrottle(), BusinessUnitCreateIPThrottle()]
        return []

class DepartmentViewSet(viewsets.ModelViewSet):
    serializer_class = DepartmentSerializer
    queryset = Department.objects.all().order_by('name')

    def get_permissions(self):
        if self.action in ('create', 'update', 'partial_update', 'destroy'):
            return [IsAuthenticated(), IsSuperAdmin()]
        return [IsAuthenticated()]

class ProjectAssignmentViewSet(viewsets.ModelViewSet):
    serializer_class = ProjectAssignmentSerializer
    queryset = ProjectAssignment.objects.all().order_by('unit__name', 'department__name', 'role')

    def get_permissions(self):
        if self.action in ('create', 'update', 'partial_update', 'destroy'):
            return [IsAuthenticated(), IsSuperAdmin()]
        if self.action in ('list', 'retrieve'):
            return [IsAuthenticated(), CanViewPersonnel()]
        return [IsAuthenticated()]

    def get_queryset(self):
        qs = ProjectAssignment.objects.all()
        email = self.request.query_params.get('email')
        unit = self.request.query_params.get('unit')
        department = self.request.query_params.get('department')
        role = self.request.query_params.get('role')
        if email:
            qs = qs.filter(user__email__iexact=email)
        if unit:
            qs = qs.filter(unit__name__iexact=unit)
        if department:
            qs = qs.filter(department__name__iexact=department)
        if role:
            qs = qs.filter(role=role)
        return qs.select_related('user', 'unit', 'department')

class HqFunctionReadOnlyViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [IsAuthenticated]
    serializer_class = BusinessUnitSerializer
    queryset = BusinessUnit.objects.filter(unit_type='hq_function').order_by('name')

class HqProjectReadOnlyViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [IsAuthenticated]
    serializer_class = BusinessUnitSerializer
    queryset = BusinessUnit.objects.filter(unit_type='project').order_by('name')

class UserContextProfileViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated]
    serializer_class = UserContextProfileSerializer
    
    def get_queryset(self):
        return UserContextProfile.objects.filter(user=self.request.user)

    @action(detail=False, methods=['get'])
    def my_contexts(self, request):
        """Returns effective roles for the logged in user across all contexts."""
        profiles = UserContextProfile.objects.filter(user=request.user)
        effective = []
        for p in profiles:
            item = {
                "unit_id": p.unit.id if p.unit else None,
                "unit_name": p.unit.name if p.unit else "Global",
                "unit_type": p.unit.unit_type if p.unit else "global",
                "base_role": p.role,
                "permissions": [p.role]
            }
            # AUTOMATIC ELEVATION LOGIC
            # If QMS Coordinator in a Project, elevate to Internal QA Manager for Internal Audits
            if p.role == 'qms_coordinator' and p.unit and p.unit.unit_type == 'project':
                item["permissions"].append('internal_qa_manager')
            
            effective.append(item)

        # If no UserContextProfile records, try ProjectAssignment as context source
        if not effective:
            assignments = ProjectAssignment.objects.filter(user=request.user).select_related('unit')
            seen = set()
            for a in assignments:
                key = (a.unit_id, a.role)
                if key in seen:
                    continue
                seen.add(key)
                unit = a.unit
                base_role = a.role  # internal_qa_manager, project_manager, qms_coordinator, hod, etc.
                effective.append({
                    "unit_id": unit.id if unit else None,
                    "unit_name": unit.name if unit else "Global",
                    "unit_type": unit.unit_type if unit else "project",
                    "base_role": base_role,
                    "permissions": [base_role]
                })

        # Fallback: If user has profile with unit_name set, create virtual context
        if not effective and hasattr(request.user, 'profile'):
            profile = request.user.profile
            if profile.role == 'Super Admin':
                effective.append({
                    "unit_id": None,
                    "unit_name": "Global",
                    "unit_type": "global",
                    "base_role": "super_admin",
                    "permissions": ["super_admin"]
                })
            elif profile.role == 'Internal QA Manager' and profile.unit_name:
                unit = BusinessUnit.objects.filter(name__iexact=profile.unit_name).first()
                effective.append({
                    "unit_id": unit.id if unit else None,
                    "unit_name": unit.name if unit else profile.unit_name,
                    "unit_type": unit.unit_type if unit else "project",
                    "base_role": "internal_qa_manager",
                    "permissions": ["internal_qa_manager"]
                })

        return Response(effective)

class AuditPlanViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated]
    serializer_class = AuditPlanSerializer

    def get_permissions(self):
        if self.action in ('create', 'update', 'partial_update', 'destroy'):
            return [IsAuthenticated(), IsQAOrInternalManager()]
        return [IsAuthenticated()]

    def get_queryset(self):
        qs = AuditPlan.objects.all().order_by('-created_at')
        user = self.request.user
        role = user.profile.role if hasattr(user, 'profile') else None
        if role == 'HQ QA Manager':
            return qs.filter(audit_type='hq')
        if role == 'Internal QA Manager':
            return qs.filter(audit_type='internal')
        if role == 'Auditor':
            assigned_units = list(ProjectAssignment.objects.filter(
                user=user
            ).values_list('unit__name', flat=True).distinct())
            assigned_units = [u for u in assigned_units if u]
            if not assigned_units:
                return qs.none()
            qs = qs.prefetch_related('business_units')
            result_ids = []
            for plan in qs:
                bu_names = [bu.name for bu in plan.business_units.all()]
                if any(u in bu_names for u in assigned_units):
                    result_ids.append(plan.id)
                elif any(u in plan.projects for u in assigned_units):
                    result_ids.append(plan.id)
            return AuditPlan.objects.filter(id__in=result_ids).order_by('-created_at')
        if role == 'Auditee':
            unit_name = user.profile.unit_name if hasattr(user, 'profile') else None
            if not unit_name:
                return qs.none()
            qs = qs.prefetch_related('business_units')
            result_ids = []
            for plan in qs:
                bu_names = [bu.name for bu in plan.business_units.all()]
                if any(n.lower() == unit_name.lower() for n in bu_names):
                    result_ids.append(plan.id)
                elif any(unit_name == p for p in plan.projects):
                    result_ids.append(plan.id)
            return AuditPlan.objects.filter(id__in=result_ids).order_by('-created_at')
        return qs

    def perform_create(self, serializer):
        from rest_framework.exceptions import ValidationError
        data = serializer.validated_data
        audit_type = data.get('audit_type')
        projects = data.get('projects', [])
        departments = data.get('departments', [])
        hq_functions = data.get('hq_functions', [])
        audit_months = data.get('audit_months', [])

        incoming_units = []
        if audit_type == 'hq':
            if hq_functions:
                incoming_units.extend(hq_functions)
            if projects:
                incoming_units.extend(projects)
        elif audit_type == 'internal':
            for p in projects:
                for d in departments:
                    incoming_units.append(f"{p} — {d}")
        
        incoming_month_years = []
        for full_month_str in audit_months:
            parts = full_month_str.split(' ')
            if len(parts) >= 2:
                incoming_month_years.append((parts[-2], parts[-1]))

        existing_plans = AuditPlan.objects.all()
        for plan in existing_plans:
            plan_units = []
            if plan.audit_type == 'hq':
                if plan.hq_functions:
                    plan_units.extend(plan.hq_functions)
                if plan.projects:
                    plan_units.extend(plan.projects)
            elif plan.audit_type == 'internal':
                for p in plan.projects:
                    for d in plan.departments:
                        plan_units.append(f"{p} — {d}")
            
            plan_month_years = []
            for full_month_str in plan.audit_months:
                parts = full_month_str.split(' ')
                if len(parts) >= 2:
                    plan_month_years.append((parts[-2], parts[-1]))
            
            common_units = set(incoming_units).intersection(set(plan_units))
            common_months = set(incoming_month_years).intersection(set(plan_month_years))
            if common_units and common_months:
                unit_names = []
                for cu in common_units:
                    cu_str = str(cu).strip()
                    if " — " in cu_str:
                        p_part, dept = cu_str.split(" — ", 1)
                        try:
                            # Try to resolve project ID to name if it's an integer
                            bu = BusinessUnit.objects.get(id=int(p_part))
                            unit_names.append(f"{bu.name} — {dept}")
                        except (ValueError, BusinessUnit.DoesNotExist, TypeError):
                            # Otherwise use the raw string (e.g. "NABP")
                            unit_names.append(cu_str)
                    else:
                        try:
                            bu = BusinessUnit.objects.get(id=int(cu))
                            unit_names.append(bu.name)
                        except (ValueError, BusinessUnit.DoesNotExist, TypeError):
                            unit_names.append(cu_str)

                unit_str = ", ".join(unit_names)
                month_str = ", ".join([f"{m} {y}" for m, y in common_months])
                raise ValidationError(f"Duplicate Error: Audit Plan already exists for '{unit_str}' in {month_str}.")

        serializer.save()

    @action(detail=True, methods=['post'])
    def remove_month(self, request, pk=None):
        if not hasattr(request.user, 'profile'):
            return Response({'error': 'User profile not found.'}, status=403)
        if not _is_reviewer(request.user):
            return Response(
                {'error': 'You do not have permission to remove months from audit plans.'},
                status=403
            )
        plan = self.get_object()
        month_to_remove = request.data.get('month')
        if not month_to_remove:
            return Response({"error": "Month is required"}, status=400)
        
        # 1. Update the plan's audit_months list
        if month_to_remove in plan.audit_months:
            plan.audit_months.remove(month_to_remove)
            plan.save()
            
            # 2. Clean up AuditSlots for this specific month
            units = []
            unit_ids = []
            
            if plan.audit_type == 'hq':
                raw_hq = plan.hq_functions or []
                raw_proj = plan.projects or []
                all_raw = raw_hq + raw_proj
                
                if plan.business_units.exists():
                    for bu in plan.business_units.all():
                        units.append(bu.name.strip())
                        unit_ids.append(bu.id)
                
                for val in all_raw:
                    val_str = str(val).strip()
                    if val_str and val_str not in units:
                        units.append(val_str)
                    try:
                        bu_id = int(val)
                        bu = BusinessUnit.objects.get(id=bu_id)
                        if bu.name.strip() not in units:
                            units.append(bu.name.strip())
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
                        units.append(p) # Add base project row
                        for d in plan.departments:
                            d_name = str(d).strip()
                            units.append(f"{p} — {d_name}")
                            units.append(f"{p} - {d_name}")
                            units.append(f"{p}—{d_name}")
            
            parts = str(month_to_remove).strip().split()
            if len(parts) >= 2:
                m, y = parts[-2], parts[-1]
                filter_q = Q(unit_name__in=units) | Q(unit_name__in=[u.lower() for u in units])
                if unit_ids:
                    filter_q |= Q(business_unit_id__in=unit_ids)
                AuditSlot.objects.filter(filter_q, month__iexact=m, year__iexact=y, audit_type=plan.audit_type).delete()

        # 3. If no months left, delete the plan itself
        if not plan.audit_months:
            plan.delete()
            return Response({"status": "plan_deleted"})
            
        return Response({"status": "month_removed", "remaining": plan.audit_months})

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        
        # 1. Collect all units (names and potential IDs) from the plan
        is_hq = instance.audit_type == 'hq'
        is_internal = instance.audit_type == 'internal'
        
        units = []
        unit_ids = []
        
        if is_hq:
            # HQ audits: slots might be saved with BusinessUnit name or ID string in unit_name
            raw_hq = instance.hq_functions or []
            raw_proj = instance.projects or []
            all_raw = raw_hq + raw_proj
            
            # Use business_units M2M first (reliable ID-based linking)
            if instance.business_units.exists():
                for bu in instance.business_units.all():
                    units.append(bu.name.strip())
                    unit_ids.append(bu.id)
            
            # Also handle raw JSON fields
            for val in all_raw:
                val_str = str(val).strip()
                if val_str and val_str not in units:
                    units.append(val_str)
                try:
                    bu_id = int(val)
                    bu = BusinessUnit.objects.get(id=bu_id)
                    if bu.name.strip() not in units:
                        units.append(bu.name.strip())
                    if bu_id not in unit_ids:
                        unit_ids.append(bu_id)
                except (ValueError, BusinessUnit.DoesNotExist, TypeError):
                    pass
        else:
            # Internal audits: resolve Project IDs to names
            for p_val in (instance.projects or []):
                p_names = [str(p_val).strip()]
                try:
                    bu = BusinessUnit.objects.get(id=int(p_val))
                    if bu.name.strip() not in p_names:
                        p_names.append(bu.name.strip())
                except (ValueError, BusinessUnit.DoesNotExist, TypeError):
                    pass
                
                for p in p_names:
                    # Add the base project itself
                    units.append(p)
                    for d in (instance.departments or []):
                        # Add variations for robustness (with and without extra spaces around dash)
                        d_name = str(d).strip()
                        units.append(f"{p} — {d_name}")
                        units.append(f"{p} - {d_name}")
                        units.append(f"{p}—{d_name}")

        # 2. Iterate through months and delete slots
        for full_month_str in (instance.audit_months or []):
            # Use split() without args to handle any whitespace combinations
            parts = str(full_month_str).strip().split()
            if len(parts) >= 2:
                # E.g. "August 2025" -> m="August", y="2025"
                m = parts[-2]
                y = parts[-1]
                
                # Robust filter: check unit_name in our resolved list OR business_unit foreign key
                filter_q = Q(unit_name__in=units) | Q(unit_name__in=[u.lower() for u in units])
                if unit_ids:
                    filter_q |= Q(business_unit_id__in=unit_ids)
                
                AuditSlot.objects.filter(filter_q, month__iexact=m, year__iexact=y, audit_type=instance.audit_type).delete()

        # 3. Finally delete the plan record itself
        return super().destroy(request, *args, **kwargs)

def _is_reviewer(user):
    """Global role check: user has a reviewer-level role."""
    if not hasattr(user, 'profile'):
        return False
    return user.profile.role in ('Super Admin', 'Internal QA Manager', 'HQ QA Manager')

def _is_authorized_reviewer(user, slot):
    """Check if user is an authorized reviewer for this specific audit slot.

    - Super Admin / HQ QA Manager: global scope (reviewer for any slot).
    - Internal QA Manager: must be assigned to the slot's business unit.
    - All other roles (Auditor, Auditee): cannot act as reviewer.
    """
    if not hasattr(user, 'profile'):
        return False
    role = user.profile.role
    if role in ('Super Admin', 'HQ QA Manager'):
        return True
    if role == 'Internal QA Manager':
        bu = slot.business_unit
        if bu is None:
            return False
        if UserContextProfile.objects.filter(user=user, unit=bu).exists():
            return True
        if ProjectAssignment.objects.filter(user=user, unit=bu).exists():
            return True
        return False
    return False

class AuditSlotViewSet(viewsets.ModelViewSet):
    def get_permissions(self):
        if self.action in ('create', 'update', 'partial_update', 'destroy'):
            return [IsAuthenticated(), IsQAOrInternalManager()]
        if self.action in ('report_meta', 'export_pdf', 'generate_ai_summary'):
            return [IsAuthenticated()]
        return [IsAuthenticated()]
    def get_serializer_class(self):
        if self.action == 'list':
            return AuditSlotListSerializer
        return AuditSlotSerializer

    def get_queryset(self):
        qs = AuditSlot.objects.all().select_related('business_unit')
        if self.action == 'list':
            qs = qs.defer('execution_data')
        unit_name = self.request.query_params.get('unit_name')
        month = self.request.query_params.get('month')
        year = self.request.query_params.get('year')
        audit_type = self.request.query_params.get('audit_type')
        
        if unit_name:
            if ' — ' in unit_name:
                project, dept = unit_name.split(' — ', 1)
                # MSSQL does not support __contains on JSONField. 
                # We fetch project-level candidates and filter in Python, then filter the main queryset by ID.
                candidates = AuditSlot.objects.filter(unit_name=project)
                if audit_type:
                    candidates = candidates.filter(audit_type=audit_type)
                
                matched_ids = [c.id for c in candidates if dept in (c.departments or [])]
                
                qs = qs.filter(
                    Q(unit_name=unit_name) | 
                    Q(id__in=matched_ids)
                )
            else:
                qs = qs.filter(unit_name=unit_name)
                
        if month:
            qs = qs.filter(month__iexact=month)
        if year:
            if ',' in year:
                qs = qs.filter(year__in=year.split(','))
            else:
                qs = qs.filter(year=year)
        if audit_type:
            qs = qs.filter(audit_type=audit_type)
        return qs.order_by('id')

    @action(detail=True, methods=['patch'])
    def auditee_confirm(self, request, pk=None):
        slot = self.get_object()

        # ── Role validation: only Auditees and admins may confirm ──
        if not hasattr(request.user, 'profile'):
            return Response({'error': 'User profile not found.'}, status=403)
        ALLOWED_CONFIRM_ROLES = ('Auditee', 'Super Admin', 'Internal QA Manager', 'HQ QA Manager')
        if request.user.profile.role not in ALLOWED_CONFIRM_ROLES:
            return Response(
                {'error': 'You do not have permission to confirm audit slots.'},
                status=403
            )

        new_status = request.data.get('status')

        # ── If status is provided, validate the transition ──
        if new_status is not None:
            current_status = slot.status or ''

            # Reject any status outside STATUS_CHOICES
            valid_choices = [c[0] for c in AuditSlot.STATUS_CHOICES]
            if new_status not in valid_choices:
                return Response(
                    {'error': f'"{new_status}" is not a valid audit status.'},
                    status=400
                )

            # Only "confirmed" may be set through this endpoint
            if new_status != 'confirmed':
                return Response(
                    {'error': f'Cannot set status to "{new_status}" through this endpoint.'},
                    status=403
                )

            # Validate the transition is from a pre-confirmation state
            VALID_PRE_CONFIRM = (
                'assigned', 'aud_accepted', 'auditee_accepted',
                'agenda_shared', 'date_change_requested',
                'not_sent', 'waiting_for_auditee', 'responded_by_auditee',
            )
            if current_status not in VALID_PRE_CONFIRM and current_status != 'confirmed':
                return Response(
                    {'error': f'Cannot transition from "{current_status}" to "confirmed".'},
                    status=400
                )

            if current_status == 'confirmed':
                return Response(
                    {'error': 'Audit is already confirmed.'},
                    status=400
                )

            slot.status = new_status

        # ── Safe history update (prevent mass assignment) ──
        if 'history' in request.data:
            history = request.data.get('history')
            if not isinstance(history, list):
                return Response({'error': 'history must be a list.'}, status=400)
            slot.history = sanitize_json_value(history)

        slot.save()
        return Response(AuditSlotSerializer(slot).data)

    @action(detail=True, methods=['get', 'post'])
    def report_meta(self, request, pk=None):
        if request.method == 'GET':
            slot = self.get_object()
            try:
                meta = slot.report_meta
                serializer = AuditReportMetaSerializer(meta)
                return Response(serializer.data)
            except AuditReportMeta.DoesNotExist:
                return Response({})

        # ── POST: atomic create-or-update with row locking ──
        slot = self.get_object()

        REVIEWER_ONLY = {'reviewer_decision', 'reviewer_comments', 'is_sent_to_reviewer'}

        with transaction.atomic():
            # Lock the parent AuditSlot row to serialize concurrent
            # create/update attempts on the OneToOne ReportMeta.
            slot = AuditSlot.objects.select_for_update().get(pk=slot.pk)

            data = request.data.copy()
            data['audit_slot'] = slot.id

            # ── Authorization: check BEFORE any write ──
            # Only an authorized reviewer (role + unit-scoped) may touch
            # reviewer-only fields.
            authorized = _is_authorized_reviewer(request.user, slot)
            if not authorized and (REVIEWER_ONLY & set(data.keys())):
                return Response(
                    {'error': 'Only authorized reviewers can modify reviewer-specific fields.'},
                    status=403
                )

            # ── Create-or-update inside the locked transaction ──
            # The OneToOneField guarantees at most one ReportMeta per slot.
            # We lock the existing row if present; otherwise a concurrent
            # request that also sees DoesNotExist will block on the
            # AuditSlot lock and avoid a duplicate IntegrityError.
            try:
                meta = AuditReportMeta.objects.select_for_update().get(audit_slot=slot)
                serializer = AuditReportMetaSerializer(meta, data=data, partial=True)
            except AuditReportMeta.DoesNotExist:
                serializer = AuditReportMetaSerializer(data=data)

            if serializer.is_valid():
                serializer.save()
                return Response(serializer.data)
            return Response(serializer.errors, status=400)

    @action(detail=True, methods=['post'])
    def export_pdf(self, request, pk=None):
        if pisa is None:
            return Response({'error': 'xhtml2pdf is not installed on the server.'}, status=500)
            
        slot = self.get_object()
        data = request.data
        
        meta_data = data.get('meta_data', {})
        chart_images = data.get('chart_images', {})
        profiles = data.get('profiles', {})
        
        # Calculate stats from execution data
        exec_data = slot.execution_data or {}
        rows = exec_data.get('checklistRows', [])
        stats = {
            "NC": sum(1 for r in rows if r.get('finding') in ("Nonconformity", "Non-conformance")),
            "Observation": sum(1 for r in rows if r.get('finding') == "Observation"),
            "OFI": sum(1 for r in rows if r.get('finding') in ("Opportunities for Improvement", "OFI")),
            "Compliance": sum(1 for r in rows if r.get('finding') == "Compliance")
        }
        
        # Group rows by department for the template
        grouped_rows = {}
        for r in rows:
            if r.get('finding'):
                dept = r.get('deptName') or r.get('ownerDept') or 'General / Project-Wide'
                if dept not in grouped_rows:
                    grouped_rows[dept] = []
                grouped_rows[dept].append(r)
        
        context = {
            'audit': slot,
            'meta': meta_data,
            'charts': chart_images,
            'profiles': profiles,
            'stats': stats,
            'grouped_rows': grouped_rows,
            'rows': rows, # Keep flat rows for any other uses
            'is_internal': ' — ' in (slot.unit_name or ''),
        }
        
        try:
            html_string = render_to_string('context_audit/report_template.html', context)
            pdf_file = BytesIO()
            pisa_status = pisa.CreatePDF(html_string, dest=pdf_file)
            
            if pisa_status.err:
                logger.error('PDF generation failed: %s', pisa_status.err)
                return Response({'error': 'PDF generation failed.'}, status=500)
                
            response = HttpResponse(pdf_file.getvalue(), content_type='application/pdf')
            filename_unit = (slot.unit_name or 'Report').replace(' ', '_').replace('—', '-')
            response['Content-Disposition'] = f'attachment; filename="{filename_unit}_Audit_Report.pdf"'
            return response
        except Exception as e:
            logger.error('Report rendering failed: %s', e, exc_info=True)
            return Response({'error': 'Report rendering failed.'}, status=500)

    @action(detail=True, methods=['post'])
    def generate_ai_summary(self, request, pk=None):
        slot = self.get_object()
        exec_data = slot.execution_data or {}
        findings = exec_data.get('checklistRows', [])
        
        nc_count = sum(1 for f in findings if (f.get('finding') == 'Nonconformity' or f.get('finding') == 'Non-conformance'))
        obs_count = sum(1 for f in findings if f.get('finding') == 'Observation')
        ofi_count = sum(1 for f in findings if (f.get('finding') == 'Opportunities for Improvement' or f.get('finding') == 'OFI'))
        comp_count = sum(1 for f in findings if f.get('finding') == 'Compliance')

        # 1. Fetch Azure Credentials from the environment (.env file)
        import os
        import json
        
        azure_key = os.environ.get("AZURE_OPENAI_KEY", "")
        azure_endpoint = os.environ.get("AZURE_OPENAI_ENDPOINT", "")
        deployment_name = os.environ.get("AZURE_OPENAI_DEPLOYMENT_NAME", "") # Ask IT for this!

        # 2. Check if keys are active; if not, return the mock data for local personal lapop testing.
        if not azure_key or azure_key == "sk-your-openai-api-key-goes-here" or not deployment_name:
            simulated_text = {
                "General Considerations": f"An audit for the department {slot.unit_name} was conducted on {slot.prop_start}. The audit reviewed the QMS implementation and process adherence.",
                "Strengths, Good Practices": "1. Site leadership demonstrated strong commitment to QMS.\n2. Documentation was found to be generally well-organized and traceable.",
                "Key Observations": f"During the audit, {nc_count} Nonconformities, {obs_count} Observations, and {ofi_count} Opportunities for Improvement were identified.",
                "Recommendations": "1. Strengthen the evidence tracking system for immediate closeouts.\n2. Conduct retraining on ISO Clause 7 and 8 requirements.",
                "Conclusion": f"Overall, the project is maintaining a satisfactory compliance rate ({comp_count} compliant processes). However, addressing the open NCs is critical for continued certification validity."
            }
            return Response(simulated_text)

        # 3. REAL AZURE OPENAI INTEGRATION (Will run on your Company VM)
        try:
            from openai import AzureOpenAI
            
            client = AzureOpenAI(
                api_key=azure_key,  
                api_version="2024-02-15-preview",
                azure_endpoint=azure_endpoint
            )

            # Build the prompt combining instructions and the raw data
            prompt = f"""
            You are an expert Lead Auditor for L&T Construction. 
            Review the following audit statistics for department "{slot.unit_name}".
            Total NCs: {nc_count}, Observations: {obs_count}, OFI: {ofi_count}, Compliance: {comp_count}.
            
            Based on these numbers, write a highly professional corporate summary. 
            Return exactly a JSON object with strictly these 5 string keys:
            "General Considerations", "Strengths, Good Practices", "Key Observations", "Recommendations", "Conclusion".
            """

            response = client.chat.completions.create(
                model=deployment_name, # Usually something like 'gpt-4' or 'gpt-35-turbo'
                response_format={ "type": "json_object" },
                messages=[
                    {"role": "system", "content": "You are a helpful audit assistant designed to output strict JSON."},
                    {"role": "user", "content": prompt}
                ]
            )

            result_text = response.choices[0].message.content
            parsed_json = json.loads(result_text)
            return Response(parsed_json)

        except Exception as e:
            logger.error('AI summary generation failed: %s', e, exc_info=True)
            return Response({"error": "Failed to generate AI summary."}, status=400)

