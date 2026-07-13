import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import API from '../../api/axios';

import { useDynamicMasterData } from '../../hooks/useDynamicMasterData';
import styled, { keyframes } from 'styled-components';
import { 
  UserPlus, ArrowLeft, User
} from 'lucide-react';

const fadeUp = keyframes`
  from { opacity: 0; transform: translateY(16px); }
  to   { opacity: 1; transform: translateY(0); }
`;

const Page = styled.div`
  min-height: 100vh;
  background: #f8fafc;
  font-family: 'Inter', system-ui, sans-serif;
  padding: 40px;
`;

const Content = styled.div`
  max-width: 1200px;
  margin: 0 auto;
`;

const Header = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 32px;
  animation: ${fadeUp} 0.3s ease;
`;

const Title = styled.h2`
  color: #1a2332;
  font-size: 1.75rem;
  font-weight: 800;
  margin: 0;
`;

const Subtitle = styled.p`
  color: #64748b;
  margin: 4px 0 0;
`;

const Card = styled.div`
  background: white;
  border-radius: 16px;
  box-shadow: 0 4px 20px rgba(0,0,0,0.05);
  border: 1px solid #e2e8f0;
  overflow: hidden;
  animation: ${fadeUp} 0.4s ease;
`;

const Table = styled.table`
  width: 100%;
  border-collapse: collapse;
`;

const Th = styled.th`
  text-align: left;
  padding: 18px 24px;
  background: #f1f5f9;
  color: #475569;
  font-weight: 700;
  font-size: 0.85rem;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  border-bottom: 1.5px solid #e2e8f0;
`;

const Td = styled.td`
  padding: 16px 24px;
  border-bottom: 1px solid #f1f5f9;
  vertical-align: middle;
`;

const UnitName = styled.div`
  font-weight: 700;
  color: #1e293b;
  font-size: 0.95rem;
`;

const MonthBadge = styled.span`
  background: #eff6ff;
  color: #1d4ed8;
  padding: 4px 12px;
  border-radius: 20px;
  font-size: 0.8rem;
  font-weight: 700;
`;

const StatusChip = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: 6px;
  font-size: 0.75rem;
  font-weight: 700;
  width: fit-content;
  background: ${({ $status }) => 
    $status === 'confirmed' ? '#dcfce7' :
    $status === 'assigned' ? '#eff6ff' :
    '#f8fafc'};
  color: ${({ $status }) => 
    $status === 'confirmed' ? '#166534' :
    $status === 'assigned' ? '#1e40af' :
    '#64748b'};
`;

const AssignBtn = styled.button`
  background: #1d4ed8;
  color: white;
  border: none;
  padding: 8px 16px;
  border-radius: 8px;
  font-weight: 700;
  font-size: 0.85rem;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 8px;
  transition: all 0.2s;
  &:hover { background: #1e40af; transform: translateY(-1px); }
  &:disabled { background: #cbd5e1; cursor: not-allowed; }
`;

const Overlay = styled.div`
  position: fixed;
  top: 0; left: 0; right: 0; bottom: 0;
  background: rgba(15, 23, 42, 0.75);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  backdrop-filter: blur(4px);
`;

const Modal = styled.div`
  background: white;
  width: 100%;
  max-width: 500px;
  border-radius: 20px;
  padding: 32px;
  box-shadow: 0 20px 25px -5px rgba(0,0,0,0.1);
`;

const ModalTitle = styled.h3`
  margin: 0 0 8px;
  color: #1e293b;
  font-size: 1.5rem;
  font-weight: 800;
`;

const InputGroup = styled.div`
  margin-bottom: 20px;
`;

const Label = styled.label`
  display: block;
  font-size: 0.85rem;
  font-weight: 700;
  color: #475569;
  margin-bottom: 8px;
`;

const Select = styled.select`
  width: 100%;
  padding: 12px;
  border: 1.5px solid #e2e8f0;
  border-radius: 10px;
  outline: none;
  font-size: 0.95rem;
  &:focus { border-color: #1d4ed8; }
`;

const DateInput = styled.input`
  width: 100%;
  padding: 12px;
  border: 1.5px solid #e2e8f0;
  border-radius: 10px;
  outline: none;
  font-size: 0.95rem;
  &:focus { border-color: #1d4ed8; }
`;

const AssignAuditor = () => {
  const { hqFunctions } = useDynamicMasterData();
  const navigate = useNavigate();
  const location = useLocation();
  const units = location.state?.highlightUnits || [];
  const fullMonths = location.state?.highlightMonths || []; 

  const [assignments, setAssignments] = useState([]);
  const [availableAuditors, setAvailableAuditors] = useState([]); // Dynamic list
  const [modal, setModal] = useState(null); 
  const [selAuditor, setSelAuditor] = useState("");
  const [propStart, setPropStart] = useState("");
  const [propEnd, setPropEnd] = useState("");


  // Parse planned slots from plan data
  const plannedSlots = [];
  units.forEach(u => {
    fullMonths.forEach(dateStr => {
      const parts = dateStr.split(' ');
      let d = "", m = "", y = "";
      if (parts.length === 3) {
        [d, m, y] = parts;
      } else if (parts.length === 2) {
        [m, y] = parts;
        d = "1"; // Default day
      }
      plannedSlots.push({ unit: u, displayDate: dateStr, d, m, y });
    });
  });

  const fetchAssignments = async () => {
    try {
      const res = await API.get("/audit/slots/", {
        headers: { Authorization: `Token ${localStorage.getItem("token")}` }
      });
      setAssignments(res.data);
    } catch (err) {
      console.error("Fetch assignments error:", err);
    }
  };

  const fetchAuditors = async () => {
    try {
      const res = await API.get("/auditors/", {
        headers: { Authorization: `Token ${localStorage.getItem("token")}` }
      });
      setAvailableAuditors(res.data);
    } catch (err) {
      console.error("Fetch auditors error:", err);
    }
  };

  useEffect(() => {
    fetchAssignments();
    fetchAuditors();
  }, []);

  const handleAssign = async () => {
    if (!selAuditor || !propStart || !propEnd) return;

    const payload = {
      unit_name: modal.unit,
      month: modal.m,
      year: modal.y,
      auditor: selAuditor,
      prop_start: propStart,
      prop_end: propEnd,
      status: "assigned",
      history: [{ action: "Assigned via Audit Plan", by: "QA Manager", date: new Date().toLocaleDateString() }]
    };

    try {
      await API.post("/audit/slots/", payload, {
        headers: { Authorization: `Token ${localStorage.getItem("token")}` }
      });
      setModal(null);
      fetchAssignments();
    } catch (err) {
      // If already exists, we should use PUT
      try {
         // Find if exists
         const existing = assignments.find(s => s.unit_name === modal.unit && s.month === modal.m && s.year === modal.y);
         if (existing) {
            await API.patch(`/audit/slots/${existing.id}/`, payload, {
              headers: { Authorization: `Token ${localStorage.getItem("token")}` }
            });
            setModal(null);
            fetchAssignments();
         }
      } catch (err2) {
        console.error("Assignment error:", err2);
      }
    }
  };

  return (
    <Page>
      <Content>
        <Header>
          <div>
            <Title>Assign Lead Auditor</Title>
            <Subtitle>Assign auditors to the projects and dates defined in your audit plan.</Subtitle>
          </div>
          <AssignBtn onClick={() => navigate('/audit-plan')} style={{ background: '#fff', color: '#64748b', border: '1px solid #e2e8f0' }}>
            <ArrowLeft size={18} /> Back to Plans
          </AssignBtn>
        </Header>

        <Card>
          <Table>
            <thead>
              <tr>
                <Th>Project / Unit</Th>
                <Th>Target Date</Th>
                <Th>Auditor</Th>
                <Th>Status</Th>
                <Th style={{ textAlign: 'right' }}>Action</Th>
              </tr>
            </thead>
            <tbody>
              {plannedSlots.map((slot, idx) => {
                const assigned = assignments.find(s => s.unit_name === slot.unit && s.month === slot.m && s.year === slot.y);
                return (
                  <tr key={idx}>
                    <Td><UnitName>{slot.unit}</UnitName></Td>
                    <Td><MonthBadge>{slot.displayDate}</MonthBadge></Td>
                    <Td>
                      {assigned?.auditor ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600, color: '#1e293b' }}>
                          <User size={16} color="#1d4ed8" /> {assigned.auditor}
                        </div>
                      ) : (
                        <span style={{ color: '#94a3b8', fontStyle: 'italic' }}>Not Assigned</span>
                      )}
                    </Td>
                    <Td>
                      <StatusChip $status={assigned?.status}>
                        {assigned?.status ? (assigned.status === 'confirmed' ? '✓ Fully Confirmed' : '● ' + assigned.status.charAt(0).toUpperCase() + assigned.status.slice(1)) : '● Pending'}
                      </StatusChip>
                    </Td>
                    <Td style={{ textAlign: 'right' }}>
                      <AssignBtn 
                        disabled={assigned && assigned.status === 'confirmed'}
                        onClick={() => setModal(slot)}
                      >
                        <UserPlus size={16} /> 
                        {assigned?.auditor ? 'Change' : 'Assign'}
                      </AssignBtn>
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        </Card>
      </Content>

      {modal && (
        <Overlay onClick={() => setModal(null)}>
          <Modal onClick={e => e.stopPropagation()}>
            <ModalTitle>Assign Auditor</ModalTitle>
            <p style={{ color: '#64748b', marginBottom: 24 }}>Assigning for <b>{modal.unit}</b> in <b>{modal.displayDate}</b></p>
            
            <InputGroup>
              <Label>Lead Auditor</Label>
              <Select value={selAuditor} onChange={e => setSelAuditor(e.target.value)}>
                <option value="">-- Select Auditor --</option>
                {availableAuditors.map(a => <option key={a.email} value={a.email}>{a.full_name}</option>)}
              </Select>
            </InputGroup>

            <div style={{ display: 'flex', gap: 16 }}>
              <InputGroup style={{ flex: 1 }}>
                <Label>Start Date</Label>
                <DateInput type="date" value={propStart} onChange={e => setPropStart(e.target.value)} />
              </InputGroup>
              <InputGroup style={{ flex: 1 }}>
                <Label>End Date</Label>
                <DateInput type="date" value={propEnd} onChange={e => setPropEnd(e.target.value)} />
              </InputGroup>
            </div>

            <div style={{ display: 'flex', gap: 12, marginTop: 12 }}>
              <AssignBtn onClick={() => setModal(null)} style={{ background: '#fff', color: '#64748b', border: '1px solid #e2e8f0', flex: 1 }}>Cancel</AssignBtn>
              <AssignBtn onClick={handleAssign} style={{ flex: 2 }}>Confirm Assignment →</AssignBtn>
            </div>
          </Modal>
        </Overlay>
      )}
    </Page>
  );
};

export default AssignAuditor;
