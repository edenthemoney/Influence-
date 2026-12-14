export type ArticleBlock = { type: 'text'; value: string };

export type Article = {
  title: string;
  description: string;
  date: string;
  image: string;
  author: string;
  content: ArticleBlock[];
};

const entries: Array<Omit<Article, 'content' | 'author'> & { description: string }> = [
  { title: 'Why Influencer Marketing Is Dominating 2025', description: 'The influencer marketing industry hits $32.5B in 2025. Why brands shift budgets and how Miami influencers deliver 11x ROI.', date: '2025-05-19', image: '/images/Des/des-2.jpg' },
  { title: 'Influencer Marketing ROI: 11x Returns vs. Traditional Advertising', description: 'Every $1 on influencer marketing yields $5.78 in earned media value. Data-driven breakdown vs. paid ads.', date: '2025-05-18', image: '/images/Des/des-3.jpg' },
  { title: 'How Miami Brands Are Winning With Local Influencers', description: 'A Miami restaurant got 847 reservations from a $3,000 local influencer campaign. Case studies for South Florida brands.', date: '2025-05-17', image: '/images/Des/des-4.jpg' },
  { title: 'UGC vs. Branded Content: What Converts Better in 2025', description: 'UGC delivers 4x higher CTR and 2.4x more conversions than branded content. Strategy guide for brands.', date: '2025-05-16', image: '/images/Des/des-5.jpg' },
  { title: 'Music Video Models: The Secret Weapon Behind Every Viral Video', description: 'Professional models increase watch time 40-60% on music videos. How South Florida model casting drives views.', date: '2025-05-15', image: '/images/Nadia/nadia-1.jpg' },
  { title: 'How to Go Viral on TikTok With Your Music in 2025', description: '75% of TikTok users discover new music on the platform. Step-by-step influencer campaign guide.', date: '2025-06-08', image: '/images/Shay/shay-1.jpg' },
  { title: 'The Complete Guide to Viral Challenge Marketing', description: 'How to engineer viral challenge campaigns. Strategy, timing, and seed creator selection.', date: '2025-06-08', image: '/images/Nya/nya-1.jpg' },
  { title: 'The 7 Best Ways to Promote Your Song on Instagram in 2025', description: 'Instagram Reels see 200B plays/day. The 7 most effective tactics for music promotion.', date: '2025-06-08', image: '/images/Kady/kady-1.jpg' },
];

const slugs = [
  'why-influencer-marketing-is-dominating-2025',
  'roi-of-influencer-marketing-vs-traditional-ads',
  'how-miami-brands-are-winning-with-local-influencers',
  'ugc-vs-branded-content-what-converts-better',
  'music-video-models-the-secret-weapon-for-viral-videos',
  'how-to-go-viral-on-tiktok-with-music',
  'viral-challenge-marketing-guide',
  'best-ways-to-promote-your-song-on-instagram',
];

export const articles: Record<string, Article> = Object.fromEntries(
  slugs.map((slug, index) => {
    const entry = entries[index];
    return [slug, {
      ...entry,
      author: 'Influence Models Agency',
      content: [{ type: 'text' as const, value: entry.description }],
    }];
  }),
);
