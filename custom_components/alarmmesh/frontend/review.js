// Views derived from the single, revision-checked whole-home snapshot. Never dispatch.
import { el, icon, button, kindIcons, hazardData } from "./ui.js?v=0.2.0-beta.23";

const lang = p => p._hass.language?.startsWith("nl") ? (nl,en)=>nl : (nl,en)=>en;
const symbols = {phone:"cellphone",siren:"bullhorn-outline",valve:"water-pump",script:"lightning-bolt-outline"};
const targetKey = o => o.category+":"+o.target;
const names = rows => [...new Set(rows.map(r=>r.label))].join(", ");
const sourceLabel = r => [r.type,r.room,r.name].filter(Boolean).join(" · ");
const captions = say => ({
  phone:say("Telefoon","Phone"),siren:say("Sirene","Siren"),valve:say("Waterkraan","Valve"),
  script:say("Extra actie","Extra action"),
});
function textRow(symbol,title,description,warn=false) {
  const box=el("div",undefined,"review-line"), copy=el("div");
  copy.append(el("strong",title));
  if(description) copy.append(el("small",description));
  box.append(icon(symbol),copy);
  if(warn) box.classList.add("review-warn");
  return box;
}
function control(label,symbol,run,id) {
  const b=button(label,run,"button review-button");
  b.dataset.review=id;
  b.prepend(icon(symbol));
  return b;
}
function selectField(root,label,options,selected,onchange,key) {
  const field=el("label",label,"review-field"), select=el("select");
  select.dataset.review=key;
  for(const [id,title] of options) {
    const option=el("option",title);
    option.value=id;
    option.selected=id===selected;
    select.append(option);
  }
  select.addEventListener("change",()=>onchange(select.value));
  field.append(select);
  root.append(field);
  return select;
}
const routed=(r,c)=>r.outputs.filter(o=>o.eligible && (!c || o.category===c));
function destinations(rows) {
  const map=new Map();
  for(const row of rows) for(const item of routed(row)) {
    if(item.category==="script") continue;
    const k=targetKey(item);
    if(!map.has(k)) map.set(k,{...item,rows:[]});
    map.get(k).rows.push(row);
  }
  return map;
}

// One independent assessment per detector. A missing destination only removes
// that channel, never other outputs or the detector's own local alarm.
export function outageImpact(rows,missing) {
  const totals=new Map(), affected=[];
  for(const r of rows) {
    const active=routed(r), lost=active.filter(o=>missing.has(targetKey(o)));
    const remaining=active.filter(o=>!missing.has(targetKey(o)));
    const empty=[];
    for(const category of ["phone","siren","valve"]) {
      if(!active.some(o=>o.category===category)) continue;
      const count=totals.get(category)||[0,0];
      count[0]++;
      if(remaining.some(o=>o.category===category)) count[1]++;
      else empty.push(category);
      totals.set(category,count);
    }
    if(lost.length) affected.push({r,lost,remaining,empty});
  }
  affected.sort((a,b)=>b.empty.length-a.empty.length);
  return {totals,affected};
}

function outages(panel,root,rows,state,view) {
  const say=lang(panel), labels=captions(say), all=destinations(rows);
  const missing=state.omit??=new Set();
  for(const key of missing) if(!all.has(key)) missing.delete(key);
  root.append(el("p",say("Vink aan wat uitvalt. Je ziet per melder wat er verandert. Er wordt niets aangepast of verstuurd.",
    "Select what goes offline to see what changes for each detector. Nothing is changed or sent.")));
  if(!all.size) {root.append(el("p",say("Geen inzetbare telefoons, sirenes of kranen.","No eligible phones, sirens or valves.")));return;}
  const choices=el("div",undefined,"practice-choices"), result=el("section",undefined,"review-results");
  const reset=control(say("Uitval wissen","Reset outages"),"restore",()=>{
    missing.clear();
    for(const input of choices.querySelectorAll("input")) input.checked=false;
    choices.querySelector("input").focus({preventScroll:true});
    paint();
  },"reset");
  const status=el("strong");
  status.setAttribute("role","status");
  const draw=el("div",undefined,"review-head");
  draw.append(status,reset);
  for(const [key,item] of all) {
    const label=el("label"), box=el("input"), copy=el("span");
    box.type="checkbox"; box.value=key;box.checked=missing.has(key);
    box.dataset.review=key;
    copy.append(el("strong",item.label),el("small",labels[item.category]+" · "+panel.detectorCount(item.rows.length)));
    label.append(box,icon(symbols[item.category]),copy);
    box.addEventListener("change",()=>{if(box.checked) missing.add(key);else missing.delete(key);paint();});
    choices.append(label);
  }
  root.append(choices,draw,result);
  function paint() {
    const {totals,affected}=outageImpact(rows,missing);
    result.replaceChildren();
    reset.disabled=!missing.size;
    status.textContent=missing.size?say("Simulatie · getroffen melders ","Simulation · affected detectors ")+affected.length+" / "+rows.length:
      say("Huidige routes","Current routes");
    const table=el("table",undefined,"review-table");
    const head=el("tr");
    for(const title of [say("Melders met","Detectors with"),say("Normaal","Normal"),say("Bij uitval","After outage")]) head.append(el("th",title));
    table.append(head);
    for(const [k,[before,after]] of totals) {
      const row=el("tr");
      row.append(el("th",labels[k]),el("td",before),el("td",after,before>after?"hc-alert":""));
      table.append(row);
    }
    result.append(table);
    const byKind=new Map();
    for(const a of affected){
      if(!byKind.has(a.r.kind)) byKind.set(a.r.kind,[]);
      byKind.get(a.r.kind).push(a);
    }
    for(const [kind,items] of byKind) {
      const heading=el("h4",items[0].r.type+" · "+items.length);
      heading.prepend(icon(kindIcons[kind]));
      result.append(heading);
      for(const {r,empty,remaining,lost} of items) {
        const message=empty.map(c=>say("Geen ","No ")+labels[c].toLocaleLowerCase()).join(" · ");
        const line=textRow(empty.length?"alert-outline":"minus-circle-outline",r.room+" · "+r.name,
          message || say("Valt weg · ","Offline · ")+names(lost),empty.length);
        const rest=remaining.filter(o=>o.phase!=="recovery");
        line.children[1].append(el("small",rest.length?say("Blijft over · ","Remaining · ")+names(rest):
          say("Geen andere startactie","No other start action")));
        line.append(control(say("Route","Route"),"chevron-right",()=>view.inspect(r),"look-"+r.key));
        result.append(line);
      }
    }
  }
  paint();
}

// Use a category-qualified target for physical devices. A phone gets one
// notification per incident, even if both incidents share the same recipient.
export function parallelPlan(pair,recovered) {
  const active=pair.filter(r=>!recovered.has(r.key)), byTarget=new Map(), skipped=[];
  for(const r of pair) for(const o of r.outputs) {
    if(o.inactive) continue;
    if(!o.eligible) {if(active.includes(r)) skipped.push({r,o});continue;}
    const grouped=o.category==="siren"||o.category==="valve";
    if(o.category==="siren" && pair.some(other=>other.id===o.source && other.usable)) {
      if(active.includes(r)) skipped.push({r,o,source:true});
      continue;
    }
    const key=grouped ? targetKey(o) : JSON.stringify([r.key,targetKey(o),o.groupId,o.phase,o.order]);
    if(!byTarget.has(key)) byTarget.set(key,{...o,viaRows:[],needed:[]});
    const item=byTarget.get(key);
    item.viaRows.push(r);
    if(active.includes(r)) item.needed.push(r);
  }
  return {active,items:[...byTarget.values()],skipped};
}

function combined(panel,root,rows,state) {
  const say=lang(panel), first=rows.find(r=>r.key===state.a)||rows[0];
  if(state.a && first.key!==state.a || state.b && !rows.some(r=>r.key===state.b)) {
    root.append(el("p",panel.t.previewStale));
    return;
  }
  const options=rows.filter(r=>r.kind!==first.kind || (r.kind==="water" && r.key!==first.key));
  if(!options.length){
    root.append(el("p",say("Kies twee verschillende alarmsoorten of twee lekdetectoren. Twee melders van dezelfde soort oefen je ook via de melder zelf.",
      "Choose two different alarm types or two leak detectors. You can also practise two of the same kind from a detector.")));
    return;
  }
  const prefer={smoke:"heat",heat:"smoke",water:"level",level:"water"};
  const second=options.find(r=>r.key===state.b)||options.find(r=>r.kind===prefer[first.kind])||options[0];
  const pair=[first,second];
  if(first.key!==state.a || second.key!==state.b) state.recovered=new Set();
  state.a=first.key;state.b=second.key;
  const recovered=state.recovered??=new Set();
  const selectors=el("div",undefined,"review-pair"), body=el("div",undefined,"review-results");
  root.append(el("p",say("Twee afzonderlijke incidenten. Kies welke melder als eerste herstelt. Er gaat niets af.",
    "Two separate incidents. Choose which detector clears first. Everything stays silent.")),selectors,body);
  for(const [idx,key] of ["a","b"].entries()) {
    selectField(selectors,idx?say("Tweede melder","Second detector"):say("Eerste melder","First detector"),
      (idx?options:rows).map(r=>[r.key,sourceLabel(r)]),state[key],id=>{
        state[key]=id;
        if(!idx) state.b=null;
        state.recovered=new Set();root.replaceChildren();combined(panel,root,rows,state);
        root.querySelector('[data-review="'+key+'"]').focus({preventScroll:true});
      },key);
  }
  const status=el("strong");
  status.setAttribute("role","status");
  const controls=el("div",undefined,"hc-actions");
  selectors.after(status,controls);
  const restore=control(say("Opnieuw","Restart"),"restore",()=>{recovered.clear();paint();controls.firstChild.focus();},"restart");
  const buttons=pair.map((r,i)=>control(say("Herstel · ","Clear · ")+r.name,"check",()=>{
    recovered.add(r.key);
    paint();
    (buttons.find(b=>!b.disabled)||restore).focus({preventScroll:true});
  },"clear-"+i));
  controls.append(...buttons,restore);
  function paint(){
    const {active,items,skipped}=parallelPlan(pair,recovered);
    status.textContent=active.length ? say("Nog actief · ","Still active · ")+active.map(r=>r.name).join(" + "):
      say("Beide oefenincidenten hersteld","Both practice incidents cleared");
    buttons.forEach((b,i)=>b.disabled=recovered.has(pair[i].key));
    restore.disabled=!recovered.size;
    body.replaceChildren();
    for(const r of active) if(!r.usable||r.paused||!routed(r).length)
      body.append(textRow("alert-outline",r.name,r.reasons.join(" · ") || say("Geen inzetbare route","No eligible route"),true));
    for(const o of items) {
      const involved=o.needed.length?o.needed:o.viaRows, shared=o.viaRows.length>1;
      const who=involved.map(r=>r.type+" · "+r.name).join(" + ");
      const labels={
        phone:o.needed.length?say("1 melding voor dit incident","1 alert for this incident"):(o.viaRows[0].smoke && panel.data.automation?.settings?.recovery?
          say("Herstelmelding ingesteld","Recovery notification configured"):say("Incident hersteld","Incident cleared")),
        siren:!o.needed.length?say("Geen actieve route meer. Stop niet bevestigd.","No active route left. Stop unconfirmed."):
          shared && o.needed.length===1?say("Blijft nodig","Still needed"):
          shared?say("Gedeeld · één startopdracht","Shared · one start request"):say("Startopdracht","Start request"),
        valve:!o.needed.length?say("Geen automatische heropening","No automatic reopening"):
          shared && o.needed.length===1?say("Sluiting blijft gevraagd","Closure still requested"):
          shared?say("Gedeeld · één sluitopdracht","Shared · one close request"):say("Sluitopdracht","Close request"),
        script:o.phase==="recovery"?(o.needed.length?say("Pas bij herstel","Only on recovery"):say("Herstelactie","Recovery action")):
          (o.needed.length?say("Startactie","Start action"):say("Startfase voorbij","Start phase ended")),
      };
      const line=textRow(symbols[o.category],o.label,who);
      line.children[1].append(el("strong",labels[o.category],"review-state"));
      body.append(line);
    }
    for(const {o,r,source} of skipped) body.append(textRow("alert-outline",o.label,r.name+" · "+
      (source?say("Zelf alarmbron bij de start. Geen extra startopdracht.","An alarm source at the start. No extra start request."):o.text),!!o.failed));
    body.append(el("small",say("Dit beschrijft de ingestelde routes. Een aanvraag bevestigt geen ontvangst, stand of sirenegeluid.",
      "This shows the configured routes. A request cannot confirm delivery, position or sound.")));
  }
  paint();
}

function routeProfile(panel,row,output) {
  const p=output.profile===undefined ? panel.routeProfile(row.kind,output.target,row.groups).profile : output.profile;
  return panel.privateSound(output.applySound===false && p ? {...p,sound:"default",critical:false} : p);
}
const profileFields=p=>[p?.platform,!!p?.critical,p?.sound,p?.volume,p?.sound_source];
function tested(panel,row,o) {
  const profile=JSON.stringify(profileFields(routeProfile(panel,row,o)));
  return (panel.data.phone_evidence?.requests||[]).some(e=>e.target===o.target && e.current &&
    e.status==="accepted" && e.attempted && JSON.stringify(profileFields(e.profile))===profile);
}

function whyPhone(panel,root,rows,state,view) {
  const say=lang(panel);
  const detectors=state.detector?rows.filter(r=>r.key===state.detector):rows;
  const phones=new Map();
  for(const p of panel.data.automation?.recipients||[]) phones.set(p.service,p.name||panel.routingPhoneName(p.service));
  for(const row of rows) for(const p of row.phones) if(!phones.has(p.target)) phones.set(p.target,p.label);
  if(!detectors.length || !phones.size) {
    root.append(el("p",say("Geen melders of telefoons gevonden voor deze selectie.","No detectors or phones found for this selection.")));return;
  }
  if(state.detector) root.append(el("strong",sourceLabel(detectors[0])));
  let keys=state.detector ? [...phones.keys()] : [state.phone || phones.keys().next().value];
  const body=el("section",undefined,"review-results");
  if(!state.detector) {
    if(!phones.has(keys[0])) {root.append(el("p",say("Deze telefoon ontbreekt.","This phone is missing.")));return;}
    selectField(root,say("Telefoon","Phone"),[...phones],keys[0],value=>{state.phone=value;keys=[value];paint();},"phone");
  }
  root.append(body);
  function paint() {
    body.replaceChildren();
    const lines=[], shared=new Map();
    for(const row of detectors) for(const id of keys) {
      const o=row.phones.find(p=>p.target===id);
      const groups=row.groups.filter(g=>g.phones?.includes(id));
      const via=row.smoke?say("Gedeelde rookmeldingen","Shared smoke alerts"):
        !row.groups.length?panel.t.defaultPhones:(groups.length?groups:row.groups).map(g=>g.name).join(" + ");
      const fallback=hazardData(panel.data,row.kind)?.configured_phones?.includes(id);
      const why=!o ? (fallback && row.groups.length?
        say("De groepskeuze vervangt de standaardlijst","Group recipients replace the default list"):
        say("Niet gekozen","Not selected")):o.eligible?
          (groups.length>1?say("Eén melding bij overlap","One alert across overlapping groups"):say("Eén melding","One alert")):
          o.text;
      // Only collapse routes with the same destination, reason, profile and editor.
      const display=o && !o.inactive ? routeProfile(panel,row,o) : null;
      const key=JSON.stringify([id,row.kind,why,!!o?.failed,via,profileFields(display),
        row.smoke?[]:row.groups.map(g=>g.id)]);
      const title=state.detector?phones.get(id):sourceLabel(row);
      if(!state.detector && shared.has(key)) {
        const previous=shared.get(key);
        previous.names.push(row.name+" ("+row.room+")");
        previous.title.textContent=row.type+" · "+panel.detectorCount(previous.names.length);
        previous.sources.textContent=previous.names.join(" · ");
        previous.sources.hidden=false;
        continue;
      }
      const line=textRow(state.detector?"cellphone":kindIcons[row.kind],title,via,!!o?.failed);
      const copy=line.children[1];
      const sources=el("small");
      sources.hidden=true;
      shared.set(key,{title:copy.firstChild,sources,names:[row.name+" ("+row.room+")"]});
      copy.append(sources,el("strong",why,"review-state"));
      if(o && !o.inactive) {
        const origin=panel.routeProfile(row.kind,id,row.groups).origin;
        copy.append(el("small",panel.phoneSummary(display,row.smoke?undefined:origin)));
        if(groups.length>1) copy.append(el("small",say("Kritiek gaat voor. Bij gelijke prioriteit geldt eerst de eigen groepskeuze en dan de oudste groep.",
          "Critical takes priority. Ties favour an explicit group choice, then the oldest group.")));
      }
      const editors=row.smoke?[]:(groups.length?groups:row.groups);
      const actions=el("div",undefined,"hc-actions review-edit");
      for(const group of editors.length?editors:[null]){
        const label=editors.length>1 ? group.name : say("Instellingen","Settings");
        const edit=control(label,"cog-outline",()=>view.edit(row,group,"phones"),"edit-"+row.key+"-"+id+"-"+(group?.id||""));
        edit.setAttribute("aria-label",label+" · "+row.type+" · "+phones.get(id));
        actions.append(edit);
      }
      line.append(actions);
      lines.push({line,order:o?.eligible?0:o?1:2});
    }
    const header=el("p",say("Mogelijke meldingen per afzonderlijk incident. Bezorging is onbekend.",
      "Potential alerts per separate incident. Delivery is unknown."));
    body.append(header,...lines.sort((a,b)=>a.order-b.order).map(x=>x.line));
  }
  paint();
}

function findings(panel,rows) {
  const say=lang(panel), result=[], single=new Map(), tests=new Set(), unavailable=new Set();
  const add=(icon,title,desc,run,warn=false)=>result.push({icon,title,desc,run,warn});
  for(const row of rows){
    if(row.routed.length===1){
      const o=row.routed[0];
      if(!single.has(o.target)) single.set(o.target,[]);
      single.get(o.target).push(row);
    }
    if(row.missing && !row.intended) add("cellphone",row.name,say("Geen telefoon gekozen","No phone selected"),
      view=>view.edit(row,row.groups[0],"phones"),true);
    for(const o of row.outputs) {
      if(o.inactive) continue;
      if(o.category==="phone" && o.eligible) {
        const profile=JSON.stringify([o.target,profileFields(routeProfile(panel,row,o))]);
        if(!tests.has(profile) && !tested(panel,row,o)){
          tests.add(profile);
          add("cellphone",o.label,say("Geen passende testaanvraag in de bewaarde historiek","No matching test request in retained history")+
            " · "+panel.phoneSummary(routeProfile(panel,row,o))+" · "+row.type,
            view=>view.edit(row,row.groups.find(g=>g.phones?.includes(o.target)),"phones"));
        }
      }
      if(o.failed && !unavailable.has(targetKey(o))) {
        unavailable.add(targetKey(o));
        const title=o.category==="valve"?say("Kraanstand controleren","Check valve position"):captions(say)[o.category];
        add(symbols[o.category],title+" · "+o.label,row.name+" · "+o.text,
          view=>o.category==="valve"?view.open({mode:"valves",target:o.target}):view.inspect(row),true);
      }
    }
  }
  for(const [id,list] of single) {
    const groupNames=[...new Set(list.flatMap(r=>r.groups.filter(g=>r.smoke||g.phones?.includes(id)).map(g=>g.name)))];
    add("cellphone",panel.routingPhoneName(id),
      say("Enige telefoonroute voor ","Only phone route for ")+panel.detectorCount(list.length)+
      (groupNames.length?" · "+groupNames.join(", "):""),
      view=>view.open({mode:"outages",omit:new Set(["phone:"+id])}));
  }
  const groups=panel.data.hazard_groups||[];
  for(const group of [...panel.data.groups,...groups]) {
    const assigned=rows.filter(r=>r.groups.includes(group));
    const smoke=panel.data.groups.includes(group);
    if(!assigned.length) add("source-branch",group.name,say("Geen gevolgde melder in deze groep","No monitored detectors in this group"),
      view=>view.edit({smoke,kind:smoke?"smoke":group.kind},group,"members"));
    if(!smoke && group.phones?.length===1 && assigned.some(r=>r.routed.length>1 && r.routed.some(o=>o.target===group.phones[0]))) {
      add("cellphone",group.name,say("Eén telefoon in deze groep. Andere ontvangers komen uit overlappende groepen.",
        "One phone in this group. Other recipients come from overlapping groups."),view=>view.edit(assigned[0],group,"phones"));
    }
    if(!smoke && group.phones?.length && assigned.length && !assigned.some(r=>r.routed.some(o=>group.phones.includes(o.target))))
      add("cellphone",group.name,say("Geen inzetbare telefoonroute in deze groep","No eligible phone route in this group"),
        view=>view.edit(assigned[0],group,"phones"),true);
  }
  for(const v of panel.data.valve_choices||[]) {
    const status=valveReading(v).state;
    if(!["conflict","unknown"].includes(status) || unavailable.has("valve:"+v.binding.target) ||
        !groups.some(g=>g.valves?.some(b=>bindingEqual(b,v.binding)))) continue;
    add("water-pump",v.name,status==="unknown"?say("Stand onbekend","Position unknown"):
      say("Tegenstrijdige terugmelding","Conflicting feedback"),view=>view.open({mode:"valves",target:v.binding.target}),true);
  }
  for(const kind of new Set(groups.map(g=>g.kind))) {
    const data=hazardData(panel.data,kind);
    if(data?.configured_phones?.length && !rows.some(r=>r.kind===kind&&!r.groups.length)) {
      add("cellphone",panel.t[kind+"Title"],say("Alle melders gebruiken groepen. De standaardlijst wordt nu niet gebruikt.",
        "All detectors use groups. The default list is currently unused."),view=>view.edit({kind},null,"phones"));
    }
  }
  for(const row of rows) {
    for(const o of row.phones) {
      const chosen=row.groups.map(g=>g.phone_profiles?.[o.target]).filter(Boolean);
      if(new Set(chosen.map(p=>JSON.stringify(profileFields(p)))).size>1) add("tune-variant",row.name,
        say("Verschillende groepsprofielen voor ","Different group profiles for ")+o.label,view=>view.open({mode:"why",detector:row.key}));
    }
  }
  return result.sort((a,b)=>Number(b.warn)-Number(a.warn));
}

const bindingEqual=(a,b)=>a?.target===b?.target && !!a?.identity && a.identity===b?.identity && a.position===b.position;
export function valveReading(choice) {
  const pos=choice?.position, raw=choice?.reported_state;
  const valid=Number.isFinite(pos)&&pos>=0&&pos<=100;
  const unknown={state:"unknown",position:null};
  if(!choice?.binding||choice.assumed) return unknown;
  if(choice.binding.position) {
    if(!valid || !["on","off"].includes(raw)) return unknown;
    if((raw==="on" && pos===0) || (raw==="off" && pos===100)) return {state:"conflict",position:pos};
  } else {
    if(!["open","closed","opening","closing"].includes(raw)) return unknown;
    if(raw==="opening" || raw==="closing") return {state:raw,position:valid?pos:null};
    if(valid && (raw==="closed"?pos!==0:pos===0)) return {state:"conflict",position:pos};
    if(!valid) return pos==null ? {state:raw,position:null} : unknown;
  }
  return {state:pos===0?"closed":pos===100?"open":"partial",position:pos};
}

export function valveMeter(panel,binding,events=[]) {
  const say=lang(panel);
  const choice=panel.data.valve_choices?.find(v=>bindingEqual(v.binding,binding));
  const {state,position}=valveReading(choice);
  const label={
    open:say("Open gemeld","Reported open"),closed:say("Dicht gemeld","Reported closed"),
    opening:say("Gaat open","Opening"),closing:say("Sluit","Closing"),
    partial:say("Deels open","Partly open"),unknown:say("Stand onbekend","Position unknown"),
    conflict:say("Tegenstrijdige terugmelding","Conflicting feedback")
  }[state];
  const uncertain=state==="unknown"||state==="conflict";
  const box=textRow("water-pump",label+(position==null?"":" · "+position+"%"),
    choice?.reported_at?say("Laatst bijgewerkt · ","Last updated · ")+panel.formatTime(choice.reported_at):"",uncertain);
  box.classList.add("review-valve");
  box.dataset.position=state;
  const mark=el("div",undefined,"valve-mark");
  mark.setAttribute("aria-hidden","true");
  const handle=el("span");
  if(!uncertain) handle.style.setProperty("--valve-angle",((100-(position??(state==="closed"?0:100)))*.9)+"deg");
  mark.append(handle);
  box.firstChild.replaceWith(mark);
  const confirmed=events.filter(e=>e.observed_at && ["valve_confirmed","valve_already_closed"].includes(e.result)).at(-1);
  const copy=box.children[1];
  if(confirmed) copy.append(el("small",say("Eerder dicht gemeld · ","Previously reported closed · ")+panel.formatTime(confirmed.observed_at)));
  if(uncertain || ["valve_unconfirmed","valve_failed"].includes(events.at(-1)?.result))
    copy.append(el("small",say("Controleer de verbinding en de stand van de kraan ter plaatse. Een opdracht bevestigt geen sluiting.",
      "Check the connection and the valve itself. A request cannot confirm closure.")));
  return box;
}

function water(panel,root,rows,state,view) {
  const say=lang(panel), groups=(panel.data.hazard_groups||[]).filter(g=>g.kind==="water");
  const list=new Map();
  for(const g of groups) for(const binding of g.valves||[]) {
    const id=JSON.stringify([binding.target,binding.identity,binding.position]);
    if(!list.has(id))list.set(id,{binding,groups:[]});
    list.get(id).groups.push(g);
  }
  for(const v of panel.data.valve_choices||[]) {
    if(![...list.values()].some(e=>bindingEqual(e.binding,v.binding))) list.set(v.binding.target,{binding:v.binding,groups:[]});
  }
  root.append(el("small",say("Alleen uitlezen. Herstel opent de kraan nooit automatisch.","Read only. Recovery never reopens a valve.")));
  for(const {binding,groups:linked} of list.values()) {
    if(state.target && state.target!==binding.target) continue;
    const choice=panel.data.valve_choices?.find(v=>bindingEqual(v.binding,binding));
    const events=(panel.data.water_leak?.incidents||[]).flatMap(i=>(i.valves||[]).filter(v=>bindingEqual(v.binding,binding)).flatMap(v=>v.events||[]))
      .sort((a,b)=>Date.parse(a.observed_at)-Date.parse(b.observed_at));
    const box=el("section",undefined,"review-results");
    box.append(el("h4",choice?.name||binding.target),valveMeter(panel,binding,events));
    const assigned=rows.filter(r=>r.kind==="water" && linked.some(g=>g.members.includes(r.id)));
    if(!assigned.length) box.append(el("small",say("Geen melders gekoppeld","No linked detectors")));
    for(const r of assigned) {
      const o=r.outputs.find(item=>item.category==="valve"&&item.target===binding.target);
      const why=!choice ? say("Controleer de opgeslagen kraan","Check the saved valve") : o?.text || panel.t.unavailable;
      box.append(textRow("water-alert",r.room+" · "+r.name,why,!choice||o?.failed));
    }
    const actions=el("div",undefined,"hc-actions");
    for(const group of linked) actions.append(control(group.name,"source-branch",()=>view.edit({kind:"water"},group,"outputs"),"group-"+group.id));
    box.append(actions);root.append(box);
  }
  if(!root.querySelector(".review-valve")) root.append(el("p",say("Geen passende kraan meer gevonden.","No matching valve found.")));
  if(panel.data.valve_diagnostics?.length) {
    const more=el("details");
    more.append(el("summary",say("Technische details · FrankEver FK-BV05","Technical details · FrankEver FK-BV05")));
    panel.valveDiagnosis(more);
    root.append(more);
  }
}

export function reviewTools(panel,output,rows,detail) {
  const say=lang(panel), state=detail.review;
  const titles={
    outages:say("Uitval simuleren","Simulate an outage"),
    findings:say("Afhankelijkheden","Dependencies"),
    combined:say("Twee alarmen","Two alarms"),
    why:say("Waarom deze melding?","Why this alert?"),
    valves:say("Waterkranen","Water valves"),
  };
  const nav={outages:"connection",combined:"layers-outline",why:"cellphone",valves:"water-pump",findings:"source-branch"};
  const root=el("section",undefined,"review-tools");
  const back=()=>({kind:"homeCheck",filter:detail.filter,search:detail.search,opened:detail.opened,
    review:state,backToCheck:detail.backToCheck,returnTop:output.closest("dialog")?.scrollTop,
    returnControl:panel.shadowRoot.activeElement?.dataset.review});
  const jump=target=>panel.openDialog({...target,backToCheck:back()});
  const view={
    open:review=>jump({kind:"homeCheck",review}),
    inspect:r=>jump({kind:"homeCheck",review:{mode:"inspect",key:r.key}}),
    edit:(row,group,section)=>jump(row.smoke?(section==="phones"?{kind:"settings"}:{kind:"edit",group,section}):
      {kind:"hazardRouting",hazard:row.kind,mode:group?"group":"defaults",group,section}),
  };
  if(!state) {
    const tools=el("div",undefined,"review-launch");
    for(const mode of ["outages","combined","why","valves","findings"]) {
      if(mode==="combined" && new Set(rows.map(r=>r.kind)).size<2 && rows.filter(r=>r.kind==="water").length<2)continue;
      if(mode==="valves" && !panel.data.valve_choices?.length && !panel.data.valve_diagnostics?.length && !panel.data.hazard_groups?.some(g=>g.valves?.length))continue;
      if(mode==="why" && !rows.some(r=>r.phones.length) && !panel.data.automation?.recipients?.length)continue;
      const n=mode==="findings"?findings(panel,rows).length:0;
      if(mode==="findings" && !n)continue;
      tools.append(control(titles[mode]+(n?" · "+n:""),nav[mode],()=>view.open({mode}),mode));
    }
    output.append(tools);
    return false;
  }
  if(state.mode==="inspect") return false;
  output.append(el("h3",titles[state.mode]),root);
  if(state.mode==="findings") {
    const items=findings(panel,rows);
    root.append(el("small",say("Een aandachtspunt is geen alarm. Kies wat je wilt nakijken.","Review these choices at your own pace. These are not alarms.")));
    if(!items.length) root.append(el("p",say("Geen openstaande aandachtspunten.","Nothing to review.")));
    items.forEach((item,i)=>{
      const line=textRow(item.icon,item.title,item.desc,item.warn);
      line.append(control(say("Bekijk","Review"),"chevron-right",()=>item.run(view),"item-"+i));
      root.append(line);
    });
  } else if(state.mode==="outages") outages(panel,root,rows,state,view);
  else if(state.mode==="combined") combined(panel,root,rows,state);
  else if(state.mode==="why") whyPhone(panel,root,rows,state,view);
  else if(state.mode==="valves") water(panel,root,rows,state,view);
  return true;
}
