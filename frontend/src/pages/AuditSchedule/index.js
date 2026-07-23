import React, { useState, useEffect, useCallback } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import API from "../../api/axios";
import Select from 'react-select';
import { useDynamicMasterData } from '../../hooks/useDynamicMasterData';

import { useAudit } from "../../context/AuditContext";
import { isProjectCoordinator, getProjectForEmail, getRoleByEmail, getUserRole } from "../../data/roleMapping";
import DownloadSchedulePreview from "./DownloadSchedulePreview";

const MONTHS_Y1 = ["April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MONTHS_Y2 = ["January", "February", "March"];

const SHORT = {
  April: "Apr", May: "May", June: "Jun", July: "Jul", August: "Aug", September: "Sep",
  October: "Oct", November: "Nov", December: "Dec",
  January: "Jan", February: "Feb", March: "Mar",
};




// ─── Workflow stages ──────────────────────────────────────────────────────────
// null           = planned, no auditor assigned
// "assigned"     = auditor assigned, waiting response
// "aud_accepted" = auditor accepted, waiting auditee
// "aud_rejected" = auditor requested change
// "aud_accepted_auditee_pending" = auditor ok, auditee pending
// "date_change_requested" = auditee requested date change
// "manager_review" = manager reviewing date change
// "confirmed"    = both confirmed

const DEFAULT_AGENDA = [
  { id: 1, text: "Opening Meeting — Introduction and scope clarification" },
  { id: 2, text: "Document Review — QMS records and procedures" },
  { id: 3, text: "Site Walkthrough — Physical inspection of processes" },
  { id: 4, text: "Findings Discussion — Review of observations" },
  { id: 5, text: "Closing Meeting — Summary and next steps" }
];

const key = (row, month, type = "hq") => `${row}||${month}||${type}`;

export default function AuditSchedule() {
  const { hqFunctions: MASTER_HQ, projectDepartments, months } = useDynamicMasterData();
  const navigate = useNavigate();
  const location = useLocation();

  const { effectiveRole } = useAudit();

  // Role driven by login credentials (context-aware)
  const userEmail = localStorage.getItem("userEmail") || "";
  const rawUserRole = getRoleByEmail(userEmail, effectiveRole || localStorage.getItem("userRole") || "");
  const role = getUserRole(rawUserRole);

  const isPMViewOnly = rawUserRole === "Project Manager (HQ Project)";
  const isQMSCoord = rawUserRole === "QMS Coordinator (HQ Project)" || rawUserRole === "Internal QA Manager";
  const isDeptUser = ["Dept HOD", "Dept Coordinator"].includes(rawUserRole);
  const isHQFuncCoord = rawUserRole === "HQ Function Coordinator";
  const isHQFunctionAuditee = rawUserRole.toLowerCase().includes("hq function");

  const isViewOnlyAuditee = isPMViewOnly || isDeptUser || isHQFuncCoord;

  // Optimized HQ Lookup
  const hqNamesSet = React.useMemo(() => {
    return new Set(MASTER_HQ.map(f => (typeof f === 'string' ? f : f.name)));
  }, [MASTER_HQ]);

  // All planned/assigned data
  const [cellData, setCellData] = useState({});

  // Modal state
  const [modal, setModal] = useState(null);
  const [registeredAuditors, setRegisteredAuditors] = useState([]);
  const [registeredAuditees, setRegisteredAuditees] = useState([]);
  const [selAuditors, setSelAuditors] = useState([]);
  const [auditorDepts, setAuditorDepts] = useState([]);
  const [showDateStep, setShowDateStep] = useState(false); // Array if multi-select
  const [modalError, setModalError] = useState("");
  const [dataLoading, setDataLoading] = useState(false);
  const staticDataLoadedRef = React.useRef(false);

  // Date proposal state
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [propStart, setPropStart] = useState("");
  const [propEnd, setPropEnd] = useState("");
  const [changeReason, setChangeReason] = useState("");
  const [revStart, setRevStart] = useState("");
  const [revEnd, setRevEnd] = useState("");
  const [selectedStatuses, setSelectedStatuses] = useState([]);
  const [selectedFY, setSelectedFY] = useState("FY 2026-2027");
  const fyStart = parseInt(selectedFY.split(' ')[1].split('-')[0], 10);
  const fyEnd = fyStart + 1;
  const YEAR_OF = (m) => MONTHS_Y2.includes(m) ? fyEnd.toString() : fyStart.toString();
  const getMinDate = (m) => {
    if (!m) return "";
    const y = YEAR_OF(m);
    const mIndex = months.indexOf(m) + 1;
    const mStr = mIndex < 10 ? `0${mIndex}` : `${mIndex}`;
    return `${y}-${mStr}-01`;
  };
  const [agendaItems, setAgendaItems] = useState(DEFAULT_AGENDA);
  const [newAgendaItem, setNewAgendaItem] = useState("");

  // Notification panel
  const [notifications, setNotifications] = useState(() => {
    const saved = localStorage.getItem("auditNotifications");
    return saved ? JSON.parse(saved) : [];
  });
  useEffect(() => {
    localStorage.setItem("auditNotifications", JSON.stringify(notifications));
  }, [notifications]);
  const [showNotifList, setShowNotifList] = useState(false);

  // Move key definition outside or define it inside once; let's keep it inside for now but wrap it if needed or just move it.
  // Actually, I'll move it outside for stability.


  const addNotif = (msg, targetRole, targetUser = null, data = null) =>
    setNotifications(prev => [
      { id: Date.now(), msg, targetRole, targetUser, data, time: new Date().toLocaleTimeString(), read: false },
      ...prev
    ]);

  // Filtering states
  const [searchTerm, setSearchTerm] = useState("");
  const [leadAuditor, setLeadAuditor] = useState(null);
  const [supportAuditors, setSupportAuditors] = useState([]);
  const userName = localStorage.getItem("userName") || "User";

  const [dynamicHQ, setDynamicHQ] = useState([]);
  const [dynamicHQProjects, setDynamicHQProjects] = useState([]);
  const [dynamicInternalProjects, setDynamicInternalProjects] = useState({});
  const [expandedProjects, setExpandedProjects] = useState([]);
  const rawUserUnit = localStorage.getItem("userUnit") || getProjectForEmail(userEmail) || "";
  const userUnit = rawUserUnit.includes(' — Project Level')
    ? rawUserUnit.split(' — ')[0]
    : rawUserUnit;

  const isHQRole = rawUserRole.includes("(HQ Project)") || rawUserRole.startsWith("Dept ") || rawUserRole.startsWith("HQ Function ");
  const isInternalQAManager = rawUserRole === "Internal QA Manager";

  const computedInitialSchedule = (isInternalQAManager || role === 'auditor' || (role === 'auditee' && userUnit.includes(' — ') && !isHQRole)) ? "internal" : "hq";
  const [scheduleType, setScheduleType] = useState(computedInitialSchedule);

  useEffect(() => {
    setScheduleType(computedInitialSchedule);
  }, [computedInitialSchedule]);

  useEffect(() => {
    if (isHQFunctionAuditee && scheduleType !== 'hq') {
      setScheduleType('hq');
    }
  }, [isHQFunctionAuditee, scheduleType]);

  // ── Persistence & Data Fetching ──────────────────────────────────────────
  const fetchData = useCallback(async (isInitial = false) => {
    try {
      setDataLoading(true);
      const yearsParam = `${fyStart},${fyEnd}`;
      
      const promises = [
        API.get("/audit/slots/", {
          params: { year: yearsParam },
          headers: { Authorization: `Token ${localStorage.getItem("token")}` }
        }),
        API.get("/audit/plans/", { 
          headers: { Authorization: `Token ${localStorage.getItem("token")}` } 
        })
      ];

      // Only fetch static metadata once
      if (isInitial || !staticDataLoadedRef.current) {
        promises.push(API.get("/audit/units/", { headers: { Authorization: `Token ${localStorage.getItem("token")}` } }));
        promises.push(API.get("/auditors/", { headers: { Authorization: `Token ${localStorage.getItem("token")}` } }));
        promises.push(API.get("/auditees/", { headers: { Authorization: `Token ${localStorage.getItem("token")}` } }));
      }

      const results = await Promise.allSettled(promises);
      
      const slotRes = results[0];
      const planRes = results[1];
      const unitRes = (isInitial || !staticDataLoadedRef.current) ? results[2] : { status: 'fulfilled', value: { data: [] } };
      const auditorRes = (isInitial || !staticDataLoadedRef.current) ? results[3] : { status: 'fulfilled', value: { data: [] } };
      const auditeeRes = (isInitial || !staticDataLoadedRef.current) ? results[4] : { status: 'fulfilled', value: { data: [] } };

      const rawSlots = slotRes.status === 'fulfilled' ? slotRes.value.data : [];
      const rawPlans = planRes.status === 'fulfilled' ? planRes.value.data : [];
      
      if (isInitial || !staticDataLoadedRef.current) {
        const rawUnits = unitRes.status === 'fulfilled' ? unitRes.value.data : [];
        const rawAuditors = auditorRes.status === 'fulfilled' ? auditorRes.value.data : [];
        const rawAuditees = auditeeRes.status === 'fulfilled' ? auditeeRes.value.data : [];

        setRegisteredAuditors(rawAuditors);
        setRegisteredAuditees(rawAuditees);
        
        // Cache unit mapping info
        const idMap = {};
        const typeMap = {};
        const units = Array.isArray(rawUnits) ? rawUnits : (rawUnits.results || []);
        units.forEach(u => {
          const sid = String(u.id);
          idMap[sid] = u.name;
          typeMap[sid] = u.unit_type;
        });
        window._unitIdMap = idMap;
        window._unitTypeMap = typeMap;
        staticDataLoadedRef.current = true;
      }

      const idMap = window._unitIdMap || {};
      const typeMap = window._unitTypeMap || {};

      const slots = Array.isArray(rawSlots) ? rawSlots : (rawSlots.results || []);
      const plans = Array.isArray(rawPlans) ? rawPlans : (rawPlans.results || []);

      // 2. Map slots (assignments) to cellData format
      const dbCells = {};
      slots.forEach(s => {
        const k = `${s.unit_name}||${s.month}||${s.audit_type}`;
        const slotYear = s.year ? s.year.toString() : "";
        const targetYear = (MONTHS_Y2.includes(s.month.trim()) ? fyEnd : fyStart).toString();

        if (slotYear === targetYear) {
          dbCells[k] = {
            ...s,
            planned: true,
            propStart: s.prop_start,
            propEnd: s.prop_end,
            newPropStart: s.new_prop_start,
            newPropEnd: s.new_prop_end,
            requestedBy: s.requested_by,
            changeReason: s.change_reason,
          };
        }
      });

      const sessionCells = {};
      const fetchedHQ = [];
      const hqProjsList = [];
      const internalProjs = {};

      // 3 & 4. Consolidated Triage & Plan Processing
      plans.forEach(p => {
        const isHQ = p.audit_type === 'hq';
        const rawUnits = p.business_units || p.hq_functions || p.projects || [];

        const resolvedNames = rawUnits.map(id => {
          const sid = String(id);
          return idMap[sid] || sid;
        });

        if (isHQ) {
          resolvedNames.forEach((u, idx) => {
            const originalId = rawUnits[idx];
            const uStr = u.toString();
            let addedToSection = false;

            (p.audit_months || []).forEach(dateStr => {
              const parts = dateStr.trim().split(' ');
              if (parts.length >= 2) {
                const m = parts[0];
                const y = parts[parts.length - 1];
                const targetYear = (MONTHS_Y2.includes(m.trim()) ? fyEnd : fyStart).toString();

                if (y.toString() === targetYear) {
                  const k = `${u}||${m}||hq`;
                  if (!sessionCells[k]) sessionCells[k] = { planned: true, audit_type: 'hq' };

                  if (!addedToSection) {
                    const sid = String(originalId);
                    const unitType = typeMap[sid];
                    if (hqNamesSet.has(uStr) || unitType === 'hq_function') {
                      if (!fetchedHQ.includes(uStr)) fetchedHQ.push(uStr);
                    } else {
                      if (!hqProjsList.includes(uStr)) hqProjsList.push(uStr);
                    }
                    addedToSection = true;
                  }
                }
              }
            });
          });
        } else {
          resolvedNames.forEach(proj => {
            (p.departments || []).forEach(dept => {
              const unitLabel = `${proj} — ${dept}`;
              (p.audit_months || []).forEach(dateStr => {
                const parts = dateStr.trim().split(' ');
                if (parts.length >= 2) {
                  const m = parts[0];
                  const y = parts[parts.length - 1];
                  const targetYear = (MONTHS_Y2.includes(m.trim()) ? fyEnd : fyStart).toString();
                  if (y.toString() === targetYear) {
                    const k = `${unitLabel}||${m}||internal`;
                    if (!sessionCells[k]) sessionCells[k] = { planned: true, departments: [dept], audit_type: p.audit_type };

                    if (!internalProjs[proj]) internalProjs[proj] = [];
                    if (!internalProjs[proj].includes(dept)) internalProjs[proj].push(dept);
                  }
                }
              });
            });
          });
        }
      });

      slots.forEach(s => {
        const slotYear = s.year?.toString() || "";
        const targetYear = (MONTHS_Y2.includes(s.month.trim()) ? fyEnd : fyStart).toString();

        if (slotYear === targetYear) {
          const unit = s.unit_name;
          const isHQ = s.audit_type === 'hq';
          const isInternal = s.audit_type === 'internal';

          // Improved dash normalization for triage
          const hasDash = (u) => /\s*[\u2014-]\s*/.test(u);

          if (isInternal || (!isHQ && hasDash(unit))) {
            // Route to Internal Projects section
            if (hasDash(unit)) {
              const [p, d] = unit.split(/\s*[\u2014-]\s*/);
              if (p && d) {
                if (!internalProjs[p]) internalProjs[p] = [];
                if (!internalProjs[p].includes(d)) internalProjs[p].push(d);
              }
            } else {
              if (!internalProjs[unit]) internalProjs[unit] = ["General"];
            }
          } else if (isHQ) {
            // Route to HQ Schedule (Functions or Projects)
            if (hasDash(unit)) {
              const [p, d] = unit.split(/\s*[\u2014-]\s*/);
              if (!hqNamesSet.has(p) && !hqProjsList.includes(p)) hqProjsList.push(p);
            } else if (hqNamesSet.has(unit)) {
              if (!fetchedHQ.includes(unit)) fetchedHQ.push(unit);
            } else {
              if (!hqProjsList.includes(unit)) hqProjsList.push(unit);
            }
          }
        }
      });

      // ── NEW: Expand slots to department keys for Internal/HQ Project visibility ──
      const expandedCells = { ...dbCells };
      Object.entries(dbCells).forEach(([k, cell]) => {
        if (cell.departments && cell.departments.length > 0) {
          const parts = k.split('||');
          const parent = parts[0];
          const m = parts[1];
          const aType = parts[2] || 'hq';

          cell.departments.forEach(dept => {
            const dk = `${parent} — ${dept}||${m}||${aType}`;
            if (!expandedCells[dk]) expandedCells[dk] = cell;
          });
        }
      });

      // ── FILTERING BASED ON ROLE (Privacy) ──
      let finalHQ = Array.from(new Set(fetchedHQ));
      let finalHQProjs = Array.from(new Set(hqProjsList));
      let finalInternalProjs = { ...internalProjs };

      if (role === "auditee") {
         const uLow = (userUnit || "").toLowerCase().trim();
         
         if (isHQFunctionAuditee || isHQFuncCoord) {
            // HQ Function HODs only see their own row
            finalHQ = finalHQ.filter(h => h.toLowerCase().trim() === uLow);
            finalHQProjs = []; 
            finalInternalProjs = {}; 
         } else if (isDeptUser) {
            // Project Dept HOD (Internal)
            const parts = userUnit.split(" — ");
            const pLow = parts[0]?.toLowerCase().trim();
            const dLow = parts[1]?.toLowerCase().trim();
            
            finalHQ = [];
            finalHQProjs = finalHQProjs.filter(p => p.toLowerCase().trim() === pLow);
            
            const newInternal = {};
            for (const pName in internalProjs) {
              if (pName.toLowerCase().trim() === pLow) {
                 newInternal[pName] = internalProjs[pName].filter(d => d.toLowerCase().trim() === dLow);
              }
            }
            finalInternalProjs = newInternal;
         } else if (isPMViewOnly || isQMSCoord) {
            // Project Manager / QMS Coord sees the whole project
            const pLow = uLow;
            finalHQ = [];
            finalHQProjs = finalHQProjs.filter(p => p.toLowerCase().trim() === pLow);
            
            const newInternal = {};
            for (const pName in internalProjs) {
              if (pName.toLowerCase().trim() === pLow) {
                 newInternal[pName] = internalProjs[pName];
              }
            }
            finalInternalProjs = newInternal;
         }
      }

      setDynamicHQ(finalHQ);
      setDynamicHQProjects(finalHQProjs);
      setDynamicInternalProjects(finalInternalProjs);
      setCellData({ ...sessionCells, ...expandedCells });
    } catch (err) {
      console.error("Critical Schedule Fetch Error:", err);
    } finally {
      setDataLoading(false);
    }
  }, [fyEnd, fyStart, MASTER_HQ]);

  useEffect(() => {
    // On mount or year change, fetch dynamic data. 
    // Static data is only fetched if not already loaded.
    fetchData(!staticDataLoadedRef.current);
    
    const interval = setInterval(() => fetchData(false), 60000);
    return () => clearInterval(interval);
  }, [selectedFY, fetchData]);

  // Handle navigation highlights
  useEffect(() => {
    if (location.state?.targetCell) {
      const parts = location.state.targetCell.split("||");
      const row = parts[0];
      const month = parts[1];
      const aType = parts[2] || scheduleType;

      const timer = setTimeout(() => {
        if (aType === scheduleType) {
          handleCellClick(row, month);
        }
        navigate(location.pathname, { replace: true, state: {} });
      }, 500);
      return () => clearTimeout(timer);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.state, navigate, location.pathname]);

  const syncSlot = async (unit_name, monthStr, payload) => {
    // 1. Normalize month and extract year
    // Handle both "August" and "August 2026" formats
    const monthParts = monthStr.trim().split(' ');
    const m = monthParts[0];
    const year = YEAR_OF(m); // Use our robust YEAR_OF helper

    // 2. Fetch candidates from backend
    const res = await API.get("/audit/slots/", {
      params: { unit_name, month: m, year, audit_type: payload.audit_type || scheduleType },
      headers: { Authorization: `Token ${localStorage.getItem("token")}` }
    });

    const slotsArray = Array.isArray(res.data) ? res.data : (res.data.results || []);

    // 3. Flexible matching (handle dash variations: ' — ', ' - ', '—')
    const normalize = (s) => (s || "").replace(/\s*[\u2013\u2014\u2212-]\s*/g, ' - ').trim().toLowerCase();
    const targetNorm = normalize(unit_name);

    const existing = slotsArray.find(s => {
      const sNorm = normalize(s.unit_name);
      return (sNorm === targetNorm || s.id === payload.id) &&
        s.month.toLowerCase() === m.toLowerCase() &&
        s.year.toString() === year.toString() &&
        s.audit_type === (payload.audit_type || scheduleType);
    });

    // 4. Update or Create
    if (existing) {
      return await API.patch(`/audit/slots/${existing.id}/`, payload, {
        headers: { Authorization: `Token ${localStorage.getItem("token")}` }
      });
    } else {
      return await API.post("/audit/slots/", {
        unit_name, month: m, year, ...payload
      }, {
        headers: { Authorization: `Token ${localStorage.getItem("token")}` }
      });
    }
  };

  // ── Filtered notifications for current role/user (Memoized) ───────────────
  const filteredNotifs = React.useMemo(() => {
    return notifications.filter(n => {
      if (!n.targetRole) return true;
      if (n.targetRole !== role) return false;
      if (n.targetUser && n.targetUser !== userEmail) return false;

      if (role === 'auditee' && n.data && n.data.includes('||')) {
        const parts = n.data.split('||');
        const unitInNotif = parts[0];
        const aTypeInNotif = parts[2] || 'hq';

        if (aTypeInNotif !== scheduleType) return false;
        if (unitInNotif !== userUnit) return false;
      }
      return true;
    });
  }, [notifications, role, userEmail, userUnit]);

  // ── Notification Click ───────────────────────────────────────────────────
  const handleNotifClick = async (n) => {
    // Mark as read
    setNotifications(prev => prev.map(item => item.id === n.id ? { ...item, read: true } : item));
    setShowNotifList(false);

    // FETCH LATEST DATA before navigating/opening modal to ensure agenda/depts are visible
    await fetchData();

    // Navigate with the cell key if available
    if (n.data) {
      navigate('/audit-schedule', { state: { targetCell: n.data } });
    }
  };


  // ── Status mapping helper ──────────────────────────────────────────────
  // Optimized Status Mapping
  const STATUS_GROUPS = React.useMemo(() => ({
    confirmed: new Set(["confirmed", "auditee_accepted", "opening_meeting", "conducting", "closing_meeting", "report_generated", "under_review", "needs_correction", "auditor_review", "auditee_reply", "final_review", "closed", "waiting_for_auditee", "responded_by_auditee", "sent_to_reviewer", "decision_pending"]),
    agenda_shared: new Set(["aud_accepted", "agenda_shared", "aud_accepted_auditee_pending"])
  }), []);

  const getMappedStatus = useCallback((rawStatus) => {
    const s = rawStatus || "planned";
    if (STATUS_GROUPS.confirmed.has(s)) return "confirmed";
    if (STATUS_GROUPS.agenda_shared.has(s)) return "agenda_shared";
    return s;
  }, [STATUS_GROUPS]);

  // ── Cell status helpers ───────────────────────────────────────────────────
  // ── High Performance Visibility Map (Memoized) ──────────────────────────
  const visibleCellData = React.useMemo(() => {
    const visible = {};
    const hqSet = hqNamesSet;
    const isHQFuncAud = isHQFunctionAuditee;
    const sType = scheduleType;
    const uEmail = userEmail;
    const uRole = rawUserRole;
    const uUnit = userUnit;
    const uRoleLower = (uRole || "").toLowerCase();

    const isWideScope = ["Project Manager (HQ Project)", "QMS Coordinator (HQ Project)"].includes(uRole);
    const isDeptUserRole = ["Dept HOD", "Dept Coordinator"].includes(uRole);

    Object.entries(cellData).forEach(([k, rawCell]) => {
      if (!rawCell || rawCell.is_active === false || rawCell.status === 'deleted') return;

      const [row, month, aType] = k.split('||');

      // 0. Audit Type Isolation: Only show slots matching the active schedule view
      if (aType && aType !== sType) return;

      // 1. Auditor Privacy
      if (role === "auditor") {
        const uEmailLow = (uEmail || "").toLowerCase().trim();
        const audArray = Array.isArray(rawCell.auditor) ? rawCell.auditor : (rawCell.auditor ? [rawCell.auditor] : []);
        const auditorEmails = audArray.map(e => String(e).toLowerCase().trim());
        
        const leadLow = (rawCell.lead_auditor || "").toLowerCase().trim();
        const supportEmails = (rawCell.support_auditors || []).map(e => String(e).toLowerCase().trim());

        const isAssignedToMe = auditorEmails.includes(uEmailLow) || 
                               leadLow === uEmailLow || 
                               supportEmails.includes(uEmailLow);

        if (!isAssignedToMe) return;
      }

      // 2. Auditee Privacy & Unit Matching
      if (role === "auditee") {
        // HQ Function Auditees can see everything in HQ view
        if (isHQFuncAud && sType === 'hq') {
          visible[k] = rawCell;
          return;
        }

        const rowParts = row.split(' — ');
        const parentProj = rowParts[0];
        const isHQProj = !hqSet.has(parentProj);

        if (isHQProj && isDeptUserRole) {
          const isConfirmed = ["confirmed", "opening_meeting", "conducting", "closing_meeting", "under_review", "needs_correction", "auditor_review", "auditee_reply", "final_review", "closed"].includes(rawCell.status);
          if (!isConfirmed) return;
        }

        const isMyUnit = isWideScope
          ? (rawCell.unit_name === uUnit || (rawCell.unit_name && rawCell.unit_name.startsWith(uUnit + " — ")) || (row === uUnit || row.startsWith(uUnit + " — ")))
          : (rawCell.unit_name === uUnit ||
            row === uUnit ||
            row.endsWith(' — ' + uUnit) ||
            (uUnit && uUnit.startsWith(row + ' — ')) ||
            (rawCell.unit_name && rawCell.unit_name.startsWith(uUnit + ' — ')) ||
            (rawCell.unit_name && rawCell.unit_name.endsWith(' — ' + uUnit)));

        if (!isMyUnit || !rawCell.status) return;
      }

      visible[k] = rawCell;
    });

    return visible;
  }, [cellData, role, userEmail, userUnit, rawUserRole, hqNamesSet, isHQFunctionAuditee, scheduleType]);

  const getCell = useCallback((row, month) => {
    const k = `${row}||${month}||${scheduleType}`;
    let rawCell = visibleCellData[k];

    // HQ Project Fallback: For departmental users / Internal Managers / Auditors (Special Case for inheritance)
    if (!rawCell && (["Dept HOD", "Dept Coordinator", "QMS Coordinator (HQ Project)", "Project Manager (HQ Project)", "Auditor", "Internal Auditor"].includes(rawUserRole) || isInternalQAManager) && row.indexOf(' — ') !== -1) {
      const [parentProject, deptName] = row.split(' — ');
      const parentCell = visibleCellData[`${parentProject}||${month}||${scheduleType}`];
      if (parentCell?.departments?.includes(deptName)) {
        rawCell = parentCell;
      }
    }

    // Auditor Inverse Fallback: If I am an auditor and I'm looking at a project row, show data from departments if assigned
    if (!rawCell && (rawUserRole === "Auditor" || rawUserRole === "Internal Auditor") && row.indexOf(' — ') === -1) {
      const depts = projsObj[row] || [];
      for (const d of depts) {
        const dCell = visibleCellData[`${row} — ${d}||${month}||${scheduleType}`];
        if (dCell) {
           rawCell = dCell; 
           break;
        }
      }
    }

    return rawCell;
  }, [visibleCellData, rawUserRole, isInternalQAManager, scheduleType]);

  const isPlanned = useCallback((row, month) => {
    const cell = getCell(row, month);
    if (!cell || !cell.planned || cell.status === 'deleted' || cell.is_active === false) return false;

    const s = getMappedStatus(cell.status);

    if (selectedStatuses.length > 0 && !selectedStatuses.includes(s)) return false;
    return true;
  }, [getCell, getMappedStatus, selectedStatuses]);

  const handleCellClick = useCallback((row, month) => {
    const cell = getCell(row, month);
    if (!cell) return;

    const status = cell.status || null;

    if (role === "qa_manager" || role === "super_admin") {
      const isHQSchedule = scheduleType === "hq";
      const isInternalSchedule = scheduleType === "internal";

      // 1. Authorization Check: HQ can only assign in HQ, Internal only in Internal
      const canAssignThisType = (rawUserRole === "HQ QA Manager" && isHQSchedule) ||
        (rawUserRole === "Internal QA Manager" && isInternalSchedule) ||
        rawUserRole === "QA Manager" ||
        rawUserRole === "Super Admin";

      // HQ QA Manager should only have VIEW access to Internal Audits
      const isHQManagerViewingInternal = rawUserRole === "HQ QA Manager" && isInternalSchedule;

      if (canAssignThisType) {
        const isHQFunction = MASTER_HQ.some(f => f.name === row || f === row);

        // Lock individual department sub-rows for both HQ and Internal programmes.
        // Assignments should be managed at the parent Project row.
        if (row.includes(' — ')) {
          setModal({ row, month, mode: "view" });
          return;
        }

        // Populate common data before opening modal
        // Populate common data before opening modal
        if (cell) {
          setAgendaItems(cell.agenda?.length > 0 ? cell.agenda : DEFAULT_AGENDA);

          // If clicking a specific department row, only set that department as the scope
          if (row.includes(' — ')) {
            setAuditorDepts([row.split(' — ')[1]]);
          } else {
            // Bulk or single-unit row click: use existing department scope
            const cleanDepts = (cell.departments || []).filter(d =>
              d !== row &&
              d !== (row.includes(' — ') ? row.split(' — ')[0] : row)
            );
            setAuditorDepts(cleanDepts);
          }
        }

        if (status === "aud_accepted" || status === "agenda_shared") {
          // If we are a manager but also the auditee (Coord/PM), show response mode instead of view mode
          const isMyProjectAudit = isProjectCoordinator(userEmail, row) || (userUnit === row || row.startsWith(userUnit + ' — '));
          const isAuditeeContext = (role === "auditee") || (role === "qa_manager" && isMyProjectAudit);

          if (isAuditeeContext) {
            const nextMode = status === "agenda_shared" ? "agenda_review" : "auditee_response";
            setModal({ row, month, mode: nextMode });
            setPropStart(""); setPropEnd(""); setChangeReason("");
            return;
          }
        }

        // If assigned/confirmed, always show View mode (Audit Details)
        const needsAssignment = !status || status === null || status === "planned";

        if (needsAssignment) {
          setModal({ row, month, mode: "assign" });

          // Pre-populate for Internal Audits
          if (scheduleType === 'internal') {
            if (cell?.lead_auditor) {
              const lead = registeredAuditors.find(a => a.email === cell.lead_auditor);
              setLeadAuditor(lead ? { value: lead.email, label: lead.full_name } : { value: cell.lead_auditor, label: cell.lead_auditor });
            } else {
              setLeadAuditor(null);
            }

            if (cell?.support_auditors) {
              setSupportAuditors(cell.support_auditors.map(email => ({
                value: email,
                label: registeredAuditors.find(a => a.email === email)?.full_name || email
              })));
            } else {
              setSupportAuditors([]);
            }
          }

          // Fallback/Legacy for HQ Audits
          const currentAuditors = Array.isArray(cell?.auditor) ? cell.auditor : (cell?.auditor ? [cell.auditor] : []);
          setSelAuditors(currentAuditors.map(email => ({
            value: email,
            label: registeredAuditors.find(a => a.email === email)?.full_name || email
          })));
          setModalError("");
          setPropStart(""); setPropEnd("");
        } else {
          setModal({ row, month, mode: "view" });
        }
        return; 
      } else if (isHQManagerViewingInternal) {
        // HQ Manager viewing Internal schedule - FORCE VIEW ONLY
        setModal({ row, month, mode: "view" });
        return;
      }
    } else if (role === "auditor") {
      const isAssignedToMe = cell.auditor && (Array.isArray(cell.auditor)
        ? cell.auditor.includes(userEmail)
        : cell.auditor === userEmail);

      if (!isAssignedToMe && status) {
        setModal({ row, month, mode: "view" });
        return;
      }

      if (status === "assigned" || status === "date_change_requested" || status === "auditee_accepted") {
        const isLead = cell.lead_auditor ? (cell.lead_auditor === userEmail) : true;

        if (!isLead) {
          setModal({ row, month, mode: "view" });
          return;
        }

        if (status === "assigned") {
          setShowDateStep(false);
          const isDept = row.includes(' — ');
          setModal({ 
            row, 
            month, 
            mode: "auditor_response", 
            isProjectLevel: !isDept,
            depts: row.includes(' — ') ? [row.split(' — ')[1]] : (cell.departments || [])
          });
          // Pre-populate if dates already exist
          setPropStart(cell.prop_start || ""); 
          setPropEnd(cell.prop_end || ""); 
          setChangeReason(cell.change_reason || "");
        } else if (status === "date_change_requested" && cell.requestedBy === "auditee") {
          setModal({ row, month, mode: "auditor_review" });
          setPropStart(""); setPropEnd(""); setRevStart(""); setRevEnd("");
        } else if (status === "auditee_accepted") {
          setModal({ row, month, mode: "agenda_creation" });
        }
      } else {
        setModal({ row, month, mode: "view" });
      }
    } else if (role === "auditee") {
      if (status === "aud_accepted" || status === "agenda_shared") {
        const nextMode = status === "agenda_shared" ? "agenda_review" : "auditee_response";
        setModal({ row, month, mode: nextMode });
        setPropStart(""); setPropEnd(""); setChangeReason("");
      } else {
        setModal({ row, month, mode: "view" });
      }
    }
  }, [getCell, isPlanned, role, scheduleType, userEmail, registeredAuditors, setModal, setSelAuditors, setLeadAuditor, setSupportAuditors, setModalError, setPropStart, setPropEnd, setAgendaItems, setAuditorDepts, setChangeReason, setRevStart, setRevEnd]);

  const handleDeleteAudit = async () => {
    if (!window.confirm("Are you sure you want to COMPLETELY delete this audit? This will remove all associated data and reports from every module for every user.")) return;
    const k = key(modal.row, modal.month, scheduleType);
    const cell = cellData[k];
    if (cell && cell.id) {
      try {
        await API.delete(`/audit/slots/${cell.id}/`, {
          headers: { Authorization: `Token ${localStorage.getItem("token")}` }
        });
      } catch (err) {
        console.warn("Soft delete on local state only due to ID mismatch:", err);
      }
    }

    // Remove local state
    // Update DB to mark as hidden/deleted
    // Update DB to mark as cancelled (Permanent removal from calendar)
    // We keep is_active=True so the record returns in the API, allowing us to hide the Blue Dot.
    try {
      await API.patch(`/audit/slots/${cell.id}/`, { status: "deleted", is_active: true }, {
        headers: { Authorization: `Token ${localStorage.getItem("token")}` }
      });
    } catch (e) {
      console.warn("Permanent cancel failed:", e);
    }

    setCellData(prev => ({
      ...prev,
      [k]: { ...prev[k], status: "deleted", planned: false }
    }));
    addNotif(` QA Manager DELETED the audit for ${modal.row} (${modal.month}).`, 'qa_manager', null, k);
    setModal(null);
  };

  const handleAssign = async () => {
    const rawRole = rawUserRole;
    const isQAManger = rawRole === "HQ QA Manager" || rawRole === "Internal QA Manager";

    if (!isQAManger) {
      if (!propStart) { setModalError("Please set proposed start date."); return; }
      if (!propEnd) { setModalError("Please set proposed end date."); return; }
    }

    let auditorEmails = [];
    let auditorNames = "";
    let leadEmail = null;

    if (!leadAuditor) { setModalError("Please select a Lead Auditor."); return; }
    leadEmail = leadAuditor.value;
    const supportEmails = (supportAuditors || []).map(a => a.value);
    auditorEmails = [leadEmail, ...supportEmails];

    const leadLabel = leadAuditor.label || registeredAuditors.find(a => a.email === leadEmail)?.full_name || leadEmail;
    auditorNames = `${leadLabel} (Lead)${supportEmails.length > 0 ? `, ${(supportAuditors || []).map(a => a.label).join(", ")}` : ""}`;

    const payload = {
      auditor: auditorEmails,
      lead_auditor: leadEmail,
      support_auditors: supportEmails, // Persist for both Internal and HQ now
      audit_type: scheduleType,
      status: "assigned",
      prop_start: isQAManger ? null : propStart,
      prop_end: isQAManger ? null : propEnd,
      history: [{
        action: `Assigned to ${auditorNames}`,
        by: rawRole,
        date: new Date().toLocaleDateString(),
        start: isQAManger ? null : propStart,
        end: isQAManger ? null : propEnd
      }],
    };

    try {
      let targets = [];
      const newCellDataPatch = {};

      if (modal.isProjectLevel && modal.depts) {
        // Unified approach: Create/Update ONE slot for the project parent
        // instead of multiple individual department slots.
        const projectSlotName = modal.row; // e.g. "NABP"
        const allDeptNames = modal.depts.map(d => d.includes(' — ') ? d.split(' — ')[1] : d);

        const existingProjCell = getCell(projectSlotName, modal.month);
        const projPayload = {
          ...payload,
          unit_name: projectSlotName,
          audit_type: scheduleType,
          departments: Array.from(new Set([
            ...(existingProjCell?.departments || []),
            ...allDeptNames
          ]))
        };

        await syncSlot(projectSlotName, modal.month, projPayload);

        // Update local state for all involved depts to point to this project slot
        const pk = key(projectSlotName, modal.month, scheduleType);
        newCellDataPatch[pk] = { ...(existingProjCell || {}), ...projPayload, propStart: payload.prop_start, propEnd: payload.prop_end };

        for (const dept of modal.depts) {
          const dk = key(dept, modal.month, scheduleType);
          newCellDataPatch[dk] = newCellDataPatch[pk];
        }
      } else {
        targets = [modal.row];
        const existingCell = getCell(modal.row, modal.month);
        const deptPayload = {
          ...payload,
          audit_type: scheduleType,
          departments: existingCell?.departments || [modal.row.includes(' — ') ? modal.row.split(' — ')[1] : modal.row]
        };

        await syncSlot(modal.row, modal.month, deptPayload);
        const k = key(modal.row, modal.month, scheduleType);
        newCellDataPatch[k] = { ...(existingCell || {}), ...deptPayload, propStart: payload.prop_start, propEnd: payload.prop_end };
      }

      setCellData(prev => ({ ...prev, ...newCellDataPatch }));

      // Notifications
      const kData = key(targets[0], modal.month, scheduleType);
      for (const email of auditorEmails) {
        const isLead = email === leadEmail;
        const msg = isLead
          ? `Audit assigned to you as LEAD for ${modal.row} (${modal.month})`
          : `Audit assigned to you as SUPPORT for ${modal.row} (${modal.month})`;

        addNotif(msg, 'auditor', email, kData);
        try {
          await API.post('/notifications/create/', {
            email: email,
            message: msg
          }, { headers: { Authorization: `Token ${localStorage.getItem("token")}` } });
        } catch (notifErr) {
          console.warn(`Could not send backend notification to ${email}:`, notifErr);
          // Non-blocking, continue with other auditors
        }
      }

      addNotif(` You assigned ${auditorNames} to ${modal.row}`, 'qa_manager', null, kData);

      // Notify Project Head and QMS Coordinator (using API assignments)
      const projectName = modal.row.includes(' — ') ? modal.row.split(' — ')[0] : modal.row;
      const projEmails = null;

      if (projEmails) {
        if (projEmails.PROJECT_MANAGER) {
          addNotif(` Audit planned for ${modal.row}. Auditor assigned: ${auditorNames}.`, 'auditee', projEmails.PROJECT_MANAGER, kData);
        }
        if (projEmails.QMS_COORDINATOR) {
          addNotif(` Audit planned for ${modal.row}. Auditor assigned: ${auditorNames}.`, 'auditee', projEmails.QMS_COORDINATOR, kData);
        }
      } else {
        // Fallback for general units
        addNotif(` An audit by ${auditorNames} has been scheduled for your unit ${modal.row}.`, 'auditee', null, kData);
      }

      setModal({ ...modal, mode: "assign_success", assignedAuditor: auditorNames });
    } catch (err) {
      console.error("Assign error details:", err.response?.data || err.message);
      const errorMsg = err.response?.data?.message || err.response?.data?.error || "Failed to assign auditor. Please check your connection.";
      setModalError(errorMsg);
    }
  };
  // ── Auditor confirms dates ───────────────────────────────────────────────
  const handleAuditorAccept = async () => {
    if (!propStart || !propEnd) { setModalError("Please select both start and end dates."); return; }

    try {
      // Find all related rows if this is a project-level audit
      let targets = [modal.row];
      if (modal.isProjectLevel && modal.depts) {
         targets = Array.from(new Set([modal.row, ...modal.depts]));
      }
      const newCellDataPatch = {};

      for (const rowName of targets) {
        const k = key(rowName, modal.month, scheduleType);
        const existing = cellData[k] || {};

        // Robust check: Internal if unit name has " — " OR global scheduleType is internal
        const isInternalAudit = rowName.includes(' — ') || scheduleType === 'internal';

        const deptPayload = {
          status: isInternalAudit ? "confirmed" : "aud_accepted",
          prop_start: propStart,
          prop_end: propEnd,
          agenda: agendaItems,
          audit_type: scheduleType,
          departments: auditorDepts.length > 0 ? auditorDepts : (existing.departments || [rowName.includes(' — ') ? rowName.split(' — ')[1] : rowName]),
          // PERSIST AUDITORS to ensure visibility after confirmation/breakaway
          auditor: existing.auditor || [],
          lead_auditor: existing.lead_auditor || null,
          support_auditors: existing.support_auditors || [],
          history: [...(existing.history || []), {
            action: isInternalAudit
              ? `Audit Planned Successfully (Dates: ${propStart} to ${propEnd})`
              : `Auditor proposed schedule (${propStart} to ${propEnd}) - Awaiting Auditee approval`,
            by: userName,
            date: new Date().toLocaleDateString()
          }],
        };

        await syncSlot(rowName, modal.month, deptPayload);
        newCellDataPatch[k] = { ...existing, ...deptPayload, propStart: propStart, propEnd: propEnd };

        const kData = key(rowName, modal.month, scheduleType);

        if (isInternalAudit) {
          // Internal Flow: Confirmed immediately
          addNotif(`Audit Planned Successfully for ${rowName} on ${propStart}. No approval required.`, 'auditee', null, kData);
          addNotif(`Audit Schedule Confirmed: ${rowName} for ${modal.month}`, 'qa_manager', null, kData);
        } else {
          // HQ Flow: Notify Auditees (HODs/PMs/Coord)
          const deptName = rowName.includes(' — ') ? rowName.split(' — ')[1] : rowName;
          const matchingAuditees = registeredAuditees.filter(a => a.unit_name === deptName || a.unit_name === rowName);
          for (const aud of matchingAuditees) {
            addNotif(`Proposed dates for ${rowName}: ${propStart} to ${propEnd}. Please review and approve.`, 'auditee', aud.email, kData);
          }

          // Specifically notify PM and QMS Coordinator for HQ Projects (using API assignments)
          const pEmails = null;
          if (pEmails) {
            if (pEmails.PROJECT_MANAGER) {
              addNotif(`New audit proposal for ${rowName}: ${propStart} - ${propEnd}. (View Only)`, 'auditee', pEmails.PROJECT_MANAGER, kData);
            }
            if (pEmails.QMS_COORDINATOR) {
              addNotif(`Audit proposal for ${rowName} requires your approval: ${propStart} - ${propEnd}.`, 'auditee', pEmails.QMS_COORDINATOR, kData);
            }
          }
        }
      }

      setCellData(prev => ({ ...prev, ...newCellDataPatch }));
      
      // Show professional success modal
      setModal({ ...modal, mode: "auditor_response_success" });
      fetchData(false); // Refresh in background
    } catch (err) {
      console.error("Auditor accept error:", err);
      setModalError("Failed to update status. Please try again.");
    }
  };

  // ── Auditee accepts ───────────────────────────────────────────────────────
  const handleAuditeeAccept = async () => {
    if (isViewOnlyAuditee) return alert("You have view-only access. Only the QMS Coordinator can confirm the schedule.");

    const k = key(modal.row, modal.month, scheduleType);
    const cell = cellData[k];
    const payload = {
      status: "confirmed",
      audit_type: scheduleType,
      history: [...(cell.history || []), { action: "Auditee Fully Confirmed Dates & Agenda", by: "Auditee", date: new Date().toLocaleDateString() }],
    };
    setCellData(prev => ({ ...prev, [k]: { ...prev[k], ...payload } }));
    try {
      const slotId = cell.id;
      if (!slotId) throw new Error("Slot data not found. Please refresh and try again.");
      await API.patch(`/audit/slots/${slotId}/auditee_confirm/`, payload, {
        headers: { Authorization: `Token ${localStorage.getItem("token")}` }
      });
    } catch (err) {
      console.error("Auditee accept sync failed:", err);
      const msg = err.response?.data?.detail || err.response?.data?.message || err.response?.data?.error || err.message || "Failed to save confirmation. Please try again.";
      setModalError(msg);
      return;
    }
    addNotif(` Auditee fully confirmed the audit for ${modal.row}.`, 'qa_manager', null, k);
    addNotif(` Audit confirmed for ${modal.row}. You can now start the audit execution on the scheduled date.`, 'auditor', cell.auditor, k);

    // Notify individual Department HODs and Coordinators now that it is confirmed
    const kData = key(modal.row, modal.month, scheduleType);
    if (cell.departments && cell.departments.length > 0) {
      cell.departments.forEach(dept => {
        const projectName = modal.row.includes(' — ') ? modal.row.split(' — ')[0] : modal.row;
        const deptEmails = null;
        if (deptEmails) {
          if (deptEmails.HOD) {
            addNotif(` Audit Confirmed: ${modal.row} - ${dept} audit is confirmed for ${cell.propStart} to ${cell.propEnd}.`, 'auditee', deptEmails.HOD, kData);
          }
          if (deptEmails.COORDINATOR) {
            addNotif(` Audit Confirmed: ${modal.row} - ${dept} audit is confirmed for ${cell.propStart} to ${cell.propEnd}.`, 'auditee', deptEmails.COORDINATOR, kData);
          }
        }
      });
    }
    fetchData(false);
    setModal(null);
  };

  const handleAuditeeRequestChange = () => {
    if (isViewOnlyAuditee) return alert("You have view-only access. Only the QMS Coordinator can request changes.");
    if (!propStart || !propEnd) { setModalError("Please select your proposed dates."); return; }
    const k = key(modal.row, modal.month, scheduleType);
    const payload = {
      status: "date_change_requested",
      requested_by: "auditee",
      audit_type: scheduleType,
      new_prop_start: propStart,
      new_prop_end: propEnd,
      change_reason: changeReason,
      history: [...(cellData[k].history || []), { action: "Auditee Requested Date Change", by: "Auditee", date: new Date().toLocaleDateString(), start: propStart, end: propEnd, reason: changeReason }],
    };
    setCellData(prev => ({
      ...prev,
      [k]: { ...prev[k], ...payload, newPropStart: propStart, newPropEnd: propEnd, requestedBy: "auditee", changeReason: changeReason }
    }));
    syncSlot(modal.row, modal.month, payload);
    // Notify only the auditor(s) as per user request
    addNotif(` Date change requested by Auditee for ${modal.row}. Please review.`, 'auditor', cellData[k].auditor, k);
    setModal(null);
  };

  const handleManagerAcceptChange = () => {
    const k = key(modal.row, modal.month, scheduleType);
    const cell = cellData[k];
    const payload = {
      status: cell.requestedBy === "auditee" ? "aud_accepted" : "assigned",
      audit_type: scheduleType,
      prop_start: cell.newPropStart,
      prop_end: cell.newPropEnd,
      history: [...(cell.history || []), { action: "QA Manager Accepted Date Change", by: "QA Manager", date: new Date().toLocaleDateString(), start: cell.newPropStart, end: cell.newPropEnd }],
    };
    setCellData(prev => ({
      ...prev,
      [k]: { ...prev[k], ...payload, propStart: cell.newPropStart, propEnd: cell.newPropEnd }
    }));
    syncSlot(modal.row, modal.month, payload);
    addNotif(` QA Manager accepted new dates for ${modal.row}`, 'auditor', cell.auditor, k);
    addNotif(` QA Manager accepted new dates for ${modal.row}`, 'auditee', null, k);
    setModal(null);
  };

  const handleManagerRejectChange = () => {
    if (!revStart || !revEnd) { setModalError("Please set revised dates to send back."); return; }
    const k = key(modal.row, modal.month, scheduleType);
    const cell = cellData[k];
    const payload = {
      status: cell.requestedBy === "auditee" ? "aud_accepted" : "assigned",
      audit_type: scheduleType,
      prop_start: revStart,
      prop_end: revEnd,
      history: [...(cell.history || []), { action: "QA Manager Set Revised Dates", by: "QA Manager", date: new Date().toLocaleDateString(), start: revStart, end: revEnd }],
    };
    setCellData(prev => ({
      ...prev,
      [k]: { ...prev[k], ...payload, propStart: revStart, propEnd: revEnd }
    }));
    syncSlot(modal.row, modal.month, payload);
    addNotif(` QA Manager revised the dates for ${modal.row}. Please review.`, 'auditor', cell.auditor, k);
    addNotif(` QA Manager revised the dates for ${modal.row}. Please review.`, 'auditee', null, k);
    setModal(null);
  };

  const handleAuditorAcceptChange = () => {
    const k = key(modal.row, modal.month, scheduleType);
    const cell = cellData[k];
    const payload = {
      status: "aud_accepted",
      audit_type: scheduleType,
      prop_start: cell.newPropStart,
      prop_end: cell.newPropEnd,
      history: [...(cell.history || []), { action: "Auditor Accepted Auditee Change", by: userName, date: new Date().toLocaleDateString(), start: cell.newPropStart, end: cell.newPropEnd }],
    };
    setCellData(prev => ({
      ...prev,
      [k]: { ...prev[k], ...payload, propStart: cell.newPropStart, propEnd: cell.newPropEnd }
    }));
    syncSlot(modal.row, modal.month, payload);
    addNotif(` Lead Auditor approved your requested dates for ${modal.row}.`, 'auditee', null, k);
    addNotif(` Lead Auditor accepted auditee requested dates for ${modal.row}.`, 'qa_manager', null, k);
    setModal(null);
  };

  const handleAuditorRejectChange = () => {
    if (!revStart || !revEnd) { setModalError("Please set revised dates to send back."); return; }
    const k = key(modal.row, modal.month, scheduleType);
    const cell = cellData[k];
    const payload = {
      status: "aud_accepted",
      audit_type: scheduleType,
      prop_start: revStart,
      prop_end: revEnd,
      history: [...(cell.history || []), { action: "Auditor Set Revised Dates", by: userName, date: new Date().toLocaleDateString(), start: revStart, end: revEnd }],
    };
    setCellData(prev => ({
      ...prev,
      [k]: { ...prev[k], ...payload, propStart: revStart, propEnd: revEnd }
    }));
    syncSlot(modal.row, modal.month, payload);
    addNotif(` Lead Auditor revised the dates for ${modal.row}. Please review.`, 'auditee', null, k);
    addNotif(` Lead Auditor revised the dates for ${modal.row}.`, 'qa_manager', null, k);
    setModal(null);
  };

  // ── Agenda creation ───────────────────────────────────────────────────────
  const handleAddAgendaItem = () => {
    if (!newAgendaItem.trim()) return;
    setAgendaItems(prev => [...prev, { id: Date.now(), text: newAgendaItem }]);
    setNewAgendaItem("");
  };

  const handleRemoveAgendaItem = (id) => {
    setAgendaItems(prev => prev.filter(i => i.id !== id));
  };

  const handleDragStart = (e, id) => {
    e.dataTransfer.setData("agendaId", id);
    e.target.style.opacity = "0.4";
  };

  const handleDragOver = (e) => e.preventDefault();

  const handleDrop = (e, targetId) => {
    e.preventDefault();
    const draggedId = Number(e.dataTransfer.getData("agendaId"));
    if (draggedId === targetId) return;
    const items = [...agendaItems];
    const draggedIdx = items.findIndex(i => i.id === draggedId);
    const targetIdx = items.findIndex(i => i.id === targetId);
    if (draggedIdx === -1 || targetIdx === -1) return;
    const [moved] = items.splice(draggedIdx, 1);
    items.splice(targetIdx, 0, moved);
    setAgendaItems(items);
  };

  const handleDragEnd = (e) => {
    e.target.style.opacity = "1";
  };

  const handleConfirmAgenda = () => {
    const k = key(modal.row, modal.month, scheduleType);
    const cell = cellData[k];
    const payload = {
      status: "agenda_shared",
      audit_type: scheduleType,
      agenda: agendaItems, departments: auditorDepts,
      history: [...(cell.history || []), { action: "Auditor Finalized Agenda", by: cell.auditor, date: new Date().toLocaleDateString() }],
    };
    setCellData(prev => ({ ...prev, [k]: { ...prev[k], ...payload } }));
    syncSlot(modal.row, modal.month, payload);

    addNotif(` Auditor finalized the Agenda for ${modal.row}.`, 'qa_manager', null, k);
    addNotif(` Audit Agenda created for ${modal.row}. Please review and approve.`, 'auditee', null, k);
    setModal(null);
  };

  const handleAcceptAgenda = () => {
    const k = key(modal.row, modal.month, scheduleType);
    const cell = cellData[k];
    const byName = role === 'auditor' ? userName : 'Auditee';
    const payload = {
      status: "confirmed", // Final status
      audit_type: scheduleType,
      history: [...(cell.history || []), { action: `${byName} Accepted Agenda`, by: byName, date: new Date().toLocaleDateString() }],
    };
    setCellData(prev => ({ ...prev, [k]: { ...prev[k], ...payload } }));
    syncSlot(modal.row, modal.month, payload);
    addNotif(` ${byName} accepted the agenda for ${modal.row}!`, 'qa_manager', null, k);

    // Notify the other party
    const targetCounterRole = role === 'auditor' ? 'auditee' : 'auditor';
    const targetCounterUser = role === 'auditor' ? null : cell.auditor;
    addNotif(` ${byName} accepted the final agenda for ${modal.row}!`, targetCounterRole, targetCounterUser, k);

    // ── NEW: Notify Specific Dept HODs / Coordinators for HQ Projects ──
    if (cell.departments && cell.departments.length > 0) {
      cell.departments.forEach(dept => {
        const projectName = modal.row.includes(' — ') ? modal.row.split(' — ')[0] : modal.row;
        const dSet = null;
        if (dSet) {
          if (dSet.HOD) addNotif(` Finalized Audit Agenda for ${modal.row} — ${dept} on ${cell.propStart || modal.month}`, 'auditee', dSet.HOD, k);
          if (dSet.COORDINATOR) addNotif(` Finalized Audit Agenda for ${modal.row} — ${dept} on ${cell.propStart || modal.month}`, 'auditee', dSet.COORDINATOR, k);
        }
      });
    }

    setModal(null);
  };

  // ── Cell color by status ──────────────────────────────────────────────────
  const getCellStyle = useCallback((row, month) => {
    const cell = getCell(row, month);
    if (!cell) return { background: "#fff", color: "#d0d8e8", cursor: "default" };

    const mapped = getMappedStatus(cell.status);
    const baseStyle = { cursor: "pointer", fontWeight: 700 };

    switch (mapped) {
      case "confirmed": return { ...baseStyle, background: "#e8f5e9", color: "#2e7d32" };
      case "date_change_requested": return { ...baseStyle, background: "#fff3e0", color: "#e65100" };
      case "agenda_shared": return { ...baseStyle, background: "#f3e8ff", color: "#7e22ce" };
      case "assigned": return { ...baseStyle, background: "#fff8e1", color: "#f57f17" };
      default: return { ...baseStyle, background: "#e3f2fd", color: "#1565c0" };
    }
  }, [getCell, getMappedStatus]);

  // ── Derived Data Calculation (Optimized with useMemo) ───────────────────
  const { activeHQ, hqProjectsFlat, projsObj, activeInternalProjects, internalProjectRows, allRows } = React.useMemo(() => {
    const activeHQArr = scheduleType === 'hq' ? Array.from(new Set(dynamicHQ)) : [];
    const hqProjsArr = scheduleType === 'hq' ? Array.from(new Set(dynamicHQProjects)) : [];
    const projs = scheduleType === 'internal' ? dynamicInternalProjects : {};
    const activeIntProjs = Array.from(new Set(Object.keys(projs)));

    const intRows = activeIntProjs.reduce((acc, proj) => {
      const depts = projs[proj] || [];
      depts.forEach(d => acc.push(`${proj} — ${d}`));
      return acc;
    }, []);

    const combinedAll = scheduleType === 'hq' ? Array.from(new Set([...activeHQArr, ...hqProjsArr])) : intRows;

    return {
      activeHQ: activeHQArr,
      hqProjectsFlat: hqProjsArr,
      projsObj: projs,
      activeInternalProjects: activeIntProjs,
      internalProjectRows: intRows,
      allRows: combinedAll
    };
  }, [scheduleType, dynamicHQ, dynamicHQProjects, dynamicInternalProjects]);

  // ── Filtered Rows Calculation (Memoized) ────────────────────────────────
  const filteredRows = React.useMemo(() => {
    return allRows.filter(row => {
      if (searchTerm && !row.toLowerCase().includes(searchTerm.toLowerCase())) return false;

      if (selectedStatuses.length > 0) {
        const rowHasFilteredStatus = MONTHS_Y1.concat(MONTHS_Y2).some(m => {
          const cell = getCell(row, m);
          if (!cell) return false;
          const s = getMappedStatus(cell.status);
          return selectedStatuses.includes(s);
        });
        if (!rowHasFilteredStatus) return false;
      }

      if (role === "auditor") {
        const uEmailLow = (userEmail || "").toLowerCase().trim();
        const isProjectRow = !row.includes(' — ');
        
        return MONTHS_Y1.concat(MONTHS_Y2).some(m => {
          // 1. Check the row itself
          const cell = getCell(row, m);
          const audArray = (c) => Array.isArray(c?.auditor) ? c.auditor : (c?.auditor ? [c.auditor] : []);
          const matches = (c) => {
             if (!c) return false;
             const emails = audArray(c).map(e => String(e).toLowerCase().trim());
             const lead = (c.lead_auditor || "").toLowerCase().trim();
             return emails.includes(uEmailLow) || lead === uEmailLow;
          };

          if (matches(cell)) return true;

          // 2. If project row, check all departments
          if (isProjectRow) {
             const depts = projsObj[row] || [];
             return depts.some(d => matches(getCell(`${row} — ${d}`, m)));
          }
          return false;
        });
      }

      if (role === "auditee") {
        const rawRole = rawUserRole;
        const isWideScope = (rawRole === "Project Manager (HQ Project)" || rawRole === "QMS Coordinator (HQ Project)");

        // Check if this row matches my Unit (for HO Functions / Internal Projects)
        let isMyUnit = isWideScope
          ? (row === userUnit || (row && row.startsWith(userUnit + " — ")))
          : (row === userUnit || row.endsWith(' — ' + userUnit) || (userUnit && userUnit.startsWith(row + ' — ')));

        // HQ Function Auditees (HODs/Coordinators) should only see their assigned row
        if (isHQFunctionAuditee || isHQFuncCoord) {
          return row.toLowerCase().trim() === userUnit.toLowerCase().trim();
        }

        // Special check for Dept HOD/Coordinator: 
        // If my unit is e.g. "HSR C6 — Planning", I should see the "HSR C6" row if "Planning" is in scope.
        if (!isMyUnit && userUnit && userUnit.includes(" — ")) {
          const [parentProj, myDept] = userUnit.split(" — ");
          if (row === parentProj) {
            // Return true if any month has this department in scope
            return MONTHS_Y1.concat(MONTHS_Y2).some(m => {
              const cell = getCell(row, m);
              return cell && cell.departments && cell.departments.includes(myDept);
            });
          }
        }

        if (!isMyUnit) return false;

        return MONTHS_Y1.concat(MONTHS_Y2).some(m => {
          const cell = getCell(row, m);
          return cell && cell.status; // Show as soon as assigned
        });
      }

      if (isInternalQAManager) {
        const myProject = getProjectForEmail(userEmail);
        if (!myProject) return false;
        // Show the project row or any department row belonging to that project
        return row === myProject || row.startsWith(myProject + " — ");
      }

      return true;
    });
  }, [allRows, searchTerm, selectedStatuses, role, userUnit, userEmail, getCell, scheduleType, isInternalQAManager]);

  // ── Real-time Counts & Totals (Memoized) ─────────────────────────────────
  const totals = React.useMemo(() => {
    const counts = { m25: {}, m26: {} };
    let t25 = 0, t26 = 0;

    filteredRows.forEach(row => {
      MONTHS_Y1.forEach(m => {
        if (isPlanned(row, m)) {
          counts.m25[m] = (counts.m25[m] || 0) + 1;
          t25++;
        }
      });
      MONTHS_Y2.forEach(m => {
        if (isPlanned(row, m)) {
          counts.m26[m] = (counts.m26[m] || 0) + 1;
          t26++;
        }
      });
    });

    return {
      colCount: (m) => counts.m25[m] || counts.m26[m] || 0,
      rowCount: (row, monthsArr) => {
        const check = (m) => isPlanned(row, m);
        if (monthsArr === MONTHS_Y1) return MONTHS_Y1.filter(check).length;
        if (monthsArr === MONTHS_Y2) return MONTHS_Y2.filter(check).length;
        return MONTHS_Y1.concat(MONTHS_Y2).filter(check).length;
      },
      totalY1: t25,
      totalY2: t26,
      grand: t25 + t26
    };
  }, [filteredRows, isPlanned]);

  const colCount = totals.colCount;
  const rowCount = totals.rowCount;
  const totalY1 = () => totals.totalY1;
  const totalY2 = () => totals.totalY2;
  const grand = () => totals.grand;

  // ── Render cell ───────────────────────────────────────────────────────────
  const renderCell = (row, month) => {
    const cell = getCell(row, month);
    if (!cell || !cell.planned) return <td key={month} style={st.cell}></td>;

    const status = cell.status || "planned";
    const mapped = getMappedStatus(status);

    // Status Filter for Dots: If filters are active, only show dots that match their mapped state
    if (selectedStatuses.length > 0 && !selectedStatuses.includes(mapped)) {
      return <td key={month} style={st.cell}></td>;
    }

    const cStyle = getCellStyle(row, month);
    const icon = mapped === "confirmed" ? "✓"
      : mapped === "date_change_requested" ? "⚠"
        : (mapped === "agenda_shared" || mapped === "assigned") ? "●"
          : "1";

    return (
      <td
        key={month}
        onClick={() => handleCellClick(row, month)}
        title={
          !cell ? ""
            : mapped === "confirmed" ? `✓ Confirmed / Executing: ${Array.isArray(cell.auditor) ? cell.auditor.map(e => registeredAuditors.find(a => a.email === e)?.full_name || e).join(", ") : (registeredAuditors.find(a => a.email === cell.auditor)?.full_name || cell.auditor)}`
              : status === "date_change_requested" ? `⚠ Date change requested by ${cell.requestedBy}`
                : mapped === "agenda_shared" ? `Auditor accepted — awaiting Auditee`
                  : status === "assigned" ? `Assigned: ${Array.isArray(cell.auditor) ? cell.auditor.map(e => registeredAuditors.find(a => a.email === e)?.full_name || e).join(", ") : (registeredAuditors.find(a => a.email === cell.auditor)?.full_name || cell.auditor)} — awaiting response`
                    : "Click to assign auditor"
        }
        style={{
          ...st.cell,
          ...cStyle,
          display: 'table-cell',
          verticalAlign: 'middle',
          textAlign: 'center',
          fontWeight: 900,
          fontSize: mapped === "confirmed" ? 15 : 13
        }}
      >
        {icon}
      </td>
    );
  };

  // ── Render row ────────────────────────────────────────────────────────────
  const renderRow = (row, idx, isDept = false) => {
    // Note: Filtering is now handled at the mapping level for dynamic totals
    const r25 = rowCount(row, MONTHS_Y1);
    const r26 = rowCount(row, MONTHS_Y2);

    // If it's a department row, strip the project prefix for display
    const displayLabel = isDept ? row.split(' — ')[1] : row;

    return (
      <tr key={row} style={{
        background: (idx % 2 === 0 ? "#fff" : "#fafbfd"),
      }}>
        <td style={{ ...st.rowLabel, fontWeight: (isDept ? 400 : 600), paddingLeft: isDept ? 40 : 16 }}>
          {isDept && <span style={{ color: "#9ca3af", marginRight: 6 }}>└</span>}
          {displayLabel}
        </td>
        {MONTHS_Y1.map(m => renderCell(row, m))}
        <td style={st.subTotalCell}>{r25 || ""}</td>
        {MONTHS_Y2.map(m => renderCell(row, m))}
        <td style={st.subTotalCell}>{r26 || ""}</td>
        <td style={st.grandCell}>{(r25 + r26) || ""}</td>
      </tr>
    );
  };

  const toggleExpand = (proj) => {
    setExpandedProjects(prev => prev.includes(proj) ? prev.filter(p => p !== proj) : [...prev, proj]);
  };

  const renderProjectAccordion = (proj, idx) => {
    const depts = projsObj[proj] || [];
    // Only count departments that pass filteredRows
    const activeDepts = depts.map(d => `${proj} — ${d}`).filter(row => filteredRows.includes(row));

    // If no active departments for this project, don't show the project at all (especially for auditors)
    if (activeDepts.length === 0) return null;

    // Parent totals
    const r25 = MONTHS_Y1.reduce((s, m) => s + activeDepts.filter(r => isPlanned(r, m)).length, 0);
    const r26 = MONTHS_Y2.reduce((s, m) => s + activeDepts.filter(r => isPlanned(r, m)).length, 0);

    const isExpanded = expandedProjects.includes(proj);

    return (
      <React.Fragment key={proj}>
        <tr onClick={() => toggleExpand(proj)} style={{
          background: "#f8fafc",
          borderTop: "1px solid #e2e8f0",
          cursor: "pointer",
          transition: "background 0.2s"
        }}>
          <td style={{ ...st.rowLabel, fontWeight: 700, color: "#1e3a8a", display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ fontSize: 10, color: "#3b82f6", transform: isExpanded ? "rotate(90deg)" : "none", transition: "transform 0.2s" }}>▶</span>
            {proj}
          </td>
          {/* Parent cells are empty placeholders, no interaction */}
          {MONTHS_Y1.map(m => {
            const count = activeDepts.filter(r => isPlanned(r, m)).length;
            const canAssign = count > 0 && (role.includes("manager") || role === "auditor");
            return (
              <td
                key={m}
                onClick={(e) => {
                  e.stopPropagation();
                  if (canAssign) {
                    const isHQSchedule = scheduleType === "hq";
                    const isInternalSchedule = scheduleType === "internal";
                    const canAssignThisType = (rawUserRole === "HQ QA Manager" && isHQSchedule) ||
                      (rawUserRole === "Internal QA Manager" && isInternalSchedule) ||
                      rawUserRole === "QA Manager";

                    if (role.includes("manager")) {
                      const unassigned = activeDepts.filter(r => isPlanned(r, m) && (!getCell(r, m)?.status || getCell(r, m)?.status === "planned"));
                      if (unassigned.length > 0 && canAssignThisType) {
                        setModal({ row: proj, month: m, mode: "assign", isProjectLevel: true, depts: unassigned });
                      } else {
                        setModal({ row: proj, month: m, mode: "view", isProjectLevel: true, depts: activeDepts.filter(r => isPlanned(r, m)) });
                      }
                    } else {
                      // Auditor logic: Bulk Response if they are Lead
                      const myLeadDepts = activeDepts.filter(r => {
                        const c = getCell(r, m);
                        const isLead = c?.lead_auditor ? (c.lead_auditor === userEmail) : true;
                        return isPlanned(r, m) && isLead && c?.status === "assigned";
                      });
                      if (myLeadDepts.length > 0) {
                        const clean = myLeadDepts.map(d => d.includes(' — ') ? d.split(' — ')[1] : d);
                        setAuditorDepts(clean);
                        const firstCell = getCell(myLeadDepts[0], m);
                        setModal({ row: proj, month: m, mode: "auditor_response", isProjectLevel: true, depts: myLeadDepts });
                        setPropStart(firstCell?.prop_start || ""); 
                        setPropEnd(firstCell?.prop_end || "");
                      } else {
                        const plannedDepts = activeDepts.filter(r => isPlanned(r, m));
                        if (plannedDepts.length > 0) {
                          setModal({ row: proj, month: m, mode: "view", isProjectLevel: true, depts: plannedDepts });
                        }
                      }
                    }
                  }
                }}
                style={{
                  ...st.cell,
                  background: "#f8fafc",
                  color: canAssign ? "#2563eb" : "#1e3a8a",
                  fontWeight: 800,
                  cursor: canAssign ? "pointer" : "default",
                  textDecoration: canAssign ? "underline" : "none"
                }}
              >
                {count || ""}
              </td>
            );
          })}
          <td style={st.subTotalCell}>{r25 || ""}</td>
          {MONTHS_Y2.map(m => {
            const count = activeDepts.filter(r => isPlanned(r, m)).length;
            const canAssign = count > 0 && (role.includes("manager") || role === "auditor");
            return (
              <td
                key={m}
                onClick={(e) => {
                  e.stopPropagation();
                  if (canAssign) {
                    if (role.includes("manager")) {
                      const unassigned = activeDepts.filter(r => isPlanned(r, m) && (!getCell(r, m)?.status || getCell(r, m)?.status === "planned"));
                      if (unassigned.length > 0) {
                        setModal({ row: proj, month: m, mode: "assign", isProjectLevel: true, depts: unassigned });
                      } else {
                        setModal({ row: proj, month: m, mode: "view", isProjectLevel: true, depts: activeDepts.filter(r => isPlanned(r, m)) });
                      }
                    } else {
                      // Auditor logic: Bulk Response if they are Lead
                      const myLeadDepts = activeDepts.filter(r => {
                        const c = getCell(r, m);
                        const isLead = c?.lead_auditor ? (c.lead_auditor === userEmail) : true;
                        return isPlanned(r, m) && isLead && c?.status === "assigned";
                      });
                      if (myLeadDepts.length > 0) {
                        const clean = myLeadDepts.map(d => d.includes(' — ') ? d.split(' — ')[1] : d);
                        setAuditorDepts(clean);
                        setModal({ row: proj, month: m, mode: "auditor_response", isProjectLevel: true, depts: myLeadDepts });
                        setPropStart(""); setPropEnd("");
                      } else {
                        const plannedDepts = activeDepts.filter(r => isPlanned(r, m));
                        if (plannedDepts.length > 0) {
                          setModal({ row: proj, month: m, mode: "view", isProjectLevel: true, depts: plannedDepts });
                        }
                      }
                    }
                  }
                }}
                style={{
                  ...st.cell,
                  background: "#f8fafc",
                  color: canAssign ? "#2563eb" : "#1e3a8a",
                  fontWeight: 800,
                  cursor: canAssign ? "pointer" : "default",
                  textDecoration: canAssign ? "underline" : "none"
                }}
              >
                {count || ""}
              </td>
            );
          })}
          <td style={st.subTotalCell}>{r26 || ""}</td>
          <td style={st.grandCell}>{(r25 + r26) || ""}</td>
        </tr>
        {/* Render Children */}
        {isExpanded && activeDepts.map((row, i) => renderRow(row, i, true))}
      </React.Fragment>
    );
  };

  // ── Render section total ──────────────────────────────────────────────────
  const renderSectionTotal = (label, rows) => {
    const t25 = MONTHS_Y1.reduce((s, m) => s + rows.filter(r => isPlanned(r, m)).length, 0);
    const t26 = MONTHS_Y2.reduce((s, m) => s + rows.filter(r => isPlanned(r, m)).length, 0);
    return (
      <tr key={label} style={{ background: "#d0e8f7", fontWeight: 900 }}>
        <td style={{ ...st.rowLabel, fontWeight: 900, color: "#000", background: "#d0e8f7" }}>{label}</td>
        {MONTHS_Y1.map(m => (
          <td key={m} style={{ ...st.cell, background: "#d0e8f7", color: "#000", fontWeight: 900 }}>
            {rows.filter(r => isPlanned(r, m)).length || ""}
          </td>
        ))}
        <td style={{ ...st.subTotalCell, background: "#d0e8f7", color: "#000", fontWeight: 900 }}>{t25 || ""}</td>
        {MONTHS_Y2.map(m => (
          <td key={m} style={{ ...st.cell, background: "#d0e8f7", color: "#000", fontWeight: 900 }}>
            {rows.filter(r => isPlanned(r, m)).length || ""}
          </td>
        ))}
        <td style={{ ...st.subTotalCell, background: "#d0e8f7", color: "#000", fontWeight: 900 }}>{t26 || ""}</td>
        <td style={{ ...st.grandCell, background: "#d0e8f7", color: "#000", fontWeight: 900 }}>{(t25 + t26) || ""}</td>
      </tr>
    );
  };


  // ── Rendering Triage Logic moved to Memoized filteredRows ──

  // ── Status summary counts (TOTAL - based on allRows, ignore filters) ───────
  const statusCounts = React.useMemo(() => {
    const acc = {};
    filteredRows.forEach(row => {
      MONTHS_Y1.concat(MONTHS_Y2).forEach(m => {
        const cell = getCell(row, m);
        if (cell && cell.planned) {
          const s = getMappedStatus(cell.status);
          acc[s] = (acc[s] || 0) + 1;
        }
      });
    });
    return acc;
  }, [allRows, getCell]);

  // Modal data helper: Resolves the cell data for the currently open modal.
  // If at project level, we pick the first department to show representative data (like Auditors/Dates).
  const modalCell = React.useMemo(() => {
    if (!modal) return null;
    if (modal.isProjectLevel && modal.depts && modal.depts.length > 0) {
      return getCell(modal.depts[0], modal.month);
    }
    return getCell(modal.row, modal.month);
  }, [modal, getCell]);

  const isLeadAuditor = modalCell?.lead_auditor
    ? (modalCell.lead_auditor === userEmail)
    : true; // Default to true for HQ audits where lead/support isn't distinguished yet

  return (
    <div style={st.page}>

      {/* Header */}
      <header style={st.header}>
        <h1 style={st.headerTitle}>L &amp; T Construction</h1>
        <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
          <div style={st.userBadge}>
            <span style={st.userRoleTag}>{role.replace('_', ' ').toUpperCase()}</span>
            <span style={st.userNameText}>{userName}</span>
          </div>
          <button style={st.headerBtn} onClick={() => navigate("/dashboard")}>
            Home
          </button>
        </div>
      </header>

      <div style={{ ...st.content, position: "relative" }}>
        {dataLoading && (
          <div style={{
            position: "absolute", top: 0, left: 0, right: 0, bottom: 0,
            background: "rgba(255,255,255,0.7)", zIndex: 1000,
            display: "flex", justifyContent: "center", alignItems: "center",
            flexDirection: "column", gap: 12, borderRadius: 12, backdropFilter: "blur(2px)"
          }}>
            <div style={{ 
              width: 40, height: 40, border: "4px solid #f3f3f3", borderTop: "4px solid #1e3a8a", 
              borderRadius: "50%", animation: "spin 1s linear infinite" 
            }}></div>
            <p style={{ fontWeight: 700, color: "#1e3a8a" }}>Updating Schedule Data...</p>
            <style>{`@keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }`}</style>
          </div>
        )}

        {/* Page title */}
        <div style={st.pageHeader}>
          <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
            <div>
              <h2 style={st.pageTitle}>
                {role === "qa_manager" ? " Audit Schedule — Master Calendar"
                  : role === "auditor" ? " My Assigned Audits"
                    : " Audit Schedule"}
              </h2>
              <p style={st.pageSub}>
                {role === "qa_manager"
                  ? "View full annual programme. Click any planned cell to assign an auditor."
                  : role === "auditor"
                    ? "Review your assigned audits and respond to scheduling requests."
                    : "View your scheduled audits and confirm or request date changes."}
              </p>
            </div>

            <select
              style={{ ...st.mSelect, width: 160, padding: "8px 12px", height: 40 }}
              value={selectedFY}
              onChange={(e) => setSelectedFY(e.target.value)}
            >
              {Array.from({ length: Math.max(new Date().getFullYear() + 2, 2030) - 2026 + 1 }, (_, i) => 2026 + i).map(year => (
                <option key={year} value={`FY ${year}-${year + 1}`}>FY {year}-{year + 1}</option>
              ))}
            </select>
            <button
              onClick={() => setShowPreviewModal(true)}
              style={{ ...st.primaryBtn, display: "flex", alignItems: "center", gap: 8, padding: "8px 16px", height: 40, background: "#f0fdf4", border: "1px solid #86efac", color: "#166534", fontWeight: 700 }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
              Preview &amp; Download PDF
            </button>
          </div>

          {/* Notification bell */}
          <div style={{ position: "relative" }}>
            <button
              style={{
                ...st.notifBell,
                background: filteredNotifs.length > 0 ? "linear-gradient(135deg, #ff9800, #f57c00)" : "#e0e0e0",
                boxShadow: filteredNotifs.length > 0 ? "0 4px 12px rgba(245,124,0,0.3)" : "none",
                cursor: "pointer",
                border: "none",
                display: "flex",
                alignItems: "center",
                gap: 8,
                padding: "8px 16px",
                borderRadius: "20px",
                color: filteredNotifs.length > 0 ? "#fff" : "#666",
                fontWeight: 700,
                fontSize: "13px",
                transition: "all 0.2s"
              }}
              onClick={() => setShowNotifList(!showNotifList)}
            >
              🔔 {filteredNotifs.length} notification(s)
            </button>

            {/* Notifications Dropdown */}
            {showNotifList && (
              <div style={{
                ...st.notifPanel,
                position: "absolute",
                top: "120%",
                right: 0,
                width: 350,
                zIndex: 100,
                margin: 0,
                boxShadow: "0 10px 40px rgba(0,0,0,0.15)"
              }}>
                <div style={st.notifHeader}>
                  <span style={{ fontWeight: 700 }}>Notifications</span>
                  <button style={st.notifClear} onClick={() => setNotifications([])}>Clear All</button>
                </div>
                {filteredNotifs.length === 0 ? (
                  <div style={{ padding: "20px", textAlign: "center", color: "#999", fontSize: "13px" }}>
                    No new notifications
                  </div>
                ) : (
                  filteredNotifs.map(n => (
                    <div
                      key={n.id}
                      style={{
                        ...st.notifItem,
                        cursor: "pointer",
                        background: n.read ? "transparent" : "#f0f7ff"
                      }}
                      onClick={() => handleNotifClick(n)}
                    >
                      <span style={st.notifMsg}>{n.msg}</span>
                      <span style={st.notifTime}>{n.time}</span>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>

        {/* Search & Filter Bar */}
        <div style={st.filterBar}>
          <div style={{ position: "relative", flex: 1 }}>
            <span style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", color: "#9ca3af" }}>🔍</span>
            <input
              style={st.searchInput}
              placeholder="Search by Unit, Function or Project..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
            />
          </div>

          {role === "auditee" && (
            <div style={st.personalHint}>
              Showing results for your role as <strong>Auditee</strong>
            </div>
          )}
        </div>

        {/* Notifications panel removed from main flow, now in dropdown above */}

        {/* Status summary — Visible to all, but QA Manager context emphasized */}
        <div style={st.statusRow}>
          {[
            { label: "Planned", key: "planned", color: "#e3f2fd", tc: "#1565c0" },
            { label: "Assigned", key: "assigned", color: "#fff8e1", tc: "#f57f17" },
            { label: "Awaiting Auditee Response", key: "agenda_shared", color: "#f3e8ff", tc: "#7e22ce" },
            { label: "Date Change Requested", key: "date_change_requested", color: "#fff3e0", tc: "#e65100" },
            { label: "Fully Confirmed", key: "confirmed", color: "#e8f5e9", tc: "#2e7d32" },
          ].filter(s => {
            if (role === "qa_manager") return true;
            if (role === "auditor") return s.key !== "planned";
            if (role === "auditee") return !["planned", "agenda_shared"].includes(s.key);
            return true;
          }).map(s => (
            <div key={s.key} style={{ ...st.statusChip, background: s.color, color: s.tc }}>
              <span style={st.statusCount}>{statusCounts[s.key] || 0}</span>
              <span style={st.statusLabel}>{s.label}</span>
            </div>
          ))}
        </div>

        {/* Legend with Checkboxes */}
        <div style={st.legendRow}>
          {[
            { color: "#e3f2fd", border: "#1565c0", label: "Planned (1)", key: "planned" },
            { color: "#fff8e1", border: "#f57f17", label: "Assigned (●)", key: "assigned" },
            { color: "#f3e8ff", border: "#7e22ce", label: "Awaiting Auditee Response (●)", key: "agenda_shared" },
            { color: "#fff3e0", border: "#e65100", label: "Date Change Requested (⚠)", key: "date_change_requested" },
            { color: "#e8f5e9", border: "#2e7d32", label: "Fully Confirmed (✓)", key: "confirmed" },
          ].filter(l => {
            if (role === "qa_manager") return true;
            if (role === "auditor") return l.key !== "planned";
            if (role === "auditee") return !["planned", "agenda_shared"].includes(l.key);
            return true;
          }).map(l => {
            const isActive = selectedStatuses.includes(l.key);
            return (
              <span
                key={l.key}
                style={{ ...st.legendItem, opacity: selectedStatuses.length > 0 && !isActive ? 0.6 : 1 }}
                onClick={() => {
                  setSelectedStatuses(prev =>
                    prev.includes(l.key) ? prev.filter(k => k !== l.key) : [...prev, l.key]
                  );
                }}
              >
                <div style={{
                  width: 18, height: 18, borderRadius: 4,
                  border: `2px solid ${l.border}`, backgroundColor: isActive ? l.color : 'white',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.2s',
                  fontSize: 12, fontWeight: 900, color: l.border
                }}>
                  {isActive && "✓"}
                </div>
                {l.label}
              </span>
            );
          })}
        </div>

        {/* Schedule Type Toggle */}
        {(role === 'qa_manager' || role === 'auditor' || role === 'auditee' || isInternalQAManager) && (
          <div style={{ display: 'flex', gap: 12, marginBottom: 20 }}>
            {(
              role !== 'auditee' || isHQFunctionAuditee || isHQFuncCoord
            ) && !isInternalQAManager && (
              <button
                onClick={() => setScheduleType('hq')}
                style={{
                  flex: 1, padding: "16px", borderRadius: 12, fontSize: "1.1rem", fontWeight: 700, cursor: "pointer", border: "none",
                  background: scheduleType === 'hq' ? "#1e3a8a" : "#e0e7ff",
                  color: scheduleType === 'hq' ? "#fff" : "#4f46e5",
                  boxShadow: scheduleType === 'hq' ? "0 4px 12px rgba(30,58,138,0.2)" : "none",
                  transition: "all 0.2s"
                }}
              >
                🏢 Head Office Audit Plan Schedule
              </button>
            )}
            {rawUserRole !== "QMS Coordinator (HQ Project)" && (
              <button
                onClick={() => setScheduleType('internal')}
                style={{
                  flex: 1, padding: "16px", borderRadius: 12, fontSize: "1.1rem", fontWeight: 700, cursor: "pointer", border: "none",
                  background: scheduleType === 'internal' ? "#1e3a8a" : "#e0e7ff",
                  color: scheduleType === 'internal' ? "#fff" : "#4f46e5",
                  boxShadow: scheduleType === 'internal' ? "0 4px 12px rgba(30,58,138,0.2)" : "none",
                  transition: "all 0.2s"
                }}
              >
                Internal Audit Plan Schedule
              </button>
            )}
          </div>
        )}

        {/* Info card */}
        <div style={st.infoCard}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontWeight: 700, color: "#0d47a1", fontSize: 15 }}>L&T Construction</span>
            <span style={{ fontSize: 11, color: "#5a6a7a" }}>Transportation Infrastructure</span>
          </div>
          <div style={{ fontWeight: 800, fontSize: 18, color: "#1a2332" }}>
            {isInternalQAManager ? "Internal Audit Plan Schedule" : `Audit Programme ${selectedFY}`}
          </div>
          <div style={{ fontSize: 11, color: "#5a6a7a" }}>RBF-HOF-QMS-PS-002-0</div>
        </div>

        {/* Main table */}
        <div style={st.tableCard}>
          <div style={{ overflowX: "auto" }}>
            <table style={st.table}>
              <thead>
                <tr>
                  <th style={st.thUnit} rowSpan={2}>Unit (HO Function / Project)</th>
                  <th style={st.thYear} colSpan={MONTHS_Y1.length}>{fyStart}</th>
                  <th style={st.thYearTotal} rowSpan={2}>{`${fyStart}\nTotal`}</th>
                  <th style={st.thYear2026} colSpan={MONTHS_Y2.length}>{fyEnd}</th>
                  <th style={st.thYearTotal} rowSpan={2}>{`${fyEnd}\nTotal`}</th>
                  <th style={st.thGrand} rowSpan={2}>{"Grand\nTotal"}</th>
                </tr>
                <tr>
                  {MONTHS_Y1.map(m => <th key={m} style={st.thMonth}>{SHORT[m]}</th>)}
                  {MONTHS_Y2.map(m => <th key={m} style={st.thMonth2}>{SHORT[m]}</th>)}
                </tr>
              </thead>
              <tbody>
                {scheduleType === 'hq' && !isInternalQAManager && (
                  <>
                    {/* COMBINED HEAD_OFFICE HEADER + TOTAL ROW */}
                    {(() => {
                      const rows = activeHQ.filter(r => filteredRows.includes(r));
                      const t25 = MONTHS_Y1.reduce((s, m) => s + rows.filter(r => isPlanned(r, m)).length, 0);
                      const t26 = MONTHS_Y2.reduce((s, m) => s + rows.filter(r => isPlanned(r, m)).length, 0);
                      return (
                        <tr style={{ background: "#d0e8f7", fontWeight: 900 }}>
                          <td style={{ ...st.rowLabel, fontWeight: 900, color: "#000", background: "#d0e8f7" }}>Head_Office</td>
                          {MONTHS_Y1.map(m => (
                            <td key={m} style={{ ...st.cell, background: "#d0e8f7", color: "#000", fontWeight: 900 }}>
                              {rows.filter(r => isPlanned(r, m)).length || ""}
                            </td>
                          ))}
                          <td style={{ ...st.subTotalCell, background: "#d0e8f7", color: "#000", fontWeight: 900 }}>{t25 || ""}</td>
                          {MONTHS_Y2.map(m => (
                            <td key={m} style={{ ...st.cell, background: "#d0e8f7", color: "#000", fontWeight: 900 }}>
                              {rows.filter(r => isPlanned(r, m)).length || ""}
                            </td>
                          ))}
                          <td style={{ ...st.subTotalCell, background: "#d0e8f7", color: "#000", fontWeight: 900 }}>{t26 || ""}</td>
                          <td style={{ ...st.grandCell, background: "#d0e8f7", color: "#000", fontWeight: 900 }}>{(t25 + t26) || ""}</td>
                        </tr>
                      );
                    })()}
                    {filteredRows.filter(r => activeHQ.includes(r)).map((row, i) => renderRow(row, i))}

                    {/* COMBINED PROJECT HEADER + TOTAL ROW */}
                    {(() => {
                      const rows = allRows.filter(r => (hqProjectsFlat.includes(r) || r.includes(' — ')) && !activeHQ.includes(r) && filteredRows.includes(r));
                      const t25 = MONTHS_Y1.reduce((s, m) => s + rows.filter(r => isPlanned(r, m)).length, 0);
                      const t26 = MONTHS_Y2.reduce((s, m) => s + rows.filter(r => isPlanned(r, m)).length, 0);
                      return (
                        <tr style={{ background: "#d0e8f7", fontWeight: 900, marginTop: 10 }}>
                          <td style={{ ...st.rowLabel, fontWeight: 900, color: "#000", background: "#d0e8f7" }}>Project</td>
                          {MONTHS_Y1.map(m => (
                            <td key={m} style={{ ...st.cell, background: "#d0e8f7", color: "#000", fontWeight: 900 }}>
                              {rows.filter(r => isPlanned(r, m)).length || ""}
                            </td>
                          ))}
                          <td style={{ ...st.subTotalCell, background: "#d0e8f7", color: "#000", fontWeight: 900 }}>{t25 || ""}</td>
                          {MONTHS_Y2.map(m => (
                            <td key={m} style={{ ...st.cell, background: "#d0e8f7", color: "#000", fontWeight: 900 }}>
                              {rows.filter(r => isPlanned(r, m)).length || ""}
                            </td>
                          ))}
                          <td style={{ ...st.subTotalCell, background: "#d0e8f7", color: "#000", fontWeight: 900 }}>{t26 || ""}</td>
                          <td style={{ ...st.grandCell, background: "#d0e8f7", color: "#000", fontWeight: 900 }}>{(t25 + t26) || ""}</td>
                        </tr>
                      );
                    })()}
                    {filteredRows.filter(r => hqProjectsFlat.includes(r) && !activeHQ.includes(r)).map((row, i) => renderRow(row, i))}
                  </>
                )}

                {scheduleType === 'internal' && (
                  <>
                    {/* COMBINED INTERNAL PROJECT HEADER + TOTAL ROW */}
                    {(() => {
                      const rows = internalProjectRows.filter(r => filteredRows.includes(r));
                      const t25 = MONTHS_Y1.reduce((s, m) => s + rows.filter(r => isPlanned(r, m)).length, 0);
                      const t26 = MONTHS_Y2.reduce((s, m) => s + rows.filter(r => isPlanned(r, m)).length, 0);
                      return (
                        <tr style={{ background: "#d0e8f7", fontWeight: 900 }}>
                          <td style={{ ...st.rowLabel, fontWeight: 900, color: "#000", background: "#d0e8f7" }}>Internal Projects</td>
                          {MONTHS_Y1.map(m => (
                            <td key={m} style={{ ...st.cell, background: "#d0e8f7", color: "#000", fontWeight: 900 }}>
                              {rows.filter(r => isPlanned(r, m)).length || ""}
                            </td>
                          ))}
                          <td style={{ ...st.subTotalCell, background: "#d0e8f7", color: "#000", fontWeight: 900 }}>{t25 || ""}</td>
                          {MONTHS_Y2.map(m => (
                            <td key={m} style={{ ...st.cell, background: "#d0e8f7", color: "#000", fontWeight: 900 }}>
                              {rows.filter(r => isPlanned(r, m)).length || ""}
                            </td>
                          ))}
                          <td style={{ ...st.subTotalCell, background: "#d0e8f7", color: "#000", fontWeight: 900 }}>{t26 || ""}</td>
                          <td style={{ ...st.grandCell, background: "#d0e8f7", color: "#000", fontWeight: 900 }}>{(t25 + t26) || ""}</td>
                        </tr>
                      );
                    })()}
                    {activeInternalProjects.length === 0 && (
                      <tr>
                        <td colSpan={MONTHS_Y1.length + MONTHS_Y2.length + 5} style={{ textAlign: 'center', padding: '40px 20px', color: '#94a3b8' }}>
                          <div style={{ fontSize: '1.1rem', fontWeight: 600, marginBottom: 8 }}>No internal audit plans created yet</div>
                          <div style={{ fontSize: '0.85rem', color: '#94a3b8' }}>
                            {isInternalQAManager
                              ? 'Go to "Plan Internal Audit" to create audit plans for your project. Plans will appear here once created.'
                              : 'Create audit plans to populate this schedule.'}
                          </div>
                        </td>
                      </tr>
                    )}
                    {activeInternalProjects.map((proj, i) => renderProjectAccordion(proj, i))}
                  </>
                )}

                <tr style={{ background: "#d0e8f7" }}>
                  <td style={{ ...st.rowLabel, fontWeight: 900, color: "#000", background: "#d0e8f7" }}>Grand Total</td>
                  {MONTHS_Y1.map(m => (
                    <td key={m} style={{ ...st.cell, background: "#d0e8f7", color: "#000", fontWeight: 900 }}>
                      {colCount(m) || ""}
                    </td>
                  ))}
                  <td style={{ ...st.subTotalCell, background: "#d0e8f7", color: "#000", fontWeight: 900 }}>
                    {totalY1() || ""}
                  </td>
                  {MONTHS_Y2.map(m => (
                    <td key={m} style={{ ...st.cell, background: "#d0e8f7", color: "#000", fontWeight: 900 }}>
                      {colCount(m) || ""}
                    </td>
                  ))}
                  <td style={{ ...st.subTotalCell, background: "#d0e8f7", color: "#000", fontWeight: 900 }}>
                    {totalY2() || ""}
                  </td>
                  <td style={{ ...st.grandCell, background: "#d0e8f7", color: "#000", fontWeight: 900, fontSize: 13 }}>
                    {grand() || ""}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* ════════════════════════════════════════════════════════════════════
          MODALS
      ════════════════════════════════════════════════════════════════════ */}
      {modal && (
        <div style={st.overlay} onClick={() => setModal(null)}>
          <div style={st.modalCard} onClick={e => e.stopPropagation()}>

            {/* Modal header */}
            <div style={st.modalTop}>
              <h3 style={st.modalTitle}>
                {modal.mode === "assign" ? " Assign Auditor(s)"
                  : modal.mode === "auditor_response" ? " Auditor Response"
                    : modal.mode === "auditee_response" ? " Auditee Response"
                      : " Audit Details"}
              </h3>
              <button style={st.closeBtn} onClick={() => setModal(null)}>✕</button>
            </div>

            {/* Info box */}
            <div style={{ ...st.modalInfoBox, background: "#f0f7ff", border: "1px solid #dbeafe", borderRadius: 12, marginBottom: 24 }}>
              <div style={st.modalInfoRow}>
                <span style={{ fontSize: 13, color: "#6b7280", minWidth: 100, fontWeight: 500 }}>Unit</span>
                <span style={{ color: "#1e3a8a", fontWeight: 700 }}>{modal.row}</span>
              </div>
              <div style={st.modalInfoRow}>
                <span style={{ fontSize: 13, color: "#6b7280", minWidth: 100, fontWeight: 500 }}>Month / Year</span>
                <span style={{ color: "#1e3a8a", fontWeight: 700 }}>{modal.month} {YEAR_OF(modal.month)}</span>
              </div>

              {modalCell?.auditor && (Array.isArray(modalCell.auditor) ? modalCell.auditor.length > 0 : !!modalCell.auditor) && (
                <div style={st.modalInfoRow}>
                  <span style={{ fontSize: 13, color: "#6b7280", minWidth: 100, fontWeight: 500 }}>Auditor(s)</span>
                  <span style={{ color: "#1e3a8a", fontWeight: 700 }}>
                    {Array.isArray(modalCell.auditor)
                      ? modalCell.auditor.map(email => registeredAuditors.find(a => a.email === email)?.full_name || email).join(', ')
                      : (registeredAuditors.find(a => a.email === modalCell.auditor)?.full_name || modalCell.auditor)
                    }
                  </span>
                </div>
              )}

              {/* Project Name (Dedicated row below Auditor) */}
              {(!MASTER_HQ.some(f => f.name === modal.row || f === modal.row)) && (
                <div style={st.modalInfoRow}>
                  <span style={{ fontSize: 13, color: "#6b7280", minWidth: 100, fontWeight: 500 }}>Project</span>
                  <span style={{ color: "#1e3a8a", fontWeight: 700 }}>
                    {modal.row.includes(' — ') ? modal.row.split(' — ')[0] : modal.row}
                  </span>
                </div>
              )}

              {/* Universal Department Display for Projects (Anything not in MASTER_HQ) */}
              {(!MASTER_HQ.some(f => f.name === modal.row || f === modal.row)) && (
                <div style={{ ...st.modalInfoRow, borderTop: "1px dashed #dbeafe", paddingTop: 12, marginTop: 4 }}>
                  <span style={{ fontSize: 13, color: "#6b7280", minWidth: 100, fontWeight: 500 }}>Departments</span>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6, flex: 1 }}>
                    {(() => {
                      const displayDepts = ((modal.mode === 'auditor_response' && auditorDepts.length > 0)
                        ? auditorDepts
                        : (modal.isProjectLevel && modal.depts)
                          ? modal.depts.map(d => d.includes(' — ') ? d.split(' — ')[1] : d)
                          : (modalCell?.departments || []))
                        .filter(d => d !== modal.row && d !== (modal.row.includes(' — ') ? modal.row.split(' — ')[0] : modal.row));

                      return displayDepts.length > 0 ? (
                        displayDepts.map(d => (
                          <span key={d} style={{ background: "#eff6ff", color: "#1e40af", padding: "4px 12px", borderRadius: 8, fontSize: 11, fontWeight: 800, border: "1px solid #bfdbfe", textTransform: "uppercase" }}>{d}</span>
                        ))
                      ) : (
                        <span style={{ color: "#94a3b8", fontSize: 13, fontStyle: "italic" }}>{modal.mode === 'auditor_response' ? 'Select departments below...' : 'All Project Departments'}</span>
                      );
                    })()}
                  </div>
                </div>
              )}

              {modalCell?.propStart && (
                <div style={st.modalInfoRow}>
                  <span style={{ fontSize: 13, color: "#6b7280", minWidth: 100, fontWeight: 500 }}>Proposed Dates</span>
                  <span style={{ color: "#1e3a8a", fontWeight: 700 }}>{modalCell.propStart} → {modalCell.propEnd}</span>
                </div>
              )}
            </div>

            {/* ── MODE: ASSIGN (QA Manager) ── */}
            {modal.mode === "assign" && (
              <>
                <div style={st.mLabel}>Lead Auditor (Can Respond) <span style={st.req}>*</span></div>
                <Select
                  value={leadAuditor}
                  onChange={setLeadAuditor}
                  options={registeredAuditors.map(a => ({ value: a.email, label: a.full_name }))}
                  placeholder="Select Lead Auditor..."
                  styles={{
                    control: (base) => ({
                      ...base,
                      borderRadius: '10px', padding: '2px', border: '1.5px solid #dbeafe', marginBottom: '16px'
                    })
                  }}
                />

                <div style={st.mLabel}>Support Auditors</div>
                <Select
                  isMulti
                  value={supportAuditors}
                  onChange={setSupportAuditors}
                  options={registeredAuditors
                    .filter(a => a.email !== leadAuditor?.value)
                    .map(a => ({ value: a.email, label: a.full_name }))}
                  placeholder="Select support auditors..."
                  styles={{
                    control: (base) => ({
                      ...base,
                      borderRadius: '10px', padding: '2px', border: '1.5px solid #dbeafe', marginBottom: '16px'
                    })
                  }}
                />

                {(rawUserRole !== "HQ QA Manager" && rawUserRole !== "Internal QA Manager") && (
                  <div style={st.dateRow}>
                    <div style={{ flex: 1 }}>
                      <div style={st.mLabel}>Proposed Start <span style={st.req}>*</span></div>
                      <input style={st.mInput} type="date" value={propStart}
                        onChange={e => { setPropStart(e.target.value); setModalError(""); }} />
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={st.mLabel}>Proposed End <span style={st.req}>*</span></div>
                      <input style={st.mInput} type="date" value={propEnd}
                        onChange={e => { setPropEnd(e.target.value); setModalError(""); }} />
                    </div>
                  </div>
                )}

                {modalError && <p style={{ color: "#ef4444", fontSize: 12, marginBottom: 16, fontWeight: 600 }}>{modalError}</p>}

                <div style={{ background: "#f0fdf4", border: "1px solid #bcf0da", borderRadius: 10, padding: "12px 16px", display: "flex", gap: 10, alignItems: "center", marginBottom: 24 }}>
                  <span style={{ fontSize: 16 }}> </span>
                  {(rawUserRole === "HQ QA Manager" || rawUserRole === "Internal QA Manager") ? (
                    <span style={{ fontSize: 12, color: "#15803d", fontWeight: 500 }}>Auditors will be notified. They will set the proposed start and end dates after accepting.</span>
                  ) : (
                    <span style={{ fontSize: 12, color: "#15803d", fontWeight: 500 }}>Notifications will be sent to the selected auditors' email and profile.</span>
                  )}
                </div>

                <div style={st.mBtns}>
                  <button style={st.cancelBtn} onClick={() => setModal(null)}>Cancel</button>
                  <button style={st.primaryBtn} onClick={handleAssign}>
                    Assign &amp; Notify →
                  </button>
                </div>
              </>
            )}

            {/* ── MODE: ASSIGN SUCCESS (Notification Sent) ── */}
            {modal.mode === "assign_success" && (
              <div style={{ textAlign: "center", padding: "10px 0" }}>
                <div style={{ marginBottom: 20 }}>
                  <h2 style={{ ...st.modalTitle, fontSize: 24, marginBottom: 8, textAlign: "left" }}>Notification Sent</h2>
                  <p style={{ color: "#5a6a7a", fontSize: 15, textAlign: "left" }}>Auditors have been notified of their assignment.</p>
                </div>

                <div style={{
                  background: "#f0fdf4",
                  border: "1px solid #bcf0da",
                  borderRadius: 12,
                  padding: "16px 20px",
                  color: "#065f46",
                  fontSize: 14,
                  textAlign: "left",
                  marginBottom: 24,
                  display: "flex",
                  alignItems: "center",
                  gap: 10
                }}>
                  <span> </span>
                  <span>Email sent to <strong>{modal.assignedAuditor}</strong>. They have been asked to finalize the audit period.</span>
                </div>

                <div style={{ ...st.modalInfoBox, background: "#fff", border: "none", padding: 0, marginBottom: 24 }}>
                  <div style={{ ...st.modalInfoRow, padding: "8px 0", borderBottom: "1px solid #f1f5f9" }}>
                    <span style={st.mik}>Auditee</span>
                    <span style={st.miv}>{modal.row}</span>
                  </div>
                  <div style={{ ...st.modalInfoRow, padding: "8px 0", borderBottom: "1px solid #f1f5f9" }}>
                    <span style={st.mik}>Month</span>
                    <span style={st.miv}>{modal.month} {YEAR_OF(modal.month)}</span>
                  </div>
                  <div style={{ ...st.modalInfoRow, padding: "8px 0" }}>
                    <span style={st.mik}>Assigned Auditor</span>
                    <span style={st.miv}>{modal.assignedAuditor}</span>
                  </div>
                </div>

                <button
                  style={{
                    ...st.primaryBtn,
                    width: "100%",
                    padding: "16px",
                    fontSize: 15,
                    background: "linear-gradient(135deg, #1d4ed8, #2563eb)"
                  }}
                  onClick={() => setModal(null)}
                >
                  ← Back to Schedule
                </button>
              </div>
            )}

            {/* ── MODE: AUDITOR RESPONSE ── */}
            {modal.mode === "auditor_response" && (
              <>
                <div style={st.responseInfo}>
                  <p style={{ margin: "0 0 8px", fontSize: 14, color: "#1a2332" }}>
                    You have been assigned to audit <strong>{modal.row}</strong> in{" "}
                    <strong>{modal.month} {YEAR_OF(modal.month)}</strong>.
                  </p>
                  {modal.isProjectLevel && modal.depts && modal.depts.length > 0 && (
                    <div style={{ fontSize: 13, color: "#1e40af", background: "#eff6ff", padding: "8px 12px", borderRadius: 8, border: "1px solid #bfdbfe", display: "inline-block" }}>
                      <strong>Scope:</strong> {modal.depts.map(d => d.includes(' — ') ? d.split(' — ')[1] : d).join(", ")}
                    </div>
                  )}
                </div>

                {/* VIEW ONLY FOR SUPPORT AUDITORS */}
                {!isLeadAuditor && (
                  <div style={{ marginTop: 24, padding: 20, background: "#f8fafc", borderRadius: 12, border: "1px solid #e2e8f0", textAlign: "center", color: "#64748b" }}>
                    <p style={{ fontWeight: 700, color: "#1e3a8a", marginBottom: 4 }}>View Only Access</p>
                    <p style={{ fontSize: 13 }}>You are assigned as a support auditor. Only the Lead Auditor can finalize the schedule and agenda.</p>
                  </div>
                )}

                {/* HQ PROJECT STEP-BY-STEP FLOW (Original logic untouched) */}
                {scheduleType === 'hq' && !MASTER_HQ.includes(modal.row) && isLeadAuditor && (
                  <div style={{ marginBottom: 24 }}>
                    {!showDateStep ? (
                      <div style={{ padding: 20, background: "#f8f9ff", borderRadius: 12, border: "1px solid #e0e7ef" }}>
                        <div style={st.mLabel}>Select Departments in Scope <span style={st.req}>*</span></div>
                        <Select
                          isMulti
                          options={projectDepartments.map(d => ({ value: d, label: d }))}
                          value={auditorDepts.map(d => ({ value: d, label: d }))}
                          onChange={(selected) => setAuditorDepts(selected ? selected.map(s => s.value) : [])}
                          placeholder="Search and select departments..." menuPortalTarget={document.body}
                          styles={{
                            control: (base) => ({
                              ...base,
                              marginTop: 10,
                              borderRadius: 8,
                              border: '1.5px solid #cbd5e1',
                              boxShadow: 'none',
                              '&:hover': { border: '1.5px solid #1e3a8a' }
                            }),
                            multiValue: (base) => ({
                              ...base,
                              background: '#eff6ff',
                              borderRadius: 4,
                              border: '1px solid #bfdbfe'
                            }),
                            multiValueLabel: (base) => ({
                              ...base,
                              color: '#1e40af',
                              fontWeight: 700,
                              fontSize: 12
                            }),
                            menuPortal: (base) => ({ ...base, zIndex: 9999 })
                          }}
                        />

                        <button
                          type="button"
                          onClick={() => {
                            if (auditorDepts.length === 0) return alert("Please select at least one department.");
                            setShowDateStep(true);
                          }}
                          style={{ marginTop: 16, width: "100%", padding: 12, background: "#1e3a8a", color: "#fff", border: "none", borderRadius: 8, fontWeight: 700, cursor: "pointer" }}
                        >
                          Set Dates & Proposed Agenda →
                        </button>
                      </div>
                    ) : (
                      <div style={{ padding: 12, background: "#f0fdf4", borderRadius: 12, border: "1px solid #bbf7d0", marginBottom: 12, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <div style={{ fontSize: 13, color: "#166534", fontWeight: 600 }}>
                          Scope: {auditorDepts.join(", ")}
                        </div>
                        <button onClick={() => setShowDateStep(false)} style={{ background: "none", border: "none", color: "#1e3a8a", fontSize: 11, textDecoration: "underline", cursor: "pointer", fontWeight: 700 }}>Change Scope</button>
                      </div>
                    )}
                  </div>
                )}

                {/* DATE & AGENDA SECTION: Only shown if Lead Auditor AND ((not HQ Project) OR (showDateStep is true)) */}
                {isLeadAuditor && (((scheduleType !== 'hq' || MASTER_HQ.includes(modal.row)) || showDateStep)) && (
                  <>
                    <div style={{ ...st.dateRow, background: "#f8fafc", padding: "16px", borderRadius: 12, border: "1px solid #e2e8f0", marginBottom: 20 }}>
                      <div style={{ flex: 1 }}>
                        <div style={st.mLabel}>Start Date <span style={st.req}>*</span></div>
                        <input style={st.mInput} type="date" value={propStart} min={getMinDate(modal.month)}
                          onChange={e => { setPropStart(e.target.value); setModalError(""); }} />
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={st.mLabel}>End Date <span style={st.req}>*</span></div>
                        <input style={st.mInput} type="date" value={propEnd} min={propStart || getMinDate(modal.month)}
                          onChange={e => { setPropEnd(e.target.value); setModalError(""); }} />
                      </div>
                    </div>

                    <div style={{ fontWeight: 800, fontSize: 11, color: "#1e293b", margin: "24px 0 12px", textTransform: "uppercase", letterSpacing: 0.5 }}>AUDIT AGENDA</div>

                    <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 16 }}>
                      {agendaItems.map((item, idx) => (
                        <div
                          key={item.id}
                          style={{ ...st.agendaItemRow, cursor: "grab" }}
                          draggable
                          onDragStart={(e) => handleDragStart(e, item.id)}
                          onDragOver={handleDragOver}
                          onDrop={(e) => handleDrop(e, item.id)}
                          onDragEnd={handleDragEnd}
                        >
                          <div style={st.agendaIdx}>{idx + 1}</div>
                          <div style={{ ...st.agendaText, flex: 1 }}>{item.text}</div>
                          <button style={st.agendaRemove} onClick={() => handleRemoveAgendaItem(item.id)}>×</button>
                        </div>
                      ))}
                    </div>

                    <div style={{ display: "flex", gap: 10, marginBottom: 24 }}>
                      <input style={{ ...st.mInput, flex: 1, margin: 0 }} placeholder="Add agenda item..." value={newAgendaItem} onChange={(e) => setNewAgendaItem(e.target.value)} onKeyPress={(e) => e.key === "Enter" && handleAddAgendaItem()} />
                      <button style={st.agendaAddBtn} onClick={handleAddAgendaItem}>+ Add</button>
                    </div>

                    {modalError && <p style={{ color: "#ef4444", fontSize: 12, marginBottom: 16, fontWeight: 600 }}>{modalError}</p>}

                    <div style={st.mBtns}>
                      <button style={st.cancelBtn} onClick={() => setModal(null)}>Cancel</button>
                      <button style={st.primaryBtn} onClick={handleAuditorAccept}>
                        {scheduleType === 'internal' ? "Confirm Plan" : "Confirm & Notify Auditee →"}
                      </button>
                    </div>
                  </>
                )}
              </>
            )}

            {/* ── MODE: AUDITOR SUCCESS (Notification Sent to Auditee) ── */}
            {modal.mode === "auditor_response_success" && (
              <div style={{ textAlign: "center", padding: "10px 0" }}>
                <div style={{ marginBottom: 20 }}>
                  <h2 style={{ ...st.modalTitle, fontSize: 24, marginBottom: 8, textAlign: "left" }}>
                    {scheduleType === 'internal' ? "Plan Confirmed Successfully" : "Dates Sent Successfully"}
                  </h2>
                  <p style={{ color: "#5a6a7a", fontSize: 15, textAlign: "left" }}>
                    {scheduleType === 'internal'
                      ? "The audit plan has been finalized and confirmed."
                      : "The auditee has been notified and will review your proposed dates."}
                  </p>
                </div>

                <div style={{
                  background: "#f0fdf4",
                  border: "1px solid #bcf0da",
                  borderRadius: 12,
                  padding: "16px 20px",
                  color: "#065f46",
                  fontSize: 14,
                  textAlign: "left",
                  marginBottom: 24,
                  display: "flex",
                  alignItems: "center",
                  gap: 10
                }}>
                  <span> </span>
                  <span>
                    {scheduleType === 'internal'
                      ? `The audit for ${modal.row} is now scheduled and ready for execution.`
                      : `The Auditee for ${modal.row} can now confirm these dates in their profile.`}
                  </span>
                </div>

                <div style={{ ...st.modalInfoBox, background: "#fff", border: "none", padding: 0, marginBottom: 24 }}>
                  <div style={{ ...st.modalInfoRow, padding: "8px 0", borderBottom: "1px solid #f1f5f9" }}>
                    <span style={st.mik}>Proposed Start</span>
                    <span style={st.miv}>{propStart}</span>
                  </div>
                  <div style={{ ...st.modalInfoRow, padding: "8px 0" }}>
                    <span style={st.mik}>Proposed End</span>
                    <span style={st.miv}>{propEnd}</span>
                  </div>
                </div>

                <button
                  style={{
                    ...st.primaryBtn,
                    width: "100%",
                    padding: "16px",
                    fontSize: 15,
                    background: "linear-gradient(135deg, #1d4ed8, #2563eb)"
                  }}
                  onClick={() => setModal(null)}
                >
                  ← Back to Schedule
                </button>
              </div>
            )}

            {/* ── MODE: AUDITEE RESPONSE ── */}
            {modal.mode === "auditee_response" && (
              <>
                <div style={st.responseInfo}>
                  <p style={{ margin: "0 0 12px", fontSize: 14, color: "#1a2332" }}>
                    An audit has been scheduled for <strong>{modal.row}</strong> in{" "}
                    <strong>{modal.month} {YEAR_OF(modal.month)}</strong>.
                  </p>

                  <div style={st.modalInfoBox}>
                    <div style={st.modalInfoRow}>
                      <span style={st.mik}>👤 Lead Auditor(s)</span>
                      <span style={st.miv}>
                        {Array.isArray(modalCell?.auditor)
                          ? modalCell.auditor.map(email => registeredAuditors.find(a => a.email === email)?.full_name || email).join(", ")
                          : (registeredAuditors.find(a => a.email === modalCell?.auditor)?.full_name || modalCell?.auditor || "Not Assigned")}
                      </span>
                    </div>
                    <div style={st.modalInfoRow}>
                      <span style={st.mik}> Proposed Start</span>
                      <span style={{ ...st.miv, color: "#1d4ed8", fontWeight: 700 }}>
                        {modalCell?.propStart || modalCell?.newPropStart || (modalCell?.status === 'assigned' ? "Waiting for Auditor..." : "Not Set")}
                      </span>
                    </div>
                    <div style={{ ...st.modalInfoRow, border: "none" }}>
                      <span style={st.mik}> Proposed End</span>
                      <span style={{ ...st.miv, color: "#1d4ed8", fontWeight: 700 }}>
                        {modalCell?.propEnd || modalCell?.newPropEnd || (modalCell?.status === 'assigned' ? "Waiting for Auditor..." : "Not Set")}
                      </span>
                    </div>
                  </div>
                </div>

                {modalCell?.agenda && modalCell.agenda.length > 0 && (
                  <div style={{ marginTop: 24, padding: "16px", background: "#f8f9ff", borderRadius: 12, border: "1px solid #e0e7ef" }}>
                    <div style={{ fontWeight: 800, fontSize: 11, color: "#1e3a8a", marginBottom: 12, textTransform: "uppercase", letterSpacing: 0.5 }}>Proposed Agenda</div>
                    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                      {modalCell.agenda.map((item, idx) => (
                        <div key={idx} style={{ display: "flex", gap: 12, alignItems: "start", fontSize: 13, color: "#334155" }}>
                          <span style={{ fontWeight: 700, color: "#1e3a8a", minWidth: 20 }}>{idx + 1}.</span>
                          <span>{item.text}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div style={st.mLabel}>Your Decision</div>
                {isViewOnlyAuditee ? (
                  <div style={{ padding: 20, background: "#f8fafc", borderRadius: 12, border: "1px solid #e2e8f0", textAlign: "center", color: "#64748b" }}>
                    <p style={{ fontWeight: 700, color: "#1e3a8a", marginBottom: 4 }}>View Only Access</p>
                    <p style={{ fontSize: 13 }}>As {rawUserRole}, you have view-only access. The QMS Coordinator will confirm these dates.</p>
                  </div>
                ) : (
                  <div style={st.decisionGrid}>
                    <div style={st.acceptCard} onClick={handleAuditeeAccept}>
                      <div style={{ fontSize: 28, marginBottom: 8 }}>✅</div>
                      <div style={{ fontWeight: 700, color: "#2e7d32" }}>Accept &amp; Confirm</div>
                      <div style={{ fontSize: 12, color: "#5a6a7a", marginTop: 4 }}>
                        Dates are acceptable. Schedule confirmed!
                      </div>
                    </div>
                    <div style={st.rejectCard}>
                      <div style={{ fontSize: 28, marginBottom: 8 }}> </div>
                      <div style={{ fontWeight: 700, color: "#e65100" }}>Request Date Change</div>
                      <div style={{ fontSize: 12, color: "#5a6a7a", marginTop: 4 }}>
                        Propose alternate dates below.
                      </div>
                      <div style={st.dateRow}>
                        <div style={{ flex: 1 }}>
                          <div style={st.mLabel}>New Start <span style={st.req}>*</span></div>
                          <input style={st.mInput} type="date" value={propStart} min={getMinDate(modal.month)}
                            onChange={e => setPropStart(e.target.value)} />
                        </div>
                        <div style={{ flex: 1 }}>
                          <div style={st.mLabel}>New End <span style={st.req}>*</span></div>
                          <input style={st.mInput} type="date" value={propEnd} min={propStart || getMinDate(modal.month)}
                            onChange={e => setPropEnd(e.target.value)} />
                        </div>
                      </div>
                      <input style={{ ...st.mInput, marginTop: 8 }}
                        placeholder="Reason for change (optional)"
                        value={changeReason}
                        onChange={e => setChangeReason(e.target.value)} />
                      {modalError && <p style={st.errMsg}>{modalError}</p>}
                      <button style={{ ...st.primaryBtn, marginTop: 12, width: "100%" }}
                        onClick={handleAuditeeRequestChange}>
                        Submit Date Change Request →
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}

            {/* ── MODE: AUDITOR REVIEW AUDITEE CHANGE ── */}
            {modal.mode === "auditor_review" && (
              <>
                <div style={st.responseInfo}>
                  <p style={{ margin: "0 0 12px", fontSize: 14, color: "#1a2332" }}>
                    <strong>{modal.row}</strong> requested a date change for the audit in{" "}
                    <strong>{modal.month} {YEAR_OF(modal.month)}</strong>.
                  </p>
                  <div style={st.dateDisplay}>
                    <span> Requested Dates: <strong>{modalCell?.newPropStart}</strong> to <strong>{modalCell?.newPropEnd}</strong></span>
                  </div>
                  {modalCell?.changeReason && (
                    <p style={{ fontSize: 13, background: "#f1f5f9", padding: "8px 12px", borderRadius: 8, marginTop: 8 }}>
                      <strong>Reason:</strong> {modalCell.changeReason}
                    </p>
                  )}
                </div>

                <div style={st.mLabel}>Update Schedule</div>
                {isViewOnlyAuditee ? (
                  <div style={{ padding: 20, background: "#f8fafc", borderRadius: 12, border: "1px solid #e2e8f0", textAlign: "center", color: "#64748b" }}>
                    <p style={{ fontWeight: 700, color: "#1e3a8a", marginBottom: 4 }}>View Only Access</p>
                    <p style={{ fontSize: 13 }}>As {rawUserRole}, you have view-only access. The QMS Coordinator will confirm these dates.</p>
                  </div>
                ) : (
                  <div style={st.decisionGrid}>
                    <div style={st.acceptCard} onClick={handleAuditorAcceptChange}>
                      <div style={{ fontSize: 24, marginBottom: 8 }}>✅</div>
                      <div style={{ fontWeight: 700, color: "#2e7d32" }}>Accept Changes</div>
                      <div style={{ fontSize: 11, color: "#5a6a7a", marginTop: 4 }}>
                        Move audit to requested dates.
                      </div>
                    </div>
                    <div style={st.rejectCard}>
                      <div style={{ fontSize: 24, marginBottom: 8 }}>🔄</div>
                      <div style={{ fontWeight: 700, color: "#e65100" }}>Revise Dates</div>
                      <div style={{ fontSize: 11, color: "#5a6a7a", marginTop: 4 }}>
                        Set alternate dates and send back.
                      </div>
                      <div style={{ ...st.dateRow, marginTop: 12 }}>
                        <div style={{ flex: 1 }}>
                          <div style={st.mLabel}>Start <span style={st.req}>*</span></div>
                          <input style={st.mInput} type="date" value={revStart} min={getMinDate(modal.month)}
                            onChange={e => setRevStart(e.target.value)} />
                        </div>
                        <div style={{ flex: 1 }}>
                          <div style={st.mLabel}>End <span style={st.req}>*</span></div>
                          <input style={st.mInput} type="date" value={revEnd} min={revStart || getMinDate(modal.month)}
                            onChange={e => setRevEnd(e.target.value)} />
                        </div>
                      </div>
                      {modalError && <p style={st.errMsg}>{modalError}</p>}
                      <button style={{ ...st.primaryBtn, marginTop: 12, width: "100%" }}
                        onClick={handleAuditorRejectChange}>
                        Save &amp; Notify Auditee →
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}

            {/* ── MODE: MANAGER REVIEW DATE CHANGE ── */}
            {modal.mode === "manager_review" && (
              <>
                <div style={st.warningBox}>
                  <strong>{modalCell?.requestedBy === "auditee" ? "Auditee" : "Auditor"}</strong> has
                  requested a date change for this audit.
                </div>

                <div style={st.mLabel}>Current Proposed Dates</div>
                <div style={st.dateDisplay}>
                  {modalCell?.propStart} → {modalCell?.propEnd}
                </div>

                <div style={st.mLabel}>Requested New Dates</div>
                <div style={{ ...st.dateDisplay, background: "#fff3e0", border: "1px solid #ffcc80", color: "#e65100" }}>
                  {modalCell?.newPropStart} → {modalCell?.newPropEnd}
                </div>

                {modalCell?.changeReason && (
                  <>
                    <div style={st.mLabel}>Reason</div>
                    <div style={{ ...st.dateDisplay, background: "#f9fafb" }}>
                      {modalCell.changeReason}
                    </div>
                  </>
                )}

                <div style={st.mLabel}>Your Decision</div>
                <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 8 }}>
                  <button style={{ ...st.primaryBtn, background: "linear-gradient(135deg,#2e7d32,#388e3c)" }}
                    onClick={handleManagerAcceptChange}>
                    Accept Requested Dates
                  </button>

                  <div style={{ border: "1px solid #e0e7ef", borderRadius: 10, padding: "16px" }}>
                    <div style={{ fontWeight: 600, color: "#1a2332", marginBottom: 10, fontSize: 13 }}>
                      OR set different revised dates:
                    </div>
                    <div style={st.dateRow}>
                      <div style={{ flex: 1 }}>
                        <div style={st.mLabel}>Revised Start</div>
                        <input style={st.mInput} type="date" value={revStart} min={getMinDate(modal.month)}
                          onChange={e => { setRevStart(e.target.value); setModalError(""); }} />
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={st.mLabel}>Revised End</div>
                        <input style={st.mInput} type="date" value={revEnd} min={revStart || getMinDate(modal.month)}
                          onChange={e => { setRevEnd(e.target.value); setModalError(""); }} />
                      </div>
                    </div>
                    {modalError && <p style={st.errMsg}>{modalError}</p>}
                    <button style={{ ...st.primaryBtn, marginTop: 12, width: "100%", background: "linear-gradient(135deg,#e65100,#f57c00)" }}
                      onClick={handleManagerRejectChange}>
                      Send Revised Dates Back
                    </button>
                  </div>
                </div>
              </>
            )}

            {/* ── MODE: AGENDA CREATION (Auditor) ── */}
            {modal.mode === "agenda_creation" && (
              <div style={{ textAlign: "left" }}>
                <h2 style={{ ...st.modalTitle, fontSize: 24, marginBottom: 4 }}>Audit Schedule — Creation of Agenda</h2>
                <p style={{ color: "#64748b", fontSize: 13, marginBottom: 20 }}>Auditee accepted. Finalize the agenda below.</p>

                <div style={st.successNotice}>
                  Auditee confirmed the schedule. Please finalize the audit agenda.
                </div>

                <div style={{ ...st.modalInfoBox, background: "transparent", border: "none", padding: 0, marginBottom: 20 }}>
                  <div style={{ display: "flex", gap: 40, marginBottom: 12 }}>
                    <span style={{ color: "#64748b", fontSize: 14, width: 120 }}>Auditee</span>
                    <span style={{ color: "#1e3a8a", fontSize: 14, fontWeight: 700 }}>{modal.row}</span>
                  </div>
                  <div style={{ display: "flex", gap: 40, marginBottom: 12 }}>
                    <span style={{ color: "#64748b", fontSize: 14, width: 120 }}>Confirmed Start</span>
                    <span style={{ color: "#1e3a8a", fontSize: 14, fontWeight: 700 }}>{modalCell?.propStart}</span>
                  </div>
                  <div style={{ display: "flex", gap: 40 }}>
                    <span style={{ color: "#64748b", fontSize: 14, width: 120 }}>Confirmed End</span>
                    <span style={{ color: "#1e3a8a", fontSize: 14, fontWeight: 700 }}>{modalCell?.propEnd}</span>
                  </div>
                </div>

                <div style={{ fontWeight: 800, fontSize: 11, color: "#1e293b", margin: "24px 0 12px", textTransform: "uppercase", letterSpacing: 0.5 }}>AGENDA ITEMS</div>

                <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 20 }}>
                  {agendaItems.map((item, idx) => (
                    <div
                      key={item.id}
                      style={{ ...st.agendaItemRow, cursor: "grab" }}
                      draggable
                      onDragStart={(e) => handleDragStart(e, item.id)}
                      onDragOver={handleDragOver}
                      onDrop={(e) => handleDrop(e, item.id)}
                      onDragEnd={handleDragEnd}
                    >
                      <div style={st.agendaIdx}>{idx + 1}</div>
                      <div style={st.agendaText}>{item.text}</div>
                      <button style={st.agendaRemove} onClick={() => handleRemoveAgendaItem(item.id)}>×</button>
                    </div>
                  ))}
                </div>

                <div style={{ display: "flex", gap: 10, marginBottom: 24 }}>
                  <input
                    style={{ ...st.mInput, flex: 1, margin: 0 }}
                    placeholder="Add agenda item..."
                    value={newAgendaItem}
                    onChange={(e) => setNewAgendaItem(e.target.value)}
                    onKeyPress={(e) => e.key === "Enter" && handleAddAgendaItem()}
                  />
                  <button style={st.agendaAddBtn} onClick={handleAddAgendaItem}>+ Add</button>
                </div>

                <button
                  style={{ ...st.primaryBtn, width: "100%", padding: "16px", borderRadius: 12, background: "linear-gradient(135deg, #1d4ed8, #2563eb)" }}
                  onClick={handleConfirmAgenda}
                >
                  {scheduleType === 'internal' ? "Confirm Plan" : "Confirm & Notify Auditee →"}
                </button>
              </div>
            )}

            {/* ── MODE: AGENDA REVIEW (Auditor/Auditee) ── */}
            {modal.mode === "agenda_review" && (
              <div style={{ textAlign: "left" }}>
                <h2 style={{ ...st.modalTitle, fontSize: 24, marginBottom: 4 }}>Audit Schedule — Review Agenda</h2>
                <p style={{ color: "#64748b", fontSize: 14, marginBottom: 20 }}>Please review and confirm the proposed audit agenda.</p>

                <div style={{ ...st.modalInfoBox, background: "#f8fafc", padding: "16px 20px", borderRadius: 12, marginBottom: 20 }}>
                  <div style={{ display: "flex", gap: 40, marginBottom: 8 }}>
                    <span style={{ color: "#64748b", fontSize: 13, width: 100 }}>Confirmed Start</span>
                    <span style={{ color: "#1e3a8a", fontSize: 13, fontWeight: 700 }}>{modalCell?.propStart}</span>
                  </div>
                  <div style={{ display: "flex", gap: 40 }}>
                    <span style={{ color: "#64748b", fontSize: 13, width: 100 }}>Confirmed End</span>
                    <span style={{ color: "#1e3a8a", fontSize: 13, fontWeight: 700 }}>{modalCell?.propEnd}</span>
                  </div>
                </div>

                <div style={{ fontWeight: 800, fontSize: 11, color: "#1e293b", margin: "24px 0 12px", textTransform: "uppercase", letterSpacing: 0.5 }}>PROPOSED AGENDA</div>

                <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 32 }}>
                  {modalCell?.agenda?.map((item, idx) => (
                    <div
                      key={item.id}
                      style={{ ...st.agendaItemRow, cursor: "grab" }}
                      draggable
                      onDragStart={(e) => handleDragStart(e, item.id)}
                      onDragOver={handleDragOver}
                      onDrop={(e) => handleDrop(e, item.id)}
                      onDragEnd={handleDragEnd}
                    >
                      <div style={st.agendaIdx}>{idx + 1}</div>
                      <div style={st.agendaText}>{item.text}</div>
                    </div>
                  ))}
                </div>

                <div style={st.mLabel}>Your Decision</div>
                {isViewOnlyAuditee ? (
                  <div style={{ padding: 20, background: "#f8fafc", borderRadius: 12, border: "1px solid #e2e8f0", textAlign: "center", color: "#64748b" }}>
                    <p style={{ fontWeight: 700, color: "#1e3a8a", marginBottom: 4 }}>View Only Access</p>
                    <p style={{ fontSize: 13 }}>As {rawUserRole}, you have view-only access. The QMS Coordinator will confirm these dates.</p>
                  </div>
                ) : (
                  <div style={st.decisionGrid}>
                    <div style={st.acceptCard} onClick={handleAcceptAgenda}>
                      <div style={{ fontSize: 28, marginBottom: 8 }}>✅</div>
                      <div style={{ fontWeight: 700, color: "#2e7d32" }}>Accept Everything</div>
                      <div style={{ fontSize: 12, color: "#5a6a7a", marginTop: 4 }}>
                        Schedule and Agenda are acceptable.
                      </div>
                    </div>
                    <div style={st.rejectCard}>
                      <div style={{ fontSize: 28, marginBottom: 8 }}>🔄</div>
                      <div style={{ fontWeight: 700, color: "#e65100" }}>Request Date Change</div>
                      <div style={{ fontSize: 12, color: "#5a6a7a", marginTop: 4 }}>
                        Propose alternate dates below.
                      </div>
                      <div style={st.dateRow}>
                        <div style={{ flex: 1 }}>
                          <div style={st.mLabel}>New Start <span style={st.req}>*</span></div>
                          <input style={st.mInput} type="date" value={propStart}
                            onChange={e => { setPropStart(e.target.value); setModalError(""); }} />
                        </div>
                        <div style={{ flex: 1 }}>
                          <div style={st.mLabel}>New End <span style={st.req}>*</span></div>
                          <input style={st.mInput} type="date" value={propEnd}
                            onChange={e => { setPropEnd(e.target.value); setModalError(""); }} />
                        </div>
                      </div>
                      <input style={{ ...st.mInput, marginTop: 8 }}
                        placeholder="Reason for change (optional)"
                        value={changeReason}
                        onChange={e => setChangeReason(e.target.value)} />
                      {modalError && <p style={st.errMsg}>{modalError}</p>}
                      <button style={{ ...st.primaryBtn, marginTop: 12, width: "100%", background: "#e65100" }}
                        onClick={handleAuditeeRequestChange}>
                        Submit Date Change Request →
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ── MODE: VIEW ── */}
            {modal.mode === "view" && (
              <>
                <div style={st.mLabel}>Current Status</div>
                <div style={{
                  padding: "10px 14px", borderRadius: 8, marginBottom: 16,
                  background: modalCell?.status === "confirmed" ? "#e8f5e9"
                    : modalCell?.status === "date_change_requested" ? "#fff3e0"
                      : modalCell?.status === "auditee_accepted" ? "#fdf4ff"
                        : modalCell?.status === "agenda_shared" ? "#f0f9ff"
                          : "#e3f2fd",
                  color: modalCell?.status === "confirmed" ? "#2e7d32"
                    : modalCell?.status === "date_change_requested" ? "#e65100"
                      : modalCell?.status === "auditee_accepted" ? "#a21caf"
                        : modalCell?.status === "agenda_shared" ? "#0369a1"
                          : "#1565c0",
                  fontWeight: 700, fontSize: 14,
                }}>
                  {modalCell?.status === "confirmed" ? "✓ Fully Confirmed"
                    : modalCell?.status === "date_change_requested" ? "⚠ Date Change Requested"
                      : modalCell?.status === "auditee_accepted" ? "● Awaiting Agenda Creation"
                        : modalCell?.status === "agenda_shared" ? "● Awaiting Final Approval"
                          : modalCell?.status === "aud_accepted" ? "● Awaiting Auditee Response"
                            : modalCell?.status === "assigned" ? "● Assigned — Awaiting Auditor Response"
                              : "● Planned"}
                </div>

                {/* History */}
                {modalCell?.history && modalCell.history.length > 0 && (
                  <>
                    <div style={st.mLabel}>History</div>
                    <div style={{ display: "flex", flexDirection: "column", gap: 6, marginBottom: 16 }}>
                      {modalCell.history.map((h, i) => (
                        <div key={i} style={st.historyItem}>
                          <span style={{ fontWeight: 600, color: "#0d47a1" }}>{h.action}</span>
                          <span style={{ color: "#5a6a7a", fontSize: 12 }}> by {h.by} on {h.date}</span>
                          {h.start && <span style={{ color: "#374151", fontSize: 12 }}> | {h.start} → {h.end}</span>}
                        </div>
                      ))}
                    </div>
                  </>
                )}

                {/* Agenda View for Manager/Others */}
                {modalCell?.agenda && modalCell.agenda.length > 0 && (
                  <>
                    <div style={st.mLabel}>Proposed Agenda</div>
                    <div style={{ padding: "12px", background: "#f8fafc", borderRadius: 10, border: "1px solid #e2e8f0" }}>
                      {modalCell.agenda.map((item, idx) => (
                        <div key={idx} style={{ display: "flex", gap: 8, fontSize: 13, marginBottom: 6, color: "#334155" }}>
                          <span style={{ fontWeight: 700, color: "#1e3a8a" }}>{idx + 1}.</span>
                          <span>{item.text}</span>
                        </div>
                      ))}
                    </div>
                  </>
                )}

                <div style={{ ...st.mBtns, marginTop: 20 }}>
                  <button style={st.cancelBtn} onClick={() => setModal(null)}>Close</button>
                </div>
              </>
            )}

          </div>
        </div>
      )}

      {showPreviewModal && (
        <DownloadSchedulePreview
          onClose={() => setShowPreviewModal(false)}
          cellData={cellData}
          scheduleType={scheduleType}
          dynamicHQ={dynamicHQ}
          dynamicHQProjects={dynamicHQProjects}
          dynamicInternalProjects={dynamicInternalProjects}
          fyStart={fyStart}
          fyEnd={fyEnd}
          MONTHS_Y1={MONTHS_Y1}
          MONTHS_Y2={MONTHS_Y2}
          filteredRows={filteredRows}
        />
      )}

    </div>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────
const st = {
  page: { minHeight: "100vh", backgroundColor: "#f0f4f8", fontFamily: "'Segoe UI', sans-serif" },
  header: {
    background: "linear-gradient(90deg, #0d47a1 0%, #1976d2 60%, #42a5f5 100%)",
    padding: "0 32px", height: 64, display: "flex", alignItems: "center",
    justifyContent: "space-between", boxShadow: "0 2px 12px rgba(13,71,161,0.3)",
  },
  headerTitle: { color: "#fff", fontSize: 20, fontWeight: 700, margin: 0 },
  headerBtn: {
    background: "rgba(255,255,255,0.15)", border: "1px solid rgba(255,255,255,0.3)",
    color: "#fff", padding: "7px 18px", borderRadius: 8, cursor: "pointer", fontSize: 13, fontWeight: 600,
  },
  userBadge: {
    display: "flex", flexDirection: "column", alignItems: "flex-end",
  },
  userRoleTag: {
    fontSize: 10, fontWeight: 800, color: "#90caf9", letterSpacing: 0.5,
  },
  userNameText: {
    fontSize: 13, fontWeight: 600, color: "#fff", marginTop: -2,
  },
  filterBar: {
    background: "#fff", padding: "12px 20px", borderRadius: 12,
    marginBottom: 16, border: "1px solid #e0e7ef", display: "flex",
    gap: 20, alignItems: "center", boxShadow: "0 1px 4px rgba(0,0,0,0.04)",
  },
  searchInput: {
    width: "100%", padding: "10px 12px 10px 36px", border: "1.5px solid #e0e7ef",
    borderRadius: 10, fontSize: 13, outline: "none", transition: "border-color 0.2s",
  },
  filterCheck: {
    display: "flex", alignItems: "center", gap: 8, fontSize: 13,
    color: "#374151", fontWeight: 600, cursor: "pointer",
  },
  personalHint: {
    fontSize: 12, color: "#5a6a7a", background: "#f8f9ff",
    padding: "6px 12px", borderRadius: 8, border: "1px solid #e0e7ef",
  },
  content: { padding: "24px", maxWidth: 1500, margin: "0 auto" },
  pageHeader: { display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16 },
  pageTitle: { color: "#0d47a1", fontSize: 22, fontWeight: 700, margin: "0 0 4px" },
  pageSub: { color: "#5a6a7a", fontSize: 13, margin: 0 },
  notifBell: {
    background: "#fff3e0", border: "1px solid #ffcc80", borderRadius: 20,
    padding: "6px 16px", fontSize: 13, fontWeight: 600, color: "#e65100",
  },
  notifPanel: {
    background: "#fff", border: "1px solid #e0e7ef", borderRadius: 12,
    padding: "16px", marginBottom: 16, boxShadow: "0 1px 8px rgba(0,0,0,0.06)",
  },
  notifHeader: {
    fontWeight: 700, color: "#0d47a1", fontSize: 14, marginBottom: 10,
    display: "flex", justifyContent: "space-between", alignItems: "center",
  },
  notifClear: {
    background: "none", border: "1px solid #d0d8e8", borderRadius: 6,
    padding: "3px 10px", fontSize: 12, cursor: "pointer", color: "#5a6a7a",
  },
  notifItem: {
    display: "flex", justifyContent: "space-between", alignItems: "center",
    padding: "8px 0", borderBottom: "1px solid #f0f4f8", fontSize: 13,
  },
  notifMsg: { color: "#1a2332", flex: 1 },
  notifTime: { color: "#9eaabf", fontSize: 11, marginLeft: 12 },
  statusRow: { display: "flex", gap: 12, marginBottom: 16, flexWrap: "nowrap", overflowX: "auto", paddingBottom: 8 },
  statusChip: {
    display: "flex", flexDirection: "column", alignItems: "center",
    padding: "10px 16px", borderRadius: 10, minWidth: 140, border: "1px solid rgba(0,0,0,0.08)",
    flexShrink: 0,
  },
  statusCount: { fontSize: 22, fontWeight: 800 },
  statusLabel: { fontSize: 11, fontWeight: 600, marginTop: 2, textTransform: "uppercase", letterSpacing: 0.4 },
  legendRow: { display: "flex", gap: 16, marginBottom: 18, flexWrap: "nowrap", overflowX: "auto", paddingBottom: 10, alignItems: "center" },
  legendItem: { display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: "#4b5563", fontWeight: 600, cursor: "pointer", whiteSpace: "nowrap", flexShrink: 0 },
  legendDot: { width: 16, height: 16, borderRadius: 4, display: "inline-block", flexShrink: 0 },
  infoCard: {
    background: "#fff", borderRadius: 12, padding: "16px 24px",
    display: "flex", alignItems: "center", justifyContent: "space-between",
    marginBottom: 12, boxShadow: "0 1px 8px rgba(0,0,0,0.06)", flexWrap: "wrap", gap: 12,
  },
  tableCard: {
    background: "#fff", borderRadius: 14, overflow: "hidden",
    boxShadow: "0 2px 16px rgba(0,0,0,0.07)", marginBottom: 20,
  },
  table: { borderCollapse: "collapse", width: "100%", fontSize: 11, minWidth: 1000 },
  thUnit: {
    background: "#1565c0", color: "#fff", padding: "10px 14px",
    border: "1px solid #1976d2", fontWeight: 700, minWidth: 180,
    textAlign: "left", whiteSpace: "nowrap", fontSize: 11, verticalAlign: "middle",
  },
  thYear: {
    background: "#0d47a1", color: "#fff", padding: "8px",
    border: "1px solid #1565c0", fontWeight: 700, textAlign: "center", fontSize: 12,
  },
  thYear2026: {
    background: "#1a237e", color: "#fff", padding: "8px",
    border: "1px solid #283593", fontWeight: 700, textAlign: "center", fontSize: 12,
  },
  thYearTotal: {
    background: "#00695c", color: "#fff", padding: "8px 6px",
    border: "1px solid #004d40", fontWeight: 700, textAlign: "center",
    fontSize: 10, whiteSpace: "pre-line", minWidth: 52, verticalAlign: "middle",
  },
  thGrand: {
    background: "#0d47a1", color: "#fff", padding: "8px 6px",
    border: "1px solid #0a357a", fontWeight: 700, textAlign: "center",
    fontSize: 10, whiteSpace: "pre-line", minWidth: 52, verticalAlign: "middle",
  },
  thMonth: {
    background: "#1976d2", color: "#fff", padding: "7px 8px",
    border: "1px solid #1565c0", fontWeight: 600, textAlign: "center", minWidth: 38, fontSize: 11,
  },
  thMonth2026: {
    background: "#283593", color: "#fff", padding: "7px 8px",
    border: "1px solid #1a237e", fontWeight: 600, textAlign: "center", minWidth: 38, fontSize: 11,
  },
  sectionHeader: {
    background: "#e8eef4", color: "#0d47a1", fontWeight: 700,
    padding: "6px 14px", fontSize: 12, border: "1px solid #d0dcea", letterSpacing: 0.4,
  },
  rowLabel: {
    padding: "5px 14px", border: "1px solid #e0e7ef",
    color: "#1a2332", fontSize: 11, whiteSpace: "nowrap",
  },
  cell: {
    padding: "5px 6px", border: "1px solid #e0e7ef",
    textAlign: "center", minWidth: 38, transition: "background 0.15s", userSelect: "none", fontSize: 12,
  },
  subTotalCell: {
    padding: "5px 8px", border: "1px solid #c8d8e8",
    textAlign: "center", background: "#f0f7ff", color: "#00695c", fontWeight: 700, fontSize: 11,
  },
  grandCell: {
    padding: "5px 8px", border: "1px solid #c8d8e8",
    textAlign: "center", background: "#e8f0ff", color: "#0d47a1", fontWeight: 700, fontSize: 11,
  },
  // Modal
  overlay: {
    position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)",
    display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000,
  },
  modalCard: {
    background: "#fff", borderRadius: 16, padding: "28px 32px",
    width: "100%", maxWidth: 520, boxShadow: "0 8px 40px rgba(0,0,0,0.18)",
    maxHeight: "90vh", overflowY: "auto",
  },
  modalTop: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 },
  modalTitle: { color: "#0d47a1", fontSize: 18, fontWeight: 700, margin: 0 },
  closeBtn: { background: "none", border: "none", fontSize: 18, cursor: "pointer", color: "#5a6a7a" },
  modalInfoBox: {
    background: "#f0f7ff", border: "1px solid #bbdefb",
    borderRadius: 10, padding: "14px 16px", marginBottom: 18,
  },
  modalInfoRow: { display: "flex", gap: 12, fontSize: 13, marginBottom: 5 },
  mik: { fontWeight: 600, color: "#5a6a7a", minWidth: 110 },
  miv: { color: "#0d47a1", fontWeight: 600 },
  mLabel: {
    fontSize: 11, fontWeight: 800, color: "#374151",
    textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: 7, marginTop: 12,
  },
  mSelect: {
    width: "100%", padding: "11px 14px", border: "1.5px solid #d0d8e8",
    borderRadius: 8, fontSize: 14, color: "#1a2332", background: "#f8f9ff", outline: "none",
  },
  mInput: {
    width: "100%", padding: "10px 12px", border: "1.5px solid #d0d8e8",
    borderRadius: 8, fontSize: 13, color: "#1a2332", background: "#f8f9ff",
    outline: "none", boxSizing: "border-box",
  },
  dateRow: { display: "flex", gap: 12, marginTop: 8 },
  noticeBox: {
    fontSize: 12, color: "#2e7d32", background: "#e8f5e9",
    border: "1px solid #a5d6a7", padding: "10px 14px", borderRadius: 8, margin: "14px 0",
  },
  warningBox: {
    fontSize: 13, color: "#e65100", background: "#fff3e0",
    border: "1px solid #ffcc80", padding: "12px 16px", borderRadius: 8, marginBottom: 12,
  },
  errMsg: { color: "#d32f2f", fontSize: 12, margin: "6px 0 0" },
  req: { color: "#d32f2f" },
  mBtns: { display: "flex", gap: 12, marginTop: 16 },
  cancelBtn: {
    flex: 1, padding: "11px", background: "#fff", color: "#1565c0",
    border: "2px solid #1565c0", borderRadius: 8, fontWeight: 600, cursor: "pointer", fontSize: 14,
  },
  primaryBtn: {
    flex: 2, padding: "11px",
    background: "linear-gradient(135deg, #1565c0, #1976d2)",
    color: "#fff", border: "none", borderRadius: 8, fontWeight: 600, cursor: "pointer", fontSize: 14,
  },
  decisionGrid: { display: "flex", gap: 16, marginTop: 8 },
  acceptCard: {
    flex: 1, border: "2px solid #a5d6a7", borderRadius: 12, padding: "20px 16px",
    textAlign: "center", cursor: "pointer", background: "#f1f8f1",
    transition: "all 0.2s",
  },
  rejectCard: {
    flex: 1, border: "2px solid #ffcc80", borderRadius: 12, padding: "20px 16px",
    textAlign: "center", background: "#fff8f0",
  },
  responseInfo: {
    background: "#f0f7ff", border: "1px solid #bbdefb",
    borderRadius: 10, padding: "14px 16px", marginBottom: 12,
  },
  dateDisplay: {
    background: "#f8f9ff", border: "1px solid #e0e7ef",
    borderRadius: 8, padding: "10px 14px", fontSize: 13, color: "#1a2332", fontWeight: 500,
  },
  successNotice: {
    background: "#f0fdf4", border: "1px solid #bcf0da",
    borderRadius: 12, padding: "12px 16px", color: "#15803d",
    fontSize: 13, marginBottom: 24,
  },
  agendaItemRow: {
    display: "flex", alignItems: "center", gap: 12,
    background: "#f8fafc", border: "1px solid #e2e8f0",
    borderRadius: 10, padding: "10px 16px",
  },
  agendaIdx: {
    width: 28, height: 28, borderRadius: "50%",
    background: "#2563eb", color: "#fff",
    display: "flex", alignItems: "center", justifyContent: "center",
    fontSize: 12, fontWeight: 700, flexShrink: 0,
  },
  agendaText: {
    flex: 1, fontSize: 13, color: "#334155",
  },
  agendaRemove: {
    background: "transparent", border: "none", color: "#ef4444",
    fontSize: 20, cursor: "pointer", fontWeight: 700,
  },
  agendaAddBtn: {
    background: "#f0f9ff", border: "1px solid #bae6fd",
    color: "#0284c7", borderRadius: 10, padding: "0 20px",
    fontWeight: 700, cursor: "pointer", fontSize: 13,
  },
  historyItem: {
    background: "#f8f9ff", border: "1px solid #e0e7ef",
    borderRadius: 8, padding: "8px 12px", fontSize: 13,
  },
};
