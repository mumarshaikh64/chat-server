const jwt = require('jsonwebtoken');
const UserModel = require('../models/userModel');
const ChatModel = require('../models/chatModel');
const MessageModel = require('../models/messageModel');
const pushService = require('../services/pushService');
const {
  activeCalls,
  addUserSocket,
  removeUserSocket,
  getUserSockets,
  isUserOnline,
} = require('./presence');

function emitToUser(io, targetUserId, event, payload) {
  const sockets = getUserSockets(targetUserId);
  for (const socketId of sockets) {
    io.to(socketId).emit(event, payload);
  }
}

function setupSocket(io) {
  // Authenticate socket connection via JWT in handshake
  io.use((socket, next) => {
    const authToken = socket.handshake.auth && socket.handshake.auth.token;
    const headerAuth = socket.handshake.headers && socket.handshake.headers.authorization;
    const token =
      authToken ||
      (headerAuth && headerAuth.startsWith('Bearer ') ? headerAuth.split(' ')[1] : null);

    if (!token) {
      return next(new Error('Authentication error: missing token'));
    }

    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      socket.user = { id: decoded.id, username: decoded.username };
      return next();
    } catch (err) {
      return next(new Error('Authentication error: invalid token'));
    }
  });

  io.on('connection', (socket) => {
    const userId = socket.user.id;
    const socketCount = addUserSocket(userId, socket.id);

    // Notify others if user just came online
    if (socketCount === 1) {
      socket.broadcast.emit('user_online', { userId });

      // Mark any pending 'sent' messages to this user as 'delivered'
      const delivered = MessageModel.markPendingDelivered(userId);
      for (const item of delivered) {
        emitToUser(io, item.sender_id, 'message_delivered', {
          messageId: item.id,
          chatId: item.chat_id,
        });
      }
    }

    // 1. Real-time messaging
    socket.on('send_message', (data) => {
      try {
        const { chatId, receiverId, type = 'text', text, fileUrl, duration = 0, tempId } = data || {};
        if (!chatId || !receiverId) return;
        if (!ChatModel.isParticipant(chatId, userId)) return;

        const message = MessageModel.create({
          chatId,
          sender: userId,
          receiver: receiverId,
          type,
          text: text || null,
          fileUrl: fileUrl || null,
          duration: duration || 0,
          status: 'sent',
        });

        ChatModel.touch(chatId);

        const payload = { ...message, tempId };

        // Deliver to sender's devices and receiver's devices
        emitToUser(io, userId, 'receive_message', payload);
        emitToUser(io, receiverId, 'receive_message', message);

        // If receiver is currently online, mark as delivered immediately
        if (isUserOnline(receiverId)) {
          MessageModel.updateStatus(message.id, 'delivered');
          emitToUser(io, userId, 'message_delivered', {
            messageId: message.id,
            chatId,
          });
        } else {
          // Receiver is offline (e.g. web tab closed) -> send Web Push
          const senderUser = UserModel.findById(userId);
          const preview = type === 'text'
            ? (text || '')
            : (type === 'image' ? '📷 Photo' : '🎤 Voice message');
          pushService.sendPushToUser(receiverId, {
            title: senderUser ? senderUser.displayName : 'New Message',
            body: preview,
            chatId,
          });
        }
      } catch (err) {
        console.error('send_message error:', err);
      }
    });

    // 2. Typing indicators
    socket.on('typing', ({ chatId, to } = {}) => {
      if (!chatId || !to) return;
      emitToUser(io, to, 'typing', { chatId, userId, isTyping: true });
    });

    socket.on('stop_typing', ({ chatId, to } = {}) => {
      if (!chatId || !to) return;
      emitToUser(io, to, 'typing', { chatId, userId, isTyping: false });
    });

    // 3. Seen receipts
    socket.on('message_seen', ({ chatId, senderId } = {}) => {
      try {
        if (!chatId || !senderId) return;
        const messageIds = MessageModel.markChatSeen(chatId, userId);
        if (messageIds.length > 0) {
          emitToUser(io, senderId, 'message_seen', {
            chatId,
            seenBy: userId,
            messageIds,
          });
        }
      } catch (err) {
        console.error('message_seen error:', err);
      }
    });

    // 4. WebRTC Signaling
    socket.on('call_user', ({ to, type, offer } = {}) => {
      if (!to || !offer) return;

      if (!isUserOnline(to)) {
        socket.emit('end_call', { from: to, reason: 'offline' });
        return;
      }

      if (activeCalls.has(to) || activeCalls.has(userId)) {
        socket.emit('call_busy', { from: to });
        return;
      }

      const caller = UserModel.findById(userId);
      emitToUser(io, to, 'incoming_call', {
        from: userId,
        caller,
        type: type || 'audio',
        offer,
      });
    });

    socket.on('answer_call', ({ to, answer } = {}) => {
      if (!to || !answer) return;
      activeCalls.set(userId, to);
      activeCalls.set(to, userId);
      emitToUser(io, to, 'answer_call', { from: userId, answer });
    });

    socket.on('ice_candidate', ({ to, candidate } = {}) => {
      if (!to || !candidate) return;
      emitToUser(io, to, 'ice_candidate', { from: userId, candidate });
    });

    socket.on('reject_call', ({ to } = {}) => {
      if (!to) return;
      activeCalls.delete(userId);
      activeCalls.delete(to);
      emitToUser(io, to, 'reject_call', { from: userId });
    });

    socket.on('end_call', ({ to } = {}) => {
      if (!to) return;
      activeCalls.delete(userId);
      activeCalls.delete(to);
      emitToUser(io, to, 'end_call', { from: userId });
    });

    socket.on('call_busy', ({ to } = {}) => {
      if (!to) return;
      emitToUser(io, to, 'call_busy', { from: userId });
    });

    // 5. Disconnect handling
    socket.on('disconnect', () => {
      const remaining = removeUserSocket(userId, socket.id);
      if (remaining === 0) {
        const lastSeen = UserModel.updateLastSeen(userId);
        socket.broadcast.emit('user_offline', { userId, lastSeen });

        if (activeCalls.has(userId)) {
          const peerId = activeCalls.get(userId);
          activeCalls.delete(userId);
          activeCalls.delete(peerId);
          emitToUser(io, peerId, 'end_call', {
            from: userId,
            reason: 'disconnected',
          });
        }
      }
    });
  });
}

module.exports = setupSocket;
