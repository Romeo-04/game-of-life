// Searches the built files for secret keys and for the player's personal data.
// Usage: node scripts/scan-build.mjs [folder]. The folder is `dist` when not given.
// Personal terms come from PRIVATE_TERMS (one term per line) and from `private/terms.txt` when it
// exists. A match names the file and the number of the term, never the term itself, because the
// output of a public workflow can be read by anyone. In pictures and fonts a short term can match by
// chance, so there only terms of 6 or more characters count.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';

const SECRETS = [
  // supabase-js itself holds the bare prefix to tell key types apart. A real key has a token after it.
  ['a Supabase secret key', /sb_secret_[A-Za-z0-9_-]{16,}/],
  ['the service role', /service_role/],
  ['a private key', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
];

const TEXT = new Set(['.html', '.js', '.mjs', '.css', '.json', '.webmanifest', '.txt', '.svg', '.map', '.xml']);
const SHORTEST_IN_BINARY = 6;
const folder = process.argv[2] ?? 'dist';
const lines = (text) => text.split(/\r?\n/).map((line) => line.trim()).filter((line) => line && !line.startsWith('#'));
const terms = [
  ...lines(process.env.PRIVATE_TERMS ?? ''),
  ...(existsSync('private/terms.txt') ? lines(readFileSync('private/terms.txt', 'utf8')) : []),
].map((term) => term.toLowerCase());

function* files(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) yield* files(path);
    else yield path;
  }
}

if (!existsSync(folder)) {
  console.error(`There is no ${folder} folder. Build first.`);
  process.exit(2);
}

const found = [];
let count = 0;
for (const path of files(folder)) {
  count += 1;
  const text = readFileSync(path, 'latin1');
  for (const [name, pattern] of SECRETS) if (pattern.test(text)) found.push(`${path}: ${name}`);
  const lower = text.toLowerCase();
  const isText = TEXT.has(extname(path).toLowerCase());
  terms.forEach((term, i) => {
    if ((isText || term.length >= SHORTEST_IN_BINARY) && lower.includes(term)) found.push(`${path}: personal term ${i + 1}`);
  });
}

console.log(`Searched ${count} files for ${SECRETS.length} secret patterns and ${terms.length} personal terms.`);
if (terms.length === 0) console.log('No personal terms were given. Set PRIVATE_TERMS to check for personal data.');
if (found.length > 0) {
  console.error(`Found:\n${found.join('\n')}`);
  process.exit(1);
}
console.log('No match.');
