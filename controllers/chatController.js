const ChatModel = require('../models/chatModel');
const UserModel = require('../models/userModel');
const { isUserOnline } = require('../sockets/presence');

exports.startChat = (req, res) => {
  try {
    const targetUsername = (req.body.targetUsername || '').trim().toLowerCase();
    if (!targetUsername) {
      return res.status(400).json({ error: 'targetUsername is required' });
    }

    const targetRow = UserModel.findByUsername(targetUsername);
    if (!targetRow) {
      return res.status(404).json({ error: 'User not found' });
    }

    if (targetRow.id === req.user.id) {
      return res.status(400).json({ error: 'Cannot start a chat with yourself' });
    }

    const chat = ChatModel.findOrCreate(req.user.id, targetRow.id);
    const peer = UserModel.findById(targetRow.id);

    return res.json({
      chat: {
        id: chat.id,
        updatedAt: chat.updated_at,
        unreadCount: 0,
        peer: {
          ...peer,
          isOnline: isUserOnline(peer.id),
        },
        lastMessage: null,
      },
    });
  } catch (err) {
    console.error('Start chat error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

exports.getChats = (req, res) => {
  try {
    const chats = ChatModel.getUserChats(req.user.id).map((chat) => ({
      ...chat,
      peer: {
        ...chat.peer,
        isOnline: isUserOnline(chat.peer.id),
      },
    }));

    return res.json({ chats });
  } catch (err) {
    console.error('Get chats error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
};
