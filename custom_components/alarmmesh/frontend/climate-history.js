import { el, button, icon } from "./ui.js?v=0.2.0-beta.23";

export const historyText = {
  nl: {
    pinRoom:"Favoriet", favouritesFirst:"Favorieten eerst", floorCompact:"Compact", floorTiles:"Kaarten",
    roomCollapse:"Verdieping inklappen", roomExpand:"Verdieping uitklappen", roomClimate:"Metingen in deze ruimte",
    technicalReadings:"Technische metingen", outdoorReadings:"Buitentemperatuur",
    trend:"Grafiek", dayTrend:"24 uur", weekTrend:"7 dagen", historyTitle:"Meetgeschiedenis",
    lowerStat:"Minimum", upperStat:"Maximum", meanStat:"Gemiddeld", sampleCount:"opgeslagen waarden",
    requestTimes:"Actieaanvragen", historyWaiting:"Metingen ophalen…", historyError:"De meetgeschiedenis kon niet worden geladen.",
    retryTrend:"Opnieuw proberen", historyDisabled:"Recorder is niet actief in Home Assistant.",
    historyEmpty:"Geen bruikbare metingen in deze periode. Controleer of Home Assistant de geschiedenis van deze sensor bewaart.",
    historyEvents:"Aanvragen uit het bewaarde logboek. Een aanvraag bevestigt geen uitvoering.",
    historyPartial:"De lijst is beperkt of onvolledig.", trendStart:"Actiegrens", trendReset:"Herstelgrens",
    trendGuide:"Sleep over de grafiek of gebruik de pijltjestoetsen.", trendHelp:"Het gemiddelde telt elke geldige opgeslagen waarde één keer. Onderbrekingen wijzen op onbruikbare waarden of meer dan twee uur tussen meetpunten. Stippellijnen tonen de huidige grenzen als er een regel is.",
    historyMore:"Meer metingen", noProtection:"Geen veiligheidsmelder gevolgd", trendPoint:"Meetpunt", trendLimit:"Hoe lees ik deze grafiek?",
    shortHumidity:"Vocht",trendOnly:"Alleen binnenklimaat", historyUnavailable:"Deze sensor is niet meer beschikbaar.", readingsHere:"Metingen per ruimte",
  },
  en: {
    pinRoom:"Favourite", favouritesFirst:"Favourites first", floorCompact:"Compact", floorTiles:"Cards",
    roomCollapse:"Collapse floor", roomExpand:"Expand floor", roomClimate:"Readings in this room",
    technicalReadings:"Technical readings", outdoorReadings:"Outdoor temperature",
    trend:"Chart", dayTrend:"24 hours", weekTrend:"7 days", historyTitle:"Reading history",
    lowerStat:"Minimum", upperStat:"Maximum", meanStat:"Average", sampleCount:"recorded values",
    requestTimes:"Action requests", historyWaiting:"Loading readings…", historyError:"Could not load reading history.",
    retryTrend:"Try again", historyDisabled:"Recorder is not running in Home Assistant.",
    historyEmpty:"No usable readings for this period. Check whether Home Assistant records this sensor.",
    historyEvents:"Requests from the retained log. A request does not confirm execution.",
    historyPartial:"The list is limited or incomplete.", trendStart:"Trigger", trendReset:"Recovery",
    trendGuide:"Drag across the chart or use the arrow keys.", trendHelp:"The average counts each valid recorded value once. Gaps indicate invalid readings or more than two hours between records. Dashed lines show current thresholds when a rule exists.",
    historyMore:"More readings", noProtection:"No safety detector monitored", trendPoint:"Reading", trendLimit:"How do I read this chart?",
    shortHumidity:"Humidity",trendOnly:"Indoor climate only", historyUnavailable:"This sensor is no longer available.", readingsHere:"Readings by room",
  },
};

const typeOf = s => s.metric || "co2";
const labelOf = (t,s) => t["activity_"+typeOf(s)] || s.name;
const unitOf = s => s.unit ?? "ppm";
const locale = panel => panel._hass.language==="nl" ? "nl-BE" : "en-GB";
const numbers=new Map(), collators=new Map();
for(const lang of ["nl-BE","en-GB"]) {
  numbers.set(lang,new Intl.NumberFormat(lang,{maximumSignificantDigits:6,useGrouping:false}));
  collators.set(lang,new Intl.Collator(lang,{numeric:true}));
}
const number = (panel,n) => numbers.get(locale(panel)).format(n);

export function openTrend(panel,s) {
  panel.openDialog({kind:"trend",id:s.source,entity:s.entity,metric:typeOf(s),hours:24,cache:new Map()});
}

// Remove repeated area/measurement words only in room-scoped headings.
// Keep the original name and entity ID available for search and inspection.
export function roomLabels(t, sensors, compact=false) {
  const labels=new Map(), buckets=new Map();
  for(const s of sensors) {
    const key=typeOf(s), area=s.area?.trim() || "";
    const metric=key==="humidity"?t.shortHumidity:labelOf(t,s);
    let name=(s.name || "").trim();
    if(area && name.toLowerCase().startsWith(area.toLowerCase()) &&
      !/^[\p{L}\d]/u.test(name.slice(area.length))) name=name.slice(area.length);
    name=name.replace(/^[\s·:_-]+|[\s·:_-]+$/g,"").replace(/_/g," ");
    let label=metric;
    if(key==="temperature" || key==="temperature_f") {
      const stem=name.replace(/(?:temperatuur|temperature|temp\.?)$/i,"").trim();
      label=/^ruimte$/i.test(stem)?t.homeInside:stem || metric;
    } else if(key==="humidity") {
      const stem=name.replace(/(?:lucht|ruimte|relative\s*)?(?:vochtigheid|humidity|vocht)$/i,"").trim();
      label=stem?stem+" · "+metric:metric;
    } else if(name && !compact) {
      label=name.toLowerCase().includes(metric.toLowerCase())?name:name+" · "+metric;
    }
    const group=label.toLowerCase();
    if(!buckets.has(group)) buckets.set(group,[]);
    buckets.get(group).push(s);
    labels.set(s.source,label);
  }
  for(const duplicates of buckets.values()) {
    if(duplicates.length<2) continue;
    // Identical friendly names are common on multi-channel HVAC devices.
    const options=duplicates.map(s=>{
      const id=(s.entity || "").toLowerCase().split(/[._-]/);
      if(id.some(x=>["buiten","outdoor","outside"].includes(x))) return t.homeOutside;
      if(id.some(x=>["ruimte","binnen","room","indoor","inside"].includes(x))) return t.homeInside;
      return "";
    });
    const distinct=options.every(Boolean) && new Set(options).size===options.length;
    duplicates.forEach((s,i)=>labels.set(s.source,labels.get(s.source)+(distinct?" · "+options[i]:" "+(i+1))));
  }
  return labels;
}

// Only ordinary numeric changes can reuse the current DOM. A new sensor,
// missing reading, action, alarm, rule or metadata change needs a full render.
export function patchReadings(panel,next) {
  const prior=panel.data;
  if(!prior || !next.available || prior!==panel.lastRenderedData || (panel.detail && !["homeCheck","route","coDrill"].includes(panel.detail.kind)) ||
     !["overview","activity","rooms","settings","groups","phones"].includes(panel.page) || panel.hasLiveAlarm(next)) return false;
  const before=prior.climate?.sensors, after=next.climate?.sensors;
  if(!before?.length || before.length!==after?.length) return false;
  const remainder=data=>JSON.stringify({...data,climate:{...data.climate,sensors:undefined}});
  if(remainder(prior)!==remainder(next)) return false;
  const changed=new Map();
  for(let i=0;i<after.length;i++){
    const a=before[i], b=after[i];
    // Fast equality for flat samples. Nested metadata always receives a structural check.
    if(a===b||Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>
      Object.hasOwn(b,k)&&(a[k]===b[k]||typeof a[k]==="object"&&JSON.stringify(a[k])===JSON.stringify(b[k]))))continue;
    if(!Number.isFinite(a.value) || !Number.isFinite(b.value) ||
       JSON.stringify({...a,value:b.value})!==JSON.stringify(b) ||
       (["overview","rooms"].includes(panel.page) && b.home_visible!==false && category(b)==="outside") || !b.source) return false;
    changed.set(b.source,b);
  }
  if(!changed.size || next.climate.rules.some(row=>changed.has(row.rule.source))) return false;
  if(["overview","rooms"].includes(panel.page)) {
    for(const node of panel.shadowRoot.querySelectorAll("main .room-metric")) {
      const reading=changed.get(node.dataset.sticky.slice("trend-".length));
      if(reading) updateMetric(panel,node,reading);
    }
  }
  return true;
}

export function displayPrefs(panel) {
  const key="alarmmesh.display."+JSON.stringify([panel._hass?.user?.id,panel.data?.entry_id]);
  if(panel.displayKey!==key) {
    panel.displayKey=key;
    panel.layoutSync=false;panel.layoutSaving=false;panel.layoutRevision=0;
    panel.layoutNotice="";panel.layoutRoom=null;
    panel.displayPreferences={};
    try {
      const saved=JSON.parse(localStorage.getItem(key));
      if(saved && typeof saved==="object") panel.displayPreferences=saved;
    } catch { /* Storage is optional. */ }
  }
  return panel.displayPreferences;
}

// Changes observed during this panel session, never history requests or predictions.
export function observeMetrics(panel,data,now=Date.now()) {
  const recent=panel.recentReadings ||= new Map(), current=new Set();
  for(const s of data.available && data.climate?.sensors || []) {
    if(!Number.isFinite(s.value) || !s.source || s.home_visible===false) continue;
    current.add(s.source);
    const signature=[s.entity,typeOf(s),unitOf(s)].join("|");
    let series=recent.get(s.source);
    if(series?.signature!==signature || now-series.last>900000) {
      series={signature,last:now,points:[]};
      recent.set(s.source,series);
    }
    const last=series.points.at(-1);
    if(last?.value===s.value) continue;
    series.last=now;
    series.points=series.points.filter(p=>now-p.at<=900000).slice(-11);
    series.points.push({at:now,value:s.value});
  }
  for(const key of recent.keys()) if(!current.has(key)) recent.delete(key);
}

export function direction(panel,s) {
  const points=panel.recentReadings?.get(s.source)?.points;
  if(!points || points.length<3 || points.at(-1).value!==s.value) return "";
  const [a,b,c]=points.slice(-3);
  if(c.at-a.at<60000) return "";
  return a.value<b.value && b.value<c.value?"↗":a.value>b.value && b.value>c.value?"↘":"";
}

function updateMetric(panel,control,s) {
  const {t}=panel;
  const title=typeOf(s)==="humidity"?t.shortHumidity:labelOf(t,s);
  const unavailable=({stale:t.climateStale,unknown:t.climateUnknown,invalid:t.climateInvalidReading,unavailable:t.climateAsleep})[s.status] || t.climateMissing;
  control.querySelector("strong").textContent=s.value==null?unavailable:number(panel,s.value)+" "+unitOf(s);
  const parts=Array.from(control.querySelectorAll("small,strong"),n=>n.textContent);
  const arrow=direction(panel,s);
  const trend=control.querySelector(".live-direction");
  if(trend) {
    trend.textContent=arrow;
    const nl=panel._hass.language?.startsWith("nl");
    trend.title=arrow==="↗"?(nl?"Laatste drie wijzigingen stijgen":"Last three changes rising"):arrow?(nl?"Laatste drie wijzigingen dalen":"Last three changes falling"):"";
    if(arrow) parts.push(trend.title);
  }
  control.setAttribute("aria-label",[...parts,s.name,s.entity,title,t.trendPoint,t.trend].join(" · "));
}

export function trendButton(panel,s,compact=false,row=null,caption=null) {
  const {t}=panel;
  const title=compact && typeOf(s)==="humidity"?t.shortHumidity:labelOf(t,s);
  const control=button(compact?"":t.trend,()=>openTrend(panel,s),compact?"room-metric":"button open-chart");
  control.dataset.sticky=(compact?"trend-":"card-trend-")+s.source;
  control.title=[s.name,s.entity].filter(Boolean).join(" · ");
  if(compact) {
    const alias=displayPrefs(panel).names?.[s.source];
    const value=el("span",undefined,"metric-live");
    value.append(el("strong"),el("span","","live-direction"));
    control.append(el("small",alias || caption || title),value);
    const changed=row && (row.rule.metric!==typeOf(s) || row.unit && row.unit!==unitOf(s));
    if(changed || row?.active || row?.pending) control.append(el("small",changed?t.climateNewUnit:row.active?t.climateAbove:t.climateWaiting));
    control.dataset.attention=String(Boolean(changed || row?.active || row?.pending || s.value==null));
    updateMetric(panel,control,s);
  } else control.prepend(icon("chart-line"));
  return control;
}

// Presentation only. Never infer the use of a sensor from the measured value.
// Strip the room name before classifying a reading (e.g. a room called "Outside").
function category(s) {
  if(!["temperature","temperature_f"].includes(typeOf(s))) return "normal";
  const words=[s.name,s.entity?.replace(/^sensor\./,"")].map((v,index)=>{
    const prefix=index?s.area_id:s.area;
    const clean=x=>(x||"").toLowerCase().replace(/[_./-]+/g," ").trim();
    const text=clean(v), area=clean(prefix);
    return area && (text===area || text.startsWith(area+" ")) ? text.slice(area.length).trim() : text;
  }).join(" ");
  if(/\b(setpoint|set point|aanvoer|retour|boiler|supply water|return water|flow temp|ch flow|ch return|leiding)(temperatuur)?\b/.test(words)) return "plant";
  if(/\b(outdoor|outside|buiten)(temp(eratuur|erature)?)?\b/.test(words) &&
      !/\b(binnen|indoor|inside)(temp(eratuur|erature)?)?\b/.test(words)) return "outside";
  return "normal";
}

export function priority(s,rules) {
  const row=rules.get(s.source);
  return Boolean(row && (row.active || row.pending || row.rule.metric!==typeOf(s) ||
    (row.unit && row.unit!==unitOf(s))));
}

export function outdoorMetrics(panel,groups,rules) {
  const pinned=new Set(displayPrefs(panel).favorites || []);
  const sensors=[];
  for(const group of groups) for(const room of group.rooms.values()){
    const indoors=[];
    for(const s of room.metrics || []) {
      if(category(s)!=="outside" || priority(s,rules) || pinned.has(s.source)) indoors.push(s);
      else sensors.push({s,room,group});
    }
    if(room.metrics) room.metrics=indoors;
  }
  if(!sensors.length) return null;
  const {t}=panel;
  const box=el("details",undefined,"outside-readings");
  const head=el("summary"), strip=el("div",undefined,"metric-strip");
  head.dataset.sticky="outside-readings";
  const units=new Map();
  let missed=0;
  for(const {s,room,group} of sensors) {
    if(s.value==null) missed++;
    else {
      const unit=unitOf(s), range=units.get(unit) || [s.value,s.value];
      units.set(unit,[Math.min(range[0],s.value),Math.max(range[1],s.value)]);
    }
    const label=[group.floor?.name,room.name].filter(Boolean).join(" · ");
    const control=trendButton(panel,s,true,rules.get(s.source),label);
    strip.append(control);
  }
  head.append(icon("weather-partly-cloudy"),el("span",t.outdoorReadings));
  for(const [unit,[lo,hi]] of units) head.append(el("strong",(lo===hi?number(panel,lo):number(panel,lo)+"–"+number(panel,hi))+" "+unit));
  if(missed) head.append(el("small",t.climateMissing+" · "+missed,"warning-text"));
  head.append(icon("chevron-down"));
  box.append(head,strip);
  return box;
}

export function roomMetrics(panel,room,rules) {
  const {t}=panel, wrap=el("div",undefined,"room-metrics");
  const order={temperature:1,temperature_f:1,humidity:2,co2:3};
  const prefs=displayPrefs(panel);
  const stars=new Set(prefs.favorites || []), custom=new Map((prefs.order || []).map((key,i)=>[key,i]));
  const rank=s=>priority(s,rules)?-5000:stars.has(s.source)?-3000+(custom.get(s.source)??1000):
    custom.has(s.source)?-1000+custom.get(s.source):category(s)==="plant"?6:
    typeOf(s).replace(/_f$/,"")===prefs.first?0.5:(order[typeOf(s)] || 4);
  const sorted=room.metrics.toSorted((a,b)=>rank(a)-rank(b)||Number(a.value==null)-Number(b.value==null)||
    (a.name || "").localeCompare(b.name || ""));
  const labels=roomLabels(t,room.allMetrics || sorted,true);
  const primary=el("div",undefined,"metric-strip"), others=[];
  const selected=new Set();

  const metricButton=(s,short=false)=>{
    const k=typeOf(s),label=labels.get(s.source);
    const caption=short && /^temperature/.test(k) && /^(room|indoor|inside|binnen|ruimte)$/i.test(label)?t.homeInside:label;
    const b=trendButton(panel,s,true,rules.get(s.source),caption);
    if(short && !prefs.names?.[s.source] && s.value!=null && (caption===t.shortHumidity || caption===t.homeInside || caption===t.climateTemp || caption==="CO₂"))
      b.classList.add("simple-value");
    if(stars.has(s.source)) b.append(icon("star"));
    b.dataset.metric=k;
    if(short) b.prepend(icon(k==="humidity"?"water-percent":k==="co2"?"molecule-co2":
      /^temperature/.test(k)?"thermometer":"air-filter"));
    return b;
  };
  for(const s of sorted) {
    const key=typeOf(s).replace(/_f$/,"");
    if(!priority(s,rules) && !stars.has(s.source) && (primary.childElementCount>=3 ||
      (!custom.has(s.source) && ((selected.has(key)&&sorted.length>3)||category(s)==="plant")))) {
      others.push(s); continue;
    }
    selected.add(key);
    primary.append(metricButton(s,true));
  }
  if(primary.childElementCount) wrap.append(primary);
  if(others.length){
    const extra=el("details",undefined,"extra-metrics");
    const list=el("div",undefined,"metric-strip");
    const technical=others.every(s=>category(s)==="plant");
    const summary=el("summary",(technical?t.technicalReadings:t.historyMore)+" (+"+others.length+")");

    const missing=others.filter(s=>s.value==null).length;
    if(missing) summary.append(el("small",t.climateMissing+" · "+missing,"warning-text"));
    extra.dataset.area=room.id || "";
    summary.dataset.sticky="more-metrics-"+extra.dataset.area;
    extra.ontoggle=()=>{
      if(!extra.open || list.childElementCount || !panel.data) return;
      const latest=new Map(panel.data.climate.sensors.map(s=>[s.source,s]));
      const compare=collators.get(locale(panel)).compare;
      others.sort((a,b)=>(custom.get(a.source)??Infinity)-(custom.get(b.source)??Infinity) || Number(b.value==null)-Number(a.value==null) || compare(a.name || "",b.name || ""));
      list.append(...others.map(s=>metricButton(latest.get(s.source) || s)));
    };
    extra.append(summary,list);
    wrap.append(extra);
  }
  return wrap;
}

function svgNode(tag,attrs) {
  const node=document.createElementNS("http://www.w3.org/2000/svg",tag);
  for(const [name,value] of Object.entries(attrs)) node.setAttribute(name,String(value));
  return node;
}

export function miniHistory(panel,s) {
  const t=panel.t, result=el("div",undefined,"mini-history");
  const control=button(t.dayTrend,async()=>{
    if(control.disabled || !panel.data)return;
    if(result.querySelector("svg")){result.hidden=!result.hidden;control.setAttribute("aria-expanded",String(!result.hidden));return;}
    const generation=panel.generation, unit=unitOf(s);
    control.disabled=true;result.textContent=t.historyWaiting;
    let data;
    try{data=await panel._hass.callWS({type:"alarmmesh/climate_history",hours:24,source:s.source});}
    catch {data={status:"error"};}
    const current=panel.data?.climate?.sensors.find(x=>x.source===s.source);
    if(!result.isConnected || generation!==panel.generation || !current || current.entity!==s.entity || typeOf(current)!==typeOf(s) || unitOf(current)!==unit)return;
    control.disabled=false;
    if(data?.status!=="ok" || data.metric!==typeOf(s)) {
      result.textContent=data?.status==="disabled"?t.historyDisabled:t.historyError;return;
    }
    const {points,minimum,maximum,start,end}=data;
    if(!points.length || end<=start){result.textContent=t.historyEmpty;return;}
    const svg=svgNode("svg",{viewBox:"0 0 240 46",preserveAspectRatio:"none","aria-hidden":true});
    let path="";
    for(const [i,[at,v,gap]] of points.entries()) {
      const x=2+236*(at-start)/(end-start),y=maximum===minimum?23:43-40*(v-minimum)/(maximum-minimum);
      const split=i===0 || gap || at-points[i-1][0]>7200000;
      path+=(split?"M":"L")+x+" "+y+(split?"l0.2 0":"");
    }
    svg.append(svgNode("path",{d:path,class:"trend-trace",pathLength:1,stroke:"currentColor","stroke-width":2,"stroke-linecap":"round",fill:"none"}));
    result.replaceChildren(svg,el("small",t.dayTrend+" · "+t.lowerStat+" "+number(panel,minimum)+" · "+t.upperStat+" "+number(panel,maximum)+" "+unit));
    control.setAttribute("aria-expanded","true");

  },"button mini-load");
  control.setAttribute("aria-expanded","false");
  control.setAttribute("aria-label",t.dayTrend+" · "+s.name);
  result.setAttribute("role","status");
  return {control,result};
}

function drawTrend(panel,parent,s,data,detail,stamp) {
  const {t}=panel, {points,minimum,maximum,average,start,end,events}=data;
  const unit=unitOf(s);
  const value=n=>number(panel,n)+" "+unit;
  const stats=el("div",undefined,"trend-stats");
  for(const [key,n] of [[t.lowerStat,minimum],[t.meanStat,average],[t.upperStat,maximum]]) {
    const item=el("div");
    item.append(el("small",key),el("strong",value(key===t.meanStat?Number(n.toFixed(Math.abs(n)<1?3:1)):n)));
    stats.append(item);
  }
  const row=panel.data.climate.rules.find(r=>r.rule.source===s.source);
  const limits=[];
  if(row && row.rule.metric===typeOf(s) && (!row.unit || row.unit===unit)) {
    const {direction,high,low}=row.rule;
    limits.push([t.trendStart,direction==="below"?low:high,"trigger"],[t.trendReset,direction==="below"?high:low,"recover"]);
  }
  const low=Math.min(minimum,...limits.map(l=>l[1])),high=Math.max(maximum,...limits.map(l=>l[1]));
  const x=at=>600*(at-start)/(end-start);
  const y=v=>low===high?100:178-156*(v-low)/(high-low);
  const box=el("div",undefined,"trend-plot");
  const svg=svgNode("svg",{viewBox:"0 0 600 210",preserveAspectRatio:"none","aria-hidden":true});
  for(const h of [22,61,100,139,178]) svg.append(svgNode("line",{x1:0,x2:600,y1:h,y2:h,class:"grid"}));
  for(const [,n,cls] of limits) svg.append(svgNode("line",{x1:0,x2:600,y1:y(n),y2:y(n),class:cls}));
  for(const e of events) svg.append(svgNode("path",{d:"M"+x(e.at)+" 192l7 7-7 7-7-7Z",class:"request"}));
  let path="";
  points.forEach(([at,n,gap],i)=>{
    const split=gap || !i || at-points[i-1][0]>7200000;
    path+=(split?"M":"L")+x(at)+" "+y(n)+" ";
    if(split || i===points.length-1) svg.append(svgNode("circle",{cx:x(at),cy:y(n),r:3,class:"sample"}));
  });
  const cursor=svgNode("line",{y1:0,y2:188,class:"cursor"});
  const dot=svgNode("circle",{r:6,class:"sample"});
  svg.append(svgNode("path",{d:path,class:"series trend-trace",pathLength:1}),cursor,dot);
  const readout=el("output",undefined,"trend-selection");
  const slider=el("input",undefined,"trend-slider");
  slider.type="range";slider.min="0";slider.max=String(points.length-1);slider.step="1";
  slider.setAttribute("aria-label",t.trendPoint);
  function select(index) {
    const [at,n]=points[index];
    detail.index=index;
    slider.value=String(index);
    readout.textContent=stamp(at)+" · "+value(n);
    slider.setAttribute("aria-valuetext",readout.textContent);
    cursor.setAttribute("x1",x(at));cursor.setAttribute("x2",x(at));
    dot.setAttribute("cx",x(at));dot.setAttribute("cy",y(n));
  }
  slider.oninput=()=>select(Number(slider.value));
  function seek(e) {
    const rect=box.getBoundingClientRect();
    const at=start+(end-start)*(e.clientX-rect.left)/rect.width;
    let best=0;
    for(let i=1;i<points.length;i++) if(Math.abs(points[i][0]-at)<Math.abs(points[best][0]-at)) best=i;
    select(best);
  }
  box.onpointerdown=e=>{box.setPointerCapture(e.pointerId);slider.focus({preventScroll:true});seek(e);};
  box.onpointermove=e=>{if(e.pointerType==="mouse" || box.hasPointerCapture(e.pointerId)) seek(e);};
  select(Math.min(detail.index??points.length-1,points.length-1));
  box.append(svg,slider);
  const axis=el("div",undefined,"trend-axis");
  for(const at of [start,(start+end)/2,end]) axis.append(el("span",stamp(at,true)));
  const plot=el("div",undefined,"trend-area");
  const scale=el("div",undefined,"trend-scale");
  for(const n of high===low?[low]:[high,(high+low)/2,low]) scale.append(el("span",number(panel,n)));
  plot.append(scale,box);
  parent.append(stats,readout,plot,axis);
  const legend=el("div",undefined,"trend-legend");
  for(const [label,n,cls] of limits) legend.append(el("span",label+" "+value(n),cls));
  if(events.length) legend.append(el("span",t.requestTimes+" ("+events.length+")","request"));
  if(legend.childNodes.length) parent.append(legend);
  parent.append(el("small",data.count+" "+t.sampleCount+" · "+t.trendGuide,"muted"));
  const info=el("details",undefined,"trend-explanation");
  info.append(el("summary",t.trendLimit),el("small",t.trendHelp));
  info.open=Boolean(detail.helpOpen);
  info.ontoggle=()=>{if(info.isConnected) detail.helpOpen=info.open;};
  parent.append(info);
}

export function trendDialog(panel,dialog,detail,openReading) {
  const {t}=panel;
  const s=panel.data?.climate?.sensors.find(s=>s.source===detail.id && typeOf(s)===detail.metric && s.entity===detail.entity);
  if(!s){dialog.append(el("p",t.historyUnavailable));return;}
  const signature=()=>{
    const climate=panel.data?.climate;
    const sensor=climate?.sensors.find(item=>item.source===detail.id);
    const rule=climate?.rules.find(item=>item.rule.source===detail.id);
    return JSON.stringify([sensor?.area,sensor?.floor?.name,sensor?.name,sensor?.entity,sensor?.unit,sensor?.metric,rule?.rule,rule?.unit]);
  };
  const initial=signature();
  detail.stillCurrent=()=>initial===signature();
  const heading=el("div",undefined,"trend-heading");
  heading.append(el("small",[...new Set([s.floor?.name,s.area,s.name].filter(Boolean))].join(" · ")),el("h2",labelOf(t,s)+" · "+t.historyTitle));
  const periods=el("div",undefined,"trend-period");
  const body=el("div",undefined,"trend-body");
  body.setAttribute("aria-live","polite");
  const tools=el("div",undefined,"trend-actions");
  const rule=panel.data.climate.rules.find(item=>item.rule.source===s.source);
  const edit=button(rule?t.climateEdit:t.climateSetup,()=>openReading(panel,s.source));
  edit.classList.add("trend-rule");
  tools.append(edit);
  if(rule) tools.append(button(t.climatePreview,()=>openReading(panel,s.source,true),"button trend-practice"));
  const reload=button(t.cxReload,()=>{
    detail.cache.clear();delete detail.index;load(detail.hours);
  },"button trend-reload");
  reload.prepend(icon("refresh"));
  tools.append(reload);
  dialog.append(heading,periods,tools,body);
  const zone=panel._hass.config?.time_zone;
  function show(data) {
    reload.disabled=false;
    body.replaceChildren();
    const stamp=(at,short=false)=>new Date(at).toLocaleString(locale(panel),{
      timeZone:zone,...(!short || detail.hours!==24?{day:"numeric",month:"short"}:{}),
      ...(!short || detail.hours===24?{hour:"2-digit",minute:"2-digit"}:{})
    });
    if(data.status==="disabled") body.append(el("p",t.historyDisabled,"notice"));
    else if(data.status!=="ok" || data.metric!==detail.metric) {
      body.append(el("p",t.historyError,"notice"),button(t.retryTrend,()=>{detail.cache.delete(detail.hours);load(detail.hours);}));
    } else if(!data.points.length) body.append(el("p",t.historyEmpty,"notice"));
    else {
      drawTrend(panel,body,s,data,detail,stamp);
      compareDays(panel,body,s,data,detail);
    }
    if(data.events) {
      const events=el("details",undefined,"trend-events");
      events.open=Boolean(detail.eventsOpen);
      events.ontoggle=()=>{if(events.isConnected) detail.eventsOpen=events.open;};
      events.append(el("summary",t.requestTimes+" ("+data.events.length+")"),el("small",t.historyEvents+(data.limited?" "+t.historyPartial:"")));
      for(const row of data.events.toReversed()){
        const event=el("div");
        event.append(el("strong",stamp(row.at)),el("span",panel.activityKind(row.kind)+" · "+panel.activityResult({...row,category:"climate"})));
        events.append(event);
      }
      body.append(events);
    }
  }
  function load(hours) {
    if(detail.hours!==hours) delete detail.index;
    detail.hours=hours;
    for(const b of periods.children) b.setAttribute("aria-pressed",String(Number(b.value)===hours));
    const cached=detail.cache.get(hours);
    if(cached?.data){show(cached.data);return;}
    reload.disabled=true;
    body.replaceChildren(el("p",t.historyWaiting,"muted"));
    const request=cached || {promise:panel._hass.callWS({type:"alarmmesh/climate_history",source:s.source,hours}).catch(()=>({status:"error"}))};
    detail.cache.set(hours,request);
    request.promise.then(data=>{
      request.data=data;
      if(panel.detail===detail && detail.hours===hours && body.isConnected && detail.cache.get(hours)===request) show(data);
    });
  }
  for(const [hours,label] of [[24,t.dayTrend],[168,t.weekTrend],[720,panel._hass.language?.startsWith("nl")?"30 dagen":"30 days"]]){
    const b=button(label,()=>load(hours),"button");
    b.value=String(hours);periods.append(b);
  }
  load(detail.hours);
}

function compareDays(panel,body,s,data,detail) {
  if(!data.daily?.length) return;
  const nl=panel._hass.language?.startsWith("nl");
  const box=el("details",undefined,"review19");
  const label=el("label",nl?"Vergelijk met":"Compare with");
  const select=el("select"), table=el("div"), note=el("small");
  const keyOf=item=>[item.area,item.name].filter(Boolean).join(" · ") || item.entity;
  const others=panel.data.climate.sensors.filter(item=>item.source!==s.source && typeOf(item)===typeOf(s) && unitOf(item)===unitOf(s));
  for(const item of [null,...others]){
    const option=el("option",item?keyOf(item):nl?"Alleen deze meting":"Only this reading");
    option.value=item?.source||"";select.append(option);
  }
  box.append(el("summary",nl?"Dagcijfers en kamers vergelijken":"Daily values and room comparison"));
  if(others.length){label.append(select);box.append(label);}
  box.append(el("small",nl?"Minimum · gemiddelde van de metingen · maximum. Geen waarde bij ontbrekende gegevens.":"Minimum · sample average · maximum. Missing readings are left blank."),note,table);
  note.setAttribute("role","status");
  function paint(other,result){
    table.replaceChildren();
    const days=new Map(data.daily.map(d=>[d.date,d]));
    const more=new Map((result?.daily||[]).map(d=>[d.date,d]));
    const line=d=>d?[d.minimum,d.average,d.maximum].map(n=>number(panel,n)).join(" · ")+" "+unitOf(s):"—";
    for(const date of [...new Set([...days.keys(),...more.keys()])].sort().reverse()){
      const row=el("div",undefined,"daily19");
      row.append(el("strong",new Date(date+"T12:00Z").toLocaleDateString(locale(panel),{timeZone:"UTC",day:"numeric",month:"short"})));
      for(const [item,day] of [[s,days.get(date)],[other,more.get(date)]]){
        if(!item)continue;
        const cell=el("span");if(other)cell.append(el("small",keyOf(item)));
        cell.append(el("span",line(day)));row.append(cell);
      }
      table.append(row);
    }
  }
  paint();
  let version=0;
  select.onchange=async()=>{
    const seq=++version, other=others.find(item=>item.source===select.value);
    paint();note.textContent="";
    if(!other)return;
    note.textContent=panel.t.historyWaiting;
    const result=await panel._hass.callWS({type:"alarmmesh/climate_history",source:other.source,hours:detail.hours}).catch(()=>null);
    if(seq!==version||panel.detail!==detail||!box.isConnected)return;
    const live=panel.data?.climate?.sensors.find(item=>item.source===other.source);
    if(!detail.stillCurrent()||!live||live.entity!==other.entity||unitOf(live)!==unitOf(s)||result?.status!=="ok"||result.metric!==detail.metric){note.textContent=panel.t.historyError;return;}
    note.textContent=result.daily?.length?"":panel.t.historyEmpty;
    paint(other,result);
  };
  body.append(box);
}
