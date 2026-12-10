/** @type {import('next').NextConfig} */
const nextConfig = {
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
  async redirects() {
    return [
      { source: '/book', destination: '/model-booking', permanent: true },
      { source: '/pricing', destination: '/model-booking', permanent: true },
      { source: '/pricing-guide', destination: '/model-booking', permanent: true },
      { source: '/solutions', destination: '/services', permanent: true },
    ];
  },
};

export default nextConfig;
