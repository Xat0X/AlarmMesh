import { normalSearch, searchTerms, otherSources, hazardKeys, kindIcons, hazardData, soundEntry, soundGroups, el, icon, button } from "./ui.js?v=0.2.0-beta.23";
import { TEXT } from "./translations.js?v=0.2.0-beta.23";

Object.assign(TEXT.nl, {
  findTask: "Snel zoeken", taskHint: "Taak of naam zoeken", noTasks: "Geen resultaat. Probeer een kortere naam of een alarmsoort.",
  findAudio: "Geluid testen, stem en ontvangers", findRoutes: "Melders, sirenes en waterkranen", findHistory: "Meldingen en eerdere incidenten",
  findDevices: "Status en eigen meldingstekst", findCare: "Batterij, bereikbaarheid en tests",
  testSound: "Geluid testen", testVoice: "Stem proberen", voiceDemo: "Alleen een voorbeeld met de Android-stem. Alarmen gebruiken het meldingskanaal.",
  trialHint: "Probeer je keuze zonder op te slaan.",
  soundConsent: "Eén proef. Een opname kan als een echt alarm klinken.",
  voiceConsent: "Deze telefoon leest één voorbeeldzin voor met de Android-stem. Je alarmmeldingen blijven ongewijzigd.",
  sound_test_blocked: "Tijdens een actief alarm kun je geen geluid testen.",
  cancelSoundTest: "Test annuleren", soundDone: "Terug naar geluid", confirmSound: "Test op deze telefoon", loudTrial: "Kan ook in stille modus luid klinken.",
  phoneActions: "Meer telefoonopties", savedTest: "Opgeslagen rookmelding testen",
  sound_guest_bath: "Daisy · Lek bij gastenbadkamer",
  sound_master_bath: "Daisy · Lek bij grote badkamer",
  sound_refrigerator: "Daisy · Lek bij koelkast",
  sound_morgan_smoke_basement: "Morgan · Rook in de kelder",
  sound_morgan_smoke_kitchen: "Morgan · Rook in de keuken",
  sound_morgan_smoke_garage: "Morgan · Rook in de garage",
  sound_morgan_water_basement: "Morgan · Water in de kelder",
  sound_morgan_water_kitchen: "Morgan · Water in de keuken",
  sound_morgan_water_garage: "Morgan · Water in de garage",
  sound_st_co: "Morgan · SmartThings meldt CO",
  sound_st_smoke: "Morgan · SmartThings meldt rook",
  phonesByKind: "Per alarm", phonesByDevice: "Per telefoon", phoneView: "Telefoonmeldingen tonen",
  findPhoneRoute: "Zoek telefoon, groep of alarm", phonePrivacy: "Privacy en voorkeuren",
  phonePrivacyOn: "Namen en ruimtes verborgen", phonePrivacyOff: "Meldingsdetails zichtbaar",
  phoneEditRoute: "Telefoons kiezen", phoneRoutesEmpty: "Geen alarmen gekozen voor deze telefoon.",
  phoneNoSources: "Geen melders voor deze lijst", phoneFromGroup: "Groepskeuze", phoneInherited: "Overgenomen",
  soundFrom_shared: "gedeeld voor rook", phoneShared: "Alle rookgroepen", phoneFindShort: "Zoek telefoon of alarm",
  phoneGuide: "Tik op een telefoon om het geluid te testen of ontvangers te wijzigen.",
  phoneDeviceGuide: "Tik op een alarm om het geluid te testen of ontvangers te wijzigen.",
  phoneRecipientSound: "Ontvangers en geluid", phoneRecipients: "Ontvangers", phonePrivacyShort: "Privacy",
  phoneOn: "Aan", phoneOff: "Uit", phoneUnused: "Ongebruikt", phoneNotChosen: "Niet gekozen",
  phoneUrgent: "Kritiek", phoneNormal: "Gewoon", phoneCheck: "Controle nodig", phoneMissing: "Onbeschikbaar",
  phoneUngrouped: "Zonder groep", phoneGroup: "Groep",
  phonePreviewSource: "Voorbeeld van melder", phoneExampleQuiet: "Voorbeeld · verstuurt niets",
  phonePreviewOpen: "Tikken opent dit incident.", phonePreviewNone: "Kies een melder om de melding te bekijken.",
  phoneAutomaticOff: "Automatische rookmeldingen staan uit.", phoneNotSelected: "Deze telefoon is niet gekozen.",
  phonePreviewBusy: "Voorbeeld ophalen…", phonePreviewRoute: "Eén melding bij overlap",
  phonePreviewHelp: "Pas de tekst aan bij de melder.", phoneNoDetails: "Namen, ruimtes en eigen teksten zijn verborgen.",
  phoneExampleBlocked: "Bekijk de telefooninstellingen voor je dit profiel gebruikt.",
  phoneSaveUnused: "Vink deze telefoon aan om je geluidskeuze te bewaren.",
  phoneAutomatic: "Automatische meldingen", phoneCustomFile: "Eigen geluid", phoneVolume: "Volume bij kritieke melding (%)",
  phonePreviewSilent: "De instellingen op de telefoon bepalen wat je ziet en hoort.",
  phoneNoRouteMatch: "Geen resultaten. Zoek op een andere telefoon, groep of alarmsoort.",
});
Object.assign(TEXT.en, {
  findTask: "Quick search", taskHint: "Find a task or name", noTasks: "No matches. Try a shorter name or an alarm type.",
  findAudio: "Test a sound, voice and recipients", findRoutes: "Detectors, sirens and water valves", findHistory: "Notifications and past incidents",
  findDevices: "Status and custom alert text", findCare: "Battery, availability and tests",
  testSound: "Test sound", testVoice: "Try voice", voiceDemo: "Android voice preview only. Alerts use the notification channel.",
  trialHint: "Try your choice without saving.",
  soundConsent: "One test. A recording can sound like a real alarm.",
  voiceConsent: "This phone will read one sample sentence using the Android voice. Your alerts stay unchanged.",
  sound_test_blocked: "Sound tests are unavailable during an active alarm.",
  cancelSoundTest: "Cancel test", soundDone: "Back to sound", confirmSound: "Test on this phone", loudTrial: "May sound loudly even in silent mode.",
  phoneActions: "More phone options", savedTest: "Test saved smoke notification",
  sound_guest_bath: "Daisy · Guest Bath leak",
  sound_master_bath: "Daisy · Master Bath leak",
  sound_refrigerator: "Daisy · Refrigerator leak",
  sound_morgan_smoke_basement: "Morgan · Smoke in the basement",
  sound_morgan_smoke_kitchen: "Morgan · Smoke in the kitchen",
  sound_morgan_smoke_garage: "Morgan · Smoke in the garage",
  sound_morgan_water_basement: "Morgan · Water in the basement",
  sound_morgan_water_kitchen: "Morgan · Water in the kitchen",
  sound_morgan_water_garage: "Morgan · Water in the garage",
  sound_st_co: "Morgan · SmartThings detected CO",
  sound_st_smoke: "Morgan · SmartThings detected smoke",
  phonesByKind: "By alarm", phonesByDevice: "By phone", phoneView: "Show phone alerts",
  findPhoneRoute: "Find a phone, group or alarm", phonePrivacy: "Privacy and preferences",
  phonePrivacyOn: "Names and rooms hidden", phonePrivacyOff: "Alert details visible",
  phoneEditRoute: "Choose phones", phoneRoutesEmpty: "No alarms selected for this phone.",
  phoneNoSources: "No detectors for this list", phoneFromGroup: "Group setting", phoneInherited: "Inherited",
  soundFrom_shared: "shared for smoke", phoneShared: "All smoke groups", phoneFindShort: "Find phone or alarm",
  phoneGuide: "Select a phone to test the sound or change recipients.",
  phoneDeviceGuide: "Select an alarm to test the sound or change recipients.",
  phoneRecipientSound: "Recipients and sound", phoneRecipients: "Recipients", phonePrivacyShort: "Privacy",
  phoneOn: "On", phoneOff: "Off", phoneUnused: "Unused", phoneNotChosen: "Not selected",
  phoneUrgent: "Critical", phoneNormal: "Ordinary", phoneCheck: "Needs review", phoneMissing: "Unavailable",
  phoneUngrouped: "Ungrouped", phoneGroup: "Group",
  phonePreviewSource: "Preview detector", phoneExampleQuiet: "Preview · sends nothing",
  phonePreviewOpen: "Tapping opens this incident.", phonePreviewNone: "Choose a detector to preview its alert.",
  phoneAutomaticOff: "Automatic smoke alerts are off.", phoneNotSelected: "This phone is not selected.",
  phonePreviewBusy: "Loading preview…", phonePreviewRoute: "One alert for overlapping groups",
  phonePreviewHelp: "Edit the wording in the detector settings.", phoneNoDetails: "Names, rooms and personal messages are hidden.",
  phoneExampleBlocked: "Review phone settings before using this profile.",
  phoneSaveUnused: "Select this phone to save your sound settings.",
  phoneAutomatic: "Automatic alerts", phoneCustomFile: "Custom sound", phoneVolume: "Critical alert volume (%)",
  phonePreviewSilent: "Phone settings determine what you see and hear.",
  phoneNoRouteMatch: "No results. Try a different phone, group or alarm type.",
});

// Build individual, revision-bound edits. No blind bulk apply, rollback or retry.
export function replacementSteps(data,kind,old,next,nl) {
  const say=nl?(a,b)=>a:(a,b)=>b, tasks=[],a=data.automation;
  const meta=a?.phone_metadata?.[next], phone=kind==="phone";
  const add=(name,msg,description="",blocked=false)=>tasks.push({name,msg,description,blocked});
  const move=ids=>ids.map(id=>id===old?next:id);
  const conflict=say("Doel al ingesteld. Controleer de bestaande keuze.","Destination already configured. Review its existing settings.");
  const incompatible=say("Kies eerst een passend profiel bij Telefoons. Het platform verschilt of is onbekend.","Choose a compatible profile in Phones first. The platform differs or is unknown.");
  const compatible=profile=>!profile||!!meta?.identity&&meta.platform===profile.platform;
  const caption=profile=>profile?[profile.platform,profile.sound||profile.channel,profile.critical?say("Kritiek","Critical"):say("Normaal","Normal")].filter(Boolean).join(" · "):say("Standaardprofiel","Default profile");
  const bound=profile=>({...profile,identity:meta?.identity});
  if(phone){
    for(const [label,cfg,key,type] of [
      [say("Rookmeldingen","Smoke alerts"),a?.settings,"notifications","settings"],
      [say("Onderhoud","Maintenance"),data.maintenance?.settings,"settings","maintenance_settings"]
    ]){
      const chosen=cfg?.recipients?.find(p=>p.service===old);
      if(!chosen)continue;
      if(cfg.recipients.some(p=>p.service===next)){add(label,null,conflict,true);continue;}
      if(!compatible(chosen.profile)){add(label,null,incompatible,true);continue;}
      const {revision,...value}=cfg;
      const recipients=value.recipients.map(r=>r.service!==old?r:{...r,service:next,...(r.profile?{profile:bound(r.profile)}:{})});
      add(label,{type:"alarmmesh/"+type,revision,confirmed:true,[key]:{...value,recipients}},caption(chosen.profile)+" · "+(value.enabled&&chosen.enabled?say("Aan","On"):say("Uit","Off")));
    }
    for(const item of data.reminders?.items||[]){
      if(item.recipient!==old)continue;
      const {identity,enabled,date,interval}=item;
      add(say("Herinnering","Reminder")+" · "+item.source,{type:"alarmmesh/reminder",operation:"save",revision:data.reminders.revision,source:item.source,confirmed:true,value:{identity,enabled,date,interval,recipient:next}},date,item.status!=="pending");
    }
    for(const row of data.climate?.rules||[]){
      const rule=row.rule;
      if(!rule.phones.some(p=>p.id===old))continue;
      const header=say("Binnenklimaat","Indoor climate")+" · "+(data.climate.sensors.find(s=>s.source===rule.source)?.name||rule.source);
      if(row.active||!meta?.identity||rule.phones.some(p=>p.id===next)){add(header,null,say("Controleer deze regel afzonderlijk.","Review this rule separately."),true);continue;}
      add(header,{type:"alarmmesh/climate",revision:data.climate.revision,source:rule.source,confirmed:true,
        rule:{...rule,phones:rule.phones.map(p=>p.id===old?{id:next,identity:meta.identity}:p)}},
        rule.enabled?say("Actieve regel blijft ingeschakeld","Enabled rule stays enabled"):say("Regel blijft uit","Rule stays off"));
    }
  }else{
    const rows=kind==="smoke"?data.sources:hazardData(data,kind)?.sources||[];
    const find=id=>rows.find(s=>(kind==="smoke"?s.entity_id:s.key)===id);
    const from=find(old),to=find(next);
    if(!from||!to||to.identity_changed||from.identity_changed||["unknown","unavailable","missing","unreachable"].includes((to.status||to.state||"").toLowerCase())){
      add(say("Melder","Detector"),null,say("Controleer de identiteit en bereikbaarheid.","Check identity and availability."),true);return tasks;
    }
    if(from.alert_text?.current&&from.alert_text.text){
      add(say("Eigen tekst kopiëren","Copy custom message"),{type:"alarmmesh/alert_text",kind,source:next,text:from.alert_text.text,revision:data.alert_texts.revision},
        to.alert_text?.text?conflict:say("Het origineel blijft bewaard.","The original is retained."),!!to.alert_text?.text);
    }
    if(kind==="smoke"){
      const groups=data.groups.filter(g=>g.members.includes(old));
      if(groups.length)add(say("Rookgroepen herstellen","Recover smoke groups"),{recovery:true},groups.map(g=>g.name).join(" · "));
      for(const row of data.reminders?.items||[])if(row.source===old)add(say("Herinnering opnieuw instellen","Recreate reminder"),{reminder:true},row.date);
      for(const g of data.hazard_groups||[])if(g.sirens?.some(b=>b.source===old))add(g.name,null,say("Kies de nieuwe sirene opnieuw bij Alarmgroepen.","Select the new siren again in Alarm groups."),true);
    }
  }
  function change(hazard,group,ids,profiles){
    const label=group?.name||say("Standaard","Default")+" · "+hazard;
    const msg={type:"alarmmesh/hazard_routing",revision:data.routing_revision,operation:group?"update":"defaults",kind:hazard,phones:ids,
      ...(group?{group_id:group.id,name:group.name,members:group.members}:{})};
    if(phone){
      if(!ids.includes(old))return;
      if(ids.includes(next)||profiles?.[next]){add(label,null,conflict,true);return;}
      const profile=profiles?.[old];
      if(!compatible(profile)){add(label,null,incompatible,true);return;}
      msg.phones=move(ids);
      if(profile){msg.phone_profiles={...profiles,[next]:bound(profile)};delete msg.phone_profiles[old];}
      add(label,msg,profile?caption(profile):say("Gebruikt de instellingen van de nieuwe telefoon","Uses the new phone’s settings"));
    }else if(group&&hazard===kind&&group.members.includes(old)){
      if(group.members.includes(next)){add(label,null,conflict,true);return;}
      msg.members=move(group.members);
      const devices=[...(group.valves||[]),...(group.sirens||[])].map(b=>b.target);
      const controls=devices.length?say("Bevestig opnieuw welke doelen mogen reageren","Reconfirm the targets allowed to respond")+" · "+devices.join(", "):"";
      add(label,msg,[ids.join(", "),controls].filter(Boolean).join(" · "));
    }
  }
  if(phone)for(const h of Object.keys(hazardKeys))change(h,null,hazardData(data,h)?.configured_phones||[],data.phone_preferences?.profiles?.[h]);
  for(const g of data.hazard_groups||[])change(g.kind,g,g.phones||[],g.phone_profiles);
  return tasks;
}

export const withPhones = Base => class extends Base {
  replacementGuide(parent){
    const nl=this._hass.language?.startsWith("nl"), say=nl?(a,b)=>a:(a,b)=>b,d=this.data,a=d.automation;
    if(!a)return;
    const box=el("details",undefined,"review19 replace19"), state=this.replacement19||={mode:"phone"};
    box.append(el("summary",say("Telefoon of melder vervangen","Replace a phone or detector")));
    const body=el("div");box.append(body);parent.append(box);
    const draw=()=>{
      body.replaceChildren();
      const field=(title,rows,key,onChange)=>{
        const label=el("label",title),sel=el("select");
        for(const [id,name] of rows){
          const opt=el("option",name);opt.value=id;sel.append(opt);
          if(state[key]===id)opt.selected=true;
        }
        sel.onchange=()=>{state[key]=sel.value;state.message="";onChange();draw();body.querySelector("select[name="+key+"]")?.focus();};
        sel.name=key;label.append(sel);body.append(label);
      };
      field(say("Wat vervang je?","What are you replacing?"),[["phone",say("Telefoon","Phone")],["detector",say("Melder","Detector")]],"mode",()=>{state.old=state.next="";});
      const phone=state.mode==="phone", blank=["",say("Maak een keuze","Choose")];
      const sources=[...d.sources.map(s=>({...s,kind:"smoke",key:s.entity_id})),...otherSources(d)];
      const oldIds=new Set([...(a.settings?.recipients||[]).map(r=>r.service),...(d.maintenance?.settings?.recipients||[]).map(r=>r.service),
        ...(d.reminders?.items||[]).map(r=>r.recipient),...(d.climate?.rules||[]).flatMap(r=>r.rule.phones.map(p=>p.id)),
        ...Object.keys(hazardKeys).flatMap(h=>hazardData(d,h)?.configured_phones||[]),...(d.hazard_groups||[]).flatMap(g=>g.phones)]);
      const key=s=>s.kind+":"+s.key;
      const option=s=>[key(s),[s.name,s.area_name||s.area,s.key].filter(Boolean).join(" · ")];
      const current=sources.find(s=>key(s)===state.old);
      const old=phone?state.old:current?.key,kind=phone?"phone":current?.kind;
      const available=phone?(a.recipients||[]).filter(p=>p.service!==old).map(p=>[p.service,p.name+" · "+p.service]):
        sources.filter(s=>s.kind===kind&&s.key!==old).map(option);
      body.append(el("small",phone?say("Registreer eerst je nieuwe telefoon in de Companion-app.","Register your new phone in the Companion app first."):
        say("Selecteer beide melders eerst in Configureren. Alleen dezelfde alarmsoort komt in aanmerking.","Select both detectors in Configure first. Only the same alarm type is offered.")));
      if(!phone)body.append(button(this.t.choose,()=>this.choose(),"button"));
      field(say("Huidig","Current"),[blank,...(phone?[...oldIds].map(id=>[id,this.routingPhoneName(id)+" · "+id]):sources.map(option))],"old",()=>state.next="");
      if(state.old)field(say("Vervangen door","Replace with"),[blank,...available],"next",()=>{});
      const info=el("p",state.message||"");info.setAttribute("role","status");body.append(info);
      if(!state.next||!old||!available.some(([id])=>id===state.next))return;
      const next=phone?state.next:sources.find(s=>key(s)===state.next).key;
      const plan=replacementSteps(d,kind,old,next,nl);
      if(this.hasLiveAlarm(d)){
        info.textContent=say("Vervangen is gepauzeerd tijdens een alarm.","Replacement is paused during an alarm.");return;
      }
      body.append(el("strong",say("Controleer per onderdeel","Review each change")+" · "+plan.length),
        el("small",say("Je bevestigt elke stap apart. Historie blijft behouden. Controleer de routes vóór je het oude toestel verwijdert.","Confirm one change at a time. History is preserved. Review routes before removing the old device.")));
      for(const step of plan){
        const card=el("div",undefined,"step19");
        const hazard=step.msg?.kind;
        const name=step.msg?.operation==="defaults"?(say("Standaard","Default")+" · "+(this.t[hazard+"Title"]||hazard)):step.name;
        card.append(el("strong",name),el("small",step.description));body.append(card);
        if(step.msg?.operation==="update"&&!phone){
          const group=d.hazard_groups.find(g=>g.id===step.msg.group_id);
          if(group?.valves?.length||group?.sirens?.length)card.append(el("strong",say("Na bevestiging kan de nieuwe melder deze acties starten.","After confirmation the new detector can trigger these actions."),"warning-text"));
        }
        if(step.blocked){
          card.append(button(say("Nakijken","Review"),()=>this.go(step.name.startsWith(say("Binnenklimaat","Indoor climate"))?"climate":phone?"phones":"groups"),"button"));continue;
        }
        if(step.msg.recovery||step.msg.reminder){
          card.append(button(say("Open controle","Open review"),()=>this.openDialog(step.msg.recovery?{kind:"recovery",id:old,replacement:next}:{kind:"reminder",id:next}),"button"));continue;
        }
        const check=this.checkField(card,say("Ik bevestig deze wijziging","I confirm this change"),false,"replacement");
        check.setAttribute("aria-label",say("Ik bevestig","I confirm")+" · "+name);
        const save=button(say("Toepassen","Apply"),async()=>{
          if(!check.checked||state.pending||state.uncertain||!this.data||!box.isConnected||this.hasLiveAlarm(this.data)||this.transport!=="ready")return;
          const live=replacementSteps(this.data,kind,old,next,nl);
          if(!live.some(item=>!item.blocked&&JSON.stringify(item.msg)===JSON.stringify(step.msg))){
            state.message=say("De route is gewijzigd. Controleer je keuze opnieuw.","The route has changed. Review your selection again.");
            this.render();return;
          }
          save.disabled=true;state.pending=true;check.disabled=true;
          try{
            await this._hass.callWS(step.msg);
            state.message=say("Opgeslagen. Controleer de resterende stappen.","Saved. Review remaining steps.");
          }catch(err){
            state.uncertain=true;
            state.message=(this.t[err?.code]||"")+" "+say("Controleer de actuele instellingen vóór je verdergaat. Herlaad het paneel.","Check the current settings before continuing. Reload the panel.");
          }finally{
            state.pending=false;info.textContent=state.message;
            if(this.replacement19===state&&this.data)this.render();
          }
        },"button");
        save.setAttribute("aria-label",say("Toepassen","Apply")+" · "+name);
        save.disabled=true;
        check.onchange=()=>save.disabled=!check.checked||!!state.pending||!!state.uncertain||this.hasLiveAlarm(this.data);
        card.append(save);
      }
      body.append(button(say("Woningcontrole","Whole-home check"),()=>this.openDialog({kind:"homeCheck"}),"button"));
    };
    box.ontoggle=()=>{if(box.open)draw();};
    if(state.expanded){
      state.expanded=false;box.open=true;
      requestAnimationFrame(()=>{if(box.isConnected)box.querySelector("summary")?.focus();});
    }
  }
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
    let hidden = Boolean(data.phone_preferences?.private_alerts);
    const cached = text => detail.alertPreview?.ref === ref && detail.alertPreview.text === text && detail.alertPreview.hidden === hidden;
    let timer, serial = 0;
    const refresh = async () => {
      if (!this.data?.available || this.detail !== detail || !box.isConnected) return;
      const text = tidy(input.value), request = ++serial;
      const current = () => request === serial && this.data?.available && this.detail === detail && box.isConnected
        && text === tidy(input.value) && hidden === Boolean(this.data.phone_preferences?.private_alerts);
      if (cached(text)) { show(detail.alertPreview.result); return; }
      try {
        const result = await this._hass.callWS({type:"alarmmesh/alert_text_preview", kind, source:ref, text});
        if (!current()) return;
        if (hidden && !result?.private) { show(null); return; }
        detail.alertPreview = {ref, text, hidden, result};
        show(result);
      } catch { if (current()) show(null); }
      finally { if (request === serial && !box.isConnected) box.pendingPreview = true; }
    };
    box.refreshPreview = () => {
      if (this.data?.available && hidden === Boolean(this.data.phone_preferences?.private_alerts) && !box.pendingPreview) return;
      serial++; clearTimeout(timer); delete detail.alertPreview; show(null);
      box.pendingPreview = !this.data?.available;
      hidden = Boolean(this.data?.phone_preferences?.private_alerts);
      if (!box.pendingPreview) refresh();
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
    changed(); parent.append(box);
    // The form is composed before the dialog is attached to the document.
    if (cached(tidy(input.value))) show(detail.alertPreview.result);
    else queueMicrotask(refresh);
  }
  routingPhoneName(id) {
    const recipients = this.data?.automation?.recipients || [];
    const name = recipients.find(p => p.service === id)?.name;
    const fallback = id.replace(/^mobile_app_/, "");
    if (!name) return fallback.replaceAll("_", " ");
    return recipients.some(p => p.service !== id && p.name === name) ? name + " · " + fallback : name;
  }
  smokeRecipientSummary() {
    const settings = this.data?.automation?.settings;
    if (!settings) return this.t.guide_unknown;
    const names = settings.recipients.filter(r => r.enabled).map(r =>
      this.routingPhoneName(r.service) + (r.profile ? " · " + this.phoneSummary(this.privateSound(r.profile)) : ""));
    if (!settings.enabled) return [this.t.smokePhonesOff, ...names].join(" · ");
    return names.join(", ") || this.t.noSharedPhones;
  }
  phoneRoutes() {
    // Keep the recipient list and the sound profile separate. A default profile
    // can still be inherited by a group when no detectors use the default list.
    const t = this.t, d = this.data, settings = d.automation?.settings, routes = [];
    const scope = (count, disabled = false) => disabled ? {state:"disabled", off:t.smokePhonesOff}
      : count ? {state:"active", off:""} : {state:"unused", off:t.phoneNoSources};
    const smoke = settings?.recipients.filter(row => row.enabled) || [];
    if (settings && (d.sources.length || d.groups.length || smoke.length)) {
      routes.push({
        kind:"smoke", label:t.smokeKind, title:t.smokePhoneSettings,
        note:d.groups.map(g => g.name).join(", ") || this.detectorCount(d.sources.length),
        targets:smoke.map(row => row.service), empty:t.noSharedPhones,
        ...scope(d.sources.length, !settings.enabled),
        sticky:"phones-smoke", detail:{kind:"settings"}
      });
    }
    for (const kind of Object.keys(hazardKeys)) {
      const hazard = hazardData(d, kind), label = t[kind + "Title"];
      const groups = (d.hazard_groups || []).filter(g => g.kind === kind);
      if (!hazard?.sources.length && !groups.length && !hazard?.configured_phones?.length) continue;
      const sources = new Set((hazard?.sources || []).map(s => s.key));
      for (const group of groups) {
        const members = group.members.filter(id => sources.has(id));
        // The default group name can be identical to its alarm type.
        const title = groups.length === 1 && group.name.toLocaleLowerCase() === label.toLocaleLowerCase()
          ? t.phoneGroup : group.name;
        routes.push({
          kind, label, title, note:this.detectorCount(members.length),
          targets:group.phones, empty:t.noGroupPhones, ...scope(members.length),
          sticky:"phones-group-" + group.id, detail:{kind:"hazardRouting", mode:"group", hazard:kind, group}
        });
      }
      const grouped = new Set(groups.flatMap(g => g.members));
      const count = (hazard?.sources || []).filter(s => !grouped.has(s.key)).length;
      routes.push({
        kind, label, title:t.defaultPhones, ungrouped:Boolean(groups.length), count,
        note:(groups.length ? t.ungroupedDetectors + ": " : "") + this.detectorCount(count),
        targets:hazard?.configured_phones || [], empty:t.noDefaultPhones, ...scope(count),
        sticky:"phones-defaults-" + kind, detail:{kind:"hazardRouting", mode:"defaults", hazard:kind}
      });
    }
    return routes;
  }
  phoneProblemCode(id, profile) {
    const automation = this.data?.automation, meta = automation?.phone_metadata?.[id];
    if (!automation?.recipients?.some(p => p.service === id)) return "recipient_unavailable";
    if (profile?.identity && meta?.identity && profile.identity !== meta.identity) return "phone_identity_changed";
    if (profile && ["ios", "android"].includes(meta?.platform) && profile.platform !== meta.platform) return "phone_platform_changed";
    return "";
  }
  phoneRoutePlan(route, id) {
    const {automation:a, phone_preferences:preferences} = this.data, {kind, detail} = route;
    const custom = detail.group?.phone_profiles?.[id];
    const profile = kind === "smoke"
      ? a.settings.recipients.find(r => r.service === id)?.profile
      : custom || preferences?.profiles?.[kind]?.[id] || preferences?.inherited?.[kind]?.[id];
    const meta = a?.phone_metadata?.[id], t = this.t;
    const fallback = meta && meta.platform !== "unknown" ? {platform:meta.platform,critical:false} : null;
    const effective = this.privateSound(profile || fallback);
    const summary = this.phoneSummary(effective, kind === "smoke" ? "shared" : custom ? "group" : "default");
    const enabled = route.targets.includes(id);
    const origin = detail.group ? t[custom ? "phoneFromGroup" : "phoneInherited"] : "";
    const info = origin || t[effective?.critical ? "phoneUrgent" : "phoneNormal"];
    let error = this.phoneProblemCode(id, profile);
    if (!error && kind === "smoke") {
      const gate = a.notification_routes?.find(r => r.target === id);
      error = a.phone_plans?.[id]?.error || (enabled && !route.off && gate?.eligible === false && gate.reason);
    }
    const state = error ? "blocked" : !enabled ? "unselected" : route.state;
    const reason = error ? t[error] || t.phoneExampleBlocked : "";
    const status = {
      blocked:error === "recipient_unavailable" ? t.phoneMissing : t.phoneCheck,
      unselected:t.phoneNotChosen, unused:t.phoneUnused, disabled:t.phoneOff,
      active:t.phoneOn + " · " + info
    }[state];
    const canEdit = kind === "smoke" ? a?.profile_support : meta?.identity;
    return {enabled, state, status, reason, summary, canEdit};
  }
  openPhoneProfile(route, service) {
    // Opening a recipient is never consent. Leave the checkbox and draft as
    // they were, with the recipient and its sound controls in the same view.
    this.openDialog({...route.detail, section:"phones", focusPhone:service});
    const rows = this.shadowRoot.querySelectorAll('dialog [name="recipient"], dialog [name="group-phone"]');
    const chosen = [...rows].find(field => field.value === service);
    const row = chosen?.closest(".recipient-row"), profile = row?.querySelector(".phone-profile");
    if (profile) { profile.open = true; profile.refreshExample?.(); }
    const target = chosen?.checked && profile ? profile.querySelector("summary") : chosen;
    target?.focus({preventScroll:true});
    row?.scrollIntoView?.({block:"start"});
  }
  renderPhones(parent) {
    const t = this.t, d = this.data, routes = this.phoneRoutes();
    const available = d.automation?.recipients || [];
    const availableIds = new Set(available.map(r => r.service));
    const ids = new Set([...availableIds, ...routes.flatMap(r => r.targets)]);
    const names = new Map([...ids].map(id => [id, this.routingPhoneName(id)]));
    const tools = el("div", undefined, "phone-tools"), tabs = el("div", undefined, "phone-tabs");
    tabs.setAttribute("role", "group"); tabs.setAttribute("aria-label", t.phoneView);
    const search = el("input");
    search.type = "search"; search.placeholder = t.phoneFindShort; search.title = t.findPhoneRoute;
    search.setAttribute("aria-label", t.findPhoneRoute);
    search.dataset.sticky = "phones-search"; search.value = this.phoneFilter || "";
    const hint = el("details", undefined, "phone-guide"), list = el("div", undefined, "phone-routes");
    const guide = el("summary");
    guide.dataset.sticky="phone-guide";
    const note = el("p");
    hint.append(guide,note);
    const empty = el("p", "", "phone-empty"); empty.setAttribute("role", "status");
    const setView = mode => { this.phoneView = mode; draw(); };
    for (const [mode, title] of [["alarm", t.phonesByKind], ["device", t.phonesByDevice]]) {
      const tab = button(title, () => setView(mode), "phone-tab");
      tab.dataset.mode = mode; tab.dataset.sticky = "phones-" + mode;
      tab.prepend(icon(mode === "device" ? "cellphone" : "bell-outline"));
      tabs.append(tab);
    }
    search.addEventListener("input", () => { this.phoneFilter = search.value; draw(); });
    const field = el("label", undefined, "phone-filter search-label");
    field.append(icon("magnify"), search);
    if (routes.length || ids.size) tools.append(field, tabs);
    if (d.phone_preferences) {
      const prefs = button("", () => this.openDialog({kind:"hazardRouting", mode:"preferences"}), "phone-preferences");
      const copy = el("span");
      const privacy = t[d.phone_preferences.private_alerts ? "phonePrivacyOn" : "phonePrivacyOff"];
      copy.append(el("strong", t.phonePrivacy), el("small", privacy), el("span", t.phonePrivacyShort, "phone-privacy-short"));
      prefs.setAttribute("aria-label", t.phonePrivacy + " · " + privacy);
      prefs.append(icon(d.phone_preferences.private_alerts ? "lock-outline" : "lock-open-outline"), copy, icon("chevron-right"));
      prefs.dataset.sticky = "phones-preferences"; (parent.querySelector(".collection-title") || tools).append(prefs);
    }
    if (tools.childElementCount) parent.append(tools);
    const plainHint=el("p",undefined,"phone-guide-text");
    parent.append(hint,plainHint);
    if (!available.length) {
      const setup = el("div", undefined, "notice phone-setup");
      setup.append(el("strong", t.noCompanionPhones), el("p", t.phoneSetupHelp));
      parent.append(setup);
    }
    parent.append(list, empty);
    const section = (key, title) => {
      const box = el("section", undefined, "phone-kind");
      box.dataset.kind = key;
      if (title) {
        const heading = el("h2", title, "phone-device-name");
        heading.prepend(icon("cellphone")); box.append(heading);
      }
      list.append(box);
      return box;
    };
    const labelFor = route => {
      if (route.detail.group) {
        const startsWithKind = route.title.toLocaleLowerCase().startsWith(route.label.toLocaleLowerCase() + " ");
        return startsWithKind ? route.title : route.label + " · " + route.title;
      }
      if (route.ungrouped) return route.label + " · " + t.phoneUngrouped;
      return route.label;
    };
    const shortcut = (route, id, byPhone) => {
      const name = names.get(id), label = labelFor(route);
      const {enabled, state, status, reason, summary, canEdit} = this.phoneRoutePlan(route, id);
      const row = button("", () => this.openPhoneProfile(route, id), "phone-pick " + (enabled ? "phone-shortcut" : "phone-unselected"));
      row.dataset.sticky = route.sticky + "-" + id; row.dataset.state = state;
      const title = el("strong", byPhone ? label : name);
      const mark = state === "blocked" ? "alert-circle-outline" : !enabled ? "plus" : canEdit ? "tune-variant" : "chevron-right";
      row.append(title, icon(mark), el("small", status));
      // Leave full profile details on the existing editor. The accessible name
      // also distinguishes two different lists for the same alarm and phone.
      const description = [name, route.label, route.title, status, reason || route.off, summary,
        canEdit ? t.phoneRecipientSound : t.phoneEditRoute].filter(Boolean).join(" · ");
      row.setAttribute("aria-label", description);
      row.title = description;
      return row;
    };
    const heading = route => {
      const head = el("h2", undefined, "phone-heading");
      const row = button("", () => this.openDialog({...route.detail, section:"phones"}), "phone-route");
      row.dataset.sticky = route.sticky;
      const copy = el("span");
      copy.append(el("strong", route.label));
      const context = route.detail.group ? route.title : (route.ungrouped ? t.phoneUngrouped
        : route.kind === "smoke" && d.groups.length ? t.phoneShared : "");
      if (context) copy.append(el("small", route.ungrouped?context+" · "+this.detectorCount(route.count):context, "phone-scope"));
      const recipients = route.targets.map(id => names.get(id)).join(", ");
      const full = [route.label, route.title, route.note, recipients || route.empty, route.off].filter(Boolean).join(" · ");
      copy.append(el("small", full, "phone-a11y"));
      const action = el("span", t.phoneRecipients, "phone-recipients");
      action.append(icon("chevron-right"));
      row.append(icon(kindIcons[route.kind]), copy, action);
      row.setAttribute("aria-label", t.phoneEditRoute + " · " + full);
      head.append(row);
      return head;
    };
    const draw = () => {
      list.replaceChildren();
      const byPhone = this.phoneView === "device", query = searchTerms(search.value);
      for (const tab of tabs.children) tab.setAttribute("aria-pressed", String((tab.dataset.mode === "device") === byPhone));
      const hasDefaults=routes.some(route=>route.ungrouped && route.targets.length);
      const text=routes.length && ids.size ? t[byPhone ? "phoneDeviceGuide" : "phoneGuide"] : "";
      hint.hidden=!hasDefaults;
      guide.textContent=this._hass.language?.startsWith("nl") ? "Hoe werken telefoonmeldingen?" : "How do phone alerts work?";
      note.textContent=[text,t.ct_otherList].filter(Boolean).join(" ");
      plainHint.textContent=hasDefaults ? "" : text;
      const phoneWords=new Map([...ids].map(id=>[id,normalSearch(names.get(id)+" "+id)]));
      const routeWords=new Map(routes.map(r=>[r,normalSearch([labelFor(r),r.title,r.note].join(" "))]));
      const matches=(id,route)=>query.every(word=>phoneWords.get(id)?.includes(word) || routeWords.get(route)?.includes(word));
      if (byPhone) {
        for (const id of ids) {
          const canChoose = availableIds.has(id);
          const shown = routes.filter(r => (canChoose || r.targets.includes(id)) && matches(id,r));
          if (!shown.length && (routes.length || !matches(id))) continue;
          const box = section("device", names.get(id));
          if(!this.hasLiveAlarm(d)) {
            const why=button(this._hass.language?.startsWith("nl")?"Waarom deze melding?":"Why this alert?",
              ()=>this.openDialog({kind:"homeCheck",review:{mode:"why",phone:id}}),"button explain-phone");
            why.dataset.sticky="why-"+id;
            why.prepend(icon("source-branch"));why.append(icon("chevron-right"));box.append(why);
          }
          if (!canChoose) box.append(el("p", t.recipient_unavailable, "phone-unused"));
          else if (!routes.some(r => r.targets.includes(id))) box.append(el("p", t.phoneRoutesEmpty, "phone-unused"));
          const grid = el("div", undefined, "phone-grid");
          for (const route of shown) grid.append(shortcut(route, id, true));
          box.append(grid);
        }
      } else {
        const sections = new Map();
        for (const route of routes) {
          const targets = new Set([...route.targets, ...availableIds]);
          const matched = matches(null,route);
          const shown = [...targets].filter(id => matched || matches(id,route));
          if (!matched && !shown.length) continue;
          if (!sections.has(route.kind)) sections.set(route.kind, section(route.kind));
          const box = sections.get(route.kind), grid = el("div", undefined, "phone-grid");
          box.append(heading(route));
          for (const id of shown) grid.append(shortcut(route, id, false));
          if(route.ungrouped && route.state==="unused" && grid.children.length) {
            const saved=el("details",undefined,"unused-defaults");
            saved.dataset.sticky="unused-defaults-"+route.kind;
            saved.open=Boolean(query.length || this.openDefaults?.has(route.kind));
            saved.addEventListener("toggle",()=>{
              if(!saved.isConnected || query.length) return;
              this.openDefaults??=new Set();
              if(saved.open) this.openDefaults.add(route.kind);
              else this.openDefaults.delete(route.kind);
            });
            saved.append(el("summary",t.phoneNoSources+" · "+t.defaultPhones+" ("+route.targets.length+")"),grid);
            box.append(saved);
          } else if (grid.children.length) box.append(grid);
        }
      }
      empty.textContent = list.children.length ? "" : query.length ? t.phoneNoRouteMatch
        : byPhone && !ids.size ? "" : t.noPhoneRoutes;
    };
    draw();
  }
  notificationForm(dialog) {
    const t = this.t, a = this.data.automation;
    if (!a) return;
    const entryId = this.data.entry_id;
    const cfg = this.detail.restoredDraft?.value || a.settings, revision = this.detail.restoredDraft?.revision ?? a.settings.revision, form = el("form");
    dialog.append(el("h2", a.profile_support ? t.phoneWizard : t.notifications), el("p", a.profile_support ? t.phoneWizardIntro : t.notificationNote));
    form.className = "phone-form";
    const delivery = el("fieldset", undefined, "phone-delivery");
    delivery.append(el("legend", t.phoneAutomatic));
    form.append(delivery);
    const toggle = this.checkField(delivery, t.enableNotifications, cfg.enabled, "notifications-enabled");
    const recovery = this.checkField(delivery, t.recoveryNotification, cfg.recovery, "notifications-recovery");
    delivery.append(el("small", t.notificationTiming));
    const stored = new Map(cfg.recipients.map(r => [r.service, r]));
    const choices = [...a.recipients, ...cfg.recipients.filter(r => !a.recipients.some(n => n.service === r.service)).map(r => ({ ...r, name: r.service, missing: true }))];
    const recipients = [], removed = new Set(), profiles = new Map();
    const phoneBox = el("fieldset", undefined, "shared-phone-picker");
    phoneBox.append(el("legend", t.smokePhoneSettings)); form.append(phoneBox);
    if (!choices.length) form.append(el("p", t.noRecipients, "notice"), el("p", t.phoneSetupHelp));
    for (const recipient of choices) {
      const row = el("section", undefined, "recipient-row");
      const input = this.checkField(row, `${recipient.missing ? recipient.name : this.routingPhoneName(recipient.service)}${recipient.missing ? ' · ' + t.recipient_unavailable : ''}`, stored.get(recipient.service)?.enabled || false, "recipient");
      input.value = recipient.service; recipients.push(input);
      if (recipient.missing || !a.profile_support) row.append(el("small", t[recipient.missing ? "phoneMissingHelp" : "phoneAvailable"]));
      const last=(a.manual_results || []).find(r=>r.kind==='notification' && r.target===recipient.service);
      if(last)row.append(el('p',`${t.lastPhoneTest}: ${this.formatTime(last.started)} · ${t['delivery_'+last.status] || t.guide_unknown}`));
      if (a.profile_support) {
        profiles.set(recipient.service,this.phoneFields(row,recipient,stored.get(recipient.service)?.profile,input,"smoke",undefined,()=>"shared"));
        const problem=a.phone_plans?.[recipient.service]?.error;
        if(problem) row.append(el("p",t[problem] || t.invalid_phone_profile,"warning-text"));
      }
      const testHelp=el("p","","phone-test-help");testHelp.setAttribute("role","status");
      const more = el("details", undefined, "phone-more");
      const hasTrial = a.sound_test_support && a.phone_metadata?.[recipient.service]?.identity;
      more.append(el("summary", hasTrial && !recipient.missing ? t.phoneActions : t.morePhoneOptions));
      if (!recipient.missing) (hasTrial ? more : row).append(button(hasTrial ? t.savedTest : t.testNotification, () => {
        const saved=this.data?.automation?.settings.recipients.find(r=>r.service===recipient.service)?.profile;
        if(a.profile_support && JSON.stringify(profiles.get(recipient.service)?.())!==JSON.stringify(saved)) {testHelp.textContent=t.saveBeforeTest;return;}
        this.confirmRequest(form, { actionKind: "notification", target: recipient.service, name: recipient.name });
      }, "button phone-test"),testHelp);
      if (stored.has(recipient.service)) more.append(button(t.forgetRecipient, () => { removed.add(recipient.service); row.remove(); refreshPicker(); }, "button destructive"));
      if (more.childElementCount > 1) row.append(more);
      phoneBox.append(row);
    }
    const refreshPicker = this.choicePicker(phoneBox, t.searchPhones);
    if (!a.profile_support) {
      const preview = el("details");
      preview.open = true;
      preview.append(el("summary", t.messagePreview), el("strong", a.preview.title), el("p", a.preview.message, "message-preview"));
      form.append(preview);
    }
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
    const actions = el("div", undefined, "actions phone-actions");
    actions.append(button(t.cancel, () => this.finishDialog()), save);
    form.append(error, actions);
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
      this.confirmRequest(form, { changes:{kind:"phones",before:a.settings,after:value}, name: a.profile_support ? t.reviewPhones : t.confirmAutomation, confirmationOnly: true, note: `${a.profile_support ? t.saveIsQuiet : t.notificationNote}\n${value.recipients.filter(r => r.enabled).map(r => `${this.routingPhoneName(r.service)}: ${this.phoneSummary(this.privateSound(r.profile))}`).join('\n')}`, execute: () => send(true) });
    });
    this.trackDraft(form,revision,read);
    dialog.append(form);
  }
  soundLabel(id) {
    const entry=soundEntry(this.data?.automation?.ios_sounds,id);
    if (!entry && id && id !== "default" && this.data?.phone_preferences?.private_alerts) return this.t.phoneCustomFile;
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
  phoneVolume(profile) {
    return Number.isFinite(profile.volume) ? Number((profile.volume * 100).toPrecision(12)) + "%" : "—";
  }
  phoneSummary(profile, origin) {
    const t = this.t, from = origin ? t["soundFrom_" + origin] : "";
    if (!profile) return [t.phoneOrdinary, from].filter(Boolean).join(" · ");
    const parts = [t["phone_" + profile.platform] || t.guide_unknown,
      t[profile.critical ? "phoneCritical" : "phoneOrdinary"]];
    if (profile.platform === "ios") {
      parts.push(this.soundLabel(profile.sound));
      if (profile.critical) parts.push(this.phoneVolume(profile));
    } else if (profile.platform === "android") {
      parts.push(t.androidChannelShort + ": " + this.androidChannel(profile.critical));
    }
    if (from) parts.push(from);
    return parts.join(" · ");
  }
  changeRows(kind, before, after) {
    if(!this.data)return [];
    const t=this.t, rows=[],same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
    const add=(label,a,b)=>{if(!same(a,b))rows.push(`${t[b===false || b===null || (Array.isArray(b)&&!b.length)?'changeRemoved':a===null?'changeAdded':'changeChanged']}: ${label}`);};
    if(kind==='phones'){
      add(t.enableNotifications,Boolean(before.enabled),Boolean(after.enabled));add(t.recoveryNotification,Boolean(before.recovery),Boolean(after.recovery));
      const a=new Map((before.recipients||[]).map(r=>[r.service,r])),b=new Map((after.recipients||[]).map(r=>[r.service,r]));
      const say=this._hass.language?.startsWith("nl")?(a,b)=>a:(a,b)=>b;
      if(before.enabled && [...a.values()].some(p=>p.enabled) && (!after.enabled || ![...b.values()].some(p=>p.enabled)))
        rows.push(say("Laatste telefoon voor rookmeldingen valt weg","Last phone for smoke alerts removed"));
      for(const [key,old] of a) {
        const next=b.get(key);
        if(!next?.enabled || !old.enabled)continue;
        if(old.profile?.critical && !next.profile?.critical)
          rows.push(say("Lagere prioriteit","Lower priority")+" · "+this.routingPhoneName(key));
        const prior=this.phoneSummary(this.privateSound(old.profile));
        if(prior!==this.phoneSummary(this.privateSound(next.profile)))rows.push(say("Voor","Before")+" · "+this.routingPhoneName(key)+" · "+prior);
      }
      for(const key of new Set([...a.keys(),...b.keys()])){const old=a.get(key),next=b.get(key),name=this.routingPhoneName(key);if(!same(old,next))rows.push(`${t[!next || !next.enabled?'changeRemoved':!old?'changeAdded':'changeChanged']}: ${name}${next?' · '+this.phoneSummary(this.privateSound(next.profile)):''}`);}
    }else{
      add(t.name,before.name??null,after.name);for(const [key,label] of [['members',t.members],['origins',t.groupActionOrigins]]){const a=before[key] || (key==='origins'?before.members:[]) || [],b=after[key] || (key==='origins'?after.members:[]) || [];for(const id of new Set([...a,...b]))if(a.includes(id)!==b.includes(id))rows.push(`${t[b.includes(id)?'changeAdded':'changeRemoved']}: ${label} · ${this.sourceName(id)}`);}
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
  refreshPhoneExamples() {
    // The form stays open during live updates. Never leave old message text
    // or an old room-specific voice in a preview when privacy changes.
    for (const profile of this.shadowRoot?.querySelectorAll("dialog .phone-profile") || []) profile.refreshExample?.();
    this.shadowRoot?.querySelector("dialog .alert-text")?.refreshPreview?.();
  }
  phoneExampleSources(box, kind, detail) {
    if (kind === "smoke") return this.data.sources.map(s => ({ref:s.entity_id, source:s}));
    const sources = hazardData(this.data, kind)?.sources || [];
    const selected = new Set([...box.closest("form").querySelectorAll(".group-members input[type=checkbox]")]
      .filter(field => field.checked).map(field => field.value));
    const grouped = new Set((this.data.hazard_groups || []).filter(g => g.kind === kind).flatMap(g => g.members));
    return sources.filter(s => detail.mode === "group" ? selected.has(s.key) : !grouped.has(s.key))
      .map(s => ({ref:s.key, source:s}));
  }
  phoneExampleProfile(kind, ref, id, own, origin) {
    // A group can override the default. In overlaps the backend chooses a
    // critical profile first, then an explicit one, then the oldest group.
    const detail = this.detail;
    if (kind === "smoke" || detail.mode !== "group") return {profile:own};
    const prefs = this.data.phone_preferences;
    const fallback = prefs?.profiles?.[kind]?.[id] || prefs?.inherited?.[kind]?.[id];
    const candidates = [];
    const add = (profile, custom) => candidates.push({profile, rank:Number(Boolean(profile?.critical)) * 2 + Number(custom)});
    for (const group of this.data.hazard_groups || []) {
      if (group.kind === kind && group.id === detail.group?.id) add(own, origin === "group");
      else if (group.kind === kind && group.members.includes(ref) && group.phones.includes(id)) {
        const profile = group.phone_profiles?.[id];
        add(profile || fallback, Boolean(profile));
      }
    }
    if (!detail.group?.id) add(own, origin === "group");
    return {profile:candidates.sort((a, b) => b.rank - a.rank)[0]?.profile || own, overlap:candidates.length > 1};
  }
  phoneExample(box, kind, id, chosen, profile, origin) {
    const t = this.t, detail = this.detail, entry = this.data.entry_id;
    const preview = el("figure", undefined, "phone-example");
    const header = el("figcaption", t.phoneExampleQuiet);
    const picker = el("label", t.phonePreviewSource), select = el("select");
    picker.append(select);
    const card = el("div", undefined, "phone-alert"), title = el("strong"), body = el("span");
    const app = el("div", undefined, "phone-app"), platform = el("small");
    app.append(el("small", "Home Assistant"), platform);
    card.setAttribute("aria-live", "polite");
    card.append(icon("home-assistant"), app, title, body);
    const audio = el("small", "", "phone-example-sound"), note = el("small"), state = el("small", "", "phone-example-state");
    preview.append(header, picker, card, audio, note, state);
    let listKey, requestKey, request = 0;
    const clear = message => {
      request++; requestKey = undefined;
      title.textContent = ""; body.textContent = message;
      audio.textContent = ""; note.textContent = ""; state.textContent = "";
      card.classList.remove("private");
    };
    const refresh = async () => {
      const data = this.data;
      if (!box.open || !box.isConnected || this.detail !== detail) {
        if (requestKey) { clear(""); select.replaceChildren(); listKey = undefined; }
        return;
      }
      if (!data?.available || entry !== data.entry_id) {
        clear(t.offline); picker.hidden = true; select.replaceChildren(); listKey = undefined; return;
      }
      const form = box.closest("form");
      if (!form) return;
      if (!form.phoneExampleBound) {
        form.phoneExampleBound = true;
        form.addEventListener("change", event => {
          if (event.target.closest('.group-members, [name="notifications-enabled"], [name="recipient"], [name="group-phone"]')) {
            this.refreshPhoneExamples();
          }
        });
      }
      const sources = this.phoneExampleSources(box, kind, detail);
      const hidden = Boolean(data.phone_preferences?.private_alerts);
      const choices = sources.map(({ref}) => [ref, this.sourceName(ref, true)]);
      const key = JSON.stringify([choices, hidden]);
      if (key !== listKey) {
        listKey = key;
        const previous = select.value;
        select.replaceChildren();
        choices.forEach(([ref, name], index) => {
          const option = el("option", hidden ? t.phonePreviewSource + " " + (index + 1) : name);
          option.value = ref; option.selected = ref === previous; select.append(option);
        });
      }
      picker.hidden = choices.length < 2;
      const selected = sources.find(s => s.ref === select.value) || sources[0];
      if (!selected) { clear(t.phonePreviewNone); return; }
      const {ref, source} = selected, own = profile();
      const resolved = chosen.checked ? this.phoneExampleProfile(kind, ref, id, own, origin?.()) : {profile:own};
      const sound = this.privateSound(resolved.profile);
      preview.dataset.platform = sound?.platform || "unknown";
      platform.textContent = sound?.platform === "unknown" ? "" : t["phone_" + sound.platform];
      audio.textContent = (resolved.overlap ? t.phonePreviewRoute + " · " : "") + this.phoneSummary(sound);
      const smokeOff = form.querySelector('[name="notifications-enabled"]')?.checked === false;
      const stored = kind === "smoke" && data.automation?.settings?.recipients.some(r => r.service === id);
      const warning = t[this.phoneProblemCode(id, sound)] || (!chosen.checked
        ? (stored ? t.phoneNotSelected : t.phoneSaveUnused) : smokeOff ? t.phoneAutomaticOff : "");
      state.textContent = warning || t.phonePreviewSilent;
      state.classList.toggle("phone-route-off", Boolean(warning));
      const text = source.alert_text?.current && !hidden ? source.alert_text.text : "";
      const next = JSON.stringify([ref, source.name, source.area, source.area_name, text, hidden, data.alert_texts?.revision]);
      if (requestKey === next) return;
      requestKey = next;
      const serial = ++request;
      title.textContent = ""; body.textContent = t.phonePreviewBusy; note.textContent = "";
      card.classList.toggle("private", hidden);
      const current = () => serial === request && box.isConnected && box.open && this.detail === detail
        && this.data?.available && entry === this.data.entry_id && Boolean(this.data.phone_preferences?.private_alerts) === hidden;
      try {
        if (!data.alert_texts) throw new Error();
        const result = await this._hass.callWS({type:"alarmmesh/alert_text_preview", kind, source:ref, text});
        if (!current()) return;
        if (!result?.title || typeof result.message !== "string" || Boolean(result.private) !== hidden) throw new Error();
        title.textContent = result.title; body.textContent = result.message;
        note.textContent = [hidden ? t.phoneNoDetails : t.phonePreviewHelp, result.opens_incident && t.phonePreviewOpen].filter(Boolean).join(" ");
      } catch {
        if (current()) body.textContent = t.alertTextPreviewError;
      } finally {
        // A suspended editor can be reattached after the reply arrived.
        if (serial === request && !current()) requestKey = undefined;
      }
    };
    // This picker only changes the example. It must never create a profile,
    // modify a draft or trigger the group's change and confirmation handlers.
    select.addEventListener("input", event => event.stopPropagation());
    select.addEventListener("change", event => { event.stopPropagation(); refresh(); });
    box.addEventListener("toggle", refresh);
    return {preview, refresh};
  }
  phoneFields(parent, recipient, saved, chosen, kind="smoke", onEdit, soundOrigin) {
    const t = this.t, service = recipient.service, meta = this.data.automation.phone_metadata?.[service];
    let changed = false, identity = saved?.identity || meta?.identity || "", origin = saved?.origin || meta?.origin || "user";
    const box = el("details", undefined, "phone-profile");
    const summary = el("summary"), body = el("div", undefined, "phone-profile-body");
    const controls = el("div", undefined, "phone-controls");
    const alreadySaved = kind === "smoke" && this.data.automation.settings.recipients.some(p => p.service === service);
    const warning = el("p", alreadySaved ? t.phoneNotSelected : t.phoneSaveUnused, "phone-choose-warning");
    warning.hidden = chosen.checked;
    box.append(summary, warning, body);
    const platformLabel = el("label", t.phonePlatform), platform = el("select");
    platform.name = "phone-platform";
    for (const id of ["unknown", "ios", "android"]) {
      const option = el("option", t["phone_" + id]); option.value = id;
      option.selected = id === (saved?.platform || meta?.platform || "unknown");
      platform.append(option);
    }
    const recognized = ["ios","android"].includes(meta?.platform) && (!saved || saved.platform === meta.platform);
    platformLabel.append(platform); platformLabel.hidden = recognized;
    controls.append(platformLabel);
    if (!recognized) controls.append(el("small", t[origin === "metadata" ? "platformFromHA" : "platformFromUser"]));
    const critical = this.checkField(controls, t.phoneCritical, saved?.critical || false, "phone-critical");
    const ios = el("section", undefined, "phone-ios"), help = el("details", undefined, "phone-help");
    const soundLabel = el("label", t.phoneSound), sound = el("select"); sound.name = "phone-sound";
    // Only list documented sounds that fit this alarm. Imported tones and
    // custom files retain their original source when a profile is read back.
    const catalog = this.data.automation.ios_sounds || {default:"sound_default"}, groups = new Map();
    const savedSound = saved?.sound || "default";
    const savedTone = saved?.sound_source === "imported" && soundEntry(catalog, savedSound)?.group === "tone";
    for (const id of Object.keys(catalog)) {
      const entry = soundEntry(catalog, id);
      if (entry.kinds && !entry.kinds.includes(kind)) continue;
      if (!groups.has(entry.group)) {
        const group = el("optgroup"); group.label = t["soundGroup_" + entry.group] || entry.group;
        groups.set(entry.group, group);
      }
      const option = el("option", t[entry.label] || id); option.value = id;
      option.selected = id === savedSound && (entry.group === "tone" ? savedTone : saved?.sound_source !== "imported");
      groups.get(entry.group).append(option);
    }
    for (const key of soundGroups) if (groups.has(key)) sound.append(groups.get(key));
    const own = el("optgroup"); own.label = t.soundGroup_imported;
    const custom = el("option", t.sound_imported); custom.value = "imported";
    custom.selected = saved?.sound_source === "imported" && !savedTone;
    own.append(custom); sound.append(own); soundLabel.append(sound);
    const soundNote = el("p", "", "phone-sound-note"); soundNote.setAttribute("aria-live", "polite");
    const nameLabel = el("label", t.importedFilename), name = el("input");
    name.name = "phone-sound-file"; name.maxLength = 100;
    name.value = saved?.sound_source === "imported" && !savedTone ? saved.sound : ""; nameLabel.append(name);
    const volumeLabel = el("label", t.phoneVolume), volume = el("input");
    volume.type = "number"; volume.name = "phone-volume"; volume.min = "0"; volume.max = "100"; volume.step = "any";
    volume.value = String(Number(((saved?.volume ?? 1) * 100).toPrecision(12))); volumeLabel.append(volume);
    const permission = el("p", t.iosCriticalPermission, "phone-permission");
    ios.append(soundLabel, nameLabel, volumeLabel, soundNote, permission);
    // Android uses the Companion channel. Its sound belongs to the device.
    const android = el("section", undefined, "phone-android"), channel = el("p", "", "phone-channel");
    android.append(channel, el("p", t.androidChannelHelp, "phone-channel-help"));
    controls.append(ios, android);
    const current = () => {
      const profile = {version:1, platform:platform.value, origin, identity, critical:critical.checked};
      if (profile.platform === "ios") {
        const tone = soundEntry(catalog, sound.value)?.group === "tone";
        Object.assign(profile, {
          sound:sound.value === "imported" ? name.value : sound.value,
          sound_source:sound.value === "imported" || tone ? "imported" : "bundled",
          volume:Number.parseFloat(volume.value) / 100
        });
      }
      return profile;
    };
    const read = () => changed ? current() : saved;
    const trial = el("div", undefined, "sound-trial");
    const trySound = voice => {
      const trigger = button(voice ? t.testVoice : t.testSound, () => {
        if (this.hasLiveAlarm(this.data)) { draw(); return; }
        const form = box.closest("form");
        if (!form || form.querySelector(".request-confirmation")) return;
        this.confirmRequest(form, {
          actionKind:"notification", target:service, name:this.routingPhoneName(service),
          soundTest:{kind, profile:read() || current(), voice}, trigger,
          note:voice ? t.voiceConsent : t.soundConsent
        });
      }, "button " + (voice ? "voice-audition" : "sound-audition"));
      trigger.prepend(icon(voice ? "account-voice" : "volume-high"));
      return trigger;
    };
    const audition = trySound(false), speech = trySound(true), hint = el("small");
    trial.append(audition, hint, speech, el("small", t.voiceDemo));
    if (this.data.automation.sound_test_support && meta?.identity && !recipient.missing) controls.append(trial);
    const displayed = () => read() || {platform:platform.value, critical:false};
    const example = this.phoneExample(box, kind, service, chosen, displayed, soundOrigin);
    const helpText = el("div");
    help.append(el("summary", t.whyNoSound), helpText);
    body.append(controls, example.preview); box.append(help);
    let drawnPrivacy;
    const draw = () => {
      drawnPrivacy = Boolean(this.data?.phone_preferences?.private_alerts);
      trial.hidden = platform.value === "unknown";
      speech.hidden = speech.nextElementSibling.hidden = platform.value !== "android";
      const blocked = this.hasLiveAlarm(this.data);
      hint.textContent = blocked ? t.sound_test_blocked : t.trialHint;
      for (const control of [audition, speech]) {
        if (!control.dataset.confirmLocked) control.disabled = blocked || identity !== meta?.identity;
      }
      ios.hidden = platform.value !== "ios"; android.hidden = platform.value !== "android";
      nameLabel.hidden = sound.value !== "imported"; volumeLabel.hidden = !critical.checked;
      critical.disabled = platform.value === "unknown"; permission.hidden = !critical.checked;
      const entry = soundEntry(catalog, sound.value);
      soundNote.textContent = sound.value === "imported" ? t.importSoundHelp : entry?.group === "tone" ? t.soundToneHelp
        : entry?.group === "voice" ? t.soundVoiceHelp + (entry.generic && this.data?.phone_preferences?.private_alerts ? " " + t.soundPrivateRoom : "")
        : t.soundDefaultHelp;
      channel.textContent = t.androidChannelUsed.replace("{channel}", this.androidChannel(critical.checked));
      helpText.replaceChildren(el("p", t["phoneHelp_" + platform.value]), el("p", t.phoneUnchecked));
      if (meta?.identity_scope === "session") helpText.append(el("p", t.phoneSessionIdentity));
      if (sound.value === "imported" && platform.value === "ios") helpText.append(el("p", t.importSoundHelp));
      helpText.append(el("p", t.phoneNoProof));
      const info = this.phoneSummary(this.privateSound(displayed()), soundOrigin?.());
      summary.replaceChildren(el("strong", t.groupSoundSettings), el("span", info));
      summary.setAttribute("aria-label", [this.routingPhoneName(service), t.groupSoundSettings, info].join(" · "));
      example.refresh();
    };
    box.refreshExample = () => {
      if (this.data?.available && (drawnPrivacy !== Boolean(this.data.phone_preferences?.private_alerts) || this.hasLiveAlarm(this.data) !== (hint.textContent === t.sound_test_blocked))) draw();
      else example.refresh();
    };
    const update = () => { changed = true; onEdit?.(read()); draw(); };
    controls.addEventListener("input", update);
    box.addEventListener("change", update);
    platform.addEventListener("change", () => { origin = "user"; identity = meta?.identity || identity; critical.checked = false; });
    chosen.addEventListener("change", () => {
      warning.hidden = chosen.checked;
      if (!chosen.checked && this.detail?.focusPhone !== service) box.open = false;
    });
    if (saved && meta && saved.identity !== meta.identity) {
      box.append(button(t.reviewPhoneIdentity, () => {
        identity = meta.identity; origin = "user"; critical.checked = false;
        box.dispatchEvent(new Event("change", {bubbles:true}));
      }));
    }
    draw(); parent.append(box); return read;
  }
};
