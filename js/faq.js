// FAQ: what Bonk! is, common questions, and how to reach the owner.
(() => {
  const { ui } = IS;
  ui.renderNav('faq');
  const root = document.getElementById('root');
  const CHEVRON = '<svg class="faq-chev" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 4.5l4 4 4-4"/></svg>';
  const MAIL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M4 7.5l8 5.5 8-5.5"/></svg>';

  // [question, answer]. Answers are trusted HTML written here, never user input.
  const QS = [
    ['Is Bonk! free?', 'Yes. There’s nothing to pay, no premium plan and no ads.'],
    ['Do I need an account?', 'Not to look around. Anyone can explore ideas, open profiles and see Top members. A free account lets you <b>share ideas</b>, <b>like</b>, <b>comment</b> and <b>follow</b> people.'],
    ['How do I share an idea?', 'Tap <b>＋ Share idea</b> in the top bar. Give it a title, a description and a few tags, then add up to 4 pictures (tap one to make it the cover) or pick an emoji and colours. A live preview shows how it will look before you publish.'],
    ['Who can see what I post?', 'Everyone. Your ideas, comments and profile (name, bio, GitHub and portfolio) are public. Your email address is never shown to anyone.'],
    ['Can I edit or delete an idea?', 'Yes. Open your idea and tap <b>✏️ Edit</b> or <b>Delete</b>. Deleting removes its pictures, likes and comments for good. You can delete your own comments too.'],
    ['Can I message other people?', 'Not on Bonk!. To get in touch with someone, comment on their idea or use the GitHub and portfolio links on their profile.'],
    ['What are the “Example” ideas?', 'Samples that show how Bonk! works. They aren’t real posts, and they step aside as real ideas get shared.'],
    ['How does Top members work?', 'It ranks people by how many followers they have, or by the likes on their ideas. Switch between <b>Most followed</b> and <b>Most liked</b> at the top of the page.'],
    ['I didn’t get the confirmation email', 'You need to confirm your email before you can sign in. Give it a few minutes, then check your spam or junk folder for a message from <b>Bonk!</b> (no-reply@bonk.joshua-dsouza.com). Still nothing? Email the owner at the top of this page.'],
    ['I forgot my password', 'In the <b>Sign in</b> window, type your email, then tap <b>Forgot password?</b>. You’ll get a link to choose a new password.'],
    ['How do I sign out?', 'Tap your picture in the top bar to open your profile, then tap <b>Sign out</b>. Until you do, you stay signed in on that device.'],
    ['How do I delete my account?', 'Sign in, open your profile and tap <b>Edit profile</b>, then <b>Delete account</b> at the bottom. Type <b>DELETE</b> to confirm. Your profile, ideas, pictures, likes, comments and follows are removed for good, straight away.'],
    ['How do I change the colours?', 'Tap the Bonk! icon on the <a href="index.html">start page</a>. Each tap picks the next colour theme, and Bonk! remembers your choice.'],
  ];

  root.innerHTML = `
    <header class="page-head">
      <div>
        <h1 class="page-title">FAQ</h1>
        <p class="page-sub">Answers to common questions, and how to reach the owner.</p>
      </div>
    </header>
    <div class="faq-wrap">
      <section class="faq-contact glass" aria-label="Contact the owner">
        <span class="faq-contact-label">Contact the owner</span>
        <a class="faq-mail" id="faqMail" href="#">${MAIL}<span id="faqMailText">email</span></a>
        <button type="button" class="contact-copy" id="faqCopy">Copy</button>
      </section>

      <section class="faq-about glass">
        <h2>What is Bonk!?</h2>
        <p>A free place to share ideas, big or small. Half-baked is fine. Post an idea with pictures, see what other people are dreaming up, <b>like</b> and <b>comment</b>, and <b>follow</b> the people behind the ideas you love. Profiles link to GitHub and portfolios, so it’s easy to find people building cool things.</p>
      </section>

      <h2 class="faq-qh">Questions</h2>
      <div class="faq-list glass">
        ${QS.map(([q, a], i) => `<details style="animation-delay:${Math.min(i, 12) * 40}ms"><summary>${ui.esc(q)}${CHEVRON}</summary><div class="faq-a"><p>${a}</p></div></details>`).join('')}
      </div>
    </div>`;

  // The address is put together in code (see ui.js), away from bots that scan page source.
  const email = ui.CONTACT_EMAIL;
  document.getElementById('faqMail').href = `mailto:${email}?subject=${encodeURIComponent('Bonk!')}`;
  // on narrow screens the address wraps at the @ instead of mid-word
  const [user, domain] = email.split('@');
  document.getElementById('faqMailText').innerHTML = `${ui.esc(user)}<wbr>@${ui.esc(domain)}`;
  const copy = document.getElementById('faqCopy');
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(email);
      ui.toast('Email copied 📋');
      const r = copy.getBoundingClientRect();
      ui.burst(r.left + r.width / 2, r.top + r.height / 2, ['#a58bff', '#ff7ab6', '#ffb36b'], 8, 20, 45);
    } catch { ui.toast(email); }
  });
})();
