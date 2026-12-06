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
};

module.exports = UserModel;
