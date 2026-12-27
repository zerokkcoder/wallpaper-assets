export interface MetricsEnv {
  GA4_MEASUREMENT_ID?: string;
  GA4_API_SECRET?: string;
}

export function attribution(cookie: string) {
  const value = /(?:^|; *)pf_metrics=([\w.-]+)(?:;|$)/.exec(cookie)?.[1];
  const parts = /^([0-9]{1,20}\.[0-9]{1,20})-(\d{1,12})-(sample|control|all|none)$/.exec(value ?? "");
  if (parts) return { client_id: parts[1], session_id: Number(parts[2]), sample_group: parts[3] };
}

export async function measure(env: MetricsEnv, context: ReturnType<typeof attribution>, pack: string,
  order?: { orderId: string; total?: { amount: string; currency: string } }) {
  const id = env.GA4_MEASUREMENT_ID;
  if (!context || !id || !/^G-[A-Z0-9]+$/.test(id) || !env.GA4_API_SECRET) return;
  const { client_id, ...params } = context;
  const total = order?.total;
  if (order && (!total || !/^\d+(?:\.\d+)?$/.test(total.amount) || !Number.isFinite(Number(total.amount)))) return;
  const event = order && total ? {
    name: "purchase", params: { ...params, transaction_id: order.orderId, pack_id: pack,
      value: Number(total.amount), currency: total.currency, engagement_time_msec: 1,
      items: [{ item_id: pack, quantity: 1, price: Number(total.amount) }] },
  } : { name: "download_pack_click", params: { ...params, pack_id: pack } };
  try {
    const query = new URLSearchParams({ measurement_id: id, api_secret: env.GA4_API_SECRET });
    const response = await fetch("https://www.google-analytics.com/mp/collect?" + query, {
      method: "POST", headers: {"Content-Type":"application/json"}, signal: AbortSignal.timeout(4000),
      body: JSON.stringify({ client_id, events: [event] }),
    });
    if (!response.ok) console.warn("Measurement rejected", response.status);
  } catch { console.warn("Measurement unavailable"); }
}
