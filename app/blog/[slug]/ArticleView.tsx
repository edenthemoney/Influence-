import Image from 'next/image';
import Link from 'next/link';
import { articles } from './articles-data';

export default function ArticleView({ slug }: { slug: string }) {
  const article = articles[slug];
  if (!article) {
    return (
      <main className="min-h-screen bg-[#080808] px-6 py-24 text-white">
        <h1 className="text-3xl font-bold">Article not found</h1>
        <Link href="/blog" className="mt-6 inline-block text-[#c9a96e] font-bold">Back to the journal</Link>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#080808] text-white">
      <nav className="border-b border-white/[0.06] px-6 py-5 md:px-14">
        <Link href="/" className="font-bold tracking-[0.28em] text-[#c9a96e]">INFLUENCE</Link>
      </nav>
      <article className="mx-auto max-w-3xl px-6 py-12">
        <p className="text-[14px] font-bold tracking-[0.14em] text-[#c9a96e]">{article.date}</p>
        <h1 className="mt-4 text-[32px] font-bold leading-tight md:text-[44px]">{article.title}</h1>
        <div className="relative mt-8 aspect-[16/9] overflow-hidden bg-black">
          <Image src={article.image} alt="" fill className="object-cover" sizes="(max-width: 768px) 100vw, 768px" />
        </div>
        {article.content.map((block) => (
          <p key={block.value} className="mt-8 text-[18px] leading-relaxed text-white/80">{block.value}</p>
        ))}
        <Link href="/blog" className="mt-10 inline-block text-[16px] font-bold text-[#c9a96e]">Back to the journal</Link>
      </article>
    </main>
  );
}
