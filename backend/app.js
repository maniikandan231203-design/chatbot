const express = require('express');
const cors = require('cors');
const apiRoutes = require('./routes/api');
const errorHandler = require('./middleware/errorHandler');
const config = require('./config/environment');

const app = express();

// Configure CORS to allow React frontend connection
const allowedOrigins = config.ALLOWED_ORIGINS === '*' ? '*' : config.ALLOWED_ORIGINS.split(',');
app.use(cors({
  origin: allowedOrigins
}));

// Parse JSON request bodies
app.use(express.json());

// Setup API routes
app.use('/api', apiRoutes);

// Legacy webhook route compatibility (allows POST /webhook/chatbot directly at root)
app.use('/', apiRoutes);

// Simple health check at root
app.get('/health', (req, res) => {
  res.json({ status: 'healthy', timestamp: new Date() });
});

// Centralized error handler
app.use(errorHandler);

module.exports = app;
