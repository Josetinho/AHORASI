// src/firebase.js
import { initializeApp } from "firebase/app";
import { getMessaging, getToken, onMessage, isSupported } from "firebase/messaging";

const firebaseConfig = {
  apiKey: "AIzaSyAURnPsq08XNSvkI7L-Mx1rwMopJShMFck",
  authDomain: "Tcloud-messaging-83b8c.firebaseapp.com",
  projectId: "cloud-messaging-83b8c",
  storageBucket: "cloud-messaging-83b8c.firebasestorage.app",
  messagingSenderId: "983345188982",
  appId: "1:983345188982:web:33b2c4ccd45a6118ee4f57",
};

export const firebaseApp = initializeApp(firebaseConfig);

export async function setupMessaging(swReg) {
  const supported = await isSupported();
  if (!supported) return null;

  const messaging = getMessaging(firebaseApp);

  // Clave pública VAPID de Cloud Messaging → Web configuration
  const VAPID_PUBLIC_KEY = "BGqvaCoOlFxqvIDiMMDAs-E4AsMMlVq_8OogdZNf8n1LTmF6aRDJG59di42VTNmz_6wRsevjktqb6Pb1nlRXOjQ";

  const token = await getToken(messaging, {
    vapidKey: VAPID_PUBLIC_KEY,
    serviceWorkerRegistration: swReg || undefined,
  });

  return { messaging, token };
}

export function onForegroundMessage(messaging, cb) {
  onMessage(messaging, (payload) => cb(payload));
}
