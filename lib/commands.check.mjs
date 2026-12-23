// Self-check for the console commands: node lib/commands.check.mjs
import assert from 'node:assert/strict';
import { run, complete, ghSummary, scramble, suggest, search, COMMANDS } from './commands.js';
import { PROJECTS } from './content.js';

// Every listed command answers with something (or an action), never throws.
for (const c of COMMANDS) {
  const r = run(c, { history: ['ls'], photos: [] });
  assert.ok(r.lines.length || r.action, `no output for ${c}`);
}
assert.equal(run('cd projects').action.type, 'monitor');
assert.equal(run('cd research').action.hash, '#research');
// Every place the help names can be gone to.
const places = run('help').lines.find((l) => l.s.includes('cd <place>')).s.split('go there: ')[1].split(', ');
for (const p of places) assert.ok(run(`cd ${p}`).action, `help offers cd ${p}, which fails`);
for (const p of ['societies', 'people']) assert.equal(run(`cd ${p}`).action.hash, '#people', p);
assert.match(run('help').lines.map((l) => l.s).join(' '), new RegExp(`${PROJECTS.length} projects, one line each`));
assert.equal(run('open github').action.url, 'https://github.com/JayGuri');
assert.equal(run('sudo hire jay').action.type, 'open');
assert.match(run('hala madrid').lines[0].s, /Hala Madrid/);
assert.match(run('lss').lines[0].s, /Did you mean ls/);
assert.equal(complete('neo').line, 'neofetch ');
assert.equal(complete('cd res').line, 'cd research ');
assert.deepEqual(complete('c').options.sort(), ['cat', 'cd', 'chai', 'clear', 'clubs', 'coffee', 'contact', 'cube', 'cv'].sort());
// The resume opens as a file, from three spellings.
for (const c of ['resume', 'cv', 'cat resume.pdf', 'open resume']) assert.equal(run(c).action?.url, '/Jay_Guri_Resume.pdf', c);
for (const c of ['cat projects/hunger.md', 'cat hunger.md']) assert.deepEqual(run(c).action, { type: 'page', url: '/work/hunger' }, c);
assert.match(run('cat projects/nope.md').lines[0].s, /no such file/);
assert.equal(run('open orcid').action?.url, 'https://orcid.org/0009-0000-2099-4311');
for (const c of ['cd work', 'cd work/']) assert.deepEqual(run(c).action, { type: 'page', url: '/work' }, c);
assert.match(run('ls projects/').lines[0].s, /cubepalm\.md/);
// Search: the command, and any line that is not a command.
assert.equal(search('federated')[0].hint, 'write-up');
assert.equal(search('cubepalm')[0].label, 'CubePalm');
assert.deepEqual(search('CubePalm')[0].action, { type: 'page', url: '/work/cubepalm' });
assert.equal(search('nothing-like-this').length, 0);
assert.equal(run('search react').lines.filter((l) => l.k === 'link').length > 0, true);
assert.match(run('federated learning').lines[0].s, /No command called federated/);
assert.equal(run('federated learning').lines[1].k, 'link');
assert.match(run('xyzzy').lines[0].s, /command not found/);
assert.equal(run('search skills').lines.some((l) => l.action?.type === 'run'), true);
// The rest of the new commands.
assert.ok(run('whoami --long').lines.length > run('whoami').lines.length);
assert.match(run('cat paper.bib').lines[0].s, /^@article\{/);
assert.equal(run('cat paper.bib').action.type, 'copy');
assert.match(run('timeline').lines[0].s, /^  [A-Z][a-z]{2} \d{4} +[A-Z0-9]/);
assert.equal(run('ascii', { photos: [{ title: 'T', place: 'P' }] }).action.type, 'ascii');
assert.equal(run('ascii').lines[0].k, 'err');
assert.equal(run('timer').action.type, 'timer');
assert.ok(complete('cat projects/hu').line === 'cat projects/hunger.md ');
// gh: pushes grouped per repo, newest first, with a relative time.
{
  const now = Date.parse('2026-12-07T00:00:00Z');
  const ev = [
    { type: 'PushEvent', repo: { name: 'JayGuri/guridev' }, created_at: '2026-12-06T22:00:00Z' },
    { type: 'PushEvent', repo: { name: 'JayGuri/guridev' }, created_at: '2026-12-05T00:00:00Z' },
    { type: 'CreateEvent', repo: { name: 'JayGuri/other' }, created_at: '2026-12-06T23:00:00Z' },
    { type: 'PushEvent', repo: { name: 'JayGuri/cubepalm' }, created_at: '2026-12-01T00:00:00Z' },
  ];
  const out = ghSummary(ev, now).map((l) => l.s);
  assert.match(out[1], /guridev\s+2 pushes\s+latest 2 hours ago/);
  assert.match(out[2], /cubepalm\s+1 push\s+latest 6 days ago/);
  assert.equal(out.length, 4);
  assert.match(ghSummary([], now)[0].s, /No public pushes/);
  assert.equal(run('gh').action.type, 'github');
}
// help lists every command it names, and every named command runs.
const helpText = run('help').lines.map((l) => l.s).join('\n');
for (const c of ['neofetch', 'git log', 'scramble', 'cube', 'united', 'sudo hire jay', 'cd <place>']) assert.ok(helpText.includes(c), `help is missing ${c}`);
assert.match(run('experience').lines[0].s, /Internships/);
assert.equal(suggest('qqqqqq'), null);

// Scrambles: 20 moves, no face twice in a row, no same-axis sandwich.
const AX = { R: 0, L: 0, U: 1, D: 1, F: 2, B: 2 };
for (let k = 0; k < 200; k++) {
  const m = scramble().split(' ');
  assert.equal(m.length, 20);
  m.forEach((x, i) => {
    if (i > 0) assert.notEqual(x[0], m[i - 1][0]);
    if (i > 1 && AX[x[0]] === AX[m[i - 1][0]]) assert.notEqual(x[0], m[i - 2][0]);
  });
}
console.log('commands ok');
assert.ok(run('keys', { mac: true }).lines.some((l) => l.s.includes('⌘ K')));
assert.ok(run('keys').lines.some((l) => l.s.includes('Ctrl K')));
assert.equal(run('theme light').action.value, 'light');
assert.equal(run('theme system').action.value, 'system');
assert.equal(run('theme').action, undefined);
