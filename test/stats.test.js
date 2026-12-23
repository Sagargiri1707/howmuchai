import assert from 'node:assert/strict';
import { test } from 'node:test';
import { caption, cards, niceTime } from '../src/cards.js';
import { page } from '../src/page.js';
import { aiTool, compute, dedupe, forSharing, percent } from '../src/stats.js';
import { parseLog } from '../src/git.js';

let n = 0;
const c = (iso, over = {}) => ({ hash: `h${n++}`, iso, subject: `s${n}`, body: '', files: [], repo: '/r/a', ...over });
const opts = { year: 2026, today: '2026-12-23' };

test('spots AI credits without accusing people', () => {
  assert.equal(aiTool('x\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>'), 'Claude');
  assert.equal(aiTool('x\n\nCo-authored-by: Copilot <1+Copilot@users.noreply.github.com>'), 'Copilot');
  assert.equal(aiTool('x\n\nGenerated with [Claude Code](https://claude.com)'), 'Claude');
  assert.equal(aiTool('x\n\nCo-authored-by: Claude Monet <claude@giverny.fr>'), null);
  assert.equal(aiTool('move the cursor to the copilot seat'), null);
});

test('a rebased copy counts once', () => {
  assert.equal(dedupe([c('2026-01-01T10:00:00Z', { subject: 'x' }), c('2026-01-01T10:00:00Z', { subject: 'x' }), c('2026-01-01T10:00:01Z', { subject: 'x' })]).length, 2);
});

test('streak crosses months, and latest night means closest to 5am', () => {
  const s = compute(['2026-01-30T04:10:00Z', '2026-01-31T23:59:00Z', '2026-02-01T00:05:00Z', '2026-02-03T05:00:00Z'].map((d) => c(d)), opts);
  assert.deepEqual(s.streak, { days: 3, from: '2026-01-30', to: '2026-02-01' });
  assert.deepEqual(s.latest, { time: '04:10', day: '2026-01-30' });
  assert.equal(s.activeDays, 4);
});

test('lockfiles and bulk imports stay out of line counts', () => {
  const s = compute([c('2026-01-01T10:00:00Z', { files: [{ path: 'package-lock.json', add: 9000, del: 0 }, { path: 'data.json', add: 800, del: 0 }, { path: 'a.ts', add: 3, del: 1 }] }),
    c('2026-01-02T10:00:00Z', { files: [{ path: 'dump.ts', add: 50_000, del: 0 }] })], opts);
  assert.deepEqual([s.added, s.deleted, s.bulk, s.total], [3, 1, 1, 2]);
});

test('percent never rounds to a false 0 or 100', () => {
  assert.deepEqual([percent(1, 1000), percent(999, 1000), percent(0, 5), percent(5, 5), percent(0, 0)], [1, 99, 0, 100, 0]);
});

test('parses renames', () => {
  const [commit] = parseLog('\x1eabc\x1f2026-01-01T00:00:00Z\x1fA\x1fa@b\x1fs\x1fs\n\nbody\x1d\n\n1\t2\tsrc/{old => new}/f.ts\n-\t-\timg.png\n');
  assert.deepEqual(commit.files, [{ path: 'src/new/f.ts', add: 1, del: 2 }, { path: 'img.png', add: 0, del: 0 }]);
});

test('one lonely commit still makes a full set, and names are escaped', () => {
  const set = cards({ ...forSharing(compute([c('2026-06-01T12:00:00Z')], opts)), name: '<img src=x>' });
  const html = page(set, { year: 2026, caption: '</script>' });
  assert.ok(!html.includes('<img src=x>'));
  assert.equal(html.match(/<\/script>/g).length, 1);
  assert.ok(!/NaN|undefined|null|Infinity/.test(set.map((card) => card.svg).join('')), 'a card shows a missing value');
});

test('times read naturally', () => assert.deepEqual(['00:05', '04:47', '12:00'].map(niceTime), ['12:05 am', '4:47 am', '12:00 pm']));

test('says when local history starts after January', () => {
  const share = (iso) => forSharing(compute([c(iso)], opts));
  assert.match(caption(share('2026-09-24T10:00:00Z')), /since September 24\./);
  assert.match(caption(share('2026-01-05T10:00:00Z')), /in 2026\./);
});

test('Twitter draft contains only the caption and project link', () => {
  const caption = '28% & #code\nWhat’s yours? + 🚀';
  const html = page([], { year: 2026, caption });
  const [, href] = html.match(/<a href="([^"]+)" target="_blank" rel="noopener noreferrer"/);
  const url = new URL(href.replaceAll('&#38;', '&'));
  assert.equal(url.origin + url.pathname, 'https://twitter.com/intent/tweet');
  assert.deepEqual([...url.searchParams], [['text', caption], ['url', 'https://github.com/Sagargiri1707/howmuchai']]);
});

test('video sharing uses the full report and keeps the export local', () => {
  const html = page([], { year: 2026, caption: 'My year' });
  assert.match(html, /media-src blob:/);
  assert.match(html, /<video controls playsinline/);
  assert.match(html, /files:\[movie\],text:DATA.caption/);
  assert.doesNotMatch(html, /autoplay|fetch\(/);
});
