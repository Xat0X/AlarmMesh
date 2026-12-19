import { el, icon, button } from "./ui.js?v=0.2.0-beta.4";

import { installTools, examples, equipmentEditor, deviceLines, feedback, interactive } from "./climate-tools.js?v=0.2.0-beta.4";

import { trendButton } from "./climate-history.js?v=0.2.0-beta.4";

export const climateText = {
  nl: {
    climateStatus:"Status", climateInvalidReading:"Controleer de meting en de eenheid", climateStale:"Geen nieuwe meting in 30 minuten", climateUnknown:"Nog geen geldige meting",
    activity_result_climate_low:"Onder de ingestelde grens",
    activity_result_climate_high:"Boven de ingestelde grens",
    climateAir:"Luchtkwaliteit",
    climateAsleep:"Niet beschikbaar",
    climateBattery:"Batterij",
    climateNothing:"Geen actie mogelijk",
    climateNoStart:"Geen geaccepteerde start. Het herstelscript wordt overgeslagen.",
    climateLogEnd:"De gebeurtenis sluit in het logboek.",
    climateNoAction:"Alleen een vermelding in het logboek. Geen berichten of opdrachten.",
    climateInRange:"De startgrens is niet overschreden.",
    climateWait:"De meting moet de hele wachttijd buiten de grens blijven.",
    climateSame:"Deze gebeurtenis is al geregistreerd. Er volgt geen tweede start.",
    climateEnd:"Bij herstel",
    climateTrigger:"Bij overschrijding",
    climateNow:"Nu",
    climateNewUnit:"De meetsoort of eenheid is veranderd. De regel is geblokkeerd. Verwijder de oude regel en controleer de nieuwe grenswaarden.",
    climateHumidity:"Luchtvochtigheid",
    climateTemp:"Temperatuur",
    climateMetric:"Meting",
    climateSearch:"Zoek ruimte of sensor",
    climateReadings:"Metingen",
    climateWatchCount:"Gevolgd",
    climateBelowError:"Kies een herstelgrens boven de startgrens.",
    climateAboveError:"Kies een herstelgrens onder de startgrens.",
    climateReset:"Herstelgrens",
    climateThreshold:"Grens",
    climateOrHigher:"of hoger",
    climateUnder:"Onder",
    climateOver:"Boven",
    climateDirection:"Start bij",
    climateAddSafety:"Kies Configureren voor ondersteunde melders, ook bij waterlekkage. Gebruik Eigen alarmingang alleen voor een ontbrekende melder.",
    climateAdd:"Kies een meting om te volgen. Je kunt later acties inschakelen.",
    climateShort:"Klimaat",
    climateSafety:"Veiligheidsmelders",
    climate:"Binnenklimaat", category_climate:"Binnenklimaat", activity_co2:"CO₂",
    activity_co2_phone:"CO₂ · Telefoon", activity_co2_script:"CO₂ · Ventilatie",
    activity_result_co2_high:"Boven de ingestelde CO₂-grens",
    climateHint:"Bekijk metingen per ruimte. Kies zelf wanneer je een bericht wilt of een script wilt starten.",
    climateOpen:"Bekijk metingen", climateSetup:"Regel instellen", climateEdit:"Wijzigen", climateSave:"Regel bewaren",
    climateAbout:"Klimaatmetingen staan los van veiligheidsalarmen. CO₂ is koolstofdioxide. CO is koolmonoxide. Klimaatregels sturen geen sirenes aan.",
    climateMode:"Alleen volgen", climateEnabled:"Acties aan", climateOff:"Automatische acties uit",
    climateOn:"Stuur berichten en voer gekozen scripts uit", climateMissing:"Geen recente meting",
    climateLost:"Sensor ontbreekt", climateAbove:"Grens overschreden", climateWaiting:"Wachttijd loopt",
    climateOutside:"Buiten het tijdvenster", climateWatch:"Volgt metingen", climateAllDay:"Hele dag",
    climatePaused:"Klimaatscripts zijn gepauzeerd tijdens een rook-, hitte-, gas- of CO-alarm.",
    climateExplain:"Hoe werkt Binnenklimaat?", climateBelow:"Herstel bij", climateOrLower:"of lager",
    climateWhen:"Wanneer",
    climateDuration:"Aaneengesloten minuten", climateFrom:"Vanaf", climateTo:"Tot", climateTime:"Lokale tijd van Home Assistant. Gelijke tijden gelden voor de hele dag.",
    climateThen:"Wat mag er gebeuren?", climateStart:"Startscript", climateRecovery:"Script bij herstel",
    climateNone:"Geen script", climatePhones:"Telefoons · gewone melding", climateNoPhone:"Geen telefoons beschikbaar",
    climateHelp:"Kies bestaande Home Assistant-scripts. Controleer wat ze doen. Een herstelscript loopt alleen na een geaccepteerde start en kan ook buiten het tijdvenster lopen.",
    climatePreview:"Stille oefening", climateQuiet:"Voorbeeld. Er wordt niets uitgevoerd of verstuurd.",
    climateStop:"Uitschakelen of verwijderen stopt geen apparatuur. Controleer die zelf.",
    climateConfirm:"Ik bevestig deze automatische acties", climateDelete:"Regel verwijderen",
    climateRemove:"Ja, regel verwijderen", climateUnused:"Nog geen regel", climateTargets:"Controleer deze doelen",
    climateNoSensor:"Er zijn nog geen geschikte metingen. Voeg een klimaatsensor met de juiste eenheid toe in Home Assistant.", climateSaveDisabled:"Acties uitzetten",
    climateAge:"Na 30 minuten zonder nieuwe gegevens vervalt de wachttijd. Een open gebeurtenis blijft staan tot een herstelmeting.",
    climate_invalid:"Controleer de grenzen, wachttijd en acties. Kies twee verschillende grenzen en bij acties een telefoon, apparaat of startscript.",
    climate_confirm:"Bevestig de acties vóór het bewaren.", climate_changed:"De instellingen zijn veranderd. Open de regel opnieuw.",
    climate_active:"Deze gebeurtenis loopt nog. Wacht op herstel of zet de acties uit.",
    climate_unavailable:"Controleer de meting, telefoons en gekozen bediening.",
    climate_storage:"Opslagfout. Automatische klimaatacties zijn onderbroken.", climateOk:"Home Assistant heeft de opdracht aanvaard. Uitvoering is niet bevestigd.",
  },
  en: {
    climateStatus:"Status", climateInvalidReading:"Check reading and unit", climateStale:"No new reading for 30 minutes", climateUnknown:"No valid reading yet",
    activity_result_climate_low:"Below the threshold",
    activity_result_climate_high:"Above the threshold",
    climateAir:"Air quality",
    climateAsleep:"Unavailable",
    climateBattery:"Battery",
    climateNothing:"No action possible",
    climateNoStart:"No accepted start. The recovery script is skipped.",
    climateLogEnd:"The logbook event closes.",
    climateNoAction:"Logbook only. No messages or commands.",
    climateInRange:"The trigger threshold has not been crossed.",
    climateWait:"The reading must stay beyond the threshold for the full duration.",
    climateSame:"This event is already recorded. There is no second start.",
    climateEnd:"On recovery",
    climateTrigger:"When triggered",
    climateNow:"Now",
    climateNewUnit:"The measurement or unit changed. The rule is blocked. Remove the old rule and review the new thresholds.",
    climateHumidity:"Humidity",
    climateTemp:"Temperature",
    climateMetric:"Reading",
    climateSearch:"Find a room or sensor",
    climateReadings:"Readings",
    climateWatchCount:"Monitored",
    climateBelowError:"Set recovery above the trigger threshold.",
    climateAboveError:"Set recovery below the trigger threshold.",
    climateReset:"Recovery threshold",
    climateThreshold:"Threshold",
    climateOrHigher:"or above",
    climateUnder:"Below",
    climateOver:"Above",
    climateDirection:"Trigger when",
    climateAddSafety:"Choose Configure for supported detectors, including water leaks. Use Add custom alarm input only for an unlisted detector.",
    climateAdd:"Choose a reading to monitor. You can enable actions later.",
    climateShort:"Climate",
    climateSafety:"Safety detectors",
    climate:"Indoor climate", category_climate:"Indoor climate", activity_co2:"CO₂",
    activity_co2_phone:"CO₂ · Phone", activity_co2_script:"CO₂ · Ventilation",
    activity_result_co2_high:"CO₂ above the configured threshold",
    climateHint:"View readings by room. Choose when to get a message or start a script.",
    climateOpen:"View readings", climateSetup:"Set up rule", climateEdit:"Edit", climateSave:"Save rule",
    climateAbout:"Indoor climate is separate from safety alarms. CO₂ is carbon dioxide. CO is carbon monoxide. Climate rules never trigger sirens.",
    climateMode:"Monitor only", climateEnabled:"Actions on", climateOff:"Automatic actions off",
    climateOn:"Send messages and run selected scripts", climateMissing:"No recent reading",
    climateLost:"Missing sensor", climateAbove:"Threshold exceeded", climateWaiting:"Waiting for sustained reading",
    climateOutside:"Outside schedule", climateWatch:"Monitoring", climateAllDay:"All day",
    climatePaused:"Climate scripts are paused during smoke, heat, gas or CO alarms.",
    climateExplain:"How does indoor climate work?", climateBelow:"Recover at", climateOrLower:"or below",
    climateWhen:"When",
    climateDuration:"Consecutive minutes", climateFrom:"From", climateTo:"Until", climateTime:"Home Assistant local time. Matching times mean all day.",
    climateThen:"What should happen?", climateStart:"Start script", climateRecovery:"Recovery script",
    climateNone:"No script", climatePhones:"Phones · ordinary notification", climateNoPhone:"No phones available",
    climateHelp:"Select existing Home Assistant scripts. Check what they do. Recovery runs only after an accepted start and can run outside the schedule.",
    climatePreview:"Silent practice", climateQuiet:"Preview only. Nothing is sent or run.",
    climateStop:"Turning off or deleting a rule does not stop equipment. Check it separately.",
    climateConfirm:"I confirm these automatic actions", climateDelete:"Delete rule",
    climateRemove:"Yes, delete rule", climateUnused:"No rule yet", climateTargets:"Review these targets",
    climateNoSensor:"No compatible readings yet. Add a climate sensor with a supported unit in Home Assistant.", climateSaveDisabled:"Turn off actions",
    climateAge:"After 30 minutes without a report the timer resets. An open event stays open until a recovery reading.",
    climate_invalid:"Check the thresholds, duration and actions. Use two different thresholds and select a phone, device or start script for automatic actions.",
    climate_confirm:"Confirm the actions before saving.", climate_changed:"Settings changed. Reopen this rule.",
    climate_active:"This event is still open. Wait for recovery or turn off actions.",
    climate_unavailable:"Check the reading, phones and selected controls.",
    climate_storage:"Storage failed. Automatic climate actions are paused.", climateOk:"Home Assistant accepted the request. Execution is unconfirmed.",
  },
};

const types = {
  co2:["CO₂","molecule-co2"], temperature:["climateTemp","thermometer"], humidity:["climateHumidity","water-percent"],
  pm1:["PM1","blur"], pm25:["PM2.5","blur"], pm10:["PM10","blur"],
  voc:["VOC / TVOC","air-filter"], voc_index:["VOC index","air-filter"], nox_index:["NOx index","air-filter"],
};
for (const key of ["voc_mg","voc_ppb","voc_ppm"]) types[key]=types.voc;
types.temperature_f=types.temperature;
for(const [lang,t] of Object.entries(climateText)) installTools(t,lang);
function metric(t,key="co2") {
  const [label,symbol]=types[key] || ["climate","home-thermometer-outline"];
  return {label:t[label] || label,symbol};
}
for (const t of Object.values(climateText)) for(const key of Object.keys(types)) {
  const label=metric(t,key).label;
  t["activity_"+key]=label;
  t["activity_"+key+"_phone"]=label+" · "+t.climatePhones;
  t["activity_"+key+"_script"]=label+" · Script";
  t["activity_"+key+"_device"]=label+" · "+t.ct_device;
  t["activity_"+key+"_restore"]=label+" · "+t.climateEnd;
}
function phoneLabel(p) {
  return (p.name || p.service).replace(/^mobile_app_/,"").replaceAll("_"," ");
}
function scriptLabel(s) {
  return (s.name || s.entity_id).replace(/^script\./,"").replaceAll("_"," ");
}
const unitOf=s=>s?.unit ?? "ppm";
const displayNumber=(t,n)=>Number(n).toLocaleString(t===climateText.nl || t.climate==="Binnenklimaat"?"nl-BE":"en",{maximumSignificantDigits:15,useGrouping:false});
const valueText=(t,s)=>s?.value==null?t.climateMissing:displayNumber(t,s.value)+" "+unitOf(s);
const mismatched=(s,row)=>!!(s && row && ((s.metric || "co2")!==row.rule.metric || (row.unit && row.unit!==unitOf(s))));
function titleFor(t,s,row) {
  const label=metric(t,s?.metric || row?.rule.metric).label;
  const name=s?.name?.replace(/^sensor\./,"").replaceAll("_"," ") || t.climateLost;
  return name.toLocaleLowerCase().includes(label.toLocaleLowerCase())?name:name+" · "+label;
}

function schedule(t, r) {
  return r.from === r.until ? t.climateAllDay : r.from + " – " + r.until;
}

function summary(t, r, unit) {
  const below=r.direction==="below";
  const box = el("div", undefined, "climate-summary");
  for (const [symbol,line] of [
    ["clock-outline",schedule(t,r)],
    [below?"trending-down":"trending-up",r.minutes+" min "+(below?t.climateUnder:t.climateOver).toLowerCase()+" "+displayNumber(t,below?r.low:r.high)+" "+unit],
    ["restore",t.climateBelow+" "+displayNumber(t,below?r.high:r.low)+" "+unit+" "+(below?t.climateOrHigher:t.climateOrLower)],
  ]) {
    const row=el("span",line);
    row.prepend(icon(symbol));
    box.append(row);
  }
  return box;
}

function status(t, row, sensor) {
  if (mismatched(sensor,row)) return t.climateNewUnit;
  if (!sensor) return t.climateLost;
  if (sensor.value == null) return ({unavailable:t.climateAsleep,unknown:t.climateUnknown,invalid:t.climateInvalidReading,stale:t.climateStale})[sensor.status] || t.climateMissing;
  if (!row) return t.climateUnused;
  return row.active ? t.climateAbove : row.pending ? t.climateWaiting :
    row.inside ? t.climateWatch : t.climateOutside;
}

function targets(t, r, automation, climate) {
  const names = r.phones.map(p => phoneLabel(automation.recipients.find(a=>a.service===p.id) || {service:p.id}));
  const items = [r.enabled ? t.climateEnabled : t.climateOff];
  if (names.length) items.push(t.climatePhones + " · " + names.join(", "));
  for (const [field,label] of [["start",t.climateStart],["recovery",t.climateRecovery]]) {
    const id = r[field]?.id;
    if (id) items.push(label + " · " + scriptLabel(automation.scripts.find(s=>s.entity_id===id) || {entity_id:id}));
  }
  if(r.device) {
    const [start,end]=deviceLines(t,climate,r.device);
    items.push(start,t.climateEnd+" · "+end);
  }
  return items;
}

export function climateChoices(panel) {
  const {t,data}=panel;
  return (data.climate?.rules || []).map(row=>{
    const id=row.rule.source, s=data.climate.sensors.find(sensor=>sensor.source===id);
    return {kind:"climate",id,name:titleFor(t,s,row),row,preview:true,revision:data.climate.revision};
  });
}

export function addDetectorDialog(panel,dialog) {
  const {t,data}=panel;
  dialog.append(el("h2",t.addDetector));
  const options=el("div",undefined,"climate-choices");
  for(const [symbol,title,description,open] of [
    ["shield-home-outline",t.climateSafety,t.climateAddSafety,()=>{panel.closeDialog();panel.choose();}],
    ["home-thermometer-outline",t.climate,data.climate?.sensors.length?t.climateAdd:t.climateNoSensor,()=>{
      panel.climateFilters={}; panel.go("climate");
    }],
  ]) {
    const option=button("",open,"climate-choice");
    const copy=el("span"); copy.append(el("strong",title),el("small",description));
    option.append(icon(symbol),copy,icon("chevron-right")); options.append(option);
  }
  dialog.append(options);
}

export function renderClimate(panel, main, compact=false) {
  const {t,data}=panel, climate=data.climate;
  if (!climate || (compact && !climate.rules.length && !climate.sensors.length && !climate.error)) return;
  if (climate.error) { main.append(el("p",t.climate_storage,"notice warning-text")); return; }
  const sensors=new Map(climate.sensors.map(s=>[s.source,s]));
  const rules=new Map(climate.rules.map(row=>[row.rule.source,row]));
  const keys=[...new Set([...rules.keys(), ...sensors.keys()])];
  if(compact) {
    const jump=button("",()=>{panel.climateFilters={};panel.go("climate");},"climate-link");
    jump.append(icon("home-thermometer-outline"),el("strong",t.climate));
    const readings=[...rules].sort((a,b)=>Number(b[1].active)-Number(a[1].active)).slice(0,3).map(([key,row])=>{
      const s=sensors.get(key);
      return titleFor(t,s,row)+" · "+(mismatched(s,row)?t.climateTargets:valueText(t,s))+(row.active?" · "+t.climateAbove:"");
    });
    if(rules.size>3) readings.push("+"+(rules.size-3));
    if(!rules.size) readings.push(t.climateReadings+" · "+sensors.size);
    jump.append(el("span",readings.join("  /  ")), icon("chevron-right"));
    main.append(jump); return;
  }
  const help=el("details",undefined,"climate-help");
  help.append(el("summary",t.climateExplain),el("p",t.climateAbout),el("p",t.climateAge));
  if (!keys.length) { main.append(el("p",t.climateNoSensor,"notice"),help); return; }
  const filters=panel.climateFilters ||= {};
  const results=el("div",undefined,"climate-results");
  const count=el("p",undefined,"collection-count");count.setAttribute("role","status");
  const metricId=k=>sensors.get(k)?.metric || rules.get(k)?.rule.metric || "co2";
  const location=s=>[s?.floor?.name,s?.area || t.noRoom].filter(Boolean).join(" · ");
  const draw=()=>{
    results.replaceChildren();
    const groups=new Map();
    const matches=keys.filter(k=>{
      const s=sensors.get(k),row=rules.get(k);
      const text=[titleFor(t,s,row),s?.entity,location(s),unitOf(s)].join(" ").toLocaleLowerCase();
      return (!filters.kind || metric(t,metricId(k)).label===filters.kind)
        && (!filters.query || text.includes(filters.query.trim().toLocaleLowerCase()))
        && (!filters.room || (s?.area_id || "none")===filters.room)
        && (!filters.state || (filters.state==="watch"?row:filters.state==="new"?!row:!s || s.value==null || mismatched(s,row) || row?.missing.length));
    });
    count.textContent=t.climateReadings+" · "+matches.length+" / "+keys.length+"    ·    "+t.climateWatchCount+" "+rules.size;
    if(!matches.length) results.append(el("p",t.noFilterResults,"notice"));
    for(const key of matches) {
      const s=sensors.get(key),room=s?.area_id || "none";
      if(!groups.has(room)) groups.set(room,{s,items:[]});
      groups.get(room).items.push(key);
    }
    const sorted=[...groups.values()].sort((a,b)=>(b.s?.floor?.level??-Infinity)-(a.s?.floor?.level??-Infinity)||location(a.s).localeCompare(location(b.s)));
    for(const {s,items} of sorted) {
      const section=el("section",undefined,"climate-room");
      const heading=el("h2",location(s));
      heading.prepend(icon("floor-plan"));
      const grid=el("div",undefined,"climate-grid");
      for(const key of items) {
        const sensor=sensors.get(key), row=rules.get(key);
        const card=el("article",undefined,"notice climate-card");
        card.dataset.active=String(Boolean(row?.active));
        const name=titleFor(t,sensor,row);
        const title=el("h3",name);title.prepend(icon(metric(t,metricId(key)).symbol));
        if (sensor) title.title=sensor.entity;
        card.append(title);
        if(!sensor || items.some(k=>k!==key && titleFor(t,sensors.get(k),rules.get(k))===name)) card.append(el("small",sensor?.entity || key));
        const reading=el("div",undefined,"climate-reading");
        if(sensor?.value!=null) reading.append(el("strong",valueText(t,sensor),"climate-value"));
        reading.append(el("span",status(t,row,sensor),sensor?.value==null?"warning-text":""));
        card.append(reading);
        if(sensor?.battery!=null) card.append(el("small",t.climateBattery+" · "+sensor.battery+"%"));
        if(row?.active && sensor?.value==null) card.append(el("p",t.climateAbove,"warning-text"));
        if(row) {
          card.append(summary(t,row.rule,row.unit || unitOf(sensor)),el("strong",row.rule.enabled?t.climateEnabled:t.climateMode));
          if(row.rule.device) {
            card.append(el("small",deviceLines(t,climate,row.rule.device)[0]));
            const last=feedback(t,row);
            if(last) card.append(last);
            if(row.active && row.rule.enabled && row.rule.device.after==="restore" && !row.device_owned && row.feedback?.result!=="sent") card.append(el("small",t.ct_noRestore,"warning-text"));
          }
          if(row.scripts_paused && (row.rule.start || row.rule.device)) card.append(el("p",t.climatePaused,"warning-text"));
          if(row.missing.length) card.append(el("p",t.climateTargets+" · "+row.missing.join(", "),"warning-text"));
        }
        const actions=el("div",undefined,"climate-buttons");
        const open=preview=>panel.openDialog({kind:"climate",id:key,name,row,preview,revision:climate.revision});
        const edit=button(row?t.climateEdit:t.climateSetup,()=>open(false),row?"button":"button primary");
        edit.dataset.sticky="climate-edit-"+key;
        actions.append(edit);
        if(sensor) actions.append(trendButton(panel,sensor));
        if(row) {
          const preview=button(t.climatePreview,()=>open(true));
          preview.dataset.sticky="climate-practice-"+key;
          actions.append(preview);
        }
        card.append(actions);grid.append(card);
      }
      section.append(heading,grid);results.append(section);
    }
  };
  if(keys.length>3 || Object.values(filters).some(Boolean)) {
    const bar=el("div",undefined,"filter-bar climate-filters");
    const field=(label,key,items)=>panel.filterField(bar,label,"climate-"+key,filters[key] || "",items,value=>{filters[key]=value;draw();});
    const search=field(t.climateSearch,"query");
    const more=el("details",undefined,"more-filters");
    const toggle=el("summary",t.moreFilters);
    more.append(toggle);
    field(t.climateMetric,"kind",[...new Set(keys.map(k=>metric(t,metricId(k)).label))].map(l=>[l,l]));
    field(t.room,"room",[...new Map(keys.map(k=>[sensors.get(k)?.area_id || "none",location(sensors.get(k))]))]);
    field(t.climateStatus,"state",[["watch",t.climateWatchCount],["new",t.climateUnused],["issue",t.needsAttention]]);
    const extra=el("div",undefined,"filter-bar climate-extra");
    extra.append(...[...bar.children].slice(1));
    const reset=button(t.clearFilters,()=>{
      for(const field of bar.querySelectorAll("input,select")) field.value="";
      for(const key of Object.keys(filters)) filters[key]="";
      draw();more.open=false;search.focus();
    });
    more.append(extra,reset);
    const refresh=()=>{
      const active=[filters.room,filters.kind,filters.state].filter(Boolean).length;
      toggle.textContent=t.moreFilters+(active?" ("+active+")":"");
    };
    bar.addEventListener("change",refresh);reset.addEventListener("click",refresh);refresh();
    bar.append(more);main.append(bar);
  }
  main.append(count,results,help);draw();
}

function practice(t,detail,sensor,a,climate,simulated=false) {
  const row=detail.row,r=row.rule,unit=row.unit || unitOf(sensor);
  const flow=el("ol",undefined,"climate-flow");
  function step(label,lines,warn=false) {
    const li=el("li");li.append(el("strong",label));
    for(const line of lines) li.append(el("p",line,warn?"warning-text":""));
    flow.append(li);
  }
  const blocked=mismatched(sensor,row) || sensor?.value==null;
  const now=sensor?.value==null?[status(t,row,sensor)]:[valueText(t,sensor),status(t,row,sensor)];
  if(row.active) now.push(t.climateSame);
  else if(!blocked && row.inside) {
    const crossed=r.direction==="below"?sensor.value<r.low:sensor.value>r.high;
    if(row.pending || crossed) now.push((row.elapsed || 0)+" / "+r.minutes+" min · "+t.climateWait);
    else now.push(t.climateInRange);
  }
  if(!simulated) step(t.climateNow,now,blocked);
  const conditions=summary(t,r,unit);
  step(t.climateWhen,[]);flow.lastElementChild.append(conditions);
  const missing=id=>row.missing.includes(id);
  const target=(item,label)=>{
    const text=label+" · "+scriptLabel(a.scripts.find(s=>s.entity_id===item.id) || {entity_id:item.id});
    return text+(missing(item.id)?" · "+t.climateAsleep:row.scripts_paused?" · "+t.climatePaused:"");
  };
  const then=[];
  if(!r.enabled) then.push(t.climateNoAction);
  else {
    if(blocked) then.push(t.climateNothing);
    for(const phone of r.phones) {
      const name=phoneLabel(a.recipients.find(p=>p.service===phone.id) || {service:phone.id});
      then.push(t.climatePhones+" · "+name+(missing(phone.id)?" · "+t.climateAsleep:""));
    }
    if(r.start) then.push(target(r.start,t.climateStart));
    if(r.device) {
      const equipment=climate.equipment?.find(i=>i.id===r.device.id);
      then.push(deviceLines(t,climate,r.device)[0]);
      if(missing(r.device.id)||!equipment) then.push(t.climateAsleep);
      else if(row.scripts_paused) then.push(t.climatePaused);
      else if(equipment.state===equipment.action && !row.active) then.push(t.ct_already);
    }
  }
  step(t.climateTrigger,then);
  const end=[t.climateLogEnd];
  if(r.enabled && r.recovery) end.push(row.active && !row.started?t.climateNoStart:target(r.recovery,t.climateRecovery),t.climateHelp);
  if(r.enabled && r.device) {
    const dev=climate.equipment?.find(i=>i.id===r.device.id);
    const skip=missing(r.device.id)||!dev||row.scripts_paused||(row.active?!row.device_owned:dev.state===dev.action);
    if(r.device.after==="leave") end.push(t.ct_leave);
    else if(skip) end.push(t.ct_noRestore);
    else end.push(deviceLines(t,climate,r.device)[1],t.ct_restoreHint);
  }
  step(simulated?t.ct_ifClear:t.climateEnd,end);
  return flow;
}

export function climateDialog(panel,dialog,detail) {
  const {t,data}=panel, a=data.automation;
  if (detail.preview) {
    detail.row = data.climate?.rules.find(row=>row.rule.source===detail.id);
    if (!detail.row) { panel.closeDialog(); return; }
  }
  const current=detail.row?.rule;
  const sensor=data.climate?.sensors.find(s=>s.source===detail.id);
  const unit=detail.row?.unit || unitOf(sensor);
  dialog.append(el("h2",detail.name));
  if (detail.preview) {
    const live=practice(t,detail,sensor,a,data.climate);
    const plan=value=>practice(t,{row:{...detail.row,active:false,pending:false,inside:true,started:false}},
      {...sensor,value},a,data.climate,true);
    dialog.append(el("h3",t.climatePreview),el("p",t.climateQuiet,"notice"),
      mismatched(sensor,detail.row)||!sensor?live:interactive(t,detail,sensor,live,plan));
    return;
  }
  dialog.append(el("p",[sensor?.area,valueText(t,sensor)].filter(Boolean).join(" · "),"muted"));
  const form=el("form",undefined,"climate-editor");
  const fields={};
  const field=(root,key,label,type,value,limits={})=>{
    const input=el(type==="select"?"select":"input");
    input.name=key;
    if(type!=="select") input.type=type;
    if(type==="checkbox") input.checked=Boolean(value);
    else if(type!=="select") {input.value=String(value);input.required=true;}
    Object.assign(input,limits);
    const box=el("label",undefined,type==="checkbox"?"check":"climate-field");
    if (type==="checkbox") box.append(input,el("span",label));
    else box.append(el("span",label),input);
    root.append(box); fields[key]=input;
    return input;
  };
  form.append(el("h3",t.climateWhen));
  const bounds=el("div",undefined,"climate-bounds");
  const direction=field(bounds,"direction",t.climateDirection,"select");
  for(const [id,label] of [["above",t.climateOver],["below",t.climateUnder]]) {
    const opt=el("option",label);opt.value=id;opt.selected=id===(current?.direction || "above");direction.append(opt);
  }
  const limits={min:sensor?.minimum??1,max:sensor?.maximum??1000000,step:"any"};
  const below=current?.direction==="below";
  const trigger=field(bounds,"high",t.climateThreshold+" ("+unit+")","number",(below?current.low:current?.high)??"",limits);
  const recovery=field(bounds,"low",t.climateReset+" ("+unit+")","number",(below?current.high:current?.low)??"",limits);
  field(bounds,"minutes",t.climateDuration,"number",current?.minutes ?? 5,{min:1,max:1440});
  field(bounds,"from",t.climateFrom,"time",current?.from || "00:00");
  field(bounds,"until",t.climateTo,"time",current?.until || "00:00");
  form.append(bounds,el("small",t.climateTime),el("h3",t.climateThen));
  const phones=el("fieldset");
  phones.append(el("legend",t.climatePhones));
  const selected=[];
  for(const p of a.recipients) {
    const target={id:p.service,identity:a.phone_metadata?.[p.service]?.identity};
    if(!target.identity) continue;
    const checked=current?.phones.some(old=>old.id===target.id && old.identity===target.identity);
    selected.push([field(phones,p.service,phoneLabel(p),"checkbox",checked),target]);
  }
  if(!selected.length) phones.append(el("small",t.climateNoPhone));
  form.append(phones);
  const control=equipmentEditor(t,data.climate,form,field,current,detail.id);
  for(const [key,label] of [["start",t.climateStart],["recovery",t.climateRecovery]]) {
    const list=field(control.scripts,key,label,"select");
    const none=el("option",t.climateNone);none.value="";list.append(none);
    for(const script of a.scripts) {
      const o=el("option",scriptLabel(script));o.value=script.entity_id;
      if(current?.[key]?.identity===script.identity && current[key].id===script.entity_id) o.selected=true;
      list.append(o);
    }
  }
  if(detail.row?.missing.length) form.append(el("p",t.climateTargets+" · "+detail.row.missing.join(", "),"warning-text"));
  control.scripts.append(el("small",t.climateHelp));
  const pauseNotice=el("small",t.climatePaused);
  form.append(pauseNotice);
  const enabled=field(form,"enabled",t.climateOn,"checkbox",current?.enabled);
  const preview=el("div",undefined,"notice climate-review");
  form.append(preview);
  const confirm=field(form,"confirm",t.climateConfirm,"checkbox",false);
  const error=el("p",undefined,"warning-text");error.setAttribute("role","alert");
  if(!current) examples(t,form,fields,sensor?.metric || "co2");
  const script=key=>{
    if(control.route.value!=="script") return null;
    const s=a.scripts.find(item=>item.entity_id===fields[key].value);
    return s ? {id:s.entity_id,identity:s.identity} : null;
  };
  const draft=()=>({metric:current?.metric || sensor?.metric || "co2",source:detail.id,direction:direction.value,
    high:Number(direction.value==="below"?recovery.value:trigger.value),low:Number(direction.value==="below"?trigger.value:recovery.value),
    minutes:Number(fields.minutes.value),from:fields.from.value,until:fields.until.value,enabled:!!enabled.checked,
    ...(control.choice()?{device:control.choice()}:{}),phones:selected.filter(([input])=>input.checked).map(([,p])=>p),start:script("start"),recovery:script("recovery")});
  const update=event=>{
    if (event?.target===confirm) return;
    confirm.checked=false;confirm.parentElement.hidden=!enabled.checked;
    const r=draft();
    pauseNotice.hidden=control.route.value==="none";
    preview.replaceChildren(el("strong",t.climatePreview),el("p",t.climateQuiet));
    if(trigger.value!=="" && recovery.value!=="") {
      if(r.low<r.high) preview.append(summary(t,r,unit));
      else preview.append(el("p",r.direction==="below"?t.climateBelowError:t.climateAboveError,"warning-text"));
    }
    for(const line of targets(t,r,a,data.climate)) preview.append(el("p",line));
    error.textContent="";
  };
  form.addEventListener("input",update); form.addEventListener("change",update); update();
  const submit=el("button",t.climateSave,"button primary");submit.type="submit";
  const send=async(rule,confirmed)=>{
    if(detail.busy || !panel.data || panel.detail!==detail) return;
    const wasDisabled=submit.disabled;
    detail.busy=true; submit.disabled=true;
    try {
      await panel._hass.callWS({type:"alarmmesh/climate",revision:detail.revision,source:detail.id,rule,confirmed});
      if(panel.detail===detail) panel.closeDialog();
    } catch(e) { error.textContent=t[e.code] || t.error; }
    finally { detail.busy=false; submit.disabled=wasDisabled; }
  };
  form.addEventListener("submit",event=>{
    event.preventDefault();
    const r=draft();
    if(r.high<=r.low){error.textContent=r.direction==="below"?t.climateBelowError:t.climateAboveError;return;}
    if(control.route.value==="device" && !r.device) {error.textContent=t.climate_unavailable;return;}
    if(r.minutes<1 || (r.enabled && !r.phones.length && !r.start && !r.device) ||
       (control.route.value==="script" && !r.start) ||
       (r.recovery && (!r.start || r.start.id===r.recovery.id))) {error.textContent=t.climate_invalid;return;}
    if(r.enabled && !confirm.checked) {error.textContent=t.climate_confirm;confirm.focus();return;}
    if(!submit.disabled) send(r,!!confirm.checked);
  });
  if(mismatched(sensor,detail.row) || !sensor) {
    submit.disabled=true;
    form.append(el("p",sensor?t.climateNewUnit:t.climateLost,"warning-text"));
  }
  form.append(error,submit);
  if(current) {
    const tools=el("details");
    tools.append(el("summary",t.climateDelete),el("p",t.climateStop),
      button(t.climateRemove,()=>send(null,true)));
    if(current.enabled) form.append(el("p",t.climateStop),
      button(t.climateSaveDisabled,()=>send({...current,enabled:false},false)));
    form.append(tools);
  }
  dialog.append(form);
}
