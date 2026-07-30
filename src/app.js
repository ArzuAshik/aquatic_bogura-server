const express = require('express');
const cors = require('cors');
const path = require('path');
const env = require('./config/env');
const errorHandler = require('./middleware/error.middleware');
const ApiError = require('./utils/ApiError');
const routes = require('./routes');
const { authMiddleware } = require('./lib/auth');

const app = express();

// Middleware
app.use(cors({ origin: env.corsOrigin, credentials: true }));

// Better Auth handler — must be before express.json()
app.use(authMiddleware);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Static files for uploads
app.use('/uploads', express.static(path.resolve(__dirname, '..', 'uploads')));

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

module.exports = app;
