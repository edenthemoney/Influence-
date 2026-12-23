import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { isPreviewContext, onReadOnlyHost } from '../talent/runtime';
import type { Order } from './checkout';

let diskWrites: Promise<unknown> = Promise.resolve();

function diskPath() {
  return process.env.ORDERS_DATA_PATH || path.join(process.cwd(), '.data', 'stripe-orders.json');
}

async function readDisk(file: string): Promise<Order[]> {
  try {
    return JSON.parse(await readFile(file, 'utf8'));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw error;
  }
}

async function blobStore() {
  const { getStore } = await import('@netlify/blobs');
  return getStore('stripe-orders', { consistency: 'strong' });
}

function orderPrefix() {
  return isPreviewContext() ? 'preview/' : 'orders/';
}

export async function upsertOrder(order: Order): Promise<{ created: boolean; order: Order }> {
  if (onReadOnlyHost()) {
    const store = await blobStore();
    const key = `${orderPrefix()}${order.id}`;
    const result = await store.setJSON(key, order, { onlyIfNew: true });
    if (result.modified) return { created: true, order };

    const existing: Order | null = await store.get(key, { type: 'json' });
    if (!existing) throw new Error('Existing order could not be read from Netlify Blobs');
    return { created: false, order: existing };
  }

  const file = diskPath();
  const write = diskWrites.then(async () => {
    const orders = await readDisk(file);
    const existing = orders.find(({ id }) => id === order.id);
    if (existing) return { created: false, order: existing };

    await mkdir(path.dirname(file), { recursive: true });
    const tmp = `${file}.${process.pid}.tmp`;
    await writeFile(tmp, JSON.stringify([...orders, order]), { mode: 0o600 });
    await rename(tmp, file);
    return { created: true, order };
  });
  diskWrites = write.catch(() => undefined);
  return write;
}

export async function listOrders(): Promise<Order[]> {
  if (!onReadOnlyHost()) return readDisk(diskPath());

  const store = await blobStore();
  const orders: Order[] = [];
  for await (const page of store.list({ prefix: orderPrefix(), paginate: true })) {
    for (let index = 0; index < page.blobs.length; index += 20) {
      const found: (Order | null)[] = await Promise.all(
        page.blobs.slice(index, index + 20).map(({ key }) => store.get(key, { type: 'json' })),
      );
      orders.push(...found.filter((order): order is Order => order !== null));
    }
  }
  return orders;
}
