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
  // minimal line trophy (Top members)
  const TROPHY = '<svg class="ico-trophy" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7.5 4h9v5.5a4.5 4.5 0 0 1-9 0V4Z"/><path d="M7.5 6H5a2.5 2.5 0 0 0 2.8 3.6M16.5 6H19a2.5 2.5 0 0 1-2.8 3.6M12 14v4M8.5 20h7"/></svg>';
  // question mark in a circle (FAQ), the same icon as Subtotal's FAQ button
  const QMARK = '<svg class="ico-faq" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.3a2.6 2.6 0 0 1 5 .9c0 1.7-2.5 2.3-2.5 3.8"/><circle cx="12" cy="17.2" r=".6" fill="currentColor"/></svg>';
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
  // On page load the saved theme appears at once; only a tap on the logo melts colours over.
  document.documentElement.style.transition = 'none';
  applyTheme(themeIndex);
  requestAnimationFrame(() => requestAnimationFrame(() => { document.documentElement.style.transition = ''; }));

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
      ${x.example ? '<span class="ex-badge" title="A sample idea to show how Bonk! works">Example</span>'
        : x.pinned ? '<span class="ex-badge pin-badge" title="Pinned to the top">📌 Pinned</span>' : ''}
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

  // ---------- contact pill (bottom-right corner on every page) ----------
  // The address is put together in code instead of written in the HTML, which keeps it away from
  // the simplest spam bots that scan page source for emails.
  const CONTACT_EMAIL = ['joshuadsouza069', 'gmail.com'].join('@');
  const contactHTML = (extra = '') => `<aside class="contact glass ${extra}" aria-label="Contact">
      <span class="contact-label">Contact</span>
      <a class="contact-mail" href="#">✉️ <span class="contact-text">email</span></a>
      <button type="button" class="contact-copy">Copy</button>
    </aside>`;
  function wireContact(el) {
    if (!el) return;
    const link = el.querySelector('.contact-mail');
    link.href = `mailto:${CONTACT_EMAIL}`;
    el.querySelector('.contact-text').textContent = CONTACT_EMAIL;
    const copyBtn = el.querySelector('.contact-copy');
    copyBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(CONTACT_EMAIL);
        toast('Email copied 📋');
        const r = copyBtn.getBoundingClientRect();
        burst(r.left + r.width / 2, r.top + r.height / 2, ['#a58bff', '#ff7ab6', '#ffb36b'], 8, 20, 45);
      } catch { toast(CONTACT_EMAIL); }
    });
  }

  // ---------- follow button + counts ----------
  // followButton() renders it; wireFollow() (once per page) makes every one of them work, and
  // keeps any element with data-followers="<id>" showing that person's follower count.
  const PLUS_PERSON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="9.5" cy="8" r="3.6"/><path d="M3 20c.7-3.6 3.4-5.6 6.5-5.6s5.8 2 6.5 5.6M19 8v6M16 11h6"/></svg>';
  const CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';
  const followInner = (on) => `<span class="f-ico">${on ? CHECK : PLUS_PERSON}</span><span class="f-lbl">${on ? 'Following' : 'Follow'}</span>`;
  function followButton(userId, on, extra = '') {
    return `<button type="button" class="btn follow-btn ${on ? 'on' : ''} ${extra}" data-follow="${esc(userId)}" aria-pressed="${!!on}">${followInner(on)}</button>`;
  }
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  function wireFollow(root = document) {
    root.addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-follow]');
      if (!btn || btn.dataset.busy) return;
      const id = btn.dataset.follow;
      const me = await requireUser();
      if (!me) return;
      if (me.id === id) return toast('That’s you! 😄');
      btn.dataset.busy = '1';
      try {
        const r = await IS.store.toggleFollow(id);
        document.querySelectorAll(`[data-follow="${CSS.escape(id)}"]`).forEach((b) => {
          b.classList.toggle('on', r.following);
          b.setAttribute('aria-pressed', r.following);
          b.innerHTML = followInner(r.following);
          b.classList.remove('flip'); void b.offsetWidth; b.classList.add('flip');
        });
        document.querySelectorAll(`[data-followers="${CSS.escape(id)}"]`).forEach((el) => {
          el.textContent = el.dataset.short != null ? r.followers : plural(r.followers, 'follower', 'followers');
          el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump');
        });
        if (r.following) {
          const b = btn.getBoundingClientRect();
          burst(b.left + 22, b.top + b.height / 2, ['#a58bff', '#ff7ab6', '#ffb36b'], 8, 20, 50);
        }
      } catch (err) { toast(err.message); }
      finally { delete btn.dataset.busy; }
    });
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

    // Swipe down to close (touch screens), like an iPhone sheet: it follows your finger,
    // then either springs back or slides away depending on how far and fast you flicked.
    const el = bd.querySelector('.sheet');
    let y0 = null, lastY = 0, lastT = 0, v = 0, dragging = false;
    el.addEventListener('touchstart', (e) => {
      if (e.touches.length !== 1 || el.scrollTop > 0 || e.target.closest('input, textarea, select')) { y0 = null; return; }
      y0 = lastY = e.touches[0].clientY; lastT = e.timeStamp; v = 0; dragging = false;
    }, { passive: true });
    el.addEventListener('touchmove', (e) => {
      if (y0 === null) return;
      const y = e.touches[0].clientY, dy = y - y0;
      if (!dragging) {
        if (dy > 8 && el.scrollTop <= 0) { dragging = true; el.style.transition = 'none'; bd.style.transition = 'none'; }
        else { if (dy < -8) y0 = null; return; }
      }
      e.preventDefault();
      v = (y - lastY) / Math.max(1, e.timeStamp - lastT); lastY = y; lastT = e.timeStamp;
      const off = dy > 0 ? dy : dy / 4; // a little rubber-band if pulled up
      el.style.transform = `translateY(${off}px)`;
      bd.style.opacity = String(Math.max(0.4, 1 - off / (el.offsetHeight * 1.4)));
    }, { passive: false });
    const endDrag = (e) => {
      if (y0 === null) return;
      const dy = lastY - y0; y0 = null;
      if (e.timeStamp - lastT > 90) v = 0; // finger rested before lifting: not a flick
      if (!dragging) return;
      dragging = false;
      el.style.transition = ''; bd.style.transition = ''; bd.style.opacity = ''; el.style.transform = '';
      if (dy > Math.min(140, el.offsetHeight * .3) || v > 0.55) close();
    };
    el.addEventListener('touchend', endDrag);
    el.addEventListener('touchcancel', endDrag);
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

  // Sign-in sheet: email + password (plus GitHub on the live site). Resolves with the profile, or null.
  // Once signed in you stay signed in on this device until you press Sign out.
  function openSignInSheet(startTab = 'signin') {
    const { store } = IS;
    const live = store.mode === 'supabase';
    return new Promise((resolve) => {
      let result = null, tab = startTab, busy = false;
      const s = sheet(`
        <div class="grabber"></div>
        <h2 class="sheet-title">Welcome to Bonk!</h2>
        <p class="sheet-sub" id="au-sub"></p>
        <div class="seg auth-tabs" role="tablist">
          <button type="button" role="tab" data-tab="signin">Sign in</button>
          <button type="button" role="tab" data-tab="signup">Create account</button>
        </div>
        <form id="au" novalidate>
          <div class="field" id="au-name-f"><label for="au-name">Name</label><input class="input" id="au-name" name="name" maxlength="50" autocomplete="name" placeholder="Your name"></div>
          <div class="field"><label for="au-email">Email</label><input class="input" id="au-email" name="email" type="email" maxlength="254" autocomplete="email" autocapitalize="off" spellcheck="false" placeholder="you@example.com" required></div>
          <div class="field">
            <label for="au-pw">Password</label>
            <div class="pw-wrap">
              <input class="input" id="au-pw" name="password" type="password" maxlength="72" required>
              <button type="button" class="pw-toggle" id="au-show" aria-label="Show password">Show</button>
            </div>
            <span class="help" id="au-pw-help">At least 8 characters.</span>
          </div>
          <div class="auth-row"><button type="button" class="link-btn" id="au-forgot">Forgot password?</button></div>
          ${live ? '' : '<p class="demo-note">🧪 Demo mode: accounts are saved in this browser only. Add your Supabase keys in js/config.js for real accounts that work everywhere.</p>'}
          <button class="btn primary auth-submit" type="submit" id="au-go"></button>
        </form>
        ${live ? `<div class="divider">or</div><button class="btn gh-btn" id="ghBtn" type="button">${GH}Continue with GitHub</button>` : ''}
        <div class="sheet-actions"><button type="button" class="btn" data-close>Not now</button></div>
        <p class="sheet-faq"><a href="faq.html">Questions? <b>Read the FAQ</b></a></p>`, { onClose: () => resolve(result) });
      const $ = (id) => s.el.querySelector('#' + id);
      const pw = $('au-pw');

      function setTab(t) {
        tab = t;
        const up = t === 'signup';
        s.el.querySelectorAll('.auth-tabs button').forEach((b) => {
          b.classList.toggle('on', b.dataset.tab === t);
          b.setAttribute('aria-selected', b.dataset.tab === t);
        });
        $('au-sub').textContent = up ? 'Make an account to share ideas, like and comment.' : 'Good to see you again.';
        $('au-name-f').hidden = !up;
        $('au-pw-help').hidden = !up;
        $('au-forgot').parentElement.hidden = up;
        pw.autocomplete = up ? 'new-password' : 'current-password';
        pw.placeholder = up ? 'Make a password' : 'Your password';
        $('au-go').textContent = up ? 'Create account ✨' : 'Sign in';
        setTimeout(() => (up ? $('au-name') : $('au-email')).focus(), 30);
      }
      s.el.querySelector('.auth-tabs').addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (b && b.dataset.tab !== tab) setTab(b.dataset.tab);
      });
      $('au-show').onclick = () => {
        const show = pw.type === 'password';
        pw.type = show ? 'text' : 'password';
        $('au-show').textContent = show ? 'Hide' : 'Show';
        $('au-show').setAttribute('aria-label', show ? 'Hide password' : 'Show password');
      };
      $('au-forgot').onclick = async () => {
        try {
          await store.resetPassword($('au-email').value);
          toast('Check your inbox for a reset link 📬');
        } catch (err) { toast(err.message); }
      };
      $('au').addEventListener('submit', async (e) => {
        e.preventDefault();
        if (busy) return;
        busy = true; $('au-go').disabled = true;
        const data = Object.fromEntries(new FormData(e.target));
        try {
          if (tab === 'signup') {
            const r = await store.signUpWithEmail(data);
            if (r.needsConfirm) {
              s.el.innerHTML = `<div class="grabber"></div><div class="empty-emoji" style="text-align:center">📬</div>
                <h2 class="sheet-title" style="text-align:center">Check your inbox</h2>
                <p class="sheet-sub" style="text-align:center">We sent a link to <b>${esc(r.email)}</b>. Open it to finish making your account, and you’ll be signed in.</p>
                <div class="sheet-actions"><button class="btn primary" data-close>Got it</button></div>`;
              return;
            }
            result = r.profile;
            toast(`Welcome, ${result.name.split(' ')[0]} 🎉`);
          } else {
            result = await store.signInWithEmail(data);
            toast(`Welcome back, ${result.name.split(' ')[0]} 👋`);
          }
          s.close();
        } catch (err) { toast(err.message); }
        finally { busy = false; const go = $('au-go'); if (go) go.disabled = false; }
      });
      if (live) {
        const gh = $('ghBtn');
        gh.onclick = async () => {
          gh.disabled = true;
          try { await store.signInWithGitHub(); } catch (err) { toast(err.message); gh.disabled = false; }
        };
      }
      setTab(tab);
    });
  }

  // Opened from a "reset your password" email link (live site only).
  function openNewPasswordSheet() {
    const s = sheet(`
      <div class="grabber"></div>
      <h2 class="sheet-title">Pick a new password</h2>
      <p class="sheet-sub">You’re signed in from the reset link. Choose a new password for next time.</p>
      <form id="np" novalidate>
        <div class="field"><label for="np-pw">New password</label><input class="input" id="np-pw" type="password" autocomplete="new-password" maxlength="72" placeholder="At least 8 characters"></div>
        <div class="sheet-actions"><button type="button" class="btn" data-close>Later</button><button class="btn primary" type="submit">Save password</button></div>
      </form>`);
    s.el.querySelector('#np').addEventListener('submit', async (e) => {
      e.preventDefault();
      try { await IS.store.updatePassword(s.el.querySelector('#np-pw').value); toast('Password updated 🔒'); s.close(); }
      catch (err) { toast(err.message); }
    });
  }

  // Delete your own account, for good. You type DELETE first so it can't happen by a slip of the finger.
  function openDeleteAccountSheet() {
    const s = sheet(`
      <div class="grabber"></div>
      <h2 class="sheet-title">Delete your account?</h2>
      <p class="sheet-sub">This removes your profile, ideas, pictures, likes, comments and follows for good. It can’t be undone.</p>
      <form id="da" novalidate>
        <div class="field"><label for="da-word">Type <b>DELETE</b> to confirm</label><input class="input" id="da-word" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="DELETE"></div>
        <div class="sheet-actions"><button type="button" class="btn" data-close>Cancel</button><button class="btn danger-fill" type="submit" id="da-go" disabled>Delete account</button></div>
      </form>`);
    const word = s.el.querySelector('#da-word'), go = s.el.querySelector('#da-go');
    let busy = false;
    word.addEventListener('input', () => { if (!busy) go.disabled = word.value.trim().toUpperCase() !== 'DELETE'; });
    s.el.querySelector('#da').addEventListener('submit', async (e) => {
      e.preventDefault();
      if (busy || go.disabled) return;
      busy = true; go.disabled = true; go.textContent = 'Deleting…';
      try {
        await IS.store.deleteAccount();
        flash('Account deleted. Bye for now 👋');
        location.href = 'ideas.html';
      } catch (err) {
        toast(err.message);
        busy = false; go.disabled = false; go.textContent = 'Delete account';
      }
    });
  }

  // Sign-in or edit-profile sheet. Resolves with the profile, or null if cancelled.
  async function openProfileSheet(mode = 'signin') {
    if (mode !== 'edit') return openSignInSheet(mode === 'signup' ? 'signup' : 'signin');
    const { store } = IS;
    const me = await store.me();
    if (!me) return openSignInSheet();
    const email = await store.myEmail?.();
    return new Promise((resolve) => {
      let result = null;
      const v = (k) => esc(me?.[k] || '');
      const s = sheet(`
        <div class="grabber"></div>
        <h2 class="sheet-title">Edit profile</h2>
        <p class="sheet-sub">This is what people see next to your ideas.${email ? ` You sign in as <b>${esc(email)}</b> (only you can see this).` : ''}</p>
        <form id="pf" novalidate>
          <div class="field"><label for="pf-name">Name</label><input class="input" id="pf-name" name="name" maxlength="50" required value="${v('name')}" placeholder="Your name"></div>
          <div class="field"><label for="pf-gh">GitHub username</label><input class="input" id="pf-gh" name="github" maxlength="120" value="${v('github')}" placeholder="octocat" autocapitalize="off" spellcheck="false"></div>
          <div class="field"><label for="pf-pf">Portfolio or website</label><input class="input" id="pf-pf" name="portfolio" maxlength="200" value="${v('portfolio')}" placeholder="yoursite.com" autocapitalize="off" spellcheck="false"></div>
          <div class="field"><label for="pf-bio">Short bio</label><textarea class="input" id="pf-bio" name="bio" maxlength="160" placeholder="What are you into?">${v('bio')}</textarea></div>
          <div class="sheet-actions"><button type="button" class="btn" data-close>Cancel</button><button class="btn primary" type="submit">Save</button></div>
        </form>
        ${me.founder ? '' : '<div class="danger-zone"><button type="button" class="link-btn danger-link" id="pf-del">Delete account</button></div>'}`, { onClose: () => resolve(result) });
      s.el.querySelector('#pf-del')?.addEventListener('click', () => { s.close(); setTimeout(openDeleteAccountSheet, 320); });
      s.el.querySelector('#pf').addEventListener('submit', async (e) => {
        e.preventDefault();
        const data = Object.fromEntries(new FormData(e.target));
        try { result = await store.updateProfile(data); toast('Profile updated'); s.close(); }
        catch (err) { toast(err.message); }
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

  // ---------- background colours: wander around the page forever ----------
  // Each blob glides to a random spot, then picks another. Of a few random spots it takes the one
  // farthest from the other blobs, so the colours stay spread out and no side of the page goes blank.
  function wanderBlobs() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const blobs = [...document.querySelectorAll('.blob')];
    const at = new Map(); // where each blob is heading (page coordinates of its centre)
    const ease = 'cubic-bezier(.45,.05,.55,.95)';
    function next(b) {
      const W = innerWidth, H = innerHeight, half = b.offsetWidth / 2;
      const homeX = b.offsetLeft + half, homeY = b.offsetTop + half; // where its CSS puts it
      let best = null, bestD = -1;
      for (let k = 0; k < 6; k++) {
        const x = (Math.random() * 1.2 - 0.1) * W, y = (Math.random() * 1.2 - 0.1) * H;
        let d = Infinity;
        at.forEach((p, other) => { if (other !== b) d = Math.min(d, Math.hypot((p.x - x) / W, (p.y - y) / H)); });
        if (d > bestD) { bestD = d; best = { x, y }; }
      }
      at.set(b, best);
      const secs = 16 + Math.random() * 12;
      b.style.transition = `translate ${secs}s ${ease}`;
      b.style.translate = `${Math.round(best.x - homeX)}px ${Math.round(best.y - homeY)}px`;
      clearTimeout(b._wander);
      b._wander = setTimeout(() => next(b), secs * 1000);
    }
    blobs.forEach((b, k) => {
      const r = b.getBoundingClientRect();
      at.set(b, { x: r.left + r.width / 2, y: r.top + r.height / 2 });
      setTimeout(() => next(b), 400 + k * 700);
    });
  }

  // ---------- nav ----------
  let navActive = '';
  // Arriving from another Bonk! page (not the start page)? Then the top bar is already on screen.
  function cameFromInnerPage() {
    try {
      const r = new URL(document.referrer);
      return r.origin === location.origin && !/\/(index\.html)?$/.test(r.pathname);
    } catch { return false; }
  }
  function renderNav(active = '') {
    navActive = active;
    setTimeout(wanderBlobs);
    document.body.insertAdjacentHTML('afterbegin', `
      <div class="backdrop"><div class="blob-layer"><div class="blob b1"></div><div class="blob b2"></div><div class="blob b3"></div><div class="blob b4"></div></div></div>
      <nav class="nav glass ${cameFromInnerPage() ? 'still' : ''}">
        <a class="logo-link" href="index.html" id="logoLink" title="Back to the start"><span class="app-icon">${LOGO}</span><span class="brand">Bonk!</span></a>
        <div class="nav-links">
          <a class="nav-link ${active === 'explore' ? 'active' : ''}" href="ideas.html">Explore</a>
          <a class="nav-link ${active === 'top' ? 'active' : ''}" href="people.html" title="Top members"><span class="nav-ico">${TROPHY}</span><span class="lbl">Top</span></a>
          <a class="nav-link ${active === 'faq' ? 'active' : ''}" href="faq.html" title="Questions and contact"><span class="nav-ico">${QMARK}</span><span class="lbl">FAQ</span></a>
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
    IS.store.onPasswordRecovery?.(openNewPasswordSheet);
    document.body.insertAdjacentHTML('beforeend', contactHTML('page-contact'));
    wireContact(document.querySelector('.page-contact'));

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
    esc, LOGO, TROPHY, QMARK, CONTACT_EMAIL, timeAgo, wireContact, wanderBlobs, followButton, wireFollow, plural, avatar, gradStyle, cover, ideaCard, linkPills, burst, toast, flash, sheet, confirm,
    openProfileSheet, requireUser, renderNav, refreshNavUser, compressImage,
    param: (k) => new URLSearchParams(location.search).get(k),
    nextTheme() { themeIndex = (themeIndex + 1) % THEMES.length; localStorage.setItem(THEME_KEY, themeIndex); applyTheme(themeIndex); },
  };
})();
