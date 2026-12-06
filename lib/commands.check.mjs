// Self-check for the console commands: node lib/commands.check.mjs
import assert from 'node:assert/strict';
import { run, complete, scramble, suggest, COMMANDS } from './commands.js';

// Every listed command answers with something (or an action), never throws.
for (const c of COMMANDS) {
  const r = run(c, { history: ['ls'], photos: [] });
  assert.ok(r.lines.length || r.action, `no output for ${c}`);
}
assert.equal(run('cd projects').action.type, 'monitor');
assert.equal(run('cd research').action.hash, '#research');
assert.equal(run('open github').action.url, 'https://github.com/JayGuri');
assert.equal(run('sudo hire jay').action.type, 'open');
assert.match(run('hala madrid').lines[0].s, /Hala Madrid/);
assert.match(run('lss').lines[0].s, /Did you mean ls/);
assert.equal(complete('neo').line, 'neofetch ');
assert.equal(complete('cd res').line, 'cd research ');
assert.deepEqual(complete('c').options.sort(), ['cat', 'cd', 'chai', 'clear', 'clubs', 'coffee', 'contact', 'cube', 'cv'].sort());
// The resume opens as a file, from three spellings.
for (const c of ['resume', 'cv', 'cat resume.pdf', 'open resume']) assert.equal(run(c).action?.url, '/Jay_Guri_Resume.pdf', c);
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
