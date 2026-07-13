import os

filepath = r"c:\Users\Vimala\Desktop\qmap_app\frontend\src\pages\AuditSchedule\index.js"
with open(filepath, 'r', encoding='utf-8') as f:
    content = f.read()

# Make the getCell more aggressive at hiding inactive slots
old_get_cell = """  const getCell = useCallback((row, month) => {
    const rawCell = cellData[key(row, month)];
    if (!rawCell) return null;"""

new_get_cell = """  const getCell = useCallback((row, month) => {
    const rawCell = cellData[key(row, month)];
    if (!rawCell || rawCell.is_active === false || rawCell.status === 'deleted') return null;"""

if old_get_cell in content:
    content = content.replace(old_get_cell, new_get_cell)

# Update row total calculations to skip inactive slots
old_rowCount = """      rowCount: (row, monthsArr) => {
        if (monthsArr === MONTHS_Y1) return counts.rowY1[row] || 0;
        if (monthsArr === MONTHS_Y2) return counts.rowY2[row] || 0;
        return (counts.rowY1[row] || 0) + (counts.rowY2[row] || 0);
      },"""

new_rowCount = """      rowCount: (row, monthsArr) => {
        const check = (m) => {
          const c = getCell(row, m);
          return c && c.planned && c.status !== 'deleted' && c.is_active !== false;
        };
        if (monthsArr === MONTHS_Y1) return MONTHS_Y1.filter(check).length;
        if (monthsArr === MONTHS_Y2) return MONTHS_Y2.filter(check).length;
        return MONTHS_Y1.concat(MONTHS_Y2).filter(check).length;
      },"""

# Note: The counts.rowY1 logic in useMemo also needs to be fixed.
# I'll update the entire totals useMemo.

old_totals_memo = """  const totals = React.useMemo(() => {
    const counts = { m25: {}, m26: {}, rowY1: {}, rowY2: {} };
    let t25 = 0, t26 = 0;

    filteredRows.forEach(row => {
      let rCountY1 = 0;
      MONTHS_Y1.forEach(m => {
        if (isPlanned(row, m)) {
          counts.m25[m] = (counts.m25[m] || 0) + 1;
          rCountY1++; t25++;
        }
      });
      counts.rowY1[row] = rCountY1;

      let rCountY2 = 0;
      MONTHS_Y2.forEach(m => {
        if (isPlanned(row, m)) {
          counts.m26[m] = (counts.m26[m] || 0) + 1;
          rCountY2++; t26++;
        }
      });
      counts.rowY2[row] = rCountY2;
    });

    return { 
      colCount: (m) => counts.m25[m] || counts.m26[m] || 0,
      rowCount: (row, monthsArr) => {
        if (monthsArr === MONTHS_Y1) return counts.rowY1[row] || 0;
        if (monthsArr === MONTHS_Y2) return counts.rowY2[row] || 0;
        return (counts.rowY1[row] || 0) + (counts.rowY2[row] || 0);
      },
      totalY1: t25,
      totalY2: t26,
      grand: t25 + t26
    };
  }, [filteredRows, isPlanned]);"""

new_totals_memo = """  const totals = React.useMemo(() => {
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
  }, [filteredRows, isPlanned]);"""

if old_totals_memo in content:
    content = content.replace(old_totals_memo, new_totals_memo)

with open(filepath, 'w', encoding='utf-8') as f:
    f.write(content)

print("Global stealth filter for deleted audits enabled.")
