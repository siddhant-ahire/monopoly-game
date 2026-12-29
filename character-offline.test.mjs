import { chromium } from "playwright";
import assert from "node:assert/strict";

const browser = await chromium.launch({channel:"chrome",args:["--enable-unsafe-swiftshader"]});
try {
  const p=await browser.newPage({viewport:{width:390,height:844}});
  p.setDefaultTimeout(15000);
  p.on("pageerror", e=>{throw e});
  const requests=[];
  p.on("request",r=>{ if(r.url().includes("/api/character")) requests.push(r.url()); });
  const state=()=>p.evaluate(()=>JSON.parse(localStorage["mum-v1"]));
  const settings=()=>p.getByLabel("सेटिंग्ज Settings").click();
  const edit=async (hat,gait)=>{
    const tab=t=>p.locator(".studio-tabs").getByText(t,{exact:true}).click();
    await tab("Gear");
    await p.click('[data-key="hat"][data-index="'+hat+'"]');
    await tab("Motion");
    await p.click('[data-key="gait"][data-index="'+gait+'"]');
    await p.click(".studio .store");
    await p.waitForSelector(".studio",{state:"detached"});
  };
  await p.goto(process.env.TEST_URL+"/?solo");
  await settings();
  await p.selectOption("#total","3");
  await p.selectOption("#human","2");
  await p.selectOption("#turn-order","seat");
  await p.locator("#nicknames input").nth(1).fill("Asha");
  for (const i of [0,1]) {
    await p.locator("#nicknames .local-character").nth(i).click();
    await edit(3-i,4-i);
  }
  await p.selectOption("#human","1");
  await p.selectOption("#human","2");
  assert.equal(await p.locator("#nicknames input").nth(1).inputValue(),"Asha");
  await p.locator("#nicknames").screenshot({path:process.env.SHOTS+"/studio-offline.png"});
  await p.click("dialog footer button");
  await p.waitForSelector("#roll:enabled");
  const before=await state();
  assert.deepEqual(before.players.map(x=>x.character?.gait),[4,3,undefined]);
  await p.click('.player[data-seat="1"]');
  await p.click(".profile-body .local-character");
  await edit(5,2);
  const after=await state();
  assert.equal(after.players[1].character.hat,5);
  assert.equal(after.players[1].character.gait,2);
  before.players[1].character=after.players[1].character;
  assert.deepEqual(after,before);
  await p.reload();
  await p.waitForSelector(".player img.avatar");
  assert.deepEqual(await state(),after);
  await p.click('.player[data-seat="2"]');
  assert.equal(await p.locator(".profile-body .local-character").count(),0);
  await p.click("dialog[open] .close");
  await settings();
  await p.selectOption("#total","10");
  await p.selectOption("#human","10");
  assert.equal(await p.locator("#nicknames .local-character").count(),10);
  await p.locator("#nicknames .local-character").last().click();
  await edit(1,5);
  await p.selectOption("#turn-order","seat");
  await p.click("dialog footer button");
  await p.waitForSelector("#roll:enabled");
  assert.deepEqual((await state()).players.map(x=>x.character?.gait),[4,2,...Array(7).fill(undefined),5]);
  assert.equal(requests.length,0);
  console.log("Offline character setup, edits without match changes, reload, seat memory, bots and ten players passed");
} finally {await browser.close();}
