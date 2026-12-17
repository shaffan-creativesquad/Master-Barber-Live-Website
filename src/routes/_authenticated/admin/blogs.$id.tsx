import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState } from "react";
import {
  getAdminBlogPost,
  upsertBlogPost,
  getCloudinarySignature,
} from "@/lib/blog.functions";
import { Loader2, Upload, X, ArrowLeft, Eye, Trash2, Plus } from "lucide-react";

export const Route = createFileRoute("/_authenticated/admin/blogs/$id")({
  head: () => ({
    meta: [
      { title: "Edit Post | Admin | Master Barber NYC" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: BlogEditPage,
});

type SectionBlock = { type: "section"; heading: string; paragraph: string };
type FaqBlock = { type: "faq"; question: string; answer: string };
export type ContentBlock = SectionBlock | FaqBlock;

type FormState = {
  title: string;
  slug: string;
  excerpt: string;
  cover_url: string;
  blocks: ContentBlock[];
  status: "draft" | "published";
  author: string;
  read_time: string;
  meta_title: string;
  meta_description: string;
  focus_keyword: string;
};

const EMPTY: FormState = {
  title: "",
  slug: "",
  excerpt: "",
  cover_url: "",
  blocks: [],
  status: "draft",
  author: "Master Barber NYC",
  read_time: "5 min",
  meta_title: "",
  meta_description: "",
  focus_keyword: "",
};

function parseBlocks(content_md: string): ContentBlock[] {
  try {
    const parsed = JSON.parse(content_md);
    if (Array.isArray(parsed)) return parsed as ContentBlock[];
  } catch {}
  return [];
}

function slugify(text: string) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function extractHref(href: string): string {
  try {
    if (href.startsWith("https://www.google.com/url?")) {
      return new URL(href).searchParams.get("q") ?? href;
    }
  } catch {}
  return href;
}

function htmlToPlainWithLinks(html: string): string {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, "text/html");

  function nodeToText(node: Node): string {
    if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? "";
    const el = node as Element;
    if (el.tagName === "A") {
      const href = extractHref((el as HTMLAnchorElement).getAttribute("href") ?? "");
      const text = (node.textContent ?? "").trim();
      if (href && text && !href.startsWith("mailto:")) return `[${text}](${href})`;
      return node.textContent ?? "";
    }
    if (el.tagName === "BR") return "\n";
    if (el.tagName === "LI") return "- " + Array.from(node.childNodes).map(nodeToText).join("") + "\n";
    if (["P", "DIV", "H1", "H2", "H3", "H4"].includes(el.tagName)) {
      return Array.from(node.childNodes).map(nodeToText).join("") + "\n";
    }
    return Array.from(node.childNodes).map(nodeToText).join("");
  }

  return nodeToText(doc.body).replace(/\n{3,}/g, "\n\n").trim();
}

function makePasteHandler(
  index: number,
  field: string,
  updateBlock: (index: number, patch: Record<string, string>) => void
) {
  return (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const html = e.clipboardData.getData("text/html");
    if (!html) return;
    e.preventDefault();
    const textarea = e.currentTarget;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const current = textarea.value;
    const pasted = htmlToPlainWithLinks(html);
    updateBlock(index, { [field]: current.slice(0, start) + pasted + current.slice(end) });
  };
}

function BlogEditPage() {
  const { id } = Route.useParams();
  const isNew = id === "new" || id === "create";

  const getFn = useServerFn(getAdminBlogPost);
  const saveFn = useServerFn(upsertBlogPost);
  const signFn = useServerFn(getCloudinarySignature);

  const [form, setForm] = useState<FormState>(EMPTY);
  const [postId, setPostId] = useState<string | undefined>(undefined);
  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isNew) return;
    setLoading(true);
    getFn({ data: { id } })
      .then((post) => {
        if (!post) { window.location.href = "/admin/blogs"; return; }
        setPostId(post.id);
        setForm({
          title: post.title,
          slug: post.slug,
          excerpt: post.excerpt,
          cover_url: post.cover_url ?? "",
          blocks: parseBlocks(post.content_md),
          status: post.status as "draft" | "published",
          author: post.author,
          read_time: post.read_time,
          meta_title: post.meta_title ?? "",
          meta_description: post.meta_description ?? "",
          focus_keyword: (post as any).focus_keyword ?? "",
        });
      })
      .catch((e) => setErr(e instanceof Error ? e.message : String(e)))
      .finally(() => setLoading(false));
    /* eslint-disable-next-line */
  }, [id]);

  function set(key: keyof Omit<FormState, "blocks">, value: string) {
    setForm((f) => {
      const next = { ...f, [key]: value };
      if (key === "title" && (f.slug === "" || f.slug === slugify(f.title))) {
        next.slug = slugify(value);
      }
      return next;
    });
  }

  function addBlock(type: "section" | "faq") {
    setForm((f) => ({
      ...f,
      blocks: [
        ...f.blocks,
        type === "section"
          ? { type: "section", heading: "", paragraph: "" }
          : { type: "faq", question: "", answer: "" },
      ],
    }));
  }

  function updateBlock(index: number, patch: Partial<ContentBlock>) {
    setForm((f) => {
      const blocks = [...f.blocks];
      blocks[index] = { ...blocks[index], ...patch } as ContentBlock;
      return { ...f, blocks };
    });
  }

  function removeBlock(index: number) {
    setForm((f) => ({ ...f, blocks: f.blocks.filter((_, i) => i !== index) }));
  }

  function insertBlock(atIndex: number, type: "section" | "faq") {
    setForm((f) => {
      const blocks = [...f.blocks];
      blocks.splice(atIndex, 0,
        type === "section"
          ? { type: "section", heading: "", paragraph: "" }
          : { type: "faq", question: "", answer: "" }
      );
      return { ...f, blocks };
    });
  }

  async function handleUpload(file: File) {
    setUploading(true);
    setErr(null);
    try {
      const { cloudName, apiKey, timestamp, signature, folder } = await signFn();
      const fd = new FormData();
      fd.append("file", file);
      fd.append("api_key", apiKey);
      fd.append("timestamp", String(timestamp));
      fd.append("signature", signature);
      fd.append("folder", folder);
      const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
        method: "POST",
        body: fd,
      });
      if (!res.ok) throw new Error(await res.text());
      const json = await res.json() as { secure_url: string };
      set("cover_url", json.secure_url);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
    setUploading(false);
  }

  async function handleSave(status?: "draft" | "published") {
    setSaving(true);
    setErr(null);
    setSaved(false);
    try {
      const result = await saveFn({
        data: {
          data: {
            id: postId,
            title: form.title,
            slug: form.slug,
            excerpt: form.excerpt,
            cover_url: form.cover_url || null,
            content_md: JSON.stringify(form.blocks),
            takeaways: [],
            status: status ?? form.status,
            author: form.author,
            read_time: form.read_time,
            meta_title: form.meta_title || null,
            meta_description: form.meta_description || null,
            focus_keyword: form.focus_keyword || null,
          },
        },
      });
      if (status === "published") {
        window.location.href = "/admin/blogs?published=1";
      } else if (isNew) {
        window.location.href = `/admin/blogs/${result.id}`;
      } else {
        if (status) setForm((f) => ({ ...f, status: status }));
        setSaved(true);
        setTimeout(() => setSaved(false), 3000);
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
    setSaving(false);
  }

  if (loading) {
    return (
      <div className="flex items-center gap-3 text-cream/60">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading…
      </div>
    );
  }

  return (
    <div className="max-w-3xl">
      <div className="flex items-center gap-4">
        <Link to="/admin/blogs" className="text-cream/50 hover:text-gold transition">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div>
          <div className="eyebrow">{isNew ? "New Post" : "Edit Post"}</div>
          <h1 className="mt-1 font-display text-2xl">{isNew ? "Create Blog Post" : form.title || "Untitled"}</h1>
        </div>
      </div>

      {err && (
        <div className="mt-6 rounded-sm border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-200">{err}</div>
      )}

      <div className="mt-8 space-y-6">
        {/* Title */}
        <Field label="Title" required>
          <input
            value={form.title}
            onChange={(e) => set("title", e.target.value)}
            placeholder="Your blog post title"
            className="w-full rounded-sm border border-white/15 bg-black/40 px-3 py-2 text-sm text-cream placeholder:text-cream/30 focus:outline-none focus:border-gold/40 w-full"
          />
        </Field>

        {/* Slug */}
        <Field label="Slug (URL)" hint={`/blogs/${form.slug || "your-slug"}`}>
          <input
            value={form.slug}
            onChange={(e) => set("slug", slugify(e.target.value))}
            placeholder="your-post-slug"
            className="w-full rounded-sm border border-white/15 bg-black/40 px-3 py-2 text-sm text-cream placeholder:text-cream/30 focus:outline-none focus:border-gold/40 w-full font-mono text-sm"
          />
        </Field>

        {/* Excerpt */}
        <Field label="Excerpt" hint="Shown on the blog listing page">
          <textarea
            value={form.excerpt}
            onChange={(e) => set("excerpt", e.target.value)}
            rows={3}
            placeholder="A short summary of this post…"
            className="w-full rounded-sm border border-white/15 bg-black/40 px-3 py-2 text-sm text-cream placeholder:text-cream/30 focus:outline-none focus:border-gold/40 w-full resize-none"
          />
        </Field>

        {/* Cover Image */}
        <Field label="Cover Image">
          {form.cover_url ? (
            <div className="relative">
              <img src={form.cover_url} alt="Cover" className="h-48 w-full rounded-sm object-cover border border-white/10" />
              <button
                onClick={() => set("cover_url", "")}
                className="absolute right-2 top-2 rounded-full border border-white/20 bg-black/60 p-1 text-cream/70 hover:text-red-300 transition"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div
              onClick={() => fileRef.current?.click()}
              className="flex h-32 cursor-pointer flex-col items-center justify-center gap-2 rounded-sm border border-dashed border-white/20 text-cream/50 transition hover:border-gold/40 hover:text-gold"
            >
              {uploading ? (
                <><Loader2 className="h-5 w-5 animate-spin" /><span className="text-xs">Uploading…</span></>
              ) : (
                <><Upload className="h-5 w-5" /><span className="text-xs uppercase tracking-widest">Click to upload</span></>
              )}
            </div>
          )}
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) handleUpload(f); }}
          />
        </Field>

        {/* Block Editor */}
        <div>
          <div className="block text-[10px] uppercase tracking-[0.24em] text-cream/60 mb-3">Content</div>
          <div>
            {form.blocks.length === 0 && (
              <p className="text-xs text-cream/30 text-center py-4">No content blocks yet. Add a section or FAQ below.</p>
            )}
            {form.blocks.map((block, i) => (
              <div key={i}>
                {/* Insert row before each block */}
                <InsertRow onInsert={(type) => insertBlock(i, type)} />
                <div className="rounded-sm border border-white/15 bg-black/20 p-4">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-[9px] uppercase tracking-[0.28em] text-gold/70">
                      {block.type === "section" ? "Section" : "FAQ"}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeBlock(i)}
                      className="text-cream/30 hover:text-red-400 transition"
                      aria-label="Delete block"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  {block.type === "section" ? (
                    <div className="space-y-3">
                      <input
                        value={block.heading}
                        onChange={(e) => updateBlock(i, { heading: e.target.value })}
                        placeholder="Section heading"
                        className="w-full rounded-sm border border-white/15 bg-black/40 px-3 py-2 text-sm text-cream placeholder:text-cream/30 focus:outline-none focus:border-gold/40"
                      />
                      <textarea
                        value={block.paragraph}
                        onChange={(e) => updateBlock(i, { paragraph: e.target.value })}
                        onPaste={makePasteHandler(i, "paragraph", updateBlock)}
                        rows={4}
                        placeholder={"Section paragraph…\n\nFor a list:\n- Item one\n- Item two"}
                        className="w-full rounded-sm border border-white/15 bg-black/40 px-3 py-2 text-sm text-cream placeholder:text-cream/30 focus:outline-none focus:border-gold/40 resize-y"
                      />
                      <p className="text-[10px] text-cream/30">Subheading: <code className="bg-white/10 px-1">## </code> · Bullet: <code className="bg-white/10 px-1">- </code> · Link: <code className="bg-white/10 px-1">[text](url)</code> · Paste from Google Docs — links auto-captured</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <input
                        value={block.question}
                        onChange={(e) => updateBlock(i, { question: e.target.value })}
                        placeholder="Question"
                        className="w-full rounded-sm border border-white/15 bg-black/40 px-3 py-2 text-sm text-cream placeholder:text-cream/30 focus:outline-none focus:border-gold/40"
                      />
                      <textarea
                        value={block.answer}
                        onChange={(e) => updateBlock(i, { answer: e.target.value })}
                        onPaste={makePasteHandler(i, "answer", updateBlock)}
                        rows={3}
                        placeholder="Answer…"
                        className="w-full rounded-sm border border-white/15 bg-black/40 px-3 py-2 text-sm text-cream placeholder:text-cream/30 focus:outline-none focus:border-gold/40 resize-y"
                      />
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={() => addBlock("section")}
              className="inline-flex items-center gap-1.5 rounded-sm border border-white/15 px-3 py-1.5 text-xs text-cream/70 hover:border-gold/40 hover:text-gold transition"
            >
              <Plus className="h-3.5 w-3.5" /> Add Section
            </button>
            <button
              type="button"
              onClick={() => addBlock("faq")}
              className="inline-flex items-center gap-1.5 rounded-sm border border-white/15 px-3 py-1.5 text-xs text-cream/70 hover:border-gold/40 hover:text-gold transition"
            >
              <Plus className="h-3.5 w-3.5" /> Add FAQ
            </button>
          </div>
        </div>


        {/* Meta row */}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Author">
            <input
              value={form.author}
              onChange={(e) => set("author", e.target.value)}
              placeholder="Master Barber NYC"
              className="w-full rounded-sm border border-white/15 bg-black/40 px-3 py-2 text-sm text-cream placeholder:text-cream/30 focus:outline-none focus:border-gold/40 w-full"
            />
          </Field>
          <Field label="Read Time">
            <input
              value={form.read_time}
              onChange={(e) => set("read_time", e.target.value)}
              placeholder="5 min"
              className="w-full rounded-sm border border-white/15 bg-black/40 px-3 py-2 text-sm text-cream placeholder:text-cream/30 focus:outline-none focus:border-gold/40 w-full"
            />
          </Field>
        </div>

        {/* SEO */}
        <div className="rounded-sm border border-white/10 bg-white/[0.02] p-5 space-y-4">
          <div className="text-[10px] uppercase tracking-[0.28em] text-gold/60">SEO</div>
          <Field label="Focus Keyword" hint="Primary search term this post targets (e.g. 'barbershop Brooklyn').">
            <input
              value={form.focus_keyword}
              onChange={(e) => set("focus_keyword", e.target.value)}
              maxLength={80}
              placeholder="e.g. barbershop Brooklyn"
              className="w-full rounded-sm border border-white/15 bg-black/40 px-3 py-2 text-sm text-cream placeholder:text-cream/30 focus:outline-none focus:border-gold/40"
            />
          </Field>
          <Field label="Meta Title" hint="Shown in browser tab and Google results. Leave blank to use post title.">
            <input
              value={form.meta_title}
              onChange={(e) => set("meta_title", e.target.value)}
              maxLength={70}
              placeholder={form.title || "Post title"}
              className="w-full rounded-sm border border-white/15 bg-black/40 px-3 py-2 text-sm text-cream placeholder:text-cream/30 focus:outline-none focus:border-gold/40"
            />
            <p className="mt-1 text-right text-[10px] text-cream/30">{form.meta_title.length}/70</p>
          </Field>
          <Field label="Meta Description" hint="Shown below the title in Google results. Aim for 120–160 characters.">
            <textarea
              value={form.meta_description}
              onChange={(e) => set("meta_description", e.target.value)}
              rows={3}
              maxLength={160}
              placeholder={form.excerpt || "A brief description for search engines…"}
              className="w-full rounded-sm border border-white/15 bg-black/40 px-3 py-2 text-sm text-cream placeholder:text-cream/30 focus:outline-none focus:border-gold/40 resize-none"
            />
            <p className="mt-1 text-right text-[10px] text-cream/30">{form.meta_description.length}/160</p>
          </Field>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center gap-3 border-t border-white/10 pt-6">
          <button
            onClick={() => handleSave("published")}
            disabled={saving || !form.title || !form.slug}
            className="btn-gold disabled:opacity-40"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {form.status === "published" ? "Save Changes" : "Publish"}
          </button>
          {form.status === "published" && form.slug && (
            <Link
              to="/blogs/$slug"
              params={{ slug: form.slug }}
              target="_blank"
              className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-cream/50 hover:text-gold transition"
            >
              <Eye className="h-3.5 w-3.5" /> View Live
            </Link>
          )}
          {saved && (
            <span className="text-xs text-emerald-400 uppercase tracking-widest">Saved ✓</span>
          )}
        </div>
      </div>
    </div>
  );
}

function InsertRow({ onInsert }: { onInsert: (type: "section" | "faq") => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="group relative flex items-center gap-2 py-1.5">
      <div className="h-px flex-1 bg-white/8 group-hover:bg-white/15 transition" />
      {open ? (
        <>
          <button
            type="button"
            onClick={() => { onInsert("section"); setOpen(false); }}
            className="rounded-sm border border-white/20 bg-black/60 px-2 py-0.5 text-[10px] uppercase tracking-widest text-cream/60 hover:border-gold/40 hover:text-gold transition"
          >
            + Section
          </button>
          <button
            type="button"
            onClick={() => { onInsert("faq"); setOpen(false); }}
            className="rounded-sm border border-white/20 bg-black/60 px-2 py-0.5 text-[10px] uppercase tracking-widest text-cream/60 hover:border-gold/40 hover:text-gold transition"
          >
            + FAQ
          </button>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="text-cream/30 hover:text-cream/60 transition text-xs px-1"
          >
            ✕
          </button>
        </>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="opacity-0 group-hover:opacity-100 transition rounded-full border border-white/20 bg-black/60 px-2 py-0.5 text-[10px] text-cream/50 hover:border-gold/40 hover:text-gold"
        >
          + Insert
        </button>
      )}
      <div className="h-px flex-1 bg-white/8 group-hover:bg-white/15 transition" />
    </div>
  );
}

function Field({ label, hint, required, children }: { label: string; hint?: string; required?: boolean; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-[10px] uppercase tracking-[0.24em] text-cream/60 mb-2">
        {label}{required && <span className="ml-1 text-gold">*</span>}
      </label>
      {children}
      {hint && <p className="mt-1.5 text-[10px] text-cream/35">{hint}</p>}
    </div>
  );
}
