#!/usr/bin/env node
/* فحص محلي لموقع روضة: ملفات، روابط داخلية، JS/JSON، روابط قديمة.
   التشغيل: node tests/check-site.mjs */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
let failures = 0, checks = 0;
function ok(cond, label) {
  checks++;
  if (cond) console.log("✓ " + label);
  else { failures++; console.error("✗ " + label); }
}
function read(rel) { return readFileSync(join(root, rel), "utf8"); }

/* ملفات أساسية */
for (const f of ["index.html", "sw.js", "manifest.webmanifest", "robots.txt", "sitemap.xml",
  "assets/css/side.css", "assets/css/complete.css", "assets/js/enhancements.js",
  "assets/js/rawda-plus.js", "assets/js/complete-v11.js", "assets/js/side-features.js",
  "assets/js/qrcode-generator.js", "assets/js/qrcode-utf8.js", "og.jpg", "rawda.apk"]) {
  ok(existsSync(join(root, f)) && statSync(join(root, f)).size > 0, "موجود: " + f);
}

/* JSON */
for (const f of readdirSync(join(root, "assets/data")).filter((x) => x.endsWith(".json"))) {
  try { JSON.parse(read("assets/data/" + f)); ok(true, "JSON سليم: assets/data/" + f); }
  catch (e) { ok(false, "JSON سليم: assets/data/" + f + " — " + e.message); }
}
try { JSON.parse(read("manifest.webmanifest")); ok(true, "JSON سليم: manifest.webmanifest"); }
catch (e) { ok(false, "JSON سليم: manifest.webmanifest — " + e.message); }

/* صياغة JS */
for (const f of ["sw.js", ...readdirSync(join(root, "assets/js")).filter((x) => x.endsWith(".js")).map((x) => "assets/js/" + x)]) {
  try { new vm.Script(read(f), { filename: f }); ok(true, "JS سليم: " + f); }
  catch (e) { ok(false, "JS سليم: " + f + " — " + e.message); }
}

/* روابط داخلية في index.html وCSS */
function localRefs(text) {
  const refs = new Set();
  for (const m of text.matchAll(/(?:src|href)\s*=\s*["']([^"']+)["']/gi)) refs.add(m[1]);
  for (const m of text.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/gi)) refs.add(m[1]);
  return [...refs].filter((r) =>
    r && !/[\[\]()+]/.test(r) && (/\//.test(r) || /\.[a-z0-9]{2,5}(?:[?#]|$)/i.test(r)) &&
    !/^(https?:|mailto:|tel:|data:|blob:|javascript:|#|\/\/)/i.test(r));
}
let missing = [];
for (const f of ["index.html", "assets/css/side.css", "assets/css/complete.css"]) {
  for (const ref of localRefs(read(f))) {
    const clean = decodeURIComponent(ref.split(/[?#]/)[0]).replace(/^\.\//, "").replace(/^\//, "");
    if (!clean) continue;
    const target = f.startsWith("assets/css/") && !clean.startsWith("assets/")
      ? join(root, "assets/css", clean) : join(root, clean);
    if (!existsSync(target)) missing.push(f + " → " + ref);
  }
}
ok(missing.length === 0, "كل الروابط الداخلية موجودة" + (missing.length ? " — مفقود: " + missing.slice(0, 10).join("، ") : ""));

/* لا روابط قديمة */
const oldLinks = ["aa.apps.grok.bot", "rowdatest.apps.grok.bot", "majednasser1-jpg", "is.gd/IhqNIg"];
for (const f of ["index.html", "sw.js", "manifest.webmanifest", "robots.txt", "sitemap.xml",
  "assets/js/enhancements.js", "assets/js/rawda-plus.js", "assets/js/complete-v11.js", "assets/js/side-features.js"]) {
  const text = read(f);
  const found = oldLinks.filter((x) => text.includes(x));
  ok(found.length === 0, "لا روابط قديمة في " + f + (found.length ? " — " + found.join("، ") : ""));
}

/* عناصر وميزات أساسية */
const index = read("index.html"), plus = read("assets/js/rawda-plus.js"), sw = read("sw.js");
for (const id of ["voiceAudio", "radioAudio", "longAudio", "tvVideo", "panel-prayer", "panel-home"]) {
  ok(index.includes('id="' + id + '"'), "عنصر موجود: #" + id);
}
ok(index.includes("assets/js/rawda-plus.js"), "rawda-plus.js محمّل في index.html");
ok(sw.includes("rawda-plus.js"), "rawda-plus.js في تخزين Service Worker");
ok(plus.includes("rawda-audio-resume-v1"), "استئناف الصوت محليًا موجود");
ok(plus.includes("Notification.requestPermission"), "طلب إذن التنبيهات عند الضغط فقط");
ok(!/requestPermission\(\)/.test(plus.replace(/Notification\.requestPermission/g, "")), "لا طلب إذن إضافي");
ok(plus.includes("rawda-local-stats-v1"), "إحصاءات محلية موجودة");
ok(!/fetch\(|XMLHttpRequest|sendBeacon/.test(plus), "لا إرسال خارجي من rawda-plus.js");

/* خلفيات ومصغّرات */
const walls = readdirSync(join(root, "assets/wallpapers")).filter((x) => /^dua-\d{3}\.jpg$/.test(x));
const thumbs = existsSync(join(root, "assets/wallpapers/thumbs"))
  ? readdirSync(join(root, "assets/wallpapers/thumbs")).filter((x) => /^dua-\d{3}\.jpg$/.test(x)) : [];
ok(walls.length === 100, "الخلفيات الأصلية 100 (وجدنا " + walls.length + ")");
ok(thumbs.length === 100, "مصغّرات الخلفيات 100 (وجدنا " + thumbs.length + ")");

console.log("\n" + (failures ? "فشل " + failures + " من " + checks + " فحصًا" : "نجحت كل الفحوصات (" + checks + ")"));
process.exit(failures ? 1 : 0);
