// Offline use and updates. The service worker (made by vite-plugin-pwa, see vite.config.ts) keeps copies of Mashq's own
// files only; it never touches the database or localStorage. A new version waits until the student taps to refresh.
let reg: ServiceWorkerRegistration | undefined;
const HOUR = 3_600_000;

/** The Urdu font is big, so it is kept only once it has been used. If that was before the worker took over, ask again through it. */
function keepUrduFont() {
  for (const e of performance.getEntriesByType('resource')) if (/noto-nastaliq-urdu.*\.woff2$/.test(e.name)) fetch(e.name).catch(() => {});
}

/** Calls `onReady` when a refresh would bring a newer version. */
export async function startOffline(onReady: () => void) {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  const sw = navigator.serviceWorker;
  let controlled = !!sw.controller;
  sw.addEventListener('controllerchange', () => {
    if (controlled) onReady(); // refreshed in another tab: this one goes on undisturbed, but is now the old version
    else keepUrduFont();
    controlled = true;
  });
  reg = await sw.register('/sw.js');
  if (reg.waiting && sw.controller) onReady();
  reg.addEventListener('updatefound', () => {
    const next = reg!.installing;
    next?.addEventListener('statechange', () => next.state === 'installed' && sw.controller && onReady());
  });
  // An installed app can stay open for days.
  let looked = Date.now();
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || Date.now() - looked < HOUR) return;
    looked = Date.now();
    reg!.update().catch(() => {});
  });
}

/** The student tapped "refresh": switch to the waiting version, then reload this page only. */
export function refreshNow() {
  const waiting = reg?.waiting;
  if (!waiting) return location.reload();
  navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
  waiting.postMessage({ type: 'SKIP_WAITING' });
}
