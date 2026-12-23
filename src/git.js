import { spawn } from 'node:child_process';
import { readdir, realpath } from 'node:fs/promises';
import { availableParallelism } from 'node:os';
import path from 'node:path';

const SKIP = new Set(['node_modules', 'Library', 'Applications', 'vendor', 'Pods', 'dist', 'build', 'target', 'venv']);
// Never fetch missing objects, take locks, or run helpers configured by a scanned repo.
const ENV = { ...process.env, GIT_NO_LAZY_FETCH: '1', GIT_OPTIONAL_LOCKS: '0', GIT_TERMINAL_PROMPT: '0', LC_ALL: 'C' };

export function git(args, cwd) {
  return new Promise((resolve, reject) => {
    const child = spawn('git', ['-c', 'core.fsmonitor=false', '-c', 'core.quotePath=false', ...args], { cwd, env: ENV });
    const out = [];
    let err = '';
    child.stdout.on('data', (d) => out.push(d));
    child.stderr.on('data', (d) => { err += d; });
    child.on('error', reject);
    child.on('close', (code) => (code === 0
      ? resolve(Buffer.concat(out).toString('utf8'))
      : reject(new Error(err.trim() || `git exited with ${code}`))));
  });
}

export async function findRepos(roots, maxDepth = 6) {
  const found = [];
  async function walk(dir, depth) {
    let entries;
    try { entries = await readdir(dir, { withFileTypes: true }); } catch { return; }
    if (entries.some((e) => e.name === '.git')) found.push(dir);
    if (depth >= maxDepth) return;
    await Promise.all(entries
      .filter((e) => e.isDirectory() && !e.name.startsWith('.') && !SKIP.has(e.name))
      .map((e) => walk(path.join(dir, e.name), depth + 1)));
  }
  await Promise.all(roots.map((r) => walk(path.resolve(r), 0)));

  // Worktrees share one object store, so read each store once.
  const stores = new Map();
  await pool(found.sort(), async (dir) => {
    try {
      const common = (await git(['rev-parse', '--git-common-dir'], dir)).trim();
      const store = await realpath(path.resolve(dir, common));
      if (!stores.has(store)) stores.set(store, dir);
    } catch { /* a broken or untrusted repo */ }
  });
  return [...stores.values()].sort();
}

const FORMAT = '%x1e%H%x1f%aI%x1f%an%x1f%ae%x1f%s%x1f%B%x1d';

export async function readCommits(repo, { year, emails, name }) {
  const authors = [...emails.map((e) => `<${e}>`), ...(name ? [`${name} <`] : [])];
  const args = ['log', '--exclude=refs/stash', '--all', '--no-merges', '--no-mailmap', '--no-show-signature',
    '--no-color', '-i', '--fixed-strings', ...authors.map((a) => `--author=${a}`),
    `--since=${year - 1}-12-31T00:00:00Z`, `--format=${FORMAT}`];
  let text;
  let hasLines = true;
  try {
    text = await git([...args, '--numstat', '-M', '--no-ext-diff', '--no-textconv'], repo);
  } catch {
    hasLines = false; // a partial clone can lack the file contents
    text = await git(args, repo);
  }
  const commits = parseLog(text).filter((c) => c.iso.startsWith(`${year}-`) && isMe(c, emails, name));
  return { commits: commits.map((c) => ({ ...c, repo })), hasLines };
}

const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
const isMe = (c, emails, name) => emails.some((e) => same(e, c.email)) || Boolean(name && same(name, c.name));

export function parseLog(text) {
  return text.split('\x1e').slice(1).map((record) => {
    const end = record.lastIndexOf('\x1d');
    const [hash, iso, name, email, subject, ...body] = record.slice(0, end).split('\x1f');
    const files = record.slice(end + 1).split('\n').filter(Boolean).map((line) => {
      const [add, del, ...file] = line.split('\t');
      return { path: renamedTo(file.join('\t')), add: Number(add) || 0, del: Number(del) || 0 };
    });
    return { hash, iso, name, email, subject, body: body.join('\x1f'), files };
  });
}

function renamedTo(file) {
  if (!file.includes(' => ')) return file;
  if (file.includes('{')) return file.replace(/\{.* => (.*)\}/, '$1').replace('//', '/');
  return file.split(' => ')[1];
}

export async function pool(items, work, size = Math.max(2, Math.min(6, Math.floor(availableParallelism() / 2)))) {
  const results = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: size }, async () => {
    while (next < items.length) { const i = next++; results[i] = await work(items[i], i); }
  }));
  return results;
}
