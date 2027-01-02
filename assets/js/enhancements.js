/* رَوْضَةٌ — تحسينات: روابط مباشرة، بحث موحّد، حفظ تقدّم الأذكار، مصادر، وصولية */
(function () {
  "use strict";
  function $(id) { return document.getElementById(id); }
  function norm(s) {
    return String(s || "")
      .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
      .replace(/[إأآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه")
      .replace(/ؤ/g, "و").replace(/ئ/g, "ي")
      .toLowerCase().replace(/\s+/g, " ").trim();
  }
  function esc(s) {
    return String(s || "").replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  /* ===== 2) روابط مباشرة لكل قسم ===== */
  var MODES = ["quran", "adhkar", "hadith", "prayer", "radio", "tv", "walls", "ruqyah", "duas", "after", "search"];
  var routing = false;
  function setHash(h) {
    if (location.hash === h) return;
    try { history.replaceState(null, "", h || location.pathname + location.search); } catch (e) {}
  }
  if (typeof window.setMode === "function") {
    var origSetMode = window.setMode;
    window.setMode = function (next) {
      var r = origSetMode(next);
      if (!routing && MODES.indexOf(next) >= 0) setHash("#" + next);
      return r;
    };
  }
  if (typeof window.showHome === "function") {
    var origShowHome = window.showHome;
    window.showHome = function () {
      var r = origShowHome();
      if (!routing) setHash("");
      return r;
    };
  }
  function surahPage(surah, ayah) {
    var starts = window.MUSHAF_PAGE_STARTS || [];
    var page = 1;
    for (var i = 0; i < starts.length; i++) {
      if (starts[i][0] < surah || (starts[i][0] === surah && starts[i][1] <= (ayah || 1))) page = i + 1;
      else break;
    }
    return page;
  }
  function applyHash() {
    var raw = decodeURIComponent((location.hash || "").replace(/^#\/?/, ""));
    if (!raw) return;
    var parts = raw.split("/");
    var modeName = parts[0];
    if (MODES.indexOf(modeName) < 0) return;
    routing = true;
    try {
      if (typeof window.setMode === "function") window.setMode(modeName);
      if (modeName === "quran" && parts[1]) {
        var s = Math.max(1, Math.min(114, parseInt(parts[1], 10) || 1));
        var a = Math.max(1, parseInt(parts[2], 10) || 1);
        setTimeout(function () { if (typeof window.goMushafPage === "function") window.goMushafPage(surahPage(s, a)); }, 350);
      }
      if (modeName === "duas" && parts[1]) {
        var catId = parts[1];
        setTimeout(function () {
          fetch("assets/data/duas.json", { cache: "force-cache" }).then(function (r) { return r.json(); }).then(function (cats) {
            var cat = cats.filter(function (c) { return c.id === catId; })[0];
            if (!cat) return;
            var pills = document.querySelectorAll("#duaPills .filter-pill");
            pills.forEach(function (p) { if (p.textContent.trim() === cat.title) p.click(); });
          }).catch(function () {});
        }, 400);
      }
    } finally { routing = false; }
  }
  window.addEventListener("hashchange", applyHash);
  if (document.readyState === "complete") setTimeout(applyHash, 300);
  else window.addEventListener("load", function () { setTimeout(applyHash, 300); });



  /* ===== شريط سفلي عائم ===== */
  function buildDock() {
    if ($("rawdaDock")) return;
    var icons = {
      home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M9.5 21v-6h5v6"/>',
      quran: '<path d="M5 3h13a1 1 0 0 1 1 1v16H6a2 2 0 0 1-2-2V4a1 1 0 0 1 1-1Z"/><path d="M4 18a2 2 0 0 1 2-2h13"/><path d="M9 7h6"/>',
      adhkar: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1"/>',
      prayer: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
      tv: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="m8 3 4 3 4-3"/>',
      more: '<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>'
    };
    var items = [["home","الرئيسية"],["quran","القرآن"],["adhkar","الأذكار"],["prayer","الصلاة"],["tv","البث"],["more","المزيد"]];
    var nav = document.createElement("nav"); nav.id = "rawdaDock"; nav.className = "rawda-dock";
    items.forEach(function (it) {
      var b = document.createElement("button"); b.type = "button"; b.dataset.mode = it[0];
      b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + icons[it[0]] + '</svg><span>' + it[1] + '</span>';
      b.addEventListener("click", function () {
        if (it[0] === "home") { if (typeof window.showHome === "function") window.showHome(); }
        else if (it[0] === "more") { var m = $("homeMore"); if (m) m.click(); else if (typeof window.setMode === "function") window.setMode("more"); }
        else if (typeof window.setMode === "function") window.setMode(it[0]);
      });
      nav.appendChild(b);
    });
    document.body.appendChild(nav);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", buildDock);
  else buildDock();

  /* عند تحديث الصفحة ارجع للرئيسية لا للقرآن */
  try {
    var navEntry = performance.getEntriesByType && performance.getEntriesByType("navigation")[0];
    if (navEntry && navEntry.type === "reload" && /^#\/?quran/.test(location.hash)) {
      history.replaceState(null, "", location.pathname + location.search);
      setTimeout(function () { if (typeof window.showHome === "function") window.showHome(); }, 400);
    }
  } catch (e) {}

  /* ===== شريط سفلي عائم ===== */
  function addQuranFab() {
    if ($("quranFab")) return;
    var items = [
      ["⌂","القائمة","__home"],["♪","الاستماع","audioShowBtn"],["↗","المشاركة","ayahShareBtn"],
      ["☰","التفسير","ayahTafsirBtn"],["◐","الألوان والخط","__colors"]
    ];
    var wrap = document.createElement("div"); wrap.id = "quranFabWrap";
    var menu = document.createElement("div"); menu.id = "quranFabMenu";
    items.forEach(function (it, i) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "quran-fab-item"; b.innerHTML = "<span>" + it[0] + "</span><small>" + it[1] + "</small>";
      b.style.setProperty("--i", i);
      b.addEventListener("click", function () {
        wrap.classList.remove("open");
        setTimeout(function () {
          if (it[2] === "__home") {
            var home = document.querySelector('#rawdaDock button[data-mode="home"]');
            if (home) home.click(); else location.hash = "";
            return;
          }
          if (it[2] === "__colors") {
            var s = $("mushafSettings");
            if (s) { s.hidden = !s.hidden; s.classList.toggle("open", !s.hidden); }
            return;
          }
          var t = $(it[2]);
          if (t) { t.hidden = false; t.click(); }
        }, 60);
      });
      menu.appendChild(b);
    });
    var fab = document.createElement("button");
    fab.type = "button"; fab.id = "quranFab"; fab.textContent = "☰";
    fab.setAttribute("aria-label", "أزرار القرآن");
    var dragged = false;
    fab.addEventListener("click", function () {
      if (!dragged) {
        var r = wrap.getBoundingClientRect();
        wrap.classList.toggle("from-right", r.left + 27 > innerWidth / 2);
        wrap.classList.toggle("open");
      }
      dragged = false;
    });
    fab.addEventListener("pointerdown", function (e) {
      var sx = e.clientX, sy = e.clientY, r = wrap.getBoundingClientRect(), moved = false;
      function move(ev) {
        if (Math.abs(ev.clientX - sx) + Math.abs(ev.clientY - sy) > 8) moved = true;
        if (!moved) return;
        wrap.style.left = Math.max(4, Math.min(innerWidth - 58, r.left + ev.clientX - sx)) + "px";
        wrap.style.top = Math.max(4, Math.min(innerHeight - 58, r.top + ev.clientY - sy)) + "px";
        wrap.style.bottom = "auto";
      }
      function up() {
        removeEventListener("pointermove", move); removeEventListener("pointerup", up);
        if (moved) { dragged = true; var rr = wrap.getBoundingClientRect();
          wrap.style.left = (rr.left + 27 < innerWidth / 2 ? 10 : innerWidth - 64) + "px"; }
      }
      addEventListener("pointermove", move); addEventListener("pointerup", up);
    });
    wrap.appendChild(menu); wrap.appendChild(fab);
    document.body.appendChild(wrap);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", addQuranFab);
  else addQuranFab();





  /* ألوان الآيات والخلفية وتكبير الخط على صفحة المصحف فعليًا */
  function applyMushafVisual() {
    var prefs = {};
    try { prefs = JSON.parse(localStorage.getItem("rawdah-mushaf-visual") || "{}"); } catch (e) {}
    var bg = prefs.bg || "#000000", verse = prefs.verse || "#FFFFFF", size = prefs.size || 1;
    var light = ["#FBF5E6", "#FFFFFF"].indexOf(bg) >= 0;
    var filters = {
      "#FFFFFF": "invert(1) hue-rotate(180deg) contrast(1.05)",
      "#E8C97A": "invert(1) sepia(1) saturate(3) hue-rotate(5deg) brightness(1.05)",
      "#A8E6CF": "invert(1) sepia(1) saturate(2.2) hue-rotate(85deg)",
      "#A7D8FF": "invert(1) sepia(1) saturate(2.4) hue-rotate(165deg)",
      "#F7C6D9": "invert(1) sepia(1) saturate(2) hue-rotate(285deg)",
      "#111111": "none",
      "#3E2C1C": "sepia(.7) saturate(1.4) brightness(.75)"
    };
    var root = document.documentElement.style;
    root.setProperty("--mushaf-filter", light ? (verse === "#111111" || verse === "#3E2C1C" ? filters[verse] : "none") : (filters[verse] || filters["#FFFFFF"]));
    root.setProperty("--mushaf-bg", bg);
    root.setProperty("--mushaf-scale", String(1.08 * size));
    root.setProperty("--mushaf-scale-y", String(1.02 * size));
    var page = $("mushafPage"); if (page) page.style.background = bg;
  }
  function saveMushafVisual(patch) {
    var prefs = {};
    try { prefs = JSON.parse(localStorage.getItem("rawdah-mushaf-visual") || "{}"); } catch (e) {}
    Object.keys(patch).forEach(function (k) { prefs[k] = patch[k]; });
    try { localStorage.setItem("rawdah-mushaf-visual", JSON.stringify(prefs)); } catch (e) {}
    applyMushafVisual();
  }
  document.addEventListener("click", function (e) {
    var vc = e.target.closest("[data-verse-color]");
    if (vc) { saveMushafVisual({ verse: vc.getAttribute("data-verse-color") }); return; }
    var bg = e.target.closest("[data-page-bg]");
    if (bg) {
      var light = ["#FBF5E6", "#FFFFFF"].indexOf(bg.getAttribute("data-page-bg")) >= 0;
      saveMushafVisual({ bg: bg.getAttribute("data-page-bg"), verse: light ? "#111111" : "#FFFFFF" });
      return;
    }
    if (e.target.closest("#fontUpBtn") || e.target.closest("#fontDownBtn")) {
      var prefs = {};
      try { prefs = JSON.parse(localStorage.getItem("rawdah-mushaf-visual") || "{}"); } catch (err) {}
      var size = prefs.size || 1;
      size = e.target.closest("#fontUpBtn") ? Math.min(1.35, size + 0.07) : Math.max(0.82, size - 0.07);
      saveMushafVisual({ size: Math.round(size * 100) / 100 });
      var label = $("mushafSizeLabel");
      if (label) label.textContent = "حجم الخط: " + Math.round(size * 100) + "٪";
    }
  });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", applyMushafVisual);
  else applyMushafVisual();

  /* إغلاق ألوان المصحف بزر إخفاء أو الضغط خارجها */
  function addColorsClose() {
    var s = $("mushafSettings"); if (!s || $("mushafSettingsClose")) return;
    var b = document.createElement("button"); b.type = "button"; b.id = "mushafSettingsClose";
    b.textContent = "✕ إخفاء"; b.setAttribute("aria-label", "إخفاء ألوان المصحف");
    b.addEventListener("click", function () { s.hidden = true; s.classList.remove("open"); });
    s.insertBefore(b, s.firstChild);
    document.addEventListener("click", function (e) {
      if (!s.hidden && !e.target.closest("#mushafSettings") && !e.target.closest("#quranFabWrap")) {
        s.hidden = true; s.classList.remove("open");
      }
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", addColorsClose);
  else addColorsClose();

  /* سهما تقليب أسفل الصفحة بجانب الرقم */
  function addPageArrows() {
    if ($("pageArrowPrev")) return;
    [["pageArrowPrev","‹","prevPageBtn","الصفحة السابقة"],["pageArrowNext","›","nextPageBtn","الصفحة التالية"]].forEach(function (it) {
      var b = document.createElement("button"); b.type = "button"; b.id = it[0];
      b.className = "mushaf-side-arrow " + (it[0] === "pageArrowPrev" ? "prev" : "next");
      b.textContent = it[1]; b.setAttribute("aria-label", it[3]);
      b.addEventListener("click", function () { var t = $(it[2]); if (t) t.click(); });
      document.body.appendChild(b);
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", addPageArrows);
  else addPageArrows();

  /* ===== ضغط مطوّل على الآية: استماع ومشاركة وتفسير ===== */
  function addAyahLongPress() {
    if ($("ayahLongMenu")) return;
    var menu = document.createElement("div"); menu.id = "ayahLongMenu";
    [["♪","الاستماع","audioShowBtn"],["↗","المشاركة","ayahShareBtn"],["☰","التفسير","ayahTafsirBtn"]].forEach(function (it) {
      var b = document.createElement("button"); b.type = "button";
      b.innerHTML = "<span>" + it[0] + "</span><small>" + it[1] + "</small>";
      b.addEventListener("click", function () {
        menu.classList.remove("open");
        var t = $(it[2]); if (t) { t.hidden = false; t.click(); }
      });
      menu.appendChild(b);
    });
    document.body.appendChild(menu);
    var timer = null, sx = 0, sy = 0;
    document.addEventListener("pointerdown", function (e) {
      if (!document.body.classList.contains("mushaf-open")) return;
      if (!e.target.closest("#ayatList")) return;
      sx = e.clientX; sy = e.clientY;
      timer = setTimeout(function () {
        menu.style.left = Math.max(10, Math.min(innerWidth - 230, sx - 110)) + "px";
        menu.style.top = Math.max(70, sy - 92) + "px";
        menu.classList.add("open");
        if (navigator.vibrate) navigator.vibrate(18);
      }, 550);
    });
    ["pointerup","pointercancel"].forEach(function (ev) {
      document.addEventListener(ev, function () { clearTimeout(timer); });
    });
    document.addEventListener("pointermove", function (e) {
      if (Math.abs(e.clientX - sx) + Math.abs(e.clientY - sy) > 12) clearTimeout(timer);
    });
    document.addEventListener("click", function (e) {
      if (!e.target.closest("#ayahLongMenu")) menu.classList.remove("open");
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", addAyahLongPress);
  else addAyahLongPress();

  /* ===== دليل المصحف لا يغطي الصفحة تلقائيًا ===== */
  function guardMushafGuide() {
    var guide = $("mushafGuide"), btn = $("mushafGuideBtn"), close = $("mushafGuideClose");
    if (!guide || guide.dataset.guarded) return;
    guide.dataset.guarded = "1";
    guide.hidden = true; guide.classList.remove("user-open");
    if (btn) btn.addEventListener("click", function () {
      setTimeout(function () { guide.hidden = false; guide.classList.add("user-open"); }, 0);
    }, true);
    if (close) close.addEventListener("click", function () { guide.classList.remove("user-open"); guide.hidden = true; });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", guardMushafGuide);
  else guardMushafGuide();

  /* ===== تثبيت الموقع كتطبيق ===== */
  function buildInstall() {
    var standalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
    if (standalone || $("rawdaInstall")) return;
    var deferred = null;
    var btn = document.createElement("button");
    btn.type = "button"; btn.id = "rawdaInstall"; btn.className = "rawda-install";
    btn.textContent = "📲 تثبيت روضة كتطبيق";
    document.body.appendChild(btn);
    var sheet = document.createElement("div");
    sheet.className = "rawda-install-sheet"; sheet.hidden = true;
    sheet.innerHTML = '<div class="rawda-install-card" role="dialog" aria-modal="true" aria-label="تثبيت روضة"><h2>تثبيت روضة كتطبيق</h2><ol><li>اضغط زر المشاركة في المتصفح.</li><li>اختر «إضافة إلى الشاشة الرئيسية».</li><li>اضغط «إضافة»، وستظهر روضة بأيقونتها كتطبيق.</li></ol><button type="button">حسنًا</button></div>';
    document.body.appendChild(sheet);
    sheet.querySelector("button").addEventListener("click", function () { sheet.hidden = true; });
    sheet.addEventListener("click", function (ev) { if (ev.target === sheet) sheet.hidden = true; });
    window.addEventListener("beforeinstallprompt", function (ev) { ev.preventDefault(); deferred = ev; });
    window.addEventListener("appinstalled", function () { btn.hidden = true; sheet.hidden = true; });
    btn.addEventListener("click", function () {
      if (deferred) {
        deferred.prompt();
        deferred.userChoice.then(function () { deferred = null; });
      } else {
        sheet.hidden = false;
      }
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", buildInstall);
  else buildInstall();

  /* ===== 4) بحث موحّد ===== */
  var searchData = null, searchPromise = null;
  function loadSearchData() {
    if (searchData) return Promise.resolve(searchData);
    if (searchPromise) return searchPromise;
    function j(u) { return fetch(u, { cache: "force-cache" }).then(function (r) { if (!r.ok) throw new Error(u); return r.json(); }); }
    searchPromise = Promise.all([
      j("assets/data/surahs.json"), j("assets/data/adhkar.json"),
      j("assets/data/duas.json"), j("assets/data/hadiths.json")
    ]).then(function (rows) {
      searchData = { surahs: rows[0], adhkar: rows[1], duas: rows[2], hadiths: rows[3] };
      return searchData;
    }).catch(function (e) { searchPromise = null; throw e; });
    return searchPromise;
  }
  function snippet(text, q) {
    var t = String(text || "");
    return t.length > 180 ? t.slice(0, 180) + "…" : t;
  }
  function doSearch(q) {
    var box = $("uniResults"), status = $("uniStatus");
    q = norm(q);
    if (!box) return;
    if (q.length < 2) { box.innerHTML = ""; if (status) status.textContent = "اكتب كلمتين على الأقل للبحث في القرآن والأذكار والأدعية والأحاديث"; return; }
    if (status) status.textContent = "جارٍ البحث…";
    loadSearchData().then(function (d) {
      var out = [];
      d.surahs.forEach(function (s) {
        if (norm(s.name).indexOf(q) >= 0) out.push({ kind: "سورة", mode: "quran", s: s.n, a: 1, title: "سورة " + s.name, text: "افتح السورة في المصحف" });
        (s.ayat || []).forEach(function (ayah, i) {
          if (out.length < 60 && norm(ayah).indexOf(q) >= 0)
            out.push({ kind: "قرآن", mode: "quran", s: s.n, a: i + 1, title: s.name + " — الآية " + (i + 1), text: snippet(ayah) });
        });
      });
      d.adhkar.forEach(function (cat, ci) {
        (cat.items || []).forEach(function (item, ii) {
          if (out.length < 80 && norm(item.t).indexOf(q) >= 0)
            out.push({ kind: "ذكر", mode: "adhkar", cat: ci, idx: ii, title: cat.title, text: snippet(item.t) });
        });
      });
      d.duas.forEach(function (cat) {
        (cat.items || []).forEach(function (item) {
          if (out.length < 90 && (norm(item.t).indexOf(q) >= 0 || norm(item.src).indexOf(q) >= 0))
            out.push({ kind: "دعاء", mode: "duas", catId: cat.id, catTitle: cat.title, match: item.t, title: cat.title + (item.src ? " — " + item.src : ""), text: snippet(item.t) });
        });
      });
      d.hadiths.forEach(function (cat) {
        (cat.items || []).forEach(function (item) {
          if (out.length < 100 && (norm(item.t).indexOf(q) >= 0 || norm(item.src).indexOf(q) >= 0))
            out.push({ kind: "حديث", mode: "hadith", match: item.t, title: cat.title + (item.src ? " — " + item.src : ""), text: snippet(item.t) });
        });
      });
      out = out.slice(0, 40);
      if (status) status.textContent = out.length ? ("وجدنا " + out.length + " نتيجة") : "لا نتائج مطابقة؛ جرّب كلمة أخرى بدون تشكيل";
      box.innerHTML = out.map(function (r, i) {
        return '<button type="button" class="uni-result" data-i="' + i + '"><span class="uni-kind">' + esc(r.kind) + "</span><strong>" + esc(r.title) + "</strong><span>" + esc(r.text) + "</span></button>";
      }).join("");
      box.querySelectorAll(".uni-result").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var r = out[parseInt(btn.getAttribute("data-i"), 10)];
          if (!r) return;
          if (typeof window.setMode === "function") window.setMode(r.mode);
          setTimeout(function () {
            if (r.mode === "quran") {
              setHash("#quran/" + r.s + "/" + r.a);
              if (typeof window.goMushafPage === "function") window.goMushafPage(surahPage(r.s, r.a));
            } else if (r.mode === "adhkar") {
              if (typeof window.selectZikrCat === "function") window.selectZikrCat("adhkar", r.cat);
              setTimeout(function () {
                var el = document.querySelectorAll("#adhkarList .zikr-item")[r.idx];
                if (el) { el.scrollIntoView({ behavior: "smooth", block: "center" }); el.classList.add("uni-flash"); setTimeout(function () { el.classList.remove("uni-flash"); }, 2400); }
              }, 250);
            } else if (r.mode === "duas") {
              setHash("#duas/" + r.catId);
              document.querySelectorAll("#duaPills .filter-pill").forEach(function (p) { if (p.textContent.trim() === r.catTitle) p.click(); });
              setTimeout(function () { flashText("#panel-duas .dua-card", r.match); }, 300);
            } else if (r.mode === "hadith") {
              setTimeout(function () { flashText("#panel-hadith .hadith-card, #panel-hadith .dua-card, #panel-hadith article", r.match); }, 400);
            }
          }, 250);
        });
      });
    }).catch(function () { if (status) status.textContent = "تعذّر تحميل بيانات البحث؛ تحقق من الاتصال ثم أعد المحاولة"; });
  }
  function flashText(sel, match) {
    var key = norm(match).slice(0, 60), found = null;
    document.querySelectorAll(sel).forEach(function (el) {
      if (!found && norm(el.textContent).indexOf(key) >= 0) found = el;
    });
    if (found) { found.scrollIntoView({ behavior: "smooth", block: "center" }); found.classList.add("uni-flash"); setTimeout(function () { found.classList.remove("uni-flash"); }, 2400); }
  }
  function injectSearch() {
    var home = $("panel-home");
    if (!home || $("uniSearch")) return;
    var wrap = document.createElement("div");
    wrap.className = "uni-search";
    wrap.innerHTML =
      '<form id="uniSearch" role="search" aria-label="بحث موحّد في روضة">' +
      '<label class="uni-label" for="uniInput">🔍 بحث موحّد</label>' +
      '<div class="uni-row"><input id="uniInput" type="search" inputmode="search" autocomplete="off" ' +
      'placeholder="ابحث في القرآن والأذكار والأدعية والأحاديث…" aria-label="ابحث في القرآن والأذكار والأدعية والأحاديث">' +
      '<button type="submit" aria-label="تنفيذ البحث الموحّد">ابحث</button></div>' +
      '<p class="uni-status" id="uniStatus" aria-live="polite"></p>' +
      '<div class="uni-results" id="uniResults"></div></form>';
    var anchor = $("istighfarBar");
    if (anchor && anchor.parentNode === home) home.insertBefore(wrap, anchor.nextSibling);
    else home.insertBefore(wrap, home.firstChild);
    var input = $("uniInput"), timer = null;
    $("uniSearch").addEventListener("submit", function (e) { e.preventDefault(); doSearch(input.value); });
    input.addEventListener("input", function () {
      clearTimeout(timer);
      timer = setTimeout(function () { doSearch(input.value); }, 450);
    });
  }

  /* ===== 5) حفظ تقدّم عدّادات الأذكار (يوميًا) ===== */
  var restoring = false;
  function progressKey() {
    var d = new Date();
    return "rawda-adhkar-progress-" + d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate();
  }
  function loadProgress() {
    try { return JSON.parse(localStorage.getItem(progressKey()) || "{}"); } catch (e) { return {}; }
  }
  function saveProgress(map) {
    try { localStorage.setItem(progressKey(), JSON.stringify(map)); } catch (e) {}
  }
  function counterId(btn) {
    var item = btn.closest ? btn.closest(".zikr-item") : null;
    var title = $("adhkarTitle") ? $("adhkarTitle").textContent.trim() : "";
    var idx = item ? item.getAttribute("data-i") : "?";
    return title + "|" + idx;
  }
  function leftOf(btn) {
    var m = /المتبقي\s*(\d+)/.exec(btn.getAttribute("aria-label") || "");
    return m ? parseInt(m[1], 10) : null;
  }
  function totalOf(btn) {
    var m = /من\s*(\d+)/.exec(btn.getAttribute("aria-label") || "");
    return m ? parseInt(m[1], 10) : null;
  }
  function restoreCounters() {
    var map = loadProgress();
    document.querySelectorAll("#adhkarList .zikr-count").forEach(function (btn) {
      var saved = map[counterId(btn)];
      var total = totalOf(btn), left = leftOf(btn);
      if (typeof saved !== "number" || total === null || left === null) return;
      var target = Math.max(0, Math.min(total, saved));
      if (target >= left) return;
      restoring = true;
      for (var i = 0; i < left - target; i++) btn.click();
      restoring = false;
    });
  }
  function watchCounters() {
    var list = $("adhkarList");
    if (!list) return;
    list.addEventListener("click", function (e) {
      var btn = e.target.closest ? e.target.closest(".zikr-count") : null;
      if (!btn || restoring) return;
      setTimeout(function () {
        var left = leftOf(btn), total = totalOf(btn), map = loadProgress();
        if (left === null) left = 0;
        if (total !== null && left >= total) delete map[counterId(btn)];
        else map[counterId(btn)] = left;
        saveProgress(map);
      }, 30);
    });
    var obs = new MutationObserver(function () { setTimeout(restoreCounters, 60); });
    obs.observe(list, { childList: true });
    setTimeout(restoreCounters, 800);
  }

  /* ===== 7) توثيق المصادر داخل الأقسام ===== */
  function sourceNote(panelId, text) {
    var panel = $(panelId);
    if (!panel || panel.querySelector(".source-note")) return;
    var stage = panel.querySelector(".audio-stage, .duas-stage, .prayer-stage") || panel;
    var p = document.createElement("p");
    p.className = "source-note";
    p.textContent = text;
    stage.appendChild(p);
  }
  function injectSources() {
    sourceNote("panel-hadith", "المصدر: الأحاديث المكتوبة معزوّة إلى مصادرها بجانب كل حديث كما في بيانات التطبيق، والأبواب الصوتية من «رياض الصالحين» للإمام النووي. يُنصح بالتحقق من التخريج والحكم من مصدر حديثي معتمد عند الحاجة.");
    sourceNote("panel-ruqyah", "المصدر: الرقية المكتوبة آيات من القرآن الكريم وأدعية مأثورة معزوّة بجانب كل نص كما في بيانات التطبيق، والتسجيلات الصوتية بأسماء قرّائها. الرقية سبب شرعي، ولا تغني عن مراجعة الطبيب عند الحاجة.");
    sourceNote("panel-duas", "المصدر: الأدعية مصنّفة في أبواب، ومصدر كل دعاء مذكور بجانبه كما في بيانات التطبيق؛ وبعضها من القرآن الكريم وبعضها مأثور عن النبي ﷺ. يُنصح بالتحقق من التخريج عند النقل.");
    sourceNote("panel-prayer", "المصدر: تُحسب المواقيت فلكيًا داخل جهازك بحسب المدينة وطريقة الحساب المختارة (الافتراضي لأغلب مدن السعودية: تقويم أم القرى). قد تختلف دقائق يسيرة عن تقويم مدينتك الرسمي؛ فاعتمد إعلان مسجدك عند التعارض.");
  }

  /* ===== 1+8) صور أخف ووصولية ===== */
  function polishImagesAndA11y() {
    document.querySelectorAll("img").forEach(function (img, i) {
      if (!img.getAttribute("decoding")) img.setAttribute("decoding", "async");
      if (i > 2 && !img.getAttribute("loading")) img.setAttribute("loading", "lazy");
    });
    document.querySelectorAll("button").forEach(function (b) {
      if (!b.getAttribute("aria-label") && !b.textContent.trim() && b.title) b.setAttribute("aria-label", b.title);
    });
  }

  function init() {
    injectSearch();
    injectSources();
    watchCounters();
    polishImagesAndA11y();
    setTimeout(polishImagesAndA11y, 1500);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
