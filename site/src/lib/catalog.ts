import fs from "node:fs";
import path from "node:path";

export interface WallpaperPack {
  id: string;
  created_at?: string;
  theme_zh?: string;
  title_en: string;
  description_en: string;
  tags: string[];
  resolution: string;
  count: number;
  cover_url: string;
  preview_urls: string[];
  dodo_product_id?: string;
  dodo_environment?: "test_mode" | "live_mode";
  price_cents?: number;
  currency?: string;
}

export function getBuyUrl(pack: WallpaperPack): string | undefined {
  const { dodo_product_id: productId, dodo_environment: environment } = pack;
  if (!productId || !environment) {
    return undefined;
  }

  const host = environment === "test_mode" ? "test.checkout.dodopayments.com" : "checkout.dodopayments.com";
  return `https://${host}/buy/${encodeURIComponent(productId)}?quantity=1`;
}

export function isListedPack(pack: WallpaperPack): boolean {
  return pack.dodo_environment === "live_mode" && getBuyUrl(pack) !== undefined;
}

function getCoverImage(pack: Record<string, unknown>): string {
  for (const url of [pack.cover_en_url, pack.cover_url]) {
    if (typeof url === "string" && url.trim()) {
      return url.trim();
    }
  }
  return "";
}

export function loadCatalog(): WallpaperPack[] {
  // site/ 运行在 E:\zerokx\projects\wallpaper-assets\site，上级目录即为仓库根目录
  const catalogPath = path.resolve(process.cwd(), "../catalog.json");
  if (!fs.existsSync(catalogPath)) {
    return [];
  }

  try {
    const raw = fs.readFileSync(catalogPath, "utf-8");
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed.flatMap((value: unknown): WallpaperPack[] => {
      if (!value || typeof value !== "object") {
        return [];
      }

      const item = value as Record<string, unknown>;
      if (typeof item.id !== "string" || !item.id.trim()) {
        return [];
      }

      const coverUrl = getCoverImage(item);
      if (!coverUrl) {
        return [];
      }

      const productId = typeof item.dodo_product_id === "string" ? item.dodo_product_id.trim() : "";
      const environment = item.dodo_environment;
      const priceCents = item.price_cents;
      const currency = typeof item.currency === "string" ? item.currency.trim().toUpperCase() : "";
      const hasPrice = typeof priceCents === "number" && Number.isSafeInteger(priceCents) &&
        priceCents >= 0 && /^[A-Z]{3}$/.test(currency);

      return [{
        id: String(item.id).trim(),
        created_at: typeof item.created_at === "string" ? item.created_at : undefined,
        theme_zh: typeof item.theme_zh === "string" ? item.theme_zh : undefined,
        title_en:
          typeof item.title_en === "string" && item.title_en.trim()
            ? item.title_en.trim()
            : String(item.id).trim(),
        description_en:
          typeof item.description_en === "string" ? item.description_en.trim() : "",
        tags: Array.isArray(item.tags)
          ? item.tags.filter((t): t is string => typeof t === "string" && t.trim().length > 0)
          : [],
        resolution:
          typeof item.resolution === "string" && item.resolution.trim()
            ? item.resolution.trim()
            : "2160x3840",
        count: typeof item.count === "number" && item.count > 0 ? item.count : 9,
        cover_url: coverUrl,
        preview_urls: Array.isArray(item.preview_urls)
          ? item.preview_urls.filter((u): u is string => typeof u === "string" && u.trim().length > 0)
          : [],
        dodo_product_id: /^pdt_[A-Za-z0-9]+$/.test(productId) ? productId : undefined,
        dodo_environment: environment === "test_mode" || environment === "live_mode" ? environment : undefined,
        price_cents: hasPrice ? priceCents : undefined,
        currency: hasPrice ? currency : undefined,
      }];
    });
  } catch {
    return [];
  }
}
