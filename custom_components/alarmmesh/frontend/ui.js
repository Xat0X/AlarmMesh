const hazardKeys = {co: "carbon_monoxide", heat: "heat", gas: "gas", manual: "manual", water: "water_leak", level: "level"};
const hazardIcons = {co:"molecule-co", heat:"thermometer-alert", gas:"gas-cylinder", manual:"gesture-tap-button", water:"water-alert", level:"waves-arrow-up"};
// Calm device symbols for resting overviews; hazardIcons keep their alert form for incidents.
const kindIcons = {smoke:"smoke-detector-variant", co:"molecule-co", heat:"thermometer", gas:"gas-cylinder", manual:"gesture-tap-button", water:"water-outline", level:"waves"};
const stateIcons = {care:"wrench-outline", alarm:"alarm-light-outline", fault:"alert-outline", unknown:"help-circle-outline", recovered:"restore", ok:"check-circle-outline"};
const stateLabels = {care:"needsAttention", alarm:"stateAlarm", fault:"stateFault", unknown:"stateUnknown", recovered:"stateRecovered", ok:"stateOk"};
const stateRank = {alarm:0, fault:1, unknown:2, recovered:3, ok:4};
const worstState = states => states.reduce((worst, state) => stateRank[state] < stateRank[worst] ? state : worst, "ok");
const hazardData = (data, kind) => data?.[hazardKeys[kind]];
// An active incident can outlive an unavailable sensor. A reading can also
// arrive before its incident. Show each source once, without inventing an ID.
export function activeReadings(hazard) {
  const active = (hazard?.incidents || []).filter(r => r.status === "active");
  const recorded = new Set(active.map(r => r.source));
  for (const source of hazard?.sources || []) {
    if (source.state === "on" && !recorded.has(source.key)) {
      active.push({id:null,source:source.key,name:source.name,area:source.area});
      recorded.add(source.key);
    }
  }
  return active;
}
const soundEntry = (catalog, id) => {
  const entry = catalog?.[id];
  if (typeof entry !== "string") return entry;
  return id === "default" ? {group:"default", label:entry} : {group:"voice", label:entry, kinds:[entry.startsWith("sound_water") ? "water" : "smoke"]};
};
const soundGroups = ["default", "tone", "voice"];
const otherSources = data => Object.entries(hazardKeys).flatMap(([kind, key]) =>
  (data?.[key]?.sources || []).map(source => ({...source, kind})));

// Safe DOM construction: names, labels and registry data are always text nodes.
const el = (tag, text, cls) => {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (cls) node.className = cls;
  return node;
};
const icon = (name) => {
  const node = el("ha-icon");
  node.setAttribute("icon", `mdi:${name}`);
  node.setAttribute("aria-hidden", "true");
  return node;
};
const button = (label, action, cls = "button") => {
  const node = el("button", label, cls);
  node.type = "button";
  node.addEventListener("click", action);
  return node;
};

export { hazardKeys, hazardIcons, kindIcons, stateIcons, stateLabels, stateRank, worstState, hazardData, soundEntry, soundGroups, otherSources, el, icon, button };

// Elapsed time is derived only from an observed start. Never guess a missing timestamp.
export function elapsed(start) {
  const node = el("span", "", "elapsed");
  if (Number.isFinite(Date.parse(start))) node.dataset.since = start;
  return node;
}
export function refreshElapsed(host) {
  clearTimeout(host.elapsedTimer);
  const timers = host.shadowRoot.querySelectorAll(".elapsed[data-since]");
  if (!timers.length || !host.isConnected) return;
  for (const node of timers) {
    const minutes = Math.floor((Date.now() - Date.parse(node.dataset.since)) / 60000);
    const label = minutes < 0 ? "" : " · " + (minutes < 1 ? "< 1 min" :
      (minutes >= 60 ? Math.floor(minutes / 60) + " h " : "") + minutes % 60 + " min");
    if (node.textContent !== label) node.textContent = label;
  }
  host.elapsedTimer = setTimeout(() => refreshElapsed(host), 30000);
  host.elapsedTimer?.unref?.();
}

// Match CO2 / CO₂, PM2.5 / PM25 and accented area names consistently.
export const normalSearch = value => String(value ?? "").normalize("NFKD")
  .replace(/\p{M}/gu,"").toLowerCase().replace(/pm2[.,]5/g,"pm25").trim();

// Match in any order, including across fields, without changing stored names.
export function searchTerms(value) {
  return normalSearch(value).split(/\s+/).filter(Boolean);
}
export function matchesTerms(words,...fields) {
  if(!words.length) return true;
  const text=normalSearch(fields.join(" "));
  return words.every(word=>text.includes(word));
}
