#!/usr/bin/env node
// Builds sitemap.xml and robots.txt for search engines.
//
//   node scripts/generate-sitemap.mjs https://www.yourchurch.org
//   node scripts/generate-sitemap.mjs                 (re-uses the address saved by set-site-url.mjs)
//   node scripts/generate-sitemap.mjs --placeholder   (offline: keeps %SITE_URL% for set-site-url.mjs to fill in)
//
// Lists every public page, PLUS each published ministry and blog article (read from your
// Supabase database with the public key in js/config.js). If the database can't be reached, it
// still writes the static pages and tells you. Run it again whenever you publish new articles.
import { readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

// Public, indexable pages (members / login / admin / 404 are deliberately NOT listed).
export const STATIC_PAGES = [
  'index', 'about', 'ministries', 'sermons', 'events', 'missions', 'spirit-life',
  'gallery', 'blog', 'resources', 'give', 'contact', 'privacy',
];
export const PRIVATE_PAGES = ['admin.html', 'login.html', 'members.html'];

const xmlEscape = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
const day = (d) => new Date(d).toISOString().slice(0, 10);

/** Pure function: returns the sitemap XML text. */
export function buildSitemap({ siteUrl, pages = [], ministries = [], posts = [], today = day(Date.now()) }) {
  const base = siteUrl.replace(/\/+$/, '');
  const entries = [
    ...pages.map((p) => ({ loc: p.name === 'index' ? `${base}/` : `${base}/${p.name}.html`, lastmod: p.lastmod || today })),
    ...ministries.map((m) => ({ loc: `${base}/ministry.html?slug=${encodeURIComponent(m.slug)}`, lastmod: m.created_at ? day(m.created_at) : today })),
    ...posts.map((p) => ({ loc: `${base}/post.html?slug=${encodeURIComponent(p.slug)}`, lastmod: p.created_at ? day(p.created_at) : today })),
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    entries.map((e) => `  <url>\n    <loc>${xmlEscape(e.loc)}</loc>\n    <lastmod>${e.lastmod}</lastmod>\n  </url>`).join('\n') + `\n</urlset>\n`;
}

export function buildRobots(siteUrl) {
  const base = siteUrl.replace(/\/+$/, '');
  return `# Christ Global Missions — robots.txt
User-agent: *
Allow: /
# Private areas: never shown in search results
${PRIVATE_PAGES.map((p) => `Disallow: /${p}`).join('\n')}
Disallow: /404.html

Sitemap: ${base}/sitemap.xml
`;
}

/** Reads published slugs through Supabase's public REST API (same rules as the website). */
export async function fetchSlugs({ url, key, fetchImpl = fetch }) {
  const headers = { apikey: key, Accept: 'application/json' };
  if (!key.startsWith('sb_')) headers.Authorization = `Bearer ${key}`; // classic anon keys are JWTs; new-style keys are not
  const get = async (table, cols) => {
    const res = await fetchImpl(`${url}/rest/v1/${table}?select=${cols}&published=eq.true&order=created_at.desc&limit=5000`, { headers });
    if (!res.ok) throw new Error(`${table}: HTTP ${res.status}`);
    return res.json();
  };
  const [ministries, posts] = await Promise.all([get('ministries', 'slug,created_at'), get('blog_posts', 'slug,created_at')]);
  return { ministries, posts };
}

async function main() {
  const args = process.argv.slice(2);
  const placeholder = args.includes('--placeholder');
  const stateFile = path.join(root, '.site-url');
  let siteUrl = args.find((a) => /^https?:\/\//.test(a)) || (existsSync(stateFile) ? readFileSync(stateFile, 'utf8').trim() : '');
  if (placeholder) siteUrl = '%SITE_URL%';
  if (!siteUrl) {
    console.error('Give your website address, e.g.:\n  node scripts/generate-sitemap.mjs https://www.yourchurch.org');
    process.exit(1);
  }

  const pages = STATIC_PAGES.map((name) => {
    const f = path.join(root, `${name}.html`);
    return { name, lastmod: existsSync(f) ? day(statSync(f).mtime) : undefined };
  });

  let dynamic = { ministries: [], posts: [] };
  if (!placeholder) {
    try {
      const { CONFIG, isConfigured } = await import(pathToFileURL(path.join(root, 'js/config.js')).href);
      if (!isConfigured()) throw new Error('js/config.js is not filled in yet');
      dynamic = await fetchSlugs({ url: CONFIG.SUPABASE_URL, key: CONFIG.SUPABASE_KEY });
    } catch (e) {
      console.warn(`⚠  Could not read ministries/articles from the database (${e.message}).\n   Writing the static pages only — run this again once Supabase is connected.`);
    }
  }
  writeFileSync(path.join(root, 'sitemap.xml'), buildSitemap({ siteUrl, pages, ...dynamic }));
  writeFileSync(path.join(root, 'robots.txt'), buildRobots(siteUrl));
  console.log(`sitemap.xml: ${pages.length} pages + ${dynamic.ministries.length} ministries + ${dynamic.posts.length} articles\nrobots.txt written (sitemap → ${siteUrl.replace(/\/+$/, '')}/sitemap.xml)`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
