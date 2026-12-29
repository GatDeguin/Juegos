/* ---------- Rival: cuerpo físico activo, decisiones y emociones ---------- */
const GENIO = [ // agresividad, guardia, fintas, combos, nervio
  { ag: 1.0, gu: .2, fi: 0, co: .05, ne: .8 }, { ag: 1.2, gu: .4, fi: 0, co: .35, ne: .5 }, { ag: .8, gu: .9, fi: .2, co: .15, ne: .7 }, { ag: .9, gu: .6, fi: .1, co: .3, ne: .2 }, { ag: 1.15, gu: .8, fi: .35, co: .4, ne: .5 }, { ag: 1.05, gu: .7, fi: .3, co: .45, ne: .15 }, { ag: 1.1, gu: 1, fi: .5, co: .55, ne: 0 } ];
// El puño sube por delante de la cara. Con dos manos, girar el torso
// en vez de buscar el extremo del recorrido con un solo brazo.
const ALZAR_FRENTE=[[.245,1.836,.36],[.19,.8,-.48]]
const ARME_DOBLE={
  alto:[[.026,1.81,.529],[.17,.86,-.34]],
  derecha:[[.255,1.458,.389],[.84,.48,-.3]],
  reves:[[-.212,1.42,.35],[-.79,.45,-.24]],
  pierna:[[.289,1.275,.32],[.8,.36,-.23]],
  estoque:[[.148,1.21,.317],[-.068,.16,1]]
}
class Enemy {
  constructor(spec, muda) {
    this.spec = spec; this.H = spec.scale; this.body = new Body(spec.gear); this.skill = spec.skill; this.ge = spec.temper || GENIO[RIVALS.findIndex(r=>r.name===spec.name)] || GENIO[2]; this.air = 100; this.mem = { alto: .5, izq: .5, der: .5, bajo: .5 };
    this.cu = new Cuerpo(spec.cuerpo, spec.scale, { sucio: spec.sucio || .3 }); const J = this.cu.J; this.J = J; this.H = this.cu.d.alto * spec.scale / 1.75;
    this.p = []; this.v = []; this.tg = []; this.tp = []; this.weak = new Float32Array(17); this.tone = 1; this.toneT = 1; for (let i = 0; i < 17; i++) { this.p.push(V()); this.v.push(V()); this.tg.push(V()); this.tp.push(V()); }
    this.x = 0; this.zz = -3.0; this.vx = 0; this.vz = 0; this.yaw = 0; this.tw = 0; this.crouch = 0; this.leanF = 0; this.side = 1; this.t = rand(9); this.hand = WEAPONS[spec.weapon].two ? V(.035,1.19,.445) : V(.2, 1.1, .36); this.bdir = V(WEAPONS[spec.weapon].two ? .19 : -.1, .75, .6).normalize(); this.hand0 = V(); this.dir0 = V(); this.off = V(-.2, 1.15, .28); this.feet = { L: { p: V(), a: V(), b: V(), t: 1, y: 0 }, R: { p: V(), a: V(), b: V(), t: 1, y: 0 } };
    this.st = 'guardia'; this.stT = 0; this.next = 1.6; this.armed = true; this.rolled = false; this.hitT = new Float32Array(BONES.length).fill(-9); this.pass = new Float32Array(BONES.length).fill(-9); this.touch = new Uint8Array(BONES.length); this.blink = 2; this.dolor = 0; this.boca = 0;
    this.blade = new Blade(spec.weapon, { h: this.p[9], t: this.p[16], vh: this.v[9], vt: this.v[16], mh: 3 }); this.group = this.cu.g; this.build(); this.group.add(this.blade.model); scene.add(this.group);
    const r = this.cu.rest, d = (a, b) => r[a].distanceTo(r[b]); this.rest = LINKS.map(([a, b]) => d(a, b)); this.l = { a1: d(4, 5), a2: d(5, 6), g1: d(10, 11), g2: d(11, 12) }; this.colocar();
  }
  colocar() { this.feet.L.init = this.feet.R.init = false; this.pose(1 / 60); for (let i = 0; i < 17; i++) { this.p[i].copy(this.tg[i]); this.tp[i].copy(this.tg[i]); this.v[i].set(0, 0, 0); } if (this.fa) this.fa.ini = false; }
  dispose() { scene.remove(this.group); this.cu.dispose(); if (this.loose) scene.remove(this.loose.model); }
  loc(out, x, y, z) { const s = Math.sin(this.yaw), c = Math.cos(this.yaw); return out.set(this.x - c * x + s * z, y, this.zz + s * x + c * z); }
  ldir(out, x, y, z) { const s = Math.sin(this.yaw), c = Math.cos(this.yaw); return out.set(-c * x + s * z, y, s * x + c * z); }

  think(dt, pl) {
    this.t += dt; this.stT += dt; const B = this.body, dx = pl.x - this.x, dz = pl.zz - this.zz, dist = Math.hypot(dx, dz) || 1e-3, want = Math.atan2(dx, dz), G = this.ge; B.tick(dt); const m=B.movilidad,esfuerzo=B.esfuerzo(this.blade.w.two); this.dolor = Math.max(0, this.dolor - dt * .8); this.boca = Math.max(0, this.boca - dt * 2.4); this.air = Math.min(100, this.air + dt * (this.st === 'guardia' ? 11 : 4)*(1-.62*m.tronco));
    const sk = this.skill, L = this.blade.L, legs = Math.min(B.frac('piernaD'), B.frac('piernaI')), arm = B.frac('brazoD'), tired = clamp(1 - this.air / 55, 0, 1), miedo = clamp((G.ne + .4) * (1 - B.vit / 100) - .25, 0, 1); this.tired = tired; this.miedo = miedo;
    Sangre.sangrar(this,dt)
    if (this.st !== 'muerto' && (B.vit <= 0 || B.z.cabeza <= 0 || B.z.cuello <= 0)) { this.set('muerto'); this.toneT = 0; this.tone = .12; this.drop(); this.boca = 1; return; }
    if (this.st === 'muerto') { this.toneT = 0; this.tone = Math.max(0, this.tone - dt * .5); return; }
    if (this.armed && arm <= 0) this.drop();
    if (B.shock > 78 && this.st !== 'suelo' && this.st !== 'alza') { this.set('suelo'); this.toneT = .02; this.tone = .1; Snd.grunt(.8, this.p[3]); this.boca = 1; }
    if (this.st === 'suelo') { if (this.stT > .3) { this.x = damp(this.x, this.p[0].x, 6, dt); this.zz = damp(this.zz, this.p[0].z, 6, dt); } if (!this.armed && this.stT > 1) { this.set('rendido'); this.toneT = .75; this.plant(); } else if (this.stT > 1.5+.6*(1-legs)+.4*m.tronco && B.shock < 45) { this.set('alza'); this.toneT = 1; this.plant(); } }
    if (this.st === 'alza') { this.crouch = Math.max(0, .45 - this.stT * .5); if (this.stT > .95) this.set('guardia'); }
    if (!this.armed && this.st !== 'suelo' && this.st !== 'rendido') this.set('rendido');
    let da = want - this.yaw; da = Math.atan2(Math.sin(da), Math.cos(da)); if (this.st !== 'suelo') this.yaw += clamp(da, -3.2 * dt, 3.2 * dt)*(1-.46*m.aturdido-.24*m.tronco);
    const ex = this.p[0].x - this.x, ez = this.p[0].z - this.zz; if (this.st !== 'suelo') { this.x += ex * Math.min(1, 3 * dt); this.zz += ez * Math.min(1, 3 * dt); }
    const speed = (1.15 + sk * .7) * (.35 + .65 * legs) * (1 - tired * .25)*(1-.22*m.tronco); const goal = L + .72 + miedo * .35 - (G.ag - 1) * .15; let go = 0, st = 0;
    // El rival recoge la barbilla y cierra la guardia cuando el arma
    // entra a distancia, sin adelantar la decisión de parar ni de atacar.
    const riesgo=smooth((goal+.94-dist)/1.11)
    this.cerca=damp(this.cerca||0,riesgo,6,dt)
    const thr = this.threat(pl); if (this.st !== 'guardia' && pl.alive) this.next -= dt * sk;
    const libre = this.st === 'guardia' || (this.st === 'recobra' && this.stT >= (this.apertura||0)) || (this.st === 'arma' && this.stT < this.wT * .5);
    // con el patrón aprendido se anticipa: reacciona al arranque del tajo y no a su llegada
    const bv = pl.blade.vt, vv = bv.length(); if (vv < 1.6) this.leido = false; else if (libre && !this.leido && this.ult && vv > 2.4 && _a.copy(this.p[1]).sub(pl.blade.t).dot(bv) > 0) { this.leido = true; const s = this.mem.alto + this.mem.izq + this.mem.der + this.mem.bajo, lee = this.mem[this.ult.k] / s; if (s > 3 && Math.random() < clamp((lee - .42) * 2.2, 0, 1) * (.25 + .7 * sk) * (1 - tired * .4)) { this.parryAs = this.ult; this.react = undefined; if(m.aturdido>.2||esfuerzo>.35){this.react=m.aturdido*.17+esfuerzo*.12;this.rolled=true}else this.set('para'); } }
    if (libre && this.st !== 'para') {
        if (thr && !this.rolled) { this.rolled = true; this.ult = thr; this.mem[thr.k] = Math.min(6, this.mem[thr.k] + .8 + sk); for (const k in this.mem) this.mem[k] *= .93; const s = this.mem.alto + this.mem.izq + this.mem.der + this.mem.bajo, lee = this.mem[thr.k] / s; // si repetís el mismo tajo, lo aprende
          if (Math.random() < lerp(.08, .74, sk) * (.6 + .5 * G.gu) * (.28 + lee * lee * (1.1 + sk * 1.5)) * (B.shock > 45 ? .5 : 1) * (1 - tired * .4) * (this.st === 'guardia' ? 1 : lee * sk)) { this.react = lerp(.3, .13, sk) * (1.25 - lee * .8)+m.aturdido*.19+esfuerzo*.105; this.parryAs = thr; } }
        if (this.react !== undefined && (this.react -= dt) <= 0) { this.react = undefined; this.set('para'); }
    } else this.react = undefined;
    switch (this.st) {
      case 'saluda': { const k = this.stT, e = 1 - Math.exp(-7 * dt), up = k > .35 && k < 1.35; this.hand.lerp(_a.set(up ? .07 : .22, up ? 1.40 : 1.05, up ? .387 : .39), e); this.bdir.lerp(_a.set(up ? 0 : .25, up ? 1 : -.35, up ? .03 : .7).normalize(), e).normalize(); if (k > 1.9) this.set('guardia'); break; }
      case 'guardia': {
        go = clamp((dist - goal) * 2.2, -1, 1); st = this.side * (.25 + sk * .3); if (Math.random() < dt * .35) this.side *= -1; this.guard(dt); this.next -= dt * (pl.alive ? G.ag : 0)*(1-.38*m.aturdido-.24*esfuerzo);
        if (this.next <= 0 && dist < goal + .5 && B.shock < 42 + sk * 30) this.attack(pl); break; }
      case 'arma': { const k = this.wT; go = clamp((dist - (L + .42)) * 3, -1, 1.25) * (this.stT > k * .35 ? 1 : .2); const e = smooth(this.stT / (k * .75)); const preparar=this.dosManos()?ARME_DOBLE[this.aName]:this.aName==='alto'?ALZAR_FRENTE:this.A.wind
        this.mix(this.hand0, preparar[0], this.dir0, preparar[1], e); this.twT = this.A.tw[0];
        if (this.finta && this.stT > k * .72) { this.finta = false; const o = this.aName; let n; do n = pick(['alto', 'derecha', 'reves']); while (n === o); this.hand0.copy(this.hand); this.dir0.copy(this.bdir); this.aName = n; this.A = ATK[n]; this.wT = k * .62; this.stT = 0; break; }
        if (this.stT > k) { this.set('golpe'); this.startStrike(pl); this.boca = 1; this.air -= 13+7*m.tronco+5*esfuerzo; Snd.grunt(this.spec.voz || 1, this.p[3]); } break; }
      case 'golpe': { go = clamp((dist - (L + .3)) * 4, 0, 1.2); this.strike(pl); if (this.stT > this.sT * 1.25) { this.set('recobra'); this.next = lerp(2.3, .75, sk) * rand(.6, 1.4); this.combo = Math.random() < G.co * (1 - tired)*(1-.84*esfuerzo) && B.shock < 30; } break; }
      case 'recobra': { const abierta=this.stT<(this.apertura||0); go = abierta?-.18:-.55; this.guard(dt, abierta?1.7:4.5); if (this.combo && this.stT > .13) { this.combo = false; const r = this.aName === 'reves' ? 'derecha' : 'reves'; this.attack(pl, r); this.wT *= .55; go = .5; break; } if (this.stT > lerp(.75, .38, sk) + tired * .3+esfuerzo*.38+m.tronco*.21) { this.set('guardia'); if (Math.random() < sk * .5) this.next = .12; } break; }
      case 'para': { if (thr) this.parryAs = thr; this.parry(pl, dt); if (this.stT > .42 && !thr) { this.set('guardia'); this.next = Math.min(this.next, lerp(1.2, .08, sk)); } break; }
      case 'tocado': { go = -.8; this.guard(dt, 3); if (this.stT > .45+.29*m.aturdido+.16*m.tronco) this.set('guardia'); break; }
      case 'rendido': { this.crouch = damp(this.crouch, .44, 4, dt); this.leanF = damp(this.leanF, .22, 4, dt); this.hand.lerp(_a.set(.27, 1.42, .2), dt * 5); break; }
      case 'festeja': { const doble=this.dosManos()
        this.hand.lerp(_a.set(doble?.018:.277,1.762+Math.sin(this.t*6)*.026,doble?.577:.36),dt*6); this.bdir.lerp(_a.set(.05, 1, -.1), dt * 6).normalize(); break; }
    }
    if (!['suelo', 'alza', 'rendido'].includes(this.st)) { this.crouch = damp(this.crouch, .070 + (1 - legs) * .13 + (this.st === 'arma' ? .05 : 0) + (B.frac('piernaD') + B.frac('piernaI') <= .15 ? .3 : 0), 6, dt); this.leanF = damp(this.leanF, .18*m.vientre+.09*m.pecho+(this.st === 'golpe' ? .27 : this.st === 'arma' ? -.03 : .115 + B.shock * .002 + tired * .10 - miedo * .06), 9, dt); }
    if (!['arma', 'golpe'].includes(this.st)) {
      const frente=this.st==='guardia'||this.st==='recobra'
      this.twT=frente ? -.35-.15*this.cerca+.094*(this.transferencia||0)*(1-.55*esfuerzo) : -.25
    }
    this.tw = damp(this.tw, (this.twT || 0)*(1-.55*m.tronco), this.st === 'golpe' ? 22 : 9, dt);
    if (['suelo', 'rendido', 'saluda', 'festeja'].includes(this.st)) go = st = 0; if (dist < .8) go = Math.min(go, -.7);
    st*=1-.48*(st>0?m.piernaI:m.piernaD)
    go*=1-.26*(go>0?m.piernaD:m.piernaI)
    const nx = dx / dist, nz = dz / dist, tx = (nx * go + nz * st) * speed, tz = (nz * go - nx * st) * speed; this.vx = damp(this.vx, tx, 9, dt); this.vz = damp(this.vz, tz, 9, dt);
    this.x += this.vx * dt; this.zz += this.vz * dt; const r = Math.hypot(this.x, this.zz); if (r > RING - .35) { this.x *= (RING - .35) / r; this.zz *= (RING - .35) / r; }
    this.tone = damp(this.tone, this.toneT * (1 - B.shock * .0035), this.toneT > this.tone ? (this.st === 'alza' ? 2.6 : 5) : 30, dt); for (let i = 0; i < 17; i++) this.weak[i] = Math.max(0, this.weak[i] - dt * 2.2);
  }
  set(s) { if (this.st !== s) { this.st = s; this.stT = 0; this.apertura=0; } }
  mix(h0, h1, d0, d1, e) { this.hand.set(lerp(h0.x, h1[0], e), lerp(h0.y, h1[1], e), lerp(h0.z, h1[2], e)); _a.set(...d1).normalize(); this.bdir.copy(d0).lerp(_a, e).normalize(); }
  guard(dt, k = 6) { const f = (this.tired || 0), q = Math.sin(this.t * (1.3 + f * 2)) * (.02 + f * .02), two = this.blade.w.two; const h = two ? [.026, 1.175 + q - f * .10, .445] : [.275, 1.17 + q - f * .13, .34], d = this.skill > .5 ? [two ? .17 : -.025, .65 - f * .3, .77] : [.12, .83 - f * .35, .52]; const relevo=this.transferencia||0, cerca=this.cerca||0
    if(this.spec.stance&&!two){
      const [lateral,alto,giro]=this.spec.stance
      h[0]+=lateral;h[1]+=alto;d[0]+=giro;d[1]+=alto;d[2]-=.8*alto
    }
    h[0]+=relevo*.021-(two?.012:.052)*cerca
    h[1]+=relevo*.027+cerca*(two?.055:.094)
    h[2]+=(two?.013:.036)*cerca-relevo*.018
    d[0]-=relevo*.067+cerca*.128
    d[2]+=.084*cerca
    const e = 1 - Math.exp(-k * dt*(1-.64*this.body.esfuerzo(two))); this.hand.lerp(_a.set(...h), e); this.bdir.lerp(_a.set(...d).normalize(), e).normalize(); }
  threat(pl) { const b = pl.blade, sp = b.vt.length(); if (sp < 3.4) { this.rolled = false; return null; } if (sp < 4.6) return null; const d = _a.copy(this.p[1]).sub(b.t), l = d.length(); if (l > 1.35 || d.dot(b.vt) < 0) return null; const s = Math.sin(this.yaw), c = Math.cos(this.yaw), rx = b.t.x - this.x, rz = b.t.z - this.zz, x = -c * rx + s * rz, y = b.t.y; return { x, y, k: (y > 1.62 * this.H && Math.abs(x) < .4) || (y > 1.38 * this.H && Math.abs(x) < .85 && b.vt.y < -.32 * sp) ? 'alto' : y < 1 ? 'bajo' : x > 0 ? 'der' : 'izq' }; }
  parry(pl, dt) { const t = this.parryAs || { x: 0, y: 1.6, k: 'alto' }; let h, d; if (t.k === 'alto') { h = this.dosManos()?[.055,1.63,.54]:[.3, 1.66, .38]; d = [-1, .28, .22]; } else if (t.k === 'bajo') { h = [.12, 1.12, .36]; d = [t.x > 0 ? .35 : -.45, -.75, .5]; } else { const a = clamp((t.y / this.H - 1.2) / .4, 0, 1) * .24; if (t.k === 'der') { h = [.36, 1.16 + a, .34]; d = [.12, 1, .22]; } else { h = [-.12, 1.14 + a, .36]; d = [-.25, 1, .25]; } } const e = 1 - Math.exp(-lerp(12, 24, this.skill) * dt*(1-.63*this.body.esfuerzo(this.blade.w.two))); this.hand.lerp(_a.set(...h), e); this.bdir.lerp(_a.set(...d).normalize(), e).normalize(); }
  attack(pl, n) { const o = ['alto', 'derecha', 'reves'], B = pl.body; if (this.skill > .1) o.push('pierna'); if (this.blade.w.pierce > .6) o.push('estoque', 'estoque'); if (this.skill > .4 && B) { if (B.gear.head === 'yelmo') o.push('pierna', 'estoque'); if (pl.blade.h.y < 1.15) o.push('alto', 'alto'); if (pl.blade.h.y > 1.45) o.push('pierna', 'reves'); } if(this.spec.fav)o.push(...this.spec.fav); this.aName = n || this.force || pick(o); this.A = ATK[this.aName]; this.finta = !n && !this.force && Math.random() < this.ge.fi * (1 - (this.tired || 0)); this.wT = lerp(.95, .46, this.skill) * rand(.9, 1.15) * (1 + (this.tired || 0) * .35); this.sT = lerp(.30, .20, this.skill) * (1 + (this.tired || 0) * .2); const carga=this.body.esfuerzo(this.blade.w.two); this.wT*=1+.48*carga+.22*this.body.movilidad.aturdido; this.sT*=1+.43*carga; this.hand0.copy(this.hand); this.dir0.copy(this.bdir); this.react = undefined; this.st = ''; this.set('arma'); }
  startStrike(pl) { this.hand0.copy(this.hand); this.dir0.copy(this.bdir); this.aim = pl.aim(this.A.aim, V()); this.aim.x += rand(-1, 1) * lerp(.14, .03, this.skill); this.aim.y += rand(-1, 1) * lerp(.1, .03, this.skill); this.struck = false; }
  strike(pl) {
    const A = this.A, e = this.stT / this.sT, h = this.loc(_f, A.hit[0], A.hit[1] * this.H, A.hit[2]), w = _g.copy(this.aim).sub(h), s = Math.sin(this.yaw), c = Math.cos(this.yaw), hd = [-c * w.x + s * w.z, w.y, s * w.x + c * w.z];
    if (e < .6) { const k = e / .6; this.mix(this.hand0, A.hit, this.dir0, hd, k * k * (1.6 - .6 * k)); } else { const k = smooth((e - .6) / .65); _c.set(...A.hit); _d.set(...hd).normalize(); this.mix(_c, A.end[0], _d, A.end[1], k); } this.twT = lerp(A.tw[0], A.tw[1], smooth(e * 1.3));
  }
  drop() { if (!this.armed) return; this.armed = false; const b = new Blade(this.spec.weapon); b.h.copy(this.p[9]); b.t.copy(this.p[16]); b.vh.copy(this.v[9]).multiplyScalar(.5); b.vt.copy(this.v[16]).multiplyScalar(.5); b.vh.y += 1; b.edge.copy(this.blade.edge); b.mh = .5; b.stain(this.blade.bloody); this.group.remove(this.blade.model); scene.add(b.model); this.loose = b; if (this.st !== 'muerto') say('Soltó el arma', 1.6); }

  /* ---- pose objetivo: proporciones tomadas del cuerpo real ---- */
  plant() { for (const k of ['L', 'R']) { const f = this.feet[k]; this.footGoal(k, f.p); f.t = 1; } }
  footGoal(k, out) { const s = k === 'L' ? -1 : 1; return this.loc(out, s * .175, this.J.fL.y, s < 0 ? .20 : -.19); }
  pose(dt) {
    const m=this.body.movilidad,carga=this.body.esfuerzo(this.blade.w.two)
    const T = this.tg, r = this.cu.rest, cr = this.crouch, H = this.H, f = this.tired || 0, br = Math.sin(this.t * (1.9 + f * 3.4)) * (.004 + f * .008), sp = Math.hypot(this.vx, this.vz), py = r[0].y - .022;
    // Cambiar de apoyo manda sobre la cadera. La cabeza conserva la mirada.
    const cargaPie=this.tone>.5&&this.st!=='rendido'&&this.st!=='alza'
    const iz=Math.sin(this.feet.L.t*Math.PI),de=Math.sin(this.feet.R.t*Math.PI)
    const transferencia=this.transferencia=damp(this.transferencia||0,cargaPie?iz-de:0,21,dt)
    const bob=cargaPie?(.019*Math.max(iz,de)-.014)*clamp(sp,0,1.2):0
    const up = (i, tw = this.tw, dy = 0) => { const q = r[i]; let x = -q.x, y = q.y - .022 + dy, z = q.z; z += this.leanF * (y - py) * 1.05; const s = Math.sin(tw), c = Math.cos(tw); this.loc(T[i], x * c + z * s * .55 + m.carga*(i===0||i>=10?.052:.092), y - cr + bob, -x * s + z * lerp(1, c, .5)); };
    up(0, this.tw * .4); up(1, this.tw, br); up(2, this.tw, br); up(3, this.tw * .3, br * .6 - (this.miedo || 0) * .012-.057*m.aturdido); up(4, this.tw, br * 1.5-.075*m.brazoI); up(7, this.tw, br * 1.5-.075*m.brazoD); up(10, this.tw * .4,-m.piernaI*.052); up(13, this.tw * .4,-m.piernaD*.052);
    // Un paso carga un costado de la pelvis y adelanta el hombro
    // contrario. La mano armada y el extremo siguen siendo cuerpos físicos.
    const cerrar=this.cerrar=damp(this.cerrar||0,cargaPie&&['guardia','para','arma','recobra'].includes(this.st)?1:0,11,dt)
    const tension=cerrar*(.42+.58*(this.cerca||0))
    const roll=.022*transferencia+.018*tension
    T[4].y-=roll;T[7].y+=roll
    const frente=this.ldir(_g,0,0,1)
    T[3].addScaledVector(frente,.057*tension)
    T[2].addScaledVector(frente,.031*tension)
    T[3].y-=.023*tension
    T[1].addScaledVector(frente,.02*tension)
    for (const k of ['L','R']){
      const f=this.feet[k],o=this.feet[k==='L'?'R':'L'],g=this.footGoal(k,_h)
      const dolor=k==='L'?m.piernaI:m.piernaD,apoyo=k==='L'?m.piernaD:m.piernaI
      if(!f.init){f.p.copy(g);f.init=true;f.y=this.yaw}
      if(f.t>=1){
        const d=Math.hypot(g.x-f.p.x,g.z-f.p.z),ya=this.yaw-f.y
        // Anticipar la zancada para que el pie retrasado no llegue al
        // límite de extensión antes de que el otro pueda recibir el peso.
        if((d>clamp(.166-sp*.069-.032*dolor,.066,.166)||Math.abs(Math.atan2(Math.sin(ya),Math.cos(ya)))>.64)&&o.t>=.91){
          f.a.copy(f.p);f.t=0;f.y0=f.y
        }
      }
      if(f.t<1){
        const duracion=clamp(.26-sp*.063,.136,.26)*(1+.36*dolor-.21*apoyo)
        f.t=Math.min(1,f.t+dt/duracion)
        const adelanto=clamp(.136-sp*.04,.054,.12)*(1-.68*dolor)
        f.b.copy(g).add(_a.set(this.vx,0,this.vz).multiplyScalar(adelanto+duracion*(1-f.t)))
        f.p.copy(f.a).lerp(f.b,smooth(f.t))
        const alza=Math.sin(f.t*Math.PI)
        f.p.y=this.J.fL.y+alza*alza*(.046+sp*.036)*(1-.8*dolor)
        const ya=this.yaw-f.y0
        f.y=f.y0+Math.atan2(Math.sin(ya),Math.cos(ya))*smooth(f.t)
        if(f.t>=1&&this.tone>.4){
          const y=f.y+(k==='L'?.12:-.5)
          Mundo.pisar(f.p.x+Math.sin(y)*.06,f.p.z+Math.cos(y)*.06,-y,.8-.48*dolor)
          Snd.paso(f.p,sp*(1-.52*dolor))
        }
      }
    }
    T[12].copy(this.feet.L.p); T[15].copy(this.feet.R.p); const F = this.ldir(this._F || (this._F = V()), 0, 0, 1), rt = this.ldir(this._R || (this._R = V()), 1, 0, 0), pole = this._P || (this._P = V());
    if(cargaPie){
      // Flexión mínima compatible con ambos apoyos. Bajar el centro de
      // masa antes de tirar de la bota y no alargar la tibia para llegar.
      let bajar=0
      const alcance=this.l.g1+this.l.g2-.019
      for(let j=10;j<=13;j+=3){
        const c=T[j],pie=T[j+2]
        c.addScaledVector(rt,.028*transferencia)
        c.y+=.012*transferencia*(j===10?-1:1)
        const h2=(c.x-pie.x)**2+(c.z-pie.z)**2
        bajar=Math.max(bajar,c.y-pie.y-Math.sqrt(Math.max(0,alcance*alcance-h2)))
      }
      this.flexion=damp(this.flexion||0,Math.min(.125,bajar),bajar>(this.flexion||0)?66:14,dt)
      for(let j=0;j<14;j++)if(j<=4||j===7||j===10||j===13){
        T[j].y-=this.flexion
        if(j<10)T[j].addScaledVector(rt,transferencia*(j===0?.029:j===3?.008:.018))
      }
    }else this.flexion=0
    if (this.st === 'rendido') { this.loc(T[12], -.16, this.J.fL.y + .02, -.26); this.loc(T[15], .16, this.J.fL.y + .02, -.28); }
    elbow(T[10], T[12], this.l.g1, this.l.g2, pole.copy(F).addScaledVector(rt, -.25), T[11]); elbow(T[13], T[15], this.l.g1, this.l.g2, pole.copy(F).addScaledVector(rt, .3), T[14]);
    const fatiga=this.st==='rendido'||!this.armed?0:carga
    this.loc(T[9], this.hand.x*(1-.23*fatiga), (this.hand.y-fatiga*(.18+Math.max(0,this.hand.y-1.1)*.45))*H - cr * .8, this.hand.z*(1-.28*fatiga) + this.leanF * .3)
    const bd = this.ldir(_f, this.bdir.x, this.bdir.y-.42*fatiga, this.bdir.z+.13*fatiga).normalize()
    const doble=this.dosManos()
    if(doble){
      const elevar=smooth((T[9].y-T[3].y+.33)/.46)
      // Deslizar ambas escápulas al levantar el mandoble. Deja pasar
      // los brazales por delante de la visera aun con el torso en torsión.
      T[4].addScaledVector(F,.082*elevar);T[4].y+=.052*elevar
      T[7].addScaledVector(F,.054*elevar);T[7].y+=.060*elevar
      this.encajarEmpuñadura(T,bd)
    }
    const alto=smooth((T[9].y-T[3].y+.23)/.26)
    pole.set(0,-.8+.53*alto,0).addScaledVector(rt,.6+.38*alto).addScaledVector(F,.67*alto)
    elbow(T[7],T[9],this.l.a1,this.l.a2,pole,T[8])
    T[16].copy(T[9]).addScaledVector(bd,this.blade.L)
    if(!doble){
      const o=this.off, libre=_a
      if(this.st==='rendido')libre.set(-.27,1.42,.20)
      else if(this.body.z.brazoI<=0)libre.set(-.24,.84,.05)
      else if(this.st==='golpe')libre.set(-.31,1.12,-.052)
      else if(this.dolor>.5)libre.set(-.05,1.12,.24)
      else {
        // El brazo libre protege el pecho y se recoge antes del cruce.
        const armar=this.st==='arma'?smooth(this.stT/this.wT):0
        const lado=clamp(this.tw,-.8,.8)
        libre.set(-.20+.091*tension+.038*transferencia-.052*armar,
          1.225+br*2+.155*tension-.04*transferencia-.042*armar,
          .26+.082*tension+.048*lado-.074*armar)
      }
      if(this.st!=='rendido')libre.lerp(_b.set(-.245,.81,.075),m.brazoI)
      o.lerp(libre,1-Math.exp(-dt*(this.st==='golpe'?13:8)))
      this.loc(T[6],o.x,o.y*H-cr*.8,o.z)
    }
    // Separar el codo del peto y dejar al antebrazo alcanzar el pomo por delante.
    pole.set(0,-.91,0).addScaledVector(rt,-.40-.25*carga).addScaledVector(F,-.14*tension)
    if(doble)pole.set(0,-.30-.51*alto,0).addScaledVector(rt,-1).addScaledVector(F,.63+.96*alto)
    elbow(T[4], T[6], this.l.a1, this.l.a2, pole, T[5]);
  }
  dosManos() { return this.blade.w.two && this.armed && this.body.z.brazoI > 0 && this.st !== 'rendido'; }
  // Proyectar la empuñadura rígida sobre los dos volúmenes de alcance.
  // Corregir una muñeca sola rompería el contacto de la otra con el mango.
  encajarEmpuñadura(p,d) {
    const L=this.blade.apoyoIzquierdo(),r=this.l.a1+this.l.a2-.019
    const h=p[9],origen=_g.copy(p[4]).addScaledVector(d,-L)
    // La guarda no se puede replegar contra la clavícula, incluso
    // cuando el oponente desvía la punta hacia adentro. Sostener el
    // mínimo de flexión por el frente mantiene el codo bajo el puño.
    const frente=this._F
    for(let j=0;j<2;j++){
      const q=_a.subVectors(h,j?origen:p[7]),z=q.dot(frente)
      const corto=.228*this.H,libre=corto*corto-q.lengthSq()+z*z
      if(libre>0&&z<Math.sqrt(libre))h.addScaledVector(frente,Math.sqrt(libre)-z)
    }
    for(let i=0;i<4;i++){
      const a=h.distanceTo(p[7])
      if(a>r)h.lerp(p[7],1-r/a)
      const b=h.distanceTo(origen)
      if(b>r)h.lerp(origen,1-r/b)
      if(a<=r&&b<=r)break
    }
    p[6].copy(h).addScaledVector(d,L)
  }
  // El contacto de las hojas puede desplazar el puño al final del subpaso.
  seguirPuño(){
    if(this.tone<=.5||!this.dosManos())return
    const p=this.p,h=_g.copy(p[9]).addScaledVector(this.blade.dir(_f),this.blade.apoyoIzquierdo())
    if(h.distanceToSquared(p[6])<1e-10)return
    elbow(p[4],p[6].copy(h),this.l.a1,this.l.a2,_h.subVectors(p[5],p[4]),p[5])
  }
  /* ---- física ---- */
  step(dt, a) {
    const p = this.p, v = this.v, n = this.armed ? 17 : 16, base = this.tone, strike = this.st === 'golpe' || this.st === 'para';
    for (let i = 0; i < n; i++) {
      let k = TONE[i] * base * (1 - this.weak[i] * .85); if (strike && (i === 9 || i === 16)) k *= 2.1 + this.skill; if (i === 6 || i === 5) k *= .3 + .7 * this.body.frac('brazoI'); if (i === 9 || i === 8 || i === 16) k *= .4 + .6 * this.body.frac('brazoD');
      if(i===11||i===12)k*=1-.43*this.body.movilidad.piernaI
      if(i===14||i===15)k*=1-.43*this.body.movilidad.piernaD
      const c = 2 * Math.sqrt(k) * .8, g = this.tg[i], h = this.tp[i], iv = this.idt, ff = i === 9 || i === 16 ? 1 : .8;
      v[i].x += ((lerp(h.x, g.x, a) - p[i].x) * k + ((g.x - h.x) * iv * ff - v[i].x) * c) * dt; v[i].y += ((lerp(h.y, g.y, a) - p[i].y) * k + ((g.y - h.y) * iv * ff - v[i].y) * c - 9.8 * (1 - base * .9)) * dt; v[i].z += ((lerp(h.z, g.z, a) - p[i].z) * k + ((g.z - h.z) * iv * ff - v[i].z) * c) * dt;
      prevP[i].copy(p[i]); p[i].addScaledVector(v[i], dt);
    }
    for (let it = 0; it < 4; it++) {
      for (let j = 0; j < LINKS.length; j++) this.link(LINKS[j][0], LINKS[j][1], this.rest[j], 0); if (this.armed) this.link(9, 16, this.blade.L, 0); if (base < .8) for (const m of MINS) this.link(m[0], m[1], m[2], 1);
      for (let i = 0; i < n; i++) { const r = i === 3 ? .1 : i <= 1 ? .13 : i === 16 ? .01 : .058; if (p[i].y < r) { p[i].y = r; const f = it ? 0 : .35; p[i].x -= (p[i].x - prevP[i].x) * f; p[i].z -= (p[i].z - prevP[i].z) * f; if (i < 2 && v[i].y < -2.0 && !it) this.cae(i, -v[i].y); } }
      if(base>.5 && this.st!=='rendido' && this.st!=='alza'){
        for(let j=12;j<=15;j+=3){
          const f=j===12?this.feet.L:this.feet.R
          const apoyo=1-smooth((Math.sin(f.t*Math.PI)-.12)/.73)
          if(apoyo<=0)continue
          const fuerza=apoyo*smooth((base-.5)/.4)*(1-this.weak[j])
          _h.lerpVectors(this.tp[j],this.tg[j],a)
          p[j].lerp(_h,fuerza*.71)
        }
      }
    }
    if(base>.5&&this.dosManos()){
      const d=_f.subVectors(p[16],p[9]).normalize()
      this.encajarEmpuñadura(p,d)
      // Conservar la flexión e inercia del codo al resolver las longitudes.
      for(let j=4;j<=7;j+=3){
        const pole=_h.subVectors(p[j+1],p[j])
        const corto=1-smooth((p[j].distanceTo(p[j+2])-.22)/.22)
        if(corto>.001){
          pole.y-=.046*corto
          pole.addScaledVector(this._R,(j===4?-.038:.038)*corto)
        }
        elbow(p[j],p[j+2],this.l.a1,this.l.a2,pole,p[j+1])
      }
      p[16].copy(p[9]).addScaledVector(d,this.blade.L)
    }
    const inv = 1 / dt; for (let i = 0; i < n; i++) { v[i].subVectors(p[i], prevP[i]).multiplyScalar(inv); const l = v[i].length(); if (l > 34) v[i].multiplyScalar(34 / l); }
    if (this.loose) { const b = this.loose; b.vh.y -= 9.8 * dt; b.vt.y -= 9.8 * dt; b.integrate(dt); for (const [q, u] of [[b.h, b.vh], [b.t, b.vt]]) if (q.y < .02) { if (u.y < -1.5) Snd.clang(-u.y * .8, false, q); q.y = .02; u.y *= -.2; u.x *= .9; u.z *= .9; } }
  }
  cae(i, v) { if (Combat.time - (this.caeT || -9) < .25) return; this.caeT = Combat.time; Snd.cuerpo(this.p[i], v); FX.barro(this.p[i], 26, v); Mundo.hundir(this.p[i].x, this.p[i].z, .34); this.cu.un.uBarro.value = Math.min(1, this.cu.un.uBarro.value + .35); this.cu.up.uSucio.value = Math.min(1, this.cu.up.uSucio.value + .3); if (Game.pl) Game.pl.temblor(.12); }
  link(a, b, L, min) { const p = this.p, d = _a.subVectors(p[b], p[a]), l = d.length() || 1e-6; if (min && l >= L) return; const wa = 1 / MASS[a], wb = 1 / MASS[b], k = (l - L) / l / (wa + wb); p[a].addScaledVector(d, k * wa); p[b].addScaledVector(d, -k * wb); }
  seg(i, a, b) { const B = BONES[i]; a.copy(this.p[B.a]).lerp(this.p[B.b], B.u); b.copy(this.p[B.a]).lerp(this.p[B.b], B.w); }

  /* ---- vestuario ---- */
  build() {
    const S = this.spec, g = S.gear, C = this.cu, w = C.d.partes.map(q => q.n), G = C.un, tono = S.tint; C.piel({ sinManos: w.includes('guantes') }); C.ojos(C.d.ojo); vestirBoca(C); if (w.includes('barba') && g.head !== 'yelmo') C.pelo('barba', C.d.pelo); if (!w.includes('cofia') && !w.includes('almofar')) C.pelo('pelo', C.d.pelo);
    const col = new THREE.Color(tono), dk = col.clone().multiplyScalar(.8), falda = {
      vert:v=>v.replace('varying vec3 vR;', 'varying vec3 vR;attribute vec3 rp;attribute vec2 plisado;varying vec2 vPliegue;')
        .replace('vR=position;vRn=normal;', 'vR=rp;vRn=normal;vPliegue=plisado;'),
      frag:f=>f.replace('varying vec3 vR;', 'varying vec3 vR;varying vec2 vPliegue;')
        .replace('#include <color_fragment>',`#include <color_fragment>
        {
          float borde=vPliegue.y, ancho=clamp(fwidth(borde),.0006,.025);
          float costura=1.-smoothstep(.001,.0025+ancho,abs(borde-.015));
          float doblado=1.-smoothstep(.012,.016+ancho,borde);
          float pespunte=smoothstep(.42,.68,sin(535.*vU.x))*(1.-smoothstep(.002,.006,ancho));
          float pliegue=smoothstep(-.135,.62,vPliegue.x);
          // La humedad sube de forma irregular desde el bajo. La fibra
          // oscurece primero los surcos donde se acumula el agua.
          float alturaMojada=.042+.11*uMoja+.036*fb(vR*22.)+.028*(1.-pliegue);
          float mecha=(1.-smoothstep(alturaMojada-.05,alturaMojada+.025,borde))*uMoja;
          diffuseColor.rgb*=1.-.34*mecha;
          gRug=mix(gRug,.53,.65*mecha);
          float sucio=(1.-smoothstep(.012,.100,borde))*(.19+.55*fb(vR*18.));
          diffuseColor.rgb*=mix(.68,1.16,pliegue)-.14*doblado-.42*costura+.35*pespunte*costura;
          diffuseColor.rgb*=mix(vec3(1.),vec3(.49,.38,.28),sucio);
          #if defined(T_TELA) || defined(T_ACOLCHADO)
            // Cenefa tejida alrededor del ruedo, en metros de tela sin deformar.
            float alto=(borde-.038)/.013;
            float aa=min(1.,ancho/.013);
            float rombo=abs(abs(fract(vU.x*29.)-.5)*2.+abs(alto)-.9);
            float orla=1.-smoothstep(.06,.16+aa,abs(abs(alto)-1.18));
            float dibujo=1.-smoothstep(.06,.16+aa,rombo);
            float centro=1.-smoothstep(.09,.18+aa,length(vec2((fract(vU.x*29.)-.5)*2.,alto)));
            float hebra=max(centro,max(orla,dibujo))*(.78+.19*pespunte)*(1.-aa);
            gRug=mix(gRug,.415,hebra);
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.40,.222,.078),hebra*(1.-.63*sucio));
          #endif
        }`)
    };
    const mat = { camisa: { doble: true, t: 'lino', esc: 6, tono: 0xd8c8a4, tipo: 'tela', pliegue: 1 }, gambeson: { doble:true, t: 'lino', esc: 7, tono: tono, tipo: 'acolchado', pliegue: 1 }, malla: { tipo: 'malla', metal: .92, tono: 0xb4b8bc, env: 1.25 }, almofar: { tipo: 'malla', metal: .92, tono: 0xb4b8bc, env: 1.25 }, cofia: { doble:true, t: 'lino', esc: 5, tono: 0xae9b80, tipo: 'tela', pliegue:1, pliegue: 1 }, sobreveste: { t: 'lana', esc: 9, tono: tono, tipo: 'tela', pliegue: 1 }, calzas: { t: 'lana', esc: 9, tono: S.hose, tipo: 'tela', pliegue: 1 }, botas: { t: 'cuero', esc: 5, tono: 0x9a7a5e, tipo: 'cuero' }, guantes: { t: 'cuero', esc: 6, tono: 0xa98a68, tipo: 'cuero', pliegue: 1 }, coraza: { tipo: 'acero', metal: 1, tono: 0xc6cacd, env: 1.25 } };
    if (g.body === 'coraza') mat.gambeson.tono = tono; else if (g.body === 'malla') mat.gambeson.tono = 0x7d6f58;
    if(S.temper){
      mat.camisa.tono=tono
      mat.cofia.tono=0x8e806b
      mat.guantes.tono=0x805232
      mat.botas.tono=0x664b3b
    }
    if (S.name === 'La Condestable') { mat.coraza.tono = 0x8b9098; mat.almofar.tono = 0x8b9098; }
    const cruz = f => f.replace('#ifdef T_TELA', `{float fr=step(0.,vRn.z);float y=vR.y/${(C.d.alto / 1.75).toFixed(3)};float e=(n3(vR*90.)-.5)*.0012;float c=max(step(abs(vR.x+e),.021)*step(abs(y-1.23+e),.125),step(abs(y-1.265+e),.021)*step(abs(vR.x+e),.088));c=max(c,step(abs(abs(vR.x)-.088+e),.012)*step(abs(y-1.265),.034));diffuseColor.rgb=mix(diffuseColor.rgb,cT.rgb*gan*vec3(.80,.66,.40),c*fr);}\n#ifdef T_TELA`);
    // La divisa se cose al patrón en reposo, antes de deformar el jubón.
    // Un shader por tejido comparte programa entre los distintos adversarios.
    const banda=f=>f.replace('uniform float uT,uMoja;', 'uniform float uT,uMoja;uniform vec3 uDivisa;')
      .replace('#ifdef T_TELA',`
        float relieveOrla=0.;
        {
          vec3 punto=vR/uDivisa.z;
          float frente=smoothstep(.04,.095,punto.z)*(1.-smoothstep(.125,.19,abs(punto.x)));
          float desvio=(n3(vR*75.)-.5)*.003;
          float corte=punto.y-1.273+desvio+uDivisa.x*mix(punto.x,abs(punto.x),uDivisa.y);
          float a=abs(corte),aa=clamp(fwidth(corte),.0005,.02);
          float campo=(1.-smoothstep(.024,.025+aa,a))*frente;
          float pespunte=(1.-smoothstep(.001,.0021+aa,abs(a-.032)))*frente;
          float hilo=.72+.22*sin(720.*punto.x+41.*corte)*(1.-smoothstep(.002,.006,aa));
          vec3 oro=cT.rgb*gan*vec3(.84,.59,.229);
          diffuseColor.rgb=mix(diffuseColor.rgb,oro,campo*hilo+pespunte*.69);
          gRug=mix(gRug,.49+.14*hilo,campo);
          relieveOrla=(campo+pespunte*hilo)*.0016;
        }
        #ifdef T_TELA`)
      .replace('#ifdef PLIEGUE','normal=bmp(normal,relieveOrla);\n#ifdef PLIEGUE')
    for(const n of w)if(mat[n]&&n!=='coraza'){
      const frente=g.body==='malla'?'sobreveste':g.body
      const emblema=S.temper&&n===frente
      const divisa=emblema?{
        key:'divisa',frag:banda,un:{uDivisa:{value:new THREE.Vector3(
          S.stance[2]>0?.68:-.83, S.stance[1]>.06?1:0, C.d.alto/1.75)}}
      }:n==='sobreveste'?{key:'cruz',frag:cruz}:{}
      C.add(n,pbr({...mat[n],g:G,...divisa}))
    }
    if(C.parts.camisa)dobladillo(C)
    if(['camisa','gambeson'].includes(g.body))coserFrente(C,g.body)
    if(g.body==='gambeson')dobladillo(C,'gambeson')
    if(g.arms!=='guanteletes')C.punos(g.body==='camisa')
    // faldas simuladas
    const fl = (m, r, L, vu, y) => { const f = new Falda(pbr({ ...m, g: G, doble: true, key: 'falda', ...falda }), r * S.scale, L * S.scale, vu * S.scale); f.y0 = y * S.scale; C.g.add(f.mesh); return f; }; const e = C.J.iL.x * 1.0 / .114, ra = .178 * Math.max(.95, e); this.fs = [];
    if (g.body === 'camisa') this.fs.push(fl(mat.camisa, ra, .30, .075, .04)); if (g.body === 'gambeson') this.fs.push(fl(mat.gambeson, ra * 1.06, .40, .10, .03)); if (g.body === 'malla') this.fs.push(fl(mat.malla, ra * 1.08, .40, .08, .03), fl(mat.sobreveste, ra * 1.16, .50, .12, .05)); if (g.body === 'coraza') this.fs.push(fl(mat.gambeson, ra * 1.12, .505, .086, .039)); this.fa = this.fs[0];
    const R = (b, ...o) => { const q = new THREE.Group(); q.add(...o); q.traverse(m => { m.frustumCulled = false; }); return C.rigido(HI[b], q); }, st = M.steel, k = S.scale * Math.max(.96, e);
    // cinto
    const cn = ['sobreveste', 'malla', 'gambeson', 'camisa'].find(n => C.parts[n] && !(n === 'gambeson' && g.body === 'malla')), cg = C.parts[cn].geometry.attributes.position, cy0 = C.J.pel.y / S.scale + .055; let bx = 0, zf = 0, zb = 0; for (let i = 0; i < cg.count; i++) { const x = cg.getX(i), y = cg.getY(i), z = cg.getZ(i); if (Math.abs(y - cy0) > .022 || Math.abs(x) > .24) continue; bx = Math.max(bx, Math.abs(x)); zf = Math.max(zf, z); zb = Math.min(zb, z); }
    const cx = (bx + .003) * S.scale, cz = ((zf - zb) / 2 + .003) * S.scale, c0 = ((zf + zb) / 2) * S.scale - C.J.pel.z, sc = new THREE.Group(), hb = .034, cinta = [[1, -hb / 2], [1.022, -hb / 2 + .003], [1.022, hb / 2 - .003], [1, hb / 2]]; const belt = lathe(cinta, M.leather, 64); belt.scale.set(cx, S.scale, cz); belt.position.set(0, .055 * S.scale, c0); const bz = c0 + cz * 1.02; sc.add(belt); if (g.body !== 'coraza') { sc.add(box(.040, .044, .007, M.brass, .03, .055 * S.scale, bz + .002), box(.024, .026, .009, M.leather, .03, .055 * S.scale, bz + .003)); const tail = box(.026, .13, .004, M.leather, -.045, -.018, bz + .010); tail.rotation.set(-.10, 0, .07); sc.add(tail); const bag = ball(.046, M.leather, cx * .93, -.028, c0 + cz * .42, .75, 1.1, .7); sc.add(bag); } R('pelvis', sc);
    if (g.body === 'coraza') { const pm = pbr({ tipo: 'acero', metal: 1, tono: S.name === 'La Condestable' ? 0x858d98 : S.name==='La Vigía'?0xb59c7d:0xaeb2b7, env: 1.25, doble: true, oxido: .22, key: 'ac', g: null }); const [a, b] = this.peto(pm, S.scale, C); R('chest', a); R('pelvis', b); }
    if(g.head==='cofia'){
      if(C.parts.cofia)dobladillo(C,'cofia')
      const q=new THREE.Group(), m=pbr({t:'lino',esc:8,tono:0x927f66,tipo:'tela'})
      // Una sola pieza a los lados y bajo el mentón. El nudo tapa los extremos.
      // Holguras respecto al contorno medido de cada mandíbula, en reposo.
      const conBarba=S.cuerpo==='fray'
      const nudo=conBarba?V(.009,-.139,.094):V(.008,-.114,.053)
      const secciones=[]
      for(const s of [-1,1]){
        const c=new THREE.CatmullRomCurve3(conBarba?[
          V(s*.086,.008,.014),V(s*.088,-.043,.036),V(s*.077,-.082,.055),
          V(s*.061,-.107,.069),V(s*.035,-.127,.087),nudo,
          V(.011+s*.009,-.152,.092),V(.018+s*.013,-.17+s*.008,.087)
        ]:[
          V(s*.079,.008,.010),V(s*.076,-.043,.018),V(s*.052,-.086,.037),
          V(s*.027,-.105,.047),nudo,V(.011+s*.009,-.136,.057),V(.014+s*.013,-.153+s*.007,.059)
        ])
        secciones.push(new THREE.TubeGeometry(c,32,.00375,8))
      }
      secciones.push(new THREE.SphereGeometry(.009,14,10).scale(1,.85,.91).translate(...nudo.toArray()))
      q.add(mesh(THREE.mergeGeometries(secciones),m))
      q.scale.setScalar(S.scale);R('head',q)
    }
    if (g.head === 'capelina') R('head', this.casco('capelina', S.scale)); if (g.head === 'yelmo') R('head', this.casco('yelmo', S.scale, S.skill > .9));
    const rim = (r, y, m = st) => { const t = mesh(new THREE.TorusGeometry(r, .0032, 6, 30), m, 0, y, 0); t.rotation.x = Math.PI / 2; return t; };
    for (const s of ['L', 'R']) {
      const sg = s === 'L' ? 1 : -1; if (g.body === 'coraza') { const h = new THREE.Group(); for (let i = 0; i < 4; i++) { const p = lathe([[0, .098 - i * .006], [.045, .088 - i * .006], [.078 + i * .003, .055 - i * .012], [.090 + i * .002, .012 - i * .014], [.093 + i * .001, -.022 - i * .012]], st, 26); p.scale.set(1, 1, 1.05); p.position.set(sg * .012, .028 - i * .030 + .02, 0); p.rotation.z = -sg * .18; p.material=M.steel2;h.add(p)
        const r=.093+i*.001, y=-.022-i*.012
        const aro=mesh(new THREE.TorusGeometry(r,.0025,6,36),i===3?M.brass:M.dark)
        aro.rotation.x=Math.PI/2;aro.position.y=y;p.add(aro)
        for(const t of [-.7,0,.7])p.add(tachuela(.004,M.brass,Math.sin(t)*r,y+.009,Math.cos(t)*r))
      } h.rotation.z = Math.PI; h.position.y = .035; R('ua' + s, h); }
      if (g.arms === 'guanteletes') this.manopla(s,R)
      if (g.legs === 'grebas') { const L = C.J['k' + s].distanceTo(C.J['f' + s]); R('sh' + s, lathe([[.070, L * .13], [.073, L * .3], [.060, L * .62], [.052, L * .86], [.060, L * .95]], M.steel2, 28), rim(.0705, L * .13), rim(.0605, L * .95), box(.006, L * .74, .010, st, 0, L * .52, .070)); R('sh' + s, ball(.076, M.steel2, 0, 0, .014, .95, .95, .95), ball(.06, M.steel2, sg * .06, 0, 0, .25, 1.05, 1.1)); }
    }
  }
  peto(m, S, C) { // peto con quilla, espaldar y escarcelas
    const a = new THREE.Group(), b = new THREE.Group(), cy = C.rest[1].y / S, py = C.rest[0].y / S, prof = [[-.005, .108, .096, .128], [-.03, .130, .118, .142], [-.07, .158, .140, .150], [-.13, .178, .156, .150], [-.19, .181, .162, .143], [-.25, .171, .152, .132], [-.31, .157, .134, .122], [-.345, .156, .132, .121]];
    // se abre hasta contener el gambesón de este cuerpo: la chapa nunca queda por debajo de la tela
    const ga = C.parts.gambeson && C.parts.gambeson.geometry.attributes, cz0 = C.rest[1].z / S; if (ga) { const T_ = [HI.chest, HI.pelvis, HI.spine].filter(i => i !== undefined), k_ = prof.map(() => 1); for (let i = 0; i < ga.position.count; i++) { let t = 0; for (let j = 0; j < 4; j++) if (T_.includes(ga.skinIndex.getComponent(i, j))) t += ga.skinWeight.getComponent(i, j); if (t < .82) continue; const x = ga.position.getX(i), y = ga.position.getY(i) - cy - .028, z = ga.position.getZ(i) - cz0 - .006; if (y > .0 || y < -.38 || Math.abs(x) > .21) continue; for (let r = 0; r < prof.length; r++) if (Math.abs(prof[r][0] - y) < .035) { const [, w, f, d] = prof[r], q = Math.hypot(x / (w * 1.03), z / (z > 0 ? f : d)) + .045; if (q > k_[r]) k_[r] = q; } } for (let r = 0; r < prof.length; r++) { const q = Math.min(1.38, k_[r]) * (this.spec.cuerpo==='_av' && r>=4 ? 1.09 : 1); for (const c of [1, 2, 3]) prof[r][c] *= q; } this.ajuste = k_; }
    const N = 112, P_ = [], I_ = [], K = 38, at = y => { for (let i = 0; i < prof.length - 1; i++) { const p = prof[i], q = prof[i + 1]; if (y <= p[0] && y >= q[0]) { const u = smooth((p[0] - y) / (p[0] - q[0])); return [1, 2, 3].map(k => lerp(p[k], q[k], u)); } } return prof[prof.length - 1].slice(1); };
    // La misma superficie define la chapa, las nervaduras y los asientos de los remaches.
    const superficie=(t,u,delta=0)=>{
      const c=Math.cos(t),s=Math.sin(t), frente=Math.max(0,c)
      const sisa=Math.pow(Math.abs(s),c>0?6:8)*.115
      const escote=frente**3*.035*(1-Math.min(1,Math.abs(s)*1.6))
      const y=-.005-.34*u-(sisa+escote)*(1-u)
      const [w,f,d]=at(y), arco=Math.abs(s)*(1+u*.72)
      const arista=Math.exp(-((s/.112)**2))*.012*smooth(u*6)
      const canales=(.5+.5*Math.cos(arco*28.))**4
      const relieve=(.0068*canales+.003*Math.sin(arco*14.))*smooth((u-.09)/.16)*smooth((1-u)*7)
      const chapa=frente>0?f+arista+relieve*frente:d
      return V(s*(w*1.03+delta),y,c*(chapa+delta)+.006)
    }
    for(let j=0;j<=K;j++)for(let i=0;i<=N;i++){
      const p=superficie(i/N*Math.PI*2,j/K)
      P_.push(p.x,p.y,p.z)
      if(i<N&&j<K){
        const q=j*(N+1)+i
        I_.push(q,q+N+1,q+1,q+1,q+N+1,q+N+2)
      }
    }
    for(const [u,r,material] of [[0,.004,M.dark],[.037,.0023,M.brass],[.97,.003,M.brass]]){
      const puntos=Array.from({length:112},(_,i)=>superficie(i/112*Math.PI*2,u,.0024))
      a.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(puntos,true),112,r,6,true),material))
    }
    for(const s of [-1,1]){
      for(let i=0;i<7;i++){
        const t=s*(.105+i*.187), p=superficie(t,.081,.003)
        a.add(tachuela(.0061,M.dark,p.x,p.y,p.z))
        p.addScaledVector(_a.set(Math.sin(t),0,Math.cos(t)),.003)
        a.add(tachuela(.0047,M.brass,p.x,p.y,p.z))
      }
      const cordon=[]
      for(let i=0;i<=30;i++){
        const u=i/30
        cordon.push(superficie(s*(.047+.81*u**1.48),.82-.66*u,.0024))
      }
      a.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cordon),36,.00245,6),M.brass))
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P_, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P_.length / 3 * 2), 2)); g.setIndex(I_); g.computeVertexNormals(); const nn = g.attributes.normal; for (let j = 0; j <= K; j++) { const p = j * (N + 1), q = p + N; const v = V(nn.getX(p) + nn.getX(q), nn.getY(p) + nn.getY(q), nn.getZ(p) + nn.getZ(q)).normalize(); nn.setXYZ(p, v.x, v.y, v.z); nn.setXYZ(q, v.x, v.y, v.z); } a.add(mesh(g, m)); const bord = pts => { const c = new THREE.CatmullRomCurve3(pts, true); a.add(mesh(new THREE.TubeGeometry(c, 90, .0045, 6, true), m)); }; for (const j of [0, K]) bord(Array.from({ length: N/2 }, (_, i) => { const k = (j * (N + 1) + i * 2) * 3; return V(P_[k], P_[k + 1], P_[k + 2]); })); for (const s of [-1, 1]) { for (const y of [-.17, -.27]) { const [w] = at(y); a.add(box(.012, .024, .05, M.leather, s * w * 1.035, y, 0)); a.add(ball(.006, M.brass, s * (w * 1.02), y, .042)); } }
    // La gola baja sobre el escote y deja libre la rotación del yelmo.
    const gola=(t,u)=>{
      const s=Math.sin(t), c=Math.cos(t), k=superficie(t,.028,.006)
      const cuello=V(.101*s,.059,.107*c)
      const p=cuello.lerp(k,u)
      p.y+=.009*Math.sin(Math.PI*u)
      return p
    }
    const puntos=[],caras=[],n=80
    for(let i=0;i<n;i++){
      const t=i*2*Math.PI/n
      for(let j=0;j<=8;j++){
        const p=gola(t,j/8),k=i*9+j,l=(i+1)%n*9+j
        puntos.push(p.x,p.y,p.z)
        if(j<8)caras.push(k,k+1,l,l,k+1,l+1)
      }
    }
    const gorg=new THREE.BufferGeometry()
    gorg.setAttribute('position',new THREE.Float32BufferAttribute(puntos,3))
    gorg.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(puntos.length/3*2),2))
    gorg.setIndex(caras);gorg.computeVertexNormals()
    a.add(mesh(gorg,M.steel2))
    for(const [u,r,m] of [[0,.003,M.brass],[.40,.0025,M.dark],[.78,.0025,M.dark],[1,.003,M.brass]]){
      const p=Array.from({length:n},(_,i)=>gola(i*Math.PI*2/n,u))
      a.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p,true),n,r,7,true),m))
    }
    a.scale.setScalar(S);a.position.y=.028*S
    // Láminas articuladas. Deslizan y basculan al levantar el muslo.
    this.lamas=[]
    for(let i=0;i<4;i++){
      const r=lerp(Math.max(.174,prof[7][1]*1.01),Math.max(.19,C.J.iL.x*1.56)*1.32,i/3)
      const q=lathe([[r-.007,0],[r+.007,-.032],[r+.012,-.056],[r+.015,-.058],[r+.014,-.062],[r+.009,-.064]],m,64)
      q.scale.z=Math.max(.874,prof[7][2]/prof[7][1])
      const piezas=[q.geometry]
      for(let j=0;j<10;j++){
        const a=(j+.5)*Math.PI/5
        piezas.push(new THREE.SphereGeometry(.0047,8,6).translate(Math.sin(a)*(r+.010),-.045,Math.cos(a)*(r+.010)))
      }
      q.geometry=THREE.mergeGeometries(piezas)
      for(const g of piezas)g.dispose()
      q.position.set(0,.137-i*.049,.004);b.add(q);this.lamas.push(q)
    }
    b.scale.setScalar(S)
    return [a,b]
  }
  manopla(s, R) {
    const C=this.cu,J=C.J,L=J['e'+s].distanceTo(J['w'+s]),st=M.steel2
    const prenda=C.parts.gambeson
    if(prenda){
      // Un jubón ceñido debajo del acero. Ajustar el patrón original
      // en las coordenadas del codo, antes de animar el brazo.
      const {position:p,skinIndex:indices,skinWeight:pesos}=prenda.geometry.attributes
      const i=HI['fa'+s],u=HI['ua'+s],t=HI['tw'+s],f=C.R[i],b=C.R[u]
      const fi=f.clone().invert(),bi=b.clone().invert(),q=V()
      const larga=C.J['s'+s].distanceTo(C.J['e'+s])
      for(let j=0;j<p.count;j++){
        let af=0
        for(let a=0;a<4;a++){
          const n=indices.getComponent(j,a)
          if(n===u||n===i||n===t)af+=pesos.getComponent(j,a)
        }
        if(af<.23)continue
        q.fromBufferAttribute(p,j).multiplyScalar(C.S).applyMatrix4(fi)
        const ante=q.y>0
        if(!ante)q.fromBufferAttribute(p,j).multiplyScalar(C.S).applyMatrix4(bi)
        const h=ante?q.y/L:q.y/larga-1
        const hombro=C.parts.almofar&&this.spec.gear.body==='coraza'
        const limite=ante?lerp(.054,.038,smooth((h-.14)/.83)):lerp(.082,.055,smooth((h+.48)/.42))
        const peso=ante?1:Math.max(smooth((h+.51)/.37),hombro?.91*smooth((-h-.52)/.33):0)
        const radio=Math.hypot(q.x,q.z)
        if(radio<=limite||peso<=0)continue
        const a=lerp(1,(limite+.08*(radio-limite))/radio,smooth((af-.23)/.65)*peso)
        q.x*=a;q.z*=a
        q.applyMatrix4(ante?f:b).multiplyScalar(1/C.S)
        p.setXYZ(j,q.x,q.y,q.z)
      }
      p.needsUpdate=true
    }
    const shell=new THREE.Group(), sg=s==='L'?1:-1
    const band=(r,y,h,m)=>lathe([[r-.006,y-h],[r,y-h],[r+.001,y-h*.72],[r+.001,y+h*.72],[r,y+h],[r-.006,y+h]],m,36)
    // El brazal y el puño se solapan sobre el antebrazo incluso al girar la mano.
    shell.add(lathe([[.057,L*.10],[.069,L*.11],[.071,L*.18],[.070,L*.32],[.061,L*.59],[.054,L*.76],[.049,L*.97],[.038,L]],st,36),
      ball(.077,st,0,.004,-.004,1,.94,1.02),ball(.055,st,-sg*.046,0,0,.42,1,1.12),
      band(.072,L*.18,.006,M.dark),band(.064,L*.55,.008,M.leather),
      lathe([[.048,L*.73],[.068,L*.71],[.067,L*.74],[.061,L*.79],[.053,L*.95],[.052,L],[.041,L*1.06],[.027,L*1.08]],st,36),
      band(.068,L*.73,.003,M.brass),band(.054,L*.95,.004,M.dark))
    for(let i=0;i<8;i++) for(const [r,y] of [[.065,.77],[.071,.23]]){
      const a=(i+.5)*Math.PI/4
      shell.add(mesh(new THREE.SphereGeometry(.0035,8,6),M.brass,Math.sin(a)*r,L*y,Math.cos(a)*r))
    }
    R('fa'+s,shell)
    const B=C.R[HI['ha'+s]].clone().invert(),wr=J['w'+s].clone().applyMatrix4(B)
    const n=J['gn'+s].clone().negate().transformDirection(B),g=new THREE.Group()
    const rot=base(new THREE.Matrix4(),V(),wr.clone().negate(),n)
    for(let i=0;i<5;i++){
      const q=ball(.046-i*.001,st,0,0,0,1,.51,.29)
      q.position.copy(wr).multiplyScalar(1-i*.211).addScaledVector(n,.022+i*.0034)
      q.quaternion.setFromRotationMatrix(rot);g.add(q)
    }
    const liner=ball(.044,M.leather,0,0,0,1,.98,1);liner.position.copy(wr);g.add(liner)
    R('ha'+s,g)
  }
  casco(t, S, pluma) {
    const g = new THREE.Group(), st = M.steel2, rv = (x, y, z) => ball(.0045, M.brass, x, y, z, 1, 1, .7); g.scale.setScalar(S);
    if (t === 'capelina') { const c = lathe([[0, .158], [.02, .157], [.055, .148], [.088, .122], [.106, .085], [.112, .055], [.113, .048]], st, 40), br = lathe([[.113, .050], [.128, .046], [.165, .024], [.198, -.004], [.201, -.008], [.197, -.009], [.163, .016], [.126, .037], [.110, .041]], st, 48), rg = mesh(new THREE.TorusGeometry(.2, .0032, 6, 52), st, 0, -.007, 0); rg.rotation.x = Math.PI / 2; const cr = box(.006, .012, .20, st, 0, .150, 0); const cg = new THREE.Group(); cg.add(c, br, rg); cg.scale.z = 1.14; g.add(cg); const ridge = mesh(new THREE.TorusGeometry(.128, .005, 6, 30, Math.PI), st, 0, .028, -.004); ridge.rotation.y = Math.PI / 2; ridge.scale.set(1, .98, 1); g.add(ridge); for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; g.add(rv(Math.sin(a) * .1135, .062, Math.cos(a) * .1135 * 1.14)); } g.position.set(0, .022, -.012); g.rotation.x = -.05; for (const s of [-1, 1]) { const b = box(.004, .15, .018, M.leather, s * .083, -.045, .012); b.rotation.z = s * .10; g.add(b); } }
    else { const f = (p, m = st) => { const q = lathe(p, m, 48); q.scale.set(.92, 1, 1.13); return q; }; g.add(f([[0, .152], [.040, .150], [.085, .140], [.108, .118], [.116, .085], [.120, .016]]), f([[.1215, .003], [.124, -.04], [.123, -.10], [.114, -.165], [.108, -.185], [.105, -.185], [.115, -.10], [.114, .0]])); const bk = f([[0, .06], [.095, .05], [.106, .01], [.106, -.03], [.09, -.07], [0, -.08]], M.black); g.add(bk); // la ranura es un corte real
      const wrap = lathe([[.1225, .020], [.1232, .0], [.1225, -.004]], st, 48); wrap.geometry = new THREE.LatheGeometry([[.1212, .020], [.1222, .001]].map(q => new THREE.Vector2(...q)), 40, 1.25, 6.283 - 2.5); wrap.scale.set(.92, 1, 1.13); g.add(wrap); const tira = (p, a) => { const q = new THREE.Mesh(new THREE.LatheGeometry(p.map(v => new THREE.Vector2(v[0] + .0022, v[1])), 6, -a, a * 2), M.brass); q.material.side = THREE.DoubleSide; q.castShadow = true; q.scale.set(.92, 1, 1.13); g.add(q); }; tira([[.040, .150], [.085, .140], [.108, .118], [.116, .085], [.120, .016]], .075); tira([[.1215, .003], [.124, -.04], [.123, -.10], [.114, -.165], [.108, -.183]], .075);
      // Visera con labios rebatidos sobre el mismo perfil elíptico que el casco.
      const arc=(rad,y,thick,mat,extent=Math.PI)=>{
        const pts=Array.from({length:65},(_,i)=>{
          const an=(i/32-1)*extent
          return V(Math.sin(an)*rad*.92,y,Math.cos(an)*rad*1.13)
        })
        g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),64,thick,8),mat))
      }
      arc(.121,.019,.0034,M.dark);arc(.122,.002,.0032,M.dark)
      arc(.116,.1,.0025,M.brass)
      arc(.115,.105,.0024,M.dark)
      arc(.112,-.173,.0026,M.dark)
      for(const s of [-1,1]){
        const q=new THREE.Group()
        q.position.set(s*.115,.009,.027);q.rotation.z=-s*Math.PI/2
        q.add(lathe([[.025,-.005],[.027,.002],[.024,.006],[0,.006]],M.dark,24),
          lathe([[.018,.006],[.018,.009],[.014,.011],[0,.013]],M.brass,22),
          box(.016,.002,.003,M.dark,0,.013,0))
        g.add(q)
      }
      arc(.109,-.181,.003,M.brass)
      arc(.122,.023,.002,M.brass,1.26);arc(.123,-.002,.002,M.brass,1.26)
      g.add(f([[.104,-.002],[.104,.018]],M.black))
      tira([[.120,.024],[.122,.012],[.123,-.006]],.043)

      for (const s of [-1, 1]) for (let i = 0; i < 12; i++) { const a = s * (.18 + (i % 4) * .13), y = -.055 - (i / 4 | 0) * .026, r = .1245
        const h=mesh(new THREE.TorusGeometry(.00445,.00105,5,12),M.dark,Math.sin(a)*r*.92,y,Math.cos(a)*r*1.13)
        h.rotation.y=a
        g.add(h,tachuela(.0041,M.black,h.position.x,y,h.position.z,1,1,.62)); } for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283; g.add(rv(Math.sin(a) * .119 * .92, .100, Math.cos(a) * .119 * 1.13)); g.add(rv(Math.sin(a) * .114 * .92, -.168, Math.cos(a) * .114 * 1.13)); } g.scale.z *= 1.12; g.position.set(0, .004, -.004);
      // Dar una arista a la visera. Se deforma todo el conjunto en
      // coordenadas del casco para mantener los respiraderos en la chapa.
      g.updateMatrixWorld(true)
      const inv=g.matrixWorld.clone().invert(),p=V()
      g.traverse(o=>{
        if(!o.isMesh)return
        const m=inv.clone().multiply(o.matrixWorld),back=m.clone().invert()
        const pos=o.geometry.attributes.position
        for(let i=0;i<pos.count;i++){
          p.fromBufferAttribute(pos,i).applyMatrix4(m)
          if(p.z<.02)continue
          const frente=smooth((p.z-.02)/.09)
          const eje=Math.max(0,1-Math.abs(p.x)/.113)
          p.z+=frente*(.010+.024*smooth((.038-p.y)/.116))*eje**2*smooth((.149-p.y)/.08)
          p.y-=.014*frente*eje*smooth((-.10-p.y)/.08)
          p.applyMatrix4(back)
          pos.setXYZ(i,p.x,p.y,p.z)
        }
        o.geometry.computeVertexNormals()
      })
      if (pluma) { // penacho de crines
        const n = 90, sg = 9, P_ = [], N_ = [], I_ = [], U_ = []; for (let i = 0; i < n; i++) { const a = rand(-1, 1), w = rand(.0025, .006), L = rand(.235, .376), q0 = P_.length / 3; for (let k = 0; k <= sg; k++) { const u = k / sg, x = a * (.011 + u * .093) + Math.sin(u * 5 + i) * .004, y = .150 + L * (u * (.87-.16*a*a) - u * u * (.95+.08*Math.sin(i*17))), z = -.012 - L * u * u * .92 - u * .02; const ww = w * (1 - u * .75); P_.push(x - ww, y, z, x + ww, y, z); N_.push(a*.58, u*1.8, .85-u*1.9, a*.58, u*1.8, .85-u*1.9); U_.push(0, u, 1, u); if (k < sg) { const o = q0 + k * 2; I_.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); } } }
        const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P_, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(N_, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(U_, 2)); q.setIndex(I_); const f = mesh(q, pbr({ tono: 0x791c1a, rug: .52, doble: true, key: 'crin', frag: h => h.replace('float moj=', 'diffuseColor.rgb*=.45+.9*n3(vec3(vR.x*500.,vR.y*12.,vR.z*12.));float moj=') }), 0, 0, 0); g.add(f, lathe([[0, .185], [.010, .18], [.013, .160], [.022, .150]], M.brass, 16)); this.plumas = [f]; } }
    return g;
  }
  draw(dt) {
    const p = this.p, C = this.cu, v = C.vivo; _x.subVectors(p[4], p[7]).normalize(); _y.subVectors(p[2], p[0]).normalize(); v.fwd.crossVectors(_x, _y).normalize(); v.head.copy(v.fwd); const T = this.mira || camera.position; if (this.tone > .5) { _z.subVectors(T, p[3]).normalize(); if (_z.dot(v.fwd) > -.1) v.head.lerp(_z, .75).normalize(); if (this.miedo > .3) v.head.y -= .05; if(!this.isAvatar){v.head.y-=.088*(1-this.dolor*.25);v.head.normalize()} } else v.head.y -= .1;
    this.blade.dir(_d); const el = V(); v.dR.copy(this.armed ? _d : el.subVectors(p[9], p[8]).cross(v.fwd).multiplyScalar(1).normalize().addScaledVector(UP, .8)); if (this.dosManos()) v.dL.copy(_d); else v.dL.subVectors(p[6], p[5]).normalize().cross(_x).multiplyScalar(-1).addScaledVector(UP, .35).normalize(); if (this.dosManos()) { }
    v.plano = this.tone > .4 && this.st !== 'rendido' ? 1 : 0
    const yf = (k, o) => {
      const f=this.feet[k], y=f.y+(k==='L'?.12:-.5)
      o.set(Math.sin(y),0,Math.cos(y))
      const luz=Math.max(0,p[k==='L'?12:15].y-this.J.fL.y)
      const giro=Math.sin(f.t*Math.PI)*(.32-.50*smooth((f.t-.30)/.56))
      v['pi'+k]=clamp(giro,-luz/.11,luz/.21)
    }
    yf('L', v.foL); yf('R', v.foR)
    const offset = this.isAvatar ? 2 : 0
    for (const [i, k] of [[0,'L'],[1,'R']]) {
      const yaw = this.feet[k].y + (i ? -.5 : .12)
      Mundo.apoyo(offset+i, p[12+3*i], yaw, this.J.fL.y)
    }
    if (!this.isAvatar) { Mundo.contacto(2, p[0], .30, .14); Mundo.contacto(3, p[1], .30, .14); Mundo.contacto(4, p[3], .16, .1); Mundo.contacto(5, p[11], .14, .1); Mundo.contacto(6, p[14], .14, .1); }
    C.pose(p)
    // Cambios breves de fijación entre los ojos y el arma durante la guardia.
    // En la repetición se conserva el blanco registrado del adversario.
    const vista=this._vista||(this._vista=V())
    vista.copy(T)
    if(!this.mira&&this.st==='guardia'&&Game.pl&&Game.st==='fight'){
      const ciclo=(this.t*.59)%1
      const abajo=smooth((ciclo-.60)/.07)*(1-smooth((ciclo-.79)/.09))
      vista.lerp(Game.pl.blade.h,.37*abajo)
      vista.y-=.038
    }
    C.mirar(vista); C.mover(); const m=C.mo, dead=this.st==='muerto'
    if(Game.st!=='repe'){
      this.blink-=dt
      if(this.blink<0)this.blink=rand(1.6,5)
      // El párpado baja más rápido de lo que tarda en abrirse.
      const phase=.19-this.blink, bl=smooth(phase/.064)*(1-smooth((phase-.079)/.111))
      const tension=.104+.092*(this.tired||0)+.090*(this.st==='arma')+.022*Math.sin(this.t*2.7)
      m.ojos=dead?.68:Math.max(bl,tension,this.dolor*.55)
      m.furia = damp(m.furia, dead ? 0 : ['arma', 'golpe'].includes(this.st) ? 1 : this.st === 'para' ? .6 : .32 * (1 - (this.miedo || 0)), 9, dt); m.dolor = damp(m.dolor, dead ? .2 : clamp(this.dolor + (this.miedo || 0) * .5, 0, 1), 10, dt); m.boca = damp(m.boca, clamp(this.boca * .5 + (this.tired || 0) * (.22 + .16 * Math.sin(this.t * 5.4)) + (dead ? .45 : 0), 0, 1), 14, dt); } C.cara(); C.up.uSudor.value = damp(C.up.uSudor.value, .1 + (this.tired || 0) * .9, .6, dt); C.up.uRubor.value = damp(C.up.uRubor.value, .25 + (this.tired || 0) * .8, .8, dt);
    this.fs.forEach((f, i) => f.update(dt, C.B[0], p, this.spec.scale, i ? this.fs[0] : null)); if(this.lamas){
      const inv=this._invCinto||(this._invCinto=new THREE.Matrix4())
      inv.copy(C.B[0]).invert()
      const iz=smooth((_a.copy(p[11]).applyMatrix4(inv).z-.057)/.32)
      const de=smooth((_a.copy(p[14]).applyMatrix4(inv).z-.057)/.32)
      for(let i=1;i<4;i++){
        const l=this.lamas[i],u=i/3,h=u*Math.max(iz,de)
        l.rotation.x=-.214*h;l.rotation.z=.099*u*(iz-de)
        l.position.z=.006+.027*h
        l.position.y=.137-i*.049+.009*h
      }
    }
    if (this.plumas) this.plumas.forEach(f => { f.rotation.set(Math.sin(Mundo.t * 2.3) * .03, 0, Math.sin(Mundo.t * 3.1) * .05); });
    if (!this.isAvatar && Game.st !== 'repe') this.blade.orient(dt, v.fwd); this.blade.draw(); if (this.loose) this.loose.draw(); if (Mundo.am.vaho && !dead && Math.sin(this.t * (1.9 + (this.tired || 0) * 3.4)) > .93) FX.vaho(p[3], v.head);
  }
  scar(i, pt, dir, kind, pw, normal) {
    if (!Opc.sangre) return
    const b=BONES[i].h,inv=this.cu.B[b].clone().invert(),punta=kind==='punta'
    this.cu.herida(b,pt,punta?V(1,0,0):dir,
      punta?clamp(.024+pw*.0005,.024,.048):clamp(.023+pw*.00082,.023,.064),punta)
    this.wound={b,p:pt.clone().applyMatrix4(inv),n:normal.clone().transformDirection(inv),
      pulsos:pw>33?3:pw>19?2:0,siguiente:Grab.now+.285}
  }
}
const prevP = Array.from({ length: 17 }, () => V());
const M = { init() {
  this.puno=pbr({t:'cuero',esc:3,tono:0x704c34,tipo:'cuero',forja:true})
  this.aceroForjado=pbr({tipo:'acero',metal:1,tono:0xbfc4c8,env:1.25,doble:true,forja:true})
  this.steel = pbr({ tipo: 'acero', metal: 1, tono: 0xc9cdd0, env: 1.25, key: 'ac' }); this.steel2 = pbr({ tipo: 'acero', metal: 1, tono: 0xbfc4c8, env: 1.25, doble: true, key: 'ac' }); this.dark = pbr({ tipo: 'acero', metal: 1, tono: 0x6b6f72, key: 'ac' }); this.brass = pbr({ tipo: 'acero', metal: 1, tono: 0xb98f43, key: 'ac' }); this.leather = pbr({ t: 'cuero', esc: 3, tono: 0x6e4d36, tipo: 'cuero' }); this.wood = pbr({ t: 'tabla', esc: [1, 2], tono: 0xb59c80 }); this.black = pbr({ tono: 0x0a0908, rug: .95, key: 'n' }); this.blood = new THREE.MeshStandardMaterial({ color: 0x3a0404, roughness: .18 }); } };
