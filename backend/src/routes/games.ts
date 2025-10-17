// routes/games.ts
import { Router } from 'express';
import { authenticateToken } from '../middleware/auth';
import * as gamesController from '../controllers/gamesController';

const router = Router();

// Game listing and stats
router.get('/', authenticateToken, gamesController.getGames);
router.get('/stats', authenticateToken, gamesController.getStats);

// Ticket management
router.get('/tickets', authenticateToken, gamesController.getTickets);
router.post('/tickets/refresh', authenticateToken, gamesController.refreshTickets);
router.post('/tickets/purchase', authenticateToken, gamesController.purchaseTickets);

// Game endpoints
router.post('/pizza/start', authenticateToken, gamesController.startPizzaGame);
router.post('/pizza/end', (req, res, next) => {
  console.log('🍕🍕🍕 [ROUTE DEBUG] Pizza end API called!');
  console.log('🍕 [PIZZA END] API called with body:', JSON.stringify(req.body, null, 2));
  console.log('🍕 [PIZZA END] Headers:', req.headers.authorization ? 'Has auth token' : 'No auth token');
  console.log('🍕 [PIZZA END] URL:', req.url);
  console.log('🍕 [PIZZA END] Method:', req.method);
  next();
}, authenticateToken, gamesController.endPizzaGame);
router.post('/:gameId/start', authenticateToken, gamesController.startGame);
router.post('/end', authenticateToken, gamesController.endGame);

// Session management
router.post('/cleanup-sessions', authenticateToken, gamesController.cleanupActiveSessions);

export default router;