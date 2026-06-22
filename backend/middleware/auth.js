const { clerkMiddleware, getAuth } = require('@clerk/express');

// Attach Clerk auth to every request (sets req.auth)
const attachAuth = clerkMiddleware();

// Require a valid Clerk session
function requireAuth(req, res, next) {
  const auth = getAuth(req);
  if (!auth?.userId) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  next();
}

// Require a specific role stored in Clerk session claims (publicMetadata.role)
function requireRole(roles) {
  return (req, res, next) => {
    const auth = getAuth(req);
    if (!auth?.userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
    const role = auth.sessionClaims?.metadata?.role || auth.sessionClaims?.publicMetadata?.role;
    if (!roles.includes(role)) {
      return res.status(403).json({ error: 'Forbidden: insufficient role' });
    }
    next();
  };
}

module.exports = { attachAuth, requireAuth, requireRole };
