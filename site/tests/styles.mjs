import {test} from "node:test";
import assert from "node:assert/strict";
import {collections,stylesFor} from "../src/lib/styles.ts";
import {parseCatalog} from "../src/lib/catalog.ts";
test("category threshold, standard fields and legacy tags",()=>{
  const legacy={tags:["forest"]};
  const [modern]=parseCatalog([{id:"a",cover_url:"a",tags:["dark"],seo:{category:"nature",colors:["blue",42]}}]);
  assert.deepEqual(modern.seo.colors,["blue"]);
  assert.equal(stylesFor(modern)[0],"Nature");
  assert.equal(collections([legacy,modern]).length,0);
  assert.equal(collections([legacy,modern,{tags:["ocean"]},{tags:["mountain"]}])[0].path,"/wallpapers/nature/");
  assert.deepEqual(stylesFor({tags:[]}),[]);
});
