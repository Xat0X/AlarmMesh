import { ThemePreference } from "./themes.js?v=0.2.0-beta.23";
/* The same authenticated snapshot as the admin panel. Drop it on disconnect,
 * user changes or unload, including when an older subscription resolves late. */
class FamilyCard extends HTMLElement {
  appearance = new ThemePreference(this);
  static getStubConfig() { return {}; }
  getCardSize() { return 2; }
  setConfig() { this.draw(); }
  set hass(value) {
    this.appearance.context(value);
    const changed=this.ha?.connection!==value.connection || this.ha?.user?.id!==value.user?.id || this.admin!==value.user?.is_admin;
    const appearanceChanged=this.ha?.language!==value.language || this.ha?.themes?.darkMode!==value.themes?.darkMode;
    this.ha=value; this.admin=value.user?.is_admin;
    if(changed && this.isConnected)this.bind();
    else if(appearanceChanged)this.draw();
  }
  connectedCallback() { this.appearance.connect(); this.bind(); }
  disconnectedCallback() { this.appearance.disconnect(); this.unbind(); }
  unbind() {
    this.token={};this.data=null;
    if(this.stop)Promise.resolve(this.stop()).catch(()=>{});
    this.stop=null;
    this.conn?.removeEventListener("disconnected",this.offline);
    this.conn?.removeEventListener("ready",this.ready);
  }
  bind() {
    this.unbind();this.draw();
    if(!this.admin || !this.ha?.connection)return;
    const conn=this.conn=this.ha.connection, token=this.token;
    this.offline=()=>{this.data=null;this.down=true;this.draw();};
    this.ready=()=>this.bind();
    conn.addEventListener("disconnected",this.offline);conn.addEventListener("ready",this.ready);
    this.down=false;
    conn.subscribeMessage(data=>{if(token===this.token && !this.down){this.data=data.available?data:null;this.draw();}}, {type:"alarmmesh/subscribe"}, {resubscribe:false})
      .then(stop=>{if(token===this.token)this.stop=stop;else Promise.resolve(stop()).catch(()=>{});}).catch(()=>{if(token===this.token)this.offline();});
  }
  draw() {
    const say = (en, nl) => householdText(this.ha, en, nl);
    const data = this.data, links = [];
    let summary, tone = "attention";
    if (!this.admin) summary = say("Administrator access required", "Beheerderstoegang vereist");
    else if (!data) summary = say("Current situation unknown", "Actuele situatie onbekend");
    else {
      const smoke = data.sources.filter(s => s.status === "SMOKE_REPORTED");
      const location = (name, area) => [...new Set([name, area].filter(Boolean))].join(" · ");
      const missingSmoke = data.sources.filter(s => s.identity_changed || !["SMOKE_REPORTED","NO_SMOKE_REPORTED"].includes(s.status));
      const missing = missingSmoke.map(s => location(s.name || s.entity_id, s.area_name));
      const incidentUrl = id => "/alarmmesh?incident=" + encodeURIComponent(id);
      if (smoke.length) {
        const episode=data.automation?.episodes?.find(e=>e.group_id==="notifications" && e.phase==="start" && e.origins.some(id=>smoke.some(s=>s.entity_id===id)));
        const origin=data.activity?.events?.find(e=>e.kind==="source" && e.result==="SMOKE_REPORTED" && data.activity.source_incidents?.[e.source]===e.correlation && smoke.some(s=>s.entity_id===e.source));
        const id = episode?.id || origin?.correlation;
        links.push([say("Smoke reported", "Rook gemeld") + " · " + smoke.map(s => location(s.name || s.entity_id, s.area_name)).join(", "),
          id ? incidentUrl(id) : "/alarmmesh?view=incidents", "fire"]);
      }
      let hazardCount = 0;
      for (const [kind, labels] of Object.entries(householdTypes)) {
        if (kind === "smoke") continue;
        const key = {co:"carbon_monoxide", water:"water_leak"}[kind] || kind;
        const hazard = data[key];
        if (!hazard) continue;
        const active = hazard.incidents.filter(row => row.status === "active");
        const label = say(...labels);
        const symbol = cardSymbols[kind];
        for (const row of active) links.push([location(label, location(row.name, row.area)), incidentUrl(row.id), symbol]);
        for (const source of hazard.sources) {
          hazardCount++;
          const description = location(label, location(source.name, source.area));
          if (source.state === "on" && !active.some(row => row.source === source.key))
            links.push([description, "/alarmmesh", symbol]);
          if (!["on", "off"].includes(source.state)) missing.push(description);
        }
      }
      tone = links.length ? "alarm" : missing.length || !(data.sources.length + hazardCount) ? "attention" : "quiet";
      if (links.length) summary = say("Active alarms", "Actieve alarmen");
      else if (missing.length) summary = say("Source information incomplete", "Broninformatie onvolledig");
      else if (hazardCount) summary = say("No selected detector reports an alarm", "Geen gekozen melder meldt alarm");
      else if (data.sources.length) summary = data.sources.length + say(" · no smoke reported", " · geen rook gemeld");
      else summary = say("No detectors selected", "Nog geen melders gekozen");
      if (missing.length) {
        links.push([say("Check readings", "Controleer melders") + " · " + missing.join(", "),
          missing.length === 1 && missingSmoke.length ? "/alarmmesh?source=" + encodeURIComponent(missingSmoke[0].entity_id) : "/alarmmesh?view=devices", "alert-circle-outline"]);
      }
      if (!links.length) links.push([say("Open overview", "Open overzicht"), "/alarmmesh", "view-dashboard-outline"]);
    }
    const signature = JSON.stringify([summary, links, this.ha?.themes?.darkMode]);
    if (signature === this.signature) return;
    this.signature = signature;
    const {card, body: content} = dashboardFrame(this.ha, "AlarmMesh", tone);
    content.append(statusLine(summary, tone));
    for (const [label, href, symbol] of links) {
      const link = node("a");
      link.href = href;
      link.className = "am-route";
      link.append(cardIcon(symbol), node("span", label), cardIcon("chevron-right"));
      content.append(link);
    }
    this.replaceChildren(card);
  }
}
// Household dashboard card. Reads only the states that HA supplies to this user.
const householdTypes = {
  smoke: ["Smoke","Rook"], co:["Carbon monoxide","Koolmonoxide"], heat:["Heat","Hitte"],
  gas:["Combustible gas","Brandbaar gas"], water:["Water leak","Waterlekkage"],
  level:["High water level","Hoog waterpeil"], manual:["Help button","Hulpknop"],
};
const householdText = (ha,en,nl) => ha?.language?.startsWith("nl") ? nl : en;
const node = (tag, value) => { const el = document.createElement(tag); if(value) el.textContent=value; return el; };
const cardSymbols = {smoke:"smoke-detector-outline",co:"molecule-co",heat:"thermometer-alert",gas:"gas-cylinder",water:"water-alert",level:"waves-arrow-up",manual:"gesture-tap-button"};
const cardIcon = symbol => {
  const icon = node("ha-icon");
  icon.setAttribute("icon", "mdi:" + symbol);
  icon.setAttribute("aria-hidden", "true");
  return icon;
};
// Lovelace hosts these cards in light DOM. Scope every selector to our own card.
const dashboardStyles = `
.am-dash { --am-ink:var(--primary-text-color,#142d40); --am-muted:var(--secondary-text-color,#52677a); --am-surface:var(--ha-card-background,var(--card-background-color,#fff)); --am-line:var(--divider-color,#dfe7ed); --am-teal:#006e6b; --am-alert:#b31d32; --am-warn:#885100; display:block; min-width:0; border:1px solid var(--am-line); border-radius:var(--ha-card-border-radius,16px); background:var(--am-surface); color:var(--am-ink); overflow-wrap:anywhere; }
.am-dash.am-dark { --am-ink:var(--primary-text-color,#f3f7ff); --am-muted:var(--secondary-text-color,#b4c6db); --am-surface:var(--ha-card-background,var(--card-background-color,#162334)); --am-line:var(--divider-color,#2e4055); --am-teal:#72e3d1; --am-alert:#ff9b9f; --am-warn:#ffd08c; }
.am-dash { container:household / inline-size; }
:is(alarmmesh-family-card,alarmmesh-household-card)[data-am-theme]:not([data-am-theme=classic]) > .am-dash {
  --am-ink:var(--mesh-ink); --am-muted:var(--mesh-muted); --am-surface:var(--mesh-surface);
  --am-line:var(--mesh-line); --am-teal:var(--mesh-accent);
}
:is(alarmmesh-family-card,alarmmesh-household-card)[data-am-theme]:not([data-am-theme=classic]) > .am-dash[data-tone=quiet] .am-status {
  --am-tone:var(--mesh-ok);
}
.am-dash[data-tone=alarm] .am-reading[data-state=on] { padding:14px 0; gap:8px 12px; }
.am-dash .am-reading[data-state=on] strong { font-size:1.1em; }
.am-dash .am-reading[data-state=on] span { color:var(--am-alert); font-weight:600; }
.am-dash .am-reading button:enabled:hover { background:color-mix(in srgb,var(--am-teal) 10%,var(--am-surface)); }
@container household (min-width:460px) {
  .am-dash .am-readings .am-reading button { grid-column:3; grid-row:1; max-width:155px; }
}
.am-dash .am-body { padding:clamp(12px,3vw,20px); font-family:var(--ha-font-family-body,system-ui),sans-serif; line-height:1.45; }
.am-dash .am-title { display:flex; align-items:center; gap:9px; margin:0 0 12px; color:var(--am-ink); font-size:1.05rem; font-weight:650; letter-spacing:-.02em; }
.am-dash .am-title img { width:32px; height:32px; border-radius:9px; }
.am-dash .am-status { --am-tone:var(--am-teal); display:flex; align-items:center; gap:10px; padding:12px 14px; border-radius:10px; color:var(--am-tone); background:color-mix(in srgb,var(--am-tone) 10%,var(--am-surface)); font-size:1.1rem; }
.am-dash[data-tone=alarm] .am-status { --am-tone:var(--am-alert); }
.am-dash[data-tone=attention] .am-status { --am-tone:var(--am-warn); }
.am-dash .am-route,.am-dash .am-reading { display:grid; grid-template-columns:24px minmax(0,1fr) auto; gap:4px 10px; align-items:center; padding:10px 0; }
.am-dash .am-route { box-sizing:border-box; min-height:48px; color:var(--am-ink); text-decoration:none; }
.am-dash .am-route:hover span { text-decoration:underline; }
.am-dash .am-route + .am-route,.am-dash .am-reading + .am-reading { border-top:1px solid var(--am-line); }
.am-dash .am-route ha-icon,.am-dash .am-reading ha-icon { color:var(--am-teal); }
.am-dash .am-reading[data-state=on] ha-icon { color:var(--am-alert); }
.am-dash .am-reading span { display:block; color:var(--am-muted); font-size:.9rem; }
.am-dash .am-readings { list-style:none; padding:0; margin:8px 0; }
.am-dash .am-reading button { grid-column:2/-1; justify-self:start; min-height:44px; margin:4px 0; padding:5px 12px; font:inherit; font-weight:600; color:var(--am-teal); background:var(--am-surface); border:1px solid var(--am-line); border-radius:8px; cursor:pointer; }
.am-dash .am-reading button:disabled { color:var(--am-muted); cursor:default; }
.am-dash summary { min-height:44px; align-content:center; cursor:pointer; color:var(--am-warn); }
.am-dash :focus-visible { outline:2px solid currentColor; outline-offset:2px; }
@media(forced-colors:active) { .am-dash .am-status { border:1px solid CanvasText; } }`;
function dashboardFrame(ha, title, tone) {
  const card = node("ha-card"), body = node("div"), heading = node("h2", title), brand = node("img");
  card.className = ha?.themes?.darkMode ? "am-dash am-dark" : "am-dash";
  card.dataset.tone = tone;
  body.className = "am-body"; heading.className = "am-title";
  brand.src = "/alarmmesh-brand/icon.png?v=aurora"; brand.alt = ""; heading.prepend(brand);
  body.append(heading); card.append(node("style", dashboardStyles), body);
  return {card, body};
}
function statusLine(text, tone) {
  const line = node("strong", text);
  line.className = "am-status"; line.setAttribute("role","status");
  line.prepend(cardIcon(tone === "alarm" ? "bell-alert-outline" : tone === "attention" ? "alert-circle-outline" : "home-outline"));
  return line;
}
if(!customElements.get("alarmmesh-family-card")){
  customElements.define("alarmmesh-family-card",FamilyCard);
  (window.customCards ||= []).push({type:"alarmmesh-family-card",name:"AlarmMesh",description:"AlarmMesh · Melders / Detectors",preview:true});
}
class HouseholdEditor extends HTMLElement {
  set hass(value) { const first = !this.ha; this.ha=value; if(first) this.draw(); }
  setConfig(config) { this.config=config; this.draw(); }
  draw() {
    if(!this.ha || !this.config) return;
    this.replaceChildren();
    for (const [kind,[en,nl]] of Object.entries(householdTypes)) {
      const picker = node("ha-selector");
      picker.hass=this.ha; picker.label=householdText(this.ha,en,nl);
      const domains = ["smoke", "co", "water", "level"].includes(kind) ? ["binary_sensor", "sensor"] : "binary_sensor";
      picker.selector={entity:{multiple:true,domain:domains}};
      picker.value=this.config[kind] || [];
      picker.addEventListener("value-changed", event => {
        event.stopPropagation();
        this.config={...this.config,[kind]:event.detail.value || []};
        this.dispatchEvent(new CustomEvent("config-changed",{detail:{config:this.config},bubbles:true,composed:true}));
      });
      this.append(picker);
    }
  }
}
class HouseholdCard extends HTMLElement {
  appearance = new ThemePreference(this);
  static getConfigElement() { return node("alarmmesh-household-editor"); }
  static getStubConfig() { return {}; }
  getCardSize() { return 3; }
  setConfig(config) { this.config=config; this.signature=null; this.draw(); }
  set hass(value) {
    this.appearance.context(value);
    const previous = this.ha;
    const changed = previous?.connection !== value.connection;
    const userChanged = previous?.user?.id !== value.user?.id;
    if (previous && (changed || userChanged)) {
      this.beforeOfflineStates = previous.states;
      this.waitFresh = true;
      this.down = true;
      this.seen?.clear();
      this.signature = null;
    }
    this.ha=value;
    if(changed && this.isConnected) this.bind();
    if (!value.connection || value.connection.connected === false) {
      this.down = true;
      this.beforeOfflineStates = value.states;
      this.waitFresh = true;
    } else if (this.waitFresh && !this.offlineEvent && value.states && value.states !== this.beforeOfflineStates) {
      this.down=false; this.waitFresh=false; this.beforeOfflineStates=null;
    }
    this.draw();
  }
  connectedCallback() { this.appearance.connect(); this.bind(); this.draw(); }
  disconnectedCallback() { this.appearance.disconnect();
    this.unbind(); this.seen?.clear();
    this.down=true; this.waitFresh=true; this.beforeOfflineStates=this.ha?.states;
  }
  unbind() {
    this.conn?.removeEventListener("disconnected",this.offline);
    this.conn?.removeEventListener("ready",this.ready);
    this.conn=null;
  }
  bind() {
    this.unbind(); this.conn=this.ha?.connection; this.signature=null;
    this.offlineEvent=this.conn?.connected === false;
    this.down=!this.conn || this.offlineEvent || this.waitFresh;
    this.offline=()=>{
      this.down=true; this.offlineEvent=true; this.waitFresh=true; this.beforeOfflineStates=this.ha?.states;
      this.draw();
    };
    this.ready=()=>{
      this.offlineEvent=false; this.down=true; this.waitFresh=true;
      this.beforeOfflineStates=this.ha?.states; this.draw();
    };
    this.conn?.addEventListener("disconnected",this.offline);
    this.conn?.addEventListener("ready",this.ready);
  }
  draw() {
    if(!this.config || !this.ha) return;
    const say=(en,nl)=>householdText(this.ha,en,nl);
    const rows=[];
    for (const [kind,[en,nl]] of Object.entries(this.down ? {} : householdTypes)) {
      for (const id of Array.isArray(this.config[kind]) ? this.config[kind] : []) {
        const entity=this.ha.states?.[id];
        if(!entity || entity.attributes?.restored) { rows.push({state:"missing"});continue; }
        const raw=entity.state;
        const enumInput = id.startsWith("sensor.");
        let on = raw === "on", off = raw === "off";
        if (enumInput && kind === "level") {
          on = raw === "high";
          off = raw === "normal" || raw === "low";
        } else if (enumInput && (kind === "co" || kind === "water")) {
          on = raw === "alarm";
          off = raw === "normal";
        } else if (kind === "smoke") {
          on ||= raw === "alarm";
          off ||= raw === "normal";
        }
        // Use only area names available through this user's HA session and
        // only after checking that the entity itself can be read.
        const registry = this.ha.entities?.[id];
        const areaId = registry?.area_id || this.ha.devices?.[registry?.device_id]?.area_id;
        const area = this.ha.areas?.[areaId]?.name;
        const name = entity.attributes.friendly_name || id;
        rows.push({id,kind,name,area:area && area!==name ? area : null,label:say(en,nl),state:on?"on":off?"off":"missing",stamp:entity.last_changed});
      }
    }
    const names = new Map();
    for (const row of rows) {
      if (!row.id) continue;
      if (row.area) row.name += " · " + row.area;
      const key = row.kind + "|" + row.name;
      if (!names.has(key)) names.set(key,[]);
      names.get(key).push(row);
    }
    for (const group of names.values()) if (group.length > 1) {
      for (const row of group) row.name += " · " + row.id;
    }
    this.seen ||= new Map();
    const active=rows.filter(row=>row.state==="on");
    if (!this.down) {
      const current = new Map(active.map(row => [row.id, row.stamp]));
      for (const [id, stamp] of this.seen) if (current.get(id) !== stamp) this.seen.delete(id);
    }
    const signature=JSON.stringify([this.ha.language,this.ha.themes?.darkMode,Boolean(this.down),rows,[...this.seen]]);
    if(this.signature===signature) return;
    this.signature=signature;
    const focused = this.getRootNode()?.activeElement;
    const focusRow = focused && this.contains(focused) ? focused.closest("li")?.dataset.input : null;
    const focusSummary = focused?.tagName === "SUMMARY" && this.contains(focused);
    const wasOpen = this.querySelector("details")?.open;
    const missing=rows.filter(r=>r.state==="missing");
    const tone=active.length ? "alarm" : missing.length || !rows.length ? "attention" : "quiet";
    const {card, body}=dashboardFrame(this.ha,say("Household alarms","Alarmen in huis"),tone);
    this.replaceChildren(card);
    if(this.down){body.append(statusLine(say("Connection lost. Waiting for current readings.","Verbinding verbroken. Wachten op actuele meldingen."),tone));return;}
    if(!rows.length){body.append(node("p",say("Choose alarm inputs in the card editor.","Kies alarmingangen in de kaarteditor.")));return;}
    const summary=statusLine(active.length ? say("Active alarms","Actieve alarmen")+" · "+active.length :
      missing.length ? say("Some readings are unavailable","Sommige meldingen zijn onbeschikbaar") : say("No selected detector reports an alarm","Geen gekozen melder meldt alarm"),tone);
    body.append(summary);
    const renderRows = readings => {
      if (!readings.length) return;
      const list=node("ul");list.className="am-readings";
      for(const row of readings) {
        const item=node("li"), description=node("div");
        item.className="am-reading"; item.dataset.state=row.state;
        item.dataset.input=row.id;
        description.append(node("strong",row.name),node("span",row.label+" · "+(row.state==="on" ? say("Alarm","Alarm") : say("No alarm","Geen alarm"))));
        item.append(cardIcon(cardSymbols[row.kind]),description);
        if(row.state==="on" && row.stamp) {
          const seen=this.seen.get(row.id)===row.stamp;
          const button=node("button",seen?say("Seen on this screen","Gezien op dit scherm"):say("Mark as seen","Markeer als gezien"));
          button.setAttribute("aria-label", [button.textContent, row.label, row.name].join(" · "));
          button.disabled=seen;
          button.addEventListener("click",()=>{this.seen.set(row.id,row.stamp);this.draw();});item.append(button);
        }
        list.append(item);
      }
      body.append(list);
    };
    renderRows(active);
    if (missing.length) {
      const title = say("Unavailable readings","Onbeschikbare meldingen")+" · "+missing.length;
      const named = missing.filter(row=>row.name);
      if (named.length) {
        const details = node("details"), toggle = node("summary", title);
        details.append(toggle);
        details.open = Boolean(wasOpen);
        const list = node("ul");
        for (const row of named) list.append(node("li",row.name+" · "+row.label));
        details.append(list); body.append(details);
      } else body.append(node("p",title));
    }
    renderRows(rows.filter(r=>r.state==="off"));
    if (focusSummary || focusRow) {
      const item = [...body.querySelectorAll("li")].find(li=>li.dataset.input===focusRow);
      const target = focusSummary ? body.querySelector("summary") : item?.querySelector("button:not(:disabled)") || item;
      const next = target || summary;
      if (!["BUTTON","SUMMARY"].includes(next.tagName)) next.tabIndex=-1;
      next.focus({preventScroll:true});
    }
  }
}
if(!customElements.get("alarmmesh-household-card")){
  customElements.define("alarmmesh-household-editor",HouseholdEditor);
  customElements.define("alarmmesh-household-card",HouseholdCard);
  (window.customCards ||= []).push({type:"alarmmesh-household-card",name:"AlarmMesh · Household / Huisgenoten",description:"Read-only alarm inputs · Leesbare alarmstatus per melder",preview:true});
}
