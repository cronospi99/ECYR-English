/**
 * Registers the offline helper (public/sw.js) in production. The build id in its address makes
 * every deploy install a fresh copy. Nothing happens in development or where the browser has no
 * service workers; any failure just leaves the app working from the network as before.
 */
declare const __BUILD_ID__: string;

export function registerOfflineSupport(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  const start = () => {
    navigator.serviceWorker.register(`/sw.js?v=${__BUILD_ID__}`, { scope: '/' }).catch(() => undefined);
  };
  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start, { once: true });
}
