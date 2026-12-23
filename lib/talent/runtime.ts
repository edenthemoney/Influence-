const PREVIEW_CONTEXTS = new Set(['branch-deploy', 'deploy-preview', 'dev']);

/**
 * Build-time deploy context. Unknown values, including a missing CONTEXT, are production
 * so preview codes cannot turn on because a function runtime dropped the variable.
 */
export function resolveBuildContext(raw: string | undefined | null): 'production' | 'branch-deploy' | 'deploy-preview' | 'dev' {
  if (raw === 'branch-deploy' || raw === 'deploy-preview' || raw === 'dev') return raw;
  return 'production';
}

export function isPreviewContext(): boolean {
  return resolveBuildContext(process.env.TALENT_BUILD_CONTEXT) !== 'production';
}

type Env = Record<string, string | undefined>;

export function blobsContextPresent(env: Env = process.env): boolean {
  const globalContext = (globalThis as { netlifyBlobsContext?: unknown }).netlifyBlobsContext;
  return Boolean(globalContext || env.NETLIFY_BLOBS_CONTEXT);
}

/**
 * True when this process must use Netlify Blobs and must not touch the disk.
 * Signals are checked at runtime and via TALENT_REQUIRE_BLOBS, which next.config inlines at build.
 */
export function onReadOnlyHost(env: Env = process.env, cwd = process.cwd()): boolean {
  // Direct access so Next can inline the build-time flag. Runtime process.env often lacks it.
  if (process.env.TALENT_REQUIRE_BLOBS === '1') return true;
  if (env.TALENT_REQUIRE_BLOBS === '1') return true;
  if (env.NETLIFY === 'true') return true;
  if (env.USE_NETLIFY_BLOBS === '1') return true;
  if (blobsContextPresent(env)) return true;
  if (env.SITE_ID) return true;
  if (env.AWS_LAMBDA_FUNCTION_NAME) return true;
  if (env.LAMBDA_TASK_ROOT) return true;
  if (env.AWS_EXECUTION_ENV && env.AWS_EXECUTION_ENV.includes('AWS_Lambda')) return true;
  return cwd === '/var/task' || cwd.startsWith('/var/task/');
}

export function isMissingBlobsConfig(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const name = (error as { name?: string }).name;
  const message = error instanceof Error ? error.message : '';
  return name === 'MissingBlobsEnvironmentError' || message.includes('has not been configured to use Netlify Blobs');
}

export function blobsRequiredError(error: unknown): Error {
  const detail = error instanceof Error ? error.message : 'Netlify Blobs did not connect.';
  return new Error(
    `Talent storage requires Netlify Blobs on this host. Refusing to create .data on a read-only filesystem. ${detail}`,
  );
}
