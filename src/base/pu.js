"use strict";
(() => {
  var Ge = { LH: 1, RH: 2, LB: 4, RB: 8, Left: 16, Right: 32, Duck: 64, Guard: 128, Special: 256, Feint: 16384 }, $r = [42, 33, 25], ui = [{ id: 0, name: ["Recto", "Straight"], side: -1, dodge: Ge.Right, high: true, power: 13, warn: 48, recover: 36 }, { id: 1, name: ["Cruzado", "Cross"], side: 1, dodge: Ge.Left, high: false, power: 16, warn: 55, recover: 41 }, { id: 2, name: ["Barrido", "Sweep"], side: 1, dodge: Ge.
  Duck, high: true, power: 19, warn: 61, recover: 47 }, { id: 3, name: ["Aguja", "Needle"], side: -1, dodge: Ge.Right, high: false, power: 11, warn: 41, recover: 30 }, { id: 4, name: ["Martillo", "Hammer"], side: 1, dodge: Ge.Left, high: true, power: 21, warn: 59, recover: 43 }, { id: 5, name: ["Péndulo", "Pendulum"], side: -1, dodge: Ge.Duck, high: true, power: 17, warn: 50, recover: 34 }];
  // The number denotes lead/rear hand. Tapes store the resolved physical
  // hand so changing stance never mirrors an existing recording.
  function puPunch(number,body=false,southpaw=story.options.southpaw){
    const n=number===0?10:number
    if(!Number.isInteger(n)||n<1||n>10)return 0
    const technique=[0,512,1024,4096,8192][(n-1)>>1]
    const right=((n-1)&1)^Number(!!southpaw)
    const low=n>=9||n<=6&&body
    return technique|((low?Ge.LB:Ge.LH)<<right)
  }
  function At(i, e, t, n, s, r, a, o = 0, c = false) {
    return { name: i, city: e, style: t, hp: n, pace: s, force: r, chains: a, bluff: o, boss: c, arsenal: [...new Set(a.flat())].sort() };
  }
  var qt = [At("Rocco", "Buenos Aires", ["Ritmo parejo", "Steady pace"], 78, 0, 0, [[0], [1], [2], [0, 1]]), At("Nael", "Dakar", ["Doble tempo", "Double time"], 82, 1, 1, [[1], [0, 0], [2], [2, 1]], 0.16), At("Silvo", "Lisboa", ["Paso corto", "Short step"], 85, 2, 0, [[3], [2], [1, 3], [3, 1, 3]], 0.1), At("Dante", "Nápoles", ["Amague largo", "Long feint"], 86, 3, 1, [[1, 0], [0], [4], [4, 1, 0]],
  0.35), At("Teo", "Montevideo", ["Corte seco", "Clean cut"], 92, 4, 1, [[5], [0, 2], [1, 0], [5, 0, 1]], 0.19), At("Atlas", "Estambul", ["Contratiempo", "Offbeat"], 100, 5, 2, [[3, 4], [2, 0], [4], [0, 3, 2], [4, 3, 5]], 0.26, true), At("Ivo", "Zagreb", ["Zurdo", "Southpaw"], 96, 6, 2, [[0, 3], [3, 5], [1], [5, 3, 1]], 0.21), At("Bruno", "Córdoba", ["Peso pesado", "Heavy hands"], 102, 6, 4, [[4],
  [2, 4], [0, 1], [4, 2, 4]], 0.12), At("Kael", "Dublín", ["Redoble", "Drumroll"], 96, 8, 2, [[3, 3], [5, 5], [1, 1], [3, 3, 1, 5]], 0.2), At("Nilo", "Manaos", ["Marea", "Tidal surge"], 105, 8, 3, [[1, 5], [3, 4], [2], [1, 5, 3], [3, 5, 1, 2]], 0.27), At("Tito", "San Juan", ["Triple giro", "Triple spin"], 109, 9, 3, [[0, 5], [5, 1], [4, 3], [5, 1, 3], [3, 4, 2]], 0.26), At("Volta", "Milán", ["Al\
ta tensión", "High voltage"], 118, 10, 4, [[3, 0], [1, 4], [2, 5], [3, 1, 5], [5, 3, 4, 3]], 0.29, true), At("Omar", "El Cairo", ["Espejismo", "Mirage"], 113, 10, 3, [[2, 0], [1, 5], [3, 2], [4, 0, 1], [3, 4, 3, 5]], 0.46), At("Arno", "Lyon", ["Repique", "Reprise"], 118, 11, 4, [[0, 4], [4, 0], [5, 3], [5, 3, 5], [1, 3, 1, 2]], 0.27), At("Damián", "Bogotá", ["Huracán", "Hurricane"], 120, 12, 5,
  [[2, 5], [4, 2], [3, 0], [0, 5, 1], [2, 3, 4, 5]], 0.32), At("Kenzo", "Osaka", ["Relámpago", "Lightning"], 113, 15, 4, [[3, 1], [1, 3], [5, 3], [3, 0, 4], [3, 5, 3, 1]], 0.22), At("Dario", "Split", ["Metrónomo", "Metronome"], 125, 14, 4, [[0, 1], [3, 4], [2, 5], [4, 2, 0], [5, 1, 3, 2]], 0.33), At("Titán", "Berlín", ["Ritmo roto", "Broken rhythm"], 138, 15, 5, [[4, 5], [3, 2], [1, 0], [0, 1,
  3], [2, 3, 4, 3], [5, 4, 0, 3, 1]], 0.38, true)];
  var dl = (i, e, t) => Math.min(t, Math.max(e, i));
  function hh(i) {
    return { hp: i, maxHp: i, stamina: 100, points: 0, drops: 0, roundDrops: 0, action: "idle", t: 0, duration: 0, side: 0, high: true, special: false };
  }
  function bt(i, e, t = 0) {
    i.action = e, i.t = 0, i.duration = t, e === "idle" && (i.side = 0, i.special = false);
  }
  var Yr = class {
    opts;
    frame = 0;
    round = 1;
    left;
    state = "intro";
    timer = 0;
    player = hh(100);
    enemy;
    move = ui[0];
    events = [];
    stars = 0;
    open = 0;
    down = "player";
    count = 0;
    rise = 0;
    winner = null;
    reason = null;
    stats = { thrown: 0, landed: 0, received: 0, dodges: 0, blocks: 0, counters: 0, specials: 0 };
    history = [];
    rng;
    previous = 0;
    queue = [];
    foe;
    training;
    constructor(e) {
      if (this.opts = { seed: 1, difficulty: 1, rounds: 3, seconds: 60, mode: "arcade", fixedMove: e.mode === "tutorial" ? 0 : -1, holdRise: true, ...e }, this.opts.difficulty = dl(Math.floor(this.opts.difficulty), 0, 2), this.opts.rounds = this.opts.mode === "trial" ? 1 : dl(Math.floor(this.opts.rounds), 1, 3), this.opts.seconds = dl(Math.round(this.opts.seconds), 1, 360), this.rng = this.opts.seed >>>
      0, this.training = ["practice", "tutorial"].includes(this.opts.mode), this.left = this.opts.seconds * 60, this.foe = qt[e.rival], !this.foe) throw new Error("Invalid rival");
      if(e.duel===1&&e.cima===1)this.foe=JuegosTV.Duel.titleRival(this.opts,this.foe)
      this.enemy = hh(this.foe.hp);
      if(e.duel===1)this.duel=new JuegosTV.Duel(this)
      if(e.mode==="bag"||e.mode==="bagDrill"||e.mode==="bagDummy"){
        this.training=true
        this.state="fight"
        this.bag=e.exercise?new JuegosTV.GymCircuit(e.exercise,e.bagMass,e.southpaw,e.simple):new JuegosTV.HeavyBag(e.mode==="bagDrill",e.bagMass,e.mode==="bagDummy")
        this.left=this.bag.drill?this.bag.limit:0
      }
    }
    rand() {
      return this.rng = Math.imul(1664525, this.rng) + 1013904223 >>> 0, this.rng / 4294967296;
    }
    emit(e, t, n = 0, impact) {
      // Un cruce puede generar dos contactos en el mismo cuadro. Conservar el
      // impacto propio de cada sonido en lugar de releer el último del cuadro.
      const blow=!this.duel?null:e==="hurt"||e==="block"?this.duel.homeHit:
        e==="counter"||e==="land"||e==="parry"?this.duel.last:null
      const event={kind:e,who:t,value:n,frame:this.frame,impact}
      if(blow)event.blow=blow
      if(e==="hurt"&&blow?.pov&&this.player.hp>0)event.pov=blow.pov
      if(t==="player"&&(e==="counter"||e==="land")&&this.player.special)event.special=true
      this.events.push(event)
    }
    ready(e) {
      const brace=this.duel?.exchange?.brace
      if(brace&&brace.until>this.frame){
        bt(this.enemy,"idle",brace.until-this.frame+6)
        this.enemy.high=true
        this.open=0
        return
      }
      bt(this.enemy, "idle", e), this.enemy.high = this.duel?.adaptive?this.duel.guard(this):this.rand() < 0.58, this.open = 0;
    }
    resume() {
      const recovering=this.duel&&this.opts.cuentaPropia===1&&this.state==="count"
      this.duel?.reset(this)
      if(this.duel)this.duel.knockStance=this.duel.knockGiver=null
      this.state = "fight", this.timer = 0, this.queue = [], bt(this.player, "idle"), this.ready(45), this.emit("bell", "player", this.round);
      if(recovering)this.duel.foe(this,null)
    }
    end(e, t) {
      this.state = "end", this.winner = e, this.reason = t, this.timer = 0, this.emit("end", e === "enemy" ? "enemy" : "player");
    }
    finishRound() {
      let { player: e, enemy: t } = this;
      if (this.training) {
        this.left = this.opts.seconds * 60, this.round++, this.resume();
        return;
      }
      if (this.opts.mode === "trial") {
        this.end("enemy", "TIME");
        return;
      }
      if (this.round === this.opts.rounds) {
        this.end(e.points === t.points ? "draw" : e.points > t.points ? "player" : "enemy", "PTS");
        return;
      }
      this.state = "break", this.timer = 0, this.open = 0, bt(e, "idle"), bt(t, "idle"), this.emit("break", "player", this.round);
    }
    fall(e) {
      if(this.duel){
        this.duel.knockStance=this.ring?.player||null
        this.duel.knockGiver={...this[e==="player"?"enemy":"player"]}
        this.duel.riseVisual=0
        this.duel.tapAt=-66
        this.duel.tapRate=1/66
      }
      let t = this[e], n = this[e === "player" ? "enemy" : "player"];
      if (t.hp = 0, t.drops++, t.roundDrops++, n.points += 10, this.open = 0, this.down = e, this.count = 0, this.rise = 0, this.emit("down", e, t.drops), this.training) {
        t.hp = t.maxHp, t.stamina = 100, this.emit("rise", e), this.resume();
        return;
      }
      if (bt(t, "down", 300), bt(n, "idle"), this.timer = 0, t.roundDrops >= 3) {
        this.end(e === "player" ? "enemy" : "player", "TKO");
        return;
      }
      this.state = "count";
    }
    counting(e, t) {
      let n = this[this.down];
      if (n.t++, this.down === "player" ? (this.opts.holdRise ? e !== 0 : t !== 0) && (this.rise = Math.min(1, this.rise + (this.opts.holdRise ? 1 / 96 : 1 / 10))) : n.drops < 2 + (this.foe.boss ? 1 : 0) && (this.rise = Math.min(1, this.timer / (120 + 30 * n.drops))), this.timer % 30 === 0 && (this.count++, this.emit("count", this.down, this.count), this.count === 10)) {
        this.end(this.down === "player" ? "enemy" : "player", "KO");
        return;
      }
      // A manual tap advances the referee's bar immediately. Spread only
      // its visible motion over simulation ticks, including on replay.
      if(this.duel&&this.down==="player"&&!this.opts.holdRise){
        const visual=this.duel
        if(t){
          // A slower sequence leaves more time for the load transfer.
          // Keep the guard nearly home before a tenth tap can ring the bell.
          const gap=this.timer-visual.tapAt
          visual.tapRate=1/Math.min(66,Math.max(19,gap*9.5))
          if(this.rise>.89)visual.tapRate=Math.max(visual.tapRate,(.88-visual.riseVisual)*.5)
          visual.tapAt=this.timer
        }
        visual.riseVisual=Math.min(this.rise,visual.riseVisual+visual.tapRate)
      }
      (this.timer % 30 === 0 || this.count === 9) && this.count >= 3 && this.rise >= 0.9999 && (n.hp = Math.ceil(n.maxHp * (n.drops === 1 ? 0.54 : 0.35)), n.stamina = 100, this.emit("rise", this.down), this.resume(), this.left || this.finishRound());
    }
    plan() {
      if(this.duel?.clinch?.drill){this.ready(60);return}
      let { foe: e, opts: t, enemy: n } = this, s = n.hp <= n.maxHp * 0.5 || this.round > 1, r = this.training && ui[t.fixedMove];
      if (r) this.queue = [r.id];
      else if (!this.queue.length) {
        const maxChain=this.duel?.title?(t.rival===14?4:3):2
        let a = e.chains.filter((c) => s || c.length <= maxChain), o = this.duel?.adaptive?this.duel.choose(this,a,ui):this.rand() < 0.52 && s ? e.chains[e.chains.length - 1] : a[Math.floor(this.rand() * a.length)];
        this.queue = [...o];
      }
      this.move = ui[this.queue.shift()], n.side = this.move.side, n.high = this.move.high, !r && this.rand() < e.bluff * (s ? 1 : 0.7) ? (n.side = -n.side, bt(n, "feint", 19), this.emit("feint", "enemy", this.move.id)) : this.warning();
    }
    warning() {
      let { enemy: e, move: t, foe: n, opts: s } = this;
      e.side = t.side, e.high = t.high;
      let r = Math.max($r[s.difficulty], t.warn + [13, 0, -7][s.difficulty] - n.pace - (e.hp <= e.maxHp / 2 ? 3 : 0));
      if(s.rhythm&&s.rival<3&&s.difficulty<2)r+=Math.max(0,14-4*s.rival-3*this.stats.dodges)
      if(this.duel?.adaptive)r+=Math.round((100-e.stamina)*.09+this.rand()*5)-2
      if(this.duel?.title)r=this.duel.wind(this,$r[s.difficulty],r)
      bt(e, "wind", r), this.emit("warn", "enemy", t.id);
    }
    charge() {
      this.stars < 3 && (this.stars++, this.emit("star", "player", this.stars));
    }
    incoming(contact=null) {
      let { player: e, enemy: t, move: n, foe: s } = this;
      bt(t, "hit", 5), this.emit("swing", "enemy", n.id), t.stamina = Math.max(0, t.stamina - 18);
      // An obscured inside line is neither a clean hit nor a scored dodge.
      if(contact?.unseen)return
      let r = e.action === "dodge" ? e.side === 0 ? Ge.Duck : e.side < 0 ? Ge.Left : Ge.Right : e.action === "guard" ? Ge.Guard : 0, a = r === n.dodge && e.t >= 2 && e.t < 29, o = r === Ge.Guard && e.stamina >= 24;
      if(contact){
        r=0;a=!!contact.miss;o=!!contact.blocked
        this.ring.notice={...contact,incoming:true,frame:this.frame}
      }
      if(this.duel&&!a){
        const arrival=this.ring?.foe
        const high=contact?(o?contact.point?.[1]>1.49:contact.zone==="head"):n.high
        this.duel.receiveHome({...contact,arrival:arrival&&{head:arrival.head,chest:arrival.chest,yaw:arrival.yaw},frame:this.frame,high,
          side:n.side,blocked:o,guardArm:o?contact?.side:undefined,point:contact?.point||[n.side*(n.id===0?.017:.074),
            n.high?(n.id===4?1.705:n.id===0?1.646:1.635):1.34,.112],
          force:dl(this.duel.title?1.6*Math.tanh((n.power+s.force)*(contact?.power??1)/20):n.power/16*(contact?.power??1),contact?.contact==="glance"?.02:.24,1.6)},this.ring?.player?.[high?"head":"chest"],n.id)
      }
      if (this.history.push({ frame: this.frame, round: this.round, move: n.id, key: r, ok: a || o,zone:contact?.zone }), a) {
        if(this.duel&&!contact)this.duel.visualSlip={frame:this.frame,side:e.side,t:e.t}
        this.open = (this.duel?.title?this.duel.recovery(this):n.recover) + 5 + (this.opts.rhythm&&this.opts.rival<3?10:0), this.stats.dodges++, this.emit("dodge", "player", n.id), (contact || e.t <= 10) && this.charge(), e.points++;
        this.duel?.anticipate(this)
        return;
      }
      if (o) {
        const cover=this.duel?.title?Math.max(16,Math.ceil(this.duel.recovery(this)/2)):Math.ceil(n.recover/2)
        const timely=contact?contact.deflect:e.t<=5
        // A well-timed catch still earns a star. Holding a static guard
        // through the heavier combinations costs more air above Rookie.
        const load=this.duel?.title&&!timely?Math.round(s.force*this.opts.difficulty*(contact?.blocked?.24:.55)):0
        e.stamina = Math.max(0,e.stamina-(contact?(contact.deflect?5:contact.zone==="arm"?10:14):24)-load), this.stats.blocks++, this.emit("block", "player", n.id), this.open = cover, timely && this.charge();
        this.duel?.anticipate(this)
        return;
      }
      if(contact?.contact==="glance"){
        this.brush(t,e,contact,true)
        return
      }
      this.streak=0
      let c = Math.min(e.hp, n.power + s.force + [-4, 0, 3][this.opts.difficulty]);
      if(contact)c=Math.min(e.hp,Math.max(1,Math.round(c*contact.power*(contact.zone==='body'?.86:1))))
      e.hp -= c, e.side = n.side, e.high = contact?contact.zone==='head':n.high, e.special = false, this.stats.received++, t.points += c, bt(e, "stun", 17), this.emit("hurt", "player", c), e.hp || this.fall("player");
    }
    // Un contacto tangencial puede marcar un punto, pero deja que la otra
    // mano termine su golpe, incluso en el último punto de resistencia.
    brush(attacker,target,hit,incoming){
      const damage=Math.min(Math.max(0,target.hp-1),dl(Math.round(4*hit.power),1,2))
      target.hp-=damage
      attacker.points+=damage
      this.stats[incoming?"received":"landed"]++
      this.emit(incoming?"hurt":"land","player",damage)
    }
    strike(contact=null) {
      let { player: e, enemy: t } = this;
      bt(e, "hit", 4), this.emit("swing", "player");
      let n = this.open > 0;
      if(!contact&&this.duel?.avoids(this)){
        this.duel.see(this,{miss:true},false)
        return
      }
      const exchange=this.duel?.exchange
      const gap=exchange&&(e.high?exchange.open(this):exchange.exposed(this))
      const defended=t.action!=="stun"&&(t.action!=="idle"||t.high===e.high&&t.stamina>=12)
      const cover=n&&this.duel?.returning(this)
      const read=cover&&this.frame>=cover.at&&cover.high===e.high
      // Tracked hands still have to touch actual leather.
      const covered=contact?contact.blocked:!e.special&&!gap&&(n?!!read:!!exchange?.brace||defended)
      if(this.duel){
        this.duel.see(this,contact,covered)
        this.duel.receive(this,contact,covered,n&&contact?.contact!=="glance")
      }
      if (covered) {
        if(cover&&read){this.open=0;t.high=cover.high}
        t.stamina = Math.max(0, t.stamina - 12), this.emit("parry", "enemy");
        return;
      }
      if(contact?.contact==="glance"){
        this.brush(e,t,contact,false)
        return
      }
      const bonus=e.special?0:(e.technique===1024||e.technique===4096?3:e.technique===512||e.technique===8192?2:0)+(e.strong?2:0)+(this.duel?.last?.follow?3:0);
      let s = Math.min(t.hp, (e.special ? 30 : n ? 19 : e.high ? 9 : 8)+bonus);
      if(contact)s=Math.min(t.hp,Math.max(1,Math.round(s*contact.power)))
      if(n&&this.opts.rhythm){
        this.streak=(this.streak||0)+1
        if(this.streak%2===0){
          e.stamina=Math.min(100,e.stamina+20)
          this.emit("flow","player",this.streak)
        }
      }
      if(this.duel&&!e.special&&!contact)s=Math.min(t.hp,Math.max(1,Math.round(s*(.78+.26*this.duel.last.force))))
      if (t.hp -= s, e.points += s, this.stats.landed++, this.emit(n ? "counter" : "land", "player", s), n && (this.stats.counters++, e.special || this.charge()), this.open = 0, t.side = e.side, t.high = e.high, !t.hp) {
        this.fall("enemy");
        return;
      }
      if(this.duel&&this.opts.mode!=="tutorial"){
        const stun=Math.round(6+8*this.duel.last.force+(e.special?18:n?12:t.stamina<12?8:0))
        bt(t,"stun",stun)
        return
      }
      e.special || n || t.stamina < 12 ? (e.special && (this.queue = []), bt(t, "stun", e.special ? 39 : 30)) : t.action !== "stun" && bt(t, "stun", 13);
    }
    spatialTick(sample) {
      const p=this.player,ring=this.ring??=new JuegosTV.Ring()
      if(p.action!=="stun"&&p.action!=="hit"&&p.action!=="idle")bt(p,"idle")
      if(++p.t>=p.duration&&p.duration)bt(p,"idle")
      this.breathing=p.stamina<32||this.breathing&&p.stamina<66
      if(p.action==="idle")p.stamina=Math.min(100,p.stamina+(this.breathing?.72:.34))
      const {attacks,reply}=ring.update(this,sample)
      this.duel?.feint?.track(this,sample,attacks.length||reply)
      // Only contacts and actual misses reach the scoring logic.
      for(const hit of attacks){
        if(this.state!=="fight"||this.finishing)break
        if(p.action==="stun"||p.stamina<6){
          if(this.opts.distancia===1)ring.notice={frame:this.frame,wait:p.action==="stun"?"stun":"breath"}
          break
        }
        if(reply&&!reply.miss&&!reply.blocked&&reply.contact!=="glance"&&reply.t<hit.t)break
        this.stats.thrown++
        ring.notice={...hit,incoming:false,frame:this.frame}
        p.side=hit.side
        if(hit.miss){
          this.duel?.see(this,hit,false)
          p.stamina=Math.max(0,p.stamina-6)
          this.emit("swing","player")
          continue
        }
        p.technique=hit.technique;p.high=hit.high;p.strong=hit.power>1.06
        p.special=!!(this.stars&&!hit.blocked&&hit.contact!=="glance"&&hit.technique===1024)
        if(p.special){this.stars--;this.stats.specials++;this.emit("special","player")}
        p.stamina=Math.max(0,p.stamina-(p.special?13:p.strong?11:8))
        this.strike(hit)
      }
      return reply
    }
    playerTick(e, t) {
      let { player: n } = this;
      const next=this.duel?.exchange?.buffer(this,e,t)
      if(next){t=next;e=next}
      // Versioned in the tape, so a replay from the original game keeps its timing.
      if(this.opts.corner){
        if(n.stamina<32)this.breathing=true
        if(n.stamina>=66)this.breathing=false
        if(this.breathing&&n.action==="idle"&&!e)n.stamina+=.46
      }
      if (n.t++, n.action === "guard" && !(e & Ge.Guard) && bt(n, "idle"), n.duration && n.t >= n.duration) {
        if (n.action === "wind") {
          this.strike();
          return;
        }
        if (n.action === "hit") {
          bt(n, "recover", n.special ? 18 : 10);
          return;
        }
        bt(n, "idle");
      }
      if(n.action==="feint"&&t&511){
        this.duel.feint.cancel(this)
        this.duel.feint.release={at:this.frame,t:n.t,side:n.side}
        bt(n,"idle")
      }
      if (n.action !== "idle" && n.action !== "guard" && !(n.action === "dodge" && this.open)) return;
      if (t & (Ge.Left | Ge.Right | Ge.Duck) && n.stamina >= 6) {
        n.side=t&Ge.Duck?0:t&Ge.Left?-1:1
        // Recovering to idle for one tick must not erase a late change of direction.
        const slip=this.duel?.visualSlip
        if(this.open&&slip&&this.frame-(slip.turns?.at(-1)?.frame??slip.frame)<30){
          slip.turns??=[]
          slip.turns.push({frame:this.frame,side:n.side})
        }
        n.stamina-=6;bt(n,"dodge",29)
        return;
      }
      if((t&Ge.Feint)&&!(t&511)&&this.duel?.feint?.begin(this)){
        n.high=true;n.side=this.opts.southpaw?1:-1
        n.special=n.strong=false;n.technique=0
        bt(n,"feint",11)
        return
      }
      let s = !!(t & Ge.Special) && this.stars > 0;
      if ((s || t & 15) && n.stamina >= (s ? 12 : 9)) {
        n.technique=s?0:e&8192?8192:e&4096?4096:e&1536;
        n.strong=!s&&!!(e&2048);
        const wind=n.technique===1024||n.technique===4096?8:n.technique===512||n.technique===8192?7:6
        s && (this.stars--, this.stats.specials++, this.emit("special", "player")), this.stats.thrown++, n.special = s, n.side = t & (Ge.LH | Ge.LB) ? -1 : 1, n.high = s || !!(t & (Ge.LH | Ge.RH)), n.stamina -= s ? 12 : 9+(n.technique?2:0)+(n.strong?1:0), n.stamina=Math.max(0,n.stamina), bt(n, "wind", s ? 10 : wind);
        return;
      }
      n.action !== "dodge" && (e & Ge.Guard && n.action !== "guard" && bt(n, "guard"), n.stamina = Math.min(100, n.stamina + (n.action === "guard" ? 0.1 : 0.36)));
    }
    enemyTick() {
      let { enemy: e } = this;
      if (e.t++, e.action !== "wind" && e.action !== "hit" && (e.stamina = Math.min(100, e.stamina + 0.34)), !(e.t < e.duration)) switch (e.action) {
        case "idle":
          this.plan();
          break;
        case "feint":
          this.warning();
          break;
        case "wind":
          this.incoming();
          break;
        case "hit":
          bt(e, "recover", this.duel?.title?this.duel.recovery(this):this.move.recover);
          break;
        case "stun":
          this.ready(3);
          break;
        case "recover":
          this.ready(this.queue.length ? 6 : Math.max(13, 38 - this.foe.pace));
          break;
      }
    }
    step(e,sample=null) {
      if(!this.bag&&(!sample||this.state!=="fight"))this.ring=null
      if(this.duel&&(this.state==="count"||this.duel.riseView))this.duel.watchRise(this,sample)
      if (this.events.length = 0, this.state === "end") return;
      this.frame++, this.timer++;
      let t = e & ~this.previous;
      this.previous=e
      if(this.bag)return this.bag.tick(this,t|(e&(512|1024|4096|8192)),sample,e)
      switch (this.state) {
        case "intro":
          (this.timer >= 90 || t & Ge.Special) && this.resume();
          break;
        case "break":
          if (this.timer >= 180 || t & Ge.Special) {
            this.round++, this.left = this.opts.seconds * 60;
            for (let s of [this.player, this.enemy]) s.roundDrops = 0, s.hp = Math.min(s.maxHp, s.hp + 12), s.stamina = 100;
            this.resume();
          }
          break;
        case "count":
          // A raised guard belongs to Vega. Retain the old treatment
          // only for recordings made before the per-fighter count.
          if((this.down==="player"||this.opts.cuentaPropia!==1)&&sample&&sample[3]>1480&&sample[1]===3&&sample[15]>1290&&sample[21]>1290)
            this.rise=Math.min(1,this.rise+1/80)
          this.counting(e, t);
          break;
        case "fight":
          this.left--, this.open && this.open--;
          const clinch=this.duel?.clinch
          clinch?.tick(this,e,t,sample)
          if(this.duel){
            this.duel.tick(this)
            if(!sample)this.duel.foe(this,this.duel.pose)
          }
          let reply=null
          if(clinch?.locked)clinch.track(this,sample)
          else if(sample)reply=this.spatialTick(sample)
          else this.playerTick(e,t)
          clinch?.after(this)
          let n = this.events.some((s) => s.kind === "down" || this.enemy.t === 0 && s.blow?.contact!=="glance" && (s.kind === "counter" || s.kind === "land"));
          if(this.state==="fight"&&!n&&!clinch?.busy){
            if(reply)this.incoming(reply)
            else this.enemyTick()
          }
          if(this.state==="fight"&&!this.left)this.finishRound();
      }
    }
  };
  // End of the headless bout. The arena and Stage share the renderer, camera and geometry types.
  var Uh = JuegosTV;
  const {
    CanvasTexture:ki, SRGBColorSpace:zt, PlaneGeometry:Ft, Group:mn, Vector2:He,
    MeshBasicMaterial:ni, FrontSide:Mn, AdditiveBlending:Ts, NormalBlending:Qn,
    Mesh:yt, MeshStandardMaterial:zi, Vector3:F, CylinderGeometry:_r, InstancedMesh:bs,
    Matrix4:st, Quaternion:rn, Color:Ce, BufferGeometry:Jt, Float32BufferAttribute:Ct,
    Points:pr, PointsMaterial:Ss, CatmullRomCurve3:vr, DynamicDrawUsage:No,
    Scene:dr, PerspectiveCamera:Nt, WebGLRenderer:zo, FogExp2:ur, HemisphereLight:Mr, DirectionalLight:wr
  } = Uh;
  var Nr = 2 * Math.PI;
  function Ho(i) {
    return () => (i = Math.imul(i, 1664525) + 1013904223 >>> 0) / 4294967296;
  }
  function Rn(i, e, t) {
    let n = document.createElement("canvas");
    n.width = i, n.height = e, t(n.getContext("2d"));
    let s = new ki(n);
    return s.colorSpace = zt, s.anisotropy = 2, s;
  }
  function ln(i, e, t, n, s, r = 1) {
    i.save(), i.translate(e, t), i.scale(1, r);
    let a = i.createRadialGradient(0, 0, 0, 0, 0, n);
    s.forEach((o, c) => a.addColorStop(c / (s.length - 1), o)), i.fillStyle = a, i.fillRect(-n, -n, 2 * n, 2 * n), i.restore();
  }
  function Fr(i, e, t, n, s, r = "PULSO") {
    i.save(), i.translate(e, t), i.transform(1, 0, -0.17, 1, 0, 0), i.fillStyle = s, i.font = "900 100px sans-serif", i.textAlign = "center", i.textBaseline = "middle", i.scale(n * 78e-4, n * 0.01), i.fillText(r, 0, 0), i.strokeStyle = s, i.lineWidth = 4, i.strokeText(r, 0, 0), i.restore();
  }
  function Pc(i, e, t, n = 3.45) {
    let s = new Ft(1, 1, 80, 1), r = s.attributes.position;
    for (let a = 0; a < r.count; a++) {
      let o = r.getX(a) * n;
      r.setXYZ(a, Math.sin(o) * i, r.getY(a) > 0 ? t : e, 3.7 - i * Math.cos(o));
    }
    return s;
  }
  var Lc = { title: "PUERTO SUR", a: "#48cdff", b: "#ff3348", base: "#07112b", canvas: "#3662a4", haze: "#134175", secondary: "#3d123b", trim: "#c5e9ff" }, Dc = { title: "DISTRITO NEÓN", a: "#24ffec", b: "#f633f0", base: "#130834", canvas: "#533c95", haze: "#451c74", secondary: "#811463", trim: "#e6d7ff" }, Uc = { title: "GRAN COLISEO", a: "#ffbe57", b: "#e9244c", base: "#190f21", canvas: "#8b324\
4", haze: "#552439", secondary: "#69412f", trim: "#ffedbb" };
  function Gg() {
    let i = Ho(51183), e = Dc;
    return Rn(3072, 768, (t) => {
      let n = t.createLinearGradient(0, 0, 0, 768);
      n.addColorStop(0, "#090d35"), n.addColorStop(0.48, "#211454"), n.addColorStop(0.79, "#863791"), n.addColorStop(1, "#ff8772"), t.fillStyle = n, t.fillRect(0, 0, 3072, 768);
      for (let r = 0; r < 516; r++) t.fillStyle = "#e7d7ffcc", t.fillRect(3072 * i(), 650 * i(), 1, 2);
      for (let r = 0; r < 34; r++) t.fillStyle = "#ffb4e612", t.fillRect(3072 * i(), 200 + 520 * i(), 128 + 290 * i(), 3 + 6 * i());
      t.save(), t.translate(0, 88), ln(t, 1536, 492, 390, ["#ff9370", "#ff709979", "#f3447500"], 1.7), t.save(), t.beginPath(), t.ellipse(1536, 486, 140, 252, 0, 0, Nr), t.clip();
      let s = t.createLinearGradient(0, 234, 0, 676);
      s.addColorStop(0, "#fff5b5"), s.addColorStop(1, "#f3368c"), t.fillStyle = s, t.fillRect(1396, 234, 280, 118);
      for (let r = 0; r < 16; r++) t.fillRect(1396, 354 + r * 26, 280, 24 - r);
      t.restore(), t.restore();
      for (let r = 0; r < 3; r++) for (let a = 0; a < 3072; ) {
        let o = 18 + Math.floor(58 * i()), c = i(), l = 35 + (500 - 92 * r) * i() * (Math.abs(a - 1536) < 90 ? 0.36 : 1), h = 768 - l, u = r === 0 ? "#522866" : r === 1 ? "#28154f" : "#0a0b2c";
        t.fillStyle = u, t.fillRect(a, h, o, l), i() > 0.55 && (t.fillRect(0.15 * o + a, h - 26, o * 0.66, 28), t.fillRect(a + o / 2, h - 75, 2, 61)), t.fillStyle = c > 0.6 ? e.b : e.a, (c > 0.6 || c < 0.24) && (t.fillRect(a, h, o, 3), r > 0 && t.fillRect(a + o - 3, h, 2, l)), t.fillStyle = "#ffe496";
        for (let d = h + 13; d < 760; d += 15) for (let f = a + 4; f < a + o - 6; f += 8) t.fillStyle = i() > 0.7 ? e.a + "80" : c > 0.55 ? "#ffc682b4" : "#b765dda1", i() > 0.46 && t.fillRect(f, d, 5, 6);
        a += o + 2 + i() * 6;
      }
    });
  }
  function Or(i, e, t, n, s) {
    i.save(), i.translate(e, t), i.scale(n / 100, n / 100), i.fillStyle = s, i.beginPath(), i.moveTo(-50, -28), i.lineTo(-20, -7), i.lineTo(0, -36), i.lineTo(20, -7), i.lineTo(50, -28), i.lineTo(38, 16), i.lineTo(-38, 16), i.closePath(), i.fill(), i.fillRect(-38, 21, 76, 8), i.restore();
  }
  function Wg() {
    let i = Uc;
    return Rn(3072, 768, (e) => {
      e.fillStyle = i.base, e.fillRect(0, 0, 3072, 768);
      let t = e.createLinearGradient(0, 0, 0, 768);
      t.addColorStop(0, "#3a1425"), t.addColorStop(0.49, "#985f33"), t.addColorStop(1, "#ceb05d");
      for (let n = -11; n <= 11; n++) {
        e.save(), e.translate(1536 + 140 * n, 0);
        let s = e.createLinearGradient(-58, 0, 58, 0);
        s.addColorStop(0, "#470e2c"), s.addColorStop(0.5, "#b81638"), s.addColorStop(1, "#4e122b");
        for (let [r, a] of [[19, "#552139"], [12, "#e39e55"], [7, "#52302e"], [3, i.trim]]) e.strokeStyle = a, e.lineWidth = r, e.beginPath(), e.moveTo(-61, 768), e.lineTo(-61, 545), e.ellipse(0, 545, 61, 115, 0, Math.PI, Nr), e.lineTo(61, 768), e.stroke();
        e.fillStyle = t, e.fillRect(-77, 544, 14, 224);
        for (let r of [540, 556, 728]) e.fillStyle = i.a, e.fillRect(-82, r, 24, 9), ln(e, -70, r, 32, ["#ffea9066", "#ffca6200"], 1.6);
        if (n % 2 === 0) e.save(), e.scale(1, 1.72), e.translate(0, 278), e.fillStyle = s, e.beginPath(), e.moveTo(-41, 0), e.lineTo(41, 0), e.lineTo(41, 108), e.lineTo(0, 138), e.lineTo(-41, 108), e.closePath(), e.fill(), e.strokeStyle = i.a, e.lineWidth = 2, e.stroke(), Or(e, 0, 51, 50, i.a), e.fillStyle = i.trim, e.fillRect(-23, 81, 46, 2), e.restore();
        else {
          ln(e, 0, 597, 59, ["#ed8c4388", "#bd5b3600"], 2.55);
          for (let r = -1; r <= 1; r++) e.fillStyle = i.a, e.fillRect(r * 22 - 2, 568 + Math.abs(r) * 29, 4, 111), e.fillStyle = i.trim, e.fillRect(r * 22 - 2, 570 + Math.abs(r) * 29, 2, 108);
        }
        e.restore();
      }
      for (let n of [370, 380, 389, 742, 756]) e.fillStyle = i.a, e.fillRect(0, n, 3072, 4);
    });
  }
  function Xg(i) {
    let e = Ho(9210);
    return Rn(1024, 1024, (t) => {
      if (t.fillStyle = i.base, t.fillRect(0, 0, 1024, 1024), ln(t, 500, 475, 690, [i.canvas, i.canvas, i.haze, i.base]), i === Dc) {
        t.strokeStyle = i.b + "5c", t.lineWidth = 1.7;
        for (let n = 0; n < 1024; n += 48) t.beginPath(), t.moveTo(n, 0), t.lineTo(n, 1024), t.moveTo(0, n), t.lineTo(1024, n), t.stroke();
      }
      if (i === Uc) for (let n = 0; n < 4; n++) t.save(), t.translate(512, 512), t.rotate(n * Math.PI / 2), Or(t, 320, -370, 64, i.a), Or(t, -320, -370, 64, i.a), t.restore();
      t.save(), t.strokeStyle = i.trim + "79", t.lineWidth = 3, t.strokeRect(53, 53, 918, 918), t.setLineDash([2, 3]), t.strokeRect(59, 59, 906, 906), t.setLineDash([]);
      for (let n = 0; n < 4; n++) {
        t.save(), t.translate(512, 512), t.rotate(n * Math.PI / 2), Fr(t, 0, -369, 43, i.trim + "a6", n % 2 ? "PULSO" : i.title);
        for (let s of [-1, 1]) for (let r = 0; r < 3; r++) t.save(), t.translate(s * (210 + 18 * r), -370), t.transform(1, 0, -0.35, 1, 0, 0), t.fillStyle = r == 0 ? "#ffffffaa" : i.a + "94", t.fillRect(-6, -16, 12, 32), t.restore();
        t.restore();
      }
      t.translate(512, 512), t.strokeStyle = i.trim + "8e";
      for (let n of [250, 245, 200, 194]) t.lineWidth = n === 245 ? 5 : 2, t.beginPath(), t.arc(0, 0, n, 0, Nr), t.stroke();
      for (let n = 0; n < 100; n++) t.rotate(Nr / 100), t.fillStyle = i.trim + (n % 5 ? "55" : "94"), t.fillRect(-3, 208, 6, 25);
      Fr(t, 0, 0, 116, i.trim + "a4"), t.restore();
      for (let n = 0; n < 8e3; n++) {
        let s = e() * 1024, r = e() * 1024;
        t.strokeStyle = e() > 0.5 ? "#05143211" : "#c0dcff12", t.lineWidth = 0.6 + e() * 1.8, t.beginPath(), t.moveTo(s, r), t.lineTo(s + 12 * e() - 6, r - 7 * e()), t.stroke();
      }
    });
  }
  function qg(i) {
    let e = Ho(11991), t = (n) => n[Math.floor(e() * n.length)];
    return Rn(3072, 640, (n) => {
      n.fillStyle = i.base, n.fillRect(0, 0, 3072, 640), ln(n, 720, 300, 1120, [i.secondary, i.base]), ln(n, 2160, 450, 920, [i.haze, i.base]);
      let s = [i.b, i.a, "#e9ebf3", "#363152", "#495872", "#335499", "#162046", "#222649", "#bfa567", "#242456"];
      n.scale(0.515, 0.605);
      for (let r = 0; r < 12; r++) {
        let a = 26 + r * 93;
        n.fillStyle = "#04081d9b", n.fillRect(0, a + 7, 6300, 62), n.fillStyle = i.a + "2a", n.fillRect(0, a + 7, 6300, 3);
        for (let o = 0; o < 155; o++) {
          if (o % 17 === 8 || e() < 0.075) continue;
          let c = (o + 0.4) * 39 + e() * 11 - 6, l = t(s), h = t(["#af6657", "#c48663", "#825157", "#c4b2aa", "#d99671"]);
          n.save(), n.translate(c, a + e() * 23 + 1), n.scale(0.86 + e() * 0.3, 1 + e() * 0.2), n.rotate(0.19 * (e() - 0.5));
          let u = (f, g, _, m, p) => {
            n.fillStyle = f, n.beginPath(), n.ellipse(g, _, m, p, 0, 0, Nr), n.fill();
          }, d = e() > 0.76;
          for (let f of [-1, 1]) if (d || e() < 0.1) {
            let g = -22 - e() * 19, _ = f * (12 + e() * 21);
            n.strokeStyle = h, n.lineWidth = 7, n.beginPath(), n.moveTo(13 * f, 27), n.lineTo(24 * f, -1), n.lineTo(_, g), n.stroke(), u(h, _, g, 5, 6), e() < 0.1 && (n.fillStyle = "#d9fbff", n.fillRect(_ - 3, g - 7, 5, 9), ln(n, _, g, 18, ["#92dfffbb", "#63adff00"]));
          }
          u(l, 0, 41, 17, 28), u(l, 0, 27, 20, 12), u("#00051a85", 1, 39, 17, 25), u("#04051b89", 2, 22, 10, 9), u(h, 0, 6, 9.5, 13), u("#120f24", -1, 0, 10, 7), u("#020c24a6", 2, 8, 8, 10), e() < 0.19 && (n.fillStyle = t(s), n.fillRect(-9, -6, 19, 5), n.fillRect(-8, -2, 21, 2)), n.restore();
        }
      }
      n.setTransform(1, 0, 0, 1, 0, 0), n.fillStyle = i.base + "a5", n.fillRect(0, 0, 3072, 640), ln(n, 1536, 290, 460, [i.base + "c0", i.base + "00"]);
      for (let r = 0; r < 246; r++) ln(n, e() * 3072, e() * 640, e() * 5 + 1, [t([i.a, i.b, i.trim]), "#9cb5ff00"], 2.05);
    });
  }
  function $g(i) {
    return Rn(3072, 128, (e) => {
      e.fillStyle = i.base, e.fillRect(0, 0, 3072, 128);
      for (let t = -5; t <= 5; t++) {
        let n = 1536 + t * 316, s = t % 2 ? i.b : i.a;
        e.save(), e.translate(n, 0), e.transform(1, 0, -0.4, 1, 0, 0), e.fillStyle = s + "44", e.fillRect(-121, 10, 306, 105);
        for (let r = 0; r < 3; r++) e.fillStyle = s, e.fillRect(135 + r * 17, 17, 11, 92);
        e.fillStyle = s, e.fillRect(-122, 9, 305, 4), e.fillRect(-122, 115, 305, 4), e.restore(), e.save(), e.translate(n - 19, 68), e.scale(0.75, 1.28), Fr(e, 0, 0, t % 2 ? 72 : i === Lc ? 49 : 40, i.trim, t % 2 ? "PULSO" : i.title), e.restore();
      }
      e.fillStyle = "#09132673";
      for (let t = 0; t < 128; t += 4) e.fillRect(0, t, 3072, 1);
    });
  }
  function Yg(i) {
    // Sealed cups behind a louver, with a small hot core. The housing is
    // opaque. Only the much wider haze may add light over the background.
    const random=Ho(1775)
    return Rn(792,312,(ctx)=>{
      const casework=ctx.createLinearGradient(0,0,0,312)
      for(const [t,c] of [[0,"#98a7bb"],[.04,"#303c51"],[.72,"#0e192c"],[1,"#52607a"]])casework.addColorStop(t,c)
      ctx.fillStyle=casework;ctx.fillRect(0,0,792,312)
      for(let j=0;j<8;j++)for(let k=0;k<3;k++){
        const x=60+96*j,y=60+96*k,warm=random()<.19||i===Uc
        ctx.fillStyle="#111c2d";ctx.fillRect(x-46,y-46,92,92)
        ctx.strokeStyle="#77899f";ctx.lineWidth=2;ctx.strokeRect(x-45,y-45,90,90)
        ctx.save()
        ctx.globalAlpha=.88+random()*.12
        ln(ctx,x,y,45,["#ffffff","#ffffff",warm?"#fff7dc":"#ecf6ff",
          warm?"#ffe2b7":"#c4dffb","#607794","#c3dbef","#25334c","#18273500"])
        for(let a=0;a<12;a++){
          const angle=a*Math.PI/6
          ctx.beginPath()
          ctx.arc(x,y,32,angle,angle+.267)
          ctx.lineWidth=6;ctx.strokeStyle=a<6?"#f5fcff89":"#cadcf446";ctx.stroke()
        }
        ln(ctx,x+3,y+2,31,["#ffffff","#ffffff",warm?"#ffe6bfed":"#e2f6ffdf","#e7faff00"])
        ctx.restore()
      }
      ln(ctx,396,156,404,[i.a+"50",i.a+"22",i.a+"00"],.47)
    })
  }
  function Zg(i) {
    return Rn(512, 256, (e) => {
      // Diffusion from a rectangular bank. Pool the cores, but keep the
      // louvres between the lamps legible and the falloff smooth at the rim.
      e.globalCompositeOperation="lighter"
      ln(e,256,128,255,["#cdedff44","#b7dcff33",i.a+"0b",i.a+"00"],.49)
      for(let x=0;x<8;x++){
        const at=177.5+x*22.45
        ln(e,at,128,73,["#d7ecff1c","#b5d9ff0e","#97c6ff04","#77acff00"],.86)
        ln(e,at,128,102,["#ffffff08","#b0daff06","#a0ccff00"],.18)
      }
    });
  }
  function Jg(i) {
    return Rn(512, 512, (e) => {
      for (let t = 0; t < 512; t++) {
        let n = t / 512, s = 115 + 141 * n, r = e.createLinearGradient(256 - s, 0, 256 + s, 0);
        for (let [a, o] of [[0, "00"], [0.12, "1a"], [0.32, "84"], [0.43, "96"], [0.5, "84"], [0.62, "90"], [0.82, "31"], [1, "00"]]) r.addColorStop(a, i.a + o);
        e.fillStyle = r, e.globalAlpha = Math.min(1, t / 48) * 0.84 * (1 - n) ** 2.15, e.fillRect(0, t, 512, 1);
      }
    });
  }
  var Br = class {
    root = new mn();
    wave = { value: new He() };
    beams = [];
    dust;
    mist = [];
    assets = /* @__PURE__ */ new Set();
    constructor(e) {
      let t = [Lc, Dc, Uc][e] ?? Lc;
      this.root.name = t.title;
      let n = (w) => (this.assets.add(w), w), s = (w, E, x = false) => {
        let M = n(new ni({ map: n(E), transparent: x, depthWrite: !x, side: Mn, blending: x ? Ts : Qn, fog: !x })), P = new yt(n(w), M);
        return this.root.add(P), P;
      }, r = s(new Ft(7.5, 7.5), Xg(t));
      r.rotation.x = -Math.PI / 2;
      const grain=n(Rn(512,512,ctx=>{
        const noise=Ho(8241)
        ctx.fillStyle="#888";ctx.fillRect(0,0,512,512)
        for(let j=0;j<512;j+=2){
          ctx.fillStyle=j%4?"#999":"#777";ctx.fillRect(0,j,512,1)
          ctx.fillStyle="#ffffff35";ctx.fillRect(j,0,1,512)
        }
        for(let j=0;j<330;j++){
          ctx.beginPath();ctx.arc(noise()*512,noise()*512,4+noise()*46,0,.2+noise()*2)
          ctx.strokeStyle=noise()<.5?"#fff3":"#0004";ctx.stroke()
        }
      }))
      grain.wrapS=grain.wrapT=1000;grain.repeat.set(6,6)
      // Weave and polish are scalar data, independent of the printed albedo.
      grain.colorSpace=""
      r.material=n(new zi({map:r.material.map,color:0xafbed3,bumpMap:grain,bumpScale:.002,roughnessMap:grain,roughness:1.25}))
      r.receiveShadow=true
      this.canvasMat=r.material
      this.emitters=[]
      this.standBacks=[]
      let a = qg(t), o = e === 0 ? 2.3 : e === 1 ? 1.78 : 1.98, c = [[10.5, -1.48, o + 0.04]];
      e === 0 ? c.push([13, 2.88, 6.87]) : s(Pc(13, o + 0.46, 7.52), e === 1 ? Gg() : Wg());
      for (let [w, E, x] of c) {
        let M = s(Pc(w, E, x), a);
        M.material.color.setHex(0x7a869a)
        this.standBacks.push(M.material)
        M.material.onBeforeCompile = (P) => {
          P.uniforms.wave = this.wave, P.vertexShader = `uniform vec2 wave;
` + P.vertexShader.replace("#include <uv_vertex>", `#include <uv_vertex>
vMapUv.y += wave.y * (sin(10.0 * position.x + wave.x) + .39 * sin(25.0 * position.z + 1.56 * wave.x));`);
        };
      }
      s(Pc(10.39, o, o + 0.57), $g(t));
      let l = [], h = (w, E, x, M) => l.push([w, E, x, M]), u = e === 0 ? ["#385cbd", "#f8fbff", "#d6edff", "#f12d48"] : e === 1 ? ["#8136fb", t.b, "#6c658d", t.a] : ["#d9a448", "#931229", "#ffde86", "#e39e51"], d = Rn(128, 512, (w) => {
        w.fillStyle = "#151d39", w.fillRect(0, 0, 128, 512);
        for (let E of [24, 41, 58]) w.fillStyle = t.a, w.fillRect(16, E, 96, 8);
        e === 2 && Or(w, 64, 127, 90, t.a), w.translate(64, e === 2 ? 338 : 282), w.rotate(-Math.PI * 0.5), Fr(w, 0, 0, e === 2 ? 91 : 110, t.trim);
      });
      for (let w of [-1, 1]) {
        let E = w * 3.44, x = e === 0 ? w > 0 ? "#dd273e" : "#234fc7" : e === 1 ? w > 0 ? t.b : "#5642e4" : "#941929";
        h([E, 0, -3.44], [E, 1.76, -3.44], 0.121, x), h([E, 1.76, -3.44], [E, 1.8, -3.44], 0.12, "#e7f2ff"), h([E, 0.37, -3.36], [E, 1.7, -3.36], 0.186, x);
        let M = s(new Ft(0.19, 1.04), d);
        M.position.set(E - 0.091 * w, 1.03, -3.19), M.rotation.y = -w * 0.5, u.forEach((P, N) => {
          let O = 0.47 + N * 0.342;
          h([E, O, -3.4], [E, O, 3.4], 0.037, P), h([E, O, -3.4], [E - 0.53 * w, O, -3.4], 0.057, x), h([E, O, -3.4], [E, O, -2.88], 0.057, x);
          for (let V of [1.79, 2.68]) h([w * V - 0.032, O, -3.4], [w * V + 0.032, O, -3.4], 0.042, "#242d43");
        }), h([w * 1.79, 0.48, -3.415], [w * 1.79, 1.49, -3.415], 0.023, "#d6e5fb");
      }
      u.forEach((w, E) => {
        let x = 0.47 + E * 0.342;
        h([-3.4, x, -3.4], [3.4, x, -3.4], 0.037, w);
      });
      // Complete the near corners too. The low canvas view can see the full
      // length of a side rope, especially after a boxer retreats to the ropes.
      for(const side of [-1,1]){
        const px=3.44*side,coat=e===0?(side>0?"#2552c3":"#cc243c"):e===1?(side>0?"#5642e4":t.b):"#941929"
        h([px,.005,3.44],[px,1.76,3.44],.121,coat)
        h([px,1.76,3.44],[px,1.80,3.44],.12,"#e7f2ff")
        h([px,.37,3.36],[px,1.7,3.36],.186,coat)
        for(const y of [.18,.24,.385,1.673])h([px,y-.012,3.44],[px,y+.012,3.44],y<.3?.126:.19,"#182442")
        u.forEach((_,i)=>{
          const y=.47+i*.342
          h([px,y,3.4],[px-.52*side,y,3.4],.057,coat)
          h([px,y,3.4],[px,y,2.88],.057,coat)
          for(const z of [-1.48,1.48]){
            h([px,y,z-.034],[px,y,z+.034],.045,"#242d43")
            if(!i)h([px+side*.012,y,z],[px+side*.012,y+1.026,z],.018,"#bccce3")
          }
        })
      }
      u.forEach((colour,i)=>{
        const y=.47+i*.342
        h([-3.44,y,3.4],[3.44,y,3.4],.037,colour)
      })
      let f = Yg(t), g = Zg(t), _ = Jg(t);
      for (let w of [-1, 1]) for (let E = 0; E < 2; E++) {
        let x = w * (E === 0 ? e === 1 ? 3.39 : e === 2 ? 3.55 : 2.92 : 7.36), M = E === 0 ? e === 1 ? 3.01 : e === 2 ? 3.02 : 3.18 : 3.75, P = E === 0 ? -4.12 : -7.3;
        let N = s(new Ft(1.816,.707), f);
        N.material.fog=false
        N.material.color.setScalar((E?.91:1)*(w>0?.93:1))
        this.emitters.push(N)
        N.position.set(x, M, P), N.rotation.z = w * (e === 1 ? 1.24 : e === 2 ? -0.16 : 0.13), N.rotation.y = -w * 0.33, e === 1 && N.scale.setScalar(0.7), e === 2 && N.scale.setScalar(0.77);
        // Attach the suspension and the tilt yoke in panel space, including
        // the portrait-oriented banks at Distrito. Reuse the batched truss.
        N.rotation.x=.235
        const point=(a,b,d)=>new F(a,b,d).multiply(N.scale).applyQuaternion(N.quaternion).add(N.position).toArray()
        for(const side of [-1,1]){
          for(const z of [-.135,0])h(point(-.922,side*.361,z),point(.922,side*.361,z),.016,"#53627a")
          h(point(.92*side,-.36,0),point(.92*side,.36,0),.021,"#71859d")
          h(point(.92*side,0,0),point(.92*side,0,-.198),.033,"#2c3850")
          h(point(.92*side,0,-.18),point(.92*side,.42,-.18),.024,"#465571")
          const mount=point(.62*side,.42,-.18)
          h(mount,[x+side*.57,6,P-.36],.012,"#303b51")
        }
        h(point(-.92,.42,-.18),point(.92,.42,-.18),.019,"#343f54")
        let O = s(new Ft(5.2, 2.6), g, true);
        O.material.opacity=.54
        O.quaternion.copy(N.quaternion)
        O.scale.copy(N.scale)
        O.position.set(...point(0,0,.043))
        this.mist.push(O);
        let V = s(new Ft(4.3, 4.5), _, true);
        V.position.set(x - 1.55 * w, M - 1.59, P + 0.01), V.rotation.z = -w * 0.77, this.beams.push(V);
      }
      if (e === 0) {
        for (let w = 0; w < 2; w++) h([-4.3, 3.61 + w * 0.24, -6.46], [4.3, 3.61 + w * 0.24, -6.46], 0.042, "#33415b");
        for (let w = -11; w < 11; w++) h([w * 0.4, 3.61 + (w % 2 === 0 ? 0.24 : 0), -6.46], [(w + 1) * 0.4, 3.61 + (w % 2 === 0 ? 0 : 0.24), -6.46], 0.017, "#476287");
      } else if (e === 1) {
        let w = Rn(256, 512, (E) => {
          for (let [x, M] of [[164, t.a], [325, t.b]]) for (let P = 0; P < 3; P++) for (let N of [22, 12, 4]) E.strokeStyle = N === 22 ? M + "38" : N === 12 ? M : "#ffebff", E.lineWidth = N, E.beginPath(), E.moveTo(18, x + 36 * P), E.lineTo(128, x + 49 + 36 * P), E.lineTo(238, x + 36 * P), E.stroke();
        });
        for (let E of [-1, 1]) {
          let x = s(new Ft(0.87, 1.77), w, true);
          x.position.set(2.55 * E, 3.04, -6.89), x.rotation.y = -0.17 * E, h([3.64 * E, 2.42, -5.2], [4.19 * E, 4.02, -5.2], 0.034, t.b);
        }
      } else {
        let w = Rn(256, 512, (E) => {
          let x = E.createLinearGradient(0, 0, 256, 0);
          x.addColorStop(0, "#56091e"), x.addColorStop(0.52, "#bf2142"), x.addColorStop(1, "#510a23"), E.fillStyle = x, E.fillRect(0, 0, 256, 512), E.strokeStyle = t.a, E.lineWidth = 8, E.strokeRect(8, 8, 240, 496), E.lineWidth = 2, E.strokeRect(18, 18, 220, 476), Or(E, 128, 225, 154, t.a), Fr(E, 128, 351, 63, t.trim), E.fillStyle = t.a, E.fillRect(61, 413, 134, 6);
        });
        for (let E of [-1, 1]) {
          let x = s(new Ft(0.74, 1.36), w);
          x.position.set(2.29 * E, 3.42, -6.68), x.rotation.y = -0.17 * E, h([2.29 * E - 0.47, 4.1, -6.68], [2.29 * E + 0.47, 4.1, -6.68], 0.044, t.a);
        }
      }
      // The reverse angle from the canvas sees the hangers in full. Rest
      // their upper ends on triangular trusses, below the roof purlins.
      const steel="#445268",tie="#283649"
      for(const [z,span] of [[-4.48,5.6],[-7.66,8.8]]){
        for(const [y,dz] of [[6,0],[6.34,-.18],[6.34,.18]])
          h([-span,y,z+dz],[span,y,z+dz],.035,steel)
        const bays=Math.round(span/.4)
        for(let j=0;j<bays;j++){
          const x=-span+.8*j
          for(const d of [-.18,.18]){
            h([x,6,z],[x+.4,6.34,z+d],.017,tie)
            h([x+.4,6.34,z+d],[x+.8,6,z],.017,steel)
          }
        }
        for(const side of [-1,1])for(const k of [.4,.91]){
          const x=side*span*k
          h([x,6,z],[x,8.49,z],.017,"#273345")
          h([x,6.26,z-.19],[x,6.26,z+.19],.093,"#1a2434")
        }
      }
      for(const z of [-7.66,-4.48,-1.3,1.88,5.06]){
        for(const y of [8.46,8.96])h([-11,y,z],[11,y,z],.071,tie)
        for(let j=-10;j<=10;j++)h([j,8.46+.5*(j&1),z],[j+1,8.46+.5*((j+1)&1),z],.034,"#354156")
      }
      for(let j=-5;j<=5;j++)h([j*2,9,-10],[j*2,9,7],.049,tie)
      const deck=n(Rn(512,256,ctx=>{
        const noise=Ho(629)
        ctx.fillStyle="#0d172a";ctx.fillRect(0,0,512,256)
        for(let x=0;x<512;x+=16){
          ctx.fillStyle="rgba(53,68,87,"+(.13+noise()*.13)+")";ctx.fillRect(x+1,0,11,256)
          ctx.fillStyle="#101828";ctx.fillRect(x+12,0,3,256)
        }
        for(let y=0;y<256;y+=128){
          ctx.fillStyle="#334054";ctx.fillRect(0,y,512,1)
          ctx.fillStyle="#0b1428";ctx.fillRect(0,y+1,512,5)
        }
      }))
      deck.wrapS=deck.wrapT=1000;deck.repeat.set(6,4)
      const ceiling=s(new Ft(30,25),deck)
      ceiling.position.set(0,9.14,0);ceiling.rotation.x=Math.PI*.5
      ceiling.material.fog=false
      let m = n(new _r(1, 1, 1, 12)), p = n(new zi({ roughness: 0.47, metalness: 0.07 })), T = new bs(m, p, l.length), v = new F(0, 1, 0);
      l.forEach(([w, E, x, M], P) => {
        let N = new F(...w), O = new F(...E), V = O.clone().sub(N), X = new F(x, V.length(), x);
        T.setMatrixAt(P, new st().compose(N.lerp(O, 0.5), new rn().setFromUnitVectors(v, V.normalize()), X)), T.setColorAt(P, new Ce(M));
      }), T.castShadow=true,T.receiveShadow=true,this.root.add(T);
      let S = Ho(891), C = [];
      for (let w = 0; w < 272; w++) C.push((S() - 0.5) * 10, S() * 4.4, -1 - S() * 4.4);
      let R = n(new Jt());
      R.setAttribute("position", new Ct(C, 3)), this.dust = new pr(R, n(new Ss({ size: 0.022, opacity: 0.36, color: t.trim, transparent: true, depthWrite: false, blending: Ts }))), this.root.add(this.dust);
    }
    update(e, t, n) {
      this.wave.value.set(e * 4.8, n || t < 2 ? 0 : 36e-4), this.dust.visible = t > 0 && !n, this.dust.position.y = 0.16 * Math.sin(e * 0.29), this.dust.position.x = 0.15 * Math.cos(e * 0.49);
      for (let [s, r] of this.mist.entries()) r.visible = t > 1 || t === 1 && s % 2 === 0;
      for (let [s, r] of this.beams.entries()) r.visible = t > 1 || t === 1 && s % 2 === 0, r.rotation.z = (s >= 2 ? -1 : 1) * (0.77 + (n ? 0 : Math.sin(s * 4 + e * 0.48) * 0.047));
    }
    dispose() {
      this.root.traverse((e) => {
        e instanceof bs && e.dispose();
      }), this.assets.forEach((e) => e.dispose()), this.assets.clear(), this.root.removeFromParent(), this.root.clear();
    }
  };
  var Cn = F, Kt = Math.PI, { sin: je, cos: dt, abs: In, sqrt: Kg, pow: Ei, max: Zi, min: Us } = Math, Wt = (i, e = 1) => new Ce(i).multiplyScalar(e), cn = (i, e, t) => i + (e - i) * t, Ji = (i) => Us(1, Zi(0, i)), Fc = (i, e) => Math.sign(i) * Ei(In(i), e), ct = (i) => Math.exp(-i * i), jg = new Cn(0, 1, 0);
  function ai(i, e = 0, t = 0, n = 0) {
    let s = new mn();
    return i.add(s), s.position.set(e, t, n), s;
  }
  var id = /* @__PURE__ */ new WeakMap();
  function Qg(i, e) {
    let t = i.geometry, n = id.get(t);
    if (!n || !t.index) return;
    if (!n.reduced) {
      let r = [];
      for (let [a, o, c, l] of n.surfaces) {
        let h = l ? o : o + 1, u = o >= 8 && o % 2 === 0 ? o / 2 : o, d = c >= 14 || !l && c === 4 ? Math.ceil(c / 2) : c;
        for (let f = 0; f < d; f++) for (let g = 0; g < u; g++) {
          let _ = Math.round(g * o / u), m = l && g === u - 1 ? 0 : Math.round((g + 1) * o / u), p = a + Math.round(f * c / d) * h, T = a + Math.round((f + 1) * c / d) * h;
          r.push(p + _, p + m, T + m, p + _, T + m, T + _);
        }
      }
      n.reduced = new Uint16Array(r), n.full = new Uint16Array(t.index.array);
    }
    let s = e ? n.reduced : n.full;
    t.index.array.set(s), t.index.needsUpdate = true, t.setDrawRange(0, s.length);
  }
  var jt = class {
    surfaces = [];
    pos = [];
    rgb = [];
    idx = [];
    shell(e, t, n, s = true) {
      let r = this.pos.length / 3, a = s ? e : e + 1;
      this.surfaces.push([r, e, t, s]);
      for (let o = 0; o <= t; o++) for (let c = 0; c < a; c++) {
        let [l, h, u, d] = n(c / e, o / t), f = typeof d == "string" ? Wt(d) : d;
        if (this.pos.push(l, h, u), this.rgb.push(f.r, f.g, f.b), o < t && c < e) {
          let g = r + o * a + c, _ = r + o * a + (c + 1) % a;
          this.idx.push(g, _, _ + a, g, _ + a, g + a);
        }
      }
    }
    loft(e, t, n = 24, s = 0) {
      this.shell(n, t.length - 1, (r, a) => {
        let [o, c, l, h = 0, u = 1, d = 1] = t[Math.round(a * (t.length - 1))], f = 2 * Kt * r;
        return [c * Fc(je(f), u) + s, o, h + l * Fc(dt(f), u), Wt(e, d)];
      });
    }
    ov(e, t, n, s, r, a, o, c = 0, l = 14, h = 9) {
      let u = dt(c), d = je(c);
      this.shell(l, h, (f, g) => {
        let _ = r * je(Kt * g) * je(2 * Kt * f), m = -a * dt(Kt * g);
        return [t + u * _ - d * m, n + d * _ + u * m, s + o * je(Kt * g) * dt(2 * Kt * f), Wt(e, 0.8 + 0.2 * g)];
      });
    }
    tube(e, t, n, s = 8, r = t.length * 2) {
      let a = new vr(t.map((l) => new Cn(...l))), o = a.computeFrenetFrames(r, false), c = a.getPoints(r);
      this.shell(s, r, (l, h) => {
        let u = Math.round(h * r), d = -l * Kt * 2, f;
        if (typeof n == "number") f = n;
        else {
          let _ = h * (n.length - 1), m = Math.floor(_);
          f = cn(n[m], n[Us(m + 1, n.length - 1)], _ - m);
        }
        let g = c[u].clone().addScaledVector(o.normals[u], f * dt(d)).addScaledVector(o.binormals[u], f * je(d));
        return [g.x, g.y, g.z, e];
      });
    }
    mesh(e, t) {
      let n = new Jt();
      n.setAttribute("position", new Ct(this.pos, 3)), n.setAttribute("color", new Ct(this.rgb, 3)), n.setIndex(this.idx), n.computeVertexNormals(), id.set(n, { surfaces: this.surfaces });
      let s = new yt(n, t);
      return s.castShadow = true, s.receiveShadow = true, e.add(s), s;
    }
  }, Ti = "#120f24", Hn = "#fff8e3", sd = "#ffbe37", rd = [["#ba6146", "#101431", "#1454ef", "#0b1a52", "#57dffd"], ["#d77b50", "#171324", "#dc102b", "#211935", sd], ["#834633", "#231526", "#04c1bd", "#051d36", "#f8dd48"], ["#bd6945", "#dcdce5", "#8736e8", "#341348", "#ff9f60"], ["#df8358", "#4f1d16", "#f44916", "#2f121c", "#ffa129"], ["#f2a178", "#df932e", "#24aadc", "#123266", "#fdf8de"], ["#ac5\
836", "#1a0f1d", "#027754", "#041d23", "#ffcc4c"], ["#e69673", "#ebcd98", "#1e1831", "#050919", "#aafa31"], ["#c37151", "#271219", "#ff7d11", "#41262b", "#fff2dc"], ["#eba885", "#b3351d", "#049555", "#104327", "#ffcf4d"], ["#9c4e32", "#104258", "#ffc818", "#03322f", "#58f5de"], ["#793321", "#2e122e", "#fa296a", "#35132d", "#59f6ed"], ["#dc7859", "#efe117", "#4332f4", "#160f54", "#f1fb0a"], ["#ad5f\
3d", "#171329", "#df9030", "#16202b", "#25efcd"], ["#d68665", "#d3d9e4", "#b9193e", "#171848", "#dbdceb"], ["#88462f", "#2e1925", "#df2fc9", "#190d26", "#ffdc63"], ["#d78157", "#080e22", "#ded9d8", "#1e1324", "#e12b4c"], ["#d58359", "#613d27", "#210c22", "#171325", "#ff2045"], ["#cb7648", "#e3ab4b", "#f7b327", "#100c1a", "#ffec9a"]], Oc = [[1, 1, 1, 1, 0.56], [1, 1, 1, 1, 0.71], [0.95, 0.94, 1.04,
  1.18, 0.36], [0.91, 0.97, 1.08, 1.13, -0.26], [1.06, 1.04, 0.94, 1.26, 0.58], [0.94, 0.96, 0.96, 0.97, 0.79], [1.14, 1.08, 1.01, 0.78, -0.32], [0.98, 0.95, 1.03, 1.08, -0.23], [1.12, 1.12, 0.99, 0.89, -0.35], [1, 1.04, 0.95, 1.2, 0.86], [0.95, 0.95, 1.03, 0.91, 0.4], [0.96, 1, 0.96, 1.26, 0.9], [1.045, 0.97, 1.05, 1.23, -0.38], [0.93, 0.96, 1.01, 0.87, 0.26], [0.99, 0.97, 1.07, 1.14, -0.38], [1.03,
  1.02, 1.02, 1.31, 0.73], [0.94, 0.945, 1.01, 1.2, 0.07], [1.02, 1.03, 1.03, 0.97, -0.34], [1.145, 1.07, 1.04, 0.76, -0.42]], kr = [[-0.108, 0, 0, 0.135, 0.82, 0.58], [-0.103, 0.08, 0.071, 0.106, 0.82, 0.65], [-0.079, 0.136, 0.124, 0.074, 0.72, 0.79], [-0.028, 0.178, 0.168, 0.038, 0.69, 0.9], [0.048, 0.19, 0.19, 0.017, 0.79, 0.88], [0.116, 0.208, 0.209, 2e-3, 0.8, 0.98], [0.164, 0.214, 0.208, -6e-3,
  0.8, 0.95], [0.193, 0.213, 0.203, -7e-3, 0.81, 0.78], [0.23, 0.214, 0.218, -6e-3, 0.83, 0.96], [0.277, 0.218, 0.226, -8e-3, 0.84, 1], [0.336, 0.205, 0.219, -0.015, 0.9, 0.94], [0.39, 0.173, 0.186, -0.015, 1, 0.92], [0.425, 0.125, 0.14, -0.015], [0.449, 0.064, 0.072, -0.015], [0.456, 0, 0, -0.015]];
  function Bc(i, e) {
    let t = 1;
    for (; t < kr.length - 1 && e > kr[t][0]; ) t++;
    let n = (a) => (a[3] ?? 0) + a[2] * Fc(1 - Ei(Us(0.999, In(i / a[1])), 2 / (a[4] ?? 1)), (a[4] ?? 1) / 2), s = kr[t - 1], r = kr[t];
    return cn(n(s), n(r), Ji((e - s[0]) / (r[0] - s[0])));
  }
  function Pt(i, e, t, n, s, r, a, o, c = 24) {
    i.shell(c, 4, (l, h) => {
      let u = l * 2 - 1, d = t + s * u, [f, g] = o(u), _ = n + r * cn(f, g, h);
      return [d, _, Bc(d, _) + a, e];
    }, false);
  }
  var Go = [[-0.03, 0.207, 0.16], [0.04, 0.224, 0.168], [0.15, 0.228, 0.179], [0.275, 0.255, 0.204], [0.39, 0.309, 0.206], [0.52, 0.371, 0.225], [0.655, 0.42, 0.213], [0.717, 0.402, 0.186], [0.79, 0.32, 0.141], [0.85, 0.194, 0.12], [0.94, 0.132, 0.116], [1.065, 0.126, 0.12]];
  function ed(i, e, t) {
    let n = Us(Go.length - 1, Zi(1, Go.findIndex((d) => d[0] >= e))), s = Go[n - 1], r = Go[n], a = Ji((e - s[0]) / (r[0] - s[0])), o = cn(s[1], r[1], a) * je(i), c = In(o), l = dt(i) > 0, h = cn(s[2], r[2], a) * dt(i), u = 1;
    if (l) {
      let d = ct(Ei((c - 0.169) / 0.171, 2)) * ct(Ei((e - 0.616 - 0.08 * c) / 0.142, 2)), f = ct((e - 0.482 - 0.19 * c) / 0.027) * ct((c - 0.156) / 0.157), g = ct(Ei((c - 0.081) / 0.075, 2)) * (ct((e - 0.405) / 0.066) + 0.96 * ct((e - 0.276) / 0.065) + 0.76 * ct((e - 0.15) / 0.065)), _ = ct((c - 0.191 - 0.4 * (e - 0.24)) / 0.047) * ct((e - 0.319) / 0.175);
      h += 0.093 * d - 6e-3 * f + 0.03 * g + 0.019 * _, u += 0.04 * d - 0.32 * f - 0.22 * ct(c / 0.022) * ct((e - 0.4) / 0.4) - 0.38 * ct(c / 0.17) * ct((e - 0.842) / 0.105);
    } else {
      let d = ct((c - 0.168 - 0.39 * (e - 0.6)) / 0.115) * ct((e - 0.6) / 0.152), f = ct((c - 0.081 - 0.53 * (e - 0.53)) / 0.033) * ct((e - 0.59) / 0.152);
      h -= 0.054 * d - 6e-3 * f - 0.016 * ct(c / 0.037), u += 0.08 * d - 0.22 * f - 0.23 * ct(c / 0.027) * ct((e - 0.5) / 0.39);
    }
    return [o, e, h, Wt(t, u * (0.65 + 0.35 * Ji((e - 0.09) * 8)))];
  }
  function e_(i, e, t) {
    if (i.shell(48, 40, (o, c) => ed(Kt * 2 * o, cn(-0.03, 1.065, c), e)), !t) return;
    let n = "#061651", s = "#35edff", r = "#1772f6", a = (o, c, l) => {
      let [h, u, d] = ed(o, c, e);
      return [h * 1.042, c, d * 1.074, l];
    };
    {
      let o = (c, l) => {
        let h = Us(c, 1 - c), d = 0.415 + 0.392 * ct((h - 0.225) / 0.143) + 0.22 * ct(h / 0.13);
        return [Kt * c, cn(-0.047, d, l)];
      };
      i.shell(64, 28, (c, l) => {
        let [h, u] = o(2 * Us(c, 1 - c), l), d = 0.84 + 0.22 * dt(10 * h) * ct((u - 0.23) / 0.154);
        return a(c > 0.5 ? -h : h, u, l > 0.962 ? s : l > 0.926 ? r : Wt(n, d));
      });
      for (let c of [-1, 1]) for (let [l, h] of [[0.565, s], [0.439, r]]) i.shell(16, 4, (u, d) => {
        let f = Kt + c * u * 0.678, g = l - 0.188 * (1 - u) + d * (0.07 - 0.024 * u), [_, m, p] = a(f, g, h);
        return [_ * 1.014, g, p * 1.02, h];
      }, false);
    }
  }
  function Wo(i, e, t, n = 0.061) {
    i.shell(40, 8, (s, r) => {
      let a = Kt * 2 * s, o = 0.075 * dt(a), c = 0.22 + 0.017 * Zi(0, dt(a)) + 9e-3 * ct((r - 0.5) / 0.57);
      return [c * je(a), 0.201 + o + n * r, (c + 0.023) * dt(a) - 0.018, r === 0.75 ? t : e];
    });
  }
  function t_(i, e, t = 0.407) {
    i.loft(e, [[0.207, 0.202, 0.179, -0.056], [0.285, 0.221, 0.235, -0.016, 0.82], [0.378, 0.209, 0.229, -0.015, 0.83], [t, 0.195, 0.216, -0.01, 0.78], [t + 0.018, 0.137, 0.155, -7e-3, 0.79], [t + 0.029, 2e-3, 0.01]], 28);
  }
  function Nc(i, e, t, n = 1) {
    for (let s = -5; s < 6; s++) {
      let r = s * 0.312;
      i.ov(s % 2 ? e : t, 0.174 * je(r), 0.388 + 0.019 * dt(r * 4), 0.161 * dt(r), 0.076 * n, 0.086 * n, 0.083 * n, 0, 11, 7);
    }
  }
  function n_(i, e, t) {
    i.ov(e, 0, 0.436, -0.085, 0.134, 0.071, 0.127), i.loft(t, [[0.46, 0.093, 0.088, -0.086], [0.49, 0.08, 0.08, -0.086]], 18);
    for (let n = -2; n <= 2; n++) i.ov(n % 2 ? e : Wt(e, 1.6), n * 0.041, 0.514 - 6e-3 * n * n, -0.089, 0.049, 0.062, 0.123, -n * 0.24, 12, 7);
  }
  function td(i, e, t) {
    for (let n = -3; n <= 4; n++) {
      let s = n * 0.044, r = 1 - In(n) / 5, a = [[s, 0.326, 0.04], [s + 0.032, 0.4 + 0.026 * r, 0.072], [s - 0.028, 0.424 + 0.052 * r, 0.167], [s - 0.105, 0.358 + 0.01 * r, 0.205 - 0.162 * In(s)], [s - 0.146, 0.268 + 9e-3 * n, 0.148 - 0.19 * In(s)]];
      i.tube(n % 2 ? t : e, a, [0.016, 0.076, 0.074, 0.041, 8e-4], 10);
    }
  }
  function i_(i, e, t) {
    let n = Wt(e, 1.48).lerp(Wt("#785695"), 0.046), [s, r, a, o, c] = rd[t + 1];
    if (t !== 5) {
      if (t === 13) {
        for (let l of [-1, 1]) i.tube(e, [[l * 0.195, 0.137, 0.048], [l * 0.195, 0.243, 0.061], [l * 0.184, 0.314, 0.045], [l * 0.176, 0.329, -0.081], [l * 0.124, 0.343, -0.178]], [0.01, 0.047, 0.053, 0.044, 0.018], 10);
        return;
      }
      if (t === 16) {
        i.loft(e, [[0.22, 0.191, 0.188, -0.054], [0.262, 0.227, 0.227, -0.026, 0.85], [0.295, 0.226, 0.242, -0.013, 0.87], [0.36, 0.205, 0.223, -0.016, 0.9], [0.429, 0.152, 0.149, -0.02], [0.47, 0.044, 0.065, -0.02], [0.479, 4e-3, 1e-3, -0.02]], 28);
        return;
      }
      if (t === 11) {
        for (let l = -3; l <= 3; l++) {
          let h = l * 0.43, u = 0.133 * dt(h);
          i.tube(l % 2 ? e : n, [[0, 0.244 + 0.094 * dt(h), 0.179 * je(h)], [0.024, 0.341 + u, 0.216 * je(h)], [-0.029, 0.405 + u, 0.245 * je(h) - 0.041], [0.039, 0.433 + u, 0.258 * je(h) - 0.102]], [0.046, 0.061, 0.04, 1e-3], 10);
        }
        for (let l of [-1, 1]) i.tube("#6631ec", [[l * 0.18, 0.251, 0.144], [l * 0.199, 0.289, 0.084], [l * 0.211, 0.241, 0.041], [l * 0.213, 0.316, -0.034]], [3e-3, 0.012, 0.012, 1e-3], 8);
        return;
      }
      if (t === 6 || t === 17) {
        t_(i, e, t === 6 ? 0.427 : 0.463);
        for (let l = -4; l <= 4; l++) {
          let h = l * 0.041, u = 1 - In(l) / 5;
          i.tube(l % 2 ? e : n, [[h, 0.284 + 0.037 * u, 0.162 + 0.018 * u], [h, 0.336 + 0.045 * u, 0.184 + 0.023 * u], [h + (t === 17 ? 0 : 0.044), t === 17 ? 0.463 : 0.421, 0.156], [h + 0.01, 0.443, 0.081]], [9e-3, 0.045, 0.043, 0.027], 10);
        }
        if (t === 17) for (let l of [-1, 1]) i.tube(e, [[l * 0.182, 0.19, 0.093], [l * 0.177, 0.297, 0.104], [l * 0.154, 0.417, 0.093], [l * 0.196, 0.527, 0.037]], [3e-3, 0.062, 0.08, 1e-3], 10);
        return;
      }
      if (t === -1) for (let l = -4; l <= 4; l++) {
        let h = l * 0.29;
        i.tube(e, [[0.171 * je(h), 0.273, -0.183 * dt(h)], [0.162 * je(h), 0.171, -0.192 * dt(h)], [0.182 * je(h), 0.114 - 0.019 * dt(h * 5), -0.176 * dt(h)]], [0.062, 0.042, 2e-3], 8);
      }
      i.loft(e, [[0.148, 0.186, 0.159, -0.078], [0.274, 0.221, 0.223, -0.022, 0.83], [0.351, 0.227, 0.236, -0.015, 0.82], [0.42, 0.196, 0.217, -9e-3], [0.474, 0.126, 0.144, 0.012], [0.492, 0, 0]], 28);
      for (let l of [-1, 1]) i.tube(e, [[l * 0.192, 0.119, 0.086], [l * 0.203, 0.188, 0.077], [l * 0.196, 0.303, 0.094], [l * 0.129, 0.347, 0.15]], [4e-3, 0.027, 0.047, 0.043], 10);
      if (t === 2 || t === 12) td(i, e, n);
      else if (t === 3) {
        Nc(i, e, n, 1.14);
        for (let l of [-1, 1]) i.tube(e, [[l * 0.192, 0.385, 0.011], [l * 0.209, 0.265, 6e-3], [l * 0.217, 0.14, -0.101], [l * 0.21, -4e-3, -0.105], [l * 0.258, -0.043, -0.092]], [0.07, 0.046, 0.059, 0.034, 1e-3]);
      } else if (t === 4 || t === 15) n_(i, e, c), Wo(i, t === 15 ? c : a, t === 15 ? Hn : c), t === 4 && i.tube(e, [[0.14, 0.389, 0.119], [0.067, 0.373, 0.224], [-0.058, 0.319, 0.259], [-0.096, 0.224, 0.206]], [0.023, 0.038, 0.021, 1e-3]);
      else if (t === 7 || t === 9) {
        for (let l of [-1, 1]) for (let h = -2; h <= 1; h++) {
          let u = l * (0.158 + 0.019 * (2 - h * h)), d = h * 0.077;
          i.tube(h % 2 ? e : n, [[u * 0.8, 0.382, d], [u, 0.251, d - 0.024], [u * 1.07, 0.118, d - 0.051], [u * 1.049, -0.028, d - 0.03], [u * 1.22, -0.098 + je(h) * 0.04, d]], [0.041, 0.058, 0.048, 0.047, 1e-3], 8);
        }
        t === 7 ? td(i, e, n) : Wo(i, c, a, 0.045);
      } else if (t === 8) for (let l = -5; l <= 5; l++) {
        let h = l * 0.04, u = 1 - In(l) / 6;
        i.tube(l % 2 ? e : n, [[h, 0.272 + 0.046 * u, 0.137], [h, 0.353 + 0.066 * u, 0.151], [h + 0.01, 0.409 + 0.04 * u, 0.097], [h * 1.27, 0.474 + 0.031 * dt(l * 4), 0.052]], [4e-3, 0.056, 0.066, 7e-4], 8);
      }
      else if (t === 10) {
        Nc(i, e, n, 1.33);
        for (let l = -3; l <= 3; l++) i.ov(l % 2 ? e : n, l * 0.05, 0.47 - 6e-3 * l * l, 0.028, 0.078, 0.09, 0.094, 0, 12, 6);
        Wo(i, a, Hn, 0.04);
      } else if (t === 14) for (let l = -6; l <= 6; l++) {
        let h = l * 0.255, u = 0.177 * je(h), d = 0.159 * dt(h), f = [u * 1.2 + 0.033, 0.332 + 0.027 * je(l * 2.4), d * 1.29];
        i.tube(l % 2 ? e : n, [[u * 0.27, 0.432, d * 0.35], [u * 0.73, 0.453, d], [u * 1.16, 0.383, d * 1.137], f, [u * 1.23 + 0.046, f[1] - 0.057, d * 1.33]], [0.016, 0.036, 0.036, 0.032, 0.025], 9), l % 3 === 0 && i.tube(c, [f, [f[0] + 2e-3, f[1] - 0.021, f[2]]], 0.036, 8);
      }
      else if (t === -1) {
        for (let l = -5; l <= 5; l++) {
          let h = l * 0.28, u = 0.194 * je(h), d = -0.196 * dt(h);
          i.tube(l % 2 ? e : n, [[u, 0.22, d], [u + 0.018, 0.333, d], [u - 0.017, 0.446 + 0.024 * je(l), d * 0.92], [u + 0.034, 0.48 + 0.03 * dt(l), d * 0.91]], [0.03, 0.066, 0.049, 1e-3], 8);
        }
        Wo(i, a, c, 0.076), i.ov("#103add", -0.052, 0.203, -0.268, 0.055, 0.047, 0.041);
        for (let l of [-1, 1]) i.shell(4, 13, (h, u) => [-0.052 + l * 0.087 * u + 0.018 * je(u * 6) + 0.064 * (h - 0.5), 0.21 - 0.291 * u + 0.019 * l * h, -0.269 - 0.037 * je(4 * u) - 0.022 * je(h * Kt), h < 0.23 ? "#46efff" : "#124cff"], false);
      } else if (t === 1) Nc(i, e, n);
      else {
        for (let l = -4; l <= 4; l++) {
          let h = l * 0.044, u = 1 - In(l) / 5, d = [[h - 0.014, 0.279 + 0.044 * u, 0.153 + 0.025 * u], [h + 0.019, 0.333 + 0.055 * u, 0.184 + 0.023 * u], [h + 0.047, 0.402 + 0.078 * u, 0.123], [h + 0.011, 0.434 + 0.08 * u, 5e-3], [h - 0.042, 0.403 + 0.07 * u, -0.128]];
          i.tube(l % 2 ? n : e, d, [0.011, 0.047, 0.061, 0.056, 1e-3], 10);
        }
        i.tube(e, [[-0.124, 0.383, 0.166], [-0.099, 0.331, 0.223], [-0.034, 0.308, 0.242], [-0.018, 0.263, 0.235]], [0.036, 0.029, 0.017, 8e-4], 10);
      }
    }
  }
  function s_(i, e, t, n, s) {
    let r = new jt(), a = ai(i, 0, 0.164, 0), o = new jt(), c = ai(i, 0, 0.015, 0), l = new jt(), h = Wt(e, 0.41), u = Wt(e, 0.73).lerp(Wt("#ab2537"), 0.35), d = Wt(e, 0.87);
    r.loft(e, kr, 48);
    let f = new jt();
    for (let [v, S, C] of [[-0.164, 0.133, 1], [0.164, 0.141, 0.67], [0.143, 0.095, 1.04], [-0.118, 0.084, 0.49], [-0.056, 0.266, 0.57], [0.068, 0.273, 0.73]]) {
      let R = (w, E) => [v + w * C, S + E * C, Bc(v + w * C, S + E * C) + 5e-3];
      f.tube("#8db8d3", [R(0, 0.016), R(0, 2e-3), R(2e-3, -8e-3), R(3e-3, -0.014)], [1e-3, 5e-3, 6e-3, 1e-3], 7), f.tube("#fffcec", [R(-1e-3, 6e-3), R(-2e-3, 0), R(-1e-3, -7e-3)], [1e-3, 25e-4, 1e-4], 5);
    }
    let g = f.mesh(i, s), _ = (v) => Kg(Zi(0, 1 - v * v));
    for (let v of [-1, 1]) {
      r.ov(e, v * 0.21, 0.115, -0.014, 0.052, 0.081, 0.044, -v * 0.21), r.ov(h, v * 0.221, 0.116, 0.014, 0.031, 0.052, 0.016, -v * 0.26), r.ov(d, v * 0.212, 0.102, 0.025, 0.014, 0.031, 0.014);
      let S = v * 0.089;
      Pt(r, d, S, 0.159, 0.079, 0.049, 2e-3, (E) => [-_(E) + E * 0.19 * v, _(E) + E * 0.2 * v]);
      let C = (E) => [-0.99 * _(E) + 0.12 * E * v, 0.63 * _(E) + 0.29 * E * v], R = o.pos.length;
      Pt(o, Ti, S, 0.167, 0.069, 0.037, 5e-3, C), Pt(o, "#fff8df", S, 0.165, 0.062, 0.031, 7e-3, C), Pt(o, Ti, v * 0.079, 0.16, 0.026, 0.024, 9e-3, (E) => [-_(E), _(E)]), Pt(o, "#6c351a", v * 0.079, 0.159, 0.022, 0.022, 0.01, (E) => [-_(E), _(E)]), Pt(o, "#110e1e", v * 0.079, 0.162, 0.016, 0.019, 0.011, (E) => [-_(E), _(E)]), Pt(o, Hn, v * 0.079 - 9e-3, 0.168, 65e-4, 65e-4, 0.012, (E) => [-_(E), _(
      E)], 10);
      for (let E = R + 1; E < o.pos.length; E += 3) o.pos[E] -= 0.164;
      Pt(r, Ti, v * 0.09, 0.214, 0.077, 0.021, 0.018, (E) => {
        let x = v * E, M = 1.61 * x - 0.43 * x * x, P = 0.88 + 0.23 * ct((x + 0.5) * 3) - 0.91 * Ei(In(x), 8);
        return [M - P, M + P];
      });
      let w = (E, x) => [v * E, x, Bc(E, x) + 0.014];
      r.tube(t, [w(0.018, 0.18), w(0.054, 0.209), w(0.131, 0.241), w(0.164, 0.231)], [3e-3, 0.019, 0.014, 1e-3]), r.tube(d, [w(0.07, 0.114), w(0.123, 0.114), w(0.16, 0.136)], [1e-3, 5e-3, 1e-3], 5), v === -1 && n >= 0 && r.tube("#f4c39a", [w(0.141, 0.274), w(0.126, 0.251), w(0.115, 0.215)], [1e-3, 45e-4, 1e-3], 5);
    }
    r.loft(e, [[0.041, 0.017, 0.013, 0.208, 0.9, 0.45], [0.065, 0.039, 0.041, 0.219, 0.8, 0.72], [0.078, 0.039, 0.047, 0.22, 0.85, 1], [0.116, 0.025, 0.032, 0.204], [0.201, 0.019, 0.021, 0.191], [0.231, 7e-3, 7e-3, 0.19]], 16);
    for (let v of [-1, 1]) r.ov(d, 0.03 * v, 0.068, 0.217, 0.021, 0.018, 0.021, 0, 10, 6), r.ov(h, 0.026 * v, 0.058, 0.236, 0.012, 5e-3, 6e-3, v * 0.17, 8, 5);
    if ([1, 8, 16, 17].includes(n) && Pt(r, t, 0, -0.039, n === 1 ? 0.155 : 0.185, 0.056, 4e-3, (S) => [-1.05 * _(S) + 0.22, 0.25 + 1.44 * Ei(In(S), 2)]), [5, 8, 12, 17].includes(n)) {
      let v = n === 12 ? 0.081 : 0.183, S = n === 5 ? 0.147 : n === 12 ? 0.064 : 0.051, C = new jt();
      C.loft(t, [[-0.095 - S, 0.011, 0.012, 0.089], [-0.068 - 0.9 * S, v * 0.62, 0.107, 0.091, 0.73], [-0.046 - 0.64 * S, v * 0.81, 0.15, 0.064, 0.7], [-0.031, v, 0.179, 0.047, 0.69], [-0.022, v * 0.7, 0.12, 0.043]], 24), C.mesh(i, s);
    }
    if ([3, 5, 7, 12, 13, 17].includes(n)) for (let v of [-1, 1]) {
      let S = n === 3 ? 0.144 : n === 12 ? 0.078 : 0.113;
      r.tube(t, [[v * 2e-3, 0.035, 0.22], [v * 0.034, 0.039, 0.221], [v * 0.076, 0.025, 0.207], [v * S, n === 3 ? 0.049 : -0.013, 0.195]], [6e-3, 0.02, 0.021, 2e-3], 10);
    }
    if ([2, 9, 12, 14, 17].includes(n)) for (let v of [-1, 1]) r.ov(sd, v * 0.223, 0.054, 0.024, 0.014, 0.016, 0.012, 0, 8, 5);
    [4, 6, 15].includes(n) && Pt(r, n === 4 ? Hn : "#f9cc8b", 0, 0.109, 0.027, 0.012, 0.051, (S) => [-1, 1]);
    let m = new jt(), p = ai(i, 0, 4e-3, 0);
    Pt(m, u, 0, 6e-3, 0.068, 0.036, 6e-3, (v) => [-_(v), _(v)]), Pt(m, Ti, 0, 9e-3, 0.062, 0.028, 0.01, (v) => [-_(v), _(v)]), Pt(m, Hn, 0, 0.021, 0.053, 0.01, 0.012, (v) => [-0.5 * _(v), _(v)]), Pt(m, "#a33e57", 0, -7e-3, 0.038, 9e-3, 0.012, (v) => [-_(v), _(v)]);
    for (let v = 1; v < m.pos.length; v += 3) m.pos[v] -= 4e-3;
    m.mesh(p, s);
    let T = (v) => v * v * Oc[n + 1][4] + (n % 3 === 0 ? 0.23 : 0) * v;
    Pt(l, u, 0, 6e-3, 0.1, 0.025, 5e-3, (v) => [T(v) - _(v), T(v) + 0.93 * _(v)]), Pt(l, Ti, 0, 9e-3, 0.096, 0.024, 7e-3, (v) => [T(v) - 0.9 * _(v), T(v) + 0.71 * _(v)]), Pt(l, Hn, 0, 0.011, 0.084, 0.02, 0.01, (v) => [T(v) - 0.55 * _(v), T(v) + 0.56 * _(v)]);
    for (let v = 1; v < l.pos.length; v += 3) l.pos[v] -= 0.015;
    return r.mesh(i, s), o.mesh(a, s), l.mesh(c, s), r_(i, t, n, s), { eyes: a, mouth: c, drips: g, pant: p };
  }
  function r_(i, e, t, n) {
    let s = new jt();
    i_(s, e, t), s.mesh(i, n).name = "hair";
  }
  function a_(i, e, t) {
    let n = new jt(), s = Wt(e, 0.46), r = [[-0.165, 0.085, 0.09, -1e-3, 0.83, 0.46], [-0.131, 0.14, 0.13, -0.017, 0.79, 0.82], [-0.058, 0.174, 0.162, -0.013, 0.77, 0.98], [0.037, 0.186, 0.18, 0, 0.75], [0.127, 0.178, 0.163, 0.021, 0.79], [0.177, 0.145, 0.137, 0.022, 0.84], [0.205, 0.092, 0.089, 0.024, 0.9], [0.214, 0, 0, 0.025]];
    n.loft(e, r, 32), n.ov(s, -i * 0.133, -0.017, -0.052, 0.071, 0.128, 0.099, i * 0.39), n.ov(e, -i * 0.137, -8e-3, -0.039, 0.072, 0.123, 0.094, i * 0.39), n.loft(Hn, [[-0.246, 2e-3, 2e-3, 0, 0.9, 0.28], [-0.246, 0.099, 0.099, 0, 0.85, 0.6], [-0.232, 0.119, 0.117, 0, 0.85], [-0.156, 0.124, 0.124, 0, 0.85], [-0.138, 0.109, 0.104]], 20);
    for (let a of [-0.241, -0.158]) n.loft(a < -0.2 ? s : t, [[a, 0.118, 0.118, 0, 0.86], [a + 9e-3, 0.125, 0.125, 0, 0.86], [a + 0.017, 0.12, 0.12, 0, 0.86]], 20);
    n.ov(Ti, 0, -0.195, 0.123, 0.073, 0.036, 6e-3, 0, 16, 7), n.tube(t, [[-0.045, -0.2, 0.13], [0, -0.18, 0.13], [0.045, -0.2, 0.13]], [2e-3, 9e-3, 2e-3], 5);
    for (let a of [-1, 1]) {
      let o = (c, l, h) => {
        let u = c * 5 + 1, d = Math.floor(u), f = r[d], g = r[d + 1];
        return [a * (cn(f[1], g[1], u - d) + h), cn(f[0], g[0], u - d), cn(f[3], g[3], u - d) + l];
      };
      n.shell(3, 15, (c, l) => [...o(l, (c - 0.5) * 9e-3, 4e-4 + 1e-3 * je(c * Kt)), s], false);
      for (let c = 0; c < 10; c++) {
        let l = c * 0.079 + 0.093;
        n.shell(1, 1, (h, u) => [...o(l + u * 0.035, 9e-3 + h * 2e-3, 1e-3), Wt(e, 1.66)], false);
      }
    }
    for (let a = -1; a <= 1; a++) n.tube(e === "#ded9d8" || e === "#f7b327" ? Ti : Hn, [[a * 0.033 - 0.02, 3e-3, 0.182], [a * 0.033, 0.046, 0.182], [a * 0.033 + 0.016, 0.087, 0.179]], [1e-3, 0.014, 1e-3], 6);
    return n;
  }
  function o_(i, e, t, n, s) {
    let r = new jt();
    r.loft(t, [[0.62, 1e-3, 1e-3], [0.619, 0.269, 0.185, 0, 0.78], [0.721, 0.289, 0.199, 0, 0.76], [0.856, 0.27, 0.201, 0, 0.82], [0.95, 0.244, 0.19, 0, 0.89]], 26), r.loft(Hn, [[0.882, 0.265, 0.209, 0, 0.83, 0.8], [0.908, 0.265, 0.21, 0, 0.83], [0.977, 0.25, 0.202, 0, 0.84], [0.984, 0.212, 0.157]], 28);
    for (let a of [0.891, 0.965]) r.loft(n, [[a, 0.267 - (a - 0.89) * 0.16, 0.212 - (a - 0.89) * 0.12, 0, 0.82], [a + 0.011, 0.267 - (a - 0.89) * 0.16, 0.212 - (a - 0.89) * 0.12, 0, 0.82]], 28);
    for (let a of [-1, 1]) r.tube(e, [[a * 0.146, 0.814, 0], [a * 0.228, 0.422, 0.058], [a * 0.301, 0.111, -0.033]], [0.125, 0.099, 0.071], 14, 10), r.tube(t, [[a * 0.128, 0.815, 0], [a * 0.179, 0.671, 0.028], [a * 0.202, 0.538, 0.042]], [0.163, 0.161, 0.162], 16), r.tube(n, [[a * 0.197, 0.576, 0.041], [a * 0.202, 0.538, 0.042], [a * 0.203, 0.535, 0.042]], [0.166, 0.166, 3e-3], 16), r.tube(n, [[a *
    0.248, 0.889, 0.058], [a * 0.296, 0.745, 0.115], [a * 0.335, 0.548, 0.136], [a * 0.333, 0.541, 0.132]], [0.017, 0.025, 0.026, 3e-3], 8), r.tube(Hn, [[a * 0.271, 0.262, 8e-3], [a * 0.296, 0.124, -0.027]], 0.084, 12), r.ov(t, a * 0.301, 0.084, 0.047, 0.101, 0.083, 0.179), r.ov(n, a * 0.301, 0.029, 0.047, 0.107, 0.029, 0.18), r.ov(Ti, 0, 0.933, a * 0.21, 0.085, 0.032, 7e-3), r.tube(n, [[-0.048, 0.93,
    a * 0.218], [0, 0.953, a * 0.218], [0.048, 0.93, a * 0.218]], [3e-3, 0.01, 3e-3]);
    r.mesh(i, s);
  }
  function l_(i, e, t, n, s, r, a) {
    let o = ai(i), c = ai(i), l = ai(i), h = new jt(), u = new jt();
    if (h.loft(e, [[-0.16, 5e-3, 5e-3], [-0.133, 0.105, 0.11], [-0.072, 0.162, 0.154], [0.01, 0.183, 0.177], [0.093, 0.176, 0.162], [0.151, 0.155, 0.148], [0.192, 0.142, 0.139], [0.235, 0.142, 0.142], [0.285, 0.132, 0.134], [0.364, 0.098, 0.101], [0.398, 0.088, 0.089], [0.435, 0.056, 0.057], [0.457, 1e-3, 1e-3]], 20), u.loft(e, [[-0.109, 2e-3, 2e-3], [-0.097, 0.047, 0.047], [-0.068, 0.082, 0.082],
    [-0.035, 0.104, 0.101], [0, 0.109, 0.111], [0.077, 0.128, 0.129], [0.139, 0.129, 0.125], [0.247, 0.105, 0.105], [0.345, 0.081, 0.08], [0.395, 0.08, 0.077], [0.41, 1e-3, 1e-3]], 18), s === 1) {
      let d = Wt(e, 0.24);
      for (let [f, g, _] of [[0.16, 0.033, 0.155], [0.215, 0.012, 0.146]]) h.loft(d, [[f, _, _], [f + g, _ - 3e-3, _ - 3e-3]], 20);
      for (let f = 0; f < 12; f++) {
        let g = f * Kt / 6;
        h.shell(4, 3, (_, m) => {
          let p = cn(1e-3, 0.13, m), T = g + 0.21 * m + 2 * p * (_ - 0.5);
          return [je(T) * cn(0.179, 0.154, m), 0.094 + 0.071 * m, dt(T) * cn(0.165, 0.15, m), d];
        }, false);
      }
    }
    return t === "#1454ef" && (h.loft("#101737", [[0.286, 0.132, 0.135], [0.295, 0.134, 0.135], [0.35, 0.115, 0.117], [0.403, 0.102, 0.109], [0.432, 0.08, 0.086], [0.446, 0.038, 0.031], [0.449, 2e-3, 1e-3]], 20), u.loft("#101737", [[-0.111, 1e-3, 1e-3], [-0.097, 0.057, 0.057], [-0.064, 0.097, 0.097], [-0.029, 0.11, 0.11], [0.014, 0.116, 0.117], [0.031, 0.12, 0.12], [0.043, 0.114, 0.114]], 18), h.loft(
    "#016eea", [[0.307, 0.131, 0.132], [0.318, 0.129, 0.13]], 20)), h.mesh(o, r), u.mesh(c, r), a_(s, t, n).mesh(l, a), { s, upper: o, lower: c, fist: l };
  }
  function c_(i, e) {
    let t = i.geometry, n = t.getAttribute("position"), s = t.getAttribute("normal"), r = n.array.slice(), a = s.array.slice(), o = [], c = [], l = new Cn(), h = new Cn(), u = new rn(), d = new Cn(0, 0.9, 0);
    for (let f = 0; f < n.count; f++) {
      let g = n.getY(f);
      g < 0.478 && (o.push(f), c.push(1 - Vn((g - 0.083) / 0.395)));
    }
    return n.setUsage(No), s.setUsage(No), () => {
      u.copy(e.quaternion).invert();
      for (let f = 0; f < o.length; f++) {
        let g = o[f], _ = g * 3, m = c[f];
        l.fromArray(r, _), h.copy(l).multiply(e.scale).add(d).sub(e.position).applyQuaternion(u).divide(e.scale), l.lerp(h, m), n.setXYZ(g, l.x, l.y, l.z), l.fromArray(a, _), h.copy(l).divide(e.scale).applyQuaternion(u).multiply(e.scale), l.lerp(h, m).normalize(), s.setXYZ(g, l.x, l.y, l.z);
      }
      n.needsUpdate = true, s.needsUpdate = true;
    };
  }
  function nd(i, e, t, n) {
    i.position.copy(e);
    let s = t.clone().sub(e);
    i.scale.y = s.length() / n, i.quaternion.setFromUnitVectors(jg, s.normalize());
  }
  var Vn = (i) => {
    let e = Ji(i);
    return e * e * (3 - 2 * e);
  };
  // Las cámaras componen sus planos sobre estas marcas. Stage coloca
  // en ellas las mismas dos mallas articuladas que usa el combate.
  function castMark(){
    return {root:new mn(),pelvis:{visible:true},acting:null}
  }
  var Xo = class {
    scene = new dr();
    camera = new Nt(35, 1, 0.045, 65);
    renderer;
    arena = new Br(0);
    hero = castMark();
    foe = castMark();
    index = 0;
    arenaId = 0;
    time = 0;
    lastSize = "";
    quality = 1;
    reduced = false;
    constructor(e, t = 1) {
      this.renderer = new zo({ canvas: e, antialias: t > 0, alpha: false, powerPreference: "high-performance" }), this.scene.background = new Ce(330521), this.scene.fog = new ur(396578, 0.042), this.scene.add(this.arena.root, this.hero.root, this.foe.root, new Mr(14478079, 16755884, 1.4));
      let n = (c, l, h, u, d) => {
        let f = new wr(u, d);
        f.position.set(c, l, h), this.scene.add(f);
      };
      n(-3, 5, 3, 16772572, 2.25), n(4, 2, -2, 6807551, 3.1), n(-3, 2, -4, 16734581, 2.85), this.hero.root.rotation.y = Math.PI;
      let s = document.createElement("canvas");
      s.width = s.height = 128;
      let r = s.getContext("2d"), a = r.createRadialGradient(64, 64, 0, 64, 64, 64);
      a.addColorStop(0, "#010411ed"), a.addColorStop(0.46, "#01041199"), a.addColorStop(1, "#01041100"), r.fillStyle = a, r.fillRect(0, 0, 128, 128);
      let o = new ki(s);
      this.contactShadows=[]
      for (let [c, l] of [[-0.24, 1.22], [0, 0]]) {
        let h = new yt(new Ft(2, 1.2), new ni({ map: o, transparent: true, depthWrite: false }));
        h.rotation.x = -Math.PI / 2, h.position.set(c, 0.012, l), this.scene.add(h);this.contactShadows.push(h)
      }
    }
    select(e, t = Math.floor(e / 6)) {
      this.index = e, this.arenaId !== t && (this.scene.remove(this.arena.root), this.arena.dispose(), this.arenaId = t, this.arena = new Br(t), this.scene.add(this.arena.root));
    }
    pose(e, t, n, s) {
      let { action: r, side: a, special: o, high: c } = e, l = Math.min(1, (e.t + n) / Math.max(1, e.duration)), h = "idle";
      return s ? h = "win" : r === "hit" ? (h = "punch", l *= 0.28) : r === "recover" ? (h = "punch", l = 0.28 + 0.72 * l) : r === "wind" ? h = "wind" : r === "feint" ? (h = "wind", l = 0.56 * Math.sin(l * Math.PI)) : r === "stun" ? (h = l > 0.53 ? "stun" : "hurt", l = l > 0.53 ? (l - 0.53) / 0.47 : l / 0.53) : r === "dodge" ? h = a === 0 ? "duck" : "dodge" : r === "guard" || !t && r === "idle" &&
      c ? h = "guard" : r === "down" && (h = "down", l = Math.min(1, (e.t + n) / 36)), { contact: t ? [0.045 + a * 0.093, c ? 1.9 : 1.34, o ? 0.27 : 0.36] : [-0.37 + a * 0.081, c ? 1.58 : 1.1, 1.01], time: this.time, action: h, side: (t ? -1 : 1) * a, low: !c, t: l, fatigue: 1 - e.hp / e.maxHp, special: o };
    }
    draw(e, t, n = 0) {
      let s = innerWidth, r = innerHeight, a = s / r, o = s + "/" + r + "/" + this.quality + "/" + devicePixelRatio, c = this.camera, l = this.hero, h = this.foe;
      if (o !== this.lastSize && (this.lastSize = o, c.aspect = a, this.renderer.setPixelRatio(Math.min([0.75, 1, 1.5][this.quality], devicePixelRatio, [480, 1080, 1440][this.quality] / r)), this.renderer.setSize(s, r, false)), this.time += Math.min(0.075, e) * (this.reduced ? 0.35 : 1), !this.inGym&&this.arena.update(this.time, this.quality, this.reduced),
      l.root.visible = !!t, t) {
        c.clearViewOffset();
        let u = Math.max(0, 1.24 - a), d = t.state === "count" ? Math.min(1, t.timer / 42) : 0, f = this.reduced ? 0 : d * d * (3 - 2 * d);
        c.fov = 32 + u * 29, c.position.set(0.04 + f * 0.95, 2.29 + f * 0.9, 4.12 + f * 1.5), c.lookAt(0, 1.64 - 0.68 * f, 0), h.root.rotation.y = -0.12, h.root.position.set(0.05, 0, 0), l.root.scale.setScalar(0.785), l.root.position.set(-0.39, -0.018, 1.26), h.root.scale.setScalar(1);
        const ring=t.state==="fight"?t.ring:null
        if(ring){
          l.root.scale.setScalar(1);h.root.rotation.y=0
          c.position.set(-2.33,2.33,3.45);c.lookAt(0,1.46,.88);c.fov=41+u*27
        }
        if(!t.bag&&!t.duel)h.acting=this.pose(t.enemy,false,n,t.winner === "enemy")
        if(!t.bag&&!t.duel)l.acting=this.pose(t.player,true,n,t.winner === "player")
      } else {
        let u = a < 0.92;
        c.fov = 34, c.position.set(0, 1.87, 2.96 + (u ? 0.42 : 0)), c.lookAt(0, u ? 1.64 : 1.786, 0), c.setViewOffset(s, r, -s * (u&&ke!=="home" ? 0.14 : 0.235), u&&ke==="home"?.072*r:0, s, r), h.root.position.set(0, 0, 0), h.root.rotation.y = -0.4 + (this.reduced ? 0 : 0.07 * Math.sin(this.time * 0.75)), h.acting={time:this.time,action:"idle",side:1,t:0};
      }
      this.previewHero=!t&&ke!=="select"&&!(ke==="chapters"&&Ci.querySelector(".chapter-file"))
      this.cima=t?Number(!!t.duel?.title):Number(ke==="chapters"&&!!JuegosTV.cartel[this.index]?.campaign)
      if(!t)h.acting.cima=this.cima
      this.previewLocker=this.previewHero&&ke==="locker"
      this.harbor=Y.harbor!==false&&!story.cut?.beforeSunrise
      story.stage.previewBag=previewTrainingRoom()&&!t
      if(story.stage.previewBag){
        c.fov=47;c.position.set(.12,1.82,3.26);c.lookAt(0,1.54,0)
      }
      c.updateProjectionMatrix(), story.stage.breathing=!!t?.breathing,story.stage.player=t?.player, story.stage.state=t, story.stage.subframe=n, story.render(this,!!t&&ke==="fight");
      // Reveal only a frame that was drawn with the decoded face and hair.
      if(!artShown&&clubArt.ready){jc.style.opacity="";artShown=true}
    }
  };
  var kc = ["Puerto Sur", "Distrito Neón", "Gran Coliseo"], qo = { bagDummy:["Muñeco de práctica","Training dummy"],bagMenu:["Bolsa pesada","Heavy bag"],bag:["Bolsa libre","Free training"],bagDrill:["Precisión · 60 s","Precision · 60 s"], campaign: ["Campaña", "Career"], arcade: ["Arcade", "Arcade"], training: ["Entrenamiento", "Training"], trial: ["Contrarreloj", "Time attack"], tutorial: ["Tutorial", "Tutorial"], practice: ["Sparring", "Sparring"], options: ["Ajustes", "Settings"], board: ["Clasificación", "Rankings"], exit: ["Salir", "Exit"], credits: ["Crédit\
os", "Credits"], cam: ["Webcam", "Webcam"], mute: ["Sonido", "Sound"], full: ["Pantalla completa", "Full screen"], lang: ["Idioma", "Language"], rules: ["Combate", "Fight"], access: ["Accesibilidad", "Accessibility"], audio: ["Audio y video", "Audio and video"], keys: ["Controles", "Controls"], back: ["Volver", "Back"], next: ["Continuar", "Continue"], fight: ["Pelear", "Fight"], begin: ["Empezar",
  "Start"], resume: ["Reanudar", "Resume"], menu: ["Menú principal", "Main menu"], restart: ["Reiniciar", "Restart"], pause: ["Pausa", "Pause"], replay: ["Repetición", "Replay"], rematch: ["Revancha", "Rematch"], win: ["Victoria", "Victory"], lose: ["Derrota", "Defeat"], draw: ["Empate", "Draw"], score: ["Puntos", "Points"], round: ["Asalto", "Round"], rounds: ["Asaltos", "Rounds"], length: ["Du\
ración", "Length"], diff: ["Dificultad", "Difficulty"], speed: ["Velocidad", "Speed"], easy: ["Inicial", "Rookie"], normal: ["Clásica", "Classic"], expert: ["Experta", "Expert"], rise: ["Levantarse", "Get up"], hold: ["Mantener", "Hold"], tap: ["Pulsar", "Tap"], big: ["Texto grande", "Large text"], contrast: ["Alto contraste", "High contrast"], motion: ["Reducir movimiento", "Reduce motion"], flashes: [
  "Destellos", "Flashes"], hints: ["Guía de esquiva", "Dodge guide"], captions: ["Avisos de sonido", "Sound captions"], vibe: ["Vibración", "Vibration"], simplified: ["Mando simplificado", "Simple gamepad"], touch: ["Botones táctiles", "Touch controls"], toggle: ["Guardia de un toque", "Toggle guard"], rayMode: ["Trazado de rayos", "Ray tracing"], quality: ["Detalle gráfico", "Graphics quality"], low: ["Bajo", "Low"], mid: ["Medio", "Medi\
um"], high: ["Alto", "High"], meter: ["FPS y webcam", "FPS and webcam"], volume: ["Volumen general", "Master volume"], music: ["Música", "Music"], fx: ["Efectos", "Effects"], deadzone: ["Zona muerta", "Stick dead zone"], sens: ["Sensibilidad", "Sensitivity"], on: ["Sí", "On"], off: ["No", "Off"], movement: ["Movimiento", "Move"], pattern: ["Secuencias", "Patterns"], arena: ["Sede", "Venue"], circuit: [
  "Circuito", "Circuit"], rival: ["Rival", "Opponent"], boss: ["Campeón", "Champion"], choose: ["Elegí rival", "Choose opponent"], trainHead: ["Aprendé el ritmo", "Find your rhythm"], tutDesc: ["Leé la señal, esquivá y respondé. Practicá con cuatro objetivos guiados.", "Read the cue, dodge and answer. Practice with four guided goals."], sparDesc: ["Repetí un ataque en cámara lenta o aprend\
é los patrones de cualquier rival.", "Repeat a move in slow motion or learn any opponent’s patterns."], trialInfo: ["Ganale por KO o KOT antes de la campana.", "Win by KO or TKO before the bell."], done: ["Liga conquistada", "League complete"], nextFight: ["Siguiente combate", "Next fight"], history: ["Historial de defensa", "Defense history"], precision: ["Precisión", "Accuracy"], received: [
  "Recibidos", "Hits taken"], evade: ["Esquivas", "Dodges"], counter: ["Contras", "Counters"], landed: ["Conectados", "Landed"], points: ["Decisión por puntos", "Points decision"], time: ["Tiempo agotado", "Time up"], team: ["Diseño y producción original", "Original design and production"], thanks: ["Personajes, estadios, música y animación creados para Pulso.", "Characters, arenas, music and\
 animation created for Pulso."], close: ["Sesión cerrada. Ya podés cerrar la pestaña.", "Session ended. You can close this tab."], guide: ["Ayuda", "Help"], now: ["¡Ahora!", "Now!"], watch: ["Atención", "Watch"], fake: ["Finta", "Feint"], attack: ["¡Atacá!", "Strike!"], star: ["Especial", "Special"], duck: ["Abajo", "Duck"], guard: ["Guardia", "Guard"], left: ["Izquierda", "Left"], right: [
  "Derecha", "Right"], stand: ["Mantené un control para levantarte", "Hold a control to get up"], repeat: ["Pulsá diez veces para levantarte", "Tap ten times to get up"], rest: ["Descanso", "Break"], opening: ["Campana", "Bell"], blocked: ["Bloqueo", "Blocked"], hit: ["Impacto", "Impact"], dodge: ["Esquiva", "Dodge"], skip: ["Saltar", "Skip"], again: ["Repetir", "Repeat"], complete: ["¡Objetivos\
 cumplidos!", "All goals complete!"], keysHead: ["Elegí una acción y pulsá la nueva tecla. Esc cancela.", "Choose an action and press a new key. Esc cancels."], waitKey: ["Pulsá una tecla", "Press a key"], reset: ["Restablecer teclas", "Reset keys"], pad: ["Mando", "Gamepad"], mouse: ["Ratón", "Mouse"], padInfo: ["X / Y golpean. LB cambia a bajos. A o RB especial.", "X / Y punch. LB switches \
to body. A or RB special."], simpleInfo: ["A / B altos. X / Y bajos. RB especial.", "A / B high. X / Y body. RB special."], directions: ["Stick o cruceta para esquivar y agacharte. Arriba o RT para guardia. Start pausa.", "Stick or D-pad to dodge and duck. Up or RT to guard. Start pauses."], mouseInfo: ["Clic izquierdo y derecho para golpear. Shift cambia a bajos. Rueda presionada para especial.",
  "Left and right click to punch. Shift switches to body. Middle click for special."], pauseInfo: ["Esc pausa o vuelve. En práctica, Espacio adelanta el descanso.", "Esc pauses or goes back. In practice, Space advances the break."], link: ["Activar webcam", "Enable webcam"], stopCam: ["Apagar cámara", "Turn camera off"], calibrate: ["Calibrar", "Calibrate"], mirror: ["Vista en pelea", "In-game previ\
ew"], privacy: ["La imagen se procesa en tu equipo. Sin micrófono ni grabación. Conectá la PC a la TV o al proyector y usá pantalla completa.", "Images stay on your device. No microphone or recording. Connect your PC to the TV or projector and enter full screen."], request: ["Esperando permiso…", "Waiting for permission…"], ready: ["Lista", "Ready"], playCam: ["Jugar con cámara", "Play wi\
th camera"], disconnected: ["Mando desconectado", "Gamepad disconnected"], unavailable: ["Pantalla completa no disponible. Probá F11.", "Full screen unavailable. Try F11."], local: ["Guardado local no disponible. Se conserva esta sesión.", "Storage unavailable. Saved for this session."], recovered: ["Perfil dañado. Se restauraron los valores iniciales.", "Damaged profile. Defaults restored."], empty: [
  "Terminá tu primera pelea para registrar un resultado.", "Finish your first fight to record a result."], navigate: ["Mover", "Navigate"], accept: ["Elegir", "Select"], replayFail: ["La repetición no coincide con esta versión.", "Replay does not match this build."], minimum: ["Aviso mínimo", "Minimum cue"], summary: ["Resultados", "Results"], closePractice: ["Cerrar práctica", "Finish practi\
ce"], none: ["Todavía no hubo ataques.", "No incoming strikes yet."], grade: ["Marca", "Score"], finished: ["Fin del asalto", "Round over"], slow: ["Cámara lenta", "Slow motion"], record: ["Récord local", "Local record"], winshort: ["V", "W"], lossshort: ["D", "L"], drawshort: ["E", "D"], practiceAgain: ["Volver a entrenar", "Train again"], nextRound: ["Ver asalto", "Watch round"], tut1: ["Cuan\
do aparezca la flecha, mantené la guardia.", "When the arrow appears, hold guard."], tut2: ["Esperá «¡Ahora!» y esquivá a la derecha.", "Wait for “Now!” and dodge right."], tut3: ["Esquivá y golpeá apenas veas «¡Atacá!».", "Dodge and punch as soon as you see “Strike!”."], tut4: ["Esperá una apertura y conectá el especial.", "Precision earns stars. Use your special."], tutEarly: [
  "Fue temprano. Esperá a que se llene la barra.", "Too early. Wait for the gauge to fill."], camTip: ["Tocá las zonas con la mano y volvé al centro.", "Reach into each zone, then return to center."], attackHint: ["Altos", "High"], bodyHint: ["Bajos", "Body"], assistText: ["Peleas nuevas", "New fights"], clockMsg: ["Un asalto", "One round"], any: ["Todas", "All"], focus: ["Foco perdido", "Focus\
 lost"], webgl: ["WebGL 2 no está disponible. Activá la aceleración gráfica y reiniciá el navegador.", "WebGL 2 unavailable. Enable hardware acceleration and restart the browser."], restore: ["Se perdió la imagen 3D. Esperando al navegador…", "3D context lost. Waiting for your browser…"], opCover: ["Cubre", "Covers"], zone: ["Zona", "Zone"], fade: ["Ocultar", "Hide"], show: ["Mostrar", "\
Show"], live: ["En vivo", "Live"], cameraZoom: ["Encuadre", "Zoom"], chooseMode: ["Elegí modalidad", "Select mode"], closeReplay: ["Cerrar repetición", "End replay"], pauseDesc: ["Las reglas de combate se aplican en la próxima pelea.", "Fight rules take effect next match."], scoreReset: ["Nueva campaña", "New campaign"], yesReset: ["¿Volver al primer rival? Conservás tu historial.", "Restart\
 at the first rival? Your record stays."], last: ["Última pelea", "Last fight"] }, ad = [["Alto izquierdo", "High left"], ["Alto derecho", "High right"], ["Bajo izquierdo", "Body left"], ["Bajo derecho", "Body right"], ["Esquiva izquierda", "Dodge left"], ["Esquiva derecha", "Dodge right"], ["Agacharse", "Duck"], ["Guardia", "Guard"], ["Especial", "Special"]];
  var h_ = { cup: "M6 3h12v5c0 5-3 7-6 7S6 13 6 8Z M6 5H2q0 7 5 7M18 5h4q0 7-5 7M12 15v5m-5 1h10", arcade: "M8 10v6m-3-3h6m4 1h.1m2.9-3h.1M9 18l-3 2q-5 3-4-5L3 9q1-4 5-4h8q4 0 5 4l1 6q1 8-4 5l-3-2Z", train: "M2 9v6M5 6v12M8 8v8m0-4h8m0-4v8m3-10v12m3-9v6", clock: "M13 2h-2m1 0v3m7 2 2-2M12 9v4l3 2M4 13a8 8 0 1 1 16 0 8 8 0 1 1-16 0", book: "M3 5q4-2 9 1 5-3 9-1v14q-4-2-9 1-5-3-9-1ZM12 6v14", cam: "\
M3 5h12v14H3q-1 0-1-2V7q0-2 1-2ZM15 10l7-4v12l-7-4", gear: "M10 2h4l.8 2.6 2.1.9 2.5-1.2 2.1 3.6-2 2v3.9l2 2-2.1 3.6-2.5-1.1-2.1 1L14 22h-4l-.8-2.7-2.2-1-2.5 1.1-2.1-3.6 2-2V10l-2-2.1 2.1-3.6L7 5.5l2.2-.9ZM12 8.6a3.4 3.4 0 1 0 .01 0", sound: "M3 9h4l5-5v16l-5-5H3ZM16 9q3 3 0 6m3-9q6 6 0 12", mute: "M3 9h4l5-5v16l-5-5H3ZM16 9l6 6m0-6-6 6", full: "M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6", board: "M3 20V\
10h6v10m0 0V4h6v16m0 0v-7h6v7ZM3 20h18", exit: "M11 3H3v18h8m-2-9h13m-4-4 4 4-4 4", next: "M6 5l6 7-6 7m8-14 6 7-6 7", back: "M11 5l-7 7 7 7M4 12h17", replay: "M3 11a9 9 0 1 1 2 7M3 5v6h6m2-3 5 4-5 4Z", play: "M6 4l14 8-14 8Z", pause: "M8 5v14m8-14v14", globe: "M2 12h20M12 2C6 7 6 17 12 22 18 17 18 7 12 2ZM12 2a10 10 0 1 0 .01 0", check: "M4 12l6 6L21 5", left: "M15 5l-7 7 7 7", right: "M9 5l7 7-7\
 7", up: "M5 15l7-7 7 7", down: "M5 9l7 7 7-7", info: "M12 2a10 10 0 1 0 .01 0M12 11v6m0-10v.1" }, oi = (i) => '<svg class="ico" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.1"><path d="' + h_[i] + '"/></svg>', od = document.querySelector("#clubBoot .wordmark").outerHTML;
  // Physical left/right, like the face buttons and mouse. The punch code
  // is resolved before recording so existing replays need no new inputs.
  function puStickPunch(x,y,body){
    const h=Math.abs(x),v=Math.abs(y)
    if(h<v*.47)return 0
    const first=v<h*.47?3:y<0?5:body?9:7
    return puPunch(first+Number(x>0),body,false)
  }
  function puStandardStick(pad){
    return pad?.mapping==="standard"&&Number.isFinite(pad.axes[2])&&Number.isFinite(pad.axes[3])
  }
  const puPadKeys=[["X","Y","LB+X","LB+Y","←","→","↓","RT","A"],["A","B","X","Y","←","→","↓","RT","RB"]]
  function puPadKey(i){return puPadKeys[+!!Y.easy][i]}
  function puPadPunch(bits,stick){
    const low=!!(bits&12),right=!!(bits&10),kind=bits&~15
    if(!stick||!kind)return puPadKey((low?2:0)+Number(right))
    const arrow=kind===512?right?"→":"←":kind===1024?right?"↗":"↖":right?"↘":"↙"
    return (low?"LB + ":"")+"RS "+arrow
  }
  const puPads={
    stick:{key:puPadKey,stroke:bits=>puPadPunch(bits,true),stick:true},
    buttons:{key:puPadKey,stroke:bits=>puPadPunch(bits,false),stick:false}
  }
  function puPadHelp(){
    if(Bt.active&&!puStandardStick(Bt.active))
      return cornerText("Mando sin palanca derecha estándar. En la guía y los circuitos, elegí mano y altura con los botones para recibir ayuda.","No standard right stick. In the guide and circuits, use buttons for hand and height with assisted technique.")
    return cornerText("Palanca derecha (RS) · ← → gancho, ↖ ↗ upper, ↙ ↘ overhand. Volvé al centro. LB o LT baja el golpe y cambia el overhand por la diagonal.",
      "Right stick (RS) · ← → hook, ↖ ↗ uppercut, ↙ ↘ overhand. Return to center. LB or LT targets the body and changes overhand to shovel hook.")
  }
  var Fs = (i) => ({ ArrowUp: "↑", ArrowDown: "↓", ArrowRight: "→", ArrowLeft: "←", Space: "SPACE" })[i] || i.replace(/^Key|^Digit/, ""), $o = class {
    constructor(e, t) {
      this.p = e;
      this.command = t;
    }
    p;
    command;
    keyboard = 0;
    pad = 0;
    cam = 0;
    latched = 0;
    last = 0;
    pending = 0;
    taps = /* @__PURE__ */ new Map();
    punchMods = new Set();
    active = null;
    usingPad=false;
    stickArmed=false;
    stickHit=0;
    get padMode(){return this.usingPad&&this.active?(puStandardStick(this.active)?"stick":"buttons"):""}
    clear() {
      this.stickArmed=false
      this.stickHit=0
      this.punchMods.clear(), this.taps.clear(), this.cam = this.keyboard = this.pad = this.latched = this.last = this.pending = 0;
    }
    key(e, t) {
      let n = this.p.keys.indexOf(e);
      return n === -1 ? false : (t ? (this.keyboard |= 1 << n, this.pending |= 1 << n) : this.keyboard &= ~(1 << n), true);
    }
    tick() {
      let e = this.keyboard | this.cam | this.pending;
      for (let t of this.taps.values()) e |= t;
      const manual=e&(15|Ge.Special|Ge.Feint)
      if(!manual&&!(this.pad&(15|Ge.Special|Ge.Feint)))e|=this.stickHit
      // A pad without standard stick axes can still follow every mitt.
      // Never supply a technique to a keyboard, touch or camera punch.
      if(!manual&&(this.pad&15)&&Je.status!=="ready"&&!qe?.playback){
        const b=qe?.f?.bag,c=b?.circuit
        if(b?.guide&&!b.guide.demo){
          e|=b.guide.bits&~15
          b.guide.padHelp=!!(b.guide.bits&~15)
        }
        else if(c?.goal?.technique&&!puStandardStick(this.active)){
          e|=c.goal.technique
          c.padHelp=true
        }
      }
      this.stickHit=0
      e|=this.pad
      return this.pending = 0, this.p.toggle && (e & Ge.Guard && !(this.last & Ge.Guard) && (this.latched ^= Ge.Guard), (e & (qe?.f?.bag?.circuit?15:127) || e & 256) && (this.latched = 0), this.last = e, e = e & ~Ge.Guard | this.latched), e;
    }
    prev = 0;
    poll(e) {
      let t = Array.from(navigator.getGamepads?.() || []), n = this.active ? t.find((d) => d?.index === this.active?.index) : t.find(Boolean);
      if (!n) {
        this.usingPad=this.stickArmed=false;this.stickHit=0
        this.active && this.command("disconnected"), this.prev = this.pad = 0, this.active = null;
        return;
      }
      this.active = n;
      let s = (d) => !!n.buttons[d]?.pressed, r = n.axes[0] || 0, a = n.axes[1] || 0, o = this.p.deadzone, c = [s(12) || a < -o, s(13) || a > o, s(14) || r < -o, s(15) || r > o], h = [...c, s(0), s(1), s(9), s(8)].reduce((d, f, g) => f ? d | 1 << g : d, 0), u = h & ~this.prev;
      if(u)this.usingPad=true
      if(!e){this.stickArmed=false;this.stickHit=0}
      if (this.prev = h, this.pad = 0, e) {
        if (u & 64) {
          this.command("pause");
          return;
        }
        let d = s(4) || s(6), f = this.p.easy;
        this.pad = (c[0] || s(7) ? 128 : 0) | (c[1] ? 64 : 0) | (c[2] ? 16 : 0) | (c[3] ? 32 : 0), f ? this.pad |= (s(0) ? 1 : 0) | (s(1) ? 2 : 0) | (s(2) ? 4 : 0) | (s(3) ? 8 : 0) | (s(5) ? 256 : 0) : this.pad |= (s(2) ? d ? 4 : 1 : 0) | (s(3) ? d ? 8 : 2 : 0) | (s(0) || s(5) ? 256 : 0) | (s(1) ? 128 : 0);
        if(s(11)&&qe?.f?.opts.amague)this.pad|=Ge.Feint
        if(this.pad)this.usingPad=true
        const fight=qe?.f,bag=fight?.bag
        if(!puStandardStick(n)||qe?.playback||fight?.state!=="fight"||Je.status==="ready"||
           impactReel.view||bag?.guide?.demo||bag?.circuit?.resting||s(11)||this.pad&(15|Ge.Special)){
          this.stickArmed=false;this.stickHit=0
        }else{
          const x=n.axes[2],y=n.axes[3],travel=Math.hypot(x,y)
          // A single excursion yields at most one punch, including a
          // return through another sector. Cancel if it started in pause.
          if(travel<=Math.min(o,.36))this.stickArmed=true
          else if(this.stickArmed&&travel>=.62+.4*o){
            this.stickArmed=false
            this.stickHit ||= puStickPunch(x,y,d)
            if(this.stickHit)this.usingPad=true
          }
        }
      } else if (u) {
        for (let [d, f] of ["up", "down", "left", "right", "ok", "back", "ok", "back"].entries()) if (u & 1 << d) {
          this.command(f);
          break;
        }
      }
    }
    rumble(e) {
      if (this.p.haptics) try {
        this.active?.vibrationActuator?.playEffect("dual-rumble", { duration: 90, strongMagnitude: e, weakMagnitude: 0.3 })?.catch(() => {
        });
      } catch {
      }
    }
  };
  var Gc = [{ 1: "Alto izq.", 2: "Alto der.", 4: "Bajo izq.", 8: "Bajo der.", 16: "Esquiva izq.", 32: "Esquiva der.", 64: "Agacharse", 128: "Guardia", 256: "Especial" }, { 1: "High left", 2: "High right", 4: "Low left", 8: "Low right", 16: "Dodge left", 32: "Dodge right", 64: "Duck", 128: "Guard", 256: "Special" }], Ki = [{ align: "Ubicá la cámara de frente y dejá espacio para los brazos. Pulsá Ca\
librar y centrate en la silueta. Dejá los círculos libres.", calibrating: "Mantené las manos cerca del pecho y quedate quieto al final de la cuenta.", ready: "Probá cada círculo con la mano. Volvé al centro entre gestos. Para aceptar, mantené los dos ALTOS durante 1,2 s.", guide: "De arriba abajo, tocá los círculos de alto, bajo y esquiva. El círculo inferior izquierdo activa la agachada. S\
ostené el derecho para cubrirte. La estrella activa el especial.", rise: "Para levantarte, alterná los círculos de golpe. Con recuperación asistida podés mantener la guardia.", confirm: "Mantené ambos ALTOS para aceptar", center: "AL CENTRO", still: "QUIETO", ok: "ACEPTAR", clear: "DESPEJÁ LOS CÍRCULOS", error: "No se pudo iniciar la cámara. Revisá los permisos y cerrá otras apps que la us\
en.", disconnect: "Se interrumpió la cámara. Reconectala y calibrá de nuevo.", insecure: "El navegador bloqueó la cámara. Abrí el HTML en un navegador de escritorio o desde localhost." }, { align: "Face the camera with room to reach both sides. Select Calibrate and line up with the outline. Leave the circles empty.", calibrating: "Keep your hands close to your chest. Hold still as the countd\
own ends.", ready: "Try each circle with your hand. Return to center between gestures. To confirm, hold both HIGH targets for 1.2 s.", guide: "On each side, reach high, low or dodge in that order. Reach bottom left to duck, hold bottom right to guard. Reach the star for a special.", rise: "To rise, alternate punches. With assisted recovery you can hold guard.", confirm: "Hold both HIGH targets to \
confirm", center: "CENTER UP", still: "STILL", ok: "CONFIRM", clear: "CLEAR THE CIRCLES", error: "Camera could not start. Check permissions and close other apps using it.", disconnect: "Camera interrupted. Reconnect and calibrate again.", insecure: "Camera blocked. Open the HTML in a desktop browser or from localhost." }], hn = 160, Gn = 90, ld = hn * Gn, Pn = 4, zc = 4e3, u_ = 960, Yo = (i, e, t) => Math.
  max(e, Math.min(i, t)), li = (i, e, t, n, s, r) => {
    let a = [];
    for (let o = t - 9; o <= t + 9; o++) for (let c = e - 9; c <= e + 9; c++) (c - e) ** 2 + (o - t) ** 2 <= 81 && a.push((o * hn + c) * 4);
    return { key: i, cx: e, cy: t, group: n, label: [s, r], samples: new Uint16Array(a), power: 0, frames: 0, hot: false };
  }, d_ = () => [li(1, 41, 15, 0, "ALTO", "HIGH"), li(2, 119, 15, 1, "ALTO", "HIGH"), li(4, 37, 36, 0, "BAJO", "LOW"), li(8, 123, 36, 1, "BAJO", "LOW"), li(16, 35, 57, 0, "←", "←"), li(32, 125, 57, 1, "→", "→"), li(64, 42, 78, 0, "↓", "↓"), li(128, 118, 78, 1, "GUARDIA", "GUARD"), li(256, 80, 10, 2, "★", "★")], Os = () => ({ key: 0, last: -1 / 0, release: -1, hot: false, blocked: false }),
  Vc = (i, e) => {
    let t = 0;
    for (let n = 0; n < 511; n++) if (t += i[n], t * 2 >= e) return n - 255;
    return 0;
  }, Hc = class {
    zones = d_();
    lanes = [Os(), Os(), Os()];
    bg = new Float32Array(ld * 4);
    red = new Uint16Array(511);
    green = new Uint16Array(511);
    blue = new Uint16Array(511);
    count = 0;
    confirmSince = -1;
    unlocked = true;
    wasFight = false;
    unstableUntil = -1;
    unstable = false;
    confirm = false;
    confirmProgress = 0;
    lastKey = 0;
    mask = 0;
    reset() {
      this.count = 0, this.bg.fill(0), this.lanes = [Os(), Os(), Os()];
      for (let e of this.zones) e.hot = false, e.power = e.frames = 0;
      this.unstable = this.confirm = this.wasFight = false, this.unstableUntil = this.confirmSince = -1, this.unlocked = true, this.mask = this.lastKey = this.confirmProgress = 0;
    }
    learn(e) {
      let t = this.bg, n = 1 / ++this.count;
      for (let s = 0; s < 4 * ld; s += 4) {
        let r = e[s] - t[s], a = e[s + 1] - t[s + 1], o = e[s + 2] - t[s + 2];
        n !== 1 && (t[s + 3] += (Math.abs((r + 2 * a + o) / 4) - t[s + 3]) * n), t[s] += r * n, t[s + 1] += a * n, t[s + 2] += o * n;
      }
    }
    read(e, t, n = 1, s = true) {
      this.confirm = false;
      const box=story.cam.box;
      if(box.enabled){
        this.mask=0;this.unstable=false;this.confirmProgress=0;this.wasFight=true;
        return;
      }
      let r = this.bg, a = this.red, o = this.green, c = this.blue;
      a.fill(0), o.fill(0), c.fill(0);
      let l = 0;
      for (let T = 1; T < Gn; T += 3) for (let v = 1; v < hn; v += 3) {
        let S = 4 * (T * hn + v);
        a[255 + Math.round(e[S] - r[S])]++, o[255 + Math.round(e[S + 1] - r[S + 1])]++, c[255 + Math.round(e[S + 2] - r[S + 2])]++, l++;
      }
      let h = Vc(a, l), u = Vc(o, l), d = Vc(c, l), f = Yo(n, 0.5, 2), g = 0.108 / f, _ = 0;
      for (let T of this.zones) {
        let v = 0;
        for (let C of T.samples) {
          let R = e[C] - r[C] - h, w = e[C + 1] - r[C + 1] - u, E = e[C + 2] - r[C + 2] - d;
          (Math.abs(R) + 2 * Math.abs(w) + Math.abs(E)) * 0.25 > 23 / Math.sqrt(f) + Math.min(31, 3.5 * r[C + 3]) && v++;
        }
        let S = v / T.samples.length;
        T.power = S / g, S > 0.28 && _++, T.power >= 1 ? T.frames++ : T.power < 0.55 && (T.frames = 0), T.hot = T.hot ? T.power > 0.53 : T.power >= 2 || T.frames >= 2;
      }
      const landmarks = story.cam.zones(this); if (!landmarks && (_ >= 5 || Math.max(Math.abs(h), Math.abs(u), Math.abs(d)) > 80) && (this.unstableUntil = t + 320), this.unstable = t < this.unstableUntil, this.wasFight !== s) {
        this.wasFight = s;
        for (let T of this.lanes) T.hot && (T.blocked = true);
        this.confirmSince = -1, this.confirmProgress = 0;
      }
      this.mask = 0;
      let m = -1 / 0;
      for (let T = 0; T < this.lanes.length; T++) {
        let v = this.lanes[T];
        v.release >= 0 && t - v.release >= 60 && (v.key = 0, v.hot = false, v.blocked = false);
        let S = 0, C = 0, R = false;
        for (let w of this.zones) w.group !== T || !w.hot || (w.key === v.key && (R = true), w.power > C && (C = w.power, S = w.key));
        if (this.unstable && (v.blocked = true), !S) {
          v.release < 0 && (v.release = t), v.key && v.hot && !v.blocked && v.last >= m && (m = v.last, this.mask = v.key);
          continue;
        }
        v.release = -1, !v.key && !v.blocked ? (v.key = S, v.last = t, this.lastKey = S, R = true) : v.key && !R && (v.blocked = true), v.hot = R, R && !v.blocked && v.last >= m && (m = v.last, this.mask = v.key);
      }
      if (s && this.mask) for (let T of this.lanes) T.key && T.key !== 128 && T.key !== this.mask && (T.blocked = true);
      let p = this.lanes[0].key === 1 && this.lanes[1].key === 2 && this.lanes[0].hot && this.lanes[1].hot;
      return !this.lanes[0].key && !this.lanes[1].key && (this.unlocked = true), !s && p && this.unlocked && !this.unstable ? (this.confirmSince < 0 && (this.confirmSince = t), this.confirmProgress = Yo((t - this.confirmSince) / 1200, 0, 1), this.confirmProgress === 1 && (this.confirm = true, this.unlocked = false)) : (this.confirmSince = -1, this.confirmProgress = 0), this.unstable && (this.mask =
      0), this.mask;
    }
  }, Zo = class {
    preview = document.createElement("canvas");
    canvas = document.createElement("canvas");
    ctx = this.preview.getContext("2d", { alpha: false });
    tiny = this.canvas.getContext("2d", { alpha: false, willReadFrequently: true });
    video = document.createElement("video");
    stream = null;
    gen = 0;
    calibration = 0;
    sensors = new Hc();
    lastFrame = 0;
    lastVideoTime = -1;
    lastPoll = 0;
    wasFight = false;
    magnification = 1;
    learned = 0;
    lastLearn = -1;
    keyAt = 0;
    cause = "error";
    lang = 0;
    sensitivity = 1;
    status = "off";
    progress = 0;
    confirm = false;
    confirmProgress = 0;
    lastKey = 0;
    // Body tracking and calibrated image zones are mutually exclusive.
    get spatial(){return story.cam.box.enabled}
    get canPlay(){
      if(this.status!=="ready")return false
      const box=story.cam.box
      return !this.spatial||box.fresh(performance.now())&&box.arms.every(Boolean)
    }
    updateSetup(){
      const status=tt("camkey")
      if(!status||!this.stream)return
      const label=this.spatial?this.poseStatus:this.status==="ready"?Gc[Y.lang][this.lastKey]||$("ready"):""
      if(status.textContent!==label)status.textContent=label
      const start=Ci.querySelector('[data-act="cameraGo"]')
      if(start)start.hidden=!this.canPlay
    }
    get poseStatus(){
      const box=story.cam.box
      if(!story.cam.ready)return this.lang?"Loading body tracking…":"Cargando seguimiento…"
      if(!this.canPlay&&performance.now()-box.croppedAt<450)return this.lang?"Step back until both elbows fit in frame":"Alejate hasta que se vean los dos codos"
      if(!box.fresh(performance.now()))return story.cam.posePrompt(this.lang)
      if(performance.now()-story.cam.sideCropAt<1100)return this.lang?"Step back to give both arms room":"Alejate para que entren ambos brazos"
      if(!box.arms.every(Boolean))return this.lang?"Show both elbows and fists":"Mostrá ambos codos y puños"
      return this.status==="ready"?(this.lang?"3D tracking ready":"Seguimiento 3D listo"):(this.lang?"Hold your guard":"Mantené la guardia")
    }
    switchMode(){
      story.cam.box.enabled=!this.spatial
      story.cam.resetCenter()
      this.sensors.reset()
      this.lastKey=this.confirmProgress=this.progress=0
      this.confirm=false
      if(!this.stream)return
      this.status="align"
      if(this.spatial)this.calibrate()
    }
    get zoom() {
      if(this.spatial)return 1

      return this.magnification;
    }
    set zoom(e) {
      if (!Number.isFinite(e)) return;
      let t = Yo(e, 1, 2.5);
      t !== this.magnification && (this.magnification = t, (this.status === "ready" || this.status === "calibrating") && (this.status = "align", this.sensors.reset(), this.confirm = false, this.lastKey = this.confirmProgress = this.progress = 0));
    }
    get error() {
      if(this.status!=="error")return ""
      if(this.cause==="tracking")return this.lang?"3D tracking could not start. Reconnect or try Circles.":"No se pudo iniciar el seguimiento 3D. Reconectá o probá el modo Círculos."
      return Ki[this.lang][this.cause];
    }
    constructor() {
      this.preview.width = hn * Pn, this.preview.height = Gn * Pn, this.preview.setAttribute("aria-hidden", "true"), this.canvas.width = hn, this.canvas.height = Gn, this.video.muted = true, this.video.playsInline = true, this.video.autoplay = true;
    }
    async start() {
      this.stop();
      let e = this.gen;
      if (this.status = "request", !navigator.mediaDevices?.getUserMedia) throw this.fail("insecure"), new Error(this.error);
      try {
        let t = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: "user" }, width: { ideal: 640 }, height: { ideal: 360 }, frameRate: { ideal: this.spatial ? 60 : 30 } } });
        if (e !== this.gen) {
          t.getTracks().forEach((s) => s.stop());
          return;
        }
        this.stream = t;
        let n = t.getVideoTracks()[0];
        if (n.onended = () => {
          this.gen === e && this.fail("disconnect");
        }, this.video.srcObject = t, await this.video.play(), e !== this.gen) return;
        this.lastVideoTime = -1, this.lastFrame = this.lastPoll = performance.now(), this.status = "align";
        if(this.spatial)this.calibrate()
        this.poll(false);
      } catch {
        if (e !== this.gen) return;
        throw this.fail("error"), new Error(this.error);
      }
    }
    fail(e) {
      this.stop(), this.cause = e, this.status = "error";
    }
    stop() {
      if (++this.gen, this.stream) for (let e of this.stream.getTracks()) e.onended = null, e.stop();
      if(story.cam.owner===this)story.cam.disconnect()
      story.cam.failed=false
      this.stream = null, this.video.pause(), this.video.srcObject = null, this.ctx.clearRect(0, 0, hn * Pn, Gn * Pn), this.tiny.clearRect(0, 0, hn, Gn), this.status = "off", this.sensors.reset(), this.confirm = false, this.confirmProgress = this.lastKey = this.progress = this.learned = 0;
    }
    calibrate() {
      if(!this.stream||this.status==="request")return
      this.sensors.reset()
      this.status="calibrating"
      this.calibration=performance.now()
      this.progress=this.lastKey=this.learned=this.confirmProgress=0
      this.lastLearn=-1
      this.confirm=false
      if(this.spatial)story.cam.resetCenter()
    }
    pollPose(t){
      if(this.status!=="calibrating")return
      this.progress=story.cam.guardHold.sample(story.cam.box,this.calibration,t)
      if(this.progress===1)this.status="ready"
    }
    poll(e = true) {
      if (this.confirm = false, !this.stream || this.status === "request") return 0;
      let t = performance.now(), n = this.video;
      if(this.spatial&&(story.cam.failed||this.status==="calibrating"&&!story.cam.ready&&t-this.calibration>20000)){
        this.fail("tracking")
        return 0
      }
      t - this.lastPoll > 2e3 && (this.lastFrame = t), this.lastPoll = t;
      let s = this.stream.getVideoTracks()[0];
      if (!s || s.readyState === "ended") return this.fail("disconnect"), 0;
      if (this.lastVideoTime === n.currentTime || n.readyState < 2 || s.muted || t - this.lastFrame < 1e3 / 34) return t - this.lastFrame > 3200 ? (this.fail("disconnect"), 0) : e === this.wasFight && t - this.lastFrame < 220 && this.status === "ready" ? this.sensors.mask : 0;
      this.wasFight = e, this.lastVideoTime = n.currentTime, this.lastFrame = t;
      const ratio=this.spatial?n.videoWidth/n.videoHeight:16/9
      if(this.previewRatio!==ratio&&Number.isFinite(ratio)&&ratio>0){
        this.previewRatio=ratio
        this.preview.style.aspectRatio=String(ratio)
        this.preview.style.setProperty("--fit",Math.min(100,ratio*56.25)+"%")
        this.preview.style.setProperty("--aspect",String(ratio))
      }
      if(this.spatial){
        this.pollPose(t)
        if(!this.preview.isConnected)return 0
      }
      let r = this.ctx, a = this.tiny;
      r.setTransform(-1, 0, 0, 1, hn * Pn, 0);
      let o = n.videoWidth / this.zoom, c = n.videoHeight / this.zoom;
      try {
        r.drawImage(n, (n.videoWidth - o) / 2, (n.videoHeight - c) / 2, o, c, 0, 0, hn * Pn, Gn * Pn);
      } catch {
        return r.resetTransform(), this.fail("disconnect"), 0;
      }
      r.resetTransform()
      if(this.spatial){
        this.draw(t)
        return 0
      }
      if (this.status === "calibrating" || this.status === "ready") {
        a.drawImage(this.preview, 0, 0, hn, Gn);
        let l = a.getImageData(0, 0, hn, Gn).data;
        if (this.status === "calibrating") {
          let h = t - this.calibration;
          this.progress = Yo(h / (zc + u_), 0, 1), h >= zc && t - this.lastLearn >= 45 && (this.sensors.learn(l), this.learned++, this.lastLearn = t, this.progress === 1 && this.learned >= 5 && (this.status = "ready",story.cam.resetCenter()));
        } else this.sensors.read(l, t, this.sensitivity, e), this.confirm = this.sensors.confirm, this.confirmProgress = this.sensors.confirmProgress, this.sensors.mask ? (this.keyAt = t, this.lastKey = this.sensors.mask) : t - this.keyAt > 650 && (this.lastKey = 0);
      }
      return this.draw(t), this.status === "ready" ? this.sensors.mask : 0;
    }
    draw(e) {
      let t = this.ctx, n = Ki[this.lang], s = this.status === "ready";
      if(this.spatial){
        const box=story.cam.box
        box.draw(t,this.zoom,e,this.lang)
        if(!s){
          t.fillStyle="#0a1021cc";t.fillRect(0,350,640,10)
          t.fillStyle="#57f0d3";t.fillRect(0,350,this.progress*640,10)
        }
        return
      }
      t.save(), s || (t.fillStyle = "rgba(6,11,28,.32)", t.fillRect(0, 0, hn * Pn, Gn * Pn), t.strokeStyle = "rgba(255,255,255,.9)", t.lineWidth = 3, t.setLineDash([7, 7]), t.beginPath(), t.ellipse(320, 137, 43, 56, 0, 0, Math.PI * 2), t.moveTo(292, 186), t.bezierCurveTo(276, 213, 211, 183, 215, 337), t.moveTo(348, 186), t.bezierCurveTo(364, 213, 429, 183, 425, 337), t.stroke(), t.setLineDash([])),
      t.textAlign = "center", t.textBaseline = "middle";
      // In the small mirror, use the spare lateral margins to name the
      // targets. A letter inside the actual 72-pixel zone shrinks to 3 px.
      const compact=s&&this.preview.parentElement?.id==="mini"
      for (let a of this.sensors.zones) {
        let o = a.cx * Pn, c = a.cy * Pn, l = a.label[this.lang], h = s && a.hot && !this.sensors.unstable, u = a.group === 0 ? "#6ff9ff" : a.group === 1 ? "#ffe171" : "#fff";
        const word=compact&&l.length>1
        if(word){
          t.fillStyle=h?"#f8ca31":"#070f21ef"
          t.fillRect(o<320?0:o,c-29,Math.min(o,640-o),58)
        }
        t.beginPath(), t.arc(o, c, 36, 0, Math.PI * 2), t.fillStyle = h ? "#f8ca31" : "rgba(7,15,33,.66)", t.fill(), t.lineWidth = h ? 5 : 2.5, t.strokeStyle = h ? "#fff" : u, t.stroke(), !a.hot && a.power > 0.05 && (t.beginPath(), t.arc(o, c, 34, -Math.PI / 2, Math.PI * (2 * Math.min(1, a.power) - 0.5)), t.lineWidth = 5, t.strokeStyle = "#fff", t.stroke()), t.fillStyle = h ? "#151528" : u, t.font =
        compact?(word?"900 47px Barlow,Arial,sans-serif":"900 56px Arial,sans-serif"):
          "900 " + (l.length === 1 ? 38 : l.length > 5 ? 15 : 21) + "px Arial,sans-serif";
        if(word){
          t.fillText(l,o<320?o*.5-17:(o+640)*.5+17,c+1,Math.min(o,640-o)-44)
          t.fillRect(o-6,c-6,12,12)
        }else t.fillText(l,o,c+2,65)
      }
      let r = "";
      if (this.status === "calibrating") {
        let a = Math.ceil((zc + this.calibration - e) / 1e3);
        r = a > 0 ? String(a) : n.still;
      } else this.status === "align" ? r = n.center : this.sensors.unstable ? r = n.clear : this.confirmProgress > 0 ? r = n.ok : this.lastKey && (r = Gc[this.lang][this.lastKey].toUpperCase());
      if (r) {
        let a = r.length === 1, o = a ? 82 : 202, c = a ? 82 : 42;
        t.fillStyle = "rgba(5,10,28,.9)", t.fillRect(320 - o / 2, 265 - c / 2, o, c), t.font = "900 " + (a ? 56 : 21) + "px Arial,sans-serif", t.fillStyle = "#fff", t.fillText(r, 320, 267, o - 13);
        let l = this.status === "calibrating" ? this.progress : this.confirmProgress;
        l > 0 && (t.fillStyle = "#ffd340", t.fillRect(320 - o / 2, 265 + c / 2 - 4, o * l, 4));
      }
      t.restore();
    }
  };
  var Bs = (i) => i === Ge.Right ? "→" : i === Ge.Left ? "←" : i === Ge.Guard ? "◇" : "↓", ks = (i) => String(i).padStart(2, "0"), f_ = (i) => ks(Math.floor(i / 60)) + ":" + ks(i % 60), tt = (i) => document.getElementById(i);
  function Jo(i, e) {
    let t = tt(i);
    t.textContent !== e && (t.textContent = e);
  }
  var Ko = class {
    constructor(e) {
      this.p = e;
    }
    p;
    lesson = 0;
    caption = "";
    until = 0;
    recent = 0;
    t = (e) => qo[e][this.p.lang];
    mount(e, t, n, s) {
      let { p: r, t: a } = this, o = (l, h) => `<div class="side ${l}"><div class="name">${h}<small id="${l}pts"></small></div><div class="health"><b id="${l}hp"></b></div><div class="energy"><b id="${l}st"></b></div></div>`, c = (l) => l.map((h) => `<button data-bit="${1 << h}" class="touch" aria-label="${h < 4 ? (h < 2 ? a("attackHint") : a("bodyHint")) + " " + (h % 2 ? a("right") : a("left")) :
      h === 8 ? a("star") : h === 7 ? a("guard") : Bs(1 << h)}">${h < 4 ? (h < 2 ? "↑" : "↓") + (h % 2 ? " R" : " L") : h === 8 ? "★" : h === 7 ? "◇" : Bs(1 << h)}</button>`).join("");
      if(t.bag){
        e.innerHTML=`<div id="vfx"></div>
          <div id="bagHud"><div><small id="clubCount">${r.lang?'Hits':'Golpes'}</small><b id="bagHits"></b></div>
          <div><small>${r.lang?'Combo':'Racha'}</small><b id="bagCombo"></b></div>
          <div class="bagClock"><small id="clubClock">${t.bag.drill?(r.lang?'Precision':'Precisión'):(r.lang?'Free':'Libre')}</small><b id="timer"></b></div>
          <div><small id="clubAim">${r.lang?'Power':'Potencia'}</small><b id="bagPower"></b><i id="bagMeter"></i></div>
          <div><small>${r.lang?'Points':'Puntos'}</small><b id="bagScore"></b></div></div>
          <button id="pause" data-act="pause" aria-label="${a("pause")}">${oi("pause")}</button>
          ${t.bag.circuit?`<div id="bagCue" class="coached"><small id="clubEvent"></small><b id="clubTask"></b>
            <span id="clubAction"></span><i id="clubBeat"></i><span id="bagFeedback"></span></div>`:'<div id="bagCue"><small></small><b></b></div><div id="bagFeedback"></div>'}
          <div id="call"></div>
          ${s&&r.mirror?'<div id="mini"></div>':''}
          ${r.touch&&!s&&t.bag.circuit?`<div id="defense">${c([4,7,5,6])}</div>`:""}
          ${r.touch&&!s&&t.bag.circuit?.kind!=="feet"?`<div id="attack">${c(!t.bag.drill&&!t.bag.dummy&&!t.bag.guide&&!t.bag.circuit?[0,1,2,3,8]:[0,1,2,3])}</div>`:""}
          ${s||r.touch?"":'<div id="hotkeys"></div>'}`
        this.paint(t,n,s)
        return
      }
      if (e.innerHTML = `<div id="vfx"></div><div id="bars">${o("you", "Vega")}<div class="centerclock"><div id="round"></div><b id="timer"></b></div>${o("foe", qt[t.opts.rival].name)}</div>
   <div id="stars"></div><button id="pause" data-act="pause" aria-label="${a("pause")}">${oi("pause")}</button>
   <div id="cornerHud"><div id="cue" role="status" aria-atomic="true"></div><div id="caption" role="status"></div></div>
   <div id="call" role="status"></div><div id="lesson"></div>
   ${s && r.mirror && !n ? '<div id="mini"></div>' : ""}
   ${n ? `<button id="replayTag" data-act="cleanTape" aria-label="${r.lang?'Hide indicators':'Ocultar indicadores'}">► ${a("replay")} · H</button>` : s ? "" : r.touch ? `<div id="defense">${c([4, 7, 5, 6])}</div><div id="attack">${t.opts.amague?`<button type="button" class="touch feint" data-bit="${Ge.Feint}" aria-label="${r.lang?'Feint':'Amague'}">${r.lang?'F':'A'}</button>`:""}${c([0, 1, 2, 3, 8])}</div>` : '<div id="hotkeys"></div>'}
   <button id="skip" data-act="skip">${a("skip")} »</button>`, !r.touch && !n && !s && t.opts.mode !== "tutorial") {
        let l = (h) => "<kbd>" + Fs(r.keys[h]) + "</kbd>";
        tt("hotkeys").innerHTML = `${l(0)}${l(1)} ${a("attackHint")}　 ${l(2)}${l(3)} ${a("bodyHint")}　 ${l(4)}${l(5)} ${a("dodge")}　 ${l(6)} ${a("duck")}　 ${l(7)} ${a("guard")}　 ${l(8)} ★${t.opts.amague&&!r.keys.includes("KeyF")?`　 <kbd>F</kbd> ${r.lang?"Feint":"Amague"}`:""}`;
      }
      this.keyboardLegend=tt("hotkeys")?.innerHTML||""
      this.paint(t, n, s);
    }
    event(e, t) {
      let { p: n, t: s } = this;
      const screen=impactPoint(t)
      if (t.opts.mode === "tutorial") {
        const goal=["block","dodge","counter"][this.lesson]
        if(goal&&e.kind===goal)this.lesson++
        // A star spent at wind-up can still be interrupted. Finish only
        // on the resolved special, even if the next tick resets the actor.
        else if(this.lesson===3&&e.special&&this.finishAt==null){
          this.finishAt=t.frame+26
          t.finishing=true
        }
      }
      let r = { bell: "opening", parry: "blocked", block: "blocked", hurt: "hit", land: "hit", counter: "counter", dodge: "dodge", special: "star", rise: "rise" };
      if (r[e.kind] && (this.captionKind=e.kind, this.caption = s(r[e.kind]), this.until = t.frame + 32), ["hurt", "counter", "land", "block", "parry"].includes(e.kind)) {
        this.recent = t.frame;
        if(t.duel)return
        let a = tt("vfx");
        if (!a) return;
        let o = e.kind === "hurt" || e.kind === "block";
        if (n.flashes && !n.reduced && a.animate([{ boxShadow: "inset 0 0 12vh " + (o ? "#ff32405c" : "#ffc52d44") }, { boxShadow: "inset 0 0 0 transparent" }], { duration: 210 }), !n.reduced) for (let c = 0; c < (n.quality === 0 ? 4 : 11); c++) {
          let l = c * 2.4 + t.frame, h = document.createElement("i");
          h.style.left = screen ? screen.x*100+"%" : o ? "41%" : t.player.side < 0 ? "46%" : "54%", h.style.top = (screen?screen.y*100:o ? 56 : t.player.high ? 37 : 58) + "%", h.style.color = o ? "#ff8c6e" : c % 2 ? "#ffce27" : "white", a.append(h), h.animate([{ transform: `rotate(${l}rad) translateX(1vh) scale(.2)` }, { transform: `rotate(${l}rad) translateX(${9 + c % 6}vh) scale(1)`, offset: 0.45 }, { transform: `rotate(${l}rad) translateX(${13 +
          c % 7}vh) scale(.3)`, opacity: 0 }], { duration: 330, easing: "ease-out" }).onfinish = () => h.remove();
        }
      }
    }
    paintBag(f,cam){
      const b=f.bag,p=this.p,en=p.lang,g=b.goal,low=g>1
      const pad=!cam&&puPads[Bt.padMode]
      if(b.circuit)return JuegosTV.circuitHUD(f,en,cam,p.touch,i=>Fs(p.keys[i]),f.lostNotice?story.cam.posePrompt(en):"",pad)
      const highName=b.dummy?(en?"Head":"Cabeza"):en?"High":"Arriba",lowName=b.dummy?"Torso":en?"Low":"Abajo"
      if(b.guide)Jo("clubClock",b.guide.assisted?(en?"Assisted":"Asistido"):(en?"Guide":"Guía"))
      Jo("bagHits",f.stats.landed+"")
      Jo("bagCombo","×"+b.chain)
      Jo("bagPower",b.peak?String(Math.round(b.impact.power*100/1.55)):"—")
      tt("bagMeter").style.transform="scaleX("+b.power*.01+")"
      Jo("bagScore",String(b.score))
      Jo("timer",f_(b.drill?Math.ceil(f.left/60):Math.floor(b.elapsed/60)))
      const cue=tt("bagCue")
      cue.dataset.zone=b.drill?(low?"low":"high"):"free"
      const side=g%2?(en?"Right":"Derecha"):(en?"Left":"Izquierda")
      const prompt=b.guide?.label??(b.dummy?(en?"Head · Torso":"Cabeza · Torso"):b.drill?(low?lowName:highName)+" · "+side:(en?"Free training":"Bolsa libre"))
      const detail=b.guide?.title??(b.dummy?$("bagDummy"):b.drill?(pad?pad.key(g):cam||p.touch?(en?"Target":"Blanco"):(en?"Key ":"Tecla ")+Fs(p.keys[g])):(en?"Heavy bag":"Bolsa pesada")+" · "+b.mass+" kg")
      if(cue.lastChild.textContent!==prompt||cue.firstChild.textContent!==detail){
        cue.firstChild.textContent=detail;cue.lastChild.textContent=prompt
        if(!p.reduced)cue.animate([{transform:"translateX(-10px)",opacity:.5},{transform:"none",opacity:1}],{duration:150})
      }
      const last=b.last
      let note=""
      if(!b.started&&!f.lost)note=en?"Throw your first punch":"Tirá el primer golpe"
      else if(!f.lost&&last&&b.frame-last.frame<45){
        const name=(last.star?'★ ':'')+puTechniqueName(last,en)
        note=last.miss?(en?"Out of reach":"Al aire"):last.correct?(b.drill?"✓  ":"")+name+" · "+(last.high?highName:lowName):
          last.wrongHand?(en?"Other hand":"Cambiá de mano"):(en?"Aim at the lit ring":"Apuntá al aro encendido")
      }
      if(cam&&!f.lost&&!note){
        const box=story.cam.box
        if(box.arms.some(a=>!a))note=en?"Keep both gloves in frame":"Mostrá ambos puños"
        else if(!b.drill&&last&&b.frame-last.frame<102){
          if(last.miss)note=en?"Aim for the center":"Apuntá al centro del saco"
          else if(f.stats.landed<5)note=last.side===1?(en?"Now try the left":"Ahora probá con la izquierda"):(en?"Now try the right":"Ahora probá con la derecha")
        }
      }
      Jo("bagFeedback",f.lost?"":b.guide?.note||note)
      if(f.lostNotice)tt("call").innerHTML="<span>"+story.cam.posePrompt(en)+"</span>"
      else if(tt("call").innerHTML)tt("call").innerHTML=""
      const hints=tt("hotkeys")
      if(b.guide&&hints){
        const tips=pad?(en?"Assisted buttons · ":"Botones con ayuda · ")+puPadPunch(b.guide.bits,false)+(pad.stick&&b.guide.bits&~15?"　·　Manual "+pad.stroke(b.guide.bits):""):
          b.guide.assisted?(en?"Assisted technique · Choose hand and height":"Técnica asistida · Elegí mano y altura"):
          puTechniqueName({technique:b.guide.bits&~15},en)+"　·　ESC "+(en?"Pause":"Pausa")
        if(hints.textContent!==tips)hints.textContent=tips
      }else if(!cam&&!p.touch&&hints&&hints.dataset.input!==(Bt.padMode||"keys")){
        const k=j=>"<kbd>"+(pad?pad.key(j):Fs(p.keys[j]))+"</kbd>"
        hints.dataset.input=Bt.padMode||"keys"
        hints.innerHTML=k(0)+k(1)+" "+highName+"　"+k(2)+k(3)+" "+lowName+(!b.guide&&!b.drill&&!b.dummy?"　"+k(8)+" ★":"")+(pad?"　Start ":"　 ESC ")+(en?"Pause":"Pausa")
      }
    }
    paint(e, t, n) {
      if(e.bag)return this.paintBag(e,n)
      let { p: s, t: r } = this, a = e.enemy, o = e.move, c = e.opts.mode === "tutorial";
      for (let [T, v] of [["you", e.player], ["foe", e.enemy]]) tt(T + "hp").style.width = 100 * v.hp / v.maxHp + "%", tt(T + "st").style.width = v.stamina + "%", Jo(T + "pts", v.points + " PTS");
      Jo("round", r("round") + " " + e.round + (c || e.opts.mode === "practice" ? "" : " / " + e.opts.rounds)), Jo("timer", f_(Math.ceil(e.left / 60)));
      let l = tt("stars");
      l.dataset.n !== String(e.stars) && (l.dataset.n = String(e.stars), l.innerHTML = "★".repeat(e.stars) + "<span>" + "★".repeat(3 - e.stars) + "</span>");
      let h = tt("cue"), u = tt("call"), d = tt("lesson"), f = tt("caption"), g = "", _ = "", m = "", p = "";
      let progress=null,contactLabel="",rise=null
      const threat=a.action==="wind"||a.action==="feint"
      if (e.state === "fight") {
        if (a.action === "wind") {
          let T = a.duration - a.t, v = T <= 29 && T >= 3, S = s.hints || c;
          h.className = v ? "timed" : "";
          const guard=c&&this.lesson===0
          const C=guard?"◇":e.ring?(o.id===2||o.id===5?"↓":o.side<0?"↘":"↙"):Bs(o.dodge)
          const direction=guard?r("guard"):o.dodge===Ge.Duck?(s.lang?"Duck":"Agachate"):
            o.dodge===Ge.Left?(s.lang?"Slip left":"A la izquierda"):(s.lang?"Slip right":"A la derecha")
          progress=a.t/a.duration
          g=`<span>${o.name[s.lang]}${S?" · "+direction:""}</span><b aria-hidden="true">${S?C:"!"}</b><em>${S?r(v?"now":"watch"):o.high?r("high"):r("low")}</em><div aria-hidden="true"><i></i></div>`
        } else a.action === "feint" ? (g = "<em>· · ·</em><span>" + r("fake") + "</span>", h.className = "") : e.open > 0 ? (g = "<em>" + r("attack") + "</em>", h.className = "timed") : a.action === "idle" && s.hints && (p = r("opCover") + " · " + (a.high ? r("high") : r("low")));
        if (e.breathing && s.hints) p = s.lang ? "Rest to recover" : "Soltá la guardia y respirá";
        const returning=e.duel?.returning(e)
        if(returning&&s.hints&&!threat){
          const tip=returning.high?(s.lang?"Body":"Al cuerpo"):(s.lang?"Head":"A la cara")
          g="<em>"+tip+"</em>"
        }
        if(this.captionKind==="bell"&&e.frame<this.until&&e.duel?.feint?.last>=this.until-32&&s.hints)this.until=e.frame
        if (s.captions && e.frame < this.until && (p = this.caption), c) {
          let T = [7, 5, 0, 8][this.lesson];
          m = `<strong>0${Math.min(this.lesson + 1, 4)} / 04</strong> ${r(["tut1", "tut2", "tut3", "tut4", "complete"][this.lesson])} ${!n && !s.touch && T != null ? "<kbd>" + (Bt.padMode?puPadKey(T):Fs(s.keys[T])) + "</kbd>" : ""}`;
        }
      } else if(e.state==="intro"||e.state==="break"){
        _=`<b>${e.state === "break" ? r("rest") : r("round") + " " + e.round}</b><span>${e.state === "break" ? e.player.points + " · " + a.points : "Vega  ×  " + qt[e.opts.rival].name+" · "+qt[e.opts.rival].style[s.lang]}</span>`
        if(e.state==="intro"&&e.opts.mode==="campaign"&&s.hints&&story.options?.goals!==false)
          _+='<span class="cornerGoal">'+cornerTask(e)+'</span>'
      }
      // The corner's posture reminder belongs between exchanges, not on
      // a floating sign behind the opponent or over a live dodge cue.
      if(!t&&s.hints&&story.options?.coach!==false&&(e.state==="intro"||e.state==="break")&&e.opts.rival>=3&&e.opts.rival<=5)
        _+='<span class="coach">'+(s.lang?"Relax your shoulders":"Aflojá los hombros")+'</span>'
      if(e.state==="count"||e.state==="end"&&e.reason==="KO"){
        const whom=e.down==="player"?"Vega":qt[e.opts.rival].name
        const fall=(s.lang?"Knockdown ":"Caída ")+e[e.down].roundDrops+"/3"
        const camera=n&&story.cam.box.enabled&&!story.cam.failed
        const gesture=camera?(s.lang?"Stand tall with gloves up":"Enderezate y levantá la guardia"):
          n?Ki[s.lang].rise:e.opts.holdRise?r("stand"):r("repeat")
        const help=e.down!=="player"?(s.lang?"Referee count":"Cuenta del árbitro"):
          e.lostCount?story.cam.posePrompt(s.lang,true):gesture
        const label=e.state==="end"?"10 · KO":e.count||""
        _=`<small class="downCount">${whom} · ${fall}</small><b>${label}</b>`+
          (e.state==="end"?"":`<span>${help}</span><div aria-hidden="true"><i></i></div>`)
        if(e.state!=="end")rise=e.rise
      }
      if(e.ring&&e.state==="fight"){
        const hit=e.ring.notice
        if(hit&&(s.captions||s.hints)&&e.frame-hit.frame<36){
          const brush=hit.contact==="glance",clash=hit.contact==="clash"
          const label=brush?(s.lang?"Glancing hit":"Roce"):clash?(s.lang?"Glove clash":"Choque de guantes"):
            hit.incoming?(hit.deflect?(s.lang?"Parry":"Desvío"):hit.blocked?(s.lang?"Blocked":"Bloqueo"):hit.miss?(s.lang?"Slip":"Esquiva"):(s.lang?"Hit":"Recibido")):
            hit.miss?(s.lang?"Short":"Fallaste"):puTechniqueName(hit,s.lang)
          const covered=!clash&&!hit.incoming&&!hit.miss&&(hit.zone==="arm"||hit.zone==="glove")
          // Al cruzar la guardia puede rozarse un guante. Distinguir sólo
          // contactos suaves con más deslizamiento que empuje normal.
          const skim=hit.contact==="guard"&&hit.speed<1.6&&hit.normalSpeed<1&&hit.tangentSpeed>hit.normalSpeed
          const stop=hit.deflect?(s.lang?"Opponent parried":"Te lo desvió"):skim?
            (s.lang?"Brushed their guard":"Rozaste su guardia"):(s.lang?"Guard caught it":"Te lo bloqueó")
          contactLabel=hit.wait?"":clash?label:covered?stop:label+"  ·  "+zoneName(hit.zone,s.lang)
          p=contactLabel
          if(hit.wait){
            p=hit.wait==="stun"?(s.lang?"Recover your guard":"Recuperá la guardia"):(s.lang?"Rest to recover":"Recuperá el aire")
          }else if(covered){
            if(s.hints)p+=hit.point?.[1]>1.49?(s.lang?" · Try the body":" · Probá al cuerpo"):(s.lang?" · Aim high":" · Buscá la cara")
          }else if(!hit.incoming&&hit.miss&&hit.aim){
            p=hit.aim==="wide"?(s.lang?"Wide · Aim toward the center":"Al costado · Apuntá al centro"):
             hit.aim==="high"?(s.lang?"Too high":"Pasó por arriba"):hit.aim==="low"?(s.lang?"Too low":"Pasó por abajo"):
             (s.lang?"Out of range · Wait for an opening":"Quedó corto · Esperá la entrada")
          }
        }
        if(c)m=[["Interponé el guante entre tu cara y el recto.","Put your glove in the path of the straight."],["Salí de la línea del golpe con la cabeza.","Move your head off the punch line."],["Esquivá y conectá por el hueco.","Slip and hit through the gap."],["Con una estrella, conectá un uppercut.","Land an uppercut with a star."]][this.lesson]?.[s.lang]||""
      }
      if(c&&this.lesson===3){
        if(this.finishAt!=null)m=s.lang?"✓ Special landed":"✓ Especial conectado"
        else if(!e.stars&&!e.player.special)m=s.lang?"Dodge on the cue to earn another star.":"Esquivá a tiempo para recuperar una estrella."
      }
      if(e.state==="fight"&&s.hints&&e.duel?.exchange){
        const {exchange,feint:bait,last}=e.duel
        const activeCaption=s.captions&&e.frame<this.until
        const fresh=e.ring?.notice&&e.frame-e.ring.notice.frame<36
        const ownImpact=last&&!last.blocked&&last.contact!=="glance"&&
          (!fresh||!e.ring.notice.incoming&&e.ring.notice.frame===last.frame)&&
          (!activeCaption||this.captionKind==="land"||this.captionKind==="counter")
        // A generic sound caption used to outlive the whole opening.
        // Keep the event in the cue and name the available follow-up.
        if(ownImpact){
          const cue=activeCaption?this.caption+" · ":""
          if(exchange.open(e)&&exchange.brace.until-e.frame>7)
            p=cue+(s.lang?"Guard down · Aim high":"Bajó la guardia · Buscá la cara")
          else if(last.follow&&e.frame-last.frame<32)p=cue+(s.lang?"Body to head":"Cuerpo y rostro")
        }
        if(bait&&!bait.cancelled&&!e.open&&a.action==="idle"&&(!activeCaption||this.captionKind==="bell")&&
            (!fresh||e.ring.notice.frame<bait.last)&&e.frame-bait.last<32){
          if(a.high&&bait.response>=bait.last&&a.duration-a.t>7&&e.duel.guardUntil-e.frame>7)
            p=s.lang?"Guard up · Try the body":"Subió la guardia · Probá al cuerpo"
          else if(Number.isFinite(bait.readAt)&&e.frame<bait.readAt)p=s.lang?"Feint · Watch for a high guard":"Amague · Si se cubre, al cuerpo"
        }
      }
      const clinch=e.duel?.clinch
      const cview=e.state==="fight"&&clinch?.view()
      if(e.state==="fight"&&clinch?.drill){
        const lesson=clinch.lesson,en=s.lang
        m="<strong>Clinch</strong>"+(en?"Avoided ":"Evitados ")+lesson.avoided+
          (en?"　·　Escapes ":"　·　Salidas ")+lesson.escapes+
          (en?"　·　Counters ":"　·　Contras ")+lesson.counters
        if(s.hints||s.captions){
          p=e.frame-lesson.at<52?clinchOutcome(lesson.last,en):
            clinch.lowerHands?(en?"Relax your guard":"Aflojá la guardia"):
            clinch.offCenter?(en?"Return to the center":"Volvé al centro"):
            en?"Counter as they step in":"Conectá cuando se acerque"
        }
      }
      if(cview){
        const en=s.lang,reach=cview.phase==="reach",holding=cview.phase==="hold"
        h.className=reach?"timed":""
        const heading=reach?(en?"Moving in":"Se acerca"):holding?"Clinch":clinchOutcome(cview.reason,en)
        if(reach||holding){
          const tip=e.ring?(en?"Lean aside or raise your guard":"Inclinate a un lado o subí la guardia"):
            (en?"Dodge or hold guard":"Esquivá o mantené la guardia")
          progress=Math.min(1,cview.age/cview.duration)
          g='<span>'+heading+'</span><b aria-hidden="true">↔</b><em>'+(s.hints?(en?"Move":"Movete"):"")+
            '</em><div aria-hidden="true"><i></i></div>'
          p=s.hints||s.captions?tip:""
        }else if(s.hints||s.captions)p=heading
      }
      // A fresh defensive cue supersedes old targeting advice. A requested
      // sound caption can still identify the preceding glove or body hit.
      if(g&&threat&&!cview)p=s.captions?contactLabel||(e.frame<this.until?this.caption:""):""
      if(e.lost){
        g=p=m=""
        if(e.lostNotice&&e.state==="fight")_="<span>"+story.cam.posePrompt(s.lang)+"</span>"
      }
      // Update the timing bar independently: screen readers should receive
      // a change of instruction, not 60 copies of the same instruction.
      if(h!==this.cueNode||g!==this.cueText){
        this.cueNode=h;this.cueText=g;h.innerHTML=g
      }
      if(g&&progress!=null)h.lastElementChild.firstElementChild.style.width=100*progress+"%"
      if(u!==this.callNode||_!==this.callText){
        this.callNode=u;this.callText=_;u.innerHTML=_
      }
      if(rise!=null)u.lastElementChild.firstElementChild.style.width=100*rise+"%"
      const keys=tt("hotkeys")
      if(keys)keys.hidden=e.state!=="fight"||c||e.lost||!!e.ring||!!clinch?.drill
      if(keys&&!keys.hidden&&keys.dataset.input!==(Bt.padMode||"keys")){
        const pad=puPads[Bt.padMode],k=i=>"<kbd>"+puPadKey(i)+"</kbd>"
        keys.dataset.input=Bt.padMode||"keys"
        keys.innerHTML=pad?k(0)+k(1)+" "+r("attackHint")+"　"+k(2)+k(3)+" "+r("bodyHint")+"　"+
          k(7)+" "+r("guard")+"　"+k(8)+" ★"+(e.opts.amague?"　R3 "+(s.lang?"Feint":"Amague"):"")+
          (pad.stick?"　RS "+(s.lang?"Punches":"Golpes"):""):this.keyboardLegend
      }
      tt("skip").hidden=e.opts.mode==="campaign"||t||!["intro","break"].includes(e.state)
      if(d.innerHTML!==m)d.innerHTML=m
      Jo("caption",p)
    }
  };
  function clinchOutcome(reason,en){
    if(reason==="referee")return en?"Break":"¡Sepárense!"
    if(reason==="counter")return en?"Counter":"Contra"
    if(reason==="exchange")return en?"Reset your guard":"Volvé a la guardia"
    return en?"Clear":"Saliste"
  }
  function puTechniqueName(hit,en){
    if(hit.technique===4096)return "Overhand"
    if(hit.technique===8192)return en?"Shovel hook":"Gancho diagonal"
    if(hit.technique===1024)return "Uppercut"
    return hit.technique===512?(en?"Hook":"Gancho"):(en?"Straight":"Recto")
  }
  function zoneName(z,lang){
    return {head:["Cara","Head"],body:["Cuerpo","Body"],glove:["Guante","Glove"],arm:["Antebrazo","Forearm"],air:["Al aire","Miss"]}[z][lang]
  }
  var cd = "pulso.boxing.v1", Wc = ["KeyJ", "KeyK", "KeyN", "KeyM", "ArrowLeft", "ArrowRight", "ArrowDown", "ArrowUp", "Space"], p_ = () => ({ version: 1, lang: 0, cleared: 0, wins: 0, losses: 0, draws: 0, last: 0, training: false, harbor:true, bagBest:0, board: [], replay: null, difficulty: 1, seconds: 60, rounds: 3, speed: 1, assist: true, hints: true, easy: false, contrast: false, big: false, reduced: matchMedia("(pre\
fers-reduced-motion:reduce)").matches, flashes: true, captions: true, quality: 1, rayMode: 1, meter: false, haptics: true, sensitivity: 1, deadzone: 0.45, volume: 0.75, music: 0.5, effects: 0.85, keys: [...Wc], toggle: false, mirror: true, touch: matchMedia("(pointer:coarse)").matches }), zr = false, Xc = false;
  function Wn(i) {
    try {
      localStorage.setItem(cd, JSON.stringify(i)), zr = false;
    } catch {
      zr = true;
    }
  }
  function hd() {
    let i = p_();
    try {
      let e = localStorage.getItem(cd);
      if (!e) return i;
      let t = JSON.parse(e);
      if (t.version !== 1) throw Error("schema");
      for (let a in i) typeof i[a] == "boolean" && typeof t[a] == "boolean" && Object.assign(i, { [a]: t[a] });
      let n = { lang: [0, 1], difficulty: [0, 1, 2], quality: [0, 1, 2], rayMode: [0, 1, 2], seconds: [30, 45, 60, 90, 120], rounds: [1, 2, 3], speed: [0.5, 0.65, 0.8, 1], deadzone: [0.25, 0.45, 0.65], sensitivity: [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2] };
      for (let a in n) n[a].includes(t[a]) && Object.assign(i, { [a]: t[a] });
      for (let a of ["volume", "effects", "music"]) typeof t[a] == "number" && t[a] >= 0 && t[a] <= 1 && (i[a] = t[a]);
      for (let a of ["wins", "losses", "draws", "cleared", "last", "bagBest"]) Number.isSafeInteger(t[a]) && t[a] >= 0 && t[a] <= (a === "cleared" ? 18 : a === "last" ? 17 : 1e7) && (i[a] = t[a]);
      Array.isArray(t.keys) && t.keys.length === 9 && new Set(t.keys).size === 9 && t.keys.every((a) => typeof a == "string" && /^[A-Za-z0-9]{2,22}$/.test(a)) && (i.keys = t.keys), Array.isArray(t.board) && (i.board = t.board.filter((a) => a && Number.isInteger(a.op) && a.op >= 0 && a.op < 18 && ["campaign", "arcade", "trial"].includes(a.mode) && [a.score, a.ticks, a.result].every(Number.isSafeInteger) &&
      /^[0-2]-[1-3]-(30|45|60|90|120)$/.test(String(a.rule))).slice(0, 250));
      let s = t.replay, r = s?.opts;
      s && r && Number.isInteger(r.rival) && r.rival >= 0 && r.rival < 18 && Number.isInteger(r.seed) && [0, 1, 2].includes(r.difficulty) && [1, 2, 3].includes(r.rounds) && [30, 45, 60, 90, 120].includes(r.seconds) && ["campaign", "trial", "arcade"].includes(r.mode) && Number.isSafeInteger(s.end) && s.end > 0 && s.end < 5e4 && Array.isArray(s.rounds) && s.rounds.length <= 3 && s.rounds.every((a) => Number.
      isInteger(a) && a >= 0 && a < s.end) && Array.isArray(s.keys) && s.keys.length <= s.end && s.keys.every((a) => Array.isArray(a) && a.length === 2 && a.every(Number.isSafeInteger) && a[0] >= 0 && a[0] < s.end && a[1] >= 0 && a[1] < (r.amague===1?32768:16384)) && typeof s.digest == "string" && (i.replay = s);
    } catch {
      Xc = true, Wn(i);
    }
    return i;
  }
  var ud = (i) => JSON.stringify([i.frame, i.player.hp, i.enemy.hp, i.player.points, i.enemy.points, i.winner, i.reason, i.stats, i.history]), zs = class {
    constructor(e, t = null, n = -1) {
      this.playback = t;
      this.segment = n;
      if(t&&e.equipo==null)e={...e,equipo:"0000000"}
      if (this.f = new Yr(e), this.tape = t || { opts: this.f.opts, keys: [], rounds: [0], end: 0, digest: "" }, t && n > 0) for (; this.f.frame < t.rounds[n] && this.f.state !== "end"; ) this.tick(0);
    }
    playback;
    segment;
    f;
    tape;
    previous = 0;
    cursor = 0;
    poseIndex=0;
    lastPose=null;
    tick(e,sample=null) {
      let { f: t, tape: n } = this;
      if (this.playback) {
        for (; this.cursor < n.keys.length && n.keys[this.cursor][0] <= t.frame; ) this.previous = n.keys[this.cursor++][1];
        e = this.previous;
      } else !t.training && this.previous !== e && (n.keys.push([t.frame, e]), this.previous = e);
      if(this.playback){
        while(this.poseIndex<n.motion?.length&&n.motion[this.poseIndex][0]<=t.frame)
          this.lastPose=n.motion[this.poseIndex++][1]
        sample=this.lastPose
      }else if(!t.training&&sample!==this.lastPose){
        (n.motion??=[]).push([t.frame,sample]);this.lastPose=sample
      }
      let s = t.round;
      t.step(e,sample), t.round !== s && !this.playback && t.opts.mode !== "practice" && t.opts.mode !== "tutorial" && n.rounds.push(t.frame);
    }
    get done() {
      return this.f.state === "end" || !!this.playback && this.segment >= 0 && this.f.frame >= (this.tape.rounds[this.segment + 1] ?? this.tape.end);
    }
    valid() {
      return this.f.state === "end" && this.f.frame === this.tape.end && ud(this.f) === this.tape.digest;
    }
    commit(e) {
      let { f: t, tape: n } = this, s = t.opts;
      if(t.bag){
        if(t.bag.drill&&t.bag.elapsed>=t.bag.limit&&t.bag.score>e.bagBest){
          e.bagBest=t.bag.score;t.bag.record=true;Wn(e)
        }
        return
      }
      if (!t.winner || this.playback || t.training) return;
      let r = t.winner === "player", a = t.stats;
      r ? (e.wins++, s.mode === "campaign" && (e.cleared = Math.max(e.cleared, s.rival + 1))) : t.winner === "draw" ? e.draws++ : e.losses++, n.end = t.frame, n.digest = ud(t), e.replay = n, e.last = s.rival;
      let o = Math.max(0, Math.round((r ? 1e3 : 0) + a.counters * 60 + a.dodges * 25 + t.player.points * 3 - a.received * 20 + (s.mode === "trial" && r ? t.left / 3 : 0)));
      e.board.unshift({ op: s.rival, mode: s.mode, score: o, ticks: t.frame, result: r ? 1 : t.winner === "draw" ? 0 : -1, rule: [s.difficulty, s.rounds, s.seconds].join("-") }), e.board.length = Math.min(250, e.board.length), Wn(e);
    }
  };
  function dd(i) {
    try {
      if (i.motion&&!JuegosTV.validMotion(i))return false;
      if (i.rounds.length < 1 || i.rounds[0] !== 0 || !i.rounds.every((t, n, s) => !n || t > s[n - 1]) || !i.keys.every((t, n, s) => !n || t[0] > s[n - 1][0])) return false;
      let e = new zs(i.opts, i);
      for (let t = 0; t < i.end; t++) {
        let n = e.f.round;
        if (e.tick(0), n !== e.f.round && i.rounds[e.f.round - 1] !== t + 1) return false;
      }
      return e.valid() && i.rounds.length === e.f.round;
    } catch {
      return false;
    }
  }
  var jo = (i) => Number.isFinite(i) ? Math.max(0, Math.min(1, i)) : 0, Vr = 2 * Math.PI, m_ = [38, 36, 34, 33, 38, 41, 31, 33], g_ = [[53, 57, 60, 64], [52, 55, 62, 67], [50, 53, 57, 60], [49, 55, 57, 64], [53, 57, 60, 64], [53, 57, 60, 67], [53, 58, 62, 69], [52, 55, 58, 61]], __ = [[2, 69, 5, 72, 7, 74, 11, 69, 14, 64], [2, 67, 6, 64, 12, 62], [3, 65, 6, 69, 10, 72, 11, 69, 14, 65], [0, 64, 5, 61,
  11, 57, 15, 64], [2, 65, 4, 69, 7, 74, 9, 76, 12, 77], [3, 76, 6, 72, 14, 69], [1, 70, 4, 69, 6, 67, 12, 65], [0, 64, 3, 61, 7, 64, 10, 67, 14, 69]], md = {}, fd = { keys: 1.7, reed: 1, bass: 1.4, noise: 1.5, room: 4 };
  function* v_() {
    let i = 937139;
    for (let e of Object.keys(fd)) {
      let t = fd[e], n = e === "noise" ? 24e3 : 16e3, s = e === "room", r = new AudioBuffer({ numberOfChannels: s ? 2 : 1, length: n * t, sampleRate: n });
      for (let a = 0; a < r.numberOfChannels; a++) {
        let o = r.getChannelData(a), c = 0, l = 0, h = 0, u = 0, d = 0, f = 0, g = 0, _ = 1.936 * Math.cos(Vr * (538 + 29 * a) / n), m = 1.91 * Math.cos(Vr * (1100 - 44 * a) / n);
        for (let p = 0; p < o.length; p++) {
          (p & 8191) === 8191 && (yield);
          let T = p / n, v = T * Vr * (e === "bass" ? 65.406 : 261.626);
          if (s || e === "noise") {
            i = Math.imul(i, 1664525) + 1013904223 >>> 0;
            let S = i / 2147483648 - 1;
            if (!s) o[p] = S;
            else {
              c += 0.3 * (S - c), l += 0.108 * (c - l), h += 0.15 * (l - h);
              let C = 8e-3 * S + _ * u - 0.937024 * d, R = 8e-3 * S + m * f - 0.912025 * g;
              d = u, u = C, g = f, f = R;
              let w = 0.68 + 0.12 * Math.sin(T * Vr * 1.25 + a) + 0.095 * Math.sin(T * Vr * 2.75);
              o[p] = Math.min(1, T * 15, (t - T) * 15) * w * (1.7 * (l - h) + 0.18 * (c - l) + C + R * 0.74);
            }
          } else e === "keys" ? o[p] = 0.56 * Math.sin(v + 1.5 * Math.exp(-T * 16) * Math.sin(v * 2.005)) + 0.19 * Math.sin(v * 0.996) + 0.08 * Math.sin(2 * v) * Math.exp(-T * 7) : e === "bass" ? o[p] = 0.78 * Math.sin(v) + 0.2 * Math.sin(2 * v) + (0.18 * Math.sin(3 * v) + 0.11 * Math.sin(4 * v) + 0.09 * Math.sin(5 * v)) * Math.exp(-T * 9) : o[p] = 0.44 * Math.sin(v + 0.06 * Math.sin(T * 32)) + 0.19 *
          Math.sin(v * 1.006) + 0.12 * Math.sin(2 * v) + 0.09 * Math.sin(3 * v) + 0.04 * Math.sin(5 * v);
        }
      }
      md[e] = r;
    }
  }
  var gd = v_(), pd = false;
  function y_() {
    if (pd || typeof window > "u" || !window.requestIdleCallback || !window.AudioBuffer) return;
    pd = true;
    function i(e) {
      let t = performance.now();
      for (; e.timeRemaining() > 2 && performance.now() - t < 3; ) if (gd.next().done) return;
      window.requestIdleCallback(i);
    }
    window.requestIdleCallback(i);
  }
  var Qo = class {
    constructor() {
      y_();
    }
    live;
    sceneName = "menu";
    intensity = 0;
    levels = [0.75, 0.58, 0.9];
    held = false;
    unavailable = false;
    unlock() {
      if (this.unavailable) return;
      if (!this.live) {
        let t;
        try {
          t = new AudioContext({ latencyHint: "interactive" }), this.live = new qc(t), this.applyMix(), this.live.scene(this.sceneName, this.intensity);
        } catch {
          this.unavailable = true, t?.close().catch(() => {
          });
          return;
        }
      }
      let e = this.live.ctx;
      e.state !== "running" && e.resume().catch(() => {
      });
    }
    mix(e, t, n) {
      this.levels = [jo(e), jo(t), jo(n)], this.applyMix();
    }
    applyMix() {
      const [master,music,fx]=this.levels
      this.live?.mix(this.held?0:master,music,fx)
    }
    hold(held) {
      if(this.held===held)return
      this.held=held
      // Visibility can change with no animation frame and no active context.
      // Never unlock here or replace the player's master / ducked levels.
      if(this.live)this.live.level(this.live.master,held?0:this.levels[0])
    }
    scene(e, t) {
      this.sceneName = e, this.intensity = jo(t), this.live?.scene(e, this.intensity);
    }
    play(e, t = "", n = 0) {
      this.live?.event(e, Number(t) || 0, Math.sign(n) || 0);
    }
    stop() {
      this.live?.stop(), this.live = void 0;
    }
  }, qc = class {
    constructor(e) {
      this.ctx = e;
      Object.assign(this,JuegosTV.ringMaster(this))
      this.duck = this.bus(this.music), this.score = this.bus(this.duck, 0), this.air = this.bus(this.fx), this.bed = this.bus(this.air, 0);
      let n = e.createDelay();
      n.delayTime.value = 0.271, this.echo = this.bus(n, 0.22);
      let s = e.createBiquadFilter();
      s.frequency.value = 2300, n.connect(s).connect(this.score);
      let r = this.bus(n, 0.29);
      for (s.connect(r); !gd.next().done; ) ;
      this.samples = md;
      this.club = new JuegosTV.BoxingAudio(this,PULSO_FX);
      if(typeof PULSO_CLUB==="string")this.theme=JuegosTV.clubTheme(this,PULSO_CLUB)
      let a = e.createBufferSource();
      a.buffer = this.samples.room, a.loop = true, a.connect(this.bed), a.start(), this.pollId = window.setInterval(() => this.clock(), 34);
    }
    ctx;
    master;
    music;
    fx;
    score;
    bed;
    duck;
    air;
    echo;
    mode;
    power = 0;
    next = 0;
    beat = 0;
    pollId;
    seed = 817307;
    samples;
    lastNav = -2;
    lastHit = -2;
    lastCue = -2;
    lastShout = -2;
    random() {
      return this.seed = Math.imul(this.seed, 1664525) + 1013904223 >>> 0, this.seed / 4294967296;
    }
    bus(e, t = 1) {
      let n = this.ctx.createGain();
      return n.gain.value = t, n.connect(e), n;
    }
    level(e, t, n = 0.018) {
      let s = this.ctx.currentTime;
      e.gain.cancelScheduledValues(s), e.gain.setTargetAtTime(t, s, n);
    }
    mix(e, t, n) {
      this.level(this.master, e), this.level(this.music, t), this.level(this.fx, n);
    }
    scene(e, t) {
      this.club.scene(e,Y.harbor)
      if (this.power = t, e === this.mode) return;
      this.theme?.cue(e)
      let n = this.mode === "pause";
      this.mode = e, e !== "pause" && (!n && (e === "fight" || e === "menu") && (this.beat = 0), this.next = this.ctx.currentTime + 0.04), this.level(this.score, this.theme?.playing||e === "pause" ? 0 : e === "gym" ? 0.47 : e === "fight" ? 0.66 : e === "end" ? 0.36 : 0.92, e === "pause" ? 0.022 : 0.05), this.level(this.bed, e === "fight" ? 0.038 : e === "end" ? 0.043 : e === "menu" ? 0.044 : 0, e === "pause" ? 0.027 : 0.12);
    }
    stop() {
      this.theme?.stop()
      this.club.disposed=true;clearInterval(this.pollId), this.ctx.close().catch(() => {
      });
    }
    envelope(e, t, n, s, r, a, o = 0, c = 3e-3, l = 0.72, h = false) {
      let u = this.ctx.createGain();
      if (t.connect(u), o) {
        let f = this.ctx.createStereoPanner();
        f.pan.value = o, u.connect(f).connect(n);
      } else u.connect(n);
      h && u.connect(this.echo);
      let d = u.gain;
      d.setValueAtTime(0, s), d.linearRampToValueAtTime(a, s + c), d.exponentialRampToValueAtTime(a * 0.29, s + r * l), d.exponentialRampToValueAtTime(1e-5, s + r), e.start(s), e.stop(s + r + 5e-3);
    }
    tone(e, t, n, s, r, a = 0, o = this.fx, c = false) {
      let l = this.ctx.createOscillator();
      l.type = c ? "triangle" : "sine", l.frequency.setValueAtTime(t, e), l.frequency.exponentialRampToValueAtTime(n, e + Math.min(0.13, s * 0.76)), this.envelope(l, l, o, e, s, r, a, 2e-3, 0.46);
    }
    noise(e, t, n, s, r, a = 0, o = this.fx, c = 3e-3, l = 0.85) {
      let h = this.ctx.createBufferSource();
      h.buffer = this.samples.noise, h.playbackRate.value = 0.85 + 0.27 * this.random();
      let u = this.ctx.createBiquadFilter();
      u.type = "bandpass", u.Q.value = l, u.frequency.setValueAtTime(t, e), u.frequency.exponentialRampToValueAtTime(n, e + s * 0.82), h.connect(u), this.envelope(h, u, o, e, s, r, a, c, 0.6);
    }
    note(e, t, n, s, r, a = 0, o = this.score) {
      let c = this.ctx.createBufferSource();
      c.buffer = this.samples[e];
      let l = 2 ** ((n - (e === "bass" ? 36 : 60)) / 12);
      c.playbackRate.value = l, this.envelope(c, c, o, t, Math.min(s, c.buffer.duration / l - 8e-3), r, a, e === "bass" ? 6e-3 : 0.014, 0.64, e === "reed" && o === this.score);
    }
    clock() {
      if (!this.mode || this.mode === "pause" || this.ctx.state !== "running" || this.theme?.playing) return;
      // The menu must not start a second arrangement while the club loop
      // decodes. A codec failure releases the clock, as does entering a bout.
      if(this.theme?.pending && this.mode!=="fight")return
      let e = this.ctx.currentTime, t = this.mode === "fight", n = 15 / (t ? 126 : 110);
      if (this.next < e - 0.02) {
        let s = Math.ceil((e - this.next) / n);
        this.next += s * n, this.beat += s;
      }
      for (; this.next < e + 0.145; ) {
        let s = this.beat++ % 256, r = s >> 4, a = s % 16, o = r % 8, c = this.next + a % 2 * n * (t ? 0.035 : 0.085), l = t && this.power > 0.53, h = this.mode === "end", u = m_[o];
        if (a === 0 || !h && (a === 6 || a === 11 || l && a === 14)) {
          let d = a === 6 || a === 14;
          this.note("bass", c, u + (d ? 12 : 0), n * (a ? 2.3 : 4.5), d ? 0.112 : 0.199);
        }
        if ((a === 0 || !h && (a === 7 || a === 13 && r % 2 === 0)) && g_[o].forEach((d, f) => this.note("keys", c + 9e-3 * f, d, n * (a === 0 ? 7 : 2.25), a ? 0.037 : 0.049, -0.27 + f * 0.17)), !h) {
          if ((a === 0 || a === 10 || a === 8 && r % 2 === 1 || t && (a === 6 || l && a === 14)) && (this.tone(c, 155, 47, 0.245, 0.292, 0, this.score), this.noise(c, 5100, 510, 0.039, 0.066, 0, this.score)), a === 4 || a === 12 || l && a === 15 && o % 2 === 1) {
            let d = a === 15 ? 0.5 : 1;
            this.tone(c, 227, 151, 0.114, 0.114 * d, 0, this.score), this.noise(c, 3600, 960, 0.184, 0.16 * d, -0.14, this.score), this.noise(c + 0.016, 2300, 1140, 0.143, 0.098 * d, 0.14, this.score);
          }
          if (a % 2 === 0 || l || a === 15 && o % 2 === 1) {
            let d = a === 14 && (r % 2 === 1 || l);
            this.noise(c, 8900, 5800, d ? 0.175 : 0.055, a % 4 === 2 ? 0.066 : 0.035, a % 4 === 2 ? -0.28 : 0.3, this.score);
          }
          if (!t || l || r >= 8) {
            let d = __[o];
            for (let f = 0; f < d.length; f += 2) d[f] === a && this.note("reed", c, d[f + 1] - (r >= 8 ? 12 : 0), n * (f === d.length - 2 ? 4 : 2.3), t ? 0.051 : 0.078, 0.12);
          }
          !this.club.bank && t && a === 9 && (r % 2 === 0 || l) && (this.noise(c, 490, 1140, 0.33, 0.099 + this.power * 0.073, 0.12, this.air, 0.09, 2.5), this.noise(c + 0.34, 1040, 410, 0.47, 0.12 + this.power * 0.105, -0.09, this.air, 0.044, 1.7));
        }
        this.next += n;
      }
    }
    duckMusic(e, t, n) {
      for (let s of [this.duck, this.air]) this.level(s, n, 8e-3), s.gain.setTargetAtTime(1, e + t, 0.115);
    }
    cheer(e, t) {
      if(this.club.bank)return this.club.cheer(e,t);
      if (this.mode==="gym"||e < this.lastShout + 0.19) return;
      this.lastShout = e;
      let n = this.ctx.createBufferSource();
      n.buffer = this.samples.room, n.playbackRate.value = 0.88 + 0.25 * this.random(), this.envelope(n, n, this.air, e, 1.66, t, 0, 0.146, 0.67), this.noise(e + 0.13, 1320, 540, 1.02, 0.09 * t, -0.26, this.air, 0.18, 3), t > 0.6 && this.tone(e + 0.32, 1370, 1880, 0.39, 0.011, 0.52, this.air);
    }
    ring(e) {
      this.club.bell(e);
      this.noise(e, 4100, 1200, 0.075, 0.157), [640, 647, 1040, 1612, 2251, 3049].forEach((t, n) => this.tone(e, t * 1.003, t, 1.9 - 0.21 * n, [0.14, 0.082, 0.09, 0.045, 0.038, 0.02][n], n % 2 ? 0.18 : -0.18));
    }
    event(e, t, n) {
      let s = this.ctx.currentTime, r = n * 0.22;
      switch (e) {
        case "nav":
          if (s - this.lastNav < 0.041) break;
          this.lastNav = s, this.tone(s, 566, 732, 0.061, 0.092, r), this.noise(s, 4150, 1140, 0.045, 0.065);
          break;
        case "select":
        case "back":
          this.tone(s, 440, 440, 0.113, 0.105), this.tone(s + 0.055, e === "back" ? 370 : 660, e === "back" ? 294 : 880, 0.142, 0.093);
          break;
        case "warn": {
          let a = t % 3, o = [740, 554, 294][a], c = [1109, 370, 294][a], l = [0.44, -0.44, 0][a];
          this.lastCue = s, this.duckMusic(s, 0.26, 0.19), this.tone(s, o, o, 0.091, 0.093, l, this.fx, true), this.tone(s + 0.086, c, c, 0.149, 0.125, l, this.fx, true), t >= 3 && this.tone(s + 0.152, c * 2, c * 2, 0.091, 0.064, l);
          break;
        }
        case "feint":
          this.noise(s, 950, 2100, 0.12, 0.154, r, this.fx, 0.028);
          break;
        case "swing":
          this.noise(s, 430, 2300, 0.122, 0.171, r, this.club.out, 0.019);
          this.noise(s+.017, 1830, 276, 0.186, 0.104, r*.45, this.club.out, 0.03);
          break;
        case "dodge":
          this.noise(s, 2150, 280, 0.256, 0.193, -r, this.club.out, 0.031);
          this.noise(s+.021, 730, 120, 0.221, 0.12, r, this.club.out, 0.038);
          break;
        case "block":
        case "parry":
          this.tone(s, 169, 89, 0.127, 0.147, r), this.noise(s, 1110, 386, 0.132, 0.38, r), this.noise(s + 0.017, 3230, 1140, 0.082, 0.17, -r);
          break;
        case "hurt":
        case "land":
        case "counter": {
          if (s - this.lastHit < 0.018) break;
          this.lastHit = s;
          let a = e === "counter" || t > 17, o = e === "hurt";
          s - this.lastCue > 0.25 && this.duckMusic(s, 0.102, 0.43), this.tone(s, o ? 126 : 204 + this.random() * 26, o ? 42 : 64, a ? 0.338 : 0.224, 0.42, r), this.tone(s + 6e-3, o ? 243 : 334, 111, 0.083, 0.196, -r, this.fx, true), this.noise(s, o ? 1230 : 2870, 435, 0.16, 0.47, r), this.noise(s + 0.024, 670, 240, 0.188, 0.32, -r), a && this.cheer(s + 0.025, 0.49);
          break;
        }
        case "star":
          [880, 1320, 1760].forEach((a, o) => this.tone(s + o * 0.044, a, a, 0.23, 0.079 - o * 9e-3, 0.22));
          break;
        case "special":
          this.tone(s, 123, 653, 0.19, 0.154, 0, this.fx, true), this.noise(s, 361, 2580, 0.31, 0.183, 0, this.fx, 0.1);
          break;
        case "down":
          this.duckMusic(s, 0.44, 0.13), this.tone(s + 0.042,115,49,.235,.112), this.noise(s + .092,940,237,.308,.138), this.cheer(s + 0.33, 0.84);
          break;
        case "count":
          // The first count lands 2-4 ticks after the hips. Keep its
          // upper component above the canvas instead of doubling the bass.
          this.tone(s,790+15*t,403,.135,t===1?.235:.19), this.tone(s,116,85,.16,t===1?.173:.19);
          break;
        case "rise":
          this.cheer(s, 0.54), this.tone(s, 222, 442, 0.246, 0.108);
          break;
        case "bell":
        case "break":
        case "end":
          this.duckMusic(s, 0.452, 0.25), this.ring(s), e !== "bell" && this.ring(s + 0.278), this.cheer(s + 0.215, 0.64);
          break;
        case "win":
        case "lose": {
          let a = e === "win";
          (a ? [62, 65, 69, 72, 74, 81] : [62, 60, 58, 57, 53, 50]).forEach((c, l) => {
            let h = s + 0.2 + l * (a ? 0.098 : 0.193);
            this.note("reed", h, c, 0.575, 0.131, 0, this.fx), this.note("keys", h, c - 12, 0.781, 0.127, -0.19, this.fx);
          }), a && this.cheer(s + 0.83, 0.83);
          break;
        }
      }
    }
  };
  var Y = hd(), Ci = tt("ui"), jc = tt("scene"), $ = (i) => qo[i][Y.lang], Un = new Qo(), Je = new Zo(), Bt = new $o(Y, cl), hi = new Ko(Y), Qt;
  const clubArt=JuegosTV.ringArt()
  let artShown=false
  jc.style.opacity="0"
  if(!Y.volume)Y.volume=.75
  if(!Y.music)Y.music=.5
  if(!Y.effects)Y.effects=.85
  try {
    Qt = new Xo(jc, Y.quality);
  } catch (i) {
    throw tt("fatal").textContent = $("webgl"), i;
  }
  var ke = "home", qe = null, ci = "campaign", un = 0, Ri = -1, il = true, Yc = "results", sl = "home", Qc = "home", eh = "results", th = "options", el = 0, Hs = 0, _n = -1, Dn = 0, Vs = 0, Zc = 0, _d = "off", bd = "", vd = 0, yd = 0.75, Gs = 0, ol = false, Wr = 1;
  Y.replay && !dd(Y.replay) && (Y.replay = null, Wn(Y));

  const story=createStory('pu',CHAPTERS,{
    cornerGoal,
    // A deliberate raise can advance only an explicit, visible action.
    // Never dispatch the focused item, a punch or a star during combat.
    pointMenu:()=>!tt("cornerLoading")&&(ke==="select"||ke==="locker"||ke==="home"&&JuegosTV.locker)?Ci:null,
    armButton:()=>{
      if(ke==="fight"){
        if(impactReel.view)return reelButton
        const f=qe?.f
        return f&&!qe.playback&&f.opts.mode!=="campaign"&&["intro","break"].includes(f.state)?tt("skip"):null
      }
      if(ke==="webcam"&&Je.canPlay)return Ci.querySelector('[data-act=cameraGo]')
      if(ke==="pause")return Ci.querySelector('[data-act=resume]')
      if(ke==="results"||ke==="home"&&Y.cleared>0&&Y.cleared<qt.length)
        return !tt("cornerLoading")&&Ci.querySelector('[data-act=campaign].primary')
      return null
    },
    audioEngine:()=>{Un.unlock();return Un.live},audioState:updateAudibility,
    en:()=>!!Y.lang,volume:()=>Y.volume,effects:()=>Y.effects,still:()=>Y.reduced,flash:()=>Y.flashes,quality:()=>Y.quality,
    summary:()=>Y.cleared+' / 18  ·  '+kc[Math.min(2,Math.floor(Y.cleared/6))],
    camera:()=>Je,playing:()=>ke==='fight',pause:()=>Ws(),home:()=>at('home'),
    erase:()=>{Object.assign(Y,{cleared:0,wins:0,losses:0,draws:0,last:0,training:false,bagBest:0,board:[],replay:null});Wn(Y)},
    resetTime:()=>{Zc=performance.now()},pump:()=>Je.poll(false),
    duck:on=>{
      if(on)Un.scene("film",0)
      Un.mix(Y.volume,Y.music*(on?.23:1),Y.effects*(on?.4:1))
      if(!on&&!Y.reduced&&ke==="fight"&&qe?.f.state==="intro"){
        // Carry the chapter into the fight without an abrupt cut.
        // Open from the blue corner during the existing pre-round countdown.
        jc.animate?.([{opacity:.08,filter:"saturate(.46)"},{opacity:1,filter:"saturate(1)"}],
          {duration:540,easing:"ease-out"})
      }
    },
    champion:()=>{
      Un.scene('end',1)
      Un.mix(Y.volume,Y.music*.87,Y.effects)
      Qt.select(17,2)
    },
    film:(t,dt)=>Qt.draw(dt,qe?.f??null,0)
  })
  // Winning the title is saved before the knockdown and its slow replay.
  // Recover the epilogue after closing the tab during that final sequence.
  if(Y.cleared===qt.length&&!story.progress.finished)story.progress.pending=true
  if(location.hash==='#qa')window.storyTest={story,world:Qt,start:n=>ji('campaign',n),practice:(id=0)=>ji('practice',id),get fight(){return qe?.f},get fallPose(){return knockView?.view},get reel(){return impactReel},cam:Je}
 
  function Qi(i, e = 2600) {
    clearTimeout(vd), tt("toast").textContent = i, vd = window.setTimeout(() => tt("toast").textContent = "", e);
  }
  var nh = (i) => $(i ? "on" : "off"), ih = (i) => $(["easy", "normal", "expert"][i]), x_ = (i) => $(["low", "mid", "high"][i]), Hr = (i, e, t = 1) => (i + e + t) % e, Ai = (i) => Math.round(i * 100) + "%", b_ = (i) => `<span class="headpic" style="background-position:${20 * (i % 6)}% ${50 * Math.floor(i / 6)}%"></span>`, Le = (i, e, t = "", n = "") => `<button data-act="${i}" class="btn ${n}">${t ?
  oi(t) : ""}<span>${e}</span>${n.includes("primary") ? oi("next") : ""}</button>`, Gr = (i, e, t, n = "") => `<button data-act="${i}" class="small ${i}" title="${$(e)}" aria-label="${$(e)}">${oi(t)}${n}</button>`, St = (i, e, t) => `<button data-act="${i}" class="opt"><span>${$(e)}</span><b>${oi("left")}${t}${oi("right")}</b></button>`, ll = () => [...Ci.querySelectorAll("button[data-act]:not([di\
sabled])")].filter((i) => !i.hidden);
  function tl(i, e = true) {
    let t = ll();
    t.length && (Dn !== i && Un.play("nav"), Dn = (i + t.length) % t.length, t[Dn].focus({ preventScroll: true }), e && t[Dn].scrollIntoView({ block: "nearest", inline: "nearest" }));
  }
  function M_() {
    document.documentElement.lang = Y.lang ? "en" : "es", document.body.className = [Y.big ? "large" : "", Y.contrast ? "contrast" : "", Y.reduced ? "reduced" : ""].join(" "), Qt.reduced = Y.reduced, Qt.quality = Y.quality, Qt.rayMode = Y.rayMode, Je.lang = Y.lang, Je.sensitivity = Y.sensitivity, Un.mix(Y.volume, Y.music, Y.effects);
  }
  function Ln(i, e, t, n = false, s = "PULSO　/　BOXING") {
    Ci.innerHTML = `<section class="panel ${n ? "wide" : ""}"><div class="overline"><i></i>${s}</div><h1>${i}</h1><div class="sheet">${t}</div>${e ? Le(e, $("back"), "back", "back") : ""}</section>`;
  }
  // El diario se puede releer desde el menú sin marcar escenas ni reiniciar la liga.
  const cornerText=(es,en)=>Y.lang?en:es
  const victories=[
    ["El lunes, Inés vuelve del banco con el primer recibo. Quedan dos meses.","On Monday Inés comes back from the bank with the first receipt. Two months left."],
    ["La bolsa de Nael no alcanza para otro mes. Inés pide una tasación.","Nael’s purse falls short of another month. Inés calls an appraiser."],
    ["Vega abre un turno los sábados. Con las doce cuotas y la bolsa de Silvo pagan el segundo mes.","Vega opens a Saturday class. Twelve dues and Silvo’s purse pay for month two."],
    ["Dante le pide a Vega un recibo por las doce cuotas. El próximo sábado vuelven todos.","Dante asks Vega for a receipt for all twelve dues. They’re all coming back next Saturday."],
    ["Inés paga el último mes atrasado con las bolsas de Dante y Teo.","The purses from Dante and Teo let Inés clear the last arrears."],
    ["La liga confirma a Vega para la segunda rueda. Inés le pasa el teléfono del dueño.","Vega qualifies for the second stage. Inés gives him the landlord’s number."],
    ["Primera entrega para la garantía. El calefón del vestuario vuelve a funcionar.","First payment toward the deposit. The locker room has hot water again."],
    ["Bruno deja la llave bajo la libreta de cuotas. Hay cruces hasta en la primera página.","Bruno leaves his key under the ledger. The crosses go back to the first page."],
    ["Vega hace las cuentas en casa. Inés trabajó sesenta y dos horas la semana pasada.","Vega does the math at home. Inés worked sixty-two hours last week."],
    ["La clase del sábado pide una reunión. Seis de los doce van directo del turno noche.","The Saturday class calls a meeting. Six arrive straight from the night shift."],
    ["El martes, el contador de Dante se lleva los recibos de la liga.","Dante’s accountant takes the league receipts home on Tuesday."],
    ["Con la bolsa de Volta completan el primer mes de garantía. Inés guarda la entrada.","Volta’s purse covers the first month of the deposit. Inés keeps her ticket."],
    ["Omar se lleva el formulario. Esa noche lo reciben todos los gimnasios de la liga.","Omar takes the form. That night every gym in the league gets a copy."],
    ["La liga reconoce el descuento doble. Arno todavía no devolvió la birome.","The league admits the double charge. Arno still has Vega’s pen."],
    ["Por primera vez, las cuotas alcanzan para pagar las clases de Inés y las de Vega.","For the first time, the dues cover both Inés’s classes and Vega’s."],
    ["El médico le da el alta después del combate. Bruno lo espera con el bolso al hombro.","The doctor clears Vega after the bout. Bruno’s outside with his kit."],
    ["La liga confirma la bolsa de la final. Inés vuelve a sumar las cifras y llama al dueño.","The league confirms the purse for the final. Inés adds everything up again and calls the landlord."],
    ["Campeón de la liga local. Con la garantía cubierta, el lunes se firma por tres años.","Local league champion. The deposit is covered. On Monday they sign for three years."]
  ]
  function cornerGoal(j){
    const k=[0,1,2,1,2,0,1,0,2,0,2,1,2,1,0,1,0,2][j]
    return {k,kind:["block","dodge","counter"][k],goal:[2,1,1][k]+Math.floor(j/6)}
  }
  function cornerTask(f){
    const {k,goal}=cornerGoal(f.opts.rival)
    const done=[f.stats.blocks,f.stats.dodges,f.stats.counters][k]||0
    const name=Y.lang?["blocks","dodges","counters"][k]:["bloqueos","esquivas","contras"][k]
    return (done>=goal?"★ ":"")+cornerText("Desafío de Inés","Inés’ challenge")+" · "+name+" "+Math.min(done,goal)+"/"+goal
  }
  function cornerResult(f){
    const won=f.winner==="player",j=f.opts.rival,name=qt[j].name
    const who=f.down==="enemy"?name:"Vega"
    const ko=f.reason==="TKO"?cornerText(who+" cayó tres veces en el asalto "+f.round+". El árbitro detuvo la pelea.",who+" went down three times in round "+f.round+". The referee stopped the fight."):
      f.reason==="KO"?cornerText(who+" no se levantó antes de la cuenta de diez.",who+" did not beat the count."):""
    let text=ko?"<p class=cornerNote>"+ko+"</p>":""
    if(f.opts.mode!=="campaign")return text
    const loss=Y.lang?["Try a counter after the first dodge.","Let the gloves come down before aiming high.","Give yourself room and wait for the second punch."]:
      ["Probá una contra después de la primera esquiva.","Esperá a que baje los guantes antes de apuntar arriba.","Tomá distancia y esperá el segundo golpe."]
    const rematch=Y.cleared>j
    const reply=won?cornerText(...victories[j]):(rematch?
      cornerText("Inés · Esta revancha no cambia lo que ganamos. ","Inés · This rematch doesn’t undo our wins. "):
      cornerText("Inés · Seguimos en la liga. ","Inés · We're still in the running. "))+loss[f.stats.dodges===0?0:f.stats.landed*2<f.stats.thrown?1:2]
    return text+"<p class=cornerNote>"+reply+"</p><div class=line>"+cornerTask(f)+"</div>"
  }
  function knowsRival(j){
    const scene=CHAPTERS[j]
    return j>=0&&j<qt.length&&!!scene&&(j<Y.cleared||j===Y.cleared&&!!story.progress.seen[scene.no])
  }
  function chapterBook(){
    if(Ci.querySelector(".chapter-file"))Qt.select(0)
    const cur=Math.min(17,Y.cleared)
    const rows=CHAPTERS.map((scene,j)=>{
      if(j===18?!story.progress.finished:j>cur)return ""
      const play=Le("chapter"+j,(j<18?(j+1)+" · "+qt[j].name+" / ":"")+(Y.lang?scene.en:scene.title),"play")
      const card=knowsRival(j)?`<button class="btn chapter-card" data-act="profile${j}" aria-label="${cornerText("Ficha de ","Profile of ")+qt[j].name}">${oi("info")}<span>${cornerText("Ficha","Profile")}</span></button>`:""
      return '<div class="chapter-row">'+play+card+'</div>'
    }).join("")
    Ln(cornerText("El gimnasio","The gym"),"home","<p>"+cornerText("Inés y Vega entran en la liga local para salvar el gimnasio. Volvé a ver cada capítulo sin cambiar tu partida.","Inés and Vega enter the local league to save the gym. Replay each chapter without changing your save.")+"</p>"+rows,true,cornerText("Historia","Story")+"  /  "+Y.cleared+" · 18")
  }
  function showRivalFile(j){
    if(ke!=="chapters"||story.active||!knowsRival(j))return
    const scene=CHAPTERS[j],top=Ci.querySelector(".sheet").scrollTop
    // The file uses the standing opponent. The film loads its own venue.
    Qt.select(j,Qt.arenaId)
    const replay=Le("chapter"+j,cornerText("Volver a ver","Replay chapter"),"play","primary")
    Ci.innerHTML=`<section class="panel chapter-file" data-rival="${j}" data-from="${top}">
      <div class="overline"><i></i>${cornerText("Historia · Capítulo ","Story · Chapter ")+ks(j+1)}</div>
      <h1>${Y.lang?scene.en:scene.title}</h1>
      <div class="sheet"><div class="chapter-bio">${b_(j)}${rivalProfile(j,true)}</div></div>
      ${replay}${Le("profileBack",cornerText("Volver a capítulos","Back to chapters"),"back","back")}
    </section>`
    tl(0,false)
  }
  function chapterReturn(action,top){
    at("chapters",false,action)
    Ci.querySelector(".sheet").scrollTop=top
    document.activeElement?.scrollIntoView({block:"nearest"})
  }
  function closeRivalFile(){
    const file=Ci.querySelector(".chapter-file")
    if(ke==="chapters"&&file)chapterReturn("profile"+file.dataset.rival,+file.dataset.from)
  }
  // Up and down always advance a whole chapter, even in the Profile
  // column. The epilogue and an unplayed chapter have only a film.
  function chapterMove(buttons,target,direction){
    const row=target.closest(".chapter-row")
    if(!row){
      if(!target.classList.contains("back")||direction!=="up"&&direction!=="down")return false
      const rows=Ci.querySelectorAll(".chapter-row")
      if(!rows.length)return false
      const index=direction==="up"?rows.length-1:0
      tl(buttons.indexOf(rows[index].firstElementChild))
      return true
    }
    let next
    if(direction==="left"||direction==="right"){
      next=direction==="left"?row.firstElementChild:row.lastElementChild
    }else{
      const sibling=direction==="up"?row.previousElementSibling:row.nextElementSibling
      next=sibling?.classList.contains("chapter-row")?
        (target.classList.contains("chapter-card")?sibling.lastElementChild:sibling.firstElementChild):
        Ci.querySelector(".btn.back")
    }
    if(!next)return false
    tl(buttons.indexOf(next))
    return true
  }
  function readChapter(j){
    if(ke!=="chapters"||!CHAPTERS[j]||(j===18?!story.progress.finished:j>Y.cleared))return
    const scene=CHAPTERS[j],file=Ci.querySelector(".chapter-file")
    const top=file?+file.dataset.from:Ci.querySelector(".sheet").scrollTop
    Qt.select(Math.min(j,17))
    story.revisit(scene,()=>{Qt.select(0);chapterReturn("chapter"+j,top)})
  }
  function prepareBout(mode,j,m=-1){
    const overlay=document.createElement("div")
    overlay.id="cornerLoading";overlay.setAttribute("role","status")
    overlay.textContent=cornerText("Preparando el ring","Preparing the ring")+"  ·  Vega × "+qt[j].name
    Ci.appendChild(overlay)
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      if(!overlay.isConnected)return
      try{ji(mode,j,m)}finally{overlay.remove()}
    }))
  }
  // El motor ya cerró la pelea al registrar la tercera caída. Sólo avanza
  // la pose presentada, conservando el cuadro final y la firma de la repetición.
  let knockView=null
  const impactReel=new JuegosTV.PunchReplay()
  const reelButton=tt("impactReplay")
  story.stage.onCanvas=(home,energy,x)=>{
    if(Y.volume&&Y.effects)Un.live?.club?.canvas(home,energy,x)
    if(home&&!qe?.playback&&!Y.reduced)Bt.rumble(.55*energy)
  }
  function reelAudio(kind){
    const shot=impactReel.view?.replayShot,club=Un.live?.club
    if(!shot||!club)return
    if(kind==="finish"||Un.held||!Y.volume||!Y.effects)return club.replay("finish")
    const hit=shot.hit
    let x=.5+hit.side*.17
    if(kind==="head"||kind==="body"){
      const projected=hit.point&&contactScreen(hit.point)
      if(projected){
        x=projected.x
        shot.soundDepth=Qt.camera.position.distanceTo(new Cn(...projected.point))
      }
    }else if(Number.isFinite(shot.soundX))x=shot.soundX
    club.replay(kind,Math.min(1,hit.force*.83),x,shot)
  }
  function leaveReel(){
    if(!impactReel.view)return
    reelAudio("finish")
    impactReel.finish()
    document.body.classList.remove("onImpact")
    reelButton.hidden=true
    Bt.clear()
  }
  reelButton.addEventListener("click",leaveReel)
  const canReplay=()=>!qe?.playback&&!Y.reduced&&story.options.replayPunch&&story.options.cinematic
  function soundReelFrame(shot){
    // Use the camera and cortical projection of this submitted frame.
    // A cold draw must never let the sound precede its picture.
    if(!shot.roomStarted){
      shot.roomStarted=true
      reelAudio("start")
    }
    if(!impactReel.sounded&&impactReel.elapsed>=JuegosTV.contactMs){
      impactReel.sounded=true
      reelAudio(shot.hit.high?"head":"body")
    }
    if(shot.scan&&!impactReel.studied&&shot.frozen&&typeof shot.fracture==="boolean"){
      impactReel.studied=true
      reelAudio(shot.fracture?"bone":"tissue")
    }
    if(!shot.soundRelease&&impactReel.elapsed>=impactReel.duration-430){
      shot.soundRelease=true
      reelAudio("return")
    }
  }
  function showingReel(f,t){
    if(!canReplay()||impactReel.owner!==f){leaveReel();return false}
    // Muting between contact and the held image cancels the whole insert.
    // Raising the level again must not reveal a leftover tail or a late crack.
    if(impactReel.view&&(Un.held||!Y.volume||!Y.effects||document.hidden))Un.live?.club?.endReplay()
    if(!impactReel.view){
      const shown=knockView?.f===f?knockView.view:f
      if(!impactReel.begin(f,shown,story.options.anatomy!==false&&JuegosTV.canScan()))return false
      Bt.clear()
      reelButton.hidden=false
      reelButton.firstElementChild.textContent=Y.lang?"REPLAY":"REPETICIÓN"
      reelButton.lastElementChild.textContent=Y.lang?"Skip  »":"Omitir  »"
      document.body.classList.add("onImpact")
    }else if(!document.hidden){
      impactReel.seek(impactReel.elapsed+Math.min(125,t))
      if(impactReel.elapsed>=impactReel.duration){
        leaveReel()
        return true
      }
    }
    reelButton.style.setProperty("--elapsed",String(impactReel.elapsed/impactReel.duration))
    return true
  }
  function presentKnockdown(f){
    knockView=null
    if(f.reason!=="TKO"||!f.down)return
    const view=Object.create(f)
    view.state="count"
    view[f.down]={...f[f.down]}
    knockView={f,view,ms:0}
  }
  function waitForDecision(f,ms,now){
    if(knockView?.f!==f)return now-Gs>(Y.reduced?100:720)
    if(!document.hidden)knockView.ms+=Math.min(66,ms)
    const actor=knockView.view[f.down]
    actor.t=Y.reduced?46:Math.min(103,knockView.ms*.06)
    // Only the presentation advances. The scored frame and its tape stay
    // frozen while the referee stops the bout and the last impact settles.
    knockView.view.frame=f.frame+actor.t
    if(knockView.ms>=(Y.reduced?160:590)&&!knockView.shown){
      knockView.shown=true
      Un.play("end")
      if(!qe.playback)Un.play(f.winner==="enemy"?"lose":"win")
      Qi(cornerText("KOT · Tercera caída en el asalto ","TKO · Third knockdown in round ")+f.round,1000)
    }
    return knockView.ms>(Y.reduced?1250:1750)
  }
  function lockerAccess(){
    if(!JuegosTV.locker)return ""
    const title=cornerText("Vestuario","Locker room")
    return `<button class="small lockerOpen" data-act="locker" aria-label="${title}" title="${title}">
      <svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.9" aria-hidden="true">
        <path d="M9 6a3 3 0 1 1 3 3v2l9 5.3c1.4.9 1.1 2.7-.7 2.7H3.7c-1.8 0-2.1-1.8-.7-2.7L12 11"/>
      </svg><span>${title}</span></button>`
  }
  function lockerFocus(key){
    const wardrobe=JuegosTV.locker
    if(!wardrobe)return
    wardrobe.focus=key
    for(const row of Ci.querySelectorAll(".wearItem")){
      const selected=row.dataset.key===key
      row.setAttribute("aria-current",String(selected))
      if(selected)tt("wearLabel").textContent=row.firstElementChild.textContent
    }
  }
  function lockerValues(){
    const wardrobe=JuegosTV.locker
    for(const option of wardrobe.rows(!!Y.lang)){
      const row=Ci.querySelector('[data-act="wear'+option.key+'"]')
      const [label,swatch,value,count]=row.children
      label.textContent=option.label
      value.textContent=option.value
      swatch.hidden=!option.color
      swatch.style.background=option.color||""
      count.textContent=ks(option.index+1)+" / "+ks(option.count)
      row.setAttribute("aria-label",option.label+" · "+option.value+" · "+(option.index+1)+cornerText(" de "," of ")+option.count)
    }
    lockerFocus(wardrobe.focus)
  }
  function lockerPanel(){
    const wardrobe=JuegosTV.locker
    const rows=wardrobe.rows(!!Y.lang).map(({key})=>`<button data-key="${key}" data-act="wear${key}" class="wearItem">
      <span></span><i aria-hidden="true"></i><b></b><small></small></button>`).join("")
    Ci.innerHTML=`<section class="panel lockerPanel" aria-labelledby="wearTitle">
      <div class="overline"><i></i>Club Pulso / Vega</div>
      <h1 id="wearTitle">${cornerText("Vestuario","Locker room")}</h1>
      <div class="wearItems">${rows}</div>
      <div class="wearChange">
        <button data-act="wearPrev">${oi("left")}${cornerText("Anterior","Previous")}</button>
        <b id="wearLabel"></b>
        <button data-act="wearNext">${cornerText("Siguiente","Next")}${oi("right")}</button>
      </div>
      <div class="wearActions">
        ${Le("wearSave",cornerText("Guardar","Save"),"check","primary")}
        ${Le("wearDefault","Original","replay")}
        ${Le("wearCancel",cornerText("Cancelar","Cancel"),"back")}
      </div>
      <span class="wearStatus" role="status"></span>
    </section>`
    lockerValues()
  }
  function lockerCommand(action,delta){
    const wardrobe=JuegosTV.locker
    if(ke!=="locker"||!wardrobe)return
    if(action==="wearSave"||action==="wearCancel"){
      if(action==="wearSave"){
        if(wardrobe.save()===false)Qi($("local"))
      }
      else wardrobe.cancel()
      return at("home",false,"locker")
    }
    const status=Ci.querySelector(".wearStatus")
    if(action==="wearDefault"){
      wardrobe.defaults()
      wardrobe.focus="Build"
      status.textContent=cornerText("Aspecto original. Guardá para confirmar.","Original look. Save to confirm.")
    }else{
      const target=Ci.querySelector('[data-act="'+action+'"]')
      if(!target)return
      // A webcam click does not assign keyboard focus by itself.
      target.focus({preventScroll:true})
      const key=target.dataset.key||wardrobe.focus
      wardrobe.cycle(key,action==="wearPrev"?-1:action==="wearNext"?1:delta)
      wardrobe.focus=key
    }
    lockerValues()
    if(action!=="wearDefault")status.textContent=Ci.querySelector('.wearItem[aria-current="true"]').getAttribute("aria-label")
  }
  function S_() {
    let i = `<nav class="tools">${lockerAccess()}${Gr("webcam", "cam", "cam", $("cam") + (Je.status === "ready" ? " •" : ""))}${Gr("language", "lang", "globe", Y.lang ? "EN" : "ES")}${Gr("mute", "mute", Y.volume ? "sound" : "mute")}${Gr("options", "options", "gear")}${Gr("full", "full", "full")}</nav>`, e = `<div class="career"><b>${Y.cleared === 18 ? $("done") : $("circuit") + " " + ks(1 + Math.floor(Y.cleared /
    6))}</b><span>${Y.cleared}/18${Y.cleared&&Y.cleared<18?" · "+qt[Y.cleared].name:""}</span></div>`;
    Ci.innerHTML = `<div class="home"><div class="brand">${od}</div>
 <div class="modes">${Le("campaign", '<b class="careerTitle">'+story.title(Y.cleared>0&&Y.cleared<qt.length)+'</b>' + e, "cup", "primary")}${Le("arcade", $("arcade"), "arcade")}${Le("training", $("training"), "train")}${Le("trial", $("trial"), "clock")}</div>
 <div class="quick">${Le("tutorial", $("tutorial"), "book")}${Le("board", $("board"), "board")}${Le("chapters",cornerText("Capítulos","Chapters"),"book")}</div></div>
 ${i}<footer>${Le("keys", $("keys"), "arcade")}${Le("credits", $("credits"), "info")}${Le("exit", $("exit"), "exit")}
 <span>${Je.status === "ready" ? Je.spatial?(Y.lang?"3D boxing connected":"Boxeo 3D conectado"):Ki[Y.lang].confirm : `<kbd>↑</kbd><kbd>↓</kbd> ${$("navigate")}　 <kbd>ENTER</kbd> ${$("accept")}`}</span></footer>`;
  }
  const sparringMove=()=>Ri<0?$("pattern"):Ri===ui.length?"Clinch":ui[Ri].name[Y.lang]
  const rivalCityEn={Lisboa:"Lisbon","Nápoles":"Naples",Estambul:"Istanbul","Dublín":"Dublin",
    Manaos:"Manaus","Milán":"Milan","El Cairo":"Cairo","Berlín":"Berlin"}
  function rivalProfile(j,advice=false){
    const boxer=qt[j],original=JuegosTV.cartel[j],card=advice&&original?.campaign||original
    if(!boxer||!card)return ""
    let corner=""
    if(advice){
      const scene=CHAPTERS[j]
      if(!knowsRival(j))return ""
      const tip=scene.lines.filter(line=>line.who==="Inés").at(j===2?-2:-1)
      if(tip)corner='<p class="rival-tip"><b>Inés</b> '+(Y.lang?tip.en:tip.es)+'</p>'
    }
    const guard=card.lead===1?cornerText("Guardia zurda","Southpaw stance"):cornerText("Guardia diestra","Orthodox stance")
    const style=card.lead===1&&boxer.style[1]==="Southpaw"?"":'<span>'+boxer.style[Y.lang]+'</span>'
    const city=Y.lang?rivalCityEn[boxer.city]||boxer.city:boxer.city
    return `<div class="rival-profile">
      <div class="rivalname"><strong>${boxer.boss?"★ ":""}${boxer.name}</strong><small>${city}, ${card.country[Y.lang]}</small></div>
      <div class="rival-measures"><span>${card.height} cm</span><span>${card.kg} kg</span><span>${guard}</span>${style}</div>
      <p class="rival-story">${card.bio[Y.lang]}</p>${corner}
    </div>`
  }
  function w_() {
    const e = Math.floor(un / 6), t = qt.map((s, r) => `<button class="pick ${r === un ? "chosen" : ""}" data-act="rival${r}" aria-label="${s.name}" aria-pressed="${r === un}">${b_(r)}<span>${s.boss ? "★ " : ""}${s.name}</span></button>`).join(""), n = ci === "practice" ? St("fixed", "movement", sparringMove()) + St("slow", "slow", nh(il)) : `<p>${ci === "t\
rial" ? $("trialInfo") + " " : ""}${ih(Y.difficulty)} · ${ci === "trial" ? 1 : Y.rounds} × ${Y.seconds} s</p>`;
    Ci.innerHTML = `<section class="panel roster"><div class="overline"><i></i>${$("choose")}　/　${$("circuit")} ${ks(e + 1)}</div><h1>${$(ci)}</h1><div class="sheet"><div class="grid">${t}</div>
 ${rivalProfile(un)}
 <div class="rival-options">${n}</div></div>${Le("start", $("fight"), "play", "primary")}${Le(ci === "practice" ? "training" : "home", $("back"), "back", "back")}</section><div class="venue">${kc[e]}</div>`;
  }
  function T_() {
    const copy=Ki[Y.lang],state=Je.status,spatial=Je.spatial
    const idle=state==="off"||state==="error",request=state==="request",ready=state==="ready"
    const tr=(es,en)=>Y.lang?en:es
    const inBag=sl==="bagMenu"||sl==="punches"||sl==="pause"&&qe?.f.bag
    const mode=spatial?tr("Boxeo 3D","3D boxing"):tr("Círculos","Circles")
    const circuit=sl==="circuits"||sl==="pause"&&qe?.f.bag?.circuit
    const guide=spatial?circuit?
      tr("Volvé a la guardia después de pegar. Para los pasos, desplazá el torso sin salir del cuadro.","Return to guard after punching. For steps, shift your torso and stay in view."):inBag?
      tr("Apuntá al saco y recogé el puño. El blanco celeste es alto y el dorado es bajo.","Aim at the bag and bring your fist back. Blue is high and gold is low."):
      tr("Interponé un guante para cubrirte o mové la cabeza para esquivar.","Block with a glove or move your head to slip a punch."):copy.guide
    let note=idle?Je.error||tr("La imagen se procesa en tu equipo, sin micrófono ni grabación.","Video stays on your device. No microphone or recording."):
      request?$("request"):!spatial?copy[state]:ready?
      tr("Usá golpes cortos y controlados. Volvé a la guardia entre golpes.","Use short controlled punches. Return to guard between punches."):
      tr("Ponete de frente, con la cabeza, los codos y los dos puños en cuadro. Quedate en guardia un instante.","Face the camera with your head, elbows and both fists in view. Hold your guard briefly.")
    if(spatial&&ready&&story.options.raiseArms)note=tr("Para continuar u omitir, levantá ambos puños por encima de la frente medio segundo. Bajalos entre acciones.","To continue or skip, hold both fists above your forehead for half a second. Lower them between actions.")
    if(spatial&&ready&&!Y.keys.includes("F3"))note+=tr(" F3 muestra el ritmo de detección."," Press F3 for tracking speed.")
    let buttons=""
    if(idle)buttons=Le("link",$("link"),"cam","primary")
    else if(ready)buttons=Le("cameraGo",sl==="circuits"?tr("Circuitos","Circuits"):sl==="punches"?tr("Guía de golpes","Punch guide"):$(sl==="training"?"training":sl==="bagMenu"?"bagMenu":sl==="pause"?"resume":"campaign"),"play","primary")
    if(!request&&!idle)buttons+=Le("stopCam",$("stopCam"),"exit")
    if(ready||state==="align")buttons+=Le("calibrate",ready?tr("Recalibrar","Recalibrate"):$("calibrate"),"cam",ready?"":"primary")
    if(ready||state==="align"){
      if(!spatial)buttons+=St("zoom","cameraZoom",Je.zoom+"×")
      buttons+=St("sensitivity","sens",Ai(Y.sensitivity))+St("mirror","mirror",nh(Y.mirror))
    }
    if(!request){
      if(state!=="calibrating")buttons+=Le("boxing3d",spatial?tr("Usar círculos","Use circles"):tr("Usar Boxeo 3D","Use 3D boxing"),"cam")
    }
    const preview='<div id="preview"></div><strong id="camkey" role="status"></strong>'
    Ln($("cam"),"camBack",'<div class="websetup"><div>'+preview+'<p>'+guide+'</p></div><div><p>'+note+'</p>'+buttons+'</div></div>',true,"PULSO　/　"+mode)
    if(idle||request)tt("preview").innerHTML=oi("cam")
    else{tt("preview").append(Je.preview);Je.updateSetup()}
  }
  function E_() {
    let i = (t, n) => St(t, n, nh(!!Y[t])), e = "";
    ke === "options" ? e = Le("studio",story.settingsName(),"book") + Le("rules", $("rules"), "cup") + Le("keys", $("keys"), "arcade") + Le("access", $("access"), "check") + Le("audio", $("audio"), "sound") + St("language", "lang", Y.lang ? "English" : "Español") + Le("full", $("full"), "full") : ke === "rules" ? e = St("difficulty", "diff", ih(Y.difficulty)) + St("rounds", "rounds", "" + Y.rounds) + St("seconds", "length", Y.seconds + " \
s") + St("speed", "speed", Ai(Y.speed)) + St("assist", "rise", $(Y.assist ? "hold" : "tap")) + `<p>${$("minimum")} · ${Math.round($r[Y.difficulty] * 1e3 / 60 / Y.speed)} ms<br>${$("pauseDesc")}</p>` : ke === "audio" ? e = St("quality", "quality", x_(Y.quality)) + St("rayMode","rayMode",(Y.lang?["Off","Auto","Full"]:["No","Auto","Completo"])[Y.rayMode]) + i("meter", "meter") + St("volume", "volume", Ai(Y.volume)) + St("music", "music", Ai(Y.music)) + St("effects", "fx", Ai(Y.effects)) + i(
    "haptics", "vibe") + Le("full", $("full"), "full") : ke === "access" ? e = i("big", "big") + i("contrast", "contrast") + i("reduced", "motion") + i("flashes", "flashes") + i("hints", "hints") + i("captions", "captions") + i("toggle", "toggle") + i("touch", "touch") : e = `<div class="keycols"><div>${Y.keys.map((n, s) => `<button data-act="key${s}" class="opt"><span>${ad[s][Y.lang]}</span><b>${_n ===
    s ? $("waitKey") : Fs(n)}</b></button>`).join("")}${Le("resetKeys", $("reset"), "replay")}</div><div><p>${$("keysHead")}</p><p>${Y.keys.includes("KeyF")?"":"F / "}R3 · ${cornerText("Amagá arriba. Si sube la guardia, probá al cuerpo. Con webcam, adelantá apenas el puño de adelante y recogelo.","Feint high. If they cover, try the body. On webcam, move the lead glove a short way out and back.")}</p><h3>${$("pad")}</h3>${i("easy", "simplified")}${St("deadzone", "deadzone", Ai(Y.deadzone))}<p>${$(Y.easy ? "simpleInfo" : "padInfo")} ${$("directions")}</p><p>${puPadHelp()}</p><h3>${$("mouse")}</h3><p>${$("mouseInfo")} ${$("pauseInfo").replace(/Espacio|Space/, Fs(Y.keys[8]))}</p></div>\
</div>`, Ln($(ke), ke === "options" ? Qc : ke === "keys" ? th : "options", e, ke === "keys");
  }
  function A_() {
    let i = ["campaign", "arcade", "trial"][el], e = Y.board.filter((c) => c.mode === i), t = [...new Set(e.map((c) => c.rule))];
    Hs >= t.length && (Hs = 0);
    let n = t[Hs] || "", [s, r, a] = n.split("-"), o = e.filter((c) => c.rule === n).sort((c, l) => l.score - c.score).slice(0, 10);
    Ln($("board"), "home", `<div class="line">${Y.wins} ${$("winshort")}  /  ${Y.draws} ${$("drawshort")}  /  ${Y.losses} ${$("lossshort")}</div>${St("boardMode", "chooseMode", $(i))}${n ? St("boardRule", "rules", ih(+s) + " · " + r + " × " + a + " s") : ""}
 ${o.map((c, l) => `<div class="entry"><b>${ks(l + 1)}　${qt[c.op].name}</b><span>${$(c.result > 0 ? "winshort" : c.result === 0 ? "drawshort" : "lossshort")}　${c.score} PTS</span></div>`).join("") || "<p>" + (Y.board.length?(Y.lang?"No recorded bouts in this mode yet.":"Todavía no hay peleas registradas en esta modalidad."):$("empty")) + "</p>"}${Y.replay ? Le("replay", $("last") + " · " + $("replay"), "replay") : ""}`);
  }
  function R_() {
    if(qe.f.clinchLesson){
      const s=qe.f.clinchLesson,en=Y.lang
      const labels=en?["Approaches","Avoided","Counters","Clinch holds","Escapes","Referee"]:
        ["Entradas","Evitados","Contras","Agarres","Salidas","Árbitro"]
      const values=[s.attempts,s.avoided,s.counters,s.holds,s.escapes,s.referee]
      const tips=s.referee>s.escapes?
        cornerText("Cuando te agarre, salí a un lado o subí los dos guantes.","When held, slip to the side or raise both gloves."):
        cornerText("Probá una contra limpia mientras se acerca.","Try a clean counter as your opponent closes in.")
      return Ln("Clinch","training",'<div class="line">Vega　×　'+qt[qe.f.opts.rival].name+
        '</div><div class="stats">'+values.map((v,j)=>'<div><b>'+v+'</b>'+labels[j]+'</div>').join("")+
        '</div><p>'+tips+'</p>'+Le("rematch",$("again"),"replay","primary")+
        Le("practice",$("practice"),"train"),false,$("training")+"　/　"+$("summary"))
    }
    if(qe.f.bag?.circuit){
      const b=qe.f.bag
      if(!b.summary){
        const rows=bagHistory()
        b.summary=JuegosTV.circuitSummary(b,cornerText,rows)
        if(b.summary.row)try{localStorage.setItem(logKey,JSON.stringify([b.summary.row,...rows].slice(0,12)))}catch{}
      }
      return Ln(b.summary.title,"circuits",b.summary.html+Le("rematch",$("again"),"replay","primary")+
        Le("circuits",cornerText("Más circuitos","More circuits"),"train")+
        Le("home",$("menu"),"back"),false,cornerText("CLUB PULSO　/　ENTRENAMIENTO","CLUB PULSO　/　TRAINING"))
    }
    if(qe.f.bag){
      const f=qe.f,b=f.bag,en=Y.lang
      const entries=[[en?"Hits":"Golpes",f.stats.landed],[en?"Best combo":"Mejor racha","×"+b.best],
        [en?"Peak power":"Potencia máx.",b.peak],[en?"High / low":"Arriba / abajo",b.high+" / "+b.low],
        [en?"Time":"Tiempo",f_(Math.floor(b.elapsed/60))],
        [b.drill?(en?"On target":"Al blanco"):$("precision"),f.stats.thrown?Ai(b.correct/f.stats.thrown):"—"]]
      const stats=entries.map(([name,value])=>"<div><b>"+value+"</b>"+name+"</div>").join("")
      const record=b.drill&&Y.bagBest?" · "+(b.record?(en?"New record":"Nuevo récord"):$("record")+" "+Y.bagBest):""
      return Ln($(f.opts.mode),"",'<div class="line">'+b.score+' PTS'+record+'</div><div class="stats">'+stats+'</div>'+bagSummary(f)+
        Le("rematch",$("again"),"replay","primary")+Le("bagMenu",$("bagMenu"),"train")+Le("home",$("menu"),"back"))
    }
    let i = qe.f, e = i.stats, t = i.opts, n = i.winner === "player", s = t.mode === "tutorial", r = t.mode === "practice" || s, a = $(r ? s && hi.lesson === 4 ? "complete" : "summary" : n ? "win" : i.winner === "draw" ? "draw" : "lose"), o = i.reason === "TIME" ? $("time") : i.reason === "PTS" ? $("points") : i.reason === "TKO" && !Y.lang ? "KOT" : i.reason, c = [["precision", e.thrown ? Ai(e.landed /
    e.thrown) : "—"], ["landed", e.landed + "/" + e.thrown], ["received", e.received], ["evade", e.dodges], ["counter", e.counters], ["blocked", e.blocks]].map(([u, d]) => `<div><b>${d}</b>${$(u)}</div>`).join(""), h = t.mode === "campaign" && n && t.rival < 17 ? Le("campaign", $("nextFight"), "cup", "primary") : s ? Le("campaign", $("campaign"), "cup", "primary") : "";
    Ln(a, r?"training":"home", `<div class="line">${o || $(t.mode)}　·　Vega ${i.player.points} – ${i.enemy.points} ${qt[t.rival].name}</div><div class="stats">${c}</div>${cornerResult(i)}${h}${Le("rematch", $(r ? "again" : "rematch"), "replay", h ? "" : "primary")}${r ? "" : Le("replay", $("replay"), "play")}${Le("history", $("history"), "board")}`, false, n && t.mode === "campaign" && t.rival === 17 ? "★　" + $("done") :
    $(t.mode) + "　/　" + kc[Math.floor(t.rival / 6)]);
  }
  function C_() {
    let e = qe.f.history.slice(-100).reverse().map((t) => `<div class="entry"><span>R${t.round}　#${t.frame}　${ui[t.move].name[Y.lang]} ${t.zone?"":Bs(ui[t.move].dodge)}</span><b>${t.zone?zoneName(t.zone,Y.lang):t.key ? Bs(t.key) : "–"}　${t.ok ? "✓" : "×"}</b></div>`);
    Ln($("history"), eh, e.join("") || "<p>" + $("none") + "</p>");
  }
  let bagMass=40,circuitSimple=false,circuitEntry="training"
  const logKey="pulso.saco.v1"
  let gymEntry='training',exerciseMode=null
  const rhythmTitle=i=>i==='perita'?cornerText('Pera de velocidad','Speed bag'):cornerText('Soga','Jump rope')
  const rhythmLinks=()=>Le("perita",cornerText("Pera · series de ritmo","Speed bag · sets"),"train")+
    Le("peritaLibre",cornerText("Pera de velocidad libre","Free speed bag"),"play")+Le("soga",rhythmTitle("soga"),"clock")
  const gymCamera=()=>Le("webcam",$("cam")+(Je.status==="ready"?" ✓":""),"cam")
  function gymMenu(){
    const tx=cornerText
    Ln($("training"),"home",
      Le("bagMenu",$("bagMenu"),"train","primary")+Le("circuits",tx("Circuitos de boxeo","Boxing circuits"),"train")+rhythmLinks()+
      gymCamera()+Le("bagDummy",$("bagDummy"),"train")+
      Le("punches",tx("Guía de golpes","Punch guide"),"book")+
      Le("tutorial",$("tutorial"),"book")+Le("practice",$("practice"),"train")+
      Le("gymLog",tx("Mis asaltos","My rounds"),"clock")+Le("keys",$("keys"),"arcade"),
      true,tx("CLUB PULSO　/　GIMNASIO","CLUB PULSO　/　GYM"))
  }
  function gymCircuits(){
    const tx=cornerText
    const locked=Y.touch||Y.easy||Je.status==="ready"&&!Je.spatial
    Ln(tx("Circuitos","Circuits"),circuitEntry,JuegosTV.circuitMenu(tx,Le,gymCamera(),circuitSimple,bagMass,locked),true,
      tx("CLUB PULSO　/　ENTRENAMIENTO","CLUB PULSO　/　TRAINING"))
  }
  function saveExercise(mode,s,camera){
    const row=s.free?[5,s.left,Math.round(s.hits*60/Math.max(1,s.seconds)),s.right,Math.round(s.seconds),s.score,s.hits,s.best,Number(camera)]:[mode==='perita'?3:4,s.level+1,s.bpm,Math.round(100*s.hits/s.count),
      Math.round(s.time),s.hits,s.count,s.best,Number(camera)]
    try{localStorage.setItem(logKey,JSON.stringify([row,...bagHistory()].slice(0,12)))}catch{}
  }
  function startExercise(){
    story.stage.rhythm=JuegosTV.abrirRitmo({
      modo:exerciseMode==="peritaLibre"?"perita":exerciseMode,free:exerciseMode==="peritaLibre",
      room:Ci,camera:Je,box:story.cam.box,lang:Y.lang,reduced:Y.reduced,
      mirror:Y.mirror,unlock:()=>Un.unlock(),
      play:(...args)=>{if(Y.volume&&Y.effects)Un.live?.club?.exercise?.(...args)},
      save:saveExercise,
      volver:()=>{
        story.stage.rhythm=null
        at(gymEntry,false,exerciseMode)
      }
    })
  }
  function bagHistory(){
    try{
      const data=JSON.parse(localStorage.getItem(logKey))
      return Array.isArray(data)?data.filter(row=>Array.isArray(row)&&(row.length===6&&[0,1,2].includes(row[0])||row.length===9&&[3,4,5].includes(row[0])||
        row.length===11&&Number.isInteger(row[0])&&row[0]>=6&&row[0]<6+JuegosTV.stations.length)&&row.every(Number.isFinite)).slice(0,12):[]
    }catch{return []}
  }
  function bagSummary(f){
    const b=f.bag,tx=cornerText
    if(b.guide)return Le("punches",tx("Volver a la guía","Back to punches"),"book")
    const grid=JuegosTV.gymMap(b,tx)
    const rate=tx(" contactos/min"," hits/min")
    const seconds=Math.max(1,Math.round(b.elapsed/60)),rpm=Math.round(f.stats.landed*60/seconds)
    const pct=Math.round(100*b.correct/Math.max(1,f.stats.thrown))
    if(!b.summary){
      const rows=bagHistory()
      const activity=b.dummy?2:Number(b.drill)
      const prev=rows.find(row=>row[0]===activity&&row[1]===b.mass)
      const desc=tx("Anterior","Previous")
      b.summary=grid+'<p>'+b.mass+' kg · '+rpm+rate+(prev?' · '+desc+' '+prev[2]+rate+' / '+prev[3]+'%':'')+'</p>'
      if(f.stats.thrown)try{localStorage.setItem(logKey,JSON.stringify([[activity,b.mass,rpm,pct,seconds,b.score],...rows].slice(0,12)))}catch{}
    }
    return b.summary
  }
  function gymLog(){
    const rows=bagHistory(),tx=cornerText
    const list=rows.map(([d,kg,r,p,s,pts,n,streak,cam],i)=>d>=6?JuegosTV.roundLog(rows[i],tx):d===5?
      '<div class=line>'+rhythmTitle("perita")+tx(' · Libre',' · Free')+(cam?' · Webcam':'')+'</div><p>'+kg+tx(' izq. · ',' L · ')+p+tx(' der. · ',' R · ')+s+' s · '+tx('Racha de ','Streak of ')+streak+' · '+pts+' pts</p>':d>=3?
      '<div class=line>'+rhythmTitle(d===3?'perita':'soga')+' · '+tx('Serie ','Set ')+kg+' · '+r+' BPM'+(cam?' · Webcam':'')+'</div><p>'+pts+'/'+n+' · '+p+'% · '+tx('Racha de ','Streak of ')+streak+'</p>':'<div class=line>'+$(d===2?"bagDummy":d?"bagDrill":"bag")+' · '+kg+' kg · '+s+' s</div><p>'+r+tx(" contactos/min"," hits/min")+' · '+p+'% · '+pts+' pts</p>').join("")
    Ln(tx("Mis asaltos","My rounds"),gymEntry,list||'<p>'+tx("Terminá una sesión para registrar tu ritmo y precisión en este equipo.","Finish a session to log pace and accuracy on this device.")+'</p>')
  }
  function punches(){
    const tx=cornerText,lead=story.options.southpaw?tx("derecha","right"):tx("izquierda","left")
    const names=Y.lang?["Jab","Cross","Lead hook","Rear hook","Lead uppercut","Rear uppercut","Lead overhand","Rear overhand","Lead shovel hook","Rear shovel hook"]:
      ["Jab","Directo","Gancho adelantado","Gancho atrasado","Upper adelantado","Upper atrasado","Overhand adelantado","Overhand atrasado","Diagonal adelantado","Diagonal atrasado"]
    const tips=Y.lang?["Extend the lead hand, then bring it back. Rotate the rear shoulder for the cross.","Turn in a short horizontal arc. Keep the other hand up.","Rise from below the guard. Keep the elbow close.","Loop over the guard and finish high.","Angle up to the body. A left to the opponent’s right side targets the liver."]:
      ["Extendé la mano adelantada y recuperá la guardia. Para el directo, rotá el hombro de atrás.","Girá en arco corto horizontal y cubrite con la otra mano.","Subí desde abajo de la guardia con el codo cerca del cuerpo.","Pasá por encima de la guardia y bajá hacia la cabeza.","Entrá en diagonal al cuerpo. La izquierda al costado derecho del rival busca el hígado."]
    let html='<div class=line>'+tx("Adelantada","Lead")+' · '+lead+'</div><p>'+tx("Elegí un golpe para verlo y repetilo al leer «Tu turno». Shift + 1 a 6 apunta al cuerpo. Esc para salir.","Choose a punch to see it, then repeat on Your turn. Shift + 1 to 6 targets the body. Esc to leave.")+'</p>'
    html+=gymCamera()+"<p>"+tx("Con Boxeo 3D, mirá el ejemplo. Cuando sea tu turno, imitá el movimiento con la mano indicada y volvé a guardia.","With 3D boxing, watch the demo. On your turn, repeat it with the indicated hand and return to guard.")+"</p>"
    if(Bt.active&&puStandardStick(Bt.active))html+="<p>"+puPadHelp()+"</p>"
    if(Y.touch||Bt.active||Je.status==="ready"&&!Je.spatial)html+="<p>"+tx("Botones con ayuda · Elegí la mano y la altura. La guía completa la curva del golpe.","Assisted buttons · Choose the hand and target height. The guide supplies the arc.")+"</p>"
    html+=Le("comboGuide",tx("Series · 1–2, 1–2–3 y cambio de nivel","Combos · 1–2, 1–2–3 and level change"),"train","primary")
    for(let i=0;i<10;i++){
      if(i%2===0)html+="<p>"+tips[i>>1]+"</p>"
      html+=Le("demo"+i,(i+1)%10+" · "+names[i],"play")
      if(i<6)html+=Le("bodyDemo"+i,"Shift + "+(i+1)+" · "+names[i]+tx(" al cuerpo"," to body"))
    }
    html+=Le("liverGuide",tx("Muñeco · Diagonal izquierda al hígado","Dummy · Left shovel to the liver"),"train")
    html+="<p>"+tx("Mouse · clic izquierdo o derecho para la mano física. Sostené G para gancho, U para upper, O para overhand o B para diagonal. Shift baja los rectos, ganchos y uppers. J/K y N/M siguen disponibles por defecto.","Mouse · left or right click for that hand. Hold G for hook, U for uppercut, O for overhand or B for shovel. Shift lowers straights, hooks and uppers. J/K and N/M remain defaults.")+"</p>"
    Ln(tx("Guía de golpes","Punch guide"),"training",html)
  }
  function bagLesson(id,low,combo=false,demo=true,liver=false){
    const seq=combo?[[1,2],[1,2,3],[1,2,-3,2]]:[[low?-id:id]]
    const lesson={seq,id,low,liver,demo:!combo&&demo,level:0,index:0,last:-1,note:"",prev:0}
    nextPunch(lesson)
    ji(liver?"bagDummy":"bag",0,-1,undefined,null,lesson)
    const b=qe.f.bag
    // Primera imagen del cambio de turno. Dibujar la guardia antes de que
    // corra el reloj, sin contabilizar un golpe ni reusar el del ejemplo.
    const f=qe.f
    f.ring=new JuegosTV.Ring()
    f.ring.update(f,b.controls(0))
  }
  function nextPunch(g){
    const digit=g.seq[g.level][g.index],n=Math.abs(digit)
    g.bits=puPunch(n%10,digit<0)
    const tx=cornerText
    const spatial=Je.status==="ready"&&Je.spatial
    const pad=Je.status!=="ready"&&puPads[Bt.padMode]
    g.assisted=!spatial&&(Y.touch||pad&&(!pad.stick||g.padHelp)||Je.status==="ready")
    const code=pad?pad.stroke(g.bits):spatial||g.assisted?puTechniqueName({technique:g.bits&~15},Y.lang):(digit<0&&n<=6?"Shift + ":"")+n%10
    g.label=code+" · "+(g.bits&10?tx("Derecha","Right"):tx("Izquierda","Left"))+(g.bits&12?tx(" abajo"," low"):tx(" arriba"," high"))
    g.title=g.demo?tx("Demostración","Demo"):g.seq.length===1?tx("Tu turno","Your turn"):tx("Serie ","Set ")+(g.level+1)+" · "+g.seq[g.level].map(d=>d<0?"⇧"+(-d):d).join("–")
    if(g.liver)g.title+=tx(" · Hígado"," · Liver")
  }
  function checkPunch(b){
    const g=b.guide,hit=b.last,tx=cornerText
    if(g.demo||!hit||hit===g.last)return
    g.last=hit
    const actual=hit.technique|((hit.high?1:4)<<(hit.side>0?1:0))
    const late=g.index&&b.frame-g.prev>72
    if(g.liver&&!hit.miss&&actual===g.bits&&!hit.onTarget){
      g.note=tx("Apuntá al disco dorado","Aim at the gold disc")
    }else if(hit.miss||actual!==g.bits||late){
      const other=!!(actual&10)!==!!(g.bits&10)
      g.note=hit.miss?tx("Al aire · buscá distancia","Miss · check range"):late?tx("Acortá la pausa","Less time between punches"):
        other?tx("Cambiá de mano","Switch hands"):!!(actual&12)!==!!(g.bits&12)?
        (g.bits&12?tx("Bajá al cuerpo","Aim for the body"):tx("Apuntá más alto","Aim higher")):
        puTechniqueName(hit,Y.lang)+" · "+tx("Probá de nuevo","Try again")
      g.index=0
    }else{
      g.prev=b.frame
      g.note=g.liver?tx("✓ Hígado · recuperá la guardia","✓ Liver · return to guard"):"✓ "+puTechniqueName(hit,Y.lang)
      if(++g.index===g.seq[g.level].length){
        if(g.seq.length>1)g.note=g.level===2?tx("✓ Circuito completo","✓ All sets complete"):tx("✓ Serie lograda","✓ Set complete")
        g.level=(g.level+1)%g.seq.length;g.index=0
      }
    }
    nextPunch(g)
  }
  function at(i, e = false, t = "") {
    let n = ke;
    if(n==="fight"&&i!=="fight"){
      stopTiming()
      endSensation(qe?.f)
      // Paint a clean frame before a pause menu starts throttling draws.
      $c=0
    }
    if(i==="home")stopTiming(true)
    if(i==="locker"){
      if(!JuegosTV.locker)return
      if(n!==i)JuegosTV.locker.begin()
      t||="wear"+JuegosTV.locker.focus
    }
    if(i!=="fight"){leaveReel();Ci.classList.remove("cleanTape")}
    if (_n = e ? _n : -1, e || (Bt.clear(), Xs = 0, Vs = 0, Zc = performance.now()), i === "pause" && n === "fight" && (bd = ""), i === "options" && !e && ["pause", "home"].includes(n) && (Qc = n), i === "webcam" && !e && ["pause", "home","bagMenu","training","punches","circuits"].includes(n) && (sl = n), i === "keys" && !e && ["pause", "home", "options", "training"].includes(n) && (th = n), i === "history" && n !== "history" && (eh = n),
    i === "replay" && n !== "replay" && ["results", "board"].includes(n) && (Yc = n), (i === "home" || i==="bagMenu" || i==="training" || i==="circuits") && (qe = null, rl = null, Qt.select(0)), i === "select" && (Qt.select(un), t || (t = "rival" + un)), ke = i, M_(), document.body.dataset.page = i, document.body.dataset.match = String(!!qe), Ci.scrollTop = 0, i === "home") S_();
    else if (i === "chapters") chapterBook();
    else if (i === "locker") lockerPanel();
    else if (i === "select") w_();
    else if(i==="punches")punches()
    else if(i==="gymLog")gymLog()
    else if(i==="circuits")gymCircuits()
    else if(i==="training"){
      gymMenu()
      if(!story.stage.trainingRoom){
        const label=document.createElement("div")
        label.id="loadingGym";label.setAttribute("role","status")
        label.textContent=cornerText("Preparando el gimnasio","Preparing the gym")
        Ci.appendChild(label)
      }
    }
    else if(i==="ritmo")return startExercise()
    else if(i==="bagMenu"){
      Ln($("bagMenu"),"training",Le("bag",$("bag"),"play","primary")+
        "<p>"+(Y.lang?"Unlimited special ★ · Press "+Fs(Y.keys[8])+" or throw a high uppercut with 3D boxing. In fights you need a star. Pause to finish.":"Especial libre ★ · "+Fs(Y.keys[8])+" o uppercut alto con Boxeo 3D. En pelea necesitás una estrella. Pausá para cerrar.")+"</p>"+
        Le("bagWeight",cornerText("Bolsa libre · ","Free training · ")+bagMass+" kg","train")+
        Le("bagDrill",$("bagDrill")+" · 40 kg","clock")+
        "<p>"+(Y.lang?"Use the indicated hand to hit the bright target. The clock starts on your first swing.":"Pegale al blanco encendido con la mano indicada. El reloj arranca con el primer golpe.")+"</p>"+
        (Y.bagBest?'<div class="line">'+$("record")+' · '+Y.bagBest+' PTS</div>':'')+
        Le("circuits",cornerText("Circuitos de boxeo","Boxing circuits"),"train")+rhythmLinks()+Le("gymLog",cornerText("Mis asaltos","My rounds"),"clock")+
        Le("harbor",(Y.lang?"Gym · ":"Gimnasio · ")+(Y.harbor?"Puerto Sur":Y.lang?"Indoor":"Sala cerrada"),"globe")+
        gymCamera())
    }
    else if (i === "webcam") T_();
    else if (i === "fight") {
      if(!e)mountFrames=2
      let a = qe.f;
      hi.mount(Ci, a, !!qe.playback, !qe.playback && Je.status === "ready"), tt("mini") && (tt("mini").classList.toggle("spatial",Je.spatial),tt("mini").append(Je.preview));
      return;
    } else if (i === "pause") {
      let a = qe.f.training;
      Ln($("pause"), "", Le("resume", $("resume"), "play", "primary") + (Y.meter&&fightTime?.draws?Le("timing",cornerText("Medición","Timings"),"board"):"") + (qe.playback ? Le("replay", $("closeReplay"), "back") : Le("rematch", $("restart"), "replay") + (a ? Le("endPractice", $("closePractice"), "check") : "") + Le("webcam", $("cam"), "cam") + Le("keys", $("keys"), "arcade")) + Le("options", $("options"), "gear") + (qe.f.bag?"":Le("history", $("history"), "board")) + Le("home", $("menu"), "exit"));
    } else if (["options", "access", "keys", "rules", "audio"].includes(i)) E_();
    else if (i === "board") A_();
    else if (i === "history") C_();
    else if (i === "replay") {
      let a = Y.replay;
      if (!a) {
        at("home");
        return;
      }
      Ln($("replay"), Yc, Le("watch", $("last") + " · " + qt[a.opts.rival].name, "play", "primary") + a.rounds.map((o, c) => Le("round" + c, $("nextRound") + " " + (c + 1), "replay")).join("") + St("replaySpeed", "speed", Ai(Wr))+"<p>"+(Y.lang?"Press H or tap the replay label to hide the indicators. Tap again to restore them.":"Con H o tocando el rótulo de repetición podés ocultar los indicadores. Tocá de nuevo para verlos.")+"</p>");
    } else i === "results" ? R_() : i === "restartLeague" ? Ln($("done"), "home", "<p>" + $("yesReset") + "</p>" + Le("renew", $("scoreReset"), "cup", "primary") + Le("finalFight", $("rematch"), "replay")) : i === "credits" ? Ln($("credits"), "home", `<h3>PULSO BOXING　/　0.8</h3><p>${$("thanks")}</p><p>Vega · ${qt.map((a) => a.name).join(" · ")}</p><h3>${$("music")}</h3><p>La última fila · Pu\
lso · Club Pulso</p>
<h3>${Y.lang?"Impact anatomy":"Anatomía del impacto"}</h3>
<p><a href="https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html" target="_blank" rel="noopener noreferrer">BodyParts3D</a>, © The Database Center for Life Science licensed under <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC Attribution 4.0 International</a>.</p>
<p>${Y.lang?"The original meshes were fitted and simplified in Blender. Facial muscles, movement and optical reconstruction by Pulso. Artistic reconstruction.":"Mallas adaptadas y aligeradas en Blender. Musculatura facial, movimiento y reconstrucción óptica de Pulso. Interpretación artística."}</p>
<h3>WebGL 2</h3><p>Three.js r180 · MIT<br>meshoptimizer · Arseny Kapoulkine · MIT<br>Barlow Condensed · Jeremy Tribby · SIL OFL 1.1</p>`) : i === "exit" && (Je.stop(), Un.stop(), document.fullscreenElement && document.exitFullscreen().catch(() => {
    }), Ln("Pulso Boxing", "", `<p>${$("close")}</p>` + Le("home", $("menu"), "play", "primary")));
    let s = ll(), r = s.findIndex((a) => a.dataset.act === t);
    Dn = r < 0 ? 0 : r, tl(Dn, !!t);
  }
  function ji(i, e = 0, t = -1, n, exercise, lesson) {
    stopTiming(true)
    let s = { rival: e, seed: n ?? crypto.getRandomValues(new Uint32Array(1))[0], difficulty: i === "tutorial" ? 0 : Y.difficulty, rounds: Y.rounds, seconds: Y.seconds, mode: i, fixedMove: i === "tutorial" ? 0 : t, holdRise: Y.assist };
    if(i==="bag")s.bagMass=bagMass
    if(exercise){
      s.exercise=exercise
      s.simple=circuitSimple||Y.touch||Y.easy||Je.status==="ready"&&!Je.spatial
    }
    s.corner=i==="campaign"
    if(["campaign","arcade","trial","practice"].includes(i))s.cartel=1
    if(s.corner&&JuegosTV.cartel[e]?.campaign){s.cima=1;s.cerco=1;s.cadencia=1}
    if(JuegosTV.locker)s.equipo=JuegosTV.locker.snapshot()
    s.rhythm=s.corner
    if(["campaign","arcade","trial"].includes(i))s.grada={cleared:Y.cleared,wins:Y.wins}
    if(i!=="bag"&&i!=="bagDrill"&&i!=="bagDummy")s.duel=1
    s.southpaw=!!story.options.southpaw
    s.arm3d=1
    s.impulse=1
    s.esquina=1
    s.respuesta=1
    s.contacto=1
    if(s.duel){s.distancia=1;s.cuentaPropia=1}
    if(s.duel&&i!=="tutorial")s.cuerpo=1
    if(s.cuerpo&&(i!=="practice"||t<0))s.amague=1
    if(s.amague&&s.difficulty===2)s.lectura=1
    if(i==="practice"&&t===ui.length)s.clinchDrill=1
    if(["campaign","arcade","trial"].includes(i)||s.clinchDrill){s.amarre=1;s.cobertura=1}
    leaveReel();impactReel.reset()
    knockView=null
    ci=i;un=e;qe=new zs(s)
    if(lesson)qe.f.bag.guide=lesson
    hi.lesson=0;hi.finishAt=null;hi.until=0;Gs=0
    Qt.select(e);at("fight")
    story.start(i==="campaign"?e:-1)
    if(i==="campaign"&&!story.active&&Y.hints&&story.options.goals&&qe.f.state!=="intro")Qi(cornerTask(qe.f),2150)
  }
  function Ws(i = "") {
    if(story.active)return
    ke !== "fight" || !qe || Gs || (at("pause"), bd = i, i && Qi(i, 4200));
  }
  function Md() {
    if(ke==="chapters"&&Ci.querySelector(".chapter-file"))return closeRivalFile()
    if(ke==="locker")return es("wearCancel")
    if (_n !== -1) {
      let e = _n;
      _n = -1, at(ke, true, "key" + e);
      return;
    }
    es({ fight: "pause", pause: "resume", home: "", webcam: "camBack", options: Qc, keys: th, access: "options", rules: "options", audio: "options", history: eh, replay: Yc, circuits:circuitEntry,results:qe?.f.bag?.circuit?"circuits":qe?.f.bag?"bagMenu":qe?.f.training?"training":"home",bagMenu:"training",punches:"training",gymLog:gymEntry,select: ci === "practice" ? "training" : "home" }[ke] ?? "home");
  }
  function I_(i, e) {
    let t = (s, r) => r[Hr(r.indexOf(s), r.length, e)];
    if (["meter", "toggle", "touch", "big", "contrast", "reduced", "hints", "captions", "flashes", "easy", "haptics", "mirror", "assist"].includes(i)) Object.assign(Y, { [i]: !Y[i] });
    else switch (i) {
      case "quality":
      case "rayMode":
      case "difficulty":
        Y[i] = Hr(Y[i], 3, e);
        break;
      case "rounds":
        Y.rounds = t(Y.rounds, [1, 2, 3]);
        break;
      case "seconds":
        Y.seconds = t(Y.seconds, [30, 45, 60, 90, 120]);
        break;
      case "speed":
        Y.speed = t(Y.speed, [0.5, 0.65, 0.8, 1]);
        break;
      case "replaySpeed":
        Wr = t(Wr, [0.5, 1, 1.5, 2]);
        break;
      case "deadzone":
        Y.deadzone = t(Y.deadzone, [0.25, 0.45, 0.65]);
        break;
      case "sensitivity":
        Y.sensitivity = t(Y.sensitivity, [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2]);
        break;
      case "zoom":
        Je.zoom = t(Je.zoom, [1, 1.4, 1.8, 2.2, 2.5]);
        break;
      case "volume":
      case "music":
      case "effects":
        Y[i] = Hr(Math.round(Y[i] * 20), 21, e) / 20;
        break;
      case "mute":
        Y.volume ? (yd = Y.volume, Y.volume = 0) : Y.volume = yd;
        break;
      case "language":
        Y.lang = Y.lang ? 0 : 1;
        break;
      case "resetKeys":
        Y.keys = [...Wc];
        break;
      case "boardMode":
        Hs = 0, el = Hr(el, 3, e);
        break;
      case "boardRule":
        Hs = Hr(Hs, Math.max(1, new Set(Y.board.filter((s) => s.mode === ["campaign", "arcade", "trial"][el]).map((s) => s.rule)).size), e);
        break;
      case "slow":
        il = !il;
        break;
      case "fixed":
        Ri = t(Ri, [-1, ui.length, ...qt[un].arsenal]);
        break;
      default:
        return false;
    }
    return Wn(Y), at(ke, true, i), true;
  }
  function es(i, e = 1) {
    if(tt("cornerLoading"))return
    if(i==="timing"&&ke==="pause"&&fightTime){
      Ln(cornerText("Medición","Timings"),"timingBack",
        '<div class="timingCard"><pre id="fightStats" tabindex="0"></pre><div>'+
        Le("timingCopy",cornerText("Copiar","Copy"),"board","primary")+Le("resume",$("resume"),"play")+
        '<small id="copiedTimes" role="status"></small></div></div>',true)
      tt("fightStats").textContent=fightTime.text(Y.lang)
      return tl(0,false)
    }
    if(i==="timingBack"&&ke==="pause")return at("pause",true,"timing")
    if(i==="timingCopy"&&tt("fightStats")){
      const field=tt("fightStats"),notice=tt("copiedTimes")
      const select=()=>{getSelection().selectAllChildren(field);notice.textContent=cornerText("Copiá con Ctrl+C","Copy with Ctrl+C")}
      if(!navigator.clipboard?.writeText)return select()
      navigator.clipboard.writeText(field.textContent).then(()=>{
        notice.textContent=cornerText("Copiado","Copied")
      },select)
      return
    }
    if(i==="studio")return story.settings()
    if(i==="chapters")return at("chapters")
    if(/^profile\d+$/.test(i))return showRivalFile(+i.slice(7))
    if(i==="profileBack")return closeRivalFile()
    if(i==="perita"||i==="peritaLibre"||i==="soga"){
      if(ke!=="training"&&ke!=="bagMenu")return
      gymEntry=ke;exerciseMode=i;Un.unlock()
      return at("ritmo")
    }
    if(i==="gymLog")gymEntry=ke==="circuits"?ke:ke==="training"?"training":"bagMenu"
    if(i==="circuits"){
      if(ke==="training"||ke==="bagMenu")circuitEntry=ke
      return at(i)
    }
    if(ke==="circuits"&&i.startsWith("station-")&&JuegosTV.stations.includes(i.slice(8))){
      Un.unlock()
      return ji("bag",0,-1,undefined,i.slice(8))
    }
    if(i==="simpleDrill"){circuitSimple=!circuitSimple;return at("circuits",false,i)}
    if(i==="punches"||i==="gymLog")return at(i)
    if(i==="bagWeight"){bagMass=bagMass===40?60:bagMass===60?25:40;return at(ke==="circuits"?ke:"bagMenu",false,i)}
    if(i==="comboGuide")return bagLesson(1,false,true)
    if(i==="liverGuide")return bagLesson(story.options.southpaw?10:9,true,false,true,true)
    if(/^(demo|bodyDemo)\d$/.test(i))return bagLesson(+i.at(-1)+1,i.startsWith("body"))
    if(/^chapter\d+$/.test(i))return readChapter(+i.slice(7))
    if (!(!i || ol) && (Un.unlock(), i !== "pause" && Un.play(i === "home" || i === "back" ? "back" : "select"), !I_(i, e))) {
      if(i.startsWith("wear"))return lockerCommand(i,e)
      if (i.startsWith("key") && /^key\d+$/.test(i)) {
        _n = +i.slice(3), at(ke, true, i);
        return;
      }
      if (/^rival\d+$/.test(i)) {
        let t = +i.slice(5);
        if (un === t) {
          es("start");
          return;
        }
        un = t, Ri = -1, at("select", true, i);
        return;
      }
      if (i === "watch" || i.startsWith("round")) {
        let t = Y.replay;
        qe = new zs(t.opts, t, i === "watch" ? -1 : +i.slice(5)), Gs = 0, hi.until = 0, Qt.select(t.opts.rival), at("fight");
        return;
      }
      switch (i) {
        case "campaign":
          story.progress.pending ? ji("campaign",17) : Y.cleared >= 18 ? at("restartLeague") : prepareBout("campaign", Y.cleared);
          break;
        case "finalFight":
          ji("campaign", 17);
          break;
        case "renew":
          story.renew(),Y.cleared = 0, Wn(Y), ji("campaign", 0);
          break;
        case "harbor":
          Y.harbor=!Y.harbor;Wn(Y);at("bagMenu",false,"harbor");break;
        case "bag":
        case "bagDrill":
        case "bagDummy":
          ji(i)
          break;
        case "tutorial":
          ji("tutorial", 0, 0);
          break;
        case "arcade":
        case "practice":
        case "trial":
          ci = i, un = Y.last, Ri = -1, at("select");
          break;
        case "start":
          prepareBout(ci, un, Ri);
          break;
        case "rematch": {
          let t = qe.f.opts;
          ji(t.mode, t.rival, t.fixedMove, t.seed, t.exercise);
          break;
        }
        case "resume":
          at("fight");
          break;
        case "pause":
          if(qe&&["keys","history","options"].includes(ke))at("pause");
          else Ws();
          break;
        case "endPractice":
          if(qe?.f?.bag?.guide){qe=null;at("punches");break}
          at("results");
          break;
        case "skip":
          Bt.pending |= Ge.Special;
          break;
        case "full":
          try {
            (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => Qi($("unavailable")));
          } catch {
            Qi($("unavailable"));
          }
          break;
        case "link":
          // The setup panel already displays permission and connection errors.
          Je.start().catch(()=>{});at("webcam",true);
          break;
        case "stopCam":
          Je.stop(), at("webcam", true);
          break;
        case "boxing3d":
          Je.switchMode();at("webcam",true);
          break;
        case "calibrate":
          Je.calibrate(), at("webcam", true);
          break;
        case "camBack":
          Je.status !== "ready" && Je.stop(), at(sl);
          break;
        case "cameraGo":
          if(!Je.canPlay)break
          sl==="pause"?at("fight"):sl==="circuits"||sl==="bagMenu"||sl==="training"||sl==="punches"?at(sl):es("campaign");
          break;
        case "cleanTape":
          if(ke==="fight"&&qe?.playback){
            const clean=Ci.classList.toggle("cleanTape")
            tt("replayTag")?.setAttribute("aria-label",clean?(Y.lang?"Show indicators":"Mostrar indicadores"):(Y.lang?"Hide indicators":"Ocultar indicadores"))
          }
          break;
        case "replay":
          ke === "pause" && qe?.playback ? (qe = rl, Qt.select(qe?.f.opts.rival ?? 0)) : (ke === "results" || ke === "board") && (rl = qe, Wr = 1), at("replay");
          break;
        case "board":
          if(ke==="home"&&Y.board.length){
            el=Math.max(0,["campaign","arcade","trial"].indexOf(Y.board[0].mode))
            Hs=0
          }
          ke === "replay" && (qe = null, Qt.select(0)), at("board");
          break;
        default:
          at(i);
      }
    }
  }
  var rl = null;
  function cl(i) {
    if(ke==="ritmo")return story.stage.rhythm?.command(i)
    if (i === "disconnected") {
      Ws($("disconnected"));
      return;
    }
    if (i === "pause") {
      Ws();
      return;
    }
    if (ke === "fight") return;
    if (i === "back") {
      Md();
      return;
    }
    if (_n !== -1) return;
    let e = ll(), t = e[Dn];
    if (!t) return;
    let n = t.dataset.act, s = i === "left" || i === "up" ? -1 : 1;
    if (i === "ok") {
      es(n);
      return;
    }
    if ((t.classList.contains("opt") || t.classList.contains("wearItem")) && (i === "left" || i === "right")) {
      es(n, s);
      return;
    }
    if(ke==="chapters"&&chapterMove(e,t,i))return
    // Match the two-column gym and the three-column equipment row.
    // Use their actual positions so portrait, text scale and the locked
    // controller layout all keep a usable path to the Back button.
    if((ke==="training"||ke==="circuits")&&(i==="up"||i==="down")){
      const start=t.getBoundingClientRect()
      const cx=start.x+start.width/2,cy=start.y+start.height/2
      let next=-1,best=Infinity
      e.forEach((b,j)=>{
        const rect=b.getBoundingClientRect()
        const dy=s*(rect.y+rect.height/2-cy)
        if(dy<=Math.min(rect.height,start.height)*.45)return
        const score=dy+Math.abs(rect.x+rect.width/2-cx)*.21
        if(score<best){best=score;next=j}
      })
      tl(next<0?(s>0?0:e.length-1):next)
      return
    }
    if (ke === "select" && Dn < 18) {
      let a = Dn + s * (i === "up" || i === "down" ? 6 : 1);
      if (a >= 0 && a < 18) {
        un = a, Ri = -1, at("select", true, "rival" + a);
        return;
      }
      if (a < 0) {
        tl(e.length - 1);
        return;
      }
      tl(18);
      return;
    }
    tl(Dn + s);
  }
  var Xs = 0, al = false;
  const puMouse={KeyG:3,KeyU:5,KeyO:7,KeyB:9}
  function Sd(i) {
    if(i.type==="keydown")Bt.usingPad=false
    if(ke==="ritmo"){if(i.type==="keydown")story.stage.rhythm?.key(i);return}
    let e = i.type === "keydown", t = i.code;
    if(!e)Bt.punchMods.delete(t)
    if (al = i.shiftKey, i.altKey || i.ctrlKey || i.metaKey || t === "F11" || t === "F12" || t === "Tab") return;
    if (!e) {
      Bt.key(t, false);
      return;
    }
    if (i.repeat) {
      i.preventDefault();
      return;
    }
    if (Xs = performance.now(), Un.unlock(), t === "F3" && (ke === "fight"||ke === "webcam") && !Y.keys.includes("F3")) {
      i.preventDefault(), Y.meter = !Y.meter, Wn(Y);
      if(!Y.meter)stopTiming(true)
      return;
    }
    if (t === "Escape") {
      i.preventDefault(), Md();
      return;
    }
    if (_n >= 0) {
      if (i.preventDefault(), !/^[A-Za-z0-9]{2,22}$/.test(t) || t === "Enter" || t.startsWith("Shift")) return;
      let s = Y.keys[_n], r = Y.keys.indexOf(t), a = _n;
      r >= 0 && (Y.keys[r] = s), Y.keys[a] = t, _n = -1, Wn(Y), at(ke, true, "key" + a);
      return;
    }
    if (ke === "fight") {
      if(impactReel.view){i.preventDefault();if(t==="Enter"||t==="Space")leaveReel();return}
      if(qe?.playback&&t==="KeyH"){i.preventDefault();es("cleanTape");return}
      // Keep custom bindings ahead of the optional number row and mouse modifiers.
      if(Bt.key(t,true))i.preventDefault()
      else if(qe&&!qe.playback){
        const digit=/^(?:Digit|Numpad)([0-9])$/.exec(t)
        if(digit){i.preventDefault();Bt.pending|=puPunch(+digit[1],i.shiftKey)}
        else if(t==="KeyF"&&qe.f.opts.amague){i.preventDefault();Bt.pending|=Ge.Feint}
        else if(puMouse[t]){i.preventDefault();Bt.punchMods.add(t)}
        else if(t==="Enter")Bt.pending|=256
      }
      return;
    }
    let n = { ArrowDown: "down", ArrowUp: "up", ArrowLeft: "left", ArrowRight: "right", Space: "ok", Enter: "ok", Backspace: "back" };
    n[t] && (i.preventDefault(), cl(n[t]));
  }
  addEventListener("keydown", Sd);
  addEventListener("keyup", Sd);
  Ci.addEventListener("focusin", (i) => {
    let e = ll().indexOf(i.target);
    e >= 0 && (Dn = e);
    if(ke==="locker"&&i.target.classList.contains("wearItem"))lockerFocus(i.target.dataset.key)
  });
  Ci.addEventListener("click", (i) => {
    let e = i.target.closest("button[data-act]");
    if (!e) return;
    let t = e.classList.contains("opt") && i.target.closest("svg") === e.querySelector("svg");
    es(e.dataset.act, t ? -1 : 1);
  });
  addEventListener("contextmenu", (i) => i.preventDefault());
  addEventListener("pointerdown", (i) => {
    Bt.usingPad=false
    if(impactReel.view)return
    if(ke==="fight"&&qe?.playback&&Ci.classList.contains("cleanTape")&&!i.target.closest?.("button")){es("cleanTape");return}
    if (Un.unlock(), Xs = performance.now(), ke !== "fight" || qe?.playback) return;
    let e = i.target.closest("button");
    if (e && !e.dataset.bit) return;
    let t = e ? +e.dataset.bit : i.button === 1 ? 256 : i.button === 0 ? i.shiftKey || al ? 4 : 1 : i.button === 2 ? i.shiftKey || al ? 8 : 2 : 0;
    if(!e&&i.pointerType==="mouse"&&(i.button===0||i.button===2)&&Bt.punchMods.size){
      const first=puMouse[[...Bt.punchMods].at(-1)]
      t=puPunch(first+Number(i.button===2),i.shiftKey||al,false)
    }
    t && (i.preventDefault(), e && (e.setPointerCapture(i.pointerId), e.classList.add("pressed")), Bt.taps.set(i.pointerId, t), Bt.pending |= t);
  });
  for (let i of ["pointerup", "pointercancel", "lostpointercapture"]) addEventListener(i, (e) => {
    let t = e;
    Bt.taps.delete(t.pointerId), t.target?.classList?.remove("pressed");
  });
  function wd() {
    al = false, Bt.clear(), Ws($("focus"));
    if(story.stage.rhythm?.state==="running")story.stage.rhythm.toggle()
    if(ke==="pause"||story.stage.rhythm?.state==="paused")Un.scene("pause",0)
    updateAudibility()
  }
  function updateAudibility(){
    Un.hold(document.hidden||!document.hasFocus()||!!story.cut?.paused)
  }
  addEventListener("blur", wd);
  addEventListener("focus", updateAudibility);
  document.addEventListener("visibilitychange", () => {
    if(document.hidden)wd()
    else updateAudibility()
  });
  addEventListener("pagehide", () => {
    Je.stop(), Un.stop();
  });
  jc.addEventListener("webglcontextlost", (i) => {
    i.preventDefault(), Ws(), ol = true, tt("fatal").textContent = $("restore");
  });
  jc.addEventListener("webglcontextrestored", () => {
    ol = false, tt("fatal").textContent = "", Qt.lastSize = "";
  });
  var Td = location.hash === "#qa", Jc = [], Kc = false, nl = false, $c = -1;
  function impactPoint(f){
    const hit=f.ring?.notice
    if(hit?.frame!==f.frame||!hit.point)return null
    return contactScreen(hit.point)
  }
  function contactScreen(position){
    const point=JuegosTV.ringWorld(position)
    const projected=new Cn(...point).project(Qt.camera)
    if(!Number.isFinite(projected.x+projected.y)||projected.z>1)return null
    return {x:dl(.5+.5*projected.x,.02,.98),y:dl(.5-.5*projected.y,.02,.98),point}
  }
  function endSensation(f){
    if(f?.duel){
      f.duel.sightCutoff=f.frame
      const lens=story.stage.fx?.lens
      lens?.retina.set(0,0,0,0)
      lens?.sensation.set(0,0,0,0)
    }
    Un.live?.club?.endPov?.()
  }
  function Ed() {
    if(story.active||impactReel.view)return false
    let i = qe, e = i.f, t = i.playback ? 0 : Bt.tick();
    const guide=e.bag?.guide
    if(guide?.demo){
      if(e.bag.frame>=74){bagLesson(guide.id,guide.low,false,false,guide.liver);return false}
      t=e.bag.frame===24?guide.bits:0
    }else if(guide&&(Y.touch||Je.status==="ready"&&!Je.spatial)&&t&15&&!(t&~511)){
      // The four touch, controller or circle buttons choose hand and
      // height. Only the guided exercise supplies the missing arc.
      t|=guide.bits&~15
    }
    const spatial=!guide?.demo&&!i.playback&&Je.status==="ready"&&story.cam.box.enabled&&!story.cam.failed
    const now=performance.now()
    const rawPose=spatial?story.cam.box.snapshot(now):null
    const clock=e.bag||e.duel
    let sample=rawPose&&clock?clock.capture(rawPose,story.cam.box.last):rawPose
    if(e.lost&&sample?.[0]){
      // A late inference may have been captured before the freeze. Its
      // position can restore the guard, but the unseen path is not a punch.
      // Cache the same reset sample for every tick using that capture.
      sample=sample.slice()
      sample[0]=0
      if(clock)clock.motion=sample
    }
    // The referee can count the opponent or finish an already earned
    // recovery without input. Match the standing threshold in counting().
    // Protect every remaining recovery tick and the live round immediately.
    const recovering=e.state==="count"&&e.down==="player"&&e.rise<.9999
    const lost=spatial&&!sample&&(e.state==="fight"||recovering)
    if(lost&&(!e.lost||e.lostPhase!==e.state)){
      endSensation(e)
      e.lostAt=now
      e.lostPhase=e.state
    }
    e.lost=lost
    const warning=lost&&now-e.lostAt>=260
    e.lostCount=warning&&recovering
    e.lostNotice=warning&&!recovering
    if(e.lost)return false
    if(spatial)t=["intro","break"].includes(e.state)?t&Ge.Special:0
    if(e.opts.mode==="tutorial"&&hi.finishAt!=null)t=0
    if(canReplay()&&e.duel)impactReel.remember(e)
    Xs && t && (nl = true), i.tick(!i.playback && e.opts.mode==="campaign" && ["intro","break"].includes(e.state)?t&~Ge.Special:t,sample);
    if(sample&&spatial)story.cam.timing?.used(story.cam.box.last)
    if(e.ring&&sample&&spatial)e.ring.liveStamp=story.cam.box.last
    if(guide){nextPunch(guide);checkPunch(e.bag)}
    for (let n of e.events) {
      if(n.kind==="down"||n.kind==="end"||n.kind==="break")endSensation(e)
      if(n.kind==="end"&&e.reason==="TKO"||n.kind==="bell"&&e.bag&&e.state==="end")continue
      if(n.kind==="gym"){
        if(Y.volume&&Y.effects)Un.live?.club?.circuit(n.sound,n.power,n.side,n.high)
        continue
      }
      if(n.kind.startsWith("clinch")){
        if(Y.volume&&Y.effects)Un.live?.club?.clinch?.(n.kind,n.value,e.duel.clinch.reason)
        if(!i.playback&&n.kind==="clinchHold")Bt.rumble(.14)
        continue
      }
      if(n.impact){
        Kc=true  // Include the bag, dummy and mitts in the frame sampler.
        if(!i.playback)Bt.rumble(Math.min(n.impact.contact==="glance"?.12:.78,.48*n.impact.power))
        continue
      }
      if(!e.duel||!["land","parry","counter","block","hurt"].includes(n.kind))Un.play(n.kind, String(n.value), n.kind === "warn" || n.kind === "feint" ? e.move.side : e[n.who].side)
      if(["hurt", "land", "counter", "block", "parry"].includes(n.kind)){
        Kc=true
        const weight=n.kind==="land"||n.kind==="counter"?e.duel?.last?.weight:0
        if(!i.playback)Bt.rumble(n.blow?.contact==="glance"?.09:n.kind==="hurt"?.83:weight?Math.min(.84,.19+.51*weight):.39)
      }
      hi.event(n,e)
    }
    for(const ev of e.events){
      if(ev.kind==="gym"||ev.kind.startsWith("clinch")||ev.kind==="end"&&e.reason==="TKO"||ev.kind==="bell"&&e.bag&&e.state==="end")continue
      if(ev.impact){
        const hit=ev.impact
        if(e.bag?.circuit?.equipment){
          if(Y.volume&&Y.effects)Un.live?.club?.circuit(e.bag.circuit.kind,hit.power,hit.side,hit.zone==="head")
          continue
        }
        story.foley.play("leather",.5+.64*hit.point[0],ev.value,hit)
        story.stage.dust=hit
        continue
      }
      if(!i.playback&&ev.blow?.contact!=="glance")story.event(ev.kind)
      if(e.duel&&["land","parry","counter","block","hurt"].includes(ev.kind)){
        const blow=ev.blow
        if(blow){
          const pan=contactScreen(blow.point)?.x??(.5+.59*blow.point[0])
          story.foley.play("boxing",pan,ev.kind,blow)
          if(ev.pov&&e.state==="fight"&&story.stage.firstPerson&&Y.volume&&Y.effects){
            const {id,side,force}=ev.pov
            const gain=dl(story.options.povImpact??.85,0,1)
            if(gain>0)Un.live?.club?.pov?.(id,side,gain*force,Y.reduced||!story.options.cinematic||Y.quality===0)
          }
          if(!blow.blocked&&blow.contact!=="glance"&&ev.kind!=="hurt")story.stage.sweat=blow
          continue
        }
      }
      const screen=impactPoint(e)
      story.foley.play(e.bag&&ev.kind==="land"?"leather":ev.kind,screen?.x??(.5+.27*e[ev.who].side),ev.value)
      story.stage.fx?.signal(ev.kind,screen?.x??(.5+.068*e.player.side),screen?.y??(e.player.high?.42:.62),ev.value,e.player.side)
      if(['counter','land','parry','block'].includes(ev.kind))
        story.stage.hit(.5+e.player.side*.045,e.player.high?.41:.61,ev.kind!=='block',story.stage.firstPerson?1.28:3.64,screen?.point)
    }
    if(Y.volume&&Y.effects&&!e.bag?.circuit?.equipment)Un.live?.club.motion(e)
    if(e.breathing&&!i.playback)story.cue('breath')
    if(!i.playback&&e.opts.mode==="tutorial"&&hi.finishAt!=null&&(e.frame>=hi.finishAt||i.done))hi.lesson=4
    return i.done || e.opts.mode === "tutorial" && hi.lesson === 4 ? (i.playback || (e.opts.mode === "tutorial" && (Y.training = true, Wn(Y)), i.commit(Y), e.reason!=="TKO" && e.winner !== "draw" && Un.play(e.winner === "enemy" ? "lose" : "win")), presentKnockdown(e), Gs = performance.now(), false) : true;
  }
  var Xn = [], xd = 0, meterScreen="",fightTime;
  function stopTiming(reset=false){
    if(story.cam.timing){
      story.cam.timing.stop()
      story.cam.timing=null
    }
    if(reset)fightTime=null
  }
  function previewTrainingRoom(){
    return ["bagMenu","training","punches","circuits","gymLog"].includes(ke)||ke==="webcam"&&["bagMenu","training","punches","circuits"].includes(sl)
  }
  var mountFrames=0
  function Ad(i) {
    if(story.frame()){Zc=i;requestAnimationFrame(Ad);return}
    const gymLoad=ke==="training"&&tt("loadingGym")
    if(gymLoad&&!gymLoad.dataset.painted){
      // Give the browser a paint before building the room for the first time.
      gymLoad.dataset.painted="1"
      requestAnimationFrame(Ad)
      return
    }
    let e = performance.now(), t = Math.max(0, i - Zc);
    Zc = i, Bt.poll(ke === "fight");
    let n = ke === "fight" && !qe?.playback, s = Je.poll(n);
    if(n&&story.cam.box.enabled&&!story.cam.failed)s=0;
    Je.status !== _d && (_d = Je.status, ke === "webcam" ? at(ke, true) : Je.status === "error" && ke!=="ritmo" && (n ? Ws(Je.error) : Qi(Je.error))), ke==="webcam"&&Je.updateSetup(), Je.status === "ready" && !Je.spatial && (Je.confirm && !n && ke !== "fight" && ["home", "results", "pause", "webcam", "training", "select"].includes(ke) && cl("ok")), n && (Bt.pending |=
    s & ~Bt.cam, Bt.cam = s);
    const exercise=story.stage.rhythm
    exercise?.tick()
    let r = qe?.f, a = ke === "fight" && !!r;
    const monitoring=Je.spatial&&!!Je.stream&&!Je.error&&!qe?.playback
    const measure=Y.meter&&n&&r?.state==="fight"&&!impactReel.view&&!mountFrames&&!ol&&!document.hidden
    const trace=measure?(fightTime??=new JuegosTV.FightTiming(Qt.renderer.getContext())):null
    if(trace){trace.frame(i);story.cam.timing=trace}
    else if(story.cam.timing)stopTiming()
    const displayMeter=Y.meter&&(a||ke==="webcam"&&monitoring)?ke:""
    if(displayMeter!==meterScreen||displayMeter==="fight"&&mountFrames>0){
      // The menu, shader compilation and the first upload do not measure play.
      meterScreen=displayMeter;Xn.length=0;xd=i;tt("meter").textContent=""
    }else if(displayMeter){
      if (Xn.push(t), i - xd > 1e3 && Xn.length >= 2) {
        Xn.sort((c, l) => c - l);
        let o = Xn.length * 1e3 / Math.max(1, Xn.reduce((c, l) => c + l, 0));
        const rate=monitoring&&story.cam.poseRate()
        const diagnostic=!monitoring?"":rate?"Webcam "+rate.hz+" poses/s · "+cornerText("proceso ","processing ")+rate.ms+" ms":
          cornerText("Webcam · buscando postura","Webcam · waiting for pose")
        const timing=o.toFixed(1)+" FPS · p95 "+Xn[Math.ceil(.95*Xn.length)-1].toFixed(1)+" ms"
        tt("meter").textContent=a?timing+(diagnostic?"\n"+diagnostic:""):diagnostic
        Xn.length=0;xd=i
      }
    }
    const quiet=exercise?.state==="paused"||ke==="exit"||ke==="pause"||!a&&r&&ke!=="results"
    const soundscape=quiet?"pause":exercise||r?.bag||previewTrainingRoom()?"gym":a?"fight":ke==="results"?"end":"menu"
    Un.live?.club?.audience(r?.opts,Y.flashes&&!Y.reduced&&Y.quality>0&&story.options.cinematic)
    if (Un.scene(soundscape, r ? Math.min(1, 1 - Math.min(r.enemy.hp / r.enemy.maxHp, r.player.hp / 100) + (r.enemy.action === "wind" ? 0.35 : 0.1)) : 0), a && r) if (showingReel(r,t)){} else if (Gs) waitForDecision(r,t,i) && (qe.playback ? (qe.segment < 0 && !qe.valid() && Qi($("replayFail")), qe = rl, Qt.
    select(qe?.f.opts.rival ?? 0), at("replay")) : r.opts.mode==="campaign"&&r.opts.rival===17&&r.winner==="player"?story.end(()=>at("results"),true):at("results"));
    else {
      let o = qe.playback ? Wr : r.bag?1:Y.speed * (r.opts.mode === "practice" && il ? 0.5 : r.opts.mode === "tutorial" ? 0.72 : 1);
      // Shader compilation and the first draw must not consume the opening
      // of a round or advance a target before it has appeared on screen.
      const budget=Math.min(mountFrames>0?1/60:.15,t/1e3)*o*60
      if(mountFrames>0)mountFrames--
      const liveCamera=n&&Je.status==="ready"&&Je.spatial&&!story.cam.failed
      trace?.simulation()
      if(r.duel&&!r.bag)Vs=r.duel.present(r,Vs,budget,Ed,!Y.reduced&&o===1&&!liveCamera)
      else for (Vs += budget; Vs >= 1; ) if (Vs--, !Ed()) {
        Vs = 0;
        break;
      }
      trace?.simulated(r.lost)
      hi.paint(r, !!qe.playback, !qe.playback && Je.status === "ready");
    }
    if (!ol && (a || gymLoad || exercise?.state==="running" || i - $c >= (ke === "exit" || Y.reduced || qe || ke === "webcam" ? 160 : 32) || Qt.lastSize === "")) {
      let o = i - $c;
      trace?.beforeDraw()
      Qt.draw(ke !== "fight" && qe ? 0 : Math.min(0.1, o / 1e3), impactReel.view||(a&&knockView?.f===r?knockView.view:qe?.f || null), impactReel.view||a&&knockView?.f===r?0:Vs)
      trace?.afterDraw()
      if(a&&impactReel.view&&!document.hidden)soundReelFrame(impactReel.view.replayShot)
      $c = i, Td && a && Jc.length < 9e4 && Jc.push({ dt: t, submit: performance.now() - e, impact: Kc, latency: nl ? performance.now() - Xs : null }), nl && (nl = false, Xs = 0), Kc = false;
    }
    if(gymLoad&&story.stage.trainingRoom)gymLoad.remove()
    requestAnimationFrame(Ad);
  }
  Td && Object.assign(window, { pulso: { get fight() {
    return qe?.f;
  }, get screen() {
    return ke;
  }, get profile() {
    return Y;
  }, get record() {
    return qe;
  }, get timing(){return fightTime?.report()}, view: Qt, go: at, start: ji, cam: Je, bench: Jc, inputs: Bt, activate: es, advance: Ed, hud: hi, command: cl } });
  at("home");
  (Xc || zr) && Qi($(zr ? "local" : "recovered"));
  requestAnimationFrame(Ad);
})();
