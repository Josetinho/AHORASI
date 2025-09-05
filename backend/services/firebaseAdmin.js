// services/firebaseAdmin.js (CommonJS)
const admin = require('firebase-admin');

// Opción: archivo local. No lo subas al repo.
const serviceAccount = require('../firebase-admin-key.json');

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
  });
}

module.exports = { admin };
