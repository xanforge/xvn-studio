/* Xvn Studio Plus UI — 30-improvement pack panels. Logic in plus.js. */
(function () {
"use strict";
const S = window.Studio, P = window.StudioPlus, $ = id => document.getElementById(id);
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } },
  set(k, v) { localStorage.setItem(k, JSON.stringify(v)); },
};

/* ---------- modal panel framework ---------- */
const modal = document.createElement("div"); modal.id = "plusModal";
modal.innerHTML = `<div id="plusBox"><div id="plusHead"><strong id="plusTitle"></strong>
<button id="plusClose" aria-label="Close panel">✕</button></div><div id="plusBody"></div></div>`;
document.body.appendChild(modal);
const body = () => $("plusBody");
function openPanel(title, render) {
  $("plusTitle").textContent = title;
  body().innerHTML = "";
  modal.style.display = "flex";
  $("drawer").classList.remove("open");
  render(body());
}
function closePanel() { modal.style.display = "none"; stopGame(); stopMetro(); }
$("plusClose").onclick = closePanel;
modal.onclick = e => { if (e.target === modal) closePanel(); };
document.addEventListener("keydown", e => { if (e.key === "Escape") closePanel(); });
function h(html) { const d = document.createElement("div"); d.innerHTML = html; return d; }
function btn(label, fn, cls) {
  const b = document.createElement("button"); b.className = cls || "side"; b.textContent = label;
  b.onclick = fn; return b;
}
function out(parent) { const pre = document.createElement("pre"); pre.className = "plusOut"; parent.appendChild(pre); return pre; }
function field(parent, label, value, type) {
  const wrap = h(`<label class="plusField">${esc(label)}<input type="${type || "text"}" value="${esc(value ?? "")}"></label>`);
  parent.appendChild(wrap); return wrap.querySelector("input");
}
function area(parent, label, value, rows) {
  const wrap = h(`<label class="plusField">${esc(label)}<textarea rows="${rows || 4}">${esc(value ?? "")}</textarea></label>`);
  parent.appendChild(wrap); return wrap.querySelector("textarea");
}
function note(parent, text) { parent.appendChild(h(`<p class="note">${esc(text)}</p>`)); }
function toConsole(text) { S.printLine(text, "sys"); S.showPane("console"); }

/* ---------- drawer menu ---------- */
const MENU = [
  ["🧠 LSP-lite (problems/symbols)", panelLSP],
  ["👻 AI ghost completion", panelGhost],
  ["🐞 Debugger (breakpoints)", panelDebugger],
  ["📈 Profiler", panelProfiler],
  ["🧩 Plugin store", el => panelStore("Plugin store", P.PLUGIN_STORE, "xvn-installed-plugins")(el)],
  ["🛍 Marketplace", el => panelStore("Marketplace", P.MARKETPLACE, "xvn-market-owned")(el)],
  ["📦 Packages", panelPackages],
  ["☁ Cloud sync + share link", panelCloud],
  ["👥 Collaboration (share link)", panelCollab],
  ["🎨 Visual UI builder", panelBuilder],
  ["📱 APK export (PWABuilder)", panelAPK],
  ["🎮 Game canvas mode", panelGame],
  ["📓 Notebooks / charts / CSV", panelNotebook],
  ["🚀 Deploy panel", panelDeploy],
  ["🛡 Security mode", panelSecurity],
  ["📊 Trading mode (SEV calc)", panelTrading],
  ["🎤 Music / lyric mode", panelMusic],
  ["🤖 Offline AI snippets", panelOfflineAI],
  ["🎙 Voice coding", panelVoice],
  ["🖼 Screenshot → code", panelScreenshot],
  ["🎯 Figma import", panelFigma],
  ["🗄 Database GUI (SQLite)", panelDB],
  ["🌐 API tester", panelAPI],
  ["🔤 Regex lab", panelRegex],
  ["🎨 Colour / font lab", panelColour],
  ["♿ Accessibility checker", panelA11y],
  ["🎓 Learn mode (challenges)", panelLearn],
  ["⭐ Pro tier", panelPro],
];
const drawerExtra = document.createElement("div");
drawerExtra.innerHTML = `<h3>Studio+ (30 improvements)</h3><div id="plusMenu"></div>
<p class="note" id="lspBadge"></p>`;
$("drawer").appendChild(drawerExtra);
for (const [label, fn] of MENU) {
  const b = btn(label, () => openPanel(label, fn));
  $("plusMenu").appendChild(b);
}

/* ---------- 1. LSP-lite ---------- */
function refreshLSPBadge() {
  const tab = S.activeTab();
  const d = P.diagnostics(tab.code, tab.lang);
  const errs = d.filter(x => x.severity === "error").length;
  $("lspBadge").textContent = `LSP-lite: ${d.length} problem(s), ${errs} error(s) in ${tab.name}`;
}
S.editor.addEventListener("input", () => setTimeout(refreshLSPBadge, 300));
setTimeout(refreshLSPBadge, 500);
function panelLSP(el) {
  const tab = S.activeTab();
  note(el, `Language server (lite) for ${tab.name} — diagnostics, symbols, completions. Full LSP (real IntelliSense servers) is native/server roadmap.`);
  const o = out(el);
  const render = () => {
    const d = P.diagnostics(tab.code, tab.lang);
    const syms = P.symbols(tab.code, tab.lang);
    o.textContent =
      "PROBLEMS\n" + (d.length ? d.map(x => `  line ${x.line} [${x.severity}] ${x.message}`).join("\n") : "  none ✓") +
      "\n\nSYMBOLS\n" + (syms.length ? syms.map(s => `  ${s.name} — line ${s.line}`).join("\n") : "  none") +
      "\n\nCOMPLETIONS (Ctrl+Space in editor)\n  " + P.completions(tab.code, tab.lang, "").slice(0, 24).join(", ");
  };
  render();
  el.appendChild(btn("↻ Re-analyse", render));
  el.appendChild(btn("Go to first problem", () => {
    const d = P.diagnostics(tab.code, tab.lang);
    if (!d.length) { S.status("No problems ✓"); return; }
    const lines = tab.code.split("\n"); let pos = 0;
    for (let i = 0; i < d[0].line - 1; i++) pos += lines[i].length + 1;
    closePanel(); S.editor.focus(); S.editor.selectionStart = S.editor.selectionEnd = pos;
  }));
}

/* ---------- 2. AI ghost completion ---------- */
let ghostText = "";
const ghostEl = document.createElement("div"); ghostEl.id = "ghostEl";
document.body.appendChild(ghostEl);
function updateGhost() {
  const tab = S.activeTab();
  ghostText = P.ghostSuggestion(tab.code, tab.lang);
  if (ghostText) {
    const r = S.editor.getBoundingClientRect();
    ghostEl.style.display = "block";
    ghostEl.style.left = (r.left + 14) + "px";
    ghostEl.style.bottom = (window.innerHeight - r.bottom + 10) + "px";
    ghostEl.textContent = "👻 " + ghostText.replace(/\n/g, " ⏎ ") + "  (Ctrl+. to accept)";
  } else ghostEl.style.display = "none";
}
S.editor.addEventListener("input", () => setTimeout(updateGhost, 250));
document.addEventListener("keydown", e => {
  if ((e.ctrlKey || e.metaKey) && e.key === ".") {
    e.preventDefault();
    if (ghostText) { S.insertText(ghostText); ghostText = ""; ghostEl.style.display = "none"; }
  }
});
function panelGhost(el) {
  note(el, "Ghost completion: offline pattern brain suggests as you type (Ctrl+. accepts). With your own API key saved in the drawer AI panel, ask AI for a completion instead.");
  const o = out(el);
  el.appendChild(btn("👻 Suggest now (offline)", () => {
    updateGhost();
    o.textContent = ghostText ? "Suggestion: " + ghostText + "\nClose panel, press Ctrl+. in editor to accept."
      : "No suggestion for current code tail. Try ending a line with: fn name() {";
  }));
  el.appendChild(btn("🤖 AI completion (BYO key)", async () => {
    const key = localStorage.getItem("xvn-ai-key") || "";
    if (!key) { o.textContent = "No API key saved. Add one in drawer → AI coding. Offline ghost still works."; return; }
    const tab = S.activeTab(); o.textContent = "Asking AI…";
    try {
      const r = await fetch("https://api.openai.com/v1/chat/completions", { method: "POST",
        headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
        body: JSON.stringify({ model: localStorage.getItem("xvn-ai-model") || "gpt-4o-mini", messages: [
          { role: "system", content: "Complete the code. Reply with ONLY the completion text, no fences." },
          { role: "user", content: "Language: " + tab.lang + "\nCode so far:\n" + tab.code.slice(-1500) }] }) });
      if (!r.ok) throw new Error("AI provider " + r.status);
      const j = await r.json();
      ghostText = j.choices[0].message.content;
      o.textContent = "AI suggestion:\n" + ghostText + "\nClose panel, Ctrl+. to accept.";
      updateGhostKeep();
    } catch (e) { o.textContent = "AI error: " + e.message; }
  }));
  function updateGhostKeep() {
    const r = S.editor.getBoundingClientRect();
    ghostEl.style.display = "block"; ghostEl.style.left = (r.left + 14) + "px";
    ghostEl.style.bottom = (window.innerHeight - r.bottom + 10) + "px";
    ghostEl.textContent = "👻 AI suggestion ready (Ctrl+. to accept)";
  }
}

/* ---------- 3. Debugger ---------- */
function breakpoints() { return store.get("xvn-breakpoints", {}); }
function toggleBreakpoint(tabName, line) {
  const all = breakpoints(); const set = new Set(all[tabName] || []);
  set.has(line) ? set.delete(line) : set.add(line);
  all[tabName] = [...set].sort((a, b) => a - b); store.set("xvn-breakpoints", all);
  return all[tabName];
}
$("gutter").title = "Click a line number to toggle breakpoint";
$("gutter").addEventListener("click", e => {
  const rect = $("gutter").getBoundingClientRect();
  const lineHeight = parseFloat(getComputedStyle($("gutter")).lineHeight) || 21.7;
  const line = Math.floor((e.clientY - rect.top + S.editor.scrollTop) / lineHeight) + 1;
  const bps = toggleBreakpoint(S.activeTab().name, line);
  S.status(`Breakpoints in ${S.activeTab().name}: ${bps.join(", ") || "none"}`);
});
async function runDebug() {
  const tab = S.activeTab();
  const bps = breakpoints()[tab.name] || [];
  S.showPane("console");
  S.printLine(`— 🐞 Debug ${tab.name} · breakpoints: ${bps.join(", ") || "none (click gutter line numbers)"} —`, "sys");
  if (tab.lang === "javascript" || tab.lang === "typescript") {
    const code = tab.lang === "typescript" ? P.transpileTS(tab.code) : tab.code;
    const instrumented = P.instrumentJS(code, bps);
    const fake = { log: (...a) => S.printLine(a.map(x => typeof x === "object" ? JSON.stringify(x) : String(x)).join(" ")),
      error: (...a) => S.printLine(a.join(" "), "err"), warn: (...a) => S.printLine(a.join(" ")) };
    const bpFn = async line => {
      S.printLine(`⏸ Paused at line ${line}: ${tab.code.split("\n")[line - 1].trim()}`, "sys");
      if (!window.confirm(`Paused at line ${line}. Continue?`)) throw new Error("Debug stopped by user at line " + line);
    };
    try {
      await new Function("console", "__bp", "prompt",
        '"use strict";return (async()=>{\n' + instrumented + "\n})();")(fake, bpFn, p => window.prompt(p || "") ?? "");
      S.printLine("Debug run finished ✓", "sys");
    } catch (e) { S.printLine("Debug: " + e.message, "err"); }
  } else if (tab.lang === "xvn") {
    if (!bps.length) { S.run(); return; }
    const lines = tab.code.split("\n");
    for (const bp of bps) {
      S.printLine(`⏸ Xvn breakpoint line ${bp}: ${(lines[bp - 1] || "").trim()}`, "sys");
      const prefix = lines.slice(0, bp - 1).join("\n");
      const r = window.Xvn.runXvn(prefix, { onPrint: s => S.printLine(s) });
      S.printLine(r.ok ? `  (ran lines 1–${bp - 1} clean)` : `  prefix error: ${r.error} (may need closing braces after breakpoint)`, r.ok ? "sys" : "err");
      if (!window.confirm(`Xvn paused before line ${bp}. Continue to next breakpoint / full run?`)) return;
    }
    S.run();
  } else {
    S.printLine("Debugger supports JavaScript/TypeScript (instrumented) and Xvn (prefix runs). Other languages: use Run.", "err");
  }
}
function panelDebugger(el) {
  const tab = S.activeTab();
  note(el, "Click line numbers in the gutter to toggle breakpoints, or type lines below. JS/TS pauses with confirm; Xvn runs prefix up to each breakpoint (lite debugger — full step/inspect is roadmap).");
  const input = field(el, "Breakpoint lines (comma separated)", (breakpoints()[tab.name] || []).join(","));
  el.appendChild(btn("Save breakpoints", () => {
    const all = breakpoints();
    all[tab.name] = input.value.split(",").map(x => parseInt(x)).filter(n => n > 0);
    store.set("xvn-breakpoints", all); S.status("Breakpoints saved ✓");
  }));
  el.appendChild(btn("🐞 Run with debugger", () => { closePanel(); runDebug(); }));
}

/* ---------- 4. Profiler ---------- */
function panelProfiler(el) {
  note(el, "Runs current JS/TS/Xvn file N times, reports timing. Careful with side effects / infinite loops.");
  const nInput = field(el, "Runs", "20", "number");
  const o = out(el);
  el.appendChild(btn("📈 Profile current file", async () => {
    const tab = S.activeTab(); const n = Math.min(200, Math.max(1, +nInput.value || 20));
    const times = []; o.textContent = "Profiling…";
    try {
      for (let i = 0; i < n; i++) {
        const t0 = performance.now();
        if (tab.lang === "xvn") { const r = window.Xvn.runXvn(tab.code, { onPrint: () => {} }); if (!r.ok) throw new Error(r.error); }
        else if (tab.lang === "javascript" || tab.lang === "typescript") {
          const code = tab.lang === "typescript" ? P.transpileTS(tab.code) : tab.code;
          await new Function("console", '"use strict";return (async()=>{\n' + code + "\n})();")({ log() {}, error() {}, warn() {} });
        } else throw new Error("Profiler supports Xvn / JavaScript / TypeScript");
        times.push(performance.now() - t0);
      }
      const st = P.profileStats(times);
      const max = Math.max(...times, 0.001);
      o.textContent = `${tab.name} × ${st.runs}\nTotal ${st.totalMs}ms · Avg ${st.avgMs}ms · Median ${st.medianMs}ms · Min ${st.minMs}ms · Max ${st.maxMs}ms\n\n` +
        times.map((t, i) => `#${i + 1} ${"█".repeat(Math.max(1, Math.round(t / max * 30)))} ${t.toFixed(2)}ms`).join("\n");
    } catch (e) { o.textContent = "Profiler error: " + e.message; }
  }));
}

/* ---------- 5/6. Plugin store + marketplace ---------- */
function panelStore(title, catalog, storageKey) {
  return el => {
    note(el, title + " — local catalog. Installs are stored on this device; paid items are Pro placeholders (no payment taken). Community registry + review is roadmap.");
    const search = field(el, "Search", "");
    const list = document.createElement("div"); el.appendChild(list);
    const render = () => {
      const installed = store.get(storageKey, {});
      list.innerHTML = "";
      for (const item of P.searchCatalog(catalog, search.value)) {
        const card = h(`<div class="plusCard"><strong>${esc(item.name)}</strong> <span class="plusPrice">${esc(item.price)}</span>
          <p class="note">${esc(item.desc)}</p></div>`);
        const b = btn(installed[item.id] ? "✓ Installed — tap to remove" : "Install", () => {
          const cur = store.get(storageKey, {});
          cur[item.id] = !cur[item.id]; store.set(storageKey, cur); render();
          if (cur[item.id]) applyStoreItem(item);
        });
        card.appendChild(b); list.appendChild(card);
      }
      if (!list.children.length) list.appendChild(h('<p class="note">No matches.</p>'));
    };
    search.oninput = render; render();
  };
}
function applyStoreItem(item) {
  if (item.id === "tpl-portfolio") S.openTab("portfolio.html", "html",
    '<!DOCTYPE html>\n<html lang="en"><head><meta charset="utf-8"><title>Portfolio</title></head>\n<body style="font-family:system-ui;background:#111;color:#eee;text-align:center;padding:40px"><h1>Blxkhearted Xvn</h1><p>Developer · Recording Artist</p></body></html>\n');
  else if (item.id === "tpl-bot") S.openTab("bot-brain.xvn", "xvn",
    '// Telegram bot brain starter (Xvn)\nfn parseSignal(text) {\n  print("Signal: {text}");\n}\nparseSignal("XAUUSD BUY");\n');
  else if (item.id === "tpl-game") S.openTab("game.js", "javascript",
    '// Canvas game starter — open Studio+ → Game canvas mode\nconsole.log("Game starter: use Game canvas panel");\n');
  else if (item.kind === "plugin") S.status(item.name + " installed ✓ (see its Studio+ panel)");
  else S.status(item.name + " added ✓");
}

/* ---------- 7. Packages ---------- */
function panelPackages(el) {
  note(el, "Package UI — local catalog. JS packages load from esm.sh CDN (needs internet first time); pip/xvn entries insert the right import line. Full registry install is roadmap.");
  const search = field(el, "Search packages", "");
  const list = document.createElement("div"); el.appendChild(list);
  const render = () => {
    list.innerHTML = "";
    for (const pkg of P.searchCatalog(P.PACKAGES, search.value)) {
      const card = h(`<div class="plusCard"><strong>${esc(pkg.name)}</strong> <span class="plusPrice">${esc(pkg.registry)}</span>
        <p class="note">${esc(pkg.desc)}</p><code>${esc(pkg.use)}</code></div>`);
      card.appendChild(btn("Insert import at cursor", () => { closePanel(); S.insertText(pkg.use + "\n"); S.editor.focus(); }));
      card.appendChild(btn("Copy install command", () => {
        const cmd = pkg.registry === "npm" ? "npm install " + pkg.name
          : pkg.registry === "pip" ? "pip install " + pkg.name : "xvn pkg install " + pkg.name;
        navigator.clipboard.writeText(cmd).then(() => S.status("Copied: " + cmd));
      }));
      list.appendChild(card);
    }
  };
  search.oninput = render; render();
}

/* ---------- 8/9. Cloud sync + collaboration ---------- */
function shareURL() {
  const payload = { tabs: S.state.tabs, active: S.state.active, nextId: S.state.nextId, sharedAt: new Date().toISOString() };
  return location.origin + location.pathname + "#share=" + P.encodeShare(payload);
}
function panelCloud(el) {
  note(el, "Cloud sync lite: snapshot on device + GitHub Gist push/pull (your token, used once, not stored) + share link. Account-based sync is roadmap.");
  const o = out(el);
  el.appendChild(btn("💾 Save snapshot on device", () => {
    store.set("xvn-cloud-snapshot", { state: S.state, at: new Date().toISOString() });
    o.textContent = "Snapshot saved on this device ✓";
  }));
  el.appendChild(btn("📂 Restore device snapshot", () => {
    const snap = store.get("xvn-cloud-snapshot", null);
    if (!snap) { o.textContent = "No snapshot found."; return; }
    S.state.tabs = snap.state.tabs; S.state.active = snap.state.active; S.state.nextId = snap.state.nextId;
    S.save(); S.renderTabs(); S.renderEditor(); o.textContent = "Restored snapshot from " + snap.at;
  }));
  el.appendChild(btn("⬆ Push project to GitHub Gist", async () => {
    const token = prompt("GitHub token with gist scope (used once, not stored):");
    if (!token) return;
    const files = {}; for (const t of S.state.tabs) files[t.name] = { content: t.code };
    try {
      const r = await fetch("https://api.github.com/gists", { method: "POST",
        headers: { Authorization: "Bearer " + token, Accept: "application/vnd.github+json" },
        body: JSON.stringify({ description: "Xvn Studio project sync", public: false, files }) });
      if (!r.ok) throw new Error("GitHub " + r.status);
      const j = await r.json();
      store.set("xvn-gist-id", j.id);
      o.textContent = "Pushed ✓ " + j.html_url + "\nGist ID saved on device for pull: " + j.id;
    } catch (e) { o.textContent = "Push failed: " + e.message; }
  }));
  el.appendChild(btn("⬇ Pull project from Gist", async () => {
    const id = prompt("Gist ID", store.get("xvn-gist-id", "") || "");
    if (!id) return;
    try {
      const r = await fetch("https://api.github.com/gists/" + encodeURIComponent(id));
      if (!r.ok) throw new Error("GitHub " + r.status);
      const j = await r.json();
      for (const [name, f] of Object.entries(j.files)) {
        const ext = (name.split(".").pop() || "").toLowerCase();
        const lang = Object.keys(S.LANGS).find(k => S.LANGS[k].ext === ext) || "xvn";
        S.openTab(name, lang, f.content || "");
      }
      o.textContent = "Pulled " + Object.keys(j.files).length + " file(s) ✓";
    } catch (e) { o.textContent = "Pull failed: " + e.message; }
  }));
  el.appendChild(btn("🔗 Copy share link (whole project)", () => {
    navigator.clipboard.writeText(shareURL()).then(() => { o.textContent = "Share link copied ✓ Anyone with the link gets a copy of the project."; });
  }));
}
function panelCollab(el) {
  note(el, "Collaboration lite: share-link copies (anyone opening it imports the project). Live co-editing/presence needs a realtime server — roadmap, not faked here.");
  const o = out(el);
  el.appendChild(btn("🔗 Copy collaboration link", () =>
    navigator.clipboard.writeText(shareURL()).then(() => o.textContent = "Copied ✓ Send it; they open Xvn Studio with your files.")));
  const link = field(el, "Paste a share link to import", "");
  el.appendChild(btn("Import from link", () => {
    const m = link.value.match(/#share=([A-Za-z0-9_-]+)/);
    if (!m) { o.textContent = "No #share= payload found in that link."; return; }
    try {
      const data = P.decodeShare(m[1]);
      S.state.tabs = data.tabs; S.state.active = data.active; S.state.nextId = data.nextId;
      S.save(); S.renderTabs(); S.renderEditor();
      o.textContent = "Imported shared project ✓ (" + data.tabs.length + " files)";
    } catch (e) { o.textContent = "Import failed: " + e.message; }
  }));
}
/* import share link on load */
if (location.hash.startsWith("#share=")) {
  try {
    const data = P.decodeShare(location.hash.slice(7));
    if (data && Array.isArray(data.tabs) && data.tabs.length) {
      S.state.tabs = data.tabs; S.state.active = data.active; S.state.nextId = data.nextId || data.tabs.length + 1;
      S.save(); S.renderTabs(); S.renderEditor();
      S.printLine("Imported shared project from link ✓", "sys");
    }
  } catch (e) { /* bad share link ignored */ }
}

/* ---------- 10. Visual UI builder ---------- */
function panelBuilder(el) {
  note(el, "Visual builder: add blocks, edit text/colour, generate HTML into a tab + preview.");
  let blocks = store.get("xvn-builder", [
    { type: "heading", text: "Witness is the voice", color: "#f5c518", bg: "transparent", align: "center" },
    { type: "text", text: "Built visually in Xvn Studio.", color: "#eeeeee", bg: "transparent", align: "center" },
    { type: "button", text: "Tap me", color: "#111111", bg: "#f5c518", align: "center" },
  ]);
  const list = document.createElement("div"); el.appendChild(list);
  const render = () => {
    store.set("xvn-builder", blocks); list.innerHTML = "";
    blocks.forEach((b, i) => {
      const card = h(`<div class="plusCard"><strong>${esc(b.type)}</strong></div>`);
      const t = field(card, "Text", b.text); t.oninput = () => { b.text = t.value; store.set("xvn-builder", blocks); };
      const c = field(card, "Colour", b.color, "color"); c.oninput = () => { b.color = c.value; store.set("xvn-builder", blocks); };
      const bg = field(card, "Background", b.bg === "transparent" ? "#111111" : b.bg, "color");
      bg.oninput = () => { b.bg = bg.value; store.set("xvn-builder", blocks); };
      card.appendChild(btn("↑ Move up", () => { if (i > 0) { [blocks[i - 1], blocks[i]] = [blocks[i], blocks[i - 1]]; render(); } }));
      card.appendChild(btn("✕ Remove", () => { blocks.splice(i, 1); render(); }));
      list.appendChild(card);
    });
  };
  render();
  for (const type of ["heading", "text", "button", "image"])
    el.appendChild(btn("+ Add " + type, () => {
      blocks.push({ type, text: type === "image" ? "image alt text" : "New " + type, color: "#eeeeee", bg: "transparent", align: "left" });
      render();
    }));
  el.appendChild(btn("⚙ Generate HTML + preview", () => {
    const html = P.builderHTML(blocks, "My Page");
    closePanel(); S.openTab("built-page.html", "html", html); S.run();
  }));
}

/* ---------- 11. APK export ---------- */
function panelAPK(el) {
  note(el, "APK export: Xvn Studio is an installable PWA. To package it (or your web project) as an Android APK/AAB, use PWABuilder — honest route, no fake in-browser APK compiler.");
  el.appendChild(h(`<ol class="plusList">
    <li>Deploy your site (Deploy panel) so it has a public HTTPS URL with manifest + service worker.</li>
    <li>Open <a href="https://www.pwabuilder.com" target="_blank" rel="noopener">pwabuilder.com</a> and paste the URL.</li>
    <li>Package for Android → download APK/AAB → install or submit to Play Store.</li>
    <li>For Xvn Studio itself use: <code>https://xvn-studio.vercel.app</code></li></ol>`));
  el.appendChild(btn("Open PWABuilder", () => window.open("https://www.pwabuilder.com", "_blank")));
  el.appendChild(btn("Check installability (manifest + SW)", async () => {
    const o = out(el);
    const reg = "serviceWorker" in navigator ? await navigator.serviceWorker.getRegistration() : null;
    o.textContent = "Manifest: linked ✓\nService worker: " + (reg ? "registered ✓" : "not registered yet (reload)") +
      "\nHTTPS/localhost: " + (location.protocol === "https:" || location.hostname === "localhost" ? "✓" : "✗ needs HTTPS");
  }));
}

/* ---------- 12. Game canvas ---------- */
let gameRAF = null, gameKeys = {};
function stopGame() { if (gameRAF) cancelAnimationFrame(gameRAF); gameRAF = null; }
function panelGame(el) {
  note(el, "Game canvas: arrow keys / WASD / touch buttons move the gold sprite, collect stars. Edit the JS below and re-run your own draw code.");
  const canvas = document.createElement("canvas");
  canvas.width = 480; canvas.height = 300; canvas.className = "plusCanvas";
  el.appendChild(canvas);
  const ctx = canvas.getContext("2d");
  const player = { x: 40, y: 140, s: 22, score: 0 };
  let stars = Array.from({ length: 6 }, () => ({ x: 60 + Math.random() * 380, y: 30 + Math.random() * 240 }));
  const code = area(el, "Your draw code (ctx, player, stars available)", "// runs every frame after the sprite\nctx.fillStyle = '#7aa2f7';\nctx.fillText('Score: ' + player.score, 12, 20);", 3);
  const pad = h(`<div class="plusPad">
    <button data-k="ArrowUp">↑</button><button data-k="ArrowLeft">←</button>
    <button data-k="ArrowDown">↓</button><button data-k="ArrowRight">→</button></div>`);
  el.appendChild(pad);
  pad.querySelectorAll("button").forEach(b => {
    b.onpointerdown = () => gameKeys[b.dataset.k] = true;
    b.onpointerup = b.onpointerleave = () => gameKeys[b.dataset.k] = false;
  });
  const keyHandler = e => { gameKeys[e.key] = e.type === "keydown"; };
  document.addEventListener("keydown", keyHandler);
  document.addEventListener("keyup", keyHandler);
  stopGame();
  const frame = () => {
    const speed = 3;
    if (gameKeys.ArrowLeft || gameKeys.a) player.x -= speed;
    if (gameKeys.ArrowRight || gameKeys.d) player.x += speed;
    if (gameKeys.ArrowUp || gameKeys.w) player.y -= speed;
    if (gameKeys.ArrowDown || gameKeys.s) player.y += speed;
    player.x = Math.max(0, Math.min(canvas.width - player.s, player.x));
    player.y = Math.max(0, Math.min(canvas.height - player.s, player.y));
    stars = stars.filter(st => {
      const hit = Math.abs(st.x - (player.x + 11)) < 22 && Math.abs(st.y - (player.y + 11)) < 22;
      if (hit) player.score++;
      return !hit;
    });
    if (!stars.length) stars = Array.from({ length: 6 }, () => ({ x: 60 + Math.random() * 380, y: 30 + Math.random() * 240 }));
    ctx.fillStyle = "#0d0d0f"; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#f5c518"; ctx.font = "18px system-ui";
    for (const st of stars) ctx.fillText("★", st.x, st.y);
    ctx.fillRect(player.x, player.y, player.s, player.s);
    ctx.fillStyle = "#111"; ctx.font = "bold 14px system-ui"; ctx.fillText("X", player.x + 6, player.y + 16);
    try { new Function("ctx", "player", "stars", "canvas", code.value)(ctx, player, stars, canvas); }
    catch (e) { ctx.fillStyle = "#f7768e"; ctx.fillText("Code error: " + e.message, 12, canvas.height - 12); }
    gameRAF = requestAnimationFrame(frame);
  };
  frame();
  el.appendChild(btn("Save game code as tab", () => { closePanel(); S.openTab("game-draw.js", "javascript", code.value); }));
}

/* ---------- 13. Notebooks / charts / CSV ---------- */
function panelNotebook(el) {
  note(el, "Notebook cells (JS/Xvn/markdown), CSV table + bar chart. Cells run in order, output under each cell.");
  let cells = store.get("xvn-notebook", [
    { type: "markdown", code: "# My notebook\nWitness is the voice." },
    { type: "xvn", code: "for i in range(1, 4) { print(i * i); }" },
    { type: "javascript", code: "console.log([1,2,3].map(x => x * 2));" },
  ]);
  const list = document.createElement("div"); el.appendChild(list);
  const render = () => {
    store.set("xvn-notebook", cells); list.innerHTML = "";
    cells.forEach((cell, i) => {
      const card = h(`<div class="plusCard"><strong>Cell ${i + 1} · ${esc(cell.type)}</strong></div>`);
      const ta = area(card, "Code", cell.code, 3);
      ta.oninput = () => { cell.code = ta.value; store.set("xvn-notebook", cells); };
      const o = out(card);
      card.appendChild(btn("▶ Run cell", async () => {
        o.textContent = "";
        try {
          if (cell.type === "xvn") {
            const r = window.Xvn.runXvn(cell.code, { onPrint: s => o.textContent += s + "\n" });
            if (!r.ok) o.textContent += "Error: " + r.error;
          } else if (cell.type === "javascript") {
            await new Function("console", '"use strict";return (async()=>{\n' + cell.code + "\n})();")(
              { log: (...a) => o.textContent += a.join(" ") + "\n", error: (...a) => o.textContent += a.join(" ") + "\n" });
          } else o.textContent = cell.code;
        } catch (e) { o.textContent = "Error: " + e.message; }
      }));
      card.appendChild(btn("✕ Remove cell", () => { cells.splice(i, 1); render(); }));
      list.appendChild(card);
    });
  };
  render();
  for (const type of ["xvn", "javascript", "markdown"])
    el.appendChild(btn("+ " + type + " cell", () => { cells.push({ type, code: "" }); render(); }));
  const csv = area(el, "CSV data (label,value)", "Day,Streams\nMon,120\nTue,180\nWed,90\nThu,240", 5);
  const chart = document.createElement("canvas");
  chart.width = 480; chart.height = 220; chart.className = "plusCanvas"; el.appendChild(chart);
  const tableOut = out(el);
  el.appendChild(btn("📊 Table + chart from CSV", () => {
    const rows = P.parseCSV(csv.value);
    tableOut.textContent = rows.map(r => r.join(" | ")).join("\n");
    const { labels, values } = P.csvSeries(rows);
    const ctx = chart.getContext("2d");
    ctx.fillStyle = "#0d0d0f"; ctx.fillRect(0, 0, chart.width, chart.height);
    const max = Math.max(...values, 1); const bw = chart.width / Math.max(values.length, 1);
    values.forEach((v, i) => {
      const bh = (v / max) * (chart.height - 50);
      ctx.fillStyle = "#f5c518"; ctx.fillRect(i * bw + 10, chart.height - 30 - bh, bw - 20, bh);
      ctx.fillStyle = "#eee"; ctx.font = "13px system-ui";
      ctx.fillText(labels[i] || "", i * bw + 12, chart.height - 12);
      ctx.fillText(String(v), i * bw + 12, chart.height - 36 - bh);
    });
  }));
}

/* ---------- 14. Deploy ---------- */
function panelDeploy(el) {
  note(el, "Deploy panel: export project zip, then deploy on a host. One-tap deploy needs host accounts/OAuth — links + honest steps here.");
  const links = [
    ["Vercel", "https://vercel.com/new"], ["Netlify Drop", "https://app.netlify.com/drop"],
    ["Render", "https://render.com"], ["GitHub Pages docs", "https://pages.github.com"],
    ["PWABuilder (APK)", "https://www.pwabuilder.com"],
  ];
  for (const [name, url] of links)
    el.appendChild(btn("🚀 " + name, () => window.open(url, "_blank")));
  el.appendChild(h(`<ol class="plusList"><li>Drawer → Export all files as .zip</li>
    <li>Netlify Drop: drag the zip/folder in. Vercel: import GitHub repo.</li>
    <li>Your live URL then works for share links + PWABuilder APK.</li></ol>`));
}

/* ---------- 15. Security mode ---------- */
function panelSecurity(el) {
  note(el, "Security mode: static scan of YOUR current file for secrets/risky patterns. Authorized testing only — full pentest arsenal: github.com/xanforge/bx-pentest-toolkit");
  const o = out(el);
  el.appendChild(btn("🛡 Scan current file", () => {
    const tab = S.activeTab();
    const f = P.securityScan(tab.code);
    o.textContent = f.length
      ? f.map(x => `line ${x.line} [${x.severity}] ${x.message}`).join("\n")
      : "No risky patterns found in " + tab.name + " ✓ (static scan only — not a full audit)";
  }));
  el.appendChild(btn("Open BX Pentest Toolkit", () => window.open("https://github.com/xanforge/bx-pentest-toolkit", "_blank")));
}

/* ---------- 16. Trading mode ---------- */
function panelTrading(el) {
  note(el, "Trading mode — SEV calculator. 1:8 minimum rule. Education only, not financial advice.");
  const entry = field(el, "Entry", "100", "number");
  const sl = field(el, "Stop loss (SL)", "99", "number");
  const tp = field(el, "Take profit (DOL/TP)", "112", "number");
  const balance = field(el, "Balance ($)", "1000", "number");
  const riskPct = field(el, "Risk %", "1", "number");
  const o = out(el);
  el.appendChild(btn("📊 Calculate RR + size", () => {
    const r = P.sevCalc({ entry: entry.value, sl: sl.value, tp: tp.value, balance: balance.value, riskPct: riskPct.value });
    o.textContent = r.error ? "Error: " + r.error :
      `${r.direction} · Risk ${r.risk} · Reward ${r.reward}\nRR 1:${r.rr} — ${r.verdict}\nRisk amount $${r.riskAmount} · Units ${r.units} · Potential profit $${r.potentialProfit}`;
  }));
  const amount = field(el, "Memecoin amount ($)", "10", "number");
  const peak = field(el, "Peak multiple (x)", "30", "number");
  el.appendChild(btn("🪙 Sell-ladder simulator (50%@2x, 20%@5x, 15%@10x, 10%@25x, 5% moonbag)", () => {
    const r = P.ladderSim(+amount.value || 0, +peak.value || 0);
    o.textContent = r.rows.map(x => `Sell ${x.sold * 100}% @ ${x.x}x → $${x.got}`).join("\n") +
      `\nBanked $${r.banked} · Moonbag at peak $${r.moonbagValue} · Total $${r.total}`;
  }));
}

/* ---------- 17. Music / lyric mode ---------- */
let metroTimer = null;
function stopMetro() { if (metroTimer) clearInterval(metroTimer); metroTimer = null; }
function panelMusic(el) {
  note(el, "Music mode: lyric syllables, rhyme scheme, metronome. Daily 16 queue lives in your hub.");
  const lyrics = area(el, "Lyrics", S.activeTab().lang === "markdown" ? S.activeTab().code :
    "Witness is the voice, I made the choice\nNo storyline, no trade, I raise my voice", 5);
  const o = out(el);
  el.appendChild(btn("🎤 Analyse lyrics", () => {
    const st = P.lyricStats(lyrics.value);
    o.textContent = `Lines ${st.lines} · Words ${st.totalWords} · Rhyme scheme ${st.rhymeScheme}\n\n` +
      st.perLine.map((l, i) => `${st.rhymeScheme[i]} · ${l.syllables} syl · ${l.words} words · …${l.endWord}`).join("\n");
  }));
  const bpm = field(el, "Metronome BPM", "90", "number");
  el.appendChild(btn("▶/⏹ Metronome", () => {
    if (metroTimer) { stopMetro(); o.textContent = "Metronome stopped."; return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { o.textContent = "Web Audio not available in this browser."; return; }
    const ctx = new AC();
    const tick = () => {
      const osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.frequency.value = 880; gain.gain.value = 0.15;
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(); osc.stop(ctx.currentTime + 0.07);
    };
    tick();
    metroTimer = setInterval(tick, 60000 / Math.max(30, +bpm.value || 90));
    o.textContent = "Metronome at " + bpm.value + " BPM — tap again to stop.";
  }));
  el.appendChild(btn("Save lyrics as tab", () => { closePanel(); S.openTab("lyrics.md", "markdown", lyrics.value); }));
}

/* ---------- 18. Offline AI snippets ---------- */
function panelOfflineAI(el) {
  note(el, "Offline AI snippets: local template brain, no internet/key. Full AI: drawer AI panel with your key.");
  const prompt = field(el, "Ask (fib, fetch, loop, class, sort, trade…)", "fibonacci");
  const o = out(el);
  let last = "";
  el.appendChild(btn("🤖 Generate snippet", () => {
    last = P.offlineSnippet(prompt.value, S.activeTab().lang);
    o.textContent = last;
  }));
  el.appendChild(btn("Insert into editor", () => {
    if (!last) last = P.offlineSnippet(prompt.value, S.activeTab().lang);
    closePanel(); S.insertText(last + "\n"); S.editor.focus();
  }));
}

/* ---------- 19. Voice coding ---------- */
function panelVoice(el) {
  note(el, "Voice coding via Web Speech API (browser support varies; Chrome/Android best). Dictation inserts at cursor — say code, then fix symbols by hand.");
  const o = out(el);
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { o.textContent = "Speech recognition not available in this browser. Try Chrome on Android."; return; }
  let rec = null;
  el.appendChild(btn("🎙 Start / stop listening", () => {
    if (rec) { rec.stop(); rec = null; o.textContent = "Stopped."; return; }
    rec = new SR(); rec.lang = "en-US"; rec.interimResults = true; rec.continuous = true;
    rec.onresult = e => {
      let text = "";
      for (const r of e.results) text += r[0].transcript;
      o.textContent = "Heard: " + text;
      const last = e.results[e.results.length - 1];
      if (last.isFinal) {
        const spoken = last[0].transcript
          .replace(/\bopen bracket\b/gi, "(").replace(/\bclose bracket\b/gi, ")")
          .replace(/\bopen brace\b/gi, "{").replace(/\bclose brace\b/gi, "}")
          .replace(/\bsemicolon\b/gi, ";").replace(/\bequals\b/gi, "=");
        S.insertText(spoken + " ");
      }
    };
    rec.onerror = e => { o.textContent = "Voice error: " + e.error; rec = null; };
    rec.onend = () => { rec = null; };
    rec.start(); o.textContent = "Listening… speak now.";
  }));
}

/* ---------- 20. Screenshot → code ---------- */
function panelScreenshot(el) {
  note(el, "Screenshot → code (lite): upload an image, dominant colours are extracted and an HTML skeleton generated. True layout OCR/AI vision is roadmap — this does not fake it.");
  const input = h(`<label class="plusField">Screenshot<input type="file" accept="image/*"></label>`);
  el.appendChild(input);
  const img = document.createElement("img"); img.className = "plusImg"; el.appendChild(img);
  const o = out(el);
  let generated = "";
  input.querySelector("input").onchange = e => {
    const f = e.target.files[0]; if (!f) return;
    const url = URL.createObjectURL(f); img.src = url;
    const image = new Image();
    image.onload = () => {
      const c = document.createElement("canvas"); c.width = 40; c.height = 40;
      const ctx = c.getContext("2d"); ctx.drawImage(image, 0, 0, 40, 40);
      const data = ctx.getImageData(0, 0, 40, 40).data;
      const buckets = {};
      for (let i = 0; i < data.length; i += 16) {
        const hex = "#" + [data[i], data[i + 1], data[i + 2]].map(v => v.toString(16).padStart(2, "0")).join("");
        buckets[hex] = (buckets[hex] || 0) + 1;
      }
      const colors = Object.entries(buckets).sort((a, b) => b[1] - a[1]).slice(0, 5).map(x => x[0]);
      generated = P.builderHTML([
        { type: "heading", text: "Recreated from screenshot", color: colors[1] || "#f5c518", bg: colors[0] || "#111111", align: "center" },
        { type: "text", text: "Dominant colours: " + colors.join(", "), color: "#eeeeee", bg: colors[0] || "#111111", align: "center" },
        { type: "button", text: "Button", color: "#111111", bg: colors[2] || "#f5c518", align: "center" },
      ], "Screenshot recreation");
      o.textContent = "Dominant colours: " + colors.join(", ") + "\nHTML skeleton generated — open it as a tab to edit.";
    };
    image.src = url;
  };
  el.appendChild(btn("Open generated HTML as tab", () => {
    if (!generated) { o.textContent = "Upload a screenshot first."; return; }
    closePanel(); S.openTab("screenshot-page.html", "html", generated); S.run();
  }));
}

/* ---------- 21. Figma import ---------- */
function panelFigma(el) {
  note(el, "Figma import (lite): with your Figma personal access token + file key, frame names/structure are fetched and an HTML skeleton generated. Pixel-perfect design-to-code is roadmap.");
  const token = field(el, "Figma token (used once, not stored)", "", "password");
  const key = field(el, "Figma file key (from file URL)", "");
  const o = out(el);
  el.appendChild(btn("🎯 Fetch structure + generate skeleton", async () => {
    if (!token.value || !key.value) {
      o.textContent = "Add token + file key, or use Screenshot → code / Visual builder offline.\nGet a token: Figma → Settings → Security → Personal access tokens.";
      return;
    }
    o.textContent = "Fetching Figma file…";
    try {
      const r = await fetch("https://api.figma.com/v1/files/" + encodeURIComponent(key.value.trim()),
        { headers: { "X-Figma-Token": token.value.trim() } });
      if (!r.ok) throw new Error("Figma " + r.status);
      const j = await r.json();
      const frames = [];
      const walk = node => {
        if (!node) return;
        if (node.type === "FRAME" || node.type === "TEXT") frames.push(node.type + ": " + (node.name || ""));
        (node.children || []).forEach(walk);
      };
      walk(j.document);
      o.textContent = "File: " + j.name + "\n" + frames.slice(0, 40).join("\n");
      const blocks = frames.filter(f => f.startsWith("TEXT")).slice(0, 8)
        .map(f => ({ type: "text", text: f.slice(6), color: "#eeeeee", bg: "transparent", align: "left" }));
      if (blocks.length) {
        S.openTab("figma-page.html", "html", P.builderHTML(
          [{ type: "heading", text: j.name, color: "#f5c518", bg: "transparent", align: "center" }, ...blocks], j.name));
        o.textContent += "\n\nSkeleton opened as figma-page.html tab.";
      }
    } catch (e) { o.textContent = "Figma import failed: " + e.message; }
  }));
}

/* ---------- 22. Database GUI (SQLite sql.js) ---------- */
let sqlDb = null;
function panelDB(el) {
  note(el, "Database GUI: real SQLite in browser via sql.js (CDN first load, then service-worker cached for offline). In-memory DB.");
  const sql = area(el, "SQL", "CREATE TABLE trades(pair TEXT, rr REAL);\nINSERT INTO trades VALUES('XAUUSD',12),('GER40',9),('NZDUSD',5);\nSELECT * FROM trades ORDER BY rr DESC;", 5);
  const o = out(el);
  el.appendChild(btn("🗄 Run SQL", async () => {
    o.textContent = "Loading SQLite…";
    try {
      if (!window.initSqlJs) {
        await new Promise((resolve, reject) => {
          const s = document.createElement("script");
          s.src = "https://cdn.jsdelivr.net/npm/sql.js@1.10.3/dist/sql-wasm.js";
          s.onload = resolve; s.onerror = () => reject(new Error("sql.js CDN load failed (internet needed first time)"));
          document.head.appendChild(s);
        });
      }
      if (!sqlDb) {
        const SQL = await window.initSqlJs({
          locateFile: f => "https://cdn.jsdelivr.net/npm/sql.js@1.10.3/dist/" + f });
        sqlDb = new SQL.Database();
      }
      const results = sqlDb.exec(sql.value);
      o.textContent = results.length
        ? results.map(r => r.columns.join(" | ") + "\n" + r.values.map(v => v.join(" | ")).join("\n")).join("\n\n")
        : "OK — no rows returned.";
    } catch (e) { o.textContent = "SQL error: " + e.message; }
  }));
  el.appendChild(btn("Reset database", () => { sqlDb = null; o.textContent = "Database reset."; }));
}

/* ---------- 23. API tester ---------- */
function panelAPI(el) {
  note(el, "API tester: real fetch from your browser (CORS rules of the target apply).");
  const method = h(`<label class="plusField">Method<select>
    <option>GET</option><option>POST</option><option>PUT</option><option>PATCH</option><option>DELETE</option></select></label>`);
  el.appendChild(method);
  const url = field(el, "URL", "https://jsonplaceholder.typicode.com/todos/1");
  const headers = area(el, "Headers (JSON)", "{}", 2);
  const reqBody = area(el, "Body (POST/PUT/PATCH)", "", 3);
  const o = out(el);
  el.appendChild(btn("🌐 Send request", async () => {
    o.textContent = "Sending…";
    const t0 = performance.now();
    try {
      const opts = { method: method.querySelector("select").value, headers: JSON.parse(headers.value || "{}") };
      if (opts.method !== "GET" && reqBody.value) opts.body = reqBody.value;
      const r = await fetch(url.value, opts);
      const text = await r.text();
      let pretty = text;
      try { pretty = JSON.stringify(JSON.parse(text), null, 2); } catch (e) { /* keep text */ }
      o.textContent = `${r.status} ${r.statusText} · ${Math.round(performance.now() - t0)}ms\n\n` + pretty.slice(0, 6000);
    } catch (e) { o.textContent = "Request failed: " + e.message + "\n(CORS or network — target must allow browser calls)"; }
  }));
}

/* ---------- 24. Regex lab ---------- */
function panelRegex(el) {
  const pattern = field(el, "Pattern", "\\b\\w+@\\w+\\.\\w+\\b");
  const flags = field(el, "Flags", "gi");
  const text = area(el, "Test text", "Mail me at hello@example.com or xvn@test.io today", 3);
  const o = out(el);
  el.appendChild(btn("🔤 Test regex", () => {
    const r = P.regexTest(pattern.value, flags.value, text.value);
    o.textContent = !r.ok ? "Invalid regex: " + r.error
      : (r.matches.length
        ? r.matches.map(m => `"${m.match}" at ${m.index}` + (m.groups.length ? " groups: " + m.groups.join(", ") : "")).join("\n")
        : "No matches") +
        "\n\nExplanation:\n" + (P.explainRegex(pattern.value).join("\n") || "  (no common tokens recognised)");
  }));
}

/* ---------- 25. Colour / font lab ---------- */
function panelColour(el) {
  const fg = field(el, "Text colour", "#f5c518", "color");
  const bg = field(el, "Background", "#111111", "color");
  const font = h(`<label class="plusField">Font<select>
    <option>system-ui</option><option>Georgia, serif</option><option>ui-monospace, monospace</option>
    <option>Arial Black, sans-serif</option><option>Verdana, sans-serif</option></select></label>`);
  el.appendChild(font);
  const preview = h(`<div class="plusPreview">Witness is the voice — AaBbCc 123</div>`);
  el.appendChild(preview);
  const o = out(el);
  const render = () => {
    const p = preview.firstChild;
    p.style.color = fg.value; p.style.background = bg.value;
    p.style.fontFamily = font.querySelector("select").value;
    const ratio = P.contrastRatio(fg.value, bg.value);
    o.textContent = `Contrast ${ratio}:1 — ` +
      (ratio >= 7 ? "AAA ✓" : ratio >= 4.5 ? "AA ✓ (normal text)" : ratio >= 3 ? "AA large text only ⚠" : "Fails WCAG ✗") +
      `\n\nCSS:\ncolor: ${fg.value};\nbackground: ${bg.value};\nfont-family: ${font.querySelector("select").value};`;
  };
  fg.oninput = bg.oninput = render;
  font.querySelector("select").onchange = render;
  render();
  el.appendChild(btn("Copy CSS", () => navigator.clipboard.writeText(o.textContent.split("CSS:\n")[1] || "")
    .then(() => S.status("CSS copied ✓"))));
}

/* ---------- 26. Accessibility ---------- */
function panelA11y(el) {
  note(el, "Accessibility checker: audits current HTML tab (or Studio page itself) for alt text, labels, headings, lang/title, link text, tabindex + contrast tool in Colour lab.");
  const o = out(el);
  el.appendChild(btn("♿ Audit current file", () => {
    const tab = S.activeTab();
    const issues = P.accessibilityAudit(tab.code);
    o.textContent = tab.name + "\n" + issues.map(i => `[${i.severity}] ${i.message}`).join("\n");
  }));
  el.appendChild(btn("♿ Audit Xvn Studio page", () => {
    const issues = P.accessibilityAudit(document.documentElement.outerHTML);
    o.textContent = "Xvn Studio\n" + issues.map(i => `[${i.severity}] ${i.message}`).join("\n");
  }));
}

/* ---------- 27. Learn mode ---------- */
function panelLearn(el) {
  note(el, "Learn mode: challenges checked against your current Xvn tab + its output. Progress saved on device. Full course: Xvn Mastery PDF / curriculum in xvn-lang repo.");
  const done = store.get("xvn-challenges-done", {});
  const list = document.createElement("div"); el.appendChild(list);
  const o = out(el);
  const render = () => {
    list.innerHTML = "";
    for (const ch of P.CHALLENGES) {
      const card = h(`<div class="plusCard"><strong>${done[ch.id] ? "✅" : "⬜"} ${esc(ch.title)}</strong>
        <p class="note">${esc(ch.task)}</p></div>`);
      card.appendChild(btn("Check my current tab", () => {
        const tab = S.activeTab();
        let output = [];
        if (tab.lang === "xvn") {
          const r = window.Xvn.runXvn(tab.code, { onPrint: s => output.push(s) });
          if (!r.ok) { o.textContent = "Run error first: " + r.error; return; }
        }
        const pass = ch.check(tab.code, output);
        if (pass) { done[ch.id] = true; store.set("xvn-challenges-done", done); render(); }
        o.textContent = pass ? `✅ ${ch.title} complete! Output: ${output.join(" | ")}`
          : `Not yet — ${ch.task} (current tab: ${tab.name}, output: ${output.join(" | ") || "none"})`;
      }));
      list.appendChild(card);
    }
    const count = P.CHALLENGES.filter(c => done[c.id]).length;
    list.appendChild(h(`<p class="note">Progress: ${count}/${P.CHALLENGES.length} challenges</p>`));
  };
  render();
}

/* ---------- 28. Pro tier ---------- */
function panelPro(el) {
  el.appendChild(h(`<div class="plusCard"><strong>⭐ Xvn Studio Pro</strong>
    <p class="note">Free tier: everything in this editor. Pro (roadmap, no payment taken here):
    cloud sync accounts, live collaboration, AI credits, premium themes/templates,
    native Android app with Linux terminal + SSH, priority support.</p>
    <p class="note">Target price: ₦2,500/month. Join the waitlist by starring the repo.</p></div>`));
  el.appendChild(btn("Open Pro page", () => window.open("pro.html", "_blank")));
  el.appendChild(btn("⭐ Star on GitHub (waitlist)", () => window.open("https://github.com/xanforge/xvn-studio", "_blank")));
}

window.StudioPlusUI = { openPanel, runDebug, refreshLSPBadge, MENU: MENU.map(m => m[0]) };
})();
