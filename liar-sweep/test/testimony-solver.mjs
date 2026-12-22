import assert from 'node:assert/strict';
import { findSolutions, placements, rooms, suspects, testimonies } from '../testimony/case.mjs';

const people = suspects.map(person => person.id);
const locations = rooms.map(room => room.id);
const arrangements = [...placements(people, locations)];
const solution = { assignment: { yunseo: 'editing', sera: 'storage', minjae: 'screening', haein: 'sound' }, culprit: 'yunseo', room: 'editing' };

assert.equal(arrangements.length, 24);
assert.equal(new Set(arrangements.map(assignment => JSON.stringify(assignment))).size, 24);
for (const assignment of arrangements) {
  assert.deepEqual(Object.keys(assignment).sort(), [...people].sort());
  assert.deepEqual(Object.values(assignment).sort(), [...locations].sort());
}

const { yunseo, sera, minjae, haein } = Object.fromEntries(testimonies.map(claim => [claim.speaker, claim]));
assert.equal(yunseo.room, sera.room);
assert.notEqual(yunseo.subject, sera.subject);
assert.equal(yunseo.subject, minjae.subject);
assert.notEqual(yunseo.room, minjae.room);
assert.equal(haein.subject, yunseo.speaker);

const counts = [0, 0, 0, 0, 0];
const independentSolutions = [];
for (const yunseoRoom of locations) {
  for (const seraRoom of locations.filter(room => room !== yunseoRoom)) {
    for (const minjaeRoom of locations.filter(room => room !== yunseoRoom && room !== seraRoom)) {
      const haeinRoom = locations.find(room => ![yunseoRoom, seraRoom, minjaeRoom].includes(room));
      const truths = [seraRoom === 'sound', haeinRoom === 'sound', seraRoom === 'storage', yunseoRoom === 'editing'];
      const lies = truths.filter(truth => !truth).length;
      counts[lies] += 1;
      if (lies === 1) {
        const assignment = { yunseo: yunseoRoom, sera: seraRoom, minjae: minjaeRoom, haein: haeinRoom };
        const culprit = people[truths.indexOf(false)];
        independentSolutions.push({ assignment, culprit, room: assignment[culprit] });
      }
    }
  }
}
assert.deepEqual(independentSolutions, [solution]);
assert.deepEqual(findSolutions(), independentSolutions);
console.log(JSON.stringify({ checked: arrangements.length, countByNumberOfLies: counts, solutions: independentSolutions }));
