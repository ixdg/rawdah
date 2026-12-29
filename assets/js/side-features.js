/* رَوْضَةٌ — إضافات النسخة الجانبية المستقلة */
(function () {
  "use strict";

  var DATA = {
    adhkar: null,
    hadiths: null,
    riyad: null,
    ruqyah: null,
    surahs: null,
    duas: null,
    ruqyahText: null
  };
  var dataPromise = null;
  var duaFilter = "all";
  var adhkarFilter = "";
  var readScale = 1;
  var shareState = { blob: null, name: "بطاقة.png" };

  function $(id) { return document.getElementById(id); }
  function arNum(n) {
    return String(n).replace(/\d/g, function (d) { return "٠١٢٣٤٥٦٧٨٩"[d]; });
  }

  function loadJson(url) {
    return fetch(url, { cache: "force-cache" }).then(function (res) {
      if (!res.ok) throw new Error(url);
      return res.json();
    });
  }

  function ensureData() {
    if (dataPromise) return dataPromise;
    dataPromise = Promise.all([
      loadJson("assets/data/adhkar.json"),
      loadJson("assets/data/hadiths.json"),
      loadJson("assets/data/riyad.json"),
      loadJson("assets/data/ruqyah.json"),
      loadJson("assets/data/surahs.json"),
      loadJson("assets/data/duas.json"),
      loadJson("assets/data/ruqyah-text.json")
    ]).then(function (rows) {
      DATA.adhkar = rows[0];
      DATA.hadiths = rows[1];
      DATA.riyad = rows[2];
      DATA.ruqyah = rows[3];
      DATA.surahs = rows[4];
      DATA.duas = rows[5];
      DATA.ruqyahText = rows[6];
      window.ADHKAR = DATA.adhkar;
      window.HADITHS = DATA.hadiths;
      window.RIYAD_TITLES = DATA.riyad;
      window.SURAHS = DATA.surahs;
      window.RIYAD_AUDIO = DATA.riyad.map(function (t, i) {
        var n = String(i + 1);
        while (n.length < 3) n = "0" + n;
        return {
          title: t[0],
          dur: t[1],
          src: "https://archive.org/download/Riad_Alsalheen_AlDuraihim/" + n + ".mp3",
          sub: "الباب " + arNum(i + 1)
        };
      });
      window.RUQYAH = DATA.ruqyah.map(function (r) {
        return {
          title: r.title,
          dur: r.dur,
          src: "https://archive.org/download/alruqyahalshariyyahfull/" + encodeURIComponent(r.file),
          sub: "رقية شرعية كاملة"
        };
      });
      return DATA;
    }).catch(function (err) {
      dataPromise = null;
      throw err;
    });
    return dataPromise;
  }

  function hijriParts(date) {
    var locales = [
      "ar-SA-u-ca-islamic-umalqura-nu-latn",
      "en-u-ca-islamic-umalqura-nu-latn",
      "ar-SA-u-ca-islamic-nu-latn"
    ];
    for (var i = 0; i < locales.length; i++) {
      try {
        var parts = new Intl.DateTimeFormat(locales[i], {
          day: "numeric", month: "numeric", year: "numeric"
        }).formatToParts(date);
        var map = {};
        parts.forEach(function (p) { map[p.type] = p.value; });
        var day = parseInt(map.day, 10);
        var month = parseInt(map.month, 10);
        var year = parseInt(map.year, 10);
        if (day && month && year) return { day: day, month: month, year: year };
      } catch (e) {}
    }
    return kuwaitiHijri(date);
  }

  function kuwaitiHijri(date) {
    var jd = Math.floor(date.getTime() / 86400000 + 2440587.5);
    var l = jd - 1948440 + 10632;
    var n = Math.floor((l - 1) / 10631);
    l = l - 10631 * n + 354;
    var j = Math.floor((10985 - l) / 5316) * Math.floor((50 * l) / 17719) +
      Math.floor(l / 5670) * Math.floor((43 * l) / 15238);
    l = l - Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50) -
      Math.floor(j / 16) * Math.floor((15238 * j) / 43) + 29;
    var month = Math.floor((24 * l) / 709);
    var day = l - Math.floor((709 * month) / 24);
    var year = 30 * n + j - 30;
    return { day: day, month: month, year: year };
  }

  function updateWhiteDaysBanner() {
    var el = $("whiteDaysBanner");
    if (!el) return;
    var h = hijriParts(new Date());
    if (h.day === 12) {
      el.hidden = false;
      el.querySelector("strong").textContent = "تذكير أيام البيض";
      el.querySelector("span").textContent = "غدًا تبدأ أيام البيض";
      el.querySelector("small").textContent = "يُستحب صيام الثالث عشر والرابع عشر والخامس عشر من كل شهر هجري";
    } else if (h.day >= 13 && h.day <= 15) {
      el.hidden = false;
      el.querySelector("strong").textContent = "أيام البيض";
      el.querySelector("span").textContent = "اليوم من أيام البيض — صيام 13 و14 و15";
      el.querySelector("small").textContent = "اليوم " + arNum(h.day) + " من الشهر الهجري";
    } else {
      el.hidden = true;
    }
  }

  function updateFridayBanner() {
    var el = $("fridayKahfBanner");
    if (!el) return;
    el.hidden = new Date().getDay() !== 5;
  }

  function obligatoryWindow() {
    if (typeof prayerSnapshot !== "function") return null;
    var snap = prayerSnapshot();
    var keys = [
      { key: "fajr", name: "الفجر" },
      { key: "dhuhr", name: "الظهر" },
      { key: "asr", name: "العصر" },
      { key: "maghrib", name: "المغرب" },
      { key: "isha", name: "العشاء" }
    ];
    for (var i = 0; i < keys.length; i++) {
      var start = snap.times[keys[i].key];
      if (start === null || !isFinite(start)) continue;
      if (snap.nowH >= start && snap.nowH < start + 0.75) {
        return { name: keys[i].name, remainMin: Math.max(1, Math.round((start + 0.75 - snap.nowH) * 60)) };
      }
    }
    return null;
  }

  function updateAfterPrayerBanner() {
    var el = $("afterPrayerBanner");
    if (!el) return;
    var win = obligatoryWindow();
    if (!win) {
      el.hidden = true;
      return;
    }
    el.hidden = false;
    el.querySelector("strong").textContent = "أذكار ما بعد الصلاة المكتوبة";
    el.querySelector("span").textContent = "حان وقت أذكار ما بعد صلاة " + win.name;
    el.querySelector("small").textContent = "تظهر هذه البطاقة خلال خمسٍ وأربعين دقيقة بعد الصلاة فقط";
  }

  function refreshHomeBanners() {
    updateWhiteDaysBanner();
    updateFridayBanner();
    updateAfterPrayerBanner();
  }

  function openKahf() {
    ensureData().then(function () {
      if (typeof setMode === "function") setMode("quran");
      if (typeof selectMushafSurah === "function") selectMushafSurah(18);
    });
  }

  function nearestCity(lat, lng) {
    var best = null, bestD = Infinity;
    (window.PRAYER_CITIES || []).forEach(function (city) {
      var d = Math.pow(city.lat - lat, 2) + Math.pow(city.lng - lng, 2);
      if (d < bestD) { bestD = d; best = city; }
    });
    return { city: best, dist: Math.sqrt(bestD) };
  }

  function placeLabel(city, region, country) {
    return [city, region, country].filter(function (part) { return part && String(part).trim(); }).join("، ");
  }

  function saveDetectedPlace(place) {
    if (typeof savePrayerPlace === "function") savePrayerPlace(place);
    else {
      window.prayerPlace = place;
      try { localStorage.setItem("mishkah_prayer_city_v2", JSON.stringify(place)); } catch (e) {}
    }
    var sel = $("prayerCity");
    if (sel) {
      var geoOpt = sel.querySelector('option[value="geo"]');
      if (!geoOpt) {
        geoOpt = document.createElement("option");
        geoOpt.value = "geo";
        sel.appendChild(geoOpt);
      }
      geoOpt.textContent = place.name;
      sel.value = "geo";
    }
    if (typeof renderPrayer === "function") {
      window.prayerGridSig = "";
      renderPrayer();
    }
    refreshHomeBanners();
  }

  function cityCountry(city) {
    var byTz = {
      "Asia/Riyadh": "SA",
      "Africa/Cairo": "EG",
      "Asia/Dubai": "AE",
      "Asia/Kuwait": "KW",
      "Asia/Qatar": "QA",
      "Asia/Bahrain": "BH",
      "Asia/Muscat": "OM",
      "Asia/Amman": "JO"
    };
    return (city && byTz[city.tz]) || "";
  }

  function distanceKm(lat1, lng1, lat2, lng2) {
    var toRad = Math.PI / 180;
    var dLat = (lat2 - lat1) * toRad;
    var dLng = (lng2 - lng1) * toRad;
    var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * toRad) * Math.cos(lat2 * toRad) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function deviceTimeZone() {
    try { return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"; } catch (e) { return "UTC"; }
  }

  function lookupTimeZone(lat, lng) {
    var url = "https://api.open-meteo.com/v1/forecast?latitude=" + encodeURIComponent(lat) +
      "&longitude=" + encodeURIComponent(lng) + "&timezone=auto&forecast_days=1";
    return fetch(url).then(function (res) {
      if (!res.ok) throw new Error("tz");
      return res.json();
    }).then(function (data) {
      if (!data || !data.timezone) throw new Error("tz");
      return data.timezone;
    });
  }

  function resolveTimeZone(lat, lng, country) {
    return lookupTimeZone(lat, lng).catch(function () { return ""; }).then(function (lookedUp) {
      if (lookedUp) return lookedUp;
      var near = nearestCity(lat, lng);
      if (near.city && country && cityCountry(near.city) === country &&
          distanceKm(lat, lng, near.city.lat, near.city.lng) <= 100) {
        return near.city.tz;
      }
      return deviceTimeZone();
    });
  }

  function reverseGeocode(lat, lng) {
    var url = "https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=" +
      encodeURIComponent(lat) + "&longitude=" + encodeURIComponent(lng) + "&localityLanguage=ar";
    return fetch(url).then(function (res) {
      if (!res.ok) throw new Error("geo");
      return res.json();
    }).then(function (data) {
      var city = data.city || data.locality || "";
      var region = data.principalSubdivision || "";
      var country = data.countryName || "";
      var label = placeLabel(city, region, country);
      if (!label) throw new Error("empty");
      return {
        name: label,
        country: String(data.countryCode || "").toUpperCase(),
        tz: ""
      };
    });
  }

  function detectLocation() {
    var status = $("prayerGeoStatus");
    if (!navigator.geolocation) {
      if (status) status.textContent = "هذا الجهاز لا يدعم تحديد الموقع";
      return;
    }
    if (status) status.textContent = "جارٍ تحديد موقعك…";

    function applyPosition(pos) {
      var lat = pos.coords.latitude;
      var lng = pos.coords.longitude;
      var near = nearestCity(lat, lng);
      reverseGeocode(lat, lng).catch(function () { return { name: "", country: "" }; }).then(function (geo) {
        return resolveTimeZone(lat, lng, geo.country || "").then(function (tz) {
          var nearKm = near.city ? distanceKm(lat, lng, near.city.lat, near.city.lng) : Infinity;
          var sameCountry = !!(geo.country && near.city && cityCountry(near.city) === geo.country);
          var fallbackName = (near.city && nearKm <= 100 && sameCountry) ? near.city.name : "موقعي الحالي";
          var place = {
            id: "geo",
            name: geo.name || fallbackName,
            lat: lat,
            lng: lng,
            tz: tz,
            country: geo.country || "",
            method: "geo"
          };
          saveDetectedPlace(place);
          if (status) status.textContent = "تم تحديد موقعك: " + place.name;
        });
      });
    }

    function fail(err) {
      var code = err && err.code;
      if (!status) return;
      if (code === 1) status.textContent = "لم يُسمح بالوصول إلى الموقع. اسمح للتطبيق أو المتصفح بتحديد الموقع من إعدادات الهاتف، أو اختر مدينتك من القائمة.";
      else if (code === 2) status.textContent = "تعذّر الوصول لخدمة الموقع حالياً. اختر مدينتك من القائمة.";
      else if (code === 3) status.textContent = "انتهت مهلة تحديد الموقع. جرّب مجدداً أو اختر مدينتك من القائمة.";
      else status.textContent = "تعذّر تحديد الموقع. يمكنك اختيار المدينة يدويًا.";
    }

    function locate(options, retried) {
      navigator.geolocation.getCurrentPosition(applyPosition, function (err) {
        if (!retried && err && (err.code === 2 || err.code === 3)) {
          locate({ enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }, true);
          return;
        }
        fail(err);
      }, options);
    }

    locate({ enableHighAccuracy: false, timeout: 10000, maximumAge: 0 }, false);
  }

  function applyReadScale() {
    try {
      var saved = parseFloat(localStorage.getItem("rawda-read-scale") || "1");
      if (isFinite(saved)) readScale = Math.min(1.6, Math.max(0.85, saved));
    } catch (e) {}
    document.documentElement.style.setProperty("--read-scale", String(readScale));
    document.querySelectorAll("[data-read-scale-label]").forEach(function (el) {
      el.textContent = "حجم الخط " + arNum(Math.round(readScale * 100)) + "٪";
    });
  }

  function changeReadScale(delta) {
    readScale = Math.min(1.6, Math.max(0.85, +(readScale + delta).toFixed(2)));
    try { localStorage.setItem("rawda-read-scale", String(readScale)); } catch (e) {}
    applyReadScale();
  }

  function fontToolsHtml() {
    return '<div class="font-tools" role="group" aria-label="تكبير وتصغير الخط">' +
      '<button type="button" data-font-down aria-label="تصغير الخط">أ-</button>' +
      '<span data-read-scale-label>حجم الخط</span>' +
      '<button type="button" data-font-up aria-label="تكبير الخط">أ+</button>' +
      "</div>";
  }

  function bindFontTools(root) {
    if (!root || root.dataset.fontBound) return;
    root.dataset.fontBound = "1";
    root.addEventListener("click", function (ev) {
      if (ev.target.closest("[data-font-up]")) changeReadScale(0.1);
      if (ev.target.closest("[data-font-down]")) changeReadScale(-0.1);
    });
  }

  function wrapArabic(ctx, text, maxWidth) {
    var words = String(text).split(/\s+/);
    var lines = [], line = "";
    words.forEach(function (word) {
      var test = line ? line + " " + word : word;
      if (ctx.measureText(test).width > maxWidth && line) {
        lines.push(line);
        line = word;
      } else line = test;
    });
    if (line) lines.push(line);
    return lines;
  }

  function renderShareCard(text, source) {
    var canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1350;
    var ctx = canvas.getContext("2d");
    ctx.direction = "rtl";
    var bg = ctx.createRadialGradient(540, 675, 60, 540, 675, 760);
    bg.addColorStop(0, "#191308");
    bg.addColorStop(0.55, "#0b0905");
    bg.addColorStop(1, "#020202");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1080, 1350);

    ctx.strokeStyle = "#C9A24A";
    ctx.lineWidth = 8;
    ctx.strokeRect(36, 36, 1008, 1278);
    ctx.strokeStyle = "rgba(232,201,122,0.65)";
    ctx.lineWidth = 2;
    ctx.strokeRect(56, 56, 968, 1238);

    ctx.strokeStyle = "#E8C97A";
    ctx.lineWidth = 3;
    ctx.lineCap = "square";
    function bracket(x, y, dx, dy) {
      ctx.beginPath();
      ctx.moveTo(x + dx * 36, y);
      ctx.lineTo(x, y);
      ctx.lineTo(x, y + dy * 36);
      ctx.stroke();
    }
    bracket(36, 36, 1, 1);
    bracket(1044, 36, -1, 1);
    bracket(36, 1314, 1, -1);
    bracket(1044, 1314, -1, -1);
    ctx.fillStyle = "#E8C97A";
    [[72, 72], [1008, 72], [72, 1278], [1008, 1278]].forEach(function (pt) {
      ctx.beginPath();
      ctx.arc(pt[0], pt[1], 4, 0, Math.PI * 2);
      ctx.fill();
    });

    var sizes = [138, 120, 104, 88, 74, 60, 48];
    var maxW = 860;
    var maxH = 920;
    var chosen = sizes[sizes.length - 1];
    var lines = [];
    var lineH = Math.round(chosen * 1.72);
    for (var i = 0; i < sizes.length; i++) {
      var sz = sizes[i];
      ctx.font = "700 " + sz + "px 'Aref Ruqaa', serif";
      var wrapped = wrapArabic(ctx, text, maxW);
      var lh = Math.round(sz * 1.72);
      if (wrapped.length * lh <= maxH) {
        chosen = sz;
        lines = wrapped;
        lineH = lh;
        break;
      }
      chosen = sz;
      lines = wrapped;
      lineH = lh;
    }
    ctx.font = "700 " + chosen + "px 'Aref Ruqaa', serif";
    ctx.fillStyle = "#FFF8EA";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    var blockH = lines.length * lineH;
    var startY = 640 - blockH / 2 + lineH / 2;
    lines.forEach(function (line, idx) {
      ctx.fillText(line, 540, startY + idx * lineH, maxW);
    });

    drawShareQr(ctx);
    return canvas;
  }

  function drawShareQr(ctx) {
    if (typeof window.qrcode !== "function") return;
    var qr;
    try {
      qr = window.qrcode(0, "M");
      qr.addData("https://ixdg.github.io/rawdah/");
      qr.make();
    } catch (e) {
      return;
    }
    var count = qr.getModuleCount();
    var size = 116;
    var x = 482;
    var y = 1132;
    var pad = 10;
    var tile = size + pad * 2;
    var tileX = x - pad;
    var tileY = y - pad;
    var r = 14;
    ctx.beginPath();
    ctx.moveTo(tileX + r, tileY);
    ctx.arcTo(tileX + tile, tileY, tileX + tile, tileY + tile, r);
    ctx.arcTo(tileX + tile, tileY + tile, tileX, tileY + tile, r);
    ctx.arcTo(tileX, tileY + tile, tileX, tileY, r);
    ctx.arcTo(tileX, tileY, tileX + tile, tileY, r);
    ctx.closePath();
    ctx.fillStyle = "rgba(18,14,7,0.85)";
    ctx.fill();
    ctx.strokeStyle = "rgba(232,201,122,0.28)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    var cell = size / count;
    ctx.fillStyle = "rgba(232,201,122,0.62)";
    for (var row = 0; row < count; row++) {
      for (var col = 0; col < count; col++) {
        if (qr.isDark(row, col)) ctx.fillRect(x + col * cell, y + row * cell, cell, cell);
      }
    }
  }

  function downloadBlob(blob, name) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
  }

  function shareCard(text, source) {
    var ready = (document.fonts && document.fonts.load)
      ? document.fonts.load('700 138px "Aref Ruqaa"').catch(function () {})
      : Promise.resolve();
    ready.then(function () {
      var canvas = renderShareCard(text, source);
      canvas.toBlob(function (blob) {
        if (!blob) return;
        shareState.blob = blob;
        shareState.name = "بطاقة-رَوْضَةٌ.png";
        var file = new File([blob], shareState.name, { type: "image/png" });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          navigator.share({ files: [file], title: "رَوْضَةٌ", text: text }).catch(function (err) {
            if (err && err.name === "AbortError") return;
            downloadBlob(blob, shareState.name);
          });
          return;
        }
        if (navigator.share) {
          navigator.share({ title: "رَوْضَةٌ", text: text }).catch(function () {
            downloadBlob(blob, shareState.name);
          });
          return;
        }
        downloadBlob(blob, shareState.name);
      }, "image/png");
    });
  }

  function renderDuas() {
    var pills = $("duaPills");
    var list = $("duaList");
    if (!pills || !list || !DATA.duas) return;
    var cats = [{ id: "all", title: "الكل" }].concat(DATA.duas.map(function (c) {
      return { id: c.id, title: c.title };
    }));
    pills.innerHTML = "";
    cats.forEach(function (cat) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "filter-pill" + (duaFilter === cat.id ? " on" : "");
      b.textContent = cat.title;
      b.addEventListener("click", function () { duaFilter = cat.id; renderDuas(); });
      pills.appendChild(b);
    });
    list.innerHTML = "";
    DATA.duas.forEach(function (cat) {
      if (duaFilter !== "all" && duaFilter !== cat.id) return;
      cat.items.forEach(function (item) {
        var card = document.createElement("article");
        card.className = "dua-card";
        var p = document.createElement("p");
        p.className = "dua-text";
        p.textContent = item.t;
        var src = document.createElement("p");
        src.className = "dua-src";
        src.textContent = item.src + " — " + cat.title;
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "dua-share-btn";
        btn.textContent = "مشاركة كصورة";
        btn.addEventListener("click", function () { shareCard(item.t, src.textContent); });
        card.appendChild(p);
        card.appendChild(src);
        card.appendChild(btn);
        list.appendChild(card);
      });
    });
  }

  function renderAdhkarPills() {
    var box = $("adhkarPills");
    if (!box || !window.ADHKAR) return;
    box.innerHTML = "";
    window.ADHKAR.forEach(function (cat, i) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "filter-pill" + ((window.zikrState && zikrState.adhkar === i) ? " on" : "");
      b.textContent = cat.title;
      b.addEventListener("click", function () {
        if (typeof selectZikrCat === "function") selectZikrCat("adhkar", i);
        renderAdhkarPills();
      });
      box.appendChild(b);
    });
  }

  function renderRuqyahText() {
    var box = $("ruqyahTextList");
    if (!box || !DATA.ruqyahText) return;
    box.innerHTML = "";
    DATA.ruqyahText.forEach(function (item) {
      var card = document.createElement("article");
      card.className = "ruqyah-text-card";
      var p = document.createElement("p");
      p.className = "ruqyah-written";
      p.textContent = item.t;
      var src = document.createElement("p");
      src.className = "ruqyah-src";
      src.textContent = item.src;
      card.appendChild(p);
      card.appendChild(src);
      box.appendChild(card);
    });
  }

  var AFTER_ITEMS = [
    {
        "t": "أَسْتَغْفِرُ اللَّهَ",
        "r": 3
    },
    {
        "t": "اللَّهُمَّ أَنْتَ السَّلَامُ، وَمِنْكَ السَّلَامُ، تَبَارَكْتَ يَا ذَا الْجَلَالِ وَالْإِكْرَامِ",
        "r": 1
    },
    {
        "t": "((لاَ إِلَهَ إِلاَّ اللَّهُ وَحْدَهُ لاَ شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ [ثلاثاً]، اللَّهُمَّ لاَ مَانِعَ لِمَا أَعْطَيْتَ، وَلاَ مُعْطِيَ لِمَا مَنَعْتَ، وَلاَ يَنْفَعُ ذَا الْجَدِّ مِنْكَ الجَدُّ)).",
        "r": 1
    },
    {
        "t": "((لَا إِلَهَ إِلاَّ اللَّهُ وَحْدَهُ لاَ شَرِيكَ لَهُ، لَهُ الْمُلْكُ، وَلَهُ الْحَمدُ، وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ. لاَ حَوْلَ وَلاَ قُوَّةَ إِلاَّ بِاللَّهِ، لاَ إِلَهَ إِلاَّ اللَّهُ، وَلاَ نَعْبُدُ إِلاَّ إِيَّاهُ, لَهُ النِّعْمَةُ وَلَهُ الْفَضْلُ وَلَهُ الثَّنَاءُ الْحَسَنُ، لَا إِلَهَ إِلاَّ اللَّهُ مُخْلِصِينَ لَهُ الدِّينَ وَلَوْ كَرِهَ الكَافِرُونَ)).",
        "r": 1
    },
    {
        "t": "سُبْحَانَ اللَّهِ",
        "r": 33
    },
    {
        "t": "الْحَمْدُ لِلَّهِ",
        "r": 33
    },
    {
        "t": "اللَّهُ أَكْبَرُ",
        "r": 33
    },
    {
        "t": "لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ",
        "r": 1
    },
    {
        "t": "بسم الله الرحمن الرحيم ﴿قُلْ هُوَ اللَّهُ أَحَدٌ* اللَّهُ الصَّمَدُ* لَمْ يَلِدْ وَلَمْ يُولَدْ* وَلَمْ يَكُن لَّهُ كُفُواً أَحَدٌ﴾",
        "r": 1
    },
    {
        "t": "بسم الله الرحمن الرحيم ﴿قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ* مِن شَرِّ مَا خَلَقَ* وَمِن شَرِّ غَاسِقٍ إِذَا وَقَبَ* وَمِن شَرِّ النَّفَّاثَاتِ فِي الْعُقَدِ* وَمِن شَرِّ حَاسِدٍ إِذَا حَسَدَ﴾",
        "r": 1
    },
    {
        "t": "بسم الله الرحمن الرحيم ﴿قُلْ أَعُوذُ بِرَبِّ النَّاسِ* مَلِكِ النَّاسِ* إِلَهِ النَّاسِ* مِن شَرِّ الْوَسْوَاسِ الْخَنَّاسِ* الَّذِي يُوَسْوِسُ فِي صُدُورِ النَّاسِ* مِنَ الْجِنَّةِ وَالنَّاسِ﴾ بَعْدَ كُلِّ صَلاَةٍ.",
        "r": 1
    },
    {
        "t": "﴿اللَّهُ لاَ إِلَهَ إِلاَّ هُوَ الْحَيُّ الْقَيُّومُ لاَ تَأْخُذُهُ سِنَةٌ وَلاَ نَوْمٌ لَّهُ مَا فِي السَّمَوَاتِ وَمَا فِي الأَرْضِ مَن ذَا الَّذِي يَشْفَعُ عِنْدَهُ إِلاَّ بِإِذْنِهِ يَعْلَمُ مَا بَيْنَ أَيْدِيهِمْ وَمَا خَلْفَهُمْ وَلاَ يُحِيطُونَ بِشَيْءٍ مِّنْ عِلْمِهِ إِلاَّ بِمَا شَاءَ وَسِعَ كُرْسِيُّهُ السَّمَوَاتِ وَالأَرْضَ وَلاَ يَؤُودُهُ حِفْظُهُمَا وَهُوَ الْعَلِيُّ الْعَظِيمُ﴾ عَقِبَ كلِّ صَلاَةٍ.",
        "r": 1
    },
    {
        "t": "((لاَ إِلَهَ إِلاَّ اللَّهُ وَحْدَهُ لاَ شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ يُحْيِي وَيُمِيتُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ)) عَشْرَ مَرّاتٍ بَعْدَ صَلاةِ الْمَغْرِبِ وَالصُّبْحِ.",
        "r": 10
    },
    {
        "t": "((اللَّهُمَّ إِنِّي أَسْأَلُكَ عِلْماً نافِعاً، وَرِزْقاً طَيِّباً، وَعَمَلاً مُتَقَبَّلاً)) بَعْدَ السّلامِ مِنْ صَلاَةِ الفَجْرِ.",
        "r": 1
    },
    {
        "t": "اللَّهُمَّ أَعِنِّي عَلَى ذِكْرِكَ وَشُكْرِكَ وَحُسْنِ عِبَادَتِكَ",
        "r": 1
    }
];

  function renderAfterPrayer() {
    var list = $("afterPrayerList");
    if (!list) return;
    list.innerHTML = "";
    AFTER_ITEMS.forEach(function (item) {
      var card = document.createElement("article");
      card.className = "after-item";
      var p = document.createElement("p");
      p.textContent = item.t;
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "after-count";
      var left = item.r;
      function paint() {
        btn.textContent = left === 0 ? "تم ✓ اضغط للإعادة" : ("المتبقي: " + arNum(left) + " من " + arNum(item.r));
      }
      paint();
      btn.addEventListener("click", function () {
        if (left <= 0) left = item.r;
        else left--;
        paint();
      });
      card.appendChild(p);
      card.appendChild(btn);
      list.appendChild(card);
    });
  }

  function drawQr(text) {
    if (typeof qrcode !== "function") return null;
    if (typeof qrcode.stringToBytes !== "function" && window.qrcode) {}
    var qr = qrcode(0, "M");
    qr.addData(text);
    qr.make();
    var count = qr.getModuleCount();
    var size = 280;
    var cell = Math.floor(size / (count + 8));
    var canvas = $("shareQrCanvas");
    if (!canvas) return null;
    canvas.width = canvas.height = cell * (count + 8);
    var ctx = canvas.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#000000";
    for (var r = 0; r < count; r++) {
      for (var c = 0; c < count; c++) {
        if (qr.isDark(r, c)) ctx.fillRect((c + 4) * cell, (r + 4) * cell, cell, cell);
      }
    }
    return canvas;
  }

  function openShareModal() {
    var modal = $("shareWaqfModal");
    if (!modal) return;
    modal.hidden = false;
    var origin = "https://ixdg.github.io/rawdah/";
    var urlEl = $("shareWaqfUrl");
    if (urlEl) urlEl.textContent = origin;
    drawQr(origin);
  }

  function closeShareModal() {
    var modal = $("shareWaqfModal");
    if (modal) modal.hidden = true;
  }

  function enhanceHadithCards() {
    document.querySelectorAll("#hadithList .hadith-card").forEach(function (card) {
      if (card.querySelector(".hadith-share-btn")) return;
      var text = card.querySelector(".hadith-text");
      var src = card.querySelector(".hadith-src");
      if (!text) return;
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "hadith-share-btn";
      btn.textContent = "مشاركة كصورة";
      btn.addEventListener("click", function () {
        shareCard(text.textContent, src ? src.textContent : "");
      });
      card.appendChild(btn);
    });
  }

  function injectFontTools() {
    [
      { panel: "panel-adhkar", before: "adhkarCats" },
      { panel: "panel-hadith", before: "hadithCats" },
      { panel: "panel-ruqyah", before: "ruqyahList" }
    ].forEach(function (item) {
      var panel = $(item.panel);
      if (!panel || panel.querySelector(".font-tools")) return;
      var wrap = document.createElement("div");
      wrap.innerHTML = fontToolsHtml();
      var tools = wrap.firstChild;
      var anchor = $(item.before);
      if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(tools, anchor);
      else panel.insertBefore(tools, panel.firstChild);
      bindFontTools(tools);
    });
    applyReadScale();
  }

  function wrapAppFns() {
    if (typeof window.setMode === "function" && !window.setMode._rawdaWrapped) {
      var origSetMode = window.setMode;
      window.setMode = function (next) {
        ensureData().then(function () {
          origSetMode(next);
          if (next === "adhkar") renderAdhkarPills();
          if (next === "hadith") enhanceHadithCards();
          if (next === "duas") renderDuas();
          if (next === "after") renderAfterPrayer();
          if (next === "ruqyah") renderRuqyahText();
          injectFontTools();
        }).catch(function () {
          origSetMode(next);
        });
      };
      window.setMode._rawdaWrapped = true;
    }
    if (typeof window.showHome === "function" && !window.showHome._rawdaWrapped) {
      var origShowHome = window.showHome;
      window.showHome = function () {
        origShowHome();
        refreshHomeBanners();
      };
      window.showHome._rawdaWrapped = true;
    }
    if (typeof window.buildHadith === "function" && !window.buildHadith._rawdaWrapped) {
      var origBuildHadith = window.buildHadith;
      window.buildHadith = function () {
        origBuildHadith();
        enhanceHadithCards();
      };
      window.buildHadith._rawdaWrapped = true;
    }
    if (typeof window.renderPrayer === "function" && !window.renderPrayer._rawdaWrapped) {
      var origRenderPrayer = window.renderPrayer;
      window.renderPrayer = function () {
        origRenderPrayer();
        refreshHomeBanners();
      };
      window.renderPrayer._rawdaWrapped = true;
    }
    if (typeof window.loadPrayerPlace === "function" && !window.loadPrayerPlace._rawdaWrapped) {
      window.loadPrayerPlace = function () {
        try {
          var raw = localStorage.getItem("mishkah_prayer_city_v2");
          if (raw) {
            var saved = JSON.parse(raw);
            if (saved && saved.lat && saved.lng) return saved;
          }
        } catch (e) {}
        return (window.PRAYER_CITIES && PRAYER_CITIES[0]) || { id: "makkah", name: "مكة المكرمة", lat: 21.3891, lng: 39.8579, tz: "Asia/Riyadh", country: "SA" };
      };
      window.loadPrayerPlace._rawdaWrapped = true;
    }
  }

  function bindCitySearch() {
    var row = document.querySelector("#panel-prayer .prayer-city-row");
    if (!row || $("prayerCitySearch")) return;
    var wrap = document.createElement("div");
    wrap.className = "prayer-search-row";
    wrap.innerHTML = '<input id="prayerCitySearch" type="search" inputmode="search" placeholder="ابحث عن أي مدينة…" aria-label="ابحث عن مدينة">' +
      '<button type="button" class="geo-btn" id="prayerCitySearchBtn">بحث</button>' +
      '<div id="prayerCityResults" class="prayer-city-results" hidden></div>';
    row.parentNode.insertBefore(wrap, row.nextSibling);
    function runSearch() {
      var q = ($("prayerCitySearch").value || "").trim();
      var box = $("prayerCityResults");
      var status = $("prayerGeoStatus");
      if (!q) return;
      if (status) status.textContent = "جارٍ البحث عن المدينة…";
      fetch("https://geocoding-api.open-meteo.com/v1/search?name=" + encodeURIComponent(q) + "&count=6&language=ar&format=json")
        .then(function (res) { if (!res.ok) throw new Error("search"); return res.json(); })
        .then(function (data) {
          var results = data.results || [];
          box.innerHTML = "";
          if (!results.length) {
            box.hidden = true;
            if (status) status.textContent = "لم يُعثر على مدينة بهذا الاسم.";
            return;
          }
          results.forEach(function (item) {
            var btn = document.createElement("button");
            btn.type = "button";
            btn.className = "prayer-city-hit";
            var label = placeLabel(item.name, item.admin1, item.country);
            btn.textContent = label;
            btn.addEventListener("click", function () {
              var place = {
                id: "geo",
                name: label,
                lat: item.latitude,
                lng: item.longitude,
                tz: item.timezone || "Asia/Riyadh",
                country: String(item.country_code || "").toUpperCase(),
                method: "search"
              };
              saveDetectedPlace(place);
              box.hidden = true;
              if (status) status.textContent = "تم اختيار: " + label;
            });
            box.appendChild(btn);
          });
          box.hidden = false;
          if (status) status.textContent = "اختر المدينة من النتائج.";
        })
        .catch(function () {
          if (status) status.textContent = "تعذّر البحث عن المدينة الآن. حاول مرة أخرى.";
        });
    }
    $("prayerCitySearchBtn").addEventListener("click", runSearch);
    $("prayerCitySearch").addEventListener("keydown", function (ev) {
      if (ev.key === "Enter") { ev.preventDefault(); runSearch(); }
    });
  }

  function bindUi() {
    var geo = $("prayerGeoBtn");
    if (geo) geo.addEventListener("click", detectLocation);
    var kahf = $("fridayKahfBanner");
    if (kahf) kahf.addEventListener("click", openKahf);
    var after = $("afterPrayerBanner");
    if (after) after.addEventListener("click", function () { setMode("after"); });
    var homeDuas = $("homeDuas");
    if (homeDuas) homeDuas.addEventListener("click", function () { setMode("duas"); });
    var langDuas = $("langDuas");
    if (langDuas) langDuas.addEventListener("click", function () { setMode("duas"); });
    var shareBtn = $("shareWaqfBtn");
    if (shareBtn) {
      shareBtn.replaceWith(shareBtn.cloneNode(true));
      $("shareWaqfBtn").addEventListener("click", openShareModal);
    }
    var closeShare = $("shareWaqfClose");
    if (closeShare) closeShare.addEventListener("click", closeShareModal);
    var copyBtn = $("shareWaqfCopy");
    if (copyBtn) copyBtn.addEventListener("click", function () {
      var url = "https://ixdg.github.io/rawdah/";
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url);
      var note = $("shareWaqfNote");
      if (note) { note.hidden = false; setTimeout(function () { note.hidden = true; }, 2400); }
    });
    var nativeShare = $("shareWaqfNative");
    if (nativeShare) nativeShare.addEventListener("click", function () {
      var payload = { title: "رَوْضَةٌ", text: "رَوْضَةٌ — وقف لـ حسن بن علي السعدي رحمه الله", url: "https://ixdg.github.io/rawdah/" };
      if (navigator.share) navigator.share(payload).catch(function () {});
      else if (navigator.clipboard) navigator.clipboard.writeText("https://ixdg.github.io/rawdah/");
    });
    var saveQr = $("shareQrSave");
    if (saveQr) saveQr.addEventListener("click", function () {
      var canvas = $("shareQrCanvas");
      if (!canvas) return;
      canvas.toBlob(function (blob) { if (blob) downloadBlob(blob, "رمز-رَوْضَةٌ.png"); }, "image/png");
    });
    var modal = $("shareWaqfModal");
    if (modal) modal.addEventListener("click", function (ev) {
      if (ev.target === modal) closeShareModal();
    });
  }

  function patchHidePanels() {
    if (typeof window.hideAllPanels !== "function" || window.hideAllPanels._rawdaWrapped) return;
    var orig = window.hideAllPanels;
    window.hideAllPanels = function () {
      orig();
      ["duas", "after"].forEach(function (name) {
        var panel = $("panel-" + name);
        if (panel) panel.classList.remove("show");
      });
    };
    window.hideAllPanels._rawdaWrapped = true;
  }

  function patchModes() {
    if (window.APP_MODES && APP_MODES.indexOf("duas") < 0) {
      APP_MODES.push("duas", "after");
    }
  }

  function setOgAbsolute() {
    var abs = "https://ixdg.github.io/rawdah/og.jpg";
    document.querySelectorAll('meta[property="og:image"], meta[name="twitter:image"]').forEach(function (m) {
      m.setAttribute("content", abs);
    });
  }

  function boot() {
    wrapAppFns();
    patchHidePanels();
    patchModes();
    bindUi();
    bindCitySearch();
    injectFontTools();
    setOgAbsolute();
    refreshHomeBanners();
    setInterval(refreshHomeBanners, 30000);
    ensureData().then(function () {
      injectFontTools();
      renderAdhkarPills();
    }).catch(function () {});
    if (typeof loadPrayerPlace === "function") {
      window.prayerPlace = loadPrayerPlace();
      if (typeof renderPrayer === "function") renderPrayer();
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
