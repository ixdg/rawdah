/**
 * Astronomical Prayer Times Calculator (Offline, zero dependencies)
 * Supports Umm al-Qura (default), MWL, Egyptian, ISNA, Karachi, and Shafi'i/Hanafi Asr.
 */
(function (global) {
  'use strict';

  const METHODS = {
    ummAlQura: { name: 'أم القرى', fajr: 18.5, isha: null, ishaMin: 90, desc: 'الفجر 18.5° والعشاء بعد المغرب بـ 90 دقيقة' },
    mwl:       { name: 'رابطة العالم الإسلامي', fajr: 18, isha: 17, ishaMin: null, desc: 'الفجر 18° والعشاء 17°' },
    egypt:     { name: 'الهيئة المصرية العامة', fajr: 19.5, isha: 17.5, ishaMin: null, desc: 'الفجر 19.5° والعشاء 17.5°' },
    isna:      { name: 'ISNA', fajr: 15, isha: 15, ishaMin: null, desc: 'الفجر 15° والعشاء 15°' },
    karachi:   { name: 'جامعة كراتشي', fajr: 18, isha: 18, ishaMin: null, desc: 'الفجر 18° والعشاء 18°' }
  };

  const dtr = (d) => (d * Math.PI) / 180;
  const rtd = (r) => (r * 180) / Math.PI;
  const fixAngle = (a) => a - 360 * Math.floor(a / 360);
  const fixHour = (h) => h - 24 * Math.floor(h / 24);

  function julianDate(year, month, day) {
    if (month <= 2) {
      year -= 1;
      month += 12;
    }
    const A = Math.floor(year / 100);
    const B = 2 - A + Math.floor(A / 4);
    return Math.floor(365.25 * (year + 4716)) + Math.floor(30.6001 * (month + 1)) + day + B - 1524.5;
  }

  function sunPosition(jd) {
    const D = jd - 2451545.0;
    const g = fixAngle(357.529 + 0.98560028 * D);
    const q = fixAngle(280.459 + 0.98564736 * D);
    const L = fixAngle(q + 1.915 * Math.sin(dtr(g)) + 0.020 * Math.sin(dtr(2 * g)));
    const e = 23.439 - 0.00000036 * D;
    const RA = rtd(Math.atan2(Math.cos(dtr(e)) * Math.sin(dtr(L)), Math.cos(dtr(L)))) / 15;
    const decl = rtd(Math.asin(Math.sin(dtr(e)) * Math.sin(dtr(L))));
    const eqt = q / 15 - fixHour(RA);
    return { decl, eqt };
  }

  function midDay(jd, t) {
    const eqt = sunPosition(jd + t).eqt;
    return fixHour(12 - eqt);
  }

  function sunAngleTime(jd, lat, angle, t, direction) {
    const decl = sunPosition(jd + t).decl;
    const num = -Math.sin(dtr(angle)) - Math.sin(dtr(decl)) * Math.sin(dtr(lat));
    const den = Math.cos(dtr(decl)) * Math.cos(dtr(lat));
    const ratio = num / den;
    if (ratio < -1 || ratio > 1) return NaN;
    const h = rtd(Math.acos(ratio)) / 15;
    return midDay(jd, t) + (direction === 'ccw' ? -h : h);
  }

  function asrTime(jd, lat, factor, t) {
    const decl = sunPosition(jd + t).decl;
    const angle = -rtd(Math.atan(1 / (factor + Math.tan(Math.abs(dtr(lat - decl))))));
    return sunAngleTime(jd, lat, angle, t, 'cw');
  }

  function getTimezoneOffsetHours(timeZone, date) {
    try {
      const utcDate = new Date(date.toLocaleString('en-US', { timeZone: 'UTC' }));
      const tzDate = new Date(date.toLocaleString('en-US', { timeZone }));
      return (tzDate.getTime() - utcDate.getTime()) / 3600000;
    } catch {
      return -date.getTimezoneOffset() / 60;
    }
  }

  function calculatePrayerTimes({ lat, lng, timeZone, method = 'ummAlQura', asrSchool = 'shafi', date = new Date() }) {
    const m = METHODS[method] || METHODS.ummAlQura;
    const year = date.getFullYear();
    const month = date.getMonth() + 1;
    const day = date.getDate();

    const tzOffset = timeZone ? getTimezoneOffsetHours(timeZone, date) : -date.getTimezoneOffset() / 60;
    const jd = julianDate(year, month, day) - lng / (15 * 24);
    const asrFactor = asrSchool === 'hanafi' ? 2 : 1;

    // Two-pass refinement for accuracy
    let fajr = sunAngleTime(jd, lat, m.fajr, 5 / 24, 'ccw');
    let sunrise = sunAngleTime(jd, lat, 0.833, 6 / 24, 'ccw');
    let dhuhr = midDay(jd, 12 / 24);
    let asr = asrTime(jd, lat, asrFactor, 13 / 24);
    let maghrib = sunAngleTime(jd, lat, 0.833, 18 / 24, 'cw');
    let isha = m.ishaMin != null
      ? maghrib + m.ishaMin / 60
      : sunAngleTime(jd, lat, m.isha, 19.5 / 24, 'cw');

    const adjust = (h) => (Number.isFinite(h) ? h + tzOffset - lng / 15 : NaN);

    fajr = adjust(fajr);
    sunrise = adjust(sunrise);
    dhuhr = adjust(dhuhr) + 1 / 60; // 1-minute safety precaution after zenith
    asr = adjust(asr);
    maghrib = adjust(maghrib);
    isha = adjust(isha);

    const toMinutes = (h) => {
      if (!Number.isFinite(h)) return null;
      let total = Math.round(fixHour(h) * 60);
      if (total >= 1440) total -= 1440;
      return total;
    };

    return {
      fajr: toMinutes(fajr),
      sunrise: toMinutes(sunrise),
      dhuhr: toMinutes(dhuhr),
      asr: toMinutes(asr),
      maghrib: toMinutes(maghrib),
      isha: toMinutes(isha),
      tzOffset,
      method: m
    };
  }

  function formatMinutesArabic(mins) {
    if (mins == null || !Number.isFinite(mins)) return '--:--';
    const h24 = Math.floor(mins / 60) % 24;
    const m = mins % 60;
    const suffix = h24 >= 12 ? 'م' : 'ص';
    let h12 = h24 % 12;
    if (h12 === 0) h12 = 12;
    return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
  }

  function getNowInTimeZone(timeZone, baseDate = new Date()) {
    try {
      const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone,
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false
      }).formatToParts(baseDate);
      const get = (t) => Number(parts.find((p) => p.type === t)?.value || 0);
      return {
        hours: get('hour') % 24,
        minutes: get('minute'),
        seconds: get('second'),
        totalSeconds: (get('hour') % 24) * 3600 + get('minute') * 60 + get('second')
      };
    } catch {
      return {
        hours: baseDate.getHours(),
        minutes: baseDate.getMinutes(),
        seconds: baseDate.getSeconds(),
        totalSeconds: baseDate.getHours() * 3600 + baseDate.getMinutes() * 60 + baseDate.getSeconds()
      };
    }
  }

  function getNextPrayer(times, timeZone) {
    const order = [
      { key: 'fajr', label: 'الفجر' },
      { key: 'sunrise', label: 'الشروق' },
      { key: 'dhuhr', label: 'الظهر' },
      { key: 'asr', label: 'العصر' },
      { key: 'maghrib', label: 'المغرب' },
      { key: 'isha', label: 'العشاء' }
    ];
    const now = getNowInTimeZone(timeZone);
    for (const p of order) {
      const targetSec = (times[p.key] ?? -1) * 60;
      if (targetSec > now.totalSeconds) {
        return { ...p, remainingSec: targetSec - now.totalSeconds, timeStr: formatMinutesArabic(times[p.key]) };
      }
    }
    const fajrNext = ((times.fajr ?? 0) * 60) + 86400;
    return {
      key: 'fajr',
      label: 'الفجر',
      remainingSec: fajrNext - now.totalSeconds,
      timeStr: formatMinutesArabic(times.fajr)
    };
  }

  function formatCountdown(totalSec) {
    const s = Math.max(0, Math.floor(totalSec));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  }

  function formatHijriDate(date = new Date(), timeZone = 'Asia/Riyadh') {
    try {
      return new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', {
        timeZone,
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      }).format(date);
    } catch {
      return '';
    }
  }

  function formatGregorianDate(date = new Date(), timeZone = 'Asia/Riyadh') {
    try {
      return new Intl.DateTimeFormat('ar-SA', {
        timeZone,
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      }).format(date);
    } catch {
      return date.toLocaleDateString('ar');
    }
  }

  function formatWeekday(date = new Date(), timeZone = 'Asia/Riyadh') {
    try {
      return new Intl.DateTimeFormat('ar-SA', { timeZone, weekday: 'long' }).format(date);
    } catch {
      return '';
    }
  }

  function formatClockArabic(date = new Date(), timeZone = 'Asia/Riyadh') {
    const { hours, minutes, seconds } = getNowInTimeZone(timeZone, date);
    const suffix = hours >= 12 ? 'م' : 'ص';
    let h12 = hours % 12;
    if (h12 === 0) h12 = 12;
    return `${h12}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')} ${suffix}`;
  }

  global.RawdahPrayer = {
    METHODS,
    calculatePrayerTimes,
    formatMinutesArabic,
    getNextPrayer,
    formatCountdown,
    formatHijriDate,
    formatGregorianDate,
    formatWeekday,
    formatClockArabic
  };
})(window);
