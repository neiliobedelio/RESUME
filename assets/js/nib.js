/* ============================================================
   Nib — a pen-nib icon that floats in the homepage's right
   margin. A thin ring tracks scroll progress, an ink drop
   falls from the tip now and then, and clicking it moves to
   the next section (or back to the top at the end).

   Self-contained: injects its own styles and SVG. To remove it,
   drop "/assets/js/nib.js" from index.njk's extraScripts.
   Section names are in SECTIONS below.
   ============================================================ */
(function () {
  'use strict';
  if (window.__nib) return;
  window.__nib = true;

  // ---- Settings ---------------------------------------------------------
  var CONTENT_WIDTH = 1100;  // matches .hero / .section max-width in styles.css
  var MIN_MARGIN = 120;      // margin needed to sit beside the content column
  var MIN_VIEWPORT = 720;    // narrower than this, the icon stays home (phones)

  var SECTIONS = [
    { sel: '.opener',      name: 'Introduction' },
    { sel: '#work',        name: 'Selected stories' },
    { sel: '#about',       name: 'About' },
    { sel: '#experience',  name: 'Experience' },
    { sel: '#skills',      name: 'Skills' },
    { sel: '#education',   name: 'Teaching & education' },
    { sel: '#brand-marks', name: 'Brand marks' },
    { sel: '.site-footer', name: 'Contact' }
  ];

  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---- Styles -----------------------------------------------------------
  var css = '' +
  '.nib{position:fixed!important;top:0;left:0;z-index:40!important;width:56px;height:56px;opacity:0;transition:opacity .6s ease;will-change:transform}' +
  '.nib.is-ready{opacity:1}' +
  '.nib.is-off{display:none}' +
  '.nib-btn{position:relative;display:grid;place-items:center;width:56px;height:56px;padding:0;margin:0;border:1px solid var(--border,#ddd0bd);border-radius:50%;background:var(--card,#f9f4e9);color:var(--ink,#211d18);cursor:pointer;box-shadow:0 1px 2px rgba(33,29,24,.06),0 8px 24px -10px rgba(33,29,24,.25);transition:transform .35s cubic-bezier(.3,1.5,.5,1),box-shadow .3s ease,border-color .3s ease}' +
  '.nib-btn:hover{transform:translateY(-2px);border-color:var(--muted,#8a7c68);box-shadow:0 1px 2px rgba(33,29,24,.06),0 14px 30px -12px rgba(33,29,24,.35)}' +
  '.nib-btn:active{transform:scale(.96)}' +
  '.nib-btn:focus-visible{outline:2px solid var(--accent,#b5583a);outline-offset:4px}' +
  '.nib-ring{position:absolute;left:-6px;top:-6px;width:66px;height:66px;transform:rotate(-90deg);pointer-events:none}' +
  '.nib-ring circle{fill:none;stroke-width:1.5}' +
  '.nib-ring .track{stroke:var(--border,#ddd0bd)}' +
  '.nib-ring .fill{stroke:var(--accent,#b5583a);stroke-linecap:round}' +
  '.nib-icon{width:24px;height:32px;margin-top:2px;overflow:visible;transition:transform .45s cubic-bezier(.3,1.4,.5,1)}' +
  '.nib.is-end .nib-icon{transform:rotate(180deg)}' +
  '.nib-drop{transform-box:fill-box;transform-origin:50% 0;opacity:0}' +
  '.nib.is-dripping .nib-drop{animation:nib-drip 1.8s cubic-bezier(.55,0,.75,.4) forwards}' +
  '@keyframes nib-drip{0%{opacity:0;transform:translateY(0) scale(.2)}25%{opacity:1;transform:translateY(0) scale(1,1.1)}50%{opacity:1;transform:translateY(.5px) scale(.95,1.3)}80%{opacity:.9;transform:translateY(5px) scale(.9,1)}100%{opacity:0;transform:translateY(7px) scale(.8)}}' +
  '.nib-label{position:absolute;top:calc(100% + 18px);left:50%;width:max-content;max-width:180px;padding:6px 12px 7px;border-radius:10px;background:rgba(249,244,233,.92);box-shadow:0 4px 14px -8px rgba(33,29,24,.35);transform:translate(-50%,-4px);text-align:center;pointer-events:none;opacity:0;transition:opacity .25s ease,transform .3s ease}' +
  '.nib:hover .nib-label,.nib-btn:focus-visible+.nib-label,.nib.is-peek .nib-label{opacity:1;transform:translate(-50%,0)}' +
  '.nib-label small{display:block;font:500 11px/1.3 var(--font-sans,system-ui,sans-serif);color:var(--muted,#8a7c68)}' +
  '.nib-label span{display:block;margin-top:2px;font:italic 400 16px/1.25 var(--font-serif,Georgia,serif);color:var(--ink,#211d18)}' +
  '.nib.is-docked .nib-label{top:auto;bottom:calc(100% + 16px);left:auto;right:0;transform:translateY(4px);text-align:right}' +
  '.nib.is-docked:hover .nib-label,.nib.is-docked .nib-btn:focus-visible+.nib-label,.nib.is-docked.is-peek .nib-label{transform:none}' +
  '@media (prefers-reduced-motion: reduce){.nib.is-dripping .nib-drop{animation:none}.nib-btn,.nib-icon,.nib-label{transition:opacity .2s ease}}' +
  '@media print{.nib{display:none}}';

  var style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);

  // ---- Markup -----------------------------------------------------------
  // Monoline nib, drawn on a 24x32 grid; the inked tip is the only fill.
  var R = 30, C = 2 * Math.PI * R;
  var icon = '' +
  '<svg class="nib-icon" viewBox="0 0 24 32" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M8.6 2.6 H15.4"/>' +
    '<path d="M8 5.4 H16 L19 12.6 Q19.5 14 18.6 15.4 L12 29 L5.4 15.4 Q4.5 14 5 12.6 Z"/>' +
    '<circle cx="12" cy="16" r="1.5"/>' +
    '<path d="M12 17.5 V28"/>' +
    '<path d="M10.2 25.3 H13.8 L12 29 Z" fill="var(--accent,#b5583a)" stroke="none"/>' +
    '<path class="nib-drop" d="M12 29.6 c1.3 1.6 1.3 3.2 0 3.2 s-1.3 -1.6 0 -3.2 Z" fill="var(--accent,#b5583a)" stroke="none"/>' +
  '</svg>';

  var root = document.createElement('div');
  root.className = 'nib';
  root.innerHTML =
    '<button type="button" class="nib-btn">' +
      '<svg class="nib-ring" viewBox="0 0 66 66" aria-hidden="true" focusable="false">' +
        '<circle class="track" cx="33" cy="33" r="' + R + '"/>' +
        '<circle class="fill" cx="33" cy="33" r="' + R + '" stroke-dasharray="' + C.toFixed(2) + '" stroke-dashoffset="' + C.toFixed(2) + '"/>' +
      '</svg>' + icon +
    '</button>' +
    '<div class="nib-label" aria-hidden="true"><small></small><span></span></div>';
  document.body.appendChild(root);

  var btn = root.querySelector('.nib-btn');
  var ring = root.querySelector('.nib-ring .fill');
  var labelSmall = root.querySelector('.nib-label small');
  var labelName = root.querySelector('.nib-label span');

  // ---- Sections ---------------------------------------------------------
  var sections = [];
  SECTIONS.forEach(function (s) {
    var el = document.querySelector(s.sel);
    if (el) sections.push({ el: el, name: s.name });
  });

  function currentIndex() {
    var line = window.innerHeight * 0.35, idx = 0;
    for (var i = 0; i < sections.length; i++) {
      if (sections[i].el.getBoundingClientRect().top <= line) idx = i;
    }
    // at the very bottom, count the last section as current
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) idx = sections.length - 1;
    return idx;
  }

  var lastIdx = -1;
  function updateLabel() {
    var i = currentIndex();
    if (i === lastIdx) return;
    lastIdx = i;
    var atEnd = i >= sections.length - 1;
    root.classList.toggle('is-end', atEnd);
    if (atEnd) {
      labelSmall.textContent = 'Back to';
      labelName.textContent = 'the top';
      btn.setAttribute('aria-label', 'Back to top');
    } else {
      labelSmall.textContent = 'Next';
      labelName.textContent = sections[i + 1].name;
      btn.setAttribute('aria-label', 'Next section: ' + sections[i + 1].name);
    }
  }

  btn.addEventListener('click', function () {
    var i = currentIndex();
    var behavior = reduce ? 'auto' : 'smooth';
    if (i >= sections.length - 1) {
      window.scrollTo({ top: 0, behavior: behavior });
    } else {
      var nav = document.querySelector('.nav');
      var navH = nav ? nav.offsetHeight : 0;
      var y = sections[i + 1].el.getBoundingClientRect().top + window.scrollY - navH;
      window.scrollTo({ top: y, behavior: behavior });
    }
  });

  // ---- Layout: right margin when there's room, else docked bottom-right --
  var pos = { x: 0, y: 0 }, enabled = true;
  function layout() {
    var vw = document.documentElement.clientWidth, vh = window.innerHeight;
    var margin = (vw - CONTENT_WIDTH) / 2;
    var docked = margin < MIN_MARGIN;
    enabled = vw >= MIN_VIEWPORT;
    root.classList.toggle('is-off', !enabled);
    root.classList.toggle('is-docked', docked);
    if (docked) {
      pos.x = vw - 56 - 28;
      pos.y = vh - 56 - 28;
    } else {
      pos.x = vw / 2 + CONTENT_WIDTH / 2 + (margin - 56) / 2;
      pos.y = Math.round(vh * 0.5 - 28);
    }
  }

  // ---- Motion: trail the scroll on a soft spring ------------------------
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  var lastScroll = window.scrollY, offset = 0, vel = 0, lastProgress = -1;
  var lastActivity = Date.now();

  function tick() {
    var sy = window.scrollY, d = sy - lastScroll;
    lastScroll = sy;
    if (d !== 0) lastActivity = Date.now();

    if (!reduce) {
      vel += -d * 0.04;               // the page pulls away, the icon lags a touch
      vel += (0 - offset) * 0.06;     // spring home
      vel *= 0.8;                     // damping
      offset = clamp(offset + vel, -28, 28);
    }
    root.style.transform = 'translate3d(' + pos.x.toFixed(1) + 'px,' + (pos.y + offset).toFixed(1) + 'px,0)';

    var max = document.documentElement.scrollHeight - window.innerHeight;
    var p = max > 0 ? clamp(sy / max, 0, 1) : 0;
    if (Math.abs(p - lastProgress) > 0.001) {
      ring.setAttribute('stroke-dashoffset', (C * (1 - p)).toFixed(2));
      lastProgress = p;
    }
    if (d !== 0) updateLabel();

    requestAnimationFrame(tick);
  }

  // ---- Ink drop: the quiet attention-getter -----------------------------
  function drip() {
    if (reduce || !enabled) return;
    root.classList.remove('is-dripping');
    void root.offsetWidth;
    root.classList.add('is-dripping');
    setTimeout(function () { root.classList.remove('is-dripping'); }, 1700);
  }
  (function scheduleDrip() {
    setTimeout(function () {
      if (Date.now() - lastActivity > 1500) drip();   // only while reading, not mid-scroll
      scheduleDrip();
    }, 9000 + Math.random() * 7000);
  })();

  // show the "Next" label once, so visitors learn what the icon does
  function peek() {
    root.classList.add('is-peek');
    setTimeout(function () { root.classList.remove('is-peek'); }, 2600);
  }

  window.addEventListener('resize', function () { layout(); lastIdx = -1; updateLabel(); });

  // ---- Go ---------------------------------------------------------------
  layout();
  updateLabel();
  requestAnimationFrame(function () { root.classList.add('is-ready'); tick(); });
  setTimeout(function () { drip(); setTimeout(peek, 1500); }, 2600);
})();
