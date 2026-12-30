import { normalSearch, searchTerms, hazardKeys, hazardIcons, hazardData, otherSources, el, icon, button } from "./ui.js?v=0.2.0-beta.23";

import { trendButton } from "./climate-history.js?v=0.2.0-beta.23";

const PAGE_SIZE = 100;

// Compare opaque, per-record marks only. Device names, recipients, messages and
// script names never enter history. Existing records keep their count comparison.
function marks(panel,kind,id,seed) {
  const d=panel.data, smoke=kind==="smoke", settings=d.automation?.settings;
  const groups=(smoke?d.groups:d.hazard_groups||[]).filter(g=>(smoke||g.kind===kind)&&g.members.includes(id));
  const result=new Map();
  function mark(value) {
    let a=seed|0,b=(seed^0x9e3779b9)|0;
    for(const c of JSON.stringify(value)){
      a=Math.imul(a,31)+c.codePointAt(0)|0;
      b=Math.imul(b^c.codePointAt(0),16777619);
    }
    return (a>>>0).toString(36)+"."+(b>>>0).toString(36);
  }
  const sources=hazardData(d,kind);
  const phones=smoke ? settings?.enabled ? settings.recipients.filter(p=>p.enabled).map(p=>p.service):[] :
    groups.length?groups.flatMap(g=>g.phones||[]):sources?.sources.find(s=>s.key===id)?.phones??sources?.configured_phones??[];
  for(const p of new Set(phones)){
    const profile=panel.routeProfile(kind,p,groups).profile;
    const token=mark(p);
    result.set("p"+token,["p",token,mark([profile?.platform,profile?.sound,profile?.sound_source,profile?.volume]),Number(!!profile?.critical)]);
  }
  for(const g of groups) {
    if(smoke && !(g.origins||g.members).includes(id)) continue;
    const bindings=smoke?(g.linking?.enabled?g.linking.bindings:[]):g.sirens||[];
    for(const [k,list] of [["s",bindings],["v",g.valves||[]]])for(const entry of list) {
      if(k==="s" && entry.source===id) continue;
      const key=mark([entry.target,entry.identity,entry.position,entry.source]);
      result.set(k+key,[k,key]);
    }
    if(g.actions?.enabled) for(const phase of ["start","recovery"]) for(const entry of g.actions[phase]||[]) {
      const key=mark([g.id,phase,entry.entity_id,entry.identity]);
      result.set("a"+key,["a",key]);
    }
  }
  return [...result.values()];
}

function validComparison(entry) {
  const token=v=>typeof v==="string" && /^[a-z0-9]{1,7}\.[a-z0-9]{1,7}$/.test(v);
  return Number.isInteger(entry?.seed) && entry.seed>=0 && entry.seed<=4294967295 &&
    Array.isArray(entry.items) && entry.items.length<=256 && entry.items.every(r=>Array.isArray(r) && token(r[1]) &&
      (r[0]==="p" ? r.length===4 && token(r[2]) && [0,1].includes(r[3]) : r.length===2 && ["s","v","a"].includes(r[0])));
}
function comparePractice(panel,previous,row,say) {
  if(!previous) return [];
  const before=previous.items, after=marks(panel,row.kind,row.id,previous.seed);
  const changes=[];
  const names={p:say("Telefoon","Phone"),s:say("Sirene","Siren"),v:say("Waterkraan","Valve"),a:say("Extra actie","Extra action")};
  const find=(set,r)=>set.find(a=>a[0]===r[0]&&a[1]===r[1]);
  const priority=n=>n?say("Kritiek","Critical"):say("Standaard","Standard");
  for(const [k,label] of Object.entries(names)) {
    const n=after.filter(r=>r[0]===k&&!find(before,r)).length;
    const m=before.filter(r=>r[0]===k&&!find(after,r)).length;
    if(n) changes.push(label+say(" toegevoegd"," added")+(n>1?" × "+n:""));
    if(m) changes.push(label+say(" verwijderd"," removed")+(m>1?" × "+m:""));
  }
  for(const item of after) if(item[0]==="p") {
    const old=find(before,item);
    if(!old)continue;
    if(old[2]!==item[2]) changes.push(say("Geluid of volume gewijzigd","Sound or volume changed"));
    if(old[3]!==item[3]) changes.push(say("Prioriteit","Priority")+" · "+priority(old[3])+" → "+priority(item[3]));
  }
  return changes;
}


// Page the filtered results, never the shared history used by incident links.
function logPages(panel, name) {
  const t = panel.t;
  const count = el("p", "", "collection-count"), controls = el("div", undefined, name);
  const newer = el("div", undefined, name + "-newer");
  count.setAttribute("role", "status");
  count.tabIndex = -1;
  const previous = panel.shadowRoot.querySelector(`.shell[data-view="${panel.page}"] .${name}`);
  const initial = Number(previous?.dataset.offset || 0);
  function page(rows, offset, redraw, total) {
    const first = Math.min(offset, Math.max(0, Math.floor((rows.length - 1) / PAGE_SIZE) * PAGE_SIZE));
    const end = Math.min(rows.length, first + PAGE_SIZE);
    controls.dataset.offset = first;
    newer.replaceChildren();
    controls.replaceChildren();
    const move = next => {
      redraw(next);
      count.focus({preventScroll:true});
      count.scrollIntoView?.({block:"start"});
    };
    if (first) newer.append(button(t.logNewer, () => move(first - PAGE_SIZE)));
    if (end < rows.length) controls.append(button(t.logOlder, () => move(end)));
    controls.classList.toggle("actions", !!controls.childElementCount);
    const paged = rows.length > PAGE_SIZE;
    count.hidden = !paged && total === undefined;
    count.textContent = t.logMatches.replace("{shown}", paged ? `${first + 1}–${end}` : rows.length)
      .replace("{total}", paged ? rows.length : total ?? rows.length);
    return rows.slice(first, end);
  }
  return {count, newer, controls, initial, page};
}

export const withActivity = Base => class extends Base {
  renderSounderHistory(parent, recorded) {
    const t = this.t, history = this.data.activity;
    if (!history) return;
    const rows = recorded || history.events.map(row => this.activityEvent(row));
    const isTrace = event =>
      (!event.hazard && ["source", "startup_smoke", "sounder_command", "sounder_feedback"].includes(event.kind)) ||
      (event.kind === "sounder" && ["failed", "outcome_unknown", "already_active", "stop_failed"].includes(event.result));
    if (!this.data.sources.length && !rows.some(isTrace)) return;
    const box = el("details", undefined, "notice sounder-history");
    box.append(el("summary", t.traceTitle), el("p", t.traceHelp));
    if (history.incomplete) box.append(el("p", t.activityIncomplete, "warning-text"));
    parent.append(box);
    // Build the trace only on demand. Restore an expanded trace before scroll/focus restoration.
    const expand = () => {
      if (box.querySelector(".trace-events")) return;
      const events = rows.filter(isTrace).sort((a, b) => Date.parse(b.observed_at) - Date.parse(a.observed_at));
      this.renderTraceEvents(box, events);
    };
    box.addEventListener("toggle", () => { if (box.open) expand(); });
    if (this.shadowRoot.querySelector(`.shell[data-view="${this.page}"] .sounder-history`)?.open) expand();
  }
  renderTraceEvents(box, events) {
    const t = this.t, pages = logPages(this, "trace-pager");
    const label = el("label", t.traceSince), since = el("input");
    since.type = "datetime-local";
    since.value = this.traceSince || "";
    since.dataset.sticky = "trace-since";
    label.append(since);
    const summary = el("ul", undefined, "trace-counts"), list = el("ol", undefined, "trace-events");
    const clock = new Intl.DateTimeFormat(this._hass.language, {
      year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
      second: "2-digit", fractionalSecondDigits: 3
    });
    const starts = new Map(events.filter(event =>
      event.kind === "sounder_command" && event.result === "start_requested" && event.correlation
    ).map(event => [event.correlation, event.observed_at]));
    const draw = (offset = 0) => {
      summary.replaceChildren(); list.replaceChildren();
      const cutoff = Date.parse(since.value), counts = new Map();
      const matches = Number.isFinite(cutoff) ? events.filter(event => Date.parse(event.observed_at) >= cutoff) : events;
      for (const event of matches) {
        if (event.kind === "sounder_command" && event.result === "start_requested") counts.set(event.source, (counts.get(event.source) || 0) + 1);
      }
      for (const event of pages.page(matches, offset, draw)) {
        const item = el("li"), time = el("time", clock.format(new Date(event.observed_at)));
        time.title = event.observed_at;
        time.setAttribute("datetime", event.observed_at);
        const message = event.kind === "startup_smoke" ? t.activity_startup_smoke : this.activityResult(event);
        item.append(time, el("p", this.sourceName(event.source) + " · " + message));
        if (event.kind === "sounder_feedback" && starts.has(event.correlation)) {
          item.append(el("small", t.traceStartTime + " · " + clock.format(new Date(starts.get(event.correlation)))));
        }
        if (event.origins?.length) item.append(el("small", t.recordedOrigins + " · " + this.sirenOrigins(event)));
        list.append(item);
      }
      for (const [id, count] of counts) summary.append(el("li", this.sourceName(id) + " · " + t.traceStarts + " " + count));
      if (!counts.size) summary.append(el("li", t.traceNoStarts));
    };
    since.addEventListener("change", () => { this.traceSince = since.value; draw(); });
    box.append(label, summary, pages.count, pages.newer, list, pages.controls);
    draw(pages.initial);
  }
  practicePlan(kind,id){
    const d=this.data, smoke=kind==="smoke", a=d.automation?.settings;
    const groups=(smoke?d.groups:d.hazard_groups||[]).filter(g=>(smoke||g.kind===kind)&&g.members.includes(id));
    const data=smoke?null:hazardData(d,kind);
    const phones=smoke?a?.recipients?.map(p=>[p.service,p.enabled,a.enabled,p.profile])||[]:
      (data?.sources.find(s=>s.key===id)?.phones||data?.configured_phones||[]).map(p=>[p,d.phone_preferences?.profiles?.[kind]?.[p]]);
    // Store a change indicator and totals. No recipient lists, scripts or messages in local storage.
    const parts=[phones.map(p=>JSON.stringify(p)).sort(),groups.map(g=>JSON.stringify([g.id,g.phones,g.phone_profiles,g.origins,g.linking,g.actions,g.valves,g.sirens])).sort()];
    if (smoke && a?.recovery) parts.push("recovery");
    if (d.phone_preferences?.private_alerts) parts.push("private");
    let value=0;
    for(const c of JSON.stringify(parts))value=Math.imul(value,31)+c.charCodeAt(0)|0;
    return value;
  }
  practiceCounts(kind,id) {
    const d=this.data, smoke=kind==="smoke", settings=d.automation?.settings;
    const groups=(smoke?d.groups:d.hazard_groups||[]).filter(g=>(smoke||g.kind===kind) && g.members.includes(id));
    const data=hazardData(d,kind);
    const phones=smoke ? (settings?.enabled ? settings.recipients?.filter(p=>p.enabled).map(p=>p.service) : []) :
      data?.sources.find(s=>s.key===id)?.phones ?? data?.configured_phones;
    const sirens=groups.flatMap(g=>smoke ?
      (g.linking?.enabled && (g.origins||g.members).includes(id) ? g.linking.bindings.filter(b=>b.source!==id) : []) :
      g.sirens || []);
    return [new Set(phones).size,new Set(sirens.map(b=>b.target)).size,
      new Set(groups.flatMap(g=>(g.valves||[]).map(b=>b.target))).size];
  }
  practiceStatus(row) {
    const nl=this._hass.language?.startsWith("nl");
    if (row?.stage==="completed") return nl?"Alle stappen doorlopen":"Walkthrough complete";
    if (row?.stage==="viewed") return nl?"Route bekeken":"Route viewed";
    return row ? (nl?"Geopend":"Opened") : (nl?"Nog niet bekeken":"Not yet previewed");
  }
  markPractice(detail,stage) {
    const row=detail.practiceRow;
    if (!row || !this.practices?.includes(row) || row.stage==="completed" ||
        row.plan!==this.practicePlan(row.result,row.source) || row.stage===stage) return;
    row.stage=stage;
    this.storePractices();
  }
  loadPractices(){
    const user=this._hass?.user?.id, entry=this.data?.entry_id;
    const key=user&&entry?"alarmmesh.practice.v1."+JSON.stringify([user,entry]):null;
    if(key===this.practiceKey&&this.practices)return;
    this.practiceKey=key;this.practices=[];this.practiceReminder=false;this.practiceLocal=false;
    if(!key)return;
    try{
      const data=JSON.parse(localStorage.getItem(key)||"{}");
      this.practiceReminder=data.remind===true;
      const now=Date.now();
      for(const row of (Array.isArray(data.rows)?data.rows:[]).slice(0,100)){
        if(!row||typeof row.source!=="string"||row.source.length>255||!Number.isInteger(row.plan)||
          !(row.result==="smoke"||Object.hasOwn(hazardKeys,row.result))||typeof row.observed_at!=="string"||
          !(Date.parse(row.observed_at)<=now&&now-Date.parse(row.observed_at)<90*86400000))continue;
        const s=row.result==="smoke"?this.data.sources.find(s=>s.entity_id===row.source):
          hazardData(this.data,row.result)?.sources.find(s=>s.key===row.source);
        if(s)this.practices.push({category:"practice",kind:"practice",groups:[],source:row.source,result:row.result,
          observed_at:row.observed_at,plan:row.plan,
          stage:["completed","viewed"].includes(row.stage)?row.stage:"opened",
          comparison:validComparison(row.comparison)?row.comparison:undefined,
          counts:Array.isArray(row.counts)&&row.counts.length===3&&row.counts.every(n=>Number.isSafeInteger(n)&&n>=0)?row.counts:undefined,name:s.name,area:s.area||s.area_name});
      }
      if(data.rows?.length!==this.practices.length&&data.rows)this.storePractices();
    }catch{this.practiceLocal=true;}
  }
  storePractices(){
    try{
      if(!this.practiceKey)throw Error();
      const rows=this.practices.map(({source,result,plan,observed_at,stage,counts,comparison})=>({source,result,plan,observed_at,stage,counts,comparison}));
      localStorage.setItem(this.practiceKey,JSON.stringify({remind:this.practiceReminder,rows}));
      this.practiceLocal=false;
    }catch{this.practiceLocal=true;}
  }
  practiceReview(parent,rows){
    const say=this._hass.language?.startsWith("nl")?(a,b)=>a:(a,b)=>b;
    const box=el("details",undefined,"review19 practice19");
    const previous=new Map();
    const completed=new Map();
    for(const r of this.practices||[]) {
      const key=r.result+":"+r.source;
      if(!previous.has(key))previous.set(key,r);
      if(r.stage==="completed"&&!completed.has(key))completed.set(key,r);
    }
    const render=()=>{
      let changed=0,due=0;
      const list=el("div");
      for(const r of rows){
        const recent=previous.get(r.key), last=completed.get(r.key)||recent;
        const changes=comparePractice(this,last?.comparison,r,say);
        const different=last && (changes.length || last.plan!==this.practicePlan(r.kind,r.id));
        const again=this.practiceReminder&&last&&Date.now()-Date.parse(last.observed_at)>=30*86400000;
        if(different)changed++;
        if(again)due++;
        const row=el("div",undefined,"daily19"),copy=el("span");
        copy.append(el("strong",r.name),el("small",[this.practiceStatus(recent), recent && this.formatTime(recent.observed_at)].filter(Boolean).join(" · ")));
        if(last!==recent) copy.append(el("small",this.practiceStatus(last)+" · "+this.formatTime(last.observed_at)));
        if(different && last.counts) {
          const labels=[say("Telefoons","Phones"),say("Sirenes","Sirens"),say("Waterkranen","Valves")];
          const delta=this.practiceCounts(r.kind,r.id).map((count,i)=>count===last.counts[i] ? "" :
            labels[i]+" "+last.counts[i]+" → "+count).filter(Boolean);
          if(delta.length) copy.append(el("small",delta.join(" · ")));
        }
        if(different) {
          copy.append(el("small",say("Route gewijzigd","Route changed"),"warning-text"));
          for(const change of changes) copy.append(el("small",change,"practice-change"));
        }
        if(again)copy.append(el("small",say("Opnieuw oefenen","Review due"),"warning-text"));
        const replay=button(different?say("Gewijzigde route oefenen","Practise changed route"):this.t.silentDrill,()=>{
          const check=this.detail?.kind==="homeCheck"?this.detail:null;
          const backToCheck=check?{kind:"homeCheck",history:true,filter:check.filter,search:check.search,
            opened:check.opened,returnTop:parent.closest("dialog")?.scrollTop,returnControl:"repeat-"+r.key}:null;
          this.openDialog({...(r.smoke?{kind:"route",id:r.id}:{kind:"coDrill",hazard:r.kind,id:r.id}),backToCheck});
        });
        replay.dataset.review="repeat-"+r.key;
        row.append(copy,replay);list.append(row);
      }
      const label=el("label",say("Toon hier na 30 dagen een herinnering","Show a reminder here after 30 days")),cb=el("input");
      cb.type="checkbox";cb.checked=!!this.practiceReminder;
      cb.onchange=()=>{this.practiceReminder=cb.checked;this.storePractices();render();box.querySelector("input").focus();};label.prepend(cb);
      box.replaceChildren(el("summary",[say("Stille oefeningen","Silent drills"),changed?say("Gewijzigd","Changed")+" "+changed:"",due?say("Te herhalen","Due")+" "+due:""].filter(Boolean).join(" · ")),
        el("small",this.practiceLocal?say("Alleen dit bezoek","This visit only"):say("Op dit toestel · maximaal 100 geopende voorbeelden, 90 dagen. Geen bewijs van werking.","On this device · up to 100 previews opened, 90 days. No proof of operation.")),label,list,
        button(say("Oefenhistoriek wissen","Clear practice history"),()=>{
          this.practices=[];previous.clear();completed.clear();this.storePractices();render();
        },"button"));
    };
    box.ontoggle=()=>{if(box.open)render();};
    render();if(this.detail?.history)box.open=true;parent.append(box);
  }
  recordPractice(detail) {
    if(detail.practiceRow && this.practices?.includes(detail.practiceRow))return;
    const kind = detail.kind === "route" ? "smoke" : detail.hazard || "co";
    const source = kind === "smoke" ? this.data.sources.find(s => s.entity_id === detail.id)
      : hazardData(this.data,kind)?.sources.find(s => s.key === detail.id);
    if (!source) return;
    this.loadPractices();
    this.practices.unshift({category:"practice", kind:"practice", source:detail.id, result:kind,
      groups:source.groups || [], observed_at:new Date().toISOString(), name:source.name, area:source.area || source.area_name});
    detail.practiceRow=this.practices[0];
    const seed=globalThis.crypto?.getRandomValues?.(new Uint32Array(1))?.[0];
    const comparison={seed,items:marks(this,kind,detail.id,seed)};
    if(validComparison(comparison))detail.practiceRow.comparison=comparison;
    Object.assign(detail.practiceRow,{stage:"opened",plan:this.practicePlan(kind,detail.id),counts:this.practiceCounts(kind,detail.id)});
    this.practices=this.practices.filter(r=>Date.now()-Date.parse(r.observed_at)<90*86400000).slice(0,100);
    this.storePractices();
  }
  hazardActivity() {
    // Water, CO and other hazard incidents are kept with their detector type, not in the smoke
    // activity log. Show their start and end as their own events, never as a smoke report.
    const rows = [];
    for (const kind of Object.keys(hazardKeys)) {
      const hazard = hazardData(this.data, kind);
      for (const incident of hazard?.incidents || []) {
        const source = hazard.sources?.find(s => s.key === incident.source);
        const base = {category:"alarm", kind, hazard:kind, incident:incident.id, source:incident.source,
          groups:source?.groups || [], name:incident.name, area:incident.area};
        rows.push({...base, result:kind + "_on", observed_at:incident.started});
        for (const valve of incident.valves || []) {
          if (valve.incident && valve.incident !== incident.id) continue;
          const target = [...new Set([this.valveLabel(valve.binding), valve.binding.target])].join(" · ");
          for (const event of valve.events) rows.push({...base, ...event, target});
        }
        if (incident.status !== "active" && incident.ended) rows.push({...base, result:kind + "_" + incident.status, observed_at:incident.ended});
      }
    }
    return rows;
  }
  mergeActivity(events, extra) {
    // Keep the recorded order and slot the hazard events in by time, newest first.
    const time = row => Date.parse(row.observed_at) || 0;
    const pending = [...extra].sort((a, b) => time(b) - time(a)), merged = [];
    for (const row of events) {
      while (pending.length && time(pending[0]) > time(row)) merged.push(pending.shift());
      merged.push(row);
    }
    return merged.concat(pending);
  }
  activityKind(kind) { return hazardKeys[kind] ? this.t[kind + "Title"] : this.t["activity_" + kind]; }
  activityEvent(row) {
    // A recorded reading from a leak, CO or other hazard detector keeps its own type and wording.
    if (row.hazard || row.kind !== "source" || !row.source || this.data.sources.some(s => s.entity_id === row.source)) return row;
    const hazard = otherSources(this.data).find(s => s.key === row.source || s.entity_id === row.source)?.kind;
    if (!hazard) return row;
    const state = {on:"on", off:"off", SMOKE_REPORTED:"on", NO_SMOKE_REPORTED:"off"}[row.result];
    return {...row, kind:hazard, hazard, result:state ? hazard + "_" + state : row.result};
  }
  renderActivity(parent) {
    const t=this.t, recorded=this.data.activity, f=this.activityFilters;
    const hazardRows = this.hazardActivity().concat(this.practices || []);
    const history = recorded || (hazardRows.length ? {events:[]} : null);
    const tools = el("div", undefined, "activity-tools");
    const limits = el("details", undefined, "activity-limits");
    limits.append(el("summary", t.aboutInformation), el("p", t.activityLimit));
    parent.append(tools);
    limits.append(el("p",t.activitySummary));
    if(!history) {parent.append(el("p",t.activityEmpty,"notice"),limits);return;}
    if(history.incomplete) parent.append(el("p",t.activityIncomplete,"notice warning-text"));
    const technical = el("div", undefined, "activity-technical");
    const recordedRows = history.events.map(row => this.activityEvent(row));
    this.renderSounderHistory(technical, recordedRows);
    const events = this.mergeActivity(recordedRows, hazardRows);
    const incidents = this.incidentButton();
    incidents.prepend(icon("bell-outline"));
    (parent.querySelector(".collection-title") || tools).append(incidents);
    if(!events.length) {parent.append(el("p",t.activityEmpty,"notice"),technical,limits);return;}
    const bar=el("div",undefined,"filter-bar activity-filters"), list=el("div",undefined,"activity-list");
    const timeZone = this._hass.config?.time_zone;
    const dateFormat = new Intl.DateTimeFormat(this._hass.language, {dateStyle:"long", timeZone});
    const clockFormat = new Intl.DateTimeFormat(this._hass.language, {timeStyle:"medium", timeZone});
    const pages = logPages(this, "activity-pager");
    const groups = new Map([...this.data.groups, ...(this.data.hazard_groups || [])].map(g => [g.id,g.name]));
    const searchIndex=new Map();
    const readings=new Map((this.data.climate?.sensors || []).map(s=>[s.entity,s]));
    const names=new Map();
    const detectors=new Map();
    for(const s of [...this.data.sources.map(s=>({...s,kind:"smoke"})),...otherSources(this.data)]) {
      if(s.entity_id)detectors.set(s.entity_id,s);
      if(s.key)detectors.set(s.key,s);
    }
    const contexts=new Map(), locations=new Map(), floors=new Set(), rooms=new Set(), alarms=new Set();
    for(const e of events)if(e.correlation && e.source && e.kind==="incident_origin") {
      if(!contexts.has(e.correlation))contexts.set(e.correlation,new Set());
      contexts.get(e.correlation).add(e.source);
    }
    for(const e of events) {
      const sources=new Set([e.source,...(e.origins || []),...(contexts.get(e.correlation) || [])].filter(Boolean));
      const places=[];
      for(const id of sources) {
        const s=detectors.get(id) || readings.get(id);
        const floor=s?.floor?.name || "", room=(id===e.source && e.area) || s?.area_name || s?.area || "";
        const alarm=e.hazard || (e.kind==="practice"?e.result:s?.kind);
        if(floor)floors.add(floor);
        if(room)rooms.add(room);
        if(alarm)alarms.add(alarm);
        places.push({floor,room,alarm});
      }
      locations.set(e,places);
    }
    const sourceName=id=>{
      if(!names.has(id)) names.set(id,readings.get(id)?.name || this.sourceName(id));
      return names.get(id);
    };
    const draw = (offset = 0) => {
      summary.update();
      list.replaceChildren();
      const query = searchTerms(f.q);
      const matches = row => {
        if((f.floor || f.room || f.alarm) && !locations.get(row).some(p=>(!f.floor || p.floor===f.floor)
          && (!f.room || p.room===f.room) && (!f.alarm || p.alarm===f.alarm)))return false;
        if(!query.length) return true;
        if(!searchIndex.has(row)){
          const reading=readings.get(row.source);
          searchIndex.set(row,normalSearch([this.activityKind(row.kind),this.activityResult(row),
            ...locations.get(row).flatMap(p=>[p.floor,p.room]),
            row.name,row.area,row.target,reading?.area,reading?.floor?.name,row.source,
            reading?.name || (row.source && sourceName(row.source)),
            ...(row.groups || []).map(id=>groups.get(id) || id)].filter(Boolean).join(" ")));
        }
        return query.every(word=>searchIndex.get(row).includes(word));
      };
      const rows = events.filter(row => matches(row) && (!f.source || row.source === f.source) &&
        (!f.group || row.groups.includes(f.group)) && (!f.kind || row.kind === f.kind) &&
        (!f.result || row.result === f.result) && (!f.category || row.category === f.category));
      if (!rows.length) list.append(el("p", t.noFilterResults));
      const symbols = {climate:"home-thermometer-outline",practice:"map-marker-path", alarm:"bell-outline", maintenance:"wrench-outline", selftest:"check-circle-outline", configuration:"cog-outline"};
      let lastDay, dayCount, shown;
      for (const row of pages.page(rows, offset, draw, events.length)) {
        const date = new Date(row.observed_at);
        const valid = row.observed_at && Number.isFinite(date.getTime());
        const day = valid ? dateFormat.format(date) : t.guide_unknown;
        if (day !== lastDay) {
          const heading = el("h2", day, "activity-day");
          dayCount = el("span");
          dayCount.setAttribute("aria-hidden","true");
          heading.append(dayCount);
          list.append(heading);
          shown = 0;
        }
        dayCount.textContent = String(++shown);
        lastDay = day;
        const item = button("", row.incident ? () => { this.linkedIncident = row.incident; this.go("incidents"); }
          : () => this.openDialog({kind:"activity", event:row}), "button activity-row");
        if (row.hazard) item.dataset.hazard = row.hazard;
        const recovered = row.result === "NO_SMOKE_REPORTED" || row.result === "off" || /_(cleared|off)$/.test(row.result);
        const command = row.kind.startsWith("sounder_") || row.kind.includes("delivery") || row.result?.startsWith("valve_");
        const fault = ["MISSING","UNREACHABLE","UNKNOWN"].includes(row.result) || /failed|unavailable|unconfirmed|unknown/.test(row.result);
        item.dataset.category = fault ? "fault" : recovered ? "recovery" : command ? "command" : row.category;
        item.dataset.sticky = ["event", row.observed_at,row.source,row.target,row.result,row.kind].join("-");
        const stamp = el("time", valid ? clockFormat.format(date) : t.guide_unknown);
        if (valid) stamp.dateTime = date.toISOString();
        stamp.setAttribute("aria-label", [t.observedAt, day, stamp.textContent].join(" · "));
        const copy = el("span", undefined, "event-copy");
        copy.append(el("strong", (this.activityKind(row.kind) || row.kind) + " · " + this.activityResult(row)));
        const location = row.hazard || row.kind === "practice" ? [...new Set([row.name, row.area, row.target].filter(Boolean))].join(" · ") || sourceName(row.source)
          : row.source ? sourceName(row.source) : row.groups.map(id => groups.get(id) || id).join(", ");
        if (location) copy.append(el("small", location));
        if (row.kind==="practice") copy.append(el("small",this.practiceStatus(row)));
        if(row.category==="climate" && row.target) {
          const label=this.data.climate?.equipment?.find(d=>d.id===row.target)?.name
            || this.data.automation?.scripts?.find(s=>s.entity_id===row.target)?.name
            || this.data.automation?.recipients?.find(p=>p.service===row.target)?.name;
          copy.append(el("small",label || row.target));
        }
        if (row.kind.startsWith("sounder_") && row.origins?.length)
          copy.append(el("small", this.sirenOrigins(row)));
        const symbol = row.hazard ? hazardIcons[row.hazard] : fault ? "alert-outline" : recovered ? "restore" :
          command ? "send-outline" : symbols[row.category] || "history";
        item.append(icon(symbol), copy, stamp, icon("chevron-right"));
        list.append(item);
      }
    };
    const results=new Map();
    for(const row of events) if(row.result && !results.has(row.result)) results.set(row.result,this.activityResult(row));
    const unique=key=>[...new Set(events.flatMap(r=>key==="group" ? r.groups : r[key]).filter(Boolean))];
    const field=(label,key,choices)=>this.filterField(bar,label,`activity-${key}`,f[key],choices,value=>{f[key]=value;draw();});
    const pairs=values=>[...values].sort((a,b)=>a.localeCompare(b)).map(v=>[v,v]);
    field(t.floor,"floor",pairs(floors));field(t.room,"room",pairs(rooms));
    field(this._hass.language?.startsWith("nl")?"Alarmsoort":"Alarm type","alarm",[...alarms].map(k=>[k,k==="smoke"?t.smokeKind:t[k+"Title"] || k]));
    field(t.detector,"source",unique("source").map(id=>[id,sourceName(id)])); field(t.groups,"group",unique("group").map(id=>[id,groups.get(id) || id])); field(t.activityKind,"kind",unique("kind").map(id=>[id,this.activityKind(id) || id])); field(t.activityResultLabel,"result",[...results]);
    this.filterField(tools, t.searchHistory, "activity-q", f.q, null, value => { f.q = value; draw(); });
    this.filterField(tools,t.activityCategory,"activity-category",f.category,unique("category").map(id=>[id,t['category_'+id] || id]),value=>{f.category=value;draw();});
    const clearFilters = () => {
      for (const key of Object.keys(f)) f[key]="";
      pages.controls.dataset.offset = 0;
      this.render(); this.shadowRoot.querySelector('[name="activity-category"]')?.focus();
    };
    const filters = el("details", undefined, "more-filters");
    filters.open = Object.entries(f).some(([key,value]) => key !== "category" && key !== "q" && value);
    filters.append(el("summary", t.moreFilters), bar);
    const summary = this.filterSummary(pages.count, f, clearFilters, "activity", filters);
    tools.append(filters); parent.append(summary.row, pages.newer, list, pages.controls, technical, limits); draw(pages.initial);
  }
  activityResult(row) {
    const t=this.t;
    if (row.category === "climate") {
      const result=({accepted:t.ct_logAccepted,failed:t.ct_logFailed,blocked:t.ct_logSkipped,
        outcome_unknown:t.ct_logUnknown,climate_sent:t.ct_logSent})[row.result];
      if(result) return result;
    }
    if (row.kind === "practice") return row.result === "smoke" ? t.smokeKind : t[row.result + "Title"];
    return t['activity_result_'+row.result] || (row.kind==="selftest" ? t['test_'+row.result] : t['delivery_'+row.result]) || t['test_'+row.result] || t[row.result] || t.guide_unknown; }
  activityDetail(parent,row) {
    const t=this.t; parent.append(el("h2",this.activityKind(row.kind) || t.activity),el("p",this.activityResult(row)));
    if (row.kind === "practice") {
      parent.append(el("strong",this.practiceStatus(row)));
      parent.append(el("p", [row.name, row.area, this.formatTime(row.observed_at)].filter(Boolean).join(" · ")), el("p", (this.practiceLocal?(this._hass.language?.startsWith("nl")?"Alleen zichtbaar tijdens dit bezoek. ":"Only visible during this visit. "):"")+t.localPracticeNote));
      return;
    }
    if (row.kind.startsWith("sounder_") && row.origins?.length)
      parent.append(el("p", t.recordedOrigins + " · " + this.sirenOrigins(row)));
    const groups = [...this.data.groups,...(this.data.hazard_groups || [])];
    const date = new Date(row.observed_at);
    const observed = row.observed_at && Number.isFinite(date.getTime()) ? date.toLocaleString(this._hass.language, {timeZone:this._hass.config?.time_zone}) : t.guide_unknown;
    const props=el("dl"); for(const [label,value] of [[t.observedAt,observed],[t.detector,row.source ? this.sourceName(row.source) : t.guide_unknown],[t.groups,row.groups.map(id=>groups.find(g=>g.id===id)?.name || id).join(", ") || t.noGroups],[t.target,row.target || t.guide_unknown],[t.requestContext,row.correlation || t.guide_unknown]]) props.append(el("dt",label),el("dd",value)); parent.append(props,el("p",t.activityLimit));
    if(this.data.sources.some(s=>s.entity_id===row.source)) parent.append(button(t.inspectDetector,()=>this.openDialog({kind:"source",id:row.source})));
    for(const group of this.data.groups.filter(g=>row.groups.includes(g.id))) parent.append(button(group.name,()=>this.openDialog({kind:"group",id:group.id})));
    if(row.category==="climate" && !this.hasLiveAlarm(this.data)) {
      const reading=this.data.climate?.sensors.find(s=>s.entity===row.source &&
        (row.kind===s.metric || ["device","restore","phone","script"].some(suffix=>row.kind===s.metric+"_"+suffix)));
      if(reading) parent.append(trendButton(this,reading));
    }
    if(row.category==="alarm") parent.append(button(t.viewIncidents,()=>{
      const linked=row.correlation && this.data.activity?.events.some(e=>e.correlation===row.correlation && e.kind==="incident_origin");
      this.linkedIncident=linked?row.correlation:null;
      this.go("incidents");
    }));
    if(row.kind==="phone_observation")this.phoneEvidenceList(parent,row.target);
    if(row.kind==="notification") parent.append(el("p",row.category==="configuration" ? t.explicitTest : t.phoneRequest),el("p",t.phoneDeliveryUnconfirmed),button(t.configureNotifications,()=>this.openDialog({kind:"settings"})));
  }
};
