import { createRequire } from "module";
import assert from "assert";
import fs from "fs";
const require = createRequire(import.meta.url);
const { formatCode, indentForNewLine, supported } = require("../format.js");
const { runXvn } = require("../xvn.js");
let passed = 0;
function check(name, src, expected, lang = "xvn") {
  const formatted = formatCode(src, lang);
  assert.strictEqual(formatted, expected, `${name}:\n${formatted}`);
  assert.strictEqual(formatCode(formatted, lang), formatted, `${name}: not idempotent`);
  passed++; console.log("ok -", name);
}

// The exact shape from the phone screenshot: brace on its own line.
check("if/else brace on own line",
  'print ("Blxkhearted Xvn");\nlet age = 16;\nif (age >= 18)\n{print("adult");} else {print("minor");}',
  'print("Blxkhearted Xvn");\nlet age = 16;\nif (age >= 18) {\n  print("adult");\n} else {\n  print("minor");\n}\n');

check("nested function + if",
  "fn fib(n){if(n<2){return n;} return fib(n-1)+fib(n-2);} print(fib(10));",
  "fn fib(n) {\n  if (n < 2) {\n    return n;\n  }\n  return fib(n - 1) + fib(n - 2);\n}\nprint(fib(10));\n");

check("class methods dedent correctly",
  'class A{init(n){this.name=n;} speak(){return this.name+" sound";}}',
  'class A {\n  init(n) {\n    this.name = n;\n  }\n  speak() {\n    return this.name + " sound";\n  }\n}\n');

check("map literal stays inline",
  'let m={pair:"XAUUSD",rr:12}; print(m.pair);',
  'let m = { pair: "XAUUSD", rr: 12 };\nprint(m.pair);\n');

check("match expression stays inline",
  'let label=match 100 {100=>"perfect", n=>"scored {n}"}; print(label);',
  'let label = match 100 { 100 => "perfect", n => "scored {n}" };\nprint(label);\n');

check("strings and comments untouched",
  'let s="a;b{c}  spaced"; // keep ; { }\nprint(s);',
  'let s = "a;b{c}  spaced";\n// keep ; { }\nprint(s);\n');

check("try/catch joins",
  'try{throw Error("x");}catch(e){print(e.message);}',
  'try {\n  throw Error("x");\n} catch (e) {\n  print(e.message);\n}\n');

check("anonymous fn assignment",
  "let f=fn(x){return x*2;}; print(f(2));",
  "let f = fn(x) {\n  return x * 2;\n};\nprint(f(2));\n");

check("json pretty",
  '{"a":[1,2],"b":{"c":true}}',
  '{\n  "a": [\n    1,\n    2\n  ],\n  "b": {\n    "c": true\n  }\n}\n',
  "json");

// Formatted Xvn still runs with identical output.
for (const src of [
  "fn fib(n){if(n<2){return n;} return fib(n-1)+fib(n-2);} print(fib(10));",
  'let age=16; if(age>=18){print("adult");}else{print("minor");}',
  'class A{init(n){this.name=n;} speak(){return this.name+" sound";}} print(A("Rex").speak());',
]) {
  const before = runXvn(src), after = runXvn(formatCode(src, "xvn"));
  assert(before.ok && after.ok, after.error);
  assert.deepStrictEqual(after.output, before.output);
  passed++; console.log("ok - formatted output parity");
}

assert.strictEqual(indentForNewLine("if (age >= 18) {", "xvn"), "  ");
assert.strictEqual(indentForNewLine("  print(age);", "xvn"), "  ");
assert.strictEqual(indentForNewLine("    if (x) {", "xvn"), "      ");
assert.strictEqual(indentForNewLine("def f():", "python"), "  ");
assert.strictEqual(formatCode("x = 1\n", "python"), null);
assert(supported("xvn") && supported("json") && !supported("python"));
passed++; console.log("ok - auto-indent helper + supported langs");

// Phone-visible button wiring.
const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
const app = fs.readFileSync(new URL("../app.js", import.meta.url), "utf8");
const css = fs.readFileSync(new URL("../style.css", import.meta.url), "utf8");
const sw = fs.readFileSync(new URL("../sw.js", import.meta.url), "utf8");
assert(html.includes('id="formatBtnBar"') && html.includes("✦ Format"), "action-bar Format button");
assert(html.indexOf('id="actionBar"') < html.indexOf('id="formatBtnBar"'), "Format inside action bar");
assert(html.includes('src="format.js"'), "format.js loaded");
assert(app.includes("formatCurrent") && app.includes("indentForNewLine"), "app wiring");
assert(css.includes("repeat(5,1fr)"), "five phone action buttons");
assert(sw.includes("format.js") && sw.includes("xvn-studio-v6"), "offline cache updated");
passed++; console.log("ok - phone-visible Format button wiring");

console.log(`\n${passed} format tests passed`);
