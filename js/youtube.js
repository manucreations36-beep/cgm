// =========================================================
// youtube.js — OPTIONAL latest-videos strip (CONFIG.features.youtubeFeed).
// Needs the `youtube-feed` Edge Function (see supabase/functions).
// Sermons you add in Admin → Sermons embed with no extra setup.
// =========================================================
import { supabase, logError } from './supabase.js';
import { escapeHTML as h } from './utilities.js';

export async function loadLatestVideos(limit = 3) {
  const mount = document.querySelector('[data-mount="youtube"]');
  if (!mount) return;
  try {
    const { data, error } = await supabase.functions.invoke('youtube-feed', { body: { limit } });
    if (error) throw error;
    if (!data?.videos?.length) return;
    mount.innerHTML = data.videos
      .map((v) => `<a class="card video-card reveal" href="https://www.youtube.com/watch?v=${encodeURIComponent(v.videoId)}" target="_blank" rel="noopener noreferrer">
        <div class="media-thumb"><img src="${h(v.thumbnail || '')}" alt="" loading="lazy"><span class="play-btn" aria-hidden="true"><i class="fa-solid fa-play"></i></span></div>
        <div class="card-body"><h3>${h(v.title)}</h3></div></a>`)
      .join('');
  } catch (error) {
    logError('youtube-feed', error); // the channel button in the page stays as the fallback
  }
}
