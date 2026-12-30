/* Family-facing views. The drill reads route assessments; its clock and sources
 * belong exclusively to the open dialog. */
import { practiceModel, scenario, connectionsFor, extraConnections, preparePractice, remainingSteps, phoneExample } from "./practice.js?v=0.2.0-beta.23";
import { hazardData, otherSources } from "./ui.js?v=0.2.0-beta.23";
const node = (tag, text) => {
  const element = document.createElement(tag);
  if (text != null) element.textContent = text;
  return element;
};
const action = (text, handler) => {
  const element = node("button", text);
  element.type = "button";
  element.className = "button";
  element.onclick = handler;
  return element;
};
const language = panel => (nl, en) => panel._hass.language?.startsWith("nl") ? nl : en;

// Keep a missing reading distinct from an unavailable siren or a disabled route.
function readingWarning(panel, source) {
  const say = language(panel);
  if (!source || source.status === "MISSING" || source.state === "missing") return say("Melder ontbreekt", "Detector missing");
  if (source.status === "UNREACHABLE" || source.state === "unavailable") return say("Melder onbereikbaar", "Detector unavailable");
  if (source.status === "UNKNOWN" || source.state === "unknown") return say("Status onbekend", "Status unknown");
  return "";
}

export function practiceChoice(panel, source, label, onClick) {
  const choice = action(label, onClick);
  const warning = readingWarning(panel,source);
  if (warning) {
    choice.classList.add("practice-warning");
    choice.append(node("span", warning));
  }
  return choice;
}

function skippedReceivers(panel, routes, ids) {
  const say = language(panel);
  const sources = new Map([...panel.data.sources, ...(panel.data.heat?.sources || [])].map(s => [s.entity_id,s]));
  const skipped = new Map();
  const eligible = new Set(routes.flatMap(route => route.targets.filter(t => t.eligible).map(t => t.target)));
  for (const [i, route] of routes.entries()) for (const target of route.targets) {
    if (eligible.has(target.target) || ids.includes(target.source)) continue;
    const reason = readingWarning(panel, sources.get(target.source)) ||
      (target.via.some(v => v.reason === "control_unavailable") ? say("Sirene niet beschikbaar", "Siren unavailable") : "");
    if (!reason) continue;
    const row = skipped.get(target.source) || {to:target.source, from:[], groups:[], skipped:true,
      state:reason + say(" · Geen startopdracht", " · Start request would be skipped")};
    row.from.push(ids[i]);
    row.groups.push(...target.via.map(v => v.group));
    skipped.set(target.source, row);
  }
  return [...skipped.values()];
}

function icon(name) {
  const element = node("ha-icon");
  element.setAttribute("icon", "mdi:" + name);
  element.setAttribute("aria-hidden", "true");
  return element;
}

// A guide step explains one set of destinations. The order is for reading,
// not a schedule of device commands. All steps use the same read-only preview.
function practiceGuide(panel, wrapper, diagram, options) {
  const say = language(panel);
  const reduce = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");
  const manual = () => reduce?.matches || ["reduced","off"].includes(panel.dataset.motion);
  const originalHint = options.hint?.textContent;
  const steps = [];
  const cards = [...diagram.querySelectorAll(".route-card")];
  options.stopForInput = () => {if(timer!=null) pause();};
  const items = kind => cards.filter(c => c.dataset.branch === kind);
  const names = kind => items(kind).map(c => c.querySelector("strong").textContent);
  const summary = labels => labels.slice(0, 3).join(" · ") +
    (labels.length > 3 ? "  +" + (labels.length - 3) : "");
  const add = (kind, symbol, title, labels) => {
    if (labels.length) steps.push({kind, symbol, title, text:summary(labels)});
  };
  add("source", "access-point", say("Hier begint de oefening", "Practice starts here"), names("source"));
  add("siren", "volume-high", say("Startopdracht voor sirenes", "Siren start request"), names("siren"));
  add("phone", "cellphone-message", say("Melding op de telefoon", "Phone notification"), names("phone"));
  remainingSteps(panel,options.plan,add);
  if (steps.length === 1) add("end", "stop-circle-outline", say("De route stopt hier", "The route ends here"),
    [say("Geen andere bestemming in deze oefening.", "No other destination in this preview.")]);

  const guide = node("div");
  guide.className = "route-guide";
  const bar = node("div"), stage = node("div"), rail = node("div");
  bar.className = "guide-controls";
  stage.className = "guide-stage";
  stage.setAttribute("role","status");
  stage.setAttribute("aria-atomic","true");
  rail.className = "guide-progress";
  rail.setAttribute("aria-hidden","true");
  rail.append(...steps.map(() => node("span")));
  const label = (button, glyph, text) => {
    button.title = text;
    button.replaceChildren(icon(glyph), node("span", text));
  };
  const button = (id, glyph, text, click) => {
    const b = action("", click);
    b.dataset.guide = id;
    label(b, glyph, text);
    bar.append(b);
    return b;
  };
  const duration = 4200;
  let index = -1, timer, started, remaining = duration;
  const previous = button("previous", "chevron-left", say("Vorige","Previous"), () => show(index-1, false));
  const play = button("play", "play", "", () => {
    if (index < 0) show(0, !manual());
    else if (timer != null) pause();
    else run();
  });
  const next = button("next", "chevron-right", say("Volgende","Next"), () => show(index+1, false));
  const all = button("all", "view-list-outline", say("Hele route","Full route"), () => show(-1, false));
  guide.append(bar, rail, stage);
  wrapper.insertBefore(guide, diagram);

  function stop() {
    clearTimeout(timer);
    timer = undefined;
    document.removeEventListener("visibilitychange", onVisibility);
    reduce?.removeEventListener?.("change", pause);
  }
  function onVisibility() { if (document.hidden) pause(); }
  function pause() {
    if (timer != null) remaining = Math.max(0, remaining - (performance.now() - started));
    stop();
    wrapper.dataset.playback = "paused";
    label(play, "play", say("Hervat","Resume"));
  }
  function run() {
    if (document.hidden || !panel.data?.available || panel.hasLiveAlarm(panel.data)) return pause();
    started = performance.now();
    wrapper.dataset.playback = "playing";
    label(play, "pause", say("Pauze","Pause"));
    document.addEventListener("visibilitychange", onVisibility);
    reduce?.addEventListener?.("change", pause);
    timer = setTimeout(() => {
      if (diagram.isConnected && panel.data?.available && !panel.hasLiveAlarm(panel.data)) show(index+1, true);
      else stop();
    }, remaining);
  }
  function show(to, automatic) {
    stop();
    remaining = duration;
    wrapper.classList.toggle("manual-step", !automatic);
    const focused = panel.shadowRoot.activeElement;
    const ended = to >= steps.length;
    index = ended ? -1 : to;
    const step = steps[index];
    const kind = step?.kind || "all";
    wrapper.dataset.step = kind;
    if (options.hint) options.hint.textContent = step
      ? say("Alles blijft stil. De volgorde is alleen ter uitleg.", "Nothing is sent. The order is for illustration only.")
      : originalHint;
    for (const card of cards) card.classList.toggle("guide-current", card.dataset.branch === kind);
    for (const line of diagram.querySelectorAll("svg path[data-branch]")) {
      line.classList.toggle("guide-current", line.dataset.branch === kind);
    }
    const box = wrapper.closest(".exercise");
    for (const d of box?.querySelectorAll("details[data-branch]") || []) {
      d.classList.toggle("guide-current", d.dataset.branch === kind || (kind === "skipped" && d.dataset.branch === "off"));
    }
    for (const b of [previous, next, all]) b.hidden = !step;
    previous.disabled = index === 0;
    label(next,index===steps.length-1 ? "check" : "chevron-right",index===steps.length-1 ? say("Afronden","Finish") : say("Volgende","Next"));
    rail.hidden = !step;
    for(const [i,part] of [...rail.children].entries()) part.dataset.current=String(i===index);
    stage.hidden = !step && !ended;
    stage.replaceChildren();
    if (step) {
      const current = say("Stap ","Step ") + (index+1) + say(" van "," of ") + steps.length;
      const title = node("strong", step.title);
      const copy = node("div");
      const caption = node("span",step.text);
      caption.className="guide-caption";
      copy.append(node("small", current), title, caption);
      const glyph = node("div");
      glyph.setAttribute("aria-hidden", "true");
      if (["siren","phone","action"].includes(kind)) {
        glyph.className = "guide-hop";
        glyph.append(icon("access-point"), node("i"));
      } else glyph.className = "guide-symbol";
      glyph.append(icon(step.symbol));
      stage.append(glyph, copy);
      [...rail.children].forEach((part,i) => {part.dataset.reached = String(i <= index);});
      if (kind==="phone" && options.plan) {
        const sample = phoneExample(panel,options.plan);
        if (sample) {
          copy.append(sample);
          if (sample.querySelector("select")) automatic=false;
        }
      }
      const here = cards.filter(c=>c.dataset.branch===kind && c.dataset.room);
      if (here.length && wrapper.dataset.view==="house" && (kind==="source" || kind==="siren")) {
        const byLevel=new Map();
        for (const card of here) {
          const label=card.place.floor || "";
          if (!byLevel.has(label)) byLevel.set(label,new Set());
          byLevel.get(label).add(card.dataset.room);
        }
        caption.textContent=summary([...byLevel].map(([level,rooms])=>[level,[...rooms].join(", ")].filter(Boolean).join(" · ")));
      }
      if (automatic) run(); else pause();
    } else {
      wrapper.dataset.playback = "idle";
      label(play, ended ? "replay" : "play", ended ? say("Opnieuw afspelen","Replay") : say("Stap voor stap","Step by step"));
      if (ended) options.onComplete?.();
      if (ended) stage.append(node("strong", say("Route bekeken. Er is niets verstuurd.", "Preview complete. Nothing was sent.")));
    }
    if (focused && bar.contains(focused) && (focused.hidden || focused.disabled)) play.focus();
  }
  diagram.stopGuide = stop;
  show(options.guided ? 0 : -1, options.guided && !manual());
}

const svgNS = "http://www.w3.org/2000/svg";

// The text on each destination carries the same information as its connector.
class FloorRouteDiagram extends HTMLElement {
  connectedCallback() {
    if (!globalThis.ResizeObserver) return;
    this.observer = new ResizeObserver(() => this.drawLines());
    this.observer.observe(this);
    for (const card of this.querySelectorAll(".route-card")) this.observer.observe(card);
  }
  disconnectedCallback() { this.observer?.disconnect(); this.stopGuide?.(); }
  drawLines() {
    const svg = this.querySelector("svg");
    if (!svg || !this.links) return;
    svg.replaceChildren();
    const bounds = this.getBoundingClientRect();
    if (!bounds.width) return;
    const point = card => {
      const rect = card.getBoundingClientRect();
      return {x:rect.left - bounds.left, y:rect.top + rect.height / 2 - bounds.top};
    };
    const origins = [...new Set(this.links.map(link => link.from))];
    for (const {from, to} of this.links) {
      const a = point(from), b = point(to);
      const lane = 5 + 20 * (origins.indexOf(from) + 1) / (origins.length + 1);
      const path = document.createElementNS(svgNS, "path");
      const port=(card,p)=>{
        if (!card.closest(".practice-level") || p.x<45) return {start:p.x+" "+p.y, y:p.y, end:p.x+" m -5 -3 5 3 -5 3"};
        const rect=card.getBoundingClientRect(), y=rect.top-bounds.top-9, x=p.x+20;
        return {start:x+" "+(y+9)+" V "+y,y,end:x+" v 8 m -3 -5 3 5 3 -5"};
      };
      const start=port(from,a), end=port(to,b);
      path.setAttribute("d","M "+start.start+" H "+lane+" V "+end.y+" H "+end.end);
      svg.append(path);
      if (this.stopGuide) {
        const trace = path.cloneNode();
        trace.dataset.branch = to.dataset.branch;
        trace.setAttribute("pathLength","1");
        trace.classList.toggle("guide-current", to.classList.contains("guide-current"));
        svg.append(trace);
      }
    }
  }
}
if (!customElements.get("alarmmesh-floor-routes")) customElements.define("alarmmesh-floor-routes", FloorRouteDiagram);

function routeDiagram(panel, originIds, connections, options = {}) {
  const say = language(panel), t = panel.t;
  const data = panel.data, origins = [...new Set(originIds)];
  if (!origins.length) return null;
  if (options.plan) connections = [...connections,...extraConnections(panel,options.plan)];
  const known = new Map((options.hazard ? options.sources || [] : [...data.sources, ...(data.heat?.sources || [])])
    .map(s => [options.hazard ? s.key : s.entity_id, s]));
  const phoneName = id => data.automation?.recipients?.find(phone => phone.service === id)?.name || id.replace(/^mobile_app_/, "").replaceAll("_", " ");
  const sourceName = id => known.get(id)?.name || options.names?.get(id) || id;
  const wrapper = node("section");
  wrapper.className = "floor-route-map" + (options.practice ? " is-practice" : "");
  const title = node("h3");
  wrapper.append(title);
  const diagram = node("alarmmesh-floor-routes");
  const svg = document.createElementNS(svgNS, "svg");
  svg.setAttribute("aria-hidden", "true");
  diagram.append(svg);
  const rows = new Map(), floors = new Map(), originCards = new Map(), links = [];
  for (const id of origins) rows.set("source:" + id, {id, origin:true, states:new Set(), from:new Set()});
  for (const edge of connections) {
    const parents = (edge.from || []).filter(id => origins.includes(id) && (edge.phone || id !== edge.to));
    if (!parents.length || !edge.to) continue;
    const key = (edge.phone ? "phone:" : "source:") + edge.to + (edge.phone && options.plan && options.hazard ? ":"+parents[0] : "");
    const row = rows.get(key) || {id:edge.to, phone:edge.phone, extra:edge.extra, branch:edge.branch, name:edge.name, states:new Set(), from:new Set()};
    if (edge.skipped) row.skipped = true;
    if (edge.evidence) (row.evidence ??= []).push(edge.evidence);
    for (const id of parents) row.from.add(id);
    if (edge.state) row.states.add(edge.state);
    for (const group of edge.groups || []) {
      const name = (data.groups.find(g => g.id === group) || data.hazard_groups?.find(g=>g.id===group))?.name;
      if (name) (row.groups ??= new Set()).add(name);
    }
    rows.set(key, row);
  }
  const sensors=[...rows.values()].filter(r=>!r.phone && !r.extra);
  const byFloor=new Set(sensors.map(r=>known.get(r.id)?.floor?.id).filter(Boolean)).size>1;
  const byRoom=sensors.length>1 && !byFloor && sensors.some(r=>known.get(r.id)?.area_name || known.get(r.id)?.area);
  title.textContent=options.practice
    ? byFloor?say("Oefenroute per verdieping","Practice route by floor"):byRoom?say("Oefenroute per ruimte","Practice route by room"):say("Oefenroute","Practice route")
    : byFloor?say("Incidentroute per verdieping","Incident route by floor"):byRoom?say("Alarmroute per ruimte","Alarm route by room"):say("Alarmroute","Alarm route");
  for (const row of rows.values()) {
    const src = row.phone || row.extra ? null : known.get(row.id);
    const floor = src?.floor;
    const room=src?.area_name || src?.area;
    const key = row.extra ? "actions" : row.phone ? "phones" : byRoom ? "room:"+(src?.area_id || room || "") : floor ? "floor:" + floor.id : "unassigned";
    if (!floors.has(key)) floors.set(key, {
      name:row.extra ? t.incidentActions : row.phone ? t.phones || say("Telefoons", "Phones") : byRoom ? room || say("Geen ruimte","No room assigned") : floor?.name || say("Verdieping onbekend", "No floor assigned"),
      order:row.extra ? 3 : row.phone ? 2 : floor ? 0 : 1, level:floor?.level, rows:[]
    });
    floors.get(key).rows.push(row);
  }
  for (const floor of [...floors.values()].sort((a,b) => a.order-b.order ||
      (a.level ?? Infinity)-(b.level ?? Infinity) || a.name.localeCompare(b.name))) {
    const group = node("section");
    group.className = "route-floor";
    if (byFloor || byRoom || floor.order>=2) group.append(node("h4", floor.name));
    for (const row of floor.rows) {
      const src = known.get(row.id), card = node("div");
      card.className = "route-card" + (row.origin ? " route-origin" : "");
      const input = row.origin && options.plan?.inputs.find(r=>r.id===row.id);
      const warning = options.practice && row.origin && (readingWarning(panel, src) ||
        (input && (input.lost || !input.usable || input.paused) && input.reasons.join(" · ")));
      if (options.practice) card.dataset.branch = row.origin ? "source" : row.skipped ? "skipped" : row.branch || (row.phone ? "phone" : "siren");
      if (row.skipped || warning) card.classList.add("route-warning");
      const icon = node("ha-icon");
      icon.setAttribute("aria-hidden","true");
      icon.setAttribute("icon","mdi:" + (row.skipped || warning ? "alert-outline" : row.extra==="valve" ? "water-pump" : row.extra ? "lightning-bolt-outline" : row.phone ? "cellphone-message" : row.origin ? "access-point" : "volume-high"));
      const body = node("div");
      if (options.plan && src) {
        const room = src.area_name || src.area || t.noRoom;
        card.dataset.room = room;
        card.place = {id:row.id,kind:row.origin ? options.plan.kind : src.kind || (data.sources.some(s=>s.entity_id===row.id)?"smoke":"heat"),
          floor:src.floor?.name};
        card.expand=()=>{
          options.stopForInput?.();
          card.setAttribute("aria-expanded",String(card.getAttribute("aria-expanded")!=="true"));
          diagram.drawLines?.();
        };
        const place = node("b",room);
        place.className = "practice-room";
        body.append(place);
      }
      body.append(node("strong", row.extra ? row.name : row.phone ? row.name || phoneName(row.id) : sourceName(row.id)));
      if (!byRoom && !row.phone && (src?.area_name || src?.area) && (src.area_name || src.area) !== sourceName(row.id)) {
        const area = node("small",src.area_name || src.area);
        area.className="practice-list-area";
        body.append(area);
      }
      if (row.origin) {
        originCards.set(row.id, card);
        const hazard = options.hazard;
        let state = hazard ? t[hazard + "_on"] : say("Rook gemeld", "Smoke reported");
        if (options.practice) state = hazard ? t[hazard + "Practice"] : say("Oefening met rook", "Simulated smoke");
        else if (options.archived) state = hazard ? t[hazard + "Reported"] : say("Meldde rook", "Reported smoke");
        else if (hazard && src?.state !== "on") state = t[hazard + "_" + (src?.state || "unavailable")];
        else if (!hazard && src?.status !== "SMOKE_REPORTED") state = t[src?.status] || t.guide_unknown;
        body.append(node("span", state));
        if (warning) body.append(node("strong", warning));
        if (src?.capability?.matter?.source_kind === "interconnect_smoke") body.append(node("small", t.forwardedSmoke));
      }
      for (const evidence of row.evidence || []) {
        const receipt = node("div");
        receipt.className = "route-evidence";
        receipt.dataset.state = evidence.level;
        receipt.append(node("span", evidence.request), node("strong", evidence.feedback));
        if (evidence.detail) receipt.append(node("small", evidence.detail));
        body.append(receipt);
      }
      for (const state of row.states) body.append(node(row.skipped ? "strong" : "span", state));
      if (row.from.size) {
        const sender=node("small", say("Van ", "From ") + [...row.from].map(sourceName).join(" + "));
        sender.className="practice-sender";
        body.append(sender);
        if (row.groups?.size) body.append(node("small", say("Via ", "Via ") + [...row.groups].join(" · ")));
        if (!row.skipped) for (const id of row.from) links.push({origin:id, to:card});
      }
      card.append(icon, body);
      if (card.place) {
        card.onclick=()=>{if(wrapper.dataset.view==="house")card.expand();};
        card.onkeydown=e=>{
          if (wrapper.dataset.view!=="house" || !["Enter"," "].includes(e.key)) return;
          e.preventDefault();
          card.expand();
        };
      }
      group.append(card);
    }
    diagram.append(group);
  }
  diagram.links = links.map(link => ({from:originCards.get(link.origin), to:link.to}));
  wrapper.append(diagram);
  if (options.plan) {
    preparePractice(panel,wrapper,diagram,options);
    practiceGuide(panel,wrapper,diagram,options);
  }
  if (!options.practice) {
    wrapper.append(node("small", options.hazard ? say("De kaart toont de huidige ruimte-indeling.", "The map shows current room assignments.") : say("Huidige ruimte-indeling. Terugmelding bevestigt geen hoorbaar geluid of ontvangst op de telefoon.", "Current room assignments. Feedback cannot confirm audible sound or phone delivery.")));
    if (!links.length) wrapper.append(node("p", options.hazard ? say("Bij dit incident was geen telefoonmelding gepland.", "No phone notification was planned for this incident.") : say("Geen doorsturing vastgelegd bij dit incident.", "No outgoing route recorded for this incident.")));
  }
  return wrapper;
}

// A service call and a matched device report have different meanings. Keep
// evidence per start, even if a later stop is the newest event on the route.
function startEvidence(panel, events) {
  const matched = events.find(e => e.kind === "sounder_feedback" &&
    ["feedback_linked", "feedback_late_matched"].includes(e.result));
  const sent = events.some(e => e.kind === "sounder" && ["sent","sent_no_auto_stop"].includes(e.result));
  const failed = events.some(e => e.kind === "sounder" && e.result === "failed");
  const latest = events.find(e => e.kind !== "sounder" || ["failed","outcome_unknown","stop_failed","stop_sent"].includes(e.result));
  const late = matched?.result === "feedback_late_matched";
  return {
    request:failed ? panel.t.failed : sent || matched ? panel.t.sent : panel.t.activity_result_start_requested,
    level:matched ? "confirmed" : "unconfirmed",
    feedback:!matched ? panel.t.activationUnconfirmed : late ? panel.t.activationLate : panel.t.activationConfirmed,
    detail:latest && latest !== matched && !["start_requested","failed"].includes(latest.result)
      ? panel.activityResult(latest) : ""
  };
}

export function smokeFloorRoute(panel, parent, episode, incidentId = episode?.id) {
  const data = panel.data, say = language(panel);
  const events = data.activity?.events || [];
  const observed = incidentId ? events.filter(e => e.kind === "incident_origin" && e.correlation === incidentId) : [];
  const origins = episode?.origins || (incidentId ? observed.map(e => e.source) :
    data.sources.filter(s => s.status === "SMOKE_REPORTED").map(s => s.entity_id));
  const cycles = new Set(observed.map(e => e.route_cycle).filter(Boolean)), edges = [];
  if (incidentId) cycles.add(incidentId);
  else if (data.incident?.route_cycle) cycles.add(data.incident.route_cycle);
  const starts = events.filter(e => e.kind === "sounder_command" && e.result === "start_requested" && cycles.has(e.route_cycle));
  const requests = new Map(starts.filter(s => s.correlation).map(start => [start.correlation, {start, events:[]}]));
  for (const event of events) {
    const request = requests.get(event.correlation);
    if (!request || event.source !== request.start.source || event.target !== request.start.target) continue;
    if (event.kind === "sounder" ? !event.route_cycle || event.route_cycle === request.start.route_cycle
      : ["sounder_command", "sounder_feedback"].includes(event.kind) && event.route_cycle === request.start.route_cycle)
      request.events.push(event);
  }
  for (const start of starts) {
    const evidence = startEvidence(panel, requests.get(start.correlation)?.events || [start]);
    edges.push({from:start.origins, to:start.source, groups:start.groups, evidence});
  }
  for (const receipt of Object.values(episode?.receipts || {})) {
    if (receipt.kind !== "notification" || receipt.phase !== "start") continue;
    edges.push({from:receipt.seen, to:receipt.target, phone:true,
      state:panel.t["delivery_" + receipt.status] || say("Uitkomst onbekend", "Outcome unknown")});
  }
  if (!episode && incidentId) {
    const reported = new Set();
    for (const event of events) {
      if (event.kind !== "notification" || event.correlation !== incidentId || !event.origins?.length) continue;
      const key = JSON.stringify([event.target, ...event.origins]);
      if (reported.has(key)) continue;
      reported.add(key);
      edges.push({from:event.origins, to:event.target, phone:true, state:panel.activityResult(event)});
    }
  }
  const map = routeDiagram(panel, origins, edges, {archived:Boolean(incidentId && episode?.phase !== "start")});
  if (map) parent.append(map);
  return new Set([...requests.values()].flatMap(request => request.events));
}

export function detectorFloorRoute(panel, parent, source, incident, kind) {
  const say = language(panel), data = panel.data[{water: "water_leak", co: "carbon_monoxide"}[kind] || kind];
  if (!source && !incident) return;
  const id = incident?.source || source.key;
  const phones = incident ? Object.entries(incident.phones) : (source.phones ?? data.configured_phones ?? []).map(id => [id, null]);
  if (!incident) {
    parent.append(node("p", panel.t.practiceOnly));
    const groups = (panel.data.hazard_groups || []).filter(g => source.groups?.includes(g.id));
    const route = groups.length ? groups.map(g => g.name).join(", ") : panel.t.defaultPhones;
    parent.append(node("p", [...new Set([panel.t[kind + "Title"], source.name, source.area, route].filter(Boolean))].join(" · ")));
  }
  const edges = phones.map(([target, result]) => {
    const skipped = !incident && !panel.data.automation?.recipients?.some(r => r.service === target);
    return {from:[id], to:target, phone:true, skipped, state:incident ? panel.t["coPhone_" + result] :
      skipped ? say("Telefoondienst onbeschikbaar", "Phone service unavailable") : panel.t[kind + "WouldNotify"]};
  });
  if (!incident) {
    const configuredNames=edges.filter(e=>!e.skipped).map(e=>panel.routingPhoneName(e.to));
    if (configuredNames.length) parent.append(node("small",panel.t.phones+" · "+configuredNames.join(", ")));
    for (let i=edges.length-1;i>=0;i--) if(!edges[i].skipped) edges.splice(i,1);
  }
  const sources = [...data.sources];
  if (!incident && kind === "heat") {
    const receivers = new Map(panel.data.sources.map(s => [s.entity_id,s]));
    for (const group of panel.data.hazard_groups || []) {
      if (group.kind !== kind || !group.members.includes(id)) continue;
      for (const binding of group.sirens || []) {
        const receiver = receivers.get(binding.source);
        const warning = readingWarning(panel, receiver);
        if (!warning) continue;
        sources.push({...receiver,key:binding.source});
        edges.push({from:[id], to:binding.source, skipped:true,
          state:warning + say(" · Geen startopdracht", " · Start request would be skipped")});
      }
    }
  }
  parent.append(routeDiagram(panel, [id], edges, {hazard:kind, sources, practice:!incident, archived:incident && incident.status !== "active",
    names:new Map([[id, incident?.name]])}));
  if (!incident && !phones.length) parent.append(node("p", panel.t.noSourcePhones));
}

// The initial frame can show unavailable devices but never predicts delivery.
// Replace it atomically with the server assessment for this exact configuration.
export function hazardExercise(panel,host,source,kind,configured,detail) {
  const say=language(panel), section=node("section"), simulation=scenario();
  const sources=hazardData(panel.data,kind).sources;
  const ids=new Set([source.key]);
  let serial=0, routes=[];
  section.className="exercise hazard-exercise";
  host.append(section);
  const stop=()=>section.querySelector("alarmmesh-floor-routes")?.stopGuide?.();
  detail.dispose=()=>{serial++;stop();};
  detail.pauseExercise=()=>{
    detail.dispose();
    section.replaceChildren(node("p",panel.t.previewStale));
  };
  function draw() {
    stop();
    const selected=[...ids];
    const plan=practiceModel(panel,kind,selected,routes,simulation);
    const hint=node("p",panel.t.practiceOnly);
    const available=[...panel.data.sources.map(s=>({...s,key:s.entity_id})),...sources];
    const summary=node("h3",panel.t[kind+"Title"]+" · "+plan.inputs.map(i=>i.name).join(" + "));
    summary.tabIndex=-1;
    const diagram=routeDiagram(panel,selected,connectionsFor(panel,plan),{practice:true,
      hazard:kind,sources:available,plan,detail,hint,redraw:draw});
    section.replaceChildren(summary,hint,diagram);
    const groupNames=[...new Set(plan.inputs.flatMap(i=>i.groups.map(g=>g.name)))];
    if(groupNames.length) section.append(node("small",panel.t.groups+" · "+groupNames.join(", ")));
    if (!plan.outputs.some(o=>o.category==="phone")) section.append(node("p",panel.t.noSourcePhones));
    const setting=panel.groupAction(kind);
    if (setting && !plan.outputs.some(o=>o.category===(kind==="water"?"valve":"siren")))
      section.append(node("small",setting.title+" · "+panel.t.actionOff));
    if (kind==="water" && plan.outputs.some(o=>o.category==="valve"))
      section.append(node("p",say("Een sluitopdracht bevestigt de stand niet. Bij herstel blijft de kraan dicht als ze gesloten is.",
        "A close request does not confirm position. Recovery never reopens a valve.")));
    if (selected.length===1 && sources.length>1) {
      const add=node("details");
      add.append(node("summary",say("Voeg een tweede oefenmelder toe","Add a second practice detector")));
      for (const s of sources) if (!ids.has(s.key)) add.append(practiceChoice(panel,s,s.name,()=>{
        ids.add(s.key); refresh();
      }));
      section.append(add);
    }
    const controls=node("div");
    controls.className="exercise-controls";
    for (const item of plan.inputs) controls.append(action(say("Simuleer herstel · ","Simulate recovery · ")+item.name,()=>{
      ids.delete(item.id);
      if (ids.size) {refresh();return;}
      detail.dispose();
      simulation.missing.clear();
      const again=action(say("Opnieuw beginnen","Start again"),()=>{ids.add(source.key); refresh();});
      section.replaceChildren(node("h3",say("Oefening afgerond","Practice complete")),
        node("p",kind==="water" ? say("Het lek is voorbij in de oefening. Er is geen opdracht om de kraan te openen.",
          "The simulated leak has ended. There is no request to reopen the valve.") : panel.t.practiceOnly),again);
      again.focus();
    }));
    if (selected.length===1 && (panel.data.sources.length || otherSources(panel.data).some(r=>r.kind!==kind)))
      section.append(action(say("Combineer met een ander alarm","Combine with another alarm"),()=>
        panel.openDialog({kind:"homeCheck",review:{mode:"combined",a:kind+":"+selected[0]},backToCheck:{kind:"coDrill",hazard:kind,id:source.key,backToCheck:detail.backToCheck,practiceRow:detail.practiceRow}})));
    section.append(controls);
  }
  async function refresh(initial=false) {
    if (!section.isConnected || !panel.data?.available || panel.detail!==detail || panel.hasLiveAlarm(panel.data)) return;
    const request=++serial, generation=panel.generation;
    const selected=[...ids];
    stop();
    if (!initial) section.replaceChildren(node("p",panel.t.loading));
    const valid=()=>request===serial && panel.generation===generation && section.isConnected && panel.detail===detail && panel.data?.available;
    try {
      const rows=await Promise.all(selected.map(id=>panel._hass.callWS({type:"alarmmesh/route",kind,source:id})));
      if (!valid()) return;
      const d=panel.data;
      if (rows.some((r,i)=>!r.readonly || r.kind!==kind || r.source!==selected[i] || r.entry_id!==d.entry_id ||
          r.revision!==d.revision || r.routing_revision!==(d.routing_revision??0) ||
          r.settings_revision!==(d.automation?.settings?.revision??0) ||
          r.state!==sources.find(s=>s.key===selected[i])?.state)) throw Error("changed");
      routes=rows;
      draw();
      if (!initial) section.querySelector("h3").focus();
    } catch (err) {
      if (valid()) section.replaceChildren(node("p",panel.t.previewStale),
        action(say("Opnieuw ophalen","Refresh route"),()=>refresh()));
    }
  }
  detectorFloorRoute(panel,section,source,null,kind);
  if(configured.length) section.append(node("small",configured.join(", ")));
  section.append(node("p",panel.t.loading));
  queueMicrotask(()=>refresh(true));
}

export function exercise(panel, host, detail, initial) {
  const say = language(panel), t = panel.t;
  const map = node("section");
  map.className = "exercise";
  host.querySelector(".drill-route-details")?.before(map);
  if (!map.isConnected) host.append(map);
  const sources = new Set([detail.id]);
  let simulation = scenario();
  let routes = [initial], phase = 0, generation = 0, paused = false;
  const stop = () => map.querySelector("alarmmesh-floor-routes")?.stopGuide?.();
  detail.dispose = () => { generation++; stop(); };
  detail.pauseExercise = () => { generation++; stop(); paused = true; routes = []; draw(); };
  const groupName = id => panel.data?.groups.find(g => g.id === id)?.name || id;
  async function refresh() {
    stop();
    const request = ++generation;
    routes = [];
    draw();
    if (!panel.data || !map.isConnected) return;
    try {
      const next = await Promise.all([...sources].map(source => panel._hass.callWS({
        type:"alarmmesh/route", source, other_sources:[...sources].filter(id => id !== source)
      })));
      if (request !== generation || !map.isConnected) return;
      paused = next.some((r,i) => !r.readonly || r.revision !== panel.data?.revision ||
        (r.source && r.source!==[...sources][i]));
      if (!paused) routes = next;
    } catch { if (request === generation) paused = true; }
    if (request === generation) draw();
  }
  detail.resumeExercise = () => { if (paused) draw(); };
  function draw(guided = false) {
    map.replaceChildren();
    if (paused || !panel.data) {
      map.append(node("h2", say("Oefening gepauzeerd", "Paused. Refresh to continue")));
      map.append(node("p", say("Haal de huidige instellingen op om de route te bekijken.", "Refresh the settings to see the route.")));
      const resume = action(say("Gegevens ophalen en hervatten", "Refresh and resume"), refresh);
      resume.disabled = !panel.data;
      map.append(resume);
      return;
    }
    const nameOf = id => {
      const src = panel.data.sources.find(source => source.entity_id === id);
      if (!src || panel.data.sources.some(other => other.entity_id !== id && other.name === src.name)) return panel.sourceName(id);
      return src.name;
    };
    const ids = [...sources], names = ids.map(nameOf);
    const title = !phase ? say("Wat gebeurt er bij rook?", "What happens if smoke is detected?")
      : names.length ? say("Rook bij ", "Smoke at ") + names.join(say(" en ", " and "))
      : say("Oefening afgerond", "Practice complete");
    const origin = node("div");
    origin.className = "exercise-origin";
    origin.append(icon(names.length ? "smoke-detector" : "check-circle-outline"));
    const originText = node("div");
    const heading = node("h2", title);
    heading.tabIndex = -1;
    const hint = node("p", names.length
      ? say("Tijdens deze oefening blijven melders en telefoons stil.", "Detectors and phones stay silent during practice.")
      : say("Alle oefenmelders zijn weer vrijgegeven.", "Practice smoke has cleared at every detector."));
    originText.append(heading, hint);
    origin.append(originText);
    map.append(origin);

    const controls = node("div");
    controls.className = "exercise-controls";
    const focusHeading = () => map.querySelector("h2")?.focus?.({preventScroll:true});
    if (!phase && sources.size) {
      if (!routes.length) { map.append(node("p",t.loading)); return; }
      const show = guided => {
        phase = 1;
        draw(guided);
        if (guided) map.querySelector('[data-guide="play"]')?.focus();
        else focusHeading();
      };
      const full = action(say("Hele route", "Full route"), () => show(false));
      full.prepend(icon("view-list-outline"));
      full.classList.add("primary");
      const tour = action(say("Stap voor stap", "Step by step"), () => show(true));
      tour.prepend(icon("play"));
      controls.append(full, tour);
      controls.classList.add("practice-modes");
      const skipped = skippedReceivers(panel,routes,ids);
      const preview = routeDiagram(panel, ids, skipped, {practice:true});
      // Keep the choices within reach even if many receivers are unavailable.
      if (skipped.length) map.append(controls, preview);
      else map.append(preview, controls);
    }
    if (phase && sources.size) {
      if (!routes.length) map.append(node("p", t.loading));
      else drawRoutes(names, nameOf, guided, hint, routes);
    }
    if (phase) {
      for (const id of sources) {
        const clear = action(say("Laat de oefenrook verdwijnen bij ", "Clear practice smoke at ") + nameOf(id), async () => {
          sources.delete(id); await refresh(); focusHeading();
        });
        controls.append(clear);
      }
      controls.append(action(say("Opnieuw beginnen", "Start again"), async () => {
        simulation=scenario(); sources.clear(); sources.add(detail.id); phase = 0; await refresh(); focusHeading();
      }));
    }
    if (phase) map.append(controls);
    if(phase && sources.size===1 && otherSources(panel.data).length)
      map.append(action(say("Combineer met een ander alarm","Combine with another alarm"),()=>
        panel.openDialog({kind:"homeCheck",review:{mode:"combined",a:"smoke:"+ids[0]},backToCheck:{kind:"route",id:detail.id,backToCheck:detail.backToCheck,practiceRow:detail.practiceRow}})));
    const remaining = panel.data.sources.filter(source => !sources.has(source.entity_id));
    if (phase && sources.size === 1 && remaining.length) {
      const chooser = node("details");
      chooser.append(node("summary", say("Voeg een tweede oefenmelder toe", "Add a second practice detector")));
      for (const source of remaining) chooser.append(practiceChoice(panel,source,nameOf(source.entity_id), async () => {
        sources.add(source.entity_id); await refresh(); focusHeading();
      }));
      map.append(chooser);
    }
  }

  function drawRoutes(names, nameOf, guided, hint, routes) {
    const sound = new Map(), phones = new Map(), scripts = new Map();
    const excluded = new Set();
    const reasonText = reason => t[reason] || t.guide_unknown;
    function collect(rows, id, name, eligible, reason) {
      const row = rows.get(id) || {name, eligible:false, reasons:new Set()};
      row.eligible ||= eligible === true;
      row.reasons.add(reason);
      rows.set(id, row);
      return row;
    }
    const ids = [...sources], plan = practiceModel(panel,"smoke",ids,routes,simulation);
    const connections = connectionsFor(panel,plan);
    const participating = new Set(sources);
    for (const [i, route] of routes.entries()) {
      const input = plan.inputs[i];
      const output = (category,item) => input.outputs.find(o=>o.category===category && o.target===item.target);
      for (const target of route.targets) {
        const dest = output("siren",target);
        if (!dest || ids.includes(target.source)) continue;
        participating.add(target.source);
        for (const via of target.via) {
          const path = [names[i], groupName(via.group), nameOf(target.source)].join(" → ");
          const row = collect(sound, target.target, nameOf(target.source), dest.eligible, path + " · " + (via.eligible ? dest.text : reasonText(via.reason)));
          if (!via.safe_stop) row.reasons.add(say("Automatisch stoppen is op deze route niet beschikbaar.", "Automatic stopping is unavailable on this route."));
        }
      }
      for (const phone of route.phones) {
        const name = panel.data.automation?.recipients?.find(r => r.service === phone.target)?.name || phone.name || phone.target;
        const dest = output("phone",phone);
        if (dest) collect(phones, phone.target, name, dest.eligible, names[i] + " · " + dest.text);
        else excluded.add(name);
      }
      for (const group of route.groups) for (const script of group.scripts || []) {
        const dest = input.outputs.find(o=>o.category==="script" && o.groupId===group.group && o.phase===script.phase && o.order===script.order);
        if (!dest) continue;
        const label = groupName(group.group) + " · " + t["phase_" + script.phase] + " " + script.order + " · " + script.name;
        collect(scripts, [group.group, script.phase, script.order].join("/"), label, dest.eligible, names[i] + " · " + dest.text);
      }
    }
    for (const source of panel.data.sources) if (!participating.has(source.entity_id)) excluded.add(nameOf(source.entity_id));

    const flow = node("div");
    flow.className = "exercise-branches";
    const blocked = node("details");
    blocked.className = "exercise-blocked";
    let activeCount = 0, blockedCount = 0;
    for (const [rows, symbol, title, inactiveTitle] of [
      [sound, "volume-high", say("Zouden een startopdracht krijgen", "Would be sent a start request"), say("Meeklinken", "Linked sound")],
      [phones, "cellphone-message", say("Zouden een bericht krijgen", "Would be sent an alert"), t.notifications],
      [scripts, "lightning-bolt-outline", t.incidentActions, t.incidentActions]
    ]) {
      for (const [eligible, parent] of [[true, flow], [false, blocked]]) {
        const items = [...rows.values()].filter(item => item.eligible === eligible);
        if (!items.length) continue;
        const section = node("section"), heading = node("h3");
        heading.append(icon(symbol), node("span", eligible ? title : inactiveTitle));
        section.append(heading);
        for (const item of items) {
          const detail = node("details");
          detail.append(node("summary", item.name));
          for (const reason of item.reasons) detail.append(node("p", reason));
          section.append(detail);
        }
        parent.append(section);
        if (eligible) activeCount += items.length; else blockedCount += items.length;
      }
    }
    if (!activeCount) {
      flow.classList.add("exercise-stop");
      flow.append(icon("stop-circle-outline"), node("h3", say("De route stopt hier", "The route ends here")),
        node("p", say("Met deze instellingen zou AlarmMesh geen andere melder laten meeklinken, geen telefoonbericht sturen en geen extra actie starten.", "With these settings AlarmMesh would trigger no additional detector, phone alert or action.")));
    }
    map.append(routeDiagram(panel, ids, connections, {practice:true, guided, hint, plan, detail, redraw:draw}));
    if (activeCount) {
      const details = node("details");
      details.dataset.branch = "action";
      details.append(node("summary", say("Routedetails en extra acties", "Route details and additional actions")), flow);
      map.append(details);
    } else map.append(flow);
    if (blockedCount) {
      const summary = node("summary", say("Waarom blijven deze acties uit?", "Why would these actions stay off?") + " (" + blockedCount + ")");
      blocked.dataset.branch = "off";
      blocked.prepend(summary);
      map.append(blocked);
    }
    if (!activeCount) {
      const example = node("details");
      example.className = "exercise-example";
      example.append(node("summary", say("Bekijk een voorbeeld met gekoppelde melders", "See an example with linked detectors")));
      const title = node("h3", say("Voorbeeldwoning", "Example home"));
      example.append(title, node("p", say("In dit voorbeeld zijn meeklinken en telefoonmeldingen ingeschakeld.", "Linked sound and phone alerts are enabled in this example.")));
      const start = node("strong", say("De keukenmelder meldt rook", "The kitchen detector reports smoke"));
      start.className = "exercise-demo-origin";
      const paths = node("div");
      paths.className = "exercise-branches";
      for (const [symbol, label, message] of [
        ["volume-high", say("Melder op de overloop", "Landing detector"), say("Zou een startopdracht krijgen via de groep Boven.", "Would be sent a start request through the Upstairs group.")],
        ["cellphone-message", say("Gezinstelefoon", "Family phone"), say("AlarmMesh zou een rookmelding aanvragen.", "AlarmMesh would request a smoke alert.")]
      ]) {
        const section = node("section"), heading = node("h3");
        heading.append(icon(symbol), node("span", label));
        section.append(heading, node("p", message));
        paths.append(section);
      }
      example.append(start, paths);
      map.append(example);
    }
    if (excluded.size) {
      const others = node("details");
      others.append(node("summary", say("Buiten deze route", "Outside this route") + " (" + excluded.size + ")"));
      for (const label of excluded) others.append(node("p", label));
      map.append(others);
    }
  }
  draw();
}

export function incidentDetail(panel, parent, id, other = null) {
  const say=language(panel);
  const viewCurrent = action(say("Bekijk de huidige situatie","View current situation"),()=>{panel.linkedIncident=null;panel.go("incidents");});
  const episode = panel.data.automation?.episodes?.find(item =>
    item.id === id && item.group_id === "notifications" && item.phase === "start");
  if (episode) {
    const live = node("section");
    live.className = "notice incident-now phone-incident";
    const reporting = panel.data.sources.filter(source =>
      episode.origins.includes(source.entity_id) && source.status === "SMOKE_REPORTED");
    if (reporting.length) {
      live.classList.add("has-smoke");
      live.dataset.state = "alarm";
      live.append(panel.stateChip("alarm"), node("h2", say("Rook gemeld door", "Smoke reported by")));
      const sources = node("ul");
      sources.className = "phone-incident-sources";
      for (const source of reporting) {
        const row = node("li");
        row.append(node("strong", source.name || source.entity_id));
        if (source.area_name) row.append(node("span", source.area_name));
        if (source.capability?.matter?.source_kind === "interconnect_smoke") row.append(node("span", panel.t.forwardedSmoke));
        sources.append(row);
      }
      live.append(sources);
    } else {
      live.append(node("h2", say("Rookincident nog open", "Smoke incident still open")),
        node("p", say("Laatst betrokken melders", "Previously involved detectors") + " · " +
          episode.origins.map(source => panel.sourceName(source)).join(", ")));
    }
    if (episode.started) {
      const started = node("small", panel.t.incidentStarted + " · " + panel.formatTime(episode.started));
      started.append(panel.elapsed(episode.started));
      live.append(started);
    }
    parent.append(live);
    for (const group of panel.data.groups) {
      if ((group.origins || group.members).some(source => episode.origins.includes(source))) {
        panel.renderGroupStop(parent, group, true);
      }
    }
  } else if (panel.data.sources.some(s => s.status === "SMOKE_REPORTED" && panel.data.activity?.source_incidents?.[s.entity_id] === id)) {
    const current = node("section");
    current.className = "notice incident-now";
    current.append(node("h2", panel.t.currentSituation), panel.badge(panel.data.result));
    for (const source of panel.data.sources.filter(s => s.status === "SMOKE_REPORTED" && panel.data.activity?.source_incidents?.[s.entity_id] === id)) {
      current.append(node("p", panel.sourceName(source.entity_id)));
    }
    current.append(viewCurrent);
    parent.append(current);
  }
  for (const item of panel.data.followup?.items || []) {
    if (item.kind==="smoke" && !item.ended && (episode?.origins.includes(item.source) || panel.data.activity?.source_incidents?.[item.source]===id))
      panel.reviewCard(parent,item);
  }
  const archived = panel.data.automation?.episodes?.find(item => item.id === id && item.group_id === "notifications");
  const sounderEvents = smokeFloorRoute(panel, parent, episode || archived, id);
  const events = (panel.data.activity?.events || []).filter(e => e.category === "alarm" &&
    (e.correlation === id || sounderEvents.has(e)));
  const history = episode ? node("details") : parent;
  if (episode) {
    history.className = "phone-incident-history";
    history.append(node("summary", panel.t.incidentTimeline));
    parent.append(history);
  } else {
    parent.append(node("h2",say("Incident uit deze melding","Incident from this alert")));
  }
  if(!events.length)history.append(node("p",say("Geen bewaarde gebeurtenissen bij deze verwijzing. De historie kan verlopen zijn.","No retained events match this link. Its history may have expired.")));
  const origins=events.filter(e=>e.kind==="incident_origin" || e.kind==="source" && e.result==="SMOKE_REPORTED").reverse();
  if(events.some(e=>e.kind==="incident_clear"))history.append(node("strong",say("De geregistreerde rookmelding is vrijgegeven.","The recorded smoke report has cleared.")));
  if(origins.length){
    const first=origins.filter(e=>e.observed_at===origins[0].observed_at);
    history.append(node("strong",say("Eerst vastgelegd: ","First recorded: ")+first.map(e=>panel.sourceName(e.source)).join(" + ")+" · "+panel.formatTime(origins[0].observed_at)));
    const more=panel.data.sources.filter(s=>s.status==="SMOKE_REPORTED" && episode?.origins.includes(s.entity_id) && !first.some(e=>e.source===s.entity_id));
    if(more.length)history.append(node("p",say("Ook nu rook gemeld door ", "Also reporting smoke now: ")+more.map(s=>panel.sourceName(s.entity_id)).join(", ")));
  }
  // Only start receipts from the same origin and time interval belong here.
  const end=events.find(e=>e.kind==="incident_clear")?.observed_at;
  const scripts=(panel.data.activity?.events||[]).filter(e=>e.kind==="script"&&e.phase==="start"&&
    origins.some(o=>e.origins?.includes(o.source)&&Date.parse(e.observed_at)>=Date.parse(o.observed_at)&&
      o.expected?.some(([role,target,group])=>role==="script"&&target===e.target&&e.groups.includes(group)))&&
    (end?Date.parse(e.observed_at)<=Date.parse(end):episode?.phase==="start"));
  panel.smokeHistory(history,episode?.started || archived?.started || origins[0]?.observed_at,[...events,...scripts].sort((a,b)=>Date.parse(b.observed_at)-Date.parse(a.observed_at)));
  if (!episode && !viewCurrent.parentElement) parent.append(viewCurrent);
  if (other) parent.append(other);
}

export function careView(panel,parent,source,edit=false) {
  const say=language(panel), t=panel.t, identity=source.reminder_identity;
  const health=source.capability?.details?.maintenance, record=source.selftest?.record;
  const entryId = panel.data.entry_id;
  const kinds={battery:say("Batterij vervangen","Battery replaced"),clean:say("Melder schoongemaakt","Detector cleaned"),note:say("Notitie","Note")};
  if (edit) parent.append(action(t.backToDetector + " · " + panel.sourceName(source.entity_id), () => panel.openDialog({kind:"source",id:source.entity_id})));
  parent.append(node("h3",t.maintenance));
  const percent=health?.battery_percent;
  parent.append(node("p",t.battery+" · "+(!source.identity_changed && Number.isFinite(percent) && percent>=0 && percent<=100 ? percent+"%" : t.guide_unknown)));
  if(!source.identity_changed && health?.battery_low===true)parent.append(node("p",t.lowBatteryShort));
  parent.append(node("p",t.lastTest+" · "+(record && !source.identity_changed ? (t["test_"+record.status] || t.guide_unknown)+" · "+panel.formatTime(record.started) : t.guide_unknown)));
  const rows=(panel.data.care_log || []).filter(r=>r.identity===identity).reverse();
  for(const row of rows)parent.append(node("p",[row.date,say("Zelf genoteerd","User entry"),kinds[row.kind],row.note].filter(Boolean).join(" · ")));
  if(!rows.length)parent.append(node("p",say("Nog geen onderhoud genoteerd.","No maintenance recorded yet.")));
  if(!identity || panel.data.care_error){parent.append(node("p",say("Logboek niet beschikbaar.","Journal unavailable.")));return;}
  if(!edit){parent.append(action(say("Onderhoud noteren","Record maintenance"),()=>panel.openDialog({kind:"care",id:source.entity_id})));return;}
  const form=node("form"),kind=node("select"),day=node("input"),note=node("input"),status=node("p");
  day.type="date";day.value=new Date().toLocaleDateString("sv-SE");note.maxLength=200;
  for(const [key,label] of Object.entries(kinds)){const option=node("option",label);option.value=key;kind.append(option);}
  for(const [field,title] of [[kind,t.maintenance],[day,say("Datum","Date")],[note,kinds.note]]){const label=node("label",title);label.append(field);form.append(label);}
  const save=node("button",say("Vermelding opslaan","Save entry"));save.type="submit";save.className="button primary";form.append(save,status);parent.append(form);
  const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,"0")).join("");
  let id = newId();
  let pending = null;
  let uncertain = false;
  const check = action(say("Controleer opgeslagen vermelding","Check saved entry"), async () => {
    if (!uncertain || !pending || check.disabled || !panel.data) return;
    check.disabled = true;
    const generation = panel.generation;
    try {
      const fresh = await panel._hass.callWS({type:"alarmmesh/current"});
      if (!form.isConnected || generation !== panel.generation) return;
      if (!fresh.available || fresh.entry_id !== entryId || fresh.care_error || !Array.isArray(fresh.care_log) ||
          !fresh.sources?.some(s => s.entity_id === source.entity_id && s.reminder_identity === identity)) {
        status.textContent = t.saveResultUnknown;
        return;
      }
      const row = fresh.care_log.find(r => r.id === id);
      if (row && Object.keys(pending).every(key => row[key] === pending[key])) {
        const same = day.value === row.date && kind.value === row.kind && note.value.trim() === row.note;
        status.textContent = [same ? say("Opgeslagen","Saved") : say("Eerdere vermelding teruggevonden. Je nieuwe invoer is nog niet opgeslagen.","Earlier entry found. Your new edits are unsaved."),row.date,kinds[row.kind],row.note].filter(Boolean).join(" · ");
        uncertain = false;
        if (same) {
          for (const field of [day,kind,note]) field.disabled = true;
        } else {
          id = newId();
          pending = null;
          delete save.dataset.started;
          save.disabled = false;
        }
      } else if (!row) {
        status.textContent = say("Geen opgeslagen vermelding gevonden. Je kunt opnieuw opslaan.","No saved entry found. You can save again.");
        pending = null;
        uncertain = false;
        delete save.dataset.started;
        for (const field of [day,kind,note,save]) field.disabled = false;
      } else {
        status.textContent = t.saveResultUnknown;
      }
    } catch {
      status.textContent = t.saveResultUnknown;
    } finally {
      check.disabled = !uncertain;
    }
  });
  check.disabled = true;
  status.setAttribute("role", "status");
  form.append(check);
  form.onsubmit = async ev => {
    ev.preventDefault();
    if (!panel.data || save.disabled || pending) return;
    if (!day.value || (kind.value === "note" && !note.value.trim())) {
      status.textContent = say("Vul de datum en de gevraagde notitie in.","Enter the date and the requested note.");
      return;
    }
    pending = {id,identity,date:day.value,kind:kind.value,note:note.value.trim()};
    save.dataset.started = "true";
    for (const field of [day,kind,note,save]) field.disabled = true;
    status.textContent = say("Bezig met opslaan…","Saving…");
    try {
      await panel._hass.callWS({type:"alarmmesh/care",source:source.entity_id,record:pending});
      status.textContent = say("Opgeslagen","Saved");
    } catch {
      uncertain = true;
      for (const field of [day,kind,note]) field.disabled = false;
      check.disabled = false;
      status.textContent = t.saveResultUnknown;
    }
  };
}
