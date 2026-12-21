import { el, icon, button } from "./ui.js?v=0.2.0-beta.10";

// All examples are editable drafts. They never select an output or enable actions.
const labels = {
  examples:["Begin met een voorbeeld","Start with an example"],
  editable:["Pas de waarden aan je situatie aan. Acties blijven uit.","Adjust the values to suit your home. Actions stay off."],
  custom:["Zelf instellen","Custom"],
  bedroom:["Slaapkamer ventileren","Ventilate a bedroom"],
  moisture:["Vocht bewaken","Watch humidity"],
  hot:["Oververhitting voorkomen","Watch for overheating"],
  frost:["Vorst bewaken","Watch for frost"],
  air:["Luchtkwaliteit bewaken","Watch air quality"],
  device:["Apparaat","Device"],
  command:["Bij overschrijding","When triggered"],
  speed:["Ventilatorstand bij ingeschakelde airco","Fan speed while AC is running"],
  fanMode:["Alleen ventilatorsnelheid aanpassen","Change fan speed only"],
  percentage:["Ventilatorsnelheid (%)","Fan speed (%)"],
  startSpeed:["Als de airco uitstaat","If the AC is off"],
  stayOff:["Uit laten","Keep off"],
  wake:["Alleen ventileren","Fan only"],
  unknownSpeed:["Huidige snelheid onbekend. Herstellen kan niet, dus de opdracht wordt overgeslagen.","Current speed unknown. The command will be skipped because restoration is unavailable."],
  offHint:["De airco blijft uit. Kies een startstand om alleen te ventileren.","AC stays off. Choose a start speed to run in fan-only mode."],
  noWake:["Geen aparte ventilatiestand. De airco blijft uit.","Fan-only mode unavailable. The AC stays off."],
  currentMode:["Huidige stand behouden","Keep current mode"],
  ifOff:["Indien uit","If off"],
  fanSpeed:["Ventilatorsnelheid","Fan speed"],
  selectedOff:["Gekozen, maar automatische acties staan uit","Selected, but automatic actions are off"],
  selectedHelp:["Wil je dit echt uitvoeren? Open de regel, zet automatische acties aan en bevestig je keuze.","To run these actions, edit the rule, turn on automatic actions and confirm."],
  otherList:["Standaardtelefoons gelden alleen voor melders zonder groep. Een telefoon in beide lijsten krijgt voor hetzelfde incident één melding.","Default phones only apply to ungrouped detectors. A phone on both lists gets one notification for the same incident."],
  clearDefaults:["Standaardkeuze wissen","Clear default selection"],
  clearHelp:["Controleer de keuze en bewaar om te wissen. Groepsleden blijven geselecteerd. Overgenomen geluidsprofielen kunnen wijzigen.","Review and save to clear. Group recipients stay selected. Inherited sound profiles may change."],
  noDefaults:["Geen standaardtelefoons gekozen","No default phones selected"],
  groupOnly:["Alleen de groep en de bijbehorende instellingen worden verwijderd. De melders blijven in Home Assistant.","Only the group and its settings will be removed. Detectors stay in Home Assistant."],
  compact:["Compacte lijst","Compact list"],
  full:["Volledige kaarten","Full cards"],
  chooseHint:["Gebruik de schakelaar op elke kaart. Verborgen metingen blijven actief voor je regels.","Use the switch on each card. Hidden readings still work in your rules."],
  versions:["Paneel en integratie hebben verschillende versies. Herstart Home Assistant na een update en herlaad dit venster.","Panel and integration versions differ. Restart Home Assistant after updating, then reload this window."],
  reload:["Paneel herladen","Reload panel"],
  direct:["Apparaat bedienen","Control a device"],
  choose:["Kies een apparaat","Choose a device"],
  unavailable:["Niet beschikbaar","Unavailable"],
  deviceHelp:["Kies een ventilator, luchtreiniger, ontvochtiger of airco. Voor andere apparaten kun je een script gebruiken.","Choose a fan, air purifier, dehumidifier or AC. For other equipment, use a script."],
  none:["Geen geschikt apparaat gevonden. Controleer de beschikbaarheid in Home Assistant.","No compatible device found. Check availability in Home Assistant."],
  reserved:["In gebruik door een andere regel","Used by another rule"],
  cool:["Koelen met de ingestelde temperatuur","Cool at the existing setpoint"],
  power:["Inschakelen","Turn on"],
  restore:["Vorige stand herstellen","Restore previous mode"],
  turnOff:["Terug uitschakelen","Turn back off"],
  leave:["Niets wijzigen","Leave unchanged"],
  restoreHint:["Alleen na een bevestigde start door deze regel. Controleer het apparaat zelf na een wijziging, verbindingsverlies of herstart.","Only after a confirmed start by this rule. Check the device after changes, connection loss or restart."],
  already:["De gewenste stand is al actief. Er volgt dan geen start of herstel.","Already in the requested mode. No start or restore would be sent."],
  scripts:["Home Assistant-scripts","Home Assistant scripts"],
  noneRoute:["Geen apparaat","No device"],
  route:["Bediening","Control"],
  enable:["Gekozen acties automatisch uitvoeren","Run selected actions automatically"],
  pause:["Apparaten en scripts zijn gepauzeerd tijdens een rook-, hitte-, gas- of CO-alarm.","Devices and scripts are paused during a smoke, heat, gas or CO alarm."],
  busy:["Dit apparaat is al gekoppeld aan een andere actieve klimaatregel. Kies een ander apparaat.","Another enabled climate rule already uses this device. Choose another device."],
  status:["Laatste opdracht","Last request"],
  noRestore:["Geen herstelopdracht. Controleer de stand zelf.","No restore command. Check the device yourself."],
  sent:["Verstuurd · wacht op terugmelding","Sent · waiting for feedback"],
  confirmed:["Bevestigd door Home Assistant","Confirmed by Home Assistant"],
  failed:["Mislukt · controleer het apparaat","Failed · check the device"],
  unconfirmed:["Onbevestigd · controleer de stand","Unconfirmed · check the device"],
  skipped:["Overgeslagen · voorwaarden niet vervuld","Skipped · conditions not met"],
  same:["Overgeslagen · stond al zo","Skipped · already in this mode"],
  override:["Stand gewijzigd of verbinding verloren · geen automatisch herstel","Setting changed or connection lost · no automatic restore"],
  now:["Huidige situatie","Current conditions"],
  sandbox:["Wat als…","What if…"],
  example:["Fictieve meting","Simulated reading"],
  elapsed:["Duur in minuten","Duration in minutes"],
  clock:["Starttijd","Start time"],
  testHelp:["Probeer een nieuwe gebeurtenis uit. Bestaande regels blijven werken.","Try a new event. Saved rules keep running."],
  invalid:["Vul een geldige meting, tijd en duur in.","Enter a valid reading, time and duration."],
  fires:["Voorwaarden bereikt om","Conditions met at"],
  wait:["Nog te wachten","Time remaining"],
  tooShort:["De wachttijd past niet meer in dit tijdvenster.","Not enough time left in this schedule."],
  outside:["De gekozen start ligt buiten het tijdvenster. Kies een starttijd binnen het venster.","The start is outside the schedule. Choose a time inside it."],
  idle:["Geen start in dit voorbeeld.","No start in this example."],
  ifClear:["Daarna bij herstel","Then on recovery"],
  result:["Uitkomst van de oefening","Practice result"],
  restart:["Opnieuw beginnen","Start over"],
  noTransfer:["De meting is een voorbeeld. Je sensor is nu niet beschikbaar.","This value is simulated. The sensor is currently unavailable."],
  paused:["Overgeslagen · veiligheidsalarm actief","Skipped · safety alarm active"],
  missing:["Overgeslagen · apparaat niet beschikbaar","Skipped · device unavailable"],
  unowned:["Overgeslagen · geen bevestigde, ongewijzigde start","Skipped · no confirmed, unchanged start"],
  logSent:["Opdracht verstuurd","Command sent"],
  logAccepted:["Verstuurd · uitvoering niet bevestigd","Sent · execution unconfirmed"],
  logFailed:["Mislukt","Failed"],
  logSkipped:["Overgeslagen","Skipped"],
  logUnknown:["Onbevestigd","Unconfirmed"],
  clockHelp:["Tijden zijn lokaal. De oefening gaat uit van doorlopende metingen.","Times are local. This example assumes continuous readings."],
};
export function installTools(text,lang) {
  for(const [key,pair] of Object.entries(labels)) text["ct_"+key]=pair[lang==="nl"?0:1];
  text.climate_busy=text.ct_busy;
  text.climateOn=text.ct_enable;
  text.climatePaused=text.ct_pause;
  for(const status of ["confirmed","unconfirmed","failed","skipped","override","already","sent","paused","missing","unowned"])
    text["activity_result_climate_"+status]=text["ct_"+({already:"same"}[status]||status)];
}

const airValues={pm1:[15,10],pm25:[25,15],pm10:[50,30],voc:[500,300],voc_mg:[0.5,0.3],
  voc_ppb:[300,200],voc_ppm:[0.3,0.2],voc_index:[150,100],nox_index:[100,50]};
function presets(key) {
  if(key==="co2") return [["bedroom",1200,900,10,"22:00","07:00"]];
  if(key==="humidity") return [["moisture",65,60,10]];
  if(key==="temperature" || key==="temperature_f") {
    const temp=x=>key==="temperature_f"?Math.round((32+x*1.8)*10)/10:x;
    return [["hot",temp(27),temp(24),10],["frost",temp(4),temp(7),5]];
  }
  return airValues[key]?[["air",...airValues[key],10]]:[];
}
export function examples(t,form,fields,metric) {
  const options=presets(metric);
  if(!options.length) return;
  const box=el("section",undefined,"ct-examples");
  const buttons=el("div",undefined,"ct-actions");
  box.append(el("strong",t.ct_examples),buttons,el("small",t.ct_editable));
  form.prepend(box);
  const mark=key=>{
    for(const b of buttons.children) b.setAttribute("aria-pressed",String(key===b.dataset.preset));
  };
  for(const [key,start,end,minutes=5,from="00:00",until="00:00"] of [...options,["custom"]]) {
    const choose=button("",()=>{
      fields.high.value=start??"";
      fields.low.value=end??"";
      fields.direction.value=start<end?"below":"above";
      fields.minutes.value=minutes;
      fields.from.value=from;
      fields.until.value=until;
      fields.enabled.checked=false;
      form.dispatchEvent(new Event("input",{bubbles:true}));
      mark(key);
    },"button");
    choose.dataset.preset=key;
    choose.append(icon(({hot:"thermometer",frost:"snowflake",bedroom:"weather-night",custom:"pencil-outline",moisture:"water-outline"})[key]||"air-filter"),el("span",t["ct_"+key]));
    buttons.append(choose);
  }
  mark("custom");
  form.addEventListener("input",e=>{if(e.target.closest?.(".climate-bounds"))mark("custom");});
}

function option(select,value,label,selected=false,disabled=false) {
  const o=el("option",label);o.value=value;o.selected=selected;o.disabled=disabled;select.append(o);
}
export function equipmentEditor(t,climate,form,field,current,source) {
  const items=climate.equipment||[];
  const route=field(form,"control",t.ct_route,"select");
  for(const [id,label] of [["none",t.ct_noneRoute],["device",t.ct_direct],["script",t.ct_scripts]])
    option(route,id,label,id===(current?.device?"device":current?.start?"script":"none"));
  const body=el("section",undefined,"ct-equipment");
  const select=field(body,"equipment",t.ct_device,"select");
  const hint=el("small");
  const action=field(body,"device_action",t.ct_command,"select");
  const speed=field(body,"fan_mode",t.ct_speed,"select");
  const wake=field(body,"start_speed",t.ct_startSpeed,"select");
  const percent=field(body,"percentage",t.ct_percentage,"number","",{min:1,max:100,step:1});
  const after=field(body,"after",t.climateEnd,"select");
  const explanation=el("small",t.ct_restoreHint);
  body.append(hint,explanation);
  form.append(body);
  const prev=current?.device;
  const match=items.find(i=>prev && ["id","identity","device"].every(k=>prev[k]===i[k]) &&
    (prev.action==="fan_mode" ? i.fan_modes?.includes(prev.speed) && (!prev.start_speed || i.fan_only && i.fan_modes.includes(prev.start_speed)) :
      prev.action==="percentage" ? "percentage" in i : prev.action===i.action));
  option(select,"",prev&&!match?prev.id+" · "+t.ct_unavailable:t.ct_choose,!match);
  const busy=i=>climate.rules.some(({rule:r})=>r.source!==source && r.enabled && r.device?.device===i.device);
  for(const item of items) {
    const name=items.some(i=>i!==item && i.name===item.name)?item.name+" · "+item.id:item.name;
    option(select,item.id,name+(busy(item)?" · "+t.ct_reserved:""),match===item,busy(item));
  }
  option(after,"restore",t.ct_restore,prev?.after!=="leave");
  option(after,"leave",t.ct_leave,prev?.after==="leave");
  const scripts=el("div",undefined,"ct-equipment");
  form.append(scripts);
  let last;
  const show=(input,visible,required=visible)=>{
    input.parentElement.hidden=!visible;
    input.disabled=!visible;
    input.required=required;
  };
  const choice=()=>{
    const item=items.find(i=>i.id===select.value);
    if(route.value!=="device" || !item || busy(item)) return null;
    const {id,identity,device}=item;
    const target={id,identity,device,action:action.value,after:after.value};
    if(target.action==="fan_mode") {
      if(!speed.value) return null;
      target.speed=speed.value;
      if(item.fan_only && wake.value) target.start_speed=wake.value;
    } else if(target.action==="percentage") {
      if(!percent.value || !percent.validity.valid) return null;
      target.speed=Number(percent.value);
    }
    return target;
  };
  const refresh=()=>{
    const active=route.value==="device";
    body.hidden=!active;scripts.hidden=route.value!=="script";
    select.required=active;
    const item=items.find(i=>i.id===select.value);
    if(item!==last) {
      last=item;
      for(const field of [action,speed,wake]) field.replaceChildren();
      const saved=item && item===match?prev:null;
      percent.value=saved?.action==="percentage"?saved.speed:"";
      if(item) {
        if(item.action!=="fan_mode") option(action,item.action,item.action==="cool"?t.ct_cool:t.ct_power);
        if("percentage" in item) option(action,"percentage",t.ct_fanSpeed,saved?.action==="percentage");
        if(item.fan_modes) {
          option(action,"fan_mode",t.ct_fanMode,saved?.action==="fan_mode");
          option(speed,"",t.ct_fanSpeed+"…");
          option(wake,"",t.ct_stayOff);
          for(const mode of item.fan_modes) {
            option(speed,mode,mode,saved?.speed===mode);
            option(wake,mode,t.ct_wake+" · "+mode,saved?.start_speed===mode);
          }
        }
      }
    }
    const fan=active && action.value==="fan_mode";
    show(action,active && action.options.length>1);
    show(speed,fan);
    show(wake,fan && item?.fan_only,false);
    show(percent,active && action.value==="percentage");
    after.disabled=!item;
    after.options[0].textContent=action.value==="on"?t.ct_turnOff:t.ct_restore;
    explanation.hidden=!item || after.value==="leave";
    const target=choice();
    hint.textContent=!item?items.length?t.ct_deviceHelp:t.ct_none:
      busy(item)?t.ct_busy:fan && !item.fan_only && item.state==="off"?t.ct_noWake:
      target?deviceState(t,item,target)||deviceLines(t,climate,target)[0]:t.ct_fanSpeed;
  };
  refresh();
  form.addEventListener("input",refresh);form.addEventListener("change",refresh);
  return {scripts,route,choice};
}

export function deviceState(t,item,target) {
  if(target.action==="fan_mode" && item.state==="off") return target.start_speed?"":item.fan_only?t.ct_offHint:t.ct_noWake;
  if(item.state!=="off" && target.after==="restore" && (
    target.action==="fan_mode" && !item.fan_modes?.includes(item.fan_mode) ||
    target.action==="percentage" && (!Number.isInteger(item.percentage) || item.percentage<1 || item.percentage>100)
  )) return t.ct_unknownSpeed;
  const same=target.speed!=null ? item.state!=="off" && item[target.action]===target.speed : item.state===target.action;
  return same?t.ct_already:"";
}

export function deviceLines(t,climate,target) {
  const item=climate?.equipment?.find(i=>i.id===target.id && i.identity===target.identity);
  let command=target.action==="cool"?t.ct_cool:t.ct_power;
  if(target.action==="percentage") command=t.ct_fanSpeed+" · "+target.speed+"%";
  if(target.action==="fan_mode") {
    const off=target.start_speed?t.ct_wake+" · "+target.start_speed:t.ct_stayOff;
    command=t.ct_currentMode+" · "+t.ct_fanSpeed+" · "+target.speed+" / "+t.ct_ifOff+" · "+off;
  }
  return [(item?.name||target.id)+" · "+command,
    target.after==="leave"?t.ct_leave:target.action==="on"?t.ct_turnOff:t.ct_restore];
}
export function feedback(t,row) {
  const f=row.feedback;
  if(!f) return null;
  const note=el("div",undefined,"ct-receipt");
  const stamp=new Date(f.at);
  note.dataset.state=f.result;
  note.append(el("small",(f.recovery?t.climateEnd:t.ct_status)+" · "+stamp.toLocaleString(t.climate==="Binnenklimaat"?"nl-BE":"en",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"})),
    el("strong",t["activity_result_climate_"+f.result]));
  return note;
}

const minutes=time=>{const [h,m]=time.split(":").map(Number);return h*60+m;};
function clock(n) {
  return [Math.floor(n/60)%24,n%60].map(v=>String(v).padStart(2,"0")).join(":");
}
// Pure calculation for one continuous excursion starting from idle.
// Never change HA states, submit a form or call a service from a practice.
export function outcome(r,value,start,duration) {
  const at=minutes(start), from=minutes(r.from), until=minutes(r.until);
  const window=(until-from+1440)%1440, since=(at-from+1440)%1440;
  if(!(r.direction==="below"?value<r.low:value>r.high)) return {state:"idle"};
  if(window && since+r.minutes>=window) {
    // At closing time the wait resets. A long example may reach the next window.
    const next=1440-since;
    if(r.minutes<window && duration>=next+r.minutes) return {state:"fires",at:clock(from+r.minutes)};
    return {state:since>=window?"outside":"tooShort"};
  }
  if(duration<r.minutes) return {state:"wait",left:r.minutes-duration};
  return {state:"fires",at:clock(at+r.minutes)};
}

export function interactive(t,detail,sensor,live,plan) {
  const box=el("section",undefined,"ct-test");
  const row=detail.row,r=row.rule,below=r.direction==="below";
  const tabs=el("div",undefined,"ct-actions");
  const sample=el("div",undefined,"ct-sample");
  const trigger=below?r.low:r.high;
  const min=sensor?.minimum??1,max=sensor?.maximum??1000000;
  const defaults={value:Math.max(min,Math.min(max,trigger+(below?-1:1)*Math.abs(r.high-r.low)/2)),duration:r.minutes,start:r.from};
  const draft=detail.simulation??={...defaults};
  const note=el("small",t.ct_testHelp);
  const inputs=el("div",undefined,"climate-bounds");
  const values={};
  for(const [key,label,type,limits] of [
    ["value",t.ct_example+" ("+(row.unit||sensor?.unit||"ppm")+")","number",{min,max,step:"any"}],
    ["duration",t.ct_elapsed,"number",{min:0,max:1440}],
    ["start",t.ct_clock,"time",{}],
  ]){
    const l=el("label",undefined,"climate-field");
    const i=el("input");i.type=type;i.required=true;i.name="example-"+key;
    Object.assign(i,limits);i.value=draft[key];values[key]=i;
    l.append(el("span",label),i);inputs.append(l);
  }
  const result=el("div",undefined,"ct-outcome");
  result.setAttribute("role","status");
  function draw(){
    for(const [key,input] of Object.entries(values)) draft[key]=input.value;
    result.replaceChildren(el("strong",t.ct_result));
    if(Object.values(values).some(i=>!i.validity.valid)) {result.append(el("p",t.ct_invalid));return;}
    const o=outcome(r,Number(draft.value),draft.start,Number(draft.duration));
    const label=t["ct_"+o.state]+(o.at?" "+o.at:o.left?" · "+o.left+" min":"");
    result.append(el("p",label,"ct-verdict"));
    if(sensor?.value==null) result.append(el("p",t.ct_noTransfer,"warning-text"));
    if(o.state==="fires") result.append(plan(Number(draft.value)));
    else if(o.state!=="idle") result.append(el("small",t.ct_idle));
  }
  inputs.addEventListener("input",draw);
  const reset=button(t.ct_restart,()=>{for(const [k,i] of Object.entries(values)) i.value=defaults[k];draw();});
  sample.append(note,inputs,el("small",t.ct_clockHelp),result,reset);
  const change=active=>{
    draft.open=active;sample.hidden=!active;live.hidden=active;
    tabs.children[0].setAttribute("aria-pressed",String(!active));
    tabs.children[1].setAttribute("aria-pressed",String(active));
    if(active) draw();
  };
  tabs.append(button(t.ct_now,()=>change(false)),button(t.ct_sandbox,()=>change(true)));
  box.append(tabs,live,sample);
  change(Boolean(draft.open));
  return box;
}
