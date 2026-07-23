import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import styled, { keyframes } from 'styled-components';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import {
  Repeat2, Search, ChevronLeft, User, LogOut,
  Plus, Edit2, Trash2, X, CheckCircle, XCircle,
  Filter, Shield
} from 'lucide-react';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';
import API from '../../api/axios';
import SearchableUserSelect from '../../components/Common/SearchableUserSelect';
import { getCachedUsers, invalidateUserCache } from '../../utils/userCache';
import { useAudit } from '../../context/AuditContext';

const fadeIn = keyframes`
  from { opacity: 0; transform: translateY(12px); }
  to   { opacity: 1; transform: translateY(0); }
`;

const Page = styled.div`
  min-height: 100vh;
  background: #f0f4f8;
  font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
`;

const Header = styled.header`
  background: linear-gradient(135deg, #0d47a1 0%, #1565c0 50%, #1976d2 100%);
  padding: 0 32px;
  height: 64px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  box-shadow: 0 2px 12px rgba(13,71,161,0.25);
  position: sticky;
  top: 0;
  z-index: 100;
`;

const HeaderLeft = styled.div`
  display: flex;
  align-items: center;
  gap: 16px;
`;

const BreadcrumbRow = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  color: rgba(255,255,255,0.7);
  font-size: 0.8rem;
  font-weight: 500;

  span {
    display: flex;
    align-items: center;
    gap: 4px;
    cursor: pointer;
    transition: color 0.15s;
    &:hover { color: #fff; }
  }
  .separator { cursor: default; opacity: 0.5; }
  .current { color: #fff; font-weight: 600; cursor: default; }
`;

const HeaderTitle = styled.h1`
  color: #fff;
  font-size: 1.2rem;
  font-weight: 700;
  margin: 0;
`;

const Content = styled.div`
  padding: 28px 32px;
  animation: ${fadeIn} 0.3s ease;
  max-width: 1400px;
  margin: 0 auto;
`;

const Toolbar = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24px;
  gap: 16px;
  flex-wrap: wrap;
`;

const SearchBox = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  background: #fff;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 0 14px;
  flex: 1;
  max-width: 360px;
  input {
    border: none;
    outline: none;
    padding: 10px 0;
    font-size: 0.85rem;
    width: 100%;
    background: transparent;
    &::placeholder { color: #94a3b8; }
  }
`;

const FilterSelect = styled.select`
  padding: 9px 12px;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  font-size: 0.85rem;
  background: #fff;
  outline: none;
  cursor: pointer;
`;

const AddButton = styled.button`
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 20px;
  background: linear-gradient(135deg, #1565c0, #1976d2);
  color: #fff;
  border: none;
  border-radius: 10px;
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
  white-space: nowrap;
  &:hover { transform: translateY(-1px); box-shadow: 0 4px 12px rgba(21,101,192,0.35); }
`;

const Table = styled.div`
  background: #fff;
  border-radius: 14px;
  box-shadow: 0 2px 8px rgba(0,0,0,0.06);
  overflow: hidden;
`;

const TableHeader = styled.div`
  display: grid;
  grid-template-columns: 1.5fr 1fr 1.5fr 1fr 1fr 1fr 0.8fr 0.7fr 0.8fr;
  padding: 14px 20px;
  background: #f8fafc;
  border-bottom: 1px solid #e2e8f0;
  font-size: 0.75rem;
  font-weight: 700;
  color: #64748b;
  text-transform: uppercase;
  letter-spacing: 0.05em;
`;

const TableRow = styled.div`
  display: grid;
  grid-template-columns: 1.5fr 1fr 1.5fr 1fr 1fr 1fr 0.8fr 0.7fr 0.8fr;
  padding: 14px 20px;
  border-bottom: 1px solid #f1f5f9;
  font-size: 0.85rem;
  color: #1e293b;
  align-items: center;
  transition: background 0.15s;
  &:hover { background: #f8fafc; }
  &:last-child { border-bottom: none; }
`;

const StatusBadge = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 10px;
  border-radius: 20px;
  font-size: 0.75rem;
  font-weight: 600;
  width: fit-content;
  background: ${p => p.$color || '#e2e8f0'};
  color: ${p => p.$textColor || '#475569'};
`;

const ActionBtn = styled.button`
  background: none;
  border: none;
  cursor: pointer;
  padding: 5px;
  border-radius: 6px;
  color: #64748b;
  transition: all 0.15s;
  &:hover {
    background: ${p => p.$hoverBg || '#f1f5f9'};
    color: ${p => p.$hoverColor || '#0d47a1'};
  }
`;

const ModalOverlay = styled.div`
  position: fixed; inset: 0;
  background: rgba(0,0,0,0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  animation: ${fadeIn} 0.15s ease;
`;

const ModalBox = styled.div`
  background: #fff;
  border-radius: 16px;
  padding: 28px;
  max-width: 560px;
  width: 90%;
  max-height: 85vh;
  overflow-y: auto;
  box-shadow: 0 12px 48px rgba(0,0,0,0.2);
`;

const ModalHeader = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
  h3 {
    margin: 0;
    color: #0d47a1;
    font-weight: 700;
    font-size: 1.1rem;
    display: flex;
    align-items: center;
    gap: 8px;
  }
`;

const FieldGroup = styled.div`
  margin-bottom: 16px;
`;

const Label = styled.label`
  display: block;
  font-size: 0.8rem;
  font-weight: 600;
  color: #475569;
  margin-bottom: 6px;
`;

const FormSelect = styled.select`
  width: 100%;
  padding: 10px 12px;
  border: 1px solid ${p => p.$error ? '#ef4444' : '#e2e8f0'};
  border-radius: 10px;
  font-size: 0.85rem;
  outline: none;
  background: #fff;
  &:focus { border-color: #1565c0; box-shadow: 0 0 0 3px rgba(21,101,192,0.1); }
`;

const FormInput = styled.input`
  width: 100%;
  padding: 10px 12px;
  border: 1px solid ${p => p.$error ? '#ef4444' : '#e2e8f0'};
  border-radius: 10px;
  font-size: 0.85rem;
  outline: none;
  &:focus { border-color: #1565c0; box-shadow: 0 0 0 3px rgba(21,101,192,0.1); }
`;

const DatePickerWrapper = styled.div`
  .react-datepicker-wrapper { width: 100%; }
  .react-datepicker__input-container input {
    width: 100%;
    padding: 10px 12px;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    font-size: 0.85rem;
    outline: none;
    &:focus { border-color: #1565c0; box-shadow: 0 0 0 3px rgba(21,101,192,0.1); }
  }
`;

const ToggleRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 0;
`;

const ToggleSwitch = styled.div`
  width: 40px;
  height: 22px;
  background: ${p => p.$active ? '#1565c0' : '#cbd5e1'};
  border-radius: 11px;
  position: relative;
  cursor: pointer;
  transition: background 0.2s;
  &::after {
    content: '';
    position: absolute;
    top: 2px;
    left: ${p => p.$active ? '20px' : '2px'};
    width: 18px;
    height: 18px;
    background: #fff;
    border-radius: 50%;
    transition: left 0.2s;
    box-shadow: 0 1px 3px rgba(0,0,0,0.2);
  }
`;

const FieldError = styled.span`
  display: block;
  font-size: 0.75rem;
  color: #ef4444;
  margin-top: 4px;
`;

const SubmitBtn = styled.button`
  width: 100%;
  padding: 12px;
  background: linear-gradient(135deg, #1565c0, #1976d2);
  color: #fff;
  border: none;
  border-radius: 10px;
  font-size: 0.9rem;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.2s;
  margin-top: 8px;
  &:hover { transform: translateY(-1px); box-shadow: 0 4px 12px rgba(21,101,192,0.35); }
  &:disabled { opacity: 0.6; cursor: not-allowed; transform: none; }
`;

const DeleteBtn = styled.button`
  width: 100%;
  padding: 12px;
  background: linear-gradient(135deg, #dc2626, #ef4444);
  color: #fff;
  border: none;
  border-radius: 10px;
  font-size: 0.9rem;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.2s;
  margin-top: 8px;
  &:hover { box-shadow: 0 4px 12px rgba(220,38,38,0.35); }
`;

const EmptyState = styled.div`
  text-align: center;
  padding: 60px 20px;
  color: #94a3b8;
  font-size: 0.9rem;
`;

const toastConfig = { position: 'bottom-right', autoClose: 3000, hideProgressBar: false };

const fmt = (d) => {
  if (!d) return '—';
  return new Date(d + 'T00:00:00').toLocaleDateString('en-GB');
};

export default function DelegationManagement() {
  const navigate = useNavigate();
  const { userName: ctxUserName } = useAudit();
  const [delegations, setDelegations] = useState([]);
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [showCreate, setShowCreate] = useState(false);
  const [editItem, setEditItem] = useState(null);
  const [deleteItem, setDeleteItem] = useState(null);

  // Create form state
  const [formData, setFormData] = useState({
    delegator: '', delegate: '', start_date: null, end_date: null, auto_remove: true,
  });
  const [formErrors, setFormErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    invalidateUserCache();
    fetchDelegations();
    fetchUsers();
  }, []);

  useEffect(() => {
    let debounceTimer;
    const debouncedRefresh = () => {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => { fetchDelegations(); fetchUsers(); }, 400);
    };
    const handler = (event) => {
      const detail = event.detail || {};
      if (detail.action === 'revoke' && detail.delegationId) {
        setDelegations(prev => prev.filter(d => d.id !== detail.delegationId));
      }
      if (detail.action === 'edit' && detail.delegationId) {
        debouncedRefresh();
        return;
      }
      if (detail.action === 'create') {
        debouncedRefresh();
        return;
      }
      if (detail.action === 'delete-user') {
        invalidateUserCache();
        debouncedRefresh();
        return;
      }
      debouncedRefresh();
    };
    window.addEventListener('delegation-change', handler);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { invalidateUserCache(); debouncedRefresh(); } });
    return () => {
      clearTimeout(debounceTimer);
      window.removeEventListener('delegation-change', handler);
      document.removeEventListener('visibilitychange', handler);
    };
  }, []);

  const fetchDelegations = async () => {
    try {
      const res = await API.get('/superadmin/delegations/', {
        headers: { Authorization: `Token ${localStorage.getItem('token')}` }
      });
      setDelegations(res.data);
    } catch (err) {
      toast.error('Failed to load delegations', toastConfig);
    }
  };

  const fetchUsers = async () => {
    try {
      const data = await getCachedUsers(API);
      setUsers(data);
    } catch (err) {
      console.error('Failed to load users', err);
    }
  };

  const filtered = useMemo(() => {
    let list = delegations;
    if (search) {
      const s = search.toLowerCase();
      list = list.filter(d =>
        (d.delegator_name || '').toLowerCase().includes(s) ||
        (d.delegate_name || '').toLowerCase().includes(s) ||
        (d.delegator_email || '').toLowerCase().includes(s) ||
        (d.delegate_email || '').toLowerCase().includes(s) ||
        (d.delegator_role || '').toLowerCase().includes(s) ||
        (d.delegate_role || '').toLowerCase().includes(s)
      );
    }
    if (statusFilter !== 'all') {
      list = list.filter(d => d.status === statusFilter);
    }
    return list;
  }, [delegations, search, statusFilter]);

  const resetForm = () => {
    setFormData({ delegator: '', delegate: '', start_date: null, end_date: null, auto_remove: true });
    setFormErrors({});
  };

  const validate = async () => {
    const e = {};
    if (!formData.delegator) e.delegator = 'Select delegator';
    if (!formData.delegate) e.delegate = 'Select delegate';
    if (formData.delegator && formData.delegate && formData.delegator === formData.delegate) {
      e.delegate = 'Cannot delegate to self';
    }
    if (!formData.start_date) e.start_date = 'Start date is required';
    if (!formData.end_date) e.end_date = 'End date is required';
    if (formData.start_date && formData.end_date && formData.end_date <= formData.start_date) {
      e.end_date = 'End date must be after start date';
    }
    if (formData.start_date && formData.end_date) {
      const diff = Math.ceil((formData.end_date - formData.start_date) / (1000 * 60 * 60 * 24));
      if (diff > 180) e.end_date = 'Period cannot exceed 180 days';
    }
    setFormErrors(e);
    if (Object.keys(e).length > 0) return false;

    // Client-side overlap check
    if (formData.delegate && formData.start_date && formData.end_date) {
      try {
        const res = await API.get(`/superadmin/delegations/?user_id=${formData.delegate}`, {
          headers: { Authorization: `Token ${localStorage.getItem('token')}` }
        });
        const all = res.data || [];
        const newStart = formData.start_date.toLocaleDateString('en-CA');
        const newEnd = formData.end_date.toLocaleDateString('en-CA');
        const overlap = all.some(d =>
          d.delegate === Number(formData.delegate) &&
          d.status === 'active' && d.start_date <= newEnd && d.end_date >= newStart
        );
        if (overlap) {
          setFormErrors({ delegate: 'Delegate already has an active delegation during this period.' });
          return false;
        }
      } catch (_) {}
    }

    return true;
  };

  const handleCreate = async () => {
    if (!await validate()) return;
    setSubmitting(true);
    try {
      await API.post('/superadmin/delegations/', {
        delegator: Number(formData.delegator),
        delegate: Number(formData.delegate),
        start_date: formData.start_date.toLocaleDateString('en-CA'),
        end_date: formData.end_date.toLocaleDateString('en-CA'),
        auto_remove: formData.auto_remove,
      }, { headers: { Authorization: `Token ${localStorage.getItem('token')}` } });
      toast.success('Delegation created successfully', toastConfig);
      setShowCreate(false);
      resetForm();
      fetchDelegations();
      window.dispatchEvent(new CustomEvent('delegation-change', { detail: { action: 'create' } }));
    } catch (err) {
      const msg = err.response?.data?.message || err.response?.data?.detail || JSON.stringify(err.response?.data) || 'Failed to create delegation';
      toast.error(msg, toastConfig);
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = async () => {
    const id = editItem.id;
    const original = delegations.find(d => d.id === id);
    setSubmitting(true);
    try {
      const payload = {
        start_date: editItem._start_date.toLocaleDateString('en-CA'),
        end_date: editItem._end_date.toLocaleDateString('en-CA'),
        auto_remove: editItem._auto_remove,
        status: editItem._status,
      };
      await API.patch(`/superadmin/delegations/${id}/`, payload, {
        headers: { Authorization: `Token ${localStorage.getItem('token')}` }
      });
      toast.success('Delegation updated successfully', toastConfig);
      setEditItem(null);
      setDelegations(prev => prev.map(d => d.id === id ? { ...d, ...payload, _start_date: undefined, _end_date: undefined, _auto_remove: undefined, _status: undefined } : d));
      window.dispatchEvent(new CustomEvent('delegation-change', { detail: { action: 'edit', delegationId: id } }));
    } catch (err) {
      const msg = err.response?.data?.message || err.response?.data?.detail || 'Failed to update delegation';
      toast.error(msg, toastConfig);
      setDelegations(prev => original ? prev.map(d => d.id === id ? original : d) : prev);
      fetchDelegations();
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    const id = deleteItem.id;
    setDelegations(prev => prev.filter(d => d.id !== id));
    setDeleteItem(null);
    try {
      await API.delete(`/superadmin/delegations/${id}/`, {
        headers: { Authorization: `Token ${localStorage.getItem('token')}` }
      });
      toast.success('Delegation revoked successfully', toastConfig);
      window.dispatchEvent(new CustomEvent('delegation-change', { detail: { action: 'revoke', delegationId: id } }));
    } catch (err) {
      const msg = err.response?.data?.message || err.response?.data?.detail || 'Failed to revoke delegation';
      toast.error(msg, toastConfig);
    }
  };

  return (
    <Page>
      <Header>
        <HeaderLeft>
          <BreadcrumbRow>
            <span onClick={() => navigate('/dashboard')}><ChevronLeft size={14} /> Dashboard</span>
            <span className="separator">/</span>
            <span className="current">Delegation Management</span>
          </BreadcrumbRow>
          <HeaderTitle><Repeat2 size={20} style={{ marginRight: 8, verticalAlign: 'middle' }} />Delegation Management</HeaderTitle>
        </HeaderLeft>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ color: 'rgba(255,255,255,0.7)', fontSize: '0.8rem' }}>
            <User size={14} style={{ marginRight: 4, verticalAlign: 'middle' }} />
            {ctxUserName || localStorage.getItem('userName') || 'Admin'}
          </span>
          <button onClick={async () => { try { const t = localStorage.getItem('token'); if (t) await API.post('/logout/', {}, { headers: { Authorization: `Token ${t}` } }); } catch (_) {} localStorage.clear(); navigate('/login'); }} style={{
            background: 'rgba(255,255,255,0.15)', border: 'none', borderRadius: 8,
            padding: '6px 12px', color: '#fff', cursor: 'pointer', fontSize: '0.8rem',
            display: 'flex', alignItems: 'center', gap: 6,
          }}>
            <LogOut size={14} /> Logout
          </button>
        </div>
      </Header>

      <Content>
        <Toolbar>
          <SearchBox>
            <Search size={16} color="#94a3b8" />
            <input placeholder="Search delegators, delegates, roles..." value={search} onChange={e => setSearch(e.target.value)} />
          </SearchBox>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <FilterSelect value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
              <option value="all">All Status</option>
              <option value="active">Active</option>
              <option value="expired">Expired</option>
              <option value="cancelled">Cancelled</option>
            </FilterSelect>
            <AddButton onClick={() => { resetForm(); setShowCreate(true); }}>
              <Plus size={16} /> Add Delegation
            </AddButton>
          </div>
        </Toolbar>

        <Table>
          <TableHeader>
            <span>Delegator</span>
            <span>Role</span>
            <span>Delegate</span>
            <span>Role</span>
            <span>Start</span>
            <span>End</span>
            <span>Status</span>
            <span>Auto</span>
            <span>Actions</span>
          </TableHeader>
          {filtered.length === 0 ? (
            <EmptyState>No delegations found</EmptyState>
          ) : (
            filtered.map(d => (
              <TableRow key={d.id}>
                <span style={{ fontWeight: 600 }}>{d.delegator_name}</span>
                <span style={{ fontSize: '0.8rem', color: '#64748b' }}>{d.delegator_role}</span>
                <span style={{ fontWeight: 600 }}>{d.delegate_name}</span>
                <span style={{ fontSize: '0.8rem', color: '#64748b' }}>{d.delegate_role}</span>
                <span>{fmt(d.start_date)}</span>
                <span>{fmt(d.end_date)}</span>
                <StatusBadge $color={
                  d.status === 'active' ? '#dcfce7' : d.status === 'expired' ? '#fef3c7' : '#fee2e2'
                } $textColor={
                  d.status === 'active' ? '#166534' : d.status === 'expired' ? '#92400e' : '#991b1b'
                }>
                  {d.status === 'active' ? <CheckCircle size={12} /> : <XCircle size={12} />}
                  {d.status}
                </StatusBadge>
                <span style={{ fontSize: '0.8rem', color: '#64748b', textAlign: 'center' }}>
                  {d.auto_remove ? 'Yes' : 'No'}
                </span>
                <div style={{ display: 'flex', gap: 4 }}>
                  <ActionBtn onClick={() => {
                    setEditItem({
                      ...d,
                      _start_date: new Date(d.start_date + 'T00:00:00'),
                      _end_date: new Date(d.end_date + 'T00:00:00'),
                      _auto_remove: d.auto_remove,
                      _status: d.status,
                    });
                  }} title="Edit">
                    <Edit2 size={15} />
                  </ActionBtn>
                  <ActionBtn $hoverColor="#dc2626" $hoverBg="#fee2e2" onClick={() => setDeleteItem(d)} title="Revoke">
                    <Trash2 size={15} />
                  </ActionBtn>
                </div>
              </TableRow>
            ))
          )}
        </Table>

        <div style={{ marginTop: 12, fontSize: '0.78rem', color: '#94a3b8' }}>
          Total: {delegations.length} delegation{delegations.length !== 1 ? 's' : ''}
          {statusFilter !== 'all' && ` (filtered: ${filtered.length})`}
        </div>
      </Content>

      {/* ── Create Modal ── */}
      {showCreate && (
        <ModalOverlay onClick={() => setShowCreate(false)}>
          <ModalBox onClick={e => e.stopPropagation()}>
            <ModalHeader>
              <h3><Plus size={18} /> New Delegation</h3>
              <button onClick={() => setShowCreate(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b', fontSize: '1.2rem', padding: 4 }}>✕</button>
            </ModalHeader>

            <FieldGroup>
              <Label>Delegator <span style={{ color: '#ef4444' }}>*</span></Label>
              <SearchableUserSelect
                users={users}
                value={formData.delegator}
                onChange={v => { setFormData(p => ({ ...p, delegator: v, delegate: p.delegate === v ? '' : p.delegate })); setFormErrors(p => ({ ...p, delegator: null })); }}
                placeholder="Search delegator by name, role, or email..."
                error={formErrors.delegator}
              />
            </FieldGroup>

            <FieldGroup>
              <Label>Delegate <span style={{ color: '#ef4444' }}>*</span></Label>
              <SearchableUserSelect
                users={users}
                value={formData.delegate}
                onChange={v => { setFormData(p => ({ ...p, delegate: v })); setFormErrors(p => ({ ...p, delegate: null })); }}
                placeholder="Search delegate by name, role, or email..."
                error={formErrors.delegate}
                filterUser={u => !formData.delegator || u.id !== Number(formData.delegator)}
              />
            </FieldGroup>

            <div style={{ display: 'flex', gap: 12 }}>
              <FieldGroup style={{ flex: 1 }}>
                <Label>Start Date <span style={{ color: '#ef4444' }}>*</span></Label>
                <DatePickerWrapper>
                  <DatePicker
                    selected={formData.start_date}
                    onChange={d => { setFormData(p => ({ ...p, start_date: d })); setFormErrors(p => ({ ...p, start_date: null })); }}
                    selectsStart startDate={formData.start_date} endDate={formData.end_date}
                    minDate={new Date()} placeholderText="Select start"
                    dateFormat="dd-MMM-yyyy"
                  />
                </DatePickerWrapper>
                {formErrors.start_date && <FieldError>{formErrors.start_date}</FieldError>}
              </FieldGroup>
              <FieldGroup style={{ flex: 1 }}>
                <Label>End Date <span style={{ color: '#ef4444' }}>*</span></Label>
                <DatePickerWrapper>
                  <DatePicker
                    selected={formData.end_date}
                    onChange={d => { setFormData(p => ({ ...p, end_date: d })); setFormErrors(p => ({ ...p, end_date: null })); }}
                    selectsEnd startDate={formData.start_date} endDate={formData.end_date}
                    minDate={formData.start_date || new Date()} placeholderText="Select end"
                    dateFormat="dd-MMM-yyyy"
                  />
                </DatePickerWrapper>
                {formErrors.end_date && <FieldError>{formErrors.end_date}</FieldError>}
              </FieldGroup>
            </div>

            <ToggleRow>
              <span style={{ fontSize: '0.85rem', fontWeight: 500, color: '#475569' }}>Auto-remove after end date</span>
              <ToggleSwitch $active={formData.auto_remove} onClick={() => setFormData(p => ({ ...p, auto_remove: !p.auto_remove }))} />
            </ToggleRow>

            {formData.delegator && formData.delegate && formData.start_date && formData.end_date && (
              <div style={{
                background: '#f0f7ff', borderRadius: 10, padding: 14, marginTop: 8,
                fontSize: '0.8rem', lineHeight: 1.8
              }}>
                <div style={{ fontWeight: 600, color: '#0d47a1', marginBottom: 4 }}><Repeat2 size={13} /> Delegation Preview</div>
                <div><strong>Delegator:</strong> {users.find(u => u.id === Number(formData.delegator))?.full_name} ({users.find(u => u.id === Number(formData.delegator))?.role})</div>
                <div><strong>Delegate:</strong> {users.find(u => u.id === Number(formData.delegate))?.full_name} ({users.find(u => u.id === Number(formData.delegate))?.role})</div>
                <div><strong>Duration:</strong> {formData.start_date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })} → {formData.end_date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</div>
              </div>
            )}

            <SubmitBtn onClick={handleCreate} disabled={submitting}>
              {submitting ? 'Creating...' : 'Create Delegation'}
            </SubmitBtn>
          </ModalBox>
        </ModalOverlay>
      )}

      {/* ── Edit Modal ── */}
      {editItem && (
        <ModalOverlay onClick={() => setEditItem(null)}>
          <ModalBox onClick={e => e.stopPropagation()}>
            <ModalHeader>
              <h3><Edit2 size={16} /> Edit Delegation</h3>
              <button onClick={() => setEditItem(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b', fontSize: '1.2rem', padding: 4 }}>✕</button>
            </ModalHeader>

            <div style={{ background: '#f8fafc', borderRadius: 10, padding: 14, marginBottom: 16, fontSize: '0.82rem', lineHeight: 1.7 }}>
              <div><strong>Delegator:</strong> {editItem.delegator_name} ({editItem.delegator_role})</div>
              <div><strong>Delegate:</strong> {editItem.delegate_name} ({editItem.delegate_role})</div>
            </div>

            <div style={{ display: 'flex', gap: 12 }}>
              <FieldGroup style={{ flex: 1 }}>
                <Label>Start Date</Label>
                <DatePickerWrapper>
                  <DatePicker
                    selected={editItem._start_date}
                    onChange={d => setEditItem(p => ({ ...p, _start_date: d }))}
                    selectsStart startDate={editItem._start_date} endDate={editItem._end_date}
                    dateFormat="dd-MMM-yyyy"
                  />
                </DatePickerWrapper>
              </FieldGroup>
              <FieldGroup style={{ flex: 1 }}>
                <Label>End Date</Label>
                <DatePickerWrapper>
                  <DatePicker
                    selected={editItem._end_date}
                    onChange={d => setEditItem(p => ({ ...p, _end_date: d }))}
                    selectsEnd startDate={editItem._start_date} endDate={editItem._end_date}
                    minDate={editItem._start_date} dateFormat="dd-MMM-yyyy"
                  />
                </DatePickerWrapper>
              </FieldGroup>
            </div>

            <FieldGroup>
              <Label>Status</Label>
              <FormSelect value={editItem._status} onChange={e => setEditItem(p => ({ ...p, _status: e.target.value }))}>
                <option value="active">Active</option>
                <option value="expired">Expired</option>
                <option value="cancelled">Cancelled</option>
              </FormSelect>
            </FieldGroup>

            <ToggleRow>
              <span style={{ fontSize: '0.85rem', fontWeight: 500, color: '#475569' }}>Auto-remove after end date</span>
              <ToggleSwitch $active={editItem._auto_remove} onClick={() => setEditItem(p => ({ ...p, _auto_remove: !p._auto_remove }))} />
            </ToggleRow>

            <SubmitBtn onClick={handleEdit} disabled={submitting}>
              {submitting ? 'Saving...' : 'Save Changes'}
            </SubmitBtn>
          </ModalBox>
        </ModalOverlay>
      )}

      {/* ── Delete Confirmation ── */}
      {deleteItem && (
        <ModalOverlay onClick={() => setDeleteItem(null)}>
          <ModalBox onClick={e => e.stopPropagation()} style={{ maxWidth: 420 }}>
            <ModalHeader>
              <h3 style={{ color: '#dc2626' }}><Trash2 size={18} /> Revoke Delegation</h3>
              <button onClick={() => setDeleteItem(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b', fontSize: '1.2rem', padding: 4 }}>✕</button>
            </ModalHeader>
            <div style={{ fontSize: '0.9rem', color: '#475569', marginBottom: 20, lineHeight: 1.6 }}>
              Are you sure you want to revoke this delegation?
              <div style={{ marginTop: 12, background: '#fef2f2', borderRadius: 10, padding: 14, fontSize: '0.85rem' }}>
                <div><strong>Delegator:</strong> {deleteItem.delegator_name} ({deleteItem.delegator_role})</div>
                <div><strong>Delegate:</strong> {deleteItem.delegate_name} ({deleteItem.delegate_role})</div>
                <div><strong>Duration:</strong> {fmt(deleteItem.start_date)} → {fmt(deleteItem.end_date)}</div>
              </div>
              <div style={{ marginTop: 12, color: '#94a3b8', fontSize: '0.8rem' }}>
                The delegate will be notified.
              </div>
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button onClick={() => setDeleteItem(null)} style={{
                flex: 1, padding: '10px', background: '#f1f5f9', border: 'none',
                borderRadius: 10, fontSize: '0.85rem', fontWeight: 600, cursor: 'pointer', color: '#475569'
              }}>Cancel</button>
              <DeleteBtn onClick={handleDelete}>Yes, Revoke</DeleteBtn>
            </div>
          </ModalBox>
        </ModalOverlay>
      )}

      <ToastContainer />
    </Page>
  );
}
