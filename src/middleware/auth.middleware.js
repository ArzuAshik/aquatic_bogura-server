import User from '../models/User.js';
import ApiError from '../utils/ApiError.js';
import { getAuth, fromNodeHeaders } from '../lib/auth.js';

const authenticate = async (req, res, next) => {
  try {
    const auth = getAuth();
    if (!auth) {
      throw ApiError.internal('Auth not initialized');
    }

    const session = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
    });

    if (!session || !session.user) {
      throw ApiError.unauthorized('Authentication required');
    }

    // Better Auth and the User model share the "user" collection,
    // so the session user id is the User document _id.
    const appUser = await User.findById(session.user.id);
    if (!appUser || appUser.deletedAt) {
      throw ApiError.unauthorized('Authentication required');
    }
    if (appUser.status !== 'active') {
      throw ApiError.forbidden('Account is deactivated');
    }

    req.user = appUser;
    req.session = session;
    next();
  } catch (error) {
    if (error instanceof ApiError) {
      return next(error);
    }
    next(ApiError.unauthorized('Authentication failed'));
  }
};

const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return next(ApiError.unauthorized('Authentication required'));
    }
    if (!roles.includes(req.user.role)) {
      return next(ApiError.forbidden('You do not have permission'));
    }
    next();
  };
};

// Sets req.user when a valid session exists; anonymous requests pass through.
const optionalAuth = (req, res, next) => authenticate(req, res, () => next());

export { authenticate, authorize, optionalAuth };
export default { authenticate, authorize, optionalAuth };
