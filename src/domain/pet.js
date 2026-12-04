(function (root) {
  'use strict';
  // Mascota 5.6 (calco de pets.js + pet-sim.js + pet-items.js del fútbol, en baloncesto).
  // - Vive en tiempo real: seis necesidades que bajan por horas (con tope de 72 h, suelo en ausencias largas y
  //   protección ante relojes que van hacia atrás), duerme de noche o cuando está agotada y te echa de menos.
  // - Personalidad (activa, cariñosa, curiosa, independiente, glotona) y gustos de la semilla: zona favorita y zona que
  //   no soporta, juguete y comida favoritos, estilo que le encanta y estilo que le fastidia. Se descubren jugando.
  // - Vínculo con rendimientos decrecientes en el día (repetir lo mismo cien veces no sirve).
  // - Trucos con dominio (0–100) que solo se fija si la premias a tiempo y que necesita práctica en días distintos;
  //   lo que no se practica se olvida un poco (nunca del todo).
  // - Accesorios en 8 huecos con rareza y etiquetas de estilo, escaparate diario de 6 piezas, decoración de su rincón,
  //   paseos con sucesos, concursos de estilo (tema del día) o de trucos, álbum de recuerdos.
  // - No muere nunca, no hay dinero real ni azar de pago. Su efecto en la moral es suave y no se muestra.
  // El reloj llega en config.now (la interfaz pasa Date.now()); sin él no pasa el tiempo (pruebas deterministas).
  const CAA = root.CAA = root.CAA || {};
  const RNG = CAA.RNG || (typeof require === 'function' ? require('../core/rng.js') : null);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const H = 3600e3, DAY = 24 * H, CAP_H = 72;

  // shape: plantilla vóxel. mor/calm/fame/risk/upkeep: moral, forma estable, seguidores, veterinario y manutención.
  const SPECIES = {
    dog: { body: '#c58a4a', belly: '#f0d7b0', ear: '#7a4f2a', shape: 'quad', exotic: false, maxTrick: 5, walks: true, mor: 1.5, calm: 0, fame: 0, risk: 0, upkeep: 260 },
    cat: { body: '#8d8f96', belly: '#e6e3dc', ear: '#5c5e64', shape: 'quad', exotic: false, maxTrick: 5, walks: true, mor: 1.2, calm: 0.8, fame: 0, risk: 0, upkeep: 190 },
    bunny: { body: '#efe6da', belly: '#ffffff', ear: '#e8b7b0', shape: 'quad', exotic: false, maxTrick: 4, walks: true, mor: 2, calm: 0, fame: 0, risk: 0, upkeep: 120 },
    hamster: { body: '#d9a066', belly: '#fbe9d0', ear: '#b97a45', shape: 'small', exotic: false, maxTrick: 3, walks: true, mor: 1.2, calm: 0, fame: 0, risk: 0, upkeep: 70 },
    turtle: { body: '#6c8f3e', belly: '#c9b37a', ear: '#3f5f2a', shape: 'shell', exotic: false, maxTrick: 3, walks: false, mor: 0.8, calm: 0.9, fame: 0, risk: 0, upkeep: 90 },
    fish: { body: '#ff8a2b', belly: '#ffe0b8', ear: '#ffffff', shape: 'fin', exotic: false, maxTrick: 2, walks: false, mor: 0.8, calm: 0.9, fame: 0, risk: 0, upkeep: 60 },
    parrot: { body: '#2fbf5a', belly: '#ffd23f', ear: '#e8412c', shape: 'bird', exotic: true, maxTrick: 5, walks: true, mor: 1, calm: 0, fame: 1.5, risk: 0.04, upkeep: 420 },
    hedgehog: { body: '#7b5a42', belly: '#e9d2b5', ear: '#4a3426', shape: 'small', exotic: true, maxTrick: 3, walks: true, mor: 1.8, calm: 0, fame: 0.6, risk: 0.04, upkeep: 150 },
    fennec: { body: '#e9c38c', belly: '#fff3dc', ear: '#f4a989', shape: 'quad', exotic: true, maxTrick: 5, walks: true, mor: 1.2, calm: 0, fame: 1.5, risk: 0.06, upkeep: 520 },
    capybara: { body: '#9b7048', belly: '#c49a6c', ear: '#6e4c2e', shape: 'quad', exotic: true, maxTrick: 4, walks: true, mor: 3, calm: 0.7, fame: 1.5, risk: 0.04, upkeep: 480 },
    iguana: { body: '#5f9e4a', belly: '#cfe0a2', ear: '#2f5e2a', shape: 'lizard', exotic: true, maxTrick: 3, walks: true, mor: 0.7, calm: 0.6, fame: 1, risk: 0.05, upkeep: 220 },
    python: { body: '#c9a227', belly: '#f0e0a0', ear: '#6b4c12', shape: 'snake', exotic: true, maxTrick: 2, walks: false, mor: 0.5, calm: 0.6, fame: 2, risk: 0.08, upkeep: 300 },
    tarantula: { body: '#3b2f2a', belly: '#8a6a52', ear: '#1e1714', shape: 'spider', exotic: true, maxTrick: 2, walks: false, mor: 0.3, calm: 0.5, fame: 1, risk: 0.05, upkeep: 140 }
  };
  const COATS = [
    { id: 'nat', tint: null, sample: '#c58a4a' },
    { id: 'snow', tint: { sat: 0, light: 0.3, contrast: 1.1 }, sample: '#efe9df' },
    { id: 'coal', tint: { sat: 0, light: -0.36, contrast: 1.2 }, sample: '#3a3438' },
    { id: 'choc', tint: { sepia: 0.9, sat: 1.45, light: -0.2 }, sample: '#7a4a2a' },
    { id: 'pink', tint: { hue: 300, sat: 1.4 }, sample: '#f2a7c3' },
    { id: 'blue', tint: { hue: 185, sat: 1.3 }, sample: '#7fc8e8' },
    { id: 'green', tint: { hue: 80, sat: 1.2 }, sample: '#9ad06a' },
    { id: 'purple', tint: { hue: 245, sat: 1.3 }, sample: '#b79ae8' },
    { id: 'gold', tint: { sepia: 1, sat: 3, hue: -8, light: 0.08 }, sample: '#e8c35a', lock: 'regional' },
    { id: 'rainbow', tint: { rainbow: true }, sample: 'linear-gradient(135deg,#ff6b6b,#ffd166,#6bd490,#63b3ff,#b389ff)', lock: 'national' }
  ];
  const BACKGROUNDS = [
    { id: 'none', color: null }, { id: 'grass', color: '#1f7a3a' }, { id: 'sky', color: '#2c6fb7' }, { id: 'rose', color: '#c4527d' },
    { id: 'sun', color: '#d9822b' }, { id: 'night', color: '#2a2350' }, { id: 'club', color: null, club: true }
  ];
  const EXOTIC_COST = 5000;
  const SPA_COST = 400;
  // Trucos: básicos, de baloncesto (con balón) y especiales (por vínculo alto). d = dificultad.
  const TRICKS = [
    { id: 'sit', cat: 'b', d: 0.6 }, { id: 'lie', cat: 'b', d: 0.8 }, { id: 'paw', cat: 'b', d: 0.9 }, { id: 'spin', cat: 'b', d: 0.9 },
    { id: 'jump', cat: 'b', d: 0.8 }, { id: 'roll', cat: 'b', d: 1.1 }, { id: 'dead', cat: 'b', d: 1.2 },
    { id: 'nose', cat: 'k', d: 1.0, ball: true }, { id: 'fetch', cat: 'k', d: 1.0, ball: true }, { id: 'dribble', cat: 'k', d: 1.2, ball: true },
    { id: 'pass', cat: 'k', d: 1.1, ball: true }, { id: 'spinball', cat: 'k', d: 1.5, ball: true }, { id: 'shoot', cat: 'k', d: 1.3, ball: true },
    { id: 'block', cat: 'k', d: 1.3, ball: true }, { id: 'dunk', cat: 'k', d: 1.4, ball: true },
    { id: 'three', cat: 'k', d: 1.2 }, { id: 'flop', cat: 'k', d: 1.0 },
    { id: 'combo', cat: 's', d: 1.6, bond: 75 }, { id: 'mycel', cat: 's', d: 1.5, bond: 80 }, { id: 'oldpro', cat: 's', d: 0.9, senior: true }
  ];
  const NO_BALL = ['fish', 'turtle', 'tarantula', 'python'];
  const FISH_NO = ['sit', 'lie', 'paw', 'roll', 'dead', 'flop'];
  // Accesorios en 8 huecos (como pet-items del fútbol). cost en estilo; prize = solo por logros o concursos (un = cómo).
  // tags: sporty, cute, cozy, regal, silly, shiny, brave. r: c común · r rara · e épica · l legendaria.
  const SLOTS = ['head', 'face', 'neck', 'body', 'back', 'feet', 'tail', 'toy'];
  const I = (id, slot, cost, color, rarity, tags, extra) => Object.assign({ id, slot, cost, color, rarity, tags }, extra || {});
  const ITEMS = [
    I('cap', 'head', 25, '#66b9ff', 'c', ['sporty']), I('headband', 'head', 15, '#3fcf7c', 'c', ['sporty']), I('bow', 'head', 20, '#ff8fb1', 'c', ['cute']),
    I('beanie', 'head', 30, '#e8412c', 'r', ['cozy']), I('straw', 'head', 38, '#d9bd7a', 'r', ['cute', 'cozy']), I('grad', 'head', 46, '#20242c', 'r', ['regal']),
    I('tophat', 'head', 55, '#1b1f22', 'e', ['regal', 'silly']), I('visor', 'head', 22, '#ffb21e', 'c', ['sporty']), I('flower', 'head', 18, '#ffd23f', 'c', ['cute']),
    I('pom', 'head', 20, '#ff5b66', 'c', ['cute', 'silly']), I('helmet', 'head', 60, '#f1f1ee', 'r', ['brave', 'sporty']), I('rainhood', 'head', 24, '#ffd23f', 'c', ['cozy']),
    I('glasses', 'face', 24, '#7a4f2a', 'c', ['cozy']), I('shades', 'face', 30, '#1b1f22', 'r', ['shiny', 'sporty']), I('sun', 'face', 32, '#2a2350', 'r', ['shiny']),
    I('disguise', 'face', 36, '#6b4c2e', 'r', ['silly']), I('goggles', 'face', 45, '#3be3ff', 'e', ['sporty', 'brave']), I('paint', 'face', 12, '#ff7a1f', 'c', ['sporty', 'silly']),
    I('headphones', 'face', 34, '#26304a', 'c', ['cozy']),
    I('collar', 'neck', 10, '#ff5b66', 'c', ['cute']), I('bandana', 'neck', 18, '#ffb21e', 'c', ['cute', 'sporty']), I('bell', 'neck', 22, '#e8c35a', 'c', ['cute']),
    I('bowtie', 'neck', 28, '#8b5cf6', 'r', ['regal']), I('scarf', 'neck', 34, '#36b98a', 'r', ['sporty', 'cozy']), I('pearls', 'neck', 60, '#f3efe7', 'e', ['regal', 'shiny']),
    I('whistle', 'neck', 30, '#cfd8dc', 'r', ['sporty']), I('rosette', 'neck', 24, '#e3262f', 'c', ['sporty']),
    I('jersey', 'body', 35, '#ffb21e', 'c', ['sporty']), I('hoodie', 'body', 48, '#26304a', 'r', ['cozy', 'sporty']), I('cape', 'body', 70, '#c9183c', 'e', ['regal', 'shiny', 'silly']),
    I('vest', 'body', 30, '#2b6f5a', 'c', ['cozy']), I('bib', 'body', 16, '#c6f432', 'c', ['sporty']), I('raincoat', 'body', 40, '#ffd23f', 'r', ['cozy', 'sporty']),
    I('backpack', 'back', 26, '#3a6fd8', 'c', ['cozy']), I('wings', 'back', 80, '#f4f1ea', 'e', ['cute', 'silly']), I('minihoop', 'back', 90, '#e8412c', 'e', ['sporty', 'silly']),
    I('sneakers', 'feet', 40, '#f5f5f5', 'r', ['sporty']), I('wrist', 'feet', 14, '#ff7a1f', 'c', ['sporty']), I('socks', 'feet', 16, '#f1f1ee', 'c', ['sporty', 'cozy']),
    I('tailbow', 'tail', 12, '#ff8fb1', 'c', ['cute']), I('tailrings', 'tail', 16, '#6bd490', 'c', ['silly', 'cute']), I('tailflag', 'tail', 28, '#3be3ff', 'r', ['sporty']),
    I('bone', 'toy', 12, '#efe6da', 'c', ['cozy']), I('ball', 'toy', 16, '#e2731b', 'c', ['sporty']), I('teddy', 'toy', 34, '#b9793f', 'r', ['cute', 'cozy']),
    I('foamfinger', 'toy', 26, '#ffd23f', 'c', ['silly', 'sporty']), I('cone', 'toy', 14, '#ff7a1f', 'c', ['sporty']), I('minitrophy', 'toy', 60, '#e8c35a', 'e', ['regal', 'shiny']),
    // De temporada (Carrera+ idea 73): solo salen en el escaparate en su mes (0 = enero).
    I('santa', 'head', 18, '#d62828', 'r', ['cozy', 'silly'], { months: [11, 0] }), I('pumpkin', 'head', 16, '#ff7a1a', 'r', ['silly'], { months: [9] }),
    I('floatie', 'body', 14, '#3be3ff', 'c', ['silly', 'sporty'], { months: [6, 7] }), I('scarfwinter', 'neck', 15, '#9bd3ff', 'c', ['cozy'], { months: [0, 1] }),
    // De premio (no se compran): concursos de la mascota y logros de tu carrera.
    I('crown', 'head', 0, '#e8c35a', 'l', ['regal', 'shiny'], { prize: true, un: 'contest' }),
    I('star', 'head', 0, '#ffe27a', 'l', ['shiny'], { prize: true, un: 'regional' }),
    I('laurel', 'head', 0, '#6bd490', 'e', ['regal'], { prize: true, un: 'regional' }),
    I('ribbon', 'neck', 0, '#3a6fd8', 'r', ['shiny'], { prize: true, un: 'local' }),
    I('medal', 'neck', 0, '#f6c83a', 'e', ['shiny', 'regal'], { prize: true, un: 'national' }),
    I('gold', 'neck', 0, '#ffd24a', 'l', ['shiny', 'regal'], { prize: true, un: 'national' }),
    I('sash', 'body', 0, '#c9183c', 'l', ['regal', 'shiny'], { prize: true, un: 'national' }),
    I('cup', 'toy', 0, '#e8c35a', 'e', ['shiny'], { prize: true, un: 'wins3' }),
    I('ring', 'neck', 0, '#f6c83a', 'l', ['shiny', 'regal'], { prize: true, un: 'title' }),
    I('mvpmedal', 'neck', 0, '#ffe27a', 'e', ['shiny', 'regal'], { prize: true, un: 'mvp' }),
    I('goldshoes', 'feet', 0, '#f6c83a', 'l', ['sporty', 'shiny'], { prize: true, un: 'allstar' })
  ];
  const BY_ID = Object.fromEntries(ITEMS.map(i => [i.id, i]));
  // Comida, cuidado y juguetes (dinero del juego). Los juguetes son para siempre.
  const SUPPLIES = [
    { id: 'food_prem', kind: 'food', price: 600, qty: 3 },
    { id: 'treats', kind: 'food', price: 250, qty: 5 },
    { id: 'toy_ball', kind: 'toy', price: 400 },
    { id: 'toy_frisbee', kind: 'toy', price: 600 },
    { id: 'toy_rope', kind: 'toy', price: 300 },
    { id: 'toy_plush', kind: 'toy', price: 500 }
  ];
  // Decoración de su rincón. fixed: viene de serie; un: se gana en los concursos.
  const DECOR = [
    { id: 'bed', price: 0, fixed: true }, { id: 'bowl_food', price: 0, fixed: true }, { id: 'bowl_water', price: 0, fixed: true },
    { id: 'toybox', price: 1500 }, { id: 'hoop', price: 4500 }, { id: 'poster', price: 1000 }, { id: 'pennant', price: 600 },
    { id: 'plant', price: 700 }, { id: 'rug', price: 1900 }, { id: 'lamp', price: 1300 },
    { id: 'trophy_local', un: 'local' }, { id: 'trophy_regional', un: 'regional' }, { id: 'trophy_national', un: 'national' }
  ];
  // Rutas: paseos necesarios para abrirlas (min), energía y longitud. Cada ruta descansa 2,5 h entre paseos.
  const ROUTES = {
    park: { min: 0, energy: 18, len: 180 },
    barrio: { min: 0, energy: 14, len: 160 },
    training: { min: 1, energy: 22, len: 200 },
    arena: { min: 3, energy: 20, len: 200 }
  };
  const WALK_COOLDOWN = 2.5 * H;
  // Concursos: inscripción, premio [estilo, dinero] al 1.º, horquilla de rivales y categoría que hay que ganar antes.
  const CONTESTS = {
    local: { fee: 300, prize: [20, 1500], rivals: [28, 46], need: null },
    regional: { fee: 900, prize: [35, 3500], rivals: [48, 66], need: 'local' },
    national: { fee: 3000, prize: [60, 9000], rivals: [66, 86], need: 'regional' }
  };
  const CONTEST_COOLDOWN = 20 * H;
  const THEMES = ['sporty', 'cute', 'cozy', 'regal', 'silly', 'shiny'];
  const TAGS = ['sporty', 'cute', 'cozy', 'regal', 'silly', 'shiny', 'brave'];
  const ZONES = ['head', 'chin', 'back', 'belly', 'ears', 'cheek'];
  const TOYS = ['toy_ball', 'toy_frisbee', 'toy_rope', 'toy_plush'];
  const PERS = ['act', 'aff', 'cur', 'ind', 'glu'];
  const TRAITS = ['active', 'affectionate', 'curious', 'independent', 'glutton'];
  const TRAIT_OF = { act: 'active', aff: 'affectionate', cur: 'curious', ind: 'independent', glu: 'glutton' };
  const BIAS = { dog: { act: 0.25, aff: 0.2 }, cat: { ind: 0.3, cur: 0.15 }, bunny: { aff: 0.15, act: -0.1 }, hamster: { act: 0.2, glu: 0.25 }, hedgehog: { ind: 0.1, cur: 0.2 },
    fennec: { act: 0.3, cur: 0.2 }, capybara: { act: -0.3, aff: 0.25 }, iguana: { ind: 0.3, act: -0.2 }, parrot: { cur: 0.3, act: 0.15 }, python: { ind: 0.3, act: -0.25 },
    turtle: { act: -0.35, glu: 0.2 }, fish: { cur: 0.1 }, tarantula: { ind: 0.35, act: -0.15 } };
  const NEEDS = ['hunger', 'thirst', 'hygiene', 'energy', 'fun', 'affection'];
  const DECAY = { hunger: 3.6, thirst: 4.4, hygiene: 1.1, energy: 2.6, fun: 3.2, affection: 2.2 }; // por hora despierta
  const ACTIONS = ['feed', 'water', 'bath', 'brush', 'pat', 'cuddle', 'play', 'walk', 'train', 'reward', 'sleep', 'wake', 'watch', 'photo', 'spa', 'home'];
  const CARE_ACTIONS = {
    pat: { no: ['fish', 'tarantula'] },
    brush: { only: ['dog', 'cat', 'bunny', 'hamster', 'fennec', 'capybara', 'parrot'] },
    watch: { only: ['fish', 'turtle', 'iguana', 'python', 'tarantula', 'capybara', 'cat'] },
    photo: {},
    spa: { only: ['dog', 'cat', 'bunny', 'hamster', 'hedgehog', 'fennec', 'capybara', 'parrot'] },
    home: { only: ['fish', 'turtle', 'iguana', 'python', 'tarantula', 'hamster'] },
    speak: { only: ['parrot'] }
  };
  const REWARD_WINDOW = 3000; // ms para premiar tras un acierto (en el fútbol, 2,5 s)
  const WEEKS_PER_SEASON = 34;
  const PER_WEEK = 3; // compatibilidad con partidas antiguas (ya no hay límite de cuidados por semana)

  // ---------- utilidades de reloj ----------
  function dayKey(t) { const d = new Date(t); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); }
  function hourOf(t) { const d = new Date(t); return d.getHours() + d.getMinutes() / 60; }
  function hash(s) { let h = 2166136261; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function seeded(seed) { let x = hash(seed) || 1; return () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; }; }

  function stageOf(pet) { const s = (pet.ageWeeks || 0) / WEEKS_PER_SEASON; return s < 1 ? 'baby' : s < 3 ? 'young' : s < 10 ? 'adult' : 'senior'; }
  function stageIdx(pet) { return ['baby', 'young', 'adult', 'senior'].indexOf(stageOf(pet)); }
  function careAllowed(pet, action) {
    const c = CARE_ACTIONS[action]; if (!c) return false;
    if (c.no && c.no.includes(pet.species)) return false;
    if (c.only && !c.only.includes(pet.species)) return false;
    return true;
  }
  function coatOf(pet) { return COATS.find(c => c.id === (pet && pet.coat)) || COATS[0]; }
  function coatOpen(pet, id) {
    const c = COATS.find(x => x.id === id); if (!c) return false;
    if (!c.lock) return true;
    const wins = (pet && pet.contests && pet.contests.wins) || {};
    if (c.lock === 'regional') return (wins.regional || 0) + (wins.national || 0) > 0;
    if (c.lock === 'national') return (wins.national || 0) > 0;
    return false;
  }
  function bgOf(pet) { return BACKGROUNDS.find(b => b.id === (pet && pet.bg)) || BACKGROUNDS[0]; }
  function cleanName(name) { return String(name || '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 20); }
  function rngFor(state, tag) { const pet = state.pet; pet.seq = (pet.seq || 0) + 1; return RNG.create(state.seed + ':pet:' + state.year + ':' + state.week + ':' + tag + ':' + pet.seq); }
  function trickOf(id) { return TRICKS.find(t => t.id === id) || null; }
  function tierOf(m) { return m >= 80 ? 3 : m >= 40 ? 2 : m > 0 ? 1 : 0; }
  function learned(pet) { return TRICKS.filter(t => (pet.tricks[t.id] || 0) >= 80); }
  function known(pet) { return TRICKS.filter(t => (pet.tricks[t.id] || 0) >= 40).map(t => t.id); }
  function trickOk(pet, id) {
    const t = trickOf(id); if (!t) return false;
    if (t.bond && pet.bond < t.bond) return false;
    if (t.senior && stageOf(pet) !== 'senior') return false; // truco de abuelo: solo con canas
    if (t.ball && NO_BALL.includes(pet.species)) return false;
    if (pet.species === 'fish' && FISH_NO.includes(id)) return false;
    return true;
  }
  function remember(state, key, extra) {
    const pet = state.pet; pet.album = pet.album || [];
    if (pet.album.some(m => m.key === key && (!extra || m.x === extra))) return false;
    pet.album.push({ key, x: extra || null, year: state.year, week: state.week });
    if (pet.album.length > 30) pet.album.shift();
    return true;
  }

  // ---------- personalidad y gustos (de la semilla) ----------
  function persona(species, seed) {
    const r = seeded(seed), b = BIAS[species] || {}, p = {};
    for (const x of PERS) p[x] = Math.round(clamp(0.2 + r() * 0.6 + (b[x] || 0), 0.05, 0.95) * 100) / 100;
    const t1 = TAGS[Math.floor(r() * TAGS.length)]; let t2 = TAGS[Math.floor(r() * TAGS.length)];
    if (t2 === t1) t2 = TAGS[(TAGS.indexOf(t1) + 3) % TAGS.length];
    const zi = Math.floor(r() * ZONES.length);
    return { pers: p, likes: { zone: ZONES[zi], hate: ZONES[(zi + 1 + Math.floor(r() * 5)) % ZONES.length], toy: TOYS[Math.floor(r() * TOYS.length)], food: r() < 0.6 ? 'food_prem' : 'basic', tag: t1, ntag: t2 } };
  }
  function mainTrait(pers) { let best = 'aff', bv = -1; for (const x of PERS) if ((pers[x] || 0) > bv) { bv = pers[x]; best = x; } return TRAIT_OF[best]; }

  // ---------- estado y migración ----------
  function fresh(state, species, name) {
    const seed = String(state.seed) + ':pet:' + species + ':' + name, P = persona(species, seed);
    return { v: 2, species, name, seed, coat: 'nat', bg: 'none', hunger: 80, thirst: 80, hygiene: 90, energy: 85, fun: 70, affection: 60, happiness: 70, bond: 40,
      pers: P.pers, likes: P.likes, trait: mainTrait(P.pers), t: 0, tmax: 0, sleep: 0, boost: 0, debt: 0, shine: 0, dirt: 0, missed: 0, fails: 0, lose: 0,
      bd: null, zones: {}, found: {}, seen: {}, tricks: {}, tm: {}, pend: null, owned: [], equipped: {}, inv: { food_prem: 1, treats: 3 }, toys: ['toy_ball'],
      decor: [], placed: { bed: true, bowl_food: true, bowl_water: true }, walkT: {}, contT: {}, walks: 0, ageWeeks: 0, quick: {}, seq: 0, album: [],
      stats: { walks: 0, baths: 0, meals: 0, tricks: 0, wins: 0, contests: 0, steps: 0 }, contests: { played: 0, won: 0, best: null, wins: {} },
      actionsLeft: PER_WEEK, last: { key: 'adopted' } };
  }
  // Partidas del formato anterior (necesidades por semana): se conserva todo y se completa lo nuevo.
  function migrate(state) {
    const pet = state.pet; if (!pet) return null;
    if (pet.v === 2) return pet;
    const nw = fresh(state, SPECIES[pet.species] ? pet.species : 'dog', pet.name || 'Pet');
    for (const k of ['coat', 'bg', 'bond', 'owned', 'equipped', 'inv', 'toys', 'album', 'contests', 'walks', 'ageWeeks', 'last', 'seq', 'quick']) if (pet[k] != null) nw[k] = pet[k];
    for (const k of NEEDS) if (Number.isFinite(pet[k])) nw[k] = pet[k];
    if (pet.thirst == null) nw.thirst = 80; if (pet.affection == null) nw.affection = 70;
    if (pet.fun == null) nw.fun = pet.happiness != null ? pet.happiness : 70;
    // el rasgo de antes manda: se refuerza esa faceta para que la mascota siga siendo la misma
    const facet = Object.keys(TRAIT_OF).find(k => TRAIT_OF[k] === pet.trait);
    if (facet) { nw.pers[facet] = 0.95; nw.trait = pet.trait; }
    // los trucos aprendidos pasan a «dominado»; los empezados conservan su progreso hasta «casi dominado»
    for (const [id, v] of Object.entries(pet.tricks || {})) if (trickOf(id)) { nw.tricks[id] = v >= 100 ? 85 : Math.min(60, v || 0); nw.tm[id] = { d: v >= 100 ? 3 : 1, ld: 0, lt: 0, today: 0 }; }
    nw.owned = (nw.owned || []).filter(id => BY_ID[id]);
    for (const s of Object.keys(nw.equipped || {})) if (!BY_ID[nw.equipped[s]] || !SLOTS.includes(s)) delete nw.equipped[s];
    nw.contests = Object.assign({ played: 0, won: 0, best: null, wins: {} }, nw.contests || {}); nw.contests.wins = nw.contests.wins || {};
    nw.stats.walks = nw.walks || 0; nw.stats.wins = nw.contests.won || 0; nw.stats.contests = nw.contests.played || 0; nw.stats.tricks = learned(nw).length;
    if (!COATS.some(c => c.id === nw.coat)) nw.coat = 'nat';
    if (!BACKGROUNDS.some(b => b.id === nw.bg)) nw.bg = 'none';
    nw.happiness = mood(nw);
    state.pet = nw;
    return nw;
  }

  // ---------- reloj real ----------
  function nowOf(pet, config) { const n = config && Number(config.now); return Number.isFinite(n) && n > 0 ? n : (pet.t || 0); }
  // Aplica el tiempo transcurrido. Devuelve las horas de ausencia.
  function tick(pet, now) {
    if (!pet || !now) return 0;
    if (!pet.t) { pet.t = now; pet.tmax = now; return 0; }
    if (now < pet.tmax - 10 * 60e3) {
      // reloj atrasado: no pasa el tiempo; si son más de 3 días (un reloj que iba adelantado), se acepta la hora nueva
      if (pet.tmax - now > 3 * DAY) { pet.tmax = now; pet.t = now; pet.back = 0; return 0; }
      pet.t = now; pet.back = 1; return 0;
    }
    const from = Math.max(pet.t, pet.back ? pet.tmax : pet.t); pet.back = 0;
    const hrs = (now - from) / H; if (hrs <= 0) { pet.t = now; return 0; }
    const away = hrs, cap = Math.min(hrs, CAP_H), p = pet.pers || {};
    pet.t = now; pet.tmax = Math.max(pet.tmax || 0, now);
    const calm = (SPECIES[pet.species] || {}).calm || 0;
    let left = cap, tt = now - cap * H;
    while (left > 1e-6) {
      const s = Math.min(0.5, left); left -= s; tt += s * H;
      const hr = hourOf(tt), night = hr >= 22.5 || hr < 7;
      if (!pet.sleep && (pet.energy < 12 || (night && pet.energy < 75 && hrs > 0.2))) pet.sleep = 1;
      if (pet.sleep && (pet.energy >= 98 || (!night && pet.energy > 70))) pet.sleep = 0;
      const f = pet.sleep ? 0.45 : 1;
      pet.hunger -= DECAY.hunger * s * f * (0.8 + (p.glu || 0.5) * 0.4);
      if (pet.species !== 'fish') pet.thirst -= DECAY.thirst * s * f;
      pet.hygiene -= DECAY.hygiene * s;
      pet.fun -= DECAY.fun * s * f * (0.7 + (p.act || 0.5) * 0.6) * (1 - calm * 0.3);
      pet.affection -= DECAY.affection * s * f * (0.7 + (p.aff || 0.5) * 0.6);
      pet.energy += pet.sleep ? 14 * s : -DECAY.energy * s * (0.7 + (p.act || 0.5) * 0.6);
      pet.boost = Math.max(0, (pet.boost || 0) - 6 * s);
      pet.debt = Math.max(0, (pet.debt || 0) - 0.15 * s);
      pet.shine = Math.max(0, (pet.shine || 0) - 0.02 * s);
      if (pet.hygiene < 45 && (pet.dirt || 0) < 1) pet.dirt = 1; if (pet.hygiene < 25 && pet.dirt < 2) pet.dirt = 2; if (pet.hygiene < 10) pet.dirt = 3;
      // ausencia: nunca baja de un mínimo (no enferma ni se va)
      const floor = away > 8 ? 18 : 6;
      for (const k of NEEDS) pet[k] = clamp(pet[k], floor, 100);
    }
    const low = NEEDS.filter(k => pet[k] < 25).length;
    if (low >= 3) pet.bond = clamp(pet.bond - 0.25 * Math.min(cap, 48) / 6, 5, 100);
    if (away > 20) pet.missed = 1;
    trickDecay(pet, now);
    pet.happiness = mood(pet);
    return away;
  }
  // Vista sin guardar: la mascota tal y como está ahora (para pintarla).
  function peek(pet, now) { if (!pet) return null; const c = JSON.parse(JSON.stringify(pet)); if (c.v === 2) tick(c, now); return c; }
  function mood(pet) {
    const m = pet.hunger * 0.2 + pet.thirst * 0.15 + pet.hygiene * 0.1 + pet.energy * 0.15 + pet.fun * 0.2 + pet.affection * 0.2;
    return Math.round(clamp(m + (pet.boost || 0) - (pet.debt || 0) * 4 + ((pet.bond || 0) - 50) * 0.08, 0, 100));
  }
  // Lo que le falta (sin números): necesidades por debajo de 35, la más urgente primero.
  function need(pet) { return NEEDS.filter(k => pet[k] < 35).sort((a, b) => pet[a] - pet[b]); }
  function expr(pet) {
    if (pet.sleep) return 'sleep';
    if (pet.missed) return 'sad';
    if (pet.energy < 20) return 'tired';
    const m = pet.happiness; return m > 80 ? 'happy' : m > 60 ? 'content' : m > 40 ? 'curious' : 'sad';
  }
  function wants(pet) { return !!pet && (need(pet).length >= 2 || !!pet.missed); }
  // Vínculo con rendimientos decrecientes en el día.
  function bond(pet, v, kind, now) {
    const dk = now ? dayKey(now) : 0; if (!pet.bd || pet.bd.d !== dk) pet.bd = { d: dk, k: {} };
    const used = pet.bd.k[kind] || 0, f = used < 3 ? 1 : used < 6 ? 0.5 : 0.15;
    pet.bd.k[kind] = used + 1;
    const g = v * f * (pet.bond > 85 ? 0.6 : 1);
    pet.bond = clamp(pet.bond + g, 5, 100);
    return g;
  }

  function adopt(state, config = {}, life) {
    if (state.pet) throw new Error('already has a pet');
    const species = SPECIES[config.species] ? config.species : 'dog';
    if (SPECIES[species].exotic) { if (!life || life.cash < EXOTIC_COST) throw new Error('not enough cash'); life.cash -= EXOTIC_COST; }
    const DEF = { dog: 'Rebote', cat: 'Triple', bunny: 'Saltitos', hamster: 'Pívot', turtle: 'Reloj', fish: 'Swish', parrot: 'Speaker', hedgehog: 'Tapón', fennec: 'Alley', capybara: 'Zen', iguana: 'Lento', python: 'Mamba', tarantula: 'Viuda' };
    const name = cleanName(config.name) || DEF[species];
    state.pet = fresh(state, species, name);
    const now = nowOf(state.pet, config); if (now) { state.pet.t = now; state.pet.tmax = now; }
    remember(state, 'adopted');
    return state.pet;
  }

  // ---------- trucos ----------
  function trickTry(state, pet, id, now) {
    if (!trickOk(pet, id)) throw new Error('this pet cannot learn that trick');
    if (pet.energy < 10) return { r: 'tired' };
    const t = trickOf(id), m = (pet.tricks[id] || 0) / 100, md = pet.happiness / 100, ene = pet.energy / 100, age = [0.8, 1.1, 1, 0.85][stageIdx(pet)];
    let p = (0.12 + m * 0.78) * (0.6 + md * 0.4) * (0.75 + ene * 0.25) * age / Math.max(0.6, t.d) + (pet.fails || 0) * 0.07; // racha de fallos: ayuda oculta
    p = clamp(p, 0.05, 0.97);
    const dis = clamp(0.18 - m * 0.15 + ((pet.pers || {}).cur - 0.5) * 0.12 + (1 - md) * 0.1, 0.02, 0.35);
    const rng = rngFor(state, 'trick:' + id), x = rng.float();
    let r; const kn = known(pet).filter(q => q !== id);
    if (x < p) r = 'ok'; else if (x < p + dis) r = 'distracted'; else if (m > 0.25 && x < p + dis + 0.18) r = 'half'; else if (kn.length && x < p + dis + 0.3) r = 'other'; else r = 'fall';
    pet.energy = clamp(pet.energy - 1.2, 0, 100);
    pet.fails = r === 'ok' ? 0 : Math.min(5, (pet.fails || 0) + 1);
    const other = r === 'other' ? kn[rng.int(0, kn.length - 1)] : null;
    pet.pend = { k: id, r, t: now };
    return { r, other };
  }
  // Premio: si llega a tiempo tras un acierto fija el aprendizaje; sin días distintos de práctica no pasa de «casi dominado».
  function reward(state, pet, kind, now) {
    const pd = pet.pend; if (!pd) return { ok: false };
    pet.pend = null;
    const st = pet.tm[pd.k] || (pet.tm[pd.k] = { d: 0, ld: 0, lt: 0, today: 0 });
    const win = !now || !pd.t || now - pd.t <= REWARD_WINDOW, good = pd.r === 'ok' ? 1 : pd.r === 'half' ? 0.4 : 0;
    const treat = kind === 'treat' && (pet.inv.treats || 0) > 0;
    if (!good) { if (treat) pet.debt = (pet.debt || 0) + 0.3; return { ok: true, wasted: true, k: pd.k }; }
    const dk = now ? dayKey(now) : (st.ld || 0) + 1, newDay = dk > (st.ld || 0) && (!now || now - (st.lt || 0) > 6 * H);
    if (newDay) { st.d = (st.d || 0) + 1; st.ld = dk; st.lt = now || 0; st.today = 0; }
    const capDay = 22 + st.d * 6, left = Math.max(0, capDay - (st.today || 0));
    const ceil = st.d >= 3 ? 100 : st.d >= 2 ? 79 : 60;
    const g = Math.min(left, (win ? 7 : 2.5) * good * (treat ? 1.3 : 1) * (0.7 + pet.bond / 200));
    const before = pet.tricks[pd.k] || 0;
    pet.tricks[pd.k] = Math.round(clamp(before + g, 0, Math.max(ceil, before)) * 10) / 10;
    st.today = (st.today || 0) + (pet.tricks[pd.k] - before); st.last = now || st.last || 0; st.lost = 0;
    if (treat) { pet.inv.treats--; pet.boost = clamp((pet.boost || 0) + 3, 0, 30); }
    bond(pet, win ? 0.8 : 0.3, 'trick', now);
    const up = tierOf(pet.tricks[pd.k]) > tierOf(before);
    if (up && tierOf(pet.tricks[pd.k]) === 3) { pet.stats.tricks++; remember(state, 'trick', pd.k); }
    return { ok: true, k: pd.k, gain: pet.tricks[pd.k] - before, tier: tierOf(pet.tricks[pd.k]), up, capped: pet.tricks[pd.k] >= ceil && ceil < 100, late: !win };
  }
  function trickDecay(pet, now) {
    for (const [id, st] of Object.entries(pet.tm || {})) {
      if (!st.last || pet.tricks[id] == null) continue;
      const days = (now - st.last) / DAY; if (days < 10) continue;
      const m = pet.tricks[id], floor = m >= 80 ? 70 : m >= 40 ? 35 : 0, loss = Math.min(m - floor, (days - 10) * 0.8 - (st.lost || 0));
      if (loss > 0) { pet.tricks[id] = Math.round((m - loss) * 10) / 10; st.lost = (st.lost || 0) + loss; }
    }
  }

  // ---------- accesorios, tienda diaria y decoración ----------
  function accLike(pet, id) {
    const it = BY_ID[id]; if (!it || !it.tags || !pet.likes) return 0;
    if (it.tags.includes(pet.likes.tag)) return 1;
    if (it.tags.includes(pet.likes.ntag)) return -1;
    return 0;
  }
  function stock(pet, now) {
    const pool = ITEMS.filter(i => !i.prize && !i.months).map(i => i.id), r = seeded('shop' + dayKey(now || 1) + ':' + (pet ? pet.seed : '')), out = [];
    while (out.length < 6 && pool.length) out.push(pool.splice(Math.floor(r() * pool.length), 1)[0]);
    // Piezas de temporada: en su mes ocupan el último hueco del escaparate.
    const month = new Date(now || 1).getMonth(), seasonal = ITEMS.filter(i => i.months && i.months.includes(month));
    if (seasonal.length) out[out.length - 1] = seasonal[Math.floor(r() * seasonal.length)].id;
    return out;
  }

  // ---------- paseos ----------
  function routeOk(pet, k) { const R = ROUTES[k]; return !!R && SPECIES[pet.species].walks && (pet.stats.walks || 0) >= R.min; }
  function walkReady(pet, k, now) { return !now || now - ((pet.walkT || {})[k] || 0) > WALK_COOLDOWN; }
  function walkPlan(pet, k, now) {
    const r = seeded(k + ':' + pet.seed + ':' + dayKey(now || 1) + ':' + (pet.stats.walks || 0)), n = 4 + Math.floor(r() * 3), out = [];
    const kinds = ['find', 'find', 'pet', 'fan', 'sniff', 'puddle', 'bench'];
    if (k === 'training') kinds.push('ball', 'ball'); if (k === 'arena') kinds.push('fan', 'fan', 'ball');
    for (let i = 0; i < n; i++) out.push({ k: kinds[Math.floor(r() * kinds.length)], s: Math.floor(r() * 1e6) });
    return out;
  }

  // ---------- acciones ----------
  function act(state, life, config = {}) {
    const pet = migrate(state);
    if (!pet) throw new Error('no pet');
    const action = config.action;
    if (!ACTIONS.includes(action)) throw new Error('unknown pet action');
    const now = nowOf(pet, config);
    tick(pet, now);
    const sp = SPECIES[pet.species];
    const asleep = pet.sleep && !['wake', 'pat', 'photo', 'watch', 'cuddle', 'sleep'].includes(action);
    if (asleep) { pet.last = { key: 'asleep' }; return pet.last; }
    const out = { key: action };
    if (action === 'feed') {
      const kind = config.premium ? 'food_prem' : config.food || 'basic';
      if (kind !== 'treats' && pet.hunger > 92) { pet.last = { key: 'full' }; return pet.last; }
      if (kind !== 'basic') {
        if ((pet.inv[kind] || 0) > 0) pet.inv[kind]--;
        else if (kind === 'food_prem' && life.cash >= 300) life.cash -= 300;
        else throw new Error('not enough cash');
      }
      const fav = pet.likes.food === kind;
      const gain = kind === 'food_prem' ? 60 : kind === 'treats' ? 8 : 38;
      pet.hunger = clamp(pet.hunger + gain, 0, 100);
      const md = kind === 'food_prem' ? 6 : kind === 'treats' ? 14 : 0;
      if (md) pet.boost = clamp((pet.boost || 0) + md * (fav ? 1.4 : 1), 0, 30);
      if (kind === 'treats') pet.debt = (pet.debt || 0) + (pet.hunger > 85 ? 1.5 : 1);
      pet.stats.meals++; bond(pet, kind === 'treats' ? 1.2 : 1.8, 'feed', now); pet.missed = 0;
      out.key = fav ? 'feedFav' : kind === 'food_prem' ? 'feedPremium' : kind === 'treats' ? 'feedTreat' : 'feed';
      if (fav && remember(state, 'favFood', kind)) pet.found.food = kind;
    } else if (action === 'water') {
      if (pet.species === 'fish' || pet.thirst > 95) { pet.last = { key: 'waterAgain' }; return pet.last; }
      pet.thirst = 100; bond(pet, 0.8, 'water', now);
    } else if (action === 'bath') {
      const hates = (pet.pers.ind > 0.65 && pet.species !== 'dog') || pet.species === 'cat';
      pet.hygiene = 100; pet.dirt = 0; pet.stats.baths++;
      bond(pet, hates ? 0.8 : 2, 'bath', now); if (hates) pet.fun = clamp(pet.fun - 8, 0, 100);
      out.key = pet.species === 'fish' ? 'bathFish' : hates ? 'bathCat' : 'bath';
    } else if (action === 'brush') {
      if (!careAllowed(pet, 'brush')) throw new Error('this pet does not need brushing');
      if ((pet.shine || 0) >= 0.95) { pet.last = { key: 'brushAgain' }; return pet.last; }
      pet.shine = clamp((pet.shine || 0) + 0.35, 0, 1); pet.hygiene = clamp(pet.hygiene + 2, 0, 100); pet.affection = clamp(pet.affection + 3, 0, 100);
      bond(pet, 1, 'brush', now);
      out.key = pet.shine >= 0.95 ? 'brushShine' : 'brush';
    } else if (action === 'pat') {
      if (!careAllowed(pet, 'pat')) throw new Error('this pet does not like pats');
      const zone = ZONES.includes(config.zone) ? config.zone : 'head', kind = config.kind === 'rough' ? 'rough' : 'pat';
      if (pet.sleep) { pet.last = { key: 'sleepy' }; return pet.last; }
      pet.zones[zone] = (pet.zones[zone] || 0) + 1; out.zone = zone;
      if (zone === pet.likes.hate) { pet.fun = clamp(pet.fun - 2, 0, 100); out.key = 'patHate'; pet.found.hate = zone; }
      else if (kind === 'rough') {
        if (pet.pers.act > 0.62) { pet.fun = clamp(pet.fun + 2, 0, 100); bond(pet, 0.1, 'touch', now); out.key = 'patPlayful'; }
        else { pet.affection = clamp(pet.affection - 1, 0, 100); pet.fun = clamp(pet.fun - 1, 0, 100); out.key = 'patRough'; }
      } else {
        const love = zone === pet.likes.zone;
        pet.affection = clamp(pet.affection + (love ? 4.5 : 2) * 3, 0, 100); pet.missed = 0;
        bond(pet, love ? 0.6 : 0.3, 'touch', now);
        if (love) { out.key = 'patLove'; if (!pet.found.zone) { pet.found.zone = zone; out.found = true; remember(state, 'favZone', zone); } }
        else out.key = pet.affection > 95 && pet.pers.ind > 0.5 ? 'patEnough' : 'pat';
      }
    } else if (action === 'cuddle') {
      if (pet.sleep) { pet.last = { key: 'sleepy' }; return pet.last; }
      pet.affection = clamp(pet.affection + 12 + (pet.pers.aff > 0.6 ? 5 : 0), 0, 100); pet.missed = 0;
      bond(pet, pet.pers.ind > 0.7 ? 0.4 : 1.2, 'cuddle', now);
      out.key = pet.pers.ind > 0.7 ? 'cuddleShy' : 'cuddle';
    } else if (action === 'play') {
      if (pet.energy < 12) { pet.last = { key: 'tooTired' }; return pet.last; }
      const toy = config.toy && pet.toys.includes(config.toy) ? config.toy : null, fav = !!toy && pet.likes.toy === toy, good = pet.energy > 40;
      pet.fun = clamp(pet.fun + (good ? 12 : 6) * (fav ? 1.5 : 1) * (toy ? 1.2 : 1), 0, 100); pet.energy = clamp(pet.energy - 3 - (toy ? 1 : 0), 0, 100); pet.hygiene = clamp(pet.hygiene - 1, 0, 100);
      bond(pet, fav ? 1.2 : 0.7, 'play', now); pet.missed = 0;
      out.key = fav ? 'playFav' : toy ? 'playToy' : 'play'; out.toy = toy;
      if (toy) remember(state, 'toy', toy);
      if (fav) pet.found.toy = toy;
    } else if (action === 'walk') {
      if (!sp.walks) throw new Error('this pet does not walk');
      const route = ROUTES[config.route] ? config.route : 'park', R = ROUTES[route];
      if (!routeOk(pet, route)) throw new Error('route locked');
      if (!walkReady(pet, route, now)) { pet.last = { key: 'walkRest', route }; return pet.last; }
      if (pet.energy < 15) { pet.last = { key: 'tooTired' }; return pet.last; }
      const events = walkPlan(pet, route, now).map(e => {
        const x = seeded('find' + e.s)();
        if (e.k === 'find') {
          if (x < 0.06) { const pool = stock(pet, now).filter(id => !pet.owned.includes(id) && BY_ID[id].cost <= 30); if (pool.length) { pet.owned.push(pool[0]); return { k: 'acc', id: pool[0] }; } }
          if (x < 0.45) { pet.inv.treats = (pet.inv.treats || 0) + 1; return { k: 'treat' }; }
          if (x < 0.7) { life.cash += 150; return { k: 'coin', v: 150 }; }
          return { k: 'stick' };
        }
        if (e.k === 'fan') return { k: 'fan' };
        if (e.k === 'puddle') return { k: 'puddle' };
        return { k: e.k };
      });
      const fans = events.filter(e => e.k === 'fan').length, mud = events.some(e => e.k === 'puddle') && seeded('mud' + pet.seed + now)() < 0.5;
      pet.walkT[route] = now || 1; pet.walks++; pet.stats.walks++; pet.stats.steps += R.len * 8;
      pet.energy = clamp(pet.energy - R.energy, 0, 100); pet.fun = clamp(pet.fun + 30, 0, 100); pet.affection = clamp(pet.affection + 10, 0, 100);
      if (mud) { pet.hygiene = clamp(pet.hygiene - 25, 0, 100); pet.dirt = Math.max(pet.dirt || 0, 2); } else pet.hygiene = clamp(pet.hygiene - 8, 0, 100);
      if (fans >= 2) life.fans = clamp((life.fans || 0) + 1, -30, 30);
      bond(pet, 3, 'walk', now); pet.missed = 0;
      remember(state, 'route', route);
      out.key = 'walk'; out.route = route; out.events = events.map(e => e.k === 'acc' ? 'acc:' + e.id : e.k); out.mud = mud;
    } else if (action === 'train') {
      if (!trickOf(config.trick)) throw new Error('unknown trick');
      const res = trickTry(state, pet, config.trick, now);
      out.key = 'try_' + res.r; out.trick = config.trick; out.other = res.other || null;
    } else if (action === 'reward') {
      const pd = pet.pend, res = reward(state, pet, config.kind, now);
      if (!res.ok) { pet.last = { key: 'rewardNone' }; return pet.last; }
      out.trick = res.k || (pd && pd.k);
      out.key = res.wasted ? 'rewardWasted' : res.up && res.tier === 3 ? 'trickLearned' : res.capped ? 'rewardCapped' : res.late ? 'rewardLate' : 'rewardGood';
    } else if (action === 'sleep') {
      if (pet.energy > 85) { pet.last = { key: 'notSleepy' }; return pet.last; }
      pet.sleep = 1; out.key = 'sleep';
    } else if (action === 'wake') {
      pet.sleep = 0; pet.missed = 0; out.key = 'wake';
    } else if (action === 'watch') {
      if (!careAllowed(pet, 'watch')) throw new Error('this pet is too restless to watch');
      pet.fun = clamp(pet.fun + 6, 0, 100); pet.affection = clamp(pet.affection + 8, 0, 100); bond(pet, 0.8, 'watch', now);
    } else if (action === 'photo') {
      const looks = Object.keys(pet.equipped || {}).length;
      pet.album.push({ key: 'photo', x: String(looks), year: state.year, week: state.week, eq: Object.assign({}, pet.equipped), ex: expr(pet), st: stageOf(pet) });
      if (pet.album.length > 30) pet.album.shift();
      if (!pet.quick.photo) { pet.quick.photo = true; life.style = (life.style || 0) + Math.max(1, Math.round(2 * (1 + looks * 0.2))); if (looks >= 3) life.fans = clamp((life.fans || 0) + 1, -30, 30); }
      bond(pet, 0.5, 'photo', now);
      out.key = looks ? 'photoLook' : 'photo'; out.x = looks;
    } else if (action === 'spa') {
      if (!careAllowed(pet, 'spa')) throw new Error('this pet is not for the spa');
      if (life.cash < SPA_COST) throw new Error('not enough cash');
      life.cash -= SPA_COST; pet.hygiene = 100; pet.dirt = 0; pet.shine = 1; pet.affection = clamp(pet.affection + 10, 0, 100); bond(pet, 2, 'spa', now);
    } else if (action === 'home') {
      if (!careAllowed(pet, 'home')) throw new Error('this pet does not need a terrarium');
      pet.hygiene = clamp(pet.hygiene + 35, 0, 100); pet.dirt = 0; pet.fun = clamp(pet.fun + 8, 0, 100); bond(pet, 1, 'home', now);
    }
    pet.happiness = mood(pet);
    pet.last = out;
    return out;
  }

  // ---------- concursos: estilo (tema del día) o trucos ----------
  function contestOpen(pet, tier) { const c = CONTESTS[tier]; return !!c && (!c.need || (pet.contests.wins[c.need] || 0) > 0); }
  function contestReady(pet, tier, now) { return !now || now - ((pet.contT || {})[tier] || 0) > CONTEST_COOLDOWN; }
  function contestTheme(tier, now) { return THEMES[hash(tier + dayKey(now || 1)) % THEMES.length]; }
  function styleScore(pet, theme) {
    const eq = Object.values(pet.equipped || {}).filter(id => BY_ID[id]);
    let s = 0;
    for (const id of eq) { const it = BY_ID[id]; s += it.tags.includes(theme) ? 14 : 4; s += { c: 0, r: 3, e: 6, l: 9 }[it.rarity] || 0; if (accLike(pet, id) < 0) s -= 6; }
    s += Math.min(eq.length, 4) * 3 + pet.hygiene * 0.15 + (pet.shine || 0) * 12 + pet.happiness * 0.08;
    return Math.round(clamp(s, 0, 100));
  }
  function bestTricks(pet) { return TRICKS.filter(t => trickOk(pet, t.id) && (pet.tricks[t.id] || 0) > 0).sort((a, b) => (pet.tricks[b.id] || 0) * b.d - (pet.tricks[a.id] || 0) * a.d).slice(0, 3).map(t => t.id); }
  function trickScore(pet, picks, results) {
    let s = 0;
    picks.forEach((k, i) => { const t = trickOf(k), m = pet.tricks[k] || 0, ok = results ? results[i] : 'ok'; s += (ok === 'ok' ? 1 : ok === 'half' ? 0.45 : 0.1) * (m / 100) * 26 * (t ? t.d : 1); });
    s += pet.happiness * 0.08 + pet.bond * 0.06;
    return Math.round(clamp(s, 0, 100));
  }
  function contest(state, life, config = {}) {
    const pet = migrate(state);
    if (!pet) throw new Error('no pet');
    const now = nowOf(pet, config); tick(pet, now);
    const tier = CONTESTS[config.tier] ? config.tier : 'local', C = CONTESTS[tier], cat = config.cat === 'tricks' ? 'tricks' : 'style';
    if (!contestOpen(pet, tier)) throw new Error('contest locked');
    if (!contestReady(pet, tier, now)) throw new Error('contest not available yet');
    if (pet.sleep) throw new Error('pet is asleep');
    if (life.cash < C.fee) throw new Error('not enough cash');
    life.cash -= C.fee;
    const rng = rngFor(state, 'contest:' + tier), theme = contestTheme(tier, now);
    let score, picks = [];
    if (cat === 'style') score = styleScore(pet, theme);
    else {
      picks = bestTricks(pet);
      const res = picks.map(k => { const m = (pet.tricks[k] || 0) / 100, p = clamp(0.2 + m * 0.75 + (pet.happiness - 50) / 400, 0.05, 0.97), x = rng.float(); return x < p ? 'ok' : x < p + 0.2 ? 'half' : 'fall'; });
      score = trickScore(pet, picks, res); picks = picks.map((k, i) => k + ':' + res[i]);
    }
    const fame = Math.round(((SPECIES[pet.species] || {}).fame || 0) * 2);
    score = Math.round(clamp(score + fame, 0, 100));
    const soft = Math.min(3, pet.lose || 0) * 3, rivals = [];
    for (let i = 0; i < 5; i++) rivals.push(Math.round(C.rivals[0] + rng.float() * (C.rivals[1] - C.rivals[0]) - soft));
    rivals.sort((a, b) => b - a);
    const place = 1 + rivals.filter(r => r > score).length;
    pet.contT[tier] = now || 1; pet.contests.played++; pet.stats.contests++;
    pet.contests.best = pet.contests.best == null ? place : Math.min(pet.contests.best, place);
    const k = place === 1 ? 1 : place === 2 ? 0.35 : place === 3 ? 0.15 : 0;
    const prize = { style: Math.max(place <= 3 ? 1 : 0, Math.round(C.prize[0] * k)), cash: Math.round(C.prize[1] * k) };
    life.style += prize.style; life.cash += prize.cash;
    const unlocked = [];
    if (place === 1) {
      pet.lose = 0; pet.contests.won++; pet.stats.wins++; pet.contests.wins[tier] = (pet.contests.wins[tier] || 0) + 1;
      const grant = id => { if (!pet.owned.includes(id)) { pet.owned.push(id); unlocked.push(id); } };
      grant('crown');
      if (tier === 'local') grant('ribbon');
      if (tier === 'regional') { grant('star'); grant('laurel'); }
      if (tier === 'national') { grant('medal'); grant('gold'); grant('sash'); }
      if (pet.contests.won >= 3) grant('cup');
      const tro = 'trophy_' + tier; if (!pet.decor.includes(tro)) { pet.decor.push(tro); pet.placed[tro] = true; unlocked.push(tro); }
      bond(pet, 4, 'contest', now); life.fans = clamp((life.fans || 0) + 1, -30, 30);
      remember(state, 'contestWin', tier);
    } else { pet.lose = (pet.lose || 0) + 1; bond(pet, 1.5, 'contest', now); }
    pet.fun = clamp(pet.fun + (place === 1 ? 15 : place <= 3 ? 6 : -4), 0, 100);
    pet.energy = clamp(pet.energy - 12, 0, 100);
    pet.happiness = mood(pet);
    pet.last = { key: 'contest' + Math.min(place, 4), tier };
    return { score, rivals, place, prize, tier, cat, theme, picks, unlocked };
  }
  // Clase de habla del loro: la recompensa, una vez por semana; grabar y escuchar, siempre.
  function speak(state, config = {}) {
    const pet = migrate(state);
    if (!pet) throw new Error('no pet');
    if (!careAllowed(pet, 'speak')) throw new Error('this pet cannot talk');
    const now = nowOf(pet, config); tick(pet, now);
    const first = !pet.quick.speak;
    pet.quick.speak = true;
    if (first) {
      pet.fun = clamp(pet.fun + 12, 0, 100); pet.affection = clamp(pet.affection + 10, 0, 100); pet.bond = clamp(pet.bond + 3, 0, 100);
      remember(state, 'speak'); pet.last = { key: 'speak' };
    } else pet.last = { key: 'speakAgain' };
    pet.happiness = mood(pet);
    return { first, key: pet.last.key, bond: pet.bond };
  }
  function rename(state, name) {
    const pet = migrate(state); const clean = cleanName(name);
    if (!pet) throw new Error('no pet');
    if (!clean) throw new Error('empty name');
    pet.name = clean; pet.last = { key: 'renamed' };
    return clean;
  }
  function setCoat(state, id) {
    const pet = migrate(state); const c = COATS.find(x => x.id === id);
    if (!pet || !c) throw new Error('unknown coat');
    if (!coatOpen(pet, id)) throw new Error('coat locked');
    pet.coat = id; pet.last = { key: 'coat' };
    return c;
  }
  function setBg(state, id) {
    const pet = migrate(state); const b = BACKGROUNDS.find(x => x.id === id);
    if (!pet || !b) throw new Error('unknown background');
    pet.bg = id; pet.last = { key: 'bg' };
    return b;
  }
  // Accesorios: solo los del escaparate de hoy (seis piezas que cambian cada día).
  function buy(state, life, itemId, config = {}) {
    const pet = migrate(state); const item = BY_ID[itemId];
    if (!pet || !item || item.prize) throw new Error('unknown pet item');
    if (pet.owned.includes(itemId)) throw new Error('already owned');
    const now = nowOf(pet, config);
    if (now && !stock(pet, now).includes(itemId)) throw new Error('not in stock today');
    if (life.style < item.cost) throw new Error('not enough style');
    life.style -= item.cost; pet.owned.push(itemId);
    pet.last = { key: 'newItem', item: itemId };
    return item;
  }
  function buySupply(state, life, id) {
    const pet = migrate(state); const s = SUPPLIES.find(x => x.id === id);
    if (!pet || !s) throw new Error('unknown supply');
    if (s.kind === 'toy' && pet.toys.includes(id)) throw new Error('already owned');
    if (life.cash < s.price) throw new Error('not enough cash');
    life.cash -= s.price;
    if (s.kind === 'toy') pet.toys.push(id); else pet.inv[id] = (pet.inv[id] || 0) + s.qty;
    pet.last = { key: s.kind === 'toy' ? 'newToy' : 'newFood' };
    return s;
  }
  // Ponerse o quitarse una pieza: la mascota reacciona según su gusto (y lo recuerdas para la próxima).
  function equip(state, itemId, config = {}) {
    const pet = migrate(state); const item = BY_ID[itemId];
    if (!pet || !item || !pet.owned.includes(itemId)) throw new Error('not owned');
    const now = nowOf(pet, config);
    if (pet.equipped[item.slot] === itemId) { delete pet.equipped[item.slot]; pet.last = { key: 'unwear', item: itemId }; return item; }
    pet.equipped[item.slot] = itemId;
    const lk = accLike(pet, itemId); pet.seen[itemId] = lk;
    if (lk > 0) { bond(pet, 0.6, 'wear', now); pet.boost = clamp((pet.boost || 0) + 2, 0, 30); remember(state, 'lovedAcc', itemId); }
    pet.happiness = mood(pet);
    pet.last = { key: lk > 0 ? 'wearLove' : lk < 0 ? 'wearHate' : 'wear', item: itemId };
    return item;
  }
  function decorOp(state, life, config = {}) {
    const pet = migrate(state); const d = DECOR.find(x => x.id === config.item);
    if (!pet || !d) throw new Error('unknown decor');
    if (config.op === 'decorBuy') {
      if (d.fixed || d.un) throw new Error('unknown decor');
      if (pet.decor.includes(d.id)) throw new Error('already owned');
      if (life.cash < d.price) throw new Error('not enough cash');
      life.cash -= d.price; pet.decor.push(d.id); pet.placed[d.id] = true; pet.last = { key: 'newDecor', item: d.id };
    } else {
      if (!d.fixed && !pet.decor.includes(d.id)) throw new Error('not owned');
      pet.placed[d.id] = !pet.placed[d.id]; pet.last = { key: pet.placed[d.id] ? 'decorOn' : 'decorOff', item: d.id };
    }
    return d;
  }
  // Logros de tu carrera que regalan accesorios (como los trofeos del fútbol): anillo, MVP y All-Star.
  function grantCareer(state, flags = {}) {
    const pet = state.pet; if (!pet || pet.v !== 2) return [];
    const out = [];
    for (const [flag, id] of [['title', 'ring'], ['mvp', 'mvpmedal'], ['allstar', 'goldshoes']]) if (flags[flag] && !pet.owned.includes(id)) { pet.owned.push(id); out.push(id); remember(state, 'gift', id); }
    return out;
  }
  // Paso de semana: crece, se paga la manutención y su ánimo toca (poco y sin mostrarlo) tu moral.
  function weekTick(state, life) {
    const pet = migrate(state);
    if (!pet) return null;
    const sp = SPECIES[pet.species] || SPECIES.dog;
    const stageBefore = stageOf(pet);
    pet.quick = {}; pet.ageWeeks++; pet.actionsLeft = PER_WEEK;
    let extra = 0;
    if (life) {
      if (pet.ageWeeks % WEEKS_PER_SEASON === 0) {
        if (sp.upkeep) { life.cash = Math.max(0, life.cash - sp.upkeep); remember(state, 'upkeep', String(sp.upkeep)); }
        if ((sp.risk || 0) > 0 && rngFor(state, 'vet').float() < sp.risk) {
          const bill = Math.round((sp.upkeep || 100) * 1.5);
          life.cash = Math.max(0, life.cash - bill); remember(state, 'vet'); pet.last = { key: 'vet', x: bill };
        }
      }
      if ((sp.fame || 0) > 0 && pet.ageWeeks % 4 === 0 && pet.happiness >= 60) life.fans = clamp((life.fans || 0) + 1, -30, 30);
      if ((sp.mor || 0) >= 1.2 && pet.ageWeeks % 4 === 0 && pet.happiness >= 70) extra = 1;
    }
    const stage = stageOf(pet);
    if (stage !== stageBefore) { remember(state, 'grew', stage); pet.last = { key: 'grew', stage }; }
    if (pet.ageWeeks % WEEKS_PER_SEASON === 0) remember(state, 'birthday', String(pet.ageWeeks / WEEKS_PER_SEASON));
    const v = ((pet.bond - 30) / 70) * 0.9 + ((pet.happiness - 50) / 50) * 0.5;
    const m = v >= 0.7 ? 1 : v <= -0.4 ? -1 : 0;
    return { mood: m, extra };
  }
  function validate(pet) {
    const o = v => v && typeof v === 'object' && !Array.isArray(v);
    if (pet == null) return true;
    return o(pet) && (pet.coat == null || COATS.some(c => c.id === pet.coat)) && (pet.bg == null || BACKGROUNDS.some(b => b.id === pet.bg)) && !!SPECIES[pet.species] && typeof pet.name === 'string'
      && ['hunger', 'energy', 'hygiene', 'bond'].every(k => Number.isFinite(pet[k])) && o(pet.tricks) && Array.isArray(pet.owned) && o(pet.equipped);
  }
  CAA.Pet = { SPECIES, COATS, BACKGROUNDS, SLOTS, CARE_ACTIONS, EXOTIC_COST, SPA_COST, TRICKS, ITEMS, BY_ID, SUPPLIES, DECOR, ROUTES, CONTESTS, THEMES, TAGS, ZONES, TRAITS, NEEDS, ACTIONS,
    PER_WEEK, WEEKS_PER_SEASON, REWARD_WINDOW, WALK_COOLDOWN, CONTEST_COOLDOWN, H, DAY,
    adopt, act, contest, contestOpen, contestReady, contestTheme, styleScore, trickScore, bestTricks, buy, buySupply, equip, decorOp, grantCareer, weekTick,
    learned, known, trickOk, tierOf, validate, migrate, stageOf, mood, need, expr, wants, tick, peek, careAllowed, coatOf, coatOpen, bgOf, setCoat, setBg, rename, speak,
    accLike, stock, routeOk, walkReady, dayKey, persona };
  if (typeof module !== 'undefined' && module.exports) module.exports = CAA.Pet;
})(typeof globalThis !== 'undefined' ? globalThis : this);
