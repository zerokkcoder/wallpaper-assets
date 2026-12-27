import { test } from "node:test";
import assert from "node:assert/strict";
import { parseCatalog, getBuyUrl } from "../src/lib/catalog.ts";

const id = "pack-20261218-144707";
const sample_url = `https://github.com/zerokkcoder/wallpaper-assets/releases/download/${id}/${id}_sample_1080.jpg`;
const old = {id, cover_url:"cover.jpg", preview_urls:["a.jpg"], waffo_product_id:"PROD_123", currency:"USD", waffo_environment:"live_mode"};
test("mixed catalog keeps checkout and aligned captions", () => {
  const [a,b] = parseCatalog([old,{...old,sample_url,preview_urls:["","b.webp"],preview_descriptions:["a","b"]}]);
  assert.equal(a.sample_url, undefined);
  assert.equal(b.sample_url,sample_url);
  assert.deepEqual(b.preview_descriptions,["b"]);
  assert.equal(getBuyUrl(a),getBuyUrl(b));
  for (const url of [sample_url+".zip",sample_url.replace("github.com","example.com"),sample_url.replace("-144707","-144708")])
    assert.equal(parseCatalog([{...old,sample_url:url}])[0].sample_url,undefined);
});
