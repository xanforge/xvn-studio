"use strict";
const $=id=>document.getElementById(id);
const DATA=window.STUDIO_DATA, LANGS=DATA.languages;
let state=load()||{tabs:[{id:1,name:"hello.xvn",lang:"xvn",code:DATA.examples[0].code}],active:1,nextId:2};
function load(){try{return JSON.parse(localStorage.getItem("xvn-studio-v1"));}catch(e){return null;}}
function save(){localStorage.setItem("xvn-studio-v1",JSON.stringify(state));}
const activeTab=()=>state.tabs.find(t=>t.id===state.active)||state.tabs[0];

/* ---------- syntax highlighting ---------- */
const KW={
 xvn:"let const fn return if else elif while for in class extends this self super try catch except throw import as true false null and or not break continue match",
 python:"def return if elif else while for in class import from as try except finally raise with lambda pass break continue and or not True False None yield global nonlocal assert del is",
 javascript:"const let var function return if else while for in of class extends this super try catch finally throw import from export default new typeof async await yield switch case break continue true false null undefined",
 php:"echo function return if elseif else while foreach for as class extends public private protected static new try catch throw namespace use true false null global",
 c:"int char void float double long short unsigned signed struct union enum typedef return if else while for do switch case break continue sizeof static const extern volatile",
 html:"",css:"",markdown:"",
 typescript:"const let var function return if else while for in of class extends this super try catch throw import from export default new interface type enum async await true false null undefined",
 java:"public private protected class interface extends implements static void int long double float boolean char return if else while for new try catch finally throw throws import package this super true false null",
 cpp:"int char void float double long short unsigned struct class public private protected virtual return if else while for namespace using template typename new delete this nullptr true false const static",
 go:"package import func var const type struct interface map chan go defer return if else for range switch case break continue nil true false",
 rust:"fn let mut const static struct enum impl trait pub use mod return if else while for loop in match break continue true false self Self",
 ruby:"def end class module return if elsif else unless while until for in do begin rescue ensure raise require puts true false nil self yield",
 swift:"func var let class struct enum protocol extension return if else while for in switch case break continue import guard defer true false nil self",
 kotlin:"fun val var class object interface return if else while for in when break continue import package try catch finally throw true false null this super",
 sql:"SELECT FROM WHERE INSERT INTO VALUES UPDATE SET DELETE CREATE TABLE DROP JOIN LEFT RIGHT INNER OUTER ON GROUP BY ORDER LIMIT OFFSET AS AND OR NOT NULL PRIMARY KEY",
 bash:"echo if then else elif fi for while do done case esac function return local export source exit",
 json:"true false null",xml:"",yaml:"true false null"};
function esc(s){return s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");}
function highlight(code,lang){
  if(lang==="html")return esc(code).replace(/(&lt;\/?[a-zA-Z][^&]*?&gt;)/g,'<span class="tok-kw">$1</span>');
  if(lang==="css")return esc(code).replace(/([.#]?[a-zA-Z-]+)(\s*\{)/g,'<span class="tok-kw">$1</span>$2')
    .replace(/([a-z-]+)(\s*:)/g,'<span class="tok-fn">$1</span>$2');
  const kw=new Set((KW[lang]||"").split(" "));
  const re=/(\/\/[^\n]*|#[^\n]*|\/\*[\s\S]*?\*\/)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`)|\b(\d+(?:\.\d+)?)\b|([A-Za-z_$][\w$]*)|(<\?php|#include\s*<[^>]+>)/g;
  let out="",last=0,m;
  while((m=re.exec(code))){
    out+=esc(code.slice(last,m.index));
    if(m[1])out+=`<span class="tok-com">${esc(m[1])}</span>`;
    else if(m[2])out+=`<span class="tok-str">${esc(m[2])}</span>`;
    else if(m[3])out+=`<span class="tok-num">${m[3]}</span>`;
    else if(m[5])out+=`<span class="tok-kw">${esc(m[5])}</span>`;
    else if(m[4]){const w=m[4];
      if(kw.has(w))out+=`<span class="tok-kw">${w}</span>`;
      else if(/^[A-Z]/.test(w))out+=`<span class="tok-type">${w}</span>`;
      else if(code[re.lastIndex]==="(")out+=`<span class="tok-fn">${w}</span>`;
      else out+=esc(w);}
    last=re.lastIndex;
  }
  return out+esc(code.slice(last))+"\n";
}

/* ---------- editor ---------- */
const editor=$("editor"),hl=$("highlight").querySelector("code"),gutter=$("gutter");
function renderEditor(){
  const tab=activeTab();
  if(editor.value!==tab.code)editor.value=tab.code;
  hl.innerHTML=highlight(tab.code,tab.lang);
  const lines=tab.code.split("\n").length;
  gutter.textContent=Array.from({length:lines},(_,i)=>i+1).join("\n");
  syncScroll();
  $("langPicker").value=tab.lang;
  $("runNote").textContent=LANGS[tab.lang].label+": "+LANGS[tab.lang].run+".";
}
function syncScroll(){
  $("highlight").scrollTop=editor.scrollTop;$("highlight").scrollLeft=editor.scrollLeft;
  hl.parentElement.style.transform=`translate(${-editor.scrollLeft}px,${-editor.scrollTop}px)`;
  gutter.style.transform=`translateY(${-editor.scrollTop}px)`;
}
let applyingFormat=false,composing=false,autoFormatTimer=null;
editor.addEventListener("input",e=>{
  activeTab().code=editor.value;save();renderEditor();
  // Auto-format after a short typing pause — never on undo/redo (that
  // would instantly re-apply a format the user just undid), never while
  // an IME composition is in progress, and never for our own edit.
  if(applyingFormat||composing)return;
  if(e&&/^history(Undo|Redo)$/.test(e.inputType||""))return;
  scheduleAutoFormat();
});
editor.addEventListener("compositionstart",()=>{composing=true;clearTimeout(autoFormatTimer);});
editor.addEventListener("compositionend",()=>{composing=false;scheduleAutoFormat();});
editor.addEventListener("scroll",syncScroll);
editor.addEventListener("keydown",e=>{
  if(e.key==="Tab"){e.preventDefault();insertText("  ");}
  if(e.key==="Enter"&&!e.ctrlKey&&!e.metaKey){
    // Auto-indent: keep the current indent, add one level after `{`
    // (or `:` in Python). If the cursor sits before a closing brace,
    // open the block up with the cursor on its own indented line.
    e.preventDefault();
    const before=editor.value.slice(0,editor.selectionStart);
    const after=editor.value.slice(editor.selectionEnd);
    const indent=window.StudioFormat?window.StudioFormat.indentForNewLine(before,activeTab().lang):"";
    if(/^\s*\}/.test(after)&&/\{\s*$/.test(before)){
      const base=indent.slice(0,Math.max(0,indent.length-2));
      insertText("\n"+indent+"\n"+base);
      editor.selectionStart=editor.selectionEnd=before.length+1+indent.length;
    }else insertText("\n"+indent);
  }
  if(e.key==="}"){
    // Dedent a closing brace typed at the start of an indented line.
    const before=editor.value.slice(0,editor.selectionStart);
    const lineStart=before.lastIndexOf("\n")+1;
    const lineBefore=before.slice(lineStart);
    if(/^ {2,}$/.test(lineBefore)){
      e.preventDefault();
      editor.value=editor.value.slice(0,lineStart)+lineBefore.slice(2)+"}"+editor.value.slice(editor.selectionEnd);
      editor.selectionStart=editor.selectionEnd=lineStart+lineBefore.length-1;
      editor.dispatchEvent(new Event("input"));
    }
  }
  if((e.ctrlKey||e.metaKey)&&e.key==="Enter"){e.preventDefault();run();}
  if((e.ctrlKey||e.metaKey)&&e.key==="s"){e.preventDefault();save();status("Saved ✓");}
  if(e.shiftKey&&e.altKey&&e.key.toLowerCase()==="f"){e.preventDefault();formatCurrent();}
});
function insertText(s){const a=editor.selectionStart,b=editor.selectionEnd;
  editor.value=editor.value.slice(0,a)+s+editor.value.slice(b);
  editor.selectionStart=editor.selectionEnd=a+s.length;
  editor.dispatchEvent(new Event("input"));}

/* ---------- format: automatic, button optional ----------
   Code formats itself after a short typing pause and again on ▶ Run.
   The ✦ Format button / Shift+Alt+F remain for formatting on demand. */
function applyFormatted(formatted,cursor,keepFocus){
  const tab=activeTab();
  const scrollTop=editor.scrollTop,scrollLeft=editor.scrollLeft;
  applyingFormat=true;
  try{
    let applied=false;
    if(keepFocus&&document.activeElement===editor){
      // Replace via insertText so the browser keeps an undo step for
      // the format instead of wiping the textarea undo stack.
      editor.selectionStart=0;editor.selectionEnd=editor.value.length;
      try{applied=document.execCommand("insertText",false,formatted);}catch(e){applied=false;}
      if(!applied||editor.value!==formatted){editor.value=formatted;}
    }else editor.value=formatted;
    tab.code=formatted;save();renderEditor();
    editor.selectionStart=editor.selectionEnd=Math.min(cursor,formatted.length);
    editor.scrollTop=scrollTop;editor.scrollLeft=scrollLeft;syncScroll();
  }finally{applyingFormat=false;}
}
function scheduleAutoFormat(){
  clearTimeout(autoFormatTimer);
  const tabId=state.active;
  autoFormatTimer=setTimeout(()=>{if(state.active===tabId)autoFormatNow();},600);
}
function autoFormatNow(){
  if(!window.StudioFormat||composing)return false;
  const tab=activeTab();
  if(editor.value!==tab.code)return false;
  const result=window.StudioFormat.autoFormat(
    tab.code,tab.lang,editor.selectionStart,editor.selectionEnd);
  if(!result)return false;
  applyFormatted(result.code,result.cursor,true);
  status("Auto-formatted ✓");
  return true;
}
/* Silent format before running: no focus steal (tapping Run must not
   pop the keyboard back up), and a format problem never blocks the run. */
function formatBeforeRun(){
  if(!window.StudioFormat)return;
  clearTimeout(autoFormatTimer);
  const tab=activeTab();
  let formatted;
  try{formatted=window.StudioFormat.formatCode(tab.code,tab.lang);}
  catch(e){return;}
  if(!formatted||formatted===tab.code)return;
  if(formatted.replace(/\s+/g,"")!==tab.code.replace(/\s+/g,""))return;
  const cursor=window.StudioFormat.mapCursor(tab.code,formatted,editor.selectionStart);
  applyFormatted(formatted,cursor,false);
}
function formatCurrent(){
  const tab=activeTab();
  if(!window.StudioFormat){status("Formatter unavailable");return;}
  let formatted;
  try{formatted=window.StudioFormat.formatCode(tab.code,tab.lang);}
  catch(err){status("Format failed: "+(err&&err.message?err.message:err));printLine("Format failed: "+(err&&err.message?err.message:err),"err");return;}
  if(formatted===null){
    status("Format supports Xvn / JS-style / JSON");
    printLine(`Format: ${LANGS[tab.lang].label} is not auto-formatted here — Xvn, JavaScript/TypeScript, C-family and JSON are.`,"sys");
    return;
  }
  if(formatted===tab.code){status("Already formatted ✓");return;}
  const cursor=window.StudioFormat.mapCursor(tab.code,formatted,editor.selectionStart);
  editor.focus();
  applyFormatted(formatted,cursor,true);
  status("Formatted ✓");
}
for(const id of ["formatBtn","formatBtnBar","formatBtnSide"]){
  const btn=$(id);if(btn)btn.onclick=formatCurrent;
}

/* ---------- tabs ---------- */
function renderTabs(){
  $("tabs").innerHTML="";
  for(const tab of state.tabs){
    const el=document.createElement("div");
    el.className="tab"+(tab.id===state.active?" active":"");
    el.innerHTML=`<span>${esc(tab.name)}</span><span class="x" title="Close">✕</span>`;
    el.onclick=()=>{state.active=tab.id;save();renderTabs();renderEditor();};
    el.ondblclick=()=>{const n=prompt("Rename file",tab.name);if(n){tab.name=n;save();renderTabs();}};
    el.querySelector(".x").onclick=e=>{e.stopPropagation();closeTab(tab.id);};
    $("tabs").appendChild(el);
  }
}
function closeTab(id){
  if(state.tabs.length===1)return;
  state.tabs=state.tabs.filter(t=>t.id!==id);
  if(state.active===id)state.active=state.tabs[0].id;
  save();renderTabs();renderEditor();
}
function openTab(name,lang,code){
  const existing=state.tabs.find(t=>t.name===name);
  if(existing){state.active=existing.id;}
  else{const tab={id:state.nextId++,name,lang,code};state.tabs.push(tab);state.active=tab.id;}
  save();renderTabs();renderEditor();editor.focus();
}
$("newTab").onclick=()=>{
  const lang=$("langPicker").value;
  openTab(`untitled-${state.nextId}.${LANGS[lang].ext}`,lang,"");
};
const picker=$("langPicker");
for(const[key,l]of Object.entries(LANGS)){const o=document.createElement("option");o.value=key;o.textContent=l.label;picker.appendChild(o);}
picker.onchange=()=>{const tab=activeTab();tab.lang=picker.value;
  tab.name=tab.name.replace(/\.[^.]*$/,"")+"."+LANGS[tab.lang].ext;
  save();renderTabs();renderEditor();status(LANGS[tab.lang].run);};

/* ---------- drawer: examples + lessons ---------- */
for(const ex of DATA.examples){
  const b=document.createElement("button");b.className="ex";
  b.innerHTML=`<small>${LANGS[ex.lang].label}</small> ${esc(ex.name)}`;
  b.onclick=()=>{openTab(ex.name,ex.lang,ex.code);$("drawer").classList.remove("open");};
  $("examples").appendChild(b);
}
DATA.lessons.forEach((lesson,i)=>{
  const b=document.createElement("button");b.className="lesson";b.textContent=lesson.title;
  b.onclick=()=>{const body=$("lessonBody");body.style.display="block";
    body.textContent=lesson.title+"\n\n"+lesson.body;};
  $("lessons").appendChild(b);
});
$("menuBtn").onclick=()=>$("drawer").classList.toggle("open");
$("downloadBtn").onclick=()=>{
  const tab=activeTab();const blob=new Blob([tab.code],{type:"text/plain"});
  const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=tab.name;a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),2000);
};
$("openBtn").onclick=()=>$("fileInput").click();
$("fileInput").onchange=e=>{
  const f=e.target.files[0];if(!f)return;
  const ext=(f.name.split(".").pop()||"").toLowerCase();
  const lang=Object.keys(LANGS).find(k=>LANGS[k].ext===ext)||"xvn";
  f.text().then(code=>openTab(f.name,lang,code));
};
$("copyBtn").onclick=()=>navigator.clipboard.writeText(activeTab().code).then(()=>status("Copied ✓"));

/* ---------- console / preview ---------- */
const consoleEl=$("console");
function printLine(text,cls){const s=document.createElement("span");if(cls)s.className=cls;
  s.textContent=text+"\n";consoleEl.appendChild(s);consoleEl.scrollTop=consoleEl.scrollHeight;}
function status(s){$("status").textContent=s;}
$("clearBtn").onclick=()=>consoleEl.innerHTML="";
function showPane(which){
  consoleEl.style.display=which==="console"?"block":"none";
  $("preview").style.display=which==="preview"?"block":"none";
  $("consoleTab").classList.toggle("active",which==="console");
  $("previewTab").classList.toggle("active",which==="preview");
}
$("consoleTab").onclick=()=>showPane("console");
$("previewTab").onclick=()=>showPane("preview");

/* ---------- runners ---------- */
let pyodide=null,pyLoading=null;
async function runPython(code){
  if(!pyodide){
    if(!pyLoading){
      printLine("Loading Python (Pyodide, first run only)…","sys");
      pyLoading=new Promise((resolve,reject)=>{
        const s=document.createElement("script");
        s.src="https://cdn.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js";
        s.onload=resolve;s.onerror=()=>reject(new Error("could not load Pyodide — check internet"));
        document.head.appendChild(s);
      }).then(()=>loadPyodide({indexURL:"https://cdn.jsdelivr.net/pyodide/v0.26.4/full/"}));
    }
    pyodide=await pyLoading;
    pyodide.setStdout({batched:s=>printLine(s)});
    pyodide.setStderr({batched:s=>printLine(s,"err")});
  }
  pyodide.globals.set("__studio_input",promptText=>window.prompt(promptText||"")??"");
  await pyodide.runPythonAsync("import builtins\nbuiltins.input=lambda p='': __studio_input(str(p))\n");
  await pyodide.runPythonAsync(code);
}
function runJS(code){
  const logs=[];
  const fake={log:(...a)=>printLine(a.map(x=>typeof x==="object"?JSON.stringify(x):String(x)).join(" ")),
    error:(...a)=>printLine(a.join(" "),"err"),warn:(...a)=>printLine(a.join(" "))};
  const fn=new Function("console","prompt",'"use strict";return (async()=>{\n'+code+"\n})();");
  return fn(fake,p=>window.prompt(p||"")??"");
}
async function run(){
  formatBeforeRun();
  const tab=activeTab();save();
  printLine(`— ▶ ${tab.name} (${LANGS[tab.lang].label}) —`,"sys");
  status("Running…");
  try{
    if(tab.lang==="xvn"){
      const r=window.Xvn.runXvn(tab.code,{onPrint:s=>printLine(s),onInput:p=>window.prompt(p||"")??""});
      if(!r.ok)printLine("Error: "+r.error,"err");
    }else if(tab.lang==="javascript"){await runJS(tab.code);}
    else if(tab.lang==="typescript"&&window.StudioPlus){await runJS(window.StudioPlus.transpileTS(tab.code));}
    else if(tab.lang==="python"){await runPython(tab.code);}
    else if(tab.lang==="html"){$("preview").srcdoc=tab.code;showPane("preview");printLine("Preview updated ✓","sys");}
    else if(tab.lang==="css"){
      $("preview").srcdoc=`<!DOCTYPE html><html><head><style>${tab.code}</style></head><body><h1>Witness is the voice</h1><p>Sample page for your CSS.</p><button>Tap me</button></body></html>`;
      showPane("preview");printLine("Preview updated ✓","sys");
    }
    else if(tab.lang==="markdown"&&window.StudioFeatures){window.StudioFeatures.previewMarkdown(tab.code);printLine("Markdown preview updated ✓","sys");}
    else if(tab.lang==="json"){const v=JSON.parse(tab.code);printLine(JSON.stringify(v,null,2));printLine("Valid JSON ✓","sys");}
    else printLine(`${LANGS[tab.lang].label} has no browser runtime here — syntax highlighting only. Download the file and run it on a computer/Termux.`,"err");
    status("Done ✓ "+new Date().toLocaleTimeString());
  }catch(e){printLine("Error: "+(e&&e.message?e.message:e),"err");status("Error");}
  if(tab.lang!=="html"&&tab.lang!=="css"&&tab.lang!=="markdown")showPane("console");
}
$("runBtn").onclick=run;

renderTabs();renderEditor();
printLine("Xvn Studio ready. Pick an example (☰) or press ▶ Run. Ctrl+Enter runs.","sys");
if("serviceWorker"in navigator)navigator.serviceWorker.register("sw.js").catch(()=>{});

window.Studio={get state(){return state;},activeTab,openTab,run,formatCurrent,autoFormatNow,printLine,status,save,renderTabs,renderEditor,showPane,editor,insertText,highlight,LANGS,DATA};
