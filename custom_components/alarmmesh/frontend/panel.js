import { exercise, incidentDetail, careView, smokeFloorRoute, detectorFloorRoute } from "./family.js?v=beta26";
import { TEXT } from "./translations.js?v=beta26";
import { deviceReportView } from "./device-reports.js?v=family-beta9";
import { Drafts } from "./drafts.js?v=alecto-source";

import { hazardKeys, hazardIcons, kindIcons, stateIcons, stateLabels, worstState, hazardData, otherSources, el, icon, button } from "./ui.js?v=beta26";
import { withGroups } from "./groups.js?v=beta26";
import { withPhones } from "./phones.js?v=beta26";

const mainPages = [
  ["overview", "home-outline"], ["devices", "scan-helper"],
  ["groups", "vector-polyline"], ["activity", "history"],
];
const pageLabel = {overview:"homeTab", groups:"groupsTab", activity:"logTab", phones:"phonesTab"};
// Subviews share their parent's tab; "rooms" and "phones" are reached through a view toggle.
const toggledViews = {devices:["devices", "rooms"], rooms:["devices", "rooms"], groups:["groups", "phones"], phones:["groups", "phones"]};
const parentPage = { rooms: "devices", phones: "groups", maintenance: "overview", incidents: "overview",
  matterHelp: "settings", catalog: "settings", diagnostics: "settings" };
const panelViews = new Set(["settings", ...mainPages.map(([page]) => page), ...Object.keys(parentPage)]);

export class AlarmMeshPanel extends withGroups(withPhones(HTMLElement)) {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this.page = "overview";
    this.data = null;
    this.transport = "loading";
    this.generation = 0;
    this.groupStopResults = new Map();
    this.detail = null;
    let storage;try{storage=globalThis.localStorage;}catch{storage=null;}this.drafts=new Drafts(storage);
    this.deviceFilters = {kind:"", name:"", room:"", group:"", provider:"", status:"", maintenance:""};
    this.activityFilters = {source:"", group:"", kind:"", result:"", category:""};
    this.onDisconnected = () => {
      if (this.data) this.lastReading = {at:this.lastUpdate, smoke:this.data.sources.filter(s => s.status === "SMOKE_REPORTED").map(s => this.sourceName(s.entity_id)), count:this.data.sources.length + otherSources(this.data).length, hazards:otherSources(this.data).filter(source => source.state === "on").map(source => this.t[source.kind + "_on"] + " · " + source.name)};
      this.generation++; this.unsubscribe?.()?.catch?.(() => {}); this.unsubscribe = null; this.data = null; this.diagnostics = null; this.transport = "offline"; this.offlineDraft(); this.updateTestResult(); this.render(); };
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
    if(value.user?.id) this.drafts.switchUser(value.user.id);
    if(old?.user?.id && old.user.id!==value.user?.id) {this.clearDraftsForOldUser(old.user.id);this.closeDialog();}
    if (this.isConnected && (old?.connection !== value.connection || old?.user?.is_admin !== value.user?.is_admin || old?.user?.id !== value.user?.id)) this.bindConnection();
    if (old?.language !== value.language || old?.themes?.darkMode !== value.themes?.darkMode) this.render();
    if (!value.user?.is_admin) { this.generation++; this.data = null; this.closeDialog(); this.render(); }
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
    this.readLocation();
    window.addEventListener("location-changed", this.onIncidentLocation);
    window.addEventListener("popstate", this.onIncidentLocation);
    if (this._hass) this.bindConnection();
    this.render();
  }
  disconnectedCallback() {
    window.removeEventListener("location-changed", this.onIncidentLocation);
    window.removeEventListener("popstate", this.onIncidentLocation);
    this.unbindConnection();
    this.closeDialog();
  }
  unbindConnection() {
    this.generation++;
    this.unsubscribe?.()?.catch?.(() => {}); this.unsubscribe = null;
    this.connection?.removeEventListener("disconnected", this.onDisconnected);
    this.connection?.removeEventListener("ready", this.onReady);
    this.lastReading = null; this.returnSource = null;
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
    this.data = null; this.transport = "loading"; this.render();
    try {
      const unsubscribe = await this.connection.subscribeMessage((data) => {
        if (generation !== this.generation || !this.isConnected) return;
        const firstReading = !this.data && data.available;
        this.lastUpdate = Date.now();
        this.lastReading = null;
        this.data = data.available ? data : null;
        this.transport = data.available ? "ready" : "notLoaded";
        if (firstReading) this.loadPageData(this.page);
        if (data.available && ["route","drill","coDrill"].includes(this.detail?.kind) && this.hasLiveAlarm(data)) {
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
        else if (this.shadowRoot.querySelector(".offline-draft")) { this.shadowRoot.querySelector(".offline-draft").remove(); for (const b of this.shadowRoot.querySelectorAll('dialog button[type="submit"],dialog .confirm-execute,dialog .confirm-linking')) if (!b.dataset.started && !b.dataset.confirmLocked && !b.dataset.reopenRequired) b.disabled = false; }
        if (data.available && this.detail?.pendingRecovery?.interrupted) this.detail.showMemberships();
        this.updateTestResult();
        if(data.available && this.detail?.kind==="route" && this.detail.resumed)this.detail.resumed();
        if (data.available && this.detail?.kind === "edit") this.detail.refreshSounders?.();
        if (data.available && this.detail?.kind === "alarmsettings") this.detail.refresh?.();
        if (!data.available || this.page !== "catalog" || !this.shadowRoot.querySelector(".catalog-filters")) this.render();
        else {
          const main = this.shadowRoot.querySelector("main");
          this.updatePageSmoke(main);
          for (const kind of Object.keys(hazardKeys).reverse()) this.renderHazard(main, kind);
        }
        if (this.detail && !["hazardRouting", "edit", "delete", "settings", "maintenance", "test", "reminder", "copy", "route", "recovery", "alarmsettings", "phoneObservation", "care", "deviceReport"].includes(this.detail.kind)) this.renderDialog();
      }, { type: "alarmmesh/subscribe" }, { resubscribe: false });
      if (generation !== this.generation || !this.isConnected) unsubscribe()?.catch?.(() => {});
      else this.unsubscribe = unsubscribe;
    } catch { if (generation === this.generation) { this.transport = "error"; this.render(); } }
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
    this.closeDialog(); this.page = page; this.render();
    this.shadowRoot.querySelector("main h1")?.focus({preventScroll:true});
    this.shadowRoot.querySelector(".shell")?.scrollIntoView?.({ block: "start", behavior: "instant" });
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
  liveAlarmLabels() {
    const messages = [];
    if (this.data.result.smoke === "SMOKE_REPORTED") {
      const names = this.data.sources.filter(s => s.status === "SMOKE_REPORTED").map(s =>
        [this.sourceName(s.entity_id), s.capability?.matter?.source_kind === "interconnect_smoke" && this.t.forwardedSmoke].filter(Boolean).join(" · "));
      messages.push(this.t.SMOKE_REPORTED + ": " + names.join(", "));
    }
    for (const kind of Object.keys(hazardKeys)) {
      const hazard = hazardData(this.data, kind);
      if (!hazard) continue;
      const active = new Map();
      for (const row of hazard.incidents || []) if (row.status === "active") active.set(row.source, row);
      for (const source of hazard.sources) if (source.state === "on") active.set(source.key, source);
      for (const item of active.values()) messages.push(
        [...new Set([this.t[kind + "_active"], item.name || this.t[kind + "Unnamed"], item.area].filter(Boolean))].join(" · "));
    }
    return messages;
  }
  updateDialogAlarms() {
    const dialog=this.shadowRoot.querySelector("dialog");
    if (!dialog) return;
    let warning=dialog.querySelector(".recovery-smoke");
    if (!this.data || !this.hasLiveAlarm(this.data)) { warning?.remove(); return; }
    if (!warning) {
      warning = el("section", undefined, "notice recovery-smoke");
      warning.setAttribute("role", "alert");
      warning.append(el("span"), this.incidentButton());
      dialog.insertBefore(warning, dialog.children[1]);
    }
    const message = this.liveAlarmLabels().join("\n");
    const label = warning.querySelector("span");
    if (label.textContent !== message) label.textContent = message;
  }
  render() {
    if (!this.data) {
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
    const link = el("link"); link.rel = "stylesheet"; link.href = "/alarmmesh-assets/panel.css?v=beta26";
    const shell = el("div", undefined, "shell");
    shell.classList.toggle("dark", Boolean(this._hass?.themes?.darkMode));
    const brand = el("div", undefined, "brand");
    const image = el("img"); image.src = "/alarmmesh-brand/icon.png"; image.alt = "";
    brand.append(image, el("strong", "AlarmMesh"));
    const nav = el("nav", undefined, "house-tabs"); nav.setAttribute("aria-label", "AlarmMesh");
    for (const [page, symbol] of mainPages) {
      const item = button(t[pageLabel[page] || page], () => this.go(page), "nav-item"); item.prepend(icon(symbol));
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
      const settings = button("", () => this.go("settings"), "house-settings");
      settings.append(icon("cog-outline")); settings.setAttribute("aria-label", t.settings);
      settings.title = t.settings; settings.dataset.sticky = "header-settings";
      if (this.page === "settings") settings.setAttribute("aria-current","page");
      header.append(settings);
    }
    const main = el("main");
    const readingAlert = this.page === "incidents" && this.linkedIncident;
    const linkedKind = readingAlert && Object.keys(hazardKeys).find(k => this.linkedIncident.startsWith(k + "-"));
    const linkedRow = linkedKind && hazardData(this.data, linkedKind)?.incidents?.find(row => row.id === this.linkedIncident);
    const heading = el("h1", linkedKind ? [t[linkedKind + "Title"], linkedRow?.name].filter(Boolean).join(" · ") : readingAlert ? t.phoneIncident : t[pageLabel[this.page] || this.page]);
    heading.dataset.sticky = "heading-" + this.page;
    heading.tabIndex = -1;
    if (parentPage[this.page] && !toggledViews[this.page]) {
      const back = button(readingAlert ? t.incidents : t[pageLabel[parentPage[this.page]] || parentPage[this.page]], () => {
        if (readingAlert) { this.linkedIncident = null; this.go("incidents"); }
        else this.go(parentPage[this.page]);
      }, "back-link");
      back.prepend(icon("arrow-left")); main.append(back);
    }
    main.append(heading);
    let collectionTitle;
    if (["devices","rooms","groups","phones","activity"].includes(this.page)) {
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
      if (toggledViews[this.page]) {
        const detectors = this.page === "devices" || this.page === "rooms";
        const views = el("div", undefined, "detector-views");
        views.setAttribute("role", "group"); views.setAttribute("aria-label", detectors ? t.detectorView : t.groupView);
        const labels = {devices:t.allDetectors, rooms:t.byRoom, groups:t.groupList, phones:t.phonesTab};
        for (const page of toggledViews[this.page]) {
          const item = button(labels[page], () => this.go(page));
          item.dataset.page = page; item.dataset.sticky = "view-" + page;
          if (page === this.page) item.setAttribute("aria-current", "page");
          views.append(item);
        }
        const toolbar = el("div", undefined, "detector-toolbar");
        toolbar.append(views);
        if (detectors) collectionTitle.append(button(t.choose, () => this.choose()));
        main.append(toolbar);
      }
      if (this.page === "overview") {
        const floors = this.hasLiveAlarm(data) ? [] : this.homeFloors();
        this.renderOverview(main, floors);
        this.arrangeOverview(main, heading, floors);
        const titleRow = el("div", undefined, "home-title");
        const date = el("time");
        const today = new Date();
        const zone = this._hass?.config?.time_zone;
        date.dateTime = today.toISOString();
        date.textContent = new Intl.DateTimeFormat(this._hass.language || "en", {
          weekday:"long", day:"numeric", month:"long", timeZone:zone,
        }).format(today);
        heading.before(titleRow); titleRow.append(heading, date);
      }
      if (this.page === "catalog") this.renderCatalog(main);
      if (this.page === "settings") this.renderSettings(main);
      if (this.page === "incidents") this.renderIncidents(main);
      if (this.page === "maintenance") this.renderMaintenance(main);
      if (this.page === "diagnostics") this.renderDiagnostics(main);
      if (this.page === "activity") this.renderActivity(main);
      if (this.page === "matterHelp") this.renderMatterHelp(main);
      if (this.page === "devices") {
        this.renderDevices(main);
      }
      if (this.page === "rooms") this.roomCards(main, this.detectorRooms());
      if (this.page === "phones") this.renderPhones(main);
      if (this.page === "groups") this.renderGroups(main, collectionTitle);

      if (!data.sources.length && !otherSources(data).length && !["overview", "devices", "maintenance", "settings"].includes(this.page)) main.append(el("p", t.empty, "notice"), button(t.choose, () => this.choose(), "button primary"));
    }
    const footer = el("footer");
    const credit = el("a", "Created with ❤️ by Xat0X", "author-credit");
    credit.href = "https://github.com/Xat0X";
    credit.target = "_blank";
    credit.rel = "noopener noreferrer";
    credit.dataset.sticky = "author-credit";
    footer.append(el("p", t.note), el("p", t.safetyDisclaimer), credit);
    main.append(footer); workspace.append(header, nav, main); shell.append(workspace);
    // Keep an open form separate: push updates never erase unsaved input or focus.
    const previous = this.shadowRoot.querySelector(".shell");
    shell.dataset.view = this.page;
    if (previous?.dataset.view === this.page && this.data) {
      for (const selector of [".more-filters", ".settings-help", ".phone-settings-summary", ".sounder-history", ".phone-incident-history", ".quiet-sources", ".group-create", ".incident-tools", ".incident-timeline", ".incident-older", ".incident-tools .phone-user-evidence"]) {
        const before = previous.querySelector(selector), after = shell.querySelector(selector);
        if (before && after) after.open = before.open;
      }
    }
    if (previous) previous.replaceWith(shell);
    else this.shadowRoot.append(link, shell);
    if (stickyKey) { const field = [...shell.querySelectorAll('[data-sticky]')].find(n=>n.dataset.sticky === stickyKey); field?.focus({preventScroll:true}); if (field?.setSelectionRange && selection[0] != null) field.setSelectionRange(...selection); }
  }
  section(title, action) { const node = el("div", undefined, "section-head"); if (title) node.append(el("h2", title)); if (action) node.append(action); return node; }
  // One labelled list on a group card with a direct edit button; long lists show the first few.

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
  incidentButton() {
    return button(this.t.viewIncidents, () => {
      const id = this.detail?.id;
      if (id && this.data?.sources.some(s => s.entity_id === id)) this.returnSource = id;
      this.linkedIncident = null;
      this.go("incidents");
    }, "button incident-link");
  }
  hasLiveAlarm(data) {
    return data?.result.smoke === "SMOKE_REPORTED" || Object.keys(hazardKeys).some(kind =>
      hazardData(data, kind)?.incidents?.some(row => row.status === "active") || hazardData(data, kind)?.sources?.some(s => s.state === "on"));
  }
  renderSmokeOverview(main) {
    const t = this.t, data = this.data, smoke = data.result.smoke;
    const hero = el("section", undefined, `hero ${smoke === "SMOKE_REPORTED" ? "alarm" : smoke === "INDETERMINATE" ? "uncertain" : ""}`);
    hero.setAttribute("role", "status");
    hero.append(icon(smoke === "SMOKE_REPORTED" ? "fire" : "smoke-detector"), el("h2", t[smoke] || t.unknown));
    hero.append(el("p", t[data.result.availability]));
    if (smoke === "NO_SMOKE_REPORTED" && data.sources.length <= 3) hero.append(el("p", t.followed + " · " + data.sources.map(s => this.sourceName(s.entity_id)).join(", ")));
    const active = data.sources.filter(s => s.status === "SMOKE_REPORTED");
    for (const source of active) hero.append(button(`${t.alarmFrom}: ${this.sourceName(source.entity_id)}${source.capability?.matter?.source_kind === "interconnect_smoke" ? ` · ${t.forwardedSmoke}` : ""}`, () => this.openDialog({ kind: "source", id: source.entity_id }), "alarm-source"));
    const attention = data.sources.filter(s => s.identity_changed || !["SMOKE_REPORTED", "NO_SMOKE_REPORTED"].includes(s.status));
    if (attention.length) {
      const missing = el("div", undefined, "hero-missing");
      missing.append(el("p", t.incompleteHelp));
      for (const source of attention) {
        const issue = el("section", undefined, "source-problem");
        const title = this.sourceName(source.entity_id) + " · " + (t[source.identity_changed ? "recovery_changed" : source.status] || t.UNKNOWN);
        const temporary = source.status === "UNREACHABLE" && !source.identity_changed;
        if (!temporary) issue.append(button(title, () => this.openDialog({kind:"source", id:source.entity_id})));
        if (source.identity_changed || ["MISSING", "UNREACHABLE"].includes(source.status)) {
          if (source.status === "UNREACHABLE" && !source.identity_changed) issue.append(el("p", t.recovery_temporary));
          const recover = button(temporary ? title + " · " + t.checkConnection : t.recoverSource, () => this.openDialog({kind:temporary?'source':'recovery', id:source.entity_id}), "button source-recovery");
          recover.setAttribute("aria-label", `${temporary?t.checkConnection:t.recoverSource}: ${this.sourceName(source.entity_id)}`);
          issue.append(recover);
        }
        missing.append(issue);
      }
      hero.append(missing);
    }
    if (smoke === "SMOKE_REPORTED") main.querySelector("h1").after(hero);
    else main.append(hero);
    this.renderDrafts(main);
    if (smoke === "SMOKE_REPORTED") hero.append(this.incidentButton());
  }
  detectorReadings(data) {
    const readings = new Map();
    for (const s of data.sources) {
      const id = s.device_id || s.entity_id;
      readings.set(id, readings.get(id) !== false && !s.identity_changed && ["SMOKE_REPORTED", "NO_SMOKE_REPORTED"].includes(s.status));
    }
    for (const s of otherSources(data)) {
      const id = s.device_id || s.key;
      readings.set(id, readings.get(id) !== false && ["on", "off"].includes(s.state));
    }
    return {total: readings.size, usable: [...readings.values()].filter(Boolean).length};
  }
  arrangeOverview(main, heading, floorGroups) {
    const t = this.t;
    const cards = [...main.querySelectorAll(".hero, .hazard-status")];
    if (!cards.length) return;
    const active = this.hasLiveAlarm(this.data);
    const readings = this.detectorReadings(this.data);
    const incomplete = readings.usable < readings.total || this.data.sources.some(s => s.identity_changed) ||
      (this.data.sources.length > 0 && this.data.result.smoke !== "NO_SMOKE_REPORTED") ||
      Object.keys(hazardKeys).some(kind => hazardData(this.data,kind)?.storage_error);
    const board = el("section", undefined, "status-board");
    board.dataset.state = active ? "alarm" : incomplete ? "attention" : "quiet";
    // The board names its state in words as well: alarm, fault, unknown or OK.
    const sourceStates = [...this.data.sources.map(s => this.sourceState(s)), ...otherSources(this.data).map(s => this.sourceState(s))];
    const tone = active ? "alarm" : incomplete ? (sourceStates.includes("fault") ? "fault" : "unknown") : "ok";
    board.dataset.tone = tone;
    const title = el("h2", active ? t.activeAlarms : incomplete ? t.checkReadings : t.noActiveAlarm);
    title.id = "home-alarm-status";
    board.setAttribute("aria-labelledby", title.id);
    const lead = el("div", undefined, "status-lead");
    const copy = el("div", undefined, "situation-copy");
    const label = el("div", undefined, "situation-label");
    label.append(this.stateChip(tone), el("span", t.currentSituation));
    copy.append(label, title);
    if (!active && readings.total) {
      const message = readings.usable === readings.total
        ? (readings.total === 1 ? t.oneDetectorReporting : t.allDetectorsReporting)
        : t.readingCount;
      copy.append(el("p", message.replace("{usable}", readings.usable).replace("{total}", readings.total)));
      const browse = button(t.browseDetectors, () => this.go("devices"), "button browse-detectors");
      browse.dataset.sticky = "browse-detectors";
      copy.append(browse);
    }
    lead.append(copy);
    if (!active) {
      const drawing = this.houseDiagram(floorGroups.filter(group => group.floor));
      if (drawing) lead.append(drawing);
    }
    board.append(lead);
    if (active) {
      this.priorityList(board);
      const count = board.querySelectorAll(".priority-incident").length;
      if (count) title.textContent = count === 1 ? t.oneActiveAlarm : t.activeAlarmCount.replace("{count}", count);
    }
    const quiet = el("details", undefined, "quiet-sources");
    const summary = el("summary", t.detectorReadings);
    summary.dataset.sticky = "overview-readings"; quiet.append(summary);
    for (const card of cards) {
      const smoke = !card.classList.contains("hazard-status");
      const show = smoke ? this.data.result.smoke !== "NO_SMOKE_REPORTED" || card.querySelector(".hero-missing")
        : card.getAttribute("role") === "alert" || card.dataset.complete !== "true";
      (show && !active ? board : quiet).append(card);
    }
    if (quiet.children.length > 1) board.append(quiet);
    const layout = el("div", undefined, "overview-layout");
    layout.append(board);
    const floors = main.querySelector(".floor-overview");
    if (floors) layout.append(floors);
    const actions = main.querySelector(".overview-tasks");
    if (actions) {
      const shortcuts = el("section", undefined, "house-shortcuts");
      shortcuts.append(el("h2", t.quickAccess), actions); layout.append(shortcuts);
    }
    const stats = main.querySelector(".stats");
    if (board.dataset.state === "quiet") {
      layout.classList.add("overview-quiet");
      if (stats) quiet.append(stats);
    } else if (stats) (layout.querySelector(".house-shortcuts") || layout).append(stats);
    heading.after(layout);
  }
  renderOverview(main, floors) {
    const t = this.t, data = this.data;
    const {total, usable} = this.detectorReadings(data);
    if (!total && !this.hasLiveAlarm(data)) {
      const welcome = el("section", undefined, "notice welcome");
      welcome.append(el("h2", t.firstDetector), el("p", t.firstDetectorNote), button(t.choose, () => this.choose(), "button primary"));
      main.append(welcome);
      return;
    }
    if (data.sources.length) this.renderSmokeOverview(main);
    const stats = el("div", undefined, "stats");
    for (const [destination, value, note] of [
      ["devices", String(usable) + " / " + total, usable === 1 ? t.usableSource : t.usable],
      ["rooms", this.detectorRooms().filter(room => room.id).length, "Home Assistant"],
      ["groups", data.groups.length + (data.hazard_groups?.length || 0), t.organized],
    ]) {
      const stat = button("", () => this.go(destination), "stat");
      const count = el("strong", value), caption = el("small", note);
      count.id = "stat-count-" + destination; caption.id = "stat-note-" + destination;
      stat.setAttribute("aria-label", t[destination]);
      stat.setAttribute("aria-describedby", count.id + " " + caption.id);
      const name = el("span", t[destination]);
      name.prepend(icon({devices:"smoke-detector-outline",rooms:"floor-plan",groups:"select-group"}[destination]));
      stat.append(name, count, caption); stats.append(stat);
    }
    main.append(stats);
    const incident = data.incident;
    if (incident?.executor_state === "paused") main.append(el("p", t.execution_paused, "notice warning-text"));
    if (incident && (incident.active_sources.length || incident.targets.length)) {
      const section = el("section", undefined, "notice incident");
      section.setAttribute("aria-label", t.incident);
      section.append(el("h2", t.incident), el("p", t.commandNote));
      for (const id of incident.active_sources) section.append(el("p", `${t.rememberedSmoke}: ${data.sources.find(s => s.entity_id === id)?.name || id}`));
      for (const target of incident.targets) {
        const row = el("div", undefined, "execution-row");
        row.append(icon(["failed", "blocked", "stop_failed", "outcome_unknown"].includes(target.status) ? "alert-circle-outline" : "bullhorn-outline"), el("span", `${this.sourceName(target.source, true)} · ${this.sounderStatus(target)}`));
        if (target.origins?.length) row.lastChild.append(el("br"), el("small", this.sirenOrigins(target)));
        section.append(row);
      }
      main.append(section);
    }
    const tasks = el("section", undefined, "overview-tasks");
    tasks.setAttribute("aria-label", t.overviewActions);
    for (const [key, symbol, title, hint, action] of [
      ["drill", "map-marker-path", t.silentDrill, t.practiceHint, () => this.startPractice()],
      ["phones", "cellphone", t.phonesTab, t.phonesHint, () => this.go("phones")],
      ["maintenance", "wrench-outline", t.maintenance, t.careShortcutHint, () => this.go("maintenance")],
    ]) {
      if (this.hasLiveAlarm(data) && key === "drill") continue;
      const tile = button("", action, "overview-task");
      tile.dataset.task = key; tile.dataset.sticky = "task-" + key;
      const copy = el("span"); copy.append(el("strong", title), el("small", hint));
      const hintId = "task-hint-" + key;
      copy.lastElementChild.id = hintId;
      tile.setAttribute("aria-label", title);
      tile.setAttribute("aria-describedby", hintId);
      tile.append(icon(symbol), copy, icon("chevron-right")); tasks.append(tile);
    }
    main.append(tasks);
    if (data.sources.length) this.renderSetupGuide(main);

    if (floors.length) this.floorOverview(main, floors);
  }
  practiceChoices() {
    return [...this.data.sources.map(s => ({kind:"route", id:s.entity_id})),
      ...otherSources(this.data).map(s => ({kind:"coDrill", hazard:s.kind, id:s.key}))];
  }
  startPractice() {
    // With one detector there is nothing to choose: show its route straight away.
    const choices = this.practiceChoices();
    this.openDialog(choices.length === 1 ? choices[0] : {kind:"drill"});
  }
  homeFloors() {
    const t = this.t, data = this.data, floors = new Map();
    const sources = [...data.sources.map(s => ({...s, kind:"smoke"})), ...otherSources(data)];
    for (const source of sources) {
      const floor = source.floor;
      if (!floors.has(floor?.id)) floors.set(floor?.id, {floor, rooms:new Map()});
      const rooms = floors.get(floor?.id).rooms;
      const roomId = source.area_id || null;
      if (!rooms.has(roomId)) rooms.set(roomId, {id:roomId, name:source.area_name || source.area || t.noRoom, sources:[]});
      rooms.get(roomId).sources.push(source);
    }
    return [...floors.values()].sort((a,b) => Number(!a.floor) - Number(!b.floor) ||
      (b.floor?.level ?? -Infinity) - (a.floor?.level ?? -Infinity) || (a.floor?.name || "").localeCompare(b.floor?.name || ""));
  }
  houseDiagram(groups) {
    if (!groups.length) return null;
    const figure = el("div", undefined, "house-diagram");
    // The accessible floor list below contains every name, detector and reading.
    figure.setAttribute("aria-hidden", "true");
    const shown = groups.slice(0, 4), roof = 32, storey = 23;
    const bottom = roof + shown.length * storey;
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", `0 0 170 ${bottom + 4}`);
    const shape = (tag, attrs) => {
      const node = document.createElementNS(svg.namespaceURI, tag);
      for (const [k,v] of Object.entries(attrs)) node.setAttribute(k, v);
      svg.append(node);
    };
    shape("path", {d:`M4 35 L73 5 L142 35 M39 20 V13 H48 V16 M14 31 V${bottom} H132 V31 M4 ${bottom} H143`, class:"house-outline"});
    const labels = el("div", undefined, "diagram-labels");
    for (const [index, group] of shown.entries()) {
      const y = roof + index * storey + storey / 2, x = index % 2 ? 110 : 64;
      if (index) shape("path", {d:`M14 ${y-storey/2} H132`, class:"house-outline"});
      shape("path", {d:`M27 ${y+7} h12 v-7 h8 v7`, class:"house-detail"});
      shape("path", {d:`M${x} ${y} H170`, class:"house-guide"});
      const attention = [...group.rooms.values()].some(room => room.sources.some(s => s.identity_changed ||
        (s.kind === "smoke" ? s.status !== "NO_SMOKE_REPORTED" : s.state !== "off")));
      shape("circle", {cx:x,cy:y,r:7,class:attention?"marker-halo attention":"marker-halo"});
      shape("circle", {cx:x,cy:y,r:3,class:attention?"marker attention":"marker"});
      labels.append(el("span", group.floor.name));
    }
    const drawing = el("div", undefined, "diagram-drawing");
    drawing.style.setProperty("--diagram-height", bottom + 4);
    drawing.style.setProperty("--diagram-floors", shown.length);
    drawing.append(svg, labels); figure.append(drawing);
    if (groups.length > shown.length) figure.append(el("small", "+" + (groups.length - shown.length) + " · " + this.t.byFloor));
    return figure;
  }
  floorOverview(parent, ordered) {
    const t = this.t;
    const section = el("section", undefined, "floor-overview");
    section.append(this.section(t.byFloor, button(t.allRooms, () => this.go("rooms"), "all-rooms-link")));
    const grid = el("div", undefined, "floor-grid");
    for (const {floor, rooms} of ordered) {
      const card = el("section", undefined, "floor-card"), title = el("h3", floor?.name || t.unassignedFloor);
      const head = el("div", undefined, "floor-head");
      const devices = new Set([...rooms.values()].flatMap(room => room.sources.map(s => s.device_id || s.entity_id || s.key)));
      const states = [...rooms.values()].flatMap(room => room.sources.map(s => this.sourceState(s)));
      const issues = states.filter(state => state !== "ok").length, floorState = worstState(states);
      card.dataset.state = floorState;
      title.prepend(icon("layers-outline"));
      head.append(title, el("small", this.detectorCount(devices.size)),
        this.stateChip(floorState, floorState === "ok" ? t.floorAllOk : issues === 1 ? t.floorIssue : t.floorIssues.replace("{count}", issues)));
      card.append(head);
      const list = el("div", undefined, "floor-rooms");
      for (const room of [...rooms.values()].sort((a,b) => a.name.localeCompare(b.name))) {
        const row = button("", () => this.openDialog({kind:"room", id:room.id || null}), "floor-room");
        row.dataset.sticky = "floor-room-" + (room.id || "unassigned");
        row.dataset.state = worstState(room.sources.map(s => this.sourceState(s)));
        row.append(icon(kindIcons[room.sources[0].kind] || kindIcons.smoke));
        const contents = el("span", undefined, "room-copy");
        contents.append(el("strong",room.name));
        for (const s of room.sources) {
          const line = el("span", undefined, "floor-reading");
          const usable = s.kind === "smoke" ? ["SMOKE_REPORTED","NO_SMOKE_REPORTED"].includes(s.status) : ["on","off"].includes(s.state);
          const state = this.sourceState(s);
          line.dataset.attention = String(!usable || Boolean(s.identity_changed));
          line.dataset.state = state;
          const label = s.identity_changed ? t.source_identity_changed : t[s.kind === "smoke" ? s.status : s.kind + "_" + s.state];
          if (room.sources.length > 1 || !room.id || !usable || s.identity_changed) line.append(el("span", s.name || s.entity_id || s.key, "reading-name"));
          if (state === "ok") line.append(el("small", label || t.unavailable));
          else line.append(this.stateChip(state, label || t.unavailable));
          contents.append(line);
        }
        row.append(contents, icon("chevron-right"));
        list.append(row);
      }
      card.append(list);
      grid.append(card);
    }
    section.append(grid); parent.append(section);
  }
  // Short clock time for today, date and time otherwise.
  shortTime(value) {
    const date = new Date(value);
    if (!value || !Number.isFinite(date.getTime())) return this.t.guide_unknown;
    const zone = this._hass?.config?.time_zone, language = this._hass?.language || "en";
    const day = d => new Intl.DateTimeFormat(language, {dateStyle:"short", timeZone:zone}).format(d);
    const options = day(date) === day(new Date()) ? {timeStyle:"short"} : {dateStyle:"medium", timeStyle:"short"};
    return new Intl.DateTimeFormat(language, {...options, timeZone:zone}).format(date);
  }
  priorityList(parent) {
    const t = this.t, data = this.data, items = new Map();
    const add = (key, id, kind, name, area, floor, time, open, phones = []) => {
      if (!items.has(key)) items.set(key, {id,kind,labels:new Set(),names:new Set(),places:new Set(),phones:new Set(),time,open});
      const item = items.get(key);
      item.labels.add([...new Set([name, area, floor?.name].filter(Boolean))].join(" · "));
      if (name) item.names.add(name);
      const place = [...new Set([area, floor?.name].filter(Boolean))].join(" · ");
      if (place) item.places.add(place);
      for (const phone of phones) item.phones.add(this.routingPhoneName(phone));
    };
    for (const source of data.sources.filter(s => s.status === "SMOKE_REPORTED")) {
      const episode = data.automation?.episodes?.find(e => e.group_id === "notifications" && e.phase === "start" && e.origins.includes(source.entity_id));
      const id = episode?.id || data.activity?.source_incidents?.[source.entity_id];
      const phones = Object.values(episode?.receipts || {}).filter(r => r.kind !== "script" && r.status === "accepted").map(r => r.target);
      add(id || source.entity_id,id,"smoke",source.name || source.entity_id,source.area_name,source.floor,episode?.started,
        () => this.openDialog({kind:"source", id:source.entity_id}), phones);
    }
    for (const kind of Object.keys(hazardKeys)) {
      const hazard = hazardData(data,kind);
      const active = (hazard?.incidents || []).filter(r => r.status === "active");
      for (const row of active) {
        const source = hazard.sources?.find(s => s.key === row.source);
        const phones = Object.entries(row.phones || {}).filter(([, status]) => status === "accepted").map(([id]) => id);
        add(row.id,row.id,kind,row.name || source?.name || t[kind + "Title"],row.area || source?.area,source?.floor,row.started,undefined,phones);
      }
      for (const s of hazard?.sources || []) if (s.state === "on" && !active.some(r => r.source === s.key)) {
        add(kind + ":" + s.key,null,kind,s.name || s.key,s.area,s.floor,null,() => {this.linkedIncident = null; this.go("incidents");});
      }
    }
    const list = el("ol", undefined, "priority-list");
    const rank = {smoke:0, co:0, heat:0, gas:0, manual:1, water:1, level:1};
    for (const item of [...items.values()].sort((a,b) => rank[a.kind]-rank[b.kind] ||
      (Date.parse(a.time) || Infinity)-(Date.parse(b.time) || Infinity))) {
      const li = el("li"), row = button("", () => {
        if (item.id) {this.linkedIncident = item.id; this.go("incidents");} else item.open();
      }, "priority-incident");
      row.dataset.kind = item.kind;
      row.dataset.state = "alarm";
      row.dataset.sticky = "priority-" + (item.id || [...item.labels].join("-"));
      // What, where, which detector and since when, readable without opening the incident.
      const what = t[item.kind === "smoke" ? "SMOKE_REPORTED" : item.kind + "_on"] || t[item.kind + "_active"];
      const copy = el("span", undefined, "incident-copy");
      copy.append(this.stateChip("alarm", what));
      copy.append(el("strong", [...item.places].join(", ") || [...item.names].join(", "), "incident-place"));
      const facts = el("span", undefined, "incident-facts");
      if (item.places.size) facts.append(el("small", [...item.names].join(", "), "incident-device"));
      if (item.time) facts.append(el("small", t.incidentSince + " " + this.shortTime(item.time), "incident-time"));
      if (item.phones.size) {
        const phones = el("small", [...item.phones].join(", "), "incident-phones");
        phones.prepend(icon("cellphone-message"));
        facts.append(phones);
      }
      copy.append(facts);
      const open = el("span", t.openIncident, "incident-open");
      open.append(icon("chevron-right"));
      row.setAttribute("aria-label", [what, ...item.labels, item.time && t.incidentSince + " " + this.shortTime(item.time), t.openIncident].filter(Boolean).join(" · "));
      row.append(icon(hazardIcons[item.kind] || "fire"), copy, open);
      li.append(row); list.append(li);
    }
    if (list.children.length) parent.append(list);
    const missing = [
      ...data.sources.filter(s => s.identity_changed || !["NO_SMOKE_REPORTED","SMOKE_REPORTED"].includes(s.status)).map(s => s.name || s.entity_id),
      ...otherSources(data).filter(s => !["on","off"].includes(s.state)).map(s => s.name || s.key)
    ];
    if (missing.length) parent.append(el("p",t.checkReadings + " · " + [...new Set(missing)].join(", "), "priority-warning"));
  }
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
    parent.append(el("p",t.maintenanceSummary,"section-note"));
    const limits=el('details',undefined,'maintenance-limits');limits.append(el('summary',t.aboutInformation),el('p',t.maintenanceNote));parent.append(limits);
    if (data.maintenance) {
      const section = el("details", undefined, "notice maintenance-delivery");
      section.append(el("summary", t.maintenanceNotifications));
      section.append(el("h2", t.maintenanceNotifications), el("p", t[data.maintenance.settings.enabled ? "enabled" : "disabled"]), button(t.configureMaintenance, () => this.openDialog({kind: "maintenance"})));
      if (data.maintenance.error) section.append(el("p", t[data.maintenance.error] || t.error, "warning-text"));
      for (const issue of data.maintenance.issues) {
        const row = el("section", undefined, "maintenance-receipt");
        row.append(el("h3", `${issue.sources.map(id => data.sources.find(s => s.entity_id === id)?.name || id).join(", ")} · ${t['maintenance_' + issue.kind]}`), el("p", t[issue.reason] || t.guide_unknown));
        for (const [recipient, receipt] of Object.entries(issue.receipts)) for (const [phase, status] of Object.entries(receipt)) row.append(el("p", `${recipient.replace(/^mobile_app_/, "")} · ${t[phase === "problem" ? "maintenanceProblem" : "maintenanceRecoveryReceipt"]}: ${t['delivery_' + status] || t.guide_unknown}`));
        section.append(row);
      }
      section.append(el("small", t.maintenanceDeliveryNote)); parent.append(section);
    }
    const config = el("section", undefined, "notice configuration-issues");
    config.append(el("h2", t.configurationIssues));
    const issues = data.review?.issues;
    if (!issues) config.append(el("p", t.guide_unknown));
    else if (!issues.length) config.append(el("p", t.noConfigurationIssues));
    for (const issue of issues || []) {
      const name = data.sources.find(s => s.entity_id === issue.source)?.name || data.groups.find(g => g.id === issue.group)?.name || issue.target || issue.source || "AlarmMesh";
      const row = el("div", undefined, "check-item"); row.dataset.issue = issue.code;
      row.append(icon("information-outline"), el("span", `${name}: ${t[issue.code] || t.error}`), button(t.reviewAssignment, () => this.issueAction(issue)));
      config.append(row);
    }
    parent.append(config, this.section(t.deviceReports));
    // Device cards sit side by side on wide panels so each label stays next to its value.
    const devices = el("div", undefined, "maintenance-devices");
    if (data.sources.length) parent.append(devices);
    for (const source of data.sources) {
      const card = el("section", undefined, "notice maintenance-device"); card.dataset.source = source.entity_id;
      card.append(el("h3", source.name), el("p", source.area_name || t.noRoom), this.badge(source));
      const health = source.capability?.details?.maintenance;
      const table = el("dl");
      const field = (label, value, warn = false) => { table.append(el("dt", label), el("dd", value, warn ? "warning-text" : "")); };
      field(t.battery, health?.battery_percent == null ? t.guide_unknown : `${health.battery_percent}%`, health?.battery_percent != null && health.battery_percent <= 20);
      const low = health?.battery_low === true || health?.battery_percent != null && health.battery_percent <= 20;
      field(t.battery_low, low ? t.lowBatteryPresentation : health?.battery_low === false || health?.battery_percent != null ? t.noLowBatteryReport : t.guide_unknown, low);
      if (health && "end_of_service" in health) field(t.end_of_service, health.end_of_service == null ? t.guide_unknown : t[health.end_of_service ? "matter_expired" : "matter_not_expired"], health.end_of_service === true);
      field(t.fault, health?.fault == null ? t.guide_unknown : health.fault ? t.faultReported : t.noFaultReport, health?.fault === true);
      field(t.sourceAvailability, t[source.status] || t.guide_unknown);
      field(t.controlAvailability, source.capability ? t[source.capability.reason] || t.guide_unknown : t.guide_unknown);
      card.append(table,el("p",data.groups.filter(g=>g.members.includes(source.entity_id)).map(g=>g.name).join(", ")));
      if(source.identity_changed || source.status==="MISSING") card.append(el("p",t[source.identity_changed ? "recovery_changed":"recovery_missing"]),button(t.recoverSource,()=>this.openDialog({kind:"recovery",id:source.entity_id})));
      else if(source.status==="UNREACHABLE") card.append(el("p",t.recovery_temporary));
      const record = source.selftest?.record;
      card.append(el("p", record ? `${t.lastTest}: ${this.formatTime(record.started)} · ${t['test_' + record.status] || t.guide_unknown}` : `${t.lastTest}: ${t.noTestRequest}`));
      if (record) card.append(el("small", t.deviceResultNote));
      card.append(button(t.inspectDetector, () => this.openDialog({kind: "source", id: source.entity_id})));
      devices.append(card);
    }
    if (data.reminders) this.renderReminders(parent);
    if (!data.sources.length) parent.append(button(t.choose, () => this.choose()));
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
  sourceList(parent, sources, other = []) {
    const list = el("div", undefined, "source-list");
    const compact = parent.classList.contains("filtered-devices");
    const entries = new Map();
    for (const source of sources) {
      const row = button("", () => this.openDialog({ kind: "source", id: source.entity_id }), "source");
      const name = el("span", undefined, "source-name");
      const room = source.area_name || this.t.noRoom;
      const metadata = compact ? [room, source.capability && this.providerLabel(source.capability)] : [room, source.manufacturer, source.model];
      name.append(el("strong", source.name), el("small", metadata.filter(Boolean).join(" · ")));
      if (!compact && source.capability) name.append(el("small", `${this.providerLabel(source.capability)} · ${this.capabilityLabel(source.capability)}`));
      if (this.data.sources.filter(s => s.name === source.name && s.area_id === source.area_id).length > 1) name.append(el("small", source.entity_id, "source-identity"));
      const health = source.capability?.details?.maintenance;
      const percent = health?.battery_percent;
      const valid = !source.identity_changed && typeof percent === "number" && Number.isFinite(percent) && percent >= 0 && percent <= 100;
      const low = !source.identity_changed && (health?.battery_low === true || valid && percent <= 20);
      const battery = el("span", valid ? `${this.t.battery}: ${percent}%${low ? ` · ${this.t.lowBatteryShort}` : ''}` : low ? this.t.batteryLowShort : this.t.batteryUnknown, `source-battery${low ? ' warning-text' : ''}`);
      battery.prepend(icon(low ? "battery-alert-variant-outline" : valid ? "battery-outline" : "battery-unknown"));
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
      route.setAttribute("aria-label", `${this.t.alarmRoute} · ${source.name}`);
      if (compact) {
        route.replaceChildren(icon("routes"), el("span", "Route"));
        route.title = this.t.alarmRoute;
      }
      item.append(row, route);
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
      const title = el("strong", compact ? undefined : label);
      if (compact) {
        const copy = el("span", source.name || this.t[kind + "Unnamed"]);
        copy.append(el("small", [source.area || this.t.noRoom, this.t[kind + "Title"]].join(" · ")));
        title.append(copy);
      }
      title.prepend(icon(source.state === "on" ? hazardIcons[kind] : kindIcons[kind] || hazardIcons[kind]));
      const state = compact ? this.stateChip(this.sourceState({...source, kind}), this.t[kind + "_" + source.state]) : el("p", this.t[kind + "_" + source.state]);
      if (compact) state.classList.add("badge", source.state === "on" ? "danger" : source.state === "off" ? "clear" : "warning");
      reading.append(title, state);
      const incident = hazardData(this.data, kind).incidents.find(r => r.source === source.key && r.status === "active");
      if (incident) reading.append(button(this.t[kind + "Open"], () => {
        this.linkedIncident = incident.id;
        this.go("incidents");
      }));
      if (!this.hasLiveAlarm(this.data)) reading.append(button(this.t.silentDrill, () =>
        this.openDialog({kind:"coDrill", hazard:kind, id:source.key})));
      reading.append(button(this.t.deviceReportTitle, () => this.openDialog({kind:"deviceReport", hazard:kind, id:source.key, name:source.name || this.t[kind + "Unnamed"]})));
      const words = button(this.t.alertTextTitle, () => this.openDialog({kind:"alertText", hazard:kind, id:source.key}), "button alert-text-open");
      words.prepend(icon("message-text-outline"));
      words.setAttribute("aria-label", `${this.t.alertTextTitle} · ${source.name || this.t[kind + "Unnamed"]}`);
      if (source.alert_text) reading.append(words);
      if (source.alert_text?.text) reading.append(el("small", `${this.t.alertTextShort}: ${source.alert_text.text}`, `alert-text-current${source.alert_text.current ? "" : " warning-text"}`));
      item.append(reading);
    }
    parent.append(list);
  }
  detectorRooms() {
    const rooms = new Map(this.data.rooms.map(room => [room.id, {...room, other: []}]));
    for (const source of otherSources(this.data)) {
      const id = source.area_id || null;
      if (!rooms.has(id)) rooms.set(id, {id, name: source.area, members: [], other: []});
      rooms.get(id).other.push(source);
    }
    return [...rooms.values()];
  }
  roomCards(parent, rooms) {
    const cards = el("div", undefined, "cards detector-rooms");
    for (const room of rooms) {
      const card = button("", () => this.openDialog({ kind: "room", id: room.id }), "card room-card");
      const copy = el("span", undefined, "room-summary");
      copy.append(el("strong",room.name || this.t.noRoom));
      if (room.result) copy.append(this.badge(room.result), el("small", this.t[room.result.availability]));
      for (const source of room.other) copy.append(el("small", [source.name, this.t[source.kind + "_" + source.state]].join(" · ")));
      const smoke = this.data.sources.filter(s => room.members.includes(s.entity_id));
      const total = new Set([...smoke.map(s => s.device_id || s.entity_id), ...room.other.map(s => s.device_id || s.key)]).size;
      card.append(icon("floor-plan"), copy, el("small",this.detectorCount(total)), icon("chevron-right"));
      cards.append(card);
    }
    parent.append(cards);
  }
  openDialog(detail) {
    if (["drill","route","coDrill"].includes(detail.kind) && !this.data) return;
    if (["drill","route","coDrill"].includes(detail.kind) && this.hasLiveAlarm(this.data)) {this.linkedIncident=null;this.go("incidents");return;}
    this.detail?.dispose?.();
    if (!this.detail) this.previousFocus = this.shadowRoot.activeElement;
    this.detail = detail;
    const draft=this.drafts.read(this._hass?.user?.id,this.data?.entry_id)[this.draftKey(detail)];
    if(draft && !detail.restoredDraft && !detail.pendingDraft) this.detail.pendingDraft=draft;
    this.renderDialog();
    const dialog = this.shadowRoot.querySelector("dialog");
    if (dialog) {
      // Sections are details (focus the summary) or choice lists (focus the first choice, never the search field).
      const section = detail.section && (dialog.querySelector(`[data-section="${detail.section}"] > summary`) ||
        dialog.querySelector(`[data-section="${detail.section}"] .check input[type=checkbox]`));
      if (section) {
        section.focus();
        section.scrollIntoView?.({block:"start"});
      } else {
        dialog.querySelector("button")?.focus();
        dialog.scrollTop = 0;
      }
    }
  }
  // The on-screen keyboard shrinks the visible area; the open dialog follows it so Save stays visible.
  watchViewport(dialog) {
    const viewport = globalThis.visualViewport;
    if (!viewport) return;
    const update = () => {
      if (!dialog.isConnected) { viewport.removeEventListener("resize", update); viewport.removeEventListener("scroll", update); return; }
      const covered = Math.max(0, Math.round(globalThis.innerHeight - viewport.height - viewport.offsetTop));
      dialog.style.setProperty("--keyboard-inset", covered + "px");
      dialog.style.setProperty("--viewport-height", Math.round(viewport.height) + "px");
    };
    viewport.addEventListener("resize", update); viewport.addEventListener("scroll", update); update();
  }
  finishDialog() {
    const back = this.detail?.returnGroup;
    if (!back || !this.data || back.entry !== this.data.entry_id || back.user !== this._hass?.user?.id) {
      this.closeDialog(); return;
    }
    const group = this.data.groups.find(g => g.id === back.id);
    if (back.id && !group) { this.closeDialog(); return; }
    const valid = back.draft.signature === this.draftSignature() && back.draft.revision === this.data.revision;
    this.openDialog({kind:"edit", group, creationId:back.creationId, fromPhones:true,
      ...(valid ? {restoredDraft:back.draft} : {pendingDraft:back.draft})});
    this.shadowRoot.querySelector(".edit-shared-phones")?.focus();
  }
  closeDialog() {
    this.detail?.dispose?.();
    this.shadowRoot?.querySelector("dialog")?.remove(); this.detail = null;
    if (this.previousFocus?.isConnected) this.previousFocus.focus();
    else {
      const key = this.previousFocus?.dataset.sticky;
      const replacement = key && [...this.shadowRoot.querySelectorAll("[data-sticky]")].find(node => node.dataset.sticky === key);
      (replacement || this.shadowRoot?.querySelector('main h1'))?.focus({preventScroll:true});
    }
  }
  renderDialog() {
    if (!this.detail || !this.data) return;
    const t = this.t, detail = this.detail;
    let dialog = this.shadowRoot.querySelector("dialog");
    const focusIndex = dialog ? [...dialog.querySelectorAll("button,input")].indexOf(this.shadowRoot.activeElement) : -1;
    const first = !dialog;
    if (first) { dialog = el("dialog"); this.shadowRoot.append(dialog); this.watchViewport(dialog); }
    else dialog.replaceChildren();
    dialog.classList.toggle("dark", Boolean(this._hass?.themes?.darkMode));
    dialog.removeAttribute("aria-labelledby");
    dialog.setAttribute("aria-label", t.details);
    const close = button(detail.returnGroup ? t.backToGroup : t.close, () => this.finishDialog(), "button dialog-close");
    close.prepend(icon(detail.returnGroup ? "arrow-left" : "close"));
    dialog.append(close);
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
    if (detail.kind === "source") {
      const source = this.data.sources.find(s => s.entity_id === detail.id);
      if (!source) { this.closeDialog(); return; }
      dialog.append(el("h2", source.name), this.badge(source));
      dialog.append(button(t.deviceReportTitle, () => this.openDialog({kind:"deviceReport", hazard:"smoke", id:source.entity_id, name:source.name})));
      careView(this,dialog,source);
      const props = el("dl");
      for (const [label, value] of [[t.state, source.ha_state || t.MISSING], [t.room, source.area_name || t.noRoom], [t.device, source.device_name], [t.manufacturer, source.manufacturer], [t.model, source.model]]) {
        props.append(el("dt", label), el("dd", value || t.unavailable));
      }
      dialog.append(el("p", source.area_name || t.noRoom), button(t.alarmRoute, () => this.openDialog({kind:"route", id:source.entity_id}), "button primary"));
      this.alertTextSection(dialog, "smoke", source.entity_id);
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
      if (detail.kind === "group") {
        if (!group.members.length) dialog.append(el("p", t.emptyGroup));
        for (const member of group.unselected) dialog.append(el("p", `${member} · ${t.stale}`, "warning-text"));
        dialog.append(el("p", t.groupNote), button(t.copyGroup, ()=>this.openDialog({kind:"copy", id:group.id})), button(t.actionExample, () => this.openDialog({kind: "preview", id: group.id})), button(t.remove, () => this.openDialog({ kind: "delete", group }), "button destructive"));
      }
    } else if (detail.kind === "edit") this.groupForm(dialog, detail.group);
    else if (detail.kind === "hazardRouting") this.hazardRoutingForm(dialog, detail);
    else if (detail.kind === "settings") this.notificationForm(dialog);
    else if (detail.kind === "maintenance") this.maintenanceForm(dialog);
    else if(detail.kind==="drill") {
      const group = detail.groupId && (detail.smoke ? this.data.groups : this.data.hazard_groups)?.find(g => g.id === detail.groupId);
      if (detail.groupId && !group) { this.closeDialog(); return; }
      const smoke = !group ? this.data.sources : detail.smoke ? this.data.sources.filter(s => group.members.includes(s.entity_id)) : [];
      const other = otherSources(this.data).filter(s => !group || (!detail.smoke && group.kind === s.kind && group.members.includes(s.key)));
      dialog.append(el("h2",group ? t.silentDrill + " · " + group.name : t.silentDrill),el("p", other.length ? (this._hass.language?.startsWith("nl") ? "Met welke melder wil je oefenen?" : "Which detector would you like to practise with?") : t.chooseDrillSource));
      if (!smoke.length && !other.length) dialog.append(el("p",t.noSources || t.NOT_CONFIGURED));
      const choices=el("div",undefined,"exercise-choices");
      for(const source of smoke)choices.append(button(this.sourceName(source.entity_id),()=>this.openDialog({kind:"route",id:source.entity_id})));
      for (const src of other) {
        const label = group ? [src.name || src.key, src.area].filter(Boolean).join(" · ") : t[src.kind + "Title"] + " · " + (src.name || src.key);
        choices.append(button(label, () => this.openDialog({kind:"coDrill",hazard:src.kind,id:src.key})));
      }
      dialog.append(choices);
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
        detectorFloorRoute(this,dialog,src,null,kind);
        const routes = (this.data.hazard_groups || []).filter(g => g.kind === kind && g.members.includes(src.key));
        this.showGroupAction(dialog, this.groupAction(kind), routes);
      }
      else dialog.append(el("p",t.unavailable));
    }
    else if(detail.kind==="care"){const source=this.data.sources.find(s=>s.entity_id===detail.id);if(source)careView(this,dialog,source,true);}
    else if (detail.kind === "route") this.routeForm(dialog,detail);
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
      dialog.append(el("h2", t.confirmDelete), el("p", detail.group.name), el("p", t.deleteNote));
      detail.revision ??= this.data.revision;
      const error = el("p", "", "form-error"); error.setAttribute("role", "alert");
      dialog.append(error, button(t.cancel, () => this.closeDialog()), button(t.remove, async () => {
        await this.mutate({ operation: "delete", group_id: detail.group.id, revision: detail.revision }, error);
      }, "button destructive"));
    }
    const title = dialog.querySelector("h2");
    if (title) { title.id = "detail-heading"; dialog.setAttribute("aria-labelledby", title.id); }
    this.updateDialogAlarms();
    if (first) { dialog.showModal(); close.focus(); }
    else if (focusIndex >= 0) ([...dialog.querySelectorAll("button,input")][focusIndex] || close).focus();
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
    if (!["edit", "settings", "maintenance", "reminder", "copy", "recovery", "phoneObservation","care"].includes(this.detail?.kind)) { this.closeDialog(); return; }
    const dialog = this.shadowRoot.querySelector("dialog");
    if (!dialog) return;
    if (!dialog.querySelector(".offline-draft")) dialog.prepend(el("p", [this.t.offlineDraft, this.lastReadingText()].filter(Boolean).join(" "), "notice offline-draft"));
    for (const b of dialog.querySelectorAll('button[type="submit"],.confirm-execute,.confirm-linking')) b.disabled = true;
  }

  renderSettings(parent) {
    const t=this.t,a=this.data.automation,d=this.data;
    if(!a){this.renderSetupGuide(parent);return;}
    const grid=el('div',undefined,'settings-grid');
    const card=(key,title,summary,label,action,primary=false)=>{
      const box=el('section',undefined,'notice settings-task');box.dataset.setting=key;
      const heading = el('h2',title);
      heading.prepend(icon({detectors:"smoke-detector-outline",groups:"select-group",phones:"cellphone", "hazard-phones":"bell-outline",maintenance:"wrench-outline"}[key]));
      box.append(heading,el('p',summary,'setting-value'),button(label,action,primary?'button primary':'button'));grid.append(box);return box;
    };
    const {total, usable} = this.detectorReadings(d);
    card('detectors',t.settingsDetectors,`${usable} / ${total} · ${usable === 1 ? t.usableSource : t.usable}`,t.choose,()=>this.choose(),!total);
    const linked=d.groups.filter(g=>g.linking?.enabled).length;
    const groupCount = d.groups.length + (d.hazard_groups?.length || 0);
    const groupCard=card('groups',t.settingsGroups,`${groupCount} ${groupCount === 1 ? t.groupSingular : t.groups.toLowerCase()} · ${linked} ${t.groupsSoundOn}`,t.manageGroups,()=>this.go('groups'));
    groupCard.append(el('p',t.groupSetupNote));
    const selected=a.settings.recipients.filter(r=>r.enabled).length;
    // Smoke phone settings only matter once smoke detectors, smoke groups or smoke recipients exist.
    const smokePhones = Boolean(d.sources.length || d.groups.length || selected);
    const phones=smokePhones ? card('phones',t.settingsPhones,`${selected} ${selected === 1 ? t.phoneChosen : t.phonesChosen} · ${t[a.settings.enabled?'automaticOn':'automaticOff']}`,t.configureNotifications,()=>this.openDialog({kind:'settings'}),Boolean(d.sources.length)) : null;
    if (phones && d.sources.length) grid.prepend(phones);
    let routing;
    if (d.phone_preferences) {
      routing = card("hazard-phones", t.hazardPhones, t.hazardPhoneHelp, t.phoneOptions,
        () => this.openDialog({kind:"hazardRouting", mode:"preferences"}));
      for (const kind of Object.keys(hazardKeys)) {
        const hazard = hazardData(d, kind);
        if (!hazard?.sources.length && !hazard?.configured_phones?.length) continue;
        routing.append(button(t[kind + "Title"] + " · " + t.defaultPhones,
          () => this.openDialog({kind:"hazardRouting", mode:"defaults", hazard:kind})));
      }
    }
    (routing || phones)?.append(button(t.viewAllPhones, () => this.go("phones"), "button all-phones"));
    const phoneNotes = phones || routing || groupCard;
    if(phones && a.settings.recipients.length){
      const details=el('details',undefined,'phone-settings-summary');details.append(el('summary',t.savedPhones));
      for(const r of a.settings.recipients){const name=a.recipients.find(p=>p.service===r.service)?.name || r.service.replace(/^mobile_app_/,'');
        details.append(el('h3',name),el('p',`${t[r.enabled?'recipientSelected':'recipientNotSelected']} · ${this.phoneSummary(r.profile)}`));
        const error=a.phone_plans?.[r.service]?.error || (a.missing_recipients.includes(r.service)?'recipient_unavailable':null);
        if(error)details.append(el('p',t[error] || t.invalid_phone_profile,'warning-text'));
      }
      details.append(el('p',t.phoneUnchecked));phones.append(details);
    }
    for(const row of (a.manual_results || []).filter(r=>r.kind==='notification').slice(0,3)){
      const last=el('details',undefined,'phone-latest');last.append(el('summary',`${t.lastPhoneTest}: ${row.target.replace(/^mobile_app_/,'')}`));this.notificationReceipt(last,row);phoneNotes.append(last);
    }
    this.phoneEvidenceList(phoneNotes);
    if(a.error)phoneNotes.append(el('p',t[a.error] || t.error,'warning-text'));
    const actions=d.groups.filter(g=>g.actions?.enabled).length;
    groupCard.append(el('p',`${actions} ${actions === 1 ? t.groupActionsOn : t.groupsActionsOn}`));
    const maintenance=card('maintenance',t.settingsMaintenance,t.maintenanceSetupShort,t.maintenance,()=>this.go('maintenance'));
    if(d.maintenance)maintenance.append(el('p',`${t.maintenanceNotifications}: ${t[d.maintenance.settings.enabled?'enabled':'disabled']}`));
    parent.append(grid, button(t.myAlarmSettings, () => this.openDialog({kind:'alarmsettings'})));
    const help=el('details',undefined,'advanced-options settings-help');help.append(el('summary',t.installationAndHelp));this.renderSetupGuide(help);
    help.append(button(t.matterHelp,()=>this.go('matterHelp')),button(t.catalog,()=>this.go('catalog')),button(t.diagnostics,()=>this.go('diagnostics')));parent.append(help);
  }

  maintenanceForm(dialog) {
    const t = this.t, m = this.data.maintenance, a = this.data.automation;
    if (!m || !a) return;
    const cfg = this.detail.restoredDraft?.value || m.settings, revision = this.detail.restoredDraft?.revision ?? m.settings.revision, form = el("form");
    dialog.append(el("h2", t.maintenanceNotifications), el("p", t.maintenanceDeliveryNote));
    const enabled = this.checkField(form, t.enableMaintenance, cfg.enabled, "maintenance-enabled"), fields = {};
    for (const kind of ["battery", "fault", "unavailable", "recovery"]) fields[kind] = this.checkField(form, t['maintenance_' + kind], cfg[kind], 'maintenance-' + kind);
    const label = el("label", t.maintenanceDelay); label.htmlFor = "maintenance-delay";
    const delay = el("select"); delay.id = "maintenance-delay"; delay.name = "maintenance-delay";
    for (const minutes of [5,15,30,60]) { const option = el("option", `${minutes} ${t.minutes}`); option.value = String(minutes); option.selected = cfg.delay === minutes; delay.append(option); }
    form.append(label, delay, el("p", t.maintenanceDelayNote), el("h3", t.maintenanceRecipients));
    const stored = new Map(cfg.recipients.map(r => [r.service, r])), removed = new Set(), inputs = [];
    const choices = [...a.recipients, ...cfg.recipients.filter(r => !a.recipients.some(n => n.service === r.service)).map(r => ({...r, name:r.service, missing:true}))];
    if (!choices.length) form.append(el("p", t.noRecipients));
    for (const recipient of choices) {
      const row = el("div", undefined, "recipient-row");
      const input = this.checkField(row, `${recipient.name}${recipient.missing ? ' · ' + t.recipient_unavailable : ''}`, stored.get(recipient.service)?.enabled, "maintenance-recipient");
      input.value = recipient.service; inputs.push(input);
      if (stored.has(recipient.service)) {const more=el('details',undefined,'phone-more');more.append(el('summary',t.morePhoneOptions),button(t.forgetRecipient, () => { removed.add(recipient.service); row.remove(); }, "button destructive"));row.append(more);}
      form.append(row);
    }
    const error = el("p", "", "form-error"); error.setAttribute("role", "alert");
    const save = el("button", t.saveSettings, "button primary"); save.type = "submit";
    form.append(error, save, button(t.cancel, () => this.closeDialog()));
    form.addEventListener("submit", async event => {
      event.preventDefault();
      if (form.querySelector(".request-confirmation")) { error.textContent = t.finishConfirmation; return; }
      if (!this.data) { error.textContent = t.offline; return; }
      const settings = {enabled:enabled.checked, delay:Number(delay.value), recipients:inputs.filter(r => !removed.has(r.value) && (r.checked || stored.has(r.value))).map(r=>({service:r.value,enabled:r.checked})), ...Object.fromEntries(Object.entries(fields).map(([key,input])=>[key,input.checked]))};
      if (settings.enabled && (!settings.recipients.some(r=>r.enabled) || !["battery","fault","unavailable"].some(k=>settings[k]))) { error.textContent = t.invalid_maintenance; return; }
      const send = async confirmed => {
        save.disabled = true;
        try { await this._hass.callWS({type:"alarmmesh/maintenance_settings",revision,settings,confirmed}); this.clearDraft(); this.closeDialog(); }
        catch (e) { error.textContent = t[e.code] || t.error; save.disabled = Boolean(save.dataset.confirmLocked); }
      };
      if (!settings.enabled) { await send(false); return; }
      this.confirmRequest(form, {name:t.maintenanceNotifications, confirmationOnly:true, note:`${t.maintenanceDeliveryNote}\n${["battery","fault","unavailable"].filter(k=>settings[k]).map(k=>t['maintenance_'+k]).join(', ')}\n${settings.delay} ${t.minutes}\n${t.maintenance_recovery}: ${t[settings.recovery ? 'enabled' : 'disabled']}\n${settings.recipients.filter(r=>r.enabled).map(r=>r.service).join(', ')}`, execute:()=>send(true)});
    });
    this.trackDraft(form,revision,()=>({enabled:enabled.checked,delay:Number(delay.value),recipients:inputs.filter(r=>!removed.has(r.value) && (r.checked || stored.has(r.value))).map(r=>({service:r.value,enabled:r.checked})),...Object.fromEntries(Object.entries(fields).map(([key,input])=>[key,input.checked]))}));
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
      data.entry_id, data.revision, data.matter_revision, data.groups, data.sources,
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
        if (result.revision !== this.data.revision || !result.readonly) {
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
      const form=el("form"),select=el("select");select.setAttribute("aria-label",t.recoveryCandidate);for(const c of plan.candidates){const o=el("option",this.sourceName(c.entity_id));o.value=c.entity_id;select.append(o);}form.append(el("label",t.recoveryCandidate),select);const checks=[];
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
    parent.append(el("p",t.diagnosticNote,"notice"),button(t.refreshReport,()=>this.loadDiagnostics()));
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
    parent.append(label,area,button(t.copyReport,async()=>{ try { await navigator.clipboard.writeText(area.value); status.textContent=t.reportCopied; } catch { area.focus(); area.select?.(); status.textContent=t.copyManually; } }),status);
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
    if(detail.actionKind==='notification' && this.data?.automation?.profile_support && !detail.phonePlan) {
      const previous=parent.querySelector('.request-confirmation');previous?.restore?.();previous?.remove();
      const restore=this.lockControls(parent),pending=el('section',undefined,'notice request-confirmation');pending.restore=restore;
      const status=el('p',t.loading);pending.append(status,button(t.cancel,()=>{pending.remove();restore();}));parent.append(pending);
      const generation=this.generation;
      if(typeof globalThis.crypto?.getRandomValues!=='function'){status.textContent=t.request_random_unavailable;return;}
      const request=Array.from(globalThis.crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
      this._hass.callWS({type:'alarmmesh/notification_preview',target:detail.target,request_id:request}).then(plan=>{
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
    const ack = this.checkField(box, t.confirmExactTarget, false, "confirm-request");
    const error = el("p", "", "form-error"); error.setAttribute("role", "alert");
    const status = el("p", "", "request-status"); status.setAttribute("role", "status");
    const execute = button(detail.confirmationOnly ? t.confirmRequest : detail.actionKind==='notification' ? t.sendPhoneTest : detail.actionKind==='selftest' ? t.startSelfTest : t.runScriptTest, async () => {
      if (execute.disabled || execute.dataset.started) return;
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
      if (detail.execute) { await detail.execute(); return; }
      try {
        if (typeof globalThis.crypto?.getRandomValues !== "function") throw Object.assign(new Error("Secure random values unavailable"), { code: "request_random_unavailable" });
        // getRandomValues also works on local HTTP; randomUUID requires a secure context.
        const request = detail.phonePlan?.request_id || Array.from(globalThis.crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, "0")).join("");
        if (detail.actionKind === "selftest") box.dataset.selftestRequest = request;
        if (detail.actionKind === "notification") box.dataset.deliveryRequest = request;
        const result = await this._hass.callWS({ type: "alarmmesh/test", kind: detail.actionKind, target: detail.target, identity: detail.identity || "", confirmed: true, request_id: request });
        status.textContent = t[(detail.actionKind === "selftest" ? "test_" : "delivery_") + result.status] || t.error;
        this.updateTestResult();
      } catch (e) {
        if (detail.actionKind === "notification") status.textContent = t[e.code] || t.delivery_outcome_unknown;
        else error.textContent = t[e.code] || t.error;
      }
    }, "button destructive confirm-execute");
    box.append(status, error, button(t.cancel, () => { box.remove(); restore(); if (parent.tagName === "DIALOG" && this.detail?.kind === "test") this.closeDialog(); }), execute); parent.append(box); ack.focus();
    if (detail.actionKind === "notification" && this.data?.automation?.test_preview) {
      const preview = detail.phonePlan?.message || this.data.automation.test_preview;
      box.insertBefore(el("p", `${preview.title}\n${preview.message}`, "message-preview"), ack.parentElement);
      if(detail.phonePlan)box.insertBefore(el('p',`${this.phoneSummary(detail.phonePlan.profile)}. ${detail.phonePlan.profile?.critical ? t.criticalTestWarning : t.phoneUnchecked}`,'notice'),ack.parentElement);
      box.append(el("small", t.phoneDeliveryUnconfirmed), button(t.refreshConfirmation, () => this.confirmRequest(parent, {...detail,phonePlan:null})));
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
        owner.append(el("p", [source.name || t[kind + "Unnamed"], source.area === source.name ? null : source.area, t[kind + "_" + source.state]].filter(Boolean).join(" · ")));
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
    for (const valve of row.valves || []) {
      if (valve.incident && valve.incident !== row.id) card.append(el("p", t.valveShared));
      for (const event of valve.events) card.append(el("p", valve.binding.target + " · " + t[event.result] + " · " + this.formatTime(event.observed_at)));
    }
    card.append(el("p", t.hazardOpened + " · " + this.formatTime(row.started)));
    if (row.ended) card.append(el("p", t[kind + "_" + row.status] + " · " + this.formatTime(row.ended)));
    const source = hazardData(this.data, kind).sources.find(s => s.key === row.source);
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
  sourceName(id, omitMissingRoom = false) {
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
    card.append(el("strong",`${t.explicitTest} · ${row.target.replace(/^mobile_app_/,"")}`),el("p",t['delivery_'+row.status] || t.guide_unknown),el("small",this.formatTime(row.started)));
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
    form.addEventListener("click",event=>{if(event.target?.closest?.('.request-confirmation,.link-confirmation'))return;setTimeout(()=>capture(event),0);});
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
    const t=this.t;parent.append(el("p",t.matterHelpIntro,"notice"));
    const steps=el("ol",undefined,"incident-flow");for(let i=1;i<=6;i++) steps.append(el("li",t['matterStep'+i]));parent.append(steps,el("p",t.matterTransportNote),el("p",t.matterRouteLimits));
    for(const [url,label] of [[t.matterSetupUrl,t.matterSetupLink],[t.threadSetupUrl,t.threadSetupLink]]) {const link=el("a",label);link.href=url;link.target="_blank";link.rel="noopener noreferrer";parent.append(link,el("br"));}
    parent.append(button(t.choose,()=>this.choose()),button(t.groups,()=>this.go("groups")),button(t.catalog,()=>this.go("catalog")));
    if(this.data.matter_error) parent.append(el("p",t[this.data.matter_error] || t.error,"notice warning-text"));
  }
  filterField(parent, label, key, value, choices, change) {
    const wrapper=el("label",label), field=el(choices ? "select" : "input");
    field.dataset.sticky=key; field.name=key;
    if(choices) for(const [id,name] of [["",this.t.allFilters],...choices]) { const option=el("option",name); option.value=id; option.selected=id===value; field.append(option); }
    else { field.type="search"; field.value=value; }
    field.addEventListener(choices ? "change" : "input",()=>change(field.value)); wrapper.append(field); parent.append(wrapper); return field;
  }
  renderDevices(parent) {
    const t=this.t, data=this.data, f=this.deviceFilters;
    if (data.result.smoke !== "SMOKE_REPORTED" && data.sources.length && (data.result.smoke !== "NO_SMOKE_REPORTED" || data.result.availability !== "COMPLETE")) {
      const status=el("section",undefined,"notice filter-alarm");
      status.append(this.badge(data.result),el("p",t[data.result.availability])); parent.append(status);
    }
    const other = otherSources(data);
    if (!data.sources.length && !other.length) { parent.append(el("p", t.empty, "notice")); return; }
    const bar=el("div",undefined,"filter-bar device-filters"), results=el("section",undefined,"filtered-devices");
    const count = el("p", "", "collection-count"); count.setAttribute("role", "status");
    const {total, usable} = this.detectorReadings(data);
    const readingSummary = el("p", t.readingCount.replace("{total}",total).replace("{usable}",usable), "detector-reading-summary");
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
        open:() => this.openDialog({kind:"room", id:s.area_id || null}), key:s.kind + "-" + s.key}))];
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
    const draw=()=> { results.replaceChildren(); const term = f.name.trim().toLocaleLowerCase(); const rows=f.kind && f.kind !== "smoke" ? [] : data.sources.filter(s=>{
      const h=s.capability?.details?.maintenance, attention=h?.end_of_service===true || h?.fault===true || h?.battery_low===true || h?.battery_percent!=null && h.battery_percent<=20;
      return (!term || [s.name, s.area_name].some(label => label?.toLocaleLowerCase().includes(term))) && (!f.room || (s.area_id || "none")===f.room) && (!f.group || s.groups.includes(f.group)) && (!f.provider || (s.capability?.origin === "zigbee2mqtt" ? "mqtt" : s.capability?.origin || "unknown_origin")===f.provider) && (!f.status || (f.status==="unusable" ? ["UNREACHABLE","MISSING"].includes(s.status) : s.status===f.status)) && (!f.maintenance || (f.maintenance==="attention" ? attention : h?.fault==null && h?.battery_low==null && h?.battery_percent==null));
    });
      const filtered = other.filter(s => {
        if ((f.kind && f.kind !== s.kind) || (f.group && !s.groups?.includes(f.group)) || f.maintenance) return false;
        const status = {on:s.kind + "_on", off:s.kind + "_off", unavailable:"unusable", unknown:"UNKNOWN"}[s.state];
        return (!term || [s.name, s.area].some(label => label?.toLocaleLowerCase().includes(term)))
          && (!f.room || (s.area_id || "none") === f.room)
          && (!f.provider || (s.provider || "unknown_origin") === f.provider)
          && (!f.status || status === f.status);
      });
      const shown = new Set([...rows.map(s => s.device_id || s.entity_id), ...filtered.map(s => s.device_id || s.key)]).size;
      count.textContent = t.detectorMatches.replace("{shown}", shown).replace("{total}", total);
      if (rows.length || filtered.length) this.sourceList(results, rows, filtered);
      else {
        const empty = el("div", undefined, "notice");
        empty.append(el("p", t.noFilterResults), button(t.clearFilters, clearFilters));
        results.append(empty);
      }
    };
    const field=(label,key,choices)=>this.filterField(bar,label,`device-${key}`,f[key],choices,value=>{ f[key]=value; draw(); });
    const rooms = new Map(data.rooms.map(r => [r.id || "none", r.name || t.noRoom]));
    for (const s of other) rooms.set(s.area_id || "none", s.area || t.noRoom);
    // Offer only the detector types this home has, so a water sensor never sits under a smoke choice.
    const smokeChoice = data.sources.length ? [["smoke",t.smokeKind]] : [];
    field(t.detectorKind,"kind",[...smokeChoice,...Object.keys(hazardKeys).filter(k => hazardData(data,k)?.sources.length).map(k => [k,t[k+"Title"]])]);
    field(t.findDetector,"name");
    field(t.room,"room",[...rooms]);
    field(t.groups,"group",[...data.groups, ...(data.hazard_groups || [])].map(g=>[g.id,g.name]));
    const providers = new Map([["mqtt", t.zigbee2mqtt], ["zha", t.zha], ["matter", t.matter], ["zwave_js", t.zwave_js]]);
    if (data.sources.some(s => s.capability?.origin === "alarmmesh")) providers.set("alarmmesh", t.alarmmesh);
    for (const {provider} of other) {
      if (provider && !providers.has(provider)) providers.set(provider, t[provider] || provider);
    }
    providers.set("unknown_origin", t.unknown_origin);
    field(t.provider,"provider",[...providers]);
    field(t.state,"status",[...(data.sources.length ? [["SMOKE_REPORTED",t.SMOKE_REPORTED]] : []),...Object.keys(hazardKeys).filter(k => hazardData(data, k)?.sources.length).flatMap(k => ["on","off"].map(v => [k + "_" + v,t[k + "_" + v]])),["unusable",t.unavailable],["UNKNOWN",t.UNKNOWN]]); field(t.maintenance,"maintenance",[["attention",t.attention],["unknown",t.missingInformation]]);
    const filters = el("details", undefined, "more-filters");
    filters.open = Object.entries(f).some(([key, value]) => key !== "name" && key !== "kind" && value);
    filters.append(el("summary", t.moreFilters));
    for (const field of [...bar.children].slice(2)) filters.append(field);
    filters.append(button(t.clearFilters, clearFilters));
    bar.append(filters); parent.append(bar,count,results); draw();
  }
  sirenOrigins(record) {
    return record.origins.map(id => {
      const kind = this.data.heat?.sources.some(s => s.key === id) ? this.t.heatTitle
        : this.data.sources.some(s => s.entity_id === id) ? this.t.smokeSource : "";
      return [kind, this.sourceName(id, true)].filter(Boolean).join(" · ");
    }).join(", ");
  }
  sounderStatus(target) {
    const reason = target.status === "not_stopped" && target.stop_reason;
    const status = (reason && this.t["activity_result_" + reason]) || this.t[target.status] || this.t.guide_unknown;
    return target.stop_feedback ? status + " · " + this.t["activity_result_" + target.stop_feedback] : status;
  }
  renderSounderHistory(parent) {
    const t = this.t, history = this.data.activity;
    if (!history) return;
    const events = history.events.map(row => this.activityEvent(row)).filter(event =>
      (!event.hazard && ["source", "startup_smoke", "sounder_command", "sounder_feedback"].includes(event.kind)) ||
      (event.kind === "sounder" && ["failed", "outcome_unknown", "already_active", "stop_failed"].includes(event.result))
    ).sort((a, b) => Date.parse(b.observed_at) - Date.parse(a.observed_at));
    if (!this.data.sources.length && !events.length) return;
    const box = el("details", undefined, "notice sounder-history");
    box.append(el("summary", t.traceTitle), el("p", t.traceHelp));
    if (history.incomplete) box.append(el("p", t.activityIncomplete, "warning-text"));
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
    const draw = () => {
      summary.replaceChildren(); list.replaceChildren();
      const cutoff = Date.parse(since.value), counts = new Map();
      for (const event of events) {
        if (Date.parse(event.observed_at) < cutoff) continue;
        const item = el("li"), time = el("time", clock.format(new Date(event.observed_at)));
        time.title = event.observed_at;
        time.setAttribute("datetime", event.observed_at);
        const message = event.kind === "startup_smoke" ? t.activity_startup_smoke : this.activityResult(event);
        item.append(time, el("p", this.sourceName(event.source) + " · " + message));
        if (event.kind === "sounder_feedback" && starts.has(event.correlation)) {
          item.append(el("small", t.traceStartTime + " · " + clock.format(new Date(starts.get(event.correlation)))));
        }
        if (event.origins?.length) item.append(el("small", t.recordedOrigins + " · " + this.sirenOrigins(event)));
        if (event.kind === "sounder_command" && event.result === "start_requested") counts.set(event.source, (counts.get(event.source) || 0) + 1);
        list.append(item);
      }
      for (const [id, count] of counts) summary.append(el("li", this.sourceName(id) + " · " + t.traceStarts + " " + count));
      if (!counts.size) summary.append(el("li", t.traceNoStarts));
    };
    since.addEventListener("change", () => { this.traceSince = since.value; draw(); });
    box.append(label, summary, list); parent.append(box); draw();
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
          for (const event of valve.events) rows.push({...base, ...event, target:valve.binding.target});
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
    const hazardRows = this.hazardActivity();
    const history = recorded || (hazardRows.length ? {events:[]} : null);
    const tools = el("div", undefined, "activity-tools");
    const limits = el("details", undefined, "activity-limits");
    limits.append(el("summary", t.aboutInformation), el("p", t.activityLimit));
    parent.append(el("p",t.activitySummary,"section-note"), tools);
    if(!history) {parent.append(el("p",t.guide_unknown),limits);return;}
    if(history.incomplete) parent.append(el("p",t.activityIncomplete,"notice warning-text"));
    const technical = el("div", undefined, "activity-technical");
    this.renderSounderHistory(technical);
    const events = this.mergeActivity(history.events.map(row => this.activityEvent(row)), hazardRows);
    const incidents = this.incidentButton();
    (parent.querySelector(".collection-title") || tools).append(incidents);
    if(!events.length) {parent.append(el("p",t.activityEmpty,"notice"),technical,limits);return;}
    const bar=el("div",undefined,"filter-bar activity-filters"), list=el("div",undefined,"activity-list");
    const timeZone = this._hass.config?.time_zone;
    const dateFormat = new Intl.DateTimeFormat(this._hass.language, {dateStyle:"long", timeZone});
    const clockFormat = new Intl.DateTimeFormat(this._hass.language, {timeStyle:"medium", timeZone});
    const count = el("p", "", "collection-count"); count.setAttribute("role", "status");
    const groups = new Map([...this.data.groups, ...(this.data.hazard_groups || [])].map(g => [g.id,g.name]));
    const draw = () => {
      list.replaceChildren();
      const rows = events.filter(row => (!f.source || row.source === f.source) &&
        (!f.group || row.groups.includes(f.group)) && (!f.kind || row.kind === f.kind) &&
        (!f.result || row.result === f.result) && (!f.category || row.category === f.category));
      count.textContent = t.logMatches.replace("{shown}", rows.length).replace("{total}", events.length);
      if (!rows.length) list.append(el("p", t.noFilterResults), button(t.clearFilters, clearFilters));
      const symbols = {alarm:"bell-outline", maintenance:"wrench-outline", selftest:"check-circle-outline", configuration:"cog-outline"};
      let lastDay;
      for (const row of rows) {
        const date = new Date(row.observed_at);
        const valid = row.observed_at && Number.isFinite(date.getTime());
        const day = valid ? dateFormat.format(date) : t.guide_unknown;
        if (day !== lastDay) list.append(el("h2", day, "activity-day"));
        lastDay = day;
        const item = button("", row.incident ? () => { this.linkedIncident = row.incident; this.go("incidents"); }
          : () => this.openDialog({kind:"activity", event:row}), "button activity-row");
        if (row.hazard) item.dataset.hazard = row.hazard;
        const stamp = el("time", valid ? clockFormat.format(date) : t.guide_unknown);
        if (valid) stamp.dateTime = date.toISOString();
        stamp.setAttribute("aria-label", [t.observedAt, day, stamp.textContent].join(" · "));
        const copy = el("span", undefined, "event-copy");
        copy.append(el("strong", (this.activityKind(row.kind) || row.kind) + " · " + this.activityResult(row)));
        const location = row.hazard ? [...new Set([row.name, row.area, row.target].filter(Boolean))].join(" · ") || this.sourceName(row.source)
          : row.source ? this.sourceName(row.source) : row.groups.map(id => groups.get(id) || id).join(", ");
        if (location) copy.append(el("small", location));
        if (row.kind.startsWith("sounder_") && row.origins?.length)
          copy.append(el("small", this.sirenOrigins(row)));
        item.append(icon(row.hazard ? hazardIcons[row.hazard] : symbols[row.category] || "history"), copy, stamp, icon("chevron-right"));
        list.append(item);
      }
    };
    const unique=key=>[...new Set(events.flatMap(r=>key==="group" ? r.groups : r[key]).filter(Boolean))];
    const field=(label,key,choices)=>this.filterField(bar,label,`activity-${key}`,f[key],choices,value=>{f[key]=value;draw();});
    field(t.detector,"source",unique("source").map(id=>[id,this.sourceName(id)])); field(t.groups,"group",unique("group").map(id=>[id,groups.get(id) || id])); field(t.activityKind,"kind",unique("kind").map(id=>[id,this.activityKind(id) || id])); field(t.activityResultLabel,"result",unique("result").map(id=>[id,this.activityResult({kind:"",result:id})]));
    this.filterField(tools,t.activityCategory,"activity-category",f.category,unique("category").map(id=>[id,t['category_'+id] || id]),value=>{f.category=value;draw();});
    const clearFilters = () => {
      for (const key of Object.keys(f)) f[key]="";
      this.render(); this.shadowRoot.querySelector('[name="activity-category"]')?.focus();
    };
    bar.append(button(t.clearFilters, clearFilters));
    const filters = el("details", undefined, "more-filters");
    filters.open = Object.entries(f).some(([key,value]) => key !== "category" && value);
    filters.append(el("summary", t.moreFilters), bar);
    tools.append(filters); parent.append(count, list, technical, limits); draw();
  }
  activityResult(row) { const t=this.t; return t['activity_result_'+row.result] || (row.kind==="selftest" ? t['test_'+row.result] : t['delivery_'+row.result]) || t['test_'+row.result] || t[row.result] || t.guide_unknown; }
  activityDetail(parent,row) {
    const t=this.t; parent.append(el("h2",this.activityKind(row.kind) || t.activity),el("p",this.activityResult(row)));
    if (row.kind.startsWith("sounder_") && row.origins?.length)
      parent.append(el("p", t.recordedOrigins + " · " + this.sirenOrigins(row)));
    const groups = [...this.data.groups,...(this.data.hazard_groups || [])];
    const date = new Date(row.observed_at);
    const observed = row.observed_at && Number.isFinite(date.getTime()) ? date.toLocaleString(this._hass.language, {timeZone:this._hass.config?.time_zone}) : t.guide_unknown;
    const props=el("dl"); for(const [label,value] of [[t.observedAt,observed],[t.detector,row.source ? this.sourceName(row.source) : t.guide_unknown],[t.groups,row.groups.map(id=>groups.find(g=>g.id===id)?.name || id).join(", ") || t.noGroups],[t.target,row.target || t.guide_unknown],[t.requestContext,row.correlation || t.guide_unknown]]) props.append(el("dt",label),el("dd",value)); parent.append(props,el("p",t.activityLimit));
    if(this.data.sources.some(s=>s.entity_id===row.source)) parent.append(button(t.inspectDetector,()=>this.openDialog({kind:"source",id:row.source})));
    for(const group of this.data.groups.filter(g=>row.groups.includes(g.id))) parent.append(button(group.name,()=>this.openDialog({kind:"group",id:group.id})));
    if(row.category==="alarm") parent.append(button(t.viewIncidents,()=>this.go("incidents")));
    if(row.kind==="phone_observation")this.phoneEvidenceList(parent,row.target);
    if(row.kind==="notification") parent.append(el("p",row.category==="configuration" ? t.explicitTest : t.phoneRequest),el("p",t.phoneDeliveryUnconfirmed),button(t.configureNotifications,()=>this.openDialog({kind:"settings"})));
  }
  renderReminders(parent) {
    const t=this.t, data=this.data.reminders, section=el("section",undefined,"notice reminder-list"); section.append(el("h2",t.reminders),el("p",t.reminderNote));
    if(data.error) section.append(el("p",t[data.error] || t.error,"warning-text"));
    if(!data.items.length) section.append(el("p",t.reminderEmpty));
    for(const item of data.items) {const row=el("section");row.append(el("h3",this.sourceName(item.source)),el("p",`${t[item.enabled ? 'enabled':'disabled']} · ${item.date} · ${t['reminder_'+item.status] || t.guide_unknown}`));if(item.attention) row.append(el("p",t[item.attention],"warning-text"));row.append(button(t.configureReminder,()=>this.openDialog({kind:"reminder",id:item.source})));section.append(row);}
    for(const source of this.data.sources.filter(s=>!data.items.some(r=>r.source===s.entity_id))) section.append(button(`${t.configureReminder}: ${source.name}`,()=>this.openDialog({kind:"reminder",id:source.entity_id})));
    parent.append(section);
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
