import React, { useEffect, useState } from 'react';

export default function DriverPortal({ token, user, onLogout }) {
  const [todayDuty, setTodayDuty] = useState(null);
  const [notices, setNotices] = useState([]);
  const [selectedNotice, setSelectedNotice] = useState(null);
  const [panicLoading, setPanicLoading] = useState(false);

  useEffect(() => {
    fetchDriverDuty();
    fetchDriverNotices();
  }, []);

  const fetchDriverDuty = async () => {
    try {
      const res = await fetch('/api/duties', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        // Today's duty will be returned based on driver token filtering on backend
        if (data.length > 0) {
          // Find first duty for today YYYY-MM-DD
          const todayStr = new Date().toISOString().split('T')[0];
          const activeDuty = data.find(d => d.date === todayStr);
          setTodayDuty(activeDuty || null);
        }
      }
    } catch (err) {
      console.error('Error fetching driver duty:', err);
    }
  };

  const fetchDriverNotices = async () => {
    try {
      const res = await fetch('/api/notices', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setNotices(data);
        
        // Find first unread notice to block screen/show as high priority alert!
        const firstUnread = data.find(n => !n.isRead);
        if (firstUnread) {
          setSelectedNotice(firstUnread);
        }
      }
    } catch (err) {
      console.error('Error fetching notices:', err);
    }
  };

  const handleAcknowledgeDuty = async () => {
    if (!todayDuty) return;

    try {
      const res = await fetch(`/api/duties/${todayDuty._id}/acknowledge`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      });

      if (res.ok) {
        alert('Shift duty acknowledged! Safe driving.');
        fetchDriverDuty();
      } else {
        alert('Failed to acknowledge duty.');
      }
    } catch (err) {
      alert('Error.');
    }
  };

  const handleReadNotice = async () => {
    if (!selectedNotice) return;

    try {
      const res = await fetch(`/api/notices/${selectedNotice._id}/read`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      });

      if (res.ok) {
        setSelectedNotice(null);
        fetchDriverNotices();
      }
    } catch (err) {
      console.error('Error reading notice:', err);
    }
  };

  const handleTriggerPanic = async () => {
    const confirm = window.confirm('WARNING: You are triggering an EMERGENCY PANIC ALERT to the central control room. Do you want to proceed?');
    if (!confirm) return;

    setPanicLoading(true);
    
    // Simulate getting mock device coordinates
    const mockLocation = {
      lat: 28.5684 + (Math.random() - 0.5) * 0.02,
      lng: 77.3488 + (Math.random() - 0.5) * 0.02
    };

    try {
      const res = await fetch('/api/incidents/panic', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ location: mockLocation })
      });

      if (res.ok) {
        alert('EMERGENCY PANIC ALERT SUBMITTED! Central dispatcher has been alerted and your GPS coordinate pings are transmitting.');
      } else {
        alert('Failed to submit panic alert.');
      }
    } catch (err) {
      alert('Error connecting to network.');
    } finally {
      setPanicLoading(false);
    }
  };

  return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100%', padding: '10px' }}>
      
      {/* Mobile Device Frame simulator */}
      <div className="glass-panel" style={{ width: '100%', maxWidth: '375px', height: '620px', borderRadius: '30px', border: '6px solid var(--border-color)', display: 'flex', flexDirection: 'column', position: 'relative', overflow: 'hidden', background: '#090a0f', boxShadow: '0 25px 50px rgba(0,0,0,0.8)' }}>
        
        {/* Device Notch Header */}
        <div style={{ background: '#000', height: '24px', display: 'flex', justifyContent: 'space-between', padding: '4px 20px', fontSize: '11px', color: 'var(--text-secondary)' }}>
          <span>NCRTC Link</span>
          <span>12:00 PM</span>
        </div>

        {/* Mobile Header bar */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px', borderBottom: '1px solid var(--border-color)', background: 'var(--bg-card)' }}>
          <div>
            <span style={{ fontSize: '10px', color: 'var(--color-brand)', fontWeight: '700', textTransform: 'uppercase' }}>Driver Portal</span>
            <h4 style={{ fontSize: '15px', color: 'var(--text-primary)' }}>{user.fullName}</h4>
          </div>
          <button onClick={onLogout} style={{ padding: '4px 10px', fontSize: '11px', borderRadius: '4px', background: 'none', border: '1px solid var(--color-danger)', color: 'var(--color-danger)', cursor: 'pointer' }}>
            Logout
          </button>
        </div>

        {/* Mobile Body scrollarea */}
        <div style={{ flex: 1, padding: '16px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          
          {/* Duty shift assignment card */}
          <div className="glass-panel" style={{ padding: '14px', background: 'hsla(222, 25%, 15%, 0.5)' }}>
            <span style={{ fontSize: '11px', color: 'var(--text-secondary)', fontWeight: '600' }}>TODAY'S SHIFT ASSIGNMENT</span>
            
            {todayDuty ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '10px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <div>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>VEHICLE REG NO</div>
                    <div style={{ fontSize: '15px', fontWeight: '700', color: 'var(--color-brand)' }}>🚌 {todayDuty.vehicleRegNo}</div>
                  </div>
                  <div>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>ROUTE CODE</div>
                    <div style={{ fontSize: '15px', fontWeight: '700', color: 'var(--color-brand)' }}>🛣️ {todayDuty.routeCode}</div>
                  </div>
                </div>

                <div>
                  <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>ROUTE NAME</div>
                  <div style={{ fontSize: '13px', fontWeight: '500' }}>{todayDuty.routeName}</div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '4px' }}>
                  <div>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>SCHEDULE TIME</div>
                    <div style={{ fontSize: '13px', fontWeight: '600' }}>🕒 {todayDuty.startTime} - {todayDuty.endTime}</div>
                  </div>
                  
                  {todayDuty.status === 'published' ? (
                    <button onClick={handleAcknowledgeDuty} className="btn-primary" style={{ padding: '6px 14px', fontSize: '12px', boxShadow: 'none' }}>
                      Acknowledge
                    </button>
                  ) : (
                    <span className="badge badge-success">Acknowledged</span>
                  )}
                </div>
              </div>
            ) : (
              <p style={{ color: 'var(--text-secondary)', fontSize: '13px', marginTop: '10px', fontStyle: 'italic' }}>
                No active duty assigned to you for today. Rest well!
              </p>
            )}
          </div>

          {/* Notices Bulletins list for driver */}
          <div className="glass-panel" style={{ padding: '14px', flex: 1, display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <span style={{ fontSize: '11px', color: 'var(--text-secondary)', fontWeight: '600' }}>UNREAD ANNOUNCEMENTS ({notices.filter(n => !n.isRead).length})</span>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', overflowY: 'auto', flex: 1, marginTop: '8px' }}>
              {notices.map(n => (
                <div 
                  key={n._id} 
                  onClick={() => setSelectedNotice(n)}
                  style={{ 
                    padding: '10px', 
                    borderRadius: '8px', 
                    background: n.isRead ? 'transparent' : 'hsla(195, 85%, 50%, 0.05)',
                    border: `1px solid ${n.isRead ? 'var(--border-color)' : 'var(--color-brand)'}`,
                    cursor: 'pointer'
                  }}
                >
                  <div style={{ fontSize: '12px', fontWeight: '700', color: n.isRead ? 'var(--text-secondary)' : 'var(--text-primary)' }}>
                    📢 {n.title}
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', color: 'var(--text-muted)', marginTop: '4px' }}>
                    <span>{new Date(n.publish_at).toLocaleDateString()}</span>
                    <span>{n.isRead ? '✓ Read' : '● New'}</span>
                  </div>
                </div>
              ))}
              {notices.length === 0 && (
                <p style={{ color: 'var(--text-secondary)', fontSize: '12px', fontStyle: 'italic', textAlign: 'center', margin: 'auto 0' }}>
                  No bulletin alerts assigned.
                </p>
              )}
            </div>
          </div>

          {/* Emergency Panic Segment */}
          {todayDuty && todayDuty.status === 'acknowledged' && (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
              <button 
                onClick={handleTriggerPanic} 
                disabled={panicLoading}
                className="pulse-emergency"
                style={{ 
                  width: '90px', 
                  height: '90px', 
                  borderRadius: '50%', 
                  background: 'radial-gradient(circle, var(--color-danger) 0%, hsl(340, 80%, 40%) 100%)', 
                  border: '4px solid white', 
                  boxShadow: '0 0 20px rgba(255,0,0,0.6)', 
                  color: 'white', 
                  fontWeight: '900', 
                  fontSize: '14px', 
                  cursor: 'pointer',
                  outline: 'none',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  userSelect: 'none'
                }}
              >
                {panicLoading ? '🚨...' : 'PANIC'}
              </button>
              <span style={{ fontSize: '10px', color: 'var(--color-danger)', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Tap in case of Accident / Breakdown
              </span>
            </div>
          )}

        </div>

        {/* Notice read Acknowledge Required Block overlay */}
        {selectedNotice && (
          <div style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.95)', zIndex: 100, display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '20px' }}>
            <div className="glass-panel" style={{ padding: '20px', width: '100%', display: 'flex', flexDirection: 'column', gap: '16px', border: '1px solid var(--color-brand)' }}>
              
              <div style={{ textAlign: 'center' }}>
                <span style={{ fontSize: '32px' }}>📢</span>
                <h3 style={{ fontSize: '16px', color: 'var(--color-brand)', marginTop: '8px' }}>IMPORTANT BROADCAST</h3>
                <h4 style={{ fontSize: '14px', marginTop: '4px' }}>{selectedNotice.title}</h4>
              </div>

              <p style={{ background: 'var(--bg-input)', padding: '12px', borderRadius: '6px', fontSize: '12px', lineHeight: '1.4', maxHeight: '180px', overflowY: 'auto' }}>
                {selectedNotice.body}
              </p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <button onClick={handleReadNotice} className="btn-primary" style={{ width: '100%', justifyContent: 'center' }}>
                  ✓ Confirm & Acknowledge
                </button>
                {!selectedNotice.isRead && (
                  <span style={{ fontSize: '9px', color: 'var(--text-muted)', textAlign: 'center' }}>
                    Acknowledgment registers a read receipt to Depot Manager.
                  </span>
                )}
              </div>

            </div>
          </div>
        )}

      </div>

    </div>
  );
}
