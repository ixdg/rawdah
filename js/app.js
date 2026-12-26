/**
 * روضةٌ — Standalone Improved Islamic Web App
 */
(function () {
  'use strict';

  const D = window.RAWDAH_DATA;
  const P = window.RawdahPrayer;
  const $ = (id) => document.getElementById(id);

  const SECTIONS = [
    { id: 'quran',      label: 'القرآن الكريم' },
    { id: 'adhkar',     label: 'الأذكار' },
    { id: 'hadith',     label: 'الأحاديث' },
    { id: 'prayer',     label: 'مواقيت الصلاة' },
    { id: 'radio',      label: 'الإذاعات' },
    { id: 'live',       label: 'بث الحرمين' },
    { id: 'ruqyah',     label: 'الرقية الشرعية' },
    { id: 'wallpapers', label: 'خلفيات' }
  ];

  // Persistent state helpers
  const load = (k, fallback) => {
    try {
      const v = localStorage.getItem('rawdah_' + k);
      return v == null ? fallback : JSON.parse(v);
    } catch { return fallback; }
  };
  const save = (k, v) => {
    try { localStorage.setItem('rawdah_' + k, JSON.stringify(v)); } catch {}
  };

  // App state
  const state = {
    view: 'home',
    theme: load('theme', 'gold-obsidian'),
    tasbeeh: Number(load('tasbeeh', 0)) || 0,
    totalTasbeeh: Number(load('totalTasbeeh', 0)) || 0,
    visits: (Number(load('visits', 0)) || 0) + 1,
    cityId: load('cityId', 'makkah'),
    customCoords: load('customCoords', null),
    method: load('method', 'ummAlQura'),
    asrSchool: load('asrSchool', 'shafi'),
    surah: Number(load('lastSurah', 1)) || 1,
    reciter: load('reciter', 'ar.alafasy'),
    mushafBg: load('mushafBg', 'mushaf-black'),
    verseColor: load('verseColor', ''),
    quranSize: Number(load('quranSize', 1.55)) || 1.55,
    adhkarCat: D.adhkarCategories[0].id,
    adhkarCounts: {},
    hadithCat: D.hadithCategories[0].id,
    duaIndex: 0,
    radioId: null,
    liveChannelId: D.liveChannels[0].id,
    ruqyahId: null,
    ruqyahLoop: false,
    hls: null,
    currentSurahAyahs: []
  };
  save('visits', state.visits);

  // Toast helper
  let toastTimer = null;
  function toast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
  }

  // Stop all other media when starting one source
  function stopOtherMedia(except) {
    if (except !== 'radio') stopRadio();
    if (except !== 'ruqyah') stopRuqyah();
    if (except !== 'tv') stopTV();
    if (except !== 'quran') {
      const qa = $('quranAudio');
      if (qa && !qa.paused) qa.pause();
    }
    if (except !== 'tts' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  // ─── Theme System ───
  function applyTheme(themeId) {
    state.theme = themeId;
    document.documentElement.setAttribute('data-theme', themeId);
    const meta = D.themes.find((t) => t.id === themeId);
    if (meta) {
      const tc = document.querySelector('meta[name="theme-color"]');
      if (tc) tc.setAttribute('content', meta.bg);
    }
    save('theme', themeId);
    document.querySelectorAll('.theme-option').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.theme === themeId);
    });
  }

  function initThemes() {
    const list = $('themesList');
    list.innerHTML = D.themes.map((t) => `
      <button type="button" class="theme-option ${t.id === state.theme ? 'active' : ''}" data-theme="${t.id}">
        <span class="theme-swatch" style="background:${t.bg};border-color:${t.swatch}"></span>
        <span>${t.name}</span>
      </button>
    `).join('');
    list.addEventListener('click', (e) => {
      const btn = e.target.closest('.theme-option');
      if (!btn) return;
      applyTheme(btn.dataset.theme);
      $('themeModal').hidden = true;
      toast('تم تغيير الألوان');
    });
    $('themeBtn').addEventListener('click', () => { $('themeModal').hidden = false; });
    $('themeModalClose').addEventListener('click', () => { $('themeModal').hidden = true; });
    $('themeModal').addEventListener('click', (e) => {
      if (e.target === $('themeModal')) $('themeModal').hidden = true;
    });
    applyTheme(state.theme);
  }

  // ─── Navigation ───
  function openView(viewId, updateHash = true) {
    state.view = viewId;
    $('view-home').hidden = viewId !== 'home';
    SECTIONS.forEach((s) => {
      const el = $('view-' + s.id);
      if (el) el.hidden = s.id !== viewId;
    });
    const nav = $('sectionNav');
    if (viewId === 'home') {
      nav.hidden = true;
    } else {
      nav.hidden = false;
      const meta = SECTIONS.find((s) => s.id === viewId);
      $('activeSectionTitle').textContent = meta ? meta.label : '';
      document.querySelectorAll('.nav-pill').forEach((p) => {
        p.classList.toggle('active', p.dataset.view === viewId);
      });
    }
    if (updateHash) {
      history.replaceState(null, '', viewId === 'home' ? '#' : '#' + viewId);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function initNavigation() {
    $('pillSwitcher').innerHTML = SECTIONS.map((s) =>
      `<button type="button" class="nav-pill" data-view="${s.id}">${s.label}</button>`
    ).join('');
    $('pillSwitcher').addEventListener('click', (e) => {
      const btn = e.target.closest('.nav-pill');
      if (btn) openView(btn.dataset.view);
    });
    document.querySelectorAll('[data-open]').forEach((btn) => {
      btn.addEventListener('click', () => openView(btn.dataset.open));
    });
    $('navHomeBtn').addEventListener('click', () => openView('home'));
    $('brandHome').addEventListener('click', () => openView('home'));
    $('brandHome').addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') openView('home');
    });
    $('nextPrayerBtn').addEventListener('click', () => openView('prayer'));

    // Close modals with Escape
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        $('themeModal').hidden = true;
        $('wallModal').hidden = true;
      }
    });
  }

  // ─── Clock, Date, Prayer Times ───
  function getActiveLocation() {
    if (state.cityId === 'gps' && state.customCoords) {
      return {
        name: 'موقعي الحالي',
        lat: state.customCoords.lat,
        lng: state.customCoords.lng,
        tz: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Riyadh'
      };
    }
    return D.cities.find((c) => c.id === state.cityId) || D.cities[0];
  }

  function updateClockAndPrayers() {
    const loc = getActiveLocation();
    const now = new Date();
    const times = P.calculatePrayerTimes({
      lat: loc.lat,
      lng: loc.lng,
      timeZone: loc.tz,
      method: state.method,
      asrSchool: state.asrSchool,
      date: now
    });
    const next = P.getNextPrayer(times, loc.tz);

    $('liveClock').textContent = P.formatClockArabic(now, loc.tz);
    const weekday = P.formatWeekday(now, loc.tz);
    const hijri = P.formatHijriDate(now, loc.tz);
    const greg = P.formatGregorianDate(now, loc.tz);
    $('liveDate').textContent = `${weekday} • ${hijri} • ${greg}`;
    $('npLabel').textContent = `الصلاة القادمة: ${next.label}`;
    $('npCountdown').textContent = P.formatCountdown(next.remainingSec);

    $('pnViewName').textContent = `${loc.name} — الصلاة القادمة: ${next.label} (${next.timeStr})`;
    $('pnViewTimer').textContent = P.formatCountdown(next.remainingSec);
    $('prayerMethodDesc').textContent = `طريقة ${times.method.name}: ${times.method.desc}`;

    const items = [
      { key: 'fajr', label: 'الفجر' },
      { key: 'sunrise', label: 'الشروق' },
      { key: 'dhuhr', label: 'الظهر' },
      { key: 'asr', label: 'العصر' },
      { key: 'maghrib', label: 'المغرب' },
      { key: 'isha', label: 'العشاء' }
    ];
    $('prayersGrid').innerHTML = items.map((it) => `
      <div class="prayer-tile ${it.key === next.key ? 'next' : ''}">
        <div class="pt-name">${it.label}</div>
        <div class="pt-time">${P.formatMinutesArabic(times[it.key])}</div>
      </div>
    `).join('');
  }

  function initPrayerControls() {
    const citySel = $('citySelect');
    const fillCities = () => {
      const gpsOpt = state.customCoords ? `<option value="gps">موقعي الحالي (GPS)</option>` : '';
      citySel.innerHTML = gpsOpt + D.cities.map((c) => `<option value="${c.id}">${c.name}</option>`).join('');
      citySel.value = state.cityId;
    };
    fillCities();
    citySel.addEventListener('change', () => {
      state.cityId = citySel.value;
      save('cityId', state.cityId);
      updateClockAndPrayers();
    });

    const methodSel = $('methodSelect');
    methodSel.innerHTML = Object.entries(P.METHODS).map(([k, m]) =>
      `<option value="${k}">${m.name}</option>`
    ).join('');
    methodSel.value = state.method;
    methodSel.addEventListener('change', () => {
      state.method = methodSel.value;
      save('method', state.method);
      updateClockAndPrayers();
    });

    const asrSel = $('asrSelect');
    asrSel.value = state.asrSchool;
    asrSel.addEventListener('change', () => {
      state.asrSchool = asrSel.value;
      save('asrSchool', state.asrSchool);
      updateClockAndPrayers();
    });

    $('gpsBtn').addEventListener('click', () => {
      if (!navigator.geolocation) {
        toast('المتصفح لا يدعم تحديد الموقع');
        return;
      }
      toast('جاري تحديد موقعك...');
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          state.customCoords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          state.cityId = 'gps';
          save('customCoords', state.customCoords);
          save('cityId', 'gps');
          fillCities();
          updateClockAndPrayers();
          toast('تم تحديث المواقيت حسب موقعك');
        },
        () => toast('تعذر الحصول على الموقع، اختر المدينة يدوياً')
      );
    });

    updateClockAndPrayers();
    setInterval(updateClockAndPrayers, 1000);
  }

  // ─── Waqf Rotating Dua & Tasbeeh & Share ───
  function initHomeWidgets() {
    $('waqfTitle').textContent = D.waqfTitle;
    const duaEl = $('waqfDua');
    const rotateDua = () => {
      duaEl.style.opacity = '0';
      setTimeout(() => {
        state.duaIndex = (state.duaIndex + 1) % D.waqfDuas.length;
        duaEl.textContent = D.waqfDuas[state.duaIndex];
        duaEl.style.opacity = '1';
      }, 240);
    };
    setInterval(rotateDua, 6500);
    $('waqfCard').addEventListener('click', rotateDua);
    $('waqfCard').addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') rotateDua();
    });

    const renderTasbeeh = () => {
      $('tasbeehBtn').textContent = state.tasbeeh.toLocaleString('en-US');
      $('totalTasbeehStat').textContent = state.totalTasbeeh.toLocaleString('en-US');
      $('visitsStat').textContent = state.visits.toLocaleString('en-US');
    };
    renderTasbeeh();

    $('tasbeehBtn').addEventListener('click', () => {
      state.tasbeeh += 1;
      state.totalTasbeeh += 1;
      save('tasbeeh', state.tasbeeh);
      save('totalTasbeeh', state.totalTasbeeh);
      renderTasbeeh();
      if (navigator.vibrate) navigator.vibrate(12);
    });
    $('tasbeehReset').addEventListener('click', () => {
      state.tasbeeh = 0;
      save('tasbeeh', 0);
      renderTasbeeh();
      toast('تم تصفير العداد');
    });

    $('shareWaqfBtn').addEventListener('click', async () => {
      const shareData = {
        title: 'روضةٌ | صدقة جارية',
        text: `${D.waqfTitle}\n${D.waqfDuas[0]}`,
        url: window.location.href.split('#')[0]
      };
      if (navigator.share) {
        try { await navigator.share(shareData); return; } catch {}
      }
      try {
        await navigator.clipboard.writeText(`${shareData.text}\n${shareData.url}`);
        toast('تم نسخ رابط الوقف لمشاركته');
      } catch {
        toast('انسخ رابط الصفحة من شريط العنوان لمشاركتها');
      }
    });
  }

  // ─── Quran Reader (114 Surahs + Audio + Customization) ───
  function renderAyahs(filterText = '') {
    const q = filterText.trim();
    const list = q
      ? state.currentSurahAyahs.filter((a) => a.t.includes(q))
      : state.currentSurahAyahs;
    const container = $('mushafText');
    if (!list.length) {
      container.innerHTML = '<span style="opacity:0.75;font-family:var(--font-ui);">لا توجد آيات مطابقة للبحث في هذه السورة.</span>';
      return;
    }
    container.innerHTML = list.map((a) => {
      let txt = a.t;
      // Strip repeated bismillah from ayah 1 on surahs other than 1 and 9
      if (a.n === 1 && state.surah !== 1 && state.surah !== 9 && txt.startsWith('بِسۡمِ ٱللَّهِ ٱلرَّحۡمَـٰنِ ٱلرَّحِیمِ')) {
        txt = txt.replace(/^بِسۡمِ ٱللَّهِ ٱلرَّحۡمَـٰنِ ٱلرَّحِیمِ\s*/, '');
      }
      const words = txt.trim().split(/\s+/);
      const last = words.pop() || '';
      const head = words.length ? words.join(' ') + ' ' : '';
      return `${head}<span class="ayah-end">${last}<span class="ayah-num">${a.n}</span></span>`;
    }).join(' ');
  }

  async function loadSurah(num) {
    state.surah = num;
    $('surahSelect').value = String(num);
    const meta = D.surahs.find((s) => s.n === num) || D.surahs[0];
    $('mushafSurahName').textContent = meta.name;
    $('mushafMeta').textContent = `${meta.type} • ${meta.ayahs} آية • سورة رقم ${meta.n}`;
    $('mushafBismillah').hidden = num === 1 || num === 9;
    $('prevSurahBtn').disabled = num <= 1;
    $('nextSurahBtn').disabled = num >= 114;
    $('quranSearchInput').value = '';

    // Update audio player URL
    const qa = $('quranAudio');
    qa.src = `https://cdn.islamic.network/quran/audio-surah/128/${state.reciter}/${num}.mp3`;
    const rMeta = D.reciters.find((r) => r.id === state.reciter);
    $('quranAudioLabel').textContent = `${meta.name} — ${rMeta ? rMeta.name : ''}`;

    const cacheKey = `surah_${num}`;
    const cached = load(cacheKey, null);
    if (cached && cached.length) {
      state.currentSurahAyahs = cached;
      renderAyahs();
      return;
    }

    $('mushafText').textContent = 'جاري تحميل الآيات الكريمة...';
    try {
      const res = await fetch(`https://api.alquran.cloud/v1/surah/${num}/quran-uthmani`);
      const json = await res.json();
      if (json.code === 200 && json.data && json.data.ayahs) {
        const ayahs = json.data.ayahs.map((a) => ({ n: a.numberInSurah, t: a.text }));
        state.currentSurahAyahs = ayahs;
        save(cacheKey, ayahs);
        renderAyahs();
        return;
      }
      throw new Error('bad api');
    } catch {
      const fb = D.fallbackSurahs[String(num)];
      if (fb) {
        state.currentSurahAyahs = fb.ayahs;
        renderAyahs();
      } else {
        $('mushafText').innerHTML = '<span style="font-family:var(--font-ui);font-size:1rem;">تعذر تحميل السورة الآن — تأكد من الاتصال بالإنترنت أو اختر سورة محفوظة محلياً (الفاتحة، الإخلاص، الفلق، الناس).</span>';
      }
    }
  }

  function applyQuranStyle() {
    const sheet = $('mushafSheet');
    sheet.className = `mushaf-sheet ${state.mushafBg}`;
    sheet.style.setProperty('--quran-size', `${state.quranSize}rem`);
    $('quranSizeLabel').textContent = state.quranSize.toFixed(2);
    $('mushafText').style.color = state.verseColor || '';
    document.querySelectorAll('#mushafBgChips .bg-chip').forEach((b) => {
      b.classList.toggle('active', b.dataset.bg === state.mushafBg);
    });
    document.querySelectorAll('#verseColorDots .color-dot').forEach((b) => {
      b.classList.toggle('active', b.dataset.color === state.verseColor);
    });
  }

  function initQuran() {
    if (load('quranTipHidden', false)) $('quranTip').hidden = true;
    $('quranTipDismiss').addEventListener('click', () => {
      $('quranTip').hidden = true;
      save('quranTipHidden', true);
    });

    $('quranToggleOpts').addEventListener('click', () => {
      $('quranOptions').hidden = !$('quranOptions').hidden;
    });

    $('surahSelect').innerHTML = D.surahs.map((s) =>
      `<option value="${s.n}">${s.n}. ${s.name} (${s.ayahs})</option>`
    ).join('');
    $('surahSelect').addEventListener('change', () => loadSurah(Number($('surahSelect').value)));

    $('reciterSelect').innerHTML = D.reciters.map((r) =>
      `<option value="${r.id}">${r.name}</option>`
    ).join('');
    $('reciterSelect').value = state.reciter;
    $('reciterSelect').addEventListener('change', () => {
      state.reciter = $('reciterSelect').value;
      save('reciter', state.reciter);
      loadSurah(state.surah);
    });

    $('quranAudio').addEventListener('play', () => stopOtherMedia('quran'));

    $('quranBookmarkBtn').addEventListener('click', () => {
      save('lastSurah', state.surah);
      toast('تم حفظ السورة كآخر موضع للقراءة');
    });

    $('prevSurahBtn').addEventListener('click', () => {
      if (state.surah > 1) loadSurah(state.surah - 1);
    });
    $('nextSurahBtn').addEventListener('click', () => {
      if (state.surah < 114) loadSurah(state.surah + 1);
    });
    $('quranSearchInput').addEventListener('input', (e) => renderAyahs(e.target.value));

    const bgs = [
      { id: 'mushaf-black', label: 'أسود' },
      { id: 'mushaf-cream', label: 'كريمي' },
      { id: 'mushaf-soft', label: 'داكن مريح' },
      { id: 'mushaf-white', label: 'أبيض' }
    ];
    $('mushafBgChips').innerHTML = bgs.map((b) =>
      `<button type="button" class="bg-chip" data-bg="${b.id}">${b.label}</button>`
    ).join('');
    $('mushafBgChips').addEventListener('click', (e) => {
      const btn = e.target.closest('.bg-chip');
      if (!btn) return;
      state.mushafBg = btn.dataset.bg;
      if (state.mushafBg === 'mushaf-cream' || state.mushafBg === 'mushaf-white') {
        state.verseColor = '';
      }
      save('mushafBg', state.mushafBg);
      save('verseColor', state.verseColor);
      applyQuranStyle();
    });

    const colors = ['', '#f6f2e8', '#e8c97a', '#a8e6cf', '#a7d8ff', '#3e2c1c', '#111111'];
    $('verseColorDots').innerHTML = colors.map((c) =>
      `<button type="button" class="color-dot" data-color="${c}" title="${c ? 'لون ' + c : 'تلقائي'}" style="background:${c || 'linear-gradient(135deg,#fff,#333)'}"></button>`
    ).join('');
    $('verseColorDots').addEventListener('click', (e) => {
      const btn = e.target.closest('.color-dot');
      if (!btn) return;
      state.verseColor = btn.dataset.color;
      save('verseColor', state.verseColor);
      applyQuranStyle();
    });

    $('fontDecBtn').addEventListener('click', () => {
      state.quranSize = Math.max(1.15, +(state.quranSize - 0.1).toFixed(2));
      save('quranSize', state.quranSize);
      applyQuranStyle();
    });
    $('fontIncBtn').addEventListener('click', () => {
      state.quranSize = Math.min(2.4, +(state.quranSize + 0.1).toFixed(2));
      save('quranSize', state.quranSize);
      applyQuranStyle();
    });

    applyQuranStyle();
    loadSurah(state.surah);
  }

  // ─── Adhkar Section ───
  function renderAdhkar() {
    $('adhkarCatsGrid').innerHTML = D.adhkarCategories.map((c) => `
      <button type="button" class="adhkar-cat-card ${c.id === state.adhkarCat ? 'active' : ''}" data-cat="${c.id}">
        <div class="cat-title">${c.title}</div>
        <div class="cat-meta">${c.items.length} أذكار • ${c.subtitle}</div>
      </button>
    `).join('');

    const cat = D.adhkarCategories.find((c) => c.id === state.adhkarCat) || D.adhkarCategories[0];
    $('adhkarList').innerHTML = cat.items.map((item, idx) => {
      const key = `${cat.id}_${idx}`;
      const rem = state.adhkarCounts[key] !== undefined ? state.adhkarCounts[key] : item.count;
      const done = rem <= 0;
      return `
        <article class="dhikr-card ${done ? 'done' : ''}">
          <div class="dhikr-text">${item.text}</div>
          <div class="dhikr-note">${item.note}</div>
          <div class="dhikr-actions">
            <button type="button" class="dhikr-count-btn" data-key="${key}" data-max="${item.count}">
              ${done ? '✓ اكتمل' : `المتبقي: ${rem} من ${item.count}`}
            </button>
            <button type="button" class="btn-secondary" data-speak="${idx}">▶ استماع</button>
          </div>
        </article>
      `;
    }).join('');
  }

  function initAdhkar() {
    renderAdhkar();
    $('adhkarCatsGrid').addEventListener('click', (e) => {
      const btn = e.target.closest('.adhkar-cat-card');
      if (!btn) return;
      state.adhkarCat = btn.dataset.cat;
      renderAdhkar();
    });
    $('adhkarList').addEventListener('click', (e) => {
      const countBtn = e.target.closest('.dhikr-count-btn');
      if (countBtn) {
        const key = countBtn.dataset.key;
        const max = Number(countBtn.dataset.max);
        const cur = state.adhkarCounts[key] !== undefined ? state.adhkarCounts[key] : max;
        if (cur > 0) {
          state.adhkarCounts[key] = cur - 1;
          if (navigator.vibrate) navigator.vibrate(10);
          renderAdhkar();
        }
        return;
      }
      const speakBtn = e.target.closest('[data-speak]');
      if (speakBtn) {
        const cat = D.adhkarCategories.find((c) => c.id === state.adhkarCat);
        const item = cat && cat.items[Number(speakBtn.dataset.speak)];
        if (!item) return;
        if (!('speechSynthesis' in window)) {
          toast('المتصفح لا يدعم القراءة الصوتية');
          return;
        }
        stopOtherMedia('tts');
        const u = new SpeechSynthesisUtterance(item.text.replace(/[﴿﴾۝]/g, ' '));
        u.lang = 'ar-SA';
        u.rate = 0.88;
        window.speechSynthesis.speak(u);
        toast('جاري قراءة الذكر صوتياً');
      }
    });
    $('resetAdhkarBtn').addEventListener('click', () => {
      state.adhkarCounts = {};
      renderAdhkar();
      toast('تمت إعادة جميع عدادات الأذكار');
    });
  }

  // ─── Hadith Section ───
  function renderHadiths() {
    $('hadithTabs').innerHTML = D.hadithCategories.map((c) =>
      `<button type="button" class="nav-pill ${c.id === state.hadithCat ? 'active' : ''}" data-hcat="${c.id}">${c.title} (${c.items.length})</button>`
    ).join('');
    const q = $('hadithSearch').value.trim();
    const cat = D.hadithCategories.find((c) => c.id === state.hadithCat) || D.hadithCategories[0];
    const items = q
      ? D.hadithCategories.flatMap((c) => c.items.filter((i) => i.text.includes(q) || i.source.includes(q)))
      : cat.items;

    if (!items.length) {
      $('hadithList').innerHTML = '<div class="hadith-card" style="text-align:center;color:var(--text-muted);">لا توجد أحاديث مطابقة للبحث.</div>';
      return;
    }
    $('hadithList').innerHTML = items.map((h, i) => `
      <article class="hadith-card">
        <div class="hadith-text">${h.text}</div>
        <div class="hadith-footer">
          <span>${h.source}</span>
          <button type="button" class="btn-secondary" data-copy-hadith="${i}" style="padding:5px 14px;font-size:0.82rem;">نسخ الحديث</button>
        </div>
      </article>
    `).join('');

    $('hadithList').onclick = async (e) => {
      const btn = e.target.closest('[data-copy-hadith]');
      if (!btn) return;
      const h = items[Number(btn.dataset.copyHadith)];
      if (!h) return;
      try {
        await navigator.clipboard.writeText(`${h.text} (${h.source})`);
        toast('تم نسخ الحديث النبوي');
      } catch {
        toast('تعذر النسخ تلقائياً');
      }
    };
  }

  function initHadith() {
    renderHadiths();
    $('hadithTabs').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-hcat]');
      if (!btn) return;
      state.hadithCat = btn.dataset.hcat;
      $('hadithSearch').value = '';
      renderHadiths();
    });
    $('hadithSearch').addEventListener('input', renderHadiths);
  }

  // ─── Radio Section (6 verified stations) ───
  function stopRadio() {
    const audio = $('radioAudio');
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    state.radioId = null;
    $('radioEq').classList.remove('playing');
    $('radioNowStatus').textContent = 'متوقف';
    $('radioStopBtn').disabled = true;
    document.querySelectorAll('.radio-card').forEach((c) => c.classList.remove('playing'));
  }

  function playRadio(radio) {
    stopOtherMedia('radio');
    const audio = $('radioAudio');
    state.radioId = radio.id;
    $('radioNowTitle').textContent = radio.name;
    $('radioNowStatus').textContent = 'جاري الاتصال بالبث...';
    $('radioStopBtn').disabled = false;
    document.querySelectorAll('.radio-card').forEach((c) => {
      c.classList.toggle('playing', c.dataset.radio === radio.id);
    });
    audio.src = radio.url;
    audio.play().then(() => {
      $('radioEq').classList.add('playing');
      $('radioNowStatus').textContent = 'يبث الآن مباشرة';
    }).catch(() => {
      $('radioEq').classList.remove('playing');
      $('radioNowStatus').textContent = 'تعذر تشغيل البث — اضغط مرة أخرى للمحاولة';
    });
  }

  function initRadio() {
    $('radioGrid').innerHTML = D.radios.map((r) => `
      <button type="button" class="radio-card" data-radio="${r.id}">
        <div class="radio-name">${r.name}</div>
        <div class="radio-desc">${r.desc}</div>
        <div class="live-badge"><span class="live-dot"></span>بث مباشر</div>
      </button>
    `).join('');
    $('radioGrid').addEventListener('click', (e) => {
      const card = e.target.closest('.radio-card');
      if (!card) return;
      const radio = D.radios.find((r) => r.id === card.dataset.radio);
      if (radio) playRadio(radio);
    });
    $('radioQuickPlay').addEventListener('click', () => {
      const radio = D.radios.find((r) => r.id === state.radioId) || D.radios[0];
      playRadio(radio);
    });
    $('radioStopBtn').addEventListener('click', stopRadio);
  }

  // ─── Live Haram TV (Makkah & Madinah HLS + poster fix) ───
  function stopTV() {
    const video = $('tvVideo');
    if (state.hls) {
      state.hls.destroy();
      state.hls = null;
    }
    video.pause();
    video.controls = false;
    video.removeAttribute('src');
    video.load();
    $('tvOverlay').classList.remove('hidden');
    $('tvStopBtn').disabled = true;
  }

  function playTV(channelId = state.liveChannelId) {
    stopOtherMedia('tv');
    const ch = D.liveChannels.find((c) => c.id === channelId) || D.liveChannels[0];
    state.liveChannelId = ch.id;
    $('tvStatusTitle').textContent = ch.name;
    $('tvStatusSub').textContent = ch.location;
    $('tvOverlayCaption').textContent = ch.name;
    $('tvStopBtn').disabled = false;
    $('tvOverlay').classList.add('hidden');
    document.querySelectorAll('#channelTabs .nav-pill').forEach((b) => {
      b.classList.toggle('active', b.dataset.ch === ch.id);
    });

    const video = $('tvVideo');
    video.controls = true;
    if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = ch.url;
      video.play().catch(() => toast('اضغط زر التشغيل على الفيديو لبدء البث'));
    } else if (window.Hls && window.Hls.isSupported()) {
      state.hls = new window.Hls();
      state.hls.loadSource(ch.url);
      state.hls.attachMedia(video);
      state.hls.on(window.Hls.Events.MANIFEST_PARSED, () => {
        video.play().catch(() => {});
      });
      state.hls.on(window.Hls.Events.ERROR, (_, data) => {
        if (data.fatal) {
          $('tvStatusSub').textContent = 'تعذر الاتصال بالبث حالياً — حاول مجدداً بعد لحظات';
          stopTV();
        }
      });
    } else {
      video.src = ch.url;
      toast('المتصفح قد يحتاج دعم HLS لتشغيل البث');
    }
  }

  function initLiveTV() {
    $('channelTabs').innerHTML = D.liveChannels.map((c, i) =>
      `<button type="button" class="nav-pill ${i === 0 ? 'active' : ''}" data-ch="${c.id}" style="padding:10px 14px;text-align:center;">${c.name}</button>`
    ).join('');
    $('channelTabs').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-ch]');
      if (!btn) return;
      const ch = D.liveChannels.find((c) => c.id === btn.dataset.ch);
      if (ch) {
        state.liveChannelId = ch.id;
        $('tvStatusTitle').textContent = ch.name;
        $('tvStatusSub').textContent = ch.location;
        $('tvOverlayCaption').textContent = ch.name;
        document.querySelectorAll('#channelTabs .nav-pill').forEach((b) => {
          b.classList.toggle('active', b.dataset.ch === ch.id);
        });
        if (!$('tvStopBtn').disabled) playTV(ch.id);
      }
    });
    $('tvPlayBtn').addEventListener('click', () => playTV());
    $('tvOverlayPlay').addEventListener('click', () => playTV());
    $('tvStopBtn').addEventListener('click', stopTV);
  }

  // ─── Ruqyah Section (10 verified MP3 tracks) ───
  function fmtTime(sec) {
    if (!Number.isFinite(sec)) return '0:00';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${String(s).padStart(2, '0')}`;
  }

  function stopRuqyah() {
    const a = $('ruqyahAudio');
    a.pause();
    a.currentTime = 0;
    state.ruqyahId = null;
    $('ruqyahStopBtn').disabled = true;
    $('ruqyahSeek').value = '0';
    $('ruqyahTime').textContent = '0:00 / 0:00';
    document.querySelectorAll('.ruqyah-item').forEach((el) => el.classList.remove('playing'));
  }

  function initRuqyah() {
    const audio = $('ruqyahAudio');
    $('ruqyahGrid').innerHTML = D.ruqyahTracks.map((t) => `
      <button type="button" class="ruqyah-item" data-rq="${t.id}">
        <div>
          <div class="ruqyah-title">${t.title}</div>
          <div class="ruqyah-reciter">${t.reciter}</div>
        </div>
        <span style="color:var(--accent-strong);font-size:1.1rem;">▶</span>
      </button>
    `).join('');

    $('ruqyahGrid').addEventListener('click', (e) => {
      const btn = e.target.closest('.ruqyah-item');
      if (!btn) return;
      const track = D.ruqyahTracks.find((t) => t.id === btn.dataset.rq);
      if (!track) return;
      stopOtherMedia('ruqyah');
      state.ruqyahId = track.id;
      $('ruqyahNowTitle').textContent = track.title;
      $('ruqyahNowReciter').textContent = track.reciter;
      $('ruqyahStopBtn').disabled = false;
      document.querySelectorAll('.ruqyah-item').forEach((el) => {
        el.classList.toggle('playing', el.dataset.rq === track.id);
      });
      audio.src = track.url;
      audio.loop = state.ruqyahLoop;
      audio.play().catch(() => toast('تعذر تشغيل التلاوة الآن'));
    });

    audio.addEventListener('timeupdate', () => {
      if (!audio.duration) return;
      $('ruqyahSeek').value = String((audio.currentTime / audio.duration) * 100);
      $('ruqyahTime').textContent = `${fmtTime(audio.currentTime)} / ${fmtTime(audio.duration)}`;
    });
    $('ruqyahSeek').addEventListener('input', () => {
      if (audio.duration) audio.currentTime = (Number($('ruqyahSeek').value) / 100) * audio.duration;
    });
    $('ruqyahStopBtn').addEventListener('click', stopRuqyah);
    $('ruqyahLoopBtn').addEventListener('click', () => {
      state.ruqyahLoop = !state.ruqyahLoop;
      audio.loop = state.ruqyahLoop;
      $('ruqyahLoopBtn').style.borderColor = state.ruqyahLoop ? 'var(--accent)' : '';
      toast(state.ruqyahLoop ? 'تم تفعيل التكرار' : 'تم إيقاف التكرار');
    });
  }

  // ─── Wallpapers Gallery & Lightbox (6 balanced items) ───
  function initWallpapers() {
    $('wallsGrid').innerHTML = D.wallpapers.map((w) => `
      <button type="button" class="wall-card" data-wall="${w.id}">
        <img src="${w.src}" alt="${w.title}" loading="lazy">
        <div class="wall-caption">${w.title}</div>
      </button>
    `).join('');

    $('wallsGrid').addEventListener('click', (e) => {
      const card = e.target.closest('.wall-card');
      if (!card) return;
      const w = D.wallpapers.find((x) => x.id === card.dataset.wall);
      if (!w) return;
      $('wallModalTitle').textContent = w.title;
      $('wallModalImg').src = w.src;
      $('wallModalImg').alt = w.title;
      $('wallDownloadBtn').href = w.src;
      $('wallDownloadBtn').download = `${w.id}-rawdah.jpg`;
      $('wallModal').hidden = false;
    });

    const close = () => { $('wallModal').hidden = true; };
    $('wallModalClose').addEventListener('click', close);
    $('wallModalClose2').addEventListener('click', close);
    $('wallModal').addEventListener('click', (e) => {
      if (e.target === $('wallModal')) close();
    });
  }

  // ─── Init App ───
  initThemes();
  initNavigation();
  initHomeWidgets();
  initPrayerControls();
  initQuran();
  initAdhkar();
  initHadith();
  initRadio();
  initLiveTV();
  initRuqyah();
  initWallpapers();

  // Deep link support (#quran, #prayer, etc.)
  const hash = location.hash.replace('#', '');
  if (SECTIONS.some((s) => s.id === hash)) openView(hash, false);

  // Register Service Worker for offline PWA support
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    });
  }
})();
