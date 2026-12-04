(function (root) {
  'use strict';
  // Lectura por voz (Carrera+ idea 97): resultados y momentos importantes con la voz del sistema (Web Speech API).
  // Funciona sin conexión si el dispositivo tiene voces instaladas; si no hay voz, no hace nada. Opcional y apagada.
  const CAA = root.CAA = root.CAA || {};
  const LANG = { es: 'es-ES', en: 'en-GB', fr: 'fr-FR', it: 'it-IT', de: 'de-DE' };
  function synth(win) { try { return (win || root).speechSynthesis || null; } catch (_) { return null; } }
  function available(win) { return !!synth(win) && typeof (win || root).SpeechSynthesisUtterance === 'function'; }
  function speak(text, locale, win) {
    const s = synth(win); if (!s || !available(win) || !text) return false;
    try { s.cancel(); const u = new (win || root).SpeechSynthesisUtterance(String(text)); u.lang = LANG[locale] || locale || 'es-ES'; u.rate = 1.02; s.speak(u); return true; } catch (_) { return false; }
  }
  CAA.Speech = { available, speak, LANG };
  if (typeof module !== 'undefined' && module.exports) module.exports = CAA.Speech;
})(typeof globalThis !== 'undefined' ? globalThis : this);
