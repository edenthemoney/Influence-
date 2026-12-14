import { mkdir, readFile, rename, writeFile } from 'fs/promises';
import path from 'path';
import { blobsRequiredError, isMissingBlobsConfig, isPreviewContext, onReadOnlyHost } from './runtime';
import { emptyState, normalizeState, seedPreview } from './logic';
import type { BoardState } from './types';

type Loaded = { state: BoardState; etag?: string };

export type Outcome =
  | { ok: true; value?: any }
  | { ok: false; error: string; status: number };

let chain: Promise<unknown> = Promise.resolve();
let backend: 'blobs' | 'file' = 'file';

function locked<T>(fn: () => Promise<T>): Promise<T> {
  const run = chain.then(fn, fn);
  chain = run.then(() => undefined, () => undefined);
  return run;
}

function stateKey(): string {
  return isPreviewContext() ? 'state-preview' : 'state';
}

function filePath(): string {
  return process.env.TALENT_DATA_PATH || path.join(process.cwd(), '.data', 'talent-board.json');
}

async function readDisk(): Promise<Loaded> {
  try {
    const raw = await readFile(filePath(), 'utf8');
    const parsed = JSON.parse(raw) as { etag?: string; state?: BoardState };
    return { state: normalizeState(parsed.state), etag: parsed.etag || '0' };
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === 'ENOENT') return { state: emptyState() };
    throw error;
  }
}

function refuseDisk(reason: string): never {
  throw new Error(`Talent storage cannot use the local disk (${reason}). This host must use Netlify Blobs.`);
}

async function writeDisk(state: BoardState, etag?: string): Promise<boolean> {
  if (onReadOnlyHost()) refuseDisk('read-only host');
  const dest = filePath();
  if (dest.startsWith('/var/task') || dest.startsWith('/var/runtime')) refuseDisk(dest);
  const current = await readDisk();
  if ((current.etag || '') !== (etag || '')) return false;
  const nextEtag = String((Number(etag || '0') || 0) + 1);
  try {
    await mkdir(path.dirname(dest), { recursive: true });
    const tmp = `${dest}.${process.pid}.tmp`;
    await writeFile(tmp, JSON.stringify({ etag: nextEtag, state }));
    await rename(tmp, dest);
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code || '';
    const lambdaPath = dest.startsWith('/var/task') || process.cwd().startsWith('/var/task');
    const readOnly = code === 'EROFS' || code === 'EACCES' || code === 'EPERM';
    const missingOnLambda = (code === 'ENOENT' || code === 'ENOTDIR') && lambdaPath;
    if (readOnly || missingOnLambda) refuseDisk(code || 'read-only');
    throw error;
  }
  return true;
}

async function blobStore() {
  const { getStore } = await import('@netlify/blobs');
  return getStore('talent-board', { consistency: 'strong' });
}

async function readBlobs(): Promise<Loaded> {
  const store = await blobStore();
  const found = await store.getWithMetadata(stateKey(), { type: 'json' });
  if (!found) return { state: emptyState() };
  return { state: normalizeState(found.data), etag: found.etag };
}

async function writeBlobs(state: BoardState, etag?: string): Promise<boolean> {
  const store = await blobStore();
  const result = await store.setJSON(stateKey(), state, etag ? { onlyIfMatch: etag } : { onlyIfNew: true });
  return result.modified;
}

async function connectBlobs(): Promise<void> {
  await blobStore();
}

async function readRaw(): Promise<Loaded> {
  if (onReadOnlyHost()) {
    backend = 'blobs';
    try {
      return await readBlobs();
    } catch (error) {
      throw blobsRequiredError(error);
    }
  }
  try {
    await connectBlobs();
    backend = 'blobs';
    return await readBlobs();
  } catch (error) {
    if (!isMissingBlobsConfig(error)) throw error;
    backend = 'file';
    return readDisk();
  }
}

async function writeRaw(state: BoardState, etag?: string): Promise<boolean> {
  if (backend === 'blobs' || onReadOnlyHost()) {
    backend = 'blobs';
    try {
      return await writeBlobs(state, etag);
    } catch (error) {
      throw blobsRequiredError(error);
    }
  }
  return writeDisk(state, etag);
}

async function ensureSeed(loaded: Loaded): Promise<Loaded> {
  if (!isPreviewContext() || loaded.state.seeded) return loaded;
  const state = seedPreview(loaded.state);
  const wrote = await writeRaw(state, loaded.etag);
  if (!wrote) {
    const again = await readRaw();
    if (again.state.seeded) return again;
    throw new Error('Could not save sample jobs');
  }
  const saved = await readRaw();
  return saved.state.seeded ? saved : { state, etag: saved.etag };
}

export function persistenceKind(): 'blobs' | 'file' {
  if (backend === 'blobs' || onReadOnlyHost()) return 'blobs';
  return 'file';
}

export async function update<T = Outcome>(mutator: (state: BoardState) => { state: BoardState; result: T }): Promise<T> {
  return locked(async () => {
    for (let attempt = 0; attempt < 5; attempt++) {
      const loaded = await ensureSeed(await readRaw());
      const { state, result } = mutator(loaded.state);
      const wrote = await writeRaw(state, loaded.etag);
      if (wrote) return result;
    }
    throw new Error('Could not save. Try again.');
  });
}

export async function readState(): Promise<BoardState> {
  return locked(async () => (await ensureSeed(await readRaw())).state);
}
