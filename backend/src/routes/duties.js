const express = require('express');
const db = require('../db/db');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');

const router = express.Router();

// Get Duties (Roster Grid / Driver App)
router.get('/', authenticateToken, async (req, res) => {
  const { date, depotId, driverId } = req.query;
  
  try {
    let filter = {};

    // Drivers can only see their own duties
    if (req.user.role === 'driver') {
      filter.driverId = req.user._id;
    } else if (req.user.role === 'conductor') {
      filter.conductorId = req.user._id;
    } else {
      // Admins and Operators can filter. Managers filter by their depot.
      if (req.user.role === 'depot_manager' && req.user.depotId) {
        filter.depotId = req.user.depotId; // Actually, the duties themselves link to vehicles/routes which belong to a depot
      }
      
      if (driverId) {
        filter.driverId = driverId;
      }
      if (date) {
        filter.date = date;
      }
    }

    let duties = await db.Duties.find(filter);

    // Hydrate duties with route, vehicle, driver details
    const hydratedDuties = [];
    for (const d of duties) {
      const vehicle = await db.Vehicles.findById(d.vehicleId);
      const route = await db.Routes.findById(d.routeId);
      const driver = await db.Users.findById(d.driverId);
      
      // If we filtered by depot (via Manager), check if the vehicle belongs to that depot
      if (req.user.role === 'depot_manager' && req.user.depotId && vehicle && String(vehicle.depotId) !== String(req.user.depotId)) {
        continue;
      }

      hydratedDuties.push({
        ...d,
        vehicleRegNo: vehicle ? vehicle.regNo : 'Unknown',
        vehicleDepotId: vehicle ? vehicle.depotId : null,
        routeName: route ? route.name : 'Unknown',
        routeCode: route ? route.code : 'N/A',
        driverName: driver ? driver.fullName : 'Unassigned'
      });
    }

    res.json(hydratedDuties);
  } catch (err) {
    console.error('Error fetching duties:', err);
    res.status(500).json({ message: 'Internal server error.' });
  }
});

// Create/Assign Duty (Manager or Admin)
router.post('/', authenticateToken, authorizeRoles('depot_manager', 'admin'), async (req, res) => {
  const { date, vehicleId, driverId, routeId, startTime, endTime } = req.body;

  if (!date || !vehicleId || !driverId || !routeId || !startTime || !endTime) {
    return res.status(400).json({ message: 'All fields (date, vehicleId, driverId, routeId, startTime, endTime) are required.' });
  }

  try {
    // 1. Validation check: Prevent driver double assignment on same date
    const driverConflict = await db.Duties.findOne({ date, driverId });
    if (driverConflict) {
      return res.status(400).json({ message: 'Error: Driver is already assigned to a duty on this date.' });
    }

    // 2. Validation check: Prevent vehicle double assignment on same date
    const vehicleConflict = await db.Duties.findOne({ date, vehicleId });
    if (vehicleConflict) {
      return res.status(400).json({ message: 'Error: Vehicle is already assigned to a duty on this date.' });
    }

    const newDuty = await db.Duties.create({
      date,
      vehicleId,
      driverId,
      routeId,
      startTime,
      endTime,
      status: 'draft',
      ackAt: null
    });

    res.status(201).json(newDuty);
  } catch (err) {
    console.error('Error creating duty:', err);
    res.status(500).json({ message: 'Internal server error.' });
  }
});

// Publish Duty (Manager or Admin)
router.post('/:id/publish', authenticateToken, authorizeRoles('depot_manager', 'admin'), async (req, res) => {
  try {
    const duty = await db.Duties.findById(req.params.id);
    if (!duty) {
      return res.status(404).json({ message: 'Duty not found.' });
    }

    const updated = await db.Duties.findByIdAndUpdate(req.params.id, {
      $set: { status: 'published' }
    });

    res.json({ message: 'Duty roster successfully published!', duty: updated });
  } catch (err) {
    console.error('Error publishing duty:', err);
    res.status(500).json({ message: 'Internal server error.' });
  }
});

// Acknowledge Duty (Driver Only)
router.post('/:id/acknowledge', authenticateToken, authorizeRoles('driver'), async (req, res) => {
  try {
    const duty = await db.Duties.findById(req.params.id);
    if (!duty) {
      return res.status(404).json({ message: 'Duty not found.' });
    }

    if (String(duty.driverId) !== String(req.user._id)) {
      return res.status(403).json({ message: 'Forbidden. You can only acknowledge your own assigned duties.' });
    }

    const updated = await db.Duties.findByIdAndUpdate(req.params.id, {
      $set: { 
        status: 'acknowledged',
        ackAt: new Date().toISOString()
      }
    });

    res.json({ message: 'Duty successfully acknowledged!', duty: updated });
  } catch (err) {
    console.error('Error acknowledging duty:', err);
    res.status(500).json({ message: 'Internal server error.' });
  }
});

// Copy Last Week's Roster (Manager or Admin)
router.post('/copy-last-week', authenticateToken, authorizeRoles('depot_manager', 'admin'), async (req, res) => {
  const { targetStartDate } = req.body; // Target Monday date as YYYY-MM-DD
  if (!targetStartDate) {
    return res.status(400).json({ message: 'Target start date is required.' });
  }

  try {
    const targetStart = new Date(targetStartDate);
    const prevWeekStart = new Date(targetStart);
    prevWeekStart.setDate(prevWeekStart.getDate() - 7);
    
    const prevWeekEnd = new Date(prevWeekStart);
    prevWeekEnd.setDate(prevWeekEnd.getDate() + 6);

    const prevStartStr = prevWeekStart.toISOString().split('T')[0];
    const prevEndStr = prevWeekEnd.toISOString().split('T')[0];

    // Find all duties in previous week
    const lastWeekDuties = await db.Duties.find();
    const dutiesToCopy = lastWeekDuties.filter(d => d.date >= prevStartStr && d.date <= prevEndStr);

    if (dutiesToCopy.length === 0) {
      return res.status(404).json({ message: 'No duties found from last week to copy.' });
    }

    const copiedDuties = [];
    for (const d of dutiesToCopy) {
      // Calculate offset offset in days
      const dDate = new Date(d.date);
      const diffTime = dDate - prevWeekStart;
      const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));
      
      const newDate = new Date(targetStart);
      newDate.setDate(newDate.getDate() + diffDays);
      const newDateStr = newDate.toISOString().split('T')[0];

      // Check if driver or vehicle is already assigned on newDateStr
      const driverConflict = await db.Duties.findOne({ date: newDateStr, driverId: d.driverId });
      const vehicleConflict = await db.Duties.findOne({ date: newDateStr, vehicleId: d.vehicleId });

      if (driverConflict || vehicleConflict) {
        continue; // Skip conflicts gracefully
      }

      const newDuty = await db.Duties.create({
        date: newDateStr,
        vehicleId: d.vehicleId,
        driverId: d.driverId,
        routeId: d.routeId,
        startTime: d.startTime,
        endTime: d.endTime,
        status: 'draft',
        ackAt: null
      });
      copiedDuties.push(newDuty);
    }

    res.status(201).json({ 
      message: `Successfully copied ${copiedDuties.length} roster entries as drafts!`, 
      copiedCount: copiedDuties.length 
    });
  } catch (err) {
    console.error('Error copying roster:', err);
    res.status(500).json({ message: 'Internal server error.' });
  }
});

module.exports = router;
