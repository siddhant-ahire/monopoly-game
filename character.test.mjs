import { chromium } from "playwright";
import assert from "node:assert/strict";
import { choices } from "./character.js";

const browser = await chromium.launch({channel:"chrome",args:["--enable-unsafe-swiftshader"]});
const shot = (locator,name) => locator.screenshot({path:process.env.SHOTS+"/studio-"+name+".png"});
try {
  async function player(width, name) {
    const p = await browser.newPage({viewport:{width,height:844}});
    p.setDefaultTimeout(15000);
    p.on("pageerror", e=>{throw e});
    await p.goto(process.env.TEST_URL);
    await p.click(".switch");
    await p.fill("[name=name]",name);
    await p.fill("[name=password]","test-account-123");
    await p.click("#lobby .primary");
    await p.waitForSelector("#character");
    return p;
  }
  const a=await player(1360,"LookA"), b=await player(390,"LookB");
  for(const [p,index] of [[a,0],[b,1]]) {
    await p.click("#character");
    const tab = text => p.locator(".studio-tabs").getByText(text,{exact:true}).click();
    const pick = (key,id) => p.click('[data-key="'+key+'"][data-index="'+id+'"]');
    await pick("skin",index+1);
    await tab("Hair");
    await pick("hair",index+1);
    await tab("Gear");
    await pick("hat",index ? 2 : 3);
    await pick("glasses",index ? 2 : 1);
    assert(await p.locator(".runway").evaluate(el=>{
      const frame=el.getBoundingClientRect(), canvas=el.querySelector("canvas").getBoundingClientRect();
      return canvas.height>150 && canvas.top>=frame.top-1 && canvas.bottom<=frame.bottom+1;
    }));
    await shot(p.locator(".studio"),"gear-"+index);
    await tab("Style");
    await pick("outfit",index ? 2 : 3);
    await pick("jacket",index ? 4 : 0);
    await pick("polish",1);
    await shot(p.locator(".studio"),"style-"+index);
    await tab("Motion");
    if (!index) for(const i of choices.gait.keys()) await pick("gait",i);
    await pick("gait",index ? 2 : 4);
    await shot(p.locator(".studio"),"motion-"+index);
    assert(await p.locator(".studio").evaluate(d=>d.scrollWidth<=d.clientWidth));
    await p.click(".store");
    await p.waitForSelector(".studio",{state:"detached"});
    await p.reload();
    await p.waitForSelector("#character");
    assert.match(await p.innerText("#character"),index ? /Sprint/ : /Hop/);
    await p.click("#character");
    await tab("Gear");
    assert.equal(await p.getAttribute('[data-key="hat"][aria-pressed="true"]',"data-index"),index?"2":"3");
    await p.click(".shuffle");
    await p.click(".studio-title button");
  }
  await a.selectOption("#turn-order","join");
  await a.click("#create");
  await a.waitForSelector("#copy span");
  await b.fill("#code",await a.innerText("#copy span"));
  await b.click("#lobby .secondary");
  await a.waitForSelector("#roll:enabled");
  for(const p of [a,b]) {
    await p.waitForSelector('.player[data-seat="1"] img.avatar');
    const portraits=await p.locator(".player img.avatar").evaluateAll(nodes=>nodes.map(n=>n.src));
    assert.equal(new Set(portraits).size,2);
  }
  await shot(a.locator("#board"),"board");
  await a.click("#roll");
  await b.waitForFunction(()=>document.querySelector('.player[data-seat="0"] .location')?.textContent.includes("Start")===false ||
    document.querySelector(".player[data-seat='1'].active"),null,{timeout:22000});
  console.log("Character studio, six movement choices, persistence, host and guest portraits and online movement passed");
} finally { await browser.close(); }
