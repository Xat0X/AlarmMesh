// Static AlarmMesh assets with a synthetic HA connection. No real devices or requests.
const { chromium } = require(process.env.ALARMMESH_PLAYWRIGHT || "playwright");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");

(async () => {
  const browser = await chromium.launch({executablePath:process.env.ALARMMESH_CHROMIUM || undefined});
  let checks = 0;
  try {
    for(const language of ["nl","en"]) for(const darkMode of [true,false]) for(const width of [320,390,768,1440]) {
      const page = await browser.newPage({locale:language,viewport:{width,height:820}});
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
        p.hass={language,themes:{darkMode},user:{is_admin:true,id:"test"},connection,async callWS(msg){window.calls.push(msg);return {};}};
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
      await panel.locator('[data-setting="climate"] button').click();
      await panel.locator(".climate-card button.primary").click();
      const form=panel.locator(".climate-editor");
      assert.equal(await form.locator("[name=enabled]").isChecked(),false);
      await form.locator("[name=high]").fill("1200");
      await form.locator("[name=low]").fill("900");
      await form.locator("[name=from]").fill("22:00");
      await form.locator("[name=until]").fill("07:00");
      await form.locator("[name=mobile_app_sim]").check();
      await form.locator("[name=start]").selectOption("script.sim");
      await form.locator("[name=enabled]").check();
      await form.locator("button.primary").click();
      assert.equal(await page.evaluate(()=>window.calls.length),0);
      await page.evaluate(()=>{window.fixture.climate.sensors[0].value=1250;window.push(window.fixture);});
      assert.equal(await form.locator("[name=high]").inputValue(),"1200");
      await form.locator("[name=confirm]").check();
      assert.ok(await form.evaluate(f=>f.closest("dialog").scrollWidth<=f.closest("dialog").clientWidth+1));
      await form.locator("button.primary").click();
      const sent=await page.evaluate(()=>window.calls);
      assert.equal(sent.length,1);
      const [msg]=sent;
      assert.equal(msg.type,"alarmmesh/climate");
      assert.equal(msg.confirmed,true);
      assert.equal(msg.rule.from,"22:00");
      assert.equal(msg.rule.phones[0].id,"mobile_app_sim");
      assert.equal(msg.rule.start.id,"script.sim");
      await page.evaluate(async(rule)=>{
        window.fixture.climate.rules=[{rule,active:true,missing:[],inside:true}];
        window.push(window.fixture);
        await document.querySelector("alarmmesh-panel").go("overview");
      },msg.rule);
      assert.equal(await panel.locator(".welcome").count(),0);
      await page.evaluate(()=>{
        window.fixture.sources=[{entity_id:"binary_sensor.demo",name:"Demo",status:"NO_SMOKE_REPORTED",ha_state:"off",groups:[]}];
        window.fixture.result.smoke="NO_SMOKE_REPORTED";
        window.push(window.fixture);
      });
      await panel.locator(".climate-link").click();
      const capture=async name=>{
        if(!process.env.ALARMMESH_SCREENS || language!=="nl" || ![390,1440].includes(width)) return;
        const out=path.resolve(process.env.ALARMMESH_SCREENS);
        fs.mkdirSync(out,{recursive:true});
        await page.screenshot({path:path.join(out,name+"-"+width+"-"+(darkMode?"dark":"light")+".png"),animations:"disabled"});
      };
      await capture("co2");
      await panel.locator(".climate-card button").last().click();
      await capture("preview");
      assert.match(await panel.locator("dialog").innerText(),/Ventilati/);
      assert.equal(await page.evaluate(()=>window.calls.length),1);
      assert.ok(await panel.locator("main").evaluate(m=>m.scrollWidth<=m.clientWidth+1));
      // Mixed safety and indoor climate installation with room and status filters.
      await page.evaluate(async nl=>{
        const f=window.fixture;
        const area=nl?"Werkplaats":"Workshop";
        const floor={id:"base",name:nl?"Kelder":"Basement",level:-1};
        const measures=[
          ["temperature","°C",19.8],["humidity","%",0],["pm1","µg/m³",14],
          ["pm25","µg/m³",null],["pm10","µg/m³",20],["voc_index","index",112],
          ["nox_index","index",12],["voc_ppb","ppb",67],
        ];
        Object.assign(f.climate.sensors[0],{metric:"co2",unit:"ppm",battery:89,area_id:"bed",area:nl?"Slaapkamer":"Bedroom",floor:{id:"up",name:nl?"Boven":"Upstairs",level:1}});
        f.climate.sensors.push(...measures.map(([metric,unit,value],i)=>({
          metric,unit,value,source:metric,name:i<2?"Air Mini":"SEN55",entity:"sensor."+metric,
          area,area_id:"work",floor,minimum:i===0?-273.15:0,maximum:1000,
        })));
        window.push(f);
        await document.querySelector("alarmmesh-panel").go("devices");
      },language==="nl");
      const fits=async()=>assert.ok(await panel.locator("main").evaluate(m=>m.scrollWidth<=m.clientWidth+1));
      await fits();
      await panel.locator(".add-detector").click();
      assert.equal(await panel.locator("dialog .climate-choice").count(),2);
      await capture("add");
      await panel.locator("dialog .climate-choice").last().click();
      await fits();
      assert.equal(await panel.locator(".climate-card").count(),9);
      assert.equal(await panel.locator(".climate-room").count(),2);
      assert.match(await panel.locator(".climate-results").innerText(),/89%/);
      assert.match(await panel.locator(".climate-results").innerText(),/0 %/);
      await capture("all");
      await panel.locator(".climate-filters summary").click();
      await panel.locator('[name="climate-state"]').selectOption("issue");
      assert.equal(await panel.locator(".climate-card").count(),1);
      await panel.locator(".climate-filters button").click();
      assert.equal(await panel.locator(".climate-card").count(),9);
      await panel.locator('[name="climate-query"]').fill("SEN55");
      assert.equal(await panel.locator(".climate-card").count(),6);
      await page.evaluate(()=>document.querySelector("alarmmesh-panel").go("rooms"));
      await panel.locator(".climate-choices button").last().click();
      assert.equal(await panel.locator(".climate-card").count(),8);
      await fits();await capture("workshop");
      await panel.locator('[data-sticky="climate-edit-temperature"]').click();
      assert.equal(await form.locator("[name=enabled]").isChecked(),false);
      await form.locator("[name=direction]").selectOption("below");
      await form.locator("[name=high]").fill("-1.5");
      await form.locator("[name=low]").fill("-2");
      await form.locator("button.primary").click();
      assert.equal(await page.evaluate(()=>window.calls.length),1);
      await form.locator("[name=low]").fill("0");
      await capture("low");
      await form.locator("button.primary").click();
      const last=await page.evaluate(()=>window.calls.at(-1));
      assert.equal(last.rule.enabled,false);
      assert.equal(last.rule.metric,"temperature");
      assert.equal(last.rule.direction,"below");
      assert.equal(last.rule.low,-1.5);
      assert.equal(last.rule.high,0);
      await page.evaluate(rule=>{
        const f=window.fixture;
        f.climate.rules.push({rule,active:false,pending:true,elapsed:2,inside:true,unit:"°C",missing:[]});
        f.climate.sensors[1].value=-2;
        window.push(f);
      },last.rule);
      await panel.locator('[data-sticky="climate-practice-temperature"]').click();
      const steps=panel.locator(".climate-flow");
      assert.match(await steps.innerText(),/2 \/ 5 min/);
      assert.match(await steps.innerText(),/Logbook only|Alleen een vermelding/);
      await capture("practice");
      await page.evaluate(()=>{
        window.fixture.climate.sensors[1].unit="°F";
        window.fixture.climate.sensors[1].metric="temperature_f";
        window.push(window.fixture);
      });
      assert.match(await steps.innerText(),/unit changed|eenheid is veranderd/);
      assert.equal(await page.evaluate(()=>window.calls.length),2);
      assert.ok(await steps.evaluate(s=>s.closest("dialog").scrollWidth<=s.closest("dialog").clientWidth+1));
      assert.deepEqual(errors,[]);
      checks++;
      await page.close();
    }
    console.log("Climate scenarios passed:",checks);
  } finally { await browser.close(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
