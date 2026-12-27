import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readFileSync, writeFileSync, symlinkSync, mkdirSync, rmSync } from "node:fs";
import { join,resolve } from "node:path";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";

const dir=mkdtempSync(join(tmpdir(),"pocket-fresco-"));
const site=join(dir,"site");
const base="https://github.com/zerokkcoder/wallpaper-assets/releases/download/";
const items=Array.from({length:4},(_,i)=>{
  const id="pack-20261227-00000"+i;
  const release_tag = i === 1 ? "wallpapers-0001" : id;
  return { id, release_tag, title_en:"Fixture "+i, cover_url:"/cover.jpg", tags:["forest"], waffo_product_id:"PROD_123",
    currency:"USD", price_cents:299, waffo_environment:"live_mode",
    preview_urls:Array.from({length:9},(_,j)=>base+release_tag+"/"+j+(i?".webp":".jpg")),
    preview_descriptions:Array.from({length:9},(_,j)=>"Scene "+j),
    sample_url:i===1?base+release_tag+"/"+id+"_sample_1080.jpg":undefined };
});
try {
  mkdirSync(site);
  for(const path of ["src","package.json","astro.config.mjs","tsconfig.json"]) cpSync(path,join(site,path),{recursive:true});
  symlinkSync(resolve("node_modules"),join(site,"node_modules"),"junction");
  writeFileSync(join(dir,"catalog.json"),JSON.stringify(items));
  execFileSync(process.execPath,[resolve("node_modules/astro/bin/astro.mjs"),"build"],{
    cwd:site, env:{...process.env,PUBLIC_SAMPLE_MODE:"all",PUBLIC_GA4_MEASUREMENT_ID:"G-TEST",PUBLIC_GSC_VERIFICATION:"fixture"}
  });
  const read=path=>readFileSync(join(site,"dist",path),"utf8");
  const map=read("sitemap.xml");
  assert.ok(map.includes("/wallpapers/nature/") && map.includes(items[1].sample_url));
  assert.ok(read("index.html").includes("/wallpapers/nature/"));
  assert.ok(read("orders/index.html").includes("My orders"));
  for(const item of items){
    const page=read("packs/"+item.id+"/index.html");
    assert.equal(page.includes("Download free sample"),!!item.sample_url);
    assert.ok(page.includes("google-site-verification") && page.includes("analytics-choice"));
    assert.ok(page.includes("/api/checkout/waffo?pack="+item.id));
    for(const [i,url] of item.preview_urls.entries()){
      assert.ok(page.includes(url) && map.includes(url));
      assert.equal([...page.matchAll(/<figcaption[^>]*>(.*?)<\/figcaption>/g)][i]?.[1], "Scene "+i);
    }
  }
  console.log("Mixed catalog build verified");
} finally {
  rmSync(dir,{recursive:true,force:true});
}
