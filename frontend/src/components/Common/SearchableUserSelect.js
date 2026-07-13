import React, { useState, useRef, useEffect, useMemo } from 'react';
import { X, Search, ChevronDown } from 'lucide-react';

export default function SearchableUserSelect({ users, value, onChange, placeholder, error, filterUser }) {
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef(null);

  const filtered = useMemo(() => {
    return users.filter(u => {
      if (filterUser && !filterUser(u)) return false;
      if (!search) return true;
      const s = search.toLowerCase();
      return (u.full_name || '').toLowerCase().includes(s) ||
             (u.email || '').toLowerCase().includes(s) ||
             (u.role || '').toLowerCase().includes(s);
    });
  }, [users, search, filterUser]);

  const selected = users.find(u => u.id === Number(value));

  useEffect(() => {
    const handle = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', handle);
    return () => document.removeEventListener('mousedown', handle);
  }, []);

  return (
    <div ref={wrapperRef} style={{ position: 'relative' }}>
      {selected ? (
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '9px 12px', border: `1px solid ${error ? '#ef4444' : '#e2e8f0'}`,
          borderRadius: 10, background: '#f8fafc', cursor: 'pointer',
          fontSize: '0.85rem', minHeight: 40,
        }} onClick={() => { setSearch(''); setOpen(true); }}>
          <div>
            <span style={{ fontWeight: 600, color: '#1e293b' }}>{selected.full_name}</span>
            <span style={{ color: '#64748b', marginLeft: 8 }}>({selected.role})</span>
            <span style={{ color: '#94a3b8', marginLeft: 6, fontSize: '0.78rem' }}>{selected.email}</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <button
              onClick={(e) => { e.stopPropagation(); onChange(''); setSearch(''); }}
              style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8', padding: 2, display: 'flex' }}
              title="Clear selection"
            >
              <X size={14} />
            </button>
            <ChevronDown size={14} color="#94a3b8" />
          </div>
        </div>
      ) : (
        <div style={{
          display: 'flex', alignItems: 'center',
          border: `1px solid ${error ? '#ef4444' : '#e2e8f0'}`,
          borderRadius: 10, background: '#fff',
          transition: 'border-color 0.15s',
          ...(open ? { borderColor: '#1565c0', boxShadow: '0 0 0 3px rgba(21,101,192,0.1)' } : {}),
        }}>
          <Search size={16} color="#94a3b8" style={{ marginLeft: 12, flexShrink: 0 }} />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            onFocus={() => setOpen(true)}
            placeholder={placeholder || 'Search users...'}
            style={{
              border: 'none', outline: 'none', padding: '10px 10px', fontSize: '0.85rem',
              width: '100%', background: 'transparent',
            }}
          />
        </div>
      )}

      {open && !selected && (
        <div style={{
          position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 50,
          background: '#fff', border: '1px solid #e2e8f0', borderRadius: 10,
          marginTop: 4, maxHeight: 240, overflowY: 'auto',
          boxShadow: '0 8px 24px rgba(0,0,0,0.12)',
        }}>
          {filtered.length === 0 ? (
            <div style={{ padding: '14px 16px', color: '#94a3b8', fontSize: '0.82rem', textAlign: 'center' }}>
              No users found
            </div>
          ) : (
            filtered.map(u => (
              <div key={u.id} onClick={() => { onChange(String(u.id)); setSearch(''); setOpen(false); }} style={{
                padding: '10px 14px', cursor: 'pointer', borderBottom: '1px solid #f1f5f9',
                transition: 'background 0.1s',
              }}
                onMouseEnter={e => e.currentTarget.style.background = '#f0f7ff'}
                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
              >
                <div style={{ fontWeight: 600, fontSize: '0.85rem', color: '#1e293b' }}>{u.full_name}</div>
                <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
                  {u.role} — {u.email}
                  {u.is_active === false && <span style={{ color: '#ef4444', marginLeft: 6 }}>(inactive)</span>}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {error && <span style={{ display: 'block', fontSize: '0.75rem', color: '#ef4444', marginTop: 4 }}>{error}</span>}
    </div>
  );
}
