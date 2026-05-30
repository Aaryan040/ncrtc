const express = require('express');
const db = require('../db/db');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');

const router = express.Router();

// Get active notices for current user based on target audience rules
router.get('/', authenticateToken, async (req, res) => {
  try {
    const notices = await db.Notices.find();
    
    // Admins and Control Room operators see all notices
    if (['admin', 'control_operator'].includes(req.user.role)) {
      const hydrated = [];
      for (const n of notices) {
        const creator = await db.Users.findById(n.created_by);
        hydrated.push({
          ...n,
          creatorName: creator ? creator.fullName : 'Admin',
          readCount: (n.reads || []).length
        });
      }
      return res.json(hydrated);
    }

    // Drivers/Conductors see targeted notices
    const visibleNotices = notices.filter(n => {
      const aud = n.audience_json || {};
      
      // Target All Drivers
      if (aud.allDrivers && req.user.role === 'driver') {
        return true;
      }
      
      // Target Depot specific
      if (aud.depotId && req.user.depotId && String(aud.depotId) === String(req.user.depotId)) {
        return true;
      }
      
      // Target Role specific
      if (aud.role && req.user.role === aud.role) {
        return true;
      }

      return false;
    });

    const formatted = visibleNotices.map(n => {
      const isRead = (n.reads || []).some(r => String(r.userId) === String(req.user._id));
      const readRecord = (n.reads || []).find(r => String(r.userId) === String(req.user._id));
      
      return {
        ...n,
        isRead,
        readAt: readRecord ? readRecord.readAt : null
      };
    });

    res.json(formatted);
  } catch (err) {
    console.error('Error fetching notices:', err);
    res.status(500).json({ message: 'Internal server error.' });
  }
});

// Get unread notice count (Driver / Conductor)
router.get('/unread-count', authenticateToken, async (req, res) => {
  try {
    const notices = await db.Notices.find();
    
    const unread = notices.filter(n => {
      const aud = n.audience_json || {};
      const matchesAudience = aud.allDrivers && req.user.role === 'driver' || 
                             (aud.depotId && req.user.depotId && String(aud.depotId) === String(req.user.depotId)) ||
                             (aud.role && req.user.role === aud.role);
      
      if (!matchesAudience) return false;
      
      const isRead = (n.reads || []).some(r => String(r.userId) === String(req.user._id));
      return !isRead;
    });

    res.json({ unreadCount: unread.length });
  } catch (err) {
    console.error('Error fetching unread count:', err);
    res.status(500).json({ message: 'Internal server error.' });
  }
});

// Create Notice (Admin Only)
router.post('/', authenticateToken, authorizeRoles('admin'), async (req, res) => {
  const { title, body, audience } = req.body; // audience = { allDrivers: true/false, depotId: '...', role: '...' }

  if (!title || !body || !audience) {
    return res.status(400).json({ message: 'Title, body, and audience targeting rules are required.' });
  }

  try {
    const newNotice = await db.Notices.create({
      title,
      body,
      audience_json: audience,
      publish_at: new Date().toISOString(),
      created_by: req.user._id,
      reads: []
    });

    res.status(201).json(newNotice);
  } catch (err) {
    console.error('Error creating notice:', err);
    res.status(500).json({ message: 'Internal server error.' });
  }
});

// Mark notice as read (Driver / Conductor)
router.post('/:id/read', authenticateToken, async (req, res) => {
  try {
    const notice = await db.Notices.findById(req.params.id);
    if (!notice) {
      return res.status(404).json({ message: 'Notice not found.' });
    }

    // Check if user already read it
    const alreadyRead = (notice.reads || []).some(r => String(r.userId) === String(req.user._id));
    if (alreadyRead) {
      return res.json({ message: 'Already marked read.', notice });
    }

    const updated = await db.Notices.findByIdAndUpdate(req.params.id, {
      $push: {
        reads: {
          userId: req.user._id,
          readAt: new Date().toISOString()
        }
      }
    });

    res.json({ message: 'Notice marked as read!', notice: updated });
  } catch (err) {
    console.error('Error reading notice:', err);
    res.status(500).json({ message: 'Internal server error.' });
  }
});

// Notice Read Receipts (Admin Only)
router.get('/:id/receipts', authenticateToken, authorizeRoles('admin'), async (req, res) => {
  try {
    const notice = await db.Notices.findById(req.params.id);
    if (!notice) {
      return res.status(404).json({ message: 'Notice not found.' });
    }

    // 1. Fetch all users
    const allUsers = await db.Users.find();

    // 2. Identify the target audience of users
    const targetAudience = allUsers.filter(u => {
      const aud = notice.audience_json || {};
      
      if (aud.allDrivers && u.role === 'driver') {
        return true;
      }
      if (aud.depotId && u.depotId && String(aud.depotId) === String(u.depotId)) {
        return true;
      }
      if (aud.role && u.role === aud.role) {
        return true;
      }
      return false;
    });

    // 3. Separate into read / unread categories
    const receipts = targetAudience.map(u => {
      const readRecord = (notice.reads || []).find(r => String(r.userId) === String(u._id));
      const depot = u.depotId ? db.Depots.findById(u.depotId) : null; // Can keep synchronous/cached if needed, or simple lookup

      return {
        userId: u._id,
        fullName: u.fullName,
        username: u.username,
        role: u.role,
        depotCode: u.depotId ? 'DEP' : 'N/A', // Simple placeholder or map
        read: !!readRecord,
        readAt: readRecord ? readRecord.readAt : null
      };
    });

    res.json({
      noticeId: notice._id,
      title: notice.title,
      receipts
    });
  } catch (err) {
    console.error('Error fetching receipts:', err);
    res.status(500).json({ message: 'Internal server error.' });
  }
});

module.exports = router;
