import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'fs/promises';
import { tmpdir } from 'os';
import path from 'path';
import { describe, it } from 'node:test';
import { readState } from './store';
import {
  blobsRequiredError,
  isMissingBlobsConfig,
  onReadOnlyHost,
  resolveBuildContext,
  isPreviewContext,
} from './runtime';

describe('talent runtime', () => {
  it('treats a missing or unknown build context as production', () => {
    assert.equal(resolveBuildContext(undefined), 'production');
    assert.equal(resolveBuildContext(null), 'production');
    assert.equal(resolveBuildContext(''), 'production');
    assert.equal(resolveBuildContext('prod'), 'production');
    assert.equal(resolveBuildContext('branch-deploy'), 'branch-deploy');
    assert.equal(resolveBuildContext('deploy-preview'), 'deploy-preview');
    assert.equal(resolveBuildContext('dev'), 'dev');
  });

  it('keeps preview codes off unless the inlined build context is a preview', () => {
    const previous = process.env.TALENT_BUILD_CONTEXT;
    delete process.env.TALENT_BUILD_CONTEXT;
    process.env.CONTEXT = 'branch-deploy';
    assert.equal(isPreviewContext(), false);
    process.env.TALENT_BUILD_CONTEXT = 'branch-deploy';
    assert.equal(isPreviewContext(), true);
    process.env.TALENT_BUILD_CONTEXT = 'not-a-context';
    assert.equal(isPreviewContext(), false);
    if (previous === undefined) delete process.env.TALENT_BUILD_CONTEXT;
    else process.env.TALENT_BUILD_CONTEXT = previous;
    delete process.env.CONTEXT;
  });

  it('detects Netlify and Lambda hosts without NETLIFY=true', () => {
    assert.equal(onReadOnlyHost({}, '/tmp/project'), false);
    assert.equal(onReadOnlyHost({ NETLIFY: 'true' }, '/tmp/project'), true);
    assert.equal(onReadOnlyHost({ NETLIFY: 'false' }, '/tmp/project'), false);
    assert.equal(onReadOnlyHost({ SITE_ID: 'site' }, '/tmp/project'), true);
    assert.equal(onReadOnlyHost({ NETLIFY_BLOBS_CONTEXT: 'eyJzaXRlSUQiOiJ4In0' }, '/tmp/project'), true);
    assert.equal(onReadOnlyHost({ AWS_LAMBDA_FUNCTION_NAME: 'fn' }, '/tmp/project'), true);
    assert.equal(onReadOnlyHost({ LAMBDA_TASK_ROOT: '/var/task' }, '/tmp/project'), true);
    assert.equal(onReadOnlyHost({ AWS_EXECUTION_ENV: 'AWS_Lambda_nodejs18.x' }, '/tmp/project'), true);
    assert.equal(onReadOnlyHost({ TALENT_REQUIRE_BLOBS: '1' }, '/tmp/project'), true);
    assert.equal(onReadOnlyHost({}, '/var/task'), true);
  });

  it('does not create .data when the host is read-only', async () => {
    const previous = process.env.AWS_LAMBDA_FUNCTION_NAME;
    const dir = await mkdtemp(path.join(tmpdir(), 'talent-store-'));
    process.env.AWS_LAMBDA_FUNCTION_NAME = 'talent-fn';
    process.env.TALENT_DATA_PATH = path.join(dir, '.data', 'talent-board.json');
    try {
      await assert.rejects(() => readState(), /Netlify Blobs/);
    } finally {
      if (previous === undefined) delete process.env.AWS_LAMBDA_FUNCTION_NAME;
      else process.env.AWS_LAMBDA_FUNCTION_NAME = previous;
      delete process.env.TALENT_DATA_PATH;
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('recognizes an unconfigured Blobs client', () => {
    const error = new Error('The environment has not been configured to use Netlify Blobs. To use it manually, supply the following properties when creating a store: siteID, token');
    error.name = 'MissingBlobsEnvironmentError';
    assert.equal(isMissingBlobsConfig(error), true);
    assert.match(blobsRequiredError(error).message, /read-only filesystem/);
  });
});
