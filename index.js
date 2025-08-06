import express from 'express';
import cors from 'cors';
import { ENV } from './src/configs/env.js';
import database from './src/configs/database.js';
import routes from './src/routes/index.js';

const app = express();
const PORT = ENV.PORT || 3000;

// Middleware
app.use(
  cors({
    origin: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Origin',
      'X-Requested-With',
      'Content-Type',
      'Accept',
      'Authorization',
    ],
    credentials: true,
  })
);
app.use(express.json({ limit: '10mb' })); // JSON parser with size limit
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Root route - GET only for server status
app.get('/', (req, res) => {
  res.json({
    type: 'success',
    message: `Server Started on Port: ${ENV.PORT || 3000}`,
    timestamp: new Date().toISOString(),
    status: 'running',
  });
});

// API Routes
app.use('/api', routes);

// Handle /api route specifically (when no sub-route matches)
app.use('/api', (req, res) => {
  res.status(404).json({
    success: false,
    message: 'Route not found',
    path: req.originalUrl,
    hint: 'Check available API endpoints',
  });
});

// Handle all other routes with 404
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'Route not found',
    path: req.originalUrl,
  });
});

// Global error handler
app.use((err, req, res) => {
  console.error('Error:', err);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal Server Error',
    ...(ENV.NODE_ENV === 'development' && { stack: err.stack }),
  });
});

// Database connection and server startup
async function startServer() {
    try {
         console.log('🔄 Connecting to database...');
         // Connect to MongoDB
         await database.connect();
         
         // Start the server
    const server = app.listen(PORT, () => {
      console.log(`🚀 Server Started on Port: ${PORT}`);
      console.log(`📡 API Base URL: http://localhost:${PORT}/api`);
    });

    return server;
    } catch (error) {
         console.error('❌ Failed to start server:', error.message);
         process.exit(1);
    }
}

// Start the server
async function initializeApp() {
  try {
    const serverInstance = await startServer();
    return serverInstance;
  } catch (error) {
    console.error('❌ Failed to initialize application:', error.message);
    process.exit(1);
  }
}

initializeApp();