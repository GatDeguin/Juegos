/* ---------- Interfaz ---------- */
let sayT = 0; function say(t, d = 1.4, big) { const e = $('#say'); e.textContent = t; e.classList.toggle('big', !!big); e.style.opacity = 1; sayT = d; }
const Haptic = (ms, k) => { const p = input.pad; if (p && p.vibrationActuator) p.vibrationActuator.playEffect('dual-rumble', { duration: Math.min(260, ms), strongMagnitude: k, weakMagnitude: k * .7 }).catch(() => { }); else if (navigator.vibrate && matchMedia('(pointer:coarse)').matches) navigator.vibrate(Math.min(60, ms * .3)); };
const FIG = { cabeza: 'M30 4c6 0 9 4 9 10s-4 11-9 11-9-5-9-11 3-10 9-10z', cuello: 'M26 25h8v5h-8z', pecho: 'M17 31h26l-2 23H19z', vientre: 'M19 55h22l1 15H18z', brazoD: 'M15 32l-6 22-2 20 5 1 4-19 1-24z', brazoI: 'M45 32l6 22 2 20-5 1-4-19-1-24z', piernaD: 'M18 71h11l-2 27-1 28h-7l-1-28z', piernaI: 'M42 71H31l2 27 1 28h7l1-28z' };
const Hud = {
  hurtA: 0, hurtS: 0,
  fig(el, mirror) { el.innerHTML = '<svg viewBox="0 0 60 130" aria-hidden="true"' + (mirror ? ' style="transform:scaleX(-1)"' : '') + '>' + Object.entries(FIG).map(([k, d]) => `<path data-z="${k}" d="${d}"/>`).join('') + '</svg>'; el._p = [...el.querySelectorAll('path')]; },
  paint(el, b) { for (const p of el._p) { const z = p.dataset.z, f = b.frac(z), m = armorAt(b.gear, z); p.style.fill = f <= 0 ? '#5a0f0c' : `color-mix(in srgb, ${MATS[m].metal ? '#a9b7c2' : m === 'acolchado' ? '#c3ab7c' : '#e4dac6'} ${Math.round(f * 100)}%, #a3211a)`; } },
  hurt(t, s) { this.hurtA = clamp(.25 + t * .022, .2, .95); this.hurtS = s; },
  update(dt, pl, en) {
    const left=Game.repo+1-Combat.time, cue=$('#replica')
    cue.hidden=Game.st!=='fight'||left<=0||left>1
    if(!cue.hidden)cue.firstElementChild.style.transform='scaleX('+left+')'
    if (sayT > 0 && (sayT -= dt) <= 0) $('#say').style.opacity = 0; this.hurtA = Math.max(0, this.hurtA - dt * .9); const low = pl.alive ? clamp((45 - pl.body.vit) / 45, 0, 1) : 1; $('#pain').style.opacity = Math.max(this.hurtA, low * (.36 + .14 * Math.sin(performance.now() / 260))); $('#pain').style.backgroundPosition = `${50 + this.hurtS * 30}% 50%`;
    const sh = pl.body.shock; Post.golpe = Math.max(sh > 45 ? (sh - 45) * .012 : 0, Post.golpe - dt * 2.6); this.sat = 1 - low * .75; if (low > .3 && pl.alive && (this.hb = (this.hb || 0) - dt) <= 0) { Snd.heart(); this.hb = lerp(1.1, .6, low); }
    if ((this.pt = (this.pt || 0) - dt) <= 0) { this.pt = .12; this.paint($('#figMe'), pl.body); this.paint($('#figHe'), en.body); $('#breath i').style.transform = `scaleX(${pl.breath / 100})`; $('#breath').classList.toggle('low', pl.breath < 30); $('#camwarn').hidden = !(input.mode !== 'mouse' && Cam.cal && Cam.lost > .7); $('#pts').textContent = Game.pts ? Game.pts.toLocaleString('es-AR') : ''; if (Game.debug) $('#dbg').textContent = Medir.texto(); }
  },
  visor(h) { const v = $('#visor'), B = d => `<defs><filter id="sf" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="${d}"/></filter><linearGradient id="vg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#17140f"/><stop offset=".5" stop-color="#2a251d"/><stop offset="1" stop-color="#0b0a08"/></linearGradient></defs>`; v.innerHTML = h === 'yelmo' ? `<svg viewBox="0 0 100 100" preserveAspectRatio="none">${B('.5')}<path filter="url(#sf)" fill="url(#vg)" fill-rule="evenodd" d="M-5-5h110v110H-5zM2 25Q26 17 48.8 19V67Q24 69 3 60zM51.2 19Q74 17 98 25L97 60Q76 69 51.2 67zM20 79a1 1.7 0 1 0 .1 0zM27 83a1 1.7 0 1 0 .1 0zM34 86a1 1.7 0 1 0 .1 0zM41 88a1 1.7 0 1 0 .1 0zM59 88a1 1.7 0 1 0 .1 0zM66 86a1 1.7 0 1 0 .1 0zM73 83a1 1.7 0 1 0 .1 0zM80 79a1 1.7 0 1 0 .1 0z"/></svg>` : h === 'capelina' ? `<svg viewBox="0 0 100 100" preserveAspectRatio="none">${B('.8')}<path filter="url(#sf)" fill="url(#vg)" d="M-5-5h110V11Q50-1-5 11z"/></svg>` : ''; }
};
Hud.fig($('#figMe')); Hud.fig($('#figHe'), true);

/* ---------- Medición reproducible (tecla F) ---------- */
const Medir = { a: [], on: false, t0: 0, push(ms) { if (this.a.length > 7200) this.a.shift(); this.a.push(ms); }, pc(p) { const s = [...this.a].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * p))] : 0; }, reset() { this.a.length = 0; this.t0 = performance.now(); },
  datos() { const s = this.a.reduce((x, y) => x + y, 0), n = this.a.length || 1; return { segundos: +(s / 1000).toFixed(1), fps: +(1000 * n / s).toFixed(1), p50: +this.pc(.5).toFixed(2), p95: +this.pc(.95).toFixed(2), p99: +this.pc(.99).toFixed(2), bajo1: +(1000 / this.pc(.99)).toFixed(1), largos: this.a.filter(x => x > 33.4).length, cpu: +(this.cpu || 0).toFixed(2), dibujos: renderer.info.render.calls, triangulos: renderer.info.render.triangles, imagen: `${Post.w}x${Post.h}`, perfil: Post.q.nombre, camara: Cam.ready ? { hz: +(Cam.fps || 0).toFixed(1), ms: +(Cam.lat || 0).toFixed(1), hilo: Cam.hilo } : null }; },
  texto() { const d = this.datos(); return `${d.fps} fps   p50 ${d.p50}   p95 ${d.p95}   p99 ${d.p99} ms\n1% bajo ${d.bajo1} fps   cuadros largos ${d.largos}\ncpu ${d.cpu} ms   ${d.dibujos} dibujos   ${(d.triangulos / 1000) | 0}k triángulos\n${d.imagen}   ${d.perfil}` + (d.camara ? `\ncámara ${d.camara.hz} Hz, ${d.camara.ms} ms, hilo ${d.camara.hilo}` : ''); } };

/* ---------- Guardado ---------- */
const store = { d: null, get() { if (!this.d) { try { this.d = JSON.parse(localStorage.getItem('liza2') || 'null'); } catch (e) { } this.d = Object.assign({ run: null, rec: { torneo: 0, supervivencia: 0, olas: 0 }, logros: {}, opc: {} }, this.d || {}); } return this.d; }, save() { try { localStorage.setItem('liza2', JSON.stringify(this.d)); } catch (e) { } } };
const LOGROS = { sangre: ['Primera sangre', 'Ganá un duelo'], muro: ['Muro', 'Pará cinco golpes en un duelo'], limpio: ['Sin un rasguño', 'Ganá sin que te toquen'], medio: ['Media espada', 'Vencé a un rival con placa de una estocada a dos manos'], piedad: ['Piedad', 'Hacé que un rival se rinda'], reposta: ['Réplica', 'Herí dentro del segundo que sigue a una parada'], liza: ['La liza es tuya', 'Ganá el torneo'], diez: ['Diez en fila', 'Vencé a diez en Hasta caer'] };
function partidaTorneo(run){
  if(!run||!Number.isInteger(run.i)||run.i<=0)return START()
  const i=run.tour===2?run.i:(run.i<7?TOUR.indexOf(run.i):-1)
  return i>0&&i<TOUR.length?{...run,i,tour:2}:START()
}
const START = () => ({ i: 0, tour: 2, gear: { head: 'nada', body: 'camisa', arms: 'nada', legs: 'nada' }, weapon: 'mellada', pts: 0, caidas: 0 });

/* ---------- Partida ---------- */
const Game = {
  st: 'carga', modo: 'torneo', t: 0, clock: 0, pl: null, en: null, run: START(), stop: 0, slow: 0, stats: {}, lastHurt: null, pts: 0, ritmo: 0,
  show(id) { for (const s of document.querySelectorAll('.panel')) s.hidden = s.id !== id; const j = ['fight', 'intro', 'end'].includes(this.st); $('#hud').hidden = !j; $('#foto').hidden = this.st !== 'foto'; $('#repe').hidden = this.st !== 'repe'; document.body.classList.toggle('playing', ['fight', 'intro'].includes(this.st)); const p = id && $('#' + id), f = p && p.querySelector('[data-first]'); if (f && id !== 'menu') f.focus({ preventScroll: true }); },
  clean() {
    for(const boot of Mundo.uG.uBoot.value) boot.y=9
    for(const co of Mundo.uG.uCo.value) co.y=9
    Miembros.limpiar()
    if (this.pl) this.pl.dispose(); if (this.en) this.en.dispose(); this.pl = this.en = null; if (this.av) { this.av.dispose(); this.av = null; } FX.clear(); Mundo.limpiar(); Post.golpe = 0; Post.foco = 0; Hud.sat = 1; $('#pain').style.opacity = 0; $('#say').style.opacity = 0; $('#obj').hidden = true; Hud.visor(null); },
  menu(q) { this.lec=null;input.paso=false;Cam.stop();this.clean(); this.st = 'menu'; this.t = 0; document.body.classList.remove('foto'); const s = store.get(); this.run = partidaTorneo(s.run); Mundo.ambiente('ocaso'); Mundo.hypeA = Mundo.hypeB = 0; this.en = new Enemy(RIVALS[6]); this.en.zz = 0; this.en.colocar(); this.en.set('guardia'); Snd.reposo(); $('#resume').hidden = !(this.run.i > 0); if (this.run.i > 0) $('#resume span').textContent = `Seguís en el rival ${this.run.i + 1} de ${TOUR.length}, ${RIVALS[TOUR[this.run.i]].name}. `; const r = s.rec; $('#records').textContent = r.torneo || r.olas ? `Mejor torneo ${r.torneo.toLocaleString('es-AR')} puntos. Hasta caer, ${r.olas} ${r.olas === 1 ? 'rival' : 'rivales'}.` : ''; this.show('menu'); },
  elegir(modo) { this.modo = modo;
    $('#practica').hidden=modo!=='maestro'
    if(modo==='maestro'){
      const s=$('#leccion')
      s.replaceChildren(...this.LEC.map((l,i)=>new Option((i+1)+' · '+l.t,i)))
    } Snd.init(); Snd.ui(1); if (modo === 'turnos') { this.st = 'ronda'; return this.show('turnos'); } this.st = 'control'; this.show('control'); },
  async pick(mode) {
    Snd.init(); this.mode = mode; if (mode === 'mouse') { Cam.stop(); input.mode = 'mouse'; return prepararDuelo(); }
    const turn=this.selection=(this.selection||0)+1
    this.st = 'setup'; this.hold = 0; this.show('setup'); const msg = $('#smsg'), btn = $('#sgo'); $('#serr').hidden = true; btn.hidden = true; $('#stitle').textContent = mode === 'mano' ? 'Mostrá la mano' : 'Elegí tu empuñadura'; this.phase = 'load';
    try { if (mode === 'color') Cam.key = null; await Cam.start(mode, t => msg.textContent = t); if (this.st !== 'setup'||turn!==this.selection||Cam.mode!==mode) return; if (mode === 'color') { this.phase = 'key'; msg.textContent = 'Agarrá algo alargado y de color vivo: un fibrón, una regla, una botella. Ponelo dentro del círculo y capturá el color.'; btn.hidden = false; btn.focus(); } else this.toHold(); }
    catch (e) { if (this.st !== 'setup'||turn!==this.selection||Cam.mode!==mode) return; Cam.stop();msg.textContent = ''; $('#serr').hidden = false; $('#serr').firstElementChild.textContent = e.message; }
  },
  toHold() { this.phase = 'hold'; this.hold = 0; this.hn = Cam.n; this.acc = null; $('#sgo').hidden = true; $('#smsg').textContent = Cam.mode === 'mano' ? 'Dejá espacio a los costados. Si podés, mostrá los dos hombros y los codos. Cerrá el puño de la espada a la altura del pecho, con el pulgar arriba, y quedate quieto.' : 'Ahora sostenelo parado, a la altura del pecho, y quedate quieto.'; },
  capture() { let n = 3; const b = $('#sgo'); b.disabled = true; const tick = () => { if (this.st !== 'setup') { b.disabled = false; return; } if (n) { b.textContent = `Capturando en ${n--}`; setTimeout(tick, 800); return; } b.disabled = false; b.textContent = 'Capturar color'; if (Cam.sample()) this.toHold(); else $('#smsg').textContent = 'Ese color es muy apagado para distinguirlo del fondo. Probá con rojo, verde, naranja o celeste, y con más luz.'; }; tick(); },
  setup(dt) {
    Cam.preview($('#big'), true); const a = $('#ring'); if (this.phase !== 'hold') { a.style.transform = 'scaleX(0)'; return; }
    const still = Cam.seen && Cam.vel.length() < .5; if (still) { this.hold += dt; const R = Cam.raw; if (!this.acc) this.acc = { u: R.u, v: R.v, s: R.s, d: R.d.clone() }; else { const k = .1; this.acc.u += (R.u - this.acc.u) * k; this.acc.v += (R.v - this.acc.v) * k; this.acc.s += (R.s - this.acc.s) * k; this.acc.d.lerp(R.d, k); } } else this.hold = Math.max(0, this.hold - dt * 1.5);
    a.style.transform = `scaleX(${clamp(this.hold / 1.5, 0, 1)})`; if (this.hold >= 1.5 && Cam.n - (this.hn || 0) >= 3) { Cam.setNeutral(this.acc); input.mode = 'cam'; Snd.drum(.5); if (this.recal) { this.recal = false; this.st = 'fight'; this.show(null); } else prepararDuelo(); }
  },
  empezar() { $('#touch').hidden = !(matchMedia('(pointer:coarse)').matches && input.mode === 'mouse'); if(this.modo==='maestro')return this.leccion(Number($('#leccion').value)||0); if (this.modo === 'caer') { this.ola = 0; this.run = { ...START(), weapon: 'armas', gear: { head: 'cofia', body: 'gambeson', arms: 'nada', legs: 'nada' } }; this.vida = null; return this.fight(); } this.fight(); },

  /* ---- duelo ---- */
  rival() {
    if (this.modo === 'caer') { const n = this.ola, b = RIVALS[TOUR[(n * 3 + Math.floor(rand(3))) % TOUR.length]], sk = Math.min(1, .08 + n * .085); return { ...b, skill: sk, says: pick(['El que sigue.', 'Vi cómo peleás.', 'No me vas a cansar.', 'Me toca a mí.']), amb: pick(['ocaso', 'noche', 'nublado', 'lluvia', 'niebla', 'nieve', 'manana']) }; }
    if (this.modo === 'turnos') { const b = RIVALS[this.tur.riv]; return b; }
    const r = RIVALS[TOUR[this.run.i]], f = Math.min(3, this.run.caidas || 0) * .08; return f ? { ...r, skill: Math.max(0, r.skill - f) } : r;
  },
  nuevo(r, gear, weapon, o = {}) {
    this.clean(); Mundo.ambiente(o.amb || r.amb); this.pl = new Player(gear, weapon); this.en = new Enemy(r); if (o.ge) this.en.ge = o.ge; this.en.next = 1.4; this.en.set('saluda'); this.stats = { hits: 0, parries: 0, replicas: 0, taken: 0, best: 0, t: 0 }; this.lastHurt = null; this.slow = this.stop = 0; this.combo = 0; this.repo = -9; $('#replica').hidden=true; input.lmb = input.rmb = false; input.swing = input.th = input.tt = 0; input.prev.copy(input.h); Combat.time = 0; Combat.gcd = -9; Combat.bb.last = -9; Combat.bb.on = Combat.bb.inside = false; Hud.visor(gear.head); Grab.ini(); Mundo.hypeA = Mundo.hypeB = .4; $('#rname').textContent = r.name; $('#rtitle').textContent = r.title; $('#cam').hidden = input.mode === 'mouse'; $('#camwarn').textContent = Cam.mode === 'color' ? 'No veo el objeto' : 'No veo tu mano';
  },
  fight() {
    tomaLimpia(false)
    const r = this.rival(); this.nuevo(r, this.run.gear, this.run.weapon); if (this.vida) Object.assign(this.pl.body, this.vida); this.st = 'intro'; this.t = 0; if (this.modo !== 'torneo' || !this.run.i) if (this.modo !== 'caer' || !this.ola) this.pts = 0; if (this.modo === 'torneo') this.pts = this.run.pts || 0; this.pts0 = this.pts;
    $('#ronda').textContent = this.modo==='torneo' ? `Combate ${this.run.i+1} de ${TOUR.length}` : '';
    $('#iname').textContent = r.name + ', ' + r.title; $('#isay').textContent = '«' + r.says + '»'; $('#intro').hidden = false; this.show(null); Snd.drum(); setTimeout(() => Snd.drum(.5), 420); Snd.cheer(.5); Mundo.vitorea(.6);
  },
  puntos(n, t) { if (this.st !== 'fight') return; this.combo = Math.min(5, (this.combo || 0) + 1); this.ct = 3.2; const q = Math.round(n * (1 + (this.combo - 1) * .25) / 5) * 5; this.pts += q; const e = document.createElement('div'); e.textContent = `${t} +${q}` + (this.combo > 1 ? `  por ${this.combo}` : ''); const F = $('#feed'); F.prepend(e); while (F.children.length > 4) F.lastChild.remove(); setTimeout(() => e.remove(), 2600); },
  parada(sp, mv) { this.stats.parries++; this.repo = Combat.time; say(mv > 5 ? 'Desvío' : 'Parada', 1); this.puntos(mv > 5 ? 70 : 45, mv > 5 ? 'Desvío' : 'Parada'); if (this.stats.parries >= 5) this.logro('muro'); if (this.lec) this.lec.par++; },
  golpe(r, z, sp, edge=1, thrust=0, impulse=1) {
    if(this.lec?.i===0){
      this.lec.feedback = r.kind==='filo' ? 'Tajo válido' :
        r.kind==='punta'||thrust>.5 ? 'Entró la punta. Hacé un corte de costado.' :
        impulse<.22 ? 'Sin envión. Frená la hoja atrás antes de cortar.' :
        edge<.5 ? 'Pegaste de plano. Mantené la dirección del corte.' :
        sp<4.5 ? 'Faltó velocidad. Acelerá al acercarte.' :
        'Golpe sin corte. Pasá el filo de corrido.'
    }
    if (this.lec) { this.lec.hit++; if (r.kind === 'punta') { this.lec.pun++; if (input.half) this.lec.med++; } if (r.kind === 'filo') this.lec.fil++; } if (r.tot < 4) return; const elapsed=Combat.time-this.repo, rp=elapsed>0 && elapsed<1; if (rp) { this.stats.replicas++; if(this.lec)this.lec.rep++; say('Réplica',.85); this.logro('reposta'); this.repo = -9; } this.ultimo = { r, half: input.half, z }; this.puntos(r.tot * (rp ? 2 : 1), rp ? 'Réplica' : r.kind === 'punta' ? 'Estocada' : r.kind === 'filo' ? 'Tajo' : 'Golpe'); Grab.marca(r.tot); },
  logro(k) { const s = store.get(); if (s.logros[k] || this.modo === 'turnos') return; s.logros[k] = 1; store.save(); const e = $('#logro'); e.textContent = LOGROS[k][0]; e.classList.add('on'); setTimeout(() => e.classList.remove('on'), 3200); Snd.drum(.4); },
  end(win) { this.st = 'end'; this.t = 0; this.win = win; this.slow = win ? 1.1 : .6; Snd.cheer(1); Mundo.vitorea(1, win ? 0 : 1); $('#intro').hidden = true; if (win) { const ren = this.en.st === 'rendido', S = this.stats; say(ren ? this.en.spec.name + ' se rinde' : 'Victoria', 2.2, true); this.st = 'fight'; if (!S.taken) this.puntos(300, 'Sin un rasguño'); this.puntos(Math.max(0, 260 - S.t * 5), 'Rapidez'); if (ren) this.puntos(120, 'Piedad'); this.st = 'end'; this.logro('sangre'); if (!S.taken) this.logro('limpio'); if (ren) this.logro('piedad'); const u = this.ultimo; if (u && u.half && u.r.kind === 'punta' && this.en.body.gear.body === 'coraza') this.logro('medio'); } else { this.en.set('festeja'); this.run.caidas = (this.run.caidas || 0) + 1; } },
  after() {
    Snd.reposo(); if (this.lec) return this.finLeccion(); if (this.modo === 'turnos') return this.finTurno(); const S = store.get();
    if (this.modo === 'caer') { if (this.win) { this.ola++; const b = this.pl.body; if (this.ola >= 10) this.logro('diez'); this.vida = { vit: Math.min(100, b.vit + 28), bleed: 0, shock: 0, z: Object.fromEntries(Object.entries(b.z).map(([k, v]) => [k, Math.min(ZONES[k].hp, v + ZONES[k].hp * .35)])) }; const g = this.en.spec.gear, my = this.run.gear, up = ['head', 'body', 'arms', 'legs'].filter(s => GEAR[g[s]].tier > GEAR[my[s]].tier); if (up.length) { const s = pick(up); my[s] = g[s]; } if (this.ola % 2 === 0) this.run.weapon = this.en.spec.weapon; return this.fight(); } const rec = this.ola > S.rec.olas || this.pts > S.rec.supervivencia; S.rec.olas = Math.max(S.rec.olas, this.ola); S.rec.supervivencia = Math.max(S.rec.supervivencia, this.pts); store.save(); return this.caida(`Venciste a ${this.ola} ${this.ola === 1 ? 'rival' : 'rivales'} y sumaste ${this.pts.toLocaleString('es-AR')} puntos.` + (rec ? ' Es tu mejor marca.' : '')); }
    if (!this.win) { this.run.pts = this.pts0; if (this.run.i) { S.run = this.run; store.save(); } return this.caida(''); }
    this.run.pts = this.pts; this.run.caidas = 0; if (this.run.i >= TOUR.length - 1) { this.logro('liza'); const rec = this.pts > S.rec.torneo; S.rec.torneo = Math.max(S.rec.torneo, this.pts); S.run = null; store.save(); this.st = 'champ'; $('#ctext').textContent = `Venciste a los ${TOUR.length} rivales con ${this.pts.toLocaleString('es-AR')} puntos.` + (rec ? ' Nadie hizo más.' : '') + ` Te quedás con ${WEAPONS[this.run.weapon].name.toLowerCase()} en mano y la liza a tu nombre.`; return this.show('champ'); }
    this.st = 'loot'; const r = this.en.spec, g = r.gear, my = this.run.gear, L = $('#items'); L.innerHTML = ''; const opt = [];
    if (r.weapon !== this.run.weapon) { const a = WEAPONS[r.weapon]; opt.push({ n: a.name, d: a.note + ` Deja tu ${WEAPONS[this.run.weapon].name.toLowerCase()}.`, f: () => this.run.weapon = r.weapon }); }
    for (const s of ['head', 'body', 'arms', 'legs']) if (GEAR[g[s]].tier > GEAR[my[s]].tier) opt.push({ n: GEAR[g[s]].name, d: GEAR[g[s]].note, f: () => my[s] = g[s] });
    opt.push({ n: 'Nada', d: 'Seguís con lo tuyo.', f: () => { } }); $('#lhead').textContent = this.en.st === 'rendido' ? `${r.name} se rindió` : `Venciste a ${r.name}`; const q = this.stats; $('#lstats').textContent = `${q.hits} ${q.hits === 1 ? 'golpe dado' : 'golpes dados'}, ${q.parries} ${q.parries === 1 ? 'parada' : 'paradas'}, ${q.taken} ${q.taken === 1 ? 'recibido' : 'recibidos'}. Réplicas ×${q.replicas}. ${this.pts.toLocaleString('es-AR')} puntos. Podés llevarte una sola cosa.`;
    const rival=RIVALS[TOUR[this.run.i+1]]
    $('#lstats').textContent+=` Sigue ${rival.name} con ${WEAPONS[rival.weapon].name.toLowerCase()} (${this.run.i+2}/${TOUR.length}).`
    opt.forEach((o, i) => { const b = document.createElement('button'); b.className = 'row'; if (!i) b.dataset.first = ''; const s = document.createElement('strong'), p = document.createElement('span'); s.textContent = o.n; p.textContent = o.d; b.append(s, p); b.onclick = () => { Snd.ui(1); o.f(); this.run.i++; S.run = this.run; store.save(); this.fight(); }; L.append(b); }); this.show('loot');
  },
  caida(extra) { this.st = 'dead'; const h = this.lastHurt, r = this.en.spec; $('#dtext').textContent = `Te venció ${r.name}, ${r.title}. ` + (h ? { punta: 'Una estocada', filo: 'Un tajo', golpe: 'Un golpe' }[h.kind] + ' en ' + ZONES[h.zone].name + (this.pl.body.bleed > .3 ? ', y la sangre que perdiste hizo el resto.' : '.') : '') + (extra ? ' ' + extra : ''); $('#dtip').textContent = this.stats.parries < 2 ? 'Cuando arma el golpe, cruzá tu hoja en el camino de la suya. Después de una parada queda abierto.' : r.gear.body === 'coraza' ? 'Contra la placa el filo no sirve. Media espada y de punta al vientre, al cuello o a los brazos.' : r.skill > .4 ? 'Aprende: si repetís el mismo tajo, lo espera. Cambiá de lado o hacé una finta.' : 'Guardá aliento: los tajos amplios seguidos te dejan la espada pesada.'; this.show('dead'); },

  /* ---- maestro: se aprende haciendo ---- */
  LEC: [ { t: 'Tajo', d: 'Prepará la hoja atrás y cortá de corrido. Solo cuenta el filo.', o: L => L.fil, n: 3, ge: { ag: 0, gu: 0, fi: 0, co: 0, ne: 0 } }, { t: 'Parada', d: 'Va a atacar despacio. Cruzá tu hoja en el camino de la suya. Dos paradas.', o: L => L.par, n: 2, ge: { ag: 1.6, gu: 0, fi: 0, co: 0, ne: 0 } }, {
    t:'Réplica', d:{
      mouse:'Apuntá un poco arriba y a la izquierda del centro. Al ver «Atacá», avanzá y clavá la punta con clic o espacio.',
      cam:'Subí la hoja frente a tu cara, un poco a la izquierda. Al ver «Atacá», empujá el puño hacia la cámara.',
      pad:'Llevá la hoja un poco arriba a la izquierda. Al ver «Atacá», avanzá y apretá el gatillo derecho.',
      touch:'Arrastrá la hoja un poco arriba a la izquierda. Al ver «Atacá», tocá Avanzar y Estocada.'
    },
    o:L=>L.rep, n:1, force:'alto', ge:{ag:1.6,gu:0,fi:0,co:0,ne:0}
  }, { t: 'Estocada', d: { mouse: 'Apuntá y apretá el clic izquierdo o espacio. Dos estocadas.', cam: 'Llevá el puño derecho hacia la cámara, con la hoja apuntando adelante. Dos estocadas.' }, o: L => L.pun, n: 2, ge: { ag: 0, gu: 0, fi: 0, co: 0, ne: 0 } }, { t: 'Media espada', d: { mouse: 'Contra la malla el filo resbala. Mantené el clic derecho para agarrar la hoja y clavá con el izquierdo.', cam: 'Contra la malla el filo resbala. Mostrá la otra mano, como si agarraras la hoja, y empujá las dos hacia la cámara.' }, o: L => L.med, n: 1, ge: { ag: 0, gu: 0, fi: 0, co: 0, ne: 0 }, gear: { head: 'capelina', body: 'malla', arms: 'nada', legs: 'nada' }, cu: 'lope' } ],
  leccion(i) { const l = this.LEC[i]; if (!l) { this.lec = null; this.modo = 'torneo'; const g = this.LEC; say('Ya sabés pelear', 2, true); this.run = START(); return this.fight(); } const b = RIVALS[l.cu ? 4 : 2]; this.nuevo({ ...b, name: 'Maese Gil', title: 'maestro de armas', skill: 0, gear: l.gear || b.gear, amb: 'manana' }, { head: 'nada', body: 'gambeson', arms: 'nada', legs: 'nada' }, 'armas', { ge: l.ge }); this.en.force=l.force; this.lec = { i, rep:0, hit: 0, fil: 0, pun: 0, med: 0, par: 0 }; this.en.set('guardia'); this.en.next = 1; this.st = 'fight'; this.t = 0; this.pts = 0; $('#intro').hidden = true; this.show(null); this.obj(); say(l.t, 1.4, true); },
  obj() { const L = this.lec, l = this.LEC[L.i], d = typeof l.d === 'string' ? l.d : (input.mode!=='mouse'?l.d.cam:(input.pad?l.d.pad:matchMedia('(pointer:coarse)').matches?l.d.touch:null)||l.d.mouse), n = Math.min(l.n, l.o(L)); $('#obj').hidden = false;
    const count=l.t+' · '+n+' / '+l.n
    for (const [sel,text] of [['#cuenta',count],['#obj p',d],['#motivo',L.feedback||'']]) {
      const el=$(sel)
      if(el.textContent!==text)el.textContent=text
    } $('#obj i').style.transform = `scaleX(${n / l.n})`; if (n >= l.n && !L.fin) { L.fin = 1; L.tf = 1.5; Snd.cheer(.7); Mundo.vitorea(.8); say('Bien', 1.2, true); } },
  finLeccion() { this.leccion(this.lec.i + 1); },

  /* ---- duelo por turnos ---- */
  turnos() { const n = [...document.querySelectorAll('#nombres input')].map(i => i.value.trim()).filter(Boolean); if (n.length < 2) { $('#terr').hidden = false; return; } $('#terr').hidden = true; this.tur = { j: n.map(q => ({ n: q, p: 0, g: 0, cal: null })), k: 0, riv: 1, ron: 1 }; this.run = { ...START(), weapon: 'armas', gear: { head: 'cofia', body: 'gambeson', arms: 'nada', legs: 'nada' } }; this.st = 'control'; this.show('control'); },
  turno() { const T = this.tur, j = T.j[T.k]; this.st = 'ronda'; $('#ttitle').textContent = `Le toca a ${j.n}`; $('#ttext').textContent = `Ronda ${T.ron} de 3, contra ${RIVALS[T.riv].name}, ${RIVALS[T.riv].title}. Todos pelean con las mismas armas.`; this.tabla($('#ttabla')); this.show('turno'); },
  tabla(el) { el.innerHTML = ''; [...this.tur.j].sort((a, b) => b.p - a.p).forEach(j => { const d = document.createElement('div'), a = document.createElement('strong'), b = document.createElement('span'); a.textContent = j.n; b.textContent = `${j.p.toLocaleString('es-AR')} puntos, ${j.g} ${j.g === 1 ? 'victoria' : 'victorias'}`; d.append(a, b); el.append(d); }); },
  finTurno() { const T = this.tur, j = T.j[T.k]; j.p += this.pts; if (this.win) j.g++; j.cal = Cam.cal; T.k++; if (T.k >= T.j.length) { T.k = 0; T.ron++; T.riv = Math.min(6, T.riv + 2); } if (T.ron > 3) { const w = [...T.j].sort((a, b) => b.p - a.p)[0]; this.st = 'ronda'; $('#ttitle').textContent = `Ganó ${w.n}`; $('#ttext').textContent = 'Tres rondas, los mismos rivales para todos.'; this.tabla($('#ttabla')); $('#tgo').textContent = 'Revancha'; this.fin = true; return this.show('turno'); } this.turno(); },

  boton(f) { if (f === 'pausa') this.pause(this.st !== 'pause'); if (f === 'foto' && ['pause', 'fight', 'dead', 'loot'].includes(this.st)) Foto.abrir(); if (f === 'ok') { const e = document.activeElement; if (e && e.click && !['fight', 'intro'].includes(this.st)) e.click(); } },
  pause(on) { if (on && ['fight', 'intro'].includes(this.st)) { this.back = this.st; this.st = 'pause'; $('#prepe').hidden=Grab.n<40; input.paso=input.lmb=input.rmb=false; Snd.reposo(); $('#recal').hidden = input.mode === 'mouse'; this.show('pause'); } else if (!on && this.st === 'pause') { this.st = this.back; this.show(null); } },
  recalibrate() { if (input.mode === 'mouse') return; this.recal = true; this.st = 'setup'; this.show('setup'); $('#stitle').textContent = 'Volvé a calibrar'; $('#serr').hidden = true; this.toHold(); },

  /* un cuadro: la lógica corre en pasos de hasta 1/120 s, sea cual sea la pantalla */
  tick(dt, now) {
    this.clock += dt; if (Cam.ready && input.mode !== 'mouse' || this.st === 'setup') Cam.poll(now); if (this.st === 'setup') this.setup(dt);
    if (this.st === 'pause' || this.st === 'carga') return; if (this.st === 'foto') return Foto.cuadro(dt); if (this.st === 'repe') return Repe.cuadro(dt);
    let k = 1; if (this.stop > 0) { this.stop -= dt; k = .06; } else if (this.slow > 0) { this.slow -= dt; k = .28; } const d = dt * k, en = this.en, pl = this.pl;
    if (!pl) { const n = Math.max(1, Math.ceil(d * 120 - 1e-6)), h = d / n; if (en) { const fake = this._fk || (this._fk = { alive: false, blade: { vt: V(), t: V() } }); fake.x = Math.sin(this.clock * .1) * 3; fake.zz = 4; for (let i = 0; i < n; i++) { en.think(h, fake); this.sim(h, null, en); } this.camMenu(dt); en.mira = this._mm || (this._mm = V()); en.mira.copy(camera.position); en.draw(d); } FX.update(d); Mundo.update(this.clock, d, en && en.p[1]); return; }
    const it = this.st === 'intro', n = Math.max(1, Math.ceil(d * 120 - 1e-6)), h = d / n; if (it) { this._it = this._it || {}; }
    for (let i = 0; i < n; i++) { input.pitch = pl.pitch; input.update(h); if (it) { const f = this._it; f.x = pl.x; f.zz = pl.zz; f.alive = false; f.blade = pl.blade; en.think(h, f); } else if (['fight', 'end'].includes(this.st)) en.think(h, pl); pl.update(h, en); this.sim(h, pl, en); }
    if (this.lec) { const b = en.body, m = pl.body; b.vit = Math.max(60, b.vit); b.shock = Math.min(60, b.shock); b.bleed = Math.min(.2, b.bleed); for (const z in b.z) b.z[z] = Math.max(ZONES[z].hp * .5, b.z[z]); m.vit = 100; m.bleed = 0; m.shock = Math.min(30, m.shock); for (const z in m.z) m.z[z] = ZONES[z].hp; if (this.st === 'fight') this.obj(); if (this.lec.fin && (this.lec.tf -= dt) < 0) return this.finLeccion(); }
    en.mira = null; en.draw(d); pl.draw(d); FX.estela(pl.blade, pl.alive && !input.half); FX.update(d); Mundo.tension = clamp((en.st === 'arma' ? .8 : .2) + (1 - pl.body.vit / 100) * .5, 0, 1); Mundo.update(this.clock, d, en.p[1]); Hud.update(dt, pl, en); Post.look = Mundo.am.look; Post.satK = Hud.sat;
    Snd.espadas(pl,en); Snd.oir(camera); Snd.aliento(pl.breath / 100, this.clock); Snd.pulso(Mundo.tension * (1 - Math.min(en.body.vit, pl.body.vit) / 160), this.st === 'fight' && !this.lec); if (input.mode !== 'mouse') Cam.preview($('#cam canvas')); this.t += dt; if (this.ct && (this.ct -= dt) <= 0) { this.combo = 0; this.ct = 0; }
    if (this.st === 'fight') this.stats.t += d; if (this.st !== 'intro') Grab.cuadro(d, pl, en);
    if (it && this.t > 2.6) { this.st = 'fight'; $('#intro').hidden = true; say('En guardia', 1, true); Snd.drum(.9); }
    if (this.st === 'fight' && !this.lec) { if (!pl.alive) this.end(false); else if (en.st === 'muerto' || en.st === 'rendido') this.end(true); } if (this.st === 'end' && this.t > (this.win ? 3.4 : 2.8)) this.after();
  },
  camMenu(dt) { const en = this.en, a = Math.sin(this.clock * .05) * .75 + .42, w = innerWidth > innerHeight; camera.fov = damp(camera.fov, w ? 38 : 52, 9, dt); camera.updateProjectionMatrix(); camera.position.set(en.x + Math.sin(a) * 2.9, 1.42 + Math.sin(this.clock * .17) * .10, en.zz + Math.cos(a) * 2.9); camera.lookAt(en.x, w ? 1.34 : 1.10, en.zz); if (w) camera.rotateY(.235); Post.foco = damp(Post.foco, .5, 3, dt); Post.fdist = camera.position.distanceTo(en.p[3]); this.fv = 1; },
  sim(d, pl, en) { if (this.fv && pl) { this.fv = 0; camera.fov = innerWidth < innerHeight ? 84 : Opc.fov; camera.updateProjectionMatrix(); Post.foco = 0; } if (d <= 0) return; for (let i = 0; i < 17; i++) en.tp[i].copy(en.tg[i]); en.pose(d); en.idt = 1 / Math.max(d, .0005); const n = Math.max(1, Math.ceil(d * 240 - 1e-6)), h = d / n; for (let s = 1; s <= n; s++) { const a = s / n; if (pl) pl.step(h, a); en.step(h, a); if (pl) Combat.step(h, pl, en); } }
};

/* ---------- Grabación, repetición cinematográfica y modo foto ---------- */
const EST = ['guardia', 'arma', 'golpe', 'recobra', 'para', 'tocado', 'suelo', 'alza', 'rendido', 'muerto', 'saluda', 'festeja'];
const Grab = {
  N: 540, K: 150, times: new Float64Array(540), i: 0, n: 0, ev: [], ac: 0, ini() { this.b = this.b || new Float32Array(this.N * this.K); this.i = this.n = this.now = 0; this.ev = []; this.cruces=[]; this.ac = 0; },
  cruce(p,v,parada,wood,s,t,astilla=null){
    this.cruces.push({i:this.n,p:p.clone(),v,parada,wood,s,t,astilla})
    while(this.cruces[0].i<this.n-this.N)this.cruces.shift()
  },
  marca(k) { this.ev.push({ i: this.n, k }); while(this.ev[0].i<this.n-this.N) this.ev.shift(); },
  // Ni el último muestreo ni una foto deben sustituir al estado físico en pausa.
  retener(en) {
    const keys=['yaw','tone','st','armed','boca','dolor','tired','miedo','t','mira','blink']
    const fields=Object.fromEntries(keys.map(k=>[k,en[k]])), pose=en.p.map(p=>p.clone())
    const flex=en.blade.flex, edge=en.blade.edge.clone(), feet=['L','R'].map(k=>({t:en.feet[k].t,y:en.feet[k].y}))
    const loose=en.loose&&[en.loose.h.clone(),en.loose.t.clone()]
    const cam=camera.position.clone(), rot=camera.quaternion.clone(), fov=camera.fov
    const face={...en.cu.mo}, focus=Post.foco, sat=Post.satK, hit=Post.golpe
    return ()=>{
      Object.assign(en,fields); Object.assign(en.cu.mo,face)
      pose.forEach((p,i)=>en.p[i].copy(p))
      en.blade.edge.copy(edge);en.blade.flex=flex
      for(const [i,k] of ['L','R'].entries()) Object.assign(en.feet[k],feet[i])
      if(loose){
        en.loose.h.copy(loose[0]);en.loose.t.copy(loose[1])
        en.loose.model.visible=true;en.group.remove(en.blade.model)
      }
      en.blade.model.visible=en.armed
      camera.position.copy(cam); camera.quaternion.copy(rot); camera.fov=fov; camera.updateProjectionMatrix()
      Post.foco=focus; Post.golpe=hit; Post.satK=sat
      for(const f of en.fs)f.ini=false
    }
  },
  // El reloj es el tiempo simulado, independiente de la tasa de refresco.
  tiempo(f) {
    const a=clamp(Math.floor(f),Math.max(0,this.n-this.N),this.n-1)
    return lerp(this.times[a%this.N],this.times[Math.min(a+1,this.n-1)%this.N],clamp(f-a,0,1))
  },
  frame(t) {
    let a=Math.max(0,this.n-this.N), b=this.n-1
    if(t<=this.tiempo(a)) return a
    if(t>=this.tiempo(b)) return b
    while(b-a>1) {
      const m=(a+b)>>1
      if(this.tiempo(m)<=t) a=m
      else b=m
    }
    return a+(t-this.tiempo(a))/(this.tiempo(b)-this.tiempo(a))
  },
  cuadro(d, pl, en) {
    this.now+=d; this.ac+=d
    if(this.ac+1e-9<1/60 && this.cruces.at(-1)?.i!==this.n) return
    this.ac=d>=1/60?0:Math.max(0,this.ac-1/60)
    this.times[this.n%this.N]=this.now
    const o = (this.n % this.N) * this.K, B = this.b; let k = o; for (let i = 0; i < 17; i++) { const p = en.p[i]; B[k++] = p.x; B[k++] = p.y; B[k++] = p.z; } B[k++] = en.yaw; B[k++] = en.tone; B[k++] = EST.indexOf(en.st); B[k++] = en.feet.L.y; B[k++] = en.feet.L.t; B[k++] = en.feet.R.y; B[k++] = en.feet.R.t; B[k++] = en.armed ? 1 : 0; for (const v of [en.blade.edge, en.loose ? en.loose.h : en.p[9], en.loose ? en.loose.t : en.p[16]]) { B[k++] = v.x; B[k++] = v.y; B[k++] = v.z; } B[k++] = en.boca; B[k++] = en.dolor; B[k++] = en.tired || 0; B[k++] = en.miedo || 0; const b = pl.blade; B[k++] = pl.x; B[k++] = pl.zz; B[k++] = pl.yaw; B[k++] = pl.eye.y; B[k++] = pl.alive ? 1 : 0; B[k++] = input.half ? 1 : 0; for (const v of [b.h, b.t, b.edge]) { B[k++] = v.x; B[k++] = v.y; B[k++] = v.z; } B[k++] = input.lean;
    for (const v of pl.pa) { v.toArray(B, k); k += 3 }
    for (const foot of pl.apoyos.pies) { B[k++] = foot.yaw; B[k++] = foot.phase }
    B[k++] = pl.fall; B[k++] = pl.t; B[k++] = en.t; B[k++] = pl.sw; B[k++]=pl.blade.flex; B[k++]=en.blade.flex
    const face=en.cu.mo;B[k++]=face.ojos;B[k++]=face.furia;B[k++]=face.boca;B[k++]=face.dolor
    this.n++;
  },
  leer(f, en, av) { const lo = Math.max(0, this.n - this.N), a = clamp(Math.floor(f), lo, this.n - 1), b = Math.min(this.n - 1, a + 1), u = clamp(f - a,0,1), A = (a % this.N) * this.K, C = (b % this.N) * this.K, B = this.b, g = j => lerp(B[A + j], B[C + j], u), G = j => B[A + j]; let k = 0; for (let i = 0; i < 17; i++) { en.p[i].set(g(k), g(k + 1), g(k + 2)); k += 3; } en.yaw = G(k++); en.tone = g(k++); en.st = EST[G(k++)] || 'guardia'; en.feet.L.y = g(k++); en.feet.L.t = g(k++); en.feet.R.y = g(k++); en.feet.R.t = g(k++); const ar = G(k++) > .5; if (en.loose) en.loose.model.visible = !ar; en.blade.model.visible = ar; if (ar && en.blade.model.parent !== en.group) en.group.add(en.blade.model); const ea = en.armed; en.armed = ar; en.blade.edge.set(g(k), g(k + 1), g(k + 2)).normalize(); k += 3; if (en.loose) { en.loose.h.set(g(k), g(k + 1), g(k + 2)); en.loose.t.set(g(k + 3), g(k + 4), g(k + 5)); } k += 6; en.boca = g(k++); en.dolor = g(k++); en.tired = g(k++); en.miedo = g(k++); const P = av.pj; P.x = g(k++); P.z = g(k++); P.yaw = G(k++); P.y = g(k++); P.vivo = G(k++) > .5; P.half = G(k++) > .5; P.h.set(g(k), g(k + 1), g(k + 2)); P.t.set(g(k + 3), g(k + 4), g(k + 5)); P.e.set(g(k + 6), g(k + 7), g(k + 8)); k += 9; P.lean = g(k++);
    const e = av.e
    for (let j = 0; j < 16; j++, k += 3) e.p[j].set(g(k), g(k+1), g(k+2))
    for (const foot of [e.feet.L, e.feet.R]) { foot.y = g(k++); foot.t = g(k++) }
    P.fall = g(k++); e.t = g(k++); en.t = g(k++); P.grip = g(k++); e.blade.flex=g(k++); en.blade.flex=g(k++)
    const face=en.cu.mo;face.ojos=g(k++);face.furia=g(k++);face.boca=g(k++);face.dolor=g(k++)
    en._ea = ea; }
};
/* tu luchador visto desde afuera */
class Avatar {
  constructor(gear, weapon) { const w = { camisa: ['camisa'], gambeson: ['gambeson'], malla: ['gambeson', 'malla', 'sobreveste'], coraza: ['gambeson', 'coraza'] }[gear.body], h = { nada: [], cofia: ['cofia'], capelina: ['cofia'], yelmo: ['almofar'] }[gear.head]; const V0 = Pack.bin.gente.h.var, all = V0.avatar; V0._av = { ...all, partes: all.partes.filter(p => ['piel', 'dientes', 'cejas', 'barba', 'pelo', 'calzas', 'botas', ...(gear.body === 'camisa' ? [] : ['guantes']), ...w, ...h].includes(p.n)) }; this.e = new Enemy({ name: '', cuerpo: '_av', gear, weapon, scale: 1.03, tint: 0x8a3b30, hose: 0x5a4a3a, skill: .5, sucio: .5 }); this.pj = { x: 0, z: 0, yaw: 0, y: 1.6, h: V(), t: V(), e: V(), vivo: true, half: false, lean: 0 }; this.e.tone = 1; this.e.isAvatar = true;
    this.e.dosManos = () => this.pj.vivo && this.pj.grip > .5; }
  dispose() { this.e.dispose(); }
  poner(dt, foe) {
    const e = this.e, p = e.p, P = this.pj
    e.x = P.x; e.zz = P.z; e.yaw = P.yaw
    p[9].copy(P.h); p[16].copy(P.t)
    // Al soltar el arma la empuñadura tiene su propia trayectoria, separada de la mano.
    e.blade.h=P.vivo?p[9]:P.h
    e.st = P.vivo ? 'guardia' : 'muerto'
    e.tone = 1 - smooth(P.fall)
    if (!P.vivo) {
      // Tras soltar el arma, el cuerpo rota alrededor de la pelvis y apoya en el barro.
      const fall = smooth(P.fall), axis = _v1.set(-Math.cos(P.yaw), 0, Math.sin(P.yaw))
      const pivot = p[0], forward = _v2.set(Math.sin(P.yaw), 0, Math.cos(P.yaw))
      for (let i=1; i<9; i++) {
        p[i].sub(pivot).applyAxisAngle(axis, Math.PI * .49 * fall).add(pivot)
        p[i].y = Math.max(.085, p[i].y)
      }
      for (const i of [10,13]) {
        p[i+2].addScaledVector(forward, .8 * fall)
        elbow(p[i], _w.copy(p[i+2]), e.l.g1, e.l.g2, UP, p[i+1])
      }
      p[9].copy(p[8]).addScaledVector(forward,.24)
      p[9].y=Math.max(.07,p[9].y-.12)
      p[16].copy(P.t)
    }
    e.blade.edge.copy(P.e).normalize(); e.mira = foe.p[3]
    e.draw(dt)
  }
}
const Repe = {
  abrir(volver) { if (Grab.n < 40) return; this.restore=Grab.retener(Game.en); this.libre=false; this.vol = volver; this.sv = Game.st; Game.st = 'repe'; Post.golpe = 0; Post.satK = 1; Game.show(null); Game.pl.group.visible = false; Hud.visor(null); $('#pain').style.opacity = 0; if (!Game.av) Game.av = new Avatar(Game.pl.gear, Game.pl.blade.id); Game.av.e.group.visible = true; const vivos = Grab.ev.filter(e => e.i > Grab.n - Grab.N + 40), ev = vivos.length ? vivos.reduce((a, b) => b.k >= a.k ? b : a) : { i: Grab.n - 60 }; this.ev = ev.i
    const first=Math.max(0,Grab.n-Grab.N)
    this.cruces=Grab.cruces.filter(c=>c.i>=first&&c.i<Grab.n)
    this.destacado=this.cruces.reduce((a,b)=>{
      if(!a||b.parada&&!a.parada)return b
      return a.parada===b.parada&&b.v>a.v?b:a
    },null)
    $('#rcruce').hidden=!this.destacado
    $('#rcruce').textContent=this.destacado?.parada?'Ver parada':'Ver cruce'
    $('#rpin').textContent='Pausar';$('#rslow').textContent='Velocidad automática'
    this.detalle=null
    this.a = Grab.frame(Math.min(Grab.tiempo(ev.i)-2.17, Grab.tiempo(Grab.n-1)-4)); this.f = this.a; this.v = 1; this.cam = 0; this.auto = true; this.pin = false; this.o = { a: rand(6), e: .15, r: 2.7 }; Post.foco = .35; this.fi = this.f; Game.en.fa.ini = false; if (this.rec) this.parar(); },
  saltar(){
    if(!this.destacado||this.rec)return
    const c=this.detalle=this.destacado
    this.ev=c.i;this.a=Grab.frame(Grab.tiempo(c.i)-.76)
    this.f=this.a;this.cam=0;this.auto=true;this.pin=this.libre=false
    $('#rpin').textContent='Pausar';$('#rslow').textContent='Velocidad automática'
    for(const actor of [Game.en,Game.av.e])for(const f of actor.fs)f.ini=false
  },
  cuadro(dt) {
    const en = Game.en, av = Game.av, near = 60*Math.abs(Grab.tiempo(this.f)-Grab.tiempo(this.ev)), sl = this.auto ? (near < 26 ? .22 : near < 60 ? .5 : .9) : this.v; const d = this.pin ? 0 : dt * sl, terminado=this.f>=Grab.n-1; if(d>0){
      const anterior=this.f
      this.f=Grab.frame(Grab.tiempo(anterior)+d)
      for(const c of this.cruces)if(anterior<c.i&&this.f>=c.i){
        Snd.clang(c.v,c.wood,c.p,c.s,c.t,av.e.blade.L,en.blade.L)
        if(c.astilla)FX.astillas.cortar(c.p,c.astilla,c.v)
      }
    } if (terminado && d>0) { if (this.rec) { this.parar(); return; } this.f = this.a; this.cam = (this.cam + 1) % 4; this.detalle=null
      for(const actor of [en,av.e])for(const f of actor.fs)f.ini=false; } Grab.leer(this.f, en, av); av.poner(d || .0001, en); en.mira = av.e.p[3]; en.draw(d || .0001); en.armed = en._ea; Mundo.update(Game.clock, d, en.p[1]); FX.update(d); FX.es.visible = false; this.camara(dt, en, av); $('#rbar').style.transform = `scaleX(${(this.f - this.a) / Math.max(1, Grab.n - this.a)})`; Snd.oir(camera);
  },
  camara(dt, en, av) { const m = _v1.copy(en.p[1]).add(av.e.p[1]).multiplyScalar(.5), dx = en.p[1].x - av.e.p[1].x, dz = en.p[1].z - av.e.p[1].z, base_ = Math.atan2(dx, dz), t = (this.f - this.a) / Math.max(1, Grab.n - this.a); let an, r, y, fov = 42, ty = m.y - .05; if (this.libre) { an = this.o.a; r = this.o.r; y = m.y + Math.sin(this.o.e) * r; r *= Math.cos(this.o.e); } else if(this.detalle && this.cam===0){
      const c=this.detalle
      const weight=1-smooth((Math.abs(Grab.tiempo(this.f)-Grab.tiempo(c.i))-.18)/.64)
      m.lerp(c.p,.78*weight);ty=m.y;an=base_+Math.PI/2+.14
      r=lerp(2.6,1.96,weight);y=ty+.28;fov=39
    } else if (this.cam === 0) { an = base_ + Math.PI / 2 + lerp(-.45, .35, t); r = 2.7; y = .62; fov = 40; } else if (this.cam === 1) { an = base_ + Math.PI + lerp(.55, .30, t); r = 1.95; y = 1.72; fov = 46; } else if (this.cam === 2) { an = base_ - Math.PI / 2 + lerp(.5, -.5, t); r = 3.3; y = 1.15; fov = 30; } else { an = base_ + lerp(.5, .25, t); r = 2.0; y = 1.5; fov = 44; } const P = _v2.set(m.x + Math.sin(an) * r, Math.max(.25, y), m.z + Math.cos(an) * r); const R = Math.hypot(P.x, P.z); if (R > RING + .1) { P.x *= (RING + .1) / R; P.z *= (RING + .1) / R; } camera.position.copy(P); if (Math.abs(camera.fov - fov) > .1) { camera.fov = fov; camera.updateProjectionMatrix(); } camera.lookAt(m.x, ty, m.z); Post.fdist = camera.position.distanceTo(this.detalle&&this.cam===0?m:en.p[3]); Game.fv = 1; },
  salir() { if (this.rec) this.parar(1); Game.av.e.group.visible = false; this.restore(); this.restore=null; Game.pl.group.visible = true; Hud.visor(Game.pl.gear.head); Game.st = this.sv; Game.show(this.vol); },
  grabar() { if (this.rec) return this.parar(); const s = canvas.captureStream(60); if (Snd.ctx) { this.sd = this.sd || Snd.ctx.createMediaStreamDestination(); Snd.master.connect(this.sd); s.addTrack(this.sd.stream.getAudioTracks()[0]); } const ty = ['video/mp4;codecs=avc1.640028', 'video/webm;codecs=vp9', 'video/webm'].find(t => window.MediaRecorder && MediaRecorder.isTypeSupported(t)); if (!ty) return; const ch = []; this.rec = new MediaRecorder(s, { mimeType: ty, videoBitsPerSecond: 16e6 }); this.rec.ondataavailable = e => ch.push(e.data); this.rec.onstop = () => { s.getVideoTracks().forEach(track=>track.stop()); if (this.no) { this.no = 0; return; } bajar(new Blob(ch, { type: ty }), 'liza-duelo.' + (ty.includes('mp4') ? 'mp4' : 'webm')); }; this.f=this.a; this.pin=false;$('#rpin').textContent='Pausar'
    for(const actor of [Game.en,Game.av.e])for(const f of actor.fs)f.ini=false
    $('#rcruce').disabled=true;this.rec.start(); $('#rrec').textContent = 'Terminar video'; }, parar(no) { this.no = no; const r = this.rec; this.rec = null; r.stop(); $('#rcruce').disabled=false; $('#rrec').textContent = 'Guardar video'; }
};
const bajar = (b, n) => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = n; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
const Foto = {
  abrir() { this.sv = Game.st; this.pan = { fight: null, intro: null, pause: 'pause', loot: 'loot', dead: 'dead', champ: 'champ', repe: null }[Game.st]; if (this.pan === undefined || !Game.pl) return; this.deRepe = Game.st === 'repe'; this.restore=Grab.retener(Game.en); if (!this.deRepe && Grab.n > 2) { if (!Game.av) Game.av = new Avatar(Game.pl.gear, Game.pl.blade.id); Grab.leer(Grab.n - 1, Game.en, Game.av); Game.en.armed = Game.en._ea; Game.av.poner(.016, Game.en); Game.av.e.group.visible = true; Game.pl.group.visible = false; } Game.st = 'foto'; Game.show(null); Hud.visor(null); $('#pain').style.opacity = 0; const a = Game.en.p[1], b = Game.pl; this.m = V((a.x + b.x) / 2, 1.2, (a.z + b.zz) / 2); this.a = b.yaw + 1.9; this.e = .06; this.r = 2.9; this.fov = 40; this.foco = .6; Post.golpe = 0; Post.satK = 1; $('#ffov').value = this.fov; $('#ffoc').value = this.foco * 100; },
  cuadro(dt) { const c = Math.cos(this.e); camera.position.set(this.m.x + Math.sin(this.a) * this.r * c, Math.max(.12, this.m.y + Math.sin(this.e) * this.r), this.m.z + Math.cos(this.a) * this.r * c); camera.fov = this.fov; camera.updateProjectionMatrix(); camera.lookAt(this.m); Post.foco = this.foco; Post.fdist = camera.position.distanceTo(Game.en.p[3]); Mundo.update(Game.clock, .0001, null); Game.fv = 1; },
  guardar() { const s = Post.scale; Post.scale = Math.min(2.2, 2160 / innerHeight); Post.size(); this.cuadro(0); Post.warm = 1; dibujar(0); dibujar(0); canvas.toBlob(b => { bajar(b, 'liza-foto.png'); Post.scale = s; Post.size(); }, 'image/png'); Snd.ui(1); },
  salir() { this.restore(); this.restore=null; if (Game.av && !this.deRepe) Game.av.e.group.visible = false; Game.st = this.sv; if (this.deRepe) { Game.show(null); return; } Game.pl.group.visible = true; Hud.visor(Game.pl.gear.head); Game.show(this.pan); if (this.sv === 'fight' || this.sv === 'intro') { Game.st = this.sv; Game.pause(true); } }
};

/* ---------- Controles ---------- */
addEventListener('pointermove', e => { const S = Game.st; if (S === 'foto' || S === 'repe') { if (!(e.buttons & 1) || e.target !== canvas) return; const o = S === 'foto' ? Foto : Repe.o; if (S === 'repe') Repe.libre = true; o.a -= e.movementX * .006; o.e = clamp(o.e + e.movementY * .005, -.25, 1.3); return; } input.mx = clamp((e.clientX / innerWidth - .5) * 2.5 * input.sens, -1, 1); input.my = clamp(-(e.clientY / innerHeight - .5) * 2.4 * input.sens, -1, 1); const m = document.documentElement.style; if (S === 'menu') { m.setProperty('--px', (e.clientX / innerWidth - .5).toFixed(3)); m.setProperty('--py', (e.clientY / innerHeight - .5).toFixed(3)); } });
addEventListener('wheel', e => { const k = 1 + Math.sign(e.deltaY) * .07; if (Game.st === 'foto') Foto.r = clamp(Foto.r * k, .7, 7); if (Game.st === 'repe') { Repe.libre = true; Repe.o.r = clamp(Repe.o.r * k, 1, 6); } }, { passive: true });
canvas.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') return; if (e.button === 0) input.lmb = true; if (e.button === 2) input.rmb = true; }); addEventListener('pointerup', e => { if (e.pointerType === 'touch') return; if (e.button === 0) input.lmb = false; if (e.button === 2) input.rmb = false; });
addEventListener('contextmenu', e => { if (e.target === canvas) e.preventDefault(); }); addEventListener('blur', () => { input.keys = {}; input.lmb = input.rmb = false; });
function tomaLimpia(on){
  document.body.classList.toggle('sinMarcador',on)
  $('#toma').setAttribute('aria-pressed',String(on))
  $('#toma').textContent='Toma limpia · '+(on?'Sí':'No')
}
$('#toma').onclick=()=>tomaLimpia(!document.body.classList.contains('sinMarcador'))
addEventListener('keydown', e => { if (e.target.tagName === 'INPUT' && e.target.type === 'text') return; const c = e.code, J = ['fight', 'intro'].includes(Game.st); if (J && /^(Arrow|Space|Key[WASDQEC])/.test(c)) e.preventDefault(); input.keys[c] = true; if (e.repeat) return; if (c === 'Escape' || c === 'KeyP') { if (Game.st === 'foto') Foto.salir(); else if (Game.st === 'repe') Repe.salir(); else Game.pause(Game.st !== 'pause'); } if (c === 'KeyR' && Game.st === 'fight') Game.recalibrate(); if (c === 'KeyM') muteBtn(); if(c==='KeyH'&&J)$('#toma').click(); if (c === 'KeyF') { Game.debug = !Game.debug; $('#dbg').hidden = !Game.debug; Medir.reset(); } if (c === 'KeyV' && ['fight', 'pause'].includes(Game.st)) Foto.abrir(); if (c === 'Space' && J) input.lmb = true; });
addEventListener('keyup', e => { input.keys[e.code] = false; if (e.code === 'Space') input.lmb = false; }); document.addEventListener('visibilitychange', () => { if (document.hidden) Game.pause(true); });
$('#tpause').onclick=()=>Game.pause(true)
for (const [id, k] of [['tstep','paso'],['tthrust', 'lmb'], ['thalf', 'rmb']]) { const b = $('#' + id); b.addEventListener('pointerdown', e => { e.preventDefault(); input[k] = true; }); for (const t of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(t, () => input[k] = false); }
addEventListener('pagehide',()=>Cam.stop())
function muteBtn() { const on = Snd.toggle(); $('#mute').textContent = on ? 'Silenciar' : 'Activar sonido'; }
document.querySelectorAll('[data-modo]').forEach(b => b.onclick = () => Game.elegir(b.dataset.modo)); document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { if (Game.modo === 'turnos') { const e = Game.empezar; Game.empezar = () => { Game.empezar = e; $('#touch').hidden = true; Game.turno(); }; } Game.pick(b.dataset.mode); });
document.addEventListener('pointerover', e => { const b = e.target.closest && e.target.closest('button'); if (b && b !== Game._ov) { Game._ov = b; Snd.ui(0); } });
$('#fresh').onclick = () => { store.get().run = null; store.save(); Game.run = START(); $('#resume').hidden = true; }; $('#how').onclick = () => { Game.show('ayuda'); }; $('#opt').onclick = $('#popt').onclick = () => { Game.vo = Game.st === 'pause' ? 'pause' : 'menu'; Game.show('opciones'); }; document.querySelectorAll('[data-volver]').forEach(b => b.onclick = () => Game.st === 'pause' ? Game.show('pause') : Game.menu()); $('#log').onclick = () => { const L = $('#llist'), s = store.get().logros; L.innerHTML = ''; for (const k in LOGROS) { const d = document.createElement('div'), a = document.createElement('strong'), b = document.createElement('span'); a.textContent = LOGROS[k][0]; b.textContent = LOGROS[k][1]; if (!s[k]) d.className = 'no'; d.append(a, b); L.append(d); } Game.show('logros'); };
$('#sgo').onclick = () => Game.capture(); $('#smouse').onclick = () => { Game.recal = false; Game.pick('mouse'); }; $('#sback').onclick = () => { Game.recal = false; Cam.stop(); Game.menu(); };
$('#rematch').onclick = () => { if (Game.modo === 'caer') { Game.empezar(); } else Game.fight(); }; $('#dmenu').onclick = $('#cmenu').onclick = () => Game.menu(); $('#cont').onclick = () => Game.pause(false); $('#recal').onclick = () => Game.recalibrate(); $('#mute').onclick = muteBtn; $('#quit').onclick = () => { Game.lec = null; Cam.stop(); Game.menu(); };
document.querySelectorAll('[data-repe]').forEach(b => b.onclick = () => Repe.abrir(b.dataset.repe)); document.querySelectorAll('[data-foto]').forEach(b => b.onclick = () => Foto.abrir()); $('#rexit').onclick = () => Repe.salir(); $('#rcruce').onclick=()=>Repe.saltar(); $('#rcam').onclick = () => { Repe.libre = false; Repe.cam = (Repe.cam + 1) % 4; }; $('#rpin').onclick = () => { Repe.pin = !Repe.pin; $('#rpin').textContent = Repe.pin ? 'Reproducir' : 'Pausar'; }; $('#rslow').onclick = () => { Repe.auto = false; Repe.v = Repe.v > .5 ? .25 : Repe.v > .2 ? .1 : 1; $('#rslow').textContent = `Velocidad ${String(Repe.v).replace('.', ',')}`; }; $('#rrec').onclick = () => Repe.grabar(); $('#rfoto').onclick = () => Foto.abrir(); $('#fsave').onclick = () => Foto.guardar(); $('#fexit').onclick = () => Foto.salir(); $('#ffov').oninput = e => Foto.fov = +e.target.value; $('#ffoc').oninput = e => Foto.foco = e.target.value / 100;
$('#tstart').onclick = () => Game.turnos(); $('#tgo').onclick = () => { if (Game.fin) { Game.fin = false; $('#tgo').textContent = 'Listo'; Object.assign(Game.tur, { k: 0, riv: 1, ron: 1 }); Game.tur.j.forEach(j => { j.p = j.g = 0; }); return Game.turno(); } Game.lec = null; const j = Game.tur.j[Game.tur.k]; if (input.mode !== 'mouse') { if (j.cal) Cam.cal = j.cal; else if (Game.tur.ron === 1 && Game.tur.k) { Game.st = 'setup'; Game.show('setup'); $('#stitle').textContent = `Calibrá a ${j.n}`; $('#serr').hidden = true; const e = Game.empezar; Game.empezar = () => { Game.empezar = e; Game.fight(); }; return Game.toHold(); } } Game.fight(); };
/* opciones */
function perfil(k){
  Opc.perfil=k
  const p=PERFILES[k==='auto'?Game.pa||'alto':k]
  const sombra=Mundo.sun.shadow
  if(sombra.mapSize.x!==p.sombra){
    sombra.mapSize.set(p.sombra,p.sombra)
    if(sombra.map){sombra.map.dispose();sombra.map=null}
  }
  Post.q=p
  Mundo.cuantos(p.gente)
  Post.scale=1
  onResize()
}
const OP = { trazado: v => { Opc.trazado=v; Game._pf=null; }, perfil: v => perfil(v), sangre: v => { Opc.sangre = v; Game._pf=null; }, estable: v => Opc.estable = v, lefty: v => { Opc.lefty = Cam.lefty = v; Cam.etiqueta=null; Cam.reset(); }, vol: v => { Opc.vol = v / 100; Snd.volumen(); }, fov: v => { Opc.fov = +v; if (Game.pl) Game.fv = 1; }, sens: v => input.sens = v / 100 };
document.querySelectorAll('[data-op]').forEach(e => e.addEventListener(e.tagName === 'SELECT' || e.type === 'checkbox' ? 'change' : 'input', () => { const v = e.type === 'checkbox' ? e.checked : e.value; OP[e.dataset.op](v); store.get().opc[e.dataset.op] = v; store.save(); }));

/* ---------- Arranque y bucle ---------- */
let last = performance.now(), ult = 0;
function loop(now) {
  requestAnimationFrame(loop); if (preparando) return; if (Post.q.fps === 30 && now - ult < 1000 / 30 - 4) return; ult = now; const real = (now - last) / 1000; last = now; Medir.push(real * 1000); const c0 = performance.now(); Game.tick(clamp(real, .001, 1 / 20), now); if (Game.st !== 'pause' || Game._pf !== Post.key || Game._ps) { dibujar(real); Game._pf = Post.key; } Medir.cpu = lerp(Medir.cpu || 4, performance.now() - c0, .05);
  // La escala del perfil se mantiene fija. Recrear los destinos HDR en
  // mitad de un golpe por un pico de tiempo provocaba otro pico y, en
  // algunas máquinas, desactivaba también el trazado y el espejo.

}
window.LISTO = false;
let preparando=false,temporizador
const pintarCarga=()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)))
$('#reintento').onclick=()=>location.reload()
function esperaLiza(){
  clearTimeout(temporizador)
  $('#demora').textContent=''
  $('#reintento').hidden=true
  temporizador=setTimeout(()=>{
    $('#demora').textContent='La primera carga de gráficos puede tardar. Podés esperar o volver a la biblioteca.'
    $('#reintento').hidden=false
  },5500)
}
function errorLiza(e){
  clearTimeout(temporizador)
  $('#ctx').textContent='No se pudo preparar la escena. Revisá la aceleración gráfica del navegador.'
  $('#reintento').hidden=false
  console.error(e)
}
async function prepararDuelo(){
  if(preparando)return
  if(location.hash==='#quieto')return Game.empezar()
  preparando=true
  $('#carga').hidden=false
  $('#ctx').textContent='Preparando al rival'
  $('#cbar').style.transform='scaleX(.35)'
  esperaLiza()
  try {
    await pintarCarga()
    Game.empezar()
    $('#ctx').textContent='Preparando la primera vista del duelo'
    $('#cbar').style.transform='scaleX(.78)'
    await pintarCarga()
    if(renderer.compileAsync)await renderer.compileAsync(scene,camera)
    dibujar(.016)
    await pintarCarga()
    clearTimeout(temporizador)
    last=performance.now()
    preparando=false
    $('#carga').hidden=true
  }catch(e){Cam.stop();errorLiza(e)}
}
esperaLiza();
(async () => {
  const bar = $('#cbar'), ct = $('#ctx'); await Pack.load(k => { bar.style.transform = `scaleX(${k * .7})`; }); const paso = async (t, k) => { ct.textContent = t; bar.style.transform = `scaleX(${k})`; if (location.hash !== '#quieto') await new Promise(r => setTimeout(r, 16)); };
  const o = store.get().opc; for (const k in o) if (OP[k]) { const e = document.querySelector(`[data-op=${k}]`); if (e) { if (e.type === 'checkbox') e.checked = o[k]; else e.value = o[k]; } if (k !== 'perfil') OP[k](o[k]); }
  const gl = renderer.getContext(), di = gl.getExtension('WEBGL_debug_renderer_info'), gpu = di ? gl.getParameter(di.UNMASKED_RENDERER_WEBGL) : ''; Game.gpu = gpu; Game.pa = /SwiftShader|llvmpipe|Basic Render/i.test(gpu) ? 'eco' : /Mali|Adreno|PowerVR|Intel.*(HD|UHD)/i.test(gpu) ? 'medio' : /RTX|RX (6|7|9)\d|Apple M[2-9]|Arc/i.test(gpu) ? 'ultra' : 'alto'; if (window.PERFIL) { Game.pa = window.PERFIL; }
  await paso('Levantando la liza', .75); M.init(); Mundo.init(); FX.init(); await paso('Vistiendo a los rivales', .88); perfil(o.perfil || 'auto'); Game.menu(); await paso('Compilando materiales e iluminación', .91);
  if (location.hash !== '#quieto') {
    if(renderer.compileAsync)await renderer.compileAsync(scene,camera)
    await paso('Dibujando el primer cuadro', .98)
    await pintarCarga()
    dibujar(.016)
  }
  clearTimeout(temporizador)
  $('#carga').hidden = true; window.LISTO = true; last = performance.now(); if (location.hash !== '#quieto') requestAnimationFrame(loop);
})().catch(errorLiza);
