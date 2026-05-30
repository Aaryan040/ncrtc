const express = require('express');
const db = require('../db/db');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');

const router = express.Router();

// Get routes
router.get('/', authenticateToken, async (req, res) => {
  try {
    let filter = {};
    if (['depot_manager', 'driver'].includes(req.user.role) && req.user.depotId) {
      filter.depotId = req.user.depotId;
    }
    const routes = await db.Routes.find(filter);
    res.json(routes);
  } catch (err) {
    console.error('Error fetching routes:', err);
    res.status(500).json({ message: 'Internal server error.' });
  }
});

// Create route (Admin only)
router.post('/', authenticateToken, authorizeRoles('admin'), async (req, res) => {
  const { code, name, depotId, stops } = req.body;

  if (!code || !name || !depotId || !Array.isArray(stops) || stops.length === 0) {
    return res.status(400).json({ message: 'Code, name, depotId, and at least one stop are required.' });
  }

  try {
    const depot = await db.Depots.findById(depotId);
    if (!depot) {
      return res.status(404).json({ message: 'Depot not found.' });
    }

    // Format stops correctly with sequence numbers
    const formattedStops = stops.map((stop, idx) => ({
      name: stop.name,
      lat: Number(stop.lat),
      lng: Number(stop.lng),
      sequence: idx + 1,
      plannedOffsetMin: Number(stop.plannedOffsetMin || 0)
    }));

    const newRoute = await db.Routes.create({
      code,
      name,
      depotId,
      stops: formattedStops
    });

    res.status(201).json(newRoute);
  } catch (err) {
    console.error('Error creating route:', err);
    res.status(500).json({ message: 'Internal server error.' });
  }
});

module.exports = router;
