const express = require('express');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const db = require('../db/db');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || 'supersecretncrtckey12345!';

// Login API
router.post('/login', async (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ message: 'Username and password are required.' });
  }

  try {
    const user = await db.Users.findOne({ username });
    if (!user) {
      return res.status(401).json({ message: 'Invalid username or password.' });
    }

    const isValid = bcrypt.compareSync(password, user.passwordHash);
    if (!isValid) {
      return res.status(401).json({ message: 'Invalid username or password.' });
    }

    // Sign JWT
    const token = jwt.sign(
      { 
        _id: user._id, 
        username: user.username, 
        role: user.role, 
        depotId: user.depotId,
        fullName: user.fullName
      },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    // Return user info and token
    const userRes = { ...user };
    delete userRes.passwordHash;

    res.json({
      token,
      user: userRes
    });
  } catch (err) {
    console.error('Error logging in:', err);
    res.status(500).json({ message: 'Internal server error.' });
  }
});

// Current User API
router.get('/me', authenticateToken, async (req, res) => {
  try {
    const user = await db.Users.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }

    const userRes = { ...user };
    delete userRes.passwordHash;
    res.json(userRes);
  } catch (err) {
    res.status(500).json({ message: 'Internal server error.' });
  }
});

// Create User (Admin Only)
router.post('/register', authenticateToken, async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Forbidden. Admin privileges required.' });
  }

  const { username, password, fullName, role, depotId, phone } = req.body;

  if (!username || !password || !fullName || !role) {
    return res.status(400).json({ message: 'All mandatory fields are required.' });
  }

  try {
    const existing = await db.Users.findOne({ username });
    if (existing) {
      return res.status(400).json({ message: 'Username is already taken.' });
    }

    const passHash = bcrypt.hashSync(password, bcrypt.genSaltSync(10));
    const newUser = await db.Users.create({
      username,
      passwordHash: passHash,
      fullName,
      role,
      depotId: depotId || null,
      phone: phone || ''
    });

    const userRes = { ...newUser };
    delete userRes.passwordHash;
    res.status(201).json(userRes);
  } catch (err) {
    console.error('Error creating user:', err);
    res.status(500).json({ message: 'Internal server error.' });
  }
});

module.exports = router;
