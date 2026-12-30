// Run via check-redesign.cjs --mobile-cleanup=1. The transport and viewport are synthetic.
const assert = require("node:assert/strict");
const path = require("node:path");

module.exports = async function checkMobileCleanup(page, out, key, width, record) {
  const panel = page.locator("alarmmesh-panel");
  const tab = name => panel.locator('.house-tabs [data-page="'+name+'"]');
  const view = name => panel.locator('.detector-views [data-page="'+name+'"]');
  const settle = () => page.evaluate(() => new Promise(resolve => {
    requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  }));
  const shot = async name => {
    await settle();
    const fits = await panel.evaluate(p=>{
      const main=p.shadowRoot.querySelector("main");
      const items=main.querySelectorAll(".detector-views button,.floor-links button,.reading-chooser button");
      return main.scrollWidth<=main.clientWidth+1 && [...items].every(b=>
        b.scrollWidth<=b.clientWidth+1 && b.getBoundingClientRect().height>=44);
    });
    record({name:"layout "+name,ok:fits});
    await page.screenshot({path:path.join(out,key+"-"+name+".png"),animations:"disabled"});
  };
  await page.evaluate(() => {
    const data = structuredClone(window.snapshots.usual);
    const s = data.sources[0];
    data.climate = {rules:[], revision:0, sensors:Array.from({length:43},(_,i)=>({
      source:"sim_temp_"+i, entity:"sensor.sim_temp_"+i, name:"Sensor "+(i+1),
      metric:"temperature", unit:"°C", value:i<2 ? null : 19+i%5,
      status:i<2?"unavailable":"current", home_visible:i!==5,
      area_id:s.area_id, area:s.area_name, floor:s.floor
    }))};
    window.send(data);
    window.panel.go("overview");
  });
  const mobile = width<700;
  if (mobile) {
    await page.evaluate(()=>{
      document.body.style.cssText += ";height:100dvh;box-sizing:border-box;overflow:hidden";
      panel.style.cssText += ";--safe-bottom:34px;--safe-top:54px";
    });
  }
  const check = async (name,bottom,top=0) => {
    await settle();
    const info = await panel.evaluate((p,{bottom,top})=>{
      const root=p.shadowRoot,nav=root.querySelector(".house-tabs");
      const b=nav.getBoundingClientRect(), main=root.querySelector("main").getBoundingClientRect();
      const last=bottom ?? innerHeight;
      const hit=[...nav.querySelectorAll("button")].filter(button=>{
        const r=button.getBoundingClientRect();
        const target=root.elementFromPoint(r.left+r.width/2,r.bottom-3);
        return button.contains(target) && r.bottom<=last-33 && r.height>=44 && r.width>=44;
      }).length;
      return {bottom:Math.round(b.bottom),expected:last,hit,
        clear:main.bottom<=b.top+1 && b.top>=top, fits:nav.scrollWidth<=nav.clientWidth+1};
    },{bottom,top});
    record({name,ok:info.hit===4 && info.clear && info.fits && Math.abs(info.bottom-info.expected)<=1,...info});
  };
  if(mobile) await check("initial bar");
  await shot("home");
  assert.equal(await panel.locator(".home-climate,.climate-link").count(),1);
  await tab("devices").click();
  await shot("devices");
  assert.equal(await panel.locator(".home-climate,.climate-link").count(),0);
  assert.equal(await view("climate").locator(".climate-missing").innerText(),"2");
  assert.equal(await panel.locator(".filter-summary:visible").count(),0);
  if(mobile) {
    await check("first tab");
    await panel.locator('[name="device-name"]').fill("Sim");
    await page.evaluate(()=>{
      const vp=visualViewport;
      Object.defineProperties(vp,{
        height:{configurable:true,value:innerHeight-280},
        offsetTop:{configurable:true,value:48}
      });
      vp.dispatchEvent(new Event("resize"));
    });
    await check("keyboard pan",page.viewportSize().height-232,48);
    await page.evaluate(()=>{
      const vp=visualViewport;
      // WebViews can briefly report a full viewport with the old keyboard pan.
      delete vp.height;
      vp.dispatchEvent(new Event("resize"));
      panel.shadowRoot.querySelector('[name="device-name"]').blur();
    });
    await shot("pan");
    await check("stale keyboard pan");
    await page.evaluate(()=>{
      delete visualViewport.offsetTop;
      visualViewport.dispatchEvent(new Event("resize"));
    });
    await panel.locator(".task-search").click();
    await panel.locator('dialog input[name="task-search"]').fill("alarm");
    await panel.locator("dialog .dialog-close").click();
    await check("after dialog");
    // Simulate a later HA safe-area adjustment with no window or container resize.
    await page.evaluate(()=>document.body.style.paddingTop="54px");
    await shot("shift");
    await check("host moved");
    await tab("overview").evaluate(b=>b.click());
    await check("second tab");
    await page.evaluate(()=>document.body.style.paddingTop="0px");
    await check("host restored");
    await page.evaluate(()=>{
      document.body.style.height="calc(100dvh - 42px)";
      window.dispatchEvent(new Event("pageshow"));
    });
    await check("host clipped",page.viewportSize().height-42);
    await page.evaluate(()=>document.body.style.height="100dvh");
    await check("host expanded");
    const portrait=page.viewportSize();
    await page.setViewportSize({width:portrait.height,height:portrait.width});
    await settle();
    await page.setViewportSize(portrait);
    await check("return to portrait");
    for (const name of ["devices","groups","activity","overview"]) {
      await tab(name).click();
      await page.evaluate(()=>{
        const main=window.panel.shadowRoot.querySelector("main");
        main.scrollTop=main.scrollHeight;
      });
      await check("after scroll on "+name);
    }
    await page.evaluate(()=>{
      window.beforeAlarm=window.panel.data;
      window.send(window.activate(structuredClone(window.snapshots.usual)));
    });
    await check("active incidents");
    await page.evaluate(()=>window.send(window.beforeAlarm));
    await tab("devices").click();
  }
  await panel.locator('[name="device-name"]').fill("");
  await view("climate").click();
  await shot("climate");
  assert.match(await panel.locator(".reading-chooser strong").innerText(),/42.+43/);
  const pager=await panel.locator(".climate-pages button").evaluateAll(buttons=>buttons.map(b=>b.dataset.sticky));
  assert.equal(new Set(pager).size,4);
  await view("rooms").click();
  await shot("rooms");
  assert.equal(await panel.locator(".home-climate,.climate-link").count(),0);
  assert.equal(await view("climate").count(),1);
  assert.deepEqual(await page.evaluate(()=>window.writes),[]);
};
