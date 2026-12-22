// Detecció de la periodicitat i decisió dels avisos.
// La fan servir l'app (index.html) i el servidor d'avisos (avisos/envia.cjs): una sola lògica per a tots dos.
(function (arrel) {
  const DIA = 864e5;
  // Els dies es tracten com a nombres enters (dies des de 1970), sense hores ni canvis horaris.
  const num = k => { const [y, m, d] = k.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / DIA); };
  const clau = n => new Date(n * DIA).toISOString().slice(0, 10);
  const diaSet = n => new Date(n * DIA).getUTCDay(); // 0 = diumenge

  const mediana = (v, pes = v.map(() => 1)) => {
    const a = v.map((x, i) => [x, pes[i]]).sort((p, q) => p[0] - q[0]);
    const mig = a.reduce((s, x) => s + x[1], 0) / 2;
    let s = 0;
    for (const [x, w] of a) { s += w; if (s >= mig) return x; }
    return a.length ? a[a.length - 1][0] : 0;
  };

  // Dies (ordenats, sense repetits) en què s'ha fet una tasca.
  const dies = (id, fets) => [...new Set(fets.filter(f => f.t === id).map(f => num(f.d)))].sort((a, b) => a - b);
  const intervals = ds => ds.slice(1).map((d, i) => d - ds[i]);

  // t.mode: 'auto' (s'aprèn de l'historial), 'fix' (cada t.cada dies) o 'mai' (sense previsió).
  function ritme(t, ds) {
    if (t.mode === 'mai') return { int: null, font: 'mai', wd: null, mad: 0, falten: 0 };
    if (t.mode === 'fix') return { int: Math.max(1, Math.round(+t.cada) || 7), font: 'fix', wd: null, mad: 0, falten: 0 };
    const g = intervals(ds).slice(-8);
    if (g.length < 2) return { int: null, font: 'auto', wd: null, mad: 0, falten: 3 - ds.length };
    // Mediana: una setmana de vacances no trenca el ritme. Els intervals recents pesen més.
    let int = Math.max(1, mediana(g, g.map((_, i) => i + 1)));
    const mad = mediana(g.map(x => Math.abs(x - int)));
    // Si el ritme és de setmanes senceres i quasi sempre cau el mateix dia, es recomana aquell dia.
    let wd = null;
    const set = Math.round(int / 7), ult = ds.slice(-6);
    if (set >= 1 && Math.abs(int - set * 7) <= 1) {
      const c = Array(7).fill(0); ult.forEach(d => c[diaSet(d)]++);
      const mx = Math.max(...c);
      if (mx >= 3 && mx / ult.length >= 2 / 3) { wd = c.indexOf(mx); int = set * 7; }
    }
    return { int, font: 'auto', wd, mad, falten: 0 };
  }

  // Següent dia recomanat a partir d'un dia fet.
  function despres(d, r) {
    let n = d + r.int;
    if (r.wd !== null) { let x = (r.wd - diaSet(n) + 7) % 7; if (x > 3) x -= 7; if (n + x > d) n += x; }
    return n;
  }
  // Dies de marge abans que un retard es consideri important.
  const marge = r => Math.max(r.int >= 4 ? 2 : 1, Math.ceil(r.int / 2), Math.round(2 * r.mad));

  // st: 'mai' | 'aprenent' | 'be' | 'avui' | 'passat' (una mica tard) | 'tard' (retard important)
  function estat(t, fets, avui) {
    const ds = dies(t.id, fets).filter(d => d <= avui), r = ritme(t, ds), ult = ds.length ? ds[ds.length - 1] : null;
    const o = { ...r, ds, ult, toca: null, limit: null, st: r.font === 'mai' ? 'mai' : 'aprenent' };
    if (!r.int) return o;
    o.toca = ult === null ? num(t.c) : despres(ult, r);
    o.limit = o.toca + marge(r);
    o.st = avui < o.toca ? 'be' : avui === o.toca ? 'avui' : avui < o.limit ? 'passat' : 'tard';
    return o;
  }

  // Dies previstos entre "de" i "fins" (mai en el passat; si va tard, el primer és avui).
  function previstes(t, fets, avui, de, fins) {
    const s = estat(t, fets, avui), out = [];
    if (s.toca === null) return out;
    for (let d = Math.max(s.toca, avui), i = 0; d <= fins && i < 400; d = despres(d, s), i++) if (d >= de) out.push(d);
    return out;
  }

  // Què cal avisar avui. "env" recorda l'últim avís de cada tasca per no repetir-lo cada dia.
  function avisos(tasques, fets, avui, env = {}) {
    const llista = [], nou = {};
    for (const t of tasques) {
      if (t.av === false) continue;
      const s = estat(t, fets, avui);
      if (s.toca === null || avui < s.toca) continue;
      const k = s.st === 'tard' ? 'tard' : 'toca', p = env[t.id];
      const mateix = p && p.toca === s.toca;
      const cal = !mateix || (k === 'tard' && p.k !== 'tard') || (k === 'tard' && avui - p.d >= Math.min(14, Math.max(3, s.int)));
      if (cal) llista.push({ t, k, s });
      nou[t.id] = cal ? { toca: s.toca, k, d: avui } : p;
    }
    return { llista, env: nou };
  }

  const PL = ['els diumenges', 'els dilluns', 'els dimarts', 'els dimecres', 'els dijous', 'els divendres', 'els dissabtes'];
  function cada(int, wd = null) {
    if (wd !== null && int === 7) return PL[wd];
    const b = int === 1 ? 'cada dia' : int === 7 ? 'cada setmana' : int % 7 === 0 && int < 60 ? `cada ${int / 7} setmanes`
      : int === 30 || int === 31 ? 'cada mes' : `cada ${int} dies`;
    return wd === null ? b : `${b}, ${PL[wd]}`;
  }
  const nd = n => `${n} ${n === 1 ? 'dia' : 'dies'}`;

  // Text de la notificació.
  function missatge(llista, avui) {
    const tard = llista.filter(x => x.k === 'tard'), toca = llista.filter(x => x.k !== 'tard');
    if (llista.length === 1) {
      const { t, k, s } = llista[0];
      const fa = s.ult === null ? 'Encara no s\'ha fet cap vegada' : `Fa ${nd(avui - s.ult)} de l'última vegada`;
      return { title: k === 'tard' ? `Va amb retard: ${t.n}` : `Avui toca: ${t.n}`, body: `${fa}. Es fa ${cada(s.int, s.wd)}.`, fet: t.id };
    }
    const noms = a => a.map(x => x.t.n).join(', ');
    return {
      title: tard.length ? `${tard.length} amb retard${toca.length ? ` i ${toca.length} per avui` : ''}` : `Avui toquen ${toca.length} tasques`,
      body: [tard.length && `Amb retard: ${noms(tard)}.`, toca.length && `Per avui: ${noms(toca)}.`].filter(Boolean).join('\n')
    };
  }

  const L = { num, clau, diaSet, dies, intervals, ritme, estat, previstes, avisos, missatge, cada, nd };
  if (typeof module !== 'undefined' && module.exports) module.exports = L; else arrel.L = L;
})(typeof self !== 'undefined' ? self : this);
