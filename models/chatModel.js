const crypto = require('crypto');
const db = require('../config/db');

const ChatModel = {
  /**
   * Finds an existing 1-to-1 chat between two users or creates a new one.
   * User IDs are sorted so (A, B) and (B, A) always map to the same row.
   */
  findOrCreate(userAId, userBId) {
    const [user1Id, user2Id] =
      userAId < userBId ? [userAId, userBId] : [userBId, userAId];

    const existing = db
      .prepare('SELECT * FROM chats WHERE user1_id = ? AND user2_id = ?')
      .get(user1Id, user2Id);

    if (existing) {
      return existing;
    }

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO chats (id, user1_id, user2_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?)
    `).run(id, user1Id, user2Id, now, now);

    return db.prepare('SELECT * FROM chats WHERE id = ?').get(id);
  },

  findById(chatId) {
    return db.prepare('SELECT * FROM chats WHERE id = ?').get(chatId);
  },

  isParticipant(chatId, userId) {
    const chat = this.findById(chatId);
    if (!chat) return false;
    return chat.user1_id === userId || chat.user2_id === userId;
  },

  touch(chatId) {
    const now = new Date().toISOString();
    db.prepare('UPDATE chats SET updated_at = ? WHERE id = ?').run(now, chatId);
  },

  deleteById(chatId) {
    const result = db.prepare('DELETE FROM chats WHERE id = ?').run(chatId);
    return result.changes > 0;
  },

  /**
   * Returns all chats for a user along with the peer user's info and last message.
   */
  getUserChats(userId) {
    const rows = db
      .prepare(`
        SELECT
          c.id AS chat_id,
          c.updated_at AS chat_updated_at,
          u.id AS peer_id,
          u.username AS peer_username,
          u.display_name AS peer_display_name,
          u.last_seen AS peer_last_seen,
          m.id AS last_msg_id,
          m.sender_id AS last_msg_sender,
          m.receiver_id AS last_msg_receiver,
          m.type AS last_msg_type,
          m.text AS last_msg_text,
          m.file_url AS last_msg_file_url,
          m.duration AS last_msg_duration,
          m.status AS last_msg_status,
          m.created_at AS last_msg_created_at,
          (
            SELECT COUNT(*) FROM messages um
            WHERE um.chat_id = c.id
              AND um.receiver_id = ?
              AND um.status != 'seen'
          ) AS unread_count
        FROM chats c
        JOIN users u
          ON u.id = CASE WHEN c.user1_id = ? THEN c.user2_id ELSE c.user1_id END
        LEFT JOIN messages m
          ON m.id = (
            SELECT m2.id FROM messages m2
            WHERE m2.chat_id = c.id
            ORDER BY m2.created_at DESC
            LIMIT 1
          )
        WHERE c.user1_id = ? OR c.user2_id = ?
        ORDER BY COALESCE(m.created_at, c.updated_at) DESC
      `)
      .all(userId, userId, userId, userId);

    return rows.map((r) => ({
      id: r.chat_id,
      updatedAt: r.chat_updated_at,
      unreadCount: r.unread_count || 0,
      peer: {
        id: r.peer_id,
        username: r.peer_username,
        displayName: r.peer_display_name,
        lastSeen: r.peer_last_seen,
      },
      lastMessage: r.last_msg_id
        ? {
            id: r.last_msg_id,
            chatId: r.chat_id,
            sender: r.last_msg_sender,
            receiver: r.last_msg_receiver,
            type: r.last_msg_type,
            text: r.last_msg_text,
            fileUrl: r.last_msg_file_url,
            duration: r.last_msg_duration,
            status: r.last_msg_status,
            createdAt: r.last_msg_created_at,
          }
        : null,
    }));
  },
};

module.exports = ChatModel;
