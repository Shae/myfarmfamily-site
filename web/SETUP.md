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
3. Preview sites on `*.pages.dev` need their own line if Supabase will not take a wildcard. Add `https://YOUR-PROJECT.pages.dev/app/**` and `https://YOUR-PROJECT.pages.dev/app/auth/callback/` after Cloudflare tells you the hostname. Add each extra preview hostname the same way.
4. The website signs in with Google only, PKCE, and returns to `/app/auth/callback/`. Email-and-password is not on this site.

## 3. Cloudflare Pages

1. Create a Pages project from this GitHub repository. Production branch: `main`.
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
- If `profiles.age_confirmed_at` is empty, the site asks them to confirm in the app. Phase 1 does not call `confirm_age_13plus`, because that writes the profile. There are no other database writes. The client only selects rows and calls `household_get`, `plan_status`, and `family_powers`.
- Account, animals (active / former / trash), animal detail (profile, activity, health, schedule), and the calendar are read-only. Care that repeats "after it's done" shows the rule and the first due date. The phone still computes the next dose from the last log.
- `storage-usage-get` is not called. It allows any website (`Access-Control-Allow-Origin: *`), so it would not block `myfarmfamily.org`, but it writes a usage row. Storage on the account page comes from `household_get`, which is read-only.
- `store-wallet-get` and `account-delete` also allow any origin, and they do not list the `x-family-key` header. Phase 1 does not call them. Kid keys on the web, later, would need that header allowed before they can work.
- Public events live in `web/content/events.json`. The affiliate page is `web/content/affiliates.json`. Put the Amazon Associates tag in `web/content/site.json` (`amazonAssociateTag`). The disclosure is already on the page. Links use `rel="sponsored nofollow"`.
- Sample events are placeholders. Replace the JSON and merge. The build writes `events/calendar.ics` and one `.ics` file per event.

## Care logs and the phone

A care log is one `pet_logs` row. The phone (`CloudLogs.upsert`, commit `093decf5`) writes `id`, `pet_id`, `kind`, `body`, `happened_at`, `created_at`, and `data.plan_id` plus `data.action`. It does not send `user_id`. The table default and `pet_logs_fill_author` set that from the signed-in person. Insert is allowed when `author_user_id` is that person and they own the animal or have `care_log.write`.

On the next sync the phone calls `listVisible` and `applyRemoteLocked`. A new id is inserted into the phone's list. A row that already has an id is not pushed again unless it was still waiting to upload or it is a batch the server never confirmed. So a website row is not overwritten by a later sync, and it is not saved twice.

The gap: the pull copies the log into history, but it does not set the local due time the Today list uses to check a slot off. A log can show in the history while Today still shows that care. Confirm that on a phone before turning logging on. No database change is required for the insert itself. If Today must clear from a website log, the phone's `applyRemoteLocked` needs to set `dueMillis` from `happened_at` and the linked plan. That change belongs in the phone repo, not here.

Logging is off unless the Cloudflare build has `NEXT_PUBLIC_CARE_LOGS` = `1`. Leave it unset until that phone check is done. The Given and Skip buttons are on the screen either way. With the flag off they do not send anything.

## Roadmap to the full menu

The menu matches the phone, in the same order. Done in this pull request: Dashboard, Animals (list and detail), Calendar, Account, and care logging behind the flag. Everything else opens Coming soon, in the app's colors.

Follow-up pulls, one area at a time, after the care-log phone check:

1. Plants, including plantings and the garden calendar.
2. Contacts.
3. Harvest, then Log for many (one server batch, `pet_log_bulk`).
4. Supplies and the shopping list.
5. Money (costs and sales).
6. Messages, then My Gallery, then Transfers.
7. Send feedback.
8. Access (keys, household, kids).
9. Store, read-only first. Purchases stay on the phone.
10. Settings, About, and Misc.
11. The rest of an animal: meds, notes, photos, health edits, breeding, family tree.
12. Turn on website writes only after a two-device check for that table. The phone keeps its own copy and should not be able to duplicate or erase a row the website already saved.

## Local check

```bash
cd web
npm install
npm test
npm run build
node scripts/serve-export.mjs
```

That server applies `_headers` and `_redirects`, so you can curl `http://127.0.0.1:4321/.well-known/assetlinks.json` and see `Content-Type: application/json` with no redirect. Sign-in from `http://localhost:3000` only works after the Supabase redirect list includes that host. `npm run dev` is the dev server.
