// Uses the intercepted loopback fixture in check-history.cjs, never a live HA instance.
const assert=require("node:assert/strict");
const path=require("node:path");
module.exports=async(page,panel,width,language,dark)=>{
  const capture=async(name)=>{
    if(!process.env.ALARMMESH_SCREENS)return;
    const dest=path.join(process.env.ALARMMESH_SCREENS,[language,dark?"dark":"light",width,name].join("-")+".png");
    await page.mouse.move(0,0);
    await page.screenshot({path:dest,animations:"disabled"});
  };
  await page.evaluate(({nl,labels})=>{
    const f=window.fixture;
    const up={id:"up",name:nl?"Bovenverdieping":"Upstairs",level:1};
    const down={id:"down",name:nl?"Gelijkvloers":"Ground floor",level:0};
    const cellar={id:"cellar",name:nl?"Kelder":"Basement",level:-1};
    const plant={id:"technical",name:nl?"Technische ruimtes":"Utility rooms",level:-2};
    const utility=nl?"Technische ruimte":"Utility room";
    const sensors=[];
    function add(id,area,floor,metric,value,label){
      const source=id+"_"+sensors.length;
      sensors.push({source,entity:"sensor."+source,metric,value,area_id:id||null,area,floor,
        name:label,unit:metric==="humidity"?"%":"°C",status:value===null?"stale":"current"});
    }
    const names=nl?(labels||["Slaapkamer 1","Slaapkamer 2","Slaapkamer 3"]):["Bedroom 1","Bedroom 2","Bedroom 3"];
    const room=(id,area,floor,temp,rh,out)=>{
      add(id,area,floor,"temperature",temp,area+(nl?" Ruimte temperatuur":" Indoor temperature"));
      if(rh)add(id,area,floor,"humidity",rh,area+(nl?" Ruimtevochtigheid":" Relative humidity"));
      add(id,area,floor,"temperature",out,area+(nl?" Buiten temperatuur":" Outdoor temperature"));
    };
    room("bed1",names[0],up,22,55,7.5);
    room("bed2",names[1],up,22,45,7.5);
    room("bed3",names[2],up,21,55,7);
    room("office",nl?"Hobbyruimte":"Study",up,21,null,7);
    add("office",nl?"Hobbyruimte":"Study",up,"temperature",19.5,"Test sensor temperature");
    room("play",nl?"Speelkamer":"Playroom",down,22,null,7);
    room("living",nl?"Woonkamer":"Living room",down,22,40,7.5);
    for(const [suffix,v] of [["CH flow setpoint temp",35],["CH flow temp",38],["CH return temp",null]])
      add("tech",utility,plant,"temperature",v,"Heating controller "+suffix);
    for(let n=1;n<=16;n++)add("tech",utility,plant,"temperature",n,"Heating controller boiler "+n);
    add("",null,null,"temperature",21,"Display Temperature");
    add("",null,null,"humidity",31,"Display Humidity");
    f.climate={sensors,rules:[],revision:0};
    f.sources=[{...f.sources[0],area_name:utility,area_id:"tech",floor:plant,name:nl?"Rookmelder":"Smoke detector"}];
    f.rooms=[{id:"tech",name:utility,members:[f.sources[0].entity_id],result:{...f.result}}];
    f.water_leak={sources:[{key:"washer",name:"Washer",area_id:"laundry",area:nl?"Wasruimte":"Laundry",floor:cellar,state:"off"}],incidents:[]};
    f.carbon_monoxide={sources:[{key:"work",name:"CO",area_id:"work",area:nl?"Werkruimte":"Workshop",floor:cellar,state:"off"}],incidents:[]};
    f.usable=1;
    window.push(structuredClone(f));
  },{nl:language==="nl",labels:process.env.ALARMMESH_DEMO_LABELS?.split("|")});
  const sticky=k=>panel.locator('[data-sticky="'+k+'"]');
  const fit=async()=>{
    const issues=await panel.locator("main, .home-rooms, .home-room, .room-top, .home-rooms button, .metric-strip, .room-metric, .floor-head, .home-rooms summary").evaluateAll(nodes=>nodes.filter(e=>e.clientWidth &&
      (e.scrollWidth>e.clientWidth+2 || e.matches("button,summary") && e.getBoundingClientRect().height<43.5)).map(e=>[e.className,e.textContent.slice(0,65),e.scrollWidth,e.clientWidth,e.clientHeight]));
    assert.deepEqual(issues,[]);
  };
  const top=()=>panel.locator("main").evaluate(el=>el.scrollTop=0);
  const start=()=>panel.locator(".floor-overview").evaluate(el=>el.scrollIntoView({block:"start"}));
  const refresh=()=>page.evaluate(()=>{window.fixture.revision++;window.push(structuredClone(window.fixture))});
  const go=view=>panel.evaluate((el,v)=>el.go(v),view);
  await panel.locator(".home-room").first().waitFor();
  await fit();
  assert.equal(await panel.locator(".home-room").count(),10);
  assert.equal(await panel.locator(".outside-readings .room-metric").count(),6);
  assert.equal(await panel.locator(".home-room .room-metric:visible").count(),13);
  await top();await capture("home");await start();await capture("floors");
  await sticky("outside-readings").click();await refresh();
  assert.equal(await panel.locator(".outside-readings[open]").count(),1);
  await fit();await capture("outside");await sticky("outside-readings").click();
  const pin=sticky("room-star-bed2");
  await pin.focus();await page.keyboard.press("Space");
  assert.equal(await pin.getAttribute("aria-pressed"),"true");
  assert.equal(await panel.locator(".pin-room").first().getAttribute("data-sticky"),"room-star-bed2");
  assert.ok(await pin.evaluate(node=>node===node.getRootNode().activeElement));
  await panel.locator(".fold-floor").first().click();await refresh();
  assert.equal(await pin.isVisible(),false);
  await panel.locator(".fold-floor").first().click();
  await sticky("room-mode").click();await start();await fit();await capture("compact");
  await go("rooms");await top();await fit();await capture("directory");
  assert.equal(await panel.locator(".room-level").count(),5);
  assert.equal(await panel.locator(".home-room .room-card").count(),3);
  assert.equal(await panel.locator(".climate-choices").count(),0);
  assert.equal(await pin.getAttribute("aria-pressed"),"true");
  await sticky("room-mode").click();await top();await fit();await capture("cards");
  const extra=sticky("more-metrics-tech");
  await extra.click();await panel.locator(".extra-metrics .room-metric").first().waitFor();
  assert.equal(await panel.locator(".extra-metrics .room-metric").count(),19);
  await fit();await capture("technical");
  await sticky("room-climate-bed1").click();
  assert.equal(await panel.locator(".climate-card").count(),3);
  assert.equal(await panel.locator(".climate-room").count(),1);
  await go("overview");
  await page.evaluate(()=>{
    const f=window.fixture;
    f.water_leak.sources[0].state="on";
    f.water_leak.incidents=[{id:"sim",source:"washer",name:"Washer",status:"active",started:new Date().toISOString(),phones:{}}];
    window.push(structuredClone(f));
  });
  assert.equal(await panel.locator(".floor-overview").count(),0);
  await panel.locator(".priority-incident").first().waitFor();
  await top();await capture("leak");
  assert.deepEqual(await page.evaluate(()=>window.calls),[]);
};
