(function () {
    var strip = document.querySelector('.mh-strip');
    var arrows = document.querySelectorAll('.file-strip-arrow');
    var prev = arrows[0] || null;
    var next = arrows[1] || null;

    function step() {
        var card = strip && strip.querySelector('.mh-poster');
        return card ? card.getBoundingClientRect().width + 14 : (strip ? strip.clientWidth * 0.8 : 300);
    }

    function sync() {
        if (!strip) return;
        var max = strip.scrollWidth - strip.clientWidth;
        var pos = Math.abs(strip.scrollLeft);
        if (prev) prev.disabled = pos < 8;
        if (next) next.disabled = pos > max - 8;
    }

    if (strip) {
        strip.addEventListener('scroll', sync, { passive: true });
        window.addEventListener('resize', sync);
        sync();
    }
    if (prev) prev.addEventListener('click', function () { strip.scrollBy({ left: step(), behavior: 'smooth' }); });
    if (next) next.addEventListener('click', function () { strip.scrollBy({ left: -step(), behavior: 'smooth' }); });

    // The download file's real size, read from the file itself.
    fetch('muslim.apk', { method: 'HEAD' }).then(function (res) {
        if (!res.ok) return;
        var bytes = parseInt(res.headers.get('content-length') || '', 10);
        if (!bytes) return;
        var mb = bytes / 1048576;
        var size = (mb >= 10 ? Math.round(mb) : mb.toFixed(1)) + ' ميجابايت';
        var cell = document.getElementById('mh-size-cell');
        if (cell) cell.textContent = size;
        var meta = document.getElementById('mh-apk-meta');
        if (meta) meta.textContent = 'APK · الإصدار 1.0 · ' + size;
    }).catch(function () {});
})();
