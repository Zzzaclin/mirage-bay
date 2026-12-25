// 打开过一次后离线可玩：网页先试网络（4 秒），不行就用上次的
const N='mb-page-98288934',A=['index.html','css/style.css','fonts/px.woff2','icon.png','app.webmanifest'];
addEventListener('install',e=>{skipWaiting();e.waitUntil(caches.open(N).then(c=>c.addAll(A)))});
addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('mb-page-')&&n!==N).map(n=>caches.delete(n)))).then(()=>clients.claim())));
addEventListener('fetch',e=>{const q=e.request;if(q.method!=='GET'||new URL(q.url).origin!==location.origin)return;
if(q.mode==='navigate'){e.respondWith((async()=>{const old=await caches.match(new URL('index.html',registration.scope).href);const net=fetch(q).then(r=>{if(!r.ok)throw Error(r.status);return r});if(!old)return net;return Promise.race([net,new Promise((_,no)=>setTimeout(no,4000))]).catch(()=>old)})());return}
e.respondWith(caches.match(q).then(r=>r||fetch(q)))});
