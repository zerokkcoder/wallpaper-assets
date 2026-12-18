import type { WallpaperPack } from "./catalog";

export const siteName = "wallpapercat";

export function formatPackPrice(pack: WallpaperPack): string {
  const { price_cents: priceCents, currency } = pack;
  if (priceCents === undefined || !currency) {
    return pack.dodo_product_id ? "Price at checkout" : "US$2.99";
  }

  const formatter = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    currencyDisplay: currency === "USD" ? "symbol" : "code",
  });
  const fractionDigits = formatter.resolvedOptions().maximumFractionDigits ?? 2;
  const formatted = formatter.format(priceCents / 10 ** fractionDigits);
  return currency === "USD" ? `US${formatted}` : formatted;
}

const supportEmail = "huanggz0315@gmail.com";

export const supportContact = { label: supportEmail, href: `mailto:${supportEmail}` };
