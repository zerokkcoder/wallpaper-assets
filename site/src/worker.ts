/// <reference types="@cloudflare/workers-types" />
import { DurableObject } from "cloudflare:workers";
import { WaffoPancake, WaffoPancakeError, verifyWebhook, type WebhookEventData } from "@waffo/pancake-ts";
import catalog from "../../catalog.json";
import { parseCatalog } from "./lib/catalog";

interface Env {
  WAFFO_MERCHANT_ID?: string;
  WAFFO_PRIVATE_KEY?: string;
  WAFFO_LIVE_PRIVATE_KEY?: string;
  ASSETS: Fetcher;
  ORDERS: DurableObjectNamespace<WaffoOrder>;
  LISTENER_PUBLIC_KEY?: string;
}

interface Checkout {
  token: string;
  packId: string;
  productId: string;
  currency: string;
  environment: "test" | "prod";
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

  async complete(eventId: string, orderId: string, currency: string, environment: Checkout["environment"], productId?: string) {
    return this.ctx.storage.transaction(async (transaction) => {
      const checkout = await transaction.get<Checkout>("checkout");
      if (!checkout || (checkout.environment ?? "test") !== environment ||
          checkout.currency !== currency || (productId && checkout.productId !== productId)) {
        return "unmatched";
      }
      if (await transaction.get("order")) return "duplicate";
      await transaction.put("order", { eventId, orderId });
      return "received";
    });
  }

  async status(token: string) {
    const checkout = await this.ctx.storage.get<Checkout>("checkout");
    if (!checkout || checkout.token !== token) return undefined;
    const order = await this.ctx.storage.get<{ orderId: string }>("order");
    return { packId: checkout.packId, orderId: order?.orderId };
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

async function startCheckout(request: Request, url: URL, env: Env) {
  if (request.method !== "POST") return reply("Method not allowed", 405);
  const origin = request.headers.get("Origin");
  if (origin && origin !== url.origin) return reply("Invalid origin", 403);
  const pack = packs.get(url.searchParams.get("pack") ?? "");
  if (!pack?.waffo_environment || !pack.waffo_product_id || !pack.currency) {
    return reply("Wallpaper pack is unavailable for checkout", 404);
  }
  const environment = pack.waffo_environment;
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
      metadata: { wallpapercatProductId: pack.waffo_product_id },
      successUrl: returnUrl.href,
    });
    const checkoutUrl = new URL(session.checkoutUrl);
    if (checkoutUrl.protocol !== "https:") throw new Error("Invalid checkout URL");
    await env.ORDERS.getByName(id).start({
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
  const { orderMerchantExternalId: id, orderId, currency, orderMetadata } = event.data;
  if (typeof id !== "string" || !checkoutIdPattern.test(id)) return new Response(null, { status: 204 });
  if (typeof orderId !== "string" || !/^[A-Za-z0-9_-]{1,128}$/.test(orderId) ||
      typeof currency !== "string" || typeof event.eventId !== "string" || !event.eventId) {
    return reply("Invalid order event", 400);
  }
  // The signed order contains checkout metadata, but no top-level product ID.
  const result = await env.ORDERS.getByName(id)
    .complete(event.eventId, orderId, currency, event.mode, orderMetadata?.wallpapercatProductId);
  if (result === "received") console.info("Waffo order.completed", orderId);
  return new Response(null, { status: 204 });
}

async function returnFromCheckout(request: Request, url: URL, env: Env) {
  if (request.method !== "GET") return reply("Method not allowed", 405);
  const id = url.searchParams.get("id") ?? "";
  if (!checkoutIdPattern.test(id)) return reply("Checkout not found", 404);
  const cookieName = `waffo_${id}=`;
  const token = request.headers.get("Cookie")?.split(";").map((cookie) => cookie.trim())
    .find((cookie) => cookie.startsWith(cookieName))?.slice(cookieName.length);
  if (!token) return reply("Checkout not found", 404);
  const order = await env.ORDERS.getByName(id).status(token);
  if (!order) return reply("Checkout not found", 404);
  if (!order.orderId) {
    return reply("Waiting for payment confirmation. Refresh this page in a few seconds.", 202);
  }
  if (url.pathname.endsWith("/download")) {
    const downloadUrl = originalZipUrl(order.packId);
    if (!downloadUrl) {
      return reply("Download is currently unavailable. Contact huanggz0315@gmail.com with your order ID.", 404);
    }
    return new Response(null, {
      status: 303,
      headers: { ...privateHeaders, Location: downloadUrl },
    });
  }
  const download = `<p><a href="${checkoutPath}/download?id=${id}">Download wallpaper pack</a></p>`;
  return new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><title>Payment confirmed</title><main><h1>Payment confirmed</h1><p>Order ${order.orderId}</p>${download}<p><a href="/">Back to wallpapercat</a></p></main></html>`, {
    headers: { ...privateHeaders, "Content-Type": "text/html; charset=UTF-8" },
  });
}

export default {
  async fetch(request: Request, env: Env) {
    const url = new URL(request.url);
    if (url.pathname === checkoutPath) return startCheckout(request, url, env);
    if (url.pathname === `${checkoutPath}/return` || url.pathname === `${checkoutPath}/download`) {
      return returnFromCheckout(request, url, env);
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
