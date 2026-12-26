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

## Wallpaper packs and Waffo checkout

The site builds from the parent repository's public `catalog.json`. Keep pack details, tags, specs, covers and individual previews in each record. Use `cover_en_url` for the English cover when available. Keep original image URLs and ZIP URLs out of the public catalog.

The build runs `prepare-art.mjs` before Astro. It crops the first public lock-screen preview for each listed pack and creates 360, 720 and 1080 px WebP images under `public/art/`. Run `node prepare-art.mjs` before local development for the same previews. The cache assumes immutable release URLs. If a preview cannot be processed, the card uses the public mockup and the cover detail link is omitted. Update the crop coordinates when the bot changes its mockup geometry.

For purchasable packs, set `waffo_product_id` to the Pancake product ID, `waffo_environment` to `test_mode` or `live_mode`, and `currency` to its ISO 4217 code. Existing `test` and `prod` entries work as well. Set `price_cents` from the confirmed product price in the currency's smallest unit. For example, `299` with `USD` displays as US$2.99. The homepage, pricing page, sitemap and production pack pages show live products. My orders lists completed live orders from the current browser.

### Run a test checkout

1. In the Waffo dashboard, open **API & Development** and select **Test Mode**. Use the **Merchant ID** from the API key section and create a test key. In an ignored `site/.dev.vars` file set `WAFFO_MERCHANT_ID` and `WAFFO_PRIVATE_KEY`. Keep the key server-side.
2. From `site`, set `WAFFO_TEST_PREVIEW=1` in your local terminal and run `npm run build` to include test-pack detail URLs. Leave this variable unset in production builds. In a separate terminal run `npx @waffo/pancake-cli login`, approve the browser request and finish login, then run `npx @waffo/pancake-cli env test`.
3. Start the listener with `npx @waffo/pancake-cli listen --store-id STO_xxx --forward-to http://127.0.0.1:8787/api/webhooks/waffo-local --json`. Save the `signingPublicKey` from its protocol-2 ready record as `site/listener-public.pem`. This public key changes each time the listener starts.
4. In PowerShell from `site`, run:

   ```powershell
   $listenerKey = (Get-Content -Raw listener-public.pem).Trim() -replace '\r?\n', '\n'
   npx wrangler dev --ip 127.0.0.1 --port 8787 --var "LISTENER_PUBLIC_KEY:$listenerKey"
   ```

5. Open the test pack using the same local origin, click **Test checkout**, and pay with Visa `4576 7500 0000 0110`, any future expiration and any CVC. Confirm the listener reports HTTP 204 and the Worker logs `Waffo order.completed` with the order ID. Refresh the return page if it is still waiting for the webhook.

### Registered webhook and digital downloads

Register `/api/webhooks/waffo` as an HTTP webhook in the Waffo dashboard for each checkout environment you use and subscribe to `order.completed`. This route uses the SDK's matching platform key. The local listener route accepts test events with the listener's public key on the loopback origin. The Worker matches the order to the checkout environment and records confirmed orders in a Durable Object before acknowledging the event.

The publisher uploads the original-only `<pack-id>_4K_Pack.zip` to the GitHub Release tagged `<pack-id>` in `zerokkcoder/wallpaper-assets`. The Worker checks that the ZIP is available before starting checkout. Leave the asset on the Release while the pack is for sale and keep the original ZIP URL out of the public catalog. For up to seven days, the browser that placed an order can use the return page to open the GitHub download after the webhook confirms payment. Anyone with access to the public Release or its asset link can also download the archive directly from GitHub. Going live requires production keys and products and a production webhook.

The support email lives in `src/lib/store.ts`. Keep the three policy pages accessible on the approved HTTPS domain and enter their URLs in the Waffo dashboard.

- Privacy Policy at `/privacy/`
- Terms of Service at `/terms/`
- Refund and Cancellation Policy at `/refunds/`

## Cloudflare Workers deployment

In the Worker's build settings, set the root directory to `site`, the build command to `npm run build`, and the deploy command to `npx wrangler deploy`. Wrangler uploads the static output and deploys the checkout and webhook endpoints using `site/wrangler.jsonc`. Set `WAFFO_MERCHANT_ID` as a Worker secret. Set `WAFFO_PRIVATE_KEY` for test checkouts and `WAFFO_LIVE_PRIVATE_KEY` for live checkouts using the matching Waffo keys. GitHub Pages can serve the gallery HTML but cannot run these endpoints.

If build watch paths are restricted, include both `catalog.json` and `site/**` so new products trigger a build.

## Search Console

After deploying to the production domain in `astro.config.mjs`, verify that `/sitemap.xml` returns 200. The sitemap lists the home page and purchasable live packs. Test pack pages use `noindex`. The build also emits `/robots.txt` with the sitemap URL.

In Google Search Console, verify the `https://wallpaper.starrudder.cc/` URL-prefix property or its enclosing domain property. Open **Sitemaps** and submit `https://wallpaper.starrudder.cc/sitemap.xml`. Use **URL inspection** to check the home page and a live product page.
