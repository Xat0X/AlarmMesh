// Synthetic, repeatable entry and filtering workload. Timings are descriptive.
module.exports=async function benchmark(page) {
  const report=await page.evaluate(()=>{
    const panel=document.querySelector("alarmmesh-panel"),root=panel.shadowRoot;
    const base=window.fixture.climate.sensors[0];
    const sensors=Array.from({length:240},(_,i)=>({...base,source:"key"+i,entity:"sensor.room_"+i,
      name:"Sensor "+i,area:"Zone "+Math.floor(i/10),area_id:"zone"+Math.floor(i/10),value:18+i%12/10}));
    window.fixture.climate={sensors,rules:[],revision:0};
    window.push(window.fixture);
    const stats={};
    for (const view of ["overview","climate"]) {
      panel.go(view);
      const samples=[];
      for(let i=0;i<8;i++){
        sensors[0].value+=0.1;
        const start=performance.now();
        window.push(structuredClone(window.fixture));
        void root.querySelector("main").scrollHeight;
        samples.push(performance.now()-start);
      }
      stats[view]={ms:Math.round(samples.slice(1).sort((a,b)=>a-b)[3]*10)/10,
        elements:root.querySelectorAll("main *").length,cards:root.querySelectorAll(".climate-card").length};
    }
    const input=root.querySelector("[name=climate-query]");
    input.value="sensor 239";input.dispatchEvent(new Event("input",{bubbles:true}));
    stats.found=root.querySelectorAll(".climate-card").length;
    stats.calls=window.calls.length;
    return stats;
  });
  console.log("240 sensors",JSON.stringify(report));
  if(report.calls || report.found!==1) throw Error("Unexpected data request or missing search result");
  if(process.env.ALARMMESH_BENCH==="verify" && report.climate.cards>24) throw Error("Expected a bounded first page");
};
