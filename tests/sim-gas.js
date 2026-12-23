/* tests/sim-gas.js — Simulator GAS di Node.js vm (Uji §6.1 GAS Scale Turbo 2 & R1–R13 Rahasia) */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');

const BACKEND_DIR = path.resolve(__dirname, '..', 'backend');
const FRONTEND_DIR = path.resolve(__dirname, '..', 'frontend');

/* ---------- Tiruan Layanan Google Apps Script dengan Penghitung Baca/Tulis ---------- */
let bacaSheet = 0;
let tulisSheet = 0;
let eksekusi = 0;
const logs = [];

const propStore = {};
const cacheStore = new Map();
const sheetsMap = new Map();
const driveFolders = new Map();
let lockHeld = false;

function makeSheet(name) {
  const grid = [];
  return {
    _grid: grid,
    getName: () => name,
    getLastRow: () => grid.length,
    getLastColumn: () => (grid[0] ? grid[0].length : 0),
    getMaxRows: () => Math.max(100, grid.length + 20),
    insertRowsAfter: () => {},
    setFrozenRows: () => {},
    setName: (n) => {
      sheetsMap.delete(name);
      name = n;
      const sh = makeSheet(n);
      sheetsMap.set(n, sh);
      return sh;
    },
    getRange: (row, col, numRows = 1, numCols = 1) => ({
      getValues: () => {
        bacaSheet++;
        const out = [];
        for (let r = 0; r < numRows; r++) {
          const src = grid[row - 1 + r] || [];
          const line = [];
          for (let c = 0; c < numCols; c++) {
            line.push(src[col - 1 + c] !== undefined ? src[col - 1 + c] : '');
          }
          out.push(line);
        }
        return out;
      },
      setValues: (vals) => {
        tulisSheet++;
        for (let r = 0; r < vals.length; r++) {
          const rr = row - 1 + r;
          if (!grid[rr]) grid[rr] = [];
          for (let c = 0; c < vals[r].length; c++) {
            grid[rr][col - 1 + c] = vals[r][c];
          }
        }
      },
      setFontWeight: () => {},
      setNumberFormat: () => {}
    })
  };
}

const mockSS = {
  _id: 'ss_smartdisplay_001',
  getId: () => 'ss_smartdisplay_001',
  getUrl: () => 'https://docs.google.com/spreadsheets/d/ss_smartdisplay_001',
  getSheets: () => Array.from(sheetsMap.values()),
  getSheetByName: (n) => sheetsMap.get(n) || null,
  insertSheet: (n) => {
    const sh = makeSheet(n);
    sheetsMap.set(n, sh);
    return sh;
  }
};
sheetsMap.set('Sheet1', makeSheet('Sheet1'));

function makeFolder(id, name) {
  const f = {
    getId: () => id,
    getName: () => name,
    getUrl: () => 'https://drive.google.com/drive/folders/' + id,
    getFoldersByName: (nm) => {
      const found = Array.from(driveFolders.values()).filter((x) => x.getName() === nm);
      let i = 0;
      return { hasNext: () => i < found.length, next: () => found[i++] };
    },
    createFolder: (nm) => {
      const cid = 'fld_' + driveFolders.size + '_' + Date.now();
      const child = makeFolder(cid, nm);
      driveFolders.set(cid, child);
      return child;
    },
    createFile: () => ({
      getId: () => 'file_' + Date.now(),
      setSharing: () => {}
    })
  };
  return f;
}

const sandbox = {
  console,
  Date,
  Math,
  JSON,
  Object,
  Array,
  String,
  Number,
  Boolean,
  RegExp,
  Error,
  parseInt,
  parseFloat,
  isNaN,
  encodeURIComponent,
  Logger: {
    log: (msg) => logs.push(String(msg))
  },
  Session: {
    getScriptTimeZone: () => 'Asia/Makassar'
  },
  PropertiesService: {
    getScriptProperties: () => ({
      getProperties: () => Object.assign({}, propStore),
      getProperty: (k) => (propStore[k] !== undefined ? propStore[k] : null),
      setProperty: (k, v) => { propStore[k] = String(v); },
      setProperties: (obj) => {
        Object.keys(obj).forEach((k) => { propStore[k] = String(obj[k]); });
      },
      deleteProperty: (k) => { delete propStore[k]; }
    })
  },
  CacheService: {
    getScriptCache: () => ({
      get: (k) => (cacheStore.has(k) ? cacheStore.get(k) : null),
      getAll: (keys) => {
        const o = {};
        keys.forEach((k) => { if (cacheStore.has(k)) o[k] = cacheStore.get(k); });
        return o;
      },
      put: (k, v) => {
        const s = String(v);
        if (Buffer.byteLength(s, 'utf8') > 102400) throw new Error('Cache > 100KB');
        cacheStore.set(k, s);
      },
      putAll: (obj) => {
        Object.keys(obj).forEach((k) => {
          const s = String(obj[k]);
          if (Buffer.byteLength(s, 'utf8') > 102400) throw new Error('Cache > 100KB');
          cacheStore.set(k, s);
        });
      },
      remove: (k) => { cacheStore.delete(k); }
    })
  },
  LockService: {
    getScriptLock: () => ({
      tryLock: () => {
        if (lockHeld) return false;
        lockHeld = true;
        return true;
      },
      releaseLock: () => { lockHeld = false; }
    })
  },
  SpreadsheetApp: {
    create: () => mockSS,
    openById: () => mockSS
  },
  DriveApp: {
    Access: { ANYONE_WITH_LINK: 'ANYONE_WITH_LINK' },
    Permission: { VIEW: 'VIEW' },
    createFolder: (nm) => {
      const id = 'root_' + (driveFolders.size + 1);
      const f = makeFolder(id, nm);
      driveFolders.set(id, f);
      return f;
    },
    getFolderById: (id) => {
      if (!driveFolders.has(id)) throw new Error('Folder tidak ada');
      return driveFolders.get(id);
    },
    getFoldersByName: (nm) => {
      const found = Array.from(driveFolders.values()).filter((x) => x.getName() === nm);
      let i = 0;
      return { hasNext: () => i < found.length, next: () => found[i++] };
    },
    getFileById: () => ({ moveTo: () => {} })
  },
  UrlFetchApp: {
    fetch: () => ({ getResponseCode: () => 503, getContentText: () => '' })
  },
  ContentService: {
    MimeType: { JSON: 'application/json' },
    createTextOutput: (txt) => ({
      _txt: txt,
      setMimeType: function () { return this; },
      getContent: function () { return this._txt; }
    })
  },
  Utilities: {
    DigestAlgorithm: { SHA_256: 'sha256', MD5: 'md5' },
    getUuid: () => crypto.randomUUID(),
    computeDigest: (alg, str) => Array.from(crypto.createHash(alg).update(String(str)).digest()),
    computeHmacSha256Signature: (val, key) => Array.from(crypto.createHmac('sha256', String(key)).update(String(val)).digest()),
    base64Encode: (bytes) => Buffer.from(bytes).toString('base64'),
    base64EncodeWebSafe: (input) => {
      const buf = typeof input === 'string' ? Buffer.from(input, 'utf8') : Buffer.from(input);
      return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_');
    },
    base64Decode: (str) => Array.from(Buffer.from(String(str), 'base64')),
    base64DecodeWebSafe: (str) => {
      const b64 = String(str).replace(/-/g, '+').replace(/_/g, '/');
      return Array.from(Buffer.from(b64, 'base64'));
    },
    newBlob: (bytes) => ({
      getDataAsString: () => Buffer.from(bytes).toString('utf8')
    }),
    formatDate: (d, _tz, fmt) => {
      const pad = (n) => String(n).padStart(2, '0');
      const yyyy = d.getFullYear(), MM = pad(d.getMonth() + 1), dd = pad(d.getDate());
      const HH = pad(d.getHours()), mm = pad(d.getMinutes());
      if (fmt === 'HH:mm') return `${HH}:${mm}`;
      if (fmt === 'yyyy-MM-dd') return `${yyyy}-${MM}-${dd}`;
      return `${yyyy}-${MM}-${dd} ${HH}:${mm}`;
    }
  }
};

const ctx = vm.createContext(sandbox);
const urutanGs = ['Config.gs', 'Core.gs', 'Db.gs', 'Auth.gs', 'Logika.gs', 'Sistem.gs'];
for (const f of urutanGs) {
  const code = fs.readFileSync(path.join(BACKEND_DIR, f), 'utf8');
  vm.runInContext(code, ctx, { filename: f });
}

function eks(fn) {
  eksekusi++;
  vm.runInContext('_DB={};_PEND={};_SEQ={};_PROP=null;_PROP_UBAH={};_VERS=null;_SS=null;', ctx);
  return fn();
}

function post(action, payload, token) {
  return eks(() =>
    JSON.parse(
      ctx.doPost({ postData: { contents: JSON.stringify({ action, payload: payload || {}, token: token || '' }) } }).getContent()
    )
  );
}

function get(parameter) {
  return eks(() => JSON.parse(ctx.doGet({ parameter: parameter || {} }).getContent()));
}

function ukur(label, fn) {
  const r0 = bacaSheet, w0 = tulisSheet, e0 = eksekusi;
  const res = fn();
  const stat = {
    eksekusi: eksekusi - e0,
    bacaSheets: bacaSheet - r0,
    tulisSheets: tulisSheet - w0,
    cached: !!(res && res.cached),
    ok: !!(res && res.ok)
  };
  console.log('📊', label.padEnd(42), JSON.stringify(stat));
  return { res, stat };
}

function assert(cond, msg) {
  if (!cond) {
    console.error('❌ GAGAL:', msg);
    process.exit(1);
  }
}

/* ==================== SKENARIO PENGUJIAN WAJIB ==================== */
console.log('=== 1. Uji Setup Idempoten & Ekstraksi Sandi Awal ===');
eks(() => ctx.setupAppEnvironment());
const logText = logs.join('\n');
assert(logText.includes('Setup selesai'), 'setupAppEnvironment harus mencetak Setup selesai');
const matchPass = logText.match(/Kata sandi\s*:\s*([A-Za-z0-9]+)/);
assert(matchPass, 'Sandi awal harus dicetak sekali saat setup pertama');
const adminPass = matchPass[1];
const secretAwal = propStore.SESSION_SECRET;

/* Jalankan setup ke-2 kali untuk memastikan idempoten (tidak menimpa SESSION_SECRET/sandi) */
logs.length = 0;
eks(() => ctx.setupAppEnvironment());
assert(propStore.SESSION_SECRET === secretAwal, 'R10: setupAppEnvironment tidak boleh menimpa SESSION_SECRET');
assert(!logs.join('\n').includes('Kata sandi    :'), 'R10: setup ke-2 tidak boleh menimpa sandi lama');

console.log('\n=== 2. Uji Ping & Koneksi doGet ===');
const ping = get({ ping: '1' });
assert(ping.success === true && ping.ok === true, 'doGet ?ping harus mengembalikan {"success":true}');

console.log('\n=== 3. Uji Login + _sesudah (1 Panggilan Login → Boot + Dashboard) ===');
cacheStore.clear(); // Dinginkan cache untuk ukur cold boot
const loginCold = ukur('Login + _sesudah [boot, dash] (dingin)', () =>
  post('auth.login', {
    username: 'admin',
    password: adminPass,
    _sesudah: [['auth.boot', {}], ['dash.data', {}]]
  })
);
assert(loginCold.res.ok && loginCold.res.data.token, 'Login harus berhasil');
assert(loginCold.res.sesudah && loginCold.res.sesudah.length === 2, '_sesudah harus mengembalikan 2 hasil baca');
assert(loginCold.stat.eksekusi === 1, 'Login → Dashboard wajib 1 eksekusi');
const token = loginCold.res.data.token;

console.log('\n=== 4. Uji Cache Hangat L2 & L1 (0 getValues saat diulang) ===');
const bootWarm = ukur('auth.boot diulang (cache hangat)', () => post('auth.boot', {}, token));
assert(bootWarm.stat.bacaSheets === 0 && bootWarm.stat.cached === true, 'auth.boot ulang wajib 0 getValues & cached:true');

const tvWarm = ukur('display.bundle dingin→hangat #1', () => post('display.bundle', {}));
assert(tvWarm.stat.bacaSheets === 0, 'display.bundle memakai L1 tabel yang sudah hangat (0 getValues)');
const tvWarm2 = ukur('display.bundle diulang (L2 hangat)', () => post('display.bundle', {}));
assert(tvWarm2.stat.bacaSheets === 0 && tvWarm2.stat.cached === true, 'display.bundle ke-2 wajib L2 cached:true');

console.log('\n=== 5. Uji Batch 4 Aksi Baca vs Terpisah ===');
const batchRes = ukur('Batch 4 aksi baca dalam 1 POST', () =>
  post('batch', {
    calls: [
      { action: 'dash.data', payload: {} },
      { action: 'playlist.list', payload: {} },
      { action: 'jadwal.list', payload: {} },
      { action: 'pengaturan.get', payload: {} }
    ]
  }, token)
);
assert(batchRes.stat.eksekusi === 1 && batchRes.stat.bacaSheets === 0, 'Batch 4 baca wajib 1 eksekusi & 0 getValues');

/* Batch berisi aksi tulis wajib ditolak */
const batchTulis = post('batch', { calls: [{ action: 'playlist.delete', payload: { ID_Konten: 'KNT-001' } }] }, token);
assert(batchTulis.data[0].ok === false, 'Batch wajib menolak aksi tulis');

console.log('\n=== 6. Uji Tulis 1 Baris + Write-Through + _sesudah (0 getValues, <= 2 setValues) ===');
const simpanKonten = ukur('Simpan 1 Konten + _sesudah (L1 hangat)', () =>
  post('playlist.save', {
    Judul: 'Pengumuman Layanan Baru',
    Tipe_Media: 'Pengumuman_Teks',
    URL_Media: 'Layanan Sabtu Pagi dibuka pukul 08:00 - 11:30 WITA.',
    Caption: 'Inovasi Layanan Akhir Pekan',
    Durasi_Detik: 14,
    Tgl_Mulai: '2025-01-01',
    Tgl_Selesai: '2028-12-31',
    _sesudah: [['playlist.list', {}], ['display.bundle', {}]]
  }, token)
);
assert(simpanKonten.res.ok, 'Simpan konten harus berhasil');
assert(simpanKonten.stat.bacaSheets === 0, 'Simpan pada L1 hangat wajib 0 getValues');
assert(simpanKonten.stat.tulisSheets <= 2, 'Simpan 1 baris wajib <= 2 setValues');
assert(simpanKonten.res.sesudah[0].data.items.length === 4, 'Data baru harus langsung terlihat di _sesudah');

const bacaSetelahTulis = ukur('Baca playlist.list setelah tulis', () => post('playlist.list', {}, token));
assert(bacaSetelahTulis.stat.bacaSheets === 0, 'Baca setelah tulis wajib 0 getValues berkat write-through L1');
assert(bacaSetelahTulis.res.data.items.length === 4, 'Jumlah konten harus 4');

console.log('\n=== 7. Uji Toggle Pengingat Sholat & Keamanan Brute-Force ===');
const togSholat = ukur('Matikan Pengingat Sholat (toggleSholat)', () =>
  post('pengaturan.toggleSholat', { aktif: false, _sesudah: [['display.bundle', {}]] }, token)
);
assert(togSholat.res.ok && togSholat.res.sesudah[0].data.sholat.aktif === false, 'Toggle sholat nonaktif harus langsung tercermin di TV bundle');

/* Uji 5x gagal login memicu lockout 15 menit (R9) */
for (let i = 0; i < 5; i++) {
  const salah = post('auth.login', { username: 'admin', password: 'salah_password' });
  assert(!salah.ok, 'Login salah harus ditolak');
  if (i === 4) assert(salah.error.code === 'LOCKED', 'Percobaan gagal ke-5 wajib memicu LOCKED');
}
const saatTerkunci = post('auth.login', { username: 'admin', password: adminPass });
assert(!saatTerkunci.ok && saatTerkunci.error.code === 'LOCKED', 'Login benar saat masa lockout harus tetap ditolak');

/* Reset akses darurat membuka kunci & mengganti sandi */
eks(() => ctx.resetAksesDarurat());
assert(propStore.LOGIN_KUNCI_SAMPAI === '0', 'resetAksesDarurat harus membuka lockout');

console.log('\n=== 8. Audit Sintaks JS Frontend & Kebersihan R1/R11 ===');
for (const jf of ['config.js', 'ikon.js', 'demo.js', 'api.js', 'app.js']) {
  const src = fs.readFileSync(path.join(FRONTEND_DIR, 'js', jf), 'utf8');
  new Function(src);
  assert(!src.includes('google.script.run'), `${jf} dilarang memakai google.script.run`);
  assert(!src.includes('application/json'), `${jf} dilarang memakai Content-Type application/json ke GAS`);
}
const swSrc = fs.readFileSync(path.join(FRONTEND_DIR, 'sw.js'), 'utf8');
new Function(swSrc);

console.log('\n✅ SEMUA UJI SIMULATOR GAS, ANGGARAN TURBO2, & AUDIT KEAMANAN LULUS 100%!');
