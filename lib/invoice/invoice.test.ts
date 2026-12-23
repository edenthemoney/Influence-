import assert from 'node:assert/strict';
import test from 'node:test';
import { PREVIEW_ACCESS_CODE, authenticateCode, openToken, signPreviewToken, signStripeToken } from './access';
import { dueDateUnix, zonedTimeToUtc } from './dates';
import { lineAmountCents, moneyToCents } from './money';
import { normalizeInvoice } from './schema';
import type { NormalizedInvoice } from './types';

const baseInput = {
  clientName: 'Jordan Hale',
  clientEmail: 'Jordan@Example.com',
  clientBusiness: 'Hale Studio',
  clientPhone: '(305) 555-0100',
  invoiceNumber: 'ICM-261214-TEST',
  issueDate: '2026-12-14',
  dueDate: '2026-12-28',
  creatorName: 'Maya Cole',
  notes: 'On-location day.',
  terms: '',
  idempotencyKey: '8d0c1e3a-1c2b-4f4a-9c1d-6e5f7a8b9c0d',
  lines: [
    { description: 'Half-day content', quantity: 1, unitPrice: 850 },
    { description: 'Edited clips', quantity: 1.5, unitPrice: 150 },
  ],
};

test('money rounds half cents and rejects a third decimal', () => {
  assert.equal(moneyToCents(19.99), 1999);
  assert.equal(moneyToCents(10), 1000);
  assert.throws(() => moneyToCents(10.999));
  assert.equal(lineAmountCents(3, 1999), 5997);
  assert.equal(lineAmountCents(1.5, 15000), 22500);
});

test('eastern due dates account for daylight saving', () => {
  const winter = zonedTimeToUtc('2026-12-14', 23, 59, 59);
  assert.equal(winter.toISOString(), '2026-12-15T04:59:59.000Z');
  const summer = zonedTimeToUtc('2026-07-14', 23, 59, 59);
  assert.equal(summer.toISOString(), '2026-07-15T03:59:59.000Z');
  const soon = dueDateUnix('2026-12-14', new Date('2026-12-14T23:00:00-05:00'));
  assert.ok(soon > Math.floor(new Date('2026-12-14T23:00:00-05:00').getTime() / 1000));
});

test('server total ignores any client-supplied amount', () => {
  const draft = normalizeInvoice({ ...baseInput, total: 1 }, new Date('2026-12-14T15:00:00Z'));
  assert.equal(draft.clientEmail, 'jordan@example.com');
  assert.equal(draft.totalCents, 85000 + 22500);
  assert.equal(draft.terms.includes('Payment is due'), true);
});

test('rejects a due date before today and a total under fifty cents', () => {
  assert.throws(() => normalizeInvoice({
    ...baseInput,
    dueDate: '2026-12-01',
  }, new Date('2026-12-14T15:00:00Z')));
  assert.throws(() => normalizeInvoice({
    ...baseInput,
    lines: [{ description: 'Tiny', quantity: 1, unitPrice: 0.25 }],
  }, new Date('2026-12-14T15:00:00Z')));
});

function restoreEnv(name: 'CONTEXT' | 'INVOICE_ACCESS_CODE', value: string | undefined) {
  if (value == null) delete process.env[name];
  else process.env[name] = value;
}

test('preview code cannot authorize a production charge', () => {
  const previousContext = process.env.CONTEXT;
  const previousCode = process.env.INVOICE_ACCESS_CODE;
  try {
    process.env.CONTEXT = 'production';
    delete process.env.INVOICE_ACCESS_CODE;
    assert.equal(authenticateCode(PREVIEW_ACCESS_CODE), null);
    process.env.INVOICE_ACCESS_CODE = 'owner-code-9';
    assert.equal(authenticateCode('owner-code-9'), 'stripe');
    assert.equal(authenticateCode(PREVIEW_ACCESS_CODE), null);
    process.env.CONTEXT = 'deploy-preview';
    delete process.env.INVOICE_ACCESS_CODE;
    assert.equal(authenticateCode(PREVIEW_ACCESS_CODE), 'preview');
    process.env.CONTEXT = 'branch-deploy';
    assert.equal(authenticateCode(PREVIEW_ACCESS_CODE), 'preview');
    process.env.CONTEXT = 'dev';
    assert.equal(authenticateCode(PREVIEW_ACCESS_CODE), 'preview');
    delete process.env.CONTEXT;
    assert.equal(authenticateCode(PREVIEW_ACCESS_CODE), null);
    process.env.CONTEXT = '';
    assert.equal(authenticateCode(PREVIEW_ACCESS_CODE), null);
    process.env.CONTEXT = 'staging';
    assert.equal(authenticateCode(PREVIEW_ACCESS_CODE), null);
  } finally {
    restoreEnv('CONTEXT', previousContext);
    restoreEnv('INVOICE_ACCESS_CODE', previousCode);
  }
});

test('signed links reject tampering', () => {
  const previousContext = process.env.CONTEXT;
  process.env.CONTEXT = 'deploy-preview';
  const draft = normalizeInvoice(baseInput, new Date('2026-12-14T15:00:00Z')) as NormalizedInvoice;
  const token = signPreviewToken(draft);
  const opened = openToken(token);
  assert.equal(opened.kind, 'preview');
  if (opened.kind === 'preview') assert.equal(opened.view.totalCents, draft.totalCents);
  assert.throws(() => openToken(`${token}x`));
  const stripeToken = signStripeToken('in_1234567890abcDEF');
  const stripeOpened = openToken(stripeToken);
  assert.deepEqual(stripeOpened, { kind: 'stripe', invoiceId: 'in_1234567890abcDEF' });
  assert.throws(() => openToken('s~in_1234567890abcDEF~forgedsignaturevalue1'));
  restoreEnv('CONTEXT', previousContext);
});
