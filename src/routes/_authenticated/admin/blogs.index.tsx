import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { getAdminBlogPosts, deleteBlogPost, type DbPost } from "@/lib/blog.functions";
import { Loader2, Plus, Pencil, Trash2, Eye, EyeOff, CheckCircle2 } from "lucide-react";

export const Route = createFileRoute("/_authenticated/admin/blogs/")({
  head: () => ({
    meta: [
      { title: "Blogs | Admin | Master Barber NYC" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: BlogsAdminPage,
});

function BlogsAdminPage() {
  const listFn = useServerFn(getAdminBlogPosts);
  const delFn = useServerFn(deleteBlogPost);
  const [posts, setPosts] = useState<DbPost[]>([]);
  const [busy, setBusy] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [showPublished, setShowPublished] = useState(false);

  async function load() {
    setBusy(true);
    try {
      setPosts(await listFn());
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
    setBusy(false);
  }

  useEffect(() => {
    load();
    const params = new URLSearchParams(window.location.search);
    if (params.get("published") === "1") {
      setShowPublished(true);
      history.replaceState(null, "", window.location.pathname);
      setTimeout(() => setShowPublished(false), 5000);
    }
    /* eslint-disable-next-line */
  }, []);

  async function handleDelete(id: string, title: string) {
    if (!confirm(`Delete "${title}"? This cannot be undone.`)) return;
    try {
      await delFn({ data: { id } });
      await load();
    } catch (e) {
      alert(e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <div>
      {/* Published success popup */}
      {showPublished && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={() => setShowPublished(false)}>
          <div className="relative mx-4 w-full max-w-sm rounded-sm border border-emerald-500/30 bg-ink p-8 text-center shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-center">
              <CheckCircle2 className="h-12 w-12 text-emerald-400" />
            </div>
            <h2 className="mt-4 font-display text-2xl text-cream">Post Published!</h2>
            <p className="mt-2 text-sm text-cream/60">Your blog post is now live on the site.</p>
            <button
              onClick={() => setShowPublished(false)}
              className="btn-gold mt-6 w-full"
            >
              Done
            </button>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between">
        <div>
          <div className="eyebrow">Content</div>
          <h1 className="mt-2 font-display text-3xl">Blog Posts</h1>
        </div>
        <Link
          to="/admin/blogs/$id"
          params={{ id: "create" }}
          className="btn-gold flex items-center gap-2"
        >
          <Plus className="h-4 w-4" /> New Post
        </Link>
      </div>

      {err && (
        <div className="mt-6 rounded-sm border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-200">{err}</div>
      )}

      {busy ? (
        <div className="mt-10 flex items-center gap-3 text-cream/60">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading…
        </div>
      ) : posts.length === 0 ? (
        <div className="mt-10 rounded-sm border border-white/10 bg-white/[0.02] p-12 text-center">
          <p className="text-cream/50">No blog posts yet.</p>
          <Link
            to="/admin/blogs/$id"
            params={{ id: "create" }}
            className="btn-ghost mt-4 inline-flex"
          >
            Create your first post
          </Link>
        </div>
      ) : (
        <div className="mt-8 divide-y divide-white/5 rounded-sm border border-white/10 bg-white/[0.02]">
          {posts.map((post) => (
            <div key={post.id} className="flex items-center gap-4 px-6 py-4">
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-display text-lg text-cream truncate">{post.title}</span>
                  <StatusBadge status={post.status} />
                </div>
                <div className="mt-1 flex items-center gap-3 text-[10px] uppercase tracking-[0.18em] text-cream/40">
                  <span>/blogs/{post.slug}</span>
                  <span>•</span>
                  <span>{post.read_time} read</span>
                  {post.published_at && (
                    <>
                      <span>•</span>
                      <span>{new Date(post.published_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</span>
                    </>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {post.status === "published" && (
                  <Link
                    to="/blogs/$slug"
                    params={{ slug: post.slug }}
                    target="_blank"
                    className="rounded-sm border border-white/10 p-2 text-cream/50 hover:border-gold/40 hover:text-gold transition"
                    title="View live"
                  >
                    <Eye className="h-4 w-4" />
                  </Link>
                )}
                <Link
                  to="/admin/blogs/$id"
                  params={{ id: post.id }}
                  className="rounded-sm border border-white/10 p-2 text-cream/50 hover:border-gold/40 hover:text-gold transition"
                  title="Edit"
                >
                  <Pencil className="h-4 w-4" />
                </Link>
                <button
                  onClick={() => handleDelete(post.id, post.title)}
                  className="rounded-sm border border-white/10 p-2 text-cream/50 hover:border-red-400/40 hover:text-red-300 transition"
                  title="Delete"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  if (status === "published") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[9px] uppercase tracking-widest text-emerald-300">
        <Eye className="h-2.5 w-2.5" /> Published
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-white/5 px-2 py-0.5 text-[9px] uppercase tracking-widest text-cream/50">
      <EyeOff className="h-2.5 w-2.5" /> Draft
    </span>
  );
}
