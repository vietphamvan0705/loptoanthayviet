const CACHE_NAME = 'ql-lop-hoc-them-v396';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './apple-touch-icon.png',
  './icon-192.png',
  './icon-512.png',
  './icon.svg',
  './css/styles.css',
  './js/seed-data.js',
  './js/store.js',
  './js/cloud-sync.js',
  './js/excel.js',
  './js/ui-components.js',
  './js/views.js',
  './js/app.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = event.request.url || '';
  if (url.includes('supabase.co') || url.includes('127.0.0.1') || url.includes('localhost')) return;

  // Ảnh / icon tĩnh: trả tức thì từ Cache (Cache-First) để icon không bao giờ nháy trắng chờ mạng
  if (/\.(png|svg|ico|webp)(\?|$)/i.test(url) && url.startsWith(self.location.origin)) {
    event.respondWith(
      caches.match(event.request, { ignoreSearch: true }).then((cached) => {
        if (cached) return cached;
        return fetch(event.request).then((res) => {
          if (res && res.status === 200) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
          return res;
        });
      })
    );
    return;
  }

  event.respondWith(
    fetch(event.request)
      .then((res) => {
        if (res && res.status === 200 && url.startsWith(self.location.origin)) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return res;
      })
      .catch(() => caches.match(event.request))
  );
});

// ===== NHẬN THÔNG BÁO ĐẨY HIỆN LÊN MÀN HÌNH KHÓA iPHONE / ANDROID / PC =====
self.addEventListener('push', (event) => {
  let payload = { title: 'Toán Thầy Việt', body: 'Bạn có thông báo lịch dạy / học phí mới.', url: './' };
  try {
    if (event.data) {
      const txt = event.data.text();
      try {
        const obj = JSON.parse(txt);
        payload = { ...payload, ...obj };
      } catch {
        if (txt) payload.body = txt;
      }
    }
  } catch {}

  event.waitUntil(
    self.registration.showNotification(payload.title || 'Toán Thầy Việt', {
      body: payload.body || '',
      icon: './icon-192.png',
      badge: './icon-192.png',
      tag: payload.tag || 'toan-thay-viet-notice',
      renotify: true,
      data: { url: payload.url || './' }
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification && event.notification.data && event.notification.data.url) || './';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientsList) => {
      for (const client of clientsList) {
        if ('focus' in client) {
          try { client.postMessage({ type: 'OPEN_PUSH_TARGET', url: targetUrl }); } catch {}
          return client.focus();
        }
      }
      if (self.clients.openWindow) return self.clients.openWindow(targetUrl);
    })
  );
});
