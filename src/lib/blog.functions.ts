import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import type { ArticleBlock } from "./blog-content";

export type DbPost = {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  cover_url: string | null;
  content_md: string;
  takeaways: string[];
  status: string;
  author: string;
  read_time: string;
  meta_title: string | null;
  meta_description: string | null;
  focus_keyword: string | null;
  published_at: string | null;
  created_at: string;
  updated_at: string;
};

export function parseMd(md: string): ArticleBlock[] {
  const lines = md.split("\n");
  const blocks: ArticleBlock[] = [];
  let listBuffer: string[] = [];

  function flushList() {
    if (listBuffer.length > 0) {
      blocks.push({ type: "list", items: [...listBuffer] });
      listBuffer = [];
    }
  }

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) { flushList(); continue; }
    if (trimmed.startsWith("## ")) {
      flushList();
      blocks.push({ type: "h2", text: trimmed.slice(3) });
    } else if (trimmed.startsWith("> ")) {
      flushList();
      blocks.push({ type: "quote", text: trimmed.slice(2) });
    } else if (trimmed.startsWith("- ")) {
      listBuffer.push(trimmed.slice(2));
    } else {
      flushList();
      blocks.push({ type: "p", text: trimmed });
    }
  }
  flushList();
  return blocks;
}

async function requireAdminOrBlogger(userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("user_roles").select("role").eq("user_id", userId);
  const roles = (data ?? []).map((r) => r.role as string);
  if (!roles.includes("admin") && !roles.includes("blogger")) {
    throw new Error("Access required");
  }
}

async function requireAdmin(userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("user_roles").select("role").eq("user_id", userId).eq("role", "admin").maybeSingle();
  if (!data) throw new Error("Admin access required");
}

export const getPublicBlogPosts = createServerFn({ method: "GET" })
  .handler(async () => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("blog_posts")
      .select("*")
      .eq("status", "published")
      .order("published_at", { ascending: false });
    if (error) throw error;
    return (data ?? []) as DbPost[];
  });

export const getPublicBlogPost = createServerFn({ method: "GET" })
  .validator(z.object({ slug: z.string() }))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: post } = await supabaseAdmin
      .from("blog_posts")
      .select("*")
      .eq("slug", data.slug)
      .eq("status", "published")
      .maybeSingle();
    return (post ?? null) as DbPost | null;
  });

export const getAdminBlogPosts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdminOrBlogger(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("blog_posts")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw error;
    return (data ?? []) as DbPost[];
  });

export const getAdminBlogPost = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator(z.object({ id: z.string() }))
  .handler(async ({ context, data }) => {
    await requireAdminOrBlogger(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: post } = await supabaseAdmin
      .from("blog_posts").select("*").eq("id", data.id).maybeSingle();
    return (post ?? null) as DbPost | null;
  });

const PostInput = z.object({
  id: z.string().optional(),
  title: z.string().min(1),
  slug: z.string().min(1),
  excerpt: z.string().default(""),
  cover_url: z.string().nullable().default(null),
  content_md: z.string().default(""),
  takeaways: z.array(z.string()).default([]),
  status: z.enum(["draft", "published"]).default("draft"),
  author: z.string().default("Master Barber NYC"),
  read_time: z.string().default("5 min"),
  meta_title: z.string().nullable().default(null),
  meta_description: z.string().nullable().default(null),
  focus_keyword: z.string().nullable().default(null),
});

export const upsertBlogPost = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(z.object({ data: PostInput }))
  .handler(async ({ context, data: { data: post } }) => {
    await requireAdminOrBlogger(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const payload: Record<string, unknown> = {
      title: post.title,
      slug: post.slug,
      excerpt: post.excerpt,
      cover_url: post.cover_url,
      content_md: post.content_md,
      takeaways: post.takeaways,
      status: post.status,
      author: post.author,
      read_time: post.read_time,
      meta_title: post.meta_title || null,
      meta_description: post.meta_description || null,
      focus_keyword: post.focus_keyword || null,
      updated_at: new Date().toISOString(),
    };

    if (post.id) {
      if (post.status === "published") {
        const { data: existing } = await supabaseAdmin
          .from("blog_posts").select("published_at").eq("id", post.id).single();
        if (!existing?.published_at) payload.published_at = new Date().toISOString();
      }
      const { error } = await supabaseAdmin.from("blog_posts").update(payload).eq("id", post.id);
      if (error) throw error;
      return { id: post.id };
    } else {
      if (post.status === "published") payload.published_at = new Date().toISOString();
      const { data: row, error } = await supabaseAdmin
        .from("blog_posts").insert(payload).select("id").single();
      if (error) throw error;
      return { id: row.id as string };
    }
  });

export const deleteBlogPost = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(z.object({ id: z.string() }))
  .handler(async ({ context, data }) => {
    await requireAdminOrBlogger(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("blog_posts").delete().eq("id", data.id);
    if (error) throw error;
    return { ok: true };
  });

export const getCloudinarySignature = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdminOrBlogger(context.userId);
    const crypto = await import("crypto");
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
    const apiKey = process.env.CLOUDINARY_API_KEY;
    const apiSecret = process.env.CLOUDINARY_API_SECRET;
    if (!cloudName || !apiKey || !apiSecret) {
      throw new Error("Missing env vars: CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET");
    }
    const timestamp = Math.floor(Date.now() / 1000);
    const folder = "blog";
    const toSign = `folder=${folder}&timestamp=${timestamp}`;
    const signature = crypto.default.createHash("sha256").update(toSign + apiSecret).digest("hex");
    return { cloudName, apiKey, timestamp, signature, folder };
  });
