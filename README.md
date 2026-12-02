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

## AI auto-tagging (recommended — makes adding clothes fast)
Fills in name, category, colors, dressiness, warmth, seasons and occasions from each photo. Uses the Anthropic API: well under a cent per item.

1. **API key:** console.anthropic.com → Billing (add a few dollars of credit) → API Keys → Create key. Copy it.
2. **Secret:** in Supabase → Edge Functions → Secrets → add `ANTHROPIC_API_KEY` with your key.
3. **Function:** Edge Functions → Deploy a new function → Via Editor. Name it exactly `tag-item`, replace the sample code with everything in `supabase/functions/tag-item/index.ts`, and Deploy.
4. **Turn it on:** in GitHub, edit `config.js` → `AI_TAGGING_ENABLED = true` → commit.

## Fastest way to build a closet
1. Use your phone's normal camera app to photograph items one at a time (flat on the bed or hung on a door).
2. In Dressed, tap **Add many photos at once** and select them all.
3. Each photo is tagged and saved automatically and lands in **To review**.
4. Tap the first one, fix anything wrong, tap **Looks good → next**. Or skip reviewing entirely — items work as they are.

## Photo tips
Lay items flat, or hang them against a plain wall, in good light. One item per photo.

## Today tab — outfit picks (Phase 2)
- Pick an occasion (Casual, Work, Church, Date night, Formal, Outdoor, Workout) and get a full outfit from clean clothes.
- Weather: allow location once and it uses today's forecast (free, Open-Meteo). Or tap Hot / Warm / Mild / Cool / Cold.
- **Swipe** the outfit or tap **Another** for a different option (counts as "not today" — no lasting penalty).
- **Love it** = more like this. **Never** = don't pair these pieces again.
- About 1 in 5 picks is a **✨ Something new** wildcard using combinations you haven't tried.
- **Wearing this today** logs it, updates wear counts, and sends tops/dresses/activewear to laundry.
- Workout outfits use items in the Active category (or tops/bottoms tagged "workout").

## Coming next
- **Phase 3:** calendar awareness, closet insights (cost per wear, unworn items, gaps), packing lists
