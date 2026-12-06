const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const UserModel = require('../models/userModel');

function signToken(user) {
  return jwt.sign(
    { id: user.id, username: user.username },
    process.env.JWT_SECRET,
    { expiresIn: '30d' }
  );
}

const USERNAME_REGEX = /^[a-zA-Z0-9_.-]{3,24}$/;

exports.register = async (req, res) => {
  try {
    const rawUsername = (req.body.username || '').trim().toLowerCase();
    const password = req.body.password || '';
    const displayName = (req.body.displayName || '').trim() || rawUsername;

    if (!USERNAME_REGEX.test(rawUsername)) {
      return res.status(400).json({
        error: 'Username must be 3-24 characters (letters, numbers, _, ., -)',
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        error: 'Password must be at least 6 characters',
      });
    }

    const existing = UserModel.findByUsername(rawUsername);
    if (existing) {
      return res.status(409).json({ error: 'Username is already taken' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = UserModel.create({
      username: rawUsername,
      passwordHash,
      displayName,
    });

    const token = signToken(user);
    return res.status(201).json({ token, user });
  } catch (err) {
    console.error('Register error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

exports.login = async (req, res) => {
  try {
    const rawUsername = (req.body.username || '').trim().toLowerCase();
    const password = req.body.password || '';

    if (!rawUsername || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }

    const userRow = UserModel.findByUsername(rawUsername);
    if (!userRow) {
      return res.status(401).json({ error: 'Invalid username or password' });
    }

    const isMatch = await bcrypt.compare(password, userRow.password_hash);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid username or password' });
    }

    const user = UserModel.findById(userRow.id);
    const token = signToken(user);
    return res.json({ token, user });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

exports.me = (req, res) => {
  const user = UserModel.findById(req.user.id);
  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }
  return res.json({ user });
};
