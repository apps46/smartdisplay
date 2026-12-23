/* js/app.js — Router SPA Instan, Layar TV 16:9, Hitung Mundur Sholat 1 Menit, & Portal Admin */
(function () {
  'use strict';

  var API = SD.API, Data = SD.Data, Sesi = SD.Sesi, Toast = SD.Toast, Q = SD.Q, T = SD.T;

  /* ---------- Utilitas Escaping & Format ---------- */
  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  var HARI_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  var BULAN_ID = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

  function formatTanggalIndo(d) {
    return HARI_ID[d.getDay()] + ', ' + d.getDate() + ' ' + BULAN_ID[d.getMonth()] + ' ' + d.getFullYear();
  }

  function formatTglPendek(ymd) {
    var m = String(ymd || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return ymd || '-';
    return parseInt(m[3], 10) + ' ' + BULAN_ID[parseInt(m[2], 10) - 1].slice(0, 3) + ' ' + m[1];
  }

  function ekstrakYoutubeId(url) {
    var s = String(url || '').trim();
    if (/^[a-zA-Z0-9_-]{11}$/.test(s)) return s;
    var m = s.match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([a-zA-Z0-9_-]{11})/);
    return m ? m[1] : '';
  }

  function ekstrakDriveId(url) {
    var s = String(url || '').trim();
    var m = s.match(/\/d\/([a-zA-Z0-9_-]{15,})/) || s.match(/[?&]id=([a-zA-Z0-9_-]{15,})/);
    return m ? m[1] : (/^[a-zA-Z0-9_-]{20,}$/.test(s) ? s : '');
  }

  function normalisasiUrlGambar(url) {
    var s = String(url || '').trim();
    if (!s || s.indexOf('data:') === 0) return s;
    if (s.indexOf('drive.google.com') >= 0 && s.indexOf('/thumbnail?') < 0) {
      var id = ekstrakDriveId(s);
      if (id) return 'https://drive.google.com/thumbnail?id=' + id + '&sz=w1920';
    }
    return s;
  }

  /* ---------- Kompresi Gambar Client-Side via Canvas (Maks 1920x1080, < 1.5 MB) ---------- */
  function kompresGambar(file, maxW, maxH) {
    maxW = maxW || 1920;
    maxH = maxH || 1080;
    return new Promise(function (resolve, reject) {
      if (!file || !/^image\//.test(file.type)) {
        reject(new Error('Pilih berkas gambar berformat JPG, PNG, atau WebP.'));
        return;
      }
      var reader = new FileReader();
      reader.onerror = function () { reject(new Error('Gagal membaca berkas gambar.')); };
      reader.onload = function () {
        var img = new Image();
        img.onerror = function () { reject(new Error('Berkas gambar rusak atau tidak didukung.')); };
        img.onload = function () {
          var w = img.width, h = img.height;
          var r = Math.min(1, maxW / w, maxH / h);
          var cw = Math.round(w * r), ch = Math.round(h * r);
          var cv = document.createElement('canvas');
          cv.width = cw;
          cv.height = ch;
          var ctx = cv.getContext('2d');
          ctx.drawImage(img, 0, 0, cw, ch);
          var mimeOut = file.type === 'image/png' && cw <= 600 ? 'image/png' : 'image/jpeg';
          resolve(cv.toDataURL(mimeOut, 0.82));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  /* ---------- Ekspor Laporan Excel (.xls) & Cetak PDF ---------- */
  function unduhExcel(namaFile, judulLaporan, headers, rows) {
    var th = headers.map(function (h) {
      return '<th style="background:#1E3A5F;color:#FFFFFF;padding:8px 12px;border:1px solid #CBD5E1">' + esc(h) + '</th>';
    }).join('');
    var tr = rows.map(function (r) {
      return '<tr>' + r.map(function (c) {
        return '<td style="padding:7px 12px;border:1px solid #CBD5E1">' + esc(c) + '</td>';
      }).join('') + '</tr>';
    }).join('');
    var html =
      '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel">' +
      '<head><meta charset="UTF-8"></head><body>' +
      '<h3>' + esc(judulLaporan) + '</h3>' +
      '<table border="1" style="border-collapse:collapse;font-family:Arial,sans-serif;font-size:12px"><thead><tr>' + th + '</tr></thead><tbody>' + tr + '</tbody></table>' +
      '</body></html>';
    var blob = new Blob(['\uFEFF' + html], { type: 'application/vnd.ms-excel;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = namaFile + '.xls';
    document.body.appendChild(a);
    a.click();
    a.remove();
    Toast.tampil('Berkas Excel berhasil diunduh.', 'ok');
  }

  function cetakPdfLaporan(judulLaporan, subjudul, headers, rows) {
    var w = window.open('', '_blank');
    if (!w) {
      Toast.tampil('Izinkan pop-up browser untuk membuka pratinjau cetak PDF.', 'warn');
      return;
    }
    var th = headers.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('');
    var tr = rows.map(function (r) {
      return '<tr>' + r.map(function (c) { return '<td>' + esc(c) + '</td>'; }).join('') + '</tr>';
    }).join('');
    w.document.write(
      '<!DOCTYPE html><html lang="id"><head><meta charset="UTF-8"><title>' + esc(judulLaporan) + '</title>' +
      '<style>body{font-family:Segoe UI,Arial,sans-serif;padding:28px;color:#0F172A}h1{margin:0 0 4px;font-size:20px}p{margin:0 0 18px;color:#475569;font-size:13px}table{width:100%;border-collapse:collapse;font-size:12.5px}th{background:#1E3A5F;color:#FFF;text-align:left;padding:9px 11px}td{padding:8px 11px;border-bottom:1px solid #CBD5E1}tr:nth-child(even){background:#F8FAFC}@media print{@page{margin:14mm}}</style></head><body>' +
      '<h1>' + esc(judulLaporan) + '</h1><p>' + esc(subjudul) + ' • Dicetak: ' + esc(formatTanggalIndo(new Date())) + '</p>' +
      '<table><thead><tr>' + th + '</tr></thead><tbody>' + tr + '</tbody></table>' +
      '<script>window.onload=function(){setTimeout(function(){window.print();},250);};<\/script></body></html>'
    );
    w.document.close();
  }

  /* ============================================================================
     MESIN PENGINGAT WAKTU SHOLAT (HITUNG MUNDUR 1 MENIT & SAAT MASUK WAKTU)
     ============================================================================ */
  var URUTAN_SHOLAT = ['Subuh', 'Dzuhur', 'Ashar', 'Maghrib', 'Isya'];
  var SholatEngine = {
    simulasi: null,
    terakhirDitutupKey: '',
    hitungBerikutnya: function (sholatData, nowDate) {
      if (!sholatData || !sholatData.waktu) return null;
      var d = nowDate || new Date();
      var detikSkrg = d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds();
      var pertama = null;
      for (var i = 0; i < URUTAN_SHOLAT.length; i++) {
        var nm = URUTAN_SHOLAT[i];
        var jam = sholatData.waktu[nm];
        var m = String(jam || '').match(/^(\d{1,2}):(\d{2})/);
        if (!m) continue;
        var targetDetik = parseInt(m[1], 10) * 3600 + parseInt(m[2], 10) * 60;
        if (!pertama) pertama = { nama: nm, jam: jam, selisih: targetDetik + 86400 - detikSkrg };
        if (targetDetik >= detikSkrg - (sholatData.adzanDetik || 120)) {
          return { nama: nm, jam: jam, targetDetik: targetDetik, selisih: targetDetik - detikSkrg };
        }
      }
      return pertama;
    },
    mulaiSimulasi: function (sholatCfg) {
      var dur = (sholatCfg && Number(sholatCfg.countdownDetik)) || 60;
      var now = Date.now();
      this.simulasi = {
        nama: (this.hitungBerikutnya(sholatCfg, new Date()) || { nama: 'Dzuhur' }).nama,
        jam: (this.hitungBerikutnya(sholatCfg, new Date()) || { jam: '12:05' }).jam,
        zona: (sholatCfg && sholatCfg.zona) || 'WITA',
        mulaiMs: now,
        targetMs: now + dur * 1000,
        selesaiMs: now + (dur + 12) * 1000,
        countdownDetik: dur,
        temaWallpaper: (sholatCfg && sholatCfg.temaWallpaper) || 'masjid_malam',
        urlWallpaperKustom: (sholatCfg && sholatCfg.urlWallpaperKustom) || ''
      };
      this.tick(sholatCfg);
    },
    tutupSimulasi: function () {
      this.simulasi = null;
      var ov = document.getElementById('sholatOverlay');
      if (ov) {
        ov.hidden = true;
        ov.innerHTML = '';
        ov.dataset.mode = '';
      }
    },
    tick: function (sholatData) {
      var ov = document.getElementById('sholatOverlay');
      if (!ov) return;

      var state = null;
      var now = new Date();
      var nowMs = now.getTime();

      if (this.simulasi) {
        if (nowMs >= this.simulasi.selesaiMs) {
          this.tutupSimulasi();
          return;
        }
        var sisaSim = Math.ceil((this.simulasi.targetMs - nowMs) / 1000);
        state = {
          isSim: true,
          nama: this.simulasi.nama,
          jam: this.simulasi.jam,
          zona: this.simulasi.zona,
          sisaDetik: sisaSim,
          totalCountdown: this.simulasi.countdownDetik,
          bg: window.ambilWallpaperUrl(this.simulasi.temaWallpaper, this.simulasi.urlWallpaperKustom)
        };
      } else if (sholatData && sholatData.aktif && sholatData.waktu) {
        var detikSkrg = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
        var cd = sholatData.countdownDetik || 60;
        var adz = sholatData.adzanDetik || 120;
        for (var i = 0; i < URUTAN_SHOLAT.length; i++) {
          var nm = URUTAN_SHOLAT[i];
          var jm = sholatData.waktu[nm];
          var mt = String(jm || '').match(/^(\d{1,2}):(\d{2})/);
          if (!mt) continue;
          var tDet = parseInt(mt[1], 10) * 3600 + parseInt(mt[2], 10) * 60;
          var diff = tDet - detikSkrg;
          var keyUnik = sholatData.tanggal + '_' + nm;
          if (diff <= cd && diff >= -adz && this.terakhirDitutupKey !== keyUnik) {
            state = {
              isSim: false,
              keyUnik: keyUnik,
              nama: nm,
              jam: jm,
              zona: sholatData.zona || 'WITA',
              sisaDetik: diff,
              totalCountdown: cd,
              bg: window.ambilWallpaperUrl(sholatData.temaWallpaper, sholatData.urlWallpaperKustom)
            };
            break;
          }
        }
      }

      if (!state) {
        if (!ov.hidden) {
          ov.hidden = true;
          ov.innerHTML = '';
          ov.dataset.mode = '';
          TVView.lanjutkanMedia();
        }
        return;
      }

      TVView.jedaMedia();
      var fase = state.sisaDetik > 0 ? 'countdown' : 'masuk';
      var r = 108;
      var keliling = 2 * Math.PI * r;
      var rasio = state.sisaDetik > 0 ? Math.max(0, Math.min(1, state.sisaDetik / state.totalCountdown)) : 1;
      var offset = keliling * (1 - rasio);

      var mm = String(Math.floor(Math.max(0, state.sisaDetik) / 60)).padStart(2, '0');
      var ss = String(Math.max(0, state.sisaDetik) % 60).padStart(2, '0');
      var teksTimer = fase === 'countdown' ? (mm + ':' + ss) : 'ADZAN';

      if (ov.hidden || ov.dataset.mode !== fase + '_' + state.nama) {
        ov.hidden = false;
        ov.dataset.mode = fase + '_' + state.nama;
        ov.style.backgroundImage = 'url("' + state.bg.replace(/"/g, '%22') + '")';
        ov.innerHTML =
          (state.isSim
            ? '<button type="button" class="sholat-close-sim" id="btnCloseSim">✕ Tutup Pratinjau</button>'
            : '') +
          '<div>' +
            '<div class="sholat-box">' +
              '<span class="sholat-pill">' + Ikon('mosque', 15) + ' PENGINGAT WAKTU SHOLAT</span>' +
              '<h1>' + (fase === 'countdown' ? 'Menuju Waktu Sholat ' : 'Telah Masuk Waktu Sholat ') + esc(state.nama) + '</h1>' +
              '<div class="sholat-jam-target">' + Ikon('clock', 16) + ' ' + esc(state.jam) + ' ' + esc(state.zona) + '</div>' +
              '<div class="sholat-ring-wrap">' +
                '<svg class="sholat-ring-svg" width="250" height="250" viewBox="0 0 250 250">' +
                  '<circle cx="125" cy="125" r="' + r + '" fill="none" stroke="rgba(42,63,95,0.55)" stroke-width="6"/>' +
                  '<circle id="sholatRingProg" cx="125" cy="125" r="' + r + '" fill="none" stroke="' + (fase === 'countdown' ? '#F59E0B' : '#10B981') + '" stroke-width="6" stroke-linecap="round" stroke-dasharray="' + keliling.toFixed(1) + '" stroke-dashoffset="' + offset.toFixed(1) + '"/>' +
                '</svg>' +
                '<div id="sholatTimerTxt" class="sholat-timer ' + (fase === 'masuk' ? 'masuk' : '') + '">' + teksTimer + '</div>' +
              '</div>' +
              '<p class="sholat-msg">' +
                (fase === 'countdown'
                  ? 'Mari bersiap menunaikan ibadah sholat tepat waktu.'
                  : 'Selamat menunaikan ibadah sholat ' + esc(state.nama) + '.') +
              '</p>' +
            '</div>' +
            '<div class="sholat-foot-note"><i></i> Layar akan kembali otomatis setelah penanda waktu sholat selesai</div>' +
          '</div>';
        var btnC = document.getElementById('btnCloseSim');
        if (btnC) btnC.onclick = function () { SholatEngine.tutupSimulasi(); };
      } else {
        var elT = document.getElementById('sholatTimerTxt');
        var elR = document.getElementById('sholatRingProg');
        if (elT) elT.textContent = teksTimer;
        if (elR) elR.setAttribute('stroke-dashoffset', offset.toFixed(1));
      }
    }
  };

  /* ============================================================================
     1. LAYAR TV PUBLIK (16:9 DIGITAL SIGNAGE)
     ============================================================================ */
  var TVView = {
    bundle: null,
    slideIdx: 0,
    slideTimer: null,
    clockTimer: null,
    syncTimer: null,
    dijedaSholat: false,
    pasang: function (root) {
      var self = this;
      this.bersihkanTimer();
      var cached = SD.TVStorage.ambil();
      if (cached) {
        this.bundle = cached;
        this.gambar(root);
      } else {
        root.innerHTML = '<div class="tv-screen"><div style="margin:auto;text-align:center;color:#94A3B8">Memuat Layar Informasi Digital…</div></div>';
      }

      Q('display.bundle', {}, { ttl: 25000 }).then(function (d) {
        if (!AppRouter.adalahTv()) return;
        self.bundle = d;
        self.gambar(root);
        self.aturAutoSync();
      }).catch(function () {
        if (!self.bundle) {
          root.innerHTML = '<div class="tv-screen"><div style="margin:auto;text-align:center;padding:24px"><h2>Menunggu Koneksi Server</h2><p style="color:#94A3B8">Pastikan URL GAS di js/config.js sudah terhubung.</p><a class="btn btn-amber" href="#/login">Buka Panel Admin</a></div></div>';
        }
      });

      this.clockTimer = setInterval(function () { self.detakJam(); }, 1000);
    },
    aturAutoSync: function () {
      var self = this;
      clearInterval(this.syncTimer);
      var mnt = Math.max(1, parseInt((this.bundle && this.bundle.pengaturan && this.bundle.pengaturan.Interval_Sync_Menit) || '3', 10) || 3);
      this.syncTimer = setInterval(function () {
        if (document.hidden || !AppRouter.adalahTv()) return;
        Q('display.bundle', {}, { paksa: true, ttl: 0 }).then(function (baru) {
          if (!baru || !AppRouter.adalahTv()) return;
          var berubah = SD.hashData(baru) !== SD.hashData(self.bundle);
          self.bundle = baru;
          if (berubah) self.gambar(document.getElementById('app'));
        }).catch(function () {});
      }, mnt * 60000);
    },
    bersihkanTimer: function () {
      clearTimeout(this.slideTimer);
      clearInterval(this.clockTimer);
      clearInterval(this.syncTimer);
    },
    jedaMedia: function () {
      if (this.dijedaSholat) return;
      this.dijedaSholat = true;
      clearTimeout(this.slideTimer);
      var vid = document.querySelector('.tv-stage-body video');
      if (vid && !vid.paused) { try { vid.pause(); } catch (e) {} }
    },
    lanjutkanMedia: function () {
      if (!this.dijedaSholat) return;
      this.dijedaSholat = false;
      var vid = document.querySelector('.tv-stage-body video');
      if (vid) { try { vid.play(); } catch (e) {} }
      this.jadwalkanSlideBerikut();
    },
    detakJam: function () {
      var now = new Date();
      var zona = (this.bundle && this.bundle.pengaturan && this.bundle.pengaturan.Zona_Waktu) || 'WITA';
      var hh = String(now.getHours()).padStart(2, '0');
      var mm = String(now.getMinutes()).padStart(2, '0');
      var elJam = document.getElementById('tvClock');
      var elTgl = document.getElementById('tvDateTxt');
      if (elJam) elJam.textContent = hh + ':' + mm + ' ' + zona;
      if (elTgl) elTgl.textContent = formatTanggalIndo(now);
      if (this.bundle && this.bundle.sholat) {
        SholatEngine.tick(this.bundle.sholat);
      }
    },
    gambar: function (root) {
      var b = this.bundle || {};
      var cfg = b.pengaturan || {};
      var slides = b.playlist || [];
      if (this.slideIdx >= slides.length) this.slideIdx = 0;

      var now = new Date();
      var zona = cfg.Zona_Waktu || 'WITA';
      var jamAwal = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0') + ' ' + zona;

      var sholat = b.sholat || {};
      var nextSholat = SholatEngine.hitungBerikutnya(sholat, now);
      var durTicker = cfg.Kecepatan_Running_Text === 'Cepat' ? '20s' : (cfg.Kecepatan_Running_Text === 'Lambat' ? '48s' : '32s');

      var pesanTicker = (b.runningText && b.runningText.length)
        ? b.runningText.map(function (t) { return esc(t.Isi_Pesan); }).join('<span class="ticker-sep">•</span>')
        : 'Selamat Datang di ' + esc(cfg.Nama_Instansi || 'SmartDisplay');

      var htmlSholatCard = '';
      if (cfg.Sholat_Aktif === 'TRUE' && sholat.waktu) {
        htmlSholatCard =
          '<section class="tv-card">' +
            '<div class="tv-card-head"><div class="tv-card-title">' + Ikon('mosque', 16) + ' JADWAL SHOLAT BERIKUTNYA</div></div>' +
            '<div class="tv-sholat-hero">' +
              '<div class="tv-sholat-next">' +
                (nextSholat ? (esc(nextSholat.nama.toUpperCase()) + ' • ' + esc(nextSholat.jam) + ' ' + esc(zona)) : 'JADWAL HARI INI') +
              '</div>' +
              '<div class="tv-sholat-strip">' +
                URUTAN_SHOLAT.map(function (nm) {
                  var isAct = nextSholat && nextSholat.nama === nm;
                  return '<div class="tv-sholat-box ' + (isAct ? 'active' : '') + '"><small>' + nm + '</small><b>' + esc(sholat.waktu[nm] || '--:--') + '</b></div>';
                }).join('') +
              '</div>' +
            '</div>' +
          '</section>';
      }

      var htmlPegawaiCard = '';
      if (cfg.Info_Pegawai_Aktif !== 'FALSE') {
        htmlPegawaiCard =
          '<section class="tv-card">' +
            '<div class="tv-card-head"><div class="tv-card-title">' + Ikon('users', 16) + ' INFO PEGAWAI &amp; LAYANAN</div></div>' +
            '<div class="tv-pegawai-grid">' +
              '<div class="tv-peg-item"><b style="color:#10B981">' + esc(cfg.Pegawai_Hadir || '0') + '</b><small>Hadir</small></div>' +
              '<div class="tv-peg-item"><b style="color:#F59E0B">' + esc(cfg.Pegawai_DL || '0') + '</b><small>DL</small></div>' +
              '<div class="tv-peg-item"><b style="color:#38BDF8">' + esc(cfg.Pegawai_Izin || '0') + '</b><small>Izin</small></div>' +
              '<div class="tv-peg-item"><b style="color:#EF4444">' + esc(cfg.Pegawai_Sakit || '0') + '</b><small>Sakit</small></div>' +
              '<div class="tv-peg-item"><b style="color:#E2E8F0">' + esc(cfg.Pegawai_TK || '0') + '</b><small>TK</small></div>' +
            '</div>' +
          '</section>';
      }

      var listJadwal = b.jadwal || [];
      var htmlJadwalRows = listJadwal.length
        ? listJadwal.map(function (j) {
            var rentang = esc(j.Waktu_Mulai) + (j.Waktu_Selesai && j.Waktu_Selesai !== j.Waktu_Mulai ? ' - ' + esc(j.Waktu_Selesai) : '');
            return (
              '<div class="tv-jadwal-row">' +
                '<span class="time-pill">' + rentang + '</span>' +
                '<div class="tv-jadwal-info"><b>' + esc(j.Nama_Kegiatan) + '</b><small>' + esc(j.Lokasi_Ruang || '') + '</small></div>' +
              '</div>'
            );
          }).join('')
        : '<div style="color:#94A3B8;font-size:13.5px;padding:12px 0">Belum ada jadwal kegiatan hari ini.</div>';

      root.innerHTML =
        '<div class="tv-screen">' +
          '<header class="tv-header">' +
            '<div class="tv-brand">' +
              '<div class="tv-logo-box">' +
                (cfg.URL_Logo ? '<img src="' + esc(cfg.URL_Logo) + '" alt="Logo Instansi">' : Ikon('building', 26)) +
              '</div>' +
              '<div class="tv-brand-txt">' +
                '<div class="tv-eyebrow">' + esc(cfg.Subjudul_Instansi || 'INSTANSI') + '</div>' +
                '<h1 class="tv-title">' + esc(cfg.Nama_Instansi || 'SMARTDISPLAY') + '</h1>' +
                '<div class="tv-sub-row">' +
                  '<span class="tv-sub">' + esc(cfg.Label_Display || 'LAYAR INFORMASI DIGITAL') + '</span>' +
                  '<span class="pill-live ' + (API.putus ? 'offline' : '') + '">' +
                    (API.isDemo() ? 'MODE DEMO' : (API.putus ? 'OFFLINE CACHE' : 'ONLINE - LIVE')) +
                  '</span>' +
                '</div>' +
              '</div>' +
            '</div>' +
            '<div class="tv-clock-wrap">' +
              '<div>' +
                '<div id="tvClock" class="tv-clock">' + esc(jamAwal) + '</div>' +
                '<div class="tv-date"><span id="tvDateTxt">' + esc(formatTanggalIndo(now)) + '</span> <span style="color:#38BDF8">' + Ikon('refresh', 14) + '</span></div>' +
              '</div>' +
              '<div class="tv-quick-actions">' +
                '<button type="button" class="tv-icon-btn" id="btnTvFull" aria-label="Layar Penuh" title="Layar Penuh">' + Ikon('maximize', 18) + '</button>' +
                '<a class="tv-icon-btn" href="#/admin/dashboard" aria-label="Panel Admin" title="Panel Admin">' + Ikon('sliders', 18) + '</a>' +
              '</div>' +
            '</div>' +
          '</header>' +

          '<main class="tv-main">' +
            '<section class="tv-card">' +
              '<div class="tv-card-head">' +
                '<div class="tv-card-title">' + Ikon('image', 16) + ' DOKUMENTASI KEGIATAN &amp; INFORMASI PUBLIK</div>' +
                '<div class="tv-card-meta" id="tvSlideMeta">SLIDE ' + (slides.length ? (this.slideIdx + 1) + ' OF ' + slides.length : '0 OF 0') + ' • LIVE DISPLAY</div>' +
              '</div>' +
              '<div class="tv-stage-body" id="tvStageBody"></div>' +
              '<div class="tv-dots" id="tvDots"></div>' +
            '</section>' +

            '<aside class="tv-side">' +
              htmlSholatCard +
              htmlPegawaiCard +
              '<section class="tv-card tv-jadwal-card">' +
                '<div class="tv-card-head"><div class="tv-card-title">' + Ikon('calendar', 16) + ' JADWAL KEGIATAN HARI INI</div></div>' +
                '<div class="tv-jadwal-list">' + htmlJadwalRows + '</div>' +
              '</section>' +
            '</aside>' +
          '</main>' +

          '<footer class="tv-ticker" style="--ticker-dur:' + durTicker + '">' +
            '<span class="ticker-badge">' + Ikon('megaphone', 14) + ' INFO TERKINI</span>' +
            '<div class="ticker-track-wrap"><div class="ticker-track">' + pesanTicker + '<span class="ticker-sep">•</span>' + pesanTicker + '</div></div>' +
          '</footer>' +
        '</div>';

      var btnFull = document.getElementById('btnTvFull');
      if (btnFull) {
        btnFull.onclick = function () {
          if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
            document.documentElement.requestFullscreen().catch(function () {});
          } else if (document.exitFullscreen) {
            document.exitFullscreen().catch(function () {});
          }
        };
      }

      this.renderSlideAktif();
    },
    renderSlideAktif: function () {
      var self = this;
      var stage = document.getElementById('tvStageBody');
      var dots = document.getElementById('tvDots');
      var meta = document.getElementById('tvSlideMeta');
      if (!stage) return;

      var slides = (this.bundle && this.bundle.playlist) || [];
      if (!slides.length) {
        stage.innerHTML =
          '<div class="tv-slide-text">' +
            '<span class="tv-slide-badge">SMARTDISPLAY</span>' +
            '<h2>Selamat Datang</h2>' +
            '<p>Tambahkan poster, video, atau pengumuman melalui Panel Admin SmartDisplay.</p>' +
          '</div>';
        if (dots) dots.innerHTML = '';
        return;
      }

      if (this.slideIdx >= slides.length || this.slideIdx < 0) this.slideIdx = 0;
      var s = slides[this.slideIdx];
      if (meta) meta.textContent = 'SLIDE ' + (this.slideIdx + 1) + ' OF ' + slides.length + ' • LIVE DISPLAY';

      var mediaHtml = '';
      if (s.Tipe_Media === 'Video_YouTube') {
        var ytId = ekstrakYoutubeId(s.URL_Media);
        mediaHtml = ytId
          ? '<iframe class="tv-slide-iframe" src="https://www.youtube.com/embed/' + encodeURIComponent(ytId) + '?autoplay=1&mute=1&controls=0&loop=1&playlist=' + encodeURIComponent(ytId) + '&rel=0" allow="autoplay; encrypted-media" allowfullscreen title="' + esc(s.Judul) + '"></iframe>'
          : '<div class="tv-slide-text"><h2>' + esc(s.Judul) + '</h2><p>ID Video YouTube tidak valid.</p></div>';
      } else if (s.Tipe_Media === 'Video_Drive') {
        var drvId = ekstrakDriveId(s.URL_Media);
        mediaHtml = drvId
          ? '<iframe class="tv-slide-iframe" src="https://drive.google.com/file/d/' + encodeURIComponent(drvId) + '/preview" allow="autoplay" title="' + esc(s.Judul) + '"></iframe>'
          : '<video class="tv-slide-media" src="' + esc(s.URL_Media) + '" autoplay muted loop playsinline></video>';
      } else if (s.Tipe_Media === 'Pengumuman_Teks') {
        mediaHtml =
          '<div class="tv-slide-text">' +
            '<span class="tv-slide-badge">PENGUMUMAN RESMI</span>' +
            '<h2>' + esc(s.Judul) + '</h2>' +
            '<p>' + esc(s.URL_Media) + '</p>' +
          '</div>';
      } else {
        mediaHtml = '<img class="tv-slide-media" src="' + esc(normalisasiUrlGambar(s.URL_Media)) + '" alt="' + esc(s.Judul) + '">';
      }

      var captionTeks = s.Caption || s.Judul;
      stage.innerHTML =
        mediaHtml +
        (slides.length > 1
          ? '<button type="button" class="tv-nav-arrow prev" id="tvPrev" aria-label="Slide Sebelumnya">' + Ikon('chevLeft', 20) + '</button>' +
            '<button type="button" class="tv-nav-arrow next" id="tvNext" aria-label="Slide Berikutnya">' + Ikon('chevRight', 20) + '</button>'
          : '') +
        (captionTeks
          ? '<div class="tv-caption-bar">' + Ikon('fileText', 16) + ' <span>' + esc(captionTeks) + '</span></div>'
          : '');

      if (dots) {
        dots.innerHTML = slides.map(function (_, i) {
          return '<button type="button" class="tv-dot ' + (i === self.slideIdx ? 'on' : '') + '" data-idx="' + i + '" aria-label="Slide ' + (i + 1) + '"></button>';
        }).join('');
        dots.onclick = function (e) {
          var b = e.target.closest('button[data-idx]');
          if (!b) return;
          self.slideIdx = parseInt(b.getAttribute('data-idx'), 10) || 0;
          self.renderSlideAktif();
        };
      }

      var bp = document.getElementById('tvPrev');
      var bn = document.getElementById('tvNext');
      if (bp) bp.onclick = function () { self.slideIdx = (self.slideIdx - 1 + slides.length) % slides.length; self.renderSlideAktif(); };
      if (bn) bn.onclick = function () { self.slideIdx = (self.slideIdx + 1) % slides.length; self.renderSlideAktif(); };

      this.jadwalkanSlideBerikut();
    },
    jadwalkanSlideBerikut: function () {
      var self = this;
      clearTimeout(this.slideTimer);
      if (this.dijedaSholat) return;
      var slides = (this.bundle && this.bundle.playlist) || [];
      if (slides.length <= 1) return;
      var cur = slides[this.slideIdx] || {};
      var dur = Math.max(4, parseInt(cur.Durasi_Detik || '12', 10) || 12);
      this.slideTimer = setTimeout(function () {
        self.slideIdx = (self.slideIdx + 1) % slides.length;
        self.renderSlideAktif();
      }, dur * 1000);
    }
  };

  /* ============================================================================
     2. HALAMAN LOGIN ADMIN (1 PANGGILAN _sesudah MENUJU DASHBOARD)
     ============================================================================ */
  function renderLogin(root) {
    API.hangatkan('admin');
    var demo = API.isDemo();
    root.innerHTML =
      '<div class="login-page">' +
        '<div class="login-card">' +
          '<div class="login-icon-badge">' + Ikon('building', 26) + '</div>' +
          '<h1>SmartDisplay</h1>' +
          '<p class="login-sub">Panel Pengelolaan Digital Signage</p>' +
          (demo
            ? '<div class="login-demo-banner"><b>Mode Pratinjau Interaktif:</b> Backend GAS belum dihubungkan di <code>js/config.js</code>. Klik tombol masuk untuk mencoba seluruh fitur secara langsung.</div>'
            : '') +
          '<form id="formLogin" novalidate>' +
            '<div class="login-field">' +
              '<label for="inUser">Username / Admin ID</label>' +
              '<div class="login-input-wrap">' +
                Ikon('user', 18) +
                '<input id="inUser" name="username" type="text" placeholder="Masukkan ID Admin" value="' + (demo ? 'admin' : '') + '" autocomplete="username" required>' +
              '</div>' +
              '<div class="field-err" id="errUser" hidden></div>' +
            '</div>' +
            '<div class="login-field">' +
              '<label for="inPass">Password / PIN</label>' +
              '<div class="login-input-wrap">' +
                Ikon('lock', 18) +
                '<input id="inPass" name="password" type="password" placeholder="Masukkan kata sandi / PIN" value="' + (demo ? 'pratinjau' : '') + '" autocomplete="current-password" required>' +
                '<button type="button" class="login-eye-btn" id="btnToggleEye" aria-label="Tampilkan kata sandi">' + Ikon('eye', 18) + '</button>' +
              '</div>' +
              '<div class="field-err" id="errPass" hidden></div>' +
            '</div>' +
            '<button type="submit" class="login-submit" id="btnSubmitLogin">Masuk ke Panel Admin</button>' +
          '</form>' +
          '<div class="login-foot">' +
            '<a class="login-tv-link" href="#/tv">Buka Layar TV Publik ↗</a>' +
          '</div>' +
        '</div>' +
      '</div>';

    var inpPass = document.getElementById('inPass');
    var btnEye = document.getElementById('btnToggleEye');
    btnEye.onclick = function () {
      var open = inpPass.type === 'text';
      inpPass.type = open ? 'password' : 'text';
      btnEye.innerHTML = Ikon(open ? 'eye' : 'eyeOff', 18);
    };

    document.getElementById('formLogin').onsubmit = function (e) {
      e.preventDefault();
      var u = document.getElementById('inUser').value.trim();
      var p = inpPass.value;
      var errU = document.getElementById('errUser');
      var errP = document.getElementById('errPass');
      errU.hidden = true;
      errP.hidden = true;

      if (!u) { errU.textContent = 'Username wajib diisi.'; errU.hidden = false; return; }
      if (!p) { errP.textContent = 'Password / PIN wajib diisi.'; errP.hidden = false; return; }

      var btn = document.getElementById('btnSubmitLogin');
      btn.disabled = true;
      btn.textContent = 'Memverifikasi…';

      Data.hapusSemua();
      var daftarSesudah = [['auth.boot', {}]].concat(HalamanAdmin.dashboard.muat({}));

      T('auth.login', { username: u, password: p }, { lengkap: true, sesudah: daftarSesudah })
        .then(function (res) {
          Sesi.simpan(res.data.token, res.data.me);
          var bootRes = res.sesudah && res.sesudah[0];
          var dashRes = res.sesudah && res.sesudah[1];
          if (bootRes && bootRes.ok) Sesi.terapkanBoot(bootRes.data);
          if (dashRes && dashRes.ok) Data.isiLangsung('dash.data', {}, dashRes.data);
          Toast.tampil('Selamat datang di Panel Admin SmartDisplay.', 'ok');
          AppRouter.ke('#/admin/dashboard');
        })
        .catch(function (err) {
          btn.disabled = false;
          btn.textContent = 'Masuk ke Panel Admin';
          errP.textContent = err.message || 'Gagal masuk. Periksa kembali kredensial Anda.';
          errP.hidden = false;
        });
    };
  }

  /* ============================================================================
     3. MODAL DIALOG HELPER
     ============================================================================ */
  var Modal = {
    buka: function (judul, ikonNama, bodyHtml, onMount) {
      var root = document.getElementById('modalRoot');
      root.hidden = false;
      root.innerHTML =
        '<div class="modal-box" role="dialog" aria-modal="true" aria-label="' + esc(judul) + '">' +
          '<div class="modal-head">' +
            '<h3>' + Ikon(ikonNama || 'edit', 19) + ' ' + esc(judul) + '</h3>' +
            '<button type="button" class="act-btn" id="btnCloseModal" aria-label="Tutup dialog">' + Ikon('close', 19) + '</button>' +
          '</div>' +
          '<div id="modalBody">' + bodyHtml + '</div>' +
        '</div>';
      document.getElementById('btnCloseModal').onclick = function () { Modal.tutup(); };
      root.onclick = function (e) { if (e.target === root) Modal.tutup(); };
      if (onMount) onMount(document.getElementById('modalBody'));
    },
    tutup: function () {
      var root = document.getElementById('modalRoot');
      if (root) {
        root.hidden = true;
        root.innerHTML = '';
      }
    }
  };

  /* ============================================================================
     4. HALAMAN-HALAMAN ADMIN PORTAL (DENGAN muat(q) IDENTIK UNTUK PREFETCH)
     ============================================================================ */
  var HST = {
    playlist: { cari: '', status: 'Semua', tipe: 'Semua' },
    jadwal: { tab: 'jadwal', cari: '', dari: '', sampai: '' }
  };

  function gambarDonutSvg(distribusi) {
    var warna = ['#1E4E8C', '#38BDF8', '#10B981', '#F59E0B'];
    var total = distribusi.reduce(function (s, x) { return s + (Number(x.jumlah) || 0); }, 0);
    var r = 60, c = 2 * Math.PI * r, acc = 0;
    var arcs = total > 0
      ? distribusi.map(function (x, i) {
          var v = Number(x.jumlah) || 0;
          if (!v) return '';
          var len = (v / total) * c;
          var seg = '<circle cx="80" cy="80" r="' + r + '" fill="none" stroke="' + warna[i % warna.length] + '" stroke-width="20" stroke-dasharray="' + len.toFixed(2) + ' ' + c.toFixed(2) + '" stroke-dashoffset="' + (-acc).toFixed(2) + '"/>';
          acc += len;
          return seg;
        }).join('')
      : '<circle cx="80" cy="80" r="' + r + '" fill="none" stroke="#223454" stroke-width="20"/>';

    var legend = distribusi.map(function (x, i) {
      var pct = total > 0 ? Math.round((x.jumlah / total) * 100) : 0;
      return (
        '<div class="legend-row">' +
          '<span><i class="legend-dot" style="background:' + warna[i % warna.length] + '"></i>' + esc(x.label) + '</span>' +
          '<b class="mono">' + x.jumlah + ' (' + pct + '%)</b>' +
        '</div>'
      );
    }).join('');

    return (
      '<div class="donut-layout">' +
        '<svg width="160" height="160" viewBox="0 0 160 160" role="img" aria-label="Grafik Distribusi Tipe Konten">' +
          '<g transform="rotate(-90 80 80)">' + arcs + '</g>' +
          '<text x="80" y="76" text-anchor="middle" fill="currentColor" font-size="24" font-weight="800">' + total + '</text>' +
          '<text x="80" y="96" text-anchor="middle" fill="#94A3B8" font-size="11">Item Aktif</text>' +
        '</svg>' +
        '<div class="donut-legend">' + legend + '</div>' +
      '</div>'
    );
  }

  function gambarBarSvg(mingguan) {
    var maks = Math.max(1, Math.max.apply(null, mingguan.map(function (m) { return m.jumlah; })));
    var idxMaks = 0;
    mingguan.forEach(function (m, i) { if (m.jumlah >= mingguan[idxMaks].jumlah) idxMaks = i; });

    var bars = mingguan.map(function (m, i) {
      var h = Math.max(12, Math.round((m.jumlah / maks) * 118));
      var x = 36 + i * 98;
      var y = 142 - h;
      var fill = i === idxMaks ? '#F59E0B' : '#38BDF8';
      return (
        '<g>' +
          '<rect x="' + x + '" y="' + y + '" width="44" height="' + h + '" rx="7" fill="' + fill + '"/>' +
          '<text x="' + (x + 22) + '" y="' + (y - 7) + '" text-anchor="middle" fill="currentColor" font-size="12" font-weight="700">' + m.jumlah + '</text>' +
          '<text x="' + (x + 22) + '" y="166" text-anchor="middle" fill="' + (i === idxMaks ? '#F59E0B' : '#94A3B8') + '" font-size="12" font-weight="600">' + esc(m.label) + '</text>' +
        '</g>'
      );
    }).join('');

    return (
      '<svg width="100%" height="180" viewBox="0 0 430 180" role="img" aria-label="Grafik Jumlah Kegiatan per Minggu">' +
        '<line x1="16" y1="142" x2="414" y2="142" stroke="rgba(148,163,184,0.22)" stroke-width="1"/>' +
        bars +
      '</svg>'
    );
  }

  var HalamanAdmin = {
    /* ---------- 4A. DASHBOARD ---------- */
    dashboard: {
      judul: 'Dashboard SmartDisplay',
      muat: function () { return [['dash.data', {}]]; },
      render: function (ctx) {
        return Q('dash.data', {}).then(function (d) {
          if (ctx.basi()) return;
          var kpi = d.kpi || {};
          var nextS = SholatEngine.hitungBerikutnya(d.sholat, new Date());
          var agendaHtml = (d.agendaHariIni && d.agendaHariIni.length)
            ? d.agendaHariIni.map(function (j) {
                return (
                  '<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 0;border-bottom:1px solid var(--adm-border);flex-wrap:wrap">' +
                    '<div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap">' +
                      '<span class="time-pill">' + esc(j.Waktu_Mulai) + ' - ' + esc(j.Waktu_Selesai) + '</span>' +
                      '<b>' + esc(j.Nama_Kegiatan) + '</b>' +
                    '</div>' +
                    '<span style="font-size:13px;color:var(--adm-muted)">' + esc(j.Lokasi_Ruang) + '</span>' +
                  '</div>'
                );
              }).join('')
            : '<div class="empty-state"><b>Belum ada agenda tayang hari ini</b><span>Tambahkan agenda melalui menu Jadwal &amp; Teks.</span></div>';

          ctx.el.innerHTML =
            '<div class="kpi-grid">' +
              '<div class="kpi-card">' +
                '<div class="kpi-top"><span class="kpi-label">Konten Tayang Aktif</span><span class="kpi-ic emerald">' + Ikon('play', 18) + '</span></div>' +
                '<div class="kpi-bottom"><span class="kpi-val">' + (kpi.kontenAktif || 0) + '</span><span class="pill-live">Total ' + (kpi.totalKonten || 0) + ' item</span></div>' +
              '</div>' +
              '<div class="kpi-card">' +
                '<div class="kpi-top"><span class="kpi-label">Jadwal Kegiatan Hari Ini</span><span class="kpi-ic cyan">' + Ikon('calendar', 18) + '</span></div>' +
                '<div class="kpi-bottom"><span class="kpi-val">' + (kpi.jadwalHariIni || 0) + '</span><a href="#/admin/jadwal" style="font-size:12.5px;color:var(--cyan)">Agenda terdaftar →</a></div>' +
              '</div>' +
              '<div class="kpi-card">' +
                '<div class="kpi-top"><span class="kpi-label">Status Pengingat Sholat</span><span class="kpi-ic amber">' + Ikon('mosque', 18) + '</span></div>' +
                '<div class="kpi-bottom">' +
                  '<span class="kpi-val" style="font-family:var(--f-head);font-size:22px;color:' + (kpi.sholatAktif ? 'var(--emerald)' : 'var(--adm-muted)') + '">' + (kpi.sholatAktif ? 'Aktif' : 'Nonaktif') + '</span>' +
                  '<label class="switch-wrap" title="Aktifkan/Nonaktifkan Pengingat Sholat"><span class="switch"><input type="checkbox" id="chkDashSholat" ' + (kpi.sholatAktif ? 'checked' : '') + '><span class="switch-slider"></span></span></label>' +
                '</div>' +
              '</div>' +
              '<div class="kpi-card">' +
                '<div class="kpi-top"><span class="kpi-label">Waktu Sholat Berikutnya</span><span class="kpi-ic amber">' + Ikon('clock', 18) + '</span></div>' +
                '<div class="kpi-bottom">' +
                  '<span class="kpi-val" style="font-size:21px;color:var(--amber)">' + (nextS ? esc(nextS.nama + ' ' + nextS.jam) : '--:--') + '</span>' +
                  '<span style="font-size:12.5px;color:var(--adm-muted)">' + esc((d.sholat && d.sholat.kotaNama) || '') + '</span>' +
                '</div>' +
              '</div>' +
            '</div>' +

            '<div class="charts-grid">' +
              '<div class="card">' +
                '<div class="chart-head"><div><h3>Distribusi Tipe Konten</h3><small>Proporsi media aktif pada playlist TV</small></div><span class="chip-meta">Aktif: ' + (kpi.kontenAktif || 0) + '</span></div>' +
                gambarDonutSvg(d.distribusiTipe || []) +
              '</div>' +
              '<div class="card">' +
                '<div class="chart-head"><div><h3>Jumlah Kegiatan per Minggu</h3><small>Statistik agenda instansi bulan berjalan</small></div><span class="chip-meta">' + esc(d.bulanLabel || '') + '</span></div>' +
                gambarBarSvg(d.kegiatanMingguan || []) +
              '</div>' +
            '</div>' +

            '<div class="card">' +
              '<div class="chart-head" style="margin-bottom:6px"><div><h3>Agenda Tayang Hari Ini</h3><small>Daftar kegiatan yang ditampilkan pada sidebar TV Lobi Utama</small></div><a href="#/admin/jadwal" style="font-size:13.5px;font-weight:600;color:var(--cyan)">Kelola Jadwal →</a></div>' +
              agendaHtml +
            '</div>';

          var chk = ctx.el.querySelector('#chkDashSholat');
          if (chk) {
            chk.onchange = function () {
              T('pengaturan.toggleSholat', { aktif: chk.checked }, {
                sesudah: [['dash.data', {}], ['pengaturan.get', {}], ['display.bundle', {}]]
              }).then(function () {
                Toast.tampil('Pengingat waktu sholat ' + (chk.checked ? 'diaktifkan.' : 'dinonaktifkan.'), 'ok');
                AppRouter.muatUlang();
              }).catch(function (er) {
                chk.checked = !chk.checked;
                Toast.tampil(er.message, 'err');
              });
            };
          }
        });
      }
    },

    /* ---------- 4B. PLAYLIST KONTEN ---------- */
    playlist: {
      judul: 'Manajemen Playlist Konten',
      muat: function () { return [['playlist.list', {}]]; },
      render: function (ctx) {
        return Q('playlist.list', {}).then(function (d) {
          if (ctx.basi()) return;
          var items = (d && d.items) || [];
          var st = HST.playlist;

          function terfilter() {
            var q = st.cari.toLowerCase();
            return items.filter(function (r) {
              if (st.status !== 'Semua' && r.Status_Hitung !== st.status) return false;
              if (st.tipe !== 'Semua' && r.Tipe_Media !== st.tipe) return false;
              if (q && (String(r.Judul).toLowerCase().indexOf(q) < 0 && String(r.Caption).toLowerCase().indexOf(q) < 0)) return false;
              return true;
            });
          }

          function gambarTabel() {
            var list = terfilter();
            var tb = ctx.el.querySelector('#tbodyPlaylist');
            if (!tb) return;
            if (!list.length) {
              tb.innerHTML = '<tr><td colspan="7"><div class="empty-state"><b>Belum ada konten yang cocok</b><span>Klik "+ Tambah Konten" untuk mengunggah poster, video, atau pengumuman.</span></div></td></tr>';
              return;
            }
            tb.innerHTML = list.map(function (r) {
              var clsBadge = r.Status_Hitung === 'Aktif' ? 'aktif' : (r.Status_Hitung === 'Terjadwal' ? 'terjadwal' : 'nonaktif');
              var thumb = r.Tipe_Media === 'Gambar' && r.URL_Media
                ? '<img src="' + esc(normalisasiUrlGambar(r.URL_Media)) + '" alt="' + esc(r.Judul) + '" loading="lazy">'
                : Ikon(r.Tipe_Media === 'Video_YouTube' ? 'youtube' : (r.Tipe_Media === 'Pengumuman_Teks' ? 'fileText' : 'play'), 20);
              var periode = (r.Tgl_Mulai ? formatTglPendek(r.Tgl_Mulai) : 'Mulai sekarang') + ' – ' + (r.Tgl_Selesai ? formatTglPendek(r.Tgl_Selesai) : 'Selamanya');

              return (
                '<tr data-id="' + esc(r.ID_Konten) + '">' +
                  '<td><div class="thumb-cell">' + thumb + '</div></td>' +
                  '<td><b style="display:block">' + esc(r.Judul) + '</b><small style="color:var(--adm-muted)">' + esc(r.Caption || r.Tipe_Media.replace('_', ' ')) + '</small></td>' +
                  '<td><span class="chip-meta">' + esc(r.Tipe_Media.replace('_', ' ')) + '</span></td>' +
                  '<td class="mono">' + esc(r.Durasi_Detik) + ' dtk</td>' +
                  '<td style="font-size:13px">' + esc(periode) + '</td>' +
                  '<td>' +
                    '<div style="display:flex;align-items:center;gap:10px">' +
                      '<span class="badge ' + clsBadge + '">' + esc(r.Status_Hitung) + '</span>' +
                      '<label class="switch-wrap"><span class="switch"><input type="checkbox" data-act="toggle" ' + (r.Status_Aktif === 'TRUE' ? 'checked' : '') + ' aria-label="Status tayang ' + esc(r.Judul) + '"><span class="switch-slider"></span></span></label>' +
                    '</div>' +
                  '</td>' +
                  '<td>' +
                    '<div class="row-actions">' +
                      '<button type="button" class="act-btn" data-act="edit" aria-label="Edit ' + esc(r.Judul) + '">' + Ikon('edit', 17) + '</button>' +
                      '<button type="button" class="act-btn del" data-act="del" aria-label="Hapus ' + esc(r.Judul) + '">' + Ikon('trash', 17) + '</button>' +
                    '</div>' +
                  '</td>' +
                '</tr>'
              );
            }).join('');
          }

          ctx.el.innerHTML =
            '<div class="page-head">' +
              '<div><h1>Manajemen Playlist Konten</h1><p>Kelola poster gambar, video YouTube/Drive, dan pengumuman yang tayang pada layar TV lobi.</p></div>' +
            '</div>' +
            '<div class="toolbar">' +
              '<div class="toolbar-group">' +
                '<div class="input-search">' + Ikon('search', 17) + '<input class="inp" id="inpCariKonten" placeholder="Cari judul atau keterangan…" value="' + esc(st.cari) + '"></div>' +
                '<select class="sel" id="selStatusKonten" aria-label="Filter Status">' +
                  ['Semua', 'Aktif', 'Terjadwal', 'Nonaktif', 'Kadaluarsa'].map(function (x) {
                    return '<option value="' + x + '" ' + (st.status === x ? 'selected' : '') + '>Status: ' + x + '</option>';
                  }).join('') +
                '</select>' +
                '<select class="sel" id="selTipeKonten" aria-label="Filter Tipe Media">' +
                  [['Semua', 'Semua Media'], ['Gambar', 'Gambar'], ['Video_YouTube', 'Video YouTube'], ['Video_Drive', 'Video Drive'], ['Pengumuman_Teks', 'Pengumuman Teks']].map(function (x) {
                    return '<option value="' + x[0] + '" ' + (st.tipe === x[0] ? 'selected' : '') + '>' + x[1] + '</option>';
                  }).join('') +
                '</select>' +
              '</div>' +
              '<div style="display:flex;flex-wrap:wrap;gap:8px">' +
                '<button type="button" class="btn" id="btnExcelKonten">' + Ikon('download', 16) + ' Unduh Excel</button>' +
                '<button type="button" class="btn" id="btnPdfKonten">' + Ikon('printer', 16) + ' Cetak PDF</button>' +
                '<button type="button" class="btn btn-primary" id="btnTambahKonten">' + Ikon('plus', 17) + ' Tambah Konten</button>' +
              '</div>' +
            '</div>' +
            '<div class="table-wrap">' +
              '<table class="data-table">' +
                '<thead><tr><th>Media</th><th>Judul &amp; Caption</th><th>Tipe</th><th>Durasi</th><th>Periode Tayang</th><th>Status Tayang</th><th style="text-align:right">Aksi</th></tr></thead>' +
                '<tbody id="tbodyPlaylist"></tbody>' +
              '</table>' +
            '</div>';

          gambarTabel();

          ctx.el.querySelector('#inpCariKonten').oninput = function (e) { st.cari = e.target.value; gambarTabel(); };
          ctx.el.querySelector('#selStatusKonten').onchange = function (e) { st.status = e.target.value; gambarTabel(); };
          ctx.el.querySelector('#selTipeKonten').onchange = function (e) { st.tipe = e.target.value; gambarTabel(); };
          ctx.el.querySelector('#btnTambahKonten').onclick = function () { bukaModalKonten(null, d.hariIni); };

          ctx.el.querySelector('#btnExcelKonten').onclick = function () {
            var rows = terfilter().map(function (r) {
              return [r.ID_Konten, r.Judul, r.Tipe_Media, r.Durasi_Detik + ' dtk', r.Tgl_Mulai || '-', r.Tgl_Selesai || '-', r.Status_Hitung];
            });
            unduhExcel('Laporan_Playlist_SmartDisplay', 'Rekap Playlist Konten SmartDisplay', ['ID', 'Judul', 'Tipe Media', 'Durasi', 'Tgl Mulai', 'Tgl Selesai', 'Status'], rows);
          };
          ctx.el.querySelector('#btnPdfKonten').onclick = function () {
            var rows = terfilter().map(function (r) {
              return [r.ID_Konten, r.Judul, r.Tipe_Media, r.Durasi_Detik + ' dtk', (r.Tgl_Mulai || '-') + ' s/d ' + (r.Tgl_Selesai || '-'), r.Status_Hitung];
            });
            cetakPdfLaporan('Laporan Playlist Konten SmartDisplay', 'Daftar media tayang digital signage', ['ID', 'Judul', 'Tipe Media', 'Durasi', 'Periode Tayang', 'Status'], rows);
          };

          ctx.el.querySelector('#tbodyPlaylist').onclick = function (e) {
            var tr = e.target.closest('tr[data-id]');
            if (!tr) return;
            var id = tr.getAttribute('data-id');
            var item = items.find(function (x) { return x.ID_Konten === id; });
            if (!item) return;

            var btn = e.target.closest('button[data-act]');
            if (btn && btn.getAttribute('data-act') === 'edit') {
              bukaModalKonten(item, d.hariIni);
            } else if (btn && btn.getAttribute('data-act') === 'del') {
              if (!confirm('Hapus konten "' + item.Judul + '" dari playlist?')) return;
              T('playlist.delete', { ID_Konten: id }, {
                sesudah: [['playlist.list', {}], ['dash.data', {}], ['display.bundle', {}]]
              }).then(function () {
                Toast.tampil('Konten berhasil dihapus.', 'ok');
                AppRouter.muatUlang();
              }).catch(function (er) { Toast.tampil(er.message, 'err'); });
            }
          };

          ctx.el.querySelector('#tbodyPlaylist').onchange = function (e) {
            var cb = e.target.closest('input[data-act="toggle"]');
            if (!cb) return;
            var id = cb.closest('tr[data-id]').getAttribute('data-id');
            T('playlist.toggle', { ID_Konten: id, Status_Aktif: cb.checked ? 'TRUE' : 'FALSE' }, {
              sesudah: [['playlist.list', {}], ['dash.data', {}], ['display.bundle', {}]]
            }).then(function () {
              Toast.tampil('Status konten diperbarui.', 'ok');
              AppRouter.muatUlang();
            }).catch(function (er) {
              cb.checked = !cb.checked;
              Toast.tampil(er.message, 'err');
            });
          };
        });
      }
    },

    /* ---------- 4C. JADWAL KEGIATAN & RUNNING TEXT ---------- */
    jadwal: {
      judul: 'Jadwal Kegiatan & Running Text',
      muat: function () { return [['jadwal.list', {}], ['teks.list', {}]]; },
      render: function (ctx) {
        return Promise.all([Q('jadwal.list', {}), Q('teks.list', {})]).then(function (res) {
          if (ctx.basi()) return;
          var listJ = (res[0] && res[0].items) || [];
          var hariIni = (res[0] && res[0].hariIni) || '';
          var listT = (res[1] && res[1].items) || [];
          var st = HST.jadwal;

          function filterJadwal() {
            var q = st.cari.toLowerCase();
            return listJ.filter(function (j) {
              if (st.dari && j.Tanggal < st.dari) return false;
              if (st.sampai && j.Tanggal > st.sampai) return false;
              if (q && String(j.Nama_Kegiatan).toLowerCase().indexOf(q) < 0 && String(j.Lokasi_Ruang).toLowerCase().indexOf(q) < 0) return false;
              return true;
            });
          }

          var pesanAktif = listT
            .filter(function (t) { return t.Status_Aktif === 'TRUE'; })
            .map(function (t) { return esc(t.Isi_Pesan); })
            .join(' &nbsp; • &nbsp; ') || 'Belum ada pesan running text aktif.';

          ctx.el.innerHTML =
            '<div class="page-head">' +
              '<div><h1>Jadwal Kegiatan &amp; Running Text</h1><p>Kelola agenda harian instansi dan teks pengumuman berjalan untuk layar TV Lobby.</p></div>' +
              '<div class="seg-tabs">' +
                '<button type="button" class="seg-tab ' + (st.tab === 'jadwal' ? 'on' : '') + '" data-tab="jadwal">Jadwal Kegiatan</button>' +
                '<button type="button" class="seg-tab ' + (st.tab === 'teks' ? 'on' : '') + '" data-tab="teks">Running Text</button>' +
              '</div>' +
            '</div>' +

            '<div id="secJadwalTab" ' + (st.tab !== 'jadwal' ? 'hidden' : '') + '>' +
              '<div class="toolbar">' +
                '<div class="toolbar-group">' +
                  '<div class="input-search">' + Ikon('search', 17) + '<input class="inp" id="inpCariJadwal" placeholder="Cari nama kegiatan atau ruangan…" value="' + esc(st.cari) + '"></div>' +
                  '<input type="date" class="inp" id="inpDari" style="width:auto" value="' + esc(st.dari) + '" aria-label="Dari Tanggal">' +
                  '<input type="date" class="inp" id="inpSampai" style="width:auto" value="' + esc(st.sampai) + '" aria-label="Sampai Tanggal">' +
                '</div>' +
                '<div style="display:flex;flex-wrap:wrap;gap:8px">' +
                  '<button type="button" class="btn" id="btnExcelJadwal">' + Ikon('download', 16) + ' Unduh Excel</button>' +
                  '<button type="button" class="btn" id="btnPdfJadwal">' + Ikon('printer', 16) + ' Cetak PDF</button>' +
                  '<button type="button" class="btn btn-primary" id="btnTambahJadwal">' + Ikon('plus', 17) + ' Tambah Jadwal</button>' +
                '</div>' +
              '</div>' +
              '<div class="table-wrap" style="margin-bottom:22px">' +
                '<table class="data-table">' +
                  '<thead><tr><th>Tanggal</th><th>Jam</th><th>Nama Kegiatan</th><th>Lokasi / Ruang</th><th>Status Tampil</th><th style="text-align:right">Aksi</th></tr></thead>' +
                  '<tbody id="tbodyJadwal"></tbody>' +
                '</table>' +
              '</div>' +
            '</div>' +

            '<div class="card">' +
              '<div class="chart-head" style="margin-bottom:4px">' +
                '<div><h3 style="display:flex;align-items:center;gap:9px"><span style="color:var(--amber)">' + Ikon('megaphone', 18) + '</span> Live Preview &amp; Antrean Running Text</h3><small>Simulasi tampilan bar pengumuman berjalan pada TV Lobby 16:9</small></div>' +
                '<button type="button" class="btn btn-primary btn-sm" id="btnTambahTeks">' + Ikon('plus', 16) + ' Tambah Pesan</button>' +
              '</div>' +
              '<div class="ticker-preview-bar">' +
                '<span class="ticker-preview-label">INFO TERKINI</span>' +
                '<div class="ticker-preview-scroll">' + pesanAktif + '</div>' +
              '</div>' +
              '<div class="teks-queue-list" id="listRunningText">' +
                (listT.length
                  ? listT.map(function (t, idx) {
                      return (
                        '<div class="teks-queue-item" data-tid="' + esc(t.ID_Teks) + '">' +
                          '<span class="teks-num">' + (idx + 1) + '</span>' +
                          '<div>' + esc(t.Isi_Pesan) + '</div>' +
                          '<div style="display:flex;align-items:center;gap:6px">' +
                            '<label class="switch-wrap"><span class="switch"><input type="checkbox" data-tact="toggle" ' + (t.Status_Aktif === 'TRUE' ? 'checked' : '') + ' aria-label="Aktifkan pesan"><span class="switch-slider"></span></span></label>' +
                            '<button type="button" class="act-btn" data-tact="edit" aria-label="Edit pesan">' + Ikon('edit', 16) + '</button>' +
                            '<button type="button" class="act-btn del" data-tact="del" aria-label="Hapus pesan">' + Ikon('trash', 16) + '</button>' +
                          '</div>' +
                        '</div>'
                      );
                    }).join('')
                  : '<div class="empty-state"><b>Belum ada pesan running text</b><span>Tambahkan pengumuman singkat untuk ditampilkan di bagian bawah TV.</span></div>') +
              '</div>' +
            '</div>';

          function gambarBarisJadwal() {
            var tb = ctx.el.querySelector('#tbodyJadwal');
            if (!tb) return;
            var rows = filterJadwal();
            if (!rows.length) {
              tb.innerHTML = '<tr><td colspan="6"><div class="empty-state"><b>Belum ada jadwal kegiatan</b><span>Klik "+ Tambah Jadwal" untuk menambahkan agenda baru.</span></div></td></tr>';
              return;
            }
            tb.innerHTML = rows.map(function (j) {
              return (
                '<tr data-jid="' + esc(j.ID_Jadwal) + '">' +
                  '<td>' + esc(formatTglPendek(j.Tanggal)) + '</td>' +
                  '<td><span class="time-pill">' + esc(j.Waktu_Mulai) + ' - ' + esc(j.Waktu_Selesai) + '</span></td>' +
                  '<td><b>' + esc(j.Nama_Kegiatan) + '</b>' + (j.Keterangan ? '<small style="display:block;color:var(--adm-muted)">' + esc(j.Keterangan) + '</small>' : '') + '</td>' +
                  '<td>' + esc(j.Lokasi_Ruang) + '</td>' +
                  '<td><label class="switch-wrap"><span class="switch"><input type="checkbox" data-jact="toggle" ' + (j.Status_Tampil === 'TRUE' ? 'checked' : '') + ' aria-label="Tampilkan jadwal"><span class="switch-slider"></span></span></label></td>' +
                  '<td><div class="row-actions">' +
                    '<button type="button" class="act-btn" data-jact="edit" aria-label="Edit jadwal">' + Ikon('edit', 17) + '</button>' +
                    '<button type="button" class="act-btn del" data-jact="del" aria-label="Hapus jadwal">' + Ikon('trash', 17) + '</button>' +
                  '</div></td>' +
                '</tr>'
              );
            }).join('');
          }

          gambarBarisJadwal();

          ctx.el.querySelectorAll('.seg-tab').forEach(function (b) {
            b.onclick = function () {
              st.tab = b.getAttribute('data-tab');
              AppRouter.muatUlang();
            };
          });

          var elCari = ctx.el.querySelector('#inpCariJadwal');
          if (elCari) elCari.oninput = function (e) { st.cari = e.target.value; gambarBarisJadwal(); };
          var elDari = ctx.el.querySelector('#inpDari');
          if (elDari) elDari.onchange = function (e) { st.dari = e.target.value; gambarBarisJadwal(); };
          var elSampai = ctx.el.querySelector('#inpSampai');
          if (elSampai) elSampai.onchange = function (e) { st.sampai = e.target.value; gambarBarisJadwal(); };

          ctx.el.querySelector('#btnTambahJadwal').onclick = function () { bukaModalJadwal(null, hariIni); };
          ctx.el.querySelector('#btnTambahTeks').onclick = function () { bukaModalTeks(null, listT.length + 1); };

          ctx.el.querySelector('#btnExcelJadwal').onclick = function () {
            var rows = filterJadwal().map(function (j) {
              return [j.ID_Jadwal, j.Tanggal, j.Waktu_Mulai + ' - ' + j.Waktu_Selesai, j.Nama_Kegiatan, j.Lokasi_Ruang, j.Status_Tampil === 'TRUE' ? 'Tampil' : 'Sembunyi'];
            });
            unduhExcel('Laporan_Jadwal_SmartDisplay', 'Rekap Jadwal Kegiatan SmartDisplay', ['ID', 'Tanggal', 'Jam', 'Nama Kegiatan', 'Lokasi / Ruang', 'Status'], rows);
          };
          ctx.el.querySelector('#btnPdfJadwal').onclick = function () {
            var rows = filterJadwal().map(function (j) {
              return [formatTglPendek(j.Tanggal), j.Waktu_Mulai + ' - ' + j.Waktu_Selesai, j.Nama_Kegiatan, j.Lokasi_Ruang, j.Status_Tampil === 'TRUE' ? 'Tampil' : 'Nonaktif'];
            });
            cetakPdfLaporan('Laporan Jadwal Kegiatan SmartDisplay', 'Rekap agenda kegiatan harian instansi', ['Tanggal', 'Waktu', 'Nama Kegiatan', 'Lokasi / Ruang', 'Status'], rows);
          };

          var tbJ = ctx.el.querySelector('#tbodyJadwal');
          tbJ.onclick = function (e) {
            var btn = e.target.closest('button[data-jact]');
            if (!btn) return;
            var id = btn.closest('tr[data-jid]').getAttribute('data-jid');
            var it = listJ.find(function (x) { return x.ID_Jadwal === id; });
            if (!it) return;
            if (btn.getAttribute('data-jact') === 'edit') bukaModalJadwal(it, hariIni);
            else if (confirm('Hapus jadwal "' + it.Nama_Kegiatan + '"?')) {
              T('jadwal.delete', { ID_Jadwal: id }, {
                sesudah: [['jadwal.list', {}], ['dash.data', {}], ['display.bundle', {}]]
              }).then(function () { Toast.tampil('Jadwal dihapus.', 'ok'); AppRouter.muatUlang(); })
                .catch(function (er) { Toast.tampil(er.message, 'err'); });
            }
          };
          tbJ.onchange = function (e) {
            var cb = e.target.closest('input[data-jact="toggle"]');
            if (!cb) return;
            var id = cb.closest('tr[data-jid]').getAttribute('data-jid');
            T('jadwal.toggle', { ID_Jadwal: id, Status_Tampil: cb.checked ? 'TRUE' : 'FALSE' }, {
              sesudah: [['jadwal.list', {}], ['dash.data', {}], ['display.bundle', {}]]
            }).then(function () { Toast.tampil('Status jadwal diperbarui.', 'ok'); AppRouter.muatUlang(); })
              .catch(function (er) { cb.checked = !cb.checked; Toast.tampil(er.message, 'err'); });
          };

          var lsT = ctx.el.querySelector('#listRunningText');
          lsT.onclick = function (e) {
            var btn = e.target.closest('button[data-tact]');
            if (!btn) return;
            var id = btn.closest('[data-tid]').getAttribute('data-tid');
            var it = listT.find(function (x) { return x.ID_Teks === id; });
            if (!it) return;
            if (btn.getAttribute('data-tact') === 'edit') bukaModalTeks(it, it.Urutan);
            else if (confirm('Hapus pesan running text ini?')) {
              T('teks.delete', { ID_Teks: id }, {
                sesudah: [['teks.list', {}], ['display.bundle', {}]]
              }).then(function () { Toast.tampil('Pesan dihapus.', 'ok'); AppRouter.muatUlang(); })
                .catch(function (er) { Toast.tampil(er.message, 'err'); });
            }
          };
          lsT.onchange = function (e) {
            var cb = e.target.closest('input[data-tact="toggle"]');
            if (!cb) return;
            var id = cb.closest('[data-tid]').getAttribute('data-tid');
            T('teks.toggle', { ID_Teks: id, Status_Aktif: cb.checked ? 'TRUE' : 'FALSE' }, {
              sesudah: [['teks.list', {}], ['display.bundle', {}]]
            }).then(function () { Toast.tampil('Running text diperbarui.', 'ok'); AppRouter.muatUlang(); })
              .catch(function (er) { cb.checked = !cb.checked; Toast.tampil(er.message, 'err'); });
          };
        });
      }
    },

    /* ---------- 4D. PENGATURAN PENGINGAT SHOLAT & DISPLAY ---------- */
    pengaturan: {
      judul: 'Pengaturan Sholat & Display',
      muat: function () { return [['pengaturan.get', {}]]; },
      render: function (ctx) {
        return Q('pengaturan.get', {}).then(function (d) {
          if (ctx.basi()) return;
          var cfg = Object.assign({}, (d && d.pengaturan) || {});
          var kotaList = (d && d.daftarKota) || [];
          var temaTerpilih = cfg.Tema_Wallpaper_Sholat || 'masjid_malam';
          var logoBase64Pending = '';
          var wallBase64Pending = '';

          ctx.el.innerHTML =
            '<div class="page-head">' +
              '<div><h1>Pengaturan Sholat &amp; Display</h1><p>Konfigurasi jadwal waktu sholat otomatis, tema wallpaper layar penuh, serta identitas visual SmartDisplay.</p></div>' +
              '<span class="chip-meta">Sinkronisasi Terakhir: ' + esc(cfg.Sync_Sholat_Terakhir || 'Otomatis') + '</span>' +
            '</div>' +

            '<form id="formPengaturan" class="settings-stack">' +
              /* SECTION A: PENGINGAT WAKTU SHOLAT */
              '<section class="card card-accent-top">' +
                '<div class="sec-head">' +
                  '<span class="kpi-ic emerald">' + Ikon('mosque', 20) + '</span>' +
                  '<div><h2>Section A — Pengingat Waktu Sholat</h2><small>Otomatisasi hitung mundur 1 menit dan layar penuh pengingat waktu sholat di TV Display</small></div>' +
                '</div>' +

                '<div class="master-toggle-box">' +
                  '<div>' +
                    '<b>Aktifkan Penanda &amp; Hitung Mundur Waktu Sholat</b>' +
                    '<small>Menampilkan overlay layar penuh secara otomatis menjelang dan saat waktu sholat tiba (dapat dimatikan kapan saja).</small>' +
                  '</div>' +
                  '<label class="switch-wrap"><span class="switch"><input type="checkbox" id="chkSholatMaster" ' + (cfg.Sholat_Aktif === 'TRUE' ? 'checked' : '') + '><span class="switch-slider"></span></span></label>' +
                '</div>' +

                '<div id="areaKontrolSholat" style="' + (cfg.Sholat_Aktif === 'TRUE' ? '' : 'opacity:0.55') + '">' +
                  '<div class="form-grid-4">' +
                    '<div class="form-field">' +
                      '<label for="selKotaSholat">Lokasi Kota / Kabupaten (Kemenag RI)</label>' +
                      '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
                        '<select id="selKotaSholat" class="sel" style="flex:1">' +
                          kotaList.map(function (k) {
                            return '<option value="' + esc(k.id) + '" ' + (cfg.Kota_Jadwal_Sholat === k.id ? 'selected' : '') + '>' + esc(k.nama) + ' (' + esc(k.zona) + ')</option>';
                          }).join('') +
                        '</select>' +
                        '<button type="button" class="btn btn-sm" id="btnSyncSholat" style="color:var(--cyan)">' + Ikon('refresh', 15) + ' Sinkronkan Jadwal</button>' +
                      '</div>' +
                    '</div>' +
                    '<div class="form-field">' +
                      '<label for="inpCdDetik">Hitung Mundur (Detik)</label>' +
                      '<input id="inpCdDetik" type="number" min="10" max="600" class="inp mono" value="' + esc(cfg.Durasi_Countdown_Detik || '60') + '">' +
                    '</div>' +
                    '<div class="form-field">' +
                      '<label for="inpAdzDetik">Durasi Saat Masuk (Detik)</label>' +
                      '<input id="inpAdzDetik" type="number" min="15" max="900" class="inp mono" value="' + esc(cfg.Durasi_Masuk_Waktu_Detik || '120') + '">' +
                    '</div>' +
                    '<div class="form-field">' +
                      '<label for="inpKoreksi">Koreksi Menit (+/-)</label>' +
                      '<input id="inpKoreksi" type="number" min="-30" max="30" class="inp mono" value="' + esc(cfg.Koreksi_Menit_Sholat || '0') + '">' +
                    '</div>' +
                  '</div>' +

                  '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">' +
                    '<label style="font-size:13px;font-weight:600;color:var(--adm-muted)">Galeri Tema Wallpaper Layar Sholat (16:9)</label>' +
                    '<small style="color:var(--amber);font-weight:600" id="lblTemaAktif">Tema terpilih: ' + esc(temaTerpilih) + '</small>' +
                  '</div>' +

                  '<div class="wallpaper-grid" id="galeriWallpaper">' +
                    window.TEMA_WALLPAPER.map(function (tm) {
                      var on = temaTerpilih === tm.id;
                      return (
                        '<button type="button" class="wall-card ' + (on ? 'on' : '') + '" data-tema="' + esc(tm.id) + '">' +
                          '<div class="wall-thumb" style="background-image:url(\'' + tm.bg + '\')"></div>' +
                          '<div class="wall-title">' + esc(tm.nama) + '</div>' +
                          (on ? '<span class="wall-check">' + Ikon('check', 14) + '</span>' : '') +
                        '</button>'
                      );
                    }).join('') +
                    '<label class="wall-upload-card ' + (temaTerpilih === 'kustom' ? 'on' : '') + '" id="cardWallKustom">' +
                      '<input type="file" id="fileWallKustom" accept="image/*" hidden>' +
                      Ikon('upload', 22) +
                      '<b style="font-size:12.5px">Unggah Wallpaper Kustom</b>' +
                      '<small style="font-size:11px;color:var(--adm-muted)" id="txtWallKustom">' + (cfg.URL_Wallpaper_Kustom ? 'Wallpaper kustom tersimpan ✓' : 'PNG, JPG (1920×1080)') + '</small>' +
                    '</label>' +
                  '</div>' +
                '</div>' +

                '<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding-top:12px;border-top:1px solid var(--adm-border)">' +
                  '<small style="color:var(--adm-muted)">Uji tampilan overlay hitung mundur sholat layar penuh secara langsung.</small>' +
                  '<button type="button" class="btn btn-amber" id="btnPreviewSholat">' + Ikon('play', 16) + ' Uji Coba / Preview Layar Sholat (1 Menit)</button>' +
                '</div>' +
              '</section>' +

              /* SECTION B: PENGATURAN UMUM DISPLAY & KEAMANAN */
              '<section class="card">' +
                '<div class="sec-head">' +
                  '<span class="kpi-ic cyan">' + Ikon('sliders', 20) + '</span>' +
                  '<div><h2>Section B — Pengaturan Umum Display, Info Pegawai &amp; Keamanan</h2><small>Identitas instansi pada header TV, kecepatan running text, widget kehadiran, serta keamanan akses Admin</small></div>' +
                '</div>' +

                '<div class="form-grid-2" style="margin-bottom:16px">' +
                  '<div class="form-field"><label for="inpNamaInstansi">Nama Instansi Utama (Header TV)</label><input id="inpNamaInstansi" class="inp" value="' + esc(cfg.Nama_Instansi || '') + '" required></div>' +
                  '<div class="form-field"><label for="inpSubInstansi">Subjudul / Wilayah Atas (Header Emas)</label><input id="inpSubInstansi" class="inp" value="' + esc(cfg.Subjudul_Instansi || '') + '"></div>' +
                  '<div class="form-field"><label for="inpLabelDisp">Label Bawah Header</label><input id="inpLabelDisp" class="inp" value="' + esc(cfg.Label_Display || '') + '"></div>' +
                  '<div class="form-field">' +
                    '<label for="selIntervalSync">Auto-Sync Interval Konten &amp; Zona Waktu</label>' +
                    '<div style="display:flex;gap:8px">' +
                      '<select id="selIntervalSync" class="sel" style="flex:1">' +
                        [['1', 'Setiap 1 Menit'], ['3', 'Setiap 3 Menit (Direkomendasikan)'], ['5', 'Setiap 5 Menit'], ['15', 'Setiap 15 Menit']].map(function (x) {
                          return '<option value="' + x[0] + '" ' + (String(cfg.Interval_Sync_Menit) === x[0] ? 'selected' : '') + '>' + x[1] + '</option>';
                        }).join('') +
                      '</select>' +
                      '<select id="selZonaWaktu" class="sel" style="min-width:95px">' +
                        ['WIB', 'WITA', 'WIT'].map(function (z) {
                          return '<option value="' + z + '" ' + (cfg.Zona_Waktu === z ? 'selected' : '') + '>' + z + '</option>';
                        }).join('') +
                      '</select>' +
                    '</div>' +
                  '</div>' +
                '</div>' +

                '<div class="form-grid-2" style="margin-bottom:18px">' +
                  '<div class="form-field">' +
                    '<label>Logo Instansi (Header TV)</label>' +
                    '<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 14px;border-radius:10px;border:1px solid var(--adm-border);background:var(--adm-input)">' +
                      '<div style="display:flex;align-items:center;gap:12px">' +
                        '<div class="tv-logo-box" style="width:42px;height:42px" id="boxLogoPrev">' +
                          (cfg.URL_Logo ? '<img src="' + esc(cfg.URL_Logo) + '" alt="Logo">' : Ikon('building', 20)) +
                        '</div>' +
                        '<div><b style="font-size:13.5px;display:block" id="txtNamaLogo">' + (cfg.URL_Logo ? 'Logo aktif tersimpan' : 'Logo standar bawaan') + '</b><small style="font-size:11.5px;color:var(--adm-muted)">PNG/JPG transparan rasio 1:1</small></div>' +
                      '</div>' +
                      '<label class="btn btn-sm" style="cursor:pointer"><input type="file" id="fileLogo" accept="image/*" hidden>Ganti Logo</label>' +
                    '</div>' +
                  '</div>' +

                  '<div class="form-field">' +
                    '<label>Kecepatan Running Text &amp; Keamanan</label>' +
                    '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">' +
                      '<div class="seg-tabs" id="segKecepatan">' +
                        ['Lambat', 'Normal', 'Cepat'].map(function (k) {
                          return '<button type="button" class="seg-tab ' + ((cfg.Kecepatan_Running_Text || 'Normal') === k ? 'on' : '') + '" data-spd="' + k + '">' + k + '</button>';
                        }).join('') +
                      '</div>' +
                      '<button type="button" class="btn btn-sm" id="btnUbahSandi">' + Ikon('lock', 15) + ' Ubah Sandi / PIN</button>' +
                    '</div>' +
                  '</div>' +
                '</div>' +

                /* Widget Info Pegawai & Layanan */
                '<div style="padding:14px 16px;border-radius:12px;background:var(--adm-surface-2);border:1px solid var(--adm-border);margin-bottom:18px">' +
                  '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;gap:10px">' +
                    '<div><b style="font-size:14px">Widget Info Pegawai &amp; Layanan (Sidebar TV)</b><small style="display:block;font-size:12px;color:var(--adm-muted)">Menampilkan ringkasan kehadiran staf pada kolom kanan layar TV</small></div>' +
                    '<label class="switch-wrap"><span class="switch"><input type="checkbox" id="chkInfoPegawai" ' + (cfg.Info_Pegawai_Aktif !== 'FALSE' ? 'checked' : '') + '><span class="switch-slider"></span></span></label>' +
                  '</div>' +
                  '<div style="display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px">' +
                    '<div class="form-field"><label>Hadir</label><input id="inpPegHadir" type="number" min="0" class="inp mono" value="' + esc(cfg.Pegawai_Hadir || '0') + '"></div>' +
                    '<div class="form-field"><label>Dinas Luar</label><input id="inpPegDL" type="number" min="0" class="inp mono" value="' + esc(cfg.Pegawai_DL || '0') + '"></div>' +
                    '<div class="form-field"><label>Izin</label><input id="inpPegIzin" type="number" min="0" class="inp mono" value="' + esc(cfg.Pegawai_Izin || '0') + '"></div>' +
                    '<div class="form-field"><label>Sakit</label><input id="inpPegSakit" type="number" min="0" class="inp mono" value="' + esc(cfg.Pegawai_Sakit || '0') + '"></div>' +
                    '<div class="form-field"><label>Tanpa Ket.</label><input id="inpPegTK" type="number" min="0" class="inp mono" value="' + esc(cfg.Pegawai_TK || '0') + '"></div>' +
                  '</div>' +
                '</div>' +

                '<div style="display:flex;justify-content:flex-end">' +
                  '<button type="submit" class="btn btn-primary" id="btnSimpanCfg">' + Ikon('save', 17) + ' Simpan Pengaturan</button>' +
                '</div>' +
              '</section>' +
            '</form>';

          var chkM = ctx.el.querySelector('#chkSholatMaster');
          var areaS = ctx.el.querySelector('#areaKontrolSholat');
          chkM.onchange = function () { areaS.style.opacity = chkM.checked ? '1' : '0.55'; };

          var kecepatanVal = cfg.Kecepatan_Running_Text || 'Normal';
          ctx.el.querySelectorAll('#segKecepatan .seg-tab').forEach(function (b) {
            b.onclick = function () {
              kecepatanVal = b.getAttribute('data-spd');
              ctx.el.querySelectorAll('#segKecepatan .seg-tab').forEach(function (x) { x.classList.toggle('on', x === b); });
            };
          });

          function perbaruiPilihanTema(idBaru) {
            temaTerpilih = idBaru;
            ctx.el.querySelector('#lblTemaAktif').textContent = 'Tema terpilih: ' + idBaru;
            ctx.el.querySelectorAll('#galeriWallpaper .wall-card').forEach(function (c) {
              var on = c.getAttribute('data-tema') === idBaru;
              c.classList.toggle('on', on);
              var ck = c.querySelector('.wall-check');
              if (on && !ck) c.insertAdjacentHTML('beforeend', '<span class="wall-check">' + Ikon('check', 14) + '</span>');
              if (!on && ck) ck.remove();
            });
            ctx.el.querySelector('#cardWallKustom').classList.toggle('on', idBaru === 'kustom');
          }

          ctx.el.querySelectorAll('#galeriWallpaper .wall-card').forEach(function (c) {
            c.onclick = function () { perbaruiPilihanTema(c.getAttribute('data-tema')); };
          });

          ctx.el.querySelector('#fileWallKustom').onchange = function (e) {
            var f = e.target.files && e.target.files[0];
            if (!f) return;
            kompresGambar(f, 1920, 1080).then(function (b64) {
              wallBase64Pending = b64;
              perbaruiPilihanTema('kustom');
              ctx.el.querySelector('#txtWallKustom').textContent = f.name + ' siap disimpan ✓';
              Toast.tampil('Wallpaper kustom siap disimpan.', 'ok');
            }).catch(function (er) { Toast.tampil(er.message, 'err'); });
          };

          ctx.el.querySelector('#fileLogo').onchange = function (e) {
            var f = e.target.files && e.target.files[0];
            if (!f) return;
            kompresGambar(f, 400, 400).then(function (b64) {
              logoBase64Pending = b64;
              ctx.el.querySelector('#boxLogoPrev').innerHTML = '<img src="' + b64 + '" alt="Logo">';
              ctx.el.querySelector('#txtNamaLogo').textContent = f.name;
            }).catch(function (er) { Toast.tampil(er.message, 'err'); });
          };

          ctx.el.querySelector('#btnSyncSholat').onclick = function () {
            var btn = ctx.el.querySelector('#btnSyncSholat');
            var kotaId = ctx.el.querySelector('#selKotaSholat').value;
            btn.disabled = true;
            T('pengaturan.syncSholat', { kotaId: kotaId }, {
              sesudah: [['pengaturan.get', {}], ['dash.data', {}], ['display.bundle', {}]]
            }).then(function (r) {
              btn.disabled = false;
              Toast.tampil('Jadwal sholat disinkronkan (' + r.jumlahHari + ' hari via ' + r.sumber + ').', 'ok');
              AppRouter.muatUlang();
            }).catch(function (er) {
              btn.disabled = false;
              Toast.tampil(er.message, 'err');
            });
          };

          ctx.el.querySelector('#btnPreviewSholat').onclick = function () {
            SholatEngine.mulaiSimulasi({
              waktu: (d.sholatHariIni && d.sholatHariIni.waktu) || { Dzuhur: '12:05' },
              zona: ctx.el.querySelector('#selZonaWaktu').value,
              countdownDetik: parseInt(ctx.el.querySelector('#inpCdDetik').value || '60', 10) || 60,
              temaWallpaper: temaTerpilih,
              urlWallpaperKustom: wallBase64Pending || cfg.URL_Wallpaper_Kustom
            });
          };

          ctx.el.querySelector('#btnUbahSandi').onclick = function () { bukaModalUbahSandi(); };

          ctx.el.querySelector('#formPengaturan').onsubmit = function (e) {
            e.preventDefault();
            var btn = ctx.el.querySelector('#btnSimpanCfg');
            btn.disabled = true;
            var payload = {
              pengaturan: {
                Sholat_Aktif: chkM.checked ? 'TRUE' : 'FALSE',
                Kota_Jadwal_Sholat: ctx.el.querySelector('#selKotaSholat').value,
                Durasi_Countdown_Detik: ctx.el.querySelector('#inpCdDetik').value,
                Durasi_Masuk_Waktu_Detik: ctx.el.querySelector('#inpAdzDetik').value,
                Koreksi_Menit_Sholat: ctx.el.querySelector('#inpKoreksi').value,
                Tema_Wallpaper_Sholat: temaTerpilih,
                Nama_Instansi: ctx.el.querySelector('#inpNamaInstansi').value.trim(),
                Subjudul_Instansi: ctx.el.querySelector('#inpSubInstansi').value.trim(),
                Label_Display: ctx.el.querySelector('#inpLabelDisp').value.trim(),
                Interval_Sync_Menit: ctx.el.querySelector('#selIntervalSync').value,
                Zona_Waktu: ctx.el.querySelector('#selZonaWaktu').value,
                Kecepatan_Running_Text: kecepatanVal,
                Info_Pegawai_Aktif: ctx.el.querySelector('#chkInfoPegawai').checked ? 'TRUE' : 'FALSE',
                Pegawai_Hadir: ctx.el.querySelector('#inpPegHadir').value,
                Pegawai_DL: ctx.el.querySelector('#inpPegDL').value,
                Pegawai_Izin: ctx.el.querySelector('#inpPegIzin').value,
                Pegawai_Sakit: ctx.el.querySelector('#inpPegSakit').value,
                Pegawai_TK: ctx.el.querySelector('#inpPegTK').value
              }
            };
            if (logoBase64Pending) payload.logoBase64 = logoBase64Pending;
            if (wallBase64Pending) payload.wallpaperBase64 = wallBase64Pending;

            T('pengaturan.save', payload, {
              sesudah: [['pengaturan.get', {}], ['dash.data', {}], ['display.bundle', {}]]
            }).then(function () {
              btn.disabled = false;
              Toast.tampil('Pengaturan SmartDisplay berhasil disimpan.', 'ok');
              AppRouter.muatUlang();
            }).catch(function (er) {
              btn.disabled = false;
              Toast.tampil(er.message, 'err');
            });
          };
        });
      }
    }
  };

  /* ============================================================================
     5. MODAL FORM CRUD (PLAYLIST, JADWAL, RUNNING TEXT, & UBAH SANDI)
     ============================================================================ */
  function bukaModalKonten(item, hariIni) {
    var tipe = (item && item.Tipe_Media) || 'Gambar';
    var fileBase64 = '';
    var fileName = '';

    var html =
      '<form id="fKonten">' +
        '<div class="form-field" style="margin-bottom:12px">' +
          '<label>TIPE MEDIA</label>' +
          '<div class="media-type-grid" id="gridTipeMedia">' +
            [['Gambar', 'image', 'Gambar'], ['Video_YouTube', 'youtube', 'Video YouTube'], ['Video_Drive', 'play', 'Video Drive'], ['Pengumuman_Teks', 'fileText', 'Pengumuman Teks']].map(function (x) {
              return '<button type="button" class="media-type-btn ' + (tipe === x[0] ? 'on' : '') + '" data-tp="' + x[0] + '">' + Ikon(x[1], 16) + ' ' + x[2] + '</button>';
            }).join('') +
          '</div>' +
        '</div>' +
        '<div class="form-field" style="margin-bottom:12px">' +
          '<label for="mJudul">JUDUL KONTEN</label>' +
          '<input id="mJudul" class="inp" placeholder="Contoh: Profil Instansi & Layanan Terpadu" value="' + esc((item && item.Judul) || '') + '" required>' +
        '</div>' +
        '<div id="boxInputMedia" style="margin-bottom:12px"></div>' +
        '<div class="form-field" style="margin-bottom:14px">' +
          '<label for="mCaption">CAPTION BAWAH SLIDE (OPSIONAL)</label>' +
          '<input id="mCaption" class="inp" placeholder="Keterangan singkat di bagian bawah layar TV…" value="' + esc((item && item.Caption) || '') + '">' +
        '</div>' +
        '<div style="display:grid;grid-template-columns:1fr 1fr 110px 90px;gap:10px">' +
          '<div class="form-field"><label for="mMulai">TANGGAL MULAI</label><input id="mMulai" type="date" class="inp" value="' + esc((item && item.Tgl_Mulai) || hariIni || '') + '"></div>' +
          '<div class="form-field"><label for="mSelesai">TANGGAL SELESAI</label><input id="mSelesai" type="date" class="inp" value="' + esc((item && item.Tgl_Selesai) || '') + '"></div>' +
          '<div class="form-field"><label for="mDurasi">DURASI (DTK)</label><input id="mDurasi" type="number" min="3" max="600" class="inp mono" value="' + esc((item && item.Durasi_Detik) || '15') + '"></div>' +
          '<div class="form-field"><label for="mUrutan">URUTAN</label><input id="mUrutan" type="number" min="1" class="inp mono" value="' + esc((item && item.Urutan) || '1') + '"></div>' +
        '</div>' +
        '<div class="modal-foot">' +
          '<button type="button" class="btn" id="mBatal">Batal</button>' +
          '<button type="submit" class="btn btn-primary" id="mSimpan">Simpan Konten</button>' +
        '</div>' +
      '</form>';

    Modal.buka(item ? 'Edit Konten Playlist' : 'Tambah Konten Baru', 'play', html, function (box) {
      function gambarFieldMedia() {
        var w = box.querySelector('#boxInputMedia');
        var nilaiLama = (item && item.Tipe_Media === tipe) ? item.URL_Media : '';
        if (tipe === 'Gambar') {
          w.innerHTML =
            '<div class="form-field">' +
              '<label>UNGGAH MEDIA GAMBAR</label>' +
              '<div class="dropzone" id="dzGambar">' +
                '<input type="file" id="inpFileGambar" accept="image/*" hidden>' +
                (nilaiLama ? '<img src="' + esc(nilaiLama) + '" class="dropzone-preview" id="imgPrevModal" alt="Pratinjau">' : '<img class="dropzone-preview" id="imgPrevModal" alt="Pratinjau" hidden>') +
                '<div style="color:var(--cyan);margin-bottom:6px">' + Ikon('upload', 26) + '</div>' +
                '<div>Tarik &amp; lepas file gambar di sini, atau <b style="color:var(--amber);text-decoration:underline">pilih file</b></div>' +
                '<small style="color:var(--adm-muted)">Mendukung JPG, PNG, WebP (Rekomendasi rasio 16:9, otomatis dikompresi)</small>' +
              '</div>' +
              '<input id="mUrlMedia" class="inp" style="margin-top:8px" placeholder="Atau tempel URL gambar langsung (https://…)" value="' + esc(nilaiLama.indexOf('data:') === 0 ? '' : nilaiLama) + '">' +
            '</div>';
          var dz = w.querySelector('#dzGambar');
          var inpF = w.querySelector('#inpFileGambar');
          var prev = w.querySelector('#imgPrevModal');
          var prosesFile = function (f) {
            kompresGambar(f, 1920, 1080).then(function (b64) {
              fileBase64 = b64;
              fileName = f.name;
              prev.src = b64;
              prev.hidden = false;
            }).catch(function (er) { Toast.tampil(er.message, 'err'); });
          };
          dz.onclick = function () { inpF.click(); };
          inpF.onchange = function (e) { if (e.target.files[0]) prosesFile(e.target.files[0]); };
          dz.ondragover = function (e) { e.preventDefault(); dz.classList.add('drag'); };
          dz.ondragleave = function () { dz.classList.remove('drag'); };
          dz.ondrop = function (e) {
            e.preventDefault();
            dz.classList.remove('drag');
            if (e.dataTransfer.files[0]) prosesFile(e.dataTransfer.files[0]);
          };
        } else if (tipe === 'Pengumuman_Teks') {
          w.innerHTML =
            '<div class="form-field"><label for="mUrlMedia">ISI PENGUMUMAN TEKS</label>' +
            '<textarea id="mUrlMedia" class="txt" placeholder="Tulis pesan pengumuman yang akan ditampilkan penuh di layar TV…" required>' + esc(nilaiLama) + '</textarea></div>';
        } else {
          w.innerHTML =
            '<div class="form-field"><label for="mUrlMedia">' + (tipe === 'Video_YouTube' ? 'URL ATAU ID VIDEO YOUTUBE' : 'URL VIDEO GOOGLE DRIVE') + '</label>' +
            '<input id="mUrlMedia" class="inp" placeholder="' + (tipe === 'Video_YouTube' ? 'https://www.youtube.com/watch?v=…' : 'https://drive.google.com/file/d/…/view') + '" value="' + esc(nilaiLama) + '" required></div>';
        }
      }

      gambarFieldMedia();

      box.querySelectorAll('#gridTipeMedia .media-type-btn').forEach(function (b) {
        b.onclick = function () {
          tipe = b.getAttribute('data-tp');
          fileBase64 = '';
          box.querySelectorAll('#gridTipeMedia .media-type-btn').forEach(function (x) { x.classList.toggle('on', x === b); });
          gambarFieldMedia();
        };
      });

      box.querySelector('#mBatal').onclick = function () { Modal.tutup(); };
      box.querySelector('#fKonten').onsubmit = function (e) {
        e.preventDefault();
        var btn = box.querySelector('#mSimpan');
        var urlVal = (box.querySelector('#mUrlMedia') && box.querySelector('#mUrlMedia').value.trim()) || (item && item.URL_Media) || '';
        btn.disabled = true;
        btn.textContent = 'Menyimpan…';

        T('playlist.save', {
          ID_Konten: item ? item.ID_Konten : '',
          Judul: box.querySelector('#mJudul').value.trim(),
          Tipe_Media: tipe,
          URL_Media: urlVal,
          fileBase64: fileBase64,
          fileName: fileName,
          Caption: box.querySelector('#mCaption').value.trim(),
          Tgl_Mulai: box.querySelector('#mMulai').value,
          Tgl_Selesai: box.querySelector('#mSelesai').value,
          Durasi_Detik: box.querySelector('#mDurasi').value,
          Urutan: box.querySelector('#mUrutan').value,
          Status_Aktif: item ? item.Status_Aktif : 'TRUE'
        }, {
          sesudah: [['playlist.list', {}], ['dash.data', {}], ['display.bundle', {}]]
        }).then(function () {
          Modal.tutup();
          Toast.tampil('Konten berhasil disimpan ke playlist.', 'ok');
          AppRouter.muatUlang();
        }).catch(function (er) {
          btn.disabled = false;
          btn.textContent = 'Simpan Konten';
          Toast.tampil(er.message, 'err');
        });
      };
    });
  }

  function bukaModalJadwal(item, hariIni) {
    var html =
      '<form id="fJadwal">' +
        '<div class="form-field" style="margin-bottom:12px"><label for="jNama">NAMA KEGIATAN</label><input id="jNama" class="inp" value="' + esc((item && item.Nama_Kegiatan) || '') + '" placeholder="Contoh: Rapat Koordinasi Pelayanan Publik" required></div>' +
        '<div style="display:grid;grid-template-columns:1.2fr 1fr 1fr;gap:10px;margin-bottom:12px">' +
          '<div class="form-field"><label for="jTgl">TANGGAL</label><input id="jTgl" type="date" class="inp" value="' + esc((item && item.Tanggal) || hariIni || '') + '" required></div>' +
          '<div class="form-field"><label for="jMulai">JAM MULAI</label><input id="jMulai" type="time" class="inp mono" value="' + esc((item && item.Waktu_Mulai) || '09:00') + '" required></div>' +
          '<div class="form-field"><label for="jSelesai">JAM SELESAI</label><input id="jSelesai" type="time" class="inp mono" value="' + esc((item && item.Waktu_Selesai) || '11:00') + '" required></div>' +
        '</div>' +
        '<div class="form-field" style="margin-bottom:12px"><label for="jLokasi">LOKASI / RUANGAN</label><input id="jLokasi" class="inp" value="' + esc((item && item.Lokasi_Ruang) || '') + '" placeholder="Contoh: Ruang Rapat Utama Lt. 2" required></div>' +
        '<div class="form-field"><label for="jKet">KETERANGAN (OPSIONAL)</label><input id="jKet" class="inp" value="' + esc((item && item.Keterangan) || '') + '"></div>' +
        '<div class="modal-foot"><button type="button" class="btn" id="jBatal">Batal</button><button type="submit" class="btn btn-primary" id="jSimpan">Simpan Jadwal</button></div>' +
      '</form>';

    Modal.buka(item ? 'Edit Jadwal Kegiatan' : 'Tambah Jadwal Kegiatan', 'calendar', html, function (box) {
      box.querySelector('#jBatal').onclick = function () { Modal.tutup(); };
      box.querySelector('#fJadwal').onsubmit = function (e) {
        e.preventDefault();
        var btn = box.querySelector('#jSimpan');
        btn.disabled = true;
        T('jadwal.save', {
          ID_Jadwal: item ? item.ID_Jadwal : '',
          Nama_Kegiatan: box.querySelector('#jNama').value.trim(),
          Tanggal: box.querySelector('#jTgl').value,
          Waktu_Mulai: box.querySelector('#jMulai').value,
          Waktu_Selesai: box.querySelector('#jSelesai').value,
          Lokasi_Ruang: box.querySelector('#jLokasi').value.trim(),
          Keterangan: box.querySelector('#jKet').value.trim(),
          Status_Tampil: item ? item.Status_Tampil : 'TRUE'
        }, {
          sesudah: [['jadwal.list', {}], ['dash.data', {}], ['display.bundle', {}]]
        }).then(function () {
          Modal.tutup();
          Toast.tampil('Jadwal kegiatan berhasil disimpan.', 'ok');
          AppRouter.muatUlang();
        }).catch(function (er) {
          btn.disabled = false;
          Toast.tampil(er.message, 'err');
        });
      };
    });
  }

  function bukaModalTeks(item, urutanDefault) {
    var html =
      '<form id="fTeks">' +
        '<div class="form-field" style="margin-bottom:12px"><label for="tIsi">ISI PESAN RUNNING TEXT</label><textarea id="tIsi" class="txt" placeholder="Tulis kalimat informasi berjalan…" required>' + esc((item && item.Isi_Pesan) || '') + '</textarea></div>' +
        '<div class="form-field"><label for="tUrut">URUTAN TAMPIL</label><input id="tUrut" type="number" min="1" class="inp mono" style="max-width:140px" value="' + esc((item && item.Urutan) || urutanDefault || '1') + '"></div>' +
        '<div class="modal-foot"><button type="button" class="btn" id="tBatal">Batal</button><button type="submit" class="btn btn-primary" id="tSimpan">Simpan Pesan</button></div>' +
      '</form>';

    Modal.buka(item ? 'Edit Running Text' : 'Tambah Pesan Running Text', 'megaphone', html, function (box) {
      box.querySelector('#tBatal').onclick = function () { Modal.tutup(); };
      box.querySelector('#fTeks').onsubmit = function (e) {
        e.preventDefault();
        var btn = box.querySelector('#tSimpan');
        btn.disabled = true;
        T('teks.save', {
          ID_Teks: item ? item.ID_Teks : '',
          Isi_Pesan: box.querySelector('#tIsi').value.trim(),
          Urutan: box.querySelector('#tUrut').value,
          Status_Aktif: item ? item.Status_Aktif : 'TRUE'
        }, {
          sesudah: [['teks.list', {}], ['display.bundle', {}]]
        }).then(function () {
          Modal.tutup();
          Toast.tampil('Pesan running text disimpan.', 'ok');
          AppRouter.muatUlang();
        }).catch(function (er) {
          btn.disabled = false;
          Toast.tampil(er.message, 'err');
        });
      };
    });
  }

  function bukaModalUbahSandi() {
    var html =
      '<form id="fSandi">' +
        '<div class="form-field" style="margin-bottom:12px"><label for="sUser">USERNAME ADMIN</label><input id="sUser" class="inp" value="' + esc((Sesi.me && Sesi.me.username) || 'admin') + '" required></div>' +
        '<div class="form-field" style="margin-bottom:12px"><label for="sLama">SANDI / PIN SAAT INI</label><input id="sLama" type="password" class="inp" required></div>' +
        '<div class="form-field"><label for="sBaru">SANDI / PIN BARU (MINIMAL 6 KARAKTER)</label><input id="sBaru" type="password" class="inp" minlength="6" required></div>' +
        '<div class="modal-foot"><button type="button" class="btn" id="sBatal">Batal</button><button type="submit" class="btn btn-primary" id="sSimpan">Perbarui Kredensial</button></div>' +
      '</form>';

    Modal.buka('Ubah Sandi / PIN Admin', 'lock', html, function (box) {
      box.querySelector('#sBatal').onclick = function () { Modal.tutup(); };
      box.querySelector('#fSandi').onsubmit = function (e) {
        e.preventDefault();
        var btn = box.querySelector('#sSimpan');
        btn.disabled = true;
        T('auth.ubahSandi', {
          usernameBaru: box.querySelector('#sUser').value.trim(),
          sandiLama: box.querySelector('#sLama').value,
          sandiBaru: box.querySelector('#sBaru').value
        }).then(function (r) {
          if (r && r.token && r.me) Sesi.simpan(r.token, r.me);
          Modal.tutup();
          Toast.tampil(r.pesan || 'Kredensial diperbarui.', 'ok');
        }).catch(function (er) {
          btn.disabled = false;
          Toast.tampil(er.message, 'err');
        });
      };
    });
  }

  /* ============================================================================
     6. SHELL ADMIN & ROUTER INSTAN (SKELETON TERTUNDA 90 MS + PREFETCH NIAT)
     ============================================================================ */
  var AppRouter = {
    seq: 0,
    halAktif: '',
    adalahTv: function () { return this.halAktif === 'tv'; },
    ke: function (hash) {
      if (location.hash === hash) this.tampilkan();
      else location.hash = hash;
    },
    bacaRute: function () {
      var params = new URLSearchParams(location.search);
      var h = location.hash.replace(/^#\/?/, '');
      if (!h) {
        if (params.get('mode') === 'admin') return { grup: 'admin', id: 'dashboard' };
        return { grup: 'tv', id: 'tv' };
      }
      if (h === 'tv' || h === 'display') return { grup: 'tv', id: 'tv' };
      if (h === 'login') return { grup: 'login', id: 'login' };
      if (h.indexOf('admin') === 0) {
        var sub = h.split('/')[1] || 'dashboard';
        return { grup: 'admin', id: HalamanAdmin[sub] ? sub : 'dashboard' };
      }
      return { grup: 'tv', id: 'tv' };
    },
    pastikanShellAdmin: function (root, idAktif) {
      if (!root.querySelector('.adm-shell')) {
        var temaSimpan = localStorage.getItem('sd_admin_theme') || 'dark';
        document.documentElement.setAttribute('data-admin-theme', temaSimpan);

        root.innerHTML =
          '<div class="adm-shell">' +
            '<aside class="adm-sidebar" aria-label="Menu Admin">' +
              '<div>' +
                '<div class="adm-brand">' +
                  '<div class="adm-brand-icon">' + Ikon('tv', 20) + '</div>' +
                  '<div><b>SmartDisplay</b><small>Admin Portal</small></div>' +
                '</div>' +
                '<nav class="adm-nav">' +
                  '<a class="adm-nav-link" data-nav="dashboard" href="#/admin/dashboard">' + Ikon('grid', 18) + ' Dashboard</a>' +
                  '<a class="adm-nav-link" data-nav="playlist" href="#/admin/playlist">' + Ikon('play', 18) + ' Playlist Konten</a>' +
                  '<a class="adm-nav-link" data-nav="jadwal" href="#/admin/jadwal">' + Ikon('calendar', 18) + ' Jadwal &amp; Teks</a>' +
                  '<a class="adm-nav-link" data-nav="pengaturan" href="#/admin/pengaturan">' + Ikon('mosque', 18) + ' Pengaturan Sholat</a>' +
                '</nav>' +
              '</div>' +
              '<div class="adm-side-foot">' +
                '<a class="adm-nav-link" href="#/tv">' + Ikon('tv', 18) + ' Lihat TV Display</a>' +
                '<button type="button" class="adm-nav-link danger" id="btnLogoutSide" style="width:100%;background:transparent;border-top:0;border-right:0;border-bottom:0;cursor:pointer;text-align:left">' + Ikon('logout', 18) + ' Keluar</button>' +
              '</div>' +
            '</aside>' +

            '<div class="adm-main">' +
              '<header class="adm-topbar">' +
                '<div class="adm-top-left">' +
                  '<h2 id="admTopTitle">Dashboard SmartDisplay</h2>' +
                  '<span class="pill-live">TV Sync: Aktif</span>' +
                  (API.isDemo() ? '<span class="demo-chip">Mode Pratinjau Demo</span>' : '') +
                '</div>' +
                '<div class="adm-top-right">' +
                  '<a class="btn btn-amber pill btn-sm" href="#/tv">' + Ikon('tv', 16) + ' Pratinjau Layar TV</a>' +
                  '<button type="button" class="btn btn-icon btn-sm" id="btnSegarkanData" title="Segarkan Data Server" aria-label="Segarkan Data Server">' + Ikon('refresh', 17) + '</button>' +
                  '<button type="button" class="btn btn-icon btn-sm" id="btnTemaAdmin" title="Ganti Tema Gelap/Terang" aria-label="Ganti Tema Gelap atau Terang">' + Ikon(temaSimpan === 'dark' ? 'sun' : 'moon', 17) + '</button>' +
                '</div>' +
              '</header>' +
              '<main class="adm-content" id="admIsi"></main>' +
            '</div>' +

            '<nav class="adm-bottom-nav" aria-label="Menu Bawah Mobile">' +
              '<a class="adm-bnav-item" data-nav="dashboard" href="#/admin/dashboard">' + Ikon('grid', 18) + '<span>Dashboard</span></a>' +
              '<a class="adm-bnav-item" data-nav="playlist" href="#/admin/playlist">' + Ikon('play', 18) + '<span>Playlist</span></a>' +
              '<a class="adm-bnav-item" data-nav="jadwal" href="#/admin/jadwal">' + Ikon('calendar', 18) + '<span>Jadwal</span></a>' +
              '<a class="adm-bnav-item" data-nav="pengaturan" href="#/admin/pengaturan">' + Ikon('mosque', 18) + '<span>Sholat</span></a>' +
              '<a class="adm-bnav-item" href="#/tv">' + Ikon('tv', 18) + '<span>Layar TV</span></a>' +
            '</nav>' +
          '</div>';

        document.getElementById('btnLogoutSide').onclick = function () {
          T('auth.logout', {}, { diam: true }).catch(function () {}).finally(function () {
            Sesi.hapus();
            Toast.tampil('Anda telah keluar dari Panel Admin.', 'info');
            AppRouter.ke('#/login');
          });
        };

        document.getElementById('btnTemaAdmin').onclick = function () {
          var skrg = document.documentElement.getAttribute('data-admin-theme') === 'light' ? 'dark' : 'light';
          document.documentElement.setAttribute('data-admin-theme', skrg);
          try { localStorage.setItem('sd_admin_theme', skrg); } catch (e) {}
          document.getElementById('btnTemaAdmin').innerHTML = Ikon(skrg === 'dark' ? 'sun' : 'moon', 17);
        };

        document.getElementById('btnSegarkanData').onclick = function () {
          var def = HalamanAdmin[AppRouter.halAktif];
          if (!def) return;
          Promise.all(def.muat({}).map(function (q) { return Q(q[0], q[1], { paksa: true }); }))
            .then(function () {
              Toast.tampil('Data terbaru berhasil dimuat dari server.', 'ok');
              AppRouter.muatUlang();
            }).catch(function (er) { Toast.tampil(er.message, 'err'); });
        };

        /* Idle Prefetch seluruh menu Admin agar klik pertama instan (< 80 ms, 0 tunggu) */
        Data.prefetch(
          ['dashboard', 'playlist', 'jadwal', 'pengaturan'].reduce(function (acc, k) {
            return acc.concat(HalamanAdmin[k].muat({}));
          }, [])
        );
      }

      root.querySelectorAll('[data-nav]').forEach(function (a) {
        a.classList.toggle('active', a.getAttribute('data-nav') === idAktif);
      });
      var elJudul = document.getElementById('admTopTitle');
      if (elJudul && HalamanAdmin[idAktif]) elJudul.textContent = HalamanAdmin[idAktif].judul;
    },
    tampilkan: function (opsi) {
      opsi = opsi || {};
      var rute = this.bacaRute();
      var root = document.getElementById('app');
      var seqIni = ++this.seq;

      if (rute.grup !== 'tv') {
        TVView.bersihkanTimer();
        if (!SholatEngine.simulasi) {
          var ov = document.getElementById('sholatOverlay');
          if (ov) ov.hidden = true;
        }
      }

      if (rute.grup === 'tv') {
        this.halAktif = 'tv';
        TVView.pasang(root);
        return;
      }

      if (rute.grup === 'login') {
        if (Sesi.token) {
          this.ke('#/admin/dashboard');
          return;
        }
        this.halAktif = 'login';
        renderLogin(root);
        return;
      }

      /* Grup Admin: wajib sesi login */
      if (!Sesi.token) {
        this.ke('#/login');
        return;
      }

      this.halAktif = rute.id;
      this.pastikanShellAdmin(root, rute.id);
      var wadah = document.getElementById('admIsi');
      var def = HalamanAdmin[rute.id];
      Data.dipakai = {};

      var skelTimer = null;
      if (opsi.redup) {
        wadah.classList.add('memuat-ulang');
      } else {
        /* Skeleton tertunda 90 ms: bila data sudah di cache SWR, tampil instan tanpa kedip */
        skelTimer = setTimeout(function () {
          if (seqIni !== AppRouter.seq) return;
          wadah.innerHTML =
            '<div class="kpi-grid">' +
              '<div class="skel" style="height:108px"></div><div class="skel" style="height:108px"></div>' +
              '<div class="skel" style="height:108px"></div><div class="skel" style="height:108px"></div>' +
            '</div>' +
            '<div class="skel" style="height:280px"></div>';
        }, 90);
      }

      var buf = document.createElement('div');
      buf.className = 'isi-hal';
      var ctx = {
        el: buf,
        q: {},
        basi: function () { return seqIni !== AppRouter.seq; }
      };

      def.render(ctx).then(function () {
        clearTimeout(skelTimer);
        if (ctx.basi()) return;
        var scrollY = window.scrollY;
        wadah.classList.remove('memuat-ulang');
        wadah.innerHTML = '';
        wadah.appendChild(buf);
        if (opsi.jagaScroll) window.scrollTo(0, scrollY);
      }).catch(function (er) {
        clearTimeout(skelTimer);
        if (ctx.basi()) return;
        wadah.classList.remove('memuat-ulang');
        wadah.innerHTML = '<div class="card empty-state"><b>Gagal memuat data</b><p>' + esc(er.message) + '</p><button type="button" class="btn btn-primary" onclick="location.reload()">Coba Lagi</button></div>';
      });
    },
    muatUlang: function () {
      this.tampilkan({ redup: true, jagaScroll: true });
    },
    segarkanDiam: SD.debounce(function () {
      if (AppRouter.halAktif && HalamanAdmin[AppRouter.halAktif]) {
        AppRouter.tampilkan({ redup: false, jagaScroll: true });
      }
    }, 120)
  };

  window.AppRouter = AppRouter;

  /* ---------- Prefetch Niat saat Kursor / Sentuhan Mendekati Menu (Turbo2 §4.4) ---------- */
  var niatTerakhir = {};
  ['mouseover', 'touchstart', 'focusin'].forEach(function (ev) {
    document.addEventListener(ev, function (e) {
      var a = e.target.closest && e.target.closest('a[href^="#/admin/"]');
      if (!a || !Sesi.token) return;
      var id = a.getAttribute('href').split('/')[2];
      var def = HalamanAdmin[id];
      if (!def || !def.muat || Date.now() - (niatTerakhir[id] || 0) < 30000) return;
      niatTerakhir[id] = Date.now();
      Data.prefetch(def.muat({}), true);
    }, { passive: true });
  });

  /* ---------- Detak Global 1 Detik untuk Simulasi Overlay Sholat di Panel Admin ---------- */
  setInterval(function () {
    if (SholatEngine.simulasi) SholatEngine.tick(null);
  }, 1000);

  /* ---------- Inisialisasi Aplikasi (F5 Tanpa Menunggu — Turbo2 §4.3) ---------- */
  function mulaiAplikasi() {
    var punyaSesi = Sesi.muatAwal();
    var bootLama = Sesi.bootTersimpan();
    if (punyaSesi) {
      Data.pulihkanSesi();
      if (bootLama) Sesi.terapkanBoot(bootLama);
      API.panggil('auth.boot', {}, { diam: true })
        .then(function (b) { Sesi.terapkanBoot(b); })
        .catch(function (er) { if (er.code === 'AUTH_REQUIRED') Sesi.berakhir(er.message); });
    }
    window.addEventListener('hashchange', function () { AppRouter.tampilkan(); });
    AppRouter.tampilkan();

    if ('serviceWorker' in navigator && /^https?:/.test(location.protocol)) {
      navigator.serviceWorker.register('./sw.js').catch(function () {});
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mulaiAplikasi);
  } else {
    mulaiAplikasi();
  }
})();
