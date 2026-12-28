#!/usr/bin/env node
// Sets your real website address in canonical links, social-share tags, sitemap.xml and robots.txt.
//
//   node scripts/set-site-url.mjs https://www.yourchurch.org
//
// Safe to run again later to change the address (the previous one is remembered in .site-url).
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = process.argv[2];
if (!arg || !/^https?:\/\/[^\s/]+(\/[^\s]*)?$/.test(arg)) {
  console.error('Usage: node scripts/set-site-url.mjs https://www.yourchurch.org');
  process.exit(1);
}
const next = arg.replace(/\/+$/, '');
const stateFile = path.join(root, '.site-url');
const previous = existsSync(stateFile) ? readFileSync(stateFile, 'utf8').trim() : '%SITE_URL%';

const files = readdirSync(root).filter((f) => /\.(html|xml|txt)$/.test(f));
let changed = 0;
for (const f of files) {
  const p = path.join(root, f);
  const before = readFileSync(p, 'utf8');
  const after = before.split(previous).join(next);
  if (after !== before) { writeFileSync(p, after); changed++; }
}
writeFileSync(stateFile, next + '\n');
console.log(`Site address set to ${next} in ${changed} files.`);
