// Registers the offline service worker. Lives in its own file (rather than
// an inline <script> in index.html) so the page's script-src CSP can stay
// strict — no 'unsafe-inline' needed. The cache version rides on the URL, so
// changing it in version.js installs a fresh cache: one edit, no drift.
import { CACHE_VERSION } from './version.js';

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`./sw.js?v=${CACHE_VERSION}`).catch((err) => console.error('Service worker registration failed:', err));
  });
}
