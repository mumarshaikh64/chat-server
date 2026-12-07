const express = require('express');
const chatController = require('../controllers/chatController');
const authMiddleware = require('../middleware/authMiddleware');

const router = express.Router();

router.post('/start', authMiddleware, chatController.startChat);
router.get('/', authMiddleware, chatController.getChats);
router.delete('/:chatId', authMiddleware, chatController.deleteChat);

module.exports = router;
