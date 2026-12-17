import mongoose from 'mongoose';
import { ObjectId } from 'mongodb';
import { betterAuth } from 'better-auth';
import { APIError } from 'better-auth/api';
import { mongodbAdapter } from 'better-auth/adapters/mongodb';
import { toNodeHandler, fromNodeHeaders } from 'better-auth/node';
import env from '../config/env.js';

let _auth = null;

function getDb() {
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

const getAuth = () => {
  if (!_auth) initAuth();
  return _auth;
};

export { initAuth, getAuth, authMiddleware, fromNodeHeaders };
export default { initAuth, getAuth, authMiddleware, fromNodeHeaders };
