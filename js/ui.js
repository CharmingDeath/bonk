// Shared UI: theme, nav, sheets, toasts, cards, avatars, image compression.
window.IS = window.IS || {};

(function () {
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const LOGO = `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M12 2.6a6.6 6.6 0 0 0-4 11.86c.62.47 1 1.2 1 1.98v.36h6v-.36c0-.78.38-1.5 1-1.98A6.6 6.6 0 0 0 12 2.6Z" fill="#fff"/>
    <path d="M9.6 19.2h4.8M10.6 21.6h2.8" stroke="#fff" stroke-width="1.9" stroke-linecap="round"/>
    <path d="M12 6.4v3.2M10.4 8h3.2" stroke="var(--i2)" stroke-width="1.7" stroke-linecap="round"/>
  </svg>`;
  const GH = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 .5a11.5 11.5 0 0 0-3.64 22.4c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.53-1.33-1.29-1.69-1.29-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.68 0-1.25.45-2.28 1.19-3.08-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.8 1.19 1.83 1.19 3.08 0 4.41-2.69 5.38-5.25 5.67.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5Z"/></svg>';
  const GLOBE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9.5"/><path d="M2.5 12h19M12 2.5c2.6 2.8 3.9 6 3.9 9.5s-1.3 6.7-3.9 9.5c-2.6-2.8-3.9-6-3.9-9.5S9.4 5.3 12 2.5Z"/></svg>';

  // ---------- colour themes (tap the logo on the start page) ----------
  const THEMES = [
    { b: ['#b9a6ff', '#ff9cc8', '#8fe3ff', '#ffd88a'], i: ['#a58bff', '#ff7ab6', '#ffb36b'] }, // dream
    { b: ['#8fd3ff', '#7cf0d4', '#a5b4ff', '#c7f9ff'], i: ['#3fb8ff', '#38d9b4', '#8a7dff'] }, // ocean
    { b: ['#ffb199', '#ffd36e', '#ff8fb1', '#ffc2e2'], i: ['#ff7a59', '#ffb347', '#ff5f9e'] }, // sunset
    { b: ['#a8f0c6', '#d4f78f', '#8fe3e0', '#fff3a8'], i: ['#22c58b', '#8fd61f', '#1fc4e0'] }, // mint
    { b: ['#d9b8ff', '#9fb4ff', '#ffb8e6', '#b8fff0'], i: ['#9b6bff', '#5b7cff', '#ff6bd5'] }, // grape
  ];
  const THEME_KEY = 'ideasharer:theme';
  function applyTheme(n) {
    const t = THEMES[((n % THEMES.length) + THEMES.length) % THEMES.length];
    const s = document.documentElement.style;
    t.b.forEach((c, k) => s.setProperty(`--b${k + 1}`, c));
    t.i.forEach((c, k) => s.setProperty(`--i${k + 1}`, c));
  }
  let themeIndex = parseInt(localStorage.getItem(THEME_KEY) || '0', 10) || 0;
  applyTheme(themeIndex);

  // ---------- helpers ----------
  function hash(s) { let h = 0; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) | 0; return Math.abs(h); }
  function timeAgo(ts) {
    const s = (Date.now() - ts) / 1000;
    if (s < 60) return 'just now';
    const m = s / 60; if (m < 60) return `${Math.floor(m)}m ago`;
    const h = m / 60; if (h < 24) return `${Math.floor(h)}h ago`;
    const d = h / 24; if (d < 7) return `${Math.floor(d)}d ago`;
    return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  }
  function avatar(p, size = 32) {
    const name = p?.name || '?';
    const init = name.trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
    const h = hash(p?.id || name) % 360;
    const src = /^https:\/\//i.test(p?.avatarUrl || '') ? p.avatarUrl
      : p?.github ? `https://github.com/${encodeURIComponent(p.github)}.png?size=${size * 2}` : '';
    const img = src ? `<img src="${esc(src)}" alt="" loading="lazy" onerror="this.remove()">` : '';
    return `<span class="avatar" style="width:${size}px;height:${size}px;font-size:${Math.round(size * 0.4)}px;background:linear-gradient(135deg,hsl(${h} 85% 72%),hsl(${(h + 55) % 360} 85% 64%))">${esc(init)}${img}</span>`;
  }
  const hex = (c, fallback) => (/^#[0-9a-f]{3,8}$/i.test(c || '') ? c : fallback);
  const gradStyle = (x) => `background:linear-gradient(135deg,${hex(x.gradient?.[0], '#c7b8ff')},${hex(x.gradient?.[1], '#ffb3d1')})`;
  function cover(x) {
    return x.images?.length
      ? `<div class="cover"><img src="${esc(x.images[0])}" alt=""></div>`
      : `<div class="cover" style="${gradStyle(x)}"><span>${esc(x.emoji || '💡')}</span></div>`;
  }
  function ideaCard(x, i = 0, { link = true } = {}) {
    const tag = link ? 'a' : 'div';
    const href = link ? ` href="idea.html?id=${encodeURIComponent(x.id)}"` : '';
    return `<${tag} class="card glass"${href} style="animation-delay:${Math.min(i, 12) * 55}ms">
      ${cover(x)}
      <div class="card-body">
        <h3>${esc(x.title) || '<span style="opacity:.4">Your idea title</span>'}</h3>
        <p>${esc(x.description) || '<span style="opacity:.6">A short description shows up here.</span>'}</p>
        ${x.tags?.length ? `<div class="tags">${x.tags.slice(0, 3).map((t) => `<span class="tag">#${esc(t)}</span>`).join('')}</div>` : ''}
        <div class="card-meta">
          ${avatar(x.author, 24)}<span class="name">${esc(x.author?.name || 'Someone')}</span>
          <span>· ${timeAgo(x.createdAt)}</span><span class="spacer"></span>
          <span>♥ ${x.likeCount || 0}</span><span>💬 ${x.commentCount || 0}</span>
        </div>
      </div>
    </${tag}>`;
  }
  function linkPills(p) {
    let out = '';
    if (p?.github) out += `<a class="pill" href="https://github.com/${encodeURIComponent(p.github)}" target="_blank" rel="noopener noreferrer">${GH}GitHub</a>`;
    if (p?.portfolio) out += `<a class="pill" href="${esc(p.portfolio)}" target="_blank" rel="noopener noreferrer">${GLOBE}Portfolio</a>`;
    return out;
  }

  // ---------- sparks ----------
  function burst(x, y, colors, n = 10, min = 40, max = 90) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    for (let i = 0; i < n; i++) {
      const p = document.createElement('i');
      p.className = 'spark';
      const a = (Math.PI * 2 * i) / n + (Math.random() - 0.5) * 0.6, d = min + Math.random() * (max - min);
      p.style.left = `${x}px`; p.style.top = `${y}px`;
      p.style.setProperty('--dx', `${Math.cos(a) * d}px`);
      p.style.setProperty('--dy', `${Math.sin(a) * d}px`);
      p.style.background = colors[i % colors.length];
      document.body.appendChild(p);
      p.addEventListener('animationend', () => p.remove());
    }
  }

  // ---------- toast + flash (toast that survives a page change) ----------
  let toastEl, toastTimer;
  function toast(msg) {
    if (!toastEl) { toastEl = document.createElement('div'); toastEl.className = 'toast glass'; document.body.appendChild(toastEl); }
    toastEl.textContent = msg;
    requestAnimationFrame(() => toastEl.classList.add('show'));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2600);
  }
  const flash = (msg) => sessionStorage.setItem('is:flash', msg);
  // Anything that fails without its own handling (e.g. the server is unreachable) still tells the user.
  addEventListener('unhandledrejection', (e) => { console.error(e.reason); toast(e.reason?.message || 'Something went wrong.'); });

  // ---------- sheet (iOS style modal) ----------
  function sheet(html, { onClose } = {}) {
    const bd = document.createElement('div');
    bd.className = 'sheet-backdrop';
    bd.innerHTML = `<div class="sheet glass" role="dialog" aria-modal="true">${html}</div>`;
    document.body.appendChild(bd);
    void bd.offsetWidth;
    bd.classList.add('open');
    let closed = false;
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    function close() {
      if (closed) return;
      closed = true;
      bd.classList.remove('open');
      document.removeEventListener('keydown', onKey);
      setTimeout(() => bd.remove(), 450);
      onClose?.();
    }
    document.addEventListener('keydown', onKey);
    bd.addEventListener('click', (e) => { if (e.target === bd || e.target.closest('[data-close]')) close(); });
    setTimeout(() => bd.querySelector('input, textarea')?.focus(), 80);
    return { el: bd.querySelector('.sheet'), close };
  }

  function confirm(title, body, ok = 'Delete') {
    return new Promise((resolve) => {
      let yes = false;
      const s = sheet(`<div class="grabber"></div><h2 class="sheet-title">${esc(title)}</h2><p class="sheet-sub">${esc(body)}</p>
        <div class="sheet-actions"><button class="btn" data-close>Cancel</button><button class="btn danger-fill" id="okBtn">${esc(ok)}</button></div>`,
        { onClose: () => resolve(yes) });
      s.el.querySelector('#okBtn').onclick = () => { yes = true; s.close(); };
    });
  }

  // Sign-in / edit-profile sheet. Resolves with the profile, or null if cancelled.
  async function openProfileSheet(mode = 'signin') {
    const { store } = IS;
    const live = store.mode === 'supabase';
    if (mode === 'signin' && live) {
      return new Promise((resolve) => {
        const s = sheet(`
          <div class="grabber"></div>
          <h2 class="sheet-title">Join Bonk!</h2>
          <p class="sheet-sub">Sign in with GitHub. Your name, picture and GitHub link are filled in for you, and you can add a portfolio and bio afterwards.</p>
          <button class="btn gh-btn" id="ghBtn">${GH}Continue with GitHub</button>
          <div class="sheet-actions"><button class="btn" data-close>Not now</button></div>`, { onClose: () => resolve(null) });
        const btn = s.el.querySelector('#ghBtn');
        btn.onclick = async () => {
          btn.disabled = true;
          try { await store.signInWithGitHub(); } catch (err) { toast(err.message); btn.disabled = false; }
        };
      });
    }
    const me = mode === 'edit' ? await store.me() : null;
    const others = mode === 'signin' ? await store.localProfiles() : [];
    return new Promise((resolve) => {
      let result = null;
      const v = (k) => esc(me?.[k] || '');
      const s = sheet(`
        <div class="grabber"></div>
        <h2 class="sheet-title">${mode === 'edit' ? 'Edit profile' : 'Join Bonk!'}</h2>
        <p class="sheet-sub">${mode === 'edit' ? 'This is what people see next to your ideas.' : 'Make a quick profile so people know who’s behind the idea.'}</p>
        ${others.length ? `<div class="switch-list">${others.map((p) => `<button type="button" class="switch-item" data-id="${esc(p.id)}">${avatar(p, 34)}Continue as ${esc(p.name)}</button>`).join('')}</div><div class="divider">or make a new one</div>` : ''}
        <form id="pf" novalidate>
          <div class="field"><label for="pf-name">Name</label><input class="input" id="pf-name" name="name" maxlength="50" required value="${v('name')}" placeholder="Your name"></div>
          <div class="field"><label for="pf-gh">GitHub username</label><input class="input" id="pf-gh" name="github" maxlength="120" value="${v('github')}" placeholder="octocat" autocapitalize="off" spellcheck="false"></div>
          <div class="field"><label for="pf-pf">Portfolio or website</label><input class="input" id="pf-pf" name="portfolio" maxlength="200" value="${v('portfolio')}" placeholder="yoursite.com" autocapitalize="off" spellcheck="false"></div>
          <div class="field"><label for="pf-bio">Short bio</label><textarea class="input" id="pf-bio" name="bio" maxlength="160" placeholder="What are you into?">${v('bio')}</textarea></div>
          ${live ? '' : '<p class="demo-note">🧪 Demo mode: profiles are saved in this browser only. Add your Supabase keys in js/config.js to switch on real GitHub sign-in.</p>'}
          <div class="sheet-actions"><button type="button" class="btn" data-close>Cancel</button><button class="btn primary" type="submit">${mode === 'edit' ? 'Save' : 'Let’s go ✨'}</button></div>
        </form>`, { onClose: () => resolve(result) });

      s.el.querySelectorAll('.switch-item').forEach((b) => b.addEventListener('click', async () => {
        try { result = await store.switchTo(b.dataset.id); toast(`Welcome back, ${result.name.split(' ')[0]} 👋`); s.close(); }
        catch (e) { toast(e.message); }
      }));
      s.el.querySelector('#pf').addEventListener('submit', async (e) => {
        e.preventDefault();
        const data = Object.fromEntries(new FormData(e.target));
        try {
          result = mode === 'edit' ? await store.updateProfile(data) : await store.signIn(data);
          toast(mode === 'edit' ? 'Profile updated' : `Welcome, ${result.name.split(' ')[0]} 🎉`);
          s.close();
        } catch (err) { toast(err.message); }
      });
    });
  }

  async function requireUser() {
    const me = await IS.store.me();
    if (me) return me;
    const p = await openProfileSheet('signin');
    if (p) refreshNavUser();
    return p;
  }

  // ---------- nav ----------
  let navActive = '';
  function renderNav(active = '') {
    navActive = active;
    document.body.insertAdjacentHTML('afterbegin', `
      <div class="backdrop"><div class="blob-layer"><div class="blob b1"></div><div class="blob b2"></div><div class="blob b3"></div><div class="blob b4"></div></div></div>
      <nav class="nav glass">
        <a class="logo-link" href="index.html" id="logoLink" title="Back to the start"><span class="app-icon">${LOGO}</span><span class="brand">Bonk!</span></a>
        <div class="nav-links">
          <a class="nav-link ${active === 'explore' ? 'active' : ''}" href="ideas.html">Explore</a>
          <a class="nav-link ${active === 'new' ? 'active' : ''}" href="new.html"><span class="plus">＋</span><span class="lbl">Share idea</span></a>
          <span id="navUser"></span>
        </div>
      </nav>`);
    const logo = document.getElementById('logoLink');
    logo.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      logo.querySelector('.app-icon').classList.add('spin');
      setTimeout(() => { location.href = 'index.html'; }, 380);
    });
    refreshNavUser();

    // arriving from the start page's warp
    if (sessionStorage.getItem('is:warp')) {
      sessionStorage.removeItem('is:warp');
      const w = document.createElement('div');
      w.className = 'warp-out';
      document.body.appendChild(w);
      w.addEventListener('animationend', () => w.remove());
    }
    const f = sessionStorage.getItem('is:flash');
    if (f) { sessionStorage.removeItem('is:flash'); setTimeout(() => toast(f), 350); }
    if (IS.backendError) setTimeout(() => toast(IS.backendError), 600);
  }
  async function refreshNavUser() {
    const el = document.getElementById('navUser');
    if (!el) return;
    const me = await IS.store.me();
    if (me) {
      el.innerHTML = `<a class="nav-me ${navActive === 'me' ? 'active' : ''}" href="profile.html?id=${encodeURIComponent(me.id)}" title="Your profile">${avatar(me, 36)}</a>`;
    } else {
      el.innerHTML = '<button class="btn small primary" id="signinBtn">Sign in</button>';
      el.querySelector('#signinBtn').onclick = async () => { if (await requireUser()) location.reload(); };
    }
  }

  // ---------- images: shrink before saving so they fit in browser storage ----------
  async function compressImage(file, max = 1100, quality = 0.8) {
    if (!file.type.startsWith('image/')) throw new Error(`${file.name} isn’t an image.`);
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error(`Couldn’t read ${file.name}.`)); i.src = url; });
      const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      return c.toDataURL('image/jpeg', quality);
    } finally { URL.revokeObjectURL(url); }
  }

  IS.ui = {
    esc, LOGO, timeAgo, avatar, gradStyle, cover, ideaCard, linkPills, burst, toast, flash, sheet, confirm,
    openProfileSheet, requireUser, renderNav, refreshNavUser, compressImage,
    param: (k) => new URLSearchParams(location.search).get(k),
    nextTheme() { themeIndex = (themeIndex + 1) % THEMES.length; localStorage.setItem(THEME_KEY, themeIndex); applyTheme(themeIndex); },
  };
})();
