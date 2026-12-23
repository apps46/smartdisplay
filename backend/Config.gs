/* Config.gs — Struktur tabel, pengaturan bawaan, daftar kota sholat, & allowlist publik */

var APP_NAME = 'SmartDisplay';
var APP_VERSION = '1.0.0';
var SESI_JAM = 12;

var TABEL = {
  Playlist_Konten: {
    pk: 'ID_Konten',
    kolom: [
      'ID_Konten',
      'Judul',
      'Tipe_Media',
      'URL_Media',
      'Caption',
      'Durasi_Detik',
      'Urutan',
      'Tgl_Mulai',
      'Tgl_Selesai',
      'Status_Aktif',
      'Diubah_Pada'
    ]
  },
  Jadwal_Kegiatan: {
    pk: 'ID_Jadwal',
    kolom: [
      'ID_Jadwal',
      'Tanggal',
      'Waktu_Mulai',
      'Waktu_Selesai',
      'Nama_Kegiatan',
      'Lokasi_Ruang',
      'Keterangan',
      'Status_Tampil'
    ]
  },
  Running_Text: {
    pk: 'ID_Teks',
    kolom: ['ID_Teks', 'Isi_Pesan', 'Urutan', 'Status_Aktif']
  },
  Pengaturan_Display: {
    pk: 'Kunci',
    kolom: ['Kunci', 'Nilai']
  },
  Cache_Jadwal_Sholat: {
    pk: 'Tanggal',
    kolom: ['Tanggal', 'Subuh', 'Dzuhur', 'Ashar', 'Maghrib', 'Isya', 'Kota', 'Diperbarui_Pada']
  }
};

var SETTING_DEFAULT = {
  Nama_Instansi: 'KECAMATAN MATARAMAN',
  Subjudul_Instansi: 'KABUPATEN BANJAR',
  Label_Display: 'LAYAR INFORMASI DIGITAL',
  Zona_Waktu: 'WITA',
  URL_Logo: '',
  Interval_Sync_Menit: '3',
  Kecepatan_Running_Text: 'Normal',
  Sholat_Aktif: 'TRUE',
  Kota_Jadwal_Sholat: '2103',
  Nama_Kota_Sholat: 'Kab. Banjar',
  Durasi_Countdown_Detik: '60',
  Durasi_Masuk_Waktu_Detik: '120',
  Koreksi_Menit_Sholat: '0',
  Tema_Wallpaper_Sholat: 'masjid_malam',
  URL_Wallpaper_Kustom: '',
  Info_Pegawai_Aktif: 'TRUE',
  Pegawai_Hadir: '24',
  Pegawai_DL: '3',
  Pegawai_Izin: '1',
  Pegawai_Sakit: '1',
  Pegawai_TK: '0',
  Sync_Sholat_Terakhir: ''
};

/* Allowlist pengaturan Kelas C yang aman dikirim ke layar TV publik & frontend */
var SETTING_PUBLIK = [
  'Nama_Instansi',
  'Subjudul_Instansi',
  'Label_Display',
  'Zona_Waktu',
  'URL_Logo',
  'Interval_Sync_Menit',
  'Kecepatan_Running_Text',
  'Sholat_Aktif',
  'Kota_Jadwal_Sholat',
  'Nama_Kota_Sholat',
  'Durasi_Countdown_Detik',
  'Durasi_Masuk_Waktu_Detik',
  'Koreksi_Menit_Sholat',
  'Tema_Wallpaper_Sholat',
  'URL_Wallpaper_Kustom',
  'Info_Pegawai_Aktif',
  'Pegawai_Hadir',
  'Pegawai_DL',
  'Pegawai_Izin',
  'Pegawai_Sakit',
  'Pegawai_TK',
  'Sync_Sholat_Terakhir'
];

/* Katalog kota/kabupaten Indonesia (ID Kemenag RI + koordinat kalkulasi astronomis cadangan) */
var KOTA_SHOLAT = [
  { id: '2103', nama: 'Kab. Banjar', zona: 'WITA', tz: 8, lat: -3.4167, lng: 114.8500 },
  { id: '2113', nama: 'Kota Banjarmasin', zona: 'WITA', tz: 8, lat: -3.3194, lng: 114.5908 },
  { id: '2114', nama: 'Kota Banjarbaru', zona: 'WITA', tz: 8, lat: -3.4425, lng: 114.8328 },
  { id: '2109', nama: 'Kab. Tanah Laut', zona: 'WITA', tz: 8, lat: -3.8000, lng: 114.7667 },
  { id: '2101', nama: 'Kab. Balangan', zona: 'WITA', tz: 8, lat: -2.3333, lng: 115.4667 },
  { id: '2106', nama: 'Kab. Hulu Sungai Selatan', zona: 'WITA', tz: 8, lat: -2.7833, lng: 115.2667 },
  { id: '2309', nama: 'Kota Balikpapan', zona: 'WITA', tz: 8, lat: -1.2654, lng: 116.8312 },
  { id: '2310', nama: 'Kota Samarinda', zona: 'WITA', tz: 8, lat: -0.5022, lng: 117.1536 },
  { id: '2214', nama: 'Kota Palangkaraya', zona: 'WIB', tz: 7, lat: -2.2136, lng: 113.9108 },
  { id: '2013', nama: 'Kota Pontianak', zona: 'WIB', tz: 7, lat: -0.0263, lng: 109.3425 },
  { id: '1301', nama: 'DKI Jakarta', zona: 'WIB', tz: 7, lat: -6.2088, lng: 106.8456 },
  { id: '1219', nama: 'Kota Bandung', zona: 'WIB', tz: 7, lat: -6.9175, lng: 107.6191 },
  { id: '1433', nama: 'Kota Semarang', zona: 'WIB', tz: 7, lat: -6.9667, lng: 110.4167 },
  { id: '1505', nama: 'Kota Yogyakarta', zona: 'WIB', tz: 7, lat: -7.7956, lng: 110.3695 },
  { id: '1638', nama: 'Kota Surabaya', zona: 'WIB', tz: 7, lat: -7.2575, lng: 112.7521 },
  { id: '0228', nama: 'Kota Medan', zona: 'WIB', tz: 7, lat: 3.5952, lng: 98.6722 },
  { id: '0816', nama: 'Kota Palembang', zona: 'WIB', tz: 7, lat: -2.9761, lng: 104.7754 },
  { id: '1709', nama: 'Kota Denpasar', zona: 'WITA', tz: 8, lat: -8.6705, lng: 115.2126 },
  { id: '1810', nama: 'Kota Mataram', zona: 'WITA', tz: 8, lat: -8.5833, lng: 116.1167 },
  { id: '2622', nama: 'Kota Makassar', zona: 'WITA', tz: 8, lat: -5.1477, lng: 119.4327 },
  { id: '3329', nama: 'Kota Jayapura', zona: 'WIT', tz: 9, lat: -2.5337, lng: 140.7181 }
];

/* Daftar aksi BACA yang di-cache di L2 (5 menit, otomatis invalid saat versi 'data' naik) */
var CACHE_AKSI = {
  'display.bundle': 1,
  'auth.boot': 1,
  'dash.data': 1,
  'playlist.list': 1,
  'jadwal.list': 1,
  'teks.list': 1,
  'pengaturan.get': 1
};
