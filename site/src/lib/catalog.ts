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
}

// 在 Dodo Payments 后台创建对应壁纸合集商品后，按 catalog.json 中的 id 填入结账/商品链接
export const DODO_PRODUCT_URLS: Record<string, string> = {
  // "pack-20261216-161643": "https://checkout.dodopayments.com/buy/prod_xxxxxxxxxxxxx",
};

export const DODO_FALLBACK_STORE_URL = "https://dodopayments.com";

export function getBuyUrl(packId: string): string {
  return DODO_PRODUCT_URLS[packId] || DODO_FALLBACK_STORE_URL;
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
      }];
    });
  } catch {
    return [];
  }
}
