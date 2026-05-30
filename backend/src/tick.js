const db = require('./db/db');

// Ray-casting Point-in-Polygon (PIP) Algorithm
function isPointInPolygon(lat, lng, polygonCoords) {
  if (!polygonCoords || !Array.isArray(polygonCoords) || polygonCoords.length === 0) {
    return true; // Default to inside if no polygon defined
  }
  
  let inside = false;
  const x = lat;
  const y = lng;
  
  for (let i = 0, j = polygonCoords.length - 1; i < polygonCoords.length; j = i++) {
    const xi = polygonCoords[i][0];
    const yi = polygonCoords[i][1];
    const xj = polygonCoords[j][0];
    const yj = polygonCoords[j][1];
    
    const intersect = ((yi > y) !== (yj > y)) &&
                      (x < (xj - xi) * (y - yi) / (yj - yi) + xi);
    if (intersect) inside = !inside;
  }
  
  return inside;
}

// Generate intermediate coordinates between stops for smooth transition
function getRoutePathCoordinates(stops) {
  if (!stops || stops.length === 0) return [];
  
  const path = [];
  const stepsPerSegment = 10;

  for (let i = 0; i < stops.length - 1; i++) {
    const s1 = stops[i];
    const s2 = stops[i + 1];
    
    for (let step = 0; step < stepsPerSegment; step++) {
      const ratio = step / stepsPerSegment;
      path.push({
        lat: s1.lat + (s2.lat - s1.lat) * ratio,
        lng: s1.lng + (s2.lng - s1.lng) * ratio
      });
    }
  }
  
  // Add final stop coordinate
  const lastStop = stops[stops.length - 1];
  path.push({ lat: lastStop.lat, lng: lastStop.lng });
  
  return path;
}

async function runGpsTick() {
  try {
    const todayStr = new Date().toISOString().split('T')[0];
    const currentTimeStr = new Date().toTimeString().split(' ')[0].substring(0, 5); // HH:MM
    
    // 1. Get today's duties
    const duties = await db.Duties.find({ date: todayStr });
    
    // 2. Fetch all vehicles to check geofence breaches for idle/parked buses
    const vehicles = await db.Vehicles.find();
    
    for (const vehicle of vehicles) {
      // Find duty for this vehicle today
      const duty = duties.find(d => String(d.vehicleId) === String(vehicle._id));
      const depot = await db.Depots.findById(vehicle.depotId);
      
      const isShiftActive = duty && 
                            duty.status === 'acknowledged' && 
                            currentTimeStr >= duty.startTime && 
                            currentTimeStr <= duty.endTime;

      let newPing = null;

      if (isShiftActive) {
        // Vehicle is driving along its route
        const route = await db.Routes.findById(duty.routeId);
        if (!route || !route.stops || route.stops.length === 0) continue;

        const pathCoords = getRoutePathCoordinates(route.stops);
        if (pathCoords.length === 0) continue;

        // Fetch how many pings this vehicle has generated today
        const existingPings = await db.GpsPings.find({ vehicleId: vehicle._id });
        const todayPingsCount = existingPings.filter(p => p.ts.startsWith(todayStr)).length;

        // Calculate next coordinate index sequentially (loops back smoothly once trip completes)
        const nextCoordIndex = todayPingsCount % pathCoords.length;
        const currentCoord = pathCoords[nextCoordIndex];

        // Is the bus outside the depot? (Almost always true while driving route)
        // If it should be inside the depot (before start/after end) but is outside, geofence raises
        // But while active, we simulate realistic speeds (30 - 55 km/h)
        const speed = Math.floor(25 + Math.random() * 30);
        
        newPing = await db.GpsPings.create({
          vehicleId: vehicle._id,
          ts: new Date().toISOString(),
          lat: currentCoord.lat,
          lng: currentCoord.lng,
          speedKmh: speed,
          ignitionOn: true
        });

      } else {
        // Vehicle is idle (not on shift). Let's check if it is parked correctly inside its depot.
        // We'll fetch its latest ping. If no ping exists, we simulate one at the depot center.
        const pings = await db.GpsPings.find({ vehicleId: vehicle._id });
        pings.sort((a, b) => new Date(b.ts) - new Date(a.ts));
        const lastPing = pings[0];

        let lat = depot ? depot.location_lat : 28.5684;
        let lng = depot ? depot.location_lng : 77.3488;

        if (lastPing) {
          lat = lastPing.lat;
          lng = lastPing.lng;
        }

        // Check if parked vehicle is outside depot boundaries (Geofence Breach!)
        let isInside = true;
        if (depot && depot.polygon_geojson && depot.polygon_geojson.coordinates) {
          isInside = isPointInPolygon(lat, lng, depot.polygon_geojson.coordinates);
        }

        // To make the demo interesting, let's intentionally simulate a geofence breach 
        // for "UP 16AT 2024" (which is in maintenance status) by placing it slightly outside 
        // Noida Depot coordinates, so it triggers the alert banner dynamically!
        if (vehicle.regNo === 'UP 16AT 2024') {
          lat = 28.5900; // slightly north-east of Noida Sec-37 depot polygon bounds
          lng = 77.3700;
          isInside = false;
        }

        newPing = await db.GpsPings.create({
          vehicleId: vehicle._id,
          ts: new Date().toISOString(),
          lat,
          lng,
          speedKmh: 0,
          ignitionOn: false
        });

        // Update vehicle status in the database to reflect breach if outside
        if (!isInside && vehicle.status !== 'maintenance') {
          // Flagged for UI alerts
          await db.Vehicles.findByIdAndUpdate(vehicle._id, { $set: { geofenceBreach: true } });
        } else {
          await db.Vehicles.findByIdAndUpdate(vehicle._id, { $set: { geofenceBreach: false } });
        }
      }
    }
  } catch (err) {
    console.error('[Simulator] GPS simulator tick failed:', err);
  }
}

let tickIntervalId = null;

function startGpsSimulation(intervalMs = 5000) {
  if (tickIntervalId) {
    clearInterval(tickIntervalId);
  }
  
  console.log(`[Simulator] Starting GPS live coordinates simulator (Tick interval: ${intervalMs / 1000}s)...`);
  
  // Run immediately once
  runGpsTick();
  
  // Schedule recurring interval
  tickIntervalId = setInterval(runGpsTick, intervalMs);
}

module.exports = {
  startGpsSimulation
};
