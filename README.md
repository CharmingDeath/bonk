# Bonk!

Share ideas, browse other people's, and find the people behind them.

## Run it

```bash
cd ~/idea-sharer
npx live-server --port=5173
```

Opens http://127.0.0.1:5173. Pages reload automatically when a file is saved.

## Live setup

- **Address:** https://bonk.joshua-dsouza.com (GitHub Pages, repo `CharmingDeath/bonk`; the `CNAME` file holds the address; DNS is a `bonk` CNAME to `charmingdeath.github.io` on Cloudflare, DNS only).
- **Database:** Supabase project **Bonk** (`kzxmxzsqxotplmxgbqfo`, London). `supabase/schema.sql` has been run there. The publishable key in `js/config.js` is meant to be public.
- **Sign-in settings** (Site URL, allowed return links, 8-character passwords): `~/site-tools/bonk-auth/supabase/config.toml`, applied with `supabase config push --remote=kzxmxzsqxotplmxgbqfo`.
- **Your pinned post:** after you've made your account on the live site, `supabase/founder.sql` adds it (run it in the SQL editor).

## Demo mode vs live mode

- **Demo mode** (default, while `js/config.js` is empty): accounts and posts are saved in your own browser only. Good for trying things out.
- **Live mode** (keys in `js/config.js`): real accounts (email + password, or GitHub), one shared database, and picture uploads, all on Supabase.

Either way, people stay signed in on their device until they press **Sign out** on their profile.

### Going live with Supabase (about 10 minutes)

1. **Create a project** at https://supabase.com (the free plan is fine). Wait for it to finish setting up.
2. **Create the database:** open **SQL Editor → New query**, paste all of `supabase/schema.sql`, and press **Run**.
3. **Email accounts:** open **Authentication → Sign In / Providers → Email**. It's on by default.
   - Keep **Confirm email** on: new members get a link to confirm their address before they can sign in.
   - Set **Minimum password length** to 8 (the site asks for 8 too).
   - Supabase's built-in email sender only emails people on your Supabase team, so real members need your own sender. The live site sends through **Resend** as `Bonk! <no-reply@bonk.joshua-dsouza.com>` (Resend domain bonk.joshua-dsouza.com, region eu-west-1, DNS set up in Cloudflare by Resend). Supabase settings: **Authentication → Emails → SMTP Settings**, host `smtp.resend.com`, port 465, username `resend`, password = a Resend API key with sending access.
   - The sign-up and password-reset emails use the Bonk!-styled templates in `supabase/email-templates/` (subjects "Confirm your Bonk! account" and "Reset your Bonk! password").
4. **Make a GitHub OAuth app** (optional, for "Continue with GitHub"): on GitHub go to **Settings → Developer settings → OAuth Apps → New OAuth App**.
   - Homepage URL: `http://127.0.0.1:5173`
   - Authorization callback URL: `https://<your-project-ref>.supabase.co/auth/v1/callback`
     (Supabase shows this exact URL on its GitHub provider page)
   - Create it, copy the **Client ID**, then **Generate a new client secret** and copy that too.
5. **Turn on GitHub sign-in:** in Supabase open **Authentication → Sign In / Providers → GitHub**, switch it on, paste the Client ID and secret, and save.
6. **Allow the site's address** (email confirm and password-reset links come back here): in Supabase open **Authentication → URL Configuration**.
   - Site URL: `http://127.0.0.1:5173`
   - Redirect URLs: add `http://127.0.0.1:5173/**`
7. **Connect the site:** click **Connect** at the top of Supabase (or go to **Project Settings → API**). Copy the **Project URL** and the **anon / publishable** key into `js/config.js`.
   Never use the `service_role` / secret key there.

8. **Add your own post:** make your account on the site (with your email), confirm it, then paste all of `supabase/founder.sql` into **SQL Editor** and press **Run**. It fills in your profile, adds the Subtotal post, pins it to the top and adds your like, which stays. Then open the post, press **Edit** and add `img/subtotal.jpg` as its picture.

When the site goes on a real domain later, add that domain to steps 4 and 6.

## Example ideas

So the site never looks empty, Explore mixes in example ideas from `js/examples.js` (marked **Example**, author shown as "User"). They're never saved in the database.

- No real ideas yet: all 12 examples show.
- Each real idea replaces one example, but 3 always stay.
- From the 10th real idea on, those 3 move into the **💡 Examples** button next to "Share an idea".

Pinned ideas (only set from the SQL editor) always come first, then real ideas, then examples.

## Pages

| File | What it is |
|---|---|
| `index.html` | Interactive start page: tap the icon to change colours, pop bubbles, press **Enter**, contact email |
| `ideas.html` | Explore: search, tag filters, New/Top sort |
| `idea.html?id=…` | One idea: pictures, likes, author contact links, comments |
| `new.html` (`?id=…` to edit) | Share or edit an idea, with a live preview card |
| `profile.html?id=…` | A person's profile, links and ideas |

The logo in the top bar of every page goes back to the start page.

## Code

- `css/glass.css`: the glass design system (colours, glass surfaces, buttons, cards, sheets)
- `css/landing.css`: start page only
- `js/config.js`: Supabase keys (empty means demo mode)
- `js/store.js`: demo data layer, plus the checks shared by both modes
- `js/store-supabase.js`: live data layer; takes over when `config.js` has keys
- `supabase/schema.sql`: tables, security rules and picture storage. Run it once in Supabase.
- `supabase/founder.sql`: your own pinned Subtotal post (run after you have an account)
- `js/examples.js`: the example ideas and the rule for how many show
- `img/subtotal.jpg`: picture for the Subtotal post
- `js/ui.js`: nav, sign-in / create-account sheet, contact pill, moving background, toasts, cards, avatars, colour themes, image shrinking
- `js/<page>.js`: one script per page

## Not built yet

- Messaging (left out on purpose for v1)
- Hosting on a public domain
