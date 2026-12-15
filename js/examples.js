// Example ideas, so a brand-new Bonk! never looks empty. They are not real people's posts:
// the author shows as plain "User" (that's where a real member's name appears), with no
// profile and no comments. They never go in the database; the Explore page
// mixes them in by the rule in examplePlan() below, the same way in demo and live mode.
window.IS = window.IS || {};

(function () {
  // Order matters: when examples make room for real ideas, they leave from the bottom up.
  // The first KEEP stay for good (and later move into the Examples button).
  const E = (id, emoji, gradient, likeCount, title, description, tags) =>
    ({ id, emoji, gradient, likeCount, title, description, tags, images: [], example: true, commentCount: 0 });
  // A stand-in author, so the card shows where a real member's name and picture go.
  const USER = { id: 'ex_user', name: 'User', bio: '', github: '', portfolio: '', example: true };
  // How long ago each example "was posted", in hours, so cards read like real ones (3h ago, 2d ago…).
  const AGE_H = { ex_pet: 3, ex_split: 9, ex_fridge: 28, ex_garden: 40, ex_lost: 75, ex_plants: 60,
    ex_folio: 290, ex_trivia: 120, ex_skills: 98, ex_thrift: 190, ex_museum: 150, ex_docs: 230 };
  const loadedAt = Date.now();
  const LIST = [
    E('ex_pet', '🐣', ['#ffd29e', '#ff9fb8'], 24, 'Focus pet',
      'A tiny desktop pet that grows when you stay focused and takes naps when you doomscroll.\n\nIt lives in your menu bar, reacts to your timer, and evolves into something different depending on what kind of work you do. Designers get an axolotl. Coders get a little robot.',
      ['productivity', 'game']),
    E('ex_split', '🧾', ['#b8f5c9', '#9ee7ff'], 19, 'Split it fair',
      'Group dinners always end with "let’s just split it evenly" and the person who had a salad paying for someone’s steak.\n\nSnap the receipt, everyone taps what they ate on their own phone, and tax and tip get shared out properly. Works without an account, so the friend who never downloads anything can still join from a link.',
      ['finance', 'travel']),
    E('ex_fridge', '🍜', ['#b8f5c9', '#fff3a8'], 31, 'Recipe remix',
      'Snap a photo of your fridge and get three recipes, ranked by how lazy you feel today. There is a slider for that.\n\nBonus: a "use it before it goes bad" mode that puts the sad-looking spinach first.',
      ['food', 'ai']),
    E('ex_garden', '🌻', ['#fff3a8', '#ffb3d1'], 15, 'Commit garden',
      'Your GitHub contribution graph, but as a garden. Every commit waters a plant, streaks make flowers bloom, and a week off lets things wilt (gently, no guilt).\n\nCould be a profile README widget, so other people can see your garden too.',
      ['dev', 'game']),
    E('ex_lost', '🧤', ['#c7b8ff', '#9ee7ff'], 12, 'Campus lost & found',
      'Every campus has a box of lonely gloves, water bottles and AirPods cases that nobody ever claims.\n\nPost a photo of what you found and where. Lost something? Describe it and the app suggests matches. Pick-up happens at the library desk, so no meeting strangers.',
      ['community', 'education']),
    E('ex_plants', '🌱', ['#9ee7ff', '#b8f5c9'], 9, 'Plant-swap map',
      'A map of people nearby who want to trade cuttings and seeds. Pin your spare plants, find someone with that monstera you have been eyeing, and meet up at a café to swap.',
      ['community', 'maps']),
    E('ex_folio', '🎨', ['#9ee7ff', '#c7b8ff'], 14, 'First-portfolio kit',
      'Most students have three good projects and no idea how to show them.\n\nAnswer five questions per project (what, why, how, what went wrong, what you learned) and get a clean one-page portfolio you can link on your CV. Exports as a static site.',
      ['career', 'dev']),
    E('ex_trivia', '🚌', ['#ffd88a', '#ff9fb8'], 8, 'Bus-stop trivia',
      'A quick trivia game that starts while you wait at a bus stop and ends right as your bus pulls up, using live arrival times.\n\nEveryone waiting at the same stop plays in the same round. Winner gets bragging rights until the next bus.',
      ['game', 'maps']),
    E('ex_skills', '🎸', ['#c7b8ff', '#ffb3d1'], 11, 'Campus skill swap',
      'Teach what you are good at, learn what you are not. One hour of guitar for one hour of calculus.\n\nTokens instead of money, so nobody feels weird about it. Teach once, learn once.',
      ['education', 'community']),
    E('ex_thrift', '👗', ['#ffb3d1', '#c7b8ff'], 10, 'Thrift-fit finder',
      'See an outfit you love online? Upload the photo and find similar pieces in thrift and charity shops near you.\n\nShops post their racks once a week with a quick photo. Cheaper, and better for the planet than buying new.',
      ['fashion', 'ai']),
    E('ex_museum', '🏛️', ['#a5b4ff', '#8fe3ff'], 7, 'Pocket museum',
      'An AR app that turns any blank wall into a rotating gallery of local artists. Tap a piece to see who made it and how to support them.',
      ['ar', 'art']),
    E('ex_docs', '📚', ['#ffb3d1', '#ffd88a'], 6, 'Bug bounty for docs',
      'Reward people for finding the confusing parts of open-source documentation. Maintainers get a heatmap of where readers get stuck.',
      ['open-source', 'dev']),
  ];

  const KEEP = 3;        // examples that stay for good
  const TUCK_AFTER = 10; // once there are this many real ideas, the kept ones move into the Examples button

  // How many examples to show next to `realCount` real ideas:
  //   0 real ideas → all 12, then one fewer for each real idea, never below 3,
  //   10+ real ideas → none in the grid; the 3 live behind the Examples button.
  function examplePlan(realCount) {
    if (realCount >= TUCK_AFTER) return { inline: [], tucked: LIST.slice(0, KEEP) };
    return { inline: LIST.slice(0, Math.max(KEEP, LIST.length - realCount)), tucked: [] };
  }

  const copy = (x) => {
    const t = loadedAt - (AGE_H[x.id] || 24) * 36e5;
    return { ...x, tags: [...x.tags], gradient: [...x.gradient], images: [], author: { ...USER }, authorId: USER.id, createdAt: t, updatedAt: t };
  };
  IS.examplePlan = (n) => { const p = examplePlan(n); return { inline: p.inline.map(copy), tucked: p.tucked.map(copy) }; };
  IS.getExample = (id) => { const x = LIST.find((e) => e.id === id); return x ? copy(x) : null; };
})();
