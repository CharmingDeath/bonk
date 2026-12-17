// Profile page: who someone is, how to reach them, and their ideas.
(async () => {
  const { store, ui } = IS;
  const { esc } = ui;
  const root = document.getElementById('root');
  const me = await store.me();
  const id = ui.param('id') || me?.id;
  ui.renderNav(me && id === me.id ? 'me' : '');

  if (!id) {
    root.innerHTML = `<div class="empty glass"><div class="empty-emoji">🙋</div><h2>You’re not signed in</h2>
      <p>Make a profile to share ideas and leave comments.</p><button class="btn primary" id="gate">Sign in</button></div>`;
    document.getElementById('gate').onclick = async () => { if (await ui.requireUser()) location.reload(); };
    return;
  }
  const p = await store.getProfile(id); // the owner's profile hides its follower and following counts
  if (!p) {
    root.innerHTML = `<div class="empty glass"><div class="empty-emoji">🫥</div><h2>Profile not found</h2><a class="btn primary" href="ideas.html">Explore ideas</a></div>`;
    return;
  }
  document.title = `${p.name} · Bonk!`;
  const mine = !!me && me.id === p.id;
  const [ideas, f] = await Promise.all([store.listIdeas({ authorId: p.id }), store.followInfo(p.id)]);
  const likes = ideas.reduce((n, i) => n + i.likeCount, 0);
  const first = esc(p.name.split(' ')[0]);

  root.innerHTML = `
    <section class="profile-head glass">
      ${ui.avatar(p, 96)}
      <div class="ph-text">
        <h1>${esc(p.name)}</h1>
        <p class="bio">${esc(p.bio) || (mine ? 'Add a short bio so people know what you’re into.' : '')}</p>
        <div class="links">${ui.linkPills(p)}</div>
        <div class="stats">
          ${p.founder ? '' : `<span><b data-followers="${esc(p.id)}" data-short>${f.followers}</b> follower${f.followers === 1 ? '' : 's'}</span>
          <span><b>${f.following}</b> following</span>`}
          <span><b>${ideas.length}</b> idea${ideas.length === 1 ? '' : 's'}</span>
          <span><b>${likes}</b> like${likes === 1 ? '' : 's'}</span>
          <span>Joined ${new Date(p.createdAt).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })}</span>
        </div>
      </div>
      ${mine ? '<div class="ph-actions"><button class="btn" id="edit">Edit profile</button><button class="btn" id="out">Sign out</button></div>'
        : `<div class="ph-actions">${ui.followButton(p.id, f.iFollow, 'primary-ish')}</div>`}
    </section>
    <h2 class="section-title">${mine ? 'Your ideas' : `Ideas by ${first}`}</h2>
    ${ideas.length
      ? `<div class="grid">${ideas.map((x, i) => ui.ideaCard(x, i)).join('')}</div>`
      : `<div class="empty glass"><div class="empty-emoji">🌱</div><h2>No ideas yet</h2>
         ${mine ? '<p>Your first one is waiting.</p><a class="btn primary" href="new.html">Share an idea</a>' : `<p>${first} hasn’t shared anything yet.</p>`}</div>`}`;

  ui.wireFollow(root);
  if (mine) {
    document.getElementById('edit').onclick = async () => { if (await ui.openProfileSheet('edit')) location.reload(); };
    document.getElementById('out').onclick = async () => { await store.signOut(); ui.flash('Signed out 👋'); location.href = 'ideas.html'; };
  }
})();
