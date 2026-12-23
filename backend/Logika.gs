/* Logika.gs — Logika bisnis Playlist, Jadwal, Running Text, Drive Upload, & Waktu Sholat */

var SD_AKSI = SD_AKSI || {};
if (typeof daftarAksi_ !== 'function') {
  this.daftarAksi_ = function (nama, cfg) { SD_AKSI[nama] = cfg; };
}

/* ---------- Utilitas Tanggal & Pengaturan ---------- */
function tzScript_() {
  return Session.getScriptTimeZone() || 'Asia/Makassar';
}

function tanggalHariIni_() {
  return Utilities.formatDate(new Date(), tzScript_(), 'yyyy-MM-dd');
}

function formatWaktuSekarang_() {
  return Utilities.formatDate(new Date(), tzScript_(), 'yyyy-MM-dd HH:mm');
}

function petaPengaturanSemua_() {
  var out = Object.assign({}, SETTING_DEFAULT);
  DB.all('Pengaturan_Display').forEach(function (r) {
    if (r.Kunci) out[r.Kunci] = r.Nilai;
  });
  return out;
}

function petaPengaturanPublik_() {
  var semua = petaPengaturanSemua_();
  var out = {};
  SETTING_PUBLIK.forEach(function (k) {
    out[k] = semua[k] !== undefined ? semua[k] : '';
  });
  return out;
}

function cariKotaSholat_(idAtauNama) {
  var target = String(idAtauNama || '2103').toLowerCase();
  for (var i = 0; i < KOTA_SHOLAT.length; i++) {
    if (KOTA_SHOLAT[i].id === target || KOTA_SHOLAT[i].nama.toLowerCase() === target) {
      return KOTA_SHOLAT[i];
    }
  }
  return KOTA_SHOLAT[0];
}

/* ---------- Kalkulasi Astronomis Waktu Sholat Kemenag RI (Fallback Mandiri & Akurat) ---------- */
function tambahMenitJam_(jamStr, deltaMenit) {
  var m = String(jamStr || '00:00').match(/^(\d{1,2}):(\d{2})/);
  if (!m) return '00:00';
  var total = parseInt(m[1], 10) * 60 + parseInt(m[2], 10) + Number(deltaMenit || 0);
  total = ((total % 1440) + 1440) % 1440;
  var hh = String(Math.floor(total / 60));
  var mm = String(total % 60);
  if (hh.length < 2) hh = '0' + hh;
  if (mm.length < 2) mm = '0' + mm;
  return hh + ':' + mm;
}

function hitungSholatAstronomis_(kota, tglStr) {
  var parts = String(tglStr).split('-').map(Number);
  var y = parts[0] || 2026, m = parts[1] || 1, d = parts[2] || 1;
  var rad = Math.PI / 180, deg = 180 / Math.PI;

  var a = Math.floor((14 - m) / 12);
  var yy = y + 4800 - a;
  var mm = m + 12 * a - 3;
  var jd = d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045;
  var n = jd - 2451545.0 + 0.5;

  var g = ((357.529 + 0.98560028 * n) % 360) * rad;
  var q = (280.459 + 0.98564736 * n) % 360;
  var L = ((q + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) % 360) * rad;
  var e = (23.439 - 0.00000036 * n) * rad;

  var decl = Math.asin(Math.sin(e) * Math.sin(L));
  var ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)) * deg / 15;
  if (ra < 0) ra += 24;
  var eqt = q / 15 - ra;
  if (eqt > 12) eqt -= 24;
  if (eqt < -12) eqt += 24;

  var transit = 12 + kota.tz - kota.lng / 15 - eqt;
  var latR = kota.lat * rad;

  function sudutJam(altDeg) {
    var altR = altDeg * rad;
    var cosH = (Math.sin(altR) - Math.sin(latR) * Math.sin(decl)) / (Math.cos(latR) * Math.cos(decl));
    cosH = Math.max(-1, Math.min(1, cosH));
    return Math.acos(cosH) * deg / 15;
  }

  var asharAlt = Math.atan(1 / (1 + Math.tan(Math.abs(latR - decl)))) * deg;
  var ihtiyat = 2 / 60; // +2 menit ihtiyati standar Kemenag RI

  function fmt(jamDesimal) {
    var totMenit = Math.round((jamDesimal + ihtiyat) * 60);
    totMenit = ((totMenit % 1440) + 1440) % 1440;
    var hh = String(Math.floor(totMenit / 60));
    var mn = String(totMenit % 60);
    return (hh.length < 2 ? '0' + hh : hh) + ':' + (mn.length < 2 ? '0' + mn : mn);
  }

  return {
    Tanggal: tglStr,
    Subuh: fmt(transit - sudutJam(-20)),
    Dzuhur: fmt(transit + 1 / 60),
    Ashar: fmt(transit + sudutJam(asharAlt)),
    Maghrib: fmt(transit + sudutJam(-0.833)),
    Isya: fmt(transit + sudutJam(-18)),
    Kota: kota.nama
  };
}

function ambilJadwalKemenagBulan_(kotaId, tahun, bulan) {
  try {
    var bln = String(bulan).length < 2 ? '0' + bulan : String(bulan);
    var url = 'https://api.myquran.com/v2/sholat/jadwal/' + encodeURIComponent(kotaId) + '/' + tahun + '/' + bln;
    var resp = UrlFetchApp.fetch(url, { muteHttpExceptions: true, validateHttpsCertificates: true });
    if (resp.getResponseCode() !== 200) return null;
    var body = JSON.parse(resp.getContentText());
    if (!body || !body.status || !body.data || !Array.isArray(body.data.jadwal)) return null;
    var lokasi = body.data.lokasi || '';
    return body.data.jadwal.map(function (j) {
      return {
        Tanggal: j.date,
        Subuh: j.subuh,
        Dzuhur: j.dzuhur,
        Ashar: j.ashar,
        Maghrib: j.maghrib,
        Isya: j.isya,
        Kota: lokasi
      };
    });
  } catch (e) {
    return null;
  }
}

function jadwalSholatHariIni_(cfg) {
  cfg = cfg || petaPengaturanPublik_();
  var tgl = tanggalHariIni_();
  var kota = cariKotaSholat_(cfg.Kota_Jadwal_Sholat);
  var koreksi = parseInt(cfg.Koreksi_Menit_Sholat || '0', 10) || 0;
  var baris = DB.get('Cache_Jadwal_Sholat', tgl);
  var dasar = (baris && baris.Subuh && (!baris.Kota || baris.Kota.toLowerCase().indexOf(kota.nama.toLowerCase().replace('kab. ', '').replace('kota ', '')) >= 0))
    ? baris
    : hitungSholatAstronomis_(kota, tgl);

  return {
    tanggal: tgl,
    kotaId: kota.id,
    kotaNama: cfg.Nama_Kota_Sholat || kota.nama,
    zona: cfg.Zona_Waktu || kota.zona,
    aktif: cfg.Sholat_Aktif === 'TRUE',
    countdownDetik: Math.max(10, parseInt(cfg.Durasi_Countdown_Detik || '60', 10) || 60),
    adzanDetik: Math.max(15, parseInt(cfg.Durasi_Masuk_Waktu_Detik || '120', 10) || 120),
    temaWallpaper: cfg.Tema_Wallpaper_Sholat || 'masjid_malam',
    urlWallpaperKustom: cfg.URL_Wallpaper_Kustom || '',
    waktu: {
      Subuh: tambahMenitJam_(dasar.Subuh, koreksi),
      Dzuhur: tambahMenitJam_(dasar.Dzuhur, koreksi),
      Ashar: tambahMenitJam_(dasar.Ashar, koreksi),
      Maghrib: tambahMenitJam_(dasar.Maghrib, koreksi),
      Isya: tambahMenitJam_(dasar.Isya, koreksi)
    }
  };
}

/* ---------- Helper Filter Data Tayang ---------- */
function daftarPlaylistAktif_() {
  var hariIni = tanggalHariIni_();
  return DB.all('Playlist_Konten')
    .filter(function (r) {
      if (String(r.Status_Aktif).toUpperCase() !== 'TRUE') return false;
      if (r.Tgl_Mulai && String(r.Tgl_Mulai).slice(0, 10) > hariIni) return false;
      if (r.Tgl_Selesai && String(r.Tgl_Selesai).slice(0, 10) < hariIni) return false;
      return true;
    })
    .sort(function (a, b) {
      return (Number(a.Urutan) || 999) - (Number(b.Urutan) || 999);
    });
}

function daftarJadwalHariIni_() {
  var hariIni = tanggalHariIni_();
  var semuaAktif = DB.all('Jadwal_Kegiatan').filter(function (r) {
    return String(r.Status_Tampil).toUpperCase() === 'TRUE';
  });
  var tepatHariIni = semuaAktif.filter(function (r) {
    return String(r.Tanggal).slice(0, 10) === hariIni;
  });
  var sumber = tepatHariIni.length > 0
    ? tepatHariIni
    : semuaAktif.filter(function (r) { return String(r.Tanggal).slice(0, 10) >= hariIni; }).slice(0, 6);
  return sumber.sort(function (a, b) {
    return String(a.Waktu_Mulai || '').localeCompare(String(b.Waktu_Mulai || ''));
  });
}

function daftarRunningTextAktif_() {
  return DB.all('Running_Text')
    .filter(function (r) { return String(r.Status_Aktif).toUpperCase() === 'TRUE' && r.Isi_Pesan; })
    .sort(function (a, b) { return (Number(a.Urutan) || 999) - (Number(b.Urutan) || 999); });
}

/* ---------- Helper Unggah Media Base64 ke Google Drive (Di Luar Lock!) ---------- */
function simpanBerkasDrive_(base64DataUrl, namaFile, jenisFolder) {
  var m = String(base64DataUrl || '').match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!m) throw galat_('VALIDATION', 'Format berkas gambar tidak valid.');
  var mime = m[1];
  var bytes = Utilities.base64Decode(m[2]);
  if (bytes.length > 6 * 1024 * 1024) {
    throw galat_('VALIDATION', 'Ukuran gambar melebihi batas 6 MB.');
  }
  var folderId = jenisFolder === 'wallpaper'
    ? prop_('WALLPAPER_FOLDER_ID') || prop_('KONTEN_FOLDER_ID')
    : prop_('KONTEN_FOLDER_ID');
  if (!folderId) throw galat_('NOT_SETUP', 'Folder Drive belum tersedia. Jalankan setupAppEnvironment().');

  var bersihNama = String(namaFile || 'media').replace(/[^a-zA-Z0-9._-]/g, '_');
  var blob = Utilities.newBlob(bytes, mime, Date.now() + '_' + bersihNama);
  var folder = DriveApp.getFolderById(folderId);
  var file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return 'https://drive.google.com/thumbnail?id=' + file.getId() + '&sz=w1920';
}

/* ============================================================================
   1. ENDPOINT PUBLIK LAYAR TV (display.bundle)
   ============================================================================ */
daftarAksi_('display.bundle', {
  publik: true,
  tulis: false,
  fn: function () {
    var cfg = petaPengaturanPublik_();
    return {
      pengaturan: cfg,
      playlist: daftarPlaylistAktif_(),
      jadwal: daftarJadwalHariIni_(),
      runningText: daftarRunningTextAktif_(),
      sholat: jadwalSholatHariIni_(cfg),
      hariIni: tanggalHariIni_()
    };
  }
});

/* ============================================================================
   2. ENDPOINT DASHBOARD & ANALITIK ADMIN (dash.data)
   ============================================================================ */
daftarAksi_('dash.data', {
  publik: false,
  tulis: false,
  fn: function () {
    var hariIni = tanggalHariIni_();
    var semuaKonten = DB.all('Playlist_Konten');
    var aktifKonten = daftarPlaylistAktif_();
    var semuaJadwal = DB.all('Jadwal_Kegiatan');
    var jadwalHari = daftarJadwalHariIni_();
    var semuaTeks = DB.all('Running_Text');
    var cfg = petaPengaturanPublik_();

    var hitungTipe = { Gambar: 0, Video_YouTube: 0, Video_Drive: 0, Pengumuman_Teks: 0 };
    var kadaluarsa = 0;
    semuaKonten.forEach(function (r) {
      var tp = r.Tipe_Media || 'Gambar';
      if (hitungTipe[tp] === undefined) hitungTipe[tp] = 0;
      if (String(r.Status_Aktif).toUpperCase() === 'TRUE') hitungTipe[tp]++;
      if (r.Tgl_Selesai && String(r.Tgl_Selesai).slice(0, 10) < hariIni) kadaluarsa++;
    });

    /* Hitung jumlah kegiatan per minggu pada bulan berjalan */
    var blnIni = hariIni.slice(0, 7);
    var minggu = [0, 0, 0, 0];
    semuaJadwal.forEach(function (r) {
      var t = String(r.Tanggal || '').slice(0, 10);
      if (t.slice(0, 7) === blnIni) {
        var tglAngka = parseInt(t.slice(8, 10), 10) || 1;
        var idx = Math.min(3, Math.floor((tglAngka - 1) / 7));
        minggu[idx]++;
      }
    });

    return {
      kpi: {
        kontenAktif: aktifKonten.length,
        totalKonten: semuaKonten.length,
        kontenKadaluarsa: kadaluarsa,
        jadwalHariIni: jadwalHari.length,
        totalJadwal: semuaJadwal.length,
        teksAktif: daftarRunningTextAktif_().length,
        totalTeks: semuaTeks.length,
        sholatAktif: cfg.Sholat_Aktif === 'TRUE'
      },
      distribusiTipe: [
        { tipe: 'Gambar', label: 'Poster / Gambar', jumlah: hitungTipe.Gambar },
        { tipe: 'Video_YouTube', label: 'Video YouTube', jumlah: hitungTipe.Video_YouTube },
        { tipe: 'Video_Drive', label: 'Video Drive', jumlah: hitungTipe.Video_Drive },
        { tipe: 'Pengumuman_Teks', label: 'Pengumuman Teks', jumlah: hitungTipe.Pengumuman_Teks }
      ],
      kegiatanMingguan: [
        { label: 'Minggu 1', jumlah: minggu[0] },
        { label: 'Minggu 2', jumlah: minggu[1] },
        { label: 'Minggu 3', jumlah: minggu[2] },
        { label: 'Minggu 4', jumlah: minggu[3] }
      ],
      bulanLabel: blnIni,
      agendaHariIni: jadwalHari.slice(0, 6),
      sholat: jadwalSholatHariIni_(cfg),
      pengaturan: cfg
    };
  }
});

/* ============================================================================
   3. CRUD PLAYLIST KONTEN
   ============================================================================ */
daftarAksi_('playlist.list', {
  publik: false,
  tulis: false,
  fn: function () {
    var hariIni = tanggalHariIni_();
    var items = DB.all('Playlist_Konten')
      .map(function (r) {
        var st = 'Aktif';
        if (String(r.Status_Aktif).toUpperCase() !== 'TRUE') st = 'Nonaktif';
        else if (r.Tgl_Selesai && String(r.Tgl_Selesai).slice(0, 10) < hariIni) st = 'Kadaluarsa';
        else if (r.Tgl_Mulai && String(r.Tgl_Mulai).slice(0, 10) > hariIni) st = 'Terjadwal';
        return Object.assign({}, r, { Status_Hitung: st });
      })
      .sort(function (a, b) {
        return (Number(a.Urutan) || 999) - (Number(b.Urutan) || 999);
      });
    return { items: items, hariIni: hariIni };
  }
});

daftarAksi_('playlist.save', {
  publik: false,
  tulis: true,
  fn: function (_ctx, p) {
    var judul = String(p.Judul || '').trim();
    var tipe = String(p.Tipe_Media || 'Gambar').trim();
    var durasi = Math.max(3, Math.min(600, parseInt(p.Durasi_Detik || '15', 10) || 15));
    var tglMulai = String(p.Tgl_Mulai || '').slice(0, 10);
    var tglSelesai = String(p.Tgl_Selesai || '').slice(0, 10);

    if (!judul) throw galat_('VALIDATION', 'Judul konten wajib diisi.', { Judul: 'Judul wajib diisi' });
    if (['Gambar', 'Video_YouTube', 'Video_Drive', 'Pengumuman_Teks'].indexOf(tipe) < 0) {
      throw galat_('VALIDATION', 'Tipe media tidak valid.');
    }
    if (tglMulai && tglSelesai && tglSelesai < tglMulai) {
      throw galat_('VALIDATION', 'Tanggal selesai tidak boleh lebih awal dari tanggal mulai.', {
        Tgl_Selesai: 'Harus >= Tanggal Mulai'
      });
    }

    var urlMedia = String(p.URL_Media || '').trim();
    if (p.fileBase64) {
      urlMedia = simpanBerkasDrive_(p.fileBase64, p.fileName || judul + '.jpg', 'konten');
    }
    if (!urlMedia) {
      throw galat_('VALIDATION', tipe === 'Pengumuman_Teks' ? 'Isi teks pengumuman wajib diisi.' : 'Media atau URL konten wajib diisi.', {
        URL_Media: 'Wajib diisi'
      });
    }

    return kunci_(function () {
      var semua = DB.all('Playlist_Konten');
      var id = String(p.ID_Konten || '').trim();
      var urutan = parseInt(p.Urutan, 10) || (semua.length + 1);
      var baris = {
        ID_Konten: id || DB.nextId('Playlist_Konten', 'KNT'),
        Judul: judul,
        Tipe_Media: tipe,
        URL_Media: urlMedia,
        Caption: String(p.Caption || '').trim(),
        Durasi_Detik: String(durasi),
        Urutan: String(urutan),
        Tgl_Mulai: tglMulai,
        Tgl_Selesai: tglSelesai,
        Status_Aktif: String(p.Status_Aktif === false || p.Status_Aktif === 'FALSE' ? 'FALSE' : 'TRUE'),
        Diubah_Pada: formatWaktuSekarang_()
      };
      if (id && DB.get('Playlist_Konten', id)) {
        DB.update('Playlist_Konten', id, baris);
      } else {
        DB.insert('Playlist_Konten', [baris]);
      }
      return { item: baris, pesan: 'Konten berhasil disimpan.' };
    });
  }
});

daftarAksi_('playlist.toggle', {
  publik: false,
  tulis: true,
  fn: function (_ctx, p) {
    var id = String(p.ID_Konten || '');
    return kunci_(function () {
      var ada = DB.get('Playlist_Konten', id);
      if (!ada) throw galat_('NOT_FOUND', 'Konten tidak ditemukan.');
      var baru = p.Status_Aktif !== undefined
        ? (p.Status_Aktif === true || p.Status_Aktif === 'TRUE' ? 'TRUE' : 'FALSE')
        : (String(ada.Status_Aktif).toUpperCase() === 'TRUE' ? 'FALSE' : 'TRUE');
      DB.update('Playlist_Konten', id, { Status_Aktif: baru, Diubah_Pada: formatWaktuSekarang_() });
      return { ID_Konten: id, Status_Aktif: baru };
    });
  }
});

daftarAksi_('playlist.delete', {
  publik: false,
  tulis: true,
  fn: function (_ctx, p) {
    var id = String(p.ID_Konten || '');
    return kunci_(function () {
      DB.remove('Playlist_Konten', id);
      return { ID_Konten: id, pesan: 'Konten berhasil dihapus.' };
    });
  }
});

/* ============================================================================
   4. CRUD JADWAL KEGIATAN
   ============================================================================ */
daftarAksi_('jadwal.list', {
  publik: false,
  tulis: false,
  fn: function () {
    var items = DB.all('Jadwal_Kegiatan').sort(function (a, b) {
      var cmp = String(b.Tanggal || '').localeCompare(String(a.Tanggal || ''));
      return cmp !== 0 ? cmp : String(a.Waktu_Mulai || '').localeCompare(String(b.Waktu_Mulai || ''));
    });
    return { items: items, hariIni: tanggalHariIni_() };
  }
});

daftarAksi_('jadwal.save', {
  publik: false,
  tulis: true,
  fn: function (_ctx, p) {
    var nama = String(p.Nama_Kegiatan || '').trim();
    var tgl = String(p.Tanggal || '').slice(0, 10);
    var mulai = String(p.Waktu_Mulai || '').trim();
    var selesai = String(p.Waktu_Selesai || '').trim();

    if (!nama) throw galat_('VALIDATION', 'Nama kegiatan wajib diisi.', { Nama_Kegiatan: 'Wajib diisi' });
    if (!tgl) throw galat_('VALIDATION', 'Tanggal kegiatan wajib dipilih.', { Tanggal: 'Wajib diisi' });
    if (!/^\d{2}:\d{2}$/.test(mulai)) {
      throw galat_('VALIDATION', 'Format jam mulai harus HH:mm (contoh 09:30).', { Waktu_Mulai: 'Format HH:mm' });
    }
    if (selesai && !/^\d{2}:\d{2}$/.test(selesai)) {
      throw galat_('VALIDATION', 'Format jam selesai harus HH:mm.', { Waktu_Selesai: 'Format HH:mm' });
    }

    return kunci_(function () {
      var id = String(p.ID_Jadwal || '').trim();
      var baris = {
        ID_Jadwal: id || DB.nextId('Jadwal_Kegiatan', 'JDW'),
        Tanggal: tgl,
        Waktu_Mulai: mulai,
        Waktu_Selesai: selesai || mulai,
        Nama_Kegiatan: nama,
        Lokasi_Ruang: String(p.Lokasi_Ruang || '').trim() || 'Ruang Utama',
        Keterangan: String(p.Keterangan || '').trim(),
        Status_Tampil: String(p.Status_Tampil === false || p.Status_Tampil === 'FALSE' ? 'FALSE' : 'TRUE')
      };
      if (id && DB.get('Jadwal_Kegiatan', id)) {
        DB.update('Jadwal_Kegiatan', id, baris);
      } else {
        DB.insert('Jadwal_Kegiatan', [baris]);
      }
      return { item: baris, pesan: 'Jadwal kegiatan berhasil disimpan.' };
    });
  }
});

daftarAksi_('jadwal.toggle', {
  publik: false,
  tulis: true,
  fn: function (_ctx, p) {
    var id = String(p.ID_Jadwal || '');
    return kunci_(function () {
      var ada = DB.get('Jadwal_Kegiatan', id);
      if (!ada) throw galat_('NOT_FOUND', 'Jadwal tidak ditemukan.');
      var baru = p.Status_Tampil !== undefined
        ? (p.Status_Tampil === true || p.Status_Tampil === 'TRUE' ? 'TRUE' : 'FALSE')
        : (String(ada.Status_Tampil).toUpperCase() === 'TRUE' ? 'FALSE' : 'TRUE');
      DB.update('Jadwal_Kegiatan', id, { Status_Tampil: baru });
      return { ID_Jadwal: id, Status_Tampil: baru };
    });
  }
});

daftarAksi_('jadwal.delete', {
  publik: false,
  tulis: true,
  fn: function (_ctx, p) {
    var id = String(p.ID_Jadwal || '');
    return kunci_(function () {
      DB.remove('Jadwal_Kegiatan', id);
      return { ID_Jadwal: id, pesan: 'Jadwal kegiatan berhasil dihapus.' };
    });
  }
});

/* ============================================================================
   5. CRUD RUNNING TEXT
   ============================================================================ */
daftarAksi_('teks.list', {
  publik: false,
  tulis: false,
  fn: function () {
    var items = DB.all('Running_Text').sort(function (a, b) {
      return (Number(a.Urutan) || 999) - (Number(b.Urutan) || 999);
    });
    return { items: items };
  }
});

daftarAksi_('teks.save', {
  publik: false,
  tulis: true,
  fn: function (_ctx, p) {
    var isi = String(p.Isi_Pesan || '').trim();
    if (!isi) throw galat_('VALIDATION', 'Isi pesan running text wajib diisi.', { Isi_Pesan: 'Wajib diisi' });

    return kunci_(function () {
      var semua = DB.all('Running_Text');
      var id = String(p.ID_Teks || '').trim();
      var urutan = parseInt(p.Urutan, 10) || (semua.length + 1);
      var baris = {
        ID_Teks: id || DB.nextId('Running_Text', 'TXT'),
        Isi_Pesan: isi,
        Urutan: String(urutan),
        Status_Aktif: String(p.Status_Aktif === false || p.Status_Aktif === 'FALSE' ? 'FALSE' : 'TRUE')
      };
      if (id && DB.get('Running_Text', id)) {
        DB.update('Running_Text', id, baris);
      } else {
        DB.insert('Running_Text', [baris]);
      }
      return { item: baris, pesan: 'Pesan running text berhasil disimpan.' };
    });
  }
});

daftarAksi_('teks.toggle', {
  publik: false,
  tulis: true,
  fn: function (_ctx, p) {
    var id = String(p.ID_Teks || '');
    return kunci_(function () {
      var ada = DB.get('Running_Text', id);
      if (!ada) throw galat_('NOT_FOUND', 'Pesan running text tidak ditemukan.');
      var baru = p.Status_Aktif !== undefined
        ? (p.Status_Aktif === true || p.Status_Aktif === 'TRUE' ? 'TRUE' : 'FALSE')
        : (String(ada.Status_Aktif).toUpperCase() === 'TRUE' ? 'FALSE' : 'TRUE');
      DB.update('Running_Text', id, { Status_Aktif: baru });
      return { ID_Teks: id, Status_Aktif: baru };
    });
  }
});

daftarAksi_('teks.delete', {
  publik: false,
  tulis: true,
  fn: function (_ctx, p) {
    var id = String(p.ID_Teks || '');
    return kunci_(function () {
      DB.remove('Running_Text', id);
      return { ID_Teks: id, pesan: 'Pesan running text berhasil dihapus.' };
    });
  }
});

/* ============================================================================
   6. PENGATURAN DISPLAY & PENGINGAT SHOLAT
   ============================================================================ */
daftarAksi_('pengaturan.get', {
  publik: false,
  tulis: false,
  fn: function () {
    var cfg = petaPengaturanPublik_();
    return {
      pengaturan: cfg,
      daftarKota: KOTA_SHOLAT,
      sholatHariIni: jadwalSholatHariIni_(cfg),
      sandiDiubahPada: prop_('SANDI_DIUBAH_PADA', 'Saat setup awal')
    };
  }
});

daftarAksi_('pengaturan.save', {
  publik: false,
  tulis: true,
  fn: function (_ctx, p) {
    var urlLogoBaru = null;
    var urlWallBaru = null;

    /* Unggah berkas ke Drive dilakukan DI LUAR lock */
    if (p.logoBase64) {
      urlLogoBaru = simpanBerkasDrive_(p.logoBase64, p.logoFileName || 'logo_instansi.png', 'konten');
    }
    if (p.wallpaperBase64) {
      urlWallBaru = simpanBerkasDrive_(p.wallpaperBase64, p.wallpaperFileName || 'wallpaper_sholat.jpg', 'wallpaper');
    }

    var input = p.pengaturan || p;
    return kunci_(function () {
      SETTING_PUBLIK.forEach(function (k) {
        if (input[k] !== undefined) {
          DB.upsert('Pengaturan_Display', k, { Kunci: k, Nilai: String(input[k]) });
        }
      });
      if (input.Kota_Jadwal_Sholat) {
        var kt = cariKotaSholat_(input.Kota_Jadwal_Sholat);
        DB.upsert('Pengaturan_Display', 'Nama_Kota_Sholat', { Kunci: 'Nama_Kota_Sholat', Nilai: kt.nama });
      }
      if (urlLogoBaru) {
        DB.upsert('Pengaturan_Display', 'URL_Logo', { Kunci: 'URL_Logo', Nilai: urlLogoBaru });
      }
      if (urlWallBaru) {
        DB.upsert('Pengaturan_Display', 'URL_Wallpaper_Kustom', { Kunci: 'URL_Wallpaper_Kustom', Nilai: urlWallBaru });
        DB.upsert('Pengaturan_Display', 'Tema_Wallpaper_Sholat', { Kunci: 'Tema_Wallpaper_Sholat', Nilai: 'kustom' });
      }
      var terbaru = petaPengaturanPublik_();
      return {
        pengaturan: terbaru,
        sholatHariIni: jadwalSholatHariIni_(terbaru),
        pesan: 'Pengaturan SmartDisplay berhasil disimpan.'
      };
    });
  }
});

daftarAksi_('pengaturan.toggleSholat', {
  publik: false,
  tulis: true,
  fn: function (_ctx, p) {
    return kunci_(function () {
      var sekarang = petaPengaturanPublik_().Sholat_Aktif === 'TRUE';
      var aktifBaru = p && p.aktif !== undefined ? !!p.aktif : !sekarang;
      var val = aktifBaru ? 'TRUE' : 'FALSE';
      DB.upsert('Pengaturan_Display', 'Sholat_Aktif', { Kunci: 'Sholat_Aktif', Nilai: val });
      return { Sholat_Aktif: val, aktif: aktifBaru };
    });
  }
});

daftarAksi_('pengaturan.syncSholat', {
  publik: false,
  tulis: true,
  fn: function (_ctx, p) {
    var cfg = petaPengaturanPublik_();
    var kota = cariKotaSholat_((p && p.kotaId) || cfg.Kota_Jadwal_Sholat);
    var tglHariIni = tanggalHariIni_();
    var tahun = parseInt(tglHariIni.slice(0, 4), 10);
    var bulan = parseInt(tglHariIni.slice(5, 7), 10);

    /* Ambil dari API Kemenag DI LUAR lock; bila offline pakai kalkulasi astronomis penuh 1 bulan */
    var jadwalBulan = ambilJadwalKemenagBulan_(kota.id, tahun, bulan);
    var sumber = 'Kemenag RI (MyQuran API)';
    if (!jadwalBulan || !jadwalBulan.length) {
      sumber = 'Kalkulasi Astronomis Kemenag RI';
      jadwalBulan = [];
      var jmlHari = new Date(tahun, bulan, 0).getDate();
      var blnStr = bulan < 10 ? '0' + bulan : String(bulan);
      for (var d = 1; d <= jmlHari; d++) {
        var hrStr = d < 10 ? '0' + d : String(d);
        jadwalBulan.push(hitungSholatAstronomis_(kota, tahun + '-' + blnStr + '-' + hrStr));
      }
    }

    var capWaktu = formatWaktuSekarang_();
    return kunci_(function () {
      DB.upsert('Pengaturan_Display', 'Kota_Jadwal_Sholat', { Kunci: 'Kota_Jadwal_Sholat', Nilai: kota.id });
      DB.upsert('Pengaturan_Display', 'Nama_Kota_Sholat', { Kunci: 'Nama_Kota_Sholat', Nilai: kota.nama });
      DB.upsert('Pengaturan_Display', 'Zona_Waktu', { Kunci: 'Zona_Waktu', Nilai: kota.zona });
      DB.upsert('Pengaturan_Display', 'Sync_Sholat_Terakhir', { Kunci: 'Sync_Sholat_Terakhir', Nilai: capWaktu });

      jadwalBulan.forEach(function (j) {
        DB.upsert('Cache_Jadwal_Sholat', j.Tanggal, {
          Tanggal: j.Tanggal,
          Subuh: j.Subuh,
          Dzuhur: j.Dzuhur,
          Ashar: j.Ashar,
          Maghrib: j.Maghrib,
          Isya: j.Isya,
          Kota: kota.nama,
          Diperbarui_Pada: capWaktu
        });
      });

      var cfgBaru = petaPengaturanPublik_();
      return {
        sumber: sumber,
        jumlahHari: jadwalBulan.length,
        syncTerakhir: capWaktu,
        sholatHariIni: jadwalSholatHariIni_(cfgBaru),
        pengaturan: cfgBaru
      };
    });
  }
});
