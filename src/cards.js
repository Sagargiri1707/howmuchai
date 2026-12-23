import { letterCells } from './font.js';

export const W = 1080;
export const H = 1350;
const M = 72;
const INNER = W - M * 2;
const SANS = "'Helvetica Neue', Helvetica, Arial, sans-serif";

// Flat poster colours. `tints` run from quiet to loud against the ground.
export const THEMES = {
  cover: { ground: '#FFC21A', ink: '#1F1500', tints: ['#CC8200', '#A35F00', '#613300', '#1F1500'] },
  commits: { ground: '#0B5D33', ink: '#F1FFE6', tints: ['#4FA36F', '#86CC93', '#BDEBB9', '#F1FFE6'] },
  ai: { ground: '#FFB0CF', ink: '#3D0620', tints: ['#EE6FA3', '#CC2F6F', '#8A0F45', '#3D0620'] },
  clock: { ground: '#0C1A30', ink: '#EAF1FF', tints: ['#3C587F', '#6685B0', '#A3BDE0', '#EAF1FF'], accent: '#FFD84D' },
  year: { ground: '#BFE3FF', ink: '#05284A', tints: ['#7DB9E8', '#3B86C4', '#125390', '#05284A'] },
  churn: { ground: '#FF6A3D', ink: '#2B0900', tints: ['#D9481C', '#A32C08', '#661802', '#2B0900'] },
  words: { ground: '#CDEB45', ink: '#1C2600', tints: ['#9DBD17', '#6E8A05', '#435500', '#1C2600'] },
  finale: { ground: '#F4F6F2', ink: '#111512' },
};

export const fmt = (n) => Number(n).toLocaleString('en-US');
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const plural = (n, one, many = `${one}s`) => `${fmt(n)} ${n === 1 ? one : many}`;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const niceDay = (day) => `${MONTHS[Number(day.slice(5, 7)) - 1]} ${Number(day.slice(8, 10))}`;
export function niceTime(time) {
  const hour = Number(time.slice(0, 2));
  return `${hour % 12 || 12}:${time.slice(3, 5)} ${hour < 12 ? 'am' : 'pm'}`;
}
function niceHour(h) { return `${h % 12 || 12}${h < 12 ? 'am' : 'pm'}`; }

const rect = (x, y, w, h, fill, cls = '') => `<rect${cls && ` class="${cls}"`} x="${+x.toFixed(2)}" y="${+y.toFixed(2)}" width="${+w.toFixed(2)}" height="${+h.toFixed(2)}" fill="${fill}"/>`;
const text = (x, y, size, fill, value, { weight = 500, anchor = 'start', spacing = 0 } = {}) =>
  `<text x="${x}" y="${y}" font-family="${SANS}" font-size="${size}" font-weight="${weight}" letter-spacing="${spacing}" text-anchor="${anchor}" fill="${fill}">${esc(value)}</text>`;

export function wrap(value, size, width = INNER) {
  const limit = Math.floor(width / (size * 0.53));
  const lines = [''];
  for (const word of String(value).split(' ')) {
    const last = lines.length - 1;
    if (lines[last] && `${lines[last]} ${word}`.length > limit) lines.push(word);
    else lines[last] = `${lines[last]} ${word}`.trim();
  }
  return lines;
}
const para = (x, y, size, fill, value, options = {}) => wrap(value, size, options.width)
  .map((line, i) => text(x, y + i * Math.round(size * 1.18), size, fill, line, options)).join('');

export function levels(values) {
  const lit = values.filter(Boolean).sort((a, b) => a - b);
  const cut = [0.25, 0.5, 0.75].map((q) => lit[Math.floor(lit.length * q)] ?? 0);
  return (n) => (n ? cut.filter((c) => n > c).length : -1);
}

// Draws a word out of small squares. `shade(i, count)` colours each square.
export function cellWord(value, { x = M, y, width = INNER, max = 60, split = 2, shade }) {
  const { cells, width: cols } = letterCells(value);
  const unit = Math.min(max, width / cols);
  const step = unit / split;
  const size = step * 0.86;
  const count = cells.length * split * split;
  let i = 0;
  const body = cells.map((c) => Array.from({ length: split * split }, (_, k) => rect(
    x + c.x * unit + (k % split) * step, y + c.y * unit + Math.floor(k / split) * step, size, size,
    shade(i, count), `c d${(i++ * 12 / count) | 0}`)).join('')).join('');
  return { svg: body, height: unit * 7, width: unit * cols };
}

// The days from the first commit to now, in order, stretched over however many squares a word has.
function yearShade(s, tints) {
  const start = Date.parse(s.from);
  const days = Array.from({ length: daysCovered(s) }, (_, i) => s.days[new Date(start + i * 86_400_000).toISOString().slice(0, 10)] ?? 0);
  const level = levels(days);
  return (i, count) => tints[Math.max(0, level(days[Math.floor((i / count) * days.length)]))];
}

// Animating a thousand squares one by one is slow, so squares that appear together share a group.
function group(body) {
  const groups = new Map();
  const rest = body.replace(/<rect class="c (d\d+)"([^>]*>)/g, (_, key, tail) => {
    groups.set(key, `${groups.get(key) ?? ''}<rect${tail}`);
    return '';
  });
  return rest + [...groups].map(([key, rects]) => `<g class="c ${key}">${rects}</g>`).join('');
}

function frame(theme, title, s, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(title)}">`
    + rect(0, 0, W, H, theme.ground) + group(body)
    + text(M, H - 60, 28, theme.ink, 'npx howmuchai', { weight: 700 })
    + text(W - M, H - 60, 28, theme.ink, s.name ? `${s.name}, ${s.year}` : s.year, { anchor: 'end' }) + '</svg>';
}

function cover(s) {
  const t = THEMES.cover;
  const word = cellWord(s.year, { y: 500, max: 41, split: 3, shade: yearShade(s, t.tints) });
  return ['cover', `${s.year} in commits`, frame(t, `${s.year} in commits`, s,
    para(M, 168, 92, t.ink, s.name ? `${s.name}'s year in commits` : 'A year in commits', { weight: 700, spacing: -2.5 })
    + word.svg
    + para(M, 1060, 40, t.ink, `Every square is a slice of ${niceDay(s.from)} to ${niceDay(lastDay(s))}. Darker means more commits.`, { width: 760 }))];
}

function commits(s) {
  const t = THEMES.commits;
  const word = cellWord(fmt(s.total), { y: 300, max: 60, shade: yearShade(s, t.tints) });
  const y = 300 + word.height + 120;
  return ['commits', 'Commits', frame(t, `${plural(s.total, 'commit')} this year`, s,
    text(M, 168, 60, t.ink, 'You made', { weight: 700, spacing: -1 }) + word.svg
    + para(M, y, 60, t.ink, `${s.total === 1 ? 'commit' : 'commits'} across ${plural(s.repos, 'repo')}, on ${plural(s.activeDays, 'different day')}.`, { weight: 700, spacing: -1 })
    + (s.busiest ? para(M, 1070, 40, t.ink, `Your biggest day was ${niceDay(s.busiest.day)}, with ${plural(s.busiest.count, 'commit')}.${s.topRepo ? ` You lived in ${s.topRepo}.` : ''}`) : ''))];
}

function ai(s) {
  const t = THEMES.ai;
  const { percent: share, months, tools, count } = s.ai;
  const word = cellWord(`${share}%`, { y: 170, max: 44, shade: () => t.ink });
  const cols = 25; const rows = 13; const step = INNER / cols;
  const lit = Math.round((share / 100) * cols * rows);
  const field = Array.from({ length: cols * rows }, (_, i) => rect(M + (i % cols) * step, 596 + Math.floor(i / cols) * step, step * 0.86, step * 0.86,
    i < lit ? t.tints[2] : '#FFD3E4', `c d${Math.floor((i / (cols * rows)) * 12)}`)).join('');
  // Compare months with enough commits for a percentage to mean something.
  const solid = months.map((m, i) => ({ ...m, i })).filter((m) => m.total >= 10);
  const [a, b] = [solid[0], solid.at(-1)];
  const pc = (m) => Math.round((m.ai / m.total) * 100);
  const trend = a && b && a !== b ? `${MONTHS[a.i]}: ${pc(a)}%. ${MONTHS[b.i]}: ${pc(b)}%.` : `${plural(count, 'commit')} in all.`;
  return ['ai', 'AI', frame(t, `AI co-authored ${share}% of commits`, s,
    text(M, 128, 44, t.ink, 'AI co-authored', { weight: 700 }) + word.svg
    + text(M, 170 + word.height + 62, 44, t.ink, `of your commits${since(s)}`, { weight: 700 }) + field
    + text(M, 1150, 52, t.ink, trend, { weight: 700, spacing: -1 })
    + text(M, 1212, 32, t.ink, tools[0] ? `Most often ${tools[0].name}. Counts commits that credit an AI.` : 'No commit credited an AI tool this year.'))];
}

function clock(s) {
  const t = THEMES.clock;
  const step = INNER / 24; const top = Math.max(1, ...s.hours); const floor = 1010;
  const towers = s.hours.map((n, h) => Array.from({ length: n ? Math.max(1, Math.round((n / top) * 28)) : 0 }, (_, i) =>
    rect(M + h * step, floor - (i + 1) * 20, step * 0.86, 16, h < 5 ? t.accent : t.tints[1], `c d${Math.floor(h / 2)}`)).join('')).join('');
  const axis = [0, 6, 12, 18].map((h) => text(M + h * step, floor + 42, 28, t.ink, niceHour(h))).join('');
  const peak = s.hours.indexOf(top);
  return ['clock', 'Clock', frame(t, 'Commits by hour of day', s,
    para(M, 150, 76, t.ink, s.latest ? `Your latest night ended at ${niceTime(s.latest.time)}.` : 'You never committed after midnight.', { weight: 700, spacing: -2 })
    + towers + rect(M, floor + 2, INNER - step * 0.14, 3, t.ink) + axis
    + para(M, 1130, 38, t.ink, `${s.latest ? `That was ${niceDay(s.latest.day)}. ` : ''}Your peak hour starts at ${niceHour(peak)}. ${s.night ? `${plural(s.night, 'commit')} landed between midnight and 5am.` : 'Healthy.'}`))];
}

function year(s) {
  const t = THEMES.year;
  const step = INNER / 12; const row = 25; const top = 330;
  const level = levels(Object.values(s.days));
  let grid = '';
  for (let m = 0; m < 12; m++) {
    grid += text(M + m * step, top - 18, 26, t.ink, MONTHS[m].slice(0, 3));
    const last = new Date(Date.UTC(s.year, m + 1, 0)).getUTCDate();
    for (let d = 1; d <= last; d++) {
      const day = `${s.year}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const lit = level(s.days[day]);
      grid += rect(M + m * step, top + (d - 1) * row, step - 8, row - 5, lit < 0 ? '#DCF0FF' : t.tints[lit], `c d${m}`);
    }
  }
  const range = s.streak.from === s.streak.to ? 'One day at a time.' : `${niceDay(s.streak.from)} to ${niceDay(s.streak.to)}, without a gap.`;
  return ['year', 'Streak', frame(t, `Longest streak: ${plural(s.streak.days, 'day')}`, s,
    text(M, 150, 76, t.ink, `${plural(s.streak.days, 'day')} in a row.`, { weight: 700, spacing: -2 })
    + text(M, 212, 38, t.ink, range) + grid
    + text(M, 1192, 38, t.ink, `${plural(s.activeDays, 'day')} with a commit since ${niceDay(s.from)}.`))];
}
// Local history often starts mid-year (a new laptop, a new job), so count from the first commit found.
const lastDay = (s) => (s.today.startsWith(`${s.year}-`) && s.today >= s.from ? s.today : `${s.year}-12-31`);
const daysCovered = (s) => Math.round((Date.parse(lastDay(s)) - Date.parse(s.from)) / 86_400_000) + 1;

function churn(s) {
  const t = THEMES.churn;
  const sum = s.added + s.deleted; const cols = 26; const rows = 16; const step = INNER / cols; const cells = cols * rows;
  const kept = Math.round((s.added / sum) * cells);
  const field = Array.from({ length: cells }, (_, i) => rect(M + (i % cols) * step, 440 + Math.floor(i / cols) * step, step * 0.86, step * 0.86,
    i < kept ? t.ink : '#FFB59C', `c d${Math.floor((i / cells) * 12)}`)).join('');
  const file = s.topFile?.count > 1 ? `${s.topFile.label} changed in ${fmt(s.topFile.count)} commits. It knows what it did.` : '';
  return ['churn', 'Lines', frame(t, `${fmt(s.added)} lines added, ${fmt(s.deleted)} deleted`, s,
    text(M, 170, 92, t.ink, `+${fmt(s.added)}`, { weight: 700, spacing: -2.5 })
    + text(M, 280, 92, '#FFFFFF', `\u2212${fmt(s.deleted)}`, { weight: 700, spacing: -2.5 })
    + text(M, 372, 38, t.ink, `For every 100 lines you added, you deleted ${fmt(Math.round((s.deleted / Math.max(1, s.added)) * 100))}.`)
    + field + para(M, 1096, 48, t.ink, file, { weight: 700, spacing: -0.5 }))];
}

const REMARKS = { fix: 'Something was always broken. You always came back.', add: 'More. Always more.', update: 'Updated what, exactly?', refactor: 'Same thing, but nicer.', test: 'Your future self says thanks.', wip: 'Work is, in fact, still in progress.', remove: 'The best code is no code.', revert: 'We do not talk about it.' };
function words(s) {
  const t = THEMES.words;
  const [first, ...rest] = s.words;
  const word = cellWord(first.word, { y: 270, max: 56, shade: yearShade(s, t.tints) });
  const y = 270 + word.height;
  const list = rest.slice(0, 5).map((w, i) => {
    const line = 856 + i * 62;
    const width = Math.max(8, (w.count / first.count) * 520);
    return text(M, line, 42, t.ink, w.word, { weight: 700 }) + rect(M + 220, line - 31, width, 32, t.tints[1]) + text(M + 236 + width, line - 4, 34, t.ink, fmt(w.count));
  }).join('');
  return ['words', 'Words', frame(t, `Most used word: ${first.word}`, s,
    text(M, 168, 60, t.ink, 'Your word of the year', { weight: 700, spacing: -1 }) + word.svg
    + text(M, y + 70, 40, t.ink, `In ${plural(first.count, 'commit message')}.`) + list
    + text(M, 1204, 36, t.ink, REMARKS[first.word] ?? 'You said it, not us.'))];
}

function finale(s) {
  const t = THEMES.finale;
  const tile = (x, y, w, h, theme, big, small) => rect(x, y, w, h, theme.ground)
    + text(x + 28, y + h - 78, 76, theme.ink, big, { weight: 700, spacing: -2 }) + text(x + 28, y + h - 32, 30, theme.ink, small);
  const w = (INNER - 16) / 2; const x2 = M + w + 16;
  const late = s.latest ? niceTime(s.latest.time) : 'None';
  return ['finale', 'Summary', frame(t, `${s.type.name}: ${s.year} summary`, s,
    text(M, 176, 104, t.ink, s.type.name, { weight: 700, spacing: -3.5 }) + text(M, 246, 42, t.ink, s.type.line)
    + tile(M, 310, INNER, 260, THEMES.ai, `${s.ai.percent}%`, 'of commits co-authored by AI')
    + tile(M, 586, w, 190, THEMES.commits, fmt(s.total), 'commits') + tile(x2, 586, w, 190, THEMES.year, plural(s.streak.days, 'day'), 'longest streak')
    + tile(M, 792, w, 190, THEMES.clock, late, 'latest night commit') + tile(x2, 792, w, 190, THEMES.words, s.words[0]?.word ?? 'none', 'word of the year')
    + tile(M, 998, w, 190, THEMES.cover, fmt(s.activeDays), 'days with a commit') + tile(x2, 998, w, 190, THEMES.churn, s.kinds[0] ? `.${s.kinds[0]}` : 'n/a', 'most edited file type'))];
}

// Says so when the history on this machine starts after January.
const since = (s) => (s.from && s.from.slice(5, 7) !== '01' ? ` since ${niceDay(s.from)}` : '');

export function cards(s) {
  return [ai, cover, commits, clock, year, s.added + s.deleted > 0 && churn, s.words.length > 0 && words, finale]
    .filter(Boolean).map((make) => make(s)).map(([id, label, svg]) => ({ id, label, svg, ground: THEMES[id].ground, ink: THEMES[id].ink }));
}

export function caption(s) {
  return `AI co-authored ${s.ai.percent}% of my commits ${since(s).trim() || `in ${s.year}`}.\n\n${plural(s.total, 'commit')}, ${plural(s.streak.days, 'day')} in a row${s.latest ? `, latest night ${niceTime(s.latest.time)}` : ''}.\n\nWhat's yours? npx howmuchai`;
}
