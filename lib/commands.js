// The console's commands. Pure: run() takes a line and returns what to print
// plus an optional action for the UI to perform. Facts come from content.js.

import { PERSON, PROJECTS, EXPERIENCE, EXPERIENCE_GROUPS, ABOUT, WALL, NAV, PUBLICATION, BIBTEX, SCREEN_ORDER } from './content.js';
import { SHORTCUTS, keyLabel } from './shortcuts.js';

const SECTIONS = {
  home: '#hero', '~': '#hero', hero: '#hero',
  desk: '#desk', work: '#desk',
  research: '#research',
  photography: '#photography', photos: '#photography',
  contact: '#contact',
  societies: '#people', people: '#people',
};
// Monitor-backed names go to the desk and then to that monitor.
const MONITORS = { experience: 0, 'experience.log': 0, projects: 1, 'projects/': 1, about: 2, 'about.md': 2 };

const toolkit = ABOUT.find((a) => a.id === 'toolkit');
const trophies = ABOUT.find((a) => a.id === 'trophies');

const links = {
  github: PERSON.links.github,
  linkedin: PERSON.links.linkedin,
  cubepalm: PERSON.links.cubepalm,
  orcid: PERSON.links.orcid,
  mail: `mailto:${PERSON.email}`,
  resume: PERSON.resume,
};
PROJECTS.forEach((p) => {
  const src = p.links.find((l) => l.label === 'Source') ?? p.links[0];
  if (src && !links[p.id]) links[p.id] = src.href;
});

const t = (s, k = 'text') => ({ s, k });
const pad = (s, n) => s + ' '.repeat(Math.max(1, n - s.length));

// Every command, with what it does, so nobody has to guess. help prints all of it.
export const HELP = [
  ['Get around', [
    ['help', 'this list'],
    ['ls', 'what is on this site'],
    ['cd <place>', 'go there: experience, projects, about, research, societies, photos, contact, work'],
    ['pwd', 'where you are'],
    ['search <words>', 'find anything on the site (or just type the words)'],
    ['open <name>', 'open github, linkedin, cubepalm, mail, or a project by name'],
    ['history', 'what you have typed so far'],
    ['keys', 'the keyboard shortcuts (or press ? outside the console)'],
    ['theme <light|dark|system>', 'change the look (system follows your device)'],
    ['clear', 'wipe the screen (or Ctrl + L)'],
    ['exit', 'close the console (or Esc)'],
  ]],
  ['About Jay', [
    ['whoami', 'the short version (whoami --long for the rest)'],
    ['timeline', 'what I did when, newest first'],
    ['about', 'what I do, in two lines'],
    ['experience', 'internships and the societies I led'],
    ['projects', `${PROJECTS.length} projects, one line each`],
    ['skills', 'the toolkit'],
    ['awards', 'the trophy shelf'],
    ['cat <file>', 'read about.md, experience.log, paper.bib, resume.pdf or projects/<name>.md'],
    ['resume', 'open my resume (PDF)'],
    ['email', 'my address'],
  ]],
  ['Just for fun', [
    ['neofetch', 'me, as a system summary'],
    ['git log', 'my timeline, as commits'],
    ['gh', 'what I pushed to GitHub lately, live'],
    ['scramble', 'a fair 20-move Rubik’s Cube scramble'],
    ['cube', 'a cubing fact'],
    ['photo', 'one of my photographs, at random'],
    ['ascii', 'one of my photographs, drawn in letters'],
    ['timer', 'a cubing timer, with a scramble'],
    ['ping', 'test the connection to me'],
    ['ggmu', 'for United'],
    ['hala madrid', 'for Madrid'],
    ['united', 'a Manchester United fact'],
    ['coffee', 'what is in the mug'],
    ['sudo hire jay', 'opens an email to me'],
    ['date', 'today, here'],
    ['echo <text>', 'says it back'],
    ['42', 'the answer'],
  ]],
];

export const COMMANDS = [
  'help', 'ls', 'cd', 'projects', 'experience', 'skills', 'awards', 'open', 'whoami', 'email', 'clear', 'exit',
  'about', 'contact', 'history', 'cat', 'pwd', 'hello', 'coffee', 'rm', 'vim',
  'neofetch', 'git', 'scramble', 'photo', 'ping', 'ggmu', 'hala', 'chai', 'sudo', '42', 'date', 'echo', 'clubs',
  'cube', 'united', 'resume', 'cv', 'gh', 'search', 'find', 'timeline', 'ascii', 'timer', 'keys', 'theme',
];
export const ARGS = {
  cd: [...Object.keys(SECTIONS), ...Object.keys(MONITORS), 'work'].filter((k) => k !== '~'),
  open: Object.keys(links),
  git: ['log'],
  whoami: ['--long'],
  theme: ['light', 'dark', 'system'],
  hala: ['madrid'],
  sudo: ['hire'],
  cat: ['about.md', 'experience.log', 'paper.bib', 'resume.pdf', ...PROJECTS.map((p) => `projects/${p.id}.md`)],
};

// A WCA-style scramble: no face twice in a row, no A-B-A on the same axis.
const FACES = ['R', 'L', 'U', 'D', 'F', 'B'];
const AXIS = { R: 0, L: 0, U: 1, D: 1, F: 2, B: 2 };
export function scramble(n = 20, rand = Math.random) {
  const out = [];
  while (out.length < n) {
    const f = FACES[Math.floor(rand() * 6)];
    const a = out[out.length - 1], b = out[out.length - 2];
    if (a && a[0] === f) continue;
    if (a && b && AXIS[a[0]] === AXIS[f] && b[0] === f) continue;
    out.push(f + ['', "'", '2'][Math.floor(rand() * 3)]);
  }
  return out.join(' ');
}

function distance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
  }
  return d[a.length][b.length];
}
export function suggest(word) {
  let best = null, score = 3;
  COMMANDS.forEach((c) => { const s = distance(word, c); if (s < score) { score = s; best = c; } });
  return best;
}

// Tab completion: the completed line plus the options when it is ambiguous.
export function complete(line) {
  const parts = line.replace(/^\s+/, '').split(/\s+/);
  const pool = parts.length > 1 ? ARGS[parts[0].toLowerCase()] ?? [] : COMMANDS;
  const last = parts[parts.length - 1].toLowerCase();
  const hits = [...new Set(pool)].filter((c) => c.startsWith(last));
  if (hits.length !== 1) return { line, options: hits.length > 1 ? hits : [] };
  parts[parts.length - 1] = hits[0];
  return { line: parts.join(' ') + ' ', options: [] };
}

// The timeline as commits, newest first. Dates are the starts in content.js.
const LOG = [
  ['2026-09', 'feat: CubePalm, a Rubik’s Cube you solve with your fingers'],
  ['2026-06', 'research: an LLM proposes, solvers decide (39/39 certified)'],
  ['2026-03', 'award: 2nd Runner-Up at DJS Sanshodhan'],
  ['2026-02', 'hack: async robust federated learning, third place at DevHacks'],
  ['2026-01', 'feat: LoRa flood buoy at IIT Bombay, 504/504 tampering rejected'],
  ['2026-01', 'award: S4DS named Chapter of the Year'],
  ['2025-11', 'hack: Project Aegis at Mumbai Hacks'],
  ['2025-08', 'lead: Chairperson, DJS S4DS'],
  ['2025-06', 'job: full-stack intern at Realatte, 9+ client sites'],
  ['2025-02', 'lead: Vice President, DJS MUNSOC'],
  ['2025-01', 'award: winner, Impact Metrics at IIT BHU'],
];
// GitHub's public events, summarised per repository. The feed no longer
// carries commit messages, so it says only what it knows: where and when.
const ago = (ms) => {
  const m = Math.max(1, Math.round(ms / 60000));
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 48) return `${h} ${h === 1 ? 'hour' : 'hours'} ago`;
  return `${Math.round(h / 24)} days ago`;
};
export const GH_USER = PERSON.links.github.split('/').pop();
export function ghSummary(events, now = Date.now()) {
  const pushes = (Array.isArray(events) ? events : []).filter((e) => e.type === 'PushEvent');
  if (!pushes.length) return [t('No public pushes in my recent GitHub activity.', 'dim')];
  const repos = new Map();
  for (const e of pushes) {
    const name = e.repo.name.split('/').pop();
    const r = repos.get(name) ?? { n: 0, last: 0 };
    r.n += 1;
    r.last = Math.max(r.last, Date.parse(e.created_at));
    repos.set(name, r);
  }
  return [
    t('Public pushes in my recent GitHub activity', 'accent'),
    ...[...repos].sort((a, b) => b[1].last - a[1].last).map(([name, r]) =>
      t(`  ${pad(name, 20)}${pad(`${r.n} ${r.n === 1 ? 'push' : 'pushes'}`, 12)}latest ${ago(now - r.last)}`)),
    t(`open github for the rest.`, 'dim'),
  ];
}

// Everything a visitor might look for, so the console doubles as the site's
// search. Each hit carries the action a click (or Enter on it) performs.
const toolkitItems = toolkit.groups.flatMap((g) => g.items);
const INDEX = [
  ...PROJECTS.map((p) => ({ label: p.name, hint: 'write-up', text: [p.name, p.id, p.tagline, p.kind, ...p.stack].join(' '), action: { type: 'page', url: `/work/${p.id}` } })),
  ...EXPERIENCE.map((e) => ({ label: `${e.org}, ${e.role}`, hint: 'experience', text: [e.org, e.role, e.kind, e.unit, e.summary].join(' '), action: { type: 'monitor', index: SCREEN_ORDER.indexOf('experience') } })),
  { label: PUBLICATION.title, hint: 'paper', text: `${PUBLICATION.title} paper publication journal research citation bibtex`, action: { type: 'scroll', hash: '#research' } },
  ...NAV.map((n) => ({ label: n.label, hint: 'section', text: n.label, action: { type: 'scroll', hash: n.href } })),
  { label: 'Write-ups', hint: 'page', text: 'write-ups work case studies projects', action: { type: 'page', url: '/work' } },
  { label: 'Resume (PDF)', hint: 'file', text: 'resume cv pdf', action: { type: 'open', url: PERSON.resume } },
  { label: 'Toolkit', hint: 'skills', text: `skills toolkit stack ${toolkitItems.join(' ')}`, action: { type: 'run', line: 'skills' } },
  ...HELP.flatMap(([, list]) => list.map(([c, d]) => ({ label: c, hint: 'command', text: `${c} ${d}`, action: { type: 'run', line: c.split(' <')[0] } }))),
];
export function search(query, max = 6) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return INDEX
    .map((it) => {
      const text = it.text.toLowerCase(), label = it.label.toLowerCase();
      if (!words.every((w) => text.includes(w))) return null;
      // Matches in the name rank first, then whole words, then anything.
      const score = words.reduce((n, w) => n + (label.includes(w) ? 3 : 0) + (new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(text) ? 1 : 0), 0);
      return { ...it, score };
    })
    .filter(Boolean)
    .sort((a, b) => b.score - a.score)
    .slice(0, max);
}
const cut = (s) => (s.length > 52 ? `${s.slice(0, 51)}…` : s);
const results = (hits) => {
  const w = Math.max(...hits.map((h) => cut(h.label).length)) + 4;
  return hits.map((h) => ({ s: `  ${pad(cut(h.label), w)}${h.hint}`, k: 'link', action: h.action }));
};

const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const month = (ym) => `${MONTHS[Number(ym.slice(5, 7)) - 1]} ${ym.slice(0, 4)}`;

const hash = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7).toString(16).padStart(8, '0').slice(0, 7);

export function run(raw, env = {}) {
  const line = raw.trim();
  if (!line) return { lines: [] };
  const [cmdRaw, ...rest] = line.split(/\s+/);
  const cmd = cmdRaw.toLowerCase();
  const arg = rest.join(' ').toLowerCase();

  switch (cmd) {
    case 'help':
      return { lines: [
        ...HELP.flatMap(([group, list], g) => [
          ...(g ? [t('')] : []),
          t(group, 'accent'),
          ...list.map(([c, d]) => t(`  ${pad(c, 16)}${d}`)),
        ]),
        t(''),
        t('Tab completes a command. Up and down walk through what you typed.', 'dim'),
      ] };

    case 'theme':
      if (['light', 'dark', 'system'].includes(arg)) {
        return { lines: [t(arg === 'system' ? 'Following your device again.' : `The ${arg} theme it is. The console stays dark.`, 'ok')], action: { type: 'theme', value: arg } };
      }
      return { lines: [t(`theme light, theme dark, or theme system (now ${env.theme ?? 'dark'}).`)] };

    case 'keys':
      return { lines: [
        ...SHORTCUTS.flatMap(([group, list], g) => [
          ...(g ? [t('')] : []),
          t(group, 'accent'),
          ...list.map(([keys, what]) => t(`  ${pad(keys.map((k) => keyLabel(k, env.mac)).join(' '), 16)}${what}`)),
        ]),
      ] };

    case 'cube':
    case 'united': {
      const facts = WALL[cmd === 'cube' ? 'cube' : 'united'].facts;
      const f = facts[Math.floor((env.rand ?? Math.random)() * facts.length)];
      return { lines: [t(f, cmd === 'cube' ? 'gold' : 'red'), t(`Run ${cmd} again for another.`, 'dim')] };
    }

    case 'ls':
      if (arg.replace(/\/$/, '') === 'projects') return { lines: [
        t(`  ${PROJECTS.map((p) => `${p.id}.md`).join('   ')}`, 'accent'),
        t('cat projects/<name>.md for the write-up.', 'dim'),
      ] };
      return { lines: [
        t('experience.log   projects/   about.md      on the desk monitors', 'accent'),
        t('research/        societies/  photos/       contact/      work/'),
        t('paper.bib        resume.pdf'),
        t('cd <name> to go there.', 'dim'),
      ] };

    case 'pwd':
      return { lines: [t('/home/jay/portfolio')] };

    case 'cd': {
      if (!arg || arg === '~' || arg === '/') return { lines: [t('Back to the top.', 'dim')], action: { type: 'scroll', hash: '#hero' } };
      if (arg.replace(/\/$/, '') === 'work') return { lines: [t('Opening the write-ups.', 'dim')], action: { type: 'page', url: '/work' } };
      if (arg in MONITORS) return { lines: [t(`Sitting down at ${arg.replace(/[/.].*$/, '')}.`, 'dim')], action: { type: 'monitor', index: MONITORS[arg] } };
      const place = arg.replace(/\/$/, ''); // ls prints them as folders
      if (place in SECTIONS) return { lines: [t(`Going to ${place}.`, 'dim')], action: { type: 'scroll', hash: SECTIONS[place] } };
      return { lines: [t(`cd: no such place: ${arg}. Try ls.`, 'err')] };
    }

    case 'projects':
      return { lines: [
        ...PROJECTS.map((p) => t(`  ${pad(p.id, 11)}${p.tagline}`)),
        t('cat projects/<name>.md for the write-up, open <name> for the code.', 'dim'),
      ] };

    case 'experience':
      return { lines: EXPERIENCE_GROUPS.flatMap((g, k) => [
        ...(k ? [t('')] : []),
        t(g.label, 'accent'),
        ...EXPERIENCE.filter((e) => e.group === g.id).map((e) => t(`  ${pad(e.org, 19)}${pad(e.role, 32)}${e.period}`)),
      ]) };

    case 'skills':
      return { lines: toolkit.groups.flatMap((g) => [t(g.name, 'accent'), t(`  ${g.items.join(', ')}`)]) };

    case 'awards':
      return { lines: trophies.awards.map((a) => t(`  ${pad(a.place, 21)}${a.event}`)) };

    case 'whoami':
      if (arg === '--long' || arg === '-l') return { lines: [
        t(PERSON.name, 'accent'), t(PERSON.role), t(PERSON.location, 'dim'), t(''),
        t(PERSON.intro), t(''),
        t(PERSON.openTo, 'ok'), t(`${PERSON.email}. ${PERSON.replies}`),
        t(`Elsewhere: ${Object.keys(links).filter((k) => PERSON.links[k]).join(', ')}. open <name> to go.`, 'dim'),
      ] };
      return { lines: [t(PERSON.name, 'accent'), t(PERSON.role), t(PERSON.location, 'dim'), t('whoami --long for the rest.', 'dim')] };

    case 'timeline':
      return { lines: [
        ...LOG.map(([d, m]) => t(`  ${pad(month(d), 11)}${m.replace(/^\w+: (.)/, (_, c) => c.toUpperCase())}`)),
        t('git log shows the same, as commits.', 'dim'),
      ] };

    case 'search':
    case 'find': {
      if (!arg) return { lines: [t('search <words>, for example: search federated, search react, search paper.', 'dim')] };
      const hits = search(arg);
      if (!hits.length) return { lines: [t(`Nothing on the site matches ${arg}. Try fewer words.`, 'err')] };
      return { lines: [t(`Found ${hits.length === 1 ? 'one match' : `${hits.length} matches`}. Click one, or Tab to it and press Enter.`, 'dim'), ...results(hits)] };
    }

    case 'ascii': {
      const list = (env.photos ?? []).filter((p) => p.title);
      if (!list.length) return { lines: [t('No photographs to draw right now.', 'err')] };
      const p = list[Math.floor((env.rand ?? Math.random)() * list.length)];
      return { lines: [t(`${p.title}, ${p.place}, drawing...`, 'dim')], action: { type: 'ascii', photo: p } };
    }

    case 'timer':
      return { lines: [
        t(scramble(), 'accent'),
        t('Scramble a cube with that. Space starts the clock, space stops it, Esc puts it away.', 'dim'),
      ], action: { type: 'timer' } };

    case 'about':
      return { lines: [t(PERSON.intro), t(`The question I keep coming back to: ${PERSON.question}`, 'dim')] };

    case 'cat':
      if (arg === 'resume.pdf' || arg === 'resume') return run('resume');
      if (arg === 'about.md') return run('about');
      if (arg === 'experience.log') return run('experience');
      if (arg === 'paper.bib') return { lines: [...BIBTEX.split('\n').map((l) => t(l, 'accent')), t('Copied to your clipboard as well.', 'dim')], action: { type: 'copy', text: BIBTEX } };
      {
        const p = PROJECTS.find((q) => `projects/${q.id}.md` === arg || `${q.id}.md` === arg);
        if (p) return { lines: [t(`Opening the ${p.name} write-up.`, 'dim')], action: { type: 'page', url: `/work/${p.id}` } };
      }
      return { lines: [t(`cat: ${arg || 'nothing'}: no such file`, 'err')] };

    case 'resume':
    case 'cv':
      return { lines: [t('Opening resume.pdf in a new tab.', 'dim')], action: { type: 'open', url: PERSON.resume } };

    case 'email':
    case 'contact':
      return { lines: [t(PERSON.email, 'accent'), t('open mail to write one now.', 'dim')] };

    case 'open': {
      const url = links[arg];
      if (!url) return { lines: [t(`open: what is ${arg || 'that'}? Try ${Object.keys(links).join(', ')}.`, 'err')] };
      return { lines: [t(`Opening ${arg}.`, 'dim')], action: { type: 'open', url } };
    }

    case 'history':
      return { lines: (env.history ?? []).map((h, i) => t(`  ${String(i + 1).padStart(3)}  ${h}`)) };

    case 'clear':
      return { lines: [], action: { type: 'clear' } };

    case 'exit':
    case 'quit':
      return { lines: [], action: { type: 'close' } };

    // ─── the fun ones ───────────────────────────────────────────────────────
    case 'hello':
    case 'hi':
      return { lines: [t('Hi. Glad you found the console. help shows you around.')] };

    case 'neofetch':
      // Plain ASCII only: block glyphs fall back to a wider font and break the columns.
      return { lines: [
        t('     _  ____     jay@guri', 'accent'),
        t('    | |/ ___|    --------', 'accent'),
        t(' _  | | |  _     Role       Full-stack developer, research intern', 'text'),
        t('| |_| | |_| |    Location   Mumbai, India', 'text'),
        t(' \\___/ \\____|    Stack      Next.js, React, three.js, FastAPI', 'text'),
        t('                 CGPA       9.51 / 10', 'text'),
        t('                 Cubes      50+ kinds', 'text'),
        t('                 Clubs      Manchester United, Real Madrid', 'text'),
        t('                 Question   How do we know when a machine is right?', 'text'),
      ] };

    case 'git':
      if (arg !== 'log') return { lines: [t('git: only git log works here. It is my timeline.', 'err')] };
      return { lines: LOG.flatMap(([d, m]) => [t(`commit ${hash(m)}  ${d}`, 'gold'), t(`    ${m}`)]) };

    case 'gh':
      return { lines: [t('Asking GitHub...', 'dim')], action: { type: 'github' } };

    case 'scramble':
      return { lines: [t(scramble(), 'accent'), t('A fair 20-move scramble. CubePalm’s solver finds a route in about 29 ms.', 'dim')] };

    case 'photo': {
      const list = env.photos ?? [];
      if (!list.length) return { lines: [t('The photos are further down.')], action: { type: 'scroll', hash: '#photography' } };
      const p = list[Math.floor((env.rand ?? Math.random)() * list.length)];
      const ex = p.exif ? `${p.exif.focalLength}mm, f/${p.exif.aperture}, ${p.exif.shutter}, ISO ${p.exif.iso}` : '';
      return { lines: [t(p.title, 'accent'), t(`${p.place}${ex ? `. ${ex}` : ''}`), t('Taking you to the photos.', 'dim')], action: { type: 'scroll', hash: '#photography' } };
    }

    case 'ping':
      return { lines: [t('PING jay (127.0.0.1): 56 data bytes'), t('64 bytes from jay: time=29 ms', 'accent'), t('About as long as CubePalm’s solver takes to find a route.', 'dim')] };

    case 'ggmu':
      return { lines: [t('Glory Glory Man United.', 'red'), t('The devil on the wall above the desk agrees.', 'dim')] };

    case 'hala':
      if (arg === 'madrid') return { lines: [t('¡Hala Madrid y nada más!', 'gold'), t('The other half of my weekends.', 'dim')] };
      return { lines: [t('hala... madrid?', 'dim')] };

    case 'clubs':
      return { lines: [t('Manchester United and Real Madrid. Try ggmu or hala madrid.')] };

    case 'chai':
      return { lines: [t('This is a coffee desk. Black coffee or a white Monster, nothing else.')] };
    case 'coffee':
      return { lines: [t('Black, no sugar.'), t('That is the mug on the desk, still steaming.', 'dim')] };

    case 'sudo':
      if (/hire/.test(arg)) return { lines: [t('Permission granted.', 'ok'), t('Opening an email to me. Thanks for asking.', 'dim')], action: { type: 'open', url: `mailto:${PERSON.email}?subject=Let%27s%20work%20together` } };
      return { lines: [t('jay is not in the sudoers file. This incident will be reported.', 'err'), t('Try sudo hire jay.', 'dim')] };

    case 'rm':
      return { lines: [t('Nice try. The desk stays.', 'err')] };

    case 'vim':
    case 'emacs':
    case 'nano':
      return { lines: [t(`Opening ${cmd}... you are now trapped forever.`), t('Kidding. exit or Esc gets you out.', 'dim')] };

    case '42':
      return { lines: [t('That is the answer.'), t(`Still working on the question: ${PERSON.question}`, 'dim')] };

    case 'date':
      return { lines: [t(new Date().toString())] };

    case 'echo':
      return { lines: [t(rest.join(' '))] };

    default: {
      // Not a command: treat the whole line as a search of the site.
      const hits = search(line);
      if (hits.length) return { lines: [t(`No command called ${cmdRaw}, but the site has:`, 'dim'), ...results(hits)] };
      const s = suggest(cmd);
      return { lines: [t(`command not found: ${cmdRaw}${s ? `. Did you mean ${s}?` : '. Type help.'}`, 'err')] };
    }
  }
}
