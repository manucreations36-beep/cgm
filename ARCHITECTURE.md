# Christ Global Missions — Architecture

How the site is built, why, and where to change things.

## 1. Overview

```
Browser  (static HTML + CSS + native ES modules — no build step, no framework)
   │  supabase-js (pinned 2.117.3, from jsDelivr)         publishable key only
   ▼
Supabase
   ├─ Postgres  ─ tables + Row Level Security (the real security boundary)
   ├─ Auth      ─ staff sign-in, password reset
   ├─ Storage   ─ buckets: site-media (images), documents (PDFs…)   public read, staff write
   └─ Edge Functions (optional) ─ Paystack checkout/webhook, YouTube feed
```

**Core principle:** the browser is untrusted. It holds only the *publishable* key. Everything a visitor or
staff member can do is decided by **Row Level Security in the database** (`sql/policies.sql`). Hiding a button in the
admin is only a convenience; the same rule is enforced server-side.

This is a migration of a React/TanStack site that used server functions with the same publishable key for public
reads and form inserts. That access pattern is unchanged, which is why the existing database works as-is.

## 2. Folder structure

```
*.html            19 pages (incl. privacy.html, members.html). Each contains only its own <main> content + one <script type="module" src="js/script.js">
css/
  styles.css      tokens (colours, spacing), base, components, header/footer
  responsive.css  breakpoints (1100 / 1000 nav / 768 / 480)
  animations.css  scroll-reveal with a 3-second fail-safe
  admin.css       dashboard + sign-in
js/
  config.js       ONLY file to edit to connect Supabase; feature flags
  site.js         church details: phone, address, service times, socials, nav
  supabase.js     the single client, key-aware fetch, image URL resolver, file uploader
  script.js       entry point for every page (see §3)
  layout.js       renders header/footer/floating buttons; fills data-site="…" placeholders
  navigation.js   header scroll state, mobile menu, dark mode, search panel
  utilities.js    escapeHTML, dates, toasts, scroll-reveal, lightbox, SEO meta, redirect()
  forms.js        validation rules + the Supabase insert for every public form
  render.js       card templates shared by Home and the dedicated pages
  siteImages.js   applies editable "website images" to data-site-image="slot" elements
  search.js       site search across published sermons/events/ministries/articles
  home · ministries · sermons · events · missions · spirit-life · gallery · blog ·
  resources · donate · contact       one module per page, each exports init()
  facebook · youtube                 optional feeds
  auth · login                       staff authentication
  admin · admin-crud · admin-inbox · admin-images · admin-ui · admin-schema   content manager
sql/              schema · policies · storage · seed · make-admin · optional_analytics
supabase/functions/   initiate-payment · payment-webhook · youtube-feed   (optional)
scripts/set-site-url.mjs   writes your domain into canonical/OG tags, sitemap, robots
scripts/serve.mjs          zero-install local preview server
tests/            sql.test.mjs (real Postgres) · harness + scenarios (jsdom) · mock Supabase
```

## 3. Page lifecycle

Every page does the same thing:

1. HTML loads. A tiny inline script in `<head>` applies the saved theme and adds `html.js` (so content is only hidden by
   reveal-animations when JavaScript is actually running).
2. `js/script.js` runs: `renderLayout()` inserts the header and footer around `<main>`; site-wide behaviour is wired
   (menu, theme, search, lightbox, back-to-top); the loader hides. Then the Supabase-dependent extras (newsletter form,
   editable images) are loaded **lazily and individually**, so the shell never depends on the database library.
   A classic (non-module) safety-net script in each page shows a plain notice if the modules never start
   (page opened from `file://`, blocked CDN, very old browser).
3. `<body data-page="sermons">` selects the page module, which is **downloaded only on that page** and its
   `init()` is called: it queries Supabase, renders cards with escaped values, and binds forms.

Static copy lives in the HTML. Anything that changes lives in the database. Church details live in `site.js` and are
injected by `data-site="phone"` style attributes, so there is exactly one place to edit each fact.

**Dynamic detail pages** (`ministry.html?slug=…`, `post.html?slug=…`) fetch one published row by slug, update the
`<title>`/meta tags, and show a friendly "not found" for missing or draft slugs.

## 4. Data model (matches the existing database)

| Table | Purpose | Public can… |
|---|---|---|
| `ministries`, `sermons`, `events`, `blog_posts`, `gallery`, `resources`, `announcements` | content, each with `published` | read **published** rows |
| `testimonials` | testimonies (`approved`) | read **approved** rows |
| `site_images` | `slot → image_url` for banners/photos | read |
| `contact_messages`, `prayer_requests`, `newsletter_subscribers`, `donations`, `volunteers`, `event_registrations` | form submissions | **insert only** (size-limited), never read |
| `profiles`, `user_roles` | staff accounts and roles (`app_role` enum) | nothing |
| `members`, `member_activity`, `member_posts` | members area (`sql/members.sql`) | nothing; approved members read published `member_posts` |

Helper functions `has_role(user, role)` and `is_staff(user)` are `SECURITY DEFINER` so policies can check roles without recursion.

## 5. Security model

- **RLS on every table** (`sql/policies.sql`). Policies are named `cgm_*` and idempotent.
- **Form limits enforced in the database** (`WITH CHECK`): lengths, `@` in emails, amount > 0, guests 0–50. Calling the API directly can't bypass the website's validation.
- **Giving integrity:** a trigger forces public inserts to `status='pledged'` with no payment reference; only staff or the server (webhook) can mark `paid`. The payment function reads the amount from the database row — never from the browser.
- **Roles:** only a Super admin can write `user_roles`. An editor cannot promote themselves (tested). The UI blocks removing your own Super admin role.
- **Storage:** public read; insert/update/delete only for staff, size and MIME limits on the bucket. Uploads get unguessable names (`uploads/<uuid>-name.ext`).
- **XSS:** every database value is passed through `escapeHTML` before `innerHTML`; long text is rendered as escaped paragraphs; external links use `rel="noopener noreferrer"`.
- **CSV injection:** inbox exports prefix cells beginning with `= + - @` so Excel never runs formulas typed into a public form.
- **Keys:** only the publishable key is in the browser. `supabase.js` never sends it as a Bearer token (new-style keys require this); a signed-in user's JWT is preserved.

## 6. Admin (content manager)

`admin.html` is one page; `admin.js` handles access and routing by URL hash:

- **Access:** no session → `login.html`; signed in with no role → "No access yet"; otherwise the dashboard.
- **`admin-schema.js`** describes every manageable table (columns, fields, types). `admin-crud.js` generates the list, search,
  publish toggle and add/edit modal from it. To add a field or a new content type, edit that file only.
  Field types: text, textarea, number, date, datetime, checkbox, select, slug (auto from title), **image**, **file** (real
  uploads to Storage), list (one per line).
- **Inbox** (`admin-inbox.js`): six tables, unread counters, handled/status controls, delete, CSV export.
- **Website images** (`admin-images.js`): 19 slots (names match the existing database) → `site_images`.
- **Users & roles** (Super admin only): tick roles per person; failures revert the tick.
- A fresh container is created on every navigation, so event listeners never accumulate.

## 6b. Members area (`sql/members.sql`, `js/members.js`, `js/admin-members.js`)

- **Sign-up:** `members.html` calls `auth.signUp` with metadata `{member:true, privacy_accepted:true, fullname, phone}`. A trigger on `auth.users` creates a **pending** `members` row; status can never come from the browser.
- **Approval gate:** RLS lets only `is_member()` (status = approved) read published `member_posts`; leaders (`can_manage_members()` = Super admin or Pastor) read/write everything. A `BEFORE UPDATE` trigger lets ordinary members change only `fullname`/`phone`; status, approval stamps, email, consent time and last-seen are protected.
- **Activity:** `record_member_activity()` (security definer) inserts one `member_activity` row per member per day and updates `last_seen_at`. `member_counts()` returns aggregates only (no names) to any staff role; the member list is leaders-only.
- **Private files:** bucket `member-files` is not public; members receive short-lived signed URLs; only leaders can upload. The admin stores the *path*, not a URL.
- **Account deletion:** `delete_my_account()` deletes the `auth.users` row; everything cascades.
- **Roles:** staff roles are unchanged; the members area adds the "leaders" concept on top (Super admin, Pastor).
- The members page is `noindex` and disallowed in `robots.txt`; there is no public link to the staff sign-in (`login.html`).

## 7. Notable decisions

| Decision | Reason |
|---|---|
| Header/footer rendered by JS from `site.js` | Previously copy-pasted into every page, which made contact/nav changes error-prone. Trade-off: no header without JavaScript (the site needs JS for its data anyway; a `<noscript>` notice explains). |
| Page modules loaded by `data-page` | Each page downloads only its own code. |
| Scroll-reveal observes the whole document (MutationObserver) + 3 s CSS fail-safe | The earlier version never revealed cards added after load, leaving sections blank. |
| One delegated lightbox | The earlier version added a new overlay on each re-render. |
| Dedicated Spirit Life, ministry and article pages | Present in the original site (and the brief); missing from the first HTML build. |
| Real site search | The earlier search box had no data behind it. |
| Pledge-first giving, online payment optional | Matches the original ("online payments coming soon") and works with M-Pesa today. |
| No Swiper/AOS/Chart.js/GSAP | Not needed; keeps pages fast and dependency-free. |
| Pinned CDN versions (supabase-js 2.117.3, Font Awesome 6.5.1) | Reproducible. Self-hosting both would remove the CDN dependency entirely. |
| `script.js` must not statically import Supabase (enforced by a test) | If the Supabase CDN script is blocked, the whole module graph fails and no menu/footer appears. Now only the data-driven sections degrade, with an honest message instead of endless "Loading…". |
| Safety-net notice + `scripts/serve.mjs` | ES modules do not run from `file://`; people who double-click a page need to be told why and given a one-line fix. |
| Admin tables become labelled cards on phones | Sideways scrolling hid Edit/Approve buttons on small screens; every cell carries `data-label`. |
| Privacy policy tables stack on phones | A legal text people must read should not require horizontal scrolling. |
| Redirects go through `redirect()` | Lets tests observe navigation. |

## 8. Testing strategy

- `tests/sql.test.mjs` runs the SQL on **PGlite** (a real Postgres compiled to WebAssembly) with minimal `auth`/`storage` stubs, then switches between anon / signed-in / staff / super-admin / service roles to prove RLS, triggers, idempotency and storage rules (107 checks).
- `tests/harness.mjs` loads each real HTML file in **jsdom**; a Node module hook swaps the Supabase CDN import for `mock-supabase.mjs`, an in-memory database that *emulates the same RLS rules* (visitors see only published rows, can't read form tables or read back their inserts). Each scenario runs in its own process. Every page is also checked for links, alt text, labels, unique ids, accessible names, error-free console and no invisible content (815 checks, 108 scenarios).
- The suite was validated by mutation: breaking escaping, a column name, the reveal observer, listener wiring and CSV sanitising each produced a failing test.

- `tests/visual/audit.mjs` (optional) drives **headless Chromium** with a mock database and measures overflow, tap targets, text size, input zoom, errors and images at four viewport sizes, plus screenshots.
- SEO tests parse `sitemap.xml`/`robots.txt` and check they agree with the `noindex` pages, that titles/descriptions are unique and well sized, and that `generate-sitemap.mjs` escapes hostile slugs.

**Gaps:** no real iOS/Android devices, no live Supabase, Edge Functions not executed.

## 9. Known limitations / future work

- Dynamic pages (`ministry.html`, `post.html`) set their meta tags with JavaScript; search engines that run JS will see them, social-media previews will show the generic page tags. Pre-rendering or per-item pages would fix this.
- `sitemap.xml` is generated by `scripts/generate-sitemap.mjs` (static pages + published ministries/articles); it must be re-run when content is added.
- Blog content is plain text with blank-line paragraphs (no rich-text editor, by design: safe and simple).
- Calendar is a list + countdown, not a month grid.
- A Content-Security-Policy header is recommended at the host once the final set of third-party origins is settled.
