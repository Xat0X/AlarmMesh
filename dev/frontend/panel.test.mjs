import test from "node:test";
import assert from "node:assert/strict";
import { parseHTML } from "linkedom";
import { readFile } from "node:fs/promises";

const { window } = parseHTML("<!doctype html><html><body></body></html>");
for (const key of ["window", "document", "HTMLElement", "customElements", "Event", "CustomEvent"]) globalThis[key] = window[key];
// Linkedom has DOM, not a layout engine or native modal behavior. Those checks
// belong to the separate real-browser acceptance, never inferred from this shim.
HTMLElement.prototype.showModal = function () { this.setAttribute("open", ""); };
await import("../../custom_components/alarmmesh/frontend/panel.js");

const source = { entity_id: "binary_sensor.simulation_a", name: "Detector A", area_id: null, area_name: null, status: "NO_SMOKE_REPORTED", ha_state: "off", groups: [], model: null };
const normal = () => ({ available: true, title: "Simulation only", entry_id: "test-entry", revision: 0, result: { smoke: "NO_SMOKE_REPORTED", availability: "COMPLETE" }, usable: 1, sources: [{ ...source }], rooms: [{ id: null, name: null, members: [source.entity_id], result: { smoke: "NO_SMOKE_REPORTED", availability: "COMPLETE" } }], groups: [] });
const tick = () => new Promise(resolve => setImmediate(resolve));
function setup(language = "en") {
  const listeners = new Map();
  const transport = { callbacks: [], stopped: 0,
    addEventListener(type, callback) { listeners.set(type, callback); },
    removeEventListener(type, callback) { if (listeners.get(type) === callback) listeners.delete(type); },
    async subscribeMessage(callback, message) { assert.equal(message.type, "alarmmesh/subscribe"); this.callbacks.push(callback); return () => { this.stopped++; }; },
    event(type) { listeners.get(type)?.(); },
  };
  const calls = [];
  const panel = document.createElement("alarmmesh-panel");
  panel.hass = { language, user: { is_admin: true }, themes: { darkMode: false }, connection: transport, async callWS(command) { calls.push(command); return { revision: 1 }; } };
  document.body.append(panel);
  transport.callbacks.at(-1)(normal());
  return { panel, transport, calls, root: panel.shadowRoot, listeners };
}

test("quiet overview groups smoke and leak readings by actual floor, with missing metadata last", () => {
  const {panel,root,transport,calls} = setup("nl"), data = normal();
  data.sources[0].floor = {id:"upper",name:"Boven",level:1};
  data.sources[0].area_name = "Overloop"; data.sources[0].area_id = "landing";
  data.rooms[0].id = "landing"; data.rooms[0].name = "Overloop";
  data.water_leak = {incidents:[],sources:[
    {key:"sink",name:"Gootsteen",area_id:"kitchen",area:"Keuken",floor:{id:"below",name:"Beneden",level:-1},state:"off"},
    {key:"drip",name:"Reservemelder",area_id:null,state:"unavailable"}
  ]};
  transport.callbacks.at(-1)(data);
  assert.deepEqual([...root.querySelectorAll(".floor-card h3")].map(e=>e.textContent),["Boven","Beneden","Zonder verdieping"]);
  assert.deepEqual([...root.querySelectorAll(".diagram-labels span")].map(e=>e.textContent),["Boven","Beneden"]);
  assert.equal(root.querySelector(".floor-head small").textContent, panel.detectorCount(1));
  assert.match(root.querySelector(".floor-reading[data-attention=true]").textContent,/Reservemelder/);
  assert.equal(root.querySelector(".status-board").dataset.state,"attention");
  root.querySelectorAll(".floor-room")[1].click();
  assert.match(root.querySelector("dialog").textContent,/Gootsteen/);
  assert.deepEqual(calls,[]); panel.remove();
});

test("a later smoke alarm leads the overview and both buttons keep their own incident id", () => {
  const {panel,root,transport,calls} = setup("nl"), data = normal();
  data.result.smoke = data.sources[0].status = "SMOKE_REPORTED";
  data.activity = {events:[],source_incidents:{[source.entity_id]:"smoke-one"}};
  data.water_leak = {sources:[{key:"washer",name:"Wasmachine",state:"on"}],incidents:[
    {source:"washer",id:"water-first",status:"active",name:"Wasmachine",started:"2026-11-30T12:00:00Z",phones:{}}
  ]};
  transport.callbacks.at(-1)(data);
  assert.equal(root.querySelector(".floor-overview"),null);
  assert.deepEqual([...root.querySelectorAll(".priority-incident")].map(b=>b.dataset.kind),["smoke","water"]);
  root.querySelector('[data-kind="water"].priority-incident').click(); assert.equal(panel.linkedIncident,"water-first");
  panel.go("overview"); root.querySelector('[data-kind="smoke"].priority-incident').click();
  assert.equal(panel.linkedIncident,"smoke-one");
  assert.deepEqual(calls,[]); panel.remove();
});

test("four screens use pushed data, safe long labels and existing HA metadata", async () => {
  const { panel, root, transport } = setup();
  const data = normal(); data.sources[0].name = '<img src=x onerror="bad()">' + " Long".repeat(60);
  transport.callbacks.at(-1)(data);
  for (const page of ["devices", "rooms", "groups", "overview"]) {
    root.querySelector(`[data-page="${page}"]`).click();
    assert.equal(root.querySelector('[aria-current="page"]').dataset.page, page);
  }
  assert.equal(root.querySelector(".section-head button").textContent, "All rooms");
  panel.go("devices");
  assert.ok([...root.childNodes].map(n => n.textContent).join("").includes(data.sources[0].name));
  assert.equal(root.querySelectorAll(".source img").length, 0);
  assert.ok([...root.childNodes].map(n => n.textContent).join("").includes("No area"));
  assert.ok(![...root.childNodes].map(n => n.textContent).join("").includes("Heiman"));
  panel.remove(); await tick();
});

test("detail shows actual source state and closes without writing", () => {
  const { panel, root, calls } = setup("nl");
  panel.go("devices"); root.querySelector(".source").click();
  assert.ok(root.querySelector("dialog").textContent.includes(source.entity_id));
  assert.ok(root.querySelector("dialog").textContent.includes("off"));
  assert.ok(root.querySelector("dialog").textContent.includes("Geen ruimte"));
  root.querySelector("dialog .dialog-close").click();
  assert.equal(root.querySelector("dialog"), null); assert.deepEqual(calls, []);
  panel.remove();
});

test("push preserves backend smoke priority and an unsaved group form", () => {
  const { panel, root, transport } = setup();
  panel.openDialog({ kind: "edit", group: null });
  const input = root.querySelector("#group-name"); input.value = "Unsaved";
  const dialog = root.querySelector("dialog");
  const data = normal(); data.result = { smoke: "SMOKE_REPORTED", availability: "INCOMPLETE" }; data.sources[0].status = "SMOKE_REPORTED";
  transport.callbacks.at(-1)(data);
  assert.ok(root.querySelector(".hero.alarm").textContent.includes("Smoke reported"));
  assert.ok(root.querySelector(".hero").textContent.includes("Source information incomplete"));
  assert.equal(root.querySelector("dialog"), dialog);
  assert.equal(input.value, "Unsaved");
  panel.remove();
});

test("HA entity information receives the source after releasing our modal", () => {
  const { panel, root } = setup();
  panel.go("devices"); root.querySelector(".source").click();
  let observed = false;
  panel.addEventListener("hass-more-info", event => {
    assert.equal(root.querySelector("dialog"), null);
    assert.equal(event.detail.entityId, source.entity_id);
    observed = true;
  });
  [...root.querySelectorAll("dialog button")].find(node => node.textContent === "Home Assistant").click();
  assert.equal(observed, true); panel.remove();
});

test("empty, unloaded and disconnected data never retain an old current status", async () => {
  const { panel, root, transport, listeners } = setup();
  const data = normal(); data.sources = []; data.rooms = []; data.result = { smoke: "INDETERMINATE", availability: "NOT_CONFIGURED" }; data.usable = 0;
  transport.callbacks.at(-1)(data);
  assert.ok(root.querySelector(".welcome").textContent.includes("Choose a detector already in Home Assistant"));
  transport.event("disconnected"); assert.equal(panel.data, null);
  assert.ok([...root.childNodes].map(n => n.textContent).join("").includes("Connection lost"));
  const old = transport.callbacks.at(-1); old(normal()); assert.equal(panel.data, null);
  transport.event("ready"); await tick();
  transport.callbacks.at(-1)({ available: false });
  assert.ok([...root.childNodes].map(n => n.textContent).join("").includes("not loaded"));
  panel.remove(); assert.equal(listeners.size, 0);
});

test("group form validates, trims and sends revision with selected memberships", async () => {
  const { panel, root, calls } = setup();
  panel.openDialog({ kind: "edit", group: null });
  const form = root.querySelector("form");
  const input = form.querySelector("#group-name"); input.value = "   ";
  form.dispatchEvent(new Event("submit", { cancelable: true })); await tick();
  assert.equal(calls.length, 0); assert.ok([...root.childNodes].map(n => n.textContent).join("").includes("1–64"));
  input.value = "  My group  "; form.querySelector('[name="member"]').checked = true;
  form.dispatchEvent(new Event("submit", { cancelable: true })); form.querySelector(".save-reviewed-group").click(); await tick();
  assert.deepEqual(calls[0], { type: "alarmmesh/group", operation: "create", revision: 0, name: "My group", members: [source.entity_id] });
  assert.equal(root.querySelector("dialog"), null); panel.remove();
});

test("stale editor conflicts remain visible without replacing saved browser inputs", async () => {
  const { panel, root } = setup();
  panel._hass.callWS = async () => { throw { code: "conflict" }; };
  panel.openDialog({ kind: "edit", group: null });
  root.querySelector("#group-name").value = "Keep my draft";
  root.querySelector("form").dispatchEvent(new Event("submit", { cancelable: true })); root.querySelector("form").querySelector(".save-reviewed-group").click(); await tick();
  assert.ok(root.querySelector("dialog").textContent.includes("Another browser"));
  assert.equal(root.querySelector("#group-name").value, "Keep my draft");
  panel.remove();
});

test("delete has a separate confirmation and cancellation makes no write", () => {
  const { panel, root, calls } = setup();
  panel.openDialog({ kind: "delete", group: { id: "a".repeat(32), name: "Home" } });
  assert.ok(root.querySelector("dialog").textContent.includes("Delete this group?"));
  panel.closeDialog(); assert.deepEqual(calls, []); panel.remove();
});

test("a lost save acknowledgement does not claim the server made no change", async () => {
  const { panel, root } = setup();
  panel._hass.callWS = async () => { throw { code: "unknown_error" }; };
  panel.openDialog({ kind: "edit", group: null });
  root.querySelector("#group-name").value = "Unconfirmed save";
  root.querySelector("form").dispatchEvent(new Event("submit", { cancelable: true }));
  root.querySelector(".save-reviewed-group").click();
  await tick();
  assert.ok(root.querySelector("#group-error").textContent.includes("could not be confirmed"));
  assert.ok(!root.querySelector("#group-error").textContent.includes("not replaced"));
  assert.equal(root.querySelector("#group-name").value, "Unconfirmed save");
  panel.remove();
});

test("language, theme and unauthorized session react to HA context", () => {
  const { panel, root } = setup();
  panel.hass = { ...panel._hass, language: "nl", themes: { darkMode: true } };
  assert.equal(root.querySelector("main h1").textContent, "Woning"); assert.ok(root.querySelector(".shell.dark"));
  panel.hass = { ...panel._hass, user: { is_admin: false } };
  assert.equal(panel.data, null); assert.ok([...root.childNodes].map(n => n.textContent).join("").includes("beheerders"));
  panel.remove();
});

test("every product label has Dutch and English text; no remote runtime imports", async () => {
  const { TEXT } = await import("../../custom_components/alarmmesh/frontend/translations.js");
  assert.deepEqual(Object.keys(TEXT.en).sort(), Object.keys(TEXT.nl).sort());
  for (const locale of Object.values(TEXT)) assert.ok(!/[A-Za-z]\?[A-Za-z]|\uFFFD/.test(Object.values(locale).join(" ")), "Translation contains a broken character");
  const js = await readFile(new URL("../../custom_components/alarmmesh/frontend/panel.js", import.meta.url), "utf8");
  const withoutAuthorLink = js.replace('credit.href = "https://github.com/Xat0X";', "")
    .replace('a.href = "https://www.zigbee2mqtt.io/devices/"+encodeURIComponent(slug)+".html";', "")
    .replace('document.createElementNS("http://www.w3.org/2000/svg", "svg")', "");
  assert.ok(!/innerHTML|window\.openai|Tweak|https?:\/\//.test(withoutAuthorLink));
});

test("the footer identifies the author and explains the safety limits in both languages", () => {
  for (const [language, safety] of [["en", /cannot replace a certified fire alarm system/], ["nl", /gecertificeerd brandalarmsysteem niet vervangen/]]) {
    const {panel, root, calls} = setup(language);
    const footer = root.querySelector("footer");
    assert.match(footer.textContent, safety);
    const link = footer.querySelector("a");
    assert.equal(link.textContent, "Created with ❤️ by Xat0X");
    assert.equal(link.getAttribute("href"), "https://github.com/Xat0X");
    assert.equal(link.getAttribute("rel"), "noopener noreferrer");
    assert.deepEqual(calls, []);
    panel.remove();
  }
});

function linkedData() {
  const data = normal();
  const other = { ...source, entity_id: "binary_sensor.simulation_b", name: "Detector B", capability: { origin: "zha", status: "linkable", reason: "no_safe_stop", controls: [{ source: "binary_sensor.simulation_b", target: "siren.simulation_b", profile: "smszb_zha", identity: "a".repeat(64), safe_stop: false }] } };
  data.sources.push(other);
  data.sources[0].capability = { origin: "mqtt", status: "not_confirmed", reason: "control_missing", controls: [] };
  return data;
}

test("attic sounder unlocks in the open group form and a changed gate invalidates consent", async () => {
  const { panel, root, transport, calls } = setup("nl");
  const data = linkedData();
  const attic = data.sources[1];
  const control = attic.capability.controls[0];
  const update = (status, reason) => {
    attic.capability = { status, reason, controls: [control] };
    transport.callbacks.at(-1)(data);
  };
  update("setting_needed", "aqara_linkage_missing");
  panel.openDialog({ kind: "edit", group: null });
  const form = root.querySelector("form");
  const box = () => form.querySelectorAll('[name="link-target"]')[1];
  const help = () => box().closest(".binding-row").querySelector(".binding-help").textContent;
  form.querySelector("#group-name").value = "Mijn zolder";
  for (const member of form.querySelectorAll('[name="member"]')) member.checked = true;
  form.querySelector('[name="link-enabled"]').checked = true;
  assert.ok(box().disabled && help().includes("apparaatpagina"));
  update("setting_needed", "aqara_linkage_required");
  assert.ok(box().disabled && help().includes("uit staat"));
  update("linkable", "no_safe_stop");
  assert.equal(box().disabled, false);
  assert.equal(box().checked, false);
  box().checked = true;
  form.dispatchEvent(new Event("submit", { cancelable: true }));
  await tick();
  form.querySelector(".confirm-ack").checked = true;
  update("setting_needed", "aqara_linkage_unavailable");
  update("linkable", "no_safe_stop");
  assert.equal(form.querySelector(".confirm-ack").checked, false);
  form.querySelector(".confirm-ack").checked = true;
  form.querySelector(".confirm-linking").click();
  await tick();
  assert.deepEqual(calls, []);
  assert.equal(form.querySelector("#group-name").value, "Mijn zolder");
  panel.remove();
});

test("linked sounding is off by default and requires an exact preview plus acknowledgement", async () => {
  const { panel, root, calls, transport } = setup();
  transport.callbacks.at(-1)(linkedData());
  panel.openDialog({ kind: "edit", group: null });
  const form = root.querySelector("form");
  root.querySelector("#group-name").value = "Mixed group";
  assert.equal(Boolean(form.querySelector('[name="link-enabled"]').checked), false);
  for (const input of form.querySelectorAll('[name="member"]')) input.checked = true;
  form.querySelector('[name="link-enabled"]').checked = true;
  const options = form.querySelectorAll('input[name="link-target"]');
  assert.equal(options[0].disabled, true);
  assert.ok(options[0].closest(".binding-row").querySelector(".binding-help").textContent.includes("missing or disabled"));
  assert.equal(options[1].type, "checkbox");
  assert.equal(options[1].checked, false);
  options[1].checked = true;
  form.dispatchEvent(new Event("submit", { cancelable: true })); await tick();
  assert.deepEqual(calls, []);
  assert.ok(root.querySelector(".link-confirmation").textContent.includes("Detector A → Detector B"));
  assert.ok(root.querySelector(".link-confirmation").textContent.includes("safe automatic stopping is not proven"));
  root.querySelector(".confirm-linking").click(); await tick();
  assert.deepEqual(calls, []);
  root.querySelector(".confirm-ack").checked = true;
  root.querySelector(".confirm-linking").click(); await tick();
  assert.equal(calls.length, 1);
  assert.equal(calls[0].confirmed, true);
  assert.deepEqual(calls[0].linking, { enabled: true, bindings: [{ source: "binary_sensor.simulation_b", target: "siren.simulation_b", profile: "smszb_zha", identity: "a".repeat(64) }] });
  panel.remove();
});

test("a changed device at the same target needs explicit replacement", async () => {
  const { panel, root, transport, calls } = setup();
  const data = linkedData(), control = data.sources[1].capability.controls[0];
  const old = { source: control.source, target: control.target, profile: control.profile, identity: "b".repeat(64) };
  const group = { id: "g", name: "Floor", members: data.sources.map(s => s.entity_id), unselected: [], linking: { enabled: false, bindings: [old] } };
  data.groups = [group]; transport.callbacks.at(-1)(data); panel.openDialog({ kind: "edit", group });
  const form = root.querySelector("form"), field = form.querySelectorAll('input[name="link-target"]')[1];
  assert.ok(!field.checked && !field.disabled);
  assert.ok(form.querySelector(".stale-binding button"));
  form.querySelector('[name="link-enabled"]').checked = true;
  form.dispatchEvent(new Event("submit", { cancelable: true })); await tick();
  assert.equal(root.querySelector(".link-confirmation"), null);
  assert.deepEqual(calls, []);
  field.checked = true; field.dispatchEvent(new Event("change"));
  form.dispatchEvent(new Event("submit", { cancelable: true })); await tick();
  form.querySelector(".confirm-ack").checked = true; form.querySelector(".confirm-linking").click(); await tick();
  assert.equal(calls[0].linking.bindings[0].identity, control.identity);
  panel.remove();
});

test("missing sounder cannot enable; cancelled confirmation writes nothing", async () => {
  const { panel, root, calls, transport } = setup("nl");
  transport.callbacks.at(-1)(linkedData());
  panel.openDialog({ kind: "edit", group: null });
  root.querySelector("#group-name").value = "Niet opslaan";
  for (const input of root.querySelectorAll('[name="member"]')) input.checked = true;
  root.querySelector('[name="link-enabled"]').checked = true;
  root.querySelector("form").dispatchEvent(new Event("submit", { cancelable: true })); await tick();
  assert.ok(root.querySelector("#group-error").textContent.includes("minstens twee"));
  assert.deepEqual(calls, []);
  panel.closeDialog(); assert.deepEqual(calls, []); panel.remove();
});

test("incident UI distinguishes smoke, failed requests and physical uncertainty", () => {
  const { panel, root, transport } = setup();
  const data = linkedData();
  data.result = { smoke: "SMOKE_REPORTED", availability: "INCOMPLETE" };
  data.incident = { active_sources: [source.entity_id], targets: [{ source: "binary_sensor.simulation_b", target: "siren.simulation_b", status: "failed" }] };
  transport.callbacks.at(-1)(data);
  assert.ok(root.querySelector(".hero.alarm").textContent.includes("Smoke reported"));
  assert.ok(root.querySelector(".incident").textContent.includes("Activation request failed"));
  assert.ok(root.querySelector(".incident").textContent.includes("not that sound was heard"));
  transport.event("disconnected");
  assert.equal(root.querySelector(".incident"), null);
  panel.remove();
});

test("opening another dialog starts at its heading instead of the old scroll position", () => {
  const { panel, root, transport } = setup();
  transport.callbacks.at(-1)(linkedData());
  panel.openDialog({ kind: "source", id: source.entity_id });
  root.querySelector("dialog").scrollTop = 800;
  panel.openDialog({ kind: "edit", group: null });
  assert.equal(root.querySelector("dialog").scrollTop, 0);
  panel.remove();
});


test("target assignments only show current group members, retaining unsaved choices", () => {
  const { panel, root, transport, calls } = setup();
  transport.callbacks.at(-1)(linkedData());
  panel.openDialog({ kind: "edit", group: null });
  const rows = [...root.querySelectorAll(".binding-row")];
  assert.ok(rows.every(row => row.hidden));
  const members = [...root.querySelectorAll('[name="member"]')];
  members[1].checked = true; members[1].dispatchEvent(new Event("change"));
  assert.equal(rows.filter(row => !row.hidden).length, 1);
  const target = rows[1].querySelector('input[name="link-target"]'); target.checked = true;
  members[1].checked = false; members[1].dispatchEvent(new Event("change"));
  members[1].checked = true; members[1].dispatchEvent(new Event("change"));
  assert.equal(target.checked, true);
  transport.callbacks.at(-1)(linkedData());
  assert.equal(root.querySelectorAll(".binding-row")[1].querySelector('input[name="link-target"]').checked, true);
  assert.deepEqual(calls, []); panel.remove();
});

test("cached diagnostics distinguish changed values from contact and keep limitations folded", () => {
  const { panel, root, transport, calls } = setup("nl");
  const data = linkedData();
  data.sources[0].capability.details = { firmware: null, values: [{ key: "battery", value: 72, unit: "%", changed_at: "2026-11-14T10:00:00Z" }], recent_contact: null };
  transport.callbacks.at(-1)(data); panel.openDialog({ kind: "source", id: source.entity_id });
  assert.ok(root.querySelector(".diagnostics").textContent.includes("72 %"));
  assert.ok(root.querySelector(".diagnostics").textContent.includes("Waarde gewijzigd"));
  assert.ok(root.querySelector("dialog").textContent.includes("geen laatste radiocontact"));
  assert.equal(root.querySelector("dialog details").hasAttribute("open"), false);
  assert.deepEqual(calls, []); panel.remove();
});

test("catalog is searched locally with provider-specific assessments and safe text", async () => {
  const { panel, root, calls } = setup();
  const review = { detection: "conditional", activation: "unconfirmed", stop: "not_authorized", self_test: "not_available", information: [], requirements: [], gaps: [], sources: ["https://www.zigbee2mqtt.io/devices/example.html"] };
  panel.catalog = { definitions: 1, website_rows: 2, checked: "2026-11-14", entries: [{ model: "Original", vendor: "Example", kind: "smoke", aliases: [{ model: "<img src=x>", vendor: "Variant" }], providers: { zha: review, zigbee2mqtt: { ...review, detection: "documented", activation: "implemented" } } }] };
  await panel.go("catalog");
  assert.equal(root.querySelectorAll(".catalog-card").length, 2);
  const search = root.querySelector('[type="search"]'); search.value = "variant"; search.dispatchEvent(new Event("input"));
  assert.equal(root.querySelectorAll(".catalog-card").length, 1);
  assert.equal(root.querySelectorAll(".catalog-card img").length, 0);
  const provider = root.querySelector('select[aria-label="Connected through"]'); provider.querySelector('option[value="zha"]').selected = true; provider.dispatchEvent(new Event("change"));
  assert.ok(root.querySelector(".catalog-card").textContent.includes("Not yet confirmed"));
  assert.deepEqual(calls, []); panel.remove();
});


test("Z2M white-label evidence does not advertise implemented ZHA alias control", async () => {
  const { panel, root, calls } = setup();
  const base = { detection: "conditional", activation: "implemented", stop: "not_authorized", self_test: "conditional_read_only", information: [], requirements: [], gaps: [], sources: [] };
  panel.catalogProvider = "zha"; panel.catalogCapability = "implemented";
  panel.catalog = { definitions: 1, website_rows: 2, checked: "2026-11-14", entries: [{ model: "Canonical", vendor: "Example", kind: "smoke", aliases: [{ model: "Marketing alias", vendor: "Variant", providers: { zha: { ...base, activation: "unconfirmed" } } }], providers: { zha: base, zigbee2mqtt: base } }] };
  await panel.go("catalog");
  assert.equal(root.querySelectorAll(".catalog-card").length, 1);
  assert.ok(!root.querySelector(".catalog-card").textContent.includes("Marketing alias"));
  const filter = root.querySelector('select[aria-label="Functions and information"]');
  filter.querySelector('option[value="all"]').selected = true; filter.dispatchEvent(new Event("change"));
  assert.equal(root.querySelectorAll(".catalog-card").length, 2);
  assert.ok(root.querySelectorAll(".catalog-card")[1].textContent.includes("Not yet confirmed"));
  assert.deepEqual(calls, []); panel.remove();
});


test("Bosch broadcast prerequisite is explained in both languages without writes", () => {
  for (const language of ["en", "nl"]) {
    const { panel, root, transport, calls } = setup(language);
    const data = normal();
    data.sources[0].capability = { origin: "zigbee2mqtt", status: "setting_needed", reason: "bosch_broadcast_must_be_off", controls: [], details: { values: [], firmware: null } };
    transport.callbacks.at(-1)(data);
    panel.go("devices"); root.querySelector(".source").click();
    const text = root.querySelector("dialog").textContent;
    assert.ok(text.includes("broadcast_alarms"));
    assert.ok(text.includes(language === "nl" ? "buiten je gekozen doelen" : "outside your selected targets"));
    assert.deepEqual(calls, []); panel.remove();
  }
});


function guidedGroupData() {
  const data = linkedData();
  const control = data.sources[1].capability.controls[0];
  data.groups = [{ id: "guide-group", name: "Upstairs", members: data.sources.map(s => s.entity_id), unselected: [], result: data.result,
    linking_status: "disabled", linking: { enabled: false, bindings: [{ source: control.source, target: control.target, profile: control.profile, identity: control.identity }] } }];
  return data;
}

test("one group stop click submits only displayed starts and survives a live update", async () => {
  const { panel, root, transport } = setup("nl");
  const data = guidedGroupData();
  const [landing, hall] = data.sources;
  landing.name = "Landing"; hall.name = "Hall";
  const testDetector = {...hall, name: "TEST", entity_id: "binary_sensor.test"};
  data.sources.push(testDetector);
  const group = data.groups[0];
  group.members.push(testDetector.entity_id);
  group.linking.enabled = true;
  group.group_stop_choices = [{source:hall.entity_id, start_id:"hall-start"}, {source:testDetector.entity_id, start_id:"test-start"}];
  data.incident = {active_sources:[landing.entity_id], targets:[]};
  landing.status = data.result.smoke = "SMOKE_REPORTED";
  transport.callbacks.at(-1)(data);
  panel.go("incidents");
  const action = root.querySelector(".group-stop-action");
  assert.equal(action.textContent, "Stop meeklinken in deze groep");
  assert.match(action.parentNode.textContent, /Hall.*TEST/);
  const requests = [];
  let resolve;
  panel._hass.callWS = msg => { requests.push(msg); return new Promise(done => {resolve = done;}); };
  action.click(); action.click();
  transport.callbacks.at(-1)(data);
  assert.equal(root.querySelector(".group-stop-action").disabled, true);
  assert.deepEqual(requests, [{type:"alarmmesh/group_stop", group_id:group.id, revision:data.revision, start_ids:["hall-start", "test-start"]}]);
  group.group_stop_choices = [];
  transport.callbacks.at(-1)(data);
  resolve({accepted:2, requested:2}); await tick();
  assert.match(root.querySelector(".group-stop [role=status]").textContent, /2 van de 2/);
  assert.equal(root.querySelector(".group-stop-action"), null);
  assert.equal(panel.data.result.smoke, "SMOKE_REPORTED");
  panel.openDialog({kind:"group", id:group.id});
  assert.ok(root.querySelector("dialog .group-stop"));
  transport.event("disconnected");
  assert.equal(root.querySelector("dialog .group-stop"), null);
  panel.remove();
});

test("group dialog offers a late matched start after smoke clears and shows stop feedback", () => {
  const {panel, root, transport} = setup("nl");
  const data = guidedGroupData(), group = data.groups[0], hall = data.sources[1];
  hall.name = "Hall";
  group.linking.enabled = true;
  group.group_stop_choices = [{source: hall.entity_id, start_id: "late-start"}];
  data.incident = {active_sources: [], targets: [{
    source: hall.entity_id, start_id: "late-start", status: "not_stopped",
    stop_reason: "feedback_late_group_stop"
  }]};
  transport.callbacks.at(-1)(data);
  panel.openDialog({kind:"group", id:group.id});
  assert.match(root.querySelector(".group-stop").textContent, /Hall/);
  assert.equal(root.querySelector(".group-stop-action").disabled, false);
  panel.closeDialog();
  group.group_stop_choices = [];
  Object.assign(data.incident.targets[0], {status:"stop_sent", stop_feedback:"group_stop_idle"});
  transport.callbacks.at(-1)(data);
  panel.go("overview");
  assert.match(root.querySelector(".incident").textContent, /Home Assistant meldt dat de gekoppelde sirene op stop staat/);
  panel.remove();
});

test("setup guide handles empty sources and only navigates to existing configuration", () => {
  const { panel, root, transport, calls } = setup();
  const data = normal(); data.sources = []; data.groups = []; data.rooms = []; data.usable = 0;
  transport.callbacks.at(-1)(data);
  assert.equal(root.querySelectorAll(".welcome .primary").length, 1);
  assert.equal(root.querySelector(".setup-guide"), null);
  panel.go("settings");
  assert.equal(root.querySelector(".setup-guide").open, false);
  assert.equal(root.querySelectorAll(".setup-steps li").length, 5);
  assert.ok(root.querySelector('[data-step="sources"]').textContent.includes("existing Home Assistant"));
  root.querySelector('[data-step="groups"] button').click();
  assert.equal(panel.page, "groups"); assert.deepEqual(calls, []); panel.remove();
});

test("installation help distinguishes silent practice, smoke settings and climate in both languages", () => {
  for (const language of ["en", "nl"]) {
    const { panel, root, transport, calls } = setup(language);
    const data = phoneData();
    data.climate = {revision:0, rules:[], sensors:[{source:"sim", name:"Room", metric:"temperature", unit:"°C", value:20}]};
    transport.callbacks.at(-1)(data);
    panel.go("settings");
    const help = root.querySelector(".settings-help");
    assert.ok(help);
    help.open = true;
    const labels = language === "nl" ? ["Stille oefening", "Melders → Klimaat", "rookmelders"]
      : ["Silent practice", "Detectors → Climate", "smoke detectors"];
    for (const label of labels) assert.ok(help.textContent.includes(label), label);
    assert.deepEqual(calls, []);
    panel.remove();
  }
});

test("group check explains off and activation-only without offering a sounder action", () => {
  const { panel, root, transport, calls } = setup("nl");
  transport.callbacks.at(-1)(guidedGroupData());
  panel.openDialog({ kind: "group", id: "guide-group" });
  const check = root.querySelector(".group-checks");
  assert.ok(check.textContent.includes("Configuratiecontrole"));
  assert.ok(check.querySelector('[data-check="disabled"]').textContent.includes("geen apparaat dat al klinkt"));
  assert.ok(check.querySelector('[data-check="activation-only"]').textContent.includes("geen automatische stop"));
  assert.ok(check.querySelector('[data-check="current"]').textContent.includes("Dit bevestigt niet"));
  assert.equal(check.querySelectorAll("input,select,.confirm-linking").length, 0);
  assert.deepEqual(calls, []); panel.remove();
});

test("group checks explain stale binding and live prerequisite recovery without a write", () => {
  const { panel, root, transport, calls } = setup();
  const data = guidedGroupData();
  data.groups[0].linking.enabled = true; data.groups[0].linking_status = "review_needed";
  data.sources[1].capability.status = "setting_needed";
  data.sources[1].capability.reason = "bosch_broadcast_must_be_off";
  transport.callbacks.at(-1)(data); panel.openDialog({ kind: "group", id: "guide-group" });
  assert.ok(root.querySelector('[data-check="binding"]').textContent.includes("broadcast_alarms"));
  assert.equal(root.querySelector('[data-check="current"]'), null);
  const recovered = guidedGroupData(); recovered.groups[0].linking.enabled = true; recovered.groups[0].linking_status = "enabled";
  transport.callbacks.at(-1)(recovered);
  assert.equal(root.querySelector('[data-check="binding"]'), null);
  assert.ok(root.querySelector('[data-check="current"]'));
  assert.deepEqual(calls, []); panel.remove();
});

test("changed mapping identity is never described as current", () => {
  const { panel, root, transport, calls } = setup(); const data = guidedGroupData();
  data.groups[0].linking_status = "review_needed";
  data.groups[0].linking.bindings[0].identity = "b".repeat(64);
  transport.callbacks.at(-1)(data); panel.openDialog({ kind: "group", id: "guide-group" });
  assert.ok(root.querySelector('[data-check="binding"]').textContent.includes("detector's control changed"));
  assert.equal(root.querySelector('[data-check="current"]'), null);
  root.querySelector('[data-check="binding"] button').click();
  assert.ok(root.querySelector("#group-name")); assert.deepEqual(calls, []); panel.remove();
});

test("organizer-only groups and missing selections get actionable explanations", () => {
  const { panel, root, transport, calls } = setup("nl"); const data = guidedGroupData();
  data.groups[0].linking.bindings = []; data.groups[0].members = [source.entity_id, "binary_sensor.removed"];
  data.groups[0].unselected = ["binary_sensor.removed"];
  data.sources[0].status = "UNREACHABLE";
  transport.callbacks.at(-1)(data); panel.openDialog({ kind: "group", id: "guide-group" });
  assert.ok(root.querySelector('[data-check="targets"]').textContent.includes("geen melders ingesteld"));
  assert.ok(root.querySelector('[data-check="unselected"]'));
  assert.ok(root.querySelector('[data-check="source"]'));
  root.querySelector('[data-check="source"] button').click();
  assert.ok(root.querySelector("dialog").textContent.includes("Detector A"));
  assert.deepEqual(calls, []); panel.remove();
});

test("group check keeps active smoke and request failure distinct and closes on disconnect", () => {
  const { panel, root, transport, calls } = setup(); const data = guidedGroupData();
  data.sources[0].status = "SMOKE_REPORTED";
  data.incident = { active_sources: [source.entity_id], targets: [{ source: data.sources[1].entity_id, target: data.groups[0].linking.bindings[0].target, status: "failed" }] };
  transport.callbacks.at(-1)(data); panel.openDialog({ kind: "group", id: "guide-group" });
  assert.ok(root.querySelector('[data-check="smoke"]').textContent.includes("currently reported"));
  assert.ok(root.querySelector('[data-check="execution"]').textContent.includes("does not automatically retry"));
  assert.deepEqual(calls, []); transport.event("disconnected");
  assert.equal(root.querySelector(".group-checks"), null); assert.equal(root.querySelector(".setup-guide"), null); panel.remove();
});

function featureData() {
  const data = linkedData();
  data.automation = { confirmations: {mobile_app_simulated_phone: "a".repeat(64)}, settings: { revision: 0, enabled: false, recovery: false, recipients: [] }, recipients: [{ service: "mobile_app_simulated_phone", name: "SIMULATED phone" }], scripts: [{ entity_id: "script.simulated_start", identity: "c".repeat(64), name: "SIMULATED action" }], missing_recipients: [], episodes: [], manual_results: [], preview: { title: "AlarmMesh preview", message: "Example source and room" } };
  data.sources[0].selftest = { available: true, reason: "selftest_supported", control: { source: source.entity_id, identity: "d".repeat(64) }, record: null };
  data.sources[1].selftest = { available: false, reason: "selftest_unsupported", control: null, record: null };
  return data;
}

test("notification settings require exact-recipient acknowledgement and preserve draft on pushes", async () => {
  const { panel, root, calls, transport } = setup("nl");
  transport.callbacks.at(-1)(featureData());
  await panel.go("settings"); panel.openDialog({ kind: "settings" });
  const form = root.querySelector("dialog form");
  form.querySelector('[name="notifications-enabled"]').checked = true;
  form.querySelector('[name="recipient"]').checked = true;
  const update = featureData(); update.automation.settings.revision = 9;
  transport.callbacks.at(-1)(update);
  assert.equal(root.querySelector("dialog form"), form);
  assert.equal(form.querySelector('[name="recipient"]').checked, true);
  form.dispatchEvent(new Event("submit", { cancelable: true })); await tick();
  assert.deepEqual(calls, []);
  root.querySelector(".confirm-execute").click(); await tick();
  assert.deepEqual(calls, []);
  root.querySelector('[name="confirm-request"]').checked = true;
  root.querySelector(".confirm-execute").click(); await tick();
  assert.deepEqual(calls[0], { type: "alarmmesh/settings", revision: 0, notifications: { enabled: true, recovery: false, recipients: [{ service: "mobile_app_simulated_phone", enabled: true }] }, confirmed: true });
  panel.remove();
});

test("empty notification selection and cancelling an explicit test make no request", async () => {
  const { panel, root, calls, transport } = setup(); transport.callbacks.at(-1)(featureData());
  panel.openDialog({ kind: "settings" });
  const form = root.querySelector("dialog form"); form.querySelector('[name="notifications-enabled"]').checked = true;
  form.dispatchEvent(new Event("submit", { cancelable: true })); await tick();
  assert.ok(form.textContent.includes("at least one")); assert.deepEqual(calls, []);
  [...form.querySelectorAll("button")].find(b => b.textContent === "Prepare test notification").click();
  assert.ok(form.querySelector(".request-confirmation").textContent.includes("SIMULATED phone"));
  [...form.querySelectorAll(".request-confirmation button")].find(b => b.textContent === "Cancel").click();
  assert.equal(form.querySelector(".request-confirmation"), null); assert.deepEqual(calls, []); panel.remove();
});

test("explicit notification test names only the chosen server target and is not replayed", async () => {
  const { panel, root, calls, transport } = setup(); transport.callbacks.at(-1)(featureData());
  panel._hass.callWS = async payload => { calls.push(payload); return { status: "accepted" }; };
  panel.openDialog({ kind: "test", actionKind: "notification", target: "mobile_app_simulated_phone", name: "SIMULATED phone" });
  root.querySelector('[name="confirm-request"]').checked = true;
  const execute = root.querySelector(".confirm-execute"); execute.click(); await tick();
  assert.equal(calls.length, 1); assert.equal(calls[0].kind, "notification"); assert.equal(calls[0].target, "mobile_app_simulated_phone");
  assert.equal(calls[0].confirmed, true); assert.match(calls[0].request_id, /^[a-f0-9]{32}$/);
  transport.callbacks.at(-1)(featureData());
  assert.equal(execute.disabled, true); assert.equal(calls.length, 1);
  assert.ok(root.querySelector("dialog").textContent.includes("physical result unconfirmed")); panel.remove();
});

test("group origin subset and ordered script actions share the existing explicit preview", async () => {
  const { panel, root, calls, transport } = setup(); transport.callbacks.at(-1)(featureData());
  panel.openDialog({ kind: "edit", group: null });
  const form = root.querySelector("dialog form"); form.querySelector("#group-name").value = "Simulation";
  for (const member of form.querySelectorAll('[name="member"]')) member.checked = true;
  form.querySelectorAll('[name="origin"]')[1].checked = false;
  form.querySelector('[name="actions-enabled"]').checked = true;
  [...form.querySelectorAll(".action-config button")].find(b => b.textContent === "Add script").click();
  const select = form.querySelector('[data-phase="start"] select'); select.querySelector('option[value="script.simulated_start"]').selected = true; select.dispatchEvent(new Event("change"));
  form.dispatchEvent(new Event("submit", { cancelable: true })); await tick();
  assert.deepEqual(calls, []); assert.ok(form.querySelector(".link-confirmation").textContent.includes("SIMULATED action"));
  assert.ok(form.querySelector(".link-confirmation").textContent.includes("Review it first. AlarmMesh does not confirm"));
  form.querySelector(".confirm-ack").checked = true; form.querySelector(".confirm-linking").click(); await tick();
  assert.deepEqual(calls[0].origins, [source.entity_id]);
  assert.deepEqual(calls[0].actions, { enabled: true, start: [{ entity_id: "script.simulated_start", identity: "c".repeat(64) }], recovery: [] });
  assert.equal(calls[0].confirmed, true); panel.remove();
});

test("offline configuration draft survives without displaying cached current smoke", async () => {
  const { panel, root, transport } = setup(); transport.callbacks.at(-1)(featureData());
  panel.openDialog({ kind: "edit", group: null }); const form = root.querySelector("dialog form");
  form.querySelector("#group-name").value = "Keep this draft";
  transport.event("disconnected");
  assert.equal(panel.data, null); assert.equal(root.querySelector(".hero"), null);
  assert.equal(root.querySelector("dialog form"), form); assert.ok(root.querySelector(".offline-draft"));
  assert.equal(form.querySelector('button[type="submit"]').disabled, true);
  transport.event("ready"); await tick(); transport.callbacks.at(-1)(featureData());
  assert.equal(root.querySelector("dialog form"), form); assert.equal(form.querySelector("#group-name").value, "Keep this draft");
  assert.equal(form.querySelector('button[type="submit"]').disabled, false); panel.remove();
});

test("self-test is offered only with its own reviewed control and exact target confirmation", async () => {
  const { panel, root, transport, calls } = setup(); const data = featureData(); transport.callbacks.at(-1)(data);
  panel.openDialog({ kind: "source", id: data.sources[1].entity_id });
  assert.ok(root.querySelector("dialog").textContent.includes("not a self-test"));
  assert.ok(![...root.querySelectorAll("dialog button")].some(b => b.textContent === "Request self-test"));
  panel.openDialog({ kind: "source", id: data.sources[0].entity_id });
  [...root.querySelectorAll("dialog button")].find(b => b.textContent === "Request self-test").click();
  assert.deepEqual(calls, []); assert.ok(root.querySelector("dialog").textContent.includes("Sound may occur"));
  assert.ok(root.querySelector("dialog").textContent.includes(data.sources[0].name));
  root.querySelector('[name="confirm-request"]').checked = true; root.querySelector(".confirm-execute").click(); await tick();
  assert.equal(calls[0].kind, "selftest"); assert.equal(calls[0].target, data.sources[0].entity_id); assert.equal(calls[0].identity, "d".repeat(64)); panel.remove();
});

test("incident details distinguish current smoke, delivery failures and explicit device result", async () => {
  const { panel, root, transport } = setup("nl"); const data = featureData();
  data.sources[0].status = "SMOKE_REPORTED"; data.sources[0].ha_state = "on";
  data.automation.episodes = [{ group_id: "notifications", id: "e".repeat(32), started: "2026-11-14T12:00:00Z", phase: "start", origins: [source.entity_id], receipts: { phone: { target: "mobile_app_simulated_phone", kind: "notification", phase: "start", status: "failed" } } }];
  data.selftest = { source: source.entity_id, status: "outcome_unknown" };
  transport.callbacks.at(-1)(data); await panel.go("incidents");
  const text = root.querySelector("main").textContent;
  assert.ok(text.includes("Rook gemeld")); assert.ok(text.includes("Aanvraag mislukt")); assert.ok(text.includes("geen geslaagde test"));
  assert.ok(text.includes("Bovenaan staat de huidige rookstatus")); panel.remove();
});

test("stored changed sounder identity is retained until explicitly reselected", async () => {
  const { panel, root, transport, calls } = setup(); const data = guidedGroupData();
  data.groups[0].linking.bindings[0].identity = "b".repeat(64);
  transport.callbacks.at(-1)(data); panel.openDialog({ kind: "edit", group: data.groups[0] });
  root.querySelector("dialog form").dispatchEvent(new Event("submit", { cancelable: true })); root.querySelector("dialog form").querySelector(".save-reviewed-group").click(); await tick();
  assert.equal(calls[0].linking.bindings[0].identity, "b".repeat(64));
  panel.remove();
});

test("an unselected stored sounder is not silently deleted by an organizer edit", async () => {
  const { panel, root, transport, calls } = setup(); const data = guidedGroupData();
  const targetSource = data.sources[1].entity_id, old = structuredClone(data.groups[0].linking.bindings);
  data.sources = data.sources.slice(0, 1); data.groups[0].unselected = [targetSource];
  transport.callbacks.at(-1)(data); panel.openDialog({ kind: "edit", group: data.groups[0] });
  root.querySelector("#group-name").value = "Keep stale choices";
  root.querySelector("dialog form").dispatchEvent(new Event("submit", { cancelable: true })); root.querySelector("dialog form").querySelector(".save-reviewed-group").click(); await tick();
  assert.deepEqual(calls[0].linking.bindings, old); panel.remove();
});

test("notification confirmation freezes its exact selection until cancelled", async () => {
  const { panel, root, transport, calls } = setup(); transport.callbacks.at(-1)(featureData());
  panel.openDialog({ kind: "settings" }); const form = root.querySelector("dialog form");
  form.querySelector('[name="notifications-enabled"]').checked = true;
  const recipient = form.querySelector('[name="recipient"]'); recipient.checked = true;
  form.dispatchEvent(new Event("submit", { cancelable: true })); await tick();
  assert.equal(recipient.disabled, true);
  const cancel = [...form.querySelectorAll(".request-confirmation button")].find(b => b.textContent === "Cancel");
  cancel.click(); assert.equal(recipient.disabled, false); assert.equal(recipient.checked, true);
  assert.deepEqual(calls, []); panel.remove();
});

test("group confirmation locks script editing and cannot dispatch while disconnected", async () => {
  const { panel, root, transport, calls } = setup(); const data = featureData();
  transport.callbacks.at(-1)(data); panel.openDialog({ kind: "edit", group: null });
  const form = root.querySelector("dialog form"); form.querySelector("#group-name").value = "Preview";
  for (const member of form.querySelectorAll('[name="member"]')) member.checked = true;
  form.querySelector('[name="link-enabled"]').checked = true;
  const target = form.querySelectorAll('[name="link-target"]')[1]; target.checked = true;
  form.dispatchEvent(new Event("submit", { cancelable: true })); await tick();
  const add = [...form.querySelectorAll(".action-config button")].find(b => b.textContent === "Add script");
  assert.equal(add.disabled, true);
  form.querySelector(".confirm-ack").checked = true;
  transport.event("disconnected");
  const confirm = form.querySelector(".confirm-linking"); assert.equal(confirm.disabled, true);
  confirm.dispatchEvent(new Event("click")); await tick(); assert.deepEqual(calls, []);
  transport.event("ready"); await tick(); transport.callbacks.at(-1)(data);
  assert.equal(add.disabled, true); assert.equal(form.querySelector('button[type="submit"]').disabled, true);
  assert.equal(confirm.disabled, false);
  [...form.querySelectorAll(".link-confirmation button")].find(b => b.textContent === "Back").click();
  assert.equal(add.disabled, false); panel.remove();
});

test("changed script identity is visible and cannot be tested as the stored script", () => {
  const { panel, root, transport, calls } = setup(); const data = featureData();
  const group = { ...guidedGroupData().groups[0], actions: { enabled: false, start: [{entity_id: "script.simulated_start", identity: "a".repeat(64)}], recovery: [] } };
  transport.callbacks.at(-1)(data); panel.openDialog({kind: "edit", group});
  const row = root.querySelector(".action-row"), select = row.querySelector("select");
  assert.ok(select.selectedOptions?.[0]?.textContent.includes("changed") || [...select.options].find(o => o.selected)?.textContent.includes("changed"));
  assert.equal([...row.querySelectorAll("button")].find(b => b.textContent === "Test this script").disabled, true);
  assert.deepEqual(calls, []); panel.remove();
});

test("self-test confirmation follows only its own request's live result", async () => {
  const { panel, root, transport } = setup(); transport.callbacks.at(-1)(featureData()); let request;
  panel._hass.callWS = async payload => { request = payload.request_id; return { status: "request_sent" }; };
  panel.openDialog({kind: "test", actionKind: "selftest", target: source.entity_id, name: "SIMULATED A", identity: "d".repeat(64)});
  root.querySelector('[name="confirm-request"]').checked = true; root.querySelector(".confirm-execute").click(); await tick();
  const update = featureData(); update.selftest = { request_id: request, status: "test_active", source: source.entity_id };
  transport.callbacks.at(-1)(update);
  assert.ok(root.querySelector(".request-confirmation").textContent.includes("test is active"));
  update.selftest.status = "device_success"; transport.callbacks.at(-1)(update);
  assert.ok(root.querySelector(".request-confirmation").textContent.includes("explicitly reports success"));
  update.selftest = { ...update.selftest, request_id: "f".repeat(32), status: "failed" }; transport.callbacks.at(-1)(update);
  assert.ok(root.querySelector(".request-confirmation").textContent.includes("explicitly reports success")); panel.remove();
});

test("scripts can move both ways and the reviewed configuration names its origins", async () => {
  const { panel, root, transport, calls } = setup(); const data = featureData();
  data.automation.scripts.push({entity_id: "script.simulated_second", identity: "e".repeat(64), name: "SIMULATED second"});
  transport.callbacks.at(-1)(data); panel.openDialog({kind: "edit", group: null});
  const form = root.querySelector("dialog form"); form.querySelector("#group-name").value = "Ordered scripts";
  form.querySelector('[name="member"]').checked = true; form.querySelector('[name="actions-enabled"]').checked = true;
  for (const id of ["script.simulated_start", "script.simulated_second"]) {
    [...form.querySelectorAll(".action-config button")].find(b => b.textContent === "Add script").click();
    const select = [...form.querySelectorAll('[data-phase="start"] select')].at(-1);
    select.querySelector(`option[value="${id}"]`).selected = true; select.dispatchEvent(new Event("change"));
  }
  const first = form.querySelector(".action-row");
  assert.equal([...first.querySelectorAll("button")].find(b => b.textContent === "Move up").disabled, true);
  [...first.querySelectorAll("button")].find(b => b.textContent === "Move down").click();
  const rows = form.querySelectorAll(".action-row");
  assert.equal(rows[0].querySelector("select").value, "script.simulated_second");
  assert.equal(rows[1].querySelector("select").value, "script.simulated_start");
  form.dispatchEvent(new Event("submit", {cancelable: true})); await tick();
  assert.ok(form.querySelector(".link-confirmation").textContent.includes("Detector A"));
  form.querySelector(".confirm-ack").checked = true; form.querySelector(".confirm-linking").click(); await tick();
  assert.deepEqual(calls[0].actions.start.map(s => s.entity_id), ["script.simulated_second", "script.simulated_start"]);
  panel.remove();
});

test("default dialog warning and danger colors meet normal-text contrast in each theme", async () => {
  const css = await readFile(new URL("../../custom_components/alarmmesh/frontend/panel.css", import.meta.url), "utf8");
  const lum = hex => hex.match(/../g).map(c => parseInt(c,16)/255).map(c => c <= .04045 ? c/12.92 : ((c+.055)/1.055)**2.4).reduce((s,c,i) => s+c*[.2126,.7152,.0722][i],0);
  for (const [selector,background] of [["dialog", "ffffff"],["dialog.dark", "172736"]]) {
    const rule = [...css.matchAll(/(dialog(?:\.dark)?)\{([^}]+)\}/g)].filter(m => m[1] === selector).at(-1)[2];
    for (const key of ["warn","alarm"]) {
      const color = rule.match(new RegExp(`--${key}:#([a-f0-9]{6})`))[1];
      const [low,high] = [lum(color),lum(background)].sort((a,b) => a-b);
      assert.ok((high+.05)/(low+.05) >= 4.5, `${selector} ${key} normal-text contrast`);
    }
    const {panel,root}=setup(); panel.hass={...panel._hass,themes:{darkMode:selector.includes("dark")}};
    panel.openDialog({kind:"settings"}); assert.equal(root.querySelector("dialog").classList.contains("dark"),selector.includes("dark")); panel.remove();
  }
});

test("link-only incident details name groups and distinguish uncleared unknown origins", () => {
  const {panel,root,transport}=setup(); const data=guidedGroupData();
  data.groups[0].linking.enabled=true;
  data.sources[0].status="UNREACHABLE"; data.sources[0].ha_state="unavailable";
  data.incident={active_sources:[source.entity_id],targets:[]};
  transport.callbacks.at(-1)(data); panel.go("incidents");
  assert.ok(root.querySelector("main").textContent.includes("Upstairs"));
  assert.ok(root.querySelector("main").textContent.includes("explicit no-smoke"));
  assert.ok(root.querySelector("main").textContent.includes("Detector A"));
  assert.equal(root.querySelector("main .badge.danger"),null);
  panel.remove();
});


test("confirming after an unchecked attempt clears the obsolete validation warning", async () => {
  const { panel, root, calls, transport } = setup();
  transport.callbacks.at(-1)(featureData());
  panel._hass.callWS = async payload => { calls.push(payload); return { status: "accepted" }; };
  panel.openDialog({ kind: "test", actionKind: "script", target: "script.simulated_start", identity: "a".repeat(64), name: "SIMULATED start" });
  const box = root.querySelector(".request-confirmation"), execute = box.querySelector(".confirm-execute");
  execute.click(); await tick();
  assert.ok(box.querySelector(".form-error").textContent.length > 0);
  assert.equal(calls.length, 0);
  box.querySelector('[name="confirm-request"]').checked = true;
  execute.click(); await tick();
  assert.equal(calls.length, 1);
  assert.equal(box.querySelector(".form-error").textContent, "");
  assert.ok(box.querySelector(".request-status").textContent.includes("accepted"));
  assert.equal(execute.disabled, true);
  panel.remove();
});

test("five task steps retain all server assessments, allow skipping and never enable anything", async () => {
  const { panel, root, transport, calls } = setup("nl");
  const data = featureData();
  data.review = { steps: [
    ["sources", "configured"], ["rooms", "needs_attention"], ["groups", "configured"],
    ["sounders", "not_supported"], ["notifications", "disabled"], ["scripts", "disabled"], ["check", "needs_attention"]
  ].map(([id, status]) => ({id, status, count: 0})), issues: [] };
  transport.callbacks.at(-1)(data);
  assert.equal(root.querySelectorAll(".setup-steps li").length, 5);
  assert.ok(root.querySelector('[data-step="notifications"]').textContent.includes("Uit · optioneel"));
  assert.ok(root.querySelector('[data-step="sounders"]').textContent.includes("Niet ondersteund"));
  root.querySelector('[data-step="rooms"] button').click(); assert.equal(panel.page, "rooms");
  await panel.go("overview"); assert.equal(root.querySelector('[data-step="sources"]').dataset.status, "configured");
  root.querySelector('[data-step="notifications"] button').click();
  assert.ok(root.querySelector('dialog [name="notifications-enabled"]'));
  assert.deepEqual(calls, []); panel.remove();
});

test("maintenance keeps absent evidence unknown and a low-battery warning separate from smoke", async () => {
  const {panel,root,transport,calls}=setup(); const data=featureData();
  data.sources[0].capability.details={maintenance:{battery_percent:19,battery_low:false,fault:true}};
  data.sources[1].capability.details={maintenance:{battery_percent:null,battery_low:null,fault:null}};
  data.review={steps:[],issues:[{code:"control_missing",source:data.sources[1].entity_id,group:"simulated-group"}]};
  transport.callbacks.at(-1)(data); await panel.go("maintenance");
  const cards=root.querySelectorAll(".maintenance-device");
  assert.ok(cards[0].textContent.includes("19%")); assert.ok(cards[0].textContent.includes("20% display threshold"));
  assert.ok(cards[0].textContent.includes("Problem reported by device"));
  assert.ok(cards[1].textContent.includes("Unknown")); assert.ok(!cards[1].textContent.includes("No problem reported"));
  assert.ok(root.querySelector('[data-issue="control_missing"]'));
  assert.deepEqual(panel.data.result,data.result); assert.deepEqual(calls,[]);
  await panel.go("overview"); assert.ok(root.querySelector(".hero").textContent.includes("No smoke reported"));
  panel.remove();
});

test("missing recipient stays visible until explicit removal, cancelling preserves it", async () => {
  const {panel,root,transport,calls}=setup(); const data=featureData();
  data.automation.settings.recipients=[{service:"mobile_app_simulated_gone",enabled:false}];
  data.automation.missing_recipients=["mobile_app_simulated_gone"];
  transport.callbacks.at(-1)(data); panel.openDialog({kind:"settings"});
  const missing=[...root.querySelectorAll(".recipient-row")].find(r=>r.textContent.includes("simulated_gone"));
  assert.ok(missing.textContent.includes("Phone not found")); assert.equal(missing.querySelectorAll("button").length,1);
  missing.querySelector("button").click(); panel.closeDialog(); assert.deepEqual(calls,[]);
  panel.openDialog({kind:"settings"}); assert.ok(root.querySelector('input[value="mobile_app_simulated_gone"]'));
  [...root.querySelectorAll(".recipient-row")].find(r=>r.textContent.includes("simulated_gone")).querySelector("button").click();
  root.querySelector("form").dispatchEvent(new Event("submit",{cancelable:true})); await tick();
  assert.deepEqual(calls[0].notifications.recipients,[]); panel.remove();
});

test("incident summary records only known times and separates pending clearance and device-test outcome", async () => {
  const {panel,root,transport}=setup(); const data=featureData();
  data.sources[0].status="UNREACHABLE";
  data.incident={active_sources:[source.entity_id],targets:[{source:data.sources[1].entity_id,status:"failed",origins:[source.entity_id]}]};
  data.automation.episodes=[{id:"episode",group_id:"notifications",phase:"start",started:"2026-11-15T08:00:00Z",origins:[source.entity_id],relevant:[source.entity_id],receipts:{p:{kind:"notification",target:"mobile_app_simulated_phone",phase:"start",status:"accepted"}}}];
  data.selftest={source:data.sources[1].entity_id,status:"outcome_unknown"};
  transport.callbacks.at(-1)(data); await panel.go("incidents");
  const flow=root.querySelector(".incident-flow"); assert.ok(flow.textContent.includes("explicit no-smoke"));
  assert.ok(!flow.textContent.includes("No smoke reported at"));
  assert.ok(root.querySelector(".incident-episode").textContent.includes("physical result unconfirmed"));
  assert.ok(root.querySelector(".selftest-result").textContent.includes("not a pass"));
  const recovered=structuredClone(data); recovered.automation.episodes[0].phase="recovery"; recovered.automation.episodes[0].updated="2026-11-15T08:05:00Z";
  transport.callbacks.at(-1)(recovered); assert.ok(root.querySelector(".incident-flow").textContent.includes("No smoke reported at"));
  panel.remove();
});

test("maintenance and guide do not expose cached data after loss of admin authorization", async () => {
  const {panel,root,transport,calls}=setup(); transport.callbacks.at(-1)(featureData());
  await panel.go("maintenance"); assert.ok(root.querySelector(".maintenance-device"));
  panel.hass={...panel._hass,user:{is_admin:false}};
  assert.equal(root.querySelector(".maintenance-device"),null); assert.equal(root.querySelector(".setup-guide"),null);
  assert.deepEqual(calls,[]); panel.remove();
});

test("page navigation returns to the panel start while live updates preserve reading position", async () => {
  const original = HTMLElement.prototype.scrollIntoView;
  const scrolled = [];
  HTMLElement.prototype.scrollIntoView = function (options) { scrolled.push({ node: this, options }); };
  let panel;
  try {
    const view = setup("nl"); panel = view.panel;
    await panel.go("maintenance");
    assert.equal(scrolled.length, 1);
    assert.equal(scrolled[0].node.classList.contains("shell"), true);
    assert.equal(scrolled[0].options.block, "start");
    view.transport.callbacks.at(-1)(normal());
    assert.equal(scrolled.length, 1, "a pushed state must not reset the reading position");
    await panel.go("overview");
    assert.equal(scrolled.length, 2);
  } finally {
    panel?.remove();
    if (original) HTMLElement.prototype.scrollIntoView = original;
    else delete HTMLElement.prototype.scrollIntoView;
  }
});


test("HTTP-compatible self-test confirmation uses secure random bytes without randomUUID", async () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, "crypto");
  const realCrypto = globalThis.crypto;
  let randomCalls = 0;
  Object.defineProperty(globalThis, "crypto", { configurable: true, value: {
    getRandomValues(bytes) { randomCalls++; return realCrypto.getRandomValues(bytes); },
  } });
  let panel;
  try {
    const view = setup(); panel = view.panel;
    view.transport.callbacks.at(-1)(featureData());
    panel.openDialog({ kind: "test", actionKind: "selftest", target: source.entity_id, identity: "d".repeat(64), name: "HTTP SIMULATED self-test" });
    view.root.querySelector(".confirm-execute").click(); await tick();
    assert.equal(view.calls.length, 0, "explicit confirmation is still required");
    view.root.querySelector('[name="confirm-request"]').checked = true;
    view.root.querySelector(".confirm-execute").click(); await tick();
    assert.equal(view.calls.length, 1, "one mock request must reach HA even without randomUUID");
    assert.equal(randomCalls, 1);
    assert.match(view.calls[0].request_id, /^[a-f0-9]{32}$/);
    assert.equal(view.calls[0].target, source.entity_id);
    assert.equal(view.calls[0].identity, "d".repeat(64));
    assert.equal(view.root.querySelector(".form-error").textContent, "");
    assert.equal(view.root.querySelector(".confirm-execute").disabled, true);
    const text = view.root.querySelector("dialog").textContent;
    assert.equal(text.split("Sound may occur").length - 1, 1, "show the warning once");
  } finally {
    panel?.remove();
    Object.defineProperty(globalThis, "crypto", descriptor);
  }
});

test("missing secure randomness blocks dispatch with an actionable message", async () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, "crypto");
  Object.defineProperty(globalThis, "crypto", { configurable: true, value: {} });
  let panel;
  try {
    const view = setup("nl"); panel = view.panel;
    view.transport.callbacks.at(-1)(featureData());
    panel.openDialog({ kind: "test", actionKind: "selftest", target: source.entity_id, identity: "d".repeat(64), name: "SIMULATED" });
    view.root.querySelector('[name="confirm-request"]').checked = true;
    view.root.querySelector(".confirm-execute").click(); await tick();
    assert.equal(view.calls.length, 0);
    assert.match(view.root.querySelector(".form-error").textContent, /browser.*aanvraagnummer/i);
  } finally {
    panel?.remove();
    Object.defineProperty(globalThis, "crypto", descriptor);
  }
});
function maintenanceData() {
  const data = featureData(); data.groups = guidedGroupData().groups;
  data.maintenance = {settings:{revision:0,enabled:false,recovery:false,recipients:[],battery:true,fault:true,unavailable:true,delay:15},issues:[],missing_recipients:[],error:null,paused:false};
  return data;
}

test("maintenance settings are opt-in, exact-confirmed and preserve draft through reconnect", async () => {
  const {panel,root,transport,calls}=setup("nl"); const data=maintenanceData(); transport.callbacks.at(-1)(data);
  panel.openDialog({kind:"maintenance"}); const form=root.querySelector("dialog form");
  assert.equal(form.querySelector('[name="maintenance-enabled"]').checked,false);
  assert.equal(form.querySelector('[name="maintenance-delay"]').value,"15");
  form.querySelector('[name="maintenance-enabled"]').checked=true;
  form.querySelector('[name="maintenance-recipient"]').checked=true;
  form.querySelector('[name="maintenance-delay"] option[value="5"]').selected=true;
  transport.event("disconnected"); assert.equal(root.querySelector("dialog form"),form);
  assert.equal(form.querySelector('[type="submit"]').disabled,true);
  transport.event("ready"); await tick(); transport.callbacks.at(-1)(data);
  assert.equal(form.querySelector('[name="maintenance-delay"]').value,"5");
  form.dispatchEvent(new Event("submit",{cancelable:true})); await tick();
  assert.deepEqual(calls,[]); assert.ok(root.querySelector(".request-confirmation").textContent.includes("mobile_app_simulated_phone"));
  assert.equal(form.querySelector('[name="maintenance-delay"]').disabled,true);
  root.querySelector('[name="confirm-request"]').checked=true; root.querySelector(".confirm-execute").click(); await tick();
  assert.equal(calls[0].type,"alarmmesh/maintenance_settings"); assert.equal(calls[0].settings.delay,5); assert.equal(calls[0].confirmed,true);
  assert.equal(calls[0].settings.recovery,false); panel.remove();
});

test("maintenance cancel does not change stored choices or send a test request", async () => {
  const {panel,root,transport,calls}=setup(); const data=maintenanceData(); transport.callbacks.at(-1)(data);
  panel.openDialog({kind:"maintenance"}); root.querySelector('[name="maintenance-enabled"]').checked=true;
  [...root.querySelectorAll("dialog button")].find(b=>b.textContent==="Cancel").click();
  assert.deepEqual(calls,[]); assert.equal(data.maintenance.settings.enabled,false); panel.remove();
});

test("group action example only reads and never creates executable confirmations", async () => {
  const {panel,root,transport,calls}=setup(); const data=maintenanceData(); transport.callbacks.at(-1)(data);
  panel._hass.callWS=async command=>{calls.push(command);return {readonly:true,revision:data.revision,groups:[{id:data.groups[0].id,can_start:true}],targets:[{source:data.sources[1].entity_id,reason:"control_missing",safe_stop:false}],phones:[],scripts:[],linking_enabled:true,notifications_enabled:false,actions_enabled:false,recovery_sources:[source.entity_id],notification_recovery:false};};
  panel.openDialog({kind:"preview",id:data.groups[0].id}); await tick();
  assert.ok(root.querySelector("dialog").textContent.includes("Example — no commands are sent."));
  assert.ok(root.querySelector("dialog").textContent.includes("missing or disabled"));
  assert.equal(root.querySelectorAll("dialog form,.confirm-execute,.confirm-linking").length,0);
  assert.deepEqual(calls.map(c=>c.type),["alarmmesh/preview"]);
  transport.event("disconnected"); assert.equal(root.querySelector("dialog"),null); panel.remove();
});

test("diagnostic preview and copy use server aliases without private header or live names", async () => {
  const {panel,root,transport,calls}=setup(); const data=maintenanceData(); data.title="PRIVATE_LOCATION"; data.sources[0].name="PRIVATE_DETECTOR";
  const report={schema:1,versions:{alarmmesh:"0.1.0-beta.5",home_assistant:"2026.11.1"},counts:{sources:2,groups:1,valid_assignments:0,invalid_assignments:1},result:{availability:"INCOMPLETE"},sources:[{alias:"Detector 1",provider:"zha",model:"unknown",assessment:"not_confirmed"}],problems:[{source:"Detector 1",reason:"control_missing",setting:"groups"}],recipients:[],recorded_errors:[],physical_confirmed:false};
  panel._hass.callWS=async command=>{calls.push(command);return report;};
  transport.callbacks.at(-1)(data); await panel.go("diagnostics"); await tick();
  assert.ok(![...root.childNodes].map(n=>n.textContent).join("").includes("PRIVATE_")); assert.ok(root.querySelector("textarea").value.includes("Detector 1"));
  const descriptor=Object.getOwnPropertyDescriptor(globalThis,"navigator"); const copied=[];
  Object.defineProperty(globalThis,"navigator",{configurable:true,value:{clipboard:{async writeText(value){copied.push(value);}}}});
  try { [...root.querySelectorAll("main button")].find(b=>b.textContent==="Copy this report").click(); await tick(); assert.deepEqual(copied,[JSON.stringify(report,null,2)]); }
  finally { if(descriptor) Object.defineProperty(globalThis,"navigator",descriptor); else delete globalThis.navigator; }
  transport.event("disconnected"); assert.equal(root.querySelector("textarea"),null); assert.deepEqual(calls.map(c=>c.type),["alarmmesh/diagnostics"]); panel.remove();
});


test("a blocked preview target does not become an activation-only capability claim", async () => {
  for (const language of ["en", "nl"]) {
    const { panel, root, transport, calls } = setup(language);
    try {
      const data = maintenanceData(); transport.callbacks.at(-1)(data);
      panel._hass.callWS = async command => {
        calls.push(command);
        return { readonly: true, revision: data.revision, groups: [], targets: [{ source: source.entity_id, reason: "disabled", eligible: false, safe_stop: false }], phones: [], scripts: [], recovery_sources: [source.entity_id] };
      };
      panel.openDialog({ kind: "preview", id: data.groups[0].id }); await tick();
      const text = root.querySelector("dialog").textContent;
      assert.ok(!text.includes(panel.t.no_safe_stop), "blocked does not establish activation-only support");
      assert.equal(typeof panel.t.preview_stop_unassessed, "string");
      assert.ok(text.includes(panel.t.preview_stop_unassessed));
      assert.deepEqual(calls.map(c => c.type), ["alarmmesh/preview"]);
      assert.equal(root.querySelectorAll(".confirm-execute,.confirm-linking").length, 0);
    } finally { panel.remove(); }
  }
});

test("maintenance recovery receipts are labelled as requests, not future conditions", () => {
  for (const [language, expected] of [["nl", "Herstelaanvraag"], ["en", "Recovery request"]]) {
    const { panel, root, transport } = setup(language);
    try {
      const data = maintenanceData();
      data.maintenance.issues = [{ sources: [source.entity_id], kind: "battery", active: false, reason: "maintenance_current", receipts: { mobile_app_simulated_phone_a: { problem: "accepted", recovery: "accepted" } } }];
      transport.callbacks.at(-1)(data); panel.go("maintenance");
      const text = root.querySelector("main").textContent;
      assert.ok(text.includes(expected + ":"));
      assert.ok(!text.includes(panel.t.maintenanceRecovery + ":"));
    } finally { panel.remove(); }
  }
});

test("combined detector filters retain global smoke and survive pushes", () => {
  const {panel,root,transport}=setup(); const data=normal();
  data.sources[0]={...data.sources[0],name:"Very long simulated detector ".repeat(12),area_id:"room-a",groups:["g"],capability:{origin:"mqtt",status:"detection_only",controls:[],details:{maintenance:{battery_percent:10,fault:false}}}};
  data.sources.push({...source,entity_id:"binary_sensor.simulation_b",name:"Other",status:"SMOKE_REPORTED",capability:{origin:"zha",status:"detection_only",controls:[]}});
  data.result={smoke:"SMOKE_REPORTED",availability:"COMPLETE"}; data.groups=[{id:"g",name:"SIMULATION group"}]; transport.callbacks.at(-1)(data); panel.go("devices");
  const search=root.querySelector('[name="device-name"]');search.value="Very long";search.dispatchEvent(new Event("input"));
  const provider=root.querySelector('[name="device-provider"]');provider.querySelector('[value="mqtt"]').selected=true;provider.dispatchEvent(new Event("change"));
  assert.equal(root.querySelectorAll('.filtered-devices .source').length,1);assert.ok(root.querySelector('.filter-alarm').textContent.includes('Smoke reported'));
  transport.callbacks.at(-1)(data);assert.equal(root.querySelector('[name="device-name"]').value,'Very long');
  const next=root.querySelector('[name="device-name"]');next.value='No match';next.dispatchEvent(new Event('input'));assert.ok(root.querySelector('.filtered-devices').textContent.includes('No results'));
  assert.ok(root.querySelector('.filter-alarm').textContent.includes('Smoke reported'));panel.remove();
});

test("externally observed self-test is a labelled, read-only activity", () => {
  for (const [locale, title, result] of [
    ["nl", "Zelftest", "De melder meldt een zelftest"],
    ["en", "Device self-test", "The detector reported a self-test"],
  ]) {
    const {panel, root, transport, calls} = setup(locale);
    const data = normal();
    data.activity = {events: [{
      id: "external", observed_at: "2026-11-30T18:11:54Z", category: "selftest",
      kind: "selftest", result: "test_observed", source: source.entity_id,
      groups: [], target: "", correlation: "",
    }], incomplete: false};
    transport.callbacks.at(-1)(data);
    panel.go("activity");
    const row = root.querySelector(".activity-row");
    assert.ok(row.textContent.includes(title + " · " + result));
    assert.ok(row.textContent.includes(source.name));
    row.click();
    assert.equal(root.querySelector("dialog h2").textContent, title);
    assert.deepEqual(calls, []);
    panel.remove();
  }
});

test("activity empty state, filters and detail are read-only and retained",()=>{
 const {panel,root,transport,calls}=setup('nl');const data=normal();data.activity={events:[],incomplete:false};transport.callbacks.at(-1)(data);panel.go('activity');assert.ok(root.querySelector('main').textContent.includes('Nog geen gebeurtenissen'));
 data.activity.events=[{id:'observed',observed_at:'2026-11-15T12:00:00Z',category:'alarm',kind:'source',result:'SMOKE_REPORTED',source:source.entity_id,groups:[],target:'',correlation:'incident-observation'}];transport.callbacks.at(-1)(data);
 assert.equal(root.querySelector(".more-filters").open,false);assert.ok(root.querySelector(".activity-row"));
 const filter=root.querySelector('[name="activity-source"]');filter.querySelector(`[value="${source.entity_id}"]`).selected=true;filter.dispatchEvent(new Event('change'));root.querySelector('.activity-row').click();assert.ok(root.querySelector('dialog').textContent.includes('Waargenomen door AlarmMesh'));panel.closeDialog();assert.equal(panel.activityFilters.source,source.entity_id);assert.deepEqual(calls,[]);panel.remove();
});

test("reminder draft, exact confirmation, cancellation and offline guard",async()=>{
 const {panel,root,transport,calls}=setup();const data=normal();data.sources[0].reminder_identity='a'.repeat(64);data.reminders={items:[],revision:0,time_zone:'Europe/Brussels'};data.automation={recipients:[{service:'mobile_app_mock',name:'SIMULATED phone'}]};transport.callbacks.at(-1)(data);panel.openDialog({kind:'reminder',id:source.entity_id});
 let form=root.querySelector('dialog form');form.querySelector('[name="reminder-date"]').value='2027-04-01';form.querySelector('[name="reminder-enabled"]').checked=true;form.querySelector('[name="reminder-recipient"] option[value="mobile_app_mock"]').selected=true;
 transport.event('disconnected');assert.equal(form.querySelector('[name="reminder-date"]').value,'2027-04-01');assert.equal(form.querySelector('[type="submit"]').disabled,true);assert.deepEqual(calls,[]);
 transport.event('ready');await tick();transport.callbacks.at(-1)(data);assert.equal(root.querySelector('dialog form'),form);
 form.dispatchEvent(new Event('submit',{cancelable:true}));assert.deepEqual(calls,[]);assert.ok(form.querySelector('.request-confirmation').textContent.includes('No self-test or sound is started'));
 form.querySelector('[name="confirm-request"]').checked=true;form.querySelector('.confirm-execute').click();await tick();assert.equal(calls[0].type,'alarmmesh/reminder');assert.equal(calls[0].value.enabled,true);assert.equal(calls[0].value.date,'2027-04-01');assert.equal(calls[0].confirmed,true);
 panel.openDialog({kind:'reminder',id:source.entity_id});[...root.querySelectorAll('dialog button')].find(b=>b.textContent==='Cancel').click();assert.equal(calls.length,1);panel.remove();
});

test("group copy previews only organizational choices without execution fields",async()=>{
 const {panel,root,transport,calls}=setup();const data=normal();data.groups=[{id:'g',name:'SIMULATION floor',members:[source.entity_id],origins:[source.entity_id],unselected:[],linking:{enabled:true,bindings:[{target:'siren.mock'}]},actions:{enabled:true,start:[{entity_id:'script.mock'}],recovery:[]}}];transport.callbacks.at(-1)(data);panel.openDialog({kind:'copy',id:'g'});
 const form=root.querySelector('dialog form');form.dispatchEvent(new Event('submit',{cancelable:true}));assert.deepEqual(calls,[]);assert.ok(form.querySelector('.request-confirmation').textContent.includes('off and empty'));form.querySelector('[name="confirm-request"]').checked=true;form.querySelector('.confirm-execute').click();await tick();assert.equal(calls[0].type,'alarmmesh/group_copy');assert.deepEqual(calls[0].members,[source.entity_id]);assert.ok(!('actions' in calls[0]) && !('linking' in calls[0]));assert.equal(data.groups[0].linking.enabled,true);panel.remove();
});

test("member search hides rows without losing selected members and origin counts",()=>{
 const {panel,root}=setup();panel.openDialog({kind:'edit',group:null});const member=root.querySelector('[name="member"]');member.checked=true;member.dispatchEvent(new Event('change',{bubbles:true}));const search=root.querySelector('[type="search"]');search.value='missing';search.dispatchEvent(new Event('input'));assert.equal(member.checked,true);assert.equal(member.parentNode.hidden,true);assert.ok(root.querySelector('.member-count').textContent.includes('1'));panel.remove();
});

test("detector search and reminder controls use their own bilingual labels",()=>{
 for(const [lang,search,save,choose] of [['nl','Zoek op melder of ruimte','Herinnering bewaren','Kies een ontvanger'],['en','Search by detector or room','Save reminder','Choose a recipient']]) {
  const {panel,root,transport}=setup(lang);const data=normal();data.sources[0].reminder_identity='a'.repeat(64);data.reminders={items:[],revision:0,time_zone:'Europe/Brussels'};data.automation={recipients:[{service:'mobile_app_mock',name:'SIMULATED phone'}]};transport.callbacks.at(-1)(data);
  panel.go('devices');assert.equal(root.querySelector('[name="device-name"]').parentNode.textContent,search);
  panel.openDialog({kind:'reminder',id:source.entity_id});assert.equal(root.querySelector('dialog [type="submit"]').textContent,save);assert.equal(root.querySelector('[name="reminder-recipient"] option').textContent,choose);panel.remove();
 }
});
test("reminder confirmation includes enabled state and repeat preference",()=>{
 const {panel,root,transport,calls}=setup('nl');const data=normal();data.sources[0].reminder_identity='a'.repeat(64);data.reminders={items:[],revision:0,time_zone:'Europe/Brussels'};data.automation={recipients:[{service:'mobile_app_mock',name:'SIMULATED phone'}]};transport.callbacks.at(-1)(data);panel.openDialog({kind:'reminder',id:source.entity_id});
 const form=root.querySelector('dialog form');form.querySelector('[name="reminder-enabled"]').checked=true;form.querySelector('[name="reminder-date"]').value='2027-04-01';form.querySelector('[name="reminder-interval"] option[value="90"]').selected=true;form.querySelector('[name="reminder-recipient"] option[value="mobile_app_mock"]').selected=true;form.dispatchEvent(new Event('submit',{cancelable:true}));
 const text=form.querySelector('.request-confirmation').textContent;assert.ok(text.includes('Herinnering inschakelen: Aan'));assert.ok(text.includes('90 dagen'));assert.deepEqual(calls,[]);panel.remove();
});

test("reminder removal is named independently of group deletion",()=>{
 const {panel,root,transport}=setup('nl');const data=normal();data.sources[0].reminder_identity='a'.repeat(64);data.reminders={items:[{source:source.entity_id,date:'2027-04-01',interval:0,enabled:false,recipient:'mobile_app_mock'}],revision:1,time_zone:'Europe/Brussels'};data.automation={recipients:[{service:'mobile_app_mock',name:'SIMULATED phone'}]};transport.callbacks.at(-1)(data);panel.openDialog({kind:'reminder',id:source.entity_id});
 const remove=[...root.querySelectorAll('dialog button')].find(b=>b.textContent==='Herinnering verwijderen');assert.ok(remove);remove.click();assert.ok(root.querySelector('.request-confirmation').textContent.includes('Herinnering verwijderen'));panel.remove();
});

test("activity result filters retain explicit device test result wording",()=>{
 const {panel,root,transport}=setup('nl');const data=normal();data.activity={events:[{id:'test-result',observed_at:'2026-11-15T12:00:00Z',category:'selftest',kind:'selftest',result:'device_success',source:source.entity_id,groups:[],target:'',correlation:'request'}],incomplete:false};transport.callbacks.at(-1)(data);panel.go('activity');assert.ok(root.querySelector('[name="activity-result"]').parentNode.textContent.startsWith('Resultaat'));assert.ok(root.querySelector('[name="activity-result"] option[value="device_success"]').textContent.includes('expliciet succes'));panel.remove();
});

// Matter and local-draft regressions. DOM behavior, not visual acceptance.
const { Drafts, validDraft } = await import('../../custom_components/alarmmesh/frontend/drafts.js');
class LocalDraftStorage {
 getItem(k){return this[k] ?? null;}
 setItem(k,v){this[k]=String(v);}
 removeItem(k){delete this[k];}
}
const draftValue=()=>({enabled:false,recovery:false,recipients:[{service:'mobile_app_simulated',enabled:true}]});
test('local drafts separate users and entries, expire, and cannot contain permissions',()=>{
 const storage=new LocalDraftStorage(),d=new Drafts(storage); d.switchUser('user-a');
 assert.equal(d.put('user-a','entry-a','settings','new',4,'identity-list',draftValue()),true);
 assert.deepEqual(d.read('user-a','entry-b'),{}); assert.deepEqual(d.read('user-b','entry-a'),{});
 assert.equal(validDraft('settings',{...draftValue(),confirmed:true}),false);
 assert.equal(d.put('user-a','entry-a','settings','new',4,'identity-list',{...draftValue(),token:'NO'}),false);
 const key=d.bucket('user-a','entry-a'),raw=JSON.parse(storage.getItem(key));raw['settings:new'].time-=7200001;storage.setItem(key,JSON.stringify(raw));
 assert.deepEqual(d.read('user-a','entry-a'),{});
 d.put('user-a','entry-a','settings','new',4,'s',draftValue());d.switchUser('user-b');assert.deepEqual(d.read('user-a','entry-a'),{});
});
test('tampered, misaddressed, oversized and unavailable draft storage fails closed',()=>{
 const storage=new LocalDraftStorage(),d=new Drafts(storage),key=d.bucket('a','b');
 d.put('a','b','settings','new',7,'s',draftValue());const saved=JSON.parse(storage.getItem(key));
 saved['settings:new'].confirmed=true;storage.setItem(key,JSON.stringify(saved));assert.deepEqual(d.read('a','b'),{});
 delete saved['settings:new'].confirmed;storage.setItem(key,JSON.stringify({'edit:new':saved['settings:new']}));assert.deepEqual(d.read('a','b'),{});
 storage.setItem(key,' '.repeat(250001));assert.deepEqual(d.read('a','b'),{});assert.equal(d.error,true);
 assert.equal(new Drafts(null).put('a','b','settings','new',7,'s',draftValue()),false);
 const failed=new Drafts({getItem(){throw Error('blocked');}});assert.deepEqual(failed.read('a','b'),{});
});
function withDraftUser(view,storage) {
 view.panel.drafts=new Drafts(storage);view.panel.hass={...view.panel._hass,user:{id:'simulated-user',is_admin:true}};view.transport.callbacks.at(-1)(normal());
}
test('full panel recreation restores input only, retains original revision and clears successful save',async()=>{
 const storage=new LocalDraftStorage();let view=setup();withDraftUser(view,storage);
 view.panel.openDialog({kind:'edit',group:null});let name=view.root.querySelector('#group-name');name.value='Unsent simulation';name.dispatchEvent(new Event('input',{bubbles:true}));
 assert.ok(storage.getItem(view.panel.drafts.bucket('simulated-user','test-entry')));assert.deepEqual(view.calls,[]);view.panel.remove();
 view=setup();withDraftUser(view,storage);const current=normal();current.revision=9;view.transport.callbacks.at(-1)(current);
 view.panel.openDialog({kind:'edit',group:null});assert.equal(view.root.querySelector('form'),null);
 [...view.root.querySelectorAll('dialog button')].find(b=>b.textContent===view.panel.t.continueDraft).click();
 assert.equal(view.root.querySelector('#group-name').value,'Unsent simulation');assert.deepEqual(view.calls,[]);
 assert.ok(view.root.querySelector('dialog').textContent.includes(view.panel.t.draftRestored));
 view.root.querySelector('form').dispatchEvent(new Event('submit',{cancelable:true}));view.root.querySelector(".save-reviewed-group").click(); await tick();
 assert.equal(view.calls[0].revision,0);assert.equal(view.calls[0].operation,'create');assert.equal(view.calls[0].confirmed,undefined);
 assert.deepEqual(view.panel.drafts.read('simulated-user','test-entry'),{});view.panel.remove();
});
test('restored enabled notification draft requires a fresh exact confirmation and keeps old revision',async()=>{
 const view=setup(),storage=new LocalDraftStorage();withDraftUser(view,storage);view.transport.callbacks.at(-1)(featureData());
 const value={...featureData().automation.settings,enabled:true,recipients:[{service:'mobile_app_simulated_phone',enabled:true}]};delete value.revision;
 assert.ok(view.panel.drafts.put('simulated-user','test-entry','settings','new',2,view.panel.draftSignature(),value));
 view.panel.openDialog({kind:'settings'});[...view.root.querySelectorAll('dialog button')].find(b=>b.textContent===view.panel.t.continueDraft).click();
 assert.deepEqual(view.calls,[]);view.root.querySelector('form').dispatchEvent(new Event('submit',{cancelable:true}));await tick();
 assert.ok(view.root.querySelector('.request-confirmation'));assert.equal(view.root.querySelector('[name="confirm-request"]').checked,false);assert.deepEqual(view.calls,[]);
 view.panel.closeDialog();assert.deepEqual(view.calls,[]);view.panel.remove();
});
test('identity changes prevent local-draft restoration; discard makes no request',()=>{
 const view=setup(),storage=new LocalDraftStorage();withDraftUser(view,storage);
 view.panel.drafts.put('simulated-user','test-entry','settings','new',2,'OLD_IDENTITIES',draftValue());view.panel.openDialog({kind:'settings'});
 assert.ok(view.root.querySelector('dialog').textContent.includes(view.panel.t.draftChanged));assert.equal([...view.root.querySelectorAll('dialog button')].some(b=>b.textContent===view.panel.t.continueDraft),false);
 [...view.root.querySelectorAll('dialog button')].find(b=>b.textContent===view.panel.t.discardDraft).click();assert.deepEqual(view.calls,[]);assert.deepEqual(view.panel.drafts.read('simulated-user','test-entry'),{});view.panel.remove();
});
test('Matter details and help separate transport, CO, unavailable functions and unknown physical outcome',()=>{
 for(const lang of ['en','nl']) {const v=setup(lang),data=normal();data.matter_revision=0;
 data.sources[0].capability={origin:'matter',status:'detection_only',reason:'matter_no_sounder_route',controls:[],details:{values:[]},matter:{transport:'unknown',source_kind:'local_smoke',functions:[{key:'self_test_result',reason:'matter_no_correlated_result'},{key:'activation',reason:'matter_no_sounder_route'},{key:'co',reason:'matter_entity_available'}]}};
 v.transport.callbacks.at(-1)(data);v.panel.go('devices');assert.ok([...v.root.childNodes].map(n=>n.textContent).join(' ').includes(v.panel.t.transport_unknown));v.panel.openDialog({kind:'source',id:source.entity_id});
 const dialog=v.root.querySelector('dialog');assert.ok(dialog.textContent.includes(v.panel.t.matter_no_correlated_result));assert.ok(dialog.textContent.includes(v.panel.t.matter_function_co));assert.deepEqual(v.calls,[]);
 v.panel.go('matterHelp');assert.equal(v.root.querySelector('ol').children.length,6);assert.ok(v.root.querySelector('a[href="https://www.home-assistant.io/integrations/thread/"]'));assert.deepEqual(v.calls,[]);v.panel.remove();}
});

test('changed Matter fingerprint blocks a draft even without optional controls',()=>{
 const view=setup();withDraftUser(view,new LocalDraftStorage());const d=normal();d.sources[0].capability={origin:'matter',controls:[],matter:{fingerprint:'a'.repeat(64)}};view.transport.callbacks.at(-1)(d);
 view.panel.drafts.put('simulated-user','test-entry','settings','new',0,view.panel.draftSignature(),draftValue());
 d.sources[0].capability.matter.fingerprint='b'.repeat(64);view.transport.callbacks.at(-1)(d);view.panel.openDialog({kind:'settings'});
 assert.ok(view.root.querySelector('dialog').textContent.includes(view.panel.t.draftChanged));assert.deepEqual(view.calls,[]);view.panel.remove();
});

test('Matter combination and secondary value labels are readable in both languages',()=>{
 for(const [lang,kind,co,interconnect] of [['nl','Rook- en CO-melder','CO-waarde (afzonderlijk)','Native interconnectwaarde (alleen lezen)'],['en','Smoke and CO detector','CO report (separate)','Native interconnect report (read-only)']]) {
  const v=setup(lang),data=normal();data.sources[0].capability={origin:'matter',kind:'smoke_co',status:'detection_only',reason:'matter_no_sounder_route',controls:[],details:{values:[{key:'co',value:'off'},{key:'interconnect_smoke',value:'off'}]}};v.transport.callbacks.at(-1)(data);v.panel.openDialog({kind:'source',id:source.entity_id});const labels=[...v.root.querySelectorAll('dialog .diagnostics dt')].map(n=>n.textContent);const values=[...v.root.querySelectorAll('dialog .diagnostics dd')].map(n=>n.textContent);assert.ok(values.includes(kind));assert.ok(labels.includes(co));assert.ok(labels.includes(interconnect));assert.deepEqual(v.calls,[]);v.panel.remove();
 }
});

test('cancelling a standalone self-test closes its dialog without dispatch',()=>{
 const v=setup();v.panel.openDialog({kind:'test',actionKind:'selftest',target:source.entity_id,identity:'mock-identity',name:'SIMULATED Matter detector'});const cancel=[...v.root.querySelectorAll('dialog button')].find(b=>b.textContent==='Cancel');assert.ok(cancel);cancel.click();assert.ok(!v.root.querySelector('dialog'));assert.deepEqual(v.calls,[]);v.panel.remove();
});

for (const language of ["nl", "en"]) test(`Z-Wave provider filter and honest details (${language})`, () => {
  const { panel, root, transport, calls } = setup(language);
  const data=normal();data.sources[0].capability={origin:"zwave_js",status:"detection_only",reason:"zwave_observation_only",controls:[],kind:"smoke",zwave:{self_test:false,sounder:false},details:{values:[],maintenance:{}}};
  transport.callbacks.at(-1)(data);panel.go("devices");
  assert.ok([...root.querySelectorAll("option")].some(o=>o.value==="zwave_js" && o.textContent==="Z-Wave JS"));
  panel.openDialog({kind:"source",id:source.entity_id});
  const dialog=root.querySelector("dialog");assert.ok(dialog.textContent.includes("Z-Wave JS"));
  assert.equal(dialog.querySelector('a[href="https://www.home-assistant.io/integrations/zwave_js/"]').getAttribute("rel"),"noopener noreferrer");
  assert.ok(dialog.textContent.includes(language==="nl" ? "Een ping is geen zelftest" : "A ping is not a detector self-test"));
  assert.deepEqual(calls,[]);panel.remove();
});

test('source alarm route merges backend targets and refresh sends only read requests',async()=>{
 const v=setup();v.panel._hass.callWS=async command=>{v.calls.push(command);return {readonly:true,revision:0,targets:[{source:source.entity_id,target:'select.simulated',eligible:true,via:[{group:'a',reason:'preview_eligible'},{group:'b',reason:'disabled'}]}],phones:[],groups:[]};};
 v.panel.openDialog({kind:'route',id:source.entity_id});await tick();assert.ok(v.root.querySelector('dialog').textContent.includes(v.panel.t.routeOnce));
 [...v.root.querySelectorAll('dialog button')].find(b=>b.textContent===v.panel.t.refreshData).click();await tick();v.panel.closeDialog();
 assert.equal(v.calls.length,2);assert.ok(v.calls.every(c=>c.type==='alarmmesh/route'));v.panel.remove();
});
test('recovery conflict preserves selection and never retries automatically',async()=>{
 const v=setup();v.panel._hass.callWS=async c=>{v.calls.push(c);if(c.target)throw {code:'conflict'};return {token:'old',selected:true,blocked:false,outputs_enabled:false,groups:['g'],candidates:[{entity_id:'binary_sensor.simulation_b',name:'SIMULATED replacement'}]};};
 v.panel.openDialog({kind:'recovery',id:source.entity_id});await tick();const form=v.root.querySelector('form');form.querySelector('select option').selected=true;form.querySelector('[name="recovery-group"]').checked=true;form.dispatchEvent(new Event('submit',{cancelable:true}));await tick();
 assert.equal(v.calls.length,1);v.root.querySelector('[name="confirm-request"]').checked=true;v.root.querySelector('.confirm-execute').click();await tick();
 assert.ok(v.root.querySelector('.form-error').textContent.includes(v.panel.t.conflict));assert.equal(v.calls.length,2);v.panel.closeDialog();assert.equal(v.calls.length,2);v.panel.remove();
});
test('refresh self-test discards acknowledgement and cannot adopt another request result',async()=>{
 const v=setup();v.transport.callbacks.at(-1)(featureData());const s=featureData().sources[0];v.panel.openDialog({kind:'test',actionKind:'selftest',target:s.entity_id,name:s.name,identity:s.selftest.control.identity});
 v.root.querySelector('[name="confirm-request"]').checked=true;const data=featureData();data.sources[0].selftest.control.identity='e'.repeat(64);data.selftest={request_id:'other',status:'device_success'};v.transport.callbacks.at(-1)(data);
 v.panel._hass.callWS=async c=>{v.calls.push(c);return data;};[...v.root.querySelectorAll('dialog button')].find(b=>b.textContent===v.panel.t.refreshData).click();await tick();assert.equal(v.root.querySelector('[name="confirm-request"]').checked,false);assert.equal(v.root.querySelector('.request-status').textContent,'');assert.deepEqual(v.calls,[{type:'alarmmesh/current'}]);v.panel.remove();
});

test('live smoke remains visible inside recovery without replacing choices',async()=>{
 const v=setup();v.panel._hass.callWS=async()=>({token:'t',selected:true,groups:['g'],candidates:[{entity_id:'binary_sensor.new',name:'Replacement'}]});v.panel.data.groups=[{id:'g',name:'Group'}];v.panel.openDialog({kind:'recovery',id:source.entity_id});await tick();const form=v.root.querySelector('dialog form'),choice=form.querySelector('input');choice.checked=true;const data=normal();data.result.smoke='SMOKE_REPORTED';data.sources[0].status='SMOKE_REPORTED';v.transport.callbacks.at(-1)(data);assert.ok(v.root.querySelector('dialog form')===form);assert.equal(choice.checked,true);assert.ok(v.root.querySelector('dialog [role="alert"]').textContent.includes('Smoke reported'));assert.ok(v.root.querySelector('dialog [role="alert"]').textContent.includes('Detector A'));v.panel.remove();
});

test('recovery choices survive disconnect and reconnect without automatic save',async()=>{
 const v=setup();const data=normal();data.groups=[{id:'g',name:'Group'}];v.transport.callbacks.at(-1)(data);v.panel._hass.callWS=async c=>{v.calls.push(c);return{token:'t',selected:true,groups:['g'],candidates:[{entity_id:'binary_sensor.new',name:'Replacement'}]};};v.panel.openDialog({kind:'recovery',id:source.entity_id});await tick();const form=v.root.querySelector('dialog form'),choice=form.querySelector('input');choice.checked=true;v.transport.event('disconnected');assert.ok(v.root.querySelector('dialog form')===form);assert.equal(form.querySelector('[type=submit]').disabled,true);assert.ok(v.root.querySelector('.offline-draft'));v.transport.event('ready');await tick();v.transport.callbacks.at(-1)(data);assert.equal(choice.checked,true);assert.equal(form.querySelector('[type=submit]').disabled,false);assert.equal(v.calls.length,1);v.panel.remove();
});

for (const committed of [false, true]) {
  test(`reconnected recovery shows actual membership when committed=${committed}`, async () => {
    const v = setup(), data = normal(), target = "binary_sensor.replacement";
    data.groups = [{id:"g", name:"Hall", members:[source.entity_id]}];
    v.transport.callbacks.at(-1)(data);
    let rejectSave;
    v.panel._hass.callWS = async command => {
      v.calls.push(command);
      if (command.confirmed) return new Promise((_, reject) => { rejectSave = reject; });
      return {token:"t", selected:true, groups:["g"], candidates:[{entity_id:target, name:"Replacement"}]};
    };
    v.panel.openDialog({kind:"recovery", id:source.entity_id});
    await tick();
    const form = v.root.querySelector("dialog form");
    form.querySelector("select option").selected = true;
    form.querySelector("[name=recovery-group]").checked = true;
    form.dispatchEvent(new Event("submit", {cancelable:true}));
    v.root.querySelector("[name=confirm-request]").checked = true;
    v.root.querySelector(".confirm-execute").click();
    v.transport.event("disconnected");
    rejectSave({code:"connection_lost"});
    await tick();
    v.transport.event("ready");
    await tick();
    data.groups[0].members = [committed ? target : source.entity_id];
    v.transport.callbacks.at(-1)(data);
    const summary = v.root.querySelector(".recovery-summary");
    assert.ok(summary.textContent.includes("Hall · " + v.panel.sourceName(data.groups[0].members[0])));
    assert.equal(v.root.querySelector(".confirm-execute"), null);
    assert.equal(v.calls.filter(command => command.confirmed).length, 1);
    v.panel.remove();
  });
}

test("daily overview keeps setup collapsed and navigation read only", async () => {
  const view = setup();
  assert.equal(view.root.querySelector(".setup-guide").open, false);
  view.root.querySelector('.stat[aria-label="Detectors"]').click();
  assert.equal(view.panel.page, "devices");
  view.panel._hass.callWS = async command => {
    view.calls.push(command);
    return {readonly:true, revision:0, targets:[], groups:[], phones:[]};
  };
  view.root.querySelector(".source-route").click();
  await tick();
  assert.deepEqual(view.calls, [{type:"alarmmesh/route", source:source.entity_id}]);
  view.panel.closeDialog();
  assert.equal(view.panel.page, "devices");
  view.panel.remove();
});

test("ordinary group hides optional controls and duplicate submits save once", async () => {
  const view = setup();
  view.panel.openDialog({kind:"edit", group:null});
  const form = view.root.querySelector("form");
  assert.equal(form.querySelector(".advanced-options").open, false);
  assert.equal(form.querySelector('[name="link-enabled"]').checked, false);
  form.querySelector('#group-name').value = "Upstairs";
  form.querySelector('[name="member"]').checked = true;
  let finish;
  view.panel._hass.callWS = command => { view.calls.push(command); return new Promise(resolve => {finish=resolve;}); };
  form.dispatchEvent(new Event("submit", {cancelable:true}));
  form.dispatchEvent(new Event("submit", {cancelable:true}));
  form.querySelector(".save-reviewed-group").click();
  assert.equal(view.calls.length, 1);
  assert.equal(view.calls[0].linking, undefined);
  assert.equal(view.calls[0].actions, undefined);
  finish({revision:1}); await tick();
  view.panel.remove();
});

test("smoke remains visible in settings with area and forwarded provenance", () => {
  const view = setup();
  const data = featureData();
  view.transport.callbacks.at(-1)(data);
  view.panel.openDialog({kind:"settings"});
  const form = view.root.querySelector("form");
  const input = form.querySelector('[name="notifications-enabled"]');
  input.checked = true;
  data.result.smoke = "SMOKE_REPORTED";
  Object.assign(data.sources[0], {status:"SMOKE_REPORTED", area_name:"Landing", capability:{...data.sources[0].capability, matter:{source_kind:"interconnect_smoke"}}});
  view.transport.callbacks.at(-1)(data);
  assert.equal(view.root.querySelector("form"), form);
  assert.equal(input.checked, true);
  const warning = view.root.querySelector("dialog .recovery-smoke");
  assert.ok(warning.textContent.includes("Landing"));
  assert.ok(warning.textContent.includes("Forwarded smoke"));
  assert.deepEqual(view.calls, []);
  view.panel.remove();
});

test("duplicate detector names expose identity and notification preview is visible", () => {
  const view = setup();
  const data = featureData();
  data.sources[1].name = data.sources[0].name;
  data.sources[1].area_id = data.sources[0].area_id;
  view.transport.callbacks.at(-1)(data);
  view.panel.go("devices");
  assert.equal(view.root.querySelectorAll(".source-identity").length, 2);
  view.panel.openDialog({kind:"settings"});
  assert.ok(view.root.querySelector(".message-preview").parentNode.open);
  data.result.smoke = "SMOKE_REPORTED";
  data.sources[0].status = "SMOKE_REPORTED";
  view.transport.callbacks.at(-1)(data);
  assert.ok(view.root.querySelector(".recovery-smoke").textContent.includes(data.sources[0].entity_id));
  assert.deepEqual(view.calls, []);
  view.panel.remove();
});


test("incomplete overview names the affected source before summaries", () => {
  const view = setup();
  const data = normal();
  data.result = {smoke:"INDETERMINATE", availability:"INCOMPLETE"};
  Object.assign(data.sources[0], {status:"UNREACHABLE", area_name:"Landing"});
  view.transport.callbacks.at(-1)(data);
  const affected = view.root.querySelector(".hero-missing button");
  assert.ok(affected.textContent.includes("Detector A"));
  assert.ok(affected.textContent.includes("Landing"));
  assert.ok(affected.textContent.includes(view.panel.t.UNREACHABLE));
  affected.click();
  assert.ok(view.root.querySelector("dialog").textContent.includes(view.panel.t.recovery_temporary));
  assert.deepEqual(view.calls, []);
  view.panel.remove();
});

test("notification acknowledgement expires with its server confirmation context", async () => {
  const v = setup(), data = featureData(), target = "mobile_app_simulated_phone";
  data.automation.confirmations = {[target]: "a".repeat(64)};
  v.transport.callbacks.at(-1)(data);
  v.panel.openDialog({kind:"test", actionKind:"notification", target, name:"Phone"});
  v.root.querySelector('[name="confirm-request"]').checked = true;
  data.automation.confirmations[target] = "b".repeat(64);
  v.transport.callbacks.at(-1)(data);
  v.root.querySelector('.confirm-execute').click(); await tick();
  assert.equal(v.calls.length, 0);
  assert.equal(v.root.querySelector('[name="confirm-request"]').checked, false);
  assert.ok(v.root.querySelector('.request-status').textContent.includes(v.panel.t.notification_confirmation_stale));
  v.panel.remove();
});

test("lost notification reply reconciles only its matching receipt without replay", async () => {
  const v = setup(), data = featureData(), target = "mobile_app_simulated_phone";
  data.automation.confirmations = {[target]: "a".repeat(64)};
  v.transport.callbacks.at(-1)(data);
  v.panel._hass.callWS = async c => {v.calls.push(c);throw {code:"connection_lost"};};
  v.panel.openDialog({kind:"settings"});
  [...v.root.querySelectorAll('button')].find(b=>b.textContent==='Prepare test notification').click();
  v.root.querySelector('[name="confirm-request"]').checked = true;
  v.root.querySelector('.confirm-execute').click();await tick();
  assert.ok(v.root.querySelector('.request-status').textContent.includes(v.panel.t.delivery_outcome_unknown));
  data.automation.manual_results = [{kind:"notification",target,request_id:v.calls[0].request_id,status:"accepted"}];
  v.transport.callbacks.at(-1)(data);
  assert.ok(v.root.querySelector('.request-status').textContent.includes(v.panel.t.delivery_accepted));
  assert.equal(v.calls.length,1);
  assert.equal(v.root.querySelector('.confirm-execute').disabled,true);
  v.panel.remove();
});

test("phone refresh retains unsaved choices and original revision without sending", async () => {
  const v=setup(),data=featureData();v.transport.callbacks.at(-1)(data);
  v.panel.openDialog({kind:"settings"});
  v.root.querySelector('[name="recipient"]').checked=true;
  v.root.querySelector('[name="notifications-recovery"]').checked=true;
  const updated=structuredClone(data);updated.automation.settings.revision=8;updated.automation.recipients=[];
  v.panel._hass.callWS=async m=>{v.calls.push(m);return updated;};
  [...v.root.querySelectorAll('button')].find(b=>b.textContent===v.panel.t.refreshRecipients).click();await tick();
  assert.equal(v.root.querySelector('[name="recipient"]').checked,true);
  assert.equal(v.root.querySelector('[name="notifications-recovery"]').checked,true);
  assert.ok(v.root.querySelector('dialog').textContent.includes(v.panel.t.phoneMissingHelp));
  assert.equal(v.panel.detail.restoredDraft.revision,0);
  assert.deepEqual(v.calls,[{type:"alarmmesh/current"}]);v.panel.remove();
});

for (const state of ["MISSING", "UNREACHABLE", "changed"]) {
  test(`overview distinguishes connection help from replacement for ${state} without dispatch`, async () => {
    const v = setup("nl"), data = normal();
    data.sources[0].status = state === "changed" ? "NO_SMOKE_REPORTED" : state;
    data.sources[0].identity_changed = state === "changed";
    v.transport.callbacks.at(-1)(data);
    const action = v.root.querySelector(".hero-missing .source-recovery");
    assert.ok(action);
    assert.ok(action.getAttribute("aria-label").includes("Detector A"));
    if (state === "UNREACHABLE") assert.ok(v.root.querySelector(".hero-missing").textContent.includes(v.panel.t.recovery_temporary));
    v.panel._hass.callWS = async c => { v.calls.push(c); return {selected:true,groups:[],candidates:[]}; };
    action.click(); await tick();
    assert.equal(v.panel.detail.kind, state === "UNREACHABLE" ? "source" : "recovery");
    assert.deepEqual(v.calls, state === "UNREACHABLE" ? [] : [{type:"alarmmesh/recovery",source:source.entity_id}]);
    if(state === "UNREACHABLE") {
      assert.ok(action.textContent.includes(v.panel.t.checkConnection));
      assert.ok(v.root.querySelector('.detector-technical').textContent.includes(v.panel.t.recoverSource));
    }
    v.panel.remove();
  });
}
for (const scenario of ['edit', 'reopen', 'confirmation', 'reconnect']) {
  test(`late phone refresh preserves ${scenario}`, async () => {
    const v=setup(), data=featureData();
    data.automation.confirmations={mobile_app_simulated_phone:'a'.repeat(64)};
    v.transport.callbacks.at(-1)(data);v.panel.openDialog({kind:'settings'});
    let resolve;v.panel._hass.callWS=()=>new Promise(r=>{resolve=r;});
    [...v.root.querySelectorAll('button')].find(b=>b.textContent===v.panel.t.refreshRecipients).click();
    if(scenario==='reopen'){v.panel.closeDialog();v.panel.openDialog({kind:'settings'});}
    if(scenario==='confirmation') [...v.root.querySelectorAll('button')].find(b=>b.textContent===v.panel.t.testNotification).click();
    if(scenario==='reconnect'){v.transport.event('disconnected');v.transport.event('ready');await tick();v.transport.callbacks.at(-1)(data);}
    const form=v.root.querySelector('dialog form');
    form.querySelector('[name=notifications-recovery]').checked=true;
    resolve(data);await tick();
    assert.equal(v.root.querySelector('[name=notifications-recovery]').checked,true);
    if(scenario!=='edit')assert.equal(v.root.querySelector('dialog form'),form);
    if(scenario==='confirmation')assert.ok(v.root.querySelector('.request-confirmation'));
    v.panel.remove();
  });
}


function phoneData() {
  const data=featureData(),a=data.automation,target=a.recipients[0].service;
  a.profile_support=true;a.ios_sounds={default:'sound_default'};
  a.phone_metadata={[target]:{platform:'ios',origin:'metadata',identity:'b'.repeat(64),identity_scope:'registration'}};
  a.phone_plans={};a.test_preview={title:'Test',message:'No physical result'};
  return data;
}
test("phone wizard keeps legacy ordinary choice until explicit edit and preserves profile on pushes", async()=>{
  const v=setup('en'),data=phoneData();v.transport.callbacks.at(-1)(data);v.panel.openDialog({kind:'settings'});
  const root=v.root,critical=root.querySelector('[name=phone-critical]'),form=root.querySelector('form');
  assert.equal(critical.checked,false);assert.match(root.querySelector('dialog').textContent,/Saving sends nothing/);
  root.querySelector('[name=recipient]').checked=true;
  critical.checked=true;critical.dispatchEvent(new Event('change',{bubbles:true}));
  v.transport.callbacks.at(-1)(data);assert.equal(root.querySelector('[name=phone-critical]'),critical);assert.equal(critical.checked,true);
  form.dispatchEvent(new Event('submit',{cancelable:true}));await tick();assert.equal(v.calls.length,0);
  assert.match(root.querySelector('.request-confirmation').textContent,/Critical alert/);
  root.querySelector('[name=confirm-request]').checked=true;root.querySelector('.confirm-execute').click();await tick();
  assert.equal(v.calls.length,1);assert.equal(v.calls[0].type,'alarmmesh/settings');
  assert.equal(v.calls[0].notifications.enabled,false);assert.equal(v.calls[0].notifications.recipients[0].profile.critical,true);
  v.panel.remove();
});
test("critical preview binds server request id and sends only after explicit acknowledgement",async()=>{
  const v=setup(),data=phoneData(),target=data.automation.recipients[0].service;
  v.transport.callbacks.at(-1)(data);const calls=[];v.panel._hass.callWS=async m=>{calls.push(m);return m.type==='alarmmesh/notification_preview'?{context:'a'.repeat(64),confirmation:'c'.repeat(64),request_id:m.request_id,profile:{platform:'android',critical:true},message:{title:'Test',message:'Simulation only'}}:{status:'accepted'};};
  v.panel.openDialog({kind:'test',actionKind:'notification',target,name:'Mock phone'});await tick();
  assert.equal(calls.length,1);assert.equal(calls[0].type,'alarmmesh/notification_preview');
  assert.match(v.root.querySelector('.request-confirmation').textContent,/may make sound even in silent mode/);
  v.root.querySelector('[name=confirm-request]').checked=true;v.root.querySelector('.confirm-execute').click();await tick();
  assert.equal(calls.length,2);assert.equal(calls[1].identity,'c'.repeat(64));assert.equal(calls[1].request_id,calls[0].request_id);
  v.root.querySelector('.confirm-execute').click();await tick();assert.equal(calls.length,2);v.panel.remove();
});


test("lost settings acknowledgement offers read-only verification without resubmitting or clearing form",async()=>{
  const v=setup(),data=phoneData();v.transport.callbacks.at(-1)(data);let saved,calls=[];
  v.panel._hass.callWS=async m=>{calls.push(m.type);if(m.type==='alarmmesh/settings'){saved=m.notifications;throw {code:'connection_lost'};}return {...data,automation:{...data.automation,settings:{...saved,revision:1}}};};
  v.panel.openDialog({kind:'settings'});const form=v.root.querySelector('form');
  v.root.querySelector('[name=recipient]').checked=true;form.dispatchEvent(new Event('submit',{cancelable:true}));await tick();
  const check=v.root.querySelector('[data-check-saved-phones]');assert.ok(check);
  assert.equal(v.root.querySelector('form'),form);check.click();await tick();
  assert.deepEqual(calls,['alarmmesh/settings','alarmmesh/current']);
  assert.match(v.root.querySelector('.save-reconcile').textContent,/These choices are saved/);
  assert.equal(v.root.querySelector('.form-error').textContent,'');
  assert.equal(v.root.querySelector('button[type=submit]').disabled,true);
  assert.equal(v.root.querySelector('form'),form);assert.equal(v.root.querySelector('[name=recipient]').checked,true);v.panel.remove();
});


test("verified save stays read-only after reconnect until the form is reopened",async()=>{
  const v=setup(),data=phoneData();v.transport.callbacks.at(-1)(data);let saved;
  v.panel._hass.callWS=async m=>{if(m.type==='alarmmesh/settings'){saved=m.notifications;throw {code:'connection_lost'};}return {...data,automation:{...data.automation,settings:{...saved,revision:1}}};};
  v.panel.openDialog({kind:'settings'});v.root.querySelector('[name=recipient]').checked=true;
  v.root.querySelector('form').dispatchEvent(new Event('submit',{cancelable:true}));await tick();
  v.root.querySelector('[data-check-saved-phones]').click();await tick();
  assert.equal(v.root.querySelector('button[type=submit]').disabled,true);
  v.transport.event('disconnected');v.transport.event('ready');await tick();v.transport.callbacks.at(-1)(data);
  assert.equal(v.root.querySelector('button[type=submit]').disabled,true);
  assert.equal(v.root.querySelector('[name=recipient]').checked,true);v.panel.remove();
});


test("closing a critical-save confirmation cannot re-enable a verified stale form",async()=>{
  const v=setup(),data=phoneData();v.transport.callbacks.at(-1)(data);let saved;
  v.panel._hass.callWS=async m=>{if(m.type==='alarmmesh/settings'){saved=m.notifications;throw {code:'connection_lost'};}return {...data,automation:{...data.automation,settings:{...saved,revision:1}}};};
  v.panel.openDialog({kind:'settings'});v.root.querySelector('[name=recipient]').checked=true;
  const critical=v.root.querySelector('[name=phone-critical]');critical.checked=true;critical.dispatchEvent(new Event('change',{bubbles:true}));
  const form=v.root.querySelector('form');form.dispatchEvent(new Event('submit',{cancelable:true}));
  v.root.querySelector('[name=confirm-request]').checked=true;v.root.querySelector('.confirm-execute').click();await tick();
  v.root.querySelector('[data-check-saved-phones]').click();await tick();
  const cancel=[...v.root.querySelectorAll('.request-confirmation button')].find(b=>b.textContent===v.panel.t.cancel);cancel.click();
  assert.equal(form.querySelector('button[type=submit]').disabled,true);assert.equal(critical.checked,true);v.panel.remove();
});

test("task settings separate global phone choices from per-group outputs without commands",()=>{
  const v=setup('nl'),data=phoneData();data.groups=guidedGroupData().groups;data.groups[0].linking={enabled:true,bindings:[]};data.groups[0].actions={enabled:true,start:[],recovery:[]};
  v.transport.callbacks.at(-1)(data);v.panel.go('settings');
  assert.equal(v.root.querySelectorAll('.settings-task').length,5);
  assert.ok(v.root.querySelector('[data-setting=support]').textContent.includes(v.panel.t.catalog));
  assert.ok(v.root.querySelector('[data-setting=groups]').textContent.includes('1 met samen afgaan ingeschakeld'));
  assert.ok(v.root.querySelector('[data-setting=groups]').textContent.includes('1 groep met extra acties aan'));
  assert.ok(v.root.querySelector('[data-setting=phones]').textContent.includes('Automatisch melden uit'));
  assert.equal(v.root.querySelectorAll('.settings-grid .primary').length,1);assert.deepEqual(v.calls,[]);v.panel.remove();
});

for (const when of ['before-check', 'pending-check', 'after-check']) {
  test(`save readback never claims newer form edits are saved: ${when}`, async()=>{
    const v=setup(),data=phoneData();v.transport.callbacks.at(-1)(data);let saved,resolve;
    v.panel._hass.callWS=async m=>{
      v.calls.push(m.type);
      if(m.type==='alarmmesh/settings'){saved=structuredClone(m.notifications);throw {code:'connection_lost'};}
      if(when==='pending-check')return new Promise(r=>{resolve=r;});
      return {...data,automation:{...data.automation,settings:{...saved,revision:1}}};
    };
    v.panel.openDialog({kind:'settings'});v.root.querySelector('[name=recipient]').checked=true;
    v.root.querySelector('form').dispatchEvent(new Event('submit',{cancelable:true}));await tick();
    const edit=()=>{const input=v.root.querySelector('[name=notifications-recovery]');input.checked=true;input.dispatchEvent(new Event('input',{bubbles:true}));};
    if(when==='before-check')edit();
    v.root.querySelector('[data-check-saved-phones]').click();await tick();
    if(when==='pending-check'){edit();resolve({...data,automation:{...data.automation,settings:{...saved,revision:1}}});await tick();}
    if(when==='after-check')edit();
    assert.ok(!v.root.querySelector('.save-reconcile').textContent.includes(v.panel.t.phonesSavedVerified));
    assert.equal(v.root.querySelector('[name=notifications-recovery]').checked,true);
    assert.deepEqual(v.calls,['alarmmesh/settings','alarmmesh/current']);v.panel.remove();
  });
}


test("all-detector alarm settings use only the read-only endpoint and refresh problems",async()=>{
  const v=setup('nl'),d=phoneData();v.transport.callbacks.at(-1)(d);let unavailable=false;
  v.panel._hass.callWS=async m=>{v.calls.push(m);return {readonly:true,revision:d.revision,rows:[{source:source.entity_id,status:unavailable?'UNREACHABLE':'NO_SMOKE_REPORTED',targets:[],groups:[],phones:[{target:'mobile_app_simulated_phone',profile:null,eligible:false,reason:'disabled'}]}]};};
  v.panel.openDialog({kind:'alarmsettings'});await tick();assert.deepEqual(v.calls.map(c=>c.type),['alarmmesh/alarm_settings']);
  assert.equal(v.root.querySelectorAll('.alarm-setting-card').length,1);assert.match(v.root.querySelector('dialog').textContent,/alle geselecteerde rookmelders/);
  unavailable=true;v.transport.callbacks.at(-1)(d);await tick();assert.match(v.root.querySelector('dialog').textContent,/tijdelijk onbereikbaar/);
  unavailable=false;v.transport.callbacks.at(-1)(d);await tick();assert.ok(!v.root.querySelector('dialog').textContent.includes('tijdelijk onbereikbaar'));
  assert.ok(v.calls.every(c=>c.type==='alarmmesh/alarm_settings'));v.panel.remove();
});
function evidenceData(){const d=phoneData();d.phone_evidence={revision:2,error:null,requests:[{request_id:'a'.repeat(32),target:'mobile_app_simulated_phone',profile:null,started:'2026-11-18T10:00:00Z',attempted:true,status:'accepted',current:true,reason:'phone_request_current',observations:[]}]};return d;}
test("own observations are independent, request-bound and send no phone command",async()=>{
  const v=setup(),d=evidenceData();v.transport.callbacks.at(-1)(d);v.panel.openDialog({kind:'phoneObservation',id:'a'.repeat(32)});
  v.root.querySelector('[name=received]').querySelector('[value=yes]').selected=true;v.root.querySelector('[name=heard]').querySelector('[value=no]').selected=true;v.root.querySelector('[name=simulation-observation]').checked=true;
  const form=v.root.querySelector('form');form.dispatchEvent(new Event('submit',{cancelable:true}));form.dispatchEvent(new Event('submit',{cancelable:true}));await tick();
  assert.deepEqual(v.calls,[{type:'alarmmesh/phone_observation',request_id:'a'.repeat(32),revision:2,received:true,heard:false,simulation:true}]);
  assert.match(v.root.querySelector('.observation-status').textContent,/observation is saved/);assert.equal(v.root.querySelector('[type=submit]').disabled,true);v.panel.remove();
});
test("observation readback compares the latest edits and stays read-only after reconnect",async()=>{
  const v=setup(),d=evidenceData();v.transport.callbacks.at(-1)(d);let finish;
  v.panel._hass.callWS=async m=>{v.calls.push(m);if(m.type==='alarmmesh/phone_observation')throw {code:'connection_lost'};return new Promise(r=>{finish=r;});};
  v.panel.openDialog({kind:'phoneObservation',id:'a'.repeat(32)});v.root.querySelector('[name=received]').querySelector('[value=yes]').selected=true;v.root.querySelector('form').dispatchEvent(new Event('submit',{cancelable:true}));await tick();
  [...v.root.querySelectorAll('button')].find(b=>b.textContent===v.panel.t.checkSavedPhones).click();await tick();
  v.root.querySelector('[name=heard]').querySelector('[value=yes]').selected=true;d.phone_evidence.requests[0].observations=[{at:'2026-11-18T10:01:00Z',received:true,heard:null,simulation:false}];finish(d);await tick();
  assert.match(v.root.querySelector('.observation-status').textContent,/not confirmed saved/);
  v.transport.event('disconnected');v.transport.event('ready');await tick();v.transport.callbacks.at(-1)(d);
  assert.equal(v.root.querySelector('[name=heard]').value,'yes');assert.equal(v.root.querySelector('[type=submit]').disabled,true);assert.equal(v.calls.filter(c=>c.type==='alarmmesh/phone_observation').length,1);v.panel.remove();
});
test("old-profile observations remain history and simulation is explicit",()=>{
  const v=setup('nl'),d=evidenceData();d.phone_evidence.requests[0].current=false;d.phone_evidence.requests[0].reason='phone_observation_old_profile';d.phone_evidence.requests[0].observations=[{at:'2026-11-18T10:01:00Z',received:true,heard:false,simulation:true}];
  v.transport.callbacks.at(-1)(d);v.panel.go('settings');const text=v.root.querySelector('.phone-user-evidence').textContent;assert.match(text,/Eerdere test/);assert.match(text,/Simulatie: geen echte telefoon/);assert.match(text,/gehoord: Nee/);assert.equal(v.calls.length,0);v.panel.remove();
});
test("change summary distinguishes additions, disabled choices and unchanged forms",()=>{
  const v=setup('nl'),d=phoneData();v.transport.callbacks.at(-1)(d);const original=d.automation.settings;
  assert.deepEqual(v.panel.changeRows('phones',original,structuredClone(original)),[]);
  const modified=structuredClone(original);modified.enabled=true;modified.recipients=[{service:'mobile_app_new',enabled:true,profile:{platform:'ios',critical:true,sound:'default',volume:1}}];
  const rows=v.panel.changeRows('phones',original,modified);assert.ok(rows.some(r=>r.includes('Toegevoegd: new')));assert.ok(rows.some(r=>r.includes('Gewijzigd:')));assert.deepEqual(d.automation.settings,original);assert.deepEqual(v.calls,[]);v.panel.remove();
});
test("incident timeline shows recorded transitions once and keeps unknown separate",()=>{
  const v=setup(),d=evidenceData();d.activity={incomplete:true,events:[{id:'new',category:'alarm',kind:'notification',result:'outcome_unknown',target:'mobile_app_simulated_phone',correlation:'episode',observed_at:'2026-11-18T10:01:00Z'},{id:'old',category:'alarm',kind:'source',result:'SMOKE_REPORTED',source:source.entity_id,groups:[],correlation:'source',observed_at:'2026-11-18T10:00:00Z'}]};
  v.transport.callbacks.at(-1)(d);v.panel.go('incidents');for(let i=0;i<3;i++)v.transport.callbacks.at(-1)(d);
  const rows=v.root.querySelectorAll('.incident-timeline li');assert.equal(rows.length,2);assert.match(rows[0].textContent,/unknown/);assert.match(rows[1].textContent,/Smoke reported/);assert.equal(v.calls.length,0);v.panel.remove();
});

test("configuration summary cannot authorize a revision changed while open",async()=>{
 const v=setup(),d=phoneData();v.transport.callbacks.at(-1)(d);let executed=0;
 v.panel.openDialog({kind:'settings'});const form=v.root.querySelector('form');
 v.panel.confirmRequest(form,{changes:{kind:'phones',before:d.automation.settings,after:{...d.automation.settings,enabled:true}},confirmationOnly:true,execute:async()=>{executed++;}});
 v.root.querySelector('[name=confirm-request]').checked=true;
 const next=structuredClone(d);next.automation.settings.revision++;v.transport.callbacks.at(-1)(next);
 v.root.querySelector('.confirm-execute').click();await tick();assert.equal(executed,0);assert.equal(v.root.querySelector('[name=confirm-request]').checked,false);v.panel.remove();
});

test("phone volume stays readable and reloadable without binary floating-point noise",()=>{
 const v=setup(),d=phoneData();d.automation.settings.recipients=[{service:d.automation.recipients[0].service,enabled:true,profile:{version:1,platform:'ios',origin:'metadata',identity:'b'.repeat(64),critical:true,sound:'default',sound_source:'bundled',volume:0.55}}];v.transport.callbacks.at(-1)(d);
 assert.match(v.panel.phoneSummary(d.automation.settings.recipients[0].profile),/55%/);
 assert.doesNotMatch(v.panel.phoneSummary(d.automation.settings.recipients[0].profile),/000000/);
 v.panel.openDialog({kind:'settings'});assert.equal(v.root.querySelector('[name=phone-volume]').value,'55');v.panel.remove();
});

test("lost confirmed-save response never leaves a fictional running request after readback",async()=>{
 const v=setup(),data=phoneData();v.transport.callbacks.at(-1)(data);let saved;
 v.panel._hass.callWS=async m=>{if(m.type==='alarmmesh/settings'){saved=m.notifications;throw {code:'connection_lost'};}return {...data,automation:{...data.automation,settings:{...saved,revision:1}}};};
 v.panel.openDialog({kind:'settings'});v.root.querySelector('[name=recipient]').checked=true;
 const critical=v.root.querySelector('[name=phone-critical]');critical.checked=true;critical.dispatchEvent(new Event('change',{bubbles:true}));
 v.root.querySelector('form').dispatchEvent(new Event('submit',{cancelable:true}));v.root.querySelector('[name=confirm-request]').checked=true;v.root.querySelector('.confirm-execute').click();await tick();
 assert.notEqual(v.root.querySelector('.request-status').textContent,v.panel.t.delivery_sending);
 v.root.querySelector('[data-check-saved-phones]').click();await tick();assert.equal(v.root.querySelector('.request-status').textContent,'');assert.match(v.root.querySelector('.save-reconcile').textContent,/These choices are saved/);v.panel.remove();
});


test("detector cards show validated battery percentages including zero without inventing missing values", () => {
  const v=setup('nl'),d=normal();
  for(const [value,expected] of [[87,'87%'],[0,'0%'],[null,'Batterij onbekend'],[-1,'Batterij onbekend'],[120,'Batterij onbekend'],['50','Batterij onbekend']]) {
    d.sources[0].capability={status:'detection_only',controls:[],details:{maintenance:{battery_percent:value,battery_low:null}}};
    v.transport.callbacks.at(-1)(d);v.panel.go('devices');
    assert.ok(v.root.querySelector('.source-battery')?.textContent.includes(expected),String(value));
  }
  d.sources[0].capability.details.maintenance={battery_percent:null,battery_low:true};v.transport.callbacks.at(-1)(d);
  assert.ok(v.root.querySelector('.source-battery').textContent.includes('Batterij bijna leeg'));
  assert.deepEqual(v.calls,[]);v.panel.remove();
});

test("route phone cards separate chosen, unavailable and unchosen phones without sending", async () => {
 const v=setup('nl');v.panel._hass.callWS=async c=>{v.calls.push(c);return {readonly:true,revision:0,targets:[],groups:[],phones:[
  {target:'mobile_app_a',selected:true,enabled:true,available:true,eligible:true,reason:'preview_eligible'},
  {target:'mobile_app_b',selected:false,enabled:true,available:true,eligible:false,reason:'preview_recipient_disabled'},
  {target:'mobile_app_c',selected:true,enabled:true,available:false,eligible:false,reason:'recipient_unavailable'}]};};
 v.panel.openDialog({kind:'route',id:source.entity_id});await tick();
 assert.equal(v.root.querySelectorAll('.phone-route-active > .phone-route-card').length,2);
 const others=v.root.querySelector('.phone-route-others');assert.equal(others.hasAttribute("open"),false);assert.equal(others.querySelectorAll('.phone-route-card').length,1);
 assert.ok(v.root.querySelector('.phone-route-active').textContent.includes('Niet beschikbaar'));
 assert.ok(v.root.querySelector('.phone-route-active').textContent.includes('Ingesteld voor rookmeldingen'));
 assert.deepEqual(v.calls,[{type:'alarmmesh/route',source:source.entity_id}]);v.panel.remove();
});

test("setup has one group entry and retains separate linked-sound and script assessments", () => {
 const v=setup('nl'),d=featureData();d.review={steps:[{id:'groups',status:'configured',count:2},{id:'sounders',status:'needs_attention',count:1},{id:'scripts',status:'disabled',count:0}]};
 v.transport.callbacks.at(-1)(d);
 assert.equal(v.root.querySelectorAll('.setup-steps > li').length,5);
 const group=v.root.querySelector('[data-step=groups]');assert.equal(group.querySelectorAll('button').length,1);
 assert.ok(group.querySelector('[data-step=sounders]').textContent.includes('Aandacht nodig'));
 assert.ok(group.querySelector('[data-step=scripts]').textContent.includes('Uit'));
 assert.deepEqual(v.calls,[]);v.panel.remove();
});

test("silent practice distinguishes instant overview from timed steps, pause and replay", async t => {
  const v=setup("nl"), model=normal();
  t.after(()=>v.panel.remove());
  t.mock.timers.enable({apis:["setTimeout"]});
  v.transport.callbacks.at(-1)(model);
  v.panel._hass.callWS = async m => {
    v.calls.push(m);
    return {readonly:true,revision:0,targets:[],phones:[
      {target:"mobile_app_sim",name:"Gezin",selected:true,eligible:true,reason:"preview_eligible"}
    ],groups:[{group:"test",scripts:[{phase:"start",order:1,name:"Licht",eligible:true,reason:"preview_eligible"}]}]};
  };
  v.panel.openDialog({kind:"route",id:source.entity_id});
  await tick();
  const select = selector => v.root.querySelector(".exercise "+selector);
  const state = () => select(".floor-route-map").dataset.step;
  const click = name => select('[data-guide="'+name+'"]').click();
  select(".exercise-controls button").click();
  t.mock.timers.tick(10000);
  assert.equal(state(),"all");
  assert.ok(select(".guide-stage").hidden);
  click("play");
  assert.equal(state(),"source");
  t.mock.timers.tick(4200);
  assert.equal(state(),"phone");
  assert.match(select(".guide-stage").textContent,/Gezin/);
  click("play");
  t.mock.timers.tick(10000);
  assert.equal(state(),"phone");
  click("play");
  t.mock.timers.tick(4200);
  assert.equal(state(),"action");
  assert.match(select(".guide-stage").textContent,/Licht/);
  assert.ok(select('details[data-branch="action"].guide-current'));
  t.mock.timers.tick(4200);
  assert.equal(state(),"all");
  assert.match(select(".guide-stage").textContent,/niets verstuurd/);
  click("play");
  click("next");
  click("previous");
  t.mock.timers.tick(10000);
  assert.equal(state(),"source");
  click("all");
  assert.equal(state(),"all");
  click("play");
  v.transport.event("disconnected");
  t.mock.timers.tick(10000);
  assert.equal(select(".route-guide"),null);
  assert.deepEqual(v.calls.map(m=>m.type),["alarmmesh/route"]);
});

test("an unreachable sounder is explained without an animated connection",async t=>{
  const v=setup(),model=normal();
  t.after(()=>v.panel.remove());
  t.mock.timers.enable({apis:["setTimeout"]});
  const receiver={...source,entity_id:"binary_sensor.missing",name:"Attic",status:"UNREACHABLE"};
  model.sources.push(receiver);
  v.transport.callbacks.at(-1)(model);
  v.panel._hass.callWS=async m=>{
    v.calls.push(m);
    return {readonly:true,revision:0,targets:[{source:receiver.entity_id,target:"siren.attic",eligible:false,
      via:[{group:"g",eligible:false,reason:"control_unavailable"}]}],phones:[],groups:[]};
  };
  v.panel.openDialog({kind:"route",id:source.entity_id});
  await tick();
  const drill=v.root.querySelector(".exercise");
  drill.querySelector(".exercise-controls button:last-child").click();
  t.mock.timers.tick(4200);
  assert.equal(drill.querySelector(".floor-route-map").dataset.step,"skipped");
  assert.ok(drill.querySelector(".route-warning.guide-current"));
  assert.equal(drill.querySelector(".guide-hop"),null);
  assert.equal(drill.querySelector("alarmmesh-floor-routes").links.length,0);
  model.result.smoke="SMOKE_REPORTED";model.sources[0].status="SMOKE_REPORTED";
  v.transport.callbacks.at(-1)(model);
  t.mock.timers.tick(10000);
  assert.equal(v.root.querySelector(".route-guide"),null);
  assert.equal(v.panel.page,"incidents");
  assert.deepEqual(v.calls.map(m=>m.type),["alarmmesh/route"]);
});

test("practice disconnect drops its branches and resumes only on request; live smoke interrupts",async()=>{
  const v=setup(), model=normal();
  const second={...source,entity_id:"binary_sensor.hall",name:"Hall"};
  model.sources.push(second);v.transport.callbacks.at(-1)(model);
  v.panel._hass.callWS=async message=>{
    v.calls.push(message);
    return {readonly:true,revision:0,targets:[],phones:[],groups:[]};
  };
  v.panel.openDialog({kind:"route",id:source.entity_id});await tick();
  const exercise=()=>v.root.querySelector(".exercise");
  exercise().querySelector(".exercise-controls button").click();
  exercise().querySelector("details:last-child button").click();await tick();
  assert.deepEqual(v.calls.at(-1).other_sources,[source.entity_id]);
  const calls=v.calls.length;
  v.transport.event("disconnected");
  assert.equal(exercise().querySelector(".exercise-branches"),null);
  v.transport.event("ready");await tick();v.transport.callbacks.at(-1)(model);
  assert.equal(v.calls.length,calls);
  assert.match(exercise().textContent,/Paused/);
  exercise().querySelector("button").click();await tick();
  assert.ok(exercise().querySelector(".exercise-branches"));
  model.result.smoke="SMOKE_REPORTED";model.sources[0].status="SMOKE_REPORTED";
  v.transport.callbacks.at(-1)(model);
  assert.equal(exercise(),null);assert.equal(v.panel.page,"incidents");
  assert.ok(v.calls.every(c=>c.type==="alarmmesh/route"));v.panel.remove();
});

test("dashboard card clears private data on role loss and ignores a late push",async()=>{
  await import("../../custom_components/alarmmesh/frontend/dashboard.js");
  const v=setup(),card=document.createElement("alarmmesh-family-card");
  document.body.append(card);
  card.hass={...v.panel._hass,user:{id:"admin",is_admin:true}};
  const push=v.transport.callbacks.at(-1);
  push({...normal(),sources:[]});
  assert.match(card.textContent,/No detectors selected/);
  push(normal());assert.match(card.textContent,/no smoke reported/);
  v.transport.event("disconnected");assert.match(card.textContent,/unknown/);
  card.hass={...v.panel._hass,user:{id:"reader",is_admin:false}};
  push(normal());assert.match(card.textContent,/Administrator access required/);
  assert.equal(card.querySelector("a"),null);card.remove();v.panel.remove();
});

test("practice draws only eligible branches and keeps disabled destinations in their explanation", async () => {
  const v = setup('nl');
  const route = {readonly:true, revision:0, groups:[], targets:[], phones:[
    {target:'phone_a', name:'Telefoon A', selected:true, eligible:false, reason:'disabled'},
    {target:'phone_b', name:'Telefoon B', selected:true, eligible:false, reason:'disabled'}
  ]};
  v.panel._hass.callWS = async message => { v.calls.push(message); return route; };
  async function preview() {
    v.panel.openDialog({kind:'route', id:source.entity_id});
    await tick();
    const map = v.root.querySelector('.exercise');
    map.querySelector('.exercise-controls button').click();
    return map;
  }
  let map = await preview();
  assert.ok(map.querySelector('.exercise-stop'));
  assert.equal(map.querySelector('.exercise-stop section'), null);
  assert.ok(map.querySelector('.exercise-example').textContent.includes('Voorbeeldwoning'));
  assert.equal(map.querySelector('.exercise-example').hasAttribute('open'), false);
  assert.ok(map.querySelector('.exercise-blocked').textContent.includes('Telefoon A'));
  assert.equal(map.querySelector('.exercise-blocked').hasAttribute('open'), false);
  assert.ok(map.querySelector('.exercise-controls').textContent.includes('Laat de oefenrook verdwijnen'));
  assert.ok(!map.querySelector('.exercise-origin').textContent.includes('Geen ruimte'));
  route.phones[0].eligible = true;
  route.phones[0].reason = 'preview_eligible';
  map = await preview();
  assert.equal(map.querySelector('.exercise-stop'), null);
  assert.equal(map.querySelector('.exercise-example'), null);
  assert.equal(map.querySelectorAll('.exercise-branches section').length, 1);
  assert.ok(map.querySelector('.exercise-branches').textContent.includes('Telefoon A'));
  assert.ok(!map.querySelector('.exercise-branches').textContent.includes('Telefoon B'));
  assert.ok(map.querySelector('.exercise-blocked').textContent.includes('Telefoon B'));
  map.querySelector('.exercise-controls button').click(); await tick();
  assert.ok(map.querySelector('h2').textContent.includes('afgerond'));
  assert.equal(map.querySelector('.exercise-branches'), null);
  assert.ok(v.calls.every(message => message.type === 'alarmmesh/route'));
  v.panel.remove();
});

test("open practice drops the previous phone route when notification settings change", async () => {
  const v = setup(), model = normal();
  model.automation = featureData().automation;
  v.transport.callbacks.at(-1)(model);
  v.panel._hass.callWS = async message => {
    v.calls.push(message);
    return {readonly:true, revision:0, targets:[], groups:[], phones:[]};
  };
  v.panel.openDialog({kind:"route", id:source.entity_id});
  await tick();
  const drill = v.root.querySelector(".exercise");
  drill.querySelector(".exercise-controls button").click();
  assert.ok(drill.querySelector(".exercise-branches"));
  const changed = structuredClone(model);
  changed.automation.settings.revision++;
  v.transport.callbacks.at(-1)(changed);
  assert.ok(!drill.querySelector(".exercise-branches"));
  assert.match(drill.textContent, /Paused/);
  assert.equal(v.root.querySelector(".route-sections .phone-route-active"), null);
  assert.equal(v.calls.length,1);
  v.panel.remove();
});

test("maintenance readback can only unlock an uncertain save after an authoritative result", async () => {
  const v = setup(), model = normal(), identity = "a".repeat(64);
  model.sources[0].reminder_identity = identity;
  v.transport.callbacks.at(-1)(model);
  let rejectSave, current = {...model,care_error:true,care_log:[]};
  v.panel._hass.callWS = message => {
    v.calls.push(message);
    if (message.type === "alarmmesh/current") return Promise.resolve(current);
    return new Promise((resolve,reject) => { rejectSave=reject; });
  };
  v.panel.openDialog({kind:"care", id:source.entity_id});
  const form = v.root.querySelector("dialog form"), save = form.querySelector('[type="submit"]'), check = form.querySelector('button[type="button"]');
  form.querySelector("option").selected = true;
  form.querySelector('input[type="date"]').value = "2026-11-19";
  form.querySelectorAll("input")[1].value = "";
  form.dispatchEvent(new Event("submit",{cancelable:true}));
  check.click(); await tick();
  assert.equal(v.calls.filter(c=>c.type==="alarmmesh/current").length,0);
  assert.equal(save.disabled,true);
  rejectSave(Error("lost reply")); await tick();
  check.click(); await tick();
  assert.equal(save.disabled,true);
  current = {...current,care_error:false};
  check.click(); await tick();
  assert.equal(save.disabled,false);
  assert.equal(v.calls.filter(c=>c.type==="alarmmesh/care").length,1);
  v.panel.remove();
});


test("old incident link shows its own cleared history before another active incident", () => {
  const v = setup("nl"), model = normal();
  const time = "2026-11-19T00:00:00Z";
  model.result.smoke = model.sources[0].status = "SMOKE_REPORTED";
  model.activity = {source_incidents:{[source.entity_id]:"new"},events:[
    {category:"alarm",kind:"incident_clear",result:"NO_SMOKE_REPORTED",correlation:"old",observed_at:time},
    {category:"alarm",kind:"incident_origin",result:"SMOKE_REPORTED",correlation:"old",source:"old-source",observed_at:time}
  ]};
  v.panel.linkedIncident = "old";
  v.panel.page = "incidents";
  v.transport.callbacks.at(-1)(model);
  const content = v.root.querySelector("main").textContent;
  assert.ok(content.includes("Detector A"));
  assert.ok(content.indexOf("Detector A") > content.indexOf("vrijgegeven"));
  assert.ok(content.includes("Eerst vastgelegd"));
  assert.equal(v.panel.linkedIncident, "old");
  assert.deepEqual(v.calls, []);
  v.panel.remove();
});

test("opening a live phone alert shows its reporting detector and group stop directly", async () => {
  const {panel, root, transport, calls} = setup("nl"), data = guidedGroupData();
  const [origin, follower] = data.sources, group = data.groups[0];
  origin.name = "Landing"; origin.area_name = "Slaapkamer boven";
  origin.status = data.result.smoke = "SMOKE_REPORTED"; follower.name = "Hall";
  const id = "live-alert";
  data.automation = {...data.automation, episodes: [{
    group_id:"notifications", id, phase:"start", origins:[origin.entity_id], started:"2026-11-21T20:34:30Z"
  }]};
  data.incident = {active_sources:[origin.entity_id], targets:[]};
  data.activity = {events:[{category:"alarm", kind:"source", source:follower.entity_id,
    result:"NO_SMOKE_REPORTED", correlation:id, observed_at:"2026-11-21T20:34:32Z"}]};
  group.linking.enabled = true;
  group.group_stop_choices = [{source:follower.entity_id, start_id:"hall-start"}];
  data.groups.push({...group, id:"elsewhere", name:"Andere groep", origins:["binary_sensor.elsewhere"]});
  panel.linkedIncident = id; panel.page = "incidents";
  transport.callbacks.at(-1)(data);
  assert.match(root.querySelector(".phone-incident").textContent, /Landing.*Slaapkamer boven/);
  assert.doesNotMatch(root.querySelector(".phone-incident-history").textContent, /rookmelding is vrijgegeven/);
  assert.equal(root.querySelectorAll(".group-stop-action").length, 1);
  assert.match(root.querySelector(".group-stop").textContent, /Hall/);
  assert.equal(calls.length, 0);
  root.querySelector(".group-stop-action").click(); await tick();
  assert.deepEqual(calls, [{type:"alarmmesh/group_stop", group_id:group.id, revision:data.revision, start_ids:["hall-start"]}]);
  data.automation.episodes[0].phase = "recovery";
  transport.callbacks.at(-1)(data);
  assert.equal(root.querySelector(".group-stop-action"), null);
  panel.linkedIncident = "expired"; transport.callbacks.at(-1)(data);
  assert.equal(root.querySelector(".group-stop-action"), null);
  transport.event("disconnected");
  assert.equal(root.querySelector(".phone-incident"), null);
  panel.remove();
});

test("house tabs, detector rooms, group phones, maintenance and settings are reachable in both languages", () => {
  for (const language of ["nl", "en"]) {
    const { panel, root, calls } = setup(language);
    assert.deepEqual([...root.querySelectorAll(".house-tabs button")].map(b => b.dataset.page),
      ["overview", "devices", "groups", "activity"]);
    assert.equal(root.querySelector(".home-title h1").textContent, language === "nl" ? "Woning" : "Home");
    assert.equal(root.querySelector(".house-diagram"), null);
    root.querySelector('.browse-detectors').click();
    root.querySelector('.detector-views [data-page="rooms"]').click();
    assert.equal(root.querySelector("main h1").textContent, panel.t.rooms);
    assert.equal(root.querySelector('nav [aria-current="location"]').dataset.page, "devices");
    root.querySelector('nav [data-page="overview"]').click();
    root.querySelector('[data-task="phones"]').click();
    assert.equal(panel.page, "phones");
    assert.equal(root.querySelector("main h1").textContent, language === "nl" ? "Telefoons" : "Phones");
    assert.equal(root.querySelector('nav [aria-current="location"]').dataset.page, "groups");
    assert.equal(root.querySelector(".back-link"), null);
    root.querySelector('.detector-views [data-page="groups"]').click();
    assert.equal(panel.page, "groups");
    root.querySelector('.detector-views [data-page="phones"]').click();
    assert.equal(panel.page, "phones");
    root.querySelector('nav [data-page="overview"]').click();
    root.querySelector('[data-task="maintenance"]').click();
    assert.equal(panel.page, "maintenance");
    root.querySelector('.house-settings').click();
    assert.equal(panel.page, "settings");
    root.querySelector('nav [data-page="activity"]').click();
    assert.equal(panel.page, "activity");
    assert.deepEqual(calls, []);
    panel.remove();
  }
});

test("daily routes keep the live incident separate from practice and archived links", () => {
  const { panel, root, transport, calls } = setup();
  root.querySelector('[data-task="drill"]').click();
  assert.deepEqual([panel.detail.kind, panel.detail.id], ["route", normal().sources[0].entity_id]);
  panel.closeDialog();
  const snapshot = normal();
  snapshot.result.smoke = snapshot.sources[0].status = "SMOKE_REPORTED";
  transport.callbacks.at(-1)(snapshot);
  assert.equal(root.querySelector('[data-task="drill"]'), null);
  assert.ok(root.querySelector(".hero .incident-link"));
  panel.go("groups");
  assert.ok(root.querySelector(".page-smoke").textContent.includes(snapshot.sources[0].name));
  panel.linkedIncident = "previous";
  root.querySelector(".page-smoke button").click();
  assert.equal(panel.page, "incidents"); assert.equal(panel.linkedIncident, null);
  panel.go("settings");
  transport.event("disconnected");
  assert.ok(!root.querySelector(".page-smoke"));
  assert.deepEqual(calls, [{type:"alarmmesh/route", source:source.entity_id}]);
  panel.remove();
});

test("settings follow setup order and open filters survive a live update", () => {
  const { panel, root, transport } = setup();
  const snapshot = phoneData();
  transport.callbacks.at(-1)(snapshot); panel.go("settings");
  assert.equal(root.querySelector(".settings-task").dataset.setting, "phones");
  panel.go("devices");
  root.querySelector(".more-filters").open = true;
  transport.callbacks.at(-1)(snapshot);
  assert.equal(root.querySelector(".more-filters").open, true);
  snapshot.sources = []; snapshot.usable = 0;
  transport.callbacks.at(-1)(snapshot); panel.go("settings");
  assert.equal(root.querySelector(".settings-task").dataset.setting, "detectors");
  panel.remove();
});

test("detector search finds a room and can reset an empty result in place", () => {
  const { panel, root, transport, calls } = setup("nl");
  const d = normal();
  d.sources[0].area_name = "Bovenverdieping";
  transport.callbacks.at(-1)(d); panel.go("devices");
  const search = root.querySelector('[name="device-name"]');
  search.value = "  BOVEN  "; search.dispatchEvent(new Event("input"));
  assert.equal(root.querySelectorAll(".filtered-devices .source").length, 1);
  search.value = "kelder"; search.dispatchEvent(new Event("input"));
  assert.ok(root.querySelector(".filtered-devices .notice"));
  assert.equal(root.querySelector(".filter-summary .reset-filters").hidden, false);
  root.querySelector(".filter-summary .reset-filters").click();
  assert.equal(root.querySelector(".filter-summary .reset-filters").hidden, true);
  assert.equal(root.querySelector('[name="device-name"]').value, "");
  assert.equal(root.querySelectorAll(".filtered-devices .source").length, 1);
  assert.deepEqual(calls, []); panel.remove();
});

test("smoke in the open editor has one direct link to the current incident", () => {
  const {panel, root, transport} = setup();
  panel.linkedIncident = "earlier";
  panel.openDialog({kind:"edit",group:null});
  const d=normal(); d.result.smoke="SMOKE_REPORTED"; d.sources[0].status="SMOKE_REPORTED";
  transport.callbacks.at(-1)(d);
  const buttons=root.querySelectorAll("dialog .recovery-smoke button");
  assert.equal(buttons.length,1);
  buttons[0].click();
  assert.equal(panel.page,"incidents"); assert.equal(panel.linkedIncident,null);
  panel.remove();
});

test("lost group reply checks the stored group against edits during readback", async () => {
  const {panel,root,calls,transport}=setup();
  const d=normal(), g={id:"4".repeat(32),name:"Before",members:[source.entity_id],unselected:[],linking:{enabled:false,bindings:[]}};
  d.groups=[g];transport.callbacks.at(-1)(d);panel.openDialog({kind:"edit",group:g});
  let resolveRead;
  panel._hass.callWS=m=>{calls.push(m.type);if(m.type==="alarmmesh/group")return Promise.reject({code:"connection_lost"});return new Promise(r=>{resolveRead=r;});};
  const name=root.querySelector("#group-name");name.value="First";
  root.querySelector("form").dispatchEvent(new Event("submit",{cancelable:true}));root.querySelector(".save-reviewed-group").click(); await tick();
  const check=root.querySelector(".check-group-save");
  assert.ok(check);check.click();name.value="Later";name.dispatchEvent(new Event("input",{bubbles:true}));
  resolveRead({...d,revision:1,groups:[{...g,name:"First"}]});await tick();
  assert.equal(name.value,"Later");assert.equal(root.querySelector(".group-readback p").textContent,panel.t.groupSaveDifferent);
  assert.deepEqual(calls,["alarmmesh/group","alarmmesh/current"]);panel.remove();
});

test("opening a recovered draft during smoke retains the incident action", () => {
  const {panel,root,transport}=setup(), model=normal();
  model.result.smoke=model.sources[0].status="SMOKE_REPORTED";
  transport.callbacks.at(-1)(model);
  panel.openDialog({kind:"edit",group:null,pendingDraft:{signature:panel.draftSignature()}});
  assert.ok(root.querySelector("dialog .recovery-smoke button")); panel.remove();
});

test("a new care note edited during readback can be saved separately with a fresh id", async () => {
  const {panel,root,transport,calls}=setup(), model=normal();
  model.sources[0].reminder_identity="a".repeat(64); transport.callbacks.at(-1)(model);
  let finish, first;
  panel._hass.callWS=message=>{
    calls.push(message);
    if(message.type==="alarmmesh/current")return new Promise(resolve=>{finish=resolve;});
    if(!first){first=message.record;return Promise.reject(Error("reply lost"));}
    return Promise.resolve({});
  };
  panel.openDialog({kind:"care",id:source.entity_id});
  const form=root.querySelector("dialog form"), save=form.querySelector("[type=submit]"), note=form.querySelectorAll("input")[1];
  form.querySelector("option").selected=true;form.querySelector("[type=date]").value="2026-11-19";note.value="First";
  form.dispatchEvent(new Event("submit",{cancelable:true}));await tick();
  form.querySelector("[type=button]").click();note.value="Later";
  finish({...model,care_log:[first]});await tick();
  assert.equal(save.disabled,false);assert.equal(note.value,"Later");
  form.dispatchEvent(new Event("submit",{cancelable:true}));await tick();
  assert.equal(calls.length,3);assert.notEqual(calls[2].record.id,first.id);assert.equal(calls[2].record.note,"Later");
  panel.remove();
});

function openTrace(root) {
  const box = root.querySelector(".sounder-history");
  box.open = true;
  box.dispatchEvent(new Event("toggle"));
  return box;
}

for (const language of ["nl", "en"]) {
  test(`logbook pages 100 combined events and searches all retained entries (${language})`, () => {
    const {panel, root, calls, transport} = setup(language), data = normal();
    const time = i => new Date(Date.UTC(2026, 11, 12, 12, -i)).toISOString();
    data.activity = {events:Array.from({length:1000}, (_, i) => ({
      id:String(i), kind:"source", category:"alarm", result:"NO_SMOKE_REPORTED",
      source:source.entity_id, groups:[], observed_at:time(i), target:i === 999 ? "needle" : ""
    }))};
    data.water_leak = {sources:[{key:"sink", name:"Sink", state:"off"}], incidents:[
      {id:"water-1", source:"sink", name:"Sink", status:"cleared", started:time(-1), ended:time(-2), phones:{}}
    ]};
    transport.callbacks.at(-1)(data);
    panel.go("activity");
    const rows = () => [...root.querySelectorAll(".activity-row")];
    const controls = () => [...root.querySelectorAll(".activity-pager-newer button, .activity-pager button")];
    const count = () => root.querySelector(".collection-count").textContent;
    assert.equal(rows().length, 100);
    assert.equal(rows()[0].dataset.hazard, "water");
    assert.equal(rows().at(-1).querySelector("time").dateTime, time(97));
    assert.match(count(), /1–100 .*1002/);
    assert.equal(controls().length, 1);
    assert.equal(controls()[0].textContent, language === "nl" ? "Oudere gebeurtenissen" : "Older events");
    assert.equal(root.querySelector(".trace-events"), null);
    controls()[0].click();
    assert.equal(rows()[0].querySelector("time").dateTime, time(98));
    assert.equal(rows().length, 100);
    const refreshed = structuredClone(data);
    refreshed.activity.events.unshift({...refreshed.activity.events[0],id:"latest",observed_at:time(-3)});
    refreshed.activity.events.splice(999, 1);
    transport.callbacks.at(-1)(refreshed);
    assert.match(count(), /101–200 /);
    assert.equal(rows()[0].querySelector("time").dateTime, time(97));
    controls()[0].click();
    assert.match(count(), /1–100 /);
    assert.equal(rows()[0].querySelector("time").dateTime, time(-3));
    controls()[0].click();
    const search = root.querySelector('[name="activity-q"]');
    search.value = "needle"; search.dispatchEvent(new Event("input"));
    assert.equal(rows().length, 1);
    assert.equal(rows()[0].querySelector("time").dateTime, time(999));
    assert.equal(controls().length, 0);
    search.value = ""; search.dispatchEvent(new Event("input"));
    assert.match(count(), /1–100 /);
    assert.equal(panel.data.activity.events.length, 1000);
    assert.deepEqual(calls, []);
    panel.remove();
  });
}

test("sounder trace is lazy and pages independently while counting starts across pages", () => {
  const {panel, root, transport, calls} = setup(), data = normal();
  data.activity = {events:Array.from({length:101}, (_, i) => ({
    id:String(i), category:"alarm", source:source.entity_id, groups:[],
    kind:"sounder_command", result:"start_requested", observed_at:new Date(2026,10,20,10,100-i).toISOString()
  }))};
  transport.callbacks.at(-1)(data); panel.go("activity");
  assert.equal(root.querySelector(".trace-events"), null);
  const box = openTrace(root);
  assert.match(box.textContent, /Start requests 101/);
  assert.equal(box.querySelectorAll(".trace-events li").length, 100);
  box.querySelector(".trace-pager button").click();
  assert.equal(box.querySelectorAll(".trace-events li").length, 1);
  assert.equal(root.querySelectorAll(".activity-row").length, 100);
  transport.callbacks.at(-1)({...data,revision:1});
  assert.equal(root.querySelectorAll(".trace-events li").length, 1);
  const since = root.querySelector(".sounder-history input");
  since.value = "2026-11-20T10:01"; since.dispatchEvent(new Event("change"));
  assert.equal(root.querySelectorAll(".trace-events li").length, 100);
  assert.equal(root.querySelector(".trace-pager button"), null);
  assert.equal(root.querySelector(".trace-pager-newer button"), null);
  assert.match(root.querySelector(".trace-counts").textContent, /Start requests 100/);
  assert.deepEqual(calls, []);
  panel.remove();
});

test("smoke history counts HA dispatches and distinguishes a startup observation", () => {
  const v = setup('nl'), d = evidenceData();
  const events = [
    ['source','SMOKE_REPORTED'], ['sounder_command','start_requested'], ['sounder','sent'],
    ['startup_smoke','SMOKE_REPORTED'], ['sounder_command','start_requested'], ['sounder_command','stop_requested']
  ].map(([kind,result], i) => ({id:String(i), category:'alarm', kind, result, source:source.entity_id,
    groups:[], origins:kind==='sounder_command'?[source.entity_id]:[], observed_at:new Date(2026,10,20,10,i).toISOString()}));
  d.activity={events:events.reverse(), incomplete:true};
  v.transport.callbacks.at(-1)(d); v.panel.go('activity');
  const box=openTrace(v.root);
  assert.match(box.textContent,/Startopdrachten 2/);
  assert.match(box.textContent,/al rook bij het opstarten/);
  assert.equal(box.querySelectorAll('time[datetime]').length,5);
  const since=box.querySelector('input'); since.value='2026-11-20T10:03'; since.dispatchEvent(new Event('change'));
  assert.match(box.textContent,/Startopdrachten 1/);
  v.panel.go('incidents'); assert.match(openTrace(v.root).textContent,/Startopdrachten 1/);
  assert.equal(v.calls.length,0); v.panel.remove();
});

for (const lang of ['nl', 'en']) {
  test(`Heiman feedback has its own time, reason and associated start (${lang})`, () => {
    const v = setup(lang), d = evidenceData();
    const start = '2026-11-21T11:39:59.222Z';
    const expiry = '2026-11-21T11:40:01.223Z';
    const report = '2026-11-21T11:40:01.418Z';
    const otherStart = '2026-11-21T11:39:59.345Z';
    const event = (kind, result, observed_at, correlation, detector) => ({
      category: 'alarm', kind, result, observed_at, correlation, source: detector,
      id: result + detector, target: 'select.' + detector.split('.').pop(), groups: []
    });
    d.activity = {incomplete: false, events: [
      event('sounder_feedback', 'feedback_window_expired', expiry, 'first', source.entity_id),
      event('sounder_feedback', 'feedback_late_matched', report, 'first', source.entity_id),
      event('sounder_feedback', 'feedback_context_missing', expiry, 'second', 'binary_sensor.other'),
      event('sounder_command', 'start_requested', otherStart, 'second', 'binary_sensor.other'),
      event('sounder_command', 'start_requested', start, 'first', source.entity_id)
    ]};
    v.transport.callbacks.at(-1)(d); v.panel.go('activity');
    const box = openTrace(v.root);
    const rows = [...box.querySelectorAll('.trace-events li')];
    assert.deepEqual(rows.map(row => row.querySelector('time').getAttribute('datetime')),
      [report, expiry, expiry, otherStart, start]);
    assert.match(rows[0].textContent, lang === 'nl' ? /wachttijd was voorbij/ : /after the deadline/);
    assert.match(rows[2].textContent, lang === 'nl' ? /geen overeenkomend opdrachtkenmerk/ : /no matching request identifier/);
    assert.match(rows[0].querySelector('small').textContent, /222/);
    assert.match(rows[2].querySelector('small').textContent, /345/);
    assert.equal(box.querySelectorAll('.trace-counts li').length, 2);
    assert.ok([...box.querySelectorAll('.trace-counts li')].every(row => row.textContent.endsWith(' 1')));
    assert.equal(v.calls.length, 0);
    v.panel.remove();
  });
}

test("CO-only overview and phone link open the same local CO incident without smoke controls", () => {
  const {panel, transport, root, calls} = setup("nl");
  const data = normal();
  data.sources = [];
  const row = {id:"co-simulated", source:"registry-key", name:"SIM E12", area:"Garage",
    status:"active", started:"2026-11-28T15:00:00Z", ended:null, phones:{mobile_app_example:"accepted"}};
  data.carbon_monoxide = {sources:[{key:row.source, name:row.name, area:row.area, state:"unavailable"}], incidents:[row]};
  transport.callbacks.at(-1)(data);
  assert.match(root.querySelector(".co-status").textContent, /CO-status onbeschikbaar/);
  root.querySelector(".co-status button").click();
  assert.equal(panel.linkedIncident, row.id);
  assert.match(root.querySelector("main h1").textContent, /Koolmonoxide.*SIM E12/);
  assert.match(root.querySelector(".co-incident").textContent, /Garage/);
  assert.equal(root.querySelector(".group-stop"), null);
  row.status="cleared"; row.ended="2026-11-28T15:05:00Z";
  transport.callbacks.at(-1)(data);
  assert.match(root.querySelector(".co-incident").textContent, /vrijgegeven/);
  panel.linkedIncident="co-removed"; panel.go("incidents");
  assert.ok(root.querySelector("main").textContent.includes(panel.t.coMissing));
  assert.deepEqual(calls, []); panel.remove();
});

test("one detector list filters a combination detector and keeps both live alarms visible", () => {
  const {panel, root, transport, calls} = setup("nl");
  const data = normal();
  data.sources[0].device_id = "combo";
  data.sources[0].status = data.result.smoke = "SMOKE_REPORTED";
  data.carbon_monoxide = {
    sources: [{key:"co", device_id:"combo", name:"Gasalarm", area:"Garage", area_id:"garage", state:"on"},
              {key:"other", device_id:"separate", name:"Heiman", area:"Hal", area_id:"hall", state:"off"}],
    incidents: [{id:"co-first", source:"co", status:"active", name:"Gasalarm", area:"Garage", phones:{}}]
  };
  const push = () => transport.callbacks.at(-1)(data);
  push();
  panel.go("devices");
  const list = () => root.querySelector(".filtered-devices");
  const select = kind => {
    const field = root.querySelector('[name="device-kind"]');
    [...field.options].find(option => option.value === kind).selected = true;
    field.dispatchEvent(new Event("change"));
  };
  assert.equal(list().querySelectorAll(".source-entry").length, 2);
  assert.equal(list().querySelector(".source-entry").querySelectorAll(".co-reading").length, 1);
  select("smoke");
  assert.equal(list().querySelectorAll(".co-reading").length, 0);
  assert.ok(root.querySelector(".co-status button"));
  select("co");
  assert.equal(list().querySelectorAll(".source").length, 0);
  assert.equal(list().querySelectorAll(".co-reading").length, 2);
  assert.ok(root.querySelector(".page-smoke"));
  data.sources[0].status = data.result.smoke = "NO_SMOKE_REPORTED";
  push();
  assert.equal(panel.deviceFilters.kind, "co");
  assert.equal(root.querySelector(".page-smoke"), null);
  list().querySelector(".co-reading button").click();
  assert.equal(panel.linkedIncident, "co-first");
  panel.go("rooms");
  const room = [...root.querySelectorAll(".room-card")].find(card => card.textContent.includes("Hal"));
  assert.match(room.textContent, /Geen CO gemeld/);
  room.click();
  assert.match(root.querySelector("dialog .co-reading").textContent, /Heiman/);
  assert.deepEqual(calls, []);
  panel.remove();
});

test("practice connects only eligible destinations, deduplicates floors and keeps phones outside the house", async () => {
  const {panel, root, transport, calls} = setup("nl"), data = normal();
  const a = data.sources[0], b = {...source, entity_id:"binary_sensor.sim_upper", name:"Overloop"},
        c = {...source, entity_id:"binary_sensor.sim_out", name:"Atelier"};
  a.floor = {id:"ground",name:"Gelijkvloers",level:0};
  b.floor = {id:"upper",name:"Eerste",level:1};
  data.sources.push(b,c);
  transport.callbacks.at(-1)(data);
  panel._hass.callWS = async m => {
    calls.push(m);
    return {readonly:true,revision:0,groups:[],
      targets:[{target:"select.b",source:b.entity_id,eligible:true,via:[{group:"g",safe_stop:true,reason:"preview_eligible"}]}],
      phones:[{target:"mobile_app_sim",name:"Gezin",eligible:m.source===a.entity_id,selected:true,reason:"preview_eligible"},
        {target:"unused",name:"Uitgeschakeld",eligible:false,selected:false,reason:"disabled"}]};
  };
  panel.openDialog({kind:"route",id:a.entity_id}); await tick();
  const map = () => root.querySelector(".exercise alarmmesh-floor-routes");
  assert.equal(map().querySelectorAll(".route-card").length,1);
  assert.equal(root.querySelector(".exercise .floor-route-map h3").textContent,"Oefenroute");
  root.querySelector(".exercise-controls button").click();
  assert.deepEqual([...map().querySelectorAll("h4")].map(n => n.textContent),["Gelijkvloers","Eerste","Telefoons"]);
  assert.equal(map().links.length,2);
  const extra = [...root.querySelectorAll(".exercise details:last-child button")].find(n=>n.textContent.includes("Atelier"));
  extra.click(); await tick();
  assert.equal(map().querySelectorAll(".route-origin").length,2);
  assert.equal(map().links.length,3);
  assert.equal([...map().querySelectorAll("strong")].filter(n=>n.textContent==="Overloop").length,1);
  assert.match(map().textContent,/Verdieping onbekend/);
  assert.doesNotMatch(map().textContent,/Uitgeschakeld/);
  assert.ok(calls.every(m=>m.type==="alarmmesh/route"));
  panel.remove();
});

for (const lang of ["en","nl"]) {
  test("silent practice names skipped receivers before play and keeps eligible arrows separate · "+lang, async () => {
    const {panel,root,transport,calls} = setup(lang), d = normal();
    const a = d.sources[0];
    for (const [name,status] of [["Hall","UNREACHABLE"],["Attic","UNKNOWN"],["Shed","MISSING"],["Office","NO_SMOKE_REPORTED"],["Garage","NO_SMOKE_REPORTED"]])
      d.sources.push({...source,entity_id:"binary_sensor."+name.toLowerCase(),name,status});
    transport.callbacks.at(-1)(d);
    panel._hass.callWS = async msg => {
      calls.push(msg);
      return {readonly:true,revision:0,groups:[],phones:[],targets:d.sources.slice(1).map(s=>({
        source:s.entity_id,target:"siren."+s.name,eligible:s.name==="Office",
        via:["one","two"].map(group=>({group,safe_stop:false,eligible:s.name==="Office",
          reason:s.name==="Office"?"preview_eligible":s.name==="Garage"?"disabled":"preview_source_not_clear"}))
      }))};
    };
    panel.openDialog({kind:"drill"});
    assert.equal(root.querySelectorAll(".exercise-choices .practice-warning").length,3);
    root.querySelector(".exercise-choices button").click();await tick();
    const map=()=>root.querySelector(".exercise alarmmesh-floor-routes");
    for (const step of [0,1]) {
      if(step)root.querySelector(".exercise-controls button").click();
      assert.equal(map().querySelectorAll(".route-warning").length,3);
      assert.match(map().textContent,lang==="en"?/HallDetector unavailable.*Start request would be skipped/:/HallMelder onbereikbaar.*Geen startopdracht/);
      assert.match(map().textContent,lang==="en"?/AtticStatus unknown/:/AtticStatus onbekend/);
      assert.match(map().textContent,lang==="en"?/ShedDetector missing/:/ShedMelder ontbreekt/);
      assert.doesNotMatch(map().textContent,/Garage/);
      assert.equal(map().links.length,step);
    }
    assert.match(map().links[0].to.textContent,/Office/);
    assert.equal(root.querySelector(".exercise-blocked").hasAttribute("open"),false);
    assert.ok(calls.every(m=>m.type==="alarmmesh/route"));
    panel.remove();
  });

  test("heat practice distinguishes missing receiver and offline origin · "+lang, () => {
    const {panel,root,transport,calls}=setup(lang), d=normal();
    d.heat={sources:[{key:"heat1",name:"Laundry",state:"unavailable"}],incidents:[],configured_phones:[]};
    d.hazard_groups=[{kind:"heat",members:["heat1"],sirens:[{source:"binary_sensor.lost",target:"siren.lost"}]}];
    transport.callbacks.at(-1)(d);
    panel.openDialog({kind:"coDrill",hazard:"heat",id:"heat1"});
    const map=root.querySelector("dialog alarmmesh-floor-routes");
    assert.equal(map.querySelectorAll(".route-warning").length,2);
    assert.equal(map.links.length,0);
    assert.match(map.textContent,/binary_sensor.lost/);
    assert.deepEqual(calls,[]);panel.remove();
  });

  test("only matched feedback confirms its own start and survives a stop · "+lang, () => {
    const {panel,root,transport,calls}=setup(lang), d=phoneData(), a=d.sources[0];
    const b={...source,entity_id:"binary_sensor.b",name:"Hall"};
    d.sources.push(b);
    const time="2026-11-28T15:00:00Z";
    const base={category:"alarm",observed_at:time,groups:[],source:b.entity_id,target:"siren.hall",correlation:"request",route_cycle:"cycle"};
    const start={...base,kind:"sounder_command",result:"start_requested",origins:[a.entity_id]};
    const origin={...base,kind:"incident_origin",source:a.entity_id,correlation:"event",result:"SMOKE_REPORTED"};
    const sent={...base,kind:"sounder",result:"sent",route_cycle:undefined};
    const matched={...base,kind:"sounder_feedback",result:"feedback_linked"};
    d.activity={events:[start,origin]};
    const show=(...events)=>{
      d.activity.events=[...events,start,origin];transport.callbacks.at(-1)(d);
      panel.linkedIncident="event";panel.go("incidents");
      return root.querySelector(".route-evidence");
    };
    assert.equal(show().dataset.state,"unconfirmed");
    for (const change of [{correlation:"other"},{source:"other"},{target:"other"},{route_cycle:"previous"},
      {result:"feedback_context_missing"},{result:"feedback_late_unmatched"},{result:"feedback_window_expired"}]) {
      const card=show({...matched,...change},sent);
      assert.equal(card.dataset.state,"unconfirmed");
      assert.match(card.textContent,lang==="en"?/Start request sent.*Activation unconfirmed/:/Startopdracht verstuurd.*Activering niet bevestigd/);
    }
    assert.equal(show({...sent,result:"failed"}).dataset.state,"unconfirmed");
    assert.equal(show({...sent,result:"sent_no_auto_stop"}).dataset.state,"unconfirmed");
    assert.match(show({...matched,result:"feedback_late_matched"},sent).textContent,lang==="en"?/confirmed late/:/later bevestigd/);
    const card=show({...start,result:"stop_requested"},matched,sent);
    assert.equal(card.dataset.state,"confirmed");
    assert.match(card.textContent,lang==="en"?/Activation confirmed.*stop/:/Activering bevestigd.*stop/);
    assert.match(root.querySelector("main").textContent,lang==="en"?/confirmed by feedback/:/bevestigd via de terugmelding/);
    assert.deepEqual(calls,[]);panel.remove();
  });
}

test("live and archived smoke maps follow recorded requests, even with a newer alarm at the same detector", () => {
  const {panel,root,transport,calls} = setup(), data = phoneData(), a = data.sources[0];
  const b={...source,entity_id:"binary_sensor.sim_b",name:"Bedroom",floor:{id:"one",name:"Upper floor",level:1}};
  data.sources.push(b);
  data.result.smoke = a.status = "SMOKE_REPORTED";
  const time="2026-11-28T15:00:00Z", base={category:"alarm",observed_at:time,groups:[]};
  const origin = (id,cycle)=>({...base,kind:"incident_origin",source:a.entity_id,correlation:id,route_cycle:cycle,result:"SMOKE_REPORTED"});
  const start = (id,cycle)=>({...base,kind:"sounder_command",correlation:id,route_cycle:cycle,result:"start_requested",source:b.entity_id,origins:[a.entity_id]});
  const phone="mobile_app_sim";
  data.activity={events:[
    origin("current","new"), start("new-command","new"),
    {...base,kind:"notification",result:"accepted",target:phone,origins:[a.entity_id],correlation:"previous"},
    origin("previous","old"),start("old-command","old")]};
  const rec={kind:"notification",target:"mobile_app_current",phase:"start",status:"accepted",seen:[a.entity_id]};
  data.automation.episodes=[{id:"current",group_id:"notifications",phase:"start",origins:[a.entity_id],started:time,receipts:{a:rec}}];
  transport.callbacks.at(-1)(data);
  panel.go("incidents");
  const map=()=>root.querySelector("alarmmesh-floor-routes");
  assert.equal(map().links.length,2);
  assert.match(map().textContent,/Bedroom/);
  panel.linkedIncident="previous"; panel.go("incidents");
  assert.equal(map().links.length,2);
  assert.doesNotMatch(map().textContent,/current/i);
  data.activity.events=data.activity.events.filter(e=>e.route_cycle!=="old" || e.kind==="incident_origin");
  transport.callbacks.at(-1)(data);
  assert.equal(map().links.length,1);
  assert.doesNotMatch(map().textContent,/Bedroom/);
  assert.deepEqual(calls,[]); panel.remove();
});

test("CO practice opens from its detector choice, and simultaneous real CO and smoke show distinct routes", () => {
  const {panel,root,transport,calls}=setup("nl"), data=normal();
  const src={key:"sim-co",name:"Ketel",area:"Garage",state:"off",floor:{id:"ground",name:"Beneden",level:0}};
  data.carbon_monoxide={sources:[src],incidents:[],configured_phones:["mobile_app_co"]};
  transport.callbacks.at(-1)(data);
  panel.openDialog({kind:"drill"});
  [...root.querySelectorAll(".exercise-choices button")].find(n=>n.textContent.includes("Ketel")).click();
  assert.match(root.querySelector("dialog .floor-route-map").textContent,/Oefening met CO/);
  src.state="on";
  data.result.smoke=data.sources[0].status="SMOKE_REPORTED";
  data.carbon_monoxide.incidents=[{id:"co-sim",source:src.key,name:src.name,area:src.area,status:"active",started:"2026-11-28T15:00:00Z",phones:{mobile_app_co:"failed"}}];
  transport.callbacks.at(-1)(data);
  assert.equal(panel.page,"incidents");
  assert.equal(root.querySelector("dialog"),null);
  const [co,smoke]=root.querySelectorAll("alarmmesh-floor-routes");
  assert.match(co.textContent,/Ketel.*Telefoonmelding aanvragen mislukt/);
  assert.equal(co.links.length,1);
  assert.match(smoke.textContent,/Detector A/);
  assert.equal(smoke.links.length,0);
  assert.deepEqual(calls,[]); panel.remove();
});

test("live sound routes work with phone notifications disabled", () => {
  const {panel,root,transport,calls}=setup(), data=normal(), a=data.sources[0];
  const b={...source,entity_id:"binary_sensor.sim_far",name:"Distant detector"};
  data.sources.push(b); data.result.smoke=a.status="SMOKE_REPORTED";
  data.incident={active_sources:[a.entity_id],route_cycle:"now",targets:[]};
  data.activity={events:[{category:"alarm",observed_at:"2026-11-28T15:00:00Z",kind:"sounder_command",result:"start_requested",route_cycle:"now",correlation:"cmd",source:b.entity_id,origins:[a.entity_id]}]};
  transport.callbacks.at(-1)(data); panel.go("incidents");
  assert.equal(root.querySelector("alarmmesh-floor-routes").links.length,1);
  assert.match(root.querySelector(".floor-route-map").textContent,/Distant detector/);
  assert.deepEqual(calls,[]); panel.remove();
});

test("CO by itself takes precedence over a smoke drill without sending any practice output", async () => {
  const {panel,root,transport,calls}=setup(), data=normal();
  const co={key:"sim-co",name:"Boiler",state:"off"};
  data.carbon_monoxide={sources:[co],incidents:[]};
  transport.callbacks.at(-1)(data);
  panel.openDialog({kind:"drill"});
  co.state="on";
  data.carbon_monoxide.incidents=[{id:"co-only",source:co.key,name:co.name,status:"active",started:"2026-11-28T15:00:00Z",phones:{}}];
  transport.callbacks.at(-1)(data); await tick();
  assert.equal(panel.page,"incidents");
  assert.equal(root.querySelector("dialog"),null);
  assert.match(root.querySelector(".floor-route-map").textContent,/CO reported/);
  assert.deepEqual(calls,[]); panel.remove();
});

for (const hazard of ["smoke", "co", "water", "heat", "gas", "manual", "level"]) {
  test("local report via the " + hazard + " detector keeps preview private and reconciles a lost reply", async () => {
    const { panel, root, transport } = setup("nl");
    const data = normal();
    if (hazard !== "smoke") {
      data.sources = [];
      data[{co:"carbon_monoxide",water:"water_leak"}[hazard] || hazard] = {sources:[{key:"private-co-id",name:"Private room",area:null,state:"off"}],incidents:[]};
    }
    transport.callbacks.at(-1)(data);
    const features = hazard === "smoke" ? ["smoke_alarm", "linked_stop"] : [hazard + "_alarm", hazard + "_clear"];
    const profile = {format:1, hazard, model:"unknown", provider:"mqtt", alarmmesh_version:"0.1.3-beta.5", evidence:"user_report"};
    const rows = [], calls = [];
    let lose = true;
    panel._hass.callWS = async req => {
      calls.push(req);
      assert.equal(req.type, "alarmmesh/device_report");
      assert.equal(req.kind, hazard);
      if (req.operation === "save") {
        const {feature,result,reading,test_setting} = req;
        rows.push({id:req.report_id,created:"2026-11-29T12:00:00Z",share:{...profile,feature,result,reading,test_setting}});
        if (lose) { lose = false; throw new Error("dropped reply"); }
      }
      if (req.operation === "delete") rows.splice(0);
      return {features, profile, identity:"b".repeat(64), context:"e".repeat(64), reports:[...rows]};
    };
    const find = text => [...root.querySelectorAll("button")].find(b=>b.textContent===text);
    panel.go("devices");
    root.querySelector(hazard === "smoke" ? ".source" : ".reading-open").click();
    find("Wat werkt op mijn toestel?").click();
    await tick();
    const form = root.querySelector(".report-form");
    assert.ok(find("Lokaal bewaren").disabled);
    const selects = form.querySelectorAll("select");
    for (const [i,value] of [features[1],"partial","no_feedback","simulator"].entries()) {
      [...selects[i].querySelectorAll("option")].find(o=>o.value===value).selected = true;
    }
    form.dispatchEvent(new Event("change", {bubbles:true}));
    const shown = form.querySelector("textarea").value;
    assert.equal(JSON.parse(shown).feature, features[1]);
    assert.equal(JSON.parse(shown).reading, "no_feedback");
    assert.doesNotMatch(shown,/private|binary_sensor|2026-11-29/i);
    find(panel.t.observe).click();
    assert.match(root.querySelector("dialog ol").textContent,/0 s/);
    find(panel.t.observeStop).click();
    const originalURL = URL.createObjectURL;
    let savedBlob;
    URL.createObjectURL = blob => { savedBlob=blob; return "blob:local-test"; };
    try { find(panel.t.reportDownload).click(); }
    finally { URL.createObjectURL = originalURL; }
    assert.equal(await savedBlob.text(), shown);
    assert.deepEqual(calls.map(c=>c.operation), ["read"]);
    transport.callbacks.at(-1)(data);
    assert.equal(form.querySelector("textarea").value,shown);
    assert.deepEqual(calls.map(c=>c.operation),["read"]);
    find("Lokaal bewaren").click();
    await tick();
    find("Opnieuw lezen wat is bewaard").click();
    await tick();
    assert.equal(root.querySelector(".notice .report-preview textarea").value, shown);
    assert.match(root.querySelector("dialog").textContent,/Verslag lokaal bewaard/);
    find("Lokaal verslag verwijderen").click();
    find("Dit verslag verwijderen?").click();
    await tick();
    assert.ok(find("Lokaal bewaren").disabled);
    assert.deepEqual(calls.map(c=>c.operation),["read","save","read","delete"]);
    transport.event("disconnected");
    assert.equal(root.querySelector("dialog"),null);
    panel.remove();
  });
}

test("water-only installation explains dry, wet and loss of contact and opens the original leak from the phone link", () => {
  const {panel, root, transport, calls} = setup("nl");
  const data = normal();
  data.sources = []; data.rooms = [];
  const source = {key:"washer", kind:"water", device_id:"aqara", name:"Wasmachine", area:"Bijkeuken", state:"off"};
  const water = data.water_leak = {sources:[source], incidents:[], configured_phones:["mobile_app_demo"]};
  const push = () => transport.callbacks.at(-1)(data);
  push();
  assert.match(root.querySelector(".water-status").textContent, /Wasmachine.*Bijkeuken.*Droog gemeld/);
  panel.openDialog({kind:"drill"});
  [...root.querySelectorAll("dialog button")].find(b => b.textContent.includes("Wasmachine")).click();
  assert.match(root.querySelector("dialog .floor-route-map").textContent, /Oefening met lekkage/);
  const row = {id:"water-washer-1",source:source.key,name:source.name,area:source.area,started:"2026-11-29T10:00:00Z",status:"active",phones:{mobile_app_demo:"accepted"}};
  water.incidents = [row]; source.state = "on"; push();
  assert.equal(panel.page,"incidents");
  assert.match(root.querySelector(".water-incident").textContent,/Wasmachine.*Bijkeuken.*Lekincident actief/);
  source.state = "unavailable"; push();
  assert.match(root.querySelector(".water-incident").textContent,/Waterlekmelder onbeschikbaar/);
  row.status = "cleared"; row.ended = "2026-11-29T11:00:00Z"; source.state = "on";
  water.incidents.unshift({...row,id:"water-washer-2",status:"active",ended:null});
  panel.linkedIncident = row.id; push();
  assert.match(root.querySelector(".water-incident").textContent,/Melder heeft droog gemeld/);
  assert.equal(root.querySelectorAll(".water-incident").length,1);
  panel.linkedIncident = "water-removed"; panel.go("incidents");
  assert.ok(root.querySelector("main").textContent.includes(panel.t.waterMissing));
  assert.deepEqual(calls,[]); panel.remove();
});

test("incident overview orders retained smoke and leak incidents by time and opens the original record", () => {
  const {panel, root, transport, calls} = setup("nl"), data = normal();
  const at = day => `2026-11-${day}T08:00:00Z`;
  data.activity = {events:[
    {kind:"incident_clear", category:"alarm", correlation:"smoke-old", result:"NO_SMOKE_REPORTED", observed_at:at(12)},
    {kind:"incident_origin", category:"alarm", correlation:"smoke-old", source:source.entity_id, result:"SMOKE_REPORTED", observed_at:at(10)}
  ]};
  data.water_leak = {sources:[{key:"washer", name:"Wasmachine", state:"off"}],incidents:[11,13,14].map(day=>({
    id:"water-"+day, source:"washer", name:"Wasmachine", area:"Wasruimte", started:at(10), ended:at(day),
    status:day===13?"unmonitored":"cleared", phones:{}
  }))};
  transport.callbacks.at(-1)(data); panel.go("incidents");
  assert.equal(root.querySelector(".incident-summary").dataset.state,"quiet");
  const recent = [...root.querySelectorAll(".incident-archive > .archive-row")];
  assert.deepEqual(recent.map(r=>r.dataset.sticky),["archive-water-14","archive-water-13","archive-smoke-old"]);
  assert.match(recent[1].textContent,/zonder droogmelding/);
  assert.match(recent[2].textContent,/Detector A/);
  assert.equal(root.querySelector(".incident-older .archive-row").dataset.sticky,"archive-water-11");
  assert.equal(root.querySelector("main").textContent.includes(panel.t.noIncidents),false);
  recent[2].click(); assert.equal(panel.linkedIncident,"smoke-old");
  root.querySelector(".back-link").click(); assert.equal(panel.linkedIncident,null);
  assert.equal(panel.page,"incidents"); assert.deepEqual(calls,[]); panel.remove();
});

test("incident overview distinguishes a missing reading, pending smoke clearance and a water alarm without a saved incident", () => {
  const {panel, root, transport, calls} = setup("en"), data = normal();
  data.sources=[]; data.rooms=[]; data.water_leak={sources:[],incidents:[]};
  const push=()=>transport.callbacks.at(-1)(data);
  push(); panel.go("incidents");
  const summary=()=>root.querySelector(".incident-summary");
  assert.equal(summary().dataset.state,"attention");
  assert.match(summary().textContent,/No sources configured/);
  data.water_leak.sources=[{key:"washer",name:"Washer",state:"unavailable"}]; push();
  assert.equal(summary().dataset.state,"attention"); assert.match(summary().textContent,/Washer/);
  data.water_leak.sources[0].state="on"; data.water_leak.storage_error=true; push();
  assert.equal(summary().dataset.state,"alarm"); assert.match(summary().textContent,/Washer/);
  assert.ok(summary().textContent.includes(panel.t.waterStoredError));
  data.water_leak.sources[0].state="off"; data.water_leak.storage_error=false;
  data.sources=[{...source,status:"UNREACHABLE"}]; data.incident={active_sources:[source.entity_id],targets:[]}; push();
  assert.equal(summary().dataset.state,"attention"); assert.ok(summary().textContent.includes(panel.t.waitingClear));
  assert.deepEqual(calls,[]); panel.remove();
});

test("filter water by type while separate smoke and CO alarms are active", () => {
  const {panel, root, transport, calls} = setup("en");
  const data = normal();
  data.sources[0].status = data.result.smoke = "SMOKE_REPORTED";
  for (const [field,kind,name] of [["carbon_monoxide","co","Garage CO"],["water_leak","water","Leak under sink"]]) {
    const source = {key:kind,name,state:"on",provider:kind === "water" ? "ecowitt" : "mqtt"};
    data[field] = {sources:[source],incidents:[{id:kind+"-sim",source:kind,name,status:"active",phones:{}}]};
  }
  transport.callbacks.at(-1)(data);
  panel.go("devices");
  const filter = root.querySelector('[name="device-kind"]');
  [...filter.options].find(option => option.value==="water").selected=true;
  filter.dispatchEvent(new Event("change"));
  const result = root.querySelector(".filtered-devices");
  const provider = root.querySelector('[name="device-provider"]');
  const ecowitt = [...provider.options].find(option => option.value === "ecowitt");
  assert.equal(ecowitt.textContent, "Ecowitt");
  ecowitt.selected = true;
  provider.dispatchEvent(new Event("change"));
  assert.match(result.textContent,/Leak under sink.*Water leak reported/);
  assert.doesNotMatch(result.textContent,/Garage CO/);
  assert.ok(root.querySelector(".page-smoke"));
  assert.ok(root.querySelector(".co-status button"));
  result.querySelector("button").click();
  assert.equal(panel.linkedIncident,"water-sim");
  assert.match(root.querySelector(".other-incidents").textContent,/Smoke reported/);
  assert.match(root.querySelector(".other-incidents").textContent,/Garage CO/);
  assert.equal(root.querySelector(".group-stop"),null);
  assert.deepEqual(calls,[]); panel.remove();
});

test("heat, combustible gas, water level and help have their own incident, filters and route", async () => {
  const {panel,root,transport,calls}=setup("nl");
  const data=normal();
  for (const kind of ["heat","gas","level","manual"]) {
    const src={key:kind,name:"Simulated "+kind,state:"on"};
    data[kind]={sources:[src],incidents:[{id:kind+"-sim",source:kind,name:src.name,status:"active",phones:{}}],configured_phones:[]};
  }
  data.sources[0].status=data.result.smoke="SMOKE_REPORTED";
  transport.callbacks.at(-1)(data);
  assert.equal(root.querySelector("main .hero.alarm h2").textContent,panel.t.SMOKE_REPORTED);
  for (const kind of ["heat","gas","level","manual"]) {
    await panel.go("devices");
    assert.ok(root.querySelector('[name="device-kind"] option[value="'+kind+'"]'));
    root.querySelector("."+kind+"-status button").click();
    assert.equal(panel.linkedIncident,kind+"-sim");
    assert.match(root.querySelector("main h1").textContent,new RegExp("Simulated "+kind));
    assert.ok(root.querySelector("."+kind+"-incident"));
    assert.ok(root.querySelector(".floor-route-map"));assert.equal(root.querySelector(".group-stop"),null);
  }
  assert.deepEqual(calls,[]);panel.remove();
});

test("household reads HA-visible states and marking seen never sends a command", async () => {
  await import("../../custom_components/alarmmesh/frontend/dashboard.js");
  const card=document.createElement("alarmmesh-household-card"),view=setup("en");
  const entity="binary_sensor.simulated_heat", hidden="binary_sensor.private_simulation";
  card.setConfig({heat:[entity,hidden]});
  const update=(state,stamp,user="reader")=>{
    card.hass={...view.panel._hass,user:{id:user,is_admin:false},states:{[entity]:{state,last_changed:stamp,attributes:{friendly_name:"Hall heat"}}}};
  };
  update("on","first");document.body.append(card);
  assert.match(card.textContent,/Hall heat/);assert.doesNotMatch(card.textContent,/private_simulation/);
  card.querySelector("button").click();assert.match(card.textContent,/Seen on this screen/);
  update("off","clear");update("on","second");assert.ok(!card.querySelector("button").disabled);
  view.transport.event("disconnected");assert.doesNotMatch(card.textContent,/Hall heat/);
  view.transport.event("ready");assert.doesNotMatch(card.textContent,/Hall heat/);
  card.hass={...card.ha};assert.doesNotMatch(card.textContent,/Hall heat/);
  update("unavailable","offline","other-reader");assert.match(card.textContent,/unavailable/i);
  assert.deepEqual(view.calls,[]);card.remove();view.panel.remove();
});

test("household shows separate CO, leak and full-tank alarms with their own clear states", async () => {
  await import("../../custom_components/alarmmesh/frontend/dashboard.js");
  const view = setup("en"), card = document.createElement("alarmmesh-household-card");
  const co = "sensor.test_co_state", level = "binary_sensor.test_tank_full";
  const leak = "sensor.test_leak_status";
  card.setConfig({co: [co], level: [level], water: [leak]});
  const update = (coState, tankState, leakState) => {
    card.hass = {...view.panel._hass, states: {
      [co]: {state: coState, attributes: {friendly_name: "CO alarm"}},
      [level]: {state: tankState, attributes: {friendly_name: "Full tank"}},
      [leak]: {state: leakState, attributes: {friendly_name: "Leak alarm"}},
    }};
  };
  update("alarm", "on", "alarm"); document.body.append(card);
  assert.match(card.textContent, /Active alarms · 3/);
  update("normal", "on", "normal"); assert.match(card.textContent, /Active alarms · 1/);
  update("normal", "off", "off"); assert.match(card.textContent, /unavailable/i);
  update("off", "low", "normal"); assert.match(card.textContent, /unavailable/i);
  update("normal", "off", "normal"); assert.match(card.textContent, /No selected detector reports an alarm/);
  assert.deepEqual(view.calls, []); card.remove(); view.panel.remove();
});

test("household card drops cached readings on reconnect and account changes", async () => {
  await import("../../custom_components/alarmmesh/frontend/dashboard.js");
  const view=setup("en"), card=document.createElement("alarmmesh-household-card");
  const heat="binary_sensor.simulated_heat", states={
    [heat]:{state:"on", last_changed:"first", attributes:{friendly_name:"Hall heat"}}
  };
  card.setConfig({heat:[heat]});
  card.hass={...view.panel._hass,user:{id:"first"},states};
  document.body.append(card);
  card.querySelector("button").click();
  view.transport.event("disconnected");
  const offlineSnapshot={...states};
  card.hass={...card.ha,states:offlineSnapshot};
  view.transport.event("ready");
  card.hass={...card.ha};
  assert.doesNotMatch(card.textContent,/Hall heat/);
  card.hass={...card.ha,states:{...states}};
  assert.match(card.textContent,/Hall heat/);
  card.hass={...card.ha,user:{id:"second"}};
  assert.doesNotMatch(card.textContent,/Hall heat|Seen on this screen/);
  card.hass={...card.ha,states:{}};
  assert.match(card.textContent,/unavailable/i);
  assert.doesNotMatch(card.textContent,/Hall heat|simulated_heat/);
  card.hass={...card.ha,states:{...states}};
  assert.equal(card.querySelector("button").disabled,false);
  const replacement=setup("en");
  card.hass={...card.ha,connection:replacement.panel._hass.connection};
  assert.doesNotMatch(card.textContent,/Hall heat/);
  view.transport.event("ready");
  card.hass={...card.ha,states:{...states}};
  assert.match(card.textContent,/Hall heat/);
  assert.deepEqual(view.calls,[]); assert.deepEqual(replacement.calls,[]);
  card.remove();view.panel.remove();replacement.panel.remove();
});

test("admin card links each live incident and keeps unavailable detectors visible", async () => {
  await import("../../custom_components/alarmmesh/frontend/dashboard.js");
  const view = setup("nl"), card = document.createElement("alarmmesh-family-card");
  card.hass = view.panel._hass;
  document.body.append(card);
  const push = view.transport.callbacks.at(-1), data = normal();
  data.sources = [];
  data.water_leak = {sources:[{key:"wet", name:"Wasmachine", state:"off"}], incidents:[]};
  push(data);
  assert.match(card.textContent, /Geen gekozen melder meldt alarm/);
  data.water_leak.sources[0].state = "on";
  data.water_leak.incidents = [{id:"water-first", source:"wet", name:"Wasmachine", status:"active"}];
  data.carbon_monoxide = {sources:[{key:"boiler", name:"Ketel", state:"unavailable"}],
    incidents:[{id:"co-second", source:"boiler", name:"Ketel", status:"active"}]};
  push(data);
  const links = [...card.querySelectorAll("a")];
  assert.deepEqual(links.map(a => a.getAttribute("href")), ["/alarmmesh?incident=co-second", "/alarmmesh?incident=water-first", "/alarmmesh?view=devices"]);
  assert.match(links[0].textContent, /Ketel/);
  assert.match(links[1].textContent, /Wasmachine/);
  assert.match(links[2].textContent, /Controleer melders.*Ketel/);
  push(data);
  assert.equal(card.querySelector("a"), links[0]);
  data.water_leak.incidents = []; data.water_leak.sources[0].state = "off";
  data.carbon_monoxide.incidents = [];
  push(data);
  assert.match(card.textContent, /Broninformatie onvolledig/);
  view.transport.event("disconnected");
  assert.equal(card.querySelector("a"), null);
  assert.deepEqual(view.calls, []);
  card.remove(); view.panel.remove();
});

test("non-smoke installations have overview navigation and a usable detector count", () => {
  const {panel, root, transport} = setup("en"), data = featureData();
  data.sources = []; data.rooms = [];
  data.result = {smoke:"INDETERMINATE", availability:"NOT_CONFIGURED"};
  data.water_leak = {sources:[{key:"wet", name:"Laundry", state:"unknown"}], incidents:[]};
  transport.callbacks.at(-1)(data);
  assert.equal(root.querySelector("#stat-count-devices").textContent, "0 / 1");
  assert.ok(root.querySelector('[data-task="drill"]'));
  data.level = {sources:[{key:"tank", state:"on", name:"Tank"}], incidents:[{id:"level-first", source:"tank", status:"active", name:"Tank"}]};
  data.gas = {sources:[{key:"gas", state:"on", name:"Garage"}], incidents:[{id:"gas-second", source:"gas", status:"active", name:"Garage"}]};
  data.carbon_monoxide = {sources:[{key:"boiler", state:"off", name:"Boiler"}], incidents:[]};
  transport.callbacks.at(-1)(data);
  const cards = [...root.querySelectorAll("main .hazard-status")];
  assert.deepEqual(cards.map(c => c.getAttribute("role")), ["alert", "alert", null, null]);
  assert.ok(cards[2].classList.contains("water-status"));
  delete data.level; delete data.gas; delete data.carbon_monoxide;
  transport.callbacks.at(-1)(data);
  panel.go("settings");
  assert.match(root.querySelector('[data-setting="detectors"] p').textContent, /0 \/ 1/);
  data.water_leak.sources[0].state = "off";
  transport.callbacks.at(-1)(data);
  assert.match(root.querySelector('[data-setting="detectors"] p').textContent, /1 \/ 1/);
  panel.remove();
});

test("group edit previews overlapping recipients, deliberate silence and defaults before saving", () => {
  const {panel, root, transport, calls} = setup("en"), data = normal();
  const local = "mobile_app_local", shared = "mobile_app_shared", fallback = "mobile_app_default";
  data.automation = {recipients:[{service:local, name:"Local phone"}, {service:shared, name:"Shared phone"}, {service:fallback, name:"Default phone"}]};
  const group = {id:"current", name:"Gas group", kind:"gas", members:["boiler","stove"], phones:[local,shared]};
  data.hazard_groups = [group, {id:"other", name:"Other", kind:"gas", members:["boiler"], phones:[shared]}];
  data.gas = {sources:[{key:"boiler",name:"Boiler",state:"off"}, {key:"stove",name:"Stove",state:"off"}],
    configured_phones:[fallback], incidents:[]};
  panel.go("groups"); transport.callbacks.at(-1)(data);
  assert.ok([...root.querySelectorAll("main button")].some(b => b.textContent === "New gas group"));
  panel.openDialog({kind:"hazardRouting", mode:"group", hazard:"gas", group});
  const form = root.querySelector("dialog form");
  const rows = () => [...form.querySelectorAll(".routing-preview li")].map(li => li.querySelector("strong").textContent + li.querySelector("span").textContent);
  assert.deepEqual(rows(), ["BoilerShared phone, Local phone","StoveLocal phone, Shared phone"]);
  const uncheck = value => {
    const input = form.querySelector('input[value="' + value + '"]');
    input.checked = false; input.dispatchEvent(new Event("change", {bubbles:true}));
  };
  uncheck(local); uncheck(shared);
  assert.match(rows()[0], /Shared phone$/);
  assert.match(rows()[1], /No phones/);
  uncheck("stove");
  assert.match(rows()[1], /Default phones · Default phone/);
  data.gas.sources[0].state = "on";
  data.gas.incidents = [{id:"gas-incident", source:"boiler", name:"Boiler", status:"active", phones:{}, started:"2026-11-30T12:00:00Z"}];
  data.water_leak = {sources:[{key:"washer", name:"Laundry", state:"unavailable"}],
    incidents:[{id:"water-incident", source:"washer", name:"Laundry", status:"active", phones:{}, started:"2026-11-30T12:00:00Z"}]};
  transport.callbacks.at(-1)(data);
  const warning = root.querySelector("dialog .recovery-smoke");
  assert.match(warning.textContent, /Boiler/);
  assert.match(warning.textContent, /Laundry/);
  assert.equal(root.querySelector("dialog form"), form);
  assert.equal(rows()[1], "StoveDefault phones · Default phone");
  warning.querySelector("button").click();
  assert.equal(panel.page, "incidents");
  assert.equal(root.querySelector("dialog"), null);
  assert.deepEqual(calls, []);
  panel.remove();
});

test("the offline profile catalogue filters the model and the alarm independently", () => {
  const {panel,root,calls}=setup("en");
  const host=document.createElement("div");root.append(host);
  panel.renderProfileCatalog(host,[
    ["Sunricher","SR-ZG9060B-CS","CO detector","SR-ZG9060B-CS",{co:["carbon_monoxide_alarm_1","carbon_monoxide_alarm_2"]}],
    ["Heiman","HS1CG-M","Gas sensor","HS1CG-M",{gas:"gas"}],
    ["Aqara","SJCGQ11LM","Leak sensor","SJCGQ11LM",{water:"water_leak"}]
  ]);
  const select=host.querySelector("select");
  [...select.options].find(o=>o.value==="co").selected=true;select.dispatchEvent(new Event("change"));
  assert.equal(host.querySelectorAll("li").length,1);
  assert.match(host.querySelector("li").textContent,/carbon_monoxide_alarm_1 \+ carbon_monoxide_alarm_2/);
  [...select.options].find(o=>o.value==="gas").selected=true;select.dispatchEvent(new Event("change"));
  assert.match(host.querySelector("ul").textContent,/HS1CG-M/);
  const search=host.querySelector("input");search.value="SJCG";search.dispatchEvent(new Event("input"));
  assert.match(host.querySelector("[role=status]").textContent,/No matching models/);assert.deepEqual(calls,[]);panel.remove();
});


test("water and CO group drills show the route of the chosen detector without sending a command", async () => {
  const {panel, root, calls, transport} = setup("nl");
  const data = normal();
  data.hazard_groups = [];
  data.routing_revision = 3;
  data.automation = {recipients:[{service:"mobile_app_group", name:"Group phone"}]};
  for (const [kind, field, name] of [["water","water_leak","Keuken"], ["co","carbon_monoxide","Ketel"]]) {
    const group = {id:"group-" + kind, kind, name:"Groep " + name, members:[kind], phones:["mobile_app_group"]};
    data.hazard_groups.push(group);
    data[field] = {configured_phones:["mobile_app_fallback"], incidents:[], sources:[
      {key:kind, kind, name, state:"off", groups:[group.id], phones:group.phones}
    ]};
  }
  panel.go("groups");
  transport.callbacks.at(-1)(data);
  for (const name of ["Keuken", "Ketel"]) {
    root.querySelector('[aria-label="Stille oefening · Groep ' + name + '"]').click();
    const text = root.querySelector("dialog").textContent;
    assert.ok(text.includes("Groep " + name));
    assert.ok(text.includes("Group phone"));
    assert.ok(!text.includes("fallback"));
    panel.closeDialog();
  }
  assert.deepEqual(calls, []);
  [...root.querySelectorAll("main button")].find(b => b.textContent === "Nieuwe waterlekgroep").click();
  const form = root.querySelector("dialog form");
  form.querySelector('input[type="text"]').value = "Wasruimte";
  const choices = [...form.querySelectorAll('input[type="checkbox"]')];
  assert.deepEqual(choices.map(c => c.value), ["water","mobile_app_group"]);
  choices.forEach(c => {c.checked = true;});
  form.dispatchEvent(new Event("submit", {cancelable:true}));
  assert.deepEqual(calls,[]);
  assert.match(form.querySelector(".group-review").textContent,/Group phone/);
  form.querySelector(".group-review button").click();
  assert.equal(form.querySelector(".group-review"),null);
  assert.ok(choices.every(c=>c.checked));
  form.dispatchEvent(new Event("submit", {cancelable:true}));
  form.querySelector(".save-reviewed-group").click();
  await tick();
  assert.deepEqual(calls, [{type:"alarmmesh/hazard_routing", revision:3, operation:"create", kind:"water",
    name:"Wasruimte", members:["water"], phones:["mobile_app_group"]}]);
  panel.remove();
});


test("logbook filters keep local dates and show hazard and group names in event details", () => {
  const {panel, root, calls, transport} = setup("en");
  panel._hass.config = {time_zone:"Europe/Brussels"};
  const data = normal(), time = "2026-12-01T23:30:00Z";
  data.water_leak = {sources:[{key:"sink",name:"Leak sensor",area:"Kitchen",state:"off"}],incidents:[]};
  data.hazard_groups = [{id:"water-1",kind:"water",name:"Downstairs",phones:[],members:["sink"]}];
  data.activity = {events:[{kind:"source",source:"sink",groups:["water-1"],category:"alarm",result:"off",observed_at:time},
    {kind:"configuration",source:null,groups:[],category:"configuration",result:"changed",observed_at:"2026-12-01T21:00:00Z"}]};
  transport.callbacks.at(-1)(data); panel.go("activity");
  assert.equal(root.querySelectorAll(".activity-day").length,2);
  const category = root.querySelector('[name="activity-category"]');
  [...category.options].find(option=>option.value==="alarm").selected=true; category.dispatchEvent(new Event("change"));
  assert.equal(root.querySelector(".collection-count").textContent,"1 of 2 events");
  const row = root.querySelector(".activity-row");
  assert.match(row.textContent,/Leak sensor · Kitchen/);
  row.click(); assert.match(root.querySelector("dialog dd").textContent,/12\/2\/2026|02\/12\/2026/);
  assert.match(root.querySelector("dialog").textContent,/Downstairs/);
  assert.deepEqual(calls,[]); panel.remove();
});

test("practice, phones and each group setting are one step from home or the group list", context => {
  const {panel, root, transport, calls} = setup("nl");
  const data = featureData();
  const [first, second] = data.sources.map(s => s.entity_id);
  data.groups = [
    {id:"up", name:"Boven", members:[first, second], unselected:[], result:data.result, linking_status:"disabled",
      linking:{enabled:false, bindings:[]}, actions:{enabled:false, start:[], recovery:[]}},
    {id:"attic", name:"Zolder", members:[second], unselected:[], result:data.result, linking_status:"disabled",
      linking:{enabled:false, bindings:[]}, actions:{enabled:false, start:[], recovery:[]}}];
  data.water_leak = {sources:[{key:"sink", name:"Gootsteen", area:"Keuken", state:"off", groups:["water-down"]},
    {key:"boiler", name:"Boiler", area:"Zolder", state:"off", groups:[]}],
    incidents:[], configured_phones:["mobile_app_simulated_phone"]};
  data.hazard_groups = [{id:"water-down", kind:"water", name:"Beneden", members:["sink"], phones:[]}];
  data.phone_preferences = {urgent_kinds:[], private_alerts:false, phone_dashboard:"", inherited:{}, profiles:{}};
  data.routing_revision = 1;
  transport.callbacks.at(-1)(data);

  // Several detectors: the practice tile asks which one; the phones tile opens the phone overview.
  root.querySelector('[data-task="drill"]').click();
  assert.equal(panel.detail.kind, "drill");
  assert.equal(root.querySelectorAll("dialog .exercise-choices button").length, 4);
  panel.closeDialog();
  root.querySelector('[data-task="phones"]').click();
  assert.equal(panel.page, "phones");
  assert.deepEqual([...root.querySelectorAll(".phone-kind")].map(box => box.dataset.kind), ["smoke", "water"]);
  const rows = [...root.querySelectorAll(".phone-route")];
  assert.deepEqual(rows.map(row => row.dataset.sticky), ["phones-smoke", "phones-group-water-down", "phones-defaults-water"]);
  assert.match(rows[1].textContent, /Beneden.*1 melder.*Geen telefoons gekozen voor deze groep/);
  assert.match(rows[2].textContent, /Melders zonder groep: 1 melder.*SIMULATED phone/);
  rows[0].click(); assert.equal(panel.detail.kind, "settings"); panel.closeDialog();
  root.querySelector('[data-sticky="phones-group-water-down"]').click();
  assert.deepEqual([panel.detail.kind, panel.detail.mode, panel.detail.group.id], ["hazardRouting", "group", "water-down"]);
  panel.closeDialog();
  root.querySelector('[data-sticky="phones-defaults-water"]').click();
  assert.deepEqual([panel.detail.kind, panel.detail.mode, panel.detail.hazard], ["hazardRouting", "defaults", "water"]);
  panel.closeDialog();
  root.querySelector(".phone-preferences").click();
  assert.equal(panel.detail.mode, "preferences");
  panel.closeDialog();

  // A smoke group practises with its own detectors, and its settings open at the right section.
  root.querySelector('.detector-views [data-page="groups"]').click();
  root.querySelector('[data-sticky="practice-up"]').click();
  assert.deepEqual([panel.detail.kind, panel.detail.groupId], ["drill", "up"]);
  assert.deepEqual([...root.querySelectorAll("dialog .exercise-choices button")].map(b => b.textContent.split(" ·")[0]),
    data.sources.map(s => panel.sourceName(s.entity_id).split(" ·")[0]));
  panel.closeDialog();
  root.querySelector('[data-sticky="practice-attic"]').click();
  assert.deepEqual([panel.detail.kind, panel.detail.id], ["route", second]);
  panel.closeDialog();
  // Linkedom emits focus events but does not track the shadow root's activeElement.
  const focus = context.mock.method(HTMLElement.prototype, "focus");
  root.querySelector('[data-sticky="group-linking-up"]').click();
  assert.equal(panel.detail.section, "linking");
  assert.ok(root.querySelector("dialog .advanced-options").open);
  assert.ok(root.querySelector('dialog [data-section="linking"]').open);
  assert.equal(root.querySelector('dialog [data-section="scripts"]').open, false);
  assert.ok(focus.mock.calls.at(-1)?.this?.matches('dialog [data-section="linking"] > summary'));
  // Opening the section only shows the choice: linking itself stays off until someone turns it on.
  assert.equal(root.querySelector('dialog [name="link-enabled"]').checked, false);
  const targets = [...root.querySelectorAll('dialog [name="link-target"]')];
  assert.ok(targets.length && targets.every(target => target.type === "checkbox" ? !target.checked : !target.value));
  panel.closeDialog();
  panel.openDialog({kind:"edit", group:null, section:"linking"});
  assert.equal(root.querySelector('dialog [name="link-enabled"]').checked, false);
  panel.closeDialog();
  root.querySelector('[data-sticky="group-scripts-attic"]').click();
  assert.ok(root.querySelector('dialog [data-section="scripts"]').open);
  assert.ok(focus.mock.calls.at(-1)?.this?.matches('dialog [data-section="scripts"] > summary'));
  panel.closeDialog();
  assert.ok(!root.querySelector(".group-phone-defaults"));
  assert.deepEqual(calls, [{type:"alarmmesh/route", source:second}]);
  panel.remove();
});

test("a water-only home shows leaks as leaks in the logbook, filters and settings", () => {
  for (const language of ["nl", "en"]) {
    const {panel, root, transport, calls} = setup(language);
    panel._hass.config = {time_zone:"Europe/Brussels"};
    const data = phoneData();
    data.sources = []; data.rooms = []; data.groups = [];
    data.automation.settings.recipients = [];
    data.water_leak = {sources:[{key:"sink", name:"Gootsteen", area:"Keuken", state:"off", groups:[]}], configured_phones:[],
      incidents:[{id:"water-1", source:"sink", name:"Gootsteen", area:"Keuken", started:"2026-12-03T08:00:00Z",
        ended:"2026-12-03T08:20:00Z", status:"cleared", phones:{}}]};
    data.phone_preferences = {urgent_kinds:[], private_alerts:false, phone_dashboard:"", inherited:{}, profiles:{}};
    data.activity = {incomplete:false, events:[
      {kind:"source", source:"sink", groups:[], category:"alarm", result:"on", observed_at:"2026-12-03T08:00:01Z"},
      {kind:"configuration", source:null, groups:[], category:"configuration", result:"changed", observed_at:"2026-12-03T07:00:00Z"}]};
    transport.callbacks.at(-1)(data);
    const smoke = language === "nl" ? /Rook/ : /Smoke/;

    panel.go("activity");
    const rows = [...root.querySelectorAll(".activity-row")];
    assert.deepEqual(rows.map(row => row.querySelector("strong").textContent), [
      `${panel.t.waterTitle} · ${panel.t.water_cleared}`, `${panel.t.waterTitle} · ${panel.t.water_on}`,
      `${panel.t.waterTitle} · ${panel.t.water_on}`, `${panel.t.activity_configuration} · ${panel.activityResult(data.activity.events[1])}`]);
    for (const row of rows.slice(0, 3)) assert.equal(row.querySelector("ha-icon").getAttribute("icon"), "mdi:water-alert");
    assert.doesNotMatch(root.querySelector(".activity-list").textContent, smoke);
    assert.ok(!root.querySelector(".sounder-history"), "water-only history excludes smoke and sounder commands");
    const kinds = [...root.querySelectorAll('[name="activity-kind"] option')].map(option => option.textContent);
    assert.ok(kinds.includes(panel.t.waterTitle));
    assert.ok(!kinds.some(label => smoke.test(label)));
    rows[0].click();
    assert.deepEqual([panel.page, panel.linkedIncident], ["incidents", "water-1"]);
    panel.go("activity");
    const reading = [...root.querySelectorAll(".activity-row")].find(row =>
      row.querySelector("time").dateTime === new Date(data.activity.events[0].observed_at).toISOString());
    assert.ok(reading, "recorded water reading is available separately from its incident");
    reading.click();
    assert.equal(root.querySelector("dialog h2").textContent, panel.t.waterTitle);
    assert.doesNotMatch(root.querySelector("dialog").textContent, smoke);
    panel.closeDialog();

    panel.go("devices");
    for (const name of ["device-kind", "device-status"]) {
      assert.ok(![...root.querySelectorAll(`[name="${name}"] option`)].some(option => smoke.test(option.textContent)), name);
    }
    panel.go("settings");
    assert.ok(!root.querySelector('[data-setting="phones"]'));
    root.querySelector('[data-setting="hazard-phones"] .all-phones').click();
    assert.equal(panel.page, "phones");
    assert.deepEqual([...root.querySelectorAll(".phone-kind")].map(box => box.dataset.kind), ["water"]);
    assert.ok(root.querySelector('[data-sticky="phones-defaults-water"]').textContent.includes(panel.t.noDefaultPhones));
    assert.deepEqual(calls, []);
    panel.remove();
  }
});

test("the shared smoke list opens from a group and returns to the same unsaved choices", async () => {
  const {panel, root, calls, transport} = setup("nl");
  const data = featureData();
  data.automation.recipients.push({service:"mobile_app_spare", name:"Reserve"});
  transport.callbacks.at(-1)(data);
  panel.go("groups");
  root.querySelector(".shared-phones-link").click();
  assert.ok(root.querySelector(".shared-phone-picker"));
  panel.closeDialog();
  panel.openDialog({kind:"edit", group:null});
  const id = data.sources[0].entity_id;
  root.querySelector('[name=name]').value = "Boven";
  root.querySelector('[name=member]').checked = true;
  root.querySelector(".edit-shared-phones").click();
  const picker = root.querySelector(".shared-phone-picker");
  const phone = picker.querySelector('[name=recipient]');
  phone.checked = true; phone.dispatchEvent(new Event("change", {bubbles:true}));
  const search = picker.querySelector("input[type=search]");
  search.value = "Reserve"; search.dispatchEvent(new Event("input"));
  picker.querySelector(".picker-selected").click();
  assert.ok(picker.querySelector(".recipient-row").hidden);
  assert.ok(!picker.querySelector(".picker-empty").hidden);
  assert.match(picker.querySelector(".member-count").textContent, /1 gekozen/);
  assert.deepEqual(calls, []);
  root.querySelector("dialog form").dispatchEvent(new Event("submit", {cancelable:true}));
  await tick();
  assert.deepEqual(calls.map(c => c.type), ["alarmmesh/settings"]);
  assert.deepEqual(calls[0].notifications.recipients, [{service:phone.value, enabled:true}]);
  assert.equal(root.querySelector('[name=name]').value, "Boven");
  assert.ok(root.querySelector('[name=member][value="'+id+'"]').checked);
  assert.ok(!root.querySelector('[name=link-enabled]').checked);
  assert.equal(root.querySelector("dialog .shared-phone-picker"), null);
  panel.remove();
});

test("returning from shared phones after a group revision change keeps the newer group protected", () => {
  const {panel, root, calls, transport} = setup();
  const data = featureData();
  transport.callbacks.at(-1)(data);
  panel.openDialog({kind:"edit", group:data.groups[0]});
  root.querySelector(".edit-shared-phones").click();
  transport.callbacks.at(-1)({...data,revision:data.revision + 1});
  root.querySelector("dialog .dialog-close").click();
  assert.equal(root.querySelector("dialog form"), null);
  assert.match(root.querySelector("dialog").textContent, /changed/i);
  assert.deepEqual(calls, []);
  panel.remove();
});

test("CO and leak editors retain filtered and unavailable choices through review and save", async () => {
  for (const [kind, field] of [["co","carbon_monoxide"],["water","water_leak"]]) {
    const {panel, root, calls, transport} = setup();
    const data = featureData(), group = {kind, id:"demo", name:"Downstairs", members:["watch","missing"], phones:["mobile_app_absent"]};
    data.hazard_groups = [group]; data.routing_revision = 8;
    data[field] = {configured_phones:[], incidents:[], sources:[{key:"watch",name:"Detector",area:"Kitchen",state:"off"}]};
    transport.callbacks.at(-1)(data);
    panel.openDialog({kind:"hazardRouting", mode:"group",hazard:kind,group});
    const form = root.querySelector(".hazard-routing");
    const search = form.querySelector(".group-members input[type=search]");
    search.value = "Kitchen"; search.dispatchEvent(new Event("input"));
    assert.ok(form.querySelector('input[value=missing]').parentElement.hidden);
    form.querySelector(".group-phone-picker .picker-selected").click();
    assert.ok(form.querySelector('input[value=mobile_app_absent]').checked);
    form.dispatchEvent(new Event("submit", {cancelable:true}));
    assert.match(form.querySelector(".group-review").textContent, /missing/);
    assert.match(form.querySelector(".group-review").textContent, /absent/);
    assert.deepEqual(calls, []);
    form.querySelector(".save-reviewed-group").click(); await tick();
    assert.deepEqual(calls, [{type:"alarmmesh/hazard_routing", revision:8, kind, operation:"update",
      group_id:"demo", name:group.name, members:group.members, phones:group.phones}]);
    panel.remove();
  }
});

test("settings edit the default phones and keep the saved lock-screen and urgency choices", async () => {
  const {panel, root, calls, transport} = setup("en");
  const data = featureData();
  data.water_leak = {sources:[{key:"sink", name:"Sink", state:"off"}], incidents:[], configured_phones:["mobile_app_simulated_phone"]};
  data.phone_preferences = {private_alerts:true, urgent_kinds:["co"], phone_dashboard:"/dashboard-home/alerts"};
  data.routing_revision = 7;
  transport.callbacks.at(-1)(data);
  panel.go("settings");
  const routing = root.querySelector('[data-setting="hazard-phones"]');
  [...routing.querySelectorAll("button")].find(b => b.textContent.includes("Default phones")).click();
  let form = root.querySelector("dialog form");
  const phone = form.querySelector('input[type="checkbox"]');
  assert.equal(phone.checked, true);
  phone.checked = false;
  form.dispatchEvent(new Event("submit", {cancelable:true}));
  await tick();
  assert.deepEqual(calls.pop(), {type:"alarmmesh/hazard_routing", revision:7, operation:"defaults", kind:"water", phones:[]});
  routing.querySelector("button").click();
  form = root.querySelector("dialog form");
  assert.equal(form.querySelector('input[type="text"]').value, "/dashboard-home/alerts");
  form.dispatchEvent(new Event("submit", {cancelable:true}));
  await tick();
  assert.deepEqual(calls.pop(), {type:"alarmmesh/hazard_routing", revision:7, operation:"preferences",
    private_alerts:true, phone_dashboard:"/dashboard-home/alerts", urgent_kinds:["co"]});
  panel.remove();
});

test("group cards list detectors and phones, name a fault in words and open the matching editor part", () => {
  const {panel, root, transport, calls} = setup("nl");
  const data = featureData();
  const [first, second] = data.sources.map(s => s.entity_id);
  data.sources[1].status = "UNREACHABLE";
  data.groups = [{id:"up", name:"Boven", members:[first, second], unselected:[], result:data.result, linking_status:"disabled",
    linking:{enabled:false, bindings:[]}, actions:{enabled:false, start:[], recovery:[]}}];
  data.automation.settings = {revision:0, enabled:true, recovery:false, recipients:[{service:"mobile_app_simulated_phone", enabled:true}]};
  data.water_leak = {sources:[{key:"sink", name:"Gootsteen", area:"Keuken", state:"off", groups:["leaks"]}], incidents:[], configured_phones:[]};
  data.hazard_groups = [{id:"leaks", kind:"water", name:"Lekken", members:["sink"], phones:["mobile_app_simulated_phone"]}];
  transport.callbacks.at(-1)(data); panel.go("groups");
  const smoke = root.querySelector(".smoke-group");
  const members = smoke.querySelector('[data-list="detectors"]');
  assert.equal(members.querySelectorAll("li").length, 2);
  assert.equal(members.querySelector('li[data-state="fault"] .state-chip strong').textContent, "Storing");
  assert.equal(smoke.dataset.state, "fault");
  const phones = smoke.querySelector('[data-list="phones"]');
  assert.match(phones.textContent, /SIMULATED phone/);
  assert.match(phones.textContent, /Gedeeld door alle rookgroepen/);
  const water = root.querySelector(".hazard-group");
  assert.match(water.querySelector('[data-list="detectors"]').textContent, /Gootsteen/);
  assert.doesNotMatch(water.textContent, /rook/i);
  const editPhones = water.querySelector('[data-list="phones"] .group-edit-link');
  assert.equal(editPhones.textContent, "Wijzigen");
  assert.equal(editPhones.getAttribute("aria-label"), "Telefoons wijzigen · Lekken");
  assert.deepEqual(calls, []);
  editPhones.click();
  assert.equal(panel.detail.kind, "hazardRouting");
  assert.equal(panel.detail.section, "phones");
  assert.ok(root.querySelector('dialog[open] [data-section="phones"]'));
  panel.closeDialog();
  root.querySelector('.hazard-group [data-list="detectors"] .group-edit-link').click();
  assert.equal(panel.detail.section, "members");
  panel.closeDialog();
  root.querySelector('.smoke-group [data-list="phones"] .group-edit-link').click();
  assert.equal(panel.detail.kind, "settings");
  panel.remove();
});

test("detectors page puts unreachable and unknown readings first, in words", () => {
  const {panel, root, transport, calls} = setup("nl");
  const data = featureData();
  data.sources[1].status = "UNREACHABLE";
  data.water_leak = {sources:[{key:"sink", name:"Gootsteen", area:"Keuken", area_id:"kitchen", state:"unknown"}], incidents:[]};
  transport.callbacks.at(-1)(data); panel.go("devices");
  const rows = [...root.querySelectorAll(".attention-list .attention-row")];
  assert.equal(rows.length, 2);
  assert.equal(root.querySelector(".attention-list h2").textContent, "Vraagt aandacht");
  assert.deepEqual(rows.map(row => row.dataset.state), ["fault", "unknown"]);
  assert.match(rows[0].textContent, /Storing/);
  assert.match(rows[1].textContent, /Gootsteen.*Onbekend/);
  assert.doesNotMatch(rows[1].textContent, /rook/i);
  rows[0].click();
  assert.equal(panel.detail.kind, "source");
  assert.equal(panel.detail.id, data.sources[1].entity_id);
  assert.deepEqual(calls, []); panel.remove();
});

test("two simultaneous alarms are counted and each card names its own hazard, place and phones", () => {
  const {panel, root, transport, calls} = setup("nl");
  const data = normal();
  data.sources[0].status = data.result.smoke = "SMOKE_REPORTED";
  data.sources[0].area_name = "Keuken";
  data.rooms[0].result.smoke = "SMOKE_REPORTED";
  data.automation = {settings:{enabled:false, recipients:[]}, episodes:[], scripts:[], missing_recipients:[],
    recipients:[{service:"mobile_app_a", name:"Telefoon A"}]};
  data.water_leak = {sources:[{key:"sink", name:"Lekmelder wasmachine", area:"Bijkeuken", state:"on"}],
    incidents:[{id:"water-1", source:"sink", name:"Lekmelder wasmachine", area:"Bijkeuken", status:"active",
      started:new Date().toISOString(), phones:{mobile_app_a:"accepted"}}]};
  transport.callbacks.at(-1)(data);
  assert.equal(root.querySelector("#home-alarm-status").textContent, "2 actieve alarmen");
  const smoke = root.querySelector('.priority-incident[data-kind="smoke"]');
  const leak = root.querySelector('.priority-incident[data-kind="water"]');
  assert.match(smoke.textContent, /Rook gemeld/);
  assert.match(smoke.querySelector(".incident-place").textContent, /Keuken/);
  assert.match(leak.textContent, /Lekkage gemeld/);
  assert.doesNotMatch(leak.textContent, /rook/i);
  assert.match(leak.querySelector(".incident-place").textContent, /Bijkeuken/);
  assert.match(leak.querySelector(".incident-phones").textContent, /Telefoon A/);
  assert.match(leak.querySelector(".incident-time").textContent, /^Sinds \d{1,2}:\d{2}$/);
  assert.equal(leak.querySelector(".state-chip").dataset.state, "alarm");
  leak.click();
  assert.equal(panel.linkedIncident, "water-1");
  const other = root.querySelector(".linked-incident .incident-side .other-incidents a");
  assert.match(other.textContent, /Rook gemeld/);
  assert.ok(root.querySelector(".linked-incident .incident-primary .water-incident .state-chip[data-state=alarm]"));
  assert.deepEqual(calls, []); panel.remove();
});

test("a single alarm and the English state words read without colour", () => {
  const {panel, root, transport, calls} = setup("en");
  const data = normal();
  data.water_leak = {sources:[{key:"sink", name:"Washer", area:"Laundry", state:"on"}],
    incidents:[{id:"water-1", source:"sink", name:"Washer", area:"Laundry", status:"active", started:"2026-01-02T03:04:05Z", phones:{}}]};
  transport.callbacks.at(-1)(data);
  assert.equal(root.querySelector("#home-alarm-status").textContent, "1 active alarm");
  assert.equal(root.querySelector('.priority-incident[data-kind="water"] .state-chip strong').textContent, "Alarm");
  assert.match(root.querySelector('.priority-incident[data-kind="water"]').textContent, /Water leak reported/);
  data.water_leak.sources[0].state = "unavailable"; data.water_leak.incidents = [];
  transport.callbacks.at(-1)(structuredClone(data));
  assert.match(root.querySelector(".status-board .state-chip").textContent, /Fault/);
  assert.deepEqual(calls, []); panel.remove();
});

// Phone sounds per alarm type and the detector's own words: simulated data only, nothing is sent.
const vacate = "US-EN-Morgan-Freeman-Vacate-The-Premises.wav", smokeVoice = "US-EN-Alexa-Smoke-Detected-Generic.wav";
const waterVoice = "US-EN-Alexa-Water-Detected-Generic.wav", sinkVoice = "US-EN-Daisy-Kitchen-Sink-Leak.wav";
const soundCatalog = {
  default:{group:"default", label:"sound_default"},
  "alarm.caf":{group:"tone", label:"sound_tone_alarm"}, "Telegraph.caf":{group:"tone", label:"sound_tone_telegraph"},
  [smokeVoice]:{group:"voice", label:"sound_smoke", kinds:["smoke"]},
  "US-EN-Alexa-Smoke-Detected-In-Kitchen.wav":{group:"voice", label:"sound_kitchen", kinds:["smoke"], generic:smokeVoice},
  [vacate]:{group:"voice", label:"sound_vacate", kinds:["smoke","co","heat","gas"]},
  [waterVoice]:{group:"voice", label:"sound_water", kinds:["water","level"]},
  [sinkVoice]:{group:"voice", label:"sound_leak_sink", kinds:["water","level"], generic:waterVoice},
};
function soundData(kind, field, platform = "ios", profile) {
  const data = phoneData(), target = data.automation.recipients[0].service;
  data.automation.ios_sounds = soundCatalog;
  data.automation.android_channels = {ordinary:"General", critical:"alarm_stream"};
  data.automation.phone_metadata[target].platform = platform;
  const group = {kind, id:"attic", name:"Zolder", members:["watch"], phones:[target], ...(profile ? {phone_profiles:{[target]:profile}} : {})};
  data.hazard_groups = [group]; data.routing_revision = 4;
  data[field] = {configured_phones:[], incidents:[], sources:[{key:"watch", name:"Melder", area:"Zolder", state:"off"}]};
  return {data, group, target};
}
const choose = (select, value) => {
  for (const option of select.querySelectorAll("option")) option.selected = false;
  select.querySelector(`option[value="${value}"]`).selected = true;
  select.dispatchEvent(new Event("change", {bubbles:true}));
};
const iosProfile = (sound, extra = {}) => ({version:1, platform:"ios", origin:"metadata", identity:"b".repeat(64), critical:true, sound, sound_source:"bundled", volume:0.8, ...extra});

test("iPhone sounds are grouped, English voices are marked and CO or water offer only fitting sounds", () => {
  for (const [kind, field, offered, hidden] of [
    ["co", "carbon_monoxide", ["default", "alarm.caf", "Telegraph.caf", vacate, "imported"], [smokeVoice, waterVoice, sinkVoice]],
    ["water", "water_leak", ["default", "alarm.caf", "Telegraph.caf", waterVoice, sinkVoice, "imported"], [smokeVoice, vacate]],
  ]) {
    const {panel, root, transport} = setup("nl"), {data, group} = soundData(kind, field);
    transport.callbacks.at(-1)(data);
    panel.openDialog({kind:"hazardRouting", mode:"group", hazard:kind, group});
    const sound = root.querySelector('.hazard-routing [name="phone-sound"]');
    assert.deepEqual([...sound.querySelectorAll("option")].map(o => o.value), offered);
    for (const value of hidden) assert.equal(sound.querySelector(`option[value="${value}"]`), null);
    assert.deepEqual([...sound.querySelectorAll("optgroup")].map(g => g.label).filter(Boolean),
      ["Standaard", "Alarmtonen (iOS-systeemgeluid, eerst importeren)", "Gesproken melding (Engels)", "Eigen geluid"]);
    for (const option of sound.querySelectorAll('optgroup[label^="Gesproken"] option')) assert.match(option.textContent, /Engels/);
    panel.remove();
  }
});

test("a tone keeps the urgency, is stored as an imported sound and the summary names its origin", async () => {
  const {panel, root, transport, calls} = setup("nl"), {data, group, target} = soundData("co", "carbon_monoxide", "ios", iosProfile("default"));
  transport.callbacks.at(-1)(data);
  panel.openDialog({kind:"hazardRouting", mode:"group", hazard:"co", group});
  const form = root.querySelector(".hazard-routing"), sound = form.querySelector('[name="phone-sound"]');
  const critical = form.querySelector('[name="phone-critical"]');
  assert.equal(sound.value, "default"); assert.equal(critical.checked, true);
  assert.match(form.querySelector(".phone-profile summary").textContent, /Kritieke melding · Standaard.* · 80% · uit deze groep/);
  choose(sound, "alarm.caf");
  assert.equal(critical.checked, true);
  assert.match(form.querySelector(".phone-sound-note").textContent, /importeer/i);
  assert.ok(form.querySelector('[name="phone-sound-file"]').parentElement.hidden);
  assert.match(form.querySelector(".phone-profile summary").textContent, /Kritieke melding · Alarm · 80% · uit deze groep/);
  assert.match(form.querySelector(".routing-preview").textContent, /Alarm · 80% · uit deze groep/);
  form.dispatchEvent(new Event("submit", {cancelable:true}));
  form.querySelector(".save-reviewed-group").click(); await tick();
  assert.deepEqual(calls.at(-1).phone_profiles, {[target]:iosProfile("alarm.caf", {sound_source:"imported"})});
  panel.remove();
  // Reopened, the saved tone shows as that tone and not as a file name to type.
  const again = setup("nl"), saved = soundData("co", "carbon_monoxide", "ios", iosProfile("alarm.caf", {sound_source:"imported"}));
  again.transport.callbacks.at(-1)(saved.data);
  again.panel.openDialog({kind:"hazardRouting", mode:"group", hazard:"co", group:saved.group});
  assert.equal(again.root.querySelector('[name="phone-sound"]').value, "alarm.caf");
  assert.equal(again.root.querySelector('[name="phone-sound-file"]').value, "");
  again.panel.remove();
});

test("an own imported sound and a room voice under hidden rooms stay separate from urgency", () => {
  const {panel, root, transport} = setup("en");
  const {data, group} = soundData("water", "water_leak", "ios", iosProfile("doorbell.caf", {sound_source:"imported", critical:false}));
  data.phone_preferences = {private_alerts:true, urgent_kinds:["co"]};
  transport.callbacks.at(-1)(data);
  panel.openDialog({kind:"hazardRouting", mode:"group", hazard:"water", group});
  const form = root.querySelector(".hazard-routing"), sound = form.querySelector('[name="phone-sound"]');
  assert.equal(sound.value, "imported"); assert.equal(form.querySelector('[name="phone-sound-file"]').value, "doorbell.caf");
  assert.equal(form.querySelector('[name="phone-critical"]').checked, false);
  choose(sound, sinkVoice);
  assert.equal(form.querySelector('[name="phone-critical"]').checked, false);
  assert.match(form.querySelector(".phone-sound-note").textContent, /English/);
  assert.match(form.querySelector(".phone-sound-note").textContent, /without the room/);
  // The route preview names the sound the phone actually plays with rooms hidden.
  assert.match(form.querySelector(".routing-preview").textContent, /Ordinary alert · Water detected · Alexa \(English\) · from this group/);
  assert.doesNotMatch(form.querySelector(".routing-preview").textContent, /sink/i);
  panel.remove();
});

test("Android shows the channel AlarmMesh uses, where to change its sound and the default origin", () => {
  const {panel, root, transport} = setup("nl"), {data, group} = soundData("co", "carbon_monoxide", "android");
  transport.callbacks.at(-1)(data);
  panel.openDialog({kind:"hazardRouting", mode:"group", hazard:"co", group});
  const form = root.querySelector(".hazard-routing");
  assert.ok(form.querySelector(".phone-ios").hidden); assert.equal(form.querySelector(".phone-android").hidden, false);
  assert.equal(form.querySelector(".phone-channel").textContent, "AlarmMesh gebruikt het meldingskanaal General.");
  assert.match(form.querySelector(".phone-channel-help").textContent, /Companion|instellingen/i);
  assert.match(form.querySelector(".phone-profile summary").textContent, /uit het standaardprofiel/);
  const critical = form.querySelector('[name="phone-critical"]');
  critical.checked = true; critical.dispatchEvent(new Event("change", {bubbles:true}));
  assert.equal(form.querySelector(".phone-channel").textContent, "AlarmMesh gebruikt het meldingskanaal alarm_stream.");
  assert.match(form.querySelector(".phone-profile summary").textContent, /Android · Kritieke melding · kanaal: alarm_stream · uit deze groep/);
  panel.remove();
});

function wordsData() {
  const data = featureData();
  data.alert_texts = {revision:3, error:null, max_length:120};
  data.water_leak = {sources:[{key:"sink", name:"Gootsteen", area:"Keuken", state:"off", alert_text:{text:"", current:true}}], incidents:[], configured_phones:[]};
  return data;
}
function previewPhone(panel, calls) {
  panel._hass.callWS = async m => {
    calls.push(m);
    if (m.type !== "alarmmesh/alert_text_preview") return {};
    if (m.text === "Kraan dicht" && panel.data.phone_preferences?.private_alerts) return {title:"Waterlek gemeld", message:"Open het incident in AlarmMesh.", private:true, opens_incident:true};
    return {title:"Waterlek gemeld · Keuken", message:m.text ? m.text + "\nGootsteen" : "Gootsteen", private:false, opens_incident:true};
  };
}

test("detector text on phone previews live, keeps the draft through updates and saves with the revision", async () => {
  const {panel, root, transport} = setup("nl"), data = wordsData(), calls = [];
  transport.callbacks.at(-1)(data); previewPhone(panel, calls); panel.go("devices");
  const open = root.querySelector(".alert-text-open");
  assert.match(open.getAttribute("aria-label"), /Tekst op telefoon · Gootsteen/);
  open.click(); await tick();
  let dialog = root.querySelector("dialog");
  assert.deepEqual(calls.map(c => [c.type, c.text]), [["alarmmesh/alert_text_preview", ""]]);
  assert.equal(dialog.querySelector(".phone-alert strong").textContent, "Waterlek gemeld · Keuken");
  assert.equal(dialog.querySelector(".alert-text-save").disabled, true);
  const input = dialog.querySelector('[name="alert-text"]');
  input.value = "Kraan  dicht"; input.dispatchEvent(new Event("input"));
  assert.equal(dialog.querySelector(".alert-text-count").textContent, "12/120 tekens");
  await new Promise(resolve => setTimeout(resolve, 300));
  assert.deepEqual(calls.at(-1), {type:"alarmmesh/alert_text_preview", kind:"water", source:"sink", text:"Kraan dicht"});
  assert.equal(dialog.querySelector(".phone-alert span").textContent, "Kraan dicht\nGootsteen");
  assert.match(dialog.querySelector(".alert-preview small").textContent, /Tikken opent dit incident/);
  transport.callbacks.at(-1)(wordsData()); await tick();
  dialog = root.querySelector("dialog");
  assert.equal(dialog.querySelector('[name="alert-text"]').value, "Kraan  dicht");
  assert.equal(dialog.querySelector(".phone-alert span").textContent, "Kraan dicht\nGootsteen");
  const before = calls.length;
  dialog.querySelector(".alert-text-save").click(); await tick();
  assert.deepEqual(calls.slice(before), [{type:"alarmmesh/alert_text", kind:"water", source:"sink", text:"Kraan dicht", revision:3}]);
  assert.equal(dialog.querySelector(".alert-text-status").textContent, "Tekst opgeslagen.");
  // Hidden names and rooms: the preview is asked again and shows only the general alert.
  const hidden = wordsData(); hidden.alert_texts.revision = 4; hidden.water_leak.sources[0].alert_text = {text:"Kraan dicht", current:true};
  hidden.phone_preferences = {private_alerts:true};
  transport.callbacks.at(-1)(hidden); await tick(); await tick();
  dialog = root.querySelector("dialog");
  assert.equal(dialog.querySelector(".phone-alert span").textContent, "Open het incident in AlarmMesh.");
  assert.ok(dialog.querySelector(".phone-alert").classList.contains("private"));
  assert.match(dialog.querySelector(".alert-preview small").textContent, /Verberg namen en ruimtes staat aan/);
  panel.remove();
  const list = setup("nl"); list.transport.callbacks.at(-1)(hidden); list.panel.go("devices");
  assert.match(list.root.querySelector(".alert-text-current").textContent, /Tekst op telefoon: Kraan dicht/);
  list.panel.remove();
});

test("smoke detector dialog offers its text field, warns about a replaced detector and hides without identity", async () => {
  const {panel, root, transport} = setup("en"), data = wordsData(), calls = [];
  data.sources[0].alert_text = {text:"Kids sleep upstairs", current:false};
  data.sources[1].alert_text = null;
  transport.callbacks.at(-1)(data); previewPhone(panel, calls);
  panel.openDialog({kind:"source", id:data.sources[0].entity_id}); await tick();
  const box = root.querySelector('dialog [data-section="alert-text"]');
  assert.match(box.textContent, /The old text “Kids sleep upstairs” is no longer used/);
  const input = box.querySelector('[name="alert-text"]');
  assert.equal(input.value, ""); assert.equal(box.querySelector(".alert-text-save").disabled, false);
  [...box.querySelectorAll("button")].find(b => b.textContent === "Use the old text again").click();
  assert.equal(input.value, "Kids sleep upstairs");
  panel.closeDialog(); panel.openDialog({kind:"source", id:data.sources[1].entity_id}); await tick();
  assert.equal(root.querySelector('dialog [data-section="alert-text"]'), null);
  panel.remove();
});

test("the saved message shows even when the saved update redraws the dialog first", async () => {
  const {panel, root, transport} = setup("nl"), data = wordsData(), calls = [];
  transport.callbacks.at(-1)(data); previewPhone(panel, calls);
  panel.openDialog({kind:"alertText", hazard:"water", id:"sink"}); await tick();
  const input = root.querySelector('dialog [name="alert-text"]');
  input.value = "Kraan dicht"; input.dispatchEvent(new Event("input"));
  const saved = wordsData(); saved.alert_texts.revision = 4; saved.water_leak.sources[0].alert_text = {text:"Kraan dicht", current:true};
  const preview = panel._hass.callWS;
  panel._hass.callWS = async m => { if (m.type === "alarmmesh/alert_text") { transport.callbacks.at(-1)(saved); return {}; } return preview(m); };
  root.querySelector("dialog .alert-text-save").click(); await tick(); await tick();
  assert.equal(root.querySelector("dialog .alert-text-status").textContent, "Tekst opgeslagen.");
  assert.equal(root.querySelector('dialog [name="alert-text"]').value, "Kraan dicht");
  assert.equal(root.querySelector("dialog .alert-text-save").disabled, true);
  panel.remove();
});

test("water group previews the valve before save and in silent practice", async () => {
  for (const language of ["en","nl"]) {
    const {panel,root,transport,calls} = setup(language), data = normal();
    const binding = {target:"valve.main",identity:"main"};
    data.valve_choices = [{name:"Main valve",area:"Utility",binding}];
    data.water_leak = {sources:[{key:"washer",name:"Laundry",state:"off"}],incidents:[],configured_phones:[]};
    data.phone_preferences = {profiles:{},inherited:{}};
    data.routing_revision = 0;
    transport.callbacks.at(-1)(data);
    panel.openDialog({kind:"hazardRouting",mode:"group",hazard:"water"});
    const form = root.querySelector(".hazard-routing");
    form.querySelector('input[type="text"]').value = "Laundry group";
    const choices = [...form.querySelectorAll('input[type="checkbox"]')];
    assert.deepEqual(choices.map(c => c.checked),[false,false]);
    for (const c of choices) c.checked = true;
    form.dispatchEvent(new Event("submit",{cancelable:true}));
    assert.match(form.querySelector(".group-review .routing-preview").textContent,/Laundry.*Main valve.*Utility.*valve\.main/);
    form.querySelector(".save-reviewed-group").click();
    await tick();
    assert.deepEqual(calls[0].valves,[binding]);
    data.hazard_groups = [{...calls[0],id:"water-group"}];
    transport.callbacks.at(-1)(data);
    panel.openDialog({kind:"coDrill",hazard:"water",id:"washer"});
    assert.match(root.querySelector("dialog").textContent,/Main valve/);
    panel.closeDialog();
    panel.go("groups");
    assert.equal(root.querySelector(".hazard-group").dataset.state,"ok");
    data.water_leak.incidents = [{id:"water-1",source:"washer",name:"Laundry",status:"cleared",
      started:"2026-12-10T12:00:00Z",ended:"2026-12-10T12:01:00Z",phones:{},
      valves:[{binding,events:[{result:"valve_sent",observed_at:"2026-12-10T12:00:01Z"},
        {result:"valve_confirmed",observed_at:"2026-12-10T12:00:05Z"}]}]}];
    transport.callbacks.at(-1)(data);
    panel.go("activity");
    const log = root.querySelector(".activity-list").textContent;
    assert.match(log,/Sluitopdracht verstuurd|Close request sent/);
    assert.match(log,/Sluiten bevestigd|Closure confirmed/);
    assert.match(log,/valve.main/);
    const [original] = data.water_leak.incidents;
    const [action] = original.valves;
    action.incident = original.id;
    data.water_leak.incidents.push({...original, id:"water-2"});
    for (const [result, message] of [
      ["valve_failed", /Sluiten mislukt|Close failed/],
      ["valve_unconfirmed", /Sluiten onbevestigd|Closure unconfirmed/],
      ["valve_lost", /verbinding verbroken|connection lost/],
      ["valve_timeout", /geen antwoord|no response/]
    ]) {
      action.events[1].result = result;
      transport.callbacks.at(-1)(data);
      const text = root.querySelector(".activity-list").textContent;
      assert.match(text, message);
      assert.equal(text.match(/Sluitopdracht verstuurd|Close request sent/g)?.length, 1);
    }
    assert.equal(calls.length,1);
    panel.remove();
  }
});

test("heat and smoke groups offer only profiled sirens and preserve separate origins", async () => {
  for (const language of ["en","nl"]) {
    const {panel,root,transport,calls} = setup(language), data = linkedData();
    const heat = {key:"heat1", entity_id:"binary_sensor.heat", name:"Laundry",state:"off",
      capability:{status:"linkable", controls:[{source:"binary_sensor.heat",target:"siren.heat",profile:"ias_mqtt",identity:"c".repeat(64)}]}};
    data.heat = {sources:[heat,{key:"heat2",name:"No siren",state:"off"}],incidents:[],configured_phones:[]};
    data.incident = {active_sources:[], targets:[{source:"binary_sensor.simulation_b",status:"sent",origins:["heat1"]}]};
    transport.callbacks.at(-1)(data);
    const notice = root.querySelector(".incident").textContent;
    assert.doesNotMatch(notice, /Rookincident|Smoke incident/);
    assert.match(notice, /(?:Heat|Hitte) · Laundry/);
    data.phone_preferences = {profiles:{},inherited:{}};
    data.routing_revision = 0;
    transport.callbacks.at(-1)(data);
    panel.openDialog({kind:"hazardRouting",mode:"group",hazard:"heat"});
    const form = root.querySelector(".hazard-routing");
    form.querySelector('input[type="text"]').value = "Laundry group";
    const choices = [...form.querySelectorAll('input[type="checkbox"]')];
    assert.deepEqual(choices.map(c => c.checked),[false,false,false]);
    choices[0].checked = choices[2].checked = true;
    form.dispatchEvent(new Event("submit",{cancelable:true}));
    assert.match(form.querySelector(".group-review .routing-preview").textContent,/Laundry.*Detector B/);
    form.querySelector(".save-reviewed-group").click();
    await tick();
    assert.deepEqual(calls[0].members,["heat1"]);
    assert.equal(calls[0].sirens[0].target,"siren.simulation_b");
    data.hazard_groups = [{...calls[0],id:"heat-group"}];
    transport.callbacks.at(-1)(data);
    panel.openDialog({kind:"coDrill",hazard:"heat",id:"heat1"});
    assert.match(root.querySelector("dialog").textContent,/Detector B/);
    assert.equal(calls.length,1);
    panel.closeDialog();
    panel.openDialog({kind:"edit",group:null});
    const smoke = root.querySelector("dialog form");
    smoke.querySelector("#group-name").value = "Reverse";
    smoke.querySelector('[name="member"]').checked = true;
    smoke.querySelector('[name="link-enabled"]').checked = true;
    const targets = smoke.querySelectorAll('[name="link-target"]');
    assert.equal(targets.length,3);
    targets[2].checked = true;
    smoke.dispatchEvent(new Event("submit",{cancelable:true}));
    assert.match(smoke.querySelector(".link-confirmation").textContent,/Detector A → Laundry/);
    smoke.querySelector(".confirm-ack").checked = true;
    smoke.querySelector(".confirm-linking").click();
    await tick();
    assert.deepEqual(calls[1].members,[source.entity_id]);
    assert.deepEqual(calls[1].linking.bindings,heat.capability.controls);
    panel.remove();
  }
});

test("home floor opens a scoped detector list and quiet measurements never imply recovery", () => {
  const {panel, root, transport, calls} = setup("nl");
  const data = normal(), floor = {id:"upper", name:"Boven", level:1};
  data.heat = {sources:[{key:"heat", name:"Droogkast", area:"Wasruimte", floor, state:"off"}],incidents:[]};
  transport.callbacks.at(-1)(data);
  assert.match(root.querySelector(".floor-overview").textContent, /Geen hittealarm/);
  root.querySelector(".floor-link").click();
  assert.equal(panel.page, "devices");
  assert.equal(panel.deviceFilters.floor, "upper");
  assert.equal(root.querySelectorAll(".source-entry").length, 1);
  assert.match(root.querySelector(".reading-open").textContent, /Droogkast/);
  root.querySelector(".reading-open").click();
  assert.equal(panel.detail.kind,"hazardSource");
  assert.match(root.querySelector(".detector-technical").textContent,/Boven/);
  assert.deepEqual(calls, []);
  panel.remove();
});

test("identical snapshots reuse the main view and an open maintenance row survives a new reading", () => {
  const {panel,root,transport} = setup(), data = featureData();
  transport.callbacks.at(-1)(data);
  panel.go("maintenance");
  const main = root.querySelector("main");
  transport.callbacks.at(-1)(structuredClone(data));
  assert.equal(root.querySelector("main"), main);
  const old = root.querySelector("details.maintenance-device");
  old.open = true;
  old.setAttribute("open","");
  data.sources[1].status = "UNREACHABLE";
  transport.callbacks.at(-1)(data);
  assert.equal(root.querySelector('details[data-source="'+old.dataset.source+'"]').open, true);
  panel.remove();
});

test("an interrupted leak group keeps its uncommitted choices through an alarm and loses them on account switch", async () => {
  const {panel, root, transport, calls} = setup("nl");
  panel.hass = {...panel._hass, user:{is_admin:true,id:"first"}};
  const data = normal();
  data.water_leak = {sources:[{key:"washer",name:"Wasmachine",state:"off"}],incidents:[],configured_phones:[]};
  data.phone_preferences = {profiles:{},inherited:{}};
  data.routing_revision = 0;
  transport.callbacks.at(-1)(data);
  panel.go("groups");
  panel.openDialog({kind:"hazardRouting",mode:"group",hazard:"water"});
  const form = root.querySelector(".hazard-routing");
  form.querySelector('input[type="text"]').value = "Mijn concept";
  form.querySelector('input[type="checkbox"]').checked = true;
  transport.event("disconnected");
  assert.ok(form.querySelector('button[type="submit"]').disabled);
  transport.event("ready"); await tick();
  data.sources[0].status = data.result.smoke = "SMOKE_REPORTED";
  transport.callbacks.at(-1)(data);
  root.querySelector(".recovery-smoke .incident-link").click();
  assert.equal(panel.page,"incidents");
  assert.equal(root.querySelector("dialog"),null);
  root.querySelector(".resume-editor").click();
  assert.equal(root.querySelector(".hazard-routing"), form);
  assert.equal(form.querySelector('input[type="text"]').value, "Mijn concept");
  assert.ok(form.querySelector('input[type="checkbox"]').checked);
  root.querySelector(".recovery-smoke .incident-link").click();
  panel.hass = {...panel._hass, user:{is_admin:true,id:"second"}};
  transport.callbacks.at(-1)(data);
  assert.equal(root.querySelector(".resume-editor"),null);
  assert.equal(panel.suspended,null);
  assert.deepEqual(calls,[]);
  panel.remove();
});

test("practice is searchable within the visit without persisting an event or dispatching a service", () => {
  const {panel,root,transport,calls} = setup("en");
  const data = normal();
  data.water_leak={sources:[{key:"washer",name:"Washing machine",state:"off"}], incidents:[]};
  transport.callbacks.at(-1)(data);
  panel.openDialog({kind:"coDrill",hazard:"water",id:"washer"});
  panel.go("activity");
  const q = root.querySelector('[name="activity-q"]');
  q.value = "washing"; q.dispatchEvent(new Event("input"));
  const practice = root.querySelector('.activity-row[data-category=practice]');
  assert.match(practice.textContent, /Silent practice.*Water leak.*Washing machine/);
  practice.click();
  assert.match(root.querySelector("dialog").textContent,/Only visible during this visit/);
  assert.deepEqual(calls,[]);
  panel.remove();
  assert.equal(panel.practices.length,0);
});

// The phone list and live examples are simulated, read-only views of real choices.
test("phone views keep disabled smoke, unused defaults and missing phones distinct", () => {
  for (const language of ["nl","en"]) {
    const {panel, root, calls, transport} = setup(language);
    const {data, group, target} = soundData("water", "water_leak", "ios", iosProfile("alarm.caf"));
    data.automation.settings.recipients = [{service:target, enabled:true}];
    data.automation.recipients.push({service:"mobile_app_spare", name:"Spare"});
    data.water_leak.configured_phones = [target];
    group.phones.push("mobile_app_missing");
    transport.callbacks.at(-1)(data); panel.go("phones");
    assert.ok(root.querySelector('.phone-kind[data-kind=smoke]').textContent.includes(panel.t.smokePhonesOff));
    assert.ok(root.querySelector('.phone-kind[data-kind=water]').textContent.includes(panel.t.phoneNoSources));
    const byDevice = root.querySelector(".phone-tab[data-mode=device]");
    byDevice.click();
    assert.equal(byDevice.getAttribute("aria-pressed"), "true");
    const devices = [...root.querySelectorAll(".phone-kind")];
    assert.equal(devices.length, 3);
    assert.equal(devices[0].querySelectorAll(".phone-shortcut").length, 3);
    assert.ok(devices[0].textContent.includes(panel.t.phoneFromGroup));
    assert.ok(devices[1].textContent.includes(panel.t.phoneRoutesEmpty));
    assert.ok(devices[2].textContent.includes(panel.t.recipient_unavailable));
    const field = root.querySelector(".phone-filter input");
    field.value = "zOlDeR"; field.dispatchEvent(new Event("input"));
    assert.equal(root.querySelectorAll(".phone-shortcut").length, 2);
    field.value = "never-here"; field.dispatchEvent(new Event("input"));
    assert.equal(root.querySelector(".phone-empty").textContent, panel.t.phoneNoRouteMatch);
    assert.deepEqual(calls, []); panel.remove();
  }
});

test("phone sound shortcut opens the right shared profile, keeps smoke off and sends nothing", async () => {
  const {panel, root, calls, transport} = setup("nl"), data = phoneData();
  const id = "mobile_app_android", first = data.automation.recipients[0].service;
  data.automation.recipients.push({service:id, name:data.automation.recipients[0].name});
  data.automation.phone_metadata[id] = {platform:"android", origin:"metadata", identity:"c".repeat(64)};
  data.automation.settings.recipients = [{service:first, enabled:true}, {service:id, enabled:true}];
  data.alert_texts = {revision:2, max_length:120};
  data.sources[0].alert_text = {text:"Watch the stairs", current:true};
  panel._hass.callWS = async request => {
    calls.push(request);
    return {title:"Smoke", message:request.text || "Alarm", private:false, opens_incident:true};
  };
  transport.callbacks.at(-1)(data);
  root.querySelector('[data-task="phones"]').click();
  const links = root.querySelectorAll(".phone-shortcut");
  assert.notEqual(links[0].querySelector("strong").textContent, links[1].querySelector("strong").textContent);
  links[1].click(); await tick();
  const profile = root.querySelectorAll(".phone-profile")[1];
  assert.equal(profile.open, true);
  assert.equal(profile.querySelector(".phone-example").dataset.platform, "android");
  assert.match(profile.querySelector(".phone-example").textContent, /Watch the stairs/);
  assert.match(profile.querySelector(".phone-example-sound").textContent, /General/);
  assert.equal(profile.querySelector(".phone-example-state").textContent, panel.t.phoneAutomaticOff);
  const critical = profile.querySelector("[name=phone-critical]");
  critical.checked = true; critical.dispatchEvent(new Event("change", {bubbles:true}));
  assert.match(profile.querySelector(".phone-example-sound").textContent, /alarm_stream/);
  assert.equal(root.querySelector("[name=notifications-enabled]").checked, false);
  assert.deepEqual(calls.map(c => c.type), ["alarmmesh/alert_text_preview"]);
  panel.remove();
});

test("phone example selection never creates a group override or uses a replaced detector's old text", async () => {
  const {panel, root, calls, transport} = setup("en"), {data, group, target} = soundData("water", "water_leak");
  data.alert_texts = {revision:1, max_length:120};
  data.phone_preferences = {profiles:{}, inherited:{water:{[target]:iosProfile("default")}}};
  data.water_leak.sources[0].alert_text = {current:true, text:"Laundry"};
  data.water_leak.sources.push({key:"new", name:"Sink", area:"Kitchen", state:"off", alert_text:{current:false, text:"Old address"}});
  group.members.push("new");
  panel._hass.callWS = async request => {
    calls.push(request);
    return {title:"Leak", message:request.text || "Water", private:false, opens_incident:true};
  };
  transport.callbacks.at(-1)(data); panel.go("phones");
  root.querySelector(".phone-tab[data-mode=device]").click();
  root.querySelector(".phone-shortcut").click(); await tick();
  assert.equal(panel.detail.group.id, "attic");
  assert.equal(root.querySelector(".phone-example").dataset.platform, "ios");
  assert.equal(root.querySelector(".phone-alert span").textContent, "Laundry");
  const source = root.querySelector(".phone-example select");
  choose(source, "new"); await tick();
  assert.equal(root.querySelector(".phone-alert span").textContent, "Water");
  assert.deepEqual(calls.map(c => [c.type, c.source, c.text]),
    [["alarmmesh/alert_text_preview","watch","Laundry"], ["alarmmesh/alert_text_preview","new",""]]);
  assert.ok(root.querySelector(".phone-profile summary").textContent.includes(panel.t.soundFrom_default));
  const form = root.querySelector(".hazard-routing");
  form.dispatchEvent(new Event("submit", {cancelable:true}));
  form.querySelector(".save-reviewed-group").click(); await tick();
  assert.equal(calls.at(-1).type, "alarmmesh/hazard_routing");
  assert.equal(calls.at(-1).phone_profiles, undefined);
  panel.remove();
});

test("phone preview rejects late room details, switches the spoken room and clears on disconnect", async () => {
  const {panel, root, calls, transport} = setup("en");
  const {data} = soundData("water", "water_leak", "ios", iosProfile(sinkVoice));
  data.alert_texts = {revision:1, max_length:120};
  data.water_leak.sources[0].alert_text = {current:true, text:"My own words"};
  data.phone_preferences = {private_alerts:false};
  let delayed;
  panel._hass.callWS = async request => {
    calls.push(request);
    if (!request.text) return {title:"Leak", message:"Open AlarmMesh", private:true, opens_incident:true};
    return new Promise(resolve => { delayed = resolve; });
  };
  transport.callbacks.at(-1)(data); panel.go("phones");
  root.querySelector('.phone-kind[data-kind=water] .phone-shortcut').click(); await tick();
  const preview = root.querySelector(".phone-example");
  const hidden = structuredClone(data); hidden.phone_preferences.private_alerts = true;
  transport.callbacks.at(-1)(hidden); await tick();
  assert.equal(preview.querySelector(".phone-alert span").textContent, "Open AlarmMesh");
  delayed({title:"Kitchen", message:"My own words", private:false}); await tick();
  assert.doesNotMatch(preview.textContent, /kitchen|sink|my own words/i);
  assert.match(preview.querySelector(".phone-example-sound").textContent, /Alexa/);
  assert.equal(root.querySelector("[name=phone-sound]").value, sinkVoice);
  assert.deepEqual(calls.map(c => [c.type, c.text]), [["alarmmesh/alert_text_preview","My own words"], ["alarmmesh/alert_text_preview",""]]);
  transport.event("disconnected"); await tick();
  assert.doesNotMatch(preview.textContent, /Open AlarmMesh/);
  panel.remove();
});

test("phone preview resolves overlap once, prioritising critical alerts before explicit group settings", async () => {
  const {panel, root, calls, transport} = setup("nl");
  const {data, group, target} = soundData("water", "water_leak", "ios", iosProfile("alarm.caf", {critical:false, sound_source:"imported"}));
  data.alert_texts = {revision:1, max_length:120};
  data.phone_preferences = {profiles:{water:{[target]:iosProfile(waterVoice)}}};
  data.hazard_groups.push({kind:"water", name:"Overlap", id:"also", members:group.members, phones:[target]});
  previewPhone(panel, calls);
  transport.callbacks.at(-1)(data); panel.go("phones");
  root.querySelector('.phone-kind[data-kind=water] .phone-shortcut').click(); await tick();
  const sound = root.querySelector(".phone-example-sound");
  assert.match(sound.textContent, /Kritieke melding.*Alexa/);
  const critical = root.querySelector("[name=phone-critical]");
  critical.checked = true; critical.dispatchEvent(new Event("change", {bubbles:true}));
  assert.match(sound.textContent, /Kritieke melding.*Alarm · 80%/);
  assert.doesNotMatch(sound.textContent, /Alexa/);
  assert.deepEqual(calls.map(c => c.type), ["alarmmesh/alert_text_preview"]);
  panel.remove();
});

test("group routes show real recipients and enabled actions, searchable after a live update", () => {
  const {panel, root, calls, transport} = setup("nl");
  const data = featureData();
  const ids = data.sources.map(s => s.entity_id);
  const control = data.sources[1].capability.controls[0], script = data.automation.scripts[0];
  data.groups = [{id:"stairs", name:"Trap", members:ids, origins:[ids[0]], unselected:[], result:data.result,
    linking:{enabled:false, bindings:[control]}, actions:{enabled:true, start:[script], recovery:[]}}];
  data.automation.settings.recipients = [{service:"mobile_app_simulated_phone",enabled:true}];
  const binding = {target:"valve.main",identity:"main"};
  data.valve_choices = [{name:"Hoofdkraan",area:"Bijkeuken",binding}];
  data.water_leak = {configured_phones:[], sources:[{key:"wash", name:"Café",state:"off"}],incidents:[]};
  data.hazard_groups = [{id:"leak",kind:"water",name:"Beneden",members:["wash"],phones:[],valves:[binding]},
    {id:"old",kind:"water",name:"Verdwenen",members:["absent"],phones:[]}];
  transport.callbacks.at(-1)(data); panel.go("groups");
  assert.match(root.querySelector(".smoke-group .group-starters").textContent,/1 van 2/);
  assert.match(root.querySelector('[data-sticky="group-linking-stairs"]').textContent,/Uit/);
  assert.doesNotMatch(root.querySelector('[data-sticky="group-linking-stairs"]').textContent,/Detector B/);
  assert.match(root.querySelector('[data-sticky="group-scripts-stairs"]').textContent,/SIMULATED action/);
  assert.doesNotMatch(root.querySelector('.smoke-group [data-list="phones"]').textContent,/SIMULATED phone/);
  assert.equal(root.querySelector(".hazard-group:last-child").dataset.state,"fault");
  const search = root.querySelector(".group-filter input");
  search.value = "cafe hoofdkraan"; search.dispatchEvent(new Event("input"));
  const names = () => [...root.querySelectorAll(".group-card")].filter(card => !card.hidden).map(card => card.querySelector("h3").textContent);
  assert.deepEqual(names(),["Beneden"]);
  transport.callbacks.at(-1)(structuredClone(data));
  assert.deepEqual(names(),["Beneden"]);
  root.querySelector(".group-reset").click(); assert.equal(names().length,3);
  root.querySelector(".smoke-group .group-starters").click();
  assert.ok(root.querySelector(".origins-option").open);
  assert.equal(root.querySelector(".linking-option").open,false);
  root.querySelector('[data-jump="linking"]').click();
  assert.ok(root.querySelector(".linking-option").open);
  assert.equal(root.querySelector('[name="link-enabled"]').checked,false);
  assert.deepEqual(calls,[]); panel.remove();
});

test("filtered group selection is scoped to visible rows and never bulk-selects outputs", async () => {
  const {panel, root, calls, transport} = setup("en");
  const data = featureData();
  data.water_leak = {configured_phones:[], sources:Array.from({length:12},(_,i) =>
    ({key:"sensor-"+i, name:"Leak "+i,area:i<5?"Kitchen":"Bath",state:"off"})), incidents:[]};
  data.valve_choices = Array.from({length:6},(_,i) => ({name:"Valve "+i, binding:{identity:"id"+i,target:"valve.v"+i}}));
  const group = {kind:"water", name:"Downstairs",id:"demo",members:["sensor-10","missing"],phones:[]};
  data.hazard_groups = [group]; data.routing_revision = 3;
  transport.callbacks.at(-1)(data);
  panel.openDialog({kind:"hazardRouting", mode:"group",hazard:"water",group});
  const form = root.querySelector("dialog .group-editor"), picker = form.querySelector(".group-members");
  const search = picker.querySelector('input[type="search"]');
  const filter = text => { search.value = text; search.dispatchEvent(new Event("input")); };
  const selected = () => [...picker.querySelectorAll('.check input')].filter(input => input.checked).map(input => input.value);
  const bulk = picker.querySelector(".group-bulk");
  assert.equal(form.querySelector(".group-outputs .group-bulk"),null);
  assert.equal(picker.querySelector(".group-picker-more").hidden,false);
  filter("Kitchen"); bulk.click();
  assert.deepEqual(selected(), ["sensor-0","sensor-1","sensor-2","sensor-3","sensor-4","sensor-10","missing"]);
  assert.match(form.querySelector(".routing-preview").textContent,/Leak 4/);
  bulk.click(); assert.deepEqual(selected(),["sensor-10","missing"]);
  filter(""); picker.querySelector(".picker-selected").click();
  assert.equal(picker.querySelectorAll(".check:not([hidden])").length,2);
  form.dispatchEvent(new Event("submit",{cancelable:true}));
  assert.deepEqual(calls,[]);
  form.querySelector(".save-reviewed-group").click(); await tick();
  assert.deepEqual(calls[0].members,group.members); assert.equal(calls[0].valves,undefined);
  panel.remove();
});

test("a target replacement during group review invalidates approval even if the old device returns", async () => {
  for (const kind of ["water","heat"]) {
    const {panel, root, calls, transport} = setup("en");
    const data = featureData(), key = kind === "water" ? "water_leak" : "heat";
    data[key] = {configured_phones:[],sources:[{key:"watch",name:"Laundry",state:"off"}],incidents:[]};
    data.valve_choices = [{name:"Valve A",binding:{target:"valve.a",identity:"a".repeat(64)}}];
    data.hazard_groups = []; data.routing_revision = 8;
    transport.callbacks.at(-1)(data);
    panel.openDialog({kind:"hazardRouting",mode:"group",hazard:kind});
    const form = root.querySelector("dialog .group-editor");
    form.querySelector("#group-name").value = "Laundry";
    for (const box of form.querySelectorAll(".group-members .check input, .group-outputs .check input")) box.checked = true;
    form.dispatchEvent(new Event("submit",{cancelable:true}));
    const checked = form.querySelector(".save-reviewed-group");
    assert.ok(checked && !checked.disabled);
    const changed = structuredClone(data);
    if (kind === "water") changed.valve_choices[0].binding.identity = "b".repeat(64);
    else changed.sources[1].capability.controls[0].identity = "b".repeat(64);
    transport.callbacks.at(-1)(changed); transport.callbacks.at(-1)(data);
    assert.ok(checked.disabled);
    assert.match(form.querySelector(".group-review [role=alert]").textContent,/changed/);
    checked.click(); await tick(); assert.deepEqual(calls,[]);
    form.querySelector(".group-review button").click();
    assert.equal(form.querySelector("#group-name").value,"Laundry");
    form.dispatchEvent(new Event("submit",{cancelable:true}));
    form.querySelector(".save-reviewed-group").click(); await tick();
    assert.equal(calls.length,1); assert.equal(calls[0].kind,kind);
    panel.remove();
  }
});

test("same-named replacement valve requires explicit removal of the earlier assignment", async () => {
  const {panel, root, calls, transport} = setup();
  const data = featureData(), binding = {target:"valve.main",identity:"new"};
  const group = {kind:"water", id:"leaks", name:"Laundry",members:["sink"],phones:[],valves:[{...binding,identity:"old"}]};
  data.water_leak = {configured_phones:[],sources:[{key:"sink",name:"Sink",state:"off"}],incidents:[]};
  data.valve_choices = [{name:"Main valve",area:"Utility",binding}];
  data.hazard_groups = [group]; data.routing_revision = 0;
  transport.callbacks.at(-1)(data);
  panel.openDialog({kind:"hazardRouting",mode:"group",hazard:"water",group});
  const form = root.querySelector("dialog .group-editor");
  const [next, old] = form.querySelectorAll(".group-outputs .check input");
  assert.equal(old.checked,true); assert.equal(next.checked,false);
  next.checked = true;
  form.dispatchEvent(new Event("submit",{cancelable:true}));
  assert.equal(form.querySelector(".group-review"),null);
  assert.match(form.querySelector(".form-error").textContent,/one control/);
  old.checked = false;
  form.dispatchEvent(new Event("submit",{cancelable:true}));
  assert.match(form.querySelector(".group-review").textContent,/Main valve.*Utility/);
  form.querySelector(".save-reviewed-group").click(); await tick();
  assert.deepEqual(calls[0].valves,[binding]); panel.remove();
});

test("low battery changes the home status but never invents an alarm", () => {
  const {panel,root,transport} = setup("nl"), data = featureData();
  data.sources[0].capability.details = {maintenance:{battery_percent:9}};
  transport.callbacks.at(-1)(data);
  const board = root.querySelector(".status-board");
  assert.equal(board.dataset.state, "attention");
  assert.equal(board.dataset.tone, "care");
  assert.equal(board.querySelector("h2").textContent, "Geen alarm gemeld");
  assert.match(board.querySelector(".situation-label").textContent,/Vraagt aandacht/);
  board.querySelector(".home-care button").click();
  assert.equal(panel.detail.id, data.sources[0].entity_id);
  panel.remove();
});

test("valve progress uses a name only for the same registered identity", () => {
  const {panel,root,transport,calls} = setup("en"), data = normal();
  const binding = {target:"valve.main",identity:"id1"};
  data.valve_choices = [{name:"Main stopcock",area:"Utility",binding}];
  const row = {id:"water-1", source:"sink", name:"Sink", area:"Kitchen", status:"active", phones:{},
    started:"2026-01-02T03:04:05Z",valves:[{binding,events:["valve_sent","valve_unconfirmed"].map(result => ({result,observed_at:"2026-01-02T03:04:09Z"}))}]};
  data.water_leak = {sources:[{key:"sink",name:"Sink",state:"on"}],incidents:[row]};
  transport.callbacks.at(-1)(data);
  panel.linkedIncident = row.id;
  panel.go("incidents");
  assert.match(root.querySelector(".valve-progress").textContent, /Main stopcock.*Close request sent.*Closure unconfirmed/);
  data.valve_choices = [{name:"New valve",binding:{...binding,identity:"id2"}}];
  transport.callbacks.at(-1)(data);
  assert.equal(root.querySelector(".valve-progress h3").textContent,"valve.main");
  panel.go("activity");
  assert.doesNotMatch(root.querySelector(".activity-list").textContent,/New valve/);
  assert.deepEqual(calls,[]);
  panel.remove();
});

test("compact group routes keep individual disclosures and direct shortcuts across live updates", () => {
  const {panel, root, calls, transport} = setup("nl");
  const data = featureData();
  const members = data.sources.map(source => source.entity_id);
  data.groups = ["one","two"].map(id => ({
    id, name:id, members, origins:[members[0]], unselected:[], result:data.result,
    linking:{enabled:false, bindings:[]}, actions:{enabled:false, start:[], recovery:[]},
  }));
  transport.callbacks.at(-1)(data); panel.go("groups");
  const cards = () => [...root.querySelectorAll(".smoke-group")];
  const toggle = i => cards()[i].querySelector(".group-expand");
  const expanded = () => cards().map(card => card.querySelector(".group-expand").getAttribute("aria-expanded"));
  assert.deepEqual(expanded(),["false","false"]);
  const shortcuts = ["members","phones","linking","scripts","origins","edit"];
  for (const key of shortcuts) {
    const link = cards()[0].querySelector('[data-sticky="group-' + key + '-one"]');
    assert.ok(link && !link.closest("[hidden]"));
  }
  assert.match(cards()[0].querySelector('[data-list="detectors"] .group-glance').textContent,/Detector A/);
  assert.doesNotMatch(cards()[0].querySelector('[data-list="detectors"] .group-glance').textContent,/Detector B/);
  toggle(0).click();
  assert.deepEqual(expanded(),["true","false"]);
  const controlled = toggle(0).getAttribute("aria-controls").split(" ");
  assert.ok(controlled.length >= 3);
  assert.ok(controlled.every(id => cards()[0].querySelector("#" + id)?.hidden === false));
  const next = structuredClone(data); next.groups.reverse(); next.sources[1].status = "UNREACHABLE";
  transport.callbacks.at(-1)(next);
  assert.deepEqual(expanded(),["false","true"]);
  assert.match(cards()[0].querySelector('[data-list="detectors"] .group-glance').textContent,/Detector B/);
  assert.equal(cards()[0].dataset.state,"fault");
  toggle(1).click();
  assert.deepEqual(expanded(),["false","false"]);
  assert.ok([...cards()[1].querySelectorAll(".group-extra")].every(node => node.hidden));
  cards()[1].querySelector('[data-list="detectors"] .group-edit-link').click();
  assert.equal(panel.detail.section,"members");
  assert.deepEqual(calls,[]); panel.remove();
});

test("compact water group shows enabled closure and unavailable targets while review retains exact bindings", async () => {
  const {panel,root,calls,transport} = setup("en");
  const {data,group} = soundData("water","water_leak");
  const binding = {target:"valve.main", identity:"c".repeat(64)};
  data.valve_choices = [{name:"Main valve",area:"Utility",binding}];
  group.valves = [binding];
  transport.callbacks.at(-1)(data); panel.go("groups");
  const action = () => root.querySelector(".hazard-group .group-effect");
  assert.equal(action().dataset.enabled,"true");
  assert.match(action().querySelector(".group-glance").textContent,/Main valve.*Utility/);
  const unavailable = structuredClone(data); unavailable.valve_choices = [];
  transport.callbacks.at(-1)(unavailable);
  assert.equal(action().dataset.stale,"true");
  assert.match(action().querySelector(".group-glance").textContent,/Check needed/);
  transport.callbacks.at(-1)(data);
  root.querySelector(".group-expand").click();
  assert.match(action().querySelector(".group-extra").textContent,/valve\.main/);
  root.querySelector(".group-expand").click();
  action().click();
  const form = root.querySelector("dialog .group-editor");
  assert.equal(panel.detail.section,"outputs");
  form.dispatchEvent(new Event("submit",{cancelable:true}));
  assert.match(form.querySelector(".group-review").textContent,/Melder.*Main valve.*valve\.main/);
  assert.deepEqual(calls,[]);
  form.querySelector(".save-reviewed-group").click(); await tick();
  assert.deepEqual(calls[0].valves,[binding]); panel.remove();
});

test("inspecting a group profile for an unchecked phone does not enable alerts or save a profile", async () => {
  const {panel,root,calls,transport} = setup("en");
  const {data,group,target} = soundData("water","water_leak");
  group.phones = []; transport.callbacks.at(-1)(data);
  panel.openDialog({kind:"hazardRouting",mode:"group",hazard:"water",group,section:"phones",focusPhone:target});
  const form = root.querySelector("dialog .group-editor");
  const settings = form.querySelector(".group-phone-settings");
  assert.ok(!settings.hidden && !settings.disabled);
  assert.equal(form.querySelector('[name="group-phone"]').checked,false);
  form.dispatchEvent(new Event("submit",{cancelable:true}));
  assert.deepEqual(calls,[]);
  form.querySelector(".save-reviewed-group").click(); await tick();
  assert.deepEqual(calls[0].phones,[]);
  assert.equal(calls[0].phone_profiles,undefined);
  panel.remove();
});

// A phone tile opens the recipient and its profile together. Opening the
// controls or editing a sound must not silently add an unselected phone.
test("unselected phone opens from either view without enabling smoke or creating a profile", async () => {
  for (const mode of ["alarm", "device"]) {
    const {panel, root, calls, transport} = setup("nl"), data = phoneData();
    const id = data.automation.recipients[0].service;
    transport.callbacks.at(-1)(data);
    root.querySelector('[data-task="phones"]').click();
    if (mode === "device") root.querySelector('.phone-tab[data-mode="device"]').click();
    const tile = root.querySelector('[data-sticky="phones-smoke-' + id + '"]');
    assert.equal(tile.dataset.state, "unselected");
    assert.ok(tile.textContent.includes(panel.t.phoneNotChosen));
    tile.click(); await tick();
    const check = root.querySelector('dialog [name="recipient"]');
    assert.equal(check.value, id); assert.equal(check.checked, false);
    assert.equal(root.querySelector("dialog .phone-profile").open, true);
    assert.equal(root.querySelector("dialog .phone-choose-warning").hidden, false);
    const critical = root.querySelector('dialog [name="phone-critical"]');
    critical.checked = true; critical.dispatchEvent(new Event("change", {bubbles:true}));
    assert.equal(check.checked, false);
    assert.equal(root.querySelector('dialog [name="notifications-enabled"]').checked, false);
    assert.deepEqual(calls, []);
    root.querySelector(".phone-form").dispatchEvent(new Event("submit", {cancelable:true}));
    await tick();
    assert.deepEqual(calls.map(c => c.type), ["alarmmesh/settings"]);
    assert.equal(calls[0].notifications.enabled, false);
    assert.deepEqual(calls[0].notifications.recipients, []);
    panel.remove();
  }
});

test("phone tiles open grouped and default sound controls and save only an explicit selection", async () => {
  for (const mode of ["alarm", "device"]) for (const grouped of [true,false]) for (const include of [false,true]) {
    const {panel, root, calls, transport} = setup("en");
    const {data, group, target} = soundData("water", "water_leak");
    group.phones = [];
    if (!grouped) data.hazard_groups = [];
    data.phone_preferences = {profiles:{}, inherited:{water:{[target]:iosProfile("default")}}};
    transport.callbacks.at(-1)(data); panel.go("phones");
    if (mode === "device") root.querySelector('.phone-tab[data-mode="device"]').click();
    const key = grouped ? "phones-group-attic-" : "phones-defaults-water-";
    const tile = root.querySelector('[data-sticky="' + key + target + '"]');
    assert.equal(tile.dataset.state, "unselected");
    tile.click(); await tick();
    const form = root.querySelector(".hazard-routing");
    const settings = form.querySelector(".group-phone-settings"), check = form.querySelector('[name="group-phone"]');
    assert.equal(settings.disabled, false); assert.equal(settings.hidden, false);
    assert.equal(settings.querySelector(".phone-profile").open, true);
    assert.equal(settings.querySelector(".phone-choose-warning").hidden, false);
    choose(settings.querySelector('[name="phone-sound"]'), waterVoice);
    assert.equal(check.value, target); assert.equal(check.checked, false);
    if (include) {
      check.checked = true; check.dispatchEvent(new Event("change", {bubbles:true}));
      assert.equal(settings.querySelector(".phone-choose-warning").hidden, true);
    }
    assert.deepEqual(calls, []);
    form.dispatchEvent(new Event("submit", {cancelable:true}));
    if (grouped) form.querySelector(".save-reviewed-group").click();
    await tick();
    assert.deepEqual(calls.map(c => c.type), ["alarmmesh/hazard_routing"]);
    assert.deepEqual(calls[0].phones, include ? [target] : []);
    assert.deepEqual(calls[0].phone_profiles, include ? {[target]:iosProfile(waterVoice)} : undefined);
    panel.remove();
  }
});

test("phone tiles distinguish active, inherited, off, unused and blocked without exposing a private voice", () => {
  const {panel, root, calls, transport} = setup("en");
  const {data, target} = soundData("water", "water_leak");
  data.automation.settings.recipients = [{service:target, enabled:true}];
  data.water_leak.configured_phones = [target];
  data.hazard_groups.find(group => group.id === "attic").name = panel.t.waterTitle;
  data.phone_preferences = {profiles:{}, private_alerts:true, inherited:{water:{[target]:iosProfile(sinkVoice)}}};
  transport.callbacks.at(-1)(data); panel.go("phones");
  for (const mode of ["alarm", "device"]) {
    root.querySelector('.phone-tab[data-mode="' + mode + '"]').click();
    const tile = prefix => root.querySelector('[data-sticky="phones-' + prefix + '-' + target + '"]');
    assert.equal(tile("smoke").dataset.state, "disabled");
    assert.equal(tile("defaults-water").dataset.state, "unused");
    const group = tile("group-attic");
    assert.equal(group.dataset.state, "active");
    assert.ok(group.textContent.includes(panel.t.phoneInherited));
    assert.ok(group.getAttribute("aria-label").includes(panel.t.waterTitle + " · Group"));
    if (mode === "device") assert.equal(group.querySelector("strong").textContent, panel.t.waterTitle + " · Group");
    assert.match(group.getAttribute("aria-label"), /Alexa/);
    assert.doesNotMatch(group.getAttribute("aria-label"), /kitchen|sink/i);
    assert.doesNotMatch(group.textContent, /Alexa|80%/);
  }
  const removed = structuredClone(data);
  removed.water_leak.sources = [];
  transport.callbacks.at(-1)(removed);
  const selector = '[data-sticky="phones-group-attic-' + target + '"]';
  assert.equal(root.querySelector(selector).dataset.state, "unused");
  const missing = structuredClone(data);
  missing.automation.recipients = [];
  transport.callbacks.at(-1)(missing);
  assert.equal(root.querySelector(selector).dataset.state, "blocked");
  assert.deepEqual(calls, []); panel.remove();
});

test("single-room Home opens each reading directly and retains the complete directory", () => {
  const {panel,root,transport,calls}=setup("nl"), data=normal();
  data.rooms=[];
  data.heat={sources:Array.from({length:6},(_,i)=>({key:"heat-"+i,name:"Heat "+i,state:"off",groups:[]})),incidents:[]};
  transport.callbacks.at(-1)(data);
  assert.equal(root.querySelectorAll(".single-room .floor-room").length,5);
  root.querySelector('[data-sticky="home-reading-heat-heat-2"]').click();
  assert.equal(panel.detail.id,"heat-2");
  panel.closeDialog();
  root.querySelector('[data-sticky="all-room-readings"]').click();
  assert.match(root.querySelector("dialog").textContent,/Heat 5/);
  assert.match(root.querySelector("dialog").textContent,/Detector A/);
  assert.deepEqual(calls,[]);
  panel.remove();
});

test("offline report retains the active incident when its sensor has become unavailable", () => {
  const {panel,transport,root,calls}=setup("nl"), data=normal();
  data.heat={sources:[{key:"heat",name:"Droogkast",state:"unavailable"}],
    incidents:[{id:"heat-dryer",name:"Droogkast",area:"Wasruimte",status:"active",source:"heat",phones:{}}]};
  data.water_leak={sources:[{key:"wash",name:"Wasbak",state:"on"}],incidents:[]};
  const announce=root.querySelector(".alarm-announcement");
  transport.callbacks.at(-1)(data);
  assert.equal(announce,root.querySelector(".alarm-announcement"));
  assert.match(announce.textContent,/Droogkast.*Wasruimte.*Wasbak/);
  assert.equal(announce.textContent.split("Droogkast").length,2);
  assert.equal(root.querySelectorAll(".priority-incident").length,2);
  root.querySelector('[data-kind="heat"].priority-incident').click();
  const link=root.querySelector(".other-incidents a");
  assert.match(link.textContent,/Wasbak/);
  assert.equal(link.getAttribute("href"),"/alarmmesh?view=incidents");
  transport.event("disconnected");
  assert.equal(root.querySelector(".live-shortcut"),null);
  assert.equal(announce.textContent,"");
  assert.match(root.querySelector(".last-reading").textContent,/Droogkast.*Wasruimte.*Wasbak/);
  assert.deepEqual(calls,[]);
  panel.remove();
});

test("visible household readings use the entity room, then the device room, without naming hidden entities", async()=>{
  await import("../../custom_components/alarmmesh/frontend/dashboard.js");
  const {panel,calls}=setup("en"), card=document.createElement("alarmmesh-household-card");
  const a="binary_sensor.sim_a", b="binary_sensor.sim_b", hidden="binary_sensor.private";
  const state={state:"on",last_changed:"first",attributes:{friendly_name:"Ceiling"}};
  card.setConfig({heat:[a,b,hidden]});
  card.hass={...panel._hass,user:{id:"family",is_admin:false},states:{[a]:state,[b]:state},
    entities:{[a]:{area_id:"a",device_id:"dev"},[b]:{device_id:"dev"},[hidden]:{area_id:"c"}},
    devices:{dev:{area_id:"b"}},areas:{a:{name:"Bedroom"},b:{name:"Study"},c:{name:"Secret"}}};
  document.body.append(card);
  const names=()=>[...card.querySelectorAll("button")].map(b=>b.getAttribute("aria-label"));
  assert.match(names()[0],/Ceiling.*Bedroom/);
  assert.match(names()[1],/Ceiling.*Study/);
  assert.doesNotMatch(card.textContent,/Secret|binary_sensor.private/);
  card.hass={...card.ha,areas:{}};
  assert.equal(new Set(names()).size,2);
  assert.deepEqual(calls,[]);
  card.remove();panel.remove();
});


test("Quick search opens the right detector, group and phone without changing routes", () => {
  for (const language of ["nl","en"]) {
    const {panel,root,transport,calls} = setup(language);
    const {data, target} = soundData("water","water_leak","ios",iosProfile(waterVoice));
    data.water_leak.sources[0].name = "Café <alarm>";
    data.automation.recipients[0].name = "Pixel";
    data.automation.sound_test_support = true;
    const before = JSON.stringify(data);
    transport.callbacks.at(-1)(data);
    const find = value => {
      root.querySelector(".task-search").click();
      const input = root.querySelector(".task-field input");
      assert.ok(input);
      input.value = value; input.dispatchEvent(new Event("input"));
      return root.querySelector(".task-item");
    };
    assert.equal(find("not-a-match"),null); panel.closeDialog();
    const detector = find("cafe");
    assert.equal(detector.querySelector("alarm"),null);
    detector.click();
    assert.equal(panel.detail.kind,"hazardSource");
    assert.equal(panel.detail.id,"watch"); panel.closeDialog();
    find("Zolder " + panel.t.groupsTab).click();
    assert.equal(panel.detail.group.id,"attic"); panel.closeDialog();
    find("Pixel").click();
    assert.equal(panel.detail.focusPhone,target);
    assert.ok(root.querySelector("dialog .sound-audition").closest(".phone-profile").open);
    assert.deepEqual(calls,[]);
    assert.equal(JSON.stringify(data),before);
    panel.remove();
  }
});

for (const platform of ["ios","android"]) test(platform + " draft audition stays local until reviewed and never saves", async () => {
  const {panel,root,transport} = setup("nl");
  const {data,group,target} = soundData("water","water_leak",platform,platform === "ios" ? iosProfile("default") : undefined);
  const a = data.automation;
  a.sound_test_support = true;
  transport.callbacks.at(-1)(data);
  const calls = [];
  panel._hass.callWS = async msg => {
    calls.push(msg);
    return msg.type === "alarmmesh/notification_preview" ? {
      request_id:msg.request_id,confirmation:"d".repeat(64),context:a.confirmations[target],
      profile:msg.sound_test.profile,message:msg.sound_test.voice ? {message:"TTS",data:{tts_text:"Stemtest"}} : {title:"AlarmMesh",message:"Test"}
    } : {status:"accepted"};
  };
  panel.openDialog({kind:"hazardRouting",mode:"group",hazard:"water",group});
  const profile = root.querySelector("dialog .phone-profile"); profile.open = true;
  if (platform === "ios") choose(profile.querySelector("[name=phone-sound]"),sinkVoice);
  const button = profile.querySelector(".sound-audition");
  button.click(); await tick();
  assert.equal(calls.length,1);
  assert.equal(calls[0].type,"alarmmesh/notification_preview");
  assert.equal(calls[0].sound_test.voice,false);
  assert.equal(calls[0].sound_test.kind,"water");
  if (platform === "ios") assert.equal(calls[0].sound_test.profile.sound,sinkVoice);
  const execute = () => profile.querySelector(".confirm-execute").click();
  execute(); await tick(); assert.equal(calls.length,1);
  profile.querySelector(".trial-review button:not(.confirm-execute)").click();
  assert.ok(button.isConnected);
  assert.equal(button.disabled,false);
  (platform === "android" ? profile.querySelector(".voice-audition") : button).click(); await tick();
  if (platform === "android") assert.match(profile.querySelector(".trial-review").textContent,/Stemtest/);
  const ack = profile.querySelector("[name=confirm-request]");
  ack.checked=true; ack.dispatchEvent(new Event("change",{bubbles:true}));
  execute(); execute(); await tick();
  assert.equal(calls.length,3);
  assert.equal(calls[2].type,"alarmmesh/test");
  assert.equal(calls[2].target,target);
  assert.equal(calls[2].identity,"d".repeat(64));
  assert.equal(calls[2].request_id,calls[1].request_id);
  assert.deepEqual(calls[2].sound_test,calls[1].sound_test);
  assert.equal(calls[2].sound_test.voice,platform === "android");
  panel.remove();
});

test("room directory separates hazard readings and puts unassigned rooms last", () => {
  for (const language of ["nl","en"]) {
    const {panel,root,transport,calls} = setup(language), data = normal();
    data.water_leak = {incidents:[],sources:[
      {key:"sink",name:"Sink",area_id:"kitchen",area:"Kitchen",floor:{id:"lower",name:"Lower",level:-1},state:"off"},
      {key:"tap",name:"Tap",area_id:null,state:"on"},
      {key:"drip",name:"Reserve",area_id:null,state:"unavailable"}
    ]};
    transport.callbacks.at(-1)(data);
    panel.go("rooms");
    const rows = root.querySelectorAll(".room-card");
    assert.deepEqual([...root.querySelectorAll(".room-level h2")].map(e=>e.textContent),["Lower",panel.t.unassignedFloor]);
    assert.equal(rows[0].querySelector('[data-kind="smoke"]'),null);
    assert.ok(rows[0].textContent.includes(panel.t.waterQuiet));
    assert.deepEqual([...rows[1].querySelectorAll(".room-reading")].map(tag=>tag.dataset.state),["alarm","fault","ok"]);
    assert.ok(rows[1].textContent.includes("Reserve"));
    rows[0].click();
    assert.match(root.querySelector("dialog").textContent,/Sink/);
    assert.deepEqual(calls,[]);
    panel.remove();
  }
});


const {outcome: practiceClimate}=await import("../../custom_components/alarmmesh/frontend/climate-tools.js");
const overnightClimate={direction:"above",from:"22:00",until:"07:00",high:1200,low:900,minutes:10};

test("indoor practice maintains strict thresholds and resets when a schedule closes",()=>{
  const r=overnightClimate;
  assert.equal(practiceClimate(r,1200,"23:59",15).state,"idle");
  assert.deepEqual(practiceClimate(r,1500,"23:59",5),{state:"wait",left:5});
  assert.deepEqual(practiceClimate(r,1500,"23:59",10),{state:"fires",at:"00:09"});
  assert.equal(practiceClimate(r,1500,"06:50",20).state,"tooShort");
  assert.equal(practiceClimate(r,1500,"07:00",20).state,"outside");
  assert.deepEqual(practiceClimate(r,1500,"21:59",11),{state:"fires",at:"22:10"});
  assert.deepEqual(practiceClimate(r,1500,"06:55",960),{state:"fires",at:"22:10"});
});

test("indoor practice handles freezing temperatures, decimals and whole-day monitoring",()=>{
  const r={...overnightClimate,direction:"below",from:"00:00",until:"00:00",low:-1.5,high:0};
  assert.equal(practiceClimate(r,-1.5,"00:00",15).state,"idle");
  assert.deepEqual(practiceClimate(r,-2,"23:50",10),{state:"fires",at:"00:00"});
});

test("climate device status text distinguishes pending feedback from an historical request",()=>{
  for(const lang of ["nl","en"]){
    const {panel}=setup(lang);
    const event=result=>panel.activityResult({category:"climate",kind:"temperature_device",result:"climate_"+result});
    const statuses=["sent","confirmed","unconfirmed","failed","paused","missing","unowned","override","already","skipped"].map(event);
    assert.ok(statuses.every(s=>s && s.length>4));
    assert.equal(new Set(statuses).size,statuses.length);
    assert.notEqual(panel.t.activity_result_climate_sent,statuses[0]);
  }
});

test("search combines fields, folds accents and keeps CO2 and fine dust notation searchable", async () => {
  const {searchTerms, matchesTerms} = await import("../../custom_components/alarmmesh/frontend/ui.js");
  for (const q of ["co2 café", "cafe CO₂", "  CAFÉ   co2 "]) {
    assert.ok(matchesTerms(searchTerms(q), "Café", "CO₂"));
  }
  for (const q of ["PM25", "pm2,5", "pm2.5"]) {
    assert.ok(matchesTerms(searchTerms(q), "PM2.5"));
  }
  assert.equal(matchesTerms(searchTerms("co2 attic"), "CO₂", "Café"), false);
  assert.equal(matchesTerms(searchTerms("co2"), "CO"), false);
});

test("water guide opens the monitored leak list even after filtering other detectors", () => {
  const {panel,root,transport,calls} = setup();
  const data = normal();
  data.water_leak = {sources:[{key:"water",name:"Leak under sink",state:"off",provider:"mqtt"}],incidents:[]};
  transport.callbacks.at(-1)(data);
  panel.deviceFilters.query = "attic";
  panel.deviceFilters.kind = "smoke";
  panel.openDialog({kind:"waterGuide"});
  const before = calls.length;
  root.querySelector(".water-followed").click();
  assert.equal(panel.page,"devices");
  assert.equal(panel.deviceFilters.kind,"water");
  assert.match(root.querySelector(".filtered-devices").textContent,/Leak under sink/);
  assert.equal(calls.length,before);
  panel.remove();
});


test("deleting a water group names it and requires a separate confirmation with the captured revision", async()=>{
  const {panel,root,transport,calls}=setup("en");
  const {data,target}=soundData("water","water_leak");
  data.water_leak.configured_phones=[target];
  transport.callbacks.at(-1)(data);
  panel.go("groups");
  const open=()=>root.querySelector('[data-sticky="remove-group-water-attic"]').click();
  open();
  assert.match(root.querySelector("dialog").textContent,/Zolder/);
  assert.match(root.querySelector("dialog").textContent,/Default phones/);
  panel.closeDialog();
  assert.deepEqual(calls,[]);
  open();
  transport.callbacks.at(-1)({...data,routing_revision:5});
  const confirm=root.querySelector("dialog .destructive");
  confirm.click();confirm.click();
  await tick();
  assert.deepEqual(calls,[{type:"alarmmesh/hazard_routing",revision:4,operation:"delete",kind:"water",group_id:"attic"}]);
  panel.remove();
});

test("clearing defaults is an editable draft and leaves the water group intact",async()=>{
  const {panel,root,transport,calls}=setup("nl");
  const {data,group,target}=soundData("water","water_leak");
  data.water_leak.configured_phones=[target];
  transport.callbacks.at(-1)(data); panel.go("phones");
  assert.ok(root.querySelector(".unused-defaults"));
  const open=()=>root.querySelector('[data-sticky="phones-defaults-water"]').click();
  open();
  root.querySelector(".clear-defaults").click();
  assert.equal(root.querySelector('[name="group-phone"]').checked,false);
  panel.closeDialog();open();
  assert.equal(root.querySelector('[name="group-phone"]').checked,true);
  root.querySelector(".clear-defaults").click();
  assert.deepEqual(calls,[]);
  root.querySelector("dialog form").dispatchEvent(new Event("submit",{cancelable:true}));
  await tick();
  assert.deepEqual(calls,[{type:"alarmmesh/hazard_routing",kind:"water",revision:4,operation:"defaults",phones:[]}]);
  assert.deepEqual(group.phones,[target]);
  panel.remove();
});

test("version mismatch offers a manual reload without changing the saved configuration",()=>{
  const {panel,root,transport,calls}=setup("en"),data=normal();
  transport.callbacks.at(-1)({...data,panel_version:"old"});
  assert.match(root.querySelector(".panel-update").textContent,/Restart Home Assistant/);
  const version=root.querySelector("footer small").textContent.split(" ")[1];
  transport.callbacks.at(-1)({...data,panel_version:version});
  assert.equal(root.querySelector(".panel-update"),null);
  assert.deepEqual(calls,[]);
  panel.remove();
});

test("incident routes group by rooms with zero or one assigned floor", () => {
  for (const assigned of [false,true]) {
    const {panel,root,transport,calls}=setup(), data=normal(), a=data.sources[0];
    const b={...source,entity_id:"binary_sensor.other",name:"Detector B",area_name:"Office",area_id:"work"};
    a.area_name="Hall"; a.area_id="hall";
    if (assigned) a.floor=b.floor={id:"one",name:"Ground floor",level:0};
    data.sources.push(b); data.result.smoke=a.status="SMOKE_REPORTED";
    data.incident={active_sources:[a.entity_id],route_cycle:"now",targets:[]};
    data.activity={events:[{category:"alarm",observed_at:"2026-11-28T15:00:00Z",kind:"sounder_command",
      result:"start_requested",route_cycle:"now",correlation:"cmd",source:b.entity_id,origins:[a.entity_id]}]};
    transport.callbacks.at(-1)(data); panel.go("incidents");
    assert.equal(root.querySelector(".floor-route-map h3").textContent,"Alarm route by room");
    assert.deepEqual([...root.querySelectorAll(".route-floor h4")].map(x=>x.textContent),["Hall","Office"]);
    assert.equal(root.querySelector("alarmmesh-floor-routes").links.length,1);
    assert.deepEqual(calls,[]); panel.remove();
  }
});

test("wet sensor review shows its own HA entity and only marks a live alarm seen", async () => {
  const {panel,root,transport,calls}=setup("nl"), data=normal();
  const id="water-sim", key="sim", entity_id="binary_sensor.simulated_water";
  const started="2026-11-28T15:00:00Z";
  const row={id,source:key,name:"Wasruimte",status:"active",started,phones:{}};
  data.water_leak={sources:[{key,name:row.name,state:"on"}],incidents:[row]};
  data.followup={ready:true,revision:8,groups:[],items:[{...row,kind:"water",hold:false,value:"on",readings:[{entity_id,state:"on",changed:started}]}]};
  transport.callbacks.at(-1)(data); panel.linkedIncident=id;panel.go("incidents");
  assert.equal(root.querySelector(".floor-route-map h3").textContent,"Alarmroute");
  const box=root.querySelector(".review-panel");
  assert.match(box.textContent,/Droog/); assert.doesNotMatch(box.textContent,/Incident afsluiten/);
  let opened;
  panel.addEventListener("hass-more-info",e=>opened=e.detail.entityId);
  box.querySelector(".review-reading button").click();
  assert.equal(opened,entity_id);assert.deepEqual(calls,[]);
  const seen=box.querySelector(".review-action");
  seen.click();seen.click();await tick();
  assert.deepEqual(calls,[{type:"alarmmesh/incident_review",target:id,operation:"seen",revision:8}]);
  panel.remove();
});

test("recovered prompts stay separate from a new leak and closing uses the older ID", async () => {
  const {panel,root,transport,calls}=setup(), data=normal();
  const started="2026-11-28T15:00:00Z";
  const row={id:"water-active",source:"sink",name:"Sink",status:"active",started,phones:{}};
  data.water_leak={sources:[{key:"sink",name:"Sink",state:"on"}],incidents:[row]};
  const active={...row,kind:"water",seen:started,hold:true,value:"on",readings:[]};
  data.followup={ready:true,revision:18,groups:[],items:[active,{...active,id:"water-old",count:2,ended:started}]};
  transport.callbacks.at(-1)(data);
  assert.equal(root.querySelector(".status-board").dataset.state,"alarm");
  root.querySelector(".review-strip button").click();
  assert.match(root.querySelector(".review-recovered").textContent,/New alarm.*Close 2 recovered incidents/);
  root.querySelector(".review-recovered button").click();await tick();
  assert.deepEqual(calls,[{type:"alarmmesh/incident_review",target:"water-old",operation:"close",revision:18}]);
  assert.ok(root.querySelector('[data-review="water-active"] .review-seen'));panel.remove();
});

function roomFixture() {
  const data=normal(), floor={id:"up",name:"Upstairs",level:1};
  const sensor=(id,area,name,value,unit="°C")=>({source:id,entity:"sensor."+id,area_id:area,area,
    floor,metric:unit==="°F"?"temperature_f":"temperature",name,value,unit,status:"current"});
  data.climate={revision:0,rules:[],sensors:[
    sensor("inside","Study","Temperature",7),
    sensor("a","Study","Outside temperature",7.5),
    sensor("b","Bedroom","Buiten temperatuur",9),
    sensor("c","Bedroom","Outdoor temperature",50,"°F"),
    sensor("plant","Bedroom","CH flow temp",38),
    sensor("bed","Bedroom","Bedroom",22),
    {...sensor("private","Bedroom","Outside temperature",37),home_visible:false}
  ]};
  return data;
}

test("room cards separate outdoor units, omit hidden values and retain individual chart buttons",()=>{
  const {panel,root,transport,calls}=setup("nl"), data=roomFixture();
  transport.callbacks.at(-1)(data);
  for(const page of ["overview","rooms"]) {
    panel.go(page);
    const head=root.querySelector(".outside-readings summary");
    assert.deepEqual([...head.querySelectorAll("strong")].map(e=>e.textContent),["7,5–9 °C","50 °F"]);
    assert.equal(root.querySelectorAll(".outside-readings .room-metric").length,3);
    assert.ok(root.querySelector('.home-room [data-sticky="trend-inside"]'));
    assert.ok(!root.querySelector('[data-sticky="trend-private"]'));
    assert.match(root.querySelector(".extra-metrics summary").textContent,/Technische metingen/);
  }
  assert.deepEqual(calls,[]);
  panel.remove();
});

test("folded floors reopen on a missing detector and allow opening it before the area aggregate arrives",()=>{
  const {panel,root,transport,calls}=setup(), data=roomFixture();
  data.rooms=[];
  Object.assign(data.sources[0],{area_id:"Study",area_name:"Study",floor:data.climate.sensors[0].floor});
  data.water_leak={incidents:[],sources:[{key:"sink",name:"Sink",area_id:null,state:"off"}]};
  transport.callbacks.at(-1)(data);
  panel.go("rooms");
  const first=()=>root.querySelector(".floor-card");
  first().querySelector(".fold-floor").click();
  assert.ok(first().querySelector(".floor-rooms").hidden);
  const next=structuredClone(data);
  next.revision++;
  next.sources[0].status="UNAVAILABLE";
  next.sources[0].ha_state="unavailable";
  transport.callbacks.at(-1)(next);
  assert.ok(!first().querySelector(".fold-floor"));
  assert.ok(!first().querySelector(".floor-rooms").hidden);
  first().querySelector(".room-card").click();
  assert.match(root.querySelector("dialog").textContent,/Detector A/);
  assert.deepEqual(calls,[]);
  panel.remove();
});

test("pending and active climate rules retain their room and bypass technical and outdoor summaries",()=>{
  const {panel,root,transport,calls}=setup(), data=roomFixture();
  transport.callbacks.at(-1)(data);
  panel.go("rooms");
  root.querySelector(".fold-floor").click();
  data.climate.rules=["a","plant"].map((source,i)=>({rule:{source,metric:"temperature",minutes:5},active:i===1,pending:i===0}));
  data.revision++;
  transport.callbacks.at(-1)(structuredClone(data));
  const upstairs=root.querySelector(".floor-card");
  assert.ok(!upstairs.querySelector(".fold-floor"));
  assert.ok(!upstairs.querySelector(".floor-rooms").hidden);
  assert.equal(root.querySelectorAll(".fold-floor").length,1);
  for(const [id,message] of [["a",panel.t.climateWaiting],["plant",panel.t.climateAbove]]) {
    const card=root.querySelector('.home-room [data-sticky="trend-'+id+'"]');
    assert.equal(card.dataset.attention,"true");
    assert.ok(card.textContent.includes(message));
  }
  assert.deepEqual(calls,[]);
  panel.remove();
});

test("only room preferences persist for the current browser account and entry, even with restricted storage",()=>{
  const original=Object.getOwnPropertyDescriptor(globalThis,"localStorage"), store=new Map();
  try{
    Object.defineProperty(globalThis,"localStorage",{configurable:true,value:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)}});
    const {panel,root,transport,calls}=setup(), data=roomFixture();
    panel._hass.user.id="one";
    transport.callbacks.at(-1)(data);
    root.querySelector('[data-sticky="room-star-Study"]').click();
    root.querySelector('[data-sticky="room-mode"]').click();
    assert.deepEqual(JSON.parse([...store.values()][0]),{compact:true,pins:["Study"]});
    panel._hass.user.id="two";
    panel.render();
    assert.ok(!root.querySelector(".dense-rooms"));
    assert.equal(root.querySelector(".pin-room").getAttribute("aria-pressed"),"false");
    panel._hass.user.id="one";
    panel.render();
    assert.ok(root.querySelector(".dense-rooms"));
    assert.equal(root.querySelector(".pin-room").getAttribute("aria-pressed"),"true");
    Object.defineProperty(globalThis,"localStorage",{configurable:true,get(){throw Error("blocked")}});
    panel._hass.user.id="three";
    panel.render();
    root.querySelector('[data-sticky="room-mode"]').click();
    assert.ok(root.querySelector(".dense-rooms"));
    assert.deepEqual(calls,[]);
    panel.remove();
  }finally{
    if(original)Object.defineProperty(globalThis,"localStorage",original);
    else delete globalThis.localStorage;
  }
});

function installCheck(v,d) {
  const snapshot = {
    readonly:true,entry_id:d.entry_id,revision:d.revision,routing_revision:0,settings_revision:0,
    rows:d.sources.map(s=>({source:s.entity_id,status:s.status,targets:[],phones:[],groups:[]})),
    hazards:(d.water_leak?.sources || []).map(s=>({kind:"water",source:s.key,state:s.state,targets:[],phones:[],groups:[],valves:[]})),
  };
  v.transport.callbacks.at(-1)(d);
  v.panel._hass.callWS = async request=>{v.calls.push(request);return snapshot;};
  return snapshot;
}

test("whole-home drill separates disabled phones, unusable inputs and already closed valves",async()=>{
  const v=setup("nl"),d=normal();
  d.water_leak={incidents:[],sources:[{key:"sink",name:"Gootsteen",state:"off"},{key:"bath",name:"Bad",state:"unavailable"}]};
  const snapshot=installCheck(v,d);
  snapshot.rows[0].phones=[{selected:true,enabled:false,eligible:false,reason:"disabled",target:"mobile_app_hall"}];
  for (const route of snapshot.hazards) route.phones=[{target:"mobile_app_jan",eligible:true,reason:"preview_eligible"}];
  snapshot.hazards[0].valves=[{target:"valve.main",name:"Hoofdkraan",reason:"valve_already_closed",eligible:false}];
  v.panel.startPractice();
  v.root.querySelector("dialog .hc-entry").click();
  await tick();
  const dialog=v.root.querySelector("dialog");
  assert.equal(dialog.querySelectorAll(".hc-card").length,3);
  assert.match(dialog.querySelector(".hc-card").textContent,/Bad/);
  assert.match(dialog.querySelector(".hc-stats").textContent,/2 \/ 3.*1 \/ 3/);
  assert.match(dialog.textContent,/Telefoonmeldingen uit/);
  assert.match(dialog.textContent,/Al dicht gemeld/);
  assert.equal(dialog.querySelectorAll(".hc-warn").length,1);
  dialog.querySelector('[data-name="attention"]').click();
  assert.equal([...dialog.querySelectorAll(".hc-card")].filter(e=>!e.hidden).length,1);
  assert.deepEqual(v.calls,[{type:"alarmmesh/alarm_settings",whole_home:true}]);
  v.panel.remove();
});

test("whole-home check isolates climate, filters by receiver and never trusts stale responses",async()=>{
  const v=setup(),d=normal();
  d.sources[0].capability={details:{maintenance:{battery_percent:16}}};
  d.water_leak={incidents:[],sources:Array.from({length:6},(_,i)=>({key:String(i),name:"Sink "+i,state:"off"}))};
  const snapshot=installCheck(v,d);
  snapshot.hazards[0].phones=[{target:"mobile_app_hall",eligible:false,reason:"recipient_unavailable"}];
  v.panel.openDialog({kind:"homeCheck"});await tick();
  const dialog=v.root.querySelector("dialog");
  assert.equal(dialog.querySelectorAll(".hc-warn").length,2);
  assert.match(dialog.textContent,/Low battery/);
  const input=dialog.querySelector('input[type="search"]');
  input.value="hall";input.dispatchEvent(new Event("input"));
  const visible=[...dialog.querySelectorAll(".hc-card")].filter(e=>!e.hidden);
  assert.equal(visible.length,1);assert.match(visible[0].textContent,/Sink 0/);
  v.transport.callbacks.at(-1)({...d,climate:{sensors:[],rules:[]}});
  assert.equal(v.calls.length,1);
  v.transport.callbacks.at(-1)({...d,routing_revision:1});await tick();
  assert.equal(dialog.querySelectorAll(".hc-card").length,0);
  assert.ok(dialog.querySelector('[role="alert"]'));
  snapshot.routing_revision=1;
  dialog.querySelector('.hc-output button').click();await tick();
  assert.equal(dialog.querySelectorAll(".hc-card").length,7);
  assert.equal(dialog.querySelector('input').value,"hall");
  v.transport.event("disconnected");await tick();
  assert.equal(v.root.querySelector("dialog"),null);
  v.panel.remove();
});

test("water-only whole-home check yields immediately to an alarm during loading",async()=>{
  const v=setup(),d=normal();
  d.sources=[];d.rooms=[];d.usable=0;
  d.water_leak={incidents:[],sources:[{key:"sink",name:"Sink",state:"off"}]};
  const snapshot=installCheck(v,d);
  v.panel.openDialog({kind:"homeCheck"});await tick();
  assert.match(v.root.querySelector("dialog").textContent,/Sink/);
  let resolve;
  v.panel._hass.callWS=()=>new Promise(done=>{resolve=done;});
  v.panel.openDialog({kind:"homeCheck"});
  v.transport.callbacks.at(-1)({...d,water_leak:{incidents:[],sources:[{key:"sink",name:"Sink",state:"on"}]}});
  resolve(snapshot);await tick();
  assert.equal(v.panel.page,"incidents");
  assert.equal(v.root.querySelector(".hc-output"),null);
  v.panel.remove();
});


test("home check keeps shared sirens unique and lists planned actions separately from recovery",async()=>{
  const v=setup("nl"),d=normal(),id=source.entity_id;
  d.groups=[{id:"g",name:"Boven",members:[id],origins:[id],linking:{enabled:true,bindings:[]}}];
  d.groups[0].result=d.result;
  const snapshot=installCheck(v,d);
  snapshot.rows[0].targets=[
    {source:id,target:"siren.local",eligible:false,via:[{group:"g",reason:"preview_target_smoke"}]},
    {source:"hall",target:"siren.hall",eligible:true,via:[{group:"g",reason:"preview_eligible"}]},
    {source:"attic",target:"siren.attic",eligible:false,via:[{group:"g",reason:"disabled"}]},
  ];
  snapshot.rows[0].groups=[{id:"g",scripts:[{target:"script.lights",name:"Licht",reason:"preview_after_recovery",eligible:true}]}];
  v.panel.openDialog({kind:"homeCheck"});await tick();
  const dialog=v.root.querySelector("dialog");
  assert.match(dialog.querySelector(".hc-stats").textContent,/1 \/ 1Inzetbare sirenes/);
  assert.match(dialog.querySelector(".hc-summary").textContent,/Licht.*Bij herstel/);
  assert.equal(dialog.querySelectorAll(".hc-warn").length,0);
  assert.equal(dialog.querySelectorAll(".hc-line").length,3);
  assert.deepEqual(v.calls,[{type:"alarmmesh/alarm_settings",whole_home:true}]);
  v.panel.remove();
});

function openSetup(v, data) {
  v.transport.callbacks.at(-1)(data);
  v.root.querySelector("main .start-entry").click();
  return v.root.querySelector('dialog[data-view="startGuide"]');
}

function firstHome() {
  const d=normal();
  return {...d,sources:[],rooms:[],usable:0,result:{smoke:"INDETERMINATE",availability:"NOT_CONFIGURED"}};
}

test("guided setup points all seven alarm kinds at the actual HA config list in both languages",()=>{
  for (const language of ["nl","en"]) {
    const v=setup(language), dialog=openSetup(v,firstHome());
    const names=language==="nl" ? ["Rookmelders","Waterlekmelders","Koolmonoxidemelders (CO)","Hittemelders","Gasmelders","Hoogwatermelders","Handmelders"] :
      ["Smoke detectors","Water leak detectors","Carbon monoxide (CO) detectors","Heat","Combustible gas","High water level","Manual alarm"];
    for(const [index,name] of names.entries()){
      const choices=dialog.querySelectorAll(".start-types button");
      assert.equal(choices.length,7);
      assert.equal(choices[index].textContent,name);
      choices[index].click();
      assert.ok(dialog.querySelector(".start-path").textContent.includes(name));
      dialog.querySelector(".start-actions button").click();
    }
    assert.deepEqual(v.calls,[]);v.panel.remove();
  }
});

test("a water group overrides defaults, including an empty list and shared recipients",()=>{
  const v=setup("nl"),d=firstHome(), id="sink";
  d.water_leak={sources:[{key:id,state:"off",name:"Gootsteen",phones:["mobile_app_default"]}],incidents:[]};
  const group={kind:"water",name:"Keuken",id:"a",members:[id],phones:[]};
  d.hazard_groups=[group];
  const dialog=openSetup(v,d);
  dialog.querySelector(".start-choice").click();
  assert.match(dialog.textContent,/Geen telefoon gekozen/);
  assert.doesNotMatch(dialog.textContent,/default/);
  const a={...group,phones:["mobile_app_test"]};
  v.transport.callbacks.at(-1)({...d,hazard_groups:[a,{...a,id:"b",name:"Badkamer"}]});
  assert.equal(dialog.querySelectorAll(".start-phone").length,1);
  assert.equal(dialog.querySelectorAll(".start-list button").length,2);
  dialog.querySelector(".start-actions .primary").click();
  assert.match(dialog.textContent,/vervangt de standaardtelefoons/);
  dialog.querySelector(".start-actions .primary").click();
  assert.match(dialog.textContent,/Woningcontrole/);
  dialog.querySelector(".start-actions .primary").click();
  assert.equal(v.panel.detail,null);assert.deepEqual(v.calls,[]);v.panel.remove();
});

test("a guided smoke group selects only the chosen detector, leaves linking off and returns on cancel",()=>{
  const v=setup(),d=featureData();
  d.automation.settings.recipients=[{service:"mobile_app_simulated_phone",enabled:true}];
  const dialog=openSetup(v,d);
  dialog.querySelectorAll(".start-choice")[1].click();
  assert.match(dialog.textContent,/Automatic smoke notifications are off/);
  dialog.querySelector(".start-list button").click();
  assert.equal(dialog.querySelector('[name="notifications-enabled"]').checked,false);
  dialog.querySelector(".dialog-close").click();
  assert.equal(v.panel.detail.step,1);
  dialog.querySelector(".start-actions .primary").click();
  dialog.querySelector(".start-list button").click();
  assert.deepEqual([...dialog.querySelectorAll('[name="member"]')].filter(e=>e.checked).map(e=>e.value),[d.sources[1].entity_id]);
  assert.equal(dialog.querySelector('[name="link-enabled"]').checked,false);
  dialog.querySelector(".dialog-close").click();
  assert.equal(v.panel.detail.step,2);
  assert.deepEqual(v.calls,[]);v.panel.remove();
});

test("guide drops a missing choice, keeps unavailable readings explicit and yields to alarms",()=>{
  const v=setup(),d=normal();
  d.sources[0].status="UNREACHABLE";
  const dialog=openSetup(v,d);
  dialog.querySelector(".start-choice").click();
  assert.ok(dialog.querySelector(".start-warning"));
  v.transport.callbacks.at(-1)(firstHome());
  assert.equal(dialog.querySelectorAll(".start-types button").length,7);
  assert.equal(dialog.querySelector(".start-phone"),null);
  const alarm=normal();alarm.result.smoke="SMOKE_REPORTED";alarm.sources[0].status="SMOKE_REPORTED";
  v.transport.callbacks.at(-1)(alarm);
  assert.equal(v.panel.page,"incidents");
  assert.equal(v.root.querySelector("dialog"),null);
  assert.deepEqual(v.calls,[]);v.panel.remove();
});

test("returning from HA remembers only a kind in the same tab, account and entry, never auto-selects",()=>{
  const original=globalThis.sessionStorage, saved=new Map();
  try {
    globalThis.sessionStorage={getItem:k=>saved.get(k)||null,setItem:(k,v)=>saved.set(k,v),removeItem:k=>saved.delete(k)};
    const v=setup("nl");v.panel._hass.user.id="demo";
    let chosen=0;v.panel.choose=()=>chosen++;
    const dialog=openSetup(v,firstHome());
    dialog.querySelectorAll(".start-types button")[1].click();
    dialog.querySelector(".start-actions .primary").click();
    assert.equal(chosen,1);assert.equal(saved.size,1);
    const value=JSON.parse([...saved.values()][0]);
    assert.deepEqual(Object.keys(value).sort(),["kind","time"]);assert.equal(value.kind,"water");
    const d=normal();
    d.water_leak={sources:[{key:"sink",state:"off",name:"Gootsteen"}],incidents:[]};
    v.transport.callbacks.at(-1)({...d,entry_id:"other"});
    assert.equal(v.root.querySelector(".start-entry").textContent,"Aan de slag");
    v.transport.callbacks.at(-1)(d);
    assert.equal(v.root.querySelector(".start-entry").textContent,"Verder instellen");
    v.root.querySelector(".start-entry").click();
    assert.equal(v.root.querySelectorAll(".start-list button").length,1);
    assert.match(v.root.querySelector(".start-list").textContent,/Gootsteen/);
    assert.equal(saved.size,0);
    v.transport.event("disconnected");assert.equal(v.root.querySelector("dialog"),null);
    assert.deepEqual(v.calls,[]);v.panel.remove();
  } finally {globalThis.sessionStorage=original;}
});

test("guided setup works with storage blocked, including a climate-only home, without selecting an action",()=>{
  const existing=Object.getOwnPropertyDescriptor(globalThis,"sessionStorage");
  try {
    Object.defineProperty(globalThis,"sessionStorage",{configurable:true,get(){throw Error("blocked");}});
    const v=setup("nl"),d=firstHome();v.panel._hass.user.id="person";
    d.climate={sensors:[{source:"room",name:"Bureau",kind:"temperature",value:20,unit:"°C"}],rules:[]};
    const dialog=openSetup(v,d);
    assert.equal(dialog.querySelectorAll(".start-types button").length,7);
    assert.equal(dialog.querySelector(".start-types + button").textContent.includes("Binnenklimaat"),true);
    dialog.querySelector(".start-types button").click();
    let opened=false;v.panel.choose=()=>{opened=true;};
    dialog.querySelector(".start-actions .primary").click();
    assert.equal(opened,true);
    assert.deepEqual(d.climate.rules,[]);assert.deepEqual(v.calls,[]);v.panel.remove();
  } finally {
    if(existing) Object.defineProperty(globalThis,"sessionStorage",existing);
    else delete globalThis.sessionStorage;
  }
});

test("type search survives a heartbeat, no write on review or changing a detector",()=>{
  const v=setup(),d=normal();
  d.water_leak={sources:Array.from({length:9},(_,i)=>({key:String(i),name:"Sink "+i,area:"Utility",state:"off"})),incidents:[]};
  const dialog=openSetup(v,d), input=dialog.querySelector("input");
  input.value="utility 3";input.dispatchEvent(new Event("input"));
  v.transport.callbacks.at(-1)(structuredClone(d));
  assert.equal(dialog.querySelector("input").value,"utility 3");
  const matches=[...dialog.querySelectorAll(".start-choice")].filter(b=>!b.hidden);
  assert.equal(matches.length,1);matches[0].click();
  assert.match(dialog.querySelector(".start-selected").textContent,/Sink 3/);
  dialog.querySelector(".start-selected").click();
  assert.equal(dialog.querySelectorAll(".start-list button").length,10);
  assert.deepEqual(v.calls,[]);v.panel.remove();
});

for(const language of ["en","nl"])test("smart maintenance dates, opt-ins and confirmation · "+language,async()=>{
  const {panel,root,transport,calls}=setup(language), data=maintenanceData(), key="b".repeat(64);
  data.maintenance.devices={[key]:{name:"Simulated leak",kind:"water"}};
  transport.callbacks.at(-1)(data);panel.openDialog({kind:"maintenance"});
  const form=root.querySelector("dialog form"), check=k=>form.querySelector('[name="maintenance-'+k+'"]');
  for(const key of ["weekly","other_outage","replacement","phone_missing"]){
    assert.equal(check(key).checked,false);check(key).checked=true;
  }
  check("enabled").checked=true;check("recipient").checked=true;
  form.dispatchEvent(new Event("submit",{cancelable:true}));await tick();
  assert.ok(form.querySelector(".form-error").textContent);
  assert.equal(form.querySelector(".request-confirmation"),null);
  const input=form.querySelector('input[type=date]');
  input.value="2032-01-18";input.dispatchEvent(new Event("input",{bubbles:true}));
  form.querySelector('option[value="360"]').selected=true;
  form.dispatchEvent(new Event("submit",{cancelable:true}));await tick();
  const review=form.querySelector(".request-confirmation");
  assert.match(review.textContent,/Simulated leak/);
  assert.match(review.textContent,/2032-01-18/);
  assert.match(review.textContent,/6 (hours|uur)/);
  assert.equal(input.disabled,true);
  assert.deepEqual(calls,[]);
  review.querySelector('[name="confirm-request"]').checked=true;
  review.querySelector(".confirm-execute").click();await tick();
  assert.equal(calls.length,1);assert.equal(calls[0].type,"alarmmesh/maintenance_settings");
  const cfg=calls[0].settings;
  assert.equal(cfg.dates[key],"2032-01-18");assert.equal(cfg.delay,360);
  assert.ok(cfg.weekly && cfg.other_outage && cfg.replacement && cfg.phone_missing);
  assert.ok(validDraft("maintenance",cfg));
  assert.equal(validDraft("maintenance",{...cfg,dates:{bad:"2030-01-01"}}),false);
  panel.remove();
});
test("maintenance displays missing routes and scheduled dates with delivery evidence",async()=>{
  const {panel,root,transport,calls}=setup("nl"),data=maintenanceData(),id="c".repeat(64);
  Object.assign(data.maintenance,{today:"2027-01-01",devices:{[id]:{name:"Zolder",kind:"smoke"}},
    missing_routes:["mobile_app_hall"],notices:[{kind:"weekly",label:"",receipts:{mobile_app_a:{problem:"accepted"}}}]});
  Object.assign(data.maintenance.settings,{weekly:true,enabled:true,dates:{[id]:"2026-12-01"}});
  transport.callbacks.at(-1)(data);await panel.go("maintenance");
  const area=root.querySelector(".maintenance-delivery");
  assert.match(area.textContent,/Datum verstreken/);assert.match(area.textContent,/hall/);
  assert.match(area.textContent,/Weekoverzicht/);assert.equal(calls.length,0);panel.remove();
});

test("live numbers preserve the room and log DOM, including deferred and hidden readings", () => {
  const {panel,root,transport,calls}=setup("nl"), data=roomFixture();
  const push=()=>transport.callbacks.at(-1)(structuredClone(data));
  data.activity={events:[{kind:"co2",category:"climate",result:"accepted",
    observed_at:"2026-12-01T10:00:00Z",groups:[],source:"sensor.inside"}]};
  push();
  const inside=()=>root.querySelector('[data-sticky="trend-inside"]');
  const first=inside();
  data.climate.sensors[0].value=21.5;
  data.climate.sensors[4].value=46;
  data.climate.sensors[6].value=19;
  push();
  assert.ok(first===inside());
  assert.match(first.getAttribute("aria-label"),/21,5 °C/);
  assert.match(first.textContent,/21,5 °C/);
  assert.ok(!root.querySelector('[data-sticky="trend-private"]'));
  const advanced=root.querySelector(".extra-metrics");
  advanced.open=true;
  advanced.ontoggle();
  assert.match(advanced.textContent,/46 °C/);
  data.climate.sensors[4].value=47;
  push();
  assert.match(advanced.textContent,/47 °C/);
  data.climate.sensors[1].value=4;
  push();
  assert.match(root.querySelector(".outside-readings summary").textContent,/4–9 °C/);
  panel.go("activity");
  const row=root.querySelector(".activity-row");
  data.climate.sensors[0].value=20;
  push();
  assert.ok(row===root.querySelector(".activity-row"));
  data.climate.sensors[0].name="New label";
  push();
  assert.match(root.querySelector(".activity-row").textContent,/New label/);
  panel.go("overview");
  Object.assign(data.climate.sensors[0],{value:null,status:"unavailable"});
  push();
  assert.equal(inside().dataset.attention,"true");
  assert.doesNotMatch(inside().textContent,/20 °C/);
  assert.deepEqual(calls,[]);
  panel.remove();
});

test("numeric changes never mask concurrent alarms or revive a stale subscription", () => {
  const {panel,root,transport,calls}=setup(), data=roomFixture();
  const initial=transport.callbacks.at(-1);
  initial(structuredClone(data));
  data.climate.sensors[0].value++;
  data.result.smoke=data.sources[0].status="SMOKE_REPORTED";
  data.water_leak={sources:[{key:"wash",name:"Leak",state:"on"}],incidents:[]};
  initial(structuredClone(data));
  assert.equal(root.querySelectorAll(".priority-incident").length,2);
  assert.equal(root.querySelector(".type-counts"),null);
  transport.event("disconnected");
  transport.event("ready");
  initial(normal());
  assert.equal(panel.data,null);
  assert.match(root.querySelector(".last-reading").textContent,/Leak/);
  transport.callbacks.at(-1)(structuredClone(data));
  assert.equal(root.querySelectorAll(".priority-incident").length,2);
  assert.deepEqual(calls,[]);
  panel.remove();
});

test("a missing first snapshot offers a retry without auto-resubscribing", async t => {
  t.mock.timers.enable({apis:["setTimeout"]});
  const {transport,panel,root,calls}=setup("nl");
  transport.event("disconnected");
  transport.event("ready");
  const late=transport.callbacks.at(-1);
  t.mock.timers.tick(12001);
  assert.match(root.querySelector("main").textContent,/Nog geen actuele gegevens/);
  assert.equal(transport.callbacks.length,2);
  root.querySelector("main .notice button").click();
  assert.equal(transport.callbacks.length,3);
  late(normal());
  assert.equal(panel.data,null);
  t.mock.timers.tick(12001);
  transport.callbacks.at(-1)(normal());
  assert.equal(panel.transport,"ready");
  assert.ok(root.querySelector(".status-board"));
  assert.deepEqual(calls,[]);
  panel.remove();
});

test("an uncertain sixth reading stays visible in the single-room preview", () => {
  const {transport,root,panel}=setup(), data=normal();
  data.heat={sources:Array.from({length:6},(_,i)=>({key:"heat"+i,name:"H"+i,state:"unavailable",groups:[]})),incidents:[]};
  transport.callbacks.at(-1)(data);
  assert.equal(root.querySelectorAll(".single-room .floor-room").length,6);
  assert.ok(root.querySelector('[data-sticky="home-reading-heat-heat5"]'));
  panel.remove();
});

test("climate limits, privacy and new events invalidate the fast reading path", () => {
  const {panel,root,transport,calls}=setup(), data=roomFixture();
  const push=()=>transport.callbacks.at(-1)(structuredClone(data));
  data.climate.rules=[{rule:{source:"inside",metric:"temperature"},unit:"°C",active:false}];
  push();
  data.climate.sensors[0].value=16;
  push();
  assert.match(root.querySelector(".climate-link").textContent,/16/);
  data.climate.rules[0].active=true;
  push();
  assert.equal(root.querySelector('[data-sticky="trend-inside"]').dataset.attention,"true");
  data.climate.sensors[0].home_visible=false;
  push();
  assert.ok(!root.querySelector('[data-sticky="trend-inside"]'));
  panel.go("activity");
  data.activity={events:[{kind:"source",category:"alarm",result:"NO_SMOKE_REPORTED",
    observed_at:"2026-12-01T10:00:00Z",groups:[],source:source.entity_id}]};
  data.climate.sensors[5].value++;
  push();
  assert.equal(root.querySelectorAll(".activity-row").length,1);
  assert.equal(root.querySelector(".activity-day span").textContent,"1");
  assert.deepEqual(calls,[]);
  panel.remove();
});

test("rejected subscription cannot inject an old reading after failure", async () => {
  const {panel,root,transport,calls}=setup();
  let late;
  transport.subscribeMessage=async callback=>{late=callback;throw new Error("simulated failure");};
  await panel.subscribe();
  late(normal());
  assert.equal(panel.data,null);
  assert.equal(panel.transport,"error");
  assert.ok(!root.querySelector(".status-board"));
  assert.deepEqual(calls,[]);
  panel.remove();
});

test("household changes show only effective losses and gains across overlaps and defaults",()=>{
  const {panel,transport,calls}=setup(), data=normal();
  const sink={key:"sink",name:"Kitchen",state:"off"};
  data.water_leak={sources:[sink],incidents:[],configured_phones:["mobile_app_parent"]};
  const a={kind:"water",id:"a",members:["sink"],phones:["mobile_app_first","mobile_app_shared"],valves:[{target:"valve.main",identity:"x"}]};
  const b={...a,id:"b",phones:["mobile_app_shared"]};
  data.hazard_groups=[a,b];
  transport.callbacks.at(-1)(data);
  const review=panel.groupImpact("water",a,null);
  assert.match(review.querySelector(".warning-text").textContent,/first/i);
  assert.doesNotMatch(review.querySelector(".warning-text").textContent,/shared|valve/i);
  assert.match(review.textContent,/Unchanged.*shared.*valve.main/i);
  assert.doesNotMatch(review.textContent,/parent/i);
  data.hazard_groups=[a];
  assert.match(panel.groupImpact("water",a,null).textContent,/Added.*parent/i);
  const g={members:[source.entity_id],id:"z",linking:{enabled:true,bindings:[{source:"other",target:"siren.first",identity:"a"}]}};
  data.groups=[g];
  assert.match(panel.groupImpact("smoke",g,{...g,origins:[]}).textContent,/Removed.*siren.first/);
  assert.deepEqual(calls,[]);
  panel.remove();
});

test("whole-home attention uses current evidence and yields to alarms with 100 sources and 50 groups",()=>{
  const {panel,transport,root,calls}=setup(), data=normal();
  data.water_leak={sources:Array.from({length:100},(_,i)=>({key:"s"+i,name:"House "+i,state:"off"})),incidents:[]};
  data.hazard_groups=Array.from({length:50},(_,i)=>({kind:"water",name:"Group "+i,id:"g"+i,members:["s"+i,"s"+(i+50)],phones:["mobile_app_lost"],valves:[{identity:"x",target:"valve.main"}]}));
  const push=()=>transport.callbacks.at(-1)(structuredClone(data));
  push();
  assert.match(root.querySelector(".house-attention").textContent,/Missing phone.*Check valve/);
  assert.ok(root.querySelectorAll(".attention-link").length<=3);
  data.sources[0].status=data.result.smoke="SMOKE_REPORTED";
  push();
  assert.equal(root.querySelector(".house-attention"),null);
  assert.ok(root.querySelector(".priority-incident"));
  assert.deepEqual(calls,[]);panel.remove();
});

test("water timeline distinguishes acceptance, a sent command and later position evidence",()=>{
  const {panel,transport,root,calls}=setup(),data=normal();
  const binding={target:"switch.main",identity:"same",position:"sensor.position"};
  const at=s=>"2026-01-02T03:04:0"+s+"Z";
  const water={id:"water-1",source:"sink",status:"active",name:"Kitchen",started:at(1),
    phones:{mobile_app_kit:"accepted"},phone_times:{mobile_app_kit:at(3)},
    valves:[{binding,events:[{observed_at:at(2),result:"valve_sent"},{observed_at:at(4),result:"valve_confirmed"}]}]};
  data.water_leak={sources:[{key:"sink",state:"on",name:"Kitchen"}],incidents:[water]};
  data.valve_choices=[{binding,name:"Main",position:0}];
  transport.callbacks.at(-1)(data);panel.linkedIncident=water.id;panel.go("incidents");
  const list=root.querySelector(".event-trail ol");
  assert.deepEqual([...list.querySelectorAll(".valve-step,.phone-step")].map(r=>r.dataset.state || "phone"),["sent","phone","confirmed"]);
  assert.match(list.textContent,/Accepted by Home Assistant/);
  assert.match(root.querySelector(".event-trail").textContent,/Current position 0%/);
  const journey=()=>root.querySelector(".valve-journey");
  assert.match(journey().textContent,/Leak reported.*Request sent.*Reported closed/);
  water.valves[0].events.pop();
  data.valve_choices=[{binding:{...binding,position:"sensor.replaced"},name:"Main",position:0}];
  transport.callbacks.at(-1)(data);
  assert.match(journey().textContent,/Awaiting position/);
  assert.equal(root.querySelector(".valve-percent"),null);
  water.valves[0].events.push({observed_at:at(5),result:"valve_unconfirmed"});
  transport.callbacks.at(-1)(data);
  assert.ok(journey().querySelector('[data-outcome="uncertain"]'));
  assert.doesNotMatch(journey().textContent,/Reported closed/);
  assert.deepEqual(calls,[]);panel.remove();
});

test("display trends need three changes in one session and exclude hidden readings",async()=>{
  const {observeMetrics,direction}=await import("../../custom_components/alarmmesh/frontend/climate-history.js");
  const panel={}, data=roomFixture(), metric=data.climate.sensors[0];
  for(let i=0;i<3;i++){metric.value=i;observeMetrics(panel,data,i*30000);}
  assert.equal(direction(panel,metric),"↗");
  assert.equal(panel.recentReadings.has("private"),false);
  metric.unit="°F";observeMetrics(panel,data,90000);
  assert.equal(direction(panel,metric),"");
  observeMetrics(panel,{available:false},120000);
  assert.equal(panel.recentReadings.size,0);
});

test("batch visibility asks once for all matching pages, ignores duplicate submission",async()=>{
  const {panel,transport,calls,root}=setup(),data=roomFixture();
  const one=data.climate.sensors[0];
  data.climate.sensors=Array.from({length:35},(_,i)=>({...one,source:"k"+i,entity:"sensor.k"+i,name:"Room "+i}));
  transport.callbacks.at(-1)(data);panel.go("climate");
  const hide=root.querySelectorAll(".batch-toggle")[1];
  assert.match(hide.textContent,/35/);hide.click();assert.deepEqual(calls,[]);
  const save=root.querySelector(".batch-save");save.click();save.click();await tick();
  assert.deepEqual(calls,[{type:"alarmmesh/climate_visibility",source:data.climate.sensors.map(s=>s.source),visible:false}]);
  panel.remove();
});

test("home choices are scoped, reversible and invalidated by routing changes",()=>{
  const {panel,root,transport,calls}=setup("nl"),data=normal();
  const push=()=>transport.callbacks.at(-1)(structuredClone(data));
  root.querySelector(".confirm-choice").click();
  assert.match(root.querySelector(".house-attention").textContent,/Keuze intrekken/);
  root.querySelector(".confirm-choice").click();
  assert.match(root.querySelector(".house-attention").textContent,/Aanbeveling/);
  root.querySelector(".confirm-choice").click();
  panel.go("devices");
  data.automation={settings:{enabled:true,recipients:[{service:"mobile_app_test",enabled:true}]},recipients:[],scripts:[]};
  push();
  data.automation.settings.enabled=false;push();
  panel.go("overview");
  assert.doesNotMatch(root.querySelector(".house-attention").textContent,/Keuze intrekken/);
  assert.deepEqual(calls,[]);panel.remove();
});

test("configured route shows inaccessible targets, opens the affected group and never dispatches",()=>{
  const {panel,root,transport,calls}=setup(),data=normal();
  data.automation={settings:{enabled:false,recipients:[]},recipients:[],scripts:[]};
  data.water_leak={configured_phones:[],sources:[{key:"sink",name:"Tap",state:"off"}],incidents:[]};
  data.hazard_groups=[{kind:"water",name:"Leak group",id:"w1",members:["sink"],phones:["mobile_app_missing"]}];
  transport.callbacks.at(-1)(data);
  panel.openDialog({kind:"hazardSource",hazard:"water",id:"sink"});
  const map=root.querySelector("dialog .route-map");
  assert.match(map.textContent,/Leak group/);
  assert.ok(map.querySelector(".warning-text"));
  map.querySelector(".route-steps>div:last-child .route-jump").click();
  assert.equal(panel.detail.group.id,"w1");assert.equal(panel.detail.section,"phones");
  assert.deepEqual(calls,[]);panel.remove();
});

test("changing only a sound or priority affects the review, overlapping priority wins",()=>{
  const {panel,transport,calls}=setup(),data=normal();
  const target="mobile_app_house",profile={platform:"ios",critical:true,sound:"default",volume:1};
  const group={kind:"water",id:"first",members:["tap"],phones:[target],phone_profiles:{[target]:profile}};
  const next={...group,phone_profiles:{[target]:{...profile,critical:false}}};
  data.water_leak={sources:[{key:"tap",state:"off",name:"Tap"}],incidents:[],configured_phones:[]};
  data.hazard_groups=[group];transport.callbacks.at(-1)(data);
  const review=panel.groupImpact("water",group,next);
  assert.match(review.textContent,/Lower priority.*Before.*After/);
  assert.doesNotMatch(review.textContent,/Unchanged|No notifications/);
  assert.match(panel.groupImpact("water",group,null).textContent,/Last phone removed/);
  data.hazard_groups.push({...group,id:"second"});
  assert.match(panel.groupImpact("water",group,next).textContent,/Unchanged/);
  assert.doesNotMatch(panel.groupImpact("water",group,next).textContent,/Lower priority/);
  const changed={...group,phone_profiles:{[target]:{...profile,volume:0.25}}};
  assert.match(panel.groupImpact("water",group,changed).textContent,/After.*25%/);
  assert.deepEqual(calls,[]);panel.remove();
});

test("room order, favorites and reset are display only, account conflicts never overwrite",async()=>{
  const original=Object.getOwnPropertyDescriptor(globalThis,"localStorage"), store=new Map();
  try{
    Object.defineProperty(globalThis,"localStorage",{configurable:true,value:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)}});
    const {panel,root,transport,calls}=setup(), data=roomFixture();
    panel.layoutRoom="Study";transport.callbacks.at(-1)(data);panel.go("climate");
    root.querySelector('[data-sticky="layout-inside-arrow-down"]').click();
    assert.deepEqual(panel.displayPreferences.order,["a","inside"]);
    root.querySelector('[data-sticky="favorite-a"]').click();
    assert.deepEqual(panel.displayPreferences.favorites,["a"]);
    panel.go("overview");
    assert.ok(root.querySelector('.room-metrics .room-metric ha-icon[icon="mdi:star"]'));
    panel.go("climate");root.querySelector(".layout-reset").click();
    assert.deepEqual(panel.displayPreferences,{});assert.deepEqual(calls,[]);
    panel._hass.callWS=async m=>{
      calls.push(m);
      if(m.layout)throw {code:"display_changed"};
      return {revision:4,layout:{first:"co2"}};
    };
    root.querySelector(".layout-sync").click();await tick();
    assert.equal(panel.displayPreferences.first,"co2");
    root.querySelector(".layout-reset").click();await tick();
    assert.equal(panel.displayPreferences.first,"co2");
    assert.match(root.querySelector(".arrange-readings").textContent,/Another device/);
    assert.deepEqual(calls,[{type:"alarmmesh/climate_display"},{type:"alarmmesh/climate_display",revision:4,layout:{}}]);
    assert.equal(data.climate.sensors.at(-1).home_visible,false);panel.remove();
  }finally{if(original)Object.defineProperty(globalThis,"localStorage",original);else delete globalThis.localStorage;}
});

test("24h mini graph loads only by request and preserves gaps, collapse does not refetch",async()=>{
  const {panel,transport,root,calls}=setup(),data=roomFixture();
  data.climate.sensors=data.climate.sensors.slice(0,1);
  panel._hass.callWS=async m=>{calls.push(m);return {status:"ok",metric:"temperature",start:0,end:36000000,minimum:1,maximum:5,
    points:[[0,1,false],[300000,2,false],[11000000,5,false],[11100000,3,true]]};};
  transport.callbacks.at(-1)(data);panel.go("climate");assert.deepEqual(calls,[]);
  const show=root.querySelector(".mini-load");show.click();await tick();
  assert.equal(root.querySelector(".mini-history path").getAttribute("d").match(/M/g).length,3);
  show.click();show.click();assert.deepEqual(calls,[{type:"alarmmesh/climate_history",hours:24,source:"inside"}]);
  panel.remove();
});

test("valve and incident copies exclude personal labels, ids, timestamps and unrelated smoke",()=>{
  const {panel,transport,calls}=setup(),data=normal(),copies=[];
  data.valve_diagnostics=[{target:"switch.secret",switch:"available",position:"available",eligible:true,percent:45}];
  transport.callbacks.at(-1)(data);
  panel.copyReport=(_root,_name,content)=>copies.push(content());
  panel.valveDiagnosis(document.createElement("section"));
  assert.match(copies[0],/45%/);assert.doesNotMatch(copies[0],/secret/);
  data.activity={events:["secret","other"].map((id,i)=>({category:"alarm",kind:"incident_origin",source:"private",result:"SMOKE_REPORTED",correlation:id,observed_at:"2026-01-02T03:04:0"+i+"Z"}))};
  data.activity.events.unshift({category:"alarm",kind:"notification",target:"mobile_app_private",result:"accepted",correlation:"secret",observed_at:"2026-01-02T03:04:03Z"});
  panel.linkedIncident="secret";panel.go("incidents");
  assert.match(copies[1],/\+3 s/);assert.doesNotMatch(copies[1],/other|secret|private|2026|\+1 s/);
  assert.deepEqual(calls,[]);panel.remove();
});

test("room, floor and hazard filters combine on the same origin and survive paging",()=>{
  const {panel,transport,root}=setup(),data=normal();
  data.water_leak={sources:[{key:"sink",state:"off",area:"Kitchen",floor:{name:"Downstairs"},name:"Sink"}],incidents:[
    {id:"water",source:"sink",name:"Sink",started:"2026-01-02T03:04:01Z",status:"cleared",ended:"2026-01-02T03:04:04Z"}]};
  data.activity={events:Array.from({length:125},(_,i)=>({category:"alarm",kind:"source",source:source.entity_id,groups:[],observed_at:new Date(i*1000).toISOString(),result:"NO_SMOKE_REPORTED"}))};
  transport.callbacks.at(-1)(data);panel.go("activity");
  assert.equal(root.querySelectorAll(".activity-row").length,100);
  Object.assign(panel.activityFilters,{floor:"Downstairs",room:"Kitchen",alarm:"water"});panel.render();
  assert.equal(root.querySelectorAll(".activity-row").length,2);
  panel.activityFilters.alarm="smoke";panel.render();assert.equal(root.querySelectorAll(".activity-row").length,0);
  panel.remove();
});

test("a deliberate choice refreshes the open whole-home check without another request",async()=>{
  const v=setup(),d=normal();installCheck(v,d);
  v.panel.openDialog({kind:"homeCheck"});await tick();
  const dialog=v.root.querySelector("dialog");
  dialog.querySelector(".confirm-choice").click();await tick();
  assert.match(dialog.querySelector(".hc-card").textContent,/Undo choice/);
  assert.match(dialog.querySelector('[data-name="intended"]').textContent,/1/);
  assert.equal(v.calls.length,1);v.panel.remove();
});

test("water membership stays reachable while a live alarm replaces the route preview",()=>{
  for (const active of [false,true]) {
    const {panel,root,transport,calls}=setup(), data=normal();
    data.automation={settings:{enabled:false,recipients:[]},recipients:[],scripts:[]};
    data.water_leak={configured_phones:[],sources:[{key:"sink",name:"Tap",area:"Kitchen",state:"off"}],incidents:[]};
    data.hazard_groups=[{kind:"water",name:"Leak group",id:"w1",members:["sink"],phones:[]}];
    if(active) data.result.smoke="SMOKE_REPORTED";
    transport.callbacks.at(-1)(data);
    panel.openDialog({kind:"hazardSource",hazard:"water",id:"sink"});
    const dialog=root.querySelector("dialog[open]");
    assert.equal(!!dialog.querySelector(".route-map"),!active);
    const links=[...dialog.querySelectorAll("button")].filter(b=>b.textContent==="Leak group");
    assert.equal(links.length,1);
    links[0].click();
    assert.equal(panel.detail.group.id,"w1");
    assert.equal(panel.detail.section,"members");
    assert.deepEqual(calls,[]);
    panel.remove();
  }
});

test("one labelled maintenance button opens exactly the chosen configuration issue",()=>{
  for (const language of ["nl","en"]) {
    const {panel,root,transport,calls}=setup(language), data=normal();
    const item={code:"guide_unknown",source:source.entity_id};
    data.review={steps:[],issues:[item]};
    transport.callbacks.at(-1)(data);
    panel.go("maintenance");
    const opened=[];
    panel.issueAction=issue=>opened.push(issue);
    const button=root.querySelector(".configuration-issues .check-open");
    assert.equal(button.tagName,"BUTTON");
    assert.ok(button.getAttribute("aria-label").includes(source.name));
    assert.deepEqual(opened,[]);
    button.click();
    assert.deepEqual(opened,[item]);
    assert.deepEqual(calls,[]);
    panel.remove();
  }
});

test("Aurora is the default and preferences follow each user locally without HA writes", async t => {
  const prior = globalThis.localStorage;
  const store = new Map([["alarmmesh:theme:v1:case-a","constructor"]]);
  globalThis.localStorage = {getItem:key=>store.get(key),setItem:(key,value)=>store.set(key,value)};
  const {panel,root,transport,calls} = setup("nl");
  t.after(()=>{panel.remove();globalThis.localStorage=prior;});
  const context = (id,darkMode=false) => {
    panel.hass = {...panel._hass,user:{id,is_admin:true},themes:{darkMode}};
    transport.callbacks.at(-1)(normal());
    panel.go("settings");
  };
  context("case-a");
  assert.equal(panel.dataset.amTheme,"aurora");
  assert.equal(root.querySelector(".theme-current").textContent,"Poollicht");
  assert.equal(root.querySelectorAll(".theme-choice").length,4);
  const control = root.querySelector(".theme-sample[data-scheme=dune]").nextElementSibling;
  const previous = transport.callbacks.length;
  control.checked = true;
  control.dispatchEvent(new Event("change"));
  assert.equal(panel.dataset.amTheme,"dune");
  assert.equal(root.querySelector(".theme-current").textContent,"Duin & den");
  assert.equal(root.querySelector(".theme-sample[data-scheme=dune]").nextElementSibling,control);
  assert.equal(transport.callbacks.length,previous);
  const light=panel.style.getPropertyValue("--mesh-bg");
  context("case-a",true);
  assert.notEqual(panel.style.getPropertyValue("--mesh-bg"),light);
  assert.equal(panel.dataset.amTheme,"dune");
  context("case-b");
  assert.equal(panel.dataset.amTheme,"aurora");
  panel.appearance.choose("classic");
  assert.ok(!panel.style.getPropertyValue("--mesh-bg"));
  panel.appearance.choose("__proto__");
  assert.equal(panel.dataset.amTheme,"classic");
  context("case-a");
  assert.equal(panel.dataset.amTheme,"dune");
  assert.equal(store.get("alarmmesh:theme:v1:case-b"),"classic");
  assert.deepEqual(calls,[]);
});

test("theme changes survive blocked storage in the panel and expose the limitation", () => {
  const prior = globalThis.localStorage;
  const blocked = ()=>{throw Error("Storage blocked");};
  const {panel,root,calls} = setup();
  try {
    globalThis.localStorage={getItem:blocked,setItem:blocked};
    panel.appearance.context({user:{id:"blocked"}});
    panel.go("settings");
    panel.appearance.choose("graphite");
    panel.render();
    assert.equal(root.querySelector(".theme-current").textContent,"Graphite & Gold");
    assert.match(root.querySelector(".theme-note").textContent,/Could not save/);
    assert.deepEqual(calls,[]);
  } finally {panel.remove();globalThis.localStorage=prior;}
});

test("a palette update reaches the same account on other cards and tabs until disconnected",async () => {
  const {ThemePreference}=await import("../../custom_components/alarmmesh/frontend/themes.js?v=0.2.0-beta.23");
  const prior = globalThis.localStorage;
  const store = new Map();
  globalThis.localStorage={getItem:key=>store.get(key),setItem:(key,value)=>store.set(key,value)};
  const prefs=["sim-a","sim-a","sim-b"].map(id=>{
    const pref=new ThemePreference(document.createElement("section"));
    pref.context({user:{id}});pref.connect();
    return pref;
  });
  const [a,card,other]=prefs;
  try {
    a.choose("graphite");
    assert.equal(card.value,"graphite");
    assert.equal(other.value,"aurora");
    card.disconnect();
    store.clear();
    window.dispatchEvent(Object.assign(new Event("storage"),{key:null}));
    assert.equal(a.value,"aurora");
    assert.equal(card.value,"graphite");
    card.connect();
    assert.equal(card.value,"aurora");
  } finally {for(const pref of prefs)pref.disconnect();globalThis.localStorage=prior;}
});

test("beta19 route replacement preserves settings and rejects conflicting phone profiles",async()=>{
  const {replacementSteps}=await import("../../custom_components/alarmmesh/frontend/phones.js?v=0.2.0-beta.23");
  const d=normal(),old="mobile_app_old",next="mobile_app_new";
  d.automation={settings:{enabled:false,revision:7,recovery:false,recipients:[{service:old,enabled:true,profile:{platform:"ios",identity:"a",sound:"wind"}}]},phone_metadata:{[next]:{platform:"ios",identity:"b"}}};
  d.water_leak={configured_phones:[old],sources:[]};
  d.hazard_groups=[{kind:"water",name:"Valve",members:["src"],phones:[old],valves:[{target:"valve.sim"}]}];
  d.climate={rules:[{rule:{enabled:false,source:"s",phones:[{id:old}]}}],sensors:[],revision:9};
  const before=structuredClone(d);
  const plan=replacementSteps(d,"phone",old,next,false);
  assert.equal(plan.length,4);assert.deepEqual(before,d);
  assert.equal(plan[0].msg.notifications.recipients[0].profile.identity,"b");
  assert.equal(plan[0].msg.notifications.enabled,false);
  assert.deepEqual(plan[1].msg.rule.phones,[{id:next,identity:"b"}]);assert.equal(plan[1].msg.rule.enabled,false);
  assert.equal(plan[2].msg.operation,"defaults");assert.deepEqual(plan[3].msg.phones,[next]);
  d.automation.phone_metadata[next].platform="android";
  assert.equal(replacementSteps(d,"phone",old,next,false)[0].blocked,true);
  d.hazard_groups[0].phones.push(next);
  assert.equal(replacementSteps(d,"phone",old,next,false).at(-1).blocked,true);
});
test("beta19 detector review keeps history and separates text from group transfer",async()=>{
  const {replacementSteps}=await import("../../custom_components/alarmmesh/frontend/phones.js?v=0.2.0-beta.23");
  const d=normal();d.alert_texts={revision:2};
  d.water_leak={incidents:[{source:"a"}],sources:[{key:"a",alert_text:{text:"test",current:true}},{key:"b",state:"off"}]};
  d.hazard_groups=[{kind:"water",id:"g",name:"Water",members:["a"],phones:[],valves:[{target:"valve.sim"}]}];
  const steps=replacementSteps(d,"water","a","b",true);
  assert.equal(steps[0].msg.source,"b");assert.equal(steps[0].msg.text,"test");
  assert.match(steps[1].description,/valve.sim/);assert.deepEqual(steps[1].msg.members,["b"]);
  assert.equal(d.water_leak.incidents[0].source,"a");
  assert.equal(replacementSteps(d,"water","a","bad",false)[0].blocked,true);
});
test("beta19 rule overlap accounts for midnight, disabled actions and adjacent windows",async()=>{
  const {overlaps}=await import("../../custom_components/alarmmesh/frontend/climate.js?v=0.2.0-beta.23");
  const rule={enabled:true,source:"first",device:{id:"fan"},from:"21:00",until:"05:00"};
  const rows=["04:00","05:00","12:00"].map(from=>({rule:{...rule,source:from,from,until:"13:00"}}));
  assert.equal(overlaps(rule,rows).length,1);assert.equal(overlaps({...rule,enabled:false},rows).length,0);
  assert.equal(overlaps({...rule,from:"05:00"},rows).length,3);
  assert.equal(overlaps({...rule,device:{id:"heater"}},rows).length,0);
});
test("beta19 private previews retain no message or phone name and show route changes",t=>{
  const prior=globalThis.localStorage,store=new Map();
  globalThis.localStorage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};
  const {panel,transport,calls}=setup();
  t.after(()=>{panel.remove();globalThis.localStorage=prior;});
  panel._hass.user.id="one";
  const d=normal();d.water_leak={sources:[{key:"washer",name:"private-name",state:"off",phones:["mobile_app_private"]}],incidents:[]};
  transport.callbacks.at(-1)(d);panel.recordPractice({kind:"coDrill",hazard:"water",id:"washer"});
  assert.doesNotMatch([...store.values()].join(""),/private/);
  panel.practiceKey=null;panel.loadPractices();assert.equal(panel.practices.length,1);
  d.water_leak.sources[0].phones=[];
  assert.notEqual(panel.practicePlan("water","washer"),panel.practices[0].plan);
  panel._hass.user.id="two";panel.loadPractices();assert.deepEqual(panel.practices,[]);assert.deepEqual(calls,[]);
});

test("beta19 whole-home attention points out old test evidence, delayed outage and pending reminder",async()=>{
  const v=setup(),d=normal(),target="mobile_app_lab";
  d.maintenance={settings:{enabled:false,recipients:[]},issues:[{active:true,kind:"unavailable",reason:"maintenance_current",sources:[]}]};
  d.phone_evidence={requests:[{target,current:true,started:new Date(Date.now()-15*86400000).toISOString()}]};
  d.reminders={items:[{enabled:true,source:d.sources[0].entity_id,date:"2025-01-02",status:"pending",recipient:target}],time_zone:"Europe/Brussels"};
  const snapshot=installCheck(v,d);
  snapshot.rows[0].phones=[{selected:true,enabled:true,target,eligible:true}];
  v.panel.openDialog({kind:"homeCheck"});await tick();
  const tips=v.root.querySelector(".attention19");
  assert.match(tips.textContent,/14 days/);
  assert.match(tips.textContent,/Unavailable after delay/);
  assert.match(tips.textContent,/Review reminders/);
  assert.deepEqual(v.calls,[{type:"alarmmesh/alarm_settings",whole_home:true}]);
  v.panel.remove();
});
test("beta19 private targets are excluded from the anonymous incident comparison",()=>{
  const v=setup(),reports=[];
  v.panel.copyReport=(_root,name,fn)=>reports.push([name,fn()]);
  const host=document.createElement("section");
  const e={source:"binary_sensor.private",category:"alarm",kind:"incident_origin",result:"SMOKE_REPORTED",correlation:"case",observed_at:"2026-01-12T00:00:00Z",
    expected:[["phone","mobile_app_private",""],["siren","siren.secret",""]]};
  v.panel.smokeHistory(host,e.observed_at,[{...e,kind:"notification",result:"accepted",target:"mobile_app_private",phase:"start"},e]);
  assert.match(host.querySelector(".evidence19").textContent,/mobile_app_private/);
  assert.match(host.querySelector(".evidence19").textContent,/No retained evidence/);
  assert.equal(reports.length,2);
  assert.doesNotMatch(reports[1][1],/secret|private|binary_sensor|2026-/);
  assert.match(reports[1][1],/Phone/);
  v.panel.remove();
});
test("beta19 optional account colour sync uses the user's revision and never echoes a remote read",async t=>{
  const v=setup(),store=new Map(),orig=globalThis.localStorage;
  globalThis.localStorage={getItem:k=>store.get(k),setItem:(k,value)=>store.set(k,value),removeItem:k=>store.delete(k)};
  t.after(()=>{v.panel.remove();globalThis.localStorage=orig;});
  let item={theme:"dune",revision:3};
  v.panel.hass={...v.panel._hass,user:{id:"sync-test",is_admin:true},callWS:async msg=>{
    v.calls.push(msg);if(msg.theme){assert.equal(msg.revision,item.revision);item={theme:msg.theme,revision:item.revision+1};}return item;
  }};
  v.transport.callbacks.at(-1)(normal());
  assert.equal(v.calls.length,0);
  await v.panel.appearance.exchange(false);
  assert.equal(v.calls.length,1);assert.equal(v.panel.appearance.value,"dune");
  v.panel.appearance.choose("graphite");await tick();
  assert.deepEqual(item,{theme:"graphite",revision:4});
  item={theme:"classic",revision:5};
  v.panel.appearance.choose("aurora");await tick();
  assert.equal(item.theme,"classic");assert.equal(v.panel.appearance.sync,false);
});

test("one unfiltered climate entry per view, including a pinned Home shortcut", async () => {
  for (const language of ["nl","en"]) {
    const {panel,root,transport,calls}=setup(language), data=featureData();
    data.climate=roomFixture().climate;
    data.climate.sensors[0].value=null;
    data.climate.sensors[0].status="unavailable";
    transport.callbacks.at(-1)(data);
    const entries=()=>root.querySelectorAll('.home-climate,[data-task="climate"],.climate-link,[data-page="climate"]').length;
    assert.equal(entries(),1);
    panel.roomPreferences().tasks=["climate"];
    panel.render();
    assert.equal(entries(),1);
    assert.ok(root.querySelector('[data-task="climate"]'));
    for (const view of ["overview","devices","rooms","settings"]) {
      await panel.go(view);
      if(view!=="settings") assert.equal(entries(),1);
      const link=root.querySelector('[data-task="climate"],[data-page="climate"],[data-setting="climate"] button');
      if(view==="devices" || view==="rooms"){
        assert.equal(link.querySelector(".climate-missing").textContent,"1");
        assert.match(link.getAttribute("aria-label"),/Niet beschikbaar|Unavailable/);
      }
      panel.climateFilters={room:"unknown",state:"issue"};
      panel.climatePage={key:"old",offset:24};
      link.click();
      assert.equal(panel.page,"climate");
      assert.deepEqual(panel.climateFilters,{});
      assert.equal(panel.climatePage.offset,0);
      assert.equal(root.querySelectorAll(".climate-card").length,7);
      assert.match(root.querySelector(".reading-chooser strong").textContent,/6 (van|of) 7/);
      assert.match(root.querySelector(".arrange-readings summary").textContent,/Metingen indelen|Arrange readings/);
    }
    assert.deepEqual(calls,[]);
    panel.remove();
  }
});

test("Home rule summary filters to rules and keeps the general climate link separate", () => {
  const {panel,root,transport,calls}=setup(), data=roomFixture();
  data.climate.rules=[{rule:{source:"inside",metric:"temperature",enabled:false,phones:[],minutes:5,above:26,below:24},unit:"°C",active:false,missing:[]}];
  transport.callbacks.at(-1)(data);
  assert.ok(root.querySelector(".home-climate"));
  const rules=root.querySelector(".climate-link");
  assert.match(rules.textContent,/Climate rules/);
  rules.click();
  assert.equal(panel.climateFilters.state,"watch");
  assert.equal(root.querySelectorAll(".climate-card").length,1);
  root.querySelector('.climate-toggle[data-mode=""]').click();
  assert.equal(root.querySelectorAll(".climate-card").length,7);
  assert.deepEqual(calls,[]);
  panel.remove();
});

test("no redundant detector totals until filtering, and a distinct ungrouped option", () => {
  for (const language of ["nl","en"]) {
    const {panel,root,transport,calls}=setup(language);
    transport.callbacks.at(-1)(roomFixture());
    panel.go("devices");
    const filters=root.querySelector(".filter-summary");
    assert.ok(filters.hidden);
    assert.equal(root.querySelector('[name="device-by"] option').textContent,language==="nl"?"Geen":"None");
    const query=root.querySelector('[name="device-name"]');
    query.value="missing-test-device";
    query.dispatchEvent(new Event("input"));
    assert.equal(filters.hidden,false);
    assert.match(filters.querySelector(".collection-count").textContent,/0 (van|of) 1/);
    root.querySelector(".reset-filters").click();
    assert.ok(root.querySelector(".filter-summary").hidden);
    assert.deepEqual(calls,[]);
    panel.remove();
  }
});

test("beta22 shared valves, per-incident recipients and local failure projection", async()=>{
  const {practiceModel,scenario}=await import("../../custom_components/alarmmesh/frontend/practice.js");
  const {panel,transport,calls}=setup(), d=normal(), keys=["sink","washer"];
  d.water_leak={sources:keys.map(key=>({key,name:key,state:"off",phones:["mobile_app_sim"]})),incidents:[]};
  const raw=keys.map(source=>({kind:"water",source,state:"off",paused:false,groups:[],targets:[],
    phones:[{target:"mobile_app_sim",eligible:true,reason:"preview_eligible"}],
    valves:[{name:"Main",target:"valve.main",eligible:true,reason:"preview_eligible"}]}));
  transport.callbacks.at(-1)(d);
  const snapshot=JSON.stringify([d,raw]), sim=scenario();
  const preview=()=>practiceModel(panel,"water",keys,raw,sim);
  assert.equal(preview().active("phone").length,2);
  assert.deepEqual(preview().active("valve")[0].from,keys);
  sim.missing.add("source:sink");
  assert.equal(preview().active("phone").length,1);
  assert.deepEqual(preview().active("valve")[0].from,["washer"]);
  sim.missing.add("valve:valve.main");
  assert.equal(preview().active("valve").length,0);
  sim.missing.clear();
  sim.missing.add("phone:mobile_app_sim");
  assert.equal(preview().active("phone").length,0);
  assert.equal(preview().active("valve").length,1);
  assert.equal(JSON.stringify([d,raw]),snapshot);
  assert.deepEqual(calls,[]);
  panel.remove();
});

test("beta22 walkthrough, aborted simulation, settings delta and scoped history", async t=>{
  const prior=globalThis.localStorage, store=new Map();
  globalThis.localStorage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};
  const {panel,transport,root,calls}=setup();
  t.after(()=>{panel.remove();globalThis.localStorage=prior;});
  panel.dataset.motion="off";
  panel._hass.user.id="sim";
  const d=normal(), id=d.sources[0].entity_id;
  d.automation={settings:{enabled:true,recipients:[{service:"mobile_app_secret",enabled:true}]},
    recipients:[{name:"Private phone",service:"mobile_app_secret"}]};
  transport.callbacks.at(-1)(d);
  panel._hass.callWS=async m=>{
    calls.push(m);
    return {readonly:true,revision:0,targets:[],groups:[],phones:[
      {target:"mobile_app_secret",selected:true,eligible:true,enabled:true,reason:"preview_eligible",profile:{platform:"android",critical:true}}],
      notification_preview:{title:"Simulation",message:"Private text"}};
  };
  panel.openDialog({kind:"route",id});await tick();
  const stage=()=>panel.practices[0].stage;
  assert.equal(stage(),"opened");
  root.querySelector(".practice-modes button:last-child").click();
  assert.equal(stage(),"viewed");
  assert.equal(root.querySelector(".floor-route-map").dataset.playback,"paused");
  const next=()=>root.querySelector('[data-guide="next"]').click();
  next();
  assert.match(root.querySelector(".guide-stage").textContent,/Private text.*alarm_stream/);
  const fail=root.querySelector('.practice-if input[value^="phone:"]');
  fail.checked=true;fail.onchange();
  assert.equal(root.querySelector(".practice-examples"),null);
  root.querySelector('[data-guide="play"]').click();next();next();
  assert.equal(stage(),"viewed");
  root.querySelector(".practice-if > button").click();
  root.querySelector('[data-guide="play"]').click();next();next();
  assert.equal(stage(),"completed");
  panel.closeDialog();
  d.automation.settings.recipients=[];
  panel.recordPractice({kind:"route",id});
  const parent=document.createElement("section");
  panel.practiceReview(parent,[{key:"smoke:"+id,id,kind:"smoke",name:"Detector",smoke:true}]);
  assert.match(parent.textContent,/Walkthrough complete.*Phones 1 → 0/);
  panel.practiceKey=null;panel.loadPractices();
  assert.equal(panel.practices[1].stage,"completed");
  assert.doesNotMatch([...store.values()].join(""),/mobile_app_secret|Private phone|Private text/);
  assert.deepEqual(calls,[{type:"alarmmesh/route",source:id}]);
});

for (const [kind,field] of Object.entries({heat:"heat",co:"carbon_monoxide",gas:"gas",water:"water_leak",level:"level",manual:"manual"})) {
  test("beta22 "+kind+" drill uses read-only decisions, hides stale private content and rejects stale revisions",async()=>{
    const {panel,transport,root,calls}=setup(),d=normal(),id="test-"+kind;
    d[field]={sources:[{key:id,kind,name:"Detector",state:"off",phones:["mobile_app_sim"]}],incidents:[]};
    d.phone_preferences={private_alerts:true};
    d.routing_revision=3;
    transport.callbacks.at(-1)(d);
    let revision=3;
    panel._hass.callWS=async m=>{
      calls.push(m);
      return {kind,source:id,state:"off",entry_id:d.entry_id,routing_revision:revision,settings_revision:0,revision:0,readonly:true,
        phones:[{target:"mobile_app_sim",eligible:true,reason:"preview_eligible"}],groups:[],targets:[],
        notification_preview:{title:"Private room",message:"Private message",private:false},
        valves:kind==="water"?[{target:"valve.main",name:"Main",reason:"valve_already_closed",eligible:false}]:[]};
    };
    const open=async()=>{panel.openDialog({kind:"coDrill",hazard:kind,id});await tick();};
    await open();
    assert.equal(root.querySelector(".hazard-exercise alarmmesh-floor-routes").links.length,1);
    assert.doesNotMatch(root.querySelector(".drill-phone").textContent,/Private room|Private message/);
    if(kind==="water")assert.match(root.querySelector(".route-warning").textContent,/Reported closed/);
    panel.closeDialog();revision=2;await open();
    assert.equal(root.querySelector(".hazard-exercise alarmmesh-floor-routes"),null);
    assert.ok(root.querySelector(".hazard-exercise").textContent.includes(panel.t.previewStale));
    assert.deepEqual(calls,[0,1].map(()=>({type:"alarmmesh/route",kind,source:id})));
    panel.remove();
  });
}

test("beta22 motion choice belongs to the local account and never syncs via HA",t=>{
  const prior=globalThis.localStorage,store=new Map();
  globalThis.localStorage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};
  const {panel,root,calls,transport}=setup();
  t.after(()=>{panel.remove();globalThis.localStorage=prior;});
  const login=id=>{panel.hass={...panel._hass,user:{id,is_admin:true}};transport.callbacks.at(-1)(normal());};
  login("A");
  panel.go("settings");
  const picker=root.querySelector(".motion-choice select");
  picker.options[2].selected=true;picker.onchange();
  assert.equal(panel.dataset.motion,"off");
  login("B");assert.equal(panel.dataset.motion,"auto");
  login("A");assert.equal(panel.dataset.motion,"off");
  assert.deepEqual(calls,[]);
});

const {outageImpact,parallelPlan,valveReading}=await import("../../custom_components/alarmmesh/frontend/review.js?v=0.2.0-beta.23");
const enabledOutput=(category,target)=>({category,target,label:target,eligible:true,reason:"preview_eligible"});
const practiceInput=(kind,id,outputs)=>({key:kind+":"+id,kind,id,outputs,usable:true});
test("whole-home outage compares only initially eligible channels and leaves the input alone",()=>{
  const p=enabledOutput("phone","shared"),s=enabledOutput("siren","shared"),v=enabledOutput("valve","v");
  const rows=[practiceInput("smoke","a",[p,s,enabledOutput("phone","second")]),
    practiceInput("water","b",[p,v]),practiceInput("level","c",[{...p,eligible:false}])];
  const before=structuredClone(rows);
  const x=outageImpact(rows,new Set(["phone:shared","valve:v"]));
  assert.deepEqual(x.totals.get("phone"),[2,1]);
  assert.deepEqual(x.totals.get("valve"),[1,0]);
  assert.deepEqual(x.totals.get("siren"),[1,1]);
  assert.deepEqual(x.affected.map(a=>a.empty),[["phone","valve"],[]]);
  assert.deepEqual(rows,before);
  assert.equal(outageImpact(rows,new Set()).affected.length,0);
});
for(const pair of [["smoke","heat"],["smoke","co"],["level","water"],["water","water"]]) {
  test("two independent alarms and both recovery orders · "+pair.join(" + "),()=>{
    const rows=pair.map((kind,i)=>practiceInput(kind,"id"+i,[enabledOutput("phone","family"),
      ...(["smoke","heat"].includes(kind)?[enabledOutput("siren","common")]:[]),
      ...(kind==="water"?[enabledOutput("valve","main")]:[])]));
    for(const order of [rows,[...rows].reverse()]){
      const recovered=new Set(), plan=()=>parallelPlan(rows,recovered);
      const phoneCount=()=>plan().items.filter(o=>o.category==="phone"&&o.needed.length).length;
      assert.equal(phoneCount(),2);
      const shared=()=>plan().items.filter(o=>o.category!=="phone");
      assert.equal(shared().length,1);
      recovered.add(order[0].key);
      assert.equal(phoneCount(),1);
      assert.deepEqual(plan().active,[order[1]]);
      assert.equal(shared()[0].needed.length,Number(order[1].kind==="smoke"||order[1].kind==="heat"||order[1].kind==="water"));
      recovered.add(order[1].key);
      assert.equal(phoneCount(),0);
      assert.ok(plan().items.every(i=>!i.needed.length));
    }
  });
}
test("a local alarm origin is not an extra sounder and a blocked valve stays blocked",()=>{
  const a=practiceInput("smoke","hall",[]),b=practiceInput("heat","dryer",[
    {...enabledOutput("siren","buzzer"),source:"hall"},{...enabledOutput("valve","tap"),eligible:false}]);
  const x=parallelPlan([a,b],new Set());
  assert.equal(x.items.length,0);
  assert.ok(x.skipped[0].source);
  assert.equal(x.skipped.length,2);
  assert.equal(parallelPlan([a,b],new Set([a.key])).items.length,0);
});
test("valve display requires matching measured feedback and never invents percentages",()=>{
  const valve=(reported_state,position,assumed=false,fk=false)=>valveReading({reported_state,position,assumed,binding:fk?{position:"sensor.pos"}:{}});
  assert.equal(valveReading(null).state,"unknown");
  assert.deepEqual(valve("closed",null),{state:"closed",position:null});
  assert.equal(valve("closed",0,true).state,"unknown");
  assert.equal(valve("open",67).state,"partial");
  assert.equal(valve("open",100).state,"open");
  assert.equal(valve("closed",10).state,"conflict");
  assert.equal(valve("off",0,false,true).state,"closed");
  assert.equal(valve("on",0,false,true).state,"conflict");
  for(const p of [null,NaN,-1,125,"0"]) assert.equal(valve("off",p,false,true).state,"unknown");
});
test("practice change log separates replacement, sound and urgency without storing identifiers",t=>{
  const prior=globalThis.localStorage,store=new Map();
  globalThis.localStorage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};
  const v=setup(),d=normal(),p=v.panel;
  t.after(()=>{p.remove();globalThis.localStorage=prior;});
  p._hass.user.id="one";
  const settings={enabled:true,recipients:[{service:"mobile_app_private",enabled:true,profile:{platform:"ios",critical:true,sound:"private.caf"}}]};
  d.automation={settings,recipients:[]};
  v.transport.callbacks.at(-1)(d);
  const detail={kind:"route",id:source.entity_id};
  p.recordPractice(detail);p.markPractice(detail,"completed");
  p.practiceKey=null;p.loadPractices();
  const review=()=>{
    const parent=document.createElement("section");
    p.practiceReview(parent,[{key:"smoke:"+detail.id,id:detail.id,kind:"smoke",name:"Detector",smoke:true}]);
    return parent.textContent;
  };
  settings.recipients[0].profile={platform:"ios",critical:false,sound:"other.caf"};
  assert.match(review(),/Sound or volume changed.*Critical → Standard/);
  settings.recipients[0].service="mobile_app_other";
  assert.match(review(),/Phone added.*Phone removed.*Practise changed route/);
  assert.doesNotMatch([...store.values()].join(""),/mobile_app|private|other.caf/);
  assert.deepEqual(v.calls,[]);
});
test("simulated outage in a whole-home check survives numeric updates and stops for a live alarm",async()=>{
  const v=setup("nl"),d=normal(),target="mobile_app_home";
  d.climate={rules:[],sensors:Array.from({length:500},(_,i)=>({source:"s"+i,metric:"temperature",value:20,home_visible:false}))};
  const snapshot=installCheck(v,d);
  snapshot.rows[0].phones=[{selected:true,enabled:true,target,eligible:true,reason:"preview_eligible"}];
  v.panel.openDialog({kind:"homeCheck",review:{mode:"outages"}});await tick();
  const choice=v.root.querySelector(".practice-choices input");
  assert.ok(choice,v.root.querySelector("dialog").textContent);
  choice.checked=true; choice.dispatchEvent(new Event("change"));
  assert.match(v.root.querySelector(".review-results").textContent,/Geen telefoon/);
  const fresh=structuredClone(d);
  fresh.climate.sensors[199].value=21;
  v.transport.callbacks.at(-1)(fresh);
  assert.equal(v.root.querySelector(".practice-choices input"),choice);
  assert.equal(choice.checked,true);
  fresh.result.smoke=fresh.sources[0].status="SMOKE_REPORTED";
  v.transport.callbacks.at(-1)(fresh);
  assert.equal(v.panel.page,"incidents");
  assert.equal(v.root.querySelector(".practice-choices"),null);
  assert.deepEqual(v.calls,[{type:"alarmmesh/alarm_settings",whole_home:true}]);
  v.panel.remove();
});
test("whole-home dependencies exclude deliberate choices and offer every missing phone separately",async()=>{
  const v=setup(),d=normal();
  const snapshot=installCheck(v,d);
  snapshot.rows[0].phones=["a","b"].map(x=>({selected:true,enabled:true,target:"mobile_app_"+x,eligible:false,reason:"recipient_unavailable"}));
  v.panel.openDialog({kind:"homeCheck"});await tick();
  const buttons=[...v.root.querySelectorAll(".attention19 button")].filter(b=>b.textContent.includes("Replace missing phone"));
  assert.equal(buttons.length,2);
  buttons[1].click();assert.equal(v.panel.replacement19.old,"mobile_app_b");
  v.panel.noPhoneChoices={["smoke:"+source.entity_id]:true};
  snapshot.rows[0].phones=[];
  v.panel.openDialog({kind:"homeCheck",review:{mode:"findings"}});await tick();
  assert.doesNotMatch(v.root.querySelector("dialog").textContent,/No phone selected/);
  v.panel.remove();
});

test("phone explanation honours effective profiles across groups and names both editors",async t=>{
  const v=setup(),d=normal(),target="mobile_app_kitchen";
  t.after(()=>v.panel.remove());
  d.water_leak={configured_phones:["mobile_app_other"],incidents:[],sources:[{key:"sink",name:"Basin",state:"off"}]};
  d.automation={settings:{recipients:[]},recipients:[{service:target,name:"Kitchen"},{service:"mobile_app_other",name:"Extra"}]};
  d.hazard_groups=["A","B"].map((id,i)=>({kind:"water",name:"Group "+id,id,members:["sink"],phones:[target],
    phone_profiles:{[target]:{platform:"android",critical:i===1}}}));
  const snap=installCheck(v,d);
  snap.hazards[0].groups=[{id:"A"},{id:"B"}];
  snap.hazards[0].phones=[{...enabledOutput("phone",target),profile:{platform:"android",critical:true},apply_sound:true}];
  v.panel.openDialog({kind:"homeCheck",review:{mode:"why",detector:"water:sink"}});await tick();
  const output=v.root.querySelector("dialog").textContent;
  assert.match(output,/One alert across overlapping groups/);
  assert.match(output,/alarm_stream/);
  assert.match(output,/Group recipients replace the default list/);
  assert.equal(v.root.querySelectorAll(".review-edit button").length,4);
  v.panel.openDialog({kind:"homeCheck",review:{mode:"findings"}});await tick();
  assert.match(v.root.querySelector("dialog").textContent,/Different group profiles/);
  assert.ok(v.calls.every(c=>c.type==="alarmmesh/alarm_settings"&&c.whole_home));
});
test("water review keeps a changed identity apart from the saved valve and lists uncertain feedback",async t=>{
  const v=setup(),d=normal(),binding={target:"valve.main",identity:"old"};
  t.after(()=>v.panel.remove());
  d.water_leak={incidents:[],sources:[{key:"sink",name:"Basin",state:"off"}]};
  d.hazard_groups=[{kind:"water",id:"a",name:"Leaks",members:["sink"],valves:[binding],phones:[]}];
  d.valve_choices=[{name:"New valve",binding:{...binding,identity:"new"},position:0,reported_state:"closed"}];
  const snap=installCheck(v,d);
  snap.hazards[0].groups=[{id:"a"}];
  snap.hazards[0].valves=[{target:binding.target,name:"Main",reason:"valve_unavailable",eligible:false}];
  v.panel.openDialog({kind:"homeCheck",review:{mode:"valves"}});await tick();
  const boxes=v.root.querySelectorAll(".review-results");
  assert.equal(boxes.length,2);
  assert.match(boxes[0].textContent,/Position unknown.*Basin.*Check the saved valve/);
  assert.doesNotMatch(boxes[0].textContent,/Reported closed/);
  assert.match(boxes[1].textContent,/New valve.*Reported closed.*No linked detectors/);
  assert.equal(boxes[1].querySelectorAll("button").length,0);
  assert.deepEqual(v.calls,[{type:"alarmmesh/alarm_settings",whole_home:true}]);
});
test("group and ordinary profile test evidence never implies delivery",async t=>{
  const v=setup(),d=normal(),target="mobile_app_room",profile={platform:"android",critical:false};
  t.after(()=>v.panel.remove());
  d.phone_evidence={requests:[{target,profile,attempted:true,current:true,status:"accepted"}]};
  const snap=installCheck(v,d);
  snap.rows[0].phones=[{selected:true,enabled:true,...enabledOutput("phone",target),profile}];
  const open=async()=>{v.panel.openDialog({kind:"homeCheck",review:{mode:"findings"}});await tick();return v.root.querySelector("dialog").textContent;};
  assert.doesNotMatch(await open(),/No matching test request|delivered/);
  snap.rows[0].phones[0].profile={...profile,critical:true};
  assert.match(await open(),/No matching test request/);
  snap.rows[0].phones[0].profile=profile;
  d.phone_evidence.requests[0].current=false;
  assert.match(await open(),/No matching test request/);
});
test("a repeat visit never adds a second history record for the same drill",()=>{
  const v=setup(),d=normal(),p=v.panel;
  v.transport.callbacks.at(-1)(d);
  const a={kind:"route",id:source.entity_id};
  p.recordPractice(a);
  p.recordPractice({...a});
  assert.equal(p.practices.length,1);
  p.remove();
});
