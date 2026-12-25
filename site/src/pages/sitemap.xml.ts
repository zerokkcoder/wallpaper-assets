import type { APIRoute } from "astro";
import { isListedPack, loadCatalog } from "../lib/catalog";

export const GET: APIRoute = ({ site }) => {
  if (!site) throw new Error("Set the production site URL in astro.config.mjs");

  const urls = [
    new URL("/", site),
    new URL("/pricing/", site),
    ...loadCatalog()
      .filter((pack) => pack.waffo_environment === "prod" && isListedPack(pack))
      .map((pack) => new URL(`/packs/${encodeURIComponent(pack.id)}/`, site)),
  ];

  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((url) => `  <url><loc>${url.href}</loc></url>`).join("\n")}\n</urlset>\n`,
    { headers: { "Content-Type": "application/xml; charset=UTF-8" } },
  );
};
