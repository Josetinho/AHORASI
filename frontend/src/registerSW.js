import { Workbox } from 'workbox-window';

export function registerSW() {
  // CRA solo sirve service-worker.js en build
  if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
    const swUrl = `${process.env.PUBLIC_URL}/service-worker.js`; // respeta subpaths
    const wb = new Workbox(swUrl);

    wb.addEventListener('waiting', () => {
      wb.addEventListener('controlling', () => window.location.reload());
      wb.messageSkipWaiting();
    });

    wb.register();
  }
}
