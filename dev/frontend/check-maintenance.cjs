// Runs in check-history's intercepted browser with a synthetic HA connection.
const assert=require("node:assert/strict");
const path=require("node:path");

module.exports=async(page,panel,width,language,dark)=>{
  const capture=async name=>{
    if(!process.env.ALARMMESH_SCREENS)return;
    const dest=path.join(process.env.ALARMMESH_SCREENS,[language,dark?"dark":"light",width,name].join("-")+".png");
    await page.mouse.move(0,0);
    await page.screenshot({path:dest,animations:"disabled"});
  };
  await page.evaluate(({nl,labels})=>{
    const f=window.fixture;
    const rooms=nl?["Hobbyruimte","Zolder",...labels]:["Study","Attic","Bedroom A","Bedroom B"];
    f.climate={rules:[],sensors:[]};
    f.maintenance={settings:{enabled:false,recipients:[],delay:5},issues:[]};
    f.review={issues:[],steps:[]};
    f.reminders={items:[],time_zone:"Europe/Brussels",revision:0};
    f.sources=rooms.map((area_name,i)=>({...f.sources[0],entity_id:"binary_sensor.sim_"+i,area_id:"room"+i,area_name,
      name:i===1?(nl?"Rookalarm Zolder Rook":"Attic smoke detector"):
        (i===0?"TEST":area_name.split(" ").at(-1))+" Heiman HS1SA-E-PLUS "+(nl?"Rook":"Smoke"),
      capability:{details:{maintenance:{battery_percent:[94,77,94,100][i],battery_low:false,fault:false}}},
      reminder_identity:"a".repeat(64)}));
    f.usable=4;
    f.carbon_monoxide={incidents:[],sources:[{key:"co",state:"off",name:nl?"Kelder - Co2 Melder Koolmonoxide":"Basement - Carbon monoxide sensor",area:nl?"Kelder Werkruimte":"Workshop"}]};
    f.water_leak={incidents:[],sources:["a","b"].map((key,i)=>({key,state:"off",area:nl?["Keuken","Wasruimte"][i]:["Kitchen","Laundry"][i],
      name:nl?["Keuken","Kelder"][i]+" - Vloeistof Detector Vocht":["Kitchen","Basement"][i]+" - Leak sensor"}))};
    window.push(structuredClone(f));
    document.querySelector("alarmmesh-panel").go("maintenance");
  },{nl:language==="nl",labels:process.env.ALARMMESH_DEMO_LABELS?.split("|")||["Slaapkamer A","Slaapkamer B"]});
  await panel.locator(".maintenance-device").first().waitFor();
  const top=()=>panel.locator("main").evaluate(el=>el.scrollTop=0);
  await top();
  await capture(process.env.ALARMMESH_CARE_BEFORE?"before":"after");
  if(process.env.ALARMMESH_CARE_BEFORE)return;
  const fit=async()=>{
    const overflow=await panel.locator("main, .care-tools, .care-tools button, .maintenance-devices, .maintenance-devices > *, .maintenance-devices summary, .care-row strong, .maintenance-device dl, .care-options, .care-tools summary, .care-row .care-meta, .battery-summary").evaluateAll(nodes=>nodes.filter(n=>
      n.clientWidth && (n.scrollWidth>n.clientWidth+2 || n.matches("button,summary") && n.getBoundingClientRect().height<43.99)).map(n=>[n.className,n.clientWidth,n.scrollWidth,n.clientHeight]));
    assert.deepEqual(overflow,[],language+" "+width+" "+JSON.stringify(overflow));
  };
  const change=async fn=>{await page.evaluate(fn);await page.evaluate(()=>{
    window.fixture.revision++;
    window.push(structuredClone(window.fixture));
  })};
  const drawer=panel.locator(".maintenance-device").first();
  const phone=panel.locator(".maintenance-delivery");
  const reminders=panel.locator(".reminder-list");
  const row=panel.locator(".care-row");
  const glyphs=()=>panel.locator(".battery-summary ha-icon").evaluateAll(nodes=>nodes.map(n=>n.getAttribute("icon")));
  await fit();
  assert.equal(await row.count(),7);
  const boxes=await panel.locator(".maintenance-devices > *").evaluateAll(items=>items.map(e=>{
    const {x,y,height}=e.getBoundingClientRect();
    return {x,y,height};
  }));
  assert.equal(new Set(boxes.map(b=>b.x)).size,width>=768?2:1);
  if(width>=768)for(let i=0;i<6;i+=2){
    assert.equal(boxes[i].y,boxes[i+1].y);
    assert.equal(boxes[i].height,boxes[i+1].height);
  }
  assert.deepEqual(await glyphs(),["mdi:battery-90","mdi:battery-70","mdi:battery-90","mdi:battery"]);
  assert.equal(await phone.locator(".care-value").innerText(),language==="nl"?"Uit":"Off");
  await drawer.locator("summary").focus();
  await page.keyboard.press("Enter");
  await change(()=>{window.fixture.sources[0].capability.details.maintenance.battery_percent=81});
  assert.ok(await drawer.locator("dl").isVisible());
  assert.equal((await glyphs())[0],"mdi:battery-80");
  await fit();await top();await capture("details");
  await drawer.locator("summary").click();
  await phone.locator("summary").click();
  await fit();
  await phone.locator("button").first().click();
  assert.ok(!(await panel.locator('dialog [name="maintenance-enabled"]').isChecked()));
  await panel.locator(".dialog-close").click();
  await phone.locator("summary").click();
  await reminders.locator("summary").click();
  await change(()=>{window.fixture.sources[0].capability.details.maintenance.battery_percent=94});
  assert.equal(await reminders.locator(".care-option:visible").count(),4);
  await fit();await top();await capture("reminders");
  await reminders.locator(".care-option").nth(2).click();
  assert.equal(await panel.evaluate(el=>el.detail.id),"binary_sensor.sim_2");
  assert.ok(!(await panel.locator('dialog [name="reminder-enabled"]').isChecked()));
  await panel.locator(".dialog-close").click();
  await reminders.locator("summary").click();
  await panel.locator(".care-reading[data-kind=water]").first().click();
  assert.deepEqual(await panel.evaluate(el=>[el.detail.kind,el.detail.hazard,el.detail.id]),["hazardSource","water","a"]);
  await panel.locator(".dialog-close").click();
  await change(()=>{
    const f=window.fixture;
    f.sources[0].capability.details.maintenance={battery_percent:14,battery_low:true,fault:true};
    f.sources[1].capability.details.maintenance={battery_percent:null};
    f.sources[2].name="Detector A1234567890".repeat(4);
    f.sources[2].capability.details.maintenance={battery_percent:101};
    f.water_leak.sources[0].state="unavailable";
    f.reminders.items=[{source:f.sources[0].entity_id,date:"2027-01-21",status:"pending",enabled:true}];
  });
  assert.equal(await row.first().getAttribute("data-state"),"fault");
  assert.deepEqual(await glyphs(),["mdi:battery-alert-variant-outline","mdi:battery-unknown","mdi:battery-unknown","mdi:battery"]);
  assert.equal(await reminders.locator(".care-value").innerText(),language==="nl"?"1 actief":"1 active");
  await fit();await top();await capture("warnings");
  await reminders.locator("summary").click();
  assert.equal(await reminders.locator(".care-option:visible").count(),4);
  assert.match(await reminders.locator(".care-option").first().innerText(),/2027-01-21/);
  await fit();
  await change(()=>{window.fixture.water_leak.sources[1].state="on"});
  assert.equal(await row.first().getAttribute("data-state"),"alarm");
  await fit();
  await change(()=>{
    const f=window.fixture;
    f.reminders.items[0].status="failed";
    f.maintenance.issues=[{kind:"battery",sources:[f.sources[0].entity_id],reason:"maintenance_current",receipts:{mobile_app_test:{problem:"accepted"}}}];
  });
  assert.equal(await reminders.locator(".care-value").innerText(),language==="nl"?"Vraagt aandacht":"Needs attention");
  await phone.locator("summary").click();
  assert.ok(await phone.locator(".maintenance-receipt").isVisible());
  await page.evaluate(()=>document.documentElement.style.fontSize="24px");
  await fit();
  assert.deepEqual(await page.evaluate(()=>window.calls),[]);
};
