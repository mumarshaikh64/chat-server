const UserModel = require('../models/userModel');
const { isUserOnline } = require('../sockets/presence');

exports.searchUsers = (req, res) => {
  try {
    const query = (req.query.username || '').trim();
    if (!query) {
      return res.json({ users: [] });
    }

    const users = UserModel.searchByUsername(query, req.user.id).map((u) => ({
      ...u,
      isOnline: isUserOnline(u.id),
    }));

    return res.json({ users });
  } catch (err) {
    console.error('Search users error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
};
