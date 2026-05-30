const bcrypt = require('bcryptjs');
const db = require('./db');

// Helper to hash passwords during seeding
function hashPassword(password) {
  const salt = bcrypt.genSaltSync(10);
  return bcrypt.hashSync(password, salt);
}

// Generate intermediate coordinates along stops for rich simulated history
function interpolatePoints(p1, p2, steps = 10) {
  const points = [];
  for (let i = 0; i <= steps; i++) {
    const ratio = i / steps;
    points.push({
      lat: p1.lat + (p2.lat - p1.lat) * ratio,
      lng: p1.lng + (p2.lng - p1.lng) * ratio
    });
  }
  return points;
}

async function seedDatabase(force = false) {
  // Check if seeding is already completed
  const userCount = await db.Users.countDocuments();
  if (userCount > 0 && !force) {
    console.log('[Database] Database already has data. Skipping seed.');
    return;
  }

  console.log('[Database] Seeding NCRTC database with dummy data...');

  // 1. Clear existing collections
  await db.Depots.deleteMany({});
  await db.Vehicles.deleteMany({});
  await db.Users.deleteMany({});
  await db.Routes.deleteMany({});
  await db.Duties.deleteMany({});
  await db.GpsPings.deleteMany({});
  await db.Incidents.deleteMany({});
  await db.Notices.deleteMany({});

  // 2. Create Depots (with real Delhi-NCR locations and polygons)
  const NoidaDepot = await db.Depots.create({
    code: 'DEP-NOI37',
    name: 'Noida Sector-37 Depot',
    location_lat: 28.5684,
    location_lng: 77.3488,
    polygon_geojson: {
      type: 'Polygon',
      coordinates: [
        [28.572, 77.345],
        [28.572, 77.352],
        [28.565, 77.352],
        [28.565, 77.345],
        [28.572, 77.345]
      ]
    }
  });

  const AnandViharDepot = await db.Depots.create({
    code: 'DEP-ANV01',
    name: 'Anand Vihar ISBT Depot',
    location_lat: 28.6475,
    location_lng: 77.3158,
    polygon_geojson: {
      type: 'Polygon',
      coordinates: [
        [28.651, 77.311],
        [28.651, 77.320],
        [28.643, 77.320],
        [28.643, 77.311],
        [28.651, 77.311]
      ]
    }
  });

  const GhaziabadDepot = await db.Depots.create({
    code: 'DEP-GZB02',
    name: 'Ghaziabad Main Depot',
    location_lat: 28.6690,
    location_lng: 77.4377,
    polygon_geojson: {
      type: 'Polygon',
      coordinates: [
        [28.673, 77.432],
        [28.673, 77.442],
        [28.664, 77.442],
        [28.664, 77.432],
        [28.673, 77.432]
      ]
    }
  });

  const MeerutDepot = await db.Depots.create({
    code: 'DEP-MRT03',
    name: 'Meerut Central Depot',
    location_lat: 28.9845,
    location_lng: 77.7064,
    polygon_geojson: {
      type: 'Polygon',
      coordinates: [
        [28.989, 77.701],
        [28.989, 77.712],
        [28.980, 77.712],
        [28.980, 77.701],
        [28.989, 77.701]
      ]
    }
  });

  console.log('[Database] Seeded 4 Depots.');

  // 3. Create Vehicles
  const vehiclesData = [
    // Noida Sector-37 Vehicles
    { regNo: 'UP 16AT 2021', depotId: NoidaDepot._id, status: 'active' },
    { regNo: 'UP 16AT 2022', depotId: NoidaDepot._id, status: 'active' },
    { regNo: 'UP 16AT 2023', depotId: NoidaDepot._id, status: 'active' },
    { regNo: 'UP 16AT 2024', depotId: NoidaDepot._id, status: 'maintenance' },
    // Anand Vihar Vehicles
    { regNo: 'DL 1PD 1001', depotId: AnandViharDepot._id, status: 'active' },
    { regNo: 'DL 1PD 1002', depotId: AnandViharDepot._id, status: 'active' },
    { regNo: 'DL 1PD 1003', depotId: AnandViharDepot._id, status: 'active' },
    { regNo: 'DL 1PD 1004', depotId: AnandViharDepot._id, status: 'active' },
    // Ghaziabad Vehicles
    { regNo: 'UP 14CT 5001', depotId: GhaziabadDepot._id, status: 'active' },
    { regNo: 'UP 14CT 5002', depotId: GhaziabadDepot._id, status: 'active' },
    { regNo: 'UP 14CT 5003', depotId: GhaziabadDepot._id, status: 'maintenance' },
    // Meerut Vehicles
    { regNo: 'UP 15DT 9001', depotId: MeerutDepot._id, status: 'active' },
    { regNo: 'UP 15DT 9002', depotId: MeerutDepot._id, status: 'active' }
  ];

  const vehicles = [];
  for (const v of vehiclesData) {
    const createdV = await db.Vehicles.create(v);
    vehicles.push(createdV);
  }
  console.log(`[Database] Seeded ${vehicles.length} Vehicles.`);

  // 4. Create Users (Drivers, Managers, Operators, Admins)
  const passHash = hashPassword('password123');
  
  const usersData = [
    // Admins
    { username: 'admin1', passwordHash: passHash, fullName: 'Preeti Kumari (Admin)', role: 'admin', depotId: null, phone: '+919999900001' },
    // Control Room Operators
    { username: 'operator1', passwordHash: passHash, fullName: 'Vikram Singh', role: 'control_operator', depotId: null, phone: '+919999900002' },
    // Depot Managers
    { username: 'manager1', passwordHash: passHash, fullName: 'Rajesh Sharma', role: 'depot_manager', depotId: NoidaDepot._id, phone: '+919999900011' },
    { username: 'manager2', passwordHash: passHash, fullName: 'Sanjay Dutt', role: 'depot_manager', depotId: AnandViharDepot._id, phone: '+919999900012' },
    { username: 'manager3', passwordHash: passHash, fullName: 'Amit Verma', role: 'depot_manager', depotId: GhaziabadDepot._id, phone: '+919999900013' },
    // Drivers (Noida Depot)
    { username: 'driver1', passwordHash: passHash, fullName: 'Ramesh Yadav', role: 'driver', depotId: NoidaDepot._id, phone: '+919876543210' },
    { username: 'driver2', passwordHash: passHash, fullName: 'Suresh Kumar', role: 'driver', depotId: NoidaDepot._id, phone: '+919876543211' },
    { username: 'driver3', passwordHash: passHash, fullName: 'Satish Pal', role: 'driver', depotId: NoidaDepot._id, phone: '+919876543212' },
    // Drivers (Anand Vihar Depot)
    { username: 'driver4', passwordHash: passHash, fullName: 'Dinesh Prasad', role: 'driver', depotId: AnandViharDepot._id, phone: '+919876543213' },
    { username: 'driver5', passwordHash: passHash, fullName: 'Manoj Kumar', role: 'driver', depotId: AnandViharDepot._id, phone: '+919876543214' },
    // Drivers (Ghaziabad Depot)
    { username: 'driver6', passwordHash: passHash, fullName: 'Hari Om', role: 'driver', depotId: GhaziabadDepot._id, phone: '+919876543215' },
    { username: 'driver7', passwordHash: passHash, fullName: 'Ranveer Singh', role: 'driver', depotId: GhaziabadDepot._id, phone: '+919876543216' },
    // Conductors
    { username: 'conductor1', passwordHash: passHash, fullName: 'Kapil Dev', role: 'conductor', depotId: NoidaDepot._id, phone: '+919911223344' },
    { username: 'conductor2', passwordHash: passHash, fullName: 'Sunil Gavaskar', role: 'conductor', depotId: AnandViharDepot._id, phone: '+919911223345' }
  ];

  const users = [];
  for (const u of usersData) {
    const createdU = await db.Users.create(u);
    users.push(createdU);
  }
  console.log(`[Database] Seeded ${users.length} Users.`);

  // 5. Create Routes with stops sequences and coordinates
  // Noida Metro Feeder Route (R-NOI-37)
  const routeNoida = await db.Routes.create({
    code: 'R-NOI-37',
    name: 'Noida Sec-37 Feeder Loop',
    depotId: NoidaDepot._id,
    stops: [
      { name: 'Noida Sector 37 Depot', lat: 28.5684, lng: 77.3488, sequence: 1, plannedOffsetMin: 0 },
      { name: 'Botanical Garden Metro', lat: 28.5641, lng: 77.3442, sequence: 2, plannedOffsetMin: 8 },
      { name: 'Noida Golf Course Metro', lat: 28.5672, lng: 77.3411, sequence: 3, plannedOffsetMin: 15 },
      { name: 'Noida City Center Metro', lat: 28.5747, lng: 77.3560, sequence: 4, plannedOffsetMin: 22 },
      { name: 'Noida Sector 62 Metro', lat: 28.6219, lng: 77.3639, sequence: 5, plannedOffsetMin: 35 },
      { name: 'Khoda Colony Crossing', lat: 28.6110, lng: 77.3512, sequence: 6, plannedOffsetMin: 45 },
      { name: 'Noida Sector 37 Depot Terminal', lat: 28.5684, lng: 77.3488, sequence: 7, plannedOffsetMin: 60 }
    ]
  });

  // Trans-Delhi Line (R-DL-ANV)
  const routeAnandVihar = await db.Routes.create({
    code: 'R-DL-ANV',
    name: 'Anand Vihar to Vaishali Route',
    depotId: AnandViharDepot._id,
    stops: [
      { name: 'Anand Vihar ISBT Depot', lat: 28.6475, lng: 77.3158, sequence: 1, plannedOffsetMin: 0 },
      { name: 'Gazipur Crossing', lat: 28.6295, lng: 77.3130, sequence: 2, plannedOffsetMin: 10 },
      { name: 'Kaushambi Metro Station', lat: 28.6451, lng: 77.3243, sequence: 3, plannedOffsetMin: 18 },
      { name: 'Vaishali Metro Station', lat: 28.6436, lng: 77.3384, sequence: 4, plannedOffsetMin: 25 },
      { name: 'Vasundhara Sector-10', lat: 28.6602, lng: 77.3475, sequence: 5, plannedOffsetMin: 35 },
      { name: 'Anand Vihar Depot Terminal', lat: 28.6475, lng: 77.3158, sequence: 6, plannedOffsetMin: 50 }
    ]
  });

  // Ghaziabad Feeder Route (R-GZB-FE)
  const routeGhaziabad = await db.Routes.create({
    code: 'R-GZB-FE',
    name: 'Ghaziabad Station Loop',
    depotId: GhaziabadDepot._id,
    stops: [
      { name: 'Ghaziabad Main Depot', lat: 28.6690, lng: 77.4377, sequence: 1, plannedOffsetMin: 0 },
      { name: 'Ghaziabad Railway Station', lat: 28.6611, lng: 77.4312, sequence: 2, plannedOffsetMin: 10 },
      { name: 'Kavi Nagar Market', lat: 28.6685, lng: 77.4520, sequence: 3, plannedOffsetMin: 20 },
      { name: 'Raj Nagar Extension', lat: 28.6948, lng: 77.4411, sequence: 4, plannedOffsetMin: 32 },
      { name: 'Ghaziabad Main Depot Terminal', lat: 28.6690, lng: 77.4377, sequence: 5, plannedOffsetMin: 45 }
    ]
  });

  console.log('[Database] Seeded 3 Routes.');

  // 6. Create Duties (Published & Draft duties covering yesterday, today, and tomorrow)
  const d1 = users.find(u => u.username === 'driver1');
  const d2 = users.find(u => u.username === 'driver2');
  const d4 = users.find(u => u.username === 'driver4');
  const d6 = users.find(u => u.username === 'driver6');
  
  const v1 = vehicles.find(v => v.regNo === 'UP 16AT 2021');
  const v2 = vehicles.find(v => v.regNo === 'UP 16AT 2022');
  const v5 = vehicles.find(v => v.regNo === 'DL 1PD 1001');
  const v9 = vehicles.find(v => v.regNo === 'UP 14CT 5001');

  const todayStr = new Date().toISOString().split('T')[0];
  
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = yesterday.toISOString().split('T')[0];

  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowStr = tomorrow.toISOString().split('T')[0];

  // Yesterday's Duties
  const yesterdayDuty = await db.Duties.create({
    date: yesterdayStr,
    vehicleId: v1._id,
    driverId: d1._id,
    routeId: routeNoida._id,
    startTime: '08:00',
    endTime: '14:00',
    status: 'acknowledged',
    ackAt: new Date(yesterday.setHours(8, 5, 0)).toISOString()
  });

  await db.Duties.create({
    date: yesterdayStr,
    vehicleId: v5._id,
    driverId: d4._id,
    routeId: routeAnandVihar._id,
    startTime: '09:00',
    endTime: '15:00',
    status: 'acknowledged',
    ackAt: new Date(yesterday.setHours(9, 2, 0)).toISOString()
  });

  // Today's Duties
  const todayDutyNoida = await db.Duties.create({
    date: todayStr,
    vehicleId: v1._id,
    driverId: d1._id,
    routeId: routeNoida._id,
    startTime: '06:00',
    endTime: '22:00', // Long operational shift for simulation pings
    status: 'acknowledged',
    ackAt: new Date().toISOString()
  });

  await db.Duties.create({
    date: todayStr,
    vehicleId: v2._id,
    driverId: d2._id,
    routeId: routeNoida._id,
    startTime: '08:00',
    endTime: '16:00',
    status: 'published',
    ackAt: null
  });

  await db.Duties.create({
    date: todayStr,
    vehicleId: v5._id,
    driverId: d4._id,
    routeId: routeAnandVihar._id,
    startTime: '08:00',
    endTime: '16:00',
    status: 'acknowledged',
    ackAt: new Date().toISOString()
  });

  await db.Duties.create({
    date: todayStr,
    vehicleId: v9._id,
    driverId: d6._id,
    routeId: routeGhaziabad._id,
    startTime: '07:00',
    endTime: '15:00',
    status: 'published',
    ackAt: null
  });

  // Tomorrow's Duties (Mainly drafts and one published for manager demo)
  await db.Duties.create({
    date: tomorrowStr,
    vehicleId: v1._id,
    driverId: d1._id,
    routeId: routeNoida._id,
    startTime: '08:00',
    endTime: '16:00',
    status: 'draft',
    ackAt: null
  });

  await db.Duties.create({
    date: tomorrowStr,
    vehicleId: v5._id,
    driverId: d4._id,
    routeId: routeAnandVihar._id,
    startTime: '09:00',
    endTime: '17:00',
    status: 'draft',
    ackAt: null
  });

  console.log('[Database] Seeded 8 Duties.');

  // 7. Seed 1 Day of GPS History (for yesterdayDuty - Noida route)
  // We simulate vehicle running the route multiple times
  const tripPings = [];
  const startTs = new Date(yesterdayStr + 'T08:00:00Z').getTime();
  let currentTs = startTs;

  // Let's generate a full round trip of 40 pings
  const stops = routeNoida.stops;
  let speed = 40;
  
  for (let i = 0; i < stops.length - 1; i++) {
    const s1 = stops[i];
    const s2 = stops[i+1];
    const segmentPoints = interpolatePoints(s1, s2, 8); // 8 pings per stop segment
    
    segmentPoints.forEach((pt, idx) => {
      // Don't duplicate stop arrival/departure pings
      if (idx === 0 && i !== 0) return;
      
      currentTs += 45 * 1000; // ping every 45 seconds
      speed = Math.floor(25 + Math.random() * 25); // 25 to 50 km/h
      
      tripPings.push({
        vehicleId: v1._id,
        ts: new Date(currentTs).toISOString(),
        lat: pt.lat,
        lng: pt.lng,
        speedKmh: speed,
        ignitionOn: true
      });
    });
  }

  // Insert pings in chunks or all at once using insertMany
  await db.GpsPings.insertMany(tripPings);
  console.log(`[Database] Seeded ${tripPings.length} GPS History Pings for vehicle ${v1.regNo}.`);

  // 8. Seed Incidents
  const op1 = users.find(u => u.username === 'operator1');
  const m1 = users.find(u => u.username === 'manager1');
  
  // Open Breakdown P1
  await db.Incidents.create({
    type: 'breakdown',
    severity: 'P1',
    status: 'Open',
    raisedBy: d1._id,
    assignedTo: null,
    vehicleId: v1._id,
    depotId: NoidaDepot._id,
    description: 'Engine heating up rapidly at Botanical Garden Metro stop. Smoke visible from bonnet. Passengers safely evacuated.',
    createdAt: new Date(Date.now() - 15 * 60 * 1000).toISOString(), // 15 mins ago
    events: [
      {
        ts: new Date(Date.now() - 15 * 60 * 1000).toISOString(),
        actorId: d1._id,
        actorName: d1.fullName,
        fromStatus: '',
        toStatus: 'Open',
        note: 'Incident raised by Driver via mobile panic/alert panel.'
      }
    ]
  });

  // In Progress P2 Complaint (assigned)
  await db.Incidents.create({
    type: 'complaint',
    severity: 'P2',
    status: 'In Progress',
    raisedBy: d2._id,
    assignedTo: m1._id,
    vehicleId: v2._id,
    depotId: NoidaDepot._id,
    description: 'AC cooling malfunctioning in UP 16AT 2022. Commuters complaining about high humidity inside.',
    createdAt: new Date(Date.now() - 3 * 3600 * 1000).toISOString(), // 3 hours ago
    events: [
      {
        ts: new Date(Date.now() - 3 * 3600 * 1000).toISOString(),
        actorId: d2._id,
        actorName: d2.fullName,
        fromStatus: '',
        toStatus: 'Open',
        note: 'Raised during morning shift inspection.'
      },
      {
        ts: new Date(Date.now() - 2.5 * 3600 * 1000).toISOString(),
        actorId: m1._id,
        actorName: m1.fullName,
        fromStatus: 'Open',
        toStatus: 'Acknowledged',
        note: 'Depot manager acknowledged the issue.'
      },
      {
        ts: new Date(Date.now() - 2 * 3600 * 1000).toISOString(),
        actorId: m1._id,
        actorName: m1.fullName,
        fromStatus: 'Acknowledged',
        toStatus: 'In Progress',
        note: 'Assigned electrical mechanic to inspect HVAC ducts at terminal stop.'
      }
    ]
  });

  // Resolved Accident P1
  const resolvedTime = new Date();
  resolvedTime.setHours(resolvedTime.getHours() - 1);
  
  await db.Incidents.create({
    type: 'accident',
    severity: 'P1',
    status: 'Resolved',
    raisedBy: d4._id,
    assignedTo: op1._id,
    vehicleId: v5._id,
    depotId: AnandViharDepot._id,
    description: 'Minor collision at Anand Vihar crossing. Auto-rickshaw scraped vehicle rear bumper. No injuries.',
    createdAt: new Date(Date.now() - 6 * 3600 * 1000).toISOString(),
    resolvedAt: resolvedTime.toISOString(),
    events: [
      {
        ts: new Date(Date.now() - 6 * 3600 * 1000).toISOString(),
        actorId: d4._id,
        actorName: d4.fullName,
        fromStatus: '',
        toStatus: 'Open',
        note: 'Incident reported.'
      },
      {
        ts: new Date(Date.now() - 5.5 * 3600 * 1000).toISOString(),
        actorId: op1._id,
        actorName: op1.fullName,
        fromStatus: 'Open',
        toStatus: 'Acknowledged',
        note: 'Assigned incident to Control Center.'
      },
      {
        ts: new Date(Date.now() - 3 * 3600 * 1000).toISOString(),
        actorId: op1._id,
        actorName: op1.fullName,
        fromStatus: 'Acknowledged',
        toStatus: 'In Progress',
        note: 'Traffic marshal dispatched to location. Inspected damages.'
      },
      {
        ts: resolvedTime.toISOString(),
        actorId: op1._id,
        actorName: op1.fullName,
        fromStatus: 'In Progress',
        toStatus: 'Resolved',
        note: 'Incident cleared. Compromise signed, no claims. Vehicle returned to route.'
      }
    ]
  });

  console.log('[Database] Seeded 3 Incidents.');

  // 9. Seed Notices
  const a1 = users.find(u => u.username === 'admin1');
  
  // General Driver Notice
  await db.Notices.create({
    title: 'Heat Wave Guidelines & Mandatory Water Breaks',
    body: 'Attention all drivers and conductors: With temperature warnings in Delhi-NCR touching 45°C, depot managers are instructed to supply ORS packets in each bus. Ensure 5-minute cooling breaks at terminal stations. Stay hydrated!',
    audience_json: { allDrivers: true, depotId: null, role: 'driver' },
    publish_at: new Date().toISOString(),
    created_by: a1._id,
    reads: [
      { userId: d1._id, readAt: new Date(Date.now() - 1000 * 60).toISOString() }
    ]
  });

  // Depot Noida Specific Notice
  await db.Notices.create({
    title: 'Mandatory Sec-37 Depot Roster Shift Sign-off',
    body: 'Please ensure you complete your manual register entry at Noida Sector-37 control office before taking keys. Digital acknowledgment in the app is also mandatory.',
    audience_json: { allDrivers: false, depotId: NoidaDepot._id, role: 'driver' },
    publish_at: new Date().toISOString(),
    created_by: a1._id,
    reads: []
  });

  console.log('[Database] Seeded 2 Notices.');
  console.log('[Database] Database successfully seeded!');
}

module.exports = {
  seedDatabase
};
