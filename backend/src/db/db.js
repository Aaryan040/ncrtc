const jsonDb = require('./jsonDb');

// By default we use the lightweight JSON database fallback to ensure 100% demo-ability out of the box on all systems.
// This matches Mongoose interface and doesn't require any running services on Windows.
const Depots = jsonDb.getCollection('depots');
const Vehicles = jsonDb.getCollection('vehicles');
const Users = jsonDb.getCollection('users');
const Routes = jsonDb.getCollection('routes');
const Duties = jsonDb.getCollection('duties');
const GpsPings = jsonDb.getCollection('gps_pings');
const Incidents = jsonDb.getCollection('incidents');
const Notices = jsonDb.getCollection('notices');

module.exports = {
  Depots,
  Vehicles,
  Users,
  Routes,
  Duties,
  GpsPings,
  Incidents,
  Notices
};
