/* Sistem.gs — setupAppEnvironment() idempoten, pemeriksaan berkas, data awal (seed), & pemanas cache */

function pastikanBerkasLengkap_() {
  var cek = [
    { berkas: 'Config.gs', ok: typeof APP_NAME !== 'undefined' && typeof TABEL !== 'undefined' && typeof SETTING_DEFAULT !== 'undefined' },
    { berkas: 'Core.gs', ok: typeof prop_ === 'function' && typeof CacheX !== 'undefined' && typeof doPost === 'function' },
    { berkas: 'Db.gs', ok: typeof DB !== 'undefined' && typeof flush_ === 'function' && typeof kunci_ === 'function' },
    { berkas: 'Auth.gs', ok: typeof resetAksesDarurat === 'function' },
    { berkas: 'Logika.gs', ok: typeof jadwalSholatHariIni_ === 'function' && typeof daftarPlaylistAktif_ === 'function' }
  ];
  var kurang = cek.filter(function (x) { return !x.ok; });
  if (kurang.length > 0) {
    Logger.log('❌ ADA BERKAS BACKEND YANG BELUM DITEMPEL ATAU BELUM DISIMPAN (Ctrl+S):');
    cek.forEach(function (x) {
      Logger.log('   ' + (x.ok ? '[✓] ' : '[✗ BELUM ADA / BELUM DISIMPAN] ') + x.berkas);
    });
    Logger.log('💡 Solusi: Pastikan berkas di atas dibuat sebagai "Skrip" (.gs, bukan .html), isinya sudah ditempel, dan sudah ditekan Ctrl+S (tidak ada titik oranye di samping nama berkas).');
    throw new Error(
      'Berkas berikut belum ditempel atau belum disimpan (Ctrl+S): ' +
      kurang.map(function (x) { return x.berkas; }).join(', ')
    );
  }
}

function setupAppEnvironment() {
  pastikanBerkasLengkap_();
  Logger.log('🚀 Memulai inisialisasi ' + APP_NAME + ' v' + APP_VERSION + '...');

  /* 1. Folder Google Drive (Idempoten) */
  var rootFolder = ambilAtauBuatFolder_(prop_('ROOT_FOLDER_ID'), '📁 SmartDisplay_Media', null);
  var kontenFolder = ambilAtauBuatFolder_(prop_('KONTEN_FOLDER_ID'), '📂 Konten_Signage', rootFolder);
  var wallFolder = ambilAtauBuatFolder_(prop_('WALLPAPER_FOLDER_ID'), '📂 Wallpaper_Sholat', rootFolder);

  /* 2. Spreadsheet Database (Idempoten) */
  var ss = null;
  var ssIdLama = prop_('SPREADSHEET_ID');
  if (ssIdLama) {
    try { ss = SpreadsheetApp.openById(ssIdLama); } catch (e) { ss = null; }
  }
  if (!ss) {
    ss = SpreadsheetApp.create('🗃️ Database — ' + APP_NAME);
    try { DriveApp.getFileById(ss.getId()).moveTo(rootFolder); } catch (e) { }
  }

  /* 3. Simpan Identitas Sumber Daya ke Script Properties */
  setPropsSegera_({
    SPREADSHEET_ID: ss.getId(),
    ROOT_FOLDER_ID: rootFolder.getId(),
    KONTEN_FOLDER_ID: kontenFolder.getId(),
    WALLPAPER_FOLDER_ID: wallFolder.getId()
  });

  /* 4. Siapkan Seluruh Sheet & Header */
  var namaTabs = Object.keys(TABEL);
  var sheetPertama = ss.getSheets()[0];
  namaTabs.forEach(function (nama, idx) {
    var sh = ss.getSheetByName(nama);
    if (!sh) {
      if (idx === 0 && sheetPertama && namaTabs.indexOf(sheetPertama.getName()) < 0 && sheetPertama.getLastRow() === 0) {
        sh = sheetPertama.setName(nama);
      } else {
        sh = ss.insertSheet(nama);
      }
    }
    var kolom = TABEL[nama].kolom;
    if (sh.getLastRow() === 0) {
      sh.getRange(1, 1, 1, kolom.length).setValues([kolom]);
      sh.getRange(1, 1, 1, kolom.length).setFontWeight('bold');
      sh.setFrozenRows(1);
      sh.getRange(1, 1, Math.max(50, sh.getMaxRows()), kolom.length).setNumberFormat('@');
    }
  });

  /* 5. Isi Data Awal Contoh (Seed) hanya pada tab yang masih kosong */
  isiDataAwal_(ss);

  /* 6. Bangkitkan Rahasia Sesi & Kredensial Admin Awal (R3, R4, R10) */
  secret_();
  var sandiBaru = null;
  if (!prop_('ADMIN_PASS_HASH')) {
    sandiBaru = sandiAcak_(12);
    var salt = Utilities.getUuid();
    setPropsSegera_({
      ADMIN_USER: 'admin',
      ADMIN_SALT: salt,
      ADMIN_PASS_HASH: hashPass_(sandiBaru, salt),
      LOGIN_GAGAL_HITUNG: '0',
      LOGIN_KUNCI_SAMPAI: '0',
      SANDI_DIUBAH_PADA: formatWaktuSekarang_()
    });
  }

  bersihkanCache();

  Logger.log('📂 Folder Media Drive : ' + rootFolder.getUrl());
  Logger.log('🗃️ Database Sheets    : ' + ss.getUrl());
  if (sandiBaru) {
    Logger.log('====================================================');
    Logger.log('🔐 AKSES ADMIN AWAL (catat sekarang — hanya tampil sekali)');
    Logger.log('   Nama pengguna : admin');
    Logger.log('   Kata sandi    : ' + sandiBaru);
    Logger.log('====================================================');
  } else {
    Logger.log('ℹ️ Kredensial Admin sudah ada (tidak ditimpa). Jalankan resetAksesDarurat() bila lupa sandi.');
  }
  Logger.log('✅ Setup selesai');
}

function ambilAtauBuatFolder_(idSimpan, namaFolder, induk) {
  if (idSimpan) {
    try { return DriveApp.getFolderById(idSimpan); } catch (e) { }
  }
  if (induk) {
    var it = induk.getFoldersByName(namaFolder);
    if (it.hasNext()) return it.next();
    return induk.createFolder(namaFolder);
  }
  var rootIt = DriveApp.getFoldersByName(namaFolder);
  if (rootIt.hasNext()) return rootIt.next();
  return DriveApp.createFolder(namaFolder);
}

function isiDataAwal_(ss) {
  var hariIni = tanggalHariIni_();
  var capWaktu = formatWaktuSekarang_();
  var akhirTahun = (parseInt(hariIni.slice(0, 4), 10) + 1) + '-12-31';

  var shCfg = ss.getSheetByName('Pengaturan_Display');
  if (shCfg && shCfg.getLastRow() <= 1) {
    var awalCfg = Object.assign({}, SETTING_DEFAULT, { Sync_Sholat_Terakhir: capWaktu });
    var rowsCfg = Object.keys(awalCfg).map(function (k) {
      return [k, awalCfg[k]];
    });
    shCfg.getRange(2, 1, rowsCfg.length, 2).setValues(rowsCfg);
  }

  var shPlaylist = ss.getSheetByName('Playlist_Konten');
  if (shPlaylist && shPlaylist.getLastRow() <= 1) {
    var seedKonten = [
      [
        'KNT-001',
        'Pelayanan Administrasi Terpadu (PATEN)',
        'Pengumuman_Teks',
        'Layanan Administrasi Terpadu Kecamatan beroperasi Senin – Jumat pukul 08:00 – 15:30 WITA. Siapkan KTP-el & dokumen pendukung untuk percepatan layanan.',
        'Pelayanan Administrasi Terpadu Kecamatan (PATEN) — Senin - Jumat, 08:00 - 15:30 WITA',
        '12',
        '1',
        hariIni,
        akhirTahun,
        'TRUE',
        capWaktu
      ],
      [
        'KNT-002',
        'Maklumat Pelayanan Publik Prima',
        'Pengumuman_Teks',
        'Kami berkomitmen menyelenggarakan pelayanan publik yang Cepat, Tepat, Transparan, Ramah, dan Bebas Pungutan Liar demi kepuasan masyarakat.',
        'Komitmen Zona Integritas & Pelayanan Publik Prima',
        '12',
        '2',
        hariIni,
        akhirTahun,
        'TRUE',
        capWaktu
      ],
      [
        'KNT-003',
        'Digitalisasi Arsip & Layanan Mandiri',
        'Pengumuman_Teks',
        'Manfaatkan kanal informasi digital dan layanan pengaduan resmi WhatsApp Center instansi untuk konsultasi persyaratan berkas dari rumah.',
        'Inovasi Layanan Digital Terintegrasi',
        '12',
        '3',
        hariIni,
        akhirTahun,
        'TRUE',
        capWaktu
      ]
    ];
    shPlaylist.getRange(2, 1, seedKonten.length, TABEL.Playlist_Konten.kolom.length).setValues(seedKonten);
  }

  var shJadwal = ss.getSheetByName('Jadwal_Kegiatan');
  if (shJadwal && shJadwal.getLastRow() <= 1) {
    var seedJadwal = [
      ['JDW-001', hariIni, '08:30', '10:00', 'Apel Pagi & Briefing Pelayanan Publik', 'Halaman & Aula Utama', 'Seluruh Staf', 'TRUE'],
      ['JDW-002', hariIni, '09:30', '11:30', 'Rapat Koordinasi Pembina PKK Desa', 'Ruang Rapat Utama Lt. 2', 'Koordinasi Bulanan', 'TRUE'],
      ['JDW-003', hariIni, '13:30', '15:00', 'Sosialisasi Bantuan Pangan Cadangan', 'Aula Pelayanan Terpadu', 'Perwakilan Desa/Kelurahan', 'TRUE']
    ];
    shJadwal.getRange(2, 1, seedJadwal.length, TABEL.Jadwal_Kegiatan.kolom.length).setValues(seedJadwal);
  }

  var shTeks = ss.getSheetByName('Running_Text');
  if (shTeks && shTeks.getLastRow() <= 1) {
    var seedTeks = [
      ['TXT-001', 'Selamat Datang di Layanan Informasi Digital — Utamakan Protokol Pelayanan Prima, Cepat, Tepat, dan Ramah.', '1', 'TRUE'],
      ['TXT-002', 'Jam Operasional Pelayanan: Senin – Kamis 08:00 – 15:30 WITA | Jumat 08:00 – 11:30 WITA.', '2', 'TRUE'],
      ['TXT-003', 'Harap menjaga ketertiban dan kebersihan di area ruang tunggu pelayanan publik.', '3', 'TRUE']
    ];
    shTeks.getRange(2, 1, seedTeks.length, TABEL.Running_Text.kolom.length).setValues(seedTeks);
  }

  var shSholat = ss.getSheetByName('Cache_Jadwal_Sholat');
  if (shSholat && shSholat.getLastRow() <= 1) {
    var kota = cariKotaSholat_(SETTING_DEFAULT.Kota_Jadwal_Sholat);
    var jdw = hitungSholatAstronomis_(kota, hariIni);
    shSholat.getRange(2, 1, 1, TABEL.Cache_Jadwal_Sholat.kolom.length).setValues([[
      jdw.Tanggal, jdw.Subuh, jdw.Dzuhur, jdw.Ashar, jdw.Maghrib, jdw.Isya, kota.nama, capWaktu
    ]]);
  }
}

/* ---------- Pemanas Cache L1 (Turbo2 §3.9) ---------- */
function hangatkan_(lingkup) {
  if (!prop_('SPREADSHEET_ID')) return 'belum_setup';
  var c = CacheService.getScriptCache();
  var flag = 'warm_' + lingkup;
  if (c.get(flag)) return 'lewati';
  c.put(flag, '1', lingkup === 'tick' ? 50 : 60);
  Object.keys(TABEL).forEach(function (t) { muatTabel_(t); });
  return 'ok';
}

function pemicuMenit() {
  if (prop_('KEEP_WARM', 'on') !== 'off') hangatkan_('tick');
}
