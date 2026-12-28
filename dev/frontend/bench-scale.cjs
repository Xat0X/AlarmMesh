// Run via ALARMMESH_BENCH=scale node dev/frontend/check-climate.cjs.
// Only a mocked subscription. Measure rendering + forced layout, excluding network.
const assert = require("node:assert/strict");

module.exports = async page => {
  await page.waitForFunction(()=>getComputedStyle(document.querySelector("alarmmesh-panel").shadowRoot.querySelector(".shell")).getPropertyValue("--ink").trim());
  await page.evaluate(()=>document.fonts.ready);
  const results = await page.evaluate(async () => {
    const panel = document.querySelector("alarmmesh-panel"), root = panel.shadowRoot;
    const data = window.fixture, stats = [];
    const metrics = [["temperature","°C",20],["humidity","%",55],["co2","ppm",680],["temperature","°C",19],["humidity","%",54]];
    data.activity = {events:Array.from({length:100},(_,i)=>({
      source:"sensor.sim_"+i, category:"climate", kind:"co2", result:"accepted",
      groups:[], observed_at:new Date(1760000000000-i*60000).toISOString()
    }))};
    const layout = () => root.querySelector("main").scrollHeight;
    const median = samples => +samples.slice(1).sort((a,b)=>a-b)[3].toFixed(2);
    for(const count of [100,250,500,1000]) {
      data.climate.sensors = Array.from({length:count},(_,i)=>{
        const room = Math.floor(i/5), level = Math.floor(room/10);
        const [metric,unit,value] = metrics[i%5];
        return {source:"k"+i,entity:"sensor.sim_"+i,area:"Room "+room,area_id:"room"+room,
          floor:{name:"Level "+level,id:"level"+level,level},name:"Sensor "+i,metric,unit,value};
      });
      window.push(structuredClone(data));
      for(const view of ["overview","activity","climate"]) {
        const open = [], change = [];
        for(let i=0;i<8;i++){
          await panel.go("settings",false);
          layout();
          let start=performance.now();
          await panel.go(view,false);
          layout();
          open.push(performance.now()-start);
          data.climate.sensors[0].value=21+i;
          const snapshot=structuredClone(data);
          start=performance.now();
          window.push(snapshot);
          layout();
          change.push(performance.now()-start);
        }
        stats.push({count,view,open:median(open),change:median(change),
          nodes:root.querySelectorAll("main *").length,events:root.querySelectorAll(".activity-row").length,
          rooms:root.querySelectorAll(".climate-only").length, cards:root.querySelectorAll(".climate-card").length});
      }
    }
    return {stats,calls:window.calls.length};
  });
  // A bounded soak test. Check that the dashboard keeps focus and the same
  // nodes during ordinary updates. Heap sizes are observations, not limits.
  const cdp=await page.context().newCDPSession(page);
  const heap=async()=>{
    await cdp.send("HeapProfiler.collectGarbage");
    return (await cdp.send("Runtime.getHeapUsage")).usedSize;
  };
  results.batches=[];
  for(let n=0;n<3;n++) {
    const sample=await page.evaluate(async()=>{
      const panel=document.querySelector("alarmmesh-panel"), root=panel.shadowRoot;
      await panel.go("activity",false);
      const event=root.querySelector(".activity-row");
      for(let i=0;i<50;i++) {
        window.fixture.climate.sensors[i].value++;
        window.push(structuredClone(window.fixture));
      }
      const keptLog=event===root.querySelector(".activity-row");
      await panel.go("overview",false);
      const sensor=root.querySelector('[data-sticky="trend-k0"]');
      sensor.focus();
      for(let i=0;i<200;i++){
        window.fixture.climate.sensors[i%100].value++;
        window.push(structuredClone(window.fixture));
        if(i%20===19) await new Promise(resolve=>requestAnimationFrame(resolve));
      }
      return {keptLog,focused:root.activeElement===sensor,nodes:root.querySelectorAll("main *").length,
        calls:window.calls.length,value:sensor.querySelector("strong").textContent,
        expected:window.fixture.climate.sensors[0].value+" °C"};
    });
    assert.ok(sample.keptLog && sample.focused);
    assert.equal(sample.value,sample.expected);
    assert.equal(sample.calls,0);
    assert.equal(sample.nodes,results.stats.find(row=>row.count===1000 && row.view==="overview").nodes);
    results.batches.push({...sample,heap:await heap()});
  }
  await cdp.detach();
  console.log(JSON.stringify(results));
  assert.equal(results.calls,0);
  for(const row of results.stats) {
    if(row.view==="activity") assert.equal(row.events,100);
    if(row.view==="overview") assert.equal(row.rooms,row.count/5);
    if(row.view==="climate") assert.equal(row.cards,24);
  }
};
