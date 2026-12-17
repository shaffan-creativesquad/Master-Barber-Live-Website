CREATE TABLE IF NOT EXISTS public.blog_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  slug text NOT NULL,
  excerpt text NOT NULL DEFAULT '',
  cover_url text,
  content_md text NOT NULL DEFAULT '',
  takeaways jsonb NOT NULL DEFAULT '[]',
  status text NOT NULL DEFAULT 'draft',
  author text NOT NULL DEFAULT 'Master Barber NYC',
  read_time text NOT NULL DEFAULT '5 min',
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT blog_posts_slug_unique UNIQUE (slug)
);
