const { betterAuth } = require('better-auth');
const { mongodbAdapter } = require('better-auth/adapters/mongodb');
const { toNodeHandler, fromNodeHeaders } = require('better-auth/node');
const env = require('../config/env');
const User = require('../models/User');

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
    databaseHooks: {
      user: {
        create: {
          after: async (user) => {
            try {
              const existing = await User.findOne({ authId: user.id });
              if (!existing) {
                await User.create({
                  authId: user.id,
                  name: user.name,
                  email: user.email,
                  phone: user.phone || '',
                  role: user.role || 'customer',
                  status: user.status || 'active',
                  avatar: user.image || '',
                });
              }
            } catch (err) {
              console.error('User sync failed:', err.message);
            }
          },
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
