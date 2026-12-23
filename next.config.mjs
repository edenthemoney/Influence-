const previewContexts = new Set(['branch-deploy', 'deploy-preview', 'dev']);

// Inlined into the server bundle. Netlify Functions do not receive CONTEXT at runtime.
// Unknown values default to production so preview codes stay off.
function talentBuildContext() {
  const ctx = process.env.CONTEXT || '';
  if (previewContexts.has(ctx)) return ctx;
  if (ctx === 'production') return 'production';
  // `next dev` evaluates this file with NODE_ENV=development. `next build` does not.
  if (process.env.NODE_ENV === 'development') return 'dev';
  return 'production';
}

const talentContext = talentBuildContext();
const talentRequireBlobs = process.env.NETLIFY === 'true'
  || process.env.CONTEXT === 'production'
  || process.env.CONTEXT === 'branch-deploy'
  || process.env.CONTEXT === 'deploy-preview'
  ? '1'
  : '0';

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Netlify sets CONTEXT while the site builds (production, branch-deploy,
  // deploy-preview) but does not pass it into Next.js Functions at runtime.
  // Inline the build value so the invoice gate can tell those apart.
  // A build with no CONTEXT is treated as production.
  env: {
    CONTEXT: process.env.CONTEXT || 'production',
    TALENT_BUILD_CONTEXT: talentContext,
    TALENT_REQUIRE_BLOBS: talentRequireBlobs,
  },
  images: {
    // `/_next/image` on Netlify currently returns 400
    // ("The requested resource isn't a valid image") for every asset,
    // including valid local JPEGs/PNGs. Route through Netlify Image CDN instead.
    loader: 'custom',
    loaderFile: './lib/netlify-image-loader.js',
    remotePatterns: [
      { protocol: 'https', hostname: 'images.unsplash.com' },
    ],
  },
  staticPageGenerationTimeout: 180,
  productionBrowserSourceMaps: false,
};

export default nextConfig;
