/* eslint-disable no-undef */
/* eslint-env serviceworker */
/* eslint-disable no-restricted-globals */

/* === Firebase (background notifications) === */
importScripts('https://www.gstatic.com/firebasejs/10.12.4/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.12.4/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey: "AIzaSyAURnPsq08XNSvkI7L-Mx1rwMopJShMFck",
  authDomain: "Tcloud-messaging-83b8c.firebaseapp.com",
  projectId: "cloud-messaging-83b8c",
  messagingSenderId: "983345188982",
  appId: "1:983345188982:web:33b2c4ccd45a6118ee4f57",
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  const { title, body } = payload.notification || {};
  const data = payload.data || {};
  self.registration.showNotification(title || 'Notificación', {
    body: body || '',
    icon: '/logo192.png',
    data
  });
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = event.notification?.data?.url || '/catalogo';
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clis) => {
      const c = clis.find((x) => 'focus' in x);
      if (c) { c.focus(); c.navigate(url); return; }
      return clients.openWindow(url);
    })
  );
});
/* === fin Firebase background === */


// Activar nueva versión inmediatamente si el cliente lo pide
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

// Cargar Workbox
importScripts('https://storage.googleapis.com/workbox-cdn/releases/6.6.1/workbox-sw.js');

// Naming de caches y control inmediato
workbox.core.setCacheNameDetails({ prefix: 'folk' });
workbox.core.clientsClaim();

// Precarga de assets generados por injectManifest + offline.html
// (Workbox inyectará el array en __WB_MANIFEST durante el build)
workbox.precaching.precacheAndRoute(
  self.__WB_MANIFEST.concat([{ url: '/offline.html', revision: '1' }])
);

// -------- Navegación SPA con fallback a offline.html --------
const navigationStrategy = new workbox.strategies.NetworkFirst({
  cacheName: 'folk-pages',
  networkTimeoutSeconds: 3,
  plugins: [
    new workbox.expiration.ExpirationPlugin({
      maxEntries: 50,
      maxAgeSeconds: 7 * 24 * 60 * 60
    })
  ]
});

workbox.routing.setCatchHandler(async ({ event }) => {
  if (event.request.destination === 'document') {
    return caches.match('/offline.html');
  }
  return Response.error();
});

const navigationRoute = new workbox.routing.NavigationRoute(navigationStrategy);
workbox.routing.registerRoute(navigationRoute);

// -------- JS/CSS: Stale-While-Revalidate --------
workbox.routing.registerRoute(
  ({ request }) => ['style', 'script', 'worker'].includes(request.destination),
  new workbox.strategies.StaleWhileRevalidate({ cacheName: 'folk-assets' })
);

// -------- Imágenes y modelos 3D: Cache-First --------
workbox.routing.registerRoute(
  ({ request, url }) =>
    request.destination === 'image' ||
    url.pathname.endsWith('.glb') ||
    url.pathname.endsWith('.gltf'),
  new workbox.strategies.CacheFirst({
    cacheName: 'folk-media',
    plugins: [
      new workbox.expiration.ExpirationPlugin({
        maxEntries: 200,
        maxAgeSeconds: 30 * 24 * 60 * 60
      })
    ]
  })
);

// -------- API GET (/api/**): Network-First --------
workbox.routing.registerRoute(
  ({ url, request }) => request.method === 'GET' && url.pathname.startsWith('/api/'),
  new workbox.strategies.NetworkFirst({
    cacheName: 'folk-api',
    plugins: [
      new workbox.expiration.ExpirationPlugin({
        maxEntries: 150,
        maxAgeSeconds: 60 * 60
      })
    ]
  })
);

// -------- BG Sync para POST /api/reservas --------
const bgSyncPlugin = new workbox.backgroundSync.BackgroundSyncPlugin('reservasQueue', {
  maxRetentionTime: 24 * 60 // minutos
});

workbox.routing.registerRoute(
  ({ url, request }) => request.method === 'POST' && url.pathname.startsWith('/api/reservas'),
  new workbox.strategies.NetworkOnly({ plugins: [bgSyncPlugin] }),
  'POST'
);
