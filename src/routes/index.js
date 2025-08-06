import express from 'express';
import actionsRoutes from './actions.routes.js';
import testsRoutes from './tests.routes.js';

const router = express.Router();

// Health check route
router.get('/health', (req, res) => {
  res.json({
    success: true,
    message: 'API is healthy',
    timestamp: new Date().toISOString(),
    version: '1.0.0'
  });
});

// API Routes
router.use('/actions', actionsRoutes);
router.use('/tests', testsRoutes);

// API info route
router.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'Welcome to Testing Automation Backend API',
    version: '1.0.0',
    endpoints: {
      health: '/api/health',
      actions: '/api/actions',
      tests: '/api/tests'
    },
    timestamp: new Date().toISOString()
  });
});

export default router;