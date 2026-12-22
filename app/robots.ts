import { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/admin', '/api/', '/booking/success', '/invoice'],
      },
      // Explicitly allow major AI/LLM crawlers
      { userAgent: 'GPTBot',           allow: '/', disallow: '/invoice' },
      { userAgent: 'ChatGPT-User',     allow: '/', disallow: '/invoice' },
      { userAgent: 'PerplexityBot',    allow: '/', disallow: '/invoice' },
      { userAgent: 'ClaudeBot',        allow: '/', disallow: '/invoice' },
      { userAgent: 'anthropic-ai',     allow: '/', disallow: '/invoice' },
      { userAgent: 'cohere-ai',        allow: '/', disallow: '/invoice' },
      { userAgent: 'Googlebot-Extended', allow: '/', disallow: '/invoice' },
      { userAgent: 'Applebot-Extended',  allow: '/', disallow: '/invoice' },
      { userAgent: 'Bytespider',       allow: '/', disallow: '/invoice' },
      { userAgent: 'FacebookBot',      allow: '/', disallow: '/invoice' },
    ],
    sitemap: 'https://influencemodels.agency/sitemap.xml',
  };
}
