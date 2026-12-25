import type { WallpaperPack } from "./catalog";

export const siteName = "Pocket Fresco";
export const orderCachePrefix = "pocket-fresco:order:";

export function getPackPrice(pack: WallpaperPack): { label: string; amount?: number; currency?: string } {
  const { price_cents: priceCents, currency } = pack;
  if (priceCents === undefined || !currency) {
    return { label: pack.waffo_product_id ? "Price at checkout" : "Unavailable" };
  }

  const formatter = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    currencyDisplay: currency === "USD" ? "symbol" : "code",
  });
  const fractionDigits = formatter.resolvedOptions().maximumFractionDigits ?? 2;
  const amount = priceCents / 10 ** fractionDigits;
  const formatted = formatter.format(amount);
  return { amount, currency, label: currency === "USD" ? `US${formatted}` : formatted };
}

const supportEmail = "huanggz0315@gmail.com";

export const supportContact = { label: supportEmail, href: `mailto:${supportEmail}` };
