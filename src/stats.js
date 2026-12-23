const TOOLS = [
  ['Claude', /<[^>]*@anthropic\.com>|^claude (code|opus|sonnet|haiku|fable|\d)/i],
  ['Copilot', /copilot/i],
  ['Cursor', /<[^>]*@cursor\.(com|sh)>|^cursor( agent)?\b/i],
  ['Codex', /<[^>]*@openai\.com>|^codex\b|chatgpt/i],
  ['Gemini', /^gemini\b|google-labs-jules|antigravity/i],
  ['Devin', /devin-ai/i],
  ['Factory', /factory-droid/i],
  ['Aider', /^aider\b/i],
  ['OpenCode', /^opencode\b/i],
  ['Amp', /<amp@ampcode\.com>/i],
];
const FOOTER = /generated (?:with|by) \[?(claude|codex|cursor|copilot|gemini|devin|aider|opencode)\b/i;
const WORDS = ['fix', 'add', 'update', 'remove', 'refactor', 'test', 'revert', 'wip', 'temp', 'hack', 'typo', 'again', 'final', 'oops', 'please', 'cleanup'];
const GENERATED = /(^|\/)(node_modules|dist|build|vendor|\.next|coverage|__snapshots__)\/|(^|\/)(package-lock\.json|pnpm-lock\.yaml|yarn\.lock|bun\.lockb?|Cargo\.lock|poetry\.lock|uv\.lock|go\.sum|Gemfile\.lock|composer\.lock)$|\.(min\.(js|css)|map|snap|svg|csv|json|jsonl|ndjson|sql)$/;
export const BULK_LINES = 20_000;

export function aiTool(body) {
  for (const [, who] of body.matchAll(/^co-authored-by:\s*(.+)$/gim)) {
    const tool = TOOLS.find(([, pattern]) => pattern.test(who));
    if (tool) return tool[0];
  }
  const footer = body.match(FOOTER)?.[1].toLowerCase();
  return footer ? TOOLS.find(([n]) => n.toLowerCase() === footer)[0] : null;
}

export function dedupe(commits) {
  const hashes = new Set();
  const copies = new Set();
  return commits.filter((c) => {
    const copy = `${c.iso}|${c.subject}`; // a rebase or cherry-pick keeps the author date and subject
    if (hashes.has(c.hash) || copies.has(copy)) return false;
    hashes.add(c.hash);
    copies.add(copy);
    return true;
  });
}

const tally = (map, key, by = 1) => map.set(key, (map.get(key) ?? 0) + by);
const ranked = (map) => [...map].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0])));
const dayNumber = (day) => Date.parse(`${day}T00:00:00Z`) / 86_400_000;

export function compute(input, { year, today = new Date().toISOString().slice(0, 10) }) {
  const commits = dedupe(input);
  const byDay = new Map(); const tools = new Map(); const words = new Map();
  const files = new Map(); const kinds = new Map(); const repos = new Map();
  const hours = Array(24).fill(0);
  const months = Array.from({ length: 12 }, () => ({ total: 0, ai: 0 }));
  let added = 0; let deleted = 0; let bulk = 0; let ai = 0; let weekend = 0; let latest = null;

  for (const c of commits) {
    // The ISO string keeps the author's own clock; Date would shift it to this machine's.
    const day = c.iso.slice(0, 10);
    const hour = Number(c.iso.slice(11, 13));
    const month = months[Number(c.iso.slice(5, 7)) - 1];
    tally(byDay, day); tally(repos, c.repo);
    hours[hour]++; month.total++;
    if ([0, 6].includes(new Date(`${day}T00:00:00Z`).getUTCDay())) weekend++;
    const tool = aiTool(c.body);
    if (tool) { ai++; month.ai++; tally(tools, tool); }
    for (const word of new Set(c.subject.toLowerCase().match(/[a-z]+/g))) {
      const root = { fixes: 'fix', fixed: 'fix', adds: 'add', added: 'add', updated: 'update', updates: 'update', tests: 'test', removes: 'remove', removed: 'remove', reverts: 'revert' }[word] ?? word;
      if (WORDS.includes(root)) tally(words, root);
    }
    const time = c.iso.slice(11, 16);
    if (hour < 5 && (!latest || time > latest.time)) latest = { time, day };

    const real = c.files.filter((f) => !GENERATED.test(f.path));
    const add = real.reduce((n, f) => n + f.add, 0);
    const del = real.reduce((n, f) => n + f.del, 0);
    if (add + del > BULK_LINES) { bulk++; continue; }
    added += add; deleted += del;
    for (const f of real) {
      tally(files, `${c.repo}\0${f.path}`);
      const ext = f.path.match(/\.([a-z0-9]{1,8})$/i)?.[1].toLowerCase();
      if (ext) tally(kinds, ext, f.add + f.del);
    }
  }

  const active = [...byDay.keys()].sort();
  let streak = { days: 0, from: null, to: null };
  for (let i = 0, start = 0; i < active.length; i++) {
    if (i && dayNumber(active[i]) !== dayNumber(active[i - 1]) + 1) start = i;
    if (i - start + 1 > streak.days) streak = { days: i - start + 1, from: active[start], to: active[i] };
  }
  const [busiest] = ranked(byDay);
  const [topFile] = ranked(files);
  const total = commits.length;
  const night = hours.slice(0, 5).reduce((a, b) => a + b, 0);
  const morning = hours.slice(5, 9).reduce((a, b) => a + b, 0);
  const wordList = ranked(words).map(([word, count]) => ({ word, count }));
  const stats = {
    year, total, today, repos: repos.size, days: Object.fromEntries(byDay), activeDays: active.length, from: active[0] ?? null,
    busiest: busiest ? { day: busiest[0], count: busiest[1] } : null,
    streak, hours, night, morning, weekend, latest, added, deleted, bulk,
    ai: { count: ai, percent: percent(ai, total), months, tools: ranked(tools).map(([name, count]) => ({ name, count })) },
    words: wordList, kinds: ranked(kinds).slice(0, 5).map(([ext]) => ext),
    topFile: topFile ? { path: topFile[0].split('\0')[1], count: topFile[1] } : null,
    topRepo: ranked(repos)[0]?.[0] ?? null,
  };
  return { ...stats, type: archetype(stats) };
}

// Rounds, but never lets "almost none" read as 0 or "almost all" read as 100.
export function percent(part, whole) {
  if (!whole || !part) return 0;
  if (part === whole) return 100;
  return Math.min(99, Math.max(1, Math.round((part / whole) * 100)));
}

function archetype(s) {
  const share = (n) => (s.total ? n / s.total : 0);
  const fixes = s.words.filter((w) => ['fix', 'revert', 'oops', 'hack'].includes(w.word)).reduce((n, w) => n + w.count, 0);
  const candidates = [
    [share(s.ai.count) / 0.5, 'The Conductor', 'You point. The agents play.'],
    [share(s.night) / 0.15, 'The Night Shift', 'Your best work happens after midnight.'],
    [share(s.weekend) / 0.3, 'The Weekender', 'Saturday is just a quieter Monday.'],
    [share(s.morning) / 0.25, 'The Early Bird', 'Shipped before standup.'],
    [share(fixes) / 0.35, 'The Firefighter', 'If it breaks, they call you.'],
    [1, 'The Steady Hand', 'No drama. Just commits.'],
  ].sort((a, b) => b[0] - a[0]);
  return { name: candidates[0][1], line: candidates[0][2] };
}

// Everything that could identify an employer or a project is dropped here, before any card is drawn.
export function forSharing(stats, reveal = false) {
  const { topRepo, topFile, ...safe } = stats;
  const ext = topFile?.path.match(/\.([a-z0-9]{1,8})$/i)?.[1].toLowerCase();
  return {
    ...safe,
    topFile: topFile && { count: topFile.count, label: reveal ? topFile.path.split('/').pop() : ext ? `One .${ext} file` : 'One file' },
    topRepo: reveal && topRepo ? topRepo.split('/').pop() : null,
  };
}
