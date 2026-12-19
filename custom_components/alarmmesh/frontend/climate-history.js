import { el, button, icon } from "./ui.js?v=0.2.0-beta.6";

export const historyText = {
  nl: {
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
const number = (panel,n) => n.toLocaleString(locale(panel),{maximumSignificantDigits:6,useGrouping:false});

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

export function trendButton(panel,s,compact=false,row=null,caption=null) {
  const {t}=panel;
  const title=compact && typeOf(s)==="humidity"?t.shortHumidity:labelOf(t,s);
  const control=button(compact?"":t.trend,()=>openTrend(panel,s),compact?"room-metric":"button open-chart");
  control.dataset.sticky=(compact?"trend-":"card-trend-")+s.source;
  control.title=[s.name,s.entity].filter(Boolean).join(" · ");
  if(compact) {
    const unavailable=({stale:t.climateStale,unknown:t.climateUnknown,invalid:t.climateInvalidReading,unavailable:t.climateAsleep})[s.status] || t.climateMissing;
    control.append(el("small",caption || title),
      el("strong",s.value==null?unavailable:number(panel,s.value)+" "+unitOf(s)));
    const changed=row && (row.rule.metric!==typeOf(s) || row.unit && row.unit!==unitOf(s));
    if(changed || row?.active) control.append(el("small",changed?t.climateNewUnit:t.climateAbove));
    control.dataset.attention=String(Boolean(changed || row?.active || s.value==null));
    control.setAttribute("aria-label",[...Array.from(control.children,n=>n.textContent),s.name,s.entity,title,t.trendPoint,t.trend].join(" · "));
  } else control.prepend(icon("chart-line"));
  return control;
}

export function roomMetrics(panel,room,rules) {
  const {t}=panel, wrap=el("div",undefined,"room-metrics");
  const order={temperature:1,temperature_f:1,humidity:2,co2:3};
  const rank=s=>rules.get(s.source)?.active?0:(order[typeOf(s)] || 4);
  const sorted=room.metrics.toSorted((a,b)=>rank(a)-rank(b)||a.name.localeCompare(b.name));
  const shown=Math.max(3,sorted.filter(s=>rules.get(s.source)?.active).length);
  const extra=el("details",undefined,"extra-metrics");
  const list=el("div",undefined,"metric-strip");
  const labels=roomLabels(t,room.allMetrics || sorted,true);
  const metricButton=s=>trendButton(panel,s,true,rules.get(s.source),labels.get(s.source));
  const primary=el("div",undefined,"metric-strip");
  primary.append(...sorted.slice(0,shown).map(metricButton));
  wrap.append(primary);
  if(sorted.length>shown){
    const summary=el("summary",t.historyMore+" (+"+(sorted.length-shown)+")");
    extra.dataset.area=room.id || "";
    summary.dataset.sticky="more-metrics-"+extra.dataset.area;
    extra.ontoggle=()=>{
      if(extra.open && !list.childElementCount) list.append(...sorted.slice(shown).map(metricButton));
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
  svg.append(svgNode("path",{d:path,class:"series"}),cursor,dot);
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
      timeZone:zone,...(!short || detail.hours===168?{day:"numeric",month:"short"}:{}),
      ...(!short || detail.hours===24?{hour:"2-digit",minute:"2-digit"}:{})
    });
    if(data.status==="disabled") body.append(el("p",t.historyDisabled,"notice"));
    else if(data.status!=="ok" || data.metric!==detail.metric) {
      body.append(el("p",t.historyError,"notice"),button(t.retryTrend,()=>{detail.cache.delete(detail.hours);load(detail.hours);}));
    } else if(!data.points.length) body.append(el("p",t.historyEmpty,"notice"));
    else drawTrend(panel,body,s,data,detail,stamp);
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
  for(const [hours,label] of [[24,t.dayTrend],[168,t.weekTrend]]){
    const b=button(label,()=>load(hours),"button");
    b.value=String(hours);periods.append(b);
  }
  load(detail.hours);
}
