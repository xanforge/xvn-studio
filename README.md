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
| PHP, C, C++, Java, Go, Rust, Ruby, Swift, Kotlin, TypeScript, SQL, Bash, XML, YAML | Highlighting only | No runtime in browser — download and run on computer/Termux |

20+ languages with syntax highlighting, per-tab language picker.

## Features

- File tabs (rename double-tap, close, new), autosave to localStorage, download/open/copy files
- Syntax highlighting, line numbers, dark themes (Gold, Midnight, Forest, Light)
- Examples library per language; Xvn lessons panel (Lesson 0 → owner path)
- Command palette `Ctrl+Shift+P`, file search `Ctrl+P`
- Autocomplete + snippets (`Ctrl+Space`, as-you-type), Emmet-lite for HTML (`div.box>ul>li*3` + Tab)
- Terminal panel: JS shell (`ls`, `cat`, `echo`, `run`, `node -e`, `xvn <code>`, `help`)
- Console + live preview panes
- Plugin system: built-in plugins (word count, sort lines, uppercase), `window.XvnPlugins.register({id,label,cmd:{label,fn}})`
- GitHub import (`owner/repo/path` via API), export to Gist (your token, used once, not stored)
- AI coding panel: bring your own OpenAI-compatible API key (stored only on your device), explain/fix code
- PWA: installable, offline shell after first load (Pyodide still needs internet first run)

## Offline

Installable PWA. After first load the whole editor works offline (service worker caches all assets). Xvn, JavaScript, HTML/CSS/Markdown run fully offline. Python/Pyodide (~10MB) is cached on first online run, then also works offline. Projects save to IndexedDB + localStorage on-device; export/import .zip and files.

Also: split view, minimap, bracket matching, find/replace, snippets library, project templates, keyboard shortcuts help, settings (font/tab/wrap), offline indicator.

## Honest limits / roadmap

This is a **web** editor. Acode's native powers need a native Android app, not a web page:

- Real Linux/Alpine terminal, Node.js binaries, SSH/FTP/SFTP → native app roadmap
- Real Git clone/commit/push workflows → native app (web has import/gist only)
- PHP/C/Java/etc execution → native app or server-side runners
- Plugin store → registry + review process (web has local plugin API)
- Xvn browser subset: no net/crypto/sqlite/thread/pentest stdlib, no file IO; full Xvn: https://github.com/xanforge/xvn-lang

## Develop

```bash
npm test          # Xvn interpreter tests (Node)
npx serve .       # local dev
```

No build step. Plain HTML/CSS/JS: `index.html`, `style.css`, `app.js`, `features.js`, `data.js`, `xvn.js` (interpreter).

## License

MIT © Blxkhearted Xvn
