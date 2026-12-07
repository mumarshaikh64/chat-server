const UserModel = require('../models/userModel');
const { isUserOnline, getUserSockets } = require('../sockets/presence');

exports.requireAdmin = (req, res, next) => {
  const expected = process.env.ADMIN_SECRET || 'admin123';
  const provided = req.headers['x-admin-secret'];
  if (!provided || provided !== expected) {
    return res.status(401).json({ error: 'Invalid admin secret' });
  }
  return next();
};

exports.listUsers = (_req, res) => {
  try {
    const users = UserModel.getAllWithStats().map((u) => ({
      ...u,
      isOnline: isUserOnline(u.id),
    }));
    return res.json({ users });
  } catch (err) {
    console.error('Admin listUsers error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

exports.deleteUser = (req, res) => {
  try {
    const { userId } = req.params;
    const existing = UserModel.findById(userId);
    if (!existing) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Disconnect any active sockets for the deleted user
    const io = req.app.get('io');
    if (io) {
      for (const sid of getUserSockets(userId)) {
        const sock = io.sockets.sockets.get(sid);
        if (sock) sock.disconnect(true);
      }
    }

    UserModel.deleteById(userId);
    return res.json({ deleted: true, userId });
  } catch (err) {
    console.error('Admin deleteUser error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
};
