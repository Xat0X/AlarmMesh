const {chromium}=require(process.env.ALARMMESH_PLAYWRIGHT || "playwright");
const fs=require("fs"), http=require("http"), path=require("path"), assert=require("assert/strict");
const base=path.resolve("custom_components/alarmmesh/frontend"), out=path.resolve("config/screens");
fs.mkdirSync(out,{recursive:true});
const server=http.createServer((req,res)=>{
 const resource=new URL(req.url,"http://localhost").pathname;
 if(["/", "/alarmmesh", "/dashboard-family/alarms"].includes(resource)){res.setHeader("Content-Type","text/html");res.end('<html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;font:16px system-ui}ha-icon{display:inline-block;width:24px;height:24px}</style></head><body></body></html>');return}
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
 for(const lang of ["nl","en"])for(const dark of [false,true])for(const width of [390,1280]){
  const page=await browser.newPage({viewport:{width,height:width===390?844:860},locale:lang});
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.route("**/*",r=>r.request().url().startsWith(origin+"/")?r.continue():r.abort());
  await page.goto(origin);
  await page.evaluate(async({lang,dark})=>{
    await import("/alarmmesh-assets/panel.js");const panel=document.createElement("alarmmesh-panel");window.panel=panel;
    const conn={addEventListener(){},removeEventListener(){},async subscribeMessage(cb){window.sendMock=cb;return ()=>{};}};
    panel.hass={language:lang,user:{is_admin:true,id:"fixture"},themes:{darkMode:dark},connection:conn,callWS(){throw Error("Unexpected service call");}};
    document.body.append(panel);
    const sources=[{entity_id:"binary_sensor.demo",name:lang==="nl"?"Hal boven":"Upstairs landing",area_name:"Hall",area_id:"hall",status:"SMOKE_REPORTED",ha_state:"on",groups:[]}];
    const data={available:true,title:lang==="nl"?"Voorbeeldwoning":"Example home",sources,rooms:[{id:"hall",name:"Hall",members:["binary_sensor.demo"],result:{smoke:"SMOKE_REPORTED",availability:"COMPLETE"}}],groups:[],usable:1,result:{smoke:"SMOKE_REPORTED",availability:"COMPLETE"}};
    for(const [kind,name,state] of [["heat","Garage","on"],["gas","Boiler room","off"],["water_leak","Washer","off"],["level","Tank","off"]]){
      const src={key:kind,name,state,area:name,floor:{id:"ground",name:"Ground floor",level:0}};
      data[kind]={sources:[src],configured_phones:[],incidents:state==="on"?[{id:kind+"-demo",source:kind,name,status:"active",started:"2026-11-30T02:15:00Z",phones:{}}]:[]};
    }
    window.sendMock(data);
   },{lang,dark});
   const panel=page.locator("alarmmesh-panel");
   const key=lang+"-"+(dark?"dark":"light")+"-"+width;
   await panel.locator("main .heat-status button").waitFor();
   async function check(view){
    const size=await page.evaluate(()=>({window:innerWidth,body:document.documentElement.scrollWidth,main:panel.shadowRoot.querySelector("main").scrollWidth,client:panel.shadowRoot.querySelector("main").clientWidth, missing:panel.shadowRoot.querySelector("main").innerText.includes("undefined")}));
    assert.ok(size.body<=size.window+2 && size.main<=size.client+2 && !size.missing,JSON.stringify(size));
    if(lang==="nl") await page.screenshot({path:path.join(out,key+"-"+view+".png")});
    result.push({key,view,...size});
   }
   await check("overview");
   await panel.locator("main .heat-status button").focus();await page.keyboard.press("Enter");
   await panel.locator(".heat-incident .floor-route-map").waitFor();await check("incident");
   await page.evaluate(async()=>{await panel.go("devices");});await panel.locator('[name="device-kind"]').selectOption("gas");await check("detectors");
   await page.evaluate(() => {
    const data = structuredClone(window.panel.data);
    data.result.smoke = data.sources[0].status = "NO_SMOKE_REPORTED";
    data.heat.incidents = []; data.heat.sources[0].state = "off";
    const source = data.water_leak.sources[0];
    const nl = window.panel.hass?.language?.startsWith("nl") || window.panel._hass.language.startsWith("nl");
    source.name = nl ? "Wasmachine" : "Washer"; source.area = nl ? "Wasruimte" : "Laundry";
    data.automation = {recipients:[{service:"mobile_app_fixture", name:nl ? "Gezinstelefoon" : "Family phone"}]};
    source.groups = ["leaks"]; source.phones = ["mobile_app_fixture"];
    data.hazard_groups = [{id:"leaks", name:"Laundry", kind:"water", members:[source.key], phones:source.phones}];
    window.sendMock(data); window.panel.go("groups");
   });
   await panel.getByRole("button", {name:/Washer|Wasmachine/}).click();
   await panel.locator("dialog .floor-route-map").waitFor();
   assert.ok((await panel.locator("dialog").innerText()).includes("Laundry"));
   await check("water-practice");
   await panel.locator("dialog > button").first().click();
   await panel.getByRole("button", {name:lang==="nl" ? "Nieuwe waterlekgroep" : "New water leak group"}).click();
   await panel.locator("dialog form input[type=text]").fill("Wasruimte");
   for (const check of await panel.locator("dialog input[type=checkbox]").all()) await check.check();
   const preview = panel.locator("dialog .routing-preview [role=status]");
   assert.match(await preview.innerText(), /Family phone|Gezinstelefoon/);
   const fits = await panel.locator("dialog").evaluate(node => node.scrollWidth <= node.clientWidth + 2 && node.getBoundingClientRect().right <= innerWidth);
   const mode = await panel.locator("dialog").evaluate(node => getComputedStyle(node).backgroundColor);
   assert.equal(mode, dark ? "rgb(23, 39, 54)" : "rgb(255, 255, 255)");
   assert.ok(fits, key + " group editor"); await check("water-group");
   await panel.locator("dialog > button").first().click();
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
