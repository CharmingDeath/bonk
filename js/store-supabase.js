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
    const c = e.code || '', m = e.message || '';
    if (c === 'invalid_credentials' || /invalid login credentials/i.test(m)) return 'Wrong email or password.';
    if (c === 'email_not_confirmed' || /email not confirmed/i.test(m)) return 'Please confirm your email first. Check your inbox for the link.';
    if (c === 'user_already_exists' || /already registered/i.test(m)) return 'There’s already an account with that email. Try signing in.';
    if (c === 'weak_password' || /password should/i.test(m)) return 'Pick a stronger password: at least 8 characters, mixing letters and numbers.';
    if (/rate.?limit|too many/i.test(c + m)) return 'Too many tries. Wait a minute and try again.';
    if (c === 'email_address_invalid' || /invalid.*email|email.*invalid/i.test(m)) return 'That email doesn’t look right.';
    if (e.code === '42501' || /row-level security|permission/i.test(e.message)) return 'You don’t have permission to do that.';
    if (/JWT|session|token/i.test(e.message)) return 'Your sign-in expired. Please sign in again.';
    if (/Failed to fetch|NetworkError/i.test(e.message)) return 'Couldn’t reach the server. Check your connection.';
    return e.message || 'Something went wrong.';
  }
  function check(error) { if (error) { console.error(error); throw new Error(friendly(error)); } }

  const toProfile = (r) => r ? {
    id: r.id, name: r.name, github: r.github, portfolio: r.portfolio, bio: r.bio,
    avatarUrl: r.avatar_url, createdAt: ts(r.created_at), founder: !!r.is_owner,
  } : null;
  const toIdea = (r, myLikes) => ({
    id: r.id, authorId: r.author_id, title: r.title, description: r.description,
    tags: r.tags || [], images: r.images || [], emoji: r.emoji, gradient: r.gradient, pinned: !!r.pinned,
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
  // Opening a "reset your password" email link signs you in and fires PASSWORD_RECOVERY,
  // possibly before the page has asked to hear about it, so remember it until it does.
  let recoveryCb = null, recoveryPending = false;
  sb.auth.onAuthStateChange((event, session) => {
    sessionUser = session?.user || null;
    if (!sessionUser) meCache = null;
    if (event === 'PASSWORD_RECOVERY') { if (recoveryCb) recoveryCb(); else recoveryPending = true; }
  });
  // Where email links (confirm sign-up, reset password) send people back to: this page, without extras.
  const pageUrl = () => location.origin + location.pathname;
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
    async countIdeas() {
      const { count, error } = await sb.from('ideas').select('id', { count: 'exact', head: true });
      check(error);
      return count ?? 0;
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
    // Accounts: email + password, or GitHub. Supabase keeps you signed in on this device
    // (it saves the session and refreshes it quietly) until you sign out.
    async signUpWithEmail(input) {
      const { email, password, name } = IS.checkCredentials(input, true);
      const { data, error } = await sb.auth.signUp({
        email, password, options: { data: { full_name: name }, emailRedirectTo: pageUrl() },
      });
      check(error);
      // With email confirmation on, an address that's already taken comes back with no identities.
      if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        throw new Error('There’s already an account with that email. Try signing in.');
      }
      if (!data.session) return { needsConfirm: true, email };
      sessionUser = data.session.user; meCache = null;
      return { profile: await this.me() };
    },
    async signInWithEmail(input) {
      const { email, password } = IS.checkCredentials(input, false);
      const { data, error } = await sb.auth.signInWithPassword({ email, password });
      check(error);
      sessionUser = data.user; meCache = null;
      return this.me();
    },
    async resetPassword(rawEmail) {
      const email = IS.checkEmail(rawEmail);
      const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: pageUrl() });
      check(error);
    },
    async updatePassword(password) {
      await requireUid();
      password = String(password ?? '');
      if (password.length < 8) throw new Error('Use at least 8 characters for your password.');
      if (password.length > 72) throw new Error('That password is too long (72 characters max).');
      const { error } = await sb.auth.updateUser({ password });
      check(error);
    },
    onPasswordRecovery(cb) {
      recoveryCb = cb;
      if (recoveryPending) { recoveryPending = false; cb(); }
    },
    // ----- following -----
    async toggleFollow(userId) {
      const uid = await requireUid();
      if (userId === uid) throw new Error('You can’t follow yourself.');
      if (!isUuid(userId)) throw new Error('That member no longer exists.');
      const { data: existing, error: e1 } = await sb.from('follows').select('followee_id')
        .eq('follower_id', uid).eq('followee_id', userId).maybeSingle();
      check(e1);
      if (existing) {
        const { error } = await sb.from('follows').delete().eq('follower_id', uid).eq('followee_id', userId);
        check(error);
      } else {
        const { error } = await sb.from('follows').insert({ followee_id: userId });
        if (error && error.code !== '23505') check(error); // 23505 = already following (double tap)
      }
      const { count, error: e2 } = await sb.from('follows').select('*', { count: 'exact', head: true }).eq('followee_id', userId);
      check(e2);
      return { following: !existing, followers: count ?? 0 };
    },
    async followInfo(userId) {
      if (!isUuid(userId)) return { followers: 0, following: 0, iFollow: false };
      const u = await user();
      const head = (col) => sb.from('follows').select('*', { count: 'exact', head: true }).eq(col, userId);
      const [a, b, c] = await Promise.all([
        head('followee_id'), head('follower_id'),
        u ? sb.from('follows').select('followee_id').eq('follower_id', u.id).eq('followee_id', userId).maybeSingle() : { data: null },
      ]);
      check(a.error); check(b.error); if (c.error) check(c.error);
      return { followers: a.count ?? 0, following: b.count ?? 0, iFollow: !!c.data };
    },
    async topMembers({ by = 'followers', limit = 50 } = {}) {
      const [{ data, error }, u] = await Promise.all([
        sb.rpc('top_members', { sort_by: by === 'likes' ? 'likes' : 'followers', max_rows: limit }), user(),
      ]);
      check(error);
      let mine = new Set();
      if (u && data.length) {
        const r = await sb.from('follows').select('followee_id').eq('follower_id', u.id).in('followee_id', data.map((x) => x.id));
        check(r.error);
        mine = new Set(r.data.map((x) => x.followee_id));
      }
      return data.map((r) => ({
        ...toProfile(r), followers: Number(r.followers), ideas: Number(r.ideas), likes: Number(r.likes), iFollow: mine.has(r.id),
      }));
    },
    async founder() {
      const { data, error } = await sb.from('profiles').select('*').eq('is_owner', true).limit(1).maybeSingle();
      check(error);
      if (!data) return null;
      return { ...toProfile(data), ...(await this.followInfo(data.id)) };
    },
    async myEmail() { return (await user())?.email || ''; },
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
    // Delete your own account. Pictures go first (the database isn't allowed to remove them itself),
    // then the database deletes the account, which takes your profile, ideas, likes, comments and follows with it.
    async deleteAccount() {
      const uid = await requireUid();
      if ((await this.me())?.founder) throw new Error('The owner account can’t be deleted here.');
      for (let round = 0; round < 50; round++) {
        const { data: files, error } = await sb.storage.from(BUCKET).list(uid, { limit: 100 });
        check(error);
        if (!files.length) break;
        const { data: gone, error: e2 } = await sb.storage.from(BUCKET).remove(files.map((f) => `${uid}/${f.name}`));
        check(e2);
        if (!gone?.length) break; // nothing more we're allowed to remove
      }
      const { error } = await sb.rpc('delete_my_account');
      check(error);
      meCache = null;
      sessionUser = null;
      await sb.auth.signOut({ scope: 'local' }); // the account is gone; just forget it on this device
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
