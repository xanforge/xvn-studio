import { createRequire } from "module";
import assert from "assert";
import fs from "fs";
const require = createRequire(import.meta.url);
const { runXvn } = require("../xvn.js");
let passed = 0;
function check(name, src, expected) {
  const r = runXvn(src);
  assert(r.ok, `${name}: ${r.error}`);
  assert.deepStrictEqual(r.output, expected, `${name}: ${JSON.stringify(r.output)}`);
  passed++; console.log("ok -", name);
}
function checkErr(name, src, match) {
  const r = runXvn(src);
  assert(!r.ok && r.error.includes(match), `${name}: ${r.error}`);
  passed++; console.log("ok -", name);
}
check("hello interpolation", 'let name="Xvn"; print("hi {name} {40+2}");', ["hi Xvn 42"]);
check("arithmetic", "print(2+3*4); print(int(10/3)); print(2**10); print(10%3);", ["14","3","1024","1"]);
check("const + compound", "const RR=8; let n=1; n+=4; print(RR+n);", ["13"]);
checkErr("const reassign", "const x=1; x=2;", "const");
check("if elif else", 'let rr=6; if(rr>=8){print("take");} elif(rr>=5){print("watch");} else {print("skip");}', ["watch"]);
check("while break continue", "let i=0; while(true){ i+=1; if(i==2){continue;} if(i>3){break;} print(i); }", ["1","3"]);
check("for range", "for i in range(1,4){print(i);}", ["1","2","3"]);
check("fib recursion", "fn fib(n){ if(n<2){return n;} return fib(n-1)+fib(n-2);} print(fib(10));", ["55"]);
check("closure counter", "let counter=fn(s){let n=s; return fn(){n+=1; return n;};}; let next=counter(10); print(next()); print(next());", ["11","12"]);
check("classes super", 'class A{init(n){this.name=n;} speak(){return this.name+" sound";}} class D extends A{speak(){return super.speak()+" woof";}} print(D("Rex").speak());', ["Rex sound woof"]);
check("lists maps methods", 'let xs=[3,1,2]; xs.push(4); print(xs.sort()); print(xs.join("-")); let m={pair:"XAUUSD",rr:12}; print(m.pair); print(m.rr);', ["[1, 2, 3, 4]","3-1-2-4","XAUUSD","12"]);
check("string methods", 'print(" hello ".trim().upper()); print("a,b".split(","));', ["HELLO",'[\"a\", \"b\"]']);
check("match pipe ternary", 'let label=match 100 {100=>"perfect", n=>"scored {n}"}; print(label); print([1,2,3] |> map(fn(x){return x*2;})); print(1<2 ? "yes" : "no");', ["perfect","[2, 4, 6]","yes"]);
check("try catch throw", 'try { throw Error("no storyline"); } catch(e) { print(e.message); }', ["no storyline"]);
check("import math", "import math; print(math.sqrt(144)); print(math.floor(3.9));", ["12","3"]);
checkErr("import unavailable honest", "import net;", "not available");
checkErr("undefined var", "print(nope);", "undefined variable");
checkErr("div zero", "print(1/0);", "division by zero");
check("logic short circuit", "print(false and nope); print(true or nope);", ["false","true"]);
check("type len enumerate", 'print(type([1])); print(len("abcd")); for p in enumerate(["a","b"]){print("{p[0]}:{p[1]}");}', ["list","4","0:a","1:b"]);
// reference examples parity
for (const f of ["hello","fib","fizzbuzz","classes","todo"]) {
  const p = new URL(`../../xvn-lang/examples/${f}.xvn`, import.meta.url);
  if (fs.existsSync(p)) { const r = runXvn(fs.readFileSync(p,"utf8"));
    assert(r.ok, f+": "+r.error); passed++; console.log("ok - example", f); }
}
console.log(`\n${passed} tests passed`);
