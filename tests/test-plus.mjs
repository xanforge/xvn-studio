import { createRequire } from "module";
import assert from "assert";
import fs from "fs";
const require = createRequire(import.meta.url);
const P = require("../plus.js");
let passed = 0;
function check(name, fn) { fn(); passed++; console.log("ok -", name); }

/* TypeScript transpile-lite */
check("ts interface/enum/annotations run", () => {
  const ts = `interface User { name: string; age: number }
    enum Color { Red, Green = 5, Blue }
    type ID = string;
    const u: User = { name: "Xvn", age: 24 };
    function greet(name: string, punct?: string): string { return "Yo " + name + (punct || "!"); }
    let xs: number[] = [1, 2, 3];
    const first = xs[0] as number;
    class Box<T> { value: T; constructor(v: T) { this.value = v; } }
    globalThis.__tsOut = [greet(u.name), Color.Green, Color.Blue, first, new Box(7).value];`;
  eval(P.transpileTS(ts));
  assert.deepStrictEqual(globalThis.__tsOut, ["Yo Xvn!", 5, 6, 1, 7]);
});
check("ts generics call + access modifiers", () => {
  const js = P.transpileTS("function id<T>(x: T): T { return x; }\nclass A { private secret: number = 3; get(): number { return this.secret; } }\nglobalThis.__g = [id(9), new A().get()];");
  eval(js);
  assert.deepStrictEqual(globalThis.__g, [9, 3]);
});

/* LSP-lite */
check("lsp symbols/completions/diagnostics", () => {
  const code = "fn greet(name) {\n  return name;\n}\nlet rr = 12;\nprint(greet(\"Xvn\"));";
  const syms = P.symbols(code, "xvn").map(s => s.name);
  assert(syms.includes("greet") && syms.includes("rr"));
  assert(P.completions(code, "xvn", "gr").includes("greet"));
  assert(P.completions(code, "python", "pr").includes("print"));
  const d = P.diagnostics("let x = (1;\nlet s = \"oops;\nTODO fix", "xvn");
  assert(d.some(x => x.message.includes("Unclosed")));
  assert(d.some(x => x.message.includes("Unterminated")));
  assert.strictEqual(P.diagnostics("let x = 1;\nprint(x);", "xvn").filter(x => x.severity === "error").length, 0);
});

/* share link */
check("share encode/decode unicode", () => {
  const state = { tabs: [{ name: "a.xvn", code: "print('héllo — ✓')" }] };
  assert.deepStrictEqual(P.decodeShare(P.encodeShare(state)), state);
});

/* debugger instrumentation */
check("instrumentJS breakpoints", () => {
  const out = P.instrumentJS("let a = 1;\nlet b = 2;\n}", [2, 3]);
  assert(out.includes("await __bp(2); let b = 2;"));
  assert(!out.includes("__bp(3)"));
});

/* trading */
check("sevCalc 1:8 + sizing", () => {
  const r = P.sevCalc({ entry: 100, sl: 99, tp: 112, balance: 1000, riskPct: 1 });
  assert.strictEqual(r.rr, 12); assert.strictEqual(r.verdict.startsWith("TAKE"), true);
  assert.strictEqual(r.riskAmount, 10); assert.strictEqual(r.units, 10);
  assert.strictEqual(P.sevCalc({ entry: 100, sl: 99, tp: 103 }).verdict.startsWith("SKIP"), true);
  assert(P.sevCalc({ entry: 5, sl: 5, tp: 9 }).error);
});
check("ladderSim", () => {
  const r = P.ladderSim(10, 30);
  // 50%@2x=10, 20%@5x=10, 15%@10x=15, 10%@25x=25, moonbag 5%*30*10=15
  assert.strictEqual(r.banked, 60); assert.strictEqual(r.total, 75);
  assert.strictEqual(P.ladderSim(10, 1.5).banked, 0);
});

/* CSV */
check("parseCSV quoted + series", () => {
  const rows = P.parseCSV('Day,Streams\n"Mon, 1st",120\nTue,180');
  assert.deepStrictEqual(rows[1], ["Mon, 1st", "120"]);
  const s = P.csvSeries(rows);
  assert.deepStrictEqual(s.values, [120, 180]);
});

/* regex */
check("regexTest + explain + invalid", () => {
  const r = P.regexTest("\\w+@\\w+\\.\\w+", "g", "a@b.com and c@d.io");
  assert.strictEqual(r.matches.length, 2);
  assert(P.explainRegex("\\d+").join(" ").includes("digit"));
  assert.strictEqual(P.regexTest("(", "g", "x").ok, false);
});

/* colour / a11y */
check("contrastRatio", () => {
  assert.strictEqual(P.contrastRatio("#000000", "#ffffff"), 21);
  assert(P.contrastRatio("#f5c518", "#111111") > 4.5);
  assert.strictEqual(P.contrastRatio("nope", "#fff"), null);
});
check("accessibilityAudit", () => {
  const bad = P.accessibilityAudit('<html><body><h1>A</h1><h3>B</h3><img src="x.png"><a href="#">click here</a></body></html>');
  assert(bad.some(i => i.message.includes("alt")));
  assert(bad.some(i => i.message.includes("lang")));
  assert(bad.some(i => i.message.includes("Heading jumps")));
  const good = P.accessibilityAudit('<html lang="en"><head><title>T</title></head><body><h1>A</h1><img src="x" alt="X"></body></html>');
  assert.strictEqual(good[0].severity, "ok");
});

/* security */
check("securityScan", () => {
  const f = P.securityScan('const api_key = "supersecret123";\neval(userInput);\nel.innerHTML = data;');
  assert(f.some(x => x.severity === "high"));
  assert(f.some(x => x.message.includes("eval")));
  assert.strictEqual(P.securityScan("const x = 1;").length, 0);
});

/* music */
check("lyricStats rhyme + syllables", () => {
  const st = P.lyricStats("witness is the voice\nI made the choice\nrunning through the night");
  assert.strictEqual(st.lines, 3);
  assert.strictEqual(st.rhymeScheme.slice(0, 2), "AA");
  assert(P.syllables("witness") >= 2);
});

/* offline AI + ghost */
check("offlineSnippet + ghost", () => {
  assert(P.offlineSnippet("fibonacci", "xvn").includes("fn fib"));
  assert(P.offlineSnippet("fetch api", "javascript").includes("fetch"));
  assert(P.ghostSuggestion("fn greet() {", "xvn").includes("return"));
  assert.strictEqual(P.ghostSuggestion("let x = 1;", "xvn"), "");
});

/* catalogs / challenges / profiler / builder */
check("catalogs search", () => {
  assert(P.searchCatalog(P.PACKAGES, "lodash").length === 1);
  assert(P.searchCatalog(P.PLUGIN_STORE, "").length >= 6);
  assert(P.searchCatalog(P.MARKETPLACE, "course").length >= 1);
});
check("challenges check functions", () => {
  const c1 = P.CHALLENGES[0];
  assert.strictEqual(c1.check('print("Xvn");', ["Xvn"]), true);
  assert.strictEqual(c1.check("let x = 1;", []), false);
});
check("profileStats", () => {
  const st = P.profileStats([1, 2, 3, 4]);
  assert.strictEqual(st.runs, 4); assert.strictEqual(st.avgMs, 2.5); assert.strictEqual(st.maxMs, 4);
});
check("builderHTML", () => {
  const html = P.builderHTML([{ type: "heading", text: "Hi", color: "#fff", bg: "#111", align: "center" }], "T");
  assert(html.includes("<h1") && html.includes("Hi") && html.includes("<title>T</title>"));
});

/* UI wiring present */
check("features3 panels + offline assets wired", () => {
  const root = new URL("../", import.meta.url);
  const f3 = fs.readFileSync(new URL("features3.js", root), "utf8");
  for (const label of ["LSP-lite", "ghost", "Debugger", "Profiler", "Plugin store", "Marketplace",
    "Packages", "Cloud sync", "Collaboration", "Visual UI builder", "APK export", "Game canvas",
    "Notebooks", "Deploy panel", "Security mode", "Trading mode", "Music", "Offline AI",
    "Voice coding", "Screenshot", "Figma", "Database GUI", "API tester", "Regex lab",
    "Colour", "Accessibility", "Learn mode", "Pro tier"])
    assert(f3.includes(label), "missing panel: " + label);
  const index = fs.readFileSync(new URL("index.html", root), "utf8");
  assert(index.includes("plus.js") && index.includes("features3.js"));
  const sw = fs.readFileSync(new URL("sw.js", root), "utf8");
  assert(sw.includes("plus.js") && sw.includes("features3.js") && sw.includes("pro.html") && sw.includes("sql.js"));
  assert(fs.existsSync(new URL("pro.html", root)));
  const app = fs.readFileSync(new URL("app.js", root), "utf8");
  assert(app.includes("transpileTS"), "TS runner not wired");
});

console.log(`\n${passed} plus tests passed`);
