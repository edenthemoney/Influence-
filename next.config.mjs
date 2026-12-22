/** @type {import('next').NextConfig} */
const nextConfig = {
  // Netlify sets CONTEXT while the site builds (production, branch-deploy,
  // deploy-preview) but does not pass it into Next.js Functions at runtime.
  // Inline the build value so the invoice gate can tell those apart.
  // A build with no CONTEXT is treated as production.
  env: {
    CONTEXT: process.env.CONTEXT || 'production',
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
