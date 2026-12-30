// Run through check-redesign.cjs --practice-guide=1. No HA connection is used.
const assert = require("node:assert/strict");
const path = require("node:path");

module.exports = async function checkPracticeGuide(page, out, key, width, record) {
  const panel = page.locator("alarmmesh-panel"), dialog = panel.locator("dialog");
  const button = name => dialog.locator('[data-guide="'+name+'"]');
  const current = name => dialog.locator('.floor-route-map[data-step="'+name+'"]');
  const settle = () => page.evaluate(() => new Promise(resolve => {
    requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  }));
  async function check(name, shot=true) {
    await settle();
    const fits = await dialog.evaluate(d => {
      const area = d.getBoundingClientRect();
      const controls = [...d.querySelectorAll(".guide-controls button,.exercise-controls button")].filter(b=>!b.hidden);
      return d.scrollWidth<=d.clientWidth+1 && area.right<=innerWidth+1 && area.left>=-1 &&
        controls.every(b=>b.scrollWidth<=b.clientWidth+1 && b.getBoundingClientRect().height>=44);
    });
    record({name,ok:fits});
    if (shot) await page.screenshot({path:path.join(out,key+"-"+name+".png")});
  }
  await page.emulateMedia({reducedMotion:"no-preference"});
  await page.evaluate(()=>{
    const d = structuredClone(window.snapshots.usual);
    const nl=window.hass.language==="nl";
    const rooms=nl?["Hobbyruimte","Slaapkamer 1","Slaapkamer 2","Zolder"]:["Study","Bedroom 1","Bedroom 2","Attic"];
    for(const [i,s] of d.sources.slice(0,4).entries()){
      s.area_name=rooms[i];s.area_id="room-"+i;
      s.name=(nl?"Rookmelder ":"Smoke detector ")+rooms[i];s.floor={id:"upper",level:1,name:"Upper"};
    }
    const group=d.groups[0];
    group.name=nl?"Rookmelders boven":"Upstairs";
    const phone=d.automation.recipients[0];
    phone.name=nl?"Gezinstelefoon":"Family phone";
    window.hass.callWS=async m=>{
      if(m.type!=="alarmmesh/route"){window.writes.push(m.type);throw Error(m.type)}
      return {readonly:true,revision:d.revision,targets:d.sources.slice(1,4).map(s=>({
        source:s.entity_id,target:"siren."+s.area_id,eligible:true,
        via:[{group:group.id,safe_stop:true,eligible:true,reason:"preview_eligible"}]
      })),phones:[{target:phone.service,name:phone.name,selected:true,eligible:true,reason:"preview_eligible"}],groups:[]};
    };
    window.send(d);
    window.panel.openDialog({kind:"route",id:d.sources[0].entity_id});
  });
  const start = dialog.locator(".exercise-controls button");
  await start.first().waitFor();
  await dialog.evaluate(d=>Promise.all(d.getAnimations().map(anim=>anim.finished)));
  assert.equal(await dialog.locator(".exercise-origin h2").count(),1);
  await check("start");
  await start.last().click();
  await current("source").waitFor();
  assert.equal(await dialog.locator('[data-playback="playing"]').count(),1);
  await check("source");
  const auto = key==="nl-dark-390";
  if (auto) {
    await current("siren").waitFor({timeout:7500});
    await page.waitForTimeout(210);
    assert.equal(await dialog.locator(".guide-hop i").evaluate(i=>getComputedStyle(i,"::after").animationName),"route-hop");
    await check("moving");
  }
  await button("play").click();
  assert.equal(await dialog.locator('[data-playback="paused"]').count(),1);
  if (!auto) await button("next").click();
  await current("siren").waitFor();
  assert.equal(await dialog.locator(".route-card.guide-current").count(),3);
  assert.equal(await dialog.locator("path.guide-current").count(),3);
  await check("siren");
  await button("next").click();
  await current("phone").waitFor();
  assert.equal(await dialog.locator("path.guide-current").count(),1);
  await check("phone");
  await button("previous").click();
  await current("siren").waitFor();
  await button("play").click();
  assert.equal(await dialog.locator('[data-playback="playing"]').count(),1);
  await button("all").click();
  await current("all").waitFor();
  await check("full");
  await page.emulateMedia({reducedMotion:"reduce"});
  await button("play").click();
  await current("source").waitFor();
  assert.equal(await dialog.locator('[data-playback="paused"]').count(),1);
  await button("next").click();
  assert.equal(await dialog.locator("path.guide-current").first().evaluate(path=>getComputedStyle(path).animationName),"none");
  await check("reduced",false);
  await page.evaluate(()=>{
    panel.closeDialog();
    panel.openDialog({kind:"coDrill",hazard:"water",id:panel.data.water_leak.sources[0].key});
  });
  await button("play").click();
  await current("source").waitFor();
  await button("next").click();
  await check("water");
  const waterStep=await dialog.locator(".floor-route-map").getAttribute("data-step");
  await page.evaluate(()=>{
    const update=structuredClone(panel.data);
    update.title="Unrelated refresh";
    window.send(update);
  });
  assert.equal(await dialog.locator(".floor-route-map").getAttribute("data-step"),waterStep);
  record({name:"unrelated update preserves practice step",ok:true});
  await page.evaluate(()=>window.send(window.activate(structuredClone(window.snapshots.usual))));
  assert.equal(await dialog.count(),0);
  assert.equal(await panel.locator(".route-guide").count(),0);
  assert.deepEqual(await page.evaluate(()=>window.writes),[]);
  record({name:"live alarm takes priority, no writes",ok:true});
};
