// --- SW básico para arrancar ---
// (en el siguiente paso añadimos Workbox y reglas de caché/offline)
/* eslint-env serviceworker */
/* eslint-disable no-restricted-globals */


self.addEventListener('install', (event) => {
  // Activar versión nueva inmediatamente
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  // Tomar control de las pestañas abiertas
  event.waitUntil(self.clients.claim());
});

// Soporte para "actualizar ahora" desde el cliente
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
