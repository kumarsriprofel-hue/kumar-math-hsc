/* Kumar Math HSC offline worker.
   Bump VERSION whenever you upload changed files, so students get the update. */
const VERSION = 'km-v28';
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'privacy.html', 'content.json', 'account.js', 'exams.js', 'firebase-config.js', 'kumar-ai.js', 'i18n.js', 'tools.js', 'learn.js', 'ui.js', 'charts.js', 'solver.js', 'extras.js', 'people.js', 'videos.js', 'class4.js', 'class4.json', 'community.js', 'mascot.js', 'assets/founder.jpg', 'assets/kumar-math-logo.png', 'assets/signature.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL.map(u => new Request(u, {cache: 'reload'})))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Video list and app page: try the network first so updates show, fall back to the saved copy offline.
  if (url.origin === location.origin && (url.pathname.endsWith('/') || url.pathname.endsWith('.html') || url.pathname.endsWith('.json') || url.pathname.endsWith('.js'))) {
    // cache:'no-cache' asks GitHub whether the file changed, so updates show at once instead of after 10 minutes.
    e.respondWith(fetch(req, {cache: 'no-cache'}).then(res => {
      const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); return res;
    }).catch(() => caches.match(req).then(r => r || caches.match('index.html'))));
    return;
  }

  // Lecture PDFs, icons, fonts and the PDF library: use the saved copy, fetch and save it the first time.
  const cacheable = url.origin === location.origin ||
    url.hostname === 'cdnjs.cloudflare.com' || url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com' ||
    (url.hostname === 'www.gstatic.com' && url.pathname.startsWith('/firebasejs/'));
  if (!cacheable) return;
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
    if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
    return res;
  })));
});
