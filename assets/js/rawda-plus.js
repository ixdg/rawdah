/* رَوْضَةٌ — مشغّل موحّد، تنبيهات اختيارية، إحصاءات محلية، رصد أخطاء الصوت */
(function () {
  "use strict";
  function $(id) { return document.getElementById(id); }
  function store(key, fallback) {
    try { var v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch (e) { return fallback; }
  }
  function save(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {} }

  /* ===== 5) إحصاءات محلية فقط (لا إرسال خارجي) ===== */
  var STATS_KEY = "rawda-local-stats-v1";
  var stats = store(STATS_KEY, { sections: {}, plays: 0, errors: 0, lastErrors: [] });
  if (!stats.sections) stats.sections = {};
  if (!stats.lastErrors) stats.lastErrors = [];
  function saveStats() { save(STATS_KEY, stats); renderStats(); }
  function countSection(name) {
    if (!name) return;
    stats.sections[name] = (stats.sections[name] || 0) + 1;
    saveStats();
  }
  function logError(kind, detail) {
    stats.errors = (stats.errors || 0) + 1;
    stats.lastErrors.unshift({
      at: new Date().toISOString(), kind: String(kind || "error"),
      detail: String(detail || "").slice(0, 180)
    });
    stats.lastErrors = stats.lastErrors.slice(0, 30);
    saveStats();
  }
  window.addEventListener("error", function (e) {
    if (e && e.message) logError("page", e.message);
  });
  window.addEventListener("unhandledrejection", function (e) {
    logError("promise", e && e.reason ? (e.reason.message || e.reason) : "unhandled");
  });
  if (typeof window.setMode === "function" && !window.setMode._rawdaStatsWrapped) {
    var origSetMode = window.setMode;
    window.setMode = function (next) { var r = origSetMode(next); countSection(next); return r; };
    window.setMode._rawdaStatsWrapped = true;
  }
  function renderStats() {
    var el = $("rawdaLocalStatsBody");
    if (!el) return;
    var names = { home: "الرئيسية", quran: "القرآن", adhkar: "الأذكار", duas: "الأدعية", hadith: "الأحاديث", ruqyah: "الرقية", prayer: "الصلاة", radio: "الإذاعات", tv: "بث الحرم", walls: "الخلفيات", after: "بعد الصلاة", search: "البحث" };
    var rows = Object.keys(stats.sections).sort(function (a, b) { return stats.sections[b] - stats.sections[a]; })
      .map(function (k) { return (names[k] || k) + ": " + stats.sections[k]; }).join(" · ");
    var errs = stats.lastErrors.slice(0, 5).map(function (e) {
      return e.at.slice(0, 16).replace("T", " ") + " — " + e.kind + ": " + e.detail;
    }).join("\n");
    el.textContent = "زيارات الأقسام على هذا الجهاز: " + (rows || "لا شيء بعد") +
      "\nمرات تشغيل الصوت: " + (stats.plays || 0) + " · الأخطاء المسجلة محليًا: " + (stats.errors || 0) +
      (errs ? "\nآخر الأخطاء:\n" + errs : "") +
      "\nهذه الإحصاءات محلية في متصفحك فقط ولا تُرسل لأي جهة.";
  }
  function injectStats() {
    var home = $("panel-home");
    if (!home || $("rawdaLocalStats")) return;
    var box = document.createElement("details");
    box.id = "rawdaLocalStats";
    box.className = "rawda-local-stats";
    box.innerHTML = '<summary>إحصاءات هذا الجهاز (للمطور)</summary>' +
      '<pre id="rawdaLocalStatsBody"></pre>' +
      '<button type="button" id="rawdaLocalStatsClear">مسح الإحصاءات المحلية</button>';
    home.appendChild(box);
    $("rawdaLocalStatsClear").addEventListener("click", function () {
      stats = { sections: {}, plays: 0, errors: 0, lastErrors: [] };
      saveStats();
    });
    renderStats();
  }

  /* ===== 2+6) مشغّل موحّد + رصد أخطاء الصوت/البث ===== */
  var RESUME_KEY = "rawda-audio-resume-v1";
  var RATE_KEY = "rawda-audio-rate-v1";
  var mediaIds = ["voiceAudio", "radioAudio", "longAudio", "tvVideo"];
  var active = null, lastSave = 0;
  function mediaTitle(m) {
    var texts = ["hadithNow", "ruqyahNow", "radioNow", "tvNow", "playerNow", "voiceNow"];
    for (var i = 0; i < texts.length; i++) {
      var el = $(texts[i]);
      if (el && el.textContent.trim() && !/اضغط|اختر/.test(el.textContent)) return el.textContent.replace(/^▶\s*يشتغل الآن:\s*|^❚❚\s*متوقف مؤقتًا:\s*/, "").trim();
    }
    var playing = document.querySelector(".audio-item.playing .a-title, .station-card.is-playing .st-name, .station-card.selected .st-name");
    if (playing && playing.textContent.trim()) return playing.textContent.trim();
    if (m.id === "radioAudio") return "إذاعة إسلامية";
    if (m.id === "tvVideo") return "بث الحرم";
    if (m.id === "longAudio") return "تلاوة / رقية";
    return "تلاوة / ذكر";
  }
  function fmt(sec) {
    if (!isFinite(sec) || sec < 0) sec = 0;
    sec = Math.floor(sec);
    var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    return (h ? h + ":" + (m < 10 ? "0" : "") + m : m) + ":" + (s < 10 ? "0" : "") + s;
  }
  function seekable(m) { return m && isFinite(m.duration) && m.duration > 0; }
  function saveResume(m, force) {
    if (!m || !m.currentSrc && !m.src) return;
    var now = Date.now();
    if (!force && now - lastSave < 4000) return;
    lastSave = now;
    if (seekable(m) && m.currentTime > 3 && m.currentTime < m.duration - 3) {
      save(RESUME_KEY, { id: m.id, src: m.currentSrc || m.src, time: m.currentTime, rate: m.playbackRate || 1, title: mediaTitle(m), at: now });
    }
  }
  function injectPlayer() {
    if ($("rawdaPlayer")) return;
    var bar = document.createElement("div");
    bar.id = "rawdaPlayer";
    bar.className = "rawda-player";
    bar.hidden = true;
    bar.setAttribute("role", "region");
    bar.setAttribute("aria-label", "مشغّل الصوت الموحّد");
    bar.innerHTML =
      '<div class="rawda-player-title" id="rawdaPlayerTitle">الصوت</div>' +
      '<div class="rawda-player-row">' +
      '<button type="button" id="rawdaBack" aria-label="تأخير عشر ثوانٍ">↺ 10</button>' +
      '<button type="button" id="rawdaToggle" aria-label="تشغيل أو إيقاف مؤقت">❚❚</button>' +
      '<button type="button" id="rawdaFwd" aria-label="تقديم عشر ثوانٍ">10 ↻</button>' +
      '<select id="rawdaRate" aria-label="سرعة التشغيل">' +
      '<option value="0.75">0.75×</option><option value="1">1×</option><option value="1.25">1.25×</option>' +
      '<option value="1.5">1.5×</option><option value="2">2×</option></select>' +
      '<button type="button" id="rawdaPlayerClose" aria-label="إخفاء المشغّل">×</button></div>' +
      '<div class="rawda-player-seek"><span id="rawdaTime">0:00 / 0:00</span>' +
      '<input type="range" id="rawdaSeek" min="0" max="1000" value="0" aria-label="موضع التشغيل"></div>' +
      '<p class="rawda-player-error" id="rawdaPlayerError" hidden></p>' +
      '<button type="button" id="rawdaRetry" hidden>إعادة محاولة التشغيل</button>' +
      '<button type="button" id="rawdaResume" hidden></button>';
    document.body.appendChild(bar);

    var saved = store(RESUME_KEY, null);
    if (saved && saved.src && saved.time > 3) {
      bar.hidden = false;
      $("rawdaPlayerTitle").textContent = saved.title || "آخر صوت";
      var resumeBtn = $("rawdaResume");
      resumeBtn.hidden = false;
      resumeBtn.textContent = "▶ استئناف من " + fmt(saved.time);
      resumeBtn.addEventListener("click", function () {
        var m = $(saved.id) || $("longAudio");
        if (!m) return;
        active = m;
        resumeBtn.hidden = true;
        if ((m.currentSrc || m.src) !== saved.src) m.src = saved.src;
        m.playbackRate = saved.rate || 1;
        var seek = function () { try { m.currentTime = saved.time; } catch (e) {} m.removeEventListener("loadedmetadata", seek); };
        if (m.readyState >= 1) seek(); else m.addEventListener("loadedmetadata", seek);
        var p = m.play();
        if (p && p.catch) p.catch(function (err) { showMediaError(m, err && err.message); });
        updatePlayer();
      });
    }

    $("rawdaToggle").addEventListener("click", function () {
      if (!active) return;
      if (active.paused) {
        var p = active.play();
        if (p && p.catch) p.catch(function (err) { showMediaError(active, err && err.message); });
      } else { active.pause(); saveResume(active, true); }
      updatePlayer();
    });
    $("rawdaBack").addEventListener("click", function () { if (seekable(active)) active.currentTime = Math.max(0, active.currentTime - 10); });
    $("rawdaFwd").addEventListener("click", function () { if (seekable(active)) active.currentTime = Math.min(active.duration, active.currentTime + 10); });
    $("rawdaRate").addEventListener("change", function () {
      var rate = parseFloat(this.value) || 1;
      save(RATE_KEY, rate);
      mediaIds.forEach(function (id) { var m = $(id); if (m) m.playbackRate = rate; });
    });
    $("rawdaSeek").addEventListener("input", function () {
      if (seekable(active)) active.currentTime = Number(this.value) / 1000 * active.duration;
    });
    $("rawdaPlayerClose").addEventListener("click", function () { bar.hidden = true; });
    $("rawdaRetry").addEventListener("click", function () {
      if (!active) return;
      var src = active.currentSrc || active.src, t = active.currentTime || 0;
      $("rawdaPlayerError").hidden = true; this.hidden = true;
      if (src) { active.src = src; active.load(); }
      var seek = function () { if (seekable(active) && t > 0) try { active.currentTime = t; } catch (e) {} active.removeEventListener("loadedmetadata", seek); };
      active.addEventListener("loadedmetadata", seek);
      var p = active.play();
      if (p && p.catch) p.catch(function (err) { showMediaError(active, err && err.message); });
    });
  }
  function showMediaError(m, msg) {
    var bar = $("rawdaPlayer");
    if (!bar) return;
    bar.hidden = false;
    var err = $("rawdaPlayerError");
    err.hidden = false;
    err.textContent = "تعذّر تشغيل الصوت أو البث. تحقق من الاتصال ثم أعد المحاولة، أو اختر مصدرًا آخر.";
    $("rawdaRetry").hidden = false;
    var src = "";
    try { var u = new URL(m.currentSrc || m.src || "", location.href); src = u.hostname + u.pathname; } catch (e) {}
    logError("media:" + m.id, (msg || (m.error ? "code " + m.error.code : "error")) + " " + src);
    updatePlayer();
  }
  function updatePlayer() {
    var bar = $("rawdaPlayer");
    if (!bar || !active) return;
    bar.hidden = false;
    $("rawdaPlayerTitle").textContent = mediaTitle(active);
    $("rawdaToggle").textContent = active.paused ? "▶" : "❚❚";
    var canSeek = seekable(active);
    $("rawdaBack").disabled = !canSeek;
    $("rawdaFwd").disabled = !canSeek;
    $("rawdaSeek").disabled = !canSeek;
    $("rawdaSeek").value = canSeek ? Math.round(active.currentTime / active.duration * 1000) : 0;
    $("rawdaTime").textContent = canSeek ? fmt(active.currentTime) + " / " + fmt(active.duration) : (active.paused ? "متوقف" : "بث مباشر");
    var rate = String(active.playbackRate || 1);
    var sel = $("rawdaRate");
    if (sel && sel.value !== rate && [].some.call(sel.options, function (o) { return o.value === rate; })) sel.value = rate;
  }
  function watchMedia() {
    var rate = parseFloat(store(RATE_KEY, 1)) || 1;
    mediaIds.forEach(function (id) {
      var m = $(id);
      if (!m || m._rawdaWatched) return;
      m._rawdaWatched = true;
      m.playbackRate = rate;
      m.addEventListener("play", function () {
        active = m;
        stats.plays = (stats.plays || 0) + 1; saveStats();
        var err = $("rawdaPlayerError"); if (err) err.hidden = true;
        var retry = $("rawdaRetry"); if (retry) retry.hidden = true;
        var resume = $("rawdaResume"); if (resume) resume.hidden = true;
        updatePlayer();
      });
      ["pause", "playing", "waiting", "loadedmetadata", "durationchange", "ratechange"].forEach(function (ev) {
        m.addEventListener(ev, function () { if (active === m) updatePlayer(); if (ev === "pause") saveResume(m, true); });
      });
      m.addEventListener("timeupdate", function () {
        if (active === m) { updatePlayer(); saveResume(m, false); }
      });
      m.addEventListener("ended", function () {
        if (active === m) { try { localStorage.removeItem(RESUME_KEY); } catch (e) {} updatePlayer(); }
      });
      m.addEventListener("error", function () {
        if (m.currentSrc || m.src) { active = m; showMediaError(m); }
      }, true);
      m.addEventListener("stalled", function () {
        if (active === m && !m.paused) logError("media-stalled:" + m.id, mediaTitle(m));
      });
    });
    document.addEventListener("visibilitychange", function () {
      if (document.hidden && active) saveResume(active, true);
    });
  }

  /* ===== 3) تنبيهات اختيارية (لا إذن تلقائي) ===== */
  var NOTIFY_KEY = "rawda-notifications-v1";
  var FIRED_KEY = "rawda-notifications-fired-v1";
  var notifyTimer = null;
  function notifyEnabled() { return store(NOTIFY_KEY, false) === true; }
  function notifySupported() { return "Notification" in window; }
  function updateNotifyBtn() {
    var btn = $("rawdaNotifyToggle"), note = $("rawdaNotifyNote");
    if (!btn) return;
    if (!notifySupported()) {
      btn.disabled = true;
      btn.textContent = "🔔 التنبيهات غير مدعومة في هذا المتصفح";
      if (note) note.textContent = "جرّب تثبيت الموقع كتطبيق أو متصفحًا يدعم الإشعارات.";
      return;
    }
    var on = notifyEnabled() && Notification.permission === "granted";
    btn.textContent = on ? "🔕 إيقاف تنبيهات الصلاة والأذكار" : "🔔 تفعيل تنبيهات الصلاة والأذكار";
    btn.setAttribute("aria-pressed", String(on));
    if (note) note.textContent = Notification.permission === "denied"
      ? "الإشعارات محظورة من إعدادات المتصفح؛ فعّلها من هناك ثم عد."
      : "اختيارية، وتعمل أثناء فتح الموقع أو تثبيته كتطبيق؛ لا تُطلب إلا عند ضغط الزر.";
  }
  function showNotification(title, body) {
    if (!notifySupported() || Notification.permission !== "granted" || !notifyEnabled()) return;
    var opts = { body: body, icon: "assets/icon-192.png", badge: "assets/icon-192.png", dir: "rtl", lang: "ar", tag: "rawda-" + title };
    if (navigator.serviceWorker && navigator.serviceWorker.ready) {
      navigator.serviceWorker.ready.then(function (reg) {
        if (reg.showNotification) return reg.showNotification(title, opts);
        throw new Error("no-sw-notification");
      }).catch(function () { try { new Notification(title, opts); } catch (e) {} });
    } else {
      try { new Notification(title, opts); } catch (e) {}
    }
  }
  function checkNotifications() {
    if (!notifyEnabled() || !notifySupported() || Notification.permission !== "granted") return;
    if (typeof window.prayerSnapshot !== "function") return;
    var snap;
    try { snap = window.prayerSnapshot(); } catch (e) { return; }
    if (!snap || !snap.times) return;
    var nowMin = Math.floor((snap.nowH || 0) * 60);
    var today = new Date().toDateString();
    var fired = store(FIRED_KEY, {});
    var events = [];
    [["fajr", "الفجر"], ["dhuhr", "الظهر"], ["asr", "العصر"], ["maghrib", "المغرب"], ["isha", "العشاء"]].forEach(function (p) {
      if (snap.times[p[0]] != null) events.push({ id: "prayer-" + p[0], min: Math.floor(snap.times[p[0]] * 60), title: "حان وقت صلاة " + p[1], body: "روضة — " + (snap.place && snap.place.name ? snap.place.name : "") });
    });
    if (snap.times.fajr != null) events.push({ id: "adhkar-morning", min: Math.floor(snap.times.fajr * 60) + 30, title: "أذكار الصباح", body: "حان وقت أذكار الصباح في روضة" });
    if (snap.times.asr != null) events.push({ id: "adhkar-evening", min: Math.floor(snap.times.asr * 60) + 30, title: "أذكار المساء", body: "حان وقت أذكار المساء في روضة" });
    var changed = false;
    events.forEach(function (ev) {
      var key = today + "|" + ev.id;
      if (nowMin >= ev.min && nowMin <= ev.min + 2 && !fired[key]) {
        fired[key] = 1; changed = true;
        showNotification(ev.title, ev.body);
      }
    });
    Object.keys(fired).forEach(function (k) { if (k.indexOf(today) !== 0) { delete fired[k]; changed = true; } });
    if (changed) save(FIRED_KEY, fired);
  }
  function scheduleNotifications() {
    if (notifyTimer) clearInterval(notifyTimer);
    notifyTimer = null;
    if (!notifyEnabled()) return;
    checkNotifications();
    notifyTimer = setInterval(checkNotifications, 30000);
  }
  function injectNotifications() {
    var panel = $("panel-prayer");
    if (!panel || $("rawdaNotifyToggle")) return;
    var box = document.createElement("div");
    box.className = "rawda-notify-box";
    box.innerHTML = '<button type="button" id="rawdaNotifyToggle" class="rawda-notify-btn" aria-pressed="false"></button>' +
      '<p id="rawdaNotifyNote" class="rawda-notify-note"></p>';
    var stage = panel.querySelector(".prayer-stage") || panel;
    stage.insertBefore(box, stage.firstChild);
    $("rawdaNotifyToggle").addEventListener("click", function () {
      if (!notifySupported()) return;
      if (notifyEnabled() && Notification.permission === "granted") {
        save(NOTIFY_KEY, false);
        scheduleNotifications();
        updateNotifyBtn();
        return;
      }
      Notification.requestPermission().then(function (perm) {
        save(NOTIFY_KEY, perm === "granted");
        updateNotifyBtn();
        scheduleNotifications();
        if (perm === "granted") showNotification("روضة", "تم تفعيل تنبيهات الصلاة والأذكار");
      }).catch(function () { updateNotifyBtn(); });
    });
    updateNotifyBtn();
    scheduleNotifications();
  }

  function init() {
    injectPlayer();
    watchMedia();
    injectNotifications();
    injectStats();
    countSection((location.hash || "").replace(/^#\/?/, "").split("/")[0] || "home");
    setTimeout(function () { watchMedia(); injectNotifications(); injectStats(); }, 1200);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
