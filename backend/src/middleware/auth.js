const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'supersecretncrtckey12345!';

function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer <token>

  if (!token) {
    return res.status(401).json({ message: 'Access denied. No session token provided.' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    res.status(403).json({ message: 'Invalid or expired session token.' });
  }
}

function authorizeRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Unauthorized. Please login.' });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ 
        message: `Forbidden. Role '${req.user.role}' is not authorized to perform this action.` 
      });
    }

    next();
  };
}

// Security: Check if user has visibility to specific depot data
function hasDepotAccess(user, targetDepotId) {
  if (!user) return false;
  
  // Global operators can view everything
  if (['admin', 'control_operator'].includes(user.role)) {
    return true;
  }
  
  // Depot managers and drivers must match their assigned depot
  if (targetDepotId && user.depotId && String(targetDepotId) === String(user.depotId)) {
    return true;
  }
  
  return false;
}

module.exports = {
  authenticateToken,
  authorizeRoles,
  hasDepotAccess
};
