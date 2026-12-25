/* js/demo.js — Simulator Pratinjau Peramban saat GAS_URL belum dihubungkan (0 Literal Secret) */
(function () {
  'use strict';

  var STORAGE_KEY = 'smartdisplay_demo_db_v1';

  var KOTA_LIST = [
    { id: '2103', nama: 'Kab. Banjar', zona: 'WITA' },
    { id: '2113', nama: 'Kota Banjarmasin', zona: 'WITA' },
    { id: '2114', nama: 'Kota Banjarbaru', zona: 'WITA' },
    { id: '2309', nama: 'Kota Balikpapan', zona: 'WITA' },
    { id: '2310', nama: 'Kota Samarinda', zona: 'WITA' },
    { id: '1301', nama: 'DKI Jakarta', zona: 'WIB' },
    { id: '1219', nama: 'Kota Bandung', zona: 'WIB' },
    { id: '1433', nama: 'Kota Semarang', zona: 'WIB' },
    { id: '1505', nama: 'Kota Yogyakarta', zona: 'WIB' },
    { id: '1638', nama: 'Kota Surabaya', zona: 'WIB' },
    { id: '2622', nama: 'Kota Makassar', zona: 'WITA' },
    { id: '3329', nama: 'Kota Jayapura', zona: 'WIT' }
  ];

  function tglHariIni() {
    var d = new Date();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
  }

  function waktuSekarang() {
    var d = new Date();
    return tglHariIni() + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }

  function posterDemoSvg(judul, sub, aksen) {
    var svg =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720">' +
      '<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0E1E38"/><stop offset="100%" stop-color="#1A365D"/></linearGradient></defs>' +
      '<rect width="1280" height="720" fill="url(#bg)"/>' +
      '<circle cx="1080" cy="140" r="240" fill="' + aksen + '" opacity="0.12"/>' +
      '<circle cx="180" cy="620" r="220" fill="#38BDF8" opacity="0.1"/>' +
      '<rect x="72" y="72" width="1136" height="576" rx="24" fill="#0B1528" fill-opacity="0.55" stroke="' + aksen + '" stroke-opacity="0.38" stroke-width="2"/>' +
      '<rect x="120" y="136" width="210" height="38" rx="19" fill="' + aksen + '"/>' +
      '<text x="225" y="161" text-anchor="middle" font-family="sans-serif" font-size="16" font-weight="700" fill="#0B1528">INFORMASI LAYANAN</text>' +
      '<text x="120" y="275" font-family="sans-serif" font-size="48" font-weight="800" fill="#F8FAFC">' + judul + '</text>' +
      '<text x="120" y="345" font-family="sans-serif" font-size="25" fill="#CBD5E1">' + sub + '</text>' +
      '<rect x="120" y="425" width="96" height="6" rx="3" fill="' + aksen + '"/>' +
      '<text x="120" y="490" font-family="sans-serif" font-size="21" fill="#94A3B8">Pelayanan Prima • Cepat • Tepat • Transparan • Ramah</text>' +
      '</svg>';
    return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
  }

  function dataBawaan() {
    var hi = tglHariIni();
    var cap = waktuSekarang();
    return {
      pengaturan: {
        Nama_Instansi: 'KECAMATAN MATARAMAN',
        Subjudul_Instansi: 'KABUPATEN BANJAR',
        Label_Display: 'LAYAR INFORMASI DIGITAL',
        Zona_Waktu: 'WITA',
        URL_Logo: '',
        Interval_Sync_Menit: '3',
        Kecepatan_Running_Text: 'Normal',
        Ukuran_Running_Text: 'Besar',
        Tema_Display_TV: 'klasik',
        Suara_Youtube: 'MUTE',
        Sholat_Aktif: 'TRUE',
        Suara_Adzan_Aktif: 'TRUE',
        Kota_Jadwal_Sholat: '2103',
        Nama_Kota_Sholat: 'Kab. Banjar',
        Durasi_Countdown_Detik: '60',
        Durasi_Masuk_Waktu_Detik: '120',
        Koreksi_Menit_Sholat: '0',
        Tema_Wallpaper_Sholat: 'masjid_malam',
        URL_Wallpaper_Kustom: '',
        Info_Pegawai_Aktif: 'TRUE',
        Pegawai_Slide_Aktif: 'TRUE',
        Durasi_Rotasi_Pegawai: '7',
        Mode_Hitung_Pegawai: 'Manual',
        Pegawai_Hadir: '24',
        Pegawai_DL: '3',
        Pegawai_Izin: '1',
        Pegawai_Sakit: '1',
        Pegawai_TK: '0',
        Sync_Sholat_Terakhir: cap
      },
      pegawai: [
        {
          ID_Pegawai: 'PGW-001',
          Nama_Pegawai: 'H. Ahmad Fauzi, S.Sos, M.AP',
          NIP: '19800412 200501 1 009',
          Jabatan: 'Camat Mataraman',
          URL_Foto: '',
          Status_Hadir: 'Hadir',
          Urutan: '1',
          Status_Tampil: 'TRUE',
          Diubah_Pada: cap
        },
        {
          ID_Pegawai: 'PGW-002',
          Nama_Pegawai: 'Hj. Siti Rahmawati, S.IP',
          NIP: '19840821 200801 2 014',
          Jabatan: 'Sekretaris Kecamatan',
          URL_Foto: '',
          Status_Hadir: 'Hadir',
          Urutan: '2',
          Status_Tampil: 'TRUE',
          Diubah_Pada: cap
        },
        {
          ID_Pegawai: 'PGW-003',
          Nama_Pegawai: 'Muhammad Rizky Pratama, S.STP',
          NIP: '19921105 201507 1 003',
          Jabatan: 'Kasi Pelayanan Administrasi Terpadu',
          URL_Foto: '',
          Status_Hadir: 'DL',
          Urutan: '3',
          Status_Tampil: 'TRUE',
          Diubah_Pada: cap
        }
      ],
      playlist: [
        {
          ID_Konten: 'KNT-001',
          Judul: 'Pelayanan Administrasi Terpadu (PATEN)',
          Tipe_Media: 'Gambar',
          URL_Media: posterDemoSvg('Pelayanan Administrasi Terpadu', 'Senin – Jumat • Pukul 08:00 – 15:30 WITA', '#F59E0B'),
          Caption: 'Pelayanan Administrasi Terpadu Kecamatan (PATEN) Mataraman — Senin - Jumat, 08:00 - 15:30 WITA',
          Durasi_Detik: '10',
          Urutan: '1',
          Tgl_Mulai: '2025-01-01',
          Tgl_Selesai: '2028-12-31',
          Status_Aktif: 'TRUE',
          Diubah_Pada: cap
        },
        {
          ID_Konten: 'KNT-002',
          Judul: 'Maklumat Pelayanan Publik Digital',
          Tipe_Media: 'Pengumuman_Teks',
          URL_Media: 'Kami siap melayani masyarakat dengan standar Pelayanan Prima yang Cepat, Tepat, Transparan, Akuntabel, dan Bebas Pungutan Liar.',
          Caption: 'Komitmen Zona Integritas & Pelayanan Publik Prima',
          Durasi_Detik: '10',
          Urutan: '2',
          Tgl_Mulai: '2025-01-01',
          Tgl_Selesai: '2028-12-31',
          Status_Aktif: 'TRUE',
          Diubah_Pada: cap
        },
        {
          ID_Konten: 'KNT-003',
          Judul: 'Inovasi Layanan Konsultasi Berkas Online',
          Tipe_Media: 'Gambar',
          URL_Media: posterDemoSvg('Layanan Informasi & Pengaduan', 'Konsultasi Persyaratan Berkas Lebih Mudah & Terpadu', '#38BDF8'),
          Caption: 'Pusat Layanan Informasi Publik & Pengaduan Masyarakat Terintegrasi',
          Durasi_Detik: '10',
          Urutan: '3',
          Tgl_Mulai: '2025-01-01',
          Tgl_Selesai: '2028-12-31',
          Status_Aktif: 'TRUE',
          Diubah_Pada: cap
        }
      ],
      jadwal: [
        {
          ID_Jadwal: 'JDW-001',
          Tanggal: hi,
          Waktu_Mulai: '08:30',
          Waktu_Selesai: '10:00',
          Nama_Kegiatan: 'Rapat Koordinasi Pimpinan & Evaluasi Layanan',
          Lokasi_Ruang: 'Ruang Rapat Utama Lt. 2',
          Keterangan: 'Internal',
          Status_Tampil: 'TRUE'
        },
        {
          ID_Jadwal: 'JDW-002',
          Tanggal: hi,
          Waktu_Mulai: '09:30',
          Waktu_Selesai: '11:30',
          Nama_Kegiatan: 'Rapat Koordinasi Pembina PKK Desa',
          Lokasi_Ruang: 'Aula Serbaguna',
          Keterangan: 'PKK Kecamatan',
          Status_Tampil: 'TRUE'
        },
        {
          ID_Jadwal: 'JDW-003',
          Tanggal: hi,
          Waktu_Mulai: '13:30',
          Waktu_Selesai: '15:00',
          Nama_Kegiatan: 'Sosialisasi Bantuan Pangan Cadangan',
          Lokasi_Ruang: 'Aula Pelayanan Terpadu',
          Keterangan: 'Perwakilan Desa',
          Status_Tampil: 'TRUE'
        }
      ],
      runningText: [
        {
          ID_Teks: 'TXT-001',
          Isi_Pesan: 'Selamat Datang di Kantor Kecamatan Mataraman — Utamakan Protokol Pelayanan Prima, Cepat, Tepat, dan Ramah.',
          Urutan: '1',
          Status_Aktif: 'TRUE'
        },
        {
          ID_Teks: 'TXT-002',
          Isi_Pesan: 'Jam Operasional Pelayanan Publik: Senin – Kamis 08:00 – 15:30 WITA • Jumat 08:00 – 11:30 WITA.',
          Urutan: '2',
          Status_Aktif: 'TRUE'
        },
        {
          ID_Teks: 'TXT-003',
          Isi_Pesan: 'Harap menjaga ketertiban dan kebersihan di area ruang tunggu pelayanan masyarakat.',
          Urutan: '3',
          Status_Aktif: 'TRUE'
        }
      ]
    };
  }

  function muatDb() {
    try {
      var raw = sessionStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    var awal = dataBawaan();
    simpanDb(awal);
    return awal;
  }

  function simpanDb(db) {
    try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify(db)); } catch (e) {}
  }

  function tambahMenit(jam, koreksi) {
    var p = String(jam).split(':').map(Number);
    var tot = ((p[0] * 60 + p[1] + Number(koreksi || 0)) % 1440 + 1440) % 1440;
    return String(Math.floor(tot / 60)).padStart(2, '0') + ':' + String(tot % 60).padStart(2, '0');
  }

  function sholatObj(cfg) {
    var kor = parseInt(cfg.Koreksi_Menit_Sholat || '0', 10) || 0;
    return {
      tanggal: tglHariIni(),
      kotaId: cfg.Kota_Jadwal_Sholat || '2103',
      kotaNama: cfg.Nama_Kota_Sholat || 'Kab. Banjar',
      zona: cfg.Zona_Waktu || 'WITA',
      aktif: cfg.Sholat_Aktif === 'TRUE',
      suaraAdzan: cfg.Suara_Adzan_Aktif !== undefined && cfg.Suara_Adzan_Aktif !== ''
        ? String(cfg.Suara_Adzan_Aktif).toUpperCase() !== 'FALSE'
        : String(cfg.Durasi_Masuk_Waktu_Detik || '').toUpperCase().indexOf('MUTE') < 0,
      countdownDetik: Math.max(10, parseInt(cfg.Durasi_Countdown_Detik || '60', 10) || 60),
      adzanDetik: Math.max(15, parseInt(cfg.Durasi_Masuk_Waktu_Detik || '120', 10) || 120),
      temaWallpaper: cfg.Tema_Wallpaper_Sholat || 'masjid_malam',
      urlWallpaperKustom: cfg.URL_Wallpaper_Kustom || '',
      waktu: {
        Subuh: tambahMenit('04:42', kor),
        Dzuhur: tambahMenit('12:05', kor),
        Ashar: tambahMenit('15:18', kor),
        Maghrib: tambahMenit('18:12', kor),
        Isya: tambahMenit('19:24', kor)
      }
    };
  }

  function playlistAktif(db) {
    var hi = tglHariIni();
    return db.playlist.filter(function (r) {
      if (r.Status_Aktif !== 'TRUE') return false;
      if (r.Tgl_Mulai && r.Tgl_Mulai > hi) return false;
      if (r.Tgl_Selesai && r.Tgl_Selesai < hi) return false;
      return true;
    }).sort(function (a, b) { return (Number(a.Urutan) || 99) - (Number(b.Urutan) || 99); });
  }

  function jadwalAktif(db) {
    return db.jadwal
      .filter(function (r) { return r.Status_Tampil === 'TRUE'; })
      .sort(function (a, b) { return String(a.Waktu_Mulai).localeCompare(String(b.Waktu_Mulai)); });
  }

  function nextId(arr, key, pref) {
    var m = 0;
    arr.forEach(function (x) {
      var mt = String(x[key] || '').match(/-(\d+)$/);
      if (mt) m = Math.max(m, parseInt(mt[1], 10));
    });
    return pref + '-' + String(m + 1).padStart(3, '0');
  }

  function eksekusiSatu(action, payload) {
    var db = muatDb();
    var p = payload || {};
    var hi = tglHariIni();

    if (action === 'display.bundle') {
      var listPgw = (db.pegawai || []).filter(function (x) { return x.Status_Tampil !== 'FALSE'; });
      return {
        ok: true,
        data: {
          pengaturan: db.pengaturan,
          playlist: playlistAktif(db),
          jadwal: jadwalAktif(db),
          runningText: db.runningText.filter(function (t) { return t.Status_Aktif === 'TRUE'; }),
          pegawai: listPgw,
          sholat: sholatObj(db.pengaturan),
          hariIni: hi
        }
      };
    }

    if (action === 'auth.login') {
      var u = String(p.username || 'admin').trim() || 'admin';
      return {
        ok: true,
        data: {
          token: 'demo_preview_session_' + Date.now(),
          me: { id: u, username: u, nama: 'Admin Pratinjau', role: 'admin' }
        }
      };
    }

    if (action === 'auth.boot') {
      return {
        ok: true,
        data: {
          me: { id: 'admin', username: 'admin', nama: 'Admin Pratinjau', role: 'admin' },
          versi: '1.0.0-demo',
          branding: {
            namaInstansi: db.pengaturan.Nama_Instansi,
            subjudul: db.pengaturan.Subjudul_Instansi,
            labelDisplay: db.pengaturan.Label_Display,
            zonaWaktu: db.pengaturan.Zona_Waktu,
            urlLogo: db.pengaturan.URL_Logo
          },
          badge: {
            kontenAktif: playlistAktif(db).length,
            jadwalHariIni: jadwalAktif(db).length,
            sholatAktif: db.pengaturan.Sholat_Aktif === 'TRUE'
          },
          sholat: sholatObj(db.pengaturan),
          menu: [
            { id: 'dashboard', judul: 'Dashboard', ikon: 'grid' },
            { id: 'playlist', judul: 'Playlist Konten', ikon: 'play' },
            { id: 'jadwal', judul: 'Jadwal & Teks', ikon: 'calendar' },
            { id: 'pengaturan', judul: 'Pengaturan Sholat', ikon: 'mosque' }
          ]
        }
      };
    }

    if (action === 'auth.logout') return { ok: true, data: { keluar: true } };
    if (action === 'auth.buatSandiTambahan') {
      db.adaSandiTambahan = true;
      simpanDb(db);
      return { ok: true, data: { adaSandiTambahan: true, pesan: 'Sandi tambahan diaktifkan (sandi utama tetap berlaku).' } };
    }
    if (action === 'auth.hapusSandiTambahan') {
      db.adaSandiTambahan = false;
      simpanDb(db);
      return { ok: true, data: { adaSandiTambahan: false, pesan: 'Sandi tambahan dihapus.' } };
    }
    if (action === 'auth.ubahSandi') {
      return {
        ok: true,
        data: {
          pesan: 'Mode Demo: simulasi ubah sandi berhasil (hubungkan GAS untuk penyimpanan permanen).',
          token: 'demo_preview_session_' + Date.now(),
          me: { id: p.usernameBaru || 'admin', username: p.usernameBaru || 'admin', nama: 'Admin Pratinjau', role: 'admin' }
        }
      };
    }

    if (action === 'dash.data') {
      var ht = { Gambar: 0, Video_YouTube: 0, Video_Drive: 0, Pengumuman_Teks: 0 };
      db.playlist.forEach(function (r) {
        if (r.Status_Aktif === 'TRUE') ht[r.Tipe_Media] = (ht[r.Tipe_Media] || 0) + 1;
      });
      return {
        ok: true,
        data: {
          kpi: {
            kontenAktif: playlistAktif(db).length,
            totalKonten: db.playlist.length,
            kontenKadaluarsa: 0,
            jadwalHariIni: jadwalAktif(db).length,
            totalJadwal: db.jadwal.length,
            teksAktif: db.runningText.filter(function (t) { return t.Status_Aktif === 'TRUE'; }).length,
            totalTeks: db.runningText.length,
            sholatAktif: db.pengaturan.Sholat_Aktif === 'TRUE'
          },
          distribusiTipe: [
            { tipe: 'Gambar', label: 'Poster / Gambar', jumlah: ht.Gambar || 0 },
            { tipe: 'Video_YouTube', label: 'Video YouTube', jumlah: ht.Video_YouTube || 0 },
            { tipe: 'Video_Drive', label: 'Video Drive', jumlah: ht.Video_Drive || 0 },
            { tipe: 'Pengumuman_Teks', label: 'Pengumuman Teks', jumlah: ht.Pengumuman_Teks || 0 }
          ],
          kegiatanMingguan: [
            { label: 'Minggu 1', jumlah: 2 },
            { label: 'Minggu 2', jumlah: 4 },
            { label: 'Minggu 3', jumlah: 2 },
            { label: 'Minggu 4', jumlah: db.jadwal.length }
          ],
          bulanLabel: hi.slice(0, 7),
          agendaHariIni: jadwalAktif(db),
          sholat: sholatObj(db.pengaturan),
          pengaturan: db.pengaturan
        }
      };
    }

    if (action === 'playlist.list') {
      var listP = db.playlist.map(function (r) {
        var st = r.Status_Aktif !== 'TRUE' ? 'Nonaktif' : (r.Tgl_Selesai && r.Tgl_Selesai < hi ? 'Kadaluarsa' : (r.Tgl_Mulai && r.Tgl_Mulai > hi ? 'Terjadwal' : 'Aktif'));
        return Object.assign({}, r, { Status_Hitung: st });
      }).sort(function (a, b) { return (Number(a.Urutan) || 99) - (Number(b.Urutan) || 99); });
      return { ok: true, data: { items: listP, hariIni: hi } };
    }

    if (action === 'playlist.save') {
      var idP = p.ID_Konten || nextId(db.playlist, 'ID_Konten', 'KNT');
      var baruP = {
        ID_Konten: idP,
        Judul: p.Judul || 'Konten Baru',
        Tipe_Media: p.Tipe_Media || 'Gambar',
        URL_Media: p.fileBase64 || p.URL_Media || '',
        Caption: p.Caption || '',
        Durasi_Detik: String(p.Durasi_Detik || '12'),
        Urutan: String(p.Urutan || (db.playlist.length + 1)),
        Tgl_Mulai: p.Tgl_Mulai || hi,
        Tgl_Selesai: p.Tgl_Selesai || '2028-12-31',
        Status_Aktif: p.Status_Aktif === false || p.Status_Aktif === 'FALSE' ? 'FALSE' : 'TRUE',
        Diubah_Pada: waktuSekarang()
      };
      var idxP = db.playlist.findIndex(function (x) { return x.ID_Konten === idP; });
      if (idxP >= 0) db.playlist[idxP] = baruP; else db.playlist.push(baruP);
      simpanDb(db);
      return { ok: true, data: { item: baruP, pesan: 'Konten berhasil disimpan.' } };
    }

    if (action === 'playlist.toggle') {
      var itP = db.playlist.find(function (x) { return x.ID_Konten === p.ID_Konten; });
      if (itP) itP.Status_Aktif = itP.Status_Aktif === 'TRUE' ? 'FALSE' : 'TRUE';
      simpanDb(db);
      return { ok: true, data: { ID_Konten: p.ID_Konten, Status_Aktif: itP ? itP.Status_Aktif : 'FALSE' } };
    }

    if (action === 'playlist.delete') {
      db.playlist = db.playlist.filter(function (x) { return x.ID_Konten !== p.ID_Konten; });
      simpanDb(db);
      return { ok: true, data: { ID_Konten: p.ID_Konten, pesan: 'Konten dihapus.' } };
    }

    if (action === 'jadwal.list') {
      return { ok: true, data: { items: db.jadwal.slice(), hariIni: hi } };
    }

    if (action === 'jadwal.save') {
      var idJ = p.ID_Jadwal || nextId(db.jadwal, 'ID_Jadwal', 'JDW');
      var baruJ = {
        ID_Jadwal: idJ,
        Tanggal: p.Tanggal || hi,
        Waktu_Mulai: p.Waktu_Mulai || '09:00',
        Waktu_Selesai: p.Waktu_Selesai || '10:30',
        Nama_Kegiatan: p.Nama_Kegiatan || '',
        Lokasi_Ruang: p.Lokasi_Ruang || 'Ruang Utama',
        Keterangan: p.Keterangan || '',
        Status_Tampil: p.Status_Tampil === false || p.Status_Tampil === 'FALSE' ? 'FALSE' : 'TRUE'
      };
      var idxJ = db.jadwal.findIndex(function (x) { return x.ID_Jadwal === idJ; });
      if (idxJ >= 0) db.jadwal[idxJ] = baruJ; else db.jadwal.push(baruJ);
      simpanDb(db);
      return { ok: true, data: { item: baruJ, pesan: 'Jadwal kegiatan disimpan.' } };
    }

    if (action === 'jadwal.toggle') {
      var itJ = db.jadwal.find(function (x) { return x.ID_Jadwal === p.ID_Jadwal; });
      if (itJ) itJ.Status_Tampil = itJ.Status_Tampil === 'TRUE' ? 'FALSE' : 'TRUE';
      simpanDb(db);
      return { ok: true, data: { ID_Jadwal: p.ID_Jadwal, Status_Tampil: itJ ? itJ.Status_Tampil : 'FALSE' } };
    }

    if (action === 'jadwal.delete') {
      db.jadwal = db.jadwal.filter(function (x) { return x.ID_Jadwal !== p.ID_Jadwal; });
      simpanDb(db);
      return { ok: true, data: { ID_Jadwal: p.ID_Jadwal, pesan: 'Jadwal dihapus.' } };
    }

    if (action === 'teks.list') {
      return { ok: true, data: { items: db.runningText.slice() } };
    }

    if (action === 'teks.save') {
      var idT = p.ID_Teks || nextId(db.runningText, 'ID_Teks', 'TXT');
      var baruT = {
        ID_Teks: idT,
        Isi_Pesan: p.Isi_Pesan || '',
        Urutan: String(p.Urutan || (db.runningText.length + 1)),
        Status_Aktif: p.Status_Aktif === false || p.Status_Aktif === 'FALSE' ? 'FALSE' : 'TRUE'
      };
      var idxT = db.runningText.findIndex(function (x) { return x.ID_Teks === idT; });
      if (idxT >= 0) db.runningText[idxT] = baruT; else db.runningText.push(baruT);
      simpanDb(db);
      return { ok: true, data: { item: baruT, pesan: 'Running text disimpan.' } };
    }

    if (action === 'teks.toggle') {
      var itT = db.runningText.find(function (x) { return x.ID_Teks === p.ID_Teks; });
      if (itT) itT.Status_Aktif = itT.Status_Aktif === 'TRUE' ? 'FALSE' : 'TRUE';
      simpanDb(db);
      return { ok: true, data: { ID_Teks: p.ID_Teks, Status_Aktif: itT ? itT.Status_Aktif : 'FALSE' } };
    }

    if (action === 'teks.delete') {
      db.runningText = db.runningText.filter(function (x) { return x.ID_Teks !== p.ID_Teks; });
      simpanDb(db);
      return { ok: true, data: { ID_Teks: p.ID_Teks, pesan: 'Running text dihapus.' } };
    }

    if (action === 'pegawai.list') {
      if (!db.pegawai) db.pegawai = [];
      return { ok: true, data: { items: db.pegawai.slice(), pengaturan: db.pengaturan } };
    }

    if (action === 'pegawai.save') {
      if (!db.pegawai) db.pegawai = [];
      var idPg = p.ID_Pegawai || nextId(db.pegawai, 'ID_Pegawai', 'PGW');
      var baruPg = {
        ID_Pegawai: idPg,
        Nama_Pegawai: p.Nama_Pegawai || '',
        NIP: p.NIP || '',
        Jabatan: p.Jabatan || '',
        URL_Foto: p.fotoBase64 || p.URL_Foto || '',
        Status_Hadir: p.Status_Hadir || 'Hadir',
        Urutan: String(p.Urutan || (db.pegawai.length + 1)),
        Status_Tampil: p.Status_Tampil === false || p.Status_Tampil === 'FALSE' ? 'FALSE' : 'TRUE',
        Diubah_Pada: waktuSekarang()
      };
      var idxPg = db.pegawai.findIndex(function (x) { return x.ID_Pegawai === idPg; });
      if (idxPg >= 0) db.pegawai[idxPg] = baruPg; else db.pegawai.push(baruPg);
      simpanDb(db);
      return { ok: true, data: { item: baruPg, pesan: 'Data pegawai disimpan.' } };
    }

    if (action === 'pegawai.status') {
      if (!db.pegawai) db.pegawai = [];
      var itPgS = db.pegawai.find(function (x) { return x.ID_Pegawai === p.ID_Pegawai; });
      if (itPgS) itPgS.Status_Hadir = p.Status_Hadir || 'Hadir';
      simpanDb(db);
      return { ok: true, data: { ID_Pegawai: p.ID_Pegawai, Status_Hadir: p.Status_Hadir } };
    }

    if (action === 'pegawai.toggle') {
      if (!db.pegawai) db.pegawai = [];
      var itPgT = db.pegawai.find(function (x) { return x.ID_Pegawai === p.ID_Pegawai; });
      if (itPgT) itPgT.Status_Tampil = itPgT.Status_Tampil === 'TRUE' ? 'FALSE' : 'TRUE';
      simpanDb(db);
      return { ok: true, data: { ID_Pegawai: p.ID_Pegawai, Status_Tampil: itPgT ? itPgT.Status_Tampil : 'FALSE' } };
    }

    if (action === 'pegawai.delete') {
      db.pegawai = (db.pegawai || []).filter(function (x) { return x.ID_Pegawai !== p.ID_Pegawai; });
      simpanDb(db);
      return { ok: true, data: { ID_Pegawai: p.ID_Pegawai, pesan: 'Data pegawai dihapus.' } };
    }

    if (action === 'pengaturan.get') {
      return {
        ok: true,
        data: {
          pengaturan: db.pengaturan,
          daftarKota: KOTA_LIST,
          sholatHariIni: sholatObj(db.pengaturan),
          sandiDiubahPada: 'Mode Pratinjau Demo',
          adaSandiTambahan: !!db.adaSandiTambahan
        }
      };
    }

    if (action === 'pengaturan.save') {
      var inp = p.pengaturan || p;
      Object.keys(inp).forEach(function (k) {
        if (db.pengaturan[k] !== undefined) db.pengaturan[k] = String(inp[k]);
      });
      if (inp.Kota_Jadwal_Sholat) {
        var kt = KOTA_LIST.find(function (c) { return c.id === inp.Kota_Jadwal_Sholat; });
        if (kt) {
          db.pengaturan.Nama_Kota_Sholat = kt.nama;
          db.pengaturan.Zona_Waktu = kt.zona;
        }
      }
      if (p.logoBase64) db.pengaturan.URL_Logo = p.logoBase64;
      if (p.wallpaperBase64) {
        db.pengaturan.URL_Wallpaper_Kustom = p.wallpaperBase64;
        db.pengaturan.Tema_Wallpaper_Sholat = 'kustom';
      }
      simpanDb(db);
      return {
        ok: true,
        data: {
          pengaturan: db.pengaturan,
          sholatHariIni: sholatObj(db.pengaturan),
          pesan: 'Pengaturan berhasil disimpan.'
        }
      };
    }

    if (action === 'pengaturan.toggleSholat') {
      var skrg = db.pengaturan.Sholat_Aktif === 'TRUE';
      var stBaru = p.aktif !== undefined ? !!p.aktif : !skrg;
      db.pengaturan.Sholat_Aktif = stBaru ? 'TRUE' : 'FALSE';
      simpanDb(db);
      return { ok: true, data: { Sholat_Aktif: db.pengaturan.Sholat_Aktif, aktif: stBaru } };
    }

    if (action === 'pengaturan.syncSholat') {
      if (p.kotaId) {
        var k2 = KOTA_LIST.find(function (c) { return c.id === p.kotaId; });
        if (k2) {
          db.pengaturan.Kota_Jadwal_Sholat = k2.id;
          db.pengaturan.Nama_Kota_Sholat = k2.nama;
          db.pengaturan.Zona_Waktu = k2.zona;
        }
      }
      db.pengaturan.Sync_Sholat_Terakhir = waktuSekarang();
      simpanDb(db);
      return {
        ok: true,
        data: {
          sumber: 'Simulasi Jadwal Kemenag RI',
          jumlahHari: 30,
          syncTerakhir: db.pengaturan.Sync_Sholat_Terakhir,
          sholatHariIni: sholatObj(db.pengaturan),
          pengaturan: db.pengaturan
        }
      };
    }

    return { ok: false, error: { code: 'NOT_FOUND', message: 'Aksi demo tidak dikenal: ' + action } };
  }

  window.DemoBackend = {
    handle: function (req) {
      return new Promise(function (resolve) {
        setTimeout(function () {
          var t0 = Date.now();
          var res;
          if (req.action === 'batch') {
            var calls = (req.payload && req.payload.calls) || [];
            res = {
              ok: true,
              data: calls.map(function (c) { return eksekusiSatu(c.action, c.payload); })
            };
          } else {
            var pl = Object.assign({}, req.payload || {});
            var sesudah = pl._sesudah;
            delete pl._sesudah;
            res = eksekusiSatu(req.action, pl);
            if (res.ok && Array.isArray(sesudah)) {
              res.sesudah = sesudah.map(function (s) {
                return eksekusiSatu(s[0], s[1] || {});
              });
            }
          }
          res.ms = Date.now() - t0;
          res.v = '1.0.0-demo';
          resolve(res);
        }, 45);
      });
    }
  };
})();
