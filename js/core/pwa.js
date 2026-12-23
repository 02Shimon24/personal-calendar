/* Registers the service worker and shows "New version available" when sw.js changes. */
export function registerPWA() {
  if (!('serviceWorker' in navigator)) return;
  const banner = document.getElementById('update-banner');
  let waiting = null;
  let reloading = false;

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloading) return;
    reloading = true;
    location.reload();
  });
  document.getElementById('update-reload')?.addEventListener('click', () => waiting?.postMessage('skipWaiting'));

  const showUpdate = (sw) => { waiting = sw; banner.hidden = false; };

  navigator.serviceWorker.register('./sw.js').then((reg) => {
    if (reg.waiting && navigator.serviceWorker.controller) showUpdate(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const sw = reg.installing;
      sw?.addEventListener('statechange', () => {
        if (sw.state === 'installed' && navigator.serviceWorker.controller) showUpdate(sw);
      });
    });
    // Check for updates when the app comes back to the foreground
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
  }).catch((e) => console.warn('[pwa] service worker not registered:', e));
}
