import { existsSync, mkdirSync } from "node:fs";
import sharp from "sharp";
import { artwork, artworkBase, widths } from "./src/lib/artwork.ts";
import { isListedPack, loadCatalog } from "./src/lib/catalog.ts";

mkdirSync("public/art", { recursive: true });
const queue = loadCatalog().filter(isListedPack).filter(pack => pack.preview_urls.length && !artwork(pack));

async function prepare(pack) {
  const url = pack.preview_urls[0];
  if (!url.startsWith("https://github.com/zerokkcoder/wallpaper-assets/releases/download/")) return;
  const response = await fetch(url, { signal: AbortSignal.timeout(25000) });
  if (!response.ok) throw new Error("HTTP " + response.status);
  const image = sharp(Buffer.from(await response.arrayBuffer()));
  const { width, height } = await image.metadata();
  // Coordinates in the bot's 1507 × 2924 public mockup, between clock and controls.
  if (width !== 1507 || height !== 2924) throw new Error("Unexpected mockup dimensions");
  image.extract({ left: 165, top: 865, width: 1176, height: 1470 });
  for (const w of widths) {
    const file = "public" + artworkBase(url) + "-" + w + ".webp";
    if (!existsSync(file)) await image.clone().resize(w).webp({ quality: 86 }).toFile(file);
  }
}

async function worker() {
  while (queue.length) {
    const pack = queue.shift();
    try {
      await prepare(pack);
    } catch (error) {
      try { await prepare(pack); } catch { console.warn(pack.id, error.message, "Using the public preview instead."); }
    }
  }
}

await Promise.all(Array.from({ length: 4 }, worker));
