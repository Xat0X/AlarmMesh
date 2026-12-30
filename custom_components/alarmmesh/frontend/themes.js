// Local by default. Remote colour updates require explicit opt-in.
import {el,button} from "./ui.js?v=0.2.0-beta.23";
export const DEFAULT_THEME = "aurora";
const CHANGED = "alarmmesh-color-theme";
const themes = {
  aurora: {
    nl:"Poollicht", en:"Aurora",
    light: {
      bg:"#f1f3fc",surface:"#ffffff",raised:"#f7f8ff",soft:"#e8ebfa",field:"#ffffff",
      line:"#d8def2",strong:"#b9c3e3",ink:"#182043",muted:"#505c80",accent:"#5140b8",
      on:"#ffffff",tint:"#ece9ff",ok:"#076950",water:"#096786",warm:"#944919",focus:"#3b4ec1"
    },
    dark: {
      bg:"#0a1021",surface:"#171e36",raised:"#202944",soft:"#282f4f",field:"#10162b",
      line:"#303b59",strong:"#52648a",ink:"#f2f4ff",muted:"#b2bfdf",accent:"#beb0ff",
      on:"#211753",tint:"#312c59",ok:"#63e4bc",water:"#6cd7ff",warm:"#ffbe84",focus:"#a5caff"
    }
  },
  dune: {
    nl:"Duin & den", en:"Dune & Pine",
    light: {
      bg:"#f5f3eb",surface:"#fffefa",raised:"#f8faf2",soft:"#e9eee2",field:"#fffefa",
      line:"#d9e0d4",strong:"#b2c5b9",ink:"#1d362c",muted:"#506659",accent:"#196347",
      on:"#ffffff",tint:"#dfeeda",ok:"#206344",water:"#206579",warm:"#954e20",focus:"#176049"
    },
    dark: {
      bg:"#121d1a",surface:"#20312b",raised:"#293d34",soft:"#32463e",field:"#17251f",
      line:"#3a5045",strong:"#5b7569",ink:"#f7f5e8",muted:"#bdd1c1",accent:"#afde98",
      on:"#1a321f",tint:"#354f37",ok:"#abdda4",water:"#7bd6dc",warm:"#ffbb82",focus:"#d1f6b8"
    }
  },
  graphite: {
    nl:"Grafiet & goud", en:"Graphite & Gold",
    light: {
      bg:"#f3f3f1",surface:"#ffffff",raised:"#fafaf9",soft:"#ebebeb",field:"#ffffff",
      line:"#dbdde0",strong:"#bfc1c6",ink:"#171b20",muted:"#515962",accent:"#795000",
      on:"#ffffff",tint:"#fff0c8",ok:"#116542",water:"#176388",warm:"#795000",focus:"#6b4700"
    },
    dark: {
      bg:"#111214",surface:"#1d1e22",raised:"#26272c",soft:"#303136",field:"#16171a",
      line:"#38393f",strong:"#555860",ink:"#f6f5f1",muted:"#bec4cd",accent:"#ffd16a",
      on:"#29200e",tint:"#463815",ok:"#7ddcb3",water:"#84ccf8",warm:"#ffd16a",focus:"#ffdd88"
    }
  },
  classic: {
    nl:"Klassiek", en:"Classic",
    // The existing stylesheets own the original palette. These values draw its preview.
    light:{bg:"#f3f6f9",surface:"#ffffff",accent:"#006e6b",ok:"#086b59"},
    dark:{bg:"#0d1521",surface:"#162334",accent:"#72e3d1",ok:"#74dfc3"}
  }
};

function valid(value) {
  return typeof value === "string" && Object.hasOwn(themes,value);
}

export class ThemePreference {
  constructor(host) {
    this.host = host;
    this.value = DEFAULT_THEME;
    this.storageChanged = event => {
      if (this.key && (event.key === this.key || event.key === this.key+":motion" || event.key === null)) this.read();
    };
    this.localChanged = event => {
      if (this.key && event.detail === this.key) this.read();
    };
  }
  connect() {
    window.addEventListener("storage",this.storageChanged);
    window.addEventListener(CHANGED,this.localChanged);
    if (!this.temporary) this.read();
  }
  disconnect() {
    window.removeEventListener("storage",this.storageChanged);
    window.removeEventListener(CHANGED,this.localChanged);
  }
  context(ha) {
    const id = ha?.user?.id;
    const key = id ? "alarmmesh:theme:v1:" + id : null;
    const dark = Boolean(ha?.themes?.darkMode);
    if (this.key === key && this.dark === dark) return;
    this.dark = dark;
    if (this.key !== key) {
      this.sync=false;this.syncSerial=0;this.revision=null;
      this.key = key;
      this.motionTemporary=false;
      this.read();
    } else this.apply();
  }
  read() {
    let saved;
    this.temporary = false;
    try { if (this.key) saved = globalThis.localStorage?.getItem(this.key); }
    catch { this.temporary = true; }
    this.value = valid(saved) ? saved : DEFAULT_THEME;
    if (!this.motionTemporary) {
      let motion;
      try { if(this.key) motion=globalThis.localStorage?.getItem(this.key+":motion"); } catch {}
      this.host.dataset.motion=["reduced","off"].includes(motion) ? motion : "auto";
    }
    this.apply();
  }
  motion(value) {
    if (!["auto","reduced","off"].includes(value)) return;
    this.host.dataset.motion=value;
    this.motionTemporary=true;
    try {
      if (this.key) {
        globalThis.localStorage.setItem(this.key+":motion",value);
        this.motionTemporary=false;
      }
    } catch { /* The preference still applies in this panel. */ }
    this.apply();
    if (!this.motionTemporary) this.saved(".motion-choice");
  }
  saved(target) {
    const node=this.host.shadowRoot?.querySelector(".theme-picker "+target);
    if (!node) return;
    node.classList.add("saved-once");
    node.onanimationend=()=>node.classList.remove("saved-once");
  }
  restoreAccount(){
    try{if(this.key&&localStorage.getItem(this.key+":sync")==="1")this.exchange(false);}
    catch{/* Device only. */}
  }
  async exchange(save){
    const key=this.key, serial=++this.syncSerial,host=this.host,ha=host._hass,generation=host.generation;
    if(!key||!ha?.user?.is_admin)return;
    const current=()=>this.key===key&&this.syncSerial===serial&&host.generation===generation;
    const type="alarmmesh/appearance";
    const nl=ha.language?.startsWith("nl");
    this.pending=true;
    try{
      const data=await ha.callWS({type});
      if(!current())return;
      if(save&&this.revision!=null&&this.revision!==data.revision)throw Error();
      const item=save?await ha.callWS({type,theme:this.value,revision:data.revision}):data;
      if(!current())return;
      this.revision=item.revision;
      if(!valid(item.theme)){
        this.tell?.(nl?"Nog geen accountthema. Bewaar eerst je keuze.":"No account theme yet. Save your choice first.");return;
      }
      localStorage.setItem(key+":sync","1");this.sync=true;
      if(!save)this.choose(item.theme,true);
      this.tell?.(nl?"Thema gekoppeld aan je account.":"Theme linked to your account.");
    }catch{
      if(current()){
        this.sync=false;
        try{localStorage.removeItem(key+":sync");}catch{}
        this.tell?.(nl?"Lokaal gebleven. Haal de accountkeuze opnieuw op.":"Kept locally. Reload the account preference.");
      }
    }finally{if(current())this.pending=false;}
  }
  syncControls(box,nl){
    const info=el("small");info.setAttribute("role","status");
    this.tell=msg=>info.textContent=msg;
    this.tell(this.sync?(nl?"Thema gekoppeld aan je account.":"Theme linked to your account."):(nl?"Alleen op dit toestel. Bewaren vervangt je accountthema.":"This device only. Saving replaces your account theme."));
    box.append(el("strong",nl?"Kleurenthema op andere toestellen":"Theme on other devices"),info,
      button(nl?"Bewaar en synchroniseer":"Save and sync",()=>this.exchange(true),"button"),
      button(nl?"Haal accountthema op":"Load account theme",()=>this.exchange(false),"button"),
      button(nl?"Alleen dit toestel":"This device only",()=>{
        this.syncSerial++;this.sync=false;this.pending=false;this.revision=null;
        try{localStorage.removeItem(this.key+":sync");}catch{}
        this.tell(nl?"Synchronisatie uit.":"Sync off.");
      },"button"));
  }
  choose(value,remote=false) {
    if (!valid(value)) return;
    this.value = value;
    this.temporary = true;
    if (this.key) {
      try {
        globalThis.localStorage.setItem(this.key,value);
        this.temporary = false;
      } catch { /* Keep the preview in this panel when browser storage is blocked. */ }
    }
    this.apply();
    if (!this.temporary && !remote) this.saved(".theme-note");
    if (!this.temporary) window.dispatchEvent(new CustomEvent(CHANGED,{detail:this.key}));
    if(!remote){
      if(this.sync)this.exchange(true);
      else this.syncSerial++;
    }
  }
  apply() {
    // Update only the host. A palette change must not rebuild a dialog, lose focus or rebind HA.
    const host = this.host;
    const mode = this.dark ? "dark" : "light";
    const palette = themes[this.value][mode];
    if (this.applied !== palette) {
      host.dataset.amTheme = this.value;
      for (const token of Object.keys(themes.aurora.light)) {
        const name = "--mesh-" + token;
        if (this.value === "classic") host.style.removeProperty(name);
        else host.style.setProperty(name,palette[token]);
      }
      this.applied = palette;
    }
    const picker = host.shadowRoot?.querySelector(".theme-picker");
    if (picker) this.updatePicker(picker);
  }
  updatePicker(picker) {
    const nl = picker.lang === "nl";
    const current = themes[this.value];
    picker.querySelector(".theme-current").textContent = nl ? current.nl : current.en;
    picker.querySelector(".theme-disc").style.backgroundColor = current[this.dark ? "dark" : "light"].accent;
    for (const control of picker.querySelectorAll("input")) control.checked = control.value === this.value;
    const motion=picker.querySelector(".motion-choice select");
    if (motion) {
      for (const option of motion.options) option.selected=option.value===(this.host.dataset.motion || "auto");
      picker.querySelector(".motion-note").textContent=this.motionTemporary ?
        (nl?"Alleen tijdens dit bezoek.":"Only for this visit.") :
        (nl?"Op dit toestel. Automatisch volgt de systeeminstelling.":"On this device. Automatic follows the system setting.");
    }
    const note = picker.querySelector(".theme-note");
    note.classList.toggle("warning-text",this.temporary);
    note.textContent = this.temporary
      ? (nl ? "Opslaan lukt niet. Deze keuze geldt zolang dit paneel open is." : "Could not save. This choice lasts while the panel stays open.")
      : (nl ? "Voor jouw account op dit toestel. Licht en donker volgen Home Assistant." : "For your account on this device. Light and dark follow Home Assistant.");
  }
}

export function themePicker(preference,nl) {
  const language = nl ? "nl" : "en";
  const make = (tag,cls,text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text) node.textContent = text;
    return node;
  };
  const title = nl ? "Kleurenthema en beweging" : "Colour theme and motion";
  const picker = make("details","theme-picker");
  picker.lang = language;
  const summary = make("summary");
  summary.dataset.sticky = "theme-picker";
  summary.append(make("span","theme-disc"),make("strong",null,title),make("span","theme-current"));
  const group = make("fieldset","theme-options");
  group.setAttribute("aria-label",title);
  for (const [id,theme] of Object.entries(themes)) {
    const label = make("label","theme-choice");
    const control = make("input");
    control.type = "radio";
    control.name = "alarmmesh-theme";
    control.value = id;
    control.dataset.sticky = "theme-" + id;
    control.addEventListener("change",()=>{
      if (control.checked && picker.isConnected) preference.choose(id);
    });
    const sample = make("span","theme-sample");
    sample.dataset.scheme = id;
    sample.setAttribute("aria-hidden","true");
    for (const mode of ["light","dark"]) {
      for (const key of ["bg","surface","accent","ok"]) {
        sample.style.setProperty("--" + mode + "-" + key,theme[mode][key]);
      }
    }
    sample.append(make("span"),make("span"));
    const name = make("span","theme-name",theme[language]);
    if (id === DEFAULT_THEME) name.append(make("small",null,nl ? "Standaard" : "Default"));
    label.append(sample,control,name);
    group.append(label);
  }
  const note = make("p","theme-note");
  note.setAttribute("role","status");
  picker.append(summary,group,note);
  const motion=make("label","motion-choice",nl?"Beweging":"Motion");
  const select=make("select");
  for (const [value,text] of [["auto",nl?"Automatisch":"Automatic"],["reduced",nl?"Verminderd":"Reduced"],["off",nl?"Uit":"Off"]]) {
    const option=make("option",null,text);
    option.value=value;
    select.append(option);
  }
  select.onchange=()=>preference.motion(select.value);
  const hint=make("small","motion-note");
  hint.setAttribute("role","status");
  motion.append(select,hint);
  picker.append(motion);
  preference.updatePicker(picker);
  return picker;
}
