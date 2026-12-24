/* js/api.js — Mesin Klien GAS Scale Turbo 2 (POST text/plain, SWR 30 dtk, Batcher, & _sesudah) */
(function () {
  'use strict';

  function ambilGasUrl() {
    var cfg = window.APP_CONFIG || window.CONFIG || {};
    var u = String(cfg.GAS_URL || cfg.GAS_API_URL || '').trim();
    return u;
  }

  function apakahModeDemo() {
    var cfg = window.APP_CONFIG || window.CONFIG || {};
    if (cfg.USE_MOCK === true) return true;
    if (cfg.USE_MOCK === false) return false;
    var u = ambilGasUrl();
    return !u || u.indexOf('TEMPEL_URL') >= 0 || u.indexOf('XXXX') >= 0;
  }

  function debounce(fn, ms) {
    var t;
    return function () {
      var a = arguments, s = this;
      clearTimeout(t);
      t = setTimeout(function () { fn.apply(s, a); }, ms);
    };
  }

  function jeda(ms) {
    return new Promise(function (ok) { setTimeout(ok, ms); });
  }

  function hashData(d) {
    var s = JSON.stringify(d) || '';
    var h = 5381;
    for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
    return h;
  }

  function ApiError(code, message, fields) {
    this.code = code || 'SERVER';
    this.message = message || 'Terjadi kesalahan.';
    this.fields = fields || null;
  }
  ApiError.prototype = Object.create(Error.prototype);

  /* ---------- Bilah Progres Atas ---------- */
  var Muat = {
    aktif: 0,
    mulai: function () {
      this.aktif++;
      var el = document.getElementById('topProgress');
      if (el) el.classList.add('on');
    },
    selesai: function () {
      this.aktif = Math.max(0, this.aktif - 1);
      if (this.aktif === 0) {
        var el = document.getElementById('topProgress');
        if (el) el.classList.remove('on');
      }
    }
  };

  /* ---------- Notifikasi Toast Aksesibel ---------- */
  var Toast = {
    tampil: function (pesan, jenis) {
      var root = document.getElementById('toastRoot');
      if (!root) return;
      var item = document.createElement('div');
      item.className = 'toast-item ' + (jenis || 'info');
      item.setAttribute('role', 'status');
      item.textContent = pesan;
      root.appendChild(item);
      requestAnimationFrame(function () { item.classList.add('show'); });
      setTimeout(function () {
        item.classList.remove('show');
        setTimeout(function () { item.remove(); }, 250);
      }, 3200);
    }
  };

  /* ---------- Manajemen Sesi Admin di sessionStorage (Turbo2 §4.2–4.3) ---------- */
  var Sesi = {
    uid: '',
    token: '',
    me: null,
    boot: null,
    muatAwal: function () {
      try {
        var raw = sessionStorage.getItem('sd_sesi_v1');
        if (!raw) return false;
        var o = JSON.parse(raw);
        if (!o || !o.token || !o.me) return false;
        this.token = o.token;
        this.me = o.me;
        this.uid = o.me.id || 'admin';
        API.token = o.token;
        return true;
      } catch (e) {
        return false;
      }
    },
    simpan: function (token, me) {
      this.token = token;
      this.me = me;
      this.uid = (me && me.id) || 'admin';
      API.token = token;
      try {
        sessionStorage.setItem('sd_sesi_v1', JSON.stringify({ token: token, me: me }));
      } catch (e) {}
    },
    simpanToken: function (tokenBaru) {
      this.token = tokenBaru;
      API.token = tokenBaru;
      if (this.me) this.simpan(tokenBaru, this.me);
    },
    terapkanBoot: function (b) {
      this.boot = b;
      if (b && b.me) {
        this.me = b.me;
        this.uid = b.me.id || 'admin';
      }
      try {
        sessionStorage.setItem('sd_boot_' + this.uid, JSON.stringify(b));
      } catch (e) {}
    },
    bootTersimpan: function () {
      if (!this.uid) return null;
      try {
        var raw = sessionStorage.getItem('sd_boot_' + this.uid);
        return raw ? JSON.parse(raw) : null;
      } catch (e) {
        return null;
      }
    },
    hapus: function () {
      var u = this.uid;
      this.token = '';
      this.me = null;
      this.boot = null;
      this.uid = '';
      API.token = '';
      try {
        sessionStorage.removeItem('sd_sesi_v1');
        if (u) {
          sessionStorage.removeItem('sd_boot_' + u);
          sessionStorage.removeItem('sd_swr_' + u);
        }
      } catch (e) {}
      Data.hapusSemua();
    },
    berakhir: function (pesan) {
      this.hapus();
      Toast.tampil(pesan || 'Sesi telah berakhir. Silakan masuk kembali.', 'warn');
      if (window.AppRouter) window.AppRouter.ke('#/login');
    }
  };

  /* ---------- Penyimpanan Cadangan Offline Khusus Layar TV Publik (Data Publik Kelas C) ---------- */
  var TVStorage = {
    KEY: 'smartdisplay_tv_offline_v1',
    simpan: function (bundle) {
      if (!bundle) return;
      try {
        localStorage.setItem(this.KEY, JSON.stringify({ t: Date.now(), d: bundle }));
      } catch (e) {}
    },
    ambil: function () {
      try {
        var raw = localStorage.getItem(this.KEY);
        return raw ? JSON.parse(raw).d : null;
      } catch (e) {
        return null;
      }
    }
  };

  /* ---------- Daftar Aksi BACA (Aman Digabung Batch & Diulang Otomatis) ---------- */
  var BACA = {};
  'display.bundle auth.boot dash.data playlist.list jadwal.list teks.list pegawai.list pengaturan.get'
    .split(/\s+/)
    .forEach(function (a) { BACA[a] = 1; });

  function pesanGalatRamah(er, versiSrv) {
    var code = (er && er.code) || 'SERVER';
    var msg = (er && er.message) || 'Terjadi kesalahan.';
    if (code === 'NOT_FOUND' || /tidak dikenal/i.test(msg)) {
      msg = 'Backend Apps Script masih menjalankan versi lama (v' + (versiSrv || '1.0.0') + '). Buka script.google.com, perbarui berkas .gs, lalu klik: Deploy → Kelola deployment → Ikon Pensil (Edit) → Versi: Versi baru → Deploy.';
    }
    return new ApiError(code, msg, er && er.fields);
  }

  /* ---------- Klien API (POST text/plain Tanpa Preflight CORS) ---------- */
  var API = {
    token: '',
    putus: false,
    lastMs: 0,
    versiServer: '',
    isDemo: apakahModeDemo,
    url: ambilGasUrl,
    perluUpdateBackend: function () {
      if (apakahModeDemo() || !this.versiServer || this.versiServer.indexOf('demo') >= 0) return false;
      return this.versiServer < '1.2.0';
    },
    panggil: function (action, payload, o) {
      o = o || {};
      var self = this;
      var pl = Object.assign({}, payload || {});
      if (o.sesudah) pl._sesudah = o.sesudah;
      var req = { action: action, token: this.token, payload: pl };

      if (!o.diam) Muat.mulai();
      var pengirim = apakahModeDemo()
        ? window.DemoBackend.handle(req)
        : this._kirim(req, o, 0);

      return pengirim.then(function (res) {
        if (!o.diam) Muat.selesai();
        if (res.tokenBaru) {
          self.token = res.tokenBaru;
          Sesi.simpanToken(res.tokenBaru);
        }
        if (res.ms != null) self.lastMs = res.ms;
        if (res.v) self.versiServer = res.v;

        if (!res.ok) {
          var er = res.error || {};
          if (er.code === 'AUTH_REQUIRED' && action !== 'auth.login') {
            Sesi.berakhir(er.message);
          }
          throw pesanGalatRamah(er, self.versiServer);
        }

        if (!BACA[action] && action !== 'batch' && action !== 'auth.login') {
          Data.setelahTulis(o.sesudah, res.sesudah);
        }
        return o.lengkap ? res : res.data;
      }, function (err) {
        if (!o.diam) Muat.selesai();
        throw err instanceof ApiError ? err : new ApiError('JARINGAN', (err && err.message) || 'Koneksi ke server gagal.');
      });
    },
    _kirim: function (req, o, coba) {
      var self = this;
      var ctrl = window.AbortController ? new AbortController() : null;
      var batas = setTimeout(function () { if (ctrl) ctrl.abort(); }, o.batasMs || 45000);
      var bolehUlang = BACA[req.action] || req.action === 'batch';

      return fetch(ambilGasUrl(), {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(req),
        redirect: 'follow',
        signal: ctrl ? ctrl.signal : undefined
      })
        .then(function (r) {
          clearTimeout(batas);
          if (!r.ok) throw new Error('HTTP ' + r.status);
          return r.text();
        })
        .then(function (t) {
          try {
            return JSON.parse(t);
          } catch (e) {
            throw new Error('Respons server bukan JSON. Pastikan URL berakhiran /exec dan akses "Siapa saja".');
          }
        })
        .then(function (res) {
          self.putus = false;
          if (!res.ok && res.error && res.error.code === 'SERVER_BUSY' && coba < 2) {
            return jeda(700 * (coba + 1)).then(function () { return self._kirim(req, o, coba + 1); });
          }
          return res;
        }, function (err) {
          clearTimeout(batas);
          if (bolehUlang && coba < 2) {
            return jeda(600 * (coba + 1)).then(function () { return self._kirim(req, o, coba + 1); });
          }
          self.putus = true;
          throw new ApiError(
            'JARINGAN',
            err && err.name === 'AbortError'
              ? 'Server tidak merespons (batas waktu). Coba lagi.'
              : (err && err.message) || 'Tidak dapat terhubung ke server.'
          );
        });
    },
    hangatkan: function (lingkup) {
      if (apakahModeDemo()) return;
      try {
        var k = 'sd_warm_' + lingkup;
        var t = +sessionStorage.getItem(k) || 0;
        if (Date.now() - t < 240000) return;
        sessionStorage.setItem(k, String(Date.now()));
        fetch(ambilGasUrl() + '?w=' + encodeURIComponent(lingkup), { mode: 'no-cors' }).catch(function () {});
      } catch (e) {}
    }
  };

  /* ---------- Lapisan Data SWR + Dedupe + Batcher + Prefetch (Turbo2 §4.2) ---------- */
  var Data = {
    c: {},
    inflight: {},
    epoch: 0,
    dipakai: {},
    antre: null,
    SEGAR: 30000,
    kunci: function (a, p) {
      return a + '|' + JSON.stringify(p || {});
    },
    ambil: function (a, p, o) {
      o = o || {};
      var pl = Object.assign({}, p || {});
      if (o.paksa) pl._fresh = true;
      var k = this.kunci(a, p || {});
      var e = this.c[k];
      var segar = o.ttl == null ? this.SEGAR : o.ttl;
      this.dipakai[k] = 1;

      if (e && !o.paksa && !e.tulis) {
        if (e.basi || Date.now() - e.t > segar) {
          this._jaringan(a, p || {}, k, true);
        }
        return Promise.resolve(e.d);
      }
      return this._jaringan(a, pl, k, false);
    },
    _jaringan: function (a, p, k, latar) {
      var self = this;
      var ep = this.epoch;
      if (this.inflight[k]) return this.inflight[k];

      var pr = this._antre(a, p, latar).then(function (d) {
        delete self.inflight[k];
        if (ep !== self.epoch && latar) return d;
        var lama = self.c[k];
        var h = hashData(d);
        self.c[k] = { d: d, t: Date.now(), h: h };
        if (a === 'display.bundle') TVStorage.simpan(d);
        self.simpanSesi();
        if (latar && lama && lama.h !== h && self.dipakai[k] && window.AppRouter) {
          window.AppRouter.segarkanDiam();
        }
        return d;
      }, function (er) {
        delete self.inflight[k];
        if (a === 'display.bundle') {
          var cadangan = TVStorage.ambil();
          if (cadangan) return cadangan;
        }
        throw er;
      });
      this.inflight[k] = pr;
      return pr;
    },
    _antre: function (a, p, diam) {
      var self = this;
      return new Promise(function (ok, gagal) {
        if (!self.antre) {
          self.antre = [];
          setTimeout(function () { self._kirimAntre(); }, 0);
        }
        self.antre.push({ a: a, p: p, ok: ok, gagal: gagal, diam: diam });
      });
    },
    _kirimAntre: function () {
      var q = this.antre;
      this.antre = null;
      while (q && q.length) {
        var paket = q.splice(0, 10);
        if (paket.length === 1) {
          var j = paket[0];
          API.panggil(j.a, j.p, { diam: j.diam }).then(j.ok, j.gagal);
          continue;
        }
        (function (pkt) {
          API.panggil(
            'batch',
            { calls: pkt.map(function (x) { return { action: x.a, payload: x.p }; }) },
            { diam: pkt.every(function (x) { return x.diam; }) }
          ).then(function (hasil) {
            pkt.forEach(function (x, i) {
              var r = (hasil && hasil[i]) || {};
              if (r.tokenBaru) Sesi.simpanToken(r.tokenBaru);
              if (r.ok) x.ok(r.data);
              else {
                if (r.error && r.error.code === 'AUTH_REQUIRED') Sesi.berakhir(r.error.message);
                x.gagal(pesanGalatRamah(r.error || {}, API.versiServer));
              }
            });
          }, function (er) {
            pkt.forEach(function (x) { x.gagal(er); });
          });
        })(paket);
      }
    },
    setelahTulis: function (minta, hasil) {
      this.epoch++;
      var c = this.c, self = this;
      Object.keys(c).forEach(function (k) {
        c[k].basi = true;
        c[k].tulis = true;
      });
      (hasil || []).forEach(function (r, i) {
        var q = minta && minta[i];
        if (r && r.ok && q) {
          var k = self.kunci(q[0], q[1] || {});
          self.c[k] = { d: r.data, t: Date.now(), h: hashData(r.data) };
          if (q[0] === 'display.bundle') TVStorage.simpan(r.data);
        }
      });
      this.simpanSesi();
    },
    isiLangsung: function (a, p, d) {
      var k = this.kunci(a, p || {});
      this.c[k] = { d: d, t: Date.now(), h: hashData(d) };
      this.simpanSesi();
    },
    hapusSemua: function () {
      this.c = {};
      this.inflight = {};
      this.epoch++;
    },
    prefetch: function (daftar, segera) {
      var self = this;
      var fn = function () {
        (daftar || []).forEach(function (x) {
          var k = self.kunci(x[0], x[1] || {});
          if (!self.c[k] && !self.inflight[k]) {
            self._jaringan(x[0], x[1] || {}, k, true).catch(function () {});
          }
        });
      };
      if (segera) fn();
      else if (window.requestIdleCallback) requestIdleCallback(fn, { timeout: 2200 });
      else setTimeout(fn, 800);
    },
    simpanSesi: debounce(function () {
      if (!Sesi.uid) return;
      try {
        var o = {};
        Object.keys(Data.c)
          .sort(function (a, b) { return Data.c[b].t - Data.c[a].t; })
          .slice(0, 25)
          .forEach(function (k) { o[k] = Data.c[k]; });
        sessionStorage.setItem('sd_swr_' + Sesi.uid, JSON.stringify(o));
      } catch (e) {}
    }, 900),
    pulihkanSesi: function () {
      if (!Sesi.uid) return;
      try {
        var o = JSON.parse(sessionStorage.getItem('sd_swr_' + Sesi.uid) || '{}');
        Object.keys(o).forEach(function (k) {
          o[k].basi = true;
          Data.c[k] = o[k];
        });
      } catch (e) {}
    }
  };

  window.SD = {
    API: API,
    Data: Data,
    Sesi: Sesi,
    TVStorage: TVStorage,
    Toast: Toast,
    Muat: Muat,
    hashData: hashData,
    debounce: debounce,
    Q: function (a, p, o) { return Data.ambil(a, p, o); },
    T: function (a, p, o) { return API.panggil(a, p, o); }
  };
})();
