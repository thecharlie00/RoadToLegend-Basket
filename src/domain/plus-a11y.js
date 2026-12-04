(function (root) {
  'use strict';
  // Carrera+ · Bloque 10: Accesibilidad y calidad (ideas 96–100 del informe 44). Ya existían el tamaño de letra, los
  // colores para daltonismo, el alto contraste, el movimiento reducido, la vibración, el audio y la exportación e
  // importación de partidas. Aquí: modo zurdo y lectura por voz (ajustes), velocidad ×8 del directo, copia de seguridad
  // automática de cada temporada (en la partida, exportable con un toque) y el glosario de baloncesto.
  const CAA = root.CAA = root.CAA || {};
  const Plus = CAA.Plus || (typeof require === 'function' ? require('./plus.js') : null);
  const TERMS = ['pnr', 'pm', 'efg', 'ts', 'zone', 'press', 'clutch', 'tov', 'and1', 'shotclock', 'paint', 'iso', 'alley', 'stretch', 'sixth', 'rookie', 'playin', 'buzzer', 'dnp', 'draft'];

  Plus.register({
    id: 'a11y',
    ensure(A) { delete A.backups; if (!Number.isFinite(A.autoYear)) A.autoYear = -1; },
    // La copia automática la escribe la app (fuera de la partida, para no engordar el guardado): aquí solo se anota.
    season(A, state) { A.autoYear = state.year - 1; },
    view(A, state) {
      const cards = [];
      cards.push({ k: 'a11y.access', v: {}, rows: [{ k: 'a11y.lefty', v: {} }, { k: 'a11y.speech', v: {} }, { k: 'a11y.speed', v: {} }] });
      cards.push({ k: 'a11y.backup', v: {}, s: A.autoYear >= 0 ? 'a11y.backupLast' : 'a11y.backupNone', sv: { y: A.autoYear }, acts: [{ ui: 'save-export-current', k: 'a11y.export' }] });
      cards.push({ k: 'a11y.glossary', v: { n: TERMS.length }, list: TERMS.map(id => ({ k: 'a11y.term.' + id, v: {} })) });
      return cards;
    }
  });
  CAA.PlusA11y = { TERMS };
  if (typeof module !== 'undefined' && module.exports) module.exports = CAA.PlusA11y;
})(typeof globalThis !== 'undefined' ? globalThis : this);
