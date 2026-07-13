# QMAP Application — Current Implementation State

> **Date:** 2026-06-13
> **Purpose:** Reference document for AI-assisted end-to-end testing and QA
> **Source:** Extracted from the live codebase at `qmap_app/` — confirmed from code unless marked `[inferred]`

---

## 1. High-Level Project Overview

### What the Application Does

QMAP is a web-based Quality Management Audit Platform for L&T Construction — Transportation Infrastructure. It manages the full lifecycle of internal and HQ (Head Office) quality audits:

1. **Planning** audits by project/department/HQ function per financial year
2. **Scheduling** audits with role-based negotiation of dates
3. **Conducting** audits with ISO 9001 clause-by-clause checklists
4. **Generating** audit reports with AI-assisted summaries
5. **Tracking** non-conformance (NC) findings through to closure

### Architecture

| Layer | Technology | Details |
|-------|------------|---------|
| **Frontend** | React (CRA) + react-router-dom v6 | SPA, context-based auth, 30+ page components |
| **Backend** | Django 4.x + DRF | REST API, token-based auth, 7 models + 4 legacy models |
| **Database** | PostgreSQL | 28 migrations applied, 10 tables across 2 apps |
| **PDF** | html2pdf.js (frontend) / xhtml2pdf (backend) | Dual PDF generation paths |
| **AI** | Azure OpenAI (backend) | Mock mode if credentials absent |
| **Auth** | Token-based (DRF authtoken) + django.contrib.auth | Custom registration whitelist |

### Module Interaction

```
AuditPlan (creates schedule boundaries)
    ↓
AuditSchedule (assigns auditors, negotiates dates)
    ↓
ConductingAudit (opening → checklist → closeout → review)
    ↓
ReportGeneration (report builder → reviewer approval → PDF)
    ↓
TrackingModule (NC findings → auditee response → auditor verify → reviewer close)
```

---

## 2. Current User Roles

### 2.1 Super Admin

| Attribute | Value |
|-----------|-------|
| **DB role value** | `'Super Admin'` |
| **Purpose** | System-wide administrator: manage users, delegations, business units, departments. Cannot conduct audits. |
| **Dashboard** | Sees ONLY 5 admin cards (User Mgmt, Delegation Mgmt, HQ Functions, HQ Projects, Departments). No audit module cards. |
| **Accessible modules** | All admin routes (`/admin/*`). All audit data via API but not via frontend audit modules. |
| **Allowed actions** | CRUD users, set roles, create delegations (date-range authority transfer), create/edit HQ functions, projects, departments |
| **Restricted actions** | CANNOT access Audit Plan, Audit Schedule, Conducting Audit, Report Generation, Findings Response modules from dashboard |
| **Route guard** | `['Super Admin']` on all `/admin/*` routes |
| **Backend permission** | `IsSuperAdmin` — checks `request.user.profile.role == 'Super Admin'` |

**Special delegation behavior:** If a Super Admin has an active delegation (acting on someone else's behalf), they see BOTH admin cards AND standard module cards.

### 2.2 HQ QA Manager

| Attribute | Value |
|-----------|-------|
| **DB role value** | `'HQ QA Manager'` |
| **Purpose** | Global oversight of all HQ audits (functions and projects). Can view and manage across all units. |
| **Dashboard** | Sees all 5 audit modules. Module 1 title: "Plan HQ Audit". Header: "Global HQ QA Manager" |
| **Accessible modules** | Audit Plan (HQ only), Audit Schedule (HQ + Internal view only), Conducting Audit (all), Report Generation (all), Findings Response (all) |
| **Allowed actions** | Create/edit/delete HQ audit plans, assign auditors to HQ audits, review HQ checklists, approve/reject HQ reports, review NCs as final approver |
| **Backend permission** | `IsQAOrInternalManager` (shared with Internal QA Manager) |
| **Role context** | Backend role — returned immediately by `getRoleByEmail()` without chart lookup |

### 2.3 Internal QA Manager

| Attribute | Value |
|-----------|-------|
| **DB role value** | `'Internal QA Manager'` |
| **Purpose** | Project-level administrator. Manages internal audits for ONE assigned project. |
| **Dashboard** | Sees all 5 audit modules. Module 1 title: "Plan Internal Audit". Header: "Internal Audit Dashboard" |
| **Accessible modules** | Audit Plan (Internal only, scoped to project), Audit Schedule (Internal view scoped to project + HQ read-only), Conducting Audit (scoped), Report Generation (scoped), Findings Response (scoped) |
| **Allowed actions** | Create/edit/delete internal audit plans for own project, assign auditors to internal slots, review internal checklists (approve/reject), approve/reject internal reports, final-approve NCs |
| **Restricted actions** | CANNOT create HQ audit plans. Cannot access other projects' internal audits. |
| **Project scoping** | Locked to one project via `getProjectForEmail()` which consults: (1) backend `_userContexts`, (2) `INTERNAL_QA_MANAGER_CHART` hardcoded fallback |
| **Backend permission** | `IsQAOrInternalManager` (shared with HQ QA Manager) |
| **Plan filter** | Backend `AuditPlanViewSet` filters `qs.filter(audit_type='internal')` for this role |

### 2.4 Auditor (Lead and Support)

| Attribute | Value |
|-----------|-------|
| **DB role value** | `'Auditor'` |
| **Purpose** | Conducts audits (opening meeting, checklist, closeout). Proposes dates. Responds to NC findings. |
| **Dashboard** | Sees Audit Schedule, Conducting Audit, Report Generation, Findings Response. NO Audit Plan access. |
| **Frontend distinction** | The system distinguishes Lead Auditor vs Support Auditor dynamically (not a DB role difference). Lead = `cell.lead_auditor === userEmail`; Support = email in `cell.support_auditors`. |
| **Accessible modules** | Schedule (own audits only), Conducting Audit (own), Report Generation (own closed audits), Findings Response (own NCs) |
| **Lead Auditor actions** | Propose dates, accept/reject date changes, complete checklist, submit to reviewer, close audits, generate reports |
| **Support Auditor actions** | View-only access to assigned audits. Cannot propose dates or finalize checklists. Can assist with checklist entry (via shared `auditor` array). |
| **Schedule visibility** | `visibleCellData` filter at line 559: only sees cells where their email is in `auditor`, `lead_auditor`, or `support_auditors`. Default schedule type = "internal". |
| **Route guard** | `['Auditor', 'HQ QA Manager', 'Internal QA Manager', 'Super Admin']` for Conducting Audit, Report Generation |

### 2.5 QMS Coordinator

| Attribute | Value |
|-----------|-------|
| **DB role value** | `'Auditee'` (main DB role) but context overrides to `'QMS Coordinator (HQ Project)'` via `HQ_PROJECT_CHART` |
| **Purpose** | Coordinates audit scheduling for an HQ project. Acts as auditee interface. |
| **Dashboard** | Sees Audit Schedule (relevant HQ projects), Conducting Audit (where assigned), Findings Response. NO Audit Plan. NO Report Generation. Header: "Internal Audit Dashboard" |
| **Allowed actions** | Accept/reject proposed audit dates, request date changes, can view and respond to audit findings |
| **Schedule access** | `AuditSlotViewSet` returns all slots, but `visibleCellData` shows only matching unit/project. Can see ALL statuses (no confirmed-only restriction). |
| **Elevation** | In `UserContextProfileViewSet.my_contexts()`, if `role == 'qms_coordinator'` and `unit_type == 'project'`, the `permissions` array gets `'internal_qa_manager'` appended. This affects what they can access in some views. |

### 2.6 Project Manager (PM)

| Attribute | Value |
|-----------|-------|
| **DB role value** | `'Auditee'` (main DB role) but context overrides to `'Project Manager (HQ Project)'` via `HQ_PROJECT_CHART` |
| **Purpose** | High-level oversight of HQ project audits. View-only in most cases. |
| **Dashboard** | Header: "Project Dashboard". Sees Audit Schedule, Conducting Audit, Findings Response. |
| **Allowed actions** | Can view audit schedule and progress. View-only access to audit data. CANNOT confirm schedules. |
| **Schedule access** | `isViewOnlyAuditee = true` (line 61 of AuditSchedule). Can ONLY see confirmed/completed status cells. |
| **Inferred purpose** | Reports-only stakeholder — needs visibility but should not interfere with scheduling operations. |

### 2.7 HOD (Head of Department)

| Attribute | Value |
|-----------|-------|
| **DB role value** | `'Auditee'` (main DB role) but context overrides to `'Dept HOD'` via `DEPT_USER_CHART` |
| **Purpose** | Department-level auditee. Responds to audit findings and provides corrective actions. |
| **Dashboard** | Sees Audit Schedule (own dept), Conducting Audit (when audited), Findings Response. Header: "Internal Audit Dashboard" |
| **Allowed actions** | View scheduled audits for their department. Respond to NC findings (root cause, corrective action, evidence). View-only access to confirmed schedule cells. |
| **Schedule access** | `isDeptUserRole = true` — can only see confirmed cells for HQ projects (line 587-589). For internal, sees matching unit. |

### 2.8 Department Coordinator

| Attribute | Value |
|-----------|-------|
| **DB role value** | `'Auditee'` (main DB role) but context overrides to `'Dept Coordinator'` via `DEPT_USER_CHART` |
| **Purpose** | Department-level coordinator. Same as HOD but distinct role for workflow routing. |
| **Actions** | Same as HOD — respond to findings, view schedule. |
| **Schedule access** | Same as HOD — `isDeptUserRole = true` |

### 2.9 HQ Function HOD / Coordinator

| Attribute | Value |
|-----------|-------|
| **DB role value** | `'Auditee'` (main DB role) but context overrides via `HO_USER_CHART` |
| **Purpose** | HQ Function-level auditee. Responds to HQ function audits. |
| **Dashboard** | Sees Audit Schedule (HQ functions), Conducting Audit, Findings Response. |
| **Schedule access** | `isHQFunctionAuditee = true` — in HQ schedule view, can see ALL cells (line 577-580). In internal view, normal filtering applies. |

### 2.10 Generic Auditee

| Attribute | Value |
|-----------|-------|
| **DB role value** | `'Auditee'` (not in any hardcoded chart) |
| **Purpose** | Fallback auditee role for users registered via whitelist as "Auditee" but not mapped in charts. |
| **Actions** | Limited. Can view schedule matching their `unit_name` from `UserProfile`. Can respond to findings if specifically assigned. |

---

## 3. Complete Business Workflow

### 3.1 Module 1: Audit Plan

**Entry conditions:**
- User must have role `HQ QA Manager`, `Internal QA Manager`, or `Super Admin` (route guard on `/audit-plan`)
- Internal QA Manager must have a project assigned (via context or hardcoded chart)

**Who can access:**
- **HQ QA Manager** — creates HQ audit plans (functions and/or HQ projects)
- **Internal QA Manager** — creates internal audit plans for their project only
- Super Admin via `/admin/` but not via the frontend plan wizard

**Actions performed:**

1. **Step 1 — Select Audit Type** (`step === 1`):
   - HQ QA Manager sees "Internal Audit" + "HQ Audit" cards
   - Internal QA Manager sees only "Internal Audit" card
   - Clicking a card advances to step 2

2. **Step 2 — Select Auditee** (`step === 2`):
   - For **Internal**: Select Project(s) (multi-select from `/audit/units/?unit_type=project`) + Department(s) (from `/audit/departments/`). Internal QA Manager is auto-locked to their project.
   - For **HQ Functions**: Select one or more HQ functions
   - For **HQ Projects**: Select one or more projects (optionally with departments)

3. **Step 3 — Select Months** (`step === 3`):
   - For each selected unit, pick one or more months via month-picker
   - Summary shows all selections
   - On submit: `POST /audit/plans/` with `{audit_type, projects, departments, hq_functions, audit_months, lead_auditor: null, support_auditors: [], auditor: [], business_units}`

**Backend logic:**
- `AuditPlanViewSet.perform_create()` checks for duplicate (overlapping units AND months with any existing plan). Raises `ValidationError` if found.
- No status is set on AuditPlan model — it has no status field
- Auditor assignment is NOT done during plan creation (`lead_auditor: null`, `auditor: []`)

**Post-creation:**
- Success screen shows "Assign Auditor Now" button → navigates to `/audit-schedule` with `highlightUnits` and `highlightMonths` state
- Auditor assignment happens per-slot in `AuditSchedule` or `AssignAuditor.js`

### 3.2 Module 2: Audit Schedule

**Entry conditions:**
- Any authenticated user can access `/audit-schedule` (no route guard)
- Data is filtered client-side by role

**Who can access:**
| Role | Can View | Can Assign |
|------|----------|------------|
| HQ QA Manager | HQ + Internal | HQ slots |
| Internal QA Manager | Internal (own project) + HQ (read-only) | Internal slots (own project) |
| Auditor | Own assigned cells | No |
| Auditee (all types) | Matching unit cells | No |
| QMS Coordinator | Matching HQ project cells | No (but can propose dates? No — only auditors) |
| Project Manager | Confirmed cells only (view-only) | No |

**Schedule view:**
- Matrix grid: rows = business units, columns = 12 months (financial year: Apr–Mar)
- Two schedule types toggled by buttons: "🏢 Head Office Audit Plan Schedule" (HQ) and "Internal Audit Plan Schedule"
- Color coding: blue (planned), yellow (assigned), purple (agenda shared), orange (date change requested), green (confirmed)
- Accordion for internal audits: parent project row with expandable department sub-rows

**Status workflow for a slot:**

```
QA Manager assigns (status: "assigned")
    │
    ▼
Auditor proposes dates (status: "aud_accepted")
    │
    ▼
Auditee either:
    ├── ACCEPTS (status: "confirmed") → Done.
    │
    └── REQUESTS CHANGE (status: "date_change_requested", requestedBy: "auditee")
            │
            ▼
        Auditor reviews:
            ├── ACCEPTS auditee's requested dates → status: "aud_accepted" → auditee reviews again
            │
            └── REVISES with different dates → status: "aud_accepted" with revised dates → auditee reviews again
                    │
                    ▼
            (Loop continues until agreement or QA Manager intervenes)
                    │
                    ▼
            QA Manager mediates (manager_review mode):
                ├── Accepts requested dates → status: "aud_accepted"
                └── Sets revised dates → status: "aud_accepted"
```

**For Internal audits:** The workflow SKIPS the auditee approval step. When the auditor proposes dates, status goes directly to `"confirmed"`. This is confirmed at line 982-984 of `AuditSchedule/index.js`.

**Auditor assignment flow (QA Manager):**
1. QA Manager clicks a planned (status === null) cell
2. Modal opens in "assign" mode
3. Select Lead Auditor (required) + Support Auditors (optional) from `/auditors/` list
4. For Internal QA Manager / HQ QA Manager: date fields hidden (auditor proposes later)
5. For QMS Coordinator / Project Manager (if they have permission): date fields shown
6. On "Assign & Notify": PATCH or POST to `/audit/slots/` with `{auditor: [lead, ...support], lead_auditor, support_auditors, status: "assigned", audit_type, prop_start, prop_end, history}`
7. Notifications sent to auditors + stakeholders via `POST /notifications/create/`

**Project-level assignments:**
- For internal project-level audits, clicking a parent project cell (with count > 0) allows bulk assignment to all departments under that project
- Single `auditor` array is stored on the project's slot, with `departments` field listing which depts are covered

### 3.3 Module 3: Conducting Audit

**Entry conditions:**
- Slot must have status >= `"confirmed"` (any executing status)
- Auditor must be assigned to the slot (email in `auditor` array)
- Route guard: `['Auditor', 'HQ QA Manager', 'Internal QA Manager', 'Super Admin']`

**Who can access:**
| Role | Access |
|------|--------|
| Lead Auditor | Full access — can create opening meeting, fill checklist, closeout, submit to reviewer |
| Support Auditor | Can view and assist with checklist (same `auditor` array) but cannot finalize/submit |
| Internal QA Manager | Reviewer for internal audits — can view, approve, reject |
| HQ QA Manager | Reviewer for HQ audits — can view, approve, reject |
| Auditee | Can respond to findings after auditor submits to reviewer |

**Step-by-step flow:**

**Step 0 — Audit list:** Shows all slots visible to the user (role-filtered, context-filtered). Tabs for audit type (Internal/HQ) and status (All/Confirmed/Conducting/Under Review/Closed).

**Step 0.5 — Category Hub:** After selecting an audit, shows three cards:
- Opening Meeting
- Audit Execution & Preview (Checklist)
- Closeout Meeting
Plus a "Send to Management" button (for reviewer submission) when opening + checklist are done.

**Step 1 — Opening Meeting:** Form for date, time, location, department, attendees, auditees, scope. Saved via `PATCH /audit/slots/{id}/` with status `"opening_meeting"`.

**Step 2 — Audit Checklist:** `<AuditChecklist>` child component — clause-by-clause ISO 9001 checklist. Features:
- Multi-department tabs (for project-level audits with multiple depts)
- Finding entry per clause: category (NC/Observation/OFI/Compliance), risk level (Critical/Major/Minor), description, attachment
- Separate `selectedIds` tracking for which findings to include in report
- Per-department checklist data (`deptChecklists` state)

**Step 2.5 — Checklist Preview:** Table preview of all findings with department tabs, search, and category filter. "Finalize Checklist & Send to Reviewer" button.

**Step 3 — Closeout Meeting:** Form for closing date/time, auditees, attendees, attachments, summary.

**Step 5 — Reviewer View (status: `under_review`):**
- `<ReviewerView>` component renders the full checklist with findings
- Reviewer (Internal QA Manager for internal, HQ QA Manager for HQ) can:
  - **APPROVE** → status becomes `"auditor_review"`, step 5.5
  - **REJECT** → status becomes `"needs_correction"`, step 5.2, with reviewer comments

**Step 5.2 — Needs Correction:** Auditor sees reviewer feedback. "Back to Edit Checklist" button → returns to step 2. Auditor edits and resubmits (→ `under_review` again).

**Step 5.5 — Auditor Final Closure:** Lead Auditor reviews approved checklist, can "Finalize & Close Audit" → status becomes `"auditor_review"` (before closeout) or proceeds to step 6.

**Step 6 — Auditee Response:** `<AuditeeResponse>` — auditees respond to findings with root cause, corrective action plan, evidence attachments. Status moves through `auditee_reply`.

**Step 7 — Final Review:** `<FinalReview>` — Lead Auditor reviews each auditee response:
- Accept → finding moves to closed
- Reject → finding returns to step 6 for auditee
- If ALL accepted AND closeout done → status becomes `"closed"`

**Step 8 — Closed:** Success page. Audit lifecycle ends here for Module 3.

### 3.4 Module 4: Report Generation

**Entry conditions:**
- Audit must be `"closed"` (status === `"closed"`)
- User must be auditor (assigned) or QA Manager (reviewer)
- Route guard: `['Auditor', 'HQ QA Manager', 'Internal QA Manager', 'Auditee', 'Super Admin']`

**Who can access:**
| Role | Access |
|------|--------|
| Lead Auditor | Full access — build report, save preview, send to reviewer, download PDF |
| Support Auditor | View-only |
| Internal QA Manager | Reviewer for internal reports — approve/reject |
| HQ QA Manager | Reviewer for HQ reports — approve/reject |
| Auditee | View-only (downstream) |

**Step-by-step flow:**

**Step 0 — Audit list:** Shows closed audits matching user's role/context. Tabs for audit type and report status (In Progress / Sent to Reviewer / Finalized).

**Step 1 — Report Builder:**
- **HQ audits:** `<ReportBuilder>` — 8-section wizard (auditor details, scope, objectives, methodology, findings, conclusion)
- **Internal audits:** `<InternalReportBuilder>` — 9-section wizard (adds Photographs annexure)
- Auto-saves to backend every 2 seconds via debounced `PATCH /audit/slots/{id}/report_meta/`
- Fields: document_number, job_code, project_head, project_status, date_of_report, site_photo, auditor_designation, auditor_signature, annexure_photos, ai_summary, finding_categories, execution_summary_text
- AI summary generation via `POST /audit/slots/{id}/generate_ai_summary/` (uses Azure OpenAI or mock)

**Step 3 — Preview:** `<ReportPreview>` (HQ) or `<InternalReportPreview>` (Internal):
- Full formatted report with all sections
- Actions available (varies by role/status):
  - **Auditor (draft):** Save Preview → "Send to Reviewer"
  - **Auditor (sent):** View-only, waiting for decision
  - **Auditor (rejected):** See rejection comments banner, can edit and re-send
  - **Reviewer (Pending):** Accept or Reject (with comments)
  - **Reviewer (Accepted):** View finalized report

**Report review cycle:**
```
Auditor saves preview (is_preview_saved: true)
    │
    ▼
Auditor clicks "Send to Reviewer" (is_sent_to_reviewer: true, reviewer_decision: 'Pending')
    │
    ▼
Reviewer sees report in read-only mode
    ├── ACCEPT (reviewer_decision: 'Accepted') → report finalized, PDF permanently downloadable
    │
    └── REJECT (reviewer_decision: 'Rejected') → comments entered
            │
            ▼
        Auditor sees rejection banner in builder
        Auditor edits and re-sends → back to "Pending"
```

**Step 4 — PDF Download:**
- `<ReportPDFDownload>` or `<InternalReportPDFDownload>`
- Uses `html2pdf.js` library
- Renders report in off-screen A4-sized div
- Options: A4, portrait, scale 2, `useCORS: true`
- File name: `{Internal|HQ}_Audit_Report_{unit_name}.pdf`

**Backend PDF:** Alternative path via `POST /audit/slots/{id}/export_pdf/` — uses `xhtml2pdf` (pisa) for server-side PDF generation with chart images.

### 3.5 Module 5: Findings Response / NC Tracking

**Entry conditions:**
- Audit must have findings submitted (from checklist during conducting phase)
- User must have role with appropriate permissions
- Accessed via `/report-generation?mode=response` (or `TrackingModule.js` from ReportGeneration index)

**Who can access:**
| Role | Access |
|------|--------|
| Auditor | Sends NCs, verifies closure, forwards to reviewer |
| Auditee | Responds with corrective action + evidence |
| Internal QA Manager | Final approver for internal NCs |
| HQ QA Manager | Final approver for HQ NCs |

**NC Lifecycle (as implemented in `TrackingModule.js`):**

```
Auditor sends NC (status begins in execution_data from checklist)
    │
    ▼
Auditee responds (root cause, corrective action, evidence, signature, date)
    │  status: "responded_by_auditee"
    ▼
Auditor verifies:
    ├── ACCEPT with evidence photo → forward to Reviewer
    │       status: "sent_to_reviewer"
    │
    └── REJECT → return to Auditee with refusal comments
            status: "waiting_for_auditee"
            (auditee edits and resubmits → loop)
    │
    ▼
Reviewer (Internal QA Manager / HQ QA Manager) final decision:
    ├── ACCEPT → status: "decision_pending" → Closed
    │
    └── REJECT → return to Auditor with comments
            status: "waiting_for_auditee"
            (auditor coordinates with auditee → loop)
```

**Key findings data structure (stored in `slot.execution_data`):**
- `findings` array with status per finding
- `submittedByName`, `submissionDate`, `signatureImg`
- `auditorSignature`, `auditorVerifyDate`, `auditorVerified`
- `reviewerSignature`, `reviewerVerifyDate`, `reviewerAction`
- `evidencePhoto`, `refusalComments`
- Separate tracking for `auditorAction` and `reviewerAction`

**Note:** The NC tracking stores its data in `AuditSlot.execution_data` (a JSONField), not in the `AuditFinding` model. The `AuditFinding` model exists but appears to be a secondary/parallel representation. The primary NC workflow is managed client-side in `TrackingModule.js` and persisted via `PATCH /audit/slots/{id}/` with the full `execution_data` blob.

---

## 4. State Machine / Status Flow

### 4.1 AuditSlot Status Flow

**All possible statuses** (21 values, defined in `AuditSlot.STATUS_CHOICES`):

```
Module 1-4 Lifecycle:
  assigned → aud_accepted → auditee_accepted → agenda_shared → date_change_requested → 
  confirmed → opening_meeting → conducting → closing_meeting → under_review → 
  needs_correction → auditor_review → auditee_reply → final_review → closed

Module 5 Statuses (parallel, stored in same status field):
  not_sent → waiting_for_auditee → responded_by_auditee → sent_to_reviewer → decision_pending
```

**Status transitions (confirmed from code):**

| From | To | Action | Performed By |
|------|----|--------|--------------|
| `null` (planned) | `"assigned"` | QA Manager assigns auditor | QA Manager |
| `"assigned"` | `"aud_accepted"` | Auditor proposes dates | Lead Auditor |
| `"assigned"` (Internal) | `"confirmed"` | Auditor proposes dates (auto-confirm) | Lead Auditor |
| `"aud_accepted"` | `"confirmed"` | Auditee accepts dates | Auditee (QMS Coordinator) |
| `"aud_accepted"` | `"date_change_requested"` | Auditee requests change | Auditee |
| `"date_change_requested"` | `"aud_accepted"` | Auditor accepts or revises | Lead Auditor |
| `"date_change_requested"` | `"aud_accepted"` | QA Manager mediates | QA Manager |
| `"confirmed"` | `"opening_meeting"` | Auditor creates opening meeting | Lead Auditor |
| `"opening_meeting"` | `"conducting"` | Auditor starts checklist | Lead Auditor |
| `"conducting"` | `"under_review"` | Auditor finalizes and sends to reviewer | Lead Auditor |
| `"under_review"` | `"needs_correction"` | Reviewer rejects with comments | Reviewer |
| `"under_review"` | `"auditor_review"` | Reviewer approves | Reviewer |
| `"needs_correction"` | `"conducting"` | Auditor edits and resubmits | Lead Auditor |
| `"auditor_review"` | `"auditee_reply"` | Auditor releases to auditee | Lead Auditor |
| `"auditee_reply"` | `"final_review"` | Auditee responds | Auditee |
| `"final_review"` | `"auditee_reply"` | Auditor rejects auditee response | Lead Auditor |
| `"final_review"` | `"closed"` | Auditor accepts all + closeout done | Lead Auditor |
| `"not_sent"` | `"waiting_for_auditee"` | Auditor sends NC findings | Auditor |
| `"waiting_for_auditee"` | `"responded_by_auditee"` | Auditee submits response | Auditee |
| `"responded_by_auditee"` | `"sent_to_reviewer"` | Auditor accepts with evidence | Auditor |
| `"responded_by_auditee"` | `"waiting_for_auditee"` | Auditor rejects (refusal comments) | Auditor |
| `"sent_to_reviewer"` | `"decision_pending"` | Reviewer accepts | Reviewer |
| `"sent_to_reviewer"` | `"waiting_for_auditee"` | Reviewer rejects | Reviewer |

**Note:** `["confirmed", "opening_meeting", "conducting", "closing_meeting", "under_review", "needs_correction", "auditor_review", "auditee_reply", "final_review", "closed", "waiting_for_auditee", "responded_by_auditee", "sent_to_reviewer", "decision_pending"]` are all mapped to the `"confirmed"` visual group in schedule view (line 523-526).

### 4.2 ReportReview Status Flow (stored in `AuditReportMeta`)

```
is_preview_saved: false → true (auditor saves preview)
is_sent_to_reviewer: false → true (auditor sends to reviewer)
reviewer_decision: null → 'Pending' (automatic on send)
reviewer_decision: 'Pending' → 'Accepted' (reviewer approves) → report finalized
reviewer_decision: 'Pending' → 'Rejected' (reviewer rejects) → auditor edits
reviewer_decision: 'Rejected' → 'Pending' (auditor re-sends)
```

### 4.3 Delegation Status Flow (stored in `Delegation.status`)

```
'active' → 'expired' (past end_date or manual end)
'active' → 'cancelled' (super admin revokes)
'active' → auto-deleted (if auto_remove=True and past end_date)
```

### 4.4 Notification Status

```
is_read: false → true (user clicks notification)
```

---

## 5. End-to-End Role Interaction Flow

### Complete HQ Audit Flow:

```
HQ QA Manager creates HQ Audit Plan (POST /audit/plans/)
    │
    ▼
HQ QA Manager assigns Lead + Support Auditors (PATCH /audit/slots/{id}/)
    │  status: "assigned"
    ▼
Lead Auditor proposes dates + agenda (PATCH /audit/slots/{id}/)
    │  status: "aud_accepted"
    ▼
QMS Coordinator (auditee) reviews:
    ├── Accept → status: "confirmed"
    │
    └── Request Change → status: "date_change_requested"
            │
            ▼
        Lead Auditor:
            ├── Accept change → status: "aud_accepted" → back to QMS Coordinator
            │
            └── Propose different → status: "aud_accepted" → back to QMS Coordinator
                    │
                    ▼
            (Loop continues)
                    │
                    ▼
            HQ QA Manager mediates (if needed) → status: "aud_accepted"
    │
    ▼
Lead Auditor conducts audit (ConductingAudit):
    ├── Opening Meeting (status: "opening_meeting")
    ├── Checklist (status: "conducting")
    ├── Closeout Meeting
    └── Finalize & Send to Reviewer (status: "under_review")
            │
            ▼
        HQ QA Manager reviews:
            ├── Approve → status: "auditor_review"
            │
            └── Reject with comments → status: "needs_correction"
                    │
                    ▼
                Lead Auditor edits & resubmits → back to "under_review"
    │
    ▼
Lead Auditor closes audit → status: "auditor_review" → "auditee_reply"
    │
    ▼
Auditee responds to findings → status: "final_review"
    │
    ▼
Lead Auditor reviews auditee response:
    ├── Accept all → status: "closed"
    │
    └── Reject any → back to "auditee_reply"
    │
    ▼
Lead Auditor generates report (ReportGeneration):
    ├── Fills metadata → saves preview
    ├── Sends to HQ QA Manager
    ├── HQ QA Manager:
    │   ├── Accept → report finalized, PDF downloadable
    │   └── Reject → auditor edits & resubmits
    └── Downloads final PDF
    │
    ▼
Auditor sends NCs (TrackingModule) → Auditee responds → Auditor verifies → Reviewer closes
```

### Complete Internal Audit Flow:

```
Internal QA Manager creates Internal Audit Plan (POST /audit/plans/)
    │
    ▼
Internal QA Manager assigns Lead + Support Auditors (PATCH /audit/slots/{id}/)
    │  status: "assigned"
    ▼
Lead Auditor proposes dates + agenda
    │  status: "confirmed" (auto-confirm — NO auditee approval step)
    │
    ▼
Lead Auditor conducts audit (same as HQ flow from here)
    │
    ▼
Internal QA Manager reviews checklist (instead of HQ QA Manager)
    │
    ▼
Internal QA Manager approves report (instead of HQ QA Manager)
    │
    ▼
Internal QA Manager final-closes NCs (instead of HQ QA Manager)
```

---

## 6. Current Database Model

### 6.1 `accounts` App Tables

#### `accounts_userprofile`
| Column | Type | Constraints |
|--------|------|-------------|
| `id` | BigAutoField | PK |
| `user_id` | OneToOneField (`auth_user.id`) | NOT NULL, CASCADE delete |
| `full_name` | VarChar(100) | nullable |
| `phone_number` | VarChar(15) | nullable |
| `profile_picture` | VarChar(100) | nullable (file path) |
| `role` | VarChar(20) | NOT NULL, choices: Super Admin, HQ QA Manager, Internal QA Manager, Auditor, Auditee |
| `unit_name` | VarChar(100) | nullable |

**Purpose:** Extends Django User with app-specific profile data.

#### `accounts_delegation`
| Column | Type | Constraints |
|--------|------|-------------|
| `id` | BigAutoField | PK |
| `delegator_id` | FK (`auth_user.id`) | NOT NULL, CASCADE |
| `delegate_id` | FK (`auth_user.id`) | NOT NULL, CASCADE |
| `start_date` | Date | NOT NULL |
| `end_date` | Date | NOT NULL |
| `auto_remove` | Boolean | default True |
| `status` | VarChar(20) | choices: active, expired, cancelled |
| `created_at`, `updated_at` | DateTime | auto-set |

**Purpose:** Date-range authority delegation between users.

#### `accounts_notification`
| Column | Type | Constraints |
|--------|------|-------------|
| `id` | BigAutoField | PK |
| `user_id` | FK (`auth_user.id`) | NOT NULL, CASCADE |
| `message` | Text | NOT NULL |
| `is_read` | Boolean | default False |
| `created_at` | DateTime | auto-set |

**Purpose:** In-app notifications.

#### `accounts_registrationwhitelist`
| Column | Type | Constraints |
|--------|------|-------------|
| `id` | BigAutoField | PK |
| `email` | EmailField | UNIQUE, indexed |
| `role` | VarChar(50) | NOT NULL |
| `created_at` | DateTime | auto-set |

**Purpose:** Pre-approved emails for self-registration. Seeded with 24 entries.

### 6.2 `context_audit` App Tables

#### `context_audit_businessunit`
| Column | Type | Constraints |
|--------|------|-------------|
| `id` | BigAutoField | PK |
| `name` | VarChar(255) | UNIQUE, indexed |
| `unit_type` | VarChar(20) | choices: project, hq_function |

**Purpose:** All business units (projects/sites + HQ functions/departments). Central master data.

#### `context_audit_usercontextprofile`
| Column | Type | Constraints |
|--------|------|-------------|
| `id` | BigAutoField | PK |
| `user_id` | FK (`auth_user.id`) | CASCADE |
| `unit_id` | FK (`context_audit_businessunit.id`) | nullable, CASCADE |
| `role` | VarChar(30) | choices: hq_qa_manager, auditor, hod, qms_coordinator, project_manager, qms_coordinator_hq |

**Unique:** `(user, unit, role)`

**Purpose:** Maps user → unit → role combinations. Supports multiple contexts per user.

#### `context_audit_department`
| Column | Type | Constraints |
|--------|------|-------------|
| `id` | BigAutoField | PK |
| `name` | VarChar(255) | UNIQUE, indexed |

**Purpose:** Department name lookup.

#### `context_audit_auditplan`
| Column | Type | Constraints |
|--------|------|-------------|
| `id` | BigAutoField | PK |
| `audit_type` | VarChar(20) | choices: internal, hq |
| `created_by_id` | FK (`auth_user.id`) | CASCADE |
| `created_at` | DateTime | auto-set |
| `projects` | JSON | default list (legacy) |
| `departments` | JSON | default list (legacy) |
| `hq_functions` | JSON | default list (legacy) |
| `audit_months` | JSON | NOT NULL, default list |
| M2M `business_units` | → `BusinessUnit` | through table |

**Purpose:** Top-level audit plan document.

#### `context_audit_auditslot` — THE CORE TABLE
| Column | Type | Constraints |
|--------|------|-------------|
| `id` | BigAutoField | PK |
| `unit_name` | VarChar(255) | indexed |
| `business_unit_id` | FK → `BusinessUnit` | nullable, SET_NULL |
| `month` | VarChar(20) | indexed |
| `year` | VarChar(4) | indexed |
| `status` | VarChar(50) | indexed, default: `'not_sent'` |
| `audit_type` | VarChar(20) | indexed, default: `'hq'` |
| `auditor` | JSON | default list |
| `lead_auditor` | VarChar(255) | nullable |
| `support_auditors` | JSON | default list |
| `prop_start`, `prop_end` | Date | nullable |
| `new_prop_start`, `new_prop_end` | Date | nullable |
| `requested_by` | VarChar(50) | nullable |
| `change_reason` | Text | nullable |
| `history` | JSON | default list |
| `agenda` | JSON | default list |
| `departments` | JSON | default list |
| `execution_data` | JSON | default dict (stores checklist, NC tracking data) |
| `is_active` | Boolean | default True |
| `updated_at` | DateTime | auto-set |

**Unique:** `(unit_name, month, year, audit_type)`

**Purpose:** Single audit engagement — tracks full lifecycle. Most active table in the system.

#### `context_audit_auditfinding`
| Column | Type | Constraints |
|--------|------|-------------|
| `id` | BigAutoField | PK |
| `audit_slot_id` | FK → `AuditSlot` | CASCADE, related: `findings_m5` |
| `clause` | VarChar(100) | nullable |
| `description` | Text | nullable |
| `category` | VarChar(100) | nullable |
| `status` | VarChar(50) | default: `'not_sent'` |
| `created_at`, `updated_at` | DateTime | auto-set |

**Purpose:** Individual NC finding. Secondary to the execution_data-based NC tracking.

#### `context_audit_auditreportmeta`
| Column | Type | Constraints |
|--------|------|-------------|
| `id` | BigAutoField | PK |
| `audit_slot_id` | OneToOne → `AuditSlot` | CASCADE, related: `report_meta` |
| `document_number` through `auditor_details` | Various | 16 fields total |
| `is_preview_saved` | Boolean | default False |
| `is_sent_to_reviewer` | Boolean | default False |
| `reviewer_decision` | VarChar(50) | nullable |
| `reviewer_comments` | Text | nullable |
| `created_at` | DateTime | auto-set |

**Purpose:** All report metadata and reviewer workflow.

#### `context_audit_projectassignment`
| Column | Type | Constraints |
|--------|------|-------------|
| `id` | BigAutoField | PK |
| `user_id` | FK (`auth_user.id`) | CASCADE, related: `assignments` |
| `unit_id` | FK → `BusinessUnit` | nullable, SET_NULL |
| `department_id` | FK → `Department` | nullable, SET_NULL |
| `role` | VarChar(30) | choices: internal_qa_manager, project_manager, qms_coordinator, hod, coordinator, hq_hod, hq_coordinator |
| `created_at` | DateTime | auto-set |

**Unique:** `(user, unit, department, role)`

**Purpose:** Maps user → unit → department → role for email chart replacement. Populated via `POST /api/audit/assignments/` (Super Admin only), read via `GET /api/audit/assignments/?email=&unit=&department=&role=`. Frontend uses API cache `_assignments` in `roleMapping.js` as primary source; falls back to hardcoded charts if cache is empty.

---

## 7. API and Backend Flow

### 7.1 Authentication Endpoints

| Endpoint | Method | Permission | Purpose |
|----------|--------|------------|---------|
| `/api/register/` | POST | AllowAny | Self-register (whitelist-gated) |
| `/api/login/` | POST | AllowAny | Email+password login, returns token |
| `/api/profile/` | GET/PUT/PATCH | IsAuthenticated | Get/update own profile |
| `/api/change-password/` | POST | AllowAny | Change password (email or authenticated) |
| `/api/request-reset-email/` | POST | AllowAny | Send password reset email |
| `/api/reset-password-confirm/` | POST | AllowAny | Confirm password reset |

### 7.2 User and Role Endpoints

| Endpoint | Method | Permission | Purpose |
|----------|--------|------------|---------|
| `/api/auditors/` | GET | IsAuthenticated | List `{email, full_name}` for Auditor + Internal QA Manager roles |
| `/api/auditees/` | GET | IsAuthenticated | List `{email, full_name, unit_name}` for Auditee role |
| `/api/notifications/` | GET | IsAuthenticated | List own notifications |
| `/api/notifications/create/` | POST | IsAuthenticated | Create notification for target email |
| `/api/notifications/{id}/read/` | POST | IsAuthenticated | Mark notification as read |
| `/api/delegations/active/` | GET | IsAuthenticated | List active delegations for current user |
| `/api/delegations/{id}/end/` | POST | IsAuthenticated | End a delegation |

### 7.3 Super Admin Endpoints

| Endpoint | Method | Permission | Purpose |
|----------|--------|------------|---------|
| `/api/superadmin/users/` | GET/POST | IsSuperAdmin | CRUD users |
| `/api/superadmin/users/{id}/` | GET/PUT/PATCH/DELETE | IsSuperAdmin | CRUD user detail |
| `/api/superadmin/users/{id}/reset-password/` | POST | IsSuperAdmin | Reset another user's password |
| `/api/superadmin/delegations/` | GET/POST | IsSuperAdmin | CRUD delegations |
| `/api/superadmin/delegations/{id}/` | GET/PUT/PATCH/DELETE | IsSuperAdmin | CRUD delegation detail |

### 7.4 Module Endpoints (context_audit)

| Endpoint | Method | Permission | Purpose |
|----------|--------|------------|---------|
| `/api/audit/units/` | GET | IsAuthenticated | List all business units |
| `/api/audit/units/` | POST/PUT/PATCH/DELETE | IsSuperAdmin | CRUD business units |
| `/api/audit/departments/` | GET | IsAuthenticated | List departments |
| `/api/audit/departments/` | POST/PUT/PATCH/DELETE | IsSuperAdmin | CRUD departments |
| `/api/audit/hq-functions/` | GET | IsAuthenticated | List HQ function units |
| `/api/audit/hq-projects/` | GET | IsAuthenticated | List project units |
| `/api/audit/profiles/my_contexts/` | GET | IsAuthenticated | Get user's context profiles (with elevation logic) |
| `/api/audit/plans/` | GET | IsAuthenticated | List plans (role-filtered backend) |
| `/api/audit/plans/` | POST | IsQAOrInternalManager | Create plan (duplicate-checked) |
| `/api/audit/plans/{id}/` | DELETE/PUT/PATCH | IsQAOrInternalManager | Modify/delete plan (cascading slot cleanup) |
| `/api/audit/plans/{id}/remove_month/` | POST | IsQAOrInternalManager | Remove month from plan (cascading slot cleanup) |
| `/api/audit/slots/` | GET | IsAuthenticated | List slots (No role-filtering — all returned) |
| `/api/audit/slots/` | POST | IsQAOrInternalManager | Create slot |
| `/api/audit/slots/{id}/` | PATCH | IsQAOrInternalManager | Update slot (status, auditor, dates, etc.) |
| `/api/audit/slots/{id}/` | DELETE | IsQAOrInternalManager | Delete slot |
| `/api/audit/slots/{id}/report_meta/` | GET/POST | IsAuthenticated | Get/update report metadata |
| `/api/audit/slots/{id}/export_pdf/` | POST | IsAuthenticated | Generate server-side PDF |
| `/api/audit/slots/{id}/generate_ai_summary/` | POST | IsAuthenticated | Generate AI summary (Azure OpenAI or mock) |
| `/api/audit/assignments/` | GET | IsAuthenticated | List project assignments (filterable by `?email=&unit=&department=&role=`) |
| `/api/audit/assignments/` | POST | IsSuperAdmin | Create project assignment |
| `/api/audit/assignments/{id}/` | PUT/PATCH/DELETE | IsSuperAdmin | Update/delete project assignment |

### 7.5 Key Backend Business Logic

**Duplicate plan prevention (`AuditPlanViewSet.perform_create`):**
- Computes all unit + month combinations for incoming plan
- Compares against all existing plans
- Raises `ValidationError("Duplicate Error: ...")` on ANY overlap in both units AND months

**Cascading slot cleanup (`AuditPlanViewSet.destroy` and `remove_month`):**
- On plan delete: finds all slots matching plan's units + months + audit_type and deletes them
- On month remove: finds slots for that specific month and deletes them
- Uses fuzzy name matching (3 variations of " — " separator: " — ", " - ", "—")

**Context profile elevation (`UserContextProfileViewSet.my_contexts`):**
- QMS Coordinator for project-type units gets `internal_qa_manager` permission appended
- Virtual context created for Internal QA Managers without UserContextProfile but with `unit_name` on UserProfile

**Permission enforcement:**
- Write operations on plans/slots: `IsQAOrInternalManager` (both QA manager types)
- Write operations on master data (units, departments): `IsSuperAdmin`
- Read operations on master data: `IsAuthenticated` (any logged-in user)
- Plan list filtering: backend filters by `audit_type` for QA managers
- Slot list: **No role filtering** — all slots returned; frontend handles visibility

---

## 8. Frontend Flow

### 8.1 Route Map

| Path | Component | Route Guard | Auth Required |
|------|-----------|-------------|---------------|
| `/` | Redirect → `/login` | None | No |
| `/login` | LoginPage | None | No |
| `/register` | RegisterPage | None | No |
| `/forgot-password` | ForgotPasswordPage | None | No |
| `/reset-password-confirm` | ResetPasswordConfirmPage | None | No |
| `/profile` | ProfilePage | None | Yes (token needed) |
| `/dashboard` | Dashboard | None | Yes |
| `/audit-plan` | AuditPlan | `['HQ QA Manager', 'Internal QA Manager', 'Super Admin']` | Yes |
| `/audit-schedule` | AuditSchedule | None | Yes |
| `/auditee-response` | AuditeeResponse | None | Yes |
| `/conducting-audit` | ConductingAudit | `['Auditor', 'HQ QA Manager', 'Internal QA Manager', 'Super Admin']` | Yes |
| `/report-generation` | ReportGeneration | `['Auditor', 'HQ QA Manager', 'Internal QA Manager', 'Auditee', 'Super Admin']` | Yes |
| `/admin/users` | UserManagement | `['Super Admin']` | Yes |
| `/admin/delegations` | DelegationManagement | `['Super Admin']` | Yes |
| `/admin/hq-functions` | HqFunctionManagement | `['Super Admin']` | Yes |
| `/admin/hq-projects` | HqProjectManagement | `['Super Admin']` | Yes |
| `/admin/departments` | DepartmentManagement | `['Super Admin']` | Yes |

**Route guard mechanism:** `RequireRole` component wraps protected pages. It reads `effectiveRole` from `AuditContext`, checks against the allowed roles list. If not matched, renders nothing (or redirect — [inferred]).

### 8.2 Page-by-Page API Call Summary

**AuditPlan:**
- `GET /audit/units/` — populate project/HQ dropdowns
- `GET /audit/departments/` — populate department dropdown
- `GET /audit/plans/` — load existing plans
- `GET /audit/slots/` — load slots for assignment status
- `GET /auditors/` — populate auditor selection
- `POST /audit/plans/` — create plan
- `DELETE /audit/plans/{id}/` — delete plan
- `POST /audit/plans/{id}/remove_month/` — remove month from plan

**AuditSchedule:**
- `GET /audit/slots/?year=` — load all slots for the FY
- `GET /audit/plans/` — load plans for metadata
- `GET /audit/units/` — load units for display names
- `GET /auditors/` — load auditor list for assignment
- `GET /auditees/` — load auditee list for notifications
- `PATCH /audit/slots/{id}/` — update slot (most common: assign, propose dates, accept/reject, confirm)
- `POST /audit/slots/` — create new slot
- `DELETE /audit/slots/{id}/` — delete slot
- `POST /notifications/create/` — send notifications on assignment/status changes

**ConductingAudit:**
- `GET /audit/slots/` — load all slots for audit list
- `GET /audit/slots/{id}/` — load full slot + execution_data
- `PATCH /audit/slots/{id}/` — save execution_data + status changes
- `GET /auditees/` — load auditee list
- `GET /auditors/` — load auditor list
- `POST /notifications/create/` — notify stakeholders on status changes

**ReportGeneration:**
- `GET /audit/slots/` — load closed audits for report list
- `GET /audit/slots/{id}/` — load full slot details
- `GET /audit/slots/{id}/report_meta/` — load report metadata
- `POST /audit/slots/{id}/report_meta/` — save report metadata (autosave, preview, send, review)
- `POST /audit/slots/{id}/generate_ai_summary/` — generate AI executive summary
- `GET /auditors/` — load auditor profiles
- `GET /auditees/` — load auditee profiles

**Dashboard:**
- `GET /notifications/` — load notifications
- `POST /notifications/{id}/read/` — mark notification as read

---

## 9. Context Switcher and RBAC

### 9.1 How Context Switching Works

**Data source:** Backend endpoint `GET /api/audit/profiles/my_contexts/` returns an array of objects:
```json
[
  {
    "unit_id": 1,
    "unit_name": "MAHSR C-6",
    "unit_type": "project",
    "base_role": "qms_coordinator",
    "permissions": ["qms_coordinator", "internal_qa_manager"]
  },
  ...
]
```

**Storage:**
- `availableContexts` — state in `AuditContext` (array of context objects)
- `activeContext` — state in `AuditContext` (selected context object)
- `lastContextId` — persisted in `localStorage` (survives page refresh)
- `effectiveRole` — state in `AuditContext`, also synced to `localStorage.getItem('userRole')`
- `_userContexts` — module-level variable in `roleMapping.js` (populated by `setUserContexts()`)

**Selection flow (`switchContext`):**
1. User selects a context from the `<ContextSwitcher>` dropdown
2. Finds the context object by ID in `availableContexts`
3. Sets `activeContext` to selected object
4. Computes new effective role:
   - `base_role` = context's `base_role` (underscores → spaces)
   - If `permissions` includes `internal_qa_manager` → override to `"Internal QA Manager"`
   - If `permissions` includes `hq_qa_manager` → override to `"HQ QA Manager"`
   - Calls `getRoleByEmail(email, baseRole)` for final refinement
5. Stores in localStorage
6. Does NOT change role if user is currently in delegation mode (`isUsingDelegation === true`)

**Initial load:**
1. Tries to restore `lastContextId` from localStorage
2. Falls back to `lastContextName` from localStorage
3. Falls back to first context from backend (`res.data[0]`)
4. Falls back to hardcoded chart lookup via `getProjectForEmail(email)`

### 9.2 How Permissions Are Enforced

**Route level:** `RequireRole` component checks `effectiveRole` against allowed roles array.

**Dashboard level:** Module visibility filtered by `ownRole` (lowercase effectiveRole).

**Backend level:**
- `IsSuperAdmin` — checks `UserProfile.role == 'Super Admin'`
- `IsQAOrInternalManager` — checks `UserProfile.role in ('HQ QA Manager', 'Internal QA Manager')`
- `IsAuthenticated` — standard DRF auth check
- `AllowAny` — no auth required

**Frontend role normalization (`getUserRole`):**
- "qa manager" in role → returns `"qa_manager"`
- "auditor" in role → returns `"auditor"`
- everything else → returns `"auditee"`

**Backend trust (`getRoleByEmail`):**
- If `currentRole` is `'Super Admin'`, `'HQ QA Manager'`, `'Internal QA Manager'`, `'Auditor'`, or `'Auditee'` → trusts it immediately
- Otherwise falls through to hardcoded charts

### 9.3 How Project Isolation Is Implemented

**Backend isolation:**
- `AuditPlanViewSet.get_queryset()`: Internal QA Manager → `qs.filter(audit_type='internal')`, HQ QA Manager → `qs.filter(audit_type='hq')`
- `AuditSlotViewSet.get_queryset()`: **No isolation** — returns ALL slots regardless of role
- `UserContextProfileViewSet.get_queryset()`: `filter(user=self.request.user)` — users see only their own profiles

**Frontend isolation:**
- `AuditPlan` page: Internal QA Manager auto-locked to `getProjectForEmail()`, only sees that project's plans
- `AuditSchedule` page: `visibleCellData` filters cells by role + email + unit
- `ConductingAudit` page: `fetchAudits()` filters by `activeContext.unit_name` matching slot's `unit_name` or business unit
- `ReportGeneration` page: Filters by `activeContext.unit_name` against slot project
- `TrackingModule`: Inherits ReportGeneration's filtering

**ContextSwitcher component:**
- Renders in Dashboard only (line 207 of Dashboard/index.js)
- NOT rendered on sub-pages (AuditPlan, AuditSchedule, ConductingAudit, ReportGeneration)
- Sub-pages rely on `activeContext` and `effectiveRole` from context hook — user must switch context on Dashboard before navigating

### 9.4 Recent Modifications (from this session)

1. **`AuditSchedule/index.js:142`** — Added `role === 'auditor'` to `computedInitialSchedule` so auditors default to "Internal" schedule view instead of empty "HQ" view. Confirmed in file.

2. **`backend/context_audit/models.py:114-119`** — Added `save()` override on `AuditSlot` that derives `lead_auditor = auditor[0]` and `support_auditors = auditor[1:]` from the `auditor` JSON array. This ensures that when the Super Admin edits only the `auditor` field via Django Admin, `lead_auditor` and `support_auditors` stay in sync automatically. Confirmed in file.

---

## 10. Differences from Original Design

### 10.1 Implementation Deviations

| Area | Original Design (user-described) | Current Implementation |
|------|--------------------------------|----------------------|
| **Auditor assignment in Plan** | Lead + Support Auditor selected during plan creation (Step 4) | Auditor assignment is deferred to separate `AssignAuditor.js` page or schedule cell assignment. Plan creation sends `auditor: []`. |
| **Internal audit scheduling** | Auditee reviews and accepts/rejects proposed dates | Auditor proposes dates → status auto-confirmed. No auditee approval step for internal audits. Confirmed at line 982-984. |
| **Context Switcher presence** | Available on all sub-pages for project switching | ContextSwitcher only rendered in Dashboard. Sub-pages use `activeContext` from hook only. |
| **NC tracking data model** | Uses `AuditFinding` model for structured NC data | Primary NC tracking stores data in `AuditSlot.execution_data` JSONField. `AuditFinding` model exists but appears secondary. |
| **Report reviewer** | Standalone `ReviewerApproval` component | Review/approve/reject is inlined in `ReportPreview.js` and `InternalReportPreview.js`. `ReviewerApproval.js` is dead code (never imported). |

### 10.2 Dead Code / Unused Files

| File | Purpose | Status |
|------|---------|--------|
| `frontend/src/pages/ReportGeneration/ReviewerApproval.js` | Standalone reviewer approval | Never imported anywhere |
| `frontend/src/pages/ReportGeneration/ReportDetailsForm.js` | Report metadata form | Never imported in main flow ([inferred] legacy) |
| `frontend/src/pages/ReportGeneration/ReportSummaryAI.js` | AI summary form | Never imported in main flow ([inferred] legacy) |
| `frontend/src/pages/ReportGeneration/DigitalSignature.js` | Digital signature capture | Never imported anywhere |
| `frontend/src/pages/ReportGeneration/EscalationMatrix.js` | Escalation workflow | Empty file (0 lines) |
| `frontend/src/pages/ReportGeneration/ReportPreparation.js` | Report preparation form | Likely superseded by ReportBuilder/InternalReportBuilder |
| `frontend/src/pages/ReportGeneration/InternalReportPDFDownload.js` | Internal PDF download | Likely superseded by ReportPDFDownload |
| `frontend/src/data/masterData.js` | Hardcoded master data arrays | Deleted in this session (confirmed dead — no imports) |

### 10.3 Hardcoded Charts Still Present

These remain in `roleMapping.js` as fallbacks when backend `_userContexts` is empty:

| Chart | Entries | Purpose |
|-------|---------|---------|
| `INTERNAL_QA_MANAGER_CHART` | 3 projects | Project → Internal QA Manager email |
| `HQ_PROJECT_CHART` | 3 projects | Project → PM + QMS Coordinator emails |
| `HO_USER_CHART` | 1 function (Digital) | HQ function → HOD + Coordinator emails |
| `DEPT_USER_CHART` | 3 projects × 2 depts each | Project/Dept → HOD + Coordinator emails |

These are used by `getProjectForEmail()`, `getAllStakeholdersForAudit()`, and `isProjectCoordinator()` when backend data is unavailable.

### 10.4 Other Deviations

- `AuditPlan` model has NO status field — plans are either "exists" or "deleted", no intermediate state
- `backendUserUnit` is stored in localStorage as a text cache (not dynamically fetched each time)
- Notification polling on Dashboard is manual (fetched on mount only, no WebSocket/polling interval)
- Schedule page auto-polls every 60 seconds (confirmed at line ~156)
- The `effectiveRole` from context may differ from `localStorage.getItem('userRole')` if context switching changed it — components must use `effectiveRole` consistently (some older code may still read localStorage directly)

---

## 11. Notification Architecture

### 11.1 Backend Model

| Field | Type | Notes |
|-------|------|-------|
| `id` | BigAutoField | PK |
| `user` | FK → `auth_user` | CASCADE on delete |
| `message` | Text | Free text |
| `is_read` | Boolean | default `False` |
| `created_at` | DateTime | auto-set |

**File:** `backend/accounts/models.py:41-48`

### 11.2 API Endpoints

| Method | Endpoint | View Class | Purpose |
|--------|----------|------------|---------|
| GET | `/notifications/` | `NotificationListView` | List own notifications (desc by date) |
| POST | `/notifications/create/` | `CreateNotificationView` | Create notification for target email |
| POST | `/notifications/{id}/read/` | `MarkNotificationReadView` | Mark single notification as read |

**Files:**
- `backend/accounts/views.py:199-232` — all 3 view implementations
- `backend/accounts/urls.py:18-20` — URL registrations

### 11.3 Backend Notification Creation Sites (10 total)

**`backend/accounts/views.py`:**
- **Line 216** — Generic create from `POST /notifications/create/` (receives `email` + `message`)
- **Line 279** — `EndDelegationView.post`: `"You have ended your delegation from {name} (role: {role}). Period: {start} to {end}."`

**`backend/accounts/admin_user_views.py`:**
- **Line 133** — Delegate assigned: `"You have been assigned as a delegate by {name} (role: {role}) from {start} to {end}."`
- **Line 146** — Auto-remove expired (auto_remove=True): `"Your delegation from {name} (role: {role}) has ended as of {end_date}."`
- **Line 154** — Expired delegation (auto_remove=False): `"... ended as of {end_date}. Period: {start} to {end}."`
- **Line 172** — Delegation ended via update: `"... has been ended. Period: {start} to {end}."`
- **Line 179** — Delegation revoked via delete: `"... has been revoked. Period: {start} to {end}."`
- **Lines 193, 201** — Duplicate calls in `DelegationDetailView._auto_expire_delegations` (same messages as lines 146, 154)

### 11.4 Frontend Notification Display

| File | Lines | Mechanism |
|------|-------|-----------|
| `frontend/src/pages/Dashboard/index.js` | 100-253 | Bell icon in header; fetches via `GET /notifications/` on mount; marks read on click; navigates to schedule or opens delegation modal |
| `frontend/src/pages/AuditSchedule/index.js` | 104-518, 1786-1848 | Local notification system (`auditNotifications` in state + localStorage); bell icon + dropdown; also sends backend notifications via `POST /notifications/create/` |

**Dashboard notification behavior:**
- Notification badge (red dot) shown when any unread notifications exist
- Click opens dropdown showing all notifications (most recent first)
- Clicking a notification marks it read via `POST /notifications/{id}/read/`
- If message contains "delegate" or "delegation" → opens delegation activation modal
- Otherwise → navigates to `/audit-schedule`

### 11.5 Frontend Notification Send Sites

**`frontend/src/pages/AuditSchedule/index.js` (Line 919-955):**
- After assigning auditor: sends to lead auditor + support auditors
- After assignment: sends to project managers / QMS coordinators / general auditees
- After auditor accepts/proposes dates: sends to QMS Coordinator, PM, auditees

**`frontend/src/pages/ConductingAudit/index.js` (Lines 300-336, 827, 837, 1041):**
- `notifyStakeholders(stage, customMsg)` function iterates `recipients` array, POSTs to `/notifications/create/`
- Called for opening meeting submitted → `"The Auditor has proposed dates..."` (QMS Coordinator)
- Called for opening approved/confirmed → `"The audit ... has been confirmed..."` (HODs/Coordinators)
- Called for closeout submitted → `"Closing Meeting details ... available for review."`

### 11.6 All Unique Notification Message Templates

| # | Template | Sent When | Sent To |
|---|----------|-----------|---------|
| 1 | `"You have been assigned as a delegate by {name} (role: {role}) from {start} to {end}."` | Super Admin creates delegation | Delegate |
| 2 | `"Your delegation from {name} (role: {role}) has ended/rescinded."` (4 variants) | Delegation expires/revoked/ended | Delegate |
| 3 | `"Audit assigned to you as LEAD for {row} ({month})"` | QA Manager assigns auditor | Lead Auditor |
| 4 | `"Audit assigned to you as SUPPORT for {row} ({month})"` | QA Manager assigns auditor | Support Auditor |
| 5 | `"Audit planned for {row}. Auditor assigned: {names}."` | Assignment complete | Project Manager |
| 6 | `"An audit by {names} has been scheduled for your unit {row}."` | Assignment complete (fallback) | General auditee |
| 7 | `"Audit Planned Successfully for {rowName} on {date}. No approval required."` | Auditor proposes (internal) | Auditee |
| 8 | `"Audit Schedule Confirmed: {rowName} for {month}"` | Dates confirmed | QA Manager |
| 9 | `"Proposed dates for {rowName}: {start} to {end}. Please review and approve."` | Auditor proposes (HQ) | QMS Coordinator |
| 10 | `"New audit proposal for {rowName}: {start} - {end}. (View Only)"` | Auditor proposes (HQ) | Project Manager |
| 11 | `"Audit proposal for {rowName} requires your approval: {start} - {end}."` | Auditor proposes (HQ) | QMS Coordinator |
| 12 | `"The Auditor has proposed dates and departments for the audit of '{unit}'. QMS Coordinator, please review..."` | Opening meeting submitted | Stakeholders (QMS Coord) |
| 13 | `"The audit for '{unit}' has been confirmed. Department HODs/Coordinators, please prepare..."` | Opening approved/confirmed | Stakeholders (HODs) |
| 14 | `"Closing Meeting details for audit '{unit}' are now available for review."` | Closeout submitted | Stakeholders |

### 11.7 Notification Flow Diagram

```
[AuditSchedule] assign auditor ──POST /notifications/create/──→ Lead + Support Auditors
                assign complete ──POST /notifications/create/──→ PM, QMS Coordinator, Auditees

[ConductingAudit] opening submitted ──POST /notifications/create/──→ QMS Coordinators (via recipients[])
                  opening approved ──POST /notifications/create/──→ HODs, Coordinators
                  closeout submitted ──POST /notifications/create/──→ All stakeholders

[Super Admin] creates delegation ──Notification.objects.create()──→ Delegate
              ends/revokes delegation ──Notification.objects.create()──→ Delegate

[User Dashboard] GET /notifications/ → displays in bell dropdown
                 POST /notifications/{id}/read/ → marks read
```

**Key limitation:** There is no WebSocket or polling interval for notifications on the Dashboard. Notifications are fetched once on mount. Users must refresh the page to see new notifications.

---

## 12. Bugs Found and Fixed (This Session)

### Bug 1: Super Admin Not Mapped in `_get_context_role`

| Attribute | Value |
|-----------|-------|
| **File** | `backend/accounts/admin_user_serializers.py:65` |
| **Symptom** | Super Admin role (`'Super Admin'`) was not in the `_get_context_role` mapping. Causing context profile creation to fail or use wrong role. |
| **Fix** | Added `'Super Admin': 'super_admin'` to the `_get_context_role` switch/case block. |

### Bug 2: Super Admin Missing from `ROLE_PRIORITY`

| Attribute | Value |
|-----------|-------|
| **File** | `backend/accounts/serializers.py:42` |
| **Symptom** | When `RegistrationWhitelist` lookup finds `'Super Admin'`, the backend's role priority validation rejects it because `'Super Admin'` wasn't in the priority list. |
| **Fix** | Added `'Super Admin'` as the first entry in `ROLE_PRIORITY` list. |

### Bug 3: Super Admin Falls Back to 'Auditor' Role

| Attribute | Value |
|-----------|-------|
| **File** | `backend/accounts/views.py:78` |
| **Symptom** | When `UserProfile` is auto-created during registration, the default fallback role for unknown whitelist entries was `'Auditor'`. For Super Admin whitelist entry, this means Super Admin gets Auditor role. |
| **Fix** | Added check: if whitelist entry's role is `'Super Admin'`, the profile gets `'Super Admin'` role instead of falling through to default. |

### Bug 4: Super Admin Not in Registration Whitelist Seed

| Attribute | Value |
|-----------|-------|
| **File** | `backend/accounts/migrations/0011_seed_registration_whitelist.py:10` |
| **Symptom** | `admin@qmap.com` was not seeded in `RegistrationWhitelist`, so self-registration with Super Admin credentials would fail. |
| **Fix** | Added `{'email': 'admin@qmap.com', 'role': 'Super Admin'}` to the seed data. |

### Bug 5: Email Typo in roleMapping.js

| Attribute | Value |
|-----------|-------|
| **File** | `frontend/src/data/roleMapping.js:55` |
| **Symptom** | Email `mahsrc6planningcoordinator.com` was missing `@gmail.com` suffix, preventing the Planning Coordinator from receiving notifications/schedule access. |
| **Fix** | Changed to `mahsrc6planningcoordinator@gmail.com`. |

### Bug 6: Login Connection Timeout (Wrong API URL)

| Attribute | Value |
|-----------|-------|
| **File** | `frontend/.env` |
| **Symptom** | `REACT_APP_API_URL` pointed to `http://40.80.93.47:5010` (production IP that was timing out). Login would hang and fail with no feedback for local development. |
| **Fix** | Changed to `http://127.0.0.1:8000` (local Django dev server). |

### Bug 7: Update User Fails — Unnecessary Context Profile Sync

| Attribute | Value |
|-----------|-------|
| **File** | `backend/accounts/admin_user_serializers.py:114-139` |
| **Symptom** | Every PATCH to a user (even if `role` and `unit_name` didn't change) would delete and recreate all `UserContextProfile` records. This broke existing context assignments and caused unexpected permission issues. |
| **Fix** | `_sync_context_profile` now compares incoming `role` and `unit_name` against current values. If unchanged, skips the entire sync entirely. |

### Bug 8: Confirm Plan Denied — Missing Role in `IsQAOrInternalManager`

| Attribute | Value |
|-----------|-------|
| **File** | `backend/accounts/permissions.py:33` |
| **Symptom** | Permission class `IsQAOrInternalManager` only checked `['HQ QA Manager', 'Internal QA Manager']`. Super Admin and Auditor roles were denied access to confirm plans even though they could see the UI. |
| **Fix** | Added `'Super Admin'` and `'Auditor'` to the allowed roles list. |

### Bug 9: Lead Auditor Can't Enter Conducting Audit — Case-Insensitive Role Check

| Attribute | Value |
|-----------|-------|
| **Files** | `frontend/src/components/Common/RequireRole.js:13` + `frontend/src/context/AuditContext.js:107` |
| **Symptom** | Two-part bug: (1) `RequireRole.js` used strict `roles.includes()` which fails when context role is `'auditor'` (lowercase) but allowed roles list has `'Auditor'` (capitalized). (2) `switchContext` in `AuditContext.js` didn't map `base_role === 'auditor'` to `'Auditor'`. |
| **Fix** | (1) Changed to case-insensitive comparison: `roles.some(r => r.toLowerCase() === effectiveRole.toLowerCase())`. (2) Added `else if (found.base_role === 'auditor') baseRole = 'Auditor'` mapping. |

### Bug 10: Lead Auditor Skips Hub Page on Fresh Audit

| Attribute | Value |
|-----------|-------|
| **File** | `frontend/src/pages/ConductingAudit/index.js:671` |
| **Symptom** | When entering Conducting Audit for a confirmed slot, `setStep(1)` immediately jumped to the Opening Meeting form, bypassing the Category Hub (step 0.5) that shows 3 section cards. Lead auditors couldn't see the hub. |
| **Fix** | Changed `setStep(1)` to `setStep(0.5)` so the hub page is shown first. |

### Bug 11: Confusing Error Message for Update User

| Attribute | Value |
|-----------|-------|
| **File** | `frontend/src/pages/Admin/UserManagement.js:1424-1425` |
| **Symptom** | When Super Admin updates a user with invalid data, the error toast showed a generic `"Failed to update user"` without indicating which field was invalid. |
| **Fix** | Now renders field-level validation errors from the API response (e.g., "role: This field is required.") alongside the generic message. |

### Bug 12: Notification/Alert Messages Hardcode "HQ QA Manager" for Internal Audits

| Attribute | Value |
|-----------|-------|
| **Files** | `frontend/src/pages/ConductingAudit/index.js:950,972,1239` + `frontend/src/pages/ReportGeneration/ReportPreview.js:88,742` + `frontend/src/pages/ReportGeneration/TrackingModule.js:530,666,799,801,1540` + `frontend/src/pages/ReportGeneration/NCRReportPreview.js:287` |
| **Symptom** | When working on internal audits, alert/notification messages and display text show "HQ QA Manager" or "HQ Reviewer" instead of "Internal QA Manager". The root cause is that `ConductingAudit/index.js:950` used an unreliable heuristic (`unit_name.includes(' — ')`) instead of `audit_type` to determine the role. |
| **Fix** | All 11 locations now use `selectedAudit?.audit_type === 'hq'` (or `isInternalAudit`) to conditionally render the correct QA Manager role. |

---

## 13. End-to-End Testing Guide

### Prerequisites
- Test accounts for each role (see RegistrationWhitelist seed data for emails)
- At least one HQ project and one internal project created in BusinessUnit master data
- At least one department created in Department master data

### Test Scenario A: Complete Internal Audit (Happy Path)

**Precondition:** Logged in as `Internal QA Manager` for project "MAHSR C-6"

| Step | Action | Expected Result |
|------|--------|-----------------|
| A1 | Navigate to `/audit-plan` | See "Plan Internal Audit" title, "Create New Audit Plan" button |
| A2 | Click "Create New Audit Plan" | Wizard Step 1: auto-selected "Internal Audit" (no choice needed) |
| A3 | Select Project "MAHSR C-6", select Department "Planning" | Proceed to Step 3 (month selection) |
| A4 | Select "July 2026" for MAHSR C-6, click "Submit Plan" | Success screen with "Assign Auditor Now" button |
| A5 | Click "Assign Auditor Now" | Navigate to `/audit-schedule` with MAHSR C-6 highlighted |
| A6 | Find the MAHSR C-6 — Planning / July 2026 cell (blue, "planned"), click it | Modal opens in "assign" mode |
| A7 | Select Lead Auditor, click "Assign & Notify" | Cell turns yellow ("assigned"). Auditor receives notification. |
| A8 | Log out. Log in as the **Lead Auditor**. | Dashboard shows Audit Schedule, Conducting Audit, Report Gen, Findings |
| A9 | Navigate to `/audit-schedule` | Default view: Internal Audit Plan Schedule. See yellow cell. |
| A10 | Click the assigned cell | Modal opens in "auditor_response" mode |
| A11 | Set proposed dates (start/end), confirm agenda, click "Confirm & Notify" | Status changes to green ("confirmed" — auto-confirm for internal) |
| A12 | Navigate to `/conducting-audit` | See the confirmed audit in the list |
| A13 | Click the audit → Category Hub | See 3 cards: Opening Meeting, Audit Execution, Closeout Meeting |
| A14 | Click "Opening Meeting", fill form, submit | Opening meeting saved. Step returns to hub with green checkmark. |
| A15 | Click "Audit Execution & Preview" | Checklist view with ISO 9001 clauses |
| A16 | Select a clause, mark finding (e.g., NC - Major), add description, save | Finding saved. |
| A17 | Complete multiple findings across departments | All findings visible in preview |
| A18 | Click "Finalize Checklist & Send to Reviewer" | Status changes to "under_review". Internal QA Manager notified. |
| A19 | Log out. Log in as **Internal QA Manager**. | Navigate to `/conducting-audit` |
| A20 | Find the audit in "Under Review" tab, click it | See reviewer view with all findings |
| A21 | Click "Approve" | Status changes to "auditor_review". Auditor can proceed. |
| A22 | Log out. Log in as **Lead Auditor**. | Navigate to `/conducting-audit` |
| A23 | Find the audit, click "Finalize & Close Audit" | Audit closed. Navigate to `/report-generation` |
| A24 | Select the closed audit | Report builder wizard opens |
| A25 | Fill report metadata (document number, job code, etc.), click "Save Preview" | is_preview_saved = true |
| A26 | Click "Send to Reviewer" | is_sent_to_reviewer = true, reviewer_decision = 'Pending' |
| A27 | Log in as **Internal QA Manager**. Navigate to `/report-generation` | See report in "Under Review" tab |
| A28 | Click preview, click "Accept" | reviewer_decision = 'Accepted', report finalized |
| A29 | Log in as **Lead Auditor**. Navigate to `/report-generation` | See report as "Finalized", download button active |
| A30 | Click "Download PDF" | PDF downloads with correct filename |

### Test Scenario B: Complete HQ Audit (With Rejection Cycles)

**Precondition:** Logged in as `HQ QA Manager`

| Step | Action | Expected Result |
|------|--------|-----------------|
| B1 | Create HQ audit plan for function "Digital", month "August 2026" | Plan created. |
| B2 | Assign Lead Auditor + Support Auditor to the Digital/August cell | Cell turns yellow, "assigned". |
| B3 | Log in as **Lead Auditor**. Propose dates. | Status becomes "aud_accepted" (NOT confirmed — HQ requires auditee). |
| B4 | Log in as **QMS Coordinator** for Digital (or HO_USER). | See the cell in "agenda_shared" (purple). |
| B5 | Click cell, click "Request Date Change" with reason | Status becomes "date_change_requested" (orange). |
| B6 | Log in as **Lead Auditor**. See orange cell. Click it. | Modal shows "auditor_review" mode with requested dates + reason. |
| B7 | Click "Accept Change" or propose different dates | Status returns to "aud_accepted". Loop back to QMS Coordinator. |
| B8 | Log in as **QMS Coordinator**. Accept the dates. | Status becomes "confirmed" (green). |
| B9 | Continue through Conducting Audit flow (same as A12-A23) | Same flow, but reviewer is HQ QA Manager |
| B10 | **In reviewer step:** Click "Reject" with comments | Status becomes "needs_correction". |
| B11 | Log in as **Lead Auditor**. Edit checklist. Resubmit. | Status back to "under_review". |
| B12 | Log in as **HQ QA Manager**. Approve. | Flow continues. |

### Test Scenario C: Rejection in Report Review

| Step | Action | Expected Result |
|------|--------|-----------------|
| C1 | (After audit closed) Lead Auditor sends report to reviewer | reviewer_decision = 'Pending' |
| C2 | Reviewer clicks "Reject", enters comments | reviewer_decision = 'Rejected' |
| C3 | Lead Auditor sees rejection banner in builder workspace | Can edit report |
| C4 | Lead Auditor re-sends | reviewer_decision = 'Pending' again |
| C5 | Reviewer approves | Report finalized, PDF downloadable |

### Test Scenario D: NC Tracking Lifecycle

| Step | Action | Expected Result |
|------|--------|-----------------|
| D1 | Lead Auditor navigates to `/report-generation?mode=response` | See closed audits with findings |
| D2 | Select audit → "Send NCs" | Auditee receives notification |
| D3 | Log in as **Auditee** (HOD/Coordinator). Navigate to Findings Response. | See NC requiring response |
| D4 | Fill root cause, corrective action, upload evidence, sign, submit | Status: "responded_by_auditee" |
| D5 | Log in as **Lead Auditor**. Verify response. | Can accept (with evidence photo) or reject (with refusal comments) |
| D6 | Click "Accept" → forward to reviewer | Status: "sent_to_reviewer" |
| D7 | Log in as **Internal QA Manager** (or HQ QA Manager for HQ). Final review. | Can accept (→ "decision_pending"/Closed) or reject (→ back to auditor) |
| D8 | Click "Accept" | NC closed. |

### Test Scenario E: Auditor Privacy When Re-Assigned

| Step | Action | Expected Result |
|------|--------|-----------------|
| E1 | Internal QA Manager assigns auditor A (mabppm@gmail.com) to slot | A sees the cell. |
| E2 | Internal QA Manager or Super Admin changes auditor to B (digital@example.com) via frontend or Django Admin | After data refresh, A no longer sees the cell. B sees it. |
| E3 | Verify by logging in as A: cell not visible. Logging in as B: cell visible. | Privacy enforced. |

### Test Scenario F: Permission Denials

| Step | Action | Expected Result |
|------|--------|-----------------|
| F1 | Log in as **Auditor**. Navigate to `/audit-plan`. | Route guard blocks — blank/redirect page. |
| F2 | Log in as **Auditee**. Navigate to `/admin/users`. | Route guard blocks. |
| F3 | Log in as **Super Admin**. Dashboard shows only admin cards. | No audit module cards visible. |
| F4 | Log in as **Internal QA Manager** for Project A. Try to see Project B audits. | Context restricts — Project B audits not visible. |
| F5 | Log in as **Auditor**. Try to assign another auditor (click planned cell). | Cell click shows view mode only, no assign option. |

### Test Scenario G: Schedule Negotiation Loop (2 full cycles)

| Step | Action | Expected Result |
|------|--------|-----------------|
| G1 | Auditor proposes dates D1 | status: "aud_accepted" |
| G2 | Auditee requests change to D2 | status: "date_change_requested" |
| G3 | Auditor rejects D2, proposes D3 | status: "aud_accepted" with D3 |
| G4 | Auditee accepts D3 | status: "confirmed" |
| G5 | (Alternate path) Auditee requests D4 | status: "date_change_requested" |
| G6 | QA Manager mediates: accepts D4 | status: "aud_accepted" or "confirmed" |

### Test Scenario H: Soft Delete / Deactivation

| Step | Action | Expected Result |
|------|--------|-----------------|
| H1 | QA Manager deletes an audit slot (via schedule cell delete) | Cell disappears from grid. |
| H2 | Verify via API: slot has `is_active=true` but `status="deleted"` | Confirm: frontend filters out `status === 'deleted'` cells. |
| H3 | Super Admin deactivates user via `/admin/users` | User cannot log in. Tokens invalidated. |

### Test Scenario I: Delegation

| Step | Action | Expected Result |
|------|--------|-----------------|
| I1 | Super Admin creates delegation: User A → User B, 7 days | Notification sent to User B. |
| I2 | Log in as User B. See delegation notification on Dashboard. | Can "Activate" delegation. |
| I3 | Activate delegation. effectiveRole changes to delegator's role. | Can access delegator's modules. |
| I4 | Deactivate delegation. Own role restored. | Original permissions restored. |
| I5 | (Edge case) Delegation expired. Auto-expire triggers. | Delegation status = 'expired'. Cannot activate. |

---

## Appendix: File References

| Component | File Path | Approx Lines |
|-----------|-----------|-------------|
| Login | `frontend/src/pages/Auth/LoginPage.js` | 123 |
| Auth (combined) | `frontend/src/pages/Auth/AuthPages.js` | 694 |
| Profile | `frontend/src/pages/Auth/ProfilePage.js` | 514 |
| Dashboard | `frontend/src/pages/Dashboard/index.js` | 753 |
| AuditPlan | `frontend/src/pages/AuditPlan/index.js` | 1610 |
| AssignAuditor | `frontend/src/pages/AuditPlan/AssignAuditor.js` | 384 |
| AuditSchedule | `frontend/src/pages/AuditSchedule/index.js` | 3221 |
| AuditCalendar | `frontend/src/pages/AuditCalendar/index.js` | 325 |
| ConductingAudit | `frontend/src/pages/ConductingAudit/index.js` | 2696 |
| AuditChecklist | `frontend/src/pages/ConductingAudit/AuditChecklist.js` | 636 |
| ReviewerView | `frontend/src/pages/ConductingAudit/ReviewerView.js` | 457 |
| AuditeeResponse (conduct) | `frontend/src/pages/ConductingAudit/AuditeeResponse.js` | 281 |
| FinalReview | `frontend/src/pages/ConductingAudit/FinalReview.js` | 187 |
| ReportGeneration | `frontend/src/pages/ReportGeneration/index.js` | 611 |
| TrackingModule | `frontend/src/pages/ReportGeneration/TrackingModule.js` | 1816 |
| ReportBuilder | `frontend/src/pages/ReportGeneration/ReportBuilder.js` | ~949 |
| ReportPreview | `frontend/src/pages/ReportGeneration/ReportPreview.js` | ~838 |
| InternalReportBuilder | `frontend/src/pages/ReportGeneration/InternalReportBuilder.js` | ~968 |
| InternalReportPreview | `frontend/src/pages/ReportGeneration/InternalReportPreview.js` | ~766 |
| ReportPDFDownload | `frontend/src/pages/ReportGeneration/ReportPDFDownload.js` | ~145 |
| NCRReportPreview | `frontend/src/pages/ReportGeneration/NCRReportPreview.js` | ~345 |
| ContextSwitcher | `frontend/src/components/Common/ContextSwitcher.js` | 218 |
| RequireRole | `frontend/src/components/Common/RequireRole.js` | (exists) |
| useDynamicMasterData | `frontend/src/hooks/useDynamicMasterData.js` | 70 |
| AuditContext | `frontend/src/context/AuditContext.js` | ~350 |
| roleMapping | `frontend/src/data/roleMapping.js` | ~200 |
| UserManagement | `frontend/src/pages/Admin/UserManagement.js` | 2618 |
| DelegationManagement | `frontend/src/pages/Admin/DelegationManagement.js` | 858 |
| HqFunctionManagement | `frontend/src/pages/Admin/HqFunctionManagement.js` | 440 |
| HqProjectManagement | `frontend/src/pages/Admin/HqProjectManagement.js` | 437 |
| DepartmentManagement | `frontend/src/pages/Admin/DepartmentManagement.js` | 437 |
| App.js (routes) | `frontend/src/App.js` | (routes defined) |
| Backend models | `backend/context_audit/models.py` | 169 |
| Backend views | `backend/context_audit/views.py` | 543 |
| Backend serializers | `backend/context_audit/serializers.py` | 139 |
| Backend admin | `backend/context_audit/admin.py` | 38 |
| Backend URLs (audit) | `backend/context_audit/urls.py` | 20 |
| Accounts models | `backend/accounts/models.py` | (includes RegistrationWhitelist) |
| Accounts views | `backend/accounts/views.py` | 284 |
| Accounts admin views | `backend/accounts/admin_user_views.py` | 204 |
| Permissions | `backend/accounts/permissions.py` | 33 |
| Settings | `backend/qmap_backend/settings.py` | (DB, auth, CORS, Azure config) |
