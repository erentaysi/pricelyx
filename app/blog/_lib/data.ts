import { cache } from 'react';
import { supabase } from '@/lib/supabase';
import { SITE_URL } from '@/lib/routes';
import { canonicalSlugFor, isListedBlog } from './quality';

export type BlogRow = {
  title: string;
  slug: string;
  excerpt: string | null;
  content: string | null;
  image_url: string | null;
  published_at: string | null;
  created_at: string | null;
};

const COLUMNS = 'title, slug, excerpt, content, image_url, published_at, created_at';

export const BLOG_FALLBACK_IMAGE = 'https://images.unsplash.com/photo-1518770660439-4636190af475?w=1600&q=80';
export const PUBLISHER_LOGO = `${SITE_URL}/logo.png`;

export const blogUrl = (slug: string) => `${SITE_URL}/blog/${canonicalSlugFor(slug)}`;

/** generateMetadata ve sayfa aynı render'da tek sorgu yapsın diye cache'lenir. */
export const getBlogBySlug = cache(async (slug: string): Promise<BlogRow | null> => {
  const { data } = await supabase.from('blogs').select(COLUMNS).eq('slug', slug).maybeSingle();
  return (data as BlogRow) || null;
});

/** Listelenebilir (indexlenebilir, çift olmayan) yazılar, yeniden eskiye. */
export const getListedBlogs = cache(async (): Promise<BlogRow[]> => {
  const { data } = await supabase
    .from('blogs')
    .select(COLUMNS)
    .not('slug', 'is', null)
    .order('published_at', { ascending: false });
  return ((data as BlogRow[]) || []).filter((b) => isListedBlog(b.content, b.slug));
});

/** JSON-LD'yi <script> içine güvenli gömmek için. */
export function jsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

export function plainExcerpt(blog: Pick<BlogRow, 'excerpt' | 'content'>, max = 160): string {
  const base = (blog.excerpt && blog.excerpt.length >= 50 ? blog.excerpt : blog.content || blog.excerpt || '')
    .replace(/^#+\s.*$/gm, '')
    .replace(/[*_`>#\[\]]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return base.length > max ? `${base.slice(0, max - 1).replace(/\s+\S*$/, '')}…` : base;
}
