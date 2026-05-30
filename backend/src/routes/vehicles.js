const express = require('express');
const db = require('../db/db');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');

const router = express.Router();

// Get vehicles
router.get('/', authenticateToken, async (req, res) => {
  try {
    let filter = {};
    
    // Depot restrictions
    if (['depot_manager', 'driver'].includes(req.user.role) && req.user.depotId) {
      filter.depotId = req.user.depotId;
    }
    
    const vehicles = await db.Vehicles.find(filter);
    res.json(vehicles);
  } catch (err) {
    console.error('Error fetching vehicles:', err);
    res.status(500).json({ message: 'Internal server error.' });
  }
});

// Create vehicle (Admin Only)
router.post('/', authenticateToken, authorizeRoles('admin'), async (req, res) => {
  const { regNo, depotId, status } = req.body;
  if (!regNo || !depotId) {
    return res.status(400).json({ message: 'Registration number and Depot ID are required.' });
  }

  try {
    const existing = await db.Vehicles.findOne({ regNo });
    if (existing) {
      return res.status(400).json({ message: 'Vehicle registration number already exists.' });
    }

    const depot = await db.Depots.findById(depotId);
    if (!depot) {
      return res.status(404).json({ message: 'Depot not found.' });
    }

    const newVehicle = await db.Vehicles.create({
      regNo,
      depotId,
      status: status || 'active'
    });

    res.status(201).json(newVehicle);
  } catch (err) {
    console.error('Error creating vehicle:', err);
    res.status(500).json({ message: 'Internal server error.' });
  }
});

module.exports = router;
