// models/pushModel.js
const client = require('../config/db');

async function addFcmToken(usuario_id, token) {
  if (!token || !usuario_id) return;
  await client.query(
    `INSERT INTO user_fcm_tokens (token, usuario_id)
     VALUES ($1, $2)
     ON CONFLICT (token) DO UPDATE SET usuario_id = EXCLUDED.usuario_id`,
    [token, usuario_id]
  );
}

async function removeFcmToken(usuario_id, token) {
  if (!token) return;
  await client.query(
    `DELETE FROM user_fcm_tokens WHERE token = $1 AND usuario_id = $2`,
    [token, usuario_id]
  );
}

async function getFcmTokens(usuario_id) {
  const { rows } = await client.query(
    `SELECT token FROM user_fcm_tokens WHERE usuario_id = $1`,
    [usuario_id]
  );
  return rows.map(r => r.token);
}

module.exports = { addFcmToken, removeFcmToken, getFcmTokens };
