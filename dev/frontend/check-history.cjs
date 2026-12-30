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
        window.pending=[];
        p.hass={language,config:{time_zone:"Europe/Brussels"},themes:{darkMode},user:{is_admin:true,id:"test"},connection,async callWS(msg){
          window.calls.push(msg);
          if(msg.type!=="alarmmesh/climate_history")throw Error(msg.type);
          return new Promise(resolve=>window.pending.push(resolve));
        }};
        document.body.append(p);
        const nl=language==="nl",bed=nl?"Slaapkamer":"Bedroom", living=nl?"Woonkamer":"Living room";
        const up={id:"up",name:nl?"Verdieping":"Upstairs",level:1},down={id:"down",name:nl?"Gelijkvloers":"Ground floor",level:0};
        const sensor=(source,metric,value,unit,area_id="a",area=bed,floor=up)=>({source,metric,unit,value,area_id,area,floor,entity:"sensor."+source,name:area||source,status:value==null?"stale":"current"});
        const smoke=(id,area_id,area_name,floor)=>({entity_id:"binary_sensor."+id,name:area_name,area_id,area_name,floor,status:"NO_SMOKE_REPORTED",ha_state:"off",groups:[]});
        const snapshot=window.fixture={available:true,title:nl?"Thuis":"Home",entry_id:"sim",
          sources:[smoke("a","a",bed,up),smoke("b","b",living,down)],rooms:[],groups:[],
          usable:2,result:{smoke:"NO_SMOKE_REPORTED",availability:"COMPLETE"},revision:0,
          automation:{settings:{enabled:false,recipients:[]},recipients:[]},
          climate:{sensors:[sensor("temp","temperature",20.4,"°C"),sensor("rh","humidity",54,"%"),sensor("co2","co2",840,"ppm"),sensor("dust","pm25",8,"µg/m³"),
            sensor("temp2","temperature",21.2,"°C","b",living,down),sensor("co22","co2",670,"ppm","b",living,down),
            sensor("wet","humidity",null,"%","c",nl?"Badkamer":"Bathroom",up)],
            rules:[{rule:{source:"co2",metric:"co2",low:850,high:1200,direction:"above",enabled:false,minutes:5,from:"00:00",until:"00:00",phones:[]},missing:[],inside:true}],revision:0}};
        window.series=hours=>{
          const end=Date.UTC(2026,11,18,17),start=end-hours*3600000;
          const points=Array.from({length:145},(_,i)=>[start+(end-start)*i/144,Math.round(845+90*Math.sin(i*.18)+460*Math.exp(-Math.pow((i-60)/16,2))+190*Math.exp(-Math.pow((i-110)/12,2))),i===0||i===90]).filter((p,i)=>i<84||i>=90);
          const values=points.map(p=>p[1]);
          return {metric:"co2",status:"ok",start,end,points,minimum:Math.min(...values),maximum:Math.max(...values),average:values.reduce((a,b)=>a+b)/values.length,count:values.length,
            events:[{at:points[55][0],kind:"co2_device",result:"climate_sent"},{at:points[79][0],kind:"co2_restore",result:"climate_sent"}]};
        };
        window.push(snapshot);
      },{language,darkMode});
      if(process.env.ALARMMESH_BENCH){
        await require("./bench-climate.cjs")(page);
        return;
      }
      const panel=page.locator("alarmmesh-panel");
      const graph=panel.locator("dialog[data-view=trend]");
      const capture=async(name,fullPage=false)=>{
        if(process.env.ALARMMESH_SCREENS && language==="nl" && [390,1440].includes(width))
          await page.screenshot({fullPage,path:path.join(process.env.ALARMMESH_SCREENS,name+"-"+width+"-"+(darkMode?"dark":"light")+".png"),animations:"disabled"});
      };
      const fits=async selector=>{
        assert(await panel.locator(selector).evaluateAll(els=>els.length>0&&els.every(el=>el.scrollWidth<=el.clientWidth+1)),selector+" "+width);
      };
      const calls=()=>page.evaluate(()=>window.calls);
      if(process.env.ALARMMESH_CARE) {
        await require("./check-maintenance.cjs")(page,panel,width,language,darkMode);
        assert.deepEqual(errors,[]);
        await page.close();
        checks++;
        continue;
      }
      if(process.env.ALARMMESH_ROOMS) {
        await require("./check-rooms.cjs")(page,panel,width,language,darkMode);
        assert.deepEqual(errors,[]);
        await page.close();
        checks++;
        console.log(language,darkMode,width,"rooms passed");
        continue;
      }
      if(process.env.ALARMMESH_VISIBILITY) {
        await require("./check-visibility.cjs")(page,panel,capture,fits,width,language);
        assert.deepEqual(errors,[]);
        await page.close();
        checks++;
        console.log(language,darkMode,width,"visibility passed");
        continue;
      }
      const chart=panel.locator('[data-sticky="trend-co2"]').first();
      await chart.waitFor();
      await fits(".room-summary");
      assert.equal((await calls()).length,0);
      assert.equal(await panel.locator(".room-summary").count(),3);
      await capture("home",true);
      await panel.locator(".extra-metrics summary").click();
      // The native details toggle populates extra readings on the next event.
      await panel.locator('[data-sticky="trend-dust"]').waitFor({state:"visible"});
      await page.evaluate(()=>{window.fixture.revision++;window.push(window.fixture);});
      // The native details toggle populates extra readings on the next event.
      await panel.locator('[data-sticky="trend-dust"]').waitFor({state:"visible"});
      await chart.click();
      assert.deepEqual(await calls(),[{type:"alarmmesh/climate_history",hours:24,source:"co2"}]);
      await page.evaluate(()=>{window.fixture.revision++;window.push(window.fixture);});
      assert.equal((await calls()).length,1);
      await page.evaluate(()=>window.pending.shift()(window.series(24)));
      await graph.locator(".series").waitFor();
      await fits("dialog");
      await capture("day");
      const slider=graph.locator(".trend-slider");
      const last=await slider.inputValue();
      await slider.press("ArrowLeft");
      assert.equal(Number(await slider.inputValue()),Number(last)-1);
      // Navigating the graph never sends a device command or loses the cursor on updates.
      await slider.evaluate(el=>window.originalSlider=el);
      await page.evaluate(()=>{window.fixture.climate.sensors[2].value++;window.push(window.fixture);});
      assert(await slider.evaluate(el=>el===window.originalSlider));
      assert.equal((await calls()).length,1);
      await graph.locator(".trend-reload").click();
      assert.equal((await calls()).length,2);
      await page.evaluate(()=>window.pending.shift()(window.series(24)));
      await graph.locator(".series").waitFor();
      await graph.locator('.trend-period button[value="168"]').click();
      assert.equal((await calls())[2].hours,168);
      await page.evaluate(()=>window.pending.shift()(window.series(168)));
      await graph.locator(".trend-events summary").click();
      assert.equal(await graph.locator(".trend-events div").count(),2);
      await fits("dialog");
      await capture("week");
      await graph.locator(".trend-period button").first().click();
      assert.equal((await calls()).length,3);
      await graph.locator(".dialog-close").click();
      await panel.locator('[data-sticky="quick-search"]').click();
      await panel.locator(".task-field input").fill(language==="nl"?"co2 slaapkamer":"co2 bedroom");
      await capture("find");
      await panel.locator(".task-item").first().click();
      assert.equal((await calls()).at(-1).source,"co2");
      await page.evaluate(()=>window.pending.shift()(window.series(24)));
      await graph.locator(".trend-practice").click();
      await panel.locator(".ct-test").waitFor();
      await panel.locator(".dialog-close").click();
      await page.evaluate(()=>{
        const panel=document.querySelector("alarmmesh-panel");
        panel.openDialog({kind:"activity",event:{observed_at:new Date().toISOString(),category:"climate",kind:"co2_device",result:"climate_sent",groups:[],source:"sensor.co2"}});
      });
      await panel.locator("dialog .open-chart").click();
      await page.evaluate(()=>window.pending.shift()(window.series(24)));
      await graph.locator(".trend-rule").click();
      assert.equal(await panel.locator(".climate-editor [name=enabled]").isChecked(),false);
      await panel.locator(".dialog-close").click();
      await chart.click();
      await graph.locator('.trend-period button[value="720"]').click();
      assert.equal((await calls()).at(-1).hours,720);
      await page.evaluate(()=>{window.pending.pop()({status:"disabled",events:[]});window.pending.shift()(window.series(24));});
      assert.match(await graph.innerText(),/Recorder/);
      assert.equal(await graph.locator(".series").count(),0);
      await graph.locator(".dialog-close").click();
      await chart.click();
      await page.evaluate(()=>window.pending.shift()({status:"error",events:[]}));
      await graph.locator(".trend-body button").click();
      await page.evaluate(()=>window.pending.shift()({status:"ok",metric:"co2",points:[],events:[]}));
      await graph.locator(".notice").waitFor();
      await graph.locator(".dialog-close").click();
      await chart.click();
      await page.evaluate(()=>{window.fixture.sources[0].status="SMOKE_REPORTED";window.fixture.sources[0].ha_state="on";window.fixture.result.smoke="SMOKE_REPORTED";window.push(window.fixture);window.pending.shift()(window.series(24));});
      assert.equal(await graph.count(),0);
      assert.equal(await panel.locator(".room-metric").count(),0);
      await page.evaluate(()=>{
        window.fixture.sources=[];
        window.fixture.result.smoke="INDETERMINATE";
        window.fixture.climate.sensors=window.fixture.climate.sensors.slice(0,2).map(s=>({...s,area_id:null,area:null,floor:null}));
        window.fixture.climate.rules=[];
        window.push(window.fixture);
        document.querySelector("alarmmesh-panel").go("overview");
      });
      assert.equal(await panel.locator(".room-metric").count(),2);
      assert.equal(await panel.locator(".floor-link").count(),0);
      assert.equal(await panel.locator(".climate-card").count(),0);
      await panel.locator(".choose-readings").click();
      assert.equal(await panel.locator(".open-chart").count(),2);
      await panel.locator(".open-chart").first().click();
      await graph.locator(".dialog-close").click();
      await page.evaluate(()=>window.pending.shift()(window.series(24)));
      assert.equal(await graph.count(),0);
      await page.evaluate(()=>{
        const f=window.fixture;
        const base=f.climate.sensors[0];
        f.climate.sensors=Array.from({length:51},(_,i)=>({...base,source:"key"+i,entity:"sensor." + i,name:"Café "+i,area:"Zone",area_id:"a",value:i===31?null:21}));
        window.push(f);
        document.querySelector("alarmmesh-panel").go("climate");
      });
      assert.equal(await panel.locator(".climate-card").count(),24);
      await panel.locator(".climate-pages").first().locator("button").last().click();
      await page.evaluate(()=>{window.fixture.revision++;window.push(window.fixture);});
      await panel.locator('[data-sticky="climate-edit-key24"]').waitFor();
      await panel.locator(".climate-pages").first().locator("button").last().click();
      assert.equal(await panel.locator(".climate-card").count(),3);
      await panel.locator('[name="climate-query"]').fill("50 cafe zone");
      assert.equal(await panel.locator(".climate-card").count(),1);
      await panel.locator('[data-sticky="climate-edit-key50"]').waitFor();
      await panel.locator(".climate-filters .reset-filters").click();
      if(width<620) await panel.locator(".climate-state-picker").selectOption("issue");
      else await panel.locator(".climate-toggle[data-mode=issue]").click();
      assert.equal(await panel.locator(".climate-card").count(),1);
      await panel.locator('[data-sticky="climate-edit-key31"]').waitFor();
      await fits("main");
      assert.deepEqual(errors,[]);
      assert((await calls()).every(msg=>msg.type==="alarmmesh/climate_history"));
      await page.close();
      checks++;
      console.log(language,darkMode,width,"passed");
    }
    console.log(process.env.ALARMMESH_CARE?"Maintenance scenarios":"History scenarios",checks);
  } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exit(1);});
