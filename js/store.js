// Data layer.
// For now everything is saved in this browser (localStorage), so the site works with zero setup.
// Every function is async on purpose: later we swap the insides for Supabase (real accounts,
// GitHub sign-in, shared database, image storage) without changing any page code.
window.IS = window.IS || {};

(function () {
  const KEY = 'ideasharer:v1';
  const DAY = 864e5;
  const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const clean = (s, max) => String(s ?? '').trim().slice(0, max);

  // v1 and v2 saved made-up sample people and their ideas in the browser. Example ideas now come
  // from js/examples.js and are never saved, so older saves get those sample posts removed.
  const SEED_VERSION = 3;
  const seed = () => {
    const d = { profiles: {}, ideas: [], likes: {}, comments: [], accounts: {}, me: null, seedVersion: SEED_VERSION };
    addFounder(d);
    return d;
  };
  // The site owner's own first post (a real member, not an example). In live mode the same post is
  // added with supabase/founder.sql once the owner has an account.
  const FOUNDER_DESC = [
    'Subtotal is a minimal subscription tracker, and it’s live at https://subtotal.work',
    'Add everything you pay for each month or year, each in its own currency, and see what it all really costs: monthly and yearly totals, a breakdown by category, and which payment is coming up next.',
    'Everyone gets their own private account with email sign-up, so your list is only ever yours. No ads, no bank logins.',
    'I’d love feedback: what would make you open it every month?',
  ].join('\n\n');
  // Bump when the owner's post changes, so browsers that saved an older copy get updated.
  const FOUNDER_VERSION = 2;
  function addFounder(d) {
    if (d.founderVersion === FOUNDER_VERSION) return;
    const now = Date.now();
    if (!d.profiles.u_josh) {
      d.profiles.u_josh = { id: 'u_josh', name: 'Joshua D’Souza', github: 'CharmingDeath', portfolio: 'https://joshua-dsouza.com/',
        bio: 'Building Bonk! and Subtotal.', founder: true, createdAt: now - 2 * DAY };
    }
    if (!d.ideas.some((i) => i.id === 'i_subtotal')) {
      d.ideas.push({ id: 'i_subtotal', authorId: 'u_josh', emoji: '💸', gradient: ['#b9a6ff', '#8fe3ff'],
        title: 'Subtotal: a calm subscription tracker', description: FOUNDER_DESC, tags: ['finance', 'productivity', 'live'],
        images: ['img/subtotal.jpg'], pinned: true, createdAt: now - DAY, updatedAt: now - DAY });
    }
    // the owner's own like on it, which stays for good (nobody else can sign in as the owner to undo it)
    d.likes = d.likes || {};
    const likes = d.likes.i_subtotal || (d.likes.i_subtotal = []);
    if (!likes.includes('u_josh')) likes.unshift('u_josh');
    d.founderVersion = FOUNDER_VERSION;
  }
  // Remove the old sample people and everything they posted. Your own profiles, ideas, likes and
  // comments are kept (comments you left on an old sample idea go with it).
  function removeOldSamples(d) {
    const sample = new Set(Object.values(d.profiles || {}).filter((p) => p.seed).map((p) => p.id));
    sample.forEach((id) => delete d.profiles[id]);
    d.ideas = (d.ideas || []).filter((i) => !sample.has(i.authorId));
    const ideaIds = new Set(d.ideas.map((i) => i.id));
    d.comments = (d.comments || []).filter((c) => !sample.has(c.authorId) && ideaIds.has(c.ideaId));
    const likes = {};
    for (const [id, who] of Object.entries(d.likes || {})) if (ideaIds.has(id)) likes[id] = who.filter((u) => !sample.has(u));
    d.likes = likes;
    if (d.me && !d.profiles[d.me]) d.me = null;
    d.seedVersion = SEED_VERSION;
  }

  let cache = null;
  function db() {
    if (cache) return cache;
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        cache = JSON.parse(raw);
        if (cache.seedVersion !== SEED_VERSION || cache.founderVersion !== FOUNDER_VERSION) { removeOldSamples(cache); addFounder(cache); save(); }
        return cache;
      }
    } catch (e) { /* fall through to seed */ }
    cache = seed();
    save();
    return cache;
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(cache)); }
    catch (e) { cache = null; throw new Error('Browser storage is full. Try fewer or smaller pictures.'); }
  }
  function requireMe(d) {
    if (!d.me || !d.profiles[d.me]) throw new Error('Please sign in first.');
    return d.me;
  }
  function enrich(d, idea) {
    const likes = d.likes[idea.id] || [];
    const author = d.profiles[idea.authorId];
    return {
      ...clone(idea),
      author: author ? clone(author) : null,
      likeCount: likes.length,
      liked: !!d.me && likes.includes(d.me),
      commentCount: d.comments.filter((c) => c.ideaId === idea.id).length,
    };
  }
  function normalizeProfile(input) {
    const name = clean(input.name, 50);
    if (!name) throw new Error('Add your name.');
    const github = clean(input.github, 120)
      .replace(/^https?:\/\/(www\.)?github\.com\//i, '').replace(/^@/, '').replace(/[/?#].*$/, '');
    if (github && !/^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i.test(github)) throw new Error('That GitHub username doesn’t look right.');
    let portfolio = clean(input.portfolio, 200);
    if (portfolio) {
      if (!/^https?:\/\//i.test(portfolio)) portfolio = 'https://' + portfolio;
      try {
        const u = new URL(portfolio);
        if (!/^https?:$/.test(u.protocol) || !u.hostname.includes('.')) throw 0;
        portfolio = u.href;
      } catch { throw new Error('That portfolio link doesn’t look like a web address.'); }
    }
    return { name, github, portfolio, bio: clean(input.bio, 160) };
  }
  // Checks and tidies an idea before saving. Shared with the Supabase store.
  function cleanIdea(input) {
    const title = clean(input.title, 80);
    if (!title) throw new Error('Give your idea a title.');
    const description = clean(input.description, 4000);
    if (!description) throw new Error('Add a short description.');
    const tags = [...new Set((input.tags || [])
      .map((t) => String(t).toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 20)).filter(Boolean))].slice(0, 5);
    const images = (input.images || [])
      .filter((s) => typeof s === 'string' && (s.startsWith('data:image/') || s.startsWith('https://'))).slice(0, 4);
    const gradient = Array.isArray(input.gradient) && input.gradient.length === 2 && input.gradient.every((c) => /^#[0-9a-f]{3,8}$/i.test(c))
      ? input.gradient : ['#c7b8ff', '#ffb3d1'];
    const emoji = [...clean(input.emoji, 16)].slice(0, 4).join('') || '💡';
    return { title, description, tags, images, gradient, emoji };
  }
  // Email + password checks, shared with the Supabase store.
  function checkEmail(raw) {
    const email = clean(raw, 254).toLowerCase();
    if (!email) throw new Error('Enter your email.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw new Error('That email doesn’t look right.');
    return email;
  }
  function checkCredentials(input, creating) {
    const email = checkEmail(input.email);
    const password = String(input.password ?? '');
    if (!password) throw new Error('Enter your password.');
    if (creating && password.length < 8) throw new Error('Use at least 8 characters for your password.');
    if (password.length > 72) throw new Error('That password is too long (72 characters max).');
    const out = { email, password };
    if (creating) {
      out.name = clean(input.name, 50);
      if (!out.name) throw new Error('Add your name.');
    }
    return out;
  }
  // Demo accounts live in this browser, so this only keeps passwords from sitting there as plain text.
  // Real security comes from Supabase in live mode.
  async function hashPassword(password, salt) {
    const enc = new TextEncoder();
    if (!crypto?.subtle) throw new Error('This browser can’t make accounts here. Open the site through the preview link instead.');
    const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: 120000 }, key, 256);
    return [...new Uint8Array(bits)].map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  const ALREADY = 'There’s already an account with that email. Try signing in.';
  const followersOf = (d, userId) =>
    Object.entries(d.follows || {}).filter(([who, list]) => d.profiles[who] && list.includes(userId)).length;

  IS.normalizeProfile = normalizeProfile;
  IS.cleanIdea = cleanIdea;
  IS.checkEmail = checkEmail;
  IS.checkCredentials = checkCredentials;

  // Demo store: the default. js/store-supabase.js replaces it when js/config.js has keys.
  IS.store = {
    mode: 'demo',
    // ----- ideas -----
    async listIdeas({ q = '', tag = '', sort = 'new', authorId = '' } = {}) {
      const d = db(), needle = q.toLowerCase();
      const list = d.ideas
        .filter((i) => (!tag || i.tags.includes(tag)) && (!authorId || i.authorId === authorId) &&
          (!needle || `${i.title} ${i.description} ${i.tags.join(' ')}`.toLowerCase().includes(needle)))
        .map((i) => enrich(d, i));
      list.sort(sort === 'top'
        ? (a, b) => b.likeCount - a.likeCount || b.createdAt - a.createdAt
        : (a, b) => b.createdAt - a.createdAt);
      return list;
    },
    async countIdeas() { return db().ideas.length; },
    async getIdea(id) {
      const d = db(), i = d.ideas.find((x) => x.id === id);
      return i ? enrich(d, i) : null;
    },
    async allTags() {
      const counts = {};
      db().ideas.forEach((i) => i.tags.forEach((t) => { counts[t] = (counts[t] || 0) + 1; }));
      return Object.keys(counts).sort((a, b) => counts[b] - counts[a] || a.localeCompare(b));
    },
    async saveIdea(input) {
      const d = db(), me = requireMe(d);
      const { title, description, tags, images, gradient, emoji } = cleanIdea(input);
      const now = Date.now();
      if (input.id) {
        const ex = d.ideas.find((x) => x.id === input.id);
        if (!ex) throw new Error('That idea no longer exists.');
        if (ex.authorId !== me) throw new Error('You can only edit your own ideas.');
        Object.assign(ex, { title, description, tags, images, gradient, emoji, updatedAt: now });
        save();
        return ex.id;
      }
      const idea = { id: 'i_' + uid(), authorId: me, title, description, tags, images, gradient, emoji, createdAt: now, updatedAt: now };
      d.ideas.push(idea);
      save();
      return idea.id;
    },
    async deleteIdea(id) {
      const d = db(), me = requireMe(d);
      const ex = d.ideas.find((x) => x.id === id);
      if (!ex) return;
      if (ex.authorId !== me) throw new Error('You can only delete your own ideas.');
      d.ideas = d.ideas.filter((x) => x.id !== id);
      d.comments = d.comments.filter((c) => c.ideaId !== id);
      delete d.likes[id];
      save();
    },
    async toggleLike(id) {
      const d = db(), me = requireMe(d);
      if (!d.ideas.some((i) => i.id === id)) throw new Error('That idea no longer exists.');
      const arr = d.likes[id] || (d.likes[id] = []);
      const k = arr.indexOf(me);
      if (k >= 0) arr.splice(k, 1); else arr.push(me);
      save();
      return { liked: k < 0, count: arr.length };
    },

    // ----- comments -----
    async listComments(ideaId) {
      const d = db();
      return d.comments.filter((c) => c.ideaId === ideaId).sort((a, b) => a.createdAt - b.createdAt)
        .map((c) => ({ ...c, author: d.profiles[c.authorId] ? clone(d.profiles[c.authorId]) : null }));
    },
    async addComment(ideaId, text) {
      const d = db(), me = requireMe(d);
      text = clean(text, 1000);
      if (!text) throw new Error('Write something first.');
      if (!d.ideas.some((i) => i.id === ideaId)) throw new Error('That idea no longer exists.');
      const c = { id: 'c_' + uid(), ideaId, authorId: me, text, createdAt: Date.now() };
      d.comments.push(c);
      save();
      return { ...c, author: clone(d.profiles[me]) };
    },
    async deleteComment(id) {
      const d = db(), me = requireMe(d);
      const c = d.comments.find((x) => x.id === id);
      if (!c) return;
      if (c.authorId !== me) throw new Error('You can only delete your own comments.');
      d.comments = d.comments.filter((x) => x.id !== id);
      save();
    },

    // ----- people -----
    async me() { const d = db(); return d.me && d.profiles[d.me] ? clone(d.profiles[d.me]) : null; },
    async getProfile(id) { const p = db().profiles[id]; return p ? clone(p) : null; },
    // Accounts: email + password. Signing in is remembered in this browser until you sign out.
    async signUpWithEmail(input) {
      const { email, password, name } = checkCredentials(input, true);
      if (db().accounts?.[email]) throw new Error(ALREADY);
      const salt = uid() + uid();
      const hash = await hashPassword(password, salt);
      const d = db();
      d.accounts = d.accounts || {};
      if (d.accounts[email]) throw new Error(ALREADY);
      const p = { ...normalizeProfile({ name }), id: 'u_' + uid(), createdAt: Date.now() };
      d.profiles[p.id] = p;
      d.accounts[email] = { profileId: p.id, salt, hash };
      d.me = p.id;
      save();
      return { profile: clone(p) };
    },
    async signInWithEmail(input) {
      const { email, password } = checkCredentials(input, false);
      const a = db().accounts?.[email];
      const hash = a ? await hashPassword(password, a.salt) : null;
      const d = db();
      if (!a || hash !== a.hash || !d.profiles[a.profileId]) throw new Error('Wrong email or password.');
      d.me = a.profileId;
      save();
      return clone(d.profiles[a.profileId]);
    },
    async resetPassword() {
      throw new Error('Demo accounts live in this browser only, so there’s no reset email. Make a new account instead.');
    },
    // ----- following -----
    async toggleFollow(userId) {
      const d = db(), me = requireMe(d);
      if (userId === me) throw new Error('You can’t follow yourself.');
      if (!d.profiles[userId]) throw new Error('That member no longer exists.');
      d.follows = d.follows || {};
      const list = d.follows[me] || (d.follows[me] = []);
      const k = list.indexOf(userId);
      if (k >= 0) list.splice(k, 1); else list.push(userId);
      save();
      return { following: k < 0, followers: followersOf(d, userId) };
    },
    async followInfo(userId) {
      const d = db();
      return {
        followers: followersOf(d, userId),
        following: (d.follows?.[userId] || []).filter((id) => d.profiles[id]).length,
        iFollow: !!d.me && (d.follows?.[d.me] || []).includes(userId),
      };
    },
    // Members ranked by followers (or by likes their ideas got). Only people who've posted or have followers.
    async topMembers({ by = 'followers', limit = 50 } = {}) {
      const d = db();
      const rows = Object.values(d.profiles).filter((p) => !p.seed && !p.founder).map((p) => {
        const mine = d.ideas.filter((i) => i.authorId === p.id);
        return {
          ...clone(p), followers: followersOf(d, p.id), ideas: mine.length,
          likes: mine.reduce((n, i) => n + (d.likes[i.id] || []).length, 0),
          iFollow: !!d.me && (d.follows?.[d.me] || []).includes(p.id),
        };
      }).filter((r) => r.ideas > 0 || r.followers > 0);
      const key = by === 'likes' ? 'likes' : 'followers';
      rows.sort((a, b) => b[key] - a[key] || b.likes - a.likes || b.ideas - a.ideas || a.createdAt - b.createdAt);
      return rows.slice(0, limit);
    },
    // The site owner: shown as a Founder icon on the Top members page instead of in the ranking.
    async founder() {
      const d = db(), p = Object.values(d.profiles).find((x) => x.founder);
      if (!p) return null;
      return { ...clone(p), ...(await this.followInfo(p.id)) };
    },
    async myEmail() {
      const d = db();
      return Object.keys(d.accounts || {}).find((e) => d.accounts[e].profileId === d.me) || '';
    },
    async updateProfile(input) {
      const d = db(), me = requireMe(d);
      Object.assign(d.profiles[me], normalizeProfile(input));
      save();
      return clone(d.profiles[me]);
    },
    async deleteAccount() {
      const d = db(), me = requireMe(d);
      if (d.profiles[me]?.founder) throw new Error('The owner account can’t be deleted here.');
      const mine = new Set(d.ideas.filter((i) => i.authorId === me).map((i) => i.id));
      d.ideas = d.ideas.filter((i) => !mine.has(i.id));
      d.comments = d.comments.filter((c) => c.authorId !== me && !mine.has(c.ideaId));
      for (const id of Object.keys(d.likes)) {
        if (mine.has(id)) delete d.likes[id];
        else d.likes[id] = d.likes[id].filter((u) => u !== me);
      }
      if (d.follows) {
        delete d.follows[me];
        for (const k of Object.keys(d.follows)) d.follows[k] = d.follows[k].filter((u) => u !== me);
      }
      for (const e of Object.keys(d.accounts || {})) if (d.accounts[e].profileId === me) delete d.accounts[e];
      delete d.profiles[me];
      d.me = null;
      save();
    },
    async signOut() { const d = db(); d.me = null; save(); },
    async resetDemo() { localStorage.removeItem(KEY); cache = null; },
  };
})();
