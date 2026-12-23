# Tasques de casa

App web instal·lable per portar les tasques de casa: calendari, periodicitat automàtica i notificacions.
Mateix disseny i mateix projecte de Firebase que «Plats i compra» (les dades van a banda, amb una altra clau de casa).

## Posar-la en marxa

1. **Publicar-la**: Settings → Pages → Deploy from a branch → `main` / root.
2. **Obrir-la** al mòbil, prémer «Crea una casa nova» i afegir-la a la pantalla d'inici.
3. **Activar els avisos** a Opcions → «Avisos en aquest mòbil».
4. **Donar la clau al servidor d'avisos**: Settings → Secrets and variables → Actions → New repository secret.
   Nom: `CASES`. Valor: l'enllaç de casa (Opcions → Comparteix amb casa). No el posis mai en cap fitxer.
5. **Provar-ho**: Actions → Avisos → Run workflow. Ha d'arribar una notificació de prova.

## Com decideix

- Amb tres vegades fetes calcula el ritme: la mediana dels últims 8 intervals, amb més pes als recents.
- Si és setmanal i quasi sempre cau el mateix dia, recomana aquell dia de la setmana.
- Avisa el dia que toca. El retard és important quan passa la meitat de l'interval (mínim 2 dies, o 1 si es fa sovint);
  llavors torna a avisar i ho recorda cada 3 a 14 dies fins que es fa.

- **Persones**: cada mòbil diu de qui és. Una tasca assignada només avisa aquella persona (si no té cap mòbil amb avisos, avisa tothom).
- **Ajornar** només canvia aquella vegada; quan es fa la tasca, l'ajornament caduca.
- **Vacances**: aquells dies no hi ha avisos i el rellotge de totes les tasques s'atura.

## Fitxers

- `index.html` l'app · `logica.js` periodicitat i avisos · `db.js` connexió amb Firebase · `sw.js` sense connexió i notificacions
- `avisos/envia.cjs` servidor d'avisos (GitHub Actions, cada 30 minuts) · `avisos/prova.cjs` proves: `node avisos/prova.cjs`
