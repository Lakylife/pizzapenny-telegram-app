// routes/tasks.ts
import { Router } from 'express';
import { authenticateToken } from '../middleware/auth';
import * as tasksController from '../controllers/tasksController';

const router = Router();

router.get('/', authenticateToken, tasksController.getTasks);
router.get('/my-tasks', authenticateToken, tasksController.getUserTasks);
router.get('/:taskId/verify', authenticateToken, tasksController.verifyTask);
router.post('/:taskId/complete', authenticateToken, tasksController.completeTask);

export default router;