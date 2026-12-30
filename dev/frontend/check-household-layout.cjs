const {chromium}=require(process.env.ALARMMESH_PLAYWRIGHT || "playwright");
const fs=require("fs"), http=require("http"), path=require("path"), assert=require("assert/strict");
const base=path.resolve("custom_components/alarmmesh/frontend"), out=path.resolve(process.env.ALARMMESH_SCREENS || "config/screens");
// Optional local path dictionary from the simulator's Home Assistant frontend.
const paths=process.env.ALARMMESH_SIM_ICONS ? JSON.parse(fs.readFileSync(process.env.ALARMMESH_SIM_ICONS,"utf8")) : null;
fs.mkdirSync(out,{recursive:true});
const server=http.createServer((req,res)=>{
 const resource=new URL(req.url,"http://localhost").pathname;
 if(["/", "/alarmmesh", "/alarmmesh-incident", "/dashboard-family/alarms"].includes(resource)){res.setHeader("Content-Type","text/html");res.end('<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;font:16px system-ui}ha-icon{display:inline-block;width:24px;height:24px}</style>'+(paths?'<script src="/sim-icons.js"></script>':'')+'</head><body></body></html>');return}
 if(resource==="/sim-icons.js" && paths){
   res.setHeader("Content-Type","text/javascript");
   res.end(`const mdiPaths=${JSON.stringify(paths)};
     customElements.define("ha-icon",class extends HTMLElement {
       static observedAttributes=["icon"];
       constructor(){super();this.attachShadow({mode:"open"});}
       attributeChangedCallback(name,oldValue,value){
         const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
         svg.setAttribute("viewBox","0 0 24 24");svg.style.cssText="width:var(--mdc-icon-size,24px);height:var(--mdc-icon-size,24px);fill:currentColor";
         const path=document.createElementNS(svg.namespaceURI,"path");path.setAttribute("d",mdiPaths[value?.replace(/^mdi:/,"")]||"");svg.append(path);this.shadowRoot.replaceChildren(svg);
       }
     });`);return;
 }
 if(resource==="/alarmmesh-brand/icon.png"){res.setHeader("Content-Type","image/png");res.end(fs.readFileSync(path.resolve("custom_components/alarmmesh/brand/icon.png")));return}
 const basename=path.basename(resource), file=path.join(base,basename);
 if(!/\.(css|js)$/.test(basename)||!fs.existsSync(file)){res.writeHead(404).end();return}
 res.setHeader("Content-Type",basename.endsWith(".js")?"text/javascript":"text/css");res.end(fs.readFileSync(file));
});
(async()=>{
 await new Promise(r=>server.listen(0,"127.0.0.1",r)); const origin="http://127.0.0.1:"+server.address().port;
 let browser; try {
 browser=await chromium.launch({executablePath:process.env.ALARMMESH_CHROMIUM || undefined,headless:true,args:["--disable-background-networking"]});
 const result=[];
 for(const lang of ["nl","en"])for(const dark of [false,true])for(const width of [320,390,768,1280]){
  const page=await browser.newPage({viewport:{width,height:width===390?844:860},locale:lang});
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.route("**/*",r=>r.request().url().startsWith(origin+"/")?r.continue():r.abort());
  await page.goto(origin);
  await page.evaluate(async({lang,dark})=>{
    await import("/alarmmesh-assets/panel.js");const panel=document.createElement("alarmmesh-panel");window.panel=panel;
    const conn={addEventListener(){},removeEventListener(){},async subscribeMessage(cb){window.sendMock=cb;return ()=>{};}};
    panel.hass={language:lang,user:{is_admin:true,id:"fixture"},themes:{darkMode:dark},connection:conn,callWS(m){
      if(m.type==="alarmmesh/route") {
        if(m.kind==="water") {
        const snap=window.panel.data;
        const src=snap.water_leak.sources.find(s=>s.key===m.source);
        return {readonly:true,kind:m.kind,source:m.source,state:src.state,revision:snap.revision,
          entry_id:snap.entry_id,routing_revision:snap.routing_revision??0,settings_revision:snap.automation?.settings?.revision??0,
          groups:(src.groups||[]).map(id=>({id})),phones:(src.phones||snap.water_leak.configured_phones||[]).map(target=>({
            target,eligible:true,reason:"preview_eligible"})),targets:[],valves:[{target:"valve.main",name:"Main",eligible:true,reason:"preview_eligible"}],
          notification_preview:{title:"Water",message:"Simulated leak"}};
      }
      }
      throw Error("Unexpected service call");
    }};
    document.body.append(panel);
    const hallway=lang==="nl"?"Overloop":"Upstairs landing";
    const sources=[{entity_id:"binary_sensor.demo",name:lang==="nl"?"Plafondmelder":"Ceiling detector",area_name:hallway,area_id:"hall",status:"SMOKE_REPORTED",ha_state:"on",groups:[]}];
    const data={available:true,title:lang==="nl"?"Voorbeeldwoning":"Example home",sources,rooms:[{id:"hall",name:hallway,members:["binary_sensor.demo"],result:{smoke:"SMOKE_REPORTED",availability:"COMPLETE"}}],groups:[],usable:1,result:{smoke:"SMOKE_REPORTED",availability:"COMPLETE"}};
    for(const [kind,name,state] of [["heat","Garage","on"],["gas",lang==="nl"?"Stookruimte":"Boiler room","off"],["water_leak",lang==="nl"?"Wasmachine":"Washer","off"],["level","Tank","off"]]){
      const src={key:kind,name,state,area_id:"room-"+kind,area:name,floor:{id:"ground",name:lang==="nl"?"Begane grond":"Ground floor",level:0}};
      data[kind]={sources:[src],configured_phones:[],incidents:state==="on"?[{id:kind+"-demo",source:kind,name,status:"active",started:"2026-11-30T02:15:00Z",phones:{}}]:[]};
    }
    window.sendMock(data);
   },{lang,dark});
   const panel=page.locator("alarmmesh-panel");
   const key=lang+"-"+(dark?"dark":"light")+"-"+width;
   await panel.locator(".priority-incident[data-kind=heat]").waitFor();
   async function check(view){
    const size=await page.evaluate(()=>({window:innerWidth,body:document.documentElement.scrollWidth,main:panel.shadowRoot.querySelector("main").scrollWidth,client:panel.shadowRoot.querySelector("main").clientWidth, missing:panel.shadowRoot.querySelector("main").innerText.includes("undefined")}));
    assert.ok(size.body<=size.window+2 && size.main<=size.client+2 && !size.missing,JSON.stringify(size));
    if(lang==="nl" || view.startsWith("review-") || (width===1280 && !dark && view==="quiet")) await page.screenshot({path:path.join(out,key+"-"+view+".png")});
    result.push({key,view,...size});
   }
   // The panel keeps navigation hidden until all imported stylesheets have loaded.
   await panel.locator(".house-tabs [data-page]").first().waitFor({state:"visible"});
   await check("overview");
   // Tab moves through the four page tabs with a visible focus ring.
   await panel.locator(".house-tabs [data-page]").first().focus(); await page.keyboard.press("Tab");
   const tabFocus = await page.evaluate(() => { const a = panel.shadowRoot.activeElement; return {page:a?.dataset.page, outline:getComputedStyle(a).outlineStyle}; });
   assert.equal(tabFocus.page, "devices"); assert.notEqual(tabFocus.outline, "none");
   assert.equal(await panel.locator(".status-board").getAttribute("data-state"),"alarm");
   assert.ok(await panel.locator(".status-board .priority-incident[data-kind=heat]").isVisible());
   await panel.locator(".priority-incident[data-kind=heat]").focus();await page.keyboard.press("Enter");
   await panel.locator(".linked-incident:has(.heat-incident) .floor-route-map").waitFor();await check("incident");
   await panel.locator(".back-link").click();
   const incidentSummary = panel.locator(".incident-summary");
   assert.equal(await incidentSummary.getAttribute("data-state"),"alarm");
   assert.equal(await incidentSummary.locator(".incident-signal").count(),2);
   assert.match(await incidentSummary.innerText(),/Garage/);
   await check("incident-simultaneous");
   await page.evaluate(async()=>{await panel.go("devices");});await panel.locator('[name="device-kind"]').selectOption("gas");await check("detectors");
   await page.evaluate(() => {
    const data = structuredClone(window.panel.data);
    data.result.smoke = data.sources[0].status = "NO_SMOKE_REPORTED";
    data.rooms[0].result.smoke = data.result.smoke; data.sources[0].ha_state = "off";
    data.heat.incidents = []; data.heat.sources[0].state = "off";
    const source = data.water_leak.sources[0];
    const nl = window.panel.hass?.language?.startsWith("nl") || window.panel._hass.language.startsWith("nl");
    data.sources[0].floor = {id:"upper", name:nl?"Verdieping":"Upper floor", level:1};
    source.floor = {id:"basement",name:nl?"Kelder":"Basement",level:-1};
    source.name = nl ? "Wasmachine" : "Washer"; source.area = nl ? "Wasruimte" : "Laundry";
    data.automation = {settings:{enabled:false,recipients:[]}, episodes:[],scripts:[],missing_recipients:[],recipients:[{service:"mobile_app_fixture", name:nl ? "Gezinstelefoon" : "Family phone"}]};
    const meta = {identity:"a".repeat(64), origin:"metadata", platform:"ios"};
    data.automation.phone_metadata = {mobile_app_fixture:meta};
    data.automation.ios_sounds = {default:"sound_default","US-EN-Alexa-Water-Detected-Generic.wav":"sound_water","US-EN-Alexa-Smoke-Detected-Generic.wav":"sound_smoke"};
    data.phone_preferences = {profiles:{}, inherited:{water:{mobile_app_fixture:{...meta, version:1, critical:true, volume:1, sound_source:"bundled", sound:"default"}}}};
    data.review = {issues:[],steps:[]};
    // Smoke readings from a detector test the day before; the leak on 30 November has no smoke events.
    data.activity = {events:["2026-11-29T11:16:10Z","2026-11-29T11:15:04Z","2026-11-28T19:40:00Z"].map((observed_at,i)=>({
       id:"demo-"+i, observed_at, kind:"source", source:data.sources[0].entity_id,
       result:i===1?"SMOKE_REPORTED":"NO_SMOKE_REPORTED",groups:[],category:"alarm"}))};
    source.groups = ["leaks"]; source.phones = ["mobile_app_fixture"];
    data.water_leak.incidents = [{id:"water-washer",source:source.key,name:source.name,area:source.area,
      status:"cleared",started:"2026-11-30T12:00:00Z",ended:"2026-11-30T12:05:11Z",phones:{}}];
    data.hazard_groups = [{id:"leaks", name:nl ? "Wasruimte" : "Laundry", kind:"water", members:[source.key], phones:source.phones}];
    window.sendMock(data); window.panel.go("overview");
   });
   assert.equal(await panel.locator(".status-board").getAttribute("data-state"),"quiet");
   // Capture the resting page after checking keyboard navigation to an incident.
   await panel.locator("main h1").evaluate(el=>el.blur());
   assert.ok(await panel.locator(".floor-overview .floor-card").first().isVisible());
   // The house is visible at every width, with navigation below the content on narrow panels.
   assert.ok(await panel.locator(".house-diagram svg").isVisible());
   const tabs = await panel.locator(".house-tabs button").evaluateAll(items => items.map(b => b.getAttribute("aria-label") || b.textContent));
   if (width < 700) assert.ok(await panel.locator(".house-tabs .tab-short").isVisible());
   assert.deepEqual(tabs,lang==="nl"?["Woning","Melders","Alarmgroepen","Logboek"]:["Home","Detectors","Alarm groups","Logbook"]);
   const hero = await panel.locator(".status-board").boundingBox(), nav = await panel.locator(".house-tabs").boundingBox();
   const floors = await panel.locator(".floor-overview").boundingBox(), shortcuts = await panel.locator(".house-shortcuts").boundingBox();
   if (width < 700) {
     assert.ok(nav.y >= hero.y + hero.height && Math.abs(nav.y + nav.height - page.viewportSize().height) < 2);
   } else assert.ok(nav.y + nav.height <= hero.y + 1);
   assert.ok(hero.y + hero.height <= floors.y + 1);
   if (width >= 900) {
     // Wide panels: situation and shortcuts side by side, every floor in its own column below them.
     assert.ok(Math.abs(hero.y-shortcuts.y) < 2 && hero.x + hero.width <= shortcuts.x, "situation beside the shortcuts");
     assert.ok(shortcuts.y + shortcuts.height <= floors.y + 1 && floors.width >= hero.width + shortcuts.width);
   } else assert.ok(hero.y + hero.height <= shortcuts.y + 1 && shortcuts.y + shortcuts.height <= floors.y + 1,
     "narrow screens show the shortcuts before the floor list");
   await check("quiet");
   // Exercise the administrator review controls against a local, read-only HA fixture.
   await page.evaluate(()=>{
     window.beforeReview=structuredClone(panel.data);
     const data=structuredClone(panel.data), row=data.water_leak.incidents[0];
     data.followup={ready:true,revision:0,groups:[],items:[]};
     window.reviewCalls=[];
     window.originalCall=panel._hass.callWS;
     panel._hass.callWS=async m=>{
       if(m.type!=="alarmmesh/incident_review") throw Error("Unexpected call");
       window.reviewCalls.push(m.operation);
       const next=structuredClone(panel.data);
       next.followup.revision++;
       if(m.operation==="hold") next.followup.groups.push(m.target);
       if(m.operation==="seen") next.followup.items[0].seen="2026-11-30T12:04:01Z";
       if(m.operation==="close") next.followup.items=[];
       sendMock(next);
     };
     window.sendMock(data); panel.go("groups");
   });
   const toggle=panel.locator(".group-card .group-expand").first();
   await toggle.click();
   const hold=panel.locator(".review-setting button").first();
   assert.equal(await hold.getAttribute("aria-checked"),"false");
   await hold.click();
   assert.equal(await hold.getAttribute("aria-checked"),"true");
   await check("review-group");
   await page.evaluate(()=>{
     const d=structuredClone(panel.data), row=d.water_leak.incidents[0];
     d.water_leak.sources[0].state="on"; row.status="active"; row.ended=null;
     d.followup.items=[{...row,kind:"water",value:"on",hold:true,seen:"",readings:[{entity_id:"binary_sensor.sonoff_snzb_05p_wasmachine_water_leak",state:"on",changed:row.started}]}];
     sendMock(d);panel.linkedIncident=row.id;panel.go("incidents");
   });
   const review=panel.locator(".review-panel");
   await review.locator("summary").click();
   await check("review-wet");
   await review.locator(".review-action").focus();await page.keyboard.press("Enter");
   assert.equal(await review.locator(".review-seen").count(),1);
   await page.evaluate(()=>{
     const d=structuredClone(panel.data),item=d.followup.items[0];
     d.water_leak.sources[0].state=item.value=item.readings[0].state="unavailable";sendMock(d);
   });
   await check("review-unavailable");
   assert.equal(await review.locator(".review-action").count(),0);
   await page.evaluate(()=>{
     const d=structuredClone(panel.data);
     d.water_leak.sources[0].state="off";
     d.water_leak.incidents[0].status="cleared";
     d.followup.items[0].ended=d.water_leak.incidents[0].ended="2026-11-30T12:05:11Z";
     sendMock(d); panel.linkedIncident=null; panel.go("overview");
   });
   await check("review-home");
   await panel.locator(".review-strip button").click();
   await check("review-recovered");
   assert.ok(await panel.locator(".incident-summary-head .state-chip").evaluate(el=>el.offsetHeight<44));
   await panel.locator(".review-recovered button").click();
   assert.equal(await panel.locator(".review-panel").count(),0);
   assert.deepEqual(await page.evaluate(()=>window.reviewCalls),["hold","seen","close"]);
   await page.evaluate(()=>{window.panel._hass.callWS=window.originalCall;window.sendMock(window.beforeReview);window.panel.go("overview");});

   await panel.locator(".quiet-sources summary").click();
   await panel.locator(".water-status button").click();
   assert.equal(await incidentSummary.getAttribute("data-state"),"quiet");
   const historyRow = panel.locator(".incident-archive .archive-row").first();
   assert.ok(await historyRow.isVisible());
   assert.ok(await historyRow.evaluate(el=>el.getBoundingClientRect().bottom < innerHeight-70));
   await check("incident-after-leak");
   await historyRow.focus(); await page.keyboard.press("Enter");
   await panel.locator(".linked-incident:has(.water-incident) .floor-route-map").waitFor();
   await panel.locator(".back-link").click();
   await panel.locator(".incident-tools > summary").click();
   await panel.evaluate(el=>{const data=structuredClone(el.data);data.water_leak.sources[0].state="unavailable";window.sendMock(data);});
   assert.ok(await panel.locator(".incident-tools").evaluate(el=>el.open));
   assert.equal(await incidentSummary.getAttribute("data-state"),"attention");
   assert.match(await incidentSummary.innerText(),/Wasmachine|Washer/);
   await panel.locator(".incident-tools > summary").click();
   await check("incident-incomplete");
   await panel.evaluate(el=>{const data=structuredClone(el.data);data.water_leak.sources[0].state="off";window.sendMock(data);el.go("overview");});
   await panel.locator(".quiet-sources summary").click();
   assert.ok(await panel.locator(".status-board .water-status").isVisible());
   await page.evaluate(()=>{const data=structuredClone(window.panel.data);data.water_leak.sources[0].state="unavailable";window.sendMock(data);});
   assert.ok(await panel.locator(".status-board > .water-status").isVisible());
   assert.equal(await panel.locator(".status-board").getAttribute("data-state"),"attention");
   if(width===1280){
     // Home Assistant can leave only part of a desktop window for its panel.
     await panel.evaluate(el=>{el.style.width="640px";el.style.marginInlineStart="140px";});
     for(const selector of [".house-tabs","header .house-settings"]){
       const rect=await panel.locator(selector).boundingBox();
       assert.ok(rect && rect.x>=139 && rect.x+rect.width<=781,selector+" covers the host sidebar");
     }
     await panel.evaluate(el=>{el.style.removeProperty("width");el.style.removeProperty("margin-inline-start");});
   }
   await page.evaluate(()=>{const data=structuredClone(window.panel.data);data.water_leak.sources[0].state="off";window.sendMock(data);});
   await panel.locator("nav [data-page=activity]").click();
   assert.equal(await panel.locator(".activity-day").count(),3);await check("activity");
   const leakRows = panel.locator('.activity-row[data-hazard="water"]');
   assert.equal(await leakRows.count(),2);
   assert.ok((await leakRows.allInnerTexts()).every(text => /Waterlekkage|Water leak/.test(text) && !/Rook|Smoke/.test(text)));
   const leakDay = await panel.locator(".activity-list").evaluate(list => {
     const rows = []; let day = 0;
     for (const node of list.children) { if (node.matches(".activity-day")) day++; else if (day === 1) rows.push(node.innerText); }
     return rows;
   });
   assert.ok(leakDay.length === 2 && leakDay.every(text => !/Rook|Smoke/.test(text)), "the leak day holds only leak events");
   assert.ok(await panel.locator(".activity-row time").evaluateAll(times => times.every(time =>
     time.getBoundingClientRect().right <= time.closest(".activity-list").getBoundingClientRect().right)));
   await panel.locator("nav [data-page=overview]").click();
   await panel.locator('[data-task="maintenance"]').click(); await check("maintenance");
   await panel.locator(".house-settings").click(); await check("settings");
   await panel.locator("nav [data-page=groups]").click(); await check("groups");
   await panel.locator('.detector-views [data-page="phones"]').click();
   assert.deepEqual(await panel.locator(".phone-kind").evaluateAll(boxes => boxes.map(box => box.dataset.kind)),["smoke","heat","gas","water","level"]);
   assert.equal(await panel.locator(".phone-route").count(),6);
   await check("phones");
   await panel.locator('.detector-views [data-page="groups"]').click();
   const compactFixture = await page.evaluate(() => structuredClone(window.panel.data));
   await panel.evaluate(el => {
     const data = structuredClone(el.data);
     data.valve_choices = [{name:"Hoofdkraan (sim)",binding:{target:"valve.main",identity:"main"}}];
     const source = data.sources[0];
     source.capability = {status:"linkable",controls:[{source:source.entity_id,target:"siren.demo",identity:"test",profile:"ias_mqtt"}]};
     data.hazard_groups.push({kind:"heat",name:"Heat",id:"h",phones:[],members:["heat"]});
     window.sendMock(data);
   });
   for (const [view, label, expected] of [
     ["water", /Waterkraan sluiten|Close water valve/, /Hoofdkraan/],
     ["heat", /Sirenes die meeklinken|Sirens that sound together/, /Plafondmelder|Ceiling detector/]
   ]) {
     await panel.getByRole("button",{name:label}).click();
     const choice = panel.locator('dialog [data-section="outputs"] input');
     assert.equal(await choice.isChecked(),false);
     await choice.check();
     await panel.locator("dialog .hazard-routing button[type=submit]").click();
     const review = panel.locator("dialog .group-review");
     assert.match(await review.innerText(),expected);
     assert.ok(await review.evaluate(el => el.closest("dialog").scrollWidth <= el.closest("dialog").clientWidth + 2));
     result.push({key,view:view+"-review"});
     await panel.locator("dialog .dialog-close").click();
   }
   // Reopen saved simulated bindings without persisting any changes in HA.
   await panel.evaluate(el => {
     const next=structuredClone(el.data);
     next.hazard_groups.find(g=>g.kind==="water").valves=[next.valve_choices[0].binding];
     next.hazard_groups.find(g=>g.kind==="heat").sirens=[next.sources[0].capability.controls[0]];
     window.sendMock(next);
   });
   for (const [view,label,expected] of [
     ["water",/Waterkraan sluiten|Close water valve/,/Hoofdkraan/],
     ["heat",/Sirenes die meeklinken|Sirens that sound together/,/Plafondmelder|Ceiling detector/]
   ]) {
     await panel.getByRole("button",{name:label}).click();
     const dialog=panel.locator("dialog[open]");
     assert.ok(await dialog.locator('[data-section="outputs"] input').isChecked());
     await dialog.locator(".hazard-routing button[type=submit]").click();
     assert.match(await dialog.locator(".group-review").innerText(),expected);
     await dialog.locator(".dialog-close").click();
     result.push({key,view:view+"-saved-review"});
   }
   await page.evaluate(data => window.sendMock(data), compactFixture);
   await panel.evaluate((el, lang) => {
     const data = structuredClone(el.data), nl = lang === "nl";
     const rooms = nl ? ["Overloop","Hal","Werkkamer","Zolder"] : ["Landing","Hallway","Study","Attic"];
     data.sources = rooms.map((area,i) => ({...data.sources[0], entity_id:"binary_sensor.demo_"+i,
       name:(nl ? "Rookmelder " : "Smoke detector · ") + area, area_name:area, area_id:"smoke-room-"+i,groups:["smoke-group"],
       capability:{origin:"mqtt",status:"detection_only",details:{maintenance:{battery_percent:[100,96,92,18][i]}}}}));
     data.rooms = data.sources.map(s=>({id:s.area_id,name:s.area_name,members:[s.entity_id],result:data.result}));
     data.groups = [{id:"smoke-group",name:nl?"Rookmelders boven":"Upstairs smoke detectors",
       members:data.sources.map(s=>s.entity_id),unselected:[],result:data.result}];
     const sink = {...data.water_leak.sources[0],key:"sink",name:nl?"Spoelbak":"Kitchen sink",area:nl?"Keuken":"Kitchen",area_id:"kitchen"};
     data.water_leak.sources.push(sink);
     data.hazard_groups[0].members.push(sink.key);
     data.automation.recipients.push({service:"mobile_app_spare", name:nl?"Reservetelefoon":"Spare phone"});
     data.automation.preview = {title:"AlarmMesh", message:"Preview"};
     const basement = nl ? "Kelder" : "Basement";
     const co = {key:"co-demo",name:nl?"CO-melder":"CO detector",area:basement,area_id:"basement",state:"off",groups:["basement"]};
     data.carbon_monoxide = {sources:[co],incidents:[],configured_phones:[]};
     data.hazard_groups.unshift({id:"basement",kind:"co",name:"CO · " + basement,members:[co.key],phones:sink.phones});
     window.sendMock(data);
   },lang);
   await check("compact-groups");
   // Each list on a group card has its own edit button; it opens that part of the editor and Escape returns focus.
   const phonesEdit = panel.locator('.hazard-group .group-list[data-list="phones"] .group-edit-link').first();
   const phonesLabel = await phonesEdit.getAttribute("aria-label");
   assert.match(phonesLabel, lang === "nl" ? /^Telefoons wijzigen · / : /^Change phones · /);
   await phonesEdit.focus(); await page.keyboard.press("Enter");
   await panel.locator('dialog [data-section="phones"]').waitFor();
   assert.ok(await panel.locator('dialog [data-section="phones"]').evaluate(node => node.contains(node.getRootNode().activeElement)));
   await page.keyboard.press("Escape");
   await page.waitForTimeout(100);
   assert.equal(await panel.locator("dialog[open]").count(), 0);
   assert.equal(await page.evaluate(() => panel.shadowRoot.activeElement?.getAttribute("aria-label")), phonesLabel);
   const linking = panel.locator('.smoke-group [data-sticky="group-linking-smoke-group"]');
   await linking.focus(); await page.keyboard.press("Enter");
   assert.ok(await panel.locator('dialog [data-section="linking"]').evaluate(node => node.open));
   assert.ok(await panel.locator('dialog [data-section="linking"] > summary').evaluate(node => node.getRootNode().activeElement === node));
   assert.equal(await panel.locator('dialog [name=link-enabled]').isChecked(),false);
   await panel.locator("dialog .dialog-close").click();
   await panel.locator(".smoke-group .group-card-actions button").first().click();
   const groupName = panel.locator("dialog #group-name");
   await groupName.fill("Draft");
   await panel.locator("dialog .edit-shared-phones").click();
   await panel.locator("dialog .shared-phone-picker input[type=search]").fill("spare");
   assert.equal(await panel.locator('dialog input[name=recipient]:visible').count(),1);
   await page.keyboard.press("Escape");
   // The search field may consume Escape to clear its query in Chromium.
   if (await panel.locator("dialog .shared-phone-picker").count()) await panel.locator("dialog .dialog-close").click();
   assert.equal(await groupName.inputValue(),"Draft");
   assert.equal(await panel.locator('dialog [name=link-enabled]').isChecked(),false);
   await panel.locator("dialog .dialog-close").click();
   const group = panel.locator(".hazard-group").filter({has:page.getByRole("heading",{name:lang==="nl"?"Wasruimte":"Laundry",exact:true})});
   const practice = group.getByRole("button",{name:lang==="nl"?"Stille oefening · Wasruimte":"Silent practice · Laundry",exact:true});
   assert.equal(await group.locator(".group-card-actions button").count(),4);
   await group.locator(".remove-group").click();
   assert.match(await panel.locator("dialog h2").innerText(),/verwijderen|Delete/);
   assert.match(await panel.locator("dialog").innerText(),/Wasruimte|Laundry/);
   await panel.locator("dialog .dialog-close").click();
   await group.locator(".group-card-actions button").first().click();
   const editor = panel.locator("dialog .group-editor-columns");
   for (const [selector,query,selected] of [[".group-members", "sink", 2], [".group-phone-picker","spare",1]]) {
     const picker = editor.locator(selector), search = picker.locator('input[type=search]');
     await search.fill(query);
     const choices = picker.locator(':scope > .check > input, :scope > .recipient-row > .check > input');
     assert.equal(await choices.filter({visible:true}).count(),1);
     await picker.locator(".picker-selected").click();
     assert.equal(await choices.evaluateAll(inputs => inputs.filter(input => input.checked).length),selected);
     if (selector === ".group-phone-picker") assert.ok(await picker.locator(".picker-empty").isVisible());
     await search.fill("");
     await picker.locator(".picker-selected").click();
   }
   await panel.locator("dialog").evaluate(node=>node.scrollTop=0);
   assert.ok(await editor.evaluate(node=>node.scrollWidth<=node.clientWidth+2));
   await check("group-choices");
   await panel.locator("dialog .dialog-close").first().click();
   await practice.focus(); await page.keyboard.press("Enter");
   const choices = panel.locator("dialog .exercise-choices button");
   assert.equal(await choices.count(),2);
   await choices.last().click();
   await panel.locator("dialog .floor-route-map").waitFor();
   assert.match(await panel.locator("dialog").innerText(),/Spoelbak|Kitchen sink/);
   await panel.locator("dialog .dialog-close").first().click();
   await panel.locator('nav [data-page="devices"]').click();
   await panel.locator('[name="device-kind"]').selectOption("");
   await check("compact-detectors");
   const smokeRows = panel.locator(".filtered-devices .source");
   assert.equal(await smokeRows.count(),4);
   assert.ok(await smokeRows.evaluateAll(rows=>rows.every(r=>r.clientHeight>=44)));
   if(width===1280) assert.ok(await smokeRows.evaluateAll(rows=>rows.every(r=>r.clientHeight<=80 && r.getBoundingClientRect().bottom<=innerHeight)));
   await panel.locator('[data-page=rooms]').click();
   const room = panel.locator(".detector-rooms .room-card").first();
   assert.ok(await room.isVisible());
   assert.ok(!(await panel.locator(".detector-rooms").innerText()).match(/\b0 (melders|detectors)\b/));
   assert.ok(await room.evaluate(node => node.lastElementChild.getBoundingClientRect().left > node.querySelector(".room-summary").getBoundingClientRect().left));
   await check("detector-rooms");
   await panel.locator("nav [data-page=groups]").click();
   await panel.evaluate((_el,data)=>window.sendMock(data),compactFixture);
   await panel.locator('.hazard-group [data-sticky^="practice-"]').first().click();
   await panel.locator("dialog .floor-route-map").waitFor();
   assert.match(await panel.locator("dialog").innerText(),/Wasruimte|Laundry/);
   await check("water-practice");
   await panel.locator("dialog .dialog-close").first().click();
   await panel.locator(".group-create summary").click();
   await panel.getByRole("button", {name:lang==="nl" ? "Nieuwe waterlekgroep" : "New water leak group"}).click();
   await panel.locator("dialog form input[type=text]").fill("Wasruimte");
   for (const check of await panel.locator('dialog input[type=checkbox]:not(.phone-profile input)').all()) await check.check();
   const preview = panel.locator("dialog .routing-preview [role=status]");
   assert.match(await preview.innerText(), /Family phone|Gezinstelefoon/);
   assert.match(await preview.innerText(), /Kritieke melding|Critical alert/);
   await panel.locator("dialog .phone-profile > summary").click();
   const sound = panel.locator("dialog [name=phone-sound]");
   assert.equal(await sound.locator('option[value*="Smoke-Detected"]').count(), 0);
   await sound.selectOption("US-EN-Alexa-Water-Detected-Generic.wav");
   await panel.locator("dialog [name=phone-volume]").fill("80");
   assert.match(await preview.innerText(), /Alexa/);
   assert.match(await preview.innerText(), /80%/);
   if (lang==="nl" && width===390) {
     await sound.scrollIntoViewIfNeeded();
     await page.screenshot({path:path.join(out,key+"-water-sound.png")});
   }
   await panel.getByRole("button",{name:lang==="nl"?"Standaard voor deze alarmsoort gebruiken":"Use the default for this alarm type"}).click();
   assert.doesNotMatch(await preview.innerText(), /Alexa/);
   const fits = await panel.locator("dialog").evaluate(node => node.scrollWidth <= node.clientWidth + 2 && node.getBoundingClientRect().right <= innerWidth);
   const mode = await panel.locator("dialog").evaluate(node => getComputedStyle(node).backgroundColor);
   assert.equal(await panel.getAttribute("data-am-theme"),"aurora");
   assert.equal(mode, dark ? "rgb(23, 30, 54)" : "rgb(255, 255, 255)");
   assert.ok(fits, key + " group editor"); await check("water-group");
   await panel.locator("dialog .phone-profile > summary").click();
   await sound.selectOption("US-EN-Alexa-Water-Detected-Generic.wav");
   await page.evaluate(() => {
     window.originalCall = window.panel._hass.callWS;
     window.panel._hass.callWS = async msg => {
       if (msg.type !== "alarmmesh/hazard_routing") throw Error("Unexpected request");
       window.savedGroup = msg;
     };
   });
   await panel.locator('dialog button[type="submit"]').click();
   await panel.locator("dialog .save-reviewed-group").click();
   const saved = await page.evaluate(() => {
     window.panel._hass.callWS = window.originalCall;
     return window.savedGroup;
   });
   assert.deepEqual(saved.phones, ["mobile_app_fixture"]);
   assert.equal(saved.phone_profiles.mobile_app_fixture.sound, "US-EN-Alexa-Water-Detected-Generic.wav");
   assert.equal(saved.phone_profiles.mobile_app_fixture.critical, true);
   await page.evaluate(async () => {
    const snapshot = structuredClone(window.panel.data), hass = window.panel._hass;
    for (const [key, id] of [["water_leak","water-demo"], ["heat","heat-demo"]]) {
      const source = snapshot[key].sources[0];
      source.state = "on";
      snapshot[key].incidents = [{id, source:source.key, name:source.name, area:source.area, status:"active"}];
    }
    snapshot.level.sources[0].state = "unavailable";
    await import("/alarmmesh-assets/dashboard.js");
    const card = document.createElement("alarmmesh-family-card");
    document.documentElement.style.colorScheme = hass.themes.darkMode ? "dark" : "light";
    card.hass = {...hass, connection:{addEventListener(){}, removeEventListener(){},
      async subscribeMessage(update){update(snapshot); return () => {};}}};
    document.body.replaceChildren(card);
   });
   const dashboard = page.locator("alarmmesh-family-card");
   const links = dashboard.getByRole("link");
   assert.equal(await links.count(), 3);
   const heat = dashboard.locator('a[href="/alarmmesh?incident=heat-demo"]');
   await heat.focus(); await page.keyboard.press("Tab");
   const leak = dashboard.locator('a[href="/alarmmesh?incident=water-demo"]');
   assert.ok(await leak.evaluate(el => document.activeElement === el));
   assert.ok(await links.evaluateAll(items => items.every(el => el.getBoundingClientRect().height >= 44 &&
     el.getBoundingClientRect().right <= innerWidth)));
   if (lang === "nl") await page.screenshot({path:path.join(out,key+"-alarm-links.png")});
   result.push({key,view:"dashboard-alarm-links"});
   assert.deepEqual(errors,[]);await page.close();
 }
 if (process.argv[2]) result.push(...await require("./check-family-phones.cjs")(browser, origin, path.resolve(process.argv[2]), out));
 fs.writeFileSync(path.join(out,"results.json"),JSON.stringify(result,null,2));console.log(result.length+" layout and interaction checks passed");
 } finally {await browser?.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
