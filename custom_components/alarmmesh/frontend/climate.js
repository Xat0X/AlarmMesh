import { el, icon, button } from "./ui.js?v=0.2.0-beta.1";

export const climateText = {
  nl: {
    climate:"Binnenklimaat", category_climate:"Binnenklimaat", activity_co2:"CO₂",
    activity_co2_phone:"CO₂ · Telefoon", activity_co2_script:"CO₂ · Ventilatie",
    activity_result_co2_high:"Boven de ingestelde CO₂-grens",
    climateHint:"Volg CO₂ per ruimte. Kies zelf wanneer je een bericht wilt of de ventilatie wilt starten.",
    climateOpen:"CO₂ bekijken", climateSetup:"Regel instellen", climateEdit:"Wijzigen", climateSave:"Regel bewaren",
    climateAbout:"CO₂ (koolstofdioxide) is een meting van het binnenklimaat. Koolmonoxide (CO) heeft een aparte alarmroute. Bij CO₂ stuurt AlarmMesh geen sirenes aan.",
    climateMode:"Alleen volgen", climateEnabled:"Acties aan", climateOff:"Automatische acties uit",
    climateOn:"Stuur berichten en voer gekozen scripts uit", climateMissing:"Geen recente meting in ppm",
    climateLost:"Sensor ontbreekt", climateAbove:"Grens overschreden", climateWaiting:"Wachttijd loopt",
    climateOutside:"Buiten het tijdvenster", climateWatch:"Volgt metingen", climateAllDay:"Hele dag",
    climatePaused:"Ventilatiescripts zijn geblokkeerd tijdens een rook-, hitte-, gas- of CO-alarm.",
    climateExplain:"Hoe werkt CO₂-bewaking?", climateAboveFor:"min boven", climateBelow:"Herstel bij", climateOrLower:"of lager",
    climateWhen:"Wanneer", climateHigh:"Boven (ppm)", climateLow:"Herstel bij of onder (ppm)",
    climateDuration:"Aaneengesloten minuten", climateFrom:"Vanaf", climateTo:"Tot", climateTime:"Lokale tijd van Home Assistant. Gelijke tijden gelden voor de hele dag.",
    climateThen:"Wat mag er gebeuren?", climateStart:"Ventilatiescript", climateRecovery:"Script bij herstel",
    climateNone:"Geen script", climatePhones:"Telefoons · gewone melding", climateNoPhone:"Geen telefoons beschikbaar",
    climateHelp:"Kies bestaande Home Assistant-scripts. Controleer wat ze doen. Een herstelscript loopt alleen na een geaccepteerde start en kan ook buiten het tijdvenster lopen.",
    climatePreview:"Stille oefening", climateQuiet:"Voorbeeld. Er wordt niets uitgevoerd of verstuurd.",
    climateStop:"Uitschakelen of verwijderen stopt een lopend script niet. Controleer de ventilatie zelf.",
    climateConfirm:"Ik bevestig deze automatische acties", climateDelete:"Regel verwijderen",
    climateRemove:"Ja, regel verwijderen", climateUnused:"Nog geen regel", climateTargets:"Controleer deze doelen",
    climateNoSensor:"Kies een CO₂-sensor in Home Assistant die meet in ppm.", climateSaveDisabled:"Acties uitzetten",
    climateAge:"Na 30 minuten zonder meting vervalt de wachttijd. Die begint opnieuw bij de volgende hoge meting.",
    climate_invalid:"Controleer de grenzen, wachttijd en acties. De herstelgrens moet lager zijn. Kies voor automatische acties minstens één telefoon of een startscript.",
    climate_confirm:"Bevestig de acties vóór het bewaren.", climate_changed:"De instellingen zijn veranderd. Open de regel opnieuw.",
    climate_active:"Deze overschrijding loopt nog. Wacht op herstel of zet de acties uit.",
    climate_unavailable:"Controleer de meting en de gekozen telefoons en scripts.",
    climate_storage:"Opslagfout. Automatische klimaatacties zijn onderbroken.", climateOk:"Home Assistant heeft de opdracht aanvaard. Uitvoering is niet bevestigd.",
  },
  en: {
    climate:"Indoor climate", category_climate:"Indoor climate", activity_co2:"CO₂",
    activity_co2_phone:"CO₂ · Phone", activity_co2_script:"CO₂ · Ventilation",
    activity_result_co2_high:"CO₂ above the configured threshold",
    climateHint:"Track CO₂ by room. Choose when to get a message or start ventilation.",
    climateOpen:"View CO₂", climateSetup:"Set up rule", climateEdit:"Edit", climateSave:"Save rule",
    climateAbout:"CO₂ (carbon dioxide) is an indoor climate reading. Carbon monoxide (CO) has a separate alarm route. AlarmMesh never triggers sirens for CO₂.",
    climateMode:"Monitor only", climateEnabled:"Actions on", climateOff:"Automatic actions off",
    climateOn:"Send messages and run selected scripts", climateMissing:"No recent reading in ppm",
    climateLost:"Missing sensor", climateAbove:"Threshold exceeded", climateWaiting:"Waiting for sustained reading",
    climateOutside:"Outside schedule", climateWatch:"Monitoring", climateAllDay:"All day",
    climatePaused:"Ventilation scripts are blocked during smoke, heat, gas or CO alarms.",
    climateExplain:"How does CO₂ monitoring work?", climateAboveFor:"min above", climateBelow:"Recover at", climateOrLower:"or below",
    climateWhen:"When", climateHigh:"Above (ppm)", climateLow:"Recover at or below (ppm)",
    climateDuration:"Consecutive minutes", climateFrom:"From", climateTo:"Until", climateTime:"Home Assistant local time. Matching times mean all day.",
    climateThen:"What should happen?", climateStart:"Ventilation script", climateRecovery:"Recovery script",
    climateNone:"No script", climatePhones:"Phones · ordinary notification", climateNoPhone:"No phones available",
    climateHelp:"Select existing Home Assistant scripts. Check what they do. Recovery runs only after an accepted start and can run outside the schedule.",
    climatePreview:"Silent practice", climateQuiet:"Preview only. Nothing is sent or run.",
    climateStop:"Disabling or deleting a rule will not stop a running script. Check ventilation yourself.",
    climateConfirm:"I confirm these automatic actions", climateDelete:"Delete rule",
    climateRemove:"Yes, delete rule", climateUnused:"No rule yet", climateTargets:"Review these targets",
    climateNoSensor:"Choose a CO₂ sensor in Home Assistant that measures in ppm.", climateSaveDisabled:"Turn off actions",
    climateAge:"After 30 minutes without a report, the timer resets. A fresh high reading starts the timer again.",
    climate_invalid:"Check thresholds, duration and actions. Recovery must be lower. For automatic actions select a phone or a start script.",
    climate_confirm:"Confirm the actions before saving.", climate_changed:"Settings changed. Reopen this rule.",
    climate_active:"This reading is still elevated. Wait for recovery or turn off actions.",
    climate_unavailable:"Check the reading and the selected phones and scripts.",
    climate_storage:"Storage failed. Automatic climate actions are paused.", climateOk:"Home Assistant accepted the request. Execution is unconfirmed.",
  },
};

function schedule(t, r) {
  return r.from === r.until ? t.climateAllDay : r.from + " – " + r.until;
}

function summary(t, r) {
  const box = el("div", undefined, "climate-summary");
  for (const [symbol,line] of [
    ["clock-outline",schedule(t,r)],
    ["trending-up",r.minutes+" "+t.climateAboveFor+" "+r.high+" ppm"],
    ["trending-down",t.climateBelow+" "+r.low+" ppm "+t.climateOrLower],
  ]) {
    const row=el("span",line);
    row.prepend(icon(symbol));
    box.append(row);
  }
  return box;
}

function status(t, row, sensor) {
  if (sensor?.value == null) return t.climateMissing;
  if (!row) return t.climateUnused;
  return row.active ? t.climateAbove : row.pending ? t.climateWaiting :
    row.inside ? t.climateWatch : t.climateOutside;
}

function targets(t, r, automation) {
  const names = r.phones.map(p => automation.recipients.find(a=>a.service===p.id)?.name || p.id);
  const items = [r.enabled ? t.climateEnabled : t.climateOff];
  if (names.length) items.push(t.climatePhones + " · " + names.join(", "));
  for (const [field,label] of [["start",t.climateStart],["recovery",t.climateRecovery]]) {
    const id = r[field]?.id;
    if (id) items.push(label + " · " + (automation.scripts.find(s=>s.entity_id===id)?.name || id));
  }
  return items;
}

export function renderClimate(panel, main, compact=false) {
  const {t, data} = panel, climate = data.climate;
  if (!climate || (!climate.error && compact && !climate.rules.length)) return;
  if (climate.error) { main.append(el("p",t.climate_storage,"notice warning-text")); return; }
  const sensors = new Map(climate.sensors.map(s=>[s.source,s]));
  const rules = new Map(climate.rules.map(row=>[row.rule.source,row]));
  const keys = new Set([...rules.keys(), ...sensors.keys()]);
  if (compact) {
    const jump = button("",()=>panel.go("climate"),"climate-link");
    jump.append(icon("molecule-co2"),el("strong",t.climate));
    const readings = [...rules].map(([key,row])=>{
      const sensor = sensors.get(key);
      const note = row.active ? " · " + t.climateAbove : "";
      return (sensor?.name || t.climateLost) + " · " + (sensor?.value == null ? t.climateMissing : sensor.value+" ppm") + note;
    });
    jump.append(el("span",readings.join("  /  ")), icon("chevron-right"));
    main.append(jump);
    return;
  }
  const help=el("details",undefined,"climate-help");
  help.append(el("summary",t.climateExplain),el("p",t.climateAbout),el("p",t.climateAge));
  if (!keys.size) main.append(el("p",t.climateNoSensor,"notice"));
  const grid=el("div",undefined,"climate-grid");
  for (const key of keys) {
    const sensor=sensors.get(key), row=rules.get(key);
    const card=el("section",undefined,"notice climate-card");
    card.dataset.active=String(Boolean(row?.active));
    const name=sensor?.name || t.climateLost;
    const heading=el("h2",name);
    heading.prepend(icon("molecule-co2"));
    if (sensor) heading.title=sensor.entity;
    card.append(heading);
    if(!sensor || climate.sensors.some(s=>s.source!==key && s.name===name))
      card.append(el("small",sensor?.entity || key));
    const reading=el("div",undefined,"climate-reading");
    if (sensor?.value != null) reading.append(el("strong",sensor.value+" ppm","climate-value"));
    reading.append(el("span",status(t,row,sensor)));
    card.append(reading);
    if (row?.active && sensor?.value == null) card.append(el("p",t.climateAbove,"warning-text"));
    if (row) {
      card.append(summary(t,row.rule),el("strong",row.rule.enabled?t.climateEnabled:t.climateMode));
      if (row.scripts_paused && row.rule.start) card.append(el("p",t.climatePaused,"warning-text"));
      if (row.missing.length) card.append(el("p",t.climateTargets+" · "+row.missing.join(", "),"warning-text"));
    }
    const actions=el("div",undefined,"climate-buttons");
    const open=preview=>panel.openDialog({kind:"climate",id:key,name,row,preview,revision:climate.revision});
    actions.append(button(row?t.climateEdit:t.climateSetup,()=>open(false),"button primary"));
    if (row) actions.append(button(t.climatePreview,()=>open(true)));
    card.append(actions); grid.append(card);
  }
  main.append(grid,help);
}

export function climateDialog(panel,dialog,detail) {
  const {t,data}=panel, a=data.automation;
  if (detail.preview) {
    detail.row = data.climate?.rules.find(row=>row.rule.source===detail.id);
    if (!detail.row) { panel.closeDialog(); return; }
  }
  const current=detail.row?.rule;
  dialog.append(el("h2",detail.name));
  if (detail.preview) {
    dialog.append(el("h3",t.climatePreview),el("p",t.climateQuiet,"notice"),summary(t,current));
    for (const line of targets(t,current,a)) dialog.append(el("p",line));
    if(detail.row.scripts_paused && current.start) dialog.append(el("p",t.climatePaused,"warning-text"));
    if(detail.row.missing.length) dialog.append(el("p",t.climateTargets+" · "+detail.row.missing.join(", "),"warning-text"));
    dialog.append(el("p",t.climateHelp));
    return;
  }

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
  field(bounds,"high",t.climateHigh,"number",current?.high ?? "",{min:2,max:1000000});
  field(bounds,"low",t.climateLow,"number",current?.low ?? "",{min:1,max:999999});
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
    selected.push([field(phones,p.service,p.name,"checkbox",checked),target]);
  }
  if(!selected.length) phones.append(el("small",t.climateNoPhone));
  form.append(phones);
  for(const [key,label] of [["start",t.climateStart],["recovery",t.climateRecovery]]) {
    const list=field(form,key,label,"select");
    const none=el("option",t.climateNone);none.value="";list.append(none);
    for(const script of a.scripts) {
      const o=el("option",script.name);o.value=script.entity_id;
      if(current?.[key]?.identity===script.identity && current[key].id===script.entity_id) o.selected=true;
      list.append(o);
    }
  }
  if(detail.row?.missing.length) form.append(el("p",t.climateTargets+" · "+detail.row.missing.join(", "),"warning-text"));
  form.append(el("small",t.climateHelp),el("small",t.climatePaused));
  const enabled=field(form,"enabled",t.climateOn,"checkbox",current?.enabled);
  const preview=el("div",undefined,"notice climate-review");
  form.append(preview);
  const confirm=field(form,"confirm",t.climateConfirm,"checkbox",false);
  const error=el("p",undefined,"warning-text");error.setAttribute("role","alert");
  const script=key=>{
    const s=a.scripts.find(item=>item.entity_id===fields[key].value);
    return s ? {id:s.entity_id,identity:s.identity} : null;
  };
  const draft=()=>({metric:"co2",source:detail.id,high:Number(fields.high.value),low:Number(fields.low.value),
    minutes:Number(fields.minutes.value),from:fields.from.value,until:fields.until.value,enabled:!!enabled.checked,
    phones:selected.filter(([input])=>input.checked).map(([,p])=>p),start:script("start"),recovery:script("recovery")});
  const update=event=>{
    if (event?.target===confirm) return;
    confirm.checked=false;confirm.parentElement.hidden=!enabled.checked;
    const r=draft();
    preview.replaceChildren(el("strong",t.climatePreview),el("p",t.climateQuiet));
    if(r.high && r.low) preview.append(summary(t,r));
    for(const line of targets(t,r,a)) preview.append(el("p",line));
    error.textContent="";
  };
  form.addEventListener("input",update); form.addEventListener("change",update); update();
  const submit=el("button",t.climateSave,"button primary");submit.type="submit";
  const send=async(rule,confirmed)=>{
    if(detail.busy || !panel.data || panel.detail!==detail) return;
    detail.busy=true; submit.disabled=true;
    try {
      await panel._hass.callWS({type:"alarmmesh/climate",revision:detail.revision,source:detail.id,rule,confirmed});
      if(panel.detail===detail) panel.closeDialog();
    } catch(e) { error.textContent=t[e.code] || t.error; }
    finally { detail.busy=false; submit.disabled=false; }
  };
  form.addEventListener("submit",event=>{
    event.preventDefault();
    const r=draft();
    if(r.low<1 || r.high<=r.low || r.minutes<1 || (r.enabled && !r.phones.length && !r.start) ||
       (r.recovery && (!r.start || r.start.id===r.recovery.id))) {error.textContent=t.climate_invalid;return;}
    if(r.enabled && !confirm.checked) {error.textContent=t.climate_confirm;return;}
    send(r,!!confirm.checked);
  });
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
