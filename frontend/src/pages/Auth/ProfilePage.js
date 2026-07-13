import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import styled, { keyframes } from 'styled-components';
import { 
  User, Shield, Lock, LogOut, Edit2, 
  X, Camera, ChevronLeft, CheckCircle, Trash2 
} from 'lucide-react';
import API from '../../api/axios';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

// ─── Animations ───────────────────────────────────────────────────────────────
const slideUp = keyframes`
  from { opacity: 0; transform: translateY(20px); }
  to { opacity: 1; transform: translateY(0); }
`;

const Header = styled.div`
  background: white;
  padding: 16px 24px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  position: sticky;
  top: 0;
  z-index: 10;
  box-shadow: 0 1px 3px rgba(0,0,0,0.05);
`;

const BackButton = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  color: #64748b;
  cursor: pointer;
  font-weight: 500;
  transition: color 0.2s;
  &:hover { color: #1e3a8a; }
`;

const Container = styled.div`
  max-width: 900px;
  margin: 40px auto;
  padding: 0 20px 80px;
  animation: ${slideUp} 0.5s ease-out;
`;

const ProfileHero = styled.div`
  background: linear-gradient(135deg, #1e3a8a 0%, #3b82f6 100%);
  border-radius: 24px;
  padding: 40px;
  display: flex;
  align-items: center;
  gap: 32px;
  color: white;
  margin-bottom: 32px;
  position: relative;
  overflow: hidden;

  &::after {
    content: '';
    position: absolute;
    right: -50px;
    bottom: -50px;
    width: 200px;
    height: 200px;
    background: rgba(255,255,255,0.1);
    border-radius: 50%;
  }
`;

const PhotoSection = styled.div`
  position: relative;
`;

const ProfileImage = styled.img`
  width: 120px;
  height: 120px;
  border-radius: 30px;
  object-fit: cover;
  border: 4px solid rgba(255,255,255,0.3);
  background: white;
`;

const PhotoFallback = styled.div`
  width: 120px;
  height: 120px;
  border-radius: 30px;
  background: rgba(255,255,255,0.2);
  display: flex;
  align-items: center;
  justify-content: center;
  border: 4px solid rgba(255,255,255,0.3);
`;

const UploadBtn = styled.label`
  background: white;
  color: #1e3a8a;
  width: 32px;
  height: 32px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  box-shadow: 0 4px 12px rgba(0,0,0,0.15);
  transition: transform 0.2s;
  &:hover { transform: scale(1.1); }
`;

const HeroInfo = styled.div`
  flex: 1;
`;

const UserName = styled.h1`
  font-size: 28px;
  font-weight: 800;
  margin: 0 0 4px 0;
`;

const UserRole = styled.div`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: rgba(255,255,255,0.2);
  padding: 4px 12px;
  border-radius: 12px;
  font-size: 13px;
  font-weight: 600;
  backdrop-filter: blur(4px);
`;

const Grid = styled.div`
  display: grid;
  grid-template-columns: 1.5fr 1fr;
  gap: 24px;
  @media (max-width: 850px) { grid-template-columns: 1fr; }
`;

const Card = styled.div`
  background: white;
  border-radius: 20px;
  padding: 24px;
  border: 1px solid #e2e8f0;
  box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);
`;

const SectionHeader = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24px;
`;

const SectionTitle = styled.h2`
  font-size: 18px;
  font-weight: 700;
  color: #1e293b;
  margin: 0;
  display: flex;
  align-items: center;
  gap: 10px;
`;

const InputGroup = styled.div`
  margin-bottom: 20px;
`;

const Label = styled.label`
  display: block;
  font-size: 13px;
  font-weight: 600;
  color: #64748b;
  margin-bottom: 8px;
`;

const Input = styled.input`
  width: 100%;
  padding: 12px 14px;
  border-radius: 12px;
  border: 1.5px solid #e2e8f0;
  font-size: 15px;
  color: #1e293b;
  transition: all 0.2s;
  background: ${props => props.readOnly ? '#f8fafc' : 'white'};

  &:focus {
    border-color: #3b82f6;
    background: white;
    box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
    outline: none;
  }
`;

const ActionBtn = styled.button`
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 18px;
  border-radius: 12px;
  font-weight: 600;
  font-size: 14px;
  cursor: pointer;
  transition: all 0.2s;
  border: none;

  ${props => props.$primary ? `
    background: #1e3a8a;
    color: white;
    &:hover { background: #1e40af; }
  ` : `
    background: #f1f5f9;
    color: #475569;
    &:hover { background: #e2e8f0; }
  `}

  ${props => props.$outline && `
    background: transparent;
    border: 1.5px solid #e2e8f0;
    &:hover { border-color: #cbd5e1; background: #f8fafc; }
  `}

  &:disabled { opacity: 0.6; cursor: not-allowed; }
`;

const LogoutBtn = styled(ActionBtn)`
  color: #ef4444;
  background: #fef2f2;
  &:hover { background: #fee2e2; }
`;

// ─── CUSTOM CONFIRM MODAL ──────────────────────────────────────────────────
const ModalOverlay = styled.div`
  position: fixed;
  top: 0; left: 0; right: 0; bottom: 0;
  background: rgba(15, 23, 42, 0.4);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
`;

const Modal = styled.div`
  background: white;
  border-radius: 20px;
  padding: 32px;
  width: 100%;
  max-width: 400px;
  box-shadow: 0 20px 25px -5px rgba(0,0,0,0.1);
  animation: ${slideUp} 0.3s ease-out;
`;

const ProfilePage = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  
  const [formData, setFormData] = useState({ 
    full_name: '', email: '', role: '', phone_number: '' 
  });
  const [imagePreview, setImagePreview] = useState(null);
  
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [pwData, setPwData] = useState({ 
    old_password: '', new_password: '', confirm_password: '' 
  });

  const fetchProfile = useCallback(async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await API.get('/profile/', {
        headers: { Authorization: `Token ${token}` }
      });
      setUser(res.data);
      setFormData({
        full_name: res.data.full_name || '',
        email: res.data.email || '',
        role: res.data.role || '',
        phone_number: res.data.phone_number || ''
      });
      if (res.data.profile_picture) {
        setImagePreview(res.data.profile_picture);
      }
      setLoading(false);
    } catch (err) {
      toast.error('Session expired');
      navigate('/login');
    }
  }, [navigate]);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setImagePreview(URL.createObjectURL(file));
      handleSaveImage(file);
    }
  };

  const handleSaveImage = async (file) => {
    const token = localStorage.getItem('token');
    const data = new FormData();
    data.append('profile_picture', file || "");
    try {
      await API.put('/profile/', data, {
        headers: { 
          Authorization: `Token ${token}`,
          'Content-Type': 'multipart/form-data'
        }
      });
      toast.success(file ? 'Photo updated' : 'Photo removed');
    } catch (err) {
      toast.error('Photo upload failed');
    }
  };

  const handleRemoveImage = () => {
    setImagePreview(null);
    handleSaveImage(""); // Empty string to clear
  };

  const handleUpdateProfile = async () => {
    try {
      const token = localStorage.getItem('token');
      await API.put('/profile/', formData, {
        headers: { Authorization: `Token ${token}` }
      });
      toast.success('Information updated');
      setEditing(false);
      fetchProfile();
    } catch (err) {
      toast.error('Update failed');
    }
  };

  const handleLogout = async () => {
    try {
      const token = localStorage.getItem('token');
      if (token) {
        await API.post('/logout/', {}, {
          headers: { Authorization: `Token ${token}` }
        });
      }
    } catch (_) {
      // Proceed with local cleanup regardless
    }
    localStorage.clear();
    navigate('/login');
  };

  const validatePassword = (password) => {
    const errors = [];
    if (password.length < 8) errors.push('at least 8 characters');
    if (!/[A-Z]/.test(password)) errors.push('one uppercase letter');
    if (!/[a-z]/.test(password)) errors.push('one lowercase letter');
    if (!/\d/.test(password)) errors.push('one digit');
    if (!/[!@#$%^&*(),.?":{}|<>~`_\-+=\[\]\\;\'\/]/.test(password)) errors.push('one special character');
    return errors;
  };

  const handleChangePassword = async () => {
    if (!pwData.old_password) {
      toast.error('Current password is required');
      return;
    }
    if (!pwData.new_password) {
      toast.error('New password is required');
      return;
    }
    if (!pwData.confirm_password) {
      toast.error('Please confirm your new password');
      return;
    }
    if (pwData.new_password !== pwData.confirm_password) {
      toast.error("Passwords don't match");
      return;
    }
    const pwdErrors = validatePassword(pwData.new_password);
    if (pwdErrors.length > 0) {
      toast.error('Password must contain: ' + pwdErrors.join(', '));
      return;
    }
    try {
      const token = localStorage.getItem('token');
      await API.post('/change-password/', pwData, {
        headers: { Authorization: `Token ${token}` }
      });
      toast.success('Password changed. Please login again.');
      setShowPasswordModal(false);
      setPwData({ old_password: '', new_password: '', confirm_password: '' });
      localStorage.clear();
      setTimeout(() => navigate('/login'), 1500);
    } catch (err) {
      const data = err.response?.data;
      if (data) {
        const messages = [];
        if (data.old_password) messages.push(data.old_password);
        if (data.new_password) messages.push(data.new_password);
        if (data.confirm_password) messages.push(data.confirm_password);
        if (data.message) messages.push(data.message);
        if (messages.length > 0) {
          toast.error(messages.flat().join(' '));
        } else {
          toast.error('Failed to change password');
        }
      } else {
        toast.error('Failed to change password');
      }
    }
  };

  if (loading) return <Header><BackButton onClick={() => navigate('/dashboard')}><ChevronLeft size={20}/> Back</BackButton></Header>;

  return (
    <>
      <Header>
        <BackButton onClick={() => navigate('/dashboard')}>
          <ChevronLeft size={20} /> Dashboard
        </BackButton>
        <LogoutBtn onClick={() => setShowLogoutModal(true)}>
          <LogOut size={18} /> Logout
        </LogoutBtn>
      </Header>

      <Container>
        <ToastContainer position="bottom-right" />
        
        <ProfileHero>
          <PhotoSection>
            {imagePreview ? (
              <ProfileImage src={imagePreview} />
            ) : (
              <PhotoFallback><User size={48} color="rgba(255,255,255,0.5)" /></PhotoFallback>
            )}
            <div style={{ position: "absolute", bottom: -5, right: -5, display: "flex", gap: "8px" }}>
              {imagePreview && (
                <button type="button" onClick={handleRemoveImage} style={{ background: "white", color: "#ef4444", width: 32, height: 32, borderRadius: 10, border: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 4px 12px rgba(0,0,0,0.15)" }} title="Remove Photo">
                   <Trash2 size={16} />
                </button>
              )}
              <UploadBtn title="Upload Photo">
                 <Camera size={16} />
                 <input type="file" hidden onChange={handleFileChange} accept="image/*" />
              </UploadBtn>
            </div>
          </PhotoSection>
          
          <HeroInfo>
            <UserName>{user.full_name || 'Guest User'}</UserName>
            <UserRole>
               <Shield size={14} /> {user.role}
            </UserRole>
          </HeroInfo>
        </ProfileHero>

        <Grid>
          <Card>
            <SectionHeader>
              <SectionTitle><User size={20} color="#3b82f6" /> User Information</SectionTitle>
              {!editing ? (
                <ActionBtn $outline onClick={() => setEditing(true)}>
                  <Edit2 size={16} /> Edit
                </ActionBtn>
              ) : (
                <div style={{ display: 'flex', gap: '10px' }}>
                  <ActionBtn $primary onClick={handleUpdateProfile}><CheckCircle size={16}/> Save</ActionBtn>
                  <ActionBtn onClick={() => setEditing(false)}><X size={16}/></ActionBtn>
                </div>
              )}
            </SectionHeader>

            <InputGroup>
              <Label>Full Name</Label>
              <Input 
                value={formData.full_name} 
                onChange={e => setFormData({...formData, full_name: e.target.value})}
                readOnly={!editing}
              />
            </InputGroup>

            <InputGroup>
              <Label>Email Address</Label>
              <Input 
                value={formData.email} 
                readOnly={true}
                title="Email address cannot be changed"
              />
            </InputGroup>

            <InputGroup>
              <Label>Phone Number</Label>
              <Input 
                placeholder="+91 XXXXX XXXXX"
                value={formData.phone_number} 
                onChange={e => setFormData({...formData, phone_number: e.target.value})}
                readOnly={!editing}
              />
            </InputGroup>
          </Card>

          <Card>
            <SectionTitle style={{ marginBottom: '24px' }}>
              <Lock size={20} color="#f59e0b" /> Account Security
            </SectionTitle>
            <p style={{ fontSize: '14px', color: '#64748b', marginBottom: '20px' }}>
              Manage your password and security settings to keep your account safe.
            </p>
            <ActionBtn $outline style={{ width: '100%' }} onClick={() => setShowPasswordModal(true)}>
              Change Password
            </ActionBtn>
          </Card>
        </Grid>
      </Container>

      {/* Logout Confirmation */}
      {showLogoutModal && (
        <ModalOverlay>
          <Modal>
            <SectionTitle style={{ justifyContent: 'center', marginBottom: '16px' }}>Logout Confirmation</SectionTitle>
            <p style={{ textAlign: 'center', color: '#64748b', marginBottom: '24px' }}>
              Are you sure you want to end your session? You will need to log in again to access the dashboard.
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <ActionBtn $primary onClick={handleLogout}>Ok, Logout</ActionBtn>
              <ActionBtn $outline onClick={() => setShowLogoutModal(false)}>Cancel</ActionBtn>
            </div>
          </Modal>
        </ModalOverlay>
      )}

      {/* Password Modal */}
      {showPasswordModal && (
        <ModalOverlay>
          <Modal style={{ maxWidth: '450px' }}>
            <SectionHeader>
               <SectionTitle>Change Password</SectionTitle>
               <X size={20} style={{ cursor: 'pointer' }} onClick={() => setShowPasswordModal(false)} />
            </SectionHeader>
            <InputGroup>
              <Label>Current Password</Label>
              <Input type="password" value={pwData.old_password} onChange={e => setPwData({...pwData, old_password: e.target.value})} />
            </InputGroup>
            <InputGroup>
              <Label>New Password</Label>
              <Input type="password" value={pwData.new_password} onChange={e => setPwData({...pwData, new_password: e.target.value})} />
            </InputGroup>
            <InputGroup>
              <Label>Confirm New Password</Label>
              <Input type="password" value={pwData.confirm_password} onChange={e => setPwData({...pwData, confirm_password: e.target.value})} />
            </InputGroup>
            <ActionBtn $primary style={{ width: '100%', marginTop: '10px' }} onClick={handleChangePassword}>
              Update Securely
            </ActionBtn>
          </Modal>
        </ModalOverlay>
      )}
    </>
  );
};

export default ProfilePage;
