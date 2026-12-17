import { createFileRoute, Link } from "@tanstack/react-router";
import { CTAFooter } from "@/components/site/CTAFooter";
import { getPublicBlogPosts, type DbPost } from "@/lib/blog.functions";

type ListItem = {
  slug: string;
  title: string;
  excerpt: string;
  isoDate: string;
  date: string;
  readTime: string;
  coverUrl: string | null;
};

function dbPostToItem(p: DbPost): ListItem {
  const isoDate = p.published_at ? p.published_at.slice(0, 10) : p.created_at.slice(0, 10);
  const date = new Date(isoDate).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
  return {
    slug: p.slug, title: p.title, excerpt: p.excerpt,
    isoDate, date, readTime: p.read_time, coverUrl: p.cover_url,
  };
}

export const Route = createFileRoute("/blogs/")({
  loader: async () => {
    try {
      const dbPosts = await getPublicBlogPosts();
      return { dbPosts };
    } catch {
      return { dbPosts: [] as DbPost[] };
    }
  },
  head: () => ({
    meta: [
      { title: "Men's Grooming Tips & Haircut Advice | Master Barber NYC" },
      { name: "description", content: "Practical grooming advice from Brooklyn barbers: how to grow out a haircut, keep a beard sharp, pick products and choose the right barber." },
      { property: "og:title", content: "Men's Grooming Tips & Haircut Advice | Master Barber NYC" },
      { property: "og:url", content: "https://www.masterbarbernyc.com/blogs" },
      { property: "og:image", content: "https://www.masterbarbernyc.com/__l5e/assets-v1/fea6915e-fa05-47a9-bec3-aef514cf96bd/og-preview.webp" },
      { name: "keywords", content: "men's grooming tips" },
    ],
    links: [{ rel: "canonical", href: "https://www.masterbarbernyc.com/blogs" }],
  }),
  component: BlogsPage,
});

function BlogsPage() {
  const { dbPosts } = Route.useLoaderData();
  const combined = dbPosts.map(dbPostToItem);

  return (
    <>
      <section className="bg-ink text-cream">
        <div className="container-x py-24 md:py-32">
          <div className="eyebrow">The Journal</div>
          <h1 className="mt-4 max-w-3xl font-display text-5xl leading-[1.05] md:text-7xl">
            Notes from the chair.
          </h1>
          <div className="hairline mt-8 max-w-40" />
          <p className="mt-8 max-w-xl text-lg text-cream/75">
            Short, practical writing from our barbers — how to grow out a cut,
            when to change your product, and the honest truth about what actually works.
          </p>
        </div>
      </section>

      <section className="container-x py-20 md:py-28">
        {combined.length === 0 && (
          <p className="text-center text-cream/50">No posts published yet.</p>
        )}
        <ul className="grid gap-10 md:grid-cols-2 lg:grid-cols-3">
          {combined.map((post) => (
            <li key={post.slug} className="group">
              <Link to="/blogs/$slug" params={{ slug: post.slug }} className="block">
                <div className="aspect-video overflow-hidden rounded-md border border-white/8 bg-muted">
                  {post.coverUrl ? (
                    <img
                      src={post.coverUrl}
                      alt={`${post.title}, Master Barber NYC journal`}
                      loading="lazy"
                      decoding="async"
                      width={800}
                      height={600}
                      className="h-full w-full object-contain transition duration-700 group-hover:scale-[1.02]"
                    />
                  ) : (
                    <div className="h-full w-full bg-gradient-to-br from-gold/10 to-transparent" />
                  )}
                </div>
                <div className="mt-5 flex items-center gap-3 text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
                  <span>{post.date}</span>
                  <span className="text-gold">•</span>
                  <span>{post.readTime} read</span>
                </div>
                <h2 className="mt-3 font-display text-2xl leading-snug transition group-hover:text-gold">
                  {post.title}
                </h2>
                <p className="mt-3 text-sm text-muted-foreground">{post.excerpt}</p>
                <span className="mt-4 inline-flex text-xs uppercase tracking-[0.22em] text-foreground/80 transition group-hover:text-gold">
                  Read the article →
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <CTAFooter
        heading="Rather Sit in the Chair?"
        sub="Reading only gets you so far. Reserve a chair and we'll handle the rest."
      />
    </>
  );
}
