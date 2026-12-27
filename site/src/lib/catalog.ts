import { packAsset, releaseTag } from "./release.ts";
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
  seo?: { category?: string; subjects: string[]; colors: string[]; primary_keyword?: string };
  release_tag?: string;
  sample_url?: string;
  preview_urls: string[];
  preview_descriptions?: (string | undefined)[];
  waffo_product_id?: string;
  waffo_environment?: "test" | "prod";
  price_cents?: number;
  currency?: string;
}

export function getBuyUrl(pack: WallpaperPack): string | undefined {
  if (!pack.waffo_product_id || !pack.waffo_environment || !pack.currency) return undefined;
  return `/api/checkout/waffo?pack=${encodeURIComponent(pack.id)}`;
}

export function isListedPack(pack: WallpaperPack): boolean {
  return pack.waffo_environment === "prod" && getBuyUrl(pack) !== undefined;
}

function normalizeWaffoEnvironment(value: unknown): WallpaperPack["waffo_environment"] {
  if (value === "test_mode" || value === "test") return "test";
  if (value === "live_mode" || value === "prod") return "prod";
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
    return parseCatalog(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function parseCatalog(parsed: unknown): WallpaperPack[] {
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

    const productId = typeof item.waffo_product_id === "string" ? item.waffo_product_id.trim() : "";
    const environment = item.waffo_environment;
    const priceCents = item.price_cents;
    const currency = typeof item.currency === "string" ? item.currency.trim().toUpperCase() : "";
    const hasPrice = typeof priceCents === "number" && Number.isSafeInteger(priceCents) &&
      priceCents >= 0 && /^[A-Z]{3}$/.test(currency);
    const descriptions = Array.isArray(item.preview_descriptions) ? item.preview_descriptions : [];
    const previews = Array.isArray(item.preview_urls) ? item.preview_urls.flatMap((url, index) => {
      if (typeof url !== "string" || !url.trim()) return [];
      const description = descriptions[index];
      return [{ url: url.trim(), description: typeof description === "string" ? description.trim() || undefined : undefined }];
    }) : [];

    const seo = item.seo && typeof item.seo === "object" ? item.seo as Record<string, unknown> : undefined;
    const strings = (value: unknown) => Array.isArray(value)
      ? value.filter((v): v is string => typeof v === "string" && !!v.trim()) : [];
    return [{
      seo: seo ? {
        category: typeof seo.category === "string" ? seo.category : undefined,
        subjects: strings(seo.subjects), colors: strings(seo.colors),
        primary_keyword: typeof seo.primary_keyword === "string" ? seo.primary_keyword : undefined,
      } : undefined,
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
      release_tag: releaseTag(item.id, item.release_tag),
      sample_url: typeof item.sample_url === "string" &&
        item.sample_url === packAsset(item.id, item.release_tag, "sample_1080.jpg")
        ? item.sample_url : undefined,
      preview_urls: previews.map(({ url }) => url),
      preview_descriptions: previews.map(({ description }) => description),
      waffo_product_id: /^PROD_[A-Za-z0-9]+$/.test(productId) ? productId : undefined,
      waffo_environment: normalizeWaffoEnvironment(environment),
      price_cents: hasPrice ? priceCents : undefined,
      currency: hasPrice ? currency : undefined,
    }];
  });
}
