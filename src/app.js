import express from 'express';
import cors from 'cors';
import env from './config/env.js';
import errorHandler from './middleware/error.middleware.js';
import ApiError from './utils/ApiError.js';
import routes from './routes/index.js';
import { authMiddleware } from './lib/auth.js';

const app = express();

// Middleware
app.use(cors({ origin: env.corsOrigin, credentials: true }));

// Better Auth handler — must be before express.json()
app.use(authMiddleware);

// Large enough for products carrying base64 images (5 x ~150 KB)
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true }));


// API routes
app.use('/api', routes);

// Health check
app.get('/health', (req, res) => {
  res.json({ success: true, message: 'Server is running', data: null });
});

// 404 handler
app.use((req, res, next) => {
  next(ApiError.notFound(`Route ${req.originalUrl} not found`));
});

// Global error handler
app.use(errorHandler);

export default app;
