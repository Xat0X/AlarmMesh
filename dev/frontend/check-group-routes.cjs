// Read back two saved simulator routes in the actual HA frontend. No save or device calls.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require(process.env.ALARMMESH_PLAYWRIGHT
  ? path.resolve(process.env.ALARMMESH_PLAYWRIGHT) : "playwright");

async function check() {
  const { url } = JSON.parse(fs.readFileSync("config/incident-ui/current-run.json", "utf8").replace(/^\uFEFF/, ""));
  const { origin, hostname, protocol } = new URL(url);
  assert.equal(hostname, "127.0.0.1");
  assert.equal(protocol, "http:");
  assert(process.env.ALARMMESH_SIM_PROFILE, "Choose a dedicated simulator browser profile");
  const profile = fs.realpathSync(process.env.ALARMMESH_SIM_PROFILE);
  const out = path.resolve(process.env.ALARMMESH_SCREENS || "config/screens");
  fs.mkdirSync(out, { recursive: true });
  const context = await chromium.launchPersistentContext(profile, {
    executablePath: process.env.ALARMMESH_CHROMIUM || undefined,
    headless: true, serviceWorkers: "block", args: ["--disable-background-networking"],
  });
  const errors = [];
  let checked = 0;
  try {
    await context.route("**/*", route => route.request().url().startsWith(origin + "/")
      ? route.continue() : route.abort());
    const page = context.pages()[0] || await context.newPage();
    page.on("pageerror", e => errors.push(e.message));
    await page.goto(origin + "/alarmmesh");
    const panel = page.locator("alarmmesh-panel");
    await panel.locator("main").waitFor();
    const initial = await page.evaluate(() => {
      const { hass } = document.querySelector("home-assistant");
      return { name: hass.config.location_name, language: hass.language, dark: hass.themes.darkMode };
    });
    assert.equal(initial.name, "AlarmMesh INCIDENTS - SIMULATION ONLY");
    const theme = async (lang, dark) => {
      await page.evaluate(({ lang, dark }) => {
        const ha = document.querySelector("home-assistant");
        for (const [name, detail] of [["hass-language-select", lang], ["settheme", { theme: "default", dark }]]) {
          ha.dispatchEvent(new CustomEvent(name, { detail, bubbles: true, composed: true }));
        }
      }, { lang, dark });
      await page.waitForFunction(({ lang, dark }) => {
        const { hass } = document.querySelector("home-assistant");
        return hass.language === lang && hass.themes.darkMode === dark;
      }, { lang, dark });
    };
    try {
      for (const lang of ["nl", "en"]) for (const dark of [false, true]) {
        await theme(lang, dark);
        for (const [width, height] of [[1366, 940], [720, 900], [390, 844]]) {
          await page.setViewportSize({ width, height });
          const capture = async (name, selector) => {
            const element = panel.locator(selector);
            await element.waitFor();
            await page.waitForTimeout(350); // Allow the dialog scroll and viewport resize to settle.
            const fits = await element.evaluate(el => {
              const rect = el.getBoundingClientRect();
              return el.scrollWidth <= el.clientWidth + 2 && rect.left >= -1 && rect.right <= innerWidth + 1;
            });
            const label = [lang, dark ? "dark" : "light", width, name].join("-");
            assert(fits, label);
            await page.screenshot({ path: path.join(out, label + ".png") });
            checked++;
          };
          await panel.locator("nav [data-page=overview]").click();
          await capture("home", "main");
          await panel.locator("nav [data-page=groups]").click();
          const dialog = panel.locator("dialog[open]");
          for (const [kind, title, target] of [
            ["water", "Bijkeuken", "valve.sim_main_valve"], ["heat", "Wasruimte", "Hal"],
          ]) {
            const card = panel.locator(".hazard-group").filter({ has: page.getByRole("heading", { name: title, exact: true }) });
            await card.locator(".group-card-actions button").nth(1).click();
            const input = dialog.locator('[data-section="outputs"] input:checked');
            await input.waitFor();
            assert((await dialog.innerText()).includes(target));
            await capture(kind, "dialog[open]");
            await dialog.locator(".hazard-routing button[type=submit]").click();
            await dialog.locator(".save-reviewed-group").waitFor();
            assert((await dialog.innerText()).includes(target));
            await capture(kind + "-review", "dialog[open]");
            await dialog.locator(".dialog-close").first().click();
          }
        }
      }
    } finally {
      await theme(initial.language, initial.dark);
    }
    assert.deepEqual(errors, []);
    console.log(checked + " simulator screens checked");
  } finally {
    await context.close();
  }
}
check().catch(error => { console.error(error); process.exitCode = 1; });
