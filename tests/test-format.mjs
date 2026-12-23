import { createRequire } from "module";
import assert from "assert";
import fs from "fs";
const require = createRequire(import.meta.url);
const { formatCode, indentForNewLine, supported, autoFormat, mapCursor } = require("../format.js");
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

// The exact phone shape: else and its brace on their own lines.
check("else on own line joins",
  'print ("Blxkhearted Xvn");\nlet age = 16;\nif (age >= 18)\n{print("adult");}\nelse\n{print("minor");}',
  'print("Blxkhearted Xvn");\nlet age = 16;\nif (age >= 18) {\n  print("adult");\n} else {\n  print("minor");\n}\n');

/* ---------- auto-format while typing ---------- */
{
  // Messy code, cursor at end: formats, cursor lands after final brace.
  const messy = 'if(age>=18){print("adult");}else{print("minor");}';
  const r = autoFormat(messy, "xvn", messy.length, messy.length);
  assert(r, "auto-format applies to messy code");
  assert.strictEqual(r.code,
    'if (age >= 18) {\n  print("adult");\n} else {\n  print("minor");\n}\n');
  assert.strictEqual(r.code[r.cursor - 1], "}", "cursor stays after final brace");
  passed++; console.log("ok - auto-format messy if/else, cursor kept");

  // Cursor mid-code stays after the same token.
  const mid = "print(age*2);";
  const at = mid.indexOf("age") + 3;
  const r2 = autoFormat(mid, "xvn", at, at);
  assert.strictEqual(r2.code, "print(age * 2);\n");
  assert.strictEqual(r2.code.slice(0, r2.cursor), "print(age", "cursor after age");
  passed++; console.log("ok - auto-format cursor mapping mid-code");

  // Already formatted: no-op.
  assert.strictEqual(autoFormat(r.code, "xvn", r.code.length - 1, r.code.length - 1), null);
  // Inside a string (space is content): never reformat.
  const str = 'print("Blxkhearted Xvn");';
  assert.strictEqual(autoFormat(str, "xvn", str.indexOf("Xvn"), str.indexOf("Xvn")), null);
  // Unterminated string being typed.
  const open = 'print("Blxk';
  assert.strictEqual(autoFormat(open, "xvn", open.length, open.length), null);
  // Right after a space: typist is mid-spacing.
  assert.strictEqual(autoFormat("let ", "xvn", 4, 4), null);
  // Fresh indented line after Enter into a block.
  const fresh = "if(age>=18){\n  ";
  assert.strictEqual(autoFormat(fresh, "xvn", fresh.length, fresh.length), null);
  // Inside a comment.
  const com = "print(1); // note ; {";
  assert.strictEqual(autoFormat(com, "xvn", com.length, com.length), null);
  // Selection active, unsupported language, empty code.
  assert.strictEqual(autoFormat(mid, "xvn", 2, 6), null);
  assert.strictEqual(autoFormat("x=1", "python", 3, 3), null);
  assert.strictEqual(autoFormat("", "xvn", 0, 0), null);
  passed++; console.log("ok - auto-format guards (string/comment/space/selection/lang)");

  // mapCursor basics.
  assert.strictEqual(mapCursor("let age=16;", "let age = 16;\n", 11), 13);
  assert.strictEqual(mapCursor("abc", "a b c", 0), 0);
  passed++; console.log("ok - mapCursor");
}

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
assert(sw.includes("format.js") && sw.includes("xvn-studio-v7"), "offline cache updated");
passed++; console.log("ok - phone-visible Format button wiring");

// Auto-format wiring: typing pause + on Run, button stays optional.
assert(app.includes("scheduleAutoFormat") && app.includes("autoFormatNow"), "typing auto-format wired");
assert(app.includes("formatBeforeRun()"), "format on Run wired");
assert(app.includes("history(Undo|Redo)"), "no re-format after undo");
assert(app.includes("compositionstart"), "no format during IME composition");
passed++; console.log("ok - auto-format wiring (typing + Run, undo-safe)");

console.log(`\n${passed} format tests passed`);
