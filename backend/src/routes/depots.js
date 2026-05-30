const express = require('express');
const db = require('../db/db');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// Get all depots (open to authenticated users)
router.get('/', authenticateToken, async (req, res) => {
  try {
    const depots = await db.Depots.find();
    res.json(depots);
  } catch (err) {
    console.error('Error fetching depots:', err);
    res.status(500).json({ message: 'Internal server error.' });
  }
});

module.exports = router;
