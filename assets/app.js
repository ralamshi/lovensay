// lovensay — vanilla JS, no build step, no framework runtime to download.
(function () {
  'use strict';

  // ---------- sound (tiny, optional) ----------
  var audioCtx = null;
  var muted = localStorage.getItem('lovensay_muted') === '1';
  function getCtx() {
    if (!audioCtx) {
      try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; }
    }
    return audioCtx;
  }
  function blip(freq, dur, type, vol) {
    if (muted) return;
    var ctx = getCtx();
    if (!ctx) return;
    try {
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type || 'square'; o.frequency.value = freq || 440;
      g.gain.value = vol || 0.05;
      o.connect(g).connect(ctx.destination);
      o.start();
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + (dur || 0.06));
      o.stop(ctx.currentTime + (dur || 0.06));
    } catch (e) {}
  }
  window.__lovensayBlip = blip;

  // ---------- mute button ----------
  var muteBtn = document.getElementById('muteBtn');
  function renderMute() { muteBtn.textContent = muted ? '🔇' : '🔊'; }
  renderMute();
  muteBtn.addEventListener('click', function () {
    muted = !muted;
    localStorage.setItem('lovensay_muted', muted ? '1' : '0');
    renderMute();
    if (!muted) blip(660, .05, 'sine', .05); // only chirp when turning ON
  });

  // ---------- content.json — progressive enhancement ----------
  // Static HTML already has real copy baked in, so the page looks complete
  // even before this fetch resolves (or if it fails offline).
  fetch('content.json', { cache: 'no-store' })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (data) { if (data) applyContent(data); })
    .catch(function () {});

  function applyContent(d) {
    try {
      if (d.site) {
        if (d.site.title) document.title = d.site.title + ' ♥';
        setText('.js-tagline', d.site.tagline);
      }
      if (d.about) {
        setText('.js-about-name', d.about.name);
        setMd('.js-about-bio', d.about.bio);
        setMd('.js-about-note', d.about.note);
        if (Array.isArray(d.about.chips)) {
          var chipWrap = document.querySelector('.js-chips');
          if (chipWrap) {
            chipWrap.innerHTML = '';
            d.about.chips.forEach(function (c) {
              var s = document.createElement('span');
              s.className = 'chip'; s.textContent = c;
              chipWrap.appendChild(s);
            });
          }
        }
      }
      if (d.now) setMd('.js-now', d.now.body);
      if (Array.isArray(d.projects)) {
        var list = document.querySelector('.js-projects');
        if (list) {
          list.innerHTML = '';
          d.projects.forEach(function (p) {
            var a = document.createElement('a');
            a.className = 'card project-card'; a.href = p.url; a.target = '_blank'; a.rel = 'noopener';
            a.innerHTML =
              '<div class="project-row">' +
                '<div><div class="project-title">' + escapeHtml(p.title) + '</div>' +
                '<div class="project-url">' + escapeHtml((p.url || '').replace(/^https?:\/\//, '')) + '</div></div>' +
                (p.status === 'live' ? '<span class="badge-live">LIVE</span>' : '') +
              '</div>' +
              '<p class="project-desc">' + mdLite(p.desc || '') + '</p>';
            list.appendChild(a);
          });
        }
      }
      if (Array.isArray(d.sayo_lines) && d.sayo_lines.length) {
        window.__sayoLines = d.sayo_lines;
      }
    } catch (e) { /* bad content.json shouldn't break the page */ }
  }
  function setText(sel, val) {
    if (!val) return;
    var el = document.querySelector(sel);
    if (el) el.textContent = val;
  }
  function setMd(sel, val) {
    if (!val) return;
    var el = document.querySelector(sel);
    if (el) el.innerHTML = mdLite(val);
  }
  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  // tiny markdown: **bold** *italic* `code` [text](https://url) + line breaks
  function mdLite(src) {
    var s = escapeHtml(src);
    s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/\*([^*]+)\*/g, '<em>$1</em>');
    s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
    s = s.replace(/\n/g, '<br>');
    return s;
  }

  // ---------- Sayo mascot ----------
  var DEFAULT_SAYO_LINES = [
    "ok hi! say something.",
    "i think you're cute.",
    "psst… try the konami code.",
    "lovensay. love + say.",
    "tell someone you love them today ♥",
  ];
  var sayoLine = document.getElementById('sayoLine');
  var mascotImg = document.getElementById('mascotImg');
  function pickLine() {
    var lines = window.__sayoLines || DEFAULT_SAYO_LINES;
    return lines[Math.floor(Math.random() * lines.length)];
  }
  function sayNewLine() {
    var bubble = sayoLine.parentElement;
    bubble.style.opacity = '0';
    setTimeout(function () {
      sayoLine.textContent = pickLine();
      bubble.style.opacity = '1';
      blip(880, .05, 'sine', .04);
    }, 150);
  }
  setInterval(sayNewLine, 6500);
  mascotImg.addEventListener('click', function () {
    sayoLine.textContent = pickLine();
    blip(990, .07, 'sine', .05);
  });

  // ---------- hero hearts mini-game (contained, not full-viewport) ----------
  var heroHearts = document.getElementById('heroHearts');
  var scoreEl = document.getElementById('heartScore');
  var score = 0;
  var HEART_SVG = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAxMDAgMTAwIj48ZyB0cmFuc2Zvcm09InRyYW5zbGF0ZSgxMCwxNCkiPjxwYXRoIGQ9Ik0wIDI0IEMwIDEyIDEwIDIgMjIgMiBDMzAgMiAzNiA3IDQwIDE0IEM0NCA3IDUwIDIgNTggMiBDNzAgMiA4MCAxMiA4MCAyNCBDODAgNDQgNDAgNzAgNDAgNzAgQzQwIDcwIDAgNDQgMCAyNCBaIiBmaWxsPSIjYzAzOTJiIiBzdHJva2U9IiMxYzEyMGEiIHN0cm9rZS13aWR0aD0iNCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCI+PC9wYXRoPjxwYXRoIGQ9Ik0xNiAxOCBDMjAgMTQgMjggMTQgMzAgMjIiIHN0cm9rZT0iI2ZkZjZlNyIgc3Ryb2tlLXdpZHRoPSIzIiBmaWxsPSJub25lIiBzdHJva2UtbGluZWNhcD0icm91bmQiPjwvcGF0aD48L2c+PC9zdmc+';

  function spawnHeart() {
    if (!heroHearts) return;
    var w = heroHearts.clientWidth, h = heroHearts.clientHeight;
    var img = document.createElement('img');
    img.className = 'flying-heart';
    img.src = HEART_SVG;
    img.alt = '';
    var x = Math.random() * (w - 32);
    img.style.left = x + 'px';
    img.style.top = h + 'px';
    heroHearts.appendChild(img);

    var dur = 3200 + Math.random() * 1600;
    var drift = (Math.random() * 60 - 30);
    var start = performance.now();
    function anim(t) {
      var p = (t - start) / dur;
      if (p >= 1 || !img.parentElement) { img.remove(); return; }
      img.style.transform = 'translate(' + (drift * p) + 'px,' + (-h * 1.15 * p) + 'px)';
      requestAnimationFrame(anim);
    }
    requestAnimationFrame(anim);
    img.addEventListener('click', function () {
      if (img.classList.contains('popped')) return;
      img.classList.add('popped');
      score++;
      scoreEl.textContent = '♥ ' + score;
      blip(1200, .08, 'square', .06);
      setTimeout(function () { blip(1600, .08, 'square', .06); }, 60);
      setTimeout(function () { img.remove(); }, 280);
    });
  }
  var heartTimer = setInterval(spawnHeart, 1800);
  // pause spawning when tab hidden (saves battery, avoids buildup)
  document.addEventListener('visibilitychange', function () {
    clearInterval(heartTimer);
    if (!document.hidden) heartTimer = setInterval(spawnHeart, 1800);
  });

  // ---------- konami easter egg ----------
  (function () {
    var seq = ['ArrowUp','ArrowUp','ArrowDown','ArrowDown','ArrowLeft','ArrowRight','ArrowLeft','ArrowRight','b','a'];
    var i = 0;
    window.addEventListener('keydown', function (e) {
      if (e.key === seq[i]) {
        i++;
        if (i === seq.length) { i = 0; showKonami(); }
      } else { i = 0; }
    });
  })();
  function showKonami() {
    var el = document.createElement('div');
    el.className = 'konami-banner';
    el.innerHTML = '♥ YOU FOUND IT ♥<br><span style="font-size:.5em">+50 love points</span>';
    el.style.cssText = 'position:fixed;inset:0;background:var(--cherry);color:#fdf6e7;display:flex;flex-direction:column;align-items:center;justify-content:center;font-family:var(--font-display);font-weight:800;font-size:clamp(24px,6vw,56px);text-align:center;z-index:9000;';
    document.body.appendChild(el);
    blip(1200, .2, 'sawtooth', .08);
    setTimeout(function () { blip(1800, .2, 'sawtooth', .08); }, 200);
    setTimeout(function () { el.remove(); }, 2200);
  }

  // ---------- pinball: lazy-loaded so it never delays first paint ----------
  var pinballLoaded = false;
  var playBtn = document.getElementById('playPinballBtn');
  var modal = document.getElementById('pinballModal');
  var closeBtn = document.getElementById('closePinball');
  playBtn.addEventListener('click', function () {
    modal.hidden = false;
    if (!pinballLoaded) {
      pinballLoaded = true;
      var s = document.createElement('script');
      s.src = 'assets/pinball.js';
      s.onload = function () { window.__initPinball(blip); };
      document.body.appendChild(s);
    } else if (window.__resumePinball) {
      window.__resumePinball();
    }
  });
  closeBtn.addEventListener('click', function () {
    modal.hidden = true;
    if (window.__pausePinball) window.__pausePinball();
  });
  modal.addEventListener('click', function (e) {
    if (e.target === modal) { modal.hidden = true; if (window.__pausePinball) window.__pausePinball(); }
  });
})();
