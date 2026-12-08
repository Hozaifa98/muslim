/*
    مسلم — service worker للعمل دون اتصال.

    كل ما يحتاجه التطبيق ليُفتح ويُستخدم دون إنترنت محفوظ هنا مسبقًا:
    الصفحة، والأنماط، والبرنامج، والخطوط، والأيقونات، وكل ملفات المحتوى
    (١١٤ سورة، و١١٤ تفسيرًا، والحديث، والأذكار).

    VERSION: ارفعه في كل مرة يتغيّر فيها المحتوى المحفوظ (خصوصًا ملفات
    assets/data/) حتى تُستبدل النسخة القديمة عند أول اتصال بالشبكة.
    ملفات الواجهة (index.html وapp.js وapp.css) تُجلب من الشبكة أولًا،
    فالتحديث يصل لمن عنده نسخة قديمة بمجرد فتح التطبيق أو إعادة تحميله.
*/

const VERSION = 'v5-2026-12-08';
const CACHE = 'muslim-app-' + VERSION;
const SCOPE = new URL('./', self.location.href).pathname;

const PRECACHE = [
    './',
    './index.html',
    './manifest.webmanifest',
    './favicon.ico',
    './assets/app.css',
  './assets/extras.css',
  './assets/extras.js',
    './assets/app.js',
    './assets/icons/icon-192.png',
    './assets/icons/icon-512.png',
    './assets/icons/icon-512-maskable.png',
    './assets/icons/apple-touch-icon.png',
    './assets/icons/favicon-32.png',
    './assets/icons/favicon-16.png',
    './assets/fonts/amiri-700.woff2',
    './assets/fonts/amiri-quran-400.woff2',
    './assets/fonts/plex-arabic-400.woff2',
    './assets/fonts/plex-arabic-600.woff2',
    './assets/data/adhkar.json',
    './assets/data/hadith/abudawud.json',
    './assets/data/hadith/ibnmajah.json',
    './assets/data/hadith/malik.json',
    './assets/data/hadith/nasai.json',
    './assets/data/hadith/tirmidhi.json'
];

for (let i = 1; i <= 114; i++) {
    const n = String(i).padStart(3, '0');
    PRECACHE.push('./assets/data/surah/' + n + '.json', './assets/data/tafsir/' + n + '.json');
}

const isContent = (path) => path.includes('/assets/data/');
const isImmutable = (path) => path.includes('/assets/fonts/') || path.includes('/assets/icons/') || path.endsWith('.woff2');

self.addEventListener('install', (event) => {
    event.waitUntil(
        (async () => {
            const cache = await caches.open(CACHE);
            await cache.addAll(PRECACHE.map((url) => new Request(url, { cache: 'reload' })));
            await self.skipWaiting();
        })()
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        (async () => {
            const keys = await caches.keys();
            await Promise.all(
                keys.filter((key) => key !== CACHE && key.startsWith('muslim-app-')).map((key) => caches.delete(key))
            );
            await self.clients.claim();
        })()
    );
});

async function cacheFirst(request) {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(request, { ignoreSearch: true });
    if (hit) return hit;
    const response = await fetch(request);
    if (response && response.ok) cache.put(request, response.clone());
    return response;
}

async function networkFirst(request) {
    const cache = await caches.open(CACHE);
    try {
        const response = await fetch(request);
        if (response && response.ok) cache.put(request, response.clone());
        return response;
    } catch (error) {
        const hit = await cache.match(request, { ignoreSearch: true });
        if (hit) return hit;
        if (request.mode === 'navigate') {
            const shell = await cache.match('./');
            if (shell) return shell;
        }
        throw error;
    }
}

self.addEventListener('fetch', (event) => {
    const request = event.request;
    if (request.method !== 'GET') return;

    const url = new URL(request.url);
    if (url.origin !== self.location.origin) return;
    if (!url.pathname.startsWith(SCOPE)) return;

    if (request.mode === 'navigate') {
        event.respondWith(networkFirst(request));
        return;
    }
    if (isContent(url.pathname) || isImmutable(url.pathname)) {
        event.respondWith(cacheFirst(request));
        return;
    }
    event.respondWith(networkFirst(request));
});
