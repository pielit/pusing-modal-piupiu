const CACHE='pusing-modal-shell-v3';
const SHELL=['/','/app.js','/model.js','/manifest.json','/icon-192.png','/icon-512.png'];
async function shellResponse(p){const r=await fetch(p,{cache:'reload',credentials:'same-origin'});if(!r.ok||r.redirected||r.headers.get('x-pusing-shell')!=='3')throw new Error('Shell unavailable');return r}
self.addEventListener('install',e=>e.waitUntil((async()=>{const c=await caches.open(CACHE);for(const p of SHELL)await c.put(p,await shellResponse(p));await self.skipWaiting()})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('pusing-modal-shell-')&&k!==CACHE)await caches.delete(k);await self.clients.claim()})()));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==self.location.origin||!SHELL.includes(u.pathname))return;
 e.respondWith((async()=>{const c=await caches.open(CACHE);try{const r=await fetch(e.request);if(r.ok&&!r.redirected&&r.headers.get('x-pusing-shell')==='3')await c.put(u.pathname,r.clone());return r}catch(err){return (await c.match(u.pathname))||new Response('Buka app dengan internet dahulu.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}})}})());
});
