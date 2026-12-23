/* Db.gs — Mesin database in-memory + L1 CacheX write-through + Unit-of-Work setValues */

var _SS = _SS || null;
var _DB = _DB || {};
var _PEND = _PEND || {};
var _SEQ = _SEQ || {};

function ss_() {
  if (!_SS) _SS = SpreadsheetApp.openById(prop_('SPREADSHEET_ID'));
  return _SS;
}

function sheet_(t) {
  var sh = ss_().getSheetByName(t);
  if (!sh) throw galat_('DB_MISSING_TAB', 'Tab "' + t + '" belum ada. Jalankan setupAppEnvironment().');
  return sh;
}

function keString_(v) {
  if (v instanceof Date) {
    var tz = Session.getScriptTimeZone() || 'Asia/Makassar';
    var jam = Utilities.formatDate(v, tz, 'HH:mm');
    if (v.getFullYear() < 1901) return jam;
    return Utilities.formatDate(v, tz, jam === '00:00' ? 'yyyy-MM-dd' : 'yyyy-MM-dd HH:mm');
  }
  if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
  return v === null || v === undefined ? '' : String(v);
}

function sel_(v) {
  if (v === null || v === undefined) return '';
  if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
  if (typeof v === 'object') v = JSON.stringify(v);
  v = String(v);
  if (/^[=+\-@]/.test(v) && !/^-?\d+(\.\d+)?$/.test(v)) v = "'" + v;
  return v;
}

function muatTabel_(t) {
  if (_DB[t]) return _DB[t];
  var key = 't_' + t + '_' + versi_('tab_' + t);
  var hit = CacheX.get(key);
  if (hit) {
    _DB[t] = { head: hit.head, rows: hit.rows, n0: hit.rows.length, idx: null, idxN: -1 };
    return _DB[t];
  }
  var sh = sheet_(t);
  var last = sh.getLastRow();
  var defHead = (TABEL[t] && TABEL[t].kolom) || [];
  var lastCol = Math.max(defHead.length, sh.getLastColumn(), 1);
  var head = last >= 1
    ? sh.getRange(1, 1, 1, lastCol).getValues()[0].map(String)
    : defHead.slice();
  var vals = last > 1 ? sh.getRange(2, 1, last - 1, head.length).getValues() : [];
  var rows = vals.map(function (r) {
    var o = {}, kosong = true;
    head.forEach(function (h, j) {
      if (h) {
        o[h] = keString_(r[j]);
        if (o[h] !== '') kosong = false;
      }
    });
    if (kosong) o.__kosong = true;
    return o;
  });
  _DB[t] = { head: head, rows: rows, n0: rows.length, idx: null, idxN: -1 };
  CacheX.put(key, { head: head, rows: rows }, 3600);
  return _DB[t];
}

function pkKolom_(t) {
  return (TABEL[t] && TABEL[t].pk) || 'id';
}

function indeks_(t) {
  var d = muatTabel_(t);
  var pk = pkKolom_(t);
  if (!d.idx || d.idxN !== d.rows.length) {
    d.idx = {};
    d.rows.forEach(function (r, i) {
      if (!r.__kosong && r[pk]) d.idx[String(r[pk])] = i;
    });
    d.idxN = d.rows.length;
  }
  return d.idx;
}

var DB = {
  all: function (t) {
    return muatTabel_(t).rows.filter(function (r) { return !r.__kosong; });
  },
  get: function (t, id) {
    var i = indeks_(t)[String(id)];
    return i === undefined ? null : muatTabel_(t).rows[i];
  },
  insert: function (t, listRows) {
    var d = muatTabel_(t);
    var p = (_PEND[t] = _PEND[t] || { tambah: [], ubah: {} });
    listRows.forEach(function (r) {
      /* Gunakan kembali baris kosong yang sudah ada di bawah n0 agar sheet tetap rapat */
      var slotKosong = -1;
      for (var i = 0; i < d.n0; i++) {
        if (d.rows[i] && d.rows[i].__kosong) {
          slotKosong = i;
          break;
        }
      }
      var bersih = {};
      d.head.forEach(function (h) {
        if (h) bersih[h] = r[h] === undefined || r[h] === null ? '' : String(r[h]);
      });
      if (slotKosong >= 0) {
        d.rows[slotKosong] = bersih;
        p.ubah[slotKosong] = 1;
      } else {
        d.rows.push(bersih);
        p.tambah.push(bersih);
      }
    });
    d.idx = null;
  },
  update: function (t, id, patch) {
    var d = muatTabel_(t);
    var i = indeks_(t)[String(id)];
    if (i === undefined) throw galat_('NOT_FOUND', 'Data "' + id + '" tidak ditemukan di ' + t + '.');
    Object.keys(patch).forEach(function (k) {
      if (k !== '__kosong') d.rows[i][k] = patch[k] === undefined || patch[k] === null ? '' : String(patch[k]);
    });
    delete d.rows[i].__kosong;
    var p = (_PEND[t] = _PEND[t] || { tambah: [], ubah: {} });
    if (i < d.n0) p.ubah[i] = 1;
    d.idx = null;
  },
  upsert: function (t, id, rowObj) {
    if (this.get(t, id)) this.update(t, id, rowObj);
    else this.insert(t, [rowObj]);
  },
  remove: function (t, id) {
    var d = muatTabel_(t);
    var i = indeks_(t)[String(id)];
    if (i === undefined) throw galat_('NOT_FOUND', 'Data "' + id + '" tidak ditemukan di ' + t + '.');
    var kosongObj = { __kosong: true };
    d.head.forEach(function (h) { if (h) kosongObj[h] = ''; });
    d.rows[i] = kosongObj;
    var p = (_PEND[t] = _PEND[t] || { tambah: [], ubah: {} });
    if (i < d.n0) p.ubah[i] = 1;
    d.idx = null;
  },
  nextId: function (t, prefix) {
    var pk = pkKolom_(t);
    var rows = this.all(t);
    var maks = 0;
    var re = new RegExp('^' + prefix + '-(\\d+)$');
    rows.forEach(function (r) {
      var m = String(r[pk] || '').match(re);
      if (m) maks = Math.max(maks, parseInt(m[1], 10));
    });
    var urut = String(maks + 1);
    while (urut.length < 3) urut = '0' + urut;
    return prefix + '-' + urut;
  }
};

function flush_() {
  var ubahTab = [];
  Object.keys(_PEND).forEach(function (t) {
    var p = _PEND[t];
    var d = _DB[t];
    if (!d) return;
    var sh = sheet_(t);
    var head = d.head;
    var keBaris = function (r) {
      return head.map(function (c) { return c && !r.__kosong ? sel_(r[c]) : ''; });
    };

    /* 1. Gabungkan indeks baris yang bersebelahan menjadi 1 panggilan setValues per blok */
    var idx = Object.keys(p.ubah).map(Number).sort(function (a, b) { return a - b; });
    var i = 0;
    while (i < idx.length) {
      var a = idx[i], b = a;
      while (i + 1 < idx.length && idx[i + 1] - b <= 1) {
        i++;
        b = idx[i];
      }
      sh.getRange(a + 2, 1, b - a + 1, head.length).setValues(d.rows.slice(a, b + 1).map(keBaris));
      i++;
    }

    /* 2. Tulis semua baris baru dalam 1 panggilan setValues */
    if (p.tambah.length) {
      var mulai = d.n0 + 2;
      var perlu = mulai + p.tambah.length - 1;
      var maks = sh.getMaxRows();
      if (perlu > maks) sh.insertRowsAfter(maks, perlu - maks + 200);
      sh.getRange(mulai, 1, p.tambah.length, head.length).setValues(p.tambah.map(keBaris));
      d.n0 = d.rows.length;
    }
    ubahTab.push(t);
  });

  if (ubahTab.length) {
    naikkanVersi_(ubahTab.map(function (t) { return 'tab_' + t; }).concat(['data']));
    ubahTab.forEach(function (t) {
      var d = _DB[t];
      CacheX.put('t_' + t + '_' + versi_('tab_' + t), { head: d.head, rows: d.rows }, 3600);
    });
  }
  _PEND = {};
  Object.keys(_SEQ).forEach(function (k) { setProp_(k, _SEQ[k]); });
  _SEQ = {};
  flushProp_();
}

function kunci_(fn) {
  var l = LockService.getScriptLock();
  if (!l.tryLock(20000)) {
    throw galat_('SERVER_BUSY', 'Server sedang memproses penyimpanan lain. Mencoba ulang otomatis…');
  }
  try {
    _DB = {};
    _VERS = null;
    var r = fn();
    flush_();
    return r;
  } catch (e) {
    _PEND = {};
    _DB = {};
    _SEQ = {};
    _PROP_UBAH = {};
    throw e;
  } finally {
    l.releaseLock();
  }
}

function kunciDanFlush_() {
  var l = LockService.getScriptLock();
  if (!l.tryLock(15000)) return;
  try {
    flush_();
  } finally {
    l.releaseLock();
  }
}
