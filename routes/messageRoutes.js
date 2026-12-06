const express = require('express');
const messageController = require('../controllers/messageController');
const authMiddleware = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/:chatId', authMiddleware, messageController.getMessages);

module.exports = router;
