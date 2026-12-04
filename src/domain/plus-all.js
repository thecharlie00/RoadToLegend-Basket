// Carga de Node (pruebas y herramientas): el motor de Carrera+ y todos sus bloques. En el navegador los carga el manifiesto.
const Plus = require('./plus.js');
for (const m of ['./plus-dynasty.js', './plus-match.js', './plus-train.js']) require(m);
module.exports = Plus;
