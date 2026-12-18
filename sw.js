// Rede primeiro (pega atualizações); sem internet, usa a cópia salva.
// Não mexe no localStorage, onde ficam as marcações.
// A cada atualização publicada, suba o número do CACHE
const CACHE='treinos-v12';
const FILES=['./','index.html','estilo.css','dados.js','telas.js','painel.js','app.js','config.js','sync.js','manifest.webmanifest','apple-touch-icon.png','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('treinos-')&&n!==CACHE).map(n=>caches.delete(n)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
const r=e.request;
const u=new URL(r.url);
// Biblioteca do Firebase: guardada para o app abrir sem internet
if(r.method!=='GET'||(u.origin!==location.origin&&!u.href.startsWith('https://www.gstatic.com/firebasejs/')))return;
e.respondWith(fetch(r,{cache:'no-cache'}).then(res=>{
if(res.ok){const copy=res.clone();e.waitUntil(caches.open(CACHE).then(c=>c.put(r,copy)))}
return res}).catch(()=>caches.match(r,{ignoreSearch:true}).then(m=>m||caches.match('index.html'))))});