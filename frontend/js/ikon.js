/* js/ikon.js — Sprite Ikon SVG Murni & Galeri Wallpaper Vektor Resolusi Tinggi (0 CDN) */
(function () {
  'use strict';

  var PATHS = {
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    play: '<rect x="3" y="4" width="18" height="14" rx="2.5"/><polygon points="10,8 16,11 10,14" fill="currentColor" stroke="none"/><path d="M7 21h10"/>',
    calendar: '<rect x="3" y="4" width="18" height="18" rx="2.5"/><path d="M16 2v4M8 2v4M3 10h18"/><path d="M8 14h3M13 14h3M8 18h3"/>',
    mosque: '<path d="M12 3c-2.5 2.2-4 4.2-4 6.2V11h8V9.2C16 7.2 14.5 5.2 12 3z"/><path d="M4 21V11h16v10"/><path d="M2 21h20"/><path d="M10 21v-5a2 2 0 0 1 4 0v5"/><path d="M5 11V7M19 11V7"/>',
    tv: '<rect x="2" y="4" width="20" height="13" rx="2.5"/><path d="M8 21h8M12 17v4"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
    plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
    search: '<circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/>',
    trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
    printer: '<polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
    refresh: '<polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/>',
    clock: '<circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15.5 14"/>',
    eye: '<path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z"/><circle cx="12" cy="12" r="3"/>',
    eyeOff: '<path d="M17.94 17.94A10.07 10.07 0 0 1 12 19c-7 0-11-7-11-7a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 7 11 7a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/>',
    user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    building: '<path d="M3 21h18"/><path d="M5 21V7l7-4 7 4v14"/><path d="M9 10h1M14 10h1M9 14h1M14 14h1M10 21v-4h4v4"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="2.5"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/>',
    youtube: '<rect x="2" y="5" width="20" height="14" rx="4"/><polygon points="10,9 16,12 10,15" fill="currentColor" stroke="none"/>',
    fileText: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/>',
    megaphone: '<path d="M3 11l18-5v12L3 13v-2z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
    sun: '<circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>',
    moon: '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>',
    check: '<polyline points="20 6 9 17 4 12"/>',
    close: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
    chevLeft: '<polyline points="15 18 9 12 15 6"/>',
    chevRight: '<polyline points="9 18 15 12 9 6"/>',
    maximize: '<path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/>',
    mapPin: '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>',
    sliders: '<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>',
    save: '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/>'
  };

  window.Ikon = function (nama, size, cls) {
    var s = size || 18;
    var isi = PATHS[nama] || PATHS.grid;
    return (
      '<svg class="ic ' + (cls || '') + '" width="' + s + '" height="' + s +
      '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      isi + '</svg>'
    );
  };

  /* 4 Tema Wallpaper Bawaan Resolusi Tinggi (SVG Data URI Bebas CDN & Bekerja 100% Offline) */
  function svgUri(svg) {
    return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
  }

  window.TEMA_WALLPAPER = [
    {
      id: 'masjid_malam',
      nama: 'Masjid Malam Elegan',
      ket: 'Siluet kubah & menara bercahaya emas di langit malam',
      bg: svgUri(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080">' +
        '<defs><linearGradient id="g1" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#050B18"/><stop offset="60%" stop-color="#0E1E38"/><stop offset="100%" stop-color="#1E293B"/></linearGradient>' +
        '<radialGradient id="gl" cx="50%" cy="68%" r="45%"><stop offset="0%" stop-color="#F59E0B" stop-opacity="0.35"/><stop offset="100%" stop-color="#050B18" stop-opacity="0"/></radialGradient></defs>' +
        '<rect width="1920" height="1080" fill="url(#g1)"/><rect width="1920" height="1080" fill="url(#gl)"/>' +
        '<circle cx="1520" cy="210" r="64" fill="#FBBF24" opacity="0.85"/><circle cx="1542" cy="196" r="58" fill="#091326"/>' +
        '<g fill="#FDE68A" opacity="0.55"><circle cx="280" cy="180" r="2.5"/><circle cx="520" cy="120" r="2"/><circle cx="880" cy="160" r="3"/><circle cx="1210" cy="110" r="2"/><circle cx="1690" cy="280" r="2.5"/></g>' +
        '<path d="M0 880h320V520l22-70 22 70v360h120c10-150 110-250 236-295 126 45 226 145 236 295h8c15-195 145-320 316-380 171 60 301 185 316 380h96V470l26-85 26 85v410h176v200H0z" fill="#060D1A"/>' +
        '<path d="M0 915h1920v4H0z" fill="#F59E0B" opacity="0.45"/>' +
        '</svg>'
      )
    },
    {
      id: 'kaligrafi_emas',
      nama: 'Kaligrafi Emas Minimalis',
      ket: 'Bingkai mihrab klasik bernuansa biru gelap & aksen emas',
      bg: svgUri(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080">' +
        '<defs><radialGradient id="g2" cx="50%" cy="45%" r="65%"><stop offset="0%" stop-color="#162642"/><stop offset="100%" stop-color="#070E1C"/></radialGradient></defs>' +
        '<rect width="1920" height="1080" fill="url(#g2)"/>' +
        '<rect x="90" y="70" width="1740" height="940" rx="28" fill="none" stroke="#F59E0B" stroke-opacity="0.28" stroke-width="3"/>' +
        '<rect x="114" y="94" width="1692" height="892" rx="20" fill="none" stroke="#F59E0B" stroke-opacity="0.14" stroke-width="1.5"/>' +
        '<path d="M610 986V470c0-190 160-320 350-380 190 60 350 190 350 380v516" fill="none" stroke="#F59E0B" stroke-opacity="0.25" stroke-width="4"/>' +
        '<circle cx="960" cy="310" r="110" fill="none" stroke="#FBBF24" stroke-opacity="0.22" stroke-width="3"/>' +
        '<circle cx="960" cy="310" r="82" fill="none" stroke="#38BDF8" stroke-opacity="0.18" stroke-width="2"/>' +
        '</svg>'
      )
    },
    {
      id: 'langit_senja',
      nama: 'Langit Senja Tenang',
      ket: 'Gradasi ufuk senja hangat menenangkan dengan pantulan air',
      bg: svgUri(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080">' +
        '<defs><linearGradient id="g3" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#0B1528"/><stop offset="48%" stop-color="#1E3A5F"/><stop offset="76%" stop-color="#9A5B13"/><stop offset="100%" stop-color="#091326"/></linearGradient></defs>' +
        '<rect width="1920" height="1080" fill="url(#g3)"/>' +
        '<circle cx="960" cy="740" r="220" fill="#F59E0B" opacity="0.25"/>' +
        '<path d="M0 780 Q480 730 960 775 T1920 760 L1920 1080 L0 1080 Z" fill="#071020" opacity="0.92"/>' +
        '<path d="M0 830h1920v2H0z" fill="#FBBF24" opacity="0.25"/>' +
        '</svg>'
      )
    },
    {
      id: 'geometri_islami',
      nama: 'Geometri Islami Modern',
      ket: 'Ornamen bintang delapan simetris beraksen emerald & cyan',
      bg: svgUri(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080">' +
        '<defs><radialGradient id="g4" cx="50%" cy="50%" r="70%"><stop offset="0%" stop-color="#10263B"/><stop offset="100%" stop-color="#07101E"/></radialGradient>' +
        '<pattern id="p4" width="160" height="160" patternUnits="userSpaceOnUse">' +
        '<rect x="34" y="34" width="92" height="92" fill="none" stroke="#38BDF8" stroke-opacity="0.11" stroke-width="1.5"/>' +
        '<rect x="34" y="34" width="92" height="92" transform="rotate(45 80 80)" fill="none" stroke="#F59E0B" stroke-opacity="0.13" stroke-width="1.5"/>' +
        '<circle cx="80" cy="80" r="18" fill="none" stroke="#10B981" stroke-opacity="0.12" stroke-width="1.5"/>' +
        '</pattern></defs>' +
        '<rect width="1920" height="1080" fill="url(#g4)"/><rect width="1920" height="1080" fill="url(#p4)"/>' +
        '</svg>'
      )
    }
  ];

  window.ambilWallpaperUrl = function (temaId, urlKustom) {
    if (temaId === 'kustom' && urlKustom) return urlKustom;
    for (var i = 0; i < window.TEMA_WALLPAPER.length; i++) {
      if (window.TEMA_WALLPAPER[i].id === temaId) return window.TEMA_WALLPAPER[i].bg;
    }
    return window.TEMA_WALLPAPER[0].bg;
  };
})();
