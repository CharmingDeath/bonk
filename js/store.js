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

  function seed() {
    const now = Date.now();
    const P = (id, name, bio, days) => ({ id, name, bio, github: '', portfolio: '', seed: true, createdAt: now - days * DAY });
    const profiles = {
      u_maya: P('u_maya', 'Maya Chen', 'Product designer. Sketches apps on napkins.', 40),
      u_leo: P('u_leo', 'Leo Okafor', 'Backend dev who loves tiny, useful tools.', 30),
      u_sana: P('u_sana', 'Sana Iqbal', 'CS student and game jam regular.', 20),
    };
    const I = (id, authorId, days, emoji, gradient, title, description, tags) =>
      ({ id, authorId, emoji, gradient, title, description, tags, images: [], createdAt: now - days * DAY, updatedAt: now - days * DAY });
    const ideas = [
      I('i_pet', 'u_sana', 0.3, '🐣', ['#ffd29e', '#ff9fb8'], 'Focus pet',
        'A tiny desktop pet that grows when you stay focused and takes naps when you doomscroll.\n\nIt lives in your menu bar, reacts to your timer, and evolves into something different depending on what kind of work you do.',
        ['productivity', 'game']),
      I('i_fridge', 'u_leo', 1.2, '🍜', ['#b8f5c9', '#fff3a8'], 'Recipe remix',
        'Snap a photo of your fridge and get three recipes, ranked by how lazy you feel today. There is a slider for that.',
        ['food', 'ai']),
      I('i_plants', 'u_maya', 2.5, '🌱', ['#9ee7ff', '#b8f5c9'], 'Plant-swap map',
        'A map of people nearby who want to trade cuttings and seeds. Pin your spare plants, find someone with that monstera you have been eyeing.',
        ['community', 'maps']),
      I('i_skills', 'u_sana', 4, '🎸', ['#c7b8ff', '#ffb3d1'], 'Campus skill swap',
        'Teach what you are good at, learn what you are not. One hour of guitar for one hour of calculus. Tokens instead of money.',
        ['education', 'community']),
      I('i_museum', 'u_maya', 6, '🏛️', ['#a5b4ff', '#8fe3ff'], 'Pocket museum',
        'An AR app that turns any blank wall into a rotating gallery of local artists. Tap a piece to see who made it and how to support them.',
        ['ar', 'art']),
      I('i_docs', 'u_leo', 9, '📚', ['#ffb3d1', '#ffd88a'], 'Bug bounty for docs',
        'Reward people for finding the confusing parts of open-source documentation. Maintainers get a heatmap of where readers get stuck.',
        ['open-source', 'dev']),
    ];
    const likes = { i_pet: ['u_maya', 'u_leo'], i_fridge: ['u_sana', 'u_maya', 'u_leo'], i_plants: ['u_leo'], i_docs: ['u_sana'] };
    const comments = [
      { id: 'c_1', ideaId: 'i_pet', authorId: 'u_maya', text: 'I would 100% use this. Can the pet get sad if I skip lunch?', createdAt: now - 0.2 * DAY },
      { id: 'c_2', ideaId: 'i_fridge', authorId: 'u_sana', text: 'The "how lazy do you feel" slider is genius.', createdAt: now - 1 * DAY },
      { id: 'c_3', ideaId: 'i_fridge', authorId: 'u_maya', text: 'Add a "use the thing that expires first" mode!', createdAt: now - 0.8 * DAY },
    ];
    return { profiles, ideas, likes, comments, me: null };
  }

  let cache = null;
  function db() {
    if (cache) return cache;
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) { cache = JSON.parse(raw); return cache; }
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
  IS.normalizeProfile = normalizeProfile;
  IS.cleanIdea = cleanIdea;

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
    async localProfiles() { return Object.values(db().profiles).filter((p) => !p.seed).map(clone); },
    async signIn(input) {
      const d = db();
      const p = { ...normalizeProfile(input), id: 'u_' + uid(), createdAt: Date.now() };
      d.profiles[p.id] = p;
      d.me = p.id;
      save();
      return clone(p);
    },
    async switchTo(id) {
      const d = db();
      if (!d.profiles[id] || d.profiles[id].seed) throw new Error('Profile not found.');
      d.me = id;
      save();
      return clone(d.profiles[id]);
    },
    async updateProfile(input) {
      const d = db(), me = requireMe(d);
      Object.assign(d.profiles[me], normalizeProfile(input));
      save();
      return clone(d.profiles[me]);
    },
    async signOut() { const d = db(); d.me = null; save(); },
    async resetDemo() { localStorage.removeItem(KEY); cache = null; },
  };
})();
