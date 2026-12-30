// Interaction coverage for check-redesign.cjs. The simulated connection rejects every mutation.
const assert=require("node:assert/strict");

module.exports = async function exercise(page, display, performanceChecks, candidate) {
  const panel=page.locator("alarmmesh-panel"), dialog=panel.locator("dialog[open]");
  const local=(selector)=>panel.locator(selector+":visible").first();
  const results=[];
  const run=async(name,test)=>{
    try{
      const data=await test();
      results.push({name,ok:true,...data});
    }catch(error){results.push({name,ok:false,error:error.message.slice(0,320)});}
  };
  const show=view=>page.evaluate(display,view);
  if(candidate)await run("pairedViews",async()=>{
    for(const [first,second] of [["groups","phones"],["devices","rooms"]]){
      await show(first);
      const switcher=panel.locator(".collection-title .detector-views");
      const selected=()=>switcher.locator('[aria-current="page"]').getAttribute("data-page");
      assert.equal(await selected(),first);
      await switcher.locator('[data-page="'+second+'"]').click();
      assert.equal(await selected(),second);
      assert.equal(await panel.locator("nav [aria-current]").getAttribute("data-page"),first);
      await switcher.locator('[data-page="'+first+'"]').click();
      assert.equal(await selected(),first);
    }
  });
  if(candidate)await run("collectionFilters",async()=>{
    for(const view of ["devices","logbook"]){
      await show(view);
      const search=panel.locator("main .search-label input");
      assert.ok(await search.getAttribute("aria-label"));
      const reset=panel.locator(".filter-summary .reset-filters");
      const more=panel.locator(".more-filters");
      await search.fill("missing-device-1493");
      await more.locator("summary").click();
      await more.locator("select").first().selectOption({index:1});
      await more.locator("summary").click();
      assert.match(await more.locator("summary").innerText(),/\(1\)/);
      await reset.click();
      assert.equal(await search.inputValue(),"");
      assert.equal(await reset.isVisible(),false);
      assert.doesNotMatch(await more.locator("summary").innerText(),/\(1\)/);
    }
  });
  if(candidate)await run("settingsNavigation",async()=>{
    await show("settings");
    const settings=panel.locator(".house-settings");
    for(const jump of ["catalog","matterHelp","diagnostics"]){
      await page.evaluate(page=>window.panel.go(page),jump);
      assert.equal(await settings.getAttribute("aria-current"),"location");
      await panel.locator("main .back-link").click();
      assert.equal(await settings.getAttribute("aria-current"),"page");
    }
  });
  if(candidate)await run("quickSound",async()=>{
    await show("home");
    await panel.locator(".task-search").click();
    const search=dialog.locator(".task-field input");
    assert.ok(await search.evaluate(n=>n.matches(":focus")));
    await search.fill("Steven");
    await dialog.locator(".task-item").first().click();
    const trigger=dialog.locator(".phone-profile[open] .sound-audition");
    await trigger.click();
    const review=dialog.locator(".trial-review");
    await review.waitFor();
    assert.ok(await review.locator("h3").evaluate(n=>n.matches(":focus")));
    assert.equal(await review.locator("input").isChecked(),false);
    await review.locator("button:not(.confirm-execute)").click();
    assert.ok(await trigger.evaluate(n=>n.matches(":focus")));
    await show("sound");
  });
  await run("keyboard",async()=>{
    await show("home");
    const devices=local('[data-page="devices"]');
    await devices.focus();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    assert(await devices.evaluate(el=>{
      const style=getComputedStyle(el);
      return el.matches(":focus-visible")&&(parseFloat(style.outlineWidth)>0 || style.boxShadow!=="none");
    }),"No visible keyboard focus");
    await page.keyboard.press("Enter");
    assert.equal(await page.evaluate(()=>window.panel.page),"devices");
    assert(await panel.locator("h1:focus").count(),"The destination heading did not receive focus");
    await show("home");
    const drill=local('[data-sticky="task-drill"]');
    await drill.focus();
    await page.keyboard.press("Enter");
    await dialog.waitFor();
    assert(await dialog.evaluate(el=>el.contains(el.getRootNode().activeElement)),"Focus outside modal");
    assert(await dialog.evaluate(el=>Boolean(el.getAttribute("aria-label")||el.getAttribute("aria-labelledby"))),"Unnamed modal");
    await page.keyboard.press("Tab");
    assert(await dialog.evaluate(el=>el.contains(el.getRootNode().activeElement)),"Tab escaped modal");
    await page.keyboard.press("Escape");
    await dialog.waitFor({state:"detached"});
    assert(await drill.evaluate(el=>el.matches(":focus")),"Escape did not restore trigger focus");
  });

  const priorPractices=await page.evaluate(()=>window.panel.practices?.length||0);
  await run("silentPractice",async()=>{
    await show("home");
    const sources=await page.evaluate(()=>{
      const data=window.panel.data;
      return ["smoke","carbon_monoxide","water_leak","heat","gas","level","manual"]
        .map(kind=>[kind,(kind==="smoke"?data:data[kind]).sources[0].name]);
    });
    for(const [kind,name] of sources){
      await local('[data-sticky="task-drill"]').click();
      await dialog.getByRole("button").filter({hasText:name}).first().click();
      if(kind==="smoke")await dialog.locator(".exercise").waitFor();
      else if(candidate) await dialog.locator(".hazard-exercise .route-guide").waitFor();
      assert((await dialog.innerText()).includes(name),"Practice lacks "+kind+" source");
      assert.deepEqual(await page.evaluate(()=>window.writes),[]);
      if(kind!=="manual") await page.keyboard.press("Escape");
    }
    await page.evaluate(()=>window.send(window.activate(structuredClone(window.snapshots.usual),["heat"])));
    assert.equal(await dialog.count(),0,"Real event must interrupt a practice");
    assert.equal(await page.evaluate(()=>window.panel.page),"incidents");
    return {kinds:sources.map(([k])=>k)};
  });

  if(candidate)await run("practiceHistory",async()=>{
    await show("logbook");
    const labels=await page.evaluate(()=>{
      const {panel}=window, t=panel.t;
      const result=new Map([...panel.shadowRoot.querySelectorAll('[name=activity-result] option')].map(o=>[o.value,o.textContent]));
      return ["smoke","co","water","heat","gas","manual","level"].map(kind=>[kind,result.get(kind),kind==="smoke"?t.smokeKind:t[kind+"Title"]]);
    });
    const invalid=labels.filter(([,actual,expected])=>!actual?.includes(expected));
    assert(!invalid.length,"Practice filter names "+JSON.stringify(invalid));
    await panel.locator('[name=activity-category]').selectOption("practice");
    assert.equal(await panel.locator(".activity-row").count(),priorPractices+7,"One event per silent practice");
  });

  await run("incidentLink",async()=>{
    await show("active");
    const {name,other}=await page.evaluate(()=>({name:window.panel.data.heat.sources[0].name,other:window.panel.data.water_leak.sources[0].name}));
    const body=await panel.locator("main").innerText();
    assert(body.includes(name)&&body.includes(other),"Expected both current incidents");
    await local('[data-sticky="priority-heat-live"]').click();
    assert.equal(new URL(page.url()).searchParams.get("incident"),"heat-live");
    assert((await panel.locator("main").innerText()).includes(name),"Missing heat incident");
    if(candidate){
      await local('[data-sticky="other-incident-water-live"]').click();
      assert.equal(new URL(page.url()).searchParams.get("incident"),"water-live");
      assert.equal(await panel.locator(".linked-incident .water-incident").count(),1);
      assert((await panel.locator("main h1").innerText()).includes(other),"Missing second source");
    }
    await show("phoneincident");
    const phone=page.locator("alarmmesh-phone-incident");
    assert((await phone.locator("article").innerText()).includes(name),"Wrong member incident");
    assert.equal(await phone.locator('a[href^="/alarmmesh"]').count(),0,"Member saw admin-only route");
    await phone.evaluate(el=>el.ha.connection.dispatchEvent(new Event("disconnected")));
    assert.equal(await phone.locator("article").count(),0,"Disconnected phone retained stale details");
  });

  await run("household",async()=>{
    await show("family");
    const family=page.locator("alarmmesh-household-card");
    const controls=family.getByRole("button");
    assert.equal(await controls.count(),2,"Two active sources must be independently markable");
    const names=await controls.evaluateAll(els=>els.map(el=>el.getAttribute("aria-label")||el.innerText));
    await controls.first().click();
    assert.equal(await family.locator("button:disabled").count(),1,"Seen marker was not limited to one source");
    await family.evaluate(el=>{
      const states=structuredClone(el.ha.states);
      for(const row of Object.values(states))row.last_changed=new Date(Date.now()+60_000).toISOString();
      el.hass={...el.ha,states};
    });
    assert.equal(await family.locator("button:disabled").count(),0,"New report retained old seen marker");
    await family.evaluate(el=>{
      const connection=new EventTarget();
      connection.connected=true;
      el.hass={...el.ha,connection,user:{id:"other",is_admin:false}};
    });
    assert.equal(await controls.count(),0,"Stale data survived household account change");
    await family.evaluate(el=>{el.hass={...el.ha,states:structuredClone(el.ha.states)};});
    assert.equal(await controls.count(),2,"Fresh account data did not appear");
    await family.evaluate(el=>el.ha.connection.dispatchEvent(new Event("disconnected")));
    assert.equal(await controls.count(),0,"Connection loss retained live actions");
    await family.evaluate(el=>el.ha.connection.dispatchEvent(new Event("ready")));
    assert.equal(await controls.count(),0,"Old states reused before a fresh update");
    const uniqueLabels=new Set(names).size===2;
    if(candidate)assert(uniqueLabels,"Seen actions need separate accessible names");
    return {uniqueLabels};
  });

  await run("offline",async()=>{
    await show("active");
    const states=await page.evaluate(async()=>{
      const {panel,hass,send,snapshots}=window;
      const c=hass.connection;
      c.connected=false;
      c.dispatchEvent(new Event("disconnected"));
      const offline=panel.data===null && panel.transport==="offline";
      send(structuredClone(snapshots.usual));
      const stale=panel.data===null;
      c.connected=true;
      c.dispatchEvent(new Event("ready"));
      await Promise.resolve();
      window.send(structuredClone(snapshots.usual));
      return [offline,stale,panel.transport==="ready"&&panel.data!==null];
    });
    assert.deepEqual(states,[true,true,true],"Offline state, invalidation of old subscription or recovery incorrect");
  });

  await run("liveDraft",async()=>{
    await show("groups");
    const measured=await page.evaluate(async()=>{
      const {panel,send,snapshots,activate}=window;
      const data=structuredClone(snapshots.usual);
      const group=data.groups[0], old=group.id;
      // The persisted-draft validator requires a full Home Assistant group id.
      group.id="0".repeat(32);
      for(const row of data.sources)row.groups=row.groups.map(id=>id===old?group.id:id);
      send(data);
      panel.openDialog({kind:"edit",group});
      const root=panel.shadowRoot, dialog=root.querySelector("dialog"), input=dialog.querySelector("#group-name");
      input.value="Test route";
      input.dispatchEvent(new Event("input",{bubbles:true}));
      input.focus();input.setSelectionRange(3,3);
      dialog.scrollTop=dialog.scrollHeight;
      const prior=dialog.scrollTop;
      send(structuredClone(data));
      const quietScroll=Math.abs(dialog.scrollTop-prior)<=2;
      send(activate(structuredClone(data),["heat"]));
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      const alert=dialog.querySelector('[role=alert] button');
      const rect=alert?.getBoundingClientRect();
      const hit=rect&&root.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2);
      const result={
        activeControl:Boolean(alert), visible:Boolean(hit&&alert.contains(hit)),
        text:input.isConnected&&input.value==="Test route",
        focus:root.activeElement===input&&input.selectionStart===3,quietScroll,
        persisted:Object.values(panel.drafts.read("sim",data.entry_id)).some(r=>r.value.name==="Test route"),
        buttonTop:rect?Math.round(rect.top):null,scrollTop:dialog.scrollTop
      };
      panel.clearDraft();
      return result;
    });
    assert(measured.text&&measured.focus&&measured.persisted&&measured.quietScroll,JSON.stringify(measured));
    assert(measured.visible,"Incoming alarm is outside the visible editor "+JSON.stringify(measured));
    return measured;
  });

  if(candidate)for(const kind of ["water","heat"])await run(kind+"GroupInterrupt",async()=>{
    await show(kind);
    const name=dialog.locator('input[maxlength="64"]').first();
    const draft="Test route "+kind;
    await name.fill(draft);
    const interrupted=await page.evaluate(async()=>{
      const {panel,hass,snapshots}=window;
      const conn=hass.connection;
      conn.connected=false;
      conn.dispatchEvent(new Event("disconnected"));
      const modal=panel.shadowRoot.querySelector("dialog[open]");
      const preserved=!!modal;
      const locked=preserved&&!modal.querySelector('button[type="submit"]:enabled,.save-reviewed-group:enabled');
      conn.connected=true;
      conn.dispatchEvent(new Event("ready"));
      await Promise.resolve();
      window.send(structuredClone(snapshots.usual));
      return {preserved,locked};
    });
    assert(interrupted.preserved&&interrupted.locked,"Lost form or enabled Save while offline");
    assert.equal(await name.inputValue(),draft);
    await page.evaluate(()=>window.send(window.activate(structuredClone(window.snapshots.usual),["heat"])));
    assert.equal(await name.inputValue(),draft);
    await dialog.locator(".recovery-smoke .incident-link").click();
    assert.equal(await dialog.count(),0);
    assert.equal(await page.evaluate(()=>window.panel.page),"incidents");
    const resume=panel.locator(".resume-editor");
    assert.equal(await resume.count(),1,"Missing suspended group editor");
    await resume.click();
    assert.equal(await name.inputValue(),draft,"Resumed editor lost its input");
    await page.evaluate(()=>window.send(structuredClone(window.snapshots.usual)));
    assert.equal(await dialog.locator(".recovery-smoke").count(),0,"Recovered incident remained on editor");
    return interrupted;
  });

  if(candidate)await run("customTextInterrupt",async()=>{
    await show("detector");
    const text=dialog.locator('[name=alert-text]');
    await text.fill("Test message");
    await page.evaluate(()=>window.send(window.activate(structuredClone(window.snapshots.usual),["heat"])));
    assert.equal(await text.inputValue(),"Test message","Initial alarm lost detector message");
    await dialog.locator(".recovery-smoke .incident-link").click();
    const resume=panel.locator(".resume-editor");
    assert.equal(await resume.count(),1,"Smoke detector message has no resume action");
    await resume.click();
    assert.equal(await text.inputValue(),"Test message","Detector message lost on resume");
  });

  if(candidate)await run("phonePreviews",async()=>{
    for(const platform of ["ios","android"]){
      await show("home");
      await local('[data-sticky="task-phones"]').click();
      await panel.locator(".phone-tab[data-mode=alarm]").click();
      await panel.locator(".phone-kind[data-kind=smoke] .phone-shortcut").nth(platform==="ios"?0:1).click();
      const preview=dialog.locator(".phone-profile[open] .phone-example");
      await preview.waitFor();
      assert.equal(await preview.getAttribute("data-platform"),platform);
      const names=await page.evaluate(()=>window.snapshots.usual.sources.map(s=>s.name));
      const body=preview.locator(".phone-alert");
      assert((await body.innerText()).includes(names[0]),"Wrong source in "+platform+" preview");
      await preview.locator("select").selectOption({index:1});
      assert((await body.innerText()).includes(names[1]),"Preview did not react to selected source");
      await page.evaluate(()=>{
        const data=structuredClone(window.snapshots.usual);
        data.phone_preferences.private_alerts=true;
        window.send(data);
      });
      assert(!(await preview.innerText()).includes(names[1]),"Private preview retained room or source");
      await page.keyboard.press("Escape");
      await dialog.waitFor({state:"detached"});
    }
  });

  if(candidate)await run("keepMaintenanceOpen",async()=>{
    await show("maintenance");
    const result=await page.evaluate(()=>{
      const {panel,send}=window, root=panel.shadowRoot;
      const drawer=root.querySelector("details.maintenance-device");
      const delivery=root.querySelector("details.maintenance-delivery");
      drawer.open=delivery.open=true;
      drawer.querySelector("summary").focus();
      const id=drawer.dataset.source;
      const data=structuredClone(panel.data);
      data.sources.at(-1).capability.details.maintenance.battery_percent=45;
      send(data);
      return {
        device:[...root.querySelectorAll("details.maintenance-device")].find(el=>el.dataset.source===id)?.open,
        delivery:root.querySelector("details.maintenance-delivery")?.open,
        focus:root.activeElement?.dataset.sticky==="care-"+id
      };
    });
    assert(result.device&&result.delivery&&result.focus,JSON.stringify(result));
  });

  if(candidate)await run("keepDirectoryQuery",async()=>{
    await show("devices");
    const result=await page.evaluate(()=>{
      const {panel,send}=window, root=panel.shadowRoot;
      const input=root.querySelector('[name="device-name"]');
      const value=panel.data.heat.sources[0].name;
      input.value=value;
      input.dispatchEvent(new Event("input",{bubbles:true}));
      input.focus();input.setSelectionRange(2,2);
      const data=structuredClone(panel.data);
      data.sources.at(-1).capability.details.maintenance.battery_percent=55;
      send(data);
      const next=root.querySelector('[name="device-name"]');
      const result={value:next.value===value,focus:root.activeElement===next&&next.selectionStart===2,found:root.querySelector(".filtered-devices").innerText.includes(value)};
      next.value="";next.dispatchEvent(new Event("input",{bubbles:true}));
      return result;
    });
    assert(result.value&&result.focus&&result.found,JSON.stringify(result));
  });

  await run("largeAndUnassigned",async()=>{
    const result=await page.evaluate(async()=>{
      const {panel,send,snapshots}=window;
      panel.closeDialog();
      const large=structuredClone(snapshots.large);
      send(large);await panel.go("groups");
      const content=panel.shadowRoot.querySelector("main");
      const groups=large.groups.length, height=content.scrollHeight;
      const small=structuredClone(snapshots.small);
      small.rooms=[];
      for(const row of [...small.sources,...small.water_leak.sources]){row.area_name=null;row.area=null;row.floor=null;row.area_id=null;}
      send(small);await panel.go("overview");
      const main=panel.shadowRoot.querySelector("main");
      return {groups,height,found:main.innerText.includes(small.sources[0].name),overflow:document.documentElement.scrollWidth>innerWidth+2};
    });
    assert(result.found&&!result.overflow,"Missing unassigned detector or horizontal overflow");
    return result;
  });

  if(performanceChecks)await run("largeUpdates",async()=>{
    await show("large");
    const cdp=await page.context().newCDPSession(page);
    try{
      await cdp.send("Performance.enable");
      const measure=async()=>{
        await cdp.send("HeapProfiler.collectGarbage");
        const {metrics}=await cdp.send("Performance.getMetrics");
        return Object.fromEntries(metrics.filter(m=>["Nodes","JSHeapUsedSize","LayoutCount"].includes(m.name)).map(m=>[m.name,m.value]));
      };
      const before=await measure();
      const timing=await page.evaluate(async()=>{
        const {panel,snapshots,send}=window;
        const el=panel.shadowRoot.querySelector("main"), durations=[];
        for(let i=0;i<20;i++){
          const snapshot=structuredClone(snapshots.large), start=performance.now();
          send(snapshot);
          panel.shadowRoot.querySelector("main").getBoundingClientRect();
          durations.push(Math.round(performance.now()-start));
          await new Promise(resolve=>requestAnimationFrame(resolve));
        }
        durations.sort((a,b)=>a-b);
        return {identicalKeptMain:el.isConnected,medianMs:durations[10],maxMs:durations[19]};
      });
      if(candidate)assert(timing.identicalKeptMain,"Identical updates replaced the main view");
      return {before,after:await measure(),...timing};
    }finally{await cdp.detach();}
  });

  if(candidate)await run("scrollToAlarm",async()=>{
    await show("large");
    const result=await page.evaluate(async()=>{
      const {panel,snapshots,send,activate}=window, root=panel.shadowRoot;
      const frame=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
      const bottom=root.querySelector("main .author-credit");
      bottom.scrollIntoView({block:"center"});bottom.focus({preventScroll:true});
      const data=activate(structuredClone(snapshots.large));
      send(data);
      await frame();
      const access=root.querySelector(".live-shortcut");
      const hit=node=>{
        const r=node.getBoundingClientRect();
        return r.height>=44 && node.contains(root.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
      };
      const prior=hit(access), userFocus=root.activeElement?.dataset.sticky, userVisible=hit(root.activeElement);
      access.focus();
      const change=structuredClone(data);
      change.sources[0].capability.details.maintenance.battery_percent=71;
      send(change);
      await frame();
      const link=root.querySelector(".live-shortcut");
      return {prior,userFocus,userVisible,visible:hit(link),focused:link===root.activeElement};
    });
    assert(result.prior&&result.visible&&result.focused&&result.userVisible&&result.userFocus==="author-credit",JSON.stringify(result));
    await panel.locator(".live-shortcut").click();
    assert.equal(new URL(page.url()).searchParams.get("incident"),"heat-live");
  });

  if(candidate)await run("practiceFocusDuringAlarm",async()=>{
    await show("large");
    const buttons=panel.locator("main button.source-route:visible");
    const current=buttons.nth(Math.floor(.7*await buttons.count()));
    await current.focus();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    const result=await page.evaluate(async()=>{
      const frame=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      await frame();
      const {panel,activate,send}=window, root=panel.shadowRoot;
      const before=root.activeElement.dataset.sticky;
      const start=root.activeElement.getBoundingClientRect().top;
      send(activate(structuredClone(panel.data)));
      await frame(); await frame();
      const node=root.activeElement, r=node.getBoundingClientRect();
      return {before,start,after:node.dataset.sticky,top:r.top,visible:[r.top+3,r.top+r.height/2,r.bottom-3]
        .every(y=>node.contains(root.elementFromPoint(r.left+r.width/2,y)))};
    });
    assert(result.before?.startsWith("route-")&&result.after===result.before.replace(/^route-/,"reading-")&&result.visible,JSON.stringify(result));
    return result;
  });

  if(candidate)await run("scrollPastFocus",async()=>{
    await show("large");
    const result=await page.evaluate(async()=>{
      const {panel,snapshots,send}=window, root=panel.shadowRoot;
      const frame=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      const field=root.querySelector("main input:not([type=hidden])");
      field.focus();
      await frame();
      root.querySelector(".author-credit").scrollIntoView({block:"end",behavior:"instant"});
      await frame();
      const last=()=>root.querySelector(".author-credit").getBoundingClientRect().bottom;
      const before=last();
      const data=structuredClone(snapshots.large);
      data.sources[0].capability.details.maintenance.battery_percent=64;
      send(data); await frame();
      return {before,after:last(),restored:!!field.dataset.sticky&&root.activeElement?.dataset.sticky===field.dataset.sticky};
    });
    assert(result.restored&&Math.abs(result.before-result.after)<3,JSON.stringify(result));
  });

  if(candidate)await run("roomDirectory",async()=>{
    await show("unassigned");
    const rows=panel.locator(".floor-room");
    assert.equal(await rows.count(),5);
    await rows.first().click();
    await dialog.locator(".dialog-close").click();
    await panel.locator('[data-sticky="all-room-readings"]').click();
    assert.equal(await dialog.locator(".source-list .source").count(),7);
    await page.keyboard.press("Escape");
    await show("studio");
    await panel.locator(".floor-link").click();
    assert.equal(await panel.locator(".filtered-devices .source-entry").count(),3);
  });

  if(candidate && page.viewportSize().width<700)await run("mobileInsets",async()=>{
    await show("phones");
    const measured=await page.evaluate(async()=>{
      const {panel,send,snapshots}=window, root=panel.shadowRoot;
      const frame=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      panel.style.cssText+=";--safe-bottom:34px;--safe-top:24px;--safe-left:18px;--safe-right:18px";
      await frame();
      let main=root.querySelector("main");
      const credit=main.querySelector(".author-credit");
      credit.scrollIntoView({block:"center"});credit.focus({preventScroll:true});
      await frame();
      const top=main.scrollTop;
      const data=structuredClone(snapshots.usual);
      data.sources[0].capability.details.maintenance.battery_percent=64;
      send(data); await frame();
      main=root.querySelector("main");
      const nav=root.querySelector(".house-tabs");
      const last=root.querySelector("main .author-credit").getBoundingClientRect();
      return {stable:top>0&&Math.abs(main.scrollTop-top)<2,focus:root.activeElement?.classList.contains("author-credit"),
        above:last.bottom<=nav.getBoundingClientRect().top,ends:Math.abs(main.getBoundingClientRect().bottom-nav.getBoundingClientRect().top)<1,
        inset:nav.lastElementChild.getBoundingClientRect().bottom<=innerHeight-34,
        docFits:document.documentElement.scrollHeight<=innerHeight+1};
    });
    assert(Object.values(measured).every(Boolean),JSON.stringify(measured));
    return measured;
  });

  if(candidate && page.viewportSize().width<700)await run("keyboardResize",async()=>{
    await show("water");
    const input=dialog.locator("#group-name");
    const original=page.viewportSize();
    const check=async()=>{
      await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
      const state=await dialog.evaluate(modal=>{
        const root=modal.getRootNode();
        const field=root.activeElement;
        const visible=node=>{
          const r=node.getBoundingClientRect();
          return r.top>=0&&r.bottom<=innerHeight+1&&node.contains(root.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
        };
        return {active:field?.id||field?.tagName,visible:visible(field),submit:visible(modal.querySelector("button[type=submit]"))};
      });
      assert(state.visible&&state.submit,JSON.stringify(state));
    };
    try{
      await input.fill("Short window");
      await page.setViewportSize({width:original.width,height:340});
      await check();
      for(let i=0;i<5;i++){await page.keyboard.press("Tab");await check();}
      await input.focus();
      await page.setViewportSize(original);
      await check();
      assert.equal(await input.inputValue(),"Short window");
    }finally{
      await page.setViewportSize(original);
      await panel.evaluate(el=>{for(const side of ["top","bottom","left","right"])el.style.removeProperty("--safe-"+side);});
    }
  });

  await run("roleDowngrade",async()=>{
    await show("active");
    const cleared=await page.evaluate(()=>{
      const {panel,hass}=window, name=panel.data.heat.sources[0].name;
      panel.hass={...hass,user:{id:"sim-member",is_admin:false}};
      return !panel.data && !panel.shadowRoot.querySelector("dialog") && !panel.shadowRoot.querySelector("main").innerText.includes(name);
    });
    assert(cleared,"Read-only household member retained admin snapshot");
  });
  return results;
};
