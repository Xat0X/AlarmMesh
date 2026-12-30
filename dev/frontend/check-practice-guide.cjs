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
      s.name=(nl?"Rookmelder ":"Smoke detector ")+rooms[i];s.floor={id:"upper",level:1,name:nl?"Boven":"Upper"};
    }
    const group=d.groups[0];
    group.name=nl?"Rookmelders boven":"Upstairs";
    const phone=d.automation.recipients[0];
    phone.name=nl?"Gezinstelefoon":"Family phone";
    window.hass.callWS=async m=>{
      if(m.type!=="alarmmesh/route"){window.writes.push(m.type);throw Error(m.type)}
      if(m.kind==="water") {
        const snap=window.panel.data;
        const src=snap.water_leak.sources.find(s=>s.key===m.source);
        return {readonly:true,kind:m.kind,source:m.source,state:src.state,revision:snap.revision,
          entry_id:snap.entry_id,routing_revision:snap.routing_revision??0,settings_revision:snap.automation?.settings?.revision??0,
          groups:(src.groups||[]).map(id=>({id})),phones:(src.phones||snap.water_leak.configured_phones||[]).map(target=>({
            target,eligible:true,reason:"preview_eligible"})),targets:[],valves:[{target:"valve.main",name:"Main",eligible:true,reason:"preview_eligible"}],
          notification_preview:{title:"Water",message:"Simulated leak"}};
      }
      return {readonly:true,revision:d.revision,notification_preview:{title:nl?"Rook gemeld":"Smoke reported",
        message:rooms[0],private:false},targets:d.sources.slice(1,4).map(s=>({
        source:s.entity_id,target:"siren."+s.area_id,eligible:true,
        via:[{group:group.id,safe_stop:true,eligible:true,reason:"preview_eligible"}]
      })),phones:[{target:phone.service,name:phone.name,profile:{platform:"android",critical:true},selected:true,eligible:true,reason:"preview_eligible"}],groups:[]};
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
  assert.equal(await dialog.locator(".practice-level .route-card").count(),4);
  const area=dialog.locator(".practice-level .route-card").first();
  await area.focus();
  await page.keyboard.press("Enter");
  assert.equal(await area.getAttribute("aria-expanded"),"true");
  await dialog.locator('.practice-toolbar [data-view=list]').click();
  assert.equal(await dialog.locator(".practice-level").count(),0);
  assert.equal(await dialog.locator(".route-card").count(),5);
  await dialog.locator('.practice-toolbar [data-view=house]').click();
  await dialog.locator(".practice-if summary").click();
  const failPhone=dialog.locator('.practice-if input[value^="phone:"]');
  await failPhone.check();
  assert.equal(await dialog.locator(".practice-examples").count(),0);
  assert.equal(await dialog.locator(".practice-remaining").count(),1);
  assert.equal(await dialog.locator(".route-warning").count(),1);
  assert.equal(await dialog.locator(".route-card[data-branch=siren]").count(),3);
  assert.equal(await failPhone.evaluate(n=>n.getRootNode().activeElement===n),true);
  await check("outage");
  await dialog.locator(".practice-if > button").click();
  await dialog.locator(".practice-if summary").click();
  await button("play").click();
  for(let i=0;i<3;i++) await button("next").click();
  assert.equal(await page.evaluate(()=>panel.practices[0].stage),"completed");
  record({name:"room detail, local phone outage and completion",ok:true});

  await page.evaluate(()=>{
    panel.closeDialog();
    panel.openDialog({kind:"coDrill",hazard:"water",id:panel.data.water_leak.sources[0].key});
  });
  await button("play").click();
  await current("source").waitFor();
  await button("next").click();
  await check("water");
  await dialog.locator(".practice-if summary").click();
  await dialog.locator('.practice-if input[value^="valve:"]').check();
  assert.equal(await dialog.locator(".route-card[data-branch=valve]").count(),0);
  await check("valve-offline",false);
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
