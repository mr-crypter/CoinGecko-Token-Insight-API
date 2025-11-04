const { createClient } = require('@supabase/supabase-js');

let supabase = null;
function getClient() {
  if (supabase) return supabase;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_KEY;
  if (!url || !key) return null;
  supabase = createClient(url, key, { auth: { persistSession: false } });
  return supabase;
}

async function saveInsight({ token_id, vs_currency, market_data, ai_insight }) {
  const client = getClient();
  if (!client) return null;
  const payload = {
    token_id,
    vs_currency,
    market_data,
    ai_insight,
  };
  const { data, error } = await client.from('token_insights').insert(payload).select('id').single();
  if (error) throw error;
  return data;
}

module.exports = { saveInsight };


