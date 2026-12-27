import {test} from "node:test";
import assert from "node:assert/strict";
import {packAsset} from "../src/lib/release.ts";
import {parseCatalog} from "../src/lib/catalog.ts";

test("legacy purchases and grouped releases resolve to their own assets",()=>{
  const id="pack-20261227-123456";
  const tag="wallpapers-0001";
  assert.ok(packAsset(id,undefined,"4K_Pack.zip").endsWith("/"+id+"/"+id+"_4K_Pack.zip"));
  assert.ok(packAsset(id,tag,"4K_Pack.zip").endsWith("/"+tag+"/"+id+"_4K_Pack.zip"));
  assert.equal(packAsset(id,"../other","4K_Pack.zip"),packAsset(id,id,"4K_Pack.zip"));
  assert.equal(packAsset("bad",tag,"4K_Pack.zip"),undefined);
  const sample_url=packAsset(id,tag,"sample_1080.jpg");
  const [pack]=parseCatalog([{id,cover_url:"a",release_tag:tag,sample_url}]);
  assert.equal(pack.sample_url,sample_url);
  assert.equal(pack.release_tag,tag);
});
