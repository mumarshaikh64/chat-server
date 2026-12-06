const ChatModel = require('../models/chatModel');
const MessageModel = require('../models/messageModel');

exports.getMessages = (req, res) => {
  try {
    const { chatId } = req.params;
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = 30;

    if (!ChatModel.isParticipant(chatId, req.user.id)) {
      return res.status(403).json({ error: 'Access denied to this chat' });
    }

    const messages = MessageModel.getByChatId(chatId, page, limit);
    return res.json({
      messages,
      page,
      hasMore: messages.length === limit,
    });
  } catch (err) {
    console.error('Get messages error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
};
