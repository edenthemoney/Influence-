import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { paidOrderFromSession } from './checkout';
import { listOrders, upsertOrder } from './store';

const session = {
  id: 'cs_test_order',
  payment_status: 'paid' as const,
  amount_total: 1999,
  created: 1700000000,
  customer_email: null,
  customer_details: null,
  metadata: { clientEmail: 'client@example.com', packageName: 'Starter', brand: 'influence' },
};

test('only paid or no-payment-required Checkout sessions become orders', () => {
  assert.equal(paidOrderFromSession({ ...session, payment_status: 'unpaid' }), null);
  const paid = paidOrderFromSession(session);
  assert.equal(paid?.status, 'paid');
  assert.equal(paid?.customerEmail, 'client@example.com');
  assert.equal(paid?.amount, 19.99);
  assert.equal(paid?.packageTier, 'Starter');
  assert.equal(paid?.brand, 'influence');
  const free = paidOrderFromSession({
    ...session, payment_status: 'no_payment_required', amount_total: null, metadata: null,
  });
  assert.equal(free?.status, 'no_payment_required');
  assert.equal(free?.amount, 0);
  assert.equal(free?.brand, 'influence');
  assert.equal(paidOrderFromSession({ ...session, metadata: { brand: 'other' } })?.brand, 'other');
});

test('disk orders are durable and concurrent retries have just one creator', async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), 'influence-orders-'));
  const file = path.join(dir, 'orders.json');
  const originalPath = process.env.ORDERS_DATA_PATH;
  process.env.ORDERS_DATA_PATH = file;
  t.after(async () => {
    if (originalPath === undefined) delete process.env.ORDERS_DATA_PATH;
    else process.env.ORDERS_DATA_PATH = originalPath;
    await rm(dir, { recursive: true, force: true });
  });

  const order = paidOrderFromSession(session);
  assert.ok(order);
  const second = { ...order, id: 'cs_test_second' };
  assert.deepEqual(await listOrders(), []);
  const results = await Promise.all([upsertOrder(order), upsertOrder({ ...order, amount: 1 }), upsertOrder(second)]);
  assert.deepEqual(results, [
    { created: true, order },
    { created: false, order },
    { created: true, order: second },
  ]);
  assert.deepEqual(JSON.parse(await readFile(file, 'utf8')), [order, second]);
  assert.deepEqual(await listOrders(), [order, second]);

  await writeFile(file, '{');
  await assert.rejects(listOrders(), SyntaxError);
  await assert.rejects(upsertOrder(order), SyntaxError);
  assert.equal(await readFile(file, 'utf8'), '{');
});
