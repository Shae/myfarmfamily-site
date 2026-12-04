# Setup for My Farm Family on the web

Phase 1 is a static site. It talks to the existing Supabase project with the public URL and the publishable key only. It does not use a service-role key, and it does not change the database, RLS, or edge functions.

You do four things by hand: Google Cloud, Supabase Auth, the Cloudflare Pages project, and the Namecheap DNS cutover. Nothing else has to be clicked for the code in this pull request to be ready.

## Why the app is in `web/`

The repository root is what GitHub Pages publishes today (`index.html`, `privacy/`, `delete-account/`, `notes/expiring/`, `404.html`, `CNAME`, `.well-known/assetlinks.json`). This pull request does not replace those files. GitHub Pages keeps serving them for `myfarmfamily.org` until you change DNS.

Cloudflare Pages should build the `web` folder, not the repository root. After the cutover, Cloudflare serves the Next.js export. Until then, merging this pull request does not change the live site.

Leave the GitHub Pages source on the repository root (the branch `main`). Do not point Pages at `web/` or at a `docs/` folder. Delete `CNAME` only after the new site is answering on the domain, so you can still point DNS back.

## What you will set

Public values, already in `web/.env.production` so a build works if you forget:

- `NEXT_PUBLIC_SUPABASE_URL` = `https://yfpqtpyxkygdxaprmazj.supabase.co`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` = the publishable key (`sb_publishable_…`) from Supabase → Project Settings → API Keys

Do not set `NEXT_PUBLIC_ALLOW_PREVIEW`. That flag is only for local screenshots of sample farms. A production build must leave it unset.

The legacy anon JWT still works if a client rejects the publishable key. Copy it from the same API Keys page. Do not copy the service-role key.

## 1. Google Cloud

Use the same Google Cloud project as the phone's Web client.

1. APIs & Services → Credentials → the OAuth client of type **Web application** (create one if the existing client is not a Web client).
2. Authorized redirect URI: `https://yfpqtpyxkygdxaprmazj.supabase.co/auth/v1/callback`
3. Authorized JavaScript origins: `https://myfarmfamily.org` and `http://localhost:3000`
4. OAuth consent screen: add `myfarmfamily.org` as an authorized domain. Set the privacy policy URL to `https://myfarmfamily.org/privacy/`.
5. Copy the client ID and the client secret. The browser redirect needs the secret. Sign-in on the phone with an ID token does not, so this may be empty today.

## 2. Supabase Auth

Project `yfpqtpyxkygdxaprmazj`. Do not run SQL. Do not edit RLS or functions.

1. Authentication → Providers → Google. Paste the Web client ID and the client secret. Turn the provider on.
2. Authentication → URL configuration.
   - Site URL: `https://myfarmfamily.org`
   - Redirect URLs, each on its own line:
     - `https://myfarmfamily.org/app/**`
     - `https://myfarmfamily.org/app/auth/callback/`
     - `http://localhost:3000/app/**`
     - `http://localhost:3000/app/auth/callback/`
     - `https://<project>.pages.dev/app/**`
     - `https://*.<project>.pages.dev/app/**`
3. `<project>` is the Cloudflare Pages project name. It has to start with `myfarmfamily` so the preview host is allowed by the edge-function CORS list (`*.pages.dev` whose project name starts with `myfarmfamily`).
4. The website signs in with Google only, PKCE, and returns to `/app/auth/callback/`. Email-and-password is not on this site.

## 3. Cloudflare Pages

1. Create a Pages project from this GitHub repository. Name it so it starts with `myfarmfamily` (for example `myfarmfamily`). Production branch: `main`. Browser calls to edge functions allow `https://myfarmfamily.org`, `https://www.myfarmfamily.org`, `http://localhost:3000`, and `*.pages.dev` previews only when the project name starts with `myfarmfamily`. Allowed request headers are `authorization`, `x-client-info`, `apikey`, `content-type`, `x-family-key`, and `x-acting-key`.
2. Build settings:
   - Root directory: `web`
   - Build command: `npm run build`
   - Build output directory: `out`
   - Node.js version: 22 (the repo has `web/.node-version`)
3. Environment variables for Production and Preview, both as plain text, not secrets that get stripped from the browser: the two `NEXT_PUBLIC_…` values above. They are public. The browser has to have them.
4. Do not add a redirect from `www` to the apex inside Pages. The phone checks `/.well-known/assetlinks.json` on both names and does not follow a redirect.
5. Custom domains, after the build is green: add `myfarmfamily.org` and `www.myfarmfamily.org` as two domains on the same project, so each name serves the files itself.
6. Confirm with curl, on the `pages.dev` hostname first:

```bash
curl -sI https://YOUR-PROJECT.pages.dev/.well-known/assetlinks.json
curl -s https://YOUR-PROJECT.pages.dev/.well-known/assetlinks.json | cmp - .well-known/assetlinks.json
curl -sI https://YOUR-PROJECT.pages.dev/privacy
curl -sI https://YOUR-PROJECT.pages.dev/privacy/
curl -sI https://YOUR-PROJECT.pages.dev/delete-account
curl -sI https://YOUR-PROJECT.pages.dev/delete-account/
curl -s -o /dev/null -w '%{http_code}\n' https://YOUR-PROJECT.pages.dev/g/example
```

`assetlinks.json` must be HTTP 200, `Content-Type: application/json`, with no `Location` header, and the body must match the file at the repository root. Privacy and delete-account must answer with and without the trailing slash. `/g/example` must be a page, not a redirect away from that path.

## 4. Namecheap DNS cutover

Do this in a quiet window. Keep GitHub Pages up so rollback is a DNS change.

The day before:

1. In Namecheap, write down every record: A, AAAA, CNAME, MX, TXT, and anything else. The MX and TXT/SPF records are the email forward. They have to survive.
2. Lower the TTL to 5 minutes.

At the cutover, pick one:

**A. Stay on Namecheap DNS (simpler).**

- Apex: an ALIAS or ANAME record to the Pages hostname Cloudflare shows (often `YOUR-PROJECT.pages.dev`). Namecheap's "ALIAS" is under Advanced DNS. A plain A record to a guessed IP will go stale.
- `www`: a CNAME to that same Pages hostname.
- Leave MX and TXT alone.

**B. Move nameservers to Cloudflare.**

- Before you switch, copy every Namecheap record into Cloudflare DNS, especially MX and TXT.
- Then set the Namecheap nameservers to the two Cloudflare gives you.
- Attach both `myfarmfamily.org` and `www` as Pages custom domains. Do not turn on "always redirect www to apex" unless you add an exception that serves `/.well-known/assetlinks.json` on www with no redirect. Serving both names directly is the safe choice.

After the new site answers:

1. Fetch `https://myfarmfamily.org/.well-known/assetlinks.json` and `https://www.myfarmfamily.org/.well-known/assetlinks.json`. Both must be 200, JSON, no redirect, both fingerprints.
2. Open `https://myfarmfamily.org/privacy/` and `/delete-account/` from the Play Console links, with and without the slash.
3. Open a `/g/…` link on a phone. It should offer the app.
4. Optional check: `https://digitalassetlinks.googleapis.com/v1/statements:list?source.web.site=https://myfarmfamily.org&relation=delegate_permission/common.handle_all_urls`
5. On a test phone: `adb shell pm get-app-links family.myfarm.app`
6. When that is good, you may remove the GitHub Pages `CNAME` file in a later commit. Leave Pages itself in place for two weeks.

**Rollback.** Point the apex and `www` back at GitHub Pages (the records you wrote down). Do not delete the Pages project or the GitHub files first. Email keeps working as long as MX and TXT never changed.

## What the website will and will not do

- Google sign-in uses PKCE and stores the session in the browser. The same Google account as the app.
- A Free plan sees an explanation. Their animals stay on the phone because `cloud_sync` is false. The site requires both `household_get.cloud_sync` and `plan_status.cloud_sync`.
- A child member who is not a manager sees "Kids use the app".
- A phone-width browser, or a phone user agent, sees "Get the app" (Play Store link, App Store marked coming soon) instead of the farm.
- If `profiles.age_confirmed_at` is empty, the site asks them to confirm in the app. The site does not call `confirm_age_13plus`. Writes that are on: `pet_logs` (and `pet_log_bulk`) with the signed-in session, unless `NEXT_PUBLIC_CARE_LOGS` is `0`; `key_theme_set` for the selected look; and `user_prefs_dashboard_set` for card order. Reads add `user_prefs_get` and `today_events_ring`.
- Account, animals (active / former / trash), animal detail (profile, activity, health, schedule), and the calendar are read-only except where a later section says a write is on. Care that repeats "after it's done" shows the rule and the first due date. The phone still computes the next dose from the last log.
- Gallery photos upload to `pet-photos` at `{owner}/{pet}/gallery/{id}.jpg` and insert `pet_gallery`, using the signed-in session. Only the animal's owner can add one. Documents use the existing `pet-docs` function with that same session and the anon key. The function signs the upload URL on the server. The site does not hold a service key and does not insert `pet_documents` itself.
- `storage-usage-get` is not called. It allows any website (`Access-Control-Allow-Origin: *`), so it would not block `myfarmfamily.org`, but it writes a usage row. Storage on the account page comes from `household_get`, which is read-only.
- `store-wallet-get` and `account-delete` also allow any origin, and they do not list the `x-family-key` header. Phase 1 does not call them. Kid keys on the web, later, would need that header allowed before they can work.
- Public events live in `web/content/events.json`. The affiliate page is `web/content/affiliates.json`. Put the Amazon Associates tag in `web/content/site.json` (`amazonAssociateTag`). The disclosure is already on the page. Links use `rel="sponsored nofollow"`.
- Sample events are placeholders. Replace the JSON and merge. The build writes `events/calendar.ics` and one `.ics` file per event.

## Care logs and the phone

A care log is one `pet_logs` row: `id`, `pet_id`, `kind`, `body`, `happened_at`, `created_at`, and `data` with `plan_id` (the `care_plans.id`), `action` (`given` or `skipped`), and `due_at` (the slot time, always sent). It does not send `user_id`. The table default fills that from the signed-in person.

Phones mark Today done from downloaded logs using `due_at`. The website sends the same row. `pet_logs.user_id` and `author_user_id` default to the signed-in person, and the insert policy only allows an owner, `care_log.write`, a medication giver, or the chore's assignee. Undo deletes that row. Set `NEXT_PUBLIC_CARE_LOGS` to `0` to stop sending.

## Themes

Looks come from `ThemeCatalog` and the color resources at commit `093decf5`. The website stores them as tokens (`--mff-page`, `--mff-card`, and the other `farm*` roles). A screen uses those tokens. Adding a look later is a new entry in `web/src/lib/theme/catalog.ts`, not a rewrite of the screens.

The selected look is the `user_key_themes` row with `contract_id` null. `user_prefs_get` returns it as `theme_id` (`harvest`, or `custom:<uuid>`). Settings writes it with `key_theme_set(p_contract_id => null, p_theme_id, p_client_at)`. Last write wins. A custom id loads that row's seeds (`background`, `cards`, `bar`, `primary`, `accent`, `text`) and expands them into the same tokens. Until a look is stored, the site uses Jungle. A preview build can pass `?theme=` to check another catalog look.

## Layout decisions

Desktop is not a stretched phone. These are the choices so far:

- The drawer stays open on the left. The phone hides it behind the menu button. Same items, same order, same names.
- Dashboard cards sit in one column, and in two columns when the window is at least 1100px wide. Inside a card, the title, info button, counts, and empty state stack the way they do on the phone.
- The dashboard does not repeat the menu button, because the drawer is already open.
- Card order comes from `user_prefs_get().dashboard_layout` (version 1, the phone's card ids, including `supplies_summary`). Edit on the dashboard writes `user_prefs_dashboard_set`. If the server already has a newer copy, the site shows that copy. With no saved layout, Harvest, Breeding, and Timed keys stay hidden, matching `DashboardLayout.defaults()`. Up and down buttons stand in for the phone's drag.
- Money amounts use US dollars. No currency column turned up on the sales or expense rows.

## Motion

Some pet-board cells lean when the phone tilts. `TiltSensor` uses gravity, then the accelerometer, and if neither reports, the cell stays calm. On the web, motion turns on only when `DeviceMotion` or `DeviceOrientation` exists, permission is granted when the browser requires it, and a sample actually contains acceleration. Window width is not part of that check. The cell stays visible either way. A click still does what a tap does. These cells are not on the website yet. They belong to the pet board piece below. The list is the contract for that piece:

| Cell | Motion | Without a sensor |
| --- | --- | --- |
| Tank water | Water sloshes toward screen-down. | Water rests level. Tap still opens the cell's actions. |
| Egg nest | Eggs shift with tilt. | Eggs rest. Tap still works. |
| Cat ball | The ball rolls with tilt. | The ball rests. A click still pushes it. |
| Cow bell | The bell leans and the clapper swings. | The bell hangs still. A click still pushes it away from the pointer. |
| Heat lamp | The lamp swings with tilt. | The lamp hangs still. Tap still works. |
| Id tag | The tag swings. Motion off holds it still. | The tag hangs still. A click still pushes it. |
| Horseshoe | The shoe swings. Motion off holds it still. | The shoe hangs still. A click still pushes it. |
| Squeak toy | The toy moves with tilt. | The toy rests. Tap still works. |

## Roadmap

Each piece is checked by putting the website next to the app. Same actions, same navigation, same fields, labels, icons, states, and theme colors. Layout may use the wider screen. A layout choice gets written down here.

1. Theme tokens for every catalog look, Jungle when no selected id is stored. **This pull request.** Check: switch tokens (preview `?theme=`) and confirm page, card, bar, accent, and fact colors match that look.
2. Dashboard cards in the default order: Today's progress, Today's Logs, Random fact of the day, Alerts, My Zoo, My Garden, Places and Access, Money This Month, Supplies, Account. **Started here.** Check: side by side with the app, same titles, info buttons, dials (`done / total`), empty lines, and the same tables. Harvest, Breeding, and Timed keys appear only after the phone's saved order is available.
3. Animals list. Check: active, former, and trash match the phone buckets, same fields.
4. Animal detail, the read-only page. Check: identity, place, care facts, logs, health, and schedules show the same fields.
5. Add and edit an animal. Check: the same form fields and the same save. Writes stay off until a two-device check.
6. Care log from Today's progress and from an animal. **Buttons are here, writes off.** Check: Given and Skip send the same `pet_logs` row as the phone, and a later phone sync does not duplicate it.
7. Meds on an animal. Check: the same list, dose, and next due.
8. Health records. Check: the same kinds and fields.
9. Notes. Check: the same note list and editor.
10. Photos on an animal. Check: the same gallery, including an empty state.
11. Pet board. Check: the same cells, including the eight motion cells above. Without a sensor they rest and still respond to a click.
12. Breeding on an animal, then the family tree. Check: the same status lines and links.
13. Plants list and a planting. Check: the same fields as a planting record.
14. Garden calendar. Check: the same dates as the phone.
15. Contacts. Check: the same people and fields.
16. Calendar. **Read-only month is here.** Check: the same events and care marks, month and agenda.
17. Harvest. Check: the same window, chips, and empty line. Hidden on the dashboard until the saved layout says to show it.
18. Log for many. Check: one batch, the same server call as the phone.
19. Supplies and the shopping list. Check: low counts and the list match. The dashboard summary is a start.
20. Money. Check: Spent, Sales, and Net for the month match. The dashboard sum is a start.
21. Messages. Check: the same threads.
22. My Gallery. Check: the same albums and photos.
23. Transfers. Check: the same incoming and outgoing rows.
24. Send feedback. Check: the same form the phone sends.
25. Access. Check: keys, household, and kids. Timed keys stay off the dashboard until the saved layout shows them.
26. Store, read-only. Purchases stay on the phone. Check: the same shelves. Wallet balance is read from `store_wallets`, not from `store-wallet-get`, because that function writes.
27. Account. **A read-only page is here, and the dashboard card shows storage and wallet.** Check: plan, storage, and wallet match.
28. Settings, including the theme picker once the selected id is stored. Check: changing a look updates the same tokens.
29. About. Check: the same version and credits.
30. Misc. Check: the same remaining tools.
31. Splash. **Here, on the Jungle splash color.** Check: the same mark on `farmSplash`.
32. Sign-in, age, kids, and plan gates. **Here.** Check: the same block, with the website still not writing `age_confirmed_at`.

Turn on website writes only after a two-device check for that table. The phone keeps its own copy and should not be able to duplicate or erase a row the website already saved.

## Local check

```bash
cd web
npm install
npm test
npm run build
node scripts/serve-export.mjs
```

That server applies `_headers` and `_redirects`, so you can curl `http://127.0.0.1:4321/.well-known/assetlinks.json` and see `Content-Type: application/json` with no redirect. Sign-in from `http://localhost:3000` only works after the Supabase redirect list includes that host. `npm run dev` is the dev server.
