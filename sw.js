/* sw.js — Service Worker Aset Statis SmartDisplay (API GAS tidak pernah di-cache SW) */
var CACHE_NAME = 'smartdisplay-static-v1.2.7';
var ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './img/logo-banjar.svg',
  './img/sasirangan-banjar.jpg',
  './css/style.css?v=1.2.7',
  './js/config.js?v=1.2.7',
  './js/ikon.js?v=1.2.7',
  './js/demo.js?v=1.2.7',
  './js/api.js?v=1.2.7',
  './js/app.js?v=1.2.7'
];

self.addEventListener('install', function (e) {
  self.skipWaiting();
  e.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.addAll(ASSETS).catch(function () {});
    })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.filter(function (k) { return k !== CACHE_NAME; }).map(function (k) { return caches.delete(k); })
      );
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  /* Jangan pernah meng-cache endpoint API Google Apps Script, streaming audio Range, atau API eksternal */
  if (
    req.headers.get('range') ||
    url.pathname.indexOf('/audio/') >= 0 ||
    /\.m4a$|\.mp3$/i.test(url.pathname) ||
    url.hostname.indexOf('script.google.com') >= 0 ||
    url.hostname.indexOf('googleusercontent.com') >= 0
  ) {
    return;
  }
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).catch(function () { return caches.match('./index.html'); })
    );
    return;
  }
  if (url.origin === self.location.origin) {
    e.respondWith(
      fetch(req).then(function (res) {
        if (res && res.status === 200) {
          var salin = res.clone();
          caches.open(CACHE_NAME).then(function (c) { c.put(req, salin); });
        }
        return res;
      }).catch(function () {
        return caches.match(req);
      })
    );
  }
});
