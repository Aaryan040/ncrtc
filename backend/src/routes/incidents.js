const express = require('express');
const db = require('../db/db');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');

const router = express.Router();

// Helper to calculate SLA status and remaining milliseconds
function getSlaInfo(createdAt, severity, status, resolvedAt) {
  const createdTime = new Date(createdAt).getTime();
  const endTime = resolvedAt ? new Date(resolvedAt).getTime() : Date.now();
  
  let durationLimitMs = 24 * 3600 * 1000; // P3 = 24 hours
  if (severity === 'P1') durationLimitMs = 1 * 3600 * 1000; // P1 = 1 hour
  if (severity === 'P2') durationLimitMs = 4 * 3600 * 1000; // P2 = 4 hours

  const elapsedMs = endTime - createdTime;
  const remainingMs = durationLimitMs - elapsedMs;
  const isBreached = elapsedMs > durationLimitMs;

  return {
    remainingMs: status === 'Resolved' || status === 'Closed' ? 0 : remainingMs,
    isBreached,
    slaLimitHours: durationLimitMs / (3600 * 1000)
  };
}

// Get Incidents list with filters and hydrated properties
router.get('/', authenticateToken, async (req, res) => {
  const { status, severity, depotId, mineOnly } = req.query;
  
  try {
    let filter = {};

    // Depot managers and drivers filter by their depot by default
    if (['depot_manager', 'driver'].includes(req.user.role) && req.user.depotId) {
      filter.depotId = req.user.depotId;
    }

    if (depotId) filter.depotId = depotId;
    if (status) filter.status = status;
    if (severity) filter.severity = severity;

    let incidents = await db.Incidents.find(filter);

    // Filter "mine only" dynamically or by query
    if (mineOnly === 'true' || req.user.role === 'driver') {
      incidents = incidents.filter(
        inc => String(inc.raisedBy) === String(req.user._id) || String(inc.assignedTo) === String(req.user._id)
      );
    }

    const hydrated = [];
    for (const inc of incidents) {
      const vehicle = inc.vehicleId ? await db.Vehicles.findById(inc.vehicleId) : null;
      const depot = await db.Depots.findById(inc.depotId);
      const raiser = await db.Users.findById(inc.raisedBy);
      const assignee = inc.assignedTo ? await db.Users.findById(inc.assignedTo) : null;
      
      const sla = getSlaInfo(inc.createdAt, inc.severity, inc.status, inc.resolvedAt);

      hydrated.push({
        ...inc,
        vehicleRegNo: vehicle ? vehicle.regNo : 'N/A',
        depotName: depot ? depot.name : 'Unknown Depot',
        raisedByName: raiser ? raiser.fullName : 'System',
        assignedToName: assignee ? assignee.fullName : 'Unassigned',
        slaRemainingMs: sla.remainingMs,
        slaBreached: sla.isBreached,
        slaLimitHours: sla.slaLimitHours
      });
    }

    // Sort by creation date descending
    hydrated.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    res.json(hydrated);
  } catch (err) {
    console.error('Error fetching incidents:', err);
    res.status(500).json({ message: 'Internal server error.' });
  }
});

// Get Incident Detail By ID
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const inc = await db.Incidents.findById(req.params.id);
    if (!inc) {
      return res.status(404).json({ message: 'Incident not found.' });
    }

    const vehicle = inc.vehicleId ? await db.Vehicles.findById(inc.vehicleId) : null;
    const depot = await db.Depots.findById(inc.depotId);
    const raiser = await db.Users.findById(inc.raisedBy);
    const assignee = inc.assignedTo ? await db.Users.findById(inc.assignedTo) : null;
    
    const sla = getSlaInfo(inc.createdAt, inc.severity, inc.status, inc.resolvedAt);

    res.json({
      ...inc,
      vehicleRegNo: vehicle ? vehicle.regNo : 'N/A',
      depotName: depot ? depot.name : 'Unknown Depot',
      raisedByName: raiser ? raiser.fullName : 'System',
      assignedToName: assignee ? assignee.fullName : 'Unassigned',
      slaRemainingMs: sla.remainingMs,
      slaBreached: sla.isBreached,
      slaLimitHours: sla.slaLimitHours
    });
  } catch (err) {
    console.error('Error fetching incident:', err);
    res.status(500).json({ message: 'Internal server error.' });
  }
});

// Raise Incident Form (Available to All roles)
router.post('/', authenticateToken, async (req, res) => {
  const { type, severity, description, vehicleId, depotId } = req.body;

  if (!type || !severity || !description || !depotId) {
    return res.status(400).json({ message: 'Type, severity, description, and depot are required.' });
  }

  try {
    const newInc = await db.Incidents.create({
      type,
      severity,
      status: 'Open',
      raisedBy: req.user._id,
      assignedTo: null,
      vehicleId: vehicleId || null,
      depotId,
      description,
      createdAt: new Date().toISOString(),
      events: [
        {
          ts: new Date().toISOString(),
          actorId: req.user._id,
          actorName: req.user.fullName || req.user.username,
          fromStatus: '',
          toStatus: 'Open',
          note: 'Incident formally raised in portal.'
        }
      ]
    });

    res.status(201).json(newInc);
  } catch (err) {
    console.error('Error raising incident:', err);
    res.status(500).json({ message: 'Internal server error.' });
  }
});

// Driver Panic Button (Driver Only)
router.post('/panic', authenticateToken, authorizeRoles('driver'), async (req, res) => {
  const { location } = req.body; // Expects { lat, lng } optionally

  try {
    // 1. Find today's acknowledged duty to auto-locate vehicle and route details
    const todayStr = new Date().toISOString().split('T')[0];
    const duty = await db.Duties.findOne({ 
      date: todayStr, 
      driverId: req.user._id, 
      status: 'acknowledged' 
    });

    let vehicleId = null;
    let depotId = req.user.depotId;

    if (duty) {
      vehicleId = duty.vehicleId;
      const vehicle = await db.Vehicles.findById(duty.vehicleId);
      if (vehicle) {
        depotId = vehicle.depotId;
        // Set vehicle status to maintenance or warning due to panic
        await db.Vehicles.findByIdAndUpdate(vehicle._id, { $set: { status: 'maintenance' } });
      }
    }

    if (!depotId) {
      // Fallback to Noida Depot if no assigned depot
      const defaultDepot = await db.Depots.findOne();
      depotId = defaultDepot ? defaultDepot._id : null;
    }

    const lat = location && location.lat ? location.lat : 28.5684;
    const lng = location && location.lng ? location.lng : 77.3488;

    // 2. Create the P1 Emergency incident
    const panicIncident = await db.Incidents.create({
      type: 'breakdown',
      severity: 'P1',
      status: 'Open',
      raisedBy: req.user._id,
      assignedTo: null,
      vehicleId,
      depotId,
      description: `EMERGENCY PANIC ALERT triggered by driver ${req.user.fullName}. Mock GPS coordinates: Lat: ${lat}, Lng: ${lng}. Immediate control room check required.`,
      createdAt: new Date().toISOString(),
      events: [
        {
          ts: new Date().toISOString(),
          actorId: req.user._id,
          actorName: req.user.fullName,
          fromStatus: '',
          toStatus: 'Open',
          note: `PANIC ALERT PRESSED. Driver is located at Lat: ${lat}, Lng: ${lng}.`
        }
      ]
    });

    // 3. Insert a critical GPS Ping indicating zero speed and alarm
    if (vehicleId) {
      await db.GpsPings.create({
        vehicleId,
        ts: new Date().toISOString(),
        lat,
        lng,
        speedKmh: 0,
        ignitionOn: false
      });
    }

    res.status(201).json({
      message: 'EMERGENCY PANIC ALERT SUBMITTED TO CONTROL ROOM!',
      incident: panicIncident
    });
  } catch (err) {
    console.error('Error triggering panic:', err);
    res.status(500).json({ message: 'Internal server error.' });
  }
});

// Assign Incident (Manager / Operator / Admin)
router.post('/:id/assign', authenticateToken, authorizeRoles('depot_manager', 'control_operator', 'admin'), async (req, res) => {
  const { assignedTo, note } = req.body;

  if (!assignedTo || !note) {
    return res.status(400).json({ message: 'Assignee user ID and a mandatory action note are required.' });
  }

  try {
    const inc = await db.Incidents.findById(req.params.id);
    if (!inc) {
      return res.status(404).json({ message: 'Incident not found.' });
    }

    const assignee = await db.Users.findById(assignedTo);
    if (!assignee) {
      return res.status(404).json({ message: 'Assignee user not found.' });
    }

    const updatedEvents = [...(inc.events || [])];
    updatedEvents.push({
      ts: new Date().toISOString(),
      actorId: req.user._id,
      actorName: req.user.fullName,
      fromStatus: inc.status,
      toStatus: inc.status === 'Open' ? 'Acknowledged' : inc.status,
      note: `Assigned to ${assignee.fullName}. Action Note: ${note}`
    });

    const statusUpdates = {
      assignedTo,
      events: updatedEvents
    };

    // Auto promote status from Open to Acknowledged if assigned
    if (inc.status === 'Open') {
      statusUpdates.status = 'Acknowledged';
    }

    const updated = await db.Incidents.findByIdAndUpdate(req.params.id, {
      $set: statusUpdates
    });

    res.json({ message: 'Incident successfully assigned!', incident: updated });
  } catch (err) {
    console.error('Error assigning incident:', err);
    res.status(500).json({ message: 'Internal server error.' });
  }
});

// Update Incident Status Workflow (All roles with restrictions)
router.post('/:id/status', authenticateToken, async (req, res) => {
  const { status, note } = req.body;

  if (!status || !note) {
    return res.status(400).json({ message: 'New status and a mandatory timeline audit note are required.' });
  }

  // Workflow rules: Open -> Acknowledged -> In Progress -> Resolved -> Closed
  const validStatuses = ['Open', 'Acknowledged', 'In Progress', 'Resolved', 'Closed'];
  if (!validStatuses.includes(status)) {
    return res.status(400).json({ message: `Invalid status. Must be one of: ${validStatuses.join(', ')}` });
  }

  try {
    const inc = await db.Incidents.findById(req.params.id);
    if (!inc) {
      return res.status(404).json({ message: 'Incident not found.' });
    }

    // Role restrictions: Drivers can only resolve/close their own raised incidents if allowed, otherwise limited
    if (req.user.role === 'driver' && String(inc.raisedBy) !== String(req.user._id)) {
      return res.status(403).json({ message: 'Forbidden. Drivers can only interact with incidents they raised.' });
    }

    const updatedEvents = [...(inc.events || [])];
    updatedEvents.push({
      ts: new Date().toISOString(),
      actorId: req.user._id,
      actorName: req.user.fullName,
      fromStatus: inc.status,
      toStatus: status,
      note
    });

    const updates = {
      status,
      events: updatedEvents
    };

    if (status === 'Resolved') {
      updates.resolvedAt = new Date().toISOString();
      // If there is an associated vehicle, return it to active status
      if (inc.vehicleId) {
        await db.Vehicles.findByIdAndUpdate(inc.vehicleId, { $set: { status: 'active' } });
      }
    }

    const updated = await db.Incidents.findByIdAndUpdate(req.params.id, {
      $set: updates
    });

    res.json({ message: `Incident status updated to '${status}' successfully!`, incident: updated });
  } catch (err) {
    console.error('Error updating status:', err);
    res.status(500).json({ message: 'Internal server error.' });
  }
});

module.exports = router;
