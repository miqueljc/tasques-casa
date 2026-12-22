// Obre l'app sense connexió (primer xarxa, si no, còpia guardada) i mostra les notificacions.
const C='tasques-casa-v1';
const OK=u=>u.href.startsWith(self.registration.scope)||u.host==='www.gstatic.com'||u.host.endsWith('fonts.googleapis.com')||u.host.endsWith('fonts.gstatic.com');
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||!OK(u))return;
  e.respondWith(caches.open(C).then(c=>fetch(e.request).then(r=>{if(r.ok||r.type==='opaque')c.put(e.request,r.clone());return r})
    .catch(()=>c.match(e.request,{ignoreSearch:u.origin===location.origin}).then(r=>r||(e.request.mode==='navigate'?c.match('./',{ignoreSearch:true}):undefined)).then(r=>r||Response.error()))));
});
self.addEventListener('push',e=>{
  let d={};try{d=e.data.json()}catch(_){}
  e.waitUntil(self.registration.showNotification(d.title||'Tasques de casa',{body:d.body||'',icon:'icon-192.png',badge:'badge-96.png',tag:'tasques',renotify:true,lang:'ca',
    data:{fet:d.fet||null},actions:d.fet?[{action:'fet',title:'Ja està feta'}]:[]}));
});
self.addEventListener('notificationclick',e=>{
  e.notification.close();
  const fet=e.action==='fet'?e.notification.data.fet:null;
  e.waitUntil(self.clients.matchAll({type:'window'}).then(async w=>{
    const c=w.find(x=>x.url.startsWith(self.registration.scope));
    if(c){await c.focus();if(fet)c.postMessage({fet});return}
    return self.clients.openWindow('./'+(fet?'?fet='+encodeURIComponent(fet):''));
  }));
});
