import React, { useEffect, useState } from 'react';
import LiveMap from './components/LiveMap';
import HistoryView from './components/HistoryView';
import RosterGrid from './components/RosterGrid';
import IncidentManager from './components/IncidentManager';
import NoticeBoard from './components/NoticeBoard';
import DriverPortal from './components/DriverPortal';
import ExecutiveDashboard from './components/ExecutiveDashboard';

export default function App() {
  const [token, setToken] = useState(localStorage.getItem('token') || '');
  const [user, setUser] = useState(JSON.parse(localStorage.getItem('user')) || null);
  
  // Tab navigation state
  const [activeTab, setActiveTab] = useState('Live Map');

  // Parameters passed when clicking "Show Vehicle Path" inside Incident Manager
  const [historyVehicleId, setHistoryVehicleId] = useState('');
  const [historyDate, setHistoryDate] = useState('');

  // Login Form state
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    // If token exists, verify session health
    if (token) {
      verifySession();
    }
  }, [token]);

  const verifySession = async () => {
    try {
      const res = await fetch('/api/auth/me', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) {
        handleLogout();
      } else {
        const freshUser = await res.json();
        setUser(freshUser);
        localStorage.setItem('user', JSON.stringify(freshUser));
        
        // Auto default driver role users directly into Mobile Driver Portal
        if (freshUser.role === 'driver' || freshUser.role === 'conductor') {
          setActiveTab('Driver Portal');
        }
      }
    } catch (err) {
      console.error('Session verification failed:', err);
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    setLoading(true);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });

      const data = await res.json();
      if (res.ok) {
        setToken(data.token);
        setUser(data.user);
        localStorage.setItem('token', data.token);
        localStorage.setItem('user', JSON.stringify(data.user));

        if (data.user.role === 'driver' || data.user.role === 'conductor') {
          setActiveTab('Driver Portal');
        } else if (data.user.role === 'executive') {
          setActiveTab('Executive Report');
        } else {
          setActiveTab('Live Map');
        }
      } else {
        setLoginError(data.message || 'Invalid credentials.');
      }
    } catch (err) {
      setLoginError('Failed to connect to API server.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    setToken('');
    setUser(null);
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setActiveTab('Live Map');
  };

  const setHistoryVehicleAndDate = (vehicleId, date) => {
    setHistoryVehicleId(vehicleId);
    setHistoryDate(date);
  };

  // Login Gate View
  if (!token || !user) {
    return (
      <div style={{ display: 'flex', height: '100vh', width: '100vw', background: 'radial-gradient(circle at center, hsl(222, 30%, 15%) 0%, hsl(222, 40%, 4%) 100%)', justifyContent: 'center', alignItems: 'center', padding: '16px' }}>
        
        <div className="glass-panel" style={{ width: '100%', maxWidth: '400px', padding: '40px 30px', border: '1px solid hsla(195, 85%, 50%, 0.25)', boxShadow: '0 15px 50px rgba(0,0,0,0.6)', display: 'flex', flexDirection: 'column', gap: '24px' }}>
          
          <div style={{ textAlign: 'center' }}>
            <span style={{ fontSize: '48px' }}>🚌</span>
            <h1 style={{ fontSize: '28px', color: 'var(--color-brand)', marginTop: '12px', fontWeight: '800', letterSpacing: '-0.03em' }}>NCRTC Portal</h1>
            <p style={{ color: 'var(--text-secondary)', fontSize: '13px', marginTop: '4px' }}>Feeder Fleet Operations Management Deck</p>
          </div>

          {loginError && (
            <div className="badge badge-danger" style={{ display: 'block', padding: '10px', borderRadius: '6px', textAlign: 'center', textTransform: 'none' }}>
              ⚠️ {loginError}
            </div>
          )}

          <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div className="form-group">
              <label className="form-label">Username</label>
              <input 
                type="text" 
                className="form-input" 
                required 
                placeholder="E.g. admin1 / driver1 / manager1"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Password</label>
              <input 
                type="password" 
                className="form-input" 
                required 
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <button type="submit" className="btn-primary" disabled={loading} style={{ justifyContent: 'center', padding: '12px' }}>
              {loading ? 'Verifying Secure Token...' : '🔑 Establish Secure Connection'}
            </button>
          </form>

          <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '16px', fontSize: '11px', color: 'var(--text-muted)', textAlign: 'center', lineHeight: '1.4' }}>
            NSUT DELHI CAPSTONE PROJECT DEMO CREDENTIALS:<br />
            <b>admin1</b>, <b>manager1</b>, <b>operator1</b>, <b>driver1</b><br />
            Password: <b>password123</b>
          </div>

        </div>
      </div>
    );
  }

  // Define sidebar navigation tabs depending on roles
  const getSidebarTabs = () => {
    if (['driver', 'conductor'].includes(user.role)) {
      return ['Driver Portal'];
    }
    
    const tabs = ['Live Map', 'History'];
    
    if (user.role === 'admin' || user.role === 'depot_manager') {
      tabs.push('Scheduling & Roster');
    }
    
    tabs.push('Incident Desk');
    
    if (user.role === 'admin') {
      tabs.push('Notices CMS');
    }
    
    if (user.role === 'admin' || user.role === 'executive') {
      tabs.push('Executive Report');
    }

    // Dynamic test environment feature: allow admin/manager to open Driver Portal on desktop to simulate driver apps!
    if (['admin', 'depot_manager', 'control_operator'].includes(user.role)) {
      tabs.push('Driver Portal (Mock)');
    }

    return tabs;
  };

  const tabs = getSidebarTabs();

  return (
    <div className="app-container">
      
      {/* Sidebar Panel Deck (Hidden on Mobile driver portal or in print layout) */}
      {!['driver', 'conductor'].includes(user.role) && (
        <div className="glass-panel no-print" style={{ width: '250px', background: 'var(--bg-card)', borderRight: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column', height: '100%', borderRadius: 0, border: 'none', borderRight: '1px solid var(--border-color)' }}>
          
          {/* Brand Header */}
          <div style={{ padding: '24px 20px', borderBottom: '1px solid var(--border-color)', display: 'flex', gap: '10px', alignItems: 'center' }}>
            <span style={{ fontSize: '24px' }}>🚌</span>
            <div>
              <h2 style={{ fontSize: '18px', color: 'var(--color-brand)', letterSpacing: '-0.02em' }}>NCRTC Control</h2>
              <span style={{ fontSize: '10px', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>NSUT DELHI</span>
            </div>
          </div>

          {/* User badge */}
          <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>CONNECTED SECURELY AS:</span>
            <div style={{ fontSize: '14px', fontWeight: '700' }}>{user.fullName}</div>
            <span className="badge badge-info" style={{ width: 'fit-content', fontSize: '9px', padding: '1px 6px', marginTop: '2px' }}>
              {user.role.toUpperCase()}
            </span>
          </div>

          {/* Navigation Items */}
          <nav style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '4px', padding: '16px 12px' }}>
            {tabs.map(tab => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                style={{
                  padding: '12px 16px',
                  borderRadius: '8px',
                  border: 'none',
                  background: activeTab === tab ? 'hsla(195, 85%, 50%, 0.1)' : 'transparent',
                  color: activeTab === tab ? 'var(--color-brand)' : 'var(--text-secondary)',
                  textAlign: 'left',
                  cursor: 'pointer',
                  fontWeight: activeTab === tab ? '700' : '500',
                  fontSize: '13px',
                  transition: 'all 0.2s ease',
                  borderLeft: activeTab === tab ? '3px solid var(--color-brand)' : 'none',
                  paddingLeft: activeTab === tab ? '13px' : '16px'
                }}
              >
                {tab === 'Live Map' && '🗺️ '}
                {tab === 'History' && '📈 '}
                {tab === 'Scheduling & Roster' && '📅 '}
                {tab === 'Incident Desk' && '🚨 '}
                {tab === 'Notices CMS' && '📢 '}
                {tab === 'Executive Report' && '📊 '}
                {tab === 'Driver Portal (Mock)' && '📱 '}
                {tab}
              </button>
            ))}
          </nav>

          {/* Logout button */}
          <div style={{ padding: '20px', borderTop: '1px solid var(--border-color)' }}>
            <button className="btn-secondary" onClick={handleLogout} style={{ width: '100%', justifyContent: 'center' }}>
              🔒 Terminate Session
            </button>
          </div>

        </div>
      )}

      {/* Main Workspace content area */}
      <main className="main-content">
        
        {/* Render Active Component based on selection */}
        {activeTab === 'Live Map' && (
          <LiveMap token={token} role={user.role} depotId={user.depotId} />
        )}
        
        {activeTab === 'History' && (
          <HistoryView token={token} />
        )}
        
        {activeTab === 'Scheduling & Roster' && (
          <RosterGrid token={token} user={user} />
        )}
        
        {activeTab === 'Incident Desk' && (
          <IncidentManager 
            token={token} 
            user={user} 
            setActiveTab={setActiveTab} 
            setHistoryVehicleAndDate={setHistoryVehicleAndDate} 
          />
        )}
        
        {activeTab === 'Notices CMS' && (
          <NoticeBoard token={token} user={user} />
        )}
        
        {activeTab === 'Executive Report' && (
          <ExecutiveDashboard token={token} />
        )}

        {/* Mobile App rendering */}
        {['Driver Portal', 'Driver Portal (Mock)'].includes(activeTab) && (
          <DriverPortal 
            token={token} 
            user={user.role === 'driver' ? user : { fullName: 'Simulated Driver Ramesh', role: 'driver', depotId: 'DEP-NOI37' }} 
            onLogout={handleLogout} 
          />
        )}

      </main>

    </div>
  );
}
