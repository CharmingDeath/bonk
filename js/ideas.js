// Explore page: search, tag filter, sort, idea grid.
// Example ideas (js/examples.js) fill the page while it's young: all 12 at first, one fewer for each
// real idea, never fewer than 3; from the 10th real idea on, those 3 live behind the Examples button.
(async () => {
  const { store, ui } = IS;
  ui.renderNav('explore');

  const state = { q: ui.param('q') || '', tag: ui.param('tag') || '', sort: 'new' };
  const grid = document.getElementById('grid');
  const empty = document.getElementById('empty');
  const tagsEl = document.getElementById('tags');
  const qInput = document.getElementById('q');
  const sortEl = document.getElementById('sort');
  qInput.value = state.q;

  const plan = IS.examplePlan(await store.countIdeas());
  const matches = (x) => (!state.tag || x.tags.includes(state.tag)) &&
    (!state.q || `${x.title} ${x.description} ${x.tags.join(' ')}`.toLowerCase().includes(state.q.toLowerCase()));

  async function renderTags() {
    const real = await store.allTags();
    const tags = [...real, ...[...new Set(plan.inline.flatMap((x) => x.tags))].filter((t) => !real.includes(t)).sort()];
    tagsEl.innerHTML = ['', ...tags].map((t) =>
      `<button class="chip ${t === state.tag ? 'on' : ''}" data-tag="${ui.esc(t)}">${t ? '#' + ui.esc(t) : 'All'}</button>`).join('');
  }
  async function render() {
    const real = await store.listIdeas(state);
    const ex = plan.inline.filter(matches);
    if (state.sort === 'top') ex.sort((a, b) => b.likeCount - a.likeCount);
    const pinned = real.filter((x) => x.pinned);
    const ideas = [...pinned, ...real.filter((x) => !x.pinned), ...ex]; // pinned first, then real ideas, then examples
    grid.innerHTML = ideas.map((x, i) => ui.ideaCard(x, i)).join('');
    empty.hidden = ideas.length > 0;
    const url = new URL(location.href);
    state.q ? url.searchParams.set('q', state.q) : url.searchParams.delete('q');
    state.tag ? url.searchParams.set('tag', state.tag) : url.searchParams.delete('tag');
    history.replaceState(null, '', url);
  }

  tagsEl.addEventListener('click', (e) => {
    const b = e.target.closest('.chip');
    if (!b) return;
    state.tag = b.dataset.tag;
    renderTags(); render();
  });
  let timer;
  qInput.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(() => { state.q = qInput.value.trim(); render(); }, 160);
  });
  sortEl.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || b.dataset.sort === state.sort) return;
    state.sort = b.dataset.sort;
    sortEl.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
    render();
  });

  // Examples button (only once the examples have moved out of the grid)
  const exBtn = document.getElementById('exBtn');
  if (plan.tucked.length) {
    exBtn.hidden = false;
    exBtn.addEventListener('click', () => {
      ui.sheet(`<div class="grabber"></div>
        <h2 class="sheet-title">Example ideas</h2>
        <p class="sheet-sub">Not sure what to post? Here’s the kind of thing people share on Bonk!</p>
        <div class="ex-list">${plan.tucked.map((x) => `
          <a class="ex-row" href="idea.html?id=${encodeURIComponent(x.id)}">
            <span class="ex-tile" style="${ui.gradStyle(x)}">${ui.esc(x.emoji)}</span>
            <span class="ex-text"><b>${ui.esc(x.title)}</b><span>${ui.esc(x.description.split('\n')[0])}</span></span>
          </a>`).join('')}</div>
        <div class="sheet-actions"><button class="btn" data-close>Close</button><a class="btn primary" href="new.html">＋ Share yours</a></div>`);
    });
  }

  await renderTags();
  await render();
})();
