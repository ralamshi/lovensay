// lovensay pinball — vanilla canvas, loaded lazily only when "Play" is clicked.
(function () {
  'use strict';

  var W = 360, H = 600;
  var LANE_W = 26;
  var PF_RIGHT = W - LANE_W - 6;
  var BALL_START_X = W - 28;
  var BALL_START_Y = H - 55;
  var FLIP_Y = 510;
  var FLIP_MID = PF_RIGHT / 2;

  var canvas, ctx, blip;
  var raf = null;
  var running = false;
  var s = null; // game state

  function buildLevel(n) {
    var pf = { bumpers: [], targets: [], slings: [], walls: [], rollover: [] };
    pf.slings.push({ ax: 52, ay: 420, bx: 96, by: 462, cx: 52, cy: 470, color: '#e57067', hit: 0 });
    pf.slings.push({ ax: PF_RIGHT - 52, ay: 420, bx: PF_RIGHT - 96, by: 462, cx: PF_RIGHT - 52, cy: 470, color: '#e57067', hit: 0 });

    if (n === 1) {
      pf.bumpers.push({ x: 80, y: 190, r: 24, color: '#c0392b', pts: 100, hit: 0, label: '♥' });
      pf.bumpers.push({ x: 190, y: 160, r: 24, color: '#f5c451', pts: 100, hit: 0, label: '☆' });
      pf.bumpers.push({ x: 260, y: 200, r: 22, color: '#4ea860', pts: 100, hit: 0, label: '♪' });
      pf.bumpers.push({ x: 155, y: 260, r: 20, color: '#bb8a5b', pts: 150, hit: 0, label: '♥' });
      for (var i = 0; i < 5; i++) pf.rollover.push({ x: 42 + i * 48, y: 88, w: 30, h: 8, lit: false, pts: 500 });
      for (var j = 0; j < 3; j++) pf.targets.push({ x: 96 + j * 52, y: 330, w: 36, h: 10, color: '#fff7e2', alive: true, pts: 200 });
    } else if (n === 2) {
      pf.bumpers.push({ x: 75, y: 160, r: 22, color: '#c0392b', pts: 150, hit: 0, label: '♥' });
      pf.bumpers.push({ x: 75, y: 230, r: 22, color: '#e57067', pts: 150, hit: 0, label: '♥' });
      pf.bumpers.push({ x: 245, y: 160, r: 22, color: '#f5c451', pts: 150, hit: 0, label: '☆' });
      pf.bumpers.push({ x: 245, y: 230, r: 22, color: '#4ea860', pts: 150, hit: 0, label: '♪' });
      pf.bumpers.push({ x: 160, y: 290, r: 28, color: '#bb8a5b', pts: 400, hit: 0, label: 'L' });
      pf.walls.push({ x1: 110, y1: 320, x2: 60, y2: 360 });
      pf.walls.push({ x1: 210, y1: 320, x2: 260, y2: 360 });
      for (var k = 0; k < 3; k++) pf.targets.push({ x: 14, y: 130 + k * 38, w: 10, h: 28, color: '#e57067', alive: true, pts: 300 });
      for (var m = 0; m < 3; m++) pf.targets.push({ x: PF_RIGHT - 24, y: 130 + m * 38, w: 10, h: 28, color: '#f5c451', alive: true, pts: 300 });
      for (var i2 = 0; i2 < 5; i2++) pf.rollover.push({ x: 42 + i2 * 46, y: 86, w: 28, h: 8, lit: false, pts: 300 });
    } else {
      var pal = ['#c0392b', '#f5c451', '#4ea860', '#e57067', '#bb8a5b'];
      for (var b = 0; b < 7; b++) {
        pf.bumpers.push({
          x: 45 + Math.random() * (PF_RIGHT - 90), y: 100 + Math.random() * 260,
          r: 16 + Math.random() * 12, color: pal[b % pal.length], pts: 250, hit: 0, label: '♥',
        });
      }
      pf.walls.push({ x1: 60, y1: 360, x2: 110, y2: 405 });
      pf.walls.push({ x1: PF_RIGHT - 60, y1: 360, x2: PF_RIGHT - 110, y2: 405 });
      for (var i3 = 0; i3 < 5; i3++) pf.rollover.push({ x: 42 + i3 * 48, y: 84, w: 28, h: 8, lit: false, pts: 400 });
      for (var t = 0; t < 4; t++) pf.targets.push({ x: 62 + t * 50, y: 420, w: 34, h: 10, color: '#fff7e2', alive: true, pts: 350 });
    }
    return pf;
  }

  function resetGame(level) {
    s = {
      ball: { x: BALL_START_X, y: BALL_START_Y, vx: 0, vy: 0, r: 9, launched: false },
      flipL: { angle: 0.22, target: 0.22 },
      flipR: { angle: -0.22, target: -0.22 },
      plunger: { held: false, charge: 0 },
      pf: buildLevel(level || 1),
      score: 0, balls: 3, level: level || 1, mult: 1,
      flashes: [], texts: [], combo: 0, comboTimer: 0,
      msg: '',
    };
    updateHud();
  }

  function updateHud() {
    var hud = document.getElementById('pinballHud');
    if (!hud) return;
    hud.querySelector('.js-score').textContent = String(s.score).padStart(7, '0');
    hud.querySelector('.js-level').textContent = 'LV ' + s.level;
    hud.querySelector('.js-mult').textContent = '×' + s.mult;
    hud.querySelector('.js-balls').textContent = '♥'.repeat(Math.max(s.balls, 0)) || '—';
  }

  function launchBall() {
    if (s.ball.launched || s.balls <= 0) return;
    var c = s.plunger.charge;
    s.ball.x = BALL_START_X; s.ball.y = BALL_START_Y;
    s.ball.vx = -0.5 - c * 2.5;
    s.ball.vy = -(8 + c * 9);
    s.ball.launched = true;
    s.plunger.held = false;
    s.plunger.charge = 0;
  }

  // ---------- input ----------
  function onKeyDown(e) {
    if (!running || !s) return;
    if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') { s.flipL.target = -0.48; e.preventDefault(); }
    if (e.key === 'l' || e.key === 'L' || e.key === 'ArrowRight') { s.flipR.target = 0.48; e.preventDefault(); }
    if ((e.key === ' ' || e.key === 'ArrowUp') && !s.ball.launched && s.balls > 0) {
      e.preventDefault();
      s.plunger.held = true;
    }
  }
  function onKeyUp(e) {
    if (!s) return;
    if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') s.flipL.target = 0.22;
    if (e.key === 'l' || e.key === 'L' || e.key === 'ArrowRight') s.flipR.target = -0.22;
    if ((e.key === ' ' || e.key === 'ArrowUp') && s.plunger.held) {
      e.preventDefault();
      launchBall();
    }
  }
  function bindTouch(id, onDown, onUp) {
    var el = document.getElementById(id);
    if (!el) return;
    var down = function (e) { e.preventDefault(); onDown(); };
    var up = function (e) { e.preventDefault(); onUp(); };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointerleave', up);
    el.addEventListener('pointercancel', up);
  }

  function tick() {
    if (!running) return;
    var b = s.ball, pf = s.pf;

    if (s.plunger.held && !b.launched) {
      s.plunger.charge = Math.min(1, s.plunger.charge + 0.018);
      b.y = BALL_START_Y + s.plunger.charge * 30;
    }
    if (s.comboTimer > 0) s.comboTimer--; else s.combo = 0;

    for (var ti = s.texts.length - 1; ti >= 0; ti--) {
      s.texts[ti].t++;
      if (s.texts[ti].t > 55) s.texts.splice(ti, 1);
    }

    if (b.launched) {
      b.vy += 0.3; b.vx *= 0.9995;
      b.x += b.vx; b.y += b.vy;
      var sp = Math.hypot(b.vx, b.vy);
      if (sp > 18) { b.vx *= 18 / sp; b.vy *= 18 / sp; }

      if (b.x < b.r + 14) { b.x = b.r + 14; b.vx = Math.abs(b.vx) * 0.82; }
      if (b.x > PF_RIGHT - b.r) { b.x = PF_RIGHT - b.r; b.vx = -Math.abs(b.vx) * 0.82; }
      if (b.y < b.r + 14) { b.y = b.r + 14; b.vy = Math.abs(b.vy) * 0.8; }

      pf.rollover.forEach(function (r) {
        if (!r.lit && b.x + b.r > r.x && b.x - b.r < r.x + r.w && b.y + b.r > r.y && b.y - b.r < r.y + r.h) {
          r.lit = true;
          s.score += r.pts * s.mult;
          s.texts.push({ x: b.x, y: b.y, txt: '+' + r.pts, t: 0 });
          if (pf.rollover.every(function (r2) { return r2.lit; })) {
            s.score += 3000 * s.mult;
            s.mult = Math.min(s.mult + 1, 6);
            s.texts.push({ x: W / 2, y: 150, txt: '×' + s.mult + ' MULTI!', t: 0, big: true });
            pf.rollover.forEach(function (r2) { r2.lit = false; });
          }
          updateHud();
        }
      });

      pf.bumpers.forEach(function (bm) {
        var dx = b.x - bm.x, dy = b.y - bm.y, d = Math.hypot(dx, dy);
        if (d < b.r + bm.r) {
          var nx = dx / d || 0, ny = dy / d || -1;
          b.x = bm.x + nx * (b.r + bm.r + 1);
          b.y = bm.y + ny * (b.r + bm.r + 1);
          var dot = b.vx * nx + b.vy * ny;
          b.vx = (b.vx - 2 * dot * nx) * 1.22;
          b.vy = (b.vy - 2 * dot * ny) * 1.22;
          bm.hit = 12;
          s.combo++; s.comboTimer = 90;
          var pts = bm.pts * s.mult * (s.combo > 3 ? 2 : 1);
          s.score += pts;
          s.flashes.push({ x: bm.x, y: bm.y, r: bm.r, t: 0 });
          s.texts.push({ x: bm.x, y: bm.y - bm.r - 8, txt: '+' + pts, t: 0 });
          updateHud();
        }
      });

      pf.slings.forEach(function (sl) {
        var cxs = (sl.ax + sl.bx + sl.cx) / 3, cys = (sl.ay + sl.by + sl.cy) / 3;
        var d = Math.hypot(b.x - cxs, b.y - cys);
        if (d < b.r + 24) {
          var nx = (b.x - cxs) / d, ny = (b.y - cys) / d;
          b.x = cxs + nx * (b.r + 24); b.y = cys + ny * (b.r + 24);
          var dot = b.vx * nx + b.vy * ny;
          b.vx = (b.vx - 2 * dot * nx) * 1.32;
          b.vy = (b.vy - 2 * dot * ny) * 1.32;
          sl.hit = 10;
          s.score += 75 * s.mult;
          updateHud();
        }
      });

      pf.targets.forEach(function (t) {
        if (!t.alive) return;
        if (b.x + b.r > t.x && b.x - b.r < t.x + t.w && b.y + b.r > t.y && b.y - b.r < t.y + t.h) {
          t.alive = false;
          b.vy = -Math.abs(b.vy) * 0.88;
          var pts = t.pts * s.mult;
          s.score += pts;
          s.flashes.push({ x: t.x + t.w / 2, y: t.y + t.h / 2, r: 20, t: 0 });
          s.texts.push({ x: t.x + t.w / 2, y: t.y - 10, txt: '+' + pts, t: 0 });
          updateHud();
        }
      });

      pf.walls.forEach(function (w) {
        var dx = w.x2 - w.x1, dy = w.y2 - w.y1, len2 = dx * dx + dy * dy;
        var tt = ((b.x - w.x1) * dx + (b.y - w.y1) * dy) / len2;
        tt = Math.max(0, Math.min(1, tt));
        var cx = w.x1 + dx * tt, cy = w.y1 + dy * tt;
        var ddx = b.x - cx, ddy = b.y - cy, dist = Math.hypot(ddx, ddy);
        if (dist < b.r + 4) {
          var nx = ddx / dist || 0, ny = ddy / dist || -1;
          b.x = cx + nx * (b.r + 4); b.y = cy + ny * (b.r + 4);
          var dot = b.vx * nx + b.vy * ny;
          b.vx = (b.vx - 2 * dot * nx) * 0.88;
          b.vy = (b.vy - 2 * dot * ny) * 0.88;
        }
      });

      flipCollide(FLIP_MID - 22, FLIP_Y, s.flipL.angle, 1);
      flipCollide(FLIP_MID + 22, FLIP_Y, s.flipR.angle, -1);

      if (b.y > H + 40) {
        s.balls--;
        b.x = BALL_START_X; b.y = BALL_START_Y; b.vx = 0; b.vy = 0; b.launched = false;
        s.combo = 0; s.mult = 1;
        s.msg = s.balls > 0 ? 'HOLD SPACE TO CHARGE' : 'GAME OVER — TAP RESET';
        updateHud();
        setTimeout(function () { s.msg = ''; }, 1800);
      }

      var alive = pf.targets.filter(function (t) { return t.alive; });
      if (pf.targets.length > 0 && alive.length === 0) {
        var nextLv = s.level + 1;
        s.level = nextLv;
        s.pf = buildLevel(nextLv);
        s.balls = Math.min(s.balls + 1, 5);
        s.mult = 1;
        s.msg = nextLv <= 3 ? ('LEVEL ' + nextLv + '!') : ('LV ' + nextLv + ' — ENDLESS!');
        updateHud();
        setTimeout(function () { s.msg = ''; }, 1800);
      }
    }

    s.flipL.angle += (s.flipL.target - s.flipL.angle) * 0.35;
    s.flipR.angle += (s.flipR.target - s.flipR.angle) * 0.35;

    render();
    raf = requestAnimationFrame(tick);
  }

  function flipCollide(fx, fy, angle, dir) {
    var b = s.ball;
    var len = 72, ex = fx + Math.cos(angle) * len * dir, ey = fy + Math.sin(Math.abs(angle)) * len;
    var dx = ex - fx, dy = ey - fy, len2 = dx * dx + dy * dy;
    var tt = ((b.x - fx) * dx + (b.y - fy) * dy) / len2;
    tt = Math.max(0, Math.min(1, tt));
    var cx = fx + dx * tt, cy = fy + dy * tt;
    var ddx = b.x - cx, ddy = b.y - cy, dist = Math.hypot(ddx, ddy);
    if (dist < b.r + 7) {
      var nx = ddx / dist || 0, ny = ddy / dist || -1;
      b.x = cx + nx * (b.r + 7); b.y = cy + ny * (b.r + 7);
      var dot = b.vx * nx + b.vy * ny;
      b.vx = (b.vx - 2 * dot * nx) * 0.92;
      b.vy = (b.vy - 2 * dot * ny) * 0.92;
      var active = Math.abs(s.flipL.target) > 0.3 || Math.abs(s.flipR.target) > 0.3;
      if (active) {
        b.vy -= 9 + Math.random() * 3;
        b.vx += dir * (3 + Math.random() * 3);
      }
    }
  }

  function roundedRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y); ctx.arcTo(x + w, y, x + w, y + r, r);
    ctx.lineTo(x + w, y + h - r); ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
    ctx.lineTo(x + r, y + h); ctx.arcTo(x, y + h, x, y + h - r, r);
    ctx.lineTo(x, y + r); ctx.arcTo(x, y, x + r, y, r);
    ctx.closePath();
  }

  function render() {
    var b = s.ball, pf = s.pf;
    ctx.fillStyle = '#110b06'; ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = '#4a3020'; ctx.lineWidth = 14;
    ctx.strokeRect(7, 7, PF_RIGHT - 7, H - 14);
    ctx.strokeStyle = '#bb8a5b'; ctx.lineWidth = 2;
    ctx.strokeRect(14, 14, PF_RIGHT - 21, H - 28);

    ctx.strokeStyle = '#3d2a1a'; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.moveTo(PF_RIGHT, 60); ctx.lineTo(PF_RIGHT, H - 20); ctx.stroke();

    ctx.save();
    ctx.font = 'bold 11px monospace'; ctx.fillStyle = '#f5c451';
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    ctx.fillText('✿ LOVENSAY ✿', PF_RIGHT / 2, 18);
    ctx.restore();

    var LANE_LABELS = ['L', 'O', 'V', 'E', 'S', 'A', 'Y'];
    pf.rollover.forEach(function (ro, i) {
      var rx = ro.x, ry = ro.y, rw = ro.w, rh = ro.h;
      if (ro.lit) {
        ctx.beginPath(); ctx.arc(rx + rw / 2, ry + rh / 2, rw, 0, Math.PI * 2);
        var halo = ctx.createRadialGradient(rx + rw / 2, ry + rh / 2, 0, rx + rw / 2, ry + rh / 2, rw);
        halo.addColorStop(0, 'rgba(245,196,81,.5)'); halo.addColorStop(1, 'rgba(245,196,81,0)');
        ctx.fillStyle = halo; ctx.fill();
      }
      ctx.fillStyle = ro.lit ? '#f5c451' : '#2a1d12';
      ctx.strokeStyle = ro.lit ? '#c0392b' : '#4a3020'; ctx.lineWidth = 1.5;
      roundedRect(rx, ry, rw, rh, 3); ctx.fill(); ctx.stroke();
      ctx.fillStyle = ro.lit ? '#1c120a' : '#4a3020';
      ctx.font = 'bold ' + (rh + 4) + 'px monospace';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(LANE_LABELS[i] || '•', rx + rw / 2, ry + rh / 2);
    });

    ctx.strokeStyle = '#bb8a5b'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    pf.walls.forEach(function (w) {
      ctx.beginPath(); ctx.moveTo(w.x1, w.y1); ctx.lineTo(w.x2, w.y2); ctx.stroke();
    });

    pf.targets.forEach(function (t) {
      if (!t.alive) {
        ctx.strokeStyle = 'rgba(255,247,226,.2)'; ctx.lineWidth = 1;
        ctx.strokeRect(t.x, t.y, t.w, t.h);
        return;
      }
      ctx.fillStyle = t.color; ctx.fillRect(t.x, t.y, t.w, t.h);
      ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 1;
      ctx.strokeRect(t.x, t.y, t.w, t.h);
    });

    pf.slings.forEach(function (sl) {
      ctx.fillStyle = sl.hit > 0 ? '#fff7e2' : sl.color;
      ctx.beginPath(); ctx.moveTo(sl.ax, sl.ay); ctx.lineTo(sl.bx, sl.by); ctx.lineTo(sl.cx, sl.cy);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1.5; ctx.stroke();
      if (sl.hit > 0) sl.hit--;
    });

    pf.bumpers.forEach(function (bm) {
      var lit = bm.hit > 0;
      ctx.fillStyle = '#1c120a';
      ctx.beginPath(); ctx.arc(bm.x, bm.y, bm.r + 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = lit ? '#fff7e2' : bm.color;
      ctx.beginPath(); ctx.arc(bm.x, bm.y, bm.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = lit ? bm.color : 'rgba(255,255,255,.3)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(bm.x, bm.y, bm.r - 5, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = lit ? bm.color : '#fff7e2';
      ctx.font = 'bold ' + (bm.r < 18 ? 10 : 13) + 'px sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(bm.label, bm.x, bm.y);
      if (bm.hit > 0) bm.hit--;
    });

    for (var fi = s.flashes.length - 1; fi >= 0; fi--) {
      var f = s.flashes[fi]; f.t += 0.09;
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r + f.t * 40, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(245,196,81,' + (1 - f.t) + ')'; ctx.lineWidth = 3; ctx.stroke();
      if (f.t >= 1) s.flashes.splice(fi, 1);
    }

    s.texts.forEach(function (ft) {
      var a = 1 - ft.t / 55;
      ctx.fillStyle = ft.big ? 'rgba(245,196,81,' + a + ')' : 'rgba(253,246,231,' + a + ')';
      ctx.font = (ft.big ? 'bold 16px monospace' : 'bold 11px monospace');
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(ft.txt, ft.x, ft.y - ft.t * 0.8);
    });

    drawFlip(FLIP_MID - 22, FLIP_Y, s.flipL.angle, 1);
    drawFlip(FLIP_MID + 22, FLIP_Y, s.flipR.angle, -1);

    ctx.fillStyle = '#140d07';
    ctx.fillRect(PF_RIGHT + 7, 14, LANE_W - 7, H - 28);
    if (!b.launched) {
      var barH = 80, barY = H - 40 - barH;
      ctx.fillStyle = '#2a1d12';
      ctx.fillRect(PF_RIGHT + 10, barY, LANE_W - 14, barH);
      var fillH = barH * s.plunger.charge;
      var grad = ctx.createLinearGradient(0, barY + barH, 0, barY);
      grad.addColorStop(0, '#c0392b'); grad.addColorStop(.5, '#f5c451'); grad.addColorStop(1, '#4ea860');
      ctx.fillStyle = grad;
      ctx.fillRect(PF_RIGHT + 10, barY + barH - fillH, LANE_W - 14, fillH);
      ctx.strokeStyle = '#bb8a5b'; ctx.lineWidth = 1.5;
      ctx.strokeRect(PF_RIGHT + 10, barY, LANE_W - 14, barH);
    }

    var bGrad = ctx.createRadialGradient(b.x - 2, b.y - 3, 1, b.x, b.y, b.r);
    bGrad.addColorStop(0, '#fff'); bGrad.addColorStop(.4, '#fdf6e7'); bGrad.addColorStop(1, '#c8a87a');
    ctx.fillStyle = bGrad;
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.3)'; ctx.lineWidth = 1; ctx.stroke();

    var msgEl = document.getElementById('pinballMsg');
    if (msgEl) { msgEl.textContent = s.msg; msgEl.style.display = s.msg ? 'block' : 'none'; }
  }

  function drawFlip(x, y, angle, dir) {
    ctx.save();
    ctx.translate(x, y); ctx.rotate(angle); ctx.scale(dir, 1);
    ctx.fillStyle = '#c0392b';
    ctx.strokeStyle = 'rgba(255,255,255,.3)'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -10); ctx.quadraticCurveTo(36, -9, 72, -3);
    ctx.lineTo(72, 4); ctx.quadraticCurveTo(36, 6, 0, 12);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#1c120a';
    ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function start() {
    running = true;
    if (!raf) raf = requestAnimationFrame(tick);
  }
  function pause() {
    running = false;
    if (raf) { cancelAnimationFrame(raf); raf = null; }
  }

  window.__initPinball = function (blipFn) {
    blip = blipFn || function () {};
    canvas = document.getElementById('pinballCanvas');
    canvas.width = W; canvas.height = H;
    ctx = canvas.getContext('2d');

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    bindTouch('btnFlipLeft', function () { s.flipL.target = -0.48; }, function () { s.flipL.target = 0.22; });
    bindTouch('btnFlipRight', function () { s.flipR.target = 0.48; }, function () { s.flipR.target = -0.22; });
    bindTouch('btnLaunch',
      function () { if (!s.ball.launched && s.balls > 0) s.plunger.held = true; },
      function () { if (s.plunger.held) launchBall(); }
    );
    var resetBtn = document.getElementById('pinballReset');
    if (resetBtn) resetBtn.addEventListener('click', function () { resetGame(1); });

    resetGame(1);
    start();
  };
  window.__pausePinball = pause;
  window.__resumePinball = start;
})();
