// Static AlarmMesh assets with a synthetic HA connection. No real devices or requests.
const { chromium } = require(process.env.ALARMMESH_PLAYWRIGHT || "playwright");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");

const output=path.resolve(process.env.ALARMMESH_SCREENS || "config/route-review-beta17");
fs.mkdirSync(output,{recursive:true});

(async () => {
  const browser = await chromium.launch({executablePath:process.env.ALARMMESH_CHROMIUM || undefined});
  let checks = 0;
  try {
    for(const language of ["nl","en"]) for(const darkMode of [true,false]) for(const width of [320,390,768,1440]) {
      const page = await browser.newPage({locale:language,hasTouch:width<700,viewport:{width,height:820}});
      page.setDefaultTimeout(4000);
      const errors = [];
      page.on("pageerror",err=>errors.push(err.message));
      await page.route("**/*",route=>{
        const url = new URL(route.request().url());
        if (url.origin!=="http://127.0.0.1") return route.abort();
        if (url.pathname==="/alarmmesh") return route.fulfill({contentType:"text/html",body:'<!doctype html><html><body style="margin:0"></body></html>'});
        if (url.pathname==="/alarmmesh-brand/icon.png") return route.fulfill({contentType:"image/png",
          body:fs.readFileSync("custom_components/alarmmesh/brand/icon.png")});
        const file = path.basename(url.pathname);
        if (!/^[\w.-]+\.(js|css)$/.test(file)) return route.abort();
        route.fulfill({contentType:file.endsWith(".js")?"text/javascript":"text/css",
          body:fs.readFileSync(path.resolve("custom_components/alarmmesh/frontend",file))});
      });
      await page.goto("http://127.0.0.1/alarmmesh");
      if (process.env.ALARMMESH_SIM_ICONS) {
        const icons=JSON.parse(fs.readFileSync(process.env.ALARMMESH_SIM_ICONS,"utf8"));
        await page.evaluate(paths=>{
          customElements.define("ha-icon",class extends HTMLElement {
            static observedAttributes=["icon"];
            constructor(){super();this.attachShadow({mode:"open"});}
            attributeChangedCallback(name,old,value){
              const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
              svg.setAttribute("viewBox","0 0 24 24");
              svg.style.cssText="width:var(--mdc-icon-size,24px);height:var(--mdc-icon-size,24px);fill:currentColor";
              const p=document.createElementNS(svg.namespaceURI,"path");
              p.setAttribute("d",paths[value?.replace(/^mdi:/,"")]||"");
              svg.append(p);this.shadowRoot.replaceChildren(svg);
            }
          });
        },icons);
      }
      await page.evaluate(async({language,darkMode})=>{
        await import("/alarmmesh-assets/panel.js");
        const p = document.createElement("alarmmesh-panel");
        window.calls = [];
        const connection={addEventListener(){},removeEventListener(){},async subscribeMessage(cb){window.push=cb;return ()=>{};}};
        p.hass={language,themes:{darkMode},user:{is_admin:true,id:"test"},connection,async callWS(msg){
          window.calls.push(msg);
          if(msg.type==="alarmmesh/climate_history") {
            const end=Date.now(),start=end-86400000;
            const points=Array.from({length:49},(_,i)=>[start+1800000*i,840+Math.round(100*Math.sin(i/4)+i*4),i===26]);
            const values=points.map(p=>p[1]);
            return {status:"ok",metric:"co2",points,start,end,minimum:Math.min(...values),maximum:Math.max(...values)};
          }
          return {};
        }};
        document.body.append(p);
        const snapshot=window.fixture={available:true,title:"Demo",entry_id:"sim",sources:[],rooms:[],groups:[],
          usable:0,result:{smoke:"INDETERMINATE",availability:"COMPLETE"},revision:0,
          automation:{settings:{enabled:false,recipients:[]},recipients:[{service:"mobile_app_sim",name:language==="nl"?"Telefoon":"Mobile"}],
            phone_metadata:{mobile_app_sim:{identity:"identity"}},scripts:[{entity_id:"script.sim",name:language==="nl"?"Ventilatie":"Ventilation",identity:"script-id"}]},
          climate:{sensors:[{source:"abc",entity:"sensor.co2",name:language==="nl"?"Slaapkamer":"Bedroom",value:1350}],rules:[],revision:0}};
        window.push(snapshot);
        await p.go("settings");
      },{language,darkMode});
      const panel=page.locator("alarmmesh-panel");
      const shot=async name=>{
        await page.waitForTimeout(100);
        const overflow=await panel.evaluate(n=>Array.from(n.shadowRoot.querySelectorAll("main,dialog[open]")).map(k=>k.scrollWidth-k.clientWidth));
        assert.ok(overflow.every(n=>n<2),name+" "+overflow);
        await page.screenshot({path:output+"/after-"+language+"-"+(darkMode?"dark":"light")+"-"+width+"-"+name+".png",fullPage:false});
      };
      await panel.evaluate((n,nl)=>{
        const d=window.fixture;
        const key="sink";
        const binding={target:"switch.water",identity:"x",position:"sensor.position"};
        d.phone_preferences={urgent_kinds:["water"],profiles:{}};
        d.valve_choices=[{name:nl?"Hoofdkraan":"Main valve",area:nl?"Kelder":"Cellar",binding,position:72}];
        d.valve_diagnostics=[{target:"switch.water",switch:"available",position:"available",eligible:true,percent:72}];
        d.hazard_groups=[{kind:"water",name:nl?"Water beneden":"Water downstairs",id:"w1",members:[key],phones:["mobile_app_sim"]}];
        d.water_leak={configured_phones:[],sources:[{key,name:nl?"Lekmelder gootsteen":"Sink leak sensor",area:nl?"Keuken":"Kitchen",state:"off"}],incidents:[]};
        d.climate.sensors.push({source:"temp",name:nl?"Temperatuur":"Temperature",entity:"sensor.temp",value:21.5,metric:"temperature",unit:"°C"});
        d.climate.sensors.forEach(s=>{s.area=nl?"Slaapkamer":"Bedroom";s.area_id="room";});
        window.push(structuredClone(d));n.go("climate");
      },language==="nl");
      await panel.evaluate(n=>{
        const d=window.fixture;
        d.hazard_groups[0].phones=[];
        window.push(structuredClone(d));n.go("overview");
      });
      const overview=panel.locator(".house-attention > summary");
      assert.doesNotMatch(await overview.innerText(),/\d+\/\d+/);
      await panel.locator(".skip-content").focus();
      await page.keyboard.press("Enter");
      assert.ok(await panel.evaluate(n=>n.shadowRoot.activeElement===n.shadowRoot.querySelector("main h1")));
      if(width<700)await overview.tap(); else await overview.click();
      await panel.locator(".confirm-choice").click();
      await shot("attention");
      await panel.evaluate(n=>{
        const d=window.fixture;
        d.hazard_groups[0].phones=["mobile_app_sim"];
        d.hazard_groups[0].valves=[d.valve_choices[0].binding];
        window.push(structuredClone(d));n.openDialog({kind:"hazardSource",hazard:"water",id:"sink"});
      });
      await panel.locator(".route-map").waitFor();
      const dialog=panel.locator("dialog[open]");
      const name=language==="nl" ? "Lekmelder gootsteen" : "Sink leak sensor";
      const group=language==="nl" ? "Water beneden" : "Water downstairs";
      const visible=await dialog.innerText();
      assert.equal(visible.split(name).length,2);
      assert.equal(visible.split(group).length,2);
      assert.equal(await dialog.locator(".route-steps .route-jump").count(),3);
      await shot("route");
      await panel.evaluate(n=>{
        n.closeDialog();delete window.fixture.hazard_groups[0].valves;window.push(structuredClone(window.fixture));n.go("climate");
      });
      const mini=panel.locator('[data-sticky="climate-edit-abc"]').locator("..").locator(".mini-load");
      await mini.click();
      await panel.locator(".mini-history svg").waitFor();
      await panel.locator(".mini-history svg").scrollIntoViewIfNeeded();
      assert.deepEqual(await page.evaluate(()=>window.calls.splice(0)),[{type:"alarmmesh/climate_history",hours:24,source:"abc"}]);
      await shot("trend");
      await mini.click();
      assert.equal(await panel.locator(".mini-history svg").isVisible(),false);
      await panel.locator(".arrange-readings > summary").click();
      await panel.locator(".layout-action[aria-pressed]").first().click();
      assert.equal(await panel.locator(".layout-action[aria-pressed=true]").count(),1);
      await panel.locator(".layout-rows").scrollIntoViewIfNeeded();
      await shot("layout");
      for(const [section,button] of [[".layout-storage",".layout-sync"],[".layout-reset-box",".layout-reset"]]) {
        const summary=panel.locator(section+" > summary"), action=panel.locator(button);
        assert.equal(await action.isVisible(),false);
        await summary.focus();await page.keyboard.press("Space");
        assert.ok(await action.isVisible());
        await summary.click();
        assert.equal(await action.isVisible(),false);
      }
      await panel.locator("select[data-sticky=visibility-scope]").selectOption("temperature");
      assert.match(await panel.locator(".batch-toggle").last().textContent(),/1/);
      await panel.locator(".batch-toggle").last().click();
      assert.ok(await panel.locator(".batch-confirm .batch-save").isVisible());
      assert.deepEqual(await page.evaluate(()=>window.calls.splice(0)),[]);
      await shot("arrange");
      await panel.evaluate(n=>{n.go("groups");n.openDialog({kind:"hazardRouting",hazard:"water",mode:"group",group:n.data.hazard_groups[0],section:"outputs"});});
      const control=panel.locator('dialog [data-section="outputs"] input');
      assert.equal(await control.isChecked(),false);
      await control.check();
      await panel.locator("dialog .valve-guide summary").click();
      await panel.locator(".valve-diagnosis").scrollIntoViewIfNeeded();
      await shot("valve");
      await panel.locator("dialog .hazard-routing button[type=submit]").click();
      await panel.locator(".group-review .route-delta").waitFor();
      await shot("review");
      await panel.evaluate(n=>{
        n.closeDialog();
        const d=window.fixture, water=d.water_leak;
        const time=i=>new Date(Date.now()-1000*(180-i)).toISOString();
        water.sources[0].state="on";d.valve_choices[0].position=0;
        water.incidents=[{id:"water-1",source:"sink",status:"active",name:water.sources[0].name,area:water.sources[0].area,started:time(1),phones:{mobile_app_sim:"accepted"},phone_times:{mobile_app_sim:time(3)},valves:[{binding:d.valve_choices[0].binding,events:[{result:"valve_sent",observed_at:time(2)},{result:"valve_confirmed",observed_at:time(6)}]}]}];
        window.push(structuredClone(d));n.linkedIncident="water-1";n.go("incidents");
      });
      await panel.locator(".event-trail").waitFor();
      assert.ok(await panel.locator(".event-trail").innerText().then(s=>s.includes("+5 s")));
      assert.deepEqual(await panel.locator(".event-trail .valve-step").evaluateAll(steps=>steps.map(s=>s.dataset.state)),["sent","confirmed"]);
      assert.ok(await panel.locator(".event-trail .phone-step").evaluate(s=>s.dataset.evidence==="accepted"));
      assert.ok(await panel.locator(".event-trail li p").evaluateAll(rows=>rows.every(r=>{
        const text=r.querySelector(":scope > :is(span,strong)").getBoundingClientRect();
        const clock=r.querySelector("time").getBoundingClientRect();
        const delta=r.querySelector(".elapsed-step")?.getBoundingClientRect();
        return (clock.top>=text.bottom-1 || clock.left>=text.right-1) && (!delta || delta.left>=clock.right-1);
      })));
      await shot("water");
      await panel.evaluate(n=>n.go("activity"));
      await panel.locator(".activity-tools .more-filters summary").click();
      await panel.locator('[name="activity-alarm"]').selectOption("water");
      await panel.locator('[name="activity-room"]').selectOption({index:1});
      assert.ok(await panel.locator(".activity-row").count()>=3);
      await shot("filters");
      assert.deepEqual(errors,[]);
      assert.deepEqual(await page.evaluate(()=>window.calls),[]);
      checks++;
      await page.close();
    }
    console.log("New UI scenarios passed:",checks);
  } finally { await browser.close(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
