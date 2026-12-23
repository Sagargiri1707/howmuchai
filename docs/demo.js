// Writes demo.html from made-up commits, for the README pictures.
import { writeFile } from 'node:fs/promises';
import { caption, cards } from '../src/cards.js';
import { page } from '../src/page.js';
import { compute, forSharing } from '../src/stats.js';

let seed = 7;
const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const pick = (list) => list[Math.floor(random() * list.length)];
const two = (n) => String(n).padStart(2, '0');
const commits = [];
for (let day = 0; day < 350; day++) {
  const date = new Date(Date.UTC(2026, 0, 1 + day));
  const weekend = [0, 6].includes(date.getUTCDay());
  if (random() < (weekend ? 0.75 : 0.18)) continue;
  for (let i = Math.ceil(random() ** 2 * 11); i > 0; i--) {
    const hour = pick([0, 1, 9, 10, 10, 11, 11, 14, 14, 15, 16, 16, 17, 20, 21, 22, 23]);
    const ai = random() < 0.12 + (day / 350) * 0.62;
    commits.push({
      hash: `${day}-${i}`, repo: `/${pick(['a', 'b', 'c', 'd', 'e'])}`,
      iso: `${date.toISOString().slice(0, 10)}T${two(hour)}:${two(Math.floor(random() * 60))}:${two(i)}Z`,
      subject: `${pick(['fix', 'add', 'add', 'update', 'refactor', 'test', 'remove', 'wip'])} ${day}-${i}`,
      body: ai ? `x\n\nCo-Authored-By: ${pick(['Claude <noreply@anthropic.com>', 'Claude <noreply@anthropic.com>', 'Copilot <copilot@github.com>'])}` : 'x',
      files: [{ path: `src/${pick(['app', 'api', 'ui', 'db'])}.ts`, add: Math.floor(random() * 160), del: Math.floor(random() * 90) }],
    });
  }
}
const stats = { ...forSharing(compute(commits, { year: 2026, today: '2026-12-20' })), name: 'Sam' };
await writeFile('demo.html', page(cards(stats), { year: 2026, caption: caption(stats) }));
