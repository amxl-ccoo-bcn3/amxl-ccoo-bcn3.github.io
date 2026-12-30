// Permite instalar la app y recibe los avisos. No guarda páginas en caché.
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', function () {});

/* Cuántos avisos hay sin ver: se guarda en el propio móvil */
function caja(modo, f) {
  return new Promise(function (ok, mal) {
    var r = indexedDB.open('ccoo-avisos', 1);
    r.onupgradeneeded = function () { r.result.createObjectStore('n'); };
    r.onerror = function () { mal(r.error); };
    r.onsuccess = function () {
      var db = r.result, t = db.transaction('n', modo), s = t.objectStore('n'), v;
      f(s, function (x) { v = x; });
      t.oncomplete = function () { db.close(); ok(v); };
      t.onerror = t.onabort = function () { db.close(); mal(t.error); };
    };
  });
}
function sumar(c) { return caja('readwrite', function (s, res) { var g = s.get('sin'); g.onsuccess = function () { var n = (g.result || 0) + c; s.put(n, 'sin'); res(n); }; }); }
function aCero() { return caja('readwrite', function (s) { s.put(0, 'sin'); }); }
function numero(n) { try { if (n > 0 && self.navigator.setAppBadge) return self.navigator.setAppBadge(n).catch(function () {}); if (!n && self.navigator.clearAppBadge) return self.navigator.clearAppBadge().catch(function () {}); } catch (e) {} return Promise.resolve(); }

self.addEventListener('push', function (e) {
  var d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) {}
  var titulo = String(d.t || 'Hay novedades en la app'), cuenta = d.c === 0 ? 0 : 1;
  e.waitUntil(Promise.all([
    self.registration.showNotification(titulo, { body: String(d.b || ''), icon: 'icon-192.png', badge: 'icon-192.png', lang: 'es' }),
    /* Suma siempre: el iPhone puede dar por abierta una app que está de fondo. Si de verdad se está viendo, la app lo borra */
    !cuenta ? null : sumar(1).then(numero, function () { return numero(1); }).then(function () {
      return self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    }).then(function (l) { l.forEach(function (c) { c.postMessage({ ccoo: 'llego' }); });
    })
  ]));
});
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (l) {
    for (var i = 0; i < l.length; i++) if ('focus' in l[i]) return l[i].focus();
    return self.clients.openWindow('./');
  }));
});
/* Al abrir la app, el número vuelve a cero y se quitan los avisos de la pantalla */
self.addEventListener('message', function (e) {
  if (!e.data || e.data.ccoo !== 'visto') return;
  e.waitUntil(Promise.all([
    aCero().catch(function () {}), numero(0),
    self.registration.getNotifications().then(function (l) { l.forEach(function (n) { n.close(); }); }).catch(function () {})
  ]));
});
