# Astro Starter Kit: Minimal

```sh
npm create astro@latest -- --template minimal
```

> 🧑‍🚀 **Seasoned astronaut?** Delete this file. Have fun!

## 🚀 Project Structure

Inside of your Astro project, you'll see the following folders and files:

```text
/
├── public/
├── src/
│   └── pages/
│       └── index.astro
└── package.json
```

Astro looks for `.astro` or `.md` files in the `src/pages/` directory. Each page is exposed as a route based on its file name.

There's nothing special about `src/components/`, but that's where we like to put any Astro/React/Vue/Svelte/Preact components.

Any static assets, like images, can be placed in the `public/` directory.

## 🧞 Commands

All commands are run from the root of the project, from a terminal:

| Command                   | Action                                           |
| :------------------------ | :----------------------------------------------- |
| `npm install`             | Installs dependencies                            |
| `npm run dev`             | Starts local dev server at `localhost:4321`      |
| `npm run build`           | Build your production site to `./dist/`          |
| `npm run preview`         | Preview your build locally, before deploying     |
| `npm run astro ...`       | Run CLI commands like `astro add`, `astro check` |
| `npm run astro -- --help` | Get help using the Astro CLI                     |

## 👀 Want to learn more?

Feel free to check [our documentation](https://docs.astro.build) or jump into our [Discord server](https://astro.build/chat).

## Wallpaper packs and Dodo checkout

The site builds from the parent repository's public `catalog.json`. Keep pack details, tags, specs, covers and individual previews in each record. Use `cover_en_url` for the English cover when available. Keep original image URLs and ZIP URLs out of the public catalog.

For purchasable packs, set `dodo_product_id` to the Dodo product ID and `dodo_environment` to `live_mode` or `test_mode`. Both are required for the detail-page checkout link. The site shows a distinct test checkout label for test products.

The publisher writes Dodo's confirmed price to the same record. `price_cents` is an integer in the currency's smallest unit and `currency` is its ISO 4217 code. For example, `299` with `USD` displays as US$2.99. Older records with a Dodo ID and no confirmed price show “Price at checkout”.

The support email lives in `src/lib/store.ts`. Keep the three policy pages accessible on the approved HTTPS domain and enter their URLs in the Dodo dashboard.

- Privacy Policy at `/privacy/`
- Terms of Service at `/terms/`
- Refund and Cancellation Policy at `/refunds/`

## Cloudflare Workers deployment

In the Worker's build settings, set the root directory to `site`, the build command to `npm run build`, and the deploy command to `npx wrangler deploy`. Wrangler uploads the static output in `site/dist` using `site/wrangler.jsonc`. The Worker name in Cloudflare should match the name in that file.

If build watch paths are restricted, include both `catalog.json` and `site/**` so new products trigger a build.

## Search Console

After deploying to the production domain in `astro.config.mjs`, verify that `/sitemap.xml` returns 200. The sitemap lists the home page and purchasable live packs. Test pack pages use `noindex`. The build also emits `/robots.txt` with the sitemap URL.

In Google Search Console, verify the `https://wallpaper.starrudder.cc/` URL-prefix property or its enclosing domain property. Open **Sitemaps** and submit `https://wallpaper.starrudder.cc/sitemap.xml`. Use **URL inspection** to check the home page and a live product page.
