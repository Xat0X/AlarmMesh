import { hazardKeys, hazardIcons, kindIcons, stateIcons, worstState, hazardData, el, icon, button } from "./ui.js?v=beta26";

export const withGroups = Base => class extends Base {
  renderGroups(main, collectionTitle) {
    const t = this.t, data = this.data;
    const groupKinds = Object.keys(hazardKeys).filter(kind => hazardData(data, kind)?.sources.length);
    const create = el("div", undefined, "group-choices");
    if (data.sources.length || !groupKinds.length) create.append(
      button(groupKinds.length ? t.newSmokeGroup : t.newGroup, () => this.openDialog({kind:"edit", group:null}), "button primary"));
    const hazardGroups = data.hazard_groups || [];
    for (const kind of groupKinds) {
      create.append(button(t[kind + "NewGroup"],
        () => this.openDialog({kind:"hazardRouting", mode:"group", hazard:kind})));
    }
    if (create.children.length > 1) {
      const chooser = el("details", undefined, "group-create");
      chooser.open = !data.groups.length && !hazardGroups.length;
      const summary = el("summary", t.newGroup);
      summary.dataset.sticky = "group-create";
      chooser.append(summary, create); collectionTitle.append(chooser);
    } else collectionTitle.append(create);
    if (!data.groups.length && !hazardGroups.length) main.append(el("p", t.noGroups, "notice"));
    const cards = el("div", undefined, "cards group-cards");
    const settings = data.automation?.settings;
    // Each card shows its detectors and phones side by side, each with its own edit button.
    for (const group of data.groups) {
      const card = el("section", undefined, "card smoke-group group-card");
      const members = data.sources.filter(s => group.members.includes(s.entity_id));
      // An unreachable member marks the card even while the group itself reports no smoke.
      card.dataset.state = worstState([this.sourceState(group.result), ...members.map(s => this.sourceState(s))]);
      const kind = el("span",t.smokeKind,"group-kind"); kind.prepend(icon(kindIcons.smoke));
      const head = el("div", undefined, "group-head");
      head.append(kind, el("h3", group.name), this.badge(group.result));
      card.append(head);
      if (group.unselected.length) card.append(el("p", `${group.unselected.length} · ${t.stale}`, "warning-text"));
      const lists = el("div", undefined, "group-lists");
      lists.append(this.groupMembers(group.name, members.map(s => ({name:s.name || s.entity_id, note:s.area_name,
        state:this.sourceState(s), label:t[s.status]})), () => this.openDialog({kind:"edit", group, section:"members"}), "group-members-" + group.id));
      lists.append(this.groupPhones(group.name, settings ? settings.recipients.filter(r => r.enabled).map(r => this.routingPhoneName(r.service)) : [],
        settings && !settings.enabled ? t.smokePhonesOff : t.sharedSmokePhonesNote, () => this.openDialog({kind:"settings"}), "group-phones-" + group.id, Boolean(settings)));
      card.append(lists);
      // Each setting opens the editor at its own section instead of behind "Optional actions".
      const options = el("div", undefined, "group-options");
      for (const [section, label, state] of [["linking", t.linkTogether, t[group.linking_status || "disabled"]],
        ["scripts", t.incidentActions, t[group.actions?.enabled ? "enabled" : "disabled"]]]) {
        const option = button(`${label}: ${state}`, () => this.openDialog({kind:"edit", group, section}), "group-option-link");
        option.setAttribute("aria-label", `${label}: ${state} · ${t.edit} · ${group.name}`);
        option.dataset.sticky = `group-${section}-${group.id}`;
        options.append(option);
      }
      card.append(options);
      const actions = el("div",undefined,"group-card-actions");
      actions.append(button(t.edit,() => this.openDialog({kind:"edit",group})),
        button(t.groupDetails,() => this.openDialog({kind:"group",id:group.id})));
      if (members.length && !this.hasLiveAlarm(data)) {
        const practice = button(t.silentDrill, () => this.openDialog(members.length === 1
          ? {kind:"route", id:members[0].entity_id}
          : {kind:"drill", groupId:group.id, smoke:true}));
        practice.setAttribute("aria-label", t.silentDrill + " · " + group.name);
        practice.dataset.sticky = "practice-" + group.id;
        practice.prepend(icon("map-marker-path"));
        actions.append(practice);
      }
      card.append(actions);
      cards.append(card);
    }
    for (const group of hazardGroups) {
      const card = el("section", undefined, "card");
      card.classList.add("hazard-group", "group-card");
      const kind = el("span", t[group.kind + "Title"], "group-kind"); kind.prepend(icon(kindIcons[group.kind] || hazardIcons[group.kind]));
      const sources = hazardData(data, group.kind)?.sources || [];
      const members = sources.filter(s => group.members.includes(s.key)).map(s => ({...s, kind:group.kind}));
      const states = members.map(s => this.sourceState(s));
      card.dataset.state = worstState(states);
      const head = el("div", undefined, "group-head");
      const reading = members.find(s => this.sourceState(s) === card.dataset.state);
      head.append(kind, el("h3", group.name), this.stateChip(card.dataset.state,
        reading ? t[group.kind + "_" + reading.state] : t.floorAllOk));
      card.append(head);
      const missing = group.members.filter(id => !sources.some(s => s.key === id));
      if (missing.length) card.append(el("p", missing.length + " · " + t.routingUnselected, "warning-text"));
      const edit = section => this.openDialog({kind:"hazardRouting", mode:"group", hazard:group.kind, group, section});
      const lists = el("div", undefined, "group-lists");
      lists.append(this.groupMembers(group.name, members.map(s => ({name:s.name || s.key, note:s.area,
        state:this.sourceState(s), label:t[group.kind + "_" + s.state]})), () => edit("members"), "group-members-" + group.id));
      lists.append(this.groupPhones(group.name, group.phones.map(id => this.routingPhoneName(id)), null, () => edit("phones"), "group-phones-" + group.id, true));
      card.append(lists);
      const actions = el("div", undefined, "group-card-actions");
      actions.append(button(t.edit, () => this.openDialog({kind:"hazardRouting", mode:"group", hazard:group.kind, group})));
      const action = this.groupAction(group.kind);
      if (action) actions.append(button(action.title + " · " + (group[action.field]?.length || t.actionOff), () => edit("outputs")));
      if (!this.hasLiveAlarm(data) && members.length) {
        const practice = button(t.silentDrill, () => this.openDialog(members.length === 1
          ? {kind:"coDrill", hazard:group.kind, id:members[0].key}
          : {kind:"drill", groupId:group.id}));
        practice.setAttribute("aria-label", t.silentDrill + " · " + group.name);
        practice.dataset.sticky = "practice-" + group.id;
        practice.prepend(icon("map-marker-path"));
        actions.append(practice);
      }
      card.append(actions);
      cards.append(card);
    }
    main.append(cards);
    if (data.automation?.settings && data.sources.length) {
      const shared = button("", () => this.openDialog({kind:"settings"}), "shared-phones-link");
      const label = el("span");
      label.append(el("strong", t.smokePhoneSettings), el("small", this.smokeRecipientSummary()));
      shared.append(icon("cellphone"), label, icon("chevron-right"));
      shared.dataset.sticky = "shared-smoke-phones";
      cards.before(shared);
    }
  }
  groupList(kind, title, count, editLabel, groupName, edit, sticky) {
    const box = el("section", undefined, "group-list");
    box.dataset.list = kind;
    const head = el("div", undefined, "group-list-head");
    const heading = el("h4", title); heading.append(el("span", String(count), "group-list-count"));
    // The visible word stays short; the accessible name says which list of which group changes.
    const change = button(this.t.changeShort, edit, "group-edit-link");
    change.prepend(icon("pencil-outline"));
    change.setAttribute("aria-label", `${editLabel} · ${groupName}`);
    change.dataset.sticky = sticky;
    head.append(heading, change);
    box.append(head);
    return box;
  }
  groupMembers(groupName, rows, edit, sticky) {
    const t = this.t, box = this.groupList("detectors", t.groupDetectors, rows.length, t.editDetectors, groupName, edit, sticky);
    if (!rows.length) { box.append(el("p", t.noGroupDetectors, "group-list-empty")); return box; }
    const list = el("ul");
    const shown = rows.length > 6 ? 5 : rows.length;
    for (const row of rows.slice(0, shown)) {
      const item = el("li");
      item.dataset.state = row.state;
      const copy = el("span");
      copy.append(el("strong", row.name));
      if (row.note && row.note !== row.name) copy.append(el("small", row.note));
      item.append(icon(row.state === "ok" ? "circle-small" : stateIcons[row.state]), copy);
      if (row.state !== "ok") item.append(this.stateChip(row.state, row.label));
      list.append(item);
    }
    if (rows.length > shown) list.append(el("li", "+" + (rows.length - shown) + " " + t.detectors, "group-list-more"));
    box.append(list);
    return box;
  }
  groupPhones(groupName, names, note, edit, sticky, editable) {
    const t = this.t, box = this.groupList("phones", t.groupPhones, names.length, t.editPhones, groupName, edit, sticky);
    if (!editable) box.querySelector(".group-edit-link").remove();
    if (!names.length) box.append(el("p", t.noGroupPhones, "group-list-empty"));
    else {
      const list = el("ul");
      for (const name of names) { const item = el("li"); item.append(icon("cellphone"), el("strong", name)); list.append(item); }
      box.append(list);
    }
    if (note) box.append(el("p", note, "group-list-note"));
    return box;
  }
  reviewGroup(form, title, rows, preview, confirm, trigger) {
    if (form.querySelector(".group-review")) return;
    const restore = this.lockControls(form);
    const review = el("section", undefined, "group-review");
    const heading = el("h3", this.t.reviewGroup + " · " + title);
    heading.tabIndex = -1;
    review.append(heading);
    const list = el("dl");
    for (const [label, value] of rows) list.append(el("dt",label),el("dd",value));
    review.append(list);
    if (preview) review.append(preview.cloneNode(true));
    form.classList.add("reviewing-group");
    const close = () => {review.remove(); form.classList.remove("reviewing-group"); restore(); trigger.focus();};
    const save = button(this.t.save, async () => {
      if (!this.data || save.disabled) return;
      close(); await confirm();
    }, "button primary save-reviewed-group");
    review.append(button(this.t.back, close), save);
    form.append(review); heading.focus();
  }
  choicePicker(box, searchLabel) {
    const t = this.t;
    box.classList.add("choice-picker");
    const controls = el("div", undefined, "picker-controls");
    const search = el("input");
    search.type = "search"; search.placeholder = searchLabel; search.setAttribute("aria-label", searchLabel);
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
      return {row, input, text:[label.textContent, ...words, input.value].join(" ").toLocaleLowerCase()};
    });
    const refresh = () => {
      const query = search.value.trim().toLocaleLowerCase();
      const live = choices.filter(choice => choice.row.parentNode === box);
      let visible = 0;
      for (const {row, input, text} of live) {
        row.hidden = !text.includes(query) || (only.getAttribute("aria-pressed") === "true" && !input.checked);
        if (!row.hidden) visible++;
        else if (row.contains(this.shadowRoot.activeElement)) only.focus();
      }
      count.textContent = t.chosenCount.replace("{count}", String(live.filter(choice => choice.input.checked).length));
      empty.hidden = visible > 0 || !live.length;
      controls.hidden = !live.length;
    };
    for (const {input} of choices) input.addEventListener("change", refresh);
    search.addEventListener("input", refresh);
    controls.append(search, only, count);
    box.insertBefore(controls, choices[0]?.row || null); box.append(empty);
    refresh();
    return refresh;
  }
  groupEditorColumns(container, memberBox, phoneBox) {
    const columns = el("div", undefined, "group-editor-columns");
    container.insertBefore(columns, memberBox);
    columns.append(memberBox, phoneBox);
  }
  sounderSources() {
    return [...this.data.sources, ...(this.data.heat?.sources || []).filter(s => s.entity_id && s.capability?.status === "linkable")];
  }
  groupAction(kind) {
    if (kind === "heat") return {field:"sirens", title:this.t.linkedSirens, help:this.t.heatLinkHelp,
      empty:this.t.noSirens, choices:this.data.sources.flatMap(s => s.capability?.status === "linkable"
        ? s.capability.controls.map(({source,target,profile,identity,safe_stop}) => ({
            binding:{source,target,profile,identity},
            name:this.sourceName(source,true) + " · " + (safe_stop ? this.t.heatStop : this.t.soundManualStop)
          })) : [])};
    if (kind === "water") return {field:"valves", title:this.t.closeWater, help:this.t.valveHelp,
      empty:this.t.noValves, choices:(this.data.valve_choices || []).map(c => ({...c,
        name:[...new Set([c.name,c.area,c.binding.target].filter(Boolean))].join(" · ")}))};
  }
  showGroupAction(parent, action, routes) {
    if (!action) return;
    const names = new Map();
    for (const route of routes) for (const binding of route[action.field] || []) {
      const match = action.choices.find(c => c.binding.identity === binding.identity && c.binding.target === binding.target);
      names.set(binding.target, match?.name || binding.target + " · " + this.t.unavailable);
    }
    parent.append(el("p", action.title + " · " + ([...names.values()].join(", ") || this.t.actionOff)));
  }
  hazardRoutingForm(dialog, detail) {
    const t = this.t, data = this.data, kind = detail.hazard, group = detail.group;
    const revision = data.routing_revision, preferences = data.phone_preferences;
    const isGroup = detail.mode === "group", isPreferences = detail.mode === "preferences";
    const title = isPreferences ? t.phoneOptions : isGroup ? (group?.name || t[kind + "NewGroup"]) :
      t[kind + "Title"] + " · " + t.defaultPhones;
    const heading = el("h2", title);
    if (kind) heading.prepend(icon(hazardIcons[kind]));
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
        line.append(input, el("span", label)); box.append(line); inputs.push(input);
      }
      if (members) {
        box.classList.add("group-members");
        this.choicePicker(box, t.searchMembers);
      }
      fields.append(box);
      return () => inputs.filter(input => input.checked).map(input => input.value);
    };
    const textField = (label, value, maxLength) => {
      const line = el("label", label), input = el("input");
      input.type = "text"; input.value = value; input.maxLength = maxLength;
      line.append(input); fields.append(line); return input;
    };
    let read, sourceLabels;
    const action = isGroup && this.groupAction(kind);
    let outputs = () => ({});
    if (isPreferences) {
      const urgent = checklist(t.urgentKinds, Object.keys(hazardKeys).map(k => [k, t[k + "Title"]]), preferences.urgent_kinds);
      const privacy = checklist(t.lockScreen, [["private", t.hideDetails]], preferences.private_alerts ? ["private"] : []);
      const path = textField(t.dashboardPath, preferences.phone_dashboard, 160);
      path.placeholder = "/dashboard-home/alarms";
      read = () => ({operation:"preferences", urgent_kinds:urgent(), private_alerts:Boolean(privacy().length), phone_dashboard:path.value.trim()});
    } else {
      const hazard = hazardData(data, kind) || {sources:[], configured_phones:[]};
      let name, members;
      if (isGroup) {
        fields.append(el("p", t.groupPhoneHelp));
        name = textField(t.name, group?.name || "", 64); name.required = true;
        sourceLabels = new Map(hazard.sources.map(s => [s.key, [...new Set([s.name || s.key, s.area].filter(Boolean))].join(" · ")]));
        for (const id of group?.members || []) if (!sourceLabels.has(id)) sourceLabels.set(id, id + " · " + t.routingUnselected);
        members = checklist(kind === "heat" ? t.heatOrigins : t.members, sourceLabels, group?.members || [], true);
        if (action) {
          const saved = group?.[action.field] || [];
          const choices = [...action.choices];
          for (const binding of saved) {
            if (!choices.some(c => c.binding.target === binding.target && c.binding.identity === binding.identity))
              choices.push({binding, name:binding.target + " · " + t.unavailable});
          }
          const key = b => b.target + "|" + b.identity;
          const chosen = checklist(action.title, choices.map(c => [key(c.binding), c.name]), saved.map(key));
          const box = fields.lastElementChild;
          box.dataset.section = "outputs";
          box.append(el("p", choices.length ? action.help : action.empty));
          outputs = () => {
            const ids = chosen();
            return ids.length || saved.length ? {[action.field]:choices.filter(c => ids.includes(key(c.binding))).map(c => c.binding)} : {};
          };
        }
      } else {
        fields.append(el("p", t.defaultPhoneHelp));
      }
      const selected = isGroup ? group?.phones || [] : hazard.configured_phones || [];
      const available = (data.automation?.recipients || []).map(p => [p.service, p.name]);
      for (const id of selected) if (!available.some(([service]) => service === id)) {
        available.push([id, this.routingPhoneName(id) + " · " + t.unavailable]);
      }
      const phoneBox = el("fieldset", undefined, "group-phone-picker");
      phoneBox.append(el("legend", t.hazardPhones));
      const inherited = preferences?.inherited?.[kind] || {};
      const defaults = preferences?.profiles?.[kind] || {};
      const saved = isGroup ? group?.phone_profiles || {} : defaults;
      const editors = new Map(), inputs = [];
      const effectiveDefault = id => (isGroup && defaults[id]) || inherited[id];
      for (const [id, label] of available) {
        const row = el("div", undefined, "recipient-row");
        const chosen = this.checkField(row, label, selected.includes(id), "group-phone");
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
          const selectPhone = () => { settings.hidden = settings.disabled = !chosen.checked; };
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
      const profiles = () => Object.fromEntries(phones().map(id => [id, editors.get(id)?.()]).filter(([, p]) => p));
      if (!available.length) phoneBox.append(el("p", t.noCompanionPhones));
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
        const refresh = () => {
          const selectedMembers = new Set(members()), chosenPhones = phones();
          const draft = {...outputs(), members:[...selectedMembers], phones:chosenPhones, phone_profiles:profiles()};
          const routes = (data.hazard_groups || []).filter(g => g.kind === kind).map(g => g.id === group?.id ? draft : g);
          if (!group) routes.push(draft);
          const list = el("ul");
          for (const source of hazard.sources) {
            const included = selectedMembers.has(source.key);
            if (!included && !group?.members.includes(source.key)) continue;
            const useDefault = !included && !otherPhones.has(source.key);
            const routed = useDefault ? hazard.configured_phones || [] :
              [...new Set([...(otherPhones.get(source.key) || []), ...(included ? chosenPhones : [])])];
            const sourceRoutes = routes.filter(g => g.members.includes(source.key));
            const names = routed.map(id => {
              const label = phoneLabels.get(id) || this.routingPhoneName(id) + " · " + t.unavailable;
              const fallback = effectiveDefault(id);
              const options = sourceRoutes.filter(g => g.phones.includes(id))
                .map(g => g.phone_profiles?.[id]);
              const inheritedCritical = fallback?.critical && options.includes(undefined);
              const own = options.find(p => p?.critical) || (inheritedCritical ? undefined : options.find(Boolean));
              const profile = this.privateSound(own || fallback);
              return profile ? label + " · " + this.phoneSummary(profile, own ? "group" : "default") : label;
            });
            const row = el("li");
            row.append(el("strong", sourceLabels.get(source.key)), el("span",
              (useDefault ? t.defaultPhones + " · " : "") + (names.join(", ") || t.noSourcePhones)));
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
    actions.append(button(t.cancel, () => this.closeDialog()), submit);
    fields.append(actions);
    const send = async payload => {
      if (fields.disabled || detail !== this.detail) return;
      fields.disabled = true;
      try {
        await this._hass.callWS({type:"alarmmesh/hazard_routing", revision, ...payload});
        if (detail === this.detail) this.closeDialog();
      } catch (err) {
        error.textContent = t[err.code] || t.saveResultUnknown;
        fields.disabled = err.code === "routing_changed";
      }
    };
    form.addEventListener("submit", event => {
      event.preventDefault();
      if (!this.data || fields.disabled || submit.disabled) return;
      const payload = read();
      if (!isGroup) {send(payload); return;}
      if (!payload.name || !payload.members.length) {
        error.textContent = t[!payload.name ? "invalid_name" : "invalid_members"]; return;
      }
      error.textContent = "";
      fields.dispatchEvent(new Event("change"));
      this.reviewGroup(form,payload.name,[[t.detectorKind,t[kind + "Title"]],
        [t.members, payload.members.map(id => sourceLabels.get(id)).join(", ")],
        [t.hazardPhones, payload.phones.map(id => this.routingPhoneName(id)).join(", ") || t.noGroupPhones]],
        fields.querySelector(".routing-preview"),() => send(payload),submit);
    });
    if (group) {
      const confirm = button(t.confirmDelete, () => send({operation:"delete", kind, group_id:group.id}));
      const verify = el("div"); verify.hidden = true;
      verify.append(el("p", t.removeGroupHelp), confirm);
      fields.append(button(t.remove, () => {verify.hidden = false; confirm.focus();}), verify);
    }
    if (isGroup) this.groupEditorColumns(fields,fields.querySelector(".group-members"),fields.querySelector(".group-phone-picker"));
    fields.querySelector(".group-members")?.setAttribute("data-section", "members");
    fields.querySelector(".group-phone-picker")?.setAttribute("data-section", "phones");
    form.append(error); dialog.append(form);
  }
  groupForm(dialog, group) {
    const entry = this.data.entry_id, detail = this.detail;
    const groupId = group?.id || detail.creationId || (this.data.group_creation_id ? Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2,"0")).join("") : null);
    const original=group;group=this.detail.restoredDraft?.value || group;
    const signature = this.draftSignature();
    const t = this.t, revision = this.detail.restoredDraft?.revision ?? this.data.revision;
    dialog.append(el("h2", group?.name || t.newSmokeGroup), el("p", t.smokeKind, "group-kind"));
    const form = el("form"); form.noValidate = true;
    const label = el("label", t.name); label.htmlFor = "group-name";
    const name = el("input"); name.id = "group-name"; name.name = "name"; name.value = group?.name || ""; name.maxLength = 64; name.required = true;
    const error = el("p", "", "form-error"); error.id = "group-error"; error.setAttribute("role", "alert"); name.setAttribute("aria-describedby", error.id);
    const memberBox = el("fieldset", undefined, "group-members");
    memberBox.append(el("legend", t.members)); form.append(label, name, memberBox);
    memberBox.dataset.section = "members";
    const selected = new Set(group?.members || []);
    const choices = [...this.data.sources.map(s => ({ id: s.entity_id, name: s.name, note: s.area_name || t.noRoom })), ...(group?.unselected || []).map(id => ({ id, name: id, note: t.stale }))];
    for (const source of choices) {
      const row = el("label", undefined, "check");
      const check = el("input"); check.type = "checkbox"; check.name = "member"; check.value = source.id; check.checked = selected.has(source.id);
      const title = el("span"); title.append(el("strong", source.name), el("small", source.note)); row.append(check, title); memberBox.append(row);
    }
    this.choicePicker(memberBox, t.searchMembers);
    if (group?.unselected.length) memberBox.append(el("p", t.hiddenReferences, "muted"));
    const linkingSection = el("section", undefined, "linking-section");
    linkingSection.append(el("h3", t.linkTogether), el("p", t.linkIntro));
    const toggleLabel = el("label", undefined, "check");
    const toggle = el("input"); toggle.type = "checkbox"; toggle.name = "link-enabled"; toggle.checked = Boolean(group?.linking?.enabled);
    toggleLabel.append(toggle, el("span", t.enableLink)); linkingSection.append(toggleLabel);
    const bindings = [];
    const sounders = this.sounderSources();
    const bindingSources = [...sounders, ...(group?.linking?.bindings || []).filter(b => !sounders.some(s => s.entity_id === b.source)).map(b => ({ entity_id: b.source, name: b.source }))];
    linkingSection.append(el("h4", t.linkedSirens));
    if (sounders.length > this.data.sources.length) linkingSection.append(el("p", t.reverseHelp));
    const availability = source => JSON.stringify([source.capability?.status, source.capability?.reason, source.capability?.controls]);
    for (const source of bindingSources) {
      const row = el("div", undefined, "binding-row");
      const oldBinding = group?.linking?.bindings.find(b => b.source === source.entity_id);
      const field = { source, row, availability: availability(source), readBinding: this.renderSounderChoice(row, source, oldBinding) };
      row.hidden = !selected.has(source.entity_id) && !source.key && !oldBinding;
      for (const check of form.querySelectorAll('input[name="member"]')) if (check.value === source.entity_id) check.addEventListener("change", () => { row.hidden = !check.checked; });
      linkingSection.append(row); bindings.push(field);
    }
    this.detail.refreshSounders = () => {
      const confirmation = form.querySelector(".link-confirmation");
      for (const field of bindings) {
        const id = field.source.entity_id;
        const latest = this.sounderSources().find(source => source.entity_id === id) || { entity_id: id };
        const signature = availability(latest);
        if (signature === field.availability) continue;
        const choice = field.readBinding();
        if (confirmation) {
          if (toggle.checked && choice && (field.source.key || selectedMembers().includes(id))) {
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
        const details = field.row.querySelector("details");
        if (details && detailsOpen) details.open = true;
        if (fieldFocused) field.row.querySelector('[name="link-target"]')?.focus();
      }
    };
    const originSection = el("section", undefined, "linking-section");
    originSection.append(el("h3", t.incidentSources), el("p", t.incidentSourceNote));
    const originRows = [];
    for (const source of choices) {
      const row = el("label", undefined, "check");
      const check = el("input"); check.type = "checkbox"; check.name = "origin"; check.value = source.id; check.checked = !group?.origins || group.origins.includes(source.id);
      row.append(check, el("span", source.name)); row.hidden = !selected.has(source.id); originSection.append(row); originRows.push(check);
      for (const member of form.querySelectorAll('[name="member"]')) if (member.value === source.id) member.addEventListener("change", () => { row.hidden = !member.checked; });
    }
    const advanced = el("details", undefined, "advanced-options");
    const phones = el("section", undefined, "group-phones-info");
    phones.append(el("h3",t.smokePhoneSettings),el("strong",this.smokeRecipientSummary()),el("p",t.sharedSmokeHelp));
    form.append(phones);
    this.groupEditorColumns(form,memberBox,phones);
    advanced.open = Boolean(group?.linking?.enabled || group?.actions?.enabled || this.detail.section);
    const advancedSummary=el("summary",t.optionalActions);advanced.append(advancedSummary);
    const originsDetails=el('details',undefined,'group-option origins-option');originsDetails.append(el('summary',t.incidentSources),originSection);
    const linkingDetails=el('details',undefined,'group-option linking-option');linkingDetails.open=Boolean(group?.linking?.enabled);linkingDetails.append(el('summary',t.linkTogether),linkingSection);
    advanced.append(originsDetails,linkingDetails);
    form.append(advanced);
    const scriptsDetails=el('details',undefined,'group-option scripts-option');scriptsDetails.open=Boolean(group?.actions?.enabled);scriptsDetails.append(el('summary',t.incidentActions));advanced.append(scriptsDetails);
    // A shortcut from a group card opens its own section; renderDialog moves focus to it.
    const sections = {actions:advanced, origins:originsDetails, linking:linkingDetails, scripts:scriptsDetails};
    for (const [key, node] of Object.entries(sections)) node.dataset.section = key;
    if (sections[this.detail.section]) sections[this.detail.section].open = true;
    const actionFields = this.actionFields(scriptsDetails, group?.actions);
    const updateActionSummary=()=>{advancedSummary.textContent=`${t.optionalActions} · ${t.linkTogether}: ${t[toggle.checked?'enabled':'disabled']} · ${t.incidentActions}: ${t[actionFields().enabled?'enabled':'disabled']}`;};
    form.addEventListener('change',updateActionSummary);updateActionSummary();
    const selectedMembers = () => [...form.querySelectorAll('[name="member"]')].filter(c => c.checked).map(c => c.value);
    const selectedBindings = members => bindings.filter(b => members.includes(b.source.entity_id) || b.source.key || !sounders.some(s => s.entity_id === b.source.entity_id)).map(b => b.readBinding()).filter(Boolean);
    const readGroup = () => {
      const members = selectedMembers();
      return { name: name.value, members, origins: originRows.filter(c => c.checked && members.includes(c.value)).map(c => c.value),
        linking: { enabled: toggle.checked, bindings: selectedBindings(members) }, actions: actionFields(), unselected: group?.unselected || [] };
    };
    if (this.data.automation?.settings) phones.append(button(t.editSharedPhones, () => {
      if (form.querySelector(".group-readback") || !this.data) return;
      this.openDialog({kind:"settings", returnGroup:{entry, user:this._hass.user.id,
        id:original?.id, creationId:groupId, draft:{revision, signature, value:readGroup()}}});
    }, "button edit-shared-phones"));
    const changes=el("div");form.append(changes);const drawChanges=()=>{changes.replaceChildren();this.changeSummary(changes,"group",original || {},readGroup());};form.addEventListener("change",drawChanges);form.addEventListener("input",drawChanges);form.addEventListener("click",()=>queueMicrotask(drawChanges));drawChanges();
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
        this.clearDraft(); this.closeDialog();
      } catch (err) {
        if (!form.isConnected) return;
        error.textContent = t[err?.code] || t.error;
        if (!t[err?.code] || err.code === "conflict") showCheck();
      } finally {delete save.dataset.started;}
    };
    actions.append(button(t.cancel, () => this.closeDialog()), save); form.append(error, actions);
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
        this.changeSummary(confirmation,"group",original || {},readGroup());
        confirmation.append(el("h3", toggle.checked ? t.confirmLink : t.confirmAutomation), el("p", t.commandNote));
        confirmation.append(el("p", t.smokePhoneSettings + " · " + this.smokeRecipientSummary()));
        confirmation.append(el("p", `${t.incidentSources}: ${origins.map(id => { const s = this.data.sources.find(s => s.entity_id === id); return s ? `${s.name} (${s.area_name || t.noRoom})` : id; }).join(", ")}`));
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
        confirmation.append(ackLabel, error, button(t.back, () => { confirmation.remove(); form.insertBefore(error, actions); error.textContent = ""; restore(); this.detail.refreshSounders(); }), confirm);
        form.append(confirmation); ack.focus(); return;
      }
      this.reviewGroup(form,payload.name,[
        [t.members,members.map(id => this.sourceName(id)).join(", ") || t.emptyGroup],
        [t.smokePhoneSettings,this.smokeRecipientSummary()],[t.linkTogether,t.disabled],
        [t.incidentActions,t.disabled]
      ],null,async () => {
        save.disabled = true;
        await write(payload);
        save.disabled = Boolean(save.dataset.reopenRequired);
      },save);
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
    const note = el("p", !canChoose ? (t[cap?.reason] || t.no_verified_profile)
      : controls.every(c => c.safe_stop) ? t.soundAutoStop : t.soundManualStop, "binding-help");
    note.id = `${fieldId}-help`;
    row.querySelector('[name="link-target"]').setAttribute("aria-describedby", note.id);
    row.append(note);
    if (cap) { const requirements = el("details"); requirements.append(el("summary", t.technicalDetails), el("p", t[cap.reason] || t.no_verified_profile), el("p", `${source.model || t.unknown} · ${source.entity_id}`)); for (const control of controls) requirements.append(el("p", control.target)); row.append(requirements); }
    else row.append(el("small", t.storedSourceMissing, "warning-text"));
    return readBinding;
  }
  actionFields(parent, saved) {
    const t = this.t, section = el("section", undefined, "linking-section action-config");
    section.append(el("h3", t.incidentActions), el("p", t.scriptConsequences));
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
