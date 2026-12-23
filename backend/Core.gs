/* Core.gs — Keamanan Script Properties, sesi HMAC, CacheX berversi, & pintu masuk REST API */

var _PROPS_SVC = _PROPS_SVC || null;
var _PROP = _PROP || null;
var _PROP_UBAH = _PROP_UBAH || {};
var SD_AKSI = SD_AKSI || {};

function props_() {
  if (!_PROPS_SVC) _PROPS_SVC = PropertiesService.getScriptProperties();
  return _PROPS_SVC;
}

/* ---------- 1. Akses Satu Pintu Script Properties (R2) ---------- */
function prop_(k, def) {
  if (!_PROP) _PROP = props_().getProperties();
  var v = _PROP[k];
  return v === undefined || v === null || v === '' ? (def === undefined ? '' : def) : v;
}

function setProp_(k, v) {
  if (!_PROP) _PROP = props_().getProperties();
  _PROP[k] = String(v);
  _PROP_UBAH[k] = String(v);
}

function setPropsSegera_(obj) {
  props_().setProperties(obj);
  if (!_PROP) _PROP = props_().getProperties();
  Object.keys(obj).forEach(function (k) {
    _PROP[k] = String(obj[k]);
  });
}

function delProp_(k) {
  props_().deleteProperty(k);
  if (_PROP) delete _PROP[k];
  delete _PROP_UBAH[k];
}

function flushProp_() {
  if (Object.keys(_PROP_UBAH).length) {
    props_().setProperties(_PROP_UBAH);
    _PROP_UBAH = {};
  }
}

/* ---------- 2. Kriptografi, Hash Iteratif, & Redaksi (R3, R4, R6) ---------- */
function acak_(n, huruf) {
  huruf = huruf || 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  var s = '';
  while (s.length < n) {
    var digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid());
    for (var i = 0; i < digest.length && s.length < n; i++) {
      s += huruf[(digest[i] & 0xff) % huruf.length];
    }
  }
  return s;
}

function sandiAcak_(n) {
  var s = acak_(n || 12);
  return /\d/.test(s) && /[A-Za-z]/.test(s) ? s : sandiAcak_(n);
}

function hashPass_(pass, salt) {
  var h = String(pass);
  for (var i = 0; i < 300; i++) {
    h = Utilities.base64Encode(Utilities.computeHmacSha256Signature(h + salt, salt));
  }
  return h;
}

function samaAman_(a, b) {
  a = String(a);
  b = String(b);
  if (a.length !== b.length) return false;
  var r = 0;
  for (var i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

function hashPendek_(s) {
  return Utilities.base64EncodeWebSafe(
    Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, String(s))
  ).slice(0, 16);
}

var POLA_RAHASIA = /(token|password|passwd|sandi|secret|rahasia|credential|kredensial|api[_-]?key|apikey|hash|salt|authorization|otp|pin)/i;
function redaksi_(o, depth) {
  depth = depth || 0;
  if (o === null || typeof o !== 'object' || depth > 4) return o;
  if (Array.isArray(o)) return o.map(function (x) { return redaksi_(x, depth + 1); });
  var out = {};
  Object.keys(o).forEach(function (k) {
    out[k] = POLA_RAHASIA.test(k) ? '[DISAMARKAN]' : redaksi_(o[k], depth + 1);
  });
  return out;
}

/* ---------- 3. Sesi HMAC Stateless + Sliding Renewal (R8) ---------- */
function secret_() {
  var s = prop_('SESSION_SECRET');
  if (!s) {
    s = acak_(64);
    setPropsSegera_({ SESSION_SECRET: s });
  }
  return s;
}

function hmac_(s) {
  return Utilities.base64EncodeWebSafe(
    Utilities.computeHmacSha256Signature(s, secret_())
  ).replace(/=+$/, '');
}

function signToken_(p) {
  var body = Utilities.base64EncodeWebSafe(JSON.stringify(p)).replace(/=+$/, '');
  return body + '.' + hmac_(body);
}

function buatSesi_(uid, role, nama) {
  var now = Date.now();
  return signToken_({
    u: uid,
    r: role || 'admin',
    n: nama || 'Administrator',
    i: now,
    x: now + SESI_JAM * 3600000
  });
}

function verifikasiToken_(t, outSesi) {
  try {
    var parts = String(t || '').split('.');
    if (parts.length !== 2 || !samaAman_(hmac_(parts[0]), parts[1])) return null;
    var b = parts[0];
    while (b.length % 4) b += '=';
    var jsonStr = Utilities.newBlob(Utilities.base64DecodeWebSafe(b)).getDataAsString();
    var p = JSON.parse(jsonStr);
    var now = Date.now();
    if (!p.x || p.x < now) return null;

    var rev = Number(CacheService.getScriptCache().get('rev_' + p.u) || prop_('REV_' + p.u) || 0);
    if (p.i < rev) return null;

    /* Perpanjang sesi otomatis jika sudah melewati separuh masa aktif */
    var masa = SESI_JAM * 3600000;
    if (outSesi && now - p.i > masa / 2) {
      outSesi.tokenBaru = buatSesi_(p.u, p.r, p.n);
    }
    return { id: p.u, role: p.r, nama: p.n };
  } catch (e) {
    return null;
  }
}

function revokeAll_(uid) {
  var t = String(Date.now());
  setPropsSegera_((function () { var o = {}; o['REV_' + uid] = t; return o; })());
  CacheService.getScriptCache().put('rev_' + uid, t, 21600);
}

function rotasiSecretSesi() {
  setPropsSegera_({ SESSION_SECRET: acak_(64) });
  Logger.log('✅ SESSION_SECRET dirotasi — seluruh sesi aktif telah diakhiri.');
}

/* ---------- 4. CacheX Berpotongan (90 KB) & Versi Lingkup (Turbo2 §3.3) ---------- */
var CacheX = {
  SZ: 90000,
  c: function () { return CacheService.getScriptCache(); },
  get: function (key) {
    try {
      var c = this.c(), head = c.get(key);
      if (head == null) return null;
      if (head.indexOf('__chunks:') !== 0) return JSON.parse(head);
      var n = +head.slice(9), keys = [];
      for (var i = 0; i < n; i++) keys.push(key + '#' + i);
      var parts = c.getAll(keys), s = '';
      for (var j = 0; j < n; j++) {
        if (parts[keys[j]] == null) return null;
        s += parts[keys[j]];
      }
      return JSON.parse(s);
    } catch (e) {
      return null;
    }
  },
  put: function (key, val, ttl) {
    try {
      var s = JSON.stringify(val), c = this.c();
      if (s.length <= this.SZ) {
        c.put(key, s, ttl);
        return true;
      }
      var n = Math.ceil(s.length / this.SZ);
      if (n > 30) return false;
      var m = {};
      for (var i = 0; i < n; i++) m[key + '#' + i] = s.substr(i * this.SZ, this.SZ);
      c.putAll(m, ttl);
      c.put(key, '__chunks:' + n, ttl);
      return true;
    } catch (e) {
      return false;
    }
  }
};

var _VERS = null;
function versi_(lingkup) {
  if (!_VERS) {
    var raw = CacheService.getScriptCache().get('vers');
    _VERS = raw ? JSON.parse(raw) : {};
  }
  if (!_VERS[lingkup]) {
    _VERS[lingkup] = Utilities.getUuid().slice(0, 8);
    CacheService.getScriptCache().put('vers', JSON.stringify(_VERS), 21600);
  }
  return _VERS[lingkup];
}

function naikkanVersi_(daftarLingkup) {
  var c = CacheService.getScriptCache();
  var raw = c.get('vers');
  _VERS = raw ? JSON.parse(raw) : {};
  daftarLingkup.forEach(function (s) {
    _VERS[s] = Utilities.getUuid().slice(0, 8);
  });
  c.put('vers', JSON.stringify(_VERS), 21600);
}

function bersihkanCache() {
  CacheService.getScriptCache().remove('vers');
  _VERS = null;
  Logger.log('✅ Cache server SmartDisplay berhasil disegarkan.');
}

/* ---------- 5. Registry Aksi & Eksekutor L2 + Batch + _sesudah ---------- */
function daftarAksi_(nama, cfg) {
  if (typeof SD_AKSI === 'undefined' || !SD_AKSI) SD_AKSI = {};
  SD_AKSI[nama] = cfg;
}

function galat_(code, message, fields) {
  var e = new Error(message);
  e.code = code || 'SERVER';
  if (fields) e.fields = fields;
  return e;
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o))
    .setMimeType(ContentService.MimeType.JSON);
}

function jalankan_(req) {
  var nama = req && req.action;
  var a = SD_AKSI[nama];
  if (!a) {
    return { ok: false, success: false, error: { code: 'NOT_FOUND', message: 'Aksi "' + nama + '" tidak dikenal.' } };
  }
  if (!prop_('SPREADSHEET_ID')) {
    return {
      ok: false,
      success: false,
      error: { code: 'NOT_SETUP', message: 'Backend belum diinisialisasi. Jalankan setupAppEnvironment() di Apps Script.' }
    };
  }

  var p = req.payload ? Object.assign({}, req.payload) : {};
  var segarPaksa = !!p._fresh;
  delete p._fresh;

  var sesi = {};
  var user = null;
  if (!a.publik) {
    user = verifikasiToken_(req.token, sesi);
    if (!user) {
      return {
        ok: false,
        success: false,
        error: { code: 'AUTH_REQUIRED', message: 'Sesi login telah berakhir. Silakan masuk kembali.' }
      };
    }
  }

  var kunciL2 = null;
  if (!a.tulis && CACHE_AKSI[nama] && !segarPaksa) {
    var uid = a.publik ? 'publik' : user.id;
    kunciL2 = 'r_' + versi_('data') + '_' + uid + '_' + nama + '_' + hashPendek_(JSON.stringify(p));
    var hit = CacheX.get(kunciL2);
    if (hit) {
      var salin = Object.assign({}, hit, { cached: true });
      if (sesi.tokenBaru) salin.tokenBaru = sesi.tokenBaru;
      return salin;
    }
  }

  try {
    var data = a.fn({ user: user, token: req.token }, p);
    if (Object.keys(_PEND).length || Object.keys(_PROP_UBAH).length) {
      kunciDanFlush_();
    }
    var res = { ok: true, success: true, data: data };
    if (kunciL2) {
      CacheX.put(kunciL2, res, 300);
    }
    if (sesi.tokenBaru) res.tokenBaru = sesi.tokenBaru;
    return res;
  } catch (err) {
    return {
      ok: false,
      success: false,
      error: {
        code: err.code || 'SERVER',
        message: err.message || 'Terjadi kesalahan pada server.',
        fields: err.fields || null
      }
    };
  }
}

function bacaSesudah_(daftar, resUtama, tokenAwal) {
  var token = resUtama.tokenBaru || (resUtama.data && resUtama.data.token) || tokenAwal;
  return (daftar || []).slice(0, 6).map(function (c) {
    var nm = Array.isArray(c) ? c[0] : c.action;
    var pl = Array.isArray(c) ? c[1] : c.payload;
    var a = SD_AKSI[nm];
    if (!a || a.tulis) {
      return { ok: false, error: { code: 'VALIDATION', message: '_sesudah hanya mendukung aksi baca.' } };
    }
    return jalankan_({ action: nm, token: token, payload: pl || {} });
  });
}

/* ---------- 6. Entry Points doGet & doPost ---------- */
function doGet(e) {
  var t0 = Date.now();
  var p = (e && e.parameter) || {};
  if (p.ping !== undefined || p.action === 'ping') {
    return json_({
      success: true,
      ok: true,
      app: APP_NAME,
      versi: APP_VERSION,
      setup: !!prop_('SPREADSHEET_ID'),
      ms: Date.now() - t0
    });
  }
  if (p.w) {
    return json_({ success: true, ok: true, data: hangatkan_(String(p.w)), ms: Date.now() - t0 });
  }
  if (p.action === 'display.bundle') {
    var r = jalankan_({ action: 'display.bundle', payload: {} });
    r.ms = Date.now() - t0;
    r.v = APP_VERSION;
    return json_(r);
  }
  return json_({
    success: true,
    ok: true,
    app: APP_NAME,
    versi: APP_VERSION,
    message: 'SmartDisplay REST API aktif.'
  });
}

function doPost(e) {
  var t0 = Date.now();
  var req;
  try {
    req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  } catch (x) {
    return json_({
      ok: false,
      success: false,
      error: { code: 'VALIDATION', message: 'Format JSON permintaan tidak valid.' }
    });
  }

  var res;
  if (req.action === 'batch') {
    var calls = (req.payload && req.payload.calls) || [];
    res = {
      ok: true,
      success: true,
      data: calls.slice(0, 10).map(function (c) {
        var a = SD_AKSI[c && c.action];
        if (!a || a.tulis) {
          return { ok: false, error: { code: 'VALIDATION', message: 'Batch hanya mengizinkan aksi baca.' } };
        }
        return jalankan_({ action: c.action, token: req.token, payload: c.payload || {} });
      })
    };
  } else {
    var sesudah = req.payload && req.payload._sesudah;
    if (sesudah) delete req.payload._sesudah;
    res = jalankan_(req);
    if (res.ok && sesudah) {
      res.sesudah = bacaSesudah_(sesudah, res, req.token);
    }
  }

  res.ms = Date.now() - t0;
  res.v = APP_VERSION;
  if (res.ms > 5000) console.warn('LAMBAT ' + req.action + ' ' + res.ms + ' ms');
  return json_(res);
}
