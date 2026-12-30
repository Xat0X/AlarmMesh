// Exercise visibility against a simulated panel transport only.
const assert=require("node:assert/strict");

module.exports=async function checkVisibility(page,panel,capture,fits,width,language) {
  await page.evaluate(nl=>{
    const f=window.fixture,p=document.querySelector("alarmmesh-panel");
    window.visibilityCalls=[];
    p._hass.callWS=async msg=>{
      window.visibilityCalls.push(msg);
      if(msg.type!=="alarmmesh/climate_visibility" || window.failVisibility) throw Error("Rejected");
      f.climate.sensors.find(s=>s.source===msg.source).home_visible=msg.visible;
      window.push(structuredClone(f));
    };
    const up={id:"up",name:nl?"Bovenverdieping":"Upstairs",level:1};
    const down={id:"down",name:nl?"Gelijkvloers":"Ground floor",level:0};
    const bed=nl?"Slaapkamer":"Bedroom", room=nl?"Woonkamer":"Living room";
    const hobby=nl?"Hobbyruimte":"Study", desk=nl?"Bureel":"Desk";
    const air=(source,area,area_id,floor,name,value,metric="temperature")=>({
      source,area,area_id,floor,name,value,metric,status:"current",entity:"sensor."+source,
      unit:metric==="humidity"?"%":"°C"
    });
    const trio=(area,id,level)=>[
      air(id+"_room",area,id,level,area+(nl?" Ruimte temperatuur":" Indoor temperature"),22),
      air(id+"_outside",area,id,level,area+(nl?" Buiten temperatuur":" Outdoor temperature"),7.5),
      air(id+"_rh",area,id,level,area+(nl?" Ruimtevochtigheid":" Relative humidity"),55,"humidity")
    ];
    f.climate={rules:[],revision:0,sensors:[
      air("hvac_room_temperature",hobby,"h",up,desk,21),
      air("hvac_buiten_temperatuur",hobby,"h",up,desk,7.5),
      ...trio(bed,"a",up),air("humidifier",bed,"a",up,nl?"Humidifier Luchtvochtigheid":"Humidifier humidity",69,"humidity"),
      ...trio(room,"b",down)
    ]};
    f.sources=[{entity_id:"binary_sensor.demo",name:"Hall",area_name:"Hall",area_id:"hall",floor:down,status:"NO_SMOKE_REPORTED",ha_state:"off",groups:[]}];
    f.usable=1;f.result.smoke="NO_SMOKE_REPORTED";
    window.push(structuredClone(f));
    p.go("overview");
  },language==="nl");
  const home=()=>page.evaluate(()=>document.querySelector("alarmmesh-panel").go("overview"));
  const toggle=id=>panel.locator('[data-sticky="visibility-'+id+'"]');
  const metric=id=>panel.locator('[data-sticky="trend-'+id+'"]');
  const manage=panel.locator(".home-climate");
  await manage.waitFor();
  await page.evaluate(()=>{
    const f=window.fixture;
    f.panel_version="previous";
    window.push(structuredClone(f));
  });
  await panel.locator(".panel-update button").waitFor();
  await page.evaluate(()=>{
    const f=window.fixture;
    f.panel_version=document.querySelector("alarmmesh-panel").shadowRoot.querySelector("footer small").textContent.split(" ")[1];
    window.push(structuredClone(f));
  });
  assert.equal(await panel.locator(".panel-update").count(),0);
  await fits(".room-summary");
  await fits(".room-metric");
  assert.notEqual(await metric("hvac_room_temperature").innerText(),await metric("hvac_buiten_temperatuur").innerText());
  const inside=await metric("hvac_room_temperature").locator("small").first().innerText();
  await capture("before",true);
  await manage.click();
  const id="hvac_buiten_temperatuur";
  const compact=panel.locator('[data-sticky="compact-readings"]');
  await compact.click();
  assert.equal(await panel.locator(".climate-buttons:visible").count(),0);
  await toggle(id).click();
  assert.equal(await toggle(id).getAttribute("aria-checked"),"false");
  assert.equal(await panel.locator(".climate-buttons:visible").count(),0);
  await fits(".reading-head");
  await capture("compact-readings");
  await compact.click();
  assert.ok(await panel.locator(".climate-buttons:visible").count());
  assert.equal(await panel.locator('[data-hidden-home="true"]').count(),1);
  assert.deepEqual(await page.evaluate(()=>window.visibilityCalls),[{type:"alarmmesh/climate_visibility",source:id,visible:false}]);
  await fits(".climate-card");await fits(".reading-head");
  await page.evaluate(()=>{document.querySelector("alarmmesh-panel").shadowRoot.querySelector("main").scrollTop=0;});
  if(width<620) await toggle(id).evaluate(node=>node.closest("article").scrollIntoView({block:"center"}));
  await page.mouse.move(0,0);
  await capture("visibility");
  const source=panel.locator('[data-sticky="reading-source-hvac_buiten_temperatuur"]');
  await source.click();
  await page.evaluate(()=>{window.fixture.climate.sensors[1].value++;window.push(structuredClone(window.fixture));});
  assert.equal(await source.evaluate(node=>node.parentElement.open),true);
  await source.click();
  await toggle("a_outside").click();await toggle("b_outside").click();
  await home();
  assert.equal(await metric(id).count(),0);
  assert.equal(await metric("a_outside").count(),0);
  assert.equal(await panel.locator(".extra-metrics").count(),0);
  assert.equal(await panel.locator(".room-metric").count(),6);
  assert.equal(await metric("hvac_room_temperature").locator("small").first().innerText(),inside);
  await capture("after",true);
  await manage.click();
  if(width<620) await panel.locator(".climate-state-picker").selectOption("hidden");
  else await panel.locator('.climate-toggle[data-mode="hidden"]').click();
  assert.equal(await panel.locator(".climate-card").count(),3);
  await capture("hidden");
  await toggle(id).focus();
  await page.keyboard.press("Space");
  await page.waitForFunction(()=>window.visibilityCalls.length===4);
  assert.equal(await panel.locator(".climate-card").count(),2);
  await home();
  assert.equal(await metric(id).count(),1);
  await manage.click();
  await page.evaluate(()=>{window.failVisibility=true});
  await toggle(id).click();
  assert.equal(await toggle(id).getAttribute("aria-checked"),"true");
  await panel.locator('.climate-card [role="alert"]').waitFor();
  await page.evaluate(()=>{
    const f=window.fixture;
    for(const s of f.climate.sensors) s.home_visible=false;
    window.push(structuredClone(f));
  });
  await home();
  assert.equal(await panel.locator(".room-metric").count(),0);
  assert.equal(await panel.locator(".floor-card").count(),1);
  assert.equal(await panel.locator(".floor-room").count(),1);
  await page.evaluate(()=>{
    const f=window.fixture;
    f.sources=[];f.result.smoke="INDETERMINATE";
    window.push(structuredClone(f));
  });
  assert.equal(await panel.locator(".floor-card,.climate-card").count(),0);
  await manage.waitFor();
  assert.equal(await panel.locator(".climate-link").count(),0);
  await manage.click();
  assert.equal(await panel.locator('[data-hidden-home="true"]').count(),9);
  assert((await page.evaluate(()=>window.visibilityCalls)).every(m=>m.type==="alarmmesh/climate_visibility"));
};
