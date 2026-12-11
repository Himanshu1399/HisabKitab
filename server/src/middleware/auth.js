const jwt = require('jsonwebtoken');

const pool = require('../config/db');

async function authenticate(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Authentication required' });
  }

  let decoded;
  try {
    decoded = jwt.verify(authHeader.split(' ')[1], process.env.JWT_SECRET);
  } catch (error) {
    return res.status(401).json({ message: 'Invalid or expired token' });
  }

  try {
    // Re-check the user in the DB on every request: revocation and role changes apply immediately
    const result = await pool.query(
      'SELECT id, shop_id, name, email, role, is_active FROM users WHERE id = $1',
      [decoded.id]
    );
    const user = result.rows[0];

    if (!user) {
      return res.status(401).json({ message: 'Account no longer exists' });
    }
    if (!user.is_active) {
      return res.status(403).json({ message: 'This account has been deactivated' });
    }

    // Trust the database for identity, role and shop, not the (possibly stale) token
    req.user = { ...decoded, id: user.id, shop_id: user.shop_id, name: user.name, email: user.email, role: user.role };
    return next();
  } catch (error) {
    console.error('Auth lookup error:', error);
    return res.status(500).json({ message: 'Authentication check failed' });
  }
}



/**
 * Verifies the Bearer JWT from the Authorization header
 * and attaches { id, name, email, role } to req.user.
 */
function authenticate(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Authentication required' });
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    return next();
  } catch (error) {
    return res.status(401).json({ message: 'Invalid or expired token' });
  }
}

/**
 * Role-Based Access Control (RBAC) middleware.
 * Example: authorize('OWNER') blocks STAFF with 403 Forbidden.
 */
function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        message: 'Access denied: insufficient permissions',
      });
    }
    return next();
  };
}

module.exports = { authenticate, authorize };
