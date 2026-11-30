/* The same authenticated snapshot as the admin panel. Drop it on disconnect,
 * user changes or unload, including when an older subscription resolves late. */
class FamilyCard extends HTMLElement {
  static getStubConfig() { return {}; }
  getCardSize() { return 2; }
  setConfig() { this.draw(); }
  set hass(value) {
    const changed=this.ha?.connection!==value.connection || this.ha?.user?.id!==value.user?.id || this.admin!==value.user?.is_admin;
    const languageChanged=this.ha?.language!==value.language;
    this.ha=value; this.admin=value.user?.is_admin;
    if(changed && this.isConnected)this.bind();
    else if(languageChanged)this.draw();
  }
  connectedCallback() { this.bind(); }
  disconnectedCallback() { this.unbind(); }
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
    let summary;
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
        const symbol = {co:"molecule-co", heat:"thermometer-alert", gas:"gas-cylinder", water:"water-alert", level:"waves-arrow-up", manual:"gesture-tap-button"}[kind];
        for (const row of active) links.push([location(label, location(row.name, row.area)), incidentUrl(row.id), symbol]);
        for (const source of hazard.sources) {
          hazardCount++;
          const description = location(label, location(source.name, source.area));
          if (source.state === "on" && !active.some(row => row.source === source.key))
            links.push([description, "/alarmmesh", symbol]);
          if (!["on", "off"].includes(source.state)) missing.push(description);
        }
      }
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
    const signature = JSON.stringify([summary, links]);
    if (signature === this.signature) return;
    this.signature = signature;
    const card = node("ha-card"), content = node("div");
    card.header = "AlarmMesh";
    content.style.cssText = "padding:0 16px 16px;overflow-wrap:anywhere";
    content.append(node("strong", summary));
    for (const [label, href, symbol] of links) {
      const link = node("a"), icon = node("ha-icon");
      icon.setAttribute("icon", "mdi:" + symbol);
      icon.setAttribute("aria-hidden", "true");
      icon.style.flex = "0 0 24px";
      link.href = href;
      link.style.cssText = "display:flex;align-items:center;gap:12px;min-height:44px;padding-block:2px;color:var(--primary-text-color,inherit);border-bottom:1px solid var(--divider-color,#8593a044);text-underline-offset:3px";
      link.append(icon, node("span", label));
      content.append(link);
    }
    card.append(content);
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
      picker.selector={entity:{multiple:true,domain:(kind==="level" ? "sensor" : kind==="smoke" ? ["binary_sensor","sensor"] : "binary_sensor")}};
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
  static getConfigElement() { return node("alarmmesh-household-editor"); }
  static getStubConfig() { return {}; }
  getCardSize() { return 3; }
  setConfig(config) { this.config=config; this.signature=null; this.draw(); }
  set hass(value) {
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
  connectedCallback() { this.bind(); this.draw(); }
  disconnectedCallback() {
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
        const on=kind==="level" ? raw==="high" : raw==="on" || (kind==="smoke" && raw==="alarm");
        const off=kind==="level" ? ["normal","low"].includes(raw) : raw==="off" || (kind==="smoke" && raw==="normal");
        rows.push({id,kind,name:entity.attributes.friendly_name || id,label:say(en,nl),state:on?"on":off?"off":"missing",stamp:entity.last_changed});
      }
    }
    this.seen ||= new Map();
    const active=rows.filter(row=>row.state==="on");
    if (!this.down) {
      const current = new Map(active.map(row => [row.id, row.stamp]));
      for (const [id, stamp] of this.seen) if (current.get(id) !== stamp) this.seen.delete(id);
    }
    const signature=JSON.stringify([this.ha.language,Boolean(this.down),rows,[...this.seen]]);
    if(this.signature===signature) return;
    this.signature=signature;
    const focused = this.getRootNode()?.activeElement;
    const focusRow = focused && this.contains(focused) ? focused.closest("li")?.dataset.input : null;
    const focusSummary = focused?.tagName === "SUMMARY" && this.contains(focused);
    const wasOpen = this.querySelector("details")?.open;
    const card=node("ha-card"); card.header=say("Household alarms","Alarmen in huis");
    const body=node("div"); body.style.cssText="padding:0 16px 16px;overflow-wrap:anywhere"; card.append(body);
    this.replaceChildren(card);
    if(this.down){body.append(node("p",say("Connection lost. Waiting for current readings.","Verbinding verbroken. Wachten op actuele meldingen.")));return;}
    if(!rows.length){body.append(node("p",say("Choose alarm inputs in the card editor.","Kies alarmingangen in de kaarteditor.")));return;}
    const missing=rows.filter(r=>r.state==="missing");
    const summary=node("strong",active.length ? say("Active alarms","Actieve alarmen")+" · "+active.length :
      missing.length ? say("Some readings are unavailable","Sommige meldingen zijn onbeschikbaar") : say("No selected detector reports an alarm","Geen gekozen melder meldt alarm"));
    summary.setAttribute("role","status");body.append(summary);
    const renderRows = readings => {
      if (!readings.length) return;
      const list=node("ul");list.style.paddingInlineStart="1.25rem";
      for(const row of readings) {
        const item=node("li");item.style.marginBlock=".65rem";
        item.dataset.input=row.id;
        item.append(node("strong",row.name),node("span"," · "+row.label+" · "+(row.state==="on" ? say("Alarm","Alarm") : say("Clear","Vrij gemeld"))));
        if(row.state==="on" && row.stamp) {
          const seen=this.seen.get(row.id)===row.stamp;
          const button=node("button",seen?say("Seen on this screen","Gezien op dit scherm"):say("Mark as seen","Markeer als gezien"));
          button.style.cssText="display:block;min-height:44px;margin-top:4px";button.disabled=seen;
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
        toggle.style.cssText="min-height:44px;align-content:center;cursor:pointer";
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
