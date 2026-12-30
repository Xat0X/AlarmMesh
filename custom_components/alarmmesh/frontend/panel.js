import { ThemePreference, themePicker } from "./themes.js?v=0.2.0-beta.23";
import { startButton, startGuide, guideTitle } from "./getting-started.js?v=0.2.0-beta.23";
import { checkButton, homeCheck } from "./home-check.js?v=0.2.0-beta.23";
import { exercise, careView, hazardExercise, practiceChoice } from "./family.js?v=0.2.0-beta.23";
import { trendDialog, displayPrefs, historyText, openTrend, patchReadings, observeMetrics } from "./climate-history.js?v=0.2.0-beta.23";
import { climateText, syncLayout, renderClimate, unavailableReadings, climateDialog, addDetectorDialog, climateChoices, waterGuide, climateIndex, openReading } from "./climate.js?v=0.2.0-beta.23";
import { TEXT } from "./translations.js?v=0.2.0-beta.23";
import { deviceReportView } from "./device-reports.js?v=0.2.0-beta.23";
import { Drafts } from "./drafts.js?v=0.2.0-beta.23";

import { normalSearch, searchTerms, elapsed, refreshElapsed, activeReadings, hazardKeys, hazardIcons, kindIcons, stateIcons, stateLabels, hazardData, otherSources, el, icon, button } from "./ui.js?v=0.2.0-beta.23";
import { withGroups } from "./groups.js?v=0.2.0-beta.23";
import { withPhones } from "./phones.js?v=0.2.0-beta.23";

import { withHome } from "./home.js?v=0.2.0-beta.23";
import { withDevices } from "./devices.js?v=0.2.0-beta.23";
import { withActivity } from "./activity.js?v=0.2.0-beta.23";
import { withIncidents } from "./incidents.js?v=0.2.0-beta.23";
Object.assign(TEXT.nl, climateText.nl, historyText.nl, {openMaintenance:"Bekijk onderhoud", waitingForReading:"Nog geen actuele gegevens van Home Assistant. Je kunt wachten of opnieuw proberen."});
Object.assign(TEXT.en, climateText.en, historyText.en, {openMaintenance:"View maintenance", waitingForReading:"Still waiting for live data from Home Assistant. You can wait or retry."});
const mainPages = [
  ["overview", "home-outline"], ["devices", "scan-helper"],
  ["groups", "vector-polyline"], ["activity", "history"],
];
const pageIcons = {
  ...Object.fromEntries(mainPages), climate:"home-thermometer-outline", rooms:"floor-plan", phones:"cellphone", settings:"cog-outline",
  maintenance:"wrench-outline", catalog:"help-circle-outline", matterHelp:"connection",
  diagnostics:"clipboard-text-outline", incidents:"bell-outline",
};
const pageLabel = {overview:"homeTab", groups:"groupsTab", activity:"logTab", phones:"phonesTab"};
// Subviews share their parent's tab; "rooms" and "phones" are reached through a view toggle.
const toggledViews = {devices:["devices", "rooms"], rooms:["devices", "rooms"], groups:["groups", "phones"], phones:["groups", "phones"]};
const parentPage = { climate:"devices", rooms: "devices", phones: "groups", maintenance: "overview", incidents: "overview",
  matterHelp: "settings", catalog: "settings", diagnostics: "settings" };
const panelViews = new Set(["settings", ...mainPages.map(([page]) => page), ...Object.keys(parentPage)]);

// Compare stable keys during a live refresh only. Navigation and real alarms
// always paint immediately without a highlight.
function highlightChanges(before, after, page) {
  const pulse=node=>node?.classList.add("updated-once");
  const rows=(host,selector)=>[...host.querySelectorAll(selector)];
  if (page==="overview") {
    const current=after.querySelector(".status-board");
    if (current && before.querySelector(".status-board")?.dataset.state!==current.dataset.state) pulse(current);
    const rooms=new Map(rows(before,".floor-room[data-sticky]").map(r=>[r.dataset.sticky,r.dataset.state]));
    for (const r of rows(after,".floor-room[data-sticky]")) if (rooms.has(r.dataset.sticky) && rooms.get(r.dataset.sticky)!==r.dataset.state) pulse(r);
  } else if (page==="maintenance") {
    const batteries=new Map(rows(before,".maintenance-device").map(d=>[d.dataset.source,d.querySelector(".battery-summary")?.textContent]));
    for (const d of rows(after,".maintenance-device")) {
      const meter=d.querySelector(".battery-summary");
      if (meter && batteries.has(d.dataset.source) && batteries.get(d.dataset.source)!==meter.textContent) pulse(meter);
    }
  } else if (page==="activity") {
    const latest=before.querySelector(".activity-row time")?.dateTime;
    if (latest) for (const row of rows(after,".activity-row").slice(0,3))
      if (Date.parse(row.querySelector("time")?.dateTime)>Date.parse(latest)) pulse(row);
  }
}

export class AlarmMeshPanel extends withGroups(withPhones(withIncidents(withActivity(withDevices(withHome(HTMLElement)))))) {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this.page = "overview";
    this.appearance = new ThemePreference(this);
    this.shadowRoot.addEventListener("focusin", event => {
      if (event.target !== this.offscreenRefresh) this.scheduleFocusCheck();
    });
    this.resizePanel = () => {
      const viewport = globalThis.visualViewport;
      // Do not counteract pinch zoom. Keyboard resizing happens at normal scale.
      if (viewport && Math.abs(viewport.scale - 1) > .01) return;
      const height = viewport?.height || globalThis.innerHeight;
      if (!(height > 0) || !this.isConnected) return;
      // A WebView may restore full height before clearing the keyboard's pan.
      // Bound the *bottom* as well as the height. Never add a stale offset to a full screen.
      const layoutHeight = globalThis.innerHeight || height;
      const top = Math.max(0, Math.min(viewport?.offsetTop || 0, layoutHeight - height));
      const shell = this.shadowRoot.querySelector(".shell")?.getBoundingClientRect?.();
      const inset = shell?.top ?? 0;
      let bottom = Math.min(layoutHeight, top + height);
      const mobile = shell && shell.width < 700;
      if (mobile) {
        for (const host of this.panelHosts || []) {
          const box = host.getBoundingClientRect();
          const edge = box.top + host.clientTop + host.clientHeight;
          // An auto-sized wrapper follows the panel itself. Only constrain it
          // after actual clipping, so it can grow again when the keyboard closes.
          if (edge <= inset || (!this.clippingHosts.has(host) && edge >= shell.bottom - .5)) continue;
          if (getComputedStyle(host).overflowY === "visible") continue;
          this.clippingHosts.add(host);
          bottom = Math.min(bottom, edge);
        }
      }
      let changed = false;
      const set = (key, value) => {
        const px = value + "px";
        if (this.style.getPropertyValue(key) === px) return;
        this.style.setProperty(key, px);
        changed = true;
      };
      set("--panel-bottom", bottom);
      set("--visible-top", top);
      set("--panel-inset", mobile ? inset : 0);
      // Rechecking unchanged bounds must not scroll back to an old search field.
      if (mobile && changed) this.scheduleFocusCheck();
    };
    this.queueResize = () => {
      if (!this.isConnected || this.resizeFrame != null) return;
      this.resizeFrame = globalThis.requestAnimationFrame?.(() => {
        this.resizeFrame = null;
        this.resizePanel();
      });
    };
    this.data = null;
    this.transport = "loading";
    this.generation = 0;
    this.groupStopResults = new Map();
    this.detail = null;
    let storage;try{storage=globalThis.localStorage;}catch{storage=null;}this.drafts=new Drafts(storage);
    this.deviceFilters = {floor:"", by:"", kind:"", name:"", room:"", group:"", provider:"", status:"", maintenance:""};
    this.activityFilters = {q:"", room:"", floor:"", alarm:"", source:"", group:"", kind:"", result:"", category:""};
    this.onDisconnected = () => {
      clearTimeout(this.readingTimeout);
      if (this.data) this.lastReading = {at:this.lastUpdate, smoke:this.data.sources.filter(s => s.status === "SMOKE_REPORTED").map(s => this.sourceName(s.entity_id)), count:this.data.sources.length + otherSources(this.data).length, hazards:this.liveAlarmLabels(false)};
      this.generation++; this.unsubscribe?.()?.catch?.(() => {}); this.unsubscribe = null; this.data = null; this.diagnostics = null; this.recentReadings?.clear(); this.transport = "offline"; this.refreshPhoneExamples?.(); this.offlineDraft(); this.updateTestResult(); this.render(); };
    this.onReady = () => this.subscribe();
    this.onIncidentLocation = event => {
      if (event === this.ownNavigationEvent) return;
      if (window.location?.pathname.replace(/\/$/, "") !== "/alarmmesh") return;
      this.readLocation();
      this.returnSource = null;
      this.go(this.page, false);
      this.openLinkedSource();
    };
  }
  set hass(value) {
    const old = this._hass;
    this._hass = value;
    this.appearance.context(value);
    if(value.user?.id) this.drafts.switchUser(value.user.id);
    if(old?.user?.id && old.user.id!==value.user?.id) {this.clearDraftsForOldUser(old.user.id);this.clearSession();this.closeDialog();}
    if (this.isConnected && (old?.connection !== value.connection || old?.user?.is_admin !== value.user?.is_admin || old?.user?.id !== value.user?.id)) this.bindConnection();
    if (old?.language !== value.language || old?.themes?.darkMode !== value.themes?.darkMode) this.render();
    if (!value.user?.is_admin) { this.generation++; this.data = null; this.clearSession(); this.closeDialog(); this.render(); }
  }
  set narrow(value) { this._narrow = value; }
  set panel(value) { this._panel = value; }
  get t() { return TEXT[this._hass?.language?.startsWith("nl") ? "nl" : "en"]; }
  readLocation() {
    const query = new URLSearchParams(window.location?.search || "");
    this.linkedIncident = query.get("incident");
    this.linkedSource = this.linkedIncident ? null : query.get("source");
    const view = query.get("view");
    this.page = this.linkedIncident ? "incidents" : panelViews.has(view) ? view : "overview";
  }
  openLinkedSource() {
    if (!this.data || !this.linkedSource) return;
    const id = this.linkedSource;
    this.linkedSource = null;
    if (this.data.sources.some(s => s.entity_id === id)) this.openDialog({kind:"source", id});
  }
  connectedCallback() {
    this.appearance.connect();
    this.readLocation();
    this.panelHosts = [];
    this.clippingHosts = new WeakSet();
    // A Home Assistant panel can sit inside several shadow roots and slots.
    for (let node = this; node; node = node.assignedSlot || node.parentElement || node.getRootNode?.().host) {
      if (node.getBoundingClientRect) this.panelHosts.push(node);
    }
    this.resizePanel();
    this.queueResize();
    window.addEventListener("resize", this.queueResize);
    window.addEventListener("pageshow", this.queueResize);
    window.addEventListener("scrollend", this.queueResize);
    document.addEventListener("visibilitychange", this.queueResize);
    this.shadowRoot.addEventListener("focusout", this.queueResize);
    if (globalThis.ResizeObserver) {
      this.sizeObserver = new ResizeObserver(this.queueResize);
      // Observe content boxes. Safe-area padding can change inside a fixed outer box.
      for (const host of this.panelHosts) this.sizeObserver.observe(host);
    }
    if (globalThis.IntersectionObserver) {
      this.panelObserver = new IntersectionObserver(this.queueResize, {threshold:[0,1]});
      this.panelObserver.observe(this);
    }
    globalThis.visualViewport?.addEventListener("resize", this.resizePanel);
    globalThis.visualViewport?.addEventListener("scroll", this.resizePanel);
    window.addEventListener("location-changed", this.onIncidentLocation);
    window.addEventListener("popstate", this.onIncidentLocation);
    if (this._hass) this.bindConnection();
    this.render();
  }
  disconnectedCallback() {
    this.appearance.disconnect();
    clearTimeout(this.elapsedTimer);
    globalThis.visualViewport?.removeEventListener("resize", this.resizePanel);
    globalThis.visualViewport?.removeEventListener("scroll", this.resizePanel);
    this.sizeObserver?.disconnect();
    this.sizeObserver = null;
    this.panelObserver?.disconnect();
    this.panelObserver = null;
    this.panelHosts = null;
    this.clippingHosts = null;
    window.removeEventListener("scrollend", this.queueResize);
    document.removeEventListener("visibilitychange", this.queueResize);
    this.shadowRoot.removeEventListener("focusout", this.queueResize);
    window.removeEventListener("resize", this.queueResize);
    window.removeEventListener("pageshow", this.queueResize);
    if (this.resizeFrame != null) globalThis.cancelAnimationFrame?.(this.resizeFrame);
    this.resizeFrame = null;
    this.alarmObserver?.disconnect();
    this.alarmObserver = null;
    if (this.focusFrame) globalThis.cancelAnimationFrame?.(this.focusFrame);
    this.focusFrame = null;
    window.removeEventListener("location-changed", this.onIncidentLocation);
    window.removeEventListener("popstate", this.onIncidentLocation);
    this.unbindConnection();
    this.clearSession();
    this.closeDialog();
  }
  unbindConnection() {
    clearTimeout(this.readingTimeout);
    this.generation++;
    this.unsubscribe?.()?.catch?.(() => {}); this.unsubscribe = null;
    this.connection?.removeEventListener("disconnected", this.onDisconnected);
    this.connection?.removeEventListener("ready", this.onReady);
    this.lastReading = null; this.returnSource = null; this.lastSnapshot = this.lastRenderedData = null;
    this.connection = null; this.catalog = null; this.catalogError = false; this.diagnostics = null;
    this.data = null;
  }
  bindConnection() {
    this.unbindConnection();
    this.connection = this._hass.connection;
    this.connection.addEventListener("disconnected", this.onDisconnected);
    this.connection.addEventListener("ready", this.onReady);
    this.subscribe();
  }
  async subscribe() {
    if (!this.isConnected || !this._hass?.user?.is_admin) return;
    const generation = ++this.generation;
    this.unsubscribe?.()?.catch?.(() => {}); this.unsubscribe = null;
    this.data = null; this.recentReadings?.clear(); this.transport = "loading"; this.render();
    // A connected socket can still be waiting for its first snapshot. Offer a
    // retry without opening a second subscription or discarding a late answer.
    clearTimeout(this.readingTimeout);
    this.readingTimeout = setTimeout(() => {
      if (generation === this.generation && this.transport === "loading") {
        this.transport = "waitingForReading";
        this.render();
      }
    }, 12000);
    this.readingTimeout?.unref?.();
    try {
      const unsubscribe = await this.connection.subscribeMessage((data) => {
        if (generation !== this.generation || !this.isConnected) return;
        clearTimeout(this.readingTimeout);
        const firstReading = !this.data && data.available;
        this.lastUpdate = Date.now();
        this.lastReading = null;
        if (data.available && this.entryId !== data.entry_id) {
          if (this.entryId !== undefined) { this.clearSession(); this.closeDialog(); }
          this.entryId = data.entry_id;
        }
        // Heartbeats must not recreate a focused field, a long list or a live region.
        const snapshot = data.available ? JSON.stringify(data) : null;
        if (this.data && snapshot && snapshot === this.lastSnapshot && this.data === this.lastRenderedData &&
            (!this.detail || ["source","alertText","hazardSource","room","hazardRouting","edit","settings","trend","find","startGuide","coDrill","homeCheck"].includes(this.detail.kind))) return;
        observeMetrics(this,data);
        if (patchReadings(this,data)) {
          this.lastSnapshot = snapshot;
          this.lastRenderedData = this.data = data;
          return;
        }
        this.lastSnapshot = snapshot;
        this.data = data.available ? data : null;
        if(data.available)this.reviewChoices(data);
        this.transport = data.available ? "ready" : "notLoaded";
        if(firstReading) {
          displayPrefs(this);
          this.appearance.restoreAccount();
          this.loadPractices();
          try{if(localStorage.getItem(this.displayKey+".sync")==="1")syncLayout(this,"load");}
          catch { /* Local-only mode */ }
        }
        if (firstReading) this.loadPageData(this.page);
        if (data.available && ["route","drill","coDrill","trend","homeCheck","startGuide"].includes(this.detail?.kind) && this.hasLiveAlarm(data)) {
          this.linkedIncident=null; this.go("incidents");
        }
        if (data.available && this.detail?.kind === "deviceReport") {
          const report = this.detail;
          report.observeReading?.(data);
          const exists = report.hazard !== "smoke" ? hazardData(data, report.hazard)?.sources.some(s => s.key === report.id) : data.sources.some(s => s.entity_id === report.id && !s.identity_changed);
          if (!exists) this.closeDialog();
          else if (this.hasLiveAlarm(data) && !report.alarmAtOpen) this.go("incidents");
        }
        this.openLinkedSource();
        if (!data.available) this.offlineDraft();
        else if (this.shadowRoot.querySelector(".offline-draft")) {
          this.shadowRoot.querySelector(".offline-draft").remove();
          for (const control of this.shadowRoot.querySelectorAll("dialog [data-offline-lock]")) {
            delete control.dataset.offlineLock;
            if (!control.dataset.started && !control.dataset.confirmLocked && !control.dataset.reopenRequired) control.disabled = false;
          }
        }
        if (data.available && this.suspended) {
          this.suspended.detail.refresh?.();
          this.suspended.detail.refreshSounders?.();
        }
        if (data.available && this.detail?.pendingRecovery?.interrupted) this.detail.showMemberships();
        this.updateTestResult();
        if(data.available && this.detail?.kind==="route" && this.detail.resumed)this.detail.resumed();
        if (data.available && ["edit","hazardRouting"].includes(this.detail?.kind)) this.detail.refreshSounders?.();
        if (data.available && ["edit","hazardRouting","alarmsettings","homeCheck"].includes(this.detail?.kind)) this.detail.refresh?.();
        this.refreshPhoneExamples?.();
        if (!data.available || this.page !== "catalog" || !this.shadowRoot.querySelector(".catalog-filters")) this.render();
        else {
          const main = this.shadowRoot.querySelector("main");
          this.updatePageSmoke(main);
          for (const kind of Object.keys(hazardKeys).reverse()) this.renderHazard(main, kind);
          this.updateAlarmAccess();
          this.updateDialogAlarms();
        }
        // A live sensor update must not reset an open chart or its keyboard cursor.
        if(["trend","coDrill"].includes(this.detail?.kind) && this.detail.stillCurrent?.()) return;
        if (this.detail && ((this.detail.kind==="climate" && this.detail.preview) || !["climate", "hazardRouting", "edit", "delete", "settings", "maintenance", "test", "reminder", "copy", "route", "recovery", "alarmsettings", "homeCheck", "phoneObservation", "care", "deviceReport"].includes(this.detail.kind))) this.renderDialog();
      }, { type: "alarmmesh/subscribe" }, { resubscribe: false });
      if (generation !== this.generation || !this.isConnected) unsubscribe()?.catch?.(() => {});
      else this.unsubscribe = unsubscribe;
    } catch {
      if (generation === this.generation) {
        clearTimeout(this.readingTimeout);
        this.generation++;
        this.data = null;
        this.transport = "error";
        this.render();
      }
    }
  }
  async go(page, updateHistory = true) {
    if (page !== "incidents") { this.returnSource = null; this.linkedIncident = null; }
    if (updateHistory && window.location?.pathname.replace(/\/$/, "") === "/alarmmesh") {
      this.linkedSource = null;
      const url = new URL(window.location.href);
      for (const key of ["source", "incident", "view"]) url.searchParams.delete(key);
      if (this.linkedIncident) url.searchParams.set("incident", this.linkedIncident);
      else if (page !== "overview") url.searchParams.set("view", page);
      if (url.href !== window.location.href) {
        const from = window.location.pathname + window.location.search + window.location.hash;
        window.history.pushState({from}, "", url);
        this.ownNavigationEvent = new CustomEvent("location-changed", {detail:{replace:false}});
        window.dispatchEvent(this.ownNavigationEvent);
        this.ownNavigationEvent = null;
      }
    }
    if(this.page!==page) {
      this.climatePage=null;
      this.compactReadings=false;
    }
    const current=this.shadowRoot.querySelector(".shell");
    this.pageOffsets??=new Map();
    if(current && current.dataset.view!==page && this.data)
      this.pageOffsets.set(current.dataset.view,current.querySelector("main")?.scrollTop||0);
    const top=current?.dataset.view!==page && page!=="incidents" && this.data && !this.hasLiveAlarm(this.data) ?
      this.pageOffsets.get(page)||0:0;
    this.closeDialog(); this.page = page; this.render();
    this.queueResize();
    const main = this.shadowRoot.querySelector("main");
    if (main) main.scrollTop = top;
    main?.querySelector("h1")?.focus({preventScroll:true});
    // Mobile owns its scroll area. Moving the outer HA page shifts both bars.
    if (main && globalThis.getComputedStyle?.(main).overflowY !== "auto") {
      this.shadowRoot.querySelector(".shell")?.scrollIntoView?.({ block: "start", behavior: "instant" });
    }
    await this.loadPageData(page);
  }
  async loadPageData(page) {
    if (!this.data || !this._hass?.user?.is_admin) return;
    if (page === "diagnostics") return this.loadDiagnostics();
    if (page === "catalog" && !this.catalog) {
      const connection = this.connection;
      const generation = this.generation;
      try {
        const data = await this._hass.callWS({ type: "alarmmesh/catalog" });
        if (this.isConnected && this.connection === connection && generation === this.generation && this._hass?.user?.is_admin && data?.entries) { this.catalog = data; this.render(); }
      } catch { if (generation === this.generation) { this.catalogError = true; this.render(); } }
    }
  }
  capabilityLabel(cap) {
    return this.t[cap.status === "linkable" && !cap.controls.some(c => c.safe_stop) ? "activation_only" : cap.status] || this.t.not_confirmed;
  }
  badge(result) {
    const state = result.smoke || result.status;
    const node = this.stateChip(this.sourceState(result), this.t[state] || this.t.unknown);
    node.classList.add("badge", state === "SMOKE_REPORTED" ? "danger" : state === "NO_SMOKE_REPORTED" ? "clear" : "warning");
    return node;
  }
  // alarm, fault, unknown or ok for a smoke source, a smoke result or another detector reading.
  sourceState(source) {
    if (source.identity_changed) return "fault";
    if (source.kind && source.kind !== "smoke") return source.state === "on" ? "alarm" : source.state === "off" ? "ok"
      : ["unavailable", "missing"].includes(source.state) ? "fault" : "unknown";
    const state = source.status || source.smoke;
    return state === "SMOKE_REPORTED" ? "alarm" : state === "NO_SMOKE_REPORTED" ? "ok" : ["UNREACHABLE", "MISSING"].includes(state) ? "fault" : "unknown";
  }
  // A state always shows its own symbol and word; the calm "ok" state shows only the reading.
  stateChip(state, detail) {
    const chip = el("span", undefined, "state-chip");
    chip.dataset.state = state;
    chip.append(icon(stateIcons[state]));
    if (state !== "ok" || !detail) chip.append(el("strong", this.t[stateLabels[state]]));
    if (detail) chip.append(el("span", detail));
    return chip;
  }
  choose() {
    // HA's integration page owns the existing config/options flow and validation.
    window.history.pushState(null, "", "/config/integrations/integration/alarmmesh");
    window.dispatchEvent(new Event("location-changed"));
  }
  liveAlarmLabels(includeSmoke = true) {
    const messages = [];
    if (includeSmoke && this.data.result.smoke === "SMOKE_REPORTED") {
      const names = this.data.sources.filter(s => s.status === "SMOKE_REPORTED").map(s =>
        [this.sourceName(s.entity_id), s.capability?.matter?.source_kind === "interconnect_smoke" && this.t.forwardedSmoke].filter(Boolean).join(" · "));
      messages.push(this.t.SMOKE_REPORTED + ": " + names.join(", "));
    }
    for (const kind of Object.keys(hazardKeys)) {
      const hazard = hazardData(this.data, kind);
      if (!hazard) continue;
      for (const item of activeReadings(hazard)) messages.push(
        [...new Set([this.t[kind + "_active"], item.name || this.t[kind + "Unnamed"], item.area].filter(Boolean))].join(" · "));
    }
    return messages;
  }
  updateAlarmAccess(restoreFocus = false) {
    this.alarmObserver?.disconnect();
    this.alarmObserver = null;
    const root = this.shadowRoot;
    const header = root.querySelector(".workspace > header");
    if (!header) return;
    const old = header.querySelector(".live-shortcut");
    if (old && old === root.activeElement) restoreFocus = true;
    old?.remove();
    const active = this.data && this._hass?.user?.is_admin && this.hasLiveAlarm(this.data);
    // Keep an existing live region across screen refreshes. The modal and individual
    // alarm banners on other pages already announce their own changes.
    let live = root.querySelector(".alarm-announcement");
    if (!live) {
      live = el("div", undefined, "alarm-announcement");
      live.setAttribute("role","alert");
      live.setAttribute("aria-atomic","true");
      root.append(live);
    }
    const labels = active ? this.liveAlarmLabels() : [];
    const announcement = !root.querySelector("dialog") && ["overview","incidents"].includes(this.page)
      ? labels.join(". ") : "";
    if (live.textContent !== announcement) live.textContent = announcement;
    if (!active) return;
    const t = this.t;
    const alarms = this.currentAlarms();
    const first = alarms.find(item => !item.id || item.id !== this.linkedIncident) || alarms[0];
    const count = alarms.length > 1 ? t.activeAlarmCount.replace("{count}", alarms.length) : t.oneActiveAlarm;
    const type = first?.kind === "smoke" ? t.smokeKind : t[first?.kind+"Title"];
    const where = first && (first.area || [...first.places][0] || [...first.names][0]);
    const shortcut = button("", () => {
      this.linkedIncident = first?.id || null;
      this.go("incidents");
    }, "live-shortcut");
    shortcut.dataset.sticky = "live-shortcut";
    const text = el("span");
    text.append(el("strong", count),el("small", [type,where].filter(Boolean).join(" · ")));
    shortcut.append(icon("alarm-light-outline"),text,icon("chevron-right"));
    shortcut.setAttribute("aria-label", [count,type,...(first?.labels || []),t.viewIncidents].filter(Boolean).join(" · "));
    header.querySelector(".house-settings")?.before(shortcut);
    // On a long list the regular notice can be thousands of pixels above the reader.
    // Avoid stealing focus or changing their scroll position when an alarm arrives.
    const anchor = root.querySelector("main h1");
    if (anchor && globalThis.IntersectionObserver && !(this.linkedIncident && first?.id !== this.linkedIncident)) {
      shortcut.hidden = !restoreFocus;
      this.alarmObserver = new IntersectionObserver(([entry]) => {
        if (!shortcut.isConnected) return;
        shortcut.hidden = entry.isIntersecting && root.activeElement !== shortcut;
      });
      this.alarmObserver.observe(anchor);
    }
    if (restoreFocus) shortcut.focus({preventScroll:true});
  }
  updateDialogAlarms() {
    const dialog=this.shadowRoot.querySelector("dialog");
    if (!dialog) return;
    let warning=dialog.querySelector(".recovery-smoke");
    if (!this.data || !this.hasLiveAlarm(this.data)) {
      const wasFocused = warning?.contains(this.shadowRoot.activeElement);
      warning?.remove();
      if (wasFocused) dialog.querySelector(".dialog-close")?.focus();
      return;
    }
    if (!warning) {
      warning = el("section", undefined, "notice recovery-smoke");
      warning.setAttribute("role", "alert");
      warning.append(el("span"), this.incidentButton());
      dialog.insertBefore(warning, dialog.children[1]);
    }
    const count = this.currentAlarms().length;
    const action = warning.querySelector(".incident-link");
    const title = count>1 ? this.t.viewIncidents + " (" + count + ")" : this.t.viewIncidents;
    if (action.textContent !== title) action.textContent = title;
    const message = this.liveAlarmLabels().join("\n");
    const label = warning.querySelector("span");
    if (label.textContent !== message) label.textContent = message;
  }
  render() {
    if (!this.data) {
      this.nameSource = this.nameCounts = this.lastSnapshot = null;
      this.groupStopResults.clear();
      if (["group", "deviceReport"].includes(this.detail?.kind)) this.closeDialog();
    } else {
      const active = this.data.incident?.active_sources || [];
      for (const [id, result] of this.groupStopResults) {
        const group = this.data.groups.find(g => g.id === id);
        const sameStart = this.data.incident?.targets?.some(target => result.starts.includes(target.start_id));
        if (!group?.linking?.enabled || (!sameStart && !(group.origins || group.members).some(source => active.includes(source))) ||
            (!result.busy && group.group_stop_choices?.some(choice => !result.starts.includes(choice.start_id))))
          this.groupStopResults.delete(id);
      }
    }
    this.updateDialogAlarms();
    if (!this.shadowRoot) return;
    this.shadowRoot.querySelector("dialog")?.classList.toggle("dark", Boolean(this._hass?.themes?.darkMode));
    const t = this.t;
    const sticky = this.shadowRoot.activeElement;
    const stickyKey = sticky?.dataset.sticky, selection = stickyKey ? [sticky.selectionStart, sticky.selectionEnd] : null;
    const link = el("link"); link.rel = "stylesheet"; link.href = "/alarmmesh-assets/panel.css?v=0.2.0-beta.23";
    const shell = el("div", undefined, "shell");
    shell.classList.toggle("dark", Boolean(this._hass?.themes?.darkMode));
    const brand = el("div", undefined, "brand");
    const image = el("img"); image.src = "/alarmmesh-brand/icon.png?v=aurora"; image.alt = ""; image.width = image.height = 34;
    brand.append(image, el("strong", "AlarmMesh"));
    const nav = el("nav", undefined, "house-tabs"); nav.setAttribute("aria-label", "AlarmMesh");
    for (const [page, symbol] of mainPages) {
      const item = button(t[pageLabel[page] || page], () => this.go(page), "nav-item"); item.prepend(icon(symbol));
      if (page === "groups") {
        item.setAttribute("aria-label",t.groupsTab);
        item.replaceChildren(icon(symbol),el("span",t.groupsTab,"tab-long"),el("span",t.groups,"tab-short"));
      }
      item.dataset.page = page; item.dataset.sticky = "nav-" + page;
      if (this.page === page) item.setAttribute("aria-current", "page");
      else if (parentPage[this.page] === page) item.setAttribute("aria-current", "location");
      nav.append(item);
    }
    const workspace = el("div", undefined, "workspace");
    const header = el("header");
    const menu = button("", () => this.dispatchEvent(new CustomEvent("hass-toggle-menu", { bubbles: true, composed: true })), "menu-button");
    menu.append(icon("menu"));
    menu.setAttribute("aria-label", "Home Assistant menu");
    header.append(menu, brand);
    if (this.data?.title && this.page !== "diagnostics") {
      const home = el("span", undefined, "home-name");
      home.append(icon("home-outline"), el("span", this.data.title));
      header.append(home);
    }
    if (this.data && this._hass?.user?.is_admin) {
      if (this.data.available) {
        const find = button("", () => this.openDialog({kind:"find"}), "task-search");
        find.append(icon("magnify"), el("span", t.findTask));
        find.title = t.findTask; find.setAttribute("aria-label", t.findTask);
        find.dataset.sticky = "quick-search"; header.append(find);
      }
      const settings = button("", () => this.go("settings"), "house-settings");
      settings.append(icon("cog-outline")); settings.setAttribute("aria-label", t.settings);
      settings.title = t.settings; settings.dataset.sticky = "header-settings";
      if (this.page === "settings") settings.setAttribute("aria-current","page");
      else if (parentPage[this.page] === "settings") settings.setAttribute("aria-current","location");
      header.append(settings);
    }
    const main = el("main");
    const readingAlert = this.page === "incidents" && this.linkedIncident;
    const linkedKind = readingAlert && Object.keys(hazardKeys).find(k => this.linkedIncident.startsWith(k + "-"));
    const linkedRow = linkedKind && hazardData(this.data, linkedKind)?.incidents?.find(row => row.id === this.linkedIncident);
    const heading = el("h1", linkedKind ? [t[linkedKind + "Title"], linkedRow?.name].filter(Boolean).join(" · ") : readingAlert ? t.phoneIncident : t[pageLabel[this.page] || this.page]);
    const mark = icon(pageIcons[this.page] || "home-outline");
    mark.classList.add("page-mark");
    heading.prepend(mark);
    heading.dataset.sticky = "heading-" + this.page;
    heading.tabIndex = -1;
    const skip = button(this._hass.language?.startsWith("nl") ? "Naar inhoud" : "Skip to content",
      () => {
        main.scrollTop = 0;
        if (!heading.isConnected) main.tabIndex = -1;
        (heading.isConnected ? heading : main).focus();
      }, "skip-content");
    skip.dataset.sticky = "skip-content";
    header.prepend(skip);
    if (parentPage[this.page] && !toggledViews[this.page] && this.page!=="climate") {
      const back = button(readingAlert ? t.incidents : t[pageLabel[parentPage[this.page]] || parentPage[this.page]], () => {
        if (readingAlert) { this.linkedIncident = null; this.go("incidents"); }
        else this.go(parentPage[this.page]);
      }, "back-link");
      back.prepend(icon("arrow-left")); main.append(back);
    }
    main.append(heading);
    let collectionTitle;
    if (["devices","rooms","groups","phones","activity","climate"].includes(this.page)) {
      collectionTitle = el("div", undefined, "home-title collection-title");
      heading.before(collectionTitle); collectionTitle.append(heading);
    }
    if (!this._hass?.user?.is_admin) main.append(el("p", t.restricted, "notice"));
    else if (!this.data) {
      const message = el("div", undefined, "notice"); message.setAttribute("role", "status");
      message.append(el("p", t[this.transport] || t.error));
      if (this.lastReading) message.append(el("p", this.lastReadingText(), "last-reading"));
      if (this.transport !== "loading") message.append(button(t.retry, () => this.subscribe()));
      main.append(message);
    } else {
      const data = this.data;
      this.updatePageSmoke(main);
      for (const kind of Object.keys(hazardKeys).reverse()) this.renderHazard(main, kind);
      const detectors = ["devices","rooms","climate"].includes(this.page);
      const pages = detectors && (data.climate?.sensors.length || data.climate?.rules.length || this.page==="climate")
        ? ["devices","rooms","climate"] : toggledViews[this.page];
      if (pages) {
        const views = el("div", undefined, "detector-views");
        views.setAttribute("role", "group"); views.setAttribute("aria-label", detectors ? t.detectorView : t.groupView);
        const labels = {climate:t.climateShort, devices:pages.includes("climate")?t.byDetector:t.allDetectors, rooms:t.byRoom, groups:t.groupList, phones:t.phonesTab};
        for (const page of pages) {
          const item = button(labels[page], () => page === "climate" ? this.openClimate() : this.go(page));
          item.prepend(icon(pageIcons[page]));
          if (page === "climate" && this.page !== page && data.climate) {
            const missing = unavailableReadings(data.climate);
            if (missing) {
              const note = t.climateAsleep + " · " + missing;
              item.title = note;
              item.setAttribute("aria-label", t.climateShort + " · " + note);
              const badge = el("span", String(missing), "climate-missing");
              badge.prepend(icon("alert-outline"));
              item.append(badge);
            }
          }
          item.dataset.page = page; item.dataset.sticky = "view-" + page;
          if (page === this.page) item.setAttribute("aria-current", "page");
          views.append(item);
        }
        const toolbar = el("div", undefined, "detector-toolbar");
        toolbar.append(views);
        if (detectors) {
          const add = button(t.addDetector, () => this.openDialog({kind:'addDetector'}), "button primary add-detector");
          add.prepend(icon("plus")); add.title = t.setupHelp;
          collectionTitle.append(add);
        }
        collectionTitle.append(toolbar);
      }
      if (this.page === "overview") {
        const floors = this.hasLiveAlarm(data) ? [] : this.homeFloors();
        const climateOnly = !data.sources.length && !otherSources(data).length &&
          !this.hasLiveAlarm(data) && (data.climate?.sensors.length || data.climate?.rules.length);
        if (climateOnly) {
          if (floors.length) this.floorOverview(main,floors);
          if(!floors.length && data.climate.sensors.length) main.append(el("p",t.homeNone,"notice"),this.climateShortcut());
          renderClimate(this, main, true);
          main.append(button(t.addDetector, () => this.openDialog({kind:'addDetector'})));
        } else {
          this.renderOverview(main, floors);
          this.arrangeOverview(main, heading, floors);
          renderClimate(this, main, true);
        }
        const titleRow = el("div", undefined, "home-title");
        const date = el("time");
        const today = new Date();
        const zone = this._hass?.config?.time_zone;
        date.dateTime = today.toISOString();
        date.textContent = new Intl.DateTimeFormat(this._hass.language || "en", {
          weekday:"long", day:"numeric", month:"long", timeZone:zone,
        }).format(today);
        heading.before(titleRow); titleRow.append(heading, date);
        if (!this.hasLiveAlarm(data) && !main.querySelector(".welcome")) titleRow.append(startButton(this));
        this.reviewSummary(main,titleRow);
      }
      if (this.page === "catalog") this.renderCatalog(main);
      if (this.page === "settings") this.renderSettings(main);
      if (this.page === "climate") renderClimate(this, main);
      if (this.page === "incidents") this.renderIncidents(main);
      if (["groups","incidents"].includes(this.page)) this.reviewSummary(main);
      if (this.page === "maintenance") this.renderMaintenance(main);
      if (this.page === "diagnostics") this.renderDiagnostics(main);
      if (this.page === "activity") this.renderActivity(main);
      if (this.page === "matterHelp") this.renderMatterHelp(main);
      if (this.page === "devices") this.renderDevices(main);
      if (this.page === "rooms") {
        const floors = this.homeFloors();
        if (floors.length) this.floorOverview(main, floors, true);
        else main.append(el("p", data.climate?.sensors.length ? t.homeNone : t.empty, "notice"));
      }
      if (this.page === "phones") this.renderPhones(main);
      if (this.page === "groups") this.renderGroups(main, collectionTitle);
      // The title, primary action and paired views stay in the same order on every page.
      const views = collectionTitle?.querySelector(".detector-toolbar");
      if (views) collectionTitle.append(views);

      if (!data.sources.length && !otherSources(data).length && !["overview", "devices", "maintenance", "settings", "climate", "rooms"].includes(this.page) && !(this.page === "activity" && data.climate?.rules.length)) main.append(el("p", t.empty, "notice"), button(t.choose, () => this.choose(), "button primary"));
    }
    const panelVersion="0.2.0-beta.23";
    const backend=this.data?.panel_version;
    if(backend && backend!==panelVersion) {
      const banner=el("div",undefined,"notice panel-update");
      banner.setAttribute("role","status");
      banner.append(el("span",t.ct_versions+(this._hass.language?.startsWith("nl")?" Herlaad met Ctrl+F5 of sluit de app en open ze opnieuw.":" Use Ctrl+F5 or close and reopen the app.")),button(t.ct_reload,()=>location.reload()));
      if(!this.hasLiveAlarm(this.data)) main.prepend(banner);
      else main.append(banner);
    }
    const footer = el("footer");
    footer.append(el("small","AlarmMesh "+panelVersion+(backend && backend!==panelVersion?" · HA / AlarmMesh "+backend:""),"muted"));
    const credit = el("a", "Created with ❤️ by Xat0X", "author-credit");
    credit.href = "https://github.com/Xat0X";
    credit.target = "_blank";
    credit.rel = "noopener noreferrer";
    credit.dataset.sticky = "author-credit";
    const safety = el("details");
    const more = el("summary", t.reviewSafety);
    more.dataset.sticky="review-safety";
    safety.append(more,el("p", t.note),el("p", t.safetyDisclaimer));
    footer.append(el("p",t.reviewWarning),safety,credit);
    main.append(footer); workspace.append(header, nav, main); shell.append(workspace);
    // Keep an open form separate: push updates never erase unsaved input or focus.
    const previous = this.shadowRoot.querySelector(".shell");
    shell.dataset.view = this.page;
    shell.dataset.transport = this.transport;
    if (this.suspended && this.data) {
      const resume = button(t.resumeEditor, () => this.resumeEditor(), "button resume-editor");
      resume.prepend(icon("pencil-outline"));
      resume.dataset.sticky = "resume-editor";
      (main.querySelector(".home-title") || heading).after(resume);
    }
    if (previous?.dataset.view === this.page && this.data) {
      if (this.data.available && this.dataset.motion==="auto" && !this.hasLiveAlarm(this.data))
        highlightChanges(previous,shell,this.page);
      const openCare = new Set([...previous.querySelectorAll("details.maintenance-device[open]")].map(d => d.dataset.source));
      const openSources=new Set([...previous.querySelectorAll("details.reading-source[open]")].map(node=>node.dataset.source));
      if(openSources.size) for(const node of shell.querySelectorAll("details.reading-source")) node.open=openSources.has(node.dataset.source);
      const outside=previous.querySelector("details.outside-readings[open]");
      if(outside && shell.querySelector("details.outside-readings")) shell.querySelector("details.outside-readings").open=true;
      const openMetrics=new Set([...previous.querySelectorAll("details.extra-metrics[open]")].map(node=>node.dataset.area));
      if(openMetrics.size) for(const node of shell.querySelectorAll("details.extra-metrics")) node.open=openMetrics.has(node.dataset.area);
      if (openCare.size) for (const card of shell.querySelectorAll("details.maintenance-device")) card.open = openCare.has(card.dataset.source);
      for (const selector of [".theme-picker", ".home-layout19", ".replace19", ".arrange-readings", ".layout-storage", ".phone-guide", ".house-attention", ".climate-help", ".more-filters", ".reading-help", ".maintenance-delivery", ".reminder-list", ".maintenance-limits", ".activity-limits", ".settings-help", ".phone-settings-summary", ".sounder-history", ".phone-incident-history", ".quiet-sources", ".group-create", ".incident-tools", ".incident-timeline", ".incident-older", ".incident-tools .phone-user-evidence"]) {
        const before = previous.querySelector(selector), after = shell.querySelector(selector);
        if (before && after) after.open = before.open;
      }
    }
    const oldMain = previous?.dataset.view === this.page && this.data ? previous.querySelector("main") : null;
    const top = oldMain?.scrollTop;
    // A reader may already have scrolled away from a focused input. Refresh its
    // value and selection without bringing an offscreen control back into view.
    const priorRect = stickyKey && oldMain?.contains(sticky) && sticky.getBoundingClientRect?.();
    const bounds = priorRect && oldMain.getBoundingClientRect();
    const scrolledAway = priorRect && (priorRect.bottom <= Math.max(bounds.top, 0) ||
      priorRect.top >= Math.min(bounds.bottom, innerHeight));
    if (previous) previous.replaceWith(shell);
    else {
      // Keep navigation out of normal document flow until the grid CSS has loaded.
      const pending = el("style", ":host{display:block}.house-tabs{display:none!important}");
      const ready = () => {
        pending.remove();
        this.resizePanel();
        this.queueResize();
      };
      link.addEventListener("load", ready, {once:true});
      link.addEventListener("error", ready, {once:true});
      this.shadowRoot.append(pending, link, shell);
    }
    if (top) main.scrollTop = top;
    this.updateAlarmAccess(stickyKey === "live-shortcut");
    this.lastRenderedData = this.data;
    refreshElapsed(this);
    if (stickyKey && previous?.contains(sticky) && previous.dataset.view === this.page) {
      const fields = [...shell.querySelectorAll("[data-sticky]")];
      const field = fields.find(n => n.dataset.sticky === stickyKey);
      if (field) {
        this.offscreenRefresh = scrolledAway ? field : null;
        field.focus({preventScroll:true});
        this.offscreenRefresh = null;
        if (field.setSelectionRange && selection[0] != null) field.setSelectionRange(...selection);
      } else {
        // Practice disappears during alarms. Stay with the associated source or
        // group when possible. A dismissed incident returns to the current status.
        const near = sticky.closest(".co-reading,.source-entry,.group-card")
          ?.querySelector(".reading-open,.source,.group-open")?.dataset.sticky;
        const fallback = (near && fields.find(n => n.dataset.sticky === near)) ||
          main.querySelector(".priority-incident,.page-smoke button,.hazard-status[role=alert] button,.browse-detectors");
        (fallback || heading).focus({preventScroll:true});
      }
    }
  }
  section(title, action) { const node = el("div", undefined, "section-head"); if (title) node.append(el("h2", title)); if (action) node.append(action); return node; }

  updatePageSmoke(main) {
    const existing = main?.querySelector(".page-smoke");
    if (!main || this.data?.result.smoke !== "SMOKE_REPORTED" || this.page === "overview" ||
        this.page === "incidents") {
      existing?.remove();
      return;
    }
    const t = this.t;
    const names = this.data.sources.filter(s => s.status === "SMOKE_REPORTED").map(s =>
      this.sourceName(s.entity_id) + (s.capability?.matter?.source_kind === "interconnect_smoke" ? " · " + t.forwardedSmoke : "")).join(", ");
    const banner = existing || el("section", undefined, this.page === "devices" ? "page-smoke filter-alarm" : "page-smoke");
    if (!existing) {
      const warning = el("div");
      warning.setAttribute("role", "alert");
      warning.append(el("strong", t.SMOKE_REPORTED), el("span", names));
      if (this.page === "devices") warning.append(el("small", t[this.data.result.availability]));
      banner.append(icon("fire"), warning, this.incidentButton());
      main.querySelector("h1").after(banner);
    } else if (banner.querySelector("span").textContent !== names) {
      banner.querySelector("span").textContent = names;
    }
  }
  elapsed(stamp) { return elapsed(stamp); }
  clearSession() {
    this.recentReadings?.clear(); this.aliasDraft?.clear(); this.batchNotice=null; this.displayKey=null;
    clearTimeout(this.elapsedTimer);
    const live = this.shadowRoot.querySelector(".alarm-announcement");
    if (live) live.textContent = "";
    this.lastSnapshot = null;
    this.suspended?.detail.dispose?.();
    this.suspended = this.nameSource = this.nameCounts = null;
    this.phoneFilter = this.phoneView = this.groupQuery = null;
    this.openDefaults=null;
    this.compactReadings=false;
    this.practices = [];
    this.replacement19=null;this.practiceKey=null;this.pageOffsets?.clear();
    this.climateFilters = {};
    this.climatePage = null;
    for (const filters of [this.deviceFilters, this.activityFilters]) {
      for (const name of Object.keys(filters)) filters[name] = "";
    }
  }
  // Park the actual form. No device requests, local storage or replay of the Save action.
  suspendEditor() {
    const dialog = this.shadowRoot.querySelector("dialog");
    const editingText = this.detail?.kind === "source" && this.detail.alertText;
    if (!dialog || (!editingText && !["climate","edit","hazardRouting","settings","alarmsettings","maintenance","alertText"].includes(this.detail?.kind))) return;
    this.suspended?.detail.dispose?.();
    this.suspended = {
      dialog, detail:this.detail, page:this.page, focus:this.shadowRoot.activeElement, top:dialog.scrollTop,
      user:this._hass?.user?.id, entry:this.data?.entry_id, previousFocus:this.previousFocus
    };
    this.releaseViewport?.();
    dialog.close?.();
    dialog.remove();
    this.detail = null;
  }
  resumeEditor() {
    const saved = this.suspended;
    if (!saved || !this.data || !this._hass?.user?.is_admin || this._hass.user.id !== saved.user || this.data.entry_id !== saved.entry) return;
    this.suspended = null;
    this.go(saved.page);
    const {dialog, detail, top, focus} = saved;
    this.detail = detail;
    this.previousFocus = saved.previousFocus;
    if (["source","alertText"].includes(detail.kind)) {
      // Preserve typed text and its selection, rebuild any controls from current identities.
      delete detail.alertPreview;
      this.renderDialog();
      const fresh = this.shadowRoot.querySelector("dialog");
      if (fresh) {
        fresh.scrollTop = top;
        fresh.querySelector('[name="alert-text"]')?.focus({preventScroll:true});
      }
      return;
    }
    this.shadowRoot.append(dialog);
    dialog.classList.toggle("dark", Boolean(this._hass?.themes?.darkMode));
    this.watchViewport(dialog);
    detail.refreshSounders?.();
    detail.refresh?.();
    this.refreshPhoneExamples?.();
    this.updateDialogAlarms();
    dialog.showModal();
    dialog.scrollTop = top;
    (focus?.isConnected ? focus : dialog.querySelector(".dialog-close"))?.focus({preventScroll:true});
  }
  incidentButton() {
    return button(this.t.viewIncidents, () => {
      const id = this.detail?.id;
      this.suspendEditor();
      if (id && this.data?.sources.some(s => s.entity_id === id)) this.returnSource = id;
      this.linkedIncident = null;
      this.go("incidents");
    }, "button incident-link");
  }
  hasLiveAlarm(data) {
    return data?.result.smoke === "SMOKE_REPORTED" || Object.keys(hazardKeys).some(kind =>
      hazardData(data, kind)?.incidents?.some(row => row.status === "active") || hazardData(data, kind)?.sources?.some(s => s.state === "on"));
  }
  homeCheckButton() { return checkButton(this); }
  renderSetupGuide(parent) {
    const t = this.t, data = this.data;
    const guide = el("details", undefined, "setup-guide");
    guide.open = this.setupGuideOpen ?? false;
    guide.addEventListener("toggle", () => { this.setupGuideOpen = guide.open; });
    guide.append(el("summary", t.setupTitle), el("p", t.guidanceNote));
    const steps = el("ol", undefined, "setup-steps");
    const add = (title, note, label, action, key) => {
      const item = el("li"); item.dataset.step = key;
      const step = data.review?.steps.find(s => s.id === key);
      const state = step?.status || "unknown";
      const copy = el("div"); copy.append(el("h3", title), el("span", t['guide_' + state], `guide-state ${state}`), el("p", `${note}${step ? ` · ${t.savedCount}: ${step.count}` : ''}`));
      if (key === "groups") {
        for (const [id, label] of [["sounders", t.linkTogether], ["scripts", t.incidentActions]]) {
          const assessment = data.review?.steps.find(s => s.id === id);
          const status = assessment?.status || "unknown";
          const line = el("p", undefined, "group-setup-status"); line.dataset.step = id;
          line.append(el("span", label), el("span", t['guide_' + status], `guide-state ${status}`));
          copy.append(line);
        }
      }
      item.dataset.status = state;
      item.append(copy, button(label, action)); steps.append(item);
      if(key === "sources" && data.sources.some(s=>s.capability?.origin === "matter")) item.append(button(t.matterHelp,()=>this.go("matterHelp")));
      if (key === "notifications" && data.maintenance) {
        copy.append(el("p", `${t.maintenanceNotifications}: ${t[data.maintenance.settings.enabled ? "enabled" : "disabled"]}`));
        item.append(button(t.configureMaintenance, () => this.openDialog({kind: "maintenance"})));
      }
    };
    add(t.setupSources, data.sources.length ? `${data.sources.length} · ${t.selected}` : t.setupNoSources,
      t.choose, () => this.choose(), "sources");
    add(t.setupRooms, t.setupRoomsNote, t.rooms, () => this.go("rooms"), "rooms");
    add(t.setupGroups, t.groupSetupNote,
      t.groups, () => this.go("groups"), "groups");
    add(t.notifications, t.setupNotificationsNote, t.configureNotifications, () => this.openDialog({kind: "settings"}), "notifications");
    add(t.setupCheck, t.setupCheckNote, t.maintenance, () => this.go("maintenance"), "check");
    if (!this.hasLiveAlarm(data)) guide.append(checkButton(this));
    guide.append(steps); parent.append(guide);
  }
  issueAction(issue) {
    if (issue.purpose === "matter") return this.go("matterHelp");
    if (issue.purpose === "maintenance") return this.openDialog({kind:"maintenance"});
    if (issue.group) return this.openDialog({ kind: "edit", group: this.data.groups.find(g => g.id === issue.group) });
    if (issue.source && this.data.sources.some(s => s.entity_id === issue.source)) return this.openDialog({ kind: "source", id: issue.source });
    if (issue.code === "recipient_unavailable") return this.openDialog({ kind: "settings" });
    this.choose();
  }
  renderGroupChecks(parent, group) {
    const t = this.t, data = this.data;
    const section = el("section", undefined, "group-checks");
    section.setAttribute("aria-label", t.groupCheckTitle);
    section.append(el("h3", t.groupCheckTitle), el("p", t.groupCheckNote));
    const mode = el("p", `${t.linkTogether}: ${t[group.linking_status || "disabled"]}`, "configuration-mode");
    section.append(mode);
    const list = el("ul", undefined, "check-list");
    const add = (message, actionLabel, action, warning = false, key = "") => {
      const row = el("li", undefined, warning ? "check-item warning-text" : "check-item");
      if (key) row.dataset.check = key;
      row.append(icon(warning ? "alert-circle-outline" : "information-outline"), el("span", message));
      if (action) row.append(button(actionLabel, action));
      list.append(row);
    };
    const edit = () => this.openDialog({ kind: "edit", group });
    if (group.members.length < 2) add(t.checkFewMembers, t.edit, edit, false, "members");
    for (const id of group.unselected || []) add(`${t.stale}: ${id}`, t.choose, () => this.choose(), true, "unselected");
    const sources = data.sources.filter(s => group.members.includes(s.entity_id));
    for (const source of sources) {
      if (!["SMOKE_REPORTED", "NO_SMOKE_REPORTED"].includes(source.status))
        add(`${source.name}: ${t.checkSourceUnavailable}`, t.inspectDetector,
          () => this.openDialog({ kind: "source", id: source.entity_id }), true, "source");
      else if (source.status === "SMOKE_REPORTED")
        add(`${source.name}: ${t.checkSmokeActive}`, t.inspectDetector,
          () => this.openDialog({ kind: "source", id: source.entity_id }), true, "smoke");
    }
    const bindings = group.linking?.bindings || [];
    let unresolved = 0, activationOnly = 0;
    if (!bindings.length) add(t.checkNoTargets, t.edit, edit, false, "targets");
    for (const binding of bindings) {
      const source = data.sources.find(s => s.entity_id === binding.source);
      const cap = source?.capability;
      const control = cap?.controls?.find(c => c.source === binding.source && c.target === binding.target && c.profile === binding.profile && c.identity === binding.identity);
      const checked = group.binding_checks?.find(c => c.source === binding.source && c.target === binding.target);
      if (checked ? !checked.valid : !group.members.includes(binding.source) || !source || cap?.status !== "linkable" || !control) {
        unresolved++;
        const reason = checked ? t[checked.reason] || t.control_changed : cap && cap.status !== "linkable" ? (t[cap.reason] || t.control_changed) : t.control_changed;
        add(`${source?.name || binding.source}: ${reason}`, t.edit, edit, true, "binding");
      } else if (!control.safe_stop) activationOnly++;
    }
    if (activationOnly) add(`${activationOnly} · ${t.checkActivationOnly}`, null, null, false, "activation-only");
    if (group.linking_status === "review_needed" && !unresolved && !(group.unselected || []).length)
      add(t.checkBackendReview, t.edit, edit, true, "backend");
    if (bindings.length && !unresolved && !(group.unselected || []).length)
      add(t.checkMappingsCurrent, null, null, false, "current");
    if (!group.linking?.enabled) add(t.checkDisabled, null, null, false, "disabled");
    const outcomes = data.incident?.targets || [];
    for (const outcome of outcomes.filter(o => bindings.some(b => b.target === o.target))) {
      if (["failed", "blocked", "stop_failed", "outcome_unknown", "not_stopped"].includes(outcome.status)) {
        const source = data.sources.find(s => s.entity_id === outcome.source);
        add(`${this.sourceName(outcome.source, true)}: ${this.sounderStatus(outcome)}. ${t.checkFailureAdvice}`,
          source ? t.inspectDetector : null,
          source ? () => this.openDialog({ kind: "source", id: source.entity_id }) : null, true, "execution");
      }
    }
    section.append(list); parent.append(section);
  }
  openDialog(detail) {
    if (["drill","route","coDrill","homeCheck","startGuide"].includes(detail.kind) && !this.data) return;
    if (["drill","route","coDrill","homeCheck","startGuide"].includes(detail.kind) && this.hasLiveAlarm(this.data)) {this.linkedIncident=null;this.go("incidents");return;}
    this.detail?.dispose?.();
    if (!this.detail) this.previousFocus = this.shadowRoot.activeElement;
    this.detail = detail;
    if (["route","coDrill"].includes(detail.kind)) this.recordPractice(detail);
    const draft=this.drafts.read(this._hass?.user?.id,this.data?.entry_id)[this.draftKey(detail)];
    if(draft && !detail.restoredDraft && !detail.pendingDraft) this.detail.pendingDraft=draft;
    this.renderDialog();
    const dialog = this.shadowRoot.querySelector("dialog");
    if (dialog) {
      // Sections are details (focus the summary) or choice lists (focus the first choice, never the search field).
      const section = detail.section && (dialog.querySelector(`[data-section="${detail.section}"] > summary`) ||
        dialog.querySelector(`[data-section="${detail.section}"] .check input[type=checkbox]`) ||
        dialog.querySelector(`[data-section="${detail.section}"]`));
      if (detail.kind==="startGuide") {
        const target=dialog.querySelector(".start-body h3");
        target.tabIndex=-1;
        target.focus({preventScroll:true});
        dialog.scrollTop=0;
      } else if (section) {
        if (!section.matches("input,summary,button")) section.tabIndex = -1;
        section.focus();
        section.scrollIntoView?.({block:"start"});
      } else {
        dialog.querySelector(detail.kind === "find" ? "input" : "button")?.focus();
        dialog.scrollTop = 0;
      }
    }
  }
  // Native Tab navigation does not account for sticky dialog actions. Only correct
  // a clipped focus target, leaving gestures and user scrolling alone.
  scheduleFocusCheck() {
    if (this.focusFrame || !globalThis.requestAnimationFrame) return;
    this.focusFrame = requestAnimationFrame(() => {
      this.focusFrame = null;
      const field = this.shadowRoot.activeElement;
      if (!field?.matches("button,input,textarea,select,a,summary,[tabindex]") || field.matches("h1")) return;
      const dialog = field.closest("dialog");
      const pane = dialog || field.closest("main");
      if (!pane || field.closest(".dialog-head,.recovery-smoke,.actions")) return;
      const bounds = pane.getBoundingClientRect();
      let top = bounds.top + 6, end = bounds.bottom - 6;
      if (dialog) {
        const banner = dialog.querySelector(".recovery-smoke") || dialog.querySelector(".dialog-head");
        if (banner && getComputedStyle(banner).position === "sticky") top = Math.max(top, banner.getBoundingClientRect().bottom+6);
        for (const actions of dialog.querySelectorAll(".actions")) {
          const box = actions.getBoundingClientRect();
          if (box.height && box.bottom>top && getComputedStyle(actions).position==="sticky") end = Math.min(end,box.top-6);
        }
      } else if (getComputedStyle(pane).overflowY !== "auto") {
        // On wide panels the page (or HA's parent panel) scrolls. A newly
        // inserted alarm can move the user's focused control off screen.
        const header = this.shadowRoot.querySelector(".workspace > header");
        // IntersectionObserver reveals the shortcut after this frame. Reserve
        // the header now so it cannot cover the replacement for a practice link.
        const inset = header?.querySelector(".live-shortcut") ? header.offsetHeight + 6 : 0;
        const rect = field.getBoundingClientRect();
        if (rect.height && rect.height <= innerHeight - inset && (rect.top < inset || rect.bottom > innerHeight))
          field.scrollIntoView({block:"nearest",inline:"nearest",behavior:"instant"});
        return;
      }
      const rect = field.getBoundingClientRect();
      if (!rect.height || rect.height > end-top) return;
      if (rect.top < top) pane.scrollTop -= top-rect.top;
      else if (rect.bottom > end) pane.scrollTop += rect.bottom-end;
    });
  }
  // The on-screen keyboard shrinks the visible area; the open dialog follows it so Save stays visible.
  watchViewport(dialog) {
    this.releaseViewport?.();
    const viewport = globalThis.visualViewport;
    if (!viewport) return;
    const update = () => {
      if (!dialog.isConnected) { viewport.removeEventListener("resize", update); viewport.removeEventListener("scroll", update); return; }
      const covered = Math.max(0, Math.round(globalThis.innerHeight - viewport.height - viewport.offsetTop));
      dialog.style.setProperty("--keyboard-inset", covered + "px");
      dialog.style.setProperty("--viewport-height", Math.round(viewport.height) + "px");
      dialog.classList.toggle("short-viewport", viewport.height < 380);
      this.scheduleFocusCheck();
    };
    this.releaseViewport = () => {
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
      this.releaseViewport = null;
    };
    viewport.addEventListener("resize", update); viewport.addEventListener("scroll", update); update();
  }
  finishDialog() {
    if (this.detail?.backToGuide && this.data && !this.hasLiveAlarm(this.data)) {
      this.openDialog(this.detail.backToGuide);
      return;
    }
    if (this.detail?.backToCheck && this.data && !this.hasLiveAlarm(this.data)) {
      this.openDialog(this.detail.backToCheck);
      return;
    }
    const back = this.detail?.returnGroup;
    if (!back || !this.data || back.entry !== this.data.entry_id || back.user !== this._hass?.user?.id) {
      this.closeDialog(); return;
    }
    const group = this.data.groups.find(g => g.id === back.id);
    if (back.id && !group) { this.closeDialog(); return; }
    const valid = back.draft.signature === this.draftSignature() && back.draft.revision === this.data.revision;
    this.openDialog({kind:"edit", group, creationId:back.creationId, fromPhones:true, backToGuide:back.backToGuide,
      ...(valid ? {restoredDraft:back.draft} : {pendingDraft:back.draft})});
    this.shadowRoot.querySelector(".edit-shared-phones")?.focus();
  }
  closeDialog() {
    this.releaseViewport?.();
    this.detail?.dispose?.();
    this.shadowRoot?.querySelector("dialog")?.remove(); this.detail = null;
    if (this.previousFocus?.isConnected) this.previousFocus.focus({preventScroll:true});
    else {
      const key = this.previousFocus?.dataset.sticky;
      const replacement = key && [...this.shadowRoot.querySelectorAll("[data-sticky]")].find(node => node.dataset.sticky === key);
      (replacement || this.shadowRoot?.querySelector('main h1'))?.focus({preventScroll:true});
    }
  }
  taskFinder(dialog, detail) {
    const t = this.t, d = this.data;
    const input = el("input"), list = el("div", undefined, "task-list");
    input.type = "search"; input.name = "task-search"; input.value = detail.query || "";
    input.placeholder = t.taskHint; input.setAttribute("aria-label", t.taskHint);
    const field = el("label", undefined, "task-field");
    field.append(icon("magnify"), input);
    const status = el("small"); status.setAttribute("role", "status");
    dialog.append(el("h2", t.findTask), field, status, list);
    const draw = () => {
      detail.query = input.value;
      const normalize = normalSearch;
      const words = searchTerms(input.value);
      list.replaceChildren();
      const add = (symbol, title, hint, run, keywords = "") => {
        const text = normalize([title,hint,keywords].join(" "));
        if (!words.every(word => text.includes(word))) return;
        const row = button("", () => { this.closeDialog(); run(); }, "task-item");
        const copy = el("span");
        copy.append(el("strong", title), el("small", hint));
        row.append(icon(symbol), copy, icon("chevron-right")); list.append(row);
      };
      add("cellphone",t.phonesTab,t.findAudio,()=>{this.phoneFilter="";this.go("phones");},"gsm ios android push");
      add("vector-polyline",t.groupsTab,t.findRoutes,()=>this.go("groups"),"koppeling linking");
      add("scan-helper",t.devices,t.findDevices,()=>this.go("devices"));
      if (!this.hasLiveAlarm(d)) add("map-marker-path",t.silentDrill,t.practiceHint,()=>this.startPractice());
      else add("bell-outline",t.incidents,t.phoneIncident,()=>this.go("incidents"));
      add("wrench-outline",t.maintenance,t.findCare,()=>this.go("maintenance"));
      if (this.data.climate?.sensors.length || this.data.climate?.rules.length)
        add(pageIcons.climate, t.climate, t.climateHint, ()=>this.openClimate(), "co2 ppm ventilation ventilatie temperatuur temperature humidity luchtvochtigheid pm1 pm2.5 pm10 voc tvoc nox");
      add("history",t.logTab,t.findHistory,()=>this.go("activity"));
      if (d.phone_preferences) add("lock-outline",t.phonePrivacy,t.phonePrivacyShort,()=>this.openDialog({kind:"hazardRouting",mode:"preferences"}));
      add("cog-outline",t.settings,t.myAlarmSettings,()=>this.go("settings"));
      if (words.length) {
        if (!this.hasLiveAlarm(d)) add("compass-outline",guideTitle(this),t.addDetector,
          ()=>this.openDialog({kind:"startGuide"}),"installatie instellen wizard hulp setup onboarding guide help");
        add("water-outline",t.cxWater,t.cxWaterRoute,()=>this.openDialog({kind:"waterGuide"}),"aqara ikea waterlek leakage leak water sensor");
        if(d.climate?.sensors.length && !this.hasLiveAlarm(d)) {
          const hits=climateIndex(t,d.climate).filter(r=>r.sensor && words.every(w=>r.text.includes(w)));
          for(const item of hits.slice(0,6)) {
            add(item.kind.symbol,item.title,item.place+" · "+t.trend,()=>openTrend(this,item.sensor),item.text);
          }
          if(hits.length>6) add(pageIcons.climate,t.climate+" · "+hits.length,t.cxSearch,()=>{
            this.openClimate({query:input.value});
          },input.value);
        }
        add("plus",t.addDetector,t.choose,()=>this.openDialog({kind:"addDetector"}),"Configureren configure");
        add("help-circle-outline",t.catalog,t.discover,()=>this.go("catalog"));
        add("wrench-outline",t.diagnostics,t.installationAndHelp,()=>this.go("diagnostics"));
        if (d.automation) add("bell-outline",t.myAlarmSettings,t.groupsTab + " · " + t.phonesTab,()=>this.openDialog({kind:"alarmsettings"}));
        for (const source of [...d.sources.map(s=>({...s,kind:"smoke"})),...otherSources(d)]) {
          const kind = source.kind;
          const smoke = !kind || kind === "smoke";
          add("scan-helper",source.name || t.devices,[smoke ? t.smokeKind : t[kind+"Title"],source.area_name || source.area,source.floor?.name].filter(Boolean).join(" · "),
            ()=>this.openDialog(smoke ? {kind:"source",id:source.entity_id} : {kind:"hazardSource",hazard:kind,id:source.key}),t.devices);
        }
        for (const group of [...d.groups,...(d.hazard_groups || [])]) {
          const smoke = !group.kind || group.kind === "smoke";
          add("vector-polyline",group.name,t.groupsTab + " · " + (smoke ? t.smokeKind : t[group.kind+"Title"]),
            ()=>this.openDialog(smoke ? {kind:"edit",group} : {kind:"hazardRouting",mode:"group",hazard:group.kind,group}));
        }
        for (const route of this.phoneRoutes()) for (const id of route.targets) {
          if (!d.automation?.phone_metadata?.[id]?.identity) continue;
          add("cellphone", this.routingPhoneName(id), [route.label,route.title,t.testSound].join(" · "),
            ()=>this.openPhoneProfile(route,id),t.phonesTab);
        }
      }
      status.textContent = list.childElementCount ? "" : t.noTasks;
    };
    input.addEventListener("input", draw); draw();
  }
  renderDialog() {
    if (!this.detail || !this.data) return;
    const t = this.t, detail = this.detail;
    let dialog = this.shadowRoot.querySelector("dialog");
    const controls = "button,input,textarea,select,summary,a";
    const focusIndex = dialog ? [...dialog.querySelectorAll(controls)].indexOf(this.shadowRoot.activeElement) : -1;
    const expanded = new Set(dialog ? [...dialog.querySelectorAll("details[open] > summary")].map(s => s.textContent) : []);
    const first = !dialog;
    const oldTop = dialog?.dataset.view === detail.kind ? dialog.scrollTop : 0;
    const active = this.shadowRoot.activeElement;
    const selection = active && typeof active.selectionStart === "number" ? [active.selectionStart,active.selectionEnd] : null;
    if (first) { dialog = el("dialog"); this.shadowRoot.append(dialog); this.watchViewport(dialog); }
    else dialog.replaceChildren();
    dialog.classList.toggle("dark", Boolean(this._hass?.themes?.darkMode));
    dialog.dataset.view = detail.kind;
    dialog.removeAttribute("aria-labelledby");
    dialog.setAttribute("aria-label", t.details);
    const close = button(detail.backToCheck || detail.backToGuide ? t.back || (this._hass.language?.startsWith("nl") ? "Terug" : "Back") : detail.returnGroup ? t.backToGroup : t.close, () => this.finishDialog(), "button dialog-close");
    close.prepend(icon(detail.returnGroup || detail.backToCheck || detail.backToGuide ? "arrow-left" : "close"));
    const bar = el("div", undefined, "dialog-head");
    const symbol = {
      find:"magnify", source:"smoke-detector-variant", hazardSource:hazardIcons[detail.hazard],
      edit:pageIcons.groups, room:pageIcons.rooms, group:pageIcons.groups, settings:pageIcons.phones,
      hazardRouting:detail.mode === "group" ? pageIcons.groups : pageIcons.phones,
      startGuide:"compass-outline", homeCheck:"home-search-outline", alarmsettings:"bell-outline", maintenance:pageIcons.maintenance, activity:pageIcons.activity,
      route:"map-marker-path", coDrill:"map-marker-path", deviceReport:"clipboard-text-outline"
    }[detail.kind];
    if (symbol) {
      const mark = icon(symbol);
      mark.classList.add("dialog-mark");
      bar.append(mark);
    }
    bar.append(close); dialog.append(bar);
    dialog.oncancel = event => { event.preventDefault(); this.finishDialog(); };
    if(detail.returnTo==='alarmsettings')dialog.append(button(t.backToAlarmSettings,()=>this.openDialog({kind:'alarmsettings'})));
    if(detail.pendingDraft) {
      const draft=detail.pendingDraft, valid=draft.signature===this.draftSignature() && (!detail.fromPhones || draft.revision===this.data.revision);
      dialog.append(el("h2",t.draftFound),el("p",valid ? t.draftReview : t.draftChanged));
      if(valid) dialog.append(button(t.continueDraft,()=>{detail.restoredDraft=draft;delete detail.pendingDraft;this.renderDialog();}));
      dialog.append(button(t.discardDraft,()=>{this.clearDraft();delete detail.pendingDraft;this.renderDialog();}));
      this.updateDialogAlarms();
      if(first){dialog.showModal();close.focus();}return;
    }
    if(detail.restoredDraft && !detail.fromPhones) dialog.append(el("p",t.draftRestored,"notice"));
    if (detail.kind === "trend") {
      trendDialog(this,dialog,detail,openReading);
    } else if (detail.kind === "startGuide") {
      startGuide(this,dialog,detail);
    } else if (detail.kind === "waterGuide") {
      waterGuide(this,dialog);
    } else if (detail.kind === "addDetector") {
      addDetectorDialog(this,dialog);
    } else if (detail.kind === "climate") {
      climateDialog(this,dialog,detail);
    } else if (detail.kind === "find") {
      this.taskFinder(dialog, detail);
    } else if (detail.kind === "hazardSource") {
      const src = hazardData(this.data, detail.hazard)?.sources.find(s => s.key === detail.id);
      if (!src) { this.closeDialog(); return; }
      dialog.append(el("h2", src.name || t[detail.hazard + "Unnamed"]));
      this.sourceList(dialog, [], [{...src, kind:detail.hazard}], true);
      this.routeMap(dialog,detail.hazard,src);
      this.hazardDetails(dialog, src, detail.hazard);
    } else if (detail.kind === "source") {
      const source = this.data.sources.find(s => s.entity_id === detail.id);
      if (!source) { this.closeDialog(); return; }
      dialog.append(el("h2", source.name), this.badge(source));
      const place = [source.area_name || t.noRoom, source.floor?.name].filter(Boolean).join(" · ");
      dialog.append(el("p", place, "detector-place"));
      const shortcuts = el("div", undefined, "detector-actions");
      if (!this.hasLiveAlarm(this.data)) shortcuts.append(button(t.alarmRoute, () => this.openDialog({kind:"route", id:source.entity_id}), "button primary"));
      shortcuts.append(button(t.deviceReportTitle, () => this.openDialog({kind:"deviceReport", hazard:"smoke", id:source.entity_id, name:source.name})));
      dialog.append(shortcuts);
      this.routeMap(dialog,"smoke",source);
      const props = el("dl");
      for (const [label, value] of [[t.state, source.ha_state || t.MISSING], [t.room, source.area_name || t.noRoom], [t.device, source.device_name], [t.manufacturer, source.manufacturer], [t.model, source.model]]) {
        props.append(el("dt", label), el("dd", value || t.unavailable));
      }
      this.alertTextSection(dialog, "smoke", source.entity_id);
      careView(this,dialog,source);
      const recover = button(t.recoverSource, () => this.openDialog({kind:"recovery", id:source.entity_id}));
      if (source.identity_changed || source.status === "MISSING") dialog.append(el("p", t[source.identity_changed ? "recovery_changed" : "recovery_missing"], "notice"), recover);
      else if (source.status === "UNREACHABLE") dialog.append(el("p", t.recovery_temporary, "notice"));
      const technical = el("details", undefined, "advanced-options detector-technical");
      technical.append(el("summary", t.technicalDetails), props);
      if (!recover.isConnected) technical.append(recover);
      dialog.append(technical);
      if (!source.capability) { const technical = el("details"); technical.append(el("summary", t.requirements), el("p", `${t.entity}: ${source.entity_id}`)); dialog.append(technical); }
      if (source.capability) {
        const technicalStart = [...dialog.children];
        const cap = source.capability;
        dialog.append(el("h3", t.functions), el("p", `${this.providerLabel(cap)} / ${this.capabilityLabel(cap)}`));
        this.detectorDetails(dialog, source);
        if (cap.matter) this.matterDetails(dialog,source);
        if (cap.zwave) {
          dialog.append(el("p",t.zwave_observation_only,"notice"),el("p",t.zwaveSetup));
          const help=el("a",t.zwaveHelp);help.href=t.zwaveSetupUrl;help.target="_blank";help.rel="noopener noreferrer";dialog.append(help);
        }
        const limitations = el("details"); limitations.append(el("summary", t.requirements), el("p", t[cap.reason] || t.no_verified_profile), el("p", t.physicalNotTested, "muted"));
        limitations.append(el("p", `${t.entity}: ${source.entity_id}`));
        for (const control of cap.controls) limitations.append(el("p", `${t.proposedControl}: ${control.target}`));
        dialog.append(limitations);
        for (const child of [...dialog.children]) if (!technicalStart.includes(child)) technical.append(child);
      }
      if (source.selftest) {
        dialog.append(el("h3", t.selfTests), el("p", t[source.selftest.reason]));
        if (source.selftest.record) dialog.append(el("p", `${t.lastTest}: ${t['test_' + source.selftest.record.status]} · ${new Date(source.selftest.record.started).toLocaleString(this._hass.language)}`));
        if (source.selftest.available) {
          if (!source.selftest.control.has_explicit_result) dialog.append(el("p", t.selfTestNoResult));
          dialog.append(button(t.startSelfTest, () => this.openDialog({ kind: "test", actionKind: "selftest", target: source.entity_id, identity: source.selftest.control.identity, name: source.name }), "button destructive"));
        }
      }
      if (this.data.reminders) { const reminder = this.data.reminders.items.find(r=>r.source === source.entity_id); dialog.append(el("h3", t.reminders), el("p", reminder ? `${reminder.date} · ${t['reminder_' + reminder.status] || t.guide_unknown}` : t.reminderDisabled), button(t.configureReminder, ()=>this.openDialog({kind:"reminder", id:source.entity_id}))); }
      dialog.append(el("h3", t.membership));
      if (!source.groups.length) dialog.append(el("p", t.noGroups));
      for (const group of this.data.groups.filter(g => source.groups.includes(g.id))) dialog.append(button(group.name, () => this.openDialog({ kind: "group", id: group.id })));
      const info = button("Home Assistant", () => {
        this.closeDialog();
        this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId: source.entity_id }, bubbles: true, composed: true }));
      });
      dialog.append(el("h3", t.explanation), el("p", t.reportNote), info);
    } else if (detail.kind === "room" || detail.kind === "group") {
      const collection = detail.kind === "room" ? this.detectorRooms() : this.data.groups;
      const group = collection.find(g => g.id === detail.id);
      if (!group) { this.closeDialog(); return; }
      dialog.append(el("h2", group.name || t.noRoom));
      if (group.result) dialog.append(this.badge(group.result), el("p", t[group.result.availability]));
      if (detail.kind === "group") {
        this.renderGroupStop(dialog, group);
        dialog.append(button(t.edit, () => this.openDialog({kind:"edit", group}), "button primary"), button(t.optionalActions, () => this.openDialog({kind:"edit", group, section:"actions"})));
        if (this.data.automation?.settings) dialog.append(button(t.smokePhoneSettings, () => this.openDialog({kind:"settings"})));
        const checks = el("details", undefined, "advanced-options");
        checks.append(el("summary", t.groupCheckTitle));
        this.renderGroupChecks(checks, group);
        dialog.append(checks);
      }
      this.sourceList(dialog, this.data.sources.filter(s => group.members.includes(s.entity_id)), group.other || []);
      if(detail.kind==="room" && this.data.climate?.sensors.some(s=>(s.area_id || null)===group.id)){
        dialog.append(button(t.roomClimate,()=>{this.closeDialog();this.roomClimate(group.id);}));
      }
      if (detail.kind === "group") {
        if (!group.members.length) dialog.append(el("p", t.emptyGroup));
        for (const member of group.unselected) dialog.append(el("p", `${member} · ${t.stale}`, "warning-text"));
        dialog.append(el("p", t.groupNote), button(t.copyGroup, ()=>this.openDialog({kind:"copy", id:group.id})), button(t.actionExample, () => this.openDialog({kind: "preview", id: group.id})), button(t.remove, () => this.openDialog({ kind: "delete", group }), "button destructive"));
      }
    } else if (detail.kind === "edit") this.groupForm(dialog, detail.group);
    else if (detail.kind === "hazardRouting") this.hazardRoutingForm(dialog, detail);
    else if (detail.kind === "settings") this.notificationForm(dialog);
    else if (detail.kind === "maintenance") this.maintenanceForm(dialog);
    else if(detail.kind==="homeCheck") homeCheck(this,dialog,detail);
    else if(detail.kind==="drill") {
      const group = detail.groupId && (detail.smoke ? this.data.groups : this.data.hazard_groups)?.find(g => g.id === detail.groupId);
      if (detail.groupId && !group) { this.closeDialog(); return; }
      const smoke = !group ? this.data.sources : detail.smoke ? this.data.sources.filter(s => group.members.includes(s.entity_id)) : [];
      const other = otherSources(this.data).filter(s => !group || (!detail.smoke && group.kind === s.kind && group.members.includes(s.key)));
      dialog.append(el("h2",group ? t.silentDrill + " · " + group.name : t.silentDrill),el("p", other.length ? (this._hass.language?.startsWith("nl") ? "Met welke melder wil je oefenen?" : "Which detector would you like to practise with?") : t.chooseDrillSource));
      if (!group && (smoke.length || other.length)) dialog.append(checkButton(this,true));
      const practices=group?[]:climateChoices(this);
      if (!smoke.length && !other.length && !practices.length) dialog.append(el("p",t.noSources || t.NOT_CONFIGURED));
      const choices=el("div",undefined,"exercise-choices");
      for(const source of smoke)choices.append(practiceChoice(this,source,this.sourceName(source.entity_id),()=>this.openDialog({kind:"route",id:source.entity_id})));
      for (const src of other) {
        const label = group ? [src.name || src.key, src.area].filter(Boolean).join(" · ") : t[src.kind + "Title"] + " · " + (src.name || src.key);
        choices.append(practiceChoice(this,src,label, () => this.openDialog({kind:"coDrill",hazard:src.kind,id:src.key})));
      }
      dialog.append(choices);
      if (practices.length) {
        dialog.append(el("h3",t.climate));
        for(const choice of practices) dialog.append(button(choice.name,()=>this.openDialog(choice)));
      }
    } else if (detail.kind === "alertText") {
      const kind = detail.hazard, src = hazardData(this.data, kind)?.sources.find(s => s.key === detail.id);
      if (!src) { this.closeDialog(); return; }
      const heading = el("h2", src.name || t[kind + "Unnamed"]); heading.prepend(icon(hazardIcons[kind]));
      dialog.append(heading, el("p", [src.area || t.noRoom, t[kind + "Title"]].join(" · ")));
      this.alertTextSection(dialog, kind, src.key);
    } else if (detail.kind === "coDrill") {
      dialog.append(el("h2",t.silentDrill));
      const kind = detail.hazard || "co";
      const src = hazardData(this.data, kind)?.sources.find(s => s.key === detail.id);
      if (src) {
        const routes = (this.data.hazard_groups || []).filter(g => g.kind === kind && g.members.includes(src.key));
        const action = this.groupAction(kind);
        const configured = this.groupActionNames(action, routes);
        hazardExercise(this,dialog,src,kind,configured,detail);
        // Keep playback and focus across unrelated readings, never across routing changes.
        const context = data => JSON.stringify([data.entry_id, data.revision, data.routing_revision, data.phone_preferences,
          data.automation?.settings, data.alert_texts, hazardData(data,kind), data.hazard_groups,
          data.automation?.recipients, kind === "heat" && data.sources, kind === "water" && data.valve_choices,
          this.practiceChoices().length, this._hass.language]);
        const original = context(this.data);
        detail.stillCurrent = () => this.data?.available && dialog.querySelector(".route-guide") && original === context(this.data);
      }
      else dialog.append(el("p",t.unavailable));
    }
    else if(detail.kind==="care"){const source=this.data.sources.find(s=>s.entity_id===detail.id);if(source)careView(this,dialog,source,true);}
    else if (detail.kind === "route") {
      dialog.append(el("h2",t.silentDrill));
      this.routeForm(dialog,detail);
    }
    else if (detail.kind === "alarmsettings") this.alarmSettingsForm(dialog,detail);
    else if (detail.kind === "phoneObservation") this.phoneObservationForm(dialog,detail);
    else if (detail.kind === "recovery") this.recoveryForm(dialog,detail);
    else if (detail.kind === "preview") this.previewForm(dialog, detail);
    else if (detail.kind === "deviceReport") deviceReportView(this, dialog, detail, el, button);
    else if (detail.kind === "reminder") this.reminderForm(dialog, detail);
    else if (detail.kind === "copy") this.copyForm(dialog, detail);
    else if (detail.kind === "activity") this.activityDetail(dialog, detail.event);
    else if (detail.kind === "test") {
      dialog.append(el("h2", detail.actionKind === "selftest" ? t.startSelfTest : t.explicitTest));
      this.confirmRequest(dialog, detail);
      if(detail.actionKind==="selftest") dialog.append(button(t.refreshData,async()=>{const generation=this.generation;try{const fresh=await this._hass.callWS({type:"alarmmesh/current"});if(generation!==this.generation || this.detail!==detail)return;if(!fresh.available){this.closeDialog();return;}this.data=fresh;}catch{dialog.append(el("p",t.error));return;}const src=this.data?.sources.find(s=>s.entity_id===detail.target);if(!src?.selftest?.available){this.closeDialog();this.openDialog({kind:"source",id:detail.target});return;} this.openDialog({kind:"test",actionKind:"selftest",target:src.entity_id,name:src.name,identity:src.selftest.control.identity});}));
    }
    else if (detail.kind === "delete") {
      const hazard=detail.hazard;
      const group=detail.group;
      dialog.append(el("h2",t.confirmDelete),el("strong",group.name),el("p",t.ct_groupOnly),el("p",hazard?t.removeGroupHelp:t.deleteNote));
      if(hazard) {
        const defaults=hazardData(this.data,hazard)?.configured_phones || [];
        dialog.append(el("p",t.defaultPhones+" · "+(defaults.map(id=>this.routingPhoneName(id)).join(", ")||t.noDefaultPhones),"notice"));
      }
      dialog.append(this.groupImpact(hazard || "smoke",group,null));
      detail.revision ??= hazard?this.data.routing_revision:this.data.revision;
      const error=el("p","","form-error"); error.setAttribute("role","alert");
      const cancel=button(t.cancel,()=>this.closeDialog());
      const confirm=button(t.remove,async()=>{
        if(!this.data || detail!==this.detail || confirm.disabled) return;
        const payload={operation:"delete",group_id:group.id,revision:detail.revision};
        if(!hazard) {await this.mutate(payload,error);return;}
        confirm.disabled=true;
        try {
          await this._hass.callWS({...payload,type:"alarmmesh/hazard_routing",kind:hazard});
          if(detail===this.detail) {this.groupQuery=null;this.closeDialog();}
        } catch(e) {error.textContent=t[e?.code]||t.saveResultUnknown;}
      },"button destructive");
      dialog.append(error,cancel,confirm);
    }
    if (["route","coDrill"].includes(detail.kind) && !detail.backToCheck &&
        this.practiceChoices().length===1 && !this.hasLiveAlarm(this.data)) dialog.append(checkButton(this));
    const title = dialog.querySelector("h2");
    if (title) {
      title.id = "detail-heading";
      dialog.setAttribute("aria-labelledby", title.id);
      if (title.parentNode === dialog) close.before(title);
    }
    this.updateDialogAlarms();
    if (first) { dialog.showModal(); close.focus(); }
    else {
      if (expanded.size) for (const summary of dialog.querySelectorAll("details > summary")) {
        if (expanded.has(summary.textContent)) summary.parentNode.open = true;
      }
      dialog.scrollTop = oldTop;
      if (focusIndex >= 0) {
        const input = (active.name && [...dialog.querySelectorAll("[name]")].find(n => n.name === active.name)) ||
          [...dialog.querySelectorAll(controls)][focusIndex] || close;
        input.focus({preventScroll:true});
        if (selection && input.type === active.type) input.setSelectionRange?.(...selection);
      }
    }
  }

  detectorDetails(parent, source) {
    const t = this.t, details = source.capability.details || {};
    const table = el("dl", undefined, "diagnostics");
    const add = (label, value) => table.append(el("dt", label), el("dd", value));
    add(t.detectorType, t["kind_" + source.capability.kind] || t[source.capability.kind] || t.genericSmoke);
    add(t.sourceAvailability, source.ha_state === "on" || source.ha_state === "off" ? t.usableValue : t.unavailable);
    add(t.controlAvailability, source.capability.controls.length ? t.usableValue : t.unavailable);
    add(t.firmware, details.firmware || t.unavailable);
    if (!(details.values || []).length) add(t.additionalInfo, t.unavailable);
    for (const value of details.values || []) {
      const cell = el("dd", value.value === null ? t.unavailable : `${t[value.value] || value.value}${value.unit ? " " + value.unit : ""}`);
      if (value.changed_at) cell.append(el("small", `${t.valueChanged}: ${new Date(value.changed_at).toLocaleString(this._hass.language)}`));
      table.append(el("dt", (source.capability.origin === "matter" ? t["matter_function_" + value.key] : null) || t[value.key] || value.key), cell);
    }
    parent.append(table, el("small", t.contactUnknown, "muted"));
  }
  renderProfileCatalog(parent, profiles) {
    const t = this.t;
    const section = el("details", undefined, "profile-library");
    const summary = el("summary", t.profileCatalog + " · " + profiles.length);
    const filters = el("div", undefined, "catalog-filters");
    const kind = el("select"); kind.setAttribute("aria-label", t.detectorKind);
    for (const k of Object.keys(hazardKeys)) {
      const option = el("option", t[k + "Title"]); option.value = k; option.selected = k === "water"; kind.append(option);
    }
    const search = el("input"); search.type = "search"; search.placeholder = t.searchCatalog;
    search.setAttribute("aria-label", t.searchCatalog);
    const list = el("ul"), count = el("p"); count.setAttribute("role","status");
    const refresh = () => {
      list.replaceChildren();
      const query = search.value.trim().toLowerCase();
      const matches = profiles.filter(([vendor,model,,,props]) => props[kind.value] && (vendor+" "+model).toLowerCase().includes(query));
      count.textContent = matches.length ? matches.length+" "+t.catalogModels : t.noModels;
      for (const [vendor,model,,slug,props] of matches) {
        const li = el("li"), a = el("a", vendor+" "+model);
        a.href = "https://www.zigbee2mqtt.io/devices/"+encodeURIComponent(slug)+".html";
        a.target = "_blank"; a.rel = "noopener noreferrer";
        const inputs = props[kind.value];
        li.append(a, el("small", " · Zigbee2MQTT · "+(Array.isArray(inputs) ? inputs.join(" + ") : inputs))); list.append(li);
      }
    };
    kind.addEventListener("change",refresh); search.addEventListener("input",refresh);
    section.addEventListener("toggle", () => { if (section.open) refresh(); });
    filters.append(kind,search); section.append(summary,el("p",t.profileHelp),filters,count,list); parent.append(section);
  }
  renderCatalog(parent) {
    const t = this.t;
    if (!this.catalog) { parent.append(el("p", this.catalogError ? t.error : t.loading, "notice")); return; }
    const catalog = this.catalog;
    parent.append(el("p", `${catalog.definitions} ${t.definitions} / ${catalog.website_rows} ${t.catalogModels} / ${catalog.checked}`, "muted"), el("p", t.catalogNote, "notice"), el("p", t.catalogDirection));
    if (catalog.hazard_profiles?.length) this.renderProfileCatalog(parent, catalog.hazard_profiles);
    const filters = el("div", undefined, "catalog-filters");
    const search = el("input"); search.type = "search"; search.placeholder = t.searchCatalog; search.setAttribute("aria-label", t.searchCatalog); search.value = this.catalogSearch || "";
    const provider = el("select"); provider.setAttribute("aria-label", t.provider);
    for (const [value, label] of [["zigbee2mqtt", "Zigbee2MQTT"], ["zha", "ZHA"], ["matter", "Matter"], ["zwave_js", "Z-Wave JS"]]) { const option = el("option", label); option.value = value; provider.append(option); }
    [...provider.options].find(option => option.value === (this.catalogProvider || "zigbee2mqtt")).selected = true;
    const capability = el("select"); capability.setAttribute("aria-label", t.functions);
    for (const [value, label] of [["all", t.allModels], ["implemented", t.externalActivation], ["stop", t.automaticStop], ["detection", t.smokeSource], ["unconfirmed", t.not_confirmed]]) { const option = el("option", label); option.value = value; capability.append(option); }
    [...capability.options].find(option => option.value === (this.catalogCapability || "all")).selected = true;
    const results = el("div", undefined, "catalog-results");
    const count = el("p"); count.setAttribute("role", "status");
    const update = () => {
      this.catalogSearch = search.value; this.catalogProvider = provider.value; this.catalogCapability = capability.value;
      results.replaceChildren(); let shown = 0;
      search.disabled=capability.disabled=provider.value === "zwave_js";
      if(provider.value === "zwave_js") {
        count.textContent=t.zwaveGeneric;
        results.append(el("h3","Z-Wave JS"),el("p",t.zwaveSetup),el("p",t.zwave_observation_only,"notice"),el("p",t.physicalNotTested));
        return;
      }
      const entries = provider.value === "matter" ? (catalog.matter_entries || []) : catalog.entries;
      for (const entry of entries) {
        for (const variant of [{ vendor: entry.vendor, model: entry.model }, ...entry.aliases]) {
        const review = variant.providers?.[provider.value] || entry.providers[provider.value];
        const matches = capability.value === "all" || capability.value === "implemented" && review.activation === "implemented" || capability.value === "stop" && review.stop === "implemented" || capability.value === "detection" && review.detection !== "not_available" || capability.value === "unconfirmed" && [review.detection, review.activation].includes("unconfirmed");
        if (!matches) continue;
          if (!`${variant.vendor} ${variant.model} ${entry.model}`.toLocaleLowerCase().includes(search.value.toLocaleLowerCase().trim())) continue;
          shown++;
          const card = el("article", undefined, "card catalog-card");
          card.append(el("h3", `${variant.vendor} ${variant.model}`), el("p", `${t[provider.value]} / ${t["kind_" + entry.kind] || t[entry.kind] || entry.kind}`));
          if (variant.model !== entry.model) card.append(el("small", `${t.documentedVariant}: ${entry.vendor} ${entry.model}`, "muted"));
          const info = el("dl");
          for (const [label, value] of [[t.smokeSource, review.detection], [t.externalActivation, review.activation], [t.automaticStop, review.stop], [t.selfTestStatus, review.self_test]]) info.append(el("dt", label), el("dd", t[value] || value));
          const evidence = el("details"); evidence.append(el("summary", t.requirements), el("p", t.sourceReviewEnglish));
          for (const note of [...review.requirements, ...review.gaps]) evidence.append(el("p", note));
          evidence.append(el("p", `${t.additionalInfo}: ${review.information.join(", ") || t.unavailable}`));
          for (const url of review.sources) { const link = el("a", url.includes("zigbee2mqtt.io") ? "Zigbee2MQTT" : url.split("/").slice(-1)[0]); link.href = url; link.target = "_blank"; link.rel = "noopener noreferrer"; evidence.append(link); }
          card.append(info, evidence); results.append(card);
        }
      }
      count.textContent = `${shown} / ${provider.value === "matter" ? (catalog.matter_entries || []).length : catalog.website_rows} ${t.catalogModels}`;
    };
    search.addEventListener("input", update); provider.addEventListener("change", update); capability.addEventListener("change", update);
    filters.append(search, provider, capability); parent.append(filters, count, results); update();
  }
  lastReadingText() {
    const reading = this.lastReading;
    if (!reading) return "";
    const previous = reading.smoke.length ? this.t.SMOKE_REPORTED + " · " + reading.smoke.join(", ") : this.t.devices + " · " + reading.count;
    return [this.t.lastReading, this.formatTime(reading.at), previous, ...(reading.hazards || [])].filter(Boolean).join(" · ");
  }
  offlineDraft() {
    if(this.detail?.kind==="route"){this.detail.suspend?.();this.shadowRoot.querySelector(".route-sections")?.replaceChildren();return;}
    if (this.detail?.pendingRecovery) this.detail.pendingRecovery.interrupted = true;
    if (this.detail?.alertText && ["source","alertText"].includes(this.detail.kind)) {
      this.suspendEditor();
      return;
    }
    if (!["edit", "hazardRouting", "settings", "maintenance", "reminder", "copy", "recovery", "phoneObservation","care"].includes(this.detail?.kind)) { this.closeDialog(); return; }
    const dialog = this.shadowRoot.querySelector("dialog");
    if (!dialog) return;
    if (!dialog.querySelector(".offline-draft")) dialog.prepend(el("p", [this.t.offlineDraft, this.lastReadingText()].filter(Boolean).join(" "), "notice offline-draft"));
    for (const b of dialog.querySelectorAll('button[type="submit"],.confirm-execute,.confirm-linking,.save-reviewed-group')) {
      if (!b.disabled) b.dataset.offlineLock = "1";
      b.disabled = true;
    }
  }

  openClimate(filters = {}) {
    this.climateFilters = filters;
    this.climatePage = null;
    return this.go("climate");
  }

  climateShortcut() {
    const link = button(this.t.climateShort, () => this.openClimate(), "button home-climate");
    link.dataset.sticky = "home-climate";
    link.title = this.t.homeHint;
    link.prepend(icon(pageIcons.climate));
    return link;
  }

  renderSettings(parent) {
    parent.append(themePicker(this.appearance, this._hass.language?.startsWith("nl")));
    this.homeSettings(parent);
    this.replacementGuide(parent);
    const t=this.t,a=this.data.automation,d=this.data;
    if(!a){
      if (!this.hasLiveAlarm(d)) parent.append(startButton(this));
      this.renderSetupGuide(parent);return;
    }
    const grid=el('div',undefined,'settings-grid');
    const card=(key,title,summary,label,action,primary=false)=>{
      const box=el('section',undefined,'notice settings-task');box.dataset.setting=key;
      const heading = el('h2',title);
      heading.prepend(icon({climate:pageIcons.climate,support:"help-circle-outline",detectors:"smoke-detector-outline",groups:"select-group",phones:"cellphone", "hazard-phones":"bell-outline",maintenance:"wrench-outline"}[key]));
      box.append(heading,el('p',summary,'setting-value'),button(label,action,primary?'button primary':'button'));grid.append(box);return box;
    };
    const {total, usable} = this.detectorReadings(d);
    card('detectors',t.devices,`${usable} / ${total} · ${usable === 1 ? t.usableSource : t.usable}`,t.choose,()=>this.choose(),!total);
    const linked = d.groups.filter(g => g.linking?.enabled).length +
      (d.hazard_groups || []).filter(g => g.sirens?.length).length;
    const groupCount = d.groups.length + (d.hazard_groups?.length || 0);
    const groupCard=card('groups',t.settingsGroups,`${groupCount} ${groupCount === 1 ? t.groupSingular : t.groups.toLowerCase()} · ${linked} ${t.groupsSoundOn}`,t.manageGroups,()=>this.go('groups'));
    groupCard.append(el('p',t.groupSetupNote));
    const selected=a.settings.recipients.filter(r=>r.enabled).length;
    // Smoke phone settings only matter once smoke detectors, smoke groups or smoke recipients exist.
    const smokePhones = Boolean(d.sources.length || d.groups.length || selected);
    const phones=smokePhones ? card('phones',t.settingsPhones,`${selected} ${selected === 1 ? t.phoneChosen : t.phonesChosen} · ${t[a.settings.enabled?'automaticOn':'automaticOff']}`,t.smokePhoneSettings,()=>this.openDialog({kind:'settings'}),Boolean(d.sources.length)) : null;
    if (phones && d.sources.length) grid.prepend(phones);
    let routing;
    if (d.phone_preferences) {
      routing = card("hazard-phones", t.defaultPhones, t.hazardPhoneHelp, t.phonePrivacy,
        () => this.openDialog({kind:"hazardRouting", mode:"preferences"}));
      const kinds = el("div", undefined, "settings-kinds");
      for (const kind of Object.keys(hazardKeys)) {
        const hazard = hazardData(d, kind);
        if (!hazard?.sources.length && !hazard?.configured_phones?.length) continue;
        const open = button(t[kind + "Title"],
          () => this.openDialog({kind:"hazardRouting", mode:"defaults", hazard:kind}));
        open.append(el("span", " · " + t.defaultPhones, "phone-a11y"), icon("chevron-right"));
        kinds.append(open);
      }
      if (kinds.childElementCount) routing.append(kinds);
    }
    const phoneHome = phones && d.sources.length ? phones : routing || phones;
    if (phoneHome) {
      const shortcut = button(t.viewAllPhones, () => this.go("phones"), "button all-phones");
      shortcut.prepend(icon("cellphone"));
      phoneHome.querySelector(phoneHome === routing ? "button" : ".setting-value").after(shortcut);
      if (total) {
        phoneHome.querySelector(".primary")?.classList.remove("primary");
        shortcut.classList.add("primary");
      }
      if (routing && phoneHome === phones) phones.after(routing);
    }
    const phoneNotes = phones || routing || groupCard;
    if(phones && a.settings.recipients.length){
      const details=el('details',undefined,'phone-settings-summary');details.append(el('summary',t.savedPhones));
      for(const r of a.settings.recipients){const name=a.recipients.find(p=>p.service===r.service)?.name || r.service.replace(/^mobile_app_/,'');
        details.append(el('h3',name),el('p',`${t[r.enabled?'recipientSelected':'recipientNotSelected']} · ${this.phoneSummary(this.privateSound(r.profile))}`));
        const error=a.phone_plans?.[r.service]?.error || (a.missing_recipients.includes(r.service)?'recipient_unavailable':null);
        if(error)details.append(el('p',t[error] || t.invalid_phone_profile,'warning-text'));
      }
      details.append(el('p',t.phoneUnchecked));phones.append(details);
    }
    for(const row of (a.manual_results || []).filter(r=>r.kind==='notification').slice(0,3)){
      const last=el('details',undefined,'phone-latest');last.append(el('summary',`${t.lastPhoneTest}: ${this.routingPhoneName(row.target)}`));this.notificationReceipt(last,row);phoneNotes.append(last);
    }
    this.phoneEvidenceList(phoneNotes);
    if(a.error)phoneNotes.append(el('p',t[a.error] || t.error,'warning-text'));
    const actions=d.groups.filter(g=>g.actions?.enabled).length;
    groupCard.append(el('p',`${actions} ${actions === 1 ? t.groupActionsOn : t.groupsActionsOn}`));
    const maintenance=card('maintenance',t.maintenance,t.maintenanceSetupShort,t.openMaintenance,()=>this.go('maintenance'));
    if(d.maintenance)maintenance.append(el('p',`${t.maintenanceNotifications}: ${t[d.maintenance.settings.enabled?'enabled':'disabled']}`));
    if (d.climate?.sensors.length || d.climate?.rules.length || d.climate?.error) {
      card("climate",t.climate,d.climate.error?t.climate_storage:t.homeHint,
        t.climateOpen, () => this.openClimate());
    }
    const support = card("support", t.discover, t.detectorHelp, t.catalog, () => this.go("catalog"));
    support.append(button(t.matterHelp, () => this.go("matterHelp")));
    const overview = button(t.myAlarmSettings, () => this.openDialog({kind:"alarmsettings"}), "button settings-overview");
    overview.prepend(icon("bell-outline"));
    const title = parent.querySelector("h1");
    if (title) {
      const row = el("div", undefined, "settings-title");
      title.before(row);
      row.append(title);
      if (!this.hasLiveAlarm(d)) row.append(startButton(this));
      row.append(overview);
    } else parent.append(overview);
    // Keep reading and keyboard order identical as each independent stack expands.
    const calls = el("div", undefined, "settings-stack");
    const house = el("div", undefined, "settings-stack house-tasks");
    const first = grid.firstElementChild;
    for (const task of [...grid.children]) {
      const column = task === phones || task === routing ? calls : house;
      const actions = el("div", undefined, "settings-actions");
      for (const action of [...task.children].filter(node => node.tagName === "BUTTON")) actions.append(action);
      task.querySelector(".setting-value").after(actions);
      column.append(task);
    }
    if (calls.childElementCount) grid.append(calls);
    if (house.contains(first)) grid.prepend(house);
    else grid.append(house);
    parent.append(grid);
    const help=el('details',undefined,'advanced-options settings-help');
    help.append(el('summary',t.installationAndHelp));
    if (!this.hasLiveAlarm(d)) help.append(el('p',t.setupHelpRoutes));
    if (d.climate?.sensors?.length) help.append(el('p',t.setupHelpClimate));
    this.renderSetupGuide(help);
    help.append(button(t.diagnostics,()=>this.go('diagnostics')));parent.append(help);
    for (const control of parent.querySelectorAll("button,summary")) {
      if (control.dataset.sticky || !control.textContent) continue;
      const section = control.closest("[data-setting]")?.dataset.setting || "tools";
      control.dataset.sticky = "settings-" + section + "-" + control.textContent;
    }
  }

  maintenanceForm(dialog) {
    const t = this.t, m = this.data.maintenance, a = this.data.automation;
    if (!m || !a) return;
    const cfg = this.detail.restoredDraft?.value || m.settings, revision = this.detail.restoredDraft?.revision ?? m.settings.revision, form = el("form");
    const choose = this._hass.language?.startsWith("nl") ? (nl,en)=>nl : (nl,en)=>en;
    dialog.append(el("h2", t.maintenanceNotifications));
    form.className="care-plan";
    const enabled = this.checkField(form, t.enableMaintenance, cfg.enabled, "maintenance-enabled"), fields = {};
    enabled.parentElement.classList.add("care-master");
    const group=(symbol,title)=>{
      const section=el("fieldset"), legend=el("legend",title);
      legend.prepend(icon(symbol)); section.append(legend);form.append(section);return section;
    };
    const field=(section,kind)=>fields[kind]=this.checkField(section,t["maintenance_"+kind],cfg[kind],"maintenance-"+kind);
    const alerts=group("bell-outline",choose("Wat wil je opvolgen?","What should we watch?"));
    for (const kind of ["unavailable","other_outage","phone_missing"]) field(alerts,kind);
    const label=el("label",t.maintenanceDelay); label.htmlFor="maintenance-delay";
    const delay=el("select");delay.id=delay.name="maintenance-delay";
    const duration=minutes=>minutes<60 ? minutes+" "+t.minutes : minutes/60+choose(" uur",minutes===60?" hour":" hours");
    for (const minutes of [5,15,30,60,120,360,720,1440]) {
      const text=duration(minutes);
      const option=el("option",text);option.value=String(minutes);option.selected=cfg.delay===minutes;delay.append(option);
    }
    alerts.append(label,delay,el("small",t.maintenanceDelayNote));
    const health=group("battery-outline",choose("Rookmelders","Smoke detectors"));
    for (const kind of ["battery","fault"]) field(health,kind);
    const recovery=field(form,"recovery");
    recovery.parentElement.append(el("small",choose("Alleen na een eerder geaccepteerd probleembericht over een melder.","Only after an earlier detector problem notification was accepted.")));
    const plan=group("calendar-month-outline",choose("Planning","Schedule"));
    field(plan,"weekly");
    plan.append(el("small",choose("Maandag om 9 uur, lokale tijd van Home Assistant. Een momentopname van de melders, batterijproblemen, storingen en ontbrekende telefoonroutes.","Mondays at 9 am, Home Assistant local time. A snapshot of detectors, battery issues, faults and missing phone routes.")));
    field(plan,"replacement");
    const dates=el("details",undefined,"care-dates"), summary=el("summary");
    dates.append(summary,el("small",choose("Neem de datum van het toestel of de handleiding over. Eén herinnering vanaf 30 dagen vooraf, ook als je de datum later invoert. Wis de datum om ze te verwijderen.","Use the date on the device or in its manual. One reminder starting 30 days before replacement, including dates entered later. Clear a date to remove it.")));
    const dateFields=new Map(), descriptions=new Map();
    const updateDates=()=>{summary.textContent=choose("Vervangingsdatums","Replacement dates")+" · "+[...dateFields.values()].filter(i=>i.value).length;};
    const devices=m.devices||{};
    for(const id of new Set([...Object.keys(devices),...Object.keys(cfg.dates||{})])){
      const device=devices[id], old=cfg.dates?.[id]||"";
      const title=[device?.area, device?.name||choose("Niet meer geselecteerd","No longer selected")].filter(Boolean).join(" · ");
      const row=el("label",undefined,"care-date"), name=el("span",title);
      name.prepend(icon(kindIcons[device?.kind]||"help-circle-outline"));
      const input=el("input");input.type="date";input.name="date-"+id;input.min="1970-01-01";input.max="2199-12-31";input.value=old;
      input.addEventListener("input",updateDates);
      if(!device || device.known===false){
        if(!old)continue;
        input.readOnly=true;
        const remove=button(choose("Wissen","Clear"),()=>{input.value="";updateDates();});
        row.append(name,input,remove);
      }else row.append(name,input);
      dateFields.set(id,input); descriptions.set(id,title); dates.append(row);
    }
    if(!dateFields.size)dates.append(el("p",choose("Voeg eerst een melder toe.","Add a detector first.")));
    updateDates();plan.append(dates);
    fields.replacement.addEventListener("change",()=>{if(fields.replacement.checked) dates.open=true;});
    const receivers=group("cellphone",t.maintenanceRecipients);
    receivers.append(el("small",choose("Kies wie onderhoud ontvangt. Een ontbrekende telefoonroute kan alleen via een andere beschikbare telefoon gemeld worden.","Choose who gets maintenance messages. A missing phone route can only be reported through another available phone.")));
    const stored = new Map(cfg.recipients.map(r => [r.service, r])), removed = new Set(), inputs = [];
    const choices = [...a.recipients, ...cfg.recipients.filter(r => !a.recipients.some(n => n.service === r.service)).map(r => ({...r, name:r.service, missing:true}))];
    if (!choices.length) receivers.append(el("p", t.noRecipients));
    for (const recipient of choices) {
      const row = el("div", undefined, "recipient-row");
      const input = this.checkField(row, `${recipient.name}${recipient.missing ? ' · ' + t.recipient_unavailable : ''}`, stored.get(recipient.service)?.enabled, "maintenance-recipient");
      input.value = recipient.service; inputs.push(input);
      if (stored.has(recipient.service)) {const more=el('details',undefined,'phone-more');more.append(el('summary',t.morePhoneOptions),button(t.forgetRecipient, () => { removed.add(recipient.service); row.remove(); }, "button destructive"));row.append(more);}
      receivers.append(row);
    }
    const read=()=>({
      enabled:enabled.checked, delay:Number(delay.value),
      recipients:inputs.filter(r=>!removed.has(r.value) && (r.checked || stored.has(r.value))).map(r=>({service:r.value,enabled:r.checked})),
      ...Object.fromEntries(Object.entries(fields).map(([key,input])=>[key,input.checked])),
      dates:Object.fromEntries([...dateFields].filter(([,input])=>input.value).map(([id,input])=>[id,input.value]))
    });
    const error = el("p", "", "form-error"); error.setAttribute("role", "alert");
    const save = el("button",t.saveSettings,"button primary"); save.type="submit";
    const actions=el("div",undefined,"actions"); actions.append(button(t.cancel,()=>this.closeDialog()),save);
    form.append(el("small",t.maintenanceDeliveryNote),error,actions);
    form.addEventListener("submit",async event=>{
      event.preventDefault();
      if(form.querySelector(".request-confirmation")){error.textContent=t.finishConfirmation;return;}
      if(!this.data){error.textContent=t.offline;return;}
      const settings=read();
      const selected=Object.keys(fields).filter(k=>settings[k] && k!=="recovery");
      const phones=settings.recipients.filter(r=>r.enabled).map(r=>r.service);
      if(settings.enabled && (!phones.length || !selected.length)){error.textContent=t.invalid_maintenance;return;}
      if(settings.enabled && settings.replacement && !Object.keys(settings.dates).length){
        dates.open=true;error.textContent=choose("Kies minstens één vervangingsdatum of zet de herinnering uit.","Choose at least one replacement date or turn off the reminder.");
        dates.querySelector("input")?.focus();return;
      }
      error.textContent="";
      const send=async confirmed=>{
        save.disabled=true;
        try { await this._hass.callWS({type:"alarmmesh/maintenance_settings",revision,settings,confirmed}); this.clearDraft(); this.closeDialog(); }
        catch(e){error.textContent=t[e.code]||t.error;save.disabled=Boolean(save.dataset.confirmLocked);}
      };
      if(!settings.enabled){await send(false);return;}
      const lines=selected.map(k=>"• "+t["maintenance_"+k]);
      if(settings.unavailable||settings.other_outage||settings.phone_missing)lines.push(t.maintenanceDelay+" · "+duration(settings.delay));
      if(settings.replacement) for(const [id,day] of Object.entries(settings.dates)) lines.push(descriptions.get(id)+" · "+day);
      if(settings.weekly)lines.push(choose("Maandag om 9 uur","Monday at 9 am"));
      lines.push(t.maintenance_recovery+" · "+t[settings.recovery?"enabled":"disabled"],choose("Naar","To")+" · "+phones.join(", "));
      if(!phones.some(id=>a.recipients.some(r=>r.service===id)))lines.push(choose("Geen gekozen telefoonroute beschikbaar.","No selected phone route is available."));
      this.confirmRequest(form,{name:choose("Controleer je keuzes","Review your choices"),confirmationOnly:true,note:lines.join("\n"),execute:()=>send(true)});
      const review=form.querySelector(".request-confirmation");
      review.querySelector(".confirm-execute").textContent=t.saveSettings;
      review.querySelector("label span").textContent=choose("Ik bevestig deze keuzes en ontvangers.","I confirm these settings and recipients.");
      review.scrollIntoView?.({block:"start"});
    });
    this.trackDraft(form,revision,read);
    dialog.append(form);
  }
  previewForm(dialog, detail) {
    const t = this.t, group = this.data.groups.find(g=>g.id===detail.id);
    if (!group) { dialog.append(el("p", t.not_found)); return; }
    dialog.append(el("h2", t.actionExample), el("p", t.exampleNoOutput, "notice"), el("p", t.previewNote));
    if (!group.members.length) { dialog.append(el("p", t.emptyGroup)); return; }
    const label = el("label", t.previewSource); label.htmlFor = "preview-source";
    const select = el("select"); select.id = "preview-source";
    for (const id of group.members) { const option=el("option",this.data.sources.find(s=>s.entity_id===id)?.name || id); option.value=id; option.selected=id===(detail.source || group.members[0]); select.append(option); }
    const output=el("div",undefined,"preview-output"); output.setAttribute("role","status");
    const load = async () => {
      const source=select.value; detail.source=source; output.replaceChildren(el("p",t.loading));
      try {
        const result=await this._hass.callWS({type:"alarmmesh/preview",group_id:group.id,source});
        if (!output.isConnected || this.detail!==detail || detail.source!==source || !this.data) return;
        if (result.revision !== this.data.revision || result.readonly !== true) { output.replaceChildren(el("p",t.previewStale)); return; }
        output.replaceChildren(el("h3", t.groups));
        if (result.paused) output.append(el("p",t.execution_paused,"notice"));
        for (const row of result.groups) output.append(el("p",`${this.data.groups.find(g=>g.id===row.id)?.name || t.groups}: ${t[row.can_start ? 'preview_can_start' : 'preview_origin_blocked']}`));
        output.append(el("h3", t.linkTogether), el("p",t[result.linking_enabled ? 'enabled':'disabled']));
        if (!result.targets.length) output.append(el("p",t.checkNoTargets));
        for (const row of result.targets) output.append(el("p",`${this.data.sources.find(s=>s.entity_id===row.source)?.name || row.source}: ${t[row.reason] || t.guide_unknown}`),el("small",t[row.eligible !== true ? 'preview_stop_unassessed' : row.safe_stop ? 'automation_stop_separate' : 'no_safe_stop']));
        output.append(el("h3",t.notifications),el("p",t[result.notifications_enabled ? 'enabled':'disabled']));
        for (const row of result.phones) output.append(el("p",`${row.target.replace(/^mobile_app_/, '')}: ${t[row.reason] || t.guide_unknown}`));
        output.append(el("h3",t.incidentActions),el("p",t[result.actions_enabled ? 'enabled':'disabled']));
        for (const row of result.scripts) output.append(el("p",`${t['phase_'+row.phase]} ${row.order} · ${row.name}: ${t[row.reason] || t.guide_unknown}`));
        output.append(el("h3",t.maintenanceRecovery),el("p",t.previewRecovery),el("p",result.recovery_sources.map(id=>this.data.sources.find(s=>s.entity_id===id)?.name || id).join(', ')),el("p",`${t.recoveryNotification}: ${t[result.notification_recovery ? 'enabled':'disabled']}`),el("p",t.physicalNotTested));
      } catch(e) { if(output.isConnected) output.replaceChildren(el("p",t[e.code] || t.error)); }
    };
    select.addEventListener("change",load); dialog.append(label,select,button(t.alarmRoute,()=>this.openDialog({kind:"route",id:select.value})),output); load();
  }

  phoneRouteCards(parent, phones) {
    const t=this.t;
    parent.append(el("p",t.globalPhones,"muted"));
    const active=el("div",undefined,"phone-route-active");
    const others=el("details",undefined,"phone-route-others");
    const unused=phones.filter(p=>!p.selected);
    others.append(el("summary",`${t.otherPhones} (${unused.length})`));
    for(const phone of phones) {
      const card=el("section",undefined,"phone-route-card");
      const raw=this.data.automation?.recipients.find(r=>r.service===phone.target)?.name || phone.target.replace(/^mobile_app_/,"");
      const title=el("div",undefined,"phone-route-title");title.append(icon("cellphone"),el("h4",raw.replaceAll('_',' ')));
      const state=!phone.selected ? 'phoneNotChosenShort' : !phone.available ? 'phoneUnavailableShort' : !phone.enabled ? 'phoneAutoOffShort' : phone.eligible ? 'phoneReadyShort' : 'phoneBlockedShort';
      title.append(el("span",t[state],`phone-route-status ${phone.selected && !phone.eligible ? 'warning-text' : ''}`));card.append(title);
      if(phone.selected) {
        if(phone.profile)card.append(el("p",this.phoneSummary(phone.profile),"phone-route-profile"));
        if(!phone.eligible)card.append(el("p",t[phone.reason] || t.guide_unknown));
        card.append(el("small",t.phoneDeliveryUnconfirmed));
      }
      const details=el("details",undefined,"phone-route-details");details.append(el("summary",t.technicalDetails),el("small",phone.target),el("p",`${t[phone.available?'phoneServiceFound':'phoneUnavailableShort']} · ${t[phone.enabled?'automaticOn':'automaticOff']}`));card.append(details);
      (phone.selected ? active : others).append(card);
    }
    if(!phones.some(p=>p.selected))active.append(el("p",t.noPhonesChosen));
    parent.append(active);
    if(unused.length)parent.append(others);
  }
  routeForm(parent, detail) {
    const t = this.t;
    const routeDetails=el("details",undefined,"drill-route-details");
    routeDetails.append(el("summary",this._hass.language?.startsWith("nl") ? "Bekijk de route-instellingen" : "View route settings"));
    const output = el("div", undefined, "route-sections");
    let serial = 0;
    // A group revision alone does not cover receiver settings, source loss or changed control identities.
    const routeContext = data => JSON.stringify([
      data.entry_id, data.revision, data.routing_revision, data.phone_preferences, data.alert_texts,
      data.matter_revision, data.groups, data.sources, data.heat?.sources,
      data.incident, data.selftest, data.automation?.settings, data.automation?.notification_routes,
      data.automation?.recipients, data.automation?.scripts, data.automation?.episodes, data.automation?.error
    ]);
    let context = routeContext(this.data);
    const load = async () => {
      if (!this.data) return;
      const request = ++serial;
      const connectionGeneration = this.generation;
      output.replaceChildren(el("p", t.loading));
      try {
        const result = await this._hass.callWS({type:"alarmmesh/route", source:detail.id});
        if (request !== serial || connectionGeneration !== this.generation || !output.isConnected || !this.data) return;
        if (result.revision !== this.data.revision || !result.readonly || (result.source && result.source!==detail.id)) {
          output.replaceChildren(el("p", t.previewStale));
          return;
        }
        detail.dispose?.();parent.querySelector(".exercise")?.remove();
        exercise(this,parent,detail,result);
        output.replaceChildren(el("h3", t.linkTogether));
        if (!result.targets.length) output.append(el("p", t.checkNoTargets));
        for (const target of result.targets) {
          const card = el("section", undefined, "route-target");
          card.append(el("h4", this.sourceName(target.source)), el("p", t[target.eligible ? "routeOnce" : "routeBlocked"]));
          for (const via of target.via) {
            const group = this.data.groups.find(g => g.id === via.group);
            card.append(el("p", `${group?.name || t.groups} · ${t[via.reason] || t.guide_unknown}`));
          }
          output.append(card);
        }
        output.append(el("h3", t.notifications));
        this.phoneRouteCards(output, result.phones);
        if (result.notification_preview) { const preview=el("details"); preview.append(el("summary",t.messagePreview),el("strong",result.notification_preview.title),el("p",result.notification_preview.message,"message-preview"),el("small",t.phoneDeliveryUnconfirmed));output.append(preview); }
        output.append(button(t.configureNotifications, () => this.openDialog({kind:"settings"})));
        for (const assessment of result.groups) {
          const group = this.data.groups.find(g => g.id === assessment.group);
          const card = el("section", undefined, "route-target");
          card.append(el("h3", group?.name || t.groups));
          for (const script of assessment.scripts) card.append(el("p", `${t["phase_" + script.phase]} ${script.order} · ${script.name} · ${t[script.reason] || t.guide_unknown}`));
          if (!assessment.scripts.length) card.append(el("p", t.noGroupScripts));
          if (group) card.append(button(t.optionalActions, () => this.openDialog({kind:"edit", group, section:"actions"})));
          output.append(card);
        }
        output.append(el("p", t.previewRecovery), el("p", t.routeScripts), el("small", t.physicalNotTested));
      } catch (error) {
        if (request === serial && output.isConnected) output.replaceChildren(el("p", t[error.code] || t.error));
      }
    };
    detail.suspend = () => {
      ++serial;
      detail.pauseExercise?.();
      if (!detail.pauseExercise) routeDetails.open = true;
      routeDetails.querySelector("button").disabled = !this.data;
      output.replaceChildren(el("p", t.previewStale));
    };
    detail.resumed = () => {
      const next = routeContext(this.data);
      routeDetails.querySelector("button").disabled = false;
      if (next !== context) {
        context = next;
        detail.suspend();
      } else {
        detail.resumeExercise?.();
      }
    };
    routeDetails.append(button(t.refreshData, load), output);parent.append(routeDetails);
    load();
  }
  alarmSettingsForm(parent, detail) {
    const t=this.t;parent.append(el('h2',t.myAlarmSettings),el('p',t.alarmSettingsNote));
    if (!this.hasLiveAlarm(this.data)) parent.append(checkButton(this));
    const output=el('div',undefined,'alarm-settings-list');let serial=0;
    const navigate=(next)=>this.openDialog({...next,returnTo:'alarmsettings'});
    const load=async()=>{const id=++serial;output.setAttribute('aria-busy','true');
      try{const result=await this._hass.callWS({type:'alarmmesh/alarm_settings'});if(id!==serial || !output.isConnected || !this.data)return;
        if(!result.readonly || result.revision!==this.data.revision)throw {code:'previewStale'};
        const opened=new Set([...output.querySelectorAll('details[open]')].map(n=>n.dataset.source));output.replaceChildren();
        for (const source of otherSources(this.data)) {
          const card = el("details", undefined, "alarm-setting-card");
          card.dataset.source = source.key; card.open = opened.has(source.key);
          card.append(el("summary", [t[source.kind + "Title"], source.name].filter(Boolean).join(" · ")));
          const groups = (this.data.hazard_groups || []).filter(g => source.groups?.includes(g.id));
          const phones = source.phones ?? hazardData(this.data, source.kind).configured_phones ?? [];
          card.append(el("p", groups.length ? groups.map(g => g.name).join(", ") : t.defaultPhones));
          card.append(el("p", phones.map(id => this.routingPhoneName(id)).join(", ") || t.noSourcePhones));
          if (!this.hasLiveAlarm(this.data)) card.append(button(t.silentDrill, () =>
            navigate({kind:"coDrill", hazard:source.kind, id:source.key})));
          output.append(card);
        }
        if(!result.rows.length && !otherSources(this.data).length)output.append(el('p',t.empty),button(t.choose,()=>this.choose()));
        for(const row of result.rows){const source=this.data.sources.find(s=>s.entity_id===row.source);if(!source)continue;
          const card=el('details',undefined,'alarm-setting-card');card.dataset.source=row.source;card.open=opened.has(row.source);
          card.append(el('summary',this.sourceName(row.source)),this.badge({status:row.status}));
          if(!['NO_SMOKE_REPORTED','SMOKE_REPORTED'].includes(row.status))card.append(el('p',t[row.status==='UNREACHABLE'?'recovery_temporary':row.status==='MISSING'?'recovery_missing':'UNKNOWN']),button(t.inspectDetector,()=>navigate({kind:'source',id:row.source})));
          card.append(el('h3',t.groups));for(const g of row.groups){const group=this.data.groups.find(x=>x.id===g.id);if(group)card.append(button(group.name,()=>navigate({kind:'group',id:g.id})));}if(!row.groups.length)card.append(el('p',t.noGroups));
          card.append(el('h3',t.linkTogether));if(!row.targets.length)card.append(el('p',t.noConfiguredTargets));
          for(const target of row.targets){const section=el('section');section.append(el('h4',this.sourceName(target.source)),el('p',t[target.eligible?'routeReady':'routeBlocked']));if(target.via.length>1)section.append(el('small',t.sharedTarget));
            for(const via of target.via){const group=this.data.groups.find(g=>g.id===via.group);section.append(el('p',`${group?.name || t.groups}: ${t[via.reason] || t.guide_unknown}`));if(group)section.append(button(t.reviewAssignment,()=>navigate({kind:'edit',group,section:'actions'})));}card.append(section);}
          card.append(el('h3',t.notifications));this.phoneRouteCards(card,row.phones);
          card.append(button(t.configureNotifications,()=>navigate({kind:'settings'})),el('h3',t.incidentActions));
          let scripts=0;for(const g of row.groups)for(const action of g.scripts){scripts++;card.append(el('p',`${this.data.groups.find(x=>x.id===g.id)?.name || t.groups} · ${t['phase_'+action.phase]} ${action.order}: ${action.name}`),el('p',t[action.reason] || t.guide_unknown));const group=this.data.groups.find(x=>x.id===g.id);if(group)card.append(button(t.reviewAssignment,()=>navigate({kind:'edit',group,section:'actions'})));}
          if(!scripts)card.append(el('p',t.noGroupScripts));output.append(card);
        }
      }catch(e){if(id===serial && output.isConnected)output.replaceChildren(el('p',t[e.code] || t.error));}finally{if(id===serial)output.removeAttribute('aria-busy');}};
    detail.refresh=load;parent.append(button(t.refreshData,load),output);load();
  }
  recoveryForm(parent,detail) {
    const t = this.t;
    parent.append(el("h2", t.recoverSource), el("p", this.sourceName(detail.id)));
    const steps = el("ol", undefined, "recovery-steps");
    for (const step of t.recoveryPreparation) steps.append(el("li", step));
    parent.append(steps);
    parent.append(button(t.choose,()=>this.choose()),button(t.notifications,()=>this.go("settings")),button(t.groups,()=>this.go("groups")));
    const output=el("div");parent.append(output);
    detail.showMemberships = () => {
      const attempt = detail.pendingRecovery;
      if (!attempt || !this.data) return;
      delete detail.pendingRecovery;
      const summary = el("section", undefined, "notice recovery-summary");
      summary.setAttribute("role", "status");
      summary.append(el("h3", t.recoveryCurrent), el("p", t.recoveryLostReply));
      for (const item of attempt.groups) {
        const group = this.data.groups.find(g => g.id === item.id);
        const members = group?.members || [];
        const names = [detail.id, attempt.target].filter(id => members.includes(id)).map(id => this.sourceName(id));
        const state = group ? names.join(", ") || t.recoveryNeither : t.recoveryGroupGone;
        summary.append(el("p", (group?.name || item.name) + " · " + state));
      }
      output.replaceChildren(summary);
    };
    const load=async()=>{output.replaceChildren(el("p",t.loading));try{const plan=await this._hass.callWS({type:"alarmmesh/recovery",source:detail.id});if(!output.isConnected || !this.data)return;output.replaceChildren(el("p",plan.selected ? t.recoveryOldSelected:t.recoveryOldRemoved));
      if(plan.blocked || plan.outputs_enabled){output.append(el("p",t[plan.blocked ? "recovery_busy":"recovery_disable"]));return;}
      const form=el("form"),select=el("select");select.setAttribute("aria-label",t.recoveryCandidate);for(const c of plan.candidates){const o=el("option",this.sourceName(c.entity_id));o.value=c.entity_id;o.selected=detail.replacement===c.entity_id;select.append(o);}form.append(el("label",t.recoveryCandidate),select);const checks=[];
      if(detail.replacement&& !plan.candidates.some(c=>c.entity_id===detail.replacement)){output.append(el("p",t.control_changed));return;}
      for(const id of plan.groups){const c=this.checkField(form,this.data.groups.find(g=>g.id===id)?.name || id,false,"recovery-group");c.value=id;checks.push(c);}
      const error=el("p", "","form-error");form.append(el("p",t.recoveryAuthority),error);const save=el("button",t.recoveryReview,"button primary");save.type="submit";save.disabled=!plan.candidates.length || !plan.groups.length;form.append(save);
      form.addEventListener("submit",event=>{event.preventDefault();if(form.querySelector('.request-confirmation'))return;const target=select.value,groups=checks.filter(c=>c.checked).map(c=>c.value);if(!groups.length){error.textContent=t.invalid_members;return;}this.confirmRequest(form,{name:t.recoverSource,confirmationOnly:true,note:`${t.changeChanged}: ${this.sourceName(detail.id)} → ${this.sourceName(target)}\n${groups.map(id=>this.data.groups.find(g=>g.id===id)?.name || id).join(', ')}\n${t.recoveryAuthority}`,execute:async()=>{
        const attempt = {target, groups: groups.map(id => ({id, name: this.data.groups.find(g => g.id === id)?.name || id}))};
        detail.pendingRecovery = attempt;
        try{await this._hass.callWS({type:"alarmmesh/recovery",source:detail.id,target,groups,token:plan.token,confirmed:true});if(detail.pendingRecovery !== attempt || attempt.interrupted)return;delete detail.pendingRecovery;output.replaceChildren(el("p",t.recoverySaved),button(t.groups,()=>this.go("groups")),button(t.choose,()=>this.choose()));} catch(e) {
          if (detail.pendingRecovery !== attempt || attempt.interrupted) return;
          error.textContent=t[e?.code] || t.error;
          if (e?.code && t[e.code]) delete detail.pendingRecovery;
          else attempt.interrupted = true;
        }
      }});});output.append(form);
    }catch(e){if(output.isConnected)output.replaceChildren(el("p",t[e.code] || t.error));}};
    parent.append(button(t.refreshData,async()=>{
      if (!detail.pendingRecovery) return load();
      if (!detail.pendingRecovery.interrupted || !this.data) return;
      const generation = this.generation;
      const attempt = detail.pendingRecovery;
      try {
        const fresh = await this._hass.callWS({type:"alarmmesh/current"});
        if (!fresh.available || this.detail !== detail || generation !== this.generation || detail.pendingRecovery !== attempt) return;
        this.data = fresh;
        detail.showMemberships();
      } catch { if (output.isConnected) output.append(el("p",t.error)); }
    }));load();
  }
  async loadDiagnostics() {
    if (!this.data || !this._hass.user?.is_admin) return;
    this.diagnostics=null; this.diagnosticError=false;
    const connection=this.connection, generation=this.generation;
    try { const report=await this._hass.callWS({type:"alarmmesh/diagnostics"}); if(this.isConnected && this.connection===connection && generation===this.generation && this.data && this._hass.user?.is_admin) this.diagnostics=report; }
    catch { this.diagnosticError=true; }
    if(this.page==="diagnostics") this.render();
  }
  renderDiagnostics(parent) {
    const t=this.t, report=this.diagnostics;
    const refresh = button(t.refreshReport,()=>this.loadDiagnostics());
    refresh.prepend(icon("refresh"));
    const heading = parent.querySelector("h1");
    const row = el("div",undefined,"home-title collection-title");
    heading.before(row); row.append(heading,refresh);
    parent.append(el("p",t.diagnosticNote,"notice"));
    if(!report) { parent.append(el("p",this.diagnosticError ? t.error : t.loading)); return; }
    const table=el("dl");
    for(const [key,value] of Object.entries(report.versions || {})) table.append(el("dt",key==="alarmmesh" ? "AlarmMesh" : "Home Assistant"),el("dd",value));
    for(const [key,value] of Object.entries(report.counts || {})) table.append(el("dt",t['count_'+key] || t.guide_unknown),el("dd",String(value)));
    table.append(el("dt",t.sources),el("dd",t[report.result.availability] || t.guide_unknown)); parent.append(table);
    for(const source of report.sources || []) parent.append(el("p",`${source.alias} · ${t[source.provider] || t.guide_unknown} · ${source.model === "unknown" ? t.guide_unknown : source.model} · ${t[source.assessment] || t.guide_unknown}`));
    for(const problem of report.problems || []) { const row=el("section",undefined,"notice"); row.append(el("h3",problem.source || problem.group || "AlarmMesh"),el("p",t[problem.reason] || t.guide_unknown),el("p",t['diagnose_'+problem.setting] || t.diagnosticConsequence),button(t.reviewAssignment,()=>problem.setting==="maintenance" ? this.go("maintenance") : problem.setting==="groups" ? this.go("groups") : problem.setting==="notifications" ? this.go("settings") : this.choose())); parent.append(row); }
    for(const recipient of report.recipients || []) if(!recipient.available) parent.append(el("p",`${recipient.alias}: ${t.recipient_unavailable}`));
    for(const error of report.recorded_errors || []) parent.append(el("p",`${error.target}: ${t['delivery_'+error.status] || t[error.status] || t.guide_unknown}`));
    const label=el("label",t.reportPreview); label.htmlFor="support-report";
    const area=el("textarea"); area.id="support-report"; area.readOnly=true; area.value=JSON.stringify(report,null,2); area.rows=16;
    const status=el("p", ""); status.setAttribute("role","status");
    const preview = el("section",undefined,"notice report-preview");
    parent.append(preview);
    preview.append(label,area,button(t.copyReport,async()=>{ try { await navigator.clipboard.writeText(area.value); status.textContent=t.reportCopied; } catch { area.focus(); area.select?.(); status.textContent=t.copyManually; } }),status);
  }
  checkField(parent, text, checked, name) {
    const label = el("label", undefined, "check"), input = el("input");
    input.type = "checkbox"; input.checked = Boolean(checked); input.name = name;
    label.append(input, el("span", text)); parent.append(label); return input;
  }
  lockControls(parent) {
    const controls = [...parent.querySelectorAll("input,select,button")].map(node => [node, node.disabled]);
    for (const [node] of controls) { node.dataset.confirmLocked = "true"; node.disabled = true; }
    return () => {
      for (const [node, disabled] of controls) { delete node.dataset.confirmLocked; node.disabled = disabled || Boolean(node.dataset.reopenRequired); }
      if (!this.data) this.offlineDraft();
    };
  }
  confirmRequest(parent, detail) {
    const t = this.t;
    const extra = detail.soundTest ? {sound_test:detail.soundTest} : {};
    const cancelLabel = detail.trigger ? t.cancelSoundTest : t.cancel;
    const mount = section => {
      if (!detail.trigger) { parent.append(section); return; }
      // A test acknowledgement must never mark a profile as edited.
      for (const event of ["input","change"]) section.addEventListener(event, e => e.stopPropagation());
      detail.trigger.closest(".phone-profile").append(section);
    };
    if(detail.actionKind==='notification' && this.data?.automation?.profile_support && !detail.phonePlan) {
      const previous=parent.querySelector('.request-confirmation');previous?.restore?.();previous?.remove();
      const restore=this.lockControls(parent),pending=el('section',undefined,'notice request-confirmation');pending.restore=restore;
      const status=el('p',t.loading);pending.append(status,button(cancelLabel,()=>{pending.remove();restore();detail.trigger?.focus();}));mount(pending);
      if (detail.trigger) pending.querySelector("button").focus();
      const generation=this.generation;
      if(typeof globalThis.crypto?.getRandomValues!=='function'){status.textContent=t.request_random_unavailable;return;}
      const request=Array.from(globalThis.crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
      this._hass.callWS({type:'alarmmesh/notification_preview',target:detail.target,request_id:request,...extra}).then(plan=>{
        if(!pending.isConnected || generation!==this.generation || !this.data)return;
        if(plan.context!==this.data.automation.confirmations[detail.target]) {status.textContent=t.notification_confirmation_stale;return;}
        pending.remove();restore();this.confirmRequest(parent,{...detail,phonePlan:plan});
      }).catch(e=>{if(pending.isConnected)status.textContent=t[e.code] || t.offline;});return;
    }
    const previous = parent.querySelector(".request-confirmation"); previous?.restore?.(); previous?.remove();
    const restore = this.lockControls(parent);
    const box = el("section", undefined, "notice request-confirmation");
    box.restore = restore;
    if (detail.actionKind === "notification") {
      box.dataset.notificationTarget = detail.target;
      box.dataset.notificationToken = detail.phonePlan?.context || this.data?.automation?.confirmations?.[detail.target] || "";
      detail.identity = detail.phonePlan?.confirmation || box.dataset.notificationToken;
    }
    if(detail.changes)this.changeSummary(box,detail.changes.kind,detail.changes.before,detail.changes.after);
    const summaryRevision=detail.changes?.kind==='phones' ? this.data?.automation?.settings.revision : this.data?.revision;
    const summaryStale=()=>detail.changes && summaryRevision!==(detail.changes.kind==='phones' ? this.data?.automation?.settings.revision : this.data?.revision);
    box.append(el("h3", detail.name || t.explicitTest), el("p", detail.note || (detail.actionKind === "selftest" ? t.selfTestWarning : detail.actionKind === "script" ? t.scriptConsequences : t.notifyTestWarning)));
    const ack = this.checkField(box, detail.soundTest ? t.confirmSound : t.confirmExactTarget, false, "confirm-request");
    const error = el("p", "", "form-error"); error.setAttribute("role", "alert");
    const status = el("p", "", "request-status"); status.setAttribute("role", "status");
    const execute = button(detail.confirmationOnly ? t.confirmRequest : detail.actionKind==='notification' ? t.sendPhoneTest : detail.actionKind==='selftest' ? t.startSelfTest : t.runScriptTest, async () => {
      if (execute.disabled || execute.dataset.started) return;
      if (detail.soundTest && this.hasLiveAlarm(this.data)) { error.textContent = t.sound_test_blocked; return; }
      if(summaryStale()){ack.checked=false;error.textContent=t.conflict;return;}
      if (detail.actionKind === "notification" && (!detail.identity || box.dataset.notificationToken !== this.data?.automation?.confirmations?.[detail.target])) {
        ack.checked = false; status.textContent = t.notification_confirmation_stale; return;
      }
      if (!ack.checked) { error.textContent = t.test_confirmation_required; ack.focus(); return; }
      if (!this.data) { error.textContent = t.offline; return; }
      error.textContent = "";
      execute.disabled = true;
      execute.dataset.started = "true";
      status.textContent = t.delivery_sending;
      if (detail.trigger) { cancel.textContent = t.soundDone; ack.disabled = true; }
      if (detail.execute) { await detail.execute(); return; }
      try {
        if (typeof globalThis.crypto?.getRandomValues !== "function") throw Object.assign(new Error("Secure random values unavailable"), { code: "request_random_unavailable" });
        // getRandomValues also works on local HTTP; randomUUID requires a secure context.
        const request = detail.phonePlan?.request_id || Array.from(globalThis.crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, "0")).join("");
        if (detail.actionKind === "selftest") box.dataset.selftestRequest = request;
        if (detail.actionKind === "notification") box.dataset.deliveryRequest = request;
        const result = await this._hass.callWS({ type: "alarmmesh/test", kind: detail.actionKind, target: detail.target, identity: detail.identity || "", confirmed: true, request_id: request, ...extra });
        status.textContent = t[(detail.actionKind === "selftest" ? "test_" : "delivery_") + result.status] || t.error;
        this.updateTestResult();
      } catch (e) {
        if (detail.actionKind === "notification") status.textContent = t[e.code] || t.delivery_outcome_unknown;
        else error.textContent = t[e.code] || t.error;
      }
    }, "button destructive confirm-execute");
    const cancel = button(cancelLabel, () => { box.remove(); restore(); detail.trigger?.focus(); if (parent.tagName === "DIALOG" && this.detail?.kind === "test") this.closeDialog(); });
    box.append(status, error, cancel, execute); mount(box);
    if (detail.soundTest) {
      box.classList.add("trial-review");
      const {profile, message} = detail.phonePlan;
      box.insertBefore(el("strong", detail.soundTest.voice ? message.data.tts_text : this.phoneSummary(profile), "trial-value"), ack.parentElement);
      if (profile.critical) box.insertBefore(el("p", t.loudTrial, "warning-text"), ack.parentElement);
      box.append(el("small", t.phoneDeliveryUnconfirmed));
    } else if (detail.actionKind === "notification" && (detail.phonePlan || this.data?.automation?.test_preview)) {
      const preview = detail.phonePlan?.message || this.data.automation.test_preview;
      box.insertBefore(el("p", `${preview.title}\n${preview.message}`, "message-preview"), ack.parentElement);
      if(detail.phonePlan)box.insertBefore(el('p',`${this.phoneSummary(detail.phonePlan.profile)}. ${detail.phonePlan.profile?.critical ? t.criticalTestWarning : t.phoneUnchecked}`,'notice'),ack.parentElement);
      box.append(el("small", t.phoneDeliveryUnconfirmed), button(t.refreshConfirmation, () => this.confirmRequest(parent, {...detail,phonePlan:null})));
    }
    if (!detail.trigger) ack.focus();
    if (detail.trigger) {
      // Focus the review heading first so screen readers announce the target.
      const heading = box.querySelector("h3");
      heading.tabIndex = -1; heading.focus({preventScroll:true});
      box.scrollIntoView?.({block:"start",behavior:"instant"});
    }
  }
  updateTestResult() {
    for (const box of this.shadowRoot.querySelectorAll("[data-notification-target]")) {
      const status = box.querySelector(".request-status");
      if (box.dataset.deliveryRequest) {
        const receipt = this.data?.automation?.manual_results?.find(row => row.request_id === box.dataset.deliveryRequest);
        if (receipt) status.textContent = this.t['delivery_' + receipt.status] + (receipt.error ? ` · ${this.t[receipt.error] || this.t.deliveryAdvice}` : "");
        else if (!this.data) status.textContent = this.t.delivery_outcome_unknown;
      } else if (this.data?.automation?.confirmations?.[box.dataset.notificationTarget] !== box.dataset.notificationToken) {
        box.querySelector('[name="confirm-request"]').checked = false;
        status.textContent = this.t.notification_confirmation_stale;
      }
    }
    const result = this.data?.selftest;
    for (const box of this.shadowRoot.querySelectorAll("[data-selftest-request]")) {
      if (result?.request_id === box.dataset.selftestRequest) box.querySelector(".request-status").textContent = this.t["test_" + result.status] || this.t.error;
    }
  }

  renderGroupStop(parent, group, showGroupName = false) {
    const t = this.t, choices = group.group_stop_choices || [];
    const active = this.data.incident?.active_sources || [];
    const result = this.groupStopResults.get(group.id);
    if (!group.linking?.enabled || !group.linking.bindings?.length ||
        (!choices.length && !result && !(group.origins || group.members).some(id => active.includes(id)))) return;
    const section = el("section", undefined, "notice group-stop");
    if (showGroupName) section.append(el("h3", group.name));
    if (choices.length) {
      const ids = choices.map(row => row.start_id);
      const revision = this.data.revision, generation = this.generation;
      const action = button(t.groupStop, async () => {
        if (!action.isConnected || action.disabled || !this.data || this.generation !== generation ||
            this.groupStopResults.get(group.id)?.busy) return;
        action.disabled = true;
        const status = {busy:true, starts:ids};
        this.groupStopResults.set(group.id, status);
        this.refreshGroupStop();
        try {
          const reply = await this._hass.callWS({
            type:"alarmmesh/group_stop", group_id:group.id, revision, start_ids:ids
          });
          status.message = t.groupStopResult.replace("{sent}", String(reply.accepted))
            .replace("{total}", String(reply.requested));
        } catch { status.message = t.groupStopUnknown; }
        status.busy = false;
        if (generation === this.generation) this.refreshGroupStop();
      }, "button primary group-stop-action");
      action.disabled = Boolean(result?.busy);
      action.dataset.sticky = "stop-group-" + group.id;
      section.append(el("p", t.groupStopDetectors + " · " + choices.map(row => this.sourceName(row.source, true)).join(", ")),
        action, el("p", t.groupStopOwnSmoke));
    } else if (!result) section.append(el("p", t.groupStopUnavailable));
    if (result) {
      const feedback = el("p", result.busy ? t.groupStopBusy : result.message);
      feedback.setAttribute("role", "status");
      section.append(feedback);
      for (const target of this.data.incident?.targets || []) {
        if (target.stop_feedback && result.starts.includes(target.start_id)) {
          section.append(el("p", this.sourceName(target.source, true) + " · " +
            this.t["activity_result_" + target.stop_feedback], "stop-feedback"));
        }
      }
    }
    parent.append(section);
  }
  refreshGroupStop() {
    this.render();
    if (this.detail?.kind === "group") this.renderDialog();
  }
  sourceName(id, omitMissingRoom = false) {
    if (id?.startsWith?.("sensor.")) {
      const reading = this.data.climate?.sensors.find(s=>s.entity===id);
      if (reading) return reading.name;
    }
    const source = this.data.sources.find(s => s.entity_id === id);
    if (!source) {
      const hazard = otherSources(this.data).find(s => s.key === id || s.entity_id === id);
      return hazard ? [...new Set([hazard.name || id, hazard.area].filter(Boolean))].join(" · ") : id;
    }
    const duplicate = this.data.sources.some(other => other.entity_id !== id && other.name === source.name && other.area_id === source.area_id);
    const room = source.area_name || (omitMissingRoom ? "" : this.t.noRoom);
    return [source.name || id, room, duplicate ? id : ""].filter(Boolean).join(" · ");
  }
  notificationReceipt(parent,row) {
    const t=this.t,card=el("section",undefined,"notice");
    card.append(el("strong",`${t.explicitTest} · ${this.routingPhoneName(row.target)}`),el("p",t['delivery_'+row.status] || t.guide_unknown),el("small",this.formatTime(row.started)));
    if(row.kind==="notification") {
      if(row.alarm_profile)card.append(el('p',this.phoneSummary(row.alarm_profile)));
      card.append(el("p",t.phoneDeliveryUnconfirmed));
      const saved=this.data.phone_evidence?.requests.find(r=>r.request_id===row.request_id);
      if(saved?.attempted && saved.status!=='sending')card.append(button(t.recordObservation,()=>this.openDialog({kind:'phoneObservation',id:row.request_id})));
      if(["failed","blocked","outcome_unknown"].includes(row.status)) card.append(el("p",t[row.error] || t.deliveryAdvice),button(t.configureNotifications,()=>this.openDialog({kind:"settings"})));
    }
    const details=el("details");details.append(el("summary",t.requestContext),el("p",row.request_id || t.guide_unknown));card.append(details);parent.append(card);
  }
  draftKey(detail=this.detail) {return detail ? detail.kind+":"+(detail.id || detail.group?.id || "new") : "";}
  draftSignature() {const d=this.data;if(!d)return "";return JSON.stringify([d.sources.map(s=>[s.entity_id,s.reminder_identity || null,s.capability?.matter?.fingerprint || null,s.capability?.controls?.map(c=>[c.target,c.identity]) || [],s.selftest?.control?.identity || null]),(d.automation?.scripts || []).map(s=>[s.entity_id,s.identity]),(d.automation?.recipients || []).map(r=>r.service).sort()]);}
  clearDraftsForOldUser(id) {this.drafts.clearUser(id);}
  clearDraft() {this.drafts.remove(this._hass?.user?.id,this.data?.entry_id,this.draftKey());}
  trackDraft(form,revision,read) {
    const user=this._hass?.user?.id,entry=this.data?.entry_id,detail=this.detail,signature=this.draftSignature(),target=detail.id || detail.group?.id || "new";
    const capture=event=>{if(!form.isConnected || !user || event.target?.closest?.('.request-confirmation,.link-confirmation,.picker-controls'))return;try{this.drafts.put(user,entry,detail.kind,target,revision,signature,read());}catch{this.drafts.error=true;}};
    form.addEventListener("input",capture);form.addEventListener("change",capture);
    form.addEventListener("click",event=>{if(event.target?.closest?.('.request-confirmation,.link-confirmation,.sound-trial'))return;setTimeout(()=>capture(event),0);});
  }
  renderDrafts(parent) {
    const entries=Object.entries(this.drafts.read(this._hass?.user?.id,this.data?.entry_id));
    if(!entries.length)return;const t=this.t,box=el("section",undefined,"notice draft-list");box.append(el("h2",t.draftFound),el("p",t.draftReview));
    for(const [key,draft] of entries) {
      const label=t[draft.kind==="edit" ? "groups" : draft.kind==="reminder" ? "reminders" : draft.kind==="maintenance" ? "maintenanceNotifications" : "notifications"];
      const group=this.data.groups.find(g=>g.id===draft.target);
      if(draft.kind==="edit" && draft.target!=="new" && !group) box.append(el("p",t.draftChanged));
      else box.append(button(`${t.continueDraft}: ${label}`,()=>{const detail={kind:draft.kind};if(draft.kind==="edit")detail.group=group || null;if(draft.kind==="reminder")detail.id=draft.target;this.openDialog(detail);}));
      box.append(button(t.discardDraft,()=>{this.drafts.remove(this._hass?.user?.id,this.data?.entry_id,key);this.render();}));
    }parent.append(box);
  }
  providerLabel(cap) {
    if(cap.origin!=="matter") return this.t[cap.origin] || this.t.unknown_origin;
    return `${this.t.matter} · ${this.t['transport_'+(cap.matter?.transport || 'unknown')]}`;
  }
  matterDetails(parent,source) {
    const t=this.t, info=source.capability.matter;
    parent.append(el("p",t['matter_kind_'+info.source_kind] || t.matter_origin_unknown));
    const table=el("dl",undefined,"matter-functions");
    for(const row of info.functions || []) {table.append(el("dt",t['matter_function_'+row.key] || t[row.key] || row.key),el("dd",t[row.reason] || t.guide_unknown));}
    parent.append(table);
    if(info.identity_changed && info.fingerprint) parent.append(button(t.reviewMatterIdentity,()=>{
      const current=this.data; if(!current)return;
      const groups=current.groups.filter(g=>g.members.includes(source.entity_id));
      this.confirmRequest(parent,{name:source.name,confirmationOnly:true,note:`${t.matterIdentityNote}\n${source.name} · ${source.model || t.guide_unknown}\n${groups.map(g=>`${g.name}: ${t[g.linking?.enabled ? 'enabled':'disabled']}`).join('\n')}`,execute:async()=>{
        if(!this.data)return;const status=el("p", "");parent.append(status);
        try{await this._hass.callWS({type:"alarmmesh/matter_review",source:source.entity_id,identity:info.fingerprint,revision:current.matter_revision,confirmed:true});this.closeDialog();}catch(e){status.textContent=t[e.code] || t.error;}
      }});
    }));
    parent.append(button(t.matterHelp,()=>this.go("matterHelp")));
  }
  renderMatterHelp(parent) {
    const t = this.t;
    const guide = el("section", undefined, "setup-guide matter-steps");
    guide.append(el("p",t.matterHelpIntro));
    parent.append(guide);
    const steps=el("ol",undefined,"incident-flow");for(let i=1;i<=6;i++) steps.append(el("li",t['matterStep'+i]));guide.append(steps);
    const notes = el("section",undefined,"notice matter-notes");
    notes.append(el("p",t.matterTransportNote),el("p",t.matterRouteLimits));
    parent.append(notes);
    for(const [url,label] of [[t.matterSetupUrl,t.matterSetupLink],[t.threadSetupUrl,t.threadSetupLink]]) {const link=el("a",label);link.href=url;link.target="_blank";link.rel="noopener noreferrer";notes.append(link);}
    const actions = el("div",undefined,"settings-actions");
    actions.append(button(t.choose,()=>this.choose(),"button primary"),button(t.groupsTab,()=>this.go("groups")),button(t.catalog,()=>this.go("catalog")));
    parent.append(actions);
    if(this.data.matter_error) parent.append(el("p",t[this.data.matter_error] || t.error,"notice warning-text"));
  }
  // Keep the result count live without announcing the reset button on every keystroke.
  filterSummary(count, state, clear, key, advanced) {
    const row = el("div", undefined, "filter-summary");
    const reset = button(this.t.clearFilters, clear, "button reset-filters");
    reset.prepend(icon("close"));
    reset.dataset.sticky = key + "-clear";
    row.append(count, reset);
    const title = advanced.querySelector("summary");
    title.dataset.sticky = key + "-filters";
    const keys = [...advanced.querySelectorAll("select")].map(field => field.name.slice(key.length + 1));
    const update = () => {
      reset.hidden = !Object.values(state).some(Boolean);
      const n = keys.filter(name => state[name]).length;
      title.textContent = this.t.moreFilters + (n ? " (" + n + ")" : "");
    };
    return {row, update};
  }
  filterField(parent, label, key, value, choices, change, emptyLabel = this.t.allFilters) {
    const wrapper=el("label",label), field=el(choices ? "select" : "input");
    if (!choices) {
      wrapper.classList.add("search-label");
      wrapper.replaceChildren(el("span",label,"phone-a11y"), icon("magnify"));
      field.setAttribute("aria-label",label);
      field.placeholder=label;
    }
    field.dataset.sticky=key; field.name=key;
    if(choices) for(const [id,name] of [["",emptyLabel],...choices]) { const option=el("option",name); option.value=id; option.selected=id===value; field.append(option); }
    else { field.type="search"; field.value=value; }
    field.addEventListener(choices ? "change" : "input",()=>change(field.value)); wrapper.append(field); parent.append(wrapper); return field;
  }
  sirenOrigins(record) {
    return record.origins.map(id => {
      const kind = this.data.heat?.sources.some(s => s.key === id) ? this.t.heatTitle
        : this.data.sources.some(s => s.entity_id === id) ? this.t.smokeSource : "";
      return [kind, this.sourceName(id, true)].filter(Boolean).join(" · ");
    }).join(", ");
  }
  sounderStatus(target) {
    const reason = target.status === "not_stopped" ? target.stop_reason : null;
    const status = (reason && this.t["activity_result_" + reason]) || this.t[target.status] || this.t.guide_unknown;
    const sent = ["sent","sent_no_auto_stop"].includes(target.status);
    const activation = target.start_feedback === "feedback_linked" ? this.t.activationConfirmed :
      target.start_feedback === "feedback_late_matched" ? this.t.activationLate :
      sent || reason?.startsWith("feedback_") ? this.t.activationUnconfirmed : "";
    return [status, activation, this.t["activity_result_" + target.stop_feedback]].filter(Boolean).join(" · ");
  }
  reminderForm(parent,detail) {
    const t=this.t, source=this.data.sources.find(s=>s.entity_id===detail.id), serverSaved=this.data.reminders.items.find(i=>i.source===detail.id), saved=detail.restoredDraft?.value || serverSaved, revision=detail.restoredDraft?.revision ?? this.data.reminders.revision;
    parent.append(el("h2",t.reminders),el("p",source?.name || detail.id),el("p",t.reminderNote));
    const form=el("form");form.noValidate=true;const enabled=this.checkField(form,t.enableReminder,saved?.enabled,"reminder-enabled");
    const label=el("label",t.nextReminder), when=el("input");when.type="date";when.name="reminder-date";const parts=new Intl.DateTimeFormat('en-CA',{timeZone:this.data.reminders.time_zone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());const part=key=>parts.find(p=>p.type===key)?.value;when.value=saved?.date || `${part('year')}-${part('month')}-${part('day')}`;label.append(when);form.append(label,el("p",`${t.reminderTime}: ${this.data.reminders.time_zone}`));
    const intervalLabel=el("label",t.repeatPreference), interval=el("select"); interval.name="reminder-interval";for(const days of [0,30,90,180,365]) {const o=el("option",days ? `${days} ${t.days}` : t.noRepeat);o.value=String(days);o.selected=days===(saved?.interval || 0);interval.append(o);} intervalLabel.append(interval);form.append(intervalLabel);
    const receiverLabel=el("label",t.recipient), receiver=el("select");receiver.name="reminder-recipient";const choices=this.data.automation?.recipients || [];const empty=el("option",t.chooseRecipient);empty.value="";empty.selected=!saved;receiver.append(empty);for(const row of choices) {const o=el("option",row.name || row.service);o.value=row.service;o.selected=row.service===saved?.recipient;receiver.append(o);}if(saved && !choices.some(r=>r.service===saved.recipient)){const o=el("option",`${saved.recipient} · ${t.recipient_unavailable}`);o.value=saved.recipient;o.selected=true;receiver.append(o);}receiverLabel.append(receiver);form.append(receiverLabel);
    const error=el("p","","form-error");error.setAttribute("role","alert");form.append(error);
    const request=(operation,value)=>{if(!this.data){error.textContent=t.offline;return;}this.confirmRequest(form,{name:t.reminders,confirmationOnly:true,note:`${source?.name || detail.id}\n${operation === 'handle' ? t.handleReminder : operation==='snooze' ? t.snoozeReminder : operation==='delete' ? t.removeReminder : t.saveReminder}\n${operation === "save" ? value.date : operation === "snooze" ? value.date : serverSaved?.date} · ${operation === "save" ? value.recipient : serverSaved?.recipient}\n${t.enableReminder}: ${t[(operation === "save" ? value.enabled : serverSaved?.enabled) ? "enabled" : "disabled"]}\n${t.repeatPreference}: ${(operation === "save" ? value.interval : serverSaved?.interval) ? `${operation === "save" ? value.interval : serverSaved?.interval} ${t.days}` : t.noRepeat}\n${t.reminderNote}`,execute:async()=>{if(!this.data){error.textContent=t.offline;return;}try{await this._hass.callWS({type:"alarmmesh/reminder",operation,source:detail.id,revision,value,confirmed:true});this.clearDraft();this.closeDialog();}catch(e){error.textContent=t[e.code] || t.error;}}});};
    const save=el("button",t.saveReminder,"button primary");save.type="submit";form.append(button(t.cancel,()=>this.closeDialog()),save);form.addEventListener("submit",event=>{event.preventDefault();if(form.querySelector('.request-confirmation')) return;if(!source?.reminder_identity || !when.value || !receiver.value){error.textContent=t.invalid_reminder;return;}request("save",{identity:source.reminder_identity,enabled:enabled.checked,date:when.value,interval:Number(interval.value),recipient:receiver.value});});
    if(serverSaved) form.append(button(t.snoozeReminder,()=>request("snooze",{date:when.value})),button(t.handleReminder,()=>request("handle",{})),button(t.removeReminder,()=>request("delete",{}),"button destructive")); this.trackDraft(form,revision,()=>({identity:source?.reminder_identity || saved?.identity,enabled:enabled.checked,date:when.value,interval:Number(interval.value),recipient:receiver.value})); parent.append(form);
  }
  copyForm(parent,detail) {
    const t=this.t, group=this.data.groups.find(g=>g.id===detail.id);if(!group) {parent.append(el("p",t.not_found));return;}
    const revision=this.data.revision, form=el("form");form.noValidate=true;parent.append(el("h2",t.copyGroup),el("p",t.copyGroupNote));
    const label=el("label",t.name), name=el("input");name.name="copy-name";name.value=`${group.name} ${t.copySuffix}`.slice(0,64);name.maxLength=64;label.append(name);form.append(label);
    const members=[], origins=[];for(const source of this.data.sources.filter(s=>group.members.includes(s.entity_id))) {const member=this.checkField(form,source.name,true,"copy-member");member.value=source.entity_id;members.push(member);if((group.origins || group.members).includes(source.entity_id)){const origin=this.checkField(form,`${t.smokeSource}: ${source.name}`,true,"copy-origin");origin.value=source.entity_id;origins.push(origin);}}
    if(group.unselected?.length) form.append(el("p",t.copyOmitted));
    const error=el("p","","form-error");error.setAttribute("role","alert");const submit=el("button",t.reviewCopy,"button primary");submit.type="submit";form.append(error,button(t.cancel,()=>this.closeDialog()),submit);
    form.addEventListener("submit",event=>{event.preventDefault();if(form.querySelector('.request-confirmation'))return;if(!this.data){error.textContent=t.offline;return;}const chosen=members.filter(c=>c.checked).map(c=>c.value), selectedOrigins=origins.filter(c=>c.checked && chosen.includes(c.value)).map(c=>c.value);if(!name.value.trim()){error.textContent=t.invalid_name;return;}const payload={type:"alarmmesh/group_copy",group_id:group.id,revision,name:name.value.trim(),members:chosen,origins:selectedOrigins,confirmed:true};this.confirmRequest(form,{name:t.copyGroup,confirmationOnly:true,note:`${payload.name}\n${t.members}: ${chosen.map(id=>this.sourceName(id)).join(', ')}\n${t.incidentSources}: ${selectedOrigins.map(id=>this.sourceName(id)).join(', ')}\n${t.copyGroupNote}`,execute:async()=>{if(!this.data){error.textContent=t.offline;return;}try{await this._hass.callWS(payload);this.closeDialog();}catch(e){error.textContent=t[e.code] || t.error;}}});});parent.append(form);
  }
  detectorCount(count) { return `${count} ${count === 1 ? this.t.detector : this.t.detectors}`; }
  formatTime(value) {
    const date = new Date(value);
    return value && Number.isFinite(date.getTime()) ? date.toLocaleString(this._hass.language) : this.t.guide_unknown;
  }
  async mutate(payload, error) {
    try {
      await this._hass.callWS({ type: "alarmmesh/group", ...payload });
      this.clearDraft();
      this.closeDialog();
    } catch (err) { error.textContent = this.t[err.code] || this.t.error; }
  }
}
if (!customElements.get("alarmmesh-panel")) customElements.define("alarmmesh-panel", AlarmMeshPanel);
