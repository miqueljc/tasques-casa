// Servidor d'avisos: el GitHub Action l'executa cada 30 minuts.
// A l'hora triada per la casa, mira què toca o què va tard i envia les notificacions.
// Els registres d'un repositori públic els pot llegir tothom: aquí no s'escriu mai cap clau ni cap nom de tasca.
const L = require('../logica.js');
const fs = require('fs'), path = require('path');
const cfg = fs.readFileSync(path.join(__dirname, '../firebase-config.js'), 'utf8');
const val = k => (cfg.match(new RegExp(k + ':\\s*"([^"]+)"')) || [])[1];
const BASE = `https://firestore.googleapis.com/v1/projects/${val('projectId')}/databases/(default)/documents/cases/`;
const H = { 'content-type': 'application/json', ...(process.env.WEB ? { referer: process.env.WEB } : {}) };

const surt = v => 'integerValue' in v ? +v.integerValue : 'doubleValue' in v ? v.doubleValue : 'booleanValue' in v ? v.booleanValue : 'stringValue' in v ? v.stringValue : null;
const entra = v => typeof v === 'number' ? { integerValue: String(v) } : { stringValue: String(v) };
const doc = d => ({ ...Object.fromEntries(Object.entries(d.fields || {}).map(([k, v]) => [k, surt(v)])), id: d.name.split('/').pop() });
async function api(casa, ruta, opt = {}) {
  const u = `${BASE}${casa}/app${ruta}${ruta.includes('?') ? '&' : '?'}key=${val('apiKey')}`;
  const r = await fetch(u, { ...opt, headers: H });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`Firestore ha respost ${r.status}`);
  return r.json();
}
async function tots(casa) {
  const out = []; let p = '';
  do { const r = await api(casa, `?pageSize=300${p ? '&pageToken=' + encodeURIComponent(p) : ''}`); (r && r.documents || []).forEach(d => out.push(doc(d))); p = r && r.nextPageToken; } while (p);
  return out;
}

async function repassa(casa, envia, ara, prova) {
  const conf = await api(casa, '/conf');
  if (!conf) return 'encara no té notificacions activades';
  const c = doc(conf);
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: c.tz || 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }).formatToParts(ara).map(x => [x.type, x.value]));
  const dia = `${parts.year}-${parts.month}-${parts.day}`, avui = L.num(dia);
  const e0 = await api(casa, '/env'), env = e0 ? doc(e0) : {};
  if (!prova && (+parts.hour < (c.hora ?? 9) || env.dia === dia)) return 'ara no toca';

  const D = await tots(casa), vapid = D.find(d => d.id === 'vapid'), mob = D.filter(d => d.id.startsWith('s-') && d.sub);
  const persones = new Set(D.filter(d => d.id.startsWith('p-')).map(d => d.id));
  for (const m of mob) if (!persones.has(m.p)) m.p = null;
  const tasques = D.filter(d => d.id.startsWith('t-') && d.n).map(t => persones.has(t.p) ? t : { ...t, p: null });
  const r = L.avisos(tasques, D.filter(d => d.id.startsWith('f-') && d.d), avui, JSON.parse(env.m || '{}'), L.vacances(D));
  let ok = 0, malament = 0;
  if (vapid) for (const m of mob) {
    const ll = L.perAMobil(r.llista, m, mob);
    if (!prova && !ll.length) continue;
    const msg = prova ? { title: 'Tasques de casa', body: 'Prova: les notificacions funcionen.' } : L.missatge(ll, avui);
    // Perquè els botons de l'avís puguin desar sense obrir l'app. El cos viatja xifrat fins al mòbil.
    if (msg.fet) Object.assign(msg, { nom: ll[0].t.n, base: `${BASE}${casa}/app`, clau: val('apiKey'), p: m.p || '' });
    try { await envia(JSON.parse(m.sub), JSON.stringify(msg), vapid); ok++; }
    catch (x) {
      if (x.statusCode === 404 || x.statusCode === 410) await api(casa, '/' + m.id, { method: 'DELETE' }); // mòbil que ja no hi és
      else { malament++; console.log(`  Un enviament ha fallat (${x.statusCode || 'sense resposta'})`); }
    }
  }
  // Si han fallat tots, no es dona per fet: es tornarà a provar al repàs següent.
  const perdut = !ok && malament > 0;
  const nou = prova || perdut ? { dia: env.dia || '', m: env.m || '{}' } : { dia, m: JSON.stringify(r.env) };
  await api(casa, '/env', { method: 'PATCH', body: JSON.stringify({ fields: Object.fromEntries(Object.entries({ ...nou, r: ara.getTime() }).map(([k, v]) => [k, entra(v)])) }) });
  return `${prova ? 'prova' : r.llista.length + ' avisos'}, ${ok} de ${mob.length} mòbils`;
}

async function main() {
  const wp = require('web-push');
  const envia = (sub, cos, v) => wp.sendNotification(sub, cos, { TTL: 43200, urgency: 'high', vapidDetails: { subject: process.env.WEB || 'https://github.com', publicKey: v.pub, privateKey: v.priv } });
  // Accepta tant la clau sola com l'enllaç sencer de la casa.
  const cases = (process.env.CASES || '').split(/[\s,]+/).map(x => (x.match(/casa=([A-Za-z0-9_-]{20,})/) || x.match(/^([A-Za-z0-9_-]{20,})$/) || [])[1]).filter(Boolean);
  if (!cases.length) { console.log('Falta el secret CASES amb l\'enllaç de la casa.'); process.exitCode = 1; return; }
  for (const [i, k] of cases.entries()) {
    console.log(`::add-mask::${k}`);
    try { console.log(`Casa ${i + 1}: ${await repassa(k, envia, new Date(), process.env.PROVA === 'true')}`); }
    catch (x) { console.log(`Casa ${i + 1}: error. ${String(x.message).split(k).join('***')}`); process.exitCode = 1; }
  }
}
module.exports = { repassa };
if (require.main === module) main();
