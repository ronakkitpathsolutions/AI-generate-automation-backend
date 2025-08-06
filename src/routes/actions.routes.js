import express from 'express';
import { 
  getAllActions, 
  getActionById, 
  createAction, 
  updateAction, 
  deleteAction 
} from '../controllers/actions.controller.js';
import { validateAction } from '../middlewares/actions.middleware.js';

const router = express.Router();

// GET /api/actions - Get all actions
router.get('/', getAllActions);

// GET /api/actions/:id - Get action by ID
router.get('/:id', getActionById);

// POST /api/actions - Create new action
router.post('/', validateAction, createAction);

// PUT /api/actions/:id - Update action
router.put('/:id', validateAction, updateAction);

// DELETE /api/actions/:id - Delete action
router.delete('/:id', deleteAction);

export default router;