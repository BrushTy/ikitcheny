const CACHE = 'ikitcheny-showcase-v1';
const FILES = ['./', './index.html', './styles.css', './app.js', './manifest.webmanifest', './assets/miso-app-icon.jpg', './assets/icon-192.png', './assets/icon-512.png', './assets/tomato-spinach-pasta.jpg', './assets/chicken-rice-bowl.jpg', './assets/garden-omelette.jpg'];
self.addEventListener('install', event => event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES))));
self.addEventListener('activate', event => event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key))))));
self.addEventListener('fetch', event => { if (event.request.method !== 'GET') return; event.respondWith(caches.match(event.request).then(hit => hit || fetch(event.request).then(response => { const copy=response.clone(); caches.open(CACHE).then(cache=>cache.put(event.request,copy)); return response; }).catch(()=>caches.match('./index.html')))); });
