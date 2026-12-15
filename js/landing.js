// Start page: pointer parallax, tilting app icon, poppable bubbles, warp into the site.
(() => {
  const { ui } = IS;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (id) => document.getElementById(id);
  const blobs = $('blobs'), icon = $('heroIcon'), face = $('heroFace'), enter = $('enter');
  const field = $('bubbles'), countEl = $('popCount'), warp = $('warp'), word = $('word');
  const contactEl = document.querySelector('.contact');

  face.insertAdjacentHTML('beforeend', ui.LOGO);

  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const themeColors = () => {
    const s = getComputedStyle(document.documentElement);
    return ['--i1', '--i2', '--i3', '--b3'].map((v) => s.getPropertyValue(v).trim());
  };

  // ---------- screen measuring ----------
  // Everything (bubble size, how many, how far the cursor pushes) is worked out from the
  // actual screen, so it fits a 280px folded phone, a 440px iPhone Pro Max, iPads, laptops,
  // 4K and ultrawide monitors. It re-measures when the window resizes or the phone rotates.
  const S = { W: 0, H: 0, rMin: 22, rMax: 40, target: 0, push: 90, obstacles: [] };

  function measure() {
    S.W = document.documentElement.clientWidth || innerWidth;
    S.H = innerHeight;
    const minDim = Math.min(S.W, S.H);
    // bubbles at least 44px across (comfortable to tap), bigger on big screens
    S.rMin = clamp(minDim * 0.028, 22, 46);
    S.rMax = S.rMin * 1.75;
    S.push = clamp(minDim * 0.12, 70, 150);
    S.obstacles = measureObstacles();
    // how much of the free space bubbles cover
    const avgR = (S.rMin + S.rMax) / 2;
    const blocked = S.obstacles.reduce((n, o) => n + (o.r - o.l) * (o.b - o.t), 0);
    const free = Math.max(0, S.W * S.H - blocked);
    const slowDevice = (navigator.hardwareConcurrency || 8) <= 4;
    // 9% of the free space: tested 6–25%, this felt the most minimal while still fun
    // (about 25 bubbles on a 14" MacBook, 7–8 on a phone)
    const FILL = 0.09;
    S.target = reduce ? 0 : clamp(Math.round((free * FILL) / (Math.PI * avgR * avgR)), 6, slowDevice ? 70 : 110);
    buildDensityGrid(free);
  }

  // A coarse grid over the screen. Each square knows how many bubbles it "should" hold
  // (fewer where the title or contact pill covers it). Every frame bubbles drift from
  // crowded squares into emptier ones, so the whole screen stays evenly filled: no side
  // ends up bunched, even after a resize or after the cursor has pushed them around.
  function buildDensityGrid(free) {
    const spacing = Math.sqrt(free / Math.max(1, S.target));
    S.spacing = spacing;
    const cell = clamp(spacing * 1.7, 90, 400);
    S.cols = Math.max(2, Math.round(S.W / cell));
    S.rows = Math.max(2, Math.round(S.H / cell));
    S.cw = S.W / S.cols; S.ch = S.H / S.rows;
    const n = S.cols * S.rows, open = new Float32Array(n);
    let openTotal = 0;
    for (let j = 0; j < S.rows; j++) for (let i = 0; i < S.cols; i++) {
      let ok = 0;
      for (let a = 0; a < 5; a++) for (let c = 0; c < 5; c++) {
        const x = (i + (a + 0.5) / 5) * S.cw, y = (j + (c + 0.5) / 5) * S.ch;
        if (!S.obstacles.some((o) => x > o.l && x < o.r && y > o.t && y < o.b)) ok++;
      }
      open[j * S.cols + i] = ok / 25;
      openTotal += ok / 25;
    }
    S.expect = new Float32Array(n);
    for (let k = 0; k < n; k++) S.expect[k] = openTotal ? (S.target * open[k]) / openTotal : 0;
    S.counts = new Float32Array(n);
    S.press = new Float32Array(n);
    S.tmp = new Float32Array(n);
  }

  // Crowding per square, blurred over its neighbours so the push responds to big
  // imbalances (a whole side too full) rather than random one-square wobbles.
  function updatePressure() {
    const { cols, rows, expect, counts, press, tmp } = S;
    for (let k = 0; k < press.length; k++) press[k] = expect[k] < 0.15 ? NaN : counts[k] / expect[k];
    for (let pass = 0; pass < 2; pass++) {
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        const k = j * cols + i;
        if (Number.isNaN(press[k])) { tmp[k] = NaN; continue; }
        let sum = 0, n = 0;
        for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
          const ii = i + di, jj = j + dj;
          if (ii < 0 || jj < 0 || ii >= cols || jj >= rows) continue;
          const v = press[jj * cols + ii];
          if (!Number.isNaN(v)) { sum += v; n++; }
        }
        tmp[k] = sum / n;
      }
      press.set(tmp);
    }
  }

  // Areas the bubbles keep out of: the title block and the contact pill.
  function measureObstacles() {
    const boxes = [];
    const heroParts = [...document.querySelectorAll('.hero > *')].map((el) => el.getBoundingClientRect()).filter((r) => r.width && r.height);
    if (heroParts.length) {
      const pad = clamp(Math.min(S.W, S.H) * 0.03, 10, 28);
      boxes.push({
        l: Math.min(...heroParts.map((r) => r.left)) - pad, r: Math.max(...heroParts.map((r) => r.right)) + pad,
        t: Math.min(...heroParts.map((r) => r.top)) - pad, b: Math.max(...heroParts.map((r) => r.bottom)) + pad,
      });
    }
    if (contactEl) {
      const r = contactEl.getBoundingClientRect();
      if (r.width) boxes.push({ l: r.left - 8, r: r.right + 8, t: r.top - 8, b: r.bottom + 8 });
    }
    return boxes;
  }

  // ---------- pointer / touch tracking ----------
  // Bubbles only dodge a cursor that's moving (or a finger that's touching). A mouse left
  // resting somewhere would otherwise keep that side of the screen empty forever.
  const pointer = { x: innerWidth / 2, y: innerHeight / 2, moved: 0, down: false };
  addEventListener('pointermove', (e) => { pointer.x = e.clientX; pointer.y = e.clientY; pointer.moved = performance.now(); });
  addEventListener('pointerdown', (e) => { pointer.x = e.clientX; pointer.y = e.clientY; pointer.moved = performance.now(); if (e.pointerType !== 'mouse') pointer.down = true; });
  addEventListener('pointerup', () => { pointer.down = false; });
  addEventListener('pointercancel', () => { pointer.down = false; });
  document.addEventListener('pointerleave', () => { pointer.moved = 0; pointer.down = false; });
  const pointerActive = (now) => pointer.down || now - pointer.moved < 1200;

  function parallax() {
    // capped, so a cursor position from before a resize/rotation can't over-tilt the icon
    const nx = clamp(pointer.x / S.W - 0.5, -0.5, 0.5), ny = clamp(pointer.y / S.H - 0.5, -0.5, 0.5);
    blobs.style.transform = `translate(${nx * -50}px, ${ny * -50}px)`;
    icon.style.transform = `perspective(700px) rotateX(${ny * -22}deg) rotateY(${nx * 26}deg)`;
    face.style.setProperty('--gx', `${50 + nx * 60}%`);
    face.style.setProperty('--gy', `${30 + ny * 60}%`);
  }

  // ---------- tap the icon: boing + new colour theme ----------
  icon.addEventListener('click', () => {
    face.classList.remove('boing'); void face.offsetWidth; face.classList.add('boing');
    ui.nextTheme();
    const r = icon.getBoundingClientRect();
    setTimeout(() => ui.burst(r.left + r.width / 2, r.top + r.height / 2, themeColors(), 14, 70, 130), 60);
    navigator.vibrate?.(8);
  });

  // ---------- rotating word ----------
  const WORDS = ['wildest', 'weirdest', 'next big', 'tiny', 'brilliant', 'half-baked', 'secret'];
  let wi = 0;
  if (!reduce) setInterval(() => {
    word.classList.add('out');
    setTimeout(() => { wi = (wi + 1) % WORDS.length; word.textContent = WORDS[wi]; word.classList.remove('out'); }, 220);
  }, 2200);

  // ---------- bubbles ----------
  const EMOJI = ['💡', '🚀', '🎨', '🧠', '🛠️', '🌱', '🎮', '📱', '✨', '🎸', '🍜', '🪐', '📚', '🧩', '🤖', '🌈'];
  const bubbles = [];
  let popped = 0;

  // How far a point is outside an obstacle box (negative = inside), plus the push direction.
  function boxGap(o, x, y) {
    const cx = clamp(x, o.l, o.r), cy = clamp(y, o.t, o.b);
    let dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy);
    if (d > 0) return { d, nx: dx / d, ny: dy / d };
    // inside: head for the nearest edge
    const edges = [[x - o.l, -1, 0], [o.r - x, 1, 0], [y - o.t, 0, -1], [o.b - y, 0, 1]].sort((a, b) => a[0] - b[0]);
    return { d: -edges[0][0], nx: edges[0][1], ny: edges[0][2] };
  }
  const blockedAt = (x, y, r) => S.obstacles.some((o) => boxGap(o, x, y).d < r + 6);

  // Pick the emptiest spot: try a handful of random points, keep the one furthest from
  // every other bubble. This spreads them over the whole screen from the very first frame.
  function place(b) {
    b.r = rand(S.rMin, S.rMax);
    b.el.style.width = b.el.style.height = `${b.r * 2}px`;
    b.el.style.fontSize = `${b.r * 0.85}px`;
    b.el.firstChild.textContent = pick(EMOJI);
    let best = null, bestScore = -Infinity;
    for (let i = 0; i < 24; i++) {
      const x = rand(b.r, Math.max(b.r, S.W - b.r)), y = rand(b.r, Math.max(b.r, S.H - b.r));
      if (blockedAt(x, y, b.r)) continue;
      let nearest = Infinity;
      for (const o of bubbles) if (o !== b && !o.popped && o.x !== undefined) nearest = Math.min(nearest, Math.hypot(o.x - x, o.y - y) - o.r);
      if (nearest > bestScore) { bestScore = nearest; best = { x, y }; }
    }
    if (!best) best = { x: rand(b.r, S.W - b.r), y: rand(b.r, S.H - b.r) };
    b.x = best.x; b.y = best.y;
    b.vx = rand(-0.5, 0.5); b.vy = rand(-0.5, 0.5);
    b.a = rand(0, Math.PI * 2); // wander direction
    b.popped = false;
  }

  function show(b) {
    place(b);
    b.el.classList.remove('pop', 'fade');
    b.el.classList.add('hidden');
    b.el.style.transform = `translate(${b.x - b.r}px, ${b.y - b.r}px)`;
    void b.el.offsetWidth;
    b.el.classList.remove('hidden');
  }

  function pop(b) {
    if (b.popped) return;
    b.popped = true;
    b.el.classList.add('pop');
    ui.burst(b.x, b.y, themeColors(), 10, 40, 95);
    popped++;
    countEl.textContent = popped;
    countEl.classList.remove('bump'); void countEl.offsetWidth; countEl.classList.add('bump');
    setTimeout(() => countEl.classList.remove('bump'), 250);
    navigator.vibrate?.(6);
    // a fresh bubble (new emoji, new emptiest spot) replaces it, unless the screen shrank meanwhile
    setTimeout(() => { if (b.el.isConnected) show(b); }, 900);
  }

  function addBubble() {
    const el = document.createElement('div');
    el.className = 'bubble';
    el.appendChild(document.createElement('span'));
    field.appendChild(el);
    const b = { el, popped: false };
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); pop(b); });
    bubbles.push(b);
    show(b);
  }

  // Match the number of bubbles to the screen: add some or take some away.
  function syncCount() {
    while (bubbles.length < S.target) addBubble();
    while (bubbles.length > S.target) bubbles.pop().el.remove();
    for (const b of bubbles) { // keep everyone on screen after a resize
      b.x = clamp(b.x, b.r, Math.max(b.r, S.W - b.r));
      b.y = clamp(b.y, b.r, Math.max(b.r, S.H - b.r));
    }
  }

  let last = performance.now();
  function tick(now) {
    // dt keeps speed the same on 60Hz, 90Hz, 120Hz (ProMotion) and 144Hz screens
    const dt = clamp((now - last) / 16.667, 0.25, 3);
    last = now;
    const { W, H, cols, rows, cw, ch, counts, press } = S;
    const live = bubbles.filter((b) => !b.popped);
    const pointerOn = pointerActive(now);

    // how crowded each grid square is compared with what it should hold
    counts.fill(0);
    for (const b of live) {
      b.ci = clamp(Math.floor(b.x / cw), 0, cols - 1);
      b.cj = clamp(Math.floor(b.y / ch), 0, rows - 1);
      counts[b.cj * cols + b.ci]++;
    }
    updatePressure();
    const crowd = (i, j, self) => {
      if (i < 0 || j < 0 || i >= cols || j >= rows) return self; // screen edge: no push
      const v = press[j * cols + i];
      return Number.isNaN(v) ? self : v;                          // under the title: no push
    };

    for (const b of live) {
      // 0. drift from crowded areas towards emptier ones (evens out the whole screen)
      const own = crowd(b.ci, b.cj, 1);
      const self = Number.isNaN(own) ? 1 : own;
      const gx = crowd(b.ci - 1, b.cj, self) - crowd(b.ci + 1, b.cj, self);
      const gy = crowd(b.ci, b.cj - 1, self) - crowd(b.ci, b.cj + 1, self);
      b.vx += clamp(gx, -2, 2) * 0.08 * dt;
      b.vy += clamp(gy, -2, 2) * 0.08 * dt;

      // 1. gentle wander in a slowly turning direction
      b.a += rand(-0.18, 0.18) * dt;
      b.vx += Math.cos(b.a) * 0.018 * dt;
      b.vy += Math.sin(b.a) * 0.018 * dt;

      // 2. move away from the cursor / finger
      if (pointerOn) {
        const dx = b.x - pointer.x, dy = b.y - pointer.y, d = Math.hypot(dx, dy), R = b.r + S.push;
        if (d < R && d > 0.1) { const f = (1 - d / R) * 1.1 * dt; b.vx += (dx / d) * f; b.vy += (dy / d) * f; }
      }

      // 3. stay out of the title block and the contact pill
      for (const o of S.obstacles) {
        const g = boxGap(o, b.x, b.y), reach = b.r + 30;
        if (g.d < reach) { const f = clamp((reach - g.d) / reach, 0, 2) * 0.6 * dt; b.vx += g.nx * f; b.vy += g.ny * f; }
      }

      // 4. soft walls, so nobody hugs the edges
      const m = b.r + 20;
      if (b.x < m) b.vx += ((m - b.x) / m) * 0.25 * dt;
      if (b.x > W - m) b.vx -= ((b.x - (W - m)) / m) * 0.25 * dt;
      if (b.y < m) b.vy += ((m - b.y) / m) * 0.25 * dt;
      if (b.y > H - m) b.vy -= ((b.y - (H - m)) / m) * 0.25 * dt;
    }

    // 5. personal space: bubbles gently push neighbours away. This is what spreads them
    //    evenly over the whole screen instead of bunching up in one part.
    for (let i = 0; i < live.length; i++) {
      const a = live[i];
      for (let j = i + 1; j < live.length; j++) {
        const c = live[j];
        const dx = c.x - a.x, dy = c.y - a.y;
        const reach = Math.max((a.r + c.r) * 2.2, S.spacing * 0.9); // fewer bubbles = more room each
        if (Math.abs(dx) > reach || Math.abs(dy) > reach) continue;
        const d = Math.hypot(dx, dy);
        if (d >= reach || d < 0.01) continue;
        const nx = dx / d, ny = dy / d;
        const f = (1 - d / reach) * 0.05 * dt;
        a.vx -= nx * f; a.vy -= ny * f; c.vx += nx * f; c.vy += ny * f;
        const min = a.r + c.r;
        if (d < min) { // actually touching: separate and bounce
          const push = (min - d) / 2;
          a.x -= nx * push; a.y -= ny * push; c.x += nx * push; c.y += ny * push;
          const rel = (c.vx - a.vx) * nx + (c.vy - a.vy) * ny;
          if (rel < 0) { a.vx += rel * nx; a.vy += rel * ny; c.vx -= rel * nx; c.vy -= rel * ny; }
        }
      }
    }

    const damp = Math.pow(0.965, dt);
    for (const b of live) {
      b.vx *= damp; b.vy *= damp;
      const sp = Math.hypot(b.vx, b.vy);
      if (sp > 6) { b.vx *= 6 / sp; b.vy *= 6 / sp; }
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx) * 0.6; }
      if (b.x > W - b.r) { b.x = W - b.r; b.vx = -Math.abs(b.vx) * 0.6; }
      if (b.y < b.r) { b.y = b.r; b.vy = Math.abs(b.vy) * 0.6; }
      if (b.y > H - b.r) { b.y = H - b.r; b.vy = -Math.abs(b.vy) * 0.6; }
      b.el.style.transform = `translate(${b.x - b.r}px, ${b.y - b.r}px)`;
    }
    parallax();
    requestAnimationFrame(tick);
  }

  // ---------- start + react to screen changes ----------
  measure();
  syncCount();
  if (reduce) parallax(); else requestAnimationFrame((t) => { last = t; tick(t); });

  // Every couple of seconds: if one area is clearly too full and another too empty,
  // one bubble from the crowd softly fades out and reappears in the emptiest spot.
  function relocate(b) {
    b.popped = true; // out of the physics (and can't be popped) while it fades
    b.el.classList.add('fade');
    setTimeout(() => { if (b.el.isConnected) show(b); }, 450);
  }
  if (!reduce) setInterval(() => {
    if (document.hidden || !S.counts) return;
    const { counts, expect } = S;
    let over = -1, under = -1, overBy = 0.8, underBy = 0.8;
    for (let k = 0; k < counts.length; k++) {
      if (expect[k] < 0.15) continue;
      if (counts[k] - expect[k] > overBy) { overBy = counts[k] - expect[k]; over = k; }
      if (expect[k] - counts[k] > underBy) { underBy = expect[k] - counts[k]; under = k; }
    }
    if (over < 0 || under < 0) return;
    const now = performance.now();
    const b = bubbles.find((x) => !x.popped && x.cj * S.cols + x.ci === over &&
      !(pointerActive(now) && Math.hypot(x.x - pointer.x, x.y - pointer.y) < S.push * 2));
    if (b) relocate(b);
  }, 1800);

  // Big resize (more than ~10%): every bubble pops back in at a fresh, evenly spread spot.
  let lastW = S.W, lastH = S.H, resizeTimer;
  function onScreenChange() {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      measure();
      syncCount();
      const big = Math.abs(S.W - lastW) / lastW > 0.1 || Math.abs(S.H - lastH) / lastH > 0.1;
      lastW = S.W; lastH = S.H;
      if (big) {
        // take everyone out of the physics, then pop them back in one by one at fresh spots
        bubbles.forEach((b) => { b.popped = true; b.el.classList.add('hidden'); });
        bubbles.forEach((b, i) => setTimeout(() => { if (b.el.isConnected) show(b); }, i * 12));
      }
    }, 150);
  }
  addEventListener('resize', onScreenChange);
  addEventListener('orientationchange', onScreenChange);
  window.visualViewport?.addEventListener('resize', onScreenChange);
  // the title block finishes its entrance animation and the web font settles: measure again
  setTimeout(() => { measure(); syncCount(); }, 1900);
  document.fonts?.ready.then(() => { measure(); syncCount(); });

  // ---------- Enter: warp into the ideas page ----------
  let going = false;
  function go() {
    if (going) return;
    going = true;
    const r = enter.getBoundingClientRect();
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    warp.style.setProperty('--x', `${x}px`);
    warp.style.setProperty('--y', `${y}px`);
    ui.burst(x, y, themeColors(), 16, 60, 140);
    warp.classList.add('on');
    sessionStorage.setItem('is:warp', '1');
    setTimeout(() => { location.href = 'ideas.html'; }, reduce ? 0 : 680);
  }
  enter.addEventListener('click', go);
  // Enter key = Enter button, unless you're focused on another control (like the email link)
  addEventListener('keydown', (e) => { if (e.key === 'Enter' && document.activeElement === document.body) go(); });

  // ---------- contact ----------
  // The address is put together here rather than written into the page, which keeps it
  // away from the simplest spam bots that scan page source for emails.
  const email = ['joshuadsouza069', 'gmail.com'].join('@');
  $('mail').href = `mailto:${email}`;
  $('mailText').textContent = email;
  const copyBtn = $('copyMail');
  copyBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(email);
      ui.toast('Email copied 📋');
      const r = copyBtn.getBoundingClientRect();
      ui.burst(r.left + r.width / 2, r.top + r.height / 2, themeColors(), 8, 25, 55);
    } catch { ui.toast(email); }
  });

  // coming back with the browser Back button: reset the warp
  addEventListener('pageshow', (e) => {
    if (e.persisted) { going = false; warp.classList.remove('on'); sessionStorage.removeItem('is:warp'); }
  });
})();
