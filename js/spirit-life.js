// =========================================================
// spirit-life.js — Spirit Life page: latest devotionals from the blog
// =========================================================
import { supabase, logError } from './supabase.js';
import { loadSiteImages } from './siteImages.js';
import { postCard, mount, hideSection } from './render.js';

export async function init() {
  loadSiteImages();
  const { data, error } = await supabase
    .from('blog_posts')
    .select('id,title,slug,excerpt,featured_image,category,created_at,author')
    .eq('published', true)
    .ilike('category', '%devotion%')
    .order('created_at', { ascending: false })
    .limit(3);
  if (error) logError('devotionals', error);
  hideSection('devotionals', !mount('[data-mount="devotionals"]', data, postCard));
}
