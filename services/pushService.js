const crypto = require('crypto');
const webpush = require('web-push');
const db = require('../config/db');

let vapidPublicKey = process.env.VAPID_PUBLIC_KEY || '';
let vapidPrivateKey = process.env.VAPID_PRIVATE_KEY || '';

function initVapid() {
  if (!vapidPublicKey || !vapidPrivateKey) {
    const pubRow = db
      .prepare("SELECT value FROM app_settings WHERE key = 'vapid_public_key'")
      .get();
    const privRow = db
      .prepare("SELECT value FROM app_settings WHERE key = 'vapid_private_key'")
      .get();

    if (pubRow && privRow) {
      vapidPublicKey = pubRow.value;
      vapidPrivateKey = privRow.value;
    } else {
      const keys = webpush.generateVAPIDKeys();
      vapidPublicKey = keys.publicKey;
      vapidPrivateKey = keys.privateKey;
      db.prepare(
        "INSERT OR REPLACE INTO app_settings (key, value) VALUES ('vapid_public_key', ?)"
      ).run(vapidPublicKey);
      db.prepare(
        "INSERT OR REPLACE INTO app_settings (key, value) VALUES ('vapid_private_key', ?)"
      ).run(vapidPrivateKey);
    }
  }

  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT || 'mailto:admin@chatapp.local',
    vapidPublicKey,
    vapidPrivateKey
  );
}

initVapid();

exports.getPublicKey = () => vapidPublicKey;

exports.saveSubscription = (userId, subscription) => {
  if (!subscription || !subscription.endpoint) return;
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO push_subscriptions (id, user_id, endpoint, subscription_json, created_at)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(endpoint) DO UPDATE SET
      user_id = excluded.user_id,
      subscription_json = excluded.subscription_json
  `).run(id, userId, subscription.endpoint, JSON.stringify(subscription), now);
};

exports.removeSubscription = (endpoint) => {
  if (!endpoint) return;
  db.prepare('DELETE FROM push_subscriptions WHERE endpoint = ?').run(endpoint);
};

exports.sendPushToUser = async (userId, payload) => {
  const rows = db
    .prepare('SELECT endpoint, subscription_json FROM push_subscriptions WHERE user_id = ?')
    .all(userId);

  if (rows.length === 0) return;

  const body = JSON.stringify(payload);
  for (const row of rows) {
    try {
      const sub = JSON.parse(row.subscription_json);
      await webpush.sendNotification(sub, body);
    } catch (err) {
      // Remove expired/unsubscribed endpoints (404 or 410)
      if (err && (err.statusCode === 404 || err.statusCode === 410)) {
        exports.removeSubscription(row.endpoint);
      }
    }
  }
};
