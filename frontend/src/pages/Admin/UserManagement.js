import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import styled, { keyframes } from 'styled-components';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import {
  Users, UserPlus, Search, ChevronLeft, Bell, User, LogOut,
  Edit2, Trash2, Eye, Key, ToggleLeft, ToggleRight,
  ChevronRight, ChevronLeft as ChevronLeftIcon,
  X, CheckCircle, XCircle, AlertTriangle, Shield,
  Building2, Mail, Phone, Calendar, Clock, EyeOff, Eye as EyeIcon,
  Lock, Filter, RotateCcw, Repeat2
} from 'lucide-react';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';
import API from '../../api/axios';
import SearchableUserSelect from '../../components/Common/SearchableUserSelect';
import { invalidateUserCache } from '../../utils/userCache';
import { useAudit } from '../../context/AuditContext';

const fadeIn = keyframes`
  from { opacity: 0; transform: translateY(12px); }
  to   { opacity: 1; transform: translateY(0); }
`;

const slideInRight = keyframes`
  from { transform: translateX(100%); }
  to   { transform: translateX(0); }
`;

const slideOutRight = keyframes`
  from { transform: translateX(0); }
  to   { transform: translateX(100%); }
`;

const shimmer = keyframes`
  0% { background-position: -200px 0; }
  100% { background-position: calc(200px + 100%) 0; }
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

    &:hover {
      color: #fff;
    }
  }

  .separator {
    cursor: default;
    opacity: 0.5;
  }

  .current {
    color: #fff;
    font-weight: 600;
    cursor: default;
  }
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
  position: relative;
  background: rgba(255,255,255,0.12);
  border: 1px solid rgba(255,255,255,0.15);
  border-radius: 10px;
  width: 38px;
  height: 38px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  color: #fff;
  transition: all 0.2s;

  &:hover {
    background: rgba(255,255,255,0.2);
  }
`;

const NotifDot = styled.span`
  position: absolute;
  top: 6px;
  right: 6px;
  width: 7px;
  height: 7px;
  background: #ef4444;
  border-radius: 50%;
  border: 2px solid #1565c0;
`;

const ProfileBadge = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  background: rgba(255,255,255,0.1);
  border: 1px solid rgba(255,255,255,0.2);
  border-radius: 10px;
  padding: 6px 14px 6px 10px;
  cursor: pointer;
  transition: all 0.2s;

  &:hover {
    background: rgba(255,255,255,0.18);
  }
`;

const AvatarCircle = styled.div`
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: ${({ $bg }) => $bg || '#42a5f5'};
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-size: 0.75rem;
  font-weight: 700;
  flex-shrink: 0;
`;

const ProfileName = styled.span`
  color: #fff;
  font-size: 0.82rem;
  font-weight: 600;
`;

const ProfileRole = styled.span`
  color: rgba(255,255,255,0.6);
  font-size: 0.7rem;
`;

const Content = styled.main`
  padding: 28px 32px;
  max-width: 1360px;
  margin: 0 auto;
  width: 100%;
  box-sizing: border-box;
`;

const StatsRow = styled.div`
  display: grid;
  grid-template-columns: repeat(8, 1fr);
  gap: 12px;
  margin-bottom: 24px;
  animation: ${fadeIn} 0.3s ease;

  @media (max-width: 1200px) {
    grid-template-columns: repeat(4, 1fr);
  }
  @media (max-width: 640px) {
    grid-template-columns: repeat(2, 1fr);
  }
`;

const StatCard = styled.div`
  background: #fff;
  border-radius: 14px;
  padding: 16px;
  display: flex;
  align-items: center;
  gap: 12px;
  box-shadow: 0 1px 4px rgba(0,0,0,0.04);
  border: 2px solid ${({ $active }) => $active ? '#1565c0' : '#e2e8f0'};
  transition: all 0.25s cubic-bezier(0.4,0,0.2,1);
  cursor: pointer;
  user-select: none;

  &:hover {
    transform: translateY(-3px);
    box-shadow: 0 8px 24px rgba(0,0,0,0.08);
    border-color: ${({ $active }) => $active ? '#1565c0' : '#94a3b8'};
  }
`;

const StatIconWrap = styled.div`
  width: 38px;
  height: 38px;
  border-radius: 10px;
  background: ${({ $bg }) => $bg || '#e3f2fd'};
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
`;

const StatInfo = styled.div`
  display: flex;
  flex-direction: column;
  min-width: 0;
`;

const StatValue = styled.span`
  font-size: 1.15rem;
  font-weight: 800;
  color: #1e293b;
  line-height: 1.2;
  letter-spacing: -0.01em;
`;

const StatLabel = styled.span`
  font-size: 0.65rem;
  color: #64748b;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.4px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`;

const Toolbar = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 20px;
  flex-wrap: wrap;
  animation: ${fadeIn} 0.4s ease;
`;

const SearchWrapper = styled.div`
  position: relative;
  flex: 1;
  min-width: 220px;
  max-width: 320px;
`;

const SearchInput = styled.input`
  width: 100%;
  padding: 9px 14px 9px 36px;
  border: 1.5px solid #d0d8e8;
  border-radius: 10px;
  background: #fff;
  font-size: 0.85rem;
  color: #1a2332;
  outline: none;
  box-sizing: border-box;
  transition: all 0.2s;
  &::placeholder { color: #9eaabf; font-size: 0.82rem; }
  &:focus { border-color: #1565c0; box-shadow: 0 0 0 3px rgba(21,101,192,0.08); }
`;

const SearchIconWrap = styled.div`
  position: absolute;
  left: 11px;
  top: 50%;
  transform: translateY(-50%);
  color: #9eaabf;
  display: flex;
  pointer-events: none;
`;

const StyledFilterSelect = styled.select`
  padding: 9px 32px 9px 12px;
  border: 1.5px solid #d0d8e8;
  border-radius: 10px;
  background: #fff url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%239eaabf' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E") no-repeat right 10px center;
  font-size: 0.85rem;
  color: #1a2332;
  outline: none;
  cursor: pointer;
  appearance: none;
  min-width: 130px;
  transition: all 0.2s;
  &:focus { border-color: #1565c0; box-shadow: 0 0 0 3px rgba(21,101,192,0.08); }
`;

const ResetBtn = styled.button`
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 9px 14px;
  background: #fff;
  border: 1.5px solid #d0d8e8;
  border-radius: 10px;
  font-size: 0.82rem;
  color: #64748b;
  cursor: pointer;
  transition: all 0.2s;
  font-weight: 500;
  white-space: nowrap;
  &:hover { border-color: #94a3b8; color: #1e293b; background: #f8fafc; }
`;

const AddUserBtn = styled.button`
  display: flex;
  align-items: center;
  gap: 6px;
  background: linear-gradient(135deg, #1565c0, #1976d2);
  color: #fff;
  border: none;
  border-radius: 10px;
  padding: 9px 18px;
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
  box-shadow: 0 3px 10px rgba(21,101,192,0.25);
  white-space: nowrap;
  margin-left: auto;
  &:hover { transform: translateY(-1px); box-shadow: 0 5px 16px rgba(21,101,192,0.35); }
  &:active { transform: translateY(0); }
`;

const TableCard = styled.div`
  background: #fff;
  border-radius: 16px;
  box-shadow: 0 1px 6px rgba(0,0,0,0.05);
  border: 1px solid #e2e8f0;
  overflow: hidden;
  animation: ${fadeIn} 0.5s ease;
`;

const TableScroll = styled.div`
  overflow-x: auto;
`;

const StyledTable = styled.table`
  width: 100%;
  border-collapse: collapse;
  min-width: 900px;
`;

const Th = styled.th`
  text-align: left;
  padding: 13px 16px;
  font-size: 0.68rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.6px;
  color: #64748b;
  background: #f8fafc;
  border-bottom: 2px solid #e2e8f0;
  white-space: nowrap;
`;

const Td = styled.td`
  padding: 12px 16px;
  font-size: 0.84rem;
  color: #1e293b;
  border-bottom: 1px solid #f1f5f9;
  vertical-align: middle;
`;

const Tr = styled.tr`
  transition: background 0.12s;
  &:hover { background: #f8fafc; }
  &:last-child td { border-bottom: none; }
`;

const UserCell = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
`;

const UserAvatar = styled.div`
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: ${({ $bg }) => $bg || '#e3f2fd'};
  display: flex;
  align-items: center;
  justify-content: center;
  color: ${({ $color }) => $color || '#1565c0'};
  font-size: 0.78rem;
  font-weight: 700;
  flex-shrink: 0;
`;

const UserName = styled.span`
  font-weight: 600;
  color: #1e293b;
`;

const UserEmail = styled.div`
  font-size: 0.78rem;
  color: #94a3b8;
  margin-top: 1px;
`;

const RoleBadge = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 10px;
  border-radius: 6px;
  font-size: 0.72rem;
  font-weight: 600;
  background: ${({ $role }) =>
    $role === 'HQ QA Manager' ? '#f3e8ff' :
    $role === 'Internal QA Manager' ? '#e0f2fe' :
    $role === 'Auditor' ? '#fff7ed' :
    $role === 'Auditee' ? '#ecfdf5' : '#f1f5f9'};
  color: ${({ $role }) =>
    $role === 'HQ QA Manager' ? '#7e22ce' :
    $role === 'Internal QA Manager' ? '#0369a1' :
    $role === 'Auditor' ? '#c2410c' :
    $role === 'Auditee' ? '#15803d' : '#475569'};
`;

const StatusBadge = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 10px;
  border-radius: 6px;
  font-size: 0.72rem;
  font-weight: 600;
  background: ${({ $active }) => $active ? '#e8f5e9' : '#ffebee'};
  color: ${({ $active }) => $active ? '#2e7d32' : '#c62828'};
`;

const ActionBtn = styled.button`
  background: none;
  border: none;
  cursor: pointer;
  padding: 5px;
  border-radius: 6px;
  color: #64748b;
  transition: all 0.15s;
  vertical-align: middle;
  position: relative;

  &:hover {
    background: ${({ $danger }) => $danger ? '#fef2f2' : '#f1f5f9'};
    color: ${({ $danger }) => $danger ? '#dc2626' : '#1e293b'};
  }

  &[data-tooltip]:hover::after {
    content: attr(data-tooltip);
    position: absolute;
    bottom: calc(100% + 6px);
    left: 50%;
    transform: translateX(-50%);
    background: #1e293b;
    color: #fff;
    font-size: 0.68rem;
    padding: 4px 8px;
    border-radius: 5px;
    white-space: nowrap;
    font-weight: 500;
    z-index: 10;
    pointer-events: none;
    box-shadow: 0 2px 8px rgba(0,0,0,0.15);
  }
`;

const PaginationRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  border-top: 1px solid #e2e8f0;
  background: #f8fafc;
  flex-wrap: wrap;
  gap: 10px;
`;

const PaginationInfo = styled.span`
  font-size: 0.8rem;
  color: #64748b;
`;

const PaginationControls = styled.div`
  display: flex;
  align-items: center;
  gap: 4px;
`;

const PageBtn = styled.button`
  min-width: 32px;
  height: 32px;
  border: 1px solid ${({ $active }) => $active ? '#1565c0' : '#d0d8e8'};
  border-radius: 8px;
  background: ${({ $active }) => $active ? '#1565c0' : '#fff'};
  color: ${({ $active }) => $active ? '#fff' : '#475569'};
  font-size: 0.78rem;
  font-weight: ${({ $active }) => $active ? '700' : '500'};
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.15s;
  &:hover:not(:disabled) {
    border-color: #1565c0;
    background: ${({ $active }) => $active ? '#1565c0' : '#f0f7ff'};
  }
  &:disabled { opacity: 0.4; cursor: not-allowed; }
`;

const PageSizeSelect = styled.select`
  padding: 6px 28px 6px 10px;
  border: 1px solid #d0d8e8;
  border-radius: 8px;
  background: #fff url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='10' viewBox='0 0 24 24' fill='none' stroke='%239eaabf' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E") no-repeat right 8px center;
  font-size: 0.78rem;
  color: #475569;
  outline: none;
  cursor: pointer;
  appearance: none;
`;

const Overlay = styled.div`
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  animation: ${fadeIn} 0.15s ease;
`;

const ModalCard = styled.div`
  background: #fff;
  border-radius: 16px;
  padding: 28px 32px;
  width: 100%;
  max-width: ${({ $maxW }) => $maxW || '500px'};
  box-shadow: 0 12px 48px rgba(0,0,0,0.2);
  max-height: 90vh;
  overflow-y: auto;
`;

const ModalTop = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
`;

const ModalTitle = styled.h2`
  color: ${({ $color }) => $color || '#0d47a1'};
  font-size: 1.1rem;
  font-weight: 700;
  margin: 0;
  display: flex;
  align-items: center;
  gap: 8px;
`;

const CloseBtn = styled.button`
  background: none;
  border: none;
  cursor: pointer;
  color: #5a6a7a;
  display: flex;
  padding: 4px;
  border-radius: 6px;
  transition: all 0.15s;
  &:hover { background: #f1f5f9; color: #1e293b; }
`;

const DrawerOverlay = styled.div`
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,0.35);
  z-index: 1000;
  animation: ${fadeIn} 0.15s ease;
`;

const Drawer = styled.div`
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  width: 100%;
  max-width: 540px;
  background: #fff;
  box-shadow: -8px 0 40px rgba(0,0,0,0.12);
  z-index: 1001;
  display: flex;
  flex-direction: column;
  animation: ${({ $closing }) => $closing ? slideOutRight : slideInRight} 0.25s ease;
`;

const DrawerHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 20px 24px;
  border-bottom: 1px solid #e2e8f0;
  flex-shrink: 0;
`;

const DrawerTitle = styled.h2`
  font-size: 1.1rem;
  font-weight: 700;
  color: #0d47a1;
  margin: 0;
  display: flex;
  align-items: center;
  gap: 8px;
`;

const DrawerBody = styled.div`
  flex: 1;
  overflow-y: auto;
  padding: 24px;
`;

const DrawerFooter = styled.div`
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  padding: 16px 24px;
  border-top: 1px solid #e2e8f0;
  background: #f8fafc;
  flex-shrink: 0;
`;

const Form = styled.div`
  display: flex;
  flex-direction: column;
  gap: 16px;
`;

const FieldGroup = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
`;

const Label = styled.label`
  font-size: 0.8rem;
  font-weight: 600;
  color: #374151;
  display: flex;
  align-items: center;
  gap: 4px;
`;

const RequiredMark = styled.span`
  color: #dc2626;
`;

const Input = styled.input`
  padding: 10px 14px;
  border: 1.5px solid ${({ $error }) => $error ? '#d32f2f' : '#d0d8e8'};
  border-radius: 10px;
  background: ${({ $readOnly }) => $readOnly ? '#f8fafc' : '#f8f9ff'};
  font-size: 0.88rem;
  color: #1a2332;
  outline: none;
  transition: all 0.2s;
  box-sizing: border-box;
  &::placeholder { color: #9eaabf; }
  &:focus {
    border-color: ${({ $error }) => $error ? '#d32f2f' : '#1565c0'};
    background: #fff;
    box-shadow: ${({ $error }) => $error ? '0 0 0 3px rgba(211,47,47,0.08)' : '0 0 0 3px rgba(21,101,192,0.08)'};
  }
`;

const PasswordInputWrap = styled.div`
  position: relative;
`;

const PasswordToggleBtn = styled.button`
  position: absolute;
  right: 10px;
  top: 50%;
  transform: translateY(-50%);
  background: none;
  border: none;
  cursor: pointer;
  color: #94a3b8;
  display: flex;
  padding: 4px;
  &:hover { color: #475569; }
`;

const FormSelect = styled.select`
  padding: 10px 14px;
  border: 1.5px solid ${({ $error }) => $error ? '#d32f2f' : '#d0d8e8'};
  border-radius: 10px;
  background: #f8f9ff;
  font-size: 0.88rem;
  color: #1a2332;
  outline: none;
  cursor: pointer;
  transition: all 0.2s;
  &:focus { border-color: #1565c0; background: #fff; box-shadow: 0 0 0 3px rgba(21,101,192,0.08); }
`;

const FieldError = styled.span`
  color: #d32f2f;
  font-size: 0.72rem;
  padding-left: 4px;
`;

const PasswordStrengthCard = styled.div`
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 12px 14px;
`;

const StrengthTitle = styled.div`
  font-size: 0.78rem;
  font-weight: 600;
  color: #475569;
  margin-bottom: 6px;
  display: flex;
  align-items: center;
  gap: 5px;
`;

const StrengthBar = styled.div`
  height: 4px;
  border-radius: 2px;
  background: #e2e8f0;
  margin-bottom: 8px;
  overflow: hidden;
`;

const StrengthFill = styled.div`
  height: 100%;
  width: ${({ $percent }) => $percent}%;
  background: ${({ $color }) => $color || '#ef4444'};
  border-radius: 2px;
  transition: all 0.3s;
`;

const StrengthList = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 4px 16px;
`;

const StrengthItem = styled.div`
  font-size: 0.72rem;
  color: ${({ $valid }) => $valid ? '#2e7d32' : '#94a3b8'};
  display: flex;
  align-items: center;
  gap: 4px;
`;

const ViewFieldRow = styled.div`
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 10px 0;
  border-bottom: 1px solid #f1f5f9;

  &:last-child { border-bottom: none; }
`;

const ViewLabel = styled.span`
  font-size: 0.72rem;
  font-weight: 600;
  color: #64748b;
  text-transform: uppercase;
  letter-spacing: 0.4px;
`;

const ViewValue = styled.span`
  font-size: 0.92rem;
  color: #1e293b;
  font-weight: 500;
`;

const ConfirmDialog = styled.div`
  text-align: center;
  padding: 8px 0;
`;

const ConfirmIcon = styled.div`
  width: 56px;
  height: 56px;
  border-radius: 50%;
  background: ${({ $danger }) => $danger ? '#fef2f2' : '#f0f7ff'};
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 auto 14px;
`;

const ConfirmMsg = styled.p`
  color: #475569;
  font-size: 0.9rem;
  line-height: 1.6;
  margin: 0 0 4px;
`;

const ConfirmSub = styled.p`
  color: #94a3b8;
  font-size: 0.82rem;
  margin: 0 0 16px;
`;

const DeleteInput = styled.input`
  width: 100%;
  padding: 10px 14px;
  border: 1.5px solid #d0d8e8;
  border-radius: 10px;
  font-size: 0.88rem;
  text-align: center;
  outline: none;
  box-sizing: border-box;
  transition: all 0.2s;
  &:focus { border-color: #dc2626; box-shadow: 0 0 0 3px rgba(220,38,38,0.08); }
  &::placeholder { color: #9eaabf; }
`;

const EmptyStateWrap = styled.div`
  text-align: center;
  padding: 60px 20px;
`;

const EmptyIcon = styled.div`
  width: 64px;
  height: 64px;
  border-radius: 50%;
  background: #f1f5f9;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 auto 16px;
`;

const EmptyTitle = styled.h3`
  font-size: 1rem;
  font-weight: 700;
  color: #1e293b;
  margin: 0 0 6px;
`;

const EmptyDesc = styled.p`
  font-size: 0.85rem;
  color: #94a3b8;
  margin: 0 0 18px;
`;

const SkeletonBox = styled.div`
  background: linear-gradient(90deg, #f1f5f9 25%, #e2e8f0 50%, #f1f5f9 75%);
  background-size: 200px 100%;
  animation: ${shimmer} 1.5s ease-in-out infinite;
  border-radius: 8px;
  height: ${({ $h }) => $h || '16px'};
  width: ${({ $w }) => $w || '100%'};
`;

const SkeletonCard = styled.div`
  background: #fff;
  border-radius: 14px;
  padding: 16px;
  display: flex;
  align-items: center;
  gap: 12px;
  border: 1px solid #e2e8f0;
`;

const SkeletonRow = styled.tr`
  td {
    padding: 14px 16px;
    border-bottom: 1px solid #f1f5f9;
  }
`;

const DelegationCard = styled.div`
  background: #fff;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  padding: 20px;
  margin-top: 16px;
`;

const DelegationHeader = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 4px;
`;

const DelegationTitle = styled.h3`
  font-size: 0.85rem;
  font-weight: 700;
  color: #0d47a1;
  margin: 0;
`;

const DelegationSubtitle = styled.p`
  font-size: 0.78rem;
  color: #64748b;
  margin: 0 0 16px 0;
  line-height: 1.5;
`;

const ToggleRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 14px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
`;

const ToggleLabel = styled.span`
  font-size: 0.85rem;
  font-weight: 600;
  color: #374151;
`;

const ToggleSwitch = styled.button`
  width: 44px;
  height: 24px;
  border-radius: 12px;
  border: none;
  background: ${({ $active }) => $active ? '#1565c0' : '#d0d8e8'};
  cursor: pointer;
  position: relative;
  transition: background 0.2s;
  padding: 0;
  flex-shrink: 0;

  &::after {
    content: '';
    position: absolute;
    top: 2px;
    left: ${({ $active }) => $active ? '22px' : '2px'};
    width: 20px;
    height: 20px;
    border-radius: 50%;
    background: #fff;
    transition: left 0.2s;
    box-shadow: 0 1px 3px rgba(0,0,0,0.15);
  }
`;

const DatePickerWrapper = styled.div`
  .react-datepicker-wrapper {
    width: 100%;
  }
  .react-datepicker__input-container input {
    width: 100%;
    padding: 10px 14px;
    border: 1.5px solid #d0d8e8;
    border-radius: 10px;
    background: #f8f9ff;
    font-size: 0.88rem;
    color: #1a2332;
    outline: none;
    transition: all 0.2s;
    box-sizing: border-box;
    cursor: pointer;
    &:focus {
      border-color: #1565c0;
      background: #fff;
      box-shadow: 0 0 0 3px rgba(21,101,192,0.08);
    }
    &::placeholder {
      color: #9eaabf;
    }
  }
`;

const DelegatePreviewCard = styled.div`
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 14px;
  margin-top: 16px;
`;

const PreviewTitle = styled.div`
  font-size: 0.78rem;
  font-weight: 700;
  color: #0d47a1;
  margin-bottom: 10px;
  display: flex;
  align-items: center;
  gap: 6px;
`;

const PreviewRow = styled.div`
  display: flex;
  justify-content: space-between;
  padding: 6px 0;
  font-size: 0.82rem;
  border-bottom: 1px solid #f1f5f9;
  &:last-child { border-bottom: none; }
`;

const PreviewLabel = styled.span`
  color: #64748b;
  font-weight: 500;
`;

const PreviewValue = styled.span`
  color: #1e293b;
  font-weight: 600;
`;

const toastConfig = { position: 'bottom-right', autoClose: 3000, hideProgressBar: false };

const USER_ROLE_OPTIONS = ['Super Admin', 'HQ QA Manager', 'Internal QA Manager', 'Auditor', 'Auditee'];
const PAGE_SIZE_OPTIONS = [10, 20, 50, 100];

const roleColors = {
  'HQ QA Manager': { bg: '#f3e8ff', color: '#7e22ce', iconBg: '#f3e8ff' },
  'Internal QA Manager': { bg: '#e0f2fe', color: '#0369a1', iconBg: '#e0f2fe' },
  'Auditor': { bg: '#fff7ed', color: '#c2410c', iconBg: '#fff7ed' },
  'Auditee': { bg: '#ecfdf5', color: '#15803d', iconBg: '#ecfdf5' },
};

export default function UserManagement() {
  const navigate = useNavigate();
  const { userName: ctxUserName } = useAudit();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [modal, setModal] = useState(null);
  const [drawer, setDrawer] = useState(null);
  const [drawerClosing, setDrawerClosing] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [form, setForm] = useState({});
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState('');
  const [activeCard, setActiveCard] = useState(null);
  const [showPassword, setShowPassword] = useState(false);
  const [delegationEnabled, setDelegationEnabled] = useState(false);
  const [delegateUserId, setDelegateUserId] = useState('');
  const [startDate, setStartDate] = useState(null);
  const [endDate, setEndDate] = useState(null);
  const [autoExpire, setAutoExpire] = useState(true);
  const [delegationErrors, setDelegationErrors] = useState({});
  const [userDelegations, setUserDelegations] = useState([]);
  const [revokeDelegationId, setRevokeDelegationId] = useState(null);
  const [availableUnits, setAvailableUnits] = useState([]);

  useEffect(() => { fetchUsers(); }, []);

  const fetchUnits = async () => {
    try {
      const res = await API.get('/audit/units/', {
        headers: { Authorization: `Token ${localStorage.getItem('token')}` }
      });
      const units = Array.isArray(res.data) ? res.data : [];
      setAvailableUnits(units);
    } catch (_) {
      setAvailableUnits([]);
    }
  };

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const res = await API.get('/superadmin/users/', {
        headers: { Authorization: `Token ${localStorage.getItem('token')}` }
      });
      setUsers(Array.isArray(res.data) ? res.data : res.data?.results || res.data?.users || []);
    } catch (err) {
      toast.error('Failed to load users', toastConfig);
    } finally {
      setLoading(false);
    }
  };

  const handleRevokeDelegation = async () => {
    if (!revokeDelegationId) return;
    const id = revokeDelegationId;
    setUserDelegations(prev => prev.filter(d => d.id !== id));
    setRevokeDelegationId(null);
    setModal(null);
    try {
      await API.delete(`/superadmin/delegations/${id}/`, {
        headers: { Authorization: `Token ${localStorage.getItem('token')}` }
      });
      toast.success('Delegation revoked successfully.', toastConfig);
      invalidateUserCache();
      window.dispatchEvent(new CustomEvent('delegation-change', {
        detail: { action: 'revoke', delegationId: id }
      }));
    } catch (err) {
      const msg = err.response?.data?.message || err.response?.data?.detail || 'Failed to revoke delegation';
      toast.error(msg, toastConfig);
      if (selectedUser) fetchDelegations(selectedUser.id);
    }
  };

  const fetchDelegations = async (userId) => {
    try {
      const res = await API.get(`/superadmin/delegations/?user_id=${userId}`, {
        headers: { Authorization: `Token ${localStorage.getItem('token')}` }
      });
      setUserDelegations(res.data);
    } catch (err) {
      setUserDelegations([]);
    }
  };

  const filteredUsers = useMemo(() => {
    return users.filter(u => {
      const q = search.toLowerCase().trim();
      const matchSearch = !q ||
        (u.full_name || '').toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q) ||
        (u.phone_number || '').toLowerCase().includes(q);
      const matchRole = !roleFilter || u.role === roleFilter;
      const matchStatus = !statusFilter ||
        (statusFilter === 'active' && u.is_active !== false) ||
        (statusFilter === 'disabled' && u.is_active === false);
      return matchSearch && matchRole && matchStatus;
    });
  }, [users, search, roleFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredUsers.length / pageSize));
  const paginatedUsers = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredUsers.slice(start, start + pageSize);
  }, [filteredUsers, page, pageSize]);

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [totalPages, page]);

  const getPageNumbers = () => {
    const pages = [];
    const maxVisible = 5;
    let start = Math.max(1, page - Math.floor(maxVisible / 2));
    let end = Math.min(totalPages, start + maxVisible - 1);
    if (end - start + 1 < maxVisible) start = Math.max(1, end - maxVisible + 1);
    for (let i = start; i <= end; i++) pages.push(i);
    return pages;
  };

  const resetFilters = () => {
    setSearch('');
    setRoleFilter('');
    setStatusFilter('');
    setPage(1);
    setActiveCard(null);
  };

  const openDrawer = (mode, user = null) => {
    fetchUnits();
    setDrawerClosing(false);
    setErrors({});
    setShowPassword(false);
    setDelegationEnabled(false);
    setDelegateUserId('');
    setStartDate(null);
    setEndDate(null);
    setAutoExpire(true);
    setDelegationErrors({});
    if (mode === 'add') {
      setForm({ full_name: '', email: '', phone_number: '', role: '', unit_name: '', password: '', confirm_password: '', status: 'active' });
      setSelectedUser(null);
    } else if (mode === 'edit' && user) {
      setForm({
        _id: user.id,
        full_name: user.full_name || '',
        email: user.email || '',
        phone_number: user.phone_number || '',
        role: user.role || '',
        unit_name: user.unit_name || '',
        status: user.is_active !== false ? 'active' : 'disabled',
        password: '',
        confirm_password: '',
      });
      setSelectedUser(user);
      fetchDelegations(user.id);
    }
    setDrawer(mode);
  };

  const closeDrawer = () => {
    setDrawerClosing(true);
    setTimeout(() => { setDrawer(null); setDrawerClosing(false); }, 220);
  };

  const openModal = (mode, user = null) => {
    setErrors({});
    setDeleteConfirm('');
    setUserDelegations([]);
    if (mode === 'view' && user) {
      setSelectedUser(user);
      fetchDelegations(user.id);
    
    } else if (mode === 'delete' && user) {
      setSelectedUser(user);
    } else if (mode === 'toggle-status' && user) {
      setSelectedUser(user);
    } else if (mode === 'reset-password' && user) {
      setSelectedUser(user);
      setForm({ password: '', confirm_password: '' });
    }
    setModal(mode);
  };

  const handleInputChange = (field, value) => {
    setForm(prev => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors(prev => ({ ...prev, [field]: null }));
  };

  const passwordStrength = useMemo(() => {
    const pwd = form.password || '';
    const checks = {
      min8: pwd.length >= 8,
      upper: /[A-Z]/.test(pwd),
      lower: /[a-z]/.test(pwd),
      number: /\d/.test(pwd),
      special: /[!@#$%^&*(),.?":{}|<>~`_\-+=\[\]\\;\'\/]/.test(pwd),
    };
    const passed = Object.values(checks).filter(Boolean).length;
    const percent = (passed / 5) * 100;
    const color = percent <= 20 ? '#ef4444' : percent <= 40 ? '#f97316' : percent <= 60 ? '#eab308' : percent <= 80 ? '#22c55e' : '#15803d';
    const label = percent <= 20 ? 'Very Weak' : percent <= 40 ? 'Weak' : percent <= 60 ? 'Fair' : percent <= 80 ? 'Strong' : 'Very Strong';
    return { checks, percent, color, label };
  }, [form.password]);

  const validateAddUser = () => {
    const e = {};
    if (!form.full_name.trim()) e.full_name = 'Full name is required';
    if (!form.email.trim()) e.email = 'Email is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) e.email = 'Invalid email format';
    if (form.phone_number && !/^\+?[\d\s\-()]{7,15}$/.test(form.phone_number)) e.phone_number = 'Invalid phone number';
    if (!form.role) e.role = 'Role is required';
    if (form.role && form.role !== 'Super Admin' && form.role !== 'HQ QA Manager' && !form.unit_name) e.unit_name = 'Project/Unit is required for this role';
    if (!form.password) e.password = 'Password is required';
    else if (form.password.length < 8) e.password = 'Password must be at least 8 characters';
    if (form.password !== form.confirm_password) e.confirm_password = 'Passwords do not match';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const validateEditUser = () => {
    const e = {};
    if (!form.full_name.trim()) e.full_name = 'Full name is required';
    if (form.phone_number && !/^\+?[\d\s\-()]{7,15}$/.test(form.phone_number)) e.phone_number = 'Invalid phone number';
    if (!form.role) e.role = 'Role is required';
    if (form.role && form.role !== 'Super Admin' && form.role !== 'HQ QA Manager' && !form.unit_name) e.unit_name = 'Project/Unit is required for this role';
    if (form.password && form.password.length < 8) e.password = 'Password must be at least 8 characters';
    if (form.password !== form.confirm_password) e.confirm_password = 'Passwords do not match';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const validateDelegation = async () => {
    const e = {};
    if (!delegateUserId) {
      e.delegate = 'Please select a delegate user';
    } else {
      const delegateUser = users.find(u => u.id === Number(delegateUserId));
      if (delegateUser) {
        if (delegateUser.is_active === false) e.delegate = 'Delegate user must be active';
        if (selectedUser && Number(delegateUserId) === selectedUser.id) e.delegate = 'Cannot delegate to self';
      }
    }
    if (!startDate) e.startDate = 'Start date is required';
    if (!endDate) e.endDate = 'End date is required';
    if (startDate && endDate) {
      if (new Date(endDate) <= new Date(startDate)) e.endDate = 'End date must be after start date';
      const diffDays = Math.ceil((new Date(endDate) - new Date(startDate)) / (1000 * 60 * 60 * 24));
      if (diffDays > 180) e.endDate = 'Delegation period cannot exceed 180 days';
    }
    setDelegationErrors(e);
    if (Object.keys(e).length > 0) return false;

    // Client-side overlap check
    if (delegateUserId && startDate && endDate) {
      try {
        const res = await API.get(`/superadmin/delegations/?user_id=${delegateUserId}`, {
          headers: { Authorization: `Token ${localStorage.getItem('token')}` }
        });
        const all = res.data || [];
        const newStart = startDate.toLocaleDateString('en-CA');
        const newEnd = endDate.toLocaleDateString('en-CA');
        const overlap = all.some(d =>
          d.status === 'active' && d.start_date <= newEnd && d.end_date >= newStart
        );
        if (overlap) {
          setDelegationErrors({ delegate: 'Delegate already has an active delegation during this period.' });
          return false;
        }
      } catch (_) {}
    }

    return true;
  };

  const handleAddUser = async () => {
    if (!validateAddUser()) return;
    if (delegationEnabled && !await validateDelegation()) return;
    setSubmitting(true);
    try {
      const res = await API.post('/superadmin/users/', {
        full_name: form.full_name,
        email: form.email,
        phone_number: form.phone_number,
        role: form.role,
        unit_name: form.unit_name || '',
        password: form.password,
        is_active: form.status === 'active',
      }, { headers: { Authorization: `Token ${localStorage.getItem('token')}` } });

      const newUser = res.data;

      if (delegationEnabled && newUser.id) {
        try {
          await API.post('/superadmin/delegations/', {
            delegator: newUser.id,
            delegate: Number(delegateUserId),
            start_date: startDate.toLocaleDateString('en-CA'),
            end_date: endDate.toLocaleDateString('en-CA'),
            auto_remove: autoExpire,
          }, { headers: { Authorization: `Token ${localStorage.getItem('token')}` } });
        } catch (delErr) {
          // Compensating action: delete the user since delegation failed
          try {
            await API.delete(`/superadmin/users/${newUser.id}/`, {
              headers: { Authorization: `Token ${localStorage.getItem('token')}` }
            });
          } catch (_) {}
          const errMsg = delErr.response?.data?.message || delErr.response?.data?.detail || JSON.stringify(delErr.response?.data) || 'Delegation setup failed';
          throw new Error(errMsg);
        }
      }

      toast.success(delegationEnabled ? 'User and delegation created successfully.' : 'User created successfully.', toastConfig);
      await fetchUsers();
      invalidateUserCache();
      if (delegationEnabled) window.dispatchEvent(new CustomEvent('delegation-change', { detail: { action: 'create' } }));
      closeDrawer();
    } catch (err) {
      const msg = err.message || err.response?.data?.message || err.response?.data?.detail || 'Failed to create user';
      toast.error(msg, toastConfig);
    } finally {
      setSubmitting(false);
    }
  };

  const handleEditUser = async () => {
    if (!validateEditUser()) return;
    if (delegationEnabled && !await validateDelegation()) return;
    setSubmitting(true);
    try {
      // Create delegation FIRST — if it fails, abort without touching the user
      if (delegationEnabled) {
        await API.post('/superadmin/delegations/', {
          delegator: form._id,
          delegate: Number(delegateUserId),
          start_date: startDate.toLocaleDateString('en-CA'),
          end_date: endDate.toLocaleDateString('en-CA'),
          auto_remove: autoExpire,
        }, { headers: { Authorization: `Token ${localStorage.getItem('token')}` } });
      }

      // Only now update the user (delegation succeeded)
      const payload = {
        full_name: form.full_name,
        phone_number: form.phone_number,
        role: form.role,
        unit_name: form.unit_name || '',
        is_active: form.status === 'active',
      };
      if (form.password) payload.password = form.password;
      await API.patch(`\/superadmin/users/${form._id}/`, payload, {
        headers: { Authorization: `Token ${localStorage.getItem('token')}` }
      });

      const changed = [];
      if (selectedUser) {
        if (form.full_name !== (selectedUser.full_name || '')) changed.push('name');
        if (form.phone_number !== (selectedUser.phone_number || '')) changed.push('phone');
        if (form.role !== (selectedUser.role || '')) changed.push('role');
        if ((form.unit_name || '') !== (selectedUser.unit_name || '')) changed.push('unit');
        if ((form.status === 'active') !== (selectedUser.is_active !== false)) changed.push('status');
        if (form.password) changed.push('password');
      }
      const parts = [];
      if (changed.length) parts.push(`${changed.join(', ')} updated`);
      if (delegationEnabled) parts.push('delegation created');
      const msg = parts.length ? parts.join(' & ') : 'User updated';
      toast.success(msg.charAt(0).toUpperCase() + msg.slice(1), toastConfig);
      await fetchUsers();
      invalidateUserCache();
      window.dispatchEvent(new CustomEvent('delegation-change', { detail: { action: 'edit' } }));
      closeDrawer();
    } catch (err) {
      const data = err.response?.data;
      const msg = data?.message || data?.detail || (typeof data === 'object' ? Object.values(data).flat().join('. ') : null) || 'Failed to update user';
      toast.error(msg, toastConfig);
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async () => {
    if (!selectedUser) return;
    setSubmitting(true);
    try {
      const newStatus = !(selectedUser.is_active !== false);
      await API.patch(`\/superadmin/users/${selectedUser.id}/`, { is_active: newStatus }, {
        headers: { Authorization: `Token ${localStorage.getItem('token')}` }
      });
      toast.success(`User ${newStatus ? 'enabled' : 'disabled'} successfully`, toastConfig);
      invalidateUserCache();
      await fetchUsers();
      setModal(null);
    } catch (err) {
      const msg = err.response?.data?.message || err.response?.data?.detail || 'Failed to update status';
      toast.error(msg, toastConfig);
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async () => {
    if (!form.password) { setErrors({ password: 'New password is required' }); return; }
    if (form.password.length < 8) { setErrors({ password: 'Password must be at least 8 characters' }); return; }
    if (!/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*(),.?":{}|<>~`_\-+=\[\]\\;\'\/])/.test(form.password)) {
      setErrors({ password: 'Must include uppercase, lowercase, number, and special character' }); return;
    }
    if (form.password !== form.confirm_password) { setErrors({ confirm_password: 'Passwords do not match' }); return; }
    setSubmitting(true);
    try {
      await API.post(`/superadmin/users/${selectedUser.id}/reset-password/`, { new_password: form.password }, {
        headers: { Authorization: `Token ${localStorage.getItem('token')}` }
      });
      toast.success('Password reset successfully', toastConfig);
      setModal(null);
    } catch (err) {
      const msg = err.response?.data?.new_password?.[0] || err.response?.data?.message || 'Failed to reset password';
      toast.error(msg, toastConfig);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteUser = async () => {
    if (deleteConfirm !== 'DELETE') return;
    setSubmitting(true);
    try {
      await API.delete(`\/superadmin/users/${selectedUser.id}/`, {
        headers: { Authorization: `Token ${localStorage.getItem('token')}` }
      });
      toast.success('User deleted permanently', toastConfig);
      await fetchUsers();
      invalidateUserCache();
      setModal(null);
      window.dispatchEvent(new CustomEvent('delegation-change', { detail: { action: 'delete-user', userId: selectedUser.id } }));
    } catch (err) {
      toast.error('Failed to delete user', toastConfig);
    } finally {
      setSubmitting(false);
    }
  };

  const getInitials = (name) => {
    if (!name) return '?';
    return name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
  };

  const getAvatarColor = (name) => {
    const colors = ['#e3f2fd', '#f3e8ff', '#fff7ed', '#ecfdf5', '#fce7f3', '#e0f2fe', '#fef3c7', '#ede9fe'];
    let hash = 0;
    for (let i = 0; i < (name || '').length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
    return colors[Math.abs(hash) % colors.length];
  };

  const getAvatarTextColor = (role) => {
    const map = { 'HQ QA Manager': '#7e22ce', 'Internal QA Manager': '#0369a1', 'Auditor': '#c2410c', 'Auditee': '#15803d' };
    return map[role] || '#1565c0';
  };

  const isFiltered = search || roleFilter || statusFilter;

  const loggedInName = ctxUserName || localStorage.getItem('userName') || 'Admin';

  return (
    <Page>
      <Header>
        <HeaderLeft>
          <BreadcrumbRow>
            <span onClick={() => navigate('/dashboard')}>
              <ChevronLeft size={14} />
            </span>
          </BreadcrumbRow>
          <HeaderTitle>User Management</HeaderTitle>
        </HeaderLeft>
        <HeaderRight>
          <ProfileBadge onClick={() => navigate('/profile')}>
            <AvatarCircle $bg="#42a5f5">{getInitials(loggedInName)}</AvatarCircle>
            <div>
              <ProfileName>{loggedInName}</ProfileName>
              <ProfileRole> </ProfileRole>
            </div>
          </ProfileBadge>
        </HeaderRight>
      </Header>

      <Content>
        <StatsRow>
          <StatCard
            $active={activeCard === 'total'}
            onClick={() => {
              setActiveCard(activeCard === 'total' ? null : 'total');
              setRoleFilter(''); setStatusFilter(''); setPage(1);
            }}
          >
            <StatIconWrap $bg='#e3f2fd'><Users size={18} color="#1565c0" /></StatIconWrap>
            <StatInfo>
              <StatValue>{users.length}</StatValue>
              <StatLabel>Total Users</StatLabel>
            </StatInfo>
          </StatCard>
          <StatCard
            $active={activeCard === 'active'}
            onClick={() => {
              setActiveCard(activeCard === 'active' ? null : 'active');
              setStatusFilter(activeCard === 'active' ? '' : 'active');
              setRoleFilter(''); setPage(1);
            }}
          >
            <StatIconWrap $bg='#e8f5e9'><CheckCircle size={18} color="#2e7d32" /></StatIconWrap>
            <StatInfo>
              <StatValue>{users.filter(u => u.is_active !== false).length}</StatValue>
              <StatLabel>Active Users</StatLabel>
            </StatInfo>
          </StatCard>
          <StatCard
            $active={activeCard === 'disabled'}
            onClick={() => {
              setActiveCard(activeCard === 'disabled' ? null : 'disabled');
              setStatusFilter(activeCard === 'disabled' ? '' : 'disabled');
              setRoleFilter(''); setPage(1);
            }}
          >
            <StatIconWrap $bg='#ffebee'><XCircle size={18} color="#c62828" /></StatIconWrap>
            <StatInfo>
              <StatValue>{users.filter(u => u.is_active === false).length}</StatValue>
              <StatLabel>Disabled Users</StatLabel>
            </StatInfo>
          </StatCard>
          {USER_ROLE_OPTIONS.map(r => (
            <StatCard
              key={r}
              $active={activeCard === r}
              onClick={() => {
                setActiveCard(activeCard === r ? null : r);
                setRoleFilter(activeCard === r ? '' : r);
                setStatusFilter(''); setPage(1);
              }}
            >
              <StatIconWrap $bg={roleColors[r]?.bg || '#f1f5f9'}>
                <Shield size={16} color={roleColors[r]?.color || '#64748b'} />
              </StatIconWrap>
              <StatInfo>
                <StatValue>{users.filter(u => u.role === r).length}</StatValue>
                <StatLabel>{r === 'HQ QA Manager' ? 'HQ QA Mgr' : r === 'Internal QA Manager' ? 'Int QA Mgr' : r}</StatLabel>
              </StatInfo>
            </StatCard>
          ))}
        </StatsRow>

        <Toolbar>
          <SearchWrapper>
            <SearchIconWrap><Search size={15} /></SearchIconWrap>
            <SearchInput
              placeholder="Search by name, email, or phone..."
              value={search}
              onChange={e => { setSearch(e.target.value); setPage(1); }}
            />
          </SearchWrapper>
          <StyledFilterSelect value={roleFilter} onChange={e => { setRoleFilter(e.target.value); setPage(1); }}>
            <option value="">All Roles</option>
            {USER_ROLE_OPTIONS.map(r => <option key={r} value={r}>{r}</option>)}
          </StyledFilterSelect>
          <StyledFilterSelect value={statusFilter} onChange={e => { setStatusFilter(e.target.value); setPage(1); }}>
            <option value="">All Status</option>
            <option value="active">Active</option>
            <option value="disabled">Disabled</option>
          </StyledFilterSelect>
          {isFiltered && (
            <ResetBtn onClick={resetFilters}>
              <RotateCcw size={14} /> Reset
            </ResetBtn>
          )}
          <AddUserBtn onClick={() => openDrawer('add')}>
            <UserPlus size={17} /> Add User
          </AddUserBtn>
        </Toolbar>

        <TableCard>
          <TableScroll>
            <StyledTable>
              <thead>
                <tr>
                  <Th style={{ width: 220 }}>User</Th>
                  <Th style={{ width: 160 }}>Phone</Th>
                  <Th style={{ width: 120 }}>Role</Th>
                  <Th style={{ width: 100 }}>Status</Th>
                  <Th style={{ width: 160, textAlign: 'right' }}>Actions</Th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <SkeletonRow key={i}>
                      {Array.from({ length: 5 }).map((__, j) => (
                        <td key={j} style={{ padding: '14px 16px' }}>
                          <SkeletonBox $h={j === 0 ? 34 : 16} $w={j === 0 ? '34px' : j === 1 ? '120px' : j === 4 ? '100px' : '80px'} />
                        </td>
                      ))}
                    </SkeletonRow>
                  ))
                ) : paginatedUsers.length === 0 ? (
                  <tr>
                    <td colSpan={5}>
                      <EmptyStateWrap>
                        <EmptyIcon>
                          <Users size={28} color="#94a3b8" />
                        </EmptyIcon>
                        {isFiltered ? (
                          <>
                            <EmptyTitle>No matching users</EmptyTitle>
                            <EmptyDesc>Try adjusting your search or filters.</EmptyDesc>
                            <ResetBtn onClick={resetFilters} style={{ margin: '0 auto' }}>
                              <RotateCcw size={14} /> Clear Filters
                            </ResetBtn>
                          </>
                        ) : (
                          <>
                            <EmptyTitle>No users yet</EmptyTitle>
                            <EmptyDesc>Get started by adding your first user.</EmptyDesc>
                            <AddUserBtn onClick={() => openDrawer('add')} style={{ margin: '0 auto' }}>
                              <UserPlus size={17} /> Create User
                            </AddUserBtn>
                          </>
                        )}
                      </EmptyStateWrap>
                    </td>
                  </tr>
                ) : (
                  paginatedUsers.map(u => (
                    <Tr key={u.id}>
                      <Td>
                        <UserCell>
                          <UserAvatar $bg={getAvatarColor(u.full_name)} $color={getAvatarTextColor(u.role)}>
                            {getInitials(u.full_name)}
                          </UserAvatar>
                          <div>
                            <UserName>{u.full_name || '—'}</UserName>
                            <UserEmail>{u.email}</UserEmail>
                          </div>
                        </UserCell>
                      </Td>
                      <Td style={{ color: '#64748b', fontSize: '0.82rem' }}>{u.phone_number || '—'}</Td>
                      <Td><RoleBadge $role={u.role}>{u.role}</RoleBadge></Td>
                      <Td>
                        <StatusBadge $active={u.is_active !== false}>
                          {u.is_active !== false ? <CheckCircle size={11} /> : <XCircle size={11} />}
                          {u.is_active !== false ? 'Active' : 'Disabled'}
                        </StatusBadge>
                      </Td>
                      <Td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <ActionBtn data-tooltip="View User" onClick={() => openModal('view', u)}>
                          <Eye size={15} />
                        </ActionBtn>
                        <ActionBtn data-tooltip="Edit User" onClick={() => openDrawer('edit', u)}>
                          <Edit2 size={15} />
                        </ActionBtn>
                        <ActionBtn data-tooltip="Reset Password" onClick={() => openModal('reset-password', u)}>
                          <Key size={15} />
                        </ActionBtn>
                        <ActionBtn data-tooltip="Manage Delegations" onClick={() => openModal('view', u)}>
                          <Repeat2 size={15} />
                        </ActionBtn>
                        <ActionBtn
                          data-tooltip={u.is_active !== false ? 'Disable User' : 'Enable User'}
                          onClick={() => openModal('toggle-status', u)}
                        >
                          {u.is_active !== false ? <ToggleRight size={15} /> : <ToggleLeft size={15} />}
                        </ActionBtn>
                        <ActionBtn $danger data-tooltip="Delete User" onClick={() => openModal('delete', u)}>
                          <Trash2 size={15} />
                        </ActionBtn>
                      </Td>
                    </Tr>
                  ))
                )}
              </tbody>
            </StyledTable>
          </TableScroll>
          {!loading && filteredUsers.length > 0 && (
            <PaginationRow>
              <PaginationInfo>
                Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, filteredUsers.length)} of {filteredUsers.length} users
              </PaginationInfo>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <PageSizeSelect value={pageSize} onChange={e => { setPageSize(Number(e.target.value)); setPage(1); }}>
                  {PAGE_SIZE_OPTIONS.map(s => <option key={s} value={s}>{s} / page</option>)}
                </PageSizeSelect>
                <PaginationControls>
                  <PageBtn disabled={page === 1} onClick={() => setPage(p => Math.max(1, p - 1))}>
                    <ChevronLeftIcon size={14} />
                  </PageBtn>
                  {getPageNumbers().map(p => (
                    <PageBtn key={p} $active={p === page} onClick={() => setPage(p)}>{p}</PageBtn>
                  ))}
                  <PageBtn disabled={page === totalPages} onClick={() => setPage(p => Math.min(totalPages, p + 1))}>
                    <ChevronRight size={14} />
                  </PageBtn>
                </PaginationControls>
              </div>
            </PaginationRow>
          )}
        </TableCard>
      </Content>

      {/* ── View User Modal ── */}
      {modal === 'view' && selectedUser && (
        <Overlay onClick={() => setModal(null)}>
          <ModalCard onClick={e => e.stopPropagation()} $maxW="460px">
            <ModalTop>
              <ModalTitle><Eye size={18} /> User Details</ModalTitle>
              <CloseBtn onClick={() => setModal(null)}><X size={18} /></CloseBtn>
            </ModalTop>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 20, paddingBottom: 16, borderBottom: '1px solid #e2e8f0' }}>
              <UserAvatar $bg={getAvatarColor(selectedUser.full_name)} $color={getAvatarTextColor(selectedUser.role)} style={{ width: 48, height: 48, fontSize: '1rem' }}>
                {getInitials(selectedUser.full_name)}
              </UserAvatar>
              <div>
                <div style={{ fontWeight: 700, fontSize: '1rem', color: '#1e293b' }}>{selectedUser.full_name || '—'}</div>
                <RoleBadge $role={selectedUser.role}>{selectedUser.role}</RoleBadge>
              </div>
            </div>
            <ViewFieldRow>
              <ViewLabel><Mail size={12} /> Email</ViewLabel>
              <ViewValue>{selectedUser.email}</ViewValue>
            </ViewFieldRow>
            <ViewFieldRow>
              <ViewLabel><Phone size={12} /> Phone</ViewLabel>
              <ViewValue>{selectedUser.phone_number || '—'}</ViewValue>
            </ViewFieldRow>
            <ViewFieldRow>
              <ViewLabel><Shield size={12} /> Role</ViewLabel>
              <ViewValue><RoleBadge $role={selectedUser.role}>{selectedUser.role}</RoleBadge></ViewValue>
            </ViewFieldRow>
            {selectedUser.unit_name && (
              <ViewFieldRow>
                <ViewLabel><Building2 size={12} /> Project / Unit</ViewLabel>
                <ViewValue>{selectedUser.unit_name}</ViewValue>
              </ViewFieldRow>
            )}
            <ViewFieldRow>
              <ViewLabel><CheckCircle size={12} /> Status</ViewLabel>
              <ViewValue>
                <StatusBadge $active={selectedUser.is_active !== false}>
                  {selectedUser.is_active !== false ? 'Active' : 'Disabled'}
                </StatusBadge>
              </ViewValue>
            </ViewFieldRow>
            <ViewFieldRow>
              <ViewLabel><Calendar size={12} /> Created</ViewLabel>
              <ViewValue>{selectedUser.date_joined ? new Date(selectedUser.date_joined).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }) : '—'}</ViewValue>
            </ViewFieldRow>
            <ViewFieldRow>
              <ViewLabel><Clock size={12} /> Last Login</ViewLabel>
              <ViewValue>{selectedUser.last_login ? new Date(selectedUser.last_login).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Never'}</ViewValue>
            </ViewFieldRow>
            
            <div style={{ marginTop: 20, paddingTop: 16, borderTop: '1px solid #e2e8f0' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                <Repeat2 size={16} color="#1565c0" />
                <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#0d47a1' }}>Delegation Information</span>
              </div>
              {(() => {
                const fmt = (d) => new Date(d + 'T00:00:00').toLocaleDateString('en-GB');
                const today = new Date().toISOString().split('T')[0];
                const active = userDelegations.filter(d => d.status === 'active' && d.start_date <= today && d.end_date >= today);
                const upcoming = userDelegations.filter(d => d.status === 'active' && d.start_date > today);
                const expired = userDelegations.filter(d => d.status === 'expired' || d.end_date < today);
                return (
                  <>
                    <ViewFieldRow>
                      <ViewLabel>Active Delegations</ViewLabel>
                      {active.length === 0 ? (
                        <ViewValue style={{ color: '#94a3b8', fontStyle: 'italic' }}>None</ViewValue>
                      ) : (
                        active.map(d => (
                          <ViewValue key={d.id} style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                            <span>
                              {d.delegator === selectedUser.id
                                ? `→ ${d.delegate_name} (${d.delegate_role || '?'})`
                                : `${d.delegator_name} (${d.delegator_role || '?'}) → me`}
                              {' '}({fmt(d.start_date)} to {fmt(d.end_date)})
                            </span>
                            <ActionBtn data-tooltip="Revoke" onClick={() => { setRevokeDelegationId(d.id); setModal('revoke-delegation'); }} style={{ color: '#dc2626' }}>
                              <XCircle size={14} />
                            </ActionBtn>
                          </ViewValue>
                        ))
                      )}
                    </ViewFieldRow>
                    <ViewFieldRow>
                      <ViewLabel>Upcoming Delegations</ViewLabel>
                      {upcoming.length === 0 ? (
                        <ViewValue style={{ color: '#94a3b8', fontStyle: 'italic' }}>None</ViewValue>
                      ) : (
                        upcoming.map(d => (
                          <ViewValue key={d.id} style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                            <span>
                              {d.delegator === selectedUser.id
                                ? `→ ${d.delegate_name} (${d.delegate_role || '?'})`
                                : `${d.delegator_name} (${d.delegator_role || '?'}) → me`}
                              {' '}({fmt(d.start_date)} to {fmt(d.end_date)})
                            </span>
                            <ActionBtn data-tooltip="Revoke" onClick={() => { setRevokeDelegationId(d.id); setModal('revoke-delegation'); }} style={{ color: '#dc2626' }}>
                              <XCircle size={14} />
                            </ActionBtn>
                          </ViewValue>
                        ))
                      )}
                    </ViewFieldRow>
                    <ViewFieldRow>
                      <ViewLabel>Expired Delegations</ViewLabel>
                      {expired.length === 0 ? (
                        <ViewValue style={{ color: '#94a3b8', fontStyle: 'italic' }}>None</ViewValue>
                      ) : (
                        expired.map(d => (
                          <ViewValue key={d.id} style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                            <span>
                              {d.delegator === selectedUser.id
                                ? `→ ${d.delegate_name} (${d.delegate_role || '?'})`
                                : `${d.delegator_name} (${d.delegator_role || '?'}) → me`}
                              {' '}({fmt(d.start_date)} to {fmt(d.end_date)})
                            </span>
                          </ViewValue>
                        ))
                      )}
                    </ViewFieldRow>
                  </>
                );
              })()}
            </div>
          </ModalCard>
        </Overlay>
      )}

      {/* ── Add User Drawer ── */}
      {drawer === 'add' && (
        <>
          <DrawerOverlay onClick={closeDrawer} />
          <Drawer $closing={drawerClosing}>
            <DrawerHeader>
              <DrawerTitle><UserPlus size={18} /> Add User</DrawerTitle>
              <CloseBtn onClick={closeDrawer}><X size={18} /></CloseBtn>
            </DrawerHeader>
            <DrawerBody>
              <Form>
                <FieldGroup>
                  <Label>Full Name <RequiredMark>*</RequiredMark></Label>
                  <Input
                    placeholder="Enter full name"
                    value={form.full_name}
                    onChange={e => handleInputChange('full_name', e.target.value)}
                    $error={!!errors.full_name}
                  />
                  {errors.full_name && <FieldError>{errors.full_name}</FieldError>}
                </FieldGroup>
                <FieldGroup>
                  <Label>Email Address <RequiredMark>*</RequiredMark></Label>
                  <Input
                    type="email"
                    placeholder="user@company.com"
                    value={form.email}
                    onChange={e => handleInputChange('email', e.target.value)}
                    $error={!!errors.email}
                  />
                  {errors.email && <FieldError>{errors.email}</FieldError>}
                </FieldGroup>
                <FieldGroup>
                  <Label>Phone Number</Label>
                  <Input
                    placeholder="+1 234 567 8900"
                    value={form.phone_number}
                    onChange={e => handleInputChange('phone_number', e.target.value)}
                    $error={!!errors.phone_number}
                  />
                  {errors.phone_number && <FieldError>{errors.phone_number}</FieldError>}
                </FieldGroup>
                <FieldGroup>
                  <Label>Role <RequiredMark>*</RequiredMark></Label>
                  <FormSelect value={form.role} onChange={e => handleInputChange('role', e.target.value)} $error={!!errors.role}>
                    <option value="">Select role</option>
                    {USER_ROLE_OPTIONS.map(r => <option key={r} value={r}>{r}</option>)}
                  </FormSelect>
                  {errors.role && <FieldError>{errors.role}</FieldError>}
                </FieldGroup>
                {form.role && form.role !== 'Super Admin' && form.role !== 'HQ QA Manager' && (
                  <FieldGroup>
                    <Label>Project / Unit <RequiredMark>*</RequiredMark></Label>
                    <FormSelect value={form.unit_name} onChange={e => handleInputChange('unit_name', e.target.value)} $error={!!errors.unit_name}>
                      <option value="">Select project/unit</option>
                      {availableUnits.map(u => <option key={u.id || u.name} value={u.name}>{u.name} ({u.unit_type === 'project' ? 'Project' : 'HQ Function'})</option>)}
                    </FormSelect>
                    {errors.unit_name && <FieldError>{errors.unit_name}</FieldError>}
                  </FieldGroup>
                )}
                <FieldGroup>
                  <Label>Status</Label>
                  <FormSelect value={form.status} onChange={e => handleInputChange('status', e.target.value)}>
                    <option value="active">Active</option>
                    <option value="disabled">Disabled</option>
                  </FormSelect>
                </FieldGroup>
                <FieldGroup>
                  <Label>Password <RequiredMark>*</RequiredMark></Label>
                  <PasswordInputWrap>
                    <Input
                      type={showPassword ? 'text' : 'password'}
                      placeholder="Enter password"
                      value={form.password}
                      onChange={e => handleInputChange('password', e.target.value)}
                      $error={!!errors.password}
                      style={{ paddingRight: 40 }}
                    />
                    <PasswordToggleBtn type="button" onClick={() => setShowPassword(!showPassword)}>
                      {showPassword ? <EyeOff size={16} /> : <EyeIcon size={16} />}
                    </PasswordToggleBtn>
                  </PasswordInputWrap>
                  {errors.password && <FieldError>{errors.password}</FieldError>}
                  {form.password && (
                    <PasswordStrengthCard>
                      <StrengthTitle><Lock size={13} /> Password Strength: {passwordStrength.label}</StrengthTitle>
                      <StrengthBar>
                        <StrengthFill $percent={passwordStrength.percent} $color={passwordStrength.color} />
                      </StrengthBar>
                      <StrengthList>
                        <StrengthItem $valid={passwordStrength.checks.min8}>{passwordStrength.checks.min8 ? <CheckCircle size={11} /> : <XCircle size={11} />} Min 8 characters</StrengthItem>
                        <StrengthItem $valid={passwordStrength.checks.upper}>{passwordStrength.checks.upper ? <CheckCircle size={11} /> : <XCircle size={11} />} Uppercase letter</StrengthItem>
                        <StrengthItem $valid={passwordStrength.checks.lower}>{passwordStrength.checks.lower ? <CheckCircle size={11} /> : <XCircle size={11} />} Lowercase letter</StrengthItem>
                        <StrengthItem $valid={passwordStrength.checks.number}>{passwordStrength.checks.number ? <CheckCircle size={11} /> : <XCircle size={11} />} Number</StrengthItem>
                        <StrengthItem $valid={passwordStrength.checks.special}>{passwordStrength.checks.special ? <CheckCircle size={11} /> : <XCircle size={11} />} Special character</StrengthItem>
                      </StrengthList>
                    </PasswordStrengthCard>
                  )}
                </FieldGroup>
                <FieldGroup>
                  <Label>Confirm Password <RequiredMark>*</RequiredMark></Label>
                  <Input
                    type="password"
                    placeholder="Re-enter password"
                    value={form.confirm_password}
                    onChange={e => handleInputChange('confirm_password', e.target.value)}
                    $error={!!errors.confirm_password}
                  />
                  {errors.confirm_password && <FieldError>{errors.confirm_password}</FieldError>}
                </FieldGroup>

                {/* ── Delegation Settings ── */}
                <DelegationCard>
                  <DelegationHeader>
                    <Repeat2 size={16} color="#1565c0" />
                    <DelegationTitle>Delegation Settings (Optional)</DelegationTitle>
                  </DelegationHeader>
                  <DelegationSubtitle>
                    Configure temporary delegation for this user. Leave disabled if not required.
                  </DelegationSubtitle>
                  <ToggleRow>
                    <ToggleLabel>Enable Delegation</ToggleLabel>
                    <ToggleSwitch
                      $active={delegationEnabled}
                      onClick={() => {
                        setDelegationEnabled(!delegationEnabled);
                        if (delegationEnabled) {
                          setDelegateUserId('');
                          setStartDate(null);
                          setEndDate(null);
                          setAutoExpire(true);
                          setDelegationErrors({});
                        }
                      }}
                    />
                  </ToggleRow>

                  {delegationEnabled && (
                    <>
                      <FieldGroup style={{ marginTop: 16 }}>
                        <Label>Delegate Responsibilities To <RequiredMark>*</RequiredMark></Label>
                        <SearchableUserSelect
                          users={users.filter(u => u.is_active !== false && (!selectedUser || u.id !== selectedUser.id))}
                          value={delegateUserId}
                          onChange={v => { setDelegateUserId(v); if (delegationErrors.delegate) setDelegationErrors(prev => ({ ...prev, delegate: null })); }}
                          placeholder="Search delegate by name, role, or email..."
                          error={delegationErrors.delegate}
                        />
                      </FieldGroup>

                      <FieldGroup>
                        <Label>Start Date <RequiredMark>*</RequiredMark></Label>
                        <DatePickerWrapper>
                          <DatePicker
                            selected={startDate}
                            onChange={date => {
                              setStartDate(date);
                              if (delegationErrors.startDate) setDelegationErrors(prev => ({ ...prev, startDate: null }));
                            }}
                            selectsStart
                            startDate={startDate}
                            endDate={endDate}
                            minDate={new Date()}
                            placeholderText="Select start date"
                            dateFormat="dd-MMM-yyyy"
                          />
                        </DatePickerWrapper>
                        {delegationErrors.startDate && <FieldError>{delegationErrors.startDate}</FieldError>}
                      </FieldGroup>

                      <FieldGroup>
                        <Label>End Date <RequiredMark>*</RequiredMark></Label>
                        <DatePickerWrapper>
                          <DatePicker
                            selected={endDate}
                            onChange={date => {
                              setEndDate(date);
                              if (delegationErrors.endDate) setDelegationErrors(prev => ({ ...prev, endDate: null }));
                            }}
                            selectsEnd
                            startDate={startDate}
                            endDate={endDate}
                            minDate={startDate || new Date()}
                            placeholderText="Select end date"
                            dateFormat="dd-MMM-yyyy"
                          />
                        </DatePickerWrapper>
                        {delegationErrors.endDate && <FieldError>{delegationErrors.endDate}</FieldError>}
                      </FieldGroup>

                      <ToggleRow style={{ marginTop: 8 }}>
                        <ToggleLabel>Automatically remove delegation after End Date</ToggleLabel>
                        <ToggleSwitch
                          $active={autoExpire}
                          onClick={() => setAutoExpire(!autoExpire)}
                        />
                      </ToggleRow>

                      {delegateUserId && startDate && endDate && (
                        <DelegatePreviewCard>
                          <PreviewTitle>
                            <Repeat2 size={13} color="#1565c0" /> Delegation Preview
                          </PreviewTitle>
                          <PreviewRow>
                            <PreviewLabel>Delegator:</PreviewLabel>
                            <PreviewValue>{ctxUserName || localStorage.getItem('userName') || 'Admin'}</PreviewValue>
                          </PreviewRow>
                          <PreviewRow>
                            <PreviewLabel>Delegate:</PreviewLabel>
                            <PreviewValue>
                              {users.find(u => u.id === Number(delegateUserId))?.full_name || '—'}
                            </PreviewValue>
                          </PreviewRow>
                          <PreviewRow>
                            <PreviewLabel>Duration:</PreviewLabel>
                            <PreviewValue>
                              {startDate.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
                              {' → '}
                              {endDate.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
                            </PreviewValue>
                          </PreviewRow>
                          <PreviewRow>
                            <PreviewLabel>Status:</PreviewLabel>
                            <PreviewValue>
                              {new Date() < startDate ? 'Scheduled' : new Date() > endDate ? 'Expired' : 'Active'}
                            </PreviewValue>
                          </PreviewRow>
                        </DelegatePreviewCard>
                      )}
                    </>
                  )}
                </DelegationCard>
              </Form>
            </DrawerBody>
            <DrawerFooter>
              <CancelBtn onClick={closeDrawer}>Cancel</CancelBtn>
              <PrimaryBtn onClick={handleAddUser} disabled={submitting}>
                {submitting ? 'Creating...' : 'Save & Continue'}
              </PrimaryBtn>
            </DrawerFooter>
          </Drawer>
        </>
      )}

      {/* ── Edit User Drawer ── */}
      {drawer === 'edit' && selectedUser && (
        <>
          <DrawerOverlay onClick={closeDrawer} />
          <Drawer $closing={drawerClosing}>
            <DrawerHeader>
              <DrawerTitle><Edit2 size={18} /> Edit User</DrawerTitle>
              <CloseBtn onClick={closeDrawer}><X size={18} /></CloseBtn>
            </DrawerHeader>
            <DrawerBody>
              <Form>
                <FieldGroup>
                  <Label>Full Name <RequiredMark>*</RequiredMark></Label>
                  <Input
                    placeholder="Enter full name"
                    value={form.full_name}
                    onChange={e => handleInputChange('full_name', e.target.value)}
                    $error={!!errors.full_name}
                  />
                  {errors.full_name && <FieldError>{errors.full_name}</FieldError>}
                </FieldGroup>
                <FieldGroup>
                  <Label>Email Address</Label>
                  <Input
                    type="email"
                    value={form.email}
                    $readOnly
                    readOnly
                  />
                  <span style={{ fontSize: '0.7rem', color: '#94a3b8', marginTop: 1 }}>Email cannot be changed</span>
                </FieldGroup>
                <FieldGroup>
                  <Label>Phone Number</Label>
                  <Input
                    placeholder="+1 234 567 8900"
                    value={form.phone_number}
                    onChange={e => handleInputChange('phone_number', e.target.value)}
                    $error={!!errors.phone_number}
                  />
                  {errors.phone_number && <FieldError>{errors.phone_number}</FieldError>}
                </FieldGroup>
                <FieldGroup>
                  <Label>Role <RequiredMark>*</RequiredMark></Label>
                  <FormSelect value={form.role} onChange={e => handleInputChange('role', e.target.value)} $error={!!errors.role}>
                    <option value="">Select role</option>
                    {USER_ROLE_OPTIONS.map(r => <option key={r} value={r}>{r}</option>)}
                  </FormSelect>
                  {errors.role && <FieldError>{errors.role}</FieldError>}
                </FieldGroup>
                {form.role && form.role !== 'Super Admin' && form.role !== 'HQ QA Manager' && (
                  <FieldGroup>
                    <Label>Project / Unit <RequiredMark>*</RequiredMark></Label>
                    <FormSelect value={form.unit_name} onChange={e => handleInputChange('unit_name', e.target.value)} $error={!!errors.unit_name}>
                      <option value="">Select project/unit</option>
                      {availableUnits.map(u => <option key={u.id || u.name} value={u.name}>{u.name} ({u.unit_type === 'project' ? 'Project' : 'HQ Function'})</option>)}
                    </FormSelect>
                    {errors.unit_name && <FieldError>{errors.unit_name}</FieldError>}
                  </FieldGroup>
                )}
                <FieldGroup>
                  <Label>Status</Label>
                  <FormSelect value={form.status} onChange={e => handleInputChange('status', e.target.value)}>
                    <option value="active">Active</option>
                    <option value="disabled">Disabled</option>
                  </FormSelect>
                </FieldGroup>
                <FieldGroup>
                  <Label>New Password <span style={{ color: '#9eaabf', fontWeight: 400 }}>(optional)</span></Label>
                  <PasswordInputWrap>
                    <Input
                      type={showPassword ? 'text' : 'password'}
                      placeholder="Leave blank to keep current"
                      value={form.password}
                      onChange={e => handleInputChange('password', e.target.value)}
                      $error={!!errors.password}
                      style={{ paddingRight: 40 }}
                    />
                    <PasswordToggleBtn type="button" onClick={() => setShowPassword(!showPassword)}>
                      {showPassword ? <EyeOff size={16} /> : <EyeIcon size={16} />}
                    </PasswordToggleBtn>
                  </PasswordInputWrap>
                  {errors.password && <FieldError>{errors.password}</FieldError>}
                  {form.password && (
                    <PasswordStrengthCard>
                      <StrengthTitle><Lock size={13} /> Password Strength: {passwordStrength.label}</StrengthTitle>
                      <StrengthBar>
                        <StrengthFill $percent={passwordStrength.percent} $color={passwordStrength.color} />
                      </StrengthBar>
                      <StrengthList>
                        <StrengthItem $valid={passwordStrength.checks.min8}>{passwordStrength.checks.min8 ? <CheckCircle size={11} /> : <XCircle size={11} />} Min 8 characters</StrengthItem>
                        <StrengthItem $valid={passwordStrength.checks.upper}>{passwordStrength.checks.upper ? <CheckCircle size={11} /> : <XCircle size={11} />} Uppercase letter</StrengthItem>
                        <StrengthItem $valid={passwordStrength.checks.lower}>{passwordStrength.checks.lower ? <CheckCircle size={11} /> : <XCircle size={11} />} Lowercase letter</StrengthItem>
                        <StrengthItem $valid={passwordStrength.checks.number}>{passwordStrength.checks.number ? <CheckCircle size={11} /> : <XCircle size={11} />} Number</StrengthItem>
                        <StrengthItem $valid={passwordStrength.checks.special}>{passwordStrength.checks.special ? <CheckCircle size={11} /> : <XCircle size={11} />} Special character</StrengthItem>
                      </StrengthList>
                    </PasswordStrengthCard>
                  )}
                </FieldGroup>
                {form.password && (
                  <FieldGroup>
                    <Label>Confirm New Password</Label>
                    <Input
                      type="password"
                      placeholder="Re-enter new password"
                      value={form.confirm_password}
                      onChange={e => handleInputChange('confirm_password', e.target.value)}
                      $error={!!errors.confirm_password}
                    />
                    {errors.confirm_password && <FieldError>{errors.confirm_password}</FieldError>}
                  </FieldGroup>
                )}

                {/* ── Delegation Settings ── */}
                <DelegationCard>
                  <DelegationHeader>
                    <Repeat2 size={16} color="#1565c0" />
                    <DelegationTitle>Delegation Settings (Optional)</DelegationTitle>
                  </DelegationHeader>
                  <DelegationSubtitle>
                    Configure temporary delegation for this user. Leave disabled if not required.
                  </DelegationSubtitle>
                  <ToggleRow>
                    <ToggleLabel>Enable Delegation</ToggleLabel>
                    <ToggleSwitch
                      $active={delegationEnabled}
                      onClick={() => {
                        setDelegationEnabled(!delegationEnabled);
                        if (delegationEnabled) {
                          setDelegateUserId('');
                          setStartDate(null);
                          setEndDate(null);
                          setAutoExpire(true);
                          setDelegationErrors({});
                        }
                      }}
                    />
                  </ToggleRow>

                  {delegationEnabled && (
                    <>
                      <FieldGroup style={{ marginTop: 16 }}>
                        <Label>Delegate Responsibilities To <RequiredMark>*</RequiredMark></Label>
                        <SearchableUserSelect
                          users={users.filter(u => u.is_active !== false && (!selectedUser || u.id !== selectedUser.id))}
                          value={delegateUserId}
                          onChange={v => { setDelegateUserId(v); if (delegationErrors.delegate) setDelegationErrors(prev => ({ ...prev, delegate: null })); }}
                          placeholder="Search delegate by name, role, or email..."
                          error={delegationErrors.delegate}
                        />
                      </FieldGroup>

                      <FieldGroup>
                        <Label>Start Date <RequiredMark>*</RequiredMark></Label>
                        <DatePickerWrapper>
                          <DatePicker
                            selected={startDate}
                            onChange={date => {
                              setStartDate(date);
                              if (delegationErrors.startDate) setDelegationErrors(prev => ({ ...prev, startDate: null }));
                            }}
                            selectsStart
                            startDate={startDate}
                            endDate={endDate}
                            minDate={new Date()}
                            placeholderText="Select start date"
                            dateFormat="dd-MMM-yyyy"
                          />
                        </DatePickerWrapper>
                        {delegationErrors.startDate && <FieldError>{delegationErrors.startDate}</FieldError>}
                      </FieldGroup>

                      <FieldGroup>
                        <Label>End Date <RequiredMark>*</RequiredMark></Label>
                        <DatePickerWrapper>
                          <DatePicker
                            selected={endDate}
                            onChange={date => {
                              setEndDate(date);
                              if (delegationErrors.endDate) setDelegationErrors(prev => ({ ...prev, endDate: null }));
                            }}
                            selectsEnd
                            startDate={startDate}
                            endDate={endDate}
                            minDate={startDate || new Date()}
                            placeholderText="Select end date"
                            dateFormat="dd-MMM-yyyy"
                          />
                        </DatePickerWrapper>
                        {delegationErrors.endDate && <FieldError>{delegationErrors.endDate}</FieldError>}
                      </FieldGroup>

                      <ToggleRow style={{ marginTop: 8 }}>
                        <ToggleLabel>Automatically remove delegation after End Date</ToggleLabel>
                        <ToggleSwitch
                          $active={autoExpire}
                          onClick={() => setAutoExpire(!autoExpire)}
                        />
                      </ToggleRow>

                      {delegateUserId && startDate && endDate && (
                        <DelegatePreviewCard>
                          <PreviewTitle>
                            <Repeat2 size={13} color="#1565c0" /> Delegation Preview
                          </PreviewTitle>
                          <PreviewRow>
                            <PreviewLabel>Delegator:</PreviewLabel>
                            <PreviewValue>{ctxUserName || localStorage.getItem('userName') || 'Admin'}</PreviewValue>
                          </PreviewRow>
                          <PreviewRow>
                            <PreviewLabel>Delegate:</PreviewLabel>
                            <PreviewValue>
                              {users.find(u => u.id === Number(delegateUserId))?.full_name || '—'}
                            </PreviewValue>
                          </PreviewRow>
                          <PreviewRow>
                            <PreviewLabel>Duration:</PreviewLabel>
                            <PreviewValue>
                              {startDate.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
                              {' → '}
                              {endDate.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
                            </PreviewValue>
                          </PreviewRow>
                          <PreviewRow>
                            <PreviewLabel>Status:</PreviewLabel>
                            <PreviewValue>
                              {new Date() < startDate ? 'Scheduled' : new Date() > endDate ? 'Expired' : 'Active'}
                            </PreviewValue>
                          </PreviewRow>
                        </DelegatePreviewCard>
                      )}
                    </>
                  )}
                </DelegationCard>

                {/* ── Existing Delegations for This User ── */}
                {userDelegations.length > 0 && (
                  <DelegationCard style={{ marginTop: 12 }}>
                    <DelegationHeader>
                      <Repeat2 size={16} color="#e65100" />
                      <DelegationTitle>Existing Delegations</DelegationTitle>
                    </DelegationHeader>
                    <DelegationSubtitle>This user already has delegations. Overlapping periods will be rejected.</DelegationSubtitle>
                    {(() => {
                      const fmt = (d) => new Date(d + 'T00:00:00').toLocaleDateString('en-GB');
                      const today = new Date().toISOString().split('T')[0];
                      const active = userDelegations.filter(d => d.status === 'active' && d.start_date <= today && d.end_date >= today);
                      const upcoming = userDelegations.filter(d => d.status === 'active' && d.start_date > today);
                      const others = userDelegations.filter(d => d.status === 'expired' || d.end_date < today);
                      const renderRow = (d, showRevoke = true) => (
                        <div key={d.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '4px 0', fontSize: '0.8rem' }}>
                          <span style={{ flex: 1 }}>
                            {d.delegator === selectedUser?.id
                              ? `→ ${d.delegate_name} (${d.delegate_role || '?'})`
                              : `${d.delegator_name} (${d.delegator_role || '?'}) → me`}
                            {' '}{fmt(d.start_date)} to {fmt(d.end_date)}
                          </span>
                          {showRevoke && (
                            <ActionBtn data-tooltip="Revoke" onClick={() => { setRevokeDelegationId(d.id); setModal('revoke-delegation'); }} style={{ color: '#dc2626', flexShrink: 0 }}>
                              <XCircle size={13} />
                            </ActionBtn>
                          )}
                        </div>
                      );
                      return (
                        <>
                          {active.length > 0 && (
                            <div style={{ marginBottom: 8 }}>
                              <div style={{ fontSize: '0.75rem', fontWeight: 600, color: '#15803d', marginBottom: 4 }}>Active</div>
                              {active.map(d => renderRow(d))}
                            </div>
                          )}
                          {upcoming.length > 0 && (
                            <div style={{ marginBottom: 8 }}>
                              <div style={{ fontSize: '0.75rem', fontWeight: 600, color: '#b45309', marginBottom: 4 }}>Upcoming</div>
                              {upcoming.map(d => renderRow(d))}
                            </div>
                          )}
                          {others.length > 0 && (
                            <div>
                              <div style={{ fontSize: '0.75rem', fontWeight: 600, color: '#64748b', marginBottom: 4 }}>Expired / Ended</div>
                              {others.map(d => renderRow(d, false))}
                            </div>
                          )}
                        </>
                      );
                    })()}
                  </DelegationCard>
                )}
              </Form>
            </DrawerBody>
            <DrawerFooter>
              <CancelBtn onClick={closeDrawer}>Cancel</CancelBtn>
              <PrimaryBtn onClick={handleEditUser} disabled={submitting}>
                {submitting ? 'Updating...' : 'Update User'}
              </PrimaryBtn>
            </DrawerFooter>
          </Drawer>
        </>
      )}

      {/* ── Reset Password Modal ── */}
      {modal === 'reset-password' && selectedUser && (
        <Overlay onClick={() => setModal(null)}>
          <ModalCard onClick={e => e.stopPropagation()} $maxW="440px">
            <ModalTop>
              <ModalTitle><Key size={18} /> Reset Password</ModalTitle>
              <CloseBtn onClick={() => setModal(null)}><X size={18} /></CloseBtn>
            </ModalTop>
            <div style={{ fontSize: '0.85rem', color: '#64748b', marginBottom: 16 }}>
              Resetting password for <strong>{selectedUser.full_name || selectedUser.email}</strong>
            </div>
            <Form>
              <FieldGroup>
                <Label>New Password <RequiredMark>*</RequiredMark></Label>
                <Input
                  type="password"
                  placeholder="Enter new password"
                  value={form.password}
                  onChange={e => handleInputChange('password', e.target.value)}
                  $error={!!errors.password}
                />
                {errors.password && <FieldError>{errors.password}</FieldError>}
              </FieldGroup>
              <FieldGroup>
                <Label>Confirm New Password <RequiredMark>*</RequiredMark></Label>
                <Input
                  type="password"
                  placeholder="Re-enter new password"
                  value={form.confirm_password}
                  onChange={e => handleInputChange('confirm_password', e.target.value)}
                  $error={!!errors.confirm_password}
                />
                {errors.confirm_password && <FieldError>{errors.confirm_password}</FieldError>}
              </FieldGroup>
            </Form>
            <ModalActions style={{ marginTop: 20 }}>
              <CancelBtn onClick={() => setModal(null)}>Cancel</CancelBtn>
              <PrimaryBtn onClick={handleResetPassword} disabled={submitting}>
                {submitting ? 'Resetting...' : 'Reset Password'}
              </PrimaryBtn>
            </ModalActions>
          </ModalCard>
        </Overlay>
      )}

      {/* ── Toggle Status Modal ── */}
      {modal === 'toggle-status' && selectedUser && (
        <Overlay onClick={() => setModal(null)}>
          <ModalCard onClick={e => e.stopPropagation()} $maxW="420px">
            <ModalTop>
              <ModalTitle $color={selectedUser.is_active !== false ? '#d97706' : '#15803d'}>
                {selectedUser.is_active !== false ? <ToggleRight size={18} /> : <ToggleLeft size={18} />}
                {selectedUser.is_active !== false ? 'Disable User' : 'Enable User'}
              </ModalTitle>
              <CloseBtn onClick={() => setModal(null)}><X size={18} /></CloseBtn>
            </ModalTop>
            <ConfirmDialog>
              <ConfirmIcon $danger={selectedUser.is_active !== false}>
                {selectedUser.is_active !== false
                  ? <XCircle size={26} color="#d97706" />
                  : <CheckCircle size={26} color="#15803d" />
                }
              </ConfirmIcon>
              <ConfirmMsg>
                Are you sure you want to <strong>{selectedUser.is_active !== false ? 'disable' : 'enable'}</strong> this account?
              </ConfirmMsg>
              {selectedUser.is_active !== false && (
                <ConfirmSub>The user will no longer be able to access the system.</ConfirmSub>
              )}
            </ConfirmDialog>
            <ModalActions>
              <CancelBtn onClick={() => setModal(null)}>Cancel</CancelBtn>
              <PrimaryBtn
                onClick={handleToggleStatus}
                disabled={submitting}
                style={{ background: selectedUser.is_active !== false ? 'linear-gradient(135deg, #d97706, #f59e0b)' : 'linear-gradient(135deg, #15803d, #22c55e)' }}
              >
                {submitting ? 'Updating...' : `Yes, ${selectedUser.is_active !== false ? 'Disable' : 'Enable'}`}
              </PrimaryBtn>
            </ModalActions>
          </ModalCard>
        </Overlay>
      )}

      {/* ── Revoke Delegation Confirmation Modal ── */}
      {modal === 'revoke-delegation' && revokeDelegationId && (
        <Overlay onClick={() => { setModal(null); setRevokeDelegationId(null); }}>
          <ModalCard onClick={e => e.stopPropagation()} $maxW="420px">
            <ModalTop>
              <ModalTitle $color="#dc2626"><XCircle size={18} /> Revoke Delegation</ModalTitle>
              <CloseBtn onClick={() => { setModal(null); setRevokeDelegationId(null); }}><X size={18} /></CloseBtn>
            </ModalTop>
            <ConfirmDialog>
              <ConfirmIcon $danger>
                <AlertTriangle size={26} color="#dc2626" />
              </ConfirmIcon>
              <ConfirmMsg>
                Are you sure you want to <strong>revoke</strong> this delegation?
              </ConfirmMsg>
              <ConfirmSub>The user will no longer be able to act under this delegation.</ConfirmSub>
            </ConfirmDialog>
            <ModalActions>
              <CancelBtn onClick={() => { setModal(null); setRevokeDelegationId(null); }}>Cancel</CancelBtn>
              <DangerBtn onClick={handleRevokeDelegation} disabled={submitting}>
                {submitting ? 'Revoking...' : 'Yes, Revoke'}
              </DangerBtn>
            </ModalActions>
          </ModalCard>
        </Overlay>
      )}

      {/* ── Delete User Modal ── */}
      {modal === 'delete' && selectedUser && (
        <Overlay onClick={() => setModal(null)}>
          <ModalCard onClick={e => e.stopPropagation()} $maxW="420px">
            <ModalTop>
              <ModalTitle $color="#dc2626"><Trash2 size={18} /> Delete User</ModalTitle>
              <CloseBtn onClick={() => setModal(null)}><X size={18} /></CloseBtn>
            </ModalTop>
            <ConfirmDialog>
              <ConfirmIcon $danger>
                <AlertTriangle size={26} color="#dc2626" />
              </ConfirmIcon>
              <ConfirmMsg>
                This will permanently delete <strong>{selectedUser.full_name || selectedUser.email}</strong>.
              </ConfirmMsg>
              <ConfirmSub>This action cannot be undone. All associated data will be removed.</ConfirmSub>
              <div style={{ marginTop: 12 }}>
                <Label style={{ justifyContent: 'center', marginBottom: 8 }}>Type <strong style={{ margin: '0 4px' }}>DELETE</strong> to confirm</Label>
                <DeleteInput
                  placeholder="Type DELETE here"
                  value={deleteConfirm}
                  onChange={e => setDeleteConfirm(e.target.value)}
                />
              </div>
            </ConfirmDialog>
            <ModalActions style={{ marginTop: 16 }}>
              <CancelBtn onClick={() => setModal(null)}>Cancel</CancelBtn>
              <DangerBtn onClick={handleDeleteUser} disabled={deleteConfirm !== 'DELETE' || submitting}>
                {submitting ? 'Deleting...' : 'Permanently Delete'}
              </DangerBtn>
            </ModalActions>
          </ModalCard>
        </Overlay>
      )}

      <ToastContainer position="bottom-right" autoClose={3000} hideProgressBar={false} newestOnTop />
    </Page>
  );
}

const CancelBtn = styled.button`
  padding: 10px 20px;
  background: #fff;
  color: #1565c0;
  border: 2px solid #1565c0;
  border-radius: 10px;
  font-weight: 600;
  cursor: pointer;
  font-size: 0.85rem;
  transition: all 0.15s;
  &:hover { background: #f8faff; }
`;

const PrimaryBtn = styled.button`
  padding: 10px 24px;
  background: linear-gradient(135deg, #1565c0, #1976d2);
  color: #fff;
  border: none;
  border-radius: 10px;
  font-weight: 600;
  cursor: pointer;
  font-size: 0.85rem;
  transition: all 0.15s;
  box-shadow: 0 3px 10px rgba(21,101,192,0.2);
  &:hover { box-shadow: 0 5px 14px rgba(21,101,192,0.3); }
  &:disabled { opacity: 0.6; cursor: not-allowed; box-shadow: none; }
`;

const DangerBtn = styled(PrimaryBtn)`
  background: linear-gradient(135deg, #dc2626, #ef4444);
  box-shadow: 0 3px 10px rgba(220,38,38,0.2);
  &:hover { box-shadow: 0 5px 14px rgba(220,38,38,0.3); }
`;

const ModalActions = styled.div`
  display: flex;
  gap: 10px;
  justify-content: flex-end;
`;
