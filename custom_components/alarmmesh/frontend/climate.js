import { normalSearch, searchTerms, el, icon, button } from "./ui.js?v=0.2.0-beta.23";

import { installTools, examples, equipmentEditor, deviceLines, deviceState, feedback, interactive } from "./climate-tools.js?v=0.2.0-beta.23";

import { trendButton, roomLabels, displayPrefs, miniHistory } from "./climate-history.js?v=0.2.0-beta.23";

export const climateText = {
  nl: {
    homeShown:"Op Woning", homeHidden:"Verborgen", homeToggle:"Toon op Woning",
    homeInside:"Binnen", homeOutside:"Buiten", climateRulesLink:"Klimaatregels",
    homeNone:"Alle metingen zijn verborgen op Woning. Open Klimaat om ze weer te tonen.",
    homeHint:"Kies welke metingen op Woning staan. Sensoren en regels blijven werken.",
    homeSaveError:"Weergave niet opgeslagen. Probeer het opnieuw.",
    homeReadError:"Weergavekeuzes niet beschikbaar. Alle metingen worden getoond.",
    homeCount:"Op Woning", homeSource:"Sensorinformatie",
    cxAll:"Alle", cxClear:"Toon alles",
    cxRule:"Met regel",
    cxAttention:"Aandacht",
    cxNew:"Zonder regel",
    cxLive:"Actief of in wachttijd",
    cxNext:"Volgende",
    cxPrev:"Vorige",
    cxShowing:"Metingen",
    cxOffline:"Controleer de voeding en verbinding van de sensor in Home Assistant. De regel blijft bewaard.",
    cxDisabled:"Deze meting ontbreekt. Controleer de sensor in Home Assistant.",
    cxIntro:"Begin met een meting. Kies een voorbeeld of stel zelf grenzen in. Voor een geschikt apparaat heb je geen script nodig.",
    cxTip:"Bekijk met Stille oefening wat je regel zou doen. Er wordt niets verstuurd.",
    cxReload:"Vernieuwen",
    cxWater:"Waterlekmelder toevoegen",
    cxWaterRoute:"Open in Home Assistant Configureren → Waterlekmelders. Kies de lekdetector en bevestig dat nat een lek betekent.",
    cxWaterCheck:"Al gekozen? Bekijk eerst de watermelders die AlarmMesh volgt. Je hoeft ze niet opnieuw toe te voegen.",
    cxFindWater:"Mijn watermelders",
    cxAdd:"Naar AlarmMesh in Home Assistant",
    cxAttentionHint:"Niet beschikbaar, verouderd, verkeerde eenheid of een actie die aandacht vraagt.",
    cxDirect:"Je kunt een geschikt apparaat rechtstreeks bedienen. Een script is optioneel.",
    cxAction:"Actie controleren",
    cxSearch:"Zoek op ruimte, sensor of meting",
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
    homeVisibility:"{shown} van {total} op Woning",
    climateBelowError:"Kies een herstelgrens boven de startgrens.",
    climateAboveError:"Kies een herstelgrens onder de startgrens.",
    climateReset:"Herstelgrens",
    climateThreshold:"Grens",
    climateOrHigher:"of hoger",
    climateUnder:"Onder",
    climateOver:"Boven",
    climateDirection:"Start bij",
    climateAddSafety:"Kies Configureren voor ondersteunde melders. Gebruik Eigen alarmingang alleen als de melder ontbreekt.",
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
    homeShown:"On Home", homeHidden:"Hidden", homeToggle:"Show on Home",
    homeInside:"Indoor", homeOutside:"Outdoor", climateRulesLink:"Climate rules",
    homeNone:"All readings are hidden on Home. Open Climate to show them again.",
    homeHint:"Choose which readings appear on Home. Sensors and rules keep working.",
    homeSaveError:"Could not save visibility. Please try again.",
    homeReadError:"Visibility settings unavailable. Showing all readings.",
    homeCount:"On Home", homeSource:"Sensor details",
    cxAll:"All", cxClear:"Show all",
    cxRule:"With rule",
    cxAttention:"Attention",
    cxNew:"No rule",
    cxLive:"Active or pending",
    cxNext:"Next",
    cxPrev:"Previous",
    cxShowing:"Readings",
    cxOffline:"Check the sensor’s power and connection in Home Assistant. The rule is still saved.",
    cxDisabled:"This reading is missing. Check the sensor in Home Assistant.",
    cxIntro:"Start with a reading. Choose a preset or set your own limits. You can control a compatible device without a script.",
    cxTip:"Use Silent practice to see what your rule would do. Nothing will be sent.",
    cxReload:"Refresh",
    cxWater:"Add a water leak detector",
    cxWaterRoute:"In Home Assistant, open Configure → Water leak detectors. Select the detector and confirm that wet means a leak.",
    cxWaterCheck:"Already selected? Check your monitored water detectors first. No need to add them again.",
    cxFindWater:"My water detectors",
    cxAdd:"Open AlarmMesh in Home Assistant",
    cxAttentionHint:"Unavailable, stale, incompatible units or an action that needs attention.",
    cxDirect:"Control a compatible device directly. Scripts are optional.",
    cxAction:"Check action",
    cxSearch:"Find a room, sensor or reading",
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
    homeVisibility:"{shown} of {total} on Home",
    climateBelowError:"Set recovery above the trigger threshold.",
    climateAboveError:"Set recovery below the trigger threshold.",
    climateReset:"Recovery threshold",
    climateThreshold:"Threshold",
    climateOrHigher:"or above",
    climateUnder:"Below",
    climateOver:"Above",
    climateDirection:"Trigger when",
    climateAddSafety:"Choose Configure for supported detectors. Use Add custom alarm input only for an unlisted detector.",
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

function issueFor(sensor,row) {
  return !sensor || sensor.value==null || mismatched(sensor,row) || Boolean(row?.missing?.length)
    || ["failed","unconfirmed","skipped","override"].includes(row?.feedback?.result);
}

export function climateIndex(t,climate) {
  const sensors=new Map(climate.sensors.map(s=>[s.source,s]));
  const rules=new Map(climate.rules.map(row=>[row.rule.source,row]));
  return [...new Set([...rules.keys(),...sensors.keys()])].map(key=>{
    const sensor=sensors.get(key), row=rules.get(key);
    const kind=metric(t,sensor?.metric || row?.rule.metric);
    const title=titleFor(t,sensor,row);
    const room=sensor?.area_id || "none";
    const place=[sensor?.floor?.name,sensor?.area || t.noRoom].filter(Boolean).join(" · ");
    const text=normalSearch([title,sensor?.entity,place,unitOf(sensor),kind.label].join(" "));
    return {key,sensor,row,title,room,place,text,kind,issue:issueFor(sensor,row),live:Boolean(row?.active || row?.pending)};
  });
}

export function openReading(panel,key,preview=false) {
  const {t,data:{climate}}=panel;
  const sensor=climate.sensors.find(s=>s.source===key);
  const row=climate.rules.find(r=>r.rule.source===key);
  if(!sensor && !row || preview && !row) return;
  panel.openDialog({kind:"climate",id:key,name:titleFor(t,sensor,row),row,preview,revision:climate.revision});
}

export function waterGuide(panel,dialog) {
  const {t}=panel;
  dialog.append(el("h2",t.cxWater));
  const options=el("div",undefined,"water-guide");
  if(panel.data.water_leak?.sources?.length) {
    options.append(el("p",t.cxWaterCheck));
    options.append(button(t.cxFindWater,()=>{
      for(const field of Object.keys(panel.deviceFilters)) panel.deviceFilters[field]="";
      panel.deviceFilters.kind="water";panel.go("devices");
    },"button water-followed"));
  }
  options.append(el("p",t.cxWaterRoute),button(t.cxAdd,()=>{panel.closeDialog();panel.choose();},"button primary"));
  dialog.append(options);
}

export function addDetectorDialog(panel,dialog) {
  const {t,data}=panel;
  dialog.append(el("h2",t.addDetector));
  const options=el("div",undefined,"climate-choices");
  for(const [symbol,title,description,open] of [
    ["shield-home-outline",t.climateSafety,t.climateAddSafety,()=>{panel.closeDialog();panel.choose();}],
    ["water-outline",t.cxWater,t.cxWaterRoute,()=>panel.openDialog({kind:"waterGuide"})],
    ["home-thermometer-outline",t.climate,data.climate?.sensors.length?t.climateAdd:t.climateNoSensor,()=>{
      panel.openClimate();
    }],
  ]) {
    const option=button("",open,"climate-choice");
    const copy=el("span"); copy.append(el("strong",title),el("small",description));
    option.append(icon(symbol),copy,icon("chevron-right")); options.append(option);
  }
  dialog.append(options);
}

const lang=panel=>panel._hass.language?.startsWith("nl")?(a,b)=>a:(a,b)=>b;
export async function syncLayout(panel,mode,layout=null) {
  const local=displayPrefs(panel), key=panel.displayKey, generation=panel.generation;
  if(!panel.data)return;
  if(panel.layoutSaving) return;
  const current=()=>panel.displayKey===key && panel.generation===generation && panel._hass?.user?.is_admin;
  const request={type:"alarmmesh/climate_display"};
  panel.layoutSaving=true;
  const say=panel._hass.language?.startsWith("nl")?(a,b)=>a:(a,b)=>b;
  try {
    let result;
    if(mode==="load") {
      result=await panel._hass.callWS(request);
      if(!current())return;
      if(!result.revision && panel.data)result=await panel._hass.callWS({...request,revision:0,layout:local});
    } else if(mode==="save") {
      result=await panel._hass.callWS({...request,revision:panel.layoutRevision,layout});
    }
    if(!current())return;
    if(mode==="off") {
      localStorage.removeItem(key+".sync");
      panel.layoutNotice=say("Indeling alleen op dit toestel","Using this device only");
      panel.layoutSync=false;
    } else {
      if(!result?.layout || !Number.isInteger(result.revision) || result.revision<1)throw Error();
      localStorage.setItem(key,JSON.stringify(result.layout));
      localStorage.setItem(key+".sync","1");
      panel.layoutRevision=result.revision;
      panel.displayPreferences=result.layout;
      panel.layoutSync=true;
      panel.layoutNotice=say("Accountindeling bijgewerkt","Account layout updated");
      if(mode==="load")panel.aliasDraft?.clear();
    }
  } catch(err) {
    if(current())panel.layoutNotice=err?.code==="display_changed"?
      say("Ander toestel heeft wijzigingen. Laad de accountindeling opnieuw.","Another device made changes. Reload your account layout."):
      say("Synchronisatie niet bevestigd. Laad de indeling opnieuw.","Sync not confirmed. Reload the layout.");
  } finally {
    if(panel.displayKey===key)panel.layoutSaving=false;
    if(current()) {
      if(panel.data && ["climate","overview","rooms"].includes(panel.page))panel.render();
    }
  }
}

function personalLayout(panel,box,selected,feedback,disclosure) {
  const say=lang(panel), prefs=displayPrefs(panel), t=panel.t;
  const rooms=new Map();
  for(const record of selected) {
    if(!rooms.has(record.room))rooms.set(record.room,[]);
    rooms.get(record.room).push(record);
  }
  const label=el("label",say("Volgorde per ruimte","Order by room")), room=el("select");
  room.dataset.sticky="layout-room";
  if(!rooms.has(panel.layoutRoom))panel.layoutRoom=rooms.keys().next().value;
  for(const [id,items] of rooms) {
    const option=el("option",items[0].place);option.value=id;option.selected=panel.layoutRoom===id;room.append(option);
  }
  const list=el("div",undefined,"layout-rows");
  const favorites=new Set(prefs.favorites || []), order=new Map((prefs.order || []).map((key,i)=>[key,i]));
  const show=()=>{
    list.replaceChildren();
    const available=rooms.get(panel.layoutRoom) || [];
    const items=available.toSorted((a,b)=>Number(favorites.has(b.key))-Number(favorites.has(a.key)) ||
      (order.get(a.key)??Infinity)-(order.get(b.key)??Infinity));
    const captions=roomLabels(t,items.map(r=>r.sensor));
    for(const [index,{key,sensor,title}] of items.entries()) {
      const row=el("div"), name=prefs.names?.[key] || captions.get(key) || title;
      const label=el("span",name);
      label.append(el("small",sensor.home_visible===false?t.homeHidden:valueText(t,sensor)));
      row.append(label);
      const add=(iconName,desc,fn,disabled)=>{
        const b=button("",fn,"layout-action");b.prepend(icon(iconName));
        b.setAttribute("aria-label",desc+" · "+name);b.title=desc;
        b.disabled=disabled || !!panel.layoutSaving;
        b.dataset.sticky="layout-"+key+"-"+iconName;row.append(b);
        return b;
      };
      const star=add(favorites.has(key)?"star":"star-outline",say("Favoriet","Favourite"),()=>{
        const next=new Set(favorites);
        if(!next.delete(key))next.add(key);
        saveDisplay(panel,{...prefs,favorites:[...next]},feedback);
      },false);
      star.setAttribute("aria-pressed",String(favorites.has(key)));
      star.dataset.sticky="favorite-"+key;
      for(const delta of [-1,1]) {
        const to=index+delta;
        add(delta<0?"arrow-up":"arrow-down",delta<0?say("Omhoog","Move up"):say("Omlaag","Move down"),()=>{
          const keys=items.map(r=>r.key);
          [keys[index],keys[to]]=[keys[to],keys[index]];
          const keep=new Set(keys);
          saveDisplay(panel,{...prefs,order:[...keys,...(prefs.order || []).filter(k=>!keep.has(k))]},feedback);
        },!items[to] || favorites.has(items[to].key)!==favorites.has(key));
      }
      list.append(row);
    }
  };
  label.append(room);
  room.onchange=()=>{panel.layoutRoom=room.value;show();};
  box.append(label,el("small",say("Favorieten komen eerst. Waarschuwingen blijven voorrang krijgen.","Favourites come first. Warnings retain priority.")),list);
  if(selected.length<=48 || disclosure.open)show();
  else disclosure.addEventListener("toggle",()=>{if(disclosure.open && !list.childElementCount)show();});
  const controls=el("div",undefined,"actions layout-controls");
  const reset=button(say("Persoonlijke indeling herstellen","Reset personal layout"),()=>{
    panel.aliasDraft?.clear();saveDisplay(panel,{},feedback);
  },"button layout-reset");
  const load=button(panel.layoutSync?say("Accountindeling herladen","Reload account layout"):say("Synchroniseren met mijn account","Sync with my account"),
    ()=>syncLayout(panel,"load"),"button layout-sync");
  load.dataset.sticky="layout-sync";
  load.disabled=!!panel.layoutSaving;
  controls.append(load);
  if(panel.layoutSync)controls.append(button(say("Sync stoppen","Stop sync"),()=>syncLayout(panel,"off")));
  const storage=el("details",undefined,"layout-storage");
  const caption=el("summary",panel.layoutSync ? say("Bewaard in mijn account","Saved in my account")
    : say("Synchronisatie uit · Alleen dit toestel","Sync off · This device only"));
  caption.dataset.sticky="layout-storage";
  caption.prepend(icon(panel.layoutSync ? "account-outline" : "cellphone"));
  storage.append(caption,el("small",panel.layoutSync?
    say("Wijzigingen worden bewaard in je account. Herlaad op een ander toestel om ze te zien.","Changes are saved to your account. Reload on another device to see them."):
    say("Sync laadt je accountindeling of slaat deze op als eerste indeling.","Sync loads your account layout or saves this one if it’s your first.")),controls);
  const resetBox=el("details",undefined,"layout-reset-box");
  const restore=el("summary",say("Indeling herstellen","Reset layout"));
  restore.dataset.sticky="layout-restore";
  resetBox.append(restore,
    el("small",say("Dit wist je eigen namen, volgorde en favorieten.","This clears your custom names, order and favourites.")),reset);
  reset.disabled=!!panel.layoutSaving;
  box.append(storage,resetBox);
  feedback.textContent=panel.layoutNotice || "";
}

function arrangeReadings(panel,records) {
  const say=lang(panel), t=panel.t;
  const box=el("details",undefined,"arrange-readings");
  const title=el("summary",say("Metingen indelen","Arrange readings"));
  title.dataset.sticky="arrange-readings";
  const columns=el("div",undefined,"layout-columns");
  const shared=el("section"), personal=el("section");
  shared.append(el("h3",say("Voor iedereen","For everyone")),el("p",say("Zichtbaarheid geldt voor alle gebruikers van AlarmMesh. Sensoren en regels blijven werken.",
    "Visibility applies to everyone in AlarmMesh. Sensors and rules keep working.")));
  const controls=el("div",undefined,"actions"), confirm=el("div",undefined,"batch-confirm"), feedback=el("p");
  feedback.setAttribute("role","status");
  const selected=records.filter(r=>r.sensor);
  const metricLabel=el("label",say("Toon of verberg voor iedereen","Show or hide for everyone")), scope=el("select");
  scope.dataset.sticky="visibility-scope";
  for(const [key,text] of [["",say("Alle gefilterde metingen","All filtered readings")],["temperature",t.climateTemp],["humidity",t.shortHumidity],["co2","CO₂"]]) {
    const option=el("option",text);option.value=key;scope.append(option);
  }
  metricLabel.append(scope);
  const batch=()=>{
    controls.replaceChildren();confirm.replaceChildren();
    const filtered=selected.filter(r=>!scope.value || (r.sensor.metric || "co2").replace(/_f$/,"")===scope.value);
  for(const visible of [true,false]) {
    const ids=filtered.filter(r=>(r.sensor.home_visible!==false)!==visible).map(r=>r.key);
    const name=visible?say("Tonen","Show"):say("Verbergen","Hide");
    const trigger=button(name+" ("+ids.length+")",()=>{
      const save=button(say("Bevestigen","Confirm"),async()=>{
        if(!panel.data || !box.isConnected || panel.batchSaving) return;
        if(panel.visibilityPending?.size) {
          feedback.textContent=say("Wacht even tot de vorige keuze bewaard is.","Wait for the previous change to finish.");
          return;
        }
        panel.batchSaving=true;save.disabled=true;
        const generation=panel.generation;
        try {
          await panel._hass.callWS({type:"alarmmesh/climate_visibility",source:ids,visible});
          if(generation===panel.generation) panel.batchNotice=name+" · "+ids.length;
        } catch { if(generation===panel.generation) panel.batchNotice=t.homeSaveError; }
        finally {
          panel.batchSaving=false;
          if(generation===panel.generation && panel.page==="climate") panel.render();
        }
      },"button primary batch-save");
      save.dataset.sticky="batch-save";
      confirm.replaceChildren(el("p",name+" · "+ids.length+" · "+say("Alle gefilterde pagina’s","All filtered pages")),
        button(t.cancel,()=>{confirm.replaceChildren();trigger.focus();}),save);
      save.focus();
    },"button batch-toggle");
    trigger.disabled=!ids.length || ids.length>1000 || !!panel.batchSaving || !!panel.data.climate.visibility_error;
    controls.append(trigger);
  }
  };scope.onchange=batch;batch();
  if(selected.length>1000) shared.append(el("p",say("Verfijn de selectie tot maximaal 1000 metingen.","Narrow the selection to at most 1,000 readings.")));
  const pref=displayPrefs(panel);
  const label=el("label",say("Voorkeursmeting","Preferred reading"));
  const order=el("select");
  order.dataset.sticky="display-order";
  for(const [key,text] of [["temperature",t.climateTemp],["humidity",t.shortHumidity],["co2","CO₂"]]) {
    const option=el("option",text);option.value=key;option.selected=key===(pref.first || "temperature");order.append(option);
  }
  order.onchange=()=>saveDisplay(panel,{...pref,first:order.value},feedback);
  label.append(order);
  shared.append(metricLabel,controls,confirm);
  personal.append(el("h3",say("Mijn indeling","My layout")),label);
  personalLayout(panel,personal,selected,feedback,box);
  columns.append(shared,personal);
  box.append(title,columns,feedback);
  return box;
}

function aliasField(panel,sensor,caption) {
  const say=lang(panel), prefs=displayPrefs(panel);
  const wrap=el("div",undefined,"alias-field");
  const label=el("label",say("Korte naam","Short name"));
  const input=el("input");
  input.maxLength=32;input.value=prefs.names?.[sensor.source] || "";
  input.placeholder=caption;input.dataset.sticky="alias-"+sensor.source;
  input.oninput=()=>{ (panel.aliasDraft ||= new Map()).set(sensor.source,input.value); };
  input.value=panel.aliasDraft?.get(sensor.source) ?? input.value;
  label.append(input);
  const feedback=el("span");feedback.setAttribute("role","status");
  const save=button(say("Bewaren","Save"),()=>{
    const names={...prefs.names};
    if(input.value.trim()) names[sensor.source]=input.value.trim();
    else delete names[sensor.source];
    panel.aliasDraft?.delete(sensor.source);
    saveDisplay(panel,{...prefs,names},feedback);
  },"button save-alias");
  save.dataset.sticky="save-alias-"+sensor.source;
  wrap.append(label,save,feedback);return wrap;
}

function saveDisplay(panel,prefs,feedback) {
  if(panel.layoutSaving){feedback.textContent=lang(panel)("Even geduld…","Please wait…");return;}
  if(panel.layoutSync)return syncLayout(panel,"save",prefs);
  panel.layoutNotice=lang(panel)("Indeling bewaard","Layout saved");
  try {
    localStorage.setItem(panel.displayKey,JSON.stringify(prefs));
    panel.displayPreferences=prefs;
    panel.render();
  } catch {feedback.textContent=panel.t.homeSaveError;}
}

function visibilityToggle(panel,card,sensor,title) {
  const {t}=panel;
  const key=sensor.source, visible=sensor.home_visible!==false;
  const pending=panel.visibilityPending ||= new Set();
  const control=button(visible?t.homeShown:t.homeHidden,async()=>{
    if(panel.batchSaving || pending.has(key) || panel.data?.climate?.visibility_error) return;
    pending.add(key);
    control.setAttribute("aria-busy","true");
    panel.visibilityFailed=null;
    try {
      await panel._hass.callWS({type:"alarmmesh/climate_visibility",source:key,visible:!visible});
    } catch {
      panel.visibilityFailed=key;
    } finally {
      pending.delete(key);
      // The subscription supplies the authoritative preference, including changes
      // made on another client. Never overwrite the measurement or its rule here.
      if(panel.isConnected && panel.page==="climate" && panel.data) {
        if(panel.visibilityFailed===key) panel.render();
        else for(const item of panel.shadowRoot.querySelectorAll(".home-visibility")) {
          if(item.dataset.sticky===control.dataset.sticky) item.setAttribute("aria-busy","false");
        }
      }
    }
  },"home-visibility");
  control.dataset.sticky="visibility-"+key;
  control.setAttribute("role","switch");
  control.setAttribute("aria-checked",String(visible));
  control.setAttribute("aria-label",[t.homeToggle,sensor.area,title].filter(Boolean).join(" · "));
  control.setAttribute("aria-busy",String(pending.has(key)));
  control.disabled=Boolean(panel.data.climate.visibility_error);
  control.title=t.homeHint;
  control.append(el("span",undefined,"visibility-track"));
  card.dataset.hiddenHome=String(!visible);
  if(panel.visibilityFailed===key) {
    const error=el("small",t.homeSaveError,"warning-text");
    error.setAttribute("role","alert");card.append(error);
  }
  return control;
}

export function unavailableReadings(climate) {
  const sources = new Set(climate.sensors.map(sensor => sensor.source));
  return climate.sensors.filter(sensor => sensor.value == null).length +
    climate.rules.filter(({rule}) => !sources.has(rule.source)).length;
}

export function renderClimate(panel, main, compact=false) {
  const {t,data}=panel, climate=data.climate;
  if (!climate || (compact && !climate.rules.length && !climate.sensors.length && !climate.error)) return;
  if (climate.error) { main.append(el("p",t.climate_storage,"notice warning-text")); return; }
  const sensors=new Map(climate.sensors.map(s=>[s.source,s]));
  const rules=new Map(climate.rules.map(row=>[row.rule.source,row]));
  const keys=[...new Set([...rules.keys(), ...sensors.keys()])];
  if(compact) {
    const visibleRules=[...rules].filter(([key])=>sensors.get(key)?.home_visible!==false);
    const hasShortcut = main.querySelector('.home-climate, [data-task="climate"]');
    if (hasShortcut && !visibleRules.length) return;
    const rulesOnly = Boolean(hasShortcut);
    const jump=button("",()=>panel.openClimate(rulesOnly ? {state:"watch"} : {}),"climate-link");
    jump.append(icon("home-thermometer-outline"),el("strong",rulesOnly?t.climateRulesLink:t.climate));
    const readings=visibleRules.sort((a,b)=>Number(b[1].active)-Number(a[1].active)).slice(0,3).map(([key,row])=>{
      const s=sensors.get(key);
      return titleFor(t,s,row)+" · "+(mismatched(s,row)?t.climateTargets:valueText(t,s))+(row.active?" · "+t.climateAbove:"");
    });
    const visible=climate.sensors.filter(s=>s.home_visible!==false).length;
    if(visibleRules.length>3) readings.push("+"+(visibleRules.length-3));
    if(!visibleRules.length || visible!==sensors.size) readings.push(t.homeCount+" · "+visible+" / "+sensors.size);
    jump.append(el("span",readings.join("  /  ")), icon("chevron-right"));
    main.append(jump); return;
  }
  const help=el("details",undefined,"climate-help");
  help.append(el("summary",t.climateExplain),el("p",t.climateAbout),el("p",t.climateAge));
  if (!keys.length) { main.append(el("p",t.climateNoSensor,"notice"),help); return; }
  const hiddenRules19=climate.rules.filter(row=>(row.rule.enabled||row.active)&&sensors.get(row.rule.source)?.home_visible===false);
  if(hiddenRules19.length){
    const box=el("details",undefined,"review19");
    const nl=panel._hass.language?.startsWith("nl");
    box.append(el("summary",(nl?"Verborgen op Woning met actieve regel":"Hidden on Home with active rule")+" · "+hiddenRules19.length));
    for(const {rule} of hiddenRules19){
      const s=sensors.get(rule.source);
      box.append(button([s.area,s.name].filter(Boolean).join(" · "),()=>openReading(panel,rule.source),"button"));
    }
    main.append(box);
  }
  const filters=panel.climateFilters ||= {};
  const chooser=el("section",undefined,"reading-chooser");
  if(sensors.size) {
    const text=el("div");
    const visible=climate.sensors.filter(s=>s.home_visible!==false).length;
    text.append(el("strong",t.homeVisibility.replace("{shown}",visible).replace("{total}",sensors.size)));
    const missing = unavailableReadings(climate);
    const totals = el("small",t.cxRule+" · "+rules.size);
    if (missing) totals.append(el("span","  ·  "+t.climateAsleep+" · "+missing,"warning-text"));
    text.append(totals);
    const mode=button("",()=>{
      panel.compactReadings=!panel.compactReadings;
      syncMode();
    },"button");
    mode.dataset.sticky="compact-readings";
    const syncMode=()=>{
      mode.replaceChildren(icon(panel.compactReadings?"view-grid-outline":"format-list-bulleted"),el("span",panel.compactReadings?t.ct_full:t.ct_compact));
      main.classList.toggle("compact-readings",!!panel.compactReadings);
    };
    syncMode();
    chooser.append(text,mode,el("small",t.ct_chooseHint,"visibility-note"));
    main.append(chooser);
  }
  const records=climateIndex(t,climate);
  const prefs=displayPrefs(panel);
  for(const record of records) if(prefs.names?.[record.key]) record.text+=" "+normalSearch(prefs.names[record.key]);
  if(panel.batchNotice) {
    const notice=el("p",panel.batchNotice,"notice");notice.setAttribute("role","status");main.append(notice);
    panel.batchNotice=null;
  }
  const hidden=r=>r.sensor?.home_visible===false;
  const showTools=keys.length>3 || records.some(hidden) || Object.values(filters).some(Boolean);
  if(climate.visibility_error) main.append(el("p",t.homeReadError,"notice warning-text"));
  const byRoom=new Map();
  for(const record of records) if(record.sensor) {
    if(!byRoom.has(record.room)) byRoom.set(record.room,[]);
    byRoom.get(record.room).push(record.sensor);
  }
  const captions=new Map();
  for(const list of byRoom.values()) for(const [key,label] of roomLabels(t,list)) captions.set(key,label);
  const results=el("div",undefined,"climate-results");
  const count=el("p",undefined,"collection-count");count.setAttribute("role","status");
  const stateBar=el("div",undefined,"climate-states");
  stateBar.setAttribute("role","group");stateBar.setAttribute("aria-label",t.climateStatus);
  const stateTests={
    "":()=>true,watch:r=>Boolean(r.row),live:r=>r.live,issue:r=>r.issue,new:r=>!r.row,hidden,
  };
  const labels={"":t.cxAll,watch:t.cxRule,live:t.cxLive,issue:t.cxAttention,new:t.cxNew,hidden:t.homeHidden};
  const picker=el("select",undefined,"climate-state-picker");
  picker.name="climate-state";picker.dataset.sticky="climate-state";
  picker.setAttribute("aria-label",t.climateStatus);
  picker.onchange=()=>{filters.state=picker.value;draw(0);};
  const pageSize=24;
  let reset,more,search,toggle;
  const pageKey=()=>JSON.stringify([filters.query,filters.room,filters.kind,filters.state]);
  const draw=(offset=panel.climatePage?.key===pageKey()?panel.climatePage.offset:0)=>{
    results.replaceChildren();
    const words=searchTerms(filters.query);
    const filtered=records.filter(r=>(!filters.kind || r.kind.label===filters.kind)
      && (!filters.room || r.room===filters.room) && words.every(word=>r.text.includes(word)));
    for(const control of stateBar.querySelectorAll(".climate-toggle")) {
      const mode=control.dataset.mode;
      const total=filtered.filter(stateTests[mode]).length;
      control.textContent=labels[mode]+" · "+total;
      control.setAttribute("aria-pressed",String(mode===(filters.state || "")));
      control.hidden=!total && mode!=="" && mode!==filters.state;
      const option=picker.options[control.dataset.index];
      option.textContent=control.textContent;option.disabled=control.hidden;
      option.selected=mode===(filters.state || "");
      if(mode==="issue" && filters.state===mode) {
        const clear=el("span",t.cxClear,"compact-clear");
        const selected=el("span",control.textContent,"wide-attention");
        control.replaceChildren(clear,selected);
      }
    }
    const matches=filtered.filter(stateTests[filters.state] || stateTests[""]);
    if(reset) {
      reset.hidden=!(filters.room || filters.kind || filters.query);
      const n=[filters.room,filters.kind].filter(Boolean).length;
      toggle.textContent=t.moreFilters+(n?" ("+n+")":"");
    }
    const groups=new Map();
    for(const record of matches) {
      if(!groups.has(record.room)) groups.set(record.room,{items:[],s:record.sensor});
      const group=groups.get(record.room);
      group.items.push(record);
    }
    const sorted=[...groups.values()].sort((a,b)=>(b.s?.floor?.level??-Infinity)-(a.s?.floor?.level??-Infinity)||a.items[0].place.localeCompare(b.items[0].place));
    offset=Math.min(offset,Math.max(0,Math.floor((matches.length-1)/pageSize)*pageSize));
    panel.climatePage={key:pageKey(),offset};
    const end=Math.min(matches.length,offset+pageSize);
    count.textContent=t.cxShowing+" · "+(matches.length>pageSize?(offset+1)+"–"+end+" / ":"")+matches.length;
    if(matches.some(r=>r.sensor)) results.append(arrangeReadings(panel,matches));
    if(!matches.length) results.append(el("p",t.noFilterResults,"notice"));
    cue.hidden=filters.state!=="issue";
    cue.querySelector("span").textContent=t.cxAttentionHint;
    const turn=next=>{
      draw(next);
      count.tabIndex=-1;count.focus({preventScroll:true});count.scrollIntoView({block:"center"});
    };
    const pages=position=>{
      const nav=el("div",undefined,"climate-pages");
      for(const [text,next] of [[t.cxPrev,offset-pageSize],[t.cxNext,end]]) {
        const action=button(text,()=>turn(next));
        action.disabled=next<0 || next>=matches.length;
        action.dataset.sticky="climate-page-"+position+"-"+next;
        nav.append(action);
      }
      return nav;
    };
    if(matches.length>pageSize) results.append(pages("top"));
    let index=0;
    for(const {items} of sorted) {
      const part=items.slice(Math.max(0,offset-index),Math.max(0,end-index));
      index+=items.length;
      if(!part.length) continue;
      const section=el("section",undefined,"climate-room");
      const heading=el("h2",items[0].place);
      heading.prepend(icon("floor-plan"));
      const grid=el("div",undefined,"climate-grid");
      for(const {key,sensor,row,kind,title:name,issue} of part) {
        const card=el("article",undefined,"notice climate-card");
        card.dataset.active=String(Boolean(row?.active));
        card.dataset.issue=String(issue);
        const top=el("div",undefined,"reading-head");
        const caption=prefs.names?.[key] || captions.get(key) || name;
        const title=el("h3",caption);title.prepend(icon(kind.symbol));
        if(sensor) {
          const info=el("details",undefined,"reading-source");
          info.dataset.source=key;
          const link=el("summary");
          link.title=t.homeSource;
          link.setAttribute("aria-label",caption+" · "+t.homeSource);
          link.dataset.sticky="reading-source-"+key;
          link.append(title);
          info.append(link,el("small",[sensor.name,sensor.entity].filter(Boolean).join(" · ")));
          info.append(aliasField(panel,sensor,captions.get(key) || name));
          top.append(info,visibilityToggle(panel,card,sensor,caption));
        } else top.append(title);
        card.append(top);
        if(!sensor) card.append(el("small",key));
        const reading=el("div",undefined,"climate-reading");
        if(sensor?.value!=null) reading.append(el("strong",valueText(t,sensor),"climate-value"));
        reading.append(el("span",status(t,row,sensor),sensor?.value==null?"warning-text":""));
        card.append(reading);
        if(sensor?.value==null && !mismatched(sensor,row)) card.append(el("small",row && sensor?t.cxOffline:t.cxDisabled));
        if(row && row.feedback && issue && sensor?.value!=null) card.append(el("small",t.cxAction,"warning-text"));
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
        const open=preview=>openReading(panel,key,preview);
        const edit=button(row?t.climateEdit:t.climateSetup,()=>open(false),row?"button":"button primary");
        edit.dataset.sticky="climate-edit-"+key;
        actions.append(edit);
        const mini=sensor && miniHistory(panel,sensor);
        if(sensor) actions.append(trendButton(panel,sensor),mini.control);
        if(row) {
          const preview=button(t.climatePreview,()=>open(true));
          preview.dataset.sticky="climate-practice-"+key;
          actions.append(preview);
        }
        card.append(actions);if(mini)card.append(mini.result);grid.append(card);
      }
      section.append(heading,grid);results.append(section);
    }
    if(matches.length>pageSize) results.append(pages("bottom"));
  };
  if(showTools) {
    const bar=el("div",undefined,"filter-bar climate-filters");
    const field=(label,key,items)=>panel.filterField(bar,label,"climate-"+key,filters[key] || "",items,value=>{filters[key]=value;draw(0);});
    search=field(t.cxSearch,"query");
    more=el("details",undefined,"more-filters");
    toggle=el("summary",t.moreFilters);
    toggle.dataset.sticky="climate-filters";
    more.append(toggle);
    field(t.climateMetric,"kind",[...new Set(records.map(r=>r.kind.label))].map(l=>[l,l]));
    field(t.room,"room",[...new Map(records.map(r=>[r.room,r.place]))]);
    const extra=el("div",undefined,"filter-bar climate-extra");
    extra.append(...[...bar.children].slice(1));
    reset=button(t.clearFilters,()=>{
      for(const field of bar.querySelectorAll("input,select")) field.value="";
      for(const key of Object.keys(filters)) filters[key]="";
      draw(0);more.open=false;search.focus();
    },"button reset-filters");
    reset.dataset.sticky="climate-clear";
    more.append(extra);
    bar.append(more,reset);main.append(bar);
  }
  if(showTools) {
    for(const mode of Object.keys(labels)) {
      const action=button("",()=>{filters.state=filters.state===mode?"":mode;draw(0);},"button climate-toggle");
      const option=el("option");
      option.value=mode;
      action.dataset.index=String(picker.options.length);
      picker.append(option);
      action.dataset.mode=mode;action.dataset.sticky="climate-mode-"+mode;
      stateBar.append(action);
    }
    stateBar.prepend(picker);main.append(stateBar);
  }
  const cue=el("div",undefined,"climate-cue");
  cue.append(icon("information-outline"),el("span"));
  help.append(el("p",rules.size?t.cxTip:t.cxIntro));
  main.append(cue,count,results,help);draw();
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
    const text=label+" · "+scriptLabel((a.scripts || []).find(s=>s.entity_id===item.id) || {entity_id:item.id});
    return text+(missing(item.id)?" · "+t.climateAsleep:row.scripts_paused?" · "+t.climatePaused:"");
  };
  const then=[];
  if(!r.enabled) {
    then.push(t.climateNoAction);
    if(r.phones.length || r.start || r.device) {
      const configured=targets(t,r,a,climate).slice(1);
      then.push(t.ct_selectedOff,...configured,t.ct_selectedHelp);
    }
  }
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
      else if(!row.active && deviceState(t,equipment,r.device)) then.push(deviceState(t,equipment,r.device));
    }
  }
  step(t.climateTrigger,then);
  if(!r.enabled && then.length>1) {
    flow.lastElementChild.classList.add("ct-configured-off");
    if(row.missing.length) flow.lastElementChild.append(el("small",t.climateTargets+" · "+row.missing.join(", "),"warning-text"));
  }
  const end=[t.climateLogEnd];
  if(r.enabled && r.recovery) end.push(row.active && !row.started?t.climateNoStart:target(r.recovery,t.climateRecovery),t.climateHelp);
  if(r.enabled && r.device) {
    const dev=climate.equipment?.find(i=>i.id===r.device.id);
    const skip=missing(r.device.id)||!dev||row.scripts_paused||(row.active?!row.device_owned:Boolean(deviceState(t,dev,r.device)));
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
  form.append(bounds,el("small",t.climateTime),el("h3",t.climateThen),el("small",t.cxDirect));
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
    for(const script of a.scripts || []) {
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
    const s=(a.scripts || []).find(item=>item.entity_id===fields[key].value);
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
    for(const conflict of overlaps(r,data.climate.rules)) {
      const match=data.climate.sensors.find(s=>s.source===conflict.rule.source);
      preview.append(el("p",(panel._hass.language?.startsWith("nl")?"Zelfde actie tijdens overlappende uren. Controleer ook ":"Same action during overlapping hours. Also check ")+(match?.name||conflict.rule.source),"warning-text"));
    }
    if(!r.enabled && (r.phones.length || r.device || r.start)) preview.append(el("strong",t.climateNoAction));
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

export function overlaps(rule,rows){
  const spans=r=>r.from===r.until?[["00:00","24:00"]]:r.from<r.until?[[r.from,r.until]]:[[r.from,"24:00"],["00:00",r.until]];
  const targets=r=>[r.device?.id,r.start?.id,r.recovery?.id].filter(Boolean);
  return rule.enabled?rows.filter(({rule:r})=>r.enabled&&r.source!==rule.source&&
    targets(r).some(id=>targets(rule).includes(id))&&
    spans(r).some(([a,b])=>spans(rule).some(([c,d])=>a<d&&c<b&&a<b&&c<d))):[];
}
