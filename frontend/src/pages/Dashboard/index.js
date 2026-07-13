import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { User, Bell } from 'lucide-react';
import API from "../../api/axios";
import { useAudit } from "../../context/AuditContext";
import ContextSwitcher from "../../components/Common/ContextSwitcher";

const modules = [
  {
    id: 1,
    icon: "📋",
    title: "Audit Plan",
    description: "Outline audit objectives and resources",
    color: "#f59e0b",
    route: "/audit-plan",
  },
  {
    id: 2,
    icon: "📅",
    title: "Audit Schedule",
    description: "Assign dates and auditors",
    color: "#3b82f6",
    route: "/audit-schedule",
  },
  {
    id: 3,
    icon: "🔍",
    title: "Conducting Audit",
    description: "Perform and record findings",
    color: "#6366f1",
    route: "/conducting-audit",
  },
  {
    id: 4,
    icon: "📄",
    title: "Report Generation",
    description: "Generate professional 8-section reports",
    color: "#10b981",
    route: "/report-generation?mode=report",
  },
  {
    id: 5,
    icon: "✅",
    title: "Findings Response",
    description: "Respond to NCs and track closure",
    color: "#059669",
    route: "/report-generation?mode=response",
  },
];

const superAdminModules = [
  {
    id: 99,
    icon: "👤",
    title: "User Management",
    description: "Create, edit, and manage system users",
    color: "#1565c0",
    route: "/admin/users",
  },
  {
    id: 100,
    icon: "🔄",
    title: "Delegation Management",
    description: "View, create, edit, and revoke all delegations",
    color: "#7c3aed",
    route: "/admin/delegations",
  },
  {
    id: 101,
    icon: "🏢",
    title: "HQ Functions",
    description: "Manage HQ functions and departments",
    color: "#0891b2",
    route: "/admin/hq-functions",
  },
  {
    id: 102,
    icon: "📁",
    title: "HQ Projects",
    description: "Manage HQ project / site names",
    color: "#d97706",
    route: "/admin/hq-projects",
  },
  {
    id: 103,
    icon: "📋",
    title: "Departments",
    description: "Manage project department names",
    color: "#059669",
    route: "/admin/departments",
  },
];

export default function AuditWorkflow() {
  const navigate = useNavigate();
 const { canDo, loading, effectiveRole, activeDelegations, activeDelegation, upcomingDelegations, isUsingDelegation, activateDelegation, switchToOwnRole, switchToDelegatedRole, deactivateDelegation } = useAudit();
  const [hoveredCard, setHoveredCard] = useState(null);
  const [hoveredNotif, setHoveredNotif] = useState(null);
  const [showNotifList, setShowNotifList] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [delegationModal, setDelegationModal] = useState(null);

  const isSuperAdmin = (effectiveRole || '').toLowerCase() === 'super admin';

  // Fetch notifications from backend
  const fetchNotifications = useCallback(async () => {
    try {
      const res = await API.get('/notifications/', {
        headers: { Authorization: `Token ${localStorage.getItem("token")}` }
      });
      setNotifications(res.data);
    } catch (err) {
      console.error("Fetch notifs error:", err);
    }
  }, []);

  useEffect(() => {
    if (!isSuperAdmin) fetchNotifications();
  }, [isSuperAdmin, fetchNotifications]);

  useEffect(() => {
    let debounceTimer;
    const debouncedFetch = () => {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(fetchNotifications, 400);
    };
    const fetchIfVisible = () => { if (document.visibilityState === 'visible') debouncedFetch(); };
    document.addEventListener('visibilitychange', fetchIfVisible);
    window.addEventListener('delegation-change', debouncedFetch);
    return () => {
      clearTimeout(debounceTimer);
      document.removeEventListener('visibilitychange', fetchIfVisible);
      window.removeEventListener('delegation-change', debouncedFetch);
    };
  }, [fetchNotifications]);

  const handleNotifClick = async (n) => {
    try {
      await API.post(`/notifications/${n.id}/read/`, {}, {
        headers: { Authorization: `Token ${localStorage.getItem("token")}` }
      });
      setNotifications(prev => prev.map(item => item.id === n.id ? { ...item, is_read: true } : item));
      setShowNotifList(false);
      if (n.message.toLowerCase().includes('delegate') || n.message.toLowerCase().includes('delegation')) {
        setDelegationModal(n);
      } else {
        navigate('/audit-schedule');
      }
    } catch (err) {
      console.error("Mark read error:", err);
    }
  };

  const clearNotifications = () => {
    setNotifications([]);
  };

  const filteredModules = (() => {
    const ownRole = (effectiveRole || localStorage.getItem('userRole') || '').toLowerCase();
    const isActingAsSA = activeDelegation && (effectiveRole || '').toLowerCase() === 'super admin';
    const isGenuineSA = isSuperAdmin && !activeDelegation;

    const userModules = modules
      .map(mod => {
        if (mod.title === "Audit Plan") {
          if (ownRole === "internal qa manager") return { ...mod, title: "Plan Internal Audit", description: "Design project/dept quarterly schedules" };
          if (ownRole === "hq qa manager") return { ...mod, title: "Plan HQ Audit", description: "Design yearly HQ schedules" };
        }
        return mod;
      })
      .filter(mod => {
        if (mod.id === 1) return ownRole === "hq qa manager" || ownRole === "internal qa manager" || ownRole === "qa manager" || ownRole === "super admin";
        if (mod.id === 4) return ownRole.includes("auditor") || ownRole.includes("qa manager") || ownRole === "internal qa manager" || ownRole === "hq qa manager" || ownRole === "super admin";
        if (mod.id === 5) return ownRole.includes("auditor") || ownRole.includes("qa manager") || ownRole === "internal qa manager" || ownRole === "hq qa manager" || ownRole === "super admin" || ownRole.includes("hod") || ownRole.includes("coordinator") || ownRole.includes("auditee");
        return true;
      });

    if (isGenuineSA || isActingAsSA) return [...superAdminModules, ...userModules];
    return userModules;
  })();

  if (loading) return <div style={{ height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>Initializing QMAP Context...</div>;

  return (
    <div style={styles.page}>
      {/* Header */}
      <header style={styles.header}>
        <div style={styles.logoGroup}>
          <div style={styles.appIcon}>LT</div>
          <div style={styles.titleContainer}>
            <h1 style={styles.headerTitle}>L & T Construction</h1>
            <span style={styles.headerSubtitle}>
              {activeDelegation && isUsingDelegation
                ? `Acting as ${activeDelegation.delegator_name} (${activeDelegation.delegator_role})`
                : activeDelegation && !isUsingDelegation
                  ? `Delegation active (using own role)`
                  : isSuperAdmin ? 'Super Admin Dashboard' :
                    effectiveRole === 'HQ QA Manager' ? 'Global HQ QA Manager' :
                    (effectiveRole || "").includes('Project Manager') ? 'Project Dashboard' :
                    'Internal Audit Dashboard'}
            </span>
          </div>
        </div>
        
        <div style={styles.navActions}>
          <ContextSwitcher />
          
          <div style={{ position: 'relative' }}>
            <div 
              style={styles.iconBtn}
              onClick={() => setShowNotifList(!showNotifList)}
            >
              <Bell size={20} color="#fff" />
              {notifications.some(n => !n.is_read) && <span style={styles.notificationBadge}></span>}
            </div>

            {/* Notifications Dropdown */}
            {showNotifList && (
              <div style={styles.notifDropdown}>
                <div style={styles.notifHeader}>
                  <span style={{ fontWeight: 700 }}>Notifications</span>
                  {notifications.length > 0 && (
                    <button style={styles.clearBtn} onClick={clearNotifications}>Clear All</button>
                  )}
                </div>
                <div style={styles.notifContent}>
                  {notifications.length === 0 ? (
                    <div style={styles.emptyNotifs}>No new notifications</div>
                  ) : (
                    notifications.map(n => (
                      <div 
                        key={n.id} 
                        style={{
                          ...styles.notifItem,
                          backgroundColor: hoveredNotif === n.id ? "#f8fafc" : "transparent",
                          opacity: n.is_read ? 0.6 : 1
                        }}
                        onMouseEnter={() => setHoveredNotif(n.id)}
                        onMouseLeave={() => setHoveredNotif(null)}
                        onClick={() => handleNotifClick(n)}
                      >
                        <div style={{ ...styles.notifMsg, fontWeight: n.is_read ? 400 : 700 }}>
                          {n.message}
                          {!n.is_read && <span style={styles.unreadDot}></span>}
                        </div>
                        <div style={styles.notifTime}>{new Date(n.created_at).toLocaleDateString('en-GB')} {new Date(n.created_at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
          <div 
            style={styles.profileBtn} 
            onClick={() => navigate('/profile')}
            title="User Profile"
          >
            <User size={20} color="#fff" />
          </div>

        </div>
      </header>

      {/* Main Content */}
      <main style={styles.main}>
        <div style={styles.welcomeSection}>
          <h2 style={styles.sectionTitle}>
            Quality Management Audit Platform
          </h2>
          <p style={styles.welcomeDesc}>Managed quality assurance and compliance through structured audit cycles.</p>
        </div>

        {/* Cards Grid */}
        <div style={styles.grid}>
          {filteredModules.map((mod) => {
            const isHovered = hoveredCard === mod.id;

            return (
              <div
                key={mod.id}
                style={{
                  ...styles.card,
                  ...(isHovered ? styles.cardHover : {}),
                }}
                onMouseEnter={() => setHoveredCard(mod.id)}
                onMouseLeave={() => setHoveredCard(null)}
                onClick={() => navigate(mod.route)}
              >
                <div style={styles.cardHeader}>
                  <div style={{ ...styles.iconWrapper, backgroundColor: `${mod.color}15` }}>
                     <span style={{ fontSize: '32px' }}>{mod.icon}</span>
                  </div>
                </div>
                
                <h3 style={styles.cardTitle}>{mod.title}</h3>
                <p style={styles.cardDesc}>{mod.description}</p>
              </div>
            );
          })}
        </div>

        {!isSuperAdmin && (
          <div style={{ display: 'flex', justifyContent: 'center', marginTop: 32 }}>
            <button
              onClick={() => navigate('/audit-schedule')}
              style={{
                display: 'flex', alignItems: 'center', gap: 10,
                background: 'linear-gradient(135deg, #1e3a8a 0%, #2563eb 100%)',
                color: '#fff', border: 'none', borderRadius: 12,
                padding: '14px 36px', fontSize: '1rem', fontWeight: 700,
                cursor: 'pointer', boxShadow: '0 4px 16px rgba(37,99,235,0.35)',
                transition: 'all 0.2s', letterSpacing: '0.01em',
              }}
              onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-2px)'}
              onMouseLeave={e => e.currentTarget.style.transform = 'translateY(0)'}
            >
              <span style={{ fontSize: '1.2rem' }}> </span>
              View Audit Calendar
              <span style={{ fontSize: '1rem', opacity: 0.8 }}>→</span>
            </button>
          </div>
        )}
     </main>

      {/* Delegation Info Panel (always visible below cards when delegation exists) */}
      {(activeDelegations.length > 0 || upcomingDelegations.length > 0) && (
        <div style={{ marginTop: 32, background: '#fff', borderRadius: 16, padding: 24, border: '1px solid #e2e8f0' }}>
          <h3 style={{ margin: '0 0 16px 0', color: '#0d47a1', fontWeight: 700, fontSize: '1rem', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Bell size={18} /> Delegations
          </h3>
          {activeDelegations.map(d => (
            <div key={d.id} style={{
              display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              background: isUsingDelegation && activeDelegation?.id === d.id ? '#eff6ff' : '#f0fdf4',
              borderRadius: 10, padding: '12px 16px', marginBottom: 8,
              border: `1px solid ${isUsingDelegation && activeDelegation?.id === d.id ? '#93c5fd' : '#bbf7d0'}`,
            }}>
              <div>
                <div style={{ fontWeight: 600, fontSize: '0.9rem', color: '#1e293b' }}>
                  <strong>From:</strong> {d.delegator_name} ({d.delegator_role})
                </div>
                <div style={{ fontSize: '0.8rem', color: '#475569', marginTop: 2 }}>
                  <strong>To:</strong> You ({d.delegate_role}) &middot;
                  <strong> Role:</strong> {d.delegator_role} &middot;
                  <strong> Period:</strong> {new Date(d.start_date + 'T00:00:00').toLocaleDateString('en-GB')} — {new Date(d.end_date + 'T00:00:00').toLocaleDateString('en-GB')}
                </div>
                <div style={{ fontSize: '0.75rem', color: '#6b7280', marginTop: 2 }}>
                  {new Date(d.end_date + 'T00:00:00') < new Date()
                    ? '⚠ Expired'
                    : `Deadline: ${new Date(d.end_date + 'T00:00:00').toLocaleDateString('en-GB')}`
                  }
                </div>
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {isUsingDelegation && activeDelegation?.id === d.id ? (
                  <button onClick={() => { switchToOwnRole(); setDelegationModal(null); }} style={{
                    background: '#f59e0b', border: 'none', borderRadius: 8, padding: '8px 16px',
                    color: '#fff', cursor: 'pointer', fontSize: '0.78rem', fontWeight: 700,
                    whiteSpace: 'nowrap',
                  }}>
                    Switch to My Role
                  </button>
                ) : activeDelegation?.id === d.id ? (
                  <button onClick={() => { switchToDelegatedRole(); setDelegationModal(null); }} style={{
                    background: '#2563eb', border: 'none', borderRadius: 8, padding: '8px 16px',
                    color: '#fff', cursor: 'pointer', fontSize: '0.78rem', fontWeight: 700,
                    whiteSpace: 'nowrap',
                  }}>
                    Use Delegated Role
                  </button>
                ) : (
                  <button onClick={() => { activateDelegation(d); setDelegationModal(null); }} style={{
                    background: '#16a34a', border: 'none', borderRadius: 8, padding: '8px 16px',
                    color: '#fff', cursor: 'pointer', fontSize: '0.78rem', fontWeight: 700,
                    whiteSpace: 'nowrap',
                  }}>
                    Activate Now
                  </button>
                )}
              </div>
            </div>
          ))}
          {upcomingDelegations.map(d => (
            <div key={d.id} style={{
              display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              background: '#f0fdfa', borderRadius: 10, padding: '12px 16px', marginBottom: 8,
              border: '1px solid #99f6e4', opacity: 0.85,
            }}>
              <div>
                <div style={{ fontWeight: 600, fontSize: '0.9rem', color: '#0f766e' }}>
                  <strong>From:</strong> {d.delegator_name} ({d.delegator_role})
                </div>
                <div style={{ fontSize: '0.8rem', color: '#475569', marginTop: 2 }}>
                  <strong>To:</strong> You ({d.delegate_role}) &middot;
                  <strong> Role:</strong> {d.delegator_role} &middot;
                  <strong> Starts:</strong> {new Date(d.start_date + 'T00:00:00').toLocaleDateString('en-GB')}
                </div>
                <div style={{ fontSize: '0.75rem', color: '#6b7280', marginTop: 2 }}>
                  Deadline: {new Date(d.end_date + 'T00:00:00').toLocaleDateString('en-GB')}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {delegationModal && (
        <div style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000
        }} onClick={() => setDelegationModal(null)}>
          <div style={{
            background: '#fff', borderRadius: 16, padding: 28, maxWidth: 520, width: '90%',
            boxShadow: '0 12px 48px rgba(0,0,0,0.2)'
          }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h3 style={{ margin: 0, color: '#0d47a1', fontWeight: 700, fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: 8 }}>
                <Bell size={18} /> Delegation Notice
              </h3>
              <button onClick={() => setDelegationModal(null)} style={{
                background: 'none', border: 'none', cursor: 'pointer', color: '#64748b', padding: 4, fontSize: '1.2rem'
              }}>✕</button>
            </div>
            <div style={{
              background: '#f0f7ff', borderRadius: 12, padding: 20, marginBottom: 12,
              fontSize: '0.95rem', color: '#1e293b', lineHeight: 1.6
            }}>
              {delegationModal.message}
            </div>

            {/* Actionable delegation cards inside the modal */}
            {activeDelegations.length > 0 && (
              <div style={{ marginBottom: 12 }}>
                <div style={{ fontSize: '0.8rem', fontWeight: 600, color: '#475569', marginBottom: 8 }}>
                  ACTIVE DELEGATIONS:
                </div>
                {activeDelegations.map(d => (
                  <div key={d.id} style={{
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                    background: '#f0fdf4', borderRadius: 10, padding: '10px 14px', marginBottom: 6,
                    border: '1px solid #bbf7d0',
                  }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 600, fontSize: '0.85rem', color: '#166534' }}>
                        {d.delegator_name} ({d.delegator_role})
                      </div>
                      <div style={{ fontSize: '0.75rem', color: '#475569', marginTop: 2 }}>
                        <strong>From:</strong> {d.delegator_name} &middot;
                        <strong> To:</strong> You ({d.delegate_role}) &middot;
                        <strong> Period:</strong> {new Date(d.start_date + 'T00:00:00').toLocaleDateString('en-GB')} — {new Date(d.end_date + 'T00:00:00').toLocaleDateString('en-GB')}
                      </div>
                      <div style={{ fontSize: '0.72rem', color: '#6b7280', marginTop: 2 }}>
                        Deadline: {new Date(d.end_date + 'T00:00:00').toLocaleDateString('en-GB')}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 4, flexDirection: 'column' }}>
                      {isUsingDelegation && activeDelegation?.id === d.id ? (
                        <button onClick={() => { switchToOwnRole(); setDelegationModal(null); }} style={{
                          background: '#f59e0b', border: 'none', borderRadius: 8, padding: '6px 12px',
                          color: '#fff', cursor: 'pointer', fontSize: '0.75rem', fontWeight: 700,
                          whiteSpace: 'nowrap',
                        }}>
                          My Role
                        </button>
                      ) : (
                        <button onClick={() => { activateDelegation(d); setDelegationModal(null); }} style={{
                          background: '#16a34a', border: 'none', borderRadius: 8, padding: '6px 12px',
                          color: '#fff', cursor: 'pointer', fontSize: '0.75rem', fontWeight: 700,
                          whiteSpace: 'nowrap',
                        }}>
                          Activate Now
                        </button>
                      )}
                      {activeDelegation?.id === d.id && !isUsingDelegation && (
                        <button onClick={() => { switchToDelegatedRole(); setDelegationModal(null); }} style={{
                          background: '#2563eb', border: 'none', borderRadius: 8, padding: '6px 12px',
                          color: '#fff', cursor: 'pointer', fontSize: '0.75rem', fontWeight: 700,
                          whiteSpace: 'nowrap',
                        }}>
                          Delegated Role
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {activeDelegations.length === 0 && upcomingDelegations.length > 0 && (
              <div style={{ marginBottom: 12 }}>
                <div style={{ fontSize: '0.8rem', fontWeight: 600, color: '#475569', marginBottom: 8 }}>
                  UPCOMING DELEGATIONS:
                </div>
                {upcomingDelegations.map(d => (
                  <div key={d.id} style={{
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                    background: '#f0fdfa', borderRadius: 10, padding: '10px 14px', marginBottom: 6,
                    border: '1px solid #99f6e4',
                  }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 600, fontSize: '0.85rem', color: '#0f766e' }}>
                        {d.delegator_name} ({d.delegator_role})
                      </div>
                      <div style={{ fontSize: '0.75rem', color: '#475569', marginTop: 2 }}>
                        <strong>From:</strong> {d.delegator_name} &middot;
                        <strong> To:</strong> You ({d.delegate_role}) &middot;
                        <strong> Period:</strong> {new Date(d.start_date + 'T00:00:00').toLocaleDateString('en-GB')} — {new Date(d.end_date + 'T00:00:00').toLocaleDateString('en-GB')}
                      </div>
                      <div style={{ fontSize: '0.72rem', color: '#6b7280', marginTop: 2 }}>
                        Starts {new Date(d.start_date + 'T00:00:00').toLocaleDateString('en-GB')}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div style={{ fontSize: '0.78rem', color: '#94a3b8', display: 'flex', justifyContent: 'space-between', borderTop: '1px solid #e2e8f0', paddingTop: 12 }}>
              <span>Delegation Notice</span>
              <span>{new Date(delegationModal.created_at).toLocaleDateString('en-GB')} {new Date(delegationModal.created_at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );

}

const styles = {
  page: {
    minHeight: "100vh",
    backgroundColor: "#f3f4f6",
    fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
  },
  header: {
    background: "linear-gradient(90deg,#2196f3,#42a5f5)", 
    padding: "0 40px",
    height: "80px",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    boxShadow: "0 4px 12px rgba(0,0,0,0.08)",
    position: "sticky",
    top: 0,
    zIndex: 100,
  },
  logoGroup: {
    display: "flex",
    alignItems: "center",
    gap: "16px",
  },
  titleContainer: {
    display: "flex",
    flexDirection: "column",
    gap: "2px",
  },
  appIcon: {
    width: "40px",
    height: "40px",
    borderRadius: "10px",
    background: "#fff",
    color: "#1e3a8a",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontWeight: "800",
    fontSize: "18px",
  },
  headerTitle: {
    color: "#fff",
    fontSize: "22px",
    fontWeight: 700,
    margin: 0,
    letterSpacing: "-0.01em",
  },
  headerSubtitle: {
    color: "rgba(255, 255, 255, 0.7)",
    fontSize: "13px",
    fontWeight: 500,
    letterSpacing: "0.02em",
  },
  navActions: {
    display: "flex",
    alignItems: "center",
    gap: "20px",
  },
  iconBtn: {
    position: "relative",
    cursor: "pointer",
    padding: "8px",
    borderRadius: "50%",
    transition: "background 0.2s",
  },
  notificationBadge: {
    position: "absolute",
    top: "8px",
    right: "8px",
    width: "8px",
    height: "8px",
    background: "#ef4444",
    borderRadius: "50%",
    border: "2px solid #1e3a8a",
  },
  profileBtn: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    background: "rgba(255,255,255,0.15)",
    padding: "8px 16px",
    borderRadius: "20px",
    cursor: "pointer",
    border: "1px solid rgba(255,255,255,0.2)",
    transition: "all 0.2s",
  },
  profileText: {
    color: "#fff",
    fontSize: "14px",
    fontWeight: 600,
  },
  main: {
    maxWidth: "1140px",
    margin: "0 auto",
    padding: "40px 20px",
  },
  welcomeSection: {
    marginBottom: "48px",
    textAlign: "center",
  },
  sectionTitle: {
    fontSize: "36px",
    fontWeight: 800,
    color: "#1e293b",
    margin: "0 0 12px 0",
    letterSpacing: "-0.02em",
  },
  welcomeDesc: {
    color: "#64748b",
    fontSize: "17px",
    margin: 0,
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))",
    gap: "32px",
    width: "100%",
  },
  card: {
    background: "#fff",
    borderRadius: "24px",
    padding: "40px 32px",
    cursor: "pointer",
    transition: "all 0.4s cubic-bezier(0.4, 0, 0.2, 1)",
    border: "1px solid #e2e8f0",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    textAlign: "center",
    gap: "20px",
    boxShadow: "0 4px 6px -1px rgba(0, 0, 0, 0.05)",
  },
  cardHover: {
    transform: "translateY(-8px)",
    boxShadow: "0 20px 25px -5px rgba(187, 37, 37, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)",
    borderColor: "#cbd5e1",
  },
  cardHeader: {
    display: "flex",
    justifyContent: "center",
    width: "100%",
  },
  iconWrapper: {
    width: "72px",
    height: "72px",
    borderRadius: "20px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  cardTitle: {
    fontSize: "20px",
    fontWeight: 700,
    color: "#1e293b",
    margin: 0,
  },
  cardDesc: {
    fontSize: "15px",
    color: "#64748b",
    lineHeight: 1.6,
    margin: 0,
  },
  notifDropdown: {
    position: "absolute",
    top: "120%",
    right: 0,
    width: "320px",
    background: "#fff",
    borderRadius: "16px",
    boxShadow: "0 10px 40px rgba(0,0,0,0.15)",
    zIndex: 200,
    overflow: "hidden",
    border: "1px solid #e2e8f0",
  },
  notifHeader: {
    padding: "16px 20px",
    background: "#f8fafc",
    borderBottom: "1px solid #e2e8f0",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    fontSize: "14px",
    color: "#1e293b",
  },
  clearBtn: {
    background: "none",
    border: "none",
    color: "#3b82f6",
    fontSize: "12px",
    fontWeight: 600,
    cursor: "pointer",
  },
  notifContent: {
    maxHeight: "360px",
    overflowY: "auto",
  },
  emptyNotifs: {
    padding: "32px 20px",
    textAlign: "center",
    color: "#64748b",
    fontSize: "14px",
  },
  notifItem: {
    padding: "16px 20px",
    borderBottom: "1px solid #f1f5f9",
    cursor: "pointer",
    transition: "background 0.2s",
    "&:hover": {
      background: "#f8fafc",
    }
  },
  notifMsg: {
    fontSize: "13px",
    color: "#1e293b",
    marginBottom: "4px",
    lineHeight: 1.4,
  },
  notifTime: {
    fontSize: "11px",
    color: "#94a3b8",
  },
};
