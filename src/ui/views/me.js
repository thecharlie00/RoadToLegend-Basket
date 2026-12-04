(function (root) {
  'use strict';
  // YO: cromo, atributos, plantilla del entrenador, avatar, mascota y loro, tienda y estilo.
  // Vista extraída de app.js: lo compartido (estado, traductor, trabajador, otras vistas…) llega en `ui`.
  const CAA = root.CAA = root.CAA || {};
  const doc = root.document;
  CAA.UIViews = CAA.UIViews || {};
  CAA.UIViews["me"] = function (ui) {
    const { ATTR_GROUPS, bar, crest, draft, esc, flag, hasCareer, loc, meter, nationName, pick, seasonLabel, state, t, tier } = ui;
    function avatarProfile() {
      const s = state.career.summary;
      if (!s) return null;
      const life = s.life || { equipment: {} };
      const items = CAA.Content.packs().shop.items;
      const color = slot => { const item = items.find(i => i.id === (life.equipment || {})[slot]); return item ? item.color : null; };
      const p = s.player;
      return { mode: s.mode, name: p ? p.name : s.coach.name, height: p ? p.height : 190, archetype: p ? p.archetype : null, handedness: p ? p.handedness : 'right', women: !!(s.league && s.league.gender === 'f'), look: (L0 => { const st = state.career.state && state.career.state.plus && state.career.state.plus.style; return L0 && st && st.tattoo ? Object.assign({}, L0, { tattoo: st.tattoo }) : L0; })(ui.tryLook ? ui.tryLook(s.look || null) : (s.look || null)), equipment: { jersey: color('jersey'), shoes: color('shoes'), accessory: color('accessory') } };
    }
    function face(p) { return CAA.Faces ? CAA.Faces.svg(p, 26) : ''; }
    function avatarHtml() {
      const profile = avatarProfile();
      if (!profile) return '';
      const eq = profile.equipment || {};
      const style = c => c ? ` style="background:${esc(c)}"` : '';
      return `<div class="avatar-wrap"><canvas id="me3d" role="img" aria-label="${t('life.me3d', { name: esc(profile.name) })}"></canvas><button class="small-btn celebrate" data-action="celebrate">🎉 ${t('look.celebrate')}</button><div id="me2d" class="me2d" role="img" aria-label="${t('life.me')}" hidden><div class="me-head"${style(eq.accessory)}></div><div class="me-body"${style(eq.jersey)}></div><div class="me-legs"></div><div class="me-shoes"${style(eq.shoes)}></div></div><p class="muted">${t('life.meNote')}</p></div>`;
    }
    const keepCanvas = (id, key) => ui.keepCanvas(id, key);
    // Bucle de animación de los modelos 3D: sincronizado con la pantalla (requestAnimationFrame) en vez de setTimeout,
    // que daba saltos irregulares; a ~30 fps para no gastar batería, una sola cadena por modelo y sin dibujar cuando el
    // lienzo está fuera de la vista.
    function frame(key, fn, fps = 30) {
      const R = ui.rafLoops || (ui.rafLoops = {});
      if (R[key]) return;
      const min = 1000 / fps - 3;
      const step = ts => { if (ts - (R[key + ':t'] || 0) < min) { R[key] = root.requestAnimationFrame(step); return; } R[key] = null; R[key + ':t'] = ts; fn(); };
      R[key] = root.requestAnimationFrame(step);
    }
    const offscreen = c => { const r = c.getBoundingClientRect(); return r.bottom < 0 || r.top > (root.innerHeight || 1e4) || r.width === 0; };
    function drawPet() {
      const canvas = keepCanvas('pet3d', 'petCanvas');
      const pet = state.career.summary && state.career.summary.pet;
      if (!canvas || !pet) { if (ui.petTimer) { root.clearTimeout(ui.petTimer); ui.petTimer = null; } return; }
      try {
        if (!ui.petRenderer || ui.petCanvas !== canvas) { if (ui.petRenderer) ui.petRenderer.dispose(); ui.petCanvas = canvas; ui.petRenderer = CAA.Voxel.createRenderer(canvas, { onContextLost: () => { ui.petRenderer = null; ui.petCanvas = null; } }); }
        const reduced = CAA.A11Y.reduced(state.settings);
        if (ui.petDrawn === canvas && !reduced && offscreen(canvas)) { frame('pet', drawPet); return; }
        const club = state.career.summary && state.career.summary.club;
        const now = Date.now(); if (!ui.petPeek || ui.petPeek.src !== pet || now - ui.petPeek.at > 5000) ui.petPeek = { src: pet, at: now, v: CAA.Pet.peek(pet, now) };
        ui.petRenderer.draw(CAA.PetVox.geometry(Object.assign({ stage: CAA.Pet.stageOf(pet) }, ui.petPeek.v), { colorMode: state.settings.colorMode, highContrast: state.settings.highContrast, t: root.performance.now() / 1000, reduced, react: state.petReact, clubColors: CAA.Crest && CAA.Crest.colors && club ? CAA.Crest.colors(club) : null }), 'avatar');
        ui.petDrawn = canvas;
        if (!reduced && !doc.hidden) frame('pet', drawPet);
      } catch (_) { canvas.hidden = true; }
    }
    function drawScene() {
      const canvas = keepCanvas('ev3d', 'sceneCanvas');
      if (!canvas || !avatarProfile() || !CAA.Scenes) return;
      try {
        if (!ui.sceneRenderer || ui.sceneCanvas !== canvas) { if (ui.sceneRenderer) ui.sceneRenderer.dispose(); ui.sceneCanvas = canvas; ui.sceneRenderer = CAA.Voxel.createRenderer(canvas, { onContextLost: () => { canvas.hidden = true; ui.sceneRenderer = null; ui.sceneCanvas = null; } }); }
        const reduced = CAA.A11Y.reduced(state.settings), tt = root.performance.now() / 1000;
        const g = CAA.Scenes.geometry(canvas.dataset.cat, avatarProfile(), { colorMode: state.settings.colorMode, highContrast: state.settings.highContrast, t: reduced ? null : tt, dribble: false });
        if (!reduced && g.camera) { const c = g.camera, dx = c.eye[0] - c.target[0], dz = c.eye[2] - c.target[2], r = Math.hypot(dx, dz), a0 = Math.atan2(dx, dz) + Math.sin(tt * 0.35) * 0.09; g.camera = Object.assign({}, c, { eye: [c.target[0] + Math.sin(a0) * r, c.eye[1] + Math.sin(tt * 0.5) * 0.06, c.target[2] + Math.cos(a0) * r] }); }
        g.light = Object.assign(CAA.Voxel.studioLight(g.camera.eye, g.camera.target), { ambient: 0.5, aoMin: 0.84 }); g.gain = 1.06;
        ui.sceneRenderer.draw(g, g.camera);
        if (!reduced && !doc.hidden) frame('scene', drawScene);
      } catch (_) { canvas.hidden = true; }
    }
    function drawAvatar() {
      const canvas = keepCanvas('me3d', 'avatarCanvas');
      if (!canvas || !avatarProfile()) return;
      const fallback = () => { canvas.hidden = true; const el = doc.getElementById('me2d'); if (el) el.hidden = false; };
      try {
        if (!ui.avatarRenderer || ui.avatarCanvas !== canvas) {
          if (ui.avatarRenderer) { try { ui.avatarRenderer.dispose(); } catch (_) {} }
          ui.avatarCanvas = canvas;
          ui.avatarRenderer = CAA.Voxel.createRenderer(canvas, { onContextLost: () => { fallback(); ui.avatarRenderer = null; ui.avatarCanvas = null; } });
        }
        // Celebración: al tocar el modelo hace la celebración elegida en «Aspecto» durante 1,6 s.
        if (ui.avatarDrawn === canvas && !state.celebrate && offscreen(canvas)) { if (!doc.hidden && !CAA.A11Y.reduced(state.settings) && (state.tab === 'life' || state.tab === 'gear')) frame('avatar', drawAvatar); return; }
        // Celebración combinada (Carrera+ idea 76): dos gestos seguidos.
        const combo = state.career.state && state.career.state.plus && state.career.state.plus.style ? state.career.state.plus.style.combo : null, two = combo && combo.length === 2;
        const cel = state.celebrate, ph = cel ? (root.performance.now() - cel) / (two ? 2600 : 1600) : 1;
        if (cel && ph >= 1) state.celebrate = null;
        const reduced = CAA.A11Y.reduced(state.settings);
        let prof = avatarProfile(), phase = Math.min(1, ph);
        if (state.celebrate && two && prof && prof.look) { const first = ph < 0.5; prof = Object.assign({}, prof, { look: Object.assign({}, prof.look, { celebration: combo[first ? 0 : 1] }) }); phase = Math.min(1, first ? ph * 2 : (ph - 0.5) * 2); }
        const g = CAA.Voxel.avatarGeometry(prof, { colorMode: state.settings.colorMode, highContrast: state.settings.highContrast, celebrate: !!state.celebrate, phase, t: reduced ? null : root.performance.now() / 1000 });
        // Peana con el color del nivel del cromo y cámara en ligero vaivén (estático con movimiento reducido).
        const pl = state.career && state.career.summary && state.career.summary.player, tk = pl ? (pl.ovr >= 85 ? '#8b5cf6' : pl.ovr >= 80 ? '#e2b23b' : pl.ovr >= 68 ? '#b9c3ca' : '#c08a52') : '#ff7a1f';
        g.colors.ped_a = [0.08, 0.09, 0.18]; g.colors.ped_b = [parseInt(tk.slice(1, 3), 16) / 255, parseInt(tk.slice(3, 5), 16) / 255, parseInt(tk.slice(5, 7), 16) / 255];
        g.cubes = g.cubes.filter(c => c.color !== 'shadow');
        g.cubes.unshift({ x: 0, y: -0.06, z: 0, sx: 1.5, sy: 0.12, sz: 1.5, color: 'ped_a', yaw: 0.785 }, { x: 0, y: 0.015, z: 0, sx: 1.25, sy: 0.04, sz: 1.25, color: 'ped_b', yaw: 0.785 });
        const tt = root.performance.now() / 1000, a = reduced ? 0.5 : 0.5 + Math.sin(tt * 0.5) * 0.32;
        // En el vestidor, la cámara se acerca a la ranura elegida.
        const fc = ui.camFocus ? ui.camFocus() : null, rr = fc ? fc.r : 6.4, ty = fc ? fc.y : 1.5;
        const cam = { eye: [Math.sin(a) * rr, ty + (fc ? 0.5 : 1.1), Math.cos(a) * rr], target: [0, ty, 0], fov: 36, near: 0.1, far: 40 };
        g.light = CAA.Voxel.studioLight(cam.eye, cam.target); g.clear = [0.28, 0.3, 0.44]; g.gain = 1.08; g.sky = [[0.5, 0.53, 0.68], [0.33, 0.36, 0.52], [0.2, 0.2, 0.3]]; g.glow = 0.55;
        ui.avatarRenderer.draw(g, cam); ui.avatarDrawn = canvas;
        if ((!reduced && !doc.hidden && (state.tab === 'life' || state.tab === 'gear')) || state.celebrate) frame('avatar', drawAvatar, state.celebrate ? 60 : 30);
      } catch (_) { fallback(); }
    }
    function renderCromo() {
      if (!hasCareer()) return `<header class="cromo"><div class="cromo-id"><b class="title-sm">${t('boot.title1')} ${t('boot.title2')}</b></div><button class="iconbtn" data-action="boot-menu" aria-label="${t('nav.menu')}">⋯</button></header>`;
      const s = state.career.summary, p = s.player;
      const ovr = p ? p.ovr : Math.round(s.table.length ? 50 + (s.club.wins - s.club.losses) : 50);
      const cc = CAA.Crest && CAA.Crest.colors && s.club ? CAA.Crest.colors(s.club) : null;
      const clubStyle = cc ? ` style="--club-a:${esc(cc[0])};--club-b:${esc(cc[1])}"` : '';
      return `<header class="cromo"${clubStyle}><div class="ovr tier-${tier(ovr)}" aria-label="${t('cromo.ovr', { ovr })}"><b>${p ? p.ovr : '★'}</b><small>${p ? esc(p.pos) : t('cromo.coach')}</small></div>
        <div class="cromo-id">${p ? `<span class="dorsal" aria-label="${t('cromo.number', { n: p.number })}">${p.number}</span>` : ''}<b class="name">${esc(p ? p.name : s.coach.name)}</b>
        <span class="cromo-sub">${crest(s.club)} ${esc(s.club.name)} · ${p ? t('cromo.age', { age: p.age }) + ' ' + flag(p.nationality) : t('cromo.coachRole')}</span></div>
        <button class="iconbtn" data-action="toggle-audio" aria-pressed="${!!state.settings.audio}" aria-label="${t('settings.audio')}">♪</button><button class="iconbtn" data-action="boot-menu" aria-label="${t('nav.menu')}">⋯</button></header>`;
    }
    // Cromo del jugador (como la carta del fútbol): color por media, dorsal, escudo y seis valoraciones.
    function playerCard(s, p) {
      const A = p.attrs || {}, avg = keys => Math.round(keys.reduce((a, k) => a + (A[k] || 50), 0) / keys.length);
      const G = [['TIR', ['tiroCerca', 'tiroMedia', 'tiroTriple', 'tiroLibre']], ['ATA', ['bandeja', 'mate', 'poste']], ['ORG', ['manejo', 'pase', 'vision']],
        ['DEF', ['defExterior', 'defInterior', 'robo', 'tapon']], ['REB', ['rebOf', 'rebDef']], ['FIS', ['velocidad', 'aceleracion', 'salto', 'fuerza', 'resistencia']]];
      const tierK = p.ovr >= 85 ? 'special' : tier(p.ovr), potLow = Math.max(p.ovr, p.potential - 4), potHigh = Math.min(99, p.potential + 4);
      return `<section class="pcard ${tierK}" aria-label="${t('me.card', { name: esc(p.name), ovr: p.ovr })}">
        <div class="pc-stage">${avatarHtml()}</div>
        <div class="pc-info"><div class="pc-top"><div><b class="pc-ovr">${p.ovr}</b><span class="pc-pos">${esc(p.pos)}</span></div><span class="pc-num">${p.number}</span>${crest(s.club, 30)}</div>
        <h2 class="pc-name">${esc(p.name)}</h2><div class="pc-grid">${G.map(([k, keys]) => `<span><b>${avg(keys)}</b> ${t('card.' + k)}</span>`).join('')}</div></div>
        <p class="pc-foot">${flag(p.nationality)} ${t('pos.' + p.pos)} · ${t('career.archetype.' + p.archetype)} · ${p.height} cm · ${t('me.pot')} ${potLow}–${potHigh}</p></section>`;
    }
    // Libro de estadísticas: partido a partido, mapa de tiro y progresión (lo que más piden los jugadores).
    const pct = v => v == null ? '—' : v.toFixed(1).replace(/\.0$/, '') + '%';
    function shotChart(zones, title) {
      const Z = { restricted: [150, 50, 'circle'], paint: [150, 100, 'rect'], midShort: [95, 70, 'circle'], midLong: [205, 118, 'circle'], corner3: [22, 40, 'rect'], above3: [150, 172, 'circle'] };
      const att = zones.reduce((a, z) => a + z.att, 0);
      const heat = z => z.att ? (z.pct >= 50 ? 'var(--good)' : z.pct >= 35 ? 'var(--gold)' : 'var(--bad)') : 'var(--line)';
      const cells = zones.map(z => { const [x, y] = Z[z.zone]; return `<g><circle cx="${x}" cy="${y}" r="${z.att ? 17 : 13}" fill="${heat(z)}" opacity="${z.att ? 0.85 : 0.35}"/><text x="${x}" y="${y + 4}" text-anchor="middle" font-size="11" font-weight="700" fill="var(--ink)">${z.att ? Math.round(z.pct) + '%' : '—'}</text></g>`; }).join('');
      const corner2 = zones.find(z => z.zone === 'corner3'), c2 = corner2 && corner2.att ? `<circle cx="278" cy="40" r="17" fill="${heat(corner2)}" opacity="0.85"/>` : '';
      return `<figure class="shotmap"><svg viewBox="0 0 300 210" role="img" aria-label="${esc(title)}"><rect x="1" y="1" width="298" height="208" rx="10" fill="var(--panel)" stroke="var(--line)"/>
        <path d="M14 1 V70 A140 140 0 0 0 286 70 V1" fill="none" stroke="var(--line)" stroke-width="2"/><rect x="100" y="1" width="100" height="120" fill="none" stroke="var(--line)" stroke-width="2"/><circle cx="150" cy="22" r="8" fill="none" stroke="var(--accent)" stroke-width="2.5"/>${c2}${cells}</svg>
        <figcaption><ul class="zone-list">${zones.map(z => `<li><span>${t('zone.' + z.zone)}</span><b>${z.made}/${z.att}</b><small>${pct(z.pct)}</small></li>`).join('')}</ul>${att ? '' : `<p class="muted small">${t('book.noShots')}</p>`}</figcaption></figure>`;
    }
    function lineChart(rows, keys) {
      if (rows.length < 2) return `<p class="muted small">${t('book.progressSoon')}</p>`;
      const W = 300, H = 150, P = 26, n = rows.length;
      const x = i => P + (W - P * 2) * (n === 1 ? 0.5 : i / (n - 1));
      const series = keys.map(([k, color, max]) => {
        const y = v => H - P - (H - P * 2) * Math.max(0, Math.min(1, v / max));
        const pts = rows.map((r, i) => `${x(i).toFixed(1)},${y(r[k] || 0).toFixed(1)}`).join(' ');
        return `<polyline points="${pts}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round"/>${rows.map((r, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(r[k] || 0).toFixed(1)}" r="3.5" fill="${color}"><title>${seasonLabel(r.y)} · ${t('book.k.' + k)}: ${r[k]}</title></circle>`).join('')}`;
      }).join('');
      const labels = rows.map((r, i) => (n <= 8 || i % Math.ceil(n / 8) === 0 || i === n - 1) ? `<text x="${x(i).toFixed(1)}" y="${H - 6}" text-anchor="middle" font-size="9" fill="var(--muted)">${String(r.y).slice(-2)}</text>` : '').join('');
      return `<svg class="progress-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${t('book.progress')}"><line x1="${P}" y1="${H - P}" x2="${W - P}" y2="${H - P}" stroke="var(--line)"/>${series}${labels}</svg>
        <p class="legend small">${keys.map(([k, color]) => `<span><i style="background:${color}"></i>${t('book.k.' + k)}</span>`).join('')}</p>`;
    }
    function bookCards(s) {
      const b = s.book; if (!b) return '';
      const row = g => `<tr class="${g.won ? '' : 'loss'}"><td>${g.po ? '🏆 ' : ''}${t(g.home ? 'home.vsHome' : 'home.vsAway', { team: esc(g.opp) })}</td><td class="num ${g.won ? 'ok' : 'bad'}">${t(g.won ? 'home.w' : 'home.l')} ${g.score[0]}–${g.score[1]}</td>${s.player ? (g.dnp ? `<td class="num muted" colspan="5">${t('book.dnp')}</td>` : `<td class="num">${g.min}</td><td class="num"><b>${g.pts}</b></td><td class="num">${g.reb}</td><td class="num">${g.ast}</td><td class="num">${g.fgm}/${g.fga}</td>`) : `<td>${g.top ? esc(g.top) + ' · ' + g.topPts : ''}</td>`}</tr>`;
      const head = s.player ? `<th class="num">${t('stat.min')}</th><th class="num">${t('stat.pts')}</th><th class="num">${t('stat.reb')}</th><th class="num">${t('stat.ast')}</th><th class="num">${t('book.fg')}</th>` : `<th>${t('book.topScorer')}</th>`;
      const log = b.log.slice().reverse(), first = log.slice(0, 8), rest = log.slice(8);
      // Lista de partidos legible en móvil: resultado y rival en una línea, tus números en otra.
      const table = list => `<ul class="glog" aria-label="${t('book.log')}">${list.map(g => `<li class="${g.won ? 'w' : 'l'}"><span class="glog-r">${g.po ? '🏆 ' : ''}<b class="${g.won ? 'ok' : 'bad'}">${t(g.won ? 'home.w' : 'home.l')} ${g.score[0]}–${g.score[1]}</b> <span class="glog-o">${t(g.home ? 'home.vsHome' : 'home.vsAway', { team: esc(g.opp) })}</span></span>
        <small class="glog-s">${s.player ? (g.dnp ? t('book.dnp') : `<b>${g.pts}</b> ${t('stat.pts')} · ${g.reb} ${t('stat.reb')} · ${g.ast} ${t('stat.ast')} · ${g.fgm}/${g.fga} ${t('book.fg')} · ${g.min} ${t('stat.min')}`) : (g.top ? `${esc(g.top)} · ${g.topPts} ${t('stat.pts')}` : '')}</small></li>`).join('')}</ul>`;
      const best = s.player ? log.filter(g => !g.dnp).sort((a, c) => c.pts - a.pts)[0] : null;
      const logCard = `<section class="card"><div class="guide-head"><h3>${t('book.log')}</h3><span class="tag">${t('book.games', { n: log.length })}</span></div>
        ${log.length ? table(first) + (rest.length ? `<details><summary>${t('book.more', { n: rest.length })}</summary>${table(rest)}</details>` : '') : `<p class="muted small">${t('book.empty')}</p>`}
        ${best ? `<p class="small">${t('book.best', { pts: best.pts, team: esc(best.opp) })}</p>` : ''}</section>`;
      if (!s.player) return logCard;
      const shots = `<section class="card"><h3>${t('book.shots')}</h3><p class="muted small">${t('book.shotsDesc')}</p>${shotChart(b.zones, t('book.shots'))}
        <details><summary>${t('book.shotsCareer')}</summary>${shotChart(b.careerZones, t('book.shotsCareer'))}</details></section>`;
      const prog = `<section class="card"><h3>${t('book.progress')}</h3>${lineChart(b.seasons, [['ovr', 'var(--accent)', 99], ['ppg', 'var(--gold)', 40], ['rpg', 'var(--sky)', 20]])}</section>`;
      return logCard + shots + prog;
    }
    function attrHelp() {
      return `<details class="attr-help"><summary>${t('attrh.title')}</summary><p class="muted small">${t('attrh.intro')}</p><dl>${ATTR_GROUPS.map(([, keys]) => keys.map(k => `<dt>${t('attr.' + k)}</dt><dd>${t('attrh.' + k)}</dd>`).join('')).join('')}</dl></details>`;
    }
    // Las piezas de YO; la portada de YO enseña solo la ficha y un índice, y cada apartado tiene su pantalla.
    function meParts() {
      const s = state.career.summary, life = s.life || { achievements: [], owned: [], equipment: {}, counters: {}, press: [] };
      const packs = CAA.Content.packs();
      const p = s.player;
      const potLow = p ? Math.max(p.ovr, p.potential - 4) : 0, potHigh = p ? Math.min(99, p.potential + 4) : 0;
      const hero = p ? playerCard(s, p) : `<section class="card me-hero">${avatarHtml()}<div><h2>${esc(p ? p.name : s.coach.name)}</h2>
        ${p ? `<p class="muted">${t('pos.' + p.pos)} · ${t('career.archetype.' + p.archetype)} · ${t(p.handedness === 'left' ? 'career.left' : 'career.right')}</p>
        <div class="kv"><span>${t('me.ovr')}</span><b>${p.ovr}</b><span>${t('me.pot')}</span><b>${potLow}–${potHigh}</b><span>${t('me.height')}</span><b>${p.height} cm</b><span>${t('me.wingspan')}</span><b>${p.wingspan} cm</b><span>${t('me.weight')}</span><b>${p.weight} kg</b><span>${t('career.nationality')}</span><b>${flag(p.nationality)} ${esc(nationName(p.nationality))}</b></div>`
        : `<p class="muted">${t('cromo.coachRole')} · ${esc(s.club.name)}</p><div class="kv"><span>${t('meter.morale')}</span><b>${Math.round(s.coach.morale)}</b><span>${t('meter.board')}</span><b>${Math.round(s.coach.trust)}</b></div>`}</div></section>`;
      const brand = life.sponsor ? t('sponsor.' + life.sponsor) : t('me.noSponsor');
      const offcourt = `<section class="card"><h3>${t('me.offcourt')}</h3><div class="kv"><span>${t('me.agent')}</span><b>${t(life.agent ? 'agent.' + life.agent : 'me.noAgent')}</b><span>${t('me.sponsor')}</span><b>${esc(brand)}</b><span>${t('meter.fame')}</span><b>${life.fame || 0}</b><span>${t('life.cash')}</span><b>${(life.cash || 0).toLocaleString(CAA.I18N.getLocale())}</b><span>${t('life.style')}</span><b>${life.style}</b></div></section>`;
      const attrs = p ? `<section class="card"><h3>${t('me.attributes')}</h3><div class="attr-groups">${ATTR_GROUPS.map(([g, keys]) => `<div><h4 class="eyebrow">${t('attrg.' + g)}</h4>${keys.map(k => bar(t('attr.' + k), p.attrs[k])).join('')}</div>`).join('')}</div>${attrHelp()}</section>` : '';
      const st = p ? p.stats : null;
      const stats = p ? `<section class="card"><h3>${t('me.season')}</h3><div class="statline">${[['gp', st.gp], ['min', (st.min / Math.max(1, st.gp)).toFixed(1)], ['pts', (st.pts / Math.max(1, st.gp)).toFixed(1)], ['reb', (st.reb / Math.max(1, st.gp)).toFixed(1)], ['ast', (st.ast / Math.max(1, st.gp)).toFixed(1)], ['stl', (st.stl / Math.max(1, st.gp)).toFixed(1)], ['blk', (st.blk / Math.max(1, st.gp)).toFixed(1)]].map(([k, v]) => `<div><b>${v}</b><small>${t('stat.' + k)}</small></div>`).join('')}</div>
        <p class="muted small">${p.contract ? t('me.contract', { salary: p.contract.salary.toLocaleString(CAA.I18N.getLocale()), years: ui.seasonsTxt(p.contract.years) }) : t('me.noContract')}</p></section>` : '';
      const petCard = renderPet(s);
      const fm = s.family;
      const famCard = fm && (fm.partner || fm.children.length || fm.legends.length) ? `<section class="card family"><h3>${t('fam.title')}</h3>
        ${fm.partner ? `<p><b>${esc(fm.partner.name)}</b> · ${t('fam.status.' + fm.status)}</p>${meter(t('fam.happiness'), fm.partner.happiness)}` : `<p class="muted small">${t('fam.status.single')}</p>`}
        ${fm.children.length ? `<h4 class="eyebrow">${t('fam.children')}</h4>${fm.children.map(c => `<div class="kv"><span>${esc(c.name)} · ${t('ret.childAge', { n: state.career.state.year - c.bornYear })}</span><b>${t('fam.bond', { n: Math.round(c.bond) })}</b></div>`).join('')}` : ''}
        ${fm.legends.length ? `<h4 class="eyebrow">${t('fam.dynasty', { n: fm.generation })}</h4><ul class="news">${fm.legends.map((l, i) => `<li>🏛 <b>${esc(l.name)}</b> · ${t('fam.gen', { n: i + 1 })} · ${t('ret.legendLine', { seasons: ui.seasonsTxt(l.seasons), pts: l.totals ? l.totals.pts : 0, titles: l.titles })}</li>`).join('')}</ul>` : ''}</section>` : '';
      const coachCards = s.squad ? renderSquad(s) : '';
      const best = (life.arcade && life.arcade.best) || {};
      const minis = `<section class="card"><div class="guide-head"><h3>${t('arcade.title')}</h3><span class="tag led">${t('arcade.plays', { n: life.counters.arcadePlays || 0 })}</span></div>${ui.arcadeExtras(life)}<div class="minis">${CAA.Arcade.TYPES.map(g => `<div class="mini"><span class="mini-ico" aria-hidden="true">${CAA.Icons.svg({ freeThrow: 'freethrow', three: 'three', buzzer: 'buzzer', dunk: 'dunk', defense: 'defense', street: 'street' }[g], 22)}</span><div class="mini-txt"><b>${t('arcade.' + g)}</b><small>${best[g] != null ? t('arcade.best', { n: best[g] }) : t('arcade.noBest')}${ui.arcadeStat(life, g)}</small></div><button class="mini-go" data-action="arcade-start" data-game="${g}" aria-label="${esc(t('arcade.play') + ': ' + t('arcade.' + g) + '. ' + t('arcade.' + g + 'Desc'))}">${CAA.Icons.svg('ball', 18)}</button><button class="mini-auto" data-action="arcade-auto" data-game="${g}" aria-label="${esc(t('arcade.auto') + ': ' + t('arcade.' + g))}" title="${t('arcade.auto')}">AUTO</button></div>`).join('')}</div>
        ${life.pendingArcade ? `<p class="muted small">${t('arcade.pending', { game: t('arcade.' + life.pendingArcade.type) })}</p><div class="row"><button class="small-btn" data-action="arcade-resume">${t('arcade.resume')}</button><button class="small-btn" data-action="arcade-cancel">${t('arcade.abandon')}</button></div>` : ''}</section>`;
      const practice = `<section class="card"><h3>${t('me.practice')}</h3><p class="muted small">${t('me.practiceDesc')}</p>
        <div class="pick-grid two"><button class="option" data-action="life-practice-start"><b>${t('life.practiceManual')}</b></button><button class="option" data-action="life-practice-auto"><b>${t('life.practiceAuto')}</b></button><button class="option" data-action="life-buzzer-start"><b>${t('life.buzzerManual')}</b></button><button class="option" data-action="life-buzzer-auto"><b>${t('life.buzzerAuto')}</b></button></div>
        ${state.practice && state.practice.start != null ? `<button class="cta" data-action="life-practice-release">${t('life.release')}</button>` : ''}
        ${life.pendingPractice ? `<p class="muted small">${t('life.pendingAttempt', { type: t(life.pendingPractice.type === 'buzzer' ? 'life.buzzerAuto' : 'life.practiceAuto'), id: life.pendingPractice.id })}</p><div class="row"><button class="small-btn" data-action="life-practice-resume">${t('life.resumeAttempt')}</button><button class="small-btn" data-action="life-practice-cancel">${t('life.cancelAttempt')}</button></div>` : ''}
        ${state.practice && state.practice.result ? `<p class="${state.practice.result.made ? 'ok' : 'bad'}"><b>${state.practice.result.made ? t('life.made') : t('life.missed')}</b></p>` : ''}</section>`;
      const g = s.gear;
      const shop = g ? `<section class="card"><div class="guide-head"><h3>${t('me.gear')}</h3><span class="tag">${(g.cash || 0).toLocaleString(CAA.I18N.getLocale())} €</span></div>
        <p class="small">${g.effective.total ? t('shop.effective', { stats: statText(g.effective.attrs) }) : t('shop.none')}</p>
        <div class="row"><button class="small-btn primary" data-tab="shop">🛍 ${t('more.shop')}</button><button class="small-btn" data-tab="look">🎨 ${t('more.look')}</button></div></section>` : '';
      const all = packs.achievements.achievements.filter(a => !a.mode || a.mode === 'any' || a.mode === s.mode), unlocked = all.filter(a => life.achievements.includes(a.id)).length;
      const trophies = `<section class="card"><div class="guide-head"><h3>${t('me.trophies')}</h3><span class="tag led">${unlocked}/${all.length}</span></div>${CAA.PlayGames.available(root) ? `<button class="small-btn" data-action="pgs-show">${t('pgs.show')}</button>` : ''}<ul class="trophies" tabindex="0" aria-label="${t('me.trophies')}">${all.map(a => { const ok = life.achievements.includes(a.id); return `<li class="${ok ? 'ok' : 'locked'}"><span aria-hidden="true">${ok ? '🏆' : '🔒'}</span><span><b>${esc(loc(a.title))}</b><small>${esc(t('ach.' + a.metric, { n: a.threshold.toLocaleString(CAA.I18N.getLocale()) }))}</small></span></li>`; }).join('')}</ul></section>`;
      const press = (life.press || []).length ? `<section class="card"><h3>${t('life.press')}</h3><ul class="news">${life.press.slice().reverse().map(x => `<li>📰 ${esc(pick(x))}</li>`).join('')}</ul></section>` : '';
      return { s, p, life, hero, attrs, stats, book: bookCards(s), practice, minis, offcourt, famCard, petCard, trophies, press, coachCards, unlocked, total: all.length };
    }
    // Portada de YO (diseño simplificado): tu ficha arriba y un índice corto con lo que hay dentro de cada
    // apartado. Nada de muros de tarjetas: cada cosa vive en su pantalla y se llega en un toque.
    function renderMe() {
      if (!hasCareer()) return ui.renderHome();
      const P = meParts(), s = P.s, p = P.p, life = P.life, g = s.gear, r = s.rpg;
      const row = (tab, ico, title, sub, badge) => `<button class="row-link me-row" data-tab="${tab}"><span class="ico" aria-hidden="true">${CAA.Icons.svg(ico)}</span><span><b>${title}</b><small>${esc(sub)}</small></span>${badge ? `<span class="tag led">${esc(badge)}</span>` : '<span aria-hidden="true">›</span>'}</button>`;
      const per = (v, gp) => (v / Math.max(1, gp)).toFixed(1);
      const statSub = p && p.stats && p.stats.gp ? t('me.hub.statsSub', { pts: per(p.stats.pts, p.stats.gp), reb: per(p.stats.reb, p.stats.gp), ast: per(p.stats.ast, p.stats.gp) }) : s.club ? t('me.hub.recordSub', { w: s.club.wins, l: s.club.losses }) : t('me.hub.statsEmpty');
      const fam = s.family, lifeSub = [fam && fam.partner ? fam.partner.name : null, s.pet ? s.pet.name + (CAA.Pet.wants(CAA.Pet.peek(s.pet, Date.now())) ? ' 🐾' : '') : null, t('me.hub.fame', { n: life.fame || 0 })].filter(Boolean).join(' · ');
      const pend = life.pendingArcade || life.pendingPractice;
      const rows = [
        r ? row('talents', 'star', t('rpg.title'), t('me.hub.talentsSub', { lvl: r.level }), r.points ? t('rpg.points', { n: r.points }) : '') : '',
        row('stats', 'league', t(p ? 'me.hub.stats' : 'book.log'), statSub, ''),
        row('train', p ? 'three' : 'ball', t(p ? 'me.hub.train' : 'arcade.title'), t(p ? 'me.hub.trainSub' : 'me.hub.minisSub'), pend ? t('me.hub.pending') : ''),
        row('offcourt', 'home', t('me.hub.life'), lifeSub, ''),
        row('trophies', 'trophy', t('me.trophies'), t('me.hub.trophiesSub', { n: P.unlocked, total: P.total }), ''),
        row('plus', 'star', t('plus.title'), t('plus.hubSub'), ''),
        row('look', 'palette', t('more.look'), t('me.hub.lookSub'), '')
      ].join('');
      // El vestidor va con sus iconos de vóxeles (como en el fútbol); el resto, como un índice.
      return P.hero + (g && ui.gearCard ? ui.gearCard(s) : '') + (P.coachCards || '') + `<nav class="card me-hub" aria-label="${t('nav.life')}">${rows}</nav>`;
    }
    // Pantallas de YO.
    function renderMeStats() {
      if (!hasCareer()) return ui.renderHome();
      const P = meParts();
      return (P.stats || '') + (P.attrs || '') + P.book;
    }
    function renderMeTrain() {
      if (!hasCareer()) return ui.renderHome();
      const P = meParts();
      return P.minis + (P.p ? `<details class="card more-week"><summary>${t('me.practice')}</summary>${P.practice}</details>` : '');
    }
    function renderMeOffcourt() {
      if (!hasCareer()) return ui.renderHome();
      const P = meParts();
      return P.offcourt + (P.famCard || '') + (P.petCard || '') + (P.press || '');
    }
    function renderMeTrophies() {
      if (!hasCareer()) return ui.renderHome();
      return meParts().trophies;
    }
    function renderSquad(s) {
      const sq = s.squad;
      const pick = state.coachPick && state.coachPick.career === s.careerId ? state.coachPick.ids : sq.starters;
      // Plantilla como lista legible en móvil (antes, una tabla de 7 columnas que partía los nombres).
      const rows = sq.roster.map(p => { const on = pick.includes(p.id); return `<li class="sq-row${on ? ' on' : ''}"><button class="starter ${on ? 'on' : ''}" data-action="coach-starter" data-id="${esc(p.id)}" aria-pressed="${on}" aria-label="${t(on ? 'coach.removeStarter' : 'coach.addStarter', { name: esc(p.name) })}">${on ? '★' : '☆'}</button>
        <span class="sq-main"><b>${face(p)} ${esc(p.name)}</b><small>${esc(p.pos)} · ${t('me.ovr')} ${p.ovr} · ${t('coach.ageN', { n: p.age })}${p.injury ? ` · <span class="bad">${t('coach.injuredN', { n: p.injury })}</span>` : ''}</small></span>
        <span class="sq-m"><small class="${p.morale < 40 ? 'bad' : ''}" title="${t('meter.morale')}">😊 ${p.morale}</small><small class="${p.load > 60 ? 'bad' : ''}" title="${t('effect.load')}">⚡ ${p.load}</small></span></li>`; }).join('');
      const changed = JSON.stringify(pick.slice().sort()) !== JSON.stringify(sq.starters.slice().sort());
      const tac = (k, vals) => `<div class="seg" role="group" aria-label="${t('coach.' + k)}">${vals.map(v => `<button data-action="coach-tactic" data-k="${k}" data-v="${v}" aria-pressed="${sq.tactic[k] === v}">${t('coach.' + k + '.' + v)}</button>`).join('')}</div>`;
      return `<section class="card"><div class="guide-head"><h3>${t('coach.squad')}</h3><span class="tag ${pick.length === 5 ? 'led' : ''}">${t('coach.starters', { n: pick.length })}</span></div>
        <p class="muted small">${t('coach.squadHelp')}</p><ul class="sq-list" aria-label="${t('coach.squad')}">${rows}</ul>
        ${changed ? `<div class="row"><button class="cta" data-action="coach-save-starters" ${pick.length !== 5 ? 'disabled' : ''}>${t('coach.saveStarters')}</button></div>` : ''}</section>
        <section class="card"><h3>${t('coach.tactics')}</h3><h4 class="eyebrow">${t('coach.pace')}</h4>${tac('pace', ['slow', 'normal', 'fast'])}<h4 class="eyebrow">${t('coach.focus')}</h4>${tac('focus', ['inside', 'balanced', 'outside'])}<h4 class="eyebrow">${t('coach.defense')}</h4>${tac('defense', ['man', 'press', 'help'])}<p class="muted small">${t('coach.tacticsDesc')}</p></section>`;
    }
    // ---- Loro: graba la voz del jugador y la repite distorsionada (solo para esta especie) ----
    function parrotStatus(st) {
      if (st.error) return t('pet.parrot.' + st.error);
      if (st.status === 'recording') return t('pet.parrot.recording');
      if (st.status === 'playing') return t('pet.parrot.playing');
      if (st.status === 'ready') return t('pet.parrot.ready', { n: (st.ms / 1000).toLocaleString(CAA.I18N.getLocale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 }) });
      return st.supported ? t('pet.parrot.idle') : t('pet.parrot.unsupported');
    }
    // Refresca solo el panel del loro: un render completo cortaría la grabación o la reproducción en curso.
    function paintParrot() {
      if (!CAA.Parrot) return;
      const box = doc.getElementById('parrot');
      if (!box) return;
      const st = CAA.Parrot.info();
      const statusEl = doc.getElementById('parrot-status');
      if (statusEl) { statusEl.textContent = parrotStatus(st); statusEl.className = 'parrot-status' + (st.error ? ' bad' : '') + (st.status === 'recording' ? ' rec' : ''); }
      const rec = doc.getElementById('parrot-rec'), say = doc.getElementById('parrot-say'), forget = doc.getElementById('parrot-forget');
      if (rec) rec.textContent = st.status === 'recording' ? t('pet.parrot.stop') : st.ready ? t('pet.parrot.again') : t('pet.parrot.record');
      const busy = !!state.busy;
      if (rec) rec.disabled = busy;
      if (say) say.disabled = busy || !st.ready || st.status === 'recording';
      if (forget) forget.disabled = busy || st.status === 'recording' || (!st.ready && !st.error);
      const fallback = doc.getElementById('parrot-fallback');
      if (fallback && st.error && /blocked|nodevice|unsupported|decode|failed/.test(st.error)) fallback.open = true;
    }
    function parrotPanel(pet) {
      if (pet.species !== 'parrot') return '';
      const st = CAA.Parrot ? CAA.Parrot.info() : { status: 'idle', error: 'unsupported', ready: false, supported: false };
      const recLabel = st.status === 'recording' ? t('pet.parrot.stop') : st.ready ? t('pet.parrot.again') : t('pet.parrot.record');
      return `<section class="parrot" id="parrot" aria-labelledby="parrot-title">
        <h4 id="parrot-title">🦜 ${t('pet.parrot.title')}</h4>
        <p class="muted small">${t('pet.parrot.hint')}</p>
        <p class="parrot-status${st.error ? ' bad' : ''}" id="parrot-status" role="status" aria-live="polite">${esc(parrotStatus(st))}</p>
        <div class="pick-grid three">
          <button class="option center" id="parrot-rec" data-action="pet-parrot" data-op="record"><b>${esc(recLabel)}</b></button>
          <button class="option center" id="parrot-say" data-action="pet-parrot" data-op="say" ${st.ready && st.status !== 'recording' ? '' : 'disabled'}><b>${t('pet.parrot.say')}</b></button>
          <button class="option center" id="parrot-forget" data-action="pet-parrot" data-op="forget" ${st.ready || st.error ? '' : 'disabled'}><b>${t('pet.parrot.forget')}</b></button>
        </div>
        <details id="parrot-fallback"${st.error && /blocked|nodevice|unsupported|decode|failed/.test(st.error) ? ' open' : ''}><summary>${t('pet.parrot.textTitle')}</summary>
          <label for="parrot-text">${t('pet.parrot.textLabel')}<input id="parrot-text" maxlength="80" value="${esc(draft('parrot-text', ''))}" placeholder="${t('pet.parrot.textPlaceholder')}" autocomplete="off"></label>
          <button class="small-btn" data-action="pet-parrot" data-op="text">${t('pet.parrot.textButton')}</button>
          <p class="muted small">${t('pet.parrot.textNote')}</p>
        </details>
        <p class="muted small">${t('pet.parrot.privacy')}</p>
      </section>`;
    }
    // ===== Mascota 5.6 (calco de ui-pets + pet-world del fútbol): vive en tiempo real y no enseña cifras =====
    function renderPet(s) {
      const P = CAA.Pet;
      if (!s.pet) {
        const sp = state.petSpecies || 'dog';
        const cash = s.life ? s.life.cash : 0;
        const group = k => Object.keys(P.SPECIES).filter(x => !!P.SPECIES[x].exotic === (k === 'exotic'));
        const btn = k => `<button class="pick" data-action="pet-species" data-species="${k}" aria-pressed="${k === sp}"><b>${t('pet.species.' + k)}</b></button>`;
        const S = P.SPECIES[sp], exoticOpen = !!S.exotic;
        return `<section class="card pet"><h3>${t('pet.title')}</h3><p class="muted small">${t('pet.adoptDesc')}</p>
          <div class="pick-grid three">${group('normal').map(btn).join('')}</div>
          <details class="pet-exotic"${exoticOpen ? ' open' : ''}><summary>${t('pet.exoticTitle')}</summary><p class="muted small">${t('pet.exoticNote')}</p><div class="pick-grid three">${group('exotic').map(btn).join('')}</div></details>
          <p class="small pet-pick"><b>${t('pet.species.' + sp)}</b> · ${S.exotic ? t('pet.exotic', { n: P.EXOTIC_COST.toLocaleString(CAA.I18N.getLocale()) }) : t('pet.free')} · ${t('pet.upkeepSeason', { n: S.upkeep })}</p>
          <label for="pet-name">${t('pet.name')}<input id="pet-name" maxlength="20" value="${esc(draft('pet-name', ''))}" placeholder="${t('pet.namePlaceholder.' + sp)}"></label>
          <button class="cta" data-action="pet-adopt" ${P.SPECIES[sp].exotic && cash < P.EXOTIC_COST ? 'disabled' : ''}>${t('pet.adopt')}</button>
          <p class="muted small">${t('pet.noDeath')}</p></section>`;
      }
      const now = Date.now(), pet = P.peek(s.pet, now), SP = P.SPECIES[pet.species], stage = P.stageOf(pet), life = s.life || { cash: 0, style: 0 };
      const loc0 = CAA.I18N.getLocale(), money = n => n.toLocaleString(loc0) + ' €';
      const VIEWS = ['care', 'tricks', 'out', 'style', 'shop', 'info'];
      const view = VIEWS.includes(state.petView) ? state.petView : 'care';
      const itemName = id => t((String(id).startsWith('trophy_') || (P.DECOR.some(d => d.id === id) && !P.BY_ID[id]) ? 'pet.decor.' : 'pet.item.') + id);
      const L = pet.last || {};
      const evText = e => e.startsWith('acc:') ? t('pet.walkEv.acc', { item: itemName(e.slice(4)) }) : t('pet.walkEv.' + e);
      const msg = L.key ? t('pet.msg.' + L.key, { name: pet.name, trick: L.trick ? t('pet.trick.' + L.trick) : '', other: L.other ? t('pet.trick.' + L.other) : '', route: L.route ? t('pet.route.' + L.route) : '', stage: L.stage ? t('pet.stage.' + L.stage) : '', tier: L.tier ? t('pet.tier.' + L.tier) : '', toy: L.toy ? t('pet.supply.' + L.toy) : '', zone: L.zone ? t('pet.zone.' + L.zone) : '', item: L.item ? itemName(L.item) : '', x: L.x || '' })
        + (L.events && L.events.length ? ' ' + L.events.map(evText).join(' · ') : '') : '';
      const hearts = n => '♥'.repeat(Math.max(1, Math.ceil(n / 20))) + '♡'.repeat(5 - Math.max(1, Math.ceil(n / 20)));
      const NICON = { hunger: '🍖', thirst: '💧', hygiene: '🫧', energy: '💤', fun: '🎾', affection: '🤲' };
      const needs = P.need(pet), ex = P.expr(pet);
      const status = `<div class="pet-status" role="status"><span class="chip">${t('pet.expr.' + ex)}</span>${needs.length ? needs.map(k => `<span class="chip warn">${NICON[k]} ${t('pet.needs.' + k)}</span>`).join('') : `<span class="chip">😊 ${t('pet.needs.ok')}</span>`}<span class="chip" aria-label="${t('pet.bond')}" title="${t('pet.bond')}">${hearts(pet.bond)}</span></div>`;
      const tab = (k, ico) => `<button class="pick" data-action="pet-view" data-view="${k}" aria-pressed="${view === k}"><b>${ico} ${t('pet.view.' + k)}</b></button>`;
      const tabs = `<div class="pick-grid three pet-tabs" role="group" aria-label="${t('pet.views')}">${tab('care', '🏠')}${tab('tricks', '🎓')}${tab('out', '🌳')}${tab('style', '🎀')}${tab('shop', '🛍')}${tab('info', '📒')}</div>`;
      const head = `<div class="guide-head"><h3>${esc(pet.name)}</h3><span class="tag">${t('pet.species.' + pet.species)} · ${t('pet.stage.' + stage)} · ${t('pet.trait.' + pet.trait)}</span></div>
        <div class="pet-stage"><canvas id="pet3d" role="img" aria-label="${t('pet.canvas', { name: esc(pet.name) })}"></canvas></div>${status}
        ${msg ? `<p class="pet-msg" role="status">${esc(msg)}</p>` : ''}`;
      const btn = (act, ico, label, extra = '', dis = false, small = '') => `<button class="option center" data-action="pet-act" data-act="${act}" ${extra} ${dis ? 'disabled' : ''}><b>${ico} ${label}</b>${small ? `<small>${small}</small>` : ''}</button>`;
      const asleep = !!pet.sleep, inv = pet.inv || {}, toys = pet.toys || [];
      let body = '';
      if (view === 'care') {
        const care = [btn('feed', '🍖', t('pet.act.feed'), '', asleep),
          btn('feed', '🥩', t('pet.act.premium'), 'data-food="food_prem"', asleep || (!(inv.food_prem > 0) && life.cash < 300), t('pet.left', { n: inv.food_prem || 0 })),
          btn('feed', '🦴', t('pet.act.treat'), 'data-food="treats"', asleep || !(inv.treats > 0), t('pet.left', { n: inv.treats || 0 })),
          pet.species !== 'fish' ? btn('water', '💧', t('pet.act.water'), '', asleep) : '',
          btn('bath', '🛁', t('pet.act.bath'), '', asleep),
          P.careAllowed(pet, 'brush') ? btn('brush', '🪮', t('pet.act.brush'), '', asleep) : '',
          btn('cuddle', '🤗', t('pet.act.cuddle')),
          asleep ? btn('wake', '☀️', t('pet.act.wake')) : btn('sleep', '🌙', t('pet.act.sleep'), '', pet.energy > 85),
          P.careAllowed(pet, 'watch') ? btn('watch', '👀', t('pet.act.watch')) : '',
          P.careAllowed(pet, 'spa') ? btn('spa', '💆', t('pet.act.spa'), '', asleep || life.cash < P.SPA_COST, money(P.SPA_COST)) : '',
          P.careAllowed(pet, 'home') ? btn('home', '🏠', t('pet.act.home'), '', asleep) : '',
          btn('photo', '📸', t('pet.act.photo'))].filter(Boolean).join('');
        const found = pet.found || {};
        const zones = P.careAllowed(pet, 'pat') ? `<p class="eyebrow">${t('pet.patTitle')}</p><div class="pick-grid three pet-zones">${P.ZONES.map(z => `<button class="pick" data-action="pet-act" data-act="pat" data-zone="${z}"><b>${found.zone === z ? '❤️ ' : found.hate === z ? '😾 ' : ''}${t('pet.zone.' + z)}</b></button>`).join('')}</div>
          <div class="row"><button class="small-btn" data-action="pet-act" data-act="pat" data-zone="back" data-kind="rough">🙌 ${t('pet.act.rough')}</button></div><p class="muted small">${t('pet.patNote')}</p>` : '';
        const play = [btn('play', '🏀', t('pet.act.play'), '', asleep)].concat(toys.map(k => btn('play', found.toy === k ? '❤️' : '🎾', t('pet.supply.' + k), `data-toy="${k}"`, asleep))).join('');
        body = `${parrotPanel(pet)}<div class="pick-grid three">${care}</div>${zones}<p class="eyebrow">${t('pet.playTitle')}</p><div class="pick-grid three">${play}</div>`;
      } else if (view === 'tricks') {
        const pend = pet.pend, live = pend && (pend.r === 'ok' || pend.r === 'half') && now - pend.t <= P.REWARD_WINDOW;
        const rewardBox = live ? `<div class="pet-reward" role="alert"><b>${t(pend.r === 'ok' ? 'pet.rewardNow' : 'pet.rewardHalf', { trick: t('pet.trick.' + pend.k) })}</b><div class="row">
          <button class="small-btn primary" data-action="pet-act" data-act="reward" data-kind="pat">🤲 ${t('pet.reward.pat')}</button>
          <button class="small-btn primary" data-action="pet-act" data-act="reward" data-kind="treat" ${inv.treats > 0 ? '' : 'disabled'}>🦴 ${t('pet.reward.treat')} · ${inv.treats || 0}</button></div></div>` : '';
        const TIER = ['pet.tier0', 'pet.tier1', 'pet.tier2', 'pet.tier3'];
        const group = cat => P.TRICKS.filter(x => x.cat === cat).map(x => { const okT = P.trickOk(pet, x.id), m = pet.tricks[x.id] || 0, tr = P.tierOf(m);
          return `<button class="trick ${tr === 3 ? 'done' : ''}" data-action="pet-act" data-act="train" data-trick="${x.id}" ${!okT || asleep || live ? 'disabled' : ''}><span><b>${t('pet.trick.' + x.id)}</b><small>${okT ? '★'.repeat(tr) + '☆'.repeat(3 - tr) + ' · ' + t(TIER[tr]) : x.bond && pet.bond < x.bond ? t('pet.trickBond') : t('pet.cannot')}</small></span></button>`; }).join('');
        body = `${rewardBox}<p class="muted small">${t('pet.tricksHow')}</p>
          <p class="eyebrow">${t('pet.trickCat.b')}</p><div class="tricks">${group('b')}</div>
          <p class="eyebrow">${t('pet.trickCat.k')}</p><div class="tricks">${group('k')}</div>
          <p class="eyebrow">${t('pet.trickCat.s')}</p><div class="tricks">${group('s')}</div>`;
      } else if (view === 'out') {
        const hrs = ms => Math.max(1, Math.ceil(ms / P.H));
        const routes = SP.walks ? Object.entries(P.ROUTES).map(([k, r]) => { const open = P.routeOk(pet, k), ready = P.walkReady(pet, k, now), wait = (pet.walkT[k] || 0) + P.WALK_COOLDOWN - now;
          return btn('walk', '🌳', t('pet.route.' + k), `data-route="${k}"`, !open || !ready || asleep, !open ? t('pet.routeLocked', { n: r.min }) : !ready ? t('pet.rest', { n: hrs(wait) }) : t('pet.walk')); }).join('') : `<p class="muted small">${t('pet.noWalk')}</p>`;
        const cat = state.petCat === 'tricks' ? 'tricks' : 'style';
        const tiers = Object.entries(P.CONTESTS).map(([k, c]) => { const open = P.contestOpen(pet, k), ready = P.contestReady(pet, k, now), wait = (pet.contT[k] || 0) + P.CONTEST_COOLDOWN - now;
          return `<button class="option center" data-action="pet-contest" data-tier="${k}" ${!open || !ready || asleep || life.cash < c.fee ? 'disabled' : ''}><b>🏆 ${t('pet.tier.' + k)}</b><small>${!open ? t('pet.tierLocked') : !ready ? t('pet.rest', { n: hrs(wait) }) : (cat === 'style' ? t('pet.theme', { theme: t('pet.tag.' + P.contestTheme(k, now)) }) + ' · ' : '') + money(c.fee)}</small><small>${t('pet.tierWins', { n: (pet.contests.wins || {})[k] || 0 })}</small></button>`; }).join('');
        const seg = `<div class="pick-grid" role="group" aria-label="${t('pet.contestCat')}"><button class="pick" data-action="pet-cat" data-cat="style" aria-pressed="${cat === 'style'}"><b>🎀 ${t('pet.cat.style')}</b></button><button class="pick" data-action="pet-cat" data-cat="tricks" aria-pressed="${cat === 'tricks'}"><b>🎓 ${t('pet.cat.tricks')}</b></button></div>`;
        body = `<p class="eyebrow">${t('pet.walks')}</p><div class="pick-grid">${routes}</div><p class="muted small">${t('pet.walkNote')}</p>
          <p class="eyebrow">${t('pet.contests', { won: pet.contests.won, played: pet.contests.played })}</p>${seg}<p class="muted small">${t(cat === 'style' ? 'pet.catStyleNote' : 'pet.catTricksNote')}</p><div class="pick-grid three">${tiers}</div>`;
      } else if (view === 'style') {
        const clubColors = CAA.Crest && CAA.Crest.colors && s.club ? CAA.Crest.colors(s.club) : [];
        const coat = pet.coat || 'nat', bg = pet.bg || 'none';
        const coats = P.COATS.map(c => { const on = coat === c.id, open = P.coatOpen(pet, c.id); return `<button class="swatch-btn" data-action="pet-coat" data-coat="${c.id}" aria-pressed="${on}" ${on ? '' : open ? '' : 'disabled'} title="${open ? esc(t('pet.coat.' + c.id)) : esc(t(c.lock === 'national' ? 'pet.lockedNational' : 'pet.lockedRegional'))}"><span class="coat-dot" style="background:${c.sample || '#c58a4a'}" aria-hidden="true"></span><small>${open ? '' : '🔒 '}${t('pet.coat.' + c.id)}</small></button>`; }).join('');
        const bgs = P.BACKGROUNDS.map(b => { const on = bg === b.id; return `<button class="swatch-btn" data-action="pet-bg" data-bg="${b.id}" aria-pressed="${on}"><span class="coat-dot" style="${b.color ? `background:${b.color}` : b.club ? `background:linear-gradient(135deg, ${esc(clubColors[0] || '#1b2140')} 50%, ${esc(clubColors[1] || '#141a2e')} 50%)` : 'background:#1b2140'}" aria-hidden="true"></span><small>${t('pet.bg.' + b.id)}</small></button>`; }).join('');
        const seen = pet.seen || {}, likeIco = id => seen[id] > 0 ? ' ❤️' : seen[id] < 0 ? ' 😒' : '';
        const slotGroups = P.SLOTS.map(sl => { const list = P.ITEMS.filter(i => i.slot === sl && pet.owned.includes(i.id)); return list.length ? `<p class="eyebrow">${t('pet.slot.' + sl)}</p><div class="shop">${list.map(i => { const on = pet.equipped[sl] === i.id; return `<div class="item${on ? ' on' : ''}"><span class="swatch" style="background:${i.color}" aria-hidden="true"></span><span><b>${t('pet.item.' + i.id)}${likeIco(i.id)}</b><small>${t('pet.rarity.' + i.rarity)} · ${i.tags.map(g => t('pet.tag.' + g)).join(', ')}</small></span><button class="small-btn" data-action="pet-equip" data-item="${i.id}">${on ? t('pet.unequip') : t('life.equip')}</button></div>`; }).join('')}</div>` : ''; }).join('');
        const prizes = P.ITEMS.filter(i => i.prize && !pet.owned.includes(i.id)).map(i => `<span class="chip" title="${esc(t('pet.un.' + i.un))}">🔒 ${t('pet.item.' + i.id)}</span>`).join('');
        const decor = P.DECOR.filter(d => d.fixed || pet.decor.includes(d.id)).map(d => `<button class="pick" data-action="pet-decor" data-op="toggle" data-item="${d.id}" aria-pressed="${!!pet.placed[d.id]}"><b>${t('pet.decor.' + d.id)}</b></button>`).join('');
        body = `<p class="eyebrow">${t('pet.wardrobe')}</p>${slotGroups || `<p class="muted small">${t('pet.wardrobeEmpty')}</p>`}<p class="muted small">${t('pet.likesNote')}</p>
          ${prizes ? `<details><summary>${t('pet.prizes')}</summary><p class="muted small">${t('pet.prizesNote')}</p><p>${prizes}</p></details>` : ''}
          <details><summary>${t('pet.coatTitle')}</summary><div class="pick-grid swatches">${coats}</div></details>
          <details><summary>${t('pet.bgTitle')}</summary><div class="pick-grid swatches">${bgs}</div></details>
          <details><summary>${t('pet.decorTitle')}</summary><div class="pick-grid three">${decor}</div></details>`;
      } else if (view === 'shop') {
        const today = P.stock(pet, now);
        const acc = today.map(id => { const i = P.BY_ID[id], owned = pet.owned.includes(id); return `<div class="item"><span class="swatch" style="background:${i.color}" aria-hidden="true"></span><span><b>${t('pet.item.' + id)}</b><small>${t('pet.slot.' + i.slot)} · ${t('pet.rarity.' + i.rarity)} · ${i.tags.map(g => t('pet.tag.' + g)).join(', ')}</small></span>${owned ? `<span class="tag">${t('pet.owned')}</span>` : `<button class="small-btn" data-action="pet-buy" data-item="${id}" ${life.style < i.cost ? 'disabled' : ''}>${i.cost} ${t('life.style')}</button>`}</div>`; }).join('');
        const supplies = P.SUPPLIES.map(x => { const own = x.kind === 'toy' && toys.includes(x.id); return `<div class="item"><span aria-hidden="true">${x.kind === 'toy' ? '🎾' : '🍖'}</span><span><b>${t('pet.supply.' + x.id)}</b><small>${x.qty ? '×' + x.qty : t('pet.forever')}</small></span>${own ? `<span class="tag">${t('pet.owned')}</span>` : `<button class="small-btn" data-action="pet-supply" data-item="${x.id}" ${life.cash < x.price ? 'disabled' : ''}>${money(x.price)}</button>`}</div>`; }).join('');
        const decor = P.DECOR.filter(d => !d.fixed && !d.un).map(d => { const own = pet.decor.includes(d.id); return `<div class="item"><span aria-hidden="true">🪴</span><span><b>${t('pet.decor.' + d.id)}</b></span>${own ? `<span class="tag">${t('pet.owned')}</span>` : `<button class="small-btn" data-action="pet-decor" data-op="buy" data-item="${d.id}" ${life.cash < d.price ? 'disabled' : ''}>${money(d.price)}</button>`}</div>`; }).join('');
        body = `<div class="statline"><span>${t('life.style')}</span><b>${life.style}</b><span>${t('life.cash')}</span><b>${money(life.cash)}</b></div>
          <p class="eyebrow">${t('pet.shopToday')}</p><p class="muted small">${t('pet.shopTodayNote')}</p><div class="shop">${acc}</div>
          <details><summary>${t('pet.shopSupplies')}</summary><div class="shop">${supplies}</div></details>
          <details><summary>${t('pet.decorShop')}</summary><div class="shop">${decor}</div></details>`;
      } else {
        const found = pet.found || {}, seenLove = Object.values(pet.seen || {}).some(v => v > 0), seenHate = Object.values(pet.seen || {}).some(v => v < 0), q = '❓';
        const likes = [[t('pet.like.zone'), found.zone ? t('pet.zone.' + found.zone) : q], [t('pet.like.hate'), found.hate ? t('pet.zone.' + found.hate) : q],
          [t('pet.like.toy'), found.toy ? t('pet.supply.' + found.toy) : q], [t('pet.like.food'), found.food ? t(found.food === 'food_prem' ? 'pet.act.premium' : 'pet.act.feed') : q],
          [t('pet.like.tag'), seenLove ? t('pet.tag.' + pet.likes.tag) : q], [t('pet.like.ntag'), seenHate ? t('pet.tag.' + pet.likes.ntag) : q]];
        const pers = Object.entries(pet.pers || {}).filter(([, v]) => v >= 0.65).map(([k]) => `<span class="chip">${t('pet.pers.' + k)}</span>`).join('');
        const facts = [t('pet.upkeepSeason', { n: SP.upkeep })]; if (SP.fame) facts.push(t('pet.fameBonus', { n: SP.fame })); if (SP.calm) facts.push(t('pet.calmBonus')); if (SP.risk) facts.push(t('pet.riskNote'));
        const albumTxt = m => esc(t('pet.album.' + m.key, { name: pet.name, x: m.x ? (m.key === 'trick' ? t('pet.trick.' + m.x) : m.key === 'route' ? t('pet.route.' + m.x) : m.key === 'grew' ? t('pet.stage.' + m.x) : m.key === 'contestWin' ? t('pet.tier.' + m.x) : m.key === 'toy' ? t('pet.supply.' + m.x) : m.key === 'favZone' ? t('pet.zone.' + m.x) : m.key === 'lovedAcc' || m.key === 'gift' ? t('pet.item.' + m.x) : m.key === 'favFood' ? t(m.x === 'food_prem' ? 'pet.act.premium' : 'pet.act.feed') : m.x) : '' }));
        const album = (pet.album || []).slice().reverse().slice(0, 12).map(m => `<li><span class="muted">${seasonLabel(m.year)} · ${t('pet.week', { n: m.week })}</span> ${m.key === 'photo' ? '📸 ' : ''}${albumTxt(m)}</li>`).join('');
        const vol = CAA.PetAudio ? CAA.PetAudio.volume() : 0;
        body = `<p class="eyebrow">${t('pet.persTitle')}</p><p>${pers || `<span class="chip">${t('pet.trait.' + pet.trait)}</span>`}</p>
          <p class="eyebrow">${t('pet.likesTitle')}</p><dl class="pet-likes">${likes.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>
          ${album ? `<details open><summary>${t('pet.albumTitle')}</summary><ul class="news">${album}</ul></details>` : ''}
          <details><summary>${t('pet.facts')}</summary><p>${facts.map(f => `<span class="chip">${f}</span>`).join('')}</p></details>
          ${CAA.PetAudio ? `<p class="eyebrow">${t('pet.sound')}</p><div class="pick-grid three" role="group" aria-label="${t('pet.sound')}">${[[0, 'pet.vol.off'], [0.35, 'pet.vol.low'], [0.7, 'pet.vol.high']].map(([v, k]) => `<button class="pick" data-action="pet-vol" data-vol="${v}" aria-pressed="${Math.abs(vol - v) < 0.05}"><b>${t(k)}</b></button>`).join('')}</div>` : ''}
          <details><summary>${t('pet.renameTitle')}</summary><label for="pet-rename-name">${t('pet.name')}<input id="pet-rename-name" maxlength="20" value="${esc(draft('pet-rename-name', pet.name))}"></label>
          <button class="cta" data-action="pet-rename">${t('pet.rename')}</button></details>
          <p class="muted small">${t('pet.noDeath')}</p>`;
      }
      return `<section class="card pet">${head}${tabs}${body}</section>`;
    }
    // ===== Tienda (adaptación de ui-shop del fútbol): escaparate semanal, ofertas, tiers, conjuntos y requisitos =====
    function statText(stats) { return Object.entries(stats || {}).map(([k, v]) => `${v > 0 ? '+' : ''}${v} ${t('attr.' + k)}`).join(' · '); }
    function reqText(req) { if (!req) return ''; const k = Object.keys(req)[0]; return k === 'ch' ? t('shop.req.ch', { name: t('ch.' + req.ch) }) : t('shop.req.' + k, { n: req[k] }); }
    function styleShopHtml() {
      const s = state.career.summary, life = s.life || { owned: [], equipment: {}, style: 0, cash: 0 }, packs = CAA.Content.packs();
      return `<section class="card"><div class="guide-head"><h3>${t('life.shop')}</h3><span class="tag">${t('life.style')}: ${life.style} · ${t('life.cash')}: ${life.cash}</span></div><div class="shop">${packs.shop.items.map(i => {
        const owned = life.owned.includes(i.id), equipped = (life.equipment || {})[i.slot] === i.id;
        return `<div class="item"><span class="swatch" style="background:${esc(i.color)}" aria-hidden="true"></span><span><b>${esc(loc(i.name))}</b><small>${t('slot.' + i.slot)} · ${i.cost} ${t('life.style')}</small></span>${owned ? `<button class="small-btn" data-action="life-equip" data-item="${i.id}" ${equipped ? 'disabled' : ''}>${equipped ? t('me.equipped') : t('life.equip')}</button>` : `<button class="small-btn" data-action="life-buy" data-item="${i.id}" ${(life.style || 0) < i.cost ? `disabled aria-label="${esc(t('life.buy') + ' · ' + t('err.not_enough_style'))}"` : ''}>${t('life.buy')}</button>`}</div>`; }).join('')}</div></section>`;
    }
    function renderShop() {
      if (!hasCareer()) return ui.renderHome();
      const g = state.career.summary.gear; if (!g) return '';
      const money = n => n.toLocaleString(CAA.I18N.getLocale()) + ' €';
      const tier = k => CAA.Gear.TIERS[k];
      const card = i => `<div class="gear-item${i.equipped ? ' on' : ''}${i.locked ? ' locked' : ''}"><span class="swatch" style="background:${esc(i.color)}" aria-hidden="true"></span>
        <div class="gi-body"><b>${esc(loc(i.name))}</b>${i.owned ? ` <span class="tier" style="--tier:${tier(i.tier).c}">${t('tier.' + tier(i.tier).id)}</span>` : ''}${i.offer ? ` <span class="tag offer">-30 %</span>` : ''}
        <small>${t('slot.' + i.slot)}${i.set ? ' · ' + t('set.' + i.set) : ''}</small><small class="ok">${esc(statText(i.stats))}${i.extra ? (Object.keys(i.stats).length ? ' · ' : '') + esc(statText(Object.fromEntries(Object.entries(i.extra).map(([k, v]) => ['x' + k, v])))) : ''}</small>
        ${i.affix ? `<small class="gear-affix">✦ ${t('gear.affix')}: +${i.affix.v} ${t('attr.' + i.affix.k)}</small>` : ''}
        ${i.owned && i.main ? `<small class="muted">${t('gear.wear', { lvl: i.wearLevel, max: g.wearSteps.length, n: i.wear, next: g.wearSteps[i.wearLevel] || g.wearSteps[g.wearSteps.length - 1], attr: t('attr.' + i.main) })}</small>` : ''}
        ${i.delta && Object.keys(i.delta).length ? `<small class="gear-delta">${t('gear.vsEquipped')}: ${Object.entries(i.delta).map(([k, v]) => `<span class="${v > 0 ? 'ok' : 'bad'}">${v > 0 ? '+' : ''}${v} ${t('attr.' + k)}</span>`).join(' ')}</small>` : ''}
        ${i.locked ? `<small class="muted">🔒 ${esc(reqText(i.req))}</small>` : ''}</div>
        <div class="gi-act">${!i.owned ? `<button class="small-btn primary" data-action="gear-op" data-op="buy" data-item="${i.id}" ${i.locked || g.cash < i.price ? 'disabled' : ''}>${money(i.price)}</button>`
          : `${i.equipped ? `<button class="small-btn" data-action="gear-op" data-op="unequip" data-item="${i.id}">${t('shop.unequip')}</button>` : `<button class="small-btn" data-action="gear-op" data-op="equip" data-item="${i.id}">${t('life.equip')}</button>`}
             ${i.upgradeCost ? `<button class="small-btn" data-action="gear-op" data-op="upgrade" data-item="${i.id}" ${g.cash < i.upgradeCost ? 'disabled' : ''} aria-label="${t('shop.upgradeTo', { tier: t('tier.' + tier(i.tier + 1).id) })}">⬆ ${money(i.upgradeCost)}</button>` : ''}
             ${i.matCost ? `<button class="small-btn" data-action="gear-op" data-op="upgradeMat" data-item="${i.id}" ${g.mat < i.matCost ? 'disabled' : ''} aria-label="${t('gear.upgradeMat', { tier: t('tier.' + tier(i.tier + 1).id), n: i.matCost })}">⬆ 🧵${i.matCost}</button>` : ''}
             ${i.canReforge ? `<button class="small-btn" data-action="gear-op" data-op="reforge" data-item="${i.id}" ${g.mat < g.reforgeMat ? 'disabled' : ''} aria-label="${t('gear.reforgeLabel', { n: g.reforgeMat })}">✦ 🧵${g.reforgeMat}</button>` : ''}`}</div></div>`;
      const featured = g.items.filter(i => i.featured || i.offer);
      // Catálogo por ranuras plegadas (antes, todas las piezas una detrás de otra: más de 8.000 px).
      const bySlot = g.slots.map(sl => { const its = g.items.filter(i => i.slot === sl); if (!its.length) return ''; const own = its.filter(i => i.owned).length;
        return `<details class="shop-slot"><summary><span>${t('slot.' + sl)}</span><small class="muted">${t('shop.slotCount', { own, n: its.length })}</small></summary><div class="gear-list">${its.map(card).join('')}</div></details>`; }).join('');
      const eff = g.effective;
      return `<section class="card shop-head"><span class="eyebrow">${t('shop.kicker')}</span><h2>${t('more.shop')}</h2><p class="muted small">${t('shop.desc', { att: g.cap.att, total: g.cap.total })}</p>
        <div class="statline"><span>${t('life.cash')}</span><b>${money(g.cash)}</b><span>${t('gear.mat')}</span><b>🧵 ${g.mat}</b></div>
        <button class="cta" data-tab="gear">👟 ${t('gr.open')}${g.boxes.length ? ` · 🎁 ${g.boxes.length}` : ''}</button>
        <details class="shop-how"><summary>${t('shop.howTitle')}</summary><p class="muted small">${t(g.team ? 'gear.howCoach' : 'gear.how', { box: 6, n: g.since })}</p>
        <p class="small">${eff.total ? t('shop.effective', { stats: statText(eff.attrs) }) : t('shop.none')}${eff.sets.length ? ' · ' + t('shop.sets', { sets: eff.sets.map(x => t('set.' + x)).join(', ') }) : ''}</p></details></section>
        <section class="card"><h3>${t('shop.week')}</h3><div class="gear-list">${featured.map(card).join('')}</div></section>
        <section class="card"><h3>${t('shop.catalog')}</h3>${bySlot}</section><details class="card more-week"><summary>${t('shop.styleTitle')}</summary>${styleShopHtml()}</details>`;
    }
    // Cajas del patrocinador y reforja (en el vestidor).
    function gearBoxes(g) {
      const tier = k => CAA.Gear.TIERS[k];
      const boxCards = g.boxes.map(b => `<section class="card gear-box"><div class="guide-head"><h3>🎁 ${t('gear.box')}</h3><span class="tag led">${t('gear.reason.' + b.reason)}</span></div><p class="muted small">${t('gear.boxPick')}</p>
        <div class="gear-choices">${b.options.map((o, ix) => `<div class="gear-choice" style="--tier:${tier(o.tier).c}">${CAA.GearIcons ? CAA.GearIcons.svg(o.slot, o.color, tier(o.tier).c, 48) : ''}
          <b>${esc(loc(o.name))}</b><span class="tier" style="--tier:${tier(o.tier).c}">${t('tier.' + tier(o.tier).id)}</span><small>${t('slot.' + o.slot)}${o.set ? ' · ' + t('set.' + o.set) : ''}</small>
          <small class="ok">${esc(statText(o.stats))}${o.affix ? ` · ✦ +${o.affixVal} ${t('attr.' + o.affix)}` : ''}</small><small class="muted">${t('gear.outcome.' + o.outcome, { n: o.mat })}</small>
          <button class="small-btn primary" data-action="gear-op" data-op="claim" data-box="${b.id}" data-index="${ix}">${t('gear.pick')}</button></div>`).join('')}</div></section>`).join('');
      const reforge = g.reforge ? (() => { const it = g.items.find(x => x.id === g.reforge.item); return `<section class="card gear-box" role="region" aria-label="${t('gear.reforgeTitle')}"><h3>✦ ${t('gear.reforgeTitle')}: ${esc(loc(it.name))}</h3><p class="muted small">${t('gear.reforgeDesc')}</p><div class="row">${g.reforge.options.map(k => `<button class="small-btn primary" data-action="gear-op" data-op="reforgePick" data-item="${it.id}" data-affix="${k}">+${it.affix ? it.affix.v : ''} ${t('attr.' + k)}</button>`).join('')}</div></section>`; })() : '';
      return boxCards + reforge;
    }
    // ===== Aspecto (look56) =====
    function renderLook() {
      if (!hasCareer()) return ui.renderHome();
      const g = state.career.summary.gear; if (!g) return '';
      const L = g.look, LK = CAA.Gear.LOOK;
      const sw = (field, list, cur, isColor) => `<div class="pick-grid swatches" role="group" aria-label="${t('look.' + field)}">${list.map((v, i) => { const val = isColor ? i : v; const on = String(cur) === String(val); return `<button class="pick${isColor ? ' color' : ''}" data-action="look-set" data-field="${field}" data-value="${esc(String(val))}" aria-pressed="${on}" ${isColor ? `style="--sw:${v}" aria-label="${t('look.' + field)} ${i + 1}"` : ''}>${isColor ? '' : `<b>${t('look.' + field + '.' + v)}</b>`}</button>`; }).join('')}</div>`;
      return `<section class="card"><span class="eyebrow">${t('look.kicker')}</span><h2>${t('more.look')}</h2>${avatarHtml()}
        <h3 class="eyebrow">${t('look.skin')}</h3>${sw('skin', LK.skin, L.skin, true)}
        <h3 class="eyebrow">${t('look.hair')}</h3>${sw('hair', LK.hair, L.hair)}
        <h3 class="eyebrow">${t('look.hairColor')}</h3>${sw('hairColor', LK.hairColor, L.hairColor, true)}
        <h3 class="eyebrow">${t('look.beard')}</h3>${sw('beard', LK.beard, L.beard)}
        <h3 class="eyebrow">${t('look.celebration')}</h3>${sw('celebration', LK.celebration, L.celebration)}
        <p class="muted small">${t('look.note')}</p><button class="small-btn" data-tab="shop">🛍 ${t('more.shop')}</button></section>`;
    }
    return { renderMeStats, renderMeTrain, renderMeOffcourt, renderMeTrophies, gearBoxes, avatarProfile, face, avatarHtml, drawPet, drawScene, drawAvatar, renderCromo, playerCard, renderMe, renderSquad, parrotStatus, paintParrot, parrotPanel, renderPet, statText, reqText, styleShopHtml, renderShop, renderLook };
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
