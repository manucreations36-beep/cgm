// =========================================================
// payment-webhook  (OPTIONAL — pairs with initiate-payment)
//
// Paystack calls this URL when a payment succeeds or fails. We verify Paystack's
// signature, then mark the matching pledge 'paid' or 'failed'.
//
// Deploy : supabase functions deploy payment-webhook --no-verify-jwt
// Secret : supabase secrets set PAYSTACK_SECRET_KEY=sk_live_xxx
// Then in Paystack → Settings → API Keys & Webhooks, set the webhook URL to
//   https://<project-ref>.supabase.co/functions/v1/payment-webhook
// =========================================================
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.117.3';

const hex = (buf: ArrayBuffer) => Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');

async function sign(secret: string, message: string) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-512' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message)));
}
// constant-time comparison
const safeEqual = (a: string, b: string) => a.length === b.length && a.split('').reduce((d, c, i) => d | (c.charCodeAt(0) ^ b.charCodeAt(i)), 0) === 0;

Deno.serve(async (req) => {
  const secret = Deno.env.get('PAYSTACK_SECRET_KEY');
  if (!secret) return new Response('Not configured', { status: 503 });
  try {
    const raw = await req.text();
    if (!safeEqual(req.headers.get('x-paystack-signature') ?? '', await sign(secret, raw))) {
      return new Response('Invalid signature', { status: 401 });
    }
    const event = JSON.parse(raw);
    const status = event.event === 'charge.success' ? 'paid' : event.event === 'charge.failed' ? 'failed' : null;
    if (status) {
      const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
      await db.from('donations').update({ status }).eq('payment_reference', event.data.reference);
    }
    return new Response('ok');
  } catch (err) {
    console.error(err);
    return new Response('error', { status: 500 });
  }
});
