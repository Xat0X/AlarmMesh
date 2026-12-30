// Render the same editable artwork for the docs, panel and HA brand endpoint.
// Run from the repository root with the same Playwright install as check-redesign.
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require(process.env.ALARMMESH_PLAYWRIGHT || "playwright");

const artwork = "assets/branding";
const brand = "custom_components/alarmmesh/brand";

function symbol(small) {
  const nodes = [[128,37],[206,82],[206,171],[128,216],[50,171],[50,82]];
  return `<defs>
    <linearGradient id="sky" x1="0" x2="0.8" y1="0" y2="1">
      <stop stop-color="#6324da"/><stop offset=".58" stop-color="#2b1984"/><stop offset="1" stop-color="#0b164c"/>
    </linearGradient>
  </defs>
  <rect width="256" height="256" rx="56" fill="url(#sky)"/>
  <g fill="none" stroke-linejoin="round" stroke-linecap="round">
    <path d="M50 82V171L128 216 206 171V82 M50 125H206 M128 125V216" stroke="#c6baff" stroke-width="${small ? 14 : 9}"/>
    <path d="M50 82L128 37 206 82" stroke="#48f5d0" stroke-width="${small ? 16 : 11}"/>
  </g>
  <g stroke="#48f5d0" stroke-width="${small ? 0 : 9}" fill="${small ? "#48f5d0" : "#20136e"}">
    ${nodes.map(([x,y])=>`<circle cx="${x}" cy="${y}" r="${small ? 19 : 12}"/>`).join("\n    ")}
  </g>
  <circle cx="128" cy="125" r="${small ? 52 : 47}" fill="#fff"/>
  ${small ? "" : '<circle cx="128" cy="125" r="28" fill="none" stroke="#6441df" stroke-width="7"/>\n  '}<circle cx="128" cy="125" r="${small ? 21 : 11}" fill="#ff6858"/>`;
}

// Outlined letters keep the lockup portable, even on systems without Segoe UI.
function wordmark(dark) {
  return `<g transform="translate(295 73) scale(1.1)" fill-rule="evenodd">
    <g fill="${dark ? "#f5f5ff" : "#181936"}">
      <path d="M0 98L30 5H50L80 98H62L56 77H24L18 98ZM28 62H52L40 23Z"/>
      <path d="M88 0H104V98H88Z"/>
      <path d="M117 37Q127 27 147 27Q177 27 177 54V98H162V90Q155 100 139 100Q114 100 114 78Q114 55 145 55H161V53Q161 41 146 41Q133 41 125 48ZM161 67H146Q130 67 130 77Q130 87 143 87Q161 87 161 70Z"/>
      <path d="M188 29H204V41Q211 26 230 28V45Q204 42 204 66V98H188Z"/>
      <path d="M238 29H254V38Q261 27 275 27Q290 27 296 40Q304 27 320 27Q344 27 344 55V98H328V58Q328 42 315 42Q299 42 299 61V98H283V58Q283 42 270 42Q254 42 254 61V98H238Z"/>
    </g>
    <g fill="${dark ? "#bcb2ff" : "#5842c8"}">
      <path d="M359 98V5H378L406.5 57L435 5H454V98H437V33L412 79H401L376 33V98Z"/>
      <path d="M532 69H481Q483 86 502 86Q514 86 522 78L530 89Q520 100 501 100Q464 100 464 64Q464 27 499 27Q534 27 532 69ZM481 57H516Q515 41 499 41Q484 41 481 57Z"/>
      <path d="M595 37L587 48Q579 40 567 40Q556 40 556 48Q556 54 573 57Q597 62 597 78Q597 100 568 100Q550 100 539 89L547 78Q557 87 569 87Q581 87 581 79Q581 73 565 70Q540 65 540 49Q540 27 568 27Q584 27 595 37Z"/>
      <path d="M607 0H623V38Q630 27 645 27Q670 27 670 55V98H654V58Q654 42 640 42Q623 42 623 61V98H607Z"/>
    </g>
  </g>`;
}

async function render(page, name, sizes, haName) {
  const wide = name.startsWith("logo");
  const width = wide ? 1032 : 256;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="256" viewBox="0 0 ${width} 256" role="img" aria-label="AlarmMesh">
  ${symbol(name === "favicon")}${wide ? "\n  " + wordmark(name.endsWith("dark")) : ""}
</svg>\n`;
  const base = path.join(artwork, "alarmmesh-" + name);
  fs.writeFileSync(base + ".svg", svg);
  for (const height of sizes) {
    const png = await page.evaluate(async ({svg, w, h}) => {
      const img = new Image();
      img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
      await img.decode();
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      canvas.getContext("2d").drawImage(img, 0, 0, w, h);
      return canvas.toDataURL().split(",")[1];
    }, {svg, w:width * height / 256, h:height});
    const bytes = Buffer.from(png, "base64");
    if (!wide || height === 512)
      fs.writeFileSync(base + (wide ? "" : "-" + height) + ".png", bytes);
    if (haName && [256,512].includes(height))
      fs.writeFileSync(path.join(brand, haName + (height === 512 ? "@2x" : "") + ".png"), bytes);
  }
}

(async () => {
  const browser = await chromium.launch({args:["--disable-background-networking"]});
  try {
    const page = await browser.newPage();
    await render(page, "icon", [128,180,192,256,512,1024], "icon");
    await render(page, "favicon", [16,32,48,64]);
    await render(page, "logo-light", [256,512], "logo");
    await render(page, "logo-dark", [256,512], "dark_logo");
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
