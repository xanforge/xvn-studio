const CACHE="xvn-studio-v7";
const ASSETS=["./","index.html","style.css","responsive.js","format.js","app.js","features.js","features2.js","plus.js","features3.js","pro.html","data.js","xvn.js","manifest.webmanifest","icon.svg"];
self.addEventListener("install",e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting())));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k))))));
self.addEventListener("fetch",e=>{
  if(e.request.method!=="GET")return;
  const url=new URL(e.request.url);
  const isPyodide=url.hostname==="cdn.jsdelivr.net"&&(url.pathname.includes("pyodide")||url.pathname.includes("sql.js"));
  e.respondWith(caches.match(e.request).then(hit=>hit||fetch(e.request).then(r=>{
    if(url.origin===location.origin||isPyodide){const copy=r.clone();
      caches.open(CACHE).then(c=>c.put(e.request,copy));}return r;})));
});
