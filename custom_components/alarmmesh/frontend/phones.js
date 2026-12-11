import { hazardKeys, hazardIcons, hazardData, soundEntry, soundGroups, el, icon, button } from "./ui.js?v=beta26";

export const withPhones = Base => class extends Base {
  alertTextSection(parent, kind, ref) {
    // The detector's own words for its active alarm, with the alert the phone really receives.
    const t = this.t, detail = this.detail, data = this.data;
    const source = kind === "smoke" ? data.sources.find(s => s.entity_id === ref) : hazardData(data, kind)?.sources.find(s => s.key === ref);
    if (!source?.alert_text || !data.alert_texts) return;
    const saved = source.alert_text?.current ? source.alert_text.text : "";
    const stale = source.alert_text && !source.alert_text.current ? source.alert_text.text : "";
    const draft = detail.alertText?.ref === ref ? detail.alertText : null;
    const max = data.alert_texts.max_length || 120, tidy = value => value.split(/\s+/).filter(Boolean).join(" ");
    const box = el("section", undefined, "alert-text"); box.dataset.section = "alert-text";
    const heading = el("h3", t.alertTextTitle); heading.prepend(icon("message-text-outline"));
    const label = el("label", t.alertTextLabel), input = el("input");
    input.type = "text"; input.name = "alert-text"; input.maxLength = max; input.autocomplete = "off";
    input.placeholder = t.alertTextPlaceholder; input.value = draft ? draft.value : saved;
    label.append(input);
    const count = el("small", "", "alert-text-count"); count.id = "alert-text-count-" + kind;
    input.setAttribute("aria-describedby", count.id);
    box.append(heading, el("p", t.alertTextHelp, "section-note"), label, count);
    if (stale) {
      box.append(el("p", t.alertTextStale.replace("{text}", stale), "notice warning-text"),
        button(t.alertTextReuse, () => { input.value = stale; input.dispatchEvent(new Event("input")); input.focus(); }));
    }
    if (data.alert_texts.error) box.append(el("p", t[data.alert_texts.error] || t.error, "notice warning-text"));
    const preview = el("figure", undefined, "alert-preview");
    const phone = el("div", undefined, "phone-alert"), title = el("strong"), body = el("span"), note = el("small");
    phone.append(icon("cellphone-message"), title, body);
    preview.append(el("figcaption", t.alertTextPreview), phone, note);
    preview.setAttribute("aria-live", "polite");
    const status = el("p", detail.alertTextStatus || "", "alert-text-status"); status.setAttribute("role", "status");
    const error = el("p", "", "form-error"); error.setAttribute("role", "alert");
    const live = node => node.isConnected ? node
      : this.shadowRoot?.querySelector(`dialog [data-section="alert-text"] .${node.className.split(" ").at(-1)}`) || node;
    const save = button(t.alertTextSave, async () => {
      if (save.disabled || !this.data) return;
      save.disabled = true; error.textContent = "";
      const text = tidy(input.value);
      try {
        await this._hass.callWS({type:"alarmmesh/alert_text", kind, source:ref, text, revision:data.alert_texts.revision});
        if (this.detail !== detail) return;
        delete detail.alertText;
        detail.alertTextStatus = text ? t.alertTextSaved : t.alertTextCleared;
        // The saved update may already have redrawn the dialog: report in what is shown now.
        live(status).textContent = detail.alertTextStatus;
      } catch (err) {
        live(error).textContent = t[err.code] || t.saveResultUnknown;
        live(save).disabled = false;
      }
    }, "button primary alert-text-save");
    box.append(preview, status, error, save);
    const show = result => {
      title.textContent = result?.title || ""; body.textContent = result?.message || (result ? "" : t.alertTextPreviewError);
      note.textContent = result?.private ? t.alertTextPrivate : t.alertTextPreviewNote;
      phone.classList.toggle("private", Boolean(result?.private));
    };
    // The preview depends on the words and on hidden names and rooms; either change asks again.
    const hidden = Boolean(data.phone_preferences?.private_alerts);
    const cached = text => detail.alertPreview?.ref === ref && detail.alertPreview.text === text && detail.alertPreview.hidden === hidden;
    let timer, asked = "";
    const refresh = async () => {
      const text = tidy(input.value);
      if (cached(text)) { show(detail.alertPreview.result); return; }
      asked = text;
      try {
        const result = await this._hass.callWS({type:"alarmmesh/alert_text_preview", kind, source:ref, text});
        detail.alertPreview = {ref, text, hidden, result};
        if (asked === text && box.isConnected) show(result);
      } catch { if (asked === text && box.isConnected) show(null); }
    };
    const changed = () => {
      const text = tidy(input.value);
      count.textContent = t.alertTextCount.replace("{count}", input.value.length).replace("{max}", max);
      save.disabled = text === saved && !stale;
      return text;
    };
    input.addEventListener("input", () => {
      detail.alertText = {ref, value:input.value, start:input.selectionStart, end:input.selectionEnd};
      delete detail.alertTextStatus; status.textContent = "";
      changed(); clearTimeout(timer); timer = setTimeout(refresh, 250);
    });
    input.addEventListener("keydown", event => { if (event.key === "Enter") { event.preventDefault(); save.click(); } });
    // A live update redraws the dialog; keep the caret where the user was typing.
    if (draft) input.addEventListener("focus", () => input.setSelectionRange(draft.start ?? input.value.length, draft.end ?? input.value.length), {once:true});
    changed();
    if (cached(tidy(input.value))) show(detail.alertPreview.result);
    else refresh();
    parent.append(box);
  }
  routingPhoneName(id) {
    return this.data.automation?.recipients?.find(p => p.service === id)?.name || id.replace(/^mobile_app_/, "");
  }
  smokeRecipientSummary() {
    const settings = this.data?.automation?.settings;
    if (!settings) return this.t.guide_unknown;
    const names = settings.recipients.filter(r => r.enabled).map(r =>
      this.routingPhoneName(r.service) + (r.profile ? " · " + this.phoneSummary(r.profile) : ""));
    if (!settings.enabled) return [this.t.smokePhonesOff, ...names].join(" · ");
    return names.join(", ") || this.t.noSharedPhones;
  }
  renderPhones(parent) {
    // One list of who receives which alert, so every phone choice is one click away.
    const t = this.t, data = this.data, settings = data.automation?.settings;
    parent.append(el("p", t.phonesIntro, "section-note"));
    const list = el("div", undefined, "phone-routes");
    const names = ids => ids.map(id => this.routingPhoneName(id)).join(", ");
    const route = (symbol, title, note, summary, action, sticky) => {
      const row = button("", action, "phone-route");
      row.dataset.sticky = sticky;
      const copy = el("span");
      copy.append(el("strong", title));
      if (note) copy.append(el("small", note));
      const phones = el("small", summary, "phone-route-phones");
      phones.prepend(icon("cellphone"));
      copy.append(phones);
      row.setAttribute("aria-label", [title, note, summary, t.edit].filter(Boolean).join(" · "));
      row.append(icon(symbol), copy, icon("chevron-right"));
      return row;
    };
    const section = (kind, symbol, title) => {
      const box = el("section", undefined, "phone-kind");
      box.dataset.kind = kind;
      const heading = el("h2", title); heading.prepend(icon(symbol));
      box.append(heading); list.append(box);
      return box;
    };
    if (settings && (data.sources.length || data.groups.length || settings.recipients.some(r => r.enabled))) {
      const box = section("smoke", "smoke-detector", t.smokeKind);
      const groups = data.groups.map(g => g.name).join(", ");
      box.append(route("smoke-detector", t.smokePhoneSettings, groups, this.smokeRecipientSummary(),
        () => this.openDialog({kind:"settings"}), "phones-smoke"));
    }
    for (const kind of Object.keys(hazardKeys)) {
      const hazard = hazardData(data, kind);
      const groups = (data.hazard_groups || []).filter(g => g.kind === kind);
      if (!hazard?.sources.length && !groups.length && !hazard?.configured_phones?.length) continue;
      const box = section(kind, hazardIcons[kind], t[kind + "Title"]);
      for (const group of groups) {
        box.append(route(hazardIcons[kind], group.name, this.detectorCount(group.members.length),
          names(group.phones) || t.noGroupPhones,
          () => this.openDialog({kind:"hazardRouting", mode:"group", hazard:kind, group}), "phones-group-" + group.id));
      }
      const grouped = new Set(groups.flatMap(g => g.members));
      const loose = (hazard?.sources || []).filter(s => !grouped.has(s.key)).length;
      box.append(route(hazardIcons[kind], t.defaultPhones,
        groups.length ? t.ungroupedDetectors + ": " + this.detectorCount(loose) : this.detectorCount(loose),
        names(hazard?.configured_phones || []) || t.noDefaultPhones,
        () => this.openDialog({kind:"hazardRouting", mode:"defaults", hazard:kind}), "phones-defaults-" + kind));
    }
    if (!list.children.length) parent.append(el("p", t.noPhoneRoutes, "notice"));
    else parent.append(list);
    if (data.phone_preferences) {
      const preferences = button(t.phoneOptions, () => this.openDialog({kind:"hazardRouting", mode:"preferences"}), "button phone-preferences");
      preferences.prepend(icon("tune-variant"));
      preferences.dataset.sticky = "phones-preferences";
      parent.append(preferences);
    }
  }
  notificationForm(dialog) {
    const t = this.t, a = this.data.automation;
    if (!a) return;
    const entryId = this.data.entry_id;
    const cfg = this.detail.restoredDraft?.value || a.settings, revision = this.detail.restoredDraft?.revision ?? a.settings.revision, form = el("form");
    dialog.append(el("h2", a.profile_support ? t.phoneWizard : t.notifications), el("p", a.profile_support ? t.phoneWizardIntro : t.notificationNote));
    if(a.profile_support){const steps=el('ol',undefined,'phone-steps');for(const text of [t.phoneStepChoose,t.phoneStepSound,t.phoneStepSave])steps.append(el('li',text));dialog.append(steps);}
    const toggle = this.checkField(form, t.enableNotifications, cfg.enabled, "notifications-enabled");
    const recovery = this.checkField(form, t.recoveryNotification, cfg.recovery, "notifications-recovery");
    const stored = new Map(cfg.recipients.map(r => [r.service, r]));
    const choices = [...a.recipients, ...cfg.recipients.filter(r => !a.recipients.some(n => n.service === r.service)).map(r => ({ ...r, name: r.service, missing: true }))];
    const recipients = [], removed = new Set(), profiles = new Map();
    const phoneBox = el("fieldset", undefined, "shared-phone-picker");
    phoneBox.append(el("legend", t.smokePhoneSettings)); form.append(phoneBox);
    if (!choices.length) form.append(el("p", t.noRecipients, "notice"), el("p", t.phoneSetupHelp));
    for (const recipient of choices) {
      const row = el("section", undefined, "recipient-row");
      const input = this.checkField(row, `${recipient.name}${recipient.missing ? ' · ' + t.recipient_unavailable : ''}`, stored.get(recipient.service)?.enabled || false, "recipient");
      input.value = recipient.service; recipients.push(input);
      row.append(el("small", t[recipient.missing ? "phoneMissingHelp" : "phoneAvailable"]));
      const last=(a.manual_results || []).find(r=>r.kind==='notification' && r.target===recipient.service);
      if(last)row.append(el('p',`${t.lastPhoneTest}: ${this.formatTime(last.started)} · ${t['delivery_'+last.status] || t.guide_unknown}`));
      if (a.profile_support) {
        profiles.set(recipient.service,this.phoneFields(row,recipient,stored.get(recipient.service)?.profile,input,"smoke",undefined,()=>"default"));
        const problem=a.phone_plans?.[recipient.service]?.error;
        if(problem) row.append(el("p",t[problem] || t.invalid_phone_profile,"warning-text"));
      }
      const testHelp=el("p","","phone-test-help");testHelp.setAttribute("role","status");
      if (!recipient.missing) row.append(button(t.testNotification, () => {
        const saved=this.data?.automation?.settings.recipients.find(r=>r.service===recipient.service)?.profile;
        if(a.profile_support && JSON.stringify(profiles.get(recipient.service)?.())!==JSON.stringify(saved)) {testHelp.textContent=t.saveBeforeTest;return;}
        this.confirmRequest(form, { actionKind: "notification", target: recipient.service, name: recipient.name });
      }, "button"),testHelp);
      if (stored.has(recipient.service)) {const more=el('details',undefined,'phone-more');more.append(el('summary',t.morePhoneOptions),button(t.forgetRecipient, () => { removed.add(recipient.service); row.remove(); refreshPicker(); }, "button destructive"));row.append(more);}
      phoneBox.append(row);
    }
    const refreshPicker = this.choicePicker(phoneBox, t.searchPhones);
    if(a.profile_support)form.append(toggle.parentElement,recovery.parentElement);
    const preview = el("details"); preview.open = !a.profile_support; preview.append(el("summary", t.messagePreview), el("strong", a.preview.title), el("p", a.preview.message, "message-preview")); form.append(el("p", t.notificationTiming, "section-note"), preview);
    const error = el("p", "", "form-error"); error.setAttribute("role", "alert");
    const save = el("button", t.saveSettings, "button primary"); save.type = "submit";
    const read = () => ({enabled:toggle.checked,recovery:recovery.checked,recipients:recipients.filter(r=>!removed.has(r.value) && (r.checked || stored.has(r.value))).map(r=>{const profile=profiles.get(r.value)?.();return {service:r.value,enabled:r.checked,...(profile ? {profile}: {})};})});
    const changes=el("div");form.append(changes);const drawChanges=()=>{changes.replaceChildren();this.changeSummary(changes,"phones",a.settings,read());};form.addEventListener("change",drawChanges);form.addEventListener("input",drawChanges);form.addEventListener("click",()=>queueMicrotask(drawChanges));drawChanges();
    const detail = this.detail;
    let refreshSerial = 0;
    form.append(button(t.refreshRecipients, async () => {
      const serial = ++refreshSerial, generation = this.generation;
      const current = () => form.isConnected && this.detail === detail && generation === this.generation && serial === refreshSerial && !form.querySelector(".request-confirmation");
      try {
        const data=await this._hass.callWS({type:"alarmmesh/current"});
        if (!data.available || !current()) return;
        // Read at completion: edits made while the request was pending are newer.
        this.data=data; detail.restoredDraft={value:read(),revision}; this.renderDialog();
      } catch { if (current()) error.textContent=t.offline; }
    }), el("small",t.refreshRecipientsNote));
    form.append(error, save, button(t.cancel, () => this.finishDialog()));
    form.addEventListener("submit", async event => {
      event.preventDefault();
      if (form.querySelector(".request-confirmation")) { error.textContent = t.finishConfirmation; return; }
      if (!this.data) { error.textContent = t.offline; return; }
      if (save.disabled || save.dataset.reopenRequired || save.dataset.started) return;
      const value = read();
      if (value.enabled && !value.recipients.some(r => r.enabled)) { error.textContent = t.invalid_notifications; return; }
      const send = async confirmed => {
        save.disabled = true;
        if (save.dataset.started || save.dataset.reopenRequired) return;
        save.dataset.started = "true";
        try {
          await this._hass.callWS({ type: "alarmmesh/settings", revision, notifications: value, confirmed });
          if (!form.isConnected || this.detail !== detail) return;
          if (JSON.stringify(value) !== JSON.stringify(read())) throw {code:"form_edited"};
          this.clearDraft(); this.finishDialog();
        }
        catch (e) {
          error.textContent = t[e.code] || t.saveResultUnknown; save.disabled = Boolean(save.dataset.confirmLocked);
          const pendingStatus=form.querySelector('.request-confirmation .request-status');if(pendingStatus)pendingStatus.textContent=t.saveResultUnknown;
          delete save.dataset.started;
          if(a.profile_support && (!t[e.code] || e.code === "conflict")) {
            save.dataset.reopenRequired = "true"; save.disabled = true;
            form.querySelector('.save-reconcile')?.remove();
            const status=el('section',undefined,'notice save-reconcile'),message=el('p',t.saveResultUnknown);
            const check=button(t.checkSavedPhones,async()=>{
              check.disabled=true;
              const generation = this.generation;
              try {
                const current=await this._hass.callWS({type:'alarmmesh/current'});
                if(!status.isConnected || this.detail !== detail || this.generation !== generation)return;
                if (!current.available || current.entry_id !== entryId) {message.textContent=t.saveResultUnknown; return;}
                const saved=current.automation.settings;
                const canonical=v=>Array.isArray(v)?v.map(canonical):v && typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])):v;
                const same=JSON.stringify(canonical({enabled:saved.enabled,recovery:saved.recovery,recipients:saved.recipients}))===JSON.stringify(canonical(read()));
                message.textContent=t[same?'phonesSavedVerified':'phonesSavedDifferent'];
                const pendingStatus=form.querySelector('.request-confirmation .request-status');if(pendingStatus)pendingStatus.textContent='';
                error.textContent='';save.disabled=true;save.dataset.reopenRequired='true';
              } catch {message.textContent=t.saveResultUnknown;}
              finally {check.disabled=false;}
            });check.dataset.checkSavedPhones='';status.append(message,check);form.append(status);
            const edited=()=>{if(status.isConnected)message.textContent=t.phonesSaveEdited;};
            form.addEventListener('input',edited);form.addEventListener('change',edited);
          }
        }
      };
      if (!value.enabled && !value.recipients.some(r=>r.profile?.critical)) { await send(false); return; }
      this.confirmRequest(form, { changes:{kind:"phones",before:a.settings,after:value}, name: a.profile_support ? t.reviewPhones : t.confirmAutomation, confirmationOnly: true, note: `${a.profile_support ? t.saveIsQuiet : t.notificationNote}\n${value.recipients.filter(r => r.enabled).map(r => `${r.service.replace(/^mobile_app_/,"")}: ${this.phoneSummary(r.profile)}`).join('\n')}`, execute: () => send(true) });
    });
    this.trackDraft(form,revision,read);
    dialog.append(form);
  }
  soundLabel(id) {
    const entry=soundEntry(this.data?.automation?.ios_sounds,id);
    return (entry && this.t[entry.label]) || id || this.t.sound_default;
  }
  androidChannel(critical) {
    return this.data?.automation?.android_channels?.[critical ? "critical" : "ordinary"] || (critical ? "alarm_stream" : "General");
  }
  privateSound(profile) {
    // A voice that names a room is replaced by its generic wording when rooms are hidden.
    const generic=soundEntry(this.data?.automation?.ios_sounds,profile?.sound)?.generic;
    return this.data?.phone_preferences?.private_alerts && generic ? {...profile, sound:generic, sound_source:"bundled"} : profile;
  }
  phoneSummary(profile, origin) {
    const t=this.t,from=origin ? ` · ${t['soundFrom_'+origin]}` : '';if(!profile)return t.phoneOrdinary+from;
    const detail=profile.platform==='ios' ? ` · ${this.soundLabel(profile.sound)}${profile.critical ? ` · ${Number((profile.volume*100).toPrecision(12))}%` : ''}`
      : profile.platform==='android' ? ` · ${t.androidChannelShort}: ${this.androidChannel(profile.critical)}` : '';
    return `${t['phone_'+profile.platform] || t.guide_unknown} · ${t[profile.critical ? 'phoneCritical':'phoneOrdinary']}${detail}${from}`;
  }
  changeRows(kind, before, after) {
    if(!this.data)return [];
    const t=this.t, rows=[],same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
    const add=(label,a,b)=>{if(!same(a,b))rows.push(`${t[b===false || b===null || (Array.isArray(b)&&!b.length)?'changeRemoved':a===null?'changeAdded':'changeChanged']}: ${label}`);};
    if(kind==='phones'){
      add(t.enableNotifications,Boolean(before.enabled),Boolean(after.enabled));add(t.recoveryNotification,Boolean(before.recovery),Boolean(after.recovery));
      const a=new Map((before.recipients||[]).map(r=>[r.service,r])),b=new Map((after.recipients||[]).map(r=>[r.service,r]));
      for(const key of new Set([...a.keys(),...b.keys()])){const old=a.get(key),next=b.get(key),name=this.data.automation?.recipients.find(r=>r.service===key)?.name || key.replace(/^mobile_app_/,'');if(!same(old,next))rows.push(`${t[!next || !next.enabled?'changeRemoved':!old?'changeAdded':'changeChanged']}: ${name}${next?' · '+this.phoneSummary(next.profile):''}`);}
    }else{
      add(t.name,before.name??null,after.name);for(const [key,label] of [['members',t.members],['origins',t.incidentSources]]){const a=before[key] || (key==='origins'?before.members:[]) || [],b=after[key] || (key==='origins'?after.members:[]) || [];for(const id of new Set([...a,...b]))if(a.includes(id)!==b.includes(id))rows.push(`${t[b.includes(id)?'changeAdded':'changeRemoved']}: ${label} · ${this.sourceName(id)}`);}
      add(t.linkTogether,Boolean(before.linking?.enabled),Boolean(after.linking?.enabled));
      const a=new Map((before.linking?.bindings||[]).map(r=>[r.target,r])),b=new Map((after.linking?.bindings||[]).map(r=>[r.target,r]));for(const key of new Set([...a.keys(),...b.keys()])){const old=a.get(key),next=b.get(key);if(!same(old,next))rows.push(`${t[!next?'changeRemoved':!old?'changeAdded':'changeChanged']}: ${this.sourceName((next||old).source)}`);}
      add(t.incidentActions,Boolean(before.actions?.enabled),Boolean(after.actions?.enabled));for(const phase of ['start','recovery'])if(!same(before.actions?.[phase]||[],after.actions?.[phase]||[]))rows.push(`${t.changeChanged}: ${t.incidentActions} · ${t['phase_'+phase]} · ${(after.actions?.[phase]||[]).map((r,i)=>`${i+1}. ${this.data.automation?.scripts.find(s=>s.entity_id===r.entity_id)?.name || r.entity_id}`).join(', ') || t.disabled}`);
    }return rows;
  }
  changeSummary(parent, kind, before, after) {
    const box=el('section',undefined,'change-summary');box.append(el('h3',this.t.changeSummary));const rows=this.changeRows(kind,before,after);if(!rows.length)box.append(el('p',this.t.nothingToSave));else{const list=el('ul');for(const row of rows)list.append(el('li',row));box.append(list);}parent.append(box);return box;
  }
  phoneEvidenceList(parent, target=null) {
    const t=this.t,evidence=this.data.phone_evidence;if(!evidence)return;
    const box=el('details',undefined,'phone-user-evidence');box.append(el('summary',t.phoneUserTests),el('p',t.phoneObservationLimit));
    if(evidence.error)box.append(el('p',t[evidence.error] || t.error));
    const rows=evidence.requests.filter(r=>!target || r.target===target);
    if(!rows.length)box.append(el('p',t.noUserTest));
    for(const row of rows){const item=el('section');item.append(el('h4',this.data.automation?.recipients.find(r=>r.service===row.target)?.name || row.target.replace(/^mobile_app_/,'')),el('p',`${this.formatTime(row.started)} · ${this.phoneSummary(row.profile)}`),el('p',t['delivery_'+row.status] || t.guide_unknown));
      if(!row.current)item.append(el('p',`${t.pastProfile}: ${t[row.reason] || t.guide_unknown}`));
      for(const observation of row.observations){item.append(el('p',`${t[observation.simulation?'simulationObservation':'userObservation']}: ${this.formatTime(observation.at)}`),el('p',`${t.testReceived}: ${t[observation.received===null?'notChecked':observation.received?'answerYes':'answerNo']} · ${t.testHeard}: ${t[observation.heard===null?'notChecked':observation.heard?'answerYes':'answerNo']}`));}
      if(row.attempted && row.status!=='sending' && !evidence.error)item.append(button(t.recordObservation,()=>this.openDialog({kind:'phoneObservation',id:row.request_id})));
      box.append(item);
    }parent.append(box);
  }
  phoneObservationForm(parent, detail) {
    const t=this.t,evidence=this.data.phone_evidence,row=evidence?.requests.find(r=>r.request_id===detail.id);
    parent.append(el('h2',t.recordObservation));if(!row){parent.append(el('p',t.phone_request_missing));return;}
    parent.append(el('p',`${this.data.automation?.recipients.find(r=>r.service===row.target)?.name || row.target.replace(/^mobile_app_/,'')} · ${this.formatTime(row.started)}`),el('p',this.phoneSummary(row.profile)),el('p',t.phoneObservationLimit));
    if(!row.current)parent.append(el('p',t.pastProfile));
    const form=el('form'),fields={};const last=row.observations.at(-1);
    for(const [key,label] of [['received',t.testReceived],['heard',t.testHeard]]){const wrapper=el('label',label),select=el('select');select.name=key;for(const [value,text] of [['unknown',t.notChecked],['yes',t.answerYes],['no',t.answerNo]]){const o=el('option',text);o.value=value;o.selected=value===(last?.[key]===true?'yes':last?.[key]===false?'no':'unknown');select.append(o);}wrapper.append(select);form.append(wrapper);fields[key]=select;}
    const simulation=this.checkField(form,t.simulationObservation,last?.simulation || false,'simulation-observation');
    const read=()=>({received:fields.received.value==='unknown'?null:fields.received.value==='yes',heard:fields.heard.value==='unknown'?null:fields.heard.value==='yes',simulation:simulation.checked});
    const status=el('p','', 'observation-status');status.setAttribute('role','status');const save=el('button',t.saveObservation,'button primary');save.type='submit';let busy=false;
    const check=button(t.checkSavedPhones,async()=>{check.disabled=true;try{const fresh=await this._hass.callWS({type:'alarmmesh/current'});if(!form.isConnected)return;const current=fresh.phone_evidence.requests.find(r=>r.request_id===row.request_id)?.observations.at(-1);const same=current && Object.entries(read()).every(([k,v])=>current[k]===v);status.textContent=t[same?'observationSaved':'observationDifferent'];save.disabled=true;save.dataset.reopenRequired='true';}catch{status.textContent=t.saveResultUnknown;}finally{check.disabled=false;}});
    form.addEventListener('change',()=>{status.textContent=t.phonesSaveEdited;});
    form.addEventListener('submit',async event=>{event.preventDefault();if(busy || save.dataset.reopenRequired)return;if(!this.data){status.textContent=t.offline;return;}busy=true;save.disabled=true;const value=read();try{await this._hass.callWS({type:'alarmmesh/phone_observation',request_id:row.request_id,revision:evidence.revision,...value});if(!form.isConnected)return;status.textContent=t[Object.entries(read()).every(([k,v])=>value[k]===v)?'observationSaved':'observationDifferent'];save.dataset.reopenRequired='true';}catch(e){status.textContent=t[e.code] || t.saveResultUnknown;save.dataset.reopenRequired='true';}finally{busy=false;}});
    form.append(status,save,button(t.cancel,()=>this.closeDialog()),check);parent.append(form);
  }
  phoneFields(parent,recipient,saved,chosen,kind="smoke",onEdit,soundOrigin) {
    const t=this.t,meta=this.data.automation.phone_metadata?.[recipient.service];
    let changed=false,identity=saved?.identity || meta?.identity || '',origin=saved?.origin || meta?.origin || 'user';
    const box=el("details",undefined,"phone-profile");
    const summary=el("summary",t.phoneOptions);box.append(summary);
    const field=(label,name,choices,value)=>{const l=el("label",label),s=el("select");s.name=name;
      for(const [id,text] of choices){const o=el("option",text);o.value=id;o.selected=id===value;s.append(o);}l.append(s);box.append(l);return s;};
    const platform=field(t.phonePlatform,"phone-platform",[["unknown",t.phone_unknown],["ios",t.phone_ios],["android",t.phone_android]],saved?.platform || meta?.platform || "unknown");
    const recognized = ["ios","android"].includes(meta?.platform) && (!saved || saved.platform === meta.platform);
    platform.parentElement.hidden=recognized;
    if(!recognized)box.append(el('small',t[origin==='metadata' ? 'platformFromHA':'platformFromUser']));
    const critical=this.checkField(box,t.phoneCritical,"critical" in (saved || {}) ? saved.critical : false,"phone-critical");
    const ios=el("section",undefined,"phone-ios"),help=el("details",undefined,"phone-help");
    const soundLabel=el("label",t.phoneSound),sound=el("select");sound.name="phone-sound";
    // Group the documented sounds; only sounds that fit this alarm type are offered.
    const catalog=this.data.automation.ios_sounds || {default:'sound_default'},groups=new Map();
    const savedSound=saved?.sound || 'default',savedTone=saved?.sound_source==='imported' && soundEntry(catalog,savedSound)?.group==='tone';
    for(const id of Object.keys(catalog)){
      const entry=soundEntry(catalog,id);
      if(entry.kinds && !entry.kinds.includes(kind))continue;
      if(!groups.has(entry.group)){const group=el("optgroup");group.label=t['soundGroup_'+entry.group] || entry.group;groups.set(entry.group,group);}
      const o=el("option",t[entry.label] || id);o.value=id;
      o.selected=id===savedSound && (entry.group==='tone' ? savedTone : saved?.sound_source!=='imported');groups.get(entry.group).append(o);
    }
    for(const key of soundGroups)if(groups.has(key))sound.append(groups.get(key));
    const own=el("optgroup");own.label=t.soundGroup_imported;
    const custom=el("option",t.sound_imported);custom.value="imported";custom.selected=saved?.sound_source==='imported' && !savedTone;own.append(custom);sound.append(own);soundLabel.append(sound);
    const soundNote=el("p","","phone-sound-note");soundNote.setAttribute("aria-live","polite");
    const nameLabel=el("label",t.importedFilename),name=el("input");name.name="phone-sound-file";name.maxLength=100;name.value=saved?.sound_source==='imported' && !savedTone ? saved.sound : '';nameLabel.append(name);
    const volumeLabel=el("label",t.phoneVolume),volume=el("input");volume.type="number";volume.name="phone-volume";volume.min="0";volume.max="100";volume.step="any";volume.value=String(Number(((saved?.volume ?? 1)*100).toPrecision(12)));volumeLabel.append(volume);
    const permission=el("p",t.iosCriticalPermission,"phone-permission");
    ios.append(soundLabel,soundNote,nameLabel,volumeLabel,permission);
    // Android plays the sound of a Companion notification channel; the phone owns that choice.
    const android=el("section",undefined,"phone-android"),channel=el("p","","phone-channel");
    android.append(channel,el("p",t.androidChannelHelp,"phone-channel-help"));
    box.append(ios,android,help);
    const read=()=>{if(!changed && !saved)return undefined;const p={version:1,platform:platform.value,origin,identity,critical:critical.checked};if(p.platform==='ios'){const tone=soundEntry(catalog,sound.value)?.group==='tone';Object.assign(p,{sound:sound.value==='imported' ? name.value : sound.value,sound_source:sound.value==='imported' || tone ? 'imported':'bundled',volume:Number.parseFloat(volume.value)/100});}return p;};
    const draw=()=>{ios.hidden=platform.value!=='ios';android.hidden=platform.value!=='android';nameLabel.hidden=sound.value!=='imported';volumeLabel.hidden=!critical.checked;critical.disabled=platform.value==='unknown';
      permission.hidden=!critical.checked;
      const entry=soundEntry(catalog,sound.value);
      soundNote.textContent=sound.value==='imported' ? t.importSoundHelp : entry?.group==='tone' ? t.soundToneHelp
        : entry?.group==='voice' ? t.soundVoiceHelp+(entry.generic && this.data?.phone_preferences?.private_alerts ? ' '+t.soundPrivateRoom : '') : t.soundDefaultHelp;
      channel.textContent=t.androidChannelUsed.replace("{channel}",this.androidChannel(critical.checked));
      help.replaceChildren(el("summary",t.whyNoSound),el("p",t['phoneHelp_'+platform.value]),el("p",t.phoneUnchecked));
      if(meta?.identity_scope==='session')help.append(el("p",t.phoneSessionIdentity));
      if(sound.value==='imported' && platform.value==='ios')help.append(el("p",t.importSoundHelp));
      help.append(el("p",t.phoneNoProof));
      summary.replaceChildren(el("strong",t.groupSoundSettings),el("span",this.phoneSummary(read() || {platform:platform.value,critical:false},soundOrigin?.())));
    };
    const update=()=>{changed=true;onEdit?.(read());draw();};
    box.addEventListener('input',update);box.addEventListener('change',update);
    platform.addEventListener('change',()=>{origin='user';identity=meta?.identity || identity;critical.checked=false;});
    if(kind==="smoke")chosen.addEventListener('change',()=>{if (!chosen.checked) box.open=false;});
    if(saved && meta && saved.identity!==meta.identity)box.append(button(t.reviewPhoneIdentity,()=>{identity=meta.identity;origin='user';critical.checked=false;box.dispatchEvent(new Event('change',{bubbles:true}));}));
    draw();parent.append(box);return read;
  }
};
