import assert from 'node:assert/strict';
import test from 'node:test';
import { createLeadRateLimiter, hasValidContact, leadSpamReason } from './spam';

test('validates either contact method and rejects malformed supplied contact details', () => {
  assert.equal(hasValidContact({ email: " o'connor+booking@example.com " }), true);
  assert.equal(hasValidContact({ email: 'founder@brand.xn--p1ai' }), true);
  assert.equal(hasValidContact({ email: '', phone: '(305) 555-0100' }), true);
  assert.equal(hasValidContact({ email: 'client@example.com', phone: '555-0100' }), true);
  assert.equal(hasValidContact({ email: ' ', phone: null }), false);
  assert.equal(hasValidContact({ email: 'client@example', phone: '555-0100' }), false);
  assert.equal(hasValidContact({ email: 'client@example.com', phone: '555-01' }), false);
  assert.equal(hasValidContact({ phone: 3055550100 }), false);
});

test('allows normal messages and filters each spam signal', () => {
  assert.equal(leadSpamReason({}), null);
  assert.equal(leadSpamReason({
    website: ' ', email: 'jordan@notmailinator.com', name: 'Jordan & Co.',
    notes: 'Booking a shoot for our casino client. See https://example.com.',
  }), null);
  for (const field of ['website', 'companyUrl', 'hp', '_honey']) {
    assert.equal(leadSpamReason({ [field]: 'filled' }), 'honeypot');
  }
  assert.equal(leadSpamReason({ email: 'test@SUB.MAILINATOR.COM ' }), 'disposable-email');
  assert.equal(leadSpamReason({ notes: '<script' }), 'html');
  assert.equal(leadSpamReason({ name: '<a href="https://example.com">test</a>' }), 'html');
  assert.equal(leadSpamReason({ name: 'www.example.com', notes: 'See https://other.example' }), null);
  assert.equal(leadSpamReason({
    name: 'www.example.com',
    notes: 'References: https://other.example https://video.example https://brand.example',
  }), 'multiple-urls');
  for (const notes of ['Buy backlinks today', 'SEO services', 'Crypto giveaway', 'Casino bonus']) {
    assert.equal(leadSpamReason({ notes }), 'spam-phrase');
  }
  assert.equal(leadSpamReason({ name: 'x'.repeat(151) }), 'excessive-length');
  assert.equal(leadSpamReason({ notes: 'x'.repeat(5001) }), 'excessive-length');
});

test('caps each IP independently and allows requests again after 10 minutes', () => {
  const allow = createLeadRateLimiter();
  for (let index = 0; index < 5; index++) assert.equal(allow('203.0.113.1', index), true);
  assert.equal(allow('203.0.113.1', 599_999), false);
  assert.equal(allow('203.0.113.2', 599_999), true);
  assert.equal(allow('203.0.113.1', 600_000), true);
});
