import {test} from "node:test";
import assert from "node:assert/strict";
import {attribution,measure} from "../src/lib/measurement.ts";

test("only opted-in, valid orders send a stable purchase ID and signed total",async t=>{
  const env={GA4_MEASUREMENT_ID:"G-TEST",GA4_API_SECRET:"fixture"};
  const ctx=attribution("x=y; pf_metrics=123.456-123-sample");
  const fetch=t.mock.method(globalThis,"fetch",async()=>new Response(null,{status:204}));
  const order={orderId:"abc",total:{amount:"2.99",currency:"USD"}};
  await measure(env,attribution("pf_metrics=invalid"),"p",order);
  await measure(env,ctx,"p",{orderId:"abc"});
  assert.equal(fetch.mock.callCount(),0);
  await measure(env,ctx,"p",order);
  const event=JSON.parse(fetch.mock.calls[0].arguments[1].body).events[0];
  assert.equal(event.params.transaction_id,"abc");
  assert.equal(event.params.value,2.99);
  assert.equal(event.params.sample_group,"sample");
  fetch.mock.mockImplementation(async()=>{throw Error("offline")});
  await measure(env,ctx,"p",order);
});
