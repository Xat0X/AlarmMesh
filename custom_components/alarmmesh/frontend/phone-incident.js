import { ThemePreference } from "./themes.js?v=0.2.0-beta.23";
// A signed-in family member can read the specific alert within their HA permissions.
const labels = {
  en:{title:"Incident from your notification",loading:"Loading this incident…",offline:"Connection lost. Waiting for current information.",missing:"This incident is unavailable or you do not have access to its detector.",active:"Incident open",cleared:"Incident cleared",retained:"Recorded incident",smoke:"Smoke",co:"Carbon monoxide",heat:"Heat",gas:"Gas",manual:"Manual alarm",water:"Water leak",level:"Water level",start:"Reported",end:"Cleared",dashboard:"Open dashboard",details:"View incident details",unknown:"Detector reading unavailable"},
  nl:{title:"Incident uit je melding",loading:"Incident laden…",offline:"Verbinding verbroken. Wachten op actuele informatie.",missing:"Dit incident is niet beschikbaar of je hebt geen toegang tot de melder.",active:"Incident open",cleared:"Incident vrijgegeven",retained:"Eerder vastgelegd incident",smoke:"Rook",co:"Koolmonoxide",heat:"Hitte",gas:"Gas",manual:"Handmatig alarm",water:"Waterlekkage",level:"Waterniveau",start:"Gemeld",end:"Vrijgegeven",dashboard:"Open dashboard",details:"Bekijk incidentdetails",unknown:"Melder geeft geen bruikbare status"},
};
import { elapsed, refreshElapsed, hazardIcons, icon } from "./ui.js?v=0.2.0-beta.23";

const element = (tag, text) => {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  return node;
};
class PhoneIncident extends HTMLElement {
  constructor() {
    super(); this.attachShadow({mode:"open"});
    this.appearance = new ThemePreference(this);
    this.locationChanged = () => this.sync();
    this.disconnected = () => {this.reset(); this.status = "offline"; this.draw();};
    this.ready = () => this.sync(true);
  }
  set hass(value) {this.ha = value; this.appearance.context(value); if (this.isConnected) this.sync();}
  connectedCallback() {
    this.appearance.connect();
    window.addEventListener("popstate", this.locationChanged);
    window.addEventListener("location-changed", this.locationChanged);
    this.sync(true);
  }
  disconnectedCallback() {
    this.appearance.disconnect();
    window.removeEventListener("popstate", this.locationChanged);
    window.removeEventListener("location-changed", this.locationChanged);
    this.detach(); this.reset(); clearTimeout(this.elapsedTimer);
  }
  detach() {
    this.conn?.removeEventListener("ready",this.ready);
    this.conn?.removeEventListener("disconnected",this.disconnected);
    this.conn = null;
  }
  reset() {
    this.ticket = {};
    if (this.stop) Promise.resolve(this.stop()).catch(() => {});
    this.stop = null; this.value = null;
  }
  sync(force = false) {
    const conn = this.ha?.connection, id = new URLSearchParams(window.location.search).get("incident");
    const changed = this.conn !== conn || this.id !== id || this.user !== this.ha?.user?.id;
    if (force || changed) {
      this.reset(); this.detach();
      this.conn = conn; this.id = id; this.user = this.ha?.user?.id;
      conn?.addEventListener("ready",this.ready);
      conn?.addEventListener("disconnected",this.disconnected);
      this.status = !id || id.length > 80 ? "missing" : !conn || conn.connected === false ? "offline" : "loading";
      if (this.status === "loading") this.subscribe(conn,id,this.ticket);
    }
    this.draw();
  }
  async subscribe(conn,id,ticket) {
    try {
      const stop = await conn.subscribeMessage(value => {
        if (this.ticket !== ticket) return;
        this.value = value; this.status = value ? "ready" : "missing"; this.draw();
      }, {type:"alarmmesh/phone_incident",incident:id}, {resubscribe:false});
      if (this.ticket !== ticket) await stop(); else this.stop = stop;
    } catch {if (ticket === this.ticket) {this.value = null; this.status = "offline"; this.draw();}}
  }
  draw() {
    const lang = this.ha?.language || "en", t = lang.startsWith("nl") ? labels.nl : labels.en;
    const signature = JSON.stringify([lang,this.ha?.themes?.darkMode,this.ha?.user?.is_admin,this.id,this.status,this.value]);
    if (this.signature === signature) return;
    this.signature = signature;
    clearTimeout(this.elapsedTimer);
    const css = this.shadowRoot.querySelector("link") || element("link");
    css.rel = "stylesheet";
    css.href = "/alarmmesh-assets/phone-incident.css?v=0.2.0-beta.23";
    const main = element("main"), heading = element("h1",t.title);
    main.classList.toggle("dark", Boolean(this.ha?.themes?.darkMode));
    const logo = element("img"); logo.src = "/alarmmesh-brand/icon.png?v=aurora"; logo.alt = ""; logo.width = logo.height = 36;
    heading.prepend(logo);
    main.append(heading);
    const focused = this.shadowRoot.activeElement?.dataset?.destination;
    const previous = this.shadowRoot.querySelector("main");
    if (previous) previous.replaceWith(main);
    else this.shadowRoot.append(css,main);
    const value = this.value;
    if (!value) {
      const state = element("p", t[this.status] || t.loading); state.setAttribute("role","status"); main.append(state);
      return;
    }
    const card = element("article"); card.dataset.status = value.status;
    const state = element("p", t[value.status]);
    state.prepend(icon(value.status === "active" ? "alarm-light-outline" : value.status === "cleared" ? "restore" : "history"));
    const title = element("h2",t[value.kind]);
    title.prepend(icon(hazardIcons[value.kind] || "fire"));
    card.append(state,title);
    card.setAttribute("aria-live","polite");
    const list = element("ul");
    for (const source of value.sources) {
      const li = element("li"); li.append(element("strong",source.name));
      if (source.area) li.append(element("span",source.area));
      list.append(li);
    }
    card.append(list);
    if (value.status === "active" && value.reading && !["on","off"].includes(value.reading)) card.append(element("p",t.unknown));
    if (value.status==="active" && value.kind==="water") {
      card.append(element("p",lang.startsWith("nl")?"Het incident blijft open tot de sensor droog meldt.":"This incident stays open until the sensor reports dry."));
    }
    for (const [label, stamp] of [[t.start,value.started],[t.end,value.ended]]) {
      if (!Number.isFinite(Date.parse(stamp))) continue;
      const time = element("time",label + " · " + new Date(stamp).toLocaleString(lang, {
        dateStyle:"medium", timeStyle:"short", timeZone:this.ha?.config?.time_zone
      }));
      time.dateTime = stamp;
      if (label === t.start && value.status === "active") time.append(elapsed(stamp));
      card.append(time);
    }
    main.append(card);
    refreshElapsed(this);
    if (this.ha?.user?.is_admin) {
      const details = element("a",t.details); details.dataset.destination = "incident"; details.href = "/alarmmesh?incident=" + encodeURIComponent(this.id); main.append(details);
    }
    const back = element("a",t.dashboard); back.dataset.destination = "dashboard"; back.href = value.dashboard; main.append(back);
    if (focused) main.querySelector(`a[data-destination="${focused}"]`)?.focus({preventScroll:true});
  }
}
if (!customElements.get("alarmmesh-phone-incident")) customElements.define("alarmmesh-phone-incident",PhoneIncident);
