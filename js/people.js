// Top members: everyone who has shared ideas or has followers, ranked by followers or by likes.
(async () => {
  const { store, ui } = IS;
  const { esc } = ui;
  ui.renderNav('top');
  const root = document.getElementById('root');
  const MEDALS = ['🥇', '🥈', '🥉'];
  let by = ui.param('by') === 'likes' ? 'likes' : 'followers';

  root.innerHTML = `
    <header class="page-head">
      <div>
        <h1 class="page-title">Top members</h1>
        <p class="page-sub">The people behind the ideas everyone’s following. Follow your favourites.</p>
      </div>
      <div class="head-actions">
      <button type="button" class="founder-chip" id="founder" hidden></button>
      <div class="seg" id="by" role="tablist" aria-label="Rank by">
        <button data-by="followers" class="${by === 'followers' ? 'on' : ''}">Most followed</button>
        <button data-by="likes" class="${by === 'likes' ? 'on' : ''}">Most liked</button>
      </div>
      </div>
    </header>
    <ol class="top-list" id="list"></ol>`;
  const list = document.getElementById('list');

  async function render() {
    const [rows, me] = await Promise.all([store.topMembers({ by }), store.me()]);
    if (!rows.length) {
      list.outerHTML = `<div class="empty glass" id="list"><div class="empty-emoji empty-ico">${ui.TROPHY}</div><h2>No members yet</h2>
        <p>Share an idea and you’ll be first on the board.</p><a class="btn primary" href="new.html">Share an idea</a></div>`;
      return;
    }
    list.innerHTML = rows.map((p, i) => `
      <li class="member glass" style="animation-delay:${Math.min(i, 12) * 50}ms">
        <span class="rank ${i < 3 ? 'medal' : ''}" aria-label="Rank ${i + 1}">${i < 3 ? MEDALS[i] : i + 1}</span>
        <a class="member-main" href="profile.html?id=${encodeURIComponent(p.id)}">
          ${ui.avatar(p, 52)}
          <span class="member-text">
            <b>${esc(p.name)}</b>
            ${p.bio ? `<span class="member-bio">${esc(p.bio)}</span>` : ''}
            <span class="member-stats">
              <span class="${by === 'followers' ? 'hi' : ''}"><b data-followers="${esc(p.id)}" data-short>${p.followers}</b> follower${p.followers === 1 ? '' : 's'}</span>
              <span class="${by === 'likes' ? 'hi' : ''}"><b>${p.likes}</b> like${p.likes === 1 ? '' : 's'}</span>
              <span><b>${p.ideas}</b> idea${p.ideas === 1 ? '' : 's'}</span>
            </span>
          </span>
        </a>
        ${me?.id === p.id ? '<span class="you-pill">You</span>' : ui.followButton(p.id, p.iFollow, 'small')}
      </li>`).join('');
  }

  document.getElementById('by').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || b.dataset.by === by) return;
    by = b.dataset.by;
    document.querySelectorAll('#by button').forEach((x) => x.classList.toggle('on', x === b));
    const url = new URL(location.href);
    by === 'likes' ? url.searchParams.set('by', 'likes') : url.searchParams.delete('by');
    history.replaceState(null, '', url);
    render();
  });
  // The founder: a small icon in the header, not a place in the ranking. Tap it for their card.
  const fBtn = document.getElementById('founder');
  async function showFounder() {
    const [f, me] = await Promise.all([store.founder(), store.me()]);
    if (!f) return;
    fBtn.hidden = false;
    fBtn.title = `${f.name}, founder of Bonk!`;
    fBtn.innerHTML = `<span class="fc-av">${ui.avatar(f, 30)}<span class="fc-crown" aria-hidden="true">👑</span></span><span class="fc-lbl">Founder</span>`;
    fBtn.onclick = () => {
      const s = ui.sheet(`<div class="grabber"></div>
        <div class="founder-card">
          <span class="fc-av big">${ui.avatar(f, 84)}<span class="fc-crown" aria-hidden="true">👑</span></span>
          <span class="label">Founder of Bonk!</span>
          <h2 class="sheet-title">${esc(f.name)}</h2>
          ${f.bio ? `<p class="sheet-sub">${esc(f.bio)}</p>` : ''}
          <span class="follower-count" data-followers="${esc(f.id)}">${ui.plural(f.followers, 'follower', 'followers')}</span>
          <div class="links">${ui.linkPills(f)}</div>
          <div class="founder-actions">
            ${me?.id === f.id ? '' : ui.followButton(f.id, f.iFollow)}
            <a class="btn" href="profile.html?id=${encodeURIComponent(f.id)}">View profile</a>
          </div>
        </div>`);
      ui.wireFollow(s.el);
    };
  }

  ui.wireFollow(root);
  showFounder();
  render();
})();
