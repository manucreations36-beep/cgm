// =========================================================
// initiate-payment  (OPTIONAL — only used when CONFIG.features.onlinePayments = true)
//
// Starts a Paystack checkout for an existing giving pledge.
// SECURITY: the amount and email are read from the database row, never trusted
// from the browser, so a visitor cannot pay less than they pledged.
//
// Deploy : supabase functions deploy initiate-payment
// Secret : supabase secrets set PAYSTACK_SECRET_KEY=sk_live_xxx
// (SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided automatically.)
// =========================================================
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.117.3';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const secret = Deno.env.get('PAYSTACK_SECRET_KEY');
    if (!secret) return json({ error: 'Online payments are not configured.' }, 503);

    const { donation_id } = await req.json();
    if (!donation_id) return json({ error: 'donation_id is required' }, 400);

    const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const { data: donation, error } = await db
      .from('donations')
      .select('id, amount, currency, email, status, payment_reference')
      .eq('id', donation_id)
      .maybeSingle();
    if (error || !donation) return json({ error: 'Pledge not found' }, 404);
    if (donation.status !== 'pledged') return json({ error: 'This pledge has already been processed' }, 409);
    if (!donation.email) return json({ error: 'An email address is required for online payment' }, 400);

    const origin = req.headers.get('origin') ?? '';
    const res = await fetch('https://api.paystack.co/transaction/initialize', {
      method: 'POST',
      headers: { Authorization: `Bearer ${secret}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: donation.email,
        amount: Math.round(Number(donation.amount) * 100), // Paystack uses the smallest currency unit
        currency: donation.currency || 'KES',
        metadata: { donation_id: donation.id },
        callback_url: `${origin}/give.html?paid=1`,
      }),
    });
    const body = await res.json();
    if (!res.ok || !body.status) return json({ error: body.message || 'Paystack could not start the payment' }, 502);

    await db.from('donations').update({ payment_reference: body.data.reference }).eq('id', donation.id);
    return json({ authorization_url: body.data.authorization_url, reference: body.data.reference });
  } catch (err) {
    return json({ error: (err as Error).message || 'Unexpected error' }, 500);
  }
});
