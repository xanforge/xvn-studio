import { createRequire } from "module";
import assert from "assert";
import fs from "fs";
const require = createRequire(import.meta.url);
const R = require("../responsive.js");
let passed = 0;
function check(name, fn) { fn(); passed++; console.log("ok -", name); }

const cases = [
  // [width, height, layout, family, orientation, short]
  [320, 568, "phone-small", "phone", "portrait", false],   // small Android
  [360, 800, "phone-small", "phone", "portrait", false],   // Infinix-class
  [390, 844, "phone-small", "phone", "portrait", false],   // iPhone
  [420, 900, "phone-small", "phone", "portrait", false],   // boundary
  [421, 900, "phone", "phone", "portrait", false],
  [767, 1024, "phone", "phone", "portrait", false],        // boundary
  [768, 1024, "tablet", "tablet", "portrait", false],      // iPad portrait
  [820, 1180, "tablet", "tablet", "portrait", false],
  [1024, 768, "tablet", "tablet", "landscape", false],     // iPad landscape
  [1100, 800, "tablet", "tablet", "landscape", false],     // boundary
  [1101, 800, "desktop", "desktop", "landscape", false],
  [1366, 768, "desktop", "desktop", "landscape", false],   // laptop
  [1440, 900, "desktop", "desktop", "landscape", false],
  [1599, 900, "desktop", "desktop", "landscape", false],   // boundary
  [1600, 900, "wide", "desktop", "landscape", false],
  [1920, 1080, "wide", "desktop", "landscape", false],
  [844, 390, "tablet", "tablet", "landscape", true],       // rotated phone: short
  [1024, 500, "tablet", "tablet", "landscape", true],      // split-screen short
  [0, 0, "phone-small", "phone", "landscape", false],      // degenerate, no crash
];
check("classifyLayout across phone/tablet/desktop widths", () => {
  for (const [w, h, layout, family, orientation, short] of cases) {
    const got = R.classifyLayout(w, h);
    assert.deepStrictEqual(
      [got.layout, got.family, got.orientation, got.short],
      [layout, family, orientation, short],
      `${w}x${h} -> ${JSON.stringify(got)}`);
    assert.strictEqual(got.width, w); assert.strictEqual(got.height, h);
  }
});

check("responsive wiring: index, service worker, CSS breakpoints", () => {
  const root = new URL("../", import.meta.url);
  const index = fs.readFileSync(new URL("index.html", root), "utf8");
  assert(index.includes("responsive.js") && index.includes("layoutBadge"));
  assert(index.indexOf("responsive.js") < index.indexOf("app.js"), "responsive loads first");
  const sw = fs.readFileSync(new URL("sw.js", root), "utf8");
  assert(sw.includes("responsive.js"), "offline cache includes responsive.js");
  const css = fs.readFileSync(new URL("style.css", root), "utf8");
  for (const q of ["max-width:420px", "max-width:767px", "min-width:768px",
                   "max-width:1100px", "min-width:1101px", "min-width:1600px",
                   "data-short", "data-keyboard", "pointer:coarse", "safe-area-inset"])
    assert(css.includes(q), "missing CSS: " + q);
  const js = fs.readFileSync(new URL("responsive.js", root), "utf8");
  for (const hook of ["visualViewport", "orientationchange", "matchMedia", "data-layout"])
    assert(js.includes(hook), "missing detection hook: " + hook);
});

console.log(`\n${passed} responsive tests passed (${cases.length} width cases)`);
