import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import type { WallpaperPack } from "./catalog.ts";

export const widths = [360, 720, 1080];
export function artworkBase(url: string) {
  return "/art/" + createHash("sha256").update(url).digest("hex").slice(0, 20);
}

export function artwork(pack: WallpaperPack) {
  const url = pack.preview_urls[0];
  if (!url) return;
  const base = artworkBase(url);
  if (!widths.every(w => existsSync("public" + base + "-" + w + ".webp"))) return;
  return {
    src: base + "-720.webp",
    large: base + "-1080.webp",
    srcset: widths.map(w => base + "-" + w + ".webp " + w + "w").join(", "),
  };
}
