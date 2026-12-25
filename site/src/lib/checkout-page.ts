import type { WallpaperPack } from "./catalog";
import { orderCachePrefix, siteName, supportContact } from "./store";

interface Receipt {
  orderId: string;
  checkoutId: string;
  packId: string;
  environment: "test" | "prod";
  total?: { amount: string; currency: string };
  pack?: WallpaperPack;
  downloadPath: string;
}

function escapeHtml(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

function formatTotal(total: Receipt["total"]) {
  if (total && /^\d+(?:\.\d+)?$/.test(total.amount) && /^[A-Z]{3}$/.test(total.currency)) {
    const amount = Number(total.amount);
    if (Number.isFinite(amount)) {
      return new Intl.NumberFormat("en-US", { style: "currency", currency: total.currency, currencyDisplay: "code" })
        .format(amount);
    }
  }
  return "See your Waffo receipt";
}

export function renderCheckoutPage(refreshPath: string, receipt?: Receipt) {
  const title = receipt ? "Payment confirmed" : "Waiting for payment confirmation";
  const pack = receipt?.pack;
  const details = receipt ? `
        ${receipt.environment === "test" ? '<p class="test-label">Test mode · No real charge</p>' : ""}
        <p class="intro">Your wallpaper pack is ready to download.</p>
        <dl class="details">
          <div><dt>Wallpaper pack</dt><dd>${escapeHtml(pack?.title_en ?? "4K Phone Wallpaper Pack")}</dd></div>
          <div><dt>Order ID</dt><dd class="order-id">${escapeHtml(receipt.orderId)}</dd></div>
          ${pack ? `<div><dt>Resolution</dt><dd>${escapeHtml(pack.resolution.replace("x", " × "))}</dd></div>` : ""}
          <div><dt>Files</dt><dd>${pack ? `${pack.count} full-resolution JPGs in one ZIP` : "Full-resolution JPGs in one ZIP"}</dd></div>
          <div><dt>${receipt.environment === "test" ? "Test total" : "Amount paid"}</dt><dd>${escapeHtml(formatTotal(receipt.total))}</dd></div>
        </dl>
        <a class="primary" href="${escapeHtml(receipt.downloadPath)}">Download wallpaper pack <span aria-hidden="true">↓</span></a>
        <p class="help">Keep this page to download again in the same browser. For help, share your order ID with <a href="${supportContact.href}">support</a>.</p>`
    : `
        <p class="intro" id="payment-status" role="status">We’re waiting for confirmation from Waffo.</p>
        <a class="primary" id="status-link" href="${escapeHtml(refreshPath)}">Check payment status</a>`;

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${title} | ${siteName}</title>
    <link rel="icon" href="/favicon.svg" type="image/svg+xml">
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600&amp;family=Instrument+Serif&amp;display=swap">
    <style>
      :root { color-scheme: light; --paper: #faf7ef; --mat: #eee8dc; --ink: #27251f; --muted: #625d51; --line: #d8cfbe; --accent: #8a4a36; }
      * { box-sizing: border-box; }
      body { margin: 0; background: var(--paper); color: var(--ink); font: 1rem/1.55 "DM Sans", system-ui, sans-serif; }
      .site-header { padding: 0.9rem clamp(1rem, 4vw, 4rem); border-bottom: 1px solid var(--line); }
      .wordmark { display: inline-flex; align-items: center; gap: 0.65rem; color: inherit; text-decoration: none; font: 1.55rem/1 "Instrument Serif", Georgia, serif; }
      main { width: min(100% - 2rem, 34rem); margin: clamp(1.5rem, 7vw, 5rem) auto; }
      .receipt { padding: clamp(1.2rem, 5vw, 2.5rem); border: 1px solid var(--line); border-radius: 1rem; background: #fffcf6; }
      .status-icon { display: grid; place-items: center; width: 2.5rem; height: 2.5rem; margin-bottom: 0.9rem; border-radius: 50%; background: #e6eadc; color: #35452d; font-weight: 600; }
      .status-icon.pending { background: var(--mat); color: var(--accent); }
      .spinner { width: 1.05rem; height: 1.05rem; border: 2px solid var(--line); border-top-color: currentColor; border-radius: 50%; animation: spin 1s linear infinite; }
      @keyframes spin { to { transform: rotate(1turn); } }
      @media (prefers-reduced-motion: reduce) { .spinner { animation: none; } }
      h1 { margin: 0; font: 400 clamp(2.5rem, 7vw, 4rem)/0.99 "Instrument Serif", Georgia, serif; text-wrap: balance; }
      .intro { margin: 0.7rem 0 1.35rem; color: var(--muted); }
      .test-label { width: fit-content; margin: 0.85rem 0 0; padding: 0.15rem 0.6rem; border-radius: 999px; background: var(--mat); color: var(--accent); font-size: 0.8rem; font-weight: 600; }
      .details { margin: 0 0 1.4rem; border-top: 1px solid var(--line); }
      .details div { display: grid; grid-template-columns: minmax(6rem, 1fr) minmax(0, 2fr); gap: 0.8rem; padding-block: 0.55rem; border-bottom: 1px solid var(--line); font-size: 0.9rem; }
      dt { color: var(--muted); }
      dd { margin: 0; font-weight: 600; overflow-wrap: anywhere; }
      .order-id { font: 0.82rem/1.6 ui-monospace, monospace; }
      .primary { display: flex; align-items: center; justify-content: center; gap: 0.6rem; width: 100%; min-height: 3rem; padding: 0.65rem 0.85rem; border: 0; border-radius: 0.45rem; background: var(--ink); color: var(--paper); font: inherit; font-weight: 600; text-decoration: none; cursor: pointer; }
      .primary:hover { background: var(--accent); }
      .help { margin: 0.9rem 0 0; color: var(--muted); font-size: 0.85rem; }
      .help a, .back { color: var(--accent); text-underline-offset: 0.2em; }
      .back { display: inline-flex; align-items: center; gap: 0.45rem; min-height: 44px; margin-top: 0.65rem; font-size: 0.9rem; }
      :focus-visible { outline: 2px solid var(--accent); outline-offset: 4px; }
    </style>
  </head>
  <body>
    <header class="site-header"><a class="wordmark" href="/"><img src="/favicon.svg" width="30" height="30" alt="">${siteName}</a></header>
    <main>
      <section class="receipt" aria-labelledby="receipt-title">
        ${receipt ? '<span class="status-icon" aria-hidden="true">✓</span>' :
          '<span class="status-icon pending" aria-hidden="true"><span class="spinner"></span></span>'}
        <h1 id="receipt-title">${title}</h1>
        ${details}
      </section>
      <a class="back" href="/"><span aria-hidden="true">←</span> Back to ${siteName}</a>
    </main>
    ${receipt ? `
    <script data-pack="${escapeHtml(receipt.packId)}" data-checkout="${escapeHtml(receipt.checkoutId)}" data-order="${escapeHtml(receipt.orderId)}">
      const { pack, checkout, order } = document.currentScript.dataset;
      try {
        localStorage.setItem(${JSON.stringify(orderCachePrefix)} + pack, JSON.stringify({ checkoutId: checkout, orderId: order }));
      } catch {
        // The order can still be found using the checkout cookie.
      }
    </script>` : `<script>
      const statusLink = document.getElementById("status-link");
      const statusMessage = document.getElementById("payment-status");
      const deadline = Date.now() + 60000;
      statusMessage.textContent += " This page checks automatically.";

      async function checkPayment() {
        if (Date.now() < deadline) {
          try {
            const response = await fetch(statusLink.href, {
              cache: "no-store",
              signal: AbortSignal.timeout(5000),
            });
            if (response.status === 200) {
              window.location.reload();
              return;
            }
          } catch {
            // Retry a transient network failure on the next check.
          }
          window.setTimeout(checkPayment, 3000);
          return;
        }
        statusMessage.textContent = "Payment confirmation is taking longer than expected. Use the button below to check again.";
      }

      window.setTimeout(checkPayment, 3000);
    </script>`}
  </body>
</html>`;
}
