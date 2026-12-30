import { el, icon, button, hazardData, kindIcons } from "./ui.js?v=0.2.0-beta.23";
import { assessRoute } from "./home-check.js?v=0.2.0-beta.23";

const language = panel => panel._hass.language?.startsWith("nl") ? (nl,en) => nl : (nl,en) => en;
const symbols = {phone:"cellphone-message",siren:"volume-high",valve:"water-pump",script:"lightning-bolt-outline"};
const sourceKey = id => "source:" + id;
const outputKey = item => item.category + ":" + item.target;

export function scenario() {
  return {missing:new Set(), open:false, view:null};
}

// The snapshot is immutable. Failures are a dialog-local projection, never HA state.
// Smoke uses one episode. Other kinds notify separately for each incident.
export function practiceModel(panel, kind, ids, raw, scenario) {
  const say = language(panel), smoke = kind === "smoke";
  const sources = smoke ? panel.data.sources : hazardData(panel.data,kind).sources;
  const choices = new Map(), destinations = new Map();
  const inputs = raw.map((route,i) => {
    const id = ids[i], source = sources.find(s => (smoke ? s.entity_id : s.key) === id);
    const groups = (route.groups || []).map(g => ({...g,id:g.id || g.group}));
    const row = assessRoute(panel,{...route,kind,source:id,groups},{...source,kind});
    if (row.usable && !row.paused) choices.set(sourceKey(id),{label:row.name,icon:kindIcons[kind]});
    for (const item of row.outputs) {
      if (item.eligible && item.category !== "script" && !(item.category==="siren" && ids.includes(item.source))) {
        const receiver=item.category==="siren" && panel.data.sources.find(s=>s.entity_id===item.source);
        const label=receiver?.area_name && receiver.name?.includes(receiver.area_name) ? receiver.name : item.label;
        choices.set(outputKey(item),{label,icon:symbols[item.category]});
      }
    }
    return {...row,preview:route.notification_preview,recovery:route.notification_recovery};
  });
  const {missing} = scenario;
  for (const key of missing) if (!choices.has(key)) missing.delete(key);
  for (const row of inputs) {
    row.lost = missing.has(sourceKey(row.id));
    if (row.lost) row.reasons.unshift(say("Uitval gesimuleerd","Simulated outage"));
    for (const item of row.outputs) {
      if (item.category === "siren" && ids.includes(item.source)) continue;
      if (item.eligible && (row.lost || missing.has(outputKey(item)))) {
        item.eligible = false;
        item.simulated = true;
        item.text = row.lost ? say("Bron valt weg","Source offline") : say("Uitval gesimuleerd","Simulated outage");
      }
      const key = JSON.stringify([outputKey(item),item.groupId && item.category==="script" ? item.groupId : "",
        item.phase,item.order,!smoke && item.category==="phone" ? row.id : ""]);
      const old = destinations.get(key);
      if (old?.eligible && !item.eligible) continue;
      if (!old || (!old.eligible && item.eligible)) destinations.set(key,{...item,from:[],origin:row});
      destinations.get(key).from.push(row.id);
    }
  }
  const outputs = [...destinations.values()];
  for (const o of outputs) {
    if (smoke && o.category==="phone" && o.from.length>1 && raw[0].combined_preview)
      o.origin={...o.origin,preview:raw[0].combined_preview};
  }
  const active = category => outputs.filter(o => o.eligible && o.category === category);
  const skipped = outputs.filter(o => !o.eligible);
  return {kind,inputs,outputs,active,skipped,choices,scenario};
}

export function connectionsFor(panel, plan) {
  const say = language(panel);
  return plan.outputs.filter(o => !o.inactive && ["phone","siren"].includes(o.category)).map(o => {
    const phone = o.category === "phone";
    const text = phone ? (plan.kind === "smoke" ? say("Zou een rookmelding krijgen","Would be sent a smoke alert") :
      panel.t[plan.kind+"WouldNotify"]) : say("Zou een startopdracht krijgen","Would be sent a start request");
    return {from:o.from, to:phone ? o.target : o.source, phone, name:o.label, skipped:!o.eligible,
      groups:o.via?.filter(v=>v.reason==="preview_eligible").map(v=>v.group),
      state:o.eligible ? text : o.text + (phone ? "" : say(" · Geen startopdracht"," · Start request would be skipped"))};
  });
}

function whatIf(panel, plan, redraw) {
  const say = language(panel), {scenario,choices,active} = plan;
  const {missing} = scenario;
  const box = el("details",null,"practice-if");
  const title = el("summary",say("Wat als iets uitvalt?","What if something goes offline?"));
  title.prepend(icon("connection"));
  if (missing.size) title.append(el("small",say("Simulatie","Simulation")+" · "+missing.size));
  box.append(title,el("p",say("Vink aan wat wegvalt. Alleen deze oefening verandert.","Select what goes offline. Only this practice changes.")));
  const list = el("div",null,"practice-choices");
  const change = (key,update) => {
    update();
    scenario.open = true;
    const host = box.closest(".exercise");
    redraw();
    const focus = [...host.querySelectorAll(".practice-if input")].find(i=>i.value===key);
    (focus || host.querySelector(".practice-if summary"))?.focus({preventScroll:true});
  };
  for (const [key,choice] of choices) {
    const label = el("label"), input = el("input");
    input.type="checkbox";
    input.value=key;
    input.checked=missing.has(key);
    input.onchange=()=>change(key,()=>input.checked ? missing.add(key) : missing.delete(key));
    label.append(input,icon(choice.icon),el("span",choice.label));
    list.append(label);
  }
  box.append(list);
  if (missing.size) {
    const result = el("div",null,"practice-remaining");
    result.setAttribute("role","status");
    const phones = active("phone"), others = plan.outputs.filter(o=>o.eligible && o.category!=="phone");
    result.append(el("strong",phones.length ? say("Zouden een bericht krijgen · ","Would be sent an alert · ")+
      [...new Set(phones.map(o=>o.label))].join(", ") : say("Geen telefoon zou een melding krijgen","No phone would receive a notification")));
    if (others.length) result.append(el("span",say("Nog in de route · ","Still on the route · ")+others.map(o=>o.label).join(", ")));
    else if (!phones.length) result.append(el("span",say("Er blijft geen actie over.","No actions remain.")));
    box.append(result,button(say("Uitval wissen","Reset outages"),()=>change(null,()=>missing.clear())));
  }
  box.open = scenario.open;
  box.ontoggle=()=>{if(box.isConnected) scenario.open=box.open;};
  return box;
}

export function phoneExample(panel,plan) {
  const phones = plan.active("phone"), say = language(panel);
  if (!phones.length) return null;
  const section = el("div",null,"drill-phone"), card = el("div");
  function paint(item) {
    const row = item.origin, preview = row.preview;
    const profile = item.profile || (row.smoke && panel.data.automation?.settings?.recipients?.find(r=>r.service===item.target)?.profile);
    const privacy = panel.data.phone_preferences?.private_alerts || preview?.private;
    const route = row.smoke ? say("Gedeelde rookmeldingen","Shared smoke alerts") :
      row.groups.filter(g=>g.phones?.includes(item.target)).map(g=>g.name).join(" · ") || panel.t.defaultPhones;
    const heading=el("strong",item.label);
    heading.prepend(icon("cellphone-message"));
    card.replaceChildren(heading);
    // Never reconstruct private text in the browser or display a stale public example.
    if (preview && (!privacy || preview.private)) {
      card.append(el("b",preview.title),el("span",preview.message));
    } else card.append(el("span",privacy ? say("Privémelding","Private notification") : panel.t.previewStale));
    const sound = item.applySound===false && profile ? {...profile,sound:"default",critical:false} : profile;
    card.append(el("small",panel.phoneSummary(panel.privateSound(sound))),
      el("small",say("Via ","Via ")+route),el("small",say("Voorbeeld · niets verstuurd","Preview · nothing sent")));
  }
  if (phones.length>1) {
    const pick=el("select");
    pick.setAttribute("aria-label",say("Voorbeeld per telefoon","Preview per phone"));
    phones.forEach((p,i)=>{
      const option=el("option",p.label+(plan.inputs.length>1 && plan.kind!=="smoke" ? " · "+p.origin.name : ""));
      option.value=String(i);
      pick.append(option);
    });
    pick.onchange=()=>paint(phones[Number(pick.value)]);
    section.append(pick);
  }
  paint(phones[0]);
  section.append(card);
  return section;
}

// Reuse the same nodes in both views. This keeps the text, simulated exclusions,
// link endpoints and highlighted step identical when switching views mid-tour.
function homeLayout(panel,diagram) {
  const list=[...diagram.querySelectorAll(".route-floor")].map(group=>[group,[...group.querySelectorAll(".route-card")]]);
  const cards=list.flatMap(([,items])=>items);
  const house=[];
  const grouped=new Set();
  for (const {floor,rooms} of panel.homeFloors()) {
    const level=el("section",undefined,"practice-level");
    const header=el("h4",floor?.name || language(panel)("Geen verdieping","No floor assigned"));
    header.prepend(icon("layers-outline"));
    const lanes=[];
    for (const room of rooms.values()) {
      const matched=cards.filter(c=>c.place && !grouped.has(c) && room.sources.some(s=>
        c.place.kind===s.kind && c.place.id===(s.kind==="smoke"?s.entity_id:s.key)));
      if (!matched.length) continue;
      for(const c of matched) grouped.add(c);
      lanes.push(...matched);
    }
    if (!lanes.length) continue;
    if(floor || house.length) level.append(header);
    house.push([level,lanes]);
  }
  for(const [group,items] of list) {
    const rest=items.filter(c=>!grouped.has(c));
    if(rest.length) house.push([group,rest]);
  }
  return view=>{
    const groups=view==="house"?house:list;
    for(const node of [...diagram.children]) if(node.localName!=="svg") node.remove();
    for(const [group,items] of groups) {
      for (const card of items) if(card.place) {
        if (view==="house") {
          card.tabIndex=0;
          card.setAttribute("role","button");
          card.setAttribute("aria-expanded","false");
          card.setAttribute("aria-label",card.dataset.room+" · "+card.querySelector("strong").textContent+" · "+
            [...card.querySelectorAll("span,strong:not(:first-of-type)")].map(n=>n.textContent).join(" · "));
        } else for(const attr of ["aria-label","tabindex","role","aria-expanded"]) card.removeAttribute(attr);
      }
      group.append(...items);
      diagram.append(group);
    }
  };
}

export function preparePractice(panel, wrapper, diagram, options) {
  const say = language(panel), plan = options.plan, {scenario} = plan;
  const toolbar = el("div",null,"practice-toolbar");
  const controls = [];
  const arrange=homeLayout(panel,diagram);
  const choose = view => {
    scenario.view = view;
    wrapper.dataset.view = view;
    arrange(view);
    for (const control of controls) control.setAttribute("aria-pressed",String(control.dataset.view===view));
    diagram.drawLines?.();
  };
  for (const [view,label,glyph] of [["house",say("Woning","Home"),"home-outline"],["list",say("Lijst","List"),"format-list-bulleted"]]) {
    const control=button(label,()=>choose(view));
    control.dataset.view = view;
    control.prepend(icon(glyph));
    controls.push(control);
    toolbar.append(control);
  }
  wrapper.insertBefore(toolbar,diagram);
  if (plan.choices.size) {
    const box=whatIf(panel,plan,options.redraw);
    box.addEventListener("toggle",()=>{if(box.open) options.stopForInput?.();});
    wrapper.insertBefore(box,diagram);
  }
  choose(scenario.view || (options.guided ? "house" : "list"));
  const phones = phoneExample(panel,plan);
  if (phones) {
    const extra = el("details",null,"practice-examples");
    extra.append(el("summary",panel.t.messagePreview),phones);
    wrapper.append(extra);
  }
  const main = plan.inputs[0];
  const pure = !scenario.missing.size && plan.inputs.length===1 && main.id===options.detail.id;
  if (pure) panel.markPractice(options.detail,"viewed");
  options.onComplete = () => {
    if (pure && wrapper.isConnected && panel.data?.available && !panel.hasLiveAlarm(panel.data)) panel.markPractice(options.detail,"completed");
  };
}

export function remainingSteps(panel, plan, add) {
  const say=language(panel);
  const scripts=plan.active("script");
  add("valve","water-pump",say("Sluitopdracht · wacht op de stand","Close request · wait for position"),
    plan.active("valve").map(o=>o.label));
  add("action",symbols.script,say("Extra acties","Additional actions"),scripts.filter(o=>o.phase!=="recovery").map(o=>o.label));
  const blocked=plan.skipped.map(o=>o.label+" · "+o.text);
  for(const row of plan.inputs) if(row.lost || !row.usable || row.paused) blocked.unshift(row.name+" · "+row.reasons.join(" · "));
  add("skipped","alert-outline",say("Overgeslagen","Skipped"),blocked);
  const recovery=scripts.filter(o=>o.phase==="recovery").map(o=>o.label);
  if (plan.kind==="smoke" && plan.active("phone").some(p=>p.origin.recovery))
    recovery.push(say("Herstelmelding zodra alle rookmeldingen voorbij zijn.","Recovery message when all smoke reports have cleared."));
  if(plan.kind==="water" && plan.outputs.some(o=>o.category==="valve"))
    recovery.push(say("De kraan gaat niet automatisch open.","The valve will not reopen automatically."));
  add("recovery","restore",say("Bij herstel","On recovery"),recovery);
}

export function extraConnections(panel,plan) {
  const say=language(panel);
  return plan.outputs.filter(o=>["valve","script"].includes(o.category)).map((item,i)=>({
    to:"action:"+i,from:item.from,extra:item.category,skipped:!item.eligible,
    branch:item.category==="valve" ? "valve" : item.phase==="recovery" ? "recovery" : "action",
    name:item.label, state:item.category==="valve" && item.eligible ?
      say("Zou een sluitopdracht krijgen · stand nog te bevestigen","Would request closure · position not yet confirmed") : item.text
  }));
}
