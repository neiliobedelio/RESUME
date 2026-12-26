/* ============================================================
   Homepage stage. Each story runs the same sequence:
   type the query > break it into ASCII > lock onto the picture >
   resolve into the finished design > hold > clear.
   Edit STORIES to change a query, image or link.
   ============================================================ */
(function () {
  'use strict';
  var stage = document.querySelector('.stage');
  if (!stage) return;
  var STORIES = [
    { q: 'where do my taxes actually go', img: '/RESUME/assets/images/rta-next/stage.jpg', fx: 0.02,
      href: '/RESUME/case-studies/rta-next-transparency.html', link: 'RTA Next: show taxpayers the money',
      alt: 'Concept dashboard for RTA Next headed Your tax dollars at work, with plan totals and a project map' },
    { q: 'why is recycling so confusing', img: '/RESUME/assets/images/sort-shift/stage.jpg', fx: 0.5,
      narrow: '/RESUME/assets/images/sort-shift/title.jpg', bg: '#082f7b', // phones show the whole game screen
      href: '/RESUME/case-studies/sort-shift-recycling-game.html', link: 'Sort Shift: a recycling arcade game',
      alt: 'Title screen of Sort Shift, a pixel-art recycling game set in a desert sunset' },
    { q: 'how do I teach my team AI', img: '/RESUME/assets/images/ai-teaching/stage.jpg', fx: 0.82,
      href: '/RESUME/case-studies/teaching-with-ai-pima.html', link: 'Pima: helping teachers use AI',
      alt: 'Faculty web page beside an assignment sheet marked up in red pen' }
  ];
  // Seconds spent in each phase after typing
  var T = { pause: 0.55, scatter: 1.05, lock: 1.15, resolve: 1.0, hold: 4.6, clear: 0.55 };
  var CPS = 21;
  var DARK = '#1c1612', TYPE = '#f7dcbf', HOT = '#e98a5f';
  var RAMP = ' .:-=+*#%@', NOISE = '<>/{}[]=+*#%;:01$&?';

  var canvas = stage.querySelector('canvas'), ctx = canvas.getContext('2d');
  var linkEl = stage.querySelector('.stage-link'), pauseBtn = stage.querySelector('.stage-pause');
  var tabs = [].slice.call(stage.querySelectorAll('[data-story]'));
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var W = 0, H = 0, cw = 9, ch = 15, cols = 0, rows = 0, N = 0;
  var cells = null, order = null, delay = null, src = null;
  var cur = 0, t = 0, paused = false, visible = true, raf = 0, last = 0, heldFrame = false;
  var imgs = STORIES.map(function () { return null; });

  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function ease(v) { return 1 - Math.pow(1 - v, 3); }
  function mono(px) { return '500 ' + px + 'px "JetBrains Mono", Menlo, Consolas, monospace'; }

  function load(i) {
    if (imgs[i]) return;
    var im = new Image();
    im.onload = function () { im.ok = true; if (i === cur) { prepare(); if (reduce || paused) finish(); } };
    im.src = (W < 640 && STORIES[i].narrow) || STORIES[i].img;
    imgs[i] = im;
  }

  // Cover-crop with a horizontal focus point, so phones keep the interesting part
  function drawCover(c, im, w, h, st) {
    var fit = st.narrow && im.src.indexOf(st.narrow) > -1, fx = st.fx;
    if (fit) { c.fillStyle = st.bg; c.fillRect(0, 0, w, h); }
    var s = Math[fit ? 'min' : 'max'](w / im.naturalWidth, h / im.naturalHeight), dw = im.naturalWidth * s, dh = im.naturalHeight * s;
    c.drawImage(im, (w - dw) * fx, (h - dh) * 0.5, dw, dh);
  }

  function typeLayout() {
    var q = STORIES[cur].q, size = Math.min(46, Math.max(24, W / 21)), pad = W < 640 ? 20 : Math.round(W * 0.065);
    ctx.font = mono(size);
    var words = q.split(' '), lines = [''], max = W - pad * 2 - size;
    words.forEach(function (w) {
      var l = lines[lines.length - 1], n = l ? l + ' ' + w : w;
      if (ctx.measureText(n).width > max) lines.push(w); else lines[lines.length - 1] = n;
    });
    var lh = size * 1.35;
    return { lines: lines, size: size, x: pad, y: (H - lh * lines.length) / 2 + size, lh: lh };
  }

  function drawType(n, blink) {
    ctx.fillStyle = DARK; ctx.fillRect(0, 0, W, H);
    var L = typeLayout(), left = n, cx = L.x, cy = L.y;
    ctx.font = mono(L.size); ctx.textBaseline = 'alphabetic'; ctx.fillStyle = TYPE;
    for (var i = 0; i < L.lines.length; i++) {
      if (left < 0) break;
      var s = L.lines[i].slice(0, left);
      ctx.fillText(s, L.x, L.y + i * L.lh);
      cx = L.x + ctx.measureText(s).width; cy = L.y + i * L.lh;
      left -= L.lines[i].length + 1;
    }
    if (blink) { ctx.fillStyle = HOT; ctx.fillRect(cx + L.size * 0.12, cy - L.size * 0.84, L.size * 0.56, L.size * 1.08); }
  }

  // Read the picture and the typed line down to one value per character cell
  function prepare() {
    var im = imgs[cur];
    if (!im || !im.ok || !W) { cells = null; return; }
    var o = document.createElement('canvas'); o.width = cols; o.height = rows;
    var c = o.getContext('2d', { willReadFrequently: true });
    c.imageSmoothingQuality = 'high';
    c.scale(1 / cw, 1 / ch); drawCover(c, im, W, H, STORIES[cur]);
    var d = c.getImageData(0, 0, cols, rows).data, lum = new Float32Array(N), i, x, y;
    for (i = 0; i < N; i++) lum[i] = (d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11) / 255;
    cells = new Array(N);
    for (y = 0; y < rows; y++) for (x = 0; x < cols; x++) {
      i = y * cols + x;
      // local contrast draws the edges; brightness sets the base weight
      var r = lum[y * cols + Math.min(cols - 1, x + 1)], b = lum[Math.min(rows - 1, y + 1) * cols + x];
      var edge = Math.abs(lum[i] - r) + Math.abs(lum[i] - b);
      var g = Math.min(RAMP.length - 1, Math.round(1.6 + lum[i] * 3.2 + edge * 18));
      var k = 0.8 + Math.min(0.2, edge * 2.4), f = 60, m = 0.24;
      cells[i] = { g: RAMP.charAt(g), b: 'rgb(' + ((d[i * 4] * m + 14) | 0) + ',' + ((d[i * 4 + 1] * m + 10) | 0) + ',' + ((d[i * 4 + 2] * m + 8) | 0) + ')', c: 'rgb(' + ((d[i * 4] * k + f * (1 - k)) | 0) + ',' + ((d[i * 4 + 1] * k + f * (1 - k)) | 0) + ',' + ((d[i * 4 + 2] * k + f * (1 - k)) | 0) + ')' };
    }
    // where the typed letters are, so every character starts from one
    drawType(99, false);
    var dpr = canvas.width / W, full = ctx.getImageData(0, 0, canvas.width, canvas.height).data, spots = [];
    for (i = 0; i < N; i++) {
      var px = Math.floor(((i % cols) + 0.5) * cw * dpr), py = Math.floor((Math.floor(i / cols) + 0.5) * ch * dpr);
      if (px < canvas.width && py < canvas.height && full[(py * canvas.width + px) * 4] > 120) spots.push(i);
    }
    if (!spots.length) spots.push(N >> 1);
    src = new Int32Array(N); delay = new Float32Array(N); order = new Float32Array(N);
    for (i = 0; i < N; i++) {
      x = i % cols; y = (i / cols) | 0;
      var best = spots[(Math.random() * spots.length) | 0], alt = spots[(Math.random() * spots.length) | 0];
      if (Math.abs(alt % cols - x) < Math.abs(best % cols - x)) best = alt;
      src[i] = best;
      delay[i] = Math.min(0.55, (Math.abs(best % cols - x) / cols + Math.abs(((best / cols) | 0) - y) / rows) * 0.6 + Math.random() * 0.12);
      order[i] = (x / cols) * 0.62 + (y / rows) * 0.16 + Math.random() * 0.22;
    }
  }

  function drawScatter(p) {
    ctx.fillStyle = DARK; ctx.fillRect(0, 0, W, H);
    ctx.font = mono(ch * 0.86); ctx.textBaseline = 'top';
    for (var i = 0; i < N; i++) {
      var k = clamp((p - delay[i]) / 0.45);
      if (k <= 0 && i !== src[i] && p > 0.06) continue;
      var e = ease(k), sx = src[i] % cols, sy = (src[i] / cols) | 0;
      ctx.fillStyle = k < 0.55 ? HOT : TYPE;
      ctx.globalAlpha = 0.35 + 0.5 * (1 - e);
      ctx.fillText(NOISE.charAt((Math.random() * NOISE.length) | 0), (sx + (i % cols - sx) * e) * cw, (sy + (((i / cols) | 0) - sy) * e) * ch);
    }
    ctx.globalAlpha = 1;
  }

  // lock: noise becomes the picture in ASCII. resolve: ASCII becomes the picture.
  function drawPicture(lock, res) {
    var im = imgs[cur];
    if (res > 0) drawCover(ctx, im, W, H, STORIES[cur]);
    else { ctx.fillStyle = DARK; ctx.fillRect(0, 0, W, H); }
    if (res >= 1) return;
    ctx.font = mono(ch * 0.86); ctx.textBaseline = 'top';
    for (var i = 0; i < N; i++) {
      var o = order[i];
      if (res > 0 && o < res * 1.08) continue;
      var x = (i % cols) * cw, y = ((i / cols) | 0) * ch, near = res > 0 && o < res * 1.08 + 0.05;
      var locked = lock >= 1 || o <= lock * 1.08;
      if (res > 0 || locked) { ctx.fillStyle = locked ? cells[i].b : DARK; ctx.fillRect(x, y, cw + 0.5, ch + 0.5); }
      if (!locked) {
        ctx.globalAlpha = 0.35; ctx.fillStyle = TYPE;
        ctx.fillText(NOISE.charAt((Math.random() * NOISE.length) | 0), x, y); ctx.globalAlpha = 1;
      } else {
        ctx.fillStyle = near ? HOT : cells[i].c;
        ctx.fillText(near ? '#' : cells[i].g, x, y);
      }
    }
  }

  function drawClear(p) {
    drawCover(ctx, imgs[cur], W, H, STORIES[cur]);
    ctx.fillStyle = DARK;
    for (var i = 0; i < N; i++) if (order[i] < p * 1.08) ctx.fillRect((i % cols) * cw, ((i / cols) | 0) * ch, cw + 0.5, ch + 0.5);
  }

  function typeTime() { return 0.5 + STORIES[cur].q.length / CPS; }

  // Returns false when nothing needs repainting
  function render() {
    var s = t, d = typeTime();
    if (s < d + T.pause) {
      drawType(Math.floor(Math.max(0, s - 0.5) * CPS), s > d || (s * 2.2) % 1 < 0.6 || s > 0.5);
      return true;
    }
    if (!cells) { t = d; drawType(99, (performance.now() / 450 | 0) % 2 === 0); return true; } // picture still loading
    s -= d + T.pause;
    if (s < T.scatter) { drawScatter(s / T.scatter); return true; }
    s -= T.scatter;
    if (s < T.lock) { drawPicture(Math.min(1, s / T.lock / 0.7), 0); return true; } // short beat on the full ASCII picture
    s -= T.lock;
    if (s < T.resolve) { drawPicture(1, ease(s / T.resolve) * 0.999); heldFrame = false; return true; }
    s -= T.resolve;
    if (s < T.hold) { if (!heldFrame) { drawPicture(1, 1); heldFrame = true; load((cur + 1) % STORIES.length); } return true; }
    s -= T.hold;
    if (s < T.clear) { drawClear(s / T.clear); return true; }
    show((cur + 1) % STORIES.length, false);
    return true;
  }
  function holdStart() { return typeTime() + T.pause + T.scatter + T.lock + T.resolve; }

  function finish() { // jump to the finished design
    if (!cells) return;
    t = holdStart(); drawPicture(1, 1); heldFrame = true;
  }

  function show(i, byUser) {
    cur = i; t = 0; heldFrame = false; cells = null;
    var s = STORIES[i];
    canvas.setAttribute('aria-label', s.alt);
    linkEl.href = s.href; linkEl.textContent = s.link;
    tabs.forEach(function (b, k) { b.setAttribute('aria-pressed', k === i ? 'true' : 'false'); });
    load(i); prepare();
    if (reduce || (paused && byUser)) finish();
    kick();
  }

  function tick(now) {
    raf = 0;
    if (paused || reduce || !visible) return;
    var dt = Math.min(0.06, (now - (last || now)) / 1000); last = now; t += dt;
    render(); kick();
  }
  function kick() { if (!raf && !paused && !reduce && visible) raf = requestAnimationFrame(tick); }

  function resize() {
    var r = canvas.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (!r.width || (Math.round(r.width) === W && Math.round(r.height) === H)) return;
    W = Math.round(r.width); H = Math.round(r.height);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.imageSmoothingQuality = 'high';
    cw = W < 640 ? 7 : 9; ch = W < 640 ? 12 : 15;
    cols = Math.ceil(W / cw); rows = Math.ceil(H / ch); N = cols * rows;
    heldFrame = false; prepare();
    if (reduce || paused) finish(); else render();
  }

  tabs.forEach(function (b, i) { b.addEventListener('click', function () { show(i, true); }); });
  if (reduce) pauseBtn.hidden = true;
  pauseBtn.addEventListener('click', function () {
    paused = !paused; pauseBtn.textContent = paused ? 'Play' : 'Pause'; last = 0;
    if (paused) finish(); else kick();
  });
  if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { visible = e[0].isIntersecting && !document.hidden; last = 0; kick(); }).observe(canvas);
  document.addEventListener('visibilitychange', function () { visible = !document.hidden; last = 0; kick(); });
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(canvas); else window.addEventListener('resize', resize);
  resize(); show(0, false);
  if (document.fonts && document.fonts.load) document.fonts.load(mono(40)).then(function () { if (t < 0.6) prepare(); });
})();
