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
    data:{fet:d.fet||null,nom:d.nom||'',base:d.base||'',clau:d.clau||''},actions:d.fet?[{action:'fet',title:'Ja està feta'}]:[]}));
});
// «Ja està feta» es desa directament des d'aquí, sense dependre que l'app s'obri. Dins del cos xifrat de l'avís
// hi ha l'adreça on s'ha de desar. Si falla (sense connexió, per exemple), s'obre l'app perquè ho faci ella.
async function apunta({fet,nom,base,clau}){
  const a=new Date(),d=`${a.getFullYear()}-${String(a.getMonth()+1).padStart(2,'0')}-${String(a.getDate()).padStart(2,'0')}`;
  const r=await fetch(`${base}/f-${d}-${fet.slice(2)}?key=${encodeURIComponent(clau)}`,{method:'PATCH',headers:{'content-type':'application/json'},
    body:JSON.stringify({fields:{t:{stringValue:fet},d:{stringValue:d}}}),signal:AbortSignal.timeout(4000)});
  if(!r.ok)throw new Error('HTTP '+r.status);
  await self.registration.showNotification('Apuntada com a feta',{body:nom,icon:'icon-192.png',badge:'badge-96.png',tag:'tasques',silent:true,lang:'ca',data:{}});
}
async function obre(fet){
  const w=await self.clients.matchAll({type:'window',includeUncontrolled:true});
  const c=w.find(x=>x.url.startsWith(self.registration.scope));
  if(c){if(fet)c.postMessage({fet});try{await c.focus();return}catch(_){}}
  return self.clients.openWindow('./'+(fet?'?fet='+encodeURIComponent(fet):''));
}
self.addEventListener('notificationclick',e=>{
  e.notification.close();
  const d=e.notification.data||{},fet=e.action==='fet'?d.fet:null;
  e.waitUntil(fet&&d.base?apunta(d).catch(()=>obre(fet)):obre(fet));
});
