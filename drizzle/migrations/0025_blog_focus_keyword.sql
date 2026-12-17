ALTER TABLE public.blog_posts
  ADD COLUMN IF NOT EXISTS focus_keyword text;
