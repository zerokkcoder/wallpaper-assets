import type { APIRoute } from "astro";
import { isListedPack, loadCatalog } from "../lib/catalog";

function escapeXml(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;").replaceAll("'", "&apos;");
}

export const GET: APIRoute = ({ site }) => {
  if (!site) throw new Error("Set the production site URL in astro.config.mjs");

  const entries = [
    ...["/", "/pricing/"].map((path) => `  <url><loc>${escapeXml(new URL(path, site).href)}</loc></url>`),
    ...loadCatalog()
      .filter(isListedPack)
      .map((pack) => {
        const loc = new URL(`/packs/${encodeURIComponent(pack.id)}/`, site);
        const images = [...new Set([pack.cover_url, ...pack.preview_urls])]
          .flatMap((image) => {
            const url = URL.parse(image, site);
            if (!url || !["https:", "http:"].includes(url.protocol)) return [];
            return [`    <image:image><image:loc>${escapeXml(url.href)}</image:loc></image:image>`];
          });
        return [`  <url><loc>${escapeXml(loc.href)}</loc>`, ...images, "  </url>"].join("\n");
      }),
  ];

  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${entries.join("\n")}\n</urlset>\n`,
    { headers: { "Content-Type": "application/xml; charset=UTF-8" } },
  );
};
