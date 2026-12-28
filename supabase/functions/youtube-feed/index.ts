// =========================================================
// youtube-feed  (OPTIONAL — only used when CONFIG.features.youtubeFeed = true)
//
// Returns the channel's latest uploads using the YouTube Data API v3.
// The API key stays on the server; results are cached in memory for 30 minutes
// to stay far below the free quota.
//
// Deploy : supabase functions deploy youtube-feed
// Secret : supabase secrets set YOUTUBE_API_KEY=xxxx
// =========================================================
const HANDLE = '@ChristGlobalMission-r3c';
const TTL = 30 * 60 * 1000;
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

let cache: { at: number; videos: unknown[] } | null = null;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const { limit = 3 } = await req.json().catch(() => ({}));
    const n = Math.min(Math.max(Number(limit) || 3, 1), 12);
    if (cache && Date.now() - cache.at < TTL) return json({ videos: cache.videos.slice(0, n) });

    const key = Deno.env.get('YOUTUBE_API_KEY');
    if (!key) return json({ videos: [], error: 'YOUTUBE_API_KEY is not set' });

    // handle → channel → uploads playlist
    const ch = await (await fetch(`https://www.googleapis.com/youtube/v3/channels?part=contentDetails&forHandle=${encodeURIComponent(HANDLE)}&key=${key}`)).json();
    const uploads = ch.items?.[0]?.contentDetails?.relatedPlaylists?.uploads;
    if (!uploads) return json({ videos: [], error: 'Channel not found' });

    const list = await (await fetch(`https://www.googleapis.com/youtube/v3/playlistItems?part=snippet&maxResults=12&playlistId=${uploads}&key=${key}`)).json();
    const videos = (list.items ?? []).map((i: any) => ({
      videoId: i.snippet.resourceId.videoId,
      title: i.snippet.title,
      thumbnail: i.snippet.thumbnails?.medium?.url ?? i.snippet.thumbnails?.default?.url ?? '',
    }));
    cache = { at: Date.now(), videos };
    return json({ videos: videos.slice(0, n) });
  } catch (err) {
    return json({ videos: [], error: (err as Error).message }, 500);
  }
});
