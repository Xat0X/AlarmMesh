import { startButton } from "./getting-started.js?v=0.2.0-beta.21";
import { activeReadings, hazardKeys, hazardIcons, kindIcons, worstState, hazardData, otherSources, el, icon, button } from "./ui.js?v=0.2.0-beta.21";

import { roomMetrics, outdoorMetrics, priority } from "./climate-history.js?v=0.2.0-beta.21";

// Decoration only. Routing and safety indicators always come from HA records.
const roomSymbols=[
  [/slaapkamer|bedroom/i,"bed-outline"],[/woonkamer|living room|salon/i,"sofa-outline"],
  [/speelkamer|playroom/i,"gamepad-variant-outline"],[/keuken|kitchen/i,"silverware-fork-knife"],
  [/wasruimte|laundry|wasplaats/i,"washing-machine"],[/badkamer|bathroom/i,"shower"],
  [/technisch|technical|utility/i,"cog-outline"],[/bureel|kantoor|hobby|office|study|werkruimte/i,"monitor"],
  [/garage/i,"garage-variant"],[/kelder|basement/i,"home-floor-b"],
];

export const withHome = Base => class extends Base {
  renderSmokeOverview(main) {
    const t = this.t, data = this.data, smoke = data.result.smoke;
    const hero = el("section", undefined, `hero ${smoke === "SMOKE_REPORTED" ? "alarm" : smoke === "INDETERMINATE" ? "uncertain" : ""}`);
    hero.setAttribute("role", "status");
    hero.append(icon(smoke === "SMOKE_REPORTED" ? "fire" : "smoke-detector"), el("h2", t[smoke] || t.unknown));
    hero.append(el("p", t[data.result.availability]));
    if (smoke === "NO_SMOKE_REPORTED" && data.sources.length <= 3) hero.append(el("p", t.followed + " · " + data.sources.map(s => this.sourceName(s.entity_id)).join(", ")));
    const active = data.sources.filter(s => s.status === "SMOKE_REPORTED");
    for (const source of active) hero.append(button(`${t.alarmFrom}: ${this.sourceName(source.entity_id)}${source.capability?.matter?.source_kind === "interconnect_smoke" ? ` · ${t.forwardedSmoke}` : ""}`, () => this.openDialog({ kind: "source", id: source.entity_id }), "alarm-source"));
    const attention = data.sources.filter(s => s.identity_changed || !["SMOKE_REPORTED", "NO_SMOKE_REPORTED"].includes(s.status));
    if (attention.length) {
      const missing = el("div", undefined, "hero-missing");
      const why = el("details", undefined, "reading-help");
      why.append(el("summary", t.details), el("p", t.incompleteHelp));
      for (const source of attention) {
        const issue = el("section", undefined, "source-problem");
        const title = this.sourceName(source.entity_id) + " · " + (t[source.identity_changed ? "recovery_changed" : source.status] || t.UNKNOWN);
        const temporary = source.status === "UNREACHABLE" && !source.identity_changed;
        if (!temporary) issue.append(button(title, () => this.openDialog({kind:"source", id:source.entity_id})));
        if (source.identity_changed || ["MISSING", "UNREACHABLE"].includes(source.status)) {
          if (temporary && why.children.length === 2) why.append(el("p", t.recovery_temporary));
          const recover = button(temporary ? title + " · " + t.checkConnection : t.recoverSource, () => this.openDialog({kind:temporary?'source':'recovery', id:source.entity_id}), "button source-recovery");
          recover.dataset.sticky = "connection-" + source.entity_id;
          recover.setAttribute("aria-label", temporary ? recover.textContent : t.recoverSource + " · " + this.sourceName(source.entity_id));
          issue.append(recover);
        }
        missing.append(issue);
      }
      missing.append(why);
      hero.append(missing);
    }
    if (smoke === "SMOKE_REPORTED") main.querySelector("h1").after(hero);
    else main.append(hero);
    this.renderDrafts(main);
    if (smoke === "SMOKE_REPORTED") hero.append(this.incidentButton());
  }
  detectorReadings(data) {
    const readings = new Map();
    for (const s of data.sources) {
      const id = s.device_id || s.entity_id;
      readings.set(id, readings.get(id) !== false && !s.identity_changed && ["SMOKE_REPORTED", "NO_SMOKE_REPORTED"].includes(s.status));
    }
    for (const s of otherSources(data)) {
      const id = s.device_id || s.key;
      readings.set(id, readings.get(id) !== false && ["on", "off"].includes(s.state));
    }
    return {total: readings.size, usable: [...readings.values()].filter(Boolean).length};
  }
  reviewChoices(data) {
    const key="alarmmesh.noPhone."+JSON.stringify([this._hass?.user?.id,data.entry_id]);
    if(this.choiceKey!==key) {
      this.choiceKey=key;this.noPhoneChoices={};
      try {
        const saved=JSON.parse(localStorage.getItem(key));
        if(saved && typeof saved==="object" && !Array.isArray(saved))this.noPhoneChoices=saved;
      } catch { /* Per-session fallback */ }
    }
    const choices=this.noPhoneChoices;
    if(!Object.keys(choices).length)return;
    const valid=new Set();
    for(const s of [...data.sources.map(s=>({...s,kind:"smoke",key:s.entity_id})),...otherSources(data)]) {
      const k=s.kind+":"+s.key;
      if(choices[k] && choices[k]===this.choiceSignature(s,data))valid.add(k);
    }
    if(Object.keys(choices).length===valid.size)return;
    for(const k of Object.keys(choices))if(!valid.has(k))delete choices[k];
    try {localStorage.setItem(key,JSON.stringify(choices));}catch { /* session only */ }
  }
  choiceSignature(s,data=this.data) {
    const groups=(s.kind==="smoke"?data.groups:(data.hazard_groups || []).filter(g=>g.kind===s.kind)).filter(g=>g.members?.includes(s.key));
    const a=data.automation?.settings;
    return JSON.stringify([s.device_id,s.entity_id,s.identity_changed,s.model,groups.map(g=>[g.id,g.phones,g.origins,g.sirens,g.valves,g.linking,g.actions]),
      s.kind==="smoke"?[a?.enabled,a?.recipients?.map(r=>[r.service,r.enabled])]:groups.length?[]:hazardData(data,s.kind)?.configured_phones]);
  }
  choiceControl(s,done) {
    const say=this._hass.language?.startsWith("nl")?(a,b)=>a:(a,b)=>b;
    const key=s.kind+":"+s.key,signature=this.choiceSignature(s),chosen=this.noPhoneChoices[key]===signature;
    const toggle=button(chosen?say("Keuze intrekken","Undo choice"):say("Bewust zonder telefoon","Intentionally no phone"),()=>{
      if(!this.data || this.hasLiveAlarm(this.data) || !toggle.isConnected || this.choiceSignature(s)!==signature)return;
      if(chosen)delete this.noPhoneChoices[key];else this.noPhoneChoices[key]=signature;
      try{localStorage.setItem(this.choiceKey,JSON.stringify(this.noPhoneChoices));}catch { /* session only */ }
      done();
    },"button confirm-choice");
    toggle.dataset.sticky="ack-"+key;
    toggle.setAttribute("aria-label",toggle.textContent+" · "+s.name);
    return toggle;
  }
  homeAttention(board) {
    const say=this._hass.language?.startsWith("nl")?(a,b)=>a:(a,b)=>b;
    const data=this.data, t=this.t, problems=new Map(), neutral=[], confirmed=[], missing=new Set();
    const services=new Set((data.automation?.recipients || []).map(p=>p.service));
    const add=(reason,label,go)=>{
      if(!problems.has(reason)) problems.set(reason,[]);
      problems.get(reason).push({label,go});
    };
    const routes=new Map(Object.keys(hazardKeys).map(k=>[k,(data.hazard_groups || []).filter(g=>g.kind===k)]));
    routes.set("smoke",data.groups);
    const sensors=[...data.sources.map(s=>({...s,kind:"smoke",key:s.entity_id})),...otherSources(data)];
    for(const s of sensors) {
      const smoke=s.kind==="smoke";
      const inspect=()=>this.openDialog(smoke?{kind:"source",id:s.key}:{kind:"hazardSource",hazard:s.kind,id:s.key});
      if(smoke?s.identity_changed || !["SMOKE_REPORTED","NO_SMOKE_REPORTED"].includes(s.status):!["on","off"].includes(s.state))
        add(say("Status controleren","Check readings"),s.name,inspect);
      if(this.needsCare(s)) {
        const h=s.capability.details.maintenance;
        add(h.fault || h.end_of_service?t.checkCare:t.batteryLowShort,s.name,inspect);
      }
      const groups=routes.get(s.kind).filter(g=>g.members?.includes(s.key));
      const phones=[...this.routeSet(s.kind,s.key,groups).keys()].filter(k=>k.startsWith("phone:")).map(k=>k.slice(6));
      if(!phones.length) {
        const chosen=this.noPhoneChoices[s.kind+":"+s.key]===this.choiceSignature(s);
        (chosen?confirmed:neutral).push({s,label:s.name,go:()=>this.routeEditor(s.kind,groups[0])});
      }
      for(const p of phones)if(!services.has(p)) {
        missing.add(p);
        add(say("Telefoon ontbreekt","Missing phone"),s.name+" · "+this.routingPhoneName(p),()=>this.routeEditor(s.kind,groups.find(g=>g.phones?.includes(p))));
      }
    }
    for(const [kind,groups] of routes) for(const g of groups) {
      const water=g.valves?.some(b=>!data.valve_choices?.some(c=>c.binding.identity===b.identity && c.binding.target===b.target));
      const siren=g.linking?.enabled && (g.linking_status==="review_needed" || g.binding_checks?.some(c=>!c.valid));
      const heat=kind==="heat" && g.sirens?.some(b=>!this.groupAction(kind).choices.some(c=>c.binding.identity===b.identity && c.binding.target===b.target));
      if(water || siren || heat) add(water?say("Kraan controleren","Check valve"):say("Sirene controleren","Check siren"),g.name,
        ()=>this.routeEditor(kind,g,siren?"linking":"outputs"));
      if(g.actions?.enabled && [...(g.actions.start || []),...(g.actions.recovery || [])].some(a=>!data.automation?.scripts?.some(c=>c.entity_id===a.entity_id && c.identity===a.identity && c.available!==false)))
        add(say("Script controleren","Check script"),g.name,()=>this.routeEditor(kind,g,"scripts"));
    }
    if(!problems.size && !neutral.length && !confirmed.length) return;
    const box=el("details",undefined,"house-attention");
    const title=el("summary");
    box.dataset.review=problems.size ? "attention" : "neutral";
    title.append(icon(problems.size ? "alert-circle-outline" : "home-search-outline"),
      el("span",say("Woningcontrole","Whole-home check")));
    if (problems.size || neutral.length) {
      const note=problems.size ? say("Aandacht nodig","Needs attention")
        : neutral.length+say(" zonder gsm"," without a phone");
      title.append(el("small",note));
    }
    title.dataset.sticky="home-attention";box.append(title);
    const list=(reason,items,count=items.length)=>{
      const section=el("section",undefined,"check-category");
      section.append(el("strong",reason+" · "+count));
      let index=0;
      const more=button(say("Meer tonen","Show more"),()=>draw(8));
      const draw=n=>{
        more.remove();
        for(const {label,s,go} of items.slice(index,index+n)) {
          const line=el("div"), link=button("",go,"attention-link");
          link.append(el("span",label),icon("chevron-right"));line.append(link);
          if(s)line.append(this.choiceControl(s,()=>{
            this.render();
            const parent=this.shadowRoot.querySelector(".house-attention");
            if(parent){parent.open=true;parent.querySelector("summary").focus();}
          }));
          section.append(line);index++;
        }
        if(index<items.length)section.append(more);
      };
      draw(1);box.append(section);
    };
    for(const [reason,items] of problems)list(reason,items,reason===say("Telefoon ontbreekt","Missing phone")?missing.size:items.length);
    if(neutral.length || confirmed.length)box.append(el("small",say("Keuzes gelden op dit toestel. Meldingen blijven ongewijzigd.","Choices apply on this device. Alert settings stay unchanged.")));
    if(neutral.length)list(say("Aanbeveling · controleer zonder telefoon","Suggestion · review missing phone routes"),neutral);
    if(confirmed.length)list(say("Bewust zonder telefoon","Intentionally no phone"),confirmed);
    box.append(button(say("Alle routes controleren","Check all routes"),()=>this.openDialog({kind:"homeCheck"}),"button"));
    board.append(box);
  }
  arrangeOverview(main, heading, floorGroups) {
    const t = this.t;
    const cards = [...main.querySelectorAll(".hero, .hazard-status")];
    if (!cards.length) return;
    const active = this.hasLiveAlarm(this.data);
    const readings = this.detectorReadings(this.data);
    const incomplete = readings.usable < readings.total || this.data.sources.some(s => s.identity_changed) ||
      (this.data.sources.length > 0 && this.data.result.smoke !== "NO_SMOKE_REPORTED") ||
      Object.keys(hazardKeys).some(kind => hazardData(this.data,kind)?.storage_error);
    const board = el("section", undefined, "status-board");
    const care = this.data.sources.filter(s => this.needsCare(s));
    board.dataset.state = active ? "alarm" : incomplete || care.length ? "attention" : "quiet";
    // The board names its state in words as well: alarm, fault, unknown or OK.
    const sourceStates = [...this.data.sources.map(s => this.sourceState(s)), ...otherSources(this.data).map(s => this.sourceState(s))];
    const tone = active ? "alarm" : incomplete ? (sourceStates.includes("fault") ? "fault" : "unknown") : care.length ? "care" : "ok";
    board.dataset.tone = tone;
    const title = el("h2", active ? t.activeAlarms : incomplete ? t.checkReadings : t.noActiveAlarm);
    title.id = "home-alarm-status";
    board.setAttribute("aria-labelledby", title.id);
    const lead = el("div", undefined, "status-lead");
    const copy = el("div", undefined, "situation-copy");
    const label = el("div", undefined, "situation-label");
    label.append(this.stateChip(tone), el("span", t.currentSituation));
    copy.append(label, title);
    if (!active && readings.total) {
      const message = readings.usable === readings.total
        ? (readings.total === 1 ? t.oneDetectorReporting : t.allDetectorsReporting)
        : t.readingCount;
      const browse = button(message.replace("{usable}", readings.usable).replace("{total}", readings.total),
        () => this.go("devices"), "browse-detectors");
      browse.append(icon("chevron-right"));
      browse.title = t.browseDetectors;
      browse.dataset.sticky = "browse-detectors";
      copy.append(browse);
    }
    lead.append(copy);
    if (!active) {
      const drawing = this.houseDiagram(floorGroups.filter(group => group.floor && [...group.rooms.values()].some(room=>room.sources.length)), true);
      if (drawing) lead.append(drawing);
    }
    board.append(lead);
    if (active) {
      this.priorityList(board);
      const count = board.querySelectorAll(".priority-incident").length;
      if (count) title.textContent = count === 1 ? t.oneActiveAlarm : t.activeAlarmCount.replace("{count}", count);
    }
    const quiet = el("details", undefined, "quiet-sources");
    const summary = el("summary");
    summary.append(el("span", t.detectorReadings));
    if (tone === "ok") {
      const counts = el("span", undefined, "type-counts");
      for (const kind of ["smoke", ...Object.keys(hazardKeys)]) {
        const count = (kind === "smoke" ? this.data : hazardData(this.data,kind))?.sources?.length;
        if (!count) continue;
        const name = kind === "smoke" ? t.smokeKind : t[kind+"Title"];
        const item = el("span", String(count));
        item.prepend(icon(kindIcons[kind]));
        item.title = name + " · " + count;
        item.setAttribute("role","img");
        item.setAttribute("aria-label",item.title);
        counts.append(item);
      }
      if (counts.childElementCount > 1) summary.append(counts);
    }
    summary.dataset.sticky = "overview-readings"; quiet.append(summary);
    for (const card of cards) {
      const smoke = !card.classList.contains("hazard-status");
      const missing = smoke && card.querySelector(".hero-missing");
      if (missing && !active) board.append(missing);
      const show = smoke ? !missing && this.data.result.smoke !== "NO_SMOKE_REPORTED"
        : card.getAttribute("role") === "alert" || card.dataset.complete !== "true";
      (show && !active ? board : quiet).append(card);
    }
    if (!active && care.length) {
      const issues = el("div", undefined, "home-care");
      for (const s of care) {
        const h = s.capability.details.maintenance;
        const problem = h.fault || h.end_of_service ? t.checkCare : t.batteryLowShort;
        const link = button([s.name, problem].join(" · "), () => this.openDialog({kind:"source", id:s.entity_id}));
        link.prepend(icon(h.fault || h.end_of_service ? "alert-outline" : "battery-alert-variant-outline"));
        issues.append(link);
      }
      board.append(issues);
    }
    if (!active) this.homeAttention(board);
    if (quiet.children.length > 1) board.append(quiet);
    const layout = el("div", undefined, "overview-layout");
    layout.append(board);
    const floors = main.querySelector(".floor-overview");
    if (floors) {
      layout.append(floors);
      if (floorGroups.length === 1) {
        main.classList.add("single-floor");
        if (floorGroups[0].rooms.size === 1) layout.classList.add("single-room");
      }
    }
    const actions = main.querySelector(".overview-tasks");
    if (actions) {
      const shortcuts = el("section", undefined, "house-shortcuts");
      shortcuts.append(el("h2", t.quickAccess), actions); layout.append(shortcuts);
    }
    const stats = main.querySelector(".stats");
    if (board.contains(quiet)) {
      if (!active) layout.classList.add("overview-quiet");
      if (stats) quiet.append(stats);
    } else if (stats) board.append(stats);
    heading.after(layout);
  }
  renderOverview(main, floors) {
    const t = this.t, data = this.data;
    const {total, usable} = this.detectorReadings(data);
    if (!total && !this.hasLiveAlarm(data)) {
      const welcome = el("section", undefined, "notice welcome");
      const intro = el("div");
      intro.append(el("h2", t.firstDetector), el("p", t.firstDetectorNote), el("p", t.detectorHelp));
      const actions = el("div", undefined, "welcome-actions");
      actions.append(startButton(this,true), button(t.addDetector, () => this.choose()), button(t.catalog, () => this.go("catalog")));
      intro.append(actions);
      welcome.append(this.houseDiagram([], true), intro);
      main.append(welcome);
      return;
    }
    if (data.sources.length) this.renderSmokeOverview(main);
    const stats = el("div", undefined, "stats");
    for (const [destination, value, note] of [
      ["devices", String(usable) + " / " + total, usable === 1 ? t.usableSource : t.usable],
      ["rooms", this.detectorRooms().filter(room => room.id).length, "Home Assistant"],
      ["groups", data.groups.length + (data.hazard_groups?.length || 0), t.organized],
    ]) {
      const stat = button("", () => this.go(destination), "stat");
      const count = el("strong", value), caption = el("small", note);
      count.id = "stat-count-" + destination; caption.id = "stat-note-" + destination;
      stat.setAttribute("aria-label", t[destination]);
      stat.setAttribute("aria-describedby", count.id + " " + caption.id);
      const name = el("span", t[destination]);
      name.prepend(icon({devices:"smoke-detector-outline",rooms:"floor-plan",groups:"select-group"}[destination]));
      stat.append(name, count, caption); stats.append(stat);
    }
    main.append(stats);
    const incident = data.incident;
    if (incident?.executor_state === "paused") main.append(el("p", t.execution_paused, "notice warning-text"));
    if (incident && (incident.active_sources.length || incident.targets.length)) {
      const section = el("section", undefined, "notice incident");
      section.setAttribute("aria-label", t.incident);
      section.append(el("h2", t.incident), el("p", t.commandNote));
      for (const id of incident.active_sources) section.append(el("p", `${t.rememberedSmoke}: ${data.sources.find(s => s.entity_id === id)?.name || id}`));
      for (const target of incident.targets) {
        const row = el("div", undefined, "execution-row");
        row.append(icon(["failed", "blocked", "stop_failed", "outcome_unknown"].includes(target.status) ? "alert-circle-outline" : "bullhorn-outline"), el("span", `${this.sourceName(target.source, true)} · ${this.sounderStatus(target)}`));
        if (target.origins?.length) row.lastChild.append(el("br"), el("small", this.sirenOrigins(target)));
        section.append(row);
      }
      main.append(section);
    }
    const tasks = el("section", undefined, "overview-tasks");
    tasks.setAttribute("aria-label", t.overviewActions);
    for (const [key, symbol, title, hint, action] of this.taskList()) {
      if (this.hasLiveAlarm(data) && ["drill","check"].includes(key)) continue;
      const tile = button("", action, "overview-task");
      tile.dataset.task = key; tile.dataset.sticky = "task-" + key;
      const copy = el("span"); copy.append(el("strong", title), el("small", hint));
      const hintId = "task-hint-" + key;
      copy.lastElementChild.id = hintId;
      tile.setAttribute("aria-label", title);
      tile.setAttribute("aria-describedby", hintId);
      tile.append(icon(symbol), copy, icon("chevron-right")); tasks.append(tile);
    }
    if(tasks.childElementCount)main.append(tasks);
    if (data.sources.length) this.renderSetupGuide(main);

    if (floors.length) this.floorOverview(main, floors);
  }
  practiceChoices() {
    return [...this.data.sources.map(s => ({kind:"route", id:s.entity_id})),
      ...otherSources(this.data).map(s => ({kind:"coDrill", hazard:s.kind, id:s.key}))];
  }
  startPractice() {
    // With one detector there is nothing to choose: show its route straight away.
    const choices = this.practiceChoices();
    this.openDialog(choices.length === 1 && !this.data.climate?.rules.length ? choices[0] : {kind:"drill"});
  }
  homeFloors() {
    const t = this.t, data = this.data, floors = new Map();
    const sources = [...data.sources.map(s => ({...s, kind:"smoke"})), ...otherSources(data)];
    for (const source of sources) {
      const floor = source.floor;
      if (!floors.has(floor?.id)) floors.set(floor?.id, {floor, rooms:new Map()});
      const rooms = floors.get(floor?.id).rooms;
      const roomId = source.area_id || null;
      if (!rooms.has(roomId)) rooms.set(roomId, {id:roomId, name:source.area_name || source.area || t.noRoom, sources:[]});
      rooms.get(roomId).sources.push(source);
    }
    const roomSensors=new Map();
    for (const sensor of data.climate?.sensors || []) {
      const floor=sensor.floor, id=sensor.area_id || null;
      if(!roomSensors.has(id)) roomSensors.set(id,[]);
      roomSensors.get(id).push(sensor);
      if(sensor.home_visible===false) continue;
      if(!floors.has(floor?.id)) floors.set(floor?.id,{floor,rooms:new Map()});
      const rooms=floors.get(floor?.id).rooms;
      if(!rooms.has(id)) rooms.set(id,{id,name:sensor.area || t.noRoom,sources:[]});
      rooms.get(id).allMetrics=roomSensors.get(id);
      (rooms.get(id).metrics ||= []).push(sensor);
    }
    return [...floors.values()].sort((a,b) => Number(!a.floor) - Number(!b.floor) ||
      (b.floor?.level ?? -Infinity) - (a.floor?.level ?? -Infinity) || (a.floor?.name || "").localeCompare(b.floor?.name || ""));
  }
  houseDiagram(groups, generic = false) {
    if (!groups.length && !generic) return null;
    const figure = el("div", undefined, groups.length ? "house-diagram" : "home-illustration");
    // The accessible floor list below contains every name, detector and reading.
    figure.setAttribute("aria-hidden", "true");
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    const levels = groups.length ? groups.slice(0, 4) : [null];
    const base = 76 + 28 * levels.length;
    svg.setAttribute("viewBox", `0 0 240 ${base + 28}`);
    const path = (d, cls) => {
      const node = document.createElementNS(svg.namespaceURI, "path");
      node.setAttribute("d", d);
      node.setAttribute("class", cls);
      svg.append(node);
    };
    path(`M9 ${base - 23}l112-44 111 44-112 44Z`, "plot");
    const labels = el("div", undefined, "diagram-labels");
    for (const [i, group] of levels.entries()) {
      const y = 76 + i * 28;
      path(`M34 ${y - 34}l86 34v28L34 ${y - 6}Z`, "wall");
      path(`M120 ${y}l86-34v28l-86 34Z`, "side");
      path(`M50 ${y - 18}l16 6v11l-16-6ZM81 ${y - 6}l15 6v11l-15-6ZM142 ${y}l18-7v12l-18 7Z`, "window");
      if (!group) continue;
      const attention = [...group.rooms.values()].some(room => room.sources.some(s => this.sourceState(s) !== "ok" || this.needsCare(s)));
      path(`M178 ${y - 12}a6 6 0 1 0 12 0a6 6 0 1 0-12 0`, attention ? "marker issue" : "marker");
      labels.append(el("span", group.floor.name));
    }
    path("M28 42L71 3l92 35-43 41Z", "roof");
    path("M120 79l43-41 49 4Z", "gable");
    path("M71 3h92l49 39-49-4Z", "ridge");
    figure.append(svg, labels);
    return figure;
  }
  taskList(all=false) {
    const t=this.t, nl=this._hass.language?.startsWith("nl");
    const options=[
      ["drill", "map-marker-path", t.silentDrill, t.practiceHint, () => this.startPractice()],
      ["phones", "cellphone", t.phonesTab, t.phonesHint, () => this.go("phones")],
      ["maintenance", "wrench-outline", t.maintenance, t.careShortcutHint, () => this.go("maintenance")],
      ["check","home-search-outline",nl?"Woningcontrole":"Whole-home check",t.practiceHint,()=>this.openDialog({kind:"homeCheck"})],
      ["activity","history",t.logTab,t.findHistory,()=>this.go("activity")],
      ["climate","home-thermometer-outline",t.climate,t.readingsHere,()=>this.openClimate()]
    ];
    if(all)return options;
    return this.roomPreferences().tasks.map(key=>options.find(o=>o[0]===key)).filter(Boolean);
  }
  homeSettings(parent) {
    const nl=this._hass.language?.startsWith("nl"),say=nl?(a,b)=>a:(a,b)=>b;
    const prefs=this.roomPreferences();
    const floors=()=>this.homeFloors();
    const box=el("details",undefined,"review19 home-layout19");
    const summary=el("summary",say("Woning indelen","Arrange Home"));
    const preview=el("div",undefined,"layout-preview19");
    const sample=()=>{
      preview.dataset.size=prefs.density;
      preview.replaceChildren(el("small",say("Voorbeeld · snelkoppelingen","Preview · shortcuts")),el("strong",this.taskList().map(row=>row[2]).join("   ·   ")));
      for(const row of this.orderFloors(floors())){
        const rooms=[...row.rooms.values()].sort((a,b)=>Number(prefs.pins.has(b.id))-Number(prefs.pins.has(a.id)));
        preview.append(el("small",row.floor?.name||this.t.unassignedFloor),el("span",rooms.map(r=>(prefs.pins.has(r.id)?"★ ":"")+r.name).join(" · ")));
      }
    };
    const persist=()=>{
      prefs.compact=prefs.density==="compact";prefs.update(false);sample();
      note.textContent=prefs.temporary?say("Alleen voor dit bezoek","This visit only"):say("Bewaard op dit toestel","Saved on this device");
    };
    const note=el("small",say("Op dit toestel. Meldingen die aandacht vragen blijven vooraan.","On this device. Alerts still take priority."));
    note.setAttribute("role","status");
    box.append(summary,note,preview);
    const field=(title,choices,value,change)=>{
      const label=el("label",title),select=el("select");
      for(const [id,name] of choices){const o=el("option",name);o.value=id;select.append(o);}
      for(const opt of select.options)opt.selected=opt.value===value;
      select.onchange=()=>{change(select.value);persist();};
      label.append(select);box.append(label);return select;
    };
    const size=field(say("Weergave","Spacing"),[["compact","Compact"],["normal",say("Standaard","Standard")],["wide",say("Ruim","Spacious")]],prefs.density,v=>prefs.density=v);
    const selectors=[];
    const sync=()=>selectors.forEach((s,i)=>{for(const opt of s.options)opt.selected=opt.value===(prefs.tasks[i]||"");});
    for(let i=0;i<3;i++)selectors.push(field(say("Snelkoppeling ","Shortcut ")+(i+1),[["","—"],...this.taskList(true).map(([v,,name])=>[v,name])],prefs.tasks[i]||"",value=>{
      const before=prefs.tasks[i],pos=prefs.tasks.indexOf(value);
      if(pos>=0)prefs.tasks[pos]=before;
      prefs.tasks[i]=value;prefs.tasks=prefs.tasks.filter(Boolean);
      sync();
    }));
    const rows=el("div");
    const list=()=>{
      rows.replaceChildren();
      const ordered=this.orderFloors(floors());
      const ids=ordered.map(g=>g.floor?.id||"");
      for(const [i,g] of ordered.entries()){
        const row=el("div",undefined,"daily19"),name=g.floor?.name||this.t.unassignedFloor;
        row.append(el("strong",name));
        const tools=el("span");
        for(const [n,str] of [[-1,"↑"],[1,"↓"]]){
          const b=button(str,()=>{
            [ids[i],ids[i+n]]=[ids[i+n],ids[i]];prefs.order=ids;persist();list();
            rows.children[i+n]?.querySelector("button:not(:disabled)")?.focus();
          },"button");
          b.setAttribute("aria-label",name+" "+(n<0?say("omhoog","up"):say("omlaag","down")));
          b.disabled=i+n<0||i+n>=ids.length;if(ids.length>1)tools.append(b);
        }
        row.append(tools);rows.append(row);
        for(const room of g.rooms.values()){
          if(!room.id)continue;
          const pin=button(room.name,()=>{
            if(prefs.pins.has(room.id))prefs.pins.delete(room.id);else prefs.pins.add(room.id);
            pin.setAttribute("aria-pressed",String(prefs.pins.has(room.id)));persist();
          },"button pin19");
          pin.prepend(icon("star-outline"));pin.setAttribute("aria-pressed",String(prefs.pins.has(room.id)));rows.append(pin);
        }
      }
    };
    box.append(el("strong",say("Verdiepingen en favoriete kamers","Floors and favourite rooms")),rows,button(say("Standaardindeling herstellen","Reset layout"),()=>{
      prefs.tasks=["drill","phones","maintenance"];prefs.pins.clear();prefs.order=[];prefs.density="normal";for(const o of size.options)o.selected=o.value==="normal";sync();list();persist();
    },"button"));
    box.ontoggle=()=>{if(box.open&&box.isConnected){list();sample();}};
    this.appearance.syncControls(box,nl);
    parent.append(box);
  }
  orderFloors(groups){
    const prefs=this.roomPreferences();
    const rank=g=>{const i=prefs.order.indexOf(g.floor?.id||"");return i<0?Infinity:i;};
    return groups.sort((a,b)=>rank(a)-rank(b));
  }
  roomPreferences() {
    // Device-local display choices. No sensor names, readings or states in storage.
    const user=this._hass?.user?.id, entry=this.data.entry_id;
    const key="alarmmesh.rooms.v1."+JSON.stringify([user,entry]);
    if(this.roomPrefs?.key===key) return this.roomPrefs;
    let saved;
    try{if(user && entry) saved=JSON.parse(globalThis.localStorage?.getItem(key) || "null");}catch{}
    const prefs={key,compact:saved?.compact===true,folded:new Set(),
      pins:new Set(Array.isArray(saved?.pins)?saved.pins.filter(id=>typeof id==="string"):[])};
    prefs.order=Array.isArray(saved?.order)?saved.order.filter(id=>typeof id==="string"):[];
    const valid=new Set(this.taskList(true).map(task=>task[0]));
    prefs.tasks=Array.isArray(saved?.tasks)?[...new Set(saved.tasks.filter(t=>valid.has(t)))].slice(0,3):["drill","phones","maintenance"];
    prefs.density=prefs.compact?"compact":saved?.density==="wide"?"wide":"normal";
    prefs.update=(refresh=true)=>{
      if(refresh)prefs.density=prefs.compact?"compact":"normal";
      prefs.temporary=true;
      try{if(user && entry){
        globalThis.localStorage.setItem(key,JSON.stringify({compact:prefs.compact,pins:[...prefs.pins],...(prefs.tasks.join(",")!=="drill,phones,maintenance"?{tasks:prefs.tasks}:{}),...(prefs.order.length?{order:prefs.order}:{}),...(prefs.density==="wide"?{density:"wide"}:{})}));
        prefs.temporary=false;
      }}catch{}
      if(refresh)this.render();
    };
    this.roomPrefs=prefs;
    return prefs;
  }
  roomClimate(id) {
    this.openClimate({room:id || "none"});
  }
  floorOverview(parent, groups, directory=false) {
    const t = this.t;
    const prefs=this.roomPreferences();
    const section=el("section",undefined,"floor-overview home-rooms"+(directory?" detector-rooms":""));
    section.classList.toggle("dense-rooms",prefs.compact);
    const rules=new Map((this.data.climate?.rules || []).map(row=>[row.rule.source,row]));
    const outdoor=outdoorMetrics(this,groups,rules);
    const ordered=groups.map(({floor,rooms})=>({floor,rooms:new Map([...rooms].filter(([,room])=>
      room.sources.length || room.metrics?.length))})).filter(group=>group.rooms.size);
    this.orderFloors(ordered);
    if(!directory&&this.hasLiveAlarm(this.data)){
      const urgent=new Set(ordered.filter(g=>[...g.rooms.values()].some(room=>room.sources.some(s=>this.sourceState(s)==="alarm"))));
      ordered.sort((a,b)=>Number(urgent.has(b))-Number(urgent.has(a)));
    }
    section.dataset.size=prefs.density;
    const single=ordered.length===1?ordered[0]:null;
    const onlyRoom=!directory && single?.rooms.size===1?single.rooms.values().next().value:null;
    const onlyClimate=ordered.every(group=>[...group.rooms.values()].every(room=>!room.sources.length));
    const heading=onlyClimate?t.readingsHere:onlyRoom?t.devices:single?t.byRoom:t.byFloor;
    const links=el("div",undefined,"floor-links");
    if(ordered.length && !onlyRoom?.sources.length) {
      const mode=button(prefs.compact?t.floorTiles:t.floorCompact,()=>{
        prefs.compact=!prefs.compact;prefs.update();
      },"room-mode");
      mode.dataset.sticky="room-mode";
      mode.prepend(icon(prefs.compact?"view-grid-outline":"format-list-bulleted"));
      links.append(mode);
    }
    // The room directory already has a Climate tab. Respect a pinned Home shortcut.
    if (!directory && this.data.climate?.sensors.length && !parent.querySelector('[data-task="climate"]')) {
      links.append(this.climateShortcut());
    }
    if(!directory && !onlyClimate) links.append(button(t.allRooms,()=>this.go("rooms"),"all-rooms-link"));
    section.append(this.section(heading,links));
    if(outdoor) section.append(outdoor);
    const grid=el("div",undefined,"floor-grid");
    const directoryRooms=directory?new Map(this.detectorRooms().map(r=>[r.id,r])):null;
    const byId=directory?new Map(this.data.sources.map(s=>[s.entity_id,s])):null;
    for(const {floor,rooms} of ordered) {
      const card=el("section",undefined,"floor-card"+(directory?" room-level":""));
      const title=el(directory?"h2":"h3",floor?.name || t.unassignedFloor);
      const head=el("div",undefined,"floor-head");
      const devices = new Set([...rooms.values()].flatMap(room => room.sources.map(s => s.device_id || s.entity_id || s.key)));
      const states = [...rooms.values()].flatMap(room => room.sources.map(s => this.sourceState(s)));
      const issues = states.filter(state => state !== "ok").length, floorState = worstState(states);
      card.dataset.state = floorState;

      if(!devices.size) {
        title.prepend(icon("layers-outline"));
        head.append(title,el("small",t.trendOnly));
      } else {
        const chooseFloor = button(title.textContent, () => {
          for (const key of Object.keys(this.deviceFilters)) this.deviceFilters[key] = "";
          this.deviceFilters.floor = floor?.id || "none";
          this.go("devices");
        }, "floor-link");
        chooseFloor.dataset.sticky = "floor-" + (floor?.id || "none");
        chooseFloor.prepend(icon("layers-outline"));
        chooseFloor.append(icon("chevron-right"));
        title.replaceChildren(chooseFloor);
        head.append(title, el("small", this.detectorCount(devices.size)),
          this.stateChip(floorState, floorState === "ok" ? t.floorAllOk : issues === 1 ? t.floorIssue : t.floorIssues.replace("{count}", issues)));
      }
      card.append(head);
      const list=el("div",undefined,"floor-rooms");
      if(!onlyRoom?.sources.length) list.classList.add("tile-list");
      if(!devices.size && rooms.size>1) list.classList.add("climate-tiles");
      const floorKey=JSON.stringify(floor?.id??null);
      const ranks=new Map();
      for(const room of rooms.values()) {
        const problem=room.sources.some(s=>this.sourceState(s)!=="ok"||this.needsCare(s));
        const climateIssue=room.metrics?.some(s=>priority(s,rules));
        ranks.set(room,problem?0:climateIssue?1:prefs.pins.has(room.id)?2:room.sources.length?3:4);
      }
      const hasIssue=[...ranks.values()].some(rank=>rank<2);
      if(hasIssue) prefs.folded.delete(floorKey);
      else if(ordered.length>1) {
        const fold=button("",()=>{
          if(list.hidden) prefs.folded.delete(floorKey);
          else prefs.folded.add(floorKey);
          sync();
        },"fold-floor");
        fold.dataset.sticky="fold-"+floorKey;
        const sync=()=>{
          list.hidden=prefs.folded.has(floorKey);
          fold.setAttribute("aria-expanded",String(!list.hidden));
          fold.setAttribute("aria-label",(list.hidden?t.roomExpand:t.roomCollapse)+" · "+(floor?.name || t.unassignedFloor));
          fold.replaceChildren(icon(list.hidden?"chevron-right":"chevron-down"));
        };
        sync();head.append(fold);
      }
      if (onlyRoom && onlyRoom.sources.length) {
        // A single room needs a useful list, even if HA has no floor or area metadata.
        const open = () => this.openDialog({kind:"room", id:onlyRoom.id});
        const roomLink = button(onlyRoom.name, open, "only-room-link");
        roomLink.prepend(icon("floor-plan"));
        roomLink.append(icon("chevron-right"));
        roomLink.dataset.sticky = "floor-room-" + (onlyRoom.id || "unassigned");
        if (floor) card.append(roomLink);
        else {
          title.replaceChildren(roomLink);
        }
        const readings = onlyRoom.sources.toSorted((a,b) => Number(this.sourceState(a) === "ok") - Number(this.sourceState(b) === "ok"));
        // Never tuck an unavailable or uncertain reading behind the five-row preview.
        const limit = Math.max(5, readings.filter(s => this.sourceState(s) !== "ok").length);
        for (const s of readings.slice(0,limit)) {
          const smoke = s.kind === "smoke";
          const row = button("", () => this.openDialog(smoke ? {kind:"source", id:s.entity_id} :
            {kind:"hazardSource", hazard:s.kind, id:s.key}), "floor-room");
          row.dataset.sticky = "home-reading-" + s.kind + "-" + (s.key || s.entity_id);
          row.dataset.state = this.sourceState(s);
          const copy = el("span", undefined, "room-copy");
          const label = s.identity_changed ? t.source_identity_changed : smoke ? t[s.status] : this.readingLabel(s);
          const reading = el("span", undefined, "floor-reading");
          reading.dataset.state = row.dataset.state;
          if (row.dataset.state === "ok") reading.append(el("small", label || t.unavailable));
          else reading.append(this.stateChip(row.dataset.state, label || t.unavailable));
          copy.append(el("strong",s.name || s.entity_id || s.key), reading);
          row.append(icon(kindIcons[s.kind] || kindIcons.smoke), copy, icon("chevron-right"));
          list.append(row);
        }
        if (readings.length > limit) {
          const more = button(t.moreReadings.replace("{count}",readings.length-limit),open,"all-rooms-link");
          more.append(icon("chevron-right"));
          more.dataset.sticky = "all-room-readings";
          list.append(more);
        }
        if(onlyRoom.metrics?.length) list.append(roomMetrics(this,onlyRoom,rules));
      } else {
        const rank=room=>ranks.get(room);
        for(const room of [...rooms.values()].sort((a,b)=>rank(a)-rank(b)||a.name.localeCompare(b.name))){
          const addRoom=row=>{
            const tile=el("article",undefined,"home-room"+(room.metrics?.length?" room-summary":""));
            tile.dataset.favourite=String(prefs.pins.has(room.id));
            tile.dataset.state=worstState(room.sources.map(s=>this.sourceState(s)));
            const top=el("div",undefined,"room-top");
            if(room.id && rank(room)>=2){
              const symbol=roomSymbols.find(([test])=>test.test(room.name))?.[1];
              if(symbol) row.firstElementChild.setAttribute("icon","mdi:"+symbol);
            }
            top.append(row);
            if(room.id){
              const pin=button("",()=>{
                if(prefs.pins.has(room.id)) prefs.pins.delete(room.id);
                else prefs.pins.add(room.id);
                prefs.update();
                const current=[...this.shadowRoot.querySelectorAll(".pin-room")].find(b=>b.dataset.sticky===pin.dataset.sticky);
                if (prefs.pins.has(room.id)) current?.classList.add("just-pinned");
                current?.scrollIntoView?.({block:"nearest"});
              },"pin-room");
              pin.setAttribute("aria-label",t.pinRoom+" · "+room.name);
              pin.setAttribute("aria-pressed",tile.dataset.favourite);
              pin.title=t.favouritesFirst;
              pin.dataset.sticky="room-star-"+room.id;
              pin.append(icon(prefs.pins.has(room.id)?"star":"star-outline"));
              top.append(pin);
            }
            tile.append(top);
            if(room.metrics?.length) tile.append(roomMetrics(this,room,rules));
            list.append(tile);
          };
          if(!room.sources.length) {
            const label=button("",()=>this.roomClimate(room.id),"climate-only");
            label.dataset.sticky="room-climate-"+(room.id||"unassigned");
            const names=el("span");
            names.append(el("strong",room.name));
            if(devices.size) names.append(el("small",t.trendOnly));
            label.append(icon("home-thermometer-outline"),names,icon("chevron-right"));
            addRoom(label);continue;
          }
          if(directory) {
            addRoom(this.directoryRoom(directoryRooms.get(room.id),byId));
            continue;
          }
          const row = button("", () => this.openDialog({kind:"room", id:room.id || null}), "floor-room");
          row.dataset.sticky = "floor-room-" + (room.id || "unassigned");
          row.dataset.state = worstState(room.sources.map(s => this.sourceState(s)));
          // Mixed rooms represent the room, not whichever detector arrived first.
          const kinds = new Set(room.sources.map(source => source.kind || "smoke"));
          row.dataset.kind = kinds.size === 1 ? [...kinds][0] : "mixed";
          row.append(icon(kindIcons[row.dataset.kind] || "floor-plan"));
          const contents = el("span", undefined, "room-copy");
          contents.append(el("strong",room.name));
          const readings = room.sources.toSorted((a,b) => Number(this.sourceState(a) === "ok") - Number(this.sourceState(b) === "ok"));
          const visible = Math.max(3, readings.filter(s => this.sourceState(s) !== "ok").length);
          for (const s of readings.slice(0, visible)) {
            const line = el("span", undefined, "floor-reading");
            const usable = s.kind === "smoke" ? ["SMOKE_REPORTED","NO_SMOKE_REPORTED"].includes(s.status) : ["on","off"].includes(s.state);
            const state = this.sourceState(s);
            line.dataset.attention = String(!usable || Boolean(s.identity_changed));
            line.dataset.state = state;
            const label = s.identity_changed ? t.source_identity_changed : s.kind === "smoke" ? t[s.status] : this.readingLabel(s);
            if (room.sources.length > 1 || !room.id || !usable || s.identity_changed) line.append(el("span", s.name || s.entity_id || s.key, "reading-name"));
            if (state === "ok") line.append(el("small", label || t.unavailable));
            else line.append(this.stateChip(state, label || t.unavailable));
            contents.append(line);
          }
          if (readings.length > visible) contents.append(el("small", "+" + this.detectorCount(readings.length - visible)));
          row.append(contents, icon("chevron-right"));
          addRoom(row);
        }
      }
      card.append(list);
      grid.append(card);
    }
    section.append(grid); parent.append(section);
  }
  // Short clock time for today, date and time otherwise.
  shortTime(value, precise=false) {
    const date = new Date(value);
    if (!value || !Number.isFinite(date.getTime())) return this.t.guide_unknown;
    const zone = this._hass?.config?.time_zone, language = this._hass?.language || "en";
    const day = d => new Intl.DateTimeFormat(language, {dateStyle:"short", timeZone:zone}).format(d);
    const timeStyle=precise?"medium":"short";
    const options = day(date) === day(new Date()) ? {timeStyle} : {dateStyle:"medium", timeStyle};
    return new Intl.DateTimeFormat(language, {...options, timeZone:zone}).format(date);
  }
  currentAlarms() {
    const t = this.t, data = this.data, items = new Map();
    const add = (key, id, kind, name, area, floor, time, open, phones = []) => {
      if (!items.has(key)) items.set(key, {id,kind,area,labels:new Set(),names:new Set(),places:new Set(),phones:new Set(),time,open});
      const item = items.get(key);
      item.labels.add([...new Set([name, area, floor?.name].filter(Boolean))].join(" · "));
      if (name) item.names.add(name);
      const place = [...new Set([area, floor?.name].filter(Boolean))].join(" · ");
      if (place) item.places.add(place);
      for (const phone of phones) item.phones.add(this.routingPhoneName(phone));
    };
    for (const source of data.sources.filter(s => s.status === "SMOKE_REPORTED")) {
      const episode = data.automation?.episodes?.find(e => e.group_id === "notifications" && e.phase === "start" && e.origins.includes(source.entity_id));
      const id = episode?.id || data.activity?.source_incidents?.[source.entity_id];
      const phones = Object.values(episode?.receipts || {}).filter(r => r.kind !== "script" && r.status === "accepted").map(r => r.target);
      add(id || source.entity_id,id,"smoke",source.name || source.entity_id,source.area_name,source.floor,episode?.started,
        () => this.openDialog({kind:"source", id:source.entity_id}), phones);
    }
    for (const kind of Object.keys(hazardKeys)) {
      const hazard = hazardData(data,kind);
      for (const row of activeReadings(hazard)) {
        const source = hazard.sources?.find(s => s.key === row.source);
        const phones = Object.entries(row.phones || {}).filter(([, status]) => status === "accepted").map(([id]) => id);
        add(row.id || kind + ":" + row.source,row.id,kind,row.name || source?.name || t[kind + "Title"],
          row.area || source?.area,source?.floor,row.started,() => { this.linkedIncident = null; this.go("incidents"); },phones);
      }
    }
    const rank = {smoke:0, co:0, heat:0, gas:0, manual:1, water:1, level:1};
    return [...items.values()].sort((a,b) => rank[a.kind]-rank[b.kind] ||
      (Date.parse(a.time) || Infinity)-(Date.parse(b.time) || Infinity));
  }
  priorityList(parent) {
    const t = this.t, data = this.data;
    const list = el("ol", undefined, "priority-list");
    for (const item of this.currentAlarms()) {
      const li = el("li"), row = button("", () => {
        if (item.id) {this.linkedIncident = item.id; this.go("incidents");} else item.open();
      }, "priority-incident");
      row.dataset.kind = item.kind;
      row.dataset.state = "alarm";
      row.dataset.sticky = "priority-" + (item.id || [...item.labels].join("-"));
      // What, where, which detector and since when, readable without opening the incident.
      const what = t[item.kind === "smoke" ? "SMOKE_REPORTED" : item.kind + "_on"] || t[item.kind + "_active"];
      const copy = el("span", undefined, "incident-copy");
      copy.append(this.stateChip("alarm", what));
      copy.append(el("strong", [...item.places].join(", ") || [...item.names].join(", "), "incident-place"));
      const facts = el("span", undefined, "incident-facts");
      if (item.places.size) facts.append(el("small", [...item.names].join(", "), "incident-device"));
      if (item.time) {
        const time = el("small");
        time.append(el("span", t.incidentSince + " " + this.shortTime(item.time), "incident-time"), this.elapsed(item.time));
        facts.append(time);
      }
      if (item.phones.size) {
        const phones = el("small", [...item.phones].join(", "), "incident-phones");
        phones.prepend(icon("cellphone-message"));
        facts.append(phones);
      }
      copy.append(facts);
      const open = el("span", t.openIncident, "incident-open");
      open.append(icon("chevron-right"));
      row.setAttribute("aria-label", [what, ...item.labels, item.time && t.incidentSince + " " + this.shortTime(item.time), t.openIncident].filter(Boolean).join(" · "));
      row.append(icon(hazardIcons[item.kind] || "fire"), copy, open);
      li.append(row); list.append(li);
    }
    if (list.children.length) parent.append(list);
    const missing = [
      ...data.sources.filter(s => s.identity_changed || !["NO_SMOKE_REPORTED","SMOKE_REPORTED"].includes(s.status)).map(s => s.name || s.entity_id),
      ...otherSources(data).filter(s => !["on","off"].includes(s.state)).map(s => s.name || s.key)
    ];
    if (missing.length) parent.append(el("p",t.checkReadings + " · " + [...new Set(missing)].join(", "), "priority-warning"));
  }
};
