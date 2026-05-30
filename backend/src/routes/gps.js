const express = require('express');
const db = require('../db/db');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// Get live locations of all active vehicles
router.get('/live', authenticateToken, async (req, res) => {
  try {
    const todayStr = new Date().toISOString().split('T')[0];
    
    // 1. Get today's duties (acknowledged or published) to see which vehicles are active
    const duties = await db.Duties.find({ date: todayStr });
    
    const activeVehicles = [];
    
    for (const duty of duties) {
      const vehicle = await db.Vehicles.findById(duty.vehicleId);
      if (!vehicle) continue;

      // Depot filters
      if (['depot_manager', 'driver'].includes(req.user.role) && req.user.depotId && String(vehicle.depotId) !== String(req.user.depotId)) {
        continue;
      }

      // Find last ping of this vehicle
      const pings = await db.GpsPings.find({ vehicleId: vehicle._id });
      // Sort in-memory desc by timestamp
      pings.sort((a, b) => new Date(b.ts) - new Date(a.ts));
      const latestPing = pings[0];

      const driver = await db.Users.findById(duty.driverId);
      const route = await db.Routes.findById(duty.routeId);

      activeVehicles.push({
        vehicleId: vehicle._id,
        regNo: vehicle.regNo,
        depotId: vehicle.depotId,
        status: vehicle.status,
        driverName: driver ? driver.fullName : 'Unassigned',
        routeCode: route ? route.code : 'N/A',
        routeName: route ? route.name : 'Unknown Route',
        // GPS attributes
        lat: latestPing ? latestPing.lat : 28.5684, // default to depot if no pings
        lng: latestPing ? latestPing.lng : 77.3488,
        speedKmh: latestPing ? latestPing.speedKmh : 0,
        ignitionOn: latestPing ? latestPing.ignitionOn : false,
        lastPingTime: latestPing ? latestPing.ts : new Date().toISOString()
      });
    }

    res.json(activeVehicles);
  } catch (err) {
    console.error('Error fetching live GPS data:', err);
    res.status(500).json({ message: 'Internal server error.' });
  }
});

// Get vehicle historical path for a specific day
router.get('/history', authenticateToken, async (req, res) => {
  const { vehicleId, date } = req.query; // date in YYYY-MM-DD format

  if (!vehicleId || !date) {
    return res.status(400).json({ message: 'Vehicle ID and date (YYYY-MM-DD) are required.' });
  }

  try {
    const vehicle = await db.Vehicles.findById(vehicleId);
    if (!vehicle) {
      return res.status(404).json({ message: 'Vehicle not found.' });
    }

    // Filter by depot restrictions
    if (['depot_manager', 'driver'].includes(req.user.role) && req.user.depotId && String(vehicle.depotId) !== String(req.user.depotId)) {
      return res.status(403).json({ message: 'Forbidden. You do not have access to this depot\'s history.' });
    }

    const allPings = await db.GpsPings.find({ vehicleId });
    
    // Filter by date match (timestamp starts with the date string YYYY-MM-DD)
    const dayPings = allPings.filter(ping => ping.ts.startsWith(date));

    // Sort ascending by time for sequential line drawing
    dayPings.sort((a, b) => new Date(a.ts) - new Date(b.ts));

    res.json(dayPings);
  } catch (err) {
    console.error('Error fetching GPS history:', err);
    res.status(500).json({ message: 'Internal server error.' });
  }
});

module.exports = router;
