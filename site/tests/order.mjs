import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import ts from "typescript";

test("verified completion is stored once without external tracking",async t=>{
  const source = readFileSync("src/worker.ts","utf8");
  const code = ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;
  const modules = {
    "cloudflare:workers": { DurableObject: class { constructor(ctx,env){this.ctx=ctx;this.env=env;} } },
    "./lib/catalog": {parseCatalog:()=>[]}
  };
  const api={};
  new Function("exports","require",code)(api,k=>modules[k]??{});
  const fetch=t.mock.method(globalThis,"fetch",async()=>new Response(null,{status:204}));
  const store=new Map();
  const storage={get:k=>store.get(k), put:(k,v)=>store.set(k,v), setAlarm(){},transaction:cb=>cb(storage)};
  const obj=new api.WaffoOrder({storage},{});
  await obj.start({environment:"prod",currency:"USD",token:"t",packId:"p"});
  assert.equal(await obj.complete("evt","ord","EUR","prod"),"unmatched");
  assert.equal(await obj.complete("evt","ord","USD","test"),"unmatched");
  assert.equal(fetch.mock.callCount(),0);
  const args=["evt","ord","USD","prod",undefined,"2.99"];
  assert.equal(await obj.complete(...args),"received");
  assert.equal(await obj.complete(...args),"duplicate");
  assert.equal((await obj.status("t")).order.orderId,"ord");
  assert.equal(await obj.status("bad"),undefined);
  assert.equal(fetch.mock.callCount(),0);
});
