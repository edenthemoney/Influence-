import { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/admin', '/api/', '/booking/success', '/invoice', '/talent'],
      },
      // Explicitly allow major AI/LLM crawlers
      { userAgent: 'GPTBot',           allow: '/', disallow: ['/invoice', '/talent'] },
      { userAgent: 'ChatGPT-User',     allow: '/', disallow: ['/invoice', '/talent'] },
      { userAgent: 'PerplexityBot',    allow: '/', disallow: ['/invoice', '/talent'] },
      { userAgent: 'ClaudeBot',        allow: '/', disallow: ['/invoice', '/talent'] },
      { userAgent: 'anthropic-ai',     allow: '/', disallow: ['/invoice', '/talent'] },
      { userAgent: 'cohere-ai',        allow: '/', disallow: ['/invoice', '/talent'] },
      { userAgent: 'Googlebot-Extended', allow: '/', disallow: ['/invoice', '/talent'] },
      { userAgent: 'Applebot-Extended',  allow: '/', disallow: ['/invoice', '/talent'] },
      { userAgent: 'Bytespider',       allow: '/', disallow: ['/invoice', '/talent'] },
      { userAgent: 'FacebookBot',      allow: '/', disallow: ['/invoice', '/talent'] },
    ],
    sitemap: 'https://influencemodels.agency/sitemap.xml',
  };
}
