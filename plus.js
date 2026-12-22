/* Xvn Studio Plus — pure logic for the 30-improvement pack.
   UMD: browser window.StudioPlus + Node require() for tests. No DOM here. */
(function (global) {
"use strict";

/* ---------- TypeScript transpile-lite ----------
   Strips common type syntax so simple TS runs as JS. Honest subset:
   interfaces/types/enums removed (enum -> object), annotations removed,
   generics on calls/declarations removed, `as` casts, access modifiers,
   definite-assignment !, optional ? on params. Not a full TS compiler. */
function transpileTS(src) {
  let s = String(src);
  const enums = [];
  s = s.replace(/\benum\s+(\w+)\s*\{([^}]*)\}/g, (m, name, body) => {
    let i = 0; const pairs = [];
    for (const part of body.split(",")) {
      const p = part.trim(); if (!p) continue;
      const mm = p.match(/^(\w+)(?:\s*=\s*(.+))?$/);
      if (mm) { const v = mm[2] !== undefined ? mm[2].trim() : String(i); pairs.push(`${mm[1]}:${v}`); if (/^\d+$/.test(v)) i = +v + 1; else i++; }
    }
    enums.push(name);
    return `const ${name} = {${pairs.join(", ")}};`;
  });
  s = s.replace(/\b(interface|type)\s+\w+(?:<[^>]*>)?(?:\s+extends\s+[\w<>, ]+)?\s*\{[^}]*\}/g, "");
  s = s.replace(/\btype\s+\w+(?:<[^>]*>)?\s*=\s*[^;]+;/g, "");
  s = s.replace(/\bimport\s+type\s+[^;]+;/g, "");
  s = s.replace(/\b(public|private|protected|readonly|abstract|declare)\s+/g, "");
  s = s.replace(/\bimplements\s+[\w<>, ]+(?=\{)/g, "");
  // function/method return types: ) : Type {  or ) : Type =>
  s = s.replace(/\)\s*:\s*[\w<>\[\]|& ]+?(?=\s*(?:\{|=>))/g, ")");
  // variable annotations: let x: Type = / const x: Type;
  s = s.replace(/\b(let|const|var)\s+(\w+)\s*:\s*[^=;\n]+?(?=\s*(?:=|;|\n))/g, "$1 $2");
  // parameter annotations inside parens: (a: number, b?: string = "x")
  s = s.replace(/\(([^()]*)\)/g, (m, inner) => {
    if (!inner.includes(":")) return m;
    const parts = inner.split(",").map(p => {
      const mm = p.match(/^(\s*\.{0,3}\w+)\??\s*:\s*[^=]+?(\s*=.*)?$/s);
      return mm ? mm[1] + (mm[2] || "") : p;
    });
    return "(" + parts.join(",") + ")";
  });
  // class field annotations: name: Type; / name!: Type = v;
  s = s.replace(/(^|[{;\n]\s*)(\w+)!?\s*:\s*[\w<>\[\]| ]+?(?=\s*(?:=|;))/gm, "$1$2");
  // generics: foo<T>( -> foo( ; class Box<T> -> class Box
  s = s.replace(/(\w+)<[\w<>, \[\]|]+>(?=\s*\()/g, "$1");
  s = s.replace(/\b(class|function)\s+(\w+)<[^>]*>/g, "$1 $2");
  // as casts + non-null assertion
  s = s.replace(/\s+as\s+[\w<>\[\]|]+/g, "");
  s = s.replace(/(\w)!([.;,)\]])/g, "$1$2");
  return s;
}

/* ---------- LSP-lite: symbols, completions, diagnostics ---------- */
const BUILTINS = {
  xvn: "print len type str int float bool range input assert map filter enumerate zip sorted reversed abs min max sum".split(" "),
  python: "print len range type str int float list dict set tuple sum min max abs sorted enumerate zip input open isinstance".split(" "),
  javascript: "console Math JSON Object Array String Number Promise fetch setTimeout parseInt parseFloat isNaN".split(" "),
  typescript: "console Math JSON Object Array String Number Promise fetch setTimeout parseInt parseFloat".split(" "),
};
const KEYWORDS_LSP = {
  xvn: "let const fn return if elif else while for in class extends try catch throw import match break continue true false null and or not".split(" "),
  python: "def return if elif else while for in class import from try except raise with lambda pass break continue and or not True False None".split(" "),
  javascript: "const let var function return if else while for of class extends try catch throw import export async await new typeof true false null".split(" "),
  typescript: "const let var function return if else while for of class interface type enum extends try catch throw import export async await true false null".split(" "),
  php: "echo function return if elseif else foreach class extends try catch throw new true false null".split(" "),
  c: "int char void float double struct return if else while for sizeof static const printf malloc free".split(" "),
  ruby: "def end class module return if elsif else unless while begin rescue raise require puts true false nil".split(" "),
};
function symbols(code, lang) {
  const out = []; const lines = String(code).split("\n");
  const pats = [
    /\b(?:fn|function|def|func)\s+(\w+)/, /\bclass\s+(\w+)/,
    /\b(?:let|const|var)\s+(\w+)/, /^\s*(\w+)\s*\(.*\)\s*\{/, /\binterface\s+(\w+)/, /\benum\s+(\w+)/,
  ];
  lines.forEach((line, i) => {
    for (const p of pats) { const m = line.match(p); if (m) { out.push({ name: m[1], line: i + 1 }); break; } }
  });
  return out;
}
function completions(code, lang, prefix) {
  const words = new Set([...(KEYWORDS_LSP[lang] || []), ...(BUILTINS[lang] || []),
    ...symbols(code, lang).map(s => s.name),
    ...(String(code).match(/[A-Za-z_]\w{2,}/g) || [])]);
  return [...words].filter(w => !prefix || (w.startsWith(prefix) && w !== prefix)).sort().slice(0, 30);
}
function diagnostics(code, lang) {
  const out = []; const lines = String(code).split("\n");
  const pairs = { "(": ")", "[": "]", "{": "}" };
  const stack = [];
  let inStr = null;
  lines.forEach((line, li) => {
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (inStr) { if (c === "\\") i++; else if (c === inStr) inStr = null; continue; }
      if (c === '"' || c === "'" || c === "`") { inStr = c; continue; }
      if (pairs[c]) stack.push({ c, line: li + 1 });
      else if (")]}".includes(c)) {
        const top = stack.pop();
        if (!top || pairs[top.c] !== c) out.push({ line: li + 1, severity: "error", message: `Unmatched '${c}'` });
      }
    }
    if (inStr && inStr !== "`") { out.push({ line: li + 1, severity: "error", message: "Unterminated string" }); inStr = null; }
    if (/\b(TODO|FIXME|XXX)\b/.test(line)) out.push({ line: li + 1, severity: "info", message: "TODO/FIXME marker" });
    if (line.length > 140) out.push({ line: li + 1, severity: "warn", message: "Line over 140 chars" });
    if (/\bconsole\.log\b/.test(line) && (lang === "javascript" || lang === "typescript"))
      out.push({ line: li + 1, severity: "info", message: "console.log left in code" });
  });
  for (const s of stack) out.push({ line: s.line, severity: "error", message: `Unclosed '${s.c}'` });
  if ((lang === "xvn" || lang === "javascript" || lang === "typescript" || lang === "c" || lang === "php")) {
    const declared = new Set(symbols(code, lang).map(s => s.name));
    lines.forEach((line, li) => {
      const m = line.match(/^\s*(\w+)\s*=(?!=)/);
      if (m && !declared.has(m[1]) && !/^(let|const|var)$/.test(m[1]))
        out.push({ line: li + 1, severity: "warn", message: `Assignment to undeclared '${m[1]}' (declare with let/const?)` });
    });
  }
  return out.sort((a, b) => a.line - b.line);
}

/* ---------- share-link encode/decode (collaboration / cloud) ---------- */
function encodeShare(state) {
  const json = JSON.stringify(state);
  const b64 = (typeof Buffer !== "undefined")
    ? Buffer.from(json, "utf8").toString("base64")
    : btoa(unescape(encodeURIComponent(json)));
  return b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function decodeShare(s) {
  const b64 = String(s).replace(/-/g, "+").replace(/_/g, "/");
  const json = (typeof Buffer !== "undefined")
    ? Buffer.from(b64, "base64").toString("utf8")
    : decodeURIComponent(escape(atob(b64)));
  return JSON.parse(json);
}

/* ---------- debugger instrumentation (JS) ---------- */
function instrumentJS(code, breakpoints) {
  const bp = new Set(breakpoints || []);
  return String(code).split("\n").map((line, i) => {
    const n = i + 1;
    if (!bp.has(n) || !line.trim() || /^\s*[}\])]/.test(line)) return line;
    return `await __bp(${n}); ${line}`;
  }).join("\n");
}

/* ---------- SEV trading calculator ---------- */
function sevCalc({ entry, sl, tp, balance, riskPct }) {
  entry = +entry; sl = +sl; tp = +tp; balance = +balance || 0; riskPct = +riskPct || 0;
  const risk = Math.abs(entry - sl), reward = Math.abs(tp - entry);
  if (!risk) return { error: "SL equals entry — risk is zero" };
  const rr = reward / risk;
  const riskAmt = balance * riskPct / 100;
  return {
    direction: tp > entry ? "BUY" : "SELL", risk, reward, rr: +rr.toFixed(2),
    verdict: rr >= 8 ? "TAKE — meets 1:8" : rr >= 5 ? "WATCH — below 1:8" : "SKIP — below 1:8",
    riskAmount: +riskAmt.toFixed(2),
    units: riskAmt ? +(riskAmt / risk).toFixed(4) : null,
    potentialProfit: +(riskAmt * rr).toFixed(2),
  };
}
function ladderSim(amount, peakX) {
  const rungs = [[2, .5], [5, .2], [10, .15], [25, .1]];
  let banked = 0, left = 1; const rows = [];
  for (const [x, frac] of rungs) {
    if (peakX >= x) { const got = amount * frac * x; banked += got; left -= frac; rows.push({ x, sold: frac, got: +got.toFixed(2) }); }
  }
  const moon = amount * left * peakX;
  return { rows, banked: +banked.toFixed(2), moonbagValue: +moon.toFixed(2), total: +(banked + moon).toFixed(2) };
}

/* ---------- CSV + charts data ---------- */
function parseCSV(text) {
  const rows = []; let row = [], cur = "", inQ = false;
  const s = String(text);
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (inQ) { if (c === '"') { if (s[i + 1] === '"') { cur += '"'; i++; } else inQ = false; } else cur += c; }
    else if (c === '"') inQ = true;
    else if (c === ",") { row.push(cur); cur = ""; }
    else if (c === "\n") { row.push(cur.replace(/\r$/, "")); rows.push(row); row = []; cur = ""; }
    else cur += c;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return rows.filter(r => r.some(c => c.trim() !== ""));
}
function csvSeries(rows) {
  if (rows.length < 2) return { labels: [], values: [] };
  const labels = [], values = [];
  for (const r of rows.slice(1)) { labels.push(r[0]); values.push(parseFloat(r[1]) || 0); }
  return { labels, values, header: rows[0] };
}

/* ---------- regex lab ---------- */
function regexTest(pattern, flags, text) {
  try {
    const re = new RegExp(pattern, flags.includes("g") ? flags : flags + "g");
    const matches = []; let m, guard = 0;
    while ((m = re.exec(text)) && guard++ < 500) {
      matches.push({ match: m[0], index: m.index, groups: m.slice(1) });
      if (m[0] === "") re.lastIndex++;
    }
    return { ok: true, matches };
  } catch (e) { return { ok: false, error: e.message }; }
}
function explainRegex(pattern) {
  const bits = [];
  const rules = [[/\\d/, "\\d = digit"], [/\\w/, "\\w = word char"], [/\\s/, "\\s = whitespace"],
    [/\.\+/, ".+ = one or more of anything"], [/\.\*/, ".* = zero or more of anything"],
    [/\[([^\]]+)\]/, "[$1] = character class"], [/^[^[]*\^/, "^ = start of line"],
    [/\$$/, "$ = end of line"], [/\((?!\?)/, "(...) = capture group"],
    [/\{(\d+),?(\d*)\}/, "{$1,$2} = repeat count"], [/\|/, "| = or"], [/\?/, "? = optional / lazy"]];
  for (const [re, label] of rules) if (re.test(pattern)) bits.push(label.replace("$1", (pattern.match(re) || [])[1] || "").replace("$2", (pattern.match(re) || [])[2] || ""));
  return bits;
}

/* ---------- colour / accessibility ---------- */
function hexToRgb(hex) {
  const m = String(hex).replace("#", "").match(/^([0-9a-f]{6}|[0-9a-f]{3})$/i);
  if (!m) return null;
  let h = m[1]; if (h.length === 3) h = h.split("").map(c => c + c).join("");
  return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));
}
function luminance([r, g, b]) {
  const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
function contrastRatio(fg, bg) {
  const a = hexToRgb(fg), b = hexToRgb(bg);
  if (!a || !b) return null;
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return +(((l1 + 0.05) / (l2 + 0.05)).toFixed(2));
}
function accessibilityAudit(html) {
  const s = String(html); const issues = [];
  const imgs = s.match(/<img\b[^>]*>/gi) || [];
  imgs.forEach((t, i) => { if (!/\balt\s*=/.test(t)) issues.push({ severity: "error", message: `Image ${i + 1} missing alt text` }); });
  const inputs = s.match(/<input\b[^>]*>/gi) || [];
  inputs.forEach((t, i) => { if (!/aria-label|id\s*=/.test(t)) issues.push({ severity: "warn", message: `Input ${i + 1} has no label/id` }); });
  if (/<html(?![^>]*\blang=)/i.test(s)) issues.push({ severity: "warn", message: "<html> missing lang attribute" });
  if (!/<title>/i.test(s) && /<html/i.test(s)) issues.push({ severity: "warn", message: "Missing <title>" });
  const heads = [...s.matchAll(/<h([1-6])\b/gi)].map(m => +m[1]);
  for (let i = 1; i < heads.length; i++)
    if (heads[i] > heads[i - 1] + 1) issues.push({ severity: "warn", message: `Heading jumps h${heads[i - 1]} → h${heads[i]}` });
  if (/<a\b[^>]*>\s*(click here|here|link)\s*<\/a>/i.test(s))
    issues.push({ severity: "warn", message: "Non-descriptive link text ('click here')" });
  if (/\btabindex\s*=\s*["']?[1-9]/i.test(s)) issues.push({ severity: "warn", message: "Positive tabindex breaks tab order" });
  if (!issues.length) issues.push({ severity: "ok", message: "No basic accessibility issues found" });
  return issues;
}

/* ---------- security mode: static scan of own code ---------- */
function securityScan(code) {
  const s = String(code); const findings = [];
  const rules = [
    [/AKIA[0-9A-Z]{16}/, "critical", "Possible AWS access key in code"],
    [/-----BEGIN (RSA |EC )?PRIVATE KEY-----/, "critical", "Private key in code"],
    [/\b(api[_-]?key|secret|password|token)\s*[:=]\s*["'][^"']{8,}["']/i, "high", "Hardcoded secret-looking value"],
    [/\beval\s*\(/, "high", "eval() — code injection risk"],
    [/\.innerHTML\s*=/, "medium", "innerHTML assignment — XSS risk if data is untrusted"],
    [/document\.write\s*\(/, "medium", "document.write — XSS / performance risk"],
    [/http:\/\/(?!localhost|127\.0\.0\.1)/, "medium", "Plain http:// URL — use https"],
    [/\bmd5\b|\bsha1\b/i, "low", "Weak hash (md5/sha1) for security purposes"],
    [/SELECT\s+.+\+\s*\w|query\s*\(\s*["'`][^"'`]*\+/i, "high", "Possible SQL string concatenation — use parameters"],
    [/Math\.random\s*\(\)/, "low", "Math.random is not cryptographic"],
  ];
  const lines = s.split("\n");
  lines.forEach((line, i) => {
    for (const [re, sev, msg] of rules) if (re.test(line)) findings.push({ line: i + 1, severity: sev, message: msg });
  });
  return findings;
}

/* ---------- music / lyric tools ---------- */
function syllables(word) {
  const w = word.toLowerCase().replace(/[^a-z]/g, "");
  if (!w) return 0; if (w.length <= 3) return 1;
  const groups = w.replace(/e$/, "").match(/[aeiouy]+/g);
  return Math.max(1, groups ? groups.length : 1);
}
function lyricStats(text) {
  const lines = String(text).split("\n").filter(l => l.trim());
  const perLine = lines.map(l => ({
    line: l, words: l.trim().split(/\s+/).length,
    syllables: l.trim().split(/\s+/).reduce((a, w) => a + syllables(w), 0),
    endWord: (l.trim().split(/\s+/).pop() || "").toLowerCase().replace(/[^a-z']/g, ""),
  }));
  const rhymeKey = w => w.slice(-3);
  const scheme = []; const seen = {};
  for (const l of perLine) {
    const k = rhymeKey(l.endWord);
    if (!(k in seen)) seen[k] = String.fromCharCode(65 + Object.keys(seen).length);
    scheme.push(seen[k]);
  }
  return { lines: perLine.length, perLine, rhymeScheme: scheme.join(""),
    totalWords: perLine.reduce((a, l) => a + l.words, 0) };
}

/* ---------- offline AI snippets (local template brain) ---------- */
function offlineSnippet(prompt, lang) {
  const p = String(prompt).toLowerCase();
  const lib = [
    [/fib/, { xvn: "fn fib(n) {\n  if (n < 2) { return n; }\n  return fib(n-1) + fib(n-2);\n}\nprint(fib(10));",
      javascript: "const fib = n => n < 2 ? n : fib(n-1) + fib(n-2);\nconsole.log(fib(10));",
      python: "def fib(n):\n    return n if n < 2 else fib(n-1) + fib(n-2)\nprint(fib(10))" }],
    [/fetch|api|http/, { javascript: "const res = await fetch('https://api.example.com/data');\nconst data = await res.json();\nconsole.log(data);",
      python: "import urllib.request, json\ndata = json.load(urllib.request.urlopen('https://api.example.com/data'))\nprint(data)",
      xvn: "// Xvn browser subset has no net stdlib — use full Xvn: import http;" }],
    [/loop|count/, { xvn: "for i in range(1, 11) { print(i); }",
      javascript: "for (let i = 1; i <= 10; i++) console.log(i);",
      python: "for i in range(1, 11):\n    print(i)" }],
    [/class|object/, { xvn: "class Thing {\n  init(name) { this.name = name; }\n  greet() { return \"Yo, {this.name}\"; }\n}\nprint(Thing(\"Xvn\").greet());",
      javascript: "class Thing {\n  constructor(name) { this.name = name; }\n  greet() { return `Yo, ${this.name}`; }\n}\nconsole.log(new Thing('Xvn').greet());",
      python: "class Thing:\n    def __init__(self, name):\n        self.name = name\n    def greet(self):\n        return f'Yo, {self.name}'\nprint(Thing('Xvn').greet())" }],
    [/sort/, { javascript: "const xs = [3,1,2];\nconsole.log([...xs].sort((a,b)=>a-b));",
      python: "xs = [3,1,2]\nprint(sorted(xs))",
      xvn: "let xs = [3, 1, 2];\nprint(xs.sort());" }],
    [/rr|risk|trade|sev/, { xvn: "fn check(entry, sl, tp) {\n  let rr = (tp - entry) / (entry - sl);\n  print(\"RR 1:{rr}\");\n  print(rr >= 8 ? \"TAKE\" : \"SKIP\");\n}\ncheck(100, 99, 112);" }],
  ];
  for (const [re, byLang] of lib) if (re.test(p)) return byLang[lang] || byLang.javascript || Object.values(byLang)[0];
  return `// Offline snippet brain: try asking for fib, fetch, loop, class, sort, or trade/RR.\n// For full AI, add your own API key in the drawer (AI coding panel).`;
}
function ghostSuggestion(code, lang) {
  const tail = String(code).slice(-120);
  const rules = [
    [/fn\s+(\w+)\s*\([^)]*\)\s*\{\s*$/, "  return null;\n}"],
    [/function\s+(\w+)\s*\([^)]*\)\s*\{\s*$/, "  return null;\n}"],
    [/if\s*\([^)]*\)\s*\{\s*$/, "  \n}"],
    [/for\s+.*\{\s*$/, "  print(i);\n}"],
    [/print\(\s*$/, '"Hello from Xvn");'],
    [/console\.log\(\s*$/, "'Hello');"],
    [/let\s+(\w+)\s*=\s*$/, "0;"],
    [/const\s+(\w+)\s*=\s*$/, "0;"],
    [/class\s+(\w+)\s*\{\s*$/, "\n  init() { }\n}"],
    [/try\s*\{\s*$/, "\n} catch (e) { print(e.message); }"],
  ];
  for (const [re, s] of rules) if (re.test(tail)) return s;
  return "";
}

/* ---------- catalogs: plugins / marketplace / packages ---------- */
const PLUGIN_STORE = [
  { id: "wordcount", name: "Word Count", desc: "Words/lines/chars of current file", price: "Free", kind: "plugin" },
  { id: "sortlines", name: "Sort Lines", desc: "Sort lines A–Z", price: "Free", kind: "plugin" },
  { id: "uppercase", name: "Uppercase", desc: "Uppercase whole file", price: "Free", kind: "plugin" },
  { id: "sev-tools", name: "SEV Trading Tools", desc: "RR calculator + ladder simulator", price: "Free", kind: "plugin" },
  { id: "lyric-tools", name: "Lyric Tools", desc: "Syllables + rhyme scheme", price: "Free", kind: "plugin" },
  { id: "security-scan", name: "Security Scan", desc: "Static scan of your own code", price: "Free", kind: "plugin" },
];
const MARKETPLACE = [
  { id: "tpl-portfolio", name: "Portfolio Site Template", desc: "HTML/CSS/JS portfolio starter", price: "Free", kind: "template" },
  { id: "tpl-bot", name: "Telegram Bot Brain (Xvn)", desc: "Signal parser starter in Xvn", price: "Free", kind: "template" },
  { id: "tpl-game", name: "Canvas Game Starter", desc: "Sprite + keys game loop", price: "Free", kind: "template" },
  { id: "course-xvn", name: "Xvn Mastery Course", desc: "12 modules basics → owner (PDF)", price: "Pro", kind: "course" },
  { id: "theme-gold-pro", name: "Gold Pro Theme Pack", desc: "Extra editor themes", price: "Pro", kind: "theme" },
];
const PACKAGES = [
  { name: "lodash", registry: "npm", desc: "Utility library", use: "import _ from 'https://esm.sh/lodash';" },
  { name: "axios", registry: "npm", desc: "HTTP client", use: "import axios from 'https://esm.sh/axios';" },
  { name: "dayjs", registry: "npm", desc: "Dates, tiny", use: "import dayjs from 'https://esm.sh/dayjs';" },
  { name: "requests", registry: "pip", desc: "HTTP for Python (Pyodide: use pyodide.http)", use: "# Pyodide: from pyodide.http import pyfetch" },
  { name: "numpy", registry: "pip", desc: "Arrays (Pyodide loadPackage)", use: "# await pyodide.loadPackage('numpy')" },
  { name: "pentest", registry: "xvn", desc: "Xvn pentest stdlib (full Xvn only)", use: "import pentest; // full Xvn, authorized use only" },
  { name: "math", registry: "xvn", desc: "Xvn maths module", use: "import math;" },
];
function searchCatalog(list, q) {
  q = String(q || "").toLowerCase();
  return list.filter(x => !q || (x.name + " " + x.desc + " " + (x.registry || "")).toLowerCase().includes(q));
}

/* ---------- learn mode challenges ---------- */
const CHALLENGES = [
  { id: "c1", title: "Print your name", lang: "xvn", task: "Print your name with print().",
    check: (code, out) => /print\s*\(/.test(code) && out.length > 0 },
  { id: "c2", title: "Box + maths", lang: "xvn", task: "Store age in a box, print age + 1.",
    check: (code, out) => /\blet\b/.test(code) && out.some(l => /\d+/.test(l)) },
  { id: "c3", title: "Decision", lang: "xvn", task: "Use if/elif/else on an RR value.",
    check: (code) => /\bif\b/.test(code) && /\belif\b/.test(code) && /\belse\b/.test(code) },
  { id: "c4", title: "Loop 1–5", lang: "xvn", task: "Loop printing 1 to 5.",
    check: (code, out) => /\bfor\b|\bwhile\b/.test(code) && out.join(" ").includes("5") },
  { id: "c5", title: "Function", lang: "xvn", task: "Write fn greet(name) and call it.",
    check: (code, out) => /\bfn\s+\w+/.test(code) && out.length > 0 },
  { id: "c6", title: "Class", lang: "xvn", task: "Make a class with init + a method, use it.",
    check: (code, out) => /\bclass\b/.test(code) && out.length > 0 },
];

/* ---------- profiler stats ---------- */
function profileStats(times) {
  if (!times.length) return { runs: 0 };
  const sorted = [...times].sort((a, b) => a - b);
  const sum = times.reduce((a, b) => a + b, 0);
  return { runs: times.length, totalMs: +sum.toFixed(2), avgMs: +(sum / times.length).toFixed(3),
    minMs: +sorted[0].toFixed(3), maxMs: +sorted[sorted.length - 1].toFixed(3),
    medianMs: +sorted[Math.floor(sorted.length / 2)].toFixed(3) };
}

/* ---------- visual builder -> HTML ---------- */
function builderHTML(blocks, title) {
  const body = blocks.map(b => {
    const style = `color:${b.color || "#eee"};background:${b.bg || "transparent"};text-align:${b.align || "left"};padding:12px;`;
    if (b.type === "heading") return `<h1 style="${style}">${b.text}</h1>`;
    if (b.type === "button") return `<button style="${style}border:0;border-radius:8px;font-weight:700;cursor:pointer">${b.text}</button>`;
    if (b.type === "image") return `<img alt="${b.text}" src="${b.src || ""}" style="max-width:100%;${style}">`;
    return `<p style="${style}">${b.text}</p>`;
  }).join("\n");
  return `<!DOCTYPE html>\n<html lang="en">\n<head><meta charset="utf-8"><title>${title || "My Page"}</title></head>\n<body style="font-family:system-ui;background:#111;margin:0">\n${body}\n</body>\n</html>\n`;
}

const api = { transpileTS, symbols, completions, diagnostics, encodeShare, decodeShare,
  instrumentJS, sevCalc, ladderSim, parseCSV, csvSeries, regexTest, explainRegex,
  hexToRgb, contrastRatio, accessibilityAudit, securityScan, syllables, lyricStats,
  offlineSnippet, ghostSuggestion, PLUGIN_STORE, MARKETPLACE, PACKAGES, searchCatalog,
  CHALLENGES, profileStats, builderHTML, BUILTINS, KEYWORDS_LSP };
if (typeof module !== "undefined" && module.exports) module.exports = api;
global.StudioPlus = api;
})(typeof window !== "undefined" ? window : globalThis);
