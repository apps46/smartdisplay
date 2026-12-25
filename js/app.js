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

  var LOGO_VEKTOR_BANJAR = './img/logo-banjar.svg';
  var ID_LOGO_LAMA_LOWRES = '1abye0xVSriUwO_mWsQ-YuAIIl1B3B7CP';

  function normalisasiUrlGambar(url) {
    var s = String(url || '').trim();
    if (!s || s.indexOf('data:') === 0) return s;
    if (s.indexOf('drive.google.com') >= 0 && s.indexOf('/thumbnail?') < 0) {
      var id = ekstrakDriveId(s);
      if (id) return 'https://drive.google.com/thumbnail?id=' + id + '&sz=w1920';
    }
    return s;
  }

  /* Khusus Logo Instansi: Otomatis Upgrade ke Vektor SVG Anti-Pecah / Resolusi Asli Penuh (=s0 / s2560) */
  function resolusiUrlLogoTajam(url) {
    var s = String(url || '').trim();
    if (!s) return '';
    if (s === 'vector:banjar' || s.indexOf('logo-banjar.svg') >= 0 || s.indexOf(ID_LOGO_LAMA_LOWRES) >= 0) {
      return LOGO_VEKTOR_BANJAR;
    }
    if (s.indexOf('data:') === 0) return s;
    var id = ekstrakDriveId(s);
    if (id) {
      return 'https://lh3.googleusercontent.com/d/' + id + '=s0';
    }
    return s;
  }

  function urlAlternatifDrive(url, resolusiPenuh) {
    var s = String(url || '').trim();
    if (s.indexOf(ID_LOGO_LAMA_LOWRES) >= 0) return LOGO_VEKTOR_BANJAR;
    var id = ekstrakDriveId(s);
    if (!id) return '';
    return resolusiPenuh
      ? ('https://drive.google.com/thumbnail?id=' + id + '&sz=s2560')
      : ('https://lh3.googleusercontent.com/d/' + id + '=w1600');
  }

  function pasangFallbackGambar(imgEl, rawUrl, finalFallbackFn, resolusiPenuh) {
    if (!imgEl) return;
    var sudahCobaAlt = false;
    var altDrive = urlAlternatifDrive(rawUrl, resolusiPenuh);
    imgEl.onerror = function () {
      if (!sudahCobaAlt && altDrive && imgEl.src !== altDrive) {
        sudahCobaAlt = true;
        imgEl.src = altDrive;
        return;
      }
      imgEl.onerror = null;
      if (typeof finalFallbackFn === 'function') finalFallbackFn();
    };
  }

  /* ---------- Kompresi Gambar Client-Side via Canvas (Ultra-HD Bicubic High Quality & Vektor SVG Utuh) ---------- */
  function kompresGambar(file, maxW, maxH, jagaTransparan) {
    maxW = maxW || 1920;
    maxH = maxH || 1080;
    return new Promise(function (resolve, reject) {
      if (!file || !/^image\//.test(file.type)) {
        reject(new Error('Pilih berkas gambar berformat SVG, PNG, JPG, atau WebP.'));
        return;
      }
      var reader = new FileReader();
      reader.onerror = function () { reject(new Error('Gagal membaca berkas gambar.')); };
      reader.onload = function () {
        /* Bila berkas adalah Vektor SVG, pertahankan 100% vektor murni tanpa rasterisasi canvas agar tidak pernah pecah di TV 4K/8K */
        if (file.type === 'image/svg+xml' || /\.svg$/i.test(file.name || '')) {
          resolve(reader.result);
          return;
        }
        var img = new Image();
        img.onerror = function () { reject(new Error('Berkas gambar rusak atau tidak didukung.')); };
        img.onload = function () {
          var w = img.width, h = img.height;
          var r = Math.min(1, maxW / w, maxH / h);
          /* Bila logo bitmap beresolusi kecil (< 600px) diunggah untuk TV besar, tingkatkan kanvas multi-step bicubic high-quality */
          if (jagaTransparan && Math.max(w, h) < 600 && Math.max(w, h) > 0) {
            r = Math.min(2.5, 1200 / Math.max(w, h));
          }
          var cw = Math.max(1, Math.round(w * r)), ch = Math.max(1, Math.round(h * r));
          var cv = document.createElement('canvas');
          cv.width = cw;
          cv.height = ch;
          var ctx = cv.getContext('2d');
          ctx.imageSmoothingEnabled = true;
          if ('imageSmoothingQuality' in ctx) ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, 0, 0, cw, ch);
          var pakaiPng = jagaTransparan || ((file.type === 'image/png' || file.type === 'image/webp') && cw <= 2048);
          var mimeOut = pakaiPng ? 'image/png' : 'image/jpeg';
          resolve(pakaiPng ? cv.toDataURL('image/png') : cv.toDataURL(mimeOut, 0.9));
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
     MESIN PENGINGAT WAKTU SHOLAT, PEMUTAR SUARA ADZAN, & ANIMASI KALIGRAFI
     ============================================================================ */
  var URUTAN_SHOLAT = ['Subuh', 'Dzuhur', 'Ashar', 'Maghrib', 'Isya'];

  /* Lafadz Adzan tersinkronisasi presisi dengan timestamp berkas audio/adzan.m4a (03:28) */
  var LAFADZ_ADZAN = [
    { mulai: 0, arab: 'اللّٰهُ أَكْبَرُ اللّٰهُ أَكْبَرُ', latin: 'Allāhu Akbar, Allāhu Akbar', arti: 'Allah Maha Besar, Allah Maha Besar' },
    { mulai: 36, arab: 'أَشْهَدُ أَنْ لَا إِلٰهَ إِلَّا اللّٰهُ', latin: 'Asyhadu an lā ilāha illallāh', arti: 'Aku bersaksi bahwa tiada Tuhan selain Allah' },
    { mulai: 73, arab: 'أَشْهَدُ أَنَّ مُحَمَّدًا رَسُولُ اللّٰهِ', latin: 'Asyhadu anna Muḥammadar Rasūlullāh', arti: 'Aku bersaksi bahwa Nabi Muhammad adalah utusan Allah' },
    { mulai: 119, arab: 'حَيَّ عَلَى الصَّلَاةِ', latin: 'Ḥayya ‘alaṣ-ṣalāh', arti: 'Marilah menunaikan ibadah sholat' },
    { mulai: 151, arab: 'حَيَّ عَلَى الْفَلَاحِ', latin: 'Ḥayya ‘alal-falāḥ', arti: 'Marilah menuju kemenangan & kebahagiaan' },
    { mulai: 186, arab: 'اللّٰهُ أَكْبَرُ اللّٰهُ أَكْبَرُ', latin: 'Allāhu Akbar, Allāhu Akbar', arti: 'Allah Maha Besar, Allah Maha Besar' },
    { mulai: 198, arab: 'لَا إِلٰهَ إِلَّا اللّٰهُ', latin: 'Lā ilāha illallāh', arti: 'Tiada Tuhan selain Allah' }
  ];

  function apakahSuaraAdzanAktif(cfg) {
    if (!cfg) return true;
    if (cfg.Suara_Adzan_Aktif !== undefined && cfg.Suara_Adzan_Aktif !== '') {
      return String(cfg.Suara_Adzan_Aktif).toUpperCase() !== 'FALSE';
    }
    return String(cfg.Durasi_Masuk_Waktu_Detik || '').toUpperCase().indexOf('MUTE') < 0;
  }

  function formatMmSs(detik) {
    var d = Math.max(0, Math.floor(Number(detik) || 0));
    return String(Math.floor(d / 60)).padStart(2, '0') + ':' + String(d % 60).padStart(2, '0');
  }

  var AdzanAudio = {
    el: null,
    durasi: 208.6,
    aktifKey: '',
    diblokir: false,
    sudahUnlock: false,
    selesaiKey: '',
    siapkan: function () {
      var self = this;
      if (this.el) return this.el;
      try {
        var a = new Audio('./audio/adzan.m4a');
        a.preload = 'metadata';
        a.onloadedmetadata = function () {
          if (a.duration && isFinite(a.duration) && a.duration > 15) {
            self.durasi = a.duration;
          }
        };
        a.onplay = function () { self.diblokir = false; };
        a.onended = function () {
          var k = self.aktifKey;
          self.selesaiKey = k;
          self.aktifKey = '';
          setTimeout(function () {
            if (SholatEngine.simulasi && k === 'SIMULASI') {
              SholatEngine.tutupSimulasi();
            } else if (k) {
              SholatEngine.terakhirDitutupKey = k;
              SholatEngine.tick((TVView.bundle && TVView.bundle.sholat) || null);
            }
          }, 1600);
        };
        this.el = a;
      } catch (e) {}
      return this.el;
    },
    bukaKunciInteraksi: function () {
      if (this.sudahUnlock) return;
      var a = this.siapkan();
      if (!a) return;
      /* Jangan ganggu bila adzan sedang berkumandang */
      if (this.aktifKey && !a.paused) {
        this.sudahUnlock = true;
        return;
      }
      var self = this;
      try {
        a.muted = true;
        var p = a.play();
        if (p && p.then) {
          p.then(function () {
            if (!self.aktifKey) {
              a.pause();
              a.currentTime = 0;
            }
            a.muted = false;
            self.sudahUnlock = true;
          }).catch(function () { a.muted = false; });
        } else {
          a.muted = false;
          this.sudahUnlock = true;
        }
      } catch (e) { a.muted = false; }
    },
    putar: function (keyUnik, offsetDetik) {
      var self = this;
      var a = this.siapkan();
      if (!a) return;
      if (this.selesaiKey === keyUnik) return;
      if (this.aktifKey === keyUnik && !a.paused) return;

      var gantiKey = this.aktifKey !== keyUnik;
      this.aktifKey = keyUnik;
      a.muted = false;
      a.volume = 1;
      try {
        var off = Math.max(0, Number(offsetDetik) || 0);
        if (off > 3 && off < (this.durasi - 3) && Math.abs((a.currentTime || 0) - off) > 3) {
          a.currentTime = off;
        } else if (gantiKey || off <= 3 || a.ended) {
          a.currentTime = 0;
        }
      } catch (e) {}

      var pr = a.play();
      if (pr && pr.catch) {
        pr.then(function () {
          self.diblokir = false;
          self.sudahUnlock = true;
          var btnUn = document.getElementById('btnUnmuteAdzan');
          if (btnUn) btnUn.hidden = true;
        }).catch(function () {
          self.diblokir = true;
          var btnUn = document.getElementById('btnUnmuteAdzan');
          if (btnUn) btnUn.hidden = false;
        });
      }
    },
    paksaBunyiKlik: function () {
      var a = this.siapkan();
      if (!a || !this.aktifKey) return;
      var self = this;
      a.muted = false;
      a.volume = 1;
      a.play().then(function () {
        self.diblokir = false;
        self.sudahUnlock = true;
        var btnUn = document.getElementById('btnUnmuteAdzan');
        if (btnUn) btnUn.hidden = true;
      }).catch(function () {});
    },
    henti: function () {
      this.aktifKey = '';
      this.diblokir = false;
      if (!this.el) return;
      try {
        this.el.pause();
        this.el.currentTime = 0;
      } catch (e) {}
    }
  };

  /* Unlock izin audio browser otomatis pada klik/sentuhan pertama di mana saja */
  ['pointerdown', 'keydown', 'touchstart'].forEach(function (ev) {
    document.addEventListener(ev, function () { AdzanAudio.bukaKunciInteraksi(); }, { passive: true });
  });

  function ambilLafadzSaatIni(detikBerjalan, denganSuara, namaSholat) {
    if (!denganSuara) {
      var daftarPesan = [
        { arab: 'حَيَّ عَلَى الصَّلَاةِ • حَيَّ عَلَى الْفَلَاحِ', latin: 'Telah Masuk Waktu Sholat ' + namaSholat, arti: 'Mari menunaikan ibadah sholat tepat pada waktunya dengan khusyuk.' },
        { arab: 'إِنَّ الصَّلَاةَ كَانَتْ عَلَى الْمُؤْمِنِينَ كِتَابًا مَوْقُوتًا', latin: 'QS. An-Nisa: 103', arti: 'Sesungguhnya sholat itu adalah kewajiban yang ditentukan waktunya atas orang-orang beriman.' },
        { arab: 'اللّٰهُمَّ رَبَّ هٰذِهِ الدَّعْوَةِ التَّامَّةِ', latin: 'Doa Memasuki Waktu Sholat', arti: 'Semoga Allah senantiasa melimpahkan keberkahan dan keselamatan bagi kita semua.' }
      ];
      return daftarPesan[Math.floor(Math.max(0, detikBerjalan) / 7) % daftarPesan.length];
    }
    var aktif = LAFADZ_ADZAN[0];
    for (var i = 0; i < LAFADZ_ADZAN.length; i++) {
      if (detikBerjalan >= LAFADZ_ADZAN[i].mulai) aktif = LAFADZ_ADZAN[i];
    }
    return aktif;
  }

  function bangunPartikelAdzanHtml() {
    var titik = [
      [8, 6, 10, 0, 18], [16, 4, 13, -3, -16], [25, 7, 9, -6, 22], [34, 5, 12, -2, -20],
      [44, 6, 11, -8, 15], [56, 5, 14, -4, -18], [66, 7, 10, -1, 24], [75, 4, 12, -5, -14],
      [84, 6, 9, -7, 16], [92, 5, 11, -2.5, -22]
    ];
    return '<div class="adzan-particles" aria-hidden="true">' +
      titik.map(function (p) {
        return '<i class="adzan-mote" style="--x:' + p[0] + '%;--sz:' + p[1] + 'px;--dur:' + p[2] + 's;--del:' + p[3] + 's;--dx:' + p[4] + 'px"></i>';
      }).join('') +
    '</div>';
  }

  function bangunMandalaAdzanSvg() {
    return (
      '<svg class="adzan-mandala-svg" viewBox="0 0 260 260" fill="none" aria-hidden="true">' +
        '<circle cx="130" cy="130" r="122" stroke="rgba(251,191,36,0.28)" stroke-width="1" stroke-dasharray="4 7"/>' +
        '<rect x="44" y="44" width="172" height="172" rx="14" stroke="rgba(52,211,153,0.26)" stroke-width="1.2"/>' +
        '<rect x="44" y="44" width="172" height="172" rx="14" transform="rotate(45 130 130)" stroke="rgba(251,191,36,0.26)" stroke-width="1.2"/>' +
      '</svg>'
    );
  }

  var SholatEngine = {
    simulasi: null,
    terakhirDitutupKey: '',
    lafadzIdxTerakhir: '',
    hitungBerikutnya: function (sholatData, nowDate) {
      if (!sholatData || !sholatData.waktu) return null;
      var d = nowDate || new Date();
      var detikSkrg = d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds();
      var pertama = null;
      var cfg = (TVView && TVView.bundle && TVView.bundle.pengaturan) || {};
      var suaraOn = sholatData.suaraAdzan !== undefined ? !!sholatData.suaraAdzan : apakahSuaraAdzanAktif(cfg);
      var durAdzan = suaraOn ? (Math.ceil(AdzanAudio.durasi || 209) + 2) : (sholatData.adzanDetik || 120);
      for (var i = 0; i < URUTAN_SHOLAT.length; i++) {
        var nm = URUTAN_SHOLAT[i];
        var jam = sholatData.waktu[nm];
        var m = String(jam || '').match(/^(\d{1,2}):(\d{2})/);
        if (!m) continue;
        var targetDetik = parseInt(m[1], 10) * 3600 + parseInt(m[2], 10) * 60;
        if (!pertama) pertama = { nama: nm, jam: jam, selisih: targetDetik + 86400 - detikSkrg };
        if (targetDetik >= detikSkrg - durAdzan) {
          return { nama: nm, jam: jam, targetDetik: targetDetik, selisih: targetDetik - detikSkrg };
        }
      }
      return pertama;
    },
    mulaiSimulasi: function (sholatCfg) {
      AdzanAudio.siapkan();
      AdzanAudio.henti();
      AdzanAudio.selesaiKey = '';
      var dur = (sholatCfg && sholatCfg.countdownDetik != null) ? Number(sholatCfg.countdownDetik) : 60;
      var suaraOn = sholatCfg && sholatCfg.suaraAdzan !== undefined ? !!sholatCfg.suaraAdzan : true;
      var durAdzanSim = suaraOn
        ? (Math.ceil(AdzanAudio.durasi || 209) + 3)
        : Math.max(15, Number((sholatCfg && sholatCfg.adzanDetik) || 30));
      var now = Date.now();
      var nextInfo = this.hitungBerikutnya(sholatCfg, new Date()) || { nama: 'Dzuhur', jam: '12:24' };
      this.simulasi = {
        nama: nextInfo.nama,
        jam: nextInfo.jam,
        zona: (sholatCfg && sholatCfg.zona) || 'WITA',
        waktu: (sholatCfg && sholatCfg.waktu) || { Subuh: '04:50', Dzuhur: '12:24', Ashar: '15:50', Maghrib: '18:33', Isya: '19:48' },
        mulaiMs: now,
        targetMs: now + dur * 1000,
        selesaiMs: now + (dur + durAdzanSim) * 1000,
        countdownDetik: Math.max(1, dur),
        adzanDetik: durAdzanSim,
        suaraAdzan: suaraOn,
        temaWallpaper: (sholatCfg && sholatCfg.temaWallpaper) || 'masjid_malam',
        urlWallpaperKustom: (sholatCfg && sholatCfg.urlWallpaperKustom) || ''
      };
      this.tick(sholatCfg);
    },
    tutupSimulasi: function () {
      this.simulasi = null;
      this.lafadzIdxTerakhir = '';
      AdzanAudio.henti();
      var ov = document.getElementById('sholatOverlay');
      if (ov) {
        ov.hidden = true;
        ov.classList.remove('fase-masuk');
        ov.innerHTML = '';
        ov.dataset.mode = '';
      }
      if (typeof TVView !== 'undefined' && TVView) {
        TVView.lanjutkanMedia();
      }
    },
    tick: function (sholatData) {
      var ov = document.getElementById('sholatOverlay');
      if (!ov) return;
      AdzanAudio.siapkan();

      var state = null;
      var now = new Date();
      var nowMs = now.getTime();
      var cfgPub = (typeof TVView !== 'undefined' && TVView.bundle && TVView.bundle.pengaturan) || {};

      if (this.simulasi) {
        if (nowMs >= this.simulasi.selesaiMs) {
          this.tutupSimulasi();
          return;
        }
        var sisaSim = Math.ceil((this.simulasi.targetMs - nowMs) / 1000);
        state = {
          isSim: true,
          keyUnik: 'SIMULASI',
          nama: this.simulasi.nama,
          jam: this.simulasi.jam,
          zona: this.simulasi.zona,
          waktu: this.simulasi.waktu,
          sisaDetik: sisaSim,
          elapsedAdzan: Math.max(0, (nowMs - this.simulasi.targetMs) / 1000),
          totalCountdown: this.simulasi.countdownDetik,
          totalAdzan: this.simulasi.adzanDetik,
          suaraAdzan: this.simulasi.suaraAdzan,
          bg: window.ambilWallpaperUrl(this.simulasi.temaWallpaper, this.simulasi.urlWallpaperKustom)
        };
      } else if (sholatData && sholatData.aktif && sholatData.waktu) {
        var detikSkrg = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
        var cd = sholatData.countdownDetik || 60;
        var suaraOnLive = sholatData.suaraAdzan !== undefined ? !!sholatData.suaraAdzan : apakahSuaraAdzanAktif(cfgPub);
        var adz = suaraOnLive
          ? (Math.ceil(AdzanAudio.durasi || 209) + 2)
          : (sholatData.adzanDetik || 120);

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
              waktu: sholatData.waktu,
              sisaDetik: diff,
              elapsedAdzan: Math.max(0, -diff),
              totalCountdown: cd,
              totalAdzan: adz,
              suaraAdzan: suaraOnLive,
              bg: window.ambilWallpaperUrl(sholatData.temaWallpaper, sholatData.urlWallpaperKustom)
            };
            break;
          }
        }
      }

      if (!state) {
        if (!ov.hidden) {
          ov.hidden = true;
          ov.classList.remove('fase-masuk');
          ov.innerHTML = '';
          ov.dataset.mode = '';
          this.lafadzIdxTerakhir = '';
          AdzanAudio.henti();
          TVView.lanjutkanMedia();
        }
        return;
      }

      TVView.jedaMedia();
      var fase = state.sisaDetik > 0 ? 'countdown' : 'masuk';

      /* Kelola pemutaran berkas suara Adzan tepat setelah hitung mundur 1 menit selesai */
      if (fase === 'masuk' && state.suaraAdzan) {
        AdzanAudio.putar(state.keyUnik, state.isSim ? 0 : state.elapsedAdzan);
      } else {
        AdzanAudio.henti();
      }

      var durAudioAsli = Math.max(15, AdzanAudio.durasi || 208.6);
      var posisiDetik = (fase === 'masuk' && state.suaraAdzan && AdzanAudio.el && !AdzanAudio.el.paused)
        ? AdzanAudio.el.currentTime
        : state.elapsedAdzan;
      var totalDurMasuk = state.suaraAdzan ? durAudioAsli : state.totalAdzan;

      var r = 104;
      var keliling = 2 * Math.PI * r;
      var rasio = fase === 'countdown'
        ? Math.max(0, Math.min(1, state.sisaDetik / Math.max(1, state.totalCountdown)))
        : Math.max(0.03, Math.min(1, posisiDetik / Math.max(1, totalDurMasuk)));
      var offset = keliling * (1 - rasio);

      var mm = String(Math.floor(Math.max(0, state.sisaDetik) / 60)).padStart(2, '0');
      var ss = String(Math.max(0, state.sisaDetik) % 60).padStart(2, '0');
      var teksTimer = fase === 'countdown' ? (mm + ':' + ss) : 'ADZAN';
      var teksDurasiAdzan = state.suaraAdzan
        ? ('🔊 ' + formatMmSs(posisiDetik) + ' / ' + formatMmSs(durAudioAsli))
        : ('Sisa ' + formatMmSs(Math.max(0, totalDurMasuk - posisiDetik)));

      var lafadz = ambilLafadzSaatIni(posisiDetik, state.suaraAdzan, state.nama);
      var modeKey = fase + '_' + state.nama + '_' + (state.suaraAdzan ? 'on' : 'off');

      if (ov.hidden || ov.dataset.mode !== modeKey) {
        ov.hidden = false;
        ov.dataset.mode = modeKey;
        ov.classList.toggle('fase-masuk', fase === 'masuk');
        ov.style.backgroundImage = 'url("' + state.bg.replace(/"/g, '%22') + '")';
        this.lafadzIdxTerakhir = lafadz.arab;

        var eqBarsHtml = fase === 'masuk'
          ? '<div class="adzan-eq ' + (state.suaraAdzan ? '' : 'diam') + '" aria-hidden="true">' +
              [[13, 0.7, 0], [20, 0.55, 0.15], [16, 0.8, 0.3], [22, 0.6, 0.1], [18, 0.75, 0.25], [22, 0.5, 0.05], [15, 0.85, 0.2], [19, 0.65, 0.35], [12, 0.72, 0.12]].map(function (b) {
                return '<i style="--eq-h:' + b[0] + 'px;--eq-d:' + b[1] + 's;--eq-dl:' + b[2] + 's"></i>';
              }).join('') +
            '</div>' +
            '<div class="adzan-dur-chip" id="sholatAdzanDurTxt">' + esc(teksDurasiAdzan) + '</div>'
          : '';

        var stripHtml = state.waktu
          ? '<div class="sholat-overlay-strip">' +
              URUTAN_SHOLAT.map(function (wNm) {
                var on = wNm === state.nama;
                return (
                  '<div class="sholat-ov-item ' + (on ? 'on' : '') + '">' +
                    '<div style="color:' + (on ? '#F59E0B' : '#38BDF8') + ';margin-bottom:2px">' + window.IkonSholat(wNm, 15) + '</div>' +
                    '<small>' + wNm + '</small><b>' + esc(state.waktu[wNm] || '--:--') + '</b>' +
                  '</div>'
                );
              }).join('') +
            '</div>'
          : '';

        ov.innerHTML =
          (fase === 'masuk' ? bangunPartikelAdzanHtml() : '') +
          (state.isSim
            ? '<button type="button" class="sholat-close-sim" id="btnCloseSim">✕ Tutup Pratinjau</button>'
            : '') +
          '<div class="sholat-stage-wrap">' +
            '<div class="sholat-box ' + (fase === 'masuk' ? 'is-adzan' : '') + '">' +
              '<span class="sholat-lantern left">' + Ikon('lantern', 32, 'anim-lantern-sway') + '</span>' +
              '<span class="sholat-lantern right">' + Ikon('lantern', 32, 'anim-lantern-sway') + '</span>' +
              '<div class="sholat-hero-emblem">' + window.IkonSholat(state.nama, 28) + '</div>' +
              '<span class="sholat-pill">' + Ikon(fase === 'masuk' && state.suaraAdzan ? 'volume' : 'mosque', 14) + ' ' +
                (fase === 'masuk' ? (state.suaraAdzan ? 'ADZAN SEDANG BERKUMANDANG' : 'WAKTU SHOLAT TELAH TIBA') : 'PENGINGAT WAKTU SHOLAT') +
              '</span>' +
              '<h1>' + (fase === 'countdown' ? 'Menuju Waktu Sholat ' : 'Telah Masuk Waktu Sholat ') + esc(state.nama) + '</h1>' +
              '<div class="sholat-jam-target">' + Ikon('clock', 15) + ' ' + esc(state.jam) + ' ' + esc(state.zona) + '</div>' +
              '<div class="sholat-ring-wrap">' +
                (fase === 'masuk'
                  ? '<span class="adzan-ripple r1"></span><span class="adzan-ripple r2"></span>' + bangunMandalaAdzanSvg()
                  : '') +
                '<svg class="sholat-ring-svg" viewBox="0 0 250 250">' +
                  '<circle cx="125" cy="125" r="116" fill="none" stroke="' + (fase === 'masuk' ? 'rgba(52,211,153,0.24)' : 'rgba(245,158,11,0.22)') + '" stroke-width="1.5" stroke-dasharray="6 8"/>' +
                  '<circle cx="125" cy="125" r="' + r + '" fill="none" stroke="rgba(42,63,95,0.55)" stroke-width="7"/>' +
                  '<circle id="sholatRingProg" cx="125" cy="125" r="' + r + '" fill="none" stroke="' + (fase === 'countdown' ? '#F59E0B' : '#10B981') + '" stroke-width="7" stroke-linecap="round" stroke-dasharray="' + keliling.toFixed(1) + '" stroke-dashoffset="' + offset.toFixed(1) + '"/>' +
                '</svg>' +
                '<div class="sholat-ring-center">' +
                  '<div id="sholatTimerTxt" class="sholat-timer ' + (fase === 'masuk' ? 'masuk' : '') + '">' + teksTimer + '</div>' +
                  eqBarsHtml +
                '</div>' +
              '</div>' +
              (fase === 'countdown'
                ? '<p class="sholat-msg">Mari bersiap menunaikan ibadah sholat tepat waktu.</p>'
                : '<div class="adzan-lafadz-card" id="adzanLafadzBox">' +
                    '<div class="adzan-arab" id="adzanArabTxt">' + esc(lafadz.arab) + '</div>' +
                    '<div class="adzan-latin" id="adzanLatinTxt">' + esc(lafadz.latin) + '</div>' +
                    '<div class="adzan-arti" id="adzanArtiTxt">' + esc(lafadz.arti) + '</div>' +
                  '</div>' +
                  (state.suaraAdzan
                    ? '<button type="button" class="adzan-unmute-btn" id="btnUnmuteAdzan" ' + (AdzanAudio.diblokir ? '' : 'hidden') + '>' + Ikon('volume', 15) + ' Klik untuk Mengaktifkan Suara Adzan</button>'
                    : '')) +
              stripHtml +
            '</div>' +
            '<div class="sholat-foot-note"><i></i> ' +
              (fase === 'masuk' && state.suaraAdzan
                ? 'Layar akan kembali otomatis ke menu utama segera setelah kumandang adzan selesai'
                : 'Layar akan kembali otomatis setelah penanda waktu sholat selesai') +
            '</div>' +
          '</div>';

        var btnC = document.getElementById('btnCloseSim');
        if (btnC) btnC.onclick = function (ev) { ev.stopPropagation(); SholatEngine.tutupSimulasi(); };
        var btnUnm = document.getElementById('btnUnmuteAdzan');
        if (btnUnm) btnUnm.onclick = function () { AdzanAudio.paksaBunyiKlik(); };
        ov.onclick = function () {
          if (AdzanAudio.diblokir) AdzanAudio.paksaBunyiKlik();
        };
      } else {
        var elT = document.getElementById('sholatTimerTxt');
        var elR = document.getElementById('sholatRingProg');
        var elDur = document.getElementById('sholatAdzanDurTxt');
        var btnUn2 = document.getElementById('btnUnmuteAdzan');
        if (elT) elT.textContent = teksTimer;
        if (elR) elR.setAttribute('stroke-dashoffset', offset.toFixed(1));
        if (elDur) elDur.textContent = teksDurasiAdzan;
        if (btnUn2) btnUn2.hidden = !AdzanAudio.diblokir;

        if (fase === 'masuk' && this.lafadzIdxTerakhir !== lafadz.arab) {
          this.lafadzIdxTerakhir = lafadz.arab;
          var boxL = document.getElementById('adzanLafadzBox');
          if (boxL) {
            boxL.style.animation = 'none';
            void boxL.offsetWidth;
            boxL.style.animation = '';
          }
          var elAr = document.getElementById('adzanArabTxt');
          var elLt = document.getElementById('adzanLatinTxt');
          var elAt = document.getElementById('adzanArtiTxt');
          if (elAr) elAr.textContent = lafadz.arab;
          if (elLt) elLt.textContent = lafadz.latin;
          if (elAt) elAt.textContent = lafadz.arti;
        }
      }
    }
  };

  function formatEtaSholat(selisihDetik) {
    if (selisihDetik == null) return '';
    if (selisihDetik <= 0) return 'Masuk Waktu';
    var mnt = Math.ceil(selisihDetik / 60);
    if (mnt < 60) return mnt + ' mnt lagi';
    var j = Math.floor(mnt / 60);
    var s = mnt % 60;
    return j + 'j ' + (s > 0 ? s + 'm' : '');
  }

  function hitungDurasiTicker(teksPolos, kecepatan) {
    var len = Math.max(60, String(teksPolos || '').length * 2);
    var faktor = kecepatan === 'Cepat' ? 7.5 : (kecepatan === 'Lambat' ? 3.2 : 5.0);
    return Math.max(16, Math.min(120, Math.round(len / faktor))) + 's';
  }

  function ukuranDasarRunningText(ukuran) {
    var bersih = String(ukuran || 'Besar').split('|')[0];
    if (bersih === 'Normal' || bersih === 'Ekstra' || bersih === 'Besar') return bersih;
    return 'Besar';
  }

  function ukuranFontTicker(ukuran) {
    var u = ukuranDasarRunningText(ukuran);
    if (u === 'Normal') return 'clamp(19px, 1.75vw, 24px)';
    if (u === 'Ekstra') return 'clamp(27px, 2.55vw, 36px)';
    return 'clamp(23px, 2.18vw, 31px)';
  }

  function apakahSuaraYoutubeFull(cfg) {
    if (!cfg) return false;
    if (cfg.Suara_Youtube !== undefined && cfg.Suara_Youtube !== '') {
      return String(cfg.Suara_Youtube).toUpperCase() === 'FULL';
    }
    return String(cfg.Ukuran_Running_Text || '').toUpperCase().indexOf('YT_FULL') >= 0;
  }

  function ambilTemaDisplayTv(cfg) {
    if (!cfg) return 'klasik';
    if (cfg.Tema_Display_TV !== undefined && cfg.Tema_Display_TV !== '') {
      return String(cfg.Tema_Display_TV).toLowerCase() === 'sasirangan' ? 'sasirangan' : 'klasik';
    }
    return String(cfg.Ukuran_Running_Text || '').toLowerCase().indexOf('tema_sasirangan') >= 0 ? 'sasirangan' : 'klasik';
  }

  function paketUkuranTeksDenganYoutube(ukuranDasar, suaraFull, temaTv) {
    var tm = temaTv || 'klasik';
    return ukuranDasarRunningText(ukuranDasar) + '|' + (suaraFull ? 'YT_FULL' : 'YT_MUTE') + '|TEMA_' + (tm === 'sasirangan' ? 'sasirangan' : 'klasik');
  }

  /* ---------- Pengendali IFrame YouTube (Matikan Subtitle CC 100% & Atur Bisu / Suara Full) ---------- */
  var YTController = {
    terakhirState: -1,
    timerCekAutoplay: null,
    kirim: function (iframe, func, args) {
      if (!iframe || !iframe.contentWindow) return;
      try {
        iframe.contentWindow.postMessage(JSON.stringify({
          event: 'command',
          func: func,
          args: args || [],
          id: 'tvYtPlayer'
        }), '*');
      } catch (e) {}
    },
    matikanSubtitle: function (iframe) {
      this.kirim(iframe, 'unloadModule', ['captions']);
      this.kirim(iframe, 'unloadModule', ['cc']);
      this.kirim(iframe, 'setOption', ['captions', 'track', {}]);
      this.kirim(iframe, 'setOption', ['cc', 'track', {}]);
    },
    terapkanSuara: function (iframe, suaraFull) {
      if (!iframe) return;
      this.matikanSubtitle(iframe);
      if (TVView && TVView.dijedaSholat) {
        this.kirim(iframe, 'mute', []);
        this.kirim(iframe, 'pauseVideo', []);
        return;
      }
      if (suaraFull) {
        this.kirim(iframe, 'unMute', []);
        this.kirim(iframe, 'setVolume', [100]);
        this.kirim(iframe, 'playVideo', []);
      } else {
        this.kirim(iframe, 'mute', []);
        this.kirim(iframe, 'setVolume', [0]);
        this.kirim(iframe, 'playVideo', []);
      }
    },
    pasang: function (iframe, suaraFull) {
      var self = this;
      if (!iframe) return;
      clearTimeout(this.timerCekAutoplay);
      this.terakhirState = -1;

      var daftarHandshake = function () {
        if (!iframe.contentWindow) return;
        try {
          iframe.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: 'tvYtPlayer' }), '*');
        } catch (e) {}
        self.terapkanSuara(iframe, suaraFull);
      };

      iframe.onload = function () {
        daftarHandshake();
        setTimeout(daftarHandshake, 700);
        setTimeout(daftarHandshake, 1900);
        if (suaraFull) {
          /* Bila browser TV menahan autoplay bersuara saat baru boot dingin, putar dulu lalu unmute saat interaksi */
          self.timerCekAutoplay = setTimeout(function () {
            if (self.terakhirState !== 1 && self.terakhirState !== 3 && !AdzanAudio.sudahUnlock) {
              self.kirim(iframe, 'mute', []);
              self.kirim(iframe, 'playVideo', []);
            }
          }, 2300);
        }
      };
    }
  };

  window.addEventListener('message', function (e) {
    if (!e || !e.origin || e.origin.indexOf('youtube') < 0) return;
    var data = null;
    try { data = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; } catch (er) { return; }
    if (!data) return;
    var ifr = document.getElementById('tvYtPlayer');
    if (!ifr) return;
    var cfg = (typeof TVView !== 'undefined' && TVView.bundle && TVView.bundle.pengaturan) || {};
    var suaraFull = apakahSuaraYoutubeFull(cfg);
    if (data.event === 'onReady') {
      YTController.terapkanSuara(ifr, suaraFull);
    } else if (data.event === 'infoDelivery' && data.info) {
      if (typeof data.info.playerState === 'number') {
        YTController.terakhirState = data.info.playerState;
        if (data.info.playerState === 1) {
          YTController.matikanSubtitle(ifr);
        }
      }
    }
  });

  ['pointerdown', 'keydown', 'touchstart'].forEach(function (ev) {
    document.addEventListener(ev, function () {
      var ifr = document.getElementById('tvYtPlayer');
      if (!ifr || (TVView && TVView.dijedaSholat)) return;
      var cfg = (TVView && TVView.bundle && TVView.bundle.pengaturan) || {};
      if (apakahSuaraYoutubeFull(cfg)) {
        YTController.terapkanSuara(ifr, true);
      }
    }, { passive: true });
  });

  function labelStatusPegawai(st) {
    var map = { Hadir: 'HADIR', DL: 'DINAS LUAR', Izin: 'IZIN', Sakit: 'SAKIT', TK: 'TANPA KET.' };
    return map[st] || 'HADIR';
  }

  function menitDariJam(jamStr) {
    var m = String(jamStr || '').match(/^(\d{1,2}):(\d{2})/);
    return m ? (parseInt(m[1], 10) * 60 + parseInt(m[2], 10)) : -1;
  }

  function evaluasiStatusJadwal(j, nowDate, hariIniStr) {
    var d = nowDate || new Date();
    var ymdSkrg = hariIniStr || (d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'));
    var tglJ = String((j && j.Tanggal) || '').slice(0, 10);
    var mMulai = menitDariJam(j && j.Waktu_Mulai);
    var mSelesai = menitDariJam(j && j.Waktu_Selesai);
    var mSkrg = d.getHours() * 60 + d.getMinutes();

    if (tglJ && tglJ > ymdSkrg) {
      return { kode: 'upcoming', label: 'AGENDA ' + formatTglPendek(tglJ).toUpperCase(), persen: 0 };
    }
    if (tglJ && tglJ < ymdSkrg) {
      return { kode: 'done', label: 'SELESAI', persen: 100 };
    }
    if (mMulai >= 0 && mSelesai >= mMulai) {
      if (mSkrg >= mMulai && mSkrg <= mSelesai) {
        var dur = Math.max(1, mSelesai - mMulai);
        var pct = Math.min(100, Math.max(8, Math.round(((mSkrg - mMulai) / dur) * 100)));
        return { kode: 'live', label: 'SEDANG BERLANGSUNG', persen: pct };
      }
      if (mSkrg > mSelesai) {
        return { kode: 'done', label: 'SELESAI HARI INI', persen: 100 };
      }
    }
    return { kode: 'upcoming', label: 'AGENDA HARI INI', persen: 0 };
  }

  function renderKartuJadwalStageHtml(listJadwal, step, zona, hariIniStr) {
    var now = new Date();
    if (!listJadwal || !listJadwal.length) {
      return (
        '<div class="tv-jdw-empty">' +
          '<div class="tv-jdw-empty-ic">' + Ikon('calendar', 20) + '</div>' +
          '<div>' +
            '<b>Pelayanan Publik Berjalan Normal</b>' +
            '<small>Belum ada jadwal rapat atau agenda khusus hari ini.</small>' +
          '</div>' +
        '</div>'
      );
    }

    var totalStep = 1 + listJadwal.length;
    var sIdx = ((step % totalStep) + totalStep) % totalStep;

    /* Step 0: Tampilan Daftar Timeline Beranimasi */
    if (sIdx === 0) {
      var tampilList = listJadwal.slice(0, 3);
      return (
        '<div class="tv-jadwal-list">' +
          tampilList.map(function (j, idx) {
            var st = evaluasiStatusJadwal(j, now, hariIniStr);
            var rentang = esc(j.Waktu_Mulai) + (j.Waktu_Selesai && j.Waktu_Selesai !== j.Waktu_Mulai ? ' - ' + esc(j.Waktu_Selesai) : '');
            var cls = st.kode === 'live' ? 'is-live' : (st.kode === 'done' ? 'is-done' : '');
            return (
              '<div class="tv-jdw-item ' + cls + '" style="animation-delay:' + (idx * 0.08).toFixed(2) + 's">' +
                '<span class="time-pill">' + rentang + '</span>' +
                '<div class="tv-jadwal-info">' +
                  '<b>' + esc(j.Nama_Kegiatan) + '</b>' +
                  '<span class="tv-jadwal-loc">' + Ikon('mapPin', 12) + ' ' + esc(j.Lokasi_Ruang || 'Kantor Instansi') +
                    (st.kode === 'live' ? ' • <strong style="color:#6EE7B7">BERLANGSUNG</strong>' : '') +
                  '</span>' +
                '</div>' +
              '</div>'
            );
          }).join('') +
        '</div>'
      );
    }

    /* Step 1..N: Kartu Sorotan Detail Kegiatan Bergantian */
    var item = listJadwal[sIdx - 1];
    var stSpot = evaluasiStatusJadwal(item, now, hariIniStr);
    var jamTeks = esc(item.Waktu_Mulai) + (item.Waktu_Selesai && item.Waktu_Selesai !== item.Waktu_Mulai ? ' – ' + esc(item.Waktu_Selesai) : '') + ' ' + esc(zona || 'WITA');
    return (
      '<div class="tv-jdw-spotlight ' + (stSpot.kode === 'live' ? 'is-live' : '') + '">' +
        '<span class="tv-jdw-spot-wm">' + Ikon('calendar', 78) + '</span>' +
        '<div class="tv-jdw-spot-top">' +
          '<span class="tv-jdw-status-pill ' + stSpot.kode + '"><i></i> ' + esc(stSpot.label) + '</span>' +
          '<span class="tv-jdw-spot-time">' + Ikon('clock', 13) + ' ' + jamTeks + '</span>' +
        '</div>' +
        '<div class="tv-jdw-spot-title">' + esc(item.Nama_Kegiatan) + '</div>' +
        '<div class="tv-jdw-spot-meta">' +
          '<span>' + Ikon('mapPin', 13) + ' ' + esc(item.Lokasi_Ruang || 'Ruang Pelayanan Utama') + '</span>' +
          (item.Keterangan ? '<span style="color:#CBD5E1">' + Ikon('fileText', 13) + ' ' + esc(item.Keterangan) + '</span>' : '') +
        '</div>' +
        (stSpot.kode === 'live'
          ? '<div class="tv-jdw-live-bar"><i style="width:' + stSpot.persen + '%"></i></div>'
          : '') +
      '</div>'
    );
  }

  /* ============================================================================
     1. LAYAR TV PUBLIK (16:9 DIGITAL SIGNAGE)
     ============================================================================ */
  var TVView = {
    bundle: null,
    slideIdx: 0,
    pegStep: 0,
    jdwStep: 0,
    slideTimer: null,
    pegTimer: null,
    jdwTimer: null,
    clockTimer: null,
    syncTimer: null,
    nextSlideAt: 0,
    nextPegAt: 0,
    nextJdwAt: 0,
    dijedaSholat: false,
    pasang: function (root) {
      var self = this;
      this.bersihkanTimer();
      this.dijedaSholat = false;
      var cached = SD.TVStorage.ambil();
      if (cached) {
        this.bundle = cached;
        this.gambar(root);
      } else {
        root.innerHTML = '<div class="tv-screen"><div style="margin:auto;text-align:center;color:#94A3B8">Memuat Layar Informasi Digital…</div></div>';
      }

      /* Selalu ambil bundel segar dari server saat TV dibuka agar perubahan Admin langsung tampil */
      Q('display.bundle', {}, { paksa: true, ttl: 0 }).then(function (d) {
        if (!AppRouter.adalahTv() || !d) return;
        var berubah = !self.bundle || SD.hashData(d) !== SD.hashData(self.bundle);
        self.bundle = d;
        if (berubah || !document.getElementById('tvStageBody')) {
          self.gambar(root);
        }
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
      clearTimeout(this.pegTimer);
      clearTimeout(this.jdwTimer);
      clearInterval(this.clockTimer);
      clearInterval(this.syncTimer);
      this.nextSlideAt = 0;
      this.nextPegAt = 0;
      this.nextJdwAt = 0;
      this.dijedaSholat = false;
    },
    jedaMedia: function () {
      if (this.dijedaSholat) return;
      this.dijedaSholat = true;
      clearTimeout(this.slideTimer);
      clearTimeout(this.pegTimer);
      clearTimeout(this.jdwTimer);
      var vid = document.querySelector('.tv-stage-body video');
      if (vid && !vid.paused) { try { vid.pause(); } catch (e) {} }
      var yt = document.getElementById('tvYtPlayer');
      if (yt) {
        YTController.kirim(yt, 'mute', []);
        YTController.kirim(yt, 'pauseVideo', []);
      }
    },
    lanjutkanMedia: function () {
      if (!this.dijedaSholat) return;
      this.dijedaSholat = false;
      var vid = document.querySelector('.tv-stage-body video');
      if (vid) { try { vid.play(); } catch (e) {} }
      var yt = document.getElementById('tvYtPlayer');
      if (yt) {
        var cfgYt = (this.bundle && this.bundle.pengaturan) || {};
        YTController.terapkanSuara(yt, apakahSuaraYoutubeFull(cfgYt));
      }
      if (AppRouter && AppRouter.adalahTv()) {
        this.jadwalkanSlideBerikut();
        this.jadwalkanPegawaiBerikut();
        this.jadwalkanJadwalBerikut();
      }
    },
    daftarPegawaiRotasi: function () {
      var b = this.bundle || {};
      var cfg = b.pengaturan || {};
      if (String(cfg.Pegawai_Slide_Aktif || 'TRUE').toUpperCase() === 'FALSE') return [];
      return Array.isArray(b.pegawai) ? b.pegawai.filter(function (p) { return p && p.Nama_Pegawai; }) : [];
    },
    detakJam: function () {
      var now = new Date();
      var nowMs = now.getTime();
      var zona = (this.bundle && this.bundle.pengaturan && this.bundle.pengaturan.Zona_Waktu) || 'WITA';
      var hh = String(now.getHours()).padStart(2, '0');
      var mm = String(now.getMinutes()).padStart(2, '0');
      var elJam = document.getElementById('tvClock');
      var elTgl = document.getElementById('tvDateTxt');
      if (elJam) elJam.textContent = hh + ':' + mm + ' ' + zona;
      if (elTgl) elTgl.textContent = formatTanggalIndo(now);
      if (this.bundle && this.bundle.sholat) {
        var nx = SholatEngine.hitungBerikutnya(this.bundle.sholat, now);
        var elEta = document.getElementById('tvSholatEta');
        if (elEta && nx) elEta.textContent = formatEtaSholat(nx.selisih);
        SholatEngine.tick(this.bundle.sholat);
      }

      /* Pemulihan otomatis bila overlay sholat sudah tertutup namun status jeda masih tertinggal */
      var ov = document.getElementById('sholatOverlay');
      if (this.dijedaSholat && (!ov || ov.hidden) && !SholatEngine.simulasi) {
        this.dijedaSholat = false;
      }

      /* Watchdog Berbasis Timestamp: Menjamin Slide & Rotasi Pegawai TIDAK PERNAH Berhenti */
      if (!this.dijedaSholat && AppRouter.adalahTv()) {
        var slides = (this.bundle && this.bundle.playlist) || [];
        if (slides.length > 1) {
          if (!this.nextSlideAt) this.jadwalkanSlideBerikut();
          else if (nowMs >= this.nextSlideAt + 350) {
            this.slideIdx = (this.slideIdx + 1) % slides.length;
            this.renderSlideAktif();
          }
        }
        var listPeg = this.daftarPegawaiRotasi();
        if (listPeg.length > 0) {
          if (!this.nextPegAt) this.jadwalkanPegawaiBerikut();
          else if (nowMs >= this.nextPegAt + 350) {
            this.pegStep = (this.pegStep + 1) % (1 + listPeg.length);
            this.renderPegawaiStep();
          }
        }
        var listJdw = (this.bundle && this.bundle.jadwal) || [];
        if (listJdw.length > 0) {
          if (!this.nextJdwAt) this.jadwalkanJadwalBerikut();
          else if (nowMs >= this.nextJdwAt + 350) {
            this.jdwStep = (this.jdwStep + 1) % (1 + listJdw.length);
            this.renderJadwalStep();
          }
        }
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
      var teksPolos = (b.runningText && b.runningText.length)
        ? b.runningText.map(function (t) { return t.Isi_Pesan; }).join('   ✦   ')
        : 'Selamat Datang di ' + (cfg.Nama_Instansi || 'SmartDisplay');
      var durTicker = hitungDurasiTicker(teksPolos, cfg.Kecepatan_Running_Text || 'Normal');
      var sizeTicker = ukuranFontTicker(cfg.Ukuran_Running_Text || 'Besar');

      var pesanTicker = (b.runningText && b.runningText.length)
        ? b.runningText.map(function (t) { return esc(t.Isi_Pesan); }).join('<span class="ticker-sep">✦</span>')
        : 'Selamat Datang di ' + esc(cfg.Nama_Instansi || 'SmartDisplay');

      var htmlSholatCard = '';
      if (cfg.Sholat_Aktif === 'TRUE' && sholat.waktu) {
        var nmNext = (nextSholat && nextSholat.nama) || 'Dzuhur';
        htmlSholatCard =
          '<section class="tv-card">' +
            '<div class="tv-card-head"><div class="tv-card-title">' + Ikon('mosque', 16) + ' JADWAL SHOLAT BERIKUTNYA</div><span class="tv-card-meta">' + esc(sholat.kotaNama || '') + '</span></div>' +
            '<div class="tv-sholat-hero">' +
              '<div class="tv-sholat-hero-top">' +
                '<div class="tv-sholat-hero-left">' +
                  '<div class="tv-sholat-orb">' + window.IkonSholat(nmNext, 22) + '</div>' +
                  '<div>' +
                    '<div class="tv-sholat-next">' +
                      (nextSholat ? (esc(nextSholat.nama.toUpperCase()) + ' • ' + esc(nextSholat.jam) + ' ' + esc(zona)) : 'JADWAL HARI INI') +
                    '</div>' +
                  '</div>' +
                '</div>' +
                (nextSholat ? '<span class="tv-sholat-eta" id="tvSholatEta">' + esc(formatEtaSholat(nextSholat.selisih)) + '</span>' : '') +
              '</div>' +
              '<div class="tv-sholat-strip">' +
                URUTAN_SHOLAT.map(function (nm) {
                  var isAct = nextSholat && nextSholat.nama === nm;
                  return (
                    '<div class="tv-sholat-box ' + (isAct ? 'active' : '') + '">' +
                      '<span class="sholat-mini-ic">' + window.IkonSholat(nm, 16) + '</span>' +
                      '<small>' + nm + '</small>' +
                      '<b>' + esc(sholat.waktu[nm] || '--:--') + '</b>' +
                    '</div>'
                  );
                }).join('') +
              '</div>' +
            '</div>' +
          '</section>';
      }

      var htmlPegawaiCard = '';
      if (cfg.Info_Pegawai_Aktif !== 'FALSE') {
        htmlPegawaiCard =
          '<section class="tv-card tv-pegawai-card" id="tvPegCard" title="Klik untuk beralih tampilan Kehadiran / Profil Pegawai">' +
            '<div class="tv-card-head">' +
              '<div class="tv-card-title">' + Ikon('users', 16) + ' INFO PEGAWAI &amp; LAYANAN</div>' +
            '</div>' +
            '<div class="tv-peg-progress" id="tvPegProg" hidden><i></i></div>' +
            '<div class="tv-pegawai-stage" id="tvPegStage"></div>' +
          '</section>';
      }

      var urlLogoTv = cfg.URL_Logo ? resolusiUrlLogoTajam(cfg.URL_Logo) : '';
      var temaTvAktif = ambilTemaDisplayTv(cfg);
      root.innerHTML =
        '<div class="tv-screen ' + (temaTvAktif === 'sasirangan' ? 'tema-sasirangan' : 'tema-klasik') + '">' +
          '<header class="tv-header">' +
            '<div class="tv-brand">' +
              '<div class="tv-logo-box ' + (urlLogoTv ? 'has-logo' : '') + '" id="tvLogoWrap">' +
                (urlLogoTv ? '<img id="tvLogoImg" src="' + esc(urlLogoTv) + '" decoding="sync" alt="Logo Instansi">' : Ikon('building', 30)) +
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
              '<section class="tv-card tv-jadwal-card" id="tvJadwalCard" title="Klik untuk melihat sorotan jadwal kegiatan berikutnya">' +
                '<div class="tv-card-head"><div class="tv-card-title">' + Ikon('calendar', 16) + ' JADWAL KEGIATAN HARI INI</div></div>' +
                '<div class="tv-jdw-progress" id="tvJdwProg" hidden><i></i></div>' +
                '<div class="tv-jadwal-stage" id="tvJadwalStage"></div>' +
              '</section>' +
            '</aside>' +
          '</main>' +

          '<footer class="tv-ticker" style="--ticker-dur:' + durTicker + ';--ticker-size:' + sizeTicker + '">' +
            '<span class="ticker-badge">' + Ikon('megaphone', 15) + ' INFO TERKINI</span>' +
            '<div class="ticker-track-wrap">' +
              '<div class="ticker-track">' +
                '<span class="ticker-half">' + pesanTicker + '<span class="ticker-sep">✦</span></span>' +
                '<span class="ticker-half" aria-hidden="true">' + pesanTicker + '<span class="ticker-sep">✦</span></span>' +
              '</div>' +
            '</div>' +
          '</footer>' +
        '</div>';

      var logoImgEl = document.getElementById('tvLogoImg');
      if (logoImgEl) {
        pasangFallbackGambar(logoImgEl, cfg.URL_Logo, function () {
          var lw = document.getElementById('tvLogoWrap');
          if (lw) {
            lw.classList.remove('has-logo');
            lw.innerHTML = Ikon('building', 30);
          }
        }, true);
      }

      var pegCardEl = document.getElementById('tvPegCard');
      if (pegCardEl) {
        var selfTv = this;
        pegCardEl.onclick = function () {
          var lp = selfTv.daftarPegawaiRotasi();
          if (!lp.length) return;
          selfTv.pegStep = (selfTv.pegStep + 1) % (1 + lp.length);
          selfTv.renderPegawaiStep();
        };
      }

      var jdwCardEl = document.getElementById('tvJadwalCard');
      if (jdwCardEl) {
        var selfTvJ = this;
        jdwCardEl.onclick = function () {
          var lj = (selfTvJ.bundle && selfTvJ.bundle.jadwal) || [];
          if (!lj.length) return;
          selfTvJ.jdwStep = (selfTvJ.jdwStep + 1) % (1 + lj.length);
          selfTvJ.renderJadwalStep();
        };
      }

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

      this.pegStep = 0;
      this.jdwStep = 0;
      this.renderSlideAktif();
      this.renderPegawaiStep();
      this.renderJadwalStep();
    },
    renderJadwalStep: function () {
      var stage = document.getElementById('tvJadwalStage');
      var progEl = document.getElementById('tvJdwProg');
      if (!stage) return;
      var b = this.bundle || {};
      var cfg = b.pengaturan || {};
      var listJadwal = Array.isArray(b.jadwal) ? b.jadwal : [];
      var totalStep = 1 + listJadwal.length;
      if (this.jdwStep >= totalStep || this.jdwStep < 0) this.jdwStep = 0;

      var durJdw = 6;
      if (progEl) {
        if (listJadwal.length > 0) {
          progEl.hidden = false;
          progEl.style.setProperty('--jdw-dur', durJdw + 's');
          progEl.innerHTML = '<i></i>';
        } else {
          progEl.hidden = true;
        }
      }
      stage.innerHTML = renderKartuJadwalStageHtml(listJadwal, this.jdwStep, cfg.Zona_Waktu || 'WITA', b.hariIni || '');
      this.jadwalkanJadwalBerikut();
    },
    jadwalkanJadwalBerikut: function () {
      var self = this;
      clearTimeout(this.jdwTimer);
      var listJadwal = (this.bundle && this.bundle.jadwal) || [];
      if (this.dijedaSholat || !listJadwal.length) {
        this.nextJdwAt = 0;
        return;
      }
      var dur = 6;
      this.nextJdwAt = Date.now() + dur * 1000;
      this.jdwTimer = setTimeout(function () {
        self.jdwStep = (self.jdwStep + 1) % (1 + listJadwal.length);
        self.renderJadwalStep();
      }, dur * 1000);
    },
    renderPegawaiStep: function () {
      var stage = document.getElementById('tvPegStage');
      var progEl = document.getElementById('tvPegProg');
      if (!stage) return;

      var b = this.bundle || {};
      var cfg = b.pengaturan || {};
      var listPeg = this.daftarPegawaiRotasi();
      var totalStep = 1 + listPeg.length;
      if (this.pegStep >= totalStep || this.pegStep < 0) this.pegStep = 0;

      var durPeg = Math.max(4, parseInt(cfg.Durasi_Rotasi_Pegawai || '7', 10) || 7);
      if (progEl) {
        if (listPeg.length > 0) {
          progEl.hidden = false;
          progEl.style.setProperty('--peg-dur', durPeg + 's');
          progEl.innerHTML = '<i></i>';
        } else {
          progEl.hidden = true;
        }
      }

      if (this.pegStep === 0 || !listPeg.length) {
        stage.innerHTML =
          '<div class="tv-pegawai-grid">' +
            '<div class="tv-peg-item"><span class="tv-peg-ic hadir">' + Ikon('empHadir', 16) + '</span><b style="color:#34D399">' + esc(cfg.Pegawai_Hadir || '0') + '</b><small>Hadir</small></div>' +
            '<div class="tv-peg-item"><span class="tv-peg-ic dl">' + Ikon('empDL', 16) + '</span><b style="color:#FBBF24">' + esc(cfg.Pegawai_DL || '0') + '</b><small>Dinas Luar</small></div>' +
            '<div class="tv-peg-item"><span class="tv-peg-ic izin">' + Ikon('empIzin', 16) + '</span><b style="color:#38BDF8">' + esc(cfg.Pegawai_Izin || '0') + '</b><small>Izin</small></div>' +
            '<div class="tv-peg-item"><span class="tv-peg-ic sakit">' + Ikon('empSakit', 16) + '</span><b style="color:#FB7185">' + esc(cfg.Pegawai_Sakit || '0') + '</b><small>Sakit</small></div>' +
            '<div class="tv-peg-item"><span class="tv-peg-ic tk">' + Ikon('empTK', 16) + '</span><b style="color:#CBD5E1">' + esc(cfg.Pegawai_TK || '0') + '</b><small>Tanpa Ket.</small></div>' +
          '</div>';
      } else {
        var emp = listPeg[this.pegStep - 1];
        var stH = emp.Status_Hadir || 'Hadir';
        var fotoSrc = emp.URL_Foto ? normalisasiUrlGambar(emp.URL_Foto) : window.avatarPegawaiSvg(emp.Nama_Pegawai);
        var fallbackSrc = window.avatarPegawaiSvg(emp.Nama_Pegawai);
        stage.innerHTML =
          '<div class="tv-emp-showcase">' +
            '<div class="tv-emp-left">' +
              '<span class="tv-emp-status ' + esc(stH) + '">● ' + esc(labelStatusPegawai(stH)) + '</span>' +
              '<div class="tv-emp-name">' + esc(emp.Nama_Pegawai) + '</div>' +
              (emp.NIP ? '<div class="tv-emp-nip">NIP. ' + esc(emp.NIP) + '</div>' : '') +
              '<div class="tv-emp-role">' + esc(emp.Jabatan || '') + '</div>' +
            '</div>' +
            '<div class="tv-emp-photo">' +
              '<img id="tvEmpImgCur" src="' + esc(fotoSrc) + '" alt="' + esc(emp.Nama_Pegawai) + '">' +
            '</div>' +
          '</div>';
        var imgEl = document.getElementById('tvEmpImgCur');
        if (imgEl) {
          pasangFallbackGambar(imgEl, emp.URL_Foto, function () {
            imgEl.src = fallbackSrc;
          });
        }
      }
      this.jadwalkanPegawaiBerikut();
    },
    jadwalkanPegawaiBerikut: function () {
      var self = this;
      clearTimeout(this.pegTimer);
      var listPeg = this.daftarPegawaiRotasi();
      if (this.dijedaSholat || !listPeg.length) {
        this.nextPegAt = 0;
        return;
      }
      var cfg = (this.bundle && this.bundle.pengaturan) || {};
      var dur = Math.max(4, parseInt(cfg.Durasi_Rotasi_Pegawai || '7', 10) || 7);
      this.nextPegAt = Date.now() + dur * 1000;
      this.pegTimer = setTimeout(function () {
        self.pegStep = (self.pegStep + 1) % (1 + listPeg.length);
        self.renderPegawaiStep();
      }, dur * 1000);
    },
    renderSlideAktif: function () {
      var self = this;
      var stage = document.getElementById('tvStageBody');
      var dots = document.getElementById('tvDots');
      var meta = document.getElementById('tvSlideMeta');
      if (!stage) return;

      var cfg = (this.bundle && this.bundle.pengaturan) || {};
      var slides = (this.bundle && this.bundle.playlist) || [];
      if (!slides.length) {
        stage.innerHTML =
          '<div class="tv-slide-text">' +
            '<div class="tv-slide-orb"></div>' +
            '<div class="tv-slide-inner">' +
              '<div class="tv-slide-top-row"><span class="tv-slide-badge">✦ SMARTDISPLAY</span></div>' +
              '<h2>Selamat Datang</h2>' +
              '<div class="tv-slide-divider"></div>' +
              '<p>Tambahkan poster, video, atau pengumuman melalui Panel Admin SmartDisplay.</p>' +
            '</div>' +
          '</div>';
        if (dots) dots.innerHTML = '';
        return;
      }

      if (this.slideIdx >= slides.length || this.slideIdx < 0) this.slideIdx = 0;
      var s = slides[this.slideIdx];
      var durSlide = Math.max(4, parseInt(s.Durasi_Detik || '12', 10) || 12);
      stage.style.setProperty('--slide-dur', durSlide + 's');
      if (meta) meta.textContent = 'SLIDE ' + (this.slideIdx + 1) + ' OF ' + slides.length + ' • LIVE DISPLAY';

      var logoWatermarkUrl = cfg.URL_Logo ? resolusiUrlLogoTajam(cfg.URL_Logo) : '';
      var nomorChip = String(this.slideIdx + 1).padStart(2, '0') + ' / ' + String(slides.length).padStart(2, '0');

      var ytSuaraFull = apakahSuaraYoutubeFull(cfg);
      var mediaHtml = '';
      if (s.Tipe_Media === 'Video_YouTube') {
        var ytId = ekstrakYoutubeId(s.URL_Media);
        var originParam = /^https?:/.test(location.protocol) ? ('&origin=' + encodeURIComponent(location.origin)) : '';
        var muteAwal = ytSuaraFull ? '0' : '1';
        mediaHtml = ytId
          ? '<iframe id="tvYtPlayer" class="tv-slide-iframe" src="https://www.youtube.com/embed/' + encodeURIComponent(ytId) + '?autoplay=1&mute=' + muteAwal + '&controls=0&disablekb=1&fs=0&modestbranding=1&cc_load_policy=0&iv_load_policy=3&hl=id&playsinline=1&enablejsapi=1&loop=1&playlist=' + encodeURIComponent(ytId) + '&rel=0' + originParam + '" allow="autoplay; encrypted-media; fullscreen" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen title="' + esc(s.Judul) + '"></iframe>'
          : '<div class="tv-slide-text"><div class="tv-slide-inner"><h2>' + esc(s.Judul) + '</h2><p>ID Video YouTube tidak valid.</p></div></div>';
      } else if (s.Tipe_Media === 'Video_Drive') {
        var drvId = ekstrakDriveId(s.URL_Media);
        mediaHtml = drvId
          ? '<iframe class="tv-slide-iframe" src="https://drive.google.com/file/d/' + encodeURIComponent(drvId) + '/preview" allow="autoplay" title="' + esc(s.Judul) + '"></iframe>'
          : '<video class="tv-slide-media" src="' + esc(s.URL_Media) + '" autoplay muted loop playsinline></video>';
      } else if (s.Tipe_Media === 'Pengumuman_Teks') {
        mediaHtml =
          '<div class="tv-slide-text">' +
            '<div class="tv-slide-orb"></div>' +
            '<div class="tv-slide-watermark">' +
              (logoWatermarkUrl
                ? '<img id="tvSlideWmImg" src="' + esc(logoWatermarkUrl) + '" alt="">'
                : Ikon('building', 140)) +
            '</div>' +
            '<div class="tv-slide-inner">' +
              '<div class="tv-slide-top-row">' +
                '<span class="tv-slide-badge">✦ PENGUMUMAN RESMI</span>' +
                '<span class="tv-slide-chip">' + esc(cfg.Nama_Instansi || 'INFORMASI PUBLIK') + ' • ' + nomorChip + '</span>' +
              '</div>' +
              '<h2>' + esc(s.Judul) + '</h2>' +
              '<div class="tv-slide-divider"></div>' +
              '<p>' + esc(s.URL_Media) + '</p>' +
            '</div>' +
          '</div>';
      } else {
        var imgUrl = normalisasiUrlGambar(s.URL_Media);
        mediaHtml =
          '<div class="tv-photo-frame">' +
            '<img class="tv-photo-ambient" id="tvSlideBgImg" src="' + esc(imgUrl) + '" alt="" aria-hidden="true">' +
            '<img class="tv-slide-media" id="tvSlideMainImg" src="' + esc(imgUrl) + '" alt="' + esc(s.Judul) + '">' +
          '</div>';
      }

      var captionTeks = s.Caption || s.Judul;
      stage.innerHTML =
        (slides.length > 1 ? '<div class="tv-slide-progress"><i></i></div>' : '') +
        mediaHtml +
        (slides.length > 1
          ? '<button type="button" class="tv-nav-arrow prev" id="tvPrev" aria-label="Slide Sebelumnya">' + Ikon('chevLeft', 20) + '</button>' +
            '<button type="button" class="tv-nav-arrow next" id="tvNext" aria-label="Slide Berikutnya">' + Ikon('chevRight', 20) + '</button>'
          : '') +
        (captionTeks
          ? '<div class="tv-caption-bar">' + Ikon('fileText', 16) + ' <span>' + esc(captionTeks) + '</span></div>'
          : '');

      var ytFrameEl = document.getElementById('tvYtPlayer');
      if (ytFrameEl) {
        YTController.pasang(ytFrameEl, ytSuaraFull);
      }

      var mainImgEl = document.getElementById('tvSlideMainImg');
      var bgImgEl = document.getElementById('tvSlideBgImg');
      if (mainImgEl) {
        pasangFallbackGambar(mainImgEl, s.URL_Media, function () {
          if (bgImgEl) bgImgEl.style.display = 'none';
        });
      }
      if (bgImgEl) {
        pasangFallbackGambar(bgImgEl, s.URL_Media, function () {
          bgImgEl.style.display = 'none';
        });
      }
      var wmImgEl = document.getElementById('tvSlideWmImg');
      if (wmImgEl) {
        pasangFallbackGambar(wmImgEl, cfg.URL_Logo, function () {
          wmImgEl.parentNode.innerHTML = Ikon('building', 140);
        }, true);
      }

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
      var slides = (this.bundle && this.bundle.playlist) || [];
      if (this.dijedaSholat || slides.length <= 1) {
        this.nextSlideAt = 0;
        return;
      }
      var cur = slides[this.slideIdx] || {};
      var dur = Math.max(4, parseInt(cur.Durasi_Detik || '12', 10) || 12);
      this.nextSlideAt = Date.now() + dur * 1000;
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
    jadwal: { filterMode: 'semua', cari: '', dari: '', sampai: '', _simTimer: null },
    pegawai: { cari: '' }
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
              '<div class="chart-head" style="margin-bottom:6px;flex-wrap:wrap;gap:10px">' +
                '<div><h3>Agenda Tayang Hari Ini</h3><small>Daftar kegiatan yang ditampilkan pada sidebar TV Lobi Utama</small></div>' +
                '<div style="display:flex;align-items:center;gap:10px">' +
                  '<a href="#/admin/jadwal" class="btn btn-amber btn-sm">' + Ikon('plus', 15) + ' Input Jadwal Kegiatan Hari Ini</a>' +
                '</div>' +
              '</div>' +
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
      muat: function () { return [['playlist.list', {}], ['pengaturan.get', {}]]; },
      render: function (ctx) {
        return Promise.all([Q('playlist.list', {}), Q('pengaturan.get', {})]).then(function (arr) {
          if (ctx.basi()) return;
          var d = arr[0] || {};
          var dCfg = arr[1] || {};
          var cfgPl = (dCfg && dCfg.pengaturan) || {};
          var ytFullAktif = apakahSuaraYoutubeFull(cfgPl);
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

            /* Kontrol Khusus Admin: Suara Video YouTube (Bisu vs Suara Full, Subtitle Otomatis Mati) */
            '<div class="card" style="margin-bottom:16px;padding:14px 18px;display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;border-color:rgba(56,189,248,0.35)">' +
              '<div style="display:flex;align-items:center;gap:12px">' +
                '<span class="kpi-ic ' + (ytFullAktif ? 'emerald' : 'amber') + '" id="icYtAudioPl">' + Ikon(ytFullAktif ? 'volume' : 'volumeOff', 20) + '</span>' +
                '<div>' +
                  '<b style="font-size:14px;display:block">Pengaturan Suara Video YouTube di Layar TV (Khusus Admin)</b>' +
                  '<small style="color:var(--adm-muted);font-size:12.5px" id="ketYtAudioPl">' +
                    (ytFullAktif
                      ? 'Mode HIDUP (Suara Full 100%) — Video YouTube tayang dengan suara penuh & subtitle otomatis dimatikan.'
                      : 'Mode MATIKAN (Bisu) — Video YouTube tayang tanpa suara (hening) & subtitle otomatis dimatikan.') +
                  '</small>' +
                '</div>' +
              '</div>' +
              '<div class="seg-tabs" id="segSuaraYtPlaylist" style="min-width:290px">' +
                '<button type="button" class="seg-tab ' + (!ytFullAktif ? 'on' : '') + '" data-yt="MUTE">' + Ikon('volumeOff', 15) + ' Matikan (Bisu)</button>' +
                '<button type="button" class="seg-tab ' + (ytFullAktif ? 'on' : '') + '" data-yt="FULL">' + Ikon('volume', 15) + ' Hidup (Suara Full)</button>' +
              '</div>' +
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
          ctx.el.querySelector('#btnTambahKonten').onclick = function () { bukaModalKonten(null, d.hariIni, cfgPl); };

          ctx.el.querySelectorAll('#segSuaraYtPlaylist .seg-tab').forEach(function (btnYt) {
            btnYt.onclick = function () {
              var modeBaru = btnYt.getAttribute('data-yt') === 'FULL';
              ytFullAktif = modeBaru;
              ctx.el.querySelectorAll('#segSuaraYtPlaylist .seg-tab').forEach(function (x) { x.classList.toggle('on', x === btnYt); });
              var icEl = ctx.el.querySelector('#icYtAudioPl');
              var ketEl = ctx.el.querySelector('#ketYtAudioPl');
              if (icEl) {
                icEl.className = 'kpi-ic ' + (modeBaru ? 'emerald' : 'amber');
                icEl.innerHTML = Ikon(modeBaru ? 'volume' : 'volumeOff', 20);
              }
              if (ketEl) {
                ketEl.textContent = modeBaru
                  ? 'Mode HIDUP (Suara Full 100%) — Video YouTube tayang dengan suara penuh & subtitle otomatis dimatikan.'
                  : 'Mode MATIKAN (Bisu) — Video YouTube tayang tanpa suara (hening) & subtitle otomatis dimatikan.';
              }
              T('pengaturan.save', {
                pengaturan: {
                  Suara_Youtube: modeBaru ? 'FULL' : 'MUTE',
                  Ukuran_Running_Text: paketUkuranTeksDenganYoutube(cfgPl.Ukuran_Running_Text, modeBaru, ambilTemaDisplayTv(cfgPl))
                }
              }, {
                sesudah: [['pengaturan.get', {}], ['display.bundle', {}]]
              }).then(function () {
                Toast.tampil(modeBaru ? 'Suara Video YouTube: HIDUP (Suara Full).' : 'Suara Video YouTube: MATIKAN (Bisu).', 'ok');
              }).catch(function (er) { Toast.tampil(er.message, 'err'); });
            };
          });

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
              bukaModalKonten(item, d.hariIni, cfgPl);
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

    /* ---------- 4C. MENU KHUSUS: PENGINPUTAN JADWAL KEGIATAN HARI INI ---------- */
    jadwal: {
      judul: 'Jadwal Kegiatan Hari Ini',
      muat: function () { return [['jadwal.list', {}], ['pengaturan.get', {}]]; },
      render: function (ctx) {
        return Promise.all([Q('jadwal.list', {}), Q('pengaturan.get', {})]).then(function (res) {
          if (ctx.basi()) return;
          var listJ = (res[0] && res[0].items) || [];
          var nowLocal = new Date();
          var ymdLocal = nowLocal.getFullYear() + '-' + String(nowLocal.getMonth() + 1).padStart(2, '0') + '-' + String(nowLocal.getDate()).padStart(2, '0');
          var besokDate = new Date(nowLocal.getTime() + 86400000);
          var ymdBesok = besokDate.getFullYear() + '-' + String(besokDate.getMonth() + 1).padStart(2, '0') + '-' + String(besokDate.getDate()).padStart(2, '0');
          var hariIni = (res[0] && res[0].hariIni) || ymdLocal;
          var cfgDisp = (res[1] && res[1].pengaturan) || {};
          var zona = cfgDisp.Zona_Waktu || 'WITA';
          var st = HST.jadwal;
          clearInterval(st._simTimer);

          function daftarTayangTvSimulasi() {
            var aktif = listJ.filter(function (r) { return String(r.Status_Tampil).toUpperCase() === 'TRUE'; });
            var tepat = aktif.filter(function (r) { return String(r.Tanggal).slice(0, 10) === hariIni; });
            var sumber = tepat.length > 0
              ? tepat
              : aktif.filter(function (r) { return String(r.Tanggal).slice(0, 10) >= hariIni; }).slice(0, 6);
            return sumber.sort(function (a, b) {
              return String(a.Waktu_Mulai || '').localeCompare(String(b.Waktu_Mulai || ''));
            });
          }

          function filterJadwal() {
            var q = st.cari.toLowerCase();
            return listJ.filter(function (j) {
              var tgl = String(j.Tanggal || '').slice(0, 10);
              if (st.filterMode === 'hari_ini' && tgl !== hariIni) return false;
              if (st.filterMode === 'mendatang' && tgl < hariIni) return false;
              if (st.dari && tgl < st.dari) return false;
              if (st.sampai && tgl > st.sampai) return false;
              if (q && String(j.Nama_Kegiatan).toLowerCase().indexOf(q) < 0 && String(j.Lokasi_Ruang).toLowerCase().indexOf(q) < 0 && String(j.Keterangan || '').toLowerCase().indexOf(q) < 0) return false;
              return true;
            });
          }

          var jmlHariIni = listJ.filter(function (j) { return String(j.Tanggal || '').slice(0, 10) === hariIni; }).length;

          ctx.el.innerHTML =
            '<div class="page-head">' +
              '<div><h1>Jadwal Kegiatan Hari Ini</h1><p>Input agenda rapat, pelayanan, dan kegiatan harian instansi yang tampil beranimasi pada layar TV.</p></div>' +
              '<span class="pill-live">' + jmlHariIni + ' Kegiatan Hari Ini (' + esc(formatTglPendek(hariIni)) + ')</span>' +
            '</div>' +

            '<div class="charts-grid" style="margin-bottom:20px">' +
              /* FORM INPUT LANGSUNG JADWAL KEGIATAN HARI INI */
              '<form id="formQuickJadwal" class="card" style="border-color:rgba(245,158,11,0.42)">' +
                '<div class="chart-head" style="margin-bottom:12px">' +
                  '<div style="display:flex;align-items:center;gap:10px">' +
                    '<span class="kpi-ic amber">' + Ikon('calendar', 19) + '</span>' +
                    '<div><h3 id="judulFormQuickJdw">Input Jadwal Kegiatan Baru</h3><small>Isi form di bawah untuk langsung menampilkan agenda ke Layar TV</small></div>' +
                  '</div>' +
                '</div>' +
                '<input type="hidden" id="qjId" value="">' +
                '<div class="form-field" style="margin-bottom:11px">' +
                  '<label for="qjNama">NAMA KEGIATAN / ACARA HARI INI</label>' +
                  '<input id="qjNama" class="inp" placeholder="Contoh: Rapat Koordinasi Pelayanan Publik Kecamatan" required>' +
                '</div>' +
                '<div style="display:grid;grid-template-columns:1.25fr 1fr 1fr;gap:10px;margin-bottom:11px">' +
                  '<div class="form-field">' +
                    '<label for="qjTanggal" style="display:flex;justify-content:space-between;align-items:center">' +
                      '<span>TANGGAL</span>' +
                      '<span style="display:inline-flex;gap:6px">' +
                        '<button type="button" id="btnSetHariIni" style="background:none;border:0;color:var(--amber);font-size:11px;font-weight:700;cursor:pointer;padding:0">Hari Ini</button>' +
                        '<button type="button" id="btnSetBesok" style="background:none;border:0;color:var(--cyan);font-size:11px;font-weight:700;cursor:pointer;padding:0">Besok</button>' +
                      '</span>' +
                    '</label>' +
                    '<input id="qjTanggal" type="date" class="inp" value="' + esc(hariIni) + '" required>' +
                  '</div>' +
                  '<div class="form-field"><label for="qjMulai">JAM MULAI</label><input id="qjMulai" type="time" class="inp mono" value="08:30" required></div>' +
                  '<div class="form-field"><label for="qjSelesai">JAM SELESAI</label><input id="qjSelesai" type="time" class="inp mono" value="11:00" required></div>' +
                '</div>' +
                '<div class="form-grid-2" style="margin-bottom:14px">' +
                  '<div class="form-field"><label for="qjLokasi">LOKASI / RUANGAN</label><input id="qjLokasi" class="inp" placeholder="Contoh: Aula Kantor Kecamatan" required></div>' +
                  '<div class="form-field"><label for="qjKet">PELAKSANA / KETERANGAN (OPSIONAL)</label><input id="qjKet" class="inp" placeholder="Contoh: Seluruh Staf &amp; Kasi"></div>' +
                '</div>' +
                '<div style="display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap">' +
                  '<button type="button" class="btn btn-sm" id="btnBatalEditQuickJdw" hidden>Batal Edit</button>' +
                  '<button type="submit" class="btn btn-amber" id="btnSimpanQuickJdw">' + Ikon('plus', 16) + ' Simpan ke Jadwal Kegiatan</button>' +
                '</div>' +
              '</form>' +

              /* SIMULASI LIVE ANIMASI JADWAL KEGIATAN DI TV */
              '<div class="card" style="background:#0B1528;color:#F8FAFC;border-color:#2A3F5F;display:flex;flex-direction:column;justify-content:space-between">' +
                '<div>' +
                  '<div class="chart-head" style="margin-bottom:10px">' +
                    '<div><h3 style="color:#FFFFFF">Simulasi Animasi Jadwal di Layar TV</h3><small style="color:#94A3B8">Berganti otomatis: Daftar Timeline → Sorotan Detail Tiap Kegiatan</small></div>' +
                    '<span class="pill-live" style="flex-shrink:0">LIVE ANIMASI</span>' +
                  '</div>' +
                  '<div class="tv-card tv-jadwal-card" style="background:rgba(15,27,48,0.92);border-color:#2A3F5F;margin-bottom:12px;cursor:default">' +
                    '<div class="tv-card-head"><div class="tv-card-title">' + Ikon('calendar', 15) + ' JADWAL KEGIATAN HARI INI</div></div>' +
                    '<div class="tv-jdw-progress" id="simJdwProg"><i></i></div>' +
                    '<div class="tv-jadwal-stage" id="simJdwStage" style="min-height:152px"></div>' +
                  '</div>' +
                '</div>' +
                '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding-top:6px;border-top:1px solid rgba(42,63,95,0.5)">' +
                  '<small id="simJdwInfoTxt" style="color:#94A3B8;font-size:12px"></small>' +
                  '<div style="display:flex;gap:6px">' +
                    '<button type="button" class="btn btn-sm" id="btnSimJdwPrev" style="background:#152542;color:#F8FAFC;border-color:#2A3F5F;min-height:34px;padding:4px 10px">' + Ikon('chevLeft', 15) + ' Sebelumnya</button>' +
                    '<button type="button" class="btn btn-sm" id="btnSimJdwNext" style="background:#152542;color:#F8FAFC;border-color:#2A3F5F;min-height:34px;padding:4px 10px">Berikutnya ' + Ikon('chevRight', 15) + '</button>' +
                  '</div>' +
                '</div>' +
              '</div>' +
            '</div>' +

            /* FILTER & TABEL JADWAL KEGIATAN */
            '<div class="toolbar">' +
              '<div class="toolbar-group">' +
                '<div class="seg-tabs" id="segFilterModeJdw">' +
                  [['semua', 'Semua (' + listJ.length + ')'], ['hari_ini', 'Hari Ini (' + jmlHariIni + ')'], ['mendatang', 'Akan Datang']].map(function (m) {
                    return '<button type="button" class="seg-tab ' + (st.filterMode === m[0] ? 'on' : '') + '" data-fmode="' + m[0] + '">' + m[1] + '</button>';
                  }).join('') +
                '</div>' +
                '<div class="input-search">' + Ikon('search', 17) + '<input class="inp" id="inpCariJadwal" placeholder="Cari kegiatan atau ruangan…" value="' + esc(st.cari) + '"></div>' +
                '<input type="date" class="inp" id="inpDari" style="width:auto" value="' + esc(st.dari) + '" aria-label="Dari Tanggal">' +
                '<input type="date" class="inp" id="inpSampai" style="width:auto" value="' + esc(st.sampai) + '" aria-label="Sampai Tanggal">' +
              '</div>' +
              '<div style="display:flex;flex-wrap:wrap;gap:8px">' +
                '<button type="button" class="btn" id="btnExcelJadwal">' + Ikon('download', 16) + ' Unduh Excel</button>' +
                '<button type="button" class="btn" id="btnPdfJadwal">' + Ikon('printer', 16) + ' Cetak PDF</button>' +
                '<button type="button" class="btn btn-primary" id="btnTambahJadwal">' + Ikon('plus', 17) + ' Dialog Tambah</button>' +
              '</div>' +
            '</div>' +
            '<div class="table-wrap">' +
              '<table class="data-table">' +
                '<thead><tr><th>Tanggal</th><th>Jam</th><th>Nama Kegiatan &amp; Keterangan</th><th>Lokasi / Ruang</th><th>Status Waktu</th><th>Tampil TV</th><th style="text-align:right">Aksi</th></tr></thead>' +
                '<tbody id="tbodyJadwal"></tbody>' +
              '</table>' +
            '</div>';

          var simJdwStep = 0;
          function renderSimulasiJadwal() {
            var stage = ctx.el.querySelector('#simJdwStage');
            var prog = ctx.el.querySelector('#simJdwProg');
            var info = ctx.el.querySelector('#simJdwInfoTxt');
            if (!stage || !document.body.contains(stage)) {
              clearInterval(st._simTimer);
              return;
            }
            var tayangan = daftarTayangTvSimulasi();
            var tot = 1 + tayangan.length;
            if (simJdwStep >= tot || simJdwStep < 0) simJdwStep = 0;
            if (prog) {
              prog.hidden = tayangan.length === 0;
              prog.style.setProperty('--jdw-dur', '5s');
              prog.innerHTML = '<i></i>';
            }
            if (info) {
              info.textContent = tayangan.length
                ? (simJdwStep === 0 ? 'Mode 1/' + tot + ': Daftar Timeline Kegiatan' : 'Mode ' + (simJdwStep + 1) + '/' + tot + ': Sorotan Detail Kegiatan #' + simJdwStep)
                : 'Isi form di sebelah kiri untuk menampilkan animasi jadwal';
            }
            stage.innerHTML = renderKartuJadwalStageHtml(tayangan, simJdwStep, zona, hariIni);
          }

          function mulaiTimerSimJdw() {
            clearInterval(st._simTimer);
            st._simTimer = setInterval(function () {
              if (ctx.basi() || AppRouter.halAktif !== 'jadwal') {
                clearInterval(st._simTimer);
                return;
              }
              var tayangan = daftarTayangTvSimulasi();
              if (!tayangan.length) return;
              simJdwStep = (simJdwStep + 1) % (1 + tayangan.length);
              renderSimulasiJadwal();
            }, 5000);
          }

          function gambarBarisJadwal() {
            var tb = ctx.el.querySelector('#tbodyJadwal');
            if (!tb) return;
            var rows = filterJadwal();
            if (!rows.length) {
              tb.innerHTML = '<tr><td colspan="7"><div class="empty-state"><b>Belum ada jadwal kegiatan pada filter ini</b><span>Gunakan Form Input Jadwal Kegiatan di atas untuk menambahkan kegiatan hari ini.</span></div></td></tr>';
              return;
            }
            var skrg = new Date();
            tb.innerHTML = rows.map(function (j) {
              var evSt = evaluasiStatusJadwal(j, skrg, hariIni);
              var badgeCls = evSt.kode === 'live' ? 'aktif' : (evSt.kode === 'upcoming' ? 'terjadwal' : 'nonaktif');
              var isToday = String(j.Tanggal || '').slice(0, 10) === hariIni;
              return (
                '<tr data-jid="' + esc(j.ID_Jadwal) + '">' +
                  '<td><b>' + esc(formatTglPendek(j.Tanggal)) + '</b>' + (isToday ? ' <span class="badge aktif" style="font-size:10px;padding:2px 7px">Hari Ini</span>' : '') + '</td>' +
                  '<td><span class="time-pill">' + esc(j.Waktu_Mulai) + ' - ' + esc(j.Waktu_Selesai) + '</span></td>' +
                  '<td><b>' + esc(j.Nama_Kegiatan) + '</b>' + (j.Keterangan ? '<small style="display:block;color:var(--adm-muted)">' + esc(j.Keterangan) + '</small>' : '') + '</td>' +
                  '<td>' + esc(j.Lokasi_Ruang) + '</td>' +
                  '<td><span class="badge ' + badgeCls + '">' + esc(evSt.label) + '</span></td>' +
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
          renderSimulasiJadwal();
          mulaiTimerSimJdw();

          ctx.el.querySelector('#btnSetHariIni').onclick = function () { ctx.el.querySelector('#qjTanggal').value = hariIni; };
          ctx.el.querySelector('#btnSetBesok').onclick = function () { ctx.el.querySelector('#qjTanggal').value = ymdBesok; };

          ctx.el.querySelector('#btnSimJdwPrev').onclick = function () {
            var tay = daftarTayangTvSimulasi();
            var tot = 1 + tay.length;
            simJdwStep = (simJdwStep - 1 + tot) % tot;
            renderSimulasiJadwal();
            mulaiTimerSimJdw();
          };
          ctx.el.querySelector('#btnSimJdwNext').onclick = function () {
            var tay = daftarTayangTvSimulasi();
            var tot = 1 + tay.length;
            simJdwStep = (simJdwStep + 1) % tot;
            renderSimulasiJadwal();
            mulaiTimerSimJdw();
          };

          function resetFormQuickJdw() {
            ctx.el.querySelector('#qjId').value = '';
            ctx.el.querySelector('#qjNama').value = '';
            ctx.el.querySelector('#qjTanggal').value = hariIni;
            ctx.el.querySelector('#qjMulai').value = '08:30';
            ctx.el.querySelector('#qjSelesai').value = '11:00';
            ctx.el.querySelector('#qjLokasi').value = '';
            ctx.el.querySelector('#qjKet').value = '';
            ctx.el.querySelector('#judulFormQuickJdw').textContent = 'Input Jadwal Kegiatan Baru';
            ctx.el.querySelector('#btnSimpanQuickJdw').innerHTML = Ikon('plus', 16) + ' Simpan ke Jadwal Kegiatan';
            ctx.el.querySelector('#btnBatalEditQuickJdw').hidden = true;
          }

          ctx.el.querySelector('#btnBatalEditQuickJdw').onclick = resetFormQuickJdw;

          ctx.el.querySelector('#formQuickJadwal').onsubmit = function (e) {
            e.preventDefault();
            var btn = ctx.el.querySelector('#btnSimpanQuickJdw');
            var idEdit = ctx.el.querySelector('#qjId').value;
            var itemLama = idEdit ? listJ.find(function (x) { return x.ID_Jadwal === idEdit; }) : null;
            btn.disabled = true;
            T('jadwal.save', {
              ID_Jadwal: idEdit,
              Nama_Kegiatan: ctx.el.querySelector('#qjNama').value.trim(),
              Tanggal: ctx.el.querySelector('#qjTanggal').value,
              Waktu_Mulai: ctx.el.querySelector('#qjMulai').value,
              Waktu_Selesai: ctx.el.querySelector('#qjSelesai').value,
              Lokasi_Ruang: ctx.el.querySelector('#qjLokasi').value.trim(),
              Keterangan: ctx.el.querySelector('#qjKet').value.trim(),
              Status_Tampil: itemLama ? itemLama.Status_Tampil : 'TRUE'
            }, {
              sesudah: [['jadwal.list', {}], ['dash.data', {}], ['display.bundle', {}]]
            }).then(function () {
              btn.disabled = false;
              Toast.tampil(idEdit ? 'Perubahan jadwal kegiatan disimpan.' : 'Jadwal kegiatan berhasil ditambahkan ke Layar TV.', 'ok');
              AppRouter.muatUlang();
            }).catch(function (er) {
              btn.disabled = false;
              Toast.tampil(er.message, 'err');
            });
          };

          ctx.el.querySelectorAll('#segFilterModeJdw [data-fmode]').forEach(function (b) {
            b.onclick = function () {
              st.filterMode = b.getAttribute('data-fmode');
              ctx.el.querySelectorAll('#segFilterModeJdw [data-fmode]').forEach(function (x) { x.classList.toggle('on', x === b); });
              gambarBarisJadwal();
            };
          });

          ctx.el.querySelector('#inpCariJadwal').oninput = function (e) { st.cari = e.target.value; gambarBarisJadwal(); };
          ctx.el.querySelector('#inpDari').onchange = function (e) { st.dari = e.target.value; gambarBarisJadwal(); };
          ctx.el.querySelector('#inpSampai').onchange = function (e) { st.sampai = e.target.value; gambarBarisJadwal(); };
          ctx.el.querySelector('#btnTambahJadwal').onclick = function () { bukaModalJadwal(null, hariIni); };

          ctx.el.querySelector('#btnExcelJadwal').onclick = function () {
            var rows = filterJadwal().map(function (j) {
              return [j.ID_Jadwal, j.Tanggal, j.Waktu_Mulai + ' - ' + j.Waktu_Selesai, j.Nama_Kegiatan, j.Lokasi_Ruang, j.Keterangan || '-', j.Status_Tampil === 'TRUE' ? 'Tampil' : 'Sembunyi'];
            });
            unduhExcel('Laporan_Jadwal_SmartDisplay', 'Rekap Jadwal Kegiatan SmartDisplay', ['ID', 'Tanggal', 'Jam', 'Nama Kegiatan', 'Lokasi / Ruang', 'Keterangan', 'Status'], rows);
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
            if (btn.getAttribute('data-jact') === 'edit') {
              ctx.el.querySelector('#qjId').value = it.ID_Jadwal;
              ctx.el.querySelector('#qjNama').value = it.Nama_Kegiatan || '';
              ctx.el.querySelector('#qjTanggal').value = String(it.Tanggal || hariIni).slice(0, 10);
              ctx.el.querySelector('#qjMulai').value = it.Waktu_Mulai || '08:30';
              ctx.el.querySelector('#qjSelesai').value = it.Waktu_Selesai || '11:00';
              ctx.el.querySelector('#qjLokasi').value = it.Lokasi_Ruang || '';
              ctx.el.querySelector('#qjKet').value = it.Keterangan || '';
              ctx.el.querySelector('#judulFormQuickJdw').textContent = 'Edit Jadwal: ' + it.Nama_Kegiatan;
              ctx.el.querySelector('#btnSimpanQuickJdw').innerHTML = Ikon('save', 16) + ' Simpan Perubahan Jadwal';
              ctx.el.querySelector('#btnBatalEditQuickJdw').hidden = false;
              window.scrollTo({ top: 0, behavior: 'smooth' });
              ctx.el.querySelector('#qjNama').focus();
            } else if (confirm('Hapus jadwal "' + it.Nama_Kegiatan + '"?')) {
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
        });
      }
    },

    /* ---------- 4C-2. MENU KHUSUS: RUNNING TEXT (TEKS BERJALAN BAWAH TV) ---------- */
    teks: {
      judul: 'Running Text (Teks Berjalan)',
      muat: function () { return [['teks.list', {}], ['pengaturan.get', {}]]; },
      render: function (ctx) {
        return Promise.all([Q('teks.list', {}), Q('pengaturan.get', {})]).then(function (res) {
          if (ctx.basi()) return;
          var listT = (res[0] && res[0].items) || [];
          var cfgDisp = (res[1] && res[1].pengaturan) || {};
          var spdAktif = cfgDisp.Kecepatan_Running_Text || 'Normal';
          var szAktif = ukuranDasarRunningText(cfgDisp.Ukuran_Running_Text || 'Besar');
          var ytFullSaatIni = apakahSuaraYoutubeFull(cfgDisp);

          var pesanAktif = listT
            .filter(function (t) { return t.Status_Aktif === 'TRUE'; })
            .map(function (t) { return esc(t.Isi_Pesan); })
            .join(' &nbsp; ✦ &nbsp; ') || 'Belum ada pesan running text aktif.';

          ctx.el.innerHTML =
            '<div class="page-head">' +
              '<div><h1>Running Text (Teks Berjalan)</h1><p>Kelola kalimat pengumuman berjalan, kecepatan gerak, dan ukuran huruf di bagian bawah layar TV.</p></div>' +
              '<button type="button" class="btn btn-primary" id="btnTambahTeks">' + Ikon('plus', 16) + ' Tambah Pesan Running Text</button>' +
            '</div>' +

            '<div class="card">' +
              '<div class="chart-head" style="margin-bottom:10px">' +
                '<div><h3 style="display:flex;align-items:center;gap:9px"><span style="color:var(--amber)">' + Ikon('megaphone', 18) + '</span> Live Preview, Kecepatan &amp; Antrean Running Text</h3><small>Atur kecepatan, ukuran huruf yang jelas terbaca di TV, serta daftar pengumuman berjalan</small></div>' +
              '</div>' +
              '<div style="display:flex;flex-wrap:wrap;gap:14px;align-items:center;justify-content:space-between;padding:10px 14px;border-radius:10px;background:var(--adm-surface-2);border:1px solid var(--adm-border);margin-bottom:12px">' +
                '<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">' +
                  '<span style="font-size:12.5px;font-weight:700;color:var(--adm-muted)">KECEPATAN TEKS:</span>' +
                  '<div class="seg-tabs" id="segSpdQuick">' +
                    ['Lambat', 'Normal', 'Cepat'].map(function (k) {
                      return '<button type="button" class="seg-tab ' + (spdAktif === k ? 'on' : '') + '" data-qspd="' + k + '">' + k + '</button>';
                    }).join('') +
                  '</div>' +
                '</div>' +
                '<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">' +
                  '<span style="font-size:12.5px;font-weight:700;color:var(--adm-muted)">UKURAN HURUF TV:</span>' +
                  '<div class="seg-tabs" id="segSzQuick">' +
                    [['Normal', 'Standar'], ['Besar', 'Besar & Jelas'], ['Ekstra', 'Ekstra Besar']].map(function (u) {
                      return '<button type="button" class="seg-tab ' + (szAktif === u[0] ? 'on' : '') + '" data-qsz="' + u[0] + '">' + u[1] + '</button>';
                    }).join('') +
                  '</div>' +
                '</div>' +
              '</div>' +
              '<div class="ticker-preview-bar">' +
                '<span class="ticker-preview-label">INFO TERKINI</span>' +
                '<div class="ticker-preview-scroll" id="prevScrollTeks" style="font-weight:700;font-size:' + (szAktif === 'Ekstra' ? '22px' : (szAktif === 'Normal' ? '16px' : '19px')) + '">' + pesanAktif + '</div>' +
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

          function simpanCepatTicker(patchCfg) {
            T('pengaturan.save', { pengaturan: patchCfg }, {
              sesudah: [['pengaturan.get', {}], ['display.bundle', {}]]
            }).then(function () {
              Toast.tampil('Pengaturan Running Text TV diperbarui.', 'ok');
              AppRouter.muatUlang();
            }).catch(function (er) { Toast.tampil(er.message, 'err'); });
          }

          ctx.el.querySelectorAll('#segSpdQuick [data-qspd]').forEach(function (b) {
            b.onclick = function () { simpanCepatTicker({ Kecepatan_Running_Text: b.getAttribute('data-qspd') }); };
          });
          ctx.el.querySelectorAll('#segSzQuick [data-qsz]').forEach(function (b) {
            b.onclick = function () {
              simpanCepatTicker({
                Ukuran_Running_Text: paketUkuranTeksDenganYoutube(b.getAttribute('data-qsz'), ytFullSaatIni, ambilTemaDisplayTv(cfgDisp))
              });
            };
          });
          ctx.el.querySelector('#btnTambahTeks').onclick = function () { bukaModalTeks(null, listT.length + 1); };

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

    /* ---------- 4D. MENU KHUSUS: INFO PEGAWAI & LAYANAN ---------- */
    pegawai: {
      judul: 'Info Pegawai & Layanan',
      muat: function () { return [['pegawai.list', {}]]; },
      render: function (ctx) {
        return Q('pegawai.list', {}).then(function (d) {
          if (ctx.basi()) return;
          var items = (d && d.items) || [];
          var cfg = Object.assign({}, (d && d.pengaturan) || {});
          var st = HST.pegawai;
          clearInterval(st._simTimer);

          function hitungOtomatisDariItems() {
            var h = 0, dl = 0, iz = 0, sk = 0, tk = 0;
            items.forEach(function (r) {
              if (!r.Nama_Pegawai) return;
              var s = String(r.Status_Hadir || 'Hadir');
              if (s === 'DL') dl++;
              else if (s === 'Izin') iz++;
              else if (s === 'Sakit') sk++;
              else if (s === 'TK') tk++;
              else h++;
            });
            return { Hadir: h, DL: dl, Izin: iz, Sakit: sk, TK: tk };
          }

          function daftarPegawaiAktifPreview() {
            return items.filter(function (p) { return p && p.Nama_Pegawai && p.Status_Tampil !== 'FALSE'; });
          }

          function filterPeg() {
            var q = st.cari.toLowerCase();
            return items.filter(function (p) {
              if (!q) return true;
              return (
                String(p.Nama_Pegawai || '').toLowerCase().indexOf(q) >= 0 ||
                String(p.NIP || '').toLowerCase().indexOf(q) >= 0 ||
                String(p.Jabatan || '').toLowerCase().indexOf(q) >= 0
              );
            });
          }

          ctx.el.innerHTML =
            '<div class="page-head">' +
              '<div><h1>Info Pegawai &amp; Layanan</h1><p>Atur rekap kehadiran berikon profesional serta tampilan bergantian Foto Pegawai (Kanan) dan Nama, NIP, Jabatan (Kiri) di layar TV.</p></div>' +
            '</div>' +

            '<div class="charts-grid" style="margin-bottom:20px">' +
              /* Pengaturan Widget & Angka Kehadiran */
              '<form id="formCfgPegawai" class="card">' +
                '<div class="chart-head" style="margin-bottom:12px">' +
                  '<div><h3>Pengaturan Widget &amp; Rekap Kehadiran</h3><small>Konfigurasi rotasi tampilan di sidebar kanan layar TV</small></div>' +
                '</div>' +
                '<div style="display:grid;gap:10px;margin-bottom:14px">' +
                  '<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 14px;border-radius:10px;background:var(--adm-surface-2);border:1px solid var(--adm-border)">' +
                    '<div><b style="font-size:13.5px">Tampilkan Widget Info Pegawai di TV</b><small style="display:block;font-size:12px;color:var(--adm-muted)">Menampilkan kartu kehadiran di sidebar kanan</small></div>' +
                    '<label class="switch-wrap"><span class="switch"><input type="checkbox" id="chkPegWidget" ' + (cfg.Info_Pegawai_Aktif !== 'FALSE' ? 'checked' : '') + '><span class="switch-slider"></span></span></label>' +
                  '</div>' +
                  '<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 14px;border-radius:10px;background:var(--adm-surface-2);border:1px solid var(--adm-border)">' +
                    '<div><b style="font-size:13.5px">Rotasi Bergantian Profil &amp; Foto Pegawai</b><small style="display:block;font-size:12px;color:var(--adm-muted)">Setelah info kehadiran, berganti ke Nama/NIP/Jabatan (Kiri) &amp; Foto (Kanan)</small></div>' +
                    '<label class="switch-wrap"><span class="switch"><input type="checkbox" id="chkPegSlide" ' + (cfg.Pegawai_Slide_Aktif !== 'FALSE' ? 'checked' : '') + '><span class="switch-slider"></span></span></label>' +
                  '</div>' +
                '</div>' +

                '<div class="form-grid-2" style="margin-bottom:12px">' +
                  '<div class="form-field">' +
                    '<label for="selModePeg">Sumber Angka Kehadiran</label>' +
                    '<select id="selModePeg" class="sel" style="width:100%">' +
                      '<option value="Manual" ' + (cfg.Mode_Hitung_Pegawai !== 'Otomatis' ? 'selected' : '') + '>Input Angka Manual</option>' +
                      '<option value="Otomatis" ' + (cfg.Mode_Hitung_Pegawai === 'Otomatis' ? 'selected' : '') + '>Hitung Otomatis dari Daftar Pegawai</option>' +
                    '</select>' +
                  '</div>' +
                  '<div class="form-field">' +
                    '<label for="inpDurRotasiPeg">Durasi Bergantian (Detik)</label>' +
                    '<input id="inpDurRotasiPeg" type="number" min="4" max="60" class="inp mono" value="' + esc(cfg.Durasi_Rotasi_Pegawai || '7') + '">' +
                  '</div>' +
                '</div>' +

                '<div id="boxAngkaManualPeg" style="display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px;margin-bottom:14px;' + (cfg.Mode_Hitung_Pegawai === 'Otomatis' ? 'opacity:0.55;pointer-events:none' : '') + '">' +
                  '<div class="form-field"><label>Hadir</label><input id="pHadir" type="number" min="0" class="inp mono" value="' + esc(cfg.Pegawai_Hadir || '0') + '"></div>' +
                  '<div class="form-field"><label>Dinas Luar</label><input id="pDL" type="number" min="0" class="inp mono" value="' + esc(cfg.Pegawai_DL || '0') + '"></div>' +
                  '<div class="form-field"><label>Izin</label><input id="pIzin" type="number" min="0" class="inp mono" value="' + esc(cfg.Pegawai_Izin || '0') + '"></div>' +
                  '<div class="form-field"><label>Sakit</label><input id="pSakit" type="number" min="0" class="inp mono" value="' + esc(cfg.Pegawai_Sakit || '0') + '"></div>' +
                  '<div class="form-field"><label>Tanpa Ket.</label><input id="pTK" type="number" min="0" class="inp mono" value="' + esc(cfg.Pegawai_TK || '0') + '"></div>' +
                '</div>' +

                '<div style="display:flex;justify-content:flex-end">' +
                  '<button type="submit" class="btn btn-primary btn-sm" id="btnSimpanCfgPeg">' + Ikon('save', 16) + ' Simpan Pengaturan Pegawai</button>' +
                '</div>' +
              '</form>' +

              /* Simulasi Live Bergantian Persis Seperti Layar TV */
              '<div class="card" style="background:#0B1528;color:#F8FAFC;border-color:#2A3F5F;display:flex;flex-direction:column;justify-content:space-between">' +
                '<div>' +
                  '<div class="chart-head" style="margin-bottom:10px">' +
                    '<div><h3 style="color:#FFFFFF">Simulasi Live Bergantian di TV</h3><small style="color:#94A3B8">Berjalan &amp; berganti otomatis: Rekap Kehadiran → Profil Pegawai (' + daftarPegawaiAktifPreview().length + ' Pegawai Aktif)</small></div>' +
                    '<span class="pill-live" style="flex-shrink:0">AUTO ROTASI</span>' +
                  '</div>' +

                  '<div class="tv-card" style="background:rgba(15,27,48,0.9);border-color:#2A3F5F;margin-bottom:12px">' +
                    '<div class="tv-card-head">' +
                      '<div class="tv-card-title">' + Ikon('users', 15) + ' INFO PEGAWAI &amp; LAYANAN</div>' +
                    '</div>' +
                    '<div class="tv-peg-progress" id="simPegProg"><i></i></div>' +
                    '<div class="tv-pegawai-stage" id="simPegStage" style="min-height:118px"></div>' +
                  '</div>' +
                '</div>' +

                '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding-top:6px;border-top:1px solid rgba(42,63,95,0.5)">' +
                  '<small id="simPegInfoTxt" style="color:#94A3B8;font-size:12px"></small>' +
                  '<div style="display:flex;gap:6px">' +
                    '<button type="button" class="btn btn-sm" id="btnSimPrev" style="background:#152542;color:#F8FAFC;border-color:#2A3F5F;min-height:34px;padding:4px 10px">' + Ikon('chevLeft', 15) + ' Sebelumnya</button>' +
                    '<button type="button" class="btn btn-sm" id="btnSimNext" style="background:#152542;color:#F8FAFC;border-color:#2A3F5F;min-height:34px;padding:4px 10px">Berikutnya ' + Ikon('chevRight', 15) + '</button>' +
                  '</div>' +
                '</div>' +
              '</div>' +
            '</div>' +

            /* Tabel Daftar Pegawai */
            '<div class="toolbar">' +
              '<div class="toolbar-group">' +
                '<div class="input-search">' + Ikon('search', 17) + '<input class="inp" id="inpCariPegawai" placeholder="Cari nama pegawai, NIP, atau jabatan…" value="' + esc(st.cari) + '"></div>' +
              '</div>' +
              '<div style="display:flex;flex-wrap:wrap;gap:8px">' +
                '<button type="button" class="btn" id="btnExcelPegawai">' + Ikon('download', 16) + ' Unduh Excel</button>' +
                '<button type="button" class="btn" id="btnPdfPegawai">' + Ikon('printer', 16) + ' Cetak PDF</button>' +
                '<button type="button" class="btn btn-primary" id="btnTambahPegawai">' + Ikon('plus', 17) + ' Tambah Pegawai</button>' +
              '</div>' +
            '</div>' +
            '<div class="table-wrap">' +
              '<table class="data-table">' +
                '<thead><tr><th>Foto</th><th>Nama &amp; NIP</th><th>Jabatan</th><th>Status Kehadiran</th><th>Tampil di TV</th><th style="text-align:right">Aksi</th></tr></thead>' +
                '<tbody id="tbodyPegawai"></tbody>' +
              '</table>' +
            '</div>';

          var simStep = 0;
          function ambilAngkaRekapSaatIni() {
            var modeEl = ctx.el.querySelector('#selModePeg');
            if (modeEl && modeEl.value === 'Otomatis') {
              return hitungOtomatisDariItems();
            }
            return {
              Hadir: (ctx.el.querySelector('#pHadir') && ctx.el.querySelector('#pHadir').value) || '0',
              DL: (ctx.el.querySelector('#pDL') && ctx.el.querySelector('#pDL').value) || '0',
              Izin: (ctx.el.querySelector('#pIzin') && ctx.el.querySelector('#pIzin').value) || '0',
              Sakit: (ctx.el.querySelector('#pSakit') && ctx.el.querySelector('#pSakit').value) || '0',
              TK: (ctx.el.querySelector('#pTK') && ctx.el.querySelector('#pTK').value) || '0'
            };
          }

          function renderSimulasiPegawai() {
            var stage = ctx.el.querySelector('#simPegStage');
            var progEl = ctx.el.querySelector('#simPegProg');
            var infoEl = ctx.el.querySelector('#simPegInfoTxt');
            if (!stage || !document.body.contains(stage)) {
              clearInterval(st._simTimer);
              return;
            }
            var slideOn = ctx.el.querySelector('#chkPegSlide') ? ctx.el.querySelector('#chkPegSlide').checked : true;
            var listAktif = slideOn ? daftarPegawaiAktifPreview() : [];
            var total = 1 + listAktif.length;
            if (simStep >= total || simStep < 0) simStep = 0;

            var durDetik = Math.max(4, parseInt((ctx.el.querySelector('#inpDurRotasiPeg') && ctx.el.querySelector('#inpDurRotasiPeg').value) || '7', 10) || 7);
            if (progEl) {
              progEl.hidden = listAktif.length === 0;
              progEl.style.setProperty('--peg-dur', durDetik + 's');
              progEl.innerHTML = '<i></i>';
            }
            if (infoEl) {
              infoEl.textContent = listAktif.length
                ? ('Langkah ' + (simStep + 1) + ' dari ' + total + ' • Berganti tiap ' + durDetik + ' detik')
                : (slideOn ? 'Tambahkan pegawai di bawah agar profil bergantian tampil' : 'Rotasi profil dinonaktifkan (hanya tampil rekap angka)');
            }

            if (simStep === 0 || !listAktif.length) {
              var rk = ambilAngkaRekapSaatIni();
              stage.innerHTML =
                '<div class="tv-pegawai-grid">' +
                  '<div class="tv-peg-item"><span class="tv-peg-ic hadir">' + Ikon('empHadir', 16) + '</span><b style="color:#34D399">' + esc(rk.Hadir) + '</b><small>Hadir</small></div>' +
                  '<div class="tv-peg-item"><span class="tv-peg-ic dl">' + Ikon('empDL', 16) + '</span><b style="color:#FBBF24">' + esc(rk.DL) + '</b><small>Dinas Luar</small></div>' +
                  '<div class="tv-peg-item"><span class="tv-peg-ic izin">' + Ikon('empIzin', 16) + '</span><b style="color:#38BDF8">' + esc(rk.Izin) + '</b><small>Izin</small></div>' +
                  '<div class="tv-peg-item"><span class="tv-peg-ic sakit">' + Ikon('empSakit', 16) + '</span><b style="color:#FB7185">' + esc(rk.Sakit) + '</b><small>Sakit</small></div>' +
                  '<div class="tv-peg-item"><span class="tv-peg-ic tk">' + Ikon('empTK', 16) + '</span><b style="color:#CBD5E1">' + esc(rk.TK) + '</b><small>Tanpa Ket.</small></div>' +
                '</div>';
            } else {
              var emp = listAktif[simStep - 1];
              var stH = emp.Status_Hadir || 'Hadir';
              var fSrc = emp.URL_Foto ? normalisasiUrlGambar(emp.URL_Foto) : window.avatarPegawaiSvg(emp.Nama_Pegawai);
              var fbSrc = window.avatarPegawaiSvg(emp.Nama_Pegawai);
              stage.innerHTML =
                '<div class="tv-emp-showcase">' +
                  '<div class="tv-emp-left">' +
                    '<span class="tv-emp-status ' + esc(stH) + '">● ' + esc(labelStatusPegawai(stH)) + '</span>' +
                    '<div class="tv-emp-name">' + esc(emp.Nama_Pegawai) + '</div>' +
                    (emp.NIP ? '<div class="tv-emp-nip">NIP. ' + esc(emp.NIP) + '</div>' : '') +
                    '<div class="tv-emp-role">' + esc(emp.Jabatan || '') + '</div>' +
                  '</div>' +
                  '<div class="tv-emp-photo"><img id="simEmpImg" src="' + esc(fSrc) + '" alt="' + esc(emp.Nama_Pegawai) + '"></div>' +
                '</div>';
              var simImg = ctx.el.querySelector('#simEmpImg');
              if (simImg) {
                pasangFallbackGambar(simImg, emp.URL_Foto, function () { simImg.src = fbSrc; });
              }
            }
          }

          function mulaiTimerSimulasi() {
            clearInterval(st._simTimer);
            var durDetik = Math.max(4, parseInt((ctx.el.querySelector('#inpDurRotasiPeg') && ctx.el.querySelector('#inpDurRotasiPeg').value) || '7', 10) || 7);
            st._simTimer = setInterval(function () {
              if (ctx.basi() || AppRouter.halAktif !== 'pegawai') {
                clearInterval(st._simTimer);
                return;
              }
              var slideOn = ctx.el.querySelector('#chkPegSlide') ? ctx.el.querySelector('#chkPegSlide').checked : true;
              var listAktif = slideOn ? daftarPegawaiAktifPreview() : [];
              if (!listAktif.length) return;
              simStep = (simStep + 1) % (1 + listAktif.length);
              renderSimulasiPegawai();
            }, durDetik * 1000);
          }

          function simpanPengaturanPegawaiSekarang(pesanSukses, tanpaReload) {
            var btn = ctx.el.querySelector('#btnSimpanCfgPeg');
            if (btn) btn.disabled = true;
            return T('pengaturan.save', {
              pengaturan: {
                Info_Pegawai_Aktif: ctx.el.querySelector('#chkPegWidget').checked ? 'TRUE' : 'FALSE',
                Pegawai_Slide_Aktif: ctx.el.querySelector('#chkPegSlide').checked ? 'TRUE' : 'FALSE',
                Mode_Hitung_Pegawai: ctx.el.querySelector('#selModePeg').value,
                Durasi_Rotasi_Pegawai: ctx.el.querySelector('#inpDurRotasiPeg').value,
                Pegawai_Hadir: ctx.el.querySelector('#pHadir').value,
                Pegawai_DL: ctx.el.querySelector('#pDL').value,
                Pegawai_Izin: ctx.el.querySelector('#pIzin').value,
                Pegawai_Sakit: ctx.el.querySelector('#pSakit').value,
                Pegawai_TK: ctx.el.querySelector('#pTK').value
              }
            }, {
              sesudah: [['pegawai.list', {}], ['pengaturan.get', {}], ['display.bundle', {}]]
            }).then(function () {
              if (btn) btn.disabled = false;
              Toast.tampil(pesanSukses || 'Pengaturan Info Pegawai & Layanan disimpan.', 'ok');
              if (!tanpaReload) AppRouter.muatUlang();
            }).catch(function (er) {
              if (btn) btn.disabled = false;
              Toast.tampil(er.message, 'err');
            });
          }

          function gambarTabelPeg() {
            var tb = ctx.el.querySelector('#tbodyPegawai');
            var rows = filterPeg();
            if (!rows.length) {
              tb.innerHTML = '<tr><td colspan="6"><div class="empty-state"><b>Belum ada data profil pegawai</b><span>Klik "+ Tambah Pegawai" untuk menambahkan foto, Nama, NIP, dan Jabatan pegawai.</span></div></td></tr>';
              return;
            }
            tb.innerHTML = rows.map(function (p) {
              var fSrc = p.URL_Foto ? normalisasiUrlGambar(p.URL_Foto) : window.avatarPegawaiSvg(p.Nama_Pegawai);
              var fbSrc = window.avatarPegawaiSvg(p.Nama_Pegawai);
              return (
                '<tr data-pid="' + esc(p.ID_Pegawai) + '">' +
                  '<td><div style="width:48px;height:58px;border-radius:8px;overflow:hidden;border:1px solid var(--adm-border);background:#0B1528"><img src="' + esc(fSrc) + '" data-raw="' + esc(p.URL_Foto || '') + '" data-fb="' + esc(fbSrc) + '" alt="' + esc(p.Nama_Pegawai) + '" style="width:100%;height:100%;object-fit:cover;object-position:center top"></div></td>' +
                  '<td><b style="display:block">' + esc(p.Nama_Pegawai) + '</b><small class="mono" style="color:var(--amber)">' + (p.NIP ? 'NIP. ' + esc(p.NIP) : 'Tanpa NIP') + '</small></td>' +
                  '<td>' + esc(p.Jabatan) + '</td>' +
                  '<td>' +
                    '<select class="sel" data-pact="status" style="min-height:38px;padding:4px 10px;min-width:130px" aria-label="Status Kehadiran">' +
                      [['Hadir', 'Hadir'], ['DL', 'Dinas Luar'], ['Izin', 'Izin'], ['Sakit', 'Sakit'], ['TK', 'Tanpa Ket.']].map(function (s) {
                        return '<option value="' + s[0] + '" ' + ((p.Status_Hadir || 'Hadir') === s[0] ? 'selected' : '') + '>' + s[1] + '</option>';
                      }).join('') +
                    '</select>' +
                  '</td>' +
                  '<td><label class="switch-wrap"><span class="switch"><input type="checkbox" data-pact="toggle" ' + (p.Status_Tampil !== 'FALSE' ? 'checked' : '') + ' aria-label="Tampil di TV"><span class="switch-slider"></span></span></label></td>' +
                  '<td><div class="row-actions">' +
                    '<button type="button" class="act-btn" data-pact="edit" aria-label="Edit pegawai">' + Ikon('edit', 17) + '</button>' +
                    '<button type="button" class="act-btn del" data-pact="del" aria-label="Hapus pegawai">' + Ikon('trash', 17) + '</button>' +
                  '</div></td>' +
                '</tr>'
              );
            }).join('');

            tb.querySelectorAll('img[data-fb]').forEach(function (im) {
              pasangFallbackGambar(im, im.getAttribute('data-raw'), function () {
                im.src = im.getAttribute('data-fb');
              });
            });
          }

          gambarTabelPeg();
          renderSimulasiPegawai();
          mulaiTimerSimulasi();

          ctx.el.querySelector('#btnSimPrev').onclick = function () {
            var listAktif = daftarPegawaiAktifPreview();
            var tot = 1 + listAktif.length;
            simStep = (simStep - 1 + tot) % tot;
            renderSimulasiPegawai();
            mulaiTimerSimulasi();
          };
          ctx.el.querySelector('#btnSimNext').onclick = function () {
            var listAktif = daftarPegawaiAktifPreview();
            var tot = 1 + listAktif.length;
            simStep = (simStep + 1) % tot;
            renderSimulasiPegawai();
            mulaiTimerSimulasi();
          };

          ctx.el.querySelector('#chkPegWidget').onchange = function () {
            simpanPengaturanPegawaiSekarang('Status widget Info Pegawai diperbarui.', true);
          };
          ctx.el.querySelector('#chkPegSlide').onchange = function () {
            simStep = 0;
            renderSimulasiPegawai();
            mulaiTimerSimulasi();
            simpanPengaturanPegawaiSekarang('Pengaturan rotasi profil pegawai diperbarui.', true);
          };
          ctx.el.querySelector('#selModePeg').onchange = function (e) {
            var auto = e.target.value === 'Otomatis';
            var bx = ctx.el.querySelector('#boxAngkaManualPeg');
            bx.style.opacity = auto ? '0.55' : '1';
            bx.style.pointerEvents = auto ? 'none' : 'auto';
            if (auto) {
              var ot = hitungOtomatisDariItems();
              ctx.el.querySelector('#pHadir').value = ot.Hadir;
              ctx.el.querySelector('#pDL').value = ot.DL;
              ctx.el.querySelector('#pIzin').value = ot.Izin;
              ctx.el.querySelector('#pSakit').value = ot.Sakit;
              ctx.el.querySelector('#pTK').value = ot.TK;
            }
            simStep = 0;
            renderSimulasiPegawai();
            simpanPengaturanPegawaiSekarang('Sumber angka kehadiran diperbarui ke ' + (auto ? 'Hitung Otomatis.' : 'Input Manual.'), true);
          };

          ['#pHadir', '#pDL', '#pIzin', '#pSakit', '#pTK', '#inpDurRotasiPeg'].forEach(function (sel) {
            var inp = ctx.el.querySelector(sel);
            if (inp) {
              inp.oninput = function () {
                if (sel === '#inpDurRotasiPeg') mulaiTimerSimulasi();
                else simStep = 0;
                renderSimulasiPegawai();
              };
            }
          });

          ctx.el.querySelector('#formCfgPegawai').onsubmit = function (e) {
            e.preventDefault();
            simpanPengaturanPegawaiSekarang('Pengaturan Info Pegawai & Layanan disimpan.', false);
          };

          ctx.el.querySelector('#inpCariPegawai').oninput = function (e) { st.cari = e.target.value; gambarTabelPeg(); };
          ctx.el.querySelector('#btnTambahPegawai').onclick = function () { bukaModalPegawai(null, items.length + 1); };
          ctx.el.querySelector('#btnExcelPegawai').onclick = function () {
            var rows = filterPeg().map(function (p) {
              return [p.ID_Pegawai, p.Nama_Pegawai, p.NIP || '-', p.Jabatan, labelStatusPegawai(p.Status_Hadir), p.Status_Tampil !== 'FALSE' ? 'Tampil' : 'Sembunyi'];
            });
            unduhExcel('Daftar_Pegawai_SmartDisplay', 'Rekap Data Pegawai & Kehadiran SmartDisplay', ['ID', 'Nama Pegawai', 'NIP', 'Jabatan', 'Kehadiran', 'Tampil TV'], rows);
          };
          ctx.el.querySelector('#btnPdfPegawai').onclick = function () {
            var rows = filterPeg().map(function (p) {
              return [p.Nama_Pegawai, p.NIP || '-', p.Jabatan, labelStatusPegawai(p.Status_Hadir), p.Status_Tampil !== 'FALSE' ? 'Tampil' : 'Nonaktif'];
            });
            cetakPdfLaporan('Laporan Data Pegawai & Kehadiran SmartDisplay', 'Daftar profil pegawai dan status kehadiran layanan', ['Nama Pegawai', 'NIP', 'Jabatan', 'Status Kehadiran', 'Tampil TV'], rows);
          };

          var tbP = ctx.el.querySelector('#tbodyPegawai');
          tbP.onclick = function (e) {
            var btn = e.target.closest('button[data-pact]');
            if (!btn) return;
            var id = btn.closest('tr[data-pid]').getAttribute('data-pid');
            var it = items.find(function (x) { return x.ID_Pegawai === id; });
            if (!it) return;
            if (btn.getAttribute('data-pact') === 'edit') bukaModalPegawai(it, it.Urutan);
            else if (confirm('Hapus data pegawai "' + it.Nama_Pegawai + '"?')) {
              T('pegawai.delete', { ID_Pegawai: id }, {
                sesudah: [['pegawai.list', {}], ['display.bundle', {}]]
              }).then(function () { Toast.tampil('Data pegawai dihapus.', 'ok'); AppRouter.muatUlang(); })
                .catch(function (er) { Toast.tampil(er.message, 'err'); });
            }
          };
          tbP.onchange = function (e) {
            var tr = e.target.closest('tr[data-pid]');
            if (!tr) return;
            var id = tr.getAttribute('data-pid');
            if (e.target.getAttribute('data-pact') === 'status') {
              T('pegawai.status', { ID_Pegawai: id, Status_Hadir: e.target.value }, {
                sesudah: [['pegawai.list', {}], ['display.bundle', {}]]
              }).then(function () { Toast.tampil('Status kehadiran pegawai diperbarui.', 'ok'); AppRouter.muatUlang(); })
                .catch(function (er) { Toast.tampil(er.message, 'err'); });
            } else if (e.target.getAttribute('data-pact') === 'toggle') {
              var cb = e.target;
              T('pegawai.toggle', { ID_Pegawai: id, Status_Tampil: cb.checked ? 'TRUE' : 'FALSE' }, {
                sesudah: [['pegawai.list', {}], ['display.bundle', {}]]
              }).then(function () { Toast.tampil('Status tampil pegawai diperbarui.', 'ok'); AppRouter.muatUlang(); })
                .catch(function (er) { cb.checked = !cb.checked; Toast.tampil(er.message, 'err'); });
            }
          };
        });
      }
    },

    /* ---------- 4D-2. MENU KHUSUS: TEMA DISPLAY TV (TEMA AWAL & TEMA 2 SASIRANGAN BANJAR) ---------- */
    tema: {
      judul: 'Tema Display TV',
      muat: function () { return [['pengaturan.get', {}]]; },
      render: function (ctx) {
        return Q('pengaturan.get', {}).then(function (d) {
          if (ctx.basi()) return;
          var cfg = Object.assign({}, (d && d.pengaturan) || {});
          var temaAktif = ambilTemaDisplayTv(cfg);
          var namaInst = cfg.Nama_Instansi || 'KECAMATAN MATARAMAN';
          var subInst = cfg.Subjudul_Instansi || 'KABUPATEN BANJAR';
          var logoPrev = cfg.URL_Logo ? resolusiUrlLogoTajam(cfg.URL_Logo) : LOGO_VEKTOR_BANJAR;

          function kartuMiniTvHtml(kode) {
            var isSas = kode === 'sasirangan';
            var bdr = isSas ? 'rgba(232,184,84,0.48)' : 'rgba(42,63,95,0.75)';
            var aksen = isSas ? '#EAB955' : '#38BDF8';
            var jamClr = isSas ? '#F5CA63' : '#FFFFFF';
            var stageBg = isSas
              ? 'linear-gradient(100deg,rgba(11,19,33,0.84),rgba(15,25,42,0.58)),url(\'./img/sasirangan-banjar.jpg\') center/cover'
              : 'linear-gradient(135deg,#0B1930 0%,#12284A 100%)';
            var tickerBg = isSas
              ? 'linear-gradient(90deg,#121C2E,#1B2840)'
              : 'linear-gradient(90deg,#050B16,#091428)';
            var badgeBg = isSas
              ? 'linear-gradient(135deg,#F7DC94,#C78F2A)'
              : '#F59E0B';

            return (
              '<div class="theme-mock-screen ' + kode + '">' +
                /* Mini Header */
                '<div style="display:flex;align-items:center;justify-content:space-between;padding:4px 10px;border-radius:7px;background:rgba(11,19,34,0.86);border-bottom:1.5px solid ' + bdr + '">' +
                  '<div style="display:flex;align-items:center;gap:7px;min-width:0">' +
                    '<img src="' + esc(logoPrev) + '" alt="" style="height:18px;width:auto;object-fit:contain">' +
                    '<div style="line-height:1.1;min-width:0">' +
                      '<div style="font-size:6.5px;font-weight:800;color:#F59E0B;letter-spacing:0.08em">' + esc(subInst) + '</div>' +
                      '<div style="font-size:9px;font-weight:800;color:#FFF;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + esc(namaInst) + '</div>' +
                    '</div>' +
                  '</div>' +
                  (isSas ? '<div style="flex:1;height:12px;margin:0 10px;opacity:0.45;background:repeating-linear-gradient(90deg,transparent 0 4px,rgba(232,184,84,0.45) 4px 6px,transparent 6px 10px);border-top:1px solid rgba(232,184,84,0.35);border-bottom:1px solid rgba(232,184,84,0.35)"></div>' : '') +
                  '<div style="font-family:var(--f-mono);font-size:11px;font-weight:800;color:' + jamClr + '">19:45 WITA</div>' +
                '</div>' +

                /* Mini Main Grid (Identical Layout!) */
                '<div style="display:grid;grid-template-columns:2.1fr 1fr;gap:8px;min-height:0">' +
                  '<div style="border-radius:9px;border:1px solid ' + bdr + ';background:' + stageBg + ';padding:10px 12px;display:flex;flex-direction:column;justify-content:center;position:relative;overflow:hidden">' +
                    '<div style="position:absolute;top:0;left:0;width:62%;height:2px;background:' + (isSas ? '#F5CA63' : '#F59E0B') + '"></div>' +
                    '<img src="' + esc(logoPrev) + '" alt="" style="position:absolute;right:12px;top:50%;transform:translateY(-50%);height:64px;opacity:' + (isSas ? '0.32' : '0.14') + '">' +
                    '<div style="border-left:2.5px solid #F59E0B;padding-left:8px;max-width:75%">' +
                      '<span style="display:inline-block;padding:1.5px 6px;border-radius:99px;background:' + badgeBg + ';color:#111;font-size:6.5px;font-weight:800;margin-bottom:4px">✦ PENGUMUMAN RESMI</span>' +
                      '<div style="font-size:11px;font-weight:800;color:#FFF;line-height:1.2;margin-bottom:3px">Pelaksanaan Pra-Musrenbang</div>' +
                      '<div style="font-size:7.5px;color:#E2E8F0;line-height:1.35">Layanan &amp; Informasi Publik Terpadu Kecamatan</div>' +
                    '</div>' +
                  '</div>' +
                  '<div style="display:flex;flex-direction:column;gap:5px;min-height:0">' +
                    '<div style="flex:1;border-radius:7px;border:1px solid ' + bdr + ';background:rgba(13,22,38,0.88);padding:5px 7px;display:flex;flex-direction:column;justify-content:space-between">' +
                      '<div style="font-size:6.5px;font-weight:800;color:#CBD5E1">JADWAL SHOLAT BERIKUTNYA</div>' +
                      '<div style="padding:3px 6px;border-radius:5px;background:' + (isSas ? 'rgba(217,164,65,0.24)' : 'rgba(56,189,248,0.16)') + ';border:1px solid ' + (isSas ? 'rgba(232,184,84,0.5)' : 'rgba(56,189,248,0.35)') + ';font-size:8px;font-weight:800;color:' + aksen + '">ISYA • 19:48 WITA</div>' +
                    '</div>' +
                    '<div style="flex:1;border-radius:7px;border:1px solid ' + bdr + ';background:rgba(13,22,38,0.88);padding:5px 7px;display:flex;flex-direction:column;justify-content:space-between">' +
                      '<div style="font-size:6.5px;font-weight:800;color:#CBD5E1">INFO PEGAWAI &amp; LAYANAN</div>' +
                      '<div style="font-size:7.5px;font-weight:700;color:#34D399">● HADIR <span style="color:#FFF;margin-left:4px">Profil &amp; Foto</span></div>' +
                    '</div>' +
                    '<div style="flex:1;border-radius:7px;border:1px solid ' + bdr + ';background:rgba(13,22,38,0.88);padding:5px 7px;display:flex;flex-direction:column;justify-content:space-between">' +
                      '<div style="font-size:6.5px;font-weight:800;color:#CBD5E1">JADWAL KEGIATAN HARI INI</div>' +
                      '<div style="font-size:7px;color:#FDE68A">09:30 • Rapat Koordinasi</div>' +
                    '</div>' +
                  '</div>' +
                '</div>' +

                /* Mini Footer Ticker */
                '<div style="display:flex;align-items:center;gap:7px;padding:0 8px;border-radius:6px;background:' + tickerBg + ';border-top:1.5px solid ' + (isSas ? 'rgba(232,184,84,0.68)' : 'rgba(245,158,11,0.45)') + '">' +
                  '<span style="padding:1.5px 6px;border-radius:99px;background:' + badgeBg + ';color:#111;font-size:6.5px;font-weight:800">INFO TERKINI</span>' +
                  '<span style="font-size:7.5px;font-weight:700;color:#FFF;white-space:nowrap;overflow:hidden">Selamat Datang di Layanan Informasi Digital — Utamakan Pelayanan Prima</span>' +
                '</div>' +
              '</div>'
            );
          }

          ctx.el.innerHTML =
            '<div class="page-head">' +
              '<div>' +
                '<h1>Tema Display TV</h1>' +
                '<p>Pilih suasana visual Layar TV Publik. Tata letak, data, jadwal sholat, adzan, dan seluruh fitur tetap 100% sama tanpa berubah.</p>' +
              '</div>' +
              '<a href="#/tv" class="btn btn-amber">' + Ikon('tv', 16) + ' Buka &amp; Lihat Layar TV</a>' +
            '</div>' +

            '<div class="theme-gallery-grid">' +
              /* KARTU TEMA 1: TEMA AWAL */
              '<div class="theme-pick-card ' + (temaAktif === 'klasik' ? 'active' : '') + '" data-pick-tema="klasik">' +
                kartuMiniTvHtml('klasik') +
                '<div class="theme-pick-body">' +
                  '<div>' +
                    '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:6px">' +
                      '<h3 style="margin:0;font-size:17px">Tema 1 — Modern Navy Digital (Tema Awal)</h3>' +
                      (temaAktif === 'klasik'
                        ? '<span class="pill-live">TEMA AKTIF ✓</span>'
                        : '<span class="chip-meta">Tersedia</span>') +
                    '</div>' +
                    '<p style="margin:0;font-size:13px;color:var(--adm-muted);line-height:1.5">Tampilan awal SmartDisplay bernuansa biru malam modern (*dark glassmorphism*) dengan aksen biru sian dan emas tegas yang bersih dan minimalis.</p>' +
                  '</div>' +
                  '<div style="display:flex;justify-content:flex-end;padding-top:6px">' +
                    '<button type="button" class="btn ' + (temaAktif === 'klasik' ? 'btn-amber' : 'btn-primary') + '" data-btn-tema="klasik" style="width:100%;justify-content:center">' +
                      Ikon(temaAktif === 'klasik' ? 'check' : 'palette', 16) + ' ' +
                      (temaAktif === 'klasik' ? 'Sedang Digunakan di Layar TV' : 'Aktifkan Tema 1 (Tema Awal)') +
                    '</button>' +
                  '</div>' +
                '</div>' +
              '</div>' +

              /* KARTU TEMA 2: SASIRANGAN BANJAR & ORNAMEN EMAS */
              '<div class="theme-pick-card ' + (temaAktif === 'sasirangan' ? 'active' : '') + '" data-pick-tema="sasirangan">' +
                kartuMiniTvHtml('sasirangan') +
                '<div class="theme-pick-body">' +
                  '<div>' +
                    '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:6px">' +
                      '<h3 style="margin:0;font-size:17px">Tema 2 — Sasirangan Banjar &amp; Ornamen Emas</h3>' +
                      (temaAktif === 'sasirangan'
                        ? '<span class="pill-live">TEMA AKTIF ✓</span>'
                        : '<span class="chip-meta" style="color:var(--amber);border-color:rgba(245,158,11,0.4)">Khas Kab. Banjar</span>') +
                    '</div>' +
                    '<p style="margin:0;font-size:13px;color:var(--adm-muted);line-height:1.5">Memadukan tekstur kain Sasirangan khas Banjar dengan pita ukiran emas pada header &amp; running text, jam digital emas, bingkai kartu berornamen sudut emas, serta tata letak yang tetap identik.</p>' +
                  '</div>' +
                  '<div style="display:flex;justify-content:flex-end;padding-top:6px">' +
                    '<button type="button" class="btn ' + (temaAktif === 'sasirangan' ? 'btn-amber' : 'btn-primary') + '" data-btn-tema="sasirangan" style="width:100%;justify-content:center">' +
                      Ikon(temaAktif === 'sasirangan' ? 'check' : 'palette', 16) + ' ' +
                      (temaAktif === 'sasirangan' ? 'Sedang Digunakan di Layar TV' : 'Aktifkan Tema 2 (Sasirangan Banjar)') +
                    '</button>' +
                  '</div>' +
                '</div>' +
              '</div>' +
            '</div>';

          ctx.el.querySelectorAll('[data-btn-tema]').forEach(function (btn) {
            btn.onclick = function () {
              var pilih = btn.getAttribute('data-btn-tema') === 'sasirangan' ? 'sasirangan' : 'klasik';
              btn.disabled = true;
              btn.textContent = 'Menerapkan Tema…';
              T('pengaturan.save', {
                pengaturan: {
                  Tema_Display_TV: pilih,
                  Ukuran_Running_Text: paketUkuranTeksDenganYoutube(cfg.Ukuran_Running_Text, apakahSuaraYoutubeFull(cfg), pilih)
                }
              }, {
                sesudah: [['pengaturan.get', {}], ['display.bundle', {}]]
              }).then(function () {
                Toast.tampil(
                  pilih === 'sasirangan'
                    ? 'Tema 2 (Sasirangan Banjar & Ornamen Emas) aktif di Layar TV!'
                    : 'Tema 1 (Tema Awal Modern Navy) aktif di Layar TV!',
                  'ok'
                );
                AppRouter.muatUlang();
              }).catch(function (er) {
                btn.disabled = false;
                Toast.tampil(er.message, 'err');
              });
            };
          });
        });
      }
    },

    /* ---------- 4E. UPLOAD LOGO, PENGINGAT SHOLAT & SANDI MUDAH ---------- */
    pengaturan: {
      judul: 'Upload Logo, Sholat & Keamanan',
      muat: function () { return [['pengaturan.get', {}]]; },
      render: function (ctx) {
        return Q('pengaturan.get', {}).then(function (d) {
          if (ctx.basi()) return;
          var cfg = Object.assign({}, (d && d.pengaturan) || {});
          var kotaList = (d && d.daftarKota) || [];
          var temaTerpilih = cfg.Tema_Wallpaper_Sholat || 'masjid_malam';
          var adaPin = !!(d && d.adaSandiTambahan);
          var logoBase64Pending = '';
          var wallBase64Pending = '';
          var kecepatanVal = cfg.Kecepatan_Running_Text || 'Normal';
          var ukuranTeksVal = ukuranDasarRunningText(cfg.Ukuran_Running_Text || 'Besar');
          var suaraYoutubeVal = apakahSuaraYoutubeFull(cfg);
          var temaTvVal = ambilTemaDisplayTv(cfg);
          var suaraAdzanVal = apakahSuaraAdzanAktif(cfg);
          var angkaDurasiAdzan = Math.max(15, parseInt(cfg.Durasi_Masuk_Waktu_Detik || '210', 10) || 210);

          ctx.el.innerHTML =
            '<div class="page-head">' +
              '<div><h1>Upload Logo, Pengingat Sholat &amp; Sandi</h1><p>Kelola logo resmi instansi, kecepatan &amp; ukuran Running Text, password tambahan mudah diingat, serta pengingat waktu sholat.</p></div>' +
              '<span class="chip-meta">Sinkronisasi Sholat: ' + esc(cfg.Sync_Sholat_Terakhir || 'Otomatis') + '</span>' +
            '</div>' +

            /* KARTU KHUSUS SANDI TAMBAHAN MUDAH DIINGAT (TANPA MENGUBAH SANDI LAMA) */
            '<section class="card" style="margin-bottom:20px;border-color:rgba(245,158,11,0.4)">' +
              '<div class="sec-head" style="margin-bottom:12px">' +
                '<span class="kpi-ic amber">' + Ikon('key', 20) + '</span>' +
                '<div style="flex:1">' +
                  '<h2>Buat Password Baru Mudah Diingat (Tanpa Mengubah Password Lama)</h2>' +
                  '<small>Password utama Anda tetap aktif dan tidak berubah. Anda dapat login memakai password lama maupun password baru di bawah ini.</small>' +
                '</div>' +
                '<span class="pill-live" style="' + (adaPin ? '' : 'background:rgba(148,163,184,0.16);border-color:#64748B;color:#CBD5E1') + '">' +
                  (adaPin ? 'Sandi Mudah: Aktif' : 'Belum Diatur') +
                '</span>' +
              '</div>' +
              '<form id="formSandiMudah" style="display:flex;flex-wrap:wrap;gap:10px;align-items:flex-end">' +
                '<div class="form-field" style="flex:1;min-width:240px">' +
                  '<label for="inpSandiMudah">Ketik Password / PIN Baru yang Mudah Diingat (Min. 4 Karakter)</label>' +
                  '<input id="inpSandiMudah" type="text" class="inp" placeholder="' + (adaPin ? 'Ketik password baru bila ingin mengganti sandi mudah saat ini…' : 'Contoh: mataraman2026 atau 123456') + '" minlength="4" required>' +
                '</div>' +
                '<button type="submit" class="btn btn-amber" id="btnSimpanPin">' + Ikon('key', 16) + ' Simpan Password Mudah Diingat</button>' +
                (adaPin ? '<button type="button" class="btn btn-danger" id="btnHapusPin">Nonaktifkan Sandi Mudah</button>' : '') +
                '<button type="button" class="btn" id="btnUbahSandi">' + Ikon('lock', 15) + ' Ubah Sandi Utama</button>' +
              '</form>' +
            '</section>' +

            '<form id="formPengaturan" class="settings-stack">' +
              /* SECTION A: UPLOAD LOGO INSTANSI, IDENTITAS & RUNNING TEXT */
              '<section class="card">' +
                '<div class="sec-head">' +
                  '<span class="kpi-ic cyan">' + Ikon('image', 20) + '</span>' +
                  '<div><h2>Upload Logo Instansi &amp; Pengaturan Running Text</h2><small>Logo tampil besar, utuh, dan tidak terpotong pada pojok kiri atas layar TV</small></div>' +
                '</div>' +

                '<div style="display:grid;grid-template-columns:minmax(260px,1fr) 2fr;gap:18px;align-items:center;padding:16px;border-radius:12px;background:var(--adm-surface-2);border:1px solid var(--adm-border);margin-bottom:18px">' +
                  '<div style="display:flex;align-items:center;gap:16px">' +
                    '<div class="adm-logo-preview" id="boxLogoPrev">' +
                      (cfg.URL_Logo ? '<img src="' + esc(resolusiUrlLogoTajam(cfg.URL_Logo)) + '" alt="Logo">' : Ikon('building', 34)) +
                    '</div>' +
                    '<div>' +
                      '<b style="font-size:14.5px;display:block" id="txtNamaLogo">' +
                        (cfg.URL_Logo
                          ? (resolusiUrlLogoTajam(cfg.URL_Logo) === LOGO_VEKTOR_BANJAR ? 'Logo Vektor Ultra-HD Aktif ✓ (Anti-Pecah TV 4K)' : 'Logo Instansi Resolusi Tinggi Aktif ✓')
                          : 'Belum Ada Logo Kustom') +
                      '</b>' +
                      '<small style="font-size:12px;color:var(--adm-muted)">Mendukung SVG Vektor (direkomendasikan untuk TV Besar 4K), PNG Ultra-HD, WebP</small>' +
                    '</div>' +
                  '</div>' +
                  '<div style="display:flex;flex-wrap:wrap;gap:10px;justify-content:flex-end;align-items:center">' +
                    '<button type="button" class="btn btn-sm" id="btnPakaiVektorBanjar" style="border-color:rgba(52,211,153,0.5);color:#34D399">' + Ikon('check', 15) + ' Vektor HD Kab. Banjar (4K)</button>' +
                    '<label class="btn btn-amber" style="cursor:pointer">' +
                      '<input type="file" id="fileLogo" accept=".svg,image/svg+xml,image/*" hidden>' +
                      Ikon('upload', 16) + ' Upload Logo HD / SVG' +
                    '</label>' +
                    (cfg.URL_Logo ? '<button type="button" class="btn btn-sm" id="btnResetLogo">Reset Logo</button>' : '') +
                    '<input id="inpUrlLogoManual" class="inp" style="max-width:240px" placeholder="Atau tempel URL logo…" value="' + esc((cfg.URL_Logo && cfg.URL_Logo.indexOf('data:') !== 0) ? cfg.URL_Logo : '') + '">' +
                  '</div>' +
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

                '<div class="form-grid-2" style="margin-bottom:16px;padding:14px 16px;border-radius:12px;background:var(--adm-surface-2);border:1px solid var(--adm-border)">' +
                  '<div class="form-field">' +
                    '<label>Kecepatan Running Text (Ticker Bawah TV)</label>' +
                    '<div class="seg-tabs" id="segKecepatan">' +
                      ['Lambat', 'Normal', 'Cepat'].map(function (k) {
                        return '<button type="button" class="seg-tab ' + (kecepatanVal === k ? 'on' : '') + '" data-spd="' + k + '">' + k + '</button>';
                      }).join('') +
                    '</div>' +
                  '</div>' +
                  '<div class="form-field">' +
                    '<label>Ukuran &amp; Kejelasan Huruf Running Text TV</label>' +
                    '<div class="seg-tabs" id="segUkuranTeks">' +
                      [['Normal', 'Standar'], ['Besar', 'Besar & Jelas'], ['Ekstra', 'Ekstra Besar']].map(function (u) {
                        return '<button type="button" class="seg-tab ' + (ukuranTeksVal === u[0] ? 'on' : '') + '" data-sz="' + u[0] + '">' + u[1] + '</button>';
                      }).join('') +
                    '</div>' +
                  '</div>' +
                  '<div class="form-field" style="grid-column:1 / -1;padding-top:6px;border-top:1px solid var(--adm-border)">' +
                    '<label>Suara Video YouTube di Layar TV (Hanya Diatur Admin • Subtitle Otomatis Mati)</label>' +
                    '<div class="seg-tabs" id="segSuaraYoutubeCfg" style="max-width:420px">' +
                      '<button type="button" class="seg-tab ' + (!suaraYoutubeVal ? 'on' : '') + '" data-ytcfg="MUTE">' + Ikon('volumeOff', 15) + ' Matikan (Bisu)</button>' +
                      '<button type="button" class="seg-tab ' + (suaraYoutubeVal ? 'on' : '') + '" data-ytcfg="FULL">' + Ikon('volume', 15) + ' Hidup (Suara Full)</button>' +
                    '</div>' +
                  '</div>' +
                '</div>' +

                '<div style="display:flex;justify-content:flex-end">' +
                  '<button type="submit" class="btn btn-primary">' + Ikon('save', 17) + ' Simpan Logo &amp; Pengaturan Display</button>' +
                '</div>' +
              '</section>' +

              /* SECTION B: PENGINGAT WAKTU SHOLAT */
              '<section class="card card-accent-top">' +
                '<div class="sec-head">' +
                  '<span class="kpi-ic emerald">' + Ikon('mosque', 20) + '</span>' +
                  '<div><h2>Pengaturan Pengingat Waktu Sholat</h2><small>Otomatisasi hitung mundur 1 menit dan layar penuh pengingat waktu sholat berikon tematik</small></div>' +
                '</div>' +

                '<div class="master-toggle-box">' +
                  '<div>' +
                    '<b>Aktifkan Penanda &amp; Hitung Mundur Waktu Sholat</b>' +
                    '<small>Menampilkan overlay layar penuh secara otomatis menjelang dan saat waktu sholat tiba (dapat dimatikan kapan saja).</small>' +
                  '</div>' +
                  '<label class="switch-wrap"><span class="switch"><input type="checkbox" id="chkSholatMaster" ' + (cfg.Sholat_Aktif === 'TRUE' ? 'checked' : '') + '><span class="switch-slider"></span></span></label>' +
                '</div>' +

                '<div id="areaKontrolSholat" style="' + (cfg.Sholat_Aktif === 'TRUE' ? '' : 'opacity:0.55') + '">' +
                  '<div class="master-toggle-box" style="margin-bottom:16px;background:linear-gradient(135deg,rgba(16,185,129,0.11),rgba(245,158,11,0.08));border-color:rgba(16,185,129,0.42)">' +
                    '<div style="display:flex;align-items:center;gap:12px">' +
                      '<span class="kpi-ic emerald" id="icSuaraAdzanBox">' + Ikon(suaraAdzanVal ? 'volume' : 'volumeOff', 20) + '</span>' +
                      '<div>' +
                        '<b>Kumandangkan Suara Adzan Saat Masuk Waktu Sholat</b>' +
                        '<small id="ketSuaraAdzan">' +
                          (suaraAdzanVal
                            ? 'Suara Adzan AKTIF — Setelah hitung mundur 1 menit selesai, suara adzan berkumandang penuh (±3 menit 28 detik) disertai animasi kaligrafi lalu kembali ke layar semula.'
                            : 'Suara Adzan NONAKTIF — Hanya menampilkan layar animasi masuk waktu sholat tanpa suara.') +
                        '</small>' +
                      '</div>' +
                    '</div>' +
                    '<div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">' +
                      '<button type="button" class="btn btn-sm" id="btnTesSuaraAdzan" style="border-color:rgba(52,211,153,0.5);color:#34D399">' + Ikon('volume', 15) + ' Tes Suara &amp; Animasi Adzan</button>' +
                      '<label class="switch-wrap" title="Aktifkan atau matikan suara adzan"><span class="switch"><input type="checkbox" id="chkSuaraAdzan" ' + (suaraAdzanVal ? 'checked' : '') + '><span class="switch-slider"></span></span></label>' +
                    '</div>' +
                  '</div>' +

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
                      '<label for="inpAdzDetik">Durasi Tanpa Suara (Detik)</label>' +
                      '<input id="inpAdzDetik" type="number" min="15" max="900" class="inp mono" value="' + esc(angkaDurasiAdzan) + '" title="Dipakai bila Suara Adzan dinonaktifkan. Bila Suara Adzan aktif, durasi otomatis mengikuti panjang audio adzan.">' +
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
                  '<button type="button" class="btn btn-amber" id="btnPreviewSholat">' + Ikon('play', 16) + ' Uji Coba / Preview Layar Sholat (1 Menit)</button>' +
                  '<button type="submit" class="btn btn-primary" id="btnSimpanCfg">' + Ikon('save', 17) + ' Simpan Semua Pengaturan</button>' +
                '</div>' +
              '</section>' +
            '</form>';

          var chkM = ctx.el.querySelector('#chkSholatMaster');
          var areaS = ctx.el.querySelector('#areaKontrolSholat');
          var chkAdzan = ctx.el.querySelector('#chkSuaraAdzan');
          chkM.onchange = function () { areaS.style.opacity = chkM.checked ? '1' : '0.55'; };

          chkAdzan.onchange = function () {
            suaraAdzanVal = chkAdzan.checked;
            var icBox = ctx.el.querySelector('#icSuaraAdzanBox');
            var ketBox = ctx.el.querySelector('#ketSuaraAdzan');
            if (icBox) icBox.innerHTML = Ikon(suaraAdzanVal ? 'volume' : 'volumeOff', 20);
            if (ketBox) {
              ketBox.textContent = suaraAdzanVal
                ? 'Suara Adzan AKTIF — Setelah hitung mundur 1 menit selesai, suara adzan berkumandang penuh (±3 menit 28 detik) disertai animasi kaligrafi lalu kembali ke layar semula.'
                : 'Suara Adzan NONAKTIF — Hanya menampilkan layar animasi masuk waktu sholat tanpa suara.';
            }
            var angkaAdz = Math.max(15, parseInt(ctx.el.querySelector('#inpAdzDetik').value || '120', 10) || 120);
            T('pengaturan.save', {
              pengaturan: {
                Suara_Adzan_Aktif: suaraAdzanVal ? 'TRUE' : 'FALSE',
                Durasi_Masuk_Waktu_Detik: String(angkaAdz) + (suaraAdzanVal ? '' : '|MUTE')
              }
            }, {
              sesudah: [['pengaturan.get', {}], ['dash.data', {}], ['display.bundle', {}]]
            }).then(function () {
              Toast.tampil(suaraAdzanVal ? 'Suara Adzan diaktifkan.' : 'Suara Adzan dinonaktifkan (tanpa suara).', 'ok');
            }).catch(function (er) { Toast.tampil(er.message, 'err'); });
          };

          ctx.el.querySelectorAll('#segKecepatan .seg-tab').forEach(function (b) {
            b.onclick = function () {
              kecepatanVal = b.getAttribute('data-spd');
              ctx.el.querySelectorAll('#segKecepatan .seg-tab').forEach(function (x) { x.classList.toggle('on', x === b); });
            };
          });

          ctx.el.querySelectorAll('#segUkuranTeks .seg-tab').forEach(function (b) {
            b.onclick = function () {
              ukuranTeksVal = b.getAttribute('data-sz');
              ctx.el.querySelectorAll('#segUkuranTeks .seg-tab').forEach(function (x) { x.classList.toggle('on', x === b); });
            };
          });

          ctx.el.querySelectorAll('#segSuaraYoutubeCfg .seg-tab').forEach(function (b) {
            b.onclick = function () {
              suaraYoutubeVal = b.getAttribute('data-ytcfg') === 'FULL';
              ctx.el.querySelectorAll('#segSuaraYoutubeCfg .seg-tab').forEach(function (x) { x.classList.toggle('on', x === b); });
            };
          });

          ctx.el.querySelector('#formSandiMudah').onsubmit = function (e) {
            e.preventDefault();
            var inpPin = ctx.el.querySelector('#inpSandiMudah');
            var btnP = ctx.el.querySelector('#btnSimpanPin');
            var valPin = inpPin.value.trim();
            if (valPin.length < 4) {
              Toast.tampil('Password mudah diingat minimal 4 karakter.', 'warn');
              return;
            }
            btnP.disabled = true;
            T('auth.buatSandiTambahan', { sandiTambahan: valPin }, {
              sesudah: [['pengaturan.get', {}]]
            }).then(function (r) {
              btnP.disabled = false;
              inpPin.value = '';
              Toast.tampil((r && r.pesan) || 'Password tambahan aktif! Password lama tetap bisa dipakai.', 'ok');
              AppRouter.muatUlang();
            }).catch(function (er) {
              btnP.disabled = false;
              Toast.tampil(er.message, 'err');
            });
          };

          var btnHapusPin = ctx.el.querySelector('#btnHapusPin');
          if (btnHapusPin) {
            btnHapusPin.onclick = function () {
              if (!confirm('Nonaktifkan sandi mudah diingat? (Sandi utama Anda tetap aktif).')) return;
              T('auth.hapusSandiTambahan', {}, { sesudah: [['pengaturan.get', {}]] })
                .then(function (r) {
                  Toast.tampil((r && r.pesan) || 'Sandi mudah dinonaktifkan.', 'info');
                  AppRouter.muatUlang();
                }).catch(function (er) { Toast.tampil(er.message, 'err'); });
            };
          }

          var hapusLogoFlag = false;
          var btnPakaiVektor = ctx.el.querySelector('#btnPakaiVektorBanjar');
          if (btnPakaiVektor) {
            btnPakaiVektor.onclick = function () {
              hapusLogoFlag = false;
              logoBase64Pending = '';
              ctx.el.querySelector('#inpUrlLogoManual').value = LOGO_VEKTOR_BANJAR;
              ctx.el.querySelector('#boxLogoPrev').innerHTML = '<img src="' + LOGO_VEKTOR_BANJAR + '" alt="Logo Vektor Kab. Banjar">';
              ctx.el.querySelector('#txtNamaLogo').textContent = 'Logo Vektor Ultra-HD Kab. Banjar Aktif ✓';
              T('pengaturan.save', {
                pengaturan: { URL_Logo: LOGO_VEKTOR_BANJAR }
              }, {
                sesudah: [['pengaturan.get', {}], ['display.bundle', {}]]
              }).then(function () {
                Toast.tampil('Logo Vektor Ultra-HD Kab. Banjar diterapkan (Tajam & Anti-Pecah di TV 4K).', 'ok');
              }).catch(function (er) { Toast.tampil(er.message, 'err'); });
            };
          }

          var btnResetLogo = ctx.el.querySelector('#btnResetLogo');
          if (btnResetLogo) {
            btnResetLogo.onclick = function () {
              hapusLogoFlag = true;
              logoBase64Pending = '';
              ctx.el.querySelector('#inpUrlLogoManual').value = '';
              ctx.el.querySelector('#boxLogoPrev').innerHTML = Ikon('building', 34);
              ctx.el.querySelector('#txtNamaLogo').textContent = 'Logo akan direset (Klik Simpan)';
            };
          }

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
            kompresGambar(f, 2048, 2048, true).then(function (b64) {
              hapusLogoFlag = false;
              if (f.type === 'image/svg+xml' || /\.svg$/i.test(f.name || '')) {
                /* Simpan SVG kecil langsung atau via Drive tanpa menurunkan ketajaman vektor */
                if (b64.length <= 45000) {
                  logoBase64Pending = '';
                  ctx.el.querySelector('#inpUrlLogoManual').value = b64;
                } else {
                  logoBase64Pending = b64;
                }
              } else {
                logoBase64Pending = b64;
              }
              ctx.el.querySelector('#boxLogoPrev').innerHTML = '<img src="' + b64 + '" alt="Logo">';
              ctx.el.querySelector('#txtNamaLogo').textContent = f.name + ' — Resolusi Ultra-HD (Klik Simpan)';
              Toast.tampil('Logo Ultra-HD siap disimpan (ketajaman TV besar terjaga). Klik Simpan.', 'info');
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
              waktu: (d.sholatHariIni && d.sholatHariIni.waktu) || { Subuh: '04:50', Dzuhur: '12:24', Ashar: '15:50', Maghrib: '18:33', Isya: '19:48' },
              zona: ctx.el.querySelector('#selZonaWaktu').value,
              countdownDetik: parseInt(ctx.el.querySelector('#inpCdDetik').value || '60', 10) || 60,
              adzanDetik: parseInt(ctx.el.querySelector('#inpAdzDetik').value || '120', 10) || 120,
              suaraAdzan: chkAdzan.checked,
              temaWallpaper: temaTerpilih,
              urlWallpaperKustom: wallBase64Pending || cfg.URL_Wallpaper_Kustom
            });
          };

          ctx.el.querySelector('#btnTesSuaraAdzan').onclick = function () {
            SholatEngine.mulaiSimulasi({
              waktu: (d.sholatHariIni && d.sholatHariIni.waktu) || { Subuh: '04:50', Dzuhur: '12:24', Ashar: '15:50', Maghrib: '18:33', Isya: '19:48' },
              zona: ctx.el.querySelector('#selZonaWaktu').value,
              countdownDetik: 3,
              adzanDetik: parseInt(ctx.el.querySelector('#inpAdzDetik').value || '120', 10) || 120,
              suaraAdzan: chkAdzan.checked,
              temaWallpaper: temaTerpilih,
              urlWallpaperKustom: wallBase64Pending || cfg.URL_Wallpaper_Kustom
            });
          };

          ctx.el.querySelector('#btnUbahSandi').onclick = function () { bukaModalUbahSandi(); };

          ctx.el.querySelector('#formPengaturan').onsubmit = function (e) {
            e.preventDefault();
            var btn = ctx.el.querySelector('#btnSimpanCfg');
            btn.disabled = true;
            var angkaAdzSimpan = Math.max(15, parseInt(ctx.el.querySelector('#inpAdzDetik').value || '120', 10) || 120);
            var payload = {
              pengaturan: {
                Sholat_Aktif: chkM.checked ? 'TRUE' : 'FALSE',
                Suara_Adzan_Aktif: chkAdzan.checked ? 'TRUE' : 'FALSE',
                Kota_Jadwal_Sholat: ctx.el.querySelector('#selKotaSholat').value,
                Durasi_Countdown_Detik: ctx.el.querySelector('#inpCdDetik').value,
                Durasi_Masuk_Waktu_Detik: String(angkaAdzSimpan) + (chkAdzan.checked ? '' : '|MUTE'),
                Koreksi_Menit_Sholat: ctx.el.querySelector('#inpKoreksi').value,
                Tema_Wallpaper_Sholat: temaTerpilih,
                Nama_Instansi: ctx.el.querySelector('#inpNamaInstansi').value.trim(),
                Subjudul_Instansi: ctx.el.querySelector('#inpSubInstansi').value.trim(),
                Label_Display: ctx.el.querySelector('#inpLabelDisp').value.trim(),
                URL_Logo: hapusLogoFlag ? '' : (ctx.el.querySelector('#inpUrlLogoManual').value.trim() || cfg.URL_Logo || ''),
                Interval_Sync_Menit: ctx.el.querySelector('#selIntervalSync').value,
                Zona_Waktu: ctx.el.querySelector('#selZonaWaktu').value,
                Kecepatan_Running_Text: kecepatanVal,
                Tema_Display_TV: temaTvVal,
                Suara_Youtube: suaraYoutubeVal ? 'FULL' : 'MUTE',
                Ukuran_Running_Text: paketUkuranTeksDenganYoutube(ukuranTeksVal, suaraYoutubeVal, temaTvVal)
              }
            };
            if (logoBase64Pending) payload.logoBase64 = logoBase64Pending;
            if (wallBase64Pending) payload.wallpaperBase64 = wallBase64Pending;

            T('pengaturan.save', payload, {
              sesudah: [['pengaturan.get', {}], ['dash.data', {}], ['display.bundle', {}]]
            }).then(function () {
              btn.disabled = false;
              Toast.tampil('Logo & Pengaturan SmartDisplay berhasil disimpan.', 'ok');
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
  function bukaModalKonten(item, hariIni, cfgSaatIni) {
    var tipe = (item && item.Tipe_Media) || 'Gambar';
    var fileBase64 = '';
    var fileName = '';
    var ytSuaraModal = apakahSuaraYoutubeFull(cfgSaatIni || {});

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
            '<input id="mUrlMedia" class="inp" placeholder="' + (tipe === 'Video_YouTube' ? 'https://www.youtube.com/watch?v=…' : 'https://drive.google.com/file/d/…/view') + '" value="' + esc(nilaiLama) + '" required></div>' +
            (tipe === 'Video_YouTube'
              ? '<div class="form-field" style="margin-top:10px">' +
                  '<label>SUARA VIDEO YOUTUBE DI LAYAR TV (SUBTITLE OTOMATIS MATI)</label>' +
                  '<div class="seg-tabs" id="segYtModalAudio">' +
                    '<button type="button" class="seg-tab ' + (!ytSuaraModal ? 'on' : '') + '" data-ytm="MUTE">' + Ikon('volumeOff', 15) + ' Matikan (Bisu)</button>' +
                    '<button type="button" class="seg-tab ' + (ytSuaraModal ? 'on' : '') + '" data-ytm="FULL">' + Ikon('volume', 15) + ' Hidup (Suara Full)</button>' +
                  '</div>' +
                '</div>'
              : '');
          if (tipe === 'Video_YouTube') {
            w.querySelectorAll('#segYtModalAudio .seg-tab').forEach(function (bt) {
              bt.onclick = function () {
                ytSuaraModal = bt.getAttribute('data-ytm') === 'FULL';
                w.querySelectorAll('#segYtModalAudio .seg-tab').forEach(function (x) { x.classList.toggle('on', x === bt); });
              };
            });
          }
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

        var simpanKonten = T('playlist.save', {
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
        });

        var rantaiSimpan = tipe === 'Video_YouTube'
          ? simpanKonten.then(function () {
              return T('pengaturan.save', {
                pengaturan: {
                  Suara_Youtube: ytSuaraModal ? 'FULL' : 'MUTE',
                  Ukuran_Running_Text: paketUkuranTeksDenganYoutube(cfgSaatIni && cfgSaatIni.Ukuran_Running_Text, ytSuaraModal, ambilTemaDisplayTv(cfgSaatIni || {}))
                }
              }, {
                sesudah: [['pengaturan.get', {}], ['display.bundle', {}]]
              });
            })
          : simpanKonten;

        rantaiSimpan.then(function () {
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

  function bukaModalPegawai(item, urutanDefault) {
    var fotoBase64 = '';
    var fotoFileName = '';
    var fotoLama = (item && item.URL_Foto) || '';

    var html =
      '<form id="fPegawai">' +
        '<div style="display:grid;grid-template-columns:1fr 120px;gap:14px;align-items:start;margin-bottom:12px">' +
          '<div>' +
            '<div class="form-field" style="margin-bottom:10px"><label for="pgNama">NAMA LENGKAP &amp; GELAR (TAMPIL DI KIRI)</label><input id="pgNama" class="inp" placeholder="Contoh: H. Ahmad Fauzi, S.Sos, M.AP" value="' + esc((item && item.Nama_Pegawai) || '') + '" required></div>' +
            '<div class="form-field" style="margin-bottom:10px"><label for="pgNip">NIP</label><input id="pgNip" class="inp mono" placeholder="Contoh: 19800412 200501 1 009" value="' + esc((item && item.NIP) || '') + '"></div>' +
            '<div class="form-field"><label for="pgJabatan">JABATAN</label><input id="pgJabatan" class="inp" placeholder="Contoh: Camat Mataraman" value="' + esc((item && item.Jabatan) || '') + '" required></div>' +
          '</div>' +
          '<div class="form-field" style="text-align:center">' +
            '<label>FOTO (KANAN)</label>' +
            '<label style="display:block;width:110px;height:132px;margin:0 auto;border-radius:12px;border:2px dashed var(--adm-border);overflow:hidden;cursor:pointer;background:#0B1528;position:relative" title="Klik untuk memilih foto pegawai">' +
              '<input type="file" id="pgFileFoto" accept="image/*" hidden>' +
              '<img id="pgImgPrev" src="' + esc(fotoLama ? normalisasiUrlGambar(fotoLama) : window.avatarPegawaiSvg((item && item.Nama_Pegawai) || 'P')) + '" alt="Foto Pegawai" style="width:100%;height:100%;object-fit:cover">' +
            '</label>' +
            '<small style="font-size:11px;color:var(--amber);display:block;margin-top:5px">Klik foto untuk unggah</small>' +
          '</div>' +
        '</div>' +
        '<div style="display:grid;grid-template-columns:1.5fr 1fr 90px;gap:10px">' +
          '<div class="form-field"><label for="pgUrlFoto">URL FOTO (OPSIONAL BILA TIDAK UNGGAH)</label><input id="pgUrlFoto" class="inp" placeholder="https://…" value="' + esc(fotoLama.indexOf('data:') === 0 ? '' : fotoLama) + '"></div>' +
          '<div class="form-field"><label for="pgStatus">KEHADIRAN</label>' +
            '<select id="pgStatus" class="sel" style="width:100%">' +
              [['Hadir', 'Hadir'], ['DL', 'Dinas Luar'], ['Izin', 'Izin'], ['Sakit', 'Sakit'], ['TK', 'Tanpa Ket.']].map(function (s) {
                return '<option value="' + s[0] + '" ' + (((item && item.Status_Hadir) || 'Hadir') === s[0] ? 'selected' : '') + '>' + s[1] + '</option>';
              }).join('') +
            '</select>' +
          '</div>' +
          '<div class="form-field"><label for="pgUrut">URUTAN</label><input id="pgUrut" type="number" min="1" class="inp mono" value="' + esc((item && item.Urutan) || urutanDefault || '1') + '"></div>' +
        '</div>' +
        '<div class="modal-foot"><button type="button" class="btn" id="pgBatal">Batal</button><button type="submit" class="btn btn-primary" id="pgSimpan">Simpan Pegawai</button></div>' +
      '</form>';

    Modal.buka(item ? 'Edit Profil Pegawai' : 'Tambah Profil Pegawai', 'users', html, function (box) {
      box.querySelector('#pgBatal').onclick = function () { Modal.tutup(); };
      box.querySelector('#pgFileFoto').onchange = function (e) {
        var f = e.target.files && e.target.files[0];
        if (!f) return;
        kompresGambar(f, 600, 750).then(function (b64) {
          fotoBase64 = b64;
          fotoFileName = f.name;
          box.querySelector('#pgImgPrev').src = b64;
        }).catch(function (er) { Toast.tampil(er.message, 'err'); });
      };
      box.querySelector('#fPegawai').onsubmit = function (e) {
        e.preventDefault();
        var btn = box.querySelector('#pgSimpan');
        btn.disabled = true;
        btn.textContent = 'Menyimpan…';
        T('pegawai.save', {
          ID_Pegawai: item ? item.ID_Pegawai : '',
          Nama_Pegawai: box.querySelector('#pgNama').value.trim(),
          NIP: box.querySelector('#pgNip').value.trim(),
          Jabatan: box.querySelector('#pgJabatan').value.trim(),
          URL_Foto: box.querySelector('#pgUrlFoto').value.trim() || fotoLama,
          fotoBase64: fotoBase64,
          fotoFileName: fotoFileName,
          Status_Hadir: box.querySelector('#pgStatus').value,
          Urutan: box.querySelector('#pgUrut').value,
          Status_Tampil: item ? item.Status_Tampil : 'TRUE'
        }, {
          sesudah: [['pegawai.list', {}], ['display.bundle', {}]]
        }).then(function () {
          Modal.tutup();
          Toast.tampil('Profil pegawai berhasil disimpan.', 'ok');
          AppRouter.muatUlang();
        }).catch(function (er) {
          btn.disabled = false;
          btn.textContent = 'Simpan Pegawai';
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
                  '<a class="adm-nav-link" data-nav="tema" href="#/admin/tema">' + Ikon('palette', 18) + ' Tema Display TV</a>' +
                  '<a class="adm-nav-link" data-nav="playlist" href="#/admin/playlist">' + Ikon('play', 18) + ' Playlist Konten</a>' +
                  '<a class="adm-nav-link" data-nav="jadwal" href="#/admin/jadwal">' + Ikon('calendar', 18) + ' Jadwal Kegiatan</a>' +
                  '<a class="adm-nav-link" data-nav="teks" href="#/admin/teks">' + Ikon('megaphone', 18) + ' Running Text</a>' +
                  '<a class="adm-nav-link" data-nav="pegawai" href="#/admin/pegawai">' + Ikon('users', 18) + ' Pegawai &amp; Layanan</a>' +
                  '<a class="adm-nav-link" data-nav="pengaturan" href="#/admin/pengaturan">' + Ikon('sliders', 18) + ' Upload Logo &amp; Sholat</a>' +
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
              '<a class="adm-bnav-item" data-nav="dashboard" href="#/admin/dashboard">' + Ikon('grid', 18) + '<span>Home</span></a>' +
              '<a class="adm-bnav-item" data-nav="tema" href="#/admin/tema">' + Ikon('palette', 18) + '<span>Tema TV</span></a>' +
              '<a class="adm-bnav-item" data-nav="playlist" href="#/admin/playlist">' + Ikon('play', 18) + '<span>Playlist</span></a>' +
              '<a class="adm-bnav-item" data-nav="jadwal" href="#/admin/jadwal">' + Ikon('calendar', 18) + '<span>Jadwal</span></a>' +
              '<a class="adm-bnav-item" data-nav="teks" href="#/admin/teks">' + Ikon('megaphone', 18) + '<span>Teks</span></a>' +
              '<a class="adm-bnav-item" data-nav="pegawai" href="#/admin/pegawai">' + Ikon('users', 18) + '<span>Pegawai</span></a>' +
              '<a class="adm-bnav-item" data-nav="pengaturan" href="#/admin/pengaturan">' + Ikon('sliders', 18) + '<span>Sholat</span></a>' +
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
          ['dashboard', 'tema', 'playlist', 'jadwal', 'teks', 'pegawai', 'pengaturan'].reduce(function (acc, k) {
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
        if (API.perluUpdateBackend()) {
          var ban = document.createElement('div');
          ban.className = 'backend-update-banner';
          ban.innerHTML =
            '<b>⚠️ Perhatian: Server Google Apps Script Anda masih menjalankan versi lama (v' + esc(API.versiServer) + ').</b><br>' +
            'Agar fitur <b>Simpan Password Mudah Diingat</b> dan <b>Tambah Profil Pegawai</b> tersimpan ke Google Sheets, perbarui berkas <code>.gs</code> di <b>script.google.com</b> (dari panduan instalasi), tekan <b>Ctrl+S</b>, lalu klik <b>Deploy → Kelola deployment → Ikon Pensil (Edit) → Versi: Versi baru → Deploy</b>.';
          wadah.appendChild(ban);
        }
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
      if (AppRouter.adalahTv()) {
        var baru = SD.TVStorage.ambil();
        if (baru) {
          TVView.bundle = baru;
          TVView.gambar(document.getElementById('app'));
        }
        return;
      }
      if (AppRouter.halAktif && HalamanAdmin[AppRouter.halAktif]) {
        AppRouter.tampilkan({ redup: false, jagaScroll: true });
      }
    }, 120)
  };

  window.AppRouter = AppRouter;

  /* Sinkronisasi Lintas-Tab Instan: Saat Admin Menyimpan di Tab 1, Layar TV di Tab 2 Langsung Terupdate */
  window.addEventListener('storage', function (e) {
    if (e && e.key === SD.TVStorage.KEY && AppRouter.adalahTv()) {
      var b = SD.TVStorage.ambil();
      if (b) {
        TVView.bundle = b;
        TVView.gambar(document.getElementById('app'));
      }
    }
  });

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
