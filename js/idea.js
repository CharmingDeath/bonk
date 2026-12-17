// Idea page: gallery, description, likes, author card with contact links, comments.
(async () => {
  const { store, ui } = IS;
  const { esc } = ui;
  ui.renderNav('');
  const root = document.getElementById('root');

  // Web addresses in the description become links (the text is escaped first, so this is safe).
  const linkify = (text) => esc(text).replace(/\bhttps?:\/\/[^\s<]+[^\s<.,;:!?)\]'"’”]/g,
    (u) => `<a href="${u}" target="_blank" rel="noopener noreferrer nofollow">${u}</a>`);
  const id = ui.param('id');
  const idea = IS.getExample?.(id) || (id ? await store.getIdea(id) : null);
  if (!idea) {
    root.innerHTML = `<div class="empty glass"><div class="empty-emoji">🫥</div><h2>Idea not found</h2>
      <p>It may have been deleted.</p><a class="btn primary" href="ideas.html">Back to ideas</a></div>`;
    return;
  }
  document.title = `${idea.title} · Bonk!`;
  let me = await store.me();
  const fi = idea.example ? null : await store.followInfo(idea.authorId);
  const mine = !!me && me.id === idea.authorId;
  const a = idea.author;
  const imgs = idea.images;

  root.innerHTML = `
    <a class="back" href="ideas.html">‹ All ideas</a>
    <div class="detail-layout">
      <article class="detail glass">
        <div class="gallery">
          <div class="gallery-main" id="gMain">${imgs.length
            ? `<img src="${esc(imgs[0])}" alt="">`
            : `<div class="cover" style="${ui.gradStyle(idea)}"><span>${esc(idea.emoji)}</span></div>`}</div>
          ${imgs.length > 1 ? `<div class="thumbs" id="thumbs">${imgs.map((s, k) =>
            `<button class="thumb ${k ? '' : 'on'}" data-k="${k}" aria-label="Picture ${k + 1}"><img src="${esc(s)}" alt=""></button>`).join('')}</div>` : ''}
        </div>
        <div class="detail-body">
          ${idea.tags.length ? `<div class="tags">${idea.tags.map((t) => `<a class="tag" href="ideas.html?tag=${encodeURIComponent(t)}">#${esc(t)}</a>`).join('')}</div>` : ''}
          ${idea.example ? '<p class="example-note">💡 This is an example idea, here to show what people share on Bonk!</p>' : ''}
          <h1 class="detail-title">${esc(idea.title)}</h1>
          <p class="meta">Shared ${ui.timeAgo(idea.createdAt)}${idea.updatedAt - idea.createdAt > 60000 ? ` · edited ${ui.timeAgo(idea.updatedAt)}` : ''}</p>
          <div class="desc">${linkify(idea.description)}</div>
          <div class="actions">
            <button class="btn like ${idea.liked ? 'on' : ''}" id="like" aria-pressed="${idea.liked}"><span class="heart">♥</span><span id="likeN">${idea.likeCount}</span></button>
            <button class="btn" id="copy">🔗 Copy link</button>
            ${mine ? `<span class="spacer"></span><a class="btn" href="new.html?id=${encodeURIComponent(idea.id)}">✏️ Edit</a><button class="btn danger" id="del">Delete</button>` : ''}
          </div>
        </div>
      </article>

      <aside class="side">
        <div class="author-card glass">
          <span class="label">Shared by</span>
          ${ui.avatar(a, 72)}
          <h3>${esc(a?.name || 'Unknown')}</h3>
          ${idea.example ? '<p>This is where the person who shared the idea shows up, with their GitHub and portfolio so you can get in touch.</p>' : ''}
          ${fi && !a?.founder ? `<span class="follower-count" data-followers="${esc(a.id)}">${ui.plural(fi.followers, 'follower', 'followers')}</span>` : ''}
          ${a?.bio ? `<p>${esc(a.bio)}</p>` : ''}
          ${fi && !mine ? ui.followButton(a.id, fi.iFollow) : ''}
          ${a && !idea.example ? `<div class="links">${ui.linkPills(a)}</div>
          <a class="btn small" href="profile.html?id=${encodeURIComponent(a.id)}">View profile</a>` : ''}
        </div>
      </aside>
    </div>

    <section class="comments glass">
      <h2>Comments <span class="count" id="cCount"></span></h2>
      <form class="c-form" id="cForm">
        <span id="cAvatar">${ui.avatar(me, 38)}</span>
        <textarea class="input" id="cText" rows="1" maxlength="1000" placeholder="Say something nice or useful…"></textarea>
        <button class="btn primary" type="submit">Post</button>
      </form>
      <ul class="c-list" id="cList"></ul>
    </section>`;

  ui.wireFollow(root);

  // gallery
  const gMain = document.getElementById('gMain');
  document.getElementById('thumbs')?.addEventListener('click', (e) => {
    const t = e.target.closest('.thumb');
    if (!t) return;
    gMain.innerHTML = `<img src="${esc(imgs[+t.dataset.k])}" alt="">`;
    document.querySelectorAll('.thumb').forEach((x) => x.classList.toggle('on', x === t));
  });

  async function ensureMe() {
    if (me) return me;
    me = await ui.requireUser();
    if (me) document.getElementById('cAvatar').innerHTML = ui.avatar(me, 38);
    return me;
  }

  // like
  const likeBtn = document.getElementById('like');
  const exampleOnly = !!idea.example; // examples aren't saved anywhere, so they can't be liked or commented on
  const exampleMsg = 'This is an example idea. Share your own to get likes and comments!';
  likeBtn.addEventListener('click', async () => {
    if (exampleOnly) return ui.toast(exampleMsg);
    if (!(await ensureMe())) return;
    try {
      const r = await store.toggleLike(idea.id);
      likeBtn.classList.toggle('on', r.liked);
      likeBtn.setAttribute('aria-pressed', r.liked);
      document.getElementById('likeN').textContent = r.count;
      likeBtn.classList.remove('pulse'); void likeBtn.offsetWidth; likeBtn.classList.add('pulse');
      if (r.liked) {
        const b = likeBtn.getBoundingClientRect();
        ui.burst(b.left + 22, b.top + b.height / 2, ['#ff3f7f', '#ff9cc8', '#ffd88a'], 8, 25, 55);
      }
    } catch (e) { ui.toast(e.message); }
  });

  // copy link
  document.getElementById('copy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(location.href); ui.toast('Link copied 📋'); }
    catch { ui.toast('Couldn’t copy. Copy the address bar instead.'); }
  });

  // delete
  document.getElementById('del')?.addEventListener('click', async () => {
    if (!(await ui.confirm('Delete this idea?', 'Its pictures, likes and comments will be gone for good.'))) return;
    try { await store.deleteIdea(idea.id); ui.flash('Idea deleted'); location.href = 'ideas.html'; }
    catch (e) { ui.toast(e.message); }
  });

  // comments
  const cList = document.getElementById('cList');
  const cCount = document.getElementById('cCount');
  function commentHTML(c, i = 0) {
    return `<li class="c-item" style="animation-delay:${i * 40}ms">
      ${ui.avatar(c.author, 34)}
      <div class="c-bubble">
        <div class="c-head">
          ${c.author ? `<a href="profile.html?id=${encodeURIComponent(c.author.id)}">${esc(c.author.name)}</a>` : '<b>Unknown</b>'}
          <time>${ui.timeAgo(c.createdAt)}</time>
          ${me && c.authorId === me.id ? `<button class="del" data-id="${esc(c.id)}">Delete</button>` : ''}
        </div>
        <div class="c-text">${esc(c.text)}</div>
      </div>
    </li>`;
  }
  async function renderComments() {
    if (exampleOnly) { cList.innerHTML = '<li class="c-empty">On real ideas, people’s comments show up here.</li>'; return; }
    const list = await store.listComments(idea.id);
    cCount.textContent = list.length ? `(${list.length})` : '';
    cList.innerHTML = list.length ? list.map(commentHTML).join('') : '<li class="c-empty">No comments yet. Be the first!</li>';
  }
  cList.addEventListener('click', async (e) => {
    const b = e.target.closest('.del');
    if (!b) return;
    try { await store.deleteComment(b.dataset.id); renderComments(); } catch (err) { ui.toast(err.message); }
  });
  const cText = document.getElementById('cText');
  cText.addEventListener('focus', () => { if (exampleOnly) { cText.blur(); ui.toast(exampleMsg); return; } if (!me) { cText.blur(); ensureMe().then((u) => u && cText.focus()); } });
  cText.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) document.getElementById('cForm').requestSubmit(); });
  document.getElementById('cForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!(await ensureMe())) return;
    try {
      await store.addComment(idea.id, cText.value);
      cText.value = '';
      await renderComments();
    } catch (err) { ui.toast(err.message); }
  });
  renderComments();
})();
