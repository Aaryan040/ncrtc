import React, { useEffect, useState } from 'react';

export default function NoticeBoard({ token, user }) {
  const [notices, setNotices] = useState([]);
  const [selectedNotice, setSelectedNotice] = useState(null);
  const [receipts, setReceipts] = useState([]);
  const [depots, setDepots] = useState([]);

  // Create Form State
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [targetType, setTargetType] = useState('all'); // all, depot, role
  const [targetDepotId, setTargetDepotId] = useState('');
  const [targetRole, setTargetRole] = useState('driver');
  
  const [showCreateForm, setShowCreateForm] = useState(false);

  useEffect(() => {
    fetchNotices();
    fetchDepots();
  }, []);

  const fetchNotices = async () => {
    try {
      const res = await fetch('/api/notices', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setNotices(data);
      }
    } catch (err) {
      console.error('Error fetching notices:', err);
    }
  };

  const fetchDepots = async () => {
    try {
      const res = await fetch('/api/depots', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setDepots(data);
        if (data.length > 0) setTargetDepotId(data[0]._id);
      }
    } catch (err) {
      console.error('Error fetching depots:', err);
    }
  };

  const handleSelectNotice = async (notice) => {
    setSelectedNotice(notice);
    setReceipts([]);
    
    try {
      const res = await fetch(`/api/notices/${notice._id}/receipts`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setReceipts(data.receipts || []);
      }
    } catch (err) {
      console.error('Error fetching read receipts:', err);
    }
  };

  const handleCreateNotice = async (e) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) {
      alert('Title and body content are required.');
      return;
    }

    const audience = {
      allDrivers: targetType === 'all',
      depotId: targetType === 'depot' ? targetDepotId : null,
      role: targetType === 'role' ? targetRole : null
    };

    try {
      const res = await fetch('/api/notices', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ title, body, audience })
      });

      if (res.ok) {
        setTitle('');
        setBody('');
        setShowCreateForm(false);
        fetchNotices();
        alert('Notice successfully published to fleet drivers!');
      } else {
        alert('Failed to publish notice.');
      }
    } catch (err) {
      alert('Network error.');
    }
  };

  return (
    <div style={{ display: 'flex', gap: '20px', height: '100%' }}>
      
      {/* Notices Feed CMS (Left Column) */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '16px' }}>
        
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h2 style={{ fontSize: '24px', fontWeight: '700' }}>Notices & Fleet Bulletins</h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: '13px' }}>Publish administrative bulletins, announcements, and track driver read receipts</p>
          </div>

          {user.role === 'admin' && (
            <button className="btn-primary" onClick={() => setShowCreateForm(!showCreateForm)}>
              {showCreateForm ? '◀ View Notice List' : '📝 Compose Bulletin'}
            </button>
          )}
        </div>

        {showCreateForm ? (
          /* Composer Form */
          <div className="glass-panel" style={{ padding: '24px' }}>
            <h3 style={{ marginBottom: '16px', color: 'var(--color-brand)' }}>Compose Bulletin</h3>
            <form onSubmit={handleCreateNotice} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              
              <div className="form-group">
                <label className="form-label">Bulletin Title</label>
                <input 
                  type="text" 
                  className="form-input" 
                  placeholder="E.g. Heat Wave Warning / Maintenance Notice"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Audience targeting rules</label>
                <select className="form-input" value={targetType} onChange={(e) => setTargetType(e.target.value)}>
                  <option value="all">All Fleet Drivers</option>
                  <option value="depot">Specific Depot Crews</option>
                  <option value="role">Specific Operational Role</option>
                </select>
              </div>

              {targetType === 'depot' && (
                <div className="form-group">
                  <label className="form-label">Target Depot</label>
                  <select className="form-input" value={targetDepotId} onChange={(e) => setTargetDepotId(e.target.value)}>
                    {depots.map(d => (
                      <option key={d._id} value={d._id}>{d.name}</option>
                    ))}
                  </select>
                </div>
              )}

              {targetType === 'role' && (
                <div className="form-group">
                  <label className="form-label">Target Role</label>
                  <select className="form-input" value={targetRole} onChange={(e) => setTargetRole(e.target.value)}>
                    <option value="driver">Driver</option>
                    <option value="conductor">Conductor</option>
                    <option value="depot_manager">Depot Manager</option>
                  </select>
                </div>
              )}

              <div className="form-group">
                <label className="form-label">Notice Body Content (Plain Text)</label>
                <textarea 
                  className="form-input" 
                  placeholder="Write clear, operational instructions..."
                  style={{ height: '150px', resize: 'vertical' }}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                />
              </div>

              <button type="submit" className="btn-primary" style={{ width: 'fit-content' }}>
                📢 Broadcast & Publish Notice
              </button>
            </form>
          </div>
        ) : (
          /* List Feed view */
          <div className="glass-panel" style={{ padding: '12px', flex: 1, overflowY: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-secondary)' }}>
                  <th style={{ padding: '12px' }}>BULLETIN TITLE</th>
                  <th style={{ padding: '12px' }}>TARGET AUDIENCE</th>
                  <th style={{ padding: '12px' }}>PUBLISHED DATE</th>
                  <th style={{ padding: '12px' }}>READ RECEIPTS</th>
                </tr>
              </thead>
              <tbody>
                {notices.map(n => (
                  <tr 
                    key={n._id} 
                    onClick={() => handleSelectNotice(n)}
                    className="glass-panel-hover"
                    style={{ 
                      borderBottom: '1px solid var(--border-color)', 
                      cursor: 'pointer',
                      background: selectedNotice?._id === n._id ? 'var(--bg-card-hover)' : 'transparent',
                      borderLeft: selectedNotice?._id === n._id ? '4px solid var(--color-brand)' : 'none'
                    }}
                  >
                    <td style={{ padding: '14px', fontWeight: '700' }}>
                      📢 {n.title}
                    </td>
                    <td style={{ padding: '14px' }}>
                      <span className="badge badge-info">
                        {n.audience_json?.allDrivers ? 'All Drivers' : 
                         n.audience_json?.depotId ? 'Specific Depot' : 'Role Restricted'}
                      </span>
                    </td>
                    <td style={{ padding: '14px', color: 'var(--text-secondary)', fontSize: '13px' }}>
                      {new Date(n.publish_at).toLocaleDateString()}
                    </td>
                    <td style={{ padding: '14px', fontWeight: '600', color: 'var(--color-brand)' }}>
                      👥 {n.readCount || 0} read
                    </td>
                  </tr>
                ))}
                {notices.length === 0 && (
                  <tr>
                    <td colSpan="4" style={{ textAlign: 'center', padding: '40px', color: 'var(--text-secondary)', fontStyle: 'italic' }}>
                      No published announcements logged.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

      </div>

      {/* Read Receipts Auditor panel (Right Column) */}
      {selectedNotice ? (
        <div className="glass-panel" style={{ width: '380px', padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px', overflowY: 'auto' }}>
          
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '14px' }}>
            <h3 style={{ color: 'var(--color-brand)', fontSize: '18px' }}>Auditor Read Receipts</h3>
            <button onClick={() => setSelectedNotice(null)} style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', fontSize: '18px', cursor: 'pointer' }}>✕</button>
          </div>

          <div>
            <h4 style={{ fontSize: '15px' }}>{selectedNotice.title}</h4>
            <p style={{ background: 'var(--bg-input)', padding: '10px', borderRadius: '6px', fontSize: '12px', color: 'var(--text-secondary)', marginTop: '8px', lineHeight: '1.4' }}>
              {selectedNotice.body}
            </p>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', borderTop: '1px solid var(--border-color)', paddingTop: '16px' }}>
            <span className="form-label" style={{ fontSize: '11px' }}>Driver Acknowledgment list</span>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '250px', overflowY: 'auto' }}>
              {receipts.map((rec, idx) => (
                <div 
                  key={idx} 
                  style={{ 
                    display: 'flex', 
                    justifyContent: 'space-between', 
                    alignItems: 'center', 
                    padding: '8px 12px', 
                    background: 'hsla(222, 25%, 15%, 0.4)', 
                    borderRadius: '6px',
                    borderLeft: `3px solid ${rec.read ? 'var(--color-success)' : 'var(--color-danger)'}`
                  }}
                >
                  <div>
                    <div style={{ fontSize: '12px', fontWeight: '700' }}>{rec.fullName}</div>
                    <div style={{ fontSize: '10px', color: 'var(--text-secondary)' }}>@{rec.username}</div>
                  </div>
                  
                  {rec.read ? (
                    <div style={{ textAlign: 'right' }}>
                      <span className="badge badge-success" style={{ fontSize: '9px', padding: '1px 6px' }}>READ</span>
                      <div style={{ fontSize: '9px', color: 'var(--text-muted)', marginTop: '2px' }}>{new Date(rec.readAt).toLocaleTimeString()}</div>
                    </div>
                  ) : (
                    <span className="badge badge-danger" style={{ fontSize: '9px', padding: '1px 6px' }}>UNREAD</span>
                  )}
                </div>
              ))}
              {receipts.length === 0 && (
                <p style={{ color: 'var(--text-secondary)', fontSize: '12px', fontStyle: 'italic', textAlign: 'center' }}>
                  Calculating receipt roster weights...
                </p>
              )}
            </div>

          </div>

        </div>
      ) : (
        <div className="glass-panel" style={{ width: '380px', padding: '40px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: 'var(--text-secondary)', textAlign: 'center' }}>
          <div style={{ fontSize: '48px', marginBottom: '16px' }}>📋</div>
          <h3>Select a Notice</h3>
          <p style={{ fontSize: '13px', marginTop: '6px' }}>Click any notice bulletin from the central feed to view body contents and audit individual driver read receipt metrics.</p>
        </div>
      )}

    </div>
  );
}
