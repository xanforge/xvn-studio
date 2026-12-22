/* Xvn interpreter (browser/Node) — subset of reference Xvn v2.
   Supports: let/const, fn/closures, classes/extends/super, if/elif/else,
   while, for-in, break/continue, try/catch/throw, match, pipe, ternary,
   lists, maps, string interpolation, import math/string/random/json/time.
   Not supported: net/crypto/sqlite/thread/pentest stdlib, file IO, C/VM. */
(function (global) {
"use strict";
const KEYWORDS = new Set("let const fn return if else elif while for in class extends this self super try catch except throw import as true false null and or not break continue match".split(" "));
class XvnError extends Error { constructor(msg, line, col) { super(line ? `${msg} (line ${line}:${col||1})` : msg); this.line=line; this.col=col; } }
class ReturnSignal { constructor(v){this.value=v;} }
class BreakSignal {} class ContinueSignal {} class ThrowSignal { constructor(v){this.value=v;} }

function lex(src){
  const toks=[]; let i=0,line=1,col=1;
  const adv=()=>{const c=src[i++]; if(c==="\n"){line++;col=1;}else col++; return c;};
  while(i<src.length){
    const c=src[i];
    if(" \t\r\n".includes(c)){adv();continue;}
    if(c==="/"&&src[i+1]==="/"){while(i<src.length&&src[i]!=="\n")adv();continue;}
    if(c==="#"){while(i<src.length&&src[i]!=="\n")adv();continue;}
    if(c==="/"&&src[i+1]==="*"){adv();adv();while(i<src.length&&!(src[i]==="*"&&src[i+1]==="/"))adv();adv();adv();continue;}
    const sl=line,sc=col;
    if(/[0-9]/.test(c)){let s="";while(i<src.length&&/[0-9_]/.test(src[i]))s+=adv();
      if(src[i]==="."&&/[0-9]/.test(src[i+1]||"")){s+=adv();while(i<src.length&&/[0-9]/.test(src[i]))s+=adv();}
      if("eE".includes(src[i]||"")){s+=adv();if("+-".includes(src[i]||""))s+=adv();while(i<src.length&&/[0-9]/.test(src[i]))s+=adv();}
      toks.push({t:"num",v:parseFloat(s.replace(/_/g,"")),line:sl,col:sc});continue;}
    if(c==='"'||c==="'"){const q=adv();let s="";
      while(i<src.length&&src[i]!==q){if(src[i]==="\\"){adv();const e=adv();s+={n:"\n",t:"\t",r:"\r","\\":"\\",'"':'"',"'":"'",0:"\0"}[e]??e;}else s+=adv();}
      if(i>=src.length)throw new XvnError("unterminated string",sl,sc);adv();
      toks.push({t:"str",v:s,line:sl,col:sc});continue;}
    if(/[A-Za-z_]/.test(c)){let s="";while(i<src.length&&/[A-Za-z0-9_]/.test(src[i]))s+=adv();
      toks.push({t:KEYWORDS.has(s)?"kw":"id",v:s,line:sl,col:sc});continue;}
    const multi=["**","//","==","!=","<=",">=","&&","||","|>","=>","+=","-=","*=","/=","%=","->","++","--"];
    let m=multi.find(x=>src.startsWith(x,i));
    if(m){for(const _ of m)adv();toks.push({t:"sym",v:m,line:sl,col:sc});continue;}
    if("+-*/%<>=!(){}[],:;.?|".includes(c)){adv();toks.push({t:"sym",v:c,line:sl,col:sc});continue;}
    throw new XvnError(`unexpected character '${c}'`,sl,sc);
  }
  toks.push({t:"eof",v:"",line,col}); return toks;
}

class Parser{
  constructor(toks){this.toks=toks;this.i=0;}
  peek(){return this.toks[this.i];} prev(){return this.toks[this.i-1];}
  check(v){const t=this.peek();return t.v===v&&(t.t==="sym"||t.t==="kw");} advance(){return this.toks[this.i++];}
  match(v){if(this.check(v)){this.advance();return true;}return false;}
  expect(v){if(!this.match(v)){const t=this.peek();throw new XvnError(`expected '${v}', got '${t.v||"end of file"}'`,t.line,t.col);}}
  semi(){while(this.match(";")){}}
  parse(){const body=[];while(this.peek().t!=="eof"){this.semi();if(this.peek().t==="eof")break;body.push(this.statement());this.semi();}return{t:"program",body};}
  block(){this.expect("{");const body=[];while(!this.check("}")){this.semi();if(this.check("}"))break;body.push(this.statement());this.semi();}this.expect("}");return{t:"block",body};}
  statement(){
    const t=this.peek();
    if(t.v==="let"||t.v==="const"){this.advance();const name=this.advance();if(name.t!=="id")throw new XvnError("expected variable name",name.line,name.col);
      if(this.match(":"))this.typeAnnot();let init=null;if(this.match("="))init=this.expression();
      return{t:"decl",kind:t.v,name:name.v,init,line:t.line};}
    if(t.v==="fn"&&this.toks[this.i+1]&&this.toks[this.i+1].t==="id"){this.advance();const name=this.advance().v;const fn=this.fnRest();return{t:"decl",kind:"let",name,init:fn,line:t.line};}
    if(t.v==="class"){this.advance();const name=this.advance().v;let sup=null;if(this.match("extends"))sup=this.advance().v;
      this.expect("{");const methods=[];while(!this.check("}")){this.semi();if(this.check("}"))break;const mn=this.advance().v;methods.push({name:mn,fn:this.fnRest()});this.semi();}
      this.expect("}");return{t:"class",name,sup,methods,line:t.line};}
    if(t.v==="if")return this.ifStmt();
    if(t.v==="while"){this.advance();this.expect("(");const cond=this.expression();this.expect(")");return{t:"while",cond,body:this.blockOrStmt()};}
    if(t.v==="for"){this.advance();const name=this.advance().v;this.expect("in");const iter=this.expression();return{t:"for",name,iter,body:this.blockOrStmt()};}
    if(t.v==="return"){this.advance();let v=null;if(!this.check(";")&&!this.check("}")&&this.peek().t!=="eof")v=this.expression();return{t:"return",v};}
    if(t.v==="break"){this.advance();return{t:"break"};}
    if(t.v==="continue"){this.advance();return{t:"continue"};}
    if(t.v==="throw"){this.advance();return{t:"throw",v:this.expression()};}
    if(t.v==="try"){this.advance();const body=this.block();let catchName=null,catchBody=null;
      if(this.match("catch")||this.match("except")){if(this.match("(")){catchName=this.advance().v;this.expect(")");}catchBody=this.block();}
      return{t:"try",body,catchName,catchBody};}
    if(t.v==="import"){this.advance();const name=this.advance().v;let alias=name;if(this.match("as"))alias=this.advance().v;return{t:"import",name,alias};}
    if(t.v==="{")return this.block();
    return{t:"expr",v:this.expression()};
  }
  ifStmt(fromElif){if(!fromElif)this.expect("if");this.expect("(");const cond=this.expression();this.expect(")");const then=this.blockOrStmt();
    let els=null;if(this.match("elif"))els=this.ifStmt(true);else if(this.match("else"))els=this.blockOrStmt();
    return{t:"if",cond,then,els};}
  blockOrStmt(){return this.check("{")?this.block():this.statement();}
  typeAnnot(){ // consume type name(s): int, list[int], map, fn(...) -> int handled by caller for fn
    this.advance();if(this.match("[")){while(!this.check("]")&&this.peek().t!=="eof")this.advance();this.expect("]");}}
  fnRest(){this.expect("(");const params=[];
    if(!this.check(")")){do{params.push(this.advance().v);if(this.match(":"))this.typeAnnot();}while(this.match(","));}
    this.expect(")");if(this.match("->"))this.typeAnnot();const body=this.block();return{t:"fn",params,body};}
  expression(){return this.assign();}
  assign(){const left=this.ternary();
    const ops=["=","+=","-=","*=","/=","%="];
    if(this.peek().t==="sym"&&ops.includes(this.peek().v)){const op=this.advance().v;const value=this.assign();return{t:"assign",op,target:left,value};}
    if(this.check("++")||this.check("--")){const op=this.advance().v;return{t:"assign",op:op==="++"?"+=":"-=",target:left,value:{t:"num",v:1}};}
    return left;}
  ternary(){let e=this.pipe();if(this.match("?")){const a=this.expression();this.expect(":");const b=this.ternary();e={t:"ternary",cond:e,a,b};}return e;}
  pipe(){let e=this.or();while(this.match("|>")){const rhs=this.or();e={t:"pipe",value:e,fn:rhs};}return e;}
  or(){let e=this.and();while(this.check("or")||this.check("||")){this.advance();e={t:"logic",op:"or",l:e,r:this.and()};}return e;}
  and(){let e=this.equality();while(this.check("and")||this.check("&&")){this.advance();e={t:"logic",op:"and",l:e,r:this.equality()};}return e;}
  equality(){let e=this.comparison();while(this.check("==")||this.check("!=")){const op=this.advance().v;e={t:"binary",op,l:e,r:this.comparison()};}return e;}
  comparison(){let e=this.term();while(this.peek().t==="sym"&&["<",">","<=",">="].includes(this.peek().v)){const op=this.advance().v;e={t:"binary",op,l:e,r:this.term()};}return e;}
  term(){let e=this.factor();while(this.check("+")||this.check("-")){const op=this.advance().v;e={t:"binary",op,l:e,r:this.factor()};}return e;}
  factor(){let e=this.power();while(this.peek().t==="sym"&&["*","/","//","%"].includes(this.peek().v)){const op=this.advance().v;e={t:"binary",op,l:e,r:this.power()};}return e;}
  power(){let e=this.unary();if(this.match("**"))e={t:"binary",op:"**",l:e,r:this.power()};return e;}
  unary(){if(this.check("-")||this.check("!")||this.check("not")){const op=this.advance().v;return{t:"unary",op,v:this.unary()};}return this.postfix();}
  postfix(){let e=this.primary();
    while(true){
      if(this.match("(")){const args=[];if(!this.check(")")){do args.push(this.expression());while(this.match(","));}this.expect(")");e={t:"call",fn:e,args};}
      else if(this.match("[")){const idx=this.expression();this.expect("]");e={t:"index",obj:e,idx};}
      else if(this.match(".")){const name=this.advance().v;e={t:"member",obj:e,name};}
      else break;}
    return e;}
  primary(){const t=this.advance();
    if(t.t==="num")return{t:"num",v:t.v};
    if(t.t==="str")return{t:"str",parts:interpParts(t.v,t)};
    if(t.v==="true")return{t:"bool",v:true};if(t.v==="false")return{t:"bool",v:false};if(t.v==="null")return{t:"null"};
    if(t.v==="this"||t.v==="self")return{t:"this"};
    if(t.v==="super")return{t:"super"};
    if(t.v==="fn")return this.fnRest();
    if(t.v==="match"){const subj=this.expression();this.expect("{");const arms=[];
      while(!this.check("}")){const p=this.advance();let pat;
        if(p.t==="num")pat={kind:"lit",v:p.v};else if(p.t==="str")pat={kind:"lit",v:p.v};
        else if(p.v==="true")pat={kind:"lit",v:true};else if(p.v==="false")pat={kind:"lit",v:false};
        else if(p.v==="null")pat={kind:"lit",v:null};else pat={kind:"bind",name:p.v};
        this.expect("=>");arms.push({pat,body:this.expression()});this.match(",");this.semi();}
      this.expect("}");return{t:"match",subj,arms};}
    if(t.t==="id")return{t:"var",name:t.v,line:t.line,col:t.col};
    if(t.v==="("){const e=this.expression();this.expect(")");return e;}
    if(t.v==="["){const items=[];if(!this.check("]")){do items.push(this.expression());while(this.match(","));}this.expect("]");return{t:"list",items};}
    if(t.v==="{"){const entries=[];if(!this.check("}")){do{const k=this.advance();this.expect(":");entries.push({key:String(k.v),value:this.expression()});}while(this.match(","));}this.expect("}");return{t:"map",entries};}
    throw new XvnError(`unexpected '${t.v||"end of file"}'`,t.line,t.col);}
}
function interpParts(s,tok){const parts=[];let buf="",i=0;
  while(i<s.length){if(s[i]==="{"&&s[i+1]!=="{"){let depth=1,j=i+1;while(j<s.length&&depth){if(s[j]==="{")depth++;if(s[j]==="}")depth--;j++;}
      if(depth)throw new XvnError("unterminated interpolation",tok.line,tok.col);
      if(buf)parts.push({text:buf});buf="";
      const inner=s.slice(i+1,j-1);const p=new Parser(lex(inner));parts.push({expr:p.expression()});i=j;}
    else if(s[i]==="{"&&s[i+1]==="{"){buf+="{";i+=2;}
    else if(s[i]==="}"&&s[i+1]==="}"){buf+="}";i+=2;}
    else buf+=s[i++];}
  if(buf||!parts.length)parts.push({text:buf});return parts;}

class Env{constructor(parent){this.vars=new Map();this.parent=parent||null;}
  define(n,v,isConst){this.vars.set(n,{v,c:!!isConst});}
  lookup(n){let e=this;while(e){if(e.vars.has(n))return e.vars.get(n);e=e.parent;}return null;}
  get(n,node){const s=this.lookup(n);if(!s)throw new XvnError(`undefined variable '${n}'`,node&&node.line,node&&node.col);return s.v;}
  set(n,v){let e=this;while(e){if(e.vars.has(n)){const s=e.vars.get(n);if(s.c)throw new XvnError(`cannot reassign const '${n}'`);s.v=v;return v;}e=e.parent;}throw new XvnError(`undefined variable '${n}'`);}}

const truthy=v=>!(v===null||v===undefined||v===false||v===0||v==="");
function typeName(v){if(v===null||v===undefined)return"null";if(Array.isArray(v))return"list";if(v&&v.__instance)return v.klass.name;if(v&&v.__class)return"class";if(v&&v.__fn)return"fn";if(typeof v==="object")return"map";return typeof v==="number"?(Number.isInteger(v)?"int":"float"):typeof v==="boolean"?"bool":typeof v;}
function stringify(v){if(v===null||v===undefined)return"null";if(v===true)return"true";if(v===false)return"false";
  if(Array.isArray(v))return"["+v.map(x=>typeof x==="string"?JSON.stringify(x):stringify(x)).join(", ")+"]";
  if(v&&v.__instance)return`<${v.klass.name} instance>`;if(v&&v.__class)return`<class ${v.name}>`;if(v&&v.__fn)return"<fn>";
  if(typeof v==="object")return"{"+Object.entries(v).map(([k,x])=>`${k}: ${typeof x==="string"?JSON.stringify(x):stringify(x)}`).join(", ")+"}";
  return String(v);}
function deepEq(a,b){if(a===b)return true;if(Array.isArray(a)&&Array.isArray(b))return a.length===b.length&&a.every((x,i)=>deepEq(x,b[i]));
  if(a&&b&&typeof a==="object"&&typeof b==="object"&&!a.__instance&&!b.__instance){const ka=Object.keys(a),kb=Object.keys(b);return ka.length===kb.length&&ka.every(k=>deepEq(a[k],b[k]));}return false;}

class Interpreter{
  constructor(opts={}){this.out=opts.onPrint||(()=>{});this.inputFn=opts.onInput||null;this.steps=0;this.maxSteps=opts.maxSteps||2000000;this.depth=0;
    this.globals=new Env();this.installBuiltins();}
  tick(){if(++this.steps>this.maxSteps)throw new XvnError("step limit exceeded (possible infinite loop)");}
  builtin(name,fn){this.globals.define(name,{__fn:true,builtin:fn,name},true);}
  installBuiltins(){
    const B=(n,f)=>this.builtin(n,f);
    B("print",(...a)=>{this.out(a.map(stringify).join(" "));return null;});
    B("len",v=>{if(typeof v==="string"||Array.isArray(v))return v.length;if(v&&typeof v==="object")return Object.keys(v).length;throw new XvnError("len() needs string/list/map");});
    B("type",v=>typeName(v));B("str",v=>stringify(v));
    B("int",v=>{const n=parseInt(v,10);if(isNaN(n))throw new XvnError(`cannot convert ${stringify(v)} to int`);return n;});
    B("float",v=>{const n=parseFloat(v);if(isNaN(n))throw new XvnError(`cannot convert ${stringify(v)} to float`);return n;});
    B("bool",v=>truthy(v));
    B("range",(...a)=>{let s=0,e,step=1;if(a.length===1)e=a[0];else{s=a[0];e=a[1];step=a[2]||1;}const r=[];for(let i=s;step>0?i<e:i>e;i+=step)r.push(i);return r;});
    B("enumerate",v=>v.map((x,i)=>[i,x]));
    B("abs",Math.abs);B("min",(...a)=>Math.min(...(Array.isArray(a[0])?a[0]:a)));B("max",(...a)=>Math.max(...(Array.isArray(a[0])?a[0]:a)));
    B("sum",v=>v.reduce((a,b)=>a+b,0));B("sorted",v=>[...v].sort((a,b)=>a<b?-1:a>b?1:0));B("reversed",v=>[...v].reverse());
    B("map",(v,f)=>v.map(x=>this.call(f,[x])));B("filter",(v,f)=>v.filter(x=>truthy(this.call(f,[x]))));
    B("assert",(c,m)=>{if(!truthy(c))throw new ThrowSignal(this.makeError(m||"assertion failed"));return null;});
    B("input",prompt=>{if(!this.inputFn)throw new XvnError("input() not available here");return this.inputFn(prompt||"");});
    B("keys",v=>Object.keys(v));B("values",v=>Object.values(v));
    const errClass={__class:true,name:"Error",sup:null,methods:new Map([["init",{__fn:true,builtin:function(msg){this.fields.message=msg||"error";return null;}}]]),env:this.globals};
    this.globals.define("Error",errClass,true);
  }
  makeError(msg){const cls=this.globals.get("Error");const inst={__instance:true,klass:cls,fields:{message:String(msg)}};return inst;}
  module(name){
    const wrap=o=>{const m={};for(const[k,v]of Object.entries(o))m[k]=typeof v==="function"?{__fn:true,builtin:v,name:k}:v;return m;};
    if(name==="math")return wrap({pi:Math.PI,e:Math.E,sqrt:Math.sqrt,abs:Math.abs,floor:Math.floor,ceil:Math.ceil,round:Math.round,pow:Math.pow,sin:Math.sin,cos:Math.cos,tan:Math.tan,log:Math.log,min:(...a)=>Math.min(...a),max:(...a)=>Math.max(...a)});
    if(name==="string")return wrap({upper:s=>String(s).toUpperCase(),lower:s=>String(s).toLowerCase(),trim:s=>String(s).trim(),split:(s,d)=>String(s).split(d??" "),join:(v,d)=>v.join(d??""),replace:(s,a,b)=>String(s).split(a).join(b),contains:(s,x)=>String(s).includes(x)});
    if(name==="random")return wrap({random:()=>Math.random(),randint:(a,b)=>a+Math.floor(Math.random()*(b-a+1)),choice:v=>v[Math.floor(Math.random()*v.length)],shuffle:v=>[...v].sort(()=>Math.random()-0.5)});
    if(name==="json")return wrap({parse:s=>JSON.parse(s),stringify:v=>JSON.stringify(v)});
    if(name==="time")return wrap({now:()=>Date.now()/1000});
    throw new XvnError(`module '${name}' not available in Xvn Studio browser subset (available: math, string, random, json, time)`);
  }
  run(src){const ast=new Parser(lex(src)).parse();this.execBlock(ast.body,this.globals);return null;}
  execBlock(body,env){let r=null;for(const s of body)r=this.exec(s,env);return r;}
  exec(node,env){this.tick();
    switch(node.t){
      case "block":return this.execBlock(node.body,new Env(env));
      case "decl":{const v=node.init?this.eval(node.init,env):null;env.define(node.name,v,node.kind==="const");return v;}
      case "class":{const sup=node.sup?env.get(node.sup):null;const methods=new Map();
        for(const m of node.methods)methods.set(m.name,{__fn:true,params:m.fn.params,body:m.fn.body,env,name:m.name});
        const cls={__class:true,name:node.name,sup,methods,env};env.define(node.name,cls);return cls;}
      case "if":return truthy(this.eval(node.cond,env))?this.exec(node.then,env):(node.els?this.exec(node.els,env):null);
      case "while":{let r=null;while(truthy(this.eval(node.cond,env))){this.tick();try{r=this.exec(node.body,env);}catch(e){if(e instanceof BreakSignal)break;if(e instanceof ContinueSignal)continue;throw e;}}return r;}
      case "for":{const iter=this.eval(node.iter,env);let items;
        if(Array.isArray(iter))items=iter;else if(typeof iter==="string")items=[...iter];
        else if(iter&&typeof iter==="object")items=Object.keys(iter);else throw new XvnError("for-in needs list/string/map");
        let r=null;for(const item of items){this.tick();const e2=new Env(env);e2.define(node.name,item);
          try{r=this.exec(node.body.t==="block"?{t:"block",body:node.body.body}:node.body,e2);}catch(e){if(e instanceof BreakSignal)break;if(e instanceof ContinueSignal)continue;throw e;}}return r;}
      case "return":throw new ReturnSignal(node.v?this.eval(node.v,env):null);
      case "break":throw new BreakSignal();case "continue":throw new ContinueSignal();
      case "throw":throw new ThrowSignal(this.eval(node.v,env));
      case "try":try{return this.exec(node.body,env);}catch(e){
        if(e instanceof ReturnSignal||e instanceof BreakSignal||e instanceof ContinueSignal)throw e;
        if(!node.catchBody)throw e;const e2=new Env(env);
        const val=e instanceof ThrowSignal?e.value:this.makeError(e.message);
        if(node.catchName)e2.define(node.catchName,val);return this.execBlock(node.catchBody.body,e2);}
      case "import":env.define(node.alias,this.module(node.name));return null;
      case "expr":return this.eval(node.v,env);
    }throw new XvnError("unknown statement "+node.t);}
  findMethod(cls,name){let c=cls;while(c){if(c.methods.has(name))return{fn:c.methods.get(name),owner:c};c=c.sup;}return null;}
  call(fn,args,thisArg,superCls){
    if(!fn||typeof fn!=="object")throw new XvnError(`'${stringify(fn)}' is not callable`);
    if(fn.__class){const inst={__instance:true,klass:fn,fields:{}};const init=this.findMethod(fn,"init");
      if(init)this.call(init.fn,args,inst,init.owner.sup);return inst;}
    if(!fn.__fn)throw new XvnError(`'${stringify(fn)}' is not callable`);
    if(fn.builtin)return fn.builtin.apply(thisArg,args);
    if(++this.depth>400){this.depth--;throw new XvnError("recursion depth exceeded");}
    try{const env=new Env(fn.env);fn.params.forEach((p,i)=>env.define(p,i<args.length?args[i]:null));
      if(thisArg!==undefined){env.define("this",thisArg);env.define("self",thisArg);}
      if(superCls!==undefined)env.define("__super__",superCls);
      try{this.execBlock(fn.body.body,env);return null;}catch(e){if(e instanceof ReturnSignal)return e.value;throw e;}
    }finally{this.depth--;}}
  member(obj,name){
    if(obj===null||obj===undefined)throw new XvnError(`cannot read '${name}' of null`);
    if(obj.__instance){if(name in obj.fields)return obj.fields[name];
      const m=this.findMethod(obj.klass,name);if(m)return{__fn:true,builtin:(...a)=>this.call(m.fn,a,obj,m.owner.sup)};
      throw new XvnError(`'${obj.klass.name}' has no field/method '${name}'`);}
    if(typeof obj==="string"){const s=obj;const methods={length:s.length,upper:()=>s.toUpperCase(),lower:()=>s.toLowerCase(),trim:()=>s.trim(),
      split:d=>s.split(d??" "),replace:(a,b)=>s.split(a).join(b),contains:x=>s.includes(x),starts_with:x=>s.startsWith(x),ends_with:x=>s.endsWith(x),
      slice:(a,b)=>s.slice(a,b),index_of:x=>s.indexOf(x)};
      if(name in methods)return typeof methods[name]==="function"?{__fn:true,builtin:methods[name]}:methods[name];}
    if(Array.isArray(obj)){const a=obj;const methods={length:a.length,push:x=>{a.push(x);return a.length;},pop:()=>a.pop()??null,
      join:d=>a.map(stringify).join(d??""),contains:x=>a.some(y=>deepEq(x,y)),index_of:x=>a.findIndex(y=>deepEq(x,y)),
      map:f=>a.map(x=>this.call(f,[x])),filter:f=>a.filter(x=>truthy(this.call(f,[x]))),
      reduce:(f,init)=>a.reduce((acc,x)=>this.call(f,[acc,x]),init),slice:(x,y)=>a.slice(x,y),reverse:()=>[...a].reverse(),sort:()=>[...a].sort((x,y)=>x<y?-1:x>y?1:0)};
      if(name in methods)return typeof methods[name]==="function"?{__fn:true,builtin:methods[name]}:methods[name];}
    if(typeof obj==="object"){if(name in obj)return obj[name];
      if(name==="keys")return{__fn:true,builtin:()=>Object.keys(obj)};
      if(name==="values")return{__fn:true,builtin:()=>Object.values(obj)};
      if(name==="get")return{__fn:true,builtin:(k,d)=>k in obj?obj[k]:(d??null)};}
    throw new XvnError(`no member '${name}' on ${typeName(obj)}`);}
  eval(node,env){this.tick();
    switch(node.t){
      case "num":return node.v;case "bool":return node.v;case "null":return null;
      case "str":return node.parts.map(p=>p.text!==undefined?p.text:stringify(this.eval(p.expr,env))).join("");
      case "var":return env.get(node.name,node);
      case "this":return env.get("this");
      case "super":{const self=env.get("this");const sup=env.lookup("__super__")?env.get("__super__"):null;
        return{__superOf:self,cls:sup};}
      case "list":return node.items.map(x=>this.eval(x,env));
      case "map":{const m={};for(const e of node.entries)m[e.key]=this.eval(e.value,env);return m;}
      case "fn":return{__fn:true,params:node.params,body:node.body,env};
      case "unary":{const v=this.eval(node.v,env);if(node.op==="-")return -v;return !truthy(v);}
      case "logic":{const l=this.eval(node.l,env);if(node.op==="and")return truthy(l)?this.eval(node.r,env):l;return truthy(l)?l:this.eval(node.r,env);}
      case "ternary":return truthy(this.eval(node.cond,env))?this.eval(node.a,env):this.eval(node.b,env);
      case "binary":return this.binary(node,env);
      case "index":{const o=this.eval(node.obj,env);let idx=this.eval(node.idx,env);
        if(Array.isArray(o)||typeof o==="string"){if(idx<0)idx+=o.length;return idx>=0&&idx<o.length?o[idx]:null;}
        if(o&&typeof o==="object")return idx in o?o[idx]:null;throw new XvnError(`cannot index ${typeName(o)}`);}
      case "member":{const o=this.eval(node.obj,env);
        if(o&&o.__superOf){const m=o.cls?this.findMethod(o.cls,node.name):null;if(!m)throw new XvnError(`super has no method '${node.name}'`);
          return{__fn:true,builtin:(...a)=>this.call(m.fn,a,o.__superOf,m.owner.sup)};}
        return this.member(o,node.name);}
      case "call":{const fn=this.eval(node.fn,env);const args=node.args.map(a=>this.eval(a,env));return this.call(fn,args);}
      case "pipe":{const v=this.eval(node.value,env);
        if(node.fn.t==="call"){const fn=this.eval(node.fn.fn,env);const args=node.fn.args.map(a=>this.eval(a,env));return this.call(fn,[v,...args]);}
        return this.call(this.eval(node.fn,env),[v]);}
      case "match":{const subj=this.eval(node.subj,env);
        for(const arm of node.arms){if(arm.pat.kind==="lit"){if(deepEq(subj,arm.pat.v))return this.eval(arm.body,env);}
          else{const e2=new Env(env);if(arm.pat.name!=="_")e2.define(arm.pat.name,subj);return this.eval(arm.body,e2);}}
        throw new XvnError("match: no arm matched");}
      case "assign":return this.assign(node,env);
    }throw new XvnError("unknown expression "+node.t);}
  binary(node,env){const l=this.eval(node.l,env),r=this.eval(node.r,env);
    switch(node.op){
      case "==":return deepEq(l,r);case "!=":return !deepEq(l,r);
      case "<":return l<r;case ">":return l>r;case "<=":return l<=r;case ">=":return l>=r;
      case "+":if(typeof l==="string"||typeof r==="string")return stringify(l)+stringify(r);
        if(Array.isArray(l)&&Array.isArray(r))return[...l,...r];return l+r;
      case "-":return l-r;case "*":if(typeof l==="string"&&typeof r==="number")return l.repeat(r);return l*r;
      case "/":if(r===0)throw new XvnError("division by zero");return l/r;
      case "//":if(r===0)throw new XvnError("division by zero");return Math.floor(l/r);
      case "%":if(r===0)throw new XvnError("division by zero");return l%r;
      case "**":return Math.pow(l,r);}
    throw new XvnError("unknown operator "+node.op);}
  assign(node,env){let value=this.eval(node.value,env);const target=node.target;
    const apply=cur=>{if(node.op==="=")return value;
      switch(node.op.slice(0,-1)){case "+":return (typeof cur==="string"||typeof value==="string")?stringify(cur)+stringify(value):cur+value;
        case "-":return cur-value;case "*":return cur*value;case "/":return cur/value;case "%":return cur%value;}
      return value;};
    if(target.t==="var"){const cur=node.op==="="?null:env.get(target.name,target);const v=apply(cur);env.set(target.name,v);return v;}
    if(target.t==="index"){const o=this.eval(target.obj,env);let idx=this.eval(target.idx,env);
      if(Array.isArray(o)){if(idx<0)idx+=o.length;o[idx]=apply(o[idx]);return o[idx];}
      o[idx]=apply(o[idx]);return o[idx];}
    if(target.t==="member"){const o=this.eval(target.obj,env);
      if(o&&o.__instance){o.fields[target.name]=apply(o.fields[target.name]);return o.fields[target.name];}
      o[target.name]=apply(o[target.name]);return o[target.name];}
    throw new XvnError("invalid assignment target");}
}
function runXvn(src,opts={}){const lines=[];const interp=new Interpreter({onPrint:s=>{lines.push(s);if(opts.onPrint)opts.onPrint(s);},onInput:opts.onInput});
  try{interp.run(src);return{ok:true,output:lines};}catch(e){
    const msg=e instanceof ThrowSignal?("uncaught throw: "+stringify(e.value&&e.value.fields?e.value.fields.message:e.value)):e.message;
    return{ok:false,output:lines,error:msg};}}
const api={runXvn,Interpreter,Parser,lex,XvnError,stringify};
if(typeof module!=="undefined"&&module.exports)module.exports=api;
global.Xvn=api;
})(typeof window!=="undefined"?window:globalThis);
