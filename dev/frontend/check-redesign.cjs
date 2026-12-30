// Local Playwright comparison. Only synthetic household data and local assets are served.
// Run from the repository root in the memory-limited simulator. Point ALARMMESH_PLAYWRIGHT
// at a local Playwright installation and ALARMMESH_SIM_ICONS at a local MDI path map.
// Pass --stage=before for an extracted beta.25 tree or --stage=after for the worktree.
// For a targeted run use --widths=390,1366 --langs=nl --themes=light --screens=home.
// --strict=1 turns layout and contrast findings into failures. --checks=1 also exercises
// actual controls, stale subscriptions and interrupted edits. --perf=1 adds heap sampling.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { chromium, webkit } = require(process.env.ALARMMESH_PLAYWRIGHT || "playwright");
const household = require("./redesign-fixtures.cjs");
const options = Object.fromEntries(process.argv.slice(2).map(s => s.replace(/^--/,"").split("=")));
const stage = options.stage || "after";
assert.match(stage,/^[a-z0-9_-]+$/i);
const root = path.resolve("config/beta26");
const out = path.join(root,stage);
const before = stage === "before";
const source = path.resolve(before ? path.join(root,"review/snapshot") :
  options.initial ? path.join(root,"refine/base") : ".", "custom_components/alarmmesh");
const iconsPath = process.env.ALARMMESH_SIM_ICONS || path.join(root,"review/icons.json");
const mdi = fs.existsSync(iconsPath) ? JSON.parse(fs.readFileSync(iconsPath,"utf8").replace(/^\uFEFF/,"")) : {};
const widths = (options.widths || "320,390,430,720,768,1024,1366,1920,2560,3440").split(",").map(Number);
const langs = (options.langs || "nl,en").split(",");
const themes = (options.themes || "light,dark").split(",");
for(const lang of langs)assert.match(lang,/^[a-z]{2}(?:-[a-z]+)?$/i);
for(const theme of themes)assert(["light","dark"].includes(theme),"Unknown theme "+theme);
for(const width of widths)assert(Number.isSafeInteger(width)&&width>0,"Invalid width");
const defaults = "home,devices,detector,groups,water,heat,smoke,phones,sound,logbook,maintenance,settings,practice,active,incident,phoneincident,alarmedit,family,empty,faults,small,large";
const screens=(options.screens||defaults).split(",");
const extras="climatetour,homereadings,themechooser,audition,find,devicephones,android,phonepreview,rooms,catalog,support,diagnostics,lowbattery,otheronly,nogroups,nophones,valve,valvelog,largegroups,editor,care,privacy,heatdetails,activity,flat,nofloor,unassigned,studio,single,phoneoff,grouproute,scrollalarm";
const known=new Set((defaults+","+extras).split(","));
for(const view of screens)assert(known.has(view),"Unknown screen "+view);
const failures = [], results = [], checks = [];
const origin = "http://127.0.0.1:8089";
fs.mkdirSync(out,{recursive:true});

async function serve(route) {
  const request = new URL(route.request().url());
  if (request.origin !== origin) return route.abort();
  if (request.pathname === "/alarmmesh") return route.fulfill({
    contentType:"text/html", body:'<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;font:16px Roboto,Arial,sans-serif}ha-icon{display:inline-block;width:24px;height:24px}alarmmesh-household-card {display:block;max-width:560px;margin:16px auto;padding:0 12px}ha-card{display:block}</style></head><body></body></html>'
  });
  const name = path.basename(request.pathname);
  const local = request.pathname === "/alarmmesh-brand/icon.png"
    ? path.join(source,"brand/icon.png") : path.join(source,"frontend",name);
  if (!/\.(css|js|png|svg|woff2)$/.test(name) || !fs.existsSync(local)) return route.abort();
  return route.fulfill({path:local});
}

async function setup({lang,dark,mdi,snapshots,haPalette}) {
  window.snapshots=snapshots;
  window.writes=[];
  const palette = dark ? ["#11151b","#1c2026","#eee","#b6c4ce"] : ["#f5f7f9","#fff","#192630","#536571"];
  ["--primary-background-color","--card-background-color","--primary-text-color","--secondary-text-color"]
    .forEach((k,i)=>document.body.style.setProperty(k,palette[i]));
  document.body.style.background=palette[0];
  if(haPalette) document.body.style.setProperty("--primary-color","#03a9f4");
  document.documentElement.lang=lang;
  customElements.define("ha-icon",class extends HTMLElement {
    static observedAttributes=["icon"];
    constructor(){super();this.attachShadow({mode:"open"});}
    attributeChangedCallback(name,oldValue,value){
      const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
      svg.setAttribute("viewBox","0 0 24 24");
      svg.style.cssText="width:var(--mdc-icon-size,24px);height:var(--mdc-icon-size,24px);fill:currentColor";
      const shape=document.createElementNS(svg.namespaceURI,"path");
      shape.setAttribute("d",mdi[value?.replace(/^mdi:/,"")]||"");
      svg.append(shape);this.shadowRoot.replaceChildren(svg);
    }
  });
  await import("/alarmmesh-assets/panel.js");
  await import("/alarmmesh-assets/dashboard.js");
  await import("/alarmmesh-assets/phone-incident.js");
  const connection = new EventTarget();
  connection.connected=true;
  connection.subscribeMessage=async (cb, msg)=>{
    if(msg.type!=="alarmmesh/subscribe") throw Error("Unexpected subscription "+msg.type);
    window.send=cb;
    return ()=>{};
  };
  window.hass={connection,language:lang,user:{id:"sim",is_admin:true},themes:{darkMode:dark},config:{time_zone:"Europe/Brussels",location_name:snapshots.usual.title},
    async callWS(msg){
      const d=window.panel.data;
      if (msg.type==="alarmmesh/route" && msg.kind) {
        const key={co:"carbon_monoxide",water:"water_leak"}[msg.kind]||msg.kind;
        const src=d[key].sources.find(s=>s.key===msg.source);
        const groups=(d.hazard_groups||[]).filter(g=>g.kind===msg.kind && g.members.includes(msg.source));
        return {readonly:true,kind:msg.kind,source:msg.source,state:src.state,revision:d.revision,
          entry_id:d.entry_id,routing_revision:d.routing_revision??0,settings_revision:d.automation?.settings?.revision??0,
          groups:groups.map(g=>({id:g.id})),phones:(src.phones||d[key].configured_phones||[]).map(target=>({
            target,eligible:true,reason:"preview_eligible"})),targets:[],
          valves:groups.flatMap(g=>(g.valves||[]).map(v=>({target:v.target,name:v.target,eligible:true,reason:"preview_eligible"}))),
          notification_preview:{title:panel.t[msg.kind+"Title"],message:src.name}};
      }
      if(msg.type==="alarmmesh/route") return {readonly:true,revision:d.revision,targets:[],groups:[],phones:d.automation.recipients.map(r=>({name:r.name,target:r.service,selected:true,eligible:true})),actions:[]};
      if(msg.type==="alarmmesh/notification_preview" && msg.sound_test) return {
        request_id:msg.request_id,confirmation:"fixture",context:d.automation.confirmations[msg.target],
        profile:msg.sound_test.profile,message:{title:"AlarmMesh",message:lang==="nl"?"Geluidstest":"Sound test"}
      };
      if(msg.type==="alarmmesh/current") return d;
      if(msg.type==="alarmmesh/alert_text_preview"){
        const key={co:"carbon_monoxide",water:"water_leak"}[msg.kind]||msg.kind;
        const row=(msg.kind==="smoke"?d:d[key])?.sources.find(s=>(s.key||s.entity_id)===msg.source);
        if(!row)throw Error("Unknown mock source");
        const hidden=Boolean(d.phone_preferences.private_alerts);
        const title=msg.kind==="smoke"?d.automation.preview.title:window.panel.t[msg.kind+"Title"];
        const message=hidden?"AlarmMesh":[row.name,row.area_name||row.area,msg.text].filter(Boolean).join(" · ");
        return {title,message,private:hidden,opens_incident:true};
      }
      if(msg.type==="alarmmesh/catalog") return {entries:[],profiles:[],definitions:0,website_rows:0,checked:"2026-12-11"};
      if(msg.type==="alarmmesh/diagnostics")return {versions:{alarmmesh:"simulator"},result:d.result};
      window.writes.push(msg.type);throw Error("Unexpected request "+msg.type);
    }};
  const panel=window.panel=document.createElement("alarmmesh-panel");
  panel.hass=window.hass;
  document.body.append(panel);
  window.send(snapshots.usual);
  window.activate=(data, kinds=["heat","water_leak"])=>{
    for(const key of kinds) {
      const row=data[key].sources[0];
      row.state="on";
      const started=new Date(Date.now()-(key==="heat"?127:198)*1000).toISOString();
      const kind=({water_leak:"water",carbon_monoxide:"co"})[key]||key;
      data[key].incidents.unshift({id:kind+"-live",source:row.key,name:row.name,area:row.area,started,status:"active",phones:Object.fromEntries(row.phones.map(id=>[id,"accepted"]))});
    }
    return data;
  };
  window.faults=data=>{
    const row=data.sources[1];
    row.ha_state="unavailable";row.status="UNREACHABLE";
    data.usable--;data.result.availability="INCOMPLETE";
    Object.assign(data.sources[0].capability.details.maintenance,{battery_percent:9,battery_low:true});
    return data;
  };
}

async function display(view) {
  const {panel,snapshots,send,activate,faults,hass}=window;
  panel.closeDialog();panel.hidden=false;panel.style.removeProperty("display");
  document.querySelector("alarmmesh-household-card")?.remove();
  document.querySelector("alarmmesh-phone-incident")?.remove();
  history.replaceState(null,"","/alarmmesh");
  const data=structuredClone(snapshots[["largegroups","scrollalarm"].includes(view)?"large":view==="studio"?"small":view] || snapshots.usual);
  if(["flat","nofloor","unassigned","studio"].includes(view)){
    const floor=data.sources[0].floor, room=data.rooms[0];
    for(const category of [data,data.water_leak,data.heat,data.carbon_monoxide,data.gas,data.manual,data.level]){
      for(const row of category.sources){
        row.floor=["flat","studio"].includes(view)?floor:null;
        if(view==="studio"||view==="unassigned"){
          row.area_id=view==="studio"?room.id:null;
          row[category===data?"area_name":"area"]=view==="studio"?room.name:null;
        }
      }
    }
    if(view==="studio")data.rooms=[{...room,members:data.sources.map(s=>s.entity_id)}];
    if(view==="unassigned")data.rooms=[];
  }
  if(view==="single")activate(data,["heat"]);
  if(["phones","phoneoff","nophones"].includes(view))panel.phoneView="alarm";
  if(view==="phoneoff"){
    data.automation.settings.enabled=false;
    data.heat.configured_phones=[];
    data.hazard_groups.find(g=>g.kind==="heat").phones=[];
    for(const src of data.heat.sources)src.phones=[];
  }
  if(["active","incident","family","phoneincident"].includes(view)) activate(data);
  if(["faults","maintenance"].includes(view)) faults(data);
  if(view==="lowbattery")Object.assign(data.sources[0].capability.details.maintenance,{battery_percent:9,battery_low:true});
  if(view==="valve"||view==="valvelog"){
    activate(data,["water_leak"]);
    const record=data.water_leak.incidents[0];
    record.id="water-live";
    record.valves=[{incident:record.id,binding:data.valve_choices[0].binding,events:[
      {result:"valve_sent",observed_at:record.started},
      {result:"valve_unconfirmed",observed_at:new Date(Date.parse(record.started)+90000).toISOString()},
    ]}];
  }
  if(view==="otheronly"){
    data.sources=[];data.groups=[];data.rooms=[];data.usable=0;
    data.result={smoke:"NOT_CONFIGURED",availability:"INCOMPLETE"};
    data.activity.events=[];
  }
  if(view==="nogroups"){
    data.groups=[];data.hazard_groups=[];
    for(const category of [data,data.water_leak,data.heat])for(const src of category.sources)src.groups=[];
  }
  if(view==="nophones"){
    data.automation.settings.enabled=false;data.automation.settings.recipients=[];
    data.automation.recipients=[];data.automation.phone_metadata={};
    for(const key of ["carbon_monoxide","water_leak","heat","gas","manual","level"]){
      data[key].configured_phones=[];
      for(const src of data[key].sources)src.phones=[];
    }
    for(const group of data.hazard_groups)group.phones=[];
    data.phone_preferences.inherited={};
  }
  if (view === "climatetour" || view === "homereadings") {
    const nl = panel._hass.language.startsWith("nl");
    const rooms = [...new Map(data.sources.map(s=>[s.area_id,s])).values()].filter(s=>s.area_id);
    const readings = [
      ["temperature", "°C", nl ? "Temperatuur" : "Temperature", [21, 20, 22, 19]],
      ["humidity", "%", nl ? "Luchtvochtigheid" : "Humidity", [48, 52, 47, 51]],
      ["co2", "ppm", "CO₂", [765, 712, 631, 828]],
    ];
    data.climate = {rules:[], revision:0, sensors:rooms.slice(0,4).flatMap((room,i)=>
      readings.map(([metric,unit,label,values])=>({
        source:"sim_"+metric+i, entity:"sensor.sim_"+metric+i,
        name:room.area_name+" "+label, value:values[i], metric, unit,
        status:"current", home_visible:true, area_id:room.area_id, area:room.area_name, floor:room.floor,
      })))};
  }
  send(data);
  const routes={climatetour:"climate",themechooser:"settings",scrollalarm:"devices",grouproute:"groups",phoneoff:"phones",catalog:"catalog",support:"matterHelp",diagnostics:"diagnostics",rooms:"rooms",care:"maintenance",privacy:"phones",editor:"groups",heatdetails:"devices",activity:"activity",valvelog:"activity",nogroups:"groups",largegroups:"groups",nophones:"phones",devices:"devices",detector:"devices",large:"devices",groups:"groups",water:"groups",heat:"groups",smoke:"groups",phones:"phones",sound:"phones",phonepreview:"phones",devicephones:"phones",android:"phones",alarmedit:"groups",settings:"settings",maintenance:"maintenance",logbook:"activity"};
  await panel.go(routes[view]||"overview");
  switch(view){
    case "themechooser":panel.shadowRoot.querySelector(".theme-picker").open=true;break;
    case "grouproute":panel.shadowRoot.querySelector(".smoke-group .group-expand")?.click();break;
    case "valve":panel.linkedIncident="water-live";await panel.go("incidents");break;
    case "privacy":panel.openDialog({kind:"hazardRouting",mode:"preferences"});break;
    case "care":panel.openDialog({kind:"maintenance"});break;
    case "editor":panel.openDialog({kind:"edit"});break;
    case "heatdetails":panel.openDialog({kind:"hazardSource",hazard:"heat",id:data.heat.sources[0].key});break;
    case "detector":panel.openDialog({kind:"source",id:data.sources[0].entity_id});break;
    case "water":case "heat":
      panel.openDialog({kind:"hazardRouting",mode:"group",hazard:view,group:data.hazard_groups.find(g=>g.kind===view)});break;
    case "smoke":panel.openDialog({kind:"edit",group:data.groups[0]});break;
    case "practice":panel.openDialog({kind:"coDrill",hazard:"heat",id:data.heat.sources[0].key});break;
    case "incident":panel.linkedIncident="heat-live";await panel.go("incidents");break;
    case "devicephones":{
      panel.shadowRoot.querySelector(".phone-tab[data-mode=device]").click();
      break;
    }
    case "phonepreview":case "android":{
      panel.shadowRoot.querySelector(".phone-tab[data-mode=alarm]").click();
      panel.shadowRoot.querySelectorAll(".phone-kind[data-kind=smoke] .phone-shortcut")[view==="android"?1:0].click();
      await new Promise(resolve=>requestAnimationFrame(resolve));
      const preview=panel.shadowRoot.querySelector("dialog .phone-profile[open] .phone-example");
      if(!preview) throw Error("No sound preview");
      preview.scrollIntoView({block:"center",behavior:"instant"});
      break;
    }
    case "find": panel.shadowRoot.querySelector(".task-search").click(); break;
    case "audition":
    case "sound":{
      panel.openDialog({kind:"settings"});
      const profile=panel.shadowRoot.querySelector("dialog .phone-profile");
      if(profile) profile.open=true;
      const sound=panel.shadowRoot.querySelector("dialog [name=phone-sound]");
      if(!sound) throw Error("Missing iOS sound selector");
      sound.scrollIntoView({block:"center",behavior:"instant"});
      if(view==="audition"){
        profile.querySelector(".sound-audition").click();
        await new Promise(resolve=>requestAnimationFrame(resolve));
        if(!profile.querySelector(".confirm-execute")) throw Error("No sound confirmation");
      }
      break;
    }
    case "alarmedit":{
      panel.openDialog({kind:"edit",group:data.groups[0]});
      const name=panel.shadowRoot.querySelector("dialog #group-name");
      name.value=hass.language==="nl"?"Vluchtroute beneden":"Downstairs escape route";
      name.dispatchEvent(new Event("input",{bubbles:true}));
      name.focus();name.setSelectionRange(3,3);
      send(activate(structuredClone(data),["heat"]));
      if(!name.isConnected||name.selectionStart!==3)throw Error("Lost editor on incoming alarm");
      break;
    }
    case "phoneincident":{
      panel.style.display="none";
      history.replaceState(null,"","/alarmmesh-incident?incident=heat-live");
      const card=document.createElement("alarmmesh-phone-incident");
      const connection=new EventTarget();
      connection.connected=true;
      connection.subscribeMessage=async (cb,msg)=>{
        if(msg.type!=="alarmmesh/phone_incident"||msg.incident!=="heat-live")throw Error("Invalid incident link");
        const row=data.heat.sources[0];
        cb({kind:"heat",status:"active",sources:[{name:row.name,area:row.area}],started:data.heat.incidents[0].started,dashboard:"/dashboard-family/alarms",reading:"on"});
        return ()=>{};
      };
      card.hass={...hass,user:{id:"sim-member",is_admin:false},connection};
      document.body.append(card);
      if(!card.shadowRoot.querySelector("article"))throw Error("Missing private phone incident");
      break;
    }
    case "family":{
      panel.style.display="none";
      const family=document.createElement("alarmmesh-household-card");
      const config={},states={};
      for (const [kind,list] of [["heat",data.heat.sources],["water",data.water_leak.sources],["smoke",data.sources]]) {
        config[kind]=list.map(s=>s.entity_id);
        for(const row of list) states[row.entity_id]={attributes:{friendly_name:row.name},state:row.state||row.ha_state,last_changed:new Date().toISOString()};
      }
      family.setConfig(config);family.hass={...hass,user:{id:"sim-member",is_admin:false},states};document.body.append(family);
      break;
    }
  }
  if(view==="scrollalarm") {
    const bottom=panel.shadowRoot.querySelector("main .author-credit");
    bottom.scrollIntoView({block:"center"});bottom.focus({preventScroll:true});
    send(activate(structuredClone(data)));
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  } else window.scrollTo(0,0);
  await document.fonts.ready;
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
}

function inspect({view,checkReach}) {
  const panel=window.panel;
  const root=view==="family"?document.querySelector("alarmmesh-household-card"):view==="phoneincident"?document.querySelector("alarmmesh-phone-incident").shadowRoot:panel.shadowRoot;
  const dialog=root.querySelector("dialog[open]");
  const content=dialog || root.querySelector("main") || root;
  const result={overflow:[],clipped:[],overlap:[],floatingOverlap:[],hidden:[],small:[],unlabelled:[],contrast:[]};
  const label=el=>(el.getAttribute("aria-label")||el.innerText||el.name||el.className||el.tagName).trim().slice(0,40);
  if(document.documentElement.scrollWidth>innerWidth+2)result.overflow.push("document");
  if(content.scrollWidth>content.clientWidth+2)result.overflow.push(content.tagName);
  if(/\b(undefined|NaN|Invalid Date)\b/.test(content.innerText))result.overflow.push("untranslated value");
  const controls=[], covered=new Set(), reachable=[];
  const pane = !dialog && root.querySelector(".workspace main");
  const clip = pane && getComputedStyle(pane).overflowY==="auto" ? pane.getBoundingClientRect() : null;
  const floating=el=>{
    for(let node=el;node&&node!==dialog;node=node.parentElement){
      if(["fixed","sticky"].includes(getComputedStyle(node).position)) return true;
    }
    return false;
  };
  const hitAt=(x,y)=>(root.elementFromPoint?root:document).elementFromPoint(x,y);
  const targets=dialog?[dialog]:[root];
  for(const scope of targets)for(const el of scope.querySelectorAll("button,a[href],summary,input:not([type=hidden]),select,textarea,h1,h2,h3,strong,legend,label")){
    const r=el.getBoundingClientRect();
    if(!r.width||!r.height||!el.checkVisibility({visibilityProperty:true,contentVisibilityAuto:true})) continue;
    const folded = el.closest("details:not([open])");
    if (folded && !folded.querySelector(":scope > summary")?.contains(el)) continue;
    const style=getComputedStyle(el);
    if(r.width<=1 && r.height<=1 && style.clipPath!=="none")continue;
    if((el.tagName!=="INPUT"&&el.tagName!=="SELECT")&&(r.left < -2 || r.right>innerWidth+2))result.overflow.push(label(el));
    if(el.scrollWidth>el.clientWidth+3 && style.overflowX==="hidden" && !el.matches("input,select"))result.clipped.push(label(el));
    if(!el.matches("button,a,summary,input,select,textarea")||el.disabled) continue;
    if(!el.matches("input,select,textarea")&&!el.textContent.trim()&&!el.getAttribute("aria-label")&&!el.getAttribute("aria-labelledby"))result.unlabelled.push(label(el));
    if(el.matches("input,select,textarea")&&!el.labels?.length&&!el.getAttribute("aria-label")&&!el.getAttribute("aria-labelledby"))result.unlabelled.push(label(el));
    if(el.matches("button") && (r.width<43.5||r.height<43.5))result.small.push(label(el));
    // Bound a scrollable control by its actual scrollport. A button can cross the
    // bottom edge while scrolling, but it must fit completely once brought into view.
    let visible=r;
    if(clip && pane.contains(el)) {
      if(checkReach)reachable.push(el);
      if(r.bottom<=clip.top || r.top>=clip.bottom)continue;
      if(r.top<clip.top || r.bottom>clip.bottom) {
        covered.add(el);
        visible={top:Math.max(r.top,clip.top),bottom:Math.min(r.bottom,clip.bottom),left:r.left,right:r.right};
      }
    }
    if(r.bottom<0 || r.top>innerHeight) continue;
    if(el.matches("button,summary,select")){
      const x=r.x+r.width/2,y=r.y+r.height/2;
      if(x>=0&&x<innerWidth&&y>=0&&y<innerHeight){
        const hit=hitAt(x,y);
        if(hit && !el.contains(hit) && !hit.contains(el))covered.add(el);
      }
      for(const [prior,p] of controls) {
        if(prior.contains(el)||el.contains(prior))continue;
        if(!covered.has(el) && !covered.has(prior) && Math.min(p.right,r.right)-Math.max(p.left,r.left)>3 && Math.min(p.bottom,visible.bottom)-Math.max(p.top,visible.top)>3)
          {
            const stickyA=floating(prior),stickyB=floating(el);
            const message=label(prior)+" vs "+label(el);
            if(stickyA!==stickyB){
              result.floatingOverlap.push(message);
              covered.add(stickyA?el:prior);
            }else result.overlap.push(message);
          }
      }
      controls.push([el,visible]);
    }
  }
  const rect=sel=>root.querySelector(sel)?.getBoundingClientRect();
  const nav=rect(".house-tabs"), page=rect("main");
  const bottomNav=nav&&nav.top>page.top&&!dialog;
  const bottom=bottomNav?nav.top:innerHeight;
  const footprint={
    navOverlap:bottomNav?Math.max(0,Math.round(page.bottom-nav.top)):0,
    rowWidth:Math.round(rect(".floor-room")?.width||0),
    roomsWidth:Math.round(rect(".floor-rooms")?.width||0),
    groupHeight:Math.round(rect(".group-card")?.height||0),
    visibleGroups:Array.from(root.querySelectorAll(".group-card")).filter(node=>{
      const r=node.getBoundingClientRect();
      return r.height&&r.top>=0&&r.bottom<=bottom+1;
    }).length,
  };
  if(clip && nav && Math.abs(clip.bottom-nav.top)>1) result.overlap.push("Content vs bottom navigation");
  if(clip && nav && nav.bottom>innerHeight+1) result.hidden.push("Bottom navigation below viewport");
  // Composite rendered CSS colours, including color-mix(), on solid surfaces.
  // Gradients, images and opacity groups need manual review.
  const context=document.createElement("canvas").getContext("2d",{willReadFrequently:true});
  const colors=new Map(), samples=new Set(), parents=new WeakMap(), stats={tested:0,skipped:0};
  const parseColor=value=>{
    if(!colors.has(value)){
      context.clearRect(0,0,1,1);
      context.fillStyle=value;
      context.fillRect(0,0,1,1);
      colors.set(value,Array.from(context.getImageData(0,0,1,1).data));
    }
    return colors.get(value);
  };
  const over=(top,bottom)=>top.slice(0,3).map((c,i)=>(top[3]*c+(255-top[3])*bottom[i])/255);
  const backdrop=el=>{
    if(!el)return [255,255,255];
    if(!parents.has(el)){
      const style=getComputedStyle(el), color=parseColor(style.backgroundColor);
      let bg;
      if(style.opacity!=="1"||style.backgroundImage!=="none")bg=null;
      else if(color[3]===255)bg=color.slice(0,3);
      else {
        const base=backdrop(el.parentElement||el.getRootNode().host);
        bg=base&&over(color,base);
      }
      parents.set(el,bg);
    }
    return parents.get(el);
  };
  const luminance=rgb=>rgb.reduce((l,c,i)=>{
    const f=c/255;
    return l+[.2126,.7152,.0722][i]*(f<=.04045?f/12.92:((f+.055)/1.055)**2.4);
  },0)+.05;
  for(const el of (dialog||root).querySelectorAll("*")){
    if(el.matches("style,option,script,svg *,input,br,ha-icon")||!el.checkVisibility({visibilityProperty:true,contentVisibilityAuto:true}))continue;
    const value=Array.from(el.childNodes).filter(node=>node.nodeType===3).map(node=>node.data).join("").trim();
    if(!value||el.closest(":disabled")||!el.getBoundingClientRect().width)continue;
    const style=getComputedStyle(el);
    const bg=backdrop(el);
    if(!bg){stats.skipped++;continue;}
    const fg=over(parseColor(style.color),bg), a=luminance(fg),b=luminance(bg);
    const ratio=Math.max(a/b,b/a), size=parseFloat(style.fontSize);
    const large=size>=24||(Number(style.fontWeight)>=700&&size>=18.667);
    const threshold=large?3:4.5;
    stats.tested++;
    if(ratio<threshold){
      const pair=[fg.map(Math.round),bg.map(Math.round),threshold].join(" ");
      if(samples.has(pair))continue;
      samples.add(pair);
      result.contrast.push({ratio:+ratio.toFixed(2),threshold,text:value.slice(0,60),fg:fg.map(Math.round),bg:bg.map(Math.round)});
    }
  }
  // Distinguish an unreachable action from a control temporarily under sticky actions.
  for(const control of covered) {
    control.scrollIntoView({block:"center",inline:"nearest",behavior:"instant"});
    const rect=control.getBoundingClientRect();
    const hit=hitAt(rect.x+rect.width/2,rect.y+rect.height/2);
    if(!hit || (!control.contains(hit) && !hit.contains(control))) result.hidden.push(label(control)+" vs "+(hit?label(hit):"viewport"));
  }
  footprint.controlsChecked=reachable.length;
  for(const control of reachable){
    control.scrollIntoView({block:"center",inline:"nearest",behavior:"instant"});
    const b=control.getBoundingClientRect();
    const tall=b.height>clip.height;
    if(!tall && (b.top<clip.top-1 || b.bottom>clip.bottom+1)) result.hidden.push(label(control)+" outside scrollport");
    const x=b.left+b.width/2;
    for(const y of tall?[clip.top+clip.height/2]:[b.top+3,b.top+b.height/2,b.bottom-3]){
      const hit=hitAt(x,y);
      if(!hit || !control.contains(hit))result.hidden.push(label(control)+" blocked by "+(hit?label(hit):"viewport"));
    }
  }
  if(clip)pane.scrollTop=0;
  for(const key in result) result[key]=[...new Set(result[key])].slice(0,6);
  return {...result,stats,footprint,scrollHeight:content.scrollHeight,viewport:innerHeight};
}

async function matrix(browser,lang,theme,width){
  const key=[lang,theme,width].join("-");
  const height=options.height ? Number(options.height) : width<390?700:width<=430?844:width>=1920?1080:940;
  assert(Number.isSafeInteger(height)&&height>0,"Invalid height");
  const zoom=Number(options.zoom||1);
  const page=await browser.newPage({
    viewport:{width:Math.floor(width/zoom),height:Math.floor(height/zoom)},
    deviceScaleFactor:zoom,locale:lang,timezoneId:"Europe/Brussels",
    colorScheme:theme,reducedMotion:"reduce",serviceWorkers:"block",
  });
  const errors=[];
  page.on("pageerror",error=>errors.push(error.stack||error.message));
  page.setDefaultTimeout(7500);
  await page.route("**/*", serve);
  try{
    await page.goto(origin+"/alarmmesh");
    if (options.design) {
      assert.ok(["aurora","dune","graphite","classic"].includes(options.design));
      await page.evaluate(id=>{
        for (const user of ["sim","sim-member"]) localStorage.setItem("alarmmesh:theme:v1:"+user,id);
      },options.design);
    }
    if(options.text) await page.addStyleTag({content:`html{font-size:${Number(options.text)}%}body{font-size:1rem}`});
    if(options.sidebar) await page.addStyleTag({content:`body{margin-left:${Number(options.sidebar)}px}`});
    // Before any synthetic navigation, simulate the space reserved by the HA host.
    const startup=options.startup && width < 700;
    if(startup) await page.addStyleTag({content:"body{padding-top:36px}alarmmesh-panel{--safe-bottom:30px}"});
    await page.evaluate(setup,{lang,dark:theme==="dark",mdi,haPalette:options.palette==="ha",snapshots:{usual:household(lang),large:household(lang,90),empty:household(lang,0),small:household(lang,3)}});
    await page.locator("alarmmesh-panel main").waitFor();
    if(options["mobile-cleanup"] || options["practice-guide"] || options.review23) {
      const exercise = options.review23 ? require("./check-review.cjs") : options["practice-guide"] ? require("./check-practice-guide.cjs") : require("./check-mobile-cleanup.cjs");
      await exercise(page,out,key,width,row=>{
        checks.push({key,...row});
        if(!row.ok){console.log(key,row);failures.push({key,...row});}
      });
      assert.deepEqual(errors,[]);
      return;
    }
    if(options.guided19){
      const host=page.locator("alarmmesh-panel");
      const screenshot=async(selector,name)=>{
        const element=host.locator(selector).first();
        await element.waitFor();
        const ok=await element.evaluate(n=>n.scrollWidth<=n.clientWidth+2&&n.getBoundingClientRect().right<=innerWidth+2);
        assert.ok(ok,key+" "+name+" overflow");
        if(["layout","migration"].includes(name)){
          await element.evaluate(n=>{n.scrollIntoView({block:"start"});n.closest("main").scrollTop-=10;});
          await page.waitForTimeout(100);
          await page.screenshot({path:path.join(out,key+"-"+name+".png")});
        }else await element.screenshot({path:path.join(out,key+"-"+name+".png")});
        checks.push({key,name,ok});
      };
      await page.evaluate(()=>{
        const data=structuredClone(snapshots.usual);
        data.automation.recipients.push({service:"mobile_app_sim",name:"Nova · iPhone"});
        data.automation.phone_metadata.mobile_app_sim={identity:"d".repeat(64),origin:"metadata",platform:"ios"};
        send(data);panel.go("settings");
      });
      const layout=host.locator(".home-layout19");
      await layout.locator("summary").click();
      await layout.locator("select").nth(0).selectOption("wide");
      await layout.locator("select").nth(1).selectOption("check");
      assert.deepEqual(await host.evaluate(n=>[n.roomPreferences().density,n.taskList()[0][0]]),["wide","check"]);
      await screenshot(".home-layout19","layout");
      const guide=host.locator(".replace19");
      await guide.locator("summary").click();
      await guide.locator("select[name=old]").selectOption("mobile_app_steven");
      await guide.locator("select[name=next]").selectOption("mobile_app_sim");
      const first=guide.locator(".step19").first();
      await first.locator("input").check();
      assert.equal(await first.locator("button").isEnabled(),true);
      await screenshot(".replace19","migration");
      // A mock acknowledgement is the only allowed write in this isolated page.
      await page.evaluate(()=>{
        window.beforeWrite=hass.callWS;window.saves=[];
        hass.callWS=async m=>{
          if(m.type!=="alarmmesh/settings")return beforeWrite(m);
          window.saves.push(m);return {revision:1};
        };
      });
      await first.locator("button").click();
      const saved=await page.evaluate(()=>{hass.callWS=beforeWrite;return saves;});
      assert.equal(saved.length,1);assert.equal(saved[0].confirmed,true);
      assert.equal(saved[0].notifications.recipients[0].service,"mobile_app_sim");
      assert.equal(saved[0].notifications.recipients[0].profile.identity,"d".repeat(64));
      await page.evaluate(()=>{
        const d=structuredClone(snapshots.usual);
        const nl=hass.language==="nl";
        d.climate={rules:[],revision:1,sensors:["a","b"].map((id,i)=>({
          metric:"co2",source:id,entity:"sensor.indoor_"+id,unit:"ppm",value:i?710:630,
          area:nl?(i?"Slaapkamer":"Woonkamer"):(i?"Bedroom":"Living room"),area_id:id,name:"CO₂",status:"current"
        }))};
        send(d);panel.go("overview");
        const original=hass.callWS;window.resetWS=()=>hass.callWS=original;
        hass.callWS=async m=>{
          if(m.type!=="alarmmesh/climate_history")return original(m);
          const end=Date.now(),start=end-m.hours*3600000,lo=m.source==="a"?550:630;
          return {metric:"co2",status:"ok",start,end,points:Array.from({length:48},(_,i)=>[start+i*(end-start)/48,lo+40+40*Math.sin(i),false]),minimum:lo,maximum:lo+80,average:lo+40,count:48,events:[],
            daily:[{date:"2026-12-29",minimum:lo,maximum:lo+80,average:lo+40,count:48}]};
        };
        panel.openDialog({kind:"trend",id:"a",entity:"sensor.indoor_a",metric:"co2",hours:24,cache:new Map()});
      });
      await host.locator('.trend-period button[value="720"]').click();
      await host.locator(".trend-body .review19 summary").click();
      await host.locator(".trend-body .review19 select").selectOption("b");
      await host.locator(".daily19 span").filter({hasText:"710"}).first().waitFor();
      await screenshot(".trend-body .review19","comparison");
      await page.evaluate(()=>{
        resetWS();panel.closeDialog();
        const d=activate(structuredClone(snapshots.usual),["water_leak"]);
        send(d);panel.linkedIncident="water-live";panel.go("incidents");
      });
      await host.locator(".evidence19 summary").first().click();
      await screenshot(".evidence19","report");
      assert.deepEqual(await page.evaluate(()=>window.writes),[]);
      await page.evaluate(()=>{panel.linkedIncident=null;send(snapshots.usual);panel.go("overview");});
      assert.deepEqual(errors,[]);
    }
    if(options.scale19){
      for(const size of [100,250,500]){
        const row=await page.evaluate(size=>{
          const d=structuredClone(window.snapshots.usual);
          d.climate={rules:[],revision:0,sensors:Array.from({length:size},(_,i)=>({
            metric:"temperature",source:"temp"+i,entity:"sensor.indoor_"+i,unit:"°C",value:18+i%7,
            area:"Room "+Math.floor(i/5),area_id:"room"+Math.floor(i/5),name:"Room temperature "+i,home_visible:true
          }))};
          const p=window.panel,root=p.shadowRoot;
          const start=performance.now();window.send(d);const first=performance.now()-start;
          const title=root.querySelector("main h1")||root.querySelector("main").firstElementChild;
          const heartbeat=structuredClone(d);
          const t=performance.now();window.send(heartbeat);const same=performance.now()-t;
          const update=structuredClone(d);update.climate.sensors[0].value=26;
          const u=performance.now();window.send(update);const elapsed=performance.now()-u;
          const stable=title.isConnected&&p.data.climate.sensors[0].value===26;
          const old=window.send;
          window.hass.connection.dispatchEvent(new Event("disconnected"));
          old(d);const stale=!p.data;
          window.hass.connection.dispatchEvent(new Event("ready"));
          window.send(update);
          return {size,first,same,elapsed,stable,stale,restored:p.data?.climate?.sensors.length===size,writes:window.writes.length};
        },size);
        console.log("scale19",JSON.stringify(row));
        assert.ok(row.stable&&row.stale&&row.restored&&!row.writes);
        checks.push({key,name:"scale "+size,...row,ok:true});
      }
      await page.evaluate(()=>window.send(window.snapshots.usual));
    }

    if (options.appearance) {
      await page.evaluate(display,"settings");
      const host=page.locator("alarmmesh-panel");
      const current=()=>host.getAttribute("data-am-theme");
      assert.equal(await current(),options.design||"aurora");
      await host.locator(".theme-picker > summary").click();
      const radios=host.locator(".theme-choice input");
      assert.equal(await radios.count(),4);
      const surfaces=new Set();
      for(const design of ["dune","graphite","classic","aurora"]) {
        await host.locator('.theme-sample[data-scheme="'+design+'"]').click();
        assert.equal(await current(),design);
        assert.equal(await host.locator(".theme-picker :checked").inputValue(),design);
        assert.equal(await page.evaluate(()=>localStorage.getItem("alarmmesh:theme:v1:sim")),design);
        surfaces.add(await host.locator(".shell").evaluate(el=>getComputedStyle(el).backgroundColor));
      }
      assert.equal(surfaces.size,4);
      await radios.first().focus();
      await page.keyboard.press("ArrowRight");
      assert.equal(await current(),"dune");
      await page.evaluate(()=>window.panel.render());
      assert.equal(await host.evaluate(el=>el.shadowRoot.activeElement?.value),"dune");
      await page.keyboard.press("ArrowLeft");
      assert.equal(await current(),"aurora");
      if (options.design) await host.locator('.theme-sample[data-scheme="'+options.design+'"]').click();
      checks.push({key,name:"theme preview, persistence, keyboard and focus after refresh",ok:true});
    }
    if(startup){
      const measure=()=>page.evaluate(async()=>{
        await new Promise(resolve=>requestAnimationFrame(resolve));
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        const nav=window.panel.shadowRoot.querySelector(".house-tabs");
        const box=nav.getBoundingClientRect();
        return {bottom:Math.round(box.bottom),top:Math.round(box.top),scrollY,
          gap:Math.round(box.bottom-nav.firstElementChild.getBoundingClientRect().bottom),
          target:nav.contains(window.panel.shadowRoot.elementFromPoint(box.width/2,box.top+25))};
      });
      const tabs=page.locator("alarmmesh-panel .house-tabs .nav-item");
      await tabs.first().waitFor();
      const initial=await measure();
      await tabs.nth(1).click();
      const next=await measure();
      await tabs.first().click();
      await page.evaluate(()=>document.body.style.paddingTop="0");
      const expanded=await measure();
      await page.mouse.move(0,0);
      const size=page.viewportSize();
      await page.setViewportSize({...size,height:size.height-180});
      const resized=await measure();
      await page.setViewportSize(size);
      await page.evaluate(()=>window.panel.style.setProperty("--safe-bottom","0px"));
      const ok=[initial,next,expanded,resized].every((r,i)=>r.target && r.scrollY===0 &&
        r.gap>=30 && Math.abs(r.bottom-size.height+(i===3?180:0))<=1) && initial.top===next.top;
      const row={key,name:"first paint, first tap, host inset and viewport resize",ok,initial,next,expanded,resized};
      checks.push(row);
      if(!ok){console.log(JSON.stringify(row));failures.push(row);}
    }
    for(const view of screens){
      assert.match(view,/^[a-z0-9_-]+$/i);
      try{
        const start=Date.now();
        await page.evaluate(display,view);
        const renderMs=Date.now()-start;
        if (options.appearance) {
          const tag = view === "family" ? "alarmmesh-household-card" :
            view === "phoneincident" ? "alarmmesh-phone-incident" : "alarmmesh-panel";
          const expected = options.design || "aurora";
          assert.equal(await page.locator(tag).getAttribute("data-am-theme"),expected);
          const tones = await page.locator(tag).evaluate(host=>{
            const root = host.shadowRoot || host;
            const target = root.querySelector("dialog[open]") || root.querySelector(".shell, .am-dash, main");
            const css = getComputedStyle(target);
            const surface = target.matches(".am-dash") ? "--am-surface" : target.matches("main") ? "--paper" : "--surface";
            const token = key => css.getPropertyValue(key).trim();
            return [token(surface),token("--mesh-surface")];
          });
          assert.ok(tones[0]);
          if (expected === "classic") assert.equal(tones[1],"");
          else assert.equal(tones[0],tones[1]);
        }
        if(!options.noshots)await page.screenshot({path:path.join(out,key+"-"+view+".png"),animations:"disabled"});
        const info={key,view,...await page.evaluate(inspect,{view,checkReach:options.reach}),renderMs};
        if(errors.length)throw Error(errors.splice(0).join(", "));
        if(options.verbose||info.overflow.length||info.unlabelled.length)console.log(JSON.stringify(info));
        if(options.strict&&["overflow","clipped","overlap","hidden","unlabelled","contrast"].some(name=>info[name].length))failures.push(info);
        results.push(info);
      }catch(error){failures.push({key,view,error:error.message});console.log(key,view,error.message.slice(0,400));}
    }
    if(options.checks){
      const exercise=require("./redesign-checks.cjs");
      for(const row of await exercise(page,display,options.perf,!before)){
        if(options.verbose||!row.ok)console.log(key,JSON.stringify(row));
        checks.push({key,...row});
        if(!row.ok)failures.push({key,...row});
      }
      if(errors.length)failures.push({key,error:errors.join(", ")});
    }
    assert.deepEqual(await page.evaluate(()=>window.writes),[]);
  }finally{await page.close();}
}

(async()=>{
  assert(fs.existsSync(path.join(source,"frontend/panel.js")), "Missing frontend. Extract the baseline tag under config/beta26/review/snapshot first.");
  const browser=options.webkit ? await webkit.launch({headless:true}) :
    await chromium.launch({executablePath:process.env.ALARMMESH_CHROMIUM||undefined,headless:true,args:["--disable-background-networking"]});
  try {
    for(const lang of langs)for(const theme of themes)for(const width of widths) {
      console.log(stage,lang,theme,width);
      await matrix(browser,lang,theme,width);
      const report=options.report||(options.screens||options.widths||options.langs||options.themes?"sample":"results");
      assert.match(report,/^[a-z0-9_-]+$/i);
      fs.writeFileSync(path.join(out,report+".json"),JSON.stringify({results,checks,failures},null,2));
    }
  }finally{await browser.close();}
  console.log(results.length+" measured screens",checks.length+" interaction checks",failures.length+" errors");
  if(failures.length)process.exitCode=1;
})().catch(err=>{console.error(err);process.exitCode=1;});
