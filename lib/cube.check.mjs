// The cube turns like a cube: known orders, and a scramble its route undoes.
import assert from 'node:assert/strict';
import { scramble } from './commands.js';
import { solved, parse, turn, route, isSolved } from './cube.js';

const run = (text, times = 1) => { let s = solved(); for (let i = 0; i < times; i++) s = parse(text).reduce(turn, s); return s; };
assert.ok(isSolved(solved()));
assert.ok(!isSolved(run('R')));
assert.ok(isSolved(run("R U2 F' F U2 R'")));
// Orders every cuber knows: the sexy move is back after 6, R U after 105, and not before.
assert.ok(isSolved(run("R U R' U'", 6)) && !isSolved(run("R U R' U'", 3)));
assert.ok(isSolved(run('R U', 105)) && !isSolved(run('R U', 35)));
for (let i = 0; i < 20; i++) {
  const { states, moves } = route(scramble(20));
  assert.equal(states.length, 21); assert.equal(moves.length, 20);
  assert.ok(!isSolved(states[0]) && isSolved(states[20]));
}
console.log('cube ok');
