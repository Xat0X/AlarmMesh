import { normalSearch as searchable, searchTerms, hazardKeys, hazardIcons, kindIcons, worstState, hazardData, el, icon, button } from "./ui.js?v=0.2.0-beta.23";
import { TEXT } from "./translations.js?v=0.2.0-beta.23";

Object.assign(TEXT.nl, {
  groupSearch: "Zoek groep", groupAllKinds: "Alle soorten",
  groupCanStart: "Mag acties starten", groupStartersShort: "Starten",
  groupNoResults: "Geen groepen gevonden", groupReset: "Filters wissen", groupCount: "{shown} van {total} groepen",
  groupFirst: "Kies een alarmsoort en koppel melders aan telefoons. Sirenes, kranen en andere acties blijven uit tot je ze zelf instelt.",
  groupStarters: "Alarm van", groupEffects: "Acties", groupSirens: "Sirenes", groupValve:"Kraan",
  groupMain: "Naam", groupFlow: "Onderdelen van deze groep", groupActionsBy: "Wie start?",
  groupActionCount: "Starters · {count} van {total}", groupActionsNone: "Geen starters voor acties",
  groupExpand: "Toon volledige route", groupCollapse: "Verberg details", groupRoute: "Route",
  groupShared: "Gedeeld", groupClose: "Kraan sluiten", groupReviewNeeded: "Controle nodig",
  groupRemovedMember: "Na bewaren buiten deze groep", groupDuplicateTarget: "Kies per melder en per doel één bediening. Verwijder eerst een oude toewijzing.",
  groupMemberOnly: "Geen groepsacties", groupSmokeScope: "Alle rookmelders melden rook. Kies apart wie de sirenes en extra acties van deze groep mag starten.",
  groupSelectVisible: "Kies getoonde ({count})", groupClearVisible: "Wis getoonde ({count})", groupEmptyChoice: "Kies eerst een melder.",
  groupStopManual: "Geen automatische stop", groupStopAuto: "Automatische stop na herstel mogelijk",
  groupActionOrigins: "Starters voor groepsacties", groupFindSiren: "Zoek sirene",
  groupSearchMember: "Zoek melder", groupNotify: "Telefoons in deze groep",
  groupNoTargets: "Geen geschikte sirenes bij de gekozen melders. Kies een ondersteunde melder of voeg een geschikte hittemelder toe.",
  groupNoScripts: "Er zijn geen scripts beschikbaar in Home Assistant.", groupDelete: "Groep verwijderen",
  groupStart: "Bij alarm", groupEnd: "Bij herstel", groupMore: "Meer tonen",
  groupAlertType: "Alarmsoort", groupChanged: "Het doel is gewijzigd of niet beschikbaar. Ga terug en controleer de keuze.",
});
Object.assign(TEXT.en, {
  groupSearch: "Find group", groupAllKinds: "All types",
  groupCanStart: "Can trigger actions", groupStartersShort: "Can start",
  groupNoResults: "No groups found", groupReset: "Clear filters", groupCount: "{shown} of {total} groups",
  groupFirst: "Choose an alarm type and connect detectors to phones. Sirens, valves and other actions stay off until you set them up.",
  groupStarters: "Alarm from", groupEffects: "Actions", groupSirens: "Sirens", groupValve:"Valve",
  groupMain: "Name", groupFlow: "Sections in this group", groupActionsBy: "Who starts?",
  groupActionCount: "May trigger · {count} of {total}", groupActionsNone: "No action starters",
  groupExpand: "Show full route", groupCollapse: "Hide details", groupRoute: "Route",
  groupShared: "Shared", groupClose: "Close valve", groupReviewNeeded: "Check needed",
  groupRemovedMember: "Outside this group after saving", groupDuplicateTarget: "Choose one control per detector and target. Remove any old assignment first.",
  groupMemberOnly: "No group actions", groupSmokeScope: "All smoke detectors report smoke. Choose separately which can trigger this group’s sirens and extra actions.",
  groupSelectVisible: "Select shown ({count})", groupClearVisible: "Clear shown ({count})", groupEmptyChoice: "Choose a detector first.",
  groupStopManual: "No automatic stop", groupStopAuto: "Automatic stop possible after recovery",
  groupActionOrigins: "Group action starters", groupFindSiren: "Find a siren",
  groupSearchMember: "Find a detector", groupNotify: "Phones in this group",
  groupNoTargets: "No suitable sirens among the selected detectors. Choose a supported detector or add a compatible heat detector.",
  groupNoScripts: "No scripts available in Home Assistant.", groupDelete: "Delete group",
  groupStart: "On alarm", groupEnd: "On recovery", groupMore: "Show more",
  groupAlertType: "Alarm type", groupChanged: "The target has changed or is unavailable. Go back and review the selection.",
});


const sameTarget = (a, b) => a.target === b.target && a.identity === b.identity &&
  a.profile === b.profile && a.source === b.source;

export const withGroups = Base => class extends Base {
  renderGroups(main, collectionTitle) {
    const t = this.t, data = this.data;
    const kinds = Object.keys(hazardKeys).filter(kind => hazardData(data, kind)?.sources.length);
    if (data.sources.length) kinds.unshift("smoke");
    const groups = [...data.groups, ...(data.hazard_groups || [])];
    if(!this.hasLiveAlarm(data) && (data.valve_choices?.length || data.valve_diagnostics?.length || groups.some(g=>g.valves?.length)) && kinds.length){
      const water=button(this._hass.language?.startsWith("nl")?"Waterkranen":"Water valves",()=>
        this.openDialog({kind:"homeCheck",review:{mode:"valves"}}),"button review-button");
      water.prepend(icon("water-pump"));water.dataset.sticky="water-status";
      collectionTitle.append(water);
    }
    if (!kinds.length && !groups.length) return;
    if (kinds.length) {
      const create = el("div", undefined, "group-choices");
      for (const kind of kinds) {
        const label = kind === "smoke" ? t.newSmokeGroup : t[kind + "NewGroup"];
        const choose = button(kinds.length === 1 && kind === "smoke" ? t.newGroup : label, () => {
          this.openDialog(kind === "smoke" ? {kind:"edit", group:null} : {kind:"hazardRouting", mode:"group", hazard:kind});
        }, kinds.length === 1 ? "button primary" : "button");
        choose.prepend(icon(kinds.length === 1 ? "plus" : kindIcons[kind]));
        choose.dataset.sticky = "group-new-" + kind;
        create.append(choose);
      }
      if (kinds.length > 1) {
        const chooser = el("details", undefined, "group-create");
        chooser.open = !groups.length;
        const summary = el("summary", t.newGroup);
        summary.prepend(icon("plus"));
        summary.dataset.sticky = "group-create";
        chooser.append(summary, create); collectionTitle.append(chooser);
      } else collectionTitle.append(create);
    }
    if (!groups.length) {
      const intro = el("section", undefined, "group-first");
      intro.append(el("h2", t.noGroups), el("p", t.groupFirst));
      main.append(intro);
    }
    const settings = data.automation?.settings;
    const smokePhones = settings?.enabled ? settings.recipients.filter(r => r.enabled).map(r => r.service) : [];
    const cards = el("div", undefined, "cards group-cards");
    const actions = new Map(), rows = [];
    const mobileNames = new Map((data.automation?.recipients || []).map(p => [p.service, p.name]));
    const allSounders = new Map(this.sounderSources().map(s => [s.entity_id,s]));
    // Live updates replace the overview. Preserve only rows open in this exact view.
    const expanded = new Set([...this.shadowRoot.querySelectorAll('.group-expand[aria-expanded="true"]')]
      .map(toggle => toggle.dataset.sticky));
    const allowPractice = !this.hasLiveAlarm(data);
    for (const group of groups) {
      const kind = group.kind || "smoke", smoke = kind === "smoke";
      const sources = smoke ? data.sources : hazardData(data,kind)?.sources || [];
      const idOf = source => smoke ? source.entity_id : source.key;
      const chosen = new Set(group.members), origins = new Set(group.origins || group.members);
      const members = sources.filter(s => chosen.has(idOf(s))).map(s => ({...s, kind}));
      const missing = group.members.length - members.length;
      const card = el("section", undefined, "card group-card " + (smoke ? "smoke-group" : "hazard-group"));
      card.dataset.kind = kind;
      const states = members.map(s => this.sourceState(s));
      if (smoke && group.result) states.push(this.sourceState(group.result));
      if (missing > 0) states.push("fault");
      const state = card.dataset.state = states.length ? worstState(states) : "unknown";
      const edit = section => this.openDialog(smoke ? {kind:"edit", group, section} :
        {kind:"hazardRouting", mode:"group", hazard:kind, group, section});
      const header = el("div", undefined, "group-head");
      const title = el("div", undefined, "group-title");
      const type = el("span", smoke ? t.smokeKind : t[kind + "Title"], "group-kind");
      const meta = el("div", undefined, "group-meta");
      meta.append(type, this.stateChip(state));
      if (data.followup?.groups.includes(group.id)) meta.append(el("small", t.reviewManual, "review-tag"));
      title.append(el("h3", group.name), meta);
      const open = button("", () => edit(), "button group-open");
      open.setAttribute("aria-label", t.edit + " · " + group.name);
      open.title = t.edit;
      open.append(icon("pencil-outline"),el("span", t.edit));
      open.dataset.sticky = "group-edit-" + group.id;
      const tools = el("div", undefined, "group-card-actions");
      tools.append(open);
      const toggle = button("", () => setExpanded(!card.hasAttribute("data-expanded")), "group-expand");
      toggle.dataset.sticky = "group-expand-" + kind + "-" + group.id;
      toggle.append(el("span", t.groupRoute),icon("chevron-down"));
      header.append(icon(kindIcons[kind]), title, tools, toggle);
      card.append(header);
      if (missing > 0) card.append(el("p", missing + " · " + (smoke ? t.stale : t.routingUnselected), "warning-text"));
      const lists = el("div", undefined, "group-lists");
      const labels = members.map(s => ({name:s.name || idOf(s), note:s.area_name || s.area,
        state:this.sourceState(s), label:s.identity_changed ? t.source_identity_changed : smoke ? t[s.status] : t[kind + "_" + s.state],
        excluded:smoke && !origins.has(idOf(s))}));
      const detectors = this.groupMembers(group.name, labels, () => edit("members"), "group-members-" + group.id);
      const phones = (smoke ? smokePhones : group.phones).map(id => ({
        name:this.routingPhoneName(id), missing:!mobileNames.has(id),
      }));
      const phoneNote = smoke ? !settings ? t.guide_unknown : settings.enabled ? t.sharedSmokePhonesNote : t.smokePhonesOff : null;
      lists.append(detectors, this.groupPhones(group.name, phones, phoneNote, smoke ? () => this.openDialog({kind:"settings"}) :
        () => edit("phones"), "group-phones-" + group.id, !smoke || Boolean(settings)));
      if (!actions.has(kind)) actions.set(kind, this.groupAction(kind));
      const action = actions.get(kind);
      if (action || smoke) {
        const effects = el("section", undefined, "group-list group-effects");
        effects.dataset.list = "outputs";
        lists.classList.add("with-outputs");
        if (smoke) {
          this.smokeGroupEffects(effects, group, allSounders, edit);
        } else {
          const targets = (group[action.field] || []).map(binding => {
            const choice = action.choices.find(c => sameTarget(c.binding,binding));
            return {short:choice?.short, name:choice?.name || binding.target + " · " + t.unavailable, stale:!choice};
          });
          effects.classList.add("group-card-actions");
          effects.append(this.groupEffect(action.title, targets, kind === "heat" ? "bullhorn-outline" : "water-pump",
            () => edit("outputs"), "group-outputs-" + group.id, group.name, kind === "heat" ? t.groupSirens : t.groupClose));
        }
        lists.append(effects);
      }
      card.append(lists);
      const footer = el("div", undefined, "group-card-actions group-footer");
      if (smoke) {
        const starter = button(t.groupActionCount.replace("{count}",origins.size).replace("{total}",chosen.size),
          () => edit("origins"), "group-starters");
        starter.dataset.sticky = "group-origins-" + group.id;
        starter.setAttribute("aria-label", t.incidentSources + " · " + starter.textContent + " · " + group.name);
        starter.append(icon("chevron-right"));
        footer.append(starter);
        const details = button(t.groupDetails, () => this.openDialog({kind:"group", id:group.id}), "button group-extra");
        details.dataset.sticky = "group-details-" + group.id;
        details.setAttribute("aria-label", t.groupDetails + " · " + group.name);
        details.prepend(icon("information-outline")); footer.append(details);
      }
      if (allowPractice && members.length) {
        const practice = button(t.silentDrill, () => this.openDialog(members.length > 1
          ? {kind:"drill", groupId:group.id, ...(smoke && {smoke:true})}
          : smoke ? {kind:"route", id:members[0].entity_id} : {kind:"coDrill", hazard:kind, id:members[0].key}));
        practice.setAttribute("aria-label", t.silentDrill + " · " + group.name);
        practice.dataset.sticky = "practice-" + group.id;
        practice.replaceChildren(icon("map-marker-path"),el("span",t.silentDrill));
        practice.title = t.silentDrill;
        footer.append(practice);
      }
      const remove=button(t.groupDelete,()=>this.openDialog({
        kind:"delete",group,hazard:smoke?null:kind,revision:smoke?data.revision:data.routing_revision
      }), "button remove-group");
      remove.dataset.sticky="remove-group-"+kind+"-"+group.id;
      remove.setAttribute("aria-label",t.groupDelete+" · "+group.name);
      remove.title=t.groupDelete;
      remove.replaceChildren(icon("trash-can-outline"),el("span",t.groupDelete));
      footer.append(remove);
      card.append(footer);
      this.reviewSetting(card,group);
      const extras = [...card.querySelectorAll(".group-extra")];
      extras.forEach((part,index) => {part.id = "route-" + rows.length + "-" + index;});
      toggle.setAttribute("aria-controls",extras.map(part => part.id).join(" "));
      const setExpanded = value => {
        card.toggleAttribute("data-expanded",value);
        toggle.setAttribute("aria-expanded",String(value));
        toggle.title = value ? t.groupCollapse : t.groupExpand;
        toggle.setAttribute("aria-label",toggle.title + " · " + group.name);
        for (const part of extras) part.hidden = !value;
      };
      setExpanded(expanded.has(toggle.dataset.sticky));
      const body = el("div", undefined, "group-body");
      body.append(...card.children); card.append(body);
      cards.append(card);
      rows.push({card, kind, text:searchable([group.name, type.textContent, ...labels.flatMap(r => [r.name,r.note]),
        ...phones.map(p => p.name), lists.querySelector(".group-effects")?.textContent].join(" "))});
    }
    if (groups.length > 1) this.groupFilters(main, rows);
    main.append(cards);
    if (settings && data.sources.length && !data.groups.length) {
      const shared = button(t.smokePhoneSettings, () => this.openDialog({kind:"settings"}), "shared-phones-link");
      shared.prepend(icon("cellphone")); shared.append(icon("chevron-right"));
      shared.dataset.sticky = "shared-smoke-phones";
      cards.after(shared);
    }
  }
  groupFilters(main, rows) {
    const t = this.t;
    const tools = el("div", undefined, "group-filter");
    const input = el("input");
    input.type = "search"; input.placeholder = t.groupSearch;
    input.setAttribute("aria-label", t.groupSearch); input.dataset.sticky = "group-search";
    const kinds = new Set(rows.map(r => r.kind));
    const select = el("select");
    select.setAttribute("aria-label", t.groupAlertType); select.dataset.sticky = "group-filter";
    for (const kind of ["", ...kinds]) {
      const option = el("option", kind ? (kind === "smoke" ? t.smokeKind : t[kind + "Title"]) : t.groupAllKinds);
      option.value = kind; select.append(option);
    }
    const current = this.groupQuery;
    if (current && current.user === this._hass?.user?.id && current.entry === this.data.entry_id) {
      input.value = current.search;
      select.querySelectorAll("option").forEach(option => { option.selected = option.value === (kinds.has(current.kind) ? current.kind : ""); });
    }
    const count = el("span"); count.setAttribute("role", "status");
    const reset = button(t.clearFilters, () => {
      input.value = ""; select.options[0].selected = true; update(); input.focus();
    }, "button group-reset");
    reset.prepend(icon("close"));
    reset.dataset.sticky = "group-reset";
    const update = () => {
      const words = searchable(input.value).split(/\s+/);
      let shown = 0;
      for (const {kind, text, card} of rows) {
        card.hidden = Boolean(select.value && kind !== select.value) || !words.every(word => text.includes(word));
        if (!card.hidden) shown++;
      }
      count.textContent = shown ? t.groupCount.replace("{shown}", shown).replace("{total}", rows.length) : t.groupNoResults;
      count.hidden = reset.hidden = !input.value && !select.value;
      this.groupQuery = {user:this._hass?.user?.id, entry:this.data.entry_id, search:input.value, kind:select.value};
    };
    input.addEventListener("input", update);
    select.addEventListener("change", update);
    const search = el("label", undefined, "search-label");
    search.append(icon("magnify"),input);
    tools.append(search);
    if (kinds.size > 1) tools.append(select);
    tools.append(count,reset); update();
    const title = main.querySelector(".collection-title");
    if (title) title.after(tools);
    else main.append(tools);
  }
  smokeGroupEffects(parent, group, sounders, edit) {
    const t = this.t, enabled = group.linking?.enabled;
    const sirens = enabled ? group.linking.bindings.map(binding => {
      const source = sounders.get(binding.source);
      const valid = source?.capability?.status === "linkable" && source.capability.controls.some(c => sameTarget(c,binding));
      const short = source?.name || binding.source;
      return {short,name:short + " · " + (valid ? binding.target : t.unavailable),stale:!valid};
    }) : [];
    if (enabled && group.linking_status === "review_needed") sirens.unshift({name:t.review_needed,stale:true});
    parent.append(this.groupEffect(t.linkedSirens, sirens, "bullhorn-outline",
      () => edit("linking"), "group-linking-" + group.id, group.name, t.groupSirens));
    const scripts = [];
    if (group.actions?.enabled) for (const phase of ["start","recovery"]) {
      for (const action of group.actions[phase]) {
        const script = this.data.automation?.scripts?.find(s => s.entity_id === action.entity_id && s.identity === action.identity);
        const name = (phase === "start" ? t.groupStart : t.groupEnd) + " · " + (script?.name || action.entity_id + " · " + t.unavailable);
        scripts.push({name,short:name,stale:!script});
      }
    }
    parent.append(this.groupEffect(t.incidentActions, scripts, "lightning-bolt-outline",
      () => edit("scripts"), "group-scripts-" + group.id, group.name, t.groupEffects));
  }
  groupEffect(title, targets, symbol, edit, sticky, groupName, shortTitle) {
    const t = this.t, active = targets.length > 0;
    const status = active ? targets.map(target => target.name).join(", ") : t.actionOff;
    const stale = targets.some(target => target.stale);
    const link = button("", edit, "group-effect");
    const copy = el("span");
    const short = el("span",undefined,"group-glance");
    const preview = !active ? t.actionOff : stale ? t.groupReviewNeeded :
      targets.length > 1 ? t.enabled + " · " + targets.length : targets[0].short;
    short.append(el("strong", shortTitle),el("span",preview));
    const full = el("span",undefined,"group-extra");
    full.append(el("strong",title),el("span",status));
    copy.append(short,full);
    link.append(icon(symbol), copy, icon("chevron-right"));
    link.dataset.sticky = sticky;
    link.dataset.enabled = String(active);
    if (stale) link.dataset.stale = "true";
    link.setAttribute("aria-label", [title, status, this.t.changeShort, groupName].join(" · "));
    return link;
  }
  groupList(kind, title, count, editLabel, groupName, edit, sticky) {
    const box = el("section", undefined, "group-list");
    box.dataset.list = kind;
    const head = el("div", undefined, "group-list-head");
    const heading = el("h4", title);
    heading.prepend(icon(kind === "detectors" ? "alarm-light-outline" : "cellphone"));
    heading.append(el("span", String(count), "group-list-count"));
    const change = button("", edit, "group-edit-link");
    change.append(icon("pencil-outline"), el("span",this.t.changeShort));
    change.setAttribute("aria-label", editLabel + " · " + groupName);
    change.dataset.sticky = sticky;
    head.append(heading, change);
    box.append(head);
    return box;
  }
  groupRows(box, rows, renderRow, note, preview = rows) {
    // The full names, rooms and restrictions are always available on expansion.
    const list = el("ul",undefined,"group-extra");
    const overview = el("p",undefined,"group-glance");
    const names = [];
    for (const row of rows) list.append(renderRow(row));
    for (const row of preview.slice(0,2)) {
      const label = row.name.length > 22 ? row.note || row.name : row.name;
      if (names.length && [...names,label].join(", ").length > 32) break;
      names.push(label);
    }
    if (note) overview.append(el("span",note));
    if (names.length) overview.append(el("span",names.join(", ") + (names.length < preview.length ? " +" + (preview.length - names.length) : "")));
    if (overview.children.length) box.append(overview);
    box.append(list);
  }
  groupMembers(groupName, rows, edit, sticky) {
    const t = this.t;
    const box = this.groupList("detectors", t.groupDetectors, rows.length, t.editDetectors, groupName, edit, sticky);
    if (!rows.length) { box.append(el("p", t.noGroupDetectors, "group-list-empty")); return box; }
    // Place an active alarm or a fault ahead of any collapsed rows.
    rows.sort((a,b) => Number(a.state === "ok") - Number(b.state === "ok") || Number(b.state === "alarm") - Number(a.state === "alarm"));
    const starters = rows.filter(row => !row.excluded);
    const someExcluded = starters.length !== rows.length;
    const problem = rows[0].state !== "ok";
    const caption = problem ? rows[0].label : someExcluded ? (starters.length ? t.groupStartersShort : t.groupActionsNone) : null;
    this.groupRows(box, rows, row => {
      const item = el("li");
      item.dataset.state = row.state;
      const copy = el("span");
      copy.append(el("strong", row.name));
      const note = row.note && !row.name.toLocaleLowerCase().includes(row.note.toLocaleLowerCase()) ? row.note : null;
      const role = someExcluded && (row.excluded ? t.groupMemberOnly : t.groupCanStart);
      if (note || role) copy.append(el("small", [note, role].filter(Boolean).join(" · ")));
      item.append(copy);
      if (row.state !== "ok") item.append(this.stateChip(row.state, row.label));
      return item;
    }, caption, problem ? rows : starters);
    return box;
  }
  groupPhones(groupName, phones, note, edit, sticky, editable) {
    const t = this.t, box = this.groupList("phones", t.groupPhones, phones.length, t.editPhones, groupName, edit, sticky);
    if (!editable) box.querySelector(".group-edit-link").remove();
    if (phones.length) this.groupRows(box, phones, phone => {
      const item = el("li");
      item.append(el("strong", phone.name));
      if (phone.missing) item.append(el("small", t.unavailable, "warning-text"));
      return item;
    }, phones.some(p => p.missing) ? t.unavailable : null);
    else if (!note || note === t.sharedSmokePhonesNote) box.append(el("p", t.noGroupPhones, "group-list-empty group-extra"));
    if (note) {
      const glance = note === t.sharedSmokePhonesNote ? t.groupShared : note === t.smokePhonesOff ? t.actionOff : note;
      box.append(el("p",glance,"group-glance group-scope"),el("p",note,"group-list-note group-extra"));
    }
    return box;
  }
  // Jump directly to an editable part. No wizard state or extra submits are needed.
  groupEditor(form, root, name, kind, sections) {
    const t = this.t;
    form.classList.add("group-editor");
    const identity = el("div", undefined, "group-identity");
    const type = el("span", kind === "smoke" ? t.smokeKind : t[kind + "Title"]);
    type.prepend(icon(kindIcons[kind]));
    const label = el("label",t.name); label.htmlFor = name.id = "group-name";
    identity.append(type,label,name);
    const path = el("div", undefined, "group-jump");
    path.setAttribute("role","group");
    path.setAttribute("aria-label",t.groupFlow);
    const editorSections = [["name",t.groupMain,name], ...sections];
    for (const [section, title, box] of editorSections) {
      box.dataset.section = section;
      if (section !== "name") box.tabIndex = -1;
      const link = button("", () => {
        const outer = box.closest(".advanced-options");
        if (outer) outer.open = true;
        if (box.matches("details")) box.open = true;
        const focus = box.matches("details") ? box.querySelector("summary") : box;
        focus.focus({preventScroll:true}); box.scrollIntoView?.({block:"start"});
      }, "group-step");
      link.dataset.jump = section;
      link.append(el("span", String(path.children.length + 1)), el("strong",title));
      path.append(link);
    }
    form.addEventListener("focusin", event => {
      const active = event.target.closest("[data-section]")?.dataset.section;
      if (!active) return;
      for (const link of path.children) {
        if (link.dataset.jump === active) link.setAttribute("aria-current","location");
        else link.removeAttribute("aria-current");
      }
    });
    root.prepend(path,identity);
  }
  routeEditor(kind,group,section="phones") {
    if(this.hasLiveAlarm(this.data)) return this.go("incidents");
    if(kind==="smoke") return this.openDialog(section==="phones"?{kind:"settings"}:{kind:"edit",group,section});
    this.openDialog({kind:"hazardRouting",hazard:kind,group,mode:group?"group":"defaults",section});
  }
  routeProfile(kind,target,matches) {
    if(kind==="smoke") return {profile:this.privateSound(this.data.automation?.settings?.recipients?.find(p=>p.service===target)?.profile),origin:"shared"};
    const prefs=this.data.phone_preferences;
    const fallback=prefs?.profiles?.[kind]?.[target] || prefs?.inherited?.[kind]?.[target];
    const options=matches.filter(g=>g.phones?.includes(target)).map(g=>g.phone_profiles?.[target]);
    // Match routed_profile: critical first, explicit before inherited, then creation order.
    const own=options.find(p=>p?.critical) || (fallback?.critical && options.some(p=>!p)?null:options.find(Boolean));
    return {profile:this.privateSound(own || fallback),origin:own?"group":"default"};
  }
  routeMap(parent,kind,s) {
    if(this.hasLiveAlarm(this.data))return;
    const say=this._hass.language?.startsWith("nl")?(a,b)=>a:(a,b)=>b;
    const t=this.t, smoke=kind==="smoke", id=smoke?s.entity_id:s.key;
    const groups=(smoke?this.data.groups:(this.data.hazard_groups || []).filter(g=>g.kind===kind)).filter(g=>g.members.includes(id));
    const box=el("section",undefined,"route-map"), path=el("div",undefined,"route-steps");
    box.append(el("h3",say("Ingestelde alarmroute","Configured alarm route")),path);
    const step=(title,glyph)=>{
      const section=el("div"), head=el("strong",title);head.prepend(icon(glyph));section.append(head);path.append(section);return section;
    };
    // The title and state above this route identify its source. Keep failures explicit.
    if(smoke?s.identity_changed || !["NO_SMOKE_REPORTED","SMOKE_REPORTED"].includes(s.status):!["on","off"].includes(s.state))
      box.insertBefore(el("p",t.unavailable,"warning-text"),path);
    const via=step(groups.length ? t.membership : t.groupRoute,"source-branch");
    for(const g of groups) {
      const open=button("",()=>this.routeEditor(kind,g,"members"),"route-jump");
      open.append(el("span",g.name),icon("chevron-right"));
      via.append(open);
    }
    if(!groups.length) via.append(el("span",smoke?t.noGroups:t.defaultPhones));
    if(smoke) via.append(button(say("Gedeelde rookmeldingen","Shared smoke alerts"),()=>this.routeEditor(kind),"route-jump"));
    const end=step(say("Bestemmingen","Destinations"),"bell-outline"), linked=new Set();
    const phoneDetails=new Map();
    const configured=this.routeSet(kind,id,groups,phoneDetails);
    if(![...configured.keys()].some(k=>k.startsWith("phone:")))
      end.append(button(say("Geen telefoon ingesteld","No phone configured"),()=>this.routeEditor(kind,groups[0]),"route-jump"));
    for(const [key,text] of configured) {
      const [type,target]=key.split(":");
      let group, available=false, section;
      if(type==="phone") {
        group=groups.find(g=>g.phones?.includes(target));
        available=this.data.automation?.recipients?.some(p=>p.service===target);
        section="phones";
      } else if(type==="valve" || type==="siren") {
        const field=type==="valve"?"valves":"sirens";
        const bindings=g=>smoke?(g.linking?.enabled && (g.origins || g.members).includes(id)?g.linking.bindings:[]):g[field];
        group=groups.find(g=>bindings(g)?.some(b=>key===type+":"+b.target+":"+b.identity));
        const binding=group && bindings(group).find(b=>key===type+":"+b.target+":"+b.identity);
        available=binding && (smoke?group.linking_status!=="review_needed" && !group.binding_checks?.some(c=>!c.valid) &&
          this.sounderSources().some(src=>src.capability?.status==="linkable" && src.capability.controls.some(b=>sameTarget(b,binding)) && !["UNREACHABLE","MISSING"].includes(src.status)):
          this.groupAction(kind)?.choices.some(c=>sameTarget(c.binding,binding)));
        section=smoke?"linking":"outputs";
        if(group)linked.add(group.id);
      } else {
        group=groups.find(g=>g.id===target);
        const [, ,entity,identity]=key.split(":");
        const script=this.data.automation?.scripts?.find(a=>a.entity_id===entity && a.identity===identity);
        available=script && script.available!==false;section="scripts";
      }
      const link=button("",()=>this.routeEditor(kind,group,section),"route-jump");
      const info=phoneDetails.get(target);
      const copy=el("span");
      if(type==="phone" && info) {
        copy.append(el("strong",info.name),el("small",info.summary));
        link.setAttribute("aria-label",available ? text : text+" · "+t.unavailable);
      } else copy.textContent=text;
      const symbol={phone:"cellphone",valve:"water-pump",siren:"bullhorn-outline"}[type] || "flash-outline";
      link.append(icon(symbol),copy,icon("chevron-right"));
      if(!available) copy.append(el("small",t.unavailable,"warning-text"));
      end.append(link);
    }
    const actions=el("div",undefined,"actions");
    for(const g of groups) {
      if(!linked.has(g.id) && (smoke || this.groupAction(kind))) actions.append(button(g.name+" · "+(smoke?t.groupSirens:kind==="water"?t.groupValve:t.groupSirens),
        ()=>this.routeEditor(kind,g,smoke?"linking":"outputs")));
    }
    if(phoneDetails.size || this.data.automation?.recipients?.length) actions.append(button(say("Waarom deze melding?","Why this alert?"),()=>
      this.openDialog({kind:"homeCheck",review:{mode:"why",detector:kind+":"+id},
        backToCheck:smoke?{kind:"source",id}:{kind:"hazardSource",hazard:kind,id}})));
    box.append(actions,el("small",say("Controleer de actuele bereikbaarheid met een stille oefening.","Use a silent drill to check current availability.")));
    parent.append(box);
  }
  copyReport(parent,label,content) {
    const feedback=el("small");feedback.setAttribute("role","status");
    const copy=button(label,async()=>{
      const text=content();
      try {
        await navigator.clipboard.writeText(text);
        feedback.textContent=this._hass.language?.startsWith("nl")?"Gekopieerd":"Copied";
      } catch {
        const field=el("textarea");field.readOnly=true;field.rows=6;field.value=text;
        field.setAttribute("aria-label",label);feedback.replaceChildren(field);field.focus();field.select?.();
      }
    },"button copy-report");
    copy.prepend(icon("content-copy"));parent.append(copy,feedback);
  }
  valveDiagnosis(parent) {
    const say=this._hass.language?.startsWith("nl")?(a,b)=>a:(a,b)=>b;
    const names={available:say("Beschikbaar","Available"),missing:say("Ontbreekt","Missing"),unavailable:this.t.unavailable,unpaired:say("Niet gekoppeld","Unpaired")};
    const box=el("div",undefined,"valve-diagnosis");
    for(const [index,d] of (this.data.valve_diagnostics || []).entries()) {
      const choice=this.data.valve_choices?.find(c=>c.binding.target===d.target);
      const saved=(this.data.hazard_groups || []).filter(g=>g.kind==="water").flatMap(g=>g.valves || []).filter(b=>b.target===d.target);
      const status=!saved.length?"off":choice && saved.some(b=>sameTarget(choice.binding,b))?"configured":"review";
      const head=el("h4","FrankEver FK-BV05 · "+(choice?.name || d.target || "#"+(index+1)));
      const list=el("dl");
      for(const [key,value] of [
        [say("Hoofdschakelaar","Main switch"),names[d.switch]],
        [say("Positiemeting","Position sensor"),names[d.position]+(Number.isFinite(d.percent)?" · "+d.percent+"%":"")],
        [say("Opgeslagen kraanactie","Saved valve action"),status==="off"?say("Uit","Off"):status==="configured"?say("Ingesteld","Configured"):say("Controle nodig","Review required")],
        [say("Fysieke stand","Physical position"),say("Niet geverifieerd","Not verified")]
      ])list.append(el("dt",key),el("dd",value));
      box.append(head,list);
      if(!d.eligible) box.append(el("small",say("Niet beschikbaar voor automatische afsluiting","Unavailable for automatic closure"),"warning-text"));
      this.copyReport(box,say("Anonieme diagnose kopiëren","Copy anonymous diagnostics"),()=>[
        "AlarmMesh · FK-BV05 · Zigbee2MQTT","Switch "+d.switch,"Position "+d.position+" "+(d.percent??"—")+"%",
        "Eligible "+!!d.eligible,"Closure "+status,"Physical position unverified"].join("\n"));
    }
    if(box.childElementCount)parent.append(box);
  }
  // Evaluate the complete configuration, including still-present overlapping groups.
  routeSet(kind,id,groups,phoneDetails = null) {
    const smoke=kind==="smoke", out=new Map(), t=this.t;
    const matches=groups.filter(g=>g.members?.includes(id));
    const settings=this.data.automation?.settings;
    const phones=smoke ? (settings?.enabled?settings.recipients.filter(p=>p.enabled).map(p=>p.service):[])
      : matches.length ? matches.flatMap(g=>g.phones || []) : hazardData(this.data,kind)?.configured_phones || [];
    for(const target of new Set(phones)) {
      const {profile,origin}=this.routeProfile(kind,target,matches);
      const name=this.routingPhoneName(target), summary=this.phoneSummary(profile,origin);
      phoneDetails?.set(target,{name,summary});
      out.set("phone:"+target,[t.phonesTab,name,summary].join(" · "));
    }
    for(const g of matches) {
      if(smoke && !(g.origins || g.members).includes(id)) continue;
      const sirens=smoke ? (g.linking?.enabled ? g.linking.bindings : []) : g.sirens || [];
      for(const b of sirens) if(b.source!==id) {
        const name=this.sounderSources().find(s=>s.entity_id===b.source)?.name;
        out.set("siren:"+b.target+":"+b.identity,t.linkedSirens+" · "+(name || b.target));
      }
      for(const b of g.valves || []) {
        const valve=this.data.valve_choices?.find(c=>sameTarget(c.binding,b));
        out.set("valve:"+b.target+":"+b.identity,t.groupValve+" · "+(valve?.name || b.target));
      }
      if(g.actions?.enabled) for(const phase of ["start","recovery"]) for(const [index,a] of (g.actions[phase] || []).entries()) {
        const script=this.data.automation?.scripts?.find(s=>s.entity_id===a.entity_id && s.identity===a.identity);
        out.set(phase+":"+g.id+":"+a.entity_id+":"+a.identity,(phase==="start"?t.groupStart:t.groupEnd)+" "+(index+1)+" · "+(script?.name || a.entity_id));
      }
    }
    return out;
  }
  groupImpact(kind,prior,next) {
    const say=this._hass.language?.startsWith("nl")?(a,b)=>a:(a,b)=>b;
    const before=kind==="smoke"?this.data.groups:(this.data.hazard_groups || []).filter(g=>g.kind===kind);
    const after=before.flatMap(g=>!prior || g.id!==prior.id?[g]:next?[{...next,id:g.id}]:[]);
    if(next && !prior) after.push(next);
    const box=el("section",undefined,"route-delta");
    box.append(el("h4",say("Wat verandert er per melder?","What changes for each detector?")));
    const sources=kind==="smoke"?this.data.sources:hazardData(this.data,kind)?.sources || [];
    const buckets=new Map();
    for(const id of new Set([...(prior?.members || []),...(next?.members || [])])) {
      const was=this.routeSet(kind,id,before), now=this.routeSet(kind,id,after);
      const lost=[...was].filter(([key])=>!now.has(key)).map(([,v])=>v);
      const added=[...now].filter(([key])=>!was.has(key)).map(([,v])=>v);
      const kept=[...now].filter(([key,v])=>was.get(key)===v).map(([,v])=>v);
      const changed=[...now].filter(([key,v])=>was.has(key) && was.get(key)!==v);
      const alerts=[];
      const phone=k=>k.startsWith("phone:");
      if([...was.keys()].some(phone) && ![...now.keys()].some(phone))
        alerts.push(say("De laatste telefoon valt weg","Last phone removed"));
      for(const [key] of changed) {
        const target=key.slice(6);
        const critical=groups=>this.routeProfile(kind,target,groups.filter(g=>g.members?.includes(id))).profile?.critical;
        if(phone(key) && critical(before) && !critical(after)) alerts.push(say("Lagere prioriteit","Lower priority")+" · "+this.routingPhoneName(target));
      }
      const updates=changed.map(([key,v])=>[was.get(key),v]);
      const usesDefaults=kind!=="smoke" && !after.some(g=>g.members?.includes(id));
      const key=JSON.stringify([lost,added,kept,usesDefaults,updates,alerts]);
      if(!buckets.has(key)) buckets.set(key,{names:[],lost,added,kept,usesDefaults,updates,alerts});
      buckets.get(key).names.push(sources.find(s=>(s.key || s.entity_id)===id)?.name || id);
    }
    for(const {names,lost,added,kept,usesDefaults,updates,alerts} of buckets.values()) {
      const line=el("div");
      line.append(el("strong",names.join(", ")));
      if(usesDefaults) line.append(el("small",say("Standaardtelefoons gelden na de wijziging","Default phones apply after the change")));
      for(const text of alerts)line.append(el("p",text,"warning-text"));
      for(const [old,current] of updates) {
        line.append(el("p",say("Voor","Before")+" · "+old,"muted"),el("p",say("Na","After")+" · "+current,"delta-new"));
      }
      if(lost.length) line.append(el("p",say("Vervalt","Removed")+" · "+lost.join(", "),"warning-text"));
      if(added.length) line.append(el("p",say("Nieuw","Added")+" · "+added.join(", "),"delta-new"));
      if(kept.length) line.append(el("p",say("Blijft","Unchanged")+" · "+kept.join(", ")));
      if(!added.length && !kept.length && !updates.length) line.append(el("p",say("Geen meldingen of acties na deze wijziging","No notifications or actions after this change"),lost.length?"warning-text":"muted"));
      box.append(line);
    }
    return box;
  }
  valveGuide(parent) {
    const say=this._hass.language?.startsWith("nl")?(a,b)=>a:(a,b)=>b;
    const help=el("details",undefined,"valve-guide"), issues=this.data.valve_issues || [];
    help.append(el("summary",say("Waterkraan controleren","Check water valve")+(issues.length?" · "+issues.length:"")),
      el("p",say("Controleer of dit de juiste waterkraan is. AlarmMesh kan alleen sluiten. Opnieuw openen doe je zelf.",
        "Verify the water supply and valve. AlarmMesh can only close it. Reopen it yourself.")),
      el("p",say("FK-BV05 (experimenteel) vereist de hoofdschakelaar en de positiemeting van hetzelfde Zigbee2MQTT-toestel. Alleen uit én een nieuwe melding van 0% bevestigen de opdracht. Controleer de echte stand zelf.",
        "FK-BV05 (experimental) requires the main switch and position from the same Zigbee2MQTT device. Only off plus a new 0% reading confirms the command. Check the actual position yourself.")));
    const reasons={offline:this.t.unavailable,position:say("Controleer de hoofdschakelaar en positiemeting (%)","Check the main switch and position (%)"),close:say("Waterkraan of sluitfunctie niet bevestigd","Water valve or close capability not verified")};
    for(const item of issues) help.append(el("p",item.target+" · "+reasons[item.reason],"warning-text"));
    if(!this.data.valve_diagnostics?.length)help.append(el("small",say(
      "Geen FrankEver FK-BV05 herkend via Zigbee2MQTT.","No FrankEver FK-BV05 recognised via Zigbee2MQTT.")));
    this.valveDiagnosis(help);

    parent.append(help);
  }
  reviewGroup(form, title, rows, preview, confirm, trigger, impact) {
    if (form.querySelector(".group-review")) return;
    const restore = this.lockControls(form);
    const review = el("section", undefined, "group-review");
    const heading = el("h3", this.t.reviewGroup + " · " + title);
    heading.tabIndex = -1;
    review.append(heading);
    const list = el("dl");
    for (const [label, value] of rows) list.append(el("dt",label),el("dd",value));
    review.append(list);
    if(impact) review.append(impact);
    if (preview) review.append(preview.cloneNode(true));
    form.classList.add("reviewing-group");
    const offset = form.closest("dialog").scrollTop;
    const close = () => {
      review.remove(); form.classList.remove("reviewing-group"); restore();
      this.detail?.refreshSounders?.();
      trigger.focus({preventScroll:true}); form.closest("dialog").scrollTop = offset;
    };
    const save = button(this.t.save, async () => {
      if (!this.data || save.disabled || review.dataset.stale) return;
      close(); await confirm();
    }, "button primary save-reviewed-group");
    const actions = el("div", undefined, "actions");
    actions.append(button(this.t.back, close), save);
    review.append(actions);
    form.append(review); heading.focus(); heading.scrollIntoView?.({block:"start"});
  }
  choicePicker(box, searchLabel) {
    const t = this.t;
    box.classList.add("choice-picker");
    const controls = el("div", undefined, "picker-controls");
    const search = el("input");
    search.type = "search"; search.placeholder = searchLabel;
    search.setAttribute("aria-label", box.matches(".group-members") ? t.searchMembers : searchLabel);
    search.addEventListener("keydown", event => { if (event.key === "Enter") event.preventDefault(); });
    const only = button(t.selectedOnly, () => {
      only.setAttribute("aria-pressed", String(only.getAttribute("aria-pressed") !== "true"));
      refresh();
    }, "button picker-selected");
    only.setAttribute("aria-pressed", "false");
    const count = el("span", "", "member-count");
    count.setAttribute("role", "status");
    const empty = el("p", t.searchChoicesEmpty, "picker-empty");
    const choices = [...box.children].filter(row => row.matches(".check, .recipient-row")).map(row => {
      const input = row.querySelector('input[type="checkbox"]');
      const label = row.matches(".check") ? row : row.querySelector(".check");
      const words = [...label.querySelectorAll("strong, small")].map(node => node.textContent);
      return {row, input, text:searchable([label.textContent, ...words, input.value].join(" "))};
    });
    // Bulk changes are limited to this filtered list, never to sirens, scripts or valves.
    const many = choices.length >= 5 && box.matches(".group-members, .group-phone-picker");
    const bulk = button("", () => {
      const visible = choices.filter(c => !c.row.hidden && c.row.parentNode === box && !c.input.disabled);
      const checked = bulk.dataset.check === "true";
      const changed = visible.filter(c => c.input.checked !== checked && (!checked || !c.row.dataset.stale));
      for (const {input} of changed) input.checked = checked;
      changed.forEach(({input},index) => input.dispatchEvent(new Event("change", {bubbles:index === changed.length - 1})));
    }, "button group-bulk");
    let expanded = Boolean(this.detail?.focusPhone);
    const more = button("", () => {
      expanded = true; refresh();
      choices.filter(c => !c.row.hidden)[8]?.input.focus();
    }, "button group-picker-more");
    const refresh = () => {
      const query = searchTerms(search.value);
      const live = choices.filter(choice => choice.row.parentNode === box);
      let found = 0;
      for (const {row, input, text} of live) {
        const match = query.every(word=>text.includes(word)) && (only.getAttribute("aria-pressed") !== "true" || input.checked);
        if (match) found++;
        row.hidden = !match || (many && !expanded && found > 8);
        if (row.hidden && row.contains(this.shadowRoot.activeElement)) only.focus();
      }
      count.textContent = t.chosenCount.replace("{count}", String(live.filter(choice => choice.input.checked).length));
      empty.hidden = found > 0 || !live.length;
      controls.hidden = live.length < 2 && !search.value && only.getAttribute("aria-pressed") !== "true";
      if (many) {
        more.hidden = expanded || found <= 8;
        more.textContent = t.groupMore + " · +" + Math.max(0, found - 8);
        const visible = live.filter(c => !c.row.hidden && !c.input.disabled);
        const add = visible.some(c => !c.input.checked && !c.row.dataset.stale);
        bulk.hidden = !add && !visible.some(c => c.input.checked);
        bulk.dataset.check = String(add);
        const count = visible.filter(c => add ? !c.row.dataset.stale : c.input.checked).length;
        bulk.textContent = (add ? t.groupSelectVisible : t.groupClearVisible).replace("{count}",count);
      }
    };
    for (const {input} of choices) input.addEventListener("change", refresh);
    search.addEventListener("input", refresh);
    controls.append(search, only, count);
    if (box.matches(".group-members,.group-phone-picker")) box.querySelector("legend")?.append(" ",count);
    if (many) { controls.append(bulk); box.append(more); }
    box.insertBefore(controls, choices[0]?.row || null); box.append(empty);
    refresh();
    return refresh;
  }
  groupEditorColumns(container, memberBox, phoneBox) {
    const columns = el("div", undefined, "group-editor-columns");
    container.insertBefore(columns, memberBox);
    columns.append(memberBox, phoneBox);
    return columns;
  }
  groupLookup(section, rows, searchLabel) {
    if (rows.length < 6) return () => {};
    const tools = el("div", undefined, "picker-controls");
    const search = el("input");
    search.type = "search"; search.placeholder = searchLabel; search.setAttribute("aria-label",searchLabel);
    const empty = el("p", this.t.searchChoicesEmpty, "picker-empty");
    empty.setAttribute("role","status");
    const update = () => {
      const current = rows.filter(row => !row.hidden);
      tools.hidden = current.length < 6 && !search.value;
      const words = searchTerms(search.value);
      for (const row of current) {
        row.toggleAttribute("data-filtered", !words.every(word=>searchable(row.querySelector("label")?.textContent || row.textContent).includes(word)));
      }
      empty.hidden = !words.length || current.some(row => !row.hasAttribute("data-filtered"));
    };
    search.addEventListener("keydown", event => { if (event.key === "Enter") event.preventDefault(); });
    search.addEventListener("input", update);
    tools.append(search,empty);
    rows[0].before(tools); update();
    return update;
  }
  sounderSources() {
    return [...this.data.sources, ...(this.data.heat?.sources || []).filter(s => s.entity_id && s.capability?.status === "linkable")];
  }
  groupAction(kind) {
    if (kind === "heat") return {field:"sirens", title:this.t.linkedSirens, help:this.t.heatLinkHelp,
      empty:this.t.noSirens, choices:this.data.sources.flatMap(s => s.capability?.status === "linkable"
        ? s.capability.controls.map(({source,target,profile,identity,safe_stop}) => ({
            binding:{source,target,profile,identity}, short:s.name || source,
            name:this.sourceName(source,true) + " · " + (safe_stop ? this.t.heatStop : this.t.soundManualStop)
          })) : [])};
    if (kind === "water") return {field:"valves", title:this.t.closeWater, help:this.t.valveHelp,
      empty:this.t.noValves, choices:(this.data.valve_choices || []).map(c => ({...c,
        short:[...new Set([c.name,c.area].filter(Boolean))].join(" · ") || c.binding.target,
        name:[...new Set([c.name,c.area,c.binding.target,c.binding.position && "FK-BV05 · "+c.binding.position,Number.isFinite(c.position)?c.position+"%":null].filter(Boolean))].join(" · ")}))};
  }
  groupActionNames(action, routes) {
    if (!action) return [];
    const names = new Map();
    for (const route of routes) for (const binding of route[action.field] || []) {
      const match = action.choices.find(c => sameTarget(c.binding,binding));
      names.set(binding.target, match?.name || binding.target + " · " + this.t.unavailable);
    }
    return [...names.values()];
  }
  showGroupAction(parent, action, routes, names = this.groupActionNames(action, routes)) {
    if (action) parent.append(el("p", action.title + " · " + (names.join(", ") || this.t.actionOff)));
  }
  hazardRoutingForm(dialog, detail) {
    const t = this.t, data = this.data, kind = detail.hazard, group = detail.group;
    const revision = data.routing_revision, preferences = data.phone_preferences;
    const isGroup = detail.mode === "group", isPreferences = detail.mode === "preferences";
    const title = isPreferences ? t.phonePrivacy : isGroup ? (group?.name || t[kind + "NewGroup"]) :
      t[kind + "Title"] + " · " + t.defaultPhones;
    const heading = el("h2", title);
    if (kind && !isGroup) heading.prepend(icon(hazardIcons[kind]));
    heading.className = "routing-heading";
    dialog.append(heading);
    const form = el("form", undefined, "hazard-routing"), fields = el("fieldset");
    form.append(fields);
    const checklist = (legend, choices, selected, members = false) => {
      const box = el("fieldset"), inputs = [];
      box.append(el("legend", legend));
      for (const [id, label] of choices) {
        const line = el("label", undefined, "check"), input = el("input");
        input.type = "checkbox"; input.value = id; input.checked = selected.includes(id);
        const copy = el("span");
        const [name, ...notes] = label.split(" · ");
        copy.append(el("strong",name));
        if (notes.length) copy.append(el("small", notes.join(" · ")));
        if (members && notes.includes(t.routingUnselected)) line.dataset.stale = "true";
        line.append(input, copy); box.append(line); inputs.push(input);
      }
      if (members) {
        box.classList.add("group-members");
        this.choicePicker(box, t.groupSearchMember);
      }
      fields.append(box);
      return () => inputs.filter(input => input.checked).map(input => input.value);
    };
    const textField = (label, value, maxLength) => {
      const line = el("label", label), input = el("input");
      input.type = "text"; input.value = value; input.maxLength = maxLength;
      line.append(input); fields.append(line); return input;
    };
    let read, sourceLabels, name, outputBox, reviewedOutput;
    const action = isGroup && this.groupAction(kind);
    let outputs = () => ({});
    if (isPreferences) {
      const privacy = checklist(t.lockScreen, [["private", t.hideDetails]], preferences.private_alerts ? ["private"] : []);
      const urgent = checklist(t.urgentKinds, Object.keys(hazardKeys).map(k => [k, t[k + "Title"]]), preferences.urgent_kinds);
      const path = textField(t.dashboardPath, preferences.phone_dashboard, 160);
      path.placeholder = "/dashboard-home/alarms";
      read = () => ({operation:"preferences", urgent_kinds:urgent(), private_alerts:Boolean(privacy().length), phone_dashboard:path.value.trim()});
    } else {
      const hazard = hazardData(data, kind) || {sources:[], configured_phones:[]};
      let members;
      if (isGroup) {
        form.noValidate = true;
        name = el("input");
        name.type = "text"; name.value = group?.name || ""; name.maxLength = 64; name.required = true;
        sourceLabels = new Map(hazard.sources.map(s => [s.key, [...new Set([s.name || s.key, s.area].filter(Boolean))].join(" · ")]));
        for (const id of group?.members || []) if (!sourceLabels.has(id)) sourceLabels.set(id, id + " · " + t.routingUnselected);
        members = checklist(kind === "heat" ? t.heatOrigins : t.groupStarters, sourceLabels, group?.members || (detail.initialSource && sourceLabels.has(detail.initialSource) ? [detail.initialSource] : []), true);
        if (action) {
          const saved = group?.[action.field] || [];
          const choices = [...action.choices];
          for (const binding of saved) {
            if (!choices.some(c => sameTarget(c.binding,binding)))
              choices.push({binding, name:binding.target + " · " + t.unavailable});
          }
          const key = b => JSON.stringify([b.target, b.identity, b.profile, b.source]);
          const chosen = checklist(action.title, choices.map(c => [key(c.binding), c.name]), saved.map(key));
          outputBox = fields.lastElementChild;
          outputBox.classList.add("group-outputs");
          outputBox.append(el("p", choices.length ? action.help : action.empty));
          if (kind==="water") this.valveGuide(outputBox);
          if (choices.length > 4) this.choicePicker(outputBox, action.title);
          const controls = [...outputBox.querySelectorAll(".check input")];
          const currentSignature = () => JSON.stringify(controls.map((input,index) => {
            if (!input.checked) return null;
            const choice = choices[index];
            return action.choices.find(c => sameTarget(c.binding,choice.binding))?.name || null;
          }));
          const reportAvailability = () => {
            if (!this.data) return;
            if(kind==="water") {
              const old=outputBox.querySelector(".valve-guide");
              const holder=el("div");this.valveGuide(holder);
              const fresh=holder.firstElementChild;
              if(old && old.textContent!==fresh.textContent){fresh.open=old.open;old.replaceWith(fresh);}
            }
            action.choices = this.groupAction(kind).choices;
            choices.forEach((choice,index) => {
              const label = controls[index].parentElement;
              const now = action.choices.find(c => sameTarget(c.binding,choice.binding));
              if (!now) {
                label.dataset.stale = "true";
                if (!label.querySelector(".warning-text") && !choice.name.endsWith(t.unavailable))
                  label.append(el("small", t.unavailable, "warning-text"));
              } else {
                delete label.dataset.stale; label.querySelector(".warning-text")?.remove();
                if (now.name !== choice.name) {
                  const [name, ...notes] = now.name.split(" · ");
                  const copy = label.querySelector("span");
                  copy.replaceChildren(el("strong",name));
                  if (notes.length) copy.append(el("small",notes.join(" · ")));
                  choice.name = now.name;
                }
              }
            });
            const review = form.querySelector(".group-review");
            if (review && !review.dataset.stale && reviewedOutput !== currentSignature()) {
              review.dataset.stale = "true";
              const warning = el("p", t.groupChanged, "form-error");
              warning.setAttribute("role","alert"); review.querySelector(".actions").prepend(warning);
              review.querySelector(".save-reviewed-group").disabled = true;
            }
          };
          detail.refresh = reportAvailability;
          reportAvailability();
          outputs = () => {
            const ids = chosen();
            if (!form.querySelector(".group-review")) reviewedOutput = currentSignature();
            return ids.length || saved.length ? {[action.field]:choices.filter(c => ids.includes(key(c.binding))).map(c => c.binding)} : {};
          };
        }
      } else {
        fields.append(el("p", t.defaultPhoneHelp));
      }
      const selected = isGroup ? group?.phones || [] : hazard.configured_phones || [];
      const available = (data.automation?.recipients || []).map(p => [p.service, this.routingPhoneName(p.service)]);
      for (const id of selected) if (!available.some(([service]) => service === id)) {
        available.push([id, this.routingPhoneName(id) + " · " + t.unavailable]);
      }
      const phoneBox = el("fieldset", undefined, "group-phone-picker");
      phoneBox.append(el("legend", isGroup ? t.groupNotify : t.hazardPhones));
      const inherited = preferences?.inherited?.[kind] || {};
      const defaults = preferences?.profiles?.[kind] || {};
      const saved = isGroup ? group?.phone_profiles || {} : defaults;
      const editors = new Map(), inputs = [];
      const effectiveDefault = id => (isGroup && defaults[id]) || inherited[id];
      for (const [id, label] of available) {
        const row = el("div", undefined, "recipient-row");
        const chosen = this.checkField(row, label, selected.includes(id), "group-phone");
        if (label.endsWith(t.unavailable)) row.dataset.stale = "true";
        chosen.value = id; inputs.push(chosen);
        if (data.automation?.phone_metadata?.[id]?.identity) {
          const settings = el("fieldset", undefined, "group-phone-settings");
          const fallback = effectiveDefault(id);
          let custom = saved[id];
          const draw = () => {
            settings.replaceChildren();
            const reset = button(t.useAlarmDefault, () => {
              custom = undefined;
              draw();
              fields.dispatchEvent(new Event("change")); settings.querySelector("summary")?.focus();
            });
            this.phoneFields(settings, {service:id}, custom || fallback, chosen, kind, value => {
              custom = value; reset.hidden = false;
            }, () => isGroup && custom ? "group" : "default");
            reset.hidden = !custom;
            settings.append(reset);
          };
          draw();
          // A shortcut from Phones may inspect the profile without opting this phone in.
          const selectPhone = () => { settings.hidden = settings.disabled = !chosen.checked && detail.focusPhone !== id; };
          selectPhone();
          chosen.addEventListener("change", selectPhone);
          row.append(settings);
          editors.set(id, () => custom);
        } else if (saved[id]) {
          editors.set(id, () => saved[id]);
        }
        phoneBox.append(row);
      }
      this.choicePicker(phoneBox, t.searchPhones);
      fields.append(phoneBox);
      const phones = () => inputs.filter(input => input.checked).map(input => input.value);
      if (!isGroup && selected.length) {
        const note=el("small",t.ct_clearHelp);
        note.setAttribute("role","status");
        const clear=button(t.ct_clearDefaults,()=>{
          for(const input of inputs) {
            if(!input.checked) continue;
            input.checked=false;
            input.dispatchEvent(new Event("change",{bubbles:true}));
          }
        },"button clear-defaults");
        const refresh=()=>{
          clear.disabled=!phones().length;
          note.textContent=(clear.disabled?t.ct_noDefaults+" · ":"")+t.ct_clearHelp;
        };
        phoneBox.addEventListener("change",refresh);
        phoneBox.before(clear,note);
        refresh();
      }
      const profiles = () => Object.fromEntries(phones().map(id => [id, editors.get(id)?.()]).filter(([, p]) => p));
      if (!available.length) phoneBox.append(el("p", t.noCompanionPhones));
      if(!isGroup && !isPreferences) {
        const changes=el("div",undefined,"route-delta");
        const say=this._hass.language?.startsWith("nl")?(a,b)=>a:(a,b)=>b;
        const compare=()=>{
          changes.replaceChildren();
          const next=phones(), settings=profiles();
          if(selected.length && !next.length)changes.append(el("p",say("Laatste standaardtelefoon valt weg","Last default phone removed"),"warning-text"));
          for(const id of new Set([...selected,...next])) {
            const prior=selected.includes(id), active=next.includes(id);
            const old=this.privateSound(saved[id] || inherited[id]), now=this.privateSound(settings[id] || inherited[id]);
            const oldText=prior?this.phoneSummary(old):t.disabled, newText=active?this.phoneSummary(now):t.disabled;
            if(oldText===newText)continue;
            const line=el("div");
            line.append(el("strong",this.routingPhoneName(id)));
            if(active && prior && old?.critical && !now?.critical)line.append(el("p",say("Lagere prioriteit","Lower priority"),"warning-text"));
            line.append(el("p",say("Voor","Before")+" · "+oldText),el("p",say("Na","After")+" · "+newText,active?"delta-new":"warning-text"));
            changes.append(line);
          }
          changes.hidden=!changes.childElementCount;
        };
        changes.hidden=true;fields.append(changes);
        phoneBox.addEventListener("change",compare);phoneBox.addEventListener("input",compare);
        phoneBox.addEventListener("click",()=>queueMicrotask(compare));
      }
      if (isGroup) {
        const preview = el("section", undefined, "routing-preview");
        preview.append(el("h3", action ? t.routesAndActions : t.routeAfterSave));
        const results = el("div");
        results.setAttribute("role", "status");
        preview.append(results);
        fields.append(preview);
        const phoneLabels = new Map(available);
        const otherPhones = new Map();
        for (const other of data.hazard_groups || []) {
          if (other.kind !== kind || other.id === group?.id) continue;
          for (const key of other.members) {
            if (!otherPhones.has(key)) otherPhones.set(key, new Set());
            for (const id of other.phones) otherPhones.get(key).add(id);
          }
        }
        const refresh = event => {
          if (event?.target?.closest?.(".picker-controls") || event?.target === name) return;
          if (event?.type === "input" && event.target.matches("input[type=checkbox],select")) return;
          const selectedMembers = new Set(members()), chosenPhones = phones();
          const draft = {...outputs(), members:[...selectedMembers], phones:chosenPhones, phone_profiles:profiles()};
          const routes = (data.hazard_groups || []).filter(g => g.kind === kind).map(g => g.id === group?.id ? draft : g);
          if (!group) routes.push(draft);
          const list = el("ul"), routeRows = new Map();
          for (const source of hazard.sources) {
            const included = selectedMembers.has(source.key);
            if (!included && !group?.members.includes(source.key)) continue;
            const useDefault = !included && !otherPhones.has(source.key);
            const routed = useDefault ? hazard.configured_phones || [] :
              [...new Set([...(otherPhones.get(source.key) || []), ...(included ? chosenPhones : [])])];
            const sourceRoutes = routes.filter(g => g.members.includes(source.key));
            const names = routed.map(id => {
              const label = phoneLabels.get(id) || this.routingPhoneName(id) + " · " + t.unavailable;
              const {profile,origin}=this.routeProfile(kind,id,sourceRoutes);
              if (!profile) return label;
              const summary = this.phoneSummary(profile,origin);
              const [platform, ...rest] = summary.split(" · ");
              return label + " · " + (label.endsWith(platform) ? rest.join(" · ") : summary);
            });
            // Same destinations and scope can be read once, even in a house with many detectors.
            const targets = action ? sourceRoutes.flatMap(route => route[action.field] || []) : [];
            const signature = JSON.stringify([included,useDefault,sourceRoutes.length > 1,names,targets]);
            const title = routeRows.get(signature);
            if (title) {
              title.textContent += ", " + sourceLabels.get(source.key);
              continue;
            }
            const row = el("li"), heading = el("strong", sourceLabels.get(source.key));
            routeRows.set(signature, heading);
            const receivers = el("span",(useDefault ? t.defaultPhones + " · " : "") + (names.join(", ") || t.noSourcePhones));
            if (names.length > 1 && names.some(name => name.includes(" · "))) {
              receivers.replaceChildren();
              if (useDefault) receivers.append(el("small", t.defaultPhones));
              for (const phone of names) receivers.append(el("span",phone));
            }
            row.append(heading,receivers);
            if (!included) row.append(el("small", t.groupRemovedMember));
            this.showGroupAction(row, action, sourceRoutes);
            if (sourceRoutes.length > 1) row.append(el("small", t.overlappingAlertGroups));
            list.append(row);
          }
          results.replaceChildren(list.children.length ? list : el("p", t.choosePreviewMember));
        };
        fields.addEventListener("change", refresh);
        fields.addEventListener("input", refresh);
        refresh();
      }
      read = () => {
        const edited = profiles();
        return {kind, ...outputs(), phones:phones(), ...(Object.keys(edited).length || Object.keys(saved).length ? {phone_profiles:edited} : {}),
          ...(isGroup ? {operation:group ? "update" : "create", ...(group && {group_id:group.id}), name:name.value.trim(), members:members()} : {operation:"defaults"})};
      };
    }
    const error = el("p", "", "form-error"); error.setAttribute("role", "alert");
    const submit = el("button", isGroup ? t.reviewGroup : t.saveSettings, "button primary"); submit.type = "submit";
    // Cancel and save stay in reach at the bottom of a long form, as in the smoke group editor.
    const actions = el("div", undefined, "actions");
    actions.append(button(t.cancel, () => this.finishDialog()), submit);
    fields.append(actions);
    const send = async payload => {
      if (fields.disabled || detail !== this.detail) return;
      fields.disabled = true;
      try {
        await this._hass.callWS({type:"alarmmesh/hazard_routing", revision, ...payload});
        if (detail === this.detail) {
          if (isGroup) this.groupQuery = null;
          this.finishDialog();
        }
      } catch (err) {
        error.textContent = t[err?.code] || t.saveResultUnknown;
        fields.disabled = err?.code === "routing_changed";
        error.scrollIntoView?.({block:"nearest"});
      }
    };
    form.addEventListener("submit", event => {
      event.preventDefault();
      if (!this.data || fields.disabled || submit.disabled) return;
      detail.refresh?.();
      const payload = read();
      if (!isGroup) {send(payload); return;}
      if (!payload.name || !payload.members.length) {
        error.textContent = !payload.name ? t.invalid_name : t.groupEmptyChoice;
        const field = !payload.name ? name : fields.querySelector(".group-members");
        field.focus(); field.scrollIntoView?.({block:"start"}); return;
      }
      if (action) {
        const bindings = payload[action.field] || [];
        const duplicate = new Set(bindings.map(b => b.target)).size !== bindings.length ||
          (kind === "heat" && new Set(bindings.map(b => b.source)).size !== bindings.length);
        const unavailable = bindings.some(b => !action.choices.some(c => sameTarget(b,c.binding)) &&
          (!(group?.[action.field] || []).some(old => sameTarget(b,old)) ||
            JSON.stringify(payload.members) !== JSON.stringify(group?.members)));
        if (duplicate || unavailable) {
          error.textContent = duplicate ? t.groupDuplicateTarget : t[kind === "water" ? "valve_changed" : "control_changed"];
          outputBox.focus(); outputBox.scrollIntoView?.({block:"start"}); return;
        }
      }
      error.textContent = "";
      fields.dispatchEvent(new Event("change"));
      this.reviewGroup(form,payload.name,[[t.detectorKind,t[kind + "Title"]],
        [t.members, payload.members.map(id => sourceLabels.get(id)).join(", ")],
        [t.hazardPhones, payload.phones.map(id => this.routingPhoneName(id)).join(", ") || t.noGroupPhones]],
        fields.querySelector(".routing-preview"),() => send(payload),submit,this.groupImpact(kind,group,payload));
    });
    if (group) {
      const confirm = button(t.confirmDelete, () => send({operation:"delete", kind, group_id:group.id}));
      const verify = el("details", undefined, "group-delete");
      const summary = el("summary", t.groupDelete);
      confirm.classList.add("destructive");
      verify.append(summary, el("p", group.name+" · "+t.ct_groupOnly), el("p", t.removeGroupHelp), this.groupImpact(kind,group,null), button(t.cancel, () => {verify.open = false; summary.focus();}), confirm);
      fields.insertBefore(verify,actions);
    }
    const phoneBox = fields.querySelector(".group-phone-picker");
    phoneBox?.setAttribute("data-section","phones");
    if (isGroup) {
      const memberBox = fields.querySelector(".group-members");
      const columns = this.groupEditorColumns(fields,memberBox,phoneBox);
      const sections = [["members",t.groupDetectors,memberBox], ["phones",t.groupPhones,phoneBox]];
      if (outputBox) {
        sections.push(["outputs",kind === "heat" ? t.groupSirens : t.groupValve,outputBox]);
        columns.append(outputBox);
      }
      this.groupEditor(form,fields,name,kind,sections);
      actions.prepend(error);
    } else form.append(error);
    dialog.append(form);
  }
  groupForm(dialog, group) {
    const entry = this.data.entry_id, detail = this.detail;
    const groupId = group?.id || detail.creationId || (this.data.group_creation_id ? Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2,"0")).join("") : null);
    const original=group;group=this.detail.restoredDraft?.value || group;
    const signature = this.draftSignature();
    const t = this.t, revision = this.detail.restoredDraft?.revision ?? this.data.revision;
    dialog.append(el("h2", group?.name || t.newSmokeGroup));
    const form = el("form"); form.noValidate = true;
    const name = el("input"); name.id = "group-name"; name.name = "name"; name.value = group?.name || ""; name.maxLength = 64; name.required = true;
    const error = el("p", "", "form-error"); error.id = "group-error"; error.setAttribute("role", "alert"); name.setAttribute("aria-describedby", error.id);
    const memberBox = el("fieldset", undefined, "group-members");
    memberBox.append(el("legend", t.members)); form.append(memberBox);
    memberBox.dataset.section = "members";
    const initial = this.detail.initialSource;
    const selected = new Set(group?.members || (initial && this.data.sources.some(s=>s.entity_id===initial) ? [initial] : []));
    const choices = [...this.data.sources.map(s => ({id:s.entity_id, name:s.name || s.entity_id, note:s.area_name})),
      ...(group?.unselected || []).map(id => ({id, name:id, note:t.stale, missing:true}))];
    const memberChecks = new Map();
    for (const source of choices) {
      const row = el("label", undefined, "check");
      const check = el("input"); check.type = "checkbox"; check.name = "member"; check.value = source.id; check.checked = selected.has(source.id);
      memberChecks.set(source.id, check);
      const title = el("span"); title.append(el("strong", source.name));
      if (source.missing) row.dataset.stale = "true";
      if (source.note && !source.name.includes(source.note)) title.append(el("small", source.note));
      row.append(check, title); memberBox.append(row);
    }
    this.choicePicker(memberBox, t.groupSearchMember);
    if (group?.unselected.length) memberBox.append(el("p", t.hiddenReferences, "muted"));
    const linkingSection = el("section", undefined, "linking-section");
    const emptySounders = el("p", t.groupNoTargets, "muted");
    const toggleLabel = el("label", undefined, "check");
    const toggle = el("input"); toggle.type = "checkbox"; toggle.name = "link-enabled"; toggle.checked = Boolean(group?.linking?.enabled);
    toggleLabel.append(toggle, el("span", t.enableLink)); linkingSection.append(toggleLabel);
    const bindings = [];
    const sounders = this.sounderSources();
    const sounderIds = new Set(sounders.map(s => s.entity_id));
    const oldBindings = new Map((group?.linking?.bindings || []).map(b => [b.source,b]));
    const bindingSources = [...sounders, ...[...oldBindings.keys()].filter(id => !sounderIds.has(id)).map(entity_id => ({entity_id,name:entity_id}))];
    linkingSection.append(emptySounders);
    if (sounders.length > this.data.sources.length) linkingSection.append(el("p", t.reverseHelp));
    const availability = source => JSON.stringify([source.capability?.status, source.capability?.reason, source.capability?.controls]);
    for (const source of bindingSources) {
      const row = el("div", undefined, "binding-row");
      const oldBinding = oldBindings.get(source.entity_id);
      const field = { source, row, availability: availability(source), readBinding: this.renderSounderChoice(row, source, oldBinding) };
      const member = memberChecks.get(source.entity_id);
      field.show = current => {
        row.hidden = (!member?.checked && !source.key && sounderIds.has(source.entity_id)) ||
          (current.capability?.status !== "linkable" && !oldBinding && !field.readBinding());
      };
      field.show(source);
      member?.addEventListener("change", () => { field.show(field.source); });
      linkingSection.append(row); bindings.push(field);
    }
    this.detail.refreshSounders = () => {
      const confirmation = form.querySelector(".link-confirmation");
      const currentSounders = new Map(this.sounderSources().map(s => [s.entity_id,s]));
      for (const field of bindings) {
        const id = field.source.entity_id;
        const latest = currentSounders.get(id) || { entity_id: id };
        const signature = availability(latest);
        if (signature === field.availability) continue;
        const choice = field.readBinding();
        if (confirmation || form.querySelector(".group-review")) {
          if (confirmation && toggle.checked && choice && (field.source.key || selectedMembers().includes(id))) {
            confirmation.dataset.stale = "true";
            confirmation.querySelector(".confirm-ack").checked = false;
            error.textContent = t.control_changed;
          }
          continue;
        }
        const fieldFocused = this.shadowRoot.activeElement === field.row.querySelector('[name="link-target"]');
        const detailsOpen = field.row.querySelector("details")?.open;
        field.row.replaceChildren();
        field.readBinding = this.renderSounderChoice(field.row, latest, choice);
        field.availability = signature;
        field.source = {...latest,key:field.source.key};
        field.show(latest);
        const details = field.row.querySelector("details");
        if (details && detailsOpen) details.open = true;
        if (fieldFocused) field.row.querySelector('[name="link-target"]')?.focus();
      }
      updateActionSummary();
    };
    const originSection = el("section", undefined, "linking-section");
    const emptyOrigins = el("p", t.groupEmptyChoice, "muted");
    originSection.append(el("p", t.groupSmokeScope),emptyOrigins);
    const originRows = [];
    for (const source of choices) {
      const row = el("label", undefined, "check");
      const check = el("input"); check.type = "checkbox"; check.name = "origin"; check.value = source.id; check.checked = !group?.origins || group.origins.includes(source.id);
      row.append(check, el("span", source.name)); row.hidden = !selected.has(source.id); originSection.append(row); originRows.push(check);
      const member = memberChecks.get(source.id);
      member.addEventListener("change", () => { row.hidden = !member.checked; });
    }
    const phones = el("section", undefined, "group-phones-info");
    phones.append(el("h3",t.smokePhoneSettings));
    const settings = this.data.automation?.settings;
    const shared = settings?.enabled ? settings.recipients.filter(r => r.enabled).map(r => this.routingPhoneName(r.service)) : [];
    phones.append(el("strong", shared.join(", ") || (!settings ? t.guide_unknown : settings.enabled ? t.noSharedPhones : t.smokePhonesOff)),
      el("p",t.sharedSmokeHelp));
    form.append(phones);
    const columns = this.groupEditorColumns(form,memberBox,phones);
    const filterOrigins = this.groupLookup(originSection,originRows.map(input => input.parentElement),t.groupSearchMember);
    const filterSirens = this.groupLookup(linkingSection,bindings.map(field => field.row),t.groupFindSiren);
    const options = el("section", undefined, "group-configuration");
    options.dataset.section = "actions"; options.tabIndex = -1;
    const addOption = (section, title, enabled) => {
      const details = el("details", undefined, "group-option " + section + "-option");
      details.open = detail.section === section || (detail.section === "actions" && enabled);
      const summary = el("summary", title);
      const state = el("span");
      summary.append(state); details.append(summary); options.append(details);
      return {details,state};
    };
    const origins = addOption("origins", t.incidentSources, true);
    const linking = addOption("linking", t.linkedSirens, group?.linking?.enabled);
    const scripts = addOption("scripts", t.incidentActions, group?.actions?.enabled);
    linking.details.classList.add("advanced-options");
    origins.details.append(originSection); linking.details.append(linkingSection);
    columns.append(options);
    this.groupEditor(form,form,name,"smoke",[
      ["members",t.groupDetectors,memberBox], ["phones",t.groupPhones,phones], ["origins",t.groupActionsBy,origins.details],
      ["linking",t.groupSirens,linking.details], ["scripts",t.groupEffects,scripts.details],
    ]);
    const actionFields = this.actionFields(scripts.details, group?.actions);
    const updateActionSummary = () => {
      const members = selectedMembers();
      const count = originRows.filter(check => check.checked && memberChecks.get(check.value).checked).length;
      filterOrigins(); filterSirens();
      origins.state.textContent = count + " / " + members.length;
      emptyOrigins.hidden = Boolean(members.length);
      emptySounders.hidden = bindings.some(b => !b.row.hidden);
      toggleLabel.hidden = !emptySounders.hidden && !toggle.checked;
      const scriptEnabled = actionFields().enabled;
      for (const [option, active] of [[linking,toggle.checked], [scripts,scriptEnabled]]) {
        option.state.textContent = active ? t.enabled : t.disabled;
        option.state.dataset.enabled = String(active);
      }
    };
    const selectedMembers = () => [...memberChecks.values()].filter(c => c.checked).map(c => c.value);
    const selectedBindings = members => {
      const ids = new Set(members);
      return bindings.filter(b => ids.has(b.source.entity_id) || b.source.key || !sounderIds.has(b.source.entity_id))
        .map(b => b.readBinding()).filter(Boolean);
    };
    form.addEventListener("change", updateActionSummary);
    updateActionSummary();
    const readGroup = () => {
      const members = selectedMembers();
      return {name:name.value, members, origins:originRows.filter(c => c.checked && memberChecks.get(c.value).checked).map(c => c.value),
        linking:{enabled:toggle.checked, bindings:selectedBindings(members)}, actions:actionFields(), unselected:group?.unselected || []};
    };
    if (this.data.automation?.settings) phones.append(button(t.editSharedPhones, () => {
      if (form.querySelector(".group-readback") || !this.data) return;
      this.openDialog({kind:"settings", returnGroup:{entry, user:this._hass.user.id,
        id:original?.id, creationId:groupId, backToGuide:detail.backToGuide,
        draft:{revision, signature, value:readGroup()}}});
    }, "button edit-shared-phones"));
    const changes = el("div", undefined, "group-changes");
    const drawChanges = event => {
      if (!this.data || event?.target?.closest?.(".picker-controls, .link-confirmation, .group-review")) return;
      changes.replaceChildren();
      this.changeSummary(changes,"group",original || {},readGroup());
    };
    form.append(changes);
    form.addEventListener("change",drawChanges);
    name.addEventListener("input",drawChanges);
    form.addEventListener("click", event => {
      if (event.target.closest(".action-config button, .stale-binding button")) queueMicrotask(() => drawChanges());
    });
    drawChanges();
    const actions = el("div", undefined, "actions"); const save = el("button", t.reviewGroup, "button primary"); save.type = "submit";
    const comparable = value => {
      const ordered = xs => [...xs].sort();
      const members = ordered(value.members || []);
      const bindings = (value.linking?.bindings || []).map(b => [b.source,b.target,b.profile,b.identity].join("|")).sort();
      const scripts = phase => (value.actions?.[phase] || []).map(a => [a.entity_id,a.identity]);
      return JSON.stringify([value.name.trim(),members,ordered(value.origins || members),Boolean(value.linking?.enabled),bindings,Boolean(value.actions?.enabled),scripts("start"),scripts("recovery")]);
    };
    const write = async payload => {
      if (save.dataset.started || save.dataset.reopenRequired) return;
      save.dataset.started = "true";
      const submitted = comparable(readGroup());
      const showCheck = () => {
        save.dataset.reopenRequired = "true";
        if (!groupId || form.querySelector(".group-readback")) return;
        const section = el("section", undefined, "notice group-readback");
        const message = el("p", t.saveResultUnknown);
        message.setAttribute("role", "status");
        const check = button(t.checkGroup, async () => {
          if (check.disabled || !this.data) return;
          check.disabled = true;
          const generation = this.generation;
          try {
            const fresh = await this._hass.callWS({type:"alarmmesh/current"});
            if (!form.isConnected || this.detail !== detail || generation !== this.generation) return;
            if (!fresh.available || fresh.entry_id !== entry) { message.textContent = t.saveResultUnknown; return; }
            const saved = fresh.groups.find(g => g.id === groupId);
            message.textContent = saved && comparable(saved) === comparable(readGroup()) ? t.groupSaveVerified : t.groupSaveDifferent;
          } catch {message.textContent = t.saveResultUnknown;}
          finally {check.disabled = false;}
        }, "button check-group-save");
        const edited = () => { message.textContent = t.phonesSaveEdited; };
        form.addEventListener("input", edited); form.addEventListener("change", edited);
        section.append(message,check); form.append(section);
      };
      try {
        await this._hass.callWS({type:"alarmmesh/group", ...payload});
        if (!form.isConnected || this.detail !== detail) return;
        if (submitted !== comparable(readGroup())) {showCheck(); return;}
        this.groupQuery = null;
        this.clearDraft(); this.finishDialog();
      } catch (err) {
        if (!form.isConnected) return;
        error.textContent = t[err?.code] || t.error;
        if (!t[err?.code] || err.code === "conflict") showCheck();
      } finally {delete save.dataset.started;}
    };
    actions.append(error,button(t.cancel, () => this.finishDialog()), save); form.append(actions);
    form.addEventListener("submit", async event => {
      event.preventDefault();
      if (save.disabled || save.dataset.reopenRequired || save.dataset.started) return;
      if (form.querySelector(".request-confirmation,.link-confirmation")) { error.textContent = t.finishConfirmation; return; }
      if (!name.value.trim() || name.value.trim().length > 64) { error.textContent = t.invalid_name; name.setAttribute("aria-invalid", "true"); name.focus(); return; }
      name.removeAttribute("aria-invalid");
      const members = selectedMembers();
      const mapped = selectedBindings(members);
      const payload = { operation: original ? "update" : "create", ...(original ? { group_id: original.id } : groupId ? {creation_id:groupId} : {}), revision, name: name.value.trim(), members };
      const origins = originRows.filter(c => c.checked && members.includes(c.value)).map(c => c.value);
      if (group?.origins || origins.length !== members.length) payload.origins = origins;
      const actionValue = actionFields();
      if (group?.actions || actionValue.enabled || actionValue.start.length || actionValue.recovery.length) payload.actions = actionValue;
      if (group?.linking || toggle.checked || mapped.length) payload.linking = { enabled: toggle.checked, bindings: mapped };
      if (!this.data) { error.textContent = t.offline; return; }
      if (toggle.checked || actionValue.enabled) {
        if (!origins.length) { error.textContent = t.invalid_origins; return; }
        if (actionValue.enabled && !actionValue.start.length && !actionValue.recovery.length) { error.textContent = t.invalid_actions; return; }
        if (toggle.checked && (new Set([...members, ...mapped.map(b => b.source)]).size < 2 || !mapped.length || mapped.some(b => !b) || members.some(id => !this.data.sources.some(s => s.entity_id === id)))) { error.textContent = t.invalid_linking; return; }
        if (toggle.checked && mapped.some(binding => { const cap = this.sounderSources().find(s => s.entity_id === binding.source)?.capability; return cap?.status !== "linkable" || !cap.controls.some(c => c.target === binding.target && c.identity === binding.identity); })) { error.textContent = t.control_changed; return; }
        const restore = this.lockControls(form);
        const confirmation = el("section", undefined, "link-confirmation");
        const heading = el("h3", (toggle.checked ? t.confirmLink : t.confirmAutomation) + " · " + payload.name);
        heading.tabIndex = -1;
        confirmation.append(heading,this.groupImpact("smoke",original,payload));
        this.changeSummary(confirmation,"group",original || {},readGroup());
        if (toggle.checked) confirmation.append(el("p", t.commandNote));
        confirmation.append(el("p", t.smokePhoneSettings + " · " + this.smokeRecipientSummary()));
        confirmation.append(el("p", t.groupActionOrigins + " · " + origins.map(id => this.sourceName(id,true)).join(", ")));
        for (const destination of toggle.checked ? mapped : []) {
          const targetName = this.sounderSources().find(s => s.entity_id === destination.source)?.name || destination.source;
          for (const source of this.data.sources.filter(s => origins.includes(s.entity_id) && s.entity_id !== destination.source)) confirmation.append(el("p", `${source.name} → ${targetName} (${destination.target})`));
          const control = this.sounderSources().find(s => s.entity_id === destination.source)?.capability?.controls.find(c => c.target === destination.target && c.identity === destination.identity);
          confirmation.append(el("p", control?.safe_stop ? t.automation_stop_separate : t.no_safe_stop, "warning-text"));
        }
        if (actionValue.enabled) {
          confirmation.append(el("p", t.scriptConsequences));
          for (const phase of ["start", "recovery"]) for (const [index, action] of actionValue[phase].entries()) confirmation.append(el("p", `${t['phase_' + phase]} ${index + 1}: ${this.data.automation?.scripts.find(s => s.entity_id === action.entity_id)?.name || action.entity_id}`));
        }
        confirmation.append(el("p", t.physicalNotTested));
        const ackLabel = el("label", undefined, "check");
        const ack = el("input"); ack.type = "checkbox"; ack.className = "confirm-ack"; ackLabel.append(ack, el("span", t.acceptLink));
        const confirm = button(t.confirmEnable, async () => {
          if (confirmation.dataset.stale) { ack.checked = false; error.textContent = t.control_changed; return; }
          if(this.data?.revision!==revision){ack.checked=false;error.textContent=t.conflict;return;}
          if (!ack.checked) { error.textContent = t.linking_confirmation_required; ack.focus(); return; }
          if (!this.data) { error.textContent = t.offline; return; }
          confirm.disabled = true;
          await write({ ...payload, confirmed: true });
          confirm.disabled = Boolean(save.dataset.reopenRequired);
        }, "button primary confirm-linking");
        const offset = dialog.scrollTop;
        const footer = el("div", undefined, "actions");
        const back = button(t.back, () => {
          confirmation.remove(); actions.prepend(error); error.textContent = "";
          restore(); this.detail.refreshSounders();
          save.focus({preventScroll:true}); dialog.scrollTop = offset;
        });
        footer.append(error,back,confirm);
        confirmation.append(ackLabel,footer);
        form.append(confirmation); heading.focus(); heading.scrollIntoView?.({block:"start"}); return;
      }
      this.reviewGroup(form,payload.name,[
        [t.groupAlertType,t.smokeKind],
        [t.members,members.map(id => this.sourceName(id)).join(", ") || t.emptyGroup],
        [t.groupActionOrigins,origins.map(id => this.sourceName(id)).join(", ") || t.groupActionsNone],
        [t.smokePhoneSettings,this.smokeRecipientSummary()],[t.linkTogether,t.disabled],
        [t.incidentActions,t.disabled]
      ],null,async () => {
        save.disabled = true;
        await write(payload);
        save.disabled = Boolean(save.dataset.reopenRequired);
      },save,this.groupImpact("smoke",original,payload));
    });
    this.trackDraft(form,revision,readGroup);
    dialog.append(form);
  }
  renderSounderChoice(row, source, oldBinding) {
    const t = this.t, cap = source.capability;
    const controls = cap?.controls || [];
    const currentBinding = controls.find(c => c.target === oldBinding?.target && c.identity === oldBinding?.identity && c.profile === oldBinding?.profile);
    const stale = oldBinding && !currentBinding;
    const canChoose = cap?.status === "linkable";
    const fieldId = `binding-${source.entity_id}`;
    const savedFields = c => ({ source: c.source, target: c.target, profile: c.profile, identity: c.identity });
    const name = (source.key ? t.heatTitle + " · " : "") + this.sourceName(source.entity_id);
    let readBinding;
    if (controls.length <= 1) {
      const label = el("label", undefined, "check sound-choice");
      const check = el("input");
      check.type = "checkbox"; check.id = fieldId; check.name = "link-target";
      check.checked = Boolean(currentBinding);
      check.disabled = !controls.length || (!canChoose && !currentBinding);
      if (!canChoose && currentBinding) check.addEventListener("change", () => { check.disabled = !check.checked; });
      label.append(check, el("span", name));
      row.append(label);
      let kept = stale ? oldBinding : null;
      if (stale) {
        const warning = el("div", undefined, "stale-binding");
        const discard = () => { kept = null; warning.hidden = true; };
        warning.append(el("p", t.storedControlChanged), button(t.removeOldSounder, discard));
        row.append(warning);
        check.addEventListener("change", () => { if (check.checked) discard(); });
      }
      readBinding = () => check.checked && controls[0] ? savedFields(controls[0]) : kept;
    } else {
      // Replacing a stored identity (even at the same entity ID) requires
      // a distinct choice. Preserve the old binding until explicitly changed.
      const label = el("label", name);
      const select = el("select"); select.name = "link-target"; select.id = fieldId; label.htmlFor = fieldId;
      const empty = el("option", t.smokeOnlyRole); empty.value = ""; empty.selected = !oldBinding; select.append(empty);
      for (const control of controls) {
        const option = el("option", controls.length === 1 ? t.soundAlong : `${t.soundAlong} · ${control.target}`);
        option.value = control.target; option.disabled = !canChoose; option.selected = currentBinding === control; select.append(option);
      }
      if (stale) {
        const stored = el("option", t.storedControlChanged);
        stored.value = "stored"; stored.selected = true; select.append(stored);
      }
      row.append(label, select);
      readBinding = () => {
        if (select.value === "stored") return oldBinding;
        const choice = controls.find(c => c.target === select.value);
        return choice ? savedFields(choice) : null;
      };
    }
    const automatic = controls.every(c => c.safe_stop);
    const note = el("p", !canChoose ? (t[cap?.reason] || t.no_verified_profile)
      : automatic ? t.groupStopAuto : t.groupStopManual, "binding-help");
    note.id = `${fieldId}-help`;
    row.querySelector('[name="link-target"]').setAttribute("aria-describedby", note.id);
    row.append(note);
    if (cap) {
      const requirements = el("details");
      requirements.append(el("summary",t.technicalDetails));
      if (canChoose) requirements.append(el("p",automatic ? t.soundAutoStop : t.soundManualStop));
      requirements.append(el("p", t[cap.reason] || t.no_verified_profile), el("p", (source.model || t.unknown) + " · " + source.entity_id));
      for (const control of controls) requirements.append(el("p", control.target));
      row.append(requirements);
    }
    else row.append(el("small", t.storedSourceMissing, "warning-text"));
    return readBinding;
  }
  actionFields(parent, saved) {
    const t = this.t, section = el("section", undefined, "linking-section action-config");
    if (!this.data.automation?.scripts?.length && !saved?.enabled && !saved?.start?.length && !saved?.recovery?.length) {
      parent.append(el("p", t.groupNoScripts, "muted"));
      return () => ({enabled:false,start:[],recovery:[]});
    }
    section.append(el("p", t.scriptConsequences));
    const enabled = this.checkField(section, t.enableActions, saved?.enabled, "actions-enabled");
    const lists = {};
    for (const phase of ["start", "recovery"]) {
      const items = (saved?.[phase] || []).map(b => ({ ...b }));
      const area = el("div"); area.dataset.phase = phase;
      section.append(el("h3", t['phase_' + phase]), area);
      const draw = focusIndex => {
        area.replaceChildren();
        for (const [index, binding] of items.entries()) {
          const row = el("div", undefined, "action-row"), select = el("select"); select.setAttribute("aria-label", `${t['phase_' + phase]} ${index + 1}`);
          const empty = el("option", t.chooseScript); empty.value = ""; select.append(empty);
          const current = this.data?.automation?.scripts.find(s => s.entity_id === binding.entity_id && s.identity === binding.identity);
          for (const script of this.data?.automation?.scripts || []) { const option = el("option", script.name); option.value = script.entity_id; option.selected = script === current; select.append(option); }
          if (binding.entity_id && !current) { const name = this.data?.automation?.scripts.find(s => s.entity_id === binding.entity_id)?.name || binding.entity_id; const option = el("option", `${name} · ${t.script_changed}`); option.value = `stored:${binding.entity_id}`; option.selected = true; select.append(option); }
          select.addEventListener("change", () => { const script = this.data?.automation?.scripts.find(s => s.entity_id === select.value); if (script) items[index] = { entity_id: script.entity_id, identity: script.identity }; else if (!select.value) items[index] = { entity_id: "", identity: "" }; draw(index); });
          const test = button(t.testScript, () => { const b = items[index]; const script = this.data?.automation?.scripts.find(s => s.entity_id === b?.entity_id && s.identity === b.identity); if (script) this.confirmRequest(section, { actionKind: "script", target: b.entity_id, identity: b.identity, name: script.name }); });
          test.disabled = !current;
          const up = button(t.moveUp, () => { [items[index - 1], items[index]] = [items[index], items[index - 1]]; draw(index - 1); }); up.disabled = index === 0;
          const down = button(t.moveDown, () => { [items[index + 1], items[index]] = [items[index], items[index + 1]]; draw(index + 1); }); down.disabled = index === items.length - 1;
          for (const [node, title] of [[up, t.moveUp], [down, t.moveDown], [test, t.testScript]]) node.setAttribute("aria-label", `${title}: ${current?.name || binding.entity_id || t.chooseScript}, ${t['phase_' + phase]} ${index + 1}`);
          row.append(el("span", `${index + 1}.`), select,
            up, down,
            button(t.removeAction, () => { items.splice(index, 1); draw(Math.min(index, items.length - 1)); }),
            test);
          if (binding.entity_id && !current) row.append(el("small", t.script_changed, "warning-text"));
          area.append(row);
        }
        if (focusIndex !== undefined) { if (items.length) area.querySelectorAll("select")[focusIndex]?.focus(); else add.focus(); }
      };
      const add = button(t.addScript, () => { if (items.length < 20) { items.push({ entity_id: "", identity: "" }); draw(items.length - 1); } }); section.append(add);
      lists[phase] = items; draw();
    }
    parent.append(section);
    return () => ({ enabled: enabled.checked, start: lists.start.map(b => ({ ...b })), recovery: lists.recovery.map(b => ({ ...b })) });
  }
};
