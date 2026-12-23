// Proves de la lògica: node avisos/prova.cjs
const L = require('../logica.js'), A = require('assert');
const n = L.num, F = (...d) => d.map(d => ({ t: 'a', d })), T = { id: 'a', n: 'Bany', mode: 'auto', c: '2026-01-01' };
const st = (f, k, t = T) => L.estat(t, f, n(k));
// Cada dissabte (5, 12, 19 desembre 2026)
const dis = F('2026-11-28', '2026-12-05', '2026-12-12', '2026-12-19');
A.equal(st(dis, '2026-12-22').int, 7); A.equal(st(dis, '2026-12-22').wd, 6);
A.equal(L.clau(st(dis, '2026-12-22').toca), '2026-12-26');
A.equal(st(dis, '2026-12-26').st, 'avui'); A.equal(st(dis, '2026-12-28').st, 'passat'); A.equal(st(dis, '2026-12-30').st, 'tard');
// Un cop fet en diumenge: el següent torna a dissabte
A.equal(L.clau(st([...dis, ...F('2026-12-27')], '2026-12-28').toca), '2027-01-02');
// Vacances entremig: el ritme es manté
A.equal(st(F('2026-10-01', '2026-10-04', '2026-10-07', '2026-10-28', '2026-10-31', '2026-11-03'), '2026-11-04').int, 3);
// El ritme canvia: s'adapta
A.equal(st(F('2026-10-01', '2026-10-03', '2026-10-05', '2026-10-15', '2026-10-25', '2026-11-04'), '2026-11-04').int, 10);
// Aprenentatge, duplicats i ordre
A.equal(st(F('2026-12-01', '2026-12-08'), '2026-12-09').st, 'aprenent'); A.equal(st(F('2026-12-08', '2026-12-08'), '2026-12-09').falten, 2);
// Fixa sense historial: toca des del dia que es crea
const X = { ...T, mode: 'fix', cada: 7, c: '2026-12-20' };
A.equal(st([], '2026-12-20', X).st, 'avui'); A.equal(st([], '2026-12-24', X).st, 'tard');
A.equal(st(dis, '2026-12-22', { ...T, mode: 'mai' }).toca, null);
// Canvi d'hora (29 març 2026) i any nou
A.equal(L.clau(n('2026-03-28') + 7), '2026-04-04');
// Previsió: si va tard, comença avui
A.deepEqual(L.previstes(T, dis, n('2026-12-28'), n('2026-12-01'), n('2027-01-10')).map(L.clau), ['2026-12-28', '2027-01-02', '2027-01-09']);
// Avisos: un el dia que toca, un quan el retard és important i després un recordatori setmanal
let env = {}, dies = [];
for (let d = n('2026-12-20'); d <= n('2027-01-10'); d++) { const r = L.avisos([T], dis, d, env); env = r.env; r.llista.forEach(x => dies.push(L.clau(d) + x.k)); }
A.deepEqual(dies, ['2026-12-26toca', '2026-12-30tard', '2027-01-06tard']);
A.equal(L.avisos([{ ...T, av: false }], dis, n('2027-01-01')).llista.length, 0);
// Ajornar: val només per aquesta vegada
const J = { ...T, aj: '2026-12-29', ajt: '2026-12-26' };
A.equal(L.clau(st(dis, '2026-12-26', J).toca), '2026-12-29'); A.equal(st(dis, '2026-12-26', J).st, 'be'); A.equal(st(dis, '2026-12-29', J).st, 'avui');
A.equal(st([...dis, ...F('2026-12-29')], '2026-12-30', J).ajornada, false);
A.deepEqual(L.avisos([J], dis, n('2026-12-26'), {}).llista.length, 0); A.equal(L.avisos([J], dis, n('2026-12-29'), { a: { toca: n('2026-12-26'), k: 'toca', d: n('2026-12-26') } }).llista.length, 1);
A.equal(L.clau(L.ajornaA('dissabte', n('2026-12-24'))), '2026-12-26'); A.equal(L.clau(L.ajornaA('dissabte', n('2026-12-26'))), '2027-01-02'); A.equal(L.clau(L.ajornaA('dissabte', n('2026-12-27'))), '2027-01-02');
// Vacances: no hi ha avisos, el rellotge s'atura i el ritme no canvia
const V = L.vacances([{ id: 'v-1', de: '2026-12-10', fins: '2026-12-20' }]), cada3 = F('2026-12-01', '2026-12-04', '2026-12-07');
const sv = k => L.estat(T, cada3, n(k), V);
A.equal(L.clau(sv('2026-12-08').toca), '2026-12-21'); // 7 + 3 dies feiners: 8, 9 i 21
A.equal(sv('2026-12-15').st, 'be'); A.equal(sv('2026-12-21').st, 'avui');
A.equal(L.avisos([T], cada3, n('2026-12-12'), {}, V).llista.length, 0);
A.equal(L.estat(T, [...cada3, ...F('2026-12-21', '2026-12-24')], n('2026-12-24'), V).int, 3);
const abans = L.estat(T, cada3, n('2026-12-22'), L.vacances([{ id: 'v-1', de: '2026-12-11', fins: '2026-12-20' }])); // tocava el 10: només 2 dies de retard
A.equal(L.clau(abans.toca), '2026-12-10'); A.equal(abans.limit, n('2026-12-22')); 
A.deepEqual(L.previstes(T, cada3, n('2026-12-08'), n('2026-12-01'), n('2026-12-28'), V).map(L.clau), ['2026-12-21', '2026-12-24', '2026-12-27']);
// Assignació
const mb = [{ p: 'p-1' }, { p: 'p-2' }, {}], ll = [{ t: { p: 'p-1' } }, { t: {} }, { t: { p: 'p-9' } }];
A.deepEqual(mb.map(m => L.perAMobil(ll, m, mb).length), [3, 2, 3]);
console.log(L.missatge(L.avisos([T], dis, n('2026-12-30')).llista, n('2026-12-30')));
console.log('Tot correcte');
