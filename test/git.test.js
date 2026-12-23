import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { promisify } from 'node:util';
import { findRepos, readCommits } from '../src/git.js';
import { dedupe } from '../src/stats.js';

const BIN = path.resolve(import.meta.dirname, '../bin/howmuchai.js');
const me = { year: 2026, emails: ['me@work.test'], name: 'Mia Secret' };
let root; let repo;
const g = (cwd, args, date = '2026-03-04T02:30:00+05:30') => execFileSync('git', args, { cwd, encoding: 'utf8', env: {
  ...process.env, GIT_CONFIG_GLOBAL: path.join(root, 'gitconfig'), GIT_CONFIG_NOSYSTEM: '1', GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date } });
function commit(file, body, message, date, extra = []) {
  writeFileSync(path.join(repo, file), body);
  g(repo, ['add', '.']);
  g(repo, [...extra, 'commit', '-qm', message], date);
}

before(() => {
  root = mkdtempSync(path.join(tmpdir(), 'howmuchai-'));
  writeFileSync(path.join(root, 'gitconfig'), '[user]\nname=Mia Secret\nemail=me@work.test\n[init]\ndefaultBranch=main\n');
  repo = path.join(root, 'acme-payroll');
  g(root, ['init', '-q', repo]);
  commit('ledger.ts', 'a\nb\n', 'fix hidden-client bug\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>');
  commit('ledger.ts', 'a\nc\nd\n', 'add thing', '2026-03-05T10:00:00+05:30');
  commit('other.ts', 'x\n', 'not mine', '2026-03-05T11:00:00Z', ['-c', 'user.name=Bo', '-c', 'user.email=bo@work.test']);
  commit('old.ts', 'x\n', 'last year', '2025-12-31T23:00:00Z');
  commit('home.ts', 'x\n', 'from my other laptop', '2026-03-06T09:00:00Z', ['-c', 'user.email=mia@192.168.1.2']);
  writeFileSync(path.join(repo, 'ledger.ts'), 'stashed\n');
  g(repo, ['stash']);
  g(repo, ['worktree', 'add', '-q', path.join(root, 'acme-wt'), '-b', 'side']);
  g(root, ['clone', '-q', repo, path.join(root, 'acme-clone')]);
});
after(() => rmSync(root, { recursive: true, force: true }));

test('a worktree is not a second repo, a clone is', async () => {
  assert.equal((await findRepos([root])).length, 2);
});

test('reads only my commits from this year, on my own clock, without stashes', async () => {
  const { commits } = await readCommits(repo, me);
  assert.deepEqual(commits.map((c) => c.subject).sort(), ['add thing', 'fix hidden-client bug', 'from my other laptop']);
  const fix = commits.find((c) => c.subject.startsWith('fix'));
  assert.equal(fix.iso.slice(11, 16), '02:30');
  assert.deepEqual(fix.files, [{ path: 'ledger.ts', add: 2, del: 0 }]);
});

test('a clone adds nothing', async () => {
  const all = (await Promise.all((await findRepos([root])).map((r) => readCommits(r, me)))).flatMap((r) => r.commits);
  assert.equal(all.length, 6);
  assert.equal(dedupe(all).length, 3);
});

test('the page names no repo, file, message or email unless asked, and the repo is untouched', async () => {
  const before = g(repo, ['status', '--porcelain']) + g(repo, ['for-each-ref']);
  const run = async (...flags) => {
    const out = path.join(root, `out${flags.length}.html`);
    await promisify(execFile)(process.execPath, [BIN, root, '--year', '2026', '--no-open', '--out', out, ...flags], { env: { ...process.env, GIT_CONFIG_GLOBAL: path.join(root, 'gitconfig') } });
    return readFileSync(out, 'utf8');
  };
  const [safe, open] = await Promise.all([run(), run('--reveal')]);
  for (const secret of ['acme', 'ledger', 'hidden-client', 'work.test', '192.168', 'Secret', root]) assert.ok(!safe.includes(secret), secret);
  assert.match(open, /ledger\.ts/);
  assert.equal(g(repo, ['status', '--porcelain']) + g(repo, ['for-each-ref']), before);
});
