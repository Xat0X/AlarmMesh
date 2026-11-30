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
    const nl=this.ha?.language?.startsWith("nl"), data=this.data;
    const card=document.createElement("ha-card"),content=document.createElement("div");
    content.style.padding="16px";card.header="AlarmMesh";
    let href;
    if(!this.admin)content.textContent=nl?"Beheerderstoegang vereist":"Administrator access required";
    else if(!data) content.textContent=nl?"Actuele situatie onbekend":"Current situation unknown";
    else {
      const smoke=data.sources.filter(s=>s.status==="SMOKE_REPORTED");
      const missing=data.sources.filter(s=>!["SMOKE_REPORTED","NO_SMOKE_REPORTED"].includes(s.status));
      const names=items=>items.map(s=>[s.name,s.area_name].filter(Boolean).join(" · ")).join(", ");
      if(smoke.length){content.textContent=(nl?"Rook gemeld · ":"Smoke reported · ")+names(smoke);
        const episode=data.automation?.episodes.find(e=>e.group_id==="notifications" && e.phase==="start" && e.origins.some(id=>smoke.some(s=>s.entity_id===id)));
        const origin=data.activity?.events.find(e=>e.kind==="source" && e.result==="SMOKE_REPORTED" && data.activity.source_incidents?.[e.source]===e.correlation && smoke.some(s=>s.entity_id===e.source));
        href=episode || origin?.correlation ? "/alarmmesh?incident="+encodeURIComponent(episode?.id || origin.correlation) : "/alarmmesh?view=incidents";
      }
      const activeHazards = [];
      for (const [key,en,nlName] of [["carbon_monoxide","CO","CO"],["heat","Heat","Hitte"],["gas","Combustible gas","Brandbaar gas"],["manual","Manual alarm","Handalarm"],["water_leak","Water leak","Waterlekkage"],["level","High water","Hoog waterpeil"]]) {
        for (const row of data[key]?.incidents || []) if (row.status === "active")
          activeHazards.push({label:(nl ? nlName : en)+" · "+row.name,id:row.id});
      }
      if (activeHazards.length) {
        if (smoke.length) content.textContent += " / ";
        content.textContent += activeHazards.map(item=>item.label).join(" / ");
        href ||= "/alarmmesh?incident="+encodeURIComponent(activeHazards[0].id);
      } else if (!smoke.length && missing.length){content.textContent=names(missing)+(nl?" · broninformatie ontbreekt":" · source information missing");href="/alarmmesh?source="+encodeURIComponent(missing[0].entity_id);}
      else if(!smoke.length) {content.textContent=data.sources.length ? data.sources.length+(nl?" melders · geen rook gemeld":" detectors · no smoke reported") : (nl?"Nog geen melders gekozen":"No detectors selected");href="/alarmmesh";}
    }
    if(href){const link=document.createElement("a");link.href=href;link.style.cssText="display:block;color:inherit";link.append(content);card.append(link);}else card.append(content);
    this.replaceChildren(card);
  }
}
if(!customElements.get("alarmmesh-family-card")){
  customElements.define("alarmmesh-family-card",FamilyCard);
  (window.customCards ||= []).push({type:"alarmmesh-family-card",name:"AlarmMesh",description:"AlarmMesh · Melders / Detectors",preview:true});
}

// Household dashboard card. Reads only the states that HA supplies to this user.
const householdTypes = {
  smoke: ["Smoke","Rook"], co:["Carbon monoxide","Koolmonoxide"], heat:["Heat","Hitte"],
  gas:["Combustible gas","Brandbaar gas"], water:["Water leak","Waterlekkage"],
  level:["High water level","Hoog waterpeil"], manual:["Help button","Hulpknop"],
};
const householdText = (ha,en,nl) => ha?.language?.startsWith("nl") ? nl : en;
const node = (tag, value) => { const el = document.createElement(tag); if(value) el.textContent=value; return el; };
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
    if (this.ha?.user?.id !== value.user?.id) this.seen=new Map();
    const changed=this.ha?.connection !== value.connection;
    this.ha=value;
    if (this.waitFresh && value.connection?.connected !== false && value.states && value.states !== this.beforeOfflineStates) {
      this.down=false; this.waitFresh=false; this.beforeOfflineStates=null;
    }
    if(changed && this.isConnected) this.bind();
    this.draw();
  }
  connectedCallback() { this.bind(); this.draw(); }
  disconnectedCallback() { this.unbind(); this.seen?.clear(); }
  unbind() {
    this.conn?.removeEventListener("disconnected",this.offline);
    this.conn?.removeEventListener("ready",this.ready);
    this.conn=null;
  }
  bind() {
    this.unbind(); this.conn=this.ha?.connection; this.signature=null; this.down=!this.conn || this.conn.connected === false;
    this.offline=()=>{
      this.down=true; this.waitFresh=false; this.beforeOfflineStates=this.ha?.states;
      this.draw();
    };
    this.ready=()=>{this.down=true;this.signature=null;this.waitFresh=true;this.draw();};
    this.conn?.addEventListener("disconnected",this.offline);
    this.conn?.addEventListener("ready",this.ready);
  }
  draw() {
    if(!this.config || !this.ha) return;
    const say=(en,nl)=>householdText(this.ha,en,nl);
    const rows=[];
    for (const [kind,[en,nl]] of Object.entries(householdTypes)) {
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
    const signature=JSON.stringify([this.ha.language,this.down,rows,[...this.seen]]);
    if(this.signature===signature) return;
    this.signature=signature;
    const card=node("ha-card"); card.header=say("Household alarms","Alarmen in huis");
    const body=node("div"); body.style.padding="0 16px 16px"; card.append(body);
    this.replaceChildren(card);
    if(this.down){body.append(node("p",say("Connection lost. Waiting for current readings.","Verbinding verbroken. Wachten op actuele meldingen.")));return;}
    if(!rows.length){body.append(node("p",say("Choose alarm inputs in the card editor.","Kies alarmingangen in de kaarteditor.")));return;}
    const active=rows.filter(r=>r.state==="on");
    const missing=rows.filter(r=>r.state==="missing").length;
    const summary=node("strong",active.length ? say("Active alarms","Actieve alarmen")+" · "+active.length :
      missing ? say("Some readings are unavailable","Sommige meldingen zijn onbeschikbaar") : say("No selected detector reports an alarm","Geen gekozen melder meldt alarm"));
    summary.setAttribute("role","status");body.append(summary);
    if(missing) body.append(node("p",say("Unavailable readings","Onbeschikbare meldingen")+" · "+missing));
    for (const row of rows.filter(r=>r.state!=="on")) this.seen.delete(row.id);
    for (const row of rows.filter(r=>r.state==="missing" && r.name)) {
      body.append(node("p",row.name+" · "+say("Reading unavailable","Melding onbeschikbaar")));
    }
    const list=node("ul");list.style.paddingInlineStart="1.25rem";
    for(const row of [...active,...rows.filter(r=>r.state==="off")]) {
      const item=node("li");item.style.marginBlock=".65rem";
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
  }
}
if(!customElements.get("alarmmesh-household-card")){
  customElements.define("alarmmesh-household-editor",HouseholdEditor);
  customElements.define("alarmmesh-household-card",HouseholdCard);
  (window.customCards ||= []).push({type:"alarmmesh-household-card",name:"AlarmMesh · Household / Huisgenoten",description:"Read-only alarm inputs · Leesbare alarmstatus per melder",preview:true});
}
