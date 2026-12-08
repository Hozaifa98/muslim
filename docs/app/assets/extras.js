/* إضافات مسلم: مشاركة ونسخ، وإكمال القراءة من موضعك، والمحفوظات.
   ملف مستقل يعمل فوق التطبيق كما هو، في المتصفح وداخل التطبيق. */
(function () {
  'use strict';

  var READ_KEY = 'muslim.read.v2';
  var MARKS_KEY = 'muslim.marks.v1';
  var NAMES_KEY = 'muslim.names.v1';
  var SURAH_HINT = 'muslim.open.surah';

  var AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';

  function toLatinNumber(text) {
    if (!text) return 0;
    var out = '';
    for (var i = 0; i < text.length; i++) {
      var c = text.charAt(i);
      var idx = AR_DIGITS.indexOf(c);
      if (idx >= 0) out += String(idx);
      else if (c >= '0' && c <= '9') out += c;
    }
    return out ? parseInt(out, 10) : 0;
  }

  function readJSON(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      if (!raw) return fallback;
      var value = JSON.parse(raw);
      return value === null || value === undefined ? fallback : value;
    } catch (e) {
      return fallback;
    }
  }

  function writeJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {}
  }

  function bridge() {
    var b = window.AndroidApp;
    return b && typeof b.copy === 'function' ? b : null;
  }

  /* ---------- رسالة قصيرة بنفس شكل التطبيق ---------- */

  var toastTimer = null;
  function toast(message) {
    var el = document.querySelector('.m-toast');
    if (!el) {
      el = document.createElement('div');
      el.className = 'm-toast';
      el.setAttribute('role', 'status');
      (document.getElementById('root') || document.body).appendChild(el);
    }
    el.textContent = message;
    el.classList.add('is-shown');
    try { console.info('[muslim] toast: ' + message); } catch (e) {}
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.classList.remove('is-shown');
    }, 2200);
  }

  /* ---------- النسخ والمشاركة ---------- */

  function copyText(text) {
    var b = bridge();
    if (b) {
      try {
        b.copy(text);
        toast('نُسخ النص');
        return true;
      } catch (e) {}
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        toast('نُسخ النص');
      }, function () {
        legacyCopy(text);
      });
      return true;
    }
    return legacyCopy(text);
  }

  function legacyCopy(text) {
    try {
      var area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', 'readonly');
      area.style.position = 'fixed';
      area.style.top = '-1000px';
      document.body.appendChild(area);
      area.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(area);
      toast(ok ? 'نُسخ النص' : 'تعذّر النسخ');
      return ok;
    } catch (e) {
      toast('تعذّر النسخ');
      return false;
    }
  }

  function shareText(text, title) {
    var b = bridge();
    if (b && typeof b.share === 'function') {
      try {
        b.share(text, title || 'مسلم');
        return;
      } catch (e) {}
    }
    if (navigator.share) {
      navigator.share({ text: text, title: title || 'مسلم' }).catch(function () {});
      return;
    }
    copyText(text);
  }

  /* ---------- أي سورة مفتوحة الآن ---------- */

  function rememberNames() {
    var links = document.querySelectorAll('a.m-surah');
    if (!links.length) return;
    var map = readJSON(NAMES_KEY, {});
    var changed = false;
    for (var i = 0; i < links.length; i++) {
      var link = links[i];
      var numEl = link.querySelector('.m-surah-num');
      var nameEl = link.querySelector('.m-surah-name');
      var num = toLatinNumber(numEl ? numEl.textContent : '') || (i + 1);
      var name = nameEl ? nameEl.textContent.trim() : '';
      if (num && name && map[name] !== num) {
        map[name] = num;
        changed = true;
      }
    }
    if (changed) writeJSON(NAMES_KEY, map);
  }

  function currentSurah() {
    var hint = 0;
    try {
      hint = parseInt(sessionStorage.getItem(SURAH_HINT) || '0', 10) || 0;
    } catch (e) {}
    var nameEl = document.querySelector('.m-reader-name');
    var name = nameEl ? nameEl.textContent.replace('سورة', '').trim() : '';
    var map = readJSON(NAMES_KEY, {});
    if (name && map[name]) return map[name];
    return hint;
  }

  function surahTitle() {
    var nameEl = document.querySelector('.m-reader-name');
    return nameEl ? nameEl.textContent.trim() : 'القرآن الكريم';
  }

  /* ---------- نص البطاقة ---------- */

  function cardText(card) {
    if (card.classList.contains('m-ayah')) {
      var textEl = card.querySelector('.m-ayah-text');
      var copy = textEl ? textEl.cloneNode(true) : null;
      if (copy) {
        var numBtn = copy.querySelector('.m-ayah-num');
        if (numBtn) numBtn.remove();
      }
      var ayahNo = toLatinNumber(card.getAttribute('data-ayah') || '');
      return {
        body: copy ? copy.textContent.trim() : '',
        title: surahTitle(),
        foot: 'سورة ' + surahTitle().replace('سورة', '').trim() + ' · الآية ' + ayahNo
      };
    }
    if (card.classList.contains('m-hadith')) {
      var hadithEl = card.querySelector('.m-hadith-text');
      var refEl = card.querySelector('.m-source-ref');
      return {
        body: hadithEl ? hadithEl.textContent.trim() : '',
        title: 'حديث من مسلم',
        foot: refEl ? refEl.textContent.trim() : ''
      };
    }
    if (card.classList.contains('m-dhikr')) {
      var dhikrEl = card.querySelector('.m-dhikr-text');
      var noteEl = card.querySelector('.m-dhikr-note');
      var dhikrRef = card.querySelector('.m-dhikr-ref');
      return {
        body: dhikrEl ? dhikrEl.textContent.trim() : '',
        title: 'ذكر من مسلم',
        foot: (dhikrRef ? dhikrRef.textContent.trim() : '') || (noteEl ? noteEl.textContent.trim() : '')
      };
    }
    return { body: card.textContent.trim(), title: 'مسلم', foot: '' };
  }

  function fullText(info) {
    return info.body + '\n\n' + (info.foot ? info.foot + '\n' : '') + '— من تطبيق مسلم';
  }

  /* ---------- أزرار المشاركة والنسخ على كل بطاقة ---------- */

  var ICON_SHARE =
    '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M12 3v12"/><path d="M8 7l4-4 4 4"/><path d="M5 14v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5"/></svg>';
  var ICON_COPY =
    '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M15 5.5A2.5 2.5 0 0 0 12.5 3H6a2 2 0 0 0-2 2v7a2.5 2.5 0 0 0 2.5 2.5"/></svg>';

  function decorate(card) {
    if (card.getAttribute('data-muslim-acts') === '1') return;
    card.setAttribute('data-muslim-acts', '1');

    var bar = document.createElement('div');
    bar.className = 'm-card-acts';

    var shareBtn = document.createElement('button');
    shareBtn.type = 'button';
    shareBtn.className = 'm-act-btn';
    shareBtn.setAttribute('aria-label', 'مشاركة');
    shareBtn.innerHTML = ICON_SHARE + '<span>مشاركة</span>';
    shareBtn.addEventListener('click', function (event) {
      event.preventDefault();
      event.stopPropagation();
      var info = cardText(card);
      shareText(fullText(info), info.title);
    });

    var copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'm-act-btn';
    copyBtn.setAttribute('aria-label', 'نسخ');
    copyBtn.innerHTML = ICON_COPY + '<span>نسخ</span>';
    copyBtn.addEventListener('click', function (event) {
      event.preventDefault();
      event.stopPropagation();
      copyText(fullText(cardText(card)));
    });

    bar.appendChild(shareBtn);
    bar.appendChild(copyBtn);
    card.appendChild(bar);
  }

  function decorateAll() {
    var cards = document.querySelectorAll('.m-ayah, .m-hadith, .m-dhikr');
    for (var i = 0; i < cards.length; i++) decorate(cards[i]);
  }

  /* ---------- المحفوظات ---------- */

  function marks() {
    var list = readJSON(MARKS_KEY, []);
    return Object.prototype.toString.call(list) === '[object Array]' ? list : [];
  }

  function saveMark() {
    var surah = currentSurah();
    if (!surah) {
      toast('افتح سورة أولًا');
      return;
    }
    var ayah = topAyah();
    var list = marks();
    var exists = false;
    for (var i = 0; i < list.length; i++) {
      if (list[i].s === surah && list[i].a === ayah) exists = true;
    }
    if (exists) {
      toast('هذا الموضع محفوظ');
      return;
    }
    list.unshift({
      s: surah,
      a: ayah,
      name: surahTitle().replace('سورة', '').trim(),
      at: Date.now()
    });
    writeJSON(MARKS_KEY, list.slice(0, 50));
    toast(ayah ? 'حُفظ الموضع · الآية ' + toArabicDigits(ayah) : 'حُفظت السورة');
  }

  function toArabicDigits(n) {
    return String(n).replace(/[0-9]/g, function (d) {
      return AR_DIGITS.charAt(parseInt(d, 10));
    });
  }

  function topAyah() {
    var ayahs = document.querySelectorAll('.m-ayah');
    if (!ayahs.length) return 0;
    var best = 0;
    for (var i = 0; i < ayahs.length; i++) {
      var box = ayahs[i].getBoundingClientRect();
      if (box.bottom > 90) {
        best = toLatinNumber(ayahs[i].getAttribute('data-ayah') || '') || 0;
        break;
      }
    }
    if (!best) best = toLatinNumber(ayahs[0].getAttribute('data-ayah') || '') || 0;
    return best;
  }

  function openMark(mark) {
    closeMarks();
    try {
      sessionStorage.setItem(SURAH_HINT, String(mark.s));
    } catch (e) {}
    pendingJump = { s: mark.s, a: mark.a };
    location.hash = '#/quran';
  }

  function removeMark(index) {
    var list = marks();
    list.splice(index, 1);
    writeJSON(MARKS_KEY, list);
    renderMarks();
  }

  var panel = null;
  function buildPanel() {
    if (panel) return panel;
    panel = document.createElement('div');
    panel.className = 'm-sheet';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', 'المحفوظات');
    panel.innerHTML =
      '<div class="m-sheet-inner">' +
      '<div class="m-sheet-head"><h2 class="m-sheet-title">المحفوظات</h2>' +
      '<button type="button" class="m-act-btn m-sheet-close" aria-label="إغلاق">إغلاق</button></div>' +
      '<div class="m-sheet-body"></div>' +
      '</div>';
    panel.querySelector('.m-sheet-close').addEventListener('click', closeMarks);
    panel.addEventListener('click', function (event) {
      if (event.target === panel) closeMarks();
    });
    (document.getElementById('root') || document.body).appendChild(panel);
    return panel;
  }

  function renderMarks() {
    var p = buildPanel();
    var body = p.querySelector('.m-sheet-body');
    var list = marks();
    body.textContent = '';
    if (!list.length) {
      var empty = document.createElement('p');
      empty.className = 'm-sheet-empty';
      empty.textContent = 'لا محفوظات بعد. افتح سورة واضغط «احفظ الموضع».';
      body.appendChild(empty);
      return;
    }
    list.forEach(function (mark, index) {
      var row = document.createElement('div');
      row.className = 'm-sheet-row';

      var go = document.createElement('button');
      go.type = 'button';
      go.className = 'm-sheet-go';
      go.innerHTML =
        '<span class="m-sheet-name">سورة ' + mark.name + '</span>' +
        '<span class="m-sheet-meta">' + (mark.a ? 'الآية ' + toArabicDigits(mark.a) : 'أول السورة') + '</span>';
      go.addEventListener('click', function () {
        openMark(mark);
      });

      var del = document.createElement('button');
      del.type = 'button';
      del.className = 'm-act-btn m-sheet-del';
      del.setAttribute('aria-label', 'حذف الموضع');
      del.textContent = 'حذف';
      del.addEventListener('click', function (event) {
        event.stopPropagation();
        removeMark(index);
      });

      row.appendChild(go);
      row.appendChild(del);
      body.appendChild(row);
    });
  }

  function openMarks() {
    renderMarks();
    buildPanel().classList.add('is-open');
  }

  function closeMarks() {
    if (panel) panel.classList.remove('is-open');
  }

  /* ---------- أزرار في رأس القارئ ---------- */

  function readerButtons() {
    var head = document.querySelector('.m-reader-head');
    if (!head || head.getAttribute('data-muslim-acts') === '1') return;
    head.setAttribute('data-muslim-acts', '1');

    var saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.className = 'm-icon-btn';
    saveBtn.setAttribute('aria-label', 'احفظ الموضع');
    saveBtn.innerHTML =
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M6 4h12a1 1 0 0 1 1 1v15l-7-4-7 4V5a1 1 0 0 1 1-1z"/></svg>';
    saveBtn.addEventListener('click', function (event) {
      event.preventDefault();
      saveMark();
    });

    var listBtn = document.createElement('button');
    listBtn.type = 'button';
    listBtn.className = 'm-icon-btn';
    listBtn.setAttribute('aria-label', 'المحفوظات');
    listBtn.innerHTML =
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M4 6h16"/><path d="M4 12h16"/><path d="M4 18h10"/></svg>';
    listBtn.addEventListener('click', function (event) {
      event.preventDefault();
      openMarks();
    });

    head.appendChild(listBtn);
    head.appendChild(saveBtn);
  }

  /* ---------- العودة إلى موضع القراءة ---------- */

  var pendingJump = null;
  var restoredFor = '';

  function tryJump() {
    var ayahs = document.querySelectorAll('.m-ayah');
    if (!ayahs.length) return;

    var target = 0;
    var surah = currentSurah();

    if (pendingJump) {
      if (pendingJump.s && surah && pendingJump.s !== surah) return;
      target = pendingJump.a || 0;
    } else {
      var saved = readJSON(READ_KEY, null);
      if (saved && saved.s && surah && saved.s === surah) target = saved.a || 0;
    }

    var key = surah + ':' + target;
    if (!target || restoredFor === key) {
      if (pendingJump && surah === pendingJump.s) pendingJump = null;
      return;
    }
    var el = document.querySelector('.m-ayah[data-ayah="' + target + '"]');
    if (!el) return;

    restoredFor = key;
    pendingJump = null;
    setTimeout(function () {
      el.scrollIntoView({ block: 'start', behavior: 'auto' });
      try { console.info('[muslim] resume s=' + surah + ' a=' + target); } catch (e) {}
    }, 60);
  }

  /* ---------- تقرير المسار لفحص البناء الآلي ---------- */

  function reportRoute() {
    try {
      console.info('[muslim] route=' + location.hash + ' devicetime=' + new Date().toString());
    } catch (e) {}
  }

  window.addEventListener('hashchange', reportRoute);

  /* عدّاد الصلاة القادمة كما يظهر على الشاشة، لفحص البناء الآلي فقط */
  function reportCountdown() {
    try {
      var hash = location.hash;
      if (hash && hash !== '#/' && hash !== '#') return;
      var nodes = document.querySelectorAll('div,span,p,b,strong');
      var limit = Math.min(nodes.length, 400);
      for (var i = 0; i < limit; i++) {
        var el = nodes[i];
        if (el.children.length) continue;
        var t = (el.textContent || '').trim();
        if (/^[\u0660-\u0669]{1,2}:[\u0660-\u0669]{2}:[\u0660-\u0669]{2}$/.test(t)) {
          console.info('[muslim] countdown=' + t);
          return;
        }
      }
    } catch (e) {}
  }

  setInterval(reportCountdown, 5000);
  setTimeout(reportRoute, 900);

  /* ---------- التشغيل ---------- */

  function tick() {
    try {
      rememberNames();
      decorateAll();
      readerButtons();
      tryJump();
    } catch (e) {}
  }

  var scheduled = false;
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    setTimeout(function () {
      scheduled = false;
      tick();
    }, 120);
  }

  function start() {
    var root = document.getElementById('root') || document.body;
    new MutationObserver(schedule).observe(root, { childList: true, subtree: true });
    window.addEventListener('hashchange', function () {
      restoredFor = '';
      schedule();
    });
    document.addEventListener('click', function (event) {
      var link = event.target.closest ? event.target.closest('a.m-surah') : null;
      if (!link) return;
      var numEl = link.querySelector('.m-surah-num');
      var num = toLatinNumber(numEl ? numEl.textContent : '');
      if (num) {
        try {
          sessionStorage.setItem(SURAH_HINT, String(num));
        } catch (e) {}
      }
      restoredFor = '';
    }, true);
    schedule();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
