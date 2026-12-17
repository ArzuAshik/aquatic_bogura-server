import User from '../models/User.js';
import ApiError from '../utils/ApiError.js';
import { getAuth, fromNodeHeaders } from '../lib/auth.js';

const register = async ({ name, email, password, phone }) => {
  const auth = getAuth();
  if (!auth) throw ApiError.internal('Auth not initialized');

  // Use better-auth's server API to create user
  const result = await auth.api.signUpEmail({
    body: { name, email, password, phone },
  });

  // databaseHooks creates our Mongoose User; find by authId
  const user = await User.findOne({ authId: result.user.id });
  if (!user) {
    // Sync fallback — should not happen if hook works
    throw ApiError.internal('User sync failed');
  }

  return {
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      avatar: user.avatar,
    },
    session: result.session,
  };
};

const login = async ({ email, password }) => {
  const auth = getAuth();
  if (!auth) throw ApiError.internal('Auth not initialized');

  const result = await auth.api.signInEmail({
    body: { email, password },
  });

  const user = await User.findOne({ authId: result.user.id });
  if (!user) throw ApiError.unauthorized('User not found');
  if (user.status !== 'active') throw ApiError.forbidden('Account is deactivated');

  return {
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      avatar: user.avatar,
    },
    session: result.session,
  };
};

const refreshToken = async (/* unused — better-auth handles sessions */) => {
  throw ApiError.badRequest('Session refresh is handled automatically by better-auth');
};

const logout = async (userId, headers) => {
  const auth = getAuth();
  if (!auth) throw ApiError.internal('Auth not initialized');

  await auth.api.signOut({
    headers: fromNodeHeaders(headers),
  });
};

const changePassword = async (userId, currentPassword, newPassword) => {
  const auth = getAuth();
  if (!auth) throw ApiError.internal('Auth not initialized');

  try {
    await auth.api.changePassword({
      body: { currentPassword, newPassword },
    });
  } catch (err) {
    if (err.message?.includes('password')) {
      throw ApiError.badRequest(err.message);
    }
    throw err;
  }
};

const forgotPassword = async (email) => {
  const auth = getAuth();
  if (!auth) throw ApiError.internal('Auth not initialized');

  await auth.api.requestPasswordReset({
    body: { email },
  });
};

const resetPassword = async (token, password) => {
  const auth = getAuth();
  if (!auth) throw ApiError.internal('Auth not initialized');

  await auth.api.resetPassword({
    body: { token, password },
  });
};

export { register, login, refreshToken, logout, changePassword, forgotPassword, resetPassword };
export default { register, login, refreshToken, logout, changePassword, forgotPassword, resetPassword };
