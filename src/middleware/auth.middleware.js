const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const { getAuth, fromNodeHeaders } = require('../lib/auth');

const authenticate = async (req, res, next) => {
  try {
    const auth = getAuth();
    if (!auth) {
      throw ApiError.internal('Auth not initialized');
    }

    const session = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
    });
    console.log("🚀 ~ authenticate ~ session:", session)

    if (!session || !session.user) {
      throw ApiError.unauthorized('Authentication required');
    }



    // Upsert app-side user record on the fly so Mongoose model stays populated
    // for features that use it (addresses, etc.)
    let appUser = await User.findOne();
    console.log("🚀 ~ authenticate ~ appUser:", appUser)
  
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

module.exports = { authenticate, authorize };
