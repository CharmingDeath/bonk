// Share / edit an idea, with a live preview card.
(async () => {
  const { store, ui } = IS;
  const { esc } = ui;
  ui.renderNav('new');
  const root = document.getElementById('root');
  const editId = ui.param('id');

  const me = await store.me();
  if (!me) {
    root.innerHTML = `<div class="empty glass"><div class="empty-emoji">✍️</div><h2>Sign in to share an idea</h2>
      <p>It takes ten seconds: just a name, plus links if you want.</p><button class="btn primary" id="gate">Sign in</button></div>`;
    const go = async () => { if (await ui.requireUser()) location.reload(); };
    document.getElementById('gate').onclick = go;
    go();
    return;
  }

  const EMOJIS = ['💡', '🚀', '🎨', '🧠', '🛠️', '🌱', '🎮', '📱', '🎸', '🍜', '🪐', '📚', '🧩', '🤖', '🌍', '❤️'];
  const GRADS = [['#c7b8ff', '#ffb3d1'], ['#9ee7ff', '#b8f5c9'], ['#ffd29e', '#ff9fb8'], ['#b8f5c9', '#fff3a8'], ['#a5b4ff', '#8fe3ff'], ['#ffb3d1', '#ffd88a'], ['#d9c2ff', '#9ee7ff']];
  const MAX_PICS = 4;

  let draft = { title: '', description: '', tags: [], images: [], emoji: EMOJIS[0], gradient: GRADS[0] };
  let original = null;
  if (editId) {
    original = await store.getIdea(editId);
    if (!original || original.authorId !== me.id) { ui.flash('You can only edit your own ideas.'); location.replace('ideas.html'); return; }
    draft = { title: original.title, description: original.description, tags: original.tags, images: [...original.images], emoji: original.emoji, gradient: original.gradient };
    document.title = 'Edit idea · Bonk!';
  }

  root.innerHTML = `
    <header class="page-head"><div>
      <h1 class="page-title">${editId ? 'Edit your idea' : 'Share an idea'}</h1>
      <p class="page-sub">${editId ? 'Tweak it, add pictures, make it shine.' : 'Big or small. Half-baked is fine ✨'}</p>
    </div></header>
    <div class="compose">
      <form class="glass form-card" id="form" novalidate>
        <div class="field">
          <label for="title">Title</label>
          <input class="input" id="title" maxlength="80" placeholder="e.g. A pet that grows when you focus" value="${esc(draft.title)}">
        </div>
        <div class="field">
          <label for="desc">Description</label>
          <textarea class="input" id="desc" maxlength="4000" placeholder="What is it? Who is it for? What problem does it solve?">${esc(draft.description)}</textarea>
          <span class="counter" id="descN"></span>
        </div>
        <div class="field">
          <label for="tags">Tags</label>
          <input class="input" id="tags" maxlength="120" placeholder="game, ai, community" value="${esc(draft.tags.join(', '))}">
          <span class="help">Separate with commas, up to 5.</span>
        </div>
        <div class="field">
          <span class="label">Pictures</span>
          <div class="drop" id="drop" tabindex="0" role="button" aria-label="Add pictures">
            <input type="file" id="file" accept="image/*" multiple hidden>
            <div class="drop-inner"><span class="drop-emoji">🖼️</span><b>Drop pictures here</b><span>or click to choose · up to ${MAX_PICS} · tap one to make it the cover</span></div>
          </div>
          <div class="pics" id="pics"></div>
        </div>
        <div class="field">
          <span class="label">Cover</span>
          <span class="help">Shown when there are no pictures.</span>
          <div class="emoji-row" id="emojis">${EMOJIS.map((e) => `<button type="button" data-e="${e}" class="${e === draft.emoji ? 'on' : ''}">${e}</button>`).join('')}</div>
          <div class="swatch-row" id="swatches">${GRADS.map((g, k) => `<button type="button" data-k="${k}" aria-label="Colour ${k + 1}" style="background:linear-gradient(135deg,${g[0]},${g[1]})" class="${g.join() === draft.gradient.join() ? 'on' : ''}"></button>`).join('')}</div>
        </div>
        <div class="form-actions">
          <a class="btn" href="${editId ? `idea.html?id=${encodeURIComponent(editId)}` : 'ideas.html'}">Cancel</a>
          <button class="btn primary" type="submit" id="submit">${editId ? 'Save changes' : 'Publish idea 🚀'}</button>
        </div>
      </form>
      <aside class="preview">
        <p class="preview-label">Live preview</p>
        <div id="preview"></div>
      </aside>
    </div>`;

  const $ = (id) => document.getElementById(id);
  const titleEl = $('title'), descEl = $('desc'), tagsEl = $('tags'), fileEl = $('file'), drop = $('drop'), pics = $('pics');
  const parseTags = (s) => [...new Set(s.split(',').map((t) => t.trim().toLowerCase().replace(/[^a-z0-9-]/g, '')).filter(Boolean))].slice(0, 5);

  function renderPreview() {
    draft.title = titleEl.value;
    draft.description = descEl.value;
    draft.tags = parseTags(tagsEl.value);
    $('descN').textContent = `${descEl.value.length} / 4000`;
    $('preview').innerHTML = ui.ideaCard({
      ...draft, id: 'preview', author: me, createdAt: original?.createdAt || Date.now(),
      likeCount: original?.likeCount || 0, commentCount: original?.commentCount || 0,
    }, 0, { link: false });
  }
  function renderPics() {
    pics.innerHTML = draft.images.map((src, k) => `
      <div class="pic"><img src="${esc(src)}" alt="Picture ${k + 1}" data-k="${k}" title="Make cover">
      ${k === 0 ? '<span class="badge">Cover</span>' : ''}
      <button type="button" class="x" data-k="${k}" aria-label="Remove picture">✕</button></div>`).join('');
    drop.style.display = draft.images.length >= MAX_PICS ? 'none' : '';
    renderPreview();
  }

  async function addFiles(files) {
    const room = MAX_PICS - draft.images.length;
    const list = [...files].slice(0, room);
    if (files.length > room) ui.toast(`Only ${MAX_PICS} pictures per idea`);
    for (const f of list) {
      try { draft.images.push(await ui.compressImage(f)); renderPics(); }
      catch (e) { ui.toast(e.message); }
    }
  }

  [titleEl, descEl, tagsEl].forEach((el) => el.addEventListener('input', renderPreview));
  drop.addEventListener('click', () => fileEl.click());
  drop.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileEl.click(); } });
  fileEl.addEventListener('change', () => { addFiles(fileEl.files); fileEl.value = ''; });
  ['dragenter', 'dragover'].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.remove('over'); }));
  drop.addEventListener('drop', (e) => addFiles(e.dataTransfer.files));
  pics.addEventListener('click', (e) => {
    const x = e.target.closest('.x');
    if (x) { draft.images.splice(+x.dataset.k, 1); renderPics(); return; }
    const img = e.target.closest('img[data-k]');
    if (img && +img.dataset.k > 0) { const [m] = draft.images.splice(+img.dataset.k, 1); draft.images.unshift(m); renderPics(); }
  });
  $('emojis').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    draft.emoji = b.dataset.e;
    $('emojis').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
    renderPreview();
  });
  $('swatches').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    draft.gradient = GRADS[+b.dataset.k];
    $('swatches').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
    renderPreview();
  });

  $('form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = $('submit');
    btn.disabled = true;
    try {
      const id = await store.saveIdea({ ...draft, id: editId || undefined });
      ui.flash(editId ? 'Changes saved ✨' : 'Idea published 🎉');
      location.href = `idea.html?id=${encodeURIComponent(id)}`;
    } catch (err) {
      ui.toast(err.message);
      btn.disabled = false;
    }
  });

  renderPics();
  if (!editId) titleEl.focus();
})();
