const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const pushService = require('../services/pushService');

const router = express.Router();

router.get('/vapid-public-key', (_req, res) => {
  res.json({ publicKey: pushService.getPublicKey() });
});

router.post('/subscribe', authMiddleware, (req, res) => {
  const { subscription } = req.body || {};
  if (!subscription || !subscription.endpoint) {
    return res.status(400).json({ error: 'Invalid push subscription' });
  }
  pushService.saveSubscription(req.user.id, subscription);
  return res.json({ ok: true });
});

router.post('/unsubscribe', authMiddleware, (req, res) => {
  const { endpoint } = req.body || {};
  pushService.removeSubscription(endpoint);
  return res.json({ ok: true });
});

module.exports = router;
