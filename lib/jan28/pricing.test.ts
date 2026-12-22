import assert from 'node:assert/strict';
import { priceState } from './pricing';

function at(iso: string) {
  return priceState(new Date(iso));
}

const early = at('2026-12-14T15:00:00-05:00');
assert.equal(early.status, 'open');
if (early.status === 'open') {
  assert.equal(early.tier, 'early');
  assert.equal(early.dollars, 35);
  assert.equal(early.strikeDoor, true);
  assert.deepEqual(early.next, { dollars: 49, starts: 'Mon Dec 28' });
}

const lastEarly = at('2026-12-27T23:59:59-05:00');
assert.equal(lastEarly.status, 'open');
if (lastEarly.status === 'open') assert.equal(lastEarly.tier, 'early');

const firstMid = at('2026-12-28T00:00:00-05:00');
assert.equal(firstMid.status, 'open');
if (firstMid.status === 'open') {
  assert.equal(firstMid.tier, 'mid');
  assert.equal(firstMid.dollars, 49);
  assert.equal(firstMid.strikeDoor, true);
  assert.deepEqual(firstMid.next, { dollars: 75, starts: 'Mon Jan 11' });
}

const lastMid = at('2027-01-10T23:59:59-05:00');
assert.equal(lastMid.status, 'open');
if (lastMid.status === 'open') assert.equal(lastMid.tier, 'mid');

const firstDoor = at('2027-01-11T00:00:00-05:00');
assert.equal(firstDoor.status, 'open');
if (firstDoor.status === 'open') {
  assert.equal(firstDoor.tier, 'door');
  assert.equal(firstDoor.dollars, 75);
  assert.equal(firstDoor.strikeDoor, false);
  assert.equal(firstDoor.next, null);
}

const duringEvent = at('2027-01-28T19:59:59-05:00');
assert.equal(duringEvent.status, 'open');
if (duringEvent.status === 'open') assert.equal(duringEvent.tier, 'door');

const ended = at('2027-01-28T20:00:00-05:00');
assert.equal(ended.status, 'ended');

console.log('jan28 pricing ok');
