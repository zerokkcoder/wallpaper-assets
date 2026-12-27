/// <reference types="@cloudflare/workers-types" />
import { DurableObject } from "cloudflare:workers";
import { WaffoPancake, WaffoPancakeError, verifyWebhook, type WebhookEventData } from "@waffo/pancake-ts";
import catalog from "../../catalog.json";
import { parseCatalog } from "./lib/catalog";
import { renderCheckoutPage } from "./lib/checkout-page";

import { attribution, measure, type MetricsEnv } from "./lib/measurement";

interface Env extends MetricsEnv {
  WAFFO_MERCHANT_ID?: string;
  WAFFO_PRIVATE_KEY?: string;
  WAFFO_LIVE_PRIVATE_KEY?: string;
  ASSETS: Fetcher;
  ORDERS: DurableObjectNamespace<WaffoOrder>;
  LISTENER_PUBLIC_KEY?: string;
}

interface Checkout {
  analytics?: ReturnType<typeof attribution>;
  token: string;
  packId: string;
  productId: string;
  currency: string;
  environment: "test" | "prod";
}

interface CompletedOrder {
  eventId: string;
  orderId: string;
  total?: { amount: string; currency: string };
}

const checkoutPath = "/api/checkout/waffo";
const checkoutIdPattern = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;
const packIdPattern = /^pack-[0-9]{8}-[0-9]{6}$/;
const releaseDownloads = "https://github.com/zerokkcoder/wallpaper-assets/releases/download";
const packs = new Map(parseCatalog(catalog).map((pack) => [pack.id, pack]));
const privateHeaders = { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer", "X-Robots-Tag": "noindex" };

export class WaffoOrder extends DurableObject<Env> {
  async start(checkout: Checkout) {
    await this.ctx.storage.put("checkout", checkout);
    await this.ctx.storage.setAlarm(Date.now() + 7 * 86_400_000);
  }

  async complete(eventId: string, orderId: string, currency: string, environment: Checkout["environment"],
    productId?: string, chargedAmount?: string) {
    const result = await this.ctx.storage.transaction(async (transaction) => {
      const checkout = await transaction.get<Checkout>("checkout");
      if (!checkout || (checkout.environment ?? "test") !== environment ||
          checkout.currency !== currency || (productId && checkout.productId !== productId)) {
        return "unmatched";
      }
      if (await transaction.get("order")) return "duplicate";
      const total = typeof chargedAmount === "string" ? { amount: chargedAmount, currency } : undefined;
      await transaction.put<CompletedOrder>("order", { eventId, orderId, total });
      return checkout;
    });
    if (typeof result === "string") return result;
    if (environment === "prod" && chargedAmount) {
      this.ctx.waitUntil(measure(this.env, result.analytics, result.packId, {
        orderId, total: { amount: chargedAmount, currency },
      }));
    }
    return "received";
  }

  async status(token: string) {
    const checkout = await this.ctx.storage.get<Checkout>("checkout");
    if (!checkout || checkout.token !== token) return undefined;
    const order = await this.ctx.storage.get<CompletedOrder>("order");
    return { packId: checkout.packId, environment: checkout.environment ?? "test", order };
  }

  async alarm() {
    await this.ctx.storage.deleteAll();
  }
}

function reply(message: string, status: number) {
  return new Response(message, { status, headers: privateHeaders });
}

function originalZipUrl(packId: string) {
  if (!packIdPattern.test(packId)) return undefined;
  return `${releaseDownloads}/${packId}/${packId}_4K_Pack.zip`;
}

function checkoutCookies(request: Request) {
  const cookies = new Map<string, string>();
  for (const cookie of request.headers.get("Cookie")?.split(";") ?? []) {
    const [name, token] = cookie.trim().split("=", 2);
    if (!name.startsWith("waffo_")) continue;
    const id = name.slice("waffo_".length);
    if (checkoutIdPattern.test(id) && checkoutIdPattern.test(token)) cookies.set(id, token);
  }
  return cookies;
}

async function* readBrowserOrders(request: Request, env: Env, preferredId?: string) {
  const cookies = checkoutCookies(request);
  const preferredToken = preferredId ? cookies.get(preferredId) : undefined;
  if (preferredId && preferredToken) cookies.delete(preferredId);
  const checkouts = [...cookies].reverse();
  if (preferredId && preferredToken) checkouts.unshift([preferredId, preferredToken]);
  for (let offset = 0; offset < checkouts.length; offset += 6) {
    const orders = await Promise.all(checkouts.slice(offset, offset + 6).map(async ([id, token]) => {
      const checkout = await env.ORDERS.getByName(id).status(token);
      if (checkout?.order) {
        return { checkoutId: id, orderId: checkout.order.orderId, packId: checkout.packId,
          environment: checkout.environment };
      }
    }));
    for (const order of orders) {
      if (order) yield order;
    }
  }
}

async function findPurchase(request: Request, env: Env, packId: string, environment: Checkout["environment"],
  preferredId?: string) {
  for await (const order of readBrowserOrders(request, env, preferredId)) {
    if (order.packId === packId && order.environment === environment) {
      return { checkoutId: order.checkoutId, orderId: order.orderId };
    }
  }
}

async function listOrders(request: Request, env: Env) {
  if (request.method !== "GET") return reply("Method not allowed", 405);
  const orders = [];
  for await (const order of readBrowserOrders(request, env)) {
    if (order.environment !== "prod") continue;
    orders.push({
      checkoutId: order.checkoutId,
      orderId: order.orderId,
      title: packs.get(order.packId)?.title_en ?? "4K phone wallpaper pack",
    });
  }
  return Response.json(orders, { headers: privateHeaders });
}

async function purchaseStatus(request: Request, url: URL, env: Env) {
  if (request.method !== "GET") return reply("Method not allowed", 405);
  const pack = packs.get(url.searchParams.get("pack") ?? "");
  if (!pack?.waffo_environment) return reply("Wallpaper pack not found", 404);
  const purchase = await findPurchase(request, env, pack.id, pack.waffo_environment, url.searchParams.get("checkout") ?? undefined);
  return purchase
    ? Response.json(purchase, { headers: privateHeaders })
    : new Response(null, { status: 204, headers: privateHeaders });
}

async function startCheckout(request: Request, url: URL, env: Env) {
  if (request.method !== "POST") return reply("Method not allowed", 405);
  const origin = request.headers.get("Origin");
  if (origin && origin !== url.origin) return reply("Invalid origin", 403);
  const pack = packs.get(url.searchParams.get("pack") ?? "");
  if (!pack?.waffo_environment || !pack.waffo_product_id || !pack.currency) {
    return reply("Wallpaper pack is unavailable for checkout", 404);
  }
  const environment = pack.waffo_environment;
  const purchase = await findPurchase(request, env, pack.id, environment);
  if (purchase) {
    return new Response(null, {
      status: 303,
      headers: { ...privateHeaders, Location: `${checkoutPath}/return?id=${purchase.checkoutId}` },
    });
  }
  const privateKey = environment === "prod" ? env.WAFFO_LIVE_PRIVATE_KEY : env.WAFFO_PRIVATE_KEY;
  if (!env.WAFFO_MERCHANT_ID || !privateKey) return reply("Checkout is unavailable", 503);
  const downloadUrl = originalZipUrl(pack.id);
  if (!downloadUrl) return reply("Wallpaper download is unavailable", 404);
  try {
    const asset = await fetch(downloadUrl, { method: "HEAD", redirect: "manual", signal: AbortSignal.timeout(5000) });
    if (asset.status === 404 || asset.status === 410) return reply("Wallpaper download is unavailable", 404);
    if (!asset.ok && asset.status !== 302) return reply("Could not verify the wallpaper download", 503);
  } catch {
    return reply("Could not verify the wallpaper download", 503);
  }

  const id = crypto.randomUUID();
  const token = crypto.randomUUID();
  try {
    const client = new WaffoPancake({
      merchantId: env.WAFFO_MERCHANT_ID,
      privateKey,
    });
    const returnUrl = new URL(`${checkoutPath}/return?id=${id}`, url);
    const session = await client.checkout.anonymous.create({
      productId: pack.waffo_product_id,
      currency: pack.currency,
      orderMerchantExternalId: id,
      metadata: { pocketFrescoProductId: pack.waffo_product_id },
      successUrl: returnUrl.href,
    });
    const checkoutUrl = new URL(session.checkoutUrl);
    if (checkoutUrl.protocol !== "https:") throw new Error("Invalid checkout URL");
    await env.ORDERS.getByName(id).start({
      analytics: attribution(request.headers.get("Cookie") ?? ""),
      token, packId: pack.id, productId: pack.waffo_product_id, currency: pack.currency, environment,
    });
    return new Response(null, {
      status: 303,
      headers: {
        ...privateHeaders,
        Location: checkoutUrl.href,
        "Set-Cookie": `waffo_${id}=${token}; Path=${checkoutPath}; Max-Age=604800; HttpOnly; Secure; SameSite=Lax`,
      },
    });
  } catch (error) {
    console.error("Waffo checkout creation failed", error instanceof WaffoPancakeError ? error.status : "internal error");
    return reply("Could not start checkout", 502);
  }
}

async function webhook(request: Request, env: Env, publicKey?: string) {
  if (request.method !== "POST") return reply("Method not allowed", 405);
  const signature = request.headers.get("X-Waffo-Signature");
  if (!signature) return reply("Missing signature", 401);
  let event;
  try {
    const body = await request.text();
    const { mode } = JSON.parse(body);
    if (mode !== "test" && mode !== "prod") return reply("Wrong environment", 403);
    if (publicKey && mode !== "test") return reply("Wrong environment", 403);
    event = verifyWebhook<WebhookEventData>(body, signature, publicKey ? { publicKey } : { environment: mode });
  } catch {
    return reply("Invalid signature", 401);
  }
  if (event.eventType !== "order.completed") return new Response(null, { status: 204 });
  const { orderMerchantExternalId: id, orderId, currency, orderMetadata, chargedAmount } = event.data;
  if (typeof id !== "string" || !checkoutIdPattern.test(id)) return new Response(null, { status: 204 });
  if (typeof orderId !== "string" || !/^[A-Za-z0-9_-]{1,128}$/.test(orderId) ||
      typeof currency !== "string" || typeof event.eventId !== "string" || !event.eventId) {
    return reply("Invalid order event", 400);
  }
  // The signed order contains checkout metadata, but no top-level product ID.
  const productId = orderMetadata?.pocketFrescoProductId ?? orderMetadata?.wallpapercatProductId;
  const result = await env.ORDERS.getByName(id)
    .complete(event.eventId, orderId, currency, event.mode, productId, chargedAmount);
  if (result === "received") console.info("Waffo order.completed", orderId);
  return new Response(null, { status: 204 });
}

async function returnFromCheckout(request: Request, url: URL, env: Env, ctx: ExecutionContext) {
  if (request.method !== "GET") return reply("Method not allowed", 405);
  const id = url.searchParams.get("id") ?? "";
  if (!checkoutIdPattern.test(id)) return reply("Checkout not found", 404);
  const token = checkoutCookies(request).get(id);
  if (!token) return reply("Checkout not found", 404);
  const checkout = await env.ORDERS.getByName(id).status(token);
  if (!checkout) return reply("Checkout not found", 404);
  const { order, packId, environment } = checkout;
  const isDownload = url.pathname.endsWith("/download");
  const returnPath = `${checkoutPath}/return?id=${id}`;
  const htmlHeaders = { ...privateHeaders, "Content-Type": "text/html; charset=UTF-8" };
  if (!order) {
    if (isDownload) return reply("Waiting for payment confirmation. Refresh this page in a few seconds.", 202);
    return new Response(renderCheckoutPage(returnPath), {
      status: 202,
      headers: htmlHeaders,
    });
  }
  if (isDownload) {
    const downloadUrl = originalZipUrl(packId);
    if (!downloadUrl) {
      return reply("Download is currently unavailable. Contact huanggz0315@gmail.com with your order ID.", 404);
    }
    if (environment === "prod") ctx.waitUntil(measure(env, attribution(request.headers.get("Cookie") ?? ""), packId));
    return new Response(null, {
      status: 303,
      headers: { ...privateHeaders, Location: downloadUrl },
    });
  }
  return new Response(renderCheckoutPage(returnPath, {
    orderId: order.orderId,
    checkoutId: id,
    packId,
    total: order.total,
    environment,
    pack: packs.get(packId),
    downloadPath: `${checkoutPath}/download?id=${id}`,
  }), {
    headers: htmlHeaders,
  });
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext) {
    const url = new URL(request.url);
    if (url.pathname === checkoutPath) return startCheckout(request, url, env);
    if (url.pathname === `${checkoutPath}/purchase`) return purchaseStatus(request, url, env);
    if (url.pathname === `${checkoutPath}/orders`) return listOrders(request, env);
    if (url.pathname === `${checkoutPath}/return` || url.pathname === `${checkoutPath}/download`) {
      return returnFromCheckout(request, url, env, ctx);
    }
    if (url.pathname === "/api/webhooks/waffo") return webhook(request, env);
    if (url.pathname === "/api/webhooks/waffo-local") {
      const publicKey = env.LISTENER_PUBLIC_KEY?.replaceAll("\\n", "\n").trim();
      if (!["127.0.0.1", "localhost"].includes(url.hostname) || !publicKey) return reply("Not found", 404);
      return webhook(request, env, publicKey);
    }
    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;
