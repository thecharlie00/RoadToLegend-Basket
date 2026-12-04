// Carga de Node (pruebas y herramientas): el motor de Carrera+ y todos sus bloques. En el navegador los carga el manifiesto.
const Plus = require('./plus.js');
for (const m of ['./plus-dynasty.js', './plus-match.js', './plus-train.js', './plus-club.js', './plus-comps.js', './plus-life.js', './plus-pet.js', './plus-style.js', './plus-meta.js', './plus-a11y.js']) require(m);
module.exports = Plus;
