// services/pushService.js
const { admin } = require('./firebaseAdmin');
const { getFcmTokens, removeFcmToken } = require('../models/pushModel');

async function sendToUser(usuario_id, notification, data = {}) {
  const tokens = await getFcmTokens(usuario_id);
  if (!tokens.length) return { sent: 0, failed: 0 };

  const resp = await admin.messaging().sendEachForMulticast({
    tokens,
    notification, // { title, body }
    data,         // { type, reservaId, url, ... }
  });

  // Limpia tokens inválidos
  resp.responses.forEach((r, i) => {
    if (!r.success) {
      removeFcmToken(usuario_id, tokens[i]).catch(() => {});
    }
  });

  return { sent: resp.successCount, failed: resp.failureCount };
}

module.exports = { sendToUser };
