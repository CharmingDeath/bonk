// Supabase backend: real accounts (GitHub sign-in), one shared database, picture storage.
// Switched on by filling in js/config.js. Offers the same functions as the demo store in store.js,
// so the pages don't know or care which one they're talking to.
(function () {
  const cfg = window.IS_CONFIG || {};
  const url = String(cfg.supabaseUrl || '').trim().replace(/\/+$/, '');
  const key = String(cfg.supabaseAnonKey || '').trim();
  if (!url || !key) return; // not configured: stay in demo mode
  if (!window.supabase?.createClient) {
    console.warn('Supabase library failed to load; staying in demo mode.');
    IS.backendError = 'Couldn’t reach the server, so this is demo mode. Check your connection.';
    return;
  }

  const sb = window.supabase.createClient(url, key);
  const BUCKET = 'idea-images';
  const PUBLIC_PREFIX = `${url}/storage/v1/object/public/${BUCKET}/`;
  const IDEA_SELECT = '*, author:profiles!ideas_author_id_fkey(*), likes(count), comments(count)';
  const COMMENT_SELECT = '*, author:profiles!comments_author_id_fkey(*)';
  const isUuid = (s) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(s || ''));
  const ts = (s) => Date.parse(s);

  function friendly(e) {
    if (e.code === '42501' || /row-level security|permission/i.test(e.message)) return 'You don’t have permission to do that.';
    if (/JWT|session|token/i.test(e.message)) return 'Your sign-in expired. Please sign in again.';
    if (/Failed to fetch|NetworkError/i.test(e.message)) return 'Couldn’t reach the server. Check your connection.';
    return e.message || 'Something went wrong.';
  }
  function check(error) { if (error) { console.error(error); throw new Error(friendly(error)); } }

  const toProfile = (r) => r ? {
    id: r.id, name: r.name, github: r.github, portfolio: r.portfolio, bio: r.bio,
    avatarUrl: r.avatar_url, createdAt: ts(r.created_at),
  } : null;
  const toIdea = (r, myLikes) => ({
    id: r.id, authorId: r.author_id, title: r.title, description: r.description,
    tags: r.tags || [], images: r.images || [], emoji: r.emoji, gradient: r.gradient,
    createdAt: ts(r.created_at), updatedAt: ts(r.updated_at),
    author: toProfile(r.author),
    likeCount: r.likes?.[0]?.count ?? 0,
    commentCount: r.comments?.[0]?.count ?? 0,
    liked: myLikes.has(r.id),
  });
  const toComment = (r) => ({ id: r.id, ideaId: r.idea_id, authorId: r.author_id, text: r.text, createdAt: ts(r.created_at), author: toProfile(r.author) });

  // ---------- session ----------
  let sessionUser; // undefined until first checked
  let meCache = null;
  async function user() {
    if (sessionUser === undefined) {
      const { data } = await sb.auth.getSession(); // also finishes a GitHub sign-in redirect
      sessionUser = data.session?.user || null;
    }
    return sessionUser;
  }
  sb.auth.onAuthStateChange((_event, session) => {
    sessionUser = session?.user || null;
    if (!sessionUser) meCache = null;
  });
  async function requireUid() {
    const u = await user();
    if (!u) throw new Error('Please sign in first.');
    return u.id;
  }
  async function myLikeSet() {
    const u = await user();
    if (!u) return new Set();
    const { data, error } = await sb.from('likes').select('idea_id').eq('user_id', u.id);
    check(error);
    return new Set(data.map((r) => r.idea_id));
  }

  // ---------- pictures ----------
  // New pictures arrive as data: URLs (already shrunk by ui.compressImage). Upload them and
  // return public https URLs. Pictures that are already https URLs are kept as they are.
  async function uploadImages(images, uid) {
    const urls = [], uploaded = [];
    try {
      for (const src of images) {
        if (!src.startsWith('data:')) { urls.push(src); continue; }
        const blob = await (await fetch(src)).blob();
        const path = `${uid}/${crypto.randomUUID()}.jpg`;
        const { error } = await sb.storage.from(BUCKET).upload(path, blob, { contentType: blob.type || 'image/jpeg', cacheControl: '31536000' });
        check(error);
        uploaded.push(PUBLIC_PREFIX + path);
        urls.push(sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl);
      }
    } catch (e) {
      removeImages(uploaded);
      throw e;
    }
    return { urls, uploaded };
  }
  async function removeImages(urls) {
    const paths = (urls || []).filter((u) => u.startsWith(PUBLIC_PREFIX)).map((u) => decodeURIComponent(u.slice(PUBLIC_PREFIX.length)));
    if (!paths.length) return;
    const { error } = await sb.storage.from(BUCKET).remove(paths);
    if (error) console.warn('Couldn’t delete old pictures', error);
  }

  IS.store = {
    mode: 'supabase',

    // ----- ideas -----
    async listIdeas({ q = '', tag = '', sort = 'new', authorId = '' } = {}) {
      if (authorId && !isUuid(authorId)) return [];
      let query = sb.from('ideas').select(IDEA_SELECT).order('created_at', { ascending: false }).limit(500);
      if (tag) query = query.contains('tags', [tag]);
      if (authorId) query = query.eq('author_id', authorId);
      const [{ data, error }, mine] = await Promise.all([query, myLikeSet()]);
      check(error);
      const needle = q.toLowerCase();
      const list = data.map((r) => toIdea(r, mine))
        .filter((i) => !needle || `${i.title} ${i.description} ${i.tags.join(' ')}`.toLowerCase().includes(needle));
      if (sort === 'top') list.sort((a, b) => b.likeCount - a.likeCount || b.createdAt - a.createdAt);
      return list;
    },
    async getIdea(id) {
      if (!isUuid(id)) return null;
      const [{ data, error }, mine] = await Promise.all([sb.from('ideas').select(IDEA_SELECT).eq('id', id).maybeSingle(), myLikeSet()]);
      check(error);
      return data ? toIdea(data, mine) : null;
    },
    async allTags() {
      const { data, error } = await sb.from('ideas').select('tags').limit(1000);
      check(error);
      const counts = {};
      data.forEach((r) => (r.tags || []).forEach((t) => { counts[t] = (counts[t] || 0) + 1; }));
      return Object.keys(counts).sort((a, b) => counts[b] - counts[a] || a.localeCompare(b));
    },
    async saveIdea(input) {
      const uid = await requireUid();
      const clean = IS.cleanIdea(input);
      let before = null;
      if (input.id) {
        const { data, error } = await sb.from('ideas').select('author_id, images').eq('id', input.id).maybeSingle();
        check(error);
        if (!data) throw new Error('That idea no longer exists.');
        if (data.author_id !== uid) throw new Error('You can only edit your own ideas.');
        before = data;
      }
      const { urls, uploaded } = await uploadImages(clean.images, uid);
      const row = { ...clean, images: urls };
      try {
        if (input.id) {
          const { error } = await sb.from('ideas').update(row).eq('id', input.id);
          check(error);
          removeImages(before.images.filter((u) => !urls.includes(u)));
          return input.id;
        }
        const { data, error } = await sb.from('ideas').insert(row).select('id').single();
        check(error);
        return data.id;
      } catch (e) {
        removeImages(uploaded);
        throw e;
      }
    },
    async deleteIdea(id) {
      const uid = await requireUid();
      const { data, error } = await sb.from('ideas').delete().eq('id', id).eq('author_id', uid).select('images');
      check(error);
      if (!data.length) throw new Error('You can only delete your own ideas.');
      removeImages(data[0].images);
    },
    async toggleLike(id) {
      const uid = await requireUid();
      const { data: existing, error: e1 } = await sb.from('likes').select('idea_id').eq('idea_id', id).eq('user_id', uid).maybeSingle();
      check(e1);
      if (existing) {
        const { error } = await sb.from('likes').delete().eq('idea_id', id).eq('user_id', uid);
        check(error);
      } else {
        const { error } = await sb.from('likes').insert({ idea_id: id });
        if (error && error.code !== '23505') check(error); // 23505 = already liked (double tap)
      }
      const { count, error: e2 } = await sb.from('likes').select('*', { count: 'exact', head: true }).eq('idea_id', id);
      check(e2);
      return { liked: !existing, count: count ?? 0 };
    },

    // ----- comments -----
    async listComments(ideaId) {
      if (!isUuid(ideaId)) return [];
      const { data, error } = await sb.from('comments').select(COMMENT_SELECT).eq('idea_id', ideaId).order('created_at');
      check(error);
      return data.map(toComment);
    },
    async addComment(ideaId, text) {
      await requireUid();
      text = String(text ?? '').trim().slice(0, 1000);
      if (!text) throw new Error('Write something first.');
      const { data, error } = await sb.from('comments').insert({ idea_id: ideaId, text }).select(COMMENT_SELECT).single();
      check(error);
      return toComment(data);
    },
    async deleteComment(id) {
      const uid = await requireUid();
      const { data, error } = await sb.from('comments').delete().eq('id', id).eq('author_id', uid).select('id');
      check(error);
      if (!data.length) throw new Error('You can only delete your own comments.');
    },

    // ----- people -----
    async me() {
      const u = await user();
      if (!u) return null;
      if (meCache?.id === u.id) return { ...meCache };
      let { data, error } = await sb.from('profiles').select('*').eq('id', u.id).maybeSingle();
      check(error);
      if (!data) {
        // Normally the database makes the profile at sign-up. This is a fallback.
        const m = u.user_metadata || {};
        const gh = /^[A-Za-z0-9-]{1,39}$/.test(m.user_name || '') ? m.user_name : '';
        const row = {
          id: u.id,
          name: String(m.full_name || m.name || gh || 'New member').slice(0, 50),
          github: gh,
          avatar_url: /^https:\/\//i.test(m.avatar_url || '') ? m.avatar_url : '',
        };
        ({ data, error } = await sb.from('profiles').insert(row).select().single());
        check(error);
      }
      meCache = toProfile(data);
      return { ...meCache };
    },
    async getProfile(id) {
      if (!isUuid(id)) return null;
      const { data, error } = await sb.from('profiles').select('*').eq('id', id).maybeSingle();
      check(error);
      return toProfile(data);
    },
    async localProfiles() { return []; },
    async switchTo() { throw new Error('Not available with real accounts.'); },
    async signIn() { return this.signInWithGitHub(); },
    async signInWithGitHub() {
      const { error } = await sb.auth.signInWithOAuth({ provider: 'github', options: { redirectTo: location.href } });
      check(error);
      return null; // the browser now goes to GitHub and comes back signed in
    },
    async updateProfile(input) {
      const uid = await requireUid();
      const p = IS.normalizeProfile(input);
      const { data, error } = await sb.from('profiles').update(p).eq('id', uid).select().single();
      check(error);
      meCache = toProfile(data);
      return { ...meCache };
    },
    async signOut() {
      meCache = null;
      const { error } = await sb.auth.signOut();
      sessionUser = null;
      check(error);
    },
    async resetDemo() {},
  };
})();
