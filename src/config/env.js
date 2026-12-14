const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const env = {
  port: parseInt(process.env.PORT, 10) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',

  mongoUri: process.env.MONGO_URI || 'mongodb://localhost:27017/aquatic_bogura',

  jwtSecret: process.env.JWT_SECRET || 'fallback-secret',
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET || 'fallback-refresh-secret',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '15m',
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',

  maxFileSize: parseInt(process.env.MAX_FILE_SIZE, 10) || 5 * 1024 * 1024,

  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',

  betterAuthSecret: process.env.BETTER_AUTH_SECRET || 'change-me-at-least-32-chars-long-better-auth',
  betterAuthUrl: process.env.BETTER_AUTH_URL || 'http://localhost:5000',

  // Where the AI agent calls the shop's own API. Vercel has no local port, so it uses the production domain.
  // ponytail: preview deployments also call production; set API_SELF_URL on previews if that matters
  selfUrl: process.env.API_SELF_URL
    || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : `http://127.0.0.1:${parseInt(process.env.PORT, 10) || 5000}`),

  deepseekApiKey: process.env.DEEPSEEK_API_KEY || '',
  deepseekBaseUrl: process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com',
  deepseekModel: process.env.DEEPSEEK_MODEL || 'deepseek-flash',

  reminderOffsetDays: parseInt(process.env.REMINDER_OFFSET_DAYS, 10) || 10,

  isDev: (process.env.NODE_ENV || 'development') === 'development',
  isProd: process.env.NODE_ENV === 'production',
};

module.exports = env;
