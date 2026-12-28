# Christ Global Missions — Church Website

A fast, mobile-first church website (plain HTML, CSS and JavaScript — **no build step**) with a real
backend: **Supabase** for the database, staff login, file storage and security rules, plus a built-in
**content manager** so the church team can update everything without touching code.

This is the migration of the existing React/Lovable site into the static HTML structure.
The content, wording, contact details, service times, database schema and admin features all carry over.

---

## 1. Quick start (about 20 minutes)

You need: a free [Supabase](https://supabase.com) account and somewhere to host static files
(Netlify, Vercel, GitHub Pages — or any web host).

### Step 1 — Create the database
1. In Supabase, create a project (or open your existing one).
2. Open **SQL Editor** and run these files **in order** (copy/paste each one, press *Run*):
   1. `sql/schema.sql` — tables
   2. `sql/policies.sql` — security rules (who can read/write what)
   3. `sql/storage.sql` — image and document storage
   4. `sql/members.sql` — **the members area** (member accounts, confidential updates, activity counts, private file storage)
   5. `sql/seed.sql` — *(optional)* starter ministries so the page isn't empty

   All four are **safe to re-run** and safe to run on your *existing* database: they only add what is missing and never delete data.

### Step 2 — Connect the website
Open **`js/config.js`** and fill in two values from Supabase → *Project Settings → API*:

```js
SUPABASE_URL: 'https://xxxxxxxx.supabase.co',
SUPABASE_KEY: 'your publishable (anon) key',
```
Use the **publishable / anon** key only. Never paste the `service_role` / secret key anywhere in this site.

### Step 3 — Tell Supabase your website address
Supabase → *Authentication → URL Configuration*: set **Site URL** to your website address and add these to
**Redirect URLs** (replace with your real domain):
```
https://www.yourchurch.org/admin.html
https://www.yourchurch.org/login.html
https://www.yourchurch.org/members.html
```
(Password-reset and sign-up emails return to these pages.)

### Step 4 — Create the first administrator
1. Open `login.html` on your site → **Create staff account** → sign up (confirm the email if asked).
2. In Supabase SQL Editor, open `sql/make-admin.sql`, put your email in it, and run it once.
3. Sign in again — you now see the full **Content manager** (`admin.html`).

Other staff: they sign up the same way, then you give them a role in **Users & roles**.
Roles: *Super admin* (manages users) · *Pastor* · *Editor* · *Media team* (all four can manage website content).
**Staff sign in at `/login.html`.** There is deliberately **no link to it on the public website** — bookmark it.
Only *Super admins* and *Pastors* can manage church members and members-only updates (see section 3).

### Step 5 — Add your pictures and content
In the content manager:
- **Website images** → upload the banner for each page and the pastors' photos.
  *(The original site's stock hero photos were hosted by Lovable and were not part of the files provided, so every banner currently shows the navy default until you upload your own.)*
- **Sermons / Events / Ministries / Blog / Gallery / Resources / Testimonies / Announcements** → *Add*. Leave **Published** unticked to save a draft.
- **Inbox** → messages, prayer requests, giving pledges, volunteers, event registrations, newsletter list (export any of them to Excel as CSV).

### Step 5b — Preview on your computer (recommended before going live)
**Do not double-click `index.html`.** Browsers refuse to run the site's scripts from a `file://` address, so the menu,
footer and all content would be missing (the page now shows a yellow notice explaining this). Instead, in the project folder run:

```bash
node scripts/serve.mjs
```
then open **http://localhost:8080**. (Needs [Node.js](https://nodejs.org); `python3 -m http.server 8080` also works.)

### Step 6 — Go live
1. `node scripts/set-site-url.mjs https://www.yourchurch.org` — writes your address into canonical links and social-share tags (run it again any time the address changes).
2. `node scripts/generate-sitemap.mjs` — builds **`sitemap.xml`** (all public pages **plus every published ministry and article**, read from your database) and **`robots.txt`**. Run it again whenever you publish new articles or ministries.
   Then submit `https://www.yourchurch.org/sitemap.xml` in Google Search Console.
3. Upload the whole folder to your host. No build command, no settings: the folder *is* the site.
   - **Netlify:** drag the folder onto *Add new site → Deploy manually*.
   - **GitHub Pages / Vercel / cPanel:** publish the folder root.

---

## 2. Members area (confidential communication)

A private area for church members, at **`members.html`** (not indexed by search engines, no public link to content).

**How it works**
1. A member creates an account at `members.html` (name, email, phone, password, and ticks the Privacy Policy). Their membership starts as **pending**.
2. A **Super admin or Pastor** approves them in *Admin → Members area → Members*. Until approved, they see only an "awaiting approval" message — the database refuses to give them anything confidential. Leaders can also **suspend** or **remove** members.
3. Leaders post confidential updates in *Admin → Members area → Member updates* (title, message, category, optional **private attachment** such as a PDF, pinned, draft/published). Approved members read them in the portal; attachments open through short-lived links from a **private** storage bucket.
4. **Active members:** when an approved member opens the portal, the site records *that day* (one row per member per day) and their last-seen time — never what they read. *Every* staff role sees totals on the dashboard (church members, awaiting approval, active in 30 / 7 days); only leaders see names and phone numbers. The Members screen also shows a 30-day activity chart and can export the list to CSV.
5. Members can edit their name/phone and **delete their own account** (removes their login, membership and activity). A member can never approve themselves or fake activity — the database protects those fields.

The new tables live in a **separate migration, `sql/members.sql`**, so the original schema is untouched. If you meant a separate *Postgres schema namespace* (e.g. `members.*`) rather than a separate migration file, tell me — it needs one extra Supabase setting, so I kept everything in `public` with a `member_` prefix.

**Privacy Policy:** `privacy.html` describes what this site actually collects (including the members area and activity counting) and links to the Kenya Data Protection Act complaint route (ODPC). Every public form links to it, and member sign-up requires ticking it (the consent time is stored). **I am not a lawyer:** please have the church's advisor review the policy, and confirm whether the church must register with the Office of the Data Protection Commissioner.

---

## 3. Using your existing (Lovable) database

The SQL files match the existing schema table-for-table (`profiles`, `user_roles` with the `app_role` enum,
`site_images`, `published` flags, `slug`s …), so your **existing data keeps working** — there is nothing to export or convert.

- Images saved by the old admin as `/api/public/site-media?path=…` are converted to real Storage URLs automatically.
- Old preview-only assets (`/__l5e/…`) no longer exist anywhere; those spots fall back gracefully — just re-upload them under *Website images*.
- The bucket `site-media` is made public (it only holds website pictures) and only staff can upload.
- You will need the project's **URL and publishable key** (Step 2). In Lovable Cloud these are in the project's backend/connection settings.

---

## 4. Changing church details

Phone, email, address, service times, social links, nav menu and giving/volunteer options live in
**one file: `js/site.js`**. Edit it once and the header, footer, contact page, give page and map all update.

---

## 5. Optional features (all off by default — nothing breaks without them)

Switch them on in `js/config.js → features`.

| Feature | What it does | Extra setup |
|---|---|---|
| `onlinePayments` | Card/M-Pesa checkout via Paystack after a pledge | Deploy `initiate-payment` + `payment-webhook` (see the comments at the top of each file in `supabase/functions/`), set `PAYSTACK_SECRET_KEY`. Amounts are read from the database, never trusted from the browser. |
| `youtubeFeed` | Latest channel videos on Home | Deploy `youtube-feed`, set `YOUTUBE_API_KEY`. (Sermons you add in the admin embed with **no** setup.) |
| `facebookFeed` | Facebook page plugin (loads only when scrolled into view) | none — on by default |
| `googleSignIn` | "Continue with Google" for staff | Enable Google in Supabase → Auth → Providers |
| `analytics` | Simple, cookie-free page-view counter in the admin | Run `sql/optional_analytics.sql` |

Without `onlinePayments`, the Give page records a **pledge** and tells people to complete it by M-Pesa
(`+254 713 203 906`), bank transfer or in person — exactly as the original site did.

---

## 6. Project map

```
index.html … 404.html     19 pages incl. privacy.html and members.html (header/footer are generated from js/site.js)
css/                      styles · responsive · animations · admin
js/                       one module per page + shared helpers (see ARCHITECTURE.md)
sql/                      schema · policies · storage · members · seed · make-admin · optional_analytics
supabase/functions/       optional server functions (payments, YouTube)
scripts/set-site-url.mjs  sets your domain in SEO files
scripts/serve.mjs         local preview server (node scripts/serve.mjs)
scripts/generate-sitemap.mjs   sitemap.xml + robots.txt (incl. ministries and articles from the database)
tests/visual/             optional real-browser (headless Chrome) mobile audit + screenshots
tests/                    automated tests (see below)
```

Full technical description: **`ARCHITECTURE.md`**.

---

## 7. Automated tests

```bash
cd tests
npm install
npm test
```
- **SQL (107 checks)** — runs all the SQL on a real Postgres engine and proves the security rules: visitors only see published content, can't read messages or prayer requests, can't forge a "paid" gift; only a Super admin can grant roles; **pending members can't read confidential updates, nobody can approve themselves, editors can't see the member list, the member-files bucket is private, and deleting an account removes its data**.
- **Website (815 checks, 108 scenarios)** — loads every real page and admin screen, runs the real code against a mock database that enforces the same rules, and clicks/types/submits like a user (forms, search, members portal, approvals, uploads, CSV export, accessibility basics, link integrity, SEO files).
- **Mobile audit (optional, real Chrome)** — `cd tests/visual && npm install && node audit.mjs --shots` renders every page at 320 / 375 / 768 / 1280 px and checks for sideways overflow, tap targets under 40 px, text under 12 px, inputs that make iPhones zoom, JavaScript errors and broken images, and saves screenshots.

---

## 8. What has and has not been verified (please read)

**Verified automatically:** all SQL; every page rendering with real, empty and failing data; all forms and exact data they save; the full admin (create/edit/delete/publish, uploads, inbox, images, roles); XSS escaping; link integrity; accessibility basics (labels, alt text, unique ids, names); that scroll-reveal content can never stay invisible. The tests were also checked by deliberately breaking the code to confirm they fail.

**Mobile layout:** checked in a real headless Chrome at 320, 375, 768 and 1280 px (83 page views, screenshots reviewed): no sideways scrolling, 44 px touch targets, 12 px minimum text, 16 px inputs, readable tables on phones, usable admin on a phone.

**Not verified:**
- **Real phones.** Headless Chrome is a good proxy but not iOS Safari or every Android browser. Please open the site on your own phone and tell me what looks off.
- **Your live Supabase project.** The SQL was proven on a real Postgres engine with Supabase's `auth`/`storage` pieces stubbed, not on Supabase itself. In particular `delete_my_account()` (removes the login) needs to be tried once on your project.
- **The three Edge Functions** (optional) are written but not deployed or executed.
- **Email delivery** (sign-up confirmation / password reset) depends on your Supabase email settings; for production add your own SMTP.
- **Legal review** of the Privacy Policy (see section 2).

---

## 9. Troubleshooting

| Symptom | Fix |
|---|---|
| **No menu bar or footer; page looks bare** | The scripts didn't run. (1) If you opened the file by double-clicking, use `node scripts/serve.mjs` instead (see Step 5b). (2) If it's on a website, check the browser console (F12) for blocked requests: the site loads two things from CDNs (`cdn.jsdelivr.net`, `cdnjs.cloudflare.com`); ad-blockers, firewalls or school/office networks can block them. A yellow notice appears after 3 seconds explaining which case it is. The menu and footer no longer depend on the database library, so they appear even if only Supabase's script is blocked. |
| Pages show "coming soon" notes everywhere | `js/config.js` still has the placeholder URL/key, or the SQL hasn't been run. Open the browser console (F12) — it names the problem. |
| Signed in but "No access yet" | Run `sql/make-admin.sql` with your email (first admin), or ask a Super admin for a role. |
| Image upload fails | Run `sql/storage.sql`; make sure you are signed in with a staff role; images must be JPG/PNG/WebP/GIF ≤ 5 MB. |
| Password-reset email link goes to the wrong place | Add your `login.html` URL under Supabase → Auth → Redirect URLs (Step 3). |
| New staff can sign up but see nothing | By design. A Super admin must grant a role first. After your team has signed up you may switch off public sign-ups in Supabase → Auth → Providers → Email. |
| A new member says they can't see anything | They are probably still **pending**: approve them in *Admin → Members area → Members*. |
| A sermon/event isn't showing | It is still a draft: edit it and tick **Published**. Events disappear from "upcoming" once their date/end date has passed. |

Optional hardening for later: add a Content-Security-Policy header at your host (the site needs scripts from `cdn.jsdelivr.net` and `connect.facebook.net`, styles from `fonts.googleapis.com` and `cdnjs.cloudflare.com`, and connections to `*.supabase.co`).
