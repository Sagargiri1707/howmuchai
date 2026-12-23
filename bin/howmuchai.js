#!/usr/bin/env node
import { spawn } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { caption, cards, fmt } from '../src/cards.js';
import { findRepos, git, pool, readCommits } from '../src/git.js';
import { page } from '../src/page.js';
import { compute, forSharing } from '../src/stats.js';

const HELP = `howmuchai [folders...]   How much of your git year AI co-authored, as cards you can share.

  --year <n>       Year to read (default: this year)
  --email <e>      Your commit email. Repeat for several. Turns off matching by name
  --name <n>       Name shown on the cards ("" for none)
  --out <file>     Where to write the page (default: ./howmuchai-<year>.html)
  --reveal         Allow your top repo and file name on the cards
  --json           Print the numbers instead of writing a page
  --no-open        Do not open the page

Reads your home folder if you name no folders. Nothing is uploaded.`;

async function main() {
  const { values: o, positionals } = parseArgs({ allowPositionals: true, allowNegative: true, options: {
    year: { type: 'string' }, email: { type: 'string', multiple: true }, name: { type: 'string' }, out: { type: 'string' },
    reveal: { type: 'boolean' }, json: { type: 'boolean' }, open: { type: 'boolean', default: true }, help: { type: 'boolean', short: 'h' } } });
  if (o.help) return console.log(HELP);
  const now = new Date();
  const year = Number(o.year ?? now.getFullYear());
  if (!Number.isInteger(year) || year < 1970 || year > 9999) throw new Error(`"${o.year}" is not a year.`);

  const config = (key) => git(['config', '--global', key]).then((v) => v.trim(), () => '');
  const gitName = await config('user.name');
  const emails = o.email ?? [await config('user.email')].filter(Boolean);
  const name = o.email ? '' : gitName;
  if (!emails.length && !name) throw new Error('Git does not know who you are. Pass --email you@example.com.');

  const log = (line) => console.error(line);
  const repos = await findRepos(positionals.length ? positionals : [homedir()]);
  if (!repos.length) throw new Error('No git repos found there. Pass the folder that holds your projects.');
  log(`Reading ${fmt(repos.length)} repos...`);
  const failed = []; const noLines = [];
  const all = (await pool(repos, async (repo) => {
    try {
      const { commits, hasLines } = await readCommits(repo, { year, emails, name });
      if (!hasLines && commits.length) noLines.push(repo);
      return commits;
    } catch (error) { failed.push(`${repo}: ${error.message.split('\n')[0]}`); return []; }
  })).flat();
  if (!all.length) throw new Error(`No ${year} commits by ${[name, ...emails].filter(Boolean).join(' or ')}. Try --email.`);

  const today = new Intl.DateTimeFormat('en-CA').format(now);
  const stats = compute(all, { year, today });
  const safe = { ...forSharing(stats, o.reveal), name: o.name ?? gitName.split(' ')[0] };
  log(`AI co-authored ${safe.ai.percent}% of your commits.`);
  log(`Counted ${fmt(stats.total)} commits. Skipped ${fmt(all.length - stats.total)} duplicates.`);
  log(`Matched: ${[...new Set(all.map((c) => `${c.name} <${c.email}>`))].join(', ')}`);
  if (stats.bulk) log(`Left ${fmt(stats.bulk)} very large commits out of the line counts.`);
  if (noLines.length) log(`No line counts for ${noLines.length} repos with missing history.`);
  for (const line of failed) log(`Could not read ${line}`);
  if (o.json) return console.log(JSON.stringify(safe, null, 2));

  const out = path.resolve(o.out ?? `howmuchai-${year}.html`);
  await writeFile(out, page(cards(safe), { year, caption: caption(safe) }));
  log(`Wrote ${out}`);
  if (o.open) {
    const [cmd, ...args] = { darwin: ['open'], win32: ['explorer'] }[process.platform] ?? ['xdg-open'];
    spawn(cmd, [...args, out], { detached: true, stdio: 'ignore' }).on('error', () => log('Open that file in your browser.')).unref();
  }
}

main().catch((error) => { console.error(error.message); process.exitCode = 1; });
