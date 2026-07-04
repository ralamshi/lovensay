// lovensay pinball — vanilla canvas, loaded lazily only when "Play" is clicked.
(function () {
  'use strict';

  var W = 360, H = 600;
  var DIV_X = 330;            // divider between playfield and launch lane
  var LANE_CX = 345;          // launch lane centre
  var PF_RIGHT = DIV_X;       // playfield right edge
  var BALL_START_X = LANE_CX;
  var BALL_START_Y = H - 58;
  var FLIP_Y = 510;
  var FLIP_MID = 164;
  var FLIP_LEN = 68;
  var PIVOT_L = FLIP_MID - 86;
  var PIVOT_R = FLIP_MID + 86;

  var canvas, ctx, blip;
  var raf = null;
  var running = false;
  var s = null;
  var dots = []; // decorative background dots, generated once

  // walls shared by every level: lane divider, top-right deflector, inlane guides
  function sharedWalls() {
    return [
      { x1: DIV_X, y1: 112, x2: DIV_X, y2: H - 8 },          // lane divider
      { x1: 352, y1: 72, x2: 296, y2: 20 },                  // deflector: lane → playfield
      { x1: 22, y1: 436, x2: PIVOT_L - 6, y2: FLIP_Y - 6 },  // left inlane guide
      { x1: 310, y1: 436, x2: PIVOT_R + 6, y2: FLIP_Y - 6 }, // right inlane guide
    ];
  }

  function buildLevel(n) {
    var pf = { bumpers: [], targets: [], slings: [], walls: [], rollover: [] };
    pf.slings.push({ ax: 86, ay: 430, bx: 120, by: 466, cx: 86, cy: 474, color: '#e57067', hit: 0 });
    pf.slings.push({ ax: 242, ay: 430, bx: 208, by: 466, cx: 242, cy: 474, color: '#e57067', hit: 0 });

    if (n === 1) {
      pf.bumpers.push({ x: 90, y: 190, r: 24, color: '#c0392b', pts: 100, hit: 0, label: '♥' });
      pf.bumpers.push({ x: 170, y: 155, r: 24, color: '#f5c451', pts: 100, hit: 0, label: '☆' });
      pf.bumpers.push({ x: 245, y: 200, r: 22, color: '#4ea860', pts: 100, hit: 0, label: '♪' });
      pf.bumpers.push({ x: 165, y: 255, r: 20, color: '#bb8a5b', pts: 150, hit: 0, label: '♥' });
      for (var i = 0; i < 5; i++) pf.rollover.push({ x: 50 + i * 46, y: 86, w: 30, h: 9, lit: false, pts: 500 });
      for (var j = 0; j < 3; j++) pf.targets.push({ x: 96 + j * 52, y: 330, w: 36, h: 10, color: '#fff7e2', alive: true, pts: 200 });
    } else if (n === 2) {
      pf.bumpers.push({ x: 80, y: 165, r: 22, color: '#c0392b', pts: 150, hit: 0, label: '♥' });
      pf.bumpers.push({ x: 80, y: 235, r: 22, color: '#e57067', pts: 150, hit: 0, label: '♥' });
      pf.bumpers.push({ x: 250, y: 165, r: 22, color: '#f5c451', pts: 150, hit: 0, label: '☆' });
      pf.bumpers.push({ x: 250, y: 235, r: 22, color: '#4ea860', pts: 150, hit: 0, label: '♪' });
      pf.bumpers.push({ x: 165, y: 290, r: 28, color: '#bb8a5b', pts: 400, hit: 0, label: 'L' });
      pf.walls.push({ x1: 115, y1: 330, x2: 65, y2: 370 });
      pf.walls.push({ x1: 215, y1: 330, x2: 265, y2: 370 });
      for (var k = 0; k < 3; k++) pf.targets.push({ x: 20, y: 130 + k * 38, w: 10, h: 28, color: '#e57067', alive: true, pts: 300 });
      for (var m = 0; m < 3; m++) pf.targets.push({ x: PF_RIGHT - 30, y: 130 + m * 38, w: 10, h: 28, color: '#f5c451', alive: true, pts: 300 });
      for (var i2 = 0; i2 < 5; i2++) pf.rollover.push({ x: 50 + i2 * 46, y: 86, w: 28, h: 9, lit: false, pts: 300 });
    } else {
      var pal = ['#c0392b', '#f5c451', '#4ea860', '#e57067', '#bb8a5b'];
      for (var b = 0; b < 7; b++) {
        pf.bumpers.push({
          x: 55 + Math.random() * (PF_RIGHT - 110), y: 120 + Math.random() * 230,
          r: 16 + Math.random() * 12, color: pal[b % pal.length], pts: 250, hit: 0, label: '♥',
        });
      }
      pf.walls.push({ x1: 65, y1: 360, x2: 115, y2: 400 });
      pf.walls.push({ x1: 265, y1: 360, x2: 215, y2: 400 });
      for (var i3 = 0; i3 < 5; i3++) pf.rollover.push({ x: 50 + i3 * 46, y: 84, w: 28, h: 9, lit: false, pts: 400 });
      for (var t = 0; t < 4; t++) pf.targets.push({ x: 70 + t * 50, y: 418, w: 34, h: 10, color: '#fff7e2', alive: true, pts: 350 });
    }
    pf.walls = pf.walls.concat(sharedWalls());
    return pf;
  }

  function resetGame(level) {
    s = {
      ball: { x: BALL_START_X, y: BALL_START_Y, vx: 0, vy: 0, r: 8, launched: false },
      flipL: { angle: 0.22, target: 0.22 },
      flipR: { angle: -0.22, target: -0.22 },
      plunger: { held: false, charge: 0 },
      pf: buildLevel(level || 1),
      score: 0, balls: 3, level: level || 1, mult: 1,
      flashes: [], texts: [], combo: 0, comboTimer: 0,
      msg: '', frame: 0,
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
    s.ball.x = BALL_START_X; s.ball.y = BALL_START_Y + c * 26;
    s.ball.vx = 0;
    s.ball.vy = -(17 + c * 2.5); // must reach the top deflector to enter the field
    s.ball.launched = true;
    s.plunger.held = false;
    s.plunger.charge = 0;
    blip(300 + c * 500, .12, 'square', .06);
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

  function wallCollide(w) {
    var b = s.ball;
    var dx = w.x2 - w.x1, dy = w.y2 - w.y1, len2 = dx * dx + dy * dy;
    var tt = ((b.x - w.x1) * dx + (b.y - w.y1) * dy) / len2;
    tt = Math.max(0, Math.min(1, tt));
    var cx = w.x1 + dx * tt, cy = w.y1 + dy * tt;
    var ddx = b.x - cx, ddy = b.y - cy, dist = Math.hypot(ddx, ddy);
    if (dist < b.r + 4) {
      var nx = ddx / dist || 0, ny = ddy / dist || -1;
      b.x = cx + nx * (b.r + 4); b.y = cy + ny * (b.r + 4);
      var dot = b.vx * nx + b.vy * ny;
      b.vx = (b.vx - 2 * dot * nx) * 0.86;
      b.vy = (b.vy - 2 * dot * ny) * 0.86;
    }
  }

  function flipCollide(fx, fy, angle, dir, active) {
    var b = s.ball;
    // tip position mirrors the render transform (rotate(angle) → scale(dir,1))
    var ex = fx + dir * FLIP_LEN * Math.cos(angle);
    var ey = fy + dir * FLIP_LEN * Math.sin(angle);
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
      if (active) {
        b.vy -= 10 + Math.random() * 3;
        b.vx += dir * (2.5 + Math.random() * 2.5);
        blip(180, .08, 'square', .05);
      }
    }
  }

  function tick() {
    if (!running) return;
    var b = s.ball, pf = s.pf;
    s.frame++;

    if (s.plunger.held && !b.launched) {
      s.plunger.charge = Math.min(1, s.plunger.charge + 0.018);
      b.y = BALL_START_Y + s.plunger.charge * 26;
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
      if (sp > 21) { b.vx *= 21 / sp; b.vy *= 21 / sp; }

      var inLane = b.x > DIV_X;
      // outer boundaries
      if (b.x < b.r + 16) { b.x = b.r + 16; b.vx = Math.abs(b.vx) * 0.82; }
      if (b.x > W - 8 - b.r) { b.x = W - 8 - b.r; b.vx = -Math.abs(b.vx) * 0.82; }
      if (b.y < b.r + 16) { b.y = b.r + 16; b.vy = Math.abs(b.vy) * 0.8; }

      if (!inLane) {
        pf.rollover.forEach(function (r) {
          if (!r.lit && b.x + b.r > r.x && b.x - b.r < r.x + r.w && b.y + b.r > r.y && b.y - b.r < r.y + r.h) {
            r.lit = true;
            s.score += r.pts * s.mult;
            s.texts.push({ x: b.x, y: b.y, txt: '+' + r.pts, t: 0 });
            blip(900, .06, 'sine', .05);
            if (pf.rollover.every(function (r2) { return r2.lit; })) {
              s.score += 3000 * s.mult;
              s.mult = Math.min(s.mult + 1, 6);
              s.texts.push({ x: 165, y: 150, txt: '×' + s.mult + ' MULTI!', t: 0, big: true });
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
            blip(500 + Math.random() * 300, .05, 'square', .05);
            updateHud();
          }
        });

        pf.slings.forEach(function (sl) {
          var cxs = (sl.ax + sl.bx + sl.cx) / 3, cys = (sl.ay + sl.by + sl.cy) / 3;
          var d = Math.hypot(b.x - cxs, b.y - cys);
          if (d < b.r + 22) {
            var nx = (b.x - cxs) / d, ny = (b.y - cys) / d;
            b.x = cxs + nx * (b.r + 22); b.y = cys + ny * (b.r + 22);
            var dot = b.vx * nx + b.vy * ny;
            b.vx = (b.vx - 2 * dot * nx) * 1.3;
            b.vy = (b.vy - 2 * dot * ny) * 1.3;
            sl.hit = 10;
            s.score += 75 * s.mult;
            blip(700, .04, 'square', .04);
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
            blip(1100, .07, 'square', .05);
            updateHud();
          }
        });
      }

      pf.walls.forEach(wallCollide);

      flipCollide(PIVOT_L, FLIP_Y, s.flipL.angle, 1, s.flipL.target < -0.3);
      flipCollide(PIVOT_R, FLIP_Y, s.flipR.angle, -1, s.flipR.target > 0.3);

      if (b.y > H + 30) {
        s.balls--;
        b.x = BALL_START_X; b.y = BALL_START_Y; b.vx = 0; b.vy = 0; b.launched = false;
        s.combo = 0; s.mult = 1;
        s.msg = s.balls > 0 ? 'HOLD LAUNCH TO CHARGE' : 'GAME OVER — TAP RESET';
        updateHud();
        blip(160, .25, 'sawtooth', .05);
        setTimeout(function () { if (s && s.balls > 0) s.msg = ''; }, 1800);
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
        blip(880, .1, 'sine', .06);
        setTimeout(function () { blip(1320, .15, 'sine', .06); }, 120);
        setTimeout(function () { if (s) s.msg = ''; }, 1800);
      }
    }

    s.flipL.angle += (s.flipL.target - s.flipL.angle) * 0.35;
    s.flipR.angle += (s.flipR.target - s.flipR.angle) * 0.35;

    render();
    raf = requestAnimationFrame(tick);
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

    // warm gradient background
    var bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#221208'); bg.addColorStop(.5, '#160d06'); bg.addColorStop(1, '#0d0804');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

    // soft centre glow
    var glow = ctx.createRadialGradient(165, 260, 30, 165, 280, 320);
    glow.addColorStop(0, 'rgba(187,138,91,.14)'); glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);

    // decorative dots
    ctx.fillStyle = 'rgba(187,138,91,.10)';
    dots.forEach(function (d) {
      ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2); ctx.fill();
    });

    // big faint heart in the middle of the playfield
    ctx.save();
    ctx.translate(165, 300);
    ctx.beginPath();
    ctx.moveTo(0, 48);
    ctx.bezierCurveTo(-84, -12, -48, -72, 0, -30);
    ctx.bezierCurveTo(48, -72, 84, -12, 0, 48);
    ctx.fillStyle = 'rgba(192,57,43,.09)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(192,57,43,.18)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.restore();

    // top arch + lamps
    ctx.strokeStyle = '#bb8a5b'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(164, 160, 138, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
    ctx.strokeStyle = 'rgba(187,138,91,.35)'; ctx.lineWidth = 1.5;
    ctx.setLineDash([2, 5]);
    ctx.beginPath(); ctx.arc(164, 160, 126, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
    ctx.setLineDash([]);
    var n = pf.rollover.length;
    for (var li = 0; li < n; li++) {
      var la = Math.PI * 1.18 + (Math.PI * 0.64) * (li / (n - 1));
      var lx = 164 + 138 * Math.cos(la), ly = 160 + 138 * Math.sin(la);
      var lit = pf.rollover[li].lit;
      if (lit) {
        var lh = ctx.createRadialGradient(lx, ly, 0, lx, ly, 12);
        lh.addColorStop(0, 'rgba(245,196,81,.8)'); lh.addColorStop(1, 'rgba(245,196,81,0)');
        ctx.fillStyle = lh; ctx.beginPath(); ctx.arc(lx, ly, 12, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = lit ? '#f5c451' : '#2a1d12';
      ctx.strokeStyle = '#4a3020'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(lx, ly, 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.font = 'bold 11px monospace'; ctx.fillStyle = '#f5c451';
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    ctx.fillText('✿ L O V E N S A Y ✿', 164, 20);

    // rollover pills
    var LANE_LABELS = ['L', 'O', 'V', 'E', 'S'];
    pf.rollover.forEach(function (ro, i) {
      var rx = ro.x, ry = ro.y, rw = ro.w, rh = ro.h;
      if (ro.lit) {
        var halo = ctx.createRadialGradient(rx + rw / 2, ry + rh / 2, 0, rx + rw / 2, ry + rh / 2, rw);
        halo.addColorStop(0, 'rgba(245,196,81,.45)'); halo.addColorStop(1, 'rgba(245,196,81,0)');
        ctx.fillStyle = halo;
        ctx.beginPath(); ctx.arc(rx + rw / 2, ry + rh / 2, rw, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = ro.lit ? '#f5c451' : '#241708';
      ctx.strokeStyle = ro.lit ? '#c0392b' : '#4a3020'; ctx.lineWidth = 1.5;
      roundedRect(rx, ry, rw, rh, 4); ctx.fill(); ctx.stroke();
      ctx.fillStyle = ro.lit ? '#1c120a' : '#5a3a1f';
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(LANE_LABELS[i] || '•', rx + rw / 2, ry + rh / 2 + 0.5);
    });

    // walls (incl. divider, deflector, inlane guides)
    pf.walls.forEach(function (w) {
      ctx.strokeStyle = 'rgba(187,138,91,.28)'; ctx.lineWidth = 11; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(w.x1, w.y1); ctx.lineTo(w.x2, w.y2); ctx.stroke();
      ctx.strokeStyle = '#bb8a5b'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(w.x1, w.y1); ctx.lineTo(w.x2, w.y2); ctx.stroke();
    });

    // targets
    pf.targets.forEach(function (t) {
      if (!t.alive) {
        ctx.strokeStyle = 'rgba(255,247,226,.15)'; ctx.lineWidth = 1;
        ctx.strokeRect(t.x, t.y, t.w, t.h);
        return;
      }
      ctx.shadowColor = t.color; ctx.shadowBlur = 7;
      ctx.fillStyle = t.color; ctx.fillRect(t.x, t.y, t.w, t.h);
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 1;
      ctx.strokeRect(t.x, t.y, t.w, t.h);
    });

    // slingshots
    pf.slings.forEach(function (sl) {
      var lit = sl.hit > 0;
      ctx.shadowColor = sl.color; ctx.shadowBlur = lit ? 16 : 4;
      ctx.fillStyle = lit ? '#fff7e2' : sl.color;
      ctx.beginPath(); ctx.moveTo(sl.ax, sl.ay); ctx.lineTo(sl.bx, sl.by); ctx.lineTo(sl.cx, sl.cy);
      ctx.closePath(); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255,255,255,.3)'; ctx.lineWidth = 1.5; ctx.stroke();
      if (sl.hit > 0) sl.hit--;
    });

    // bumpers
    pf.bumpers.forEach(function (bm) {
      var lit = bm.hit > 0;
      ctx.shadowColor = bm.color; ctx.shadowBlur = lit ? 20 : 6;
      ctx.fillStyle = '#1c120a';
      ctx.beginPath(); ctx.arc(bm.x, bm.y, bm.r + 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = lit ? '#fff7e2' : bm.color;
      ctx.beginPath(); ctx.arc(bm.x, bm.y, bm.r, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = lit ? bm.color : 'rgba(255,255,255,.3)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(bm.x, bm.y, bm.r - 5, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = lit ? bm.color : '#fff7e2';
      ctx.font = 'bold ' + (bm.r < 18 ? 10 : 13) + 'px sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(bm.label, bm.x, bm.y);
      if (bm.hit > 0) bm.hit--;
    });

    // flash rings
    for (var fi = s.flashes.length - 1; fi >= 0; fi--) {
      var f = s.flashes[fi]; f.t += 0.09;
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r + f.t * 40, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(245,196,81,' + (1 - f.t) + ')'; ctx.lineWidth = 3; ctx.stroke();
      if (f.t >= 1) s.flashes.splice(fi, 1);
    }

    // floating score texts
    s.texts.forEach(function (ft) {
      var a = 1 - ft.t / 55;
      ctx.fillStyle = ft.big ? 'rgba(245,196,81,' + a + ')' : 'rgba(253,246,231,' + a + ')';
      ctx.font = (ft.big ? 'bold 16px monospace' : 'bold 11px monospace');
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(ft.txt, ft.x, ft.y - ft.t * 0.8);
    });

    // flippers
    drawFlip(PIVOT_L, FLIP_Y, s.flipL.angle, 1);
    drawFlip(PIVOT_R, FLIP_Y, s.flipR.angle, -1);

    // launch lane
    ctx.fillStyle = '#170e07';
    ctx.fillRect(DIV_X + 3, 14, W - DIV_X - 11, H - 22);
    // lane dotted centre line
    ctx.strokeStyle = 'rgba(187,138,91,.2)'; ctx.lineWidth = 1;
    ctx.setLineDash([2, 6]);
    ctx.beginPath(); ctx.moveTo(LANE_CX, 90); ctx.lineTo(LANE_CX, BALL_START_Y - 20); ctx.stroke();
    ctx.setLineDash([]);

    if (!b.launched) {
      var c = s.plunger.charge;
      // spring below the ball
      var topY = b.y + b.r + 3;
      var botY = H - 18;
      var coils = 5, springH = botY - topY;
      ctx.strokeStyle = c > 0.66 ? '#c0392b' : (c > 0.33 ? '#f5c451' : '#bb8a5b');
      ctx.lineWidth = 2.5; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(LANE_CX, topY);
      for (var ci = 0; ci <= coils; ci++) {
        var cy2 = topY + (springH * ci / coils);
        var cx2 = LANE_CX + (ci % 2 === 0 ? -7 : 7);
        ctx.lineTo(cx2, cy2);
      }
      ctx.lineTo(LANE_CX, botY);
      ctx.stroke();
      // pulsing hint arrow
      var pulse = 0.5 + 0.5 * Math.sin(s.frame * 0.12);
      ctx.fillStyle = 'rgba(245,196,81,' + (0.35 + 0.6 * pulse) + ')';
      ctx.font = 'bold 13px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('▲', LANE_CX, BALL_START_Y - 42);
    }

    // outer frame (covers whole board incl. lane)
    ctx.strokeStyle = '#4a3020'; ctx.lineWidth = 12;
    ctx.strokeRect(6, 6, W - 12, H - 12);
    ctx.strokeStyle = '#bb8a5b'; ctx.lineWidth = 2;
    ctx.strokeRect(13, 13, W - 26, H - 26);

    // ball (drawn last, above frame edge shadows)
    var bGrad = ctx.createRadialGradient(b.x - 2, b.y - 3, 1, b.x, b.y, b.r);
    bGrad.addColorStop(0, '#fff'); bGrad.addColorStop(.4, '#fdf6e7'); bGrad.addColorStop(1, '#c8a87a');
    ctx.shadowColor = 'rgba(255,255,255,.35)'; ctx.shadowBlur = 8;
    ctx.fillStyle = bGrad;
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(0,0,0,.3)'; ctx.lineWidth = 1; ctx.stroke();

    var msgEl = document.getElementById('pinballMsg');
    if (msgEl) { msgEl.textContent = s.msg; msgEl.style.display = s.msg ? 'block' : 'none'; }
  }

  function drawFlip(x, y, angle, dir) {
    ctx.save();
    ctx.translate(x, y); ctx.rotate(angle); ctx.scale(dir, 1);
    ctx.shadowColor = '#c0392b'; ctx.shadowBlur = 8;
    var grad = ctx.createLinearGradient(0, -10, 0, 12);
    grad.addColorStop(0, '#e57067'); grad.addColorStop(1, '#c0392b');
    ctx.fillStyle = grad;
    ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.quadraticCurveTo(FLIP_LEN * 0.5, -9, FLIP_LEN, -3);
    ctx.arc(FLIP_LEN, 0, 4, -Math.PI / 2, Math.PI / 2);
    ctx.quadraticCurveTo(FLIP_LEN * 0.5, 6, 0, 12);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#1c120a';
    ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#bb8a5b'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, 4.5, 0, Math.PI * 2); ctx.stroke();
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

    // pre-generate background dots (playfield only)
    dots = [];
    for (var i = 0; i < 60; i++) {
      dots.push({ x: 24 + Math.random() * (PF_RIGHT - 44), y: 120 + Math.random() * 330, r: Math.random() * 1.4 + 0.4 });
    }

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
