const crypto = require('crypto');
const db = require('../config/db');

function sanitizeUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name,
    lastSeen: row.last_seen,
    createdAt: row.created_at,
  };
}

const UserModel = {
  create({ username, passwordHash, displayName }) {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const stmt = db.prepare(`
      INSERT INTO users (id, username, password_hash, display_name, last_seen, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    stmt.run(id, username, passwordHash, displayName || username, now, now);
    return this.findById(id);
  },

  findByUsername(username) {
    return db
      .prepare('SELECT * FROM users WHERE username = ? COLLATE NOCASE')
      .get(username);
  },

  findById(id) {
    const row = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
    return sanitizeUser(row);
  },

  searchByUsername(query, excludeUserId, limit = 20) {
    const rows = db
      .prepare(`
        SELECT id, username, display_name, last_seen, created_at
        FROM users
        WHERE username LIKE ? AND id != ?
        ORDER BY username ASC
        LIMIT ?
      `)
      .all(`%${query}%`, excludeUserId, limit);
    return rows.map(sanitizeUser);
  },

  updateLastSeen(userId) {
    const now = new Date().toISOString();
    db.prepare('UPDATE users SET last_seen = ? WHERE id = ?').run(now, userId);
    return now;
  },

  getAllWithStats() {
    return db
      .prepare(`
        SELECT
          u.id,
          u.username,
          u.display_name,
          u.last_seen,
          u.created_at,
          (SELECT COUNT(*) FROM chats c WHERE c.user1_id = u.id OR c.user2_id = u.id) AS chat_count,
          (SELECT COUNT(*) FROM messages m WHERE m.sender_id = u.id) AS message_count
        FROM users u
        ORDER BY u.created_at DESC
      `)
      .all()
      .map((r) => ({
        ...sanitizeUser(r),
        chatCount: r.chat_count || 0,
        messageCount: r.message_count || 0,
      }));
  },

  deleteById(id) {
    const result = db.prepare('DELETE FROM users WHERE id = ?').run(id);
    return result.changes > 0;
  },
};

module.exports = UserModel;
