import { button, el, hazardData, icon, kindIcons, otherSources, matchesTerms, searchTerms } from "./ui.js?v=0.2.0-beta.23";

const labels = {
  smoke: ["Rookmelders", "Smoke detectors"],
  water: ["Waterlekmelders", "Water leak detectors"],
  co: ["Koolmonoxidemelders (CO)", "Carbon monoxide (CO) detectors"],
  heat: ["Hittemelders", "Heat"],
  gas: ["Gasmelders", "Combustible gas"],
  level: ["Hoogwatermelders", "High water level"],
  manual: ["Handmelders", "Manual alarm"],
};
const local = panel => panel._hass.language?.startsWith("nl") ? (nl,en)=>nl : (nl,en)=>en;
export const guideTitle = panel => local(panel)("Aan de slag","Get started");

// Only remember the chosen list when leaving for HA. No names, recipients or entity IDs.
function handoff(panel, value) {
  const account=panel._hass.user?.id, entry=panel.data?.entry_id;
  if (!account || !entry) return null;
  try {
    const key="alarmmesh.setup."+JSON.stringify([account,entry]);
    const storage=globalThis.sessionStorage;
    if (value===null) storage.removeItem(key);
    else if (value) storage.setItem(key,JSON.stringify({kind:value,time:Date.now()}));
    const saved=JSON.parse(storage.getItem(key));
    if (saved && Object.hasOwn(labels,saved.kind) && Date.now()>=saved.time && Date.now()-saved.time<3600000)
      return saved.kind;
    if (saved) storage.removeItem(key);
  } catch { /* Restricted storage only disables the return shortcut. */ }
  return null;
}

export function startButton(panel,primary=false) {
  const say=local(panel), pending=handoff(panel);
  const control=button(pending ? say("Verder instellen","Continue setup") : guideTitle(panel),()=>{
    const kind=handoff(panel);
    if (kind) {
      handoff(panel,null);
      control.replaceChildren(icon("compass-outline"),el("span",guideTitle(panel)));
    }
    panel.openDialog({kind:"startGuide",category:kind,fromConfig:Boolean(kind)});
  }, "button start-entry"+(primary ? " primary" : ""));
  control.dataset.sticky="start-guide";
  control.prepend(icon(pending ? "arrow-right-circle-outline" : "compass-outline"));
  return control;
}

function choice(symbol,label,note,action) {
  const b=button("",action,"button start-choice");
  const copy=el("span"); copy.append(el("strong",label));
  if (note) copy.append(el("small",note));
  b.append(icon(symbol),copy,icon("chevron-right"));
  return b;
}

function sources(data) {
  return [
    ...data.sources.map(s=>({...s,kind:"smoke",key:s.entity_id,area:s.area_name})),
    ...otherSources(data),
  ];
}

function setupPath(panel,source) {
  const {data}=panel, smoke=source.kind==="smoke";
  const groups=(smoke ? data.groups : data.hazard_groups || []).filter(g=>
    (smoke || g.kind===source.kind) && g.members.includes(source.key));
  const automation=data.automation;
  const settings=automation?.settings;
  const selected=smoke ? (settings?.recipients || []).filter(r=>r.enabled).map(r=>r.service) :
    groups.length ? groups.flatMap(g=>g.phones || []) :
    source.phones ?? hazardData(data,source.kind)?.configured_phones ?? [];
  const available=new Set(automation?.recipients?.map(r=>r.service));
  const phones=[...new Set(selected)].map(id=>({
    name:panel.routingPhoneName(id), missing:Boolean(automation?.recipients && !available.has(id)),
  }));
  return {groups,phones,off:smoke && !settings?.enabled};
}

export function startGuide(panel,dialog,detail) {
  const {data,t}=panel, say=local(panel);
  const all=sources(data);
  const current=all.find(s=>s.kind===detail.category && s.key===detail.selected);
  if (!current) detail.step=0;
  if (detail.selected && !current) {
    // A vanished choice must never silently become another detector or an add operation.
    detail.selected=null;
    detail.category=null;
    detail.query="";
    detail.removed=true;
  }
  const step=detail.step || 0;
  const page=changes=>panel.openDialog({kind:"startGuide",category:detail.category,
    selected:detail.selected,step,query:detail.query,...changes});
  const edit=target=>panel.openDialog({...target,backToGuide:{kind:"startGuide",
    category:detail.category,selected:detail.selected,step,query:detail.query}});
  const steps=[say("Melder","Detector"),t.phonesTab,say("Groep","Group"),say("Oefenen","Practise")];
  const body=el("section",undefined,"start-body");
  const progress=el("ol",undefined,"start-steps");
  progress.setAttribute("aria-label",say("Stappen","Steps"));
  steps.forEach((name,index)=>{
    const item=el("li");
    const link=button("",()=>page(index ? {step:index} : {
      step:0,selected:null,category:null,query:"",
    }),"start-step");
    link.append(el("span",String(index+1)),el("strong",name));
    if (index===step) link.setAttribute("aria-current","step");
    link.disabled=index>0 && !current;
    item.append(link);progress.append(item);
  });
  dialog.append(el("h2",guideTitle(panel)),progress,body);
  const heading=(label,help)=>body.append(el("h3",label),el("p",help));
  const list=()=>{const box=el("div",undefined,"start-list");body.append(box);return box;};
  const warn=text=>{const note=el("p",text,"start-warning");note.prepend(icon("alert-circle-outline"));body.append(note);};
  const configure=kind=>{
    handoff(panel,kind);
    panel.closeDialog();
    panel.choose();
  };
  const relevant=all.filter(s=>!detail.category || s.kind===detail.category);
  const titleOf=kind=>say(...labels[kind]);
  const actions=el("div",undefined,"start-actions");
  const previous=(label,changes)=>actions.append(button(label,()=>page(changes)));
  const next=(label,action)=>{const b=button(label,action,"button primary");b.append(icon("arrow-right"));actions.append(b);};
  const select=source=>page({category:source.kind,selected:source.key,step:1,query:""});
  if (step===0) {
    if (detail.removed) warn(say("Deze melder staat niet meer in de lijst. Kies opnieuw.","This detector is no longer listed. Choose again."));
    if (detail.fromConfig) body.append(el("p",say("Terug uit Home Assistant? Controleer je keuze hieronder.","Back from Home Assistant? Check your selection below.")));
    if (detail.category && (detail.add || !relevant.length)) {
      const kind=detail.category, label=titleOf(kind);
      heading(label,say("Open AlarmMesh in Home Assistant. Je bestaande keuzes blijven staan als je een melder toevoegt.",
        "Open AlarmMesh in Home Assistant. Keep your existing selections when adding a detector."));
      const path=el("ol",undefined,"start-path");
      for (const instruction of [
        say("Kies Configureren bij AlarmMesh.","Choose Configure for AlarmMesh."),
        say("Kies de juiste melder onder ","Select your detector under ")+label+".",
        say("Bevestig en keer terug naar AlarmMesh → Woning. Kies Verder instellen of Aan de slag.",
            "Confirm and return to AlarmMesh → Home. Choose Continue setup or Get started."),
      ]) path.append(el("li",instruction));
      body.append(path);
      if (kind==="co") body.append(el("p",say("Kies het CO-alarm, geen CO₂-meting of ppm-waarde.","Choose the CO alarm, not a CO₂ measurement or ppm reading.")));
      if (kind==="water") body.append(el("p",say("Een lek onder de vaatwasser hoort hier. Kies Hoogwatermelders voor een te hoog waterpeil.","Use this for a leaking dishwasher. For a rising water level choose High water level.")));
      if (kind==="manual") body.append(el("p",say("Gebruik een alarmknop. Beweging en deurcontacten zijn geen handalarm.","Use an alarm button. Motion and door contacts are not manual alarms.")));
      const more=el("details",undefined,"start-help");
      more.append(el("summary",say("Melder niet in de lijst?","Detector missing?")),
        el("p",say("Controleer of de melder al in Home Assistant staat. Kies voor een eigen alarmsignaal ‘Eigen alarmingang toevoegen’. De wizard controleert of het signaal geschikt is.",
          "Check that Home Assistant already lists the detector. For a custom signal, choose Add custom alarm input. The wizard checks whether the signal is suitable.")),
        button(t.catalog,()=>panel.go("catalog")));
      body.append(more);
      previous(say("Terug","Back"),{category:null,selected:null,adding:true});
      next(say("Naar Home Assistant","Open Home Assistant"),()=>configure(kind));
    } else if (detail.adding || !all.length) {
      heading(say("Welke melder wil je toevoegen?","Which detector do you want to add?"),
        say("Begin met één melder die al in Home Assistant staat. Je kiest zelf of je telefoons of acties toevoegt.",
            "Start with one detector already in Home Assistant. Phones and actions are optional."));
      const types=list();types.classList.add("start-types");
      for(const kind of Object.keys(labels)) types.append(choice(kindIcons[kind],titleOf(kind),null,
        ()=>page({category:kind,selected:null,add:true})));
      if (all.length) previous(say("Mijn melders","My detectors"),{category:null,selected:null});
      if (data.climate?.sensors?.length) {
        const climate=choice("home-thermometer-outline",t.climate,
          say("Bekijk metingen per ruimte. Je kiest zelf of je een regel toevoegt.","See readings by room. You decide whether to add a rule."),()=>{
            panel.openClimate();
          });
        body.append(climate);
      }
    } else {
      heading(say("Met welke melder wil je beginnen?","Which detector would you like to set up?"),
        say("Kies één melder. Je ziet wie een melding zou krijgen en welke acties bij die melder horen.",
            "Pick a detector to see who would get an alert and which actions are linked to it."));
      const search=el("input");search.type="search";
      search.placeholder=say("Zoek op melder of ruimte","Search by detector or room");
      search.setAttribute("aria-label",search.placeholder);
      search.value=detail.query || "";
      if (relevant.length>5 || detail.query) body.append(search);
      const cards=list();
      const items=relevant.map(s=>{
        const state=panel.sourceState(s), note=[s.area,titleOf(s.kind)];
        if (state!=="ok") note.push(s.identity_changed ? t.source_identity_changed :
          state==="unknown" ? t.UNKNOWN : t.unavailable);
        const b=choice(kindIcons[s.kind],s.name||s.key,note.filter(Boolean).join(" · "),()=>select(s));
        if (state!=="ok") b.classList.add("start-fault");
        cards.append(b);
        return {s,b};
      });
      const empty=el("p",say("Geen melders gevonden.","No matching detectors."));cards.append(empty);
      const apply=()=>{
        detail.query=search.value;
        const words=searchTerms(detail.query);
        for(const {s,b} of items) b.hidden=!matchesTerms(words,s.name,s.area,titleOf(s.kind),s.key);
        empty.hidden=items.some(i=>!i.b.hidden);
      };
      search.addEventListener("input",apply);apply();
      if(detail.category) previous(say("Alle melders","All detectors"),{category:null,selected:null,query:""});
      previous(t.addDetector,{adding:true,category:null,selected:null,query:""});
    }
  } else {
    const s=current, smoke=s.kind==="smoke";
    const {groups,phones,off}=setupPath(panel,s);
    const identify=choice(kindIcons[s.kind],s.name||s.key,[s.area,titleOf(s.kind)].filter(Boolean).join(" · "),
      ()=>page({step:0,category:null,selected:null,query:""}));
    identify.classList.add("start-selected");
    identify.setAttribute("aria-label",say("Andere melder kiezen","Change detector")+" · "+identify.textContent);
    body.append(identify);
    if (panel.sourceState(s)!=="ok") warn(say("Deze melder heeft geen bruikbare status. Controleer de bron in Home Assistant.",
      "This detector has no usable reading. Check the source in Home Assistant."));
    const openGroup=(group,section)=>edit(smoke ? {kind:"edit",group,section} :
      {kind:"hazardRouting",hazard:s.kind,mode:"group",group,section});
    if (step===1) {
      heading(say("Wie krijgt een melding?","Who gets an alert?"),smoke ?
        say("Alle rookmelders delen één telefoonlijst. Een wijziging geldt voor alle rookmelders.",
            "All smoke detectors share one phone list. Changes apply to every smoke detector.") :
        groups.length ? say("De telefoons van de groepen tellen. Een telefoon in meerdere groepen krijgt één melding per incident.",
          "The groups choose the recipients. A phone in several groups gets one alert per incident.") :
        say("Dit zijn de standaardtelefoons voor deze alarmsoort. Zodra je deze melder in een groep zet, geldt de telefoonlijst van die groep.",
          "These defaults apply to this alarm type until a group supplies its own list."));
      if (off) body.append(el("strong",say("Automatische rookmeldingen staan uit","Automatic smoke notifications are off"),"start-muted"));
      if (!phones.length) body.append(el("strong",say("Geen telefoon gekozen","No phone selected"),"start-muted"));
      for (const phone of phones) {
        const line=el("div",undefined,"start-phone");
        line.append(icon("cellphone"),el("strong",phone.name),el("small",phone.missing?t.unavailable:
          off?say("Bewaard · uit","Saved · off"):say("Gekozen","Selected")));
        if (phone.missing) line.classList.add("start-fault");
        body.append(line);
      }
      if (!data.automation?.recipients?.length) body.append(el("p",say(
        "Geen telefoon beschikbaar? Verbind de Home Assistant Companion-app met deze installatie en controleer de meldingsrechten.",
        "No phone available? Connect the Home Assistant Companion app to this installation and check notification permissions.")));
      const links=list();
      if(smoke && data.automation?.settings) links.append(choice("bell-outline",t.smokePhoneSettings,null,()=>edit({kind:"settings"})));
      else if(!smoke && !groups.length) links.append(choice("cellphone",t.defaultPhones,null,()=>edit({kind:"hazardRouting",mode:"defaults",hazard:s.kind})));
      else if(!smoke) for(const g of groups) links.append(choice("cellphone",g.name,t.phonesTab,()=>openGroup(g,"phones")));
    } else if(step===2) {
      heading(say("Wil je een alarmgroep?","Would you like an alarm group?"),
        smoke ? say("Een groep is optioneel. Kies welke melders de groep starten en welke sirenes of scripts mogen reageren.",
          "Groups are optional. Choose which detectors can start a group and which sirens or scripts may respond.") :
        say("Een groep is optioneel. Controleer bij het aanmaken de ontvangers. De groepslijst vervangt de standaardtelefoons, ook als je niemand kiest.",
          "Groups are optional. Check the recipients before saving. Group phones replace the defaults, even when the group list is empty."));
      if (s.kind==="water") body.append(el("p",say("Je kunt een geschikte waterkraan kiezen. Automatisch sluiten staat standaard uit.",
        "You can choose a compatible water valve. Automatic shutoff is off by default.")));
      if (s.kind==="heat") body.append(el("p",say("Alleen expliciet gekozen sirenes kunnen meeklinken.","Only explicitly selected sirens can join in.")));
      if (!groups.length) body.append(el("strong",say("Nog geen groep","No group yet"),"start-muted"));
      const links=list();
      for (const g of groups) links.append(choice("vector-polyline",g.name,t.edit,()=>openGroup(g,"members")));
      links.append(choice("plus",say("Groep maken","Create a group"),say("Alleen deze melder is vooraf gekozen.","Only this detector is preselected."),
        ()=>edit(smoke ? {kind:"edit",group:null,initialSource:s.key} :
          {kind:"hazardRouting",mode:"group",hazard:s.kind,initialSource:s.key})));
    } else {
      heading(say("Probeer de route in stilte","Try the route silently"),
        say("Bekijk wat er bij een alarm zou gebeuren. Er gaan geen meldingen, sirenes of andere opdrachten uit.",
          "See what would happen during an alarm. No notifications, sirens or commands are sent."));
      const links=list();
      links.append(choice("map-marker-path",t.silentDrill,s.name||s.key,()=>edit(smoke ?
        {kind:"route",id:s.key} : {kind:"coDrill",hazard:s.kind,id:s.key})),
        choice("home-search-outline",say("Woningcontrole","Whole-home check"),say("Alle melders en routes","All detectors and routes"),()=>edit({kind:"homeCheck"})));
      body.append(el("small",say("Een oefening bevestigt geen ontvangst, geluid of werking van een toestel.",
        "A preview cannot verify delivery, sound or device operation.")));
    }
    previous(say("Terug","Back"),step===1 ? {step:0,category:null,selected:null} : {step:step-1});
    if (step===3) next(say("Afronden","Finish"),()=>panel.closeDialog());
    else next(steps[step+1],()=>page({step:step+1}));
  }
  if (actions.children.length) dialog.append(actions);
}
