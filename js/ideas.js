// Explore page: search, tag filter, sort, idea grid.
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

  async function renderTags() {
    const tags = await store.allTags();
    tagsEl.innerHTML = ['', ...tags].map((t) =>
      `<button class="chip ${t === state.tag ? 'on' : ''}" data-tag="${ui.esc(t)}">${t ? '#' + ui.esc(t) : 'All'}</button>`).join('');
  }
  async function render() {
    const ideas = await store.listIdeas(state);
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

  await renderTags();
  await render();
})();
