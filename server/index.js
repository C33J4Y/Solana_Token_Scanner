require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });

const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const helmet = require('helmet');
const path = require('path');

const { runMigrations } = require('./database/migrations');
const setupRoutes = require('./routes');
const setupSockets = require('./services/socketManager');
const { createScheduler } = require('./services/scheduler');
const { startHealthMonitor, stopHealthMonitor } = require('./services/healthMonitor');
const logger = require('./utils/logger');

const PORT = process.env.PORT || 3001;

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: ['http://localhost:5173', 'http://localhost:3000'],
    methods: ['GET', 'POST'],
  },
});

// Middleware
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({ origin: ['http://localhost:5173', 'http://localhost:3000'] }));
app.use(express.json());

// Database initialization
runMigrations();

// Socket.IO setup
const socketManager = setupSockets(io);

// REST routes
setupRoutes(app, socketManager);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: Date.now() });
});

// 404 handler for unknown API routes
app.use('/api/*', (req, res) => {
  res.status(404).json({ error: true, message: `Not found: ${req.method} ${req.originalUrl}` });
});

// Global error handling middleware
app.use((err, req, res, _next) => {
  logger.error(`Unhandled error on ${req.method} ${req.originalUrl}: ${err.message}`);
  res.status(500).json({
    error: true,
    message: process.env.NODE_ENV === 'production' ? 'Internal server error' : err.message,
  });
});

// Start scheduler
const scheduler = createScheduler(socketManager);

// API health monitor — keeps dashboard status lights reflecting real reachability
startHealthMonitor();

// Graceful shutdown
function shutdown() {
  logger.info('Shutting down...');
  stopHealthMonitor();
  scheduler.stopAll();
  io.close();
  server.close(() => {
    logger.info('Server closed');
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

// Catch unhandled promise rejections so the process doesn't crash (BUG-001)
process.on('unhandledRejection', (reason) => {
  logger.error(`Unhandled rejection: ${reason instanceof Error ? reason.message : reason}`);
});

server.listen(PORT, () => {
  logger.info(`Server running on port ${PORT}`);
});

module.exports = { app, server, io };
