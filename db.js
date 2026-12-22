// Connecta l'app amb Firebase (Firestore). No cal tocar res d'aquest fitxer.
import { firebaseConfig } from './firebase-config.js';
import { initializeApp } from 'https://www.gstatic.com/firebasejs/12.12.0/firebase-app.js';
import { initializeFirestore, getFirestore, persistentLocalCache, persistentMultipleTabManager,
  doc, collection, setDoc, deleteDoc, onSnapshot } from 'https://www.gstatic.com/firebasejs/12.12.0/firebase-firestore.js';

// Fa servir el mateix projecte de Firebase que «Plats i compra», amb una clau de casa diferent.
// Clau de la casa: ve a l'enllaç (#casa=...) o es crea la primera vegada.
const fromHash = (location.hash.match(/casa=([A-Za-z0-9_-]{20,})/) || [])[1];
let key = fromHash;
try { key = key || localStorage.getItem('casa-tasques'); } catch (_) {}
const newKey = () => {
  const a = new Uint8Array(18); crypto.getRandomValues(a);
  return btoa(String.fromCharCode(...a)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const useKey = k => { try { localStorage.setItem('casa-tasques', k); } catch (_) {} location.hash = 'casa=' + k; location.reload(); };

// Cases que ja s'han obert en aquest mòbil: surten de la còpia de l'app i de la còpia local de Firebase.
async function casesConegudes() {
  const m = new Map(), posa = (k, n) => { if (!m.has(k)) m.set(k, new Set()); if (n) m.get(k).add(n); };
  try {
    for (const k of JSON.parse(localStorage.getItem('tasques-cases') || '[]')) posa(k);
    for (let i = 0; i < localStorage.length; i++) {
      const k = (localStorage.key(i).match(/^tasques-casa-v1:([A-Za-z0-9_-]{20,})$/) || [])[1];
      if (!k) continue;
      posa(k); JSON.parse(localStorage.getItem(localStorage.key(i))).forEach(x => { if (String(x.id).startsWith('t-')) posa(k, x.n); });
    }
  } catch (_) {}
  const req = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); r.onblocked = () => no(new Error('blocked')); });
  try {
    for (const { name } of await indexedDB.databases()) {
      if (!/tasques-casa/.test(name)) continue;
      const d = await req(indexedDB.open(name));
      try {
        for (const st of ['remoteDocumentsV14', 'mutations', 'targets']) {
          if (!d.objectStoreNames.contains(st)) continue;
          for (const r of await req(d.transaction(st).objectStore(st).getAll())) {
            const t = JSON.stringify(r);
            for (const x of t.matchAll(/cases(?:\/|",")([A-Za-z0-9_-]{20,})/g)) posa(x[1]);
            for (const x of [r.document, ...(r.mutations || []).map(y => y.update)]) {
              const p = x && String(x.name).match(/cases\/([A-Za-z0-9_-]{20,})\/app\/t-/), n = p && x.fields && x.fields.n;
              if (n) posa(p[1], n.stringValue);
            }
          }
        }
      } finally { d.close(); }
    }
  } catch (_) {}
  return [...m].map(([k, n]) => ({ k, n: [...n] })).sort((x, y) => y.n.length - x.n.length);
}

if (!key) {
  // Sense clau: no creem una casa nova sense preguntar (p. ex. l'app de la pantalla d'inici de l'iPhone).
  const box = document.createElement('div');
  box.id = 'casaBox';
  box.innerHTML = `<style>#casaBox{position:fixed;inset:0;z-index:20;background:var(--bg);display:grid;place-items:center;padding:24px;overflow:auto}
  #casaBox>div{max-width:420px;width:100%}#casaBox h2{font-size:22px;margin-bottom:8px}#casaBox p{color:var(--mute);margin:0 0 14px}
  #casaBox input{margin-bottom:8px}#casaBox .btn{width:100%;margin-bottom:8px}#casaBox .err{color:var(--t);font-size:13px;min-height:1.2em}</style>
  <div><h2>Benvingut a Tasques de casa</h2><p>Si algú de casa ja la fa servir, enganxa aquí l'enllaç que t'ha enviat. Només cal fer-ho una vegada.</p>
  <input id="casaIn" placeholder="https://…#casa=…" aria-label="Enllaç de casa"><div class="err" id="casaErr"></div>
  <button class="btn" id="casaOk">Entra</button>
  <p style="margin-top:18px">Si sou els primers, comenceu una casa nova:</p><button class="btn ghost" id="casaNew">Crea una casa nova</button></div>`;
  document.body.appendChild(box);
  box.querySelector('#casaOk').onclick = () => {
    const v = box.querySelector('#casaIn').value.trim();
    const m = v.match(/casa=([A-Za-z0-9_-]{20,})/) || v.match(/^([A-Za-z0-9_-]{20,})$/);
    if (m) useKey(m[1]); else box.querySelector('#casaErr').textContent = "Aquest enllaç no conté cap clau de casa.";
  };
  box.querySelector('#casaNew').onclick = () => useKey(newKey());
  casesConegudes().then(L => {
    if (!L.length) return;
    const d = document.createElement('div');
    d.innerHTML = '<p>Cases que ja has obert en aquest mòbil. Toca la teva per tornar-hi:</p>';
    for (const c of L) {
      const b = document.createElement('button'); b.className = 'btn'; b.style.cssText = 'height:auto;padding:10px 16px;text-align:left;margin-bottom:8px';
      b.textContent = c.n.length ? `${c.n.length} ${c.n.length === 1 ? 'tasca' : 'tasques'}: ${c.n.slice(0, 3).join(', ')}${c.n.length > 3 ? '…' : ''}` : `Casa sense tasques (acaba en ${c.k.slice(-4)})`;
      b.onclick = () => useKey(c.k); d.appendChild(b);
    }
    d.style.marginBottom = '18px';
    box.querySelector('h2').after(d);
  });
  throw new Error('sense clau');
}
try {
  localStorage.setItem('casa-tasques', key);
  const L = JSON.parse(localStorage.getItem('tasques-cases') || '[]');
  if (!L.includes(key)) localStorage.setItem('tasques-cases', JSON.stringify([...L, key]));
} catch (_) {}
if (!fromHash) history.replaceState(null, '', '#casa=' + key);
window.__casa = key;
// Si s'obre l'enllaç d'una altra casa amb l'app ja oberta, el navegador no recarrega sol: ho fem aquí.
addEventListener('hashchange', () => {
  const m = location.hash.match(/casa=([A-Za-z0-9_-]{20,})/);
  if (m && m[1] !== key) location.reload();
});

const CODES = { 'permission-denied': 'invalid_argument', 'unavailable': 'unavailable', 'resource-exhausted': 'resource_exhausted' };
const err = e => ({ code: CODES[e && e.code] || 'other', message: String((e && e.message) || e) });
const report = e => { if (window.__dbError) window.__dbError(err(e)); };

try {
  if (!firebaseConfig.projectId || /POSA/.test(firebaseConfig.apiKey)) throw new Error('config');
  const app = initializeApp(firebaseConfig, 'tasques-casa');
  let fs;
  try { fs = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) }); }
  catch (_) { fs = getFirestore(app); }
  const P = p => `cases/${key}/${p}`;
  const snapDoc = s => ({ id: s.id, exists: s.exists(), data: () => s.data(), metadata: s.metadata });
  window.__setDb({
    // Les escriptures queden guardades al mòbil i s'envien quan hi ha connexió.
    doc: p => {
      const r = doc(fs, P(p));
      return {
        set: d => { setDoc(r, d).catch(report); return Promise.resolve(); },
        delete: () => { deleteDoc(r).catch(report); return Promise.resolve(); },
        onSnapshot: (n, x) => onSnapshot(r, { includeMetadataChanges: true }, s => n(snapDoc(s)), e => x && x(err(e)))
      };
    },
    collection: p => ({
      onSnapshot: (n, x) => onSnapshot(collection(fs, P(p)), { includeMetadataChanges: true },
        s => n({ docs: s.docs.map(snapDoc), size: s.size, empty: s.empty, metadata: s.metadata }), e => x && x(err(e)))
    })
  });
} catch (e) {
  console.warn('Firebase no configurat:', e);
  window.__setDb(null);
}
