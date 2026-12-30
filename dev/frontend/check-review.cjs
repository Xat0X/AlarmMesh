// Run through check-redesign.cjs --review23=1. In-memory simulation only.
const assert=require("node:assert/strict");
const path=require("node:path");

module.exports=async function checkReview(page,out,key,width,record) {
  const panel=page.locator("alarmmesh-panel"), dialog=panel.locator("dialog");
  const button=id=>dialog.locator('[data-review="'+id+'"]');
  const settle=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r)))));
  const back=async id=>{
    await dialog.locator(".dialog-close").click();
    await button(id).waitFor();
    await settle();
  };
  async function check(name,shot=true){
    await settle();
    const fits=await dialog.evaluate(d=>{
      const r=d.getBoundingClientRect();
      return r.left>=-1 && r.right<=innerWidth+1 && d.scrollWidth<=d.clientWidth+1 &&
        [...d.querySelectorAll(".review-button,.review-field select,.practice-choices label")].every(b=>
          b.getBoundingClientRect().height>=43.9 && b.getBoundingClientRect().left>=r.left-1 &&
          b.getBoundingClientRect().right<=r.right+1 && (b.tagName==="SELECT" || b.scrollWidth<=b.clientWidth+1));
    });
    record({name,ok:fits});
    if(shot) await page.screenshot({path:path.join(out,key+"-"+name+".png")});
  }
  await page.evaluate(()=>{
    const d=structuredClone(window.snapshots.usual),nl=window.hass.language==="nl";
    const phone=d.automation.recipients[0],group=d.groups[0];
    d.sources=d.sources.slice(0,4);
    for(const [i,s] of d.sources.entries()){
      s.status="NO_SMOKE_REPORTED";s.area_name=(nl?["Hobbyruimte","Hal","Slaapkamer","Zolder"]:["Study","Hall","Bedroom","Attic"])[i];
      s.name=(nl?"Rookmelder ":"Smoke detector ")+s.area_name;
    }
    group.name=nl?"Rookmelders boven":"Upstairs";
    group.origins=d.sources.map(s=>s.entity_id);
    d.groups=[group];
    phone.name=nl?"Gezinstelefoon":"Family phone";
    const profile={platform:"android",critical:true};
    const phones=[{target:phone.service,name:phone.name,selected:true,enabled:true,profile,eligible:true,reason:"preview_eligible"}];
    const target=id=>({target:"siren.hall",source:d.sources[1].entity_id,eligible:true,
      via:[{group:id,safe_stop:true,eligible:true,reason:"preview_eligible"}]});
    const binding={target:"switch.main",identity:"fixture",position:"sensor.pos"};
    const name=nl?"Hoofdkraan":"Main valve";
    d.valve_choices=[{name,binding,position:40,reported_state:"on",reported_at:new Date().toISOString()}];
    d.hazard_groups=[];
    const hazards=[];
    for(const k of ["heat","water_leak","level","carbon_monoxide","gas","manual"])
      d[k]={...d[k],sources:[],incidents:[],configured_phones:[]};
    for(const [kind,id,area,source] of [
      ["heat","dryer",nl?"Wasruimte":"Laundry",nl?"Droogkast":"Dryer"],
      ["co","heater",nl?"Kelder":"Cellar",nl?"Ketel":"Boiler"],
      ["water","sink",nl?"Keuken":"Kitchen",nl?"Vaatwasser":"Dishwasher"],
      ["water","bath",nl?"Badkamer":"Bathroom",nl?"Ligbad":"Bath"],
      ["level","pump",nl?"Kelder":"Cellar",nl?"Pomp":"Pump"]
    ]){
      const groupId=kind+"1";
      const field=({co:"carbon_monoxide",water:"water_leak"})[kind]||kind;
      const g=d.hazard_groups.find(g=>g.id===groupId);
      if(g)g.members.push(id);
      else d.hazard_groups.push({kind,id:groupId,name:({heat:nl?"Hitte":"Heat",co:"CO",water:nl?"Waterlekken":"Leaks",
        level:nl?"Hoog water":"High water"})[kind],members:[id],phones:[phone.service],
        phone_profiles:{},valves:kind==="water"?[binding]:[]});
      d[field].sources.push({key:id,name:source,area,state:"off",groups:[groupId],phones:[phone.service]});
      hazards.push({kind,source:id,state:"off",groups:[{id:groupId}],phones,targets:kind==="heat"?[target(groupId)]:[],
        valves:kind==="water"?[{target:binding.target,name,eligible:true,reason:"preview_eligible"}]:[]});
    }
    const rows=d.sources.map(s=>({source:s.entity_id,status:s.status,targets:[target(group.id)],phones,groups:[{id:group.id,scripts:[]}]}));
    window.hass.callWS=async m=>{
      if(m.type!=="alarmmesh/alarm_settings"||!m.whole_home){window.writes.push(m.type);throw Error(m.type)}
      return {readonly:true,entry_id:d.entry_id,revision:d.revision,routing_revision:d.routing_revision??0,
        settings_revision:d.automation?.settings?.revision??0,rows,hazards};
    };
    window.send(d);
    const settings=d.automation.settings;
    settings.enabled=true;
    settings.recipients=[{service:phone.service,enabled:true,profile:{platform:"android",critical:false}}];
    const drill={kind:"route",id:d.sources[0].entity_id};
    window.panel.recordPractice(drill);
    window.panel.markPractice(drill,"completed");
    settings.recipients=[{service:phone.service,enabled:true,profile}];
    window.panel.openDialog({kind:"homeCheck"});
  });
  await button("outages").waitFor({timeout:3000});
  await dialog.evaluate(d=>Promise.all(d.getAnimations().map(anim=>anim.finished)));
  await check("overview");
  const tiles=await dialog.locator(".review-launch button").evaluateAll(items=>items.map(b=>Math.round(b.getBoundingClientRect().top)));
  if(width===768) assert.deepEqual([...new Set(tiles)].map(y=>tiles.filter(t=>t===y).length),[3,2]);
  if(width===1440) assert.equal(new Set(tiles).size,1);
  await dialog.locator(".practice19 summary").click();
  await dialog.locator(".practice-change").first().waitFor({timeout:4000});
  await dialog.locator(".practice19").evaluate(e=>e.scrollIntoView({block:"start"}));
  await check("changes");
  await dialog.locator(".practice19 summary").click();
  await button("outages").click();
  const inputs=dialog.locator(".practice-choices input");
  assert.equal(await inputs.count(),3);
  await inputs.first().focus();
  await page.keyboard.press("Space");
  await dialog.locator(".review-results .review-line").first().waitFor();
  await check("outages");
  await page.evaluate(()=>{
    window.panel.data.valve_choices[0].position=41;
    window.panel.detail.refresh();
  });
  await settle();
  assert.ok(await inputs.first().isChecked());
  await inputs.nth(1).check();
  await inputs.nth(2).check();
  assert.equal(await dialog.locator(".review-table td:last-child").allTextContents().then(v=>v.join("")),"000");
  const jump=dialog.locator('[data-review^="look-"]').last();
  await settle();
  await jump.focus();
  await jump.evaluate(e=>e.scrollIntoView({block:"center",behavior:"instant"}));
  await settle();
  const top=await dialog.evaluate(d=>d.scrollTop);
  await page.keyboard.press("Enter");
  const saved=await page.evaluate(()=>[window.panel.detail.backToCheck?.returnTop,window.panel.detail.backToCheck?.returnControl]);
  await dialog.locator(".hc-card[open]").waitFor({timeout:3000});
  await back("reset");
  const restoredTop=await dialog.evaluate(d=>[d.scrollTop,d.scrollHeight,d.clientHeight,d.getRootNode().activeElement?.outerHTML.slice(0,100)]);
  assert.ok(Math.abs(restoredTop[0]-top)<4,JSON.stringify({top,saved,restoredTop}));
  assert.equal(await dialog.locator(".practice-choices input:checked").count(),3);
  assert.ok(await jump.evaluate(e=>e===e.getRootNode().activeElement));
  record({name:"nested return",ok:true});
  await button("reset").click();
  assert.equal(await dialog.locator(".review-results .review-line").count(),0);
  await back("outages");
  await button("combined").click();
  await button("a").selectOption({index:0});
  await button("b").selectOption("heat:dryer");
  await check("combined");
  await button("clear-0").click();
  assert.ok(await button("clear-0").isDisabled());
  await button("clear-1").click();
  await button("restart").click();
  await button("a").selectOption("water:sink");
  await button("b").selectOption("water:bath");
  await button("clear-1").click();
  await check("shared");
  await button("clear-0").click();
  assert.ok(await button("restart").isEnabled());
  await back("combined");
  await button("why").click();
  await button("phone").waitFor();
  assert.equal(await dialog.locator(".review-edit").count(),5);
  await check("why");
  await back("why");
  await button("valves").click();
  await dialog.locator('[data-position="partial"]').waitFor();
  await check("valves");
  await back("valves");
  await button("findings").click();
  await button("item-0").waitFor();
  await check("findings");
  for(const palette of ["dune","graphite","classic","aurora"]){
    await page.evaluate(p=>window.panel.appearance.choose(p,true),palette);
    await check(palette,false);
  }
  await back("findings");
  await dialog.locator(".dialog-close").click();
  if(width<=430){
    await panel.locator(".shell main").evaluate(e=>e.scrollTop=180);
    const scroll=await panel.locator(".shell main").evaluate(e=>e.scrollTop);
    await panel.locator('.house-tabs [data-page="devices"]').click();
    await panel.locator('.house-tabs [data-page="overview"]').click();
    await settle();
    const restored=await panel.locator(".shell main").evaluate(e=>e.scrollTop);
    assert.ok(scroll>0 && Math.abs(scroll-restored)<3,"scroll restoration "+scroll+" -> "+restored);
    record({name:"tab scroll",ok:true});
  }
  assert.deepEqual(await page.evaluate(()=>window.writes),[]);
  record({name:"read-only",ok:true});
};
