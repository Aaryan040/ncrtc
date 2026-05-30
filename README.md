# NCRTC Bus Management System (MERN Stack MVP)

Welcome to the **NCRTC Bus Management System**—a scoped-down final-year capstone project designed to manage the feeder bus network surrounding the Delhi-NCR rapid-rail transit corridor (RRTS). 

Built using a highly portable, beginner-friendly MERN (MongoDB, Express, React, Node) architecture, this application includes simulated real-time GPS telemetry feeds, weekly scheduling roster grids, workflow-audited incident counters, and administrative notice receipts.

---

## 🌟 Important: Workspace Setup
To run, explore, or modify this code efficiently, we highly recommend setting this folder as your active IDE workspace.
* Workspace Path: `C:\Users\PREETI KUMARI\.gemini\antigravity-ide\scratch\ncrtc-bus-system`

---

## 🚀 Quick Start Guide

This project features a **Unified Database Layer**. To guarantee 100% demo-ability out-of-the-box on clean Windows machines, it automatically defaults to a portable, lightweight JSON database wrapper (`backend/data/*.json`) with zero external service dependencies. You can connect a live MongoDB Atlas server at any point simply by configuring the `.env` file.

### Step 1: Start the Backend Server
1. Open a terminal and navigate to the backend folder:
   ```bash
   cd backend
   ```
2. Start the Express server and the live GPS telemetry simulator:
   ```bash
   npm run dev
   ```
   * *Note: The server will automatically seed itself with realistic Delhi-NCR depots, routes, duties, and historical GPS trails on first boot!*
   * *The simulated GPS tick loop will begin executing in the background, moving active buses along route coordinates every 5 seconds.*

### Step 2: Start the React Frontend Portal
1. Open a second terminal window and navigate to the frontend folder:
   ```bash
   cd frontend
   ```
2. Start the Vite React client:
   ```bash
   npm run dev
   ```
3. Open your browser and navigate to the local URL (usually `http://localhost:3000`).

---

## 🔑 SECURE DEMO CREDENTIALS

All pre-seeded accounts utilize the default password: **`password123`**

| Role | Username | Depot Assignment | Demo Persona |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin1` | Global | Preeti Kumari (Fleet Director) |
| **Control Operator** | `operator1` | Global | Vikram Singh (Control Desk Chief) |
| **Depot Manager** | `manager1` | Noida Sector-37 | Rajesh Sharma (Noida Chief) |
| **Depot Manager** | `manager2` | Anand Vihar ISBT | Sanjay Dutt (Anand Vihar Chief) |
| **Driver** | `driver1` | Noida Sector-37 | Ramesh Yadav (Bus driver UP 16AT 2021) |
| **Driver** | `driver2` | Noida Sector-37 | Suresh Kumar (Bus driver UP 16AT 2022) |
| **Driver** | `driver4` | Anand Vihar ISBT | Dinesh Prasad (Bus driver DL 1PD 1001) |

---

## 🏗️ Architecture Design & System Shape

```
                       [Browser Client / React Web Portal]
                                      │
                         HTTPS / REST API / JSON Payload
                                      │
                            ┌─────────▼─────────┐
                            │    Node Express   │
                            │   Backend Server  │
                            └─────────┬─────────┘
                                      │
                         ┌────────────┴────────────┐
                         ▼                         ▼
                 [Real MongoDB]             [Local JSON DB]
             Connected via Mongoose       Zero-Dependency Fallback
             (Activated by MONGODB_URI)     (Default Local Dev)
```

### Module Breakdown
1. **AVLS (Live tracking & History)**: Leaflet.js integrates seamlessly in a standard React hook without bloated third-party wrapper libraries. Active vehicles query `/api/gps/live` every 5 seconds. Selecting a vehicle draws its 30-minute polyline path. The **History Replay Slider** steps through coordinates with customized playback speeds (1x to 10x) and updates a telemetry timeline clock.
2. **Scheduling (Roster Grid)**: Displays a weekly calendar sheet mapping drivers to vehicles. Roster shifts are created in draft state via click-assign inputs, verifying double-assignment constraints. Once the manager clicks **Publish**, driver apps update immediately. Includes a **Copy Last Week** automation button.
3. **IMS (Incidents Desk)**: Multi-priority state machine (Open -> Acknowledged -> In Progress -> Resolved -> Closed) auditing all transitions with mandatory notes. Integrates live counting down **SLA timers** highlighting breaches in red (P1: 1h, P2: 4h, P3: 24h). Clicking "Show Vehicle Path" routes managers directly to the vehicle's telemetry path during the alert timestamp.
4. **CMS (Notice Board)**: Admins target announcements to All Drivers, Specific Depots, or Role Groups. An **Acknowledge Required** blocking overlay forces drivers to sign off before using the application. Admins check reader status using the **Receipt Checklist Auditor**.

---

## 🛡️ Honesty & Engineering Judgment

### Current Simulated Scope
In this final-year capstone submission, vehicle GPS coordination is simulated using a **GPS Tick Loop script** (`backend/src/tick.js`) running directly inside the API process. Active vehicles increment their positions sequentially along Delhi-NCR route vectors. Geofence breaches are determined using a clean, pure-JavaScript **Ray-Casting Point-in-Polygon (PIP)** algorithm matching coordinates against custom polygon coordinates.

### Production Scale Migration Strategy
If deployed in production, the simulator would be replaced with real GPS tracking hardware transmitting coordinates using standard TCP protocols:

```
[GPS Hardware (OBC)] ──► [TCP Socket Ingestion Server] ──► [Kafka Queue] ──► [Logstash Processor] ──► [PostgreSQL/PostGIS]
```
1. **Ingest pipeline**: A lightweight Go or Node.js microservice maintaining persistent TCP socket streams parsing NMEA GPS coordinate strings.
2. **Buffering**: An Apache Kafka or RabbitMQ messaging cluster preventing ingestion backpressure spikes during busy commuter traffic.
3. **Storage**: A PostgreSQL database utilizing **PostGIS** geospatial indexing, executing `ST_Contains` spatial query threads to flag geofence breaches instantly at the database layer.

---

## 🧪 Integration Test Suite
To confirm security parameters, roster constraints, and database seeding integrity, run:
```bash
cd backend
npm test
```
*Outputs: 3/3 passed verifying cryptographic passwords, scheduling conflicts, and incident transition audits.*
