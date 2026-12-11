import { hazardKeys, hazardIcons, hazardData, otherSources, el, icon, button } from "./ui.js?v=beta26";
import { incidentDetail, smokeFloorRoute, detectorFloorRoute } from "./family.js?v=beta26";

export const withIncidents = Base => class extends Base {
  valveLabel(binding) {
    // A replacement may reuse an entity ID. Never attribute old events to a new device.
    const match = binding.identity && this.data.valve_choices?.find(v =>
      v.binding.target === binding.target && v.binding.identity === binding.identity);
    return match && [...new Set([match.name,match.area].filter(Boolean))].join(" · ") || binding.target;
  }
  renderHazard(parent, kind) {
    if (!parent) return;
    parent.querySelector("." + kind + "-status")?.remove();
    parent.querySelector("." + kind + "-storage")?.remove();
    const hazard = hazardData(this.data, kind);
    if (!hazard) return;
    const t = this.t;
    const heading = parent.querySelector("h1");
    if (hazard.storage_error && (this.page !== "incidents" || this.linkedIncident)) heading.after(el("p", t[kind + "StoredError"], "notice warning-text " + kind + "-storage"));
    const showSources = this.page === "overview";
    const active = hazard.incidents.filter(row => row.status === "active");
    if (this.page === "incidents" || (!showSources && !active.length)) return;
    if (!hazard.sources.length && !active.length) return;
    const card = el("section", undefined, (active.length ? "hero alarm " : "notice ") + kind + "-status hazard-status");
    card.dataset.complete = String(hazard.sources.every(s => s.state === "off"));
    if (active.length) card.setAttribute("role", "alert");
    card.append(icon(hazardIcons[kind]));
    card.append(el("h2", t[kind + "Title"]));
    for (const row of active) {
      card.append(button(t[kind + "Open"] + " · " + row.name, () => {
        this.linkedIncident = row.id;
        this.go("incidents");
      }));
    }
    if (showSources) {
      const other = active.length && hazard.sources.length > 2 ? el("details") : null;
      if (other) other.append(el("summary", t.devices));
      for (const source of hazard.sources) {
        const owner = source.state === "off" && other ? other : card;
        const label = [source.name || t[kind + "Unnamed"], source.area === source.name ? null : source.area,
          this.readingLabel({...source, kind})].filter(Boolean).join(" · ");
        if (!["on", "off"].includes(source.state)) {
          owner.append(button(label, () => this.openDialog({kind:"hazardSource", hazard:kind, id:source.key}), "button source-problem"));
        } else owner.append(el("p", label));
      }
      if (other && other.children.length > 1) card.append(other);
    }
    if (showSources && !active.length && hazard.incidents.length) {
      card.append(button(t[kind + "History"], () => { this.linkedIncident = null; this.go("incidents"); }));
    }
    const smoke = parent.querySelector(".page-smoke");
    let after = smoke || heading;
    if (!active.length) {
      const higherPriority = card.dataset.complete === "true"
        ? ".hazard-status[role=alert], .hazard-status[data-complete=false]"
        : ".hazard-status[role=alert]";
      after = [...parent.querySelectorAll(higherPriority)].at(-1) || after;
    }
    after.after(card);
  }

  otherIncidents() {
    const data = this.data, notice = el("section", undefined, "notice other-incidents");
    const routes = new Map();
    const add = (id, label) => {
      if (id === this.linkedIncident) return;
      if (!routes.has(id)) routes.set(id, new Set());
      routes.get(id).add(label);
    };
    for (const source of data.sources.filter(s => s.status === "SMOKE_REPORTED")) {
      const episode = data.automation?.episodes?.find(e => e.phase === "start" &&
        e.group_id === "notifications" && e.origins.includes(source.entity_id));
      const correlation = data.activity?.source_incidents?.[source.entity_id];
      const id = episode?.id || correlation || null;
      if (this.linkedIncident !== correlation)
        add(id, this.t.SMOKE_REPORTED + " · " + this.sourceName(source.entity_id));
    }
    for (const kind of Object.keys(hazardKeys)) {
      for (const row of hazardData(data, kind)?.incidents || []) {
        if (row.status === "active") add(row.id, [...new Set([this.t[kind + "_active"], row.name, row.area].filter(Boolean))].join(" · "));
      }
    }
    if (!routes.size) return null;
    notice.append(el("h3", this.t.otherActiveIncidents));
    for (const [id, labels] of routes) {
      const link = el("a");
      link.append(this.stateChip("alarm"), el("span", [...labels].join(", ")), icon("chevron-right"));
      link.href = id ? "/alarmmesh?incident=" + encodeURIComponent(id) : "/alarmmesh?view=incidents";
      link.dataset.sticky = "other-incident-" + (id || "current");
      link.addEventListener("click", event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button > 0) return;
        event.preventDefault();
        this.linkedIncident = id;
        this.go("incidents");
      });
      notice.append(link);
    }
    return notice;
  }
  renderDetectorIncident(parent, row, kind, other = null) {
    const t = this.t;
    const card = el("section", undefined, "notice " + kind + "-incident");
    if (this.linkedIncident === row.id) {
      card.dataset.state = row.status === "active" ? "alarm" : row.status === "cleared" ? "recovered" : "unknown";
      card.append(this.stateChip(card.dataset.state), el("h2", t[kind + "_" + row.status]));
      if (row.area && row.area !== row.name) card.append(el("p", row.area));
    } else {
      card.append(el("h2", t[kind + "Title"]),el("h3", [...new Set([row.name,row.area].filter(Boolean))].join(" · ")),el("p",t[kind + "_" + row.status]));
    }
    const started = el("p", t.hazardOpened + " · " + this.shortTime(row.started), "incident-start");
    if (row.status === "active") started.append(this.elapsed(row.started));
    card.append(started);
    for (const valve of row.valves || []) {
      if (valve.incident && valve.incident !== row.id) card.append(el("p", t.valveShared));
      const log = el("div", undefined, "valve-progress");
      const name = this.valveLabel(valve.binding);
      const heading = el("h3", name);
      heading.prepend(icon("water-pump"));
      log.append(heading);
      if (name !== valve.binding.target) log.append(el("small", valve.binding.target));
      for (const event of valve.events) {
        const status = el("p", undefined, "valve-step");
        const done = ["valve_confirmed","valve_already_closed"].includes(event.result);
        status.dataset.state = done ? "confirmed" : event.result === "valve_sent" ? "sent" : "warning";
        const symbol = done ? "check-circle-outline" : event.result === "valve_sent" ? "send-outline" :
          event.result === "valve_failed" ? "alert-outline" : "help-circle-outline";
        status.append(icon(symbol), el("strong", t[event.result] || t.guide_unknown), el("time", this.shortTime(event.observed_at)));
        log.append(status);
      }
      card.append(log);
    }
    if (row.ended) card.append(el("p", t[kind + "_" + row.status] + " · " + this.formatTime(row.ended)));
    const source = hazardData(this.data, kind).sources.find(s => s.key === row.source);
    if (source?.floor?.name) {
      const area = this.linkedIncident === row.id && row.area && row.area !== row.name && card.querySelector("p");
      if (area) area.append(" · " + source.floor.name);
      else started.before(el("p", source.floor.name, "incident-floor"));
    }
    if (source && source.state !== "on" && row.status === "active") card.append(el("p", t[kind + "_" + source.state]));
    if (other) card.append(other);
    // A linked incident shows its route as a block of its own, so a second incident can follow the alarm directly.
    parent.append(card);
    detectorFloorRoute(this, this.linkedIncident === row.id ? parent : card, source, row, kind);
  }
  incidentStatus() {
    const data = this.data, t = this.t;
    const {total, usable} = this.detectorReadings(data);
    const alarms = this.liveAlarmLabels();
    const warnings = data.sources.filter(s => s.identity_changed || !["NO_SMOKE_REPORTED","SMOKE_REPORTED"].includes(s.status))
      .map(s => this.sourceName(s.entity_id) + " · " + (t[s.identity_changed ? "recovery_changed" : s.status] || t.UNKNOWN));
    for (const s of otherSources(data).filter(s => !["off","on"].includes(s.state))) {
      warnings.push([s.name || t[s.kind + "Unnamed"], s.area, t[s.kind + "_" + s.state] || t.UNKNOWN].filter(Boolean).join(" · "));
    }
    for (const kind of Object.keys(hazardKeys)) {
      if (hazardData(data, kind)?.storage_error) warnings.push(t[kind + "StoredError"]);
    }
    const pending = data.incident?.active_sources?.length > 0 || data.automation?.episodes?.some(e => e.phase === "start");
    const incomplete = !total || warnings.length || usable < total || (data.sources.length &&
      (data.result.smoke !== "NO_SMOKE_REPORTED" || data.result.availability !== "COMPLETE"));
    const state = alarms.length ? "alarm" : pending || incomplete ? "attention" : "quiet";
    let title = {alarm:t.activeAlarms, attention:t.checkReadings, quiet:t.noActiveAlarm}[state];
    if (!alarms.length && pending) title = t.waitingClear;
    else if (!alarms.length && !total) title = t.NOT_CONFIGURED;
    const section = el("section", undefined, "incident-summary");
    section.dataset.state = state;
    section.setAttribute("aria-labelledby","incident-state-title");
    const states = [...data.sources, ...otherSources(data)].map(s => this.sourceState(s));
    const tone = state === "alarm" ? "alarm" : state === "quiet" ? "ok" : states.includes("fault") ? "fault" : "unknown";
    const heading = el("div", undefined, "incident-summary-head");
    const headingText = el("h2", title);
    headingText.id = "incident-state-title";
    heading.append(this.stateChip(tone), headingText);
    if (total) heading.append(el("small", t.readingsCount.replace("{usable}", usable).replace("{total}", total)));
    section.append(heading);
    for (const message of alarms) section.append(el("p", message, "incident-signal"));
    for (const warning of warnings) section.append(el("p", warning, "incident-warning"));
    return section;
  }
  incidentArchive(parent) {
    const t = this.t, entries = [];
    for (const kind of Object.keys(hazardKeys)) {
      for (const row of hazardData(this.data, kind)?.incidents || []) {
        if (row.status === "active") continue;
        entries.push({id:row.id, symbol:hazardIcons[kind], kind:t[kind + "Title"],
          location:[...new Set([row.name, row.area].filter(Boolean))].join(" · "),
          status:t[kind + "_" + row.status], time:row.ended || row.started, state:row.status === "cleared" ? "recovered" : "unknown"});
      }
    }
    const events = this.data.activity?.events || [];
    const origins = new Map(), cleared = new Map();
    for (const episode of this.data.automation?.episodes || []) {
      if (episode.group_id !== "notifications" || episode.phase !== "recovery") continue;
      cleared.set(episode.id, episode.updated);
      origins.set(episode.id, new Set(episode.origins.map(id => this.sourceName(id))));
    }
    for (const e of events) {
      if (e.kind === "incident_clear" && e.correlation) cleared.set(e.correlation, e.observed_at);
      if (e.kind !== "incident_origin" || !e.correlation || !e.source) continue;
      if (!origins.has(e.correlation)) origins.set(e.correlation, new Set());
      origins.get(e.correlation).add(this.sourceName(e.source));
    }
    for (const [id, time] of cleared) {
      entries.push({id, time, symbol:"smoke-detector", kind:t.smokeKind,
        location:[...(origins.get(id) || [])].join(", "), status:t.NO_SMOKE_REPORTED, state:"recovered"});
    }
    const archive = el("section", undefined, "incident-archive");
    archive.append(el("h2", t.pastIncidents));
    if (!entries.length) {
      archive.append(el("p", t.noArchived, "muted"));
    } else {
      entries.sort((a,b) => (Date.parse(b.time) || 0) - (Date.parse(a.time) || 0));
      const older = el("details", undefined, "incident-older");
      for (const [index, item] of entries.entries()) {
        const row = button("", () => { this.linkedIncident = item.id; this.go("incidents"); }, "archive-row");
        row.dataset.sticky = "archive-" + item.id;
        const label = el("span");
        label.append(el("strong", [item.kind, item.location].filter(Boolean).join(" · ")), this.stateChip(item.state, item.status));
        row.append(icon(item.symbol), label, el("time", this.formatTime(item.time)), icon("chevron-right"));
        (index < 3 ? archive : older).append(row);
      }
      if (entries.length > 3) {
        const toggle = el("summary", t.olderIncidents + " (" + (entries.length - 3) + ")");
        toggle.dataset.sticky = "incident-older";
        older.prepend(toggle);
        archive.append(older);
      }
    }
    parent.append(archive);
  }
  renderIncidents(parent) {
    const t = this.t, data = this.data;
    const other = this.linkedIncident ? this.otherIncidents() : null;
    // One incident keeps its own story in the main column; the other active incidents and the
    // history stay beside it on wide panels and follow it on narrow ones.
    let aside = null;
    if (this.linkedIncident) {
      const layout = el("div", undefined, "incident-layout linked-incident"), primary = el("div", undefined, "incident-primary");
      aside = el("div", undefined, "incident-side");
      if (other) aside.append(other);
      layout.append(primary, aside);
      parent.append(layout);
      parent = primary;
    }
    const kind = this.linkedIncident && Object.keys(hazardKeys).find(k => this.linkedIncident.startsWith(k + "-"));
    if (kind) {
      const row = hazardData(data, kind)?.incidents.find(r => r.id === this.linkedIncident);
      if (row) this.renderDetectorIncident(parent, row, kind);
      else parent.append(el("p", t[kind + "Missing"], "notice"));
      return;
    }
    if (this.returnSource && this.data.sources.some(s => s.entity_id === this.returnSource)) {
      const id = this.returnSource;
      parent.append(button(this.t.backToDetector + " · " + this.sourceName(id), () => {
        this.go("devices");
        this.openDialog({kind:"source", id});
      }, "button return-detector"));
    }
    if (this.linkedIncident) {
      incidentDetail(this, parent, this.linkedIncident);
      const history = parent.querySelector(":scope > .phone-incident-history");
      if (history) aside.append(history);
      aside.append(button(this.t.traceTitle, () => this.go("activity")));
      return;
    }
    // Wide panels keep the current incidents beside the archive and tools; narrow panels stack them.
    const layout = el("div", undefined, "incident-layout"), side = el("div", undefined, "incident-side");
    const page = parent;
    parent = el("div", undefined, "incident-primary");
    layout.append(parent, side); page.append(layout);
    parent.append(this.incidentStatus());
    for (const group of data.groups) this.renderGroupStop(parent, group, true);
    for (const kind of Object.keys(hazardKeys)) {
      for (const row of hazardData(data, kind)?.incidents || []) {
        if (row.status === "active") this.renderDetectorIncident(parent, row, kind);
      }
    }
    const tools = el("details", undefined, "incident-tools");
    const toolsLabel = el("summary", t.incidentTools);
    toolsLabel.dataset.sticky = "incident-tools";
    tools.append(toolsLabel);
    const liveEpisode = data.automation?.episodes?.find(e => e.group_id === "notifications" && e.phase === "start");
    smokeFloorRoute(this, parent, liveEpisode);
    tools.append(el("p",t.incidentNote,"muted"));
    this.renderSounderHistory(tools);
    const timeline=el('details',undefined,'incident-timeline');timeline.append(el('summary',t.incidentTimeline),el('p',t.incidentTimelineNote));
    const events=[...(data.activity?.events || [])].filter(r=>r.category==='alarm').map(r=>this.activityEvent(r));const list=el('ol');
    for(const event of events){const item=el('li');item.append(el('time',this.formatTime(event.observed_at)),el('p',`${this.activityKind(event.kind) || t.guide_unknown}: ${this.activityResult(event)}`));if(event.source)item.append(el('p',this.sourceName(event.source)));if(event.target)item.append(el('p',data.automation?.recipients.find(r=>r.service===event.target)?.name || data.automation?.scripts.find(r=>r.entity_id===event.target)?.name || event.target.replace(/^mobile_app_/,'')));const technical=el('details');technical.append(el('summary',t.technicalDetails),el('p',event.correlation || t.guide_unknown));item.append(technical);list.append(item);}
    if(data.activity?.incomplete)timeline.append(el('p',t.activityIncomplete));timeline.append(list);
    if (events.length || data.activity?.incomplete) tools.append(timeline);
    const reporting = data.sources.filter(s => s.status === "SMOKE_REPORTED");
    if (reporting.length) this.sourceList(parent, reporting);
    const active = data.incident?.active_sources || [];
    const pending = active.filter(id => data.sources.find(s => s.entity_id === id)?.status !== "SMOKE_REPORTED");
    if (pending.length) parent.append(el("p", `${t.incidentPending}: ${pending.map(id => data.sources.find(s => s.entity_id === id)?.name || id).join(", ")}`, "notice"));
    const groups = data.groups.filter(g => (g.origins || g.members).some(id => active.includes(id)));
    if (groups.length) { const section=el("section",undefined,"notice"); section.append(el("h2",t.groups)); for (const group of groups) section.append(button(group.name,()=>this.openDialog({kind:"group",id:group.id}))); parent.append(section); }
    for (const target of data.incident?.targets || []) {
      const row = el("section", undefined, "notice sounder-receipt");
      row.append(el("h3", this.sourceName(target.source, true)), el("p", this.sounderStatus(target)));
      if (target.origins?.length) row.append(el("p", `${t.recordedOrigins}: ${this.sirenOrigins(target)}`));
      row.append(el("small", t.commandNote)); parent.append(row);
    }
    const episodes = data.automation?.episodes || [];
    for (const episode of episodes) {
      const card = el("section", undefined, "notice incident-episode"); card.dataset.incident = episode.id;
      const group = data.groups.find(g => g.id === episode.group_id);
      card.append(el("h2", group?.name || t.notifications),el("p",t[episode.phase==='recovery'?'incidentClosed':'incidentStillOpen'],"episode-phase"));
      const flow = el("ol", undefined, "incident-flow");
      flow.append(el("li", `${t.incidentStarted}: ${this.formatTime(episode.started)}`));
      flow.append(el("li", `${t.recordedOrigins}: ${episode.origins.map(id => this.sourceName(id)).join(", ")}`));
      if (episode.phase !== "recovery") {
        const waiting = (episode.relevant || episode.origins).filter(id => data.sources.find(s => s.entity_id === id)?.status !== "NO_SMOKE_REPORTED");
        flow.append(el("li", waiting.length ? `${t.incidentPending}: ${waiting.map(id => this.sourceName(id)).join(", ")}` : t.recoveryNotRecorded));
      }
      card.append(flow);
      for (const receipt of Object.values(episode.receipts)) {
        const row = el("div", undefined, "execution-row");
        const name = data.automation?.scripts.find(s => s.entity_id === receipt.target)?.name || receipt.target.replace(/^mobile_app_/, "");
        row.append(icon(["failed", "blocked", "outcome_unknown"].includes(receipt.status) ? "alert-circle-outline" : receipt.status === "accepted" ? "email-check-outline" : "progress-clock"), el("span", `${t[receipt.kind === "script" ? "scriptRequest" : "phoneRequest"]} · ${name}: ${t['delivery_' + receipt.status] || t.guide_unknown} · ${t['phase_' + receipt.phase]}`));
        if (["failed", "blocked", "outcome_unknown"].includes(receipt.status)) row.append(el("small", receipt.kind === "script" ? t.script_changed : t.deliveryAdvice));
        card.append(row);
      }
      if (episode.phase === "recovery") flow.append(el("li", `${t.recoveryRecorded}: ${this.formatTime(episode.updated)}`));
      card.append(el("small", t.incidentEvidenceLimit, "muted"));
      (episode.phase === "recovery" ? tools : parent).append(card);
    }
    for (const row of data.automation?.manual_results || []) this.notificationReceipt(tools,row);
    if (data.phone_evidence?.requests?.length || data.phone_evidence?.error) this.phoneEvidenceList(tools);
    if (data.selftest) {
      const self = el("section", undefined, "notice selftest-result");
      self.append(el("h2", t.selfTests), el("p", `${data.sources.find(s => s.entity_id === data.selftest.source)?.name || data.selftest.source}: ${t['test_' + data.selftest.status]}`), el("p", t.deviceResultNote));
      tools.append(self);
    }
    this.incidentArchive(side);
    side.append(tools);
  }
};
