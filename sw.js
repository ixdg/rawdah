/* رَوْضَةٌ — عامل الخدمة: الهيكل الخفيف أولًا، والصوت والبيانات عند الطلب */
"use strict";

var CACHE_NAME = "rawda-github-root-v50";
var QCF_CACHE = "mishkah-qcf-v1";
var MUSHAF_IMG_CACHE = "mishkah-mushaf-img-v1";
var DATA_CACHE = "rawda-side-data-v1";
var AUDIO_CACHE = "rawda-side-audio-v1";

var PRECACHE_URLS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./og.jpg",
  "./assets/css/side.css",
  "./assets/css/complete.css",
  "./assets/js/side-features.js",
  "./assets/js/complete-v13.js",
  "./assets/js/enhancements.js",
  "./assets/data/adhkar.json",
  "./assets/data/duas.json",
  "./assets/data/hadiths.json",
  "./assets/data/ruqyah.json",
  "./assets/data/ruqyah-text.json",
  "./assets/data/surahs.json",
  "./assets/data/names.json",
  "./assets/js/qrcode-generator.js",
  "./assets/js/qrcode-utf8.js",
  "./assets/apple-touch-icon.png",
  "./assets/icon-192.png",
  "./assets/icon-512.png",
  "./assets/favicon.ico",
  "./assets/clock-bar.jpg",
  "./assets/radio/quran.jpg",
  "./assets/radio/makkah.jpg",
  "./assets/radio/madinah.jpg",
  "./assets/radio/tafseer.jpg",
  "./assets/radio/fatwa.jpg",
  "./assets/radio/seerah.jpg",
  "./assets/radio/tilawat.jpg",
  "./assets/reciters/maher.jpg",
  "./assets/reciters/alafasy.jpg",
  "./assets/fonts/ArefRuqaa-Regular.woff2",
  "./assets/fonts/ArefRuqaa-Bold.woff2",
  "./assets/fonts/ArefRuqaa-Regular-latin.woff2",
  "./assets/fonts/ArefRuqaa-Bold-latin.woff2",
  "./assets/fonts/UthmanicHafs_V22.woff2"
];

function isMp3Path(pathname) {
  return /\/assets\/audio\/.+\.mp3$/i.test(pathname) || /\.mp3$/i.test(pathname);
}

function isDataPath(pathname) {
  return pathname.indexOf("/assets/data/") !== -1;
}

function audioHeaders(extra) {
  var headers = {
    "Content-Type": "audio/mpeg",
    "Accept-Ranges": "bytes",
    "Cache-Control": "public, max-age=31536000"
  };
  if (extra) {
    Object.keys(extra).forEach(function (key) {
      headers[key] = extra[key];
    });
  }
  return headers;
}

function parseRange(rangeHeader, size) {
  if (!rangeHeader) return null;
  var match = /^bytes=(\d*)-(\d*)$/i.exec(String(rangeHeader).trim());
  if (!match) return null;
  var start, end;
  if (match[1] === "" && match[2] === "") return null;
  if (match[1] === "") {
    var suffix = parseInt(match[2], 10);
    if (!isFinite(suffix) || suffix <= 0) return { unsatisfiable: true };
    start = Math.max(size - suffix, 0);
    end = size - 1;
  } else {
    start = parseInt(match[1], 10);
    end = match[2] === "" ? size - 1 : parseInt(match[2], 10);
    if (!isFinite(start) || !isFinite(end)) return null;
  }
  if (start < 0 || end < 0 || start >= size || start > end) {
    return { unsatisfiable: true };
  }
  if (end >= size) end = size - 1;
  return { start: start, end: end };
}

function rangedAudioResponse(buffer, rangeHeader) {
  var size = buffer.byteLength;
  var parsed = parseRange(rangeHeader, size);
  if (!parsed) {
    return new Response(buffer, {
      status: 200,
      statusText: "OK",
      headers: audioHeaders({ "Content-Length": String(size) })
    });
  }
  if (parsed.unsatisfiable) {
    return new Response(null, {
      status: 416,
      statusText: "Range Not Satisfiable",
      headers: audioHeaders({ "Content-Range": "bytes */" + size })
    });
  }
  var sliced = buffer.slice(parsed.start, parsed.end + 1);
  return new Response(sliced, {
    status: 206,
    statusText: "Partial Content",
    headers: audioHeaders({
      "Content-Length": String(sliced.byteLength),
      "Content-Range": "bytes " + parsed.start + "-" + parsed.end + "/" + size
    })
  });
}

async function putInCache(cache, key, response) {
  if (!response || !response.ok) return;
  await cache.put(key, response.clone());
}

async function getFullMp3(request) {
  var url = new URL(request.url);
  var key = url.pathname;
  var cache = await caches.open(AUDIO_CACHE);
  var cached = await cache.match(key);
  if (cached) return cached;
  var networkResponse = await fetch(key, { cache: "reload" });
  if (networkResponse && networkResponse.ok) {
    await putInCache(cache, key, networkResponse);
    cached = await cache.match(key);
    if (cached) return cached;
  }
  return networkResponse;
}

async function handleMp3(request) {
  var rangeHeader = request.headers.get("Range");
  try {
    var full = await getFullMp3(request);
    if (!full) return new Response("", { status: 504, statusText: "Offline" });
    if (!full.ok && full.status !== 200) return full;
    var buffer = await full.arrayBuffer();
    return rangedAudioResponse(buffer, rangeHeader);
  } catch (err) {
    var cache = await caches.open(AUDIO_CACHE);
    var cached = await cache.match(new URL(request.url).pathname);
    if (cached) {
      var cachedBuffer = await cached.arrayBuffer();
      return rangedAudioResponse(cachedBuffer, rangeHeader);
    }
    return new Response("", { status: 504, statusText: "Offline" });
  }
}

async function handleNavigate(request) {
  var cache = await caches.open(CACHE_NAME);
  try {
    var networkResponse = await fetch(request);
    if (networkResponse && networkResponse.ok) {
      await putInCache(cache, "./index.html", networkResponse);
      await putInCache(cache, "./", networkResponse);
    }
    return networkResponse;
  } catch (err) {
    var cached = (await cache.match("./index.html")) || (await cache.match("./"));
    if (cached) return cached;
    return new Response("التطبيق غير متاح بدون نت حتى يكتمل التحميل الأول.", {
      status: 503,
      headers: { "Content-Type": "text/plain; charset=utf-8" }
    });
  }
}

async function handleOnDemand(request, cacheName) {
  var url = new URL(request.url);
  var cache = await caches.open(cacheName);
  var cached = (await cache.match(url.pathname)) || (await cache.match(request));
  if (cached) return cached;
  try {
    var networkResponse = await fetch(request);
    if (networkResponse && networkResponse.ok && request.method === "GET") {
      await putInCache(cache, url.pathname, networkResponse);
    }
    return networkResponse;
  } catch (err) {
    if (cached) return cached;
    return new Response("", { status: 504, statusText: "Offline" });
  }
}

async function handleSameOrigin(request) {
  var url = new URL(request.url);
  var cache = await caches.open(CACHE_NAME);
  var key = url.pathname;
  var cached = (await cache.match(key)) || (await cache.match(request));
  if (/\.(js|css|html)$/.test(url.pathname)) {
    try {
      var fresh = await fetch(request, { cache: "no-cache" });
      if (fresh && fresh.ok) await putInCache(cache, key, fresh);
      return fresh;
    } catch (err) { if (cached) return cached; throw err; }
  }
  if (cached) return cached;
  try {
    var networkResponse = await fetch(request);
    if (networkResponse && networkResponse.ok && request.method === "GET") {
      await putInCache(cache, key, networkResponse);
    }
    return networkResponse;
  } catch (err) {
    if (cached) return cached;
    return new Response("", { status: 504, statusText: "Offline" });
  }
}

function shouldCacheExternal(request) {
  var dest = request.destination;
  return dest === "style" || dest === "font" || dest === "script";
}

function isMushafImageRequest(url) {
  if (url.hostname === "cdn.jsdelivr.net" && /^\/gh\/NextTokens\/quransvg@main\/mushaf-v4\/page-\d{3}\.svg$/.test(url.pathname)) {
    return true;
  }
  if (url.hostname === "raw.githubusercontent.com" && /^\/NextTokens\/quransvg\/main\/mushaf-v4\/page-\d{3}\.svg$/.test(url.pathname)) {
    return true;
  }
  if (url.hostname === "files.quran.app" && /^\/hafs\/madani\/width_\d+\/page\d+\.png$/.test(url.pathname)) {
    return true;
  }
  return false;
}

function isQcfRequest(url) {
  if (url.hostname === "api.quran.com" && url.pathname.indexOf("/api/v4/verses/by_page/") === 0) {
    return true;
  }
  if (
    (url.hostname === "verses.quran.foundation" || url.hostname === "static.qurancdn.com") &&
    /\/fonts\/quran\/hafs\/v2\/woff2\/p\d+\.woff2$/.test(url.pathname)
  ) {
    return true;
  }
  return false;
}

async function handleExternal(request) {
  var url = new URL(request.url);
  if (isMushafImageRequest(url)) {
    return handleOnDemand(request, MUSHAF_IMG_CACHE);
  }
  if (isQcfRequest(url)) {
    return handleOnDemand(request, QCF_CACHE);
  }
  if (!shouldCacheExternal(request)) {
    try { return await fetch(request); }
    catch (err) {
      var cached = await caches.match(request);
      if (cached) return cached;
      return new Response("", { status: 504, statusText: "Offline" });
    }
  }
  return handleSameOrigin(request);
}

async function precacheAll() {
  var cache = await caches.open(CACHE_NAME);
  for (var i = 0; i < PRECACHE_URLS.length; i++) {
    var url = PRECACHE_URLS[i];
    var existing = await cache.match(url);
    if (existing) continue;
    try {
      var response = await fetch(url, { cache: "reload" });
      if (response && response.ok) await cache.put(url, response);
    } catch (err) {}
  }
}

self.addEventListener("install", function (event) {
  event.waitUntil(precacheAll().then(function () { return self.skipWaiting(); }));
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        if (key !== CACHE_NAME && key !== QCF_CACHE && key !== MUSHAF_IMG_CACHE && key !== DATA_CACHE && key !== AUDIO_CACHE && key !== "rawda-offline-surah-v1") {
          return caches.delete(key);
        }
        return Promise.resolve();
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("message", function (event) {
  if (!event.data) return;
  if (event.data.type === "SKIP_WAITING") self.skipWaiting();
  if (event.data.type === "GET_CACHE_STATUS") {
    event.waitUntil(
      caches.open(CACHE_NAME).then(function (cache) {
        return cache.keys();
      }).then(function (keys) {
        var payload = { type: "CACHE_STATUS", cache: CACHE_NAME, total: keys.length, mp3: 0, expectedMp3: 0 };
        if (event.ports && event.ports[0]) event.ports[0].postMessage(payload);
        else if (event.source) event.source.postMessage(payload);
      })
    );
  }
});

self.addEventListener("fetch", function (event) {
  var request = event.request;
  if (request.method !== "GET") return;
  var url;
  try { url = new URL(request.url); } catch (err) { return; }
  if (url.origin !== self.location.origin) {
    event.respondWith(handleExternal(request));
    return;
  }
  if (url.pathname.indexOf("/api/") !== -1) return;
  if (/\/rawda\.apk$/.test(url.pathname)) return;
  if (isMp3Path(url.pathname)) {
    event.respondWith(handleMp3(request));
    return;
  }
  if (isDataPath(url.pathname)) {
    event.respondWith(handleOnDemand(request, DATA_CACHE));
    return;
  }
  if (request.mode === "navigate") {
    event.respondWith(handleNavigate(request));
    return;
  }
  event.respondWith(handleSameOrigin(request));
});
