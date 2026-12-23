/* Xvn Studio features: terminal, palette, search, autocomplete, Emmet-lite,
   themes, markdown, plugins, GitHub import/export, AI panel (BYO key). */
(function(){
"use strict";
const S=window.Studio,$=id=>document.getElementById(id);
const esc=s=>s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");

/* ---------- themes ---------- */
const THEMES={gold:"Gold Dark",midnight:"Midnight Blue",forest:"Forest",light:"Light"};
const themeSel=document.createElement("select");themeSel.id="themeSel";themeSel.title="Theme";
for(const[k,v]of Object.entries(THEMES)){const o=document.createElement("option");o.value=k;o.textContent=v;themeSel.appendChild(o);}
themeSel.value=localStorage.getItem("xvn-theme")||"gold";
document.body.dataset.theme=themeSel.value;
themeSel.onchange=()=>{document.body.dataset.theme=themeSel.value;localStorage.setItem("xvn-theme",themeSel.value);};
document.querySelector("header").insertBefore(themeSel,$("runBtn"));

/* ---------- drawer extras ---------- */
const drawer=$("drawer");
const extra=document.createElement("div");
extra.innerHTML=`<h3>Tools</h3>
<button class="side" id="paletteBtn">⌘ Command palette (Ctrl+Shift+P)</button>
<button class="side" id="searchBtn">🔎 File search (Ctrl+P)</button>
<button class="side" id="termBtn">⌨ Terminal</button>
<button class="side" id="ghImportBtn">⬇ Import from GitHub</button>
<button class="side" id="ghGistBtn">⬆ Export to GitHub Gist (token)</button>
<h3>Plugins</h3><div id="pluginList"></div>
<h3>AI coding (bring your own key)</h3>
<input id="aiKey" type="password" placeholder="API key (stored only on this device)" style="width:100%;margin:4px 0;padding:8px;border-radius:8px;border:1px solid #383842;background:#1d1d23;color:#eee">
<input id="aiModel" placeholder="Model (e.g. gpt-4o-mini)" style="width:100%;margin:4px 0;padding:8px;border-radius:8px;border:1px solid #383842;background:#1d1d23;color:#eee">
<button class="side" id="aiExplain">🤖 Explain code</button>
<button class="side" id="aiFix">🤖 Fix / improve code</button>
<p class="note">AI calls go directly from your browser to the provider with your key. No key = panel stays a placeholder.</p>`;
drawer.appendChild(extra);
$("aiKey").value=localStorage.getItem("xvn-ai-key")||"";
$("aiModel").value=localStorage.getItem("xvn-ai-model")||"gpt-4o-mini";
$("aiKey").onchange=e=>localStorage.setItem("xvn-ai-key",e.target.value);
$("aiModel").onchange=e=>localStorage.setItem("xvn-ai-model",e.target.value);

/* ---------- command palette + file search ---------- */
const overlay=document.createElement("div");overlay.id="overlay";
overlay.innerHTML=`<div id="paletteBox"><input id="paletteInput" placeholder="Type a command or file…"><div id="paletteList"></div></div>`;
document.body.appendChild(overlay);
let paletteItems=[],paletteSel=0;
function commands(){
  const tab=S.activeTab();
  return [
   {label:"▶ Run current file",fn:()=>S.run()},
   {label:"⌨ Open terminal",fn:()=>showTerminal()},
   {label:"⬇ Download file",fn:()=>$("downloadBtn").click()},
   {label:"⧉ Copy code",fn:()=>$("copyBtn").click()},
   {label:"✨ Emmet expand (HTML)",fn:()=>emmetExpand()},
   {label:"🧹 Clear console",fn:()=>$("clearBtn").click()},
   ...Object.entries(THEMES).map(([k,v])=>({label:"🎨 Theme: "+v,fn:()=>{themeSel.value=k;themeSel.onchange();}})),
   ...Object.entries(S.LANGS).map(([k,l])=>({label:"Language: "+l.label,fn:()=>{tab.lang=k;tab.name=tab.name.replace(/\.[^.]*$/,"")+"."+l.ext;S.save();S.renderTabs();S.renderEditor();}})),
   ...pluginCommands.map(c=>({label:"🧩 "+c.label,fn:c.fn})),
  ];
}
function openPalette(mode){
  overlay.style.display="flex";const input=$("paletteInput");input.value="";input.focus();
  const all=mode==="files"
    ? [...S.state.tabs.map(t=>({label:"📄 "+t.name,fn:()=>{S.state.active=t.id;S.save();S.renderTabs();S.renderEditor();}})),
       ...S.DATA.examples.map(ex=>({label:"📚 "+ex.name+" ("+S.LANGS[ex.lang].label+")",fn:()=>S.openTab(ex.name,ex.lang,ex.code)}))]
    : commands();
  const render=()=>{
    const q=input.value.toLowerCase();
    paletteItems=all.filter(x=>x.label.toLowerCase().includes(q)).slice(0,30);paletteSel=0;
    $("paletteList").innerHTML=paletteItems.map((x,i)=>`<div class="palItem${i===0?" sel":""}" data-i="${i}">${esc(x.label)}</div>`).join("");
    document.querySelectorAll(".palItem").forEach(el=>el.onclick=()=>choose(+el.dataset.i));
  };
  const choose=i=>{overlay.style.display="none";if(paletteItems[i])paletteItems[i].fn();S.editor.focus();};
  input.oninput=render;
  input.onkeydown=e=>{
    if(e.key==="Escape")overlay.style.display="none";
    if(e.key==="Enter")choose(paletteSel);
    if(e.key==="ArrowDown"||e.key==="ArrowUp"){e.preventDefault();
      paletteSel=Math.max(0,Math.min(paletteItems.length-1,paletteSel+(e.key==="ArrowDown"?1:-1)));
      document.querySelectorAll(".palItem").forEach((el,i)=>el.classList.toggle("sel",i===paletteSel));}
  };
  render();
}
overlay.onclick=e=>{if(e.target===overlay)overlay.style.display="none";};
$("paletteBtn").onclick=()=>openPalette("commands");
$("searchBtn").onclick=()=>openPalette("files");
document.addEventListener("keydown",e=>{
  if((e.ctrlKey||e.metaKey)&&e.shiftKey&&e.key.toLowerCase()==="p"){e.preventDefault();openPalette("commands");}
  else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="p"){e.preventDefault();openPalette("files");}
});

/* ---------- terminal (JS shell) ---------- */
const termTab=document.createElement("button");termTab.className="btab";termTab.textContent="Terminal";
$("bottomBar").insertBefore(termTab,$("status"));
const term=document.createElement("div");term.id="terminal";
term.innerHTML=`<div id="termOut"></div><div id="termLine"><span>$</span><input id="termInput" placeholder="help — try: ls, cat hello.xvn, run, node -e 1+1" autocapitalize="off" autocomplete="off"></div>`;
$("bottom").appendChild(term);
function showTerminal(){
  $("console").style.display="none";$("preview").style.display="none";term.style.display="flex";
  document.querySelectorAll(".btab").forEach(b=>b.classList.remove("active"));termTab.classList.add("active");
  $("termInput").focus();
}
termTab.onclick=showTerminal;
$("consoleTab").addEventListener("click",()=>term.style.display="none");
$("previewTab").addEventListener("click",()=>term.style.display="none");
$("termBtn").onclick=()=>{showTerminal();$("drawer").classList.remove("open");};
function tout(s){const o=$("termOut");o.textContent+=s+"\n";o.scrollTop=o.scrollHeight;}
tout("Xvn Studio terminal (JS shell — not Linux/Alpine; native app roadmap in README). Type help.");
const termHistory=[];let histIdx=0;
$("termInput").addEventListener("keydown",async e=>{
  if(e.key==="ArrowUp"){e.preventDefault();if(histIdx>0)$("termInput").value=termHistory[--histIdx]||"";return;}
  if(e.key==="ArrowDown"){e.preventDefault();if(histIdx<termHistory.length)$("termInput").value=termHistory[++histIdx]||"";return;}
  if(e.key!=="Enter")return;
  const line=e.target.value.trim();e.target.value="";if(!line)return;
  termHistory.push(line);histIdx=termHistory.length;tout("$ "+line);
  const[cmd,...rest]=line.split(/\s+/);const arg=rest.join(" ");
  try{
    if(cmd==="help")tout("ls · cat <file> · echo <text> · run · open <example> · node -e <js> · xvn <code> · pwd · date · whoami · clear · theme <name> · git status");
    else if(cmd==="ls")tout(S.state.tabs.map(t=>t.name).join("  ")||"(no files)");
    else if(cmd==="cat"){const t=S.state.tabs.find(x=>x.name===arg);tout(t?t.code:"cat: "+arg+": no such open file");}
    else if(cmd==="echo")tout(arg);
    else if(cmd==="pwd")tout("/xvn-studio");
    else if(cmd==="date")tout(new Date().toString());
    else if(cmd==="whoami")tout("blxkhearted-xvn");
    else if(cmd==="clear")$("termOut").textContent="";
    else if(cmd==="run")S.run();
    else if(cmd==="open"){const ex=S.DATA.examples.find(x=>x.name===arg);if(ex)S.openTab(ex.name,ex.lang,ex.code);else tout("open: example not found");}
    else if(cmd==="theme"&&THEMES[arg]){themeSel.value=arg;themeSel.onchange();tout("theme: "+arg);}
    else if(cmd==="git")tout("git: browser shell has no repo — use Import/Export GitHub in the drawer. Real Git/SSH needs the native app (roadmap).");
    else if(cmd==="node"&&rest[0]==="-e")tout(String(eval(rest.slice(1).join(" "))));
    else if(cmd==="xvn"){const r=window.Xvn.runXvn(arg,{onPrint:s=>tout(s)});if(!r.ok)tout("Error: "+r.error);}
    else tout(cmd+": command not found (try help)");
  }catch(err){tout("Error: "+err.message);}
});

/* ---------- autocomplete + snippets ---------- */
const SNIPPETS={
 xvn:[["fn","fn name(args) {\n  \n}"],["if","if (cond) {\n  \n}"],["for","for i in range(10) { print(i); }"],["class","class Name {\n  init() { }\n}"],["print","print();"],["let","let x = "]],
 python:[["def","def name(args):\n    "],["for","for i in range(10):\n    print(i)"],["class","class Name:\n    def __init__(self):\n        pass"],["print","print()"]],
 javascript:[["fn","function name(args) {\n  \n}"],["const","const x = "],["for","for (let i = 0; i < 10; i++) {\n  \n}"],["log","console.log();"]],
 html:[["html","<!DOCTYPE html>\n<html>\n<head><title></title></head>\n<body>\n\n</body>\n</html>"],["div","<div></div>"]],
};
const acBox=document.createElement("div");acBox.id="acBox";document.body.appendChild(acBox);
function autocomplete(){
  const tab=S.activeTab();const pos=S.editor.selectionStart;
  const before=tab.code.slice(0,pos);const m=before.match(/([A-Za-z_][\w]*)$/);
  const prefix=m?m[1]:"";
  const words=new Set([...(SNIPPETS[tab.lang]||[]).map(s=>s[0]),
    ...tab.code.match(/[A-Za-z_][\w]{2,}/g)||[]]);
  const items=[...words].filter(w=>w.startsWith(prefix)&&w!==prefix).slice(0,8);
  if(!items.length){acBox.style.display="none";return;}
  const rect=S.editor.getBoundingClientRect();
  acBox.style.display="block";acBox.style.left=(rect.left+50)+"px";acBox.style.top=(rect.top+60)+"px";
  acBox.innerHTML=items.map(w=>`<div class="acItem">${esc(w)}</div>`).join("");
  acBox.querySelectorAll(".acItem").forEach(el=>el.onclick=()=>{
    const snip=(SNIPPETS[tab.lang]||[]).find(s=>s[0]===el.textContent);
    const insert=snip?snip[1]:el.textContent;
    S.editor.selectionStart=pos-prefix.length;S.editor.selectionEnd=pos;
    S.insertText(insert);acBox.style.display="none";S.editor.focus();
  });
}
S.editor.addEventListener("keydown",e=>{
  if(e.ctrlKey&&e.key===" "){e.preventDefault();autocomplete();}
  if(e.key==="Escape")acBox.style.display="none";
  if(e.key==="Tab"&&S.activeTab().lang==="html"){/* Emmet on Tab when abbreviation before cursor */
    const pos=S.editor.selectionStart;const before=S.activeTab().code.slice(0,pos);
    if(/([a-z][\w.#>*+\d-]*)$/.test(before)&&emmetExpand())e.preventDefault();}
});
S.editor.addEventListener("input",()=>{const v=S.editor.value[S.editor.selectionStart-1];
  if(v&&/[A-Za-z_]/.test(v))autocomplete();else acBox.style.display="none";});

/* ---------- Emmet-lite ---------- */
function emmetExpand(){
  const pos=S.editor.selectionStart;const before=S.activeTab().code.slice(0,pos);
  const m=before.match(/([a-z][\w.#>*+\d-]*)$/);if(!m)return false;
  const abbr=m[1];
  const expand=part=>{
    const mult=part.match(/\*(\d+)$/);const count=mult?+mult[1]:1;part=part.replace(/\*\d+$/,"");
    const tag=(part.match(/^[a-z][\w-]*/)??["div"])[0];
    const id=(part.match(/#([\w-]+)/)||[])[1];const cls=[...part.matchAll(/\.([\w-]+)/g)].map(x=>x[1]);
    const attrs=(id?` id="${id}"`:"")+(cls.length?` class="${cls.join(" ")}"`:"");
    return Array.from({length:count},()=>`<${tag}${attrs}></${tag}>`).join("\n");
  };
  let html;
  if(abbr.includes(">")){const[parent,child]=abbr.split(">");
    const ptag=(parent.match(/^[a-z][\w-]*/)??["div"])[0];
    html=`<${ptag}>\n${expand(child).split("\n").map(l=>"  "+l).join("\n")}\n</${ptag}>`;}
  else html=abbr.split("+").map(expand).join("\n");
  S.editor.selectionStart=pos-abbr.length;S.editor.selectionEnd=pos;
  S.insertText(html);return true;
}

/* ---------- markdown preview ---------- */
function previewMarkdown(md){
  let html=esc(md)
    .replace(/^### (.*)$/gm,"<h3>$1</h3>").replace(/^## (.*)$/gm,"<h2>$1</h2>").replace(/^# (.*)$/gm,"<h1>$1</h1>")
    .replace(/\*\*(.+?)\*\*/g,"<strong>$1</strong>").replace(/\*(.+?)\*/g,"<em>$1</em>")
    .replace(/`([^`]+)`/g,"<code>$1</code>")
    .replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g,'<a href="$2">$1</a>')
    .replace(/^- (.*)$/gm,"<li>$1</li>")
    .replace(/\n\n/g,"</p><p>").replace(/\n/g,"<br>");
  $("preview").srcdoc=`<!DOCTYPE html><html><head><style>body{font-family:system-ui;background:#111;color:#eee;padding:24px;line-height:1.6}h1,h2{color:#f5c518}code{background:#222;padding:2px 6px;border-radius:5px}a{color:#7aa2f7}</style></head><body><p>${html}</p></body></html>`;
  S.showPane("preview");term.style.display="none";
}

/* ---------- plugins ---------- */
const pluginCommands=[];
const PLUGINS=[
 {id:"wordcount",label:"Word count",cmd:{label:"Word count",fn:()=>{const c=S.activeTab().code;
   S.printLine(`Words: ${c.split(/\s+/).filter(Boolean).length} · Lines: ${c.split("\n").length} · Chars: ${c.length}`,"sys");S.showPane("console");}}},
 {id:"sortlines",label:"Sort lines",cmd:{label:"Sort lines A–Z",fn:()=>{const t=S.activeTab();
   t.code=t.code.split("\n").sort().join("\n");S.save();S.renderEditor();}}},
 {id:"uppercase",label:"Uppercase selection/all",cmd:{label:"Uppercase code",fn:()=>{const t=S.activeTab();
   t.code=t.code.toUpperCase();S.save();S.renderEditor();}}},
];
window.XvnPlugins={register(plugin){PLUGINS.push(plugin);renderPlugins();}};
function renderPlugins(){
  const enabled=JSON.parse(localStorage.getItem("xvn-plugins")||'{"wordcount":true}');
  pluginCommands.length=0;
  $("pluginList").innerHTML="";
  for(const p of PLUGINS){
    const row=document.createElement("label");row.className="pluginRow";
    row.innerHTML=`<input type="checkbox" ${enabled[p.id]?"checked":""}> 🧩 ${esc(p.label)}`;
    row.querySelector("input").onchange=e=>{enabled[p.id]=e.target.checked;
      localStorage.setItem("xvn-plugins",JSON.stringify(enabled));renderPlugins();};
    $("pluginList").appendChild(row);
    if(enabled[p.id])pluginCommands.push(p.cmd);
  }
}
renderPlugins();

/* ---------- GitHub import / export ---------- */
function parseGitHubSpec(input){
  let spec=String(input||"").trim();
  spec=spec.replace(/^https?:\/\/(www\.)?github\.com\//i,"")
           .replace(/^https?:\/\/raw\.githubusercontent\.com\//i,"");
  const parts=spec.split("/").filter(Boolean).map(p=>decodeURIComponent(p));
  if(parts.length>=5&&parts[2]==="blob")parts.splice(2,2); /* owner/repo/blob/<branch>/path */
  else if(parts.length>=4&&parts[2]==="raw")parts.splice(2,2);
  return parts;
}
async function ghImport(){
  const spec=prompt("GitHub file: owner/repo/path or paste a GitHub file link",
    "xanforge/xvn-lang/examples/hello.xvn");
  if(!spec)return;
  const parts=parseGitHubSpec(spec);
  if(parts.length<3){alert("Use owner/repo/path, e.g. xanforge/xvn-lang/examples/hello.xvn");return;}
  const[owner,repo,...path]=parts;
  try{
    const encoded=path.map(encodeURIComponent).join("/");
    const r=await fetch(`https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encoded}`,
      {headers:{Accept:"application/vnd.github.raw+json"}});
    if(!r.ok)throw new Error("GitHub "+r.status+(r.status===404?" — check owner/repo/path (private repos need a token route)":""));
    const code=await r.text();const name=path[path.length-1];
    const ext=(name.split(".").pop()||"").toLowerCase();
    const lang=Object.keys(S.LANGS).find(k=>S.LANGS[k].ext===ext)||"xvn";
    S.openTab(name,lang,code);S.status("Imported "+owner+"/"+repo+"/"+path.join("/")+" ✓");
    $("drawer").classList.remove("open");
  }catch(e){alert("Import failed: "+e.message);}
}
$("ghImportBtn").onclick=ghImport;
const ghTop=$("ghImportBtnTop");if(ghTop)ghTop.onclick=ghImport;
async function ghGist(){
  const token=prompt("GitHub token with gist scope (used once, not stored):");
  if(!token)return;const tab=S.activeTab();
  try{
    const r=await fetch("https://api.github.com/gists",{method:"POST",
      headers:{Authorization:"Bearer "+token,Accept:"application/vnd.github+json"},
      body:JSON.stringify({description:"From Xvn Studio",public:false,files:{[tab.name]:{content:tab.code}}})});
    if(!r.ok)throw new Error("GitHub "+r.status);
    const j=await r.json();S.printLine("Gist created: "+j.html_url,"sys");S.showPane("console");
  }catch(e){alert("Export failed: "+e.message);}
}
$("ghGistBtn").onclick=ghGist;
const ghGistTop=$("ghGistBtnTop");if(ghGistTop)ghGistTop.onclick=ghGist;
/* visible phone action bar (no hidden menus for core actions) */
const bind=(id,fn)=>{const el=$(id);if(el)el.onclick=fn;};
bind("runBtnBar",()=>S.run());
bind("ghImportBtnBar",ghImport);
bind("menuBtnBar",()=>$("drawer").classList.toggle("open"));
bind("newTabBar",()=>$("newTab").click());
bind("drawerClose",()=>$("drawer").classList.remove("open"));

/* ---------- AI panel (BYO key, OpenAI-compatible) ---------- */
async function aiAsk(mode){
  const key=$("aiKey").value.trim();
  if(!key){S.printLine("AI: add your own API key in the drawer first (stored only on this device).","err");S.showPane("console");return;}
  const tab=S.activeTab();S.status("AI thinking…");S.showPane("console");
  try{
    const r=await fetch("https://api.openai.com/v1/chat/completions",{method:"POST",
      headers:{Authorization:"Bearer "+key,"Content-Type":"application/json"},
      body:JSON.stringify({model:$("aiModel").value||"gpt-4o-mini",messages:[
        {role:"system",content:"You are a coding assistant inside Xvn Studio. Be concise."},
        {role:"user",content:(mode==="explain"?"Explain this code simply:\n":"Fix/improve this code, show corrected code:\n")+"```"+tab.lang+"\n"+tab.code+"\n```"}]})});
    if(!r.ok)throw new Error("AI provider "+r.status);
    const j=await r.json();S.printLine(j.choices[0].message.content);S.status("AI done ✓");
  }catch(e){S.printLine("AI error: "+e.message,"err");S.status("AI error");}
}
$("aiExplain").onclick=()=>aiAsk("explain");
$("aiFix").onclick=()=>aiAsk("fix");

window.StudioFeatures={previewMarkdown,openPalette,showTerminal,emmetExpand};
})();
