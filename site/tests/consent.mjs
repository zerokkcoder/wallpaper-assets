import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import ts from "typescript";

const source=readFileSync("src/lib/analytics.ts","utf8")
  .replaceAll("import.meta.env.PUBLIC_GA4_MEASUREMENT_ID",'"G-TEST"')
  .replaceAll("import.meta.env.PUBLIC_SAMPLE_MODE",'"experiment"');
const code=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText;
function visit(storage) {
  const sample={hidden:true};
  const banner={querySelectorAll:()=>[]};
  const page={};
  const scripts=[];
  const doc={
    querySelector:q=>({"#analytics-choice":banner,"[data-sample]":sample,"[data-purchase-pack]":{dataset:{purchasePack:"p"}}})[q],
    createElement:()=>({}), head:{appendChild:s=>scripts.push(s)},addEventListener(){},querySelectorAll:()=>[]
  };
  new Function("window","document","localStorage","IntersectionObserver",code)(page,doc,{
    getItem:k=>storage.get(k), setItem:(k,v)=>storage.set(k,v)
  },class {});
  return {page,sample,banner,scripts};
}
test("analytics waits for opt-in and sample groups persist across visits",()=>{
  const storage=new Map();
  assert.equal(visit(storage).scripts.length,0);
  storage.set("pf-analytics","no");
  assert.equal(visit(storage).scripts.length,0);
  storage.set("pf-analytics","yes");
  const first=visit(storage);
  assert.equal(first.scripts.length,1);
  assert.equal(first.sample.hidden,visit(storage).sample.hidden);
  for(const group of ["sample","control"]){
    storage.set("pf-group",group);
    const result=visit(storage);
    assert.equal(result.sample.hidden,group==="control");
    const view=result.page.dataLayer.find(args=>args[1]==="view_item");
    assert.equal(view[2].sample_group,group);
  }
});
