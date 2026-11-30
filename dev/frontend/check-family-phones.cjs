const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

// Replay only the synthetic rows and notification destinations from test_two_phone_alarms.
module.exports = async function checkFamilyPhones(browser, origin, folder, out) {
  const fixtures = new Map();
  for (const dir of fs.readdirSync(folder, {withFileTypes: true})) {
    if (!dir.isDirectory()) continue;
    for (const file of fs.readdirSync(path.join(folder, dir.name))) {
      if (/^family-(ios|android)-(incident|household)\.json$/.test(file)) {
        assert.ok(!fixtures.has(file), "Duplicate phone scenario " + file);
        fixtures.set(file, JSON.parse(fs.readFileSync(path.join(folder, dir.name, file), "utf8")));
      }
    }
  }
  assert.equal(fixtures.size, 4, "Expected both phone platforms and both alert destinations");
  const results = [];
  for (const [file, run] of fixtures) {
    const household = file.includes("-household");
    const width = file.includes("-ios") ? 390 : 360;
    const dark = width === 360;
    const height = dark ? 800 : 844;
    const page = await browser.newPage({viewport: {width, height}, isMobile: true, hasTouch: true,
      locale: "nl-BE", colorScheme: dark ? "dark" : "light"});
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.route("**/*", route => route.request().url().startsWith(origin + "/") ? route.continue() : route.abort());
    for (const kind of ["smoke", "water"]) {
      // A new document exercises cold starts from both genuine notify payloads.
      await page.goto(new URL(run.links[kind], origin).href);
      await page.evaluate(async ({household, active, inputs, dark}) => {
        document.documentElement.style.colorScheme = dark ? "dark" : "light";
        const connection = {connected: true, addEventListener() {}, removeEventListener() {},
          async subscribeMessage(update) { window.sendPanel = update; return () => {}; }};
        const hass = {language: "nl", themes: {darkMode: dark}, user: {is_admin: !household, id: "simulated"},
          connection, callWS() { throw Error("Unexpected service call"); }};
        if (household) {
          await import("/alarmmesh-assets/dashboard.js");
          const card = document.createElement("alarmmesh-household-card");
          card.setConfig({smoke: [inputs.smoke], water: [inputs.water]});
          window.updateFamily = data => { card.hass = {...hass, states: data.states}; };
          window.updateFamily(active);
          document.body.append(card);
        } else {
          await import("/alarmmesh-assets/panel.js");
          const panel = document.createElement("alarmmesh-panel");
          panel.hass = hass;
          document.body.append(panel);
          window.updateFamily = data => window.sendPanel(data.panel);
          window.updateFamily(active);
        }
      }, {household, active: run.active, inputs: run.inputs, dark});
      const family = page.locator("alarmmesh-household-card");
      const main = page.locator("alarmmesh-panel main");
      const selected = kind === "smoke" ? "Plafondmelder" : "Wasmachine";
      const other = kind === "smoke" ? "Wasmachine" : "Plafondmelder";
      const firstReading = household ? family.locator("li").filter({hasText: selected}) :
        kind === "smoke" ? main.locator(".phone-incident-sources") : main.locator("h1");
      assert.ok((await firstReading.innerText()).includes(selected));
      const rect = await firstReading.boundingBox();
      assert.ok(rect && rect.y >= 0 && rect.y + rect.height <= height, "Origin outside first screen: " + file);
      if (household) {
        assert.match(await family.getByRole("status").innerText(), /Actieve alarmen · 2/);
        assert.equal(await family.getByRole("button", {name: "Markeer als gezien"}).count(), 2);
        await firstReading.getByRole("button").tap();
        assert.equal(await family.getByRole("button", {name: "Markeer als gezien"}).count(), 1);
        assert.match(await family.getByRole("status").innerText(), /Actieve alarmen · 2/);
      } else {
        const otherKind = kind === "smoke" ? "water" : "smoke";
        const link = main.locator(".other-incidents").getByRole("link", {name:new RegExp(other)});
        assert.equal(await link.getAttribute("href"), run.links[otherKind]);
        const source = kind === "smoke" ? main.locator(".phone-incident-sources") : main.locator(".water-incident");
        assert.ok((await source.innerText()).includes(kind === "smoke" ? "Nachthal" : "Wasplaats"));
        await link.tap();
        await page.waitForURL(new URL(run.links[otherKind],origin).href);
        const nextHeading = otherKind === "smoke" ? main.locator(".phone-incident-sources") : main.locator("h1");
        assert.ok((await nextHeading.innerText()).includes(other));
        await page.goBack();
        assert.equal(page.url(),new URL(run.links[kind],origin).href);
        assert.ok((await firstReading.innerText()).includes(selected));
        await page.goForward();
        assert.ok((await nextHeading.innerText()).includes(other));
        await page.goBack();
        assert.ok((await firstReading.innerText()).includes(selected));
      }
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth &&
        [...(document.querySelector("alarmmesh-panel")?.shadowRoot.querySelectorAll("main") || [])]
          .every(main => main.scrollWidth <= main.clientWidth + 1)), true);
      const screen = file.replace(".json", "-" + kind);
      await page.screenshot({path: path.join(out, screen + ".png")});
      if (household && kind === "smoke") {
        await page.evaluate(() => {
          const card = document.querySelector("alarmmesh-household-card");
          const missing = Array.from({length:16}, (_,i) => "binary_sensor.simulated_missing_"+i);
          const states = {...card.ha.states};
          for (const [i,id] of missing.entries()) states[id]={state:"unavailable",attributes:{friendly_name:"Simulated detector "+i}};
          card.setConfig({...card.config,heat:missing});
          card.hass={...card.ha,states};
        });
        const toggle = family.locator("summary");
        assert.match(await toggle.innerText(),/Onbeschikbare meldingen · 16/);
        const firstActive = await family.locator("li").first().boundingBox();
        const details = await toggle.boundingBox();
        assert.ok(firstActive && details && firstActive.y < details.y && firstActive.y+firstActive.height <= height);
        await toggle.tap(); await toggle.focus();
        await page.evaluate(() => {
          const card=document.querySelector("alarmmesh-household-card");
          const states={...card.ha.states};
          delete states["binary_sensor.simulated_missing_0"];
          card.hass={...card.ha,states};
        });
        assert.ok(await toggle.evaluate(el=>document.activeElement===el && el.parentElement.open));
        assert.equal(await family.getByText("Simulated detector 0",{exact:false}).count(),0);
        const mark=family.getByRole("button",{name:"Markeer als gezien"}).first();
        await mark.focus(); await page.keyboard.press("Enter");
        assert.ok(await family.evaluate(el=>document.activeElement?.matches("li") && el.contains(document.activeElement)));
      }
      await page.evaluate(data => window.updateFamily(data), run.dry);
      if (household) {
        assert.match(await family.getByRole("status").innerText(), /Actieve alarmen · 1/);
        assert.match(await family.locator("li").filter({hasText: "Wasmachine"}).innerText(), /Vrij gemeld/);
        assert.match(await family.locator("li").filter({hasText: "Plafondmelder"}).innerText(), /Rook · Alarm/);
      } else if (kind === "water") {
        assert.match(await main.locator(".other-incidents").innerText(), /Plafondmelder/);
        assert.ok((await main.locator(".water-incident h2").innerText()).match(/droog|vrijgegeven|verholpen/i));
      } else {
        assert.match(await main.locator(".phone-incident-sources").innerText(), /Plafondmelder/);
        assert.equal(await main.locator(".other-incidents").count(), 0);
      }
      results.push({screen, width, height, destination: run.links[kind], result: "PASS"});
    }
    assert.deepEqual(errors, []);
    await page.close();
  }
  return results;
};
