const jwt = require('jsonwebtoken');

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
