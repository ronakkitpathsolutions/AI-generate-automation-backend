import express from 'express';
import { 
  executeTest,
  getAllTests, 
  getTestById, 
  deleteTest,
  getTestActions,
  getRecordedActions 
} from '../controllers/tests.controller.js';
import { validateTest } from '../middlewares/tests.middleware.js';

const router = express.Router();

// POST /api/tests - Execute a new test
router.post('/', validateTest, executeTest);

// GET /api/tests - Get all tests
router.get('/', getAllTests);

// GET /api/tests/actions - Get recorded actions for a URL
router.get('/actions', getRecordedActions);

// GET /api/tests/:id - Get test by ID
router.get('/:id', getTestById);

// GET /api/tests/:id/actions - Get recorded actions for a specific test ID
router.get('/:id/actions', getTestActions);

// DELETE /api/tests/:id - Delete test
router.delete('/:id', deleteTest);

export default router;
