/* Auth.gs — Autentikasi Admin, proteksi brute-force, boot shell, & reset akses darurat */

var SD_AKSI = SD_AKSI || {};
if (typeof daftarAksi_ !== 'function') {
  this.daftarAksi_ = function (nama, cfg) { SD_AKSI[nama] = cfg; };
}

var BATAS_GAGAL_LOGIN = 5;
var DURASI_KUNCI_MS = 15 * 60 * 1000;

/* ---------- 1. Login Admin (Mendukung _sesudah 1 Panggilan ke Dashboard) ---------- */
daftarAksi_('auth.login', {
  publik: true,
  tulis: false,
  fn: function (_ctx, p) {
    var sekarang = Date.now();
    var kunciSampai = Number(prop_('LOGIN_KUNCI_SAMPAI', '0'));
    if (kunciSampai > sekarang) {
      var sisaMenit = Math.max(1, Math.ceil((kunciSampai - sekarang) / 60000));
      throw galat_(
        'LOCKED',
        'Terlalu banyak percobaan gagal. Coba lagi dalam ' + sisaMenit + ' menit.'
      );
    }

    var inputUser = String(p.username || '').trim().toLowerCase();
    var inputPass = String(p.password || p.pin || '');
    if (!inputUser || !inputPass) {
      throw galat_('VALIDATION', 'Username dan kata sandi/PIN wajib diisi.', {
        username: !inputUser ? 'Wajib diisi' : '',
        password: !inputPass ? 'Wajib diisi' : ''
      });
    }

    var adminUser = String(prop_('ADMIN_USER', 'admin')).toLowerCase();
    var salt = prop_('ADMIN_SALT', '');
    var hashSimpan = prop_('ADMIN_PASS_HASH', '');
    if (!salt || !hashSimpan) {
      throw galat_('NOT_SETUP', 'Kredensial Admin belum dibuat. Jalankan setupAppEnvironment().');
    }

    var cocokUser = samaAman_(inputUser, adminUser);
    var cocokPass = samaAman_(hashPass_(inputPass, salt), hashSimpan);

    if (!cocokUser || !cocokPass) {
      var gagal = Number(prop_('LOGIN_GAGAL_HITUNG', '0')) + 1;
      var updateProps = { LOGIN_GAGAL_HITUNG: String(gagal) };
      if (gagal >= BATAS_GAGAL_LOGIN) {
        updateProps.LOGIN_KUNCI_SAMPAI = String(sekarang + DURASI_KUNCI_MS);
        updateProps.LOGIN_GAGAL_HITUNG = '0';
        setPropsSegera_(updateProps);
        throw galat_(
          'LOCKED',
          '5x percobaan gagal. Akses login dikunci selama 15 menit demi keamanan.'
        );
      }
      setPropsSegera_(updateProps);
      throw galat_(
        'AUTH_INVALID',
        'Username atau kata sandi/PIN salah. Sisa percobaan: ' + (BATAS_GAGAL_LOGIN - gagal) + 'x.'
      );
    }

    if (prop_('LOGIN_GAGAL_HITUNG', '0') !== '0' || prop_('LOGIN_KUNCI_SAMPAI', '')) {
      setPropsSegera_({ LOGIN_GAGAL_HITUNG: '0', LOGIN_KUNCI_SAMPAI: '0' });
    }

    var me = {
      id: adminUser,
      username: adminUser,
      nama: 'Admin Utama',
      role: 'admin'
    };
    var token = buatSesi_(me.id, me.role, me.nama);
    return { token: token, me: me };
  }
});

/* ---------- 2. Boot Kerangka Admin (1 Panggilan untuk Seluruh Shell) ---------- */
daftarAksi_('auth.boot', {
  publik: false,
  tulis: false,
  fn: function (ctx) {
    var cfg = petaPengaturanPublik_();
    var jadwalSholat = jadwalSholatHariIni_(cfg);
    var kontenAktif = daftarPlaylistAktif_().length;
    var jadwalHariIni = daftarJadwalHariIni_().length;
    return {
      me: ctx.user,
      versi: APP_VERSION,
      branding: {
        namaInstansi: cfg.Nama_Instansi,
        subjudul: cfg.Subjudul_Instansi,
        labelDisplay: cfg.Label_Display,
        zonaWaktu: cfg.Zona_Waktu,
        urlLogo: cfg.URL_Logo
      },
      badge: {
        kontenAktif: kontenAktif,
        jadwalHariIni: jadwalHariIni,
        sholatAktif: cfg.Sholat_Aktif === 'TRUE'
      },
      sholat: jadwalSholat,
      menu: [
        { id: 'dashboard', judul: 'Dashboard', ikon: 'grid' },
        { id: 'playlist', judul: 'Playlist Konten', ikon: 'play' },
        { id: 'jadwal', judul: 'Jadwal & Teks', ikon: 'calendar' },
        { id: 'pengaturan', judul: 'Pengaturan Sholat', ikon: 'mosque' }
      ]
    };
  }
});

/* ---------- 3. Logout & Cabut Sesi ---------- */
daftarAksi_('auth.logout', {
  publik: false,
  tulis: true,
  fn: function (ctx) {
    revokeAll_(ctx.user.id);
    return { keluar: true };
  }
});

/* ---------- 4. Ubah Sandi / PIN Admin ---------- */
daftarAksi_('auth.ubahSandi', {
  publik: false,
  tulis: true,
  fn: function (ctx, p) {
    var sandiLama = String(p.sandiLama || '');
    var sandiBaru = String(p.sandiBaru || '');
    var usernameBaru = String(p.usernameBaru || ctx.user.id).trim().toLowerCase();

    if (!sandiLama || !sandiBaru) {
      throw galat_('VALIDATION', 'Sandi lama dan sandi baru wajib diisi.');
    }
    if (sandiBaru.length < 6) {
      throw galat_('VALIDATION', 'Sandi/PIN baru minimal 6 karakter.');
    }
    if (!/^[a-z0-9_.-]{3,32}$/.test(usernameBaru)) {
      throw galat_('VALIDATION', 'Username hanya boleh huruf kecil, angka, titik, atau garis bawah (3–32 karakter).');
    }

    var saltLama = prop_('ADMIN_SALT', '');
    var hashLama = prop_('ADMIN_PASS_HASH', '');
    if (!samaAman_(hashPass_(sandiLama, saltLama), hashLama)) {
      throw galat_('AUTH_INVALID', 'Sandi/PIN lama tidak sesuai.');
    }

    var saltBaru = Utilities.getUuid();
    var hashBaru = hashPass_(sandiBaru, saltBaru);
    revokeAll_(ctx.user.id);
    setPropsSegera_({
      ADMIN_USER: usernameBaru,
      ADMIN_SALT: saltBaru,
      ADMIN_PASS_HASH: hashBaru,
      SANDI_DIUBAH_PADA: formatWaktuSekarang_()
    });

    var meBaru = { id: usernameBaru, username: usernameBaru, nama: 'Admin Utama', role: 'admin' };
    return {
      pesan: 'Kredensial Admin berhasil diperbarui.',
      token: buatSesi_(meBaru.id, meBaru.role, meBaru.nama),
      me: meBaru
    };
  }
});

/* ---------- 5. Fungsi Editor: Reset Akses Darurat (R4) ---------- */
function resetAksesDarurat() {
  var sandi = sandiAcak_(12);
  var salt = Utilities.getUuid();
  var user = prop_('ADMIN_USER', 'admin') || 'admin';
  setPropsSegera_({
    ADMIN_USER: user,
    ADMIN_SALT: salt,
    ADMIN_PASS_HASH: hashPass_(sandi, salt),
    LOGIN_GAGAL_HITUNG: '0',
    LOGIN_KUNCI_SAMPAI: '0',
    SANDI_DIUBAH_PADA: formatWaktuSekarang_()
  });
  revokeAll_(user);
  Logger.log('====================================================');
  Logger.log('🔐 AKSES ADMIN DIRESET (Catat sekarang — tampil sekali)');
  Logger.log('   Nama pengguna : ' + user);
  Logger.log('   Kata sandi    : ' + sandi);
  Logger.log('====================================================');
}
