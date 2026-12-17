import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.middleware.js';
import agent from '../controllers/agent.controller.js';

const router = Router();
router.use(authenticate, authorize('admin'));

router.get('/chats', agent.list);
router.post('/chats', agent.create);
router.get('/chats/:id', agent.get);
router.delete('/chats/:id', agent.remove);
router.post('/chats/:id/messages', agent.sendMessage); // streams (SSE)
router.post('/chats/:id/decisions', agent.decide); // streams (SSE)
router.post('/chats/:id/retry', agent.retry); // streams (SSE)

export default router;
