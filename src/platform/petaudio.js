(function (root) {
  'use strict';
  // Sonidos de la mascota sintetizados con WebAudio (calco de pet-audio.js del fútbol): sin archivos ni red,
  // con su propio volumen. Cada especie tiene su «voz» (forma, tono, caída, duración, filtro); las crías, más agudas.
  // Cada sonido varía un poco de tono y volumen para que no suene siempre igual.
  const CAA = root.CAA = root.CAA || {};
  const KEY = 'caa.petvol';
  let ac = null, out = null, vol = 0.7, noise = null;
  try { const v = root.localStorage && root.localStorage.getItem(KEY); if (v != null) vol = Math.max(0, Math.min(1, +v)); } catch (_) {}
  function init() {
    if (ac) return true;
    const AC = root.AudioContext || root.webkitAudioContext; if (!AC) return false;
    try { ac = new AC(); out = ac.createGain(); out.gain.value = vol * 0.5; out.connect(ac.destination); } catch (_) { ac = null; return false; }
    const n = ac.sampleRate, b = ac.createBuffer(1, n, n), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    noise = b; return true;
  }
  function ok() { if (!vol || !init()) return false; if (ac.state === 'suspended') { try { ac.resume(); } catch (_) {} } return true; }
  function env(g, t, a, peak, dcy) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dcy); }
  const jit = a => 1 + (Math.random() - 0.5) * a;
  function tone(type, f0, f1, dur, peak, delay, filt) {
    const j = jit(0.12); f0 *= j; f1 *= j; peak *= jit(0.2); dur *= jit(0.1);
    const t = ac.currentTime + (delay || 0), o = ac.createOscillator(), g = ac.createGain(); let node = o;
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    if (filt) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = filt; o.connect(f); node = f; }
    node.connect(g); g.connect(out); env(g, t, Math.min(0.02, dur * 0.2), peak, dur); o.start(t); o.stop(t + dur + 0.05);
  }
  function hiss(dur, fc, q, peak, delay, type) {
    fc *= jit(0.15); peak *= jit(0.2);
    const t = ac.currentTime + (delay || 0), s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noise; f.type = type || 'bandpass'; f.frequency.value = fc; f.Q.value = q || 1;
    s.connect(f); f.connect(g); g.connect(out); env(g, t, 0.01, peak, dur); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
  }
  const VOICE = { dog: ['sawtooth', 520, 0.62, 0.13, 1400], cat: ['triangle', 640, 1.35, 0.32, 2400], bunny: ['sine', 1500, 1.2, 0.06, 0], hamster: ['square', 2200, 1.3, 0.05, 3200],
    hedgehog: ['triangle', 1300, 0.9, 0.07, 2200], fennec: ['sawtooth', 900, 1.4, 0.12, 2200], capybara: ['sine', 260, 0.9, 0.18, 800], parrot: ['square', 1100, 1.5, 0.12, 2600],
    iguana: ['noise', 900, 1, 0.2, 0], python: ['noise', 3200, 1, 0.45, 0], turtle: ['sine', 330, 0.9, 0.08, 0], fish: ['sine', 900, 1.6, 0.05, 0], tarantula: ['noise', 5000, 1, 0.08, 0] };
  const STAGE_F = { baby: 1.45, young: 1.18, adult: 1, senior: 0.92 };
  function volume(v) { if (v == null) return vol; vol = Math.max(0, Math.min(1, +v || 0)); try { root.localStorage.setItem(KEY, String(vol)); } catch (_) {} if (out) out.gain.value = vol * 0.5; return vol; }
  function voice(species, stage, kind) {
    if (!ok()) return;
    const V = VOICE[species] || VOICE.dog, f = V[1] * (STAGE_F[stage] || 1), n = kind === 'happy' ? 2 : kind === 'excited' ? 3 : 1;
    for (let i = 0; i < n; i++) {
      const dl = i * (V[3] + 0.06);
      if (V[0] === 'noise') hiss(V[3], V[1], 2, 0.25, dl, species === 'python' ? 'highpass' : 'bandpass');
      else if (kind === 'sad') tone(V[0], f * 1.1, f * 0.7, V[3] * 2.2, 0.18, dl, V[4]);
      else tone(V[0], f * (1 + i * 0.08), f * V[2], V[3], 0.22, dl, V[4]);
    }
  }
  function fx(name) {
    if (!ok()) return;
    switch (name) {
      case 'jingle': [2093, 2637].forEach((f, j) => tone('triangle', f, f, 0.09, 0.05, j * 0.04)); break;
      case 'pop': tone('sine', 600, 1200, 0.07, 0.25); break;
      case 'munch': for (let i = 0; i < 3; i++) hiss(0.06, 1200 + i * 200, 3, 0.25, i * 0.13); break;
      case 'slurp': tone('sine', 300, 900, 0.18, 0.15); tone('sine', 320, 1000, 0.18, 0.12, 0.22); break;
      case 'splash': hiss(0.35, 1800, 0.6, 0.3); hiss(0.2, 3500, 1, 0.15, 0.08); break;
      case 'brush': for (let i = 0; i < 3; i++) hiss(0.1, 5200, 1.2, 0.06, i * 0.12); break;
      case 'sparkle': [1568, 2093, 2637].forEach((f, j) => tone('triangle', f, f, 0.12, 0.1, j * 0.06)); break;
      case 'success': [523, 659, 784, 1047].forEach((f, j) => tone('triangle', f, f * 1.01, 0.14, 0.16, j * 0.08)); break;
      case 'fail': tone('triangle', 420, 260, 0.25, 0.14); break;
      case 'whistle': tone('sine', 2100, 2500, 0.12, 0.18); tone('sine', 2500, 2100, 0.18, 0.18, 0.14); break;
      case 'bounce': tone('sine', 220, 120, 0.08, 0.25); break;
      case 'cheer': hiss(0.8, 1000, 0.5, 0.25); hiss(0.6, 2200, 0.7, 0.12, 0.1); break;
      case 'coin': tone('square', 988, 988, 0.06, 0.1); tone('square', 1319, 1319, 0.2, 0.1, 0.06); break;
      case 'snore': tone('sine', 140, 110, 0.6, 0.08, 0, 400); break;
      case 'tap': tone('sine', 900, 700, 0.03, 0.1); break;
    }
  }
  CAA.PetAudio = { volume, voice, fx, VOICE };
})(typeof globalThis !== 'undefined' ? globalThis : this);
