import React, { useEffect, useRef, useState } from 'react';

export default function HistoryView({ token }) {
  const mapRef = useRef(null);
  const leafletMapRef = useRef(null);
  const polylineRef = useRef(null);
  const replayMarkerRef = useRef(null);
  const playIntervalRef = useRef(null);

  const [vehicles, setVehicles] = useState([]);
  const [selectedVehicleId, setSelectedVehicleId] = useState('');
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  
  const [pings, setPings] = useState([]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [replaySpeed, setReplaySpeed] = useState(1); // 1x, 2x, 5x, 10x

  // Fetch all vehicles at startup
  useEffect(() => {
    fetchVehicles();
  }, []);

  const fetchVehicles = async () => {
    try {
      const res = await fetch('/api/vehicles', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setVehicles(data);
        if (data.length > 0) {
          setSelectedVehicleId(data[0]._id);
        }
      }
    } catch (err) {
      console.error('Error fetching vehicles:', err);
    }
  };

  // Initialize Map
  useEffect(() => {
    if (!leafletMapRef.current && window.L) {
      const map = window.L.map(mapRef.current).setView([28.5684, 77.3488], 11);
      window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(map);
      leafletMapRef.current = map;
    }
    return () => {
      stopReplay();
      if (leafletMapRef.current) {
        leafletMapRef.current.remove();
        leafletMapRef.current = null;
      }
    };
  }, []);

  // Fetch History Trails
  const loadHistory = async () => {
    if (!selectedVehicleId || !selectedDate) return;
    
    stopReplay();
    setCurrentIndex(0);

    try {
      const res = await fetch(`/api/gps/history?vehicleId=${selectedVehicleId}&date=${selectedDate}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      if (res.ok) {
        const data = await res.json();
        setPings(data);
        
        const map = leafletMapRef.current;
        if (!map || !window.L) return;

        // Clear existing layers
        if (polylineRef.current) polylineRef.current.remove();
        if (replayMarkerRef.current) replayMarkerRef.current.remove();

        if (data.length === 0) {
          alert('No GPS signals found for this vehicle on the selected date.');
          return;
        }

        // Draw track polyline
        const coords = data.map(p => [p.lat, p.lng]);
        const polyline = window.L.polyline(coords, {
          color: 'hsl(195, 85%, 50%)',
          weight: 4,
          opacity: 0.7
        }).addTo(map);
        
        polylineRef.current = polyline;

        // Place custom replay pin at start
        const startPt = coords[0];
        const replayIcon = window.L.divIcon({
          className: 'replay-bus-marker',
          html: `<div class="replay-pin">🚌</div>`,
          iconSize: [28, 28],
          iconAnchor: [14, 14]
        });

        const marker = window.L.marker(startPt, { icon: replayIcon }).addTo(map);
        replayMarkerRef.current = marker;

        map.fitBounds(polyline.getBounds(), { padding: [50, 50] });
      }
    } catch (err) {
      console.error('Error fetching GPS history:', err);
    }
  };

  // Replay animation controller
  useEffect(() => {
    if (isPlaying && pings.length > 0) {
      const delay = 1000 / replaySpeed;
      playIntervalRef.current = setInterval(() => {
        setCurrentIndex(prev => {
          const nextIndex = prev + 1;
          if (nextIndex >= pings.length) {
            stopReplay();
            return prev;
          }
          moveMarker(nextIndex);
          return nextIndex;
        });
      }, delay);
    } else {
      if (playIntervalRef.current) clearInterval(playIntervalRef.current);
    }

    return () => {
      if (playIntervalRef.current) clearInterval(playIntervalRef.current);
    };
  }, [isPlaying, replaySpeed, pings]);

  const moveMarker = (index) => {
    const map = leafletMapRef.current;
    const marker = replayMarkerRef.current;
    if (map && marker && pings[index]) {
      const ping = pings[index];
      marker.setLatLng([ping.lat, ping.lng]);
      
      // Auto center map on moving marker if playing
      map.panTo([ping.lat, ping.lng]);
    }
  };

  const startReplay = () => {
    if (pings.length === 0) return;
    if (currentIndex >= pings.length - 1) {
      setCurrentIndex(0);
      moveMarker(0);
    }
    setIsPlaying(true);
  };

  const stopReplay = () => {
    setIsPlaying(false);
    if (playIntervalRef.current) {
      clearInterval(playIntervalRef.current);
    }
  };

  // Scrubber slide change
  const handleScrubberChange = (e) => {
    const idx = parseInt(e.target.value, 10);
    setCurrentIndex(idx);
    moveMarker(idx);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', gap: '16px' }}>
      
      {/* Controls Header */}
      <div>
        <h2 style={{ fontSize: '24px', fontWeight: '700' }}>GPS Operational Trails</h2>
        <p style={{ color: 'var(--text-secondary)', fontSize: '13px' }}>Scrub, analyze, and replay historical vehicle routes</p>
      </div>

      {/* Settings Grid Panel */}
      <div className="glass-panel" style={{ padding: '16px', display: 'flex', flexWrap: 'wrap', gap: '16px', alignItems: 'flex-end' }}>
        
        <div className="form-group" style={{ margin: 0, minWidth: '200px' }}>
          <label className="form-label">Select Vehicle</label>
          <select 
            className="form-input" 
            value={selectedVehicleId} 
            onChange={(e) => setSelectedVehicleId(e.target.value)}
          >
            {vehicles.map(v => (
              <option key={v._id} value={v._id}>{v.regNo} ({v.status})</option>
            ))}
          </select>
        </div>

        <div className="form-group" style={{ margin: 0, minWidth: '180px' }}>
          <label className="form-label">Select Date</label>
          <input 
            type="date" 
            className="form-input" 
            value={selectedDate} 
            onChange={(e) => setSelectedDate(e.target.value)} 
          />
        </div>

        <button className="btn-primary" onClick={loadHistory} style={{ height: '40px' }}>
          🔍 Query Path
        </button>
      </div>

      {/* Map View & Timeline Scrubber */}
      <div style={{ display: 'flex', flex: 1, flexDirection: 'column', gap: '16px', minHeight: '400px' }}>
        
        <div ref={mapRef} style={{ flex: 1, height: '100%', borderRadius: '12px', border: '1px solid var(--border-color)', minHeight: '380px' }}></div>

        {/* Timeline Playback Scrubber Deck */}
        {pings.length > 0 && (
          <div className="glass-panel" style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            
            {/* Clock and Metrics */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <span style={{ color: 'var(--text-secondary)', fontSize: '12px' }}>DEMO TIME CLOCK</span>
                <p style={{ fontSize: '18px', fontWeight: '700', color: 'var(--color-brand)', fontFamily: 'monospace' }}>
                  🕒 {new Date(pings[currentIndex].ts).toLocaleTimeString()}
                </p>
              </div>

              <div style={{ display: 'flex', gap: '20px' }}>
                <div>
                  <span style={{ color: 'var(--text-secondary)', fontSize: '11px' }}>LAT / LNG</span>
                  <p style={{ fontSize: '13px', fontWeight: '600' }}>{pings[currentIndex].lat.toFixed(5)}, {pings[currentIndex].lng.toFixed(5)}</p>
                </div>
                <div>
                  <span style={{ color: 'var(--text-secondary)', fontSize: '11px' }}>RECORDED SPEED</span>
                  <p style={{ fontSize: '13px', fontWeight: '600', color: 'var(--color-success)' }}>⚡ {pings[currentIndex].speedKmh} km/h</p>
                </div>
              </div>
            </div>

            {/* Slider bar */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <button 
                onClick={isPlaying ? stopReplay : startReplay} 
                className="btn-primary" 
                style={{ padding: '6px 12px', fontSize: '13px', minWidth: '80px', display: 'flex', justifyContent: 'center' }}
              >
                {isPlaying ? '⏸ Pause' : '▶ Play'}
              </button>

              <input 
                type="range" 
                min="0" 
                max={pings.length - 1} 
                value={currentIndex} 
                onChange={handleScrubberChange}
                style={{ flex: 1, accentColor: 'var(--color-brand)', height: '6px', borderRadius: '4px', cursor: 'pointer' }}
              />

              <span style={{ fontSize: '13px', fontWeight: '500', color: 'var(--text-secondary)', minWidth: '60px', textAlign: 'right' }}>
                {currentIndex + 1} / {pings.length}
              </span>
            </div>

            {/* Speed selection pills */}
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center', justifyContent: 'flex-end', borderTop: '1px solid var(--border-color)', paddingTop: '10px' }}>
              <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Replay Speed:</span>
              {[1, 2, 5, 10].map(speed => (
                <button
                  key={speed}
                  onClick={() => setReplaySpeed(speed)}
                  style={{
                    background: replaySpeed === speed ? 'var(--color-brand)' : 'transparent',
                    border: '1px solid var(--border-color)',
                    color: replaySpeed === speed ? '#000' : 'var(--text-primary)',
                    borderRadius: '4px',
                    padding: '2px 8px',
                    fontSize: '11px',
                    cursor: 'pointer',
                    fontWeight: '600'
                  }}
                >
                  {speed}x
                </button>
              ))}
            </div>

          </div>
        )}
      </div>

      <style>{`
        .replay-bus-marker {
          background: transparent;
          border: none;
        }
        .replay-pin {
          width: 28px;
          height: 28px;
          border-radius: 50%;
          background-color: var(--color-brand);
          border: 2px solid white;
          box-shadow: 0 0 10px var(--color-brand);
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 14px;
        }
      `}</style>
    </div>
  );
}
