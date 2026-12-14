const { Router } = require('express');
const { authenticate, authorize } = require('../middleware/auth.middleware');
const agent = require('../controllers/agent.controller');

const router = Router();
router.use(authenticate, authorize('admin'));

router.get('/chats', agent.list);
router.post('/chats', agent.create);
router.get('/chats/:id', agent.get);
router.delete('/chats/:id', agent.remove);
router.post('/chats/:id/messages', agent.sendMessage); // streams (SSE)
router.post('/chats/:id/decisions', agent.decide); // streams (SSE)
router.post('/chats/:id/retry', agent.retry); // streams (SSE)

module.exports = router;
