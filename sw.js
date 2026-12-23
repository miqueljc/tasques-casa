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
    data:{fet:d.fet||null,ajt:d.ajt||'',p:d.p||'',nom:d.nom||'',base:d.base||'',clau:d.clau||''},
    actions:d.fet?[{action:'fet',title:'Ja està feta'},...(d.ajt&&d.base?[{action:'dema',title:'Demà'}]:[])]:[]}));
});
// Els botons de l'avís desen directament des d'aquí, sense dependre que l'app s'obri. Dins del cos xifrat de l'avís
// hi ha l'adreça on s'ha de desar. Si falla (sense connexió, per exemple), s'obre l'app perquè ho faci ella.
const dia=(mes=0)=>{const a=new Date();a.setDate(a.getDate()+mes);return `${a.getFullYear()}-${String(a.getMonth()+1).padStart(2,'0')}-${String(a.getDate()).padStart(2,'0')}`};
const desa=(url,camps)=>fetch(url,{method:'PATCH',headers:{'content-type':'application/json'},signal:AbortSignal.timeout(4000),
  body:JSON.stringify({fields:Object.fromEntries(Object.entries(camps).map(([k,v])=>[k,{stringValue:v}]))})});
const confirma=(title,body)=>self.registration.showNotification(title,{body,icon:'icon-192.png',badge:'badge-96.png',tag:'tasques',silent:true,lang:'ca',data:{}});
async function apunta({fet,p,nom,base,clau}){
  const d=dia(),k=encodeURIComponent(clau);
  // Només si encara no hi és: així no es canvia qui l'ha feta si algú altre ja l'havia apuntada.
  const r=await desa(`${base}/f-${d}-${fet.slice(2)}?key=${k}&currentDocument.exists=false`,{t:fet,d,...(p?{p}:{})});
  if(r.status===409)return confirma('Ja estava apuntada',nom);
  if(!r.ok)throw new Error('HTTP '+r.status);
  return confirma('Apuntada com a feta',nom);
}
async function ajorna({fet,ajt,nom,base,clau}){
  const r=await desa(`${base}/${fet}?key=${encodeURIComponent(clau)}&updateMask.fieldPaths=aj&updateMask.fieldPaths=ajt&currentDocument.exists=true`,{aj:dia(1),ajt});
  if(!r.ok)throw new Error('HTTP '+r.status);
  return confirma('Ajornada fins demà',nom);
}
async function obre(ordre){
  const w=await self.clients.matchAll({type:'window',includeUncontrolled:true});
  const c=w.find(x=>x.url.startsWith(self.registration.scope));
  if(c){if(ordre)c.postMessage(ordre);try{await c.focus();return}catch(_){}}
  return self.clients.openWindow('./'+(ordre?'?'+new URLSearchParams(ordre):''));
}
self.addEventListener('notificationclick',e=>{
  e.notification.close();
  const d=e.notification.data||{},a=d.fet&&(e.action==='fet'||e.action==='dema')?e.action:null;
  if(!a)return e.waitUntil(obre(null));
  e.waitUntil((d.base?(a==='fet'?apunta(d):ajorna(d)):Promise.reject()).catch(()=>obre({[a]:d.fet})));
});
