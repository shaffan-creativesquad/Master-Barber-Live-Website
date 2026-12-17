import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { CTAFooter } from "@/components/site/CTAFooter";
import { ARTICLES, getArticle } from "@/lib/blog-content";
import { getPublicBlogPost, parseMd, type DbPost } from "@/lib/blog.functions";
import type { ArticleBlock } from "@/lib/blog-content";

const SITE = "https://www.masterbarbernyc.com";
const OG_IMAGE = "https://www.masterbarbernyc.com/__l5e/assets-v1/fea6915e-fa05-47a9-bec3-aef514cf96bd/og-preview.webp";

type LoaderData =
  | { source: "db"; post: DbPost }
  | { source: "static"; article: ReturnType<typeof getArticle> & {} };

export const Route = createFileRoute("/blogs/$slug")({
  loader: async ({ params }): Promise<LoaderData> => {
    const dbPost = await getPublicBlogPost({ data: { slug: params.slug } }).catch(() => null);
    if (dbPost) return { source: "db", post: dbPost };
    const article = getArticle(params.slug);
    if (!article) throw notFound();
    return { source: "static", article };
  },
  head: ({ loaderData, params }) => {
    const url = `${SITE}/blogs/${params.slug}`;
    if (!loaderData) return {
      meta: [{ title: "Article Unavailable | Master Barber NYC" }, { name: "robots", content: "noindex" }],
      links: [{ rel: "canonical", href: url }],
    };
    const title = loaderData.source === "db"
      ? (loaderData.post.meta_title || loaderData.post.title)
      : loaderData.article.title;
    const description = loaderData.source === "db"
      ? (loaderData.post.meta_description || loaderData.post.excerpt)
      : loaderData.article.excerpt;
    const ogTitle = loaderData.source === "db" ? loaderData.post.title : loaderData.article.title;
    const focusKeyword = loaderData.source === "db" ? loaderData.post.focus_keyword : null;
    return {
      meta: [
        { title: title },
        { name: "description", content: description },
        ...(focusKeyword ? [{ name: "keywords", content: focusKeyword }] : []),
        { property: "og:title", content: ogTitle },
        { property: "og:description", content: description },
        { property: "og:type", content: "article" },
        { property: "og:url", content: url },
        { property: "og:image", content: loaderData.source === "db" && loaderData.post.cover_url ? loaderData.post.cover_url : OG_IMAGE },
        { name: "twitter:card", content: "summary_large_image" },
      ],
      links: [{ rel: "canonical", href: url }],
    };
  },
  notFoundComponent: () => (
    <section className="container-x py-32 text-center">
      <h1 className="font-display text-4xl">We couldn't find that article.</h1>
      <p className="mt-4 text-muted-foreground">It may have moved. Browse the Journal for everything we've published.</p>
      <Link to="/blogs" className="btn-gold mt-8 inline-flex">Back to the Journal</Link>
    </section>
  ),
  component: ArticlePage,
});

function ArticlePage() {
  const data = Route.useLoaderData();

  if (data.source === "db") {
    return <DbArticle post={data.post} />;
  }
  return <StaticArticle article={data.article} />;
}

type NewBlock =
  | { type: "section"; heading: string; paragraph: string }
  | { type: "faq"; question: string; answer: string };

function parseNewBlocks(content_md: string): NewBlock[] | null {
  try {
    const parsed = JSON.parse(content_md);
    if (Array.isArray(parsed) && parsed.length > 0 && (parsed[0].type === "section" || parsed[0].type === "faq")) {
      return parsed as NewBlock[];
    }
  } catch {}
  return null;
}

function DbArticle({ post }: { post: DbPost }) {
  const isoDate = post.published_at ? post.published_at.slice(0, 10) : post.created_at.slice(0, 10);
  const date = new Date(isoDate).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
  const newBlocks = parseNewBlocks(post.content_md);

  return (
    <>
      <section className="bg-ink text-cream">
        <div className="container-x py-20 md:py-28">
          <Link to="/blogs" className="text-[10px] uppercase tracking-[0.28em] text-cream/60 transition hover:text-gold">
            ← The Journal
          </Link>
          <h1 className="mt-6 max-w-4xl font-display text-4xl leading-[1.08] md:text-6xl">{post.title}</h1>
          <div className="mt-8 flex items-center gap-3 text-[10px] uppercase tracking-[0.22em] text-cream/60">
            <span>{date}</span>
            <span className="text-gold">•</span>
            <span>{post.read_time} read</span>
            <span className="text-gold">•</span>
            <span>{post.author}</span>
          </div>
        </div>
      </section>

      <article className="container-x py-16 md:py-24">
        <div className="mx-auto max-w-3xl">
          {post.cover_url && (
            <div className="aspect-[16/9] overflow-hidden rounded-md border border-white/8 bg-muted">
              <img src={post.cover_url} alt={post.title} width={1200} height={675} decoding="async" className="h-full w-full object-cover" />
            </div>
          )}
          {newBlocks ? (
            <div className="mt-10 space-y-10">
              <NewBlocks blocks={newBlocks} />
            </div>
          ) : (
            (() => {
              const legacyBlocks = parseMd(post.content_md);
              const intro = legacyBlocks.find((b) => b.type === "p");
              const bodyBlocks = intro ? legacyBlocks.slice(legacyBlocks.indexOf(intro) + 1) : legacyBlocks;
              return (
                <>
                  {intro && (
                    <p className="mt-10 text-lg leading-relaxed text-foreground/90">{(intro as Extract<ArticleBlock, { type: "p" }>).text}</p>
                  )}
                  <div className="mt-10 space-y-6">
                    <Blocks blocks={bodyBlocks} />
                  </div>
                </>
              );
            })()
          )}
        </div>
      </article>
      <CTAFooter heading="Rather Sit in the Chair?" sub="Reading only gets you so far. Reserve a chair and we'll handle the rest." />
    </>
  );
}

function StaticArticle({ article }: { article: NonNullable<ReturnType<typeof getArticle>> }) {
  const more = ARTICLES.filter((a) => a.slug !== article.slug);
  return (
    <>
      <section className="bg-ink text-cream">
        <div className="container-x py-20 md:py-28">
          <Link to="/blogs" className="text-[10px] uppercase tracking-[0.28em] text-cream/60 transition hover:text-gold">
            ← The Journal
          </Link>
          <h1 className="mt-6 max-w-4xl font-display text-4xl leading-[1.08] md:text-6xl">{article.title}</h1>
          <div className="mt-8 flex items-center gap-3 text-[10px] uppercase tracking-[0.22em] text-cream/60">
            <span>{article.date}</span>
            <span className="text-gold">•</span>
            <span>{article.readTime} read</span>
            <span className="text-gold">•</span>
            <span>{article.author}</span>
          </div>
        </div>
      </section>
      <article className="container-x py-16 md:py-24">
        <div className="mx-auto max-w-3xl">
          <p className="mt-10 text-lg leading-relaxed text-foreground/90">{article.intro}</p>
          <div className="mt-10 space-y-6">
            <Blocks blocks={article.blocks} />
          </div>
          <div className="mt-16">
            <div className="eyebrow">Keep Reading</div>
            <ul className="mt-6 grid gap-6 sm:grid-cols-2">
              {more.map((a) => (
                <li key={a.slug}>
                  <Link to="/blogs/$slug" params={{ slug: a.slug }} className="group block rounded-md border border-white/8 p-6 transition hover:border-gold/40">
                    <div className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">{a.readTime} read</div>
                    <h3 className="mt-3 font-display text-xl leading-snug transition group-hover:text-gold">{a.title}</h3>
                    <p className="mt-3 text-sm text-muted-foreground">{a.excerpt}</p>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </article>
      <CTAFooter heading="Rather Sit in the Chair?" sub="Reading only gets you so far. Reserve a chair and we'll handle the rest." />
    </>
  );
}

function InlineContent({ text }: { text: string }) {
  const parts: Array<{ kind: "text" | "link"; value: string; href?: string }> = [];
  const linkRegex = /\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g;
  let lastIndex = 0;
  let match;
  while ((match = linkRegex.exec(text)) !== null) {
    if (match.index > lastIndex) parts.push({ kind: "text", value: text.slice(lastIndex, match.index) });
    parts.push({ kind: "link", value: match[1], href: match[2] });
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < text.length) parts.push({ kind: "text", value: text.slice(lastIndex) });
  if (parts.length === 0) return <>{text}</>;
  return (
    <>
      {parts.map((p, i) =>
        p.kind === "link" ? (
          <a key={i} href={p.href} target="_blank" rel="noopener noreferrer" className="text-gold underline underline-offset-2 hover:text-gold/70 transition">
            {p.value}
          </a>
        ) : (
          <span key={i}>{p.value}</span>
        )
      )}
    </>
  );
}

function ParagraphContent({ text }: { text: string }) {
  type Chunk = { kind: "text"; value: string } | { kind: "subheading"; value: string } | { kind: "list"; items: string[] };
  const chunks: Chunk[] = [];
  let currentList: string[] = [];

  for (const line of text.split("\n")) {
    if (line.trimStart().startsWith("- ")) {
      currentList.push(line.trimStart().slice(2));
    } else {
      if (currentList.length) { chunks.push({ kind: "list", items: [...currentList] }); currentList = []; }
      if (line.trimStart().startsWith("## ")) {
        chunks.push({ kind: "subheading", value: line.trimStart().slice(3) });
      } else if (line.trim()) {
        chunks.push({ kind: "text", value: line.trim() });
      }
    }
  }
  if (currentList.length) chunks.push({ kind: "list", items: currentList });

  return (
    <div className="mt-4 space-y-3">
      {chunks.map((chunk, i) =>
        chunk.kind === "subheading" ? (
          <h3 key={i} className="text-xl md:text-2xl font-semibold text-foreground" style={{ fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }}>{chunk.value}</h3>
        ) : chunk.kind === "list" ? (
          <ul key={i} className="space-y-2 pl-1">
            {chunk.items.map((item, j) => (
              <li key={j} className="flex gap-3 text-muted-foreground">
                <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-gold" />
                <span><InlineContent text={item} /></span>
              </li>
            ))}
          </ul>
        ) : (
          <p key={i} className="leading-relaxed text-muted-foreground"><InlineContent text={chunk.value} /></p>
        )
      )}
    </div>
  );
}

function NewBlocks({ blocks }: { blocks: NewBlock[] }) {
  const nodes: React.ReactNode[] = [];
  let prevWasFaq = false;

  blocks.forEach((block, i) => {
    if (block.type === "faq") {
      if (!prevWasFaq) {
        nodes.push(
          <h2 key={`faq-h-${i}`} className="text-2xl md:text-3xl font-semibold text-foreground" style={{ fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }}>
            Frequently Asked Questions
          </h2>
        );
      }
      nodes.push(
        <div key={i} className="border-l-2 border-gold pl-6">
          <h3 className="font-semibold text-foreground" style={{ fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }}>{block.question}</h3>
          <p className="mt-2 leading-relaxed text-muted-foreground"><InlineContent text={block.answer} /></p>
        </div>
      );
      prevWasFaq = true;
    } else {
      nodes.push(
        <div key={i}>
          {block.heading && <h2 className="text-2xl md:text-3xl font-semibold text-foreground" style={{ fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }}>{block.heading}</h2>}
          {block.paragraph && <ParagraphContent text={block.paragraph} />}
        </div>
      );
      prevWasFaq = false;
    }
  });

  return <>{nodes}</>;
}

function Blocks({ blocks }: { blocks: ArticleBlock[] }) {
  return (
    <>
      {blocks.map((block, i) => {
        if (block.type === "h2") return <h2 key={i} className="mt-12 font-display text-2xl md:text-3xl">{block.text}</h2>;
        if (block.type === "list") return (
          <ul key={i} className="space-y-3">
            {block.items.map((item) => (
              <li key={item} className="flex gap-3 text-muted-foreground">
                <span className="mt-2.5 h-1 w-1 shrink-0 rounded-full bg-gold" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        );
        if (block.type === "quote") return (
          <blockquote key={i} className="border-l-2 border-gold pl-6 font-display text-xl leading-snug text-foreground/90">
            {block.text}
          </blockquote>
        );
        return <p key={i} className="leading-relaxed text-muted-foreground">{block.text}</p>;
      })}
    </>
  );
}
