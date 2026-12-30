import { el, icon, button, kindIcons, otherSources, matchesTerms, searchTerms } from "./ui.js?v=0.2.0-beta.23";
import { batteryReading } from "./devices.js?v=0.2.0-beta.23";

import { reviewTools } from "./review.js?v=0.2.0-beta.23";

const language = panel => panel._hass.language?.startsWith("nl") ? (nl,en) => nl : (nl,en) => en;
const title = panel => language(panel)("Woningcontrole","Whole-home check");
const keyOf = (kind,id) => kind + ":" + id;

export function checkButton(panel, practice = false) {
  const say = language(panel);
  const entry = button("", () => panel.openDialog({kind:"homeCheck"}), "button hc-entry");
  const label = el("span");
  label.append(el("strong", practice ? say("Hele woning","Whole home") : title(panel)),
    el("small", practice ? say("Bekijk alle alarmroutes tegelijk","Preview every alarm route") :
      say("Controleer melders en oefen alle routes in stilte","Check detectors and preview all routes silently")));
  entry.append(icon("home-search-outline"), label, icon("chevron-right"));
  return entry;
}

// A disabled choice is informational. Only a configured route that cannot run needs attention.
function routes(panel, snapshot) {
  const {data} = panel;
  const sources = [...data.sources.map(s => ({...s,kind:"smoke",key:s.entity_id})), ...otherSources(data)];
  const index = new Map(sources.map(s => [keyOf(s.kind,s.key),s]));
  const rows = [...snapshot.rows.map(r => ({...r,kind:"smoke"})), ...snapshot.hazards];
  if (index.size !== rows.length || rows.length !== sources.length) throw Error("inventory");
  const result = rows.map(row => {
    const {kind,source:id} = row, key = keyOf(kind,id), s = index.get(key);
    if (!s || (row.kind==="smoke" ? s.status !== row.status : s.state !== row.state)) throw Error("changed");
    index.delete(key);
    return assessRoute(panel,row,s);
  });
  return result.sort((a,b)=>Number(b.attention)-Number(a.attention));
}

// Shared by the whole-home review and the individual silent drill.
export function assessRoute(panel, row, s) {
  const {kind,source:id} = row, key = keyOf(kind,id);
  const {data,t} = panel, say = language(panel);
  const smoke = kind === "smoke", usable = panel.sourceState(s) === "ok";
  const name = s.name || id, room = s.area_name || s.area || t.noRoom;
  const type = smoke ? say("Rook","Smoke") : t[kind+"Title"];
  const battery = batteryReading(s);
  const reasons = [], outputs = [];
  if (!usable) reasons.push(s.identity_changed ? t.source_identity_changed :
    (smoke ? t[s.status] : s.state === "unknown" ? t.unknown : t.unavailable) || t.guide_unknown);
  if (row.paused) reasons.push(say("Uitvoering onderbroken","Execution paused"));
  if (battery.low) reasons.push(say("Lage batterij","Low battery"));
  const labels = {
    recipient_unavailable:say("Telefoon niet beschikbaar","Phone unavailable"),
    preview_source_not_clear:say("Geen ruststand gemeld","No idle state reported"),
    script_changed:say("Script ontbreekt of is gewijzigd","Script missing or changed"),
    disabled:say("Uit","Off"), valve_already_closed:say("Al dicht gemeld","Reported closed"),
    valve_unavailable:say("Kraan ontbreekt of is gewijzigd","Valve unavailable or changed"),
    valve_unconfirmed:say("Dichtstand onzeker","Closed state uncertain"),
    preview_origin_blocked:say("Kan deze route niet starten","Cannot start this route"),
    preview_after_recovery:say("Bij herstel","On recovery"),
    preview_eligible:say("Bij alarm","On alarm"),
  };
  function add(category, target, label, route, groupId, inactive=false) {
    const reason = inactive ? "disabled" : route.reason;
    const eligible = !inactive && route.eligible && usable && !row.paused;
    const failed = !inactive && !route.eligible && reason !== "valve_already_closed";
    const text = route.eligible && !inactive && !eligible ? say("Route geblokkeerd","Route blocked") :
      labels[reason] || t[reason] || t.guide_unknown;
    outputs.push({category,target,label,eligible,failed,text,groupId,inactive,reason,
      source:route.source,phase:route.phase,profile:route.profile,applySound:route.apply_sound,
      via:route.via,order:route.order});
  }
  const groupList = smoke ? data.groups : data.hazard_groups || [];
  const groups = (row.groups || []).map(g=>groupList.find(item=>item.id===g.id)).filter(Boolean);
  for (const phone of row.phones) {
    if (smoke && !phone.selected) continue;
    const group = !smoke && groups.find(g=>g.phones?.includes(phone.target));
    add("phone",phone.target,phone.name || panel.routingPhoneName(phone.target),phone,group?.id,smoke && phone.enabled === false);
  }
  for (const receiver of row.targets) {
    if (smoke && receiver.source === id) continue;
    const enabled = receiver.via.filter(v=>v.reason !== "disabled" &&
      (!smoke || groups.find(g=>g.id===v.group)?.origins?.includes(id) !== false));
    if (!enabled.length && !receiver.via.some(v=>v.reason==="disabled")) continue;
    const via = enabled.find(v=>v.reason==="preview_eligible") || enabled[0] || receiver.via[0];
    add("siren",receiver.target,panel.sourceName(receiver.source,true) || receiver.target,
      {...receiver,reason:via.reason},via.group,!enabled.length);
    const sensor = data.sources.find(s=>s.entity_id===receiver.source);
    const warning = {UNREACHABLE:say("Melder onbereikbaar","Detector unavailable"),
      UNKNOWN:say("Status onbekend","Status unknown"),MISSING:say("Melder ontbreekt","Detector missing")}[sensor?.status];
    if (warning && !receiver.eligible && enabled.length) outputs.at(-1).text = warning;
  }
  for (const valve of row.valves || []) {
    const group = groups.find(g=>g.valves?.some(b=>b.target===valve.target));
    add("valve",valve.target,valve.name,valve,group?.id);
  }
  for (const g of row.groups || []) for (const script of g.scripts || []) {
    const group = groups.find(item=>item.id===g.id);
    if (group?.origins && !group.origins.includes(id)) continue;
    add("script",script.target,[script.name,group?.name].filter(Boolean).join(" · "),
      script,g.id,script.reason==="disabled");
  }
  const phones = outputs.filter(o=>o.category==="phone"), routed = phones.filter(o=>o.eligible);
  const attention = reasons.length>0 || outputs.some(o=>o.failed);
  const advice = [];
  if (!usable) advice.push(say("Controleer de bron en de laatste status in Home Assistant.","Check the source and its latest state in Home Assistant."));
  if (battery.low) advice.push(say("Bekijk de batterijmelding bij de melder.","Review the detector’s battery report."));
  if (phones.some(o=>o.failed)) advice.push(say("Controleer de gekozen telefoon en de Companion-app.","Check the selected phone and Companion app."));
  if (outputs.some(o=>o.failed && o.category!=="phone")) advice.push(say("Controleer het doel in de alarmgroep.","Check the destination in the alarm group."));
  return {key,kind,id,name,room,type,battery,usable,smoke,outputs,groups,reasons,attention,s,
    intended:!phones.length && !!panel.noPhoneChoices?.[kind+":"+id],
    advice,routed,phones,missing:!phones.length,paused:row.paused};
}

function showRoute(panel, row, detail) {
  const {t} = panel, say = language(panel);
  const {key,kind,id,name,room,type,smoke,battery,outputs,groups,phones,routed} = row;
  const card = el("details",undefined,"hc-card");
  card.dataset.key = key;
  card.open = detail.opened.has(key);
  card.addEventListener("toggle",()=>{
    if (card.isConnected) card.open ? detail.opened.add(key) : detail.opened.delete(key);
  });
  const head = el("summary"), info = el("span",undefined,"hc-info");
  info.append(el("strong",name),el("small",type+" · "+room));
  const summary = el("span",undefined,"hc-summary");
  if (row.attention) {
    card.classList.add("hc-warn");
    const warning = el("span",row.reasons[0] || outputs.find(o=>o.failed).text,"hc-alert");
    warning.prepend(icon("alert-circle-outline"));
    summary.append(warning);
  }
  const phoneText = routed.length ? routed.map(o=>o.label).join(", ") :
    row.intended ? say("Bewust zonder telefoon","Intentionally no phone") : row.missing ? say("Geen telefoon gekozen","No phone selected") :
    phones.every(p=>!p.eligible && !p.failed) && row.usable && !row.paused ?
      say("Telefoonmeldingen uit","Phone alerts off") : say("Geen telefoonroute beschikbaar","No phone route available");
  const recipients = el("span",phoneText); recipients.prepend(icon("cellphone"));
  summary.append(recipients);
  const symbols = {phone:"cellphone",siren:"bullhorn-outline",valve:"water-pump",script:"script-text-outline"};
  const labels = {phone:t.phonesTab,siren:say("Sirene","Siren"),valve:say("Kraan sluiten","Close valve"),script:say("Script","Script")};
  for (const category of ["siren","valve","script"]) {
    const list = outputs.filter(o=>o.category===category && (o.eligible || o.reason==="valve_already_closed"));
    if (!list.length) continue;
    const chip = el("span",category==="valve" ? list.map(o=>o.label+" · "+(o.eligible ? say("Sluiten","Close") : o.text)).join(", ") :
      list.map(o=>o.label+(category==="script" ? " · "+o.text : "")).join(", "));
    chip.prepend(icon(symbols[category])); summary.append(chip);
  }
  if (battery.percent!=null) {
    const level = el("span",battery.percent+"%"); level.prepend(icon(battery.symbol)); summary.append(level);
  }
  info.append(summary);
  head.append(icon(kindIcons[kind]),info,icon("chevron-down"));
  const body = el("div",undefined,"hc-body");
  if (row.advice.length) body.append(el("small",row.advice.join(" ")));
  if (row.reasons.length) body.append(el("p",row.reasons.join(" · "),"hc-alert"));
  if (groups.length) body.append(el("small",t.groupsTab+" · "+groups.map(g=>g.name).join(", ")));
  for (const output of outputs) {
    const line = el("div",undefined,"hc-line");
    const status = el("small",output.text,output.failed ? "hc-alert" : output.eligible ? "hc-ready" : "");
    line.append(icon(symbols[output.category]),el("span",labels[output.category]+" · "+output.label),status);
    body.append(line);
  }
  if (!phones.length) body.append(el("p",say("Voor deze melder is geen telefoon gekozen.","No phone is selected for this detector.")));
  const actions = el("div",undefined,"hc-actions");
  const open = target=>panel.openDialog({...target,backToCheck:{
    kind:"homeCheck",filter:detail.filter,search:detail.search,opened:detail.opened,returnKey:key,review:detail.review,backToCheck:detail.backToCheck,returnTop:card.closest("dialog")?.scrollTop,
  }});
  const action = (label,target)=>actions.append(button(label,()=>open(target)));
  action(row.usable ? t.inspectDetector : say("Melder controleren","Check detector"),
    smoke ? {kind:"source",id} : {kind:"hazardSource",hazard:kind,id});
  if (smoke) action(t.phonesTab,{kind:"settings"});
  else if (!groups.length) action(t.phonesTab,{kind:"hazardRouting",mode:"defaults",hazard:kind});
  for (const group of groups) {
    const issue=outputs.find(o=>o.failed && o.groupId===group.id);
    const section = smoke ? (issue?.category==="script" ? "scripts" : "linking") :
      (issue?.category==="phone" || !issue ? "phones" : "outputs");
    action(say("Groep","Group")+" · "+group.name,smoke ? {kind:"edit",group,section} : {kind:"hazardRouting",mode:"group",hazard:kind,group,section});
  }
  if(phones.length || panel.data.automation?.recipients?.length) action(say("Waarom deze melding?","Why this alert?"),{kind:"homeCheck",review:{mode:"why",detector:key}});
  action(say("Bekijk route","View route"),smoke ? {kind:"route",id} : {kind:"coDrill",hazard:kind,id});
  if(row.missing) {
    actions.append(panel.choiceControl(row.s,()=>{
      panel.render();
      detail.redraw?.(row);
    }));
    body.append(el("small",say("Alleen een voorkeur op dit toestel. De route blijft ongewijzigd.","Device preference only. The route stays unchanged.")));
  }
  body.append(actions);
  card.append(head,body);
  return card;
}

function renderCheck(panel, output, detail, rows) {
  const say = language(panel), {t,data} = panel;
  if (detail.review?.mode==="inspect") {
    const row=rows.find(r=>r.key===detail.review.key);
    if(!row) {output.append(el("p",t.previewStale));return;}
    detail.opened.add(row.key);
    output.append(el("h3",say("Ingestelde route zonder simulatie","Configured route without simulation")),showRoute(panel,row,detail));
    return;
  }
  if(detail.review && rows.length && reviewTools(panel,output,rows,detail)) return;
  const stats = el("div",undefined,"hc-stats");
  const targets = rows.flatMap(r=>r.outputs);
  const number = (category,eligible)=>new Set(targets.filter(o=>o.category===category &&
    (eligible ? o.eligible : !o.inactive)).map(o=>o.target)).size;
  const ratio = (value,total)=>value+" / "+total;
  const metric = (symbol,value,label)=>{
    const item = el("div");
    item.append(icon(symbol),el("strong",value),el("small",label));stats.append(item);
  };
  metric("access-point",ratio(rows.filter(r=>r.usable).length,rows.length),say("Melders met status","Detectors reporting"));
  metric("cellphone",ratio(rows.filter(r=>r.routed.length).length,rows.length),say("Met telefoonroute","With a phone route"));
  const sirens = number("siren",false);
  metric("bullhorn-outline",sirens ? ratio(number("siren",true),sirens) : "0",
    sirens ? say("Inzetbare sirenes","Eligible sirens") : say("Gekoppelde sirenes","Linked sirens"));
  const measured=rows.filter(r=>r.battery.low || r.battery.percent!=null || r.battery.health?.battery_low===false);
  const low=measured.filter(r=>r.battery.low).length;
  metric("battery-alert-variant-outline",measured.length ? ratio(low,measured.length) : "—",
    measured.length ? say("Batterij laag","Low battery") : say("Geen batterijgegevens","No battery data"));
  output.append(stats);
  if(rows.length) reviewTools(panel,output,rows,detail);
  const attention=el("details",undefined,"review19 attention19");
  const suggestions=[];
  function suggest(count,text,action){
    if(count)suggestions.push(button(text+" · "+count,action,"button"));
  }
  const go=page=>()=>panel.go(page);
  const reviewPhone=id=>{panel.replacement19={mode:"phone",old:id,expanded:true};panel.go("settings");};
  suggest(rows.filter(r=>r.missing&&!r.intended).length,say("Kies een telefoon","Select a phone"),go("phones"));
  const used=new Set(targets.filter(o=>o.category==="phone"&&!o.inactive).map(o=>o.target));
  for(const item of data.reminders?.items||[])if(item.enabled)used.add(item.recipient);
  for(const row of data.climate?.rules||[])if(row.rule?.enabled)for(const p of row.rule.phones||[])used.add(p.id);
  for(const p of data.maintenance?.settings?.recipients||[])if(p.enabled&&data.maintenance.settings.enabled)used.add(p.service);
  const tests=data.phone_evidence?.requests||[];
  const aging=[...used].filter(target=>{
    const latest=tests.find(r=>r.target===target);
    return latest&&(!latest.current||Date.now()-Date.parse(latest.started)>14*86400000);
  });
  const missing=new Set(targets.filter(o=>o.category==="phone"&&o.failed).map(o=>o.target));
  for(const id of missing) suggest(1,say("Ontbrekende telefoon vervangen","Replace missing phone")+" · "+panel.routingPhoneName(id),()=>reviewPhone(id));
  suggest(aging.length,say("Telefoontest ouder dan 14 dagen of ander profiel","Phone test over 14 days old or profile changed"),go("phones"));
  suggest(data.automation?.settings?.recipients?.filter(p=>!p.enabled&&!used.has(p.service)).length,say("Ongebruikte rookprofielen nakijken","Review unused smoke profiles"),go("phones"));
  const outage=data.maintenance?.issues?.filter(i=>i.active&&i.kind==="unavailable"&&i.reason==="maintenance_current")||[];
  suggest(outage.length,say("Onbereikbaar na wachttijd","Unavailable after delay"),go("maintenance"));
  suggest(data.reminders?.items?.filter(i=>i.attention||i.enabled&&i.status==="pending"&&i.date<=new Date().toLocaleDateString("sv-SE",{timeZone:data.reminders.time_zone})).length,say("Herinneringen nakijken","Review reminders"),go("maintenance"));
  const uncertain=panel.hazardActivity().filter(e=>e.result==="valve_unconfirmed"||e.result==="valve_failed");
  suggest(uncertain.length,say("Eerdere kraanopdrachten zonder bevestiging","Past valve commands without confirmation"),go("activity"));
  if(suggestions.length){
    attention.append(el("summary",say("Volgende stappen","Next steps")+" · "+suggestions.length),...suggestions);
    output.append(attention);
  }


  // The legacy setup review is smoke-oriented. Do not advise adding smoke or enabling optional actions.
  const problems = (data.review?.issues || []).filter(issue=>{
    if (issue.purpose || issue.code==="storedSourceMissing") return true;
    if (issue.group) {
      const group = data.groups.find(g=>g.id===issue.group);
      return issue.code==="script_changed" ? group?.actions?.enabled : group?.linking?.enabled;
    }
    return issue.code===data.automation?.error;
  });
  if (problems.length) {
    const list = el("details",undefined,"hc-problems");
    const summary=el("summary",say("Instellingen nakijken","Review settings")+" · "+problems.length);
    summary.append(icon("chevron-down"));
    list.append(summary);
    for (const problem of problems) {
      const who = data.groups.find(g=>g.id===problem.group)?.name ||
        data.sources.find(s=>s.entity_id===problem.source)?.name || problem.target;
      const link = button([who,t[problem.code] || t.guide_unknown].filter(Boolean).join(" · "),
        ()=>panel.issueAction(problem));
      link.append(icon("chevron-right")); list.append(link);
    }
    output.append(list);
  }
  if (!rows.length) {
    stats.remove();
    output.append(el("p",say("Nog geen veiligheidsmelders gekozen.","No safety detectors selected yet.")),
      button(t.choose,()=>panel.choose()));
    return;
  }
  const filters = el("div",undefined,"hc-filters"), cards=el("div",undefined,"hc-cards");
  const search = el("input");
  search.type="search";
  search.placeholder=say("Zoek melder, ruimte of telefoon","Find a detector, room or phone");
  search.setAttribute("aria-label",search.placeholder);
  search.value=detail.search || "";
  const items = rows.map(row=>({row,node:showRoute(panel,row,detail)}));
  cards.append(...items.map(item=>item.node));
  const empty = el("p",say("Geen melders voor deze selectie.","No detectors match this selection."));
  empty.setAttribute("role","status"); cards.append(empty);
  const choices = [
    ["all",say("Alle","All"),()=>true],
    ["attention",say("Aandacht","Attention"),r=>r.attention],
    ["missing",say("Geen telefoon gekozen","No phone selected"),r=>r.missing && !r.intended],
    ["intended",say("Bewuste keuzes","Deliberate choices"),r=>r.intended],
  ];
  const apply = ()=>{
    const words = searchTerms(detail.search);
    const match = choices.find(([key])=>key===detail.filter)[2];
    let count=0;
    for (const {row,node} of items) {
      node.hidden = !match(row) || !matchesTerms(words,row.name,row.room,row.type,...row.outputs.map(o=>o.label));
      if (!node.hidden) count++;
    }
    empty.hidden=!!count;
    for (const b of filters.querySelectorAll("button")) b.setAttribute("aria-pressed",String(b.dataset.name===detail.filter));
  };
  for (const [key,label,match] of choices) {
    const b = button(label+" · "+rows.filter(match).length,()=>{detail.filter=key;apply();});
    b.dataset.name=key;filters.append(b);
  }
  search.addEventListener("input",()=>{detail.search=search.value;apply();});
  const heading = el("h3",say("Stille oefening per melder","Silent drill by detector"));
  output.append(heading,filters);
  if (rows.length>5 || detail.search) output.append(search);
  panel.practiceReview(output,rows);
  output.append(cards,el("small",say("Alleen veiligheidsmelders. Een status in Home Assistant bevestigt geen live contact, ontvangst of werking.",
    "Safety detectors only. A Home Assistant state cannot verify live contact, delivery or operation.")));
  apply();
}

export function homeCheck(panel,dialog,detail) {
  const say = language(panel);
  const output = el("div",undefined,"hc-output");
  const message = el("p",say("Elke melder wordt apart bekeken. Er wordt niets verstuurd of ingeschakeld.",
    "Each detector is considered separately. Nothing is sent or activated."),"hc-note");
  message.prepend(icon("volume-off"));
  if(detail.review) message.hidden=true;
  dialog.append(el("h2",title(panel)),message,output);
  detail.filter ??= "all"; detail.search ??= ""; detail.opened ??= new Set();
  let serial = 0, signature;
  const refresh = async (force=false)=>{
    const d = panel.data;
    if (!d || panel.detail!==detail) return;
    const next = JSON.stringify([d.entry_id,d.revision,d.routing_revision,d.sources,otherSources(d),d.groups,
      d.hazard_groups,d.automation,d.review,d.valve_choices,d.valve_diagnostics,d.phone_preferences,d.phone_evidence,d.maintenance,d.reminders,d.water_leak?.incidents,panel._hass.language]);
    if (!force && signature===next) return;
    signature=next;
    const id=++serial;
    const generation=panel.generation;
    const current=()=>id===serial && generation===panel.generation && panel.detail===detail && panel.data && output.isConnected;
    const active=panel.shadowRoot.activeElement;
    const focus=active && output.contains(active) ? [active.closest(".hc-card")?.dataset.key,
      active.dataset.name,active.tagName,active.textContent,active.selectionStart] : null;
    const scroll=detail.returnTop??dialog.scrollTop;
    const restore=detail.returnControl??active?.dataset.review;
    const expanded=[...output.querySelectorAll("details[open] > summary")].map(s=>s.textContent);
    output.setAttribute("aria-busy","true");
    const loading=el("p",say("Routes controleren…","Checking routes…"));
    loading.setAttribute("role","status");
    output.replaceChildren(loading);
    try {
      const snapshot=await panel._hass.callWS({type:"alarmmesh/alarm_settings",whole_home:true});
      if (!current()) return;
      const data=panel.data;
      if (!snapshot.readonly || snapshot.entry_id!==data.entry_id || snapshot.revision!==data.revision ||
          snapshot.routing_revision!==(data.routing_revision ?? 0) ||
          snapshot.settings_revision!==(data.automation?.settings?.revision ?? 0)) throw Error("changed");
      const rows=routes(panel,snapshot);
      output.replaceChildren();
      detail.redraw=row=>{
        if(!current())return;
        row.intended=!!panel.noPhoneChoices[row.key];
        output.replaceChildren();
        renderCheck(panel,output,detail,rows);
        const card=[...output.querySelectorAll(".hc-card")].find(node=>node.dataset.key===row.key && !node.hidden);
        (card?.querySelector(".confirm-choice") || output.querySelector(".hc-filters [aria-pressed=true]"))?.focus({preventScroll:true});
      };
      renderCheck(panel,output,detail,rows);
      if (focus) {
        const [key,filter,tag,text,pos]=focus;
        const target=[...output.querySelectorAll("summary,button,input")].find(node=>
          node.tagName===tag && node.closest(".hc-card")?.dataset.key===key &&
          (filter ? node.dataset.name===filter : tag!=="BUTTON" || text===node.textContent));
        target?.focus({preventScroll:true});
        if (target && tag==="INPUT" && pos!=null) target.setSelectionRange(pos,pos);
      }
      for(const s of output.querySelectorAll("details>summary")) if(expanded.includes(s.textContent))s.parentNode.open=true;
      if(restore) [...output.querySelectorAll("[data-review]")].find(n=>n.dataset.review===restore)?.focus({preventScroll:true});
      dialog.scrollTop=scroll;
      delete detail.returnTop;delete detail.returnControl;
      if (detail.returnKey) {
        const card=[...output.querySelectorAll(".hc-card")].find(node=>node.dataset.key===detail.returnKey);
        if (card && !card.hidden) card.querySelector("summary").focus({preventScroll:true});
        delete detail.returnKey;
      }
    } catch {
      if (!current()) return;
      const error=el("p",say("De controle kon niet worden bijgewerkt. Probeer opnieuw.",
        "The check could not be updated. Please retry."));
      error.setAttribute("role","alert");
      output.replaceChildren(error,button(panel.t.refreshData,()=>refresh(true)));
    } finally { if(current()) output.setAttribute("aria-busy","false"); }
  };
  detail.dispose=()=>{serial++;};
  detail.refresh=()=>refresh();
  refresh();
}
