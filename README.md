# Dressed — Phase 1 (Closet)

A web app for iPhone and Android: build each household member's closet by photo, tag items, filter, and track laundry. Free to run (GitHub Pages + Supabase free tier). No app store.

## What's in Phase 1
- One login per household, with a separate closet for each person (Household tab)
- Add items with the camera or photo library; photos are shrunk automatically
- Optional background removal, done on the phone (free; first use downloads ~40 MB)
- Tags: category, type, colors (main color first), pattern, how dressy (1–5), how warm (1–5), seasons, occasions, brand, price, date bought, notes
- Status: clean / laundry / stored, plus a one-tap "Laundry done" button
- Search, and filtering by category
- Data tables for wear history and outfit feedback are already in place for Phase 2

## Setup (about 15 minutes)

1. **Supabase project:** at supabase.com, create a new project (free).
2. **Database:** SQL Editor → New query → paste all of `supabase/schema.sql` → Run.
3. **Keys:** Project Settings → API. Copy the Project URL and the `anon` public key into `config.js`.
4. **Sign-ups:** Authentication → Sign In / Providers → Email. For easier testing you can turn off "Confirm email".
5. **GitHub Pages:** create a repo (e.g. `dressed`), upload every file in this folder (keep the `supabase` folder too; it isn't served), then Settings → Pages → Deploy from branch → `main` / root.
6. **Install on phones:** open `https://<your-username>.github.io/dressed/`.
   - iPhone: Safari → Share → **Add to Home Screen**
   - Android: Chrome menu → **Add to Home screen**
7. Create an account, add the first person, and start adding clothes.

## Optional: AI auto-tagging
Fills in name, category, colors, dressiness, warmth, seasons and occasions from the photo. It uses the Anthropic API, which costs a fraction of a cent per item. Everything works without it.

1. Get an API key at console.anthropic.com.
2. Install the Supabase CLI, then from this folder run:
   ```
   supabase login
   supabase link --project-ref YOUR-PROJECT-REF
   supabase secrets set ANTHROPIC_API_KEY=sk-ant-...
   supabase functions deploy tag-item
   ```
3. In `config.js`, set `AI_TAGGING_ENABLED = true` and re-upload that file.

## Photo tips
Lay items flat, or hang them against a plain wall, in good light. One item per photo.

## Coming next
- **Phase 2:** daily outfit picks by occasion and weather, swipe for another, love / not today / never feedback, wildcard picks, wear logging
- **Phase 3:** calendar awareness, closet insights (cost per wear, unworn items, gaps), packing lists
