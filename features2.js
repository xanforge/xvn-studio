/* Xvn Studio extras: offline, IndexedDB, split, minimap, find/replace,
   snippets, templates, zip export/import, shortcuts, settings. */
(function(){
"use strict";
const S=window.Studio,$=id=>document.getElementById(id);
const esc=s=>s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");

/* offline indicator */
const badge=document.createElement("span");badge.id="netBadge";
document.querySelector("header").insertBefore(badge,$("runBtn"));
function net(){badge.textContent=navigator.onLine?"● online":"● OFFLINE — Xvn/JS/HTML still run";
  badge.style.color=navigator.onLine?"#9ece6a":"#f7768e";badge.style.fontSize="12px";}
addEventListener("online",net);addEventListener("offline",net);net();

/* settings */
const settings=Object.assign({fontSize:14,tabSize:2,wrap:false},
  JSON.parse(localStorage.getItem("xvn-settings")||"{}"));
function applySettings(){
  document.querySelectorAll("#highlight,#editor,#gutter").forEach(el=>{
    el.style.fontSize=settings.fontSize+"px";el.style.tabSize=settings.tabSize;});
  S.editor.style.whiteSpace=settings.wrap?"pre-wrap":"pre";
  localStorage.setItem("xvn-settings",JSON.stringify(settings));
}

/* drawer extras */
const extra=document.createElement("div");
extra.innerHTML=`<h3>Projects (offline)</h3>
<button class="side" id="idbSave">💾 Save project to device (IndexedDB)</button>
<button class="side" id="idbLoad">📂 Load project from device</button>
<button class="side" id="zipBtn">🗜 Export all files as .zip</button>
<button class="side" id="importBtn">⬆ Import files (multiple)</button>
<input type="file" id="importInput" multiple hidden>
<h3>Templates</h3><div id="templates"></div>
<h3>Snippets</h3><div id="snippets"></div>
<h3>View</h3>
<button class="side" id="splitBtn">◫ Split view</button>
<button class="side" id="minimapBtn">🗺 Toggle minimap</button>
<button class="side" id="findBtn">🔍 Find / replace (Ctrl+F)</button>
<button class="side" id="keysBtn">⌨ Keyboard shortcuts</button>
<h3>Settings</h3>
<label class="pluginRow">Font size <input id="setFont" type="number" min="10" max="24" style="width:60px"></label>
<label class="pluginRow">Tab size <input id="setTab" type="number" min="2" max="8" style="width:60px"></label>
<label class="pluginRow"><input id="setWrap" type="checkbox"> Word wrap</label>
<p class="note">Offline: install the PWA; Xvn, JavaScript, HTML/CSS/Markdown run fully offline. Python (Pyodide) is cached after first online run, then works offline too.</p>`;
$("drawer").appendChild(extra);
$("setFont").value=settings.fontSize;$("setTab").value=settings.tabSize;$("setWrap").checked=settings.wrap;
$("setFont").onchange=e=>{settings.fontSize=+e.target.value;applySettings();};
$("setTab").onchange=e=>{settings.tabSize=+e.target.value;applySettings();};
$("setWrap").onchange=e=>{settings.wrap=e.target.checked;applySettings();};
applySettings();

/* IndexedDB projects */
function idb(){return new Promise((res,rej)=>{
  const r=indexedDB.open("xvn-studio",1);
  r.onupgradeneeded=()=>r.result.createObjectStore("projects");
  r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);});}
async function idbPut(key,val){const db=await idb();return new Promise((res,rej)=>{
  const tx=db.transaction("projects","readwrite");tx.objectStore("projects").put(val,key);
  tx.oncomplete=res;tx.onerror=()=>rej(tx.error);});}
async function idbGet(key){const db=await idb();return new Promise((res,rej)=>{
  const rq=db.transaction("projects").objectStore("projects").get(key);
  rq.onsuccess=()=>res(rq.result);rq.onerror=()=>rej(rq.error);});}
$("idbSave").onclick=async()=>{const name=prompt("Project name","my-project");if(!name)return;
  await idbPut(name,JSON.stringify(S.state));S.status("Project saved offline ✓");};
$("idbLoad").onclick=async()=>{const name=prompt("Project name to load");if(!name)return;
  const raw=await idbGet(name);if(!raw){alert("No saved project: "+name);return;}
  const loaded=JSON.parse(raw);S.state.tabs=loaded.tabs;S.state.active=loaded.active;S.state.nextId=loaded.nextId;
  S.save();S.renderTabs();S.renderEditor();S.status("Project loaded ✓");};

/* templates */
const TEMPLATES=[
 {name:"Xvn app",files:[["main.xvn","xvn",'// My Xvn app\nfn main() {\n  print("Hello from Xvn");\n}\nmain();\n'],
   ["README.md","markdown","# My Xvn app\n\nRun `main.xvn` in Xvn Studio.\n"]]},
 {name:"Web page",files:[["index.html","html",'<!DOCTYPE html>\n<html><head><title>My Page</title><link rel="stylesheet" href="style.css"></head>\n<body><h1>Hello</h1><script src="app.js"></script></body></html>\n'],
   ["style.css","css","body{font-family:sans-serif;background:#111;color:#eee;text-align:center;padding:40px}\n"],
   ["app.js","javascript",'console.log("Hello from JS");\n']]},
 {name:"Python script",files:[["main.py","python",'def main():\n    print("Hello from Python")\n\nmain()\n']]},
 {name:"Trading calculator (Xvn)",files:[["sev.xvn","xvn",'fn check(entry, sl, tp) {\n  let rr = (tp - entry) / (entry - sl);\n  print("RR 1:{rr}");\n  print(rr >= 8 ? "TAKE" : "SKIP — below 1:8");\n}\ncheck(100, 99, 112);\n']]}];
for(const t of TEMPLATES){const b=document.createElement("button");b.className="ex";b.textContent="📁 "+t.name;
  b.onclick=()=>{for(const[name,lang,code]of t.files)S.openTab(name,lang,code);
    $("drawer").classList.remove("open");S.status("Template created: "+t.name);};
  $("templates").appendChild(b);}

/* snippets library */
const SNIPPETS=[
 ["Xvn fn","fn name(args) {\n  return args;\n}\n"],["Xvn class","class Name {\n  init() { }\n}\n"],
 ["Xvn try","try {\n  \n} catch (e) {\n  print(e.message);\n}\n"],
 ["JS fetch","const res = await fetch(url);\nconst data = await res.json();\nconsole.log(data);\n"],
 ["Python main",'def main():\n    pass\n\nif __name__ == "__main__":\n    main()\n'],
 ["HTML boilerplate",'<!DOCTYPE html>\n<html lang="en">\n<head><meta charset="utf-8"><title></title></head>\n<body>\n\n</body>\n</html>\n']];
for(const[label,code]of SNIPPETS){const b=document.createElement("button");b.className="ex";b.textContent="✂ "+label;
  b.onclick=()=>{S.insertText(code);S.editor.focus();};$("snippets").appendChild(b);}

/* zip export (store-only ZIP writer) */
const CRC_TABLE=(()=>{const t=[];for(let n=0;n<256;n++){let c=n;
  for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0;}return t;})();
function crc32(bytes){let c=0xFFFFFFFF;for(const b of bytes)c=CRC_TABLE[(c^b)&0xFF]^(c>>>8);return(c^0xFFFFFFFF)>>>0;}
function makeZip(files){
  const enc=new TextEncoder();const chunks=[];const central=[];let offset=0;
  for(const f of files){
    const name=enc.encode(f.name),data=enc.encode(f.code),crc=crc32(data);
    const local=new DataView(new ArrayBuffer(30));
    local.setUint32(0,0x04034b50,true);local.setUint16(4,20,true);
    local.setUint32(14,crc,true);local.setUint32(18,data.length,true);local.setUint32(22,data.length,true);
    local.setUint16(26,name.length,true);
    chunks.push(new Uint8Array(local.buffer),name,data);
    const cen=new DataView(new ArrayBuffer(46));
    cen.setUint32(0,0x02014b50,true);cen.setUint16(4,20,true);cen.setUint16(6,20,true);
    cen.setUint32(16,crc,true);cen.setUint32(20,data.length,true);cen.setUint32(24,data.length,true);
    cen.setUint16(28,name.length,true);cen.setUint32(42,offset,true);
    central.push(new Uint8Array(cen.buffer),name);
    offset+=30+name.length+data.length;
  }
  const cenSize=central.reduce((a,c)=>a+c.length,0);
  const end=new DataView(new ArrayBuffer(22));
  end.setUint32(0,0x06054b50,true);end.setUint16(8,files.length,true);end.setUint16(10,files.length,true);
  end.setUint32(12,cenSize,true);end.setUint32(16,offset,true);
  return new Blob([...chunks,...central,new Uint8Array(end.buffer)],{type:"application/zip"});
}
$("zipBtn").onclick=()=>{
  const blob=makeZip(S.state.tabs.map(t=>({name:t.name,code:t.code})));
  const a=document.createElement("a");a.href=URL.createObjectURL(blob);
  a.download="xvn-studio-project.zip";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
  S.status("Zip exported ✓");};
$("importBtn").onclick=()=>$("importInput").click();
$("importInput").onchange=async e=>{
  for(const f of e.target.files){
    const ext=(f.name.split(".").pop()||"").toLowerCase();
    const lang=Object.keys(S.LANGS).find(k=>S.LANGS[k].ext===ext)||"xvn";
    S.openTab(f.name,lang,await f.text());
  }
  S.status("Imported "+e.target.files.length+" file(s) ✓");};

/* split view: second pane mirrors another tab, editable */
let splitOn=false;
const splitPane=document.createElement("section");splitPane.id="splitPane";
splitPane.innerHTML=`<div id="splitBar"><select id="splitSel"></select></div><textarea id="splitEditor" spellcheck="false"></textarea>`;
document.querySelector("main").appendChild(splitPane);
function renderSplit(){
  const sel=$("splitSel");sel.innerHTML="";
  for(const t of S.state.tabs){const o=document.createElement("option");o.value=t.id;o.textContent=t.name;sel.appendChild(o);}
  const other=S.state.tabs.find(t=>t.id!==S.state.active)||S.state.tabs[0];
  sel.value=other.id;$("splitEditor").value=other.code;
}
$("splitBtn").onclick=()=>{splitOn=!splitOn;splitPane.style.display=splitOn?"flex":"none";
  if(splitOn)renderSplit();};
$("splitSel").onchange=e=>{const t=S.state.tabs.find(x=>x.id===+e.target.value);
  if(t)$("splitEditor").value=t.code;};
$("splitEditor").addEventListener("input",e=>{const t=S.state.tabs.find(x=>x.id===+$("splitSel").value);
  if(t){t.code=e.target.value;S.save();if(t.id===S.state.active)S.renderEditor();}});

/* minimap */
const minimap=document.createElement("pre");minimap.id="minimap";
$("editorWrap").appendChild(minimap);
let minimapOn=localStorage.getItem("xvn-minimap")==="1";
function renderMinimap(){minimap.style.display=minimapOn?"block":"none";
  if(minimapOn)minimap.textContent=S.activeTab().code;}
$("minimapBtn").onclick=()=>{minimapOn=!minimapOn;localStorage.setItem("xvn-minimap",minimapOn?"1":"0");renderMinimap();};
S.editor.addEventListener("input",renderMinimap);renderMinimap();
setInterval(renderMinimap,3000);

/* bracket matching: status line shows match */
S.editor.addEventListener("keyup",()=>{
  const pos=S.editor.selectionStart,code=S.activeTab().code;
  const pairs={"(":")","[":"]","{":"}",")":"(","]":"[","}":"{"};
  const ch=code[pos-1]||code[pos];
  if(!pairs[ch])return;
  const open="([{".includes(ch);let depth=0;
  if(open){for(let i=pos-1;i<code.length;i++){if(code[i]===ch)depth++;if(code[i]===pairs[ch])depth--;
    if(depth===0){S.status(`Bracket ${ch} matches at char ${i+1}`);return;}}}
  else{for(let i=pos-1;i>=0;i--){if(code[i]===ch)depth++;if(code[i]===pairs[ch])depth--;
    if(depth===0){S.status(`Bracket ${ch} matches at char ${i+1}`);return;}}}
  S.status("Bracket "+ch+" has no match ⚠");
});

/* find / replace */
const findBar=document.createElement("div");findBar.id="findBar";
findBar.innerHTML=`<input id="findInput" placeholder="Find"><input id="replaceInput" placeholder="Replace">
<button id="findNext">Find</button><button id="replaceOne">Replace</button><button id="replaceAll">All</button>
<button id="findClose">✕</button><span id="findCount"></span>`;
document.body.appendChild(findBar);
function openFind(){findBar.style.display="flex";$("findInput").focus();}
$("findBtn").onclick=openFind;
$("findClose").onclick=()=>findBar.style.display="none";
function findNext(){
  const q=$("findInput").value;if(!q)return;const code=S.activeTab().code;
  const count=code.split(q).length-1;$("findCount").textContent=count+" found";
  let idx=code.indexOf(q,S.editor.selectionEnd);if(idx<0)idx=code.indexOf(q);
  if(idx>=0){S.editor.focus();S.editor.selectionStart=idx;S.editor.selectionEnd=idx+q.length;}
}
$("findNext").onclick=findNext;
$("replaceOne").onclick=()=>{const q=$("findInput").value;if(!q)return;
  const a=S.editor.selectionStart,b=S.editor.selectionEnd;
  if(S.activeTab().code.slice(a,b)===q){S.editor.selectionStart=a;S.editor.selectionEnd=b;
    S.insertText($("replaceInput").value);}findNext();};
$("replaceAll").onclick=()=>{const q=$("findInput").value;if(!q)return;const t=S.activeTab();
  t.code=t.code.split(q).join($("replaceInput").value);S.save();S.renderEditor();findNext();};
document.addEventListener("keydown",e=>{
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="f"){e.preventDefault();openFind();}
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="h"){e.preventDefault();openFind();$("replaceInput").focus();}
});

/* shortcuts help */
$("keysBtn").onclick=()=>{
  S.showPane("console");
  S.printLine(["Keyboard shortcuts:",
   "Ctrl+Enter  Run","Ctrl+S  Save","Ctrl+P  File search","Ctrl+Shift+P  Command palette",
   "Ctrl+F  Find","Ctrl+H  Replace","Ctrl+Space  Autocomplete","Tab  Indent / Emmet (HTML)",
   "Double-tap tab  Rename file"].join("\n"),"sys");
};
window.StudioExtras={makeZip,settings};
})();
