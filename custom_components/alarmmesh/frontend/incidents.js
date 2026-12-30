import { valveMeter } from "./review.js?v=0.2.0-beta.23";
import { activeReadings, hazardKeys, hazardIcons, hazardData, otherSources, el, icon, button } from "./ui.js?v=0.2.0-beta.23";
import { incidentDetail, smokeFloorRoute, detectorFloorRoute } from "./family.js?v=0.2.0-beta.23";

export const withIncidents = Base => class extends Base {
  reviewAction(target, operation, label, name, revision = this.data.followup.revision) {
    const t = this.t;
    const action = button(label, async () => {
      if (action.disabled) return;
      action.disabled = true;
      const host = action.parentElement;
      const failure = el("span", "", "warning-text review-failure");
      failure.setAttribute("role", "alert");
      host.querySelector(".review-failure")?.remove();
      try {
        if (!this.data) throw {code:"offline"};
        await this._hass.callWS({type:"alarmmesh/incident_review", target, operation, revision});
      } catch (error) {
        action.disabled = false;
        failure.textContent = t[error.code] || t.error;
        host.append(failure);
      }
    }, "button review-action");
    action.dataset.sticky = "review-" + target;
    action.setAttribute("aria-label", label + " · " + name);
    return action;
  }

  reviewSetting(card, group) {
    const t=this.t, follow=this.data.followup;
    if (!follow?.ready) return;
    const enabled=follow.groups.includes(group.id);
    const line=el("div", undefined, "group-extra review-setting");
    const toggle=this.reviewAction(group.id,enabled?"auto":"hold",t.reviewHold,group.name);
    toggle.setAttribute("role","switch");
    toggle.setAttribute("aria-checked",String(enabled));
    const track=el("span",undefined,"review-track");
    track.setAttribute("aria-hidden","true");
    toggle.prepend(track);
    const hint=el("small",t.reviewHint,"muted");
    hint.id="review-hint-"+group.id;
    toggle.setAttribute("aria-describedby",hint.id);
    line.append(toggle,hint);
    card.append(line);
  }

  reviewSummary(main, titleRow) {
    const follow=this.data?.followup, t=this.t;
    if (!follow) return;
    if (follow.error) {
      const problem=el("div", t[follow.ready?"review_error":"reviewLoadError"], "notice warning-text review-issue");
      if (follow.ready) problem.append(this.reviewAction("store","retry",t.reviewRetry,t.incidents));
      main.append(problem);
    }
    if (!titleRow) return;
    const pending=follow.items.filter(item=>item.ended);
    const waiting=follow.items.filter(item=>!item.ended && item.kind==="smoke" && item.value!=="SMOKE_REPORTED");
    if (!pending.length && !waiting.length) return;
    const bar=el("section",undefined,"review-strip");
    const first=waiting[0] || pending.sort((a,b)=>b.ended.localeCompare(a.ended))[0];
    const label=waiting.length?t.reviewMissing:t.reviewDone+" · "+pending.reduce((n,r)=>n+(r.count||1),0);
    const text=el("div");
    text.append(el("strong",label),el("span",first.name));
    const show=button(t.reviewOpen,()=>{this.linkedIncident=null;this.go("incidents");});
    show.dataset.sticky="review-pending";
    bar.append(icon(waiting.length?"help-circle-outline":"clipboard-check-outline"),text,show);
    if (this.hasLiveAlarm(this.data)) (main.querySelector(".status-board") || main).append(bar);
    else titleRow.after(bar);
  }

  reviewCard(parent,item) {
    const t=this.t, smoke=item.kind==="smoke", name=item.name;
    const box=el("section",undefined,"review-panel");
    box.dataset.review=item.id;
    const title=smoke?t.reviewSmoke:t[item.kind+"Title"];
    const top=el("div",undefined,"review-heading");
    const current=smoke?item.value==="SMOKE_REPORTED":item.value==="on";
    const text=el("div");
    if (item.ended) {
      box.classList.add("review-recovered");
      text.append(el("strong",t.reviewDone),el("p",title+" · "+name),
        el("small",t.reviewAfter+" · "+this.formatTime(item.ended)));
      if(this.data.followup.items.some(r=>!r.ended && r.source===item.source && r.kind===item.kind))
        text.append(el("p",t.reviewRepeat,"warning-text"));
      const label=item.count>1?t.reviewMany.replace("{count}",item.count):t.reviewClose;
      top.append(icon("clipboard-check-outline"),text,this.reviewAction(item.id,"close",label,name));
      box.append(top);
    } else {
      if (smoke) text.append(el("strong",title+" · "+name));
      text.append(el("p",!current?t.reviewMissing:item.kind==="water"?t.reviewDry:t.reviewClear),
        el("small",item.hold?t.reviewLater:t.reviewAuto));
      top.append(icon(current?"progress-clock":"help-circle-outline"),text);
      if (item.seen) {
        const seen=el("strong",t.reviewSeenAt+" · "+this.shortTime(item.seen),"review-seen");
        seen.tabIndex=-1;
        seen.dataset.sticky="review-"+item.id;
        seen.setAttribute("role","status");
        top.append(seen);
      }
      else top.append(this.reviewAction(item.id,"seen",t.reviewSeen,name));
      box.append(top);
      if (!item.seen) box.append(el("small",t.reviewNoEffect,"muted"));
      const details=el("details",undefined,"review-readings");
      const summary=el("summary",t.reviewInfo);
      summary.dataset.sticky="readings-"+item.id;
      details.append(summary);
      if(smoke) details.append(el("small",t.reviewStart+" · "+this.formatTime(item.started)));
      for (const reading of item.readings) {
        const line=el("div",undefined,"review-reading");
        const state=smoke?t[item.value]:t[item.kind+"_"+(item.readings.length>1 ? reading.state : item.value)];
        const link=button(t.reviewHA,()=>this.dispatchEvent(new CustomEvent("hass-more-info",{
          detail:{entityId:reading.entity_id},bubbles:true,composed:true
        })));
        link.dataset.sticky="ha-"+item.id+"-"+reading.entity_id;
        link.setAttribute("aria-label",t.reviewHA+" · "+reading.entity_id);
        line.append(el("strong",t.reviewNow+" · "+(state || t.guide_unknown)),el("span",reading.entity_id+" · "+reading.state),
          el("small",t.reviewChanged+" · "+(reading.changed?this.formatTime(reading.changed):t.guide_unknown)),link);
        details.append(line);
      }
      box.append(details);
    }
    parent.append(box);
  }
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
    const active = activeReadings(hazard);
    if (this.page === "incidents" || (!showSources && !active.length)) return;
    if (!hazard.sources.length && !active.length) return;
    const card = el("section", undefined, (active.length ? "hero alarm " : "notice ") + kind + "-status hazard-status");
    card.dataset.complete = String(hazard.sources.every(s => s.state === "off"));
    if (active.length) card.setAttribute("role", "alert");
    card.append(icon(hazardIcons[kind]));
    card.append(el("h2", t[kind + "Title"]));
    for (const row of active) {
      card.append(button(t[kind + "Open"] + " · " + (row.name || t[kind+"Unnamed"]), () => {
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
      for (const row of activeReadings(hazardData(data,kind)))
        add(row.id, [...new Set([this.t[kind + "_active"], row.name, row.area].filter(Boolean))].join(" · "));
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
  sinceStart(start,observed) {
    const ms=Date.parse(observed)-Date.parse(start);
    if(!Number.isFinite(ms) || ms<0)return "";
    const s=Math.floor(ms/1000);
    return "+"+(s<60?s+" s":Math.floor(s/60)+" min "+s%60+" s");
  }
  evidenceState(result) {
    if(["feedback_linked","feedback_late_matched","valve_confirmed","valve_already_closed"].includes(result))return "confirmed";
    if(["sent","sent_no_auto_stop","valve_sent","stop_sent"].includes(result))return "sent";
    if(result==="accepted")return "accepted";
    return /failed|blocked/.test(result)?"failed":"unknown";
  }
  routeEvidence(parent,title,start,rows,known=true,timeline=[]) {
    const say=this._hass.language?.startsWith("nl")?(a,b)=>a:(a,b)=>b;
    const box=el("details",undefined,"review19 evidence19");
    const heading=say("Bij alarm · verwacht en vastgelegd","On alarm · expected and recorded");
    box.append(el("summary",heading));
    const labels={phone:say("Telefoon","Phone"),siren:say("Sirene","Siren"),valve:say("Waterkraan","Water valve"),script:"Script"};
    const lines=[title,start?this.formatTime(start):say("Tijd onbekend","Time unknown"),heading];
    const anon=[heading];
    if(!known || !rows.length){
      const hint=!known?say("De oorspronkelijke route is niet volledig bewaard.","The original route was not fully retained."):say("Geen automatische doelen vastgelegd.","No automatic targets recorded.");
      box.append(el("p",hint));lines.push(hint);anon.push(hint);
    }
    for(const [role,id,results] of rows){
      const item=el("div",undefined,"daily19");
      const status=results.filter(Boolean).join(" → ")||say("Geen bewijs bewaard","No retained evidence");
      item.append(el("strong",labels[role]+" · "+id),el("span",status));
      box.append(item);lines.push([labels[role],id,status].join(" · "));anon.push(labels[role]+" · "+status);
    }
    const note=say("Aanvaard door Home Assistant is geen bewijs van ontvangst of fysieke werking.","Acceptance by Home Assistant does not confirm delivery or physical operation.");
    if(timeline.length)lines.push("",say("Tijdlijn","Timeline"),...timeline.map(e=>[e.delta,e.label].filter(Boolean).join(" · ")));
    box.append(el("small",note));
    box.append(button(say("Privérapport downloaden","Download private report"),()=>{
      const url=URL.createObjectURL(new Blob([[...lines,note].join("\n")],{type:"text/plain;charset=utf-8"}));
      const link=document.createElement("a");link.href=url;link.download="AlarmMesh-incident.txt";link.click();
      setTimeout(()=>URL.revokeObjectURL(url),2000);
    },"button"));
    this.copyReport(box,say("Anonieme vergelijking kopiëren","Copy anonymous comparison"),()=>[...anon,note].join("\n"));
    parent.append(box);
  }
  incidentCopy(parent,type,entries) {
    const say=this._hass.language?.startsWith("nl")?(a,b)=>a:(a,b)=>b;
    // Only translated vocabulary and elapsed times, no free text, identifiers or absolute dates.
    this.copyReport(parent,say("Anonieme tijdlijn kopiëren","Copy anonymous timeline"),()=>[
      "AlarmMesh · "+type,
      ...entries.map(e=>[e.delta || say("Tijd onbekend","Time unknown"),e.label].join(" · ")),
      say("Alleen bewaarde gebeurtenissen. Ontvangst en fysieke werking niet geverifieerd.",
        "Retained events only. Delivery and physical operation unverified.")
    ].join("\n"));
  }
  smokeHistory(parent,start,events) {
    const t=this.t, list=el("ol"), trail=el("section",undefined,"event-trail"), report=[];
    for(const event of events.toReversed().sort((a,b)=>Date.parse(a.observed_at)-Date.parse(b.observed_at))) {
      const label=[this.activityKind(event.kind),this.activityResult(event)].filter(Boolean).join(" · ");
      const name=event.source?this.sourceName(event.source):event.target;
      const delta=this.sinceStart(start,event.observed_at);
      const li=el("li");li.dataset.evidence=this.evidenceState(event.result);
      li.append(el("strong",label),el("small",[name,this.formatTime(event.observed_at),delta].filter(Boolean).join(" · ")));
      list.append(li);report.push({delta,label});
    }
    const origins=events.filter(e=>["incident_origin","source","startup_smoke"].includes(e.kind)&&e.result==="SMOKE_REPORTED");
    const expected=new Map(origins.flatMap(e=>(e.expected||[]).map(item=>[JSON.stringify(item),item])));
    const matches=events.filter(e=>e.phase!=="recovery");
    const rows=[...expected.values()].map(([role,target,group])=>{
      const evidence=matches.filter(e=>e.target===target && (role==="phone"?e.kind==="notification":role==="script"?e.kind==="script"&&e.groups.includes(group):e.kind.startsWith("sounder")));
      return [role,target,evidence.toReversed().map(e=>this.activityResult(e))];
    });

    if(!report.length)return;
    trail.append(list,el("small",t.incidentEvidenceLimit));
    this.incidentCopy(trail,t.smokeKind,report);parent.append(trail);
    if(origins.length)this.routeEvidence(parent,t.smokeKind,start,rows,origins.every(e=>Array.isArray(e.expected)),report);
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
    const started = el("p", undefined, "incident-start");
    const startTime = el("time", this.shortTime(row.started,true));
    if (row.status === "active") startTime.append(this.elapsed(row.started));
    started.append(icon("clock-outline"),el("span",t.hazardOpened),startTime);
    const say=this._hass.language?.startsWith("nl")?(a,b)=>a:(a,b)=>b;
    const timeline=el("section",undefined,"event-trail");
    timeline.setAttribute("aria-label",t.incidentTimeline);
    const events=[], unstamped=[], now=[];
    const report=[];
    const step=(at,node,label)=>{
      const delta=this.sinceStart(row.started,at);
      if(delta && node!==started) node.append(el("small",delta,"elapsed-step"));
      report.push({at,delta,label});

      if(at && Number.isFinite(Date.parse(at))) events.push({at,node});
      else unstamped.push(node);
    };
    step(row.started,started,t.hazardOpened);
    const phones=Object.entries(row.phones || {});
    for(const [id,result] of phones) {
      const item=el("p",undefined,"phone-step");
      const label=result==="accepted"?say("Aanvaard door Home Assistant","Accepted by Home Assistant"):
        result==="skipped"?say("Overgeslagen","Skipped"):t["delivery_"+result] || t.guide_unknown;
      item.append(icon("cellphone"),el("span",this.routingPhoneName(id)+" · "+label));
      if(row.phone_times?.[id]) item.append(el("time",this.shortTime(row.phone_times[id],true)));
      item.dataset.evidence=this.evidenceState(result);
      step(row.phone_times?.[id],item,t.phoneRequest+" · "+label);
    }
    const recorded=Object.entries(row.phones||{}).map(([id,result])=>["phone",id,[this.activityResult({kind:"notification",category:"alarm",result})]]);
    const valves=row.valves || [];
    if(valves.length) timeline.classList.add("valve-progress");
    for(const valve of valves) {
      const {binding}=valve, name=this.valveLabel(binding);
      recorded.push(["valve",binding.target,valve.events.map(e=>t[e.result]||t.guide_unknown)]);
      const heading=el("h3",name);
      heading.prepend(icon("water-pump"));
      timeline.append(heading);
      if(name!==binding.target) timeline.append(el("small",binding.target));
      if(valve.incident && valve.incident!==row.id) timeline.append(el("p",t.valveShared));
      const latest=valve.events.at(-1)?.result;
      const waiting=latest==="valve_sent" && row.status==="active";
      const confirmed=["valve_already_closed","valve_confirmed"].includes(latest);
      const label=waiting ? say("Sluitopdracht verstuurd · wacht op de stand","Close request sent · waiting for position") :
        latest==="valve_sent" || !latest ? t.valve_unconfirmed : t[latest] || t.guide_unknown;
      // The line reports recorded events only. An unavailable or skipped
      // request never acquires an invented "sent" stage.
      const sent=valve.events.some(e=>e.result==="valve_sent");
      const progress=el("div",undefined,"valve-journey");
      progress.setAttribute("role","list");
      progress.setAttribute("aria-label",name);
      const point=(symbol,text,state)=>{
        const item=el("div");
        item.setAttribute("role","listitem");
        item.dataset.outcome=state;
        item.append(icon(symbol),el("small",text));
        progress.append(item);
      };
      point("water-alert",say("Lek gemeld","Leak reported"),"recorded");
      if(sent) point("send-outline",say("Opdracht verstuurd","Request sent"),"recorded");
      if(confirmed) point("check-circle-outline",latest==="valve_already_closed" ?
        say("Al dicht","Already closed"):say("Dicht gemeld","Reported closed"),"reported");
      else if(waiting) point("clock-outline",say("Wacht op stand","Awaiting position"),"waiting");
      else point("alert-outline",label,"uncertain");
      if(row.ended) point("water-off",t[kind+"_"+row.status]||t.guide_unknown,"recorded");
      timeline.append(progress);
      if(row.ended) timeline.append(el("small",say("Geen automatische heropening bij herstel.","No automatic reopening on recovery.")));
      // A present-day reading is separate from the last recorded event.
      const current=this.data.valve_choices?.find(v=>binding.identity && binding.position &&
        v.binding.target===binding.target && v.binding.identity===binding.identity && v.binding.position===binding.position);
      if(row.status==="active" && (!current || current.reported_state || current.position==null)) {
        const meter=valveMeter(this,binding,valve.events);
        meter.children[1].prepend(el("strong",name));
        now.push(meter);
      } else if(row.status==="active" && Number.isFinite(current?.position) && current.position>=0 && current.position<=100) {
        const reading=el("small",name+" · "+say("Huidige stand","Current position")+" "+current.position+"%","valve-percent");
        const gauge=el("meter");
        gauge.min=0; gauge.max=100; gauge.value=current.position;
        gauge.setAttribute("aria-label",reading.textContent);
        reading.append(gauge);
        now.push(reading);
      }
      for(const event of valve.events) {
        const status=el("p",undefined,"valve-step");
        const done=["valve_confirmed","valve_already_closed"].includes(event.result);
        const symbol=done?"check-circle-outline":event.result==="valve_sent"?"send-outline":"help-circle-outline";
        const label=(valves.length>1?name+" · ":"")+(t[event.result] || t.guide_unknown);
        status.append(icon(symbol),el("strong",label),el("time",this.shortTime(event.observed_at,true)));
        status.dataset.state=this.evidenceState(event.result);
        step(event.observed_at,status,t.groupValve+" · "+(t[event.result] || t.guide_unknown));
      }
    }
    if(kind==="heat" && row.sirens?.length) {
      const history=this.data.activity?.events || [];
      const requests=history.filter(e=>e.kind==="sounder_command" && e.result==="start_requested" &&
        e.origins?.includes(row.source) && e.correlation && row.sirens.some(b=>b.target===e.target) &&
        Date.parse(e.observed_at)>=Date.parse(row.started) && (!row.ended || Date.parse(e.observed_at)<=Date.parse(row.ended)));
      const sirens=new Map(row.sirens.map(b=>[b.target,[]]));
      for(const [target,results] of sirens)recorded.push(["siren",target,results]);
      for(const e of history)if(["sounder","sounder_command","sounder_feedback"].includes(e.kind) &&
        requests.some(r=>r.correlation===e.correlation && r.source===e.source && r.target===e.target)) {
        sirens.get(e.target)?.unshift(this.activityResult(e));
        const label=t.groupSirens+" · "+this.activityResult(e);
        const status=el("p",undefined,"siren-step");status.dataset.state=this.evidenceState(e.result);
        status.append(icon("bullhorn-outline"),el("span",this.sourceName(e.source)+" · "+label),el("time",this.shortTime(e.observed_at,true)));
        step(e.observed_at,status,label);
      }
    }
    if(row.ended) {
      const finish=el("p",undefined,"incident-end");
      const label=t[kind+"_"+row.status];
      finish.append(icon("clock-outline"),el("span",label),el("time",this.formatTime(row.ended)));
      step(row.ended,finish,label);
    }
    const list=el("ol");
    for(const {node} of events.sort((a,b)=>Date.parse(a.at)-Date.parse(b.at))) {
      const li=el("li");li.append(node);list.append(li);
    }
    timeline.append(list,...unstamped,...now);
    if(phones.length) timeline.append(el("small",say("Een aanvaarde opdracht bewijst geen ontvangst op de telefoon.","Acceptance does not confirm delivery to the phone.")));
    if(row.status==="active") timeline.append(el("small",say("Nog geen herstel gemeld","No recovery reported yet")));

    this.incidentCopy(timeline,t[kind+"Title"],report.sort((a,b)=>(Date.parse(a.at)||Infinity)-(Date.parse(b.at)||Infinity)));
    this.routeEvidence(timeline,t[kind+"Title"],row.started,recorded,true,report);
    card.append(timeline);
    const follow=this.data.followup?.items.find(i=>i.id===row.id);
    if(follow && (!follow.ended || this.linkedIncident===row.id)) this.reviewCard(card,follow);
    const source = hazardData(this.data, kind).sources.find(s => s.key === row.source);
    if (source?.floor?.name) {
      const area = this.linkedIncident === row.id && row.area && row.area !== row.name && card.querySelector("p");
      if (area) area.append(" · " + source.floor.name);
      else timeline.before(el("p", source.floor.name, "incident-floor"));
    }
    if (!follow && source && source.state !== "on" && row.status === "active") card.append(el("p", t[kind + "_" + source.state]));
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
        if (row.status === "active" || this.data.followup?.items.some(item=>item.id===row.id && item.ended)) continue;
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
    if (!entries.length && this.data.followup?.items.some(i=>i.ended)) return;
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
    const reviews=data.followup?.items || [];
    for(const item of reviews.filter(i=>i.kind==="smoke" && !i.ended)) this.reviewCard(parent,item);
    for (const group of data.groups) this.renderGroupStop(parent, group, true);
    for (const kind of Object.keys(hazardKeys)) {
      for (const row of hazardData(data, kind)?.incidents || []) {
        if (row.status === "active") this.renderDetectorIncident(parent, row, kind);
      }
    }
    const pendingParent=this.hasLiveAlarm(data)?side:parent;
    for(const item of reviews.filter(i=>i.ended).sort((a,b)=>b.ended.localeCompare(a.ended))) {
      this.reviewCard(pendingParent,item);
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
    const events=[...(data.activity?.events || [])].filter(r=>r.category==='alarm').map(r=>this.activityEvent(r))
      .sort((a,b)=>Date.parse(b.observed_at)-Date.parse(a.observed_at));
    const list=el('ol');
    for(const event of events){const item=el('li');item.append(el('time',this.formatTime(event.observed_at)),el('p',`${this.activityKind(event.kind) || t.guide_unknown}: ${this.activityResult(event)}`));if(event.source)item.append(el('p',this.sourceName(event.source)));if(event.target)item.append(el('p',data.automation?.recipients.find(r=>r.service===event.target)?.name || data.automation?.scripts.find(r=>r.entity_id===event.target)?.name || event.target.replace(/^mobile_app_/,'')));const technical=el('details');technical.append(el('summary',t.technicalDetails),el('p',event.correlation || t.guide_unknown));item.append(technical);list.append(item);}
    if(data.activity?.incomplete)timeline.append(el('p',t.activityIncomplete));timeline.append(list);
    if (events.length || data.activity?.incomplete) tools.append(timeline);
    const reporting = data.sources.filter(s => s.status === "SMOKE_REPORTED");
    if (reporting.length) {
      this.sourceList(parent, reporting);
      const ids=new Set(liveEpisode?[liveEpisode.id]:reporting.map(s=>data.activity?.source_incidents?.[s.entity_id]).filter(Boolean));
      for(const id of ids){
        const label=liveEpisode?t.smokeKind:this.sourceName(reporting.find(s=>data.activity.source_incidents[s.entity_id]===id)?.entity_id);
        parent.append(button(label+" · "+(this._hass.language?.startsWith("nl")?"Incidentrapport":"Incident report"),()=>{this.linkedIncident=id;this.go("incidents");},"button"));
      }
    }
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
