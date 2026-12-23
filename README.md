# Xvn Studio

Code editor in the browser, by Blxkhearted Xvn. Acode-inspired, phone-friendly, installable PWA, open source (MIT).

## Languages

| Language | Run in browser | Notes |
|---|---|---|
| Xvn | ✅ | Built-in JS interpreter (subset of reference Xvn v2) |
| Python | ✅ | Pyodide (WebAssembly CPython, ~10MB first load, needs internet) |
| JavaScript / Node-style | ✅ | Native browser JS, console captured |
| HTML / CSS / Markdown | ✅ | Live preview |
| JSON | ✅ | Validate + pretty-print |
| TypeScript | ✅ transpile-lite | Types/interfaces/enums/generics stripped to JS (`plus.js`), then runs |
| PHP, C, C++, Java, Go, Rust, Ruby, Swift, Kotlin, SQL, Bash, XML, YAML | Highlighting only | No runtime in browser — download and run on computer/Termux |

20+ languages with syntax highlighting, per-tab language picker.

## Features

- File tabs (rename double-tap, close, new), autosave to localStorage, download/open/copy files
- Syntax highlighting, line numbers, dark themes (Gold, Midnight, Forest, Light)
- **Auto-format**: code formats itself after a short typing pause and on **▶ Run** — no button needed (cursor stays put; it never reformats inside strings/comments or after undo). The **✦ Format** button in the phone action bar (also header/menu, `Shift+Alt+F`) formats on demand. Xvn / JS-style code and JSON, offline; Enter auto-indents and a typed `}` dedents
- Examples library per language; Xvn lessons panel (Lesson 0 → owner path)
- Command palette `Ctrl+Shift+P`, file search `Ctrl+P`
- Autocomplete + snippets (`Ctrl+Space`, as-you-type), Emmet-lite for HTML (`div.box>ul>li*3` + Tab)
- Terminal panel: JS shell (`ls`, `cat`, `echo`, `run`, `node -e`, `xvn <code>`, `help`)
- Console + live preview panes
- Plugin system: built-in plugins (word count, sort lines, uppercase), `window.XvnPlugins.register({id,label,cmd:{label,fn}})`
- GitHub import: tap **⬇ GitHub** in the always-visible action bar (or ☰ Menu → GitHub at the top), paste `owner/repo/path` or a full GitHub file link, then **▶ Run**. Public files need no login; export to Gist uses your token once, not stored
- AI coding panel: bring your own OpenAI-compatible API key (stored only on your device), explain/fix code
- Responsive: detects screen size/orientation and adjusts — phone (overlay menu + action bar), tablet (sidebar), desktop/wide (full layout), rotated/short screens and on-screen keyboard included; badge in the console bar shows the detected layout
- PWA: installable, offline shell after first load (Pyodide still needs internet first run)

## Offline

Installable PWA. After first load the whole editor works offline (service worker caches all assets). Xvn, JavaScript, HTML/CSS/Markdown run fully offline. Python/Pyodide (~10MB) is cached on first online run, then also works offline. Projects save to IndexedDB + localStorage on-device; export/import .zip and files.

Also: split view, minimap, bracket matching, find/replace, snippets library, project templates, keyboard shortcuts help, settings (font/tab/wrap), offline indicator.

## Studio+ — 30 improvements (v2.0.0)

Drawer → **Studio+** panels (`plus.js` logic + `features3.js` UI, offline PWA preserved):

- **LSP-lite** diagnostics/symbols/completions (Xvn/Python/JS/TS/PHP/C/Ruby), problems badge, go-to-problem
- **AI ghost completion** offline pattern brain (Ctrl+. accept) + BYO-key AI completion
- **Debugger** gutter breakpoints; JS/TS instrumented pause, Xvn prefix runs
- **Profiler** repeat-run timing + bar chart
- **Plugin store + Marketplace** local catalogs, install toggles, templates apply
- **Packages** npm/pip/xvn catalog, insert import, copy install command
- **Cloud sync lite** device snapshot + GitHub Gist push/pull; **collaboration** share-link import/export
- **Visual UI builder** blocks → generated HTML + preview
- **APK export** PWABuilder instructions + installability check
- **Game canvas** sprite/stars, keys+touch, editable draw code
- **Notebooks** Xvn/JS/markdown cells; **CSV** table + bar chart
- **Deploy panel** Vercel/Netlify/Render/Pages/PWABuilder links + zip steps
- **Security mode** static scan of your own file (secrets/eval/innerHTML/SQL concat…)
- **Trading mode** SEV RR/position calculator (1:8 rule) + memecoin sell-ladder simulator
- **Music mode** lyric syllables/rhyme scheme + metronome
- **Offline AI snippets** local template brain; **voice coding** Web Speech dictation
- **Screenshot → code** dominant-colour extraction → HTML skeleton; **Figma import** structure fetch (your token) → skeleton
- **Database GUI** real SQLite via sql.js (CDN first load, SW-cached offline)
- **API tester** real fetch; **regex lab** test + explanation; **colour/font lab** WCAG contrast + CSS
- **Accessibility checker** alt/labels/headings/lang/link-text audit
- **Learn mode** 6 checked challenges + progress; **Pro tier** page (`pro.html`, roadmap pricing, no payment taken)

## Honest limits / roadmap

This is a **web** editor. Acode's native powers need a native Android app, not a web page:

- Real Linux/Alpine terminal, Node.js binaries, SSH/FTP/SFTP → native app roadmap
- Real Git clone/commit/push workflows → native app (web has import/gist only)
- PHP/C/Java/etc execution → native app or server-side runners
- Plugin store/marketplace → community registry + review + payments (web has local catalogs)
- Live collaboration/presence, account cloud sync, AI credits → server + Pro tier
- Full LSP servers, step debugger with variable inspect, PHP/C/Ruby WASM runtimes → roadmap
- Screenshot/Figma pixel-perfect design-to-code → AI vision roadmap (lite skeletons shipped)
- Native Android app (Alpine terminal, SSH/FTP, real Git) → roadmap; APK via PWABuilder today
- Xvn browser subset: no net/crypto/sqlite/thread/pentest stdlib, no file IO; full Xvn: https://github.com/xanforge/xvn-lang

## Develop

```bash
npm test          # Xvn interpreter + Studio+ logic tests (Node)
npx serve .       # local dev
```

No build step. Plain HTML/CSS/JS: `index.html`, `style.css`, `responsive.js` (screen-size detection), `format.js` (formatter), `app.js`, `features.js`, `features2.js`, `plus.js` (Studio+ logic), `features3.js` (Studio+ UI), `data.js`, `xvn.js` (interpreter), `pro.html`.

## License

MIT © Blxkhearted Xvn

---
By **Blxkhearted Xvn / XanForge**. Official hub: <https://alien-season.vercel.app/links> · Demos & evidence: <https://alien-season.vercel.app/proof> · Portfolio: <https://xanforge.github.io/portfolio.html> · Music: <https://alien-season.vercel.app/catalogue>
