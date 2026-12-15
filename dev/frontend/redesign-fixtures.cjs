// Synthetic household snapshot shared by both revisions. Contains no captured HA state.
module.exports = function household(language, size = 15) {
  const say = (nl, en) => language === "nl" ? nl : en;
  const time = minutes => new Date(Date.now() - minutes * 60_000).toISOString();
  const levels = [
    {id:"ground", name:say("Gelijkvloers","Ground floor"),level:0},
    {id:"upper", name:say("Verdieping","First floor"),level:1},
    {id:"attic", name:say("Zolder","Attic"),level:2},
  ];
  const inventory = [
    ["smoke", 0, "Hal", "Hallway", "Voordeur", "Front door"],
    ["smoke", 0, "Woonkamer", "Living room", "Zithoek", "Sitting area"],
    ["water", 0, "Keuken", "Kitchen", "Vaatwasser", "Dishwasher"],
    ["heat", 1, "Wasruimte", "Laundry", "Droogkast", "Dryer"],
    ["smoke", 1, "Overloop", "Landing", "Trap", "Stairs"],
    ["smoke", 1, "Slaapkamer", "Bedroom", "Plafond", "Ceiling"],
    ["co", 0, "Garage", "Garage", "Werkbank", "Workbench"],
    ["smoke", 2, "Logeerkamer", "Guest room", "Dakraam", "Skylight"],
    ["gas", 2, "Technische ruimte", "Utility room", "Ketel", "Boiler"],
    ["manual", 1, "Slaapkamer", "Bedroom", "Alarmknop", "Call button"],
    ["level", 0, "Garage", "Garage", "Regenwaterput", "Rainwater tank"],
    ["water", 1, "Wasruimte", "Laundry", "Wasmachine", "Washing machine"],
    ["smoke", 0, "Bureau", "Study", "Boekenkast", "Bookshelf"],
    ["heat", 0, "Keuken", "Kitchen", "Kookeiland", "Kitchen island"],
    ["smoke", 2, "Hobbykamer", "Workshop", "Werktafel", "Work table"],
  ];
  const endpoints = {co:"carbon_monoxide", water:"water_leak", heat:"heat", gas:"gas", level:"level", manual:"manual"};
  const result = () => ({smoke:"NO_SMOKE_REPORTED", availability:"COMPLETE"});
  const data = {
    available:true, title:say("Ons huis","Our home"), entry_id:"family", revision:0, routing_revision:0,
    result:result(), sources:[], rooms:[], groups:[], hazard_groups:[], alert_texts:{revision:1,max_length:120},
    review:{issues:[],steps:[]}, activity:{events:[],source_incidents:{}}, incident:{targets:[],active_sources:[]},
    maintenance:{settings:{revision:0,enabled:false,recovery:false,recipients:[],battery:true,fault:true,unavailable:true,delay:15},issues:[],missing_recipients:[]},
  };
  const recipients = size ? [
    {service:"mobile_app_steven",name:"Steven · iPhone"},
    {service:"mobile_app_noor",name:"Noor · Pixel"},
  ] : [];
  const phoneIds = recipients.map(r => r.service);
  const metadata = Object.fromEntries(phoneIds.map((id,i)=>[id,{identity:(i?"b":"a").repeat(64),origin:"metadata",platform:i?"android":"ios"}]));
  const profile = id => ({...metadata[id],version:1,critical:true,volume:0.8,sound:"default",sound_source:"bundled"});
  data.automation = {
    settings:{enabled:Boolean(size),recovery:false,revision:0,recipients:phoneIds.map(service=>({service,enabled:true,profile:profile(service)}))},
    profile_support:true,sound_test_support:true,phone_metadata:metadata,recipients,missing_recipients:[],episodes:[],manual_results:[],scripts:[],confirmations:{},
    ios_sounds:{
      default:{group:"default",label:"sound_default"},
      "alarm.caf":{group:"tone",label:"sound_tone_alarm"},
      "US-EN-Alexa-Smoke-Detected-Generic.wav":{group:"voice",label:"sound_smoke",kinds:["smoke"]},
      "US-EN-Alexa-Water-Detected-Generic.wav":{group:"voice",label:"sound_water",kinds:["water","level"]},
    },
    preview:{title:say("Rookmelding","Smoke alarm"),message:say("Voordeur · Hal","Front door · Hallway")},
  };
  data.phone_preferences = {
    private_alerts:false,urgent_kinds:["co","water","heat","gas"],phone_dashboard:"",profiles:{},
    inherited:Object.fromEntries(Object.keys(endpoints).map(kind=>[kind,Object.fromEntries(phoneIds.map(id=>[id,profile(id)]))])),
  };
  for (const key of Object.values(endpoints)) data[key] = {sources:[],incidents:[],configured_phones:phoneIds};
  for(let i=0;i<size;i++){
    const [kind,f,nlRoom,enRoom,nlName,enName]=inventory[i%inventory.length];
    const site = Math.floor(i/inventory.length);
    const suffix = site ? " "+(site+1) : "";
    const extra = size > 50 && i%10===0 ? say(" · Binnendeur van het gemeenschappelijke trappenhuis boven de verwarmingsruimte"," · The shared stairwell door just above the boiler room") : "";
    const area=say(nlRoom,enRoom)+suffix, name=say(nlName,enName)+suffix+extra;
    const floor=site ? {id:"annex-"+site,name:say("Bijgebouw ","Annex ")+site,level:2+site} : levels[f];
    const entity_id="binary_sensor.sim_"+i, area_id="room-"+nlRoom+site;
    const canSound=(kind==="smoke" && i%2===0) || kind==="heat";
    const capability={
      kind, origin:"zigbee2mqtt", status:canSound?"linkable":"detection_only", reason:canSound?"no_safe_stop":"control_missing",
      controls:canSound?[{source:entity_id,target:"siren.sim_"+i,profile:"ias_mqtt",identity:String(i).padStart(64,"0"),safe_stop:false}]:[],
      details:{values:[],maintenance:{battery_percent:99-((i*7)%60),battery_low:false,fault:false}},
    };
    const source={entity_id, area_id, name, floor, capability, groups:[], alert_text:{current:true,text:""}, model:kind==="heat"?"HESZB-120":"SMSZB-120",manufacturer:"Develco"};
    if (kind==="smoke"){
      data.sources.push({...source,area_name:area,status:"NO_SMOKE_REPORTED",ha_state:"off",selftest:{available:false,reason:"selftest_unsupported",record:null}});
      let room = data.rooms.find(r=>r.id===area_id);
      if(!room) {room={id:area_id,name:area,members:[],result:result()};data.rooms.push(room);}
      room.members.push(entity_id);
    } else data[endpoints[kind]].sources.push({...source,area,key:"alarm-"+i,state:"off",phones:phoneIds});
  }
  data.usable=data.sources.length;
  if (!size) return data;
  for(let i=0;i<(size>50 ? 30:1);i++){
    const members=data.sources.filter((_,k)=>k%4===i%4||k===1||k===2);
    const group={id:"smoke-"+i,name:say("Vluchtroute","Escape route")+(i?" "+i:""),members:members.map(s=>s.entity_id),unselected:[],
      result:result(),linking:{enabled:false,bindings:[]},actions:{enabled:false,start:[],recovery:[]}};
    data.groups.push(group);
    for(const s of members) s.groups.push(group.id);
  }
  data.valve_choices=[{name:say("Hoofdkraan","Main valve"),area:say("Garage","Garage"),binding:{target:"valve.main",identity:"c".repeat(64)}}];
  for(const [kind,name] of [["water",say("Waterlekken","Water leaks")],["heat",say("Hitte in huis","Heat alarms")]]){
    const members=data[endpoints[kind]].sources;
    if(!members.length) continue;
    const group={kind,id:"group-"+kind,name,members:members.map(s=>s.key),phones:phoneIds};
    data.hazard_groups.push(group);
    for(const s of members) s.groups.push(group.id);
  }
  const water=data.water_leak.sources[0];
  if(water) data.water_leak.incidents.push({id:"water-previous",source:water.key,area:water.area,name:water.name,status:"cleared",started:time(45),ended:time(44),phones:{}});
  for (const [i,minutes] of [180,182,1540,1543].entries()){
    data.activity.events.push({id:"event-"+i,kind:"source",source:data.sources[i%data.sources.length].entity_id,
      result:i%2?"SMOKE_REPORTED":"NO_SMOKE_REPORTED",observed_at:time(minutes),groups:["smoke-0"],category:"alarm"});
  }
  return data;
};
