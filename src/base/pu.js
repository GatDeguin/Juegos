"use strict";
(() => {
  var Ge = { LH: 1, RH: 2, LB: 4, RB: 8, Left: 16, Right: 32, Duck: 64, Guard: 128, Special: 256 }, $r = [42, 33, 25], ui = [{ id: 0, name: ["Recto", "Straight"], side: -1, dodge: Ge.Right, high: true, power: 13, warn: 48, recover: 36 }, { id: 1, name: ["Cruzado", "Cross"], side: 1, dodge: Ge.Left, high: false, power: 16, warn: 55, recover: 41 }, { id: 2, name: ["Barrido", "Sweep"], side: 1, dodge: Ge.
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
      this.enemy = hh(this.foe.hp);
      if(e.duel===1)this.duel=new JuegosTV.Duel(this)
      if(e.mode==="bag"||e.mode==="bagDrill"||e.mode==="bagDummy"){
        this.training=true
        this.state="fight"
        this.bag=new JuegosTV.HeavyBag(e.mode==="bagDrill",e.bagMass,e.mode==="bagDummy")
        this.left=this.bag.drill?this.bag.limit:0
      }
    }
    rand() {
      return this.rng = Math.imul(1664525, this.rng) + 1013904223 >>> 0, this.rng / 4294967296;
    }
    emit(e, t, n = 0, impact) {
      this.events.push({ kind: e, who: t, value: n, frame: this.frame, impact });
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
      this.duel?.reset(this)
      this.state = "fight", this.timer = 0, this.queue = [], bt(this.player, "idle"), this.ready(45), this.emit("bell", "player", this.round);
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
      (this.timer % 30 === 0 || this.count === 9) && this.count >= 3 && this.rise >= 0.9999 && (n.hp = Math.ceil(n.maxHp * (n.drops === 1 ? 0.54 : 0.35)), n.stamina = 100, this.emit("rise", this.down), this.resume(), this.left || this.finishRound());
    }
    plan() {
      let { foe: e, opts: t, enemy: n } = this, s = n.hp <= n.maxHp * 0.5 || this.round > 1, r = this.training && ui[t.fixedMove];
      if (r) this.queue = [r.id];
      else if (!this.queue.length) {
        let a = e.chains.filter((c) => s || c.length <= 2), o = this.duel?.adaptive?this.duel.choose(this,a,ui):this.rand() < 0.52 && s ? e.chains[e.chains.length - 1] : a[Math.floor(this.rand() * a.length)];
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
      bt(e, "wind", r), this.emit("warn", "enemy", t.id);
    }
    charge() {
      this.stars < 3 && (this.stars++, this.emit("star", "player", this.stars));
    }
    incoming(contact=null) {
      let { player: e, enemy: t, move: n, foe: s } = this;
      bt(t, "hit", 5), this.emit("swing", "enemy", n.id), t.stamina = Math.max(0, t.stamina - 18);
      let r = e.action === "dodge" ? e.side === 0 ? Ge.Duck : e.side < 0 ? Ge.Left : Ge.Right : e.action === "guard" ? Ge.Guard : 0, a = r === n.dodge && e.t >= 2 && e.t < 29, o = r === Ge.Guard && e.stamina >= 24;
      if(contact){
        r=0;a=!!contact.miss;o=!!contact.blocked
        this.ring.notice={...contact,incoming:true,frame:this.frame}
      }
      if(this.duel&&!a){
        this.duel.receiveHome({frame:this.frame,high:contact?contact.zone==="head":n.high,
          side:n.side,blocked:o,point:contact?.point||[n.side*(n.id===0?.017:.074),
            n.high?(n.id===4?1.705:n.id===0?1.646:1.635):1.34,.112],
          force:dl(n.power/16*(contact?.power||1),.24,1.6)},this.ring?.player?.head)
      }
      if (this.history.push({ frame: this.frame, round: this.round, move: n.id, key: r, ok: a || o,zone:contact?.zone }), a) {
        if(this.duel&&!contact)this.duel.visualSlip={frame:this.frame,side:e.side}
        this.open = n.recover + 5 + (this.opts.rhythm&&this.opts.rival<3?10:0), this.stats.dodges++, this.emit("dodge", "player", n.id), (contact || e.t <= 10) && this.charge(), e.points++;
        return;
      }
      if (o) {
        e.stamina = Math.max(0,e.stamina-(contact?(contact.deflect?5:contact.zone==="arm"?10:14):24)), this.stats.blocks++, this.emit("block", "player", n.id), this.open = Math.ceil(n.recover / 2), (contact ? contact.deflect : e.t <= 5) && this.charge();
        return;
      }
      this.streak=0
      let c = Math.min(e.hp, n.power + s.force + [-4, 0, 3][this.opts.difficulty]);
      if(contact)c=Math.min(e.hp,Math.max(1,Math.round(c*contact.power*(contact.zone==='body'?.86:1))))
      e.hp -= c, e.side = n.side, e.high = contact?contact.zone==='head':n.high, e.special = false, this.stats.received++, t.points += c, bt(e, "stun", 17), this.emit("hurt", "player", c), e.hp || this.fall("player");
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
      const covered=contact?contact.blocked:!e.special&&!n&&!gap&&(!!exchange?.brace||defended)
      if(this.duel){
        this.duel.see(this,contact,covered)
        this.duel.receive(this,contact,covered,n)
      }
      if (covered) {
        t.stamina = Math.max(0, t.stamina - 12), this.emit("parry", "enemy");
        return;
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
      // Only contacts and actual misses reach the scoring logic.
      for(const hit of attacks){
        if(this.state!=="fight"||p.action==="stun"||p.stamina<6)break
        if(reply&&!reply.miss&&!reply.blocked&&reply.t<hit.t)break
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
        p.special=!!(this.stars&&!hit.blocked&&hit.technique===1024)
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
      if (n.action !== "idle" && n.action !== "guard" && !(n.action === "dodge" && this.open)) return;
      if (t & (Ge.Left | Ge.Right | Ge.Duck) && n.stamina >= 6) {
        n.side = t & Ge.Duck ? 0 : t & Ge.Left ? -1 : 1, n.stamina -= 6, bt(n, "dodge", 29);
        return;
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
          bt(e, "recover", this.move.recover);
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
      if (this.events.length = 0, this.state === "end") return;
      this.frame++, this.timer++;
      let t = e & ~this.previous;
      this.previous=e
      if(this.bag)return this.bag.tick(this,t|(e&(512|1024|4096|8192)),sample)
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
          if(sample&&sample[3]>1480&&sample[1]===3&&sample[15]>1290&&sample[21]>1290)
            this.rise=Math.min(1,this.rise+1/80)
          this.counting(e, t);
          break;
        case "fight":
          this.left--, this.open && this.open--;
          if(this.duel){
            this.duel.tick(this)
            if(!sample)this.duel.foe(this,this.duel.pose)
          }
          const reply=sample?this.spatialTick(sample):null
          if(!sample)this.playerTick(e,t)
          let n = this.events.some((s) => s.kind === "down" || this.enemy.t === 0 && (s.kind === "counter" || s.kind === "land"));
          if(this.state==="fight"&&!n){
            if(reply)this.incoming(reply)
            else this.enemyTick()
          }
          if(this.state==="fight"&&!this.left)this.finishRound();
      }
    }
  };
  var Uh = 0, Zl = 1, Nh = 2;
  var Jl = 1, Fh = 2, kn = 3, Mn = 0, Ht = 1, Gt = 2, ii = 0, Qn = 1, Ts = 2, Kl = 3, jl = 4, Oh = 5, xi = 100, Bh = 101, kh = 102, zh = 103, Vh = 104, Hh = 200, Gh = 201, Wh = 202, Xh = 203, va = 204, ya = 205, qh = 206, $h = 207, Yh = 208, Zh = 209, Jh = 210, Kh = 211, jh = 212, Qh = 213, eu = 214, Ga = 0, Wa = 1, Xa = 2, Oi = 3, qa = 4, $a = 5, Ya = 6, Za = 7, Tr = 0, tu = 1, nu = 2, si = 0, iu = 1,
  su = 2, ru = 3, au = 4, ou = 5, lu = 6, cu = 7;
  var Ql = 300, Hi = 301, Gi = 302, Ja = 303, Ka = 304, Er = 306, xa = 1e3, yi = 1001, ba = 1002, Zt = 1003, hu = 1004;
  var Ar = 1005;
  var Sn = 1006, ja = 1007;
  var Si = 1008;
  var En = 1009, ec = 1010, tc = 1011, Es = 1012, Qa = 1013, wi = 1014, An = 1015, As = 1016, eo = 1017, to = 1018, Rs = 1020, nc = 35902, ic = 35899, sc = 1021, rc = 1022, gn = 1023, gs = 1026, Cs = 1027, no = 1028, io = 1029, ac = 1030, so = 1031;
  var ro = 1033, Rr = 33776, Cr = 33777, Ir = 33778, Pr = 33779, ao = 35840, oo = 35841, lo = 35842, co = 35843, ho = 36196, uo = 37492, fo = 37496, po = 37808, mo = 37809, go = 37810, _o = 37811, vo = 37812, yo = 37813, xo = 37814, bo = 37815, Mo = 37816, So = 37817, wo = 37818, To = 37819, Eo = 37820, Ao = 37821, Ro = 36492, Co = 36494, Io = 36495, Po = 36283, Lo = 36284, Do = 36285, Uo = 36286;
  var er = 2300, Ma = 2301, _a = 2302, zl = 2400, Vl = 2401, Hl = 2402;
  var uu = 3200, du = 3201;
  var Lr = 0, fu = 1, ri = "", zt = "srgb", Bi = "srgb-linear", tr = "linear", nt = "srgb";
  var Fi = 7680;
  var Gl = 519, pu = 512, mu = 513, gu = 514, oc = 515, _u = 516, vu = 517, yu = 518, xu = 519, Wl = 35044, No = 35048;
  var lc = "300 es", bn = 2e3, nr = 2001;
  var ei = class {
    addEventListener(e, t) {
      this._listeners === void 0 && (this._listeners = {});
      let n = this._listeners;
      n[e] === void 0 && (n[e] = []), n[e].indexOf(t) === -1 && n[e].push(t);
    }
    hasEventListener(e, t) {
      let n = this._listeners;
      return n === void 0 ? false : n[e] !== void 0 && n[e].indexOf(t) !== -1;
    }
    removeEventListener(e, t) {
      let n = this._listeners;
      if (n === void 0) return;
      let s = n[e];
      if (s !== void 0) {
        let r = s.indexOf(t);
        r !== -1 && s.splice(r, 1);
      }
    }
    dispatchEvent(e) {
      let t = this._listeners;
      if (t === void 0) return;
      let n = t[e.type];
      if (n !== void 0) {
        e.target = this;
        let s = n.slice(0);
        for (let r = 0, a = s.length; r < a; r++) s[r].call(this, e);
        e.target = null;
      }
    }
  }, Dt = ["00", "01", "02", "03", "04", "05", "06", "07", "08", "09", "0a", "0b", "0c", "0d", "0e", "0f", "10", "11", "12", "13", "14", "15", "16", "17", "18", "19", "1a", "1b", "1c", "1d", "1e", "1f", "20", "21", "22", "23", "24", "25", "26", "27", "28", "29", "2a", "2b", "2c", "2d", "2e", "2f", "30", "31", "32", "33", "34", "35", "36", "37", "38", "39", "3a", "3b", "3c", "3d", "3e", "3f", "40",
  "41", "42", "43", "44", "45", "46", "47", "48", "49", "4a", "4b", "4c", "4d", "4e", "4f", "50", "51", "52", "53", "54", "55", "56", "57", "58", "59", "5a", "5b", "5c", "5d", "5e", "5f", "60", "61", "62", "63", "64", "65", "66", "67", "68", "69", "6a", "6b", "6c", "6d", "6e", "6f", "70", "71", "72", "73", "74", "75", "76", "77", "78", "79", "7a", "7b", "7c", "7d", "7e", "7f", "80", "81", "82", "8\
3", "84", "85", "86", "87", "88", "89", "8a", "8b", "8c", "8d", "8e", "8f", "90", "91", "92", "93", "94", "95", "96", "97", "98", "99", "9a", "9b", "9c", "9d", "9e", "9f", "a0", "a1", "a2", "a3", "a4", "a5", "a6", "a7", "a8", "a9", "aa", "ab", "ac", "ad", "ae", "af", "b0", "b1", "b2", "b3", "b4", "b5", "b6", "b7", "b8", "b9", "ba", "bb", "bc", "bd", "be", "bf", "c0", "c1", "c2", "c3", "c4", "c5", "\
c6", "c7", "c8", "c9", "ca", "cb", "cc", "cd", "ce", "cf", "d0", "d1", "d2", "d3", "d4", "d5", "d6", "d7", "d8", "d9", "da", "db", "dc", "dd", "de", "df", "e0", "e1", "e2", "e3", "e4", "e5", "e6", "e7", "e8", "e9", "ea", "eb", "ec", "ed", "ee", "ef", "f0", "f1", "f2", "f3", "f4", "f5", "f6", "f7", "f8", "f9", "fa", "fb", "fc", "fd", "fe", "ff"];
  var fl = Math.PI / 180, Sa = 180 / Math.PI;
  function Dr() {
    let i = Math.random() * 4294967295 | 0, e = Math.random() * 4294967295 | 0, t = Math.random() * 4294967295 | 0, n = Math.random() * 4294967295 | 0;
    return (Dt[i & 255] + Dt[i >> 8 & 255] + Dt[i >> 16 & 255] + Dt[i >> 24 & 255] + "-" + Dt[e & 255] + Dt[e >> 8 & 255] + "-" + Dt[e >> 16 & 15 | 64] + Dt[e >> 24 & 255] + "-" + Dt[t & 63 | 128] + Dt[t >> 8 & 255] + "-" + Dt[t >> 16 & 255] + Dt[t >> 24 & 255] + Dt[n & 255] + Dt[n >> 8 & 255] + Dt[n >> 16 & 255] + Dt[n >> 24 & 255]).toLowerCase();
  }
  function We(i, e, t) {
    return Math.max(e, Math.min(t, i));
  }
  function Ud(i, e) {
    return (i % e + e) % e;
  }
  function pl(i, e, t) {
    return (1 - t) * i + t * e;
  }
  function $s(i, e) {
    switch (e.constructor) {
      case Float32Array:
        return i;
      case Uint32Array:
        return i / 4294967295;
      case Uint16Array:
        return i / 65535;
      case Uint8Array:
        return i / 255;
      case Int32Array:
        return Math.max(i / 2147483647, -1);
      case Int16Array:
        return Math.max(i / 32767, -1);
      case Int8Array:
        return Math.max(i / 127, -1);
      default:
        throw new Error("Invalid component type.");
    }
  }
  function $t(i, e) {
    switch (e.constructor) {
      case Float32Array:
        return i;
      case Uint32Array:
        return Math.round(i * 4294967295);
      case Uint16Array:
        return Math.round(i * 65535);
      case Uint8Array:
        return Math.round(i * 255);
      case Int32Array:
        return Math.round(i * 2147483647);
      case Int16Array:
        return Math.round(i * 32767);
      case Int8Array:
        return Math.round(i * 127);
      default:
        throw new Error("Invalid component type.");
    }
  }
  var He = class i {
    constructor(e = 0, t = 0) {
      i.prototype.isVector2 = true, this.x = e, this.y = t;
    }
    get width() {
      return this.x;
    }
    set width(e) {
      this.x = e;
    }
    get height() {
      return this.y;
    }
    set height(e) {
      this.y = e;
    }
    set(e, t) {
      return this.x = e, this.y = t, this;
    }
    setScalar(e) {
      return this.x = e, this.y = e, this;
    }
    setX(e) {
      return this.x = e, this;
    }
    setY(e) {
      return this.y = e, this;
    }
    setComponent(e, t) {
      switch (e) {
        case 0:
          this.x = t;
          break;
        case 1:
          this.y = t;
          break;
        default:
          throw new Error("index is out of range: " + e);
      }
      return this;
    }
    getComponent(e) {
      switch (e) {
        case 0:
          return this.x;
        case 1:
          return this.y;
        default:
          throw new Error("index is out of range: " + e);
      }
    }
    clone() {
      return new this.constructor(this.x, this.y);
    }
    copy(e) {
      return this.x = e.x, this.y = e.y, this;
    }
    add(e) {
      return this.x += e.x, this.y += e.y, this;
    }
    addScalar(e) {
      return this.x += e, this.y += e, this;
    }
    addVectors(e, t) {
      return this.x = e.x + t.x, this.y = e.y + t.y, this;
    }
    addScaledVector(e, t) {
      return this.x += e.x * t, this.y += e.y * t, this;
    }
    sub(e) {
      return this.x -= e.x, this.y -= e.y, this;
    }
    subScalar(e) {
      return this.x -= e, this.y -= e, this;
    }
    subVectors(e, t) {
      return this.x = e.x - t.x, this.y = e.y - t.y, this;
    }
    multiply(e) {
      return this.x *= e.x, this.y *= e.y, this;
    }
    multiplyScalar(e) {
      return this.x *= e, this.y *= e, this;
    }
    divide(e) {
      return this.x /= e.x, this.y /= e.y, this;
    }
    divideScalar(e) {
      return this.multiplyScalar(1 / e);
    }
    applyMatrix3(e) {
      let t = this.x, n = this.y, s = e.elements;
      return this.x = s[0] * t + s[3] * n + s[6], this.y = s[1] * t + s[4] * n + s[7], this;
    }
    min(e) {
      return this.x = Math.min(this.x, e.x), this.y = Math.min(this.y, e.y), this;
    }
    max(e) {
      return this.x = Math.max(this.x, e.x), this.y = Math.max(this.y, e.y), this;
    }
    clamp(e, t) {
      return this.x = We(this.x, e.x, t.x), this.y = We(this.y, e.y, t.y), this;
    }
    clampScalar(e, t) {
      return this.x = We(this.x, e, t), this.y = We(this.y, e, t), this;
    }
    clampLength(e, t) {
      let n = this.length();
      return this.divideScalar(n || 1).multiplyScalar(We(n, e, t));
    }
    floor() {
      return this.x = Math.floor(this.x), this.y = Math.floor(this.y), this;
    }
    ceil() {
      return this.x = Math.ceil(this.x), this.y = Math.ceil(this.y), this;
    }
    round() {
      return this.x = Math.round(this.x), this.y = Math.round(this.y), this;
    }
    roundToZero() {
      return this.x = Math.trunc(this.x), this.y = Math.trunc(this.y), this;
    }
    negate() {
      return this.x = -this.x, this.y = -this.y, this;
    }
    dot(e) {
      return this.x * e.x + this.y * e.y;
    }
    cross(e) {
      return this.x * e.y - this.y * e.x;
    }
    lengthSq() {
      return this.x * this.x + this.y * this.y;
    }
    length() {
      return Math.sqrt(this.x * this.x + this.y * this.y);
    }
    manhattanLength() {
      return Math.abs(this.x) + Math.abs(this.y);
    }
    normalize() {
      return this.divideScalar(this.length() || 1);
    }
    angle() {
      return Math.atan2(-this.y, -this.x) + Math.PI;
    }
    angleTo(e) {
      let t = Math.sqrt(this.lengthSq() * e.lengthSq());
      if (t === 0) return Math.PI / 2;
      let n = this.dot(e) / t;
      return Math.acos(We(n, -1, 1));
    }
    distanceTo(e) {
      return Math.sqrt(this.distanceToSquared(e));
    }
    distanceToSquared(e) {
      let t = this.x - e.x, n = this.y - e.y;
      return t * t + n * n;
    }
    manhattanDistanceTo(e) {
      return Math.abs(this.x - e.x) + Math.abs(this.y - e.y);
    }
    setLength(e) {
      return this.normalize().multiplyScalar(e);
    }
    lerp(e, t) {
      return this.x += (e.x - this.x) * t, this.y += (e.y - this.y) * t, this;
    }
    lerpVectors(e, t, n) {
      return this.x = e.x + (t.x - e.x) * n, this.y = e.y + (t.y - e.y) * n, this;
    }
    equals(e) {
      return e.x === this.x && e.y === this.y;
    }
    fromArray(e, t = 0) {
      return this.x = e[t], this.y = e[t + 1], this;
    }
    toArray(e = [], t = 0) {
      return e[t] = this.x, e[t + 1] = this.y, e;
    }
    fromBufferAttribute(e, t) {
      return this.x = e.getX(t), this.y = e.getY(t), this;
    }
    rotateAround(e, t) {
      let n = Math.cos(t), s = Math.sin(t), r = this.x - e.x, a = this.y - e.y;
      return this.x = r * n - a * s + e.x, this.y = r * s + a * n + e.y, this;
    }
    random() {
      return this.x = Math.random(), this.y = Math.random(), this;
    }
    *[Symbol.iterator]() {
      yield this.x, yield this.y;
    }
  }, rn = class {
    constructor(e = 0, t = 0, n = 0, s = 1) {
      this.isQuaternion = true, this._x = e, this._y = t, this._z = n, this._w = s;
    }
    static slerpFlat(e, t, n, s, r, a, o) {
      let c = n[s + 0], l = n[s + 1], h = n[s + 2], u = n[s + 3], d = r[a + 0], f = r[a + 1], g = r[a + 2], _ = r[a + 3];
      if (o === 0) {
        e[t + 0] = c, e[t + 1] = l, e[t + 2] = h, e[t + 3] = u;
        return;
      }
      if (o === 1) {
        e[t + 0] = d, e[t + 1] = f, e[t + 2] = g, e[t + 3] = _;
        return;
      }
      if (u !== _ || c !== d || l !== f || h !== g) {
        let m = 1 - o, p = c * d + l * f + h * g + u * _, T = p >= 0 ? 1 : -1, v = 1 - p * p;
        if (v > Number.EPSILON) {
          let C = Math.sqrt(v), R = Math.atan2(C, p * T);
          m = Math.sin(m * R) / C, o = Math.sin(o * R) / C;
        }
        let S = o * T;
        if (c = c * m + d * S, l = l * m + f * S, h = h * m + g * S, u = u * m + _ * S, m === 1 - o) {
          let C = 1 / Math.sqrt(c * c + l * l + h * h + u * u);
          c *= C, l *= C, h *= C, u *= C;
        }
      }
      e[t] = c, e[t + 1] = l, e[t + 2] = h, e[t + 3] = u;
    }
    static multiplyQuaternionsFlat(e, t, n, s, r, a) {
      let o = n[s], c = n[s + 1], l = n[s + 2], h = n[s + 3], u = r[a], d = r[a + 1], f = r[a + 2], g = r[a + 3];
      return e[t] = o * g + h * u + c * f - l * d, e[t + 1] = c * g + h * d + l * u - o * f, e[t + 2] = l * g + h * f + o * d - c * u, e[t + 3] = h * g - o * u - c * d - l * f, e;
    }
    get x() {
      return this._x;
    }
    set x(e) {
      this._x = e, this._onChangeCallback();
    }
    get y() {
      return this._y;
    }
    set y(e) {
      this._y = e, this._onChangeCallback();
    }
    get z() {
      return this._z;
    }
    set z(e) {
      this._z = e, this._onChangeCallback();
    }
    get w() {
      return this._w;
    }
    set w(e) {
      this._w = e, this._onChangeCallback();
    }
    set(e, t, n, s) {
      return this._x = e, this._y = t, this._z = n, this._w = s, this._onChangeCallback(), this;
    }
    clone() {
      return new this.constructor(this._x, this._y, this._z, this._w);
    }
    copy(e) {
      return this._x = e.x, this._y = e.y, this._z = e.z, this._w = e.w, this._onChangeCallback(), this;
    }
    setFromEuler(e, t = true) {
      let n = e._x, s = e._y, r = e._z, a = e._order, o = Math.cos, c = Math.sin, l = o(n / 2), h = o(s / 2), u = o(r / 2), d = c(n / 2), f = c(s / 2), g = c(r / 2);
      switch (a) {
        case "XYZ":
          this._x = d * h * u + l * f * g, this._y = l * f * u - d * h * g, this._z = l * h * g + d * f * u, this._w = l * h * u - d * f * g;
          break;
        case "YXZ":
          this._x = d * h * u + l * f * g, this._y = l * f * u - d * h * g, this._z = l * h * g - d * f * u, this._w = l * h * u + d * f * g;
          break;
        case "ZXY":
          this._x = d * h * u - l * f * g, this._y = l * f * u + d * h * g, this._z = l * h * g + d * f * u, this._w = l * h * u - d * f * g;
          break;
        case "ZYX":
          this._x = d * h * u - l * f * g, this._y = l * f * u + d * h * g, this._z = l * h * g - d * f * u, this._w = l * h * u + d * f * g;
          break;
        case "YZX":
          this._x = d * h * u + l * f * g, this._y = l * f * u + d * h * g, this._z = l * h * g - d * f * u, this._w = l * h * u - d * f * g;
          break;
        case "XZY":
          this._x = d * h * u - l * f * g, this._y = l * f * u - d * h * g, this._z = l * h * g + d * f * u, this._w = l * h * u + d * f * g;
          break;
        default:
          console.warn("THREE.Quaternion: .setFromEuler() encountered an unknown order: " + a);
      }
      return t === true && this._onChangeCallback(), this;
    }
    setFromAxisAngle(e, t) {
      let n = t / 2, s = Math.sin(n);
      return this._x = e.x * s, this._y = e.y * s, this._z = e.z * s, this._w = Math.cos(n), this._onChangeCallback(), this;
    }
    setFromRotationMatrix(e) {
      let t = e.elements, n = t[0], s = t[4], r = t[8], a = t[1], o = t[5], c = t[9], l = t[2], h = t[6], u = t[10], d = n + o + u;
      if (d > 0) {
        let f = 0.5 / Math.sqrt(d + 1);
        this._w = 0.25 / f, this._x = (h - c) * f, this._y = (r - l) * f, this._z = (a - s) * f;
      } else if (n > o && n > u) {
        let f = 2 * Math.sqrt(1 + n - o - u);
        this._w = (h - c) / f, this._x = 0.25 * f, this._y = (s + a) / f, this._z = (r + l) / f;
      } else if (o > u) {
        let f = 2 * Math.sqrt(1 + o - n - u);
        this._w = (r - l) / f, this._x = (s + a) / f, this._y = 0.25 * f, this._z = (c + h) / f;
      } else {
        let f = 2 * Math.sqrt(1 + u - n - o);
        this._w = (a - s) / f, this._x = (r + l) / f, this._y = (c + h) / f, this._z = 0.25 * f;
      }
      return this._onChangeCallback(), this;
    }
    setFromUnitVectors(e, t) {
      let n = e.dot(t) + 1;
      return n < 1e-8 ? (n = 0, Math.abs(e.x) > Math.abs(e.z) ? (this._x = -e.y, this._y = e.x, this._z = 0, this._w = n) : (this._x = 0, this._y = -e.z, this._z = e.y, this._w = n)) : (this._x = e.y * t.z - e.z * t.y, this._y = e.z * t.x - e.x * t.z, this._z = e.x * t.y - e.y * t.x, this._w = n), this.normalize();
    }
    angleTo(e) {
      return 2 * Math.acos(Math.abs(We(this.dot(e), -1, 1)));
    }
    rotateTowards(e, t) {
      let n = this.angleTo(e);
      if (n === 0) return this;
      let s = Math.min(1, t / n);
      return this.slerp(e, s), this;
    }
    identity() {
      return this.set(0, 0, 0, 1);
    }
    invert() {
      return this.conjugate();
    }
    conjugate() {
      return this._x *= -1, this._y *= -1, this._z *= -1, this._onChangeCallback(), this;
    }
    dot(e) {
      return this._x * e._x + this._y * e._y + this._z * e._z + this._w * e._w;
    }
    lengthSq() {
      return this._x * this._x + this._y * this._y + this._z * this._z + this._w * this._w;
    }
    length() {
      return Math.sqrt(this._x * this._x + this._y * this._y + this._z * this._z + this._w * this._w);
    }
    normalize() {
      let e = this.length();
      return e === 0 ? (this._x = 0, this._y = 0, this._z = 0, this._w = 1) : (e = 1 / e, this._x = this._x * e, this._y = this._y * e, this._z = this._z * e, this._w = this._w * e), this._onChangeCallback(), this;
    }
    multiply(e) {
      return this.multiplyQuaternions(this, e);
    }
    premultiply(e) {
      return this.multiplyQuaternions(e, this);
    }
    multiplyQuaternions(e, t) {
      let n = e._x, s = e._y, r = e._z, a = e._w, o = t._x, c = t._y, l = t._z, h = t._w;
      return this._x = n * h + a * o + s * l - r * c, this._y = s * h + a * c + r * o - n * l, this._z = r * h + a * l + n * c - s * o, this._w = a * h - n * o - s * c - r * l, this._onChangeCallback(), this;
    }
    slerp(e, t) {
      if (t === 0) return this;
      if (t === 1) return this.copy(e);
      let n = this._x, s = this._y, r = this._z, a = this._w, o = a * e._w + n * e._x + s * e._y + r * e._z;
      if (o < 0 ? (this._w = -e._w, this._x = -e._x, this._y = -e._y, this._z = -e._z, o = -o) : this.copy(e), o >= 1) return this._w = a, this._x = n, this._y = s, this._z = r, this;
      let c = 1 - o * o;
      if (c <= Number.EPSILON) {
        let f = 1 - t;
        return this._w = f * a + t * this._w, this._x = f * n + t * this._x, this._y = f * s + t * this._y, this._z = f * r + t * this._z, this.normalize(), this;
      }
      let l = Math.sqrt(c), h = Math.atan2(l, o), u = Math.sin((1 - t) * h) / l, d = Math.sin(t * h) / l;
      return this._w = a * u + this._w * d, this._x = n * u + this._x * d, this._y = s * u + this._y * d, this._z = r * u + this._z * d, this._onChangeCallback(), this;
    }
    slerpQuaternions(e, t, n) {
      return this.copy(e).slerp(t, n);
    }
    random() {
      let e = 2 * Math.PI * Math.random(), t = 2 * Math.PI * Math.random(), n = Math.random(), s = Math.sqrt(1 - n), r = Math.sqrt(n);
      return this.set(s * Math.sin(e), s * Math.cos(e), r * Math.sin(t), r * Math.cos(t));
    }
    equals(e) {
      return e._x === this._x && e._y === this._y && e._z === this._z && e._w === this._w;
    }
    fromArray(e, t = 0) {
      return this._x = e[t], this._y = e[t + 1], this._z = e[t + 2], this._w = e[t + 3], this._onChangeCallback(), this;
    }
    toArray(e = [], t = 0) {
      return e[t] = this._x, e[t + 1] = this._y, e[t + 2] = this._z, e[t + 3] = this._w, e;
    }
    fromBufferAttribute(e, t) {
      return this._x = e.getX(t), this._y = e.getY(t), this._z = e.getZ(t), this._w = e.getW(t), this._onChangeCallback(), this;
    }
    toJSON() {
      return this.toArray();
    }
    _onChange(e) {
      return this._onChangeCallback = e, this;
    }
    _onChangeCallback() {
    }
    *[Symbol.iterator]() {
      yield this._x, yield this._y, yield this._z, yield this._w;
    }
  }, F = class i {
    constructor(e = 0, t = 0, n = 0) {
      i.prototype.isVector3 = true, this.x = e, this.y = t, this.z = n;
    }
    set(e, t, n) {
      return n === void 0 && (n = this.z), this.x = e, this.y = t, this.z = n, this;
    }
    setScalar(e) {
      return this.x = e, this.y = e, this.z = e, this;
    }
    setX(e) {
      return this.x = e, this;
    }
    setY(e) {
      return this.y = e, this;
    }
    setZ(e) {
      return this.z = e, this;
    }
    setComponent(e, t) {
      switch (e) {
        case 0:
          this.x = t;
          break;
        case 1:
          this.y = t;
          break;
        case 2:
          this.z = t;
          break;
        default:
          throw new Error("index is out of range: " + e);
      }
      return this;
    }
    getComponent(e) {
      switch (e) {
        case 0:
          return this.x;
        case 1:
          return this.y;
        case 2:
          return this.z;
        default:
          throw new Error("index is out of range: " + e);
      }
    }
    clone() {
      return new this.constructor(this.x, this.y, this.z);
    }
    copy(e) {
      return this.x = e.x, this.y = e.y, this.z = e.z, this;
    }
    add(e) {
      return this.x += e.x, this.y += e.y, this.z += e.z, this;
    }
    addScalar(e) {
      return this.x += e, this.y += e, this.z += e, this;
    }
    addVectors(e, t) {
      return this.x = e.x + t.x, this.y = e.y + t.y, this.z = e.z + t.z, this;
    }
    addScaledVector(e, t) {
      return this.x += e.x * t, this.y += e.y * t, this.z += e.z * t, this;
    }
    sub(e) {
      return this.x -= e.x, this.y -= e.y, this.z -= e.z, this;
    }
    subScalar(e) {
      return this.x -= e, this.y -= e, this.z -= e, this;
    }
    subVectors(e, t) {
      return this.x = e.x - t.x, this.y = e.y - t.y, this.z = e.z - t.z, this;
    }
    multiply(e) {
      return this.x *= e.x, this.y *= e.y, this.z *= e.z, this;
    }
    multiplyScalar(e) {
      return this.x *= e, this.y *= e, this.z *= e, this;
    }
    multiplyVectors(e, t) {
      return this.x = e.x * t.x, this.y = e.y * t.y, this.z = e.z * t.z, this;
    }
    applyEuler(e) {
      return this.applyQuaternion(uh.setFromEuler(e));
    }
    applyAxisAngle(e, t) {
      return this.applyQuaternion(uh.setFromAxisAngle(e, t));
    }
    applyMatrix3(e) {
      let t = this.x, n = this.y, s = this.z, r = e.elements;
      return this.x = r[0] * t + r[3] * n + r[6] * s, this.y = r[1] * t + r[4] * n + r[7] * s, this.z = r[2] * t + r[5] * n + r[8] * s, this;
    }
    applyNormalMatrix(e) {
      return this.applyMatrix3(e).normalize();
    }
    applyMatrix4(e) {
      let t = this.x, n = this.y, s = this.z, r = e.elements, a = 1 / (r[3] * t + r[7] * n + r[11] * s + r[15]);
      return this.x = (r[0] * t + r[4] * n + r[8] * s + r[12]) * a, this.y = (r[1] * t + r[5] * n + r[9] * s + r[13]) * a, this.z = (r[2] * t + r[6] * n + r[10] * s + r[14]) * a, this;
    }
    applyQuaternion(e) {
      let t = this.x, n = this.y, s = this.z, r = e.x, a = e.y, o = e.z, c = e.w, l = 2 * (a * s - o * n), h = 2 * (o * t - r * s), u = 2 * (r * n - a * t);
      return this.x = t + c * l + a * u - o * h, this.y = n + c * h + o * l - r * u, this.z = s + c * u + r * h - a * l, this;
    }
    project(e) {
      return this.applyMatrix4(e.matrixWorldInverse).applyMatrix4(e.projectionMatrix);
    }
    unproject(e) {
      return this.applyMatrix4(e.projectionMatrixInverse).applyMatrix4(e.matrixWorld);
    }
    transformDirection(e) {
      let t = this.x, n = this.y, s = this.z, r = e.elements;
      return this.x = r[0] * t + r[4] * n + r[8] * s, this.y = r[1] * t + r[5] * n + r[9] * s, this.z = r[2] * t + r[6] * n + r[10] * s, this.normalize();
    }
    divide(e) {
      return this.x /= e.x, this.y /= e.y, this.z /= e.z, this;
    }
    divideScalar(e) {
      return this.multiplyScalar(1 / e);
    }
    min(e) {
      return this.x = Math.min(this.x, e.x), this.y = Math.min(this.y, e.y), this.z = Math.min(this.z, e.z), this;
    }
    max(e) {
      return this.x = Math.max(this.x, e.x), this.y = Math.max(this.y, e.y), this.z = Math.max(this.z, e.z), this;
    }
    clamp(e, t) {
      return this.x = We(this.x, e.x, t.x), this.y = We(this.y, e.y, t.y), this.z = We(this.z, e.z, t.z), this;
    }
    clampScalar(e, t) {
      return this.x = We(this.x, e, t), this.y = We(this.y, e, t), this.z = We(this.z, e, t), this;
    }
    clampLength(e, t) {
      let n = this.length();
      return this.divideScalar(n || 1).multiplyScalar(We(n, e, t));
    }
    floor() {
      return this.x = Math.floor(this.x), this.y = Math.floor(this.y), this.z = Math.floor(this.z), this;
    }
    ceil() {
      return this.x = Math.ceil(this.x), this.y = Math.ceil(this.y), this.z = Math.ceil(this.z), this;
    }
    round() {
      return this.x = Math.round(this.x), this.y = Math.round(this.y), this.z = Math.round(this.z), this;
    }
    roundToZero() {
      return this.x = Math.trunc(this.x), this.y = Math.trunc(this.y), this.z = Math.trunc(this.z), this;
    }
    negate() {
      return this.x = -this.x, this.y = -this.y, this.z = -this.z, this;
    }
    dot(e) {
      return this.x * e.x + this.y * e.y + this.z * e.z;
    }
    lengthSq() {
      return this.x * this.x + this.y * this.y + this.z * this.z;
    }
    length() {
      return Math.sqrt(this.x * this.x + this.y * this.y + this.z * this.z);
    }
    manhattanLength() {
      return Math.abs(this.x) + Math.abs(this.y) + Math.abs(this.z);
    }
    normalize() {
      return this.divideScalar(this.length() || 1);
    }
    setLength(e) {
      return this.normalize().multiplyScalar(e);
    }
    lerp(e, t) {
      return this.x += (e.x - this.x) * t, this.y += (e.y - this.y) * t, this.z += (e.z - this.z) * t, this;
    }
    lerpVectors(e, t, n) {
      return this.x = e.x + (t.x - e.x) * n, this.y = e.y + (t.y - e.y) * n, this.z = e.z + (t.z - e.z) * n, this;
    }
    cross(e) {
      return this.crossVectors(this, e);
    }
    crossVectors(e, t) {
      let n = e.x, s = e.y, r = e.z, a = t.x, o = t.y, c = t.z;
      return this.x = s * c - r * o, this.y = r * a - n * c, this.z = n * o - s * a, this;
    }
    projectOnVector(e) {
      let t = e.lengthSq();
      if (t === 0) return this.set(0, 0, 0);
      let n = e.dot(this) / t;
      return this.copy(e).multiplyScalar(n);
    }
    projectOnPlane(e) {
      return ml.copy(this).projectOnVector(e), this.sub(ml);
    }
    reflect(e) {
      return this.sub(ml.copy(e).multiplyScalar(2 * this.dot(e)));
    }
    angleTo(e) {
      let t = Math.sqrt(this.lengthSq() * e.lengthSq());
      if (t === 0) return Math.PI / 2;
      let n = this.dot(e) / t;
      return Math.acos(We(n, -1, 1));
    }
    distanceTo(e) {
      return Math.sqrt(this.distanceToSquared(e));
    }
    distanceToSquared(e) {
      let t = this.x - e.x, n = this.y - e.y, s = this.z - e.z;
      return t * t + n * n + s * s;
    }
    manhattanDistanceTo(e) {
      return Math.abs(this.x - e.x) + Math.abs(this.y - e.y) + Math.abs(this.z - e.z);
    }
    setFromSpherical(e) {
      return this.setFromSphericalCoords(e.radius, e.phi, e.theta);
    }
    setFromSphericalCoords(e, t, n) {
      let s = Math.sin(t) * e;
      return this.x = s * Math.sin(n), this.y = Math.cos(t) * e, this.z = s * Math.cos(n), this;
    }
    setFromCylindrical(e) {
      return this.setFromCylindricalCoords(e.radius, e.theta, e.y);
    }
    setFromCylindricalCoords(e, t, n) {
      return this.x = e * Math.sin(t), this.y = n, this.z = e * Math.cos(t), this;
    }
    setFromMatrixPosition(e) {
      let t = e.elements;
      return this.x = t[12], this.y = t[13], this.z = t[14], this;
    }
    setFromMatrixScale(e) {
      let t = this.setFromMatrixColumn(e, 0).length(), n = this.setFromMatrixColumn(e, 1).length(), s = this.setFromMatrixColumn(e, 2).length();
      return this.x = t, this.y = n, this.z = s, this;
    }
    setFromMatrixColumn(e, t) {
      return this.fromArray(e.elements, t * 4);
    }
    setFromMatrix3Column(e, t) {
      return this.fromArray(e.elements, t * 3);
    }
    setFromEuler(e) {
      return this.x = e._x, this.y = e._y, this.z = e._z, this;
    }
    setFromColor(e) {
      return this.x = e.r, this.y = e.g, this.z = e.b, this;
    }
    equals(e) {
      return e.x === this.x && e.y === this.y && e.z === this.z;
    }
    fromArray(e, t = 0) {
      return this.x = e[t], this.y = e[t + 1], this.z = e[t + 2], this;
    }
    toArray(e = [], t = 0) {
      return e[t] = this.x, e[t + 1] = this.y, e[t + 2] = this.z, e;
    }
    fromBufferAttribute(e, t) {
      return this.x = e.getX(t), this.y = e.getY(t), this.z = e.getZ(t), this;
    }
    random() {
      return this.x = Math.random(), this.y = Math.random(), this.z = Math.random(), this;
    }
    randomDirection() {
      let e = Math.random() * Math.PI * 2, t = Math.random() * 2 - 1, n = Math.sqrt(1 - t * t);
      return this.x = n * Math.cos(e), this.y = t, this.z = n * Math.sin(e), this;
    }
    *[Symbol.iterator]() {
      yield this.x, yield this.y, yield this.z;
    }
  }, ml = new F(), uh = new rn(), Oe = class i {
    constructor(e, t, n, s, r, a, o, c, l) {
      i.prototype.isMatrix3 = true, this.elements = [1, 0, 0, 0, 1, 0, 0, 0, 1], e !== void 0 && this.set(e, t, n, s, r, a, o, c, l);
    }
    set(e, t, n, s, r, a, o, c, l) {
      let h = this.elements;
      return h[0] = e, h[1] = s, h[2] = o, h[3] = t, h[4] = r, h[5] = c, h[6] = n, h[7] = a, h[8] = l, this;
    }
    identity() {
      return this.set(1, 0, 0, 0, 1, 0, 0, 0, 1), this;
    }
    copy(e) {
      let t = this.elements, n = e.elements;
      return t[0] = n[0], t[1] = n[1], t[2] = n[2], t[3] = n[3], t[4] = n[4], t[5] = n[5], t[6] = n[6], t[7] = n[7], t[8] = n[8], this;
    }
    extractBasis(e, t, n) {
      return e.setFromMatrix3Column(this, 0), t.setFromMatrix3Column(this, 1), n.setFromMatrix3Column(this, 2), this;
    }
    setFromMatrix4(e) {
      let t = e.elements;
      return this.set(t[0], t[4], t[8], t[1], t[5], t[9], t[2], t[6], t[10]), this;
    }
    multiply(e) {
      return this.multiplyMatrices(this, e);
    }
    premultiply(e) {
      return this.multiplyMatrices(e, this);
    }
    multiplyMatrices(e, t) {
      let n = e.elements, s = t.elements, r = this.elements, a = n[0], o = n[3], c = n[6], l = n[1], h = n[4], u = n[7], d = n[2], f = n[5], g = n[8], _ = s[0], m = s[3], p = s[6], T = s[1], v = s[4], S = s[7], C = s[2], R = s[5], w = s[8];
      return r[0] = a * _ + o * T + c * C, r[3] = a * m + o * v + c * R, r[6] = a * p + o * S + c * w, r[1] = l * _ + h * T + u * C, r[4] = l * m + h * v + u * R, r[7] = l * p + h * S + u * w, r[2] = d * _ + f * T + g * C, r[5] = d * m + f * v + g * R, r[8] = d * p + f * S + g * w, this;
    }
    multiplyScalar(e) {
      let t = this.elements;
      return t[0] *= e, t[3] *= e, t[6] *= e, t[1] *= e, t[4] *= e, t[7] *= e, t[2] *= e, t[5] *= e, t[8] *= e, this;
    }
    determinant() {
      let e = this.elements, t = e[0], n = e[1], s = e[2], r = e[3], a = e[4], o = e[5], c = e[6], l = e[7], h = e[8];
      return t * a * h - t * o * l - n * r * h + n * o * c + s * r * l - s * a * c;
    }
    invert() {
      let e = this.elements, t = e[0], n = e[1], s = e[2], r = e[3], a = e[4], o = e[5], c = e[6], l = e[7], h = e[8], u = h * a - o * l, d = o * c - h * r, f = l * r - a * c, g = t * u + n * d + s * f;
      if (g === 0) return this.set(0, 0, 0, 0, 0, 0, 0, 0, 0);
      let _ = 1 / g;
      return e[0] = u * _, e[1] = (s * l - h * n) * _, e[2] = (o * n - s * a) * _, e[3] = d * _, e[4] = (h * t - s * c) * _, e[5] = (s * r - o * t) * _, e[6] = f * _, e[7] = (n * c - l * t) * _, e[8] = (a * t - n * r) * _, this;
    }
    transpose() {
      let e, t = this.elements;
      return e = t[1], t[1] = t[3], t[3] = e, e = t[2], t[2] = t[6], t[6] = e, e = t[5], t[5] = t[7], t[7] = e, this;
    }
    getNormalMatrix(e) {
      return this.setFromMatrix4(e).invert().transpose();
    }
    transposeIntoArray(e) {
      let t = this.elements;
      return e[0] = t[0], e[1] = t[3], e[2] = t[6], e[3] = t[1], e[4] = t[4], e[5] = t[7], e[6] = t[2], e[7] = t[5], e[8] = t[8], this;
    }
    setUvTransform(e, t, n, s, r, a, o) {
      let c = Math.cos(r), l = Math.sin(r);
      return this.set(n * c, n * l, -n * (c * a + l * o) + a + e, -s * l, s * c, -s * (-l * a + c * o) + o + t, 0, 0, 1), this;
    }
    scale(e, t) {
      return this.premultiply(gl.makeScale(e, t)), this;
    }
    rotate(e) {
      return this.premultiply(gl.makeRotation(-e)), this;
    }
    translate(e, t) {
      return this.premultiply(gl.makeTranslation(e, t)), this;
    }
    makeTranslation(e, t) {
      return e.isVector2 ? this.set(1, 0, e.x, 0, 1, e.y, 0, 0, 1) : this.set(1, 0, e, 0, 1, t, 0, 0, 1), this;
    }
    makeRotation(e) {
      let t = Math.cos(e), n = Math.sin(e);
      return this.set(t, -n, 0, n, t, 0, 0, 0, 1), this;
    }
    makeScale(e, t) {
      return this.set(e, 0, 0, 0, t, 0, 0, 0, 1), this;
    }
    equals(e) {
      let t = this.elements, n = e.elements;
      for (let s = 0; s < 9; s++) if (t[s] !== n[s]) return false;
      return true;
    }
    fromArray(e, t = 0) {
      for (let n = 0; n < 9; n++) this.elements[n] = e[n + t];
      return this;
    }
    toArray(e = [], t = 0) {
      let n = this.elements;
      return e[t] = n[0], e[t + 1] = n[1], e[t + 2] = n[2], e[t + 3] = n[3], e[t + 4] = n[4], e[t + 5] = n[5], e[t + 6] = n[6], e[t + 7] = n[7], e[t + 8] = n[8], e;
    }
    clone() {
      return new this.constructor().fromArray(this.elements);
    }
  }, gl = new Oe();
  function cc(i) {
    for (let e = i.length - 1; e >= 0; --e) if (i[e] >= 65535) return true;
    return false;
  }
  function ir(i) {
    return document.createElementNS("http://www.w3.org/1999/xhtml", i);
  }
  function bu() {
    let i = ir("canvas");
    return i.style.display = "block", i;
  }
  var dh = {};
  function _s(i) {
    i in dh || (dh[i] = true, console.warn(i));
  }
  function Mu(i, e, t) {
    return new Promise(function(n, s) {
      function r() {
        switch (i.clientWaitSync(e, i.SYNC_FLUSH_COMMANDS_BIT, 0)) {
          case i.WAIT_FAILED:
            s();
            break;
          case i.TIMEOUT_EXPIRED:
            setTimeout(r, t);
            break;
          default:
            n();
        }
      }
      setTimeout(r, t);
    });
  }
  var fh = new Oe().set(0.4123908, 0.3575843, 0.1804808, 0.212639, 0.7151687, 0.0721923, 0.0193308, 0.1191948, 0.9505322), ph = new Oe().set(3.2409699, -1.5373832, -0.4986108, -0.9692436, 1.8759675, 0.0415551, 0.0556301, -0.203977, 1.0569715);
  function Nd() {
    let i = { enabled: true, workingColorSpace: Bi, spaces: {}, convert: function(s, r, a) {
      return this.enabled === false || r === a || !r || !a || (this.spaces[r].transfer === nt && (s.r = jn(s.r), s.g = jn(s.g), s.b = jn(s.b)), this.spaces[r].primaries !== this.spaces[a].primaries && (s.applyMatrix3(this.spaces[r].toXYZ), s.applyMatrix3(this.spaces[a].fromXYZ)), this.spaces[a].transfer === nt && (s.r = ms(s.r), s.g = ms(s.g), s.b = ms(s.b))), s;
    }, workingToColorSpace: function(s, r) {
      return this.convert(s, this.workingColorSpace, r);
    }, colorSpaceToWorking: function(s, r) {
      return this.convert(s, r, this.workingColorSpace);
    }, getPrimaries: function(s) {
      return this.spaces[s].primaries;
    }, getTransfer: function(s) {
      return s === ri ? tr : this.spaces[s].transfer;
    }, getToneMappingMode: function(s) {
      return this.spaces[s].outputColorSpaceConfig.toneMappingMode || "standard";
    }, getLuminanceCoefficients: function(s, r = this.workingColorSpace) {
      return s.fromArray(this.spaces[r].luminanceCoefficients);
    }, define: function(s) {
      Object.assign(this.spaces, s);
    }, _getMatrix: function(s, r, a) {
      return s.copy(this.spaces[r].toXYZ).multiply(this.spaces[a].fromXYZ);
    }, _getDrawingBufferColorSpace: function(s) {
      return this.spaces[s].outputColorSpaceConfig.drawingBufferColorSpace;
    }, _getUnpackColorSpace: function(s = this.workingColorSpace) {
      return this.spaces[s].workingColorSpaceConfig.unpackColorSpace;
    }, fromWorkingColorSpace: function(s, r) {
      return _s("THREE.ColorManagement: .fromWorkingColorSpace() has been renamed to .workingToColorSpace()."), i.workingToColorSpace(s, r);
    }, toWorkingColorSpace: function(s, r) {
      return _s("THREE.ColorManagement: .toWorkingColorSpace() has been renamed to .colorSpaceToWorking()."), i.colorSpaceToWorking(s, r);
    } }, e = [0.64, 0.33, 0.3, 0.6, 0.15, 0.06], t = [0.2126, 0.7152, 0.0722], n = [0.3127, 0.329];
    return i.define({ [Bi]: { primaries: e, whitePoint: n, transfer: tr, toXYZ: fh, fromXYZ: ph, luminanceCoefficients: t, workingColorSpaceConfig: { unpackColorSpace: zt }, outputColorSpaceConfig: { drawingBufferColorSpace: zt } }, [zt]: { primaries: e, whitePoint: n, transfer: nt, toXYZ: fh, fromXYZ: ph, luminanceCoefficients: t, outputColorSpaceConfig: { drawingBufferColorSpace: zt } } }), i;
  }
  var Ye = Nd();
  function jn(i) {
    return i < 0.04045 ? i * 0.0773993808 : Math.pow(i * 0.9478672986 + 0.0521327014, 2.4);
  }
  function ms(i) {
    return i < 31308e-7 ? i * 12.92 : 1.055 * Math.pow(i, 0.41666) - 0.055;
  }
  var ns, wa = class {
    static getDataURL(e, t = "image/png") {
      if (/^data:/i.test(e.src) || typeof HTMLCanvasElement > "u") return e.src;
      let n;
      if (e instanceof HTMLCanvasElement) n = e;
      else {
        ns === void 0 && (ns = ir("canvas")), ns.width = e.width, ns.height = e.height;
        let s = ns.getContext("2d");
        e instanceof ImageData ? s.putImageData(e, 0, 0) : s.drawImage(e, 0, 0, e.width, e.height), n = ns;
      }
      return n.toDataURL(t);
    }
    static sRGBToLinear(e) {
      if (typeof HTMLImageElement < "u" && e instanceof HTMLImageElement || typeof HTMLCanvasElement < "u" && e instanceof HTMLCanvasElement || typeof ImageBitmap < "u" && e instanceof ImageBitmap) {
        let t = ir("canvas");
        t.width = e.width, t.height = e.height;
        let n = t.getContext("2d");
        n.drawImage(e, 0, 0, e.width, e.height);
        let s = n.getImageData(0, 0, e.width, e.height), r = s.data;
        for (let a = 0; a < r.length; a++) r[a] = jn(r[a] / 255) * 255;
        return n.putImageData(s, 0, 0), t;
      } else if (e.data) {
        let t = e.data.slice(0);
        for (let n = 0; n < t.length; n++) t instanceof Uint8Array || t instanceof Uint8ClampedArray ? t[n] = Math.floor(jn(t[n] / 255) * 255) : t[n] = jn(t[n]);
        return { data: t, width: e.width, height: e.height };
      } else return console.warn("THREE.ImageUtils.sRGBToLinear(): Unsupported image type. No color space conversion applied."), e;
    }
  }, Fd = 0, vs = class {
    constructor(e = null) {
      this.isSource = true, Object.defineProperty(this, "id", { value: Fd++ }), this.uuid = Dr(), this.data = e, this.dataReady = true, this.version = 0;
    }
    getSize(e) {
      let t = this.data;
      return typeof HTMLVideoElement < "u" && t instanceof HTMLVideoElement ? e.set(t.videoWidth, t.videoHeight, 0) : t instanceof VideoFrame ? e.set(t.displayHeight, t.displayWidth, 0) : t !== null ? e.set(t.width, t.height, t.depth || 0) : e.set(0, 0, 0), e;
    }
    set needsUpdate(e) {
      e === true && this.version++;
    }
    toJSON(e) {
      let t = e === void 0 || typeof e == "string";
      if (!t && e.images[this.uuid] !== void 0) return e.images[this.uuid];
      let n = { uuid: this.uuid, url: "" }, s = this.data;
      if (s !== null) {
        let r;
        if (Array.isArray(s)) {
          r = [];
          for (let a = 0, o = s.length; a < o; a++) s[a].isDataTexture ? r.push(_l(s[a].image)) : r.push(_l(s[a]));
        } else r = _l(s);
        n.url = r;
      }
      return t || (e.images[this.uuid] = n), n;
    }
  };
  function _l(i) {
    return typeof HTMLImageElement < "u" && i instanceof HTMLImageElement || typeof HTMLCanvasElement < "u" && i instanceof HTMLCanvasElement || typeof ImageBitmap < "u" && i instanceof ImageBitmap ? wa.getDataURL(i) : i.data ? { data: Array.from(i.data), width: i.width, height: i.height, type: i.data.constructor.name } : (console.warn("THREE.Texture: Unable to serialize Texture."), {});
  }
  var Od = 0, vl = new F(), Vt = class i extends ei {
    constructor(e = i.DEFAULT_IMAGE, t = i.DEFAULT_MAPPING, n = yi, s = yi, r = Sn, a = Si, o = gn, c = En, l = i.DEFAULT_ANISOTROPY, h = ri) {
      super(), this.isTexture = true, Object.defineProperty(this, "id", { value: Od++ }), this.uuid = Dr(), this.name = "", this.source = new vs(e), this.mipmaps = [], this.mapping = t, this.channel = 0, this.wrapS = n, this.wrapT = s, this.magFilter = r, this.minFilter = a, this.anisotropy = l, this.format = o, this.internalFormat = null, this.type = c, this.offset = new He(0, 0), this.repeat = new He(
      1, 1), this.center = new He(0, 0), this.rotation = 0, this.matrixAutoUpdate = true, this.matrix = new Oe(), this.generateMipmaps = true, this.premultiplyAlpha = false, this.flipY = true, this.unpackAlignment = 4, this.colorSpace = h, this.userData = {}, this.updateRanges = [], this.version = 0, this.onUpdate = null, this.renderTarget = null, this.isRenderTargetTexture = false, this.isArrayTexture =
      !!(e && e.depth && e.depth > 1), this.pmremVersion = 0;
    }
    get width() {
      return this.source.getSize(vl).x;
    }
    get height() {
      return this.source.getSize(vl).y;
    }
    get depth() {
      return this.source.getSize(vl).z;
    }
    get image() {
      return this.source.data;
    }
    set image(e = null) {
      this.source.data = e;
    }
    updateMatrix() {
      this.matrix.setUvTransform(this.offset.x, this.offset.y, this.repeat.x, this.repeat.y, this.rotation, this.center.x, this.center.y);
    }
    addUpdateRange(e, t) {
      this.updateRanges.push({ start: e, count: t });
    }
    clearUpdateRanges() {
      this.updateRanges.length = 0;
    }
    clone() {
      return new this.constructor().copy(this);
    }
    copy(e) {
      return this.name = e.name, this.source = e.source, this.mipmaps = e.mipmaps.slice(0), this.mapping = e.mapping, this.channel = e.channel, this.wrapS = e.wrapS, this.wrapT = e.wrapT, this.magFilter = e.magFilter, this.minFilter = e.minFilter, this.anisotropy = e.anisotropy, this.format = e.format, this.internalFormat = e.internalFormat, this.type = e.type, this.offset.copy(e.offset), this.repeat.
      copy(e.repeat), this.center.copy(e.center), this.rotation = e.rotation, this.matrixAutoUpdate = e.matrixAutoUpdate, this.matrix.copy(e.matrix), this.generateMipmaps = e.generateMipmaps, this.premultiplyAlpha = e.premultiplyAlpha, this.flipY = e.flipY, this.unpackAlignment = e.unpackAlignment, this.colorSpace = e.colorSpace, this.renderTarget = e.renderTarget, this.isRenderTargetTexture = e.isRenderTargetTexture,
      this.isArrayTexture = e.isArrayTexture, this.userData = JSON.parse(JSON.stringify(e.userData)), this.needsUpdate = true, this;
    }
    setValues(e) {
      for (let t in e) {
        let n = e[t];
        if (n === void 0) {
          console.warn(`THREE.Texture.setValues(): parameter '${t}' has value of undefined.`);
          continue;
        }
        let s = this[t];
        if (s === void 0) {
          console.warn(`THREE.Texture.setValues(): property '${t}' does not exist.`);
          continue;
        }
        s && n && s.isVector2 && n.isVector2 || s && n && s.isVector3 && n.isVector3 || s && n && s.isMatrix3 && n.isMatrix3 ? s.copy(n) : this[t] = n;
      }
    }
    toJSON(e) {
      let t = e === void 0 || typeof e == "string";
      if (!t && e.textures[this.uuid] !== void 0) return e.textures[this.uuid];
      let n = { metadata: { version: 4.7, type: "Texture", generator: "Texture.toJSON" }, uuid: this.uuid, name: this.name, image: this.source.toJSON(e).uuid, mapping: this.mapping, channel: this.channel, repeat: [this.repeat.x, this.repeat.y], offset: [this.offset.x, this.offset.y], center: [this.center.x, this.center.y], rotation: this.rotation, wrap: [this.wrapS, this.wrapT], format: this.format,
      internalFormat: this.internalFormat, type: this.type, colorSpace: this.colorSpace, minFilter: this.minFilter, magFilter: this.magFilter, anisotropy: this.anisotropy, flipY: this.flipY, generateMipmaps: this.generateMipmaps, premultiplyAlpha: this.premultiplyAlpha, unpackAlignment: this.unpackAlignment };
      return Object.keys(this.userData).length > 0 && (n.userData = this.userData), t || (e.textures[this.uuid] = n), n;
    }
    dispose() {
      this.dispatchEvent({ type: "dispose" });
    }
    transformUv(e) {
      if (this.mapping !== Ql) return e;
      if (e.applyMatrix3(this.matrix), e.x < 0 || e.x > 1) switch (this.wrapS) {
        case xa:
          e.x = e.x - Math.floor(e.x);
          break;
        case yi:
          e.x = e.x < 0 ? 0 : 1;
          break;
        case ba:
          Math.abs(Math.floor(e.x) % 2) === 1 ? e.x = Math.ceil(e.x) - e.x : e.x = e.x - Math.floor(e.x);
          break;
      }
      if (e.y < 0 || e.y > 1) switch (this.wrapT) {
        case xa:
          e.y = e.y - Math.floor(e.y);
          break;
        case yi:
          e.y = e.y < 0 ? 0 : 1;
          break;
        case ba:
          Math.abs(Math.floor(e.y) % 2) === 1 ? e.y = Math.ceil(e.y) - e.y : e.y = e.y - Math.floor(e.y);
          break;
      }
      return this.flipY && (e.y = 1 - e.y), e;
    }
    set needsUpdate(e) {
      e === true && (this.version++, this.source.needsUpdate = true);
    }
    set needsPMREMUpdate(e) {
      e === true && this.pmremVersion++;
    }
  };
  Vt.DEFAULT_IMAGE = null;
  Vt.DEFAULT_MAPPING = Ql;
  Vt.DEFAULT_ANISOTROPY = 1;
  var _t = class i {
    constructor(e = 0, t = 0, n = 0, s = 1) {
      i.prototype.isVector4 = true, this.x = e, this.y = t, this.z = n, this.w = s;
    }
    get width() {
      return this.z;
    }
    set width(e) {
      this.z = e;
    }
    get height() {
      return this.w;
    }
    set height(e) {
      this.w = e;
    }
    set(e, t, n, s) {
      return this.x = e, this.y = t, this.z = n, this.w = s, this;
    }
    setScalar(e) {
      return this.x = e, this.y = e, this.z = e, this.w = e, this;
    }
    setX(e) {
      return this.x = e, this;
    }
    setY(e) {
      return this.y = e, this;
    }
    setZ(e) {
      return this.z = e, this;
    }
    setW(e) {
      return this.w = e, this;
    }
    setComponent(e, t) {
      switch (e) {
        case 0:
          this.x = t;
          break;
        case 1:
          this.y = t;
          break;
        case 2:
          this.z = t;
          break;
        case 3:
          this.w = t;
          break;
        default:
          throw new Error("index is out of range: " + e);
      }
      return this;
    }
    getComponent(e) {
      switch (e) {
        case 0:
          return this.x;
        case 1:
          return this.y;
        case 2:
          return this.z;
        case 3:
          return this.w;
        default:
          throw new Error("index is out of range: " + e);
      }
    }
    clone() {
      return new this.constructor(this.x, this.y, this.z, this.w);
    }
    copy(e) {
      return this.x = e.x, this.y = e.y, this.z = e.z, this.w = e.w !== void 0 ? e.w : 1, this;
    }
    add(e) {
      return this.x += e.x, this.y += e.y, this.z += e.z, this.w += e.w, this;
    }
    addScalar(e) {
      return this.x += e, this.y += e, this.z += e, this.w += e, this;
    }
    addVectors(e, t) {
      return this.x = e.x + t.x, this.y = e.y + t.y, this.z = e.z + t.z, this.w = e.w + t.w, this;
    }
    addScaledVector(e, t) {
      return this.x += e.x * t, this.y += e.y * t, this.z += e.z * t, this.w += e.w * t, this;
    }
    sub(e) {
      return this.x -= e.x, this.y -= e.y, this.z -= e.z, this.w -= e.w, this;
    }
    subScalar(e) {
      return this.x -= e, this.y -= e, this.z -= e, this.w -= e, this;
    }
    subVectors(e, t) {
      return this.x = e.x - t.x, this.y = e.y - t.y, this.z = e.z - t.z, this.w = e.w - t.w, this;
    }
    multiply(e) {
      return this.x *= e.x, this.y *= e.y, this.z *= e.z, this.w *= e.w, this;
    }
    multiplyScalar(e) {
      return this.x *= e, this.y *= e, this.z *= e, this.w *= e, this;
    }
    applyMatrix4(e) {
      let t = this.x, n = this.y, s = this.z, r = this.w, a = e.elements;
      return this.x = a[0] * t + a[4] * n + a[8] * s + a[12] * r, this.y = a[1] * t + a[5] * n + a[9] * s + a[13] * r, this.z = a[2] * t + a[6] * n + a[10] * s + a[14] * r, this.w = a[3] * t + a[7] * n + a[11] * s + a[15] * r, this;
    }
    divide(e) {
      return this.x /= e.x, this.y /= e.y, this.z /= e.z, this.w /= e.w, this;
    }
    divideScalar(e) {
      return this.multiplyScalar(1 / e);
    }
    setAxisAngleFromQuaternion(e) {
      this.w = 2 * Math.acos(e.w);
      let t = Math.sqrt(1 - e.w * e.w);
      return t < 1e-4 ? (this.x = 1, this.y = 0, this.z = 0) : (this.x = e.x / t, this.y = e.y / t, this.z = e.z / t), this;
    }
    setAxisAngleFromRotationMatrix(e) {
      let t, n, s, r, c = e.elements, l = c[0], h = c[4], u = c[8], d = c[1], f = c[5], g = c[9], _ = c[2], m = c[6], p = c[10];
      if (Math.abs(h - d) < 0.01 && Math.abs(u - _) < 0.01 && Math.abs(g - m) < 0.01) {
        if (Math.abs(h + d) < 0.1 && Math.abs(u + _) < 0.1 && Math.abs(g + m) < 0.1 && Math.abs(l + f + p - 3) < 0.1) return this.set(1, 0, 0, 0), this;
        t = Math.PI;
        let v = (l + 1) / 2, S = (f + 1) / 2, C = (p + 1) / 2, R = (h + d) / 4, w = (u + _) / 4, E = (g + m) / 4;
        return v > S && v > C ? v < 0.01 ? (n = 0, s = 0.707106781, r = 0.707106781) : (n = Math.sqrt(v), s = R / n, r = w / n) : S > C ? S < 0.01 ? (n = 0.707106781, s = 0, r = 0.707106781) : (s = Math.sqrt(S), n = R / s, r = E / s) : C < 0.01 ? (n = 0.707106781, s = 0.707106781, r = 0) : (r = Math.sqrt(C), n = w / r, s = E / r), this.set(n, s, r, t), this;
      }
      let T = Math.sqrt((m - g) * (m - g) + (u - _) * (u - _) + (d - h) * (d - h));
      return Math.abs(T) < 1e-3 && (T = 1), this.x = (m - g) / T, this.y = (u - _) / T, this.z = (d - h) / T, this.w = Math.acos((l + f + p - 1) / 2), this;
    }
    setFromMatrixPosition(e) {
      let t = e.elements;
      return this.x = t[12], this.y = t[13], this.z = t[14], this.w = t[15], this;
    }
    min(e) {
      return this.x = Math.min(this.x, e.x), this.y = Math.min(this.y, e.y), this.z = Math.min(this.z, e.z), this.w = Math.min(this.w, e.w), this;
    }
    max(e) {
      return this.x = Math.max(this.x, e.x), this.y = Math.max(this.y, e.y), this.z = Math.max(this.z, e.z), this.w = Math.max(this.w, e.w), this;
    }
    clamp(e, t) {
      return this.x = We(this.x, e.x, t.x), this.y = We(this.y, e.y, t.y), this.z = We(this.z, e.z, t.z), this.w = We(this.w, e.w, t.w), this;
    }
    clampScalar(e, t) {
      return this.x = We(this.x, e, t), this.y = We(this.y, e, t), this.z = We(this.z, e, t), this.w = We(this.w, e, t), this;
    }
    clampLength(e, t) {
      let n = this.length();
      return this.divideScalar(n || 1).multiplyScalar(We(n, e, t));
    }
    floor() {
      return this.x = Math.floor(this.x), this.y = Math.floor(this.y), this.z = Math.floor(this.z), this.w = Math.floor(this.w), this;
    }
    ceil() {
      return this.x = Math.ceil(this.x), this.y = Math.ceil(this.y), this.z = Math.ceil(this.z), this.w = Math.ceil(this.w), this;
    }
    round() {
      return this.x = Math.round(this.x), this.y = Math.round(this.y), this.z = Math.round(this.z), this.w = Math.round(this.w), this;
    }
    roundToZero() {
      return this.x = Math.trunc(this.x), this.y = Math.trunc(this.y), this.z = Math.trunc(this.z), this.w = Math.trunc(this.w), this;
    }
    negate() {
      return this.x = -this.x, this.y = -this.y, this.z = -this.z, this.w = -this.w, this;
    }
    dot(e) {
      return this.x * e.x + this.y * e.y + this.z * e.z + this.w * e.w;
    }
    lengthSq() {
      return this.x * this.x + this.y * this.y + this.z * this.z + this.w * this.w;
    }
    length() {
      return Math.sqrt(this.x * this.x + this.y * this.y + this.z * this.z + this.w * this.w);
    }
    manhattanLength() {
      return Math.abs(this.x) + Math.abs(this.y) + Math.abs(this.z) + Math.abs(this.w);
    }
    normalize() {
      return this.divideScalar(this.length() || 1);
    }
    setLength(e) {
      return this.normalize().multiplyScalar(e);
    }
    lerp(e, t) {
      return this.x += (e.x - this.x) * t, this.y += (e.y - this.y) * t, this.z += (e.z - this.z) * t, this.w += (e.w - this.w) * t, this;
    }
    lerpVectors(e, t, n) {
      return this.x = e.x + (t.x - e.x) * n, this.y = e.y + (t.y - e.y) * n, this.z = e.z + (t.z - e.z) * n, this.w = e.w + (t.w - e.w) * n, this;
    }
    equals(e) {
      return e.x === this.x && e.y === this.y && e.z === this.z && e.w === this.w;
    }
    fromArray(e, t = 0) {
      return this.x = e[t], this.y = e[t + 1], this.z = e[t + 2], this.w = e[t + 3], this;
    }
    toArray(e = [], t = 0) {
      return e[t] = this.x, e[t + 1] = this.y, e[t + 2] = this.z, e[t + 3] = this.w, e;
    }
    fromBufferAttribute(e, t) {
      return this.x = e.getX(t), this.y = e.getY(t), this.z = e.getZ(t), this.w = e.getW(t), this;
    }
    random() {
      return this.x = Math.random(), this.y = Math.random(), this.z = Math.random(), this.w = Math.random(), this;
    }
    *[Symbol.iterator]() {
      yield this.x, yield this.y, yield this.z, yield this.w;
    }
  }, Ta = class extends ei {
    constructor(e = 1, t = 1, n = {}) {
      super(), n = Object.assign({ generateMipmaps: false, internalFormat: null, minFilter: Sn, depthBuffer: true, stencilBuffer: false, resolveDepthBuffer: true, resolveStencilBuffer: true, depthTexture: null, samples: 0, count: 1, depth: 1, multiview: false }, n), this.isRenderTarget = true, this.width = e, this.height = t, this.depth = n.depth, this.scissor = new _t(0, 0, e, t), this.scissorTest =
      false, this.viewport = new _t(0, 0, e, t);
      let s = { width: e, height: t, depth: n.depth }, r = new Vt(s);
      this.textures = [];
      let a = n.count;
      for (let o = 0; o < a; o++) this.textures[o] = r.clone(), this.textures[o].isRenderTargetTexture = true, this.textures[o].renderTarget = this;
      this._setTextureOptions(n), this.depthBuffer = n.depthBuffer, this.stencilBuffer = n.stencilBuffer, this.resolveDepthBuffer = n.resolveDepthBuffer, this.resolveStencilBuffer = n.resolveStencilBuffer, this._depthTexture = null, this.depthTexture = n.depthTexture, this.samples = n.samples, this.multiview = n.multiview;
    }
    _setTextureOptions(e = {}) {
      let t = { minFilter: Sn, generateMipmaps: false, flipY: false, internalFormat: null };
      e.mapping !== void 0 && (t.mapping = e.mapping), e.wrapS !== void 0 && (t.wrapS = e.wrapS), e.wrapT !== void 0 && (t.wrapT = e.wrapT), e.wrapR !== void 0 && (t.wrapR = e.wrapR), e.magFilter !== void 0 && (t.magFilter = e.magFilter), e.minFilter !== void 0 && (t.minFilter = e.minFilter), e.format !== void 0 && (t.format = e.format), e.type !== void 0 && (t.type = e.type), e.anisotropy !== void 0 &&
      (t.anisotropy = e.anisotropy), e.colorSpace !== void 0 && (t.colorSpace = e.colorSpace), e.flipY !== void 0 && (t.flipY = e.flipY), e.generateMipmaps !== void 0 && (t.generateMipmaps = e.generateMipmaps), e.internalFormat !== void 0 && (t.internalFormat = e.internalFormat);
      for (let n = 0; n < this.textures.length; n++) this.textures[n].setValues(t);
    }
    get texture() {
      return this.textures[0];
    }
    set texture(e) {
      this.textures[0] = e;
    }
    set depthTexture(e) {
      this._depthTexture !== null && (this._depthTexture.renderTarget = null), e !== null && (e.renderTarget = this), this._depthTexture = e;
    }
    get depthTexture() {
      return this._depthTexture;
    }
    setSize(e, t, n = 1) {
      if (this.width !== e || this.height !== t || this.depth !== n) {
        this.width = e, this.height = t, this.depth = n;
        for (let s = 0, r = this.textures.length; s < r; s++) this.textures[s].image.width = e, this.textures[s].image.height = t, this.textures[s].image.depth = n, this.textures[s].isArrayTexture = this.textures[s].image.depth > 1;
        this.dispose();
      }
      this.viewport.set(0, 0, e, t), this.scissor.set(0, 0, e, t);
    }
    clone() {
      return new this.constructor().copy(this);
    }
    copy(e) {
      this.width = e.width, this.height = e.height, this.depth = e.depth, this.scissor.copy(e.scissor), this.scissorTest = e.scissorTest, this.viewport.copy(e.viewport), this.textures.length = 0;
      for (let t = 0, n = e.textures.length; t < n; t++) {
        this.textures[t] = e.textures[t].clone(), this.textures[t].isRenderTargetTexture = true, this.textures[t].renderTarget = this;
        let s = Object.assign({}, e.textures[t].image);
        this.textures[t].source = new vs(s);
      }
      return this.depthBuffer = e.depthBuffer, this.stencilBuffer = e.stencilBuffer, this.resolveDepthBuffer = e.resolveDepthBuffer, this.resolveStencilBuffer = e.resolveStencilBuffer, e.depthTexture !== null && (this.depthTexture = e.depthTexture.clone()), this.samples = e.samples, this;
    }
    dispose() {
      this.dispatchEvent({ type: "dispose" });
    }
  }, On = class extends Ta {
    constructor(e = 1, t = 1, n = {}) {
      super(e, t, n), this.isWebGLRenderTarget = true;
    }
  }, sr = class extends Vt {
    constructor(e = null, t = 1, n = 1, s = 1) {
      super(null), this.isDataArrayTexture = true, this.image = { data: e, width: t, height: n, depth: s }, this.magFilter = Zt, this.minFilter = Zt, this.wrapR = yi, this.generateMipmaps = false, this.flipY = false, this.unpackAlignment = 1, this.layerUpdates = /* @__PURE__ */ new Set();
    }
    addLayerUpdate(e) {
      this.layerUpdates.add(e);
    }
    clearLayerUpdates() {
      this.layerUpdates.clear();
    }
  };
  var Ea = class extends Vt {
    constructor(e = null, t = 1, n = 1, s = 1) {
      super(null), this.isData3DTexture = true, this.image = { data: e, width: t, height: n, depth: s }, this.magFilter = Zt, this.minFilter = Zt, this.wrapR = yi, this.generateMipmaps = false, this.flipY = false, this.unpackAlignment = 1;
    }
  };
  var Bn = class {
    constructor(e = new F(1 / 0, 1 / 0, 1 / 0), t = new F(-1 / 0, -1 / 0, -1 / 0)) {
      this.isBox3 = true, this.min = e, this.max = t;
    }
    set(e, t) {
      return this.min.copy(e), this.max.copy(t), this;
    }
    setFromArray(e) {
      this.makeEmpty();
      for (let t = 0, n = e.length; t < n; t += 3) this.expandByPoint(vn.fromArray(e, t));
      return this;
    }
    setFromBufferAttribute(e) {
      this.makeEmpty();
      for (let t = 0, n = e.count; t < n; t++) this.expandByPoint(vn.fromBufferAttribute(e, t));
      return this;
    }
    setFromPoints(e) {
      this.makeEmpty();
      for (let t = 0, n = e.length; t < n; t++) this.expandByPoint(e[t]);
      return this;
    }
    setFromCenterAndSize(e, t) {
      let n = vn.copy(t).multiplyScalar(0.5);
      return this.min.copy(e).sub(n), this.max.copy(e).add(n), this;
    }
    setFromObject(e, t = false) {
      return this.makeEmpty(), this.expandByObject(e, t);
    }
    clone() {
      return new this.constructor().copy(this);
    }
    copy(e) {
      return this.min.copy(e.min), this.max.copy(e.max), this;
    }
    makeEmpty() {
      return this.min.x = this.min.y = this.min.z = 1 / 0, this.max.x = this.max.y = this.max.z = -1 / 0, this;
    }
    isEmpty() {
      return this.max.x < this.min.x || this.max.y < this.min.y || this.max.z < this.min.z;
    }
    getCenter(e) {
      return this.isEmpty() ? e.set(0, 0, 0) : e.addVectors(this.min, this.max).multiplyScalar(0.5);
    }
    getSize(e) {
      return this.isEmpty() ? e.set(0, 0, 0) : e.subVectors(this.max, this.min);
    }
    expandByPoint(e) {
      return this.min.min(e), this.max.max(e), this;
    }
    expandByVector(e) {
      return this.min.sub(e), this.max.add(e), this;
    }
    expandByScalar(e) {
      return this.min.addScalar(-e), this.max.addScalar(e), this;
    }
    expandByObject(e, t = false) {
      e.updateWorldMatrix(false, false);
      let n = e.geometry;
      if (n !== void 0) {
        let r = n.getAttribute("position");
        if (t === true && r !== void 0 && e.isInstancedMesh !== true) for (let a = 0, o = r.count; a < o; a++) e.isMesh === true ? e.getVertexPosition(a, vn) : vn.fromBufferAttribute(r, a), vn.applyMatrix4(e.matrixWorld), this.expandByPoint(vn);
        else e.boundingBox !== void 0 ? (e.boundingBox === null && e.computeBoundingBox(), Zr.copy(e.boundingBox)) : (n.boundingBox === null && n.computeBoundingBox(), Zr.copy(n.boundingBox)), Zr.applyMatrix4(e.matrixWorld), this.union(Zr);
      }
      let s = e.children;
      for (let r = 0, a = s.length; r < a; r++) this.expandByObject(s[r], t);
      return this;
    }
    containsPoint(e) {
      return e.x >= this.min.x && e.x <= this.max.x && e.y >= this.min.y && e.y <= this.max.y && e.z >= this.min.z && e.z <= this.max.z;
    }
    containsBox(e) {
      return this.min.x <= e.min.x && e.max.x <= this.max.x && this.min.y <= e.min.y && e.max.y <= this.max.y && this.min.z <= e.min.z && e.max.z <= this.max.z;
    }
    getParameter(e, t) {
      return t.set((e.x - this.min.x) / (this.max.x - this.min.x), (e.y - this.min.y) / (this.max.y - this.min.y), (e.z - this.min.z) / (this.max.z - this.min.z));
    }
    intersectsBox(e) {
      return e.max.x >= this.min.x && e.min.x <= this.max.x && e.max.y >= this.min.y && e.min.y <= this.max.y && e.max.z >= this.min.z && e.min.z <= this.max.z;
    }
    intersectsSphere(e) {
      return this.clampPoint(e.center, vn), vn.distanceToSquared(e.center) <= e.radius * e.radius;
    }
    intersectsPlane(e) {
      let t, n;
      return e.normal.x > 0 ? (t = e.normal.x * this.min.x, n = e.normal.x * this.max.x) : (t = e.normal.x * this.max.x, n = e.normal.x * this.min.x), e.normal.y > 0 ? (t += e.normal.y * this.min.y, n += e.normal.y * this.max.y) : (t += e.normal.y * this.max.y, n += e.normal.y * this.min.y), e.normal.z > 0 ? (t += e.normal.z * this.min.z, n += e.normal.z * this.max.z) : (t += e.normal.z * this.max.
      z, n += e.normal.z * this.min.z), t <= -e.constant && n >= -e.constant;
    }
    intersectsTriangle(e) {
      if (this.isEmpty()) return false;
      this.getCenter(Ys), Jr.subVectors(this.max, Ys), is.subVectors(e.a, Ys), ss.subVectors(e.b, Ys), rs.subVectors(e.c, Ys), di.subVectors(ss, is), fi.subVectors(rs, ss), Li.subVectors(is, rs);
      let t = [0, -di.z, di.y, 0, -fi.z, fi.y, 0, -Li.z, Li.y, di.z, 0, -di.x, fi.z, 0, -fi.x, Li.z, 0, -Li.x, -di.y, di.x, 0, -fi.y, fi.x, 0, -Li.y, Li.x, 0];
      return !yl(t, is, ss, rs, Jr) || (t = [1, 0, 0, 0, 1, 0, 0, 0, 1], !yl(t, is, ss, rs, Jr)) ? false : (Kr.crossVectors(di, fi), t = [Kr.x, Kr.y, Kr.z], yl(t, is, ss, rs, Jr));
    }
    clampPoint(e, t) {
      return t.copy(e).clamp(this.min, this.max);
    }
    distanceToPoint(e) {
      return this.clampPoint(e, vn).distanceTo(e);
    }
    getBoundingSphere(e) {
      return this.isEmpty() ? e.makeEmpty() : (this.getCenter(e.center), e.radius = this.getSize(vn).length() * 0.5), e;
    }
    intersect(e) {
      return this.min.max(e.min), this.max.min(e.max), this.isEmpty() && this.makeEmpty(), this;
    }
    union(e) {
      return this.min.min(e.min), this.max.max(e.max), this;
    }
    applyMatrix4(e) {
      return this.isEmpty() ? this : ($n[0].set(this.min.x, this.min.y, this.min.z).applyMatrix4(e), $n[1].set(this.min.x, this.min.y, this.max.z).applyMatrix4(e), $n[2].set(this.min.x, this.max.y, this.min.z).applyMatrix4(e), $n[3].set(this.min.x, this.max.y, this.max.z).applyMatrix4(e), $n[4].set(this.max.x, this.min.y, this.min.z).applyMatrix4(e), $n[5].set(this.max.x, this.min.y, this.max.z).applyMatrix4(
      e), $n[6].set(this.max.x, this.max.y, this.min.z).applyMatrix4(e), $n[7].set(this.max.x, this.max.y, this.max.z).applyMatrix4(e), this.setFromPoints($n), this);
    }
    translate(e) {
      return this.min.add(e), this.max.add(e), this;
    }
    equals(e) {
      return e.min.equals(this.min) && e.max.equals(this.max);
    }
    toJSON() {
      return { min: this.min.toArray(), max: this.max.toArray() };
    }
    fromJSON(e) {
      return this.min.fromArray(e.min), this.max.fromArray(e.max), this;
    }
  }, $n = [new F(), new F(), new F(), new F(), new F(), new F(), new F(), new F()], vn = new F(), Zr = new Bn(), is = new F(), ss = new F(), rs = new F(), di = new F(), fi = new F(), Li = new F(), Ys = new F(), Jr = new F(), Kr = new F(), Di = new F();
  function yl(i, e, t, n, s) {
    for (let r = 0, a = i.length - 3; r <= a; r += 3) {
      Di.fromArray(i, r);
      let o = s.x * Math.abs(Di.x) + s.y * Math.abs(Di.y) + s.z * Math.abs(Di.z), c = e.dot(Di), l = t.dot(Di), h = n.dot(Di);
      if (Math.max(-Math.max(c, l, h), Math.min(c, l, h)) > o) return false;
    }
    return true;
  }
  var Bd = new Bn(), Zs = new F(), xl = new F(), ti = class {
    constructor(e = new F(), t = -1) {
      this.isSphere = true, this.center = e, this.radius = t;
    }
    set(e, t) {
      return this.center.copy(e), this.radius = t, this;
    }
    setFromPoints(e, t) {
      let n = this.center;
      t !== void 0 ? n.copy(t) : Bd.setFromPoints(e).getCenter(n);
      let s = 0;
      for (let r = 0, a = e.length; r < a; r++) s = Math.max(s, n.distanceToSquared(e[r]));
      return this.radius = Math.sqrt(s), this;
    }
    copy(e) {
      return this.center.copy(e.center), this.radius = e.radius, this;
    }
    isEmpty() {
      return this.radius < 0;
    }
    makeEmpty() {
      return this.center.set(0, 0, 0), this.radius = -1, this;
    }
    containsPoint(e) {
      return e.distanceToSquared(this.center) <= this.radius * this.radius;
    }
    distanceToPoint(e) {
      return e.distanceTo(this.center) - this.radius;
    }
    intersectsSphere(e) {
      let t = this.radius + e.radius;
      return e.center.distanceToSquared(this.center) <= t * t;
    }
    intersectsBox(e) {
      return e.intersectsSphere(this);
    }
    intersectsPlane(e) {
      return Math.abs(e.distanceToPoint(this.center)) <= this.radius;
    }
    clampPoint(e, t) {
      let n = this.center.distanceToSquared(e);
      return t.copy(e), n > this.radius * this.radius && (t.sub(this.center).normalize(), t.multiplyScalar(this.radius).add(this.center)), t;
    }
    getBoundingBox(e) {
      return this.isEmpty() ? (e.makeEmpty(), e) : (e.set(this.center, this.center), e.expandByScalar(this.radius), e);
    }
    applyMatrix4(e) {
      return this.center.applyMatrix4(e), this.radius = this.radius * e.getMaxScaleOnAxis(), this;
    }
    translate(e) {
      return this.center.add(e), this;
    }
    expandByPoint(e) {
      if (this.isEmpty()) return this.center.copy(e), this.radius = 0, this;
      Zs.subVectors(e, this.center);
      let t = Zs.lengthSq();
      if (t > this.radius * this.radius) {
        let n = Math.sqrt(t), s = (n - this.radius) * 0.5;
        this.center.addScaledVector(Zs, s / n), this.radius += s;
      }
      return this;
    }
    union(e) {
      return e.isEmpty() ? this : this.isEmpty() ? (this.copy(e), this) : (this.center.equals(e.center) === true ? this.radius = Math.max(this.radius, e.radius) : (xl.subVectors(e.center, this.center).setLength(e.radius), this.expandByPoint(Zs.copy(e.center).add(xl)), this.expandByPoint(Zs.copy(e.center).sub(xl))), this);
    }
    equals(e) {
      return e.center.equals(this.center) && e.radius === this.radius;
    }
    clone() {
      return new this.constructor().copy(this);
    }
    toJSON() {
      return { radius: this.radius, center: this.center.toArray() };
    }
    fromJSON(e) {
      return this.radius = e.radius, this.center.fromArray(e.center), this;
    }
  }, Yn = new F(), bl = new F(), jr = new F(), pi = new F(), Ml = new F(), Qr = new F(), Sl = new F(), rr = class {
    constructor(e = new F(), t = new F(0, 0, -1)) {
      this.origin = e, this.direction = t;
    }
    set(e, t) {
      return this.origin.copy(e), this.direction.copy(t), this;
    }
    copy(e) {
      return this.origin.copy(e.origin), this.direction.copy(e.direction), this;
    }
    at(e, t) {
      return t.copy(this.origin).addScaledVector(this.direction, e);
    }
    lookAt(e) {
      return this.direction.copy(e).sub(this.origin).normalize(), this;
    }
    recast(e) {
      return this.origin.copy(this.at(e, Yn)), this;
    }
    closestPointToPoint(e, t) {
      t.subVectors(e, this.origin);
      let n = t.dot(this.direction);
      return n < 0 ? t.copy(this.origin) : t.copy(this.origin).addScaledVector(this.direction, n);
    }
    distanceToPoint(e) {
      return Math.sqrt(this.distanceSqToPoint(e));
    }
    distanceSqToPoint(e) {
      let t = Yn.subVectors(e, this.origin).dot(this.direction);
      return t < 0 ? this.origin.distanceToSquared(e) : (Yn.copy(this.origin).addScaledVector(this.direction, t), Yn.distanceToSquared(e));
    }
    distanceSqToSegment(e, t, n, s) {
      bl.copy(e).add(t).multiplyScalar(0.5), jr.copy(t).sub(e).normalize(), pi.copy(this.origin).sub(bl);
      let r = e.distanceTo(t) * 0.5, a = -this.direction.dot(jr), o = pi.dot(this.direction), c = -pi.dot(jr), l = pi.lengthSq(), h = Math.abs(1 - a * a), u, d, f, g;
      if (h > 0) if (u = a * c - o, d = a * o - c, g = r * h, u >= 0) if (d >= -g) if (d <= g) {
        let _ = 1 / h;
        u *= _, d *= _, f = u * (u + a * d + 2 * o) + d * (a * u + d + 2 * c) + l;
      } else d = r, u = Math.max(0, -(a * d + o)), f = -u * u + d * (d + 2 * c) + l;
      else d = -r, u = Math.max(0, -(a * d + o)), f = -u * u + d * (d + 2 * c) + l;
      else d <= -g ? (u = Math.max(0, -(-a * r + o)), d = u > 0 ? -r : Math.min(Math.max(-r, -c), r), f = -u * u + d * (d + 2 * c) + l) : d <= g ? (u = 0, d = Math.min(Math.max(-r, -c), r), f = d * (d + 2 * c) + l) : (u = Math.max(0, -(a * r + o)), d = u > 0 ? r : Math.min(Math.max(-r, -c), r), f = -u * u + d * (d + 2 * c) + l);
      else d = a > 0 ? -r : r, u = Math.max(0, -(a * d + o)), f = -u * u + d * (d + 2 * c) + l;
      return n && n.copy(this.origin).addScaledVector(this.direction, u), s && s.copy(bl).addScaledVector(jr, d), f;
    }
    intersectSphere(e, t) {
      Yn.subVectors(e.center, this.origin);
      let n = Yn.dot(this.direction), s = Yn.dot(Yn) - n * n, r = e.radius * e.radius;
      if (s > r) return null;
      let a = Math.sqrt(r - s), o = n - a, c = n + a;
      return c < 0 ? null : o < 0 ? this.at(c, t) : this.at(o, t);
    }
    intersectsSphere(e) {
      return e.radius < 0 ? false : this.distanceSqToPoint(e.center) <= e.radius * e.radius;
    }
    distanceToPlane(e) {
      let t = e.normal.dot(this.direction);
      if (t === 0) return e.distanceToPoint(this.origin) === 0 ? 0 : null;
      let n = -(this.origin.dot(e.normal) + e.constant) / t;
      return n >= 0 ? n : null;
    }
    intersectPlane(e, t) {
      let n = this.distanceToPlane(e);
      return n === null ? null : this.at(n, t);
    }
    intersectsPlane(e) {
      let t = e.distanceToPoint(this.origin);
      return t === 0 || e.normal.dot(this.direction) * t < 0;
    }
    intersectBox(e, t) {
      let n, s, r, a, o, c, l = 1 / this.direction.x, h = 1 / this.direction.y, u = 1 / this.direction.z, d = this.origin;
      return l >= 0 ? (n = (e.min.x - d.x) * l, s = (e.max.x - d.x) * l) : (n = (e.max.x - d.x) * l, s = (e.min.x - d.x) * l), h >= 0 ? (r = (e.min.y - d.y) * h, a = (e.max.y - d.y) * h) : (r = (e.max.y - d.y) * h, a = (e.min.y - d.y) * h), n > a || r > s || ((r > n || isNaN(n)) && (n = r), (a < s || isNaN(s)) && (s = a), u >= 0 ? (o = (e.min.z - d.z) * u, c = (e.max.z - d.z) * u) : (o = (e.max.z -
      d.z) * u, c = (e.min.z - d.z) * u), n > c || o > s) || ((o > n || n !== n) && (n = o), (c < s || s !== s) && (s = c), s < 0) ? null : this.at(n >= 0 ? n : s, t);
    }
    intersectsBox(e) {
      return this.intersectBox(e, Yn) !== null;
    }
    intersectTriangle(e, t, n, s, r) {
      Ml.subVectors(t, e), Qr.subVectors(n, e), Sl.crossVectors(Ml, Qr);
      let a = this.direction.dot(Sl), o;
      if (a > 0) {
        if (s) return null;
        o = 1;
      } else if (a < 0) o = -1, a = -a;
      else return null;
      pi.subVectors(this.origin, e);
      let c = o * this.direction.dot(Qr.crossVectors(pi, Qr));
      if (c < 0) return null;
      let l = o * this.direction.dot(Ml.cross(pi));
      if (l < 0 || c + l > a) return null;
      let h = -o * pi.dot(Sl);
      return h < 0 ? null : this.at(h / a, r);
    }
    applyMatrix4(e) {
      return this.origin.applyMatrix4(e), this.direction.transformDirection(e), this;
    }
    equals(e) {
      return e.origin.equals(this.origin) && e.direction.equals(this.direction);
    }
    clone() {
      return new this.constructor().copy(this);
    }
  }, st = class i {
    constructor(e, t, n, s, r, a, o, c, l, h, u, d, f, g, _, m) {
      i.prototype.isMatrix4 = true, this.elements = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], e !== void 0 && this.set(e, t, n, s, r, a, o, c, l, h, u, d, f, g, _, m);
    }
    set(e, t, n, s, r, a, o, c, l, h, u, d, f, g, _, m) {
      let p = this.elements;
      return p[0] = e, p[4] = t, p[8] = n, p[12] = s, p[1] = r, p[5] = a, p[9] = o, p[13] = c, p[2] = l, p[6] = h, p[10] = u, p[14] = d, p[3] = f, p[7] = g, p[11] = _, p[15] = m, this;
    }
    identity() {
      return this.set(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1), this;
    }
    clone() {
      return new i().fromArray(this.elements);
    }
    copy(e) {
      let t = this.elements, n = e.elements;
      return t[0] = n[0], t[1] = n[1], t[2] = n[2], t[3] = n[3], t[4] = n[4], t[5] = n[5], t[6] = n[6], t[7] = n[7], t[8] = n[8], t[9] = n[9], t[10] = n[10], t[11] = n[11], t[12] = n[12], t[13] = n[13], t[14] = n[14], t[15] = n[15], this;
    }
    copyPosition(e) {
      let t = this.elements, n = e.elements;
      return t[12] = n[12], t[13] = n[13], t[14] = n[14], this;
    }
    setFromMatrix3(e) {
      let t = e.elements;
      return this.set(t[0], t[3], t[6], 0, t[1], t[4], t[7], 0, t[2], t[5], t[8], 0, 0, 0, 0, 1), this;
    }
    extractBasis(e, t, n) {
      return e.setFromMatrixColumn(this, 0), t.setFromMatrixColumn(this, 1), n.setFromMatrixColumn(this, 2), this;
    }
    makeBasis(e, t, n) {
      return this.set(e.x, t.x, n.x, 0, e.y, t.y, n.y, 0, e.z, t.z, n.z, 0, 0, 0, 0, 1), this;
    }
    extractRotation(e) {
      let t = this.elements, n = e.elements, s = 1 / as.setFromMatrixColumn(e, 0).length(), r = 1 / as.setFromMatrixColumn(e, 1).length(), a = 1 / as.setFromMatrixColumn(e, 2).length();
      return t[0] = n[0] * s, t[1] = n[1] * s, t[2] = n[2] * s, t[3] = 0, t[4] = n[4] * r, t[5] = n[5] * r, t[6] = n[6] * r, t[7] = 0, t[8] = n[8] * a, t[9] = n[9] * a, t[10] = n[10] * a, t[11] = 0, t[12] = 0, t[13] = 0, t[14] = 0, t[15] = 1, this;
    }
    makeRotationFromEuler(e) {
      let t = this.elements, n = e.x, s = e.y, r = e.z, a = Math.cos(n), o = Math.sin(n), c = Math.cos(s), l = Math.sin(s), h = Math.cos(r), u = Math.sin(r);
      if (e.order === "XYZ") {
        let d = a * h, f = a * u, g = o * h, _ = o * u;
        t[0] = c * h, t[4] = -c * u, t[8] = l, t[1] = f + g * l, t[5] = d - _ * l, t[9] = -o * c, t[2] = _ - d * l, t[6] = g + f * l, t[10] = a * c;
      } else if (e.order === "YXZ") {
        let d = c * h, f = c * u, g = l * h, _ = l * u;
        t[0] = d + _ * o, t[4] = g * o - f, t[8] = a * l, t[1] = a * u, t[5] = a * h, t[9] = -o, t[2] = f * o - g, t[6] = _ + d * o, t[10] = a * c;
      } else if (e.order === "ZXY") {
        let d = c * h, f = c * u, g = l * h, _ = l * u;
        t[0] = d - _ * o, t[4] = -a * u, t[8] = g + f * o, t[1] = f + g * o, t[5] = a * h, t[9] = _ - d * o, t[2] = -a * l, t[6] = o, t[10] = a * c;
      } else if (e.order === "ZYX") {
        let d = a * h, f = a * u, g = o * h, _ = o * u;
        t[0] = c * h, t[4] = g * l - f, t[8] = d * l + _, t[1] = c * u, t[5] = _ * l + d, t[9] = f * l - g, t[2] = -l, t[6] = o * c, t[10] = a * c;
      } else if (e.order === "YZX") {
        let d = a * c, f = a * l, g = o * c, _ = o * l;
        t[0] = c * h, t[4] = _ - d * u, t[8] = g * u + f, t[1] = u, t[5] = a * h, t[9] = -o * h, t[2] = -l * h, t[6] = f * u + g, t[10] = d - _ * u;
      } else if (e.order === "XZY") {
        let d = a * c, f = a * l, g = o * c, _ = o * l;
        t[0] = c * h, t[4] = -u, t[8] = l * h, t[1] = d * u + _, t[5] = a * h, t[9] = f * u - g, t[2] = g * u - f, t[6] = o * h, t[10] = _ * u + d;
      }
      return t[3] = 0, t[7] = 0, t[11] = 0, t[12] = 0, t[13] = 0, t[14] = 0, t[15] = 1, this;
    }
    makeRotationFromQuaternion(e) {
      return this.compose(kd, e, zd);
    }
    lookAt(e, t, n) {
      let s = this.elements;
      return nn.subVectors(e, t), nn.lengthSq() === 0 && (nn.z = 1), nn.normalize(), mi.crossVectors(n, nn), mi.lengthSq() === 0 && (Math.abs(n.z) === 1 ? nn.x += 1e-4 : nn.z += 1e-4, nn.normalize(), mi.crossVectors(n, nn)), mi.normalize(), ea.crossVectors(nn, mi), s[0] = mi.x, s[4] = ea.x, s[8] = nn.x, s[1] = mi.y, s[5] = ea.y, s[9] = nn.y, s[2] = mi.z, s[6] = ea.z, s[10] = nn.z, this;
    }
    multiply(e) {
      return this.multiplyMatrices(this, e);
    }
    premultiply(e) {
      return this.multiplyMatrices(e, this);
    }
    multiplyMatrices(e, t) {
      let n = e.elements, s = t.elements, r = this.elements, a = n[0], o = n[4], c = n[8], l = n[12], h = n[1], u = n[5], d = n[9], f = n[13], g = n[2], _ = n[6], m = n[10], p = n[14], T = n[3], v = n[7], S = n[11], C = n[15], R = s[0], w = s[4], E = s[8], x = s[12], M = s[1], P = s[5], N = s[9], O = s[13], V = s[2], X = s[6], G = s[10], ie = s[14], H = s[3], se = s[7], ue = s[11], ge = s[15];
      return r[0] = a * R + o * M + c * V + l * H, r[4] = a * w + o * P + c * X + l * se, r[8] = a * E + o * N + c * G + l * ue, r[12] = a * x + o * O + c * ie + l * ge, r[1] = h * R + u * M + d * V + f * H, r[5] = h * w + u * P + d * X + f * se, r[9] = h * E + u * N + d * G + f * ue, r[13] = h * x + u * O + d * ie + f * ge, r[2] = g * R + _ * M + m * V + p * H, r[6] = g * w + _ * P + m * X + p * se,
      r[10] = g * E + _ * N + m * G + p * ue, r[14] = g * x + _ * O + m * ie + p * ge, r[3] = T * R + v * M + S * V + C * H, r[7] = T * w + v * P + S * X + C * se, r[11] = T * E + v * N + S * G + C * ue, r[15] = T * x + v * O + S * ie + C * ge, this;
    }
    multiplyScalar(e) {
      let t = this.elements;
      return t[0] *= e, t[4] *= e, t[8] *= e, t[12] *= e, t[1] *= e, t[5] *= e, t[9] *= e, t[13] *= e, t[2] *= e, t[6] *= e, t[10] *= e, t[14] *= e, t[3] *= e, t[7] *= e, t[11] *= e, t[15] *= e, this;
    }
    determinant() {
      let e = this.elements, t = e[0], n = e[4], s = e[8], r = e[12], a = e[1], o = e[5], c = e[9], l = e[13], h = e[2], u = e[6], d = e[10], f = e[14], g = e[3], _ = e[7], m = e[11], p = e[15];
      return g * (+r * c * u - s * l * u - r * o * d + n * l * d + s * o * f - n * c * f) + _ * (+t * c * f - t * l * d + r * a * d - s * a * f + s * l * h - r * c * h) + m * (+t * l * u - t * o * f - r * a * u + n * a * f + r * o * h - n * l * h) + p * (-s * o * h - t * c * u + t * o * d + s * a * u - n * a * d + n * c * h);
    }
    transpose() {
      let e = this.elements, t;
      return t = e[1], e[1] = e[4], e[4] = t, t = e[2], e[2] = e[8], e[8] = t, t = e[6], e[6] = e[9], e[9] = t, t = e[3], e[3] = e[12], e[12] = t, t = e[7], e[7] = e[13], e[13] = t, t = e[11], e[11] = e[14], e[14] = t, this;
    }
    setPosition(e, t, n) {
      let s = this.elements;
      return e.isVector3 ? (s[12] = e.x, s[13] = e.y, s[14] = e.z) : (s[12] = e, s[13] = t, s[14] = n), this;
    }
    invert() {
      let e = this.elements, t = e[0], n = e[1], s = e[2], r = e[3], a = e[4], o = e[5], c = e[6], l = e[7], h = e[8], u = e[9], d = e[10], f = e[11], g = e[12], _ = e[13], m = e[14], p = e[15], T = u * m * l - _ * d * l + _ * c * f - o * m * f - u * c * p + o * d * p, v = g * d * l - h * m * l - g * c * f + a * m * f + h * c * p - a * d * p, S = h * _ * l - g * u * l + g * o * f - a * _ * f - h *
      o * p + a * u * p, C = g * u * c - h * _ * c - g * o * d + a * _ * d + h * o * m - a * u * m, R = t * T + n * v + s * S + r * C;
      if (R === 0) return this.set(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      let w = 1 / R;
      return e[0] = T * w, e[1] = (_ * d * r - u * m * r - _ * s * f + n * m * f + u * s * p - n * d * p) * w, e[2] = (o * m * r - _ * c * r + _ * s * l - n * m * l - o * s * p + n * c * p) * w, e[3] = (u * c * r - o * d * r - u * s * l + n * d * l + o * s * f - n * c * f) * w, e[4] = v * w, e[5] = (h * m * r - g * d * r + g * s * f - t * m * f - h * s * p + t * d * p) * w, e[6] = (g * c * r - a *
      m * r - g * s * l + t * m * l + a * s * p - t * c * p) * w, e[7] = (a * d * r - h * c * r + h * s * l - t * d * l - a * s * f + t * c * f) * w, e[8] = S * w, e[9] = (g * u * r - h * _ * r - g * n * f + t * _ * f + h * n * p - t * u * p) * w, e[10] = (a * _ * r - g * o * r + g * n * l - t * _ * l - a * n * p + t * o * p) * w, e[11] = (h * o * r - a * u * r - h * n * l + t * u * l + a * n * f -
      t * o * f) * w, e[12] = C * w, e[13] = (h * _ * s - g * u * s + g * n * d - t * _ * d - h * n * m + t * u * m) * w, e[14] = (g * o * s - a * _ * s - g * n * c + t * _ * c + a * n * m - t * o * m) * w, e[15] = (a * u * s - h * o * s + h * n * c - t * u * c - a * n * d + t * o * d) * w, this;
    }
    scale(e) {
      let t = this.elements, n = e.x, s = e.y, r = e.z;
      return t[0] *= n, t[4] *= s, t[8] *= r, t[1] *= n, t[5] *= s, t[9] *= r, t[2] *= n, t[6] *= s, t[10] *= r, t[3] *= n, t[7] *= s, t[11] *= r, this;
    }
    getMaxScaleOnAxis() {
      let e = this.elements, t = e[0] * e[0] + e[1] * e[1] + e[2] * e[2], n = e[4] * e[4] + e[5] * e[5] + e[6] * e[6], s = e[8] * e[8] + e[9] * e[9] + e[10] * e[10];
      return Math.sqrt(Math.max(t, n, s));
    }
    makeTranslation(e, t, n) {
      return e.isVector3 ? this.set(1, 0, 0, e.x, 0, 1, 0, e.y, 0, 0, 1, e.z, 0, 0, 0, 1) : this.set(1, 0, 0, e, 0, 1, 0, t, 0, 0, 1, n, 0, 0, 0, 1), this;
    }
    makeRotationX(e) {
      let t = Math.cos(e), n = Math.sin(e);
      return this.set(1, 0, 0, 0, 0, t, -n, 0, 0, n, t, 0, 0, 0, 0, 1), this;
    }
    makeRotationY(e) {
      let t = Math.cos(e), n = Math.sin(e);
      return this.set(t, 0, n, 0, 0, 1, 0, 0, -n, 0, t, 0, 0, 0, 0, 1), this;
    }
    makeRotationZ(e) {
      let t = Math.cos(e), n = Math.sin(e);
      return this.set(t, -n, 0, 0, n, t, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1), this;
    }
    makeRotationAxis(e, t) {
      let n = Math.cos(t), s = Math.sin(t), r = 1 - n, a = e.x, o = e.y, c = e.z, l = r * a, h = r * o;
      return this.set(l * a + n, l * o - s * c, l * c + s * o, 0, l * o + s * c, h * o + n, h * c - s * a, 0, l * c - s * o, h * c + s * a, r * c * c + n, 0, 0, 0, 0, 1), this;
    }
    makeScale(e, t, n) {
      return this.set(e, 0, 0, 0, 0, t, 0, 0, 0, 0, n, 0, 0, 0, 0, 1), this;
    }
    makeShear(e, t, n, s, r, a) {
      return this.set(1, n, r, 0, e, 1, a, 0, t, s, 1, 0, 0, 0, 0, 1), this;
    }
    compose(e, t, n) {
      let s = this.elements, r = t._x, a = t._y, o = t._z, c = t._w, l = r + r, h = a + a, u = o + o, d = r * l, f = r * h, g = r * u, _ = a * h, m = a * u, p = o * u, T = c * l, v = c * h, S = c * u, C = n.x, R = n.y, w = n.z;
      return s[0] = (1 - (_ + p)) * C, s[1] = (f + S) * C, s[2] = (g - v) * C, s[3] = 0, s[4] = (f - S) * R, s[5] = (1 - (d + p)) * R, s[6] = (m + T) * R, s[7] = 0, s[8] = (g + v) * w, s[9] = (m - T) * w, s[10] = (1 - (d + _)) * w, s[11] = 0, s[12] = e.x, s[13] = e.y, s[14] = e.z, s[15] = 1, this;
    }
    decompose(e, t, n) {
      let s = this.elements, r = as.set(s[0], s[1], s[2]).length(), a = as.set(s[4], s[5], s[6]).length(), o = as.set(s[8], s[9], s[10]).length();
      this.determinant() < 0 && (r = -r), e.x = s[12], e.y = s[13], e.z = s[14], yn.copy(this);
      let l = 1 / r, h = 1 / a, u = 1 / o;
      return yn.elements[0] *= l, yn.elements[1] *= l, yn.elements[2] *= l, yn.elements[4] *= h, yn.elements[5] *= h, yn.elements[6] *= h, yn.elements[8] *= u, yn.elements[9] *= u, yn.elements[10] *= u, t.setFromRotationMatrix(yn), n.x = r, n.y = a, n.z = o, this;
    }
    makePerspective(e, t, n, s, r, a, o = bn, c = false) {
      let l = this.elements, h = 2 * r / (t - e), u = 2 * r / (n - s), d = (t + e) / (t - e), f = (n + s) / (n - s), g, _;
      if (c) g = r / (a - r), _ = a * r / (a - r);
      else if (o === bn) g = -(a + r) / (a - r), _ = -2 * a * r / (a - r);
      else if (o === nr) g = -a / (a - r), _ = -a * r / (a - r);
      else throw new Error("THREE.Matrix4.makePerspective(): Invalid coordinate system: " + o);
      return l[0] = h, l[4] = 0, l[8] = d, l[12] = 0, l[1] = 0, l[5] = u, l[9] = f, l[13] = 0, l[2] = 0, l[6] = 0, l[10] = g, l[14] = _, l[3] = 0, l[7] = 0, l[11] = -1, l[15] = 0, this;
    }
    makeOrthographic(e, t, n, s, r, a, o = bn, c = false) {
      let l = this.elements, h = 2 / (t - e), u = 2 / (n - s), d = -(t + e) / (t - e), f = -(n + s) / (n - s), g, _;
      if (c) g = 1 / (a - r), _ = a / (a - r);
      else if (o === bn) g = -2 / (a - r), _ = -(a + r) / (a - r);
      else if (o === nr) g = -1 / (a - r), _ = -r / (a - r);
      else throw new Error("THREE.Matrix4.makeOrthographic(): Invalid coordinate system: " + o);
      return l[0] = h, l[4] = 0, l[8] = 0, l[12] = d, l[1] = 0, l[5] = u, l[9] = 0, l[13] = f, l[2] = 0, l[6] = 0, l[10] = g, l[14] = _, l[3] = 0, l[7] = 0, l[11] = 0, l[15] = 1, this;
    }
    equals(e) {
      let t = this.elements, n = e.elements;
      for (let s = 0; s < 16; s++) if (t[s] !== n[s]) return false;
      return true;
    }
    fromArray(e, t = 0) {
      for (let n = 0; n < 16; n++) this.elements[n] = e[n + t];
      return this;
    }
    toArray(e = [], t = 0) {
      let n = this.elements;
      return e[t] = n[0], e[t + 1] = n[1], e[t + 2] = n[2], e[t + 3] = n[3], e[t + 4] = n[4], e[t + 5] = n[5], e[t + 6] = n[6], e[t + 7] = n[7], e[t + 8] = n[8], e[t + 9] = n[9], e[t + 10] = n[10], e[t + 11] = n[11], e[t + 12] = n[12], e[t + 13] = n[13], e[t + 14] = n[14], e[t + 15] = n[15], e;
    }
  }, as = new F(), yn = new st(), kd = new F(0, 0, 0), zd = new F(1, 1, 1), mi = new F(), ea = new F(), nn = new F(), mh = new st(), gh = new rn(), an = class i {
    constructor(e = 0, t = 0, n = 0, s = i.DEFAULT_ORDER) {
      this.isEuler = true, this._x = e, this._y = t, this._z = n, this._order = s;
    }
    get x() {
      return this._x;
    }
    set x(e) {
      this._x = e, this._onChangeCallback();
    }
    get y() {
      return this._y;
    }
    set y(e) {
      this._y = e, this._onChangeCallback();
    }
    get z() {
      return this._z;
    }
    set z(e) {
      this._z = e, this._onChangeCallback();
    }
    get order() {
      return this._order;
    }
    set order(e) {
      this._order = e, this._onChangeCallback();
    }
    set(e, t, n, s = this._order) {
      return this._x = e, this._y = t, this._z = n, this._order = s, this._onChangeCallback(), this;
    }
    clone() {
      return new this.constructor(this._x, this._y, this._z, this._order);
    }
    copy(e) {
      return this._x = e._x, this._y = e._y, this._z = e._z, this._order = e._order, this._onChangeCallback(), this;
    }
    setFromRotationMatrix(e, t = this._order, n = true) {
      let s = e.elements, r = s[0], a = s[4], o = s[8], c = s[1], l = s[5], h = s[9], u = s[2], d = s[6], f = s[10];
      switch (t) {
        case "XYZ":
          this._y = Math.asin(We(o, -1, 1)), Math.abs(o) < 0.9999999 ? (this._x = Math.atan2(-h, f), this._z = Math.atan2(-a, r)) : (this._x = Math.atan2(d, l), this._z = 0);
          break;
        case "YXZ":
          this._x = Math.asin(-We(h, -1, 1)), Math.abs(h) < 0.9999999 ? (this._y = Math.atan2(o, f), this._z = Math.atan2(c, l)) : (this._y = Math.atan2(-u, r), this._z = 0);
          break;
        case "ZXY":
          this._x = Math.asin(We(d, -1, 1)), Math.abs(d) < 0.9999999 ? (this._y = Math.atan2(-u, f), this._z = Math.atan2(-a, l)) : (this._y = 0, this._z = Math.atan2(c, r));
          break;
        case "ZYX":
          this._y = Math.asin(-We(u, -1, 1)), Math.abs(u) < 0.9999999 ? (this._x = Math.atan2(d, f), this._z = Math.atan2(c, r)) : (this._x = 0, this._z = Math.atan2(-a, l));
          break;
        case "YZX":
          this._z = Math.asin(We(c, -1, 1)), Math.abs(c) < 0.9999999 ? (this._x = Math.atan2(-h, l), this._y = Math.atan2(-u, r)) : (this._x = 0, this._y = Math.atan2(o, f));
          break;
        case "XZY":
          this._z = Math.asin(-We(a, -1, 1)), Math.abs(a) < 0.9999999 ? (this._x = Math.atan2(d, l), this._y = Math.atan2(o, r)) : (this._x = Math.atan2(-h, f), this._y = 0);
          break;
        default:
          console.warn("THREE.Euler: .setFromRotationMatrix() encountered an unknown order: " + t);
      }
      return this._order = t, n === true && this._onChangeCallback(), this;
    }
    setFromQuaternion(e, t, n) {
      return mh.makeRotationFromQuaternion(e), this.setFromRotationMatrix(mh, t, n);
    }
    setFromVector3(e, t = this._order) {
      return this.set(e.x, e.y, e.z, t);
    }
    reorder(e) {
      return gh.setFromEuler(this), this.setFromQuaternion(gh, e);
    }
    equals(e) {
      return e._x === this._x && e._y === this._y && e._z === this._z && e._order === this._order;
    }
    fromArray(e) {
      return this._x = e[0], this._y = e[1], this._z = e[2], e[3] !== void 0 && (this._order = e[3]), this._onChangeCallback(), this;
    }
    toArray(e = [], t = 0) {
      return e[t] = this._x, e[t + 1] = this._y, e[t + 2] = this._z, e[t + 3] = this._order, e;
    }
    _onChange(e) {
      return this._onChangeCallback = e, this;
    }
    _onChangeCallback() {
    }
    *[Symbol.iterator]() {
      yield this._x, yield this._y, yield this._z, yield this._order;
    }
  };
  an.DEFAULT_ORDER = "XYZ";
  var ar = class {
    constructor() {
      this.mask = 1;
    }
    set(e) {
      this.mask = (1 << e | 0) >>> 0;
    }
    enable(e) {
      this.mask |= 1 << e | 0;
    }
    enableAll() {
      this.mask = -1;
    }
    toggle(e) {
      this.mask ^= 1 << e | 0;
    }
    disable(e) {
      this.mask &= ~(1 << e | 0);
    }
    disableAll() {
      this.mask = 0;
    }
    test(e) {
      return (this.mask & e.mask) !== 0;
    }
    isEnabled(e) {
      return (this.mask & (1 << e | 0)) !== 0;
    }
  }, Vd = 0, _h = new F(), os = new rn(), Zn = new st(), ta = new F(), Js = new F(), Hd = new F(), Gd = new rn(), vh = new F(1, 0, 0), yh = new F(0, 1, 0), xh = new F(0, 0, 1), bh = { type: "added" }, Wd = { type: "removed" }, ls = { type: "childadded", child: null }, wl = { type: "childremoved", child: null }, It = class i extends ei {
    constructor() {
      super(), this.isObject3D = true, Object.defineProperty(this, "id", { value: Vd++ }), this.uuid = Dr(), this.name = "", this.type = "Object3D", this.parent = null, this.children = [], this.up = i.DEFAULT_UP.clone();
      let e = new F(), t = new an(), n = new rn(), s = new F(1, 1, 1);
      function r() {
        n.setFromEuler(t, false);
      }
      function a() {
        t.setFromQuaternion(n, void 0, false);
      }
      t._onChange(r), n._onChange(a), Object.defineProperties(this, { position: { configurable: true, enumerable: true, value: e }, rotation: { configurable: true, enumerable: true, value: t }, quaternion: { configurable: true, enumerable: true, value: n }, scale: { configurable: true, enumerable: true, value: s }, modelViewMatrix: { value: new st() }, normalMatrix: { value: new Oe() } }), this.matrix =
      new st(), this.matrixWorld = new st(), this.matrixAutoUpdate = i.DEFAULT_MATRIX_AUTO_UPDATE, this.matrixWorldAutoUpdate = i.DEFAULT_MATRIX_WORLD_AUTO_UPDATE, this.matrixWorldNeedsUpdate = false, this.layers = new ar(), this.visible = true, this.castShadow = false, this.receiveShadow = false, this.frustumCulled = true, this.renderOrder = 0, this.animations = [], this.customDepthMaterial = void 0,
      this.customDistanceMaterial = void 0, this.userData = {};
    }
    onBeforeShadow() {
    }
    onAfterShadow() {
    }
    onBeforeRender() {
    }
    onAfterRender() {
    }
    applyMatrix4(e) {
      this.matrixAutoUpdate && this.updateMatrix(), this.matrix.premultiply(e), this.matrix.decompose(this.position, this.quaternion, this.scale);
    }
    applyQuaternion(e) {
      return this.quaternion.premultiply(e), this;
    }
    setRotationFromAxisAngle(e, t) {
      this.quaternion.setFromAxisAngle(e, t);
    }
    setRotationFromEuler(e) {
      this.quaternion.setFromEuler(e, true);
    }
    setRotationFromMatrix(e) {
      this.quaternion.setFromRotationMatrix(e);
    }
    setRotationFromQuaternion(e) {
      this.quaternion.copy(e);
    }
    rotateOnAxis(e, t) {
      return os.setFromAxisAngle(e, t), this.quaternion.multiply(os), this;
    }
    rotateOnWorldAxis(e, t) {
      return os.setFromAxisAngle(e, t), this.quaternion.premultiply(os), this;
    }
    rotateX(e) {
      return this.rotateOnAxis(vh, e);
    }
    rotateY(e) {
      return this.rotateOnAxis(yh, e);
    }
    rotateZ(e) {
      return this.rotateOnAxis(xh, e);
    }
    translateOnAxis(e, t) {
      return _h.copy(e).applyQuaternion(this.quaternion), this.position.add(_h.multiplyScalar(t)), this;
    }
    translateX(e) {
      return this.translateOnAxis(vh, e);
    }
    translateY(e) {
      return this.translateOnAxis(yh, e);
    }
    translateZ(e) {
      return this.translateOnAxis(xh, e);
    }
    localToWorld(e) {
      return this.updateWorldMatrix(true, false), e.applyMatrix4(this.matrixWorld);
    }
    worldToLocal(e) {
      return this.updateWorldMatrix(true, false), e.applyMatrix4(Zn.copy(this.matrixWorld).invert());
    }
    lookAt(e, t, n) {
      e.isVector3 ? ta.copy(e) : ta.set(e, t, n);
      let s = this.parent;
      this.updateWorldMatrix(true, false), Js.setFromMatrixPosition(this.matrixWorld), this.isCamera || this.isLight ? Zn.lookAt(Js, ta, this.up) : Zn.lookAt(ta, Js, this.up), this.quaternion.setFromRotationMatrix(Zn), s && (Zn.extractRotation(s.matrixWorld), os.setFromRotationMatrix(Zn), this.quaternion.premultiply(os.invert()));
    }
    add(e) {
      if (arguments.length > 1) {
        for (let t = 0; t < arguments.length; t++) this.add(arguments[t]);
        return this;
      }
      return e === this ? (console.error("THREE.Object3D.add: object can't be added as a child of itself.", e), this) : (e && e.isObject3D ? (e.removeFromParent(), e.parent = this, this.children.push(e), e.dispatchEvent(bh), ls.child = e, this.dispatchEvent(ls), ls.child = null) : console.error("THREE.Object3D.add: object not an instance of THREE.Object3D.", e), this);
    }
    remove(e) {
      if (arguments.length > 1) {
        for (let n = 0; n < arguments.length; n++) this.remove(arguments[n]);
        return this;
      }
      let t = this.children.indexOf(e);
      return t !== -1 && (e.parent = null, this.children.splice(t, 1), e.dispatchEvent(Wd), wl.child = e, this.dispatchEvent(wl), wl.child = null), this;
    }
    removeFromParent() {
      let e = this.parent;
      return e !== null && e.remove(this), this;
    }
    clear() {
      return this.remove(...this.children);
    }
    attach(e) {
      return this.updateWorldMatrix(true, false), Zn.copy(this.matrixWorld).invert(), e.parent !== null && (e.parent.updateWorldMatrix(true, false), Zn.multiply(e.parent.matrixWorld)), e.applyMatrix4(Zn), e.removeFromParent(), e.parent = this, this.children.push(e), e.updateWorldMatrix(false, true), e.dispatchEvent(bh), ls.child = e, this.dispatchEvent(ls), ls.child = null, this;
    }
    getObjectById(e) {
      return this.getObjectByProperty("id", e);
    }
    getObjectByName(e) {
      return this.getObjectByProperty("name", e);
    }
    getObjectByProperty(e, t) {
      if (this[e] === t) return this;
      for (let n = 0, s = this.children.length; n < s; n++) {
        let a = this.children[n].getObjectByProperty(e, t);
        if (a !== void 0) return a;
      }
    }
    getObjectsByProperty(e, t, n = []) {
      this[e] === t && n.push(this);
      let s = this.children;
      for (let r = 0, a = s.length; r < a; r++) s[r].getObjectsByProperty(e, t, n);
      return n;
    }
    getWorldPosition(e) {
      return this.updateWorldMatrix(true, false), e.setFromMatrixPosition(this.matrixWorld);
    }
    getWorldQuaternion(e) {
      return this.updateWorldMatrix(true, false), this.matrixWorld.decompose(Js, e, Hd), e;
    }
    getWorldScale(e) {
      return this.updateWorldMatrix(true, false), this.matrixWorld.decompose(Js, Gd, e), e;
    }
    getWorldDirection(e) {
      this.updateWorldMatrix(true, false);
      let t = this.matrixWorld.elements;
      return e.set(t[8], t[9], t[10]).normalize();
    }
    raycast() {
    }
    traverse(e) {
      e(this);
      let t = this.children;
      for (let n = 0, s = t.length; n < s; n++) t[n].traverse(e);
    }
    traverseVisible(e) {
      if (this.visible === false) return;
      e(this);
      let t = this.children;
      for (let n = 0, s = t.length; n < s; n++) t[n].traverseVisible(e);
    }
    traverseAncestors(e) {
      let t = this.parent;
      t !== null && (e(t), t.traverseAncestors(e));
    }
    updateMatrix() {
      this.matrix.compose(this.position, this.quaternion, this.scale), this.matrixWorldNeedsUpdate = true;
    }
    updateMatrixWorld(e) {
      this.matrixAutoUpdate && this.updateMatrix(), (this.matrixWorldNeedsUpdate || e) && (this.matrixWorldAutoUpdate === true && (this.parent === null ? this.matrixWorld.copy(this.matrix) : this.matrixWorld.multiplyMatrices(this.parent.matrixWorld, this.matrix)), this.matrixWorldNeedsUpdate = false, e = true);
      let t = this.children;
      for (let n = 0, s = t.length; n < s; n++) t[n].updateMatrixWorld(e);
    }
    updateWorldMatrix(e, t) {
      let n = this.parent;
      if (e === true && n !== null && n.updateWorldMatrix(true, false), this.matrixAutoUpdate && this.updateMatrix(), this.matrixWorldAutoUpdate === true && (this.parent === null ? this.matrixWorld.copy(this.matrix) : this.matrixWorld.multiplyMatrices(this.parent.matrixWorld, this.matrix)), t === true) {
        let s = this.children;
        for (let r = 0, a = s.length; r < a; r++) s[r].updateWorldMatrix(false, true);
      }
    }
    toJSON(e) {
      let t = e === void 0 || typeof e == "string", n = {};
      t && (e = { geometries: {}, materials: {}, textures: {}, images: {}, shapes: {}, skeletons: {}, animations: {}, nodes: {} }, n.metadata = { version: 4.7, type: "Object", generator: "Object3D.toJSON" });
      let s = {};
      s.uuid = this.uuid, s.type = this.type, this.name !== "" && (s.name = this.name), this.castShadow === true && (s.castShadow = true), this.receiveShadow === true && (s.receiveShadow = true), this.visible === false && (s.visible = false), this.frustumCulled === false && (s.frustumCulled = false), this.renderOrder !== 0 && (s.renderOrder = this.renderOrder), Object.keys(this.userData).length > 0 &&
      (s.userData = this.userData), s.layers = this.layers.mask, s.matrix = this.matrix.toArray(), s.up = this.up.toArray(), this.matrixAutoUpdate === false && (s.matrixAutoUpdate = false), this.isInstancedMesh && (s.type = "InstancedMesh", s.count = this.count, s.instanceMatrix = this.instanceMatrix.toJSON(), this.instanceColor !== null && (s.instanceColor = this.instanceColor.toJSON())), this.isBatchedMesh &&
      (s.type = "BatchedMesh", s.perObjectFrustumCulled = this.perObjectFrustumCulled, s.sortObjects = this.sortObjects, s.drawRanges = this._drawRanges, s.reservedRanges = this._reservedRanges, s.geometryInfo = this._geometryInfo.map((o) => ({ ...o, boundingBox: o.boundingBox ? o.boundingBox.toJSON() : void 0, boundingSphere: o.boundingSphere ? o.boundingSphere.toJSON() : void 0 })), s.instanceInfo =
      this._instanceInfo.map((o) => ({ ...o })), s.availableInstanceIds = this._availableInstanceIds.slice(), s.availableGeometryIds = this._availableGeometryIds.slice(), s.nextIndexStart = this._nextIndexStart, s.nextVertexStart = this._nextVertexStart, s.geometryCount = this._geometryCount, s.maxInstanceCount = this._maxInstanceCount, s.maxVertexCount = this._maxVertexCount, s.maxIndexCount = this.
      _maxIndexCount, s.geometryInitialized = this._geometryInitialized, s.matricesTexture = this._matricesTexture.toJSON(e), s.indirectTexture = this._indirectTexture.toJSON(e), this._colorsTexture !== null && (s.colorsTexture = this._colorsTexture.toJSON(e)), this.boundingSphere !== null && (s.boundingSphere = this.boundingSphere.toJSON()), this.boundingBox !== null && (s.boundingBox = this.boundingBox.
      toJSON()));
      function r(o, c) {
        return o[c.uuid] === void 0 && (o[c.uuid] = c.toJSON(e)), c.uuid;
      }
      if (this.isScene) this.background && (this.background.isColor ? s.background = this.background.toJSON() : this.background.isTexture && (s.background = this.background.toJSON(e).uuid)), this.environment && this.environment.isTexture && this.environment.isRenderTargetTexture !== true && (s.environment = this.environment.toJSON(e).uuid);
      else if (this.isMesh || this.isLine || this.isPoints) {
        s.geometry = r(e.geometries, this.geometry);
        let o = this.geometry.parameters;
        if (o !== void 0 && o.shapes !== void 0) {
          let c = o.shapes;
          if (Array.isArray(c)) for (let l = 0, h = c.length; l < h; l++) {
            let u = c[l];
            r(e.shapes, u);
          }
          else r(e.shapes, c);
        }
      }
      if (this.isSkinnedMesh && (s.bindMode = this.bindMode, s.bindMatrix = this.bindMatrix.toArray(), this.skeleton !== void 0 && (r(e.skeletons, this.skeleton), s.skeleton = this.skeleton.uuid)), this.material !== void 0) if (Array.isArray(this.material)) {
        let o = [];
        for (let c = 0, l = this.material.length; c < l; c++) o.push(r(e.materials, this.material[c]));
        s.material = o;
      } else s.material = r(e.materials, this.material);
      if (this.children.length > 0) {
        s.children = [];
        for (let o = 0; o < this.children.length; o++) s.children.push(this.children[o].toJSON(e).object);
      }
      if (this.animations.length > 0) {
        s.animations = [];
        for (let o = 0; o < this.animations.length; o++) {
          let c = this.animations[o];
          s.animations.push(r(e.animations, c));
        }
      }
      if (t) {
        let o = a(e.geometries), c = a(e.materials), l = a(e.textures), h = a(e.images), u = a(e.shapes), d = a(e.skeletons), f = a(e.animations), g = a(e.nodes);
        o.length > 0 && (n.geometries = o), c.length > 0 && (n.materials = c), l.length > 0 && (n.textures = l), h.length > 0 && (n.images = h), u.length > 0 && (n.shapes = u), d.length > 0 && (n.skeletons = d), f.length > 0 && (n.animations = f), g.length > 0 && (n.nodes = g);
      }
      return n.object = s, n;
      function a(o) {
        let c = [];
        for (let l in o) {
          let h = o[l];
          delete h.metadata, c.push(h);
        }
        return c;
      }
    }
    clone(e) {
      return new this.constructor().copy(this, e);
    }
    copy(e, t = true) {
      if (this.name = e.name, this.up.copy(e.up), this.position.copy(e.position), this.rotation.order = e.rotation.order, this.quaternion.copy(e.quaternion), this.scale.copy(e.scale), this.matrix.copy(e.matrix), this.matrixWorld.copy(e.matrixWorld), this.matrixAutoUpdate = e.matrixAutoUpdate, this.matrixWorldAutoUpdate = e.matrixWorldAutoUpdate, this.matrixWorldNeedsUpdate = e.matrixWorldNeedsUpdate,
      this.layers.mask = e.layers.mask, this.visible = e.visible, this.castShadow = e.castShadow, this.receiveShadow = e.receiveShadow, this.frustumCulled = e.frustumCulled, this.renderOrder = e.renderOrder, this.animations = e.animations.slice(), this.userData = JSON.parse(JSON.stringify(e.userData)), t === true) for (let n = 0; n < e.children.length; n++) {
        let s = e.children[n];
        this.add(s.clone());
      }
      return this;
    }
  };
  It.DEFAULT_UP = new F(0, 1, 0);
  It.DEFAULT_MATRIX_AUTO_UPDATE = true;
  It.DEFAULT_MATRIX_WORLD_AUTO_UPDATE = true;
  var xn = new F(), Jn = new F(), Tl = new F(), Kn = new F(), cs = new F(), hs = new F(), Mh = new F(), El = new F(), Al = new F(), Rl = new F(), Cl = new _t(), Il = new _t(), Pl = new _t(), vi = class i {
    constructor(e = new F(), t = new F(), n = new F()) {
      this.a = e, this.b = t, this.c = n;
    }
    static getNormal(e, t, n, s) {
      s.subVectors(n, t), xn.subVectors(e, t), s.cross(xn);
      let r = s.lengthSq();
      return r > 0 ? s.multiplyScalar(1 / Math.sqrt(r)) : s.set(0, 0, 0);
    }
    static getBarycoord(e, t, n, s, r) {
      xn.subVectors(s, t), Jn.subVectors(n, t), Tl.subVectors(e, t);
      let a = xn.dot(xn), o = xn.dot(Jn), c = xn.dot(Tl), l = Jn.dot(Jn), h = Jn.dot(Tl), u = a * l - o * o;
      if (u === 0) return r.set(0, 0, 0), null;
      let d = 1 / u, f = (l * c - o * h) * d, g = (a * h - o * c) * d;
      return r.set(1 - f - g, g, f);
    }
    static containsPoint(e, t, n, s) {
      return this.getBarycoord(e, t, n, s, Kn) === null ? false : Kn.x >= 0 && Kn.y >= 0 && Kn.x + Kn.y <= 1;
    }
    static getInterpolation(e, t, n, s, r, a, o, c) {
      return this.getBarycoord(e, t, n, s, Kn) === null ? (c.x = 0, c.y = 0, "z" in c && (c.z = 0), "w" in c && (c.w = 0), null) : (c.setScalar(0), c.addScaledVector(r, Kn.x), c.addScaledVector(a, Kn.y), c.addScaledVector(o, Kn.z), c);
    }
    static getInterpolatedAttribute(e, t, n, s, r, a) {
      return Cl.setScalar(0), Il.setScalar(0), Pl.setScalar(0), Cl.fromBufferAttribute(e, t), Il.fromBufferAttribute(e, n), Pl.fromBufferAttribute(e, s), a.setScalar(0), a.addScaledVector(Cl, r.x), a.addScaledVector(Il, r.y), a.addScaledVector(Pl, r.z), a;
    }
    static isFrontFacing(e, t, n, s) {
      return xn.subVectors(n, t), Jn.subVectors(e, t), xn.cross(Jn).dot(s) < 0;
    }
    set(e, t, n) {
      return this.a.copy(e), this.b.copy(t), this.c.copy(n), this;
    }
    setFromPointsAndIndices(e, t, n, s) {
      return this.a.copy(e[t]), this.b.copy(e[n]), this.c.copy(e[s]), this;
    }
    setFromAttributeAndIndices(e, t, n, s) {
      return this.a.fromBufferAttribute(e, t), this.b.fromBufferAttribute(e, n), this.c.fromBufferAttribute(e, s), this;
    }
    clone() {
      return new this.constructor().copy(this);
    }
    copy(e) {
      return this.a.copy(e.a), this.b.copy(e.b), this.c.copy(e.c), this;
    }
    getArea() {
      return xn.subVectors(this.c, this.b), Jn.subVectors(this.a, this.b), xn.cross(Jn).length() * 0.5;
    }
    getMidpoint(e) {
      return e.addVectors(this.a, this.b).add(this.c).multiplyScalar(1 / 3);
    }
    getNormal(e) {
      return i.getNormal(this.a, this.b, this.c, e);
    }
    getPlane(e) {
      return e.setFromCoplanarPoints(this.a, this.b, this.c);
    }
    getBarycoord(e, t) {
      return i.getBarycoord(e, this.a, this.b, this.c, t);
    }
    getInterpolation(e, t, n, s, r) {
      return i.getInterpolation(e, this.a, this.b, this.c, t, n, s, r);
    }
    containsPoint(e) {
      return i.containsPoint(e, this.a, this.b, this.c);
    }
    isFrontFacing(e) {
      return i.isFrontFacing(this.a, this.b, this.c, e);
    }
    intersectsBox(e) {
      return e.intersectsTriangle(this);
    }
    closestPointToPoint(e, t) {
      let n = this.a, s = this.b, r = this.c, a, o;
      cs.subVectors(s, n), hs.subVectors(r, n), El.subVectors(e, n);
      let c = cs.dot(El), l = hs.dot(El);
      if (c <= 0 && l <= 0) return t.copy(n);
      Al.subVectors(e, s);
      let h = cs.dot(Al), u = hs.dot(Al);
      if (h >= 0 && u <= h) return t.copy(s);
      let d = c * u - h * l;
      if (d <= 0 && c >= 0 && h <= 0) return a = c / (c - h), t.copy(n).addScaledVector(cs, a);
      Rl.subVectors(e, r);
      let f = cs.dot(Rl), g = hs.dot(Rl);
      if (g >= 0 && f <= g) return t.copy(r);
      let _ = f * l - c * g;
      if (_ <= 0 && l >= 0 && g <= 0) return o = l / (l - g), t.copy(n).addScaledVector(hs, o);
      let m = h * g - f * u;
      if (m <= 0 && u - h >= 0 && f - g >= 0) return Mh.subVectors(r, s), o = (u - h) / (u - h + (f - g)), t.copy(s).addScaledVector(Mh, o);
      let p = 1 / (m + _ + d);
      return a = _ * p, o = d * p, t.copy(n).addScaledVector(cs, a).addScaledVector(hs, o);
    }
    equals(e) {
      return e.a.equals(this.a) && e.b.equals(this.b) && e.c.equals(this.c);
    }
  }, Su = { aliceblue: 15792383, antiquewhite: 16444375, aqua: 65535, aquamarine: 8388564, azure: 15794175, beige: 16119260, bisque: 16770244, black: 0, blanchedalmond: 16772045, blue: 255, blueviolet: 9055202, brown: 10824234, burlywood: 14596231, cadetblue: 6266528, chartreuse: 8388352, chocolate: 13789470, coral: 16744272, cornflowerblue: 6591981, cornsilk: 16775388, crimson: 14423100, cyan: 65535,
  darkblue: 139, darkcyan: 35723, darkgoldenrod: 12092939, darkgray: 11119017, darkgreen: 25600, darkgrey: 11119017, darkkhaki: 12433259, darkmagenta: 9109643, darkolivegreen: 5597999, darkorange: 16747520, darkorchid: 10040012, darkred: 9109504, darksalmon: 15308410, darkseagreen: 9419919, darkslateblue: 4734347, darkslategray: 3100495, darkslategrey: 3100495, darkturquoise: 52945, darkviolet: 9699539,
  deeppink: 16716947, deepskyblue: 49151, dimgray: 6908265, dimgrey: 6908265, dodgerblue: 2003199, firebrick: 11674146, floralwhite: 16775920, forestgreen: 2263842, fuchsia: 16711935, gainsboro: 14474460, ghostwhite: 16316671, gold: 16766720, goldenrod: 14329120, gray: 8421504, green: 32768, greenyellow: 11403055, grey: 8421504, honeydew: 15794160, hotpink: 16738740, indianred: 13458524, indigo: 4915330,
  ivory: 16777200, khaki: 15787660, lavender: 15132410, lavenderblush: 16773365, lawngreen: 8190976, lemonchiffon: 16775885, lightblue: 11393254, lightcoral: 15761536, lightcyan: 14745599, lightgoldenrodyellow: 16448210, lightgray: 13882323, lightgreen: 9498256, lightgrey: 13882323, lightpink: 16758465, lightsalmon: 16752762, lightseagreen: 2142890, lightskyblue: 8900346, lightslategray: 7833753, lightslategrey: 7833753,
  lightsteelblue: 11584734, lightyellow: 16777184, lime: 65280, limegreen: 3329330, linen: 16445670, magenta: 16711935, maroon: 8388608, mediumaquamarine: 6737322, mediumblue: 205, mediumorchid: 12211667, mediumpurple: 9662683, mediumseagreen: 3978097, mediumslateblue: 8087790, mediumspringgreen: 64154, mediumturquoise: 4772300, mediumvioletred: 13047173, midnightblue: 1644912, mintcream: 16121850,
  mistyrose: 16770273, moccasin: 16770229, navajowhite: 16768685, navy: 128, oldlace: 16643558, olive: 8421376, olivedrab: 7048739, orange: 16753920, orangered: 16729344, orchid: 14315734, palegoldenrod: 15657130, palegreen: 10025880, paleturquoise: 11529966, palevioletred: 14381203, papayawhip: 16773077, peachpuff: 16767673, peru: 13468991, pink: 16761035, plum: 14524637, powderblue: 11591910, purple: 8388736,
  rebeccapurple: 6697881, red: 16711680, rosybrown: 12357519, royalblue: 4286945, saddlebrown: 9127187, salmon: 16416882, sandybrown: 16032864, seagreen: 3050327, seashell: 16774638, sienna: 10506797, silver: 12632256, skyblue: 8900331, slateblue: 6970061, slategray: 7372944, slategrey: 7372944, snow: 16775930, springgreen: 65407, steelblue: 4620980, tan: 13808780, teal: 32896, thistle: 14204888, tomato: 16737095,
  turquoise: 4251856, violet: 15631086, wheat: 16113331, white: 16777215, whitesmoke: 16119285, yellow: 16776960, yellowgreen: 10145074 }, gi = { h: 0, s: 0, l: 0 }, na = { h: 0, s: 0, l: 0 };
  function Ll(i, e, t) {
    return t < 0 && (t += 1), t > 1 && (t -= 1), t < 1 / 6 ? i + (e - i) * 6 * t : t < 1 / 2 ? e : t < 2 / 3 ? i + (e - i) * 6 * (2 / 3 - t) : i;
  }
  var Ce = class {
    constructor(e, t, n) {
      return this.isColor = true, this.r = 1, this.g = 1, this.b = 1, this.set(e, t, n);
    }
    set(e, t, n) {
      if (t === void 0 && n === void 0) {
        let s = e;
        s && s.isColor ? this.copy(s) : typeof s == "number" ? this.setHex(s) : typeof s == "string" && this.setStyle(s);
      } else this.setRGB(e, t, n);
      return this;
    }
    setScalar(e) {
      return this.r = e, this.g = e, this.b = e, this;
    }
    setHex(e, t = zt) {
      return e = Math.floor(e), this.r = (e >> 16 & 255) / 255, this.g = (e >> 8 & 255) / 255, this.b = (e & 255) / 255, Ye.colorSpaceToWorking(this, t), this;
    }
    setRGB(e, t, n, s = Ye.workingColorSpace) {
      return this.r = e, this.g = t, this.b = n, Ye.colorSpaceToWorking(this, s), this;
    }
    setHSL(e, t, n, s = Ye.workingColorSpace) {
      if (e = Ud(e, 1), t = We(t, 0, 1), n = We(n, 0, 1), t === 0) this.r = this.g = this.b = n;
      else {
        let r = n <= 0.5 ? n * (1 + t) : n + t - n * t, a = 2 * n - r;
        this.r = Ll(a, r, e + 1 / 3), this.g = Ll(a, r, e), this.b = Ll(a, r, e - 1 / 3);
      }
      return Ye.colorSpaceToWorking(this, s), this;
    }
    setStyle(e, t = zt) {
      function n(r) {
        r !== void 0 && parseFloat(r) < 1 && console.warn("THREE.Color: Alpha component of " + e + " will be ignored.");
      }
      let s;
      if (s = /^(\w+)\(([^\)]*)\)/.exec(e)) {
        let r, a = s[1], o = s[2];
        switch (a) {
          case "rgb":
          case "rgba":
            if (r = /^\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(o)) return n(r[4]), this.setRGB(Math.min(255, parseInt(r[1], 10)) / 255, Math.min(255, parseInt(r[2], 10)) / 255, Math.min(255, parseInt(r[3], 10)) / 255, t);
            if (r = /^\s*(\d+)\%\s*,\s*(\d+)\%\s*,\s*(\d+)\%\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(o)) return n(r[4]), this.setRGB(Math.min(100, parseInt(r[1], 10)) / 100, Math.min(100, parseInt(r[2], 10)) / 100, Math.min(100, parseInt(r[3], 10)) / 100, t);
            break;
          case "hsl":
          case "hsla":
            if (r = /^\s*(\d*\.?\d+)\s*,\s*(\d*\.?\d+)\%\s*,\s*(\d*\.?\d+)\%\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(o)) return n(r[4]), this.setHSL(parseFloat(r[1]) / 360, parseFloat(r[2]) / 100, parseFloat(r[3]) / 100, t);
            break;
          default:
            console.warn("THREE.Color: Unknown color model " + e);
        }
      } else if (s = /^\#([A-Fa-f\d]+)$/.exec(e)) {
        let r = s[1], a = r.length;
        if (a === 3) return this.setRGB(parseInt(r.charAt(0), 16) / 15, parseInt(r.charAt(1), 16) / 15, parseInt(r.charAt(2), 16) / 15, t);
        if (a === 6) return this.setHex(parseInt(r, 16), t);
        console.warn("THREE.Color: Invalid hex color " + e);
      } else if (e && e.length > 0) return this.setColorName(e, t);
      return this;
    }
    setColorName(e, t = zt) {
      let n = Su[e.toLowerCase()];
      return n !== void 0 ? this.setHex(n, t) : console.warn("THREE.Color: Unknown color " + e), this;
    }
    clone() {
      return new this.constructor(this.r, this.g, this.b);
    }
    copy(e) {
      return this.r = e.r, this.g = e.g, this.b = e.b, this;
    }
    copySRGBToLinear(e) {
      return this.r = jn(e.r), this.g = jn(e.g), this.b = jn(e.b), this;
    }
    copyLinearToSRGB(e) {
      return this.r = ms(e.r), this.g = ms(e.g), this.b = ms(e.b), this;
    }
    convertSRGBToLinear() {
      return this.copySRGBToLinear(this), this;
    }
    convertLinearToSRGB() {
      return this.copyLinearToSRGB(this), this;
    }
    getHex(e = zt) {
      return Ye.workingToColorSpace(Ut.copy(this), e), Math.round(We(Ut.r * 255, 0, 255)) * 65536 + Math.round(We(Ut.g * 255, 0, 255)) * 256 + Math.round(We(Ut.b * 255, 0, 255));
    }
    getHexString(e = zt) {
      return ("000000" + this.getHex(e).toString(16)).slice(-6);
    }
    getHSL(e, t = Ye.workingColorSpace) {
      Ye.workingToColorSpace(Ut.copy(this), t);
      let n = Ut.r, s = Ut.g, r = Ut.b, a = Math.max(n, s, r), o = Math.min(n, s, r), c, l, h = (o + a) / 2;
      if (o === a) c = 0, l = 0;
      else {
        let u = a - o;
        switch (l = h <= 0.5 ? u / (a + o) : u / (2 - a - o), a) {
          case n:
            c = (s - r) / u + (s < r ? 6 : 0);
            break;
          case s:
            c = (r - n) / u + 2;
            break;
          case r:
            c = (n - s) / u + 4;
            break;
        }
        c /= 6;
      }
      return e.h = c, e.s = l, e.l = h, e;
    }
    getRGB(e, t = Ye.workingColorSpace) {
      return Ye.workingToColorSpace(Ut.copy(this), t), e.r = Ut.r, e.g = Ut.g, e.b = Ut.b, e;
    }
    getStyle(e = zt) {
      Ye.workingToColorSpace(Ut.copy(this), e);
      let t = Ut.r, n = Ut.g, s = Ut.b;
      return e !== zt ? `color(${e} ${t.toFixed(3)} ${n.toFixed(3)} ${s.toFixed(3)})` : `rgb(${Math.round(t * 255)},${Math.round(n * 255)},${Math.round(s * 255)})`;
    }
    offsetHSL(e, t, n) {
      return this.getHSL(gi), this.setHSL(gi.h + e, gi.s + t, gi.l + n);
    }
    add(e) {
      return this.r += e.r, this.g += e.g, this.b += e.b, this;
    }
    addColors(e, t) {
      return this.r = e.r + t.r, this.g = e.g + t.g, this.b = e.b + t.b, this;
    }
    addScalar(e) {
      return this.r += e, this.g += e, this.b += e, this;
    }
    sub(e) {
      return this.r = Math.max(0, this.r - e.r), this.g = Math.max(0, this.g - e.g), this.b = Math.max(0, this.b - e.b), this;
    }
    multiply(e) {
      return this.r *= e.r, this.g *= e.g, this.b *= e.b, this;
    }
    multiplyScalar(e) {
      return this.r *= e, this.g *= e, this.b *= e, this;
    }
    lerp(e, t) {
      return this.r += (e.r - this.r) * t, this.g += (e.g - this.g) * t, this.b += (e.b - this.b) * t, this;
    }
    lerpColors(e, t, n) {
      return this.r = e.r + (t.r - e.r) * n, this.g = e.g + (t.g - e.g) * n, this.b = e.b + (t.b - e.b) * n, this;
    }
    lerpHSL(e, t) {
      this.getHSL(gi), e.getHSL(na);
      let n = pl(gi.h, na.h, t), s = pl(gi.s, na.s, t), r = pl(gi.l, na.l, t);
      return this.setHSL(n, s, r), this;
    }
    setFromVector3(e) {
      return this.r = e.x, this.g = e.y, this.b = e.z, this;
    }
    applyMatrix3(e) {
      let t = this.r, n = this.g, s = this.b, r = e.elements;
      return this.r = r[0] * t + r[3] * n + r[6] * s, this.g = r[1] * t + r[4] * n + r[7] * s, this.b = r[2] * t + r[5] * n + r[8] * s, this;
    }
    equals(e) {
      return e.r === this.r && e.g === this.g && e.b === this.b;
    }
    fromArray(e, t = 0) {
      return this.r = e[t], this.g = e[t + 1], this.b = e[t + 2], this;
    }
    toArray(e = [], t = 0) {
      return e[t] = this.r, e[t + 1] = this.g, e[t + 2] = this.b, e;
    }
    fromBufferAttribute(e, t) {
      return this.r = e.getX(t), this.g = e.getY(t), this.b = e.getZ(t), this;
    }
    toJSON() {
      return this.getHex();
    }
    *[Symbol.iterator]() {
      yield this.r, yield this.g, yield this.b;
    }
  }, Ut = new Ce();
  Ce.NAMES = Su;
  var Xd = 0, wn = class extends ei {
    constructor() {
      super(), this.isMaterial = true, Object.defineProperty(this, "id", { value: Xd++ }), this.uuid = Dr(), this.name = "", this.type = "Material", this.blending = Qn, this.side = Mn, this.vertexColors = false, this.opacity = 1, this.transparent = false, this.alphaHash = false, this.blendSrc = va, this.blendDst = ya, this.blendEquation = xi, this.blendSrcAlpha = null, this.blendDstAlpha = null, this.
      blendEquationAlpha = null, this.blendColor = new Ce(0, 0, 0), this.blendAlpha = 0, this.depthFunc = Oi, this.depthTest = true, this.depthWrite = true, this.stencilWriteMask = 255, this.stencilFunc = Gl, this.stencilRef = 0, this.stencilFuncMask = 255, this.stencilFail = Fi, this.stencilZFail = Fi, this.stencilZPass = Fi, this.stencilWrite = false, this.clippingPlanes = null, this.clipIntersection =
      false, this.clipShadows = false, this.shadowSide = null, this.colorWrite = true, this.precision = null, this.polygonOffset = false, this.polygonOffsetFactor = 0, this.polygonOffsetUnits = 0, this.dithering = false, this.alphaToCoverage = false, this.premultipliedAlpha = false, this.forceSinglePass = false, this.allowOverride = true, this.visible = true, this.toneMapped = true, this.userData =
      {}, this.version = 0, this._alphaTest = 0;
    }
    get alphaTest() {
      return this._alphaTest;
    }
    set alphaTest(e) {
      this._alphaTest > 0 != e > 0 && this.version++, this._alphaTest = e;
    }
    onBeforeRender() {
    }
    onBeforeCompile() {
    }
    customProgramCacheKey() {
      return this.onBeforeCompile.toString();
    }
    setValues(e) {
      if (e !== void 0) for (let t in e) {
        let n = e[t];
        if (n === void 0) {
          console.warn(`THREE.Material: parameter '${t}' has value of undefined.`);
          continue;
        }
        let s = this[t];
        if (s === void 0) {
          console.warn(`THREE.Material: '${t}' is not a property of THREE.${this.type}.`);
          continue;
        }
        s && s.isColor ? s.set(n) : s && s.isVector3 && n && n.isVector3 ? s.copy(n) : this[t] = n;
      }
    }
    toJSON(e) {
      let t = e === void 0 || typeof e == "string";
      t && (e = { textures: {}, images: {} });
      let n = { metadata: { version: 4.7, type: "Material", generator: "Material.toJSON" } };
      n.uuid = this.uuid, n.type = this.type, this.name !== "" && (n.name = this.name), this.color && this.color.isColor && (n.color = this.color.getHex()), this.roughness !== void 0 && (n.roughness = this.roughness), this.metalness !== void 0 && (n.metalness = this.metalness), this.sheen !== void 0 && (n.sheen = this.sheen), this.sheenColor && this.sheenColor.isColor && (n.sheenColor = this.sheenColor.
      getHex()), this.sheenRoughness !== void 0 && (n.sheenRoughness = this.sheenRoughness), this.emissive && this.emissive.isColor && (n.emissive = this.emissive.getHex()), this.emissiveIntensity !== void 0 && this.emissiveIntensity !== 1 && (n.emissiveIntensity = this.emissiveIntensity), this.specular && this.specular.isColor && (n.specular = this.specular.getHex()), this.specularIntensity !== void 0 &&
      (n.specularIntensity = this.specularIntensity), this.specularColor && this.specularColor.isColor && (n.specularColor = this.specularColor.getHex()), this.shininess !== void 0 && (n.shininess = this.shininess), this.clearcoat !== void 0 && (n.clearcoat = this.clearcoat), this.clearcoatRoughness !== void 0 && (n.clearcoatRoughness = this.clearcoatRoughness), this.clearcoatMap && this.clearcoatMap.
      isTexture && (n.clearcoatMap = this.clearcoatMap.toJSON(e).uuid), this.clearcoatRoughnessMap && this.clearcoatRoughnessMap.isTexture && (n.clearcoatRoughnessMap = this.clearcoatRoughnessMap.toJSON(e).uuid), this.clearcoatNormalMap && this.clearcoatNormalMap.isTexture && (n.clearcoatNormalMap = this.clearcoatNormalMap.toJSON(e).uuid, n.clearcoatNormalScale = this.clearcoatNormalScale.toArray()),
      this.sheenColorMap && this.sheenColorMap.isTexture && (n.sheenColorMap = this.sheenColorMap.toJSON(e).uuid), this.sheenRoughnessMap && this.sheenRoughnessMap.isTexture && (n.sheenRoughnessMap = this.sheenRoughnessMap.toJSON(e).uuid), this.dispersion !== void 0 && (n.dispersion = this.dispersion), this.iridescence !== void 0 && (n.iridescence = this.iridescence), this.iridescenceIOR !== void 0 &&
      (n.iridescenceIOR = this.iridescenceIOR), this.iridescenceThicknessRange !== void 0 && (n.iridescenceThicknessRange = this.iridescenceThicknessRange), this.iridescenceMap && this.iridescenceMap.isTexture && (n.iridescenceMap = this.iridescenceMap.toJSON(e).uuid), this.iridescenceThicknessMap && this.iridescenceThicknessMap.isTexture && (n.iridescenceThicknessMap = this.iridescenceThicknessMap.
      toJSON(e).uuid), this.anisotropy !== void 0 && (n.anisotropy = this.anisotropy), this.anisotropyRotation !== void 0 && (n.anisotropyRotation = this.anisotropyRotation), this.anisotropyMap && this.anisotropyMap.isTexture && (n.anisotropyMap = this.anisotropyMap.toJSON(e).uuid), this.map && this.map.isTexture && (n.map = this.map.toJSON(e).uuid), this.matcap && this.matcap.isTexture && (n.matcap =
      this.matcap.toJSON(e).uuid), this.alphaMap && this.alphaMap.isTexture && (n.alphaMap = this.alphaMap.toJSON(e).uuid), this.lightMap && this.lightMap.isTexture && (n.lightMap = this.lightMap.toJSON(e).uuid, n.lightMapIntensity = this.lightMapIntensity), this.aoMap && this.aoMap.isTexture && (n.aoMap = this.aoMap.toJSON(e).uuid, n.aoMapIntensity = this.aoMapIntensity), this.bumpMap && this.bumpMap.
      isTexture && (n.bumpMap = this.bumpMap.toJSON(e).uuid, n.bumpScale = this.bumpScale), this.normalMap && this.normalMap.isTexture && (n.normalMap = this.normalMap.toJSON(e).uuid, n.normalMapType = this.normalMapType, n.normalScale = this.normalScale.toArray()), this.displacementMap && this.displacementMap.isTexture && (n.displacementMap = this.displacementMap.toJSON(e).uuid, n.displacementScale =
      this.displacementScale, n.displacementBias = this.displacementBias), this.roughnessMap && this.roughnessMap.isTexture && (n.roughnessMap = this.roughnessMap.toJSON(e).uuid), this.metalnessMap && this.metalnessMap.isTexture && (n.metalnessMap = this.metalnessMap.toJSON(e).uuid), this.emissiveMap && this.emissiveMap.isTexture && (n.emissiveMap = this.emissiveMap.toJSON(e).uuid), this.specularMap &&
      this.specularMap.isTexture && (n.specularMap = this.specularMap.toJSON(e).uuid), this.specularIntensityMap && this.specularIntensityMap.isTexture && (n.specularIntensityMap = this.specularIntensityMap.toJSON(e).uuid), this.specularColorMap && this.specularColorMap.isTexture && (n.specularColorMap = this.specularColorMap.toJSON(e).uuid), this.envMap && this.envMap.isTexture && (n.envMap = this.
      envMap.toJSON(e).uuid, this.combine !== void 0 && (n.combine = this.combine)), this.envMapRotation !== void 0 && (n.envMapRotation = this.envMapRotation.toArray()), this.envMapIntensity !== void 0 && (n.envMapIntensity = this.envMapIntensity), this.reflectivity !== void 0 && (n.reflectivity = this.reflectivity), this.refractionRatio !== void 0 && (n.refractionRatio = this.refractionRatio), this.
      gradientMap && this.gradientMap.isTexture && (n.gradientMap = this.gradientMap.toJSON(e).uuid), this.transmission !== void 0 && (n.transmission = this.transmission), this.transmissionMap && this.transmissionMap.isTexture && (n.transmissionMap = this.transmissionMap.toJSON(e).uuid), this.thickness !== void 0 && (n.thickness = this.thickness), this.thicknessMap && this.thicknessMap.isTexture &&
      (n.thicknessMap = this.thicknessMap.toJSON(e).uuid), this.attenuationDistance !== void 0 && this.attenuationDistance !== 1 / 0 && (n.attenuationDistance = this.attenuationDistance), this.attenuationColor !== void 0 && (n.attenuationColor = this.attenuationColor.getHex()), this.size !== void 0 && (n.size = this.size), this.shadowSide !== null && (n.shadowSide = this.shadowSide), this.sizeAttenuation !==
      void 0 && (n.sizeAttenuation = this.sizeAttenuation), this.blending !== Qn && (n.blending = this.blending), this.side !== Mn && (n.side = this.side), this.vertexColors === true && (n.vertexColors = true), this.opacity < 1 && (n.opacity = this.opacity), this.transparent === true && (n.transparent = true), this.blendSrc !== va && (n.blendSrc = this.blendSrc), this.blendDst !== ya && (n.blendDst =
      this.blendDst), this.blendEquation !== xi && (n.blendEquation = this.blendEquation), this.blendSrcAlpha !== null && (n.blendSrcAlpha = this.blendSrcAlpha), this.blendDstAlpha !== null && (n.blendDstAlpha = this.blendDstAlpha), this.blendEquationAlpha !== null && (n.blendEquationAlpha = this.blendEquationAlpha), this.blendColor && this.blendColor.isColor && (n.blendColor = this.blendColor.getHex()),
      this.blendAlpha !== 0 && (n.blendAlpha = this.blendAlpha), this.depthFunc !== Oi && (n.depthFunc = this.depthFunc), this.depthTest === false && (n.depthTest = this.depthTest), this.depthWrite === false && (n.depthWrite = this.depthWrite), this.colorWrite === false && (n.colorWrite = this.colorWrite), this.stencilWriteMask !== 255 && (n.stencilWriteMask = this.stencilWriteMask), this.stencilFunc !==
      Gl && (n.stencilFunc = this.stencilFunc), this.stencilRef !== 0 && (n.stencilRef = this.stencilRef), this.stencilFuncMask !== 255 && (n.stencilFuncMask = this.stencilFuncMask), this.stencilFail !== Fi && (n.stencilFail = this.stencilFail), this.stencilZFail !== Fi && (n.stencilZFail = this.stencilZFail), this.stencilZPass !== Fi && (n.stencilZPass = this.stencilZPass), this.stencilWrite === true &&
      (n.stencilWrite = this.stencilWrite), this.rotation !== void 0 && this.rotation !== 0 && (n.rotation = this.rotation), this.polygonOffset === true && (n.polygonOffset = true), this.polygonOffsetFactor !== 0 && (n.polygonOffsetFactor = this.polygonOffsetFactor), this.polygonOffsetUnits !== 0 && (n.polygonOffsetUnits = this.polygonOffsetUnits), this.linewidth !== void 0 && this.linewidth !== 1 &&
      (n.linewidth = this.linewidth), this.dashSize !== void 0 && (n.dashSize = this.dashSize), this.gapSize !== void 0 && (n.gapSize = this.gapSize), this.scale !== void 0 && (n.scale = this.scale), this.dithering === true && (n.dithering = true), this.alphaTest > 0 && (n.alphaTest = this.alphaTest), this.alphaHash === true && (n.alphaHash = true), this.alphaToCoverage === true && (n.alphaToCoverage =
      true), this.premultipliedAlpha === true && (n.premultipliedAlpha = true), this.forceSinglePass === true && (n.forceSinglePass = true), this.wireframe === true && (n.wireframe = true), this.wireframeLinewidth > 1 && (n.wireframeLinewidth = this.wireframeLinewidth), this.wireframeLinecap !== "round" && (n.wireframeLinecap = this.wireframeLinecap), this.wireframeLinejoin !== "round" && (n.wireframeLinejoin =
      this.wireframeLinejoin), this.flatShading === true && (n.flatShading = true), this.visible === false && (n.visible = false), this.toneMapped === false && (n.toneMapped = false), this.fog === false && (n.fog = false), Object.keys(this.userData).length > 0 && (n.userData = this.userData);
      function s(r) {
        let a = [];
        for (let o in r) {
          let c = r[o];
          delete c.metadata, a.push(c);
        }
        return a;
      }
      if (t) {
        let r = s(e.textures), a = s(e.images);
        r.length > 0 && (n.textures = r), a.length > 0 && (n.images = a);
      }
      return n;
    }
    clone() {
      return new this.constructor().copy(this);
    }
    copy(e) {
      this.name = e.name, this.blending = e.blending, this.side = e.side, this.vertexColors = e.vertexColors, this.opacity = e.opacity, this.transparent = e.transparent, this.blendSrc = e.blendSrc, this.blendDst = e.blendDst, this.blendEquation = e.blendEquation, this.blendSrcAlpha = e.blendSrcAlpha, this.blendDstAlpha = e.blendDstAlpha, this.blendEquationAlpha = e.blendEquationAlpha, this.blendColor.
      copy(e.blendColor), this.blendAlpha = e.blendAlpha, this.depthFunc = e.depthFunc, this.depthTest = e.depthTest, this.depthWrite = e.depthWrite, this.stencilWriteMask = e.stencilWriteMask, this.stencilFunc = e.stencilFunc, this.stencilRef = e.stencilRef, this.stencilFuncMask = e.stencilFuncMask, this.stencilFail = e.stencilFail, this.stencilZFail = e.stencilZFail, this.stencilZPass = e.stencilZPass,
      this.stencilWrite = e.stencilWrite;
      let t = e.clippingPlanes, n = null;
      if (t !== null) {
        let s = t.length;
        n = new Array(s);
        for (let r = 0; r !== s; ++r) n[r] = t[r].clone();
      }
      return this.clippingPlanes = n, this.clipIntersection = e.clipIntersection, this.clipShadows = e.clipShadows, this.shadowSide = e.shadowSide, this.colorWrite = e.colorWrite, this.precision = e.precision, this.polygonOffset = e.polygonOffset, this.polygonOffsetFactor = e.polygonOffsetFactor, this.polygonOffsetUnits = e.polygonOffsetUnits, this.dithering = e.dithering, this.alphaTest = e.alphaTest,
      this.alphaHash = e.alphaHash, this.alphaToCoverage = e.alphaToCoverage, this.premultipliedAlpha = e.premultipliedAlpha, this.forceSinglePass = e.forceSinglePass, this.visible = e.visible, this.toneMapped = e.toneMapped, this.userData = JSON.parse(JSON.stringify(e.userData)), this;
    }
    dispose() {
      this.dispatchEvent({ type: "dispose" });
    }
    set needsUpdate(e) {
      e === true && this.version++;
    }
  }, ni = class extends wn {
    constructor(e) {
      super(), this.isMeshBasicMaterial = true, this.type = "MeshBasicMaterial", this.color = new Ce(16777215), this.map = null, this.lightMap = null, this.lightMapIntensity = 1, this.aoMap = null, this.aoMapIntensity = 1, this.specularMap = null, this.alphaMap = null, this.envMap = null, this.envMapRotation = new an(), this.combine = Tr, this.reflectivity = 1, this.refractionRatio = 0.98, this.wireframe =
      false, this.wireframeLinewidth = 1, this.wireframeLinecap = "round", this.wireframeLinejoin = "round", this.fog = true, this.setValues(e);
    }
    copy(e) {
      return super.copy(e), this.color.copy(e.color), this.map = e.map, this.lightMap = e.lightMap, this.lightMapIntensity = e.lightMapIntensity, this.aoMap = e.aoMap, this.aoMapIntensity = e.aoMapIntensity, this.specularMap = e.specularMap, this.alphaMap = e.alphaMap, this.envMap = e.envMap, this.envMapRotation.copy(e.envMapRotation), this.combine = e.combine, this.reflectivity = e.reflectivity, this.
      refractionRatio = e.refractionRatio, this.wireframe = e.wireframe, this.wireframeLinewidth = e.wireframeLinewidth, this.wireframeLinecap = e.wireframeLinecap, this.wireframeLinejoin = e.wireframeLinejoin, this.fog = e.fog, this;
    }
  };
  var Mt = new F(), ia = new He(), qd = 0, Yt = class {
    constructor(e, t, n = false) {
      if (Array.isArray(e)) throw new TypeError("THREE.BufferAttribute: array should be a Typed Array.");
      this.isBufferAttribute = true, Object.defineProperty(this, "id", { value: qd++ }), this.name = "", this.array = e, this.itemSize = t, this.count = e !== void 0 ? e.length / t : 0, this.normalized = n, this.usage = Wl, this.updateRanges = [], this.gpuType = An, this.version = 0;
    }
    onUploadCallback() {
    }
    set needsUpdate(e) {
      e === true && this.version++;
    }
    setUsage(e) {
      return this.usage = e, this;
    }
    addUpdateRange(e, t) {
      this.updateRanges.push({ start: e, count: t });
    }
    clearUpdateRanges() {
      this.updateRanges.length = 0;
    }
    copy(e) {
      return this.name = e.name, this.array = new e.array.constructor(e.array), this.itemSize = e.itemSize, this.count = e.count, this.normalized = e.normalized, this.usage = e.usage, this.gpuType = e.gpuType, this;
    }
    copyAt(e, t, n) {
      e *= this.itemSize, n *= t.itemSize;
      for (let s = 0, r = this.itemSize; s < r; s++) this.array[e + s] = t.array[n + s];
      return this;
    }
    copyArray(e) {
      return this.array.set(e), this;
    }
    applyMatrix3(e) {
      if (this.itemSize === 2) for (let t = 0, n = this.count; t < n; t++) ia.fromBufferAttribute(this, t), ia.applyMatrix3(e), this.setXY(t, ia.x, ia.y);
      else if (this.itemSize === 3) for (let t = 0, n = this.count; t < n; t++) Mt.fromBufferAttribute(this, t), Mt.applyMatrix3(e), this.setXYZ(t, Mt.x, Mt.y, Mt.z);
      return this;
    }
    applyMatrix4(e) {
      for (let t = 0, n = this.count; t < n; t++) Mt.fromBufferAttribute(this, t), Mt.applyMatrix4(e), this.setXYZ(t, Mt.x, Mt.y, Mt.z);
      return this;
    }
    applyNormalMatrix(e) {
      for (let t = 0, n = this.count; t < n; t++) Mt.fromBufferAttribute(this, t), Mt.applyNormalMatrix(e), this.setXYZ(t, Mt.x, Mt.y, Mt.z);
      return this;
    }
    transformDirection(e) {
      for (let t = 0, n = this.count; t < n; t++) Mt.fromBufferAttribute(this, t), Mt.transformDirection(e), this.setXYZ(t, Mt.x, Mt.y, Mt.z);
      return this;
    }
    set(e, t = 0) {
      return this.array.set(e, t), this;
    }
    getComponent(e, t) {
      let n = this.array[e * this.itemSize + t];
      return this.normalized && (n = $s(n, this.array)), n;
    }
    setComponent(e, t, n) {
      return this.normalized && (n = $t(n, this.array)), this.array[e * this.itemSize + t] = n, this;
    }
    getX(e) {
      let t = this.array[e * this.itemSize];
      return this.normalized && (t = $s(t, this.array)), t;
    }
    setX(e, t) {
      return this.normalized && (t = $t(t, this.array)), this.array[e * this.itemSize] = t, this;
    }
    getY(e) {
      let t = this.array[e * this.itemSize + 1];
      return this.normalized && (t = $s(t, this.array)), t;
    }
    setY(e, t) {
      return this.normalized && (t = $t(t, this.array)), this.array[e * this.itemSize + 1] = t, this;
    }
    getZ(e) {
      let t = this.array[e * this.itemSize + 2];
      return this.normalized && (t = $s(t, this.array)), t;
    }
    setZ(e, t) {
      return this.normalized && (t = $t(t, this.array)), this.array[e * this.itemSize + 2] = t, this;
    }
    getW(e) {
      let t = this.array[e * this.itemSize + 3];
      return this.normalized && (t = $s(t, this.array)), t;
    }
    setW(e, t) {
      return this.normalized && (t = $t(t, this.array)), this.array[e * this.itemSize + 3] = t, this;
    }
    setXY(e, t, n) {
      return e *= this.itemSize, this.normalized && (t = $t(t, this.array), n = $t(n, this.array)), this.array[e + 0] = t, this.array[e + 1] = n, this;
    }
    setXYZ(e, t, n, s) {
      return e *= this.itemSize, this.normalized && (t = $t(t, this.array), n = $t(n, this.array), s = $t(s, this.array)), this.array[e + 0] = t, this.array[e + 1] = n, this.array[e + 2] = s, this;
    }
    setXYZW(e, t, n, s, r) {
      return e *= this.itemSize, this.normalized && (t = $t(t, this.array), n = $t(n, this.array), s = $t(s, this.array), r = $t(r, this.array)), this.array[e + 0] = t, this.array[e + 1] = n, this.array[e + 2] = s, this.array[e + 3] = r, this;
    }
    onUpload(e) {
      return this.onUploadCallback = e, this;
    }
    clone() {
      return new this.constructor(this.array, this.itemSize).copy(this);
    }
    toJSON() {
      let e = { itemSize: this.itemSize, type: this.array.constructor.name, array: Array.from(this.array), normalized: this.normalized };
      return this.name !== "" && (e.name = this.name), this.usage !== Wl && (e.usage = this.usage), e;
    }
  };
  var or = class extends Yt {
    constructor(e, t, n) {
      super(new Uint16Array(e), t, n);
    }
  };
  var lr = class extends Yt {
    constructor(e, t, n) {
      super(new Uint32Array(e), t, n);
    }
  };
  var Ct = class extends Yt {
    constructor(e, t, n) {
      super(new Float32Array(e), t, n);
    }
  }, $d = 0, pn = new st(), Dl = new It(), us = new F(), sn = new Bn(), Ks = new Bn(), Rt = new F(), Jt = class i extends ei {
    constructor() {
      super(), this.isBufferGeometry = true, Object.defineProperty(this, "id", { value: $d++ }), this.uuid = Dr(), this.name = "", this.type = "BufferGeometry", this.index = null, this.indirect = null, this.attributes = {}, this.morphAttributes = {}, this.morphTargetsRelative = false, this.groups = [], this.boundingBox = null, this.boundingSphere = null, this.drawRange = { start: 0, count: 1 / 0 },
      this.userData = {};
    }
    getIndex() {
      return this.index;
    }
    setIndex(e) {
      return Array.isArray(e) ? this.index = new (cc(e) ? lr : or)(e, 1) : this.index = e, this;
    }
    setIndirect(e) {
      return this.indirect = e, this;
    }
    getIndirect() {
      return this.indirect;
    }
    getAttribute(e) {
      return this.attributes[e];
    }
    setAttribute(e, t) {
      return this.attributes[e] = t, this;
    }
    deleteAttribute(e) {
      return delete this.attributes[e], this;
    }
    hasAttribute(e) {
      return this.attributes[e] !== void 0;
    }
    addGroup(e, t, n = 0) {
      this.groups.push({ start: e, count: t, materialIndex: n });
    }
    clearGroups() {
      this.groups = [];
    }
    setDrawRange(e, t) {
      this.drawRange.start = e, this.drawRange.count = t;
    }
    applyMatrix4(e) {
      let t = this.attributes.position;
      t !== void 0 && (t.applyMatrix4(e), t.needsUpdate = true);
      let n = this.attributes.normal;
      if (n !== void 0) {
        let r = new Oe().getNormalMatrix(e);
        n.applyNormalMatrix(r), n.needsUpdate = true;
      }
      let s = this.attributes.tangent;
      return s !== void 0 && (s.transformDirection(e), s.needsUpdate = true), this.boundingBox !== null && this.computeBoundingBox(), this.boundingSphere !== null && this.computeBoundingSphere(), this;
    }
    applyQuaternion(e) {
      return pn.makeRotationFromQuaternion(e), this.applyMatrix4(pn), this;
    }
    rotateX(e) {
      return pn.makeRotationX(e), this.applyMatrix4(pn), this;
    }
    rotateY(e) {
      return pn.makeRotationY(e), this.applyMatrix4(pn), this;
    }
    rotateZ(e) {
      return pn.makeRotationZ(e), this.applyMatrix4(pn), this;
    }
    translate(e, t, n) {
      return pn.makeTranslation(e, t, n), this.applyMatrix4(pn), this;
    }
    scale(e, t, n) {
      return pn.makeScale(e, t, n), this.applyMatrix4(pn), this;
    }
    lookAt(e) {
      return Dl.lookAt(e), Dl.updateMatrix(), this.applyMatrix4(Dl.matrix), this;
    }
    center() {
      return this.computeBoundingBox(), this.boundingBox.getCenter(us).negate(), this.translate(us.x, us.y, us.z), this;
    }
    setFromPoints(e) {
      let t = this.getAttribute("position");
      if (t === void 0) {
        let n = [];
        for (let s = 0, r = e.length; s < r; s++) {
          let a = e[s];
          n.push(a.x, a.y, a.z || 0);
        }
        this.setAttribute("position", new Ct(n, 3));
      } else {
        let n = Math.min(e.length, t.count);
        for (let s = 0; s < n; s++) {
          let r = e[s];
          t.setXYZ(s, r.x, r.y, r.z || 0);
        }
        e.length > t.count && console.warn("THREE.BufferGeometry: Buffer size too small for points data. Use .dispose() and create a new geometry."), t.needsUpdate = true;
      }
      return this;
    }
    computeBoundingBox() {
      this.boundingBox === null && (this.boundingBox = new Bn());
      let e = this.attributes.position, t = this.morphAttributes.position;
      if (e && e.isGLBufferAttribute) {
        console.error("THREE.BufferGeometry.computeBoundingBox(): GLBufferAttribute requires a manual bounding box.", this), this.boundingBox.set(new F(-1 / 0, -1 / 0, -1 / 0), new F(1 / 0, 1 / 0, 1 / 0));
        return;
      }
      if (e !== void 0) {
        if (this.boundingBox.setFromBufferAttribute(e), t) for (let n = 0, s = t.length; n < s; n++) {
          let r = t[n];
          sn.setFromBufferAttribute(r), this.morphTargetsRelative ? (Rt.addVectors(this.boundingBox.min, sn.min), this.boundingBox.expandByPoint(Rt), Rt.addVectors(this.boundingBox.max, sn.max), this.boundingBox.expandByPoint(Rt)) : (this.boundingBox.expandByPoint(sn.min), this.boundingBox.expandByPoint(sn.max));
        }
      } else this.boundingBox.makeEmpty();
      (isNaN(this.boundingBox.min.x) || isNaN(this.boundingBox.min.y) || isNaN(this.boundingBox.min.z)) && console.error('THREE.BufferGeometry.computeBoundingBox(): Computed min/max have NaN values. The "position" attribute is likely to have NaN values.', this);
    }
    computeBoundingSphere() {
      this.boundingSphere === null && (this.boundingSphere = new ti());
      let e = this.attributes.position, t = this.morphAttributes.position;
      if (e && e.isGLBufferAttribute) {
        console.error("THREE.BufferGeometry.computeBoundingSphere(): GLBufferAttribute requires a manual bounding sphere.", this), this.boundingSphere.set(new F(), 1 / 0);
        return;
      }
      if (e) {
        let n = this.boundingSphere.center;
        if (sn.setFromBufferAttribute(e), t) for (let r = 0, a = t.length; r < a; r++) {
          let o = t[r];
          Ks.setFromBufferAttribute(o), this.morphTargetsRelative ? (Rt.addVectors(sn.min, Ks.min), sn.expandByPoint(Rt), Rt.addVectors(sn.max, Ks.max), sn.expandByPoint(Rt)) : (sn.expandByPoint(Ks.min), sn.expandByPoint(Ks.max));
        }
        sn.getCenter(n);
        let s = 0;
        for (let r = 0, a = e.count; r < a; r++) Rt.fromBufferAttribute(e, r), s = Math.max(s, n.distanceToSquared(Rt));
        if (t) for (let r = 0, a = t.length; r < a; r++) {
          let o = t[r], c = this.morphTargetsRelative;
          for (let l = 0, h = o.count; l < h; l++) Rt.fromBufferAttribute(o, l), c && (us.fromBufferAttribute(e, l), Rt.add(us)), s = Math.max(s, n.distanceToSquared(Rt));
        }
        this.boundingSphere.radius = Math.sqrt(s), isNaN(this.boundingSphere.radius) && console.error('THREE.BufferGeometry.computeBoundingSphere(): Computed radius is NaN. The "position" attribute is likely to have NaN values.', this);
      }
    }
    computeTangents() {
      let e = this.index, t = this.attributes;
      if (e === null || t.position === void 0 || t.normal === void 0 || t.uv === void 0) {
        console.error("THREE.BufferGeometry: .computeTangents() failed. Missing required attributes (index, position, normal or uv)");
        return;
      }
      let n = t.position, s = t.normal, r = t.uv;
      this.hasAttribute("tangent") === false && this.setAttribute("tangent", new Yt(new Float32Array(4 * n.count), 4));
      let a = this.getAttribute("tangent"), o = [], c = [];
      for (let E = 0; E < n.count; E++) o[E] = new F(), c[E] = new F();
      let l = new F(), h = new F(), u = new F(), d = new He(), f = new He(), g = new He(), _ = new F(), m = new F();
      function p(E, x, M) {
        l.fromBufferAttribute(n, E), h.fromBufferAttribute(n, x), u.fromBufferAttribute(n, M), d.fromBufferAttribute(r, E), f.fromBufferAttribute(r, x), g.fromBufferAttribute(r, M), h.sub(l), u.sub(l), f.sub(d), g.sub(d);
        let P = 1 / (f.x * g.y - g.x * f.y);
        isFinite(P) && (_.copy(h).multiplyScalar(g.y).addScaledVector(u, -f.y).multiplyScalar(P), m.copy(u).multiplyScalar(f.x).addScaledVector(h, -g.x).multiplyScalar(P), o[E].add(_), o[x].add(_), o[M].add(_), c[E].add(m), c[x].add(m), c[M].add(m));
      }
      let T = this.groups;
      T.length === 0 && (T = [{ start: 0, count: e.count }]);
      for (let E = 0, x = T.length; E < x; ++E) {
        let M = T[E], P = M.start, N = M.count;
        for (let O = P, V = P + N; O < V; O += 3) p(e.getX(O + 0), e.getX(O + 1), e.getX(O + 2));
      }
      let v = new F(), S = new F(), C = new F(), R = new F();
      function w(E) {
        C.fromBufferAttribute(s, E), R.copy(C);
        let x = o[E];
        v.copy(x), v.sub(C.multiplyScalar(C.dot(x))).normalize(), S.crossVectors(R, x);
        let P = S.dot(c[E]) < 0 ? -1 : 1;
        a.setXYZW(E, v.x, v.y, v.z, P);
      }
      for (let E = 0, x = T.length; E < x; ++E) {
        let M = T[E], P = M.start, N = M.count;
        for (let O = P, V = P + N; O < V; O += 3) w(e.getX(O + 0)), w(e.getX(O + 1)), w(e.getX(O + 2));
      }
    }
    computeVertexNormals() {
      let e = this.index, t = this.getAttribute("position");
      if (t !== void 0) {
        let n = this.getAttribute("normal");
        if (n === void 0) n = new Yt(new Float32Array(t.count * 3), 3), this.setAttribute("normal", n);
        else for (let d = 0, f = n.count; d < f; d++) n.setXYZ(d, 0, 0, 0);
        let s = new F(), r = new F(), a = new F(), o = new F(), c = new F(), l = new F(), h = new F(), u = new F();
        if (e) for (let d = 0, f = e.count; d < f; d += 3) {
          let g = e.getX(d + 0), _ = e.getX(d + 1), m = e.getX(d + 2);
          s.fromBufferAttribute(t, g), r.fromBufferAttribute(t, _), a.fromBufferAttribute(t, m), h.subVectors(a, r), u.subVectors(s, r), h.cross(u), o.fromBufferAttribute(n, g), c.fromBufferAttribute(n, _), l.fromBufferAttribute(n, m), o.add(h), c.add(h), l.add(h), n.setXYZ(g, o.x, o.y, o.z), n.setXYZ(_, c.x, c.y, c.z), n.setXYZ(m, l.x, l.y, l.z);
        }
        else for (let d = 0, f = t.count; d < f; d += 3) s.fromBufferAttribute(t, d + 0), r.fromBufferAttribute(t, d + 1), a.fromBufferAttribute(t, d + 2), h.subVectors(a, r), u.subVectors(s, r), h.cross(u), n.setXYZ(d + 0, h.x, h.y, h.z), n.setXYZ(d + 1, h.x, h.y, h.z), n.setXYZ(d + 2, h.x, h.y, h.z);
        this.normalizeNormals(), n.needsUpdate = true;
      }
    }
    normalizeNormals() {
      let e = this.attributes.normal;
      for (let t = 0, n = e.count; t < n; t++) Rt.fromBufferAttribute(e, t), Rt.normalize(), e.setXYZ(t, Rt.x, Rt.y, Rt.z);
    }
    toNonIndexed() {
      function e(o, c) {
        let l = o.array, h = o.itemSize, u = o.normalized, d = new l.constructor(c.length * h), f = 0, g = 0;
        for (let _ = 0, m = c.length; _ < m; _++) {
          o.isInterleavedBufferAttribute ? f = c[_] * o.data.stride + o.offset : f = c[_] * h;
          for (let p = 0; p < h; p++) d[g++] = l[f++];
        }
        return new Yt(d, h, u);
      }
      if (this.index === null) return console.warn("THREE.BufferGeometry.toNonIndexed(): BufferGeometry is already non-indexed."), this;
      let t = new i(), n = this.index.array, s = this.attributes;
      for (let o in s) {
        let c = s[o], l = e(c, n);
        t.setAttribute(o, l);
      }
      let r = this.morphAttributes;
      for (let o in r) {
        let c = [], l = r[o];
        for (let h = 0, u = l.length; h < u; h++) {
          let d = l[h], f = e(d, n);
          c.push(f);
        }
        t.morphAttributes[o] = c;
      }
      t.morphTargetsRelative = this.morphTargetsRelative;
      let a = this.groups;
      for (let o = 0, c = a.length; o < c; o++) {
        let l = a[o];
        t.addGroup(l.start, l.count, l.materialIndex);
      }
      return t;
    }
    toJSON() {
      let e = { metadata: { version: 4.7, type: "BufferGeometry", generator: "BufferGeometry.toJSON" } };
      if (e.uuid = this.uuid, e.type = this.type, this.name !== "" && (e.name = this.name), Object.keys(this.userData).length > 0 && (e.userData = this.userData), this.parameters !== void 0) {
        let c = this.parameters;
        for (let l in c) c[l] !== void 0 && (e[l] = c[l]);
        return e;
      }
      e.data = { attributes: {} };
      let t = this.index;
      t !== null && (e.data.index = { type: t.array.constructor.name, array: Array.prototype.slice.call(t.array) });
      let n = this.attributes;
      for (let c in n) {
        let l = n[c];
        e.data.attributes[c] = l.toJSON(e.data);
      }
      let s = {}, r = false;
      for (let c in this.morphAttributes) {
        let l = this.morphAttributes[c], h = [];
        for (let u = 0, d = l.length; u < d; u++) {
          let f = l[u];
          h.push(f.toJSON(e.data));
        }
        h.length > 0 && (s[c] = h, r = true);
      }
      r && (e.data.morphAttributes = s, e.data.morphTargetsRelative = this.morphTargetsRelative);
      let a = this.groups;
      a.length > 0 && (e.data.groups = JSON.parse(JSON.stringify(a)));
      let o = this.boundingSphere;
      return o !== null && (e.data.boundingSphere = o.toJSON()), e;
    }
    clone() {
      return new this.constructor().copy(this);
    }
    copy(e) {
      this.index = null, this.attributes = {}, this.morphAttributes = {}, this.groups = [], this.boundingBox = null, this.boundingSphere = null;
      let t = {};
      this.name = e.name;
      let n = e.index;
      n !== null && this.setIndex(n.clone());
      let s = e.attributes;
      for (let l in s) {
        let h = s[l];
        this.setAttribute(l, h.clone(t));
      }
      let r = e.morphAttributes;
      for (let l in r) {
        let h = [], u = r[l];
        for (let d = 0, f = u.length; d < f; d++) h.push(u[d].clone(t));
        this.morphAttributes[l] = h;
      }
      this.morphTargetsRelative = e.morphTargetsRelative;
      let a = e.groups;
      for (let l = 0, h = a.length; l < h; l++) {
        let u = a[l];
        this.addGroup(u.start, u.count, u.materialIndex);
      }
      let o = e.boundingBox;
      o !== null && (this.boundingBox = o.clone());
      let c = e.boundingSphere;
      return c !== null && (this.boundingSphere = c.clone()), this.drawRange.start = e.drawRange.start, this.drawRange.count = e.drawRange.count, this.userData = e.userData, this;
    }
    dispose() {
      this.dispatchEvent({ type: "dispose" });
    }
  }, Sh = new st(), Ui = new rr(), sa = new ti(), wh = new F(), ra = new F(), aa = new F(), oa = new F(), Ul = new F(), la = new F(), Th = new F(), ca = new F(), yt = class extends It {
    constructor(e = new Jt(), t = new ni()) {
      super(), this.isMesh = true, this.type = "Mesh", this.geometry = e, this.material = t, this.morphTargetDictionary = void 0, this.morphTargetInfluences = void 0, this.count = 1, this.updateMorphTargets();
    }
    copy(e, t) {
      return super.copy(e, t), e.morphTargetInfluences !== void 0 && (this.morphTargetInfluences = e.morphTargetInfluences.slice()), e.morphTargetDictionary !== void 0 && (this.morphTargetDictionary = Object.assign({}, e.morphTargetDictionary)), this.material = Array.isArray(e.material) ? e.material.slice() : e.material, this.geometry = e.geometry, this;
    }
    updateMorphTargets() {
      let t = this.geometry.morphAttributes, n = Object.keys(t);
      if (n.length > 0) {
        let s = t[n[0]];
        if (s !== void 0) {
          this.morphTargetInfluences = [], this.morphTargetDictionary = {};
          for (let r = 0, a = s.length; r < a; r++) {
            let o = s[r].name || String(r);
            this.morphTargetInfluences.push(0), this.morphTargetDictionary[o] = r;
          }
        }
      }
    }
    getVertexPosition(e, t) {
      let n = this.geometry, s = n.attributes.position, r = n.morphAttributes.position, a = n.morphTargetsRelative;
      t.fromBufferAttribute(s, e);
      let o = this.morphTargetInfluences;
      if (r && o) {
        la.set(0, 0, 0);
        for (let c = 0, l = r.length; c < l; c++) {
          let h = o[c], u = r[c];
          h !== 0 && (Ul.fromBufferAttribute(u, e), a ? la.addScaledVector(Ul, h) : la.addScaledVector(Ul.sub(t), h));
        }
        t.add(la);
      }
      return t;
    }
    raycast(e, t) {
      let n = this.geometry, s = this.material, r = this.matrixWorld;
      s !== void 0 && (n.boundingSphere === null && n.computeBoundingSphere(), sa.copy(n.boundingSphere), sa.applyMatrix4(r), Ui.copy(e.ray).recast(e.near), !(sa.containsPoint(Ui.origin) === false && (Ui.intersectSphere(sa, wh) === null || Ui.origin.distanceToSquared(wh) > (e.far - e.near) ** 2)) && (Sh.copy(r).invert(), Ui.copy(e.ray).applyMatrix4(Sh), !(n.boundingBox !== null && Ui.intersectsBox(
      n.boundingBox) === false) && this._computeIntersections(e, t, Ui)));
    }
    _computeIntersections(e, t, n) {
      let s, r = this.geometry, a = this.material, o = r.index, c = r.attributes.position, l = r.attributes.uv, h = r.attributes.uv1, u = r.attributes.normal, d = r.groups, f = r.drawRange;
      if (o !== null) if (Array.isArray(a)) for (let g = 0, _ = d.length; g < _; g++) {
        let m = d[g], p = a[m.materialIndex], T = Math.max(m.start, f.start), v = Math.min(o.count, Math.min(m.start + m.count, f.start + f.count));
        for (let S = T, C = v; S < C; S += 3) {
          let R = o.getX(S), w = o.getX(S + 1), E = o.getX(S + 2);
          s = ha(this, p, e, n, l, h, u, R, w, E), s && (s.faceIndex = Math.floor(S / 3), s.face.materialIndex = m.materialIndex, t.push(s));
        }
      }
      else {
        let g = Math.max(0, f.start), _ = Math.min(o.count, f.start + f.count);
        for (let m = g, p = _; m < p; m += 3) {
          let T = o.getX(m), v = o.getX(m + 1), S = o.getX(m + 2);
          s = ha(this, a, e, n, l, h, u, T, v, S), s && (s.faceIndex = Math.floor(m / 3), t.push(s));
        }
      }
      else if (c !== void 0) if (Array.isArray(a)) for (let g = 0, _ = d.length; g < _; g++) {
        let m = d[g], p = a[m.materialIndex], T = Math.max(m.start, f.start), v = Math.min(c.count, Math.min(m.start + m.count, f.start + f.count));
        for (let S = T, C = v; S < C; S += 3) {
          let R = S, w = S + 1, E = S + 2;
          s = ha(this, p, e, n, l, h, u, R, w, E), s && (s.faceIndex = Math.floor(S / 3), s.face.materialIndex = m.materialIndex, t.push(s));
        }
      }
      else {
        let g = Math.max(0, f.start), _ = Math.min(c.count, f.start + f.count);
        for (let m = g, p = _; m < p; m += 3) {
          let T = m, v = m + 1, S = m + 2;
          s = ha(this, a, e, n, l, h, u, T, v, S), s && (s.faceIndex = Math.floor(m / 3), t.push(s));
        }
      }
    }
  };
  function Yd(i, e, t, n, s, r, a, o) {
    let c;
    if (e.side === Ht ? c = n.intersectTriangle(a, r, s, true, o) : c = n.intersectTriangle(s, r, a, e.side === Mn, o), c === null) return null;
    ca.copy(o), ca.applyMatrix4(i.matrixWorld);
    let l = t.ray.origin.distanceTo(ca);
    return l < t.near || l > t.far ? null : { distance: l, point: ca.clone(), object: i };
  }
  function ha(i, e, t, n, s, r, a, o, c, l) {
    i.getVertexPosition(o, ra), i.getVertexPosition(c, aa), i.getVertexPosition(l, oa);
    let h = Yd(i, e, t, n, ra, aa, oa, Th);
    if (h) {
      let u = new F();
      vi.getBarycoord(Th, ra, aa, oa, u), s && (h.uv = vi.getInterpolatedAttribute(s, o, c, l, u, new He())), r && (h.uv1 = vi.getInterpolatedAttribute(r, o, c, l, u, new He())), a && (h.normal = vi.getInterpolatedAttribute(a, o, c, l, u, new F()), h.normal.dot(n.direction) > 0 && h.normal.multiplyScalar(-1));
      let d = { a: o, b: c, c: l, normal: new F(), materialIndex: 0 };
      vi.getNormal(ra, aa, oa, d.normal), h.face = d, h.barycoord = u;
    }
    return h;
  }
  var ys = class i extends Jt {
    constructor(e = 1, t = 1, n = 1, s = 1, r = 1, a = 1) {
      super(), this.type = "BoxGeometry", this.parameters = { width: e, height: t, depth: n, widthSegments: s, heightSegments: r, depthSegments: a };
      let o = this;
      s = Math.floor(s), r = Math.floor(r), a = Math.floor(a);
      let c = [], l = [], h = [], u = [], d = 0, f = 0;
      g("z", "y", "x", -1, -1, n, t, e, a, r, 0), g("z", "y", "x", 1, -1, n, t, -e, a, r, 1), g("x", "z", "y", 1, 1, e, n, t, s, a, 2), g("x", "z", "y", 1, -1, e, n, -t, s, a, 3), g("x", "y", "z", 1, -1, e, t, n, s, r, 4), g("x", "y", "z", -1, -1, e, t, -n, s, r, 5), this.setIndex(c), this.setAttribute("position", new Ct(l, 3)), this.setAttribute("normal", new Ct(h, 3)), this.setAttribute("uv", new Ct(
      u, 2));
      function g(_, m, p, T, v, S, C, R, w, E, x) {
        let M = S / w, P = C / E, N = S / 2, O = C / 2, V = R / 2, X = w + 1, G = E + 1, ie = 0, H = 0, se = new F();
        for (let ue = 0; ue < G; ue++) {
          let ge = ue * P - O;
          for (let Ne = 0; Ne < X; Ne++) {
            let Ke = Ne * M - N;
            se[_] = Ke * T, se[m] = ge * v, se[p] = V, l.push(se.x, se.y, se.z), se[_] = 0, se[m] = 0, se[p] = R > 0 ? 1 : -1, h.push(se.x, se.y, se.z), u.push(Ne / w), u.push(1 - ue / E), ie += 1;
          }
        }
        for (let ue = 0; ue < E; ue++) for (let ge = 0; ge < w; ge++) {
          let Ne = d + ge + X * ue, Ke = d + ge + X * (ue + 1), ot = d + (ge + 1) + X * (ue + 1), Qe = d + (ge + 1) + X * ue;
          c.push(Ne, Ke, Qe), c.push(Ke, ot, Qe), H += 6;
        }
        o.addGroup(f, H, x), f += H, d += ie;
      }
    }
    copy(e) {
      return super.copy(e), this.parameters = Object.assign({}, e.parameters), this;
    }
    static fromJSON(e) {
      return new i(e.width, e.height, e.depth, e.widthSegments, e.heightSegments, e.depthSegments);
    }
  };
  function Wi(i) {
    let e = {};
    for (let t in i) {
      e[t] = {};
      for (let n in i[t]) {
        let s = i[t][n];
        s && (s.isColor || s.isMatrix3 || s.isMatrix4 || s.isVector2 || s.isVector3 || s.isVector4 || s.isTexture || s.isQuaternion) ? s.isRenderTargetTexture ? (console.warn("UniformsUtils: Textures of render targets cannot be cloned via cloneUniforms() or mergeUniforms()."), e[t][n] = null) : e[t][n] = s.clone() : Array.isArray(s) ? e[t][n] = s.slice() : e[t][n] = s;
      }
    }
    return e;
  }
  function Ot(i) {
    let e = {};
    for (let t = 0; t < i.length; t++) {
      let n = Wi(i[t]);
      for (let s in n) e[s] = n[s];
    }
    return e;
  }
  function Zd(i) {
    let e = [];
    for (let t = 0; t < i.length; t++) e.push(i[t].clone());
    return e;
  }
  function hc(i) {
    let e = i.getRenderTarget();
    return e === null ? i.outputColorSpace : e.isXRRenderTarget === true ? e.texture.colorSpace : Ye.workingColorSpace;
  }
  var wu = { clone: Wi, merge: Ot }, Jd = `void main() {
	gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`, Kd = `void main() {
	gl_FragColor = vec4( 1.0, 0.0, 0.0, 1.0 );
}`, Tn = class extends wn {
    constructor(e) {
      super(), this.isShaderMaterial = true, this.type = "ShaderMaterial", this.defines = {}, this.uniforms = {}, this.uniformsGroups = [], this.vertexShader = Jd, this.fragmentShader = Kd, this.linewidth = 1, this.wireframe = false, this.wireframeLinewidth = 1, this.fog = false, this.lights = false, this.clipping = false, this.forceSinglePass = true, this.extensions = { clipCullDistance: false, multiDraw: false },
      this.defaultAttributeValues = { color: [1, 1, 1], uv: [0, 0], uv1: [0, 0] }, this.index0AttributeName = void 0, this.uniformsNeedUpdate = false, this.glslVersion = null, e !== void 0 && this.setValues(e);
    }
    copy(e) {
      return super.copy(e), this.fragmentShader = e.fragmentShader, this.vertexShader = e.vertexShader, this.uniforms = Wi(e.uniforms), this.uniformsGroups = Zd(e.uniformsGroups), this.defines = Object.assign({}, e.defines), this.wireframe = e.wireframe, this.wireframeLinewidth = e.wireframeLinewidth, this.fog = e.fog, this.lights = e.lights, this.clipping = e.clipping, this.extensions = Object.assign(
      {}, e.extensions), this.glslVersion = e.glslVersion, this;
    }
    toJSON(e) {
      let t = super.toJSON(e);
      t.glslVersion = this.glslVersion, t.uniforms = {};
      for (let s in this.uniforms) {
        let a = this.uniforms[s].value;
        a && a.isTexture ? t.uniforms[s] = { type: "t", value: a.toJSON(e).uuid } : a && a.isColor ? t.uniforms[s] = { type: "c", value: a.getHex() } : a && a.isVector2 ? t.uniforms[s] = { type: "v2", value: a.toArray() } : a && a.isVector3 ? t.uniforms[s] = { type: "v3", value: a.toArray() } : a && a.isVector4 ? t.uniforms[s] = { type: "v4", value: a.toArray() } : a && a.isMatrix3 ? t.uniforms[s] =
        { type: "m3", value: a.toArray() } : a && a.isMatrix4 ? t.uniforms[s] = { type: "m4", value: a.toArray() } : t.uniforms[s] = { value: a };
      }
      Object.keys(this.defines).length > 0 && (t.defines = this.defines), t.vertexShader = this.vertexShader, t.fragmentShader = this.fragmentShader, t.lights = this.lights, t.clipping = this.clipping;
      let n = {};
      for (let s in this.extensions) this.extensions[s] === true && (n[s] = true);
      return Object.keys(n).length > 0 && (t.extensions = n), t;
    }
  }, cr = class extends It {
    constructor() {
      super(), this.isCamera = true, this.type = "Camera", this.matrixWorldInverse = new st(), this.projectionMatrix = new st(), this.projectionMatrixInverse = new st(), this.coordinateSystem = bn, this._reversedDepth = false;
    }
    get reversedDepth() {
      return this._reversedDepth;
    }
    copy(e, t) {
      return super.copy(e, t), this.matrixWorldInverse.copy(e.matrixWorldInverse), this.projectionMatrix.copy(e.projectionMatrix), this.projectionMatrixInverse.copy(e.projectionMatrixInverse), this.coordinateSystem = e.coordinateSystem, this;
    }
    getWorldDirection(e) {
      return super.getWorldDirection(e).negate();
    }
    updateMatrixWorld(e) {
      super.updateMatrixWorld(e), this.matrixWorldInverse.copy(this.matrixWorld).invert();
    }
    updateWorldMatrix(e, t) {
      super.updateWorldMatrix(e, t), this.matrixWorldInverse.copy(this.matrixWorld).invert();
    }
    clone() {
      return new this.constructor().copy(this);
    }
  }, _i = new F(), Eh = new He(), Ah = new He(), Nt = class extends cr {
    constructor(e = 50, t = 1, n = 0.1, s = 2e3) {
      super(), this.isPerspectiveCamera = true, this.type = "PerspectiveCamera", this.fov = e, this.zoom = 1, this.near = n, this.far = s, this.focus = 10, this.aspect = t, this.view = null, this.filmGauge = 35, this.filmOffset = 0, this.updateProjectionMatrix();
    }
    copy(e, t) {
      return super.copy(e, t), this.fov = e.fov, this.zoom = e.zoom, this.near = e.near, this.far = e.far, this.focus = e.focus, this.aspect = e.aspect, this.view = e.view === null ? null : Object.assign({}, e.view), this.filmGauge = e.filmGauge, this.filmOffset = e.filmOffset, this;
    }
    setFocalLength(e) {
      let t = 0.5 * this.getFilmHeight() / e;
      this.fov = Sa * 2 * Math.atan(t), this.updateProjectionMatrix();
    }
    getFocalLength() {
      let e = Math.tan(fl * 0.5 * this.fov);
      return 0.5 * this.getFilmHeight() / e;
    }
    getEffectiveFOV() {
      return Sa * 2 * Math.atan(Math.tan(fl * 0.5 * this.fov) / this.zoom);
    }
    getFilmWidth() {
      return this.filmGauge * Math.min(this.aspect, 1);
    }
    getFilmHeight() {
      return this.filmGauge / Math.max(this.aspect, 1);
    }
    getViewBounds(e, t, n) {
      _i.set(-1, -1, 0.5).applyMatrix4(this.projectionMatrixInverse), t.set(_i.x, _i.y).multiplyScalar(-e / _i.z), _i.set(1, 1, 0.5).applyMatrix4(this.projectionMatrixInverse), n.set(_i.x, _i.y).multiplyScalar(-e / _i.z);
    }
    getViewSize(e, t) {
      return this.getViewBounds(e, Eh, Ah), t.subVectors(Ah, Eh);
    }
    setViewOffset(e, t, n, s, r, a) {
      this.aspect = e / t, this.view === null && (this.view = { enabled: true, fullWidth: 1, fullHeight: 1, offsetX: 0, offsetY: 0, width: 1, height: 1 }), this.view.enabled = true, this.view.fullWidth = e, this.view.fullHeight = t, this.view.offsetX = n, this.view.offsetY = s, this.view.width = r, this.view.height = a, this.updateProjectionMatrix();
    }
    clearViewOffset() {
      this.view !== null && (this.view.enabled = false), this.updateProjectionMatrix();
    }
    updateProjectionMatrix() {
      let e = this.near, t = e * Math.tan(fl * 0.5 * this.fov) / this.zoom, n = 2 * t, s = this.aspect * n, r = -0.5 * s, a = this.view;
      if (this.view !== null && this.view.enabled) {
        let c = a.fullWidth, l = a.fullHeight;
        r += a.offsetX * s / c, t -= a.offsetY * n / l, s *= a.width / c, n *= a.height / l;
      }
      let o = this.filmOffset;
      o !== 0 && (r += e * o / this.getFilmWidth()), this.projectionMatrix.makePerspective(r, r + s, t, t - n, e, this.far, this.coordinateSystem, this.reversedDepth), this.projectionMatrixInverse.copy(this.projectionMatrix).invert();
    }
    toJSON(e) {
      let t = super.toJSON(e);
      return t.object.fov = this.fov, t.object.zoom = this.zoom, t.object.near = this.near, t.object.far = this.far, t.object.focus = this.focus, t.object.aspect = this.aspect, this.view !== null && (t.object.view = Object.assign({}, this.view)), t.object.filmGauge = this.filmGauge, t.object.filmOffset = this.filmOffset, t;
    }
  }, ds = -90, fs = 1, Aa = class extends It {
    constructor(e, t, n) {
      super(), this.type = "CubeCamera", this.renderTarget = n, this.coordinateSystem = null, this.activeMipmapLevel = 0;
      let s = new Nt(ds, fs, e, t);
      s.layers = this.layers, this.add(s);
      let r = new Nt(ds, fs, e, t);
      r.layers = this.layers, this.add(r);
      let a = new Nt(ds, fs, e, t);
      a.layers = this.layers, this.add(a);
      let o = new Nt(ds, fs, e, t);
      o.layers = this.layers, this.add(o);
      let c = new Nt(ds, fs, e, t);
      c.layers = this.layers, this.add(c);
      let l = new Nt(ds, fs, e, t);
      l.layers = this.layers, this.add(l);
    }
    updateCoordinateSystem() {
      let e = this.coordinateSystem, t = this.children.concat(), [n, s, r, a, o, c] = t;
      for (let l of t) this.remove(l);
      if (e === bn) n.up.set(0, 1, 0), n.lookAt(1, 0, 0), s.up.set(0, 1, 0), s.lookAt(-1, 0, 0), r.up.set(0, 0, -1), r.lookAt(0, 1, 0), a.up.set(0, 0, 1), a.lookAt(0, -1, 0), o.up.set(0, 1, 0), o.lookAt(0, 0, 1), c.up.set(0, 1, 0), c.lookAt(0, 0, -1);
      else if (e === nr) n.up.set(0, -1, 0), n.lookAt(-1, 0, 0), s.up.set(0, -1, 0), s.lookAt(1, 0, 0), r.up.set(0, 0, 1), r.lookAt(0, 1, 0), a.up.set(0, 0, -1), a.lookAt(0, -1, 0), o.up.set(0, -1, 0), o.lookAt(0, 0, 1), c.up.set(0, -1, 0), c.lookAt(0, 0, -1);
      else throw new Error("THREE.CubeCamera.updateCoordinateSystem(): Invalid coordinate system: " + e);
      for (let l of t) this.add(l), l.updateMatrixWorld();
    }
    update(e, t) {
      this.parent === null && this.updateMatrixWorld();
      let { renderTarget: n, activeMipmapLevel: s } = this;
      this.coordinateSystem !== e.coordinateSystem && (this.coordinateSystem = e.coordinateSystem, this.updateCoordinateSystem());
      let [r, a, o, c, l, h] = this.children, u = e.getRenderTarget(), d = e.getActiveCubeFace(), f = e.getActiveMipmapLevel(), g = e.xr.enabled;
      e.xr.enabled = false;
      let _ = n.texture.generateMipmaps;
      n.texture.generateMipmaps = false, e.setRenderTarget(n, 0, s), e.render(t, r), e.setRenderTarget(n, 1, s), e.render(t, a), e.setRenderTarget(n, 2, s), e.render(t, o), e.setRenderTarget(n, 3, s), e.render(t, c), e.setRenderTarget(n, 4, s), e.render(t, l), n.texture.generateMipmaps = _, e.setRenderTarget(n, 5, s), e.render(t, h), e.setRenderTarget(u, d, f), e.xr.enabled = g, n.texture.needsPMREMUpdate =
      true;
    }
  }, hr = class extends Vt {
    constructor(e = [], t = Hi, n, s, r, a, o, c, l, h) {
      super(e, t, n, s, r, a, o, c, l, h), this.isCubeTexture = true, this.flipY = false;
    }
    get images() {
      return this.image;
    }
    set images(e) {
      this.image = e;
    }
  }, Ra = class extends On {
    constructor(e = 1, t = {}) {
      super(e, e, t), this.isWebGLCubeRenderTarget = true;
      let n = { width: e, height: e, depth: 1 }, s = [n, n, n, n, n, n];
      this.texture = new hr(s), this._setTextureOptions(t), this.texture.isRenderTargetTexture = true;
    }
    fromEquirectangularTexture(e, t) {
      this.texture.type = t.type, this.texture.colorSpace = t.colorSpace, this.texture.generateMipmaps = t.generateMipmaps, this.texture.minFilter = t.minFilter, this.texture.magFilter = t.magFilter;
      let n = { uniforms: { tEquirect: { value: null } }, vertexShader: `

				varying vec3 vWorldDirection;

				vec3 transformDirection( in vec3 dir, in mat4 matrix ) {

					return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );

				}

				void main() {

					vWorldDirection = transformDirection( position, modelMatrix );

					#include <begin_vertex>
					#include <project_vertex>

				}
			`, fragmentShader: `

				uniform sampler2D tEquirect;

				varying vec3 vWorldDirection;

				#include <common>

				void main() {

					vec3 direction = normalize( vWorldDirection );

					vec2 sampleUV = equirectUv( direction );

					gl_FragColor = texture2D( tEquirect, sampleUV );

				}
			` }, s = new ys(5, 5, 5), r = new Tn({ name: "CubemapFromEquirect", uniforms: Wi(n.uniforms), vertexShader: n.vertexShader, fragmentShader: n.fragmentShader, side: Ht, blending: ii });
      r.uniforms.tEquirect.value = t;
      let a = new yt(s, r), o = t.minFilter;
      return t.minFilter === Si && (t.minFilter = Sn), new Aa(1, 10, this).update(e, a), t.minFilter = o, a.geometry.dispose(), a.material.dispose(), this;
    }
    clear(e, t = true, n = true, s = true) {
      let r = e.getRenderTarget();
      for (let a = 0; a < 6; a++) e.setRenderTarget(this, a), e.clear(t, n, s);
      e.setRenderTarget(r);
    }
  }, mn = class extends It {
    constructor() {
      super(), this.isGroup = true, this.type = "Group";
    }
  }, jd = { type: "move" }, xs = class {
    constructor() {
      this._targetRay = null, this._grip = null, this._hand = null;
    }
    getHandSpace() {
      return this._hand === null && (this._hand = new mn(), this._hand.matrixAutoUpdate = false, this._hand.visible = false, this._hand.joints = {}, this._hand.inputState = { pinching: false }), this._hand;
    }
    getTargetRaySpace() {
      return this._targetRay === null && (this._targetRay = new mn(), this._targetRay.matrixAutoUpdate = false, this._targetRay.visible = false, this._targetRay.hasLinearVelocity = false, this._targetRay.linearVelocity = new F(), this._targetRay.hasAngularVelocity = false, this._targetRay.angularVelocity = new F()), this._targetRay;
    }
    getGripSpace() {
      return this._grip === null && (this._grip = new mn(), this._grip.matrixAutoUpdate = false, this._grip.visible = false, this._grip.hasLinearVelocity = false, this._grip.linearVelocity = new F(), this._grip.hasAngularVelocity = false, this._grip.angularVelocity = new F()), this._grip;
    }
    dispatchEvent(e) {
      return this._targetRay !== null && this._targetRay.dispatchEvent(e), this._grip !== null && this._grip.dispatchEvent(e), this._hand !== null && this._hand.dispatchEvent(e), this;
    }
    connect(e) {
      if (e && e.hand) {
        let t = this._hand;
        if (t) for (let n of e.hand.values()) this._getHandJoint(t, n);
      }
      return this.dispatchEvent({ type: "connected", data: e }), this;
    }
    disconnect(e) {
      return this.dispatchEvent({ type: "disconnected", data: e }), this._targetRay !== null && (this._targetRay.visible = false), this._grip !== null && (this._grip.visible = false), this._hand !== null && (this._hand.visible = false), this;
    }
    update(e, t, n) {
      let s = null, r = null, a = null, o = this._targetRay, c = this._grip, l = this._hand;
      if (e && t.session.visibilityState !== "visible-blurred") {
        if (l && e.hand) {
          a = true;
          for (let _ of e.hand.values()) {
            let m = t.getJointPose(_, n), p = this._getHandJoint(l, _);
            m !== null && (p.matrix.fromArray(m.transform.matrix), p.matrix.decompose(p.position, p.rotation, p.scale), p.matrixWorldNeedsUpdate = true, p.jointRadius = m.radius), p.visible = m !== null;
          }
          let h = l.joints["index-finger-tip"], u = l.joints["thumb-tip"], d = h.position.distanceTo(u.position), f = 0.02, g = 5e-3;
          l.inputState.pinching && d > f + g ? (l.inputState.pinching = false, this.dispatchEvent({ type: "pinchend", handedness: e.handedness, target: this })) : !l.inputState.pinching && d <= f - g && (l.inputState.pinching = true, this.dispatchEvent({ type: "pinchstart", handedness: e.handedness, target: this }));
        } else c !== null && e.gripSpace && (r = t.getPose(e.gripSpace, n), r !== null && (c.matrix.fromArray(r.transform.matrix), c.matrix.decompose(c.position, c.rotation, c.scale), c.matrixWorldNeedsUpdate = true, r.linearVelocity ? (c.hasLinearVelocity = true, c.linearVelocity.copy(r.linearVelocity)) : c.hasLinearVelocity = false, r.angularVelocity ? (c.hasAngularVelocity = true, c.angularVelocity.
        copy(r.angularVelocity)) : c.hasAngularVelocity = false));
        o !== null && (s = t.getPose(e.targetRaySpace, n), s === null && r !== null && (s = r), s !== null && (o.matrix.fromArray(s.transform.matrix), o.matrix.decompose(o.position, o.rotation, o.scale), o.matrixWorldNeedsUpdate = true, s.linearVelocity ? (o.hasLinearVelocity = true, o.linearVelocity.copy(s.linearVelocity)) : o.hasLinearVelocity = false, s.angularVelocity ? (o.hasAngularVelocity =
        true, o.angularVelocity.copy(s.angularVelocity)) : o.hasAngularVelocity = false, this.dispatchEvent(jd)));
      }
      return o !== null && (o.visible = s !== null), c !== null && (c.visible = r !== null), l !== null && (l.visible = a !== null), this;
    }
    _getHandJoint(e, t) {
      if (e.joints[t.jointName] === void 0) {
        let n = new mn();
        n.matrixAutoUpdate = false, n.visible = false, e.joints[t.jointName] = n, e.add(n);
      }
      return e.joints[t.jointName];
    }
  }, ur = class i {
    constructor(e, t = 25e-5) {
      this.isFogExp2 = true, this.name = "", this.color = new Ce(e), this.density = t;
    }
    clone() {
      return new i(this.color, this.density);
    }
    toJSON() {
      return { type: "FogExp2", name: this.name, color: this.color.getHex(), density: this.density };
    }
  };
  var dr = class extends It {
    constructor() {
      super(), this.isScene = true, this.type = "Scene", this.background = null, this.environment = null, this.fog = null, this.backgroundBlurriness = 0, this.backgroundIntensity = 1, this.backgroundRotation = new an(), this.environmentIntensity = 1, this.environmentRotation = new an(), this.overrideMaterial = null, typeof __THREE_DEVTOOLS__ < "u" && __THREE_DEVTOOLS__.dispatchEvent(new CustomEvent(
      "observe", { detail: this }));
    }
    copy(e, t) {
      return super.copy(e, t), e.background !== null && (this.background = e.background.clone()), e.environment !== null && (this.environment = e.environment.clone()), e.fog !== null && (this.fog = e.fog.clone()), this.backgroundBlurriness = e.backgroundBlurriness, this.backgroundIntensity = e.backgroundIntensity, this.backgroundRotation.copy(e.backgroundRotation), this.environmentIntensity = e.environmentIntensity,
      this.environmentRotation.copy(e.environmentRotation), e.overrideMaterial !== null && (this.overrideMaterial = e.overrideMaterial.clone()), this.matrixAutoUpdate = e.matrixAutoUpdate, this;
    }
    toJSON(e) {
      let t = super.toJSON(e);
      return this.fog !== null && (t.object.fog = this.fog.toJSON()), this.backgroundBlurriness > 0 && (t.object.backgroundBlurriness = this.backgroundBlurriness), this.backgroundIntensity !== 1 && (t.object.backgroundIntensity = this.backgroundIntensity), t.object.backgroundRotation = this.backgroundRotation.toArray(), this.environmentIntensity !== 1 && (t.object.environmentIntensity = this.environmentIntensity),
      t.object.environmentRotation = this.environmentRotation.toArray(), t;
    }
  };
  var Ca = class extends Vt {
    constructor(e = null, t = 1, n = 1, s, r, a, o, c, l = Zt, h = Zt, u, d) {
      super(null, a, o, c, l, h, s, r, u, d), this.isDataTexture = true, this.image = { data: e, width: t, height: n }, this.generateMipmaps = false, this.flipY = false, this.unpackAlignment = 1;
    }
  };
  var fr = class extends Yt {
    constructor(e, t, n, s = 1) {
      super(e, t, n), this.isInstancedBufferAttribute = true, this.meshPerAttribute = s;
    }
    copy(e) {
      return super.copy(e), this.meshPerAttribute = e.meshPerAttribute, this;
    }
    toJSON() {
      let e = super.toJSON();
      return e.meshPerAttribute = this.meshPerAttribute, e.isInstancedBufferAttribute = true, e;
    }
  }, ps = new st(), Rh = new st(), ua = [], Ch = new Bn(), Qd = new st(), js = new yt(), Qs = new ti(), bs = class extends yt {
    constructor(e, t, n) {
      super(e, t), this.isInstancedMesh = true, this.instanceMatrix = new fr(new Float32Array(n * 16), 16), this.instanceColor = null, this.morphTexture = null, this.count = n, this.boundingBox = null, this.boundingSphere = null;
      for (let s = 0; s < n; s++) this.setMatrixAt(s, Qd);
    }
    computeBoundingBox() {
      let e = this.geometry, t = this.count;
      this.boundingBox === null && (this.boundingBox = new Bn()), e.boundingBox === null && e.computeBoundingBox(), this.boundingBox.makeEmpty();
      for (let n = 0; n < t; n++) this.getMatrixAt(n, ps), Ch.copy(e.boundingBox).applyMatrix4(ps), this.boundingBox.union(Ch);
    }
    computeBoundingSphere() {
      let e = this.geometry, t = this.count;
      this.boundingSphere === null && (this.boundingSphere = new ti()), e.boundingSphere === null && e.computeBoundingSphere(), this.boundingSphere.makeEmpty();
      for (let n = 0; n < t; n++) this.getMatrixAt(n, ps), Qs.copy(e.boundingSphere).applyMatrix4(ps), this.boundingSphere.union(Qs);
    }
    copy(e, t) {
      return super.copy(e, t), this.instanceMatrix.copy(e.instanceMatrix), e.morphTexture !== null && (this.morphTexture = e.morphTexture.clone()), e.instanceColor !== null && (this.instanceColor = e.instanceColor.clone()), this.count = e.count, e.boundingBox !== null && (this.boundingBox = e.boundingBox.clone()), e.boundingSphere !== null && (this.boundingSphere = e.boundingSphere.clone()), this;
    }
    getColorAt(e, t) {
      t.fromArray(this.instanceColor.array, e * 3);
    }
    getMatrixAt(e, t) {
      t.fromArray(this.instanceMatrix.array, e * 16);
    }
    getMorphAt(e, t) {
      let n = t.morphTargetInfluences, s = this.morphTexture.source.data.data, r = n.length + 1, a = e * r + 1;
      for (let o = 0; o < n.length; o++) n[o] = s[a + o];
    }
    raycast(e, t) {
      let n = this.matrixWorld, s = this.count;
      if (js.geometry = this.geometry, js.material = this.material, js.material !== void 0 && (this.boundingSphere === null && this.computeBoundingSphere(), Qs.copy(this.boundingSphere), Qs.applyMatrix4(n), e.ray.intersectsSphere(Qs) !== false)) for (let r = 0; r < s; r++) {
        this.getMatrixAt(r, ps), Rh.multiplyMatrices(n, ps), js.matrixWorld = Rh, js.raycast(e, ua);
        for (let a = 0, o = ua.length; a < o; a++) {
          let c = ua[a];
          c.instanceId = r, c.object = this, t.push(c);
        }
        ua.length = 0;
      }
    }
    setColorAt(e, t) {
      this.instanceColor === null && (this.instanceColor = new fr(new Float32Array(this.instanceMatrix.count * 3).fill(1), 3)), t.toArray(this.instanceColor.array, e * 3);
    }
    setMatrixAt(e, t) {
      t.toArray(this.instanceMatrix.array, e * 16);
    }
    setMorphAt(e, t) {
      let n = t.morphTargetInfluences, s = n.length + 1;
      this.morphTexture === null && (this.morphTexture = new Ca(new Float32Array(s * this.count), s, this.count, no, An));
      let r = this.morphTexture.source.data.data, a = 0;
      for (let l = 0; l < n.length; l++) a += n[l];
      let o = this.geometry.morphTargetsRelative ? 1 : 1 - a, c = s * e;
      r[c] = o, r.set(n, c + 1);
    }
    updateMorphTargets() {
    }
    dispose() {
      this.dispatchEvent({ type: "dispose" }), this.morphTexture !== null && (this.morphTexture.dispose(), this.morphTexture = null);
    }
  }, Nl = new F(), ef = new F(), tf = new Oe(), Fn = class {
    constructor(e = new F(1, 0, 0), t = 0) {
      this.isPlane = true, this.normal = e, this.constant = t;
    }
    set(e, t) {
      return this.normal.copy(e), this.constant = t, this;
    }
    setComponents(e, t, n, s) {
      return this.normal.set(e, t, n), this.constant = s, this;
    }
    setFromNormalAndCoplanarPoint(e, t) {
      return this.normal.copy(e), this.constant = -t.dot(this.normal), this;
    }
    setFromCoplanarPoints(e, t, n) {
      let s = Nl.subVectors(n, t).cross(ef.subVectors(e, t)).normalize();
      return this.setFromNormalAndCoplanarPoint(s, e), this;
    }
    copy(e) {
      return this.normal.copy(e.normal), this.constant = e.constant, this;
    }
    normalize() {
      let e = 1 / this.normal.length();
      return this.normal.multiplyScalar(e), this.constant *= e, this;
    }
    negate() {
      return this.constant *= -1, this.normal.negate(), this;
    }
    distanceToPoint(e) {
      return this.normal.dot(e) + this.constant;
    }
    distanceToSphere(e) {
      return this.distanceToPoint(e.center) - e.radius;
    }
    projectPoint(e, t) {
      return t.copy(e).addScaledVector(this.normal, -this.distanceToPoint(e));
    }
    intersectLine(e, t) {
      let n = e.delta(Nl), s = this.normal.dot(n);
      if (s === 0) return this.distanceToPoint(e.start) === 0 ? t.copy(e.start) : null;
      let r = -(e.start.dot(this.normal) + this.constant) / s;
      return r < 0 || r > 1 ? null : t.copy(e.start).addScaledVector(n, r);
    }
    intersectsLine(e) {
      let t = this.distanceToPoint(e.start), n = this.distanceToPoint(e.end);
      return t < 0 && n > 0 || n < 0 && t > 0;
    }
    intersectsBox(e) {
      return e.intersectsPlane(this);
    }
    intersectsSphere(e) {
      return e.intersectsPlane(this);
    }
    coplanarPoint(e) {
      return e.copy(this.normal).multiplyScalar(-this.constant);
    }
    applyMatrix4(e, t) {
      let n = t || tf.getNormalMatrix(e), s = this.coplanarPoint(Nl).applyMatrix4(e), r = this.normal.applyMatrix3(n).normalize();
      return this.constant = -s.dot(r), this;
    }
    translate(e) {
      return this.constant -= e.dot(this.normal), this;
    }
    equals(e) {
      return e.normal.equals(this.normal) && e.constant === this.constant;
    }
    clone() {
      return new this.constructor().copy(this);
    }
  }, Ni = new ti(), nf = new He(0.5, 0.5), da = new F(), Ms = class {
    constructor(e = new Fn(), t = new Fn(), n = new Fn(), s = new Fn(), r = new Fn(), a = new Fn()) {
      this.planes = [e, t, n, s, r, a];
    }
    set(e, t, n, s, r, a) {
      let o = this.planes;
      return o[0].copy(e), o[1].copy(t), o[2].copy(n), o[3].copy(s), o[4].copy(r), o[5].copy(a), this;
    }
    copy(e) {
      let t = this.planes;
      for (let n = 0; n < 6; n++) t[n].copy(e.planes[n]);
      return this;
    }
    setFromProjectionMatrix(e, t = bn, n = false) {
      let s = this.planes, r = e.elements, a = r[0], o = r[1], c = r[2], l = r[3], h = r[4], u = r[5], d = r[6], f = r[7], g = r[8], _ = r[9], m = r[10], p = r[11], T = r[12], v = r[13], S = r[14], C = r[15];
      if (s[0].setComponents(l - a, f - h, p - g, C - T).normalize(), s[1].setComponents(l + a, f + h, p + g, C + T).normalize(), s[2].setComponents(l + o, f + u, p + _, C + v).normalize(), s[3].setComponents(l - o, f - u, p - _, C - v).normalize(), n) s[4].setComponents(c, d, m, S).normalize(), s[5].setComponents(l - c, f - d, p - m, C - S).normalize();
      else if (s[4].setComponents(l - c, f - d, p - m, C - S).normalize(), t === bn) s[5].setComponents(l + c, f + d, p + m, C + S).normalize();
      else if (t === nr) s[5].setComponents(c, d, m, S).normalize();
      else throw new Error("THREE.Frustum.setFromProjectionMatrix(): Invalid coordinate system: " + t);
      return this;
    }
    intersectsObject(e) {
      if (e.boundingSphere !== void 0) e.boundingSphere === null && e.computeBoundingSphere(), Ni.copy(e.boundingSphere).applyMatrix4(e.matrixWorld);
      else {
        let t = e.geometry;
        t.boundingSphere === null && t.computeBoundingSphere(), Ni.copy(t.boundingSphere).applyMatrix4(e.matrixWorld);
      }
      return this.intersectsSphere(Ni);
    }
    intersectsSprite(e) {
      Ni.center.set(0, 0, 0);
      let t = nf.distanceTo(e.center);
      return Ni.radius = 0.7071067811865476 + t, Ni.applyMatrix4(e.matrixWorld), this.intersectsSphere(Ni);
    }
    intersectsSphere(e) {
      let t = this.planes, n = e.center, s = -e.radius;
      for (let r = 0; r < 6; r++) if (t[r].distanceToPoint(n) < s) return false;
      return true;
    }
    intersectsBox(e) {
      let t = this.planes;
      for (let n = 0; n < 6; n++) {
        let s = t[n];
        if (da.x = s.normal.x > 0 ? e.max.x : e.min.x, da.y = s.normal.y > 0 ? e.max.y : e.min.y, da.z = s.normal.z > 0 ? e.max.z : e.min.z, s.distanceToPoint(da) < 0) return false;
      }
      return true;
    }
    containsPoint(e) {
      let t = this.planes;
      for (let n = 0; n < 6; n++) if (t[n].distanceToPoint(e) < 0) return false;
      return true;
    }
    clone() {
      return new this.constructor().copy(this);
    }
  };
  var Ss = class extends wn {
    constructor(e) {
      super(), this.isPointsMaterial = true, this.type = "PointsMaterial", this.color = new Ce(16777215), this.map = null, this.alphaMap = null, this.size = 1, this.sizeAttenuation = true, this.fog = true, this.setValues(e);
    }
    copy(e) {
      return super.copy(e), this.color.copy(e.color), this.map = e.map, this.alphaMap = e.alphaMap, this.size = e.size, this.sizeAttenuation = e.sizeAttenuation, this.fog = e.fog, this;
    }
  }, Ih = new st(), Xl = new rr(), fa = new ti(), pa = new F(), pr = class extends It {
    constructor(e = new Jt(), t = new Ss()) {
      super(), this.isPoints = true, this.type = "Points", this.geometry = e, this.material = t, this.morphTargetDictionary = void 0, this.morphTargetInfluences = void 0, this.updateMorphTargets();
    }
    copy(e, t) {
      return super.copy(e, t), this.material = Array.isArray(e.material) ? e.material.slice() : e.material, this.geometry = e.geometry, this;
    }
    raycast(e, t) {
      let n = this.geometry, s = this.matrixWorld, r = e.params.Points.threshold, a = n.drawRange;
      if (n.boundingSphere === null && n.computeBoundingSphere(), fa.copy(n.boundingSphere), fa.applyMatrix4(s), fa.radius += r, e.ray.intersectsSphere(fa) === false) return;
      Ih.copy(s).invert(), Xl.copy(e.ray).applyMatrix4(Ih);
      let o = r / ((this.scale.x + this.scale.y + this.scale.z) / 3), c = o * o, l = n.index, u = n.attributes.position;
      if (l !== null) {
        let d = Math.max(0, a.start), f = Math.min(l.count, a.start + a.count);
        for (let g = d, _ = f; g < _; g++) {
          let m = l.getX(g);
          pa.fromBufferAttribute(u, m), Ph(pa, m, c, s, e, t, this);
        }
      } else {
        let d = Math.max(0, a.start), f = Math.min(u.count, a.start + a.count);
        for (let g = d, _ = f; g < _; g++) pa.fromBufferAttribute(u, g), Ph(pa, g, c, s, e, t, this);
      }
    }
    updateMorphTargets() {
      let t = this.geometry.morphAttributes, n = Object.keys(t);
      if (n.length > 0) {
        let s = t[n[0]];
        if (s !== void 0) {
          this.morphTargetInfluences = [], this.morphTargetDictionary = {};
          for (let r = 0, a = s.length; r < a; r++) {
            let o = s[r].name || String(r);
            this.morphTargetInfluences.push(0), this.morphTargetDictionary[o] = r;
          }
        }
      }
    }
  };
  function Ph(i, e, t, n, s, r, a) {
    let o = Xl.distanceSqToPoint(i);
    if (o < t) {
      let c = new F();
      Xl.closestPointToPoint(i, c), c.applyMatrix4(n);
      let l = s.ray.origin.distanceTo(c);
      if (l < s.near || l > s.far) return;
      r.push({ distance: l, distanceToRay: Math.sqrt(o), point: c, index: e, face: null, faceIndex: null, barycoord: null, object: a });
    }
  }
  var ki = class extends Vt {
    constructor(e, t, n, s, r, a, o, c, l) {
      super(e, t, n, s, r, a, o, c, l), this.isCanvasTexture = true, this.needsUpdate = true;
    }
  }, mr = class extends Vt {
    constructor(e, t, n = wi, s, r, a, o = Zt, c = Zt, l, h = gs, u = 1) {
      if (h !== gs && h !== Cs) throw new Error("DepthTexture format must be either THREE.DepthFormat or THREE.DepthStencilFormat");
      let d = { width: e, height: t, depth: u };
      super(d, s, r, a, o, c, h, n, l), this.isDepthTexture = true, this.flipY = false, this.generateMipmaps = false, this.compareFunction = null;
    }
    copy(e) {
      return super.copy(e), this.source = new vs(Object.assign({}, e.image)), this.compareFunction = e.compareFunction, this;
    }
    toJSON(e) {
      let t = super.toJSON(e);
      return this.compareFunction !== null && (t.compareFunction = this.compareFunction), t;
    }
  }, gr = class extends Vt {
    constructor(e = null) {
      super(), this.sourceTexture = e, this.isExternalTexture = true;
    }
    copy(e) {
      return super.copy(e), this.sourceTexture = e.sourceTexture, this;
    }
  };
  var _r = class i extends Jt {
    constructor(e = 1, t = 1, n = 1, s = 32, r = 1, a = false, o = 0, c = Math.PI * 2) {
      super(), this.type = "CylinderGeometry", this.parameters = { radiusTop: e, radiusBottom: t, height: n, radialSegments: s, heightSegments: r, openEnded: a, thetaStart: o, thetaLength: c };
      let l = this;
      s = Math.floor(s), r = Math.floor(r);
      let h = [], u = [], d = [], f = [], g = 0, _ = [], m = n / 2, p = 0;
      T(), a === false && (e > 0 && v(true), t > 0 && v(false)), this.setIndex(h), this.setAttribute("position", new Ct(u, 3)), this.setAttribute("normal", new Ct(d, 3)), this.setAttribute("uv", new Ct(f, 2));
      function T() {
        let S = new F(), C = new F(), R = 0, w = (t - e) / n;
        for (let E = 0; E <= r; E++) {
          let x = [], M = E / r, P = M * (t - e) + e;
          for (let N = 0; N <= s; N++) {
            let O = N / s, V = O * c + o, X = Math.sin(V), G = Math.cos(V);
            C.x = P * X, C.y = -M * n + m, C.z = P * G, u.push(C.x, C.y, C.z), S.set(X, w, G).normalize(), d.push(S.x, S.y, S.z), f.push(O, 1 - M), x.push(g++);
          }
          _.push(x);
        }
        for (let E = 0; E < s; E++) for (let x = 0; x < r; x++) {
          let M = _[x][E], P = _[x + 1][E], N = _[x + 1][E + 1], O = _[x][E + 1];
          (e > 0 || x !== 0) && (h.push(M, P, O), R += 3), (t > 0 || x !== r - 1) && (h.push(P, N, O), R += 3);
        }
        l.addGroup(p, R, 0), p += R;
      }
      function v(S) {
        let C = g, R = new He(), w = new F(), E = 0, x = S === true ? e : t, M = S === true ? 1 : -1;
        for (let N = 1; N <= s; N++) u.push(0, m * M, 0), d.push(0, M, 0), f.push(0.5, 0.5), g++;
        let P = g;
        for (let N = 0; N <= s; N++) {
          let V = N / s * c + o, X = Math.cos(V), G = Math.sin(V);
          w.x = x * G, w.y = m * M, w.z = x * X, u.push(w.x, w.y, w.z), d.push(0, M, 0), R.x = X * 0.5 + 0.5, R.y = G * 0.5 * M + 0.5, f.push(R.x, R.y), g++;
        }
        for (let N = 0; N < s; N++) {
          let O = C + N, V = P + N;
          S === true ? h.push(V, V + 1, O) : h.push(V + 1, V, O), E += 3;
        }
        l.addGroup(p, E, S === true ? 1 : 2), p += E;
      }
    }
    copy(e) {
      return super.copy(e), this.parameters = Object.assign({}, e.parameters), this;
    }
    static fromJSON(e) {
      return new i(e.radiusTop, e.radiusBottom, e.height, e.radialSegments, e.heightSegments, e.openEnded, e.thetaStart, e.thetaLength);
    }
  };
  var Ia = class {
    constructor() {
      this.type = "Curve", this.arcLengthDivisions = 200, this.needsUpdate = false, this.cacheArcLengths = null;
    }
    getPoint() {
      console.warn("THREE.Curve: .getPoint() not implemented.");
    }
    getPointAt(e, t) {
      let n = this.getUtoTmapping(e);
      return this.getPoint(n, t);
    }
    getPoints(e = 5) {
      let t = [];
      for (let n = 0; n <= e; n++) t.push(this.getPoint(n / e));
      return t;
    }
    getSpacedPoints(e = 5) {
      let t = [];
      for (let n = 0; n <= e; n++) t.push(this.getPointAt(n / e));
      return t;
    }
    getLength() {
      let e = this.getLengths();
      return e[e.length - 1];
    }
    getLengths(e = this.arcLengthDivisions) {
      if (this.cacheArcLengths && this.cacheArcLengths.length === e + 1 && !this.needsUpdate) return this.cacheArcLengths;
      this.needsUpdate = false;
      let t = [], n, s = this.getPoint(0), r = 0;
      t.push(0);
      for (let a = 1; a <= e; a++) n = this.getPoint(a / e), r += n.distanceTo(s), t.push(r), s = n;
      return this.cacheArcLengths = t, t;
    }
    updateArcLengths() {
      this.needsUpdate = true, this.getLengths();
    }
    getUtoTmapping(e, t = null) {
      let n = this.getLengths(), s = 0, r = n.length, a;
      t ? a = t : a = e * n[r - 1];
      let o = 0, c = r - 1, l;
      for (; o <= c; ) if (s = Math.floor(o + (c - o) / 2), l = n[s] - a, l < 0) o = s + 1;
      else if (l > 0) c = s - 1;
      else {
        c = s;
        break;
      }
      if (s = c, n[s] === a) return s / (r - 1);
      let h = n[s], d = n[s + 1] - h, f = (a - h) / d;
      return (s + f) / (r - 1);
    }
    getTangent(e, t) {
      let s = e - 1e-4, r = e + 1e-4;
      s < 0 && (s = 0), r > 1 && (r = 1);
      let a = this.getPoint(s), o = this.getPoint(r), c = t || (a.isVector2 ? new He() : new F());
      return c.copy(o).sub(a).normalize(), c;
    }
    getTangentAt(e, t) {
      let n = this.getUtoTmapping(e);
      return this.getTangent(n, t);
    }
    computeFrenetFrames(e, t = false) {
      let n = new F(), s = [], r = [], a = [], o = new F(), c = new st();
      for (let f = 0; f <= e; f++) {
        let g = f / e;
        s[f] = this.getTangentAt(g, new F());
      }
      r[0] = new F(), a[0] = new F();
      let l = Number.MAX_VALUE, h = Math.abs(s[0].x), u = Math.abs(s[0].y), d = Math.abs(s[0].z);
      h <= l && (l = h, n.set(1, 0, 0)), u <= l && (l = u, n.set(0, 1, 0)), d <= l && n.set(0, 0, 1), o.crossVectors(s[0], n).normalize(), r[0].crossVectors(s[0], o), a[0].crossVectors(s[0], r[0]);
      for (let f = 1; f <= e; f++) {
        if (r[f] = r[f - 1].clone(), a[f] = a[f - 1].clone(), o.crossVectors(s[f - 1], s[f]), o.length() > Number.EPSILON) {
          o.normalize();
          let g = Math.acos(We(s[f - 1].dot(s[f]), -1, 1));
          r[f].applyMatrix4(c.makeRotationAxis(o, g));
        }
        a[f].crossVectors(s[f], r[f]);
      }
      if (t === true) {
        let f = Math.acos(We(r[0].dot(r[e]), -1, 1));
        f /= e, s[0].dot(o.crossVectors(r[0], r[e])) > 0 && (f = -f);
        for (let g = 1; g <= e; g++) r[g].applyMatrix4(c.makeRotationAxis(s[g], f * g)), a[g].crossVectors(s[g], r[g]);
      }
      return { tangents: s, normals: r, binormals: a };
    }
    clone() {
      return new this.constructor().copy(this);
    }
    copy(e) {
      return this.arcLengthDivisions = e.arcLengthDivisions, this;
    }
    toJSON() {
      let e = { metadata: { version: 4.7, type: "Curve", generator: "Curve.toJSON" } };
      return e.arcLengthDivisions = this.arcLengthDivisions, e.type = this.type, e;
    }
    fromJSON(e) {
      return this.arcLengthDivisions = e.arcLengthDivisions, this;
    }
  };
  function uc() {
    let i = 0, e = 0, t = 0, n = 0;
    function s(r, a, o, c) {
      i = r, e = o, t = -3 * r + 3 * a - 2 * o - c, n = 2 * r - 2 * a + o + c;
    }
    return { initCatmullRom: function(r, a, o, c, l) {
      s(a, o, l * (o - r), l * (c - a));
    }, initNonuniformCatmullRom: function(r, a, o, c, l, h, u) {
      let d = (a - r) / l - (o - r) / (l + h) + (o - a) / h, f = (o - a) / h - (c - a) / (h + u) + (c - o) / u;
      d *= h, f *= h, s(a, o, d, f);
    }, calc: function(r) {
      let a = r * r, o = a * r;
      return i + e * r + t * a + n * o;
    } };
  }
  var ma = new F(), Fl = new uc(), Ol = new uc(), Bl = new uc(), vr = class extends Ia {
    constructor(e = [], t = false, n = "centripetal", s = 0.5) {
      super(), this.isCatmullRomCurve3 = true, this.type = "CatmullRomCurve3", this.points = e, this.closed = t, this.curveType = n, this.tension = s;
    }
    getPoint(e, t = new F()) {
      let n = t, s = this.points, r = s.length, a = (r - (this.closed ? 0 : 1)) * e, o = Math.floor(a), c = a - o;
      this.closed ? o += o > 0 ? 0 : (Math.floor(Math.abs(o) / r) + 1) * r : c === 0 && o === r - 1 && (o = r - 2, c = 1);
      let l, h;
      this.closed || o > 0 ? l = s[(o - 1) % r] : (ma.subVectors(s[0], s[1]).add(s[0]), l = ma);
      let u = s[o % r], d = s[(o + 1) % r];
      if (this.closed || o + 2 < r ? h = s[(o + 2) % r] : (ma.subVectors(s[r - 1], s[r - 2]).add(s[r - 1]), h = ma), this.curveType === "centripetal" || this.curveType === "chordal") {
        let f = this.curveType === "chordal" ? 0.5 : 0.25, g = Math.pow(l.distanceToSquared(u), f), _ = Math.pow(u.distanceToSquared(d), f), m = Math.pow(d.distanceToSquared(h), f);
        _ < 1e-4 && (_ = 1), g < 1e-4 && (g = _), m < 1e-4 && (m = _), Fl.initNonuniformCatmullRom(l.x, u.x, d.x, h.x, g, _, m), Ol.initNonuniformCatmullRom(l.y, u.y, d.y, h.y, g, _, m), Bl.initNonuniformCatmullRom(l.z, u.z, d.z, h.z, g, _, m);
      } else this.curveType === "catmullrom" && (Fl.initCatmullRom(l.x, u.x, d.x, h.x, this.tension), Ol.initCatmullRom(l.y, u.y, d.y, h.y, this.tension), Bl.initCatmullRom(l.z, u.z, d.z, h.z, this.tension));
      return n.set(Fl.calc(c), Ol.calc(c), Bl.calc(c)), n;
    }
    copy(e) {
      super.copy(e), this.points = [];
      for (let t = 0, n = e.points.length; t < n; t++) {
        let s = e.points[t];
        this.points.push(s.clone());
      }
      return this.closed = e.closed, this.curveType = e.curveType, this.tension = e.tension, this;
    }
    toJSON() {
      let e = super.toJSON();
      e.points = [];
      for (let t = 0, n = this.points.length; t < n; t++) {
        let s = this.points[t];
        e.points.push(s.toArray());
      }
      return e.closed = this.closed, e.curveType = this.curveType, e.tension = this.tension, e;
    }
    fromJSON(e) {
      super.fromJSON(e), this.points = [];
      for (let t = 0, n = e.points.length; t < n; t++) {
        let s = e.points[t];
        this.points.push(new F().fromArray(s));
      }
      return this.closed = e.closed, this.curveType = e.curveType, this.tension = e.tension, this;
    }
  };
  var Ft = class i extends Jt {
    constructor(e = 1, t = 1, n = 1, s = 1) {
      super(), this.type = "PlaneGeometry", this.parameters = { width: e, height: t, widthSegments: n, heightSegments: s };
      let r = e / 2, a = t / 2, o = Math.floor(n), c = Math.floor(s), l = o + 1, h = c + 1, u = e / o, d = t / c, f = [], g = [], _ = [], m = [];
      for (let p = 0; p < h; p++) {
        let T = p * d - a;
        for (let v = 0; v < l; v++) {
          let S = v * u - r;
          g.push(S, -T, 0), _.push(0, 0, 1), m.push(v / o), m.push(1 - p / c);
        }
      }
      for (let p = 0; p < c; p++) for (let T = 0; T < o; T++) {
        let v = T + l * p, S = T + l * (p + 1), C = T + 1 + l * (p + 1), R = T + 1 + l * p;
        f.push(v, S, R), f.push(S, C, R);
      }
      this.setIndex(f), this.setAttribute("position", new Ct(g, 3)), this.setAttribute("normal", new Ct(_, 3)), this.setAttribute("uv", new Ct(m, 2));
    }
    copy(e) {
      return super.copy(e), this.parameters = Object.assign({}, e.parameters), this;
    }
    static fromJSON(e) {
      return new i(e.width, e.height, e.widthSegments, e.heightSegments);
    }
  };
  var zi = class extends wn {
    constructor(e) {
      super(), this.isMeshStandardMaterial = true, this.type = "MeshStandardMaterial", this.defines = { STANDARD: "" }, this.color = new Ce(16777215), this.roughness = 1, this.metalness = 0, this.map = null, this.lightMap = null, this.lightMapIntensity = 1, this.aoMap = null, this.aoMapIntensity = 1, this.emissive = new Ce(0), this.emissiveIntensity = 1, this.emissiveMap = null, this.bumpMap = null,
      this.bumpScale = 1, this.normalMap = null, this.normalMapType = Lr, this.normalScale = new He(1, 1), this.displacementMap = null, this.displacementScale = 1, this.displacementBias = 0, this.roughnessMap = null, this.metalnessMap = null, this.alphaMap = null, this.envMap = null, this.envMapRotation = new an(), this.envMapIntensity = 1, this.wireframe = false, this.wireframeLinewidth = 1, this.
      wireframeLinecap = "round", this.wireframeLinejoin = "round", this.flatShading = false, this.fog = true, this.setValues(e);
    }
    copy(e) {
      return super.copy(e), this.defines = { STANDARD: "" }, this.color.copy(e.color), this.roughness = e.roughness, this.metalness = e.metalness, this.map = e.map, this.lightMap = e.lightMap, this.lightMapIntensity = e.lightMapIntensity, this.aoMap = e.aoMap, this.aoMapIntensity = e.aoMapIntensity, this.emissive.copy(e.emissive), this.emissiveMap = e.emissiveMap, this.emissiveIntensity = e.emissiveIntensity,
      this.bumpMap = e.bumpMap, this.bumpScale = e.bumpScale, this.normalMap = e.normalMap, this.normalMapType = e.normalMapType, this.normalScale.copy(e.normalScale), this.displacementMap = e.displacementMap, this.displacementScale = e.displacementScale, this.displacementBias = e.displacementBias, this.roughnessMap = e.roughnessMap, this.metalnessMap = e.metalnessMap, this.alphaMap = e.alphaMap, this.
      envMap = e.envMap, this.envMapRotation.copy(e.envMapRotation), this.envMapIntensity = e.envMapIntensity, this.wireframe = e.wireframe, this.wireframeLinewidth = e.wireframeLinewidth, this.wireframeLinecap = e.wireframeLinecap, this.wireframeLinejoin = e.wireframeLinejoin, this.flatShading = e.flatShading, this.fog = e.fog, this;
    }
  };
  var ws = class extends wn {
    constructor(e) {
      super(), this.isMeshPhongMaterial = true, this.type = "MeshPhongMaterial", this.color = new Ce(16777215), this.specular = new Ce(1118481), this.shininess = 30, this.map = null, this.lightMap = null, this.lightMapIntensity = 1, this.aoMap = null, this.aoMapIntensity = 1, this.emissive = new Ce(0), this.emissiveIntensity = 1, this.emissiveMap = null, this.bumpMap = null, this.bumpScale = 1, this.
      normalMap = null, this.normalMapType = Lr, this.normalScale = new He(1, 1), this.displacementMap = null, this.displacementScale = 1, this.displacementBias = 0, this.specularMap = null, this.alphaMap = null, this.envMap = null, this.envMapRotation = new an(), this.combine = Tr, this.reflectivity = 1, this.refractionRatio = 0.98, this.wireframe = false, this.wireframeLinewidth = 1, this.wireframeLinecap =
      "round", this.wireframeLinejoin = "round", this.flatShading = false, this.fog = true, this.setValues(e);
    }
    copy(e) {
      return super.copy(e), this.color.copy(e.color), this.specular.copy(e.specular), this.shininess = e.shininess, this.map = e.map, this.lightMap = e.lightMap, this.lightMapIntensity = e.lightMapIntensity, this.aoMap = e.aoMap, this.aoMapIntensity = e.aoMapIntensity, this.emissive.copy(e.emissive), this.emissiveMap = e.emissiveMap, this.emissiveIntensity = e.emissiveIntensity, this.bumpMap = e.bumpMap,
      this.bumpScale = e.bumpScale, this.normalMap = e.normalMap, this.normalMapType = e.normalMapType, this.normalScale.copy(e.normalScale), this.displacementMap = e.displacementMap, this.displacementScale = e.displacementScale, this.displacementBias = e.displacementBias, this.specularMap = e.specularMap, this.alphaMap = e.alphaMap, this.envMap = e.envMap, this.envMapRotation.copy(e.envMapRotation),
      this.combine = e.combine, this.reflectivity = e.reflectivity, this.refractionRatio = e.refractionRatio, this.wireframe = e.wireframe, this.wireframeLinewidth = e.wireframeLinewidth, this.wireframeLinecap = e.wireframeLinecap, this.wireframeLinejoin = e.wireframeLinejoin, this.flatShading = e.flatShading, this.fog = e.fog, this;
    }
  };
  var yr = class extends wn {
    constructor(e) {
      super(), this.isMeshLambertMaterial = true, this.type = "MeshLambertMaterial", this.color = new Ce(16777215), this.map = null, this.lightMap = null, this.lightMapIntensity = 1, this.aoMap = null, this.aoMapIntensity = 1, this.emissive = new Ce(0), this.emissiveIntensity = 1, this.emissiveMap = null, this.bumpMap = null, this.bumpScale = 1, this.normalMap = null, this.normalMapType = Lr, this.
      normalScale = new He(1, 1), this.displacementMap = null, this.displacementScale = 1, this.displacementBias = 0, this.specularMap = null, this.alphaMap = null, this.envMap = null, this.envMapRotation = new an(), this.combine = Tr, this.reflectivity = 1, this.refractionRatio = 0.98, this.wireframe = false, this.wireframeLinewidth = 1, this.wireframeLinecap = "round", this.wireframeLinejoin = "\
round", this.flatShading = false, this.fog = true, this.setValues(e);
    }
    copy(e) {
      return super.copy(e), this.color.copy(e.color), this.map = e.map, this.lightMap = e.lightMap, this.lightMapIntensity = e.lightMapIntensity, this.aoMap = e.aoMap, this.aoMapIntensity = e.aoMapIntensity, this.emissive.copy(e.emissive), this.emissiveMap = e.emissiveMap, this.emissiveIntensity = e.emissiveIntensity, this.bumpMap = e.bumpMap, this.bumpScale = e.bumpScale, this.normalMap = e.normalMap,
      this.normalMapType = e.normalMapType, this.normalScale.copy(e.normalScale), this.displacementMap = e.displacementMap, this.displacementScale = e.displacementScale, this.displacementBias = e.displacementBias, this.specularMap = e.specularMap, this.alphaMap = e.alphaMap, this.envMap = e.envMap, this.envMapRotation.copy(e.envMapRotation), this.combine = e.combine, this.reflectivity = e.reflectivity,
      this.refractionRatio = e.refractionRatio, this.wireframe = e.wireframe, this.wireframeLinewidth = e.wireframeLinewidth, this.wireframeLinecap = e.wireframeLinecap, this.wireframeLinejoin = e.wireframeLinejoin, this.flatShading = e.flatShading, this.fog = e.fog, this;
    }
  }, Pa = class extends wn {
    constructor(e) {
      super(), this.isMeshDepthMaterial = true, this.type = "MeshDepthMaterial", this.depthPacking = uu, this.map = null, this.alphaMap = null, this.displacementMap = null, this.displacementScale = 1, this.displacementBias = 0, this.wireframe = false, this.wireframeLinewidth = 1, this.setValues(e);
    }
    copy(e) {
      return super.copy(e), this.depthPacking = e.depthPacking, this.map = e.map, this.alphaMap = e.alphaMap, this.displacementMap = e.displacementMap, this.displacementScale = e.displacementScale, this.displacementBias = e.displacementBias, this.wireframe = e.wireframe, this.wireframeLinewidth = e.wireframeLinewidth, this;
    }
  }, La = class extends wn {
    constructor(e) {
      super(), this.isMeshDistanceMaterial = true, this.type = "MeshDistanceMaterial", this.map = null, this.alphaMap = null, this.displacementMap = null, this.displacementScale = 1, this.displacementBias = 0, this.setValues(e);
    }
    copy(e) {
      return super.copy(e), this.map = e.map, this.alphaMap = e.alphaMap, this.displacementMap = e.displacementMap, this.displacementScale = e.displacementScale, this.displacementBias = e.displacementBias, this;
    }
  };
  function ga(i, e) {
    return !i || i.constructor === e ? i : typeof e.BYTES_PER_ELEMENT == "number" ? new e(i) : Array.prototype.slice.call(i);
  }
  function sf(i) {
    return ArrayBuffer.isView(i) && !(i instanceof DataView);
  }
  var Vi = class {
    constructor(e, t, n, s) {
      this.parameterPositions = e, this._cachedIndex = 0, this.resultBuffer = s !== void 0 ? s : new t.constructor(n), this.sampleValues = t, this.valueSize = n, this.settings = null, this.DefaultSettings_ = {};
    }
    evaluate(e) {
      let t = this.parameterPositions, n = this._cachedIndex, s = t[n], r = t[n - 1];
      n: {
        e: {
          let a;
          t: {
            i: if (!(e < s)) {
              for (let o = n + 2; ; ) {
                if (s === void 0) {
                  if (e < r) break i;
                  return n = t.length, this._cachedIndex = n, this.copySampleValue_(n - 1);
                }
                if (n === o) break;
                if (r = s, s = t[++n], e < s) break e;
              }
              a = t.length;
              break t;
            }
            if (!(e >= r)) {
              let o = t[1];
              e < o && (n = 2, r = o);
              for (let c = n - 2; ; ) {
                if (r === void 0) return this._cachedIndex = 0, this.copySampleValue_(0);
                if (n === c) break;
                if (s = r, r = t[--n - 1], e >= r) break e;
              }
              a = n, n = 0;
              break t;
            }
            break n;
          }
          for (; n < a; ) {
            let o = n + a >>> 1;
            e < t[o] ? a = o : n = o + 1;
          }
          if (s = t[n], r = t[n - 1], r === void 0) return this._cachedIndex = 0, this.copySampleValue_(0);
          if (s === void 0) return n = t.length, this._cachedIndex = n, this.copySampleValue_(n - 1);
        }
        this._cachedIndex = n, this.intervalChanged_(n, r, s);
      }
      return this.interpolate_(n, r, e, s);
    }
    getSettings_() {
      return this.settings || this.DefaultSettings_;
    }
    copySampleValue_(e) {
      let t = this.resultBuffer, n = this.sampleValues, s = this.valueSize, r = e * s;
      for (let a = 0; a !== s; ++a) t[a] = n[r + a];
      return t;
    }
    interpolate_() {
      throw new Error("call to abstract method");
    }
    intervalChanged_() {
    }
  }, Da = class extends Vi {
    constructor(e, t, n, s) {
      super(e, t, n, s), this._weightPrev = -0, this._offsetPrev = -0, this._weightNext = -0, this._offsetNext = -0, this.DefaultSettings_ = { endingStart: zl, endingEnd: zl };
    }
    intervalChanged_(e, t, n) {
      let s = this.parameterPositions, r = e - 2, a = e + 1, o = s[r], c = s[a];
      if (o === void 0) switch (this.getSettings_().endingStart) {
        case Vl:
          r = e, o = 2 * t - n;
          break;
        case Hl:
          r = s.length - 2, o = t + s[r] - s[r + 1];
          break;
        default:
          r = e, o = n;
      }
      if (c === void 0) switch (this.getSettings_().endingEnd) {
        case Vl:
          a = e, c = 2 * n - t;
          break;
        case Hl:
          a = 1, c = n + s[1] - s[0];
          break;
        default:
          a = e - 1, c = t;
      }
      let l = (n - t) * 0.5, h = this.valueSize;
      this._weightPrev = l / (t - o), this._weightNext = l / (c - n), this._offsetPrev = r * h, this._offsetNext = a * h;
    }
    interpolate_(e, t, n, s) {
      let r = this.resultBuffer, a = this.sampleValues, o = this.valueSize, c = e * o, l = c - o, h = this._offsetPrev, u = this._offsetNext, d = this._weightPrev, f = this._weightNext, g = (n - t) / (s - t), _ = g * g, m = _ * g, p = -d * m + 2 * d * _ - d * g, T = (1 + d) * m + (-1.5 - 2 * d) * _ + (-0.5 + d) * g + 1, v = (-1 - f) * m + (1.5 + f) * _ + 0.5 * g, S = f * m - f * _;
      for (let C = 0; C !== o; ++C) r[C] = p * a[h + C] + T * a[l + C] + v * a[c + C] + S * a[u + C];
      return r;
    }
  }, Ua = class extends Vi {
    constructor(e, t, n, s) {
      super(e, t, n, s);
    }
    interpolate_(e, t, n, s) {
      let r = this.resultBuffer, a = this.sampleValues, o = this.valueSize, c = e * o, l = c - o, h = (n - t) / (s - t), u = 1 - h;
      for (let d = 0; d !== o; ++d) r[d] = a[l + d] * u + a[c + d] * h;
      return r;
    }
  }, Na = class extends Vi {
    constructor(e, t, n, s) {
      super(e, t, n, s);
    }
    interpolate_(e) {
      return this.copySampleValue_(e - 1);
    }
  }, on = class {
    constructor(e, t, n, s) {
      if (e === void 0) throw new Error("THREE.KeyframeTrack: track name is undefined");
      if (t === void 0 || t.length === 0) throw new Error("THREE.KeyframeTrack: no keyframes in track named " + e);
      this.name = e, this.times = ga(t, this.TimeBufferType), this.values = ga(n, this.ValueBufferType), this.setInterpolation(s || this.DefaultInterpolation);
    }
    static toJSON(e) {
      let t = e.constructor, n;
      if (t.toJSON !== this.toJSON) n = t.toJSON(e);
      else {
        n = { name: e.name, times: ga(e.times, Array), values: ga(e.values, Array) };
        let s = e.getInterpolation();
        s !== e.DefaultInterpolation && (n.interpolation = s);
      }
      return n.type = e.ValueTypeName, n;
    }
    InterpolantFactoryMethodDiscrete(e) {
      return new Na(this.times, this.values, this.getValueSize(), e);
    }
    InterpolantFactoryMethodLinear(e) {
      return new Ua(this.times, this.values, this.getValueSize(), e);
    }
    InterpolantFactoryMethodSmooth(e) {
      return new Da(this.times, this.values, this.getValueSize(), e);
    }
    setInterpolation(e) {
      let t;
      switch (e) {
        case er:
          t = this.InterpolantFactoryMethodDiscrete;
          break;
        case Ma:
          t = this.InterpolantFactoryMethodLinear;
          break;
        case _a:
          t = this.InterpolantFactoryMethodSmooth;
          break;
      }
      if (t === void 0) {
        let n = "unsupported interpolation for " + this.ValueTypeName + " keyframe track named " + this.name;
        if (this.createInterpolant === void 0) if (e !== this.DefaultInterpolation) this.setInterpolation(this.DefaultInterpolation);
        else throw new Error(n);
        return console.warn("THREE.KeyframeTrack:", n), this;
      }
      return this.createInterpolant = t, this;
    }
    getInterpolation() {
      switch (this.createInterpolant) {
        case this.InterpolantFactoryMethodDiscrete:
          return er;
        case this.InterpolantFactoryMethodLinear:
          return Ma;
        case this.InterpolantFactoryMethodSmooth:
          return _a;
      }
    }
    getValueSize() {
      return this.values.length / this.times.length;
    }
    shift(e) {
      if (e !== 0) {
        let t = this.times;
        for (let n = 0, s = t.length; n !== s; ++n) t[n] += e;
      }
      return this;
    }
    scale(e) {
      if (e !== 1) {
        let t = this.times;
        for (let n = 0, s = t.length; n !== s; ++n) t[n] *= e;
      }
      return this;
    }
    trim(e, t) {
      let n = this.times, s = n.length, r = 0, a = s - 1;
      for (; r !== s && n[r] < e; ) ++r;
      for (; a !== -1 && n[a] > t; ) --a;
      if (++a, r !== 0 || a !== s) {
        r >= a && (a = Math.max(a, 1), r = a - 1);
        let o = this.getValueSize();
        this.times = n.slice(r, a), this.values = this.values.slice(r * o, a * o);
      }
      return this;
    }
    validate() {
      let e = true, t = this.getValueSize();
      t - Math.floor(t) !== 0 && (console.error("THREE.KeyframeTrack: Invalid value size in track.", this), e = false);
      let n = this.times, s = this.values, r = n.length;
      r === 0 && (console.error("THREE.KeyframeTrack: Track is empty.", this), e = false);
      let a = null;
      for (let o = 0; o !== r; o++) {
        let c = n[o];
        if (typeof c == "number" && isNaN(c)) {
          console.error("THREE.KeyframeTrack: Time is not a valid number.", this, o, c), e = false;
          break;
        }
        if (a !== null && a > c) {
          console.error("THREE.KeyframeTrack: Out of order keys.", this, o, c, a), e = false;
          break;
        }
        a = c;
      }
      if (s !== void 0 && sf(s)) for (let o = 0, c = s.length; o !== c; ++o) {
        let l = s[o];
        if (isNaN(l)) {
          console.error("THREE.KeyframeTrack: Value is not a valid number.", this, o, l), e = false;
          break;
        }
      }
      return e;
    }
    optimize() {
      let e = this.times.slice(), t = this.values.slice(), n = this.getValueSize(), s = this.getInterpolation() === _a, r = e.length - 1, a = 1;
      for (let o = 1; o < r; ++o) {
        let c = false, l = e[o], h = e[o + 1];
        if (l !== h && (o !== 1 || l !== e[0])) if (s) c = true;
        else {
          let u = o * n, d = u - n, f = u + n;
          for (let g = 0; g !== n; ++g) {
            let _ = t[u + g];
            if (_ !== t[d + g] || _ !== t[f + g]) {
              c = true;
              break;
            }
          }
        }
        if (c) {
          if (o !== a) {
            e[a] = e[o];
            let u = o * n, d = a * n;
            for (let f = 0; f !== n; ++f) t[d + f] = t[u + f];
          }
          ++a;
        }
      }
      if (r > 0) {
        e[a] = e[r];
        for (let o = r * n, c = a * n, l = 0; l !== n; ++l) t[c + l] = t[o + l];
        ++a;
      }
      return a !== e.length ? (this.times = e.slice(0, a), this.values = t.slice(0, a * n)) : (this.times = e, this.values = t), this;
    }
    clone() {
      let e = this.times.slice(), t = this.values.slice(), n = this.constructor, s = new n(this.name, e, t);
      return s.createInterpolant = this.createInterpolant, s;
    }
  };
  on.prototype.ValueTypeName = "";
  on.prototype.TimeBufferType = Float32Array;
  on.prototype.ValueBufferType = Float32Array;
  on.prototype.DefaultInterpolation = Ma;
  var bi = class extends on {
    constructor(e, t, n) {
      super(e, t, n);
    }
  };
  bi.prototype.ValueTypeName = "bool";
  bi.prototype.ValueBufferType = Array;
  bi.prototype.DefaultInterpolation = er;
  bi.prototype.InterpolantFactoryMethodLinear = void 0;
  bi.prototype.InterpolantFactoryMethodSmooth = void 0;
  var Fa = class extends on {
    constructor(e, t, n, s) {
      super(e, t, n, s);
    }
  };
  Fa.prototype.ValueTypeName = "color";
  var Oa = class extends on {
    constructor(e, t, n, s) {
      super(e, t, n, s);
    }
  };
  Oa.prototype.ValueTypeName = "number";
  var Ba = class extends Vi {
    constructor(e, t, n, s) {
      super(e, t, n, s);
    }
    interpolate_(e, t, n, s) {
      let r = this.resultBuffer, a = this.sampleValues, o = this.valueSize, c = (n - t) / (s - t), l = e * o;
      for (let h = l + o; l !== h; l += 4) rn.slerpFlat(r, 0, a, l - o, a, l, c);
      return r;
    }
  }, xr = class extends on {
    constructor(e, t, n, s) {
      super(e, t, n, s);
    }
    InterpolantFactoryMethodLinear(e) {
      return new Ba(this.times, this.values, this.getValueSize(), e);
    }
  };
  xr.prototype.ValueTypeName = "quaternion";
  xr.prototype.InterpolantFactoryMethodSmooth = void 0;
  var Mi = class extends on {
    constructor(e, t, n) {
      super(e, t, n);
    }
  };
  Mi.prototype.ValueTypeName = "string";
  Mi.prototype.ValueBufferType = Array;
  Mi.prototype.DefaultInterpolation = er;
  Mi.prototype.InterpolantFactoryMethodLinear = void 0;
  Mi.prototype.InterpolantFactoryMethodSmooth = void 0;
  var ka = class extends on {
    constructor(e, t, n, s) {
      super(e, t, n, s);
    }
  };
  ka.prototype.ValueTypeName = "vector";
  var za = class {
    constructor(e, t, n) {
      let s = this, r = false, a = 0, o = 0, c, l = [];
      this.onStart = void 0, this.onLoad = e, this.onProgress = t, this.onError = n, this.abortController = new AbortController(), this.itemStart = function(h) {
        o++, r === false && s.onStart !== void 0 && s.onStart(h, a, o), r = true;
      }, this.itemEnd = function(h) {
        a++, s.onProgress !== void 0 && s.onProgress(h, a, o), a === o && (r = false, s.onLoad !== void 0 && s.onLoad());
      }, this.itemError = function(h) {
        s.onError !== void 0 && s.onError(h);
      }, this.resolveURL = function(h) {
        return c ? c(h) : h;
      }, this.setURLModifier = function(h) {
        return c = h, this;
      }, this.addHandler = function(h, u) {
        return l.push(h, u), this;
      }, this.removeHandler = function(h) {
        let u = l.indexOf(h);
        return u !== -1 && l.splice(u, 2), this;
      }, this.getHandler = function(h) {
        for (let u = 0, d = l.length; u < d; u += 2) {
          let f = l[u], g = l[u + 1];
          if (f.global && (f.lastIndex = 0), f.test(h)) return g;
        }
        return null;
      }, this.abort = function() {
        return this.abortController.abort(), this.abortController = new AbortController(), this;
      };
    }
  }, Tu = new za(), Va = class {
    constructor(e) {
      this.manager = e !== void 0 ? e : Tu, this.crossOrigin = "anonymous", this.withCredentials = false, this.path = "", this.resourcePath = "", this.requestHeader = {};
    }
    load() {
    }
    loadAsync(e, t) {
      let n = this;
      return new Promise(function(s, r) {
        n.load(e, s, t, r);
      });
    }
    parse() {
    }
    setCrossOrigin(e) {
      return this.crossOrigin = e, this;
    }
    setWithCredentials(e) {
      return this.withCredentials = e, this;
    }
    setPath(e) {
      return this.path = e, this;
    }
    setResourcePath(e) {
      return this.resourcePath = e, this;
    }
    setRequestHeader(e) {
      return this.requestHeader = e, this;
    }
    abort() {
      return this;
    }
  };
  Va.DEFAULT_MATERIAL_NAME = "__DEFAULT";
  var br = class extends It {
    constructor(e, t = 1) {
      super(), this.isLight = true, this.type = "Light", this.color = new Ce(e), this.intensity = t;
    }
    dispose() {
    }
    copy(e, t) {
      return super.copy(e, t), this.color.copy(e.color), this.intensity = e.intensity, this;
    }
    toJSON(e) {
      let t = super.toJSON(e);
      return t.object.color = this.color.getHex(), t.object.intensity = this.intensity, this.groundColor !== void 0 && (t.object.groundColor = this.groundColor.getHex()), this.distance !== void 0 && (t.object.distance = this.distance), this.angle !== void 0 && (t.object.angle = this.angle), this.decay !== void 0 && (t.object.decay = this.decay), this.penumbra !== void 0 && (t.object.penumbra = this.
      penumbra), this.shadow !== void 0 && (t.object.shadow = this.shadow.toJSON()), this.target !== void 0 && (t.object.target = this.target.uuid), t;
    }
  }, Mr = class extends br {
    constructor(e, t, n) {
      super(e, n), this.isHemisphereLight = true, this.type = "HemisphereLight", this.position.copy(It.DEFAULT_UP), this.updateMatrix(), this.groundColor = new Ce(t);
    }
    copy(e, t) {
      return super.copy(e, t), this.groundColor.copy(e.groundColor), this;
    }
  }, kl = new st(), Lh = new F(), Dh = new F(), ql = class {
    constructor(e) {
      this.camera = e, this.intensity = 1, this.bias = 0, this.normalBias = 0, this.radius = 1, this.blurSamples = 8, this.mapSize = new He(512, 512), this.mapType = En, this.map = null, this.mapPass = null, this.matrix = new st(), this.autoUpdate = true, this.needsUpdate = false, this._frustum = new Ms(), this._frameExtents = new He(1, 1), this._viewportCount = 1, this._viewports = [new _t(0, 0, 1,
      1)];
    }
    getViewportCount() {
      return this._viewportCount;
    }
    getFrustum() {
      return this._frustum;
    }
    updateMatrices(e) {
      let t = this.camera, n = this.matrix;
      Lh.setFromMatrixPosition(e.matrixWorld), t.position.copy(Lh), Dh.setFromMatrixPosition(e.target.matrixWorld), t.lookAt(Dh), t.updateMatrixWorld(), kl.multiplyMatrices(t.projectionMatrix, t.matrixWorldInverse), this._frustum.setFromProjectionMatrix(kl, t.coordinateSystem, t.reversedDepth), t.reversedDepth ? n.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 1, 0, 0, 0, 0, 1) : n.set(0.5, 0, 0, 0.5, 0,
      0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1), n.multiply(kl);
    }
    getViewport(e) {
      return this._viewports[e];
    }
    getFrameExtents() {
      return this._frameExtents;
    }
    dispose() {
      this.map && this.map.dispose(), this.mapPass && this.mapPass.dispose();
    }
    copy(e) {
      return this.camera = e.camera.clone(), this.intensity = e.intensity, this.bias = e.bias, this.radius = e.radius, this.autoUpdate = e.autoUpdate, this.needsUpdate = e.needsUpdate, this.normalBias = e.normalBias, this.blurSamples = e.blurSamples, this.mapSize.copy(e.mapSize), this;
    }
    clone() {
      return new this.constructor().copy(this);
    }
    toJSON() {
      let e = {};
      return this.intensity !== 1 && (e.intensity = this.intensity), this.bias !== 0 && (e.bias = this.bias), this.normalBias !== 0 && (e.normalBias = this.normalBias), this.radius !== 1 && (e.radius = this.radius), (this.mapSize.x !== 512 || this.mapSize.y !== 512) && (e.mapSize = this.mapSize.toArray()), e.camera = this.camera.toJSON(false).object, delete e.camera.matrix, e;
    }
  };
  var Sr = class extends cr {
    constructor(e = -1, t = 1, n = 1, s = -1, r = 0.1, a = 2e3) {
      super(), this.isOrthographicCamera = true, this.type = "OrthographicCamera", this.zoom = 1, this.view = null, this.left = e, this.right = t, this.top = n, this.bottom = s, this.near = r, this.far = a, this.updateProjectionMatrix();
    }
    copy(e, t) {
      return super.copy(e, t), this.left = e.left, this.right = e.right, this.top = e.top, this.bottom = e.bottom, this.near = e.near, this.far = e.far, this.zoom = e.zoom, this.view = e.view === null ? null : Object.assign({}, e.view), this;
    }
    setViewOffset(e, t, n, s, r, a) {
      this.view === null && (this.view = { enabled: true, fullWidth: 1, fullHeight: 1, offsetX: 0, offsetY: 0, width: 1, height: 1 }), this.view.enabled = true, this.view.fullWidth = e, this.view.fullHeight = t, this.view.offsetX = n, this.view.offsetY = s, this.view.width = r, this.view.height = a, this.updateProjectionMatrix();
    }
    clearViewOffset() {
      this.view !== null && (this.view.enabled = false), this.updateProjectionMatrix();
    }
    updateProjectionMatrix() {
      let e = (this.right - this.left) / (2 * this.zoom), t = (this.top - this.bottom) / (2 * this.zoom), n = (this.right + this.left) / 2, s = (this.top + this.bottom) / 2, r = n - e, a = n + e, o = s + t, c = s - t;
      if (this.view !== null && this.view.enabled) {
        let l = (this.right - this.left) / this.view.fullWidth / this.zoom, h = (this.top - this.bottom) / this.view.fullHeight / this.zoom;
        r += l * this.view.offsetX, a = r + l * this.view.width, o -= h * this.view.offsetY, c = o - h * this.view.height;
      }
      this.projectionMatrix.makeOrthographic(r, a, o, c, this.near, this.far, this.coordinateSystem, this.reversedDepth), this.projectionMatrixInverse.copy(this.projectionMatrix).invert();
    }
    toJSON(e) {
      let t = super.toJSON(e);
      return t.object.zoom = this.zoom, t.object.left = this.left, t.object.right = this.right, t.object.top = this.top, t.object.bottom = this.bottom, t.object.near = this.near, t.object.far = this.far, this.view !== null && (t.object.view = Object.assign({}, this.view)), t;
    }
  }, $l = class extends ql {
    constructor() {
      super(new Sr(-5, 5, 5, -5, 0.5, 500)), this.isDirectionalLightShadow = true;
    }
  }, wr = class extends br {
    constructor(e, t) {
      super(e, t), this.isDirectionalLight = true, this.type = "DirectionalLight", this.position.copy(It.DEFAULT_UP), this.updateMatrix(), this.target = new It(), this.shadow = new $l();
    }
    dispose() {
      this.shadow.dispose();
    }
    copy(e) {
      return super.copy(e), this.target = e.target.clone(), this.shadow = e.shadow.clone(), this;
    }
  };
  var Ha = class extends Nt {
    constructor(e = []) {
      super(), this.isArrayCamera = true, this.isMultiViewCamera = false, this.cameras = e;
    }
  };
  var dc = "\\[\\]\\.:\\/", rf = new RegExp("[" + dc + "]", "g"), fc = "[^" + dc + "]", af = "[^" + dc.replace("\\.", "") + "]", of = /((?:WC+[\/:])*)/.source.replace("WC", fc), lf = /(WCOD+)?/.source.replace("WCOD", af), cf = /(?:\.(WC+)(?:\[(.+)\])?)?/.source.replace("WC", fc), hf = /\.(WC+)(?:\[(.+)\])?/.source.replace("WC", fc), uf = new RegExp("^" + of + lf + cf + hf + "$"), df = ["material",
  "materials", "bones", "map"], Yl = class {
    constructor(e, t, n) {
      let s = n || ut.parseTrackName(t);
      this._targetGroup = e, this._bindings = e.subscribe_(t, s);
    }
    getValue(e, t) {
      this.bind();
      let n = this._targetGroup.nCachedObjects_, s = this._bindings[n];
      s !== void 0 && s.getValue(e, t);
    }
    setValue(e, t) {
      let n = this._bindings;
      for (let s = this._targetGroup.nCachedObjects_, r = n.length; s !== r; ++s) n[s].setValue(e, t);
    }
    bind() {
      let e = this._bindings;
      for (let t = this._targetGroup.nCachedObjects_, n = e.length; t !== n; ++t) e[t].bind();
    }
    unbind() {
      let e = this._bindings;
      for (let t = this._targetGroup.nCachedObjects_, n = e.length; t !== n; ++t) e[t].unbind();
    }
  }, ut = class i {
    constructor(e, t, n) {
      this.path = t, this.parsedPath = n || i.parseTrackName(t), this.node = i.findNode(e, this.parsedPath.nodeName), this.rootNode = e, this.getValue = this._getValue_unbound, this.setValue = this._setValue_unbound;
    }
    static create(e, t, n) {
      return e && e.isAnimationObjectGroup ? new i.Composite(e, t, n) : new i(e, t, n);
    }
    static sanitizeNodeName(e) {
      return e.replace(/\s/g, "_").replace(rf, "");
    }
    static parseTrackName(e) {
      let t = uf.exec(e);
      if (t === null) throw new Error("PropertyBinding: Cannot parse trackName: " + e);
      let n = { nodeName: t[2], objectName: t[3], objectIndex: t[4], propertyName: t[5], propertyIndex: t[6] }, s = n.nodeName && n.nodeName.lastIndexOf(".");
      if (s !== void 0 && s !== -1) {
        let r = n.nodeName.substring(s + 1);
        df.indexOf(r) !== -1 && (n.nodeName = n.nodeName.substring(0, s), n.objectName = r);
      }
      if (n.propertyName === null || n.propertyName.length === 0) throw new Error("PropertyBinding: can not parse propertyName from trackName: " + e);
      return n;
    }
    static findNode(e, t) {
      if (t === void 0 || t === "" || t === "." || t === -1 || t === e.name || t === e.uuid) return e;
      if (e.skeleton) {
        let n = e.skeleton.getBoneByName(t);
        if (n !== void 0) return n;
      }
      if (e.children) {
        let n = function(r) {
          for (let a = 0; a < r.length; a++) {
            let o = r[a];
            if (o.name === t || o.uuid === t) return o;
            let c = n(o.children);
            if (c) return c;
          }
          return null;
        }, s = n(e.children);
        if (s) return s;
      }
      return null;
    }
    _getValue_unavailable() {
    }
    _setValue_unavailable() {
    }
    _getValue_direct(e, t) {
      e[t] = this.targetObject[this.propertyName];
    }
    _getValue_array(e, t) {
      let n = this.resolvedProperty;
      for (let s = 0, r = n.length; s !== r; ++s) e[t++] = n[s];
    }
    _getValue_arrayElement(e, t) {
      e[t] = this.resolvedProperty[this.propertyIndex];
    }
    _getValue_toArray(e, t) {
      this.resolvedProperty.toArray(e, t);
    }
    _setValue_direct(e, t) {
      this.targetObject[this.propertyName] = e[t];
    }
    _setValue_direct_setNeedsUpdate(e, t) {
      this.targetObject[this.propertyName] = e[t], this.targetObject.needsUpdate = true;
    }
    _setValue_direct_setMatrixWorldNeedsUpdate(e, t) {
      this.targetObject[this.propertyName] = e[t], this.targetObject.matrixWorldNeedsUpdate = true;
    }
    _setValue_array(e, t) {
      let n = this.resolvedProperty;
      for (let s = 0, r = n.length; s !== r; ++s) n[s] = e[t++];
    }
    _setValue_array_setNeedsUpdate(e, t) {
      let n = this.resolvedProperty;
      for (let s = 0, r = n.length; s !== r; ++s) n[s] = e[t++];
      this.targetObject.needsUpdate = true;
    }
    _setValue_array_setMatrixWorldNeedsUpdate(e, t) {
      let n = this.resolvedProperty;
      for (let s = 0, r = n.length; s !== r; ++s) n[s] = e[t++];
      this.targetObject.matrixWorldNeedsUpdate = true;
    }
    _setValue_arrayElement(e, t) {
      this.resolvedProperty[this.propertyIndex] = e[t];
    }
    _setValue_arrayElement_setNeedsUpdate(e, t) {
      this.resolvedProperty[this.propertyIndex] = e[t], this.targetObject.needsUpdate = true;
    }
    _setValue_arrayElement_setMatrixWorldNeedsUpdate(e, t) {
      this.resolvedProperty[this.propertyIndex] = e[t], this.targetObject.matrixWorldNeedsUpdate = true;
    }
    _setValue_fromArray(e, t) {
      this.resolvedProperty.fromArray(e, t);
    }
    _setValue_fromArray_setNeedsUpdate(e, t) {
      this.resolvedProperty.fromArray(e, t), this.targetObject.needsUpdate = true;
    }
    _setValue_fromArray_setMatrixWorldNeedsUpdate(e, t) {
      this.resolvedProperty.fromArray(e, t), this.targetObject.matrixWorldNeedsUpdate = true;
    }
    _getValue_unbound(e, t) {
      this.bind(), this.getValue(e, t);
    }
    _setValue_unbound(e, t) {
      this.bind(), this.setValue(e, t);
    }
    bind() {
      let e = this.node, t = this.parsedPath, n = t.objectName, s = t.propertyName, r = t.propertyIndex;
      if (e || (e = i.findNode(this.rootNode, t.nodeName), this.node = e), this.getValue = this._getValue_unavailable, this.setValue = this._setValue_unavailable, !e) {
        console.warn("THREE.PropertyBinding: No target node found for track: " + this.path + ".");
        return;
      }
      if (n) {
        let l = t.objectIndex;
        switch (n) {
          case "materials":
            if (!e.material) {
              console.error("THREE.PropertyBinding: Can not bind to material as node does not have a material.", this);
              return;
            }
            if (!e.material.materials) {
              console.error("THREE.PropertyBinding: Can not bind to material.materials as node.material does not have a materials array.", this);
              return;
            }
            e = e.material.materials;
            break;
          case "bones":
            if (!e.skeleton) {
              console.error("THREE.PropertyBinding: Can not bind to bones as node does not have a skeleton.", this);
              return;
            }
            e = e.skeleton.bones;
            for (let h = 0; h < e.length; h++) if (e[h].name === l) {
              l = h;
              break;
            }
            break;
          case "map":
            if ("map" in e) {
              e = e.map;
              break;
            }
            if (!e.material) {
              console.error("THREE.PropertyBinding: Can not bind to material as node does not have a material.", this);
              return;
            }
            if (!e.material.map) {
              console.error("THREE.PropertyBinding: Can not bind to material.map as node.material does not have a map.", this);
              return;
            }
            e = e.material.map;
            break;
          default:
            if (e[n] === void 0) {
              console.error("THREE.PropertyBinding: Can not bind to objectName of node undefined.", this);
              return;
            }
            e = e[n];
        }
        if (l !== void 0) {
          if (e[l] === void 0) {
            console.error("THREE.PropertyBinding: Trying to bind to objectIndex of objectName, but is undefined.", this, e);
            return;
          }
          e = e[l];
        }
      }
      let a = e[s];
      if (a === void 0) {
        let l = t.nodeName;
        console.error("THREE.PropertyBinding: Trying to update property for track: " + l + "." + s + " but it wasn't found.", e);
        return;
      }
      let o = this.Versioning.None;
      this.targetObject = e, e.isMaterial === true ? o = this.Versioning.NeedsUpdate : e.isObject3D === true && (o = this.Versioning.MatrixWorldNeedsUpdate);
      let c = this.BindingType.Direct;
      if (r !== void 0) {
        if (s === "morphTargetInfluences") {
          if (!e.geometry) {
            console.error("THREE.PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.", this);
            return;
          }
          if (!e.geometry.morphAttributes) {
            console.error("THREE.PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.morphAttributes.", this);
            return;
          }
          e.morphTargetDictionary[r] !== void 0 && (r = e.morphTargetDictionary[r]);
        }
        c = this.BindingType.ArrayElement, this.resolvedProperty = a, this.propertyIndex = r;
      } else a.fromArray !== void 0 && a.toArray !== void 0 ? (c = this.BindingType.HasFromToArray, this.resolvedProperty = a) : Array.isArray(a) ? (c = this.BindingType.EntireArray, this.resolvedProperty = a) : this.propertyName = s;
      this.getValue = this.GetterByBindingType[c], this.setValue = this.SetterByBindingTypeAndVersioning[c][o];
    }
    unbind() {
      this.node = null, this.getValue = this._getValue_unbound, this.setValue = this._setValue_unbound;
    }
  };
  ut.Composite = Yl;
  ut.prototype.BindingType = { Direct: 0, EntireArray: 1, ArrayElement: 2, HasFromToArray: 3 };
  ut.prototype.Versioning = { None: 0, NeedsUpdate: 1, MatrixWorldNeedsUpdate: 2 };
  ut.prototype.GetterByBindingType = [ut.prototype._getValue_direct, ut.prototype._getValue_array, ut.prototype._getValue_arrayElement, ut.prototype._getValue_toArray];
  ut.prototype.SetterByBindingTypeAndVersioning = [[ut.prototype._setValue_direct, ut.prototype._setValue_direct_setNeedsUpdate, ut.prototype._setValue_direct_setMatrixWorldNeedsUpdate], [ut.prototype._setValue_array, ut.prototype._setValue_array_setNeedsUpdate, ut.prototype._setValue_array_setMatrixWorldNeedsUpdate], [ut.prototype._setValue_arrayElement, ut.prototype._setValue_arrayElement_setNeedsUpdate,
  ut.prototype._setValue_arrayElement_setMatrixWorldNeedsUpdate], [ut.prototype._setValue_fromArray, ut.prototype._setValue_fromArray_setNeedsUpdate, ut.prototype._setValue_fromArray_setMatrixWorldNeedsUpdate]];
  var N_ = new Float32Array(1);
  function pc(i, e, t, n) {
    let s = ff(n);
    switch (t) {
      case sc:
        return i * e;
      case no:
        return i * e / s.components * s.byteLength;
      case io:
        return i * e / s.components * s.byteLength;
      case ac:
        return i * e * 2 / s.components * s.byteLength;
      case so:
        return i * e * 2 / s.components * s.byteLength;
      case rc:
        return i * e * 3 / s.components * s.byteLength;
      case gn:
        return i * e * 4 / s.components * s.byteLength;
      case ro:
        return i * e * 4 / s.components * s.byteLength;
      case Rr:
      case Cr:
        return Math.floor((i + 3) / 4) * Math.floor((e + 3) / 4) * 8;
      case Ir:
      case Pr:
        return Math.floor((i + 3) / 4) * Math.floor((e + 3) / 4) * 16;
      case oo:
      case co:
        return Math.max(i, 16) * Math.max(e, 8) / 4;
      case ao:
      case lo:
        return Math.max(i, 8) * Math.max(e, 8) / 2;
      case ho:
      case uo:
        return Math.floor((i + 3) / 4) * Math.floor((e + 3) / 4) * 8;
      case fo:
        return Math.floor((i + 3) / 4) * Math.floor((e + 3) / 4) * 16;
      case po:
        return Math.floor((i + 3) / 4) * Math.floor((e + 3) / 4) * 16;
      case mo:
        return Math.floor((i + 4) / 5) * Math.floor((e + 3) / 4) * 16;
      case go:
        return Math.floor((i + 4) / 5) * Math.floor((e + 4) / 5) * 16;
      case _o:
        return Math.floor((i + 5) / 6) * Math.floor((e + 4) / 5) * 16;
      case vo:
        return Math.floor((i + 5) / 6) * Math.floor((e + 5) / 6) * 16;
      case yo:
        return Math.floor((i + 7) / 8) * Math.floor((e + 4) / 5) * 16;
      case xo:
        return Math.floor((i + 7) / 8) * Math.floor((e + 5) / 6) * 16;
      case bo:
        return Math.floor((i + 7) / 8) * Math.floor((e + 7) / 8) * 16;
      case Mo:
        return Math.floor((i + 9) / 10) * Math.floor((e + 4) / 5) * 16;
      case So:
        return Math.floor((i + 9) / 10) * Math.floor((e + 5) / 6) * 16;
      case wo:
        return Math.floor((i + 9) / 10) * Math.floor((e + 7) / 8) * 16;
      case To:
        return Math.floor((i + 9) / 10) * Math.floor((e + 9) / 10) * 16;
      case Eo:
        return Math.floor((i + 11) / 12) * Math.floor((e + 9) / 10) * 16;
      case Ao:
        return Math.floor((i + 11) / 12) * Math.floor((e + 11) / 12) * 16;
      case Ro:
      case Co:
      case Io:
        return Math.ceil(i / 4) * Math.ceil(e / 4) * 16;
      case Po:
      case Lo:
        return Math.ceil(i / 4) * Math.ceil(e / 4) * 8;
      case Do:
      case Uo:
        return Math.ceil(i / 4) * Math.ceil(e / 4) * 16;
    }
    throw new Error(`Unable to determine texture byte length for ${t} format.`);
  }
  function ff(i) {
    switch (i) {
      case En:
      case ec:
        return { byteLength: 1, components: 1 };
      case Es:
      case tc:
      case As:
        return { byteLength: 2, components: 1 };
      case eo:
      case to:
        return { byteLength: 2, components: 4 };
      case wi:
      case Qa:
      case An:
        return { byteLength: 4, components: 1 };
      case nc:
      case ic:
        return { byteLength: 4, components: 3 };
    }
    throw new Error(`Unknown texture type ${i}.`);
  }
  typeof __THREE_DEVTOOLS__ < "u" && __THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("register", { detail: { revision: "180" } }));
  typeof window < "u" && (window.__THREE__ ? console.warn("WARNING: Multiple instances of Three.js being imported.") : window.__THREE__ = "180");
  function Zu() {
    let i = null, e = false, t = null, n = null;
    function s(r, a) {
      t(r, a), n = i.requestAnimationFrame(s);
    }
    return { start: function() {
      e !== true && t !== null && (n = i.requestAnimationFrame(s), e = true);
    }, stop: function() {
      i.cancelAnimationFrame(n), e = false;
    }, setAnimationLoop: function(r) {
      t = r;
    }, setContext: function(r) {
      i = r;
    } };
  }
  function mf(i) {
    let e = /* @__PURE__ */ new WeakMap();
    function t(o, c) {
      let l = o.array, h = o.usage, u = l.byteLength, d = i.createBuffer();
      i.bindBuffer(c, d), i.bufferData(c, l, h), o.onUploadCallback();
      let f;
      if (l instanceof Float32Array) f = i.FLOAT;
      else if (typeof Float16Array < "u" && l instanceof Float16Array) f = i.HALF_FLOAT;
      else if (l instanceof Uint16Array) o.isFloat16BufferAttribute ? f = i.HALF_FLOAT : f = i.UNSIGNED_SHORT;
      else if (l instanceof Int16Array) f = i.SHORT;
      else if (l instanceof Uint32Array) f = i.UNSIGNED_INT;
      else if (l instanceof Int32Array) f = i.INT;
      else if (l instanceof Int8Array) f = i.BYTE;
      else if (l instanceof Uint8Array) f = i.UNSIGNED_BYTE;
      else if (l instanceof Uint8ClampedArray) f = i.UNSIGNED_BYTE;
      else throw new Error("THREE.WebGLAttributes: Unsupported buffer data format: " + l);
      return { buffer: d, type: f, bytesPerElement: l.BYTES_PER_ELEMENT, version: o.version, size: u };
    }
    function n(o, c, l) {
      let h = c.array, u = c.updateRanges;
      if (i.bindBuffer(l, o), u.length === 0) i.bufferSubData(l, 0, h);
      else {
        u.sort((f, g) => f.start - g.start);
        let d = 0;
        for (let f = 1; f < u.length; f++) {
          let g = u[d], _ = u[f];
          _.start <= g.start + g.count + 1 ? g.count = Math.max(g.count, _.start + _.count - g.start) : (++d, u[d] = _);
        }
        u.length = d + 1;
        for (let f = 0, g = u.length; f < g; f++) {
          let _ = u[f];
          i.bufferSubData(l, _.start * h.BYTES_PER_ELEMENT, h, _.start, _.count);
        }
        c.clearUpdateRanges();
      }
      c.onUploadCallback();
    }
    function s(o) {
      return o.isInterleavedBufferAttribute && (o = o.data), e.get(o);
    }
    function r(o) {
      o.isInterleavedBufferAttribute && (o = o.data);
      let c = e.get(o);
      c && (i.deleteBuffer(c.buffer), e.delete(o));
    }
    function a(o, c) {
      if (o.isInterleavedBufferAttribute && (o = o.data), o.isGLBufferAttribute) {
        let h = e.get(o);
        (!h || h.version < o.version) && e.set(o, { buffer: o.buffer, type: o.type, bytesPerElement: o.elementSize, version: o.version });
        return;
      }
      let l = e.get(o);
      if (l === void 0) e.set(o, t(o, c));
      else if (l.version < o.version) {
        if (l.size !== o.array.byteLength) throw new Error("THREE.WebGLAttributes: The size of the buffer attribute's array buffer does not match the original size. Resizing buffer attributes is not supported.");
        n(l.buffer, o, c), l.version = o.version;
      }
    }
    return { get: s, remove: r, update: a };
  }
  var gf = `#ifdef USE_ALPHAHASH
	if ( diffuseColor.a < getAlphaHashThreshold( vPosition ) ) discard;
#endif`, _f = `#ifdef USE_ALPHAHASH
	const float ALPHA_HASH_SCALE = 0.05;
	float hash2D( vec2 value ) {
		return fract( 1.0e4 * sin( 17.0 * value.x + 0.1 * value.y ) * ( 0.1 + abs( sin( 13.0 * value.y + value.x ) ) ) );
	}
	float hash3D( vec3 value ) {
		return hash2D( vec2( hash2D( value.xy ), value.z ) );
	}
	float getAlphaHashThreshold( vec3 position ) {
		float maxDeriv = max(
			length( dFdx( position.xyz ) ),
			length( dFdy( position.xyz ) )
		);
		float pixScale = 1.0 / ( ALPHA_HASH_SCALE * maxDeriv );
		vec2 pixScales = vec2(
			exp2( floor( log2( pixScale ) ) ),
			exp2( ceil( log2( pixScale ) ) )
		);
		vec2 alpha = vec2(
			hash3D( floor( pixScales.x * position.xyz ) ),
			hash3D( floor( pixScales.y * position.xyz ) )
		);
		float lerpFactor = fract( log2( pixScale ) );
		float x = ( 1.0 - lerpFactor ) * alpha.x + lerpFactor * alpha.y;
		float a = min( lerpFactor, 1.0 - lerpFactor );
		vec3 cases = vec3(
			x * x / ( 2.0 * a * ( 1.0 - a ) ),
			( x - 0.5 * a ) / ( 1.0 - a ),
			1.0 - ( ( 1.0 - x ) * ( 1.0 - x ) / ( 2.0 * a * ( 1.0 - a ) ) )
		);
		float threshold = ( x < ( 1.0 - a ) )
			? ( ( x < a ) ? cases.x : cases.y )
			: cases.z;
		return clamp( threshold , 1.0e-6, 1.0 );
	}
#endif`, vf = `#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, vAlphaMapUv ).g;
#endif`, yf = `#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`, xf = `#ifdef USE_ALPHATEST
	#ifdef ALPHA_TO_COVERAGE
	diffuseColor.a = smoothstep( alphaTest, alphaTest + fwidth( diffuseColor.a ), diffuseColor.a );
	if ( diffuseColor.a == 0.0 ) discard;
	#else
	if ( diffuseColor.a < alphaTest ) discard;
	#endif
#endif`, bf = `#ifdef USE_ALPHATEST
	uniform float alphaTest;
#endif`, Mf = `#ifdef USE_AOMAP
	float ambientOcclusion = ( texture2D( aoMap, vAoMapUv ).r - 1.0 ) * aoMapIntensity + 1.0;
	reflectedLight.indirectDiffuse *= ambientOcclusion;
	#if defined( USE_CLEARCOAT ) 
		clearcoatSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_SHEEN ) 
		sheenSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_ENVMAP ) && defined( STANDARD )
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		reflectedLight.indirectSpecular *= computeSpecularOcclusion( dotNV, ambientOcclusion, material.roughness );
	#endif
#endif`, Sf = `#ifdef USE_AOMAP
	uniform sampler2D aoMap;
	uniform float aoMapIntensity;
#endif`, wf = `#ifdef USE_BATCHING
	#if ! defined( GL_ANGLE_multi_draw )
	#define gl_DrawID _gl_DrawID
	uniform int _gl_DrawID;
	#endif
	uniform highp sampler2D batchingTexture;
	uniform highp usampler2D batchingIdTexture;
	mat4 getBatchingMatrix( const in float i ) {
		int size = textureSize( batchingTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( batchingTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( batchingTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( batchingTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( batchingTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
	float getIndirectIndex( const in int i ) {
		int size = textureSize( batchingIdTexture, 0 ).x;
		int x = i % size;
		int y = i / size;
		return float( texelFetch( batchingIdTexture, ivec2( x, y ), 0 ).r );
	}
#endif
#ifdef USE_BATCHING_COLOR
	uniform sampler2D batchingColorTexture;
	vec3 getBatchingColor( const in float i ) {
		int size = textureSize( batchingColorTexture, 0 ).x;
		int j = int( i );
		int x = j % size;
		int y = j / size;
		return texelFetch( batchingColorTexture, ivec2( x, y ), 0 ).rgb;
	}
#endif`, Tf = `#ifdef USE_BATCHING
	mat4 batchingMatrix = getBatchingMatrix( getIndirectIndex( gl_DrawID ) );
#endif`, Ef = `vec3 transformed = vec3( position );
#ifdef USE_ALPHAHASH
	vPosition = vec3( position );
#endif`, Af = `vec3 objectNormal = vec3( normal );
#ifdef USE_TANGENT
	vec3 objectTangent = vec3( tangent.xyz );
#endif`, Rf = `float G_BlinnPhong_Implicit( ) {
	return 0.25;
}
float D_BlinnPhong( const in float shininess, const in float dotNH ) {
	return RECIPROCAL_PI * ( shininess * 0.5 + 1.0 ) * pow( dotNH, shininess );
}
vec3 BRDF_BlinnPhong( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 specularColor, const in float shininess ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( specularColor, 1.0, dotVH );
	float G = G_BlinnPhong_Implicit( );
	float D = D_BlinnPhong( shininess, dotNH );
	return F * ( G * D );
} // validated`, Cf = `#ifdef USE_IRIDESCENCE
	const mat3 XYZ_TO_REC709 = mat3(
		 3.2404542, -0.9692660,  0.0556434,
		-1.5371385,  1.8760108, -0.2040259,
		-0.4985314,  0.0415560,  1.0572252
	);
	vec3 Fresnel0ToIor( vec3 fresnel0 ) {
		vec3 sqrtF0 = sqrt( fresnel0 );
		return ( vec3( 1.0 ) + sqrtF0 ) / ( vec3( 1.0 ) - sqrtF0 );
	}
	vec3 IorToFresnel0( vec3 transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - vec3( incidentIor ) ) / ( transmittedIor + vec3( incidentIor ) ) );
	}
	float IorToFresnel0( float transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - incidentIor ) / ( transmittedIor + incidentIor ));
	}
	vec3 evalSensitivity( float OPD, vec3 shift ) {
		float phase = 2.0 * PI * OPD * 1.0e-9;
		vec3 val = vec3( 5.4856e-13, 4.4201e-13, 5.2481e-13 );
		vec3 pos = vec3( 1.6810e+06, 1.7953e+06, 2.2084e+06 );
		vec3 var = vec3( 4.3278e+09, 9.3046e+09, 6.6121e+09 );
		vec3 xyz = val * sqrt( 2.0 * PI * var ) * cos( pos * phase + shift ) * exp( - pow2( phase ) * var );
		xyz.x += 9.7470e-14 * sqrt( 2.0 * PI * 4.5282e+09 ) * cos( 2.2399e+06 * phase + shift[ 0 ] ) * exp( - 4.5282e+09 * pow2( phase ) );
		xyz /= 1.0685e-7;
		vec3 rgb = XYZ_TO_REC709 * xyz;
		return rgb;
	}
	vec3 evalIridescence( float outsideIOR, float eta2, float cosTheta1, float thinFilmThickness, vec3 baseF0 ) {
		vec3 I;
		float iridescenceIOR = mix( outsideIOR, eta2, smoothstep( 0.0, 0.03, thinFilmThickness ) );
		float sinTheta2Sq = pow2( outsideIOR / iridescenceIOR ) * ( 1.0 - pow2( cosTheta1 ) );
		float cosTheta2Sq = 1.0 - sinTheta2Sq;
		if ( cosTheta2Sq < 0.0 ) {
			return vec3( 1.0 );
		}
		float cosTheta2 = sqrt( cosTheta2Sq );
		float R0 = IorToFresnel0( iridescenceIOR, outsideIOR );
		float R12 = F_Schlick( R0, 1.0, cosTheta1 );
		float T121 = 1.0 - R12;
		float phi12 = 0.0;
		if ( iridescenceIOR < outsideIOR ) phi12 = PI;
		float phi21 = PI - phi12;
		vec3 baseIOR = Fresnel0ToIor( clamp( baseF0, 0.0, 0.9999 ) );		vec3 R1 = IorToFresnel0( baseIOR, iridescenceIOR );
		vec3 R23 = F_Schlick( R1, 1.0, cosTheta2 );
		vec3 phi23 = vec3( 0.0 );
		if ( baseIOR[ 0 ] < iridescenceIOR ) phi23[ 0 ] = PI;
		if ( baseIOR[ 1 ] < iridescenceIOR ) phi23[ 1 ] = PI;
		if ( baseIOR[ 2 ] < iridescenceIOR ) phi23[ 2 ] = PI;
		float OPD = 2.0 * iridescenceIOR * thinFilmThickness * cosTheta2;
		vec3 phi = vec3( phi21 ) + phi23;
		vec3 R123 = clamp( R12 * R23, 1e-5, 0.9999 );
		vec3 r123 = sqrt( R123 );
		vec3 Rs = pow2( T121 ) * R23 / ( vec3( 1.0 ) - R123 );
		vec3 C0 = R12 + Rs;
		I = C0;
		vec3 Cm = Rs - T121;
		for ( int m = 1; m <= 2; ++ m ) {
			Cm *= r123;
			vec3 Sm = 2.0 * evalSensitivity( float( m ) * OPD, float( m ) * phi );
			I += Cm * Sm;
		}
		return max( I, vec3( 0.0 ) );
	}
#endif`, If = `#ifdef USE_BUMPMAP
	uniform sampler2D bumpMap;
	uniform float bumpScale;
	vec2 dHdxy_fwd() {
		vec2 dSTdx = dFdx( vBumpMapUv );
		vec2 dSTdy = dFdy( vBumpMapUv );
		float Hll = bumpScale * texture2D( bumpMap, vBumpMapUv ).x;
		float dBx = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdx ).x - Hll;
		float dBy = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdy ).x - Hll;
		return vec2( dBx, dBy );
	}
	vec3 perturbNormalArb( vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection ) {
		vec3 vSigmaX = normalize( dFdx( surf_pos.xyz ) );
		vec3 vSigmaY = normalize( dFdy( surf_pos.xyz ) );
		vec3 vN = surf_norm;
		vec3 R1 = cross( vSigmaY, vN );
		vec3 R2 = cross( vN, vSigmaX );
		float fDet = dot( vSigmaX, R1 ) * faceDirection;
		vec3 vGrad = sign( fDet ) * ( dHdxy.x * R1 + dHdxy.y * R2 );
		return normalize( abs( fDet ) * surf_norm - vGrad );
	}
#endif`, Pf = `#if NUM_CLIPPING_PLANES > 0
	vec4 plane;
	#ifdef ALPHA_TO_COVERAGE
		float distanceToPlane, distanceGradient;
		float clipOpacity = 1.0;
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
			distanceGradient = fwidth( distanceToPlane ) / 2.0;
			clipOpacity *= smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			if ( clipOpacity == 0.0 ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			float unionClipOpacity = 1.0;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
				distanceGradient = fwidth( distanceToPlane ) / 2.0;
				unionClipOpacity *= 1.0 - smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			}
			#pragma unroll_loop_end
			clipOpacity *= 1.0 - unionClipOpacity;
		#endif
		diffuseColor.a *= clipOpacity;
		if ( diffuseColor.a == 0.0 ) discard;
	#else
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			if ( dot( vClipPosition, plane.xyz ) > plane.w ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			bool clipped = true;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				clipped = ( dot( vClipPosition, plane.xyz ) > plane.w ) && clipped;
			}
			#pragma unroll_loop_end
			if ( clipped ) discard;
		#endif
	#endif
#endif`, Lf = `#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
	uniform vec4 clippingPlanes[ NUM_CLIPPING_PLANES ];
#endif`, Df = `#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
#endif`, Uf = `#if NUM_CLIPPING_PLANES > 0
	vClipPosition = - mvPosition.xyz;
#endif`, Nf = `#if defined( USE_COLOR_ALPHA )
	diffuseColor *= vColor;
#elif defined( USE_COLOR )
	diffuseColor.rgb *= vColor;
#endif`, Ff = `#if defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#elif defined( USE_COLOR )
	varying vec3 vColor;
#endif`, Of = `#if defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#elif defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	varying vec3 vColor;
#endif`, Bf = `#if defined( USE_COLOR_ALPHA )
	vColor = vec4( 1.0 );
#elif defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	vColor = vec3( 1.0 );
#endif
#ifdef USE_COLOR
	vColor *= color;
#endif
#ifdef USE_INSTANCING_COLOR
	vColor.xyz *= instanceColor.xyz;
#endif
#ifdef USE_BATCHING_COLOR
	vec3 batchingColor = getBatchingColor( getIndirectIndex( gl_DrawID ) );
	vColor.xyz *= batchingColor.xyz;
#endif`, kf = `#define PI 3.141592653589793
#define PI2 6.283185307179586
#define PI_HALF 1.5707963267948966
#define RECIPROCAL_PI 0.3183098861837907
#define RECIPROCAL_PI2 0.15915494309189535
#define EPSILON 1e-6
#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
#define whiteComplement( a ) ( 1.0 - saturate( a ) )
float pow2( const in float x ) { return x*x; }
vec3 pow2( const in vec3 x ) { return x*x; }
float pow3( const in float x ) { return x*x*x; }
float pow4( const in float x ) { float x2 = x*x; return x2*x2; }
float max3( const in vec3 v ) { return max( max( v.x, v.y ), v.z ); }
float average( const in vec3 v ) { return dot( v, vec3( 0.3333333 ) ); }
highp float rand( const in vec2 uv ) {
	const highp float a = 12.9898, b = 78.233, c = 43758.5453;
	highp float dt = dot( uv.xy, vec2( a,b ) ), sn = mod( dt, PI );
	return fract( sin( sn ) * c );
}
#ifdef HIGH_PRECISION
	float precisionSafeLength( vec3 v ) { return length( v ); }
#else
	float precisionSafeLength( vec3 v ) {
		float maxComponent = max3( abs( v ) );
		return length( v / maxComponent ) * maxComponent;
	}
#endif
struct IncidentLight {
	vec3 color;
	vec3 direction;
	bool visible;
};
struct ReflectedLight {
	vec3 directDiffuse;
	vec3 directSpecular;
	vec3 indirectDiffuse;
	vec3 indirectSpecular;
};
#ifdef USE_ALPHAHASH
	varying vec3 vPosition;
#endif
vec3 transformDirection( in vec3 dir, in mat4 matrix ) {
	return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );
}
vec3 inverseTransformDirection( in vec3 dir, in mat4 matrix ) {
	return normalize( ( vec4( dir, 0.0 ) * matrix ).xyz );
}
mat3 transposeMat3( const in mat3 m ) {
	mat3 tmp;
	tmp[ 0 ] = vec3( m[ 0 ].x, m[ 1 ].x, m[ 2 ].x );
	tmp[ 1 ] = vec3( m[ 0 ].y, m[ 1 ].y, m[ 2 ].y );
	tmp[ 2 ] = vec3( m[ 0 ].z, m[ 1 ].z, m[ 2 ].z );
	return tmp;
}
bool isPerspectiveMatrix( mat4 m ) {
	return m[ 2 ][ 3 ] == - 1.0;
}
vec2 equirectUv( in vec3 dir ) {
	float u = atan( dir.z, dir.x ) * RECIPROCAL_PI2 + 0.5;
	float v = asin( clamp( dir.y, - 1.0, 1.0 ) ) * RECIPROCAL_PI + 0.5;
	return vec2( u, v );
}
vec3 BRDF_Lambert( const in vec3 diffuseColor ) {
	return RECIPROCAL_PI * diffuseColor;
}
vec3 F_Schlick( const in vec3 f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
}
float F_Schlick( const in float f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
} // validated`, zf = `#ifdef ENVMAP_TYPE_CUBE_UV
	#define cubeUV_minMipLevel 4.0
	#define cubeUV_minTileSize 16.0
	float getFace( vec3 direction ) {
		vec3 absDirection = abs( direction );
		float face = - 1.0;
		if ( absDirection.x > absDirection.z ) {
			if ( absDirection.x > absDirection.y )
				face = direction.x > 0.0 ? 0.0 : 3.0;
			else
				face = direction.y > 0.0 ? 1.0 : 4.0;
		} else {
			if ( absDirection.z > absDirection.y )
				face = direction.z > 0.0 ? 2.0 : 5.0;
			else
				face = direction.y > 0.0 ? 1.0 : 4.0;
		}
		return face;
	}
	vec2 getUV( vec3 direction, float face ) {
		vec2 uv;
		if ( face == 0.0 ) {
			uv = vec2( direction.z, direction.y ) / abs( direction.x );
		} else if ( face == 1.0 ) {
			uv = vec2( - direction.x, - direction.z ) / abs( direction.y );
		} else if ( face == 2.0 ) {
			uv = vec2( - direction.x, direction.y ) / abs( direction.z );
		} else if ( face == 3.0 ) {
			uv = vec2( - direction.z, direction.y ) / abs( direction.x );
		} else if ( face == 4.0 ) {
			uv = vec2( - direction.x, direction.z ) / abs( direction.y );
		} else {
			uv = vec2( direction.x, direction.y ) / abs( direction.z );
		}
		return 0.5 * ( uv + 1.0 );
	}
	vec3 bilinearCubeUV( sampler2D envMap, vec3 direction, float mipInt ) {
		float face = getFace( direction );
		float filterInt = max( cubeUV_minMipLevel - mipInt, 0.0 );
		mipInt = max( mipInt, cubeUV_minMipLevel );
		float faceSize = exp2( mipInt );
		highp vec2 uv = getUV( direction, face ) * ( faceSize - 2.0 ) + 1.0;
		if ( face > 2.0 ) {
			uv.y += faceSize;
			face -= 3.0;
		}
		uv.x += face * faceSize;
		uv.x += filterInt * 3.0 * cubeUV_minTileSize;
		uv.y += 4.0 * ( exp2( CUBEUV_MAX_MIP ) - faceSize );
		uv.x *= CUBEUV_TEXEL_WIDTH;
		uv.y *= CUBEUV_TEXEL_HEIGHT;
		#ifdef texture2DGradEXT
			return texture2DGradEXT( envMap, uv, vec2( 0.0 ), vec2( 0.0 ) ).rgb;
		#else
			return texture2D( envMap, uv ).rgb;
		#endif
	}
	#define cubeUV_r0 1.0
	#define cubeUV_m0 - 2.0
	#define cubeUV_r1 0.8
	#define cubeUV_m1 - 1.0
	#define cubeUV_r4 0.4
	#define cubeUV_m4 2.0
	#define cubeUV_r5 0.305
	#define cubeUV_m5 3.0
	#define cubeUV_r6 0.21
	#define cubeUV_m6 4.0
	float roughnessToMip( float roughness ) {
		float mip = 0.0;
		if ( roughness >= cubeUV_r1 ) {
			mip = ( cubeUV_r0 - roughness ) * ( cubeUV_m1 - cubeUV_m0 ) / ( cubeUV_r0 - cubeUV_r1 ) + cubeUV_m0;
		} else if ( roughness >= cubeUV_r4 ) {
			mip = ( cubeUV_r1 - roughness ) * ( cubeUV_m4 - cubeUV_m1 ) / ( cubeUV_r1 - cubeUV_r4 ) + cubeUV_m1;
		} else if ( roughness >= cubeUV_r5 ) {
			mip = ( cubeUV_r4 - roughness ) * ( cubeUV_m5 - cubeUV_m4 ) / ( cubeUV_r4 - cubeUV_r5 ) + cubeUV_m4;
		} else if ( roughness >= cubeUV_r6 ) {
			mip = ( cubeUV_r5 - roughness ) * ( cubeUV_m6 - cubeUV_m5 ) / ( cubeUV_r5 - cubeUV_r6 ) + cubeUV_m5;
		} else {
			mip = - 2.0 * log2( 1.16 * roughness );		}
		return mip;
	}
	vec4 textureCubeUV( sampler2D envMap, vec3 sampleDir, float roughness ) {
		float mip = clamp( roughnessToMip( roughness ), cubeUV_m0, CUBEUV_MAX_MIP );
		float mipF = fract( mip );
		float mipInt = floor( mip );
		vec3 color0 = bilinearCubeUV( envMap, sampleDir, mipInt );
		if ( mipF == 0.0 ) {
			return vec4( color0, 1.0 );
		} else {
			vec3 color1 = bilinearCubeUV( envMap, sampleDir, mipInt + 1.0 );
			return vec4( mix( color0, color1, mipF ), 1.0 );
		}
	}
#endif`, Vf = `vec3 transformedNormal = objectNormal;
#ifdef USE_TANGENT
	vec3 transformedTangent = objectTangent;
#endif
#ifdef USE_BATCHING
	mat3 bm = mat3( batchingMatrix );
	transformedNormal /= vec3( dot( bm[ 0 ], bm[ 0 ] ), dot( bm[ 1 ], bm[ 1 ] ), dot( bm[ 2 ], bm[ 2 ] ) );
	transformedNormal = bm * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = bm * transformedTangent;
	#endif
#endif
#ifdef USE_INSTANCING
	mat3 im = mat3( instanceMatrix );
	transformedNormal /= vec3( dot( im[ 0 ], im[ 0 ] ), dot( im[ 1 ], im[ 1 ] ), dot( im[ 2 ], im[ 2 ] ) );
	transformedNormal = im * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = im * transformedTangent;
	#endif
#endif
transformedNormal = normalMatrix * transformedNormal;
#ifdef FLIP_SIDED
	transformedNormal = - transformedNormal;
#endif
#ifdef USE_TANGENT
	transformedTangent = ( modelViewMatrix * vec4( transformedTangent, 0.0 ) ).xyz;
	#ifdef FLIP_SIDED
		transformedTangent = - transformedTangent;
	#endif
#endif`, Hf = `#ifdef USE_DISPLACEMENTMAP
	uniform sampler2D displacementMap;
	uniform float displacementScale;
	uniform float displacementBias;
#endif`, Gf = `#ifdef USE_DISPLACEMENTMAP
	transformed += normalize( objectNormal ) * ( texture2D( displacementMap, vDisplacementMapUv ).x * displacementScale + displacementBias );
#endif`, Wf = `#ifdef USE_EMISSIVEMAP
	vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
	#ifdef DECODE_VIDEO_TEXTURE_EMISSIVE
		emissiveColor = sRGBTransferEOTF( emissiveColor );
	#endif
	totalEmissiveRadiance *= emissiveColor.rgb;
#endif`, Xf = `#ifdef USE_EMISSIVEMAP
	uniform sampler2D emissiveMap;
#endif`, qf = "gl_FragColor = linearToOutputTexel( gl_FragColor );", $f = `vec4 LinearTransferOETF( in vec4 value ) {
	return value;
}
vec4 sRGBTransferEOTF( in vec4 value ) {
	return vec4( mix( pow( value.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), value.rgb * 0.0773993808, vec3( lessThanEqual( value.rgb, vec3( 0.04045 ) ) ) ), value.a );
}
vec4 sRGBTransferOETF( in vec4 value ) {
	return vec4( mix( pow( value.rgb, vec3( 0.41666 ) ) * 1.055 - vec3( 0.055 ), value.rgb * 12.92, vec3( lessThanEqual( value.rgb, vec3( 0.0031308 ) ) ) ), value.a );
}`, Yf = `#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vec3 cameraToFrag;
		if ( isOrthographic ) {
			cameraToFrag = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToFrag = normalize( vWorldPosition - cameraPosition );
		}
		vec3 worldNormal = inverseTransformDirection( normal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vec3 reflectVec = reflect( cameraToFrag, worldNormal );
		#else
			vec3 reflectVec = refract( cameraToFrag, worldNormal, refractionRatio );
		#endif
	#else
		vec3 reflectVec = vReflect;
	#endif
	#ifdef ENVMAP_TYPE_CUBE
		vec4 envColor = textureCube( envMap, envMapRotation * vec3( flipEnvMap * reflectVec.x, reflectVec.yz ) );
	#else
		vec4 envColor = vec4( 0.0 );
	#endif
	#ifdef ENVMAP_BLENDING_MULTIPLY
		outgoingLight = mix( outgoingLight, outgoingLight * envColor.xyz, specularStrength * reflectivity );
	#elif defined( ENVMAP_BLENDING_MIX )
		outgoingLight = mix( outgoingLight, envColor.xyz, specularStrength * reflectivity );
	#elif defined( ENVMAP_BLENDING_ADD )
		outgoingLight += envColor.xyz * specularStrength * reflectivity;
	#endif
#endif`, Zf = `#ifdef USE_ENVMAP
	uniform float envMapIntensity;
	uniform float flipEnvMap;
	uniform mat3 envMapRotation;
	#ifdef ENVMAP_TYPE_CUBE
		uniform samplerCube envMap;
	#else
		uniform sampler2D envMap;
	#endif
	
#endif`, Jf = `#ifdef USE_ENVMAP
	uniform float reflectivity;
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		varying vec3 vWorldPosition;
		uniform float refractionRatio;
	#else
		varying vec3 vReflect;
	#endif
#endif`, Kf = `#ifdef USE_ENVMAP
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		
		varying vec3 vWorldPosition;
	#else
		varying vec3 vReflect;
		uniform float refractionRatio;
	#endif
#endif`, jf = `#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vWorldPosition = worldPosition.xyz;
	#else
		vec3 cameraToVertex;
		if ( isOrthographic ) {
			cameraToVertex = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToVertex = normalize( worldPosition.xyz - cameraPosition );
		}
		vec3 worldNormal = inverseTransformDirection( transformedNormal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vReflect = reflect( cameraToVertex, worldNormal );
		#else
			vReflect = refract( cameraToVertex, worldNormal, refractionRatio );
		#endif
	#endif
#endif`, Qf = `#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
#endif`, ep = `#ifdef USE_FOG
	varying float vFogDepth;
#endif`, tp = `#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`, np = `#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
#endif`, ip = `#ifdef USE_GRADIENTMAP
	uniform sampler2D gradientMap;
#endif
vec3 getGradientIrradiance( vec3 normal, vec3 lightDirection ) {
	float dotNL = dot( normal, lightDirection );
	vec2 coord = vec2( dotNL * 0.5 + 0.5, 0.0 );
	#ifdef USE_GRADIENTMAP
		return vec3( texture2D( gradientMap, coord ).r );
	#else
		vec2 fw = fwidth( coord ) * 0.5;
		return mix( vec3( 0.7 ), vec3( 1.0 ), smoothstep( 0.7 - fw.x, 0.7 + fw.x, coord.x ) );
	#endif
}`, sp = `#ifdef USE_LIGHTMAP
	uniform sampler2D lightMap;
	uniform float lightMapIntensity;
#endif`, rp = `LambertMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularStrength = specularStrength;`, ap = `varying vec3 vViewPosition;
struct LambertMaterial {
	vec3 diffuseColor;
	float specularStrength;
};
void RE_Direct_Lambert( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Lambert( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Lambert
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Lambert`, op = `uniform bool receiveShadow;
uniform vec3 ambientLightColor;
#if defined( USE_LIGHT_PROBES )
	uniform vec3 lightProbe[ 9 ];
#endif
vec3 shGetIrradianceAt( in vec3 normal, in vec3 shCoefficients[ 9 ] ) {
	float x = normal.x, y = normal.y, z = normal.z;
	vec3 result = shCoefficients[ 0 ] * 0.886227;
	result += shCoefficients[ 1 ] * 2.0 * 0.511664 * y;
	result += shCoefficients[ 2 ] * 2.0 * 0.511664 * z;
	result += shCoefficients[ 3 ] * 2.0 * 0.511664 * x;
	result += shCoefficients[ 4 ] * 2.0 * 0.429043 * x * y;
	result += shCoefficients[ 5 ] * 2.0 * 0.429043 * y * z;
	result += shCoefficients[ 6 ] * ( 0.743125 * z * z - 0.247708 );
	result += shCoefficients[ 7 ] * 2.0 * 0.429043 * x * z;
	result += shCoefficients[ 8 ] * 0.429043 * ( x * x - y * y );
	return result;
}
vec3 getLightProbeIrradiance( const in vec3 lightProbe[ 9 ], const in vec3 normal ) {
	vec3 worldNormal = inverseTransformDirection( normal, viewMatrix );
	vec3 irradiance = shGetIrradianceAt( worldNormal, lightProbe );
	return irradiance;
}
vec3 getAmbientLightIrradiance( const in vec3 ambientLightColor ) {
	vec3 irradiance = ambientLightColor;
	return irradiance;
}
float getDistanceAttenuation( const in float lightDistance, const in float cutoffDistance, const in float decayExponent ) {
	float distanceFalloff = 1.0 / max( pow( lightDistance, decayExponent ), 0.01 );
	if ( cutoffDistance > 0.0 ) {
		distanceFalloff *= pow2( saturate( 1.0 - pow4( lightDistance / cutoffDistance ) ) );
	}
	return distanceFalloff;
}
float getSpotAttenuation( const in float coneCosine, const in float penumbraCosine, const in float angleCosine ) {
	return smoothstep( coneCosine, penumbraCosine, angleCosine );
}
#if NUM_DIR_LIGHTS > 0
	struct DirectionalLight {
		vec3 direction;
		vec3 color;
	};
	uniform DirectionalLight directionalLights[ NUM_DIR_LIGHTS ];
	void getDirectionalLightInfo( const in DirectionalLight directionalLight, out IncidentLight light ) {
		light.color = directionalLight.color;
		light.direction = directionalLight.direction;
		light.visible = true;
	}
#endif
#if NUM_POINT_LIGHTS > 0
	struct PointLight {
		vec3 position;
		vec3 color;
		float distance;
		float decay;
	};
	uniform PointLight pointLights[ NUM_POINT_LIGHTS ];
	void getPointLightInfo( const in PointLight pointLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = pointLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float lightDistance = length( lVector );
		light.color = pointLight.color;
		light.color *= getDistanceAttenuation( lightDistance, pointLight.distance, pointLight.decay );
		light.visible = ( light.color != vec3( 0.0 ) );
	}
#endif
#if NUM_SPOT_LIGHTS > 0
	struct SpotLight {
		vec3 position;
		vec3 direction;
		vec3 color;
		float distance;
		float decay;
		float coneCos;
		float penumbraCos;
	};
	uniform SpotLight spotLights[ NUM_SPOT_LIGHTS ];
	void getSpotLightInfo( const in SpotLight spotLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = spotLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float angleCos = dot( light.direction, spotLight.direction );
		float spotAttenuation = getSpotAttenuation( spotLight.coneCos, spotLight.penumbraCos, angleCos );
		if ( spotAttenuation > 0.0 ) {
			float lightDistance = length( lVector );
			light.color = spotLight.color * spotAttenuation;
			light.color *= getDistanceAttenuation( lightDistance, spotLight.distance, spotLight.decay );
			light.visible = ( light.color != vec3( 0.0 ) );
		} else {
			light.color = vec3( 0.0 );
			light.visible = false;
		}
	}
#endif
#if NUM_RECT_AREA_LIGHTS > 0
	struct RectAreaLight {
		vec3 color;
		vec3 position;
		vec3 halfWidth;
		vec3 halfHeight;
	};
	uniform sampler2D ltc_1;	uniform sampler2D ltc_2;
	uniform RectAreaLight rectAreaLights[ NUM_RECT_AREA_LIGHTS ];
#endif
#if NUM_HEMI_LIGHTS > 0
	struct HemisphereLight {
		vec3 direction;
		vec3 skyColor;
		vec3 groundColor;
	};
	uniform HemisphereLight hemisphereLights[ NUM_HEMI_LIGHTS ];
	vec3 getHemisphereLightIrradiance( const in HemisphereLight hemiLight, const in vec3 normal ) {
		float dotNL = dot( normal, hemiLight.direction );
		float hemiDiffuseWeight = 0.5 * dotNL + 0.5;
		vec3 irradiance = mix( hemiLight.groundColor, hemiLight.skyColor, hemiDiffuseWeight );
		return irradiance;
	}
#endif`, lp = `#ifdef USE_ENVMAP
	vec3 getIBLIrradiance( const in vec3 normal ) {
		#ifdef ENVMAP_TYPE_CUBE_UV
			vec3 worldNormal = inverseTransformDirection( normal, viewMatrix );
			vec4 envMapColor = textureCubeUV( envMap, envMapRotation * worldNormal, 1.0 );
			return PI * envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	vec3 getIBLRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
		#ifdef ENVMAP_TYPE_CUBE_UV
			vec3 reflectVec = reflect( - viewDir, normal );
			reflectVec = normalize( mix( reflectVec, normal, roughness * roughness) );
			reflectVec = inverseTransformDirection( reflectVec, viewMatrix );
			vec4 envMapColor = textureCubeUV( envMap, envMapRotation * reflectVec, roughness );
			return envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	#ifdef USE_ANISOTROPY
		vec3 getIBLAnisotropyRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
			#ifdef ENVMAP_TYPE_CUBE_UV
				vec3 bentNormal = cross( bitangent, viewDir );
				bentNormal = normalize( cross( bentNormal, bitangent ) );
				bentNormal = normalize( mix( bentNormal, normal, pow2( pow2( 1.0 - anisotropy * ( 1.0 - roughness ) ) ) ) );
				return getIBLRadiance( viewDir, bentNormal, roughness );
			#else
				return vec3( 0.0 );
			#endif
		}
	#endif
#endif`, cp = `ToonMaterial material;
material.diffuseColor = diffuseColor.rgb;`, hp = `varying vec3 vViewPosition;
struct ToonMaterial {
	vec3 diffuseColor;
};
void RE_Direct_Toon( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 irradiance = getGradientIrradiance( geometryNormal, directLight.direction ) * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Toon( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Toon
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Toon`, up = `BlinnPhongMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularColor = specular;
material.specularShininess = shininess;
material.specularStrength = specularStrength;`, dp = `varying vec3 vViewPosition;
struct BlinnPhongMaterial {
	vec3 diffuseColor;
	vec3 specularColor;
	float specularShininess;
	float specularStrength;
};
void RE_Direct_BlinnPhong( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
	reflectedLight.directSpecular += irradiance * BRDF_BlinnPhong( directLight.direction, geometryViewDir, geometryNormal, material.specularColor, material.specularShininess ) * material.specularStrength;
}
void RE_IndirectDiffuse_BlinnPhong( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_BlinnPhong
#define RE_IndirectDiffuse		RE_IndirectDiffuse_BlinnPhong`, fp = `PhysicalMaterial material;
material.diffuseColor = diffuseColor.rgb * ( 1.0 - metalnessFactor );
vec3 dxy = max( abs( dFdx( nonPerturbedNormal ) ), abs( dFdy( nonPerturbedNormal ) ) );
float geometryRoughness = max( max( dxy.x, dxy.y ), dxy.z );
material.roughness = max( roughnessFactor, 0.0525 );material.roughness += geometryRoughness;
material.roughness = min( material.roughness, 1.0 );
#ifdef IOR
	material.ior = ior;
	#ifdef USE_SPECULAR
		float specularIntensityFactor = specularIntensity;
		vec3 specularColorFactor = specularColor;
		#ifdef USE_SPECULAR_COLORMAP
			specularColorFactor *= texture2D( specularColorMap, vSpecularColorMapUv ).rgb;
		#endif
		#ifdef USE_SPECULAR_INTENSITYMAP
			specularIntensityFactor *= texture2D( specularIntensityMap, vSpecularIntensityMapUv ).a;
		#endif
		material.specularF90 = mix( specularIntensityFactor, 1.0, metalnessFactor );
	#else
		float specularIntensityFactor = 1.0;
		vec3 specularColorFactor = vec3( 1.0 );
		material.specularF90 = 1.0;
	#endif
	material.specularColor = mix( min( pow2( ( material.ior - 1.0 ) / ( material.ior + 1.0 ) ) * specularColorFactor, vec3( 1.0 ) ) * specularIntensityFactor, diffuseColor.rgb, metalnessFactor );
#else
	material.specularColor = mix( vec3( 0.04 ), diffuseColor.rgb, metalnessFactor );
	material.specularF90 = 1.0;
#endif
#ifdef USE_CLEARCOAT
	material.clearcoat = clearcoat;
	material.clearcoatRoughness = clearcoatRoughness;
	material.clearcoatF0 = vec3( 0.04 );
	material.clearcoatF90 = 1.0;
	#ifdef USE_CLEARCOATMAP
		material.clearcoat *= texture2D( clearcoatMap, vClearcoatMapUv ).x;
	#endif
	#ifdef USE_CLEARCOAT_ROUGHNESSMAP
		material.clearcoatRoughness *= texture2D( clearcoatRoughnessMap, vClearcoatRoughnessMapUv ).y;
	#endif
	material.clearcoat = saturate( material.clearcoat );	material.clearcoatRoughness = max( material.clearcoatRoughness, 0.0525 );
	material.clearcoatRoughness += geometryRoughness;
	material.clearcoatRoughness = min( material.clearcoatRoughness, 1.0 );
#endif
#ifdef USE_DISPERSION
	material.dispersion = dispersion;
#endif
#ifdef USE_IRIDESCENCE
	material.iridescence = iridescence;
	material.iridescenceIOR = iridescenceIOR;
	#ifdef USE_IRIDESCENCEMAP
		material.iridescence *= texture2D( iridescenceMap, vIridescenceMapUv ).r;
	#endif
	#ifdef USE_IRIDESCENCE_THICKNESSMAP
		material.iridescenceThickness = (iridescenceThicknessMaximum - iridescenceThicknessMinimum) * texture2D( iridescenceThicknessMap, vIridescenceThicknessMapUv ).g + iridescenceThicknessMinimum;
	#else
		material.iridescenceThickness = iridescenceThicknessMaximum;
	#endif
#endif
#ifdef USE_SHEEN
	material.sheenColor = sheenColor;
	#ifdef USE_SHEEN_COLORMAP
		material.sheenColor *= texture2D( sheenColorMap, vSheenColorMapUv ).rgb;
	#endif
	material.sheenRoughness = clamp( sheenRoughness, 0.07, 1.0 );
	#ifdef USE_SHEEN_ROUGHNESSMAP
		material.sheenRoughness *= texture2D( sheenRoughnessMap, vSheenRoughnessMapUv ).a;
	#endif
#endif
#ifdef USE_ANISOTROPY
	#ifdef USE_ANISOTROPYMAP
		mat2 anisotropyMat = mat2( anisotropyVector.x, anisotropyVector.y, - anisotropyVector.y, anisotropyVector.x );
		vec3 anisotropyPolar = texture2D( anisotropyMap, vAnisotropyMapUv ).rgb;
		vec2 anisotropyV = anisotropyMat * normalize( 2.0 * anisotropyPolar.rg - vec2( 1.0 ) ) * anisotropyPolar.b;
	#else
		vec2 anisotropyV = anisotropyVector;
	#endif
	material.anisotropy = length( anisotropyV );
	if( material.anisotropy == 0.0 ) {
		anisotropyV = vec2( 1.0, 0.0 );
	} else {
		anisotropyV /= material.anisotropy;
		material.anisotropy = saturate( material.anisotropy );
	}
	material.alphaT = mix( pow2( material.roughness ), 1.0, pow2( material.anisotropy ) );
	material.anisotropyT = tbn[ 0 ] * anisotropyV.x + tbn[ 1 ] * anisotropyV.y;
	material.anisotropyB = tbn[ 1 ] * anisotropyV.x - tbn[ 0 ] * anisotropyV.y;
#endif`, pp = `struct PhysicalMaterial {
	vec3 diffuseColor;
	float roughness;
	vec3 specularColor;
	float specularF90;
	float dispersion;
	#ifdef USE_CLEARCOAT
		float clearcoat;
		float clearcoatRoughness;
		vec3 clearcoatF0;
		float clearcoatF90;
	#endif
	#ifdef USE_IRIDESCENCE
		float iridescence;
		float iridescenceIOR;
		float iridescenceThickness;
		vec3 iridescenceFresnel;
		vec3 iridescenceF0;
	#endif
	#ifdef USE_SHEEN
		vec3 sheenColor;
		float sheenRoughness;
	#endif
	#ifdef IOR
		float ior;
	#endif
	#ifdef USE_TRANSMISSION
		float transmission;
		float transmissionAlpha;
		float thickness;
		float attenuationDistance;
		vec3 attenuationColor;
	#endif
	#ifdef USE_ANISOTROPY
		float anisotropy;
		float alphaT;
		vec3 anisotropyT;
		vec3 anisotropyB;
	#endif
};
vec3 clearcoatSpecularDirect = vec3( 0.0 );
vec3 clearcoatSpecularIndirect = vec3( 0.0 );
vec3 sheenSpecularDirect = vec3( 0.0 );
vec3 sheenSpecularIndirect = vec3(0.0 );
vec3 Schlick_to_F0( const in vec3 f, const in float f90, const in float dotVH ) {
    float x = clamp( 1.0 - dotVH, 0.0, 1.0 );
    float x2 = x * x;
    float x5 = clamp( x * x2 * x2, 0.0, 0.9999 );
    return ( f - vec3( f90 ) * x5 ) / ( 1.0 - x5 );
}
float V_GGX_SmithCorrelated( const in float alpha, const in float dotNL, const in float dotNV ) {
	float a2 = pow2( alpha );
	float gv = dotNL * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNV ) );
	float gl = dotNV * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNL ) );
	return 0.5 / max( gv + gl, EPSILON );
}
float D_GGX( const in float alpha, const in float dotNH ) {
	float a2 = pow2( alpha );
	float denom = pow2( dotNH ) * ( a2 - 1.0 ) + 1.0;
	return RECIPROCAL_PI * a2 / pow2( denom );
}
#ifdef USE_ANISOTROPY
	float V_GGX_SmithCorrelated_Anisotropic( const in float alphaT, const in float alphaB, const in float dotTV, const in float dotBV, const in float dotTL, const in float dotBL, const in float dotNV, const in float dotNL ) {
		float gv = dotNL * length( vec3( alphaT * dotTV, alphaB * dotBV, dotNV ) );
		float gl = dotNV * length( vec3( alphaT * dotTL, alphaB * dotBL, dotNL ) );
		float v = 0.5 / ( gv + gl );
		return saturate(v);
	}
	float D_GGX_Anisotropic( const in float alphaT, const in float alphaB, const in float dotNH, const in float dotTH, const in float dotBH ) {
		float a2 = alphaT * alphaB;
		highp vec3 v = vec3( alphaB * dotTH, alphaT * dotBH, a2 * dotNH );
		highp float v2 = dot( v, v );
		float w2 = a2 / v2;
		return RECIPROCAL_PI * a2 * pow2 ( w2 );
	}
#endif
#ifdef USE_CLEARCOAT
	vec3 BRDF_GGX_Clearcoat( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material) {
		vec3 f0 = material.clearcoatF0;
		float f90 = material.clearcoatF90;
		float roughness = material.clearcoatRoughness;
		float alpha = pow2( roughness );
		vec3 halfDir = normalize( lightDir + viewDir );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float dotNH = saturate( dot( normal, halfDir ) );
		float dotVH = saturate( dot( viewDir, halfDir ) );
		vec3 F = F_Schlick( f0, f90, dotVH );
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
		return F * ( V * D );
	}
#endif
vec3 BRDF_GGX( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material ) {
	vec3 f0 = material.specularColor;
	float f90 = material.specularF90;
	float roughness = material.roughness;
	float alpha = pow2( roughness );
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( f0, f90, dotVH );
	#ifdef USE_IRIDESCENCE
		F = mix( F, material.iridescenceFresnel, material.iridescence );
	#endif
	#ifdef USE_ANISOTROPY
		float dotTL = dot( material.anisotropyT, lightDir );
		float dotTV = dot( material.anisotropyT, viewDir );
		float dotTH = dot( material.anisotropyT, halfDir );
		float dotBL = dot( material.anisotropyB, lightDir );
		float dotBV = dot( material.anisotropyB, viewDir );
		float dotBH = dot( material.anisotropyB, halfDir );
		float V = V_GGX_SmithCorrelated_Anisotropic( material.alphaT, alpha, dotTV, dotBV, dotTL, dotBL, dotNV, dotNL );
		float D = D_GGX_Anisotropic( material.alphaT, alpha, dotNH, dotTH, dotBH );
	#else
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
	#endif
	return F * ( V * D );
}
vec2 LTC_Uv( const in vec3 N, const in vec3 V, const in float roughness ) {
	const float LUT_SIZE = 64.0;
	const float LUT_SCALE = ( LUT_SIZE - 1.0 ) / LUT_SIZE;
	const float LUT_BIAS = 0.5 / LUT_SIZE;
	float dotNV = saturate( dot( N, V ) );
	vec2 uv = vec2( roughness, sqrt( 1.0 - dotNV ) );
	uv = uv * LUT_SCALE + LUT_BIAS;
	return uv;
}
float LTC_ClippedSphereFormFactor( const in vec3 f ) {
	float l = length( f );
	return max( ( l * l + f.z ) / ( l + 1.0 ), 0.0 );
}
vec3 LTC_EdgeVectorFormFactor( const in vec3 v1, const in vec3 v2 ) {
	float x = dot( v1, v2 );
	float y = abs( x );
	float a = 0.8543985 + ( 0.4965155 + 0.0145206 * y ) * y;
	float b = 3.4175940 + ( 4.1616724 + y ) * y;
	float v = a / b;
	float theta_sintheta = ( x > 0.0 ) ? v : 0.5 * inversesqrt( max( 1.0 - x * x, 1e-7 ) ) - v;
	return cross( v1, v2 ) * theta_sintheta;
}
vec3 LTC_Evaluate( const in vec3 N, const in vec3 V, const in vec3 P, const in mat3 mInv, const in vec3 rectCoords[ 4 ] ) {
	vec3 v1 = rectCoords[ 1 ] - rectCoords[ 0 ];
	vec3 v2 = rectCoords[ 3 ] - rectCoords[ 0 ];
	vec3 lightNormal = cross( v1, v2 );
	if( dot( lightNormal, P - rectCoords[ 0 ] ) < 0.0 ) return vec3( 0.0 );
	vec3 T1, T2;
	T1 = normalize( V - N * dot( V, N ) );
	T2 = - cross( N, T1 );
	mat3 mat = mInv * transposeMat3( mat3( T1, T2, N ) );
	vec3 coords[ 4 ];
	coords[ 0 ] = mat * ( rectCoords[ 0 ] - P );
	coords[ 1 ] = mat * ( rectCoords[ 1 ] - P );
	coords[ 2 ] = mat * ( rectCoords[ 2 ] - P );
	coords[ 3 ] = mat * ( rectCoords[ 3 ] - P );
	coords[ 0 ] = normalize( coords[ 0 ] );
	coords[ 1 ] = normalize( coords[ 1 ] );
	coords[ 2 ] = normalize( coords[ 2 ] );
	coords[ 3 ] = normalize( coords[ 3 ] );
	vec3 vectorFormFactor = vec3( 0.0 );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 0 ], coords[ 1 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 1 ], coords[ 2 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 2 ], coords[ 3 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 3 ], coords[ 0 ] );
	float result = LTC_ClippedSphereFormFactor( vectorFormFactor );
	return vec3( result );
}
#if defined( USE_SHEEN )
float D_Charlie( float roughness, float dotNH ) {
	float alpha = pow2( roughness );
	float invAlpha = 1.0 / alpha;
	float cos2h = dotNH * dotNH;
	float sin2h = max( 1.0 - cos2h, 0.0078125 );
	return ( 2.0 + invAlpha ) * pow( sin2h, invAlpha * 0.5 ) / ( 2.0 * PI );
}
float V_Neubelt( float dotNV, float dotNL ) {
	return saturate( 1.0 / ( 4.0 * ( dotNL + dotNV - dotNL * dotNV ) ) );
}
vec3 BRDF_Sheen( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, vec3 sheenColor, const in float sheenRoughness ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float D = D_Charlie( sheenRoughness, dotNH );
	float V = V_Neubelt( dotNV, dotNL );
	return sheenColor * ( D * V );
}
#endif
float IBLSheenBRDF( const in vec3 normal, const in vec3 viewDir, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	float r2 = roughness * roughness;
	float a = roughness < 0.25 ? -339.2 * r2 + 161.4 * roughness - 25.9 : -8.48 * r2 + 14.3 * roughness - 9.95;
	float b = roughness < 0.25 ? 44.0 * r2 - 23.7 * roughness + 3.26 : 1.97 * r2 - 3.27 * roughness + 0.72;
	float DG = exp( a * dotNV + b ) + ( roughness < 0.25 ? 0.0 : 0.1 * ( roughness - 0.25 ) );
	return saturate( DG * RECIPROCAL_PI );
}
vec2 DFGApprox( const in vec3 normal, const in vec3 viewDir, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	const vec4 c0 = vec4( - 1, - 0.0275, - 0.572, 0.022 );
	const vec4 c1 = vec4( 1, 0.0425, 1.04, - 0.04 );
	vec4 r = roughness * c0 + c1;
	float a004 = min( r.x * r.x, exp2( - 9.28 * dotNV ) ) * r.x + r.y;
	vec2 fab = vec2( - 1.04, 1.04 ) * a004 + r.zw;
	return fab;
}
vec3 EnvironmentBRDF( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness ) {
	vec2 fab = DFGApprox( normal, viewDir, roughness );
	return specularColor * fab.x + specularF90 * fab.y;
}
#ifdef USE_IRIDESCENCE
void computeMultiscatteringIridescence( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float iridescence, const in vec3 iridescenceF0, const in float roughness, inout vec3 singleScatter, inout vec3 multiScatter ) {
#else
void computeMultiscattering( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness, inout vec3 singleScatter, inout vec3 multiScatter ) {
#endif
	vec2 fab = DFGApprox( normal, viewDir, roughness );
	#ifdef USE_IRIDESCENCE
		vec3 Fr = mix( specularColor, iridescenceF0, iridescence );
	#else
		vec3 Fr = specularColor;
	#endif
	vec3 FssEss = Fr * fab.x + specularF90 * fab.y;
	float Ess = fab.x + fab.y;
	float Ems = 1.0 - Ess;
	vec3 Favg = Fr + ( 1.0 - Fr ) * 0.047619;	vec3 Fms = FssEss * Favg / ( 1.0 - Ems * Favg );
	singleScatter += FssEss;
	multiScatter += Fms * Ems;
}
#if NUM_RECT_AREA_LIGHTS > 0
	void RE_Direct_RectArea_Physical( const in RectAreaLight rectAreaLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
		vec3 normal = geometryNormal;
		vec3 viewDir = geometryViewDir;
		vec3 position = geometryPosition;
		vec3 lightPos = rectAreaLight.position;
		vec3 halfWidth = rectAreaLight.halfWidth;
		vec3 halfHeight = rectAreaLight.halfHeight;
		vec3 lightColor = rectAreaLight.color;
		float roughness = material.roughness;
		vec3 rectCoords[ 4 ];
		rectCoords[ 0 ] = lightPos + halfWidth - halfHeight;		rectCoords[ 1 ] = lightPos - halfWidth - halfHeight;
		rectCoords[ 2 ] = lightPos - halfWidth + halfHeight;
		rectCoords[ 3 ] = lightPos + halfWidth + halfHeight;
		vec2 uv = LTC_Uv( normal, viewDir, roughness );
		vec4 t1 = texture2D( ltc_1, uv );
		vec4 t2 = texture2D( ltc_2, uv );
		mat3 mInv = mat3(
			vec3( t1.x, 0, t1.y ),
			vec3(    0, 1,    0 ),
			vec3( t1.z, 0, t1.w )
		);
		vec3 fresnel = ( material.specularColor * t2.x + ( vec3( 1.0 ) - material.specularColor ) * t2.y );
		reflectedLight.directSpecular += lightColor * fresnel * LTC_Evaluate( normal, viewDir, position, mInv, rectCoords );
		reflectedLight.directDiffuse += lightColor * material.diffuseColor * LTC_Evaluate( normal, viewDir, position, mat3( 1.0 ), rectCoords );
	}
#endif
void RE_Direct_Physical( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	#ifdef USE_CLEARCOAT
		float dotNLcc = saturate( dot( geometryClearcoatNormal, directLight.direction ) );
		vec3 ccIrradiance = dotNLcc * directLight.color;
		clearcoatSpecularDirect += ccIrradiance * BRDF_GGX_Clearcoat( directLight.direction, geometryViewDir, geometryClearcoatNormal, material );
	#endif
	#ifdef USE_SHEEN
		sheenSpecularDirect += irradiance * BRDF_Sheen( directLight.direction, geometryViewDir, geometryNormal, material.sheenColor, material.sheenRoughness );
	#endif
	reflectedLight.directSpecular += irradiance * BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Physical( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectSpecular_Physical( const in vec3 radiance, const in vec3 irradiance, const in vec3 clearcoatRadiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
	#ifdef USE_CLEARCOAT
		clearcoatSpecularIndirect += clearcoatRadiance * EnvironmentBRDF( geometryClearcoatNormal, geometryViewDir, material.clearcoatF0, material.clearcoatF90, material.clearcoatRoughness );
	#endif
	#ifdef USE_SHEEN
		sheenSpecularIndirect += irradiance * material.sheenColor * IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
	#endif
	vec3 singleScattering = vec3( 0.0 );
	vec3 multiScattering = vec3( 0.0 );
	vec3 cosineWeightedIrradiance = irradiance * RECIPROCAL_PI;
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( geometryNormal, geometryViewDir, material.specularColor, material.specularF90, material.iridescence, material.iridescenceFresnel, material.roughness, singleScattering, multiScattering );
	#else
		computeMultiscattering( geometryNormal, geometryViewDir, material.specularColor, material.specularF90, material.roughness, singleScattering, multiScattering );
	#endif
	vec3 totalScattering = singleScattering + multiScattering;
	vec3 diffuse = material.diffuseColor * ( 1.0 - max( max( totalScattering.r, totalScattering.g ), totalScattering.b ) );
	reflectedLight.indirectSpecular += radiance * singleScattering;
	reflectedLight.indirectSpecular += multiScattering * cosineWeightedIrradiance;
	reflectedLight.indirectDiffuse += diffuse * cosineWeightedIrradiance;
}
#define RE_Direct				RE_Direct_Physical
#define RE_Direct_RectArea		RE_Direct_RectArea_Physical
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Physical
#define RE_IndirectSpecular		RE_IndirectSpecular_Physical
float computeSpecularOcclusion( const in float dotNV, const in float ambientOcclusion, const in float roughness ) {
	return saturate( pow( dotNV + ambientOcclusion, exp2( - 16.0 * roughness - 1.0 ) ) - 1.0 + ambientOcclusion );
}`, mp = `
vec3 geometryPosition = - vViewPosition;
vec3 geometryNormal = normal;
vec3 geometryViewDir = ( isOrthographic ) ? vec3( 0, 0, 1 ) : normalize( vViewPosition );
vec3 geometryClearcoatNormal = vec3( 0.0 );
#ifdef USE_CLEARCOAT
	geometryClearcoatNormal = clearcoatNormal;
#endif
#ifdef USE_IRIDESCENCE
	float dotNVi = saturate( dot( normal, geometryViewDir ) );
	if ( material.iridescenceThickness == 0.0 ) {
		material.iridescence = 0.0;
	} else {
		material.iridescence = saturate( material.iridescence );
	}
	if ( material.iridescence > 0.0 ) {
		material.iridescenceFresnel = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.specularColor );
		material.iridescenceF0 = Schlick_to_F0( material.iridescenceFresnel, 1.0, dotNVi );
	}
#endif
IncidentLight directLight;
#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )
	PointLight pointLight;
	#if defined( USE_SHADOWMAP ) && NUM_POINT_LIGHT_SHADOWS > 0
	PointLightShadow pointLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
		pointLight = pointLights[ i ];
		getPointLightInfo( pointLight, geometryPosition, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_POINT_LIGHT_SHADOWS )
		pointLightShadow = pointLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getPointShadow( pointShadowMap[ i ], pointLightShadow.shadowMapSize, pointLightShadow.shadowIntensity, pointLightShadow.shadowBias, pointLightShadow.shadowRadius, vPointShadowCoord[ i ], pointLightShadow.shadowCameraNear, pointLightShadow.shadowCameraFar ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )
	SpotLight spotLight;
	vec4 spotColor;
	vec3 spotLightCoord;
	bool inSpotLightMap;
	#if defined( USE_SHADOWMAP ) && NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHTS; i ++ ) {
		spotLight = spotLights[ i ];
		getSpotLightInfo( spotLight, geometryPosition, directLight );
		#if ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#define SPOT_LIGHT_MAP_INDEX UNROLLED_LOOP_INDEX
		#elif ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		#define SPOT_LIGHT_MAP_INDEX NUM_SPOT_LIGHT_MAPS
		#else
		#define SPOT_LIGHT_MAP_INDEX ( UNROLLED_LOOP_INDEX - NUM_SPOT_LIGHT_SHADOWS + NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#endif
		#if ( SPOT_LIGHT_MAP_INDEX < NUM_SPOT_LIGHT_MAPS )
			spotLightCoord = vSpotLightCoord[ i ].xyz / vSpotLightCoord[ i ].w;
			inSpotLightMap = all( lessThan( abs( spotLightCoord * 2. - 1. ), vec3( 1.0 ) ) );
			spotColor = texture2D( spotLightMap[ SPOT_LIGHT_MAP_INDEX ], spotLightCoord.xy );
			directLight.color = inSpotLightMap ? directLight.color * spotColor.rgb : directLight.color;
		#endif
		#undef SPOT_LIGHT_MAP_INDEX
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		spotLightShadow = spotLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( spotShadowMap[ i ], spotLightShadow.shadowMapSize, spotLightShadow.shadowIntensity, spotLightShadow.shadowBias, spotLightShadow.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
	DirectionalLight directionalLight;
	#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
		directionalLight = directionalLights[ i ];
		getDirectionalLightInfo( directionalLight, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )
		directionalLightShadow = directionalLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_RECT_AREA_LIGHTS > 0 ) && defined( RE_Direct_RectArea )
	RectAreaLight rectAreaLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_RECT_AREA_LIGHTS; i ++ ) {
		rectAreaLight = rectAreaLights[ i ];
		RE_Direct_RectArea( rectAreaLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if defined( RE_IndirectDiffuse )
	vec3 iblIrradiance = vec3( 0.0 );
	vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );
	#if defined( USE_LIGHT_PROBES )
		irradiance += getLightProbeIrradiance( lightProbe, geometryNormal );
	#endif
	#if ( NUM_HEMI_LIGHTS > 0 )
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_HEMI_LIGHTS; i ++ ) {
			irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );
		}
		#pragma unroll_loop_end
	#endif
#endif
#if defined( RE_IndirectSpecular )
	vec3 radiance = vec3( 0.0 );
	vec3 clearcoatRadiance = vec3( 0.0 );
#endif`, gp = `#if defined( RE_IndirectDiffuse )
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity;
		irradiance += lightMapIrradiance;
	#endif
	#if defined( USE_ENVMAP ) && defined( STANDARD ) && defined( ENVMAP_TYPE_CUBE_UV )
		iblIrradiance += getIBLIrradiance( geometryNormal );
	#endif
#endif
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
	#ifdef USE_ANISOTROPY
		radiance += getIBLAnisotropyRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
	#else
		radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );
	#endif
	#ifdef USE_CLEARCOAT
		clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness );
	#endif
#endif`, _p = `#if defined( RE_IndirectDiffuse )
	RE_IndirectDiffuse( irradiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
#if defined( RE_IndirectSpecular )
	RE_IndirectSpecular( radiance, iblIrradiance, clearcoatRadiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif`, vp = `#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	gl_FragDepth = vIsPerspective == 0.0 ? gl_FragCoord.z : log2( vFragDepth ) * logDepthBufFC * 0.5;
#endif`, yp = `#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	uniform float logDepthBufFC;
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`, xp = `#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`, bp = `#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	vFragDepth = 1.0 + gl_Position.w;
	vIsPerspective = float( isPerspectiveMatrix( projectionMatrix ) );
#endif`, Mp = `#ifdef USE_MAP
	vec4 sampledDiffuseColor = texture2D( map, vMapUv );
	#ifdef DECODE_VIDEO_TEXTURE
		sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
	#endif
	diffuseColor *= sampledDiffuseColor;
#endif`, Sp = `#ifdef USE_MAP
	uniform sampler2D map;
#endif`, wp = `#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
	#if defined( USE_POINTS_UV )
		vec2 uv = vUv;
	#else
		vec2 uv = ( uvTransform * vec3( gl_PointCoord.x, 1.0 - gl_PointCoord.y, 1 ) ).xy;
	#endif
#endif
#ifdef USE_MAP
	diffuseColor *= texture2D( map, uv );
#endif
#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, uv ).g;
#endif`, Tp = `#if defined( USE_POINTS_UV )
	varying vec2 vUv;
#else
	#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
		uniform mat3 uvTransform;
	#endif
#endif
#ifdef USE_MAP
	uniform sampler2D map;
#endif
#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`, Ep = `float metalnessFactor = metalness;
#ifdef USE_METALNESSMAP
	vec4 texelMetalness = texture2D( metalnessMap, vMetalnessMapUv );
	metalnessFactor *= texelMetalness.b;
#endif`, Ap = `#ifdef USE_METALNESSMAP
	uniform sampler2D metalnessMap;
#endif`, Rp = `#ifdef USE_INSTANCING_MORPH
	float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	float morphTargetBaseInfluence = texelFetch( morphTexture, ivec2( 0, gl_InstanceID ), 0 ).r;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		morphTargetInfluences[i] =  texelFetch( morphTexture, ivec2( i + 1, gl_InstanceID ), 0 ).r;
	}
#endif`, Cp = `#if defined( USE_MORPHCOLORS )
	vColor *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		#if defined( USE_COLOR_ALPHA )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ) * morphTargetInfluences[ i ];
		#elif defined( USE_COLOR )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ).rgb * morphTargetInfluences[ i ];
		#endif
	}
#endif`, Ip = `#ifdef USE_MORPHNORMALS
	objectNormal *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) objectNormal += getMorph( gl_VertexID, i, 1 ).xyz * morphTargetInfluences[ i ];
	}
#endif`, Pp = `#ifdef USE_MORPHTARGETS
	#ifndef USE_INSTANCING_MORPH
		uniform float morphTargetBaseInfluence;
		uniform float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	#endif
	uniform sampler2DArray morphTargetsTexture;
	uniform ivec2 morphTargetsTextureSize;
	vec4 getMorph( const in int vertexIndex, const in int morphTargetIndex, const in int offset ) {
		int texelIndex = vertexIndex * MORPHTARGETS_TEXTURE_STRIDE + offset;
		int y = texelIndex / morphTargetsTextureSize.x;
		int x = texelIndex - y * morphTargetsTextureSize.x;
		ivec3 morphUV = ivec3( x, y, morphTargetIndex );
		return texelFetch( morphTargetsTexture, morphUV, 0 );
	}
#endif`, Lp = `#ifdef USE_MORPHTARGETS
	transformed *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) transformed += getMorph( gl_VertexID, i, 0 ).xyz * morphTargetInfluences[ i ];
	}
#endif`, Dp = `float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;
#ifdef FLAT_SHADED
	vec3 fdx = dFdx( vViewPosition );
	vec3 fdy = dFdy( vViewPosition );
	vec3 normal = normalize( cross( fdx, fdy ) );
#else
	vec3 normal = normalize( vNormal );
	#ifdef DOUBLE_SIDED
		normal *= faceDirection;
	#endif
#endif
#if defined( USE_NORMALMAP_TANGENTSPACE ) || defined( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY )
	#ifdef USE_TANGENT
		mat3 tbn = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn = getTangentFrame( - vViewPosition, normal,
		#if defined( USE_NORMALMAP )
			vNormalMapUv
		#elif defined( USE_CLEARCOAT_NORMALMAP )
			vClearcoatNormalMapUv
		#else
			vUv
		#endif
		);
	#endif
	#if defined( DOUBLE_SIDED ) && ! defined( FLAT_SHADED )
		tbn[0] *= faceDirection;
		tbn[1] *= faceDirection;
	#endif
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	#ifdef USE_TANGENT
		mat3 tbn2 = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn2 = getTangentFrame( - vViewPosition, normal, vClearcoatNormalMapUv );
	#endif
	#if defined( DOUBLE_SIDED ) && ! defined( FLAT_SHADED )
		tbn2[0] *= faceDirection;
		tbn2[1] *= faceDirection;
	#endif
#endif
vec3 nonPerturbedNormal = normal;`, Up = `#ifdef USE_NORMALMAP_OBJECTSPACE
	normal = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#ifdef FLIP_SIDED
		normal = - normal;
	#endif
	#ifdef DOUBLE_SIDED
		normal = normal * faceDirection;
	#endif
	normal = normalize( normalMatrix * normal );
#elif defined( USE_NORMALMAP_TANGENTSPACE )
	vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	mapN.xy *= normalScale;
	normal = normalize( tbn * mapN );
#elif defined( USE_BUMPMAP )
	normal = perturbNormalArb( - vViewPosition, normal, dHdxy_fwd(), faceDirection );
#endif`, Np = `#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`, Fp = `#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`, Op = `#ifndef FLAT_SHADED
	vNormal = normalize( transformedNormal );
	#ifdef USE_TANGENT
		vTangent = normalize( transformedTangent );
		vBitangent = normalize( cross( vNormal, vTangent ) * tangent.w );
	#endif
#endif`, Bp = `#ifdef USE_NORMALMAP
	uniform sampler2D normalMap;
	uniform vec2 normalScale;
#endif
#ifdef USE_NORMALMAP_OBJECTSPACE
	uniform mat3 normalMatrix;
#endif
#if ! defined ( USE_TANGENT ) && ( defined ( USE_NORMALMAP_TANGENTSPACE ) || defined ( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY ) )
	mat3 getTangentFrame( vec3 eye_pos, vec3 surf_norm, vec2 uv ) {
		vec3 q0 = dFdx( eye_pos.xyz );
		vec3 q1 = dFdy( eye_pos.xyz );
		vec2 st0 = dFdx( uv.st );
		vec2 st1 = dFdy( uv.st );
		vec3 N = surf_norm;
		vec3 q1perp = cross( q1, N );
		vec3 q0perp = cross( N, q0 );
		vec3 T = q1perp * st0.x + q0perp * st1.x;
		vec3 B = q1perp * st0.y + q0perp * st1.y;
		float det = max( dot( T, T ), dot( B, B ) );
		float scale = ( det == 0.0 ) ? 0.0 : inversesqrt( det );
		return mat3( T * scale, B * scale, N );
	}
#endif`, kp = `#ifdef USE_CLEARCOAT
	vec3 clearcoatNormal = nonPerturbedNormal;
#endif`, zp = `#ifdef USE_CLEARCOAT_NORMALMAP
	vec3 clearcoatMapN = texture2D( clearcoatNormalMap, vClearcoatNormalMapUv ).xyz * 2.0 - 1.0;
	clearcoatMapN.xy *= clearcoatNormalScale;
	clearcoatNormal = normalize( tbn2 * clearcoatMapN );
#endif`, Vp = `#ifdef USE_CLEARCOATMAP
	uniform sampler2D clearcoatMap;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform sampler2D clearcoatNormalMap;
	uniform vec2 clearcoatNormalScale;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform sampler2D clearcoatRoughnessMap;
#endif`, Hp = `#ifdef USE_IRIDESCENCEMAP
	uniform sampler2D iridescenceMap;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform sampler2D iridescenceThicknessMap;
#endif`, Gp = `#ifdef OPAQUE
diffuseColor.a = 1.0;
#endif
#ifdef USE_TRANSMISSION
diffuseColor.a *= material.transmissionAlpha;
#endif
gl_FragColor = vec4( outgoingLight, diffuseColor.a );`, Wp = `vec3 packNormalToRGB( const in vec3 normal ) {
	return normalize( normal ) * 0.5 + 0.5;
}
vec3 unpackRGBToNormal( const in vec3 rgb ) {
	return 2.0 * rgb.xyz - 1.0;
}
const float PackUpscale = 256. / 255.;const float UnpackDownscale = 255. / 256.;const float ShiftRight8 = 1. / 256.;
const float Inv255 = 1. / 255.;
const vec4 PackFactors = vec4( 1.0, 256.0, 256.0 * 256.0, 256.0 * 256.0 * 256.0 );
const vec2 UnpackFactors2 = vec2( UnpackDownscale, 1.0 / PackFactors.g );
const vec3 UnpackFactors3 = vec3( UnpackDownscale / PackFactors.rg, 1.0 / PackFactors.b );
const vec4 UnpackFactors4 = vec4( UnpackDownscale / PackFactors.rgb, 1.0 / PackFactors.a );
vec4 packDepthToRGBA( const in float v ) {
	if( v <= 0.0 )
		return vec4( 0., 0., 0., 0. );
	if( v >= 1.0 )
		return vec4( 1., 1., 1., 1. );
	float vuf;
	float af = modf( v * PackFactors.a, vuf );
	float bf = modf( vuf * ShiftRight8, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec4( vuf * Inv255, gf * PackUpscale, bf * PackUpscale, af );
}
vec3 packDepthToRGB( const in float v ) {
	if( v <= 0.0 )
		return vec3( 0., 0., 0. );
	if( v >= 1.0 )
		return vec3( 1., 1., 1. );
	float vuf;
	float bf = modf( v * PackFactors.b, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec3( vuf * Inv255, gf * PackUpscale, bf );
}
vec2 packDepthToRG( const in float v ) {
	if( v <= 0.0 )
		return vec2( 0., 0. );
	if( v >= 1.0 )
		return vec2( 1., 1. );
	float vuf;
	float gf = modf( v * 256., vuf );
	return vec2( vuf * Inv255, gf );
}
float unpackRGBAToDepth( const in vec4 v ) {
	return dot( v, UnpackFactors4 );
}
float unpackRGBToDepth( const in vec3 v ) {
	return dot( v, UnpackFactors3 );
}
float unpackRGToDepth( const in vec2 v ) {
	return v.r * UnpackFactors2.r + v.g * UnpackFactors2.g;
}
vec4 pack2HalfToRGBA( const in vec2 v ) {
	vec4 r = vec4( v.x, fract( v.x * 255.0 ), v.y, fract( v.y * 255.0 ) );
	return vec4( r.x - r.y / 255.0, r.y, r.z - r.w / 255.0, r.w );
}
vec2 unpackRGBATo2Half( const in vec4 v ) {
	return vec2( v.x + ( v.y / 255.0 ), v.z + ( v.w / 255.0 ) );
}
float viewZToOrthographicDepth( const in float viewZ, const in float near, const in float far ) {
	return ( viewZ + near ) / ( near - far );
}
float orthographicDepthToViewZ( const in float depth, const in float near, const in float far ) {
	return depth * ( near - far ) - near;
}
float viewZToPerspectiveDepth( const in float viewZ, const in float near, const in float far ) {
	return ( ( near + viewZ ) * far ) / ( ( far - near ) * viewZ );
}
float perspectiveDepthToViewZ( const in float depth, const in float near, const in float far ) {
	return ( near * far ) / ( ( far - near ) * depth - far );
}`, Xp = `#ifdef PREMULTIPLIED_ALPHA
	gl_FragColor.rgb *= gl_FragColor.a;
#endif`, qp = `vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
	mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
	mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`, $p = `#ifdef DITHERING
	gl_FragColor.rgb = dithering( gl_FragColor.rgb );
#endif`, Yp = `#ifdef DITHERING
	vec3 dithering( vec3 color ) {
		float grid_position = rand( gl_FragCoord.xy );
		vec3 dither_shift_RGB = vec3( 0.25 / 255.0, -0.25 / 255.0, 0.25 / 255.0 );
		dither_shift_RGB = mix( 2.0 * dither_shift_RGB, -2.0 * dither_shift_RGB, grid_position );
		return color + dither_shift_RGB;
	}
#endif`, Zp = `float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
	vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );
	roughnessFactor *= texelRoughness.g;
#endif`, Jp = `#ifdef USE_ROUGHNESSMAP
	uniform sampler2D roughnessMap;
#endif`, Kp = `#if NUM_SPOT_LIGHT_COORDS > 0
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#if NUM_SPOT_LIGHT_MAPS > 0
	uniform sampler2D spotLightMap[ NUM_SPOT_LIGHT_MAPS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_DIR_LIGHT_SHADOWS > 0
		uniform sampler2D directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		uniform sampler2D spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		uniform sampler2D pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
	float texture2DCompare( sampler2D depths, vec2 uv, float compare ) {
		float depth = unpackRGBAToDepth( texture2D( depths, uv ) );
		#ifdef USE_REVERSED_DEPTH_BUFFER
			return step( depth, compare );
		#else
			return step( compare, depth );
		#endif
	}
	vec2 texture2DDistribution( sampler2D shadow, vec2 uv ) {
		return unpackRGBATo2Half( texture2D( shadow, uv ) );
	}
	float VSMShadow( sampler2D shadow, vec2 uv, float compare ) {
		float occlusion = 1.0;
		vec2 distribution = texture2DDistribution( shadow, uv );
		#ifdef USE_REVERSED_DEPTH_BUFFER
			float hard_shadow = step( distribution.x, compare );
		#else
			float hard_shadow = step( compare, distribution.x );
		#endif
		if ( hard_shadow != 1.0 ) {
			float distance = compare - distribution.x;
			float variance = max( 0.00000, distribution.y * distribution.y );
			float softness_probability = variance / (variance + distance * distance );			softness_probability = clamp( ( softness_probability - 0.3 ) / ( 0.95 - 0.3 ), 0.0, 1.0 );			occlusion = clamp( max( hard_shadow, softness_probability ), 0.0, 1.0 );
		}
		return occlusion;
	}
	float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
		float shadow = 1.0;
		shadowCoord.xyz /= shadowCoord.w;
		shadowCoord.z += shadowBias;
		bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
		bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
		if ( frustumTest ) {
		#if defined( SHADOWMAP_TYPE_PCF )
			vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
			float dx0 = - texelSize.x * shadowRadius;
			float dy0 = - texelSize.y * shadowRadius;
			float dx1 = + texelSize.x * shadowRadius;
			float dy1 = + texelSize.y * shadowRadius;
			float dx2 = dx0 / 2.0;
			float dy2 = dy0 / 2.0;
			float dx3 = dx1 / 2.0;
			float dy3 = dy1 / 2.0;
			shadow = (
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx0, dy0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx1, dy0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx2, dy2 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy2 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx3, dy2 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx0, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx2, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx3, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx1, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx2, dy3 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy3 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx3, dy3 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx0, dy1 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy1 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx1, dy1 ), shadowCoord.z )
			) * ( 1.0 / 17.0 );
		#elif defined( SHADOWMAP_TYPE_PCF_SOFT )
			vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
			float dx = texelSize.x;
			float dy = texelSize.y;
			vec2 uv = shadowCoord.xy;
			vec2 f = fract( uv * shadowMapSize + 0.5 );
			uv -= f * texelSize;
			shadow = (
				texture2DCompare( shadowMap, uv, shadowCoord.z ) +
				texture2DCompare( shadowMap, uv + vec2( dx, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, uv + vec2( 0.0, dy ), shadowCoord.z ) +
				texture2DCompare( shadowMap, uv + texelSize, shadowCoord.z ) +
				mix( texture2DCompare( shadowMap, uv + vec2( -dx, 0.0 ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, 0.0 ), shadowCoord.z ),
					 f.x ) +
				mix( texture2DCompare( shadowMap, uv + vec2( -dx, dy ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, dy ), shadowCoord.z ),
					 f.x ) +
				mix( texture2DCompare( shadowMap, uv + vec2( 0.0, -dy ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( 0.0, 2.0 * dy ), shadowCoord.z ),
					 f.y ) +
				mix( texture2DCompare( shadowMap, uv + vec2( dx, -dy ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( dx, 2.0 * dy ), shadowCoord.z ),
					 f.y ) +
				mix( mix( texture2DCompare( shadowMap, uv + vec2( -dx, -dy ), shadowCoord.z ),
						  texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, -dy ), shadowCoord.z ),
						  f.x ),
					 mix( texture2DCompare( shadowMap, uv + vec2( -dx, 2.0 * dy ), shadowCoord.z ),
						  texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, 2.0 * dy ), shadowCoord.z ),
						  f.x ),
					 f.y )
			) * ( 1.0 / 9.0 );
		#elif defined( SHADOWMAP_TYPE_VSM )
			shadow = VSMShadow( shadowMap, shadowCoord.xy, shadowCoord.z );
		#else
			shadow = texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z );
		#endif
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	vec2 cubeToUV( vec3 v, float texelSizeY ) {
		vec3 absV = abs( v );
		float scaleToCube = 1.0 / max( absV.x, max( absV.y, absV.z ) );
		absV *= scaleToCube;
		v *= scaleToCube * ( 1.0 - 2.0 * texelSizeY );
		vec2 planar = v.xy;
		float almostATexel = 1.5 * texelSizeY;
		float almostOne = 1.0 - almostATexel;
		if ( absV.z >= almostOne ) {
			if ( v.z > 0.0 )
				planar.x = 4.0 - v.x;
		} else if ( absV.x >= almostOne ) {
			float signX = sign( v.x );
			planar.x = v.z * signX + 2.0 * signX;
		} else if ( absV.y >= almostOne ) {
			float signY = sign( v.y );
			planar.x = v.x + 2.0 * signY + 2.0;
			planar.y = v.z * signY - 2.0;
		}
		return vec2( 0.125, 0.25 ) * planar + vec2( 0.375, 0.75 );
	}
	float getPointShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		
		float lightToPositionLength = length( lightToPosition );
		if ( lightToPositionLength - shadowCameraFar <= 0.0 && lightToPositionLength - shadowCameraNear >= 0.0 ) {
			float dp = ( lightToPositionLength - shadowCameraNear ) / ( shadowCameraFar - shadowCameraNear );			dp += shadowBias;
			vec3 bd3D = normalize( lightToPosition );
			vec2 texelSize = vec2( 1.0 ) / ( shadowMapSize * vec2( 4.0, 2.0 ) );
			#if defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_PCF_SOFT ) || defined( SHADOWMAP_TYPE_VSM )
				vec2 offset = vec2( - 1, 1 ) * shadowRadius * texelSize.y;
				shadow = (
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xyy, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yyy, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xyx, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yyx, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xxy, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yxy, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xxx, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yxx, texelSize.y ), dp )
				) * ( 1.0 / 9.0 );
			#else
				shadow = texture2DCompare( shadowMap, cubeToUV( bd3D, texelSize.y ), dp );
			#endif
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
#endif`, jp = `#if NUM_SPOT_LIGHT_COORDS > 0
	uniform mat4 spotLightMatrix[ NUM_SPOT_LIGHT_COORDS ];
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_DIR_LIGHT_SHADOWS > 0
		uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		uniform mat4 pointShadowMatrix[ NUM_POINT_LIGHT_SHADOWS ];
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
#endif`, Qp = `#if ( defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 0 || NUM_POINT_LIGHT_SHADOWS > 0 ) ) || ( NUM_SPOT_LIGHT_COORDS > 0 )
	vec3 shadowWorldNormal = inverseTransformDirection( transformedNormal, viewMatrix );
	vec4 shadowWorldPosition;
#endif
#if defined( USE_SHADOWMAP )
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * directionalLightShadows[ i ].shadowNormalBias, 0 );
			vDirectionalShadowCoord[ i ] = directionalShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * pointLightShadows[ i ].shadowNormalBias, 0 );
			vPointShadowCoord[ i ] = pointShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
#endif
#if NUM_SPOT_LIGHT_COORDS > 0
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_COORDS; i ++ ) {
		shadowWorldPosition = worldPosition;
		#if ( defined( USE_SHADOWMAP ) && UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
			shadowWorldPosition.xyz += shadowWorldNormal * spotLightShadows[ i ].shadowNormalBias;
		#endif
		vSpotLightCoord[ i ] = spotLightMatrix[ i ] * shadowWorldPosition;
	}
	#pragma unroll_loop_end
#endif`, em = `float getShadowMask() {
	float shadow = 1.0;
	#ifdef USE_SHADOWMAP
	#if NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
		directionalLight = directionalLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( directionalShadowMap[ i ], directionalLight.shadowMapSize, directionalLight.shadowIntensity, directionalLight.shadowBias, directionalLight.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_SHADOWS; i ++ ) {
		spotLight = spotLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( spotShadowMap[ i ], spotLight.shadowMapSize, spotLight.shadowIntensity, spotLight.shadowBias, spotLight.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
	PointLightShadow pointLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
		pointLight = pointLightShadows[ i ];
		shadow *= receiveShadow ? getPointShadow( pointShadowMap[ i ], pointLight.shadowMapSize, pointLight.shadowIntensity, pointLight.shadowBias, pointLight.shadowRadius, vPointShadowCoord[ i ], pointLight.shadowCameraNear, pointLight.shadowCameraFar ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#endif
	return shadow;
}`, tm = `#ifdef USE_SKINNING
	mat4 boneMatX = getBoneMatrix( skinIndex.x );
	mat4 boneMatY = getBoneMatrix( skinIndex.y );
	mat4 boneMatZ = getBoneMatrix( skinIndex.z );
	mat4 boneMatW = getBoneMatrix( skinIndex.w );
#endif`, nm = `#ifdef USE_SKINNING
	uniform mat4 bindMatrix;
	uniform mat4 bindMatrixInverse;
	uniform highp sampler2D boneTexture;
	mat4 getBoneMatrix( const in float i ) {
		int size = textureSize( boneTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( boneTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( boneTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( boneTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( boneTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
#endif`, im = `#ifdef USE_SKINNING
	vec4 skinVertex = bindMatrix * vec4( transformed, 1.0 );
	vec4 skinned = vec4( 0.0 );
	skinned += boneMatX * skinVertex * skinWeight.x;
	skinned += boneMatY * skinVertex * skinWeight.y;
	skinned += boneMatZ * skinVertex * skinWeight.z;
	skinned += boneMatW * skinVertex * skinWeight.w;
	transformed = ( bindMatrixInverse * skinned ).xyz;
#endif`, sm = `#ifdef USE_SKINNING
	mat4 skinMatrix = mat4( 0.0 );
	skinMatrix += skinWeight.x * boneMatX;
	skinMatrix += skinWeight.y * boneMatY;
	skinMatrix += skinWeight.z * boneMatZ;
	skinMatrix += skinWeight.w * boneMatW;
	skinMatrix = bindMatrixInverse * skinMatrix * bindMatrix;
	objectNormal = vec4( skinMatrix * vec4( objectNormal, 0.0 ) ).xyz;
	#ifdef USE_TANGENT
		objectTangent = vec4( skinMatrix * vec4( objectTangent, 0.0 ) ).xyz;
	#endif
#endif`, rm = `float specularStrength;
#ifdef USE_SPECULARMAP
	vec4 texelSpecular = texture2D( specularMap, vSpecularMapUv );
	specularStrength = texelSpecular.r;
#else
	specularStrength = 1.0;
#endif`, am = `#ifdef USE_SPECULARMAP
	uniform sampler2D specularMap;
#endif`, om = `#if defined( TONE_MAPPING )
	gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
#endif`, lm = `#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
uniform float toneMappingExposure;
vec3 LinearToneMapping( vec3 color ) {
	return saturate( toneMappingExposure * color );
}
vec3 ReinhardToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	return saturate( color / ( vec3( 1.0 ) + color ) );
}
vec3 CineonToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	color = max( vec3( 0.0 ), color - 0.004 );
	return pow( ( color * ( 6.2 * color + 0.5 ) ) / ( color * ( 6.2 * color + 1.7 ) + 0.06 ), vec3( 2.2 ) );
}
vec3 RRTAndODTFit( vec3 v ) {
	vec3 a = v * ( v + 0.0245786 ) - 0.000090537;
	vec3 b = v * ( 0.983729 * v + 0.4329510 ) + 0.238081;
	return a / b;
}
vec3 ACESFilmicToneMapping( vec3 color ) {
	const mat3 ACESInputMat = mat3(
		vec3( 0.59719, 0.07600, 0.02840 ),		vec3( 0.35458, 0.90834, 0.13383 ),
		vec3( 0.04823, 0.01566, 0.83777 )
	);
	const mat3 ACESOutputMat = mat3(
		vec3(  1.60475, -0.10208, -0.00327 ),		vec3( -0.53108,  1.10813, -0.07276 ),
		vec3( -0.07367, -0.00605,  1.07602 )
	);
	color *= toneMappingExposure / 0.6;
	color = ACESInputMat * color;
	color = RRTAndODTFit( color );
	color = ACESOutputMat * color;
	return saturate( color );
}
const mat3 LINEAR_REC2020_TO_LINEAR_SRGB = mat3(
	vec3( 1.6605, - 0.1246, - 0.0182 ),
	vec3( - 0.5876, 1.1329, - 0.1006 ),
	vec3( - 0.0728, - 0.0083, 1.1187 )
);
const mat3 LINEAR_SRGB_TO_LINEAR_REC2020 = mat3(
	vec3( 0.6274, 0.0691, 0.0164 ),
	vec3( 0.3293, 0.9195, 0.0880 ),
	vec3( 0.0433, 0.0113, 0.8956 )
);
vec3 agxDefaultContrastApprox( vec3 x ) {
	vec3 x2 = x * x;
	vec3 x4 = x2 * x2;
	return + 15.5 * x4 * x2
		- 40.14 * x4 * x
		+ 31.96 * x4
		- 6.868 * x2 * x
		+ 0.4298 * x2
		+ 0.1191 * x
		- 0.00232;
}
vec3 AgXToneMapping( vec3 color ) {
	const mat3 AgXInsetMatrix = mat3(
		vec3( 0.856627153315983, 0.137318972929847, 0.11189821299995 ),
		vec3( 0.0951212405381588, 0.761241990602591, 0.0767994186031903 ),
		vec3( 0.0482516061458583, 0.101439036467562, 0.811302368396859 )
	);
	const mat3 AgXOutsetMatrix = mat3(
		vec3( 1.1271005818144368, - 0.1413297634984383, - 0.14132976349843826 ),
		vec3( - 0.11060664309660323, 1.157823702216272, - 0.11060664309660294 ),
		vec3( - 0.016493938717834573, - 0.016493938717834257, 1.2519364065950405 )
	);
	const float AgxMinEv = - 12.47393;	const float AgxMaxEv = 4.026069;
	color *= toneMappingExposure;
	color = LINEAR_SRGB_TO_LINEAR_REC2020 * color;
	color = AgXInsetMatrix * color;
	color = max( color, 1e-10 );	color = log2( color );
	color = ( color - AgxMinEv ) / ( AgxMaxEv - AgxMinEv );
	color = clamp( color, 0.0, 1.0 );
	color = agxDefaultContrastApprox( color );
	color = AgXOutsetMatrix * color;
	color = pow( max( vec3( 0.0 ), color ), vec3( 2.2 ) );
	color = LINEAR_REC2020_TO_LINEAR_SRGB * color;
	color = clamp( color, 0.0, 1.0 );
	return color;
}
vec3 NeutralToneMapping( vec3 color ) {
	const float StartCompression = 0.8 - 0.04;
	const float Desaturation = 0.15;
	color *= toneMappingExposure;
	float x = min( color.r, min( color.g, color.b ) );
	float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
	color -= offset;
	float peak = max( color.r, max( color.g, color.b ) );
	if ( peak < StartCompression ) return color;
	float d = 1. - StartCompression;
	float newPeak = 1. - d * d / ( peak + d - StartCompression );
	color *= newPeak / peak;
	float g = 1. - 1. / ( Desaturation * ( peak - newPeak ) + 1. );
	return mix( color, vec3( newPeak ), g );
}
vec3 CustomToneMapping( vec3 color ) { return color; }`, cm = `#ifdef USE_TRANSMISSION
	material.transmission = transmission;
	material.transmissionAlpha = 1.0;
	material.thickness = thickness;
	material.attenuationDistance = attenuationDistance;
	material.attenuationColor = attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		material.transmission *= texture2D( transmissionMap, vTransmissionMapUv ).r;
	#endif
	#ifdef USE_THICKNESSMAP
		material.thickness *= texture2D( thicknessMap, vThicknessMapUv ).g;
	#endif
	vec3 pos = vWorldPosition;
	vec3 v = normalize( cameraPosition - pos );
	vec3 n = inverseTransformDirection( normal, viewMatrix );
	vec4 transmitted = getIBLVolumeRefraction(
		n, v, material.roughness, material.diffuseColor, material.specularColor, material.specularF90,
		pos, modelMatrix, viewMatrix, projectionMatrix, material.dispersion, material.ior, material.thickness,
		material.attenuationColor, material.attenuationDistance );
	material.transmissionAlpha = mix( material.transmissionAlpha, transmitted.a, material.transmission );
	totalDiffuse = mix( totalDiffuse, transmitted.rgb, material.transmission );
#endif`, hm = `#ifdef USE_TRANSMISSION
	uniform float transmission;
	uniform float thickness;
	uniform float attenuationDistance;
	uniform vec3 attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		uniform sampler2D transmissionMap;
	#endif
	#ifdef USE_THICKNESSMAP
		uniform sampler2D thicknessMap;
	#endif
	uniform vec2 transmissionSamplerSize;
	uniform sampler2D transmissionSamplerMap;
	uniform mat4 modelMatrix;
	uniform mat4 projectionMatrix;
	varying vec3 vWorldPosition;
	float w0( float a ) {
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - a + 3.0 ) - 3.0 ) + 1.0 );
	}
	float w1( float a ) {
		return ( 1.0 / 6.0 ) * ( a *  a * ( 3.0 * a - 6.0 ) + 4.0 );
	}
	float w2( float a ){
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - 3.0 * a + 3.0 ) + 3.0 ) + 1.0 );
	}
	float w3( float a ) {
		return ( 1.0 / 6.0 ) * ( a * a * a );
	}
	float g0( float a ) {
		return w0( a ) + w1( a );
	}
	float g1( float a ) {
		return w2( a ) + w3( a );
	}
	float h0( float a ) {
		return - 1.0 + w1( a ) / ( w0( a ) + w1( a ) );
	}
	float h1( float a ) {
		return 1.0 + w3( a ) / ( w2( a ) + w3( a ) );
	}
	vec4 bicubic( sampler2D tex, vec2 uv, vec4 texelSize, float lod ) {
		uv = uv * texelSize.zw + 0.5;
		vec2 iuv = floor( uv );
		vec2 fuv = fract( uv );
		float g0x = g0( fuv.x );
		float g1x = g1( fuv.x );
		float h0x = h0( fuv.x );
		float h1x = h1( fuv.x );
		float h0y = h0( fuv.y );
		float h1y = h1( fuv.y );
		vec2 p0 = ( vec2( iuv.x + h0x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p1 = ( vec2( iuv.x + h1x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p2 = ( vec2( iuv.x + h0x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		vec2 p3 = ( vec2( iuv.x + h1x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		return g0( fuv.y ) * ( g0x * textureLod( tex, p0, lod ) + g1x * textureLod( tex, p1, lod ) ) +
			g1( fuv.y ) * ( g0x * textureLod( tex, p2, lod ) + g1x * textureLod( tex, p3, lod ) );
	}
	vec4 textureBicubic( sampler2D sampler, vec2 uv, float lod ) {
		vec2 fLodSize = vec2( textureSize( sampler, int( lod ) ) );
		vec2 cLodSize = vec2( textureSize( sampler, int( lod + 1.0 ) ) );
		vec2 fLodSizeInv = 1.0 / fLodSize;
		vec2 cLodSizeInv = 1.0 / cLodSize;
		vec4 fSample = bicubic( sampler, uv, vec4( fLodSizeInv, fLodSize ), floor( lod ) );
		vec4 cSample = bicubic( sampler, uv, vec4( cLodSizeInv, cLodSize ), ceil( lod ) );
		return mix( fSample, cSample, fract( lod ) );
	}
	vec3 getVolumeTransmissionRay( const in vec3 n, const in vec3 v, const in float thickness, const in float ior, const in mat4 modelMatrix ) {
		vec3 refractionVector = refract( - v, normalize( n ), 1.0 / ior );
		vec3 modelScale;
		modelScale.x = length( vec3( modelMatrix[ 0 ].xyz ) );
		modelScale.y = length( vec3( modelMatrix[ 1 ].xyz ) );
		modelScale.z = length( vec3( modelMatrix[ 2 ].xyz ) );
		return normalize( refractionVector ) * thickness * modelScale;
	}
	float applyIorToRoughness( const in float roughness, const in float ior ) {
		return roughness * clamp( ior * 2.0 - 2.0, 0.0, 1.0 );
	}
	vec4 getTransmissionSample( const in vec2 fragCoord, const in float roughness, const in float ior ) {
		float lod = log2( transmissionSamplerSize.x ) * applyIorToRoughness( roughness, ior );
		return textureBicubic( transmissionSamplerMap, fragCoord.xy, lod );
	}
	vec3 volumeAttenuation( const in float transmissionDistance, const in vec3 attenuationColor, const in float attenuationDistance ) {
		if ( isinf( attenuationDistance ) ) {
			return vec3( 1.0 );
		} else {
			vec3 attenuationCoefficient = -log( attenuationColor ) / attenuationDistance;
			vec3 transmittance = exp( - attenuationCoefficient * transmissionDistance );			return transmittance;
		}
	}
	vec4 getIBLVolumeRefraction( const in vec3 n, const in vec3 v, const in float roughness, const in vec3 diffuseColor,
		const in vec3 specularColor, const in float specularF90, const in vec3 position, const in mat4 modelMatrix,
		const in mat4 viewMatrix, const in mat4 projMatrix, const in float dispersion, const in float ior, const in float thickness,
		const in vec3 attenuationColor, const in float attenuationDistance ) {
		vec4 transmittedLight;
		vec3 transmittance;
		#ifdef USE_DISPERSION
			float halfSpread = ( ior - 1.0 ) * 0.025 * dispersion;
			vec3 iors = vec3( ior - halfSpread, ior, ior + halfSpread );
			for ( int i = 0; i < 3; i ++ ) {
				vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, iors[ i ], modelMatrix );
				vec3 refractedRayExit = position + transmissionRay;
				vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
				vec2 refractionCoords = ndcPos.xy / ndcPos.w;
				refractionCoords += 1.0;
				refractionCoords /= 2.0;
				vec4 transmissionSample = getTransmissionSample( refractionCoords, roughness, iors[ i ] );
				transmittedLight[ i ] = transmissionSample[ i ];
				transmittedLight.a += transmissionSample.a;
				transmittance[ i ] = diffuseColor[ i ] * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance )[ i ];
			}
			transmittedLight.a /= 3.0;
		#else
			vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, ior, modelMatrix );
			vec3 refractedRayExit = position + transmissionRay;
			vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
			vec2 refractionCoords = ndcPos.xy / ndcPos.w;
			refractionCoords += 1.0;
			refractionCoords /= 2.0;
			transmittedLight = getTransmissionSample( refractionCoords, roughness, ior );
			transmittance = diffuseColor * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance );
		#endif
		vec3 attenuatedColor = transmittance * transmittedLight.rgb;
		vec3 F = EnvironmentBRDF( n, v, specularColor, specularF90, roughness );
		float transmittanceFactor = ( transmittance.r + transmittance.g + transmittance.b ) / 3.0;
		return vec4( ( 1.0 - F ) * attenuatedColor, 1.0 - ( 1.0 - transmittedLight.a ) * transmittanceFactor );
	}
#endif`, um = `#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_SPECULARMAP
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`, dm = `#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	uniform mat3 mapTransform;
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	uniform mat3 alphaMapTransform;
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	uniform mat3 lightMapTransform;
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	uniform mat3 aoMapTransform;
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	uniform mat3 bumpMapTransform;
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	uniform mat3 normalMapTransform;
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_DISPLACEMENTMAP
	uniform mat3 displacementMapTransform;
	varying vec2 vDisplacementMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	uniform mat3 emissiveMapTransform;
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	uniform mat3 metalnessMapTransform;
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	uniform mat3 roughnessMapTransform;
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	uniform mat3 anisotropyMapTransform;
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	uniform mat3 clearcoatMapTransform;
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform mat3 clearcoatNormalMapTransform;
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform mat3 clearcoatRoughnessMapTransform;
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	uniform mat3 sheenColorMapTransform;
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	uniform mat3 sheenRoughnessMapTransform;
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	uniform mat3 iridescenceMapTransform;
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform mat3 iridescenceThicknessMapTransform;
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SPECULARMAP
	uniform mat3 specularMapTransform;
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	uniform mat3 specularColorMapTransform;
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	uniform mat3 specularIntensityMapTransform;
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`, fm = `#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	vUv = vec3( uv, 1 ).xy;
#endif
#ifdef USE_MAP
	vMapUv = ( mapTransform * vec3( MAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ALPHAMAP
	vAlphaMapUv = ( alphaMapTransform * vec3( ALPHAMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_LIGHTMAP
	vLightMapUv = ( lightMapTransform * vec3( LIGHTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_AOMAP
	vAoMapUv = ( aoMapTransform * vec3( AOMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_BUMPMAP
	vBumpMapUv = ( bumpMapTransform * vec3( BUMPMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_NORMALMAP
	vNormalMapUv = ( normalMapTransform * vec3( NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DISPLACEMENTMAP
	vDisplacementMapUv = ( displacementMapTransform * vec3( DISPLACEMENTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_EMISSIVEMAP
	vEmissiveMapUv = ( emissiveMapTransform * vec3( EMISSIVEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_METALNESSMAP
	vMetalnessMapUv = ( metalnessMapTransform * vec3( METALNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ROUGHNESSMAP
	vRoughnessMapUv = ( roughnessMapTransform * vec3( ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ANISOTROPYMAP
	vAnisotropyMapUv = ( anisotropyMapTransform * vec3( ANISOTROPYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOATMAP
	vClearcoatMapUv = ( clearcoatMapTransform * vec3( CLEARCOATMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	vClearcoatNormalMapUv = ( clearcoatNormalMapTransform * vec3( CLEARCOAT_NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	vClearcoatRoughnessMapUv = ( clearcoatRoughnessMapTransform * vec3( CLEARCOAT_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCEMAP
	vIridescenceMapUv = ( iridescenceMapTransform * vec3( IRIDESCENCEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	vIridescenceThicknessMapUv = ( iridescenceThicknessMapTransform * vec3( IRIDESCENCE_THICKNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_COLORMAP
	vSheenColorMapUv = ( sheenColorMapTransform * vec3( SHEEN_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	vSheenRoughnessMapUv = ( sheenRoughnessMapTransform * vec3( SHEEN_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULARMAP
	vSpecularMapUv = ( specularMapTransform * vec3( SPECULARMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_COLORMAP
	vSpecularColorMapUv = ( specularColorMapTransform * vec3( SPECULAR_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	vSpecularIntensityMapUv = ( specularIntensityMapTransform * vec3( SPECULAR_INTENSITYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_TRANSMISSIONMAP
	vTransmissionMapUv = ( transmissionMapTransform * vec3( TRANSMISSIONMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_THICKNESSMAP
	vThicknessMapUv = ( thicknessMapTransform * vec3( THICKNESSMAP_UV, 1 ) ).xy;
#endif`, pm = `#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
	vec4 worldPosition = vec4( transformed, 1.0 );
	#ifdef USE_BATCHING
		worldPosition = batchingMatrix * worldPosition;
	#endif
	#ifdef USE_INSTANCING
		worldPosition = instanceMatrix * worldPosition;
	#endif
	worldPosition = modelMatrix * worldPosition;
#endif`, mm = `varying vec2 vUv;
uniform mat3 uvTransform;
void main() {
	vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	gl_Position = vec4( position.xy, 1.0, 1.0 );
}`, gm = `uniform sampler2D t2D;
uniform float backgroundIntensity;
varying vec2 vUv;
void main() {
	vec4 texColor = texture2D( t2D, vUv );
	#ifdef DECODE_VIDEO_TEXTURE
		texColor = vec4( mix( pow( texColor.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), texColor.rgb * 0.0773993808, vec3( lessThanEqual( texColor.rgb, vec3( 0.04045 ) ) ) ), texColor.w );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`, _m = `varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`, vm = `#ifdef ENVMAP_TYPE_CUBE
	uniform samplerCube envMap;
#elif defined( ENVMAP_TYPE_CUBE_UV )
	uniform sampler2D envMap;
#endif
uniform float flipEnvMap;
uniform float backgroundBlurriness;
uniform float backgroundIntensity;
uniform mat3 backgroundRotation;
varying vec3 vWorldDirection;
#include <cube_uv_reflection_fragment>
void main() {
	#ifdef ENVMAP_TYPE_CUBE
		vec4 texColor = textureCube( envMap, backgroundRotation * vec3( flipEnvMap * vWorldDirection.x, vWorldDirection.yz ) );
	#elif defined( ENVMAP_TYPE_CUBE_UV )
		vec4 texColor = textureCubeUV( envMap, backgroundRotation * vWorldDirection, backgroundBlurriness );
	#else
		vec4 texColor = vec4( 0.0, 0.0, 0.0, 1.0 );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`, ym = `varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`, xm = `uniform samplerCube tCube;
uniform float tFlip;
uniform float opacity;
varying vec3 vWorldDirection;
void main() {
	vec4 texColor = textureCube( tCube, vec3( tFlip * vWorldDirection.x, vWorldDirection.yz ) );
	gl_FragColor = texColor;
	gl_FragColor.a *= opacity;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`, bm = `#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
varying vec2 vHighPrecisionZW;
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vHighPrecisionZW = gl_Position.zw;
}`, Mm = `#if DEPTH_PACKING == 3200
	uniform float opacity;
#endif
#include <common>
#include <packing>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
varying vec2 vHighPrecisionZW;
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#if DEPTH_PACKING == 3200
		diffuseColor.a = opacity;
	#endif
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <logdepthbuf_fragment>
	#ifdef USE_REVERSED_DEPTH_BUFFER
		float fragCoordZ = vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ];
	#else
		float fragCoordZ = 0.5 * vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ] + 0.5;
	#endif
	#if DEPTH_PACKING == 3200
		gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );
	#elif DEPTH_PACKING == 3201
		gl_FragColor = packDepthToRGBA( fragCoordZ );
	#elif DEPTH_PACKING == 3202
		gl_FragColor = vec4( packDepthToRGB( fragCoordZ ), 1.0 );
	#elif DEPTH_PACKING == 3203
		gl_FragColor = vec4( packDepthToRG( fragCoordZ ), 0.0, 1.0 );
	#endif
}`, Sm = `#define DISTANCE
varying vec3 vWorldPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <worldpos_vertex>
	#include <clipping_planes_vertex>
	vWorldPosition = worldPosition.xyz;
}`, wm = `#define DISTANCE
uniform vec3 referencePosition;
uniform float nearDistance;
uniform float farDistance;
varying vec3 vWorldPosition;
#include <common>
#include <packing>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <clipping_planes_pars_fragment>
void main () {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	float dist = length( vWorldPosition - referencePosition );
	dist = ( dist - nearDistance ) / ( farDistance - nearDistance );
	dist = saturate( dist );
	gl_FragColor = packDepthToRGBA( dist );
}`, Tm = `varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
}`, Em = `uniform sampler2D tEquirect;
varying vec3 vWorldDirection;
#include <common>
void main() {
	vec3 direction = normalize( vWorldDirection );
	vec2 sampleUV = equirectUv( direction );
	gl_FragColor = texture2D( tEquirect, sampleUV );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`, Am = `uniform float scale;
attribute float lineDistance;
varying float vLineDistance;
#include <common>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	vLineDistance = scale * lineDistance;
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`, Rm = `uniform vec3 diffuse;
uniform float opacity;
uniform float dashSize;
uniform float totalSize;
varying float vLineDistance;
#include <common>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	if ( mod( vLineDistance, totalSize ) > dashSize ) {
		discard;
	}
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`, Cm = `#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#if defined ( USE_ENVMAP ) || defined ( USE_SKINNING )
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinbase_vertex>
		#include <skinnormal_vertex>
		#include <defaultnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <fog_vertex>
}`, Im = `uniform vec3 diffuse;
uniform float opacity;
#ifndef FLAT_SHADED
	varying vec3 vNormal;
#endif
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		reflectedLight.indirectDiffuse += lightMapTexel.rgb * lightMapIntensity * RECIPROCAL_PI;
	#else
		reflectedLight.indirectDiffuse += vec3( 1.0 );
	#endif
	#include <aomap_fragment>
	reflectedLight.indirectDiffuse *= diffuseColor.rgb;
	vec3 outgoingLight = reflectedLight.indirectDiffuse;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`, Pm = `#define LAMBERT
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`, Lm = `#define LAMBERT
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_lambert_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_lambert_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`, Dm = `#define MATCAP
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <displacementmap_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
	vViewPosition = - mvPosition.xyz;
}`, Um = `#define MATCAP
uniform vec3 diffuse;
uniform float opacity;
uniform sampler2D matcap;
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	vec3 viewDir = normalize( vViewPosition );
	vec3 x = normalize( vec3( viewDir.z, 0.0, - viewDir.x ) );
	vec3 y = cross( viewDir, x );
	vec2 uv = vec2( dot( x, normal ), dot( y, normal ) ) * 0.495 + 0.5;
	#ifdef USE_MATCAP
		vec4 matcapColor = texture2D( matcap, uv );
	#else
		vec4 matcapColor = vec4( vec3( mix( 0.2, 0.8, uv.y ) ), 1.0 );
	#endif
	vec3 outgoingLight = diffuseColor.rgb * matcapColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`, Nm = `#define NORMAL
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	vViewPosition = - mvPosition.xyz;
#endif
}`, Fm = `#define NORMAL
uniform float opacity;
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <packing>
#include <uv_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 0.0, 0.0, 0.0, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	gl_FragColor = vec4( packNormalToRGB( normal ), diffuseColor.a );
	#ifdef OPAQUE
		gl_FragColor.a = 1.0;
	#endif
}`, Om = `#define PHONG
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`, Bm = `#define PHONG
uniform vec3 diffuse;
uniform vec3 emissive;
uniform vec3 specular;
uniform float shininess;
uniform float opacity;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_phong_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_phong_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular + reflectedLight.indirectSpecular + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`, km = `#define STANDARD
varying vec3 vViewPosition;
#ifdef USE_TRANSMISSION
	varying vec3 vWorldPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
#ifdef USE_TRANSMISSION
	vWorldPosition = worldPosition.xyz;
#endif
}`, zm = `#define STANDARD
#ifdef PHYSICAL
	#define IOR
	#define USE_SPECULAR
#endif
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float roughness;
uniform float metalness;
uniform float opacity;
#ifdef IOR
	uniform float ior;
#endif
#ifdef USE_SPECULAR
	uniform float specularIntensity;
	uniform vec3 specularColor;
	#ifdef USE_SPECULAR_COLORMAP
		uniform sampler2D specularColorMap;
	#endif
	#ifdef USE_SPECULAR_INTENSITYMAP
		uniform sampler2D specularIntensityMap;
	#endif
#endif
#ifdef USE_CLEARCOAT
	uniform float clearcoat;
	uniform float clearcoatRoughness;
#endif
#ifdef USE_DISPERSION
	uniform float dispersion;
#endif
#ifdef USE_IRIDESCENCE
	uniform float iridescence;
	uniform float iridescenceIOR;
	uniform float iridescenceThicknessMinimum;
	uniform float iridescenceThicknessMaximum;
#endif
#ifdef USE_SHEEN
	uniform vec3 sheenColor;
	uniform float sheenRoughness;
	#ifdef USE_SHEEN_COLORMAP
		uniform sampler2D sheenColorMap;
	#endif
	#ifdef USE_SHEEN_ROUGHNESSMAP
		uniform sampler2D sheenRoughnessMap;
	#endif
#endif
#ifdef USE_ANISOTROPY
	uniform vec2 anisotropyVector;
	#ifdef USE_ANISOTROPYMAP
		uniform sampler2D anisotropyMap;
	#endif
#endif
varying vec3 vViewPosition;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <iridescence_fragment>
#include <cube_uv_reflection_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_physical_pars_fragment>
#include <transmission_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <clearcoat_pars_fragment>
#include <iridescence_pars_fragment>
#include <roughnessmap_pars_fragment>
#include <metalnessmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <roughnessmap_fragment>
	#include <metalnessmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <clearcoat_normal_fragment_begin>
	#include <clearcoat_normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_physical_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
	vec3 totalSpecular = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
	#include <transmission_fragment>
	vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;
	#ifdef USE_SHEEN
		float sheenEnergyComp = 1.0 - 0.157 * max3( material.sheenColor );
		outgoingLight = outgoingLight * sheenEnergyComp + sheenSpecularDirect + sheenSpecularIndirect;
	#endif
	#ifdef USE_CLEARCOAT
		float dotNVcc = saturate( dot( geometryClearcoatNormal, geometryViewDir ) );
		vec3 Fcc = F_Schlick( material.clearcoatF0, material.clearcoatF90, dotNVcc );
		outgoingLight = outgoingLight * ( 1.0 - material.clearcoat * Fcc ) + ( clearcoatSpecularDirect + clearcoatSpecularIndirect ) * material.clearcoat;
	#endif
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`, Vm = `#define TOON
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`, Hm = `#define TOON
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <gradientmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_toon_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_toon_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`, Gm = `uniform float size;
uniform float scale;
#include <common>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
#ifdef USE_POINTS_UV
	varying vec2 vUv;
	uniform mat3 uvTransform;
#endif
void main() {
	#ifdef USE_POINTS_UV
		vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	#endif
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	gl_PointSize = size;
	#ifdef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) gl_PointSize *= ( scale / - mvPosition.z );
	#endif
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <fog_vertex>
}`, Wm = `uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <color_pars_fragment>
#include <map_particle_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_particle_fragment>
	#include <color_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`, Xm = `#include <common>
#include <batching_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <shadowmap_pars_vertex>
void main() {
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`, qm = `uniform vec3 color;
uniform float opacity;
#include <common>
#include <packing>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <logdepthbuf_pars_fragment>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
void main() {
	#include <logdepthbuf_fragment>
	gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}`, $m = `uniform float rotation;
uniform vec2 center;
#include <common>
#include <uv_pars_vertex>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	vec4 mvPosition = modelViewMatrix[ 3 ];
	vec2 scale = vec2( length( modelMatrix[ 0 ].xyz ), length( modelMatrix[ 1 ].xyz ) );
	#ifndef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) scale *= - mvPosition.z;
	#endif
	vec2 alignedPosition = ( position.xy - ( center - vec2( 0.5 ) ) ) * scale;
	vec2 rotatedPosition;
	rotatedPosition.x = cos( rotation ) * alignedPosition.x - sin( rotation ) * alignedPosition.y;
	rotatedPosition.y = sin( rotation ) * alignedPosition.x + cos( rotation ) * alignedPosition.y;
	mvPosition.xy += rotatedPosition;
	gl_Position = projectionMatrix * mvPosition;
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`, Ym = `uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}`, Ve = { alphahash_fragment: gf, alphahash_pars_fragment: _f, alphamap_fragment: vf, alphamap_pars_fragment: yf, alphatest_fragment: xf, alphatest_pars_fragment: bf, aomap_fragment: Mf, aomap_pars_fragment: Sf, batching_pars_vertex: wf, batching_vertex: Tf, begin_vertex: Ef, beginnormal_vertex: Af, bsdfs: Rf, iridescence_fragment: Cf, bumpmap_pars_fragment: If, clipping_planes_fragment: Pf, clipping_planes_pars_fragment: Lf,
  clipping_planes_pars_vertex: Df, clipping_planes_vertex: Uf, color_fragment: Nf, color_pars_fragment: Ff, color_pars_vertex: Of, color_vertex: Bf, common: kf, cube_uv_reflection_fragment: zf, defaultnormal_vertex: Vf, displacementmap_pars_vertex: Hf, displacementmap_vertex: Gf, emissivemap_fragment: Wf, emissivemap_pars_fragment: Xf, colorspace_fragment: qf, colorspace_pars_fragment: $f, envmap_fragment: Yf,
  envmap_common_pars_fragment: Zf, envmap_pars_fragment: Jf, envmap_pars_vertex: Kf, envmap_physical_pars_fragment: lp, envmap_vertex: jf, fog_vertex: Qf, fog_pars_vertex: ep, fog_fragment: tp, fog_pars_fragment: np, gradientmap_pars_fragment: ip, lightmap_pars_fragment: sp, lights_lambert_fragment: rp, lights_lambert_pars_fragment: ap, lights_pars_begin: op, lights_toon_fragment: cp, lights_toon_pars_fragment: hp,
  lights_phong_fragment: up, lights_phong_pars_fragment: dp, lights_physical_fragment: fp, lights_physical_pars_fragment: pp, lights_fragment_begin: mp, lights_fragment_maps: gp, lights_fragment_end: _p, logdepthbuf_fragment: vp, logdepthbuf_pars_fragment: yp, logdepthbuf_pars_vertex: xp, logdepthbuf_vertex: bp, map_fragment: Mp, map_pars_fragment: Sp, map_particle_fragment: wp, map_particle_pars_fragment: Tp,
  metalnessmap_fragment: Ep, metalnessmap_pars_fragment: Ap, morphinstance_vertex: Rp, morphcolor_vertex: Cp, morphnormal_vertex: Ip, morphtarget_pars_vertex: Pp, morphtarget_vertex: Lp, normal_fragment_begin: Dp, normal_fragment_maps: Up, normal_pars_fragment: Np, normal_pars_vertex: Fp, normal_vertex: Op, normalmap_pars_fragment: Bp, clearcoat_normal_fragment_begin: kp, clearcoat_normal_fragment_maps: zp,
  clearcoat_pars_fragment: Vp, iridescence_pars_fragment: Hp, opaque_fragment: Gp, packing: Wp, premultiplied_alpha_fragment: Xp, project_vertex: qp, dithering_fragment: $p, dithering_pars_fragment: Yp, roughnessmap_fragment: Zp, roughnessmap_pars_fragment: Jp, shadowmap_pars_fragment: Kp, shadowmap_pars_vertex: jp, shadowmap_vertex: Qp, shadowmask_pars_fragment: em, skinbase_vertex: tm, skinning_pars_vertex: nm,
  skinning_vertex: im, skinnormal_vertex: sm, specularmap_fragment: rm, specularmap_pars_fragment: am, tonemapping_fragment: om, tonemapping_pars_fragment: lm, transmission_fragment: cm, transmission_pars_fragment: hm, uv_pars_fragment: um, uv_pars_vertex: dm, uv_vertex: fm, worldpos_vertex: pm, background_vert: mm, background_frag: gm, backgroundCube_vert: _m, backgroundCube_frag: vm, cube_vert: ym,
  cube_frag: xm, depth_vert: bm, depth_frag: Mm, distanceRGBA_vert: Sm, distanceRGBA_frag: wm, equirect_vert: Tm, equirect_frag: Em, linedashed_vert: Am, linedashed_frag: Rm, meshbasic_vert: Cm, meshbasic_frag: Im, meshlambert_vert: Pm, meshlambert_frag: Lm, meshmatcap_vert: Dm, meshmatcap_frag: Um, meshnormal_vert: Nm, meshnormal_frag: Fm, meshphong_vert: Om, meshphong_frag: Bm, meshphysical_vert: km,
  meshphysical_frag: zm, meshtoon_vert: Vm, meshtoon_frag: Hm, points_vert: Gm, points_frag: Wm, shadow_vert: Xm, shadow_frag: qm, sprite_vert: $m, sprite_frag: Ym }, oe = { common: { diffuse: { value: new Ce(16777215) }, opacity: { value: 1 }, map: { value: null }, mapTransform: { value: new Oe() }, alphaMap: { value: null }, alphaMapTransform: { value: new Oe() }, alphaTest: { value: 0 } }, specularmap: {
  specularMap: { value: null }, specularMapTransform: { value: new Oe() } }, envmap: { envMap: { value: null }, envMapRotation: { value: new Oe() }, flipEnvMap: { value: -1 }, reflectivity: { value: 1 }, ior: { value: 1.5 }, refractionRatio: { value: 0.98 } }, aomap: { aoMap: { value: null }, aoMapIntensity: { value: 1 }, aoMapTransform: { value: new Oe() } }, lightmap: { lightMap: { value: null },
  lightMapIntensity: { value: 1 }, lightMapTransform: { value: new Oe() } }, bumpmap: { bumpMap: { value: null }, bumpMapTransform: { value: new Oe() }, bumpScale: { value: 1 } }, normalmap: { normalMap: { value: null }, normalMapTransform: { value: new Oe() }, normalScale: { value: new He(1, 1) } }, displacementmap: { displacementMap: { value: null }, displacementMapTransform: { value: new Oe() },
  displacementScale: { value: 1 }, displacementBias: { value: 0 } }, emissivemap: { emissiveMap: { value: null }, emissiveMapTransform: { value: new Oe() } }, metalnessmap: { metalnessMap: { value: null }, metalnessMapTransform: { value: new Oe() } }, roughnessmap: { roughnessMap: { value: null }, roughnessMapTransform: { value: new Oe() } }, gradientmap: { gradientMap: { value: null } }, fog: { fogDensity: {
  value: 25e-5 }, fogNear: { value: 1 }, fogFar: { value: 2e3 }, fogColor: { value: new Ce(16777215) } }, lights: { ambientLightColor: { value: [] }, lightProbe: { value: [] }, directionalLights: { value: [], properties: { direction: {}, color: {} } }, directionalLightShadows: { value: [], properties: { shadowIntensity: 1, shadowBias: {}, shadowNormalBias: {}, shadowRadius: {}, shadowMapSize: {} } },
  directionalShadowMap: { value: [] }, directionalShadowMatrix: { value: [] }, spotLights: { value: [], properties: { color: {}, position: {}, direction: {}, distance: {}, coneCos: {}, penumbraCos: {}, decay: {} } }, spotLightShadows: { value: [], properties: { shadowIntensity: 1, shadowBias: {}, shadowNormalBias: {}, shadowRadius: {}, shadowMapSize: {} } }, spotLightMap: { value: [] }, spotShadowMap: {
  value: [] }, spotLightMatrix: { value: [] }, pointLights: { value: [], properties: { color: {}, position: {}, decay: {}, distance: {} } }, pointLightShadows: { value: [], properties: { shadowIntensity: 1, shadowBias: {}, shadowNormalBias: {}, shadowRadius: {}, shadowMapSize: {}, shadowCameraNear: {}, shadowCameraFar: {} } }, pointShadowMap: { value: [] }, pointShadowMatrix: { value: [] }, hemisphereLights: {
  value: [], properties: { direction: {}, skyColor: {}, groundColor: {} } }, rectAreaLights: { value: [], properties: { color: {}, position: {}, width: {}, height: {} } }, ltc_1: { value: null }, ltc_2: { value: null } }, points: { diffuse: { value: new Ce(16777215) }, opacity: { value: 1 }, size: { value: 1 }, scale: { value: 1 }, map: { value: null }, alphaMap: { value: null }, alphaMapTransform: {
  value: new Oe() }, alphaTest: { value: 0 }, uvTransform: { value: new Oe() } }, sprite: { diffuse: { value: new Ce(16777215) }, opacity: { value: 1 }, center: { value: new He(0.5, 0.5) }, rotation: { value: 0 }, map: { value: null }, mapTransform: { value: new Oe() }, alphaMap: { value: null }, alphaMapTransform: { value: new Oe() }, alphaTest: { value: 0 } } }, zn = { basic: { uniforms: Ot([oe.
  common, oe.specularmap, oe.envmap, oe.aomap, oe.lightmap, oe.fog]), vertexShader: Ve.meshbasic_vert, fragmentShader: Ve.meshbasic_frag }, lambert: { uniforms: Ot([oe.common, oe.specularmap, oe.envmap, oe.aomap, oe.lightmap, oe.emissivemap, oe.bumpmap, oe.normalmap, oe.displacementmap, oe.fog, oe.lights, { emissive: { value: new Ce(0) } }]), vertexShader: Ve.meshlambert_vert, fragmentShader: Ve.meshlambert_frag },
  phong: { uniforms: Ot([oe.common, oe.specularmap, oe.envmap, oe.aomap, oe.lightmap, oe.emissivemap, oe.bumpmap, oe.normalmap, oe.displacementmap, oe.fog, oe.lights, { emissive: { value: new Ce(0) }, specular: { value: new Ce(1118481) }, shininess: { value: 30 } }]), vertexShader: Ve.meshphong_vert, fragmentShader: Ve.meshphong_frag }, standard: { uniforms: Ot([oe.common, oe.envmap, oe.aomap, oe.
  lightmap, oe.emissivemap, oe.bumpmap, oe.normalmap, oe.displacementmap, oe.roughnessmap, oe.metalnessmap, oe.fog, oe.lights, { emissive: { value: new Ce(0) }, roughness: { value: 1 }, metalness: { value: 0 }, envMapIntensity: { value: 1 } }]), vertexShader: Ve.meshphysical_vert, fragmentShader: Ve.meshphysical_frag }, toon: { uniforms: Ot([oe.common, oe.aomap, oe.lightmap, oe.emissivemap, oe.bumpmap,
  oe.normalmap, oe.displacementmap, oe.gradientmap, oe.fog, oe.lights, { emissive: { value: new Ce(0) } }]), vertexShader: Ve.meshtoon_vert, fragmentShader: Ve.meshtoon_frag }, matcap: { uniforms: Ot([oe.common, oe.bumpmap, oe.normalmap, oe.displacementmap, oe.fog, { matcap: { value: null } }]), vertexShader: Ve.meshmatcap_vert, fragmentShader: Ve.meshmatcap_frag }, points: { uniforms: Ot([oe.points,
  oe.fog]), vertexShader: Ve.points_vert, fragmentShader: Ve.points_frag }, dashed: { uniforms: Ot([oe.common, oe.fog, { scale: { value: 1 }, dashSize: { value: 1 }, totalSize: { value: 2 } }]), vertexShader: Ve.linedashed_vert, fragmentShader: Ve.linedashed_frag }, depth: { uniforms: Ot([oe.common, oe.displacementmap]), vertexShader: Ve.depth_vert, fragmentShader: Ve.depth_frag }, normal: { uniforms: Ot(
  [oe.common, oe.bumpmap, oe.normalmap, oe.displacementmap, { opacity: { value: 1 } }]), vertexShader: Ve.meshnormal_vert, fragmentShader: Ve.meshnormal_frag }, sprite: { uniforms: Ot([oe.sprite, oe.fog]), vertexShader: Ve.sprite_vert, fragmentShader: Ve.sprite_frag }, background: { uniforms: { uvTransform: { value: new Oe() }, t2D: { value: null }, backgroundIntensity: { value: 1 } }, vertexShader: Ve.
  background_vert, fragmentShader: Ve.background_frag }, backgroundCube: { uniforms: { envMap: { value: null }, flipEnvMap: { value: -1 }, backgroundBlurriness: { value: 0 }, backgroundIntensity: { value: 1 }, backgroundRotation: { value: new Oe() } }, vertexShader: Ve.backgroundCube_vert, fragmentShader: Ve.backgroundCube_frag }, cube: { uniforms: { tCube: { value: null }, tFlip: { value: -1 }, opacity: {
  value: 1 } }, vertexShader: Ve.cube_vert, fragmentShader: Ve.cube_frag }, equirect: { uniforms: { tEquirect: { value: null } }, vertexShader: Ve.equirect_vert, fragmentShader: Ve.equirect_frag }, distanceRGBA: { uniforms: Ot([oe.common, oe.displacementmap, { referencePosition: { value: new F() }, nearDistance: { value: 1 }, farDistance: { value: 1e3 } }]), vertexShader: Ve.distanceRGBA_vert, fragmentShader: Ve.
  distanceRGBA_frag }, shadow: { uniforms: Ot([oe.lights, oe.fog, { color: { value: new Ce(0) }, opacity: { value: 1 } }]), vertexShader: Ve.shadow_vert, fragmentShader: Ve.shadow_frag } };
  zn.physical = { uniforms: Ot([zn.standard.uniforms, { clearcoat: { value: 0 }, clearcoatMap: { value: null }, clearcoatMapTransform: { value: new Oe() }, clearcoatNormalMap: { value: null }, clearcoatNormalMapTransform: { value: new Oe() }, clearcoatNormalScale: { value: new He(1, 1) }, clearcoatRoughness: { value: 0 }, clearcoatRoughnessMap: { value: null }, clearcoatRoughnessMapTransform: { value: new Oe() },
  dispersion: { value: 0 }, iridescence: { value: 0 }, iridescenceMap: { value: null }, iridescenceMapTransform: { value: new Oe() }, iridescenceIOR: { value: 1.3 }, iridescenceThicknessMinimum: { value: 100 }, iridescenceThicknessMaximum: { value: 400 }, iridescenceThicknessMap: { value: null }, iridescenceThicknessMapTransform: { value: new Oe() }, sheen: { value: 0 }, sheenColor: { value: new Ce(
  0) }, sheenColorMap: { value: null }, sheenColorMapTransform: { value: new Oe() }, sheenRoughness: { value: 1 }, sheenRoughnessMap: { value: null }, sheenRoughnessMapTransform: { value: new Oe() }, transmission: { value: 0 }, transmissionMap: { value: null }, transmissionMapTransform: { value: new Oe() }, transmissionSamplerSize: { value: new He() }, transmissionSamplerMap: { value: null }, thickness: {
  value: 0 }, thicknessMap: { value: null }, thicknessMapTransform: { value: new Oe() }, attenuationDistance: { value: 0 }, attenuationColor: { value: new Ce(0) }, specularColor: { value: new Ce(1, 1, 1) }, specularColorMap: { value: null }, specularColorMapTransform: { value: new Oe() }, specularIntensity: { value: 1 }, specularIntensityMap: { value: null }, specularIntensityMapTransform: { value: new Oe() },
  anisotropyVector: { value: new He() }, anisotropyMap: { value: null }, anisotropyMapTransform: { value: new Oe() } }]), vertexShader: Ve.meshphysical_vert, fragmentShader: Ve.meshphysical_frag };
  var Fo = { r: 0, b: 0, g: 0 }, Xi = new an(), Zm = new st();
  function Jm(i, e, t, n, s, r, a) {
    let o = new Ce(0), c = r === true ? 0 : 1, l, h, u = null, d = 0, f = null;
    function g(v) {
      let S = v.isScene === true ? v.background : null;
      return S && S.isTexture && (S = (v.backgroundBlurriness > 0 ? t : e).get(S)), S;
    }
    function _(v) {
      let S = false, C = g(v);
      C === null ? p(o, c) : C && C.isColor && (p(C, 1), S = true);
      let R = i.xr.getEnvironmentBlendMode();
      R === "additive" ? n.buffers.color.setClear(0, 0, 0, 1, a) : R === "alpha-blend" && n.buffers.color.setClear(0, 0, 0, 0, a), (i.autoClear || S) && (n.buffers.depth.setTest(true), n.buffers.depth.setMask(true), n.buffers.color.setMask(true), i.clear(i.autoClearColor, i.autoClearDepth, i.autoClearStencil));
    }
    function m(v, S) {
      let C = g(S);
      C && (C.isCubeTexture || C.mapping === Er) ? (h === void 0 && (h = new yt(new ys(1, 1, 1), new Tn({ name: "BackgroundCubeMaterial", uniforms: Wi(zn.backgroundCube.uniforms), vertexShader: zn.backgroundCube.vertexShader, fragmentShader: zn.backgroundCube.fragmentShader, side: Ht, depthTest: false, depthWrite: false, fog: false, allowOverride: false })), h.geometry.deleteAttribute("normal"), h.
      geometry.deleteAttribute("uv"), h.onBeforeRender = function(R, w, E) {
        this.matrixWorld.copyPosition(E.matrixWorld);
      }, Object.defineProperty(h.material, "envMap", { get: function() {
        return this.uniforms.envMap.value;
      } }), s.update(h)), Xi.copy(S.backgroundRotation), Xi.x *= -1, Xi.y *= -1, Xi.z *= -1, C.isCubeTexture && C.isRenderTargetTexture === false && (Xi.y *= -1, Xi.z *= -1), h.material.uniforms.envMap.value = C, h.material.uniforms.flipEnvMap.value = C.isCubeTexture && C.isRenderTargetTexture === false ? -1 : 1, h.material.uniforms.backgroundBlurriness.value = S.backgroundBlurriness, h.material.uniforms.
      backgroundIntensity.value = S.backgroundIntensity, h.material.uniforms.backgroundRotation.value.setFromMatrix4(Zm.makeRotationFromEuler(Xi)), h.material.toneMapped = Ye.getTransfer(C.colorSpace) !== nt, (u !== C || d !== C.version || f !== i.toneMapping) && (h.material.needsUpdate = true, u = C, d = C.version, f = i.toneMapping), h.layers.enableAll(), v.unshift(h, h.geometry, h.material, 0, 0,
      null)) : C && C.isTexture && (l === void 0 && (l = new yt(new Ft(2, 2), new Tn({ name: "BackgroundMaterial", uniforms: Wi(zn.background.uniforms), vertexShader: zn.background.vertexShader, fragmentShader: zn.background.fragmentShader, side: Mn, depthTest: false, depthWrite: false, fog: false, allowOverride: false })), l.geometry.deleteAttribute("normal"), Object.defineProperty(l.material, "m\
ap", { get: function() {
        return this.uniforms.t2D.value;
      } }), s.update(l)), l.material.uniforms.t2D.value = C, l.material.uniforms.backgroundIntensity.value = S.backgroundIntensity, l.material.toneMapped = Ye.getTransfer(C.colorSpace) !== nt, C.matrixAutoUpdate === true && C.updateMatrix(), l.material.uniforms.uvTransform.value.copy(C.matrix), (u !== C || d !== C.version || f !== i.toneMapping) && (l.material.needsUpdate = true, u = C, d = C.version,
      f = i.toneMapping), l.layers.enableAll(), v.unshift(l, l.geometry, l.material, 0, 0, null));
    }
    function p(v, S) {
      v.getRGB(Fo, hc(i)), n.buffers.color.setClear(Fo.r, Fo.g, Fo.b, S, a);
    }
    function T() {
      h !== void 0 && (h.geometry.dispose(), h.material.dispose(), h = void 0), l !== void 0 && (l.geometry.dispose(), l.material.dispose(), l = void 0);
    }
    return { getClearColor: function() {
      return o;
    }, setClearColor: function(v, S = 1) {
      o.set(v), c = S, p(o, c);
    }, getClearAlpha: function() {
      return c;
    }, setClearAlpha: function(v) {
      c = v, p(o, c);
    }, render: _, addToRenderList: m, dispose: T };
  }
  function Km(i, e) {
    let t = i.getParameter(i.MAX_VERTEX_ATTRIBS), n = {}, s = d(null), r = s, a = false;
    function o(M, P, N, O, V) {
      let X = false, G = u(O, N, P);
      r !== G && (r = G, l(r.object)), X = f(M, O, N, V), X && g(M, O, N, V), V !== null && e.update(V, i.ELEMENT_ARRAY_BUFFER), (X || a) && (a = false, S(M, P, N, O), V !== null && i.bindBuffer(i.ELEMENT_ARRAY_BUFFER, e.get(V).buffer));
    }
    function c() {
      return i.createVertexArray();
    }
    function l(M) {
      return i.bindVertexArray(M);
    }
    function h(M) {
      return i.deleteVertexArray(M);
    }
    function u(M, P, N) {
      let O = N.wireframe === true, V = n[M.id];
      V === void 0 && (V = {}, n[M.id] = V);
      let X = V[P.id];
      X === void 0 && (X = {}, V[P.id] = X);
      let G = X[O];
      return G === void 0 && (G = d(c()), X[O] = G), G;
    }
    function d(M) {
      let P = [], N = [], O = [];
      for (let V = 0; V < t; V++) P[V] = 0, N[V] = 0, O[V] = 0;
      return { geometry: null, program: null, wireframe: false, newAttributes: P, enabledAttributes: N, attributeDivisors: O, object: M, attributes: {}, index: null };
    }
    function f(M, P, N, O) {
      let V = r.attributes, X = P.attributes, G = 0, ie = N.getAttributes();
      for (let H in ie) if (ie[H].location >= 0) {
        let ue = V[H], ge = X[H];
        if (ge === void 0 && (H === "instanceMatrix" && M.instanceMatrix && (ge = M.instanceMatrix), H === "instanceColor" && M.instanceColor && (ge = M.instanceColor)), ue === void 0 || ue.attribute !== ge || ge && ue.data !== ge.data) return true;
        G++;
      }
      return r.attributesNum !== G || r.index !== O;
    }
    function g(M, P, N, O) {
      let V = {}, X = P.attributes, G = 0, ie = N.getAttributes();
      for (let H in ie) if (ie[H].location >= 0) {
        let ue = X[H];
        ue === void 0 && (H === "instanceMatrix" && M.instanceMatrix && (ue = M.instanceMatrix), H === "instanceColor" && M.instanceColor && (ue = M.instanceColor));
        let ge = {};
        ge.attribute = ue, ue && ue.data && (ge.data = ue.data), V[H] = ge, G++;
      }
      r.attributes = V, r.attributesNum = G, r.index = O;
    }
    function _() {
      let M = r.newAttributes;
      for (let P = 0, N = M.length; P < N; P++) M[P] = 0;
    }
    function m(M) {
      p(M, 0);
    }
    function p(M, P) {
      let N = r.newAttributes, O = r.enabledAttributes, V = r.attributeDivisors;
      N[M] = 1, O[M] === 0 && (i.enableVertexAttribArray(M), O[M] = 1), V[M] !== P && (i.vertexAttribDivisor(M, P), V[M] = P);
    }
    function T() {
      let M = r.newAttributes, P = r.enabledAttributes;
      for (let N = 0, O = P.length; N < O; N++) P[N] !== M[N] && (i.disableVertexAttribArray(N), P[N] = 0);
    }
    function v(M, P, N, O, V, X, G) {
      G === true ? i.vertexAttribIPointer(M, P, N, V, X) : i.vertexAttribPointer(M, P, N, O, V, X);
    }
    function S(M, P, N, O) {
      _();
      let V = O.attributes, X = N.getAttributes(), G = P.defaultAttributeValues;
      for (let ie in X) {
        let H = X[ie];
        if (H.location >= 0) {
          let se = V[ie];
          if (se === void 0 && (ie === "instanceMatrix" && M.instanceMatrix && (se = M.instanceMatrix), ie === "instanceColor" && M.instanceColor && (se = M.instanceColor)), se !== void 0) {
            let ue = se.normalized, ge = se.itemSize, Ne = e.get(se);
            if (Ne === void 0) continue;
            let Ke = Ne.buffer, ot = Ne.type, Qe = Ne.bytesPerElement, Z = ot === i.INT || ot === i.UNSIGNED_INT || se.gpuType === Qa;
            if (se.isInterleavedBufferAttribute) {
              let j = se.data, pe = j.stride, De = se.offset;
              if (j.isInstancedInterleavedBuffer) {
                for (let we = 0; we < H.locationSize; we++) p(H.location + we, j.meshPerAttribute);
                M.isInstancedMesh !== true && O._maxInstanceCount === void 0 && (O._maxInstanceCount = j.meshPerAttribute * j.count);
              } else for (let we = 0; we < H.locationSize; we++) m(H.location + we);
              i.bindBuffer(i.ARRAY_BUFFER, Ke);
              for (let we = 0; we < H.locationSize; we++) v(H.location + we, ge / H.locationSize, ot, ue, pe * Qe, (De + ge / H.locationSize * we) * Qe, Z);
            } else {
              if (se.isInstancedBufferAttribute) {
                for (let j = 0; j < H.locationSize; j++) p(H.location + j, se.meshPerAttribute);
                M.isInstancedMesh !== true && O._maxInstanceCount === void 0 && (O._maxInstanceCount = se.meshPerAttribute * se.count);
              } else for (let j = 0; j < H.locationSize; j++) m(H.location + j);
              i.bindBuffer(i.ARRAY_BUFFER, Ke);
              for (let j = 0; j < H.locationSize; j++) v(H.location + j, ge / H.locationSize, ot, ue, ge * Qe, ge / H.locationSize * j * Qe, Z);
            }
          } else if (G !== void 0) {
            let ue = G[ie];
            if (ue !== void 0) switch (ue.length) {
              case 2:
                i.vertexAttrib2fv(H.location, ue);
                break;
              case 3:
                i.vertexAttrib3fv(H.location, ue);
                break;
              case 4:
                i.vertexAttrib4fv(H.location, ue);
                break;
              default:
                i.vertexAttrib1fv(H.location, ue);
            }
          }
        }
      }
      T();
    }
    function C() {
      E();
      for (let M in n) {
        let P = n[M];
        for (let N in P) {
          let O = P[N];
          for (let V in O) h(O[V].object), delete O[V];
          delete P[N];
        }
        delete n[M];
      }
    }
    function R(M) {
      if (n[M.id] === void 0) return;
      let P = n[M.id];
      for (let N in P) {
        let O = P[N];
        for (let V in O) h(O[V].object), delete O[V];
        delete P[N];
      }
      delete n[M.id];
    }
    function w(M) {
      for (let P in n) {
        let N = n[P];
        if (N[M.id] === void 0) continue;
        let O = N[M.id];
        for (let V in O) h(O[V].object), delete O[V];
        delete N[M.id];
      }
    }
    function E() {
      x(), a = true, r !== s && (r = s, l(r.object));
    }
    function x() {
      s.geometry = null, s.program = null, s.wireframe = false;
    }
    return { setup: o, reset: E, resetDefaultState: x, dispose: C, releaseStatesOfGeometry: R, releaseStatesOfProgram: w, initAttributes: _, enableAttribute: m, disableUnusedAttributes: T };
  }
  function jm(i, e, t) {
    let n;
    function s(l) {
      n = l;
    }
    function r(l, h) {
      i.drawArrays(n, l, h), t.update(h, n, 1);
    }
    function a(l, h, u) {
      u !== 0 && (i.drawArraysInstanced(n, l, h, u), t.update(h, n, u));
    }
    function o(l, h, u) {
      if (u === 0) return;
      e.get("WEBGL_multi_draw").multiDrawArraysWEBGL(n, l, 0, h, 0, u);
      let f = 0;
      for (let g = 0; g < u; g++) f += h[g];
      t.update(f, n, 1);
    }
    function c(l, h, u, d) {
      if (u === 0) return;
      let f = e.get("WEBGL_multi_draw");
      if (f === null) for (let g = 0; g < l.length; g++) a(l[g], h[g], d[g]);
      else {
        f.multiDrawArraysInstancedWEBGL(n, l, 0, h, 0, d, 0, u);
        let g = 0;
        for (let _ = 0; _ < u; _++) g += h[_] * d[_];
        t.update(g, n, 1);
      }
    }
    this.setMode = s, this.render = r, this.renderInstances = a, this.renderMultiDraw = o, this.renderMultiDrawInstances = c;
  }
  function Qm(i, e, t, n) {
    let s;
    function r() {
      if (s !== void 0) return s;
      if (e.has("EXT_texture_filter_anisotropic") === true) {
        let w = e.get("EXT_texture_filter_anisotropic");
        s = i.getParameter(w.MAX_TEXTURE_MAX_ANISOTROPY_EXT);
      } else s = 0;
      return s;
    }
    function a(w) {
      return !(w !== gn && n.convert(w) !== i.getParameter(i.IMPLEMENTATION_COLOR_READ_FORMAT));
    }
    function o(w) {
      let E = w === As && (e.has("EXT_color_buffer_half_float") || e.has("EXT_color_buffer_float"));
      return !(w !== En && n.convert(w) !== i.getParameter(i.IMPLEMENTATION_COLOR_READ_TYPE) && w !== An && !E);
    }
    function c(w) {
      if (w === "highp") {
        if (i.getShaderPrecisionFormat(i.VERTEX_SHADER, i.HIGH_FLOAT).precision > 0 && i.getShaderPrecisionFormat(i.FRAGMENT_SHADER, i.HIGH_FLOAT).precision > 0) return "highp";
        w = "mediump";
      }
      return w === "mediump" && i.getShaderPrecisionFormat(i.VERTEX_SHADER, i.MEDIUM_FLOAT).precision > 0 && i.getShaderPrecisionFormat(i.FRAGMENT_SHADER, i.MEDIUM_FLOAT).precision > 0 ? "mediump" : "lowp";
    }
    let l = t.precision !== void 0 ? t.precision : "highp", h = c(l);
    h !== l && (console.warn("THREE.WebGLRenderer:", l, "not supported, using", h, "instead."), l = h);
    let u = t.logarithmicDepthBuffer === true, d = t.reversedDepthBuffer === true && e.has("EXT_clip_control"), f = i.getParameter(i.MAX_TEXTURE_IMAGE_UNITS), g = i.getParameter(i.MAX_VERTEX_TEXTURE_IMAGE_UNITS), _ = i.getParameter(i.MAX_TEXTURE_SIZE), m = i.getParameter(i.MAX_CUBE_MAP_TEXTURE_SIZE), p = i.getParameter(i.MAX_VERTEX_ATTRIBS), T = i.getParameter(i.MAX_VERTEX_UNIFORM_VECTORS), v = i.
    getParameter(i.MAX_VARYING_VECTORS), S = i.getParameter(i.MAX_FRAGMENT_UNIFORM_VECTORS), C = g > 0, R = i.getParameter(i.MAX_SAMPLES);
    return { isWebGL2: true, getMaxAnisotropy: r, getMaxPrecision: c, textureFormatReadable: a, textureTypeReadable: o, precision: l, logarithmicDepthBuffer: u, reversedDepthBuffer: d, maxTextures: f, maxVertexTextures: g, maxTextureSize: _, maxCubemapSize: m, maxAttributes: p, maxVertexUniforms: T, maxVaryings: v, maxFragmentUniforms: S, vertexTextures: C, maxSamples: R };
  }
  function e0(i) {
    let e = this, t = null, n = 0, s = false, r = false, a = new Fn(), o = new Oe(), c = { value: null, needsUpdate: false };
    this.uniform = c, this.numPlanes = 0, this.numIntersection = 0, this.init = function(u, d) {
      let f = u.length !== 0 || d || n !== 0 || s;
      return s = d, n = u.length, f;
    }, this.beginShadows = function() {
      r = true, h(null);
    }, this.endShadows = function() {
      r = false;
    }, this.setGlobalState = function(u, d) {
      t = h(u, d, 0);
    }, this.setState = function(u, d, f) {
      let g = u.clippingPlanes, _ = u.clipIntersection, m = u.clipShadows, p = i.get(u);
      if (!s || g === null || g.length === 0 || r && !m) r ? h(null) : l();
      else {
        let T = r ? 0 : n, v = T * 4, S = p.clippingState || null;
        c.value = S, S = h(g, d, v, f);
        for (let C = 0; C !== v; ++C) S[C] = t[C];
        p.clippingState = S, this.numIntersection = _ ? this.numPlanes : 0, this.numPlanes += T;
      }
    };
    function l() {
      c.value !== t && (c.value = t, c.needsUpdate = n > 0), e.numPlanes = n, e.numIntersection = 0;
    }
    function h(u, d, f, g) {
      let _ = u !== null ? u.length : 0, m = null;
      if (_ !== 0) {
        if (m = c.value, g !== true || m === null) {
          let p = f + _ * 4, T = d.matrixWorldInverse;
          o.getNormalMatrix(T), (m === null || m.length < p) && (m = new Float32Array(p));
          for (let v = 0, S = f; v !== _; ++v, S += 4) a.copy(u[v]).applyMatrix4(T, o), a.normal.toArray(m, S), m[S + 3] = a.constant;
        }
        c.value = m, c.needsUpdate = true;
      }
      return e.numPlanes = _, e.numIntersection = 0, m;
    }
  }
  function t0(i) {
    let e = /* @__PURE__ */ new WeakMap();
    function t(a, o) {
      return o === Ja ? a.mapping = Hi : o === Ka && (a.mapping = Gi), a;
    }
    function n(a) {
      if (a && a.isTexture) {
        let o = a.mapping;
        if (o === Ja || o === Ka) if (e.has(a)) {
          let c = e.get(a).texture;
          return t(c, a.mapping);
        } else {
          let c = a.image;
          if (c && c.height > 0) {
            let l = new Ra(c.height);
            return l.fromEquirectangularTexture(i, a), e.set(a, l), a.addEventListener("dispose", s), t(l.texture, a.mapping);
          } else return null;
        }
      }
      return a;
    }
    function s(a) {
      let o = a.target;
      o.removeEventListener("dispose", s);
      let c = e.get(o);
      c !== void 0 && (e.delete(o), c.dispose());
    }
    function r() {
      e = /* @__PURE__ */ new WeakMap();
    }
    return { get: n, dispose: r };
  }
  var Ps = 4, Eu = [0.125, 0.215, 0.35, 0.446, 0.526, 0.582], Yi = 20, mc = new Sr(), Au = new Ce(), gc = null, _c = 0, vc = 0, yc = false, $i = (1 + Math.sqrt(5)) / 2, Is = 1 / $i, Ru = [new F(-$i, Is, 0), new F($i, Is, 0), new F(-Is, 0, $i), new F(Is, 0, $i), new F(0, $i, -Is), new F(0, $i, Is), new F(-1, 1, -1), new F(1, 1, -1), new F(-1, 1, 1), new F(1, 1, 1)], n0 = new F(), ko = class {
    constructor(e) {
      this._renderer = e, this._pingPongRenderTarget = null, this._lodMax = 0, this._cubeSize = 0, this._lodPlanes = [], this._sizeLods = [], this._sigmas = [], this._blurMaterial = null, this._cubemapMaterial = null, this._equirectMaterial = null, this._compileMaterial(this._blurMaterial);
    }
    fromScene(e, t = 0, n = 0.1, s = 100, r = {}) {
      let { size: a = 256, position: o = n0 } = r;
      gc = this._renderer.getRenderTarget(), _c = this._renderer.getActiveCubeFace(), vc = this._renderer.getActiveMipmapLevel(), yc = this._renderer.xr.enabled, this._renderer.xr.enabled = false, this._setSize(a);
      let c = this._allocateTargets();
      return c.depthBuffer = true, this._sceneToCubeUV(e, n, s, c, o), t > 0 && this._blur(c, 0, 0, t), this._applyPMREM(c), this._cleanup(c), c;
    }
    fromEquirectangular(e, t = null) {
      return this._fromTexture(e, t);
    }
    fromCubemap(e, t = null) {
      return this._fromTexture(e, t);
    }
    compileCubemapShader() {
      this._cubemapMaterial === null && (this._cubemapMaterial = Pu(), this._compileMaterial(this._cubemapMaterial));
    }
    compileEquirectangularShader() {
      this._equirectMaterial === null && (this._equirectMaterial = Iu(), this._compileMaterial(this._equirectMaterial));
    }
    dispose() {
      this._dispose(), this._cubemapMaterial !== null && this._cubemapMaterial.dispose(), this._equirectMaterial !== null && this._equirectMaterial.dispose();
    }
    _setSize(e) {
      this._lodMax = Math.floor(Math.log2(e)), this._cubeSize = Math.pow(2, this._lodMax);
    }
    _dispose() {
      this._blurMaterial !== null && this._blurMaterial.dispose(), this._pingPongRenderTarget !== null && this._pingPongRenderTarget.dispose();
      for (let e = 0; e < this._lodPlanes.length; e++) this._lodPlanes[e].dispose();
    }
    _cleanup(e) {
      this._renderer.setRenderTarget(gc, _c, vc), this._renderer.xr.enabled = yc, e.scissorTest = false, Oo(e, 0, 0, e.width, e.height);
    }
    _fromTexture(e, t) {
      e.mapping === Hi || e.mapping === Gi ? this._setSize(e.image.length === 0 ? 16 : e.image[0].width || e.image[0].image.width) : this._setSize(e.image.width / 4), gc = this._renderer.getRenderTarget(), _c = this._renderer.getActiveCubeFace(), vc = this._renderer.getActiveMipmapLevel(), yc = this._renderer.xr.enabled, this._renderer.xr.enabled = false;
      let n = t || this._allocateTargets();
      return this._textureToCubeUV(e, n), this._applyPMREM(n), this._cleanup(n), n;
    }
    _allocateTargets() {
      let e = 3 * Math.max(this._cubeSize, 112), t = 4 * this._cubeSize, n = { magFilter: Sn, minFilter: Sn, generateMipmaps: false, type: As, format: gn, colorSpace: Bi, depthBuffer: false }, s = Cu(e, t, n);
      if (this._pingPongRenderTarget === null || this._pingPongRenderTarget.width !== e || this._pingPongRenderTarget.height !== t) {
        this._pingPongRenderTarget !== null && this._dispose(), this._pingPongRenderTarget = Cu(e, t, n);
        let { _lodMax: r } = this;
        ({ sizeLods: this._sizeLods, lodPlanes: this._lodPlanes, sigmas: this._sigmas } = i0(r)), this._blurMaterial = s0(r, e, t);
      }
      return s;
    }
    _compileMaterial(e) {
      let t = new yt(this._lodPlanes[0], e);
      this._renderer.compile(t, mc);
    }
    _sceneToCubeUV(e, t, n, s, r) {
      let c = new Nt(90, 1, t, n), l = [1, -1, 1, 1, 1, 1], h = [1, 1, 1, -1, -1, -1], u = this._renderer, d = u.autoClear, f = u.toneMapping;
      u.getClearColor(Au), u.toneMapping = si, u.autoClear = false, u.state.buffers.depth.getReversed() && (u.setRenderTarget(s), u.clearDepth(), u.setRenderTarget(null));
      let _ = new ni({ name: "PMREM.Background", side: Ht, depthWrite: false, depthTest: false }), m = new yt(new ys(), _), p = false, T = e.background;
      T ? T.isColor && (_.color.copy(T), e.background = null, p = true) : (_.color.copy(Au), p = true);
      for (let v = 0; v < 6; v++) {
        let S = v % 3;
        S === 0 ? (c.up.set(0, l[v], 0), c.position.set(r.x, r.y, r.z), c.lookAt(r.x + h[v], r.y, r.z)) : S === 1 ? (c.up.set(0, 0, l[v]), c.position.set(r.x, r.y, r.z), c.lookAt(r.x, r.y + h[v], r.z)) : (c.up.set(0, l[v], 0), c.position.set(r.x, r.y, r.z), c.lookAt(r.x, r.y, r.z + h[v]));
        let C = this._cubeSize;
        Oo(s, S * C, v > 2 ? C : 0, C, C), u.setRenderTarget(s), p && u.render(m, c), u.render(e, c);
      }
      m.geometry.dispose(), m.material.dispose(), u.toneMapping = f, u.autoClear = d, e.background = T;
    }
    _textureToCubeUV(e, t) {
      let n = this._renderer, s = e.mapping === Hi || e.mapping === Gi;
      s ? (this._cubemapMaterial === null && (this._cubemapMaterial = Pu()), this._cubemapMaterial.uniforms.flipEnvMap.value = e.isRenderTargetTexture === false ? -1 : 1) : this._equirectMaterial === null && (this._equirectMaterial = Iu());
      let r = s ? this._cubemapMaterial : this._equirectMaterial, a = new yt(this._lodPlanes[0], r), o = r.uniforms;
      o.envMap.value = e;
      let c = this._cubeSize;
      Oo(t, 0, 0, 3 * c, 2 * c), n.setRenderTarget(t), n.render(a, mc);
    }
    _applyPMREM(e) {
      let t = this._renderer, n = t.autoClear;
      t.autoClear = false;
      let s = this._lodPlanes.length;
      for (let r = 1; r < s; r++) {
        let a = Math.sqrt(this._sigmas[r] * this._sigmas[r] - this._sigmas[r - 1] * this._sigmas[r - 1]), o = Ru[(s - r - 1) % Ru.length];
        this._blur(e, r - 1, r, a, o);
      }
      t.autoClear = n;
    }
    _blur(e, t, n, s, r) {
      let a = this._pingPongRenderTarget;
      this._halfBlur(e, a, t, n, s, "latitudinal", r), this._halfBlur(a, e, n, n, s, "longitudinal", r);
    }
    _halfBlur(e, t, n, s, r, a, o) {
      let c = this._renderer, l = this._blurMaterial;
      a !== "latitudinal" && a !== "longitudinal" && console.error("blur direction must be either latitudinal or longitudinal!");
      let h = 3, u = new yt(this._lodPlanes[s], l), d = l.uniforms, f = this._sizeLods[n] - 1, g = isFinite(r) ? Math.PI / (2 * f) : 2 * Math.PI / (2 * Yi - 1), _ = r / g, m = isFinite(r) ? 1 + Math.floor(h * _) : Yi;
      m > Yi && console.warn(`sigmaRadians, ${r}, is too large and will clip, as it requested ${m} samples when the maximum is set to ${Yi}`);
      let p = [], T = 0;
      for (let w = 0; w < Yi; ++w) {
        let E = w / _, x = Math.exp(-E * E / 2);
        p.push(x), w === 0 ? T += x : w < m && (T += 2 * x);
      }
      for (let w = 0; w < p.length; w++) p[w] = p[w] / T;
      d.envMap.value = e.texture, d.samples.value = m, d.weights.value = p, d.latitudinal.value = a === "latitudinal", o && (d.poleAxis.value = o);
      let { _lodMax: v } = this;
      d.dTheta.value = g, d.mipInt.value = v - n;
      let S = this._sizeLods[s], C = 3 * S * (s > v - Ps ? s - v + Ps : 0), R = 4 * (this._cubeSize - S);
      Oo(t, C, R, 3 * S, 2 * S), c.setRenderTarget(t), c.render(u, mc);
    }
  };
  function i0(i) {
    let e = [], t = [], n = [], s = i, r = i - Ps + 1 + Eu.length;
    for (let a = 0; a < r; a++) {
      let o = Math.pow(2, s);
      t.push(o);
      let c = 1 / o;
      a > i - Ps ? c = Eu[a - i + Ps - 1] : a === 0 && (c = 0), n.push(c);
      let l = 1 / (o - 2), h = -l, u = 1 + l, d = [h, h, u, h, u, u, h, h, u, u, h, u], f = 6, g = 6, _ = 3, m = 2, p = 1, T = new Float32Array(_ * g * f), v = new Float32Array(m * g * f), S = new Float32Array(p * g * f);
      for (let R = 0; R < f; R++) {
        let w = R % 3 * 2 / 3 - 1, E = R > 2 ? 0 : -1, x = [w, E, 0, w + 2 / 3, E, 0, w + 2 / 3, E + 1, 0, w, E, 0, w + 2 / 3, E + 1, 0, w, E + 1, 0];
        T.set(x, _ * g * R), v.set(d, m * g * R);
        let M = [R, R, R, R, R, R];
        S.set(M, p * g * R);
      }
      let C = new Jt();
      C.setAttribute("position", new Yt(T, _)), C.setAttribute("uv", new Yt(v, m)), C.setAttribute("faceIndex", new Yt(S, p)), e.push(C), s > Ps && s--;
    }
    return { lodPlanes: e, sizeLods: t, sigmas: n };
  }
  function Cu(i, e, t) {
    let n = new On(i, e, t);
    return n.texture.mapping = Er, n.texture.name = "PMREM.cubeUv", n.scissorTest = true, n;
  }
  function Oo(i, e, t, n, s) {
    i.viewport.set(e, t, n, s), i.scissor.set(e, t, n, s);
  }
  function s0(i, e, t) {
    let n = new Float32Array(Yi), s = new F(0, 1, 0);
    return new Tn({ name: "SphericalGaussianBlur", defines: { n: Yi, CUBEUV_TEXEL_WIDTH: 1 / e, CUBEUV_TEXEL_HEIGHT: 1 / t, CUBEUV_MAX_MIP: `${i}.0` }, uniforms: { envMap: { value: null }, samples: { value: 1 }, weights: { value: n }, latitudinal: { value: false }, dTheta: { value: 0 }, mipInt: { value: 0 }, poleAxis: { value: s } }, vertexShader: Cc(), fragmentShader: `

			precision mediump float;
			precision mediump int;

			varying vec3 vOutputDirection;

			uniform sampler2D envMap;
			uniform int samples;
			uniform float weights[ n ];
			uniform bool latitudinal;
			uniform float dTheta;
			uniform float mipInt;
			uniform vec3 poleAxis;

			#define ENVMAP_TYPE_CUBE_UV
			#include <cube_uv_reflection_fragment>

			vec3 getSample( float theta, vec3 axis ) {

				float cosTheta = cos( theta );
				// Rodrigues' axis-angle rotation
				vec3 sampleDirection = vOutputDirection * cosTheta
					+ cross( axis, vOutputDirection ) * sin( theta )
					+ axis * dot( axis, vOutputDirection ) * ( 1.0 - cosTheta );

				return bilinearCubeUV( envMap, sampleDirection, mipInt );

			}

			void main() {

				vec3 axis = latitudinal ? poleAxis : cross( poleAxis, vOutputDirection );

				if ( all( equal( axis, vec3( 0.0 ) ) ) ) {

					axis = vec3( vOutputDirection.z, 0.0, - vOutputDirection.x );

				}

				axis = normalize( axis );

				gl_FragColor = vec4( 0.0, 0.0, 0.0, 1.0 );
				gl_FragColor.rgb += weights[ 0 ] * getSample( 0.0, axis );

				for ( int i = 1; i < n; i++ ) {

					if ( i >= samples ) {

						break;

					}

					float theta = dTheta * float( i );
					gl_FragColor.rgb += weights[ i ] * getSample( -1.0 * theta, axis );
					gl_FragColor.rgb += weights[ i ] * getSample( theta, axis );

				}

			}
		`, blending: ii, depthTest: false, depthWrite: false });
  }
  function Iu() {
    return new Tn({ name: "EquirectangularToCubeUV", uniforms: { envMap: { value: null } }, vertexShader: Cc(), fragmentShader: `

			precision mediump float;
			precision mediump int;

			varying vec3 vOutputDirection;

			uniform sampler2D envMap;

			#include <common>

			void main() {

				vec3 outputDirection = normalize( vOutputDirection );
				vec2 uv = equirectUv( outputDirection );

				gl_FragColor = vec4( texture2D ( envMap, uv ).rgb, 1.0 );

			}
		`, blending: ii, depthTest: false, depthWrite: false });
  }
  function Pu() {
    return new Tn({ name: "CubemapToCubeUV", uniforms: { envMap: { value: null }, flipEnvMap: { value: -1 } }, vertexShader: Cc(), fragmentShader: `

			precision mediump float;
			precision mediump int;

			uniform float flipEnvMap;

			varying vec3 vOutputDirection;

			uniform samplerCube envMap;

			void main() {

				gl_FragColor = textureCube( envMap, vec3( flipEnvMap * vOutputDirection.x, vOutputDirection.yz ) );

			}
		`, blending: ii, depthTest: false, depthWrite: false });
  }
  function Cc() {
    return `

		precision mediump float;
		precision mediump int;

		attribute float faceIndex;

		varying vec3 vOutputDirection;

		// RH coordinate system; PMREM face-indexing convention
		vec3 getDirection( vec2 uv, float face ) {

			uv = 2.0 * uv - 1.0;

			vec3 direction = vec3( uv, 1.0 );

			if ( face == 0.0 ) {

				direction = direction.zyx; // ( 1, v, u ) pos x

			} else if ( face == 1.0 ) {

				direction = direction.xzy;
				direction.xz *= -1.0; // ( -u, 1, -v ) pos y

			} else if ( face == 2.0 ) {

				direction.x *= -1.0; // ( -u, v, 1 ) pos z

			} else if ( face == 3.0 ) {

				direction = direction.zyx;
				direction.xz *= -1.0; // ( -1, v, -u ) neg x

			} else if ( face == 4.0 ) {

				direction = direction.xzy;
				direction.xy *= -1.0; // ( -u, -1, v ) neg y

			} else if ( face == 5.0 ) {

				direction.z *= -1.0; // ( u, v, -1 ) neg z

			}

			return direction;

		}

		void main() {

			vOutputDirection = getDirection( uv, faceIndex );
			gl_Position = vec4( position, 1.0 );

		}
	`;
  }
  function r0(i) {
    let e = /* @__PURE__ */ new WeakMap(), t = null;
    function n(o) {
      if (o && o.isTexture) {
        let c = o.mapping, l = c === Ja || c === Ka, h = c === Hi || c === Gi;
        if (l || h) {
          let u = e.get(o), d = u !== void 0 ? u.texture.pmremVersion : 0;
          if (o.isRenderTargetTexture && o.pmremVersion !== d) return t === null && (t = new ko(i)), u = l ? t.fromEquirectangular(o, u) : t.fromCubemap(o, u), u.texture.pmremVersion = o.pmremVersion, e.set(o, u), u.texture;
          if (u !== void 0) return u.texture;
          {
            let f = o.image;
            return l && f && f.height > 0 || h && f && s(f) ? (t === null && (t = new ko(i)), u = l ? t.fromEquirectangular(o) : t.fromCubemap(o), u.texture.pmremVersion = o.pmremVersion, e.set(o, u), o.addEventListener("dispose", r), u.texture) : null;
          }
        }
      }
      return o;
    }
    function s(o) {
      let c = 0, l = 6;
      for (let h = 0; h < l; h++) o[h] !== void 0 && c++;
      return c === l;
    }
    function r(o) {
      let c = o.target;
      c.removeEventListener("dispose", r);
      let l = e.get(c);
      l !== void 0 && (e.delete(c), l.dispose());
    }
    function a() {
      e = /* @__PURE__ */ new WeakMap(), t !== null && (t.dispose(), t = null);
    }
    return { get: n, dispose: a };
  }
  function a0(i) {
    let e = {};
    function t(n) {
      if (e[n] !== void 0) return e[n];
      let s;
      switch (n) {
        case "WEBGL_depth_texture":
          s = i.getExtension("WEBGL_depth_texture") || i.getExtension("MOZ_WEBGL_depth_texture") || i.getExtension("WEBKIT_WEBGL_depth_texture");
          break;
        case "EXT_texture_filter_anisotropic":
          s = i.getExtension("EXT_texture_filter_anisotropic") || i.getExtension("MOZ_EXT_texture_filter_anisotropic") || i.getExtension("WEBKIT_EXT_texture_filter_anisotropic");
          break;
        case "WEBGL_compressed_texture_s3tc":
          s = i.getExtension("WEBGL_compressed_texture_s3tc") || i.getExtension("MOZ_WEBGL_compressed_texture_s3tc") || i.getExtension("WEBKIT_WEBGL_compressed_texture_s3tc");
          break;
        case "WEBGL_compressed_texture_pvrtc":
          s = i.getExtension("WEBGL_compressed_texture_pvrtc") || i.getExtension("WEBKIT_WEBGL_compressed_texture_pvrtc");
          break;
        default:
          s = i.getExtension(n);
      }
      return e[n] = s, s;
    }
    return { has: function(n) {
      return t(n) !== null;
    }, init: function() {
      t("EXT_color_buffer_float"), t("WEBGL_clip_cull_distance"), t("OES_texture_float_linear"), t("EXT_color_buffer_half_float"), t("WEBGL_multisampled_render_to_texture"), t("WEBGL_render_shared_exponent");
    }, get: function(n) {
      let s = t(n);
      return s === null && _s("THREE.WebGLRenderer: " + n + " extension not supported."), s;
    } };
  }
  function o0(i, e, t, n) {
    let s = {}, r = /* @__PURE__ */ new WeakMap();
    function a(u) {
      let d = u.target;
      d.index !== null && e.remove(d.index);
      for (let g in d.attributes) e.remove(d.attributes[g]);
      d.removeEventListener("dispose", a), delete s[d.id];
      let f = r.get(d);
      f && (e.remove(f), r.delete(d)), n.releaseStatesOfGeometry(d), d.isInstancedBufferGeometry === true && delete d._maxInstanceCount, t.memory.geometries--;
    }
    function o(u, d) {
      return s[d.id] === true || (d.addEventListener("dispose", a), s[d.id] = true, t.memory.geometries++), d;
    }
    function c(u) {
      let d = u.attributes;
      for (let f in d) e.update(d[f], i.ARRAY_BUFFER);
    }
    function l(u) {
      let d = [], f = u.index, g = u.attributes.position, _ = 0;
      if (f !== null) {
        let T = f.array;
        _ = f.version;
        for (let v = 0, S = T.length; v < S; v += 3) {
          let C = T[v + 0], R = T[v + 1], w = T[v + 2];
          d.push(C, R, R, w, w, C);
        }
      } else if (g !== void 0) {
        let T = g.array;
        _ = g.version;
        for (let v = 0, S = T.length / 3 - 1; v < S; v += 3) {
          let C = v + 0, R = v + 1, w = v + 2;
          d.push(C, R, R, w, w, C);
        }
      } else return;
      let m = new (cc(d) ? lr : or)(d, 1);
      m.version = _;
      let p = r.get(u);
      p && e.remove(p), r.set(u, m);
    }
    function h(u) {
      let d = r.get(u);
      if (d) {
        let f = u.index;
        f !== null && d.version < f.version && l(u);
      } else l(u);
      return r.get(u);
    }
    return { get: o, update: c, getWireframeAttribute: h };
  }
  function l0(i, e, t) {
    let n;
    function s(d) {
      n = d;
    }
    let r, a;
    function o(d) {
      r = d.type, a = d.bytesPerElement;
    }
    function c(d, f) {
      i.drawElements(n, f, r, d * a), t.update(f, n, 1);
    }
    function l(d, f, g) {
      g !== 0 && (i.drawElementsInstanced(n, f, r, d * a, g), t.update(f, n, g));
    }
    function h(d, f, g) {
      if (g === 0) return;
      e.get("WEBGL_multi_draw").multiDrawElementsWEBGL(n, f, 0, r, d, 0, g);
      let m = 0;
      for (let p = 0; p < g; p++) m += f[p];
      t.update(m, n, 1);
    }
    function u(d, f, g, _) {
      if (g === 0) return;
      let m = e.get("WEBGL_multi_draw");
      if (m === null) for (let p = 0; p < d.length; p++) l(d[p] / a, f[p], _[p]);
      else {
        m.multiDrawElementsInstancedWEBGL(n, f, 0, r, d, 0, _, 0, g);
        let p = 0;
        for (let T = 0; T < g; T++) p += f[T] * _[T];
        t.update(p, n, 1);
      }
    }
    this.setMode = s, this.setIndex = o, this.render = c, this.renderInstances = l, this.renderMultiDraw = h, this.renderMultiDrawInstances = u;
  }
  function c0(i) {
    let e = { geometries: 0, textures: 0 }, t = { frame: 0, calls: 0, triangles: 0, points: 0, lines: 0 };
    function n(r, a, o) {
      switch (t.calls++, a) {
        case i.TRIANGLES:
          t.triangles += o * (r / 3);
          break;
        case i.LINES:
          t.lines += o * (r / 2);
          break;
        case i.LINE_STRIP:
          t.lines += o * (r - 1);
          break;
        case i.LINE_LOOP:
          t.lines += o * r;
          break;
        case i.POINTS:
          t.points += o * r;
          break;
        default:
          console.error("THREE.WebGLInfo: Unknown draw mode:", a);
          break;
      }
    }
    function s() {
      t.calls = 0, t.triangles = 0, t.points = 0, t.lines = 0;
    }
    return { memory: e, render: t, programs: null, autoReset: true, reset: s, update: n };
  }
  function h0(i, e, t) {
    let n = /* @__PURE__ */ new WeakMap(), s = new _t();
    function r(a, o, c) {
      let l = a.morphTargetInfluences, h = o.morphAttributes.position || o.morphAttributes.normal || o.morphAttributes.color, u = h !== void 0 ? h.length : 0, d = n.get(o);
      if (d === void 0 || d.count !== u) {
        let x = function() {
          w.dispose(), n.delete(o), o.removeEventListener("dispose", x);
        };
        d !== void 0 && d.texture.dispose();
        let f = o.morphAttributes.position !== void 0, g = o.morphAttributes.normal !== void 0, _ = o.morphAttributes.color !== void 0, m = o.morphAttributes.position || [], p = o.morphAttributes.normal || [], T = o.morphAttributes.color || [], v = 0;
        f === true && (v = 1), g === true && (v = 2), _ === true && (v = 3);
        let S = o.attributes.position.count * v, C = 1;
        S > e.maxTextureSize && (C = Math.ceil(S / e.maxTextureSize), S = e.maxTextureSize);
        let R = new Float32Array(S * C * 4 * u), w = new sr(R, S, C, u);
        w.type = An, w.needsUpdate = true;
        let E = v * 4;
        for (let M = 0; M < u; M++) {
          let P = m[M], N = p[M], O = T[M], V = S * C * 4 * M;
          for (let X = 0; X < P.count; X++) {
            let G = X * E;
            f === true && (s.fromBufferAttribute(P, X), R[V + G + 0] = s.x, R[V + G + 1] = s.y, R[V + G + 2] = s.z, R[V + G + 3] = 0), g === true && (s.fromBufferAttribute(N, X), R[V + G + 4] = s.x, R[V + G + 5] = s.y, R[V + G + 6] = s.z, R[V + G + 7] = 0), _ === true && (s.fromBufferAttribute(O, X), R[V + G + 8] = s.x, R[V + G + 9] = s.y, R[V + G + 10] = s.z, R[V + G + 11] = O.itemSize === 4 ? s.
            w : 1);
          }
        }
        d = { count: u, texture: w, size: new He(S, C) }, n.set(o, d), o.addEventListener("dispose", x);
      }
      if (a.isInstancedMesh === true && a.morphTexture !== null) c.getUniforms().setValue(i, "morphTexture", a.morphTexture, t);
      else {
        let f = 0;
        for (let _ = 0; _ < l.length; _++) f += l[_];
        let g = o.morphTargetsRelative ? 1 : 1 - f;
        c.getUniforms().setValue(i, "morphTargetBaseInfluence", g), c.getUniforms().setValue(i, "morphTargetInfluences", l);
      }
      c.getUniforms().setValue(i, "morphTargetsTexture", d.texture, t), c.getUniforms().setValue(i, "morphTargetsTextureSize", d.size);
    }
    return { update: r };
  }
  function u0(i, e, t, n) {
    let s = /* @__PURE__ */ new WeakMap();
    function r(c) {
      let l = n.render.frame, h = c.geometry, u = e.get(c, h);
      if (s.get(u) !== l && (e.update(u), s.set(u, l)), c.isInstancedMesh && (c.hasEventListener("dispose", o) === false && c.addEventListener("dispose", o), s.get(c) !== l && (t.update(c.instanceMatrix, i.ARRAY_BUFFER), c.instanceColor !== null && t.update(c.instanceColor, i.ARRAY_BUFFER), s.set(c, l))), c.isSkinnedMesh) {
        let d = c.skeleton;
        s.get(d) !== l && (d.update(), s.set(d, l));
      }
      return u;
    }
    function a() {
      s = /* @__PURE__ */ new WeakMap();
    }
    function o(c) {
      let l = c.target;
      l.removeEventListener("dispose", o), t.remove(l.instanceMatrix), l.instanceColor !== null && t.remove(l.instanceColor);
    }
    return { update: r, dispose: a };
  }
  var Ju = new Vt(), Lu = new mr(1, 1), Ku = new sr(), ju = new Ea(), Qu = new hr(), Du = [], Uu = [], Nu = new Float32Array(16), Fu = new Float32Array(9), Ou = new Float32Array(4);
  function Ds(i, e, t) {
    let n = i[0];
    if (n <= 0 || n > 0) return i;
    let s = e * t, r = Du[s];
    if (r === void 0 && (r = new Float32Array(s), Du[s] = r), e !== 0) {
      n.toArray(r, 0);
      for (let a = 1, o = 0; a !== e; ++a) o += t, i[a].toArray(r, o);
    }
    return r;
  }
  function wt(i, e) {
    if (i.length !== e.length) return false;
    for (let t = 0, n = i.length; t < n; t++) if (i[t] !== e[t]) return false;
    return true;
  }
  function Tt(i, e) {
    for (let t = 0, n = e.length; t < n; t++) i[t] = e[t];
  }
  function Vo(i, e) {
    let t = Uu[e];
    t === void 0 && (t = new Int32Array(e), Uu[e] = t);
    for (let n = 0; n !== e; ++n) t[n] = i.allocateTextureUnit();
    return t;
  }
  function d0(i, e) {
    let t = this.cache;
    t[0] !== e && (i.uniform1f(this.addr, e), t[0] = e);
  }
  function f0(i, e) {
    let t = this.cache;
    if (e.x !== void 0) (t[0] !== e.x || t[1] !== e.y) && (i.uniform2f(this.addr, e.x, e.y), t[0] = e.x, t[1] = e.y);
    else {
      if (wt(t, e)) return;
      i.uniform2fv(this.addr, e), Tt(t, e);
    }
  }
  function p0(i, e) {
    let t = this.cache;
    if (e.x !== void 0) (t[0] !== e.x || t[1] !== e.y || t[2] !== e.z) && (i.uniform3f(this.addr, e.x, e.y, e.z), t[0] = e.x, t[1] = e.y, t[2] = e.z);
    else if (e.r !== void 0) (t[0] !== e.r || t[1] !== e.g || t[2] !== e.b) && (i.uniform3f(this.addr, e.r, e.g, e.b), t[0] = e.r, t[1] = e.g, t[2] = e.b);
    else {
      if (wt(t, e)) return;
      i.uniform3fv(this.addr, e), Tt(t, e);
    }
  }
  function m0(i, e) {
    let t = this.cache;
    if (e.x !== void 0) (t[0] !== e.x || t[1] !== e.y || t[2] !== e.z || t[3] !== e.w) && (i.uniform4f(this.addr, e.x, e.y, e.z, e.w), t[0] = e.x, t[1] = e.y, t[2] = e.z, t[3] = e.w);
    else {
      if (wt(t, e)) return;
      i.uniform4fv(this.addr, e), Tt(t, e);
    }
  }
  function g0(i, e) {
    let t = this.cache, n = e.elements;
    if (n === void 0) {
      if (wt(t, e)) return;
      i.uniformMatrix2fv(this.addr, false, e), Tt(t, e);
    } else {
      if (wt(t, n)) return;
      Ou.set(n), i.uniformMatrix2fv(this.addr, false, Ou), Tt(t, n);
    }
  }
  function _0(i, e) {
    let t = this.cache, n = e.elements;
    if (n === void 0) {
      if (wt(t, e)) return;
      i.uniformMatrix3fv(this.addr, false, e), Tt(t, e);
    } else {
      if (wt(t, n)) return;
      Fu.set(n), i.uniformMatrix3fv(this.addr, false, Fu), Tt(t, n);
    }
  }
  function v0(i, e) {
    let t = this.cache, n = e.elements;
    if (n === void 0) {
      if (wt(t, e)) return;
      i.uniformMatrix4fv(this.addr, false, e), Tt(t, e);
    } else {
      if (wt(t, n)) return;
      Nu.set(n), i.uniformMatrix4fv(this.addr, false, Nu), Tt(t, n);
    }
  }
  function y0(i, e) {
    let t = this.cache;
    t[0] !== e && (i.uniform1i(this.addr, e), t[0] = e);
  }
  function x0(i, e) {
    let t = this.cache;
    if (e.x !== void 0) (t[0] !== e.x || t[1] !== e.y) && (i.uniform2i(this.addr, e.x, e.y), t[0] = e.x, t[1] = e.y);
    else {
      if (wt(t, e)) return;
      i.uniform2iv(this.addr, e), Tt(t, e);
    }
  }
  function b0(i, e) {
    let t = this.cache;
    if (e.x !== void 0) (t[0] !== e.x || t[1] !== e.y || t[2] !== e.z) && (i.uniform3i(this.addr, e.x, e.y, e.z), t[0] = e.x, t[1] = e.y, t[2] = e.z);
    else {
      if (wt(t, e)) return;
      i.uniform3iv(this.addr, e), Tt(t, e);
    }
  }
  function M0(i, e) {
    let t = this.cache;
    if (e.x !== void 0) (t[0] !== e.x || t[1] !== e.y || t[2] !== e.z || t[3] !== e.w) && (i.uniform4i(this.addr, e.x, e.y, e.z, e.w), t[0] = e.x, t[1] = e.y, t[2] = e.z, t[3] = e.w);
    else {
      if (wt(t, e)) return;
      i.uniform4iv(this.addr, e), Tt(t, e);
    }
  }
  function S0(i, e) {
    let t = this.cache;
    t[0] !== e && (i.uniform1ui(this.addr, e), t[0] = e);
  }
  function w0(i, e) {
    let t = this.cache;
    if (e.x !== void 0) (t[0] !== e.x || t[1] !== e.y) && (i.uniform2ui(this.addr, e.x, e.y), t[0] = e.x, t[1] = e.y);
    else {
      if (wt(t, e)) return;
      i.uniform2uiv(this.addr, e), Tt(t, e);
    }
  }
  function T0(i, e) {
    let t = this.cache;
    if (e.x !== void 0) (t[0] !== e.x || t[1] !== e.y || t[2] !== e.z) && (i.uniform3ui(this.addr, e.x, e.y, e.z), t[0] = e.x, t[1] = e.y, t[2] = e.z);
    else {
      if (wt(t, e)) return;
      i.uniform3uiv(this.addr, e), Tt(t, e);
    }
  }
  function E0(i, e) {
    let t = this.cache;
    if (e.x !== void 0) (t[0] !== e.x || t[1] !== e.y || t[2] !== e.z || t[3] !== e.w) && (i.uniform4ui(this.addr, e.x, e.y, e.z, e.w), t[0] = e.x, t[1] = e.y, t[2] = e.z, t[3] = e.w);
    else {
      if (wt(t, e)) return;
      i.uniform4uiv(this.addr, e), Tt(t, e);
    }
  }
  function A0(i, e, t) {
    let n = this.cache, s = t.allocateTextureUnit();
    n[0] !== s && (i.uniform1i(this.addr, s), n[0] = s);
    let r;
    this.type === i.SAMPLER_2D_SHADOW ? (Lu.compareFunction = oc, r = Lu) : r = Ju, t.setTexture2D(e || r, s);
  }
  function R0(i, e, t) {
    let n = this.cache, s = t.allocateTextureUnit();
    n[0] !== s && (i.uniform1i(this.addr, s), n[0] = s), t.setTexture3D(e || ju, s);
  }
  function C0(i, e, t) {
    let n = this.cache, s = t.allocateTextureUnit();
    n[0] !== s && (i.uniform1i(this.addr, s), n[0] = s), t.setTextureCube(e || Qu, s);
  }
  function I0(i, e, t) {
    let n = this.cache, s = t.allocateTextureUnit();
    n[0] !== s && (i.uniform1i(this.addr, s), n[0] = s), t.setTexture2DArray(e || Ku, s);
  }
  function P0(i) {
    switch (i) {
      case 5126:
        return d0;
      case 35664:
        return f0;
      case 35665:
        return p0;
      case 35666:
        return m0;
      case 35674:
        return g0;
      case 35675:
        return _0;
      case 35676:
        return v0;
      case 5124:
      case 35670:
        return y0;
      case 35667:
      case 35671:
        return x0;
      case 35668:
      case 35672:
        return b0;
      case 35669:
      case 35673:
        return M0;
      case 5125:
        return S0;
      case 36294:
        return w0;
      case 36295:
        return T0;
      case 36296:
        return E0;
      case 35678:
      case 36198:
      case 36298:
      case 36306:
      case 35682:
        return A0;
      case 35679:
      case 36299:
      case 36307:
        return R0;
      case 35680:
      case 36300:
      case 36308:
      case 36293:
        return C0;
      case 36289:
      case 36303:
      case 36311:
      case 36292:
        return I0;
    }
  }
  function L0(i, e) {
    i.uniform1fv(this.addr, e);
  }
  function D0(i, e) {
    let t = Ds(e, this.size, 2);
    i.uniform2fv(this.addr, t);
  }
  function U0(i, e) {
    let t = Ds(e, this.size, 3);
    i.uniform3fv(this.addr, t);
  }
  function N0(i, e) {
    let t = Ds(e, this.size, 4);
    i.uniform4fv(this.addr, t);
  }
  function F0(i, e) {
    let t = Ds(e, this.size, 4);
    i.uniformMatrix2fv(this.addr, false, t);
  }
  function O0(i, e) {
    let t = Ds(e, this.size, 9);
    i.uniformMatrix3fv(this.addr, false, t);
  }
  function B0(i, e) {
    let t = Ds(e, this.size, 16);
    i.uniformMatrix4fv(this.addr, false, t);
  }
  function k0(i, e) {
    i.uniform1iv(this.addr, e);
  }
  function z0(i, e) {
    i.uniform2iv(this.addr, e);
  }
  function V0(i, e) {
    i.uniform3iv(this.addr, e);
  }
  function H0(i, e) {
    i.uniform4iv(this.addr, e);
  }
  function G0(i, e) {
    i.uniform1uiv(this.addr, e);
  }
  function W0(i, e) {
    i.uniform2uiv(this.addr, e);
  }
  function X0(i, e) {
    i.uniform3uiv(this.addr, e);
  }
  function q0(i, e) {
    i.uniform4uiv(this.addr, e);
  }
  function $0(i, e, t) {
    let n = this.cache, s = e.length, r = Vo(t, s);
    wt(n, r) || (i.uniform1iv(this.addr, r), Tt(n, r));
    for (let a = 0; a !== s; ++a) t.setTexture2D(e[a] || Ju, r[a]);
  }
  function Y0(i, e, t) {
    let n = this.cache, s = e.length, r = Vo(t, s);
    wt(n, r) || (i.uniform1iv(this.addr, r), Tt(n, r));
    for (let a = 0; a !== s; ++a) t.setTexture3D(e[a] || ju, r[a]);
  }
  function Z0(i, e, t) {
    let n = this.cache, s = e.length, r = Vo(t, s);
    wt(n, r) || (i.uniform1iv(this.addr, r), Tt(n, r));
    for (let a = 0; a !== s; ++a) t.setTextureCube(e[a] || Qu, r[a]);
  }
  function J0(i, e, t) {
    let n = this.cache, s = e.length, r = Vo(t, s);
    wt(n, r) || (i.uniform1iv(this.addr, r), Tt(n, r));
    for (let a = 0; a !== s; ++a) t.setTexture2DArray(e[a] || Ku, r[a]);
  }
  function K0(i) {
    switch (i) {
      case 5126:
        return L0;
      case 35664:
        return D0;
      case 35665:
        return U0;
      case 35666:
        return N0;
      case 35674:
        return F0;
      case 35675:
        return O0;
      case 35676:
        return B0;
      case 5124:
      case 35670:
        return k0;
      case 35667:
      case 35671:
        return z0;
      case 35668:
      case 35672:
        return V0;
      case 35669:
      case 35673:
        return H0;
      case 5125:
        return G0;
      case 36294:
        return W0;
      case 36295:
        return X0;
      case 36296:
        return q0;
      case 35678:
      case 36198:
      case 36298:
      case 36306:
      case 35682:
        return $0;
      case 35679:
      case 36299:
      case 36307:
        return Y0;
      case 35680:
      case 36300:
      case 36308:
      case 36293:
        return Z0;
      case 36289:
      case 36303:
      case 36311:
      case 36292:
        return J0;
    }
  }
  var bc = class {
    constructor(e, t, n) {
      this.id = e, this.addr = n, this.cache = [], this.type = t.type, this.setValue = P0(t.type);
    }
  }, Mc = class {
    constructor(e, t, n) {
      this.id = e, this.addr = n, this.cache = [], this.type = t.type, this.size = t.size, this.setValue = K0(t.type);
    }
  }, Sc = class {
    constructor(e) {
      this.id = e, this.seq = [], this.map = {};
    }
    setValue(e, t, n) {
      let s = this.seq;
      for (let r = 0, a = s.length; r !== a; ++r) {
        let o = s[r];
        o.setValue(e, t[o.id], n);
      }
    }
  }, xc = /(\w+)(\])?(\[|\.)?/g;
  function Bu(i, e) {
    i.seq.push(e), i.map[e.id] = e;
  }
  function j0(i, e, t) {
    let n = i.name, s = n.length;
    for (xc.lastIndex = 0; ; ) {
      let r = xc.exec(n), a = xc.lastIndex, o = r[1], c = r[2] === "]", l = r[3];
      if (c && (o = o | 0), l === void 0 || l === "[" && a + 2 === s) {
        Bu(t, l === void 0 ? new bc(o, i, e) : new Mc(o, i, e));
        break;
      } else {
        let u = t.map[o];
        u === void 0 && (u = new Sc(o), Bu(t, u)), t = u;
      }
    }
  }
  var Ls = class {
    constructor(e, t) {
      this.seq = [], this.map = {};
      let n = e.getProgramParameter(t, e.ACTIVE_UNIFORMS);
      for (let s = 0; s < n; ++s) {
        let r = e.getActiveUniform(t, s), a = e.getUniformLocation(t, r.name);
        j0(r, a, this);
      }
    }
    setValue(e, t, n, s) {
      let r = this.map[t];
      r !== void 0 && r.setValue(e, n, s);
    }
    setOptional(e, t, n) {
      let s = t[n];
      s !== void 0 && this.setValue(e, n, s);
    }
    static upload(e, t, n, s) {
      for (let r = 0, a = t.length; r !== a; ++r) {
        let o = t[r], c = n[o.id];
        c.needsUpdate !== false && o.setValue(e, c.value, s);
      }
    }
    static seqWithValue(e, t) {
      let n = [];
      for (let s = 0, r = e.length; s !== r; ++s) {
        let a = e[s];
        a.id in t && n.push(a);
      }
      return n;
    }
  };
  function ku(i, e, t) {
    let n = i.createShader(e);
    return i.shaderSource(n, t), i.compileShader(n), n;
  }
  var Q0 = 37297, eg = 0;
  function tg(i, e) {
    let t = i.split(`
`), n = [], s = Math.max(e - 6, 0), r = Math.min(e + 6, t.length);
    for (let a = s; a < r; a++) {
      let o = a + 1;
      n.push(`${o === e ? ">" : " "} ${o}: ${t[a]}`);
    }
    return n.join(`
`);
  }
  var zu = new Oe();
  function ng(i) {
    Ye._getMatrix(zu, Ye.workingColorSpace, i);
    let e = `mat3( ${zu.elements.map((t) => t.toFixed(4))} )`;
    switch (Ye.getTransfer(i)) {
      case tr:
        return [e, "LinearTransferOETF"];
      case nt:
        return [e, "sRGBTransferOETF"];
      default:
        return console.warn("THREE.WebGLProgram: Unsupported color space: ", i), [e, "LinearTransferOETF"];
    }
  }
  function Vu(i, e, t) {
    let n = i.getShaderParameter(e, i.COMPILE_STATUS), r = (i.getShaderInfoLog(e) || "").trim();
    if (n && r === "") return "";
    let a = /ERROR: 0:(\d+)/.exec(r);
    if (a) {
      let o = parseInt(a[1]);
      return t.toUpperCase() + `

` + r + `

` + tg(i.getShaderSource(e), o);
    } else return r;
  }
  function ig(i, e) {
    let t = ng(e);
    return [`vec4 ${i}( vec4 value ) {`, `	return ${t[1]}( vec4( value.rgb * ${t[0]}, value.a ) );`, "}"].join(`
`);
  }
  function sg(i, e) {
    let t;
    switch (e) {
      case iu:
        t = "Linear";
        break;
      case su:
        t = "Reinhard";
        break;
      case ru:
        t = "Cineon";
        break;
      case au:
        t = "ACESFilmic";
        break;
      case lu:
        t = "AgX";
        break;
      case cu:
        t = "Neutral";
        break;
      case ou:
        t = "Custom";
        break;
      default:
        console.warn("THREE.WebGLProgram: Unsupported toneMapping:", e), t = "Linear";
    }
    return "vec3 " + i + "( vec3 color ) { return " + t + "ToneMapping( color ); }";
  }
  var Bo = new F();
  function rg() {
    Ye.getLuminanceCoefficients(Bo);
    let i = Bo.x.toFixed(4), e = Bo.y.toFixed(4), t = Bo.z.toFixed(4);
    return ["float luminance( const in vec3 rgb ) {", `	const vec3 weights = vec3( ${i}, ${e}, ${t} );`, "	return dot( weights, rgb );", "}"].join(`
`);
  }
  function ag(i) {
    return [i.extensionClipCullDistance ? "#extension GL_ANGLE_clip_cull_distance : require" : "", i.extensionMultiDraw ? "#extension GL_ANGLE_multi_draw : require" : ""].filter(Ur).join(`
`);
  }
  function og(i) {
    let e = [];
    for (let t in i) {
      let n = i[t];
      n !== false && e.push("#define " + t + " " + n);
    }
    return e.join(`
`);
  }
  function lg(i, e) {
    let t = {}, n = i.getProgramParameter(e, i.ACTIVE_ATTRIBUTES);
    for (let s = 0; s < n; s++) {
      let r = i.getActiveAttrib(e, s), a = r.name, o = 1;
      r.type === i.FLOAT_MAT2 && (o = 2), r.type === i.FLOAT_MAT3 && (o = 3), r.type === i.FLOAT_MAT4 && (o = 4), t[a] = { type: r.type, location: i.getAttribLocation(e, a), locationSize: o };
    }
    return t;
  }
  function Ur(i) {
    return i !== "";
  }
  function Hu(i, e) {
    let t = e.numSpotLightShadows + e.numSpotLightMaps - e.numSpotLightShadowsWithMaps;
    return i.replace(/NUM_DIR_LIGHTS/g, e.numDirLights).replace(/NUM_SPOT_LIGHTS/g, e.numSpotLights).replace(/NUM_SPOT_LIGHT_MAPS/g, e.numSpotLightMaps).replace(/NUM_SPOT_LIGHT_COORDS/g, t).replace(/NUM_RECT_AREA_LIGHTS/g, e.numRectAreaLights).replace(/NUM_POINT_LIGHTS/g, e.numPointLights).replace(/NUM_HEMI_LIGHTS/g, e.numHemiLights).replace(/NUM_DIR_LIGHT_SHADOWS/g, e.numDirLightShadows).replace(
    /NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS/g, e.numSpotLightShadowsWithMaps).replace(/NUM_SPOT_LIGHT_SHADOWS/g, e.numSpotLightShadows).replace(/NUM_POINT_LIGHT_SHADOWS/g, e.numPointLightShadows);
  }
  function Gu(i, e) {
    return i.replace(/NUM_CLIPPING_PLANES/g, e.numClippingPlanes).replace(/UNION_CLIPPING_PLANES/g, e.numClippingPlanes - e.numClipIntersection);
  }
  var cg = /^[ \t]*#include +<([\w\d./]+)>/gm;
  function wc(i) {
    return i.replace(cg, ug);
  }
  var hg = /* @__PURE__ */ new Map();
  function ug(i, e) {
    let t = Ve[e];
    if (t === void 0) {
      let n = hg.get(e);
      if (n !== void 0) t = Ve[n], console.warn('THREE.WebGLRenderer: Shader chunk "%s" has been deprecated. Use "%s" instead.', e, n);
      else throw new Error("Can not resolve #include <" + e + ">");
    }
    return wc(t);
  }
  var dg = /#pragma unroll_loop_start\s+for\s*\(\s*int\s+i\s*=\s*(\d+)\s*;\s*i\s*<\s*(\d+)\s*;\s*i\s*\+\+\s*\)\s*{([\s\S]+?)}\s+#pragma unroll_loop_end/g;
  function Wu(i) {
    return i.replace(dg, fg);
  }
  function fg(i, e, t, n) {
    let s = "";
    for (let r = parseInt(e); r < parseInt(t); r++) s += n.replace(/\[\s*i\s*\]/g, "[ " + r + " ]").replace(/UNROLLED_LOOP_INDEX/g, r);
    return s;
  }
  function Xu(i) {
    let e = `precision ${i.precision} float;
	precision ${i.precision} int;
	precision ${i.precision} sampler2D;
	precision ${i.precision} samplerCube;
	precision ${i.precision} sampler3D;
	precision ${i.precision} sampler2DArray;
	precision ${i.precision} sampler2DShadow;
	precision ${i.precision} samplerCubeShadow;
	precision ${i.precision} sampler2DArrayShadow;
	precision ${i.precision} isampler2D;
	precision ${i.precision} isampler3D;
	precision ${i.precision} isamplerCube;
	precision ${i.precision} isampler2DArray;
	precision ${i.precision} usampler2D;
	precision ${i.precision} usampler3D;
	precision ${i.precision} usamplerCube;
	precision ${i.precision} usampler2DArray;
	`;
    return i.precision === "highp" ? e += `
#define HIGH_PRECISION` : i.precision === "mediump" ? e += `
#define MEDIUM_PRECISION` : i.precision === "lowp" && (e += `
#define LOW_PRECISION`), e;
  }
  function pg(i) {
    let e = "SHADOWMAP_TYPE_BASIC";
    return i.shadowMapType === Jl ? e = "SHADOWMAP_TYPE_PCF" : i.shadowMapType === Fh ? e = "SHADOWMAP_TYPE_PCF_SOFT" : i.shadowMapType === kn && (e = "SHADOWMAP_TYPE_VSM"), e;
  }
  function mg(i) {
    let e = "ENVMAP_TYPE_CUBE";
    if (i.envMap) switch (i.envMapMode) {
      case Hi:
      case Gi:
        e = "ENVMAP_TYPE_CUBE";
        break;
      case Er:
        e = "ENVMAP_TYPE_CUBE_UV";
        break;
    }
    return e;
  }
  function gg(i) {
    let e = "ENVMAP_MODE_REFLECTION";
    return i.envMap && i.envMapMode === Gi && (e = "ENVMAP_MODE_REFRACTION"), e;
  }
  function _g(i) {
    let e = "ENVMAP_BLENDING_NONE";
    if (i.envMap) switch (i.combine) {
      case Tr:
        e = "ENVMAP_BLENDING_MULTIPLY";
        break;
      case tu:
        e = "ENVMAP_BLENDING_MIX";
        break;
      case nu:
        e = "ENVMAP_BLENDING_ADD";
        break;
    }
    return e;
  }
  function vg(i) {
    let e = i.envMapCubeUVHeight;
    if (e === null) return null;
    let t = Math.log2(e) - 2, n = 1 / e;
    return { texelWidth: 1 / (3 * Math.max(Math.pow(2, t), 112)), texelHeight: n, maxMip: t };
  }
  function yg(i, e, t, n) {
    let s = i.getContext(), r = t.defines, a = t.vertexShader, o = t.fragmentShader, c = pg(t), l = mg(t), h = gg(t), u = _g(t), d = vg(t), f = ag(t), g = og(r), _ = s.createProgram(), m, p, T = t.glslVersion ? "#version " + t.glslVersion + `
` : "";
    t.isRawShaderMaterial ? (m = ["#define SHADER_TYPE " + t.shaderType, "#define SHADER_NAME " + t.shaderName, g].filter(Ur).join(`
`), m.length > 0 && (m += `
`), p = ["#define SHADER_TYPE " + t.shaderType, "#define SHADER_NAME " + t.shaderName, g].filter(Ur).join(`
`), p.length > 0 && (p += `
`)) : (m = [Xu(t), "#define SHADER_TYPE " + t.shaderType, "#define SHADER_NAME " + t.shaderName, g, t.extensionClipCullDistance ? "#define USE_CLIP_DISTANCE" : "", t.batching ? "#define USE_BATCHING" : "", t.batchingColor ? "#define USE_BATCHING_COLOR" : "", t.instancing ? "#define USE_INSTANCING" : "", t.instancingColor ? "#define USE_INSTANCING_COLOR" : "", t.instancingMorph ? "#define USE_INSTA\
NCING_MORPH" : "", t.useFog && t.fog ? "#define USE_FOG" : "", t.useFog && t.fogExp2 ? "#define FOG_EXP2" : "", t.map ? "#define USE_MAP" : "", t.envMap ? "#define USE_ENVMAP" : "", t.envMap ? "#define " + h : "", t.lightMap ? "#define USE_LIGHTMAP" : "", t.aoMap ? "#define USE_AOMAP" : "", t.bumpMap ? "#define USE_BUMPMAP" : "", t.normalMap ? "#define USE_NORMALMAP" : "", t.normalMapObjectSpace ?
    "#define USE_NORMALMAP_OBJECTSPACE" : "", t.normalMapTangentSpace ? "#define USE_NORMALMAP_TANGENTSPACE" : "", t.displacementMap ? "#define USE_DISPLACEMENTMAP" : "", t.emissiveMap ? "#define USE_EMISSIVEMAP" : "", t.anisotropy ? "#define USE_ANISOTROPY" : "", t.anisotropyMap ? "#define USE_ANISOTROPYMAP" : "", t.clearcoatMap ? "#define USE_CLEARCOATMAP" : "", t.clearcoatRoughnessMap ? "#defin\
e USE_CLEARCOAT_ROUGHNESSMAP" : "", t.clearcoatNormalMap ? "#define USE_CLEARCOAT_NORMALMAP" : "", t.iridescenceMap ? "#define USE_IRIDESCENCEMAP" : "", t.iridescenceThicknessMap ? "#define USE_IRIDESCENCE_THICKNESSMAP" : "", t.specularMap ? "#define USE_SPECULARMAP" : "", t.specularColorMap ? "#define USE_SPECULAR_COLORMAP" : "", t.specularIntensityMap ? "#define USE_SPECULAR_INTENSITYMAP" : "", t.
    roughnessMap ? "#define USE_ROUGHNESSMAP" : "", t.metalnessMap ? "#define USE_METALNESSMAP" : "", t.alphaMap ? "#define USE_ALPHAMAP" : "", t.alphaHash ? "#define USE_ALPHAHASH" : "", t.transmission ? "#define USE_TRANSMISSION" : "", t.transmissionMap ? "#define USE_TRANSMISSIONMAP" : "", t.thicknessMap ? "#define USE_THICKNESSMAP" : "", t.sheenColorMap ? "#define USE_SHEEN_COLORMAP" : "", t.sheenRoughnessMap ?
    "#define USE_SHEEN_ROUGHNESSMAP" : "", t.mapUv ? "#define MAP_UV " + t.mapUv : "", t.alphaMapUv ? "#define ALPHAMAP_UV " + t.alphaMapUv : "", t.lightMapUv ? "#define LIGHTMAP_UV " + t.lightMapUv : "", t.aoMapUv ? "#define AOMAP_UV " + t.aoMapUv : "", t.emissiveMapUv ? "#define EMISSIVEMAP_UV " + t.emissiveMapUv : "", t.bumpMapUv ? "#define BUMPMAP_UV " + t.bumpMapUv : "", t.normalMapUv ? "#def\
ine NORMALMAP_UV " + t.normalMapUv : "", t.displacementMapUv ? "#define DISPLACEMENTMAP_UV " + t.displacementMapUv : "", t.metalnessMapUv ? "#define METALNESSMAP_UV " + t.metalnessMapUv : "", t.roughnessMapUv ? "#define ROUGHNESSMAP_UV " + t.roughnessMapUv : "", t.anisotropyMapUv ? "#define ANISOTROPYMAP_UV " + t.anisotropyMapUv : "", t.clearcoatMapUv ? "#define CLEARCOATMAP_UV " + t.clearcoatMapUv :
    "", t.clearcoatNormalMapUv ? "#define CLEARCOAT_NORMALMAP_UV " + t.clearcoatNormalMapUv : "", t.clearcoatRoughnessMapUv ? "#define CLEARCOAT_ROUGHNESSMAP_UV " + t.clearcoatRoughnessMapUv : "", t.iridescenceMapUv ? "#define IRIDESCENCEMAP_UV " + t.iridescenceMapUv : "", t.iridescenceThicknessMapUv ? "#define IRIDESCENCE_THICKNESSMAP_UV " + t.iridescenceThicknessMapUv : "", t.sheenColorMapUv ? "\
#define SHEEN_COLORMAP_UV " + t.sheenColorMapUv : "", t.sheenRoughnessMapUv ? "#define SHEEN_ROUGHNESSMAP_UV " + t.sheenRoughnessMapUv : "", t.specularMapUv ? "#define SPECULARMAP_UV " + t.specularMapUv : "", t.specularColorMapUv ? "#define SPECULAR_COLORMAP_UV " + t.specularColorMapUv : "", t.specularIntensityMapUv ? "#define SPECULAR_INTENSITYMAP_UV " + t.specularIntensityMapUv : "", t.transmissionMapUv ?
    "#define TRANSMISSIONMAP_UV " + t.transmissionMapUv : "", t.thicknessMapUv ? "#define THICKNESSMAP_UV " + t.thicknessMapUv : "", t.vertexTangents && t.flatShading === false ? "#define USE_TANGENT" : "", t.vertexColors ? "#define USE_COLOR" : "", t.vertexAlphas ? "#define USE_COLOR_ALPHA" : "", t.vertexUv1s ? "#define USE_UV1" : "", t.vertexUv2s ? "#define USE_UV2" : "", t.vertexUv3s ? "#define\
 USE_UV3" : "", t.pointsUvs ? "#define USE_POINTS_UV" : "", t.flatShading ? "#define FLAT_SHADED" : "", t.skinning ? "#define USE_SKINNING" : "", t.morphTargets ? "#define USE_MORPHTARGETS" : "", t.morphNormals && t.flatShading === false ? "#define USE_MORPHNORMALS" : "", t.morphColors ? "#define USE_MORPHCOLORS" : "", t.morphTargetsCount > 0 ? "#define MORPHTARGETS_TEXTURE_STRIDE " + t.morphTextureStride :
    "", t.morphTargetsCount > 0 ? "#define MORPHTARGETS_COUNT " + t.morphTargetsCount : "", t.doubleSided ? "#define DOUBLE_SIDED" : "", t.flipSided ? "#define FLIP_SIDED" : "", t.shadowMapEnabled ? "#define USE_SHADOWMAP" : "", t.shadowMapEnabled ? "#define " + c : "", t.sizeAttenuation ? "#define USE_SIZEATTENUATION" : "", t.numLightProbes > 0 ? "#define USE_LIGHT_PROBES" : "", t.logarithmicDepthBuffer ?
    "#define USE_LOGARITHMIC_DEPTH_BUFFER" : "", t.reversedDepthBuffer ? "#define USE_REVERSED_DEPTH_BUFFER" : "", "uniform mat4 modelMatrix;", "uniform mat4 modelViewMatrix;", "uniform mat4 projectionMatrix;", "uniform mat4 viewMatrix;", "uniform mat3 normalMatrix;", "uniform vec3 cameraPosition;", "uniform bool isOrthographic;", "#ifdef USE_INSTANCING", "	attribute mat4 instanceMatrix;", "#endif",
    "#ifdef USE_INSTANCING_COLOR", "	attribute vec3 instanceColor;", "#endif", "#ifdef USE_INSTANCING_MORPH", "	uniform sampler2D morphTexture;", "#endif", "attribute vec3 position;", "attribute vec3 normal;", "attribute vec2 uv;", "#ifdef USE_UV1", "	attribute vec2 uv1;", "#endif", "#ifdef USE_UV2", "	attribute vec2 uv2;", "#endif", "#ifdef USE_UV3", "	attribute vec2 uv3;", "#endif", "#ifdef USE_\
TANGENT", "	attribute vec4 tangent;", "#endif", "#if defined( USE_COLOR_ALPHA )", "	attribute vec4 color;", "#elif defined( USE_COLOR )", "	attribute vec3 color;", "#endif", "#ifdef USE_SKINNING", "	attribute vec4 skinIndex;", "	attribute vec4 skinWeight;", "#endif", `
`].filter(Ur).join(`
`), p = [Xu(t), "#define SHADER_TYPE " + t.shaderType, "#define SHADER_NAME " + t.shaderName, g, t.useFog && t.fog ? "#define USE_FOG" : "", t.useFog && t.fogExp2 ? "#define FOG_EXP2" : "", t.alphaToCoverage ? "#define ALPHA_TO_COVERAGE" : "", t.map ? "#define USE_MAP" : "", t.matcap ? "#define USE_MATCAP" : "", t.envMap ? "#define USE_ENVMAP" : "", t.envMap ? "#define " + l : "", t.envMap ? "#def\
ine " + h : "", t.envMap ? "#define " + u : "", d ? "#define CUBEUV_TEXEL_WIDTH " + d.texelWidth : "", d ? "#define CUBEUV_TEXEL_HEIGHT " + d.texelHeight : "", d ? "#define CUBEUV_MAX_MIP " + d.maxMip + ".0" : "", t.lightMap ? "#define USE_LIGHTMAP" : "", t.aoMap ? "#define USE_AOMAP" : "", t.bumpMap ? "#define USE_BUMPMAP" : "", t.normalMap ? "#define USE_NORMALMAP" : "", t.normalMapObjectSpace ?
    "#define USE_NORMALMAP_OBJECTSPACE" : "", t.normalMapTangentSpace ? "#define USE_NORMALMAP_TANGENTSPACE" : "", t.emissiveMap ? "#define USE_EMISSIVEMAP" : "", t.anisotropy ? "#define USE_ANISOTROPY" : "", t.anisotropyMap ? "#define USE_ANISOTROPYMAP" : "", t.clearcoat ? "#define USE_CLEARCOAT" : "", t.clearcoatMap ? "#define USE_CLEARCOATMAP" : "", t.clearcoatRoughnessMap ? "#define USE_CLEARC\
OAT_ROUGHNESSMAP" : "", t.clearcoatNormalMap ? "#define USE_CLEARCOAT_NORMALMAP" : "", t.dispersion ? "#define USE_DISPERSION" : "", t.iridescence ? "#define USE_IRIDESCENCE" : "", t.iridescenceMap ? "#define USE_IRIDESCENCEMAP" : "", t.iridescenceThicknessMap ? "#define USE_IRIDESCENCE_THICKNESSMAP" : "", t.specularMap ? "#define USE_SPECULARMAP" : "", t.specularColorMap ? "#define USE_SPECULAR_C\
OLORMAP" : "", t.specularIntensityMap ? "#define USE_SPECULAR_INTENSITYMAP" : "", t.roughnessMap ? "#define USE_ROUGHNESSMAP" : "", t.metalnessMap ? "#define USE_METALNESSMAP" : "", t.alphaMap ? "#define USE_ALPHAMAP" : "", t.alphaTest ? "#define USE_ALPHATEST" : "", t.alphaHash ? "#define USE_ALPHAHASH" : "", t.sheen ? "#define USE_SHEEN" : "", t.sheenColorMap ? "#define USE_SHEEN_COLORMAP" : "",
    t.sheenRoughnessMap ? "#define USE_SHEEN_ROUGHNESSMAP" : "", t.transmission ? "#define USE_TRANSMISSION" : "", t.transmissionMap ? "#define USE_TRANSMISSIONMAP" : "", t.thicknessMap ? "#define USE_THICKNESSMAP" : "", t.vertexTangents && t.flatShading === false ? "#define USE_TANGENT" : "", t.vertexColors || t.instancingColor || t.batchingColor ? "#define USE_COLOR" : "", t.vertexAlphas ? "#def\
ine USE_COLOR_ALPHA" : "", t.vertexUv1s ? "#define USE_UV1" : "", t.vertexUv2s ? "#define USE_UV2" : "", t.vertexUv3s ? "#define USE_UV3" : "", t.pointsUvs ? "#define USE_POINTS_UV" : "", t.gradientMap ? "#define USE_GRADIENTMAP" : "", t.flatShading ? "#define FLAT_SHADED" : "", t.doubleSided ? "#define DOUBLE_SIDED" : "", t.flipSided ? "#define FLIP_SIDED" : "", t.shadowMapEnabled ? "#define USE_\
SHADOWMAP" : "", t.shadowMapEnabled ? "#define " + c : "", t.premultipliedAlpha ? "#define PREMULTIPLIED_ALPHA" : "", t.numLightProbes > 0 ? "#define USE_LIGHT_PROBES" : "", t.decodeVideoTexture ? "#define DECODE_VIDEO_TEXTURE" : "", t.decodeVideoTextureEmissive ? "#define DECODE_VIDEO_TEXTURE_EMISSIVE" : "", t.logarithmicDepthBuffer ? "#define USE_LOGARITHMIC_DEPTH_BUFFER" : "", t.reversedDepthBuffer ?
    "#define USE_REVERSED_DEPTH_BUFFER" : "", "uniform mat4 viewMatrix;", "uniform vec3 cameraPosition;", "uniform bool isOrthographic;", t.toneMapping !== si ? "#define TONE_MAPPING" : "", t.toneMapping !== si ? Ve.tonemapping_pars_fragment : "", t.toneMapping !== si ? sg("toneMapping", t.toneMapping) : "", t.dithering ? "#define DITHERING" : "", t.opaque ? "#define OPAQUE" : "", Ve.colorspace_pars_fragment,
    ig("linearToOutputTexel", t.outputColorSpace), rg(), t.useDepthPacking ? "#define DEPTH_PACKING " + t.depthPacking : "", `
`].filter(Ur).join(`
`)), a = wc(a), a = Hu(a, t), a = Gu(a, t), o = wc(o), o = Hu(o, t), o = Gu(o, t), a = Wu(a), o = Wu(o), t.isRawShaderMaterial !== true && (T = `#version 300 es
`, m = [f, "#define attribute in", "#define varying out", "#define texture2D texture"].join(`
`) + `
` + m, p = ["#define varying in", t.glslVersion === lc ? "" : "layout(location = 0) out highp vec4 pc_fragColor;", t.glslVersion === lc ? "" : "#define gl_FragColor pc_fragColor", "#define gl_FragDepthEXT gl_FragDepth", "#define texture2D texture", "#define textureCube texture", "#define texture2DProj textureProj", "#define texture2DLodEXT textureLod", "#define texture2DProjLodEXT textureProjLod",
    "#define textureCubeLodEXT textureLod", "#define texture2DGradEXT textureGrad", "#define texture2DProjGradEXT textureProjGrad", "#define textureCubeGradEXT textureGrad"].join(`
`) + `
` + p);
    let v = T + m + a, S = T + p + o, C = ku(s, s.VERTEX_SHADER, v), R = ku(s, s.FRAGMENT_SHADER, S);
    s.attachShader(_, C), s.attachShader(_, R), t.index0AttributeName !== void 0 ? s.bindAttribLocation(_, 0, t.index0AttributeName) : t.morphTargets === true && s.bindAttribLocation(_, 0, "position"), s.linkProgram(_);
    function w(P) {
      if (i.debug.checkShaderErrors) {
        let N = s.getProgramInfoLog(_) || "", O = s.getShaderInfoLog(C) || "", V = s.getShaderInfoLog(R) || "", X = N.trim(), G = O.trim(), ie = V.trim(), H = true, se = true;
        if (s.getProgramParameter(_, s.LINK_STATUS) === false) if (H = false, typeof i.debug.onShaderError == "function") i.debug.onShaderError(s, _, C, R);
        else {
          let ue = Vu(s, C, "vertex"), ge = Vu(s, R, "fragment");
          console.error("THREE.WebGLProgram: Shader Error " + s.getError() + " - VALIDATE_STATUS " + s.getProgramParameter(_, s.VALIDATE_STATUS) + `

Material Name: ` + P.name + `
Material Type: ` + P.type + `

Program Info Log: ` + X + `
` + ue + `
` + ge);
        }
        else X !== "" ? console.warn("THREE.WebGLProgram: Program Info Log:", X) : (G === "" || ie === "") && (se = false);
        se && (P.diagnostics = { runnable: H, programLog: X, vertexShader: { log: G, prefix: m }, fragmentShader: { log: ie, prefix: p } });
      }
      s.deleteShader(C), s.deleteShader(R), E = new Ls(s, _), x = lg(s, _);
    }
    let E;
    this.getUniforms = function() {
      return E === void 0 && w(this), E;
    };
    let x;
    this.getAttributes = function() {
      return x === void 0 && w(this), x;
    };
    let M = t.rendererExtensionParallelShaderCompile === false;
    return this.isReady = function() {
      return M === false && (M = s.getProgramParameter(_, Q0)), M;
    }, this.destroy = function() {
      n.releaseStatesOfProgram(this), s.deleteProgram(_), this.program = void 0;
    }, this.type = t.shaderType, this.name = t.shaderName, this.id = eg++, this.cacheKey = e, this.usedTimes = 1, this.program = _, this.vertexShader = C, this.fragmentShader = R, this;
  }
  var xg = 0, Tc = class {
    constructor() {
      this.shaderCache = /* @__PURE__ */ new Map(), this.materialCache = /* @__PURE__ */ new Map();
    }
    update(e) {
      let t = e.vertexShader, n = e.fragmentShader, s = this._getShaderStage(t), r = this._getShaderStage(n), a = this._getShaderCacheForMaterial(e);
      return a.has(s) === false && (a.add(s), s.usedTimes++), a.has(r) === false && (a.add(r), r.usedTimes++), this;
    }
    remove(e) {
      let t = this.materialCache.get(e);
      for (let n of t) n.usedTimes--, n.usedTimes === 0 && this.shaderCache.delete(n.code);
      return this.materialCache.delete(e), this;
    }
    getVertexShaderID(e) {
      return this._getShaderStage(e.vertexShader).id;
    }
    getFragmentShaderID(e) {
      return this._getShaderStage(e.fragmentShader).id;
    }
    dispose() {
      this.shaderCache.clear(), this.materialCache.clear();
    }
    _getShaderCacheForMaterial(e) {
      let t = this.materialCache, n = t.get(e);
      return n === void 0 && (n = /* @__PURE__ */ new Set(), t.set(e, n)), n;
    }
    _getShaderStage(e) {
      let t = this.shaderCache, n = t.get(e);
      return n === void 0 && (n = new Ec(e), t.set(e, n)), n;
    }
  }, Ec = class {
    constructor(e) {
      this.id = xg++, this.code = e, this.usedTimes = 0;
    }
  };
  function bg(i, e, t, n, s, r, a) {
    let o = new ar(), c = new Tc(), l = /* @__PURE__ */ new Set(), h = [], u = s.logarithmicDepthBuffer, d = s.vertexTextures, f = s.precision, g = { MeshDepthMaterial: "depth", MeshDistanceMaterial: "distanceRGBA", MeshNormalMaterial: "normal", MeshBasicMaterial: "basic", MeshLambertMaterial: "lambert", MeshPhongMaterial: "phong", MeshToonMaterial: "toon", MeshStandardMaterial: "physical", MeshPhysicalMaterial: "\
physical", MeshMatcapMaterial: "matcap", LineBasicMaterial: "basic", LineDashedMaterial: "dashed", PointsMaterial: "points", ShadowMaterial: "shadow", SpriteMaterial: "sprite" };
    function _(x) {
      return l.add(x), x === 0 ? "uv" : `uv${x}`;
    }
    function m(x, M, P, N, O) {
      let V = N.fog, X = O.geometry, G = x.isMeshStandardMaterial ? N.environment : null, ie = (x.isMeshStandardMaterial ? t : e).get(x.envMap || G), H = ie && ie.mapping === Er ? ie.image.height : null, se = g[x.type];
      x.precision !== null && (f = s.getMaxPrecision(x.precision), f !== x.precision && console.warn("THREE.WebGLProgram.getParameters:", x.precision, "not supported, using", f, "instead."));
      let ue = X.morphAttributes.position || X.morphAttributes.normal || X.morphAttributes.color, ge = ue !== void 0 ? ue.length : 0, Ne = 0;
      X.morphAttributes.position !== void 0 && (Ne = 1), X.morphAttributes.normal !== void 0 && (Ne = 2), X.morphAttributes.color !== void 0 && (Ne = 3);
      let Ke, ot, Qe, Z;
      if (se) {
        let et = zn[se];
        Ke = et.vertexShader, ot = et.fragmentShader;
      } else Ke = x.vertexShader, ot = x.fragmentShader, c.update(x), Qe = c.getVertexShaderID(x), Z = c.getFragmentShaderID(x);
      let j = i.getRenderTarget(), pe = i.state.buffers.depth.getReversed(), De = O.isInstancedMesh === true, we = O.isBatchedMesh === true, $e = !!x.map, Lt = !!x.matcap, I = !!ie, ft = !!x.aoMap, Fe = !!x.lightMap, Ie = !!x.bumpMap, ve = !!x.normalMap, pt = !!x.displacementMap, ye = !!x.emissiveMap, ze = !!x.metalnessMap, Et = !!x.roughnessMap, xt = x.anisotropy > 0, A = x.clearcoat > 0, y = x.dispersion >
      0, B = x.iridescence > 0, q = x.sheen > 0, K = x.transmission > 0, W = xt && !!x.anisotropyMap, Se = A && !!x.clearcoatMap, re = A && !!x.clearcoatNormalMap, xe = A && !!x.clearcoatRoughnessMap, be = B && !!x.iridescenceMap, te = B && !!x.iridescenceThicknessMap, he = q && !!x.sheenColorMap, Re = q && !!x.sheenRoughnessMap, Me = !!x.specularMap, le = !!x.specularColorMap, Be = !!x.specularIntensityMap,
      L = K && !!x.transmissionMap, ne = K && !!x.thicknessMap, ae = !!x.gradientMap, fe = !!x.alphaMap, Q = x.alphaTest > 0, J = !!x.alphaHash, _e = !!x.extensions, Ue = si;
      x.toneMapped && (j === null || j.isXRRenderTarget === true) && (Ue = i.toneMapping);
      let lt = { shaderID: se, shaderType: x.type, shaderName: x.name, vertexShader: Ke, fragmentShader: ot, defines: x.defines, customVertexShaderID: Qe, customFragmentShaderID: Z, isRawShaderMaterial: x.isRawShaderMaterial === true, glslVersion: x.glslVersion, precision: f, batching: we, batchingColor: we && O._colorsTexture !== null, instancing: De, instancingColor: De && O.instanceColor !== null,
      instancingMorph: De && O.morphTexture !== null, supportsVertexTextures: d, outputColorSpace: j === null ? i.outputColorSpace : j.isXRRenderTarget === true ? j.texture.colorSpace : Bi, alphaToCoverage: !!x.alphaToCoverage, map: $e, matcap: Lt, envMap: I, envMapMode: I && ie.mapping, envMapCubeUVHeight: H, aoMap: ft, lightMap: Fe, bumpMap: Ie, normalMap: ve, displacementMap: d && pt, emissiveMap: ye,
      normalMapObjectSpace: ve && x.normalMapType === fu, normalMapTangentSpace: ve && x.normalMapType === Lr, metalnessMap: ze, roughnessMap: Et, anisotropy: xt, anisotropyMap: W, clearcoat: A, clearcoatMap: Se, clearcoatNormalMap: re, clearcoatRoughnessMap: xe, dispersion: y, iridescence: B, iridescenceMap: be, iridescenceThicknessMap: te, sheen: q, sheenColorMap: he, sheenRoughnessMap: Re, specularMap: Me,
      specularColorMap: le, specularIntensityMap: Be, transmission: K, transmissionMap: L, thicknessMap: ne, gradientMap: ae, opaque: x.transparent === false && x.blending === Qn && x.alphaToCoverage === false, alphaMap: fe, alphaTest: Q, alphaHash: J, combine: x.combine, mapUv: $e && _(x.map.channel), aoMapUv: ft && _(x.aoMap.channel), lightMapUv: Fe && _(x.lightMap.channel), bumpMapUv: Ie && _(x.
      bumpMap.channel), normalMapUv: ve && _(x.normalMap.channel), displacementMapUv: pt && _(x.displacementMap.channel), emissiveMapUv: ye && _(x.emissiveMap.channel), metalnessMapUv: ze && _(x.metalnessMap.channel), roughnessMapUv: Et && _(x.roughnessMap.channel), anisotropyMapUv: W && _(x.anisotropyMap.channel), clearcoatMapUv: Se && _(x.clearcoatMap.channel), clearcoatNormalMapUv: re && _(x.clearcoatNormalMap.
      channel), clearcoatRoughnessMapUv: xe && _(x.clearcoatRoughnessMap.channel), iridescenceMapUv: be && _(x.iridescenceMap.channel), iridescenceThicknessMapUv: te && _(x.iridescenceThicknessMap.channel), sheenColorMapUv: he && _(x.sheenColorMap.channel), sheenRoughnessMapUv: Re && _(x.sheenRoughnessMap.channel), specularMapUv: Me && _(x.specularMap.channel), specularColorMapUv: le && _(x.specularColorMap.
      channel), specularIntensityMapUv: Be && _(x.specularIntensityMap.channel), transmissionMapUv: L && _(x.transmissionMap.channel), thicknessMapUv: ne && _(x.thicknessMap.channel), alphaMapUv: fe && _(x.alphaMap.channel), vertexTangents: !!X.attributes.tangent && (ve || xt), vertexColors: x.vertexColors, vertexAlphas: x.vertexColors === true && !!X.attributes.color && X.attributes.color.itemSize ===
      4, pointsUvs: O.isPoints === true && !!X.attributes.uv && ($e || fe), fog: !!V, useFog: x.fog === true, fogExp2: !!V && V.isFogExp2, flatShading: x.flatShading === true && x.wireframe === false, sizeAttenuation: x.sizeAttenuation === true, logarithmicDepthBuffer: u, reversedDepthBuffer: pe, skinning: O.isSkinnedMesh === true, morphTargets: X.morphAttributes.position !== void 0, morphNormals: X.
      morphAttributes.normal !== void 0, morphColors: X.morphAttributes.color !== void 0, morphTargetsCount: ge, morphTextureStride: Ne, numDirLights: M.directional.length, numPointLights: M.point.length, numSpotLights: M.spot.length, numSpotLightMaps: M.spotLightMap.length, numRectAreaLights: M.rectArea.length, numHemiLights: M.hemi.length, numDirLightShadows: M.directionalShadowMap.length, numPointLightShadows: M.
      pointShadowMap.length, numSpotLightShadows: M.spotShadowMap.length, numSpotLightShadowsWithMaps: M.numSpotLightShadowsWithMaps, numLightProbes: M.numLightProbes, numClippingPlanes: a.numPlanes, numClipIntersection: a.numIntersection, dithering: x.dithering, shadowMapEnabled: i.shadowMap.enabled && P.length > 0, shadowMapType: i.shadowMap.type, toneMapping: Ue, decodeVideoTexture: $e && x.map.
      isVideoTexture === true && Ye.getTransfer(x.map.colorSpace) === nt, decodeVideoTextureEmissive: ye && x.emissiveMap.isVideoTexture === true && Ye.getTransfer(x.emissiveMap.colorSpace) === nt, premultipliedAlpha: x.premultipliedAlpha, doubleSided: x.side === Gt, flipSided: x.side === Ht, useDepthPacking: x.depthPacking >= 0, depthPacking: x.depthPacking || 0, index0AttributeName: x.index0AttributeName,
      extensionClipCullDistance: _e && x.extensions.clipCullDistance === true && n.has("WEBGL_clip_cull_distance"), extensionMultiDraw: (_e && x.extensions.multiDraw === true || we) && n.has("WEBGL_multi_draw"), rendererExtensionParallelShaderCompile: n.has("KHR_parallel_shader_compile"), customProgramCacheKey: x.customProgramCacheKey() };
      return lt.vertexUv1s = l.has(1), lt.vertexUv2s = l.has(2), lt.vertexUv3s = l.has(3), l.clear(), lt;
    }
    function p(x) {
      let M = [];
      if (x.shaderID ? M.push(x.shaderID) : (M.push(x.customVertexShaderID), M.push(x.customFragmentShaderID)), x.defines !== void 0) for (let P in x.defines) M.push(P), M.push(x.defines[P]);
      return x.isRawShaderMaterial === false && (T(M, x), v(M, x), M.push(i.outputColorSpace)), M.push(x.customProgramCacheKey), M.join();
    }
    function T(x, M) {
      x.push(M.precision), x.push(M.outputColorSpace), x.push(M.envMapMode), x.push(M.envMapCubeUVHeight), x.push(M.mapUv), x.push(M.alphaMapUv), x.push(M.lightMapUv), x.push(M.aoMapUv), x.push(M.bumpMapUv), x.push(M.normalMapUv), x.push(M.displacementMapUv), x.push(M.emissiveMapUv), x.push(M.metalnessMapUv), x.push(M.roughnessMapUv), x.push(M.anisotropyMapUv), x.push(M.clearcoatMapUv), x.push(M.clearcoatNormalMapUv),
      x.push(M.clearcoatRoughnessMapUv), x.push(M.iridescenceMapUv), x.push(M.iridescenceThicknessMapUv), x.push(M.sheenColorMapUv), x.push(M.sheenRoughnessMapUv), x.push(M.specularMapUv), x.push(M.specularColorMapUv), x.push(M.specularIntensityMapUv), x.push(M.transmissionMapUv), x.push(M.thicknessMapUv), x.push(M.combine), x.push(M.fogExp2), x.push(M.sizeAttenuation), x.push(M.morphTargetsCount),
      x.push(M.morphAttributeCount), x.push(M.numDirLights), x.push(M.numPointLights), x.push(M.numSpotLights), x.push(M.numSpotLightMaps), x.push(M.numHemiLights), x.push(M.numRectAreaLights), x.push(M.numDirLightShadows), x.push(M.numPointLightShadows), x.push(M.numSpotLightShadows), x.push(M.numSpotLightShadowsWithMaps), x.push(M.numLightProbes), x.push(M.shadowMapType), x.push(M.toneMapping), x.
      push(M.numClippingPlanes), x.push(M.numClipIntersection), x.push(M.depthPacking);
    }
    function v(x, M) {
      o.disableAll(), M.supportsVertexTextures && o.enable(0), M.instancing && o.enable(1), M.instancingColor && o.enable(2), M.instancingMorph && o.enable(3), M.matcap && o.enable(4), M.envMap && o.enable(5), M.normalMapObjectSpace && o.enable(6), M.normalMapTangentSpace && o.enable(7), M.clearcoat && o.enable(8), M.iridescence && o.enable(9), M.alphaTest && o.enable(10), M.vertexColors && o.enable(
      11), M.vertexAlphas && o.enable(12), M.vertexUv1s && o.enable(13), M.vertexUv2s && o.enable(14), M.vertexUv3s && o.enable(15), M.vertexTangents && o.enable(16), M.anisotropy && o.enable(17), M.alphaHash && o.enable(18), M.batching && o.enable(19), M.dispersion && o.enable(20), M.batchingColor && o.enable(21), M.gradientMap && o.enable(22), x.push(o.mask), o.disableAll(), M.fog && o.enable(0),
      M.useFog && o.enable(1), M.flatShading && o.enable(2), M.logarithmicDepthBuffer && o.enable(3), M.reversedDepthBuffer && o.enable(4), M.skinning && o.enable(5), M.morphTargets && o.enable(6), M.morphNormals && o.enable(7), M.morphColors && o.enable(8), M.premultipliedAlpha && o.enable(9), M.shadowMapEnabled && o.enable(10), M.doubleSided && o.enable(11), M.flipSided && o.enable(12), M.useDepthPacking &&
      o.enable(13), M.dithering && o.enable(14), M.transmission && o.enable(15), M.sheen && o.enable(16), M.opaque && o.enable(17), M.pointsUvs && o.enable(18), M.decodeVideoTexture && o.enable(19), M.decodeVideoTextureEmissive && o.enable(20), M.alphaToCoverage && o.enable(21), x.push(o.mask);
    }
    function S(x) {
      let M = g[x.type], P;
      if (M) {
        let N = zn[M];
        P = wu.clone(N.uniforms);
      } else P = x.uniforms;
      return P;
    }
    function C(x, M) {
      let P;
      for (let N = 0, O = h.length; N < O; N++) {
        let V = h[N];
        if (V.cacheKey === M) {
          P = V, ++P.usedTimes;
          break;
        }
      }
      return P === void 0 && (P = new yg(i, M, x, r), h.push(P)), P;
    }
    function R(x) {
      if (--x.usedTimes === 0) {
        let M = h.indexOf(x);
        h[M] = h[h.length - 1], h.pop(), x.destroy();
      }
    }
    function w(x) {
      c.remove(x);
    }
    function E() {
      c.dispose();
    }
    return { getParameters: m, getProgramCacheKey: p, getUniforms: S, acquireProgram: C, releaseProgram: R, releaseShaderCache: w, programs: h, dispose: E };
  }
  function Mg() {
    let i = /* @__PURE__ */ new WeakMap();
    function e(a) {
      return i.has(a);
    }
    function t(a) {
      let o = i.get(a);
      return o === void 0 && (o = {}, i.set(a, o)), o;
    }
    function n(a) {
      i.delete(a);
    }
    function s(a, o, c) {
      i.get(a)[o] = c;
    }
    function r() {
      i = /* @__PURE__ */ new WeakMap();
    }
    return { has: e, get: t, remove: n, update: s, dispose: r };
  }
  function Sg(i, e) {
    return i.groupOrder !== e.groupOrder ? i.groupOrder - e.groupOrder : i.renderOrder !== e.renderOrder ? i.renderOrder - e.renderOrder : i.material.id !== e.material.id ? i.material.id - e.material.id : i.z !== e.z ? i.z - e.z : i.id - e.id;
  }
  function qu(i, e) {
    return i.groupOrder !== e.groupOrder ? i.groupOrder - e.groupOrder : i.renderOrder !== e.renderOrder ? i.renderOrder - e.renderOrder : i.z !== e.z ? e.z - i.z : i.id - e.id;
  }
  function $u() {
    let i = [], e = 0, t = [], n = [], s = [];
    function r() {
      e = 0, t.length = 0, n.length = 0, s.length = 0;
    }
    function a(u, d, f, g, _, m) {
      let p = i[e];
      return p === void 0 ? (p = { id: u.id, object: u, geometry: d, material: f, groupOrder: g, renderOrder: u.renderOrder, z: _, group: m }, i[e] = p) : (p.id = u.id, p.object = u, p.geometry = d, p.material = f, p.groupOrder = g, p.renderOrder = u.renderOrder, p.z = _, p.group = m), e++, p;
    }
    function o(u, d, f, g, _, m) {
      let p = a(u, d, f, g, _, m);
      f.transmission > 0 ? n.push(p) : f.transparent === true ? s.push(p) : t.push(p);
    }
    function c(u, d, f, g, _, m) {
      let p = a(u, d, f, g, _, m);
      f.transmission > 0 ? n.unshift(p) : f.transparent === true ? s.unshift(p) : t.unshift(p);
    }
    function l(u, d) {
      t.length > 1 && t.sort(u || Sg), n.length > 1 && n.sort(d || qu), s.length > 1 && s.sort(d || qu);
    }
    function h() {
      for (let u = e, d = i.length; u < d; u++) {
        let f = i[u];
        if (f.id === null) break;
        f.id = null, f.object = null, f.geometry = null, f.material = null, f.group = null;
      }
    }
    return { opaque: t, transmissive: n, transparent: s, init: r, push: o, unshift: c, finish: h, sort: l };
  }
  function wg() {
    let i = /* @__PURE__ */ new WeakMap();
    function e(n, s) {
      let r = i.get(n), a;
      return r === void 0 ? (a = new $u(), i.set(n, [a])) : s >= r.length ? (a = new $u(), r.push(a)) : a = r[s], a;
    }
    function t() {
      i = /* @__PURE__ */ new WeakMap();
    }
    return { get: e, dispose: t };
  }
  function Tg() {
    let i = {};
    return { get: function(e) {
      if (i[e.id] !== void 0) return i[e.id];
      let t;
      switch (e.type) {
        case "DirectionalLight":
          t = { direction: new F(), color: new Ce() };
          break;
        case "SpotLight":
          t = { position: new F(), direction: new F(), color: new Ce(), distance: 0, coneCos: 0, penumbraCos: 0, decay: 0 };
          break;
        case "PointLight":
          t = { position: new F(), color: new Ce(), distance: 0, decay: 0 };
          break;
        case "HemisphereLight":
          t = { direction: new F(), skyColor: new Ce(), groundColor: new Ce() };
          break;
        case "RectAreaLight":
          t = { color: new Ce(), position: new F(), halfWidth: new F(), halfHeight: new F() };
          break;
      }
      return i[e.id] = t, t;
    } };
  }
  function Eg() {
    let i = {};
    return { get: function(e) {
      if (i[e.id] !== void 0) return i[e.id];
      let t;
      switch (e.type) {
        case "DirectionalLight":
          t = { shadowIntensity: 1, shadowBias: 0, shadowNormalBias: 0, shadowRadius: 1, shadowMapSize: new He() };
          break;
        case "SpotLight":
          t = { shadowIntensity: 1, shadowBias: 0, shadowNormalBias: 0, shadowRadius: 1, shadowMapSize: new He() };
          break;
        case "PointLight":
          t = { shadowIntensity: 1, shadowBias: 0, shadowNormalBias: 0, shadowRadius: 1, shadowMapSize: new He(), shadowCameraNear: 1, shadowCameraFar: 1e3 };
          break;
      }
      return i[e.id] = t, t;
    } };
  }
  var Ag = 0;
  function Rg(i, e) {
    return (e.castShadow ? 2 : 0) - (i.castShadow ? 2 : 0) + (e.map ? 1 : 0) - (i.map ? 1 : 0);
  }
  function Cg(i) {
    let e = new Tg(), t = Eg(), n = { version: 0, hash: { directionalLength: -1, pointLength: -1, spotLength: -1, rectAreaLength: -1, hemiLength: -1, numDirectionalShadows: -1, numPointShadows: -1, numSpotShadows: -1, numSpotMaps: -1, numLightProbes: -1 }, ambient: [0, 0, 0], probe: [], directional: [], directionalShadow: [], directionalShadowMap: [], directionalShadowMatrix: [], spot: [], spotLightMap: [],
    spotShadow: [], spotShadowMap: [], spotLightMatrix: [], rectArea: [], rectAreaLTC1: null, rectAreaLTC2: null, point: [], pointShadow: [], pointShadowMap: [], pointShadowMatrix: [], hemi: [], numSpotLightShadowsWithMaps: 0, numLightProbes: 0 };
    for (let l = 0; l < 9; l++) n.probe.push(new F());
    let s = new F(), r = new st(), a = new st();
    function o(l) {
      let h = 0, u = 0, d = 0;
      for (let x = 0; x < 9; x++) n.probe[x].set(0, 0, 0);
      let f = 0, g = 0, _ = 0, m = 0, p = 0, T = 0, v = 0, S = 0, C = 0, R = 0, w = 0;
      l.sort(Rg);
      for (let x = 0, M = l.length; x < M; x++) {
        let P = l[x], N = P.color, O = P.intensity, V = P.distance, X = P.shadow && P.shadow.map ? P.shadow.map.texture : null;
        if (P.isAmbientLight) h += N.r * O, u += N.g * O, d += N.b * O;
        else if (P.isLightProbe) {
          for (let G = 0; G < 9; G++) n.probe[G].addScaledVector(P.sh.coefficients[G], O);
          w++;
        } else if (P.isDirectionalLight) {
          let G = e.get(P);
          if (G.color.copy(P.color).multiplyScalar(P.intensity), P.castShadow) {
            let ie = P.shadow, H = t.get(P);
            H.shadowIntensity = ie.intensity, H.shadowBias = ie.bias, H.shadowNormalBias = ie.normalBias, H.shadowRadius = ie.radius, H.shadowMapSize = ie.mapSize, n.directionalShadow[f] = H, n.directionalShadowMap[f] = X, n.directionalShadowMatrix[f] = P.shadow.matrix, T++;
          }
          n.directional[f] = G, f++;
        } else if (P.isSpotLight) {
          let G = e.get(P);
          G.position.setFromMatrixPosition(P.matrixWorld), G.color.copy(N).multiplyScalar(O), G.distance = V, G.coneCos = Math.cos(P.angle), G.penumbraCos = Math.cos(P.angle * (1 - P.penumbra)), G.decay = P.decay, n.spot[_] = G;
          let ie = P.shadow;
          if (P.map && (n.spotLightMap[C] = P.map, C++, ie.updateMatrices(P), P.castShadow && R++), n.spotLightMatrix[_] = ie.matrix, P.castShadow) {
            let H = t.get(P);
            H.shadowIntensity = ie.intensity, H.shadowBias = ie.bias, H.shadowNormalBias = ie.normalBias, H.shadowRadius = ie.radius, H.shadowMapSize = ie.mapSize, n.spotShadow[_] = H, n.spotShadowMap[_] = X, S++;
          }
          _++;
        } else if (P.isRectAreaLight) {
          let G = e.get(P);
          G.color.copy(N).multiplyScalar(O), G.halfWidth.set(P.width * 0.5, 0, 0), G.halfHeight.set(0, P.height * 0.5, 0), n.rectArea[m] = G, m++;
        } else if (P.isPointLight) {
          let G = e.get(P);
          if (G.color.copy(P.color).multiplyScalar(P.intensity), G.distance = P.distance, G.decay = P.decay, P.castShadow) {
            let ie = P.shadow, H = t.get(P);
            H.shadowIntensity = ie.intensity, H.shadowBias = ie.bias, H.shadowNormalBias = ie.normalBias, H.shadowRadius = ie.radius, H.shadowMapSize = ie.mapSize, H.shadowCameraNear = ie.camera.near, H.shadowCameraFar = ie.camera.far, n.pointShadow[g] = H, n.pointShadowMap[g] = X, n.pointShadowMatrix[g] = P.shadow.matrix, v++;
          }
          n.point[g] = G, g++;
        } else if (P.isHemisphereLight) {
          let G = e.get(P);
          G.skyColor.copy(P.color).multiplyScalar(O), G.groundColor.copy(P.groundColor).multiplyScalar(O), n.hemi[p] = G, p++;
        }
      }
      m > 0 && (i.has("OES_texture_float_linear") === true ? (n.rectAreaLTC1 = oe.LTC_FLOAT_1, n.rectAreaLTC2 = oe.LTC_FLOAT_2) : (n.rectAreaLTC1 = oe.LTC_HALF_1, n.rectAreaLTC2 = oe.LTC_HALF_2)), n.ambient[0] = h, n.ambient[1] = u, n.ambient[2] = d;
      let E = n.hash;
      (E.directionalLength !== f || E.pointLength !== g || E.spotLength !== _ || E.rectAreaLength !== m || E.hemiLength !== p || E.numDirectionalShadows !== T || E.numPointShadows !== v || E.numSpotShadows !== S || E.numSpotMaps !== C || E.numLightProbes !== w) && (n.directional.length = f, n.spot.length = _, n.rectArea.length = m, n.point.length = g, n.hemi.length = p, n.directionalShadow.length =
      T, n.directionalShadowMap.length = T, n.pointShadow.length = v, n.pointShadowMap.length = v, n.spotShadow.length = S, n.spotShadowMap.length = S, n.directionalShadowMatrix.length = T, n.pointShadowMatrix.length = v, n.spotLightMatrix.length = S + C - R, n.spotLightMap.length = C, n.numSpotLightShadowsWithMaps = R, n.numLightProbes = w, E.directionalLength = f, E.pointLength = g, E.spotLength =
      _, E.rectAreaLength = m, E.hemiLength = p, E.numDirectionalShadows = T, E.numPointShadows = v, E.numSpotShadows = S, E.numSpotMaps = C, E.numLightProbes = w, n.version = Ag++);
    }
    function c(l, h) {
      let u = 0, d = 0, f = 0, g = 0, _ = 0, m = h.matrixWorldInverse;
      for (let p = 0, T = l.length; p < T; p++) {
        let v = l[p];
        if (v.isDirectionalLight) {
          let S = n.directional[u];
          S.direction.setFromMatrixPosition(v.matrixWorld), s.setFromMatrixPosition(v.target.matrixWorld), S.direction.sub(s), S.direction.transformDirection(m), u++;
        } else if (v.isSpotLight) {
          let S = n.spot[f];
          S.position.setFromMatrixPosition(v.matrixWorld), S.position.applyMatrix4(m), S.direction.setFromMatrixPosition(v.matrixWorld), s.setFromMatrixPosition(v.target.matrixWorld), S.direction.sub(s), S.direction.transformDirection(m), f++;
        } else if (v.isRectAreaLight) {
          let S = n.rectArea[g];
          S.position.setFromMatrixPosition(v.matrixWorld), S.position.applyMatrix4(m), a.identity(), r.copy(v.matrixWorld), r.premultiply(m), a.extractRotation(r), S.halfWidth.set(v.width * 0.5, 0, 0), S.halfHeight.set(0, v.height * 0.5, 0), S.halfWidth.applyMatrix4(a), S.halfHeight.applyMatrix4(a), g++;
        } else if (v.isPointLight) {
          let S = n.point[d];
          S.position.setFromMatrixPosition(v.matrixWorld), S.position.applyMatrix4(m), d++;
        } else if (v.isHemisphereLight) {
          let S = n.hemi[_];
          S.direction.setFromMatrixPosition(v.matrixWorld), S.direction.transformDirection(m), _++;
        }
      }
    }
    return { setup: o, setupView: c, state: n };
  }
  function Yu(i) {
    let e = new Cg(i), t = [], n = [];
    function s(h) {
      l.camera = h, t.length = 0, n.length = 0;
    }
    function r(h) {
      t.push(h);
    }
    function a(h) {
      n.push(h);
    }
    function o() {
      e.setup(t);
    }
    function c(h) {
      e.setupView(t, h);
    }
    let l = { lightsArray: t, shadowsArray: n, camera: null, lights: e, transmissionRenderTarget: {} };
    return { init: s, state: l, setupLights: o, setupLightsView: c, pushLight: r, pushShadow: a };
  }
  function Ig(i) {
    let e = /* @__PURE__ */ new WeakMap();
    function t(s, r = 0) {
      let a = e.get(s), o;
      return a === void 0 ? (o = new Yu(i), e.set(s, [o])) : r >= a.length ? (o = new Yu(i), a.push(o)) : o = a[r], o;
    }
    function n() {
      e = /* @__PURE__ */ new WeakMap();
    }
    return { get: t, dispose: n };
  }
  var Pg = `void main() {
	gl_Position = vec4( position, 1.0 );
}`, Lg = `uniform sampler2D shadow_pass;
uniform vec2 resolution;
uniform float radius;
#include <packing>
void main() {
	const float samples = float( VSM_SAMPLES );
	float mean = 0.0;
	float squared_mean = 0.0;
	float uvStride = samples <= 1.0 ? 0.0 : 2.0 / ( samples - 1.0 );
	float uvStart = samples <= 1.0 ? 0.0 : - 1.0;
	for ( float i = 0.0; i < samples; i ++ ) {
		float uvOffset = uvStart + i * uvStride;
		#ifdef HORIZONTAL_PASS
			vec2 distribution = unpackRGBATo2Half( texture2D( shadow_pass, ( gl_FragCoord.xy + vec2( uvOffset, 0.0 ) * radius ) / resolution ) );
			mean += distribution.x;
			squared_mean += distribution.y * distribution.y + distribution.x * distribution.x;
		#else
			float depth = unpackRGBAToDepth( texture2D( shadow_pass, ( gl_FragCoord.xy + vec2( 0.0, uvOffset ) * radius ) / resolution ) );
			mean += depth;
			squared_mean += depth * depth;
		#endif
	}
	mean = mean / samples;
	squared_mean = squared_mean / samples;
	float std_dev = sqrt( squared_mean - mean * mean );
	gl_FragColor = pack2HalfToRGBA( vec2( mean, std_dev ) );
}`;
  function Dg(i, e, t) {
    let n = new Ms(), s = new He(), r = new He(), a = new _t(), o = new Pa({ depthPacking: du }), c = new La(), l = {}, h = t.maxTextureSize, u = { [Mn]: Ht, [Ht]: Mn, [Gt]: Gt }, d = new Tn({ defines: { VSM_SAMPLES: 8 }, uniforms: { shadow_pass: { value: null }, resolution: { value: new He() }, radius: { value: 4 } }, vertexShader: Pg, fragmentShader: Lg }), f = d.clone();
    f.defines.HORIZONTAL_PASS = 1;
    let g = new Jt();
    g.setAttribute("position", new Yt(new Float32Array([-1, -1, 0.5, 3, -1, 0.5, -1, 3, 0.5]), 3));
    let _ = new yt(g, d), m = this;
    this.enabled = false, this.autoUpdate = true, this.needsUpdate = false, this.type = Jl;
    let p = this.type;
    this.render = function(R, w, E) {
      if (m.enabled === false || m.autoUpdate === false && m.needsUpdate === false || R.length === 0) return;
      let x = i.getRenderTarget(), M = i.getActiveCubeFace(), P = i.getActiveMipmapLevel(), N = i.state;
      N.setBlending(ii), N.buffers.depth.getReversed() === true ? N.buffers.color.setClear(0, 0, 0, 0) : N.buffers.color.setClear(1, 1, 1, 1), N.buffers.depth.setTest(true), N.setScissorTest(false);
      let O = p !== kn && this.type === kn, V = p === kn && this.type !== kn;
      for (let X = 0, G = R.length; X < G; X++) {
        let ie = R[X], H = ie.shadow;
        if (H === void 0) {
          console.warn("THREE.WebGLShadowMap:", ie, "has no shadow.");
          continue;
        }
        if (H.autoUpdate === false && H.needsUpdate === false) continue;
        s.copy(H.mapSize);
        let se = H.getFrameExtents();
        if (s.multiply(se), r.copy(H.mapSize), (s.x > h || s.y > h) && (s.x > h && (r.x = Math.floor(h / se.x), s.x = r.x * se.x, H.mapSize.x = r.x), s.y > h && (r.y = Math.floor(h / se.y), s.y = r.y * se.y, H.mapSize.y = r.y)), H.map === null || O === true || V === true) {
          let ge = this.type !== kn ? { minFilter: Zt, magFilter: Zt } : {};
          H.map !== null && H.map.dispose(), H.map = new On(s.x, s.y, ge), H.map.texture.name = ie.name + ".shadowMap", H.camera.updateProjectionMatrix();
        }
        i.setRenderTarget(H.map), i.clear();
        let ue = H.getViewportCount();
        for (let ge = 0; ge < ue; ge++) {
          let Ne = H.getViewport(ge);
          a.set(r.x * Ne.x, r.y * Ne.y, r.x * Ne.z, r.y * Ne.w), N.viewport(a), H.updateMatrices(ie, ge), n = H.getFrustum(), S(w, E, H.camera, ie, this.type);
        }
        H.isPointLightShadow !== true && this.type === kn && T(H, E), H.needsUpdate = false;
      }
      p = this.type, m.needsUpdate = false, i.setRenderTarget(x, M, P);
    };
    function T(R, w) {
      let E = e.update(_);
      d.defines.VSM_SAMPLES !== R.blurSamples && (d.defines.VSM_SAMPLES = R.blurSamples, f.defines.VSM_SAMPLES = R.blurSamples, d.needsUpdate = true, f.needsUpdate = true), R.mapPass === null && (R.mapPass = new On(s.x, s.y)), d.uniforms.shadow_pass.value = R.map.texture, d.uniforms.resolution.value = R.mapSize, d.uniforms.radius.value = R.radius, i.setRenderTarget(R.mapPass), i.clear(), i.renderBufferDirect(
      w, null, E, d, _, null), f.uniforms.shadow_pass.value = R.mapPass.texture, f.uniforms.resolution.value = R.mapSize, f.uniforms.radius.value = R.radius, i.setRenderTarget(R.map), i.clear(), i.renderBufferDirect(w, null, E, f, _, null);
    }
    function v(R, w, E, x) {
      let M = null, P = E.isPointLight === true ? R.customDistanceMaterial : R.customDepthMaterial;
      if (P !== void 0) M = P;
      else if (M = E.isPointLight === true ? c : o, i.localClippingEnabled && w.clipShadows === true && Array.isArray(w.clippingPlanes) && w.clippingPlanes.length !== 0 || w.displacementMap && w.displacementScale !== 0 || w.alphaMap && w.alphaTest > 0 || w.map && w.alphaTest > 0 || w.alphaToCoverage === true) {
        let N = M.uuid, O = w.uuid, V = l[N];
        V === void 0 && (V = {}, l[N] = V);
        let X = V[O];
        X === void 0 && (X = M.clone(), V[O] = X, w.addEventListener("dispose", C)), M = X;
      }
      if (M.visible = w.visible, M.wireframe = w.wireframe, x === kn ? M.side = w.shadowSide !== null ? w.shadowSide : w.side : M.side = w.shadowSide !== null ? w.shadowSide : u[w.side], M.alphaMap = w.alphaMap, M.alphaTest = w.alphaToCoverage === true ? 0.5 : w.alphaTest, M.map = w.map, M.clipShadows = w.clipShadows, M.clippingPlanes = w.clippingPlanes, M.clipIntersection = w.clipIntersection, M.
      displacementMap = w.displacementMap, M.displacementScale = w.displacementScale, M.displacementBias = w.displacementBias, M.wireframeLinewidth = w.wireframeLinewidth, M.linewidth = w.linewidth, E.isPointLight === true && M.isMeshDistanceMaterial === true) {
        let N = i.properties.get(M);
        N.light = E;
      }
      return M;
    }
    function S(R, w, E, x, M) {
      if (R.visible === false) return;
      if (R.layers.test(w.layers) && (R.isMesh || R.isLine || R.isPoints) && (R.castShadow || R.receiveShadow && M === kn) && (!R.frustumCulled || n.intersectsObject(R))) {
        R.modelViewMatrix.multiplyMatrices(E.matrixWorldInverse, R.matrixWorld);
        let O = e.update(R), V = R.material;
        if (Array.isArray(V)) {
          let X = O.groups;
          for (let G = 0, ie = X.length; G < ie; G++) {
            let H = X[G], se = V[H.materialIndex];
            if (se && se.visible) {
              let ue = v(R, se, x, M);
              R.onBeforeShadow(i, R, w, E, O, ue, H), i.renderBufferDirect(E, null, O, ue, R, H), R.onAfterShadow(i, R, w, E, O, ue, H);
            }
          }
        } else if (V.visible) {
          let X = v(R, V, x, M);
          R.onBeforeShadow(i, R, w, E, O, X, null), i.renderBufferDirect(E, null, O, X, R, null), R.onAfterShadow(i, R, w, E, O, X, null);
        }
      }
      let N = R.children;
      for (let O = 0, V = N.length; O < V; O++) S(N[O], w, E, x, M);
    }
    function C(R) {
      R.target.removeEventListener("dispose", C);
      for (let E in l) {
        let x = l[E], M = R.target.uuid;
        M in x && (x[M].dispose(), delete x[M]);
      }
    }
  }
  var Ug = { [Ga]: Wa, [Xa]: Ya, [qa]: Za, [Oi]: $a, [Wa]: Ga, [Ya]: Xa, [Za]: qa, [$a]: Oi };
  function Ng(i, e) {
    function t() {
      let L = false, ne = new _t(), ae = null, fe = new _t(0, 0, 0, 0);
      return { setMask: function(Q) {
        ae !== Q && !L && (i.colorMask(Q, Q, Q, Q), ae = Q);
      }, setLocked: function(Q) {
        L = Q;
      }, setClear: function(Q, J, _e, Ue, lt) {
        lt === true && (Q *= Ue, J *= Ue, _e *= Ue), ne.set(Q, J, _e, Ue), fe.equals(ne) === false && (i.clearColor(Q, J, _e, Ue), fe.copy(ne));
      }, reset: function() {
        L = false, ae = null, fe.set(-1, 0, 0, 0);
      } };
    }
    function n() {
      let L = false, ne = false, ae = null, fe = null, Q = null;
      return { setReversed: function(J) {
        if (ne !== J) {
          let _e = e.get("EXT_clip_control");
          J ? _e.clipControlEXT(_e.LOWER_LEFT_EXT, _e.ZERO_TO_ONE_EXT) : _e.clipControlEXT(_e.LOWER_LEFT_EXT, _e.NEGATIVE_ONE_TO_ONE_EXT), ne = J;
          let Ue = Q;
          Q = null, this.setClear(Ue);
        }
      }, getReversed: function() {
        return ne;
      }, setTest: function(J) {
        J ? j(i.DEPTH_TEST) : pe(i.DEPTH_TEST);
      }, setMask: function(J) {
        ae !== J && !L && (i.depthMask(J), ae = J);
      }, setFunc: function(J) {
        if (ne && (J = Ug[J]), fe !== J) {
          switch (J) {
            case Ga:
              i.depthFunc(i.NEVER);
              break;
            case Wa:
              i.depthFunc(i.ALWAYS);
              break;
            case Xa:
              i.depthFunc(i.LESS);
              break;
            case Oi:
              i.depthFunc(i.LEQUAL);
              break;
            case qa:
              i.depthFunc(i.EQUAL);
              break;
            case $a:
              i.depthFunc(i.GEQUAL);
              break;
            case Ya:
              i.depthFunc(i.GREATER);
              break;
            case Za:
              i.depthFunc(i.NOTEQUAL);
              break;
            default:
              i.depthFunc(i.LEQUAL);
          }
          fe = J;
        }
      }, setLocked: function(J) {
        L = J;
      }, setClear: function(J) {
        Q !== J && (ne && (J = 1 - J), i.clearDepth(J), Q = J);
      }, reset: function() {
        L = false, ae = null, fe = null, Q = null, ne = false;
      } };
    }
    function s() {
      let L = false, ne = null, ae = null, fe = null, Q = null, J = null, _e = null, Ue = null, lt = null;
      return { setTest: function(et) {
        L || (et ? j(i.STENCIL_TEST) : pe(i.STENCIL_TEST));
      }, setMask: function(et) {
        ne !== et && !L && (i.stencilMask(et), ne = et);
      }, setFunc: function(et, qn, Nn) {
        (ae !== et || fe !== qn || Q !== Nn) && (i.stencilFunc(et, qn, Nn), ae = et, fe = qn, Q = Nn);
      }, setOp: function(et, qn, Nn) {
        (J !== et || _e !== qn || Ue !== Nn) && (i.stencilOp(et, qn, Nn), J = et, _e = qn, Ue = Nn);
      }, setLocked: function(et) {
        L = et;
      }, setClear: function(et) {
        lt !== et && (i.clearStencil(et), lt = et);
      }, reset: function() {
        L = false, ne = null, ae = null, fe = null, Q = null, J = null, _e = null, Ue = null, lt = null;
      } };
    }
    let r = new t(), a = new n(), o = new s(), c = /* @__PURE__ */ new WeakMap(), l = /* @__PURE__ */ new WeakMap(), h = {}, u = {}, d = /* @__PURE__ */ new WeakMap(), f = [], g = null, _ = false, m = null, p = null, T = null, v = null, S = null, C = null, R = null, w = new Ce(0, 0, 0), E = 0, x = false, M = null, P = null, N = null, O = null, V = null, X = i.getParameter(i.MAX_COMBINED_TEXTURE_IMAGE_UNITS),
    G = false, ie = 0, H = i.getParameter(i.VERSION);
    H.indexOf("WebGL") !== -1 ? (ie = parseFloat(/^WebGL (\d)/.exec(H)[1]), G = ie >= 1) : H.indexOf("OpenGL ES") !== -1 && (ie = parseFloat(/^OpenGL ES (\d)/.exec(H)[1]), G = ie >= 2);
    let se = null, ue = {}, ge = i.getParameter(i.SCISSOR_BOX), Ne = i.getParameter(i.VIEWPORT), Ke = new _t().fromArray(ge), ot = new _t().fromArray(Ne);
    function Qe(L, ne, ae, fe) {
      let Q = new Uint8Array(4), J = i.createTexture();
      i.bindTexture(L, J), i.texParameteri(L, i.TEXTURE_MIN_FILTER, i.NEAREST), i.texParameteri(L, i.TEXTURE_MAG_FILTER, i.NEAREST);
      for (let _e = 0; _e < ae; _e++) L === i.TEXTURE_3D || L === i.TEXTURE_2D_ARRAY ? i.texImage3D(ne, 0, i.RGBA, 1, 1, fe, 0, i.RGBA, i.UNSIGNED_BYTE, Q) : i.texImage2D(ne + _e, 0, i.RGBA, 1, 1, 0, i.RGBA, i.UNSIGNED_BYTE, Q);
      return J;
    }
    let Z = {};
    Z[i.TEXTURE_2D] = Qe(i.TEXTURE_2D, i.TEXTURE_2D, 1), Z[i.TEXTURE_CUBE_MAP] = Qe(i.TEXTURE_CUBE_MAP, i.TEXTURE_CUBE_MAP_POSITIVE_X, 6), Z[i.TEXTURE_2D_ARRAY] = Qe(i.TEXTURE_2D_ARRAY, i.TEXTURE_2D_ARRAY, 1, 1), Z[i.TEXTURE_3D] = Qe(i.TEXTURE_3D, i.TEXTURE_3D, 1, 1), r.setClear(0, 0, 0, 1), a.setClear(1), o.setClear(0), j(i.DEPTH_TEST), a.setFunc(Oi), Ie(false), ve(Zl), j(i.CULL_FACE), ft(ii);
    function j(L) {
      h[L] !== true && (i.enable(L), h[L] = true);
    }
    function pe(L) {
      h[L] !== false && (i.disable(L), h[L] = false);
    }
    function De(L, ne) {
      return u[L] !== ne ? (i.bindFramebuffer(L, ne), u[L] = ne, L === i.DRAW_FRAMEBUFFER && (u[i.FRAMEBUFFER] = ne), L === i.FRAMEBUFFER && (u[i.DRAW_FRAMEBUFFER] = ne), true) : false;
    }
    function we(L, ne) {
      let ae = f, fe = false;
      if (L) {
        ae = d.get(ne), ae === void 0 && (ae = [], d.set(ne, ae));
        let Q = L.textures;
        if (ae.length !== Q.length || ae[0] !== i.COLOR_ATTACHMENT0) {
          for (let J = 0, _e = Q.length; J < _e; J++) ae[J] = i.COLOR_ATTACHMENT0 + J;
          ae.length = Q.length, fe = true;
        }
      } else ae[0] !== i.BACK && (ae[0] = i.BACK, fe = true);
      fe && i.drawBuffers(ae);
    }
    function $e(L) {
      return g !== L ? (i.useProgram(L), g = L, true) : false;
    }
    let Lt = { [xi]: i.FUNC_ADD, [Bh]: i.FUNC_SUBTRACT, [kh]: i.FUNC_REVERSE_SUBTRACT };
    Lt[zh] = i.MIN, Lt[Vh] = i.MAX;
    let I = { [Hh]: i.ZERO, [Gh]: i.ONE, [Wh]: i.SRC_COLOR, [va]: i.SRC_ALPHA, [Jh]: i.SRC_ALPHA_SATURATE, [Yh]: i.DST_COLOR, [qh]: i.DST_ALPHA, [Xh]: i.ONE_MINUS_SRC_COLOR, [ya]: i.ONE_MINUS_SRC_ALPHA, [Zh]: i.ONE_MINUS_DST_COLOR, [$h]: i.ONE_MINUS_DST_ALPHA, [Kh]: i.CONSTANT_COLOR, [jh]: i.ONE_MINUS_CONSTANT_COLOR, [Qh]: i.CONSTANT_ALPHA, [eu]: i.ONE_MINUS_CONSTANT_ALPHA };
    function ft(L, ne, ae, fe, Q, J, _e, Ue, lt, et) {
      if (L === ii) {
        _ === true && (pe(i.BLEND), _ = false);
        return;
      }
      if (_ === false && (j(i.BLEND), _ = true), L !== Oh) {
        if (L !== m || et !== x) {
          if ((p !== xi || S !== xi) && (i.blendEquation(i.FUNC_ADD), p = xi, S = xi), et) switch (L) {
            case Qn:
              i.blendFuncSeparate(i.ONE, i.ONE_MINUS_SRC_ALPHA, i.ONE, i.ONE_MINUS_SRC_ALPHA);
              break;
            case Ts:
              i.blendFunc(i.ONE, i.ONE);
              break;
            case Kl:
              i.blendFuncSeparate(i.ZERO, i.ONE_MINUS_SRC_COLOR, i.ZERO, i.ONE);
              break;
            case jl:
              i.blendFuncSeparate(i.DST_COLOR, i.ONE_MINUS_SRC_ALPHA, i.ZERO, i.ONE);
              break;
            default:
              console.error("THREE.WebGLState: Invalid blending: ", L);
              break;
          }
          else switch (L) {
            case Qn:
              i.blendFuncSeparate(i.SRC_ALPHA, i.ONE_MINUS_SRC_ALPHA, i.ONE, i.ONE_MINUS_SRC_ALPHA);
              break;
            case Ts:
              i.blendFuncSeparate(i.SRC_ALPHA, i.ONE, i.ONE, i.ONE);
              break;
            case Kl:
              console.error("THREE.WebGLState: SubtractiveBlending requires material.premultipliedAlpha = true");
              break;
            case jl:
              console.error("THREE.WebGLState: MultiplyBlending requires material.premultipliedAlpha = true");
              break;
            default:
              console.error("THREE.WebGLState: Invalid blending: ", L);
              break;
          }
          T = null, v = null, C = null, R = null, w.set(0, 0, 0), E = 0, m = L, x = et;
        }
        return;
      }
      Q = Q || ne, J = J || ae, _e = _e || fe, (ne !== p || Q !== S) && (i.blendEquationSeparate(Lt[ne], Lt[Q]), p = ne, S = Q), (ae !== T || fe !== v || J !== C || _e !== R) && (i.blendFuncSeparate(I[ae], I[fe], I[J], I[_e]), T = ae, v = fe, C = J, R = _e), (Ue.equals(w) === false || lt !== E) && (i.blendColor(Ue.r, Ue.g, Ue.b, lt), w.copy(Ue), E = lt), m = L, x = false;
    }
    function Fe(L, ne) {
      L.side === Gt ? pe(i.CULL_FACE) : j(i.CULL_FACE);
      let ae = L.side === Ht;
      ne && (ae = !ae), Ie(ae), L.blending === Qn && L.transparent === false ? ft(ii) : ft(L.blending, L.blendEquation, L.blendSrc, L.blendDst, L.blendEquationAlpha, L.blendSrcAlpha, L.blendDstAlpha, L.blendColor, L.blendAlpha, L.premultipliedAlpha), a.setFunc(L.depthFunc), a.setTest(L.depthTest), a.setMask(L.depthWrite), r.setMask(L.colorWrite);
      let fe = L.stencilWrite;
      o.setTest(fe), fe && (o.setMask(L.stencilWriteMask), o.setFunc(L.stencilFunc, L.stencilRef, L.stencilFuncMask), o.setOp(L.stencilFail, L.stencilZFail, L.stencilZPass)), ye(L.polygonOffset, L.polygonOffsetFactor, L.polygonOffsetUnits), L.alphaToCoverage === true ? j(i.SAMPLE_ALPHA_TO_COVERAGE) : pe(i.SAMPLE_ALPHA_TO_COVERAGE);
    }
    function Ie(L) {
      M !== L && (L ? i.frontFace(i.CW) : i.frontFace(i.CCW), M = L);
    }
    function ve(L) {
      L !== Uh ? (j(i.CULL_FACE), L !== P && (L === Zl ? i.cullFace(i.BACK) : L === Nh ? i.cullFace(i.FRONT) : i.cullFace(i.FRONT_AND_BACK))) : pe(i.CULL_FACE), P = L;
    }
    function pt(L) {
      L !== N && (G && i.lineWidth(L), N = L);
    }
    function ye(L, ne, ae) {
      L ? (j(i.POLYGON_OFFSET_FILL), (O !== ne || V !== ae) && (i.polygonOffset(ne, ae), O = ne, V = ae)) : pe(i.POLYGON_OFFSET_FILL);
    }
    function ze(L) {
      L ? j(i.SCISSOR_TEST) : pe(i.SCISSOR_TEST);
    }
    function Et(L) {
      L === void 0 && (L = i.TEXTURE0 + X - 1), se !== L && (i.activeTexture(L), se = L);
    }
    function xt(L, ne, ae) {
      ae === void 0 && (se === null ? ae = i.TEXTURE0 + X - 1 : ae = se);
      let fe = ue[ae];
      fe === void 0 && (fe = { type: void 0, texture: void 0 }, ue[ae] = fe), (fe.type !== L || fe.texture !== ne) && (se !== ae && (i.activeTexture(ae), se = ae), i.bindTexture(L, ne || Z[L]), fe.type = L, fe.texture = ne);
    }
    function A() {
      let L = ue[se];
      L !== void 0 && L.type !== void 0 && (i.bindTexture(L.type, null), L.type = void 0, L.texture = void 0);
    }
    function y() {
      try {
        i.compressedTexImage2D(...arguments);
      } catch (L) {
        console.error("THREE.WebGLState:", L);
      }
    }
    function B() {
      try {
        i.compressedTexImage3D(...arguments);
      } catch (L) {
        console.error("THREE.WebGLState:", L);
      }
    }
    function q() {
      try {
        i.texSubImage2D(...arguments);
      } catch (L) {
        console.error("THREE.WebGLState:", L);
      }
    }
    function K() {
      try {
        i.texSubImage3D(...arguments);
      } catch (L) {
        console.error("THREE.WebGLState:", L);
      }
    }
    function W() {
      try {
        i.compressedTexSubImage2D(...arguments);
      } catch (L) {
        console.error("THREE.WebGLState:", L);
      }
    }
    function Se() {
      try {
        i.compressedTexSubImage3D(...arguments);
      } catch (L) {
        console.error("THREE.WebGLState:", L);
      }
    }
    function re() {
      try {
        i.texStorage2D(...arguments);
      } catch (L) {
        console.error("THREE.WebGLState:", L);
      }
    }
    function xe() {
      try {
        i.texStorage3D(...arguments);
      } catch (L) {
        console.error("THREE.WebGLState:", L);
      }
    }
    function be() {
      try {
        i.texImage2D(...arguments);
      } catch (L) {
        console.error("THREE.WebGLState:", L);
      }
    }
    function te() {
      try {
        i.texImage3D(...arguments);
      } catch (L) {
        console.error("THREE.WebGLState:", L);
      }
    }
    function he(L) {
      Ke.equals(L) === false && (i.scissor(L.x, L.y, L.z, L.w), Ke.copy(L));
    }
    function Re(L) {
      ot.equals(L) === false && (i.viewport(L.x, L.y, L.z, L.w), ot.copy(L));
    }
    function Me(L, ne) {
      let ae = l.get(ne);
      ae === void 0 && (ae = /* @__PURE__ */ new WeakMap(), l.set(ne, ae));
      let fe = ae.get(L);
      fe === void 0 && (fe = i.getUniformBlockIndex(ne, L.name), ae.set(L, fe));
    }
    function le(L, ne) {
      let fe = l.get(ne).get(L);
      c.get(ne) !== fe && (i.uniformBlockBinding(ne, fe, L.__bindingPointIndex), c.set(ne, fe));
    }
    function Be() {
      i.disable(i.BLEND), i.disable(i.CULL_FACE), i.disable(i.DEPTH_TEST), i.disable(i.POLYGON_OFFSET_FILL), i.disable(i.SCISSOR_TEST), i.disable(i.STENCIL_TEST), i.disable(i.SAMPLE_ALPHA_TO_COVERAGE), i.blendEquation(i.FUNC_ADD), i.blendFunc(i.ONE, i.ZERO), i.blendFuncSeparate(i.ONE, i.ZERO, i.ONE, i.ZERO), i.blendColor(0, 0, 0, 0), i.colorMask(true, true, true, true), i.clearColor(0, 0, 0, 0), i.
      depthMask(true), i.depthFunc(i.LESS), a.setReversed(false), i.clearDepth(1), i.stencilMask(4294967295), i.stencilFunc(i.ALWAYS, 0, 4294967295), i.stencilOp(i.KEEP, i.KEEP, i.KEEP), i.clearStencil(0), i.cullFace(i.BACK), i.frontFace(i.CCW), i.polygonOffset(0, 0), i.activeTexture(i.TEXTURE0), i.bindFramebuffer(i.FRAMEBUFFER, null), i.bindFramebuffer(i.DRAW_FRAMEBUFFER, null), i.bindFramebuffer(
      i.READ_FRAMEBUFFER, null), i.useProgram(null), i.lineWidth(1), i.scissor(0, 0, i.canvas.width, i.canvas.height), i.viewport(0, 0, i.canvas.width, i.canvas.height), h = {}, se = null, ue = {}, u = {}, d = /* @__PURE__ */ new WeakMap(), f = [], g = null, _ = false, m = null, p = null, T = null, v = null, S = null, C = null, R = null, w = new Ce(0, 0, 0), E = 0, x = false, M = null, P = null, N =
      null, O = null, V = null, Ke.set(0, 0, i.canvas.width, i.canvas.height), ot.set(0, 0, i.canvas.width, i.canvas.height), r.reset(), a.reset(), o.reset();
    }
    return { buffers: { color: r, depth: a, stencil: o }, enable: j, disable: pe, bindFramebuffer: De, drawBuffers: we, useProgram: $e, setBlending: ft, setMaterial: Fe, setFlipSided: Ie, setCullFace: ve, setLineWidth: pt, setPolygonOffset: ye, setScissorTest: ze, activeTexture: Et, bindTexture: xt, unbindTexture: A, compressedTexImage2D: y, compressedTexImage3D: B, texImage2D: be, texImage3D: te,
    updateUBOMapping: Me, uniformBlockBinding: le, texStorage2D: re, texStorage3D: xe, texSubImage2D: q, texSubImage3D: K, compressedTexSubImage2D: W, compressedTexSubImage3D: Se, scissor: he, viewport: Re, reset: Be };
  }
  function Fg(i, e, t, n, s, r, a) {
    let o = e.has("WEBGL_multisampled_render_to_texture") ? e.get("WEBGL_multisampled_render_to_texture") : null, c = typeof navigator > "u" ? false : /OculusBrowser/g.test(navigator.userAgent), l = new He(), h = /* @__PURE__ */ new WeakMap(), u, d = /* @__PURE__ */ new WeakMap(), f = false;
    try {
      f = typeof OffscreenCanvas < "u" && new OffscreenCanvas(1, 1).getContext("2d") !== null;
    } catch {
    }
    function g(A, y) {
      return f ? new OffscreenCanvas(A, y) : ir("canvas");
    }
    function _(A, y, B) {
      let q = 1, K = xt(A);
      if ((K.width > B || K.height > B) && (q = B / Math.max(K.width, K.height)), q < 1) if (typeof HTMLImageElement < "u" && A instanceof HTMLImageElement || typeof HTMLCanvasElement < "u" && A instanceof HTMLCanvasElement || typeof ImageBitmap < "u" && A instanceof ImageBitmap || typeof VideoFrame < "u" && A instanceof VideoFrame) {
        let W = Math.floor(q * K.width), Se = Math.floor(q * K.height);
        u === void 0 && (u = g(W, Se));
        let re = y ? g(W, Se) : u;
        return re.width = W, re.height = Se, re.getContext("2d").drawImage(A, 0, 0, W, Se), console.warn("THREE.WebGLRenderer: Texture has been resized from (" + K.width + "x" + K.height + ") to (" + W + "x" + Se + ")."), re;
      } else return "data" in A && console.warn("THREE.WebGLRenderer: Image in DataTexture is too big (" + K.width + "x" + K.height + ")."), A;
      return A;
    }
    function m(A) {
      return A.generateMipmaps;
    }
    function p(A) {
      i.generateMipmap(A);
    }
    function T(A) {
      return A.isWebGLCubeRenderTarget ? i.TEXTURE_CUBE_MAP : A.isWebGL3DRenderTarget ? i.TEXTURE_3D : A.isWebGLArrayRenderTarget || A.isCompressedArrayTexture ? i.TEXTURE_2D_ARRAY : i.TEXTURE_2D;
    }
    function v(A, y, B, q, K = false) {
      if (A !== null) {
        if (i[A] !== void 0) return i[A];
        console.warn("THREE.WebGLRenderer: Attempt to use non-existing WebGL internal format '" + A + "'");
      }
      let W = y;
      if (y === i.RED && (B === i.FLOAT && (W = i.R32F), B === i.HALF_FLOAT && (W = i.R16F), B === i.UNSIGNED_BYTE && (W = i.R8)), y === i.RED_INTEGER && (B === i.UNSIGNED_BYTE && (W = i.R8UI), B === i.UNSIGNED_SHORT && (W = i.R16UI), B === i.UNSIGNED_INT && (W = i.R32UI), B === i.BYTE && (W = i.R8I), B === i.SHORT && (W = i.R16I), B === i.INT && (W = i.R32I)), y === i.RG && (B === i.FLOAT && (W =
      i.RG32F), B === i.HALF_FLOAT && (W = i.RG16F), B === i.UNSIGNED_BYTE && (W = i.RG8)), y === i.RG_INTEGER && (B === i.UNSIGNED_BYTE && (W = i.RG8UI), B === i.UNSIGNED_SHORT && (W = i.RG16UI), B === i.UNSIGNED_INT && (W = i.RG32UI), B === i.BYTE && (W = i.RG8I), B === i.SHORT && (W = i.RG16I), B === i.INT && (W = i.RG32I)), y === i.RGB_INTEGER && (B === i.UNSIGNED_BYTE && (W = i.RGB8UI), B ===
      i.UNSIGNED_SHORT && (W = i.RGB16UI), B === i.UNSIGNED_INT && (W = i.RGB32UI), B === i.BYTE && (W = i.RGB8I), B === i.SHORT && (W = i.RGB16I), B === i.INT && (W = i.RGB32I)), y === i.RGBA_INTEGER && (B === i.UNSIGNED_BYTE && (W = i.RGBA8UI), B === i.UNSIGNED_SHORT && (W = i.RGBA16UI), B === i.UNSIGNED_INT && (W = i.RGBA32UI), B === i.BYTE && (W = i.RGBA8I), B === i.SHORT && (W = i.RGBA16I), B ===
      i.INT && (W = i.RGBA32I)), y === i.RGB && (B === i.UNSIGNED_INT_5_9_9_9_REV && (W = i.RGB9_E5), B === i.UNSIGNED_INT_10F_11F_11F_REV && (W = i.R11F_G11F_B10F)), y === i.RGBA) {
        let Se = K ? tr : Ye.getTransfer(q);
        B === i.FLOAT && (W = i.RGBA32F), B === i.HALF_FLOAT && (W = i.RGBA16F), B === i.UNSIGNED_BYTE && (W = Se === nt ? i.SRGB8_ALPHA8 : i.RGBA8), B === i.UNSIGNED_SHORT_4_4_4_4 && (W = i.RGBA4), B === i.UNSIGNED_SHORT_5_5_5_1 && (W = i.RGB5_A1);
      }
      return (W === i.R16F || W === i.R32F || W === i.RG16F || W === i.RG32F || W === i.RGBA16F || W === i.RGBA32F) && e.get("EXT_color_buffer_float"), W;
    }
    function S(A, y) {
      let B;
      return A ? y === null || y === wi || y === Rs ? B = i.DEPTH24_STENCIL8 : y === An ? B = i.DEPTH32F_STENCIL8 : y === Es && (B = i.DEPTH24_STENCIL8, console.warn("DepthTexture: 16 bit depth attachment is not supported with stencil. Using 24-bit attachment.")) : y === null || y === wi || y === Rs ? B = i.DEPTH_COMPONENT24 : y === An ? B = i.DEPTH_COMPONENT32F : y === Es && (B = i.DEPTH_COMPONENT16),
      B;
    }
    function C(A, y) {
      return m(A) === true || A.isFramebufferTexture && A.minFilter !== Zt && A.minFilter !== Sn ? Math.log2(Math.max(y.width, y.height)) + 1 : A.mipmaps !== void 0 && A.mipmaps.length > 0 ? A.mipmaps.length : A.isCompressedTexture && Array.isArray(A.image) ? y.mipmaps.length : 1;
    }
    function R(A) {
      let y = A.target;
      y.removeEventListener("dispose", R), E(y), y.isVideoTexture && h.delete(y);
    }
    function w(A) {
      let y = A.target;
      y.removeEventListener("dispose", w), M(y);
    }
    function E(A) {
      let y = n.get(A);
      if (y.__webglInit === void 0) return;
      let B = A.source, q = d.get(B);
      if (q) {
        let K = q[y.__cacheKey];
        K.usedTimes--, K.usedTimes === 0 && x(A), Object.keys(q).length === 0 && d.delete(B);
      }
      n.remove(A);
    }
    function x(A) {
      let y = n.get(A);
      i.deleteTexture(y.__webglTexture);
      let B = A.source, q = d.get(B);
      delete q[y.__cacheKey], a.memory.textures--;
    }
    function M(A) {
      let y = n.get(A);
      if (A.depthTexture && (A.depthTexture.dispose(), n.remove(A.depthTexture)), A.isWebGLCubeRenderTarget) for (let q = 0; q < 6; q++) {
        if (Array.isArray(y.__webglFramebuffer[q])) for (let K = 0; K < y.__webglFramebuffer[q].length; K++) i.deleteFramebuffer(y.__webglFramebuffer[q][K]);
        else i.deleteFramebuffer(y.__webglFramebuffer[q]);
        y.__webglDepthbuffer && i.deleteRenderbuffer(y.__webglDepthbuffer[q]);
      }
      else {
        if (Array.isArray(y.__webglFramebuffer)) for (let q = 0; q < y.__webglFramebuffer.length; q++) i.deleteFramebuffer(y.__webglFramebuffer[q]);
        else i.deleteFramebuffer(y.__webglFramebuffer);
        if (y.__webglDepthbuffer && i.deleteRenderbuffer(y.__webglDepthbuffer), y.__webglMultisampledFramebuffer && i.deleteFramebuffer(y.__webglMultisampledFramebuffer), y.__webglColorRenderbuffer) for (let q = 0; q < y.__webglColorRenderbuffer.length; q++) y.__webglColorRenderbuffer[q] && i.deleteRenderbuffer(y.__webglColorRenderbuffer[q]);
        y.__webglDepthRenderbuffer && i.deleteRenderbuffer(y.__webglDepthRenderbuffer);
      }
      let B = A.textures;
      for (let q = 0, K = B.length; q < K; q++) {
        let W = n.get(B[q]);
        W.__webglTexture && (i.deleteTexture(W.__webglTexture), a.memory.textures--), n.remove(B[q]);
      }
      n.remove(A);
    }
    let P = 0;
    function N() {
      P = 0;
    }
    function O() {
      let A = P;
      return A >= s.maxTextures && console.warn("THREE.WebGLTextures: Trying to use " + A + " texture units while this GPU supports only " + s.maxTextures), P += 1, A;
    }
    function V(A) {
      let y = [];
      return y.push(A.wrapS), y.push(A.wrapT), y.push(A.wrapR || 0), y.push(A.magFilter), y.push(A.minFilter), y.push(A.anisotropy), y.push(A.internalFormat), y.push(A.format), y.push(A.type), y.push(A.generateMipmaps), y.push(A.premultiplyAlpha), y.push(A.flipY), y.push(A.unpackAlignment), y.push(A.colorSpace), y.join();
    }
    function X(A, y) {
      let B = n.get(A);
      if (A.isVideoTexture && ze(A), A.isRenderTargetTexture === false && A.isExternalTexture !== true && A.version > 0 && B.__version !== A.version) {
        let q = A.image;
        if (q === null) console.warn("THREE.WebGLRenderer: Texture marked for update but no image data found.");
        else if (q.complete === false) console.warn("THREE.WebGLRenderer: Texture marked for update but image is incomplete");
        else {
          Z(B, A, y);
          return;
        }
      } else A.isExternalTexture && (B.__webglTexture = A.sourceTexture ? A.sourceTexture : null);
      t.bindTexture(i.TEXTURE_2D, B.__webglTexture, i.TEXTURE0 + y);
    }
    function G(A, y) {
      let B = n.get(A);
      if (A.isRenderTargetTexture === false && A.version > 0 && B.__version !== A.version) {
        Z(B, A, y);
        return;
      }
      t.bindTexture(i.TEXTURE_2D_ARRAY, B.__webglTexture, i.TEXTURE0 + y);
    }
    function ie(A, y) {
      let B = n.get(A);
      if (A.isRenderTargetTexture === false && A.version > 0 && B.__version !== A.version) {
        Z(B, A, y);
        return;
      }
      t.bindTexture(i.TEXTURE_3D, B.__webglTexture, i.TEXTURE0 + y);
    }
    function H(A, y) {
      let B = n.get(A);
      if (A.version > 0 && B.__version !== A.version) {
        j(B, A, y);
        return;
      }
      t.bindTexture(i.TEXTURE_CUBE_MAP, B.__webglTexture, i.TEXTURE0 + y);
    }
    let se = { [xa]: i.REPEAT, [yi]: i.CLAMP_TO_EDGE, [ba]: i.MIRRORED_REPEAT }, ue = { [Zt]: i.NEAREST, [hu]: i.NEAREST_MIPMAP_NEAREST, [Ar]: i.NEAREST_MIPMAP_LINEAR, [Sn]: i.LINEAR, [ja]: i.LINEAR_MIPMAP_NEAREST, [Si]: i.LINEAR_MIPMAP_LINEAR }, ge = { [pu]: i.NEVER, [xu]: i.ALWAYS, [mu]: i.LESS, [oc]: i.LEQUAL, [gu]: i.EQUAL, [yu]: i.GEQUAL, [_u]: i.GREATER, [vu]: i.NOTEQUAL };
    function Ne(A, y) {
      if (y.type === An && e.has("OES_texture_float_linear") === false && (y.magFilter === Sn || y.magFilter === ja || y.magFilter === Ar || y.magFilter === Si || y.minFilter === Sn || y.minFilter === ja || y.minFilter === Ar || y.minFilter === Si) && console.warn("THREE.WebGLRenderer: Unable to use linear filtering with floating point textures. OES_texture_float_linear not supported on this devic\
e."), i.texParameteri(A, i.TEXTURE_WRAP_S, se[y.wrapS]), i.texParameteri(A, i.TEXTURE_WRAP_T, se[y.wrapT]), (A === i.TEXTURE_3D || A === i.TEXTURE_2D_ARRAY) && i.texParameteri(A, i.TEXTURE_WRAP_R, se[y.wrapR]), i.texParameteri(A, i.TEXTURE_MAG_FILTER, ue[y.magFilter]), i.texParameteri(A, i.TEXTURE_MIN_FILTER, ue[y.minFilter]), y.compareFunction && (i.texParameteri(A, i.TEXTURE_COMPARE_MODE, i.COMPARE_REF_TO_TEXTURE),
      i.texParameteri(A, i.TEXTURE_COMPARE_FUNC, ge[y.compareFunction])), e.has("EXT_texture_filter_anisotropic") === true) {
        if (y.magFilter === Zt || y.minFilter !== Ar && y.minFilter !== Si || y.type === An && e.has("OES_texture_float_linear") === false) return;
        if (y.anisotropy > 1 || n.get(y).__currentAnisotropy) {
          let B = e.get("EXT_texture_filter_anisotropic");
          i.texParameterf(A, B.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(y.anisotropy, s.getMaxAnisotropy())), n.get(y).__currentAnisotropy = y.anisotropy;
        }
      }
    }
    function Ke(A, y) {
      let B = false;
      A.__webglInit === void 0 && (A.__webglInit = true, y.addEventListener("dispose", R));
      let q = y.source, K = d.get(q);
      K === void 0 && (K = {}, d.set(q, K));
      let W = V(y);
      if (W !== A.__cacheKey) {
        K[W] === void 0 && (K[W] = { texture: i.createTexture(), usedTimes: 0 }, a.memory.textures++, B = true), K[W].usedTimes++;
        let Se = K[A.__cacheKey];
        Se !== void 0 && (K[A.__cacheKey].usedTimes--, Se.usedTimes === 0 && x(y)), A.__cacheKey = W, A.__webglTexture = K[W].texture;
      }
      return B;
    }
    function ot(A, y, B) {
      return Math.floor(Math.floor(A / B) / y);
    }
    function Qe(A, y, B, q) {
      let W = A.updateRanges;
      if (W.length === 0) t.texSubImage2D(i.TEXTURE_2D, 0, 0, 0, y.width, y.height, B, q, y.data);
      else {
        W.sort((te, he) => te.start - he.start);
        let Se = 0;
        for (let te = 1; te < W.length; te++) {
          let he = W[Se], Re = W[te], Me = he.start + he.count, le = ot(Re.start, y.width, 4), Be = ot(he.start, y.width, 4);
          Re.start <= Me + 1 && le === Be && ot(Re.start + Re.count - 1, y.width, 4) === le ? he.count = Math.max(he.count, Re.start + Re.count - he.start) : (++Se, W[Se] = Re);
        }
        W.length = Se + 1;
        let re = i.getParameter(i.UNPACK_ROW_LENGTH), xe = i.getParameter(i.UNPACK_SKIP_PIXELS), be = i.getParameter(i.UNPACK_SKIP_ROWS);
        i.pixelStorei(i.UNPACK_ROW_LENGTH, y.width);
        for (let te = 0, he = W.length; te < he; te++) {
          let Re = W[te], Me = Math.floor(Re.start / 4), le = Math.ceil(Re.count / 4), Be = Me % y.width, L = Math.floor(Me / y.width), ne = le, ae = 1;
          i.pixelStorei(i.UNPACK_SKIP_PIXELS, Be), i.pixelStorei(i.UNPACK_SKIP_ROWS, L), t.texSubImage2D(i.TEXTURE_2D, 0, Be, L, ne, ae, B, q, y.data);
        }
        A.clearUpdateRanges(), i.pixelStorei(i.UNPACK_ROW_LENGTH, re), i.pixelStorei(i.UNPACK_SKIP_PIXELS, xe), i.pixelStorei(i.UNPACK_SKIP_ROWS, be);
      }
    }
    function Z(A, y, B) {
      let q = i.TEXTURE_2D;
      (y.isDataArrayTexture || y.isCompressedArrayTexture) && (q = i.TEXTURE_2D_ARRAY), y.isData3DTexture && (q = i.TEXTURE_3D);
      let K = Ke(A, y), W = y.source;
      t.bindTexture(q, A.__webglTexture, i.TEXTURE0 + B);
      let Se = n.get(W);
      if (W.version !== Se.__version || K === true) {
        t.activeTexture(i.TEXTURE0 + B);
        let re = Ye.getPrimaries(Ye.workingColorSpace), xe = y.colorSpace === ri ? null : Ye.getPrimaries(y.colorSpace), be = y.colorSpace === ri || re === xe ? i.NONE : i.BROWSER_DEFAULT_WEBGL;
        i.pixelStorei(i.UNPACK_FLIP_Y_WEBGL, y.flipY), i.pixelStorei(i.UNPACK_PREMULTIPLY_ALPHA_WEBGL, y.premultiplyAlpha), i.pixelStorei(i.UNPACK_ALIGNMENT, y.unpackAlignment), i.pixelStorei(i.UNPACK_COLORSPACE_CONVERSION_WEBGL, be);
        let te = _(y.image, false, s.maxTextureSize);
        te = Et(y, te);
        let he = r.convert(y.format, y.colorSpace), Re = r.convert(y.type), Me = v(y.internalFormat, he, Re, y.colorSpace, y.isVideoTexture);
        Ne(q, y);
        let le, Be = y.mipmaps, L = y.isVideoTexture !== true, ne = Se.__version === void 0 || K === true, ae = W.dataReady, fe = C(y, te);
        if (y.isDepthTexture) Me = S(y.format === Cs, y.type), ne && (L ? t.texStorage2D(i.TEXTURE_2D, 1, Me, te.width, te.height) : t.texImage2D(i.TEXTURE_2D, 0, Me, te.width, te.height, 0, he, Re, null));
        else if (y.isDataTexture) if (Be.length > 0) {
          L && ne && t.texStorage2D(i.TEXTURE_2D, fe, Me, Be[0].width, Be[0].height);
          for (let Q = 0, J = Be.length; Q < J; Q++) le = Be[Q], L ? ae && t.texSubImage2D(i.TEXTURE_2D, Q, 0, 0, le.width, le.height, he, Re, le.data) : t.texImage2D(i.TEXTURE_2D, Q, Me, le.width, le.height, 0, he, Re, le.data);
          y.generateMipmaps = false;
        } else L ? (ne && t.texStorage2D(i.TEXTURE_2D, fe, Me, te.width, te.height), ae && Qe(y, te, he, Re)) : t.texImage2D(i.TEXTURE_2D, 0, Me, te.width, te.height, 0, he, Re, te.data);
        else if (y.isCompressedTexture) if (y.isCompressedArrayTexture) {
          L && ne && t.texStorage3D(i.TEXTURE_2D_ARRAY, fe, Me, Be[0].width, Be[0].height, te.depth);
          for (let Q = 0, J = Be.length; Q < J; Q++) if (le = Be[Q], y.format !== gn) if (he !== null) if (L) {
            if (ae) if (y.layerUpdates.size > 0) {
              let _e = pc(le.width, le.height, y.format, y.type);
              for (let Ue of y.layerUpdates) {
                let lt = le.data.subarray(Ue * _e / le.data.BYTES_PER_ELEMENT, (Ue + 1) * _e / le.data.BYTES_PER_ELEMENT);
                t.compressedTexSubImage3D(i.TEXTURE_2D_ARRAY, Q, 0, 0, Ue, le.width, le.height, 1, he, lt);
              }
              y.clearLayerUpdates();
            } else t.compressedTexSubImage3D(i.TEXTURE_2D_ARRAY, Q, 0, 0, 0, le.width, le.height, te.depth, he, le.data);
          } else t.compressedTexImage3D(i.TEXTURE_2D_ARRAY, Q, Me, le.width, le.height, te.depth, 0, le.data, 0, 0);
          else console.warn("THREE.WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()");
          else L ? ae && t.texSubImage3D(i.TEXTURE_2D_ARRAY, Q, 0, 0, 0, le.width, le.height, te.depth, he, Re, le.data) : t.texImage3D(i.TEXTURE_2D_ARRAY, Q, Me, le.width, le.height, te.depth, 0, he, Re, le.data);
        } else {
          L && ne && t.texStorage2D(i.TEXTURE_2D, fe, Me, Be[0].width, Be[0].height);
          for (let Q = 0, J = Be.length; Q < J; Q++) le = Be[Q], y.format !== gn ? he !== null ? L ? ae && t.compressedTexSubImage2D(i.TEXTURE_2D, Q, 0, 0, le.width, le.height, he, le.data) : t.compressedTexImage2D(i.TEXTURE_2D, Q, Me, le.width, le.height, 0, le.data) : console.warn("THREE.WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()") : L ? ae && t.texSubImage2D(
          i.TEXTURE_2D, Q, 0, 0, le.width, le.height, he, Re, le.data) : t.texImage2D(i.TEXTURE_2D, Q, Me, le.width, le.height, 0, he, Re, le.data);
        }
        else if (y.isDataArrayTexture) if (L) {
          if (ne && t.texStorage3D(i.TEXTURE_2D_ARRAY, fe, Me, te.width, te.height, te.depth), ae) if (y.layerUpdates.size > 0) {
            let Q = pc(te.width, te.height, y.format, y.type);
            for (let J of y.layerUpdates) {
              let _e = te.data.subarray(J * Q / te.data.BYTES_PER_ELEMENT, (J + 1) * Q / te.data.BYTES_PER_ELEMENT);
              t.texSubImage3D(i.TEXTURE_2D_ARRAY, 0, 0, 0, J, te.width, te.height, 1, he, Re, _e);
            }
            y.clearLayerUpdates();
          } else t.texSubImage3D(i.TEXTURE_2D_ARRAY, 0, 0, 0, 0, te.width, te.height, te.depth, he, Re, te.data);
        } else t.texImage3D(i.TEXTURE_2D_ARRAY, 0, Me, te.width, te.height, te.depth, 0, he, Re, te.data);
        else if (y.isData3DTexture) L ? (ne && t.texStorage3D(i.TEXTURE_3D, fe, Me, te.width, te.height, te.depth), ae && t.texSubImage3D(i.TEXTURE_3D, 0, 0, 0, 0, te.width, te.height, te.depth, he, Re, te.data)) : t.texImage3D(i.TEXTURE_3D, 0, Me, te.width, te.height, te.depth, 0, he, Re, te.data);
        else if (y.isFramebufferTexture) {
          if (ne) if (L) t.texStorage2D(i.TEXTURE_2D, fe, Me, te.width, te.height);
          else {
            let Q = te.width, J = te.height;
            for (let _e = 0; _e < fe; _e++) t.texImage2D(i.TEXTURE_2D, _e, Me, Q, J, 0, he, Re, null), Q >>= 1, J >>= 1;
          }
        } else if (Be.length > 0) {
          if (L && ne) {
            let Q = xt(Be[0]);
            t.texStorage2D(i.TEXTURE_2D, fe, Me, Q.width, Q.height);
          }
          for (let Q = 0, J = Be.length; Q < J; Q++) le = Be[Q], L ? ae && t.texSubImage2D(i.TEXTURE_2D, Q, 0, 0, he, Re, le) : t.texImage2D(i.TEXTURE_2D, Q, Me, he, Re, le);
          y.generateMipmaps = false;
        } else if (L) {
          if (ne) {
            let Q = xt(te);
            t.texStorage2D(i.TEXTURE_2D, fe, Me, Q.width, Q.height);
          }
          ae && t.texSubImage2D(i.TEXTURE_2D, 0, 0, 0, he, Re, te);
        } else t.texImage2D(i.TEXTURE_2D, 0, Me, he, Re, te);
        m(y) && p(q), Se.__version = W.version, y.onUpdate && y.onUpdate(y);
      }
      A.__version = y.version;
    }
    function j(A, y, B) {
      if (y.image.length !== 6) return;
      let q = Ke(A, y), K = y.source;
      t.bindTexture(i.TEXTURE_CUBE_MAP, A.__webglTexture, i.TEXTURE0 + B);
      let W = n.get(K);
      if (K.version !== W.__version || q === true) {
        t.activeTexture(i.TEXTURE0 + B);
        let Se = Ye.getPrimaries(Ye.workingColorSpace), re = y.colorSpace === ri ? null : Ye.getPrimaries(y.colorSpace), xe = y.colorSpace === ri || Se === re ? i.NONE : i.BROWSER_DEFAULT_WEBGL;
        i.pixelStorei(i.UNPACK_FLIP_Y_WEBGL, y.flipY), i.pixelStorei(i.UNPACK_PREMULTIPLY_ALPHA_WEBGL, y.premultiplyAlpha), i.pixelStorei(i.UNPACK_ALIGNMENT, y.unpackAlignment), i.pixelStorei(i.UNPACK_COLORSPACE_CONVERSION_WEBGL, xe);
        let be = y.isCompressedTexture || y.image[0].isCompressedTexture, te = y.image[0] && y.image[0].isDataTexture, he = [];
        for (let J = 0; J < 6; J++) !be && !te ? he[J] = _(y.image[J], true, s.maxCubemapSize) : he[J] = te ? y.image[J].image : y.image[J], he[J] = Et(y, he[J]);
        let Re = he[0], Me = r.convert(y.format, y.colorSpace), le = r.convert(y.type), Be = v(y.internalFormat, Me, le, y.colorSpace), L = y.isVideoTexture !== true, ne = W.__version === void 0 || q === true, ae = K.dataReady, fe = C(y, Re);
        Ne(i.TEXTURE_CUBE_MAP, y);
        let Q;
        if (be) {
          L && ne && t.texStorage2D(i.TEXTURE_CUBE_MAP, fe, Be, Re.width, Re.height);
          for (let J = 0; J < 6; J++) {
            Q = he[J].mipmaps;
            for (let _e = 0; _e < Q.length; _e++) {
              let Ue = Q[_e];
              y.format !== gn ? Me !== null ? L ? ae && t.compressedTexSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X + J, _e, 0, 0, Ue.width, Ue.height, Me, Ue.data) : t.compressedTexImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X + J, _e, Be, Ue.width, Ue.height, 0, Ue.data) : console.warn("THREE.WebGLRenderer: Attempt to load unsupported compressed texture format in .setTextureCube()") : L ? ae && t.texSubImage2D(
              i.TEXTURE_CUBE_MAP_POSITIVE_X + J, _e, 0, 0, Ue.width, Ue.height, Me, le, Ue.data) : t.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X + J, _e, Be, Ue.width, Ue.height, 0, Me, le, Ue.data);
            }
          }
        } else {
          if (Q = y.mipmaps, L && ne) {
            Q.length > 0 && fe++;
            let J = xt(he[0]);
            t.texStorage2D(i.TEXTURE_CUBE_MAP, fe, Be, J.width, J.height);
          }
          for (let J = 0; J < 6; J++) if (te) {
            L ? ae && t.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X + J, 0, 0, 0, he[J].width, he[J].height, Me, le, he[J].data) : t.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X + J, 0, Be, he[J].width, he[J].height, 0, Me, le, he[J].data);
            for (let _e = 0; _e < Q.length; _e++) {
              let lt = Q[_e].image[J].image;
              L ? ae && t.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X + J, _e + 1, 0, 0, lt.width, lt.height, Me, le, lt.data) : t.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X + J, _e + 1, Be, lt.width, lt.height, 0, Me, le, lt.data);
            }
          } else {
            L ? ae && t.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X + J, 0, 0, 0, Me, le, he[J]) : t.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X + J, 0, Be, Me, le, he[J]);
            for (let _e = 0; _e < Q.length; _e++) {
              let Ue = Q[_e];
              L ? ae && t.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X + J, _e + 1, 0, 0, Me, le, Ue.image[J]) : t.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X + J, _e + 1, Be, Me, le, Ue.image[J]);
            }
          }
        }
        m(y) && p(i.TEXTURE_CUBE_MAP), W.__version = K.version, y.onUpdate && y.onUpdate(y);
      }
      A.__version = y.version;
    }
    function pe(A, y, B, q, K, W) {
      let Se = r.convert(B.format, B.colorSpace), re = r.convert(B.type), xe = v(B.internalFormat, Se, re, B.colorSpace), be = n.get(y), te = n.get(B);
      if (te.__renderTarget = y, !be.__hasExternalTextures) {
        let he = Math.max(1, y.width >> W), Re = Math.max(1, y.height >> W);
        K === i.TEXTURE_3D || K === i.TEXTURE_2D_ARRAY ? t.texImage3D(K, W, xe, he, Re, y.depth, 0, Se, re, null) : t.texImage2D(K, W, xe, he, Re, 0, Se, re, null);
      }
      t.bindFramebuffer(i.FRAMEBUFFER, A), ye(y) ? o.framebufferTexture2DMultisampleEXT(i.FRAMEBUFFER, q, K, te.__webglTexture, 0, pt(y)) : (K === i.TEXTURE_2D || K >= i.TEXTURE_CUBE_MAP_POSITIVE_X && K <= i.TEXTURE_CUBE_MAP_NEGATIVE_Z) && i.framebufferTexture2D(i.FRAMEBUFFER, q, K, te.__webglTexture, W), t.bindFramebuffer(i.FRAMEBUFFER, null);
    }
    function De(A, y, B) {
      if (i.bindRenderbuffer(i.RENDERBUFFER, A), y.depthBuffer) {
        let q = y.depthTexture, K = q && q.isDepthTexture ? q.type : null, W = S(y.stencilBuffer, K), Se = y.stencilBuffer ? i.DEPTH_STENCIL_ATTACHMENT : i.DEPTH_ATTACHMENT, re = pt(y);
        ye(y) ? o.renderbufferStorageMultisampleEXT(i.RENDERBUFFER, re, W, y.width, y.height) : B ? i.renderbufferStorageMultisample(i.RENDERBUFFER, re, W, y.width, y.height) : i.renderbufferStorage(i.RENDERBUFFER, W, y.width, y.height), i.framebufferRenderbuffer(i.FRAMEBUFFER, Se, i.RENDERBUFFER, A);
      } else {
        let q = y.textures;
        for (let K = 0; K < q.length; K++) {
          let W = q[K], Se = r.convert(W.format, W.colorSpace), re = r.convert(W.type), xe = v(W.internalFormat, Se, re, W.colorSpace), be = pt(y);
          B && ye(y) === false ? i.renderbufferStorageMultisample(i.RENDERBUFFER, be, xe, y.width, y.height) : ye(y) ? o.renderbufferStorageMultisampleEXT(i.RENDERBUFFER, be, xe, y.width, y.height) : i.renderbufferStorage(i.RENDERBUFFER, xe, y.width, y.height);
        }
      }
      i.bindRenderbuffer(i.RENDERBUFFER, null);
    }
    function we(A, y) {
      if (y && y.isWebGLCubeRenderTarget) throw new Error("Depth Texture with cube render targets is not supported");
      if (t.bindFramebuffer(i.FRAMEBUFFER, A), !(y.depthTexture && y.depthTexture.isDepthTexture)) throw new Error("renderTarget.depthTexture must be an instance of THREE.DepthTexture");
      let q = n.get(y.depthTexture);
      q.__renderTarget = y, (!q.__webglTexture || y.depthTexture.image.width !== y.width || y.depthTexture.image.height !== y.height) && (y.depthTexture.image.width = y.width, y.depthTexture.image.height = y.height, y.depthTexture.needsUpdate = true), X(y.depthTexture, 0);
      let K = q.__webglTexture, W = pt(y);
      if (y.depthTexture.format === gs) ye(y) ? o.framebufferTexture2DMultisampleEXT(i.FRAMEBUFFER, i.DEPTH_ATTACHMENT, i.TEXTURE_2D, K, 0, W) : i.framebufferTexture2D(i.FRAMEBUFFER, i.DEPTH_ATTACHMENT, i.TEXTURE_2D, K, 0);
      else if (y.depthTexture.format === Cs) ye(y) ? o.framebufferTexture2DMultisampleEXT(i.FRAMEBUFFER, i.DEPTH_STENCIL_ATTACHMENT, i.TEXTURE_2D, K, 0, W) : i.framebufferTexture2D(i.FRAMEBUFFER, i.DEPTH_STENCIL_ATTACHMENT, i.TEXTURE_2D, K, 0);
      else throw new Error("Unknown depthTexture format");
    }
    function $e(A) {
      let y = n.get(A), B = A.isWebGLCubeRenderTarget === true;
      if (y.__boundDepthTexture !== A.depthTexture) {
        let q = A.depthTexture;
        if (y.__depthDisposeCallback && y.__depthDisposeCallback(), q) {
          let K = () => {
            delete y.__boundDepthTexture, delete y.__depthDisposeCallback, q.removeEventListener("dispose", K);
          };
          q.addEventListener("dispose", K), y.__depthDisposeCallback = K;
        }
        y.__boundDepthTexture = q;
      }
      if (A.depthTexture && !y.__autoAllocateDepthBuffer) {
        if (B) throw new Error("target.depthTexture not supported in Cube render targets");
        let q = A.texture.mipmaps;
        q && q.length > 0 ? we(y.__webglFramebuffer[0], A) : we(y.__webglFramebuffer, A);
      } else if (B) {
        y.__webglDepthbuffer = [];
        for (let q = 0; q < 6; q++) if (t.bindFramebuffer(i.FRAMEBUFFER, y.__webglFramebuffer[q]), y.__webglDepthbuffer[q] === void 0) y.__webglDepthbuffer[q] = i.createRenderbuffer(), De(y.__webglDepthbuffer[q], A, false);
        else {
          let K = A.stencilBuffer ? i.DEPTH_STENCIL_ATTACHMENT : i.DEPTH_ATTACHMENT, W = y.__webglDepthbuffer[q];
          i.bindRenderbuffer(i.RENDERBUFFER, W), i.framebufferRenderbuffer(i.FRAMEBUFFER, K, i.RENDERBUFFER, W);
        }
      } else {
        let q = A.texture.mipmaps;
        if (q && q.length > 0 ? t.bindFramebuffer(i.FRAMEBUFFER, y.__webglFramebuffer[0]) : t.bindFramebuffer(i.FRAMEBUFFER, y.__webglFramebuffer), y.__webglDepthbuffer === void 0) y.__webglDepthbuffer = i.createRenderbuffer(), De(y.__webglDepthbuffer, A, false);
        else {
          let K = A.stencilBuffer ? i.DEPTH_STENCIL_ATTACHMENT : i.DEPTH_ATTACHMENT, W = y.__webglDepthbuffer;
          i.bindRenderbuffer(i.RENDERBUFFER, W), i.framebufferRenderbuffer(i.FRAMEBUFFER, K, i.RENDERBUFFER, W);
        }
      }
      t.bindFramebuffer(i.FRAMEBUFFER, null);
    }
    function Lt(A, y, B) {
      let q = n.get(A);
      y !== void 0 && pe(q.__webglFramebuffer, A, A.texture, i.COLOR_ATTACHMENT0, i.TEXTURE_2D, 0), B !== void 0 && $e(A);
    }
    function I(A) {
      let y = A.texture, B = n.get(A), q = n.get(y);
      A.addEventListener("dispose", w);
      let K = A.textures, W = A.isWebGLCubeRenderTarget === true, Se = K.length > 1;
      if (Se || (q.__webglTexture === void 0 && (q.__webglTexture = i.createTexture()), q.__version = y.version, a.memory.textures++), W) {
        B.__webglFramebuffer = [];
        for (let re = 0; re < 6; re++) if (y.mipmaps && y.mipmaps.length > 0) {
          B.__webglFramebuffer[re] = [];
          for (let xe = 0; xe < y.mipmaps.length; xe++) B.__webglFramebuffer[re][xe] = i.createFramebuffer();
        } else B.__webglFramebuffer[re] = i.createFramebuffer();
      } else {
        if (y.mipmaps && y.mipmaps.length > 0) {
          B.__webglFramebuffer = [];
          for (let re = 0; re < y.mipmaps.length; re++) B.__webglFramebuffer[re] = i.createFramebuffer();
        } else B.__webglFramebuffer = i.createFramebuffer();
        if (Se) for (let re = 0, xe = K.length; re < xe; re++) {
          let be = n.get(K[re]);
          be.__webglTexture === void 0 && (be.__webglTexture = i.createTexture(), a.memory.textures++);
        }
        if (A.samples > 0 && ye(A) === false) {
          B.__webglMultisampledFramebuffer = i.createFramebuffer(), B.__webglColorRenderbuffer = [], t.bindFramebuffer(i.FRAMEBUFFER, B.__webglMultisampledFramebuffer);
          for (let re = 0; re < K.length; re++) {
            let xe = K[re];
            B.__webglColorRenderbuffer[re] = i.createRenderbuffer(), i.bindRenderbuffer(i.RENDERBUFFER, B.__webglColorRenderbuffer[re]);
            let be = r.convert(xe.format, xe.colorSpace), te = r.convert(xe.type), he = v(xe.internalFormat, be, te, xe.colorSpace, A.isXRRenderTarget === true), Re = pt(A);
            i.renderbufferStorageMultisample(i.RENDERBUFFER, Re, he, A.width, A.height), i.framebufferRenderbuffer(i.FRAMEBUFFER, i.COLOR_ATTACHMENT0 + re, i.RENDERBUFFER, B.__webglColorRenderbuffer[re]);
          }
          i.bindRenderbuffer(i.RENDERBUFFER, null), A.depthBuffer && (B.__webglDepthRenderbuffer = i.createRenderbuffer(), De(B.__webglDepthRenderbuffer, A, true)), t.bindFramebuffer(i.FRAMEBUFFER, null);
        }
      }
      if (W) {
        t.bindTexture(i.TEXTURE_CUBE_MAP, q.__webglTexture), Ne(i.TEXTURE_CUBE_MAP, y);
        for (let re = 0; re < 6; re++) if (y.mipmaps && y.mipmaps.length > 0) for (let xe = 0; xe < y.mipmaps.length; xe++) pe(B.__webglFramebuffer[re][xe], A, y, i.COLOR_ATTACHMENT0, i.TEXTURE_CUBE_MAP_POSITIVE_X + re, xe);
        else pe(B.__webglFramebuffer[re], A, y, i.COLOR_ATTACHMENT0, i.TEXTURE_CUBE_MAP_POSITIVE_X + re, 0);
        m(y) && p(i.TEXTURE_CUBE_MAP), t.unbindTexture();
      } else if (Se) {
        for (let re = 0, xe = K.length; re < xe; re++) {
          let be = K[re], te = n.get(be), he = i.TEXTURE_2D;
          (A.isWebGL3DRenderTarget || A.isWebGLArrayRenderTarget) && (he = A.isWebGL3DRenderTarget ? i.TEXTURE_3D : i.TEXTURE_2D_ARRAY), t.bindTexture(he, te.__webglTexture), Ne(he, be), pe(B.__webglFramebuffer, A, be, i.COLOR_ATTACHMENT0 + re, he, 0), m(be) && p(he);
        }
        t.unbindTexture();
      } else {
        let re = i.TEXTURE_2D;
        if ((A.isWebGL3DRenderTarget || A.isWebGLArrayRenderTarget) && (re = A.isWebGL3DRenderTarget ? i.TEXTURE_3D : i.TEXTURE_2D_ARRAY), t.bindTexture(re, q.__webglTexture), Ne(re, y), y.mipmaps && y.mipmaps.length > 0) for (let xe = 0; xe < y.mipmaps.length; xe++) pe(B.__webglFramebuffer[xe], A, y, i.COLOR_ATTACHMENT0, re, xe);
        else pe(B.__webglFramebuffer, A, y, i.COLOR_ATTACHMENT0, re, 0);
        m(y) && p(re), t.unbindTexture();
      }
      A.depthBuffer && $e(A);
    }
    function ft(A) {
      let y = A.textures;
      for (let B = 0, q = y.length; B < q; B++) {
        let K = y[B];
        if (m(K)) {
          let W = T(A), Se = n.get(K).__webglTexture;
          t.bindTexture(W, Se), p(W), t.unbindTexture();
        }
      }
    }
    let Fe = [], Ie = [];
    function ve(A) {
      if (A.samples > 0) {
        if (ye(A) === false) {
          let y = A.textures, B = A.width, q = A.height, K = i.COLOR_BUFFER_BIT, W = A.stencilBuffer ? i.DEPTH_STENCIL_ATTACHMENT : i.DEPTH_ATTACHMENT, Se = n.get(A), re = y.length > 1;
          if (re) for (let be = 0; be < y.length; be++) t.bindFramebuffer(i.FRAMEBUFFER, Se.__webglMultisampledFramebuffer), i.framebufferRenderbuffer(i.FRAMEBUFFER, i.COLOR_ATTACHMENT0 + be, i.RENDERBUFFER, null), t.bindFramebuffer(i.FRAMEBUFFER, Se.__webglFramebuffer), i.framebufferTexture2D(i.DRAW_FRAMEBUFFER, i.COLOR_ATTACHMENT0 + be, i.TEXTURE_2D, null, 0);
          t.bindFramebuffer(i.READ_FRAMEBUFFER, Se.__webglMultisampledFramebuffer);
          let xe = A.texture.mipmaps;
          xe && xe.length > 0 ? t.bindFramebuffer(i.DRAW_FRAMEBUFFER, Se.__webglFramebuffer[0]) : t.bindFramebuffer(i.DRAW_FRAMEBUFFER, Se.__webglFramebuffer);
          for (let be = 0; be < y.length; be++) {
            if (A.resolveDepthBuffer && (A.depthBuffer && (K |= i.DEPTH_BUFFER_BIT), A.stencilBuffer && A.resolveStencilBuffer && (K |= i.STENCIL_BUFFER_BIT)), re) {
              i.framebufferRenderbuffer(i.READ_FRAMEBUFFER, i.COLOR_ATTACHMENT0, i.RENDERBUFFER, Se.__webglColorRenderbuffer[be]);
              let te = n.get(y[be]).__webglTexture;
              i.framebufferTexture2D(i.DRAW_FRAMEBUFFER, i.COLOR_ATTACHMENT0, i.TEXTURE_2D, te, 0);
            }
            i.blitFramebuffer(0, 0, B, q, 0, 0, B, q, K, i.NEAREST), c === true && (Fe.length = 0, Ie.length = 0, Fe.push(i.COLOR_ATTACHMENT0 + be), A.depthBuffer && A.resolveDepthBuffer === false && (Fe.push(W), Ie.push(W), i.invalidateFramebuffer(i.DRAW_FRAMEBUFFER, Ie)), i.invalidateFramebuffer(i.READ_FRAMEBUFFER, Fe));
          }
          if (t.bindFramebuffer(i.READ_FRAMEBUFFER, null), t.bindFramebuffer(i.DRAW_FRAMEBUFFER, null), re) for (let be = 0; be < y.length; be++) {
            t.bindFramebuffer(i.FRAMEBUFFER, Se.__webglMultisampledFramebuffer), i.framebufferRenderbuffer(i.FRAMEBUFFER, i.COLOR_ATTACHMENT0 + be, i.RENDERBUFFER, Se.__webglColorRenderbuffer[be]);
            let te = n.get(y[be]).__webglTexture;
            t.bindFramebuffer(i.FRAMEBUFFER, Se.__webglFramebuffer), i.framebufferTexture2D(i.DRAW_FRAMEBUFFER, i.COLOR_ATTACHMENT0 + be, i.TEXTURE_2D, te, 0);
          }
          t.bindFramebuffer(i.DRAW_FRAMEBUFFER, Se.__webglMultisampledFramebuffer);
        } else if (A.depthBuffer && A.resolveDepthBuffer === false && c) {
          let y = A.stencilBuffer ? i.DEPTH_STENCIL_ATTACHMENT : i.DEPTH_ATTACHMENT;
          i.invalidateFramebuffer(i.DRAW_FRAMEBUFFER, [y]);
        }
      }
    }
    function pt(A) {
      return Math.min(s.maxSamples, A.samples);
    }
    function ye(A) {
      let y = n.get(A);
      return A.samples > 0 && e.has("WEBGL_multisampled_render_to_texture") === true && y.__useRenderToTexture !== false;
    }
    function ze(A) {
      let y = a.render.frame;
      h.get(A) !== y && (h.set(A, y), A.update());
    }
    function Et(A, y) {
      let B = A.colorSpace, q = A.format, K = A.type;
      return A.isCompressedTexture === true || A.isVideoTexture === true || B !== Bi && B !== ri && (Ye.getTransfer(B) === nt ? (q !== gn || K !== En) && console.warn("THREE.WebGLTextures: sRGB encoded textures have to use RGBAFormat and UnsignedByteType.") : console.error("THREE.WebGLTextures: Unsupported texture color space:", B)), y;
    }
    function xt(A) {
      return typeof HTMLImageElement < "u" && A instanceof HTMLImageElement ? (l.width = A.naturalWidth || A.width, l.height = A.naturalHeight || A.height) : typeof VideoFrame < "u" && A instanceof VideoFrame ? (l.width = A.displayWidth, l.height = A.displayHeight) : (l.width = A.width, l.height = A.height), l;
    }
    this.allocateTextureUnit = O, this.resetTextureUnits = N, this.setTexture2D = X, this.setTexture2DArray = G, this.setTexture3D = ie, this.setTextureCube = H, this.rebindTextures = Lt, this.setupRenderTarget = I, this.updateRenderTargetMipmap = ft, this.updateMultisampleRenderTarget = ve, this.setupDepthRenderbuffer = $e, this.setupFrameBufferTexture = pe, this.useMultisampledRTT = ye;
  }
  function Og(i, e) {
    function t(n, s = ri) {
      let r, a = Ye.getTransfer(s);
      if (n === En) return i.UNSIGNED_BYTE;
      if (n === eo) return i.UNSIGNED_SHORT_4_4_4_4;
      if (n === to) return i.UNSIGNED_SHORT_5_5_5_1;
      if (n === nc) return i.UNSIGNED_INT_5_9_9_9_REV;
      if (n === ic) return i.UNSIGNED_INT_10F_11F_11F_REV;
      if (n === ec) return i.BYTE;
      if (n === tc) return i.SHORT;
      if (n === Es) return i.UNSIGNED_SHORT;
      if (n === Qa) return i.INT;
      if (n === wi) return i.UNSIGNED_INT;
      if (n === An) return i.FLOAT;
      if (n === As) return i.HALF_FLOAT;
      if (n === sc) return i.ALPHA;
      if (n === rc) return i.RGB;
      if (n === gn) return i.RGBA;
      if (n === gs) return i.DEPTH_COMPONENT;
      if (n === Cs) return i.DEPTH_STENCIL;
      if (n === no) return i.RED;
      if (n === io) return i.RED_INTEGER;
      if (n === ac) return i.RG;
      if (n === so) return i.RG_INTEGER;
      if (n === ro) return i.RGBA_INTEGER;
      if (n === Rr || n === Cr || n === Ir || n === Pr) if (a === nt) if (r = e.get("WEBGL_compressed_texture_s3tc_srgb"), r !== null) {
        if (n === Rr) return r.COMPRESSED_SRGB_S3TC_DXT1_EXT;
        if (n === Cr) return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT1_EXT;
        if (n === Ir) return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT3_EXT;
        if (n === Pr) return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT5_EXT;
      } else return null;
      else if (r = e.get("WEBGL_compressed_texture_s3tc"), r !== null) {
        if (n === Rr) return r.COMPRESSED_RGB_S3TC_DXT1_EXT;
        if (n === Cr) return r.COMPRESSED_RGBA_S3TC_DXT1_EXT;
        if (n === Ir) return r.COMPRESSED_RGBA_S3TC_DXT3_EXT;
        if (n === Pr) return r.COMPRESSED_RGBA_S3TC_DXT5_EXT;
      } else return null;
      if (n === ao || n === oo || n === lo || n === co) if (r = e.get("WEBGL_compressed_texture_pvrtc"), r !== null) {
        if (n === ao) return r.COMPRESSED_RGB_PVRTC_4BPPV1_IMG;
        if (n === oo) return r.COMPRESSED_RGB_PVRTC_2BPPV1_IMG;
        if (n === lo) return r.COMPRESSED_RGBA_PVRTC_4BPPV1_IMG;
        if (n === co) return r.COMPRESSED_RGBA_PVRTC_2BPPV1_IMG;
      } else return null;
      if (n === ho || n === uo || n === fo) if (r = e.get("WEBGL_compressed_texture_etc"), r !== null) {
        if (n === ho || n === uo) return a === nt ? r.COMPRESSED_SRGB8_ETC2 : r.COMPRESSED_RGB8_ETC2;
        if (n === fo) return a === nt ? r.COMPRESSED_SRGB8_ALPHA8_ETC2_EAC : r.COMPRESSED_RGBA8_ETC2_EAC;
      } else return null;
      if (n === po || n === mo || n === go || n === _o || n === vo || n === yo || n === xo || n === bo || n === Mo || n === So || n === wo || n === To || n === Eo || n === Ao) if (r = e.get("WEBGL_compressed_texture_astc"), r !== null) {
        if (n === po) return a === nt ? r.COMPRESSED_SRGB8_ALPHA8_ASTC_4x4_KHR : r.COMPRESSED_RGBA_ASTC_4x4_KHR;
        if (n === mo) return a === nt ? r.COMPRESSED_SRGB8_ALPHA8_ASTC_5x4_KHR : r.COMPRESSED_RGBA_ASTC_5x4_KHR;
        if (n === go) return a === nt ? r.COMPRESSED_SRGB8_ALPHA8_ASTC_5x5_KHR : r.COMPRESSED_RGBA_ASTC_5x5_KHR;
        if (n === _o) return a === nt ? r.COMPRESSED_SRGB8_ALPHA8_ASTC_6x5_KHR : r.COMPRESSED_RGBA_ASTC_6x5_KHR;
        if (n === vo) return a === nt ? r.COMPRESSED_SRGB8_ALPHA8_ASTC_6x6_KHR : r.COMPRESSED_RGBA_ASTC_6x6_KHR;
        if (n === yo) return a === nt ? r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x5_KHR : r.COMPRESSED_RGBA_ASTC_8x5_KHR;
        if (n === xo) return a === nt ? r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x6_KHR : r.COMPRESSED_RGBA_ASTC_8x6_KHR;
        if (n === bo) return a === nt ? r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x8_KHR : r.COMPRESSED_RGBA_ASTC_8x8_KHR;
        if (n === Mo) return a === nt ? r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x5_KHR : r.COMPRESSED_RGBA_ASTC_10x5_KHR;
        if (n === So) return a === nt ? r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x6_KHR : r.COMPRESSED_RGBA_ASTC_10x6_KHR;
        if (n === wo) return a === nt ? r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x8_KHR : r.COMPRESSED_RGBA_ASTC_10x8_KHR;
        if (n === To) return a === nt ? r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x10_KHR : r.COMPRESSED_RGBA_ASTC_10x10_KHR;
        if (n === Eo) return a === nt ? r.COMPRESSED_SRGB8_ALPHA8_ASTC_12x10_KHR : r.COMPRESSED_RGBA_ASTC_12x10_KHR;
        if (n === Ao) return a === nt ? r.COMPRESSED_SRGB8_ALPHA8_ASTC_12x12_KHR : r.COMPRESSED_RGBA_ASTC_12x12_KHR;
      } else return null;
      if (n === Ro || n === Co || n === Io) if (r = e.get("EXT_texture_compression_bptc"), r !== null) {
        if (n === Ro) return a === nt ? r.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT : r.COMPRESSED_RGBA_BPTC_UNORM_EXT;
        if (n === Co) return r.COMPRESSED_RGB_BPTC_SIGNED_FLOAT_EXT;
        if (n === Io) return r.COMPRESSED_RGB_BPTC_UNSIGNED_FLOAT_EXT;
      } else return null;
      if (n === Po || n === Lo || n === Do || n === Uo) if (r = e.get("EXT_texture_compression_rgtc"), r !== null) {
        if (n === Po) return r.COMPRESSED_RED_RGTC1_EXT;
        if (n === Lo) return r.COMPRESSED_SIGNED_RED_RGTC1_EXT;
        if (n === Do) return r.COMPRESSED_RED_GREEN_RGTC2_EXT;
        if (n === Uo) return r.COMPRESSED_SIGNED_RED_GREEN_RGTC2_EXT;
      } else return null;
      return n === Rs ? i.UNSIGNED_INT_24_8 : i[n] !== void 0 ? i[n] : null;
    }
    return { convert: t };
  }
  var Bg = `
void main() {

	gl_Position = vec4( position, 1.0 );

}`, kg = `
uniform sampler2DArray depthColor;
uniform float depthWidth;
uniform float depthHeight;

void main() {

	vec2 coord = vec2( gl_FragCoord.x / depthWidth, gl_FragCoord.y / depthHeight );

	if ( coord.x >= 1.0 ) {

		gl_FragDepth = texture( depthColor, vec3( coord.x - 1.0, coord.y, 1 ) ).r;

	} else {

		gl_FragDepth = texture( depthColor, vec3( coord.x, coord.y, 0 ) ).r;

	}

}`, Ac = class {
    constructor() {
      this.texture = null, this.mesh = null, this.depthNear = 0, this.depthFar = 0;
    }
    init(e, t) {
      if (this.texture === null) {
        let n = new gr(e.texture);
        (e.depthNear !== t.depthNear || e.depthFar !== t.depthFar) && (this.depthNear = e.depthNear, this.depthFar = e.depthFar), this.texture = n;
      }
    }
    getMesh(e) {
      if (this.texture !== null && this.mesh === null) {
        let t = e.cameras[0].viewport, n = new Tn({ vertexShader: Bg, fragmentShader: kg, uniforms: { depthColor: { value: this.texture }, depthWidth: { value: t.z }, depthHeight: { value: t.w } } });
        this.mesh = new yt(new Ft(20, 20), n);
      }
      return this.mesh;
    }
    reset() {
      this.texture = null, this.mesh = null;
    }
    getDepthTexture() {
      return this.texture;
    }
  }, Rc = class extends ei {
    constructor(e, t) {
      super();
      let n = this, s = null, r = 1, a = null, o = "local-floor", c = 1, l = null, h = null, u = null, d = null, f = null, g = null, _ = typeof XRWebGLBinding < "u", m = new Ac(), p = {}, T = t.getContextAttributes(), v = null, S = null, C = [], R = [], w = new He(), E = null, x = new Nt();
      x.viewport = new _t();
      let M = new Nt();
      M.viewport = new _t();
      let P = [x, M], N = new Ha(), O = null, V = null;
      this.cameraAutoUpdate = true, this.enabled = false, this.isPresenting = false, this.getController = function(Z) {
        let j = C[Z];
        return j === void 0 && (j = new xs(), C[Z] = j), j.getTargetRaySpace();
      }, this.getControllerGrip = function(Z) {
        let j = C[Z];
        return j === void 0 && (j = new xs(), C[Z] = j), j.getGripSpace();
      }, this.getHand = function(Z) {
        let j = C[Z];
        return j === void 0 && (j = new xs(), C[Z] = j), j.getHandSpace();
      };
      function X(Z) {
        let j = R.indexOf(Z.inputSource);
        if (j === -1) return;
        let pe = C[j];
        pe !== void 0 && (pe.update(Z.inputSource, Z.frame, l || a), pe.dispatchEvent({ type: Z.type, data: Z.inputSource }));
      }
      function G() {
        s.removeEventListener("select", X), s.removeEventListener("selectstart", X), s.removeEventListener("selectend", X), s.removeEventListener("squeeze", X), s.removeEventListener("squeezestart", X), s.removeEventListener("squeezeend", X), s.removeEventListener("end", G), s.removeEventListener("inputsourceschange", ie);
        for (let Z = 0; Z < C.length; Z++) {
          let j = R[Z];
          j !== null && (R[Z] = null, C[Z].disconnect(j));
        }
        O = null, V = null, m.reset();
        for (let Z in p) delete p[Z];
        e.setRenderTarget(v), f = null, d = null, u = null, s = null, S = null, Qe.stop(), n.isPresenting = false, e.setPixelRatio(E), e.setSize(w.width, w.height, false), n.dispatchEvent({ type: "sessionend" });
      }
      this.setFramebufferScaleFactor = function(Z) {
        r = Z, n.isPresenting === true && console.warn("THREE.WebXRManager: Cannot change framebuffer scale while presenting.");
      }, this.setReferenceSpaceType = function(Z) {
        o = Z, n.isPresenting === true && console.warn("THREE.WebXRManager: Cannot change reference space type while presenting.");
      }, this.getReferenceSpace = function() {
        return l || a;
      }, this.setReferenceSpace = function(Z) {
        l = Z;
      }, this.getBaseLayer = function() {
        return d !== null ? d : f;
      }, this.getBinding = function() {
        return u === null && _ && (u = new XRWebGLBinding(s, t)), u;
      }, this.getFrame = function() {
        return g;
      }, this.getSession = function() {
        return s;
      }, this.setSession = async function(Z) {
        if (s = Z, s !== null) {
          if (v = e.getRenderTarget(), s.addEventListener("select", X), s.addEventListener("selectstart", X), s.addEventListener("selectend", X), s.addEventListener("squeeze", X), s.addEventListener("squeezestart", X), s.addEventListener("squeezeend", X), s.addEventListener("end", G), s.addEventListener("inputsourceschange", ie), T.xrCompatible !== true && await t.makeXRCompatible(), E = e.getPixelRatio(),
          e.getSize(w), _ && "createProjectionLayer" in XRWebGLBinding.prototype) {
            let pe = null, De = null, we = null;
            T.depth && (we = T.stencil ? t.DEPTH24_STENCIL8 : t.DEPTH_COMPONENT24, pe = T.stencil ? Cs : gs, De = T.stencil ? Rs : wi);
            let $e = { colorFormat: t.RGBA8, depthFormat: we, scaleFactor: r };
            u = this.getBinding(), d = u.createProjectionLayer($e), s.updateRenderState({ layers: [d] }), e.setPixelRatio(1), e.setSize(d.textureWidth, d.textureHeight, false), S = new On(d.textureWidth, d.textureHeight, { format: gn, type: En, depthTexture: new mr(d.textureWidth, d.textureHeight, De, void 0, void 0, void 0, void 0, void 0, void 0, pe), stencilBuffer: T.stencil, colorSpace: e.outputColorSpace,
            samples: T.antialias ? 4 : 0, resolveDepthBuffer: d.ignoreDepthValues === false, resolveStencilBuffer: d.ignoreDepthValues === false });
          } else {
            let pe = { antialias: T.antialias, alpha: true, depth: T.depth, stencil: T.stencil, framebufferScaleFactor: r };
            f = new XRWebGLLayer(s, t, pe), s.updateRenderState({ baseLayer: f }), e.setPixelRatio(1), e.setSize(f.framebufferWidth, f.framebufferHeight, false), S = new On(f.framebufferWidth, f.framebufferHeight, { format: gn, type: En, colorSpace: e.outputColorSpace, stencilBuffer: T.stencil, resolveDepthBuffer: f.ignoreDepthValues === false, resolveStencilBuffer: f.ignoreDepthValues === false });
          }
          S.isXRRenderTarget = true, this.setFoveation(c), l = null, a = await s.requestReferenceSpace(o), Qe.setContext(s), Qe.start(), n.isPresenting = true, n.dispatchEvent({ type: "sessionstart" });
        }
      }, this.getEnvironmentBlendMode = function() {
        if (s !== null) return s.environmentBlendMode;
      }, this.getDepthTexture = function() {
        return m.getDepthTexture();
      };
      function ie(Z) {
        for (let j = 0; j < Z.removed.length; j++) {
          let pe = Z.removed[j], De = R.indexOf(pe);
          De >= 0 && (R[De] = null, C[De].disconnect(pe));
        }
        for (let j = 0; j < Z.added.length; j++) {
          let pe = Z.added[j], De = R.indexOf(pe);
          if (De === -1) {
            for (let $e = 0; $e < C.length; $e++) if ($e >= R.length) {
              R.push(pe), De = $e;
              break;
            } else if (R[$e] === null) {
              R[$e] = pe, De = $e;
              break;
            }
            if (De === -1) break;
          }
          let we = C[De];
          we && we.connect(pe);
        }
      }
      let H = new F(), se = new F();
      function ue(Z, j, pe) {
        H.setFromMatrixPosition(j.matrixWorld), se.setFromMatrixPosition(pe.matrixWorld);
        let De = H.distanceTo(se), we = j.projectionMatrix.elements, $e = pe.projectionMatrix.elements, Lt = we[14] / (we[10] - 1), I = we[14] / (we[10] + 1), ft = (we[9] + 1) / we[5], Fe = (we[9] - 1) / we[5], Ie = (we[8] - 1) / we[0], ve = ($e[8] + 1) / $e[0], pt = Lt * Ie, ye = Lt * ve, ze = De / (-Ie + ve), Et = ze * -Ie;
        if (j.matrixWorld.decompose(Z.position, Z.quaternion, Z.scale), Z.translateX(Et), Z.translateZ(ze), Z.matrixWorld.compose(Z.position, Z.quaternion, Z.scale), Z.matrixWorldInverse.copy(Z.matrixWorld).invert(), we[10] === -1) Z.projectionMatrix.copy(j.projectionMatrix), Z.projectionMatrixInverse.copy(j.projectionMatrixInverse);
        else {
          let xt = Lt + ze, A = I + ze, y = pt - Et, B = ye + (De - Et), q = ft * I / A * xt, K = Fe * I / A * xt;
          Z.projectionMatrix.makePerspective(y, B, q, K, xt, A), Z.projectionMatrixInverse.copy(Z.projectionMatrix).invert();
        }
      }
      function ge(Z, j) {
        j === null ? Z.matrixWorld.copy(Z.matrix) : Z.matrixWorld.multiplyMatrices(j.matrixWorld, Z.matrix), Z.matrixWorldInverse.copy(Z.matrixWorld).invert();
      }
      this.updateCamera = function(Z) {
        if (s === null) return;
        let j = Z.near, pe = Z.far;
        m.texture !== null && (m.depthNear > 0 && (j = m.depthNear), m.depthFar > 0 && (pe = m.depthFar)), N.near = M.near = x.near = j, N.far = M.far = x.far = pe, (O !== N.near || V !== N.far) && (s.updateRenderState({ depthNear: N.near, depthFar: N.far }), O = N.near, V = N.far), N.layers.mask = Z.layers.mask | 6, x.layers.mask = N.layers.mask & 3, M.layers.mask = N.layers.mask & 5;
        let De = Z.parent, we = N.cameras;
        ge(N, De);
        for (let $e = 0; $e < we.length; $e++) ge(we[$e], De);
        we.length === 2 ? ue(N, x, M) : N.projectionMatrix.copy(x.projectionMatrix), Ne(Z, N, De);
      };
      function Ne(Z, j, pe) {
        pe === null ? Z.matrix.copy(j.matrixWorld) : (Z.matrix.copy(pe.matrixWorld), Z.matrix.invert(), Z.matrix.multiply(j.matrixWorld)), Z.matrix.decompose(Z.position, Z.quaternion, Z.scale), Z.updateMatrixWorld(true), Z.projectionMatrix.copy(j.projectionMatrix), Z.projectionMatrixInverse.copy(j.projectionMatrixInverse), Z.isPerspectiveCamera && (Z.fov = Sa * 2 * Math.atan(1 / Z.projectionMatrix.
        elements[5]), Z.zoom = 1);
      }
      this.getCamera = function() {
        return N;
      }, this.getFoveation = function() {
        if (!(d === null && f === null)) return c;
      }, this.setFoveation = function(Z) {
        c = Z, d !== null && (d.fixedFoveation = Z), f !== null && f.fixedFoveation !== void 0 && (f.fixedFoveation = Z);
      }, this.hasDepthSensing = function() {
        return m.texture !== null;
      }, this.getDepthSensingMesh = function() {
        return m.getMesh(N);
      }, this.getCameraTexture = function(Z) {
        return p[Z];
      };
      let Ke = null;
      function ot(Z, j) {
        if (h = j.getViewerPose(l || a), g = j, h !== null) {
          let pe = h.views;
          f !== null && (e.setRenderTargetFramebuffer(S, f.framebuffer), e.setRenderTarget(S));
          let De = false;
          pe.length !== N.cameras.length && (N.cameras.length = 0, De = true);
          for (let I = 0; I < pe.length; I++) {
            let ft = pe[I], Fe = null;
            if (f !== null) Fe = f.getViewport(ft);
            else {
              let ve = u.getViewSubImage(d, ft);
              Fe = ve.viewport, I === 0 && (e.setRenderTargetTextures(S, ve.colorTexture, ve.depthStencilTexture), e.setRenderTarget(S));
            }
            let Ie = P[I];
            Ie === void 0 && (Ie = new Nt(), Ie.layers.enable(I), Ie.viewport = new _t(), P[I] = Ie), Ie.matrix.fromArray(ft.transform.matrix), Ie.matrix.decompose(Ie.position, Ie.quaternion, Ie.scale), Ie.projectionMatrix.fromArray(ft.projectionMatrix), Ie.projectionMatrixInverse.copy(Ie.projectionMatrix).invert(), Ie.viewport.set(Fe.x, Fe.y, Fe.width, Fe.height), I === 0 && (N.matrix.copy(Ie.matrix),
            N.matrix.decompose(N.position, N.quaternion, N.scale)), De === true && N.cameras.push(Ie);
          }
          let we = s.enabledFeatures;
          if (we && we.includes("depth-sensing") && s.depthUsage == "gpu-optimized" && _) {
            u = n.getBinding();
            let I = u.getDepthInformation(pe[0]);
            I && I.isValid && I.texture && m.init(I, s.renderState);
          }
          if (we && we.includes("camera-access") && _) {
            e.state.unbindTexture(), u = n.getBinding();
            for (let I = 0; I < pe.length; I++) {
              let ft = pe[I].camera;
              if (ft) {
                let Fe = p[ft];
                Fe || (Fe = new gr(), p[ft] = Fe);
                let Ie = u.getCameraImage(ft);
                Fe.sourceTexture = Ie;
              }
            }
          }
        }
        for (let pe = 0; pe < C.length; pe++) {
          let De = R[pe], we = C[pe];
          De !== null && we !== void 0 && we.update(De, j, l || a);
        }
        Ke && Ke(Z, j), j.detectedPlanes && n.dispatchEvent({ type: "planesdetected", data: j }), g = null;
      }
      let Qe = new Zu();
      Qe.setAnimationLoop(ot), this.setAnimationLoop = function(Z) {
        Ke = Z;
      }, this.dispose = function() {
      };
    }
  }, qi = new an(), zg = new st();
  function Vg(i, e) {
    function t(m, p) {
      m.matrixAutoUpdate === true && m.updateMatrix(), p.value.copy(m.matrix);
    }
    function n(m, p) {
      p.color.getRGB(m.fogColor.value, hc(i)), p.isFog ? (m.fogNear.value = p.near, m.fogFar.value = p.far) : p.isFogExp2 && (m.fogDensity.value = p.density);
    }
    function s(m, p, T, v, S) {
      p.isMeshBasicMaterial || p.isMeshLambertMaterial ? r(m, p) : p.isMeshToonMaterial ? (r(m, p), u(m, p)) : p.isMeshPhongMaterial ? (r(m, p), h(m, p)) : p.isMeshStandardMaterial ? (r(m, p), d(m, p), p.isMeshPhysicalMaterial && f(m, p, S)) : p.isMeshMatcapMaterial ? (r(m, p), g(m, p)) : p.isMeshDepthMaterial ? r(m, p) : p.isMeshDistanceMaterial ? (r(m, p), _(m, p)) : p.isMeshNormalMaterial ? r(m,
      p) : p.isLineBasicMaterial ? (a(m, p), p.isLineDashedMaterial && o(m, p)) : p.isPointsMaterial ? c(m, p, T, v) : p.isSpriteMaterial ? l(m, p) : p.isShadowMaterial ? (m.color.value.copy(p.color), m.opacity.value = p.opacity) : p.isShaderMaterial && (p.uniformsNeedUpdate = false);
    }
    function r(m, p) {
      m.opacity.value = p.opacity, p.color && m.diffuse.value.copy(p.color), p.emissive && m.emissive.value.copy(p.emissive).multiplyScalar(p.emissiveIntensity), p.map && (m.map.value = p.map, t(p.map, m.mapTransform)), p.alphaMap && (m.alphaMap.value = p.alphaMap, t(p.alphaMap, m.alphaMapTransform)), p.bumpMap && (m.bumpMap.value = p.bumpMap, t(p.bumpMap, m.bumpMapTransform), m.bumpScale.value = p.
      bumpScale, p.side === Ht && (m.bumpScale.value *= -1)), p.normalMap && (m.normalMap.value = p.normalMap, t(p.normalMap, m.normalMapTransform), m.normalScale.value.copy(p.normalScale), p.side === Ht && m.normalScale.value.negate()), p.displacementMap && (m.displacementMap.value = p.displacementMap, t(p.displacementMap, m.displacementMapTransform), m.displacementScale.value = p.displacementScale,
      m.displacementBias.value = p.displacementBias), p.emissiveMap && (m.emissiveMap.value = p.emissiveMap, t(p.emissiveMap, m.emissiveMapTransform)), p.specularMap && (m.specularMap.value = p.specularMap, t(p.specularMap, m.specularMapTransform)), p.alphaTest > 0 && (m.alphaTest.value = p.alphaTest);
      let T = e.get(p), v = T.envMap, S = T.envMapRotation;
      v && (m.envMap.value = v, qi.copy(S), qi.x *= -1, qi.y *= -1, qi.z *= -1, v.isCubeTexture && v.isRenderTargetTexture === false && (qi.y *= -1, qi.z *= -1), m.envMapRotation.value.setFromMatrix4(zg.makeRotationFromEuler(qi)), m.flipEnvMap.value = v.isCubeTexture && v.isRenderTargetTexture === false ? -1 : 1, m.reflectivity.value = p.reflectivity, m.ior.value = p.ior, m.refractionRatio.value =
      p.refractionRatio), p.lightMap && (m.lightMap.value = p.lightMap, m.lightMapIntensity.value = p.lightMapIntensity, t(p.lightMap, m.lightMapTransform)), p.aoMap && (m.aoMap.value = p.aoMap, m.aoMapIntensity.value = p.aoMapIntensity, t(p.aoMap, m.aoMapTransform));
    }
    function a(m, p) {
      m.diffuse.value.copy(p.color), m.opacity.value = p.opacity, p.map && (m.map.value = p.map, t(p.map, m.mapTransform));
    }
    function o(m, p) {
      m.dashSize.value = p.dashSize, m.totalSize.value = p.dashSize + p.gapSize, m.scale.value = p.scale;
    }
    function c(m, p, T, v) {
      m.diffuse.value.copy(p.color), m.opacity.value = p.opacity, m.size.value = p.size * T, m.scale.value = v * 0.5, p.map && (m.map.value = p.map, t(p.map, m.uvTransform)), p.alphaMap && (m.alphaMap.value = p.alphaMap, t(p.alphaMap, m.alphaMapTransform)), p.alphaTest > 0 && (m.alphaTest.value = p.alphaTest);
    }
    function l(m, p) {
      m.diffuse.value.copy(p.color), m.opacity.value = p.opacity, m.rotation.value = p.rotation, p.map && (m.map.value = p.map, t(p.map, m.mapTransform)), p.alphaMap && (m.alphaMap.value = p.alphaMap, t(p.alphaMap, m.alphaMapTransform)), p.alphaTest > 0 && (m.alphaTest.value = p.alphaTest);
    }
    function h(m, p) {
      m.specular.value.copy(p.specular), m.shininess.value = Math.max(p.shininess, 1e-4);
    }
    function u(m, p) {
      p.gradientMap && (m.gradientMap.value = p.gradientMap);
    }
    function d(m, p) {
      m.metalness.value = p.metalness, p.metalnessMap && (m.metalnessMap.value = p.metalnessMap, t(p.metalnessMap, m.metalnessMapTransform)), m.roughness.value = p.roughness, p.roughnessMap && (m.roughnessMap.value = p.roughnessMap, t(p.roughnessMap, m.roughnessMapTransform)), p.envMap && (m.envMapIntensity.value = p.envMapIntensity);
    }
    function f(m, p, T) {
      m.ior.value = p.ior, p.sheen > 0 && (m.sheenColor.value.copy(p.sheenColor).multiplyScalar(p.sheen), m.sheenRoughness.value = p.sheenRoughness, p.sheenColorMap && (m.sheenColorMap.value = p.sheenColorMap, t(p.sheenColorMap, m.sheenColorMapTransform)), p.sheenRoughnessMap && (m.sheenRoughnessMap.value = p.sheenRoughnessMap, t(p.sheenRoughnessMap, m.sheenRoughnessMapTransform))), p.clearcoat > 0 &&
      (m.clearcoat.value = p.clearcoat, m.clearcoatRoughness.value = p.clearcoatRoughness, p.clearcoatMap && (m.clearcoatMap.value = p.clearcoatMap, t(p.clearcoatMap, m.clearcoatMapTransform)), p.clearcoatRoughnessMap && (m.clearcoatRoughnessMap.value = p.clearcoatRoughnessMap, t(p.clearcoatRoughnessMap, m.clearcoatRoughnessMapTransform)), p.clearcoatNormalMap && (m.clearcoatNormalMap.value = p.clearcoatNormalMap,
      t(p.clearcoatNormalMap, m.clearcoatNormalMapTransform), m.clearcoatNormalScale.value.copy(p.clearcoatNormalScale), p.side === Ht && m.clearcoatNormalScale.value.negate())), p.dispersion > 0 && (m.dispersion.value = p.dispersion), p.iridescence > 0 && (m.iridescence.value = p.iridescence, m.iridescenceIOR.value = p.iridescenceIOR, m.iridescenceThicknessMinimum.value = p.iridescenceThicknessRange[0],
      m.iridescenceThicknessMaximum.value = p.iridescenceThicknessRange[1], p.iridescenceMap && (m.iridescenceMap.value = p.iridescenceMap, t(p.iridescenceMap, m.iridescenceMapTransform)), p.iridescenceThicknessMap && (m.iridescenceThicknessMap.value = p.iridescenceThicknessMap, t(p.iridescenceThicknessMap, m.iridescenceThicknessMapTransform))), p.transmission > 0 && (m.transmission.value = p.transmission,
      m.transmissionSamplerMap.value = T.texture, m.transmissionSamplerSize.value.set(T.width, T.height), p.transmissionMap && (m.transmissionMap.value = p.transmissionMap, t(p.transmissionMap, m.transmissionMapTransform)), m.thickness.value = p.thickness, p.thicknessMap && (m.thicknessMap.value = p.thicknessMap, t(p.thicknessMap, m.thicknessMapTransform)), m.attenuationDistance.value = p.attenuationDistance,
      m.attenuationColor.value.copy(p.attenuationColor)), p.anisotropy > 0 && (m.anisotropyVector.value.set(p.anisotropy * Math.cos(p.anisotropyRotation), p.anisotropy * Math.sin(p.anisotropyRotation)), p.anisotropyMap && (m.anisotropyMap.value = p.anisotropyMap, t(p.anisotropyMap, m.anisotropyMapTransform))), m.specularIntensity.value = p.specularIntensity, m.specularColor.value.copy(p.specularColor),
      p.specularColorMap && (m.specularColorMap.value = p.specularColorMap, t(p.specularColorMap, m.specularColorMapTransform)), p.specularIntensityMap && (m.specularIntensityMap.value = p.specularIntensityMap, t(p.specularIntensityMap, m.specularIntensityMapTransform));
    }
    function g(m, p) {
      p.matcap && (m.matcap.value = p.matcap);
    }
    function _(m, p) {
      let T = e.get(p).light;
      m.referencePosition.value.setFromMatrixPosition(T.matrixWorld), m.nearDistance.value = T.shadow.camera.near, m.farDistance.value = T.shadow.camera.far;
    }
    return { refreshFogUniforms: n, refreshMaterialUniforms: s };
  }
  function Hg(i, e, t, n) {
    let s = {}, r = {}, a = [], o = i.getParameter(i.MAX_UNIFORM_BUFFER_BINDINGS);
    function c(T, v) {
      let S = v.program;
      n.uniformBlockBinding(T, S);
    }
    function l(T, v) {
      let S = s[T.id];
      S === void 0 && (g(T), S = h(T), s[T.id] = S, T.addEventListener("dispose", m));
      let C = v.program;
      n.updateUBOMapping(T, C);
      let R = e.render.frame;
      r[T.id] !== R && (d(T), r[T.id] = R);
    }
    function h(T) {
      let v = u();
      T.__bindingPointIndex = v;
      let S = i.createBuffer(), C = T.__size, R = T.usage;
      return i.bindBuffer(i.UNIFORM_BUFFER, S), i.bufferData(i.UNIFORM_BUFFER, C, R), i.bindBuffer(i.UNIFORM_BUFFER, null), i.bindBufferBase(i.UNIFORM_BUFFER, v, S), S;
    }
    function u() {
      for (let T = 0; T < o; T++) if (a.indexOf(T) === -1) return a.push(T), T;
      return console.error("THREE.WebGLRenderer: Maximum number of simultaneously usable uniforms groups reached."), 0;
    }
    function d(T) {
      let v = s[T.id], S = T.uniforms, C = T.__cache;
      i.bindBuffer(i.UNIFORM_BUFFER, v);
      for (let R = 0, w = S.length; R < w; R++) {
        let E = Array.isArray(S[R]) ? S[R] : [S[R]];
        for (let x = 0, M = E.length; x < M; x++) {
          let P = E[x];
          if (f(P, R, x, C) === true) {
            let N = P.__offset, O = Array.isArray(P.value) ? P.value : [P.value], V = 0;
            for (let X = 0; X < O.length; X++) {
              let G = O[X], ie = _(G);
              typeof G == "number" || typeof G == "boolean" ? (P.__data[0] = G, i.bufferSubData(i.UNIFORM_BUFFER, N + V, P.__data)) : G.isMatrix3 ? (P.__data[0] = G.elements[0], P.__data[1] = G.elements[1], P.__data[2] = G.elements[2], P.__data[3] = 0, P.__data[4] = G.elements[3], P.__data[5] = G.elements[4], P.__data[6] = G.elements[5], P.__data[7] = 0, P.__data[8] = G.elements[6], P.__data[9] = G.
              elements[7], P.__data[10] = G.elements[8], P.__data[11] = 0) : (G.toArray(P.__data, V), V += ie.storage / Float32Array.BYTES_PER_ELEMENT);
            }
            i.bufferSubData(i.UNIFORM_BUFFER, N, P.__data);
          }
        }
      }
      i.bindBuffer(i.UNIFORM_BUFFER, null);
    }
    function f(T, v, S, C) {
      let R = T.value, w = v + "_" + S;
      if (C[w] === void 0) return typeof R == "number" || typeof R == "boolean" ? C[w] = R : C[w] = R.clone(), true;
      {
        let E = C[w];
        if (typeof R == "number" || typeof R == "boolean") {
          if (E !== R) return C[w] = R, true;
        } else if (E.equals(R) === false) return E.copy(R), true;
      }
      return false;
    }
    function g(T) {
      let v = T.uniforms, S = 0, C = 16;
      for (let w = 0, E = v.length; w < E; w++) {
        let x = Array.isArray(v[w]) ? v[w] : [v[w]];
        for (let M = 0, P = x.length; M < P; M++) {
          let N = x[M], O = Array.isArray(N.value) ? N.value : [N.value];
          for (let V = 0, X = O.length; V < X; V++) {
            let G = O[V], ie = _(G), H = S % C, se = H % ie.boundary, ue = H + se;
            S += se, ue !== 0 && C - ue < ie.storage && (S += C - ue), N.__data = new Float32Array(ie.storage / Float32Array.BYTES_PER_ELEMENT), N.__offset = S, S += ie.storage;
          }
        }
      }
      let R = S % C;
      return R > 0 && (S += C - R), T.__size = S, T.__cache = {}, this;
    }
    function _(T) {
      let v = { boundary: 0, storage: 0 };
      return typeof T == "number" || typeof T == "boolean" ? (v.boundary = 4, v.storage = 4) : T.isVector2 ? (v.boundary = 8, v.storage = 8) : T.isVector3 || T.isColor ? (v.boundary = 16, v.storage = 12) : T.isVector4 ? (v.boundary = 16, v.storage = 16) : T.isMatrix3 ? (v.boundary = 48, v.storage = 48) : T.isMatrix4 ? (v.boundary = 64, v.storage = 64) : T.isTexture ? console.warn("THREE.WebGLRende\
rer: Texture samplers can not be part of an uniforms group.") : console.warn("THREE.WebGLRenderer: Unsupported uniform value type.", T), v;
    }
    function m(T) {
      let v = T.target;
      v.removeEventListener("dispose", m);
      let S = a.indexOf(v.__bindingPointIndex);
      a.splice(S, 1), i.deleteBuffer(s[v.id]), delete s[v.id], delete r[v.id];
    }
    function p() {
      for (let T in s) i.deleteBuffer(s[T]);
      a = [], s = {}, r = {};
    }
    return { bind: c, update: l, dispose: p };
  }
  var zo = class {
    constructor(e = {}) {
      let { canvas: t = bu(), context: n = null, depth: s = true, stencil: r = false, alpha: a = false, antialias: o = false, premultipliedAlpha: c = true, preserveDrawingBuffer: l = false, powerPreference: h = "default", failIfMajorPerformanceCaveat: u = false, reversedDepthBuffer: d = false } = e;
      this.isWebGLRenderer = true;
      let f;
      if (n !== null) {
        if (typeof WebGLRenderingContext < "u" && n instanceof WebGLRenderingContext) throw new Error("THREE.WebGLRenderer: WebGL 1 is not supported since r163.");
        f = n.getContextAttributes().alpha;
      } else f = a;
      let g = new Uint32Array(4), _ = new Int32Array(4), m = null, p = null, T = [], v = [];
      this.domElement = t, this.debug = { checkShaderErrors: true, onShaderError: null }, this.autoClear = true, this.autoClearColor = true, this.autoClearDepth = true, this.autoClearStencil = true, this.sortObjects = true, this.clippingPlanes = [], this.localClippingEnabled = false, this.toneMapping = si, this.toneMappingExposure = 1, this.transmissionResolutionScale = 1;
      let S = this, C = false;
      this._outputColorSpace = zt;
      let R = 0, w = 0, E = null, x = -1, M = null, P = new _t(), N = new _t(), O = null, V = new Ce(0), X = 0, G = t.width, ie = t.height, H = 1, se = null, ue = null, ge = new _t(0, 0, G, ie), Ne = new _t(0, 0, G, ie), Ke = false, ot = new Ms(), Qe = false, Z = false, j = new st(), pe = new F(), De = new _t(), we = { background: null, fog: null, environment: null, overrideMaterial: null, isScene: true },
      $e = false;
      function Lt() {
        return E === null ? H : 1;
      }
      let I = n;
      function ft(b, D) {
        return t.getContext(b, D);
      }
      try {
        let b = { alpha: true, depth: s, stencil: r, antialias: o, premultipliedAlpha: c, preserveDrawingBuffer: l, powerPreference: h, failIfMajorPerformanceCaveat: u };
        if ("setAttribute" in t && t.setAttribute("data-engine", `three.js r${"180"}`), t.addEventListener("webglcontextlost", ae, false), t.addEventListener("webglcontextrestored", fe, false), t.addEventListener("webglcontextcreationerror", Q, false), I === null) {
          let D = "webgl2";
          if (I = ft(D, b), I === null) throw ft(D) ? new Error("Error creating WebGL context with your selected attributes.") : new Error("Error creating WebGL context.");
        }
      } catch (b) {
        throw console.error("THREE.WebGLRenderer: " + b.message), b;
      }
      let Fe, Ie, ve, pt, ye, ze, Et, xt, A, y, B, q, K, W, Se, re, xe, be, te, he, Re, Me, le, Be;
      function L() {
        Fe = new a0(I), Fe.init(), Me = new Og(I, Fe), Ie = new Qm(I, Fe, e, Me), ve = new Ng(I, Fe), Ie.reversedDepthBuffer && d && ve.buffers.depth.setReversed(true), pt = new c0(I), ye = new Mg(), ze = new Fg(I, Fe, ve, ye, Ie, Me, pt), Et = new t0(S), xt = new r0(S), A = new mf(I), le = new Km(I, A), y = new o0(I, A, pt, le), B = new u0(I, y, A, pt), te = new h0(I, Ie, ze), re = new e0(ye), q =
        new bg(S, Et, xt, Fe, Ie, le, re), K = new Vg(S, ye), W = new wg(), Se = new Ig(Fe), be = new Jm(S, Et, xt, ve, B, f, c), xe = new Dg(S, B, Ie), Be = new Hg(I, pt, Ie, ve), he = new jm(I, Fe, pt), Re = new l0(I, Fe, pt), pt.programs = q.programs, S.capabilities = Ie, S.extensions = Fe, S.properties = ye, S.renderLists = W, S.shadowMap = xe, S.state = ve, S.info = pt;
      }
      L();
      let ne = new Rc(S, I);
      this.xr = ne, this.getContext = function() {
        return I;
      }, this.getContextAttributes = function() {
        return I.getContextAttributes();
      }, this.forceContextLoss = function() {
        let b = Fe.get("WEBGL_lose_context");
        b && b.loseContext();
      }, this.forceContextRestore = function() {
        let b = Fe.get("WEBGL_lose_context");
        b && b.restoreContext();
      }, this.getPixelRatio = function() {
        return H;
      }, this.setPixelRatio = function(b) {
        b !== void 0 && (H = b, this.setSize(G, ie, false));
      }, this.getSize = function(b) {
        return b.set(G, ie);
      }, this.setSize = function(b, D, k = true) {
        if (ne.isPresenting) {
          console.warn("THREE.WebGLRenderer: Can't change size while VR device is presenting.");
          return;
        }
        G = b, ie = D, t.width = Math.floor(b * H), t.height = Math.floor(D * H), k === true && (t.style.width = b + "px", t.style.height = D + "px"), this.setViewport(0, 0, b, D);
      }, this.getDrawingBufferSize = function(b) {
        return b.set(G * H, ie * H).floor();
      }, this.setDrawingBufferSize = function(b, D, k) {
        G = b, ie = D, H = k, t.width = Math.floor(b * k), t.height = Math.floor(D * k), this.setViewport(0, 0, b, D);
      }, this.getCurrentViewport = function(b) {
        return b.copy(P);
      }, this.getViewport = function(b) {
        return b.copy(ge);
      }, this.setViewport = function(b, D, k, z) {
        b.isVector4 ? ge.set(b.x, b.y, b.z, b.w) : ge.set(b, D, k, z), ve.viewport(P.copy(ge).multiplyScalar(H).round());
      }, this.getScissor = function(b) {
        return b.copy(Ne);
      }, this.setScissor = function(b, D, k, z) {
        b.isVector4 ? Ne.set(b.x, b.y, b.z, b.w) : Ne.set(b, D, k, z), ve.scissor(N.copy(Ne).multiplyScalar(H).round());
      }, this.getScissorTest = function() {
        return Ke;
      }, this.setScissorTest = function(b) {
        ve.setScissorTest(Ke = b);
      }, this.setOpaqueSort = function(b) {
        se = b;
      }, this.setTransparentSort = function(b) {
        ue = b;
      }, this.getClearColor = function(b) {
        return b.copy(be.getClearColor());
      }, this.setClearColor = function() {
        be.setClearColor(...arguments);
      }, this.getClearAlpha = function() {
        return be.getClearAlpha();
      }, this.setClearAlpha = function() {
        be.setClearAlpha(...arguments);
      }, this.clear = function(b = true, D = true, k = true) {
        let z = 0;
        if (b) {
          let U = false;
          if (E !== null) {
            let ee = E.texture.format;
            U = ee === ro || ee === so || ee === io;
          }
          if (U) {
            let ee = E.texture.type, ce = ee === En || ee === wi || ee === Es || ee === Rs || ee === eo || ee === to, me = be.getClearColor(), de = be.getClearAlpha(), Ae = me.r, Pe = me.g, Te = me.b;
            ce ? (g[0] = Ae, g[1] = Pe, g[2] = Te, g[3] = de, I.clearBufferuiv(I.COLOR, 0, g)) : (_[0] = Ae, _[1] = Pe, _[2] = Te, _[3] = de, I.clearBufferiv(I.COLOR, 0, _));
          } else z |= I.COLOR_BUFFER_BIT;
        }
        D && (z |= I.DEPTH_BUFFER_BIT), k && (z |= I.STENCIL_BUFFER_BIT, this.state.buffers.stencil.setMask(4294967295)), I.clear(z);
      }, this.clearColor = function() {
        this.clear(true, false, false);
      }, this.clearDepth = function() {
        this.clear(false, true, false);
      }, this.clearStencil = function() {
        this.clear(false, false, true);
      }, this.dispose = function() {
        t.removeEventListener("webglcontextlost", ae, false), t.removeEventListener("webglcontextrestored", fe, false), t.removeEventListener("webglcontextcreationerror", Q, false), be.dispose(), W.dispose(), Se.dispose(), ye.dispose(), Et.dispose(), xt.dispose(), B.dispose(), le.dispose(), Be.dispose(), q.dispose(), ne.dispose(), ne.removeEventListener("sessionstart", Nn), ne.removeEventListener(
        "sessionend", sh), Ii.stop();
      };
      function ae(b) {
        b.preventDefault(), console.log("THREE.WebGLRenderer: Context Lost."), C = true;
      }
      function fe() {
        console.log("THREE.WebGLRenderer: Context Restored."), C = false;
        let b = pt.autoReset, D = xe.enabled, k = xe.autoUpdate, z = xe.needsUpdate, U = xe.type;
        L(), pt.autoReset = b, xe.enabled = D, xe.autoUpdate = k, xe.needsUpdate = z, xe.type = U;
      }
      function Q(b) {
        console.error("THREE.WebGLRenderer: A WebGL context could not be created. Reason: ", b.statusMessage);
      }
      function J(b) {
        let D = b.target;
        D.removeEventListener("dispose", J), _e(D);
      }
      function _e(b) {
        Ue(b), ye.remove(b);
      }
      function Ue(b) {
        let D = ye.get(b).programs;
        D !== void 0 && (D.forEach(function(k) {
          q.releaseProgram(k);
        }), b.isShaderMaterial && q.releaseShaderCache(b));
      }
      this.renderBufferDirect = function(b, D, k, z, U, ee) {
        D === null && (D = we);
        let ce = U.isMesh && U.matrixWorld.determinant() < 0, me = Rd(b, D, k, z, U);
        ve.setMaterial(z, ce);
        let de = k.index, Ae = 1;
        if (z.wireframe === true) {
          if (de = y.getWireframeAttribute(k), de === void 0) return;
          Ae = 2;
        }
        let Pe = k.drawRange, Te = k.attributes.position, Xe = Pe.start * Ae, it = (Pe.start + Pe.count) * Ae;
        ee !== null && (Xe = Math.max(Xe, ee.start * Ae), it = Math.min(it, (ee.start + ee.count) * Ae)), de !== null ? (Xe = Math.max(Xe, 0), it = Math.min(it, de.count)) : Te != null && (Xe = Math.max(Xe, 0), it = Math.min(it, Te.count));
        let vt = it - Xe;
        if (vt < 0 || vt === 1 / 0) return;
        le.setup(U, z, me, k, de);
        let ht, rt = he;
        if (de !== null && (ht = A.get(de), rt = Re, rt.setIndex(ht)), U.isMesh) z.wireframe === true ? (ve.setLineWidth(z.wireframeLinewidth * Lt()), rt.setMode(I.LINES)) : rt.setMode(I.TRIANGLES);
        else if (U.isLine) {
          let Ee = z.linewidth;
          Ee === void 0 && (Ee = 1), ve.setLineWidth(Ee * Lt()), U.isLineSegments ? rt.setMode(I.LINES) : U.isLineLoop ? rt.setMode(I.LINE_LOOP) : rt.setMode(I.LINE_STRIP);
        } else U.isPoints ? rt.setMode(I.POINTS) : U.isSprite && rt.setMode(I.TRIANGLES);
        if (U.isBatchedMesh) if (U._multiDrawInstances !== null) _s("THREE.WebGLRenderer: renderMultiDrawInstances has been deprecated and will be removed in r184. Append to renderMultiDraw arguments and use indirection."), rt.renderMultiDrawInstances(U._multiDrawStarts, U._multiDrawCounts, U._multiDrawCount, U._multiDrawInstances);
        else if (Fe.get("WEBGL_multi_draw")) rt.renderMultiDraw(U._multiDrawStarts, U._multiDrawCounts, U._multiDrawCount);
        else {
          let Ee = U._multiDrawStarts, mt = U._multiDrawCounts, Ze = U._multiDrawCount, en = de ? A.get(de).bytesPerElement : 1, ts = ye.get(z).currentProgram.getUniforms();
          for (let tn = 0; tn < Ze; tn++) ts.setValue(I, "_gl_DrawID", tn), rt.render(Ee[tn] / en, mt[tn]);
        }
        else if (U.isInstancedMesh) rt.renderInstances(Xe, vt, U.count);
        else if (k.isInstancedBufferGeometry) {
          let Ee = k._maxInstanceCount !== void 0 ? k._maxInstanceCount : 1 / 0, mt = Math.min(k.instanceCount, Ee);
          rt.renderInstances(Xe, vt, mt);
        } else rt.render(Xe, vt);
      };
      function lt(b, D, k) {
        b.transparent === true && b.side === Gt && b.forceSinglePass === false ? (b.side = Ht, b.needsUpdate = true, qr(b, D, k), b.side = Mn, b.needsUpdate = true, qr(b, D, k), b.side = Gt) : qr(b, D, k);
      }
      this.compile = function(b, D, k = null) {
        k === null && (k = b), p = Se.get(k), p.init(D), v.push(p), k.traverseVisible(function(U) {
          U.isLight && U.layers.test(D.layers) && (p.pushLight(U), U.castShadow && p.pushShadow(U));
        }), b !== k && b.traverseVisible(function(U) {
          U.isLight && U.layers.test(D.layers) && (p.pushLight(U), U.castShadow && p.pushShadow(U));
        }), p.setupLights();
        let z = /* @__PURE__ */ new Set();
        return b.traverse(function(U) {
          if (!(U.isMesh || U.isPoints || U.isLine || U.isSprite)) return;
          let ee = U.material;
          if (ee) if (Array.isArray(ee)) for (let ce = 0; ce < ee.length; ce++) {
            let me = ee[ce];
            lt(me, k, U), z.add(me);
          }
          else lt(ee, k, U), z.add(ee);
        }), p = v.pop(), z;
      }, this.compileAsync = function(b, D, k = null) {
        let z = this.compile(b, D, k);
        return new Promise((U) => {
          function ee() {
            if (z.forEach(function(ce) {
              ye.get(ce).currentProgram.isReady() && z.delete(ce);
            }), z.size === 0) {
              U(b);
              return;
            }
            setTimeout(ee, 10);
          }
          Fe.get("KHR_parallel_shader_compile") !== null ? ee() : setTimeout(ee, 10);
        });
      };
      let et = null;
      function qn(b) {
        et && et(b);
      }
      function Nn() {
        Ii.stop();
      }
      function sh() {
        Ii.start();
      }
      let Ii = new Zu();
      Ii.setAnimationLoop(qn), typeof self < "u" && Ii.setContext(self), this.setAnimationLoop = function(b) {
        et = b, ne.setAnimationLoop(b), b === null ? Ii.stop() : Ii.start();
      }, ne.addEventListener("sessionstart", Nn), ne.addEventListener("sessionend", sh), this.render = function(b, D) {
        if (D !== void 0 && D.isCamera !== true) {
          console.error("THREE.WebGLRenderer.render: camera is not an instance of THREE.Camera.");
          return;
        }
        if (C === true) return;
        if (b.matrixWorldAutoUpdate === true && b.updateMatrixWorld(), D.parent === null && D.matrixWorldAutoUpdate === true && D.updateMatrixWorld(), ne.enabled === true && ne.isPresenting === true && (ne.cameraAutoUpdate === true && ne.updateCamera(D), D = ne.getCamera()), b.isScene === true && b.onBeforeRender(S, b, D, E), p = Se.get(b, v.length), p.init(D), v.push(p), j.multiplyMatrices(D.projectionMatrix,
        D.matrixWorldInverse), ot.setFromProjectionMatrix(j, bn, D.reversedDepth), Z = this.localClippingEnabled, Qe = re.init(this.clippingPlanes, Z), m = W.get(b, T.length), m.init(), T.push(m), ne.enabled === true && ne.isPresenting === true) {
          let ee = S.xr.getDepthSensingMesh();
          ee !== null && hl(ee, D, -1 / 0, S.sortObjects);
        }
        hl(b, D, 0, S.sortObjects), m.finish(), S.sortObjects === true && m.sort(se, ue), $e = ne.enabled === false || ne.isPresenting === false || ne.hasDepthSensing() === false, $e && be.addToRenderList(m, b), this.info.render.frame++, Qe === true && re.beginShadows();
        let k = p.state.shadowsArray;
        xe.render(k, b, D), Qe === true && re.endShadows(), this.info.autoReset === true && this.info.reset();
        let z = m.opaque, U = m.transmissive;
        if (p.setupLights(), D.isArrayCamera) {
          let ee = D.cameras;
          if (U.length > 0) for (let ce = 0, me = ee.length; ce < me; ce++) {
            let de = ee[ce];
            ah(z, U, b, de);
          }
          $e && be.render(b);
          for (let ce = 0, me = ee.length; ce < me; ce++) {
            let de = ee[ce];
            rh(m, b, de, de.viewport);
          }
        } else U.length > 0 && ah(z, U, b, D), $e && be.render(b), rh(m, b, D);
        E !== null && w === 0 && (ze.updateMultisampleRenderTarget(E), ze.updateRenderTargetMipmap(E)), b.isScene === true && b.onAfterRender(S, b, D), le.resetDefaultState(), x = -1, M = null, v.pop(), v.length > 0 ? (p = v[v.length - 1], Qe === true && re.setGlobalState(S.clippingPlanes, p.state.camera)) : p = null, T.pop(), T.length > 0 ? m = T[T.length - 1] : m = null;
      };
      function hl(b, D, k, z) {
        if (b.visible === false) return;
        if (b.layers.test(D.layers)) {
          if (b.isGroup) k = b.renderOrder;
          else if (b.isLOD) b.autoUpdate === true && b.update(D);
          else if (b.isLight) p.pushLight(b), b.castShadow && p.pushShadow(b);
          else if (b.isSprite) {
            if (!b.frustumCulled || ot.intersectsSprite(b)) {
              z && De.setFromMatrixPosition(b.matrixWorld).applyMatrix4(j);
              let ce = B.update(b), me = b.material;
              me.visible && m.push(b, ce, me, k, De.z, null);
            }
          } else if ((b.isMesh || b.isLine || b.isPoints) && (!b.frustumCulled || ot.intersectsObject(b))) {
            let ce = B.update(b), me = b.material;
            if (z && (b.boundingSphere !== void 0 ? (b.boundingSphere === null && b.computeBoundingSphere(), De.copy(b.boundingSphere.center)) : (ce.boundingSphere === null && ce.computeBoundingSphere(), De.copy(ce.boundingSphere.center)), De.applyMatrix4(b.matrixWorld).applyMatrix4(j)), Array.isArray(me)) {
              let de = ce.groups;
              for (let Ae = 0, Pe = de.length; Ae < Pe; Ae++) {
                let Te = de[Ae], Xe = me[Te.materialIndex];
                Xe && Xe.visible && m.push(b, ce, Xe, k, De.z, Te);
              }
            } else me.visible && m.push(b, ce, me, k, De.z, null);
          }
        }
        let ee = b.children;
        for (let ce = 0, me = ee.length; ce < me; ce++) hl(ee[ce], D, k, z);
      }
      function rh(b, D, k, z) {
        let U = b.opaque, ee = b.transmissive, ce = b.transparent;
        p.setupLightsView(k), Qe === true && re.setGlobalState(S.clippingPlanes, k), z && ve.viewport(P.copy(z)), U.length > 0 && Xr(U, D, k), ee.length > 0 && Xr(ee, D, k), ce.length > 0 && Xr(ce, D, k), ve.buffers.depth.setTest(true), ve.buffers.depth.setMask(true), ve.buffers.color.setMask(true), ve.setPolygonOffset(false);
      }
      function ah(b, D, k, z) {
        if ((k.isScene === true ? k.overrideMaterial : null) !== null) return;
        p.state.transmissionRenderTarget[z.id] === void 0 && (p.state.transmissionRenderTarget[z.id] = new On(1, 1, { generateMipmaps: true, type: Fe.has("EXT_color_buffer_half_float") || Fe.has("EXT_color_buffer_float") ? As : En, minFilter: Si, samples: 4, stencilBuffer: r, resolveDepthBuffer: false, resolveStencilBuffer: false, colorSpace: Ye.workingColorSpace }));
        let ee = p.state.transmissionRenderTarget[z.id], ce = z.viewport || P;
        ee.setSize(ce.z * S.transmissionResolutionScale, ce.w * S.transmissionResolutionScale);
        let me = S.getRenderTarget(), de = S.getActiveCubeFace(), Ae = S.getActiveMipmapLevel();
        S.setRenderTarget(ee), S.getClearColor(V), X = S.getClearAlpha(), X < 1 && S.setClearColor(16777215, 0.5), S.clear(), $e && be.render(k);
        let Pe = S.toneMapping;
        S.toneMapping = si;
        let Te = z.viewport;
        if (z.viewport !== void 0 && (z.viewport = void 0), p.setupLightsView(z), Qe === true && re.setGlobalState(S.clippingPlanes, z), Xr(b, k, z), ze.updateMultisampleRenderTarget(ee), ze.updateRenderTargetMipmap(ee), Fe.has("WEBGL_multisampled_render_to_texture") === false) {
          let Xe = false;
          for (let it = 0, vt = D.length; it < vt; it++) {
            let ht = D[it], rt = ht.object, Ee = ht.geometry, mt = ht.material, Ze = ht.group;
            if (mt.side === Gt && rt.layers.test(z.layers)) {
              let en = mt.side;
              mt.side = Ht, mt.needsUpdate = true, oh(rt, k, z, Ee, mt, Ze), mt.side = en, mt.needsUpdate = true, Xe = true;
            }
          }
          Xe === true && (ze.updateMultisampleRenderTarget(ee), ze.updateRenderTargetMipmap(ee));
        }
        S.setRenderTarget(me, de, Ae), S.setClearColor(V, X), Te !== void 0 && (z.viewport = Te), S.toneMapping = Pe;
      }
      function Xr(b, D, k) {
        let z = D.isScene === true ? D.overrideMaterial : null;
        for (let U = 0, ee = b.length; U < ee; U++) {
          let ce = b[U], me = ce.object, de = ce.geometry, Ae = ce.group, Pe = ce.material;
          Pe.allowOverride === true && z !== null && (Pe = z), me.layers.test(k.layers) && oh(me, D, k, de, Pe, Ae);
        }
      }
      function oh(b, D, k, z, U, ee) {
        b.onBeforeRender(S, D, k, z, U, ee), b.modelViewMatrix.multiplyMatrices(k.matrixWorldInverse, b.matrixWorld), b.normalMatrix.getNormalMatrix(b.modelViewMatrix), U.onBeforeRender(S, D, k, z, b, ee), U.transparent === true && U.side === Gt && U.forceSinglePass === false ? (U.side = Ht, U.needsUpdate = true, S.renderBufferDirect(k, D, z, U, b, ee), U.side = Mn, U.needsUpdate = true, S.renderBufferDirect(
        k, D, z, U, b, ee), U.side = Gt) : S.renderBufferDirect(k, D, z, U, b, ee), b.onAfterRender(S, D, k, z, U, ee);
      }
      function qr(b, D, k) {
        D.isScene !== true && (D = we);
        let z = ye.get(b), U = p.state.lights, ee = p.state.shadowsArray, ce = U.state.version, me = q.getParameters(b, U.state, ee, D, k), de = q.getProgramCacheKey(me), Ae = z.programs;
        z.environment = b.isMeshStandardMaterial ? D.environment : null, z.fog = D.fog, z.envMap = (b.isMeshStandardMaterial ? xt : Et).get(b.envMap || z.environment), z.envMapRotation = z.environment !== null && b.envMap === null ? D.environmentRotation : b.envMapRotation, Ae === void 0 && (b.addEventListener("dispose", J), Ae = /* @__PURE__ */ new Map(), z.programs = Ae);
        let Pe = Ae.get(de);
        if (Pe !== void 0) {
          if (z.currentProgram === Pe && z.lightsStateVersion === ce) return ch(b, me), Pe;
        } else me.uniforms = q.getUniforms(b), b.onBeforeCompile(me, S), Pe = q.acquireProgram(me, de), Ae.set(de, Pe), z.uniforms = me.uniforms;
        let Te = z.uniforms;
        return (!b.isShaderMaterial && !b.isRawShaderMaterial || b.clipping === true) && (Te.clippingPlanes = re.uniform), ch(b, me), z.needsLights = Id(b), z.lightsStateVersion = ce, z.needsLights && (Te.ambientLightColor.value = U.state.ambient, Te.lightProbe.value = U.state.probe, Te.directionalLights.value = U.state.directional, Te.directionalLightShadows.value = U.state.directionalShadow, Te.
        spotLights.value = U.state.spot, Te.spotLightShadows.value = U.state.spotShadow, Te.rectAreaLights.value = U.state.rectArea, Te.ltc_1.value = U.state.rectAreaLTC1, Te.ltc_2.value = U.state.rectAreaLTC2, Te.pointLights.value = U.state.point, Te.pointLightShadows.value = U.state.pointShadow, Te.hemisphereLights.value = U.state.hemi, Te.directionalShadowMap.value = U.state.directionalShadowMap,
        Te.directionalShadowMatrix.value = U.state.directionalShadowMatrix, Te.spotShadowMap.value = U.state.spotShadowMap, Te.spotLightMatrix.value = U.state.spotLightMatrix, Te.spotLightMap.value = U.state.spotLightMap, Te.pointShadowMap.value = U.state.pointShadowMap, Te.pointShadowMatrix.value = U.state.pointShadowMatrix), z.currentProgram = Pe, z.uniformsList = null, Pe;
      }
      function lh(b) {
        if (b.uniformsList === null) {
          let D = b.currentProgram.getUniforms();
          b.uniformsList = Ls.seqWithValue(D.seq, b.uniforms);
        }
        return b.uniformsList;
      }
      function ch(b, D) {
        let k = ye.get(b);
        k.outputColorSpace = D.outputColorSpace, k.batching = D.batching, k.batchingColor = D.batchingColor, k.instancing = D.instancing, k.instancingColor = D.instancingColor, k.instancingMorph = D.instancingMorph, k.skinning = D.skinning, k.morphTargets = D.morphTargets, k.morphNormals = D.morphNormals, k.morphColors = D.morphColors, k.morphTargetsCount = D.morphTargetsCount, k.numClippingPlanes =
        D.numClippingPlanes, k.numIntersection = D.numClipIntersection, k.vertexAlphas = D.vertexAlphas, k.vertexTangents = D.vertexTangents, k.toneMapping = D.toneMapping;
      }
      function Rd(b, D, k, z, U) {
        D.isScene !== true && (D = we), ze.resetTextureUnits();
        let ee = D.fog, ce = z.isMeshStandardMaterial ? D.environment : null, me = E === null ? S.outputColorSpace : E.isXRRenderTarget === true ? E.texture.colorSpace : Bi, de = (z.isMeshStandardMaterial ? xt : Et).get(z.envMap || ce), Ae = z.vertexColors === true && !!k.attributes.color && k.attributes.color.itemSize === 4, Pe = !!k.attributes.tangent && (!!z.normalMap || z.anisotropy > 0), Te = !!k.
        morphAttributes.position, Xe = !!k.morphAttributes.normal, it = !!k.morphAttributes.color, vt = si;
        z.toneMapped && (E === null || E.isXRRenderTarget === true) && (vt = S.toneMapping);
        let ht = k.morphAttributes.position || k.morphAttributes.normal || k.morphAttributes.color, rt = ht !== void 0 ? ht.length : 0, Ee = ye.get(z), mt = p.state.lights;
        if (Qe === true && (Z === true || b !== M)) {
          let kt = b === M && z.id === x;
          re.setState(z, b, kt);
        }
        let Ze = false;
        z.version === Ee.__version ? (Ee.needsLights && Ee.lightsStateVersion !== mt.state.version || Ee.outputColorSpace !== me || U.isBatchedMesh && Ee.batching === false || !U.isBatchedMesh && Ee.batching === true || U.isBatchedMesh && Ee.batchingColor === true && U.colorTexture === null || U.isBatchedMesh && Ee.batchingColor === false && U.colorTexture !== null || U.isInstancedMesh && Ee.instancing ===
        false || !U.isInstancedMesh && Ee.instancing === true || U.isSkinnedMesh && Ee.skinning === false || !U.isSkinnedMesh && Ee.skinning === true || U.isInstancedMesh && Ee.instancingColor === true && U.instanceColor === null || U.isInstancedMesh && Ee.instancingColor === false && U.instanceColor !== null || U.isInstancedMesh && Ee.instancingMorph === true && U.morphTexture === null || U.isInstancedMesh &&
        Ee.instancingMorph === false && U.morphTexture !== null || Ee.envMap !== de || z.fog === true && Ee.fog !== ee || Ee.numClippingPlanes !== void 0 && (Ee.numClippingPlanes !== re.numPlanes || Ee.numIntersection !== re.numIntersection) || Ee.vertexAlphas !== Ae || Ee.vertexTangents !== Pe || Ee.morphTargets !== Te || Ee.morphNormals !== Xe || Ee.morphColors !== it || Ee.toneMapping !== vt ||
        Ee.morphTargetsCount !== rt) && (Ze = true) : (Ze = true, Ee.__version = z.version);
        let en = Ee.currentProgram;
        Ze === true && (en = qr(z, D, U));
        let ts = false, tn = false, qs = false, gt = en.getUniforms(), dn = Ee.uniforms;
        if (ve.useProgram(en.program) && (ts = true, tn = true, qs = true), z.id !== x && (x = z.id, tn = true), ts || M !== b) {
          ve.buffers.depth.getReversed() && b.reversedDepth !== true && (b._reversedDepth = true, b.updateProjectionMatrix()), gt.setValue(I, "projectionMatrix", b.projectionMatrix), gt.setValue(I, "viewMatrix", b.matrixWorldInverse);
          let Xt = gt.map.cameraPosition;
          Xt !== void 0 && Xt.setValue(I, pe.setFromMatrixPosition(b.matrixWorld)), Ie.logarithmicDepthBuffer && gt.setValue(I, "logDepthBufFC", 2 / (Math.log(b.far + 1) / Math.LN2)), (z.isMeshPhongMaterial || z.isMeshToonMaterial || z.isMeshLambertMaterial || z.isMeshBasicMaterial || z.isMeshStandardMaterial || z.isShaderMaterial) && gt.setValue(I, "isOrthographic", b.isOrthographicCamera === true),
          M !== b && (M = b, tn = true, qs = true);
        }
        if (U.isSkinnedMesh) {
          gt.setOptional(I, U, "bindMatrix"), gt.setOptional(I, U, "bindMatrixInverse");
          let kt = U.skeleton;
          kt && (kt.boneTexture === null && kt.computeBoneTexture(), gt.setValue(I, "boneTexture", kt.boneTexture, ze));
        }
        U.isBatchedMesh && (gt.setOptional(I, U, "batchingTexture"), gt.setValue(I, "batchingTexture", U._matricesTexture, ze), gt.setOptional(I, U, "batchingIdTexture"), gt.setValue(I, "batchingIdTexture", U._indirectTexture, ze), gt.setOptional(I, U, "batchingColorTexture"), U._colorsTexture !== null && gt.setValue(I, "batchingColorTexture", U._colorsTexture, ze));
        let fn = k.morphAttributes;
        if ((fn.position !== void 0 || fn.normal !== void 0 || fn.color !== void 0) && te.update(U, k, en), (tn || Ee.receiveShadow !== U.receiveShadow) && (Ee.receiveShadow = U.receiveShadow, gt.setValue(I, "receiveShadow", U.receiveShadow)), z.isMeshGouraudMaterial && z.envMap !== null && (dn.envMap.value = de, dn.flipEnvMap.value = de.isCubeTexture && de.isRenderTargetTexture === false ? -1 : 1),
        z.isMeshStandardMaterial && z.envMap === null && D.environment !== null && (dn.envMapIntensity.value = D.environmentIntensity), tn && (gt.setValue(I, "toneMappingExposure", S.toneMappingExposure), Ee.needsLights && Cd(dn, qs), ee && z.fog === true && K.refreshFogUniforms(dn, ee), K.refreshMaterialUniforms(dn, z, H, ie, p.state.transmissionRenderTarget[b.id]), Ls.upload(I, lh(Ee), dn, ze)),
        z.isShaderMaterial && z.uniformsNeedUpdate === true && (Ls.upload(I, lh(Ee), dn, ze), z.uniformsNeedUpdate = false), z.isSpriteMaterial && gt.setValue(I, "center", U.center), gt.setValue(I, "modelViewMatrix", U.modelViewMatrix), gt.setValue(I, "normalMatrix", U.normalMatrix), gt.setValue(I, "modelMatrix", U.matrixWorld), z.isShaderMaterial || z.isRawShaderMaterial) {
          let kt = z.uniformsGroups;
          for (let Xt = 0, ul = kt.length; Xt < ul; Xt++) {
            let Pi = kt[Xt];
            Be.update(Pi, en), Be.bind(Pi, en);
          }
        }
        return en;
      }
      function Cd(b, D) {
        b.ambientLightColor.needsUpdate = D, b.lightProbe.needsUpdate = D, b.directionalLights.needsUpdate = D, b.directionalLightShadows.needsUpdate = D, b.pointLights.needsUpdate = D, b.pointLightShadows.needsUpdate = D, b.spotLights.needsUpdate = D, b.spotLightShadows.needsUpdate = D, b.rectAreaLights.needsUpdate = D, b.hemisphereLights.needsUpdate = D;
      }
      function Id(b) {
        return b.isMeshLambertMaterial || b.isMeshToonMaterial || b.isMeshPhongMaterial || b.isMeshStandardMaterial || b.isShadowMaterial || b.isShaderMaterial && b.lights === true;
      }
      this.getActiveCubeFace = function() {
        return R;
      }, this.getActiveMipmapLevel = function() {
        return w;
      }, this.getRenderTarget = function() {
        return E;
      }, this.setRenderTargetTextures = function(b, D, k) {
        let z = ye.get(b);
        z.__autoAllocateDepthBuffer = b.resolveDepthBuffer === false, z.__autoAllocateDepthBuffer === false && (z.__useRenderToTexture = false), ye.get(b.texture).__webglTexture = D, ye.get(b.depthTexture).__webglTexture = z.__autoAllocateDepthBuffer ? void 0 : k, z.__hasExternalTextures = true;
      }, this.setRenderTargetFramebuffer = function(b, D) {
        let k = ye.get(b);
        k.__webglFramebuffer = D, k.__useDefaultFramebuffer = D === void 0;
      };
      let Pd = I.createFramebuffer();
      this.setRenderTarget = function(b, D = 0, k = 0) {
        E = b, R = D, w = k;
        let z = true, U = null, ee = false, ce = false;
        if (b) {
          let de = ye.get(b);
          if (de.__useDefaultFramebuffer !== void 0) ve.bindFramebuffer(I.FRAMEBUFFER, null), z = false;
          else if (de.__webglFramebuffer === void 0) ze.setupRenderTarget(b);
          else if (de.__hasExternalTextures) ze.rebindTextures(b, ye.get(b.texture).__webglTexture, ye.get(b.depthTexture).__webglTexture);
          else if (b.depthBuffer) {
            let Te = b.depthTexture;
            if (de.__boundDepthTexture !== Te) {
              if (Te !== null && ye.has(Te) && (b.width !== Te.image.width || b.height !== Te.image.height)) throw new Error("WebGLRenderTarget: Attached DepthTexture is initialized to the incorrect size.");
              ze.setupDepthRenderbuffer(b);
            }
          }
          let Ae = b.texture;
          (Ae.isData3DTexture || Ae.isDataArrayTexture || Ae.isCompressedArrayTexture) && (ce = true);
          let Pe = ye.get(b).__webglFramebuffer;
          b.isWebGLCubeRenderTarget ? (Array.isArray(Pe[D]) ? U = Pe[D][k] : U = Pe[D], ee = true) : b.samples > 0 && ze.useMultisampledRTT(b) === false ? U = ye.get(b).__webglMultisampledFramebuffer : Array.isArray(Pe) ? U = Pe[k] : U = Pe, P.copy(b.viewport), N.copy(b.scissor), O = b.scissorTest;
        } else P.copy(ge).multiplyScalar(H).floor(), N.copy(Ne).multiplyScalar(H).floor(), O = Ke;
        if (k !== 0 && (U = Pd), ve.bindFramebuffer(I.FRAMEBUFFER, U) && z && ve.drawBuffers(b, U), ve.viewport(P), ve.scissor(N), ve.setScissorTest(O), ee) {
          let de = ye.get(b.texture);
          I.framebufferTexture2D(I.FRAMEBUFFER, I.COLOR_ATTACHMENT0, I.TEXTURE_CUBE_MAP_POSITIVE_X + D, de.__webglTexture, k);
        } else if (ce) {
          let de = D;
          for (let Ae = 0; Ae < b.textures.length; Ae++) {
            let Pe = ye.get(b.textures[Ae]);
            I.framebufferTextureLayer(I.FRAMEBUFFER, I.COLOR_ATTACHMENT0 + Ae, Pe.__webglTexture, k, de);
          }
        } else if (b !== null && k !== 0) {
          let de = ye.get(b.texture);
          I.framebufferTexture2D(I.FRAMEBUFFER, I.COLOR_ATTACHMENT0, I.TEXTURE_2D, de.__webglTexture, k);
        }
        x = -1;
      }, this.readRenderTargetPixels = function(b, D, k, z, U, ee, ce, me = 0) {
        if (!(b && b.isWebGLRenderTarget)) {
          console.error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");
          return;
        }
        let de = ye.get(b).__webglFramebuffer;
        if (b.isWebGLCubeRenderTarget && ce !== void 0 && (de = de[ce]), de) {
          ve.bindFramebuffer(I.FRAMEBUFFER, de);
          try {
            let Ae = b.textures[me], Pe = Ae.format, Te = Ae.type;
            if (!Ie.textureFormatReadable(Pe)) {
              console.error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not in RGBA or implementation defined format.");
              return;
            }
            if (!Ie.textureTypeReadable(Te)) {
              console.error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not in UnsignedByteType or implementation defined type.");
              return;
            }
            D >= 0 && D <= b.width - z && k >= 0 && k <= b.height - U && (b.textures.length > 1 && I.readBuffer(I.COLOR_ATTACHMENT0 + me), I.readPixels(D, k, z, U, Me.convert(Pe), Me.convert(Te), ee));
          } finally {
            let Ae = E !== null ? ye.get(E).__webglFramebuffer : null;
            ve.bindFramebuffer(I.FRAMEBUFFER, Ae);
          }
        }
      }, this.readRenderTargetPixelsAsync = async function(b, D, k, z, U, ee, ce, me = 0) {
        if (!(b && b.isWebGLRenderTarget)) throw new Error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");
        let de = ye.get(b).__webglFramebuffer;
        if (b.isWebGLCubeRenderTarget && ce !== void 0 && (de = de[ce]), de) if (D >= 0 && D <= b.width - z && k >= 0 && k <= b.height - U) {
          ve.bindFramebuffer(I.FRAMEBUFFER, de);
          let Ae = b.textures[me], Pe = Ae.format, Te = Ae.type;
          if (!Ie.textureFormatReadable(Pe)) throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in RGBA or implementation defined format.");
          if (!Ie.textureTypeReadable(Te)) throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in UnsignedByteType or implementation defined type.");
          let Xe = I.createBuffer();
          I.bindBuffer(I.PIXEL_PACK_BUFFER, Xe), I.bufferData(I.PIXEL_PACK_BUFFER, ee.byteLength, I.STREAM_READ), b.textures.length > 1 && I.readBuffer(I.COLOR_ATTACHMENT0 + me), I.readPixels(D, k, z, U, Me.convert(Pe), Me.convert(Te), 0);
          let it = E !== null ? ye.get(E).__webglFramebuffer : null;
          ve.bindFramebuffer(I.FRAMEBUFFER, it);
          let vt = I.fenceSync(I.SYNC_GPU_COMMANDS_COMPLETE, 0);
          return I.flush(), await Mu(I, vt, 4), I.bindBuffer(I.PIXEL_PACK_BUFFER, Xe), I.getBufferSubData(I.PIXEL_PACK_BUFFER, 0, ee), I.deleteBuffer(Xe), I.deleteSync(vt), ee;
        } else throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: requested read bounds are out of range.");
      }, this.copyFramebufferToTexture = function(b, D = null, k = 0) {
        let z = Math.pow(2, -k), U = Math.floor(b.image.width * z), ee = Math.floor(b.image.height * z), ce = D !== null ? D.x : 0, me = D !== null ? D.y : 0;
        ze.setTexture2D(b, 0), I.copyTexSubImage2D(I.TEXTURE_2D, k, 0, 0, ce, me, U, ee), ve.unbindTexture();
      };
      let Ld = I.createFramebuffer(), Dd = I.createFramebuffer();
      this.copyTextureToTexture = function(b, D, k = null, z = null, U = 0, ee = null) {
        ee === null && (U !== 0 ? (_s("WebGLRenderer: copyTextureToTexture function signature has changed to support src and dst mipmap levels."), ee = U, U = 0) : ee = 0);
        let ce, me, de, Ae, Pe, Te, Xe, it, vt, ht = b.isCompressedTexture ? b.mipmaps[ee] : b.image;
        if (k !== null) ce = k.max.x - k.min.x, me = k.max.y - k.min.y, de = k.isBox3 ? k.max.z - k.min.z : 1, Ae = k.min.x, Pe = k.min.y, Te = k.isBox3 ? k.min.z : 0;
        else {
          let fn = Math.pow(2, -U);
          ce = Math.floor(ht.width * fn), me = Math.floor(ht.height * fn), b.isDataArrayTexture ? de = ht.depth : b.isData3DTexture ? de = Math.floor(ht.depth * fn) : de = 1, Ae = 0, Pe = 0, Te = 0;
        }
        z !== null ? (Xe = z.x, it = z.y, vt = z.z) : (Xe = 0, it = 0, vt = 0);
        let rt = Me.convert(D.format), Ee = Me.convert(D.type), mt;
        D.isData3DTexture ? (ze.setTexture3D(D, 0), mt = I.TEXTURE_3D) : D.isDataArrayTexture || D.isCompressedArrayTexture ? (ze.setTexture2DArray(D, 0), mt = I.TEXTURE_2D_ARRAY) : (ze.setTexture2D(D, 0), mt = I.TEXTURE_2D), I.pixelStorei(I.UNPACK_FLIP_Y_WEBGL, D.flipY), I.pixelStorei(I.UNPACK_PREMULTIPLY_ALPHA_WEBGL, D.premultiplyAlpha), I.pixelStorei(I.UNPACK_ALIGNMENT, D.unpackAlignment);
        let Ze = I.getParameter(I.UNPACK_ROW_LENGTH), en = I.getParameter(I.UNPACK_IMAGE_HEIGHT), ts = I.getParameter(I.UNPACK_SKIP_PIXELS), tn = I.getParameter(I.UNPACK_SKIP_ROWS), qs = I.getParameter(I.UNPACK_SKIP_IMAGES);
        I.pixelStorei(I.UNPACK_ROW_LENGTH, ht.width), I.pixelStorei(I.UNPACK_IMAGE_HEIGHT, ht.height), I.pixelStorei(I.UNPACK_SKIP_PIXELS, Ae), I.pixelStorei(I.UNPACK_SKIP_ROWS, Pe), I.pixelStorei(I.UNPACK_SKIP_IMAGES, Te);
        let gt = b.isDataArrayTexture || b.isData3DTexture, dn = D.isDataArrayTexture || D.isData3DTexture;
        if (b.isDepthTexture) {
          let fn = ye.get(b), kt = ye.get(D), Xt = ye.get(fn.__renderTarget), ul = ye.get(kt.__renderTarget);
          ve.bindFramebuffer(I.READ_FRAMEBUFFER, Xt.__webglFramebuffer), ve.bindFramebuffer(I.DRAW_FRAMEBUFFER, ul.__webglFramebuffer);
          for (let Pi = 0; Pi < de; Pi++) gt && (I.framebufferTextureLayer(I.READ_FRAMEBUFFER, I.COLOR_ATTACHMENT0, ye.get(b).__webglTexture, U, Te + Pi), I.framebufferTextureLayer(I.DRAW_FRAMEBUFFER, I.COLOR_ATTACHMENT0, ye.get(D).__webglTexture, ee, vt + Pi)), I.blitFramebuffer(Ae, Pe, ce, me, Xe, it, ce, me, I.DEPTH_BUFFER_BIT, I.NEAREST);
          ve.bindFramebuffer(I.READ_FRAMEBUFFER, null), ve.bindFramebuffer(I.DRAW_FRAMEBUFFER, null);
        } else if (U !== 0 || b.isRenderTargetTexture || ye.has(b)) {
          let fn = ye.get(b), kt = ye.get(D);
          ve.bindFramebuffer(I.READ_FRAMEBUFFER, Ld), ve.bindFramebuffer(I.DRAW_FRAMEBUFFER, Dd);
          for (let Xt = 0; Xt < de; Xt++) gt ? I.framebufferTextureLayer(I.READ_FRAMEBUFFER, I.COLOR_ATTACHMENT0, fn.__webglTexture, U, Te + Xt) : I.framebufferTexture2D(I.READ_FRAMEBUFFER, I.COLOR_ATTACHMENT0, I.TEXTURE_2D, fn.__webglTexture, U), dn ? I.framebufferTextureLayer(I.DRAW_FRAMEBUFFER, I.COLOR_ATTACHMENT0, kt.__webglTexture, ee, vt + Xt) : I.framebufferTexture2D(I.DRAW_FRAMEBUFFER, I.COLOR_ATTACHMENT0,
          I.TEXTURE_2D, kt.__webglTexture, ee), U !== 0 ? I.blitFramebuffer(Ae, Pe, ce, me, Xe, it, ce, me, I.COLOR_BUFFER_BIT, I.NEAREST) : dn ? I.copyTexSubImage3D(mt, ee, Xe, it, vt + Xt, Ae, Pe, ce, me) : I.copyTexSubImage2D(mt, ee, Xe, it, Ae, Pe, ce, me);
          ve.bindFramebuffer(I.READ_FRAMEBUFFER, null), ve.bindFramebuffer(I.DRAW_FRAMEBUFFER, null);
        } else dn ? b.isDataTexture || b.isData3DTexture ? I.texSubImage3D(mt, ee, Xe, it, vt, ce, me, de, rt, Ee, ht.data) : D.isCompressedArrayTexture ? I.compressedTexSubImage3D(mt, ee, Xe, it, vt, ce, me, de, rt, ht.data) : I.texSubImage3D(mt, ee, Xe, it, vt, ce, me, de, rt, Ee, ht) : b.isDataTexture ? I.texSubImage2D(I.TEXTURE_2D, ee, Xe, it, ce, me, rt, Ee, ht.data) : b.isCompressedTexture ?
        I.compressedTexSubImage2D(I.TEXTURE_2D, ee, Xe, it, ht.width, ht.height, rt, ht.data) : I.texSubImage2D(I.TEXTURE_2D, ee, Xe, it, ce, me, rt, Ee, ht);
        I.pixelStorei(I.UNPACK_ROW_LENGTH, Ze), I.pixelStorei(I.UNPACK_IMAGE_HEIGHT, en), I.pixelStorei(I.UNPACK_SKIP_PIXELS, ts), I.pixelStorei(I.UNPACK_SKIP_ROWS, tn), I.pixelStorei(I.UNPACK_SKIP_IMAGES, qs), ee === 0 && D.generateMipmaps && I.generateMipmap(mt), ve.unbindTexture();
      }, this.initRenderTarget = function(b) {
        ye.get(b).__webglFramebuffer === void 0 && ze.setupRenderTarget(b);
      }, this.initTexture = function(b) {
        b.isCubeTexture ? ze.setTextureCube(b, 0) : b.isData3DTexture ? ze.setTexture3D(b, 0) : b.isDataArrayTexture || b.isCompressedArrayTexture ? ze.setTexture2DArray(b, 0) : ze.setTexture2D(b, 0), ve.unbindTexture();
      }, this.resetState = function() {
        R = 0, w = 0, E = null, ve.reset(), le.reset();
      }, typeof __THREE_DEVTOOLS__ < "u" && __THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe", { detail: this }));
    }
    get coordinateSystem() {
      return bn;
    }
    get outputColorSpace() {
      return this._outputColorSpace;
    }
    set outputColorSpace(e) {
      this._outputColorSpace = e;
      let t = this.getContext();
      t.drawingBufferColorSpace = Ye._getDrawingBufferColorSpace(e), t.unpackColorSpace = Ye._getUnpackColorSpace();
    }
  };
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
    return Rn(1024, 512, (e) => {
      let t = i.a;
      e.fillStyle = "#070e20", e.fillRect(123, 101, 778, 310), e.strokeStyle = "#a6c4fa", e.lineWidth = 6, e.strokeRect(124, 102, 776, 308), e.globalCompositeOperation = "lighter", ln(e, 512, 256, 501, [t + "3c", t + "1f", t + "00"], 0.5);
      for (let n = 0; n < 8; n++) for (let s = 0; s < 3; s++) {
        let r = 176 + n * 96, a = 160 + s * 96;
        e.strokeStyle = i.a, e.lineWidth = 4, e.strokeRect(r - 44, a - 44, 88, 88), ln(e, r, a, 58, ["#ffffff", "#ffffff", t + "94", t + "00"]), ln(e, r, a, 32, ["#ffffff", "#ffffff", "#eaffffb8"]);
      }
    });
  }
  function Zg(i) {
    return Rn(512, 256, (e) => {
      ln(e, 256, 128, 255, ["#bdeaff55", i.a + "39", i.a + "1a", i.a + "00"], 0.5);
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
      let a = qg(t), o = e === 0 ? 2.3 : e === 1 ? 1.78 : 1.98, c = [[10.5, -1.48, o + 0.04]];
      e === 0 ? c.push([13, 2.88, 6.87]) : s(Pc(13, o + 0.46, 7.52), e === 1 ? Gg() : Wg());
      for (let [w, E, x] of c) {
        let M = s(Pc(w, E, x), a);
        M.material.color.setHex(0x7a869a)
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
      let f = Yg(t), g = Zg(t), _ = Jg(t);
      for (let w of [-1, 1]) for (let E = 0; E < 2; E++) {
        let x = w * (E === 0 ? e === 1 ? 3.39 : e === 2 ? 3.55 : 2.92 : 7.36), M = E === 0 ? e === 1 ? 3.01 : e === 2 ? 3.02 : 3.18 : 3.75, P = E === 0 ? -4.12 : -7.3;
        if (e !== 1) for (let X of [-1, 1]) {
          let G = x + X * (e === 2 ? 0.44 : 0.5);
          h([G, M + 0.057, P - 0.29], [G, 6, P - 0.29], 0.016, "#252f4b");
        }
        let N = s(new Ft(2.35, 1.16), f, true);
        this.emitters.push(N)
        N.position.set(x, M, P), N.rotation.z = w * (e === 1 ? 1.24 : e === 2 ? -0.16 : 0.13), N.rotation.y = -w * 0.33, e === 1 && N.scale.setScalar(0.7), e === 2 && N.scale.setScalar(0.77);
        let O = s(new Ft(5.2, 2.6), g, true);
        O.position.set(x, M, P + 0.03), this.mist.push(O);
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
        c.fov = 34, c.position.set(0, 1.87, 2.96 + (u ? 0.42 : 0)), c.lookAt(0, u ? 1.64 : 1.786, 0), c.setViewOffset(s, r, -s * (u ? 0.14 : 0.235), 0, s, r), h.root.position.set(0, 0, 0), h.root.rotation.y = -0.4 + (this.reduced ? 0 : 0.07 * Math.sin(this.time * 0.75)), h.acting={time:this.time,action:"idle",side:1,t:0};
      }
      this.previewHero=!t&&ke!=="select"
      this.harbor=Y.harbor!==false
      story.stage.previewBag=previewTrainingRoom()&&!t
      if(story.stage.previewBag){
        c.fov=47;c.position.set(.12,1.82,3.26);c.lookAt(0,1.54,0)
      }
      c.updateProjectionMatrix(), story.stage.breathing=!!t?.breathing,story.stage.player=t?.player, story.stage.state=t, story.stage.subframe=n, story.render(this,!!t&&ke==="fight");
    }
  };
  var kc = ["Puerto Sur", "Distrito Neón", "Gran Coliseo"], qo = { bagDummy:["Muñeco de práctica","Training dummy"],bagMenu:["Bolsa pesada","Heavy bag"],bag:["Bolsa libre","Free training"],bagDrill:["Precisión · 60 s","Precision · 60 s"], campaign: ["Campaña", "Career"], arcade: ["Arcade", "Arcade"], training: ["Entrenamiento", "Training"], trial: ["Contrarreloj", "Time attack"], tutorial: ["Tutorial", "Tutorial"], practice: ["Sparring", "Sparring"], options: ["Ajustes", "Settings"], board: ["Clasificación", "Rankings"], exit: ["Salir", "Exit"], credits: ["Crédit\
os", "Credits"], cam: ["Webcam", "Webcam"], mute: ["Sonido", "Sound"], full: ["Pantalla completa", "Full screen"], lang: ["Idioma", "Language"], rules: ["Combate", "Fight"], access: ["Accesibilidad", "Accessibility"], audio: ["Audio y video", "Audio and video"], keys: ["Controles", "Controls"], back: ["Volver", "Back"], next: ["Continuar", "Continue"], fight: ["Pelear", "Fight"], begin: ["Empezar",
  "Start"], resume: ["Reanudar", "Resume"], menu: ["Menú principal", "Main menu"], restart: ["Reiniciar", "Restart"], pause: ["Pausa", "Pause"], replay: ["Repetición", "Replay"], rematch: ["Revancha", "Rematch"], win: ["Victoria", "Victory"], lose: ["Derrota", "Defeat"], draw: ["Empate", "Draw"], score: ["Puntos", "Points"], round: ["Asalto", "Round"], rounds: ["Asaltos", "Rounds"], length: ["Du\
ración", "Length"], diff: ["Dificultad", "Difficulty"], speed: ["Velocidad", "Speed"], easy: ["Inicial", "Rookie"], normal: ["Clásica", "Classic"], expert: ["Experta", "Expert"], rise: ["Levantarse", "Get up"], hold: ["Mantener", "Hold"], tap: ["Pulsar", "Tap"], big: ["Texto grande", "Large text"], contrast: ["Alto contraste", "High contrast"], motion: ["Reducir movimiento", "Reduce motion"], flashes: [
  "Destellos", "Flashes"], hints: ["Guía de esquiva", "Dodge guide"], captions: ["Avisos de sonido", "Sound captions"], vibe: ["Vibración", "Vibration"], simplified: ["Mando simplificado", "Simple gamepad"], touch: ["Botones táctiles", "Touch controls"], toggle: ["Guardia de un toque", "Toggle guard"], rayMode: ["Trazado de rayos", "Ray tracing"], quality: ["Detalle gráfico", "Graphics quality"], low: ["Bajo", "Low"], mid: ["Medio", "Medi\
um"], high: ["Alto", "High"], meter: ["Monitor de FPS", "FPS meter"], volume: ["Volumen general", "Master volume"], music: ["Música", "Music"], fx: ["Efectos", "Effects"], deadzone: ["Zona muerta", "Stick dead zone"], sens: ["Sensibilidad", "Sensitivity"], on: ["Sí", "On"], off: ["No", "Off"], movement: ["Movimiento", "Move"], pattern: ["Secuencias", "Patterns"], arena: ["Sede", "Venue"], circuit: [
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
do aparezca la flecha, mantené la guardia.", "When the arrow appears, hold guard."], tut2: ["Esperá «¡Ahora!» y esquivá a la derecha.", "Wait for “Now!” and dodge right."], tut3: ["Esquivá y golpeá apenas veas «¡Atacá!».", "Dodge and punch as soon as you see “Strike!”."], tut4: ["Ganás estrellas con precisión. Usá el especial.", "Precision earns stars. Use your special."], tutEarly: [
  "Fue temprano. Esperá a que se llene la barra.", "Too early. Wait for the gauge to fill."], camTip: ["Tocá las zonas con la mano y volvé al centro.", "Reach into each zone, then return to center."], attackHint: ["Altos", "High"], bodyHint: ["Bajos", "Body"], assistText: ["Peleas nuevas", "New fights"], clockMsg: ["Un asalto", "One round"], any: ["Todas", "All"], focus: ["Foco perdido", "Focus\
 lost"], webgl: ["WebGL 2 no está disponible. Activá la aceleración gráfica y reiniciá el navegador.", "WebGL 2 unavailable. Enable hardware acceleration and restart the browser."], restore: ["Se perdió la imagen 3D. Esperando al navegador…", "3D context lost. Waiting for your browser…"], opCover: ["Cubre", "Covers"], zone: ["Zona", "Zone"], fade: ["Ocultar", "Hide"], show: ["Mostrar", "\
Show"], live: ["En vivo", "Live"], cameraZoom: ["Encuadre", "Zoom"], chooseMode: ["Elegí modalidad", "Select mode"], closeReplay: ["Cerrar repetición", "End replay"], pauseDesc: ["Las reglas de combate se aplican en la próxima pelea.", "Fight rules take effect next match."], scoreReset: ["Nueva campaña", "New campaign"], yesReset: ["¿Volver al primer rival? Conservás tu historial.", "Restart\
 at the first rival? Your record stays."], last: ["Última pelea", "Last fight"] }, ad = [["Alto izquierdo", "High left"], ["Alto derecho", "High right"], ["Bajo izquierdo", "Body left"], ["Bajo derecho", "Body right"], ["Esquiva izquierda", "Dodge left"], ["Esquiva derecha", "Dodge right"], ["Agacharse", "Duck"], ["Guardia", "Guard"], ["Especial", "Special"]];
  var h_ = { cup: "M6 3h12v5c0 5-3 7-6 7S6 13 6 8Z M6 5H2q0 7 5 7M18 5h4q0 7-5 7M12 15v5m-5 1h10", arcade: "M8 10v6m-3-3h6m4 1h.1m2.9-3h.1M9 18l-3 2q-5 3-4-5L3 9q1-4 5-4h8q4 0 5 4l1 6q1 8-4 5l-3-2Z", train: "M2 9v6M5 6v12M8 8v8m0-4h8m0-4v8m3-10v12m3-9v6", clock: "M13 2h-2m1 0v3m7 2 2-2M12 9v4l3 2M4 13a8 8 0 1 1 16 0 8 8 0 1 1-16 0", book: "M3 5q4-2 9 1 5-3 9-1v14q-4-2-9 1-5-3-9-1ZM12 6v14", cam: "\
M3 5h12v14H3q-1 0-1-2V7q0-2 1-2ZM15 10l7-4v12l-7-4", gear: "M10 2h4l.8 2.6 2.1.9 2.5-1.2 2.1 3.6-2 2v3.9l2 2-2.1 3.6-2.5-1.1-2.1 1L14 22h-4l-.8-2.7-2.2-1-2.5 1.1-2.1-3.6 2-2V10l-2-2.1 2.1-3.6L7 5.5l2.2-.9ZM12 8.6a3.4 3.4 0 1 0 .01 0", sound: "M3 9h4l5-5v16l-5-5H3ZM16 9q3 3 0 6m3-9q6 6 0 12", mute: "M3 9h4l5-5v16l-5-5H3ZM16 9l6 6m0-6-6 6", full: "M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6", board: "M3 20V\
10h6v10m0 0V4h6v16m0 0v-7h6v7ZM3 20h18", exit: "M11 3H3v18h8m-2-9h13m-4-4 4 4-4 4", next: "M6 5l6 7-6 7m8-14 6 7-6 7", back: "M11 5l-7 7 7 7M4 12h17", replay: "M3 11a9 9 0 1 1 2 7M3 5v6h6m2-3 5 4-5 4Z", play: "M6 4l14 8-14 8Z", pause: "M8 5v14m8-14v14", globe: "M2 12h20M12 2C6 7 6 17 12 22 18 17 18 7 12 2ZM12 2a10 10 0 1 0 .01 0", check: "M4 12l6 6L21 5", left: "M15 5l-7 7 7 7", right: "M9 5l7 7-7\
 7", up: "M5 15l7-7 7 7", down: "M5 9l7 7 7-7", info: "M12 2a10 10 0 1 0 .01 0M12 11v6m0-10v.1" }, oi = (i) => '<svg class="ico" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.1"><path d="' + h_[i] + '"/></svg>', od = `<svg role="img" aria-label="Pulso Boxing" viewBox="0 0 470 166" class="wordmark">
<defs><linearGradient id="milk" x2="0" y2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="#d6e3f4"/></linearGradient></defs>
<g transform="translate(44,4) skewX(-13)" fill="url(#milk)" fill-rule="evenodd">
<path d="M0 0H68L82 14V63L68 77H31V115H0ZM31 24V54H50L52 51V27L49 24Z"/>
<path d="M87 0H118V88L121 91H138L141 88V0H172V100L157 115H102L87 100Z"/>
<path d="M179 0H210V89H246V115H179Z"/>
<path d="M251 15L266 0H320L335 15V37H304V27L301 24H285L282 27V39L286 42L323 55L335 68V100L320 115H265L250 100V77H281V87L285 91H301L304 88V76L301 73L263 60L251 48Z"/>
<path d="M341 15L356 0H413L428 15V100L413 115H356L341 100ZM372 27V87L376 91H393L397 87V27L394 24H375Z"/>
</g>
<g fill="#ffd12e" transform="translate(20 125) skewX(-13)"><path d="M0 15H89V24H0ZM94 15H109V24H94ZM114 15H123V24H114ZM305 15H314V24H305ZM319 15H334V24H319ZM339 15H428V24H339Z"/>
<text x="134" y="35" style="font:700 42px Barlow,sans-serif;letter-spacing:6px">BOXING</text></g></svg>`;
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
    clear() {
      this.punchMods.clear(), this.taps.clear(), this.cam = this.keyboard = this.pad = this.latched = this.last = this.pending = 0;
    }
    key(e, t) {
      let n = this.p.keys.indexOf(e);
      return n === -1 ? false : (t ? (this.keyboard |= 1 << n, this.pending |= 1 << n) : this.keyboard &= ~(1 << n), true);
    }
    tick() {
      let e = this.keyboard | this.pad | this.cam | this.pending;
      for (let t of this.taps.values()) e |= t;
      return this.pending = 0, this.p.toggle && (e & Ge.Guard && !(this.last & Ge.Guard) && (this.latched ^= Ge.Guard), (e & 127 || e & 256) && (this.latched = 0), this.last = e, e = e & ~Ge.Guard | this.latched), e;
    }
    prev = 0;
    poll(e) {
      let t = Array.from(navigator.getGamepads?.() || []), n = this.active ? t.find((d) => d?.index === this.active?.index) : t.find(Boolean);
      if (!n) {
        this.active && this.command("disconnected"), this.prev = this.pad = 0, this.active = null;
        return;
      }
      this.active = n;
      let s = (d) => !!n.buttons[d]?.pressed, r = n.axes[0] || 0, a = n.axes[1] || 0, o = this.p.deadzone, c = [s(12) || a < -o, s(13) || a > o, s(14) || r < -o, s(15) || r > o], h = [...c, s(0), s(1), s(9), s(8)].reduce((d, f, g) => f ? d | 1 << g : d, 0), u = h & ~this.prev;
      if (this.prev = h, this.pad = 0, e) {
        if (u & 64) {
          this.command("pause");
          return;
        }
        let d = s(4) || s(6), f = this.p.easy;
        this.pad = (c[0] || s(7) ? 128 : 0) | (c[1] ? 64 : 0) | (c[2] ? 16 : 0) | (c[3] ? 32 : 0), f ? this.pad |= (s(0) ? 1 : 0) | (s(1) ? 2 : 0) | (s(2) ? 4 : 0) | (s(3) ? 8 : 0) | (s(5) ? 256 : 0) : this.pad |= (s(2) ? d ? 4 : 1 : 0) | (s(3) ? d ? 8 : 2 : 0) | (s(0) || s(5) ? 256 : 0) | (s(1) ? 128 : 0);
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
      if(!box.fresh(performance.now()))return this.lang?"Face the camera and show both shoulders":"Mostrá la cara y los hombros"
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
        let t = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: "user" }, width: { ideal: 640 }, height: { ideal: 360 }, frameRate: { ideal: 30 } } });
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
      const box=story.cam.box
      if(this.status!=="calibrating")return
      if(!box.fresh(t)||box.last<this.calibration||!box.arms.every(Boolean)){
        this.lastLearn=-1
        this.progress=0
        return
      }
      if(this.lastLearn<0)this.lastLearn=box.last
      this.progress=Yo((box.last-this.lastLearn)/340,0,1)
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
        this.pollPose(t)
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
      for (let a of this.sensors.zones) {
        let o = a.cx * Pn, c = a.cy * Pn, l = a.label[this.lang], h = s && a.hot && !this.sensors.unstable, u = a.group === 0 ? "#6ff9ff" : a.group === 1 ? "#ffe171" : "#fff";
        t.beginPath(), t.arc(o, c, 36, 0, Math.PI * 2), t.fillStyle = h ? "#f8ca31" : "rgba(7,15,33,.66)", t.fill(), t.lineWidth = h ? 5 : 2.5, t.strokeStyle = h ? "#fff" : u, t.stroke(), !a.hot && a.power > 0.05 && (t.beginPath(), t.arc(o, c, 34, -Math.PI / 2, Math.PI * (2 * Math.min(1, a.power) - 0.5)), t.lineWidth = 5, t.strokeStyle = "#fff", t.stroke()), t.fillStyle = h ? "#151528" : u, t.font =
        "900 " + (l.length === 1 ? 38 : l.length > 5 ? 15 : 21) + "px Arial,sans-serif", t.fillText(l, o, c + 2, 65);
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
          <div id="bagHud"><div><small>${r.lang?'Hits':'Golpes'}</small><b id="bagHits"></b></div>
          <div><small>${r.lang?'Combo':'Racha'}</small><b id="bagCombo"></b></div>
          <div class="bagClock"><small>${t.bag.drill?(r.lang?'Precision':'Precisión'):(r.lang?'Free':'Libre')}</small><b id="timer"></b></div>
          <div><small>${r.lang?'Power':'Potencia'}</small><b id="bagPower"></b><i id="bagMeter"></i></div>
          <div><small>${r.lang?'Points':'Puntos'}</small><b id="bagScore"></b></div></div>
          <button id="pause" data-act="pause" aria-label="${a("pause")}">${oi("pause")}</button>
          <div id="bagCue"><small></small><b></b></div><div id="bagFeedback"></div><div id="call"></div>
          ${s&&r.mirror?'<div id="mini"></div>':''}
          ${r.touch&&!s?`<div id="attack">${c([0,1,2,3])}</div>`:""}
          ${s||r.touch?"":'<div id="hotkeys"></div>'}`
        this.paint(t,n,s)
        return
      }
      if (e.innerHTML = `<div id="vfx"></div><div id="bars">${o("you", "Vega")}<div class="centerclock"><div id="round"></div><b id="timer"></b></div>${o("foe", qt[t.opts.rival].name)}</div>
   <div id="stars"></div><button id="pause" data-act="pause" aria-label="${a("pause")}">${oi("pause")}</button>
   <div id="cue"></div><div id="call"></div><div id="caption"></div><div id="lesson"></div>
   ${s && r.mirror && !n ? '<div id="mini"></div>' : ""}
   ${n ? `<button id="replayTag" data-act="cleanTape" aria-label="${r.lang?'Hide indicators':'Ocultar indicadores'}">► ${a("replay")} · H</button>` : s ? "" : r.touch ? `<div id="defense">${c([4, 7, 5, 6])}</div><div id="attack">${c([0, 1, 2, 3, 8])}</div>` : '<div id="hotkeys"></div>'}
   <button id="skip" data-act="skip">${a("skip")} »</button>`, !r.touch && !n && !s && t.opts.mode !== "tutorial") {
        let l = (h) => "<kbd>" + Fs(r.keys[h]) + "</kbd>";
        tt("hotkeys").innerHTML = `${l(0)}${l(1)} ${a("attackHint")}　 ${l(2)}${l(3)} ${a("bodyHint")}　 ${l(4)}${l(5)} ${a("dodge")}　 ${l(6)} ${a("duck")}　 ${l(7)} ${a("guard")}　 ${l(8)} ★`;
      }
      this.paint(t, n, s);
    }
    event(e, t) {
      let { p: n, t: s } = this;
      const screen=impactPoint(t)
      if (t.opts.mode === "tutorial") {
        let a = ["block", "dodge", "counter", "special"][this.lesson];
        if(e.kind===a){
          // Special is emitted at wind-up on keyboard, at contact on camera.
          if(a==="special")this.finishAt=t.frame+(t.ring?25:36)
          else this.lesson++
        }
      }
      let r = { bell: "opening", parry: "blocked", block: "blocked", hurt: "hit", land: "hit", counter: "counter", dodge: "dodge", special: "star", rise: "rise" };
      if (r[e.kind] && (this.caption = s(r[e.kind]), this.until = t.frame + 32), ["hurt", "counter", "land", "block", "parry"].includes(e.kind)) {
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
      const highName=b.dummy?(en?"Head":"Cabeza"):en?"High":"Arriba",lowName=b.dummy?"Torso":en?"Low":"Abajo"
      Jo("bagHits",f.stats.landed+"")
      Jo("bagCombo","×"+b.chain)
      Jo("bagPower",b.peak?String(Math.round(b.impact.power*100/1.55)):"—")
      tt("bagMeter").style.transform="scaleX("+b.power*.01+")"
      Jo("bagScore",String(b.score))
      Jo("timer",f_(b.drill?Math.ceil(f.left/60):Math.floor(b.elapsed/60)))
      const cue=tt("bagCue")
      cue.dataset.zone=b.drill?(low?"low":"high"):"free"
      const side=g%2?(en?"Right":"Derecha"):(en?"Left":"Izquierda")
      const prompt=b.dummy?(en?"Head · Torso":"Cabeza · Torso"):b.guide?.label??(b.drill?(low?lowName:highName)+" · "+side:(en?"Free training":"Bolsa libre"))
      const detail=b.dummy?$("bagDummy"):b.guide?.title??(b.drill?(cam||p.touch?(en?"Target":"Blanco"):(en?"Key ":"Tecla ")+Fs(p.keys[g])):(en?"Heavy bag":"Bolsa pesada")+" · "+b.mass+" kg")
      if(cue.lastChild.textContent!==prompt||cue.firstChild.textContent!==detail){
        cue.firstChild.textContent=detail;cue.lastChild.textContent=prompt
        if(!p.reduced)cue.animate([{transform:"translateX(-10px)",opacity:.5},{transform:"none",opacity:1}],{duration:150})
      }
      const last=b.last
      let note=""
      if(!b.started&&!f.lost)note=en?"Throw your first punch":"Tirá el primer golpe"
      else if(!f.lost&&last&&b.frame-last.frame<45){
        const name=puTechniqueName(last,en)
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
      Jo("bagFeedback",b.guide?.note||note)
      if(f.lost)tt("call").innerHTML="<span>"+(en?"Show head and shoulders":"Mostrá la cabeza y los hombros")+"</span>"
      else if(tt("call").innerHTML)tt("call").innerHTML=""
      const hints=tt("hotkeys")
      if(!cam&&!p.touch&&hints&&!hints.innerHTML){
        const k=j=>"<kbd>"+Fs(p.keys[j])+"</kbd>"
        hints.innerHTML=k(0)+k(1)+" "+highName+"　"+k(2)+k(3)+" "+lowName+"　 ESC "+(en?"Pause":"Pausa")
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
      if (e.state === "fight") {
        if (a.action === "wind") {
          let T = a.duration - a.t, v = T <= 29 && T >= 3, S = s.hints || c;
          h.className = v ? "timed" : "";
          let C = e.ring?(o.id===2||o.id===5?"↷":o.side<0?"↘":"↙"):Bs(o.dodge);
          g = `<span>${o.name[s.lang]}</span><b>${S ? C : "!"}</b><em>${S ? r(v ? "now" : "watch") : o.high ? r("high") : r("low")}</em><div><i style="width:${a.t * 100 / a.duration}%"></i></div>`;
        } else a.action === "feint" ? (g = "<em>· · ·</em><span>" + r("fake") + "</span>", h.className = "") : e.open > 0 ? (g = "<em>" + r("attack") + "</em>", h.className = "timed") : a.action === "idle" && s.hints && (p = r("opCover") + " · " + (a.high ? r("high") : r("low")));
        if (e.breathing && s.hints) p = s.lang ? "Rest to recover" : "Soltá la guardia y respirá";
        if (s.captions && e.frame < this.until && (p = this.caption), c) {
          let T = [7, 5, 0, 8][this.lesson];
          m = `<strong>0${Math.min(this.lesson + 1, 4)} / 04</strong> ${r(["tut1", "tut2", "tut3", "tut4", "complete"][this.lesson])} ${!n && !s.touch && T != null ? "<kbd>" + Fs(s.keys[T]) + "</kbd>" : ""}`;
        }
      } else e.state === "intro" || e.state === "break" ? _ = `<b>${e.state === "break" ? r("rest") : r("round") + " " + e.round}</b><span>${e.state === "break" ? e.player.points + " · " + a.points : "Vega  ×  " + qt[e.opts.rival].name}</span>${e.state==="intro"&&e.opts.mode==="campaign"&&s.hints?"<span>"+cornerTask(e)+"</span>":""}` : e.state === "count" && (_ = `<b>${e.count || "KO"}</b><span>${e.down === "player" ? n ? Ki[s.lang].rise : e.opts.holdRise ? r("stand") : r("repeat") : qt[e.
      opts.rival].name}</span><div><i style="width:${100 * e.rise}%"></i></div>`);
      if(e.ring){
        const hit=e.ring.notice
        if(hit&&e.frame-hit.frame<36){
          const label=hit.incoming?(hit.deflect?(s.lang?"Parry":"Desvío"):hit.blocked?(s.lang?"Blocked":"Bloqueo"):hit.miss?(s.lang?"Slip":"Esquiva"):(s.lang?"Hit":"Recibido")):
            hit.miss?(s.lang?"Short":"Fallaste"):puTechniqueName(hit,s.lang)
          const covered=!hit.incoming&&!hit.miss&&(hit.zone==="arm"||hit.zone==="glove")
          p=label+"  ·  "+(covered?(s.lang?"Blocked by ":"Bloqueado con "):"")+zoneName(hit.zone,s.lang)
          if(s.hints&&!hit.incoming&&e.training){
            if(hit.zone==='glove'&&hit.point?.[1]>1.49)p+=s.lang?' · Try the body':' · Probá al cuerpo'
            if(hit.zone==='arm'&&hit.point?.[1]<1.49)p+=s.lang?' · Aim higher':' · Apuntá más alto'
          }
        }
        if(c)m=[["Interponé el guante entre tu cara y el recto.","Put your glove in the path of the straight."],["Salí de la línea del golpe con la cabeza.","Move your head off the punch line."],["Esquivá y conectá por el hueco.","Slip and hit through the gap."],["Con una estrella, conectá un uppercut.","Land an uppercut with a star."]][this.lesson]?.[s.lang]||""
      }
      if(e.state==="fight"&&s.hints&&e.duel?.exchange&&!(s.captions&&e.frame<this.until)){
        const last=e.duel.last
        if(e.duel.exchange.open(e))p=s.lang?"Guard down · Aim high":"Bajó la guardia · Buscá la cara"
        else if(last?.follow&&e.frame-last.frame<32)p=s.lang?"Body to head":"Cuerpo y rostro"
      }
      if(e.state==="count"&&e.down==="player"&&n&&story.cam.box.enabled&&!story.cam.failed)
        _='<b>'+e.count+'</b><span>'+(s.lang?'Stand tall with gloves up':'Enderezate y levantá la guardia')+'</span><div><i style="width:'+100*e.rise+'%"></i></div>'
      if(e.lost){g="";p="";_="<span>"+(s.lang?"Show head and shoulders to resume":"Mostrá la cabeza y los hombros para seguir")+"</span>"}
      tt("hotkeys") && (tt("hotkeys").hidden = e.state !== "fight" || c || !!e.ring), tt("skip").hidden = e.opts.mode==="campaign" || t || !["intro", "break"].includes(e.state), h.innerHTML !== g && (h.innerHTML = g), u.innerHTML !== _ && (u.innerHTML = _), d.innerHTML !== m && (d.innerHTML = m), Jo("caption", p);
    }
  };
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
      isInteger(a) && a >= 0 && a < s.end) && Array.isArray(s.keys) && s.keys.length <= s.end && s.keys.every((a) => Array.isArray(a) && a.length === 2 && a.every(Number.isSafeInteger) && a[0] >= 0 && a[0] < s.end && a[1] >= 0 && a[1] < 16384) && typeof s.digest == "string" && (i.replay = s);
    } catch {
      Xc = true, Wn(i);
    }
    return i;
  }
  var ud = (i) => JSON.stringify([i.frame, i.player.hp, i.enemy.hp, i.player.points, i.enemy.points, i.winner, i.reason, i.stats, i.history]), zs = class {
    constructor(e, t = null, n = -1) {
      this.playback = t;
      this.segment = n;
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
    unavailable = false;
    unlock() {
      if (this.unavailable) return;
      if (!this.live) {
        let t;
        try {
          t = new AudioContext({ latencyHint: "interactive" }), this.live = new qc(t), this.live.mix(...this.levels), this.live.scene(this.sceneName, this.intensity);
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
      this.levels = [jo(e), jo(t), jo(n)], this.live?.mix(...this.levels);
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
      let t = e.createWaveShaper();
      t.curve = Float32Array.from({ length: 2049 }, (o, c) => 0.97 * Math.tanh((c - 1024) / 900)), t.connect(e.destination), this.master = this.bus(t, 0), this.music = this.bus(this.master), this.fx = this.bus(this.master), this.duck = this.bus(this.music), this.score = this.bus(this.duck, 0), this.air = this.bus(this.fx), this.bed = this.bus(this.air, 0);
      let n = e.createDelay();
      n.delayTime.value = 0.271, this.echo = this.bus(n, 0.22);
      let s = e.createBiquadFilter();
      s.frequency.value = 2300, n.connect(s).connect(this.score);
      let r = this.bus(n, 0.29);
      for (s.connect(r); !gd.next().done; ) ;
      this.samples = md;
      this.club = new JuegosTV.BoxingAudio(this,PULSO_FX);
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
      let n = this.mode === "pause";
      this.mode = e, e !== "pause" && (!n && (e === "fight" || e === "menu") && (this.beat = 0), this.next = this.ctx.currentTime + 0.04), this.level(this.score, e === "pause" ? 0 : e === "gym" ? 0.47 : e === "fight" ? 0.66 : e === "end" ? 0.36 : 0.92, 0.05), this.level(this.bed, e === "fight" ? 0.038 : e === "end" ? 0.043 : e === "menu" ? 0.044 : 0, 0.12);
    }
    stop() {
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
      if (!this.mode || this.mode === "pause" || this.ctx.state !== "running") return;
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
          this.duckMusic(s, 0.44, 0.13), this.tone(s + 0.042, 115, 31, 0.699, 0.367), this.noise(s + 0.092, 940, 237, 0.492, 0.345), this.cheer(s + 0.33, 0.84);
          break;
        case "count":
          this.tone(s, 790 + 15 * t, 403, 0.135, 0.19), this.tone(s, 116, 85, 0.16, 0.19);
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
    audioEngine:()=>{Un.unlock();return Un.live},
    en:()=>!!Y.lang,volume:()=>Y.volume,effects:()=>Y.effects,still:()=>Y.reduced,flash:()=>Y.flashes,quality:()=>Y.quality,
    summary:()=>Y.cleared+' / 18  ·  '+kc[Math.min(2,Math.floor(Y.cleared/6))],
    camera:()=>Je,playing:()=>ke==='fight',pause:()=>Ws(),home:()=>at('home'),
    erase:()=>{Object.assign(Y,{cleared:0,wins:0,losses:0,draws:0,last:0,training:false,bagBest:0,board:[],replay:null});Wn(Y)},
    resetTime:()=>{Zc=performance.now()},pump:()=>Je.poll(false),
    duck:on=>{
      Un.mix(Y.volume,Y.music*(on?.23:1),Y.effects*(on?.4:1))
      if(!on&&!Y.reduced&&ke==="fight"&&qe?.f.state==="intro"){
        // Carry the chapter into the fight without an abrupt cut.
        // Open from the blue corner during the existing pre-round countdown.
        jc.animate?.([{opacity:.08,filter:"saturate(.46)"},{opacity:1,filter:"saturate(1)"}],
          {duration:540,easing:"ease-out"})
      }
    },
    film:(t,dt)=>Qt.draw(dt,qe?.f??null,0)
  })
  if(location.hash==='#qa')window.storyTest={story,world:Qt,start:n=>ji('campaign',n),practice:(id=0)=>ji('practice',id),get fight(){return qe?.f},get fallPose(){return knockView?.view},cam:Je}
 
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
    ["Los chicos colgaron la llave junto al pizarrón. Falta mucho para el lunes.","The kids hung the key by the board. Monday is still a long way off."],
    ["Vega guardó las dos cintas. La segunda le recuerda que tiene que volver a la guardia.","Vega kept both strips of tape. The second one reminds him to guard again."],
    ["La moneda vuelve al bolsillo de Vega. El primer aporte es de su hermana.","The coin is back in Vega’s pocket. His sister made the first donation."],
    ["La barra del barrio llegó a pie. Para la próxima ya pintaron un cartel.","The crowd walked here from the neighborhood. They’ve painted a sign for next time."],
    ["Desde la última fila levantan el cartel. Vega baja los hombros y sonríe.","They lift the sign in the back row. Vega drops his shoulders and smiles."],
    ["Se terminó la rueda del puerto. La oferta de otro club espera en el vestuario.","The harbor circuit is over. An offer from another club waits backstage."],
    ["Vega vuelve al barrio con Inés. El gimnasio sigue siendo su esquina.","Vega heads home with Inés. The gym is still his corner."],
    ["Bruno y Vega cambian guantes como en las prácticas de antes.","Bruno and Vega swap gloves like they used to at practice."],
    ["Ahora la tribuna aplaude de a dos. La esquina responde al mismo ritmo.","The crowd claps twice. The corner answers in rhythm."],
    ["La toalla amarilla queda atada al poste. Se ve hasta desde la otra punta.","The yellow towel stays on the post. You can see it from across the ring."],
    ["La colecta alcanza para el techo. Falta asegurar el local.","The collection covers the roof. They still need to secure the building."],
    ["Se encienden las luces del Coliseo. Llega un sobre a nombre de los dos.","The Coliseum lights come on. An envelope arrives for them both."],
    ["El dueño mantiene el precio hasta la final. Quedan cinco peleas.","The owner will hold the price until the final. Five bouts left."],
    ["Vega e Inés ya saben cómo van a firmar. Como socios.","Vega and Inés know how they’ll sign. As partners."],
    ["Inés levanta la toalla cuatro veces. Vega le devuelve el saludo.","Inés waves the towel four times. Vega waves back."],
    ["En el gimnasio ya preparan la clase del lunes. Hay que hacer otra llave.","They’re setting up Monday’s class at the gym. They need one more key."],
    ["Su hermana guarda la copia. Entre el gimnasio y la compra queda Titán.","His sister keeps the spare. Only Titán stands between them and the gym."],
    ["La llave de Vega tiene compañía. Su hermana abre la puerta para la primera clase.","Vega’s key has company. His sister opens up for the first class."]
  ]
  function cornerTask(f){
    const j=f.opts.rival,k=[0,1,2,1,2,0,1,0,2,0,2,1,2,1,0,1,0,2][j],goal=[2,1,1][k]+Math.floor(j/6)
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
    const reply=won?cornerText(...victories[j]):cornerText("Inés · Seguimos en el circuito. ","Inés · We're still in the running. ")+loss[f.stats.dodges===0?0:f.stats.landed*2<f.stats.thrown?1:2]
    return text+"<p class=cornerNote>"+reply+"</p><div class=line>"+cornerTask(f)+"</div>"
  }
  function chapterBook(){
    const cur=Math.min(17,Y.cleared)
    const rows=CHAPTERS.map((scene,j)=>{
      if(j===18?!story.progress.finished:j>cur)return ""
      return Le("chapter"+j,(j<18?(j+1)+" · "+qt[j].name+" / ":"")+(Y.lang?scene.en:scene.title),"play")
    }).join("")
    Ln(cornerText("El gimnasio","The gym"),"home","<p>"+cornerText("El lunes vence el plazo para comprar el local. Repasá las escenas sin cambiar tu partida.","The deal expires on Monday. Replay scenes without changing your save.")+"</p>"+rows,true,cornerText("Historia","Story")+"  /  "+Y.cleared+" · 18")
  }
  function readChapter(j){
    if(ke!=="chapters"||!CHAPTERS[j]||(j===18?!story.progress.finished:j>Y.cleared))return
    const scene=CHAPTERS[j]
    Qt.select(Math.min(j,17))
    story.revisit(scene,()=>{Qt.select(0);at("chapters",false,"chapter"+j)})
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
    actor.t=Y.reduced?40:Math.min(40,knockView.ms*.06)
    if(knockView.ms>=(Y.reduced?160:590)&&!knockView.shown){
      knockView.shown=true
      Qi(cornerText("KOT · Tercera caída en el asalto ","TKO · Third knockdown in round ")+f.round,1000)
    }
    return knockView.ms>(Y.reduced?1250:1750)
  }
  function S_() {
    let i = `<nav class="tools">${Gr("webcam", "cam", "cam", $("cam") + (Je.status === "ready" ? " •" : ""))}${Gr("language", "lang", "globe", Y.lang ? "EN" : "ES")}${Gr("mute", "mute", Y.volume ? "sound" : "mute")}${Gr("options", "options", "gear")}${Gr("full", "full", "full")}</nav>`, e = `<div class="career"><b>${Y.cleared === 18 ? $("done") : $("circuit") + " " + ks(1 + Math.floor(Y.cleared /
    6))}</b><span>${Y.cleared}/18</span></div>`;
    Ci.innerHTML = `<div class="home"><div class="brand">${od}</div>
 <div class="modes">${Le("campaign", story.title(false) + e, "cup", "primary")}${Le("arcade", $("arcade"), "arcade")}${Le("training", $("training"), "train")}${Le("trial", $("trial"), "clock")}</div>
 <div class="quick">${Le("tutorial", $("tutorial"), "book")}${Le("board", $("board"), "board")}${Le("chapters",cornerText("Capítulos","Chapters"),"book")}</div></div>
 ${i}<footer>${Le("keys", $("keys"), "arcade")}${Le("credits", $("credits"), "info")}${Le("exit", $("exit"), "exit")}
 <span>${Je.status === "ready" ? Je.spatial?(Y.lang?"3D boxing connected":"Boxeo 3D conectado"):Ki[Y.lang].confirm : `<kbd>↑</kbd><kbd>↓</kbd> ${$("navigate")}　 <kbd>ENTER</kbd> ${$("accept")}`}</span></footer>`;
  }
  function w_() {
    let i = qt[un], e = Math.floor(un / 6), t = qt.map((s, r) => `<button class="pick ${r === un ? "chosen" : ""}" data-act="rival${r}" aria-label="${s.name}" aria-pressed="${r === un}">${b_(r)}<span>${s.boss ? "★ " : ""}${s.name}</span></button>`).join(""), n = ci === "practice" ? St("fixed", "movement", Ri < 0 ? $("pattern") : ui[Ri].name[Y.lang]) + St("slow", "slow", nh(il)) : `<p>${ci === "t\
rial" ? $("trialInfo") + " " : ""}${ih(Y.difficulty)} · ${ci === "trial" ? 1 : Y.rounds} × ${Y.seconds} s</p>`;
    Ci.innerHTML = `<section class="panel roster"><div class="overline"><i></i>${$("choose")}　/　${$("circuit")} ${ks(e + 1)}</div><h1>${$(ci)}</h1><div class="sheet"><div class="grid">${t}</div>
 <div class="rivalname">${i.boss ? "★ " : ""}${i.name}<small>${i.city}　/　${i.style[Y.lang]}</small></div>
 ${n}${Le("start", $("fight"), "play", "primary")}</div>${Le(ci === "practice" ? "training" : "home", $("back"), "back", "back")}</section><div class="venue">${kc[e]}</div>`;
  }
  function T_() {
    const copy=Ki[Y.lang],state=Je.status,spatial=Je.spatial
    const idle=state==="off"||state==="error",request=state==="request",ready=state==="ready"
    const tr=(es,en)=>Y.lang?en:es
    const inBag=sl==="bagMenu"||sl==="pause"&&qe?.f.bag
    const mode=spatial?tr("Boxeo 3D","3D boxing"):tr("Círculos","Circles")
    const guide=spatial?inBag?
      tr("Apuntá al saco y recogé el puño. El blanco celeste es alto y el dorado es bajo.","Aim at the bag and bring your fist back. Blue is high and gold is low."):
      tr("Interponé un guante para cubrirte o mové la cabeza para esquivar.","Block with a glove or move your head to slip a punch."):copy.guide
    let note=idle?Je.error||tr("La imagen se procesa en tu equipo, sin micrófono ni grabación.","Video stays on your device. No microphone or recording."):
      request?$("request"):!spatial?copy[state]:ready?
      tr("Usá golpes cortos y controlados. Volvé a la guardia entre golpes.","Use short controlled punches. Return to guard between punches."):
      tr("Ponete de frente, con la cabeza, los codos y los dos puños en cuadro. Quedate en guardia un instante.","Face the camera with your head, elbows and both fists in view. Hold your guard briefly.")
    let buttons=""
    if(idle)buttons=Le("link",$("link"),"cam","primary")
    else if(ready)buttons=Le("cameraGo",$(sl==="bagMenu"?"bagMenu":sl==="pause"?"resume":"campaign"),"play","primary")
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
    s ? $("waitKey") : Fs(n)}</b></button>`).join("")}${Le("resetKeys", $("reset"), "replay")}</div><div><p>${$("keysHead")}</p><h3>${$("pad")}</h3>${i("easy", "simplified")}${St("deadzone", "deadzone", Ai(Y.deadzone))}<p>${$(Y.easy ? "simpleInfo" : "padInfo")} ${$("directions")}</p><h3>${$("mouse")}</h3><p>${$("mouseInfo")}</p><p>${$("pauseInfo").replace(/Espacio|Space/, Fs(Y.keys[8]))}</p></div>\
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
  let bagMass=40
  const logKey="pulso.saco.v1"
  function bagHistory(){
    try{
      const data=JSON.parse(localStorage.getItem(logKey))
      return Array.isArray(data)?data.filter(row=>Array.isArray(row)&&row.length===6&&row.every(Number.isFinite)).slice(0,12):[]
    }catch{return []}
  }
  function bagSummary(f){
    const b=f.bag,tx=cornerText
    if(b.guide)return Le("punches",tx("Volver a la guía","Back to punches"),"book")
    const [lh,rh,ll,rl]=b.contactCounts
    const grid='<div class=line>'+tx("Izquierda · Derecha","Left · Right")+'</div><div class=stats>'+
      [[lh,rh,tx("Arriba","High")],[ll,rl,tx("Abajo","Low")]].map(([l,r,n])=>'<div><b>'+l+'　/　'+r+'</b>'+n+'</div>').join("")+'</div>'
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
    const list=rows.map(([d,kg,r,p,s,pts])=>'<div class=line>'+$(d===2?"bagDummy":d?"bagDrill":"bag")+' · '+kg+' kg · '+s+' s</div><p>'+r+tx(" contactos/min"," hits/min")+' · '+p+'% · '+pts+' pts</p>').join("")
    Ln(tx("Mis asaltos","My rounds"),"bagMenu",list||'<p>'+tx("Terminá una sesión para registrar tu ritmo y precisión en este equipo.","Finish a session to log pace and accuracy on this device.")+'</p>')
  }
  function punches(){
    const tx=cornerText,lead=story.options.southpaw?tx("derecha","right"):tx("izquierda","left")
    const names=Y.lang?["Jab","Cross","Lead hook","Rear hook","Lead uppercut","Rear uppercut","Lead overhand","Rear overhand","Lead shovel hook","Rear shovel hook"]:
      ["Jab","Directo","Gancho adelantado","Gancho atrasado","Upper adelantado","Upper atrasado","Overhand adelantado","Overhand atrasado","Diagonal adelantado","Diagonal atrasado"]
    const tips=Y.lang?["Extend the lead hand, then bring it back. Rotate the rear shoulder for the cross.","Turn in a short horizontal arc. Keep the other hand up.","Rise from below the guard. Keep the elbow close.","Loop over the guard and finish high.","Angle up to the body. A left to the opponent’s right side targets the liver."]:
      ["Extendé la mano adelantada y recuperá la guardia. Para el directo, rotá el hombro de atrás.","Girá en arco corto horizontal y cubrite con la otra mano.","Subí desde abajo de la guardia con el codo cerca del cuerpo.","Pasá por encima de la guardia y bajá hacia la cabeza.","Entrá en diagonal al cuerpo. La izquierda al costado derecho del rival busca el hígado."]
    let html='<div class=line>'+tx("Adelantada","Lead")+' · '+lead+'</div><p>'+tx("Elegí un golpe para verlo y repetilo al leer «Tu turno». Shift + 1 a 6 apunta al cuerpo. Esc para salir.","Choose a punch to see it, then repeat on Your turn. Shift + 1 to 6 targets the body. Esc to leave.")+'</p>'
    html+=Le("comboGuide",tx("Series · 1–2, 1–2–3 y cambio de nivel","Combos · 1–2, 1–2–3 and level change"),"train","primary")
    for(let i=0;i<10;i++){
      if(i%2===0)html+="<p>"+tips[i>>1]+"</p>"
      html+=Le("demo"+i,(i+1)%10+" · "+names[i],"play")
      if(i<6)html+=Le("bodyDemo"+i,"Shift + "+(i+1)+" · "+names[i]+tx(" al cuerpo"," to body"))
    }
    html+="<p>"+tx("Mouse · clic izquierdo o derecho para la mano física. Sostené G para gancho, U para upper, O para overhand o B para diagonal. Shift baja los rectos, ganchos y uppers. J/K y N/M siguen disponibles por defecto. La guía usa teclado o mouse.","Mouse · left or right click for that hand. Hold G for hook, U for uppercut, O for overhand or B for shovel. Shift lowers straights, hooks and uppers. J/K and N/M remain defaults. This guide uses keyboard or mouse.")+"</p>"
    Ln(tx("Guía de golpes","Punch guide"),"training",html)
  }
  function bagLesson(id,low,combo=false,demo=true){
    ji("bag")
    const b=qe.f.bag,tx=cornerText
    const seq=combo?[[1,2],[1,2,3],[1,2,-3,2]]:[[low?-id:id]]
    b.guide={seq,id,low,demo:!combo&&demo,level:0,index:0,last:-1,note:"",prev:0}
    nextPunch(b.guide)
  }
  function nextPunch(g){
    const digit=g.seq[g.level][g.index],n=Math.abs(digit)
    g.bits=puPunch(n%10,digit<0)
    const tx=cornerText
    g.label=(digit<0?"Shift + ":"")+n%10+" · "+(g.bits&10?tx("Derecha","Right"):tx("Izquierda","Left"))+(g.bits&12?tx(" abajo"," low"):tx(" arriba"," high"))
    g.title=g.demo?tx("Demostración","Demo"):g.seq.length===1?tx("Tu turno","Your turn"):tx("Serie ","Set ")+(g.level+1)+" · "+g.seq[g.level].map(d=>d<0?"⇧"+(-d):d).join("–")
  }
  function checkPunch(b){
    const g=b.guide,hit=b.last,tx=cornerText
    if(g.demo||!hit||hit===g.last)return
    g.last=hit
    const actual=hit.technique|((hit.high?1:4)<<(hit.side>0?1:0))
    const late=g.index&&b.frame-g.prev>72
    if(hit.miss||actual!==g.bits||late){
      g.note=hit.miss?tx("Al aire · buscá distancia","Miss · check range"):late?tx("Acortá la pausa","Less time between punches"):tx("Repetí la secuencia","Try again")
      g.index=0
    }else{
      g.prev=b.frame
      g.note="✓ "+puTechniqueName(hit,Y.lang)
      if(++g.index===g.seq[g.level].length){
        if(g.seq.length>1)g.note=g.level===2?tx("✓ Circuito completo","✓ All sets complete"):tx("✓ Serie lograda","✓ Set complete")
        g.level=(g.level+1)%g.seq.length;g.index=0
      }
    }
    nextPunch(g)
  }
  function at(i, e = false, t = "") {
    let n = ke;
    if(i!=="fight")Ci.classList.remove("cleanTape")
    if (_n = e ? _n : -1, e || (Bt.clear(), Xs = 0, Vs = 0, Zc = performance.now()), i === "pause" && n === "fight" && (bd = ""), i === "options" && !e && ["pause", "home"].includes(n) && (Qc = n), i === "webcam" && !e && ["pause", "home","bagMenu"].includes(n) && (sl = n), i === "keys" && !e && ["pause", "home", "options", "training"].includes(n) && (th = n), i === "history" && n !== "history" && (eh = n),
    i === "replay" && n !== "replay" && ["results", "board"].includes(n) && (Yc = n), (i === "home" || i==="bagMenu" || i==="training") && (qe = null, rl = null, Qt.select(0)), i === "select" && (Qt.select(un), t || (t = "rival" + un)), ke = i, M_(), document.body.dataset.page = i, document.body.dataset.match = String(!!qe), Ci.scrollTop = 0, i === "home") S_();
    else if (i === "chapters") chapterBook();
    else if (i === "select") w_();
    else if(i==="punches")punches()
    else if(i==="gymLog")gymLog()
    else if (i === "training") Ln($("training"), "home", Le("punches",cornerText("Guía de golpes","Punch guide"),"book")+Le("bagDummy",$("bagDummy"),"train")+Le("perita",cornerText("Pera de velocidad","Speed bag"),"train")+Le("soga",cornerText("Soga","Jump rope"),"clock")+Le("bagMenu",$("bagMenu"),"train","primary") + "<p>"+(Y.lang?"Train freely or follow the lit targets for 60 seconds.":"Practicá a tu ritmo o seguí los blancos durante 60 segundos.")+"</p>" + Le("tutorial", $("tutorial"), "book") + "<p>" + $("tutDesc") + "</p>" + Le("practice", $("practice"), "train") + "<p>" + $("sparDesc") + "</p>" + Le("keys", $("keys"), "arcade"));
    else if(i==="bagMenu"){
      Ln($("bagMenu"),"training",Le("bag",$("bag"),"play","primary")+
        "<p>"+(Y.lang?"No time limit. Pause to finish and see your stats.":"Sin límite de tiempo. Pausá para terminar y ver tu resumen.")+"</p>"+
        Le("bagWeight",cornerText("Bolsa libre · ","Free training · ")+bagMass+" kg","train")+
        Le("bagDrill",$("bagDrill")+" · 40 kg","clock")+
        "<p>"+(Y.lang?"Use the indicated hand to hit the bright target. The clock starts on your first swing.":"Pegale al blanco encendido con la mano indicada. El reloj arranca con el primer golpe.")+"</p>"+
        (Y.bagBest?'<div class="line">'+$("record")+' · '+Y.bagBest+' PTS</div>':'')+
        Le("gymLog",cornerText("Mis asaltos","My rounds"),"clock")+
        Le("harbor",(Y.lang?"Gym · ":"Gimnasio · ")+(Y.harbor?"Puerto Sur":Y.lang?"Indoor":"Sala cerrada"),"globe")+
        Le("webcam",$("cam")+(Je.status==="ready"?" ✓":""),"cam"))
    }
    else if (i === "webcam") T_();
    else if (i === "fight") {
      let a = qe.f;
      hi.mount(Ci, a, !!qe.playback, !qe.playback && Je.status === "ready"), tt("mini") && tt("mini").append(Je.preview);
      return;
    } else if (i === "pause") {
      let a = qe.f.training;
      Ln($("pause"), "", Le("resume", $("resume"), "play", "primary") + (qe.playback ? Le("replay", $("closeReplay"), "back") : Le("rematch", $("restart"), "replay") + (a ? Le("endPractice", $("closePractice"), "check") : "") + Le("webcam", $("cam"), "cam") + Le("keys", $("keys"), "arcade")) + Le("options", $("options"), "gear") + (qe.f.bag?"":Le("history", $("history"), "board")) + Le("home", $("menu"), "exit"));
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
lso</p><h3>WebGL 2</h3><p>Three.js r180 · MIT<br>Barlow Condensed · Jeremy Tribby · SIL OFL 1.1</p>`) : i === "exit" && (Je.stop(), Un.stop(), document.fullscreenElement && document.exitFullscreen().catch(() => {
    }), Ln("Pulso Boxing", "", `<p>${$("close")}</p>` + Le("home", $("menu"), "play", "primary")));
    let s = ll(), r = s.findIndex((a) => a.dataset.act === t);
    Dn = r < 0 ? 0 : r, tl(Dn, !!t);
  }
  function ji(i, e = 0, t = -1, n) {
    let s = { rival: e, seed: n ?? crypto.getRandomValues(new Uint32Array(1))[0], difficulty: i === "tutorial" ? 0 : Y.difficulty, rounds: Y.rounds, seconds: Y.seconds, mode: i, fixedMove: i === "tutorial" ? 0 : t, holdRise: Y.assist };
    if(i==="bag")s.bagMass=bagMass
    s.corner=i==="campaign"
    s.rhythm=s.corner
    if(i!=="bag"&&i!=="bagDrill"&&i!=="bagDummy")s.duel=1
    s.arm3d=1
    s.impulse=1
    s.esquina=1
    s.respuesta=1
    if(s.duel&&i!=="tutorial")s.cuerpo=1
    knockView=null
    ci = i, un = e, qe = new zs(s), hi.lesson = 0, hi.finishAt = null, hi.until = 0, Gs = 0, Qt.select(e), at("fight");
    story.start(i==="campaign"?e:-1)
    if(i==="campaign"&&!story.active&&Y.hints)Qi(cornerTask(qe.f),2150)
  }
  function Ws(i = "") {
    if(story.active)return
    ke !== "fight" || !qe || Gs || (at("pause"), bd = i, i && Qi(i, 4200));
  }
  function Md() {
    if (_n !== -1) {
      let e = _n;
      _n = -1, at(ke, true, "key" + e);
      return;
    }
    es({ fight: "pause", pause: "resume", home: "", webcam: "camBack", options: Qc, keys: th, access: "options", rules: "options", audio: "options", history: eh, replay: Yc, results:qe?.f.bag?"bagMenu":qe?.f.training?"training":"home",bagMenu:"training",punches:"training",gymLog:"bagMenu",select: ci === "practice" ? "training" : "home" }[ke] ?? "home");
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
        Ri = t(Ri, [-1, ...qt[un].arsenal]);
        break;
      default:
        return false;
    }
    return Wn(Y), at(ke, true, i), true;
  }
  function es(i, e = 1) {
    if(tt("cornerLoading"))return
    if(i==="studio")return story.settings()
    if(i==="chapters")return at("chapters")
    if(i==="perita"||i==="soga")return JuegosTV.abrirRitmo({modo:i,volver:()=>at("training"),lang:Y.lang,reduced:Y.reduced,volume:()=>Y.volume*Y.effects})
    if(i==="punches"||i==="gymLog")return at(i)
    if(i==="bagWeight"){bagMass=bagMass===40?60:bagMass===60?25:40;return at("bagMenu",false,i)}
    if(i==="comboGuide")return bagLesson(1,false,true)
    if(/^(demo|bodyDemo)\d$/.test(i))return bagLesson(+i.at(-1)+1,i.startsWith("body"))
    if(/^chapter\d+$/.test(i))return readChapter(+i.slice(7))
    if (!(!i || ol) && (Un.unlock(), i !== "pause" && Un.play(i === "home" || i === "back" ? "back" : "select"), !I_(i, e))) {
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
          ji(t.mode, t.rival, t.fixedMove, t.seed);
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
          sl === "pause" ? at("fight") : sl==="bagMenu"?at("bagMenu"):es("campaign");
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
    if (t.classList.contains("opt") && (i === "left" || i === "right")) {
      es(n, s);
      return;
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
    if (Xs = performance.now(), Un.unlock(), t === "F3" && ke === "fight" && !Y.keys.includes("F3")) {
      i.preventDefault(), Y.meter = !Y.meter, Wn(Y);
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
      if(qe?.playback&&t==="KeyH"){i.preventDefault();es("cleanTape");return}
      // Keep custom bindings ahead of the optional number row and mouse modifiers.
      if(Bt.key(t,true))i.preventDefault()
      else if(qe&&!qe.playback){
        const digit=/^(?:Digit|Numpad)([0-9])$/.exec(t)
        if(digit){i.preventDefault();Bt.pending|=puPunch(+digit[1],i.shiftKey)}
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
  });
  Ci.addEventListener("click", (i) => {
    let e = i.target.closest("button[data-act]");
    if (!e) return;
    let t = e.classList.contains("opt") && i.target.closest("svg") === e.querySelector("svg");
    es(e.dataset.act, t ? -1 : 1);
  });
  addEventListener("contextmenu", (i) => i.preventDefault());
  addEventListener("pointerdown", (i) => {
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
  }
  addEventListener("blur", wd);
  document.addEventListener("visibilitychange", () => {
    document.hidden && wd();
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
    const point=JuegosTV.ringWorld(hit.point)
    const projected=new Cn(...point).project(Qt.camera)
    return {x:dl(.5+.5*projected.x,.02,.98),y:dl(.5-.5*projected.y,.02,.98),point}
  }
  function Ed() {
    if(story.active)return false
    let i = qe, e = i.f, t = i.playback ? 0 : Bt.tick();
    const guide=e.bag?.guide
    if(guide?.demo){
      if(e.bag.frame>=74){bagLesson(guide.id,guide.low,false,false);return false}
      t=e.bag.frame===24?guide.bits:0
    }
    const spatial=!guide&&!i.playback&&Je.status==="ready"&&story.cam.box.enabled&&!story.cam.failed
    const rawPose=spatial?story.cam.box.snapshot(performance.now()):null
    const sample=rawPose&&e.duel&&!e.bag?e.duel.capture(rawPose,story.cam.box.last):rawPose
    e.lost=spatial&&!sample&&["count","fight"].includes(e.state)
    if(e.lost)return false
    if(spatial)t=["intro","break"].includes(e.state)?t&Ge.Special:0
    if(e.opts.mode==="tutorial"&&hi.finishAt!=null)t=0
    Xs && t && (nl = true), i.tick(!i.playback && e.opts.mode==="campaign" && ["intro","break"].includes(e.state)?t&~Ge.Special:t,sample);
    if(guide)checkPunch(e.bag)
    for (let n of e.events) {
      if(n.impact){
        if(!i.playback)Bt.rumble(Math.min(.78,.48*n.impact.power))
        continue
      }
      if(!e.duel||!["land","parry","counter","block","hurt"].includes(n.kind))Un.play(n.kind, String(n.value), n.kind === "warn" || n.kind === "feint" ? e.move.side : e[n.who].side)
      if(["hurt", "land", "counter", "block", "parry"].includes(n.kind)){
        Kc=true
        const weight=n.kind==="land"||n.kind==="counter"?e.duel?.last?.weight:0
        if(!i.playback)Bt.rumble(n.kind==="hurt"?.83:weight?Math.min(.84,.19+.51*weight):.39)
      }
      hi.event(n,e)
    }
    for(const ev of e.events){
      if(ev.impact){
        const hit=ev.impact
        story.foley.play("leather",.5+.64*hit.point[0],ev.value,hit)
        story.stage.dust=hit
        continue
      }
      if(!i.playback)story.event(ev.kind)
      if(e.duel&&["land","parry","counter","block","hurt"].includes(ev.kind)){
        const blow=["block","hurt"].includes(ev.kind)?e.duel.homeHit:e.duel.last
        if(blow){
          story.foley.play("boxing",.5+.59*blow.point[0],ev.kind,blow)
          if(!blow.blocked&&ev.kind!=="hurt")story.stage.sweat=blow
          continue
        }
      }
      const screen=impactPoint(e)
      story.foley.play(e.bag&&ev.kind==="land"?"leather":ev.kind,screen?.x??(.5+.27*e[ev.who].side),ev.value)
      story.stage.fx?.signal(ev.kind,screen?.x??(.5+.068*e.player.side),screen?.y??(e.player.high?.42:.62),ev.value,e.player.side)
      if(['counter','land','parry','block'].includes(ev.kind))
        story.stage.hit(.5+e.player.side*.045,e.player.high?.41:.61,ev.kind!=='block',story.stage.firstPerson?1.28:3.64,screen?.point)
    }
    if(Y.volume&&Y.effects)Un.live?.club.motion(e)
    if(e.breathing&&!i.playback)story.cue('breath')
    if(!i.playback&&e.opts.mode==="tutorial"&&hi.finishAt!=null&&(e.frame>=hi.finishAt||i.done))hi.lesson=4
    return i.done || e.opts.mode === "tutorial" && hi.lesson === 4 ? (i.playback || (e.opts.mode === "tutorial" && (Y.training = true, Wn(Y)), i.commit(Y), e.winner !== "draw" && Un.play(e.winner === "enemy" ? "lose" : "win")), presentKnockdown(e), Gs = performance.now(), false) : true;
  }
  var Xn = [], xd = 0;
  function previewTrainingRoom(){
    return ke==="bagMenu"||ke==="webcam"&&sl==="bagMenu"
  }
  function Ad(i) {
    if(story.frame()){Zc=i;requestAnimationFrame(Ad);return}
    let e = performance.now(), t = Math.max(0, i - Zc);
    Zc = i, Bt.poll(ke === "fight");
    let n = ke === "fight" && !qe?.playback, s = Je.poll(n);
    if(n&&story.cam.box.enabled&&!story.cam.failed)s=0;
    Je.status !== _d && (_d = Je.status, ke === "webcam" ? at(ke, true) : Je.status === "error" && (n ? Ws(Je.error) : Qi(Je.error))), ke==="webcam"&&Je.updateSetup(), Je.status === "ready" && !Je.spatial && (Je.confirm && !n && ke !== "fight" && ["home", "results", "pause", "webcam", "training", "select"].includes(ke) && cl("ok")), n && (Bt.pending |=
    s & ~Bt.cam, Bt.cam = s);
    let r = qe?.f, a = ke === "fight" && !!r;
    if (a && Y.meter) {
      if (Xn.push(t), i - xd > 1e3 && Xn.length >= 2) {
        Xn.sort((c, l) => c - l);
        let o = Xn.length * 1e3 / Math.max(1, Xn.reduce((c, l) => c + l, 0));
        tt("meter").textContent = o.toFixed(1) + " FPS   ·   p95 " + Xn[Math.ceil(0.95 * Xn.length) - 1].toFixed(1) + " ms", Xn.length = 0, xd = i;
      }
    } else (Xn.length || tt("meter").textContent) && (Xn.length = 0, tt("meter").textContent = "");
    const quiet=ke==="exit"||ke==="pause"||!a&&r&&ke!=="results"
    const soundscape=quiet?"pause":r?.bag||previewTrainingRoom()?"gym":a?"fight":ke==="results"?"end":"menu"
    if (Un.scene(soundscape, r ? Math.min(1, 1 - Math.min(r.enemy.hp / r.enemy.maxHp, r.player.hp / 100) + (r.enemy.action === "wind" ? 0.35 : 0.1)) : 0), a && r) if (Gs) waitForDecision(r,t,i) && (qe.playback ? (qe.segment < 0 && !qe.valid() && Qi($("replayFail")), qe = rl, Qt.
    select(qe?.f.opts.rival ?? 0), at("replay")) : r.opts.mode==="campaign"&&r.opts.rival===17&&r.winner==="player"?story.end(()=>at("results")):at("results"));
    else {
      let o = qe.playback ? Wr : r.bag?1:Y.speed * (r.opts.mode === "practice" && il ? 0.5 : r.opts.mode === "tutorial" ? 0.72 : 1);
      const budget=Math.min(0.15,t/1e3)*o*60
      if(r.duel&&!r.bag)Vs=r.duel.present(r,Vs,budget,Ed,!Y.reduced&&o===1)
      else for (Vs += budget; Vs >= 1; ) if (Vs--, !Ed()) {
        Vs = 0;
        break;
      }
      hi.paint(r, !!qe.playback, !qe.playback && Je.status === "ready");
    }
    if (!ol && (a || i - $c >= (ke === "exit" || Y.reduced || qe || ke === "webcam" ? 160 : 32) || Qt.lastSize === "")) {
      let o = i - $c;
      Qt.draw(ke !== "fight" && qe ? 0 : Math.min(0.1, o / 1e3), a&&knockView?.f===r?knockView.view:qe?.f || null, a&&knockView?.f===r?0:Vs), $c = i, Td && a && Jc.length < 9e4 && Jc.push({ dt: t, submit: performance.now() - e, impact: Kc, latency: nl ? performance.now() - Xs : null }), nl && (nl = false, Xs = 0), Kc = false;
    }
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
  }, view: Qt, go: at, start: ji, cam: Je, bench: Jc, inputs: Bt, activate: es, advance: Ed, hud: hi, command: cl } });
  at("home");
  (Xc || zr) && Qi($(zr ? "local" : "recovered"));
  requestAnimationFrame(Ad);
})();
