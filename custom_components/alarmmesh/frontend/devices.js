import { matchesTerms, searchTerms, hazardKeys, hazardIcons, stateRank, kindIcons, stateIcons, hazardData, otherSources, el, icon, button } from "./ui.js?v=0.2.0-beta.23";

export function batteryReading(source) {
  const health=source.identity_changed ? null : source.capability?.details?.maintenance;
  const raw=health?.battery_percent;
  const percent=Number.isFinite(raw) && raw>=0 && raw<=100 ? raw : null;
  const low=health?.battery_low===true || (percent!=null && percent<=20);
  const level=percent==null ? null : Math.floor(percent/10)*10;
  const symbol=low ? "battery-alert-variant-outline" : level==null ? "battery-unknown" :
    level===100 ? "battery" : "battery-"+level;
  return {health,percent,low,symbol};
}

function careSetting(cls,key,symbol,title,status,warning=false) {
  const section=el("details",undefined,"care-setting "+cls);
  const summary=el("summary");
  summary.dataset.sticky=key;
  summary.append(icon(symbol),el("strong",title),el("span",status,"care-value"),icon("chevron-down"));
  section.append(summary);
  if(warning) section.classList.add("care-needed");
  return section;
}

export const withDevices = Base => class extends Base {
  readingLabel(source) {
    return this.t[source.kind + (source.state === "off" ? "Quiet" : "_" + source.state)] || this.t.UNKNOWN;
  }
  needsCare(source) {
    const h = source.capability?.details?.maintenance;
    return !source.identity_changed && Boolean(h?.end_of_service || h?.fault || h?.battery_low ||
      typeof h?.battery_percent === "number" && h.battery_percent >= 0 && h.battery_percent <= 20);
  }
  hazardDetails(parent, source, kind) {
    const t = this.t;
    const groups = (this.data.hazard_groups || []).filter(g => g.kind === kind && g.members.includes(source.key));
    // With no live incident the group links in routeMap already open the same editor.
    if (!groups.length || this.hasLiveAlarm(this.data)) {
      parent.append(el("h3", t.membership));
      if (!groups.length) parent.append(el("p", t.noGroups));
      for (const group of groups) parent.append(button(group.name,
        () => this.openDialog({kind:"hazardRouting", mode:"group", hazard:kind, group, section:"members"})));
    }
    const technical = el("details", undefined, "advanced-options detector-technical");
    technical.append(el("summary", t.technicalDetails));
    for (const [label, value] of [[t.floor,source.floor?.name], [t.room,source.area], [t.provider, t[source.provider] || source.provider],
        [t.manufacturer,source.manufacturer], [t.model,source.model], [t.entity,source.entity_id || source.key]]) {
      if (value) technical.append(el("p", label + " · " + value));
    }
    parent.append(technical);
  }
  groupedSources(parent, smoke, other, by) {
    if (!by) { this.sourceList(parent, smoke, other); return; }
    const buckets = new Map(), t = this.t;
    for (const s of [...smoke, ...other]) {
      const kind = s.kind || "smoke";
      const [id, label] = by === "kind" ? [kind, kind === "smoke" ? t.smokeKind : t[kind + "Title"]] :
        by === "floor" ? [s.floor?.id, s.floor?.name || t.unassignedFloor] : [s.area_id, s.area_name || s.area || t.noRoom];
      if (!buckets.has(id)) buckets.set(id, {label, smoke:[], other:[], level:by === "floor" ? s.floor?.level : 0});
      buckets.get(id)[kind === "smoke" ? "smoke" : "other"].push(s);
    }
    for (const group of [...buckets.values()].sort((a,b) => (b.level ?? -999) - (a.level ?? -999) || a.label.localeCompare(b.label))) {
      parent.append(el("h2", group.label, "detector-group"));
      this.sourceList(parent, group.smoke, group.other);
    }
  }
  sourceList(parent, sources, other = [], singleDetail = false) {
    const list = el("div", undefined, "source-list");
    const compact = parent.classList.contains("filtered-devices");
    const entries = new Map();
    const key = s => JSON.stringify([s.name, s.area_id]);
    if (this.nameSource !== this.data.sources) {
      this.nameSource = this.data.sources;
      this.nameCounts = new Map();
      for (const s of this.nameSource) this.nameCounts.set(key(s), 1 + (this.nameCounts.get(key(s)) || 0));
    }
    for (const source of sources) {
      const row = button("", () => this.openDialog({ kind: "source", id: source.entity_id }), "source");
      const name = el("span", undefined, "source-name");
      const room = source.area_name || this.t.noRoom;
      const metadata = compact ? [room, source.capability && this.providerLabel(source.capability)] : [room, source.manufacturer, source.model];
      name.append(el("strong", source.name), el("small", metadata.filter(Boolean).join(" · ")));
      row.dataset.sticky = "source-" + source.entity_id;
      if (compact && source.capability?.controls?.length) name.append(el("small", this.capabilityLabel(source.capability), "device-capability"));
      if (!compact && source.capability) name.append(el("small", `${this.providerLabel(source.capability)} · ${this.capabilityLabel(source.capability)}`));
      if (this.nameCounts.get(key(source)) > 1) name.append(el("small", source.entity_id, "source-identity"));
      const {percent,low,symbol}=batteryReading(source);
      const valid=percent!=null;
      const battery = el("span", valid ? `${this.t.battery}: ${percent}%${low ? ` · ${this.t.lowBatteryShort}` : ''}` : low ? this.t.batteryLowShort : this.t.batteryUnknown, `source-battery${low ? ' warning-text' : ''}`);
      battery.prepend(icon(symbol));
      if (!compact) name.append(battery);
      row.append(icon(kindIcons.smoke), name);
      if (compact) {
        const readings = el("span", undefined, "source-readings");
        readings.append(battery, this.badge(source));
        row.append(readings);
      } else row.append(this.badge(source));
      row.append(icon("chevron-right"));
      const item = el("section", undefined, "source-entry");
      const route = button(this.t.alarmRoute, () => this.openDialog({kind:"route", id:source.entity_id}), "button source-route");
      route.dataset.sticky = "route-smoke-" + source.entity_id;
      route.setAttribute("aria-label", `${this.t.alarmRoute} · ${source.name}`);
      if (compact) {
        route.replaceChildren(icon("routes"), el("span", "Route"));
        route.title = this.t.alarmRoute;
        route.setAttribute("aria-label", ["Route", this.t.alarmRoute, source.name].join(" · "));
      }
      item.append(row);
      if (!this.hasLiveAlarm(this.data)) item.append(route);
      if (source.device_id && !entries.has(source.device_id)) entries.set(source.device_id, item);
      list.append(item);
    }
    for (const source of other) {
      const kind = source.kind || "co";
      let item = entries.get(source.device_id);
      if (!item) {
        item = el("section", undefined, "source-entry");
        list.append(item);
        if (source.device_id) entries.set(source.device_id, item);
      }
      const reading = el("div", undefined, "co-reading");
      const label = [...new Set([source.name || this.t[kind + "Unnamed"], source.area || this.t.noRoom])].join(" · ");
      reading.dataset.state = source.state;
      reading.dataset.kind = kind;
      const place = [source.area || this.t.noRoom, source.floor?.name].filter(Boolean).join(" · ");
      const title = el("strong", compact ? undefined : singleDetail ? place : label);
      if (compact) {
        const copy = el("span", source.name || this.t[kind + "Unnamed"]);
        copy.append(el("small", [source.area || this.t.noRoom, this.t[kind + "Title"]].join(" · ")));
        title.append(copy);
      }
      title.prepend(icon(source.state === "on" ? hazardIcons[kind] : kindIcons[kind] || hazardIcons[kind]));
      const state = this.stateChip(this.sourceState({...source, kind}), this.readingLabel({...source,kind}));
      if (compact) state.classList.add("badge", source.state === "on" ? "danger" : source.state === "off" ? "clear" : "warning");
      const incident = hazardData(this.data, kind).incidents.find(r => r.source === source.key && r.status === "active");
      if (compact) {
        const inspect = button("", () => {
          if (incident) { this.linkedIncident = incident.id; this.go("incidents"); }
          else this.openDialog({kind:"hazardSource", hazard:kind, id:source.key});
        }, "reading-open");
        inspect.dataset.sticky = "reading-" + kind + "-" + source.key;
        inspect.append(title, state, icon("chevron-right"));
        reading.append(inspect);
      } else reading.append(title, state);
      if (incident && !compact) reading.append(button(this.t[kind + "Open"], () => {
        this.linkedIncident = incident.id;
        this.go("incidents");
      }));
      if (!this.hasLiveAlarm(this.data)) {
        const drill = button(this.t.silentDrill, () => this.openDialog({kind:"coDrill", hazard:kind, id:source.key}), "button source-route");
        if (compact) drill.replaceChildren(icon("routes"), el("span", "Route"));
        drill.setAttribute("aria-label", (compact ? "Route · " : "") + this.t.silentDrill + " · " + label);
        drill.dataset.sticky = "route-" + kind + "-" + source.key;
        drill.title = this.t.silentDrill;
        reading.append(drill);
      }
      if (!compact) reading.append(button(this.t.deviceReportTitle, () => this.openDialog({kind:"deviceReport", hazard:kind, id:source.key, name:source.name || this.t[kind + "Unnamed"]})));
      const words = button(this.t.alertTextTitle, () => this.openDialog({kind:"alertText", hazard:kind, id:source.key}), "button alert-text-open");
      words.dataset.sticky = "text-" + kind + "-" + source.key;
      words.prepend(icon("message-text-outline"));
      words.setAttribute("aria-label", `${this.t.alertTextTitle} · ${source.name || this.t[kind + "Unnamed"]}`);
      if (compact) {
        words.replaceChildren(icon("message-text-outline"));
        words.title = this.t.alertTextTitle;
      }
      if (source.alert_text) reading.append(words);
      if (source.alert_text?.text) reading.append(el("small", `${this.t.alertTextShort}: ${source.alert_text.text}`, `alert-text-current${source.alert_text.current ? "" : " warning-text"}`));
      item.append(reading);
    }
    parent.append(list);
  }
  detectorRooms() {
    const rooms = new Map(this.data.rooms.map(room => [room.id, {...room, other: []}]));
    // A detector can arrive before the aggregate for its new room.
    const missing=new Map();
    for(const source of this.data.sources) {
      const id=source.area_id || null;
      if(rooms.has(id)) continue;
      if(!missing.has(id)) missing.set(id,{id,name:source.area_name || source.area,members:[],other:[]});
      missing.get(id).members.push(source.entity_id);
    }
    for(const [id,room] of missing) rooms.set(id,room);
    for (const source of otherSources(this.data)) {
      const id = source.area_id || null;
      if (!rooms.has(id)) rooms.set(id, {id, name: source.area, members: [], other: []});
      rooms.get(id).other.push(source);
    }
    return [...rooms.values()];
  }
  directoryRoom(room,byId) {
    const t=this.t;
    const smoke=room.members.map(id=>byId.get(id)).filter(Boolean);
    const sources=[...smoke,...room.other];
    const total = new Set(sources.map(s => s.device_id || s.entity_id || s.key)).size;
    const readings = [];
    const add = (kind, state, label, name) => {
      const tag = el("span", undefined, "room-reading");
      tag.dataset.state = state;
      tag.dataset.kind = kind;
      tag.append(icon(kindIcons[kind] || "information-outline"), el("span",label));
      if (name) tag.append(el("small",name));
      readings.push({tag, state});
    };
    if (smoke.length && room.result) {
      const result = room.result;
      add("smoke", this.sourceState(result), t[result.smoke] || t.UNKNOWN);
      if (result.availability && result.availability !== "COMPLETE")
        add("smoke", "fault", t[result.availability] || t.UNKNOWN);
    } else {
      for (const source of smoke) add("smoke", this.sourceState(source), t[source.status] || t.UNKNOWN, source.name);
    }
    const kinds = new Set(), multiple = new Set();
    for (const {kind} of room.other) {
      if (kinds.has(kind)) multiple.add(kind);
      kinds.add(kind);
    }
    for (const source of room.other) {
      const state = this.sourceState(source);
      add(source.kind, state, this.readingLabel(source), multiple.has(source.kind) || state !== "ok" ? source.name : null);
    }
    readings.sort((a,b) => stateRank[a.state] - stateRank[b.state]);
    const row = button("", () => this.openDialog({kind:"room", id:room.id}), "room-card");
    const title = el("span", undefined, "room-heading room-summary");
    title.append(el("strong",room.name || t.noRoom), el("small",this.detectorCount(total)));
    const statuses = el("span",undefined,"room-readings");
    for (const reading of readings) statuses.append(reading.tag);
    row.append(icon("floor-plan"), title, statuses, icon("chevron-right"));
    row.dataset.sticky="directory-room-"+(room.id||"unassigned");
    return row;
  }
  renderDevices(parent) {
    const t=this.t, data=this.data, f=this.deviceFilters;
    if (data.result.smoke !== "SMOKE_REPORTED" && data.sources.length && (data.result.smoke !== "NO_SMOKE_REPORTED" || data.result.availability !== "COMPLETE")) {
      const status=el("section",undefined,"notice filter-alarm");
      status.append(this.badge(data.result),el("p",t[data.result.availability])); parent.append(status);
    }
    const other = otherSources(data);
    if (!data.sources.length && !other.length) {
      parent.append(el("p", t.empty, "notice"), el("p", t.detectorHelp), button(t.catalog, () => this.go("catalog")));
      return;
    }
    const bar=el("div",undefined,"filter-bar device-filters"), results=el("section",undefined,"filtered-devices");
    const count = el("p", "", "collection-count"); count.setAttribute("role", "status");
    const {total, usable} = this.detectorReadings(data);
    const report = usable === total ? (total === 1 ? t.oneDetectorReporting : t.allDetectorsReporting) : t.readingCount;
    const readingSummary = el("p", report.replace("{total}",total).replace("{usable}",usable), "detector-reading-summary");
    readingSummary.prepend(icon(usable === total ? "check-circle-outline" : "alert-circle-outline"));
    if (usable < total) readingSummary.classList.add("warning-text");
    parent.append(readingSummary);
    // Detectors without a usable reading come first, so nobody has to search the full list for them.
    const problems = [
      ...data.sources.filter(s => !["ok", "alarm"].includes(this.sourceState(s))).map(s => ({name:s.name || s.entity_id, room:s.area_name,
        state:this.sourceState(s), label:s.identity_changed ? t.source_identity_changed : t[s.status] || t.UNKNOWN,
        open:() => this.openDialog({kind:"source", id:s.entity_id}), key:s.entity_id})),
      ...other.filter(s => !["ok", "alarm"].includes(this.sourceState(s))).map(s => ({name:s.name || t[s.kind + "Unnamed"], room:s.area,
        state:this.sourceState(s), label:t[s.kind + "_" + s.state] || t.UNKNOWN,
        open:() => this.openDialog({kind:"hazardSource", hazard:s.kind, id:s.key}), key:s.kind + "-" + s.key}))];
    if (problems.length) {
      const box = el("section", undefined, "attention-list");
      box.append(el("h2", t.needsAttention));
      for (const problem of problems) {
        const row = button("", problem.open, "attention-row");
        row.dataset.state = problem.state; row.dataset.sticky = "attention-" + problem.key;
        const copy = el("span");
        copy.append(el("strong", problem.name), el("small", problem.room || t.noRoom));
        row.append(icon(stateIcons[problem.state]), copy, this.stateChip(problem.state, problem.label), icon("chevron-right"));
        box.append(row);
      }
      parent.append(box);
    }
    const clearFilters = () => {
      for (const key of Object.keys(f)) f[key] = "";
      this.render();
      this.shadowRoot.querySelector('[name="device-name"]')?.focus();
    };
    const draw=()=> { summary.update(); results.replaceChildren(); const term = searchTerms(f.name); const rows=f.kind && f.kind !== "smoke" ? [] : data.sources.filter(s=>{
      const h=s.capability?.details?.maintenance, attention=this.needsCare(s);
      return (!f.floor || (s.floor?.id || "none") === f.floor) && matchesTerms(term,s.name,s.area_name,s.floor?.name,s.entity_id,s.model,s.manufacturer,t.smokeKind) && (!f.room || (s.area_id || "none")===f.room) && (!f.group || s.groups.includes(f.group)) && (!f.provider || (s.capability?.origin === "zigbee2mqtt" ? "mqtt" : s.capability?.origin || "unknown_origin")===f.provider) && (!f.status || (f.status==="unusable" ? ["UNREACHABLE","MISSING"].includes(s.status) : s.status===f.status)) && (!f.maintenance || (f.maintenance==="attention" ? attention : h?.fault==null && h?.battery_low==null && h?.battery_percent==null));
    });
      const filtered = other.filter(s => {
        if ((f.kind && f.kind !== s.kind) || (f.group && !s.groups?.includes(f.group)) || f.maintenance) return false;
        const status = {on:s.kind + "_on", off:s.kind + "_off", unavailable:"unusable", missing:"unusable", unknown:"UNKNOWN"}[s.state];
        return (!f.floor || (s.floor?.id || "none") === f.floor) && matchesTerms(term,s.name,s.area,s.floor?.name,s.key,s.entity_id,s.model,s.manufacturer,t[s.kind+"Title"])
          && (!f.room || (s.area_id || "none") === f.room)
          && (!f.provider || (s.provider || "unknown_origin") === f.provider)
          && (!f.status || status === f.status);
      });
      const shown = new Set([...rows.map(s => s.device_id || s.entity_id), ...filtered.map(s => s.device_id || s.key)]).size;
      // The unfiltered total is already in the reporting summary above the list.
      summary.row.hidden = !Object.values(f).some(Boolean);
      count.textContent = t.detectorMatches.replace("{shown}", shown).replace("{total}", total);
      if (rows.length || filtered.length) this.groupedSources(results, rows, filtered, f.by);
      else {
        const empty = el("div", undefined, "notice");
        empty.append(el("p", t.noFilterResults));
        results.append(empty);
      }
    };
    const field=(label,key,choices,emptyLabel)=>this.filterField(bar,label,`device-${key}`,f[key],choices,value=>{ f[key]=value; draw(); },emptyLabel);
    const rooms = new Map(data.rooms.map(r => [r.id || "none", r.name || t.noRoom]));
    for (const s of other) rooms.set(s.area_id || "none", s.area || t.noRoom);
    // Offer only the detector types this home has, so a water sensor never sits under a smoke choice.
    const smokeChoice = data.sources.length ? [["smoke",t.smokeKind]] : [];
    field(t.findDetector,"name");
    field(t.detectorKind,"kind",[...smokeChoice,...Object.keys(hazardKeys).filter(k => hazardData(data,k)?.sources.length).map(k => [k,t[k+"Title"]])]);
    field(t.groupBy,"by",[["floor",t.byFloor],["room",t.byRoom],["kind",t.byKind]],t.noGrouping);
    const floors = new Map([...data.sources, ...other].map(s => [s.floor?.id || "none", s.floor?.name || t.unassignedFloor]));
    field(t.floor,"floor",[...floors]);
    field(t.room,"room",[...rooms]);
    field(t.groups,"group",[...data.groups, ...(data.hazard_groups || [])].map(g=>[g.id,g.name]));
    const providers = new Map([["mqtt", t.zigbee2mqtt], ["zha", t.zha], ["matter", t.matter], ["zwave_js", t.zwave_js]]);
    if (data.sources.some(s => s.capability?.origin === "alarmmesh")) providers.set("alarmmesh", t.alarmmesh);
    for (const {provider} of other) {
      if (provider && !providers.has(provider)) providers.set(provider, t[provider] || provider);
    }
    providers.set("unknown_origin", t.unknown_origin);
    field(t.provider,"provider",[...providers]);
    field(t.state,"status",[...(data.sources.length ? [["SMOKE_REPORTED",t.SMOKE_REPORTED]] : []),...Object.keys(hazardKeys).filter(k => hazardData(data, k)?.sources.length).flatMap(k => ["on","off"].map(v => [k + "_" + v,v === "off" ? t[k + "Quiet"] : t[k + "_" + v]])),["unusable",t.unavailable],["UNKNOWN",t.UNKNOWN]]); field(t.maintenance,"maintenance",[["attention",t.attention],["unknown",t.missingInformation]]);
    const filters = el("details", undefined, "more-filters");
    filters.open = Object.entries(f).some(([key, value]) => key !== "name" && key !== "kind" && key !== "by" && value);
    filters.append(el("summary", t.moreFilters));
    for (const field of [...bar.children].slice(3)) filters.append(field);
    const summary = this.filterSummary(count, f, clearFilters, "device", filters);
    bar.append(filters); parent.append(bar,summary.row,results); draw();
  }
  renderReminders(parent) {
    const t=this.t, {items,error}=this.data.reminders;
    const warning=error || items.some(item=>item.attention || ["failed","outcome_unknown","startup_suppressed"].includes(item.status));
    const count=items.filter(item=>item.enabled).length;
    const value=warning ? t.needsAttention : count ? t.careActive.replace("{count}",count) : items.length ? t.disabled : t.careNotSet;
    const section=careSetting("reminder-list","care-reminders","calendar-clock",t.careReminders,value,!!warning);
    if(error) section.append(el("p",t[error] || t.error,"warning-text"));
    if(warning) section.open=true;
    const list=el("div",undefined,"care-options");
    const option=(id,name,item)=>{
      const row=button("",()=>this.openDialog({kind:"reminder",id}),"care-option");
      row.dataset.sticky="care-reminder-"+id;
      const copy=el("span");
      copy.append(el("strong",name || id));
      if(item) {
        copy.append(el("small",[item.enabled ? t.enabled : t.disabled,item.date,t["reminder_"+item.status] || t.guide_unknown].join(" · ")));
        if(item.attention) copy.append(el("small",t[item.attention] || t.guide_unknown,"warning-text"));
      }
      row.append(copy,icon(item ? "chevron-right" : "plus"));
      list.append(row);
    };
    for(const item of items) option(item.source,this.sourceName(item.source),item);
    const assigned=new Set(items.map(item=>item.source));
    const remaining=this.data.sources.filter(s=>!assigned.has(s.entity_id));
    if(remaining.length) list.append(el("h3",t.configureReminder));
    for(const s of remaining) option(s.entity_id,s.name);
    if(!list.childElementCount) list.append(el("p",t.careNoSmoke));
    section.append(list,el("small",t.reminderNote));
    parent.append(section);
  }
  renderMaintenance(parent) {
    const t = this.t, data = this.data;
    const unavailable = data.sources.filter(source => source.identity_changed || ["MISSING", "UNREACHABLE", "UNKNOWN"].includes(source.status));
    for (const source of unavailable) {
      const issue = el("section", undefined, "notice maintenance-priority");
      const replacement = source.identity_changed || source.status === "MISSING";
      issue.append(el("h2", source.name), el("p", source.area_name || t.noRoom), el("p", t[source.identity_changed ? "recovery_changed" : source.status === "MISSING" ? "recovery_missing" : source.status === "UNREACHABLE" ? "recovery_temporary" : "UNKNOWN"]));
      issue.append(button(replacement ? t.recoverSource : t.inspectDetector, () => this.openDialog({kind:replacement ? "recovery" : "source", id:source.entity_id}), "button primary"));
      parent.append(issue);
    }
    if (!this.hasLiveAlarm(data)) parent.append(this.homeCheckButton());
    const tools=el("div",undefined,"care-tools");
    if(data.valve_diagnostics?.length) this.valveGuide(tools);
    const limits = el("details",undefined,"maintenance-limits");
    limits.append(el("summary",t.aboutInformation),el("p",t.maintenanceSummary),el("p",t.maintenanceNote));
    if (data.maintenance) {
      const setting=data.maintenance;
      const section=careSetting("maintenance-delivery","care-phone","bell-outline",t.carePhone,
        setting.error ? t.needsAttention : t[setting.settings.enabled ? "enabled" : "disabled"],!!setting.error);
      section.append(button(t.configureMaintenance, () => this.openDialog({kind:"maintenance"})));
      if (data.maintenance.error) section.append(el("p", t[data.maintenance.error] || t.error, "warning-text"));
      const say=this._hass.language?.startsWith("nl")?(nl,en)=>nl:(nl,en)=>en;
      const cfg=setting.settings, agenda=el("div",undefined,"care-agenda");
      if(cfg.enabled && cfg.weekly)agenda.append(el("p",say("Weekoverzicht · maandag om 9 uur","Weekly summary · Mondays at 9 am")));
      if(cfg.enabled && (cfg.unavailable||cfg.other_outage||cfg.phone_missing)) agenda.append(el("p",t.maintenanceDelay+" · "+cfg.delay+" "+t.minutes));
      if(setting.missing_routes?.length)agenda.append(el("p",say("Ontbrekende telefoonroutes","Missing phone routes")+" · "+setting.missing_routes.map(id=>id.replace(/^mobile_app_/,"")).join(", "),"warning-text"));
      if(cfg.enabled && !cfg.recipients.some(r=>r.enabled && !setting.missing_recipients.includes(r.service)))agenda.append(el("p",say("Er is geen onderhoudstelefoon beschikbaar.","No maintenance phone is available."),"warning-text"));
      for(const [id,day] of Object.entries(cfg.dates||{}).sort((a,b)=>a[1].localeCompare(b[1]))){
        const device=setting.devices?.[id], due=(Date.parse(day)-Date.parse(setting.today))/86400000;
        const label=device?.name||say("Niet meer geselecteerd","No longer selected");
        const status=due<0?say("Datum verstreken","Date passed"):say("Vervangen","Replace");
        const date=new Date(day).toLocaleDateString(this._hass.language,{timeZone:"UTC",day:"numeric",month:"short",year:"numeric"});
        agenda.append(el("p",[label,status,date].join(" · "),due<=30?"warning-text":""));
      }
      if(agenda.childElementCount)section.append(agenda);
      for(const {kind,label,receipts} of setting.notices||[]){
        const row=el("section",undefined,"maintenance-receipt");
        row.append(el("h3",[t["maintenance_"+kind],...(Array.isArray(label)?label:[label])].filter(Boolean).join(" · ")));
        for(const [phone,receipt] of Object.entries(receipts)) for(const [phase,status] of Object.entries(receipt))row.append(el("p",[phone.replace(/^mobile_app_/,""),phase==="recovery"?t.maintenanceRecoveryReceipt:null,t["delivery_"+status]||t.guide_unknown].filter(Boolean).join(" · ")));
        if(!Object.keys(receipts).length)row.append(el("p",this.hasLiveAlarm(data)?t.maintenance_smoke_priority:say("Nog geen verzendpoging.","No delivery attempt yet.")));
        section.append(row);
      }
      for (const issue of data.maintenance.issues) {
        const row = el("section", undefined, "maintenance-receipt");
        row.append(el("h3", `${issue.sources.map(id => data.sources.find(s => s.entity_id === id)?.name || id).join(", ")} · ${t['maintenance_' + issue.kind]}`), el("p", t[issue.reason] || t.guide_unknown));
        for (const [recipient, receipt] of Object.entries(issue.receipts)) for (const [phase, status] of Object.entries(receipt)) row.append(el("p", `${recipient.replace(/^mobile_app_/, "")} · ${t[phase === "problem" ? "maintenanceProblem" : "maintenanceRecoveryReceipt"]}: ${t['delivery_' + status] || t.guide_unknown}`));
        section.append(row);
      }
      section.append(el("small", t.maintenanceDeliveryNote)); tools.append(section);
    }
    const config = el("section", undefined, "notice configuration-issues");
    const heading=el("h2", t.configurationIssues);
    heading.prepend(icon("tune-variant"));
    config.append(heading);
    const issues = data.review?.issues;
    if (!issues) config.append(el("p", t.guide_unknown));
    else if (!issues.length) config.append(el("p", t.noConfigurationIssues));
    for (const issue of issues || []) {
      const name = data.sources.find(s => s.entity_id === issue.source)?.name || data.groups.find(g => g.id === issue.group)?.name || issue.target || issue.source || "AlarmMesh";
      const row = el("div", undefined, "check-item"); row.dataset.issue = issue.code;
      const open = button("", () => this.issueAction(issue), "check-open");
      const copy = el("span");
      copy.append(el("strong", name), el("small", t[issue.code] || t.error));
      open.setAttribute("aria-label", [t.reviewAssignment, name, t[issue.code] || t.error].join(" · "));
      open.append(icon("information-outline"), copy, icon("chevron-right"));
      row.append(open);
      config.append(row);
    }
    if (issues?.length) parent.append(config);
    if(data.reminders) this.renderReminders(tools);
    if(tools.childElementCount) parent.append(tools);
    const devices=el("div",undefined,"maintenance-devices");
    const sources=[...data.sources,...otherSources(data)];
    if(sources.length) {
      const title=this.section(t.deviceReports);
      title.classList.add("care-heading");
      title.querySelector("h2").append(el("span",String(sources.length),"care-count"));
      parent.append(title,devices);
    }
    const rank=s=>this.sourceState(s)==="alarm" ? 0 : this.sourceState(s)!=="ok" ? 1 : this.needsCare(s) ? 2 : 3;
    for(const source of sources.sort((a,b)=>rank(a)-rank(b))) {
      const kind=source.kind || "smoke", smoke=kind==="smoke", state=this.sourceState(source);
      const summary=smoke ? el("summary") : button("",()=>this.openDialog({
        kind:"hazardSource",hazard:kind,id:source.key
      }),"care-reading");
      summary.classList.add("care-row");
      summary.dataset.sticky="care-"+(smoke ? source.entity_id : kind+"-"+source.key);
      summary.dataset.kind=kind;
      summary.dataset.state=state;
      const info=el("span",undefined,"care-info");
      const name=source.name || (smoke ? source.entity_id : t[kind+"Unnamed"]);
      const location=el("span",source.area_name || source.area || t.noRoom,"care-location");
      if(!smoke && state!=="ok") location.append(" · "+t[kind+"Title"]);
      const reading=source.identity_changed ? t.source_identity_changed :
        smoke ? t[source.status] || t.UNKNOWN : this.readingLabel(source);
      const meta=el("span",undefined,"care-meta");
      const status=el("span",reading,"care-status");
      status.prepend(icon(stateIcons[state]));
      meta.append(location,status);
      info.append(el("strong",name),meta);
      summary.append(icon(kindIcons[kind]),info);
      if(!smoke) {
        const label=t[kind+"Title"] || "";
        summary.setAttribute("aria-label",[name,location.textContent,state==="ok" && label,reading].filter(Boolean).join(" · "));
        if(state!=="ok") summary.classList.add("care-needed");
        summary.append(icon("chevron-right"));
        devices.append(summary);
        continue;
      }
      const card = el("details", undefined, "notice maintenance-device");
      card.dataset.source = source.entity_id;
      const {health,percent,low,symbol}=batteryReading(source);
      const record = source.identity_changed ? null : source.selftest?.record;
      if (record) info.append(el("small", t.lastTest + " · " + (t["test_" + record.status] || t.guide_unknown)));
      const battery=el("span",percent!=null ? percent+"%" : low ? t.batteryLowShort : t.batteryUnknown,"battery-summary");
      card.dataset.state=state;
      if(percent!=null) {
        battery.setAttribute("role","img");
        battery.setAttribute("aria-label",t.battery+" "+percent+"%");
      }
      battery.prepend(icon(symbol));
      if(low) battery.classList.add("warning-text");
      if(this.needsCare(source) || state!=="ok") card.classList.add("care-needed");
      const warnings=[health?.fault && t.faultReported,health?.end_of_service && t.matter_expired,
        low && percent!=null && t.batteryLowShort].filter(Boolean);
      if(warnings.length) info.append(el("small",warnings.join(" · "),"warning-text"));
      summary.append(battery,icon("chevron-down"));
      card.append(summary);
      const table = el("dl");
      const field = (label, value, warn = false) => { table.append(el("dt", label), el("dd", value, warn ? "warning-text" : "")); };
      field(t.battery,percent==null ? t.guide_unknown : percent+"%",low);
      field(t.battery_low,low ? t.lowBatteryPresentation : health?.battery_low===false || percent!=null ? t.noLowBatteryReport : t.guide_unknown,low);
      if (health && "end_of_service" in health) field(t.end_of_service, health.end_of_service == null ? t.guide_unknown : t[health.end_of_service ? "matter_expired" : "matter_not_expired"], health.end_of_service === true);
      field(t.fault, health?.fault == null ? t.guide_unknown : health.fault ? t.faultReported : t.noFaultReport, health?.fault === true);
      field(t.sourceAvailability, t[source.status] || t.guide_unknown);
      field(t.controlAvailability, source.capability ? t[source.capability.reason] || t.guide_unknown : t.guide_unknown);
      card.append(table);
      const membership=data.groups.filter(g=>g.members.includes(source.entity_id)).map(g=>g.name);
      if(membership.length) card.append(el("p",membership.join(", ")));
      if(source.identity_changed || source.status==="MISSING") card.append(el("p",t[source.identity_changed ? "recovery_changed":"recovery_missing"]),button(t.recoverSource,()=>this.openDialog({kind:"recovery",id:source.entity_id})));
      else if(source.status==="UNREACHABLE") card.append(el("p",t.recovery_temporary));
      card.append(el("p", record ? `${t.lastTest}: ${this.formatTime(record.started)} · ${t['test_' + record.status] || t.guide_unknown}` : `${t.lastTest}: ${t.noTestRequest}`));
      if (record) card.append(el("small", t.deviceResultNote));
      card.append(button(t.inspectDetector, () => this.openDialog({kind: "source", id: source.entity_id})));
      devices.append(card);
    }
    if (!issues?.length) parent.append(config);
    parent.append(limits);
    if (!data.sources.length) parent.append(button(t.choose, () => this.choose()));
  }
};
