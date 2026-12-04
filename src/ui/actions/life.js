(function (root) {
  'use strict';
  // Acciones · YO: decisiones de vida, tienda, minijuegos, momentos y mascota.
  // Cada entrada recibe (name, el) igual que antes en la cadena de action(); lo compartido llega en `ui`.
  const CAA = root.CAA = root.CAA || {};
  const doc = root.document;
  CAA.UIActions = CAA.UIActions || {};
  CAA.UIActions["life"] = function (ui) {
    const { acceptCareer, arcadeBegin, arcadeRelease, draft, drawAvatar, haptic, notify, state, t } = ui;
    const exact = {}, patterns = [];
    exact["life-event"] = async (name, el) => {
      const optionId = el && el.dataset.option;
      const res = await ui.worker.send('career.event', { state: state.career.state, optionId });
      await acceptCareer(res);
      root.requestAnimationFrame(() => { const card = doc.querySelector('.outcome'), J = CAA.Juice; if (!card || !J) return; if (card.classList.contains('bad')) { J.shake(card, 0.6); if (ui.audio) ui.audio.play('fail'); } else { J.pop(card, 1.03); J.burstAt(card, { count: 18, colors: ['#36b98a', '#ffffff', '#ffb21e'] }); if (ui.audio) ui.audio.play('success'); } }); };
    const h1 = async (name, el) => {
      const itemId = el && el.dataset.item;
      const res = await ui.worker.send(name === 'life-buy' ? 'career.buy' : 'career.equip', { state: state.career.state, itemId });
      await acceptCareer(res);
    };
    for (const k of ["life-buy","life-equip"]) exact[k] = h1;
    const h2 = async (name, el) => {
      const type = name === 'life-buzzer-auto' ? 'buzzer' : 'freeThrow';
      const res = await ui.worker.send('career.practice', { state: state.career.state, config: { auto: true, type } });
      await acceptCareer(res); state.practice = { result: res.practice };
    };
    for (const k of ["life-practice-auto","life-buzzer-auto"]) exact[k] = h2;
    const h3 = async (name, el) => {
      const type = name === 'life-buzzer-start' ? 'buzzer' : 'freeThrow';
      const res = await ui.worker.send('career.practice.begin', { state: state.career.state, config: { type } });
      await acceptCareer(res); state.practice = { start: root.performance.now(), type: res.practice.type, id: res.practice.id, result: null };
    };
    for (const k of ["life-practice-start","life-buzzer-start","life-practice-resume"]) exact[k] = h3;
    exact["life-practice-cancel"] = async (name, el) => {
      const res = await ui.worker.send('career.practice.cancel', { state: state.career.state }); await acceptCareer(res); state.practice = null;
    };
    exact["life-practice-release"] = async (name, el) => {
      if (state.practice && state.practice.start != null) {
        const releaseTick = Math.round((root.performance.now() - state.practice.start) / 1000 * CAA.Minigames.HZ);
        const res = await ui.worker.send('career.practice.resolve', { state: state.career.state, config: { type: state.practice.type || 'freeThrow', id: state.practice.id, releaseTick } });
        await acceptCareer(res); state.practice = { result: res.practice }; if (ui.audio) ui.audio.play(res.practice.made ? 'swish' : 'rim'); haptic(res.practice.made ? 'success' : 'fail');
      }
    };
    exact["life-guide-next"] = async (name, el) => {
      const res = await ui.worker.send('career.guide', { state: state.career.state });
      await acceptCareer(res);
    };
    exact["moment-open"] = async (name, el) => { state.moment = { id: el.dataset.id, side: 1, tactic: 'normal', result: null }; root.scrollTo && root.scrollTo(0, 0); };
    exact["moment-set"] = async (name, el) => { if (state.moment) { state.moment[el.dataset.field] = el.dataset.field === 'side' ? Number(el.dataset.value) : el.dataset.value; state.moment.result = null; } };
    exact["moment-play"] = async (name, el) => { const m = state.moment; m.result = CAA.Moments.play(m.id, m.side, m.tactic, 'moment-' + Date.now() % 100000); if (ui.audio) ui.audio.play(m.result.won ? 'success' : 'buzzer'); };
    exact["pet-species"] = async (name, el) => { state.petSpecies = el.dataset.species; };
    exact["pet-view"] = async (name, el) => { state.petView = el.dataset.view; };
    exact["pet-parrot"] = async (name, el) => {
      if (!state.career.state || !state.career.summary.pet) throw new Error(t('career.empty'));
      if (!CAA.Parrot) throw new Error(t('pet.parrot.unsupported'));
      const op = el.dataset.op || 'record', parrot = CAA.Parrot;
      const reward = async () => { const res = await ui.worker.send('career.pet', { state: state.career.state, config: { op: 'speak' } }); await acceptCareer(res); };
      if (op === 'record') {
        if (parrot.info().status === 'recording') {
          // Al parar, el loro repite la toma sin pedir otro toque: es lo que hace un loro.
          try { await parrot.finish(); } catch (e) { notify(t('pet.parrot.' + (e.code || 'failed')), true); }
          if (parrot.info().ready) { try { await parrot.say(); await reward(); } catch (_) {} }
        } else { try { await parrot.start(); } catch (e) { notify(t('pet.parrot.' + (e.code || 'failed')), true); } }
      } else if (op === 'say') {
        try { await parrot.say(); await reward(); } catch (e) { notify(t('pet.parrot.' + (e.code || 'failed')), true); }
      } else if (op === 'forget') { parrot.forget();
      } else if (op === 'text') {
        const text = draft('parrot-text', '').trim();
        if (!text) notify(t('pet.parrot.emptyText'), true);
        else { await parrot.sayText(text, CAA.I18N.getLocale()); await reward(); }
      }
    };
    exact["live-hero"] = async (name, el) => {
      state.heroShot = { aimStart: root.performance.now() }; if (ui.audio) ui.audio.play('whistle');
    };
    const h15 = async (name, el) => {
      if (!state.career.state) throw new Error(t('career.empty'));
      const res = await ui.worker.send('career.arcade', { state: state.career.state, start: true, type: el.dataset.game || (state.career.state.life.pendingArcade || {}).type, diff: state.arcadeDiff || 'normal', contest: el.dataset.contest === '1' });
      await acceptCareer(res); arcadeBegin(res.arcade.pending);
    };
    for (const k of ["arcade-start","arcade-resume"]) exact[k] = h15;
    exact["arcade-auto"] = async (name, el) => {
      if (!state.career.state) throw new Error(t('career.empty'));
      if (!state.career.state.life.pendingArcade) { const st = await ui.worker.send('career.arcade', { state: state.career.state, start: true, type: el.dataset.game, diff: state.arcadeDiff || 'normal' }); await acceptCareer(st); }
      const pend = state.career.state.life.pendingArcade;
      const res = await ui.worker.send('career.arcade', { state: state.career.state, auto: true });
      await acceptCareer(res); arcadeBegin(pend); state.arcade.final = res.arcade; state.arcade.phase = 'done'; state.arcade.round = CAA.Arcade.GAMES[pend.type].rounds - 1; state.arcade.live = { score: res.arcade.score, opponent: res.arcade.opponent || 0 };
    };
    exact["celebrate"] = async (name, el) => { state.celebrate = root.performance.now(); state.busy = false; drawAvatar(); if (ui.audio) ui.audio.play('success'); return; };
    exact["arcade-diff"] = async (name, el) => { state.arcadeDiff = el.dataset.diff; };
    exact["arcade-release"] = async (name, el) => { state.busy = false; arcadeRelease(); return; };
    exact["arcade-cancel"] = async (name, el) => {
      const res = await ui.worker.send('career.arcade', { state: state.career.state, cancel: true }); await acceptCareer(res); state.arcade = null; if (state.tab === 'arcade') state.tab = 'train';
    };
    exact["plus-block"] = async (name, el) => { state.plusBlock = el.dataset.block; };
    exact["plus-op"] = async (name, el) => {
      if (!state.career.state) throw new Error(t('career.empty'));
      let args = {}; try { args = JSON.parse(el.dataset.args || '{}'); } catch (_) {}
      const r = await ui.worker.send('career.plus', { state: state.career.state, config: Object.assign({ now: Date.now() }, args, { op: el.dataset.op }) });
      await acceptCareer(r);
      if (el.dataset.op === 'style.watch') { state.tab = 'match'; state.screen = 'game'; }
      haptic('select');
    };
    exact["pet-cat"] = async (name, el) => { state.petCat = el.dataset.cat === 'tricks' ? 'tricks' : 'style'; };
    exact["pet-vol"] = async (name, el) => { if (CAA.PetAudio) { CAA.PetAudio.volume(+el.dataset.vol); CAA.PetAudio.fx('pop'); } };
    // La mascota vive en tiempo real: sus acciones se aplican aquí mismo (sin ir al worker), para que premiar un truco
    // a tiempo funcione y cada caricia responda al instante. Es la misma lógica del motor (CAA.Career.petOp).
    const PET_FX = { feed: 'munch', feedFav: 'munch', feedPremium: 'munch', feedTreat: 'munch', water: 'slurp', bath: 'splash', bathCat: 'splash', bathFish: 'splash', brush: 'brush', brushShine: 'sparkle',
      patLove: 'sparkle', play: 'bounce', playToy: 'bounce', playFav: 'bounce', walk: 'whistle', try_ok: 'pop', try_half: 'tap', try_fall: 'fail', try_distracted: 'fail', try_other: 'tap',
      rewardGood: 'success', trickLearned: 'success', rewardCapped: 'success', rewardWasted: 'fail', sleep: 'snore', newItem: 'coin', newDecor: 'coin', newToy: 'coin', newFood: 'coin', wearLove: 'sparkle' };
    const PET_VOICE = { patLove: 'happy', cuddle: 'happy', feedFav: 'excited', playFav: 'excited', trickLearned: 'excited', wearLove: 'happy', patHate: 'sad', wearHate: 'sad', bathCat: 'sad', asleep: null, wake: 'happy', walk: 'excited' };
    const PET_REACT = { patLove: 'love', cuddle: 'love', wearLove: 'love', feedFav: 'love', playFav: 'hop', trickLearned: 'hop', try_ok: 'hop', rewardGood: 'hop', patHate: 'sad', wearHate: 'sad', bathCat: 'sad', rewardWasted: 'sad' };
    patterns.push({ test: name => name.startsWith('pet-'), run: async (name, el) => {
      if (!state.career.state) throw new Error(t('career.empty'));
      const nameEl = doc.getElementById('pet-name'), d = el.dataset, now = Date.now();
      const nameValue = draft('pet-rename-name', state.career.summary && state.career.summary.pet ? state.career.summary.pet.name : '');
      const config = name === 'pet-adopt' ? { op: 'adopt', species: state.petSpecies || 'dog', name: nameEl ? nameEl.value : '' }
        : name === 'pet-act' ? { op: 'act', action: d.act, trick: d.trick, premium: d.premium === '1', food: d.food, toy: d.toy, route: d.route, zone: d.zone, kind: d.kind }
        : name === 'pet-contest' ? { op: 'contest', tier: d.tier, cat: state.petCat || 'style' }
        : name === 'pet-coat' ? { op: 'coat', coat: d.coat }
        : name === 'pet-bg' ? { op: 'bg', bg: d.bg }
        : name === 'pet-rename' ? { op: 'rename', name: nameValue }
        : name === 'pet-decor' ? { op: d.op === 'buy' ? 'decorBuy' : 'decorToggle', item: d.item }
        : { op: name === 'pet-buy' ? 'buy' : name === 'pet-supply' ? 'supply' : 'equip', item: d.item };
      config.now = now;
      const st = state.career.state, cash0 = st.life ? st.life.cash : 0, out = CAA.Career.petOp(st, config);
      if (st.life && Math.abs(st.life.cash - cash0) >= 1) state.juice = (state.juice || []).concat({ k: 'cash', d: st.life.cash - cash0 });
      state.career.summary = Object.assign({}, state.career.summary, { pet: st.pet, life: st.life, hash: st.hash });
      if (ui.persistSoon) ui.persistSoon(); else await acceptCareer({ state: st, summary: state.career.summary });
      const pet = st.pet, key = name === 'pet-contest' ? (out.place === 1 ? 'rewardGood' : 'rewardWasted') : pet && pet.last ? pet.last.key : '';
      const A = CAA.PetAudio, stage = pet ? CAA.Pet.stageOf(pet) : 'adult';
      if (A) { if (PET_FX[key]) A.fx(PET_FX[key]); if (PET_VOICE[key]) A.voice(pet.species, stage, PET_VOICE[key]); else if (name === 'pet-act' && key !== 'asleep' && Math.random() < 0.4) A.voice(pet.species, stage, 'happy'); }
      else if (ui.audio) ui.audio.play(name === 'pet-contest' ? (out.place === 1 ? 'success' : 'click') : 'bounce');
      state.petReact = PET_REACT[key] ? { k: PET_REACT[key], t0: root.performance.now() / 1000 } : null;
      haptic(name === 'pet-contest' ? (out.place === 1 ? 'success' : 'tap') : 'tap');
      if (key === 'try_ok' || key === 'try_half') { if (ui.petRewardTimer) root.clearTimeout(ui.petRewardTimer); ui.petRewardTimer = root.setTimeout(() => { ui.petRewardTimer = null; if (doc.getElementById('pet3d') && ui.render) ui.render(); }, CAA.Pet.REWARD_WINDOW + 100); }
      if (name === 'pet-act' && CAA.Juice && PET_REACT[key] === 'love') root.requestAnimationFrame(() => { const at = doc.querySelector('#pet3d, .pet-stage'); if (at) { CAA.Juice.floatText('♥', at, 'good'); CAA.Juice.burstAt(at, { count: 12, speed: 140, colors: ['#ff6fae', '#ffffff', '#ffb21e'] }); } });
      if (name === 'pet-contest') notify(t('pet.contestResult', { place: out.place, score: out.score, tier: t('pet.tier.' + out.tier) }) + (out.unlocked.length ? ' · ' + t('pet.unlocked', { items: out.unlocked.map(id => t((id.startsWith('trophy_') ? 'pet.decor.' : 'pet.item.') + id)).join(', ') }) : ''));
    } });
    return { exact, patterns };
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
