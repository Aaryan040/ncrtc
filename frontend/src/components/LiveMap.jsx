import React, { useEffect, useRef, useState } from 'react';

export default function LiveMap({ token, role, depotId }) {
  const mapRef = useRef(null);
  const leafletMapInstance = useRef(null);
  const markersRef = useRef({});
  const polygonsRef = useRef([]);
  const pathPolylineRef = useRef(null);
  
  const [activeVehicles, setActiveVehicles] = useState([]);
  const [depots, setDepots] = useState([]);
  const [selectedVehicle, setSelectedVehicle] = useState(null);
  const [selectedVehiclePath, setSelectedVehiclePath] = useState([]);
  const [activeBreaches, setActiveBreaches] = useState([]);
  const [selectedDepotFilter, setSelectedDepotFilter] = useState('');

  // 1. Fetch Depots and Active Vehicles
  useEffect(() => {
    fetchDepots();
    fetchLiveGps();

    // Set up polling interval every 5 seconds
    const interval = setInterval(fetchLiveGps, 5000);
    return () => clearInterval(interval);
  }, [selectedDepotFilter]);

  const fetchDepots = async () => {
    try {
      const res = await fetch('/api/depots', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setDepots(data);
      }
    } catch (err) {
      console.error('Error fetching depots:', err);
    }
  };

  const fetchLiveGps = async () => {
    try {
      const res = await fetch('/api/gps/live', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        let data = await res.json();
        
        // Filter by Depot dropdown if selected
        if (selectedDepotFilter) {
          data = data.filter(v => String(v.depotId) === String(selectedDepotFilter));
        }

        setActiveVehicles(data);

        // Check for geofence breaches in vehicles
        const resVehicles = await fetch('/api/vehicles', {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (resVehicles.ok) {
          const allV = await resVehicles.json();
          const breached = allV.filter(v => v.geofenceBreach);
          setActiveBreaches(breached);
        }
      }
    } catch (err) {
      console.error('Error fetching live GPS:', err);
    }
  };

  // 2. Initialize Leaflet Map Instance once
  useEffect(() => {
    if (!leafletMapInstance.current && window.L) {
      // Create map
      const map = window.L.map(mapRef.current).setView([28.5684, 77.3488], 11);
      
      // Load OpenStreetMap dark-style or standard tiles
      window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '© OpenStreetMap contributors'
      }).addTo(map);

      leafletMapInstance.current = map;
    }
    
    return () => {
      // Clean up map on unmount
      if (leafletMapInstance.current) {
        leafletMapInstance.current.remove();
        leafletMapInstance.current = null;
      }
    };
  }, []);

  // 3. Draw Depot Geofence Polygons
  useEffect(() => {
    const map = leafletMapInstance.current;
    if (!map || !window.L || depots.length === 0) return;

    // Clear old polygons
    polygonsRef.current.forEach(p => p.remove());
    polygonsRef.current = [];

    depots.forEach(depot => {
      if (depot.polygon_geojson && depot.polygon_geojson.coordinates) {
        const poly = window.L.polygon(depot.polygon_geojson.coordinates, {
          color: 'hsl(195, 85%, 50%)',
          fillColor: 'hsl(195, 85%, 50%)',
          fillOpacity: 0.1,
          weight: 1.5,
          dashArray: '4, 4'
        }).addTo(map);
        
        poly.bindTooltip(depot.name, { sticky: true, className: 'depot-map-tooltip' });
        polygonsRef.current.push(poly);
      }
    });
  }, [depots]);

  // 4. Update Vehicle Markers Dynamically
  useEffect(() => {
    const map = leafletMapInstance.current;
    if (!map || !window.L) return;

    // Build map of current IDs for reference
    const currentVehicleIds = activeVehicles.map(v => v.vehicleId);

    // Remove markers that are no longer active
    Object.keys(markersRef.current).forEach(id => {
      if (!currentVehicleIds.includes(id)) {
        markersRef.current[id].remove();
        delete markersRef.current[id];
      }
    });

    // Create or update remaining markers
    activeVehicles.forEach(vehicle => {
      const latLng = [vehicle.lat, vehicle.lng];
      const isPanic = activeBreaches.some(b => String(b._id) === String(vehicle.vehicleId)) || vehicle.speedKmh > 80;

      // Color coding marker classes based on state
      let colorClass = 'marker-green'; // On-time / Active
      if (vehicle.speedKmh === 0) {
        colorClass = 'marker-grey'; // Idle
      }
      if (vehicle.geofenceBreach) {
        colorClass = 'marker-amber'; // Geofence breach warning
      }
      if (isPanic) {
        colorClass = 'marker-red pulse-emergency'; // Emergency Panic Red
      }

      const customIcon = window.L.divIcon({
        className: 'custom-bus-marker',
        html: `<div class="marker-pin ${colorClass}">🚌</div>`,
        iconSize: [30, 30],
        iconAnchor: [15, 30]
      });

      if (markersRef.current[vehicle.vehicleId]) {
        // Update position and icon
        markersRef.current[vehicle.vehicleId].setLatLng(latLng);
        markersRef.current[vehicle.vehicleId].setIcon(customIcon);
      } else {
        // Create new marker
        const marker = window.L.marker(latLng, { icon: customIcon })
          .addTo(map)
          .on('click', () => handleVehicleClick(vehicle));

        markersRef.current[vehicle.vehicleId] = marker;
      }

      // Dynamic tooltip
      markersRef.current[vehicle.vehicleId].bindTooltip(
        `<b>${vehicle.regNo}</b><br>Speed: ${vehicle.speedKmh} km/h<br>${vehicle.routeCode}`,
        { direction: 'top', offset: [0, -25] }
      );
    });
  }, [activeVehicles, activeBreaches]);

  // 5. Drawing 30-Minute historical track on selection
  const handleVehicleClick = async (vehicle) => {
    setSelectedVehicle(vehicle);
    
    // Draw 30 mins path (using today's timestamp query)
    try {
      const todayStr = new Date().toISOString().split('T')[0];
      const res = await fetch(`/api/gps/history?vehicleId=${vehicle.vehicleId}&date=${todayStr}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const historyData = await res.json();
        setSelectedVehiclePath(historyData);

        const map = leafletMapInstance.current;
        if (map && window.L) {
          // Clear old polyline
          if (pathPolylineRef.current) {
            pathPolylineRef.current.remove();
          }

          if (historyData.length > 1) {
            const coords = historyData.map(p => [p.lat, p.lng]);
            const polyline = window.L.polyline(coords, {
              color: 'hsl(195, 85%, 50%)',
              weight: 4,
              opacity: 0.85,
              glow: true
            }).addTo(map);
            
            pathPolylineRef.current = polyline;
            map.fitBounds(polyline.getBounds(), { padding: [50, 50] });
          }
        }
      }
    } catch (err) {
      console.error('Error drawing selected path:', err);
    }
  };

  const closeSidePanel = () => {
    setSelectedVehicle(null);
    setSelectedVehiclePath([]);
    if (pathPolylineRef.current) {
      pathPolylineRef.current.remove();
      pathPolylineRef.current = null;
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', gap: '16px' }}>
      
      {/* Geofence Breach Banner Alert */}
      {activeBreaches.length > 0 && (
        <div className="glass-panel pulse-emergency" style={{ borderLeft: '5px solid var(--color-danger)', padding: '12px 18px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderRadius: '8px' }}>
          <div>
            <h4 style={{ color: 'var(--color-danger)', fontSize: '15px', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.05em' }}>⚠️ GEOFENCE BREACH ALERT DETECTED</h4>
            <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '2px' }}>
              Vehicle <b>{activeBreaches.map(b => b.regNo).join(', ')}</b> currently operating outside authorized depot polygon parameters.
            </p>
          </div>
          <span className="badge badge-danger">High Priority</span>
        </div>
      )}

      {/* Header controls */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h2 style={{ fontSize: '24px', fontWeight: '700' }}>AVLS Control Deck</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '13px' }}>Real-time GPS vehicle location & geofence telemetry feeds</p>
        </div>

        {/* Depot Filter Dropdown */}
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <label className="form-label" style={{ margin: 0 }}>Depot Filter:</label>
          <select 
            className="form-input" 
            style={{ width: '180px', padding: '6px 12px' }}
            value={selectedDepotFilter}
            onChange={(e) => setSelectedDepotFilter(e.target.value)}
          >
            <option value="">All Depots</option>
            {depots.map(d => (
              <option key={d._id} value={d._id}>{d.name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Map Layout container */}
      <div style={{ display: 'flex', flex: 1, gap: '16px', minHeight: '450px', position: 'relative' }}>
        
        {/* Map View Div */}
        <div ref={mapRef} style={{ flex: 1, height: '100%', borderRadius: '12px', minHeight: '450px', border: '1px solid var(--border-color)', overflow: 'hidden' }}></div>

        {/* Selected Vehicle Info Drawer */}
        {selectedVehicle && (
          <div className="glass-panel" style={{ width: '320px', padding: '20px', display: 'flex', flexDirection: 'column', gap: '18px', zIndex: 10, animation: 'fadeIn 0.2s ease-in-out' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '10px' }}>
              <h3 style={{ color: 'var(--color-brand)', fontSize: '18px' }}>{selectedVehicle.regNo}</h3>
              <button 
                onClick={closeSidePanel} 
                style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', fontSize: '18px', cursor: 'pointer' }}
              >
                ✕
              </button>
            </div>

            <div>
              <label className="form-label" style={{ fontSize: '11px' }}>Current Driver</label>
              <p style={{ fontSize: '15px', fontWeight: '600' }}>👤 {selectedVehicle.driverName}</p>
            </div>

            <div>
              <label className="form-label" style={{ fontSize: '11px' }}>Assigned Route</label>
              <p style={{ fontSize: '14px', fontWeight: '500' }}>🛣️ {selectedVehicle.routeCode} - {selectedVehicle.routeName}</p>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <div>
                <label className="form-label" style={{ fontSize: '11px' }}>Current Speed</label>
                <p style={{ fontSize: '16px', fontWeight: '700', color: selectedVehicle.speedKmh > 75 ? 'var(--color-danger)' : 'var(--color-success)' }}>
                  ⚡ {selectedVehicle.speedKmh} km/h
                </p>
              </div>
              <div>
                <label className="form-label" style={{ fontSize: '11px' }}>Ignition</label>
                <span className={`badge ${selectedVehicle.ignitionOn ? 'badge-success' : 'badge-warning'}`}>
                  {selectedVehicle.ignitionOn ? 'ON' : 'OFF'}
                </span>
              </div>
            </div>

            <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '12px' }}>
              <label className="form-label" style={{ fontSize: '11px' }}>Telemetry Path</label>
              <p style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                Drawing last 30 minutes of GPS pings ({selectedVehiclePath.length} signals recorded today).
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Map styling elements embedded locally */}
      <style>{`
        .custom-bus-marker {
          background: transparent;
          border: none;
        }
        .marker-pin {
          width: 32px;
          height: 32px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 16px;
          border: 2px solid white;
          box-shadow: 0 4px 10px rgba(0,0,0,0.5);
          transition: all 0.25s ease;
        }
        .marker-green { background-color: var(--color-success) !important; }
        .marker-amber { background-color: var(--color-warning) !important; }
        .marker-grey  { background-color: var(--text-muted) !important; }
        .marker-red   { background-color: var(--color-danger) !important; }
        .depot-map-tooltip {
          background: var(--bg-card) !important;
          border: 1px solid var(--border-color) !important;
          color: var(--text-primary) !important;
          border-radius: 4px;
          font-family: var(--font-header) !important;
          font-size: 11px;
        }
      `}</style>
    </div>
  );
}
