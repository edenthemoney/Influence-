import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  acceptSecret,
  approve,
  createInvite,
  createPair,
  emptyState,
  postUpdate,
  release,
  respond,
  saveJob,
  seedPreview,
  talentFeed,
} from './logic';

const now = new Date('2026-12-14T18:00:00Z');

describe('talent board', () => {
  it('hides address and brief until a talent is approved', () => {
    const state = seedPreview(emptyState(), now);
    const feed = talentFeed(state, 'sample-talent-1');
    const model = feed.open.find((job) => job.role === 'Model');
    const booked = feed.bookings.find((job) => job.role === 'Dancer');
    assert.ok(model);
    assert.equal(model.address, undefined);
    assert.equal(model.brief, undefined);
    assert.equal(model.area, 'Wynwood');
    assert.ok(booked);
    assert.equal(booked.address, '100 Sample Street, Miami, FL');
    assert.equal(booked.brief, 'Sample brief. This is not a real booking.');
    assert.ok(booked.updates && booked.updates.length === 1);
    assert.equal(model.updates, undefined);
  });

  it('blocks a second booking on the same date and fills the last slot', () => {
    const state = seedPreview(emptyState(), now);
    const host = state.jobs.find((job) => job.role === 'Host');
    const model = state.jobs.find((job) => job.role === 'Model');
    assert.ok(host && model);
    const blocked = approve(state, host.id, 'sample-talent-1', now.toISOString());
    assert.equal(blocked.ok, false);
    if (!blocked.ok) assert.match(blocked.error, /Dancer/);
    const booked = approve(state, model.id, 'sample-talent-2', now.toISOString());
    assert.equal(booked.ok, true);
    if (booked.ok) {
      assert.equal(booked.value.filled, true);
      assert.equal(booked.value.job.status, 'filled');
      const again = approve(booked.state, model.id, 'sample-talent-1', now.toISOString());
      assert.equal(again.ok, false);
    }
  });

  it('lets talent switch available, claim, and not available while the job is open', () => {
    const state = seedPreview(emptyState(), now);
    const model = state.jobs.find((job) => job.role === 'Model');
    assert.ok(model);
    const available = respond(state, 'sample-talent-1', model.id, 'available', now.toISOString());
    assert.equal(available.ok, true);
    if (!available.ok) return;
    const claimed = respond(available.state, 'sample-talent-1', model.id, 'claimed', now.toISOString());
    assert.equal(claimed.ok, true);
    if (!claimed.ok) return;
    assert.equal(claimed.value.job.responses['sample-talent-1'].status, 'claimed');
    const no = respond(claimed.state, 'sample-talent-1', model.id, 'unavailable', now.toISOString());
    assert.equal(no.ok, true);
    const dancer = state.jobs.find((job) => job.role === 'Dancer');
    assert.ok(dancer);
    const closed = respond(state, 'sample-talent-2', dancer.id, 'available', now.toISOString());
    assert.equal(closed.ok, false);
  });

  it('reopens a filled job when a booking is released', () => {
    const state = seedPreview(emptyState(), now);
    const dancer = state.jobs.find((job) => job.role === 'Dancer');
    assert.ok(dancer);
    const released = release(state, dancer.id, 'sample-talent-1');
    assert.equal(released.ok, true);
    if (released.ok) assert.equal(released.value.job.status, 'open');
  });

  it('only people on the job can post an update', () => {
    const state = seedPreview(emptyState(), now);
    const host = state.jobs.find((job) => job.role === 'Host');
    assert.ok(host);
    const outsider = postUpdate(state, { id: 'sample-talent-2', name: 'Sample' }, host.id, 'Running late', now.toISOString());
    assert.equal(outsider.ok, false);
    const insider = postUpdate(state, { id: 'sample-talent-1', name: 'Sample' }, host.id, 'I can do 8pm', now.toISOString());
    assert.equal(insider.ok, true);
    if (insider.ok) {
      const feed = talentFeed(insider.state, 'sample-talent-1');
      const view = feed.open.find((job) => job.id === host.id);
      assert.equal(view?.updates?.[0].body, 'I can do 8pm');
      const hidden = talentFeed(insider.state, 'sample-talent-2').open.find((job) => job.id === host.id);
      assert.equal(hidden?.updates, undefined);
    }
  });

  it('issues a single-use invite and a home-screen code', () => {
    let state = emptyState();
    const created = createInvite(state, { name: 'Ava', email: 'ava@example.com', instagram: '@ava' }, now);
    assert.equal(created.ok, true);
    if (!created.ok) return;
    state = created.state;
    const first = acceptSecret(state, created.value.code, now);
    assert.equal(first.ok, true);
    if (!first.ok) return;
    const second = acceptSecret(first.state, created.value.code, now);
    assert.equal(second.ok, false);
    const pair = createPair(first.state, created.value.talent.id, now);
    assert.equal(pair.ok, true);
    if (!pair.ok) return;
    const signed = acceptSecret(pair.state, pair.value.code, now);
    assert.equal(signed.ok, true);
  });

  it('rejects a job without pay', () => {
    const saved = saveJob(emptyState(), {
      clientName: 'Client',
      role: 'Host',
      date: '2026-12-20',
      callTime: '3:00 PM',
      duration: '4 hours',
      area: 'Miami',
      hideArea: false,
      address: '1 Main',
      slots: 1,
      pay: 0,
      brief: '',
    }, now.toISOString());
    assert.equal(saved.ok, false);
  });
});
