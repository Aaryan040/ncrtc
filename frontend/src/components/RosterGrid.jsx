import React, { useEffect, useState } from 'react';

export default function RosterGrid({ token, user }) {
  const [drivers, setDrivers] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [routes, setRoutes] = useState([]);
  const [duties, setDuties] = useState([]);
  
  // Weekly grid setup - Monday to Sunday starting from today or standard ISO Mon-Sun
  const daysOfWeek = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  
  // Track date range for columns (Mon-Sun of current week)
  const [weekDates, setWeekDates] = useState([]);
  const [selectedWeekStart, setSelectedWeekStart] = useState('');

  // Drawer / Assign Form Modal State
  const [showDrawer, setShowDrawer] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  
  // Form State
  const [formDriverId, setFormDriverId] = useState('');
  const [formDate, setFormDate] = useState('');
  const [formVehicleId, setFormVehicleId] = useState('');
  const [formRouteId, setFormRouteId] = useState('');
  const [formStartTime, setFormStartTime] = useState('08:00');
  const [formEndTime, setFormEndTime] = useState('16:00');

  useEffect(() => {
    // Determine current Monday as starting point
    const today = new Date();
    const currentDay = today.getDay(); // 0 is Sunday, 1 is Monday
    const diff = today.getDate() - currentDay + (currentDay === 0 ? -6 : 1); // adjust when day is Sunday
    const monday = new Date(today.setDate(diff));
    
    setWeekRange(monday);
  }, []);

  const setWeekRange = (mondayDate) => {
    const dates = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(mondayDate);
      d.setDate(mondayDate.getDate() + i);
      dates.push(d.toISOString().split('T')[0]);
    }
    setWeekDates(dates);
    setSelectedWeekStart(dates[0]);
  };

  useEffect(() => {
    if (selectedWeekStart) {
      fetchRosterData();
    }
  }, [selectedWeekStart]);

  const fetchRosterData = async () => {
    try {
      const vehiclesRes = await fetch('/api/vehicles', { headers: { Authorization: `Bearer ${token}` } });
      const routesRes = await fetch('/api/routes', { headers: { Authorization: `Bearer ${token}` } });
      const dutiesRes = await fetch('/api/duties', { headers: { Authorization: `Bearer ${token}` } });

      const allV = await vehiclesRes.json();
      const allR = await routesRes.json();
      const allD = await dutiesRes.json();

      setVehicles(allV.filter(v => v.status === 'active'));
      setRoutes(allR);
      setDuties(allD);

      const inferredDrivers = [
        { _id: 'driver1_id', fullName: 'Ramesh Yadav (Noida Depot)', username: 'driver1' },
        { _id: 'driver2_id', fullName: 'Suresh Kumar (Noida Depot)', username: 'driver2' },
        { _id: 'driver4_id', fullName: 'Dinesh Prasad (Anand Vihar)', username: 'driver4' },
        { _id: 'driver6_id', fullName: 'Hari Om (Ghaziabad Depot)', username: 'driver6' }
      ];
      
      setDrivers(inferredDrivers);
    } catch (err) {
      console.error('Error fetching roster data:', err);
    }
  };

  // Maps driver usernames to exact database driver IDs from active duties dynamically!
  useEffect(() => {
    if (duties.length > 0) {
      const activeDriversMap = {};
      duties.forEach(d => {
        if (d.driverId && d.driverName) {
          activeDriversMap[d.driverId] = d.driverName;
        }
      });
      
      const mapped = Object.keys(activeDriversMap).map(id => ({
        _id: id,
        fullName: activeDriversMap[id]
      }));

      if (mapped.length > 0) {
        setDrivers(mapped);
      }
    }
  }, [duties]);

  const handleCellClick = (driver, dateIndex) => {
    const date = weekDates[dateIndex];
    setFormDriverId(driver._id);
    setFormDate(date);
    
    // Default form fields
    if (vehicles.length > 0) setFormVehicleId(vehicles[0]._id);
    if (routes.length > 0) setFormRouteId(routes[0]._id);
    setFormStartTime('08:00');
    setFormEndTime('16:00');
    
    setErrorMsg('');
    setSuccessMsg('');
    setShowDrawer(true);
  };

  const handleAssignDuty = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    try {
      const res = await fetch('/api/duties', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          date: formDate,
          vehicleId: formVehicleId,
          driverId: formDriverId,
          routeId: formRouteId,
          startTime: formStartTime,
          endTime: formEndTime
        })
      });

      const data = await res.json();
      if (res.ok) {
        setSuccessMsg('Duty assigned successfully in DRAFT!');
        fetchRosterData();
        setTimeout(() => setShowDrawer(false), 1200);
      } else {
        setErrorMsg(data.message || 'Failed to assign duty. Conflicting assignment.');
      }
    } catch (err) {
      setErrorMsg('Network error. Please try again.');
    }
  };

  const handlePublishAll = async () => {
    setErrorMsg('');
    setSuccessMsg('');
    
    // Find all draft duties for this week
    const draftDuties = duties.filter(d => d.status === 'draft' && weekDates.includes(d.date));
    
    if (draftDuties.length === 0) {
      alert('No draft duties found to publish for this week.');
      return;
    }

    try {
      let publishedCount = 0;
      for (const d of draftDuties) {
        const res = await fetch(`/api/duties/${d._id}/publish`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` }
        });
        if (res.ok) publishedCount++;
      }
      
      alert(`Successfully published ${publishedCount} duty rosters! Drivers notified.`);
      fetchRosterData();
    } catch (err) {
      alert('Error publishing duties.');
    }
  };

  const handleCopyLastWeek = async () => {
    try {
      const res = await fetch('/api/duties/copy-last-week', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ targetStartDate: selectedWeekStart })
      });
      
      const data = await res.json();
      alert(data.message);
      fetchRosterData();
    } catch (err) {
      alert('Failed to copy previous week roster.');
    }
  };

  const getCellDuty = (driverId, date) => {
    return duties.find(d => String(d.driverId) === String(driverId) && d.date === date);
  };

  const adjustWeek = (weeksOffset) => {
    const start = new Date(selectedWeekStart);
    start.setDate(start.getDate() + weeksOffset * 7);
    setWeekRange(start);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', gap: '16px' }}>
      
      {/* Header controls */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h2 style={{ fontSize: '24px', fontWeight: '700' }}>Duty Roster & Scheduling</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '13px' }}>Plan operational shifts, coordinate route frequencies, and verify drivers availability</p>
        </div>

        <div style={{ display: 'flex', gap: '12px' }}>
          <button className="btn-secondary" onClick={handleCopyLastWeek}>
            📋 Copy Last Week
          </button>
          <button className="btn-primary" onClick={handlePublishAll}>
            📢 Publish Week Roster
          </button>
        </div>
      </div>

      {/* Week Selector bar */}
      <div className="glass-panel" style={{ padding: '12px 18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <button className="btn-secondary" style={{ padding: '4px 12px' }} onClick={() => adjustWeek(-1)}>◀ Prev Week</button>
        <span style={{ fontSize: '15px', fontWeight: '700', letterSpacing: '0.02em', color: 'var(--color-brand)' }}>
          WEEK: {selectedWeekStart} to {weekDates[6]}
        </span>
        <button className="btn-secondary" style={{ padding: '4px 12px' }} onClick={() => adjustWeek(1)}>Next Week ▶</button>
      </div>

      {/* Roster Calendar Grid */}
      <div className="glass-panel" style={{ padding: '16px', overflowX: 'auto', flex: 1 }}>
        <table className="roster-grid-table">
          <thead>
            <tr>
              <th style={{ width: '200px', textAlign: 'left' }}>DRIVERS</th>
              {daysOfWeek.map((day, idx) => (
                <th key={day}>
                  {day}
                  <div style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: '400', marginTop: '2px' }}>
                    {weekDates[idx]}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {drivers.map(driver => (
              <tr key={driver._id}>
                <td style={{ textAlign: 'left', fontWeight: '600', background: 'hsla(222, 25%, 15%, 0.4)', borderRight: '2px solid var(--border-color)' }}>
                  👤 {driver.fullName}
                </td>
                {weekDates.map((date, idx) => {
                  const duty = getCellDuty(driver._id, date);
                  return (
                    <td 
                      key={date} 
                      onClick={() => handleCellClick(driver, idx)}
                      style={{
                        position: 'relative',
                        borderLeft: duty ? `4px solid ${
                          duty.status === 'acknowledged' ? 'var(--color-success)' :
                          duty.status === 'published' ? 'var(--color-brand)' : 'var(--text-muted)'
                        }` : '1px solid var(--border-color)'
                      }}
                    >
                      {duty ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px' }}>
                          <span style={{ fontWeight: '700', color: 'var(--text-primary)' }}>🚌 {duty.vehicleRegNo}</span>
                          <span style={{ color: 'var(--text-secondary)', fontWeight: '500' }}>🛣️ {duty.routeCode}</span>
                          <span style={{ fontSize: '10px', color: 'var(--text-muted)' }}>🕒 {duty.startTime}-{duty.endTime}</span>
                          <span className={`badge ${
                            duty.status === 'acknowledged' ? 'badge-success' :
                            duty.status === 'published' ? 'badge-info' : 'badge-warning'
                          }`} style={{ fontSize: '9px', padding: '1px 6px', marginTop: '4px', display: 'inline-block', width: 'fit-content', marginInline: 'auto' }}>
                            {duty.status}
                          </span>
                        </div>
                      ) : (
                        <span className="roster-cell-empty">+ Assign</span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Slide-out Assignment Drawer Panel */}
      {showDrawer && (
        <div style={{ position: 'fixed', top: 0, right: 0, bottom: 0, width: '380px', background: 'var(--bg-main)', borderLeft: '1px solid var(--border-color)', zIndex: 1000, padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px', boxShadow: '-10px 0 30px rgba(0,0,0,0.6)', animation: 'slideIn 0.3s ease' }}>
          
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '14px' }}>
            <h3 style={{ fontSize: '18px', color: 'var(--color-brand)' }}>Assign Roster Shift</h3>
            <button onClick={() => setShowDrawer(false)} style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', fontSize: '20px', cursor: 'pointer' }}>✕</button>
          </div>

          {errorMsg && <div className="badge badge-danger" style={{ padding: '10px', borderRadius: '4px', display: 'block', textTransform: 'none' }}>{errorMsg}</div>}
          {successMsg && <div className="badge badge-success" style={{ padding: '10px', borderRadius: '4px', display: 'block', textTransform: 'none' }}>{successMsg}</div>}

          <form onSubmit={handleAssignDuty} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div className="form-group">
              <label className="form-label">Driver</label>
              <input type="text" className="form-input" disabled value={drivers.find(d => d._id === formDriverId)?.fullName || ''} />
            </div>

            <div className="form-group">
              <label className="form-label">Shift Date</label>
              <input type="text" className="form-input" disabled value={formDate} />
            </div>

            <div className="form-group">
              <label className="form-label">Select Vehicle</label>
              <select className="form-input" value={formVehicleId} onChange={(e) => setFormVehicleId(e.target.value)}>
                {vehicles.map(v => (
                  <option key={v._id} value={v._id}>{v.regNo} ({v.status})</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Select Route</label>
              <select className="form-input" value={formRouteId} onChange={(e) => setFormRouteId(e.target.value)}>
                {routes.map(r => (
                  <option key={r._id} value={r._id}>{r.code} - {r.name}</option>
                ))}
              </select>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div className="form-group">
                <label className="form-label">Start Time</label>
                <input type="time" className="form-input" value={formStartTime} onChange={(e) => setFormStartTime(e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label">End Time</label>
                <input type="time" className="form-input" value={formEndTime} onChange={(e) => setFormEndTime(e.target.value)} />
              </div>
            </div>

            <button type="submit" className="btn-primary" style={{ marginTop: '10px' }}>
              💾 Confirm Assignment
            </button>
          </form>
        </div>
      )}

      <style>{`
        @keyframes slideIn {
          from { transform: translateX(100%); }
          to { transform: translateX(0); }
        }
      `}</style>
    </div>
  );
}
