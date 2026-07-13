import { useState, useEffect } from 'react';
import API from '../api/axios';

const months = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const monthOptions = months.map((m) => ({ value: m, label: m }));

let cached = null;
let cachePromise = null;

export function useDynamicMasterData() {
  const [data, setData] = useState(cached || {
    hqFunctions: [],
    hqOptions: [],
    projects: [],
    projectOptions: [],
    projectDepartments: [],
    projectDeptOptions: [],
    months,
    monthOptions,
    loading: !cached,
  });

  useEffect(() => {
    if (cached) return;
    if (cachePromise) {
      cachePromise.then(() => setData({ ...cached, loading: false }));
      return;
    }
    const token = localStorage.getItem('token');
    if (!token) { setData(d => ({ ...d, loading: false })); return; }

    cachePromise = (async () => {
      try {
        const headers = { Authorization: `Token ${token}` };
        const [hqRes, projRes, deptRes] = await Promise.all([
          API.get('/audit/hq-functions/', { headers }),
          API.get('/audit/hq-projects/', { headers }),
          API.get('/audit/departments/', { headers }),
        ]);
        const hqFunctions = (hqRes.data || []).map(u => u.name);
        const projects = (projRes.data || []).map(u => u.name);
        const departmentNames = (deptRes.data || []).filter(Boolean).map(d => d.name);
        const projectDepartments = departmentNames.length > 0
          ? departmentNames
          : [];

        cached = {
          hqFunctions,
          hqOptions: hqFunctions.map(v => ({ value: v, label: v })),
          projects,
          projectOptions: projects.map(v => ({ value: v, label: v })),
          projectDepartments,
          projectDeptOptions: projectDepartments.map(v => ({ value: v, label: v })),
          months,
          monthOptions,
          loading: false,
        };
        setData(cached);
      } catch {
        setData(prev => ({ ...prev, loading: false }));
      }
    })();
    cachePromise.then(() => setData(d => ({ ...d, loading: false })));
  }, []);

  return data;
}
