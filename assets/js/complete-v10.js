/* رَوْضَةٌ — الإصدار الكامل
 * مفاتيح openSection:
 * quran, kahf, adhkar, morning, evening, sleep, prayer, qibla, duas, hadith,
 * ruqyah, after, istighfar, more, khatma, favorites, offline, tafsir, hifz,
 * hijri, imsakiya, zakat, names, daily, settings, guide, about, extra
 */
(function () {
  "use strict";

  var KAABA = { lat: 21.4225, lng: 39.8262 };
  var OFFLINE_CACHE = "rawda-offline-surah-v1";
  var SECTION = "hub";
  var namesCache = null;
  var qiblaHeading = null;
  var compassBound = false;
  var compassBearing = 0;
  var sleepTimer = null;
  var hifzState = { hide: false };

  var DAILY = [
    { t: "إِنَّ مَعَ الْعُسْرِ يُسْرًا", src: "الشرح: ٦" },
    { t: "وَمَن يَتَّقِ اللَّهَ يَجْعَل لَّهُ مَخْرَجًا", src: "الطلاق: ٢" },
    { t: "أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ", src: "الرعد: ٢٨" },
    { t: "رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ", src: "البقرة: ٢٠١" },
    { t: "حَسْبُنَا اللَّهُ وَنِعْمَ الْوَكِيلُ", src: "آل عمران: ١٧٣" },
    { t: "اللَّهُمَّ إِنِّي أَسْأَلُكَ الْعَفْوَ وَالْعَافِيَةَ فِي الدُّنْيَا وَالْآخِرَةِ", src: "رواه أبو داود وابن ماجه" },
    { t: "يَا مُقَلِّبَ الْقُلُوبِ ثَبِّتْ قَلْبِي عَلَى دِينِكَ", src: "رواه الترمذي" }
  ];

  var EXTRA_ADHKAR = [
    { title: "أذكار دخول المنزل", items: [
      { t: "بِسْمِ اللَّهِ وَلَجْنَا، وَبِسْمِ اللَّهِ خَرَجْنَا، وَعَلَى اللَّهِ رَبِّنَا تَوَكَّلْنَا، ثُمَّ لْيُسَلِّمْ عَلَى أَهْلِهِ.", r: 1 },
      { t: "اللَّهُمَّ إِنِّي أَسْأَلُكَ خَيْرَ الْمَوْلِجِ وَخَيْرَ الْمَخْرَجِ، بِسْمِ اللَّهِ وَلَجْنَا، وَبِسْمِ اللَّهِ خَرَجْنَا، وَعَلَى اللَّهِ رَبِّنَا تَوَكَّلْنَا.", r: 1 }
    ]},
    { title: "أذكار الخروج من المنزل", items: [
      { t: "بِسْمِ اللَّهِ، تَوَكَّلْتُ عَلَى اللَّهِ، وَلَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ.", r: 1 },
      { t: "اللَّهُمَّ إِنِّي أَعُوذُ بِكَ أَنْ أَضِلَّ أَوْ أُضَلَّ، أَوْ أَزِلَّ أَوْ أُزَلَّ، أَوْ أَظْلِمَ أَوْ أُظْلَمَ، أَوْ أَجْهَلَ أَوْ يُجْهَلَ عَلَيَّ.", r: 1 }
    ]}
  ];

  function $(id) { return document.getElementById(id); }
  function arNum(n) { return String(n).replace(/\d/g, function (d) { return "٠١٢٣٤٥٦٧٨٩"[d]; }); }
  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (ch) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch];
    });
  }
  function fmtMoney(n) {
    var x = Number(n);
    if (!isFinite(x)) x = 0;
    return arNum(x.toFixed(2)).replace(".", "٫");
  }
  function svgIcon(paths) {
    return '<svg viewBox="0 0 24 24" aria-hidden="true">' + paths + "</svg>";
  }
  function optIco(paths) {
    return '<span class="opt-ico" aria-hidden="true">' + svgIcon(paths) + "</span>";
  }
  var ICO = {
    grid: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.2"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.2"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.2"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.2"/>',
    qibla: '<circle cx="12" cy="12" r="8"/><path d="M12 5.5v2.2M12 16.3v2.2M5.5 12h2.2M16.3 12h2.2"/><path d="M12 8.2l1.8 5.2L12 12.4 10.2 13.4z"/>',
    khatma: '<path d="M5 6.5h9.5A2.5 2.5 0 0 1 17 9v10.5H7.5A2.5 2.5 0 0 1 5 17V6.5z"/><path d="M17 9h2v10.5H8"/>',
    fav: '<path d="M12 4.8l2.1 4.3 4.7.7-3.4 3.3.8 4.7L12 15.6 7.8 17.8l.8-4.7-3.4-3.3 4.7-.7z"/>',
    offline: '<path d="M12 4v10"/><path d="M8 10l4 4 4-4"/><path d="M5 18h14"/>',
    tafsir: '<path d="M6 5.5h9.5A2.5 2.5 0 0 1 18 8v11H8.5A2.5 2.5 0 0 1 6 16.5V5.5z"/><path d="M9 9h6M9 12.5h6M9 16h4"/>',
    hifz: '<path d="M4.5 12s3-5.5 7.5-5.5S19.5 12 19.5 12s-3 5.5-7.5 5.5S4.5 12 4.5 12z"/><circle cx="12" cy="12" r="2.2"/>',
    hijri: '<rect x="4.5" y="6" width="15" height="13.5" rx="2"/><path d="M8 4.5v3M16 4.5v3M4.5 10h15"/>',
    imsak: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4.2l2.6 1.6"/>',
    zakat: '<circle cx="12" cy="12" r="8"/><path d="M12 7.5v9M9.2 9.4c.6-1 1.6-1.5 2.8-1.5 1.7 0 3 1 3 2.4 0 3.2-6 1.6-6 4.6 0 1.4 1.3 2.4 3 2.4 1.3 0 2.3-.6 2.9-1.6"/>',
    names: '<path d="M12 4.5l1.6 4.2H18l-3.4 2.6 1.3 4.2L12 13.2 8.1 15.5l1.3-4.2L6 8.7h4.4z"/>',
    daily: '<rect x="5" y="5" width="14" height="14" rx="2"/><path d="M8.5 12.2l2.2 2.2 4.8-5"/>',
    extra: '<path d="M12 5v14M5 12h14"/>',
    guide: '<path d="M12 4.8c2.4 2.6 4 4.8 4 7.1A4 4 0 0 1 8 12c0-2.3 1.6-4.5 4-7.2z"/><path d="M8.5 18.5h7"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M12 3.5v2.2M12 18.3v2.2M4.9 7.1l1.6 1.6M17.5 15.3l1.6 1.6M3.5 12h2.2M18.3 12h2.2M4.9 16.9l1.6-1.6M17.5 8.7l1.6-1.6"/>',
    about: '<circle cx="12" cy="12" r="8"/><path d="M12 10.5V17M12 7.6v.2"/>',
    restore: '<path d="M5 12a7 7 0 1 0 2-4.9"/><path d="M5 5.5V9h3.5"/>',
    notify: '<path d="M6.5 16.5h11l-1.2-1.8V11a4.3 4.3 0 0 0-8.6 0v3.7z"/><path d="M10 16.5a2 2 0 0 0 4 0"/>'
  };
  function storeGet(key, fallback) {
    try { var raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; } catch (e) { return fallback; }
  }
  function storeSet(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {} }
  function todayKey() {
    var d = new Date();
    return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate();
  }
  function place() {
    if (typeof loadPrayerPlace === "function") return loadPrayerPlace();
    return window.prayerPlace || { lat: 21.3891, lng: 39.8579, tz: "Asia/Riyadh", name: "مكة المكرمة" };
  }
  function closeDrawer() { if (typeof closeOptDrawer === "function") closeOptDrawer(); }

  function hijriParts(date) {
    try {
      var parts = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn", { day: "numeric", month: "numeric", year: "numeric" }).formatToParts(date);
      var map = {};
      parts.forEach(function (p) { map[p.type] = p.value; });
      return { day: +map.day, month: +map.month, year: +map.year };
    } catch (e) {
      return { day: 1, month: 1, year: 1447 };
    }
  }

  function occasionOf(h) {
    if (h.month === 1 && h.day === 1) return "رأس السنة الهجرية";
    if (h.month === 1 && h.day === 10) return "عاشوراء";
    if (h.month === 9 && h.day === 1) return "بداية رمضان";
    if (h.month === 9) return "رمضان";
    if (h.month === 10 && h.day === 1) return "عيد الفطر";
    if (h.month === 12 && h.day === 9) return "يوم عرفة";
    if (h.month === 12 && h.day === 10) return "عيد الأضحى";
    return "";
  }

  function daysUntilRamadan() {
    var now = new Date();
    var h = hijriParts(now);
    if (h.month === 9) return { ramadan: true, day: h.day };
    for (var i = 1; i <= 400; i++) {
      var next = hijriParts(new Date(now.getTime() + i * 86400000));
      if (next.month === 9 && next.day === 1) return { ramadan: false, days: i };
    }
    return { ramadan: false, days: null };
  }

  function qiblaInfo(lat, lng) {
    var φ1 = lat * Math.PI / 180, φ2 = KAABA.lat * Math.PI / 180;
    var Δλ = (KAABA.lng - lng) * Math.PI / 180;
    var y = Math.sin(Δλ) * Math.cos(φ2);
    var x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);
    var bearing = (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
    var R = 6371;
    var dφ = φ2 - φ1;
    var a = Math.sin(dφ / 2) * Math.sin(dφ / 2) + Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
    var dist = 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return { bearing: bearing, km: dist };
  }

  function hourToEpoch(date, hour, tz) {
    if (hour === null || !isFinite(hour)) return null;
    var ymd = typeof zonedYMD === "function" ? zonedYMD(date, tz) : { y: date.getFullYear(), m: date.getMonth() + 1, d: date.getDate() };
    var dayAdd = Math.floor(hour / 24);
    var h = hour - dayAdd * 24;
    var hr = Math.floor(h), mn = Math.round((h - hr) * 60);
    if (mn === 60) { hr += 1; mn = 0; }
    var guess = Date.UTC(ymd.y, ymd.m - 1, ymd.d + dayAdd, hr, mn, 0);
    var offset = typeof tzOffsetHours === "function" ? tzOffsetHours(new Date(guess), tz) : 3;
    return guess - offset * 3600000;
  }

  function getPrayerSchedule(days) {
    days = Math.max(1, Math.min(60, Number(days) || 1));
    var p = place();
    var out = [];
    var start = new Date();
    for (var i = 0; i < days; i++) {
      var date = new Date(start.getTime() + i * 86400000);
      var times = typeof computePrayerTimes === "function" ? computePrayerTimes(date, p) : {};
      var ymd = typeof zonedYMD === "function" ? zonedYMD(date, p.tz) : null;
      out.push({
        date: ymd ? (ymd.y + "-" + String(ymd.m).padStart(2, "0") + "-" + String(ymd.d).padStart(2, "0")) : date.toISOString().slice(0, 10),
        fajr: hourToEpoch(date, times.fajr, p.tz),
        sunrise: hourToEpoch(date, times.sunrise, p.tz),
        dhuhr: hourToEpoch(date, times.dhuhr, p.tz),
        asr: hourToEpoch(date, times.asr, p.tz),
        maghrib: hourToEpoch(date, times.maghrib, p.tz),
        isha: hourToEpoch(date, times.isha, p.tz)
      });
    }
    return out;
  }

  function ensurePanel() {
    if ($("panel-more")) return;
    var panel = document.createElement("section");
    panel.className = "panel";
    panel.id = "panel-more";
    panel.innerHTML = '<div class="more-stage"><div id="moreBody"></div></div>';
    var walls = $("panel-walls");
    if (walls && walls.parentNode) walls.parentNode.insertBefore(panel, walls);
    else document.querySelector(".wrap").appendChild(panel);
  }

  function scrollMoreTop() {
    window.scrollTo(0, 0);
    var panel = $("panel-more");
    var head = document.querySelector("#moreBody .more-subhead, #moreBody .zikr-title") || panel;
    if (!head) return;
    var rect = head.getBoundingClientRect();
    if (rect.top < 72 || rect.bottom > window.innerHeight - 12) {
      var y = rect.top + window.scrollY - 72;
      window.scrollTo(0, Math.max(0, Math.round(y)));
    }
  }

  function pageHead(title) {
    return '<div class="more-subhead"><button type="button" class="more-back" data-more-back="1">رجوع إلى الأقسام</button><h2 class="zikr-title">' + esc(title) + "</h2></div>";
  }

  function showMore(html) {
    ensurePanel();
    if (SECTION !== "qibla") stopCompass();
    if (typeof setMode === "function") {
      if (typeof mode !== "undefined" && mode === "more") $("panel-more").classList.add("show");
      else setMode("more");
    }
    $("moreBody").innerHTML = html;
    scrollMoreTop();
    setTimeout(scrollMoreTop, 40);
  }

  function hubHtml() {
    var items = [
      ["qibla", "القبلة", ICO.qibla], ["khatma", "الختمة", ICO.khatma], ["favorites", "المفضلة", ICO.fav], ["offline", "تلاوة بدون إنترنت", ICO.offline],
      ["tafsir", "التفسير", ICO.tafsir], ["hifz", "الحفظ", ICO.hifz], ["hijri", "التقويم الهجري", ICO.hijri], ["imsakiya", "إمساكية رمضان", ICO.imsak],
      ["zakat", "حاسبة الزكاة", ICO.zakat], ["names", "أسماء الله الحسنى", ICO.names], ["daily", "يومياتي", ICO.daily], ["extra", "أذكار إضافية", ICO.extra],
      ["guide", "الوضوء والصلاة", ICO.guide], ["settings", "الإعدادات", ICO.settings], ["about", "عن الوقف", ICO.about]
    ];
    return '<h2 class="zikr-title">الأقسام الإضافية</h2><div class="more-grid">' + items.map(function (item) {
      return '<button type="button" data-open="' + item[0] + '"><span class="more-ico">' + svgIcon(item[2]) + "</span><span>" + item[1] + "</span></button>";
    }).join("") + "</div>";
  }

  function renderHub() { SECTION = "hub"; stopCompass(); showMore(hubHtml()); bindMore(); }

  function renderQibla() {
    SECTION = "qibla";
    var p = place();
    var info = qiblaInfo(p.lat, p.lng);
    showMore(pageHead("اتجاه القبلة") + '<div class="rawda-card"><p>من ' + esc(p.name || "موقعك") + '</p><p>الاتجاه: <b id="qiblaDeg">' + arNum(Math.round(info.bearing)) + '°</b> من الشمال</p><p>المسافة إلى الكعبة: ' + arNum(Math.round(info.km)) + ' كم</p><div class="qibla-dial" id="qiblaDial"><div class="qibla-rose" id="qiblaRose"><span class="qibla-mark n">ش</span><span class="qibla-mark e">ق</span><span class="qibla-mark s">ج</span><span class="qibla-mark w">غ</span></div><div class="qibla-needle" id="qiblaNeedle"></div><div class="qibla-hub"></div></div><p id="qiblaHint">إن لم تتوفر البوصلة يظهر الاتجاه بالدرجات فقط، وعلامة الشمال ثابتة أعلى القرص.</p><button type="button" class="rawda-btn" id="qiblaPerm">تفعيل البوصلة</button></div>');
    bindMore();
    var needle = $("qiblaNeedle");
    if (needle) needle.style.transform = "rotate(" + Math.round(info.bearing) + "deg)";
    startCompass(info.bearing);
    var btn = $("qiblaPerm");
    if (btn) btn.addEventListener("click", requestCompass);
  }

  function onCompassOrient(ev) {
    var heading = null;
    if (typeof ev.webkitCompassHeading === "number") heading = ev.webkitCompassHeading;
    else if (typeof ev.alpha === "number") heading = (360 - ev.alpha) % 360;
    if (heading === null || !isFinite(heading)) return;
    qiblaHeading = heading;
    var needle = $("qiblaNeedle");
    if (needle) needle.style.transform = "rotate(" + ((compassBearing - heading + 360) % 360) + "deg)";
    var rose = $("qiblaRose");
    if (rose) rose.style.transform = "rotate(" + ((-heading + 360) % 360) + "deg)";
    var hint = $("qiblaHint");
    if (hint) hint.textContent = "وجّه أعلى الهاتف حتى يشير السهم إلى القبلة. علامة «ش» تدل على الشمال.";
  }

  function startCompass(bearing) {
    compassBearing = bearing;
    if (compassBound) return;
    compassBound = true;
    window.addEventListener("deviceorientationabsolute", onCompassOrient, true);
    window.addEventListener("deviceorientation", onCompassOrient, true);
  }

  function stopCompass() {
    if (!compassBound) return;
    compassBound = false;
    window.removeEventListener("deviceorientationabsolute", onCompassOrient, true);
    window.removeEventListener("deviceorientation", onCompassOrient, true);
  }

  function requestCompass() {
    var hint = $("qiblaHint");
    if (window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission === "function") {
      DeviceOrientationEvent.requestPermission().then(function (state) {
        if (hint) hint.textContent = state === "granted" ? "تم تفعيل البوصلة." : "لم يُسمح باستخدام البوصلة. يظهر الاتجاه بالدرجات.";
        if (state === "granted") startCompass(compassBearing);
      }).catch(function () {
        if (hint) hint.textContent = "تعذّر تفعيل البوصلة. يظهر الاتجاه بالدرجات.";
      });
      return;
    }
    startCompass(compassBearing);
    if (hint) hint.textContent = "إن ظهرت حركة القرص فالبوصلة تعمل. وإلا يظهر الاتجاه بالدرجات فقط.";
  }

  function renderKhatma() {
    SECTION = "khatma";
    var k = storeGet("rawda-khatma", null);
    var last = 1;
    try { last = parseInt(localStorage.getItem("mishkah-mushaf-page") || "1", 10) || 1; } catch (e) {}
    var html = pageHead("متابعة الختمة") + '<div class="rawda-card">';
    if (!k) {
      html += '<div class="rawda-form"><label>عدد الأيام<input id="khatmaDays" type="number" min="1" max="604" value="30"></label><label>أو صفحات يوميًا<input id="khatmaPages" type="number" min="1" max="604" placeholder="اختياري"></label><button type="button" class="rawda-btn" id="khatmaStart">ابدأ الختمة</button></div>';
    } else {
      var page = Math.max(k.page || 1, last);
      var pct = Math.min(100, Math.round((page - 1) / 604 * 100));
      var daily = k.daily;
      var startPage = Math.min(604, (k.page || 1));
      var endPage = Math.min(604, startPage + daily - 1);
      html += '<p>التقدم: ' + arNum(pct) + '٪</p><div class="rawda-progress"><i style="width:' + pct + '%"></i></div>';
      html += '<p>ورد اليوم: من الصفحة ' + arNum(startPage) + ' إلى الصفحة ' + arNum(endPage) + '</p>';
      html += '<p>آخر صفحة: ' + arNum(page) + '</p>';
      html += '<button type="button" class="rawda-btn" id="khatmaResume">متابعة القراءة</button> <button type="button" class="rawda-btn" id="khatmaReset">ختمة جديدة</button>';
    }
    html += "</div>";
    showMore(html);
    bindMore();
    if ($("khatmaStart")) $("khatmaStart").addEventListener("click", function () {
      var days = Math.max(1, parseInt($("khatmaDays").value, 10) || 30);
      var pages = parseInt($("khatmaPages").value, 10);
      var daily = pages > 0 ? pages : Math.ceil(604 / days);
      storeSet("rawda-khatma", { daily: daily, page: 1, started: todayKey() });
      renderKhatma();
    });
    if ($("khatmaResume")) $("khatmaResume").addEventListener("click", function () {
      var page = 1;
      try { page = parseInt(localStorage.getItem("mishkah-mushaf-page") || "1", 10) || 1; } catch (e) {}
      openSection("quran");
      if (typeof goMushafPage === "function") goMushafPage(page);
    });
    if ($("khatmaReset")) $("khatmaReset").addEventListener("click", function () {
      storeSet("rawda-khatma", null);
      try { localStorage.removeItem("rawda-khatma"); } catch (e) {}
      renderKhatma();
    });
  }

  function favs() { return storeGet("rawda-favs", []); }
  function toggleFav(item) {
    var list = favs();
    var i = list.findIndex(function (x) { return x.id === item.id; });
    if (i >= 0) list.splice(i, 1); else list.unshift(item);
    storeSet("rawda-favs", list.slice(0, 200));
  }
  function renderFavorites() {
    SECTION = "favorites";
    var list = favs();
    var html = pageHead("المفضلة") + '<div class="rawda-card">';
    if (!list.length) html += "<p>لا توجد عناصر محفوظة بعد. أضف آية أو دعاءً أو حديثًا من أزرار المفضلة.</p>";
    list.forEach(function (item) {
      html += '<article class="rawda-card"><p class="fav-ayah">' + esc(item.text) + "</p><small>" + esc(item.src || "") + '</small><div class="ayah-tools"><button type="button" class="rawda-btn" data-unfav="' + esc(item.id) + '">إزالة</button></div></article>';
    });
    html += "</div>";
    showMore(html);
    bindMore();
    document.querySelectorAll("[data-unfav]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        storeSet("rawda-favs", favs().filter(function (x) { return x.id !== btn.getAttribute("data-unfav"); }));
        renderFavorites();
      });
    });
  }

  function ayahText(s, a) {
    if (!window.SURAHS || !SURAHS[s - 1]) return "";
    return SURAHS[s - 1].ayat[a - 1] || "";
  }

  function whenSurahs(cb) {
    if (window.SURAHS && SURAHS.length) return cb();
    var tries = 0;
    var timer = setInterval(function () {
      tries++;
      if (window.SURAHS && SURAHS.length) {
        clearInterval(timer);
        cb();
      } else if (tries > 60) {
        clearInterval(timer);
        cb();
      }
    }, 80);
  }

  function renderTafsir() {
    SECTION = "tafsir";
    showMore(pageHead("تفسير آية") + '<div class="rawda-card"><div class="rawda-form"><label>رقم السورة<input id="tafsirSurah" type="number" min="1" max="114" value="1"></label><label>رقم الآية<input id="tafsirAyah" type="number" min="1" value="1"></label><button type="button" class="rawda-btn" id="tafsirGo">عرض التفسير</button></div><div id="tafsirOut"><p>التفسير من التفسير الميسّر.</p></div></div>');
    bindMore();
    $("tafsirGo").addEventListener("click", loadTafsir);
    whenSurahs(function () {});
  }

  function loadTafsir() {
    var s = Math.max(1, Math.min(114, parseInt($("tafsirSurah").value, 10) || 1));
    var surah = window.SURAHS && SURAHS[s - 1];
    var maxA = surah && surah.ayat ? surah.ayat.length : 1;
    var a = Math.max(1, Math.min(maxA, parseInt($("tafsirAyah").value, 10) || 1));
    if ($("tafsirSurah")) $("tafsirSurah").value = s;
    if ($("tafsirAyah")) $("tafsirAyah").value = a;
    var out = $("tafsirOut");
    out.innerHTML = "<p>جارٍ جلب التفسير…</p>";
    var text = ayahText(s, a);
    if (!text) {
      out.innerHTML = "<p>تعذّر العثور على هذه الآية. تحقق من رقم السورة ورقم الآية.</p>";
      return;
    }
    fetch("https://api.alquran.cloud/v1/ayah/" + s + ":" + a + "/ar.muyassar")
      .then(function (res) { if (!res.ok) throw new Error("tafsir"); return res.json(); })
      .then(function (data) {
        var tafsir = data && data.data && data.data.text ? data.data.text : "";
        out.innerHTML = '<p class="quran-ayah">' + esc(text) + "</p><p>" + esc(tafsir) + "</p><small>المصدر: التفسير الميسّر، مجمع الملك فهد</small>";
      })
      .catch(function () { out.innerHTML = '<p class="quran-ayah">' + esc(text) + "</p><p>تعذّر جلب التفسير الآن.</p>"; });
  }

  function renderHifz() {
    SECTION = "hifz";
    showMore(pageHead("وضع الحفظ") + '<div class="rawda-card"><div class="rawda-form"><label>رقم السورة<input id="hifzSurah" type="number" min="1" max="114" value="112"></label><label>من آية<input id="hifzFrom" type="number" min="1" value="1"></label><label>إلى آية<input id="hifzTo" type="number" min="1" value="4"></label><label>عدد التكرار<input id="hifzRepeat" type="number" min="1" max="20" value="3"></label><button type="button" class="rawda-btn" id="hifzShow">عرض الآيات</button><button type="button" class="rawda-btn" id="hifzToggle">إخفاء الكلمات</button><button type="button" class="rawda-btn" id="hifzPlay">تكرار التلاوة</button></div><div id="hifzOut"></div></div>');
    bindMore();
    $("hifzShow").addEventListener("click", paintHifz);
    $("hifzToggle").addEventListener("click", function () { hifzState.hide = !hifzState.hide; paintHifz(); });
    $("hifzPlay").addEventListener("click", playHifz);
    whenSurahs(paintHifz);
  }

  function hifzRange() {
    var s = Math.max(1, Math.min(114, parseInt(($("hifzSurah") || {}).value, 10) || 1));
    var surah = window.SURAHS && SURAHS[s - 1];
    var max = surah ? surah.ayat.length : 1;
    var from = Math.max(1, Math.min(max, parseInt(($("hifzFrom") || {}).value, 10) || 1));
    var to = Math.max(from, Math.min(max, parseInt(($("hifzTo") || {}).value, 10) || from));
    var repeat = Math.max(1, Math.min(20, parseInt(($("hifzRepeat") || {}).value, 10) || 1));
    return { s: s, from: from, to: to, repeat: repeat, surah: surah };
  }

  function paintHifz() {
    var r = hifzRange();
    var box = $("hifzOut");
    if (!box) return;
    if (!r.surah) {
      box.innerHTML = "<p>جارٍ تحميل الآيات…</p>";
      return;
    }
    var html = "";
    for (var a = r.from; a <= r.to; a++) {
      var words = String(r.surah.ayat[a - 1] || "").split(/\s+/).map(function (w) {
        return hifzState.hide ? '<span class="hifz-hide">' + esc(w) + "</span>" : esc(w);
      }).join(" ");
      html += "<p>" + words + " <small>" + arNum(a) + "</small></p>";
    }
    box.innerHTML = html;
  }

  function playHifz() {
    var r = hifzRange();
    if (!r.surah || typeof qStart !== "function" || typeof ayahItem !== "function") return;
    openSection("quran");
    if (typeof selectMushafSurah === "function") selectMushafSurah(r.s);
    setTimeout(function () {
      var items = [];
      for (var n = 0; n < r.repeat; n++) {
        for (var a = r.from; a <= r.to; a++) items.push(ayahItem(a - 1));
      }
      qStart(items, "ayah", items);
    }, 400);
  }

  function renderHijri() {
    SECTION = "hijri";
    var now = new Date();
    var h = hijriParts(now);
    var months = ["محرم", "صفر", "ربيع الأول", "ربيع الآخر", "جمادى الأولى", "جمادى الآخرة", "رجب", "شعبان", "رمضان", "شوال", "ذو القعدة", "ذو الحجة"];
    var html = pageHead("التقويم الهجري") + '<div class="rawda-card"><h2>' + months[h.month - 1] + " " + arNum(h.year) + '</h2><div class="hijri-grid">';
    ["أحد", "إثن", "ثلا", "أرب", "خمي", "جمع", "سبت"].forEach(function (d) { html += "<b>" + d + "</b>"; });
    var first = null;
    for (var i = 0; i < 40; i++) {
      var probe = new Date(now.getTime() - i * 86400000);
      var ph = hijriParts(probe);
      if (ph.month === h.month && ph.day === 1) { first = probe; break; }
    }
    if (first) {
      var startWeek = first.getDay();
      for (var e = 0; e < startWeek; e++) html += "<span></span>";
      for (var day = 1; day <= 30; day++) {
        var dt = new Date(first.getTime() + (day - 1) * 86400000);
        var cur = hijriParts(dt);
        if (cur.month !== h.month) break;
        var occ = occasionOf(cur);
        html += '<span class="' + (occ ? "occ" : "") + '" title="' + occ + '">' + arNum(day) + "</span>";
      }
    }
    html += '</div><p>المناسبات المظللة: رمضان، وعيد الفطر، ويوم عرفة، وعيد الأضحى، ورأس السنة الهجرية، وعاشوراء.</p></div>';
    showMore(html);
    bindMore();
  }

  function renderImsakiya() {
    SECTION = "imsakiya";
    var p = place();
    var html = pageHead("إمساكية رمضان") + '<div class="rawda-card"><p>' + esc(p.name || "") + '</p><p>جدول رمضان الحالي أو القادم حسب موقعك المحفوظ.</p><div class="imsak-wrap"><table class="imsak-table"><thead><tr><th>اليوم</th><th>الإمساك والفجر</th><th>الإفطار والمغرب</th></tr></thead><tbody>';
    var now = new Date();
    var rows = 0;
    for (var i = 0; i < 400 && rows < 30; i++) {
      var date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
      var h = hijriParts(date);
      if (h.month !== 9) {
        if (rows) break;
        continue;
      }
      var times = typeof computePrayerTimes === "function" ? computePrayerTimes(date, p) : {};
      var fajr = typeof formatPrayerHour === "function" ? formatPrayerHour(times.fajr) : "—";
      var maghrib = typeof formatPrayerHour === "function" ? formatPrayerHour(times.maghrib) : "—";
      html += "<tr><td>" + arNum(h.day) + "</td><td>" + fajr + "</td><td>" + maghrib + "</td></tr>";
      rows++;
    }
    if (!rows) html += '<tr><td colspan="3">تعذّر إعداد جدول رمضان القادم الآن. يمكنك مراجعة مواقيت اليوم من قسم الصلاة.</td></tr>';
    html += "</tbody></table></div></div>";
    showMore(html);
    bindMore();
  }

  function renderZakat() {
    SECTION = "zakat";
    showMore(pageHead("حاسبة الزكاة") + '<div class="rawda-card"><div class="rawda-form"><label>سعر جرام الذهب<input id="zakatGold" type="number" min="0" step="0.01" inputmode="decimal"></label><label>المال النقدي<input id="zakatCash" type="number" min="0" step="0.01" value="0" inputmode="decimal"></label><label>جرامات الذهب<input id="zakatGrams" type="number" min="0" step="0.01" value="0" inputmode="decimal"></label><button type="button" class="rawda-btn" id="zakatGo">احسب الزكاة</button></div><p id="zakatOut">النصاب هنا محسوب على قيمة ٨٥ جرامًا من الذهب، والزكاة ٢٫٥٪ إذا بلغ المال النصاب وحال عليه الحول.</p></div>');
    bindMore();
    $("zakatGo").addEventListener("click", function () {
      var price = parseFloat($("zakatGold").value);
      var cash = parseFloat($("zakatCash").value) || 0;
      var grams = parseFloat($("zakatGrams").value) || 0;
      if (!(price > 0)) { $("zakatOut").textContent = "أدخل سعر جرام الذهب."; return; }
      var nisab = 85 * price;
      var wealth = cash + grams * price;
      var due = wealth >= nisab ? wealth * 0.025 : 0;
      $("zakatOut").textContent = "النصاب: " + fmtMoney(nisab) + " — المال الزكوي: " + fmtMoney(wealth) + " — الزكاة: " + fmtMoney(due);
    });
  }

  function renderNames() {
    SECTION = "names";
    showMore(pageHead("أسماء الله الحسنى") + '<div class="rawda-card"><div class="names-grid" id="namesGrid"><p>جارٍ التحميل…</p></div></div>');
    bindMore();
    var fill = function (rows) {
      if (!$("namesGrid")) return;
      $("namesGrid").innerHTML = rows.map(function (row) {
        return '<article class="name-card"><b>' + arNum(row.n) + " · " + esc(row.name) + "</b><span>" + esc(row.meaning) + "</span></article>";
      }).join("");
    };
    if (namesCache) fill(namesCache);
    else fetch("assets/data/names.json").then(function (r) { if (!r.ok) throw new Error("names"); return r.json(); }).then(function (rows) { namesCache = rows; fill(rows); }).catch(function () {
      if ($("namesGrid")) $("namesGrid").innerHTML = "<p>تعذّر تحميل الأسماء الآن.</p>";
    });
  }

  function dailyState() {
    var st = storeGet("rawda-daily-log", { date: "", items: {}, streak: 0, lastDone: "" });
    if (st.date !== todayKey()) {
      var yesterday = new Date(Date.now() - 86400000);
      var yk = yesterday.getFullYear() + "-" + (yesterday.getMonth() + 1) + "-" + yesterday.getDate();
      if (st.lastDone !== yk && st.lastDone !== todayKey()) st.streak = st.lastDone ? 0 : st.streak;
      st.date = todayKey();
      st.items = {};
      storeSet("rawda-daily-log", st);
    }
    return st;
  }

  function renderDaily() {
    SECTION = "daily";
    var st = dailyState();
    var keys = [["fajr", "الفجر"], ["dhuhr", "الظهر"], ["asr", "العصر"], ["maghrib", "المغرب"], ["isha", "العشاء"], ["morning", "أذكار الصباح"], ["evening", "أذكار المساء"]];
    var html = pageHead("يومياتي") + '<div class="rawda-card"><p>سلسلة الأيام المتتابعة: ' + arNum(st.streak || 0) + "</p>";
    keys.forEach(function (item) {
      html += '<label class="daily-check"><input type="checkbox" data-daily="' + item[0] + '"' + (st.items[item[0]] ? " checked" : "") + "> " + item[1] + "</label>";
    });
    html += "</div>";
    showMore(html);
    bindMore();
    document.querySelectorAll("[data-daily]").forEach(function (box) {
      box.addEventListener("change", function () {
        var cur = dailyState();
        cur.items[box.getAttribute("data-daily")] = box.checked;
        var done = ["fajr", "dhuhr", "asr", "maghrib", "isha", "morning", "evening"].every(function (k) { return cur.items[k]; });
        if (done && cur.lastDone !== todayKey()) {
          cur.streak = (cur.streak || 0) + 1;
          cur.lastDone = todayKey();
        }
        storeSet("rawda-daily-log", cur);
      });
    });
  }

  function renderOffline() {
    SECTION = "offline";
    if (!(window.SURAHS && SURAHS.length) && !renderOffline.waiting) {
      renderOffline.waiting = true;
      showMore(pageHead("تلاوة بدون إنترنت") + '<div class="rawda-card"><p>جارٍ تحميل قائمة السور…</p></div>');
      bindMore();
      whenSurahs(function () {
        renderOffline.waiting = false;
        if (SECTION === "offline") renderOffline();
      });
      return;
    }
    var surahs = window.SURAHS || [];
    var opts = surahs.map(function (s) { return '<option value="' + s.n + '">' + esc(s.name) + "</option>"; }).join("");
    var saved = storeGet("rawda-offline-surahs", []);
    var savedText = saved.length ? ("السور المحفوظة: " + saved.map(function (n) { return surahs[n - 1] ? surahs[n - 1].name : n; }).join("، ")) : "لا توجد سور محفوظة بعد.";
    showMore(pageHead("تلاوة بدون إنترنت") + '<div class="rawda-card"><div class="rawda-form"><label>اختر السورة<select id="offlineSurah">' + (opts || '<option value="">لا توجد سور متاحة الآن</option>') + '</select></label><button type="button" class="rawda-btn" id="offlineGo">تنزيل السورة</button><button type="button" class="rawda-btn" id="offlineDel">حذف التنزيل</button></div><p id="offlineStatus">تُحفظ التلاوة في الجهاز للاستماع بدون إنترنت.</p><p id="offlineSaved">' + esc(savedText) + "</p></div>");
    bindMore();
    if ($("offlineGo")) $("offlineGo").addEventListener("click", downloadSurah);
    if ($("offlineDel")) $("offlineDel").addEventListener("click", deleteSurah);
  }

  function surahUrls(n) {
    var surah = SURAHS[n - 1];
    var urls = [];
    for (var a = 1; a <= surah.ayat.length; a++) urls.push(ayahAudio(n, a));
    return urls;
  }

  function downloadSurah() {
    var n = parseInt(($("offlineSurah") || {}).value, 10);
    var status = $("offlineStatus");
    if (!n || !window.SURAHS || !SURAHS[n - 1]) {
      if (status) status.textContent = "اختر سورة أولًا.";
      return;
    }
    var urls = surahUrls(n);
    if (window.RawdaNative && typeof RawdaNative.downloadAudio === "function") {
      RawdaNative.downloadAudio(JSON.stringify({ surah: n, urls: urls }));
      status.textContent = "طُلب التنزيل من تطبيق أندرويد.";
      return;
    }
    status.textContent = "جارٍ التنزيل…";
    caches.open(OFFLINE_CACHE).then(function (cache) {
      var i = 0;
      function next() {
        if (i >= urls.length) {
          var saved = storeGet("rawda-offline-surahs", []);
          if (saved.indexOf(n) < 0) saved.push(n);
          storeSet("rawda-offline-surahs", saved);
          status.textContent = "اكتمل تنزيل سورة " + SURAHS[n - 1].name;
          if ($("offlineSaved")) $("offlineSaved").textContent = "السور المحفوظة: " + storeGet("rawda-offline-surahs", []).map(function (id) { return SURAHS[id - 1] ? SURAHS[id - 1].name : id; }).join("، ");
          return;
        }
        var url = urls[i++];
        fetch(url).then(function (res) {
          if (!res.ok) throw new Error("audio");
          return cache.put(url, res);
        }).then(next).catch(function () {
          status.textContent = "تعذّر تنزيل بعض الملفات. تحقق من الاتصال ثم أعد المحاولة.";
        });
      }
      next();
    });
  }

  function deleteSurah() {
    var n = parseInt(($("offlineSurah") || {}).value, 10);
    if (!n || !window.SURAHS || !SURAHS[n - 1]) {
      if ($("offlineStatus")) $("offlineStatus").textContent = "اختر سورة أولًا.";
      return;
    }
    var urls = surahUrls(n);
    caches.open(OFFLINE_CACHE).then(function (cache) {
      return Promise.all(urls.map(function (url) { return cache.delete(url); }));
    }).then(function () {
      storeSet("rawda-offline-surahs", storeGet("rawda-offline-surahs", []).filter(function (x) { return x !== n; }));
      $("offlineStatus").textContent = "حُذف تنزيل السورة.";
      var left = storeGet("rawda-offline-surahs", []);
      if ($("offlineSaved")) $("offlineSaved").textContent = left.length ? ("السور المحفوظة: " + left.map(function (id) { return SURAHS[id - 1] ? SURAHS[id - 1].name : id; }).join("، ")) : "لا توجد سور محفوظة بعد.";
    });
  }

  function renderGuide() {
    SECTION = "guide";
    showMore(pageHead("الوضوء والصلاة") + '<div class="rawda-card"><h2>صفة الوضوء</h2><ol><li>النية ومحلها القلب.</li><li>التسمية.</li><li>غسل الكفين ثلاثًا.</li><li>المضمضة والاستنشاق ثم الاستنثار.</li><li>غسل الوجه ثلاثًا.</li><li>غسل اليدين إلى المرفقين ثلاثًا.</li><li>مسح الرأس مع الأذنين.</li><li>غسل الرجلين إلى الكعبين ثلاثًا.</li></ol><p>الأصل في أعضاء الوضوء قول الله تعالى:</p><p class="guide-ayah">﴿يَا أَيُّهَا الَّذِينَ آمَنُوا إِذَا قُمْتُمْ إِلَى الصَّلَاةِ فَاغْسِلُوا وُجُوهَكُمْ وَأَيْدِيَكُمْ إِلَى الْمَرَافِقِ وَامْسَحُوا بِرُءُوسِكُمْ وَأَرْجُلَكُمْ إِلَى الْكَعْبَيْنِ﴾</p><h3>صفة الصلاة باختصار</h3><ol><li>استقبال القبلة والنية وتكبيرة الإحرام.</li><li>قراءة الفاتحة وما تيسّر من القرآن.</li><li>الركوع ثم الرفع منه.</li><li>السجود مرتين وبينهما جلسة.</li><li>التشهد ثم التسليم.</li></ol><p>هذا دليل موجز للصفة المشهورة، وتفصيل بعض الهيئات يختلف باختلاف المذاهب المعتبرة.</p></div>');
    bindMore();
  }

  function renderSettings() {
    SECTION = "settings";
    var method = "auto";
    try { method = localStorage.getItem("rawda-prayer-method") || "auto"; } catch (e) {}
    var reciter = storeGet("rawda-reciter", 0);
    var delay = storeGet("rawda-ayah-delay", 0);
    var scale = storeGet("rawda-font-scale", 1);
    var methods = [["auto", "حسب الدولة"], ["umm", "أم القرى"], ["egypt", "المصرية"], ["mwl", "رابطة العالم الإسلامي"], ["isna", "أمريكا الشمالية"], ["uae", "الإمارات"], ["qatar", "قطر"], ["kuwait", "الكويت"]];
    var reciters = (window.RECITERS || []).map(function (r, i) { return '<option value="' + i + '"' + (i === reciter ? " selected" : "") + ">" + r.name + "</option>"; }).join("");
    showMore(pageHead("الإعدادات") + '<div class="rawda-card">' +
      '<div class="rawda-form"><button type="button" class="rawda-btn" id="restoreHomeCards">إظهار بطاقات الرئيسية</button></div>' +
      '<div class="rawda-form"><span id="fontLabel">حجم الخط ' + arNum(Math.round(scale * 100)) + '٪</span><button type="button" class="rawda-btn" id="fontDown">تصغير الخط</button><button type="button" class="rawda-btn" id="fontUp">تكبير الخط</button></div>' +
      '<div class="rawda-form"><button type="button" class="rawda-btn" id="nightToggle">الوضع الليلي</button><button type="button" class="rawda-btn" id="openMushafSettings">إعدادات المصحف</button></div>' +
      '<div class="rawda-form"><label>طريقة المواقيت<select id="methodSelect">' + methods.map(function (m) { return '<option value="' + m[0] + '"' + (m[0] === method ? " selected" : "") + ">" + m[1] + "</option>"; }).join("") + "</select></label></div>" +
      '<div class="rawda-form"><label>القارئ الافتراضي<select id="reciterDefault">' + reciters + "</select></label></div>" +
      '<div class="rawda-form"><label>الفاصل بين الآيات بالثواني<input id="ayahDelay" type="number" min="0" max="15" value="' + delay + '"></label></div>' +
      '<div class="rawda-form"><label>مؤقت النوم بالدقائق<input id="sleepMins" type="number" min="1" max="180" value="30"></label><button type="button" class="rawda-btn" id="sleepStart">تشغيل المؤقت</button><button type="button" class="rawda-btn" id="sleepStop">إلغاء المؤقت</button></div>' +
      '<p id="settingsNote"></p></div>');
    bindMore();
    $("restoreHomeCards").addEventListener("click", function () {
      restoreHomeCards();
      if ($("settingsNote")) $("settingsNote").textContent = "أُعيد إظهار بطاقات الرئيسية.";
    });
    $("fontDown").addEventListener("click", function () { setFont(-0.08); });
    $("fontUp").addEventListener("click", function () { setFont(0.08); });
    $("nightToggle").addEventListener("click", function () {
      var cur = document.documentElement.getAttribute("data-theme");
      if (typeof applyAppTheme === "function") applyAppTheme(cur === "night" ? (storeGet("rawda-prev-theme", "gold")) : "night");
      if (cur !== "night") storeSet("rawda-prev-theme", cur || "gold");
    });
    $("openMushafSettings").addEventListener("click", function () {
      if (typeof openMushafSettingsFromDrawer === "function") openMushafSettingsFromDrawer();
    });
    $("methodSelect").addEventListener("change", function () {
      try { localStorage.setItem("rawda-prayer-method", this.value); } catch (e) {}
      window.prayerTimesCache = { key: "", times: null, tomorrowFajr: null };
      if (typeof renderPrayer === "function") renderPrayer();
    });
    $("reciterDefault").addEventListener("change", function () {
      storeSet("rawda-reciter", parseInt(this.value, 10) || 0);
      applyReciter();
    });
    $("ayahDelay").addEventListener("change", function () {
      storeSet("rawda-ayah-delay", Math.max(0, Math.min(15, parseInt(this.value, 10) || 0)));
    });
    $("sleepStart").addEventListener("click", function () { startSleep(parseInt($("sleepMins").value, 10) || 30); });
    $("sleepStop").addEventListener("click", stopSleep);
  }

  function setFont(delta) {
    var scale = Math.min(1.4, Math.max(0.85, +(storeGet("rawda-font-scale", 1) + delta).toFixed(2)));
    storeSet("rawda-font-scale", scale);
    document.documentElement.style.fontSize = (scale * 100) + "%";
    if ($("fontLabel")) $("fontLabel").textContent = "حجم الخط " + arNum(Math.round(scale * 100)) + "٪";
  }

  function applyReciter() {
    var i = storeGet("rawda-reciter", 0);
    if (window.RECITERS && RECITERS[i]) {
      window.currentReciter = i;
      if (typeof syncReciterPicker === "function") syncReciterPicker();
    }
  }

  function startSleep(mins) {
    stopSleep();
    if (window.RawdaNative && typeof RawdaNative.setSleepTimer === "function") {
      RawdaNative.setSleepTimer(mins);
    }
    sleepTimer = setTimeout(function () {
      ["voiceAudio", "radioAudio", "longAudio"].forEach(function (id) {
        var el = $(id); if (el) el.pause();
      });
      if (typeof qHalt === "function") qHalt();
      if (typeof stopRadio === "function") stopRadio();
      sleepTimer = null;
    }, mins * 60000);
    if ($("settingsNote")) $("settingsNote").textContent = "سيتوقف الصوت بعد " + arNum(mins) + " دقيقة.";
  }
  function stopSleep() {
    if (sleepTimer) clearTimeout(sleepTimer);
    sleepTimer = null;
    if (window.RawdaNative && typeof RawdaNative.setSleepTimer === "function") RawdaNative.setSleepTimer(0);
  }

  function renderAbout() {
    SECTION = "about";
    showMore(pageHead("عن الوقف") + '<div class="rawda-card"><p>رَوْضَةٌ وقف لحسن بن علي السعدي رحمه الله. اللهم اغفر له وارحمه واجعلها صدقة جارية له.</p><h3>الخصوصية</h3><p>الموقع المحفوظ والتفضيلات والمفضلة والختمة ويوميات العبادة تُحفظ على جهازك.</p><p>عند طلب اسم المكان أو البحث عن مدينة يُرسل الموقع أو نص البحث إلى خدمة جغرافية خارجية لإظهار اسم المدينة. عدّاد الزوار يعدّ الزيارات فقط ولا يعرض هوية الزائر.</p></div>');
    bindMore();
  }

  function renderExtra() {
    SECTION = "extra";
    var html = pageHead("أذكار إضافية") + '<div class="rawda-card"><p>اختر مجموعة الأذكار ثم افتحها في قسم الأذكار.</p><div class="extra-adhkar">';
    EXTRA_ADHKAR.forEach(function (cat, idx) {
      html += '<button type="button" class="rawda-btn" data-extra="' + idx + '">' + esc(cat.title) + "</button>";
    });
    html += "</div></div>";
    showMore(html);
    bindMore();
    document.querySelectorAll("[data-extra]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var cat = EXTRA_ADHKAR[parseInt(btn.getAttribute("data-extra"), 10)];
        if (cat) openAdhkarTitle(cat.title.replace("أذكار ", ""));
      });
    });
  }

  function bindMore() {
    document.querySelectorAll("#moreBody [data-open]").forEach(function (btn) {
      btn.addEventListener("click", function () { openSection(btn.getAttribute("data-open")); });
    });
    document.querySelectorAll("#moreBody [data-more-back]").forEach(function (btn) {
      btn.addEventListener("click", function () { renderHub(); });
    });
  }

  function openAdhkarTitle(part) {
    openSection("adhkar");
    var tries = 0;
    var timer = setInterval(function () {
      tries++;
      if (!window.ADHKAR) { if (tries > 40) clearInterval(timer); return; }
      var idx = ADHKAR.findIndex(function (cat) { return cat.title.indexOf(part) >= 0; });
      if (idx >= 0 && typeof selectZikrCat === "function") {
        clearInterval(timer);
        selectZikrCat("adhkar", idx);
      } else if (tries > 40) clearInterval(timer);
    }, 80);
  }

  function openSection(key) {
    closeDrawer();
    key = String(key || "");
    if (key === "quran") return setMode("quran");
    if (key === "kahf") {
      setMode("quran");
      setTimeout(function () { if (typeof selectMushafSurah === "function") selectMushafSurah(18); }, 200);
      return;
    }
    if (key === "adhkar") return setMode("adhkar");
    if (key === "morning") return openAdhkarTitle("الصباح");
    if (key === "evening") return openAdhkarTitle("المساء");
    if (key === "sleep") return openAdhkarTitle("النوم");
    if (key === "prayer") return setMode("prayer");
    if (key === "duas") return setMode("duas");
    if (key === "hadith") return setMode("hadith");
    if (key === "ruqyah") return setMode("ruqyah");
    if (key === "after") return setMode("after");
    if (key === "istighfar") {
      if (typeof showHome === "function") showHome();
      var bar = $("istighfarBar");
      if (bar) bar.scrollIntoView({ block: "center" });
      return;
    }
    if (key === "more") return renderHub();
    if (key === "qibla") return renderQibla();
    if (key === "khatma") return renderKhatma();
    if (key === "favorites") return renderFavorites();
    if (key === "offline") return renderOffline();
    if (key === "tafsir") return renderTafsir();
    if (key === "hifz") return renderHifz();
    if (key === "hijri") return renderHijri();
    if (key === "imsakiya") return renderImsakiya();
    if (key === "zakat") return renderZakat();
    if (key === "names") return renderNames();
    if (key === "daily") return renderDaily();
    if (key === "settings") return renderSettings();
    if (key === "guide") return renderGuide();
    if (key === "about") return renderAbout();
    if (key === "extra") return renderExtra();
  }

  function dayStamp() {
    var d = new Date();
    return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate();
  }
  function cardDismissed(kind) {
    try { return localStorage.getItem("rawda-hide-" + kind) === dayStamp(); } catch (e) { return false; }
  }
  function dismissCard(kind) {
    try { localStorage.setItem("rawda-hide-" + kind, dayStamp()); } catch (e) {}
    var el = $(kind === "ramadan" ? "ramadanChip" : "dailyCard");
    if (el) el.hidden = true;
  }
  function restoreHomeCards() {
    try {
      localStorage.removeItem("rawda-hide-ramadan");
      localStorage.removeItem("rawda-hide-daily");
    } catch (e) {}
    if ($("ramadanChip")) $("ramadanChip").hidden = false;
    if ($("dailyCard")) $("dailyCard").hidden = false;
  }

  function injectHome() {
    var home = $("panel-home");
    if (!home || $("rawdaHomeExtra")) return;
    var box = document.createElement("div");
    box.id = "rawdaHomeExtra";
    box.className = "rawda-home-extra";
    var ramadan = daysUntilRamadan();
    var chip = document.createElement("div");
    chip.className = "rawda-chip";
    
    chip.id = "ramadanChip";
    chip.hidden = cardDismissed("ramadan");
    chip.innerHTML = '<button type="button" class="rawda-card-close" id="ramadanClose" aria-label="إخفاء بطاقة رمضان">×</button>' +
      '<button type="button" class="ramadan-main" id="ramadanMain">' +
      (ramadan.ramadan
        ? "<strong>رمضان</strong><span>اليوم " + arNum(ramadan.day) + " من رمضان</span>"
        : "<strong>رمضان</strong><span>باقي " + arNum(ramadan.days || 0) + " يومًا على رمضان</span>") +
      '</button>';
    chip.querySelector("#ramadanMain").addEventListener("click", function () {
      openSection("hijri");
    });
    var daily = DAILY[new Date().getDate() % DAILY.length];
    var card = document.createElement("div");
    card.className = "rawda-daily";
    card.id = "dailyCard";
    card.hidden = cardDismissed("daily");
    card.innerHTML = '<button type="button" class="rawda-card-close" id="dailyClose" aria-label="إخفاء آية أو دعاء اليوم">×</button><strong>آية أو دعاء اليوم</strong><p class="quran-ayah">' + daily.t + "</p><small>" + daily.src + '</small><div class="rawda-daily-actions"><button type="button" id="dailyShare">مشاركة كصورة</button><button type="button" id="dailyFav">المفضلة</button></div>';
    box.appendChild(chip);
    box.appendChild(card);
    var grid = home.querySelector(".home-grid");
    home.insertBefore(box, grid);
    var more = document.createElement("button");
    more.type = "button";
    more.className = "home-card home-more";
    more.id = "homeMore";
    more.innerHTML = '<span class="h-name">المزيد</span>';
    more.addEventListener("click", function () { openSection("more"); });
    grid.appendChild(more);
    $("ramadanClose").addEventListener("click", function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      dismissCard("ramadan");
    });
    $("dailyClose").addEventListener("click", function () { dismissCard("daily"); });
    $("dailyShare").addEventListener("click", function () { shareGold(daily.t, daily.src); });
    $("dailyFav").addEventListener("click", function () { toggleFav({ id: "daily-" + daily.src, text: daily.t, src: daily.src }); });
  }

  function shareGold(text, src) {
    var canvas = document.createElement("canvas");
    canvas.width = 1080; canvas.height = 1350;
    var ctx = canvas.getContext("2d");
    ctx.fillStyle = "#0b0905"; ctx.fillRect(0, 0, 1080, 1350);
    ctx.strokeStyle = "#C9A24A"; ctx.lineWidth = 8; ctx.strokeRect(36, 36, 1008, 1278);
    ctx.fillStyle = "#FFF8EA"; ctx.direction = "rtl"; ctx.textAlign = "center";
    ctx.font = "700 54px 'Aref Ruqaa', serif";
    var words = String(text).split(/\s+/), line = "", y = 430;
    words.forEach(function (word) {
      var test = line ? line + " " + word : word;
      if (ctx.measureText(test).width > 860 && line) { ctx.fillText(line, 540, y); y += 80; line = word; }
      else line = test;
    });
    if (line) ctx.fillText(line, 540, y);
    ctx.fillStyle = "#E8C97A"; ctx.font = "700 32px sans-serif";
    ctx.fillText(src || "رَوْضَةٌ", 540, y + 90);
    try {
      var qr = qrcode(0, "M");
      qr.addData("https://ixdg.github.io/rawdah/");
      qr.make();
      var count = qr.getModuleCount(), size = 116, x = 482, y = 1132, pad = 10;
      var tile = size + pad * 2, tileX = x - pad, tileY = y - pad, r = 14;
      ctx.beginPath();
      ctx.moveTo(tileX + r, tileY);
      ctx.arcTo(tileX + tile, tileY, tileX + tile, tileY + tile, r);
      ctx.arcTo(tileX + tile, tileY + tile, tileX, tileY + tile, r);
      ctx.arcTo(tileX, tileY + tile, tileX, tileY, r);
      ctx.arcTo(tileX, tileY, tileX + tile, tileY, r);
      ctx.closePath();
      ctx.fillStyle = "rgba(18,14,7,0.85)"; ctx.fill();
      ctx.strokeStyle = "rgba(232,201,122,0.28)"; ctx.lineWidth = 1.5; ctx.stroke();
      var cell = size / count;
      ctx.fillStyle = "rgba(232,201,122,0.62)";
      for (var row = 0; row < count; row++) for (var col = 0; col < count; col++) {
        if (qr.isDark(row, col)) ctx.fillRect(x + col * cell, y + row * cell, cell, cell);
      }
    } catch (e) {}
    canvas.toBlob(function (blob) {
      if (!blob) return;
      var file = new File([blob], "rawda.png", { type: "image/png" });
      if (navigator.canShare && navigator.canShare({ files: [file] })) navigator.share({ files: [file], title: "رَوْضَةٌ" }).catch(function () {});
      else {
        var a = document.createElement("a");
        a.href = URL.createObjectURL(blob); a.download = "rawda.png"; a.click();
      }
    }, "image/png");
  }

  function injectDrawer() {
    var scroll = document.querySelector("#optDrawer .opt-scroll");
    if (!scroll || $("optNotify")) return;
    var colors = null;
    scroll.querySelectorAll(".opt-label").forEach(function (el) {
      if (el.textContent.trim() === "ألوان التطبيق") colors = el;
    });
    var anchor = colors || scroll.querySelector(".opt-swatches");
    var notify = document.createElement("button");
    notify.type = "button";
    notify.className = "opt-row";
    notify.id = "optNotify";
    notify.hidden = !window.RawdaNative;
    notify.innerHTML = optIco(ICO.notify) + "<span>الإشعارات<small>تنبيهات الصلاة</small></span>";
    notify.addEventListener("click", function () {
      closeDrawer();
      if (window.RawdaNative && typeof RawdaNative.openNotifications === "function") RawdaNative.openNotifications();
    });
    scroll.insertBefore(notify, anchor);
    var settings = $("optSettings");
    if (settings) {
      var clone = settings.cloneNode(true);
      settings.parentNode.replaceChild(clone, settings);
      clone.addEventListener("click", function () { openSection("settings"); });
    }
  }

  function injectPrayerQibla() {
    var stage = document.querySelector("#panel-prayer .prayer-stage");
    if (!stage || $("prayerQiblaBox")) return;
    var box = document.createElement("div");
    box.id = "prayerQiblaBox";
    box.className = "rawda-card";
    box.innerHTML = '<button type="button" class="rawda-btn" id="prayerQiblaBtn">عرض القبلة</button>';
    stage.appendChild(box);
    $("prayerQiblaBtn").addEventListener("click", function () { openSection("qibla"); });
  }

  function injectAyahTools() {
    var page = $("mushafPage");
    if (!page || $("ayahToolsBar")) return;
    var bar = document.createElement("div");
    bar.id = "ayahToolsBar";
    bar.className = "ayah-tools";
    bar.innerHTML = '<button type="button" class="rawda-btn" id="ayahCopyBtn">نسخ الآية</button><button type="button" class="rawda-btn" id="ayahShareBtn">مشاركة الآية</button><button type="button" class="rawda-btn" id="ayahFavBtn">المفضلة</button><button type="button" class="rawda-btn" id="ayahTafsirBtn">التفسير</button>';
    page.appendChild(bar);
    function current() {
      var s = window.SURAHS && SURAHS[currentSurah] ? SURAHS[currentSurah].n : 1;
      var a = (typeof currentAyah === "number" ? currentAyah : 0) + 1;
      return { s: s, a: a, text: ayahText(s, a), src: "سورة " + (SURAHS[s - 1] ? SURAHS[s - 1].name : "") + " — الآية " + a };
    }
    $("ayahCopyBtn").addEventListener("click", function () {
      var cur = current();
      if (navigator.clipboard) navigator.clipboard.writeText(cur.text);
    });
    $("ayahShareBtn").addEventListener("click", function () { var cur = current(); shareGold(cur.text, cur.src); });
    $("ayahFavBtn").addEventListener("click", function () { var cur = current(); toggleFav({ id: "ayah-" + cur.s + "-" + cur.a, text: cur.text, src: cur.src }); });
    $("ayahTafsirBtn").addEventListener("click", function () {
      var cur = current();
      openSection("tafsir");
      setTimeout(function () {
        if ($("tafsirSurah")) { $("tafsirSurah").value = cur.s; $("tafsirAyah").value = cur.a; loadTafsir(); }
      }, 50);
    });
  }

  function enhanceLists() {
    document.querySelectorAll("#duaList .dua-card, #hadithList .hadith-card").forEach(function (card) {
      if (card.querySelector(".fav-btn")) return;
      var text = card.querySelector(".dua-text, .hadith-text");
      if (!text) return;
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "rawda-btn fav-btn";
      btn.textContent = "المفضلة";
      btn.addEventListener("click", function () {
        toggleFav({ id: "txt-" + text.textContent.slice(0, 40), text: text.textContent, src: "" });
      });
      card.appendChild(btn);
    });
  }

  function bindAdhkarAdvance() {
    var list = $("adhkarList");
    if (!list || list.dataset.advanceBound) return;
    list.dataset.advanceBound = "1";
    list.addEventListener("click", function (ev) {
      var btn = ev.target.closest(".zikr-count");
      if (!btn) return;
      setTimeout(function () {
        if (!btn.classList.contains("done")) return;
        var item = btn.closest(".zikr-item");
        var next = item && item.nextElementSibling;
        if (next) next.scrollIntoView({ block: "center", behavior: "smooth" });
      }, 30);
    });
  }

  function appendExtraAdhkar() {
    if (!window.ADHKAR) return;
    EXTRA_ADHKAR.forEach(function (cat) {
      if (!ADHKAR.some(function (row) { return row.title === cat.title; })) ADHKAR.push(cat);
    });
  }

  function patchApp() {
    ensurePanel();
    if (window.APP_MODES && APP_MODES.indexOf("more") < 0) APP_MODES.push("more");
    if (typeof hideAllPanels === "function" && !hideAllPanels._completeWrapped) {
      var origHide = hideAllPanels;
      window.hideAllPanels = function () {
        origHide();
        if ($("panel-more")) $("panel-more").classList.remove("show");
      };
      window.hideAllPanels._completeWrapped = true;
    }
    if (typeof setMode === "function" && !setMode._completeWrapped) {
      var origSet = setMode;
      window.setMode = function (next) {
        origSet(next);
        if (next === "more") setTimeout(scrollMoreTop, 0);
        if (next !== "more") stopCompass();
        if (next === "quran") setTimeout(injectAyahTools, 200);
        if (next === "duas" || next === "hadith") setTimeout(enhanceLists, 250);
        if (next === "adhkar") setTimeout(bindAdhkarAdvance, 250);
        if (next === "prayer") injectPrayerQibla();
      };
      window.setMode._completeWrapped = true;
    }
    if (typeof qAdvance === "function" && !qAdvance._completeWrapped) {
      var origAdvance = qAdvance;
      window.qAdvance = function () {
        var delay = storeGet("rawda-ayah-delay", 0);
        if (!delay) return origAdvance();
        if (!qPlayer.playing || qPlayer.paused) return;
        var token = qPlayer.token;
        qPlayer.idx++;
        if (qPlayer.idx < qPlayer.items.length) {
          qPlayer.pending = true;
          if (typeof qClearTimer === "function") qClearTimer();
          qPlayer.timer = setTimeout(function () {
            qPlayer.timer = null;
            if (typeof qPlayCurrent === "function") qPlayCurrent(token);
          }, delay * 1000);
        } else if (typeof qFinish === "function") qFinish(token);
      };
      window.qAdvance._completeWrapped = true;
    }
  }

  function boot() {
    patchApp();
    injectHome();
    injectDrawer();
    injectPrayerQibla();
    applyReciter();
    setFont(0);
    if (window.RawdaNative && $("iosInstallBanner")) $("iosInstallBanner").hidden = true;
    var wait = setInterval(function () {
      if (window.ADHKAR && ADHKAR.length) {
        appendExtraAdhkar();
        clearInterval(wait);
      }
    }, 200);
    setTimeout(function () { clearInterval(wait); }, 8000);
  }

  window.RawdaApp = { openSection: openSection, getPrayerSchedule: getPrayerSchedule };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
