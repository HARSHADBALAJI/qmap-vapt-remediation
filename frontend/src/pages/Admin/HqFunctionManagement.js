import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import styled, { keyframes } from 'styled-components';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import {
  ChevronLeft, User, LogOut, Plus, Edit2, Trash2, X, Search, Shield
} from 'lucide-react';
import API, { getErrorMessage } from '../../api/axios';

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
  span { display: flex; align-items: center; gap: 4px; cursor: pointer; transition: color 0.15s; &:hover { color: #fff; } }
  .separator { cursor: default; opacity: 0.5; }
  .current { color: #fff; font-weight: 600; cursor: default; }
`;

const HeaderTitle = styled.h1`
  color: #fff;
  font-size: 1.2rem;
  font-weight: 700;
  margin: 0;
`;

const HeaderRight = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
`;

const IconBtn = styled.button`
  background: rgba(255,255,255,0.15);
  border: none;
  width: 36px; height: 36px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  color: #fff;
  transition: background 0.15s;
  &:hover { background: rgba(255,255,255,0.25); }
`;

const Content = styled.div`
  padding: 28px 32px;
  animation: ${fadeIn} 0.3s ease;
  max-width: 1000px;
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
    border: none; outline: none; padding: 10px 0; font-size: 0.85rem; width: 100%; background: transparent;
    &::placeholder { color: #94a3b8; }
  }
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
  grid-template-columns: 1fr 80px;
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
  grid-template-columns: 1fr 80px;
  padding: 14px 20px;
  border-bottom: 1px solid #f1f5f9;
  font-size: 0.85rem;
  color: #1e293b;
  align-items: center;
  transition: background 0.15s;
  &:hover { background: #f8fafc; }
  &:last-child { border-bottom: none; }
`;

const ActionBtn = styled.button`
  background: none;
  border: none;
  cursor: pointer;
  padding: 5px;
  border-radius: 6px;
  color: #64748b;
  transition: all 0.15s;
  margin-right: 4px;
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
  max-width: 420px;
  width: 90%;
  box-shadow: 0 12px 48px rgba(0,0,0,0.2);
`;

const ModalHeader = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
  h3 { margin: 0; color: #0d47a1; font-weight: 700; font-size: 1.1rem; }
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

const FormInput = styled.input`
  width: 100%;
  padding: 10px 12px;
  border: 1px solid ${p => p.$error ? '#ef4444' : '#e2e8f0'};
  border-radius: 10px;
  font-size: 0.85rem;
  outline: none;
  &:focus { border-color: #1565c0; box-shadow: 0 0 0 3px rgba(21,101,192,0.1); }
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

export default function HqFunctionManagement() {
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editItem, setEditItem] = useState(null);
  const [deleteItem, setDeleteItem] = useState(null);
  const [formName, setFormName] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchItems = async () => {
    try {
      const res = await API.get('/audit/hq-functions/', {
        headers: { Authorization: `Token ${localStorage.getItem('token')}` }
      });
      setItems(res.data);
    } catch { toast.error('Failed to load HQ Functions', toastConfig); }
  };

  useEffect(() => { fetchItems(); }, []);

  const filtered = useMemo(() => {
    if (!search) return items;
    const s = search.toLowerCase();
    return items.filter(i => i.name.toLowerCase().includes(s));
  }, [items, search]);

  const openCreate = () => {
    setEditItem(null);
    setFormName('');
    setFormError('');
    setShowModal(true);
  };

  const openEdit = (item) => {
    setEditItem(item);
    setFormName(item.name);
    setFormError('');
    setShowModal(true);
  };

  const handleSubmit = async () => {
    const trimmed = formName.trim();
    if (!trimmed) { setFormError('Name is required'); return; }
    setFormError('');
    setSubmitting(true);
    try {
      const payload = { name: trimmed, unit_type: 'hq_function' };
      const headers = { headers: { Authorization: `Token ${localStorage.getItem('token')}` } };
      if (editItem) {
        await API.patch(`/audit/units/${editItem.id}/`, payload, headers);
        toast.success('HQ Function updated', toastConfig);
      } else {
        await API.post('/audit/units/', payload, headers);
        toast.success('HQ Function created', toastConfig);
      }
      setShowModal(false);
      fetchItems();
    } catch (err) {
      toast.error(getErrorMessage(err), toastConfig);
    } finally { setSubmitting(false); }
  };

  const handleDelete = async () => {
    if (!deleteItem) return;
    try {
      await API.delete(`/audit/units/${deleteItem.id}/`, {
        headers: { Authorization: `Token ${localStorage.getItem('token')}` }
      });
      toast.success('HQ Function deleted', toastConfig);
      setDeleteItem(null);
      fetchItems();
    } catch { toast.error('Failed to delete', toastConfig); }
  };

  const token = localStorage.getItem('token');
  const authHeader = { Authorization: `Token ${token}` };

  return (
    <Page>
      <ToastContainer {...toastConfig} />
      <Header>
        <HeaderLeft>
          <IconBtn onClick={() => navigate('/dashboard')}><ChevronLeft size={18} /></IconBtn>
          <BreadcrumbRow>
            <span onClick={() => navigate('/dashboard')}><Shield size={14} /> Admin</span>
            <span className="separator">/</span>
            <span className="current">HQ Functions</span>
          </BreadcrumbRow>
        </HeaderLeft>
        <HeaderTitle>HQ Function Management</HeaderTitle>
        <HeaderRight>
          <IconBtn onClick={() => navigate('/dashboard')}><User size={18} /></IconBtn>
          <IconBtn onClick={async () => { try { const t = localStorage.getItem('token'); if (t) await API.post('/logout/', {}, { headers: { Authorization: `Token ${t}` } }); } catch (_) {} localStorage.clear(); navigate('/login'); }}><LogOut size={18} /></IconBtn>
        </HeaderRight>
      </Header>
      <Content>
        <Toolbar>
          <SearchBox>
            <Search size={16} color="#94a3b8" />
            <input placeholder="Search functions..." value={search} onChange={e => setSearch(e.target.value)} />
          </SearchBox>
          <AddButton onClick={openCreate}><Plus size={16} /> Add HQ Function</AddButton>
        </Toolbar>
        <Table>
          <TableHeader>
            <span>Function Name</span>
            <span style={{ textAlign: 'center' }}>Actions</span>
          </TableHeader>
          {filtered.length === 0 ? (
            <EmptyState>{search ? 'No matching functions found' : 'No HQ Functions yet. Click "Add HQ Function" to create one.'}</EmptyState>
          ) : filtered.map(item => (
            <TableRow key={item.id}>
              <span style={{ fontWeight: 500 }}>{item.name}</span>
              <div style={{ display: 'flex', gap: 4, justifyContent: 'center' }}>
                <ActionBtn onClick={() => openEdit(item)} $hoverColor="#1565c0" title="Edit"><Edit2 size={15} /></ActionBtn>
                <ActionBtn onClick={() => setDeleteItem(item)} $hoverColor="#dc2626" title="Delete"><Trash2 size={15} /></ActionBtn>
              </div>
            </TableRow>
          ))}
        </Table>
      </Content>

      {showModal && (
        <ModalOverlay onClick={() => setShowModal(false)}>
          <ModalBox onClick={e => e.stopPropagation()}>
            <ModalHeader>
              <h3>{editItem ? 'Edit HQ Function' : 'Add HQ Function'}</h3>
              <IconBtn onClick={() => setShowModal(false)} style={{ background: '#f1f5f9', color: '#64748b' }}><X size={18} /></IconBtn>
            </ModalHeader>
            <FieldGroup>
              <Label>Function Name</Label>
              <FormInput
                value={formName}
                onChange={e => setFormName(e.target.value)}
                placeholder="e.g. QMS, SCM, Digital"
                $error={!!formError}
                autoFocus
                onKeyDown={e => { if (e.key === 'Enter') handleSubmit(); }}
              />
              {formError && <FieldError>{formError}</FieldError>}
            </FieldGroup>
            <SubmitBtn onClick={handleSubmit} disabled={submitting}>
              {submitting ? 'Saving...' : editItem ? 'Update' : 'Create'}
            </SubmitBtn>
          </ModalBox>
        </ModalOverlay>
      )}

      {deleteItem && (
        <ModalOverlay onClick={() => setDeleteItem(null)}>
          <ModalBox onClick={e => e.stopPropagation()}>
            <ModalHeader>
              <h3>Delete HQ Function</h3>
              <IconBtn onClick={() => setDeleteItem(null)} style={{ background: '#f1f5f9', color: '#64748b' }}><X size={18} /></IconBtn>
            </ModalHeader>
            <p style={{ color: '#475569', fontSize: '0.9rem', lineHeight: 1.5 }}>
              Are you sure you want to delete <strong>{deleteItem.name}</strong>? This may affect related audit plans and context profiles.
            </p>
            <DeleteBtn onClick={handleDelete}>Delete</DeleteBtn>
          </ModalBox>
        </ModalOverlay>
      )}
    </Page>
  );
}
