import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import API from '../../api/axios';
import { useDynamicMasterData } from '../../hooks/useDynamicMasterData';

// ── Fixed rows (always shown, exactly like the reference image) ───────────────
const HQ_FUNCTIONS = [
  "CMPC", "Competency Cell", "Contracts and Claims", "Digital",
  "EDRC", "Formwork", "ISD", "L&D", "O&M", "PCF",
  "Project Control", "Q&C", "QMS", "Risk Management", "SCM", "Tendering",
];

// FY months: Apr–Dec of year1, then Jan–Mar of year2
const Y1_MONTHS_FULL = ["April","May","June","July","August","September","October","November","December"];
const Y2_MONTHS_FULL = ["January","February","March"];


const SHORT = {
  June:"Jun", July:"Jul", August:"Aug", September:"Sep",
  October:"Oct", November:"Nov", December:"Dec",
  January:"Jan", February:"Feb", March:"Mar",
};

// Map YYYY-MM string to month name
const monthNumToName = {
  "01":"January","02":"February","03":"March","04":"April",
  "05":"May","06":"June","07":"July","08":"August",
  "09":"September","10":"October","11":"November","12":"December",
};

export default function AuditCalendar() {
  const { projects: PROJECTS } = useDynamicMasterData();
  const navigate = useNavigate();
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);

  const now = new Date();
  const nowMonth = now.getMonth() + 1;
  const nowYear = now.getFullYear();
  // FY starts April; if current month >= 4, FY year = current year, else previous year
  const defaultFY = nowMonth >= 4 ? nowYear : nowYear - 1;
  const [selectedFY, setSelectedFY] = useState(defaultFY);

  useEffect(() => { fetchPlans(); }, []);

  const fetchPlans = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await API.get('/audit/plans/', {
        headers: { Authorization: `Token ${token}` },
      });
      setPlans(res.data);
    } catch (err) {
      console.error('Failed to load plans:', err);
    } finally {
      setLoading(false);
    }
  };

  // Build a set of "unit|monthName" keys from the fetched plans for selectedFY
  const buildPlanSet = () => {
    const set = new Set();
    plans.forEach(plan => {
      plan.audit_months.forEach(ym => {
        const [yStr, mStr] = ym.split('-');
        const year = parseInt(yStr, 10);
        const monthName = monthNumToName[mStr];
        if (!monthName) return;

        // Determine if this month belongs to selectedFY
        const isY1 = (year === selectedFY && Y1_MONTHS_FULL.includes(monthName));
        const isY2 = (year === selectedFY + 1 && Y2_MONTHS_FULL.includes(monthName));
        if (!isY1 && !isY2) return;

        // Add all units for this plan
        const units = plan.audit_type === 'hq'
          ? plan.hq_functions
          : [...plan.projects, ...plan.departments];
        units.forEach(u => set.add(`${u}|${monthName}`));
      });
    });
    return set;
  };

  const planSet = buildPlanSet();

  const cellHas = (unit, month) => planSet.has(`${unit}|${month}`);

  // Row totals
  const rowY1Total = (unit) => Y1_MONTHS_FULL.filter(m => cellHas(unit, m)).length;
  const rowY2Total = (unit) => Y2_MONTHS_FULL.filter(m => cellHas(unit, m)).length;
  const rowGrand  = (unit) => rowY1Total(unit) + rowY2Total(unit);

  // Section header totals (sum of all units in that section per month)
  const sectionMonthCount = (units, month) => units.filter(u => cellHas(u, month)).length;
  const sectionY1Total    = (units) => Y1_MONTHS_FULL.reduce((s,m) => s + sectionMonthCount(units,m), 0);
  const sectionY2Total    = (units) => Y2_MONTHS_FULL.reduce((s,m) => s + sectionMonthCount(units,m), 0);
  const sectionGrand      = (units) => sectionY1Total(units) + sectionY2Total(units);

  // Grand total row
  const allUnits = [...HQ_FUNCTIONS, ...PROJECTS];
  const grandMonthCount = (month) => sectionMonthCount(allUnits, month);
  const grandY1 = Y1_MONTHS_FULL.reduce((s,m) => s + grandMonthCount(m), 0);
  const grandY2 = Y2_MONTHS_FULL.reduce((s,m) => s + grandMonthCount(m), 0);
  const grandTotal = grandY1 + grandY2;

  const renderUnitRow = (unit, isEven) => {
    const g = rowGrand(unit);
    return (
      <tr key={unit} style={{ background: isEven ? '#ffffff' : '#f9fbfd' }}>
        <td style={st.unitCell}>{unit}</td>
        {Y1_MONTHS_FULL.map(m => (
          <td key={m} style={st.cell}>{cellHas(unit, m) ? '1' : ''}</td>
        ))}
        <td style={st.totalCell}>{rowY1Total(unit) || ''}</td>
        {Y2_MONTHS_FULL.map(m => (
          <td key={m} style={st.cell}>{cellHas(unit, m) ? '1' : ''}</td>
        ))}
        <td style={st.totalCell}>{rowY2Total(unit) || ''}</td>
        <td style={st.grandCell}>{g || ''}</td>
      </tr>
    );
  };

  const renderSectionHeader = (label, units) => (
    <tr key={label} style={{ background: '#dde6f0', fontWeight: 700 }}>
      <td style={{ ...st.unitCell, fontWeight: 700, paddingLeft: 8 }}>{label}</td>
      {Y1_MONTHS_FULL.map(m => (
        <td key={m} style={{ ...st.cell, fontWeight: 700 }}>
          {sectionMonthCount(units, m) || ''}
        </td>
      ))}
      <td style={{ ...st.totalCell, fontWeight: 700 }}>{sectionY1Total(units) || ''}</td>
      {Y2_MONTHS_FULL.map(m => (
        <td key={m} style={{ ...st.cell, fontWeight: 700 }}>
          {sectionMonthCount(units, m) || ''}
        </td>
      ))}
      <td style={{ ...st.totalCell, fontWeight: 700 }}>{sectionY2Total(units) || ''}</td>
      <td style={{ ...st.grandCell, fontWeight: 700 }}>{sectionGrand(units) || ''}</td>
    </tr>
  );

  const fyOptions = [2023, 2024, 2025, 2026, 2027];

  return (
    <div style={st.page}>
      {/* ── Header ── */}
      <div style={st.topBar}>
        {/* Logo */}
        <div style={st.logoArea}>
          <div style={st.logoCircle}>LT</div>
          <div>
            <div style={st.logoName}>L&amp;T Construction</div>
            <div style={st.logoSub}>Transportation Infrastructure</div>
          </div>
        </div>

        {/* Title */}
        <h2 style={st.title}>
          Audit Programme FY {selectedFY}–{String(selectedFY + 1).slice(-2)}
        </h2>

        {/* Controls */}
        <div style={st.controls}>
          <div style={st.refNo}>RBF-HOF-QMS-PS-002-C</div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 6 }}>
            <select
              value={selectedFY}
              onChange={e => setSelectedFY(parseInt(e.target.value, 10))}
              style={st.select}
            >
              {fyOptions.map(y => (
                <option key={y} value={y}>FY {y}–{String(y + 1).slice(-2)}</option>
              ))}
            </select>
            <button style={st.backBtn} onClick={() => navigate('/dashboard')}>
              ← Dashboard
            </button>
          </div>
        </div>
      </div>

      {/* ── Table ── */}
      <div style={st.tableWrap}>
        {loading ? (
          <div style={{ padding: 40, textAlign: 'center', color: '#64748b' }}>
            Loading audit data...
          </div>
        ) : (
          <table style={st.table}>
            <thead>
              <tr>
                <th rowSpan={2} style={st.thUnit}>Unit (HO Function / Project)</th>
                <th colSpan={Y1_MONTHS_FULL.length} style={st.thYear}>{selectedFY}</th>
                <th rowSpan={2} style={st.thYearTotal}>{selectedFY}<br />Total</th>
                <th colSpan={Y2_MONTHS_FULL.length} style={st.thYear2}>{selectedFY + 1}</th>
                <th rowSpan={2} style={st.thYearTotal}>{selectedFY + 1}<br />Total</th>
                <th rowSpan={2} style={st.thGrand}>Grand<br />Total</th>
              </tr>
              <tr>
                {Y1_MONTHS_FULL.map(m => <th key={m} style={st.thMonth}>{SHORT[m]}</th>)}
                {Y2_MONTHS_FULL.map(m => <th key={m} style={st.thMonth2}>{SHORT[m]}</th>)}
              </tr>
            </thead>
            <tbody>
              {/* Head Office section */}
              {renderSectionHeader('Head_Office', HQ_FUNCTIONS)}
              {HQ_FUNCTIONS.map((u, i) => renderUnitRow(u, i % 2 === 0))}

              {/* Projects section */}
              {renderSectionHeader('Project', PROJECTS)}
              {PROJECTS.map((u, i) => renderUnitRow(u, i % 2 === 0))}

              {/* Grand Total */}
              <tr style={{ background: '#aed6f1', fontWeight: 700 }}>
                <td style={{ ...st.unitCell, fontWeight: 700, color: '#0d47a1' }}>Grand Total</td>
                {Y1_MONTHS_FULL.map(m => (
                  <td key={m} style={{ ...st.cell, fontWeight: 700 }}>
                    {grandMonthCount(m) || ''}
                  </td>
                ))}
                <td style={{ ...st.totalCell, fontWeight: 700 }}>{grandY1 || ''}</td>
                {Y2_MONTHS_FULL.map(m => (
                  <td key={m} style={{ ...st.cell, fontWeight: 700 }}>
                    {grandMonthCount(m) || ''}
                  </td>
                ))}
                <td style={{ ...st.totalCell, fontWeight: 700 }}>{grandY2 || ''}</td>
                <td style={{ ...st.grandCell, fontWeight: 700, color: '#0d47a1' }}>
                  {grandTotal || ''}
                </td>
              </tr>
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

const st = {
  page: {
    minHeight: '100vh',
    background: '#ffffff',
    fontFamily: 'Arial, Helvetica, sans-serif',
    padding: '24px 32px',
  },
  topBar: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
    flexWrap: 'wrap',
    gap: 12,
  },
  logoArea: { display: 'flex', alignItems: 'center', gap: 10 },
  logoCircle: {
    width: 44, height: 44, border: '2px solid #1e3a8a', borderRadius: '50%',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    fontWeight: 700, color: '#1e3a8a', fontSize: '1rem', fontStyle: 'italic',
  },
  logoName: { fontWeight: 700, fontSize: '1.1rem', fontStyle: 'italic', color: '#1e3a8a' },
  logoSub: { fontSize: '0.75rem', color: '#6b7280' },
  title: {
    flex: 1, textAlign: 'center', fontSize: '1.4rem', fontWeight: 700,
    color: '#111827', margin: 0,
  },
  controls: { textAlign: 'right' },
  refNo: { fontSize: '0.75rem', color: '#6b7280', fontWeight: 600 },
  select: {
    padding: '4px 8px', border: '1px solid #d1d5db', borderRadius: 4,
    fontSize: '0.85rem', cursor: 'pointer',
  },
  backBtn: {
    padding: '5px 14px', background: '#e2e8f0', border: '1px solid #cbd5e1',
    borderRadius: 4, cursor: 'pointer', fontWeight: 700, fontSize: '0.85rem',
  },
  tableWrap: { overflowX: 'auto', border: '1px solid #000' },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem', color: '#000' },
  thUnit: {
    background: '#aed6f1', border: '1px solid #000', padding: '7px 10px',
    textAlign: 'left', fontWeight: 700, minWidth: 200, whiteSpace: 'nowrap',
  },
  thYear: {
    background: '#aed6f1', border: '1px solid #000', padding: '6px',
    textAlign: 'center', fontWeight: 700,
  },
  thYear2: {
    background: '#aed6f1', border: '1px solid #000', padding: '6px',
    textAlign: 'center', fontWeight: 700,
  },
  thYearTotal: {
    background: '#aed6f1', border: '1px solid #000', padding: '6px',
    textAlign: 'center', fontWeight: 700, whiteSpace: 'nowrap',
  },
  thGrand: {
    background: '#aed6f1', border: '1px solid #000', padding: '6px',
    textAlign: 'center', fontWeight: 700, whiteSpace: 'nowrap',
  },
  thMonth: {
    background: '#aed6f1', border: '1px solid #000', padding: '6px 8px',
    textAlign: 'center', fontWeight: 700, minWidth: 34,
  },
  thMonth2: {
    background: '#aed6f1', border: '1px solid #000', padding: '6px 8px',
    textAlign: 'center', fontWeight: 700, minWidth: 34,
  },
  unitCell: {
    border: '1px solid #000', padding: '5px 8px 5px 18px',
    textAlign: 'left', whiteSpace: 'nowrap',
  },
  cell: {
    border: '1px solid #000', padding: '5px 6px',
    textAlign: 'center', minWidth: 34,
  },
  totalCell: {
    border: '1px solid #000', padding: '5px 6px',
    textAlign: 'center', background: '#f0f4f8',
  },
  grandCell: {
    border: '1px solid #000', padding: '5px 6px',
    textAlign: 'center', background: '#e8eef4',
  },
};
