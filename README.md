# Bonk!

Share ideas, browse other people's, and find the people behind them.

## Run it

```bash
cd ~/idea-sharer
npx live-server --port=5173
```

Opens http://127.0.0.1:5173. Pages reload automatically when a file is saved.

## Demo mode vs live mode

- **Demo mode** (default, while `js/config.js` is empty): everything is saved in your own browser only. Good for trying things out.
- **Live mode** (keys in `js/config.js`): real accounts through GitHub sign-in, one shared database, and picture uploads, all on Supabase.

### Going live with Supabase (about 10 minutes)

1. **Create a project** at https://supabase.com (the free plan is fine). Wait for it to finish setting up.
2. **Create the database:** open **SQL Editor → New query**, paste all of `supabase/schema.sql`, and press **Run**.
3. **Make a GitHub OAuth app:** on GitHub go to **Settings → Developer settings → OAuth Apps → New OAuth App**.
   - Homepage URL: `http://127.0.0.1:5173`
   - Authorization callback URL: `https://<your-project-ref>.supabase.co/auth/v1/callback`
     (Supabase shows this exact URL on its GitHub provider page)
   - Create it, copy the **Client ID**, then **Generate a new client secret** and copy that too.
4. **Turn on GitHub sign-in:** in Supabase open **Authentication → Sign In / Providers → GitHub**, switch it on, paste the Client ID and secret, and save.
5. **Allow the site's address:** in Supabase open **Authentication → URL Configuration**.
   - Site URL: `http://127.0.0.1:5173`
   - Redirect URLs: add `http://127.0.0.1:5173/**`
6. **Connect the site:** click **Connect** at the top of Supabase (or go to **Project Settings → API**). Copy the **Project URL** and the **anon / publishable** key into `js/config.js`.
   Never use the `service_role` / secret key there.

When the site goes on a real domain later, add that domain to steps 3 and 5.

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
- `js/ui.js`: nav, sign-in sheet, toasts, cards, avatars, colour themes, image shrinking
- `js/<page>.js`: one script per page

## Not built yet

- Messaging (left out on purpose for v1)
- Hosting on a public domain
