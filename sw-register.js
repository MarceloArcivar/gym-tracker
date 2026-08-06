// Registers the offline service worker. Lives in its own file (rather than
// an inline <script> in index.html) so the page's script-src CSP can stay
// strict — no 'unsafe-inline' needed.
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch((err) => console.error('Service worker registration failed:', err));
  });
}
