import React, { useEffect, useState } from 'react';

export default function IncidentManager({ token, user, setActiveTab, setHistoryVehicleAndDate }) {
  const [incidents, setIncidents] = useState([]);
  const [selectedIncident, setSelectedIncident] = useState(null);
  
  // Filters
  const [filterStatus, setFilterStatus] = useState('');
  const [filterSeverity, setFilterSeverity] = useState('');
  const [filterMineOnly, setFilterMineOnly] = useState(false);

  // Status Action Form State
  const [actionNote, setActionNote] = useState('');
  const [actionStatus, setActionStatus] = useState('');
  const [assigneeId, setAssigneeId] = useState('');
  
  // Users for Assignment dropdown
  const [operatorsAndManagers, setOperatorsAndManagers] = useState([]);

  useEffect(() => {
    fetchIncidents();
    fetchUsersForAssignment();
    
    // Refresh incident list every 10 seconds for real-time panic/updates
    const interval = setInterval(fetchIncidents, 10000);
    return () => clearInterval(interval);
  }, [filterStatus, filterSeverity, filterMineOnly]);

  const fetchIncidents = async () => {
    try {
      let url = `/api/incidents?mineOnly=${filterMineOnly}`;
      if (filterStatus) url += `&status=${filterStatus}`;
      if (filterSeverity) url += `&severity=${filterSeverity}`;
      
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setIncidents(data);
        
        // If an incident was selected, refresh its details too
        if (selectedIncident) {
          const freshDetails = data.find(i => i._id === selectedIncident._id);
          if (freshDetails) {
            setSelectedIncident(freshDetails);
          }
        }
      }
    } catch (err) {
      console.error('Error fetching incidents:', err);
    }
  };

  const fetchUsersForAssignment = async () => {
    // We simulate list of managers/operators who can handle incidents
    // We populate with seeded names for assignment options
    setOperatorsAndManagers([
      { _id: 'admin1_id', fullName: 'Preeti Kumari (Admin)' },
      { _id: 'operator1_id', fullName: 'Vikram Singh (Control Room)' },
      { _id: 'manager1_id', fullName: 'Rajesh Sharma (Noida Manager)' },
      { _id: 'manager2_id', fullName: 'Sanjay Dutt (Anand Vihar Manager)' }
    ]);
  };

  const handleUpdateStatus = async (e) => {
    e.preventDefault();
    if (!actionStatus || !actionNote.trim()) {
      alert('Status and a timeline note are required.');
      return;
    }

    try {
      const res = await fetch(`/api/incidents/${selectedIncident._id}/status`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ status: actionStatus, note: actionNote })
      });

      if (res.ok) {
        setActionNote('');
        setActionStatus('');
        fetchIncidents();
        alert('Incident workflow successfully updated!');
      } else {
        const data = await res.json();
        alert(data.message || 'Status transition failed.');
      }
    } catch (err) {
      alert('Error updating status.');
    }
  };

  const handleAssignIncident = async (e) => {
    e.preventDefault();
    if (!assigneeId || !actionNote.trim()) {
      alert('Assignee and an action note are required.');
      return;
    }

    try {
      const res = await fetch(`/api/incidents/${selectedIncident._id}/assign`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ assignedTo: assigneeId, note: actionNote })
      });

      if (res.ok) {
        setActionNote('');
        setAssigneeId('');
        fetchIncidents();
        alert('Incident successfully assigned.');
      } else {
        const data = await res.json();
        alert(data.message || 'Assignment failed.');
      }
    } catch (err) {
      alert('Error assigning incident.');
    }
  };

  // Triggers redirect to AVLS history view
  const handleJumpToHistory = (vehicleId, dateStr) => {
    if (!vehicleId) return;
    const date = dateStr.split('T')[0]; // Extract YYYY-MM-DD
    
    // Set global parameters in App state, then redirect
    setHistoryVehicleAndDate(vehicleId, date);
    setActiveTab('History');
  };

  // Helper to format counting down SLA timers
  const formatSlaTimer = (remainingMs) => {
    if (remainingMs <= 0) {
      return <span style={{ color: 'var(--color-danger)', fontWeight: '700' }}>⚠️ SLA BREACH</span>;
    }

    const totalSeconds = Math.floor(remainingMs / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);

    return (
      <span style={{ color: 'var(--color-warning)', fontWeight: '600', fontFamily: 'monospace' }}>
        ⏳ {hours}h {minutes}m left
      </span>
    );
  };

  return (
    <div style={{ display: 'flex', gap: '20px', height: '100%' }}>
      
      {/* Incident List Desk (Left Column) */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '16px' }}>
        
        <div>
          <h2 style={{ fontSize: '24px', fontWeight: '700' }}>Incident Management System (IMS)</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '13px' }}>Track, audit, and resolve depot operational alerts and passenger complaints</p>
        </div>

        {/* Filters bar */}
        <div className="glass-panel" style={{ padding: '12px 18px', display: 'flex', flexWrap: 'wrap', gap: '16px', alignItems: 'center' }}>
          
          <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
            <label className="form-label" style={{ margin: 0 }}>Status:</label>
            <select className="form-input" style={{ padding: '4px 10px', width: '130px' }} value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
              <option value="">All</option>
              <option value="Open">Open</option>
              <option value="Acknowledged">Acknowledged</option>
              <option value="In Progress">In Progress</option>
              <option value="Resolved">Resolved</option>
              <option value="Closed">Closed</option>
            </select>
          </div>

          <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
            <label className="form-label" style={{ margin: 0 }}>Severity:</label>
            <select className="form-input" style={{ padding: '4px 10px', width: '100px' }} value={filterSeverity} onChange={(e) => setFilterSeverity(e.target.value)}>
              <option value="">All</option>
              <option value="P1">P1 (Emergency)</option>
              <option value="P2">P2 (High)</option>
              <option value="P3">P3 (Medium)</option>
            </select>
          </div>

          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <input type="checkbox" id="mineOnly" checked={filterMineOnly} onChange={(e) => setFilterMineOnly(e.target.checked)} style={{ width: '16px', height: '16px', cursor: 'pointer' }} />
            <label htmlFor="mineOnly" className="form-label" style={{ margin: 0, cursor: 'pointer' }}>Show Assigned to Me / My Reports</label>
          </div>

        </div>

        {/* Incidents Table list */}
        <div className="glass-panel" style={{ padding: '12px', flex: 1, overflowY: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-secondary)' }}>
                <th style={{ padding: '12px' }}>INCIDENT</th>
                <th style={{ padding: '12px' }}>SEVERITY</th>
                <th style={{ padding: '12px' }}>STATUS</th>
                <th style={{ padding: '12px' }}>VEHICLE</th>
                <th style={{ padding: '12px' }}>SLA TIMER</th>
              </tr>
            </thead>
            <tbody>
              {incidents.map(inc => (
                <tr 
                  key={inc._id} 
                  onClick={() => setSelectedIncident(inc)}
                  className="glass-panel-hover"
                  style={{ 
                    borderBottom: '1px solid var(--border-color)', 
                    cursor: 'pointer',
                    background: selectedIncident?._id === inc._id ? 'var(--bg-card-hover)' : 'transparent',
                    borderLeft: selectedIncident?._id === inc._id ? '4px solid var(--color-brand)' : 'none'
                  }}
                >
                  <td style={{ padding: '14px' }}>
                    <div style={{ fontWeight: '700' }}>{inc.type.toUpperCase()}</div>
                    <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '4px', maxWidth: '280px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {inc.description}
                    </div>
                  </td>
                  <td style={{ padding: '14px' }}>
                    <span className={`badge ${inc.severity === 'P1' ? 'badge-danger' : inc.severity === 'P2' ? 'badge-warning' : 'badge-info'}`}>
                      {inc.severity}
                    </span>
                  </td>
                  <td style={{ padding: '14px' }}>
                    <span className={`badge ${
                      inc.status === 'Resolved' || inc.status === 'Closed' ? 'badge-success' :
                      inc.status === 'Open' ? 'badge-danger' : 'badge-warning'
                    }`}>
                      {inc.status}
                    </span>
                  </td>
                  <td style={{ padding: '14px', fontWeight: '600' }}>🚌 {inc.vehicleRegNo}</td>
                  <td style={{ padding: '14px' }}>
                    {inc.status === 'Resolved' || inc.status === 'Closed' ? (
                      <span style={{ color: 'var(--color-success)', fontWeight: '600' }}>✅ Cleared</span>
                    ) : (
                      formatSlaTimer(inc.slaRemainingMs)
                    )}
                  </td>
                </tr>
              ))}
              {incidents.length === 0 && (
                <tr>
                  <td colSpan="5" style={{ textAlign: 'center', padding: '40px', color: 'var(--text-secondary)', fontStyle: 'italic' }}>
                    No operational incidents logged matching active filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

      </div>

      {/* Incident Details & Workflow Operations Panel (Right Column) */}
      {selectedIncident ? (
        <div className="glass-panel" style={{ width: '420px', padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px', overflowY: 'auto' }}>
          
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '14px' }}>
            <h3 style={{ color: 'var(--color-brand)', fontSize: '18px' }}>Incident Audit Log</h3>
            <button onClick={() => setSelectedIncident(null)} style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', fontSize: '18px', cursor: 'pointer' }}>✕</button>
          </div>

          {/* Details segment */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Type: <b>{selectedIncident.type.toUpperCase()}</b></span>
              <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Depot: <b>{selectedIncident.depotName}</b></span>
            </div>
            <p style={{ background: 'var(--bg-input)', padding: '12px', borderRadius: '6px', fontSize: '13px', lineHeight: '1.5' }}>
              {selectedIncident.description}
            </p>
            {selectedIncident.vehicleId && (
              <button 
                className="btn-secondary" 
                style={{ padding: '6px 12px', fontSize: '12px', alignSelf: 'flex-start', marginTop: '6px' }}
                onClick={() => handleJumpToHistory(selectedIncident.vehicleId, selectedIncident.createdAt)}
              >
                🗺️ Show Vehicle Path during Alert
              </button>
            )}
          </div>

          <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '14px' }}>
            <span className="form-label" style={{ fontSize: '11px' }}>Assigned Incident Manager</span>
            <p style={{ fontSize: '14px', fontWeight: '600', marginTop: '4px' }}>👤 {selectedIncident.assignedToName}</p>
          </div>

          {/* Incident Timeline Audit Log */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <span className="form-label" style={{ fontSize: '11px' }}>Workflow History</span>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', maxHeight: '200px', overflowY: 'auto', paddingLeft: '6px', borderLeft: '2px dashed var(--border-color)' }}>
              {(selectedIncident.events || []).map((ev, index) => (
                <div key={index} style={{ position: 'relative', fontSize: '12px' }}>
                  <div style={{ position: 'absolute', left: '-12px', top: '4px', width: '8px', height: '8px', borderRadius: '50%', background: 'var(--color-brand)' }}></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)', fontSize: '10px' }}>
                    <span><b>{ev.actorName}</b></span>
                    <span>{new Date(ev.ts).toLocaleTimeString()}</span>
                  </div>
                  {ev.fromStatus && ev.toStatus && (
                    <div style={{ margin: '2px 0', fontSize: '11px' }}>
                      <span className="badge badge-info" style={{ fontSize: '8px', padding: '0px 4px' }}>{ev.fromStatus}</span> ➔ <span className="badge badge-success" style={{ fontSize: '8px', padding: '0px 4px' }}>{ev.toStatus}</span>
                    </div>
                  )}
                  <p style={{ color: 'var(--text-primary)', marginTop: '2px', fontStyle: 'italic' }}>"{ev.note}"</p>
                </div>
              ))}
            </div>
          </div>

          {/* Workflow Action forms (Only for operator/manager/admin) */}
          {['admin', 'control_operator', 'depot_manager'].includes(user.role) && (
            <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              
              {/* Form 1: Assign to Staff */}
              <form onSubmit={handleAssignIncident} style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <span className="form-label" style={{ fontSize: '11px' }}>Assign incident handler</span>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <select 
                    className="form-input" 
                    style={{ flex: 1, padding: '6px 10px', fontSize: '12px' }}
                    value={assigneeId}
                    onChange={(e) => setAssigneeId(e.target.value)}
                  >
                    <option value="">Select Assignee</option>
                    {operatorsAndManagers.map(op => (
                      <option key={op._id} value={op._id}>{op.fullName}</option>
                    ))}
                  </select>
                  <button type="submit" className="btn-secondary" style={{ padding: '6px 12px', fontSize: '12px' }}>Assign</button>
                </div>
              </form>

              {/* Form 2: Promote Status */}
              <form onSubmit={handleUpdateStatus} style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <span className="form-label" style={{ fontSize: '11px' }}>Promote operational status</span>
                
                <select 
                  className="form-input" 
                  style={{ padding: '6px 10px', fontSize: '12px' }}
                  value={actionStatus}
                  onChange={(e) => setActionStatus(e.target.value)}
                >
                  <option value="">Select Status Transition</option>
                  <option value="Acknowledged">Acknowledge</option>
                  <option value="In Progress">Move to In Progress</option>
                  <option value="Resolved">Resolve (Clears Alert)</option>
                  <option value="Closed">Close Case</option>
                </select>

                <textarea 
                  className="form-input" 
                  placeholder="Mandatory action audit note..." 
                  style={{ height: '50px', fontSize: '12px', resize: 'none' }}
                  value={actionNote}
                  onChange={(e) => setActionNote(e.target.value)}
                />

                <button type="submit" className="btn-primary" style={{ padding: '8px 12px', fontSize: '12px', width: 'fit-content' }}>
                  ⚙️ Update Workflow Status
                </button>
              </form>

            </div>
          )}

        </div>
      ) : (
        <div className="glass-panel" style={{ width: '420px', padding: '40px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: 'var(--text-secondary)', textAlign: 'center' }}>
          <div style={{ fontSize: '48px', marginBottom: '16px' }}>🚨</div>
          <h3>Select an Incident</h3>
          <p style={{ fontSize: '13px', marginTop: '6px' }}>Click any logged incident from the operational desk list to view live audits, timelines, SLA remaining metrics, and access history workflows.</p>
        </div>
      )}

    </div>
  );
}
