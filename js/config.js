// =========================================================
// config.js — the ONLY file you must edit to connect the site.
//
// Supabase Dashboard → Project Settings → API:
//   • Project URL            → SUPABASE_URL
//   • publishable / anon key → SUPABASE_KEY   (safe to expose; RLS protects data)
// NEVER put the service_role / secret key in this file.
// =========================================================
export const CONFIG = {
  SUPABASE_URL: 'https://bcktmlcxlunudwujaegv.supabase.co',
  SUPABASE_KEY: 'sb_publishable_QZTwHapF5ew7ptYreQeq2A_alwy-1mE',

  MEDIA_BUCKET: 'site-media', // images (public)
  DOCS_BUCKET: 'documents',   // downloadable files (public)
  MEMBER_BUCKET: 'member-files', // confidential attachments (PRIVATE — members only)

  // Optional features. Leave false until the matching backend piece is set up.
  features: {
    onlinePayments: false, // true → Paystack checkout (deploy initiate-payment + payment-webhook functions)
    youtubeFeed: false,    // true → latest channel videos on Home (deploy youtube-feed function)
    facebookFeed: true,    // Facebook Page plugin on Home (loads only when scrolled into view)
    googleSignIn: false,   // true → "Continue with Google" on login (enable Google in Supabase Auth)
    analytics: false,      // true → page-view counter (run sql/optional_analytics.sql)
  },
};

export function isConfigured() {
  return (
    !CONFIG.SUPABASE_URL.includes('YOUR-PROJECT-REF') &&
    !CONFIG.SUPABASE_KEY.startsWith('YOUR-')
  );
}
