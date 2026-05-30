require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');

const { seedDatabase } = require('./db/seedData');
const { startGpsSimulation } = require('./tick');

// Import Routers
const authRouter = require('./routes/auth');
const depotsRouter = require('./routes/depots');
const vehiclesRouter = require('./routes/vehicles');
const routesRouter = require('./routes/routes');
const dutiesRouter = require('./routes/duties');
const incidentsRouter = require('./routes/incidents');
const noticesRouter = require('./routes/notices');
const gpsRouter = require('./routes/gps');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// Routes
app.use('/api/auth', authRouter);
app.use('/api/depots', depotsRouter);
app.use('/api/vehicles', vehiclesRouter);
app.use('/api/routes', routesRouter);
app.use('/api/duties', dutiesRouter);
app.use('/api/incidents', incidentsRouter);
app.use('/api/notices', noticesRouter);
app.use('/api/gps', gpsRouter);

// Basic health check route
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'healthy', 
    timestamp: new Date().toISOString(),
    service: 'NCRTC Bus Management System API Server'
  });
});

// Serve frontend build in production (optional/handy)
if (process.env.NODE_ENV === 'production') {
  app.use(express.static(path.join(__dirname, '../../frontend/dist')));
  app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '../../frontend/dist/index.html'));
  });
}

// Start Server, run database seeding and launch tick simulator
app.listen(PORT, async () => {
  console.log(`==================================================================`);
  console.log(`[Server] NCRTC Backend Server started successfully on port ${PORT}`);
  console.log(`[Server] Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`==================================================================`);
  
  // 1. Automatically run seed database script to populate the local JSON files on first run
  try {
    await seedDatabase();
  } catch (seedErr) {
    console.error('[Server] Automatic database seeding failed:', seedErr);
  }
  
  // 2. Launch the GPS live coordinates simulator loop (ticks every 5 seconds)
  try {
    startGpsSimulation(5000);
  } catch (simErr) {
    console.error('[Server] Failed to start GPS coordinates simulation:', simErr);
  }
});
