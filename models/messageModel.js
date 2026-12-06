const crypto = require('crypto');
const db = require('../config/db');

function formatMessage(row) {
  if (!row) return null;
  return {
    id: row.id,
    chatId: row.chat_id,
    sender: row.sender_id,
    receiver: row.receiver_id,
    type: row.type,
    text: row.text,
    fileUrl: row.file_url,
    duration: row.duration || 0,
    status: row.status,
    createdAt: row.created_at,
  };
}

const MessageModel = {
  create({ chatId, sender, receiver, type, text = null, fileUrl = null, duration = 0, status = 'sent' }) {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();

    db.prepare(`
      INSERT INTO messages (id, chat_id, sender_id, receiver_id, type, text, file_url, duration, status, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, chatId, sender, receiver, type, text, fileUrl, duration, status, now);

    const row = db.prepare('SELECT * FROM messages WHERE id = ?').get(id);
    return formatMessage(row);
  },

  getByChatId(chatId, page = 1, limit = 30) {
    const offset = (page - 1) * limit;
    const rows = db
      .prepare(`
        SELECT * FROM messages
        WHERE chat_id = ?
        ORDER BY created_at DESC
        LIMIT ? OFFSET ?
      `)
      .all(chatId, limit, offset);

    // Return chronological order (oldest -> newest) for display
    return rows.reverse().map(formatMessage);
  },

  updateStatus(messageId, status) {
    db.prepare('UPDATE messages SET status = ? WHERE id = ?').run(status, messageId);
  },

  markChatSeen(chatId, receiverId) {
    const unseen = db
      .prepare(`
        SELECT id, sender_id FROM messages
        WHERE chat_id = ? AND receiver_id = ? AND status != 'seen'
      `)
      .all(chatId, receiverId);

    if (unseen.length === 0) return [];

    db.prepare(`
      UPDATE messages
      SET status = 'seen'
      WHERE chat_id = ? AND receiver_id = ? AND status != 'seen'
    `).run(chatId, receiverId);

    return unseen.map((m) => m.id);
  },

  markPendingDelivered(receiverId) {
    const pending = db
      .prepare(`
        SELECT id, chat_id, sender_id FROM messages
        WHERE receiver_id = ? AND status = 'sent'
      `)
      .all(receiverId);

    if (pending.length === 0) return [];

    db.prepare(`
      UPDATE messages
      SET status = 'delivered'
      WHERE receiver_id = ? AND status = 'sent'
    `).run(receiverId);

    return pending;
  },
};

module.exports = MessageModel;
