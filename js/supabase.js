// =========================================================
// supabase.js, the single Supabase client + storage helpers.
//   import { supabase } from './supabase.js';
// =========================================================
import { createClient } from './vendor/supabase-js.js';
import { CONFIG, isConfigured } from './config.js';

if (!isConfigured()) {
  console.error(
    '[CGM] Supabase is not configured. Open js/config.js and set SUPABASE_URL and SUPABASE_KEY. ' +
      'Until then pages will show empty states.'
  );
}

// New-style "sb_publishable_…" keys are not JWTs, so they must be sent in the
// `apikey` header only, never as a Bearer token. A signed-in user's real JWT
// is left untouched.
export function keyAwareFetch(key, baseFetch = (...a) => fetch(...a)) {
  const isOpaque = key.startsWith('sb_publishable_') || key.startsWith('sb_secret_');
  return (input, init = {}) => {
    const headers = new Headers(init.headers || (input instanceof Request ? input.headers : undefined));
    if (isOpaque && headers.get('Authorization') === `Bearer ${key}`) headers.delete('Authorization');
    headers.set('apikey', key);
    return baseFetch(input, { ...init, headers });
  };
}

export const supabase = createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_KEY, {
  global: { fetch: keyAwareFetch(CONFIG.SUPABASE_KEY) },
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});

export function logError(context, error) {
  if (error) console.error(`[CGM:${context}]`, error.message || error);
  return error;
}

// ---------- Images & files ----------
export function storagePublicUrl(path, bucket = CONFIG.MEDIA_BUCKET) {
  if (!path) return '';
  return `${CONFIG.SUPABASE_URL}/storage/v1/object/public/${bucket}/${path}`;
}

/**
 * Turns whatever is stored in an image column into a usable URL.
 *  - full URLs                        → unchanged
 *  - "/api/public/site-media?path=X"  → real Supabase Storage URL (legacy format)
 *  - "/__l5e/…" (old preview-only)    → '' so the page falls back gracefully
 *  - local paths ("assets/…")         → unchanged
 */
export function resolveImageUrl(value) {
  if (!value || typeof value !== 'string') return '';
  if (/^(https?:|data:|blob:)/i.test(value)) return value;
  const legacy = value.match(/^\/api\/public\/site-media\?path=(.+)$/);
  if (legacy) return storagePublicUrl(decodeURIComponent(legacy[1]));
  if (value.startsWith('/__l5e/')) return '';
  return value;
}

export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_DOC_BYTES = 25 * 1024 * 1024;

/** Staff-only: uploads a file to Storage and returns its public URL. */
// Shrinks photos in the browser before upload: at most 1600px on the long side, saved as WebP.
async function shrinkImage(file) {
  if (file.type === 'image/gif' || typeof createImageBitmap !== 'function') return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((done) => canvas.toBlob(done, 'image/webp', 0.8));
    if (!blob || blob.type !== 'image/webp' || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.[^.]*$/, '') + '.webp', { type: 'image/webp' });
  } catch {
    return file; // if it can't be processed, upload the original
  }
}

export async function uploadFile(file, { bucket = CONFIG.MEDIA_BUCKET, kind = 'image', returnPath = false } = {}) {
  if (!file) throw new Error('No file chosen');
  if (kind === 'image') {
    if (!IMAGE_TYPES.includes(file.type)) throw new Error('Choose a JPG, PNG, WebP or GIF image');
    if (file.size > MAX_IMAGE_BYTES) throw new Error('Images must be 5 MB or smaller');
  } else if (file.size > MAX_DOC_BYTES) {
    throw new Error('Files must be 25 MB or smaller');
  }
  if (kind === 'image') file = await shrinkImage(file);
  const dot = file.name.lastIndexOf('.');
  const ext = (dot > -1 ? file.name.slice(dot + 1) : 'bin').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5) || 'bin';
  const stem =
    file.name.slice(0, dot > -1 ? dot : undefined).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'file';
  const path = `uploads/${crypto.randomUUID()}-${stem}.${ext}`;
  const { error } = await supabase.storage.from(bucket).upload(path, file, {
    contentType: file.type || undefined,
    cacheControl: '31536000',
    upsert: false,
  });
  if (error) throw new Error('Upload failed: ' + error.message);
  return returnPath ? path : storagePublicUrl(path, bucket); // private buckets have no public URL
}
