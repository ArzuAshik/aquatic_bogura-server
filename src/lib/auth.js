const { betterAuth } = require('better-auth');
const { mongodbAdapter } = require('better-auth/adapters/mongodb');
const { toNodeHandler, fromNodeHeaders } = require('better-auth/node');
const env = require('../config/env');

let _auth = null;

function getDb() {
  const mongoose = require('mongoose');
  return mongoose.connection.getClient().db();
}

function initAuth() {
  if (_auth) return _auth;

  const db = getDb();

  _auth = betterAuth({
    database: mongodbAdapter(db),
    secret: env.betterAuthSecret,
    baseURL: env.betterAuthUrl,
    trustedOrigins: [env.corsOrigin],
    emailAndPassword: {
      enabled: true,
      autoSignIn: true,
    },
    databaseHooks: {
      session: {
        create: {
          // Refuse login for deactivated or deleted accounts (same rule as the client's auth).
          before: async (session) => {
            const { ObjectId } = require('mongodb');
            const { APIError } = require('better-auth/api');
            const user = await db.collection('user').findOne({ _id: new ObjectId(String(session.userId)) });
            if (user?.deletedAt || (user?.status && user.status !== 'active')) {
              throw new APIError('FORBIDDEN', { message: 'This account is deactivated. Please contact the shop.' });
            }
          },
        },
      },
    },
    user: {
      additionalFields: {
        phone: {
          type: 'string',
          required: false,
          input: true,
        },
        role: {
          type: 'string',
          required: true,
          defaultValue: 'customer',
          input: false,
        },
        status: {
          type: 'string',
          required: true,
          defaultValue: 'active',
          input: false,
        },
      },
    },
  });

  return _auth;
}

let _handler = null;

function getHandler() {
  if (!_handler) {
    const auth = initAuth();
    _handler = toNodeHandler(auth);
  }
  return _handler;
}

/** Express middleware — mounts better-auth handler for /api/auth/* */
const authMiddleware = (req, res, next) => {
  if (req.path.startsWith('/api/auth')) {
    return getHandler()(req, res, next);
  }
  next();
};

module.exports = {
  initAuth,
  getAuth: () => {
    if (!_auth) initAuth();
    return _auth;
  },
  authMiddleware,
  fromNodeHeaders,
};
