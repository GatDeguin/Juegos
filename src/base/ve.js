"use strict";
(() => {
  var Ct = (i, e = 0, t = 1) => Math.max(e, Math.min(t, i)), Qi = (i) => {
    let e = Ct(i);
    return e * e * (3 - 2 * e);
  };
  var Xs = 0.008333333333333333, al = 8;
  function Vr(i, e, t, n = 0, s = 0) {
    return { x: Ct((i - t.left) / t.width + n), y: Ct((e - t.top) / t.height + s) };
  }
  var Cd = { size: 1, assist: 0, clock: 1, level: 1, motion: true, training: false }, es = (i = 5) => ({ life: i, score: 0, combo: 0, best: 0, shots: 0, hits: 0, saves: 0, errors: 0, kills: 0, bonus: 0, blocked: 0 }), ol = (i) => i < 20, Kn = (i) => i >= 12 && i < 20, zr = class {
    phase = "rail";
    events = [];
    elapsed = 0;
    rail = 0;
    clock;
    ammo = al;
    covered = 0;
    loaded = false;
    cool = 0;
    guard = 0;
    actors;
    left;
    cost = 0;
    scene;
    rules;
    stats;
    constructor(e, t = { ...Cd }, n = es()) {
      this.scene = e, this.rules = t, this.stats = n, this.clock = e.seconds * t.clock, this.actors = e.targets.map((s, r) => {
        let a = s.period * [1.42, 1, 0.84][t.level];
        if(t.intro&&t.level<2)a*=1.22
        return { ...s, id: r, age: -s.delay, life: s.hp, warn: 0, hit: 0, attack: a, interval: a, death: 0, pos: { x: s.x, y: s.y } };
      }), this.left = this.actors.filter((s) => ol(s.k)).length;
    }
    panels=[{x:.073,y:.54},{x:.927,y:.54}]
    get playing() {
      return this.phase === "open" || this.phase === "cover";
    }
    get moving() {
      return this.phase === "rail";
    }
    get camera() {
      let e = 1 - Qi(this.rail / this.scene.rail);
      const bend=this.rules.link&&this.rules.motion?.48*Math.sin(Math.PI*e)**2:0
      return { x: this.rules.motion ? e * this.scene.shift + Math.sign(this.scene.shift)*bend : 0, z: this.rules.motion ? e * 5 : 0 };
    }
    event(e, t = { x: 0.5, y: 0.5 }, n = 0, s = -1) {
      this.events.push({ name: e, p: { ...t }, n, k: s });
    }
    cover(e) {
      !this.playing || e === (this.phase === "cover") || (this.phase = e ? "cover" : "open", this.covered = 0, this.loaded = this.ammo === al, this.event(e ? "cover" : "uncover"));
    }
    skip() {
      this.moving && (this.rail = this.scene.rail);
    }
    update(e = Xs) {
      if (this.moving) {
        this.rail = Math.min(this.scene.rail, this.rail + e), this.rail >= this.scene.rail && (this.phase = "open", this.event(this.actors.some((t) => Kn(t.k)) ? "boss" : "start"));
        return;
      }
      if (this.playing) {
        if (this.elapsed += e, this.guard = Math.max(0, this.guard - e), this.cool = Math.max(0, this.cool - e), !this.rules.training) {
          let t = Math.ceil(this.clock);
          if (this.clock = Math.max(0, this.clock - e), this.clock <= 1e-7) {
            this.clock = 0, this.phase = "timeout", this.event("lose");
            return;
          }
          Math.ceil(this.clock) < t && t <= 6 && this.event("tick");
        }
        this.phase === "cover" && (this.covered += e, !this.loaded && this.covered + 1e-7 >= this.scene.reload && (this.ammo = al, this.loaded = true, this.event("reload")));
        for (let t of this.actors) {
          if (t.age += e, t.age < 0) continue;
          if (t.hit = Math.max(0, t.hit - 5 * e), t.life <= 0) {
            t.death += e;
            continue;
          }
          let n = (this.rules.motion ? 1 : 0) * t.amp * Math.sin(t.age * (1.18 + 0.21 * (t.k % 5)) + t.id);
          if (t.pos = { x: t.x + (t.axis === 1 ? n : 0), y: t.y + (t.axis === 2 ? n : 0) }, !ol(t.k) || this.rules.training) continue;
          t.attack -= e;
          let s = Math.min(t.interval - 0.35, [2.5, 1.85, 1.55][this.rules.level]);
          // Polilla abre las alas después de perder media carga. El núcleo
          // se mantiene en el mismo lugar durante la cuenta atrás.
          if(t.k===13&&this.rules.link&&t.life<=t.hp/2&&this.rules.motion){
            const w=Qi((t.hp*.5-t.life+1)/2)
            t.pos.y+=.046*Math.sin(2.5*t.age)*w*Qi((t.attack-s)/.65)
          }
          if (t.attack < s && t.warn === 0 && this.event("danger", t.pos, 0, t.k), t.warn = Ct(1 - t.attack / s), t.attack <= 0) {
            if (this.phase === "cover") {
              this.stats.blocked++, this.event("blocked", t.pos)
              if(this.rules.link&&this.covered<.44){this.charged=true;this.event("charge",t.pos)}
            }
            else if (!this.guard && (this.stats.life--, this.stats.combo = 0, this.guard = 1.1, this.event("damage", t.pos), this.stats.life <= 0)) {
              this.phase = "dead", this.event("lose");
              return;
            }
            t.attack = t.interval * (Kn(t.k) && t.life <= t.hp / 2 ? 0.86 : 1), t.warn = 0;
          }
        }
      }
    }
    pick(e) {
      let t, n = 1 / 0;
      for (let s of this.actors) {
        if (s.age < 0 || s.life <= 0) continue;
        let r = s.r * this.rules.size, a = Math.hypot((s.pos.x - e.x) / r, (s.pos.y - e.y) / (1.45 * r));
        a <= 1 + (ol(s.k) ? this.rules.assist : 0) && a < n && (n = a, t = s);
      }
      return t;
    }
    fire(e) {
      if (this.phase !== "open" || this.cool > 1e-6) return false;
      if (!this.ammo) return this.event("empty"), this.cool = 0.25, false;
      this.cool = 0.115, this.ammo--;
      let t = this.stats;
      t.shots++, this.event("shot", e);
      let n = this.pick(e);
      if(!n&&this.rules.link){
        const panel=this.panels.find(p=>!p.broken&&Math.abs(p.x-e.x)<.029&&Math.abs(p.y-e.y)<.061)
        if(panel){
          panel.broken=true
          this.charged=true
          t.hits++;t.score+=80
          this.event("break",panel,80)
          return true
        }
      }
      if (!n) return t.combo = 0, t.errors++, t.score = Math.max(0, t.score - 25), this.event("miss", e, -25), true;
      if (n.hit = 1, n.life--, n.k === 20) return t.score = Math.max(0, t.score - 500), t.errors++, t.combo = 0, this.cost++, this.event("protected", e, -500), true;
      if (t.hits++, n.k === 21) {
        t.bonus++
        t.score+=350
        this.clock+=3
        if(this.rules.link){
          for(const drone of this.actors){
            if(drone.life<=0||drone.age<0||!ol(drone.k))continue
            const distance=Math.hypot(drone.pos.x-n.pos.x,(drone.pos.y-n.pos.y)/1.45)
            drone.attack+=Math.max(.25,1.75-2.3*distance)
            drone.warn=0
          }
        }
        this.event("bonus",e,350)
        return true
      }
      if(this.charged){
        this.charged=false
        const next=this.actors.filter(p=>p!==n&&p.life>0&&p.age>=0&&ol(p.k))
          .sort((a,b)=>a.attack-b.attack)[0]||n
        if(next.life>0){
          if(next.life>1)next.life--
          next.hit=1;next.attack+=2.25;next.warn=0
          this.event('cascade',next.pos,0,next.k)
        }
      }
      if(n.k===13&&this.rules.link&&n.life===n.hp/2)this.event("molt",n.pos)
      t.combo++, t.best = Math.max(t.best, t.combo);
      let s = (n.life ? 30 : Kn(n.k) ? 600 : 100) * Math.min(5, 1 + Math.floor(t.combo / 4));
      if (t.score += s, this.event(n.life ? "hit" : "kill", e, s, n.k), n.life || (t.kills++, this.left--), !this.left) {
        for (let r of this.actors) r.k === 20 && r.life > 0 && r.age >= 0 && (t.saves++, t.score += 300, this.event("rescue", r.pos, 300));
        this.phase = "won", this.event("clear");
      }
      return true;
    }
  };
  var ll = () => ({ cx: 0.5, cy: 0.5, mirror: true, reach: 1, dwell: false }), cl = "vz.hand.1";
  function sh() {
    let i = ll();
    try {
      let e = JSON.parse(localStorage.getItem(cl) || "{}");
      for (let t of ["cx", "cy"]) Number.isFinite(e[t]) && e[t] >= 0.18 && e[t] <= 0.82 && (i[t] = e[t]);
      for (let t of ["mirror", "dwell"]) typeof e[t] == "boolean" && (i[t] = e[t]);
      [0.72, 1, 1.4, 1.9, 2.5].includes(e.reach) && (i.reach = e.reach);
    } catch {
    }
    return i;
  }
  function Rd(i, e, t) {
    if (i.length !== 21 || !Number.isFinite(e) || e <= 0 || i.some((h) => !Number.isFinite(h.x) || !Number.isFinite(h.y))) return null;
    let n = (h, d) => Math.hypot((i[h].x - i[d].x) * e, i[h].y - i[d].y), s = Math.max(n(5, 17), n(0, 9));
    if (s < 0.039 || s > 0.85) return null;
    let r = [8, 12, 16, 20].map((h) => n(0, h) < n(0, h - 2) * (t === "fist" ? 1.09 : 1)), a = r[0] && r.filter(Boolean).length >= 3, o = !a && r.slice(1).filter(Boolean).length <= 1 && n(4, 8) < s * (t === "pinch" ? 0.46 : 0.31), c = a ? "fist" : o ? "pinch" : "open", l = (h) => (i[0][h] * 2 + i[5][h] + i[9][h] + i[13][h] + i[17][h]) / 6;
    return { x: l("x"), y: l("y"), gesture: c, size: s };
  }
  function Pd(i, e) {
    return { x: Ct(0.5 + (e.mirror ? -1 : 1) * (i.x - e.cx) * e.reach / 0.52), y: Ct(0.5 + (i.y - e.cy) * e.reach / 0.52) };
  }
  var Gr = class {
    state = "lost";
    candidate = "lost";
    since = 0;
    last = -1;
    count = 0;
    armed = false;
    serial = 0;
    aim = { x: 0.5, y: 0.5 };
    raw = { x: 0.5, y: 0.5 };
    landmarks = [];
    lose() {
      this.state = this.candidate = "lost", this.armed = false, this.count = 0, this.landmarks = [];
    }
    sample(e, t, n, s) {
      n - this.last > 440 && this.lose();
      let r = Rd(e, t, this.candidate);
      if (!r) {
        this.lose();
        return;
      }
      let a = this.state, o = Ct(n - this.last, 1, 160);
      this.landmarks = e, this.raw = r, this.last = n;
      let c = Pd(r, s), l = Math.hypot(this.aim.x - c.x, this.aim.y - c.y), h = a === "lost" ? 1 : 1 - Math.exp(-o / (l > 0.065 ? 25 : l > 0.02 ? 53 : 93));
      (r.gesture !== "pinch" || this.state === "pinch" && n - this.since > 145) && (this.aim = { x: this.aim.x + (c.x - this.aim.x) * h, y: this.aim.y + (c.y - this.aim.y) * h }), this.candidate !== r.gesture ? (this.candidate = r.gesture, this.since = n, this.count = 1) : this.count++, this.count >= 2 && n - this.since >= (r.gesture === "pinch" ? 44 : 55) && (this.state = r.gesture, this.state ===
      "open" && (this.armed = true), this.state === "fist" && (this.armed = false), this.state === "pinch" && a !== "pinch" && this.armed && (this.serial++, this.armed = false));
    }
  };
  var Id = [[0, 1, 2, 3, 4], [0, 5, 6, 7, 8], [5, 9, 10, 11, 12], [9, 13, 14, 15, 16], [13, 17, 18, 19, 20], [17, 0]], Hr = class {
    constructor(e, t, n) {
      this.en = e;
      this.change = t;
      this.notify = n;
      this.video.muted = true, this.video.playsInline = true, addEventListener("pagehide", () => this.stop());
    }
    en;
    change;
    notify;
    palm = new Gr();
    lens = sh();
    video = document.createElement("video");
    status = "off";
    message = "";
    selected = "";
    devices = [];
    stream;
    worker;
    session = 0;
    busy = false;
    tick = -1;
    current = -1;
    expiry = 0;
    centerAt = 0;
    samples = [];
    x = (e, t) => this.en() ? t : e;
    get active() {
      return this.status === "live";
    }
    get running() {
      return this.active || this.status === "request" || this.status === "loading";
    }
    get tracking() {
      return this.active && this.palm.state !== "lost";
    }
    get calibrating() {
      return this.centerAt > 0;
    }
    shutdown() {
      this.session++, this.worker?.terminate(), this.worker = void 0, this.stream?.getTracks().forEach((e) => e.stop()), this.stream = void 0, this.video.pause(), this.video.srcObject = null, this.palm.lose(), this.busy = false, this.expiry = this.centerAt = 0, this.current = this.tick = -1, this.samples = [];
    }
    stop() {
      this.shutdown(), this.status = "off", this.message = "", this.change();
    }
    fault(e) {
      this.shutdown(), this.status = "error", this.message = e, this.change();
    }
    async start(e = "") {
      this.shutdown();
      let t = this.session;
      this.status = "request", this.message = "", this.change();
      let n = this.x;
      if (!navigator.mediaDevices?.getUserMedia || !window.isSecureContext) {
        this.fault(n("Abrí el archivo en Chrome o Edge de escritorio. Si la cámara está bloqueada, usá el inicio local incluido.", "Open the file in desktop Chrome or Edge. If camera access is blocked, use the included local launcher."));
        return;
      }
      if (!window.Worker || !window.OffscreenCanvas || !window.DecompressionStream || !window.createImageBitmap) {
        this.fault(n("Falta soporte de cámara. Usá Chrome o Edge actualizado.", "Camera features unavailable. Use a recent Chrome or Edge."));
        return;
      }
      try {
        let s = await navigator.mediaDevices.getUserMedia({ video: { ...e ? { deviceId: { exact: e } } : { facingMode: { ideal: "user" } }, width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30, max: 30 } }, audio: false });
        if (this.session !== t) {
          s.getTracks().forEach((d) => d.stop());
          return;
        }
        this.stream = s;
        let r = s.getVideoTracks()[0];
        if (r.onended = () => {
          this.session === t && this.fault(n("Se desconectó la cámara. Reconectala e intentá otra vez.", "Camera disconnected. Reconnect it and retry."));
        }, this.selected = r.getSettings().deviceId || "", this.status = "loading", this.expiry = performance.now() + 120e3, this.change(), this.video.srcObject = s, await this.video.play(), t !== this.session) return;
        navigator.mediaDevices.enumerateDevices().then((d) => {
          this.session === t && (this.devices = d.filter((u) => u.kind === "videoinput" && u.deviceId), this.change());
        }).catch(() => {
        });
        let l=this.worker=story.cam.connect(this);

        let h = () => {
          this.session === t && this.fault(n("No se inició el lector de manos. Probá Chrome o Edge con aceleración gráfica.", "Hand tracker failed. Try desktop Chrome or Edge with graphics acceleration."));
        };
        l.onerror = h, l.onmessage = ({ data: d }) => {
          if (this.session !== t) return;
          if (d.error) {
            console.error(d.error), h();
            return;
          }
          if (d.ready) {
            this.status = "live", this.expiry = performance.now() + 6e3, this.change();
            return;
          }
          this.busy = false;
          let u = performance.now();
          if (this.expiry = u + 6e3, u - d.t > 500 || document.hidden) {
            this.palm.lose();
            return;
          }
          this.palm.sample(d.list, d.aspect, u, this.lens), this.centerAt && this.palm.state === "open" && this.centerAt - u < 900 && this.samples.push(this.palm.raw);
        };
      } catch (s) {
        if (this.session !== t) return;
        let r = s.name, a = r === "NotAllowedError" || r === "SecurityError" ? n("Permiso denegado. Permití la cámara en el navegador y volvé a intentar.", "Access denied. Allow camera access in your browser and retry.") : r === "NotFoundError" || r === "OverconstrainedError" ? n("No hay una cámara disponible. Conectá una y volvé a intentar.", "No camera found. Connect one and retry.") : n("\
La cámara no respondió. Cerrá otras apps que la estén usando y reintentá.", "Camera unavailable. Close other apps using it and retry.");
        this.fault(a);
      }
    }
    cycle() {
      let e = this.devices.findIndex((t) => t.deviceId === this.selected);
      this.devices.length > 1 && this.start(this.devices[(e + 1) % this.devices.length].deviceId);
    }
    save() {
      try {
        localStorage.setItem(cl, JSON.stringify(this.lens));
      } catch {
      }
    }
    configure(e) {
      if (e === "center") {
        this.centerAt = performance.now() + 2600, this.samples = [];
        return;
      }
      if (e === "reset" && (this.lens = ll(), this.centerAt = 0), e === "range") {
        let t = [0.72, 1, 1.4, 1.9, 2.5];
        this.lens.reach = t[(t.indexOf(this.lens.reach) + 1) % t.length];
      }
      e === "mirror" && (this.lens.mirror = !this.lens.mirror), e === "fire" && (this.lens.dwell = !this.lens.dwell), this.save(), this.change();
    }
    recenter() {
      let e = this.samples;
      if (this.centerAt = 0, this.samples = [], e.length < 3 || !this.tracking || this.palm.state !== "open") {
        this.notify(this.x("Mostrá la palma abierta y repetí el centrado.", "Show your open palm and try centering again."));
        return;
      }
      let t = (n) => Ct(e.map((s) => s[n]).sort((s, r) => s - r)[Math.floor(e.length / 2)], 0.18, 0.82);
      this.lens.cx = t("x"), this.lens.cy = t("y"), this.save(), this.notify(this.x("Centro guardado", "Center saved"));
    }
    cancelCenter() {
      this.centerAt = 0, this.samples = [];
    }
    update(e) {
      if (!this.running || this.status === "request") return;
      if (this.expiry && e > this.expiry) {
        this.fault(this.x("La cámara dejó de responder. Volvé a activarla.", "Camera stopped responding. Enable it again."));
        return;
      }
      if (!this.active) return;
      e - this.palm.last > 440 && this.palm.lose(), this.centerAt && e >= this.centerAt && this.recenter();
      let t = this.video;
      if (this.busy || !this.worker || t.readyState < 2 || t.currentTime === this.current || e - this.tick < 32 || document.hidden) return;
      this.tick = e, this.current = t.currentTime;
      let n = this.session;
      this.busy = true, createImageBitmap(t).then((s) => {
        if (n !== this.session || !this.worker) {
          s.close();
          return;
        }
        this.worker.postMessage({ bitmap: s, t: e }, [s]);
      }).catch(() => {
        n === this.session && (this.busy = false);
      });
    }
    label() {
      let e = this.x;
      return this.palm.state === "lost" ? e("Mostrá una mano", "Show one hand") : this.palm.state === "fist" ? e("Cobertura", "In cover") : this.palm.state === "pinch" ? e("Pinza", "Pinch") : e("Apuntando", "Aiming");
    }
    preview(e) {
      let t = e.getContext("2d"), n = e.width, s = e.height, r = this.video;
      if (!this.active || r.readyState < 2 || !r.videoWidth) return;
      t.fillStyle = "#061422", t.fillRect(0, 0, n, s);
      let a = Math.min(n / r.videoWidth, s / r.videoHeight), o = r.videoWidth * a, c = r.videoHeight * a;
      t.save(), t.translate((n - o) / 2, (s - c) / 2), this.lens.mirror && (t.translate(o, 0), t.scale(-1, 1)), t.drawImage(r, 0, 0, o, c);
      let { cx: l, cy: h, reach: d } = this.lens, u = 0.26 / d;
      if (t.strokeStyle = "#ffffffbb", t.lineWidth = 2, t.setLineDash([9, 6]), t.strokeRect((l - u) * o, (h - u) * c, 2 * u * o, 2 * u * c), t.setLineDash([]), this.tracking) {
        let f = this.palm.landmarks;
        t.lineWidth = 3, t.strokeStyle = "#53ebff";
        for (let g of Id) {
          t.beginPath();
          for (let y of g) t.lineTo(f[y].x * o, f[y].y * c);
          t.stroke();
        }
        t.fillStyle = "#dfffff";
        for (let g of f) t.beginPath(), t.arc(g.x * o, g.y * c, 4, 0, Math.PI * 2), t.fill();
        t.fillStyle = "#ff414a", t.beginPath(), t.arc(this.palm.raw.x * o, this.palm.raw.y * c, 10, 0, Math.PI * 2), t.fill();
      }
      t.restore(), this.centerAt && (t.fillStyle = "#021123ba", t.fillRect(0, s * 0.38, n, s * 0.25), t.fillStyle = "#fff", t.font = "800 32px Barlow", t.textAlign = "center", t.fillText(this.x("Palma abierta y quieta", "Hold palm still") + "   " + Math.max(1, Math.ceil((this.centerAt - performance.now()) / 1e3)), n, s * 0.525));
    }
  };
  var rh = `<div class="brand" aria-label="Vector Zero"><svg viewBox="0 0 582 232" role="img" aria-label="Vector Zero" fill-rule="evenodd">
<g fill="#f2f6f7">
<path d="M0 0h33l17 67L70 0h32L69 98H31Z"/>
<path d="M106 0h85v23h-54v15h46v21h-46v16h55v23h-86Z"/>
<path d="M217 0h71v24h-52l-6 6v39l5 5h53v24h-71l-18-18V18Z"/>
<path d="M295 0h90v25h-29v73h-32V25h-29Z"/>
<path d="M410 0h58l18 18v62l-18 18h-58l-18-18V18ZM428 24l-5 5v40l5 5h22l5-5V29l-5-5Z"/>
<path d="M494 0h70l17 17v34l-16 14 17 33h-34l-15-31h-9v31h-30ZM524 23v22h21l6-5V28l-5-5Z"/>
</g><g fill="#ff3e3e">
<path d="M0 107h132v26l-76 70h74v29H-1v-26l76-70H0Z"/>
<path d="M142 107h118v29h-76v19h65v27h-65v21h76v29H142Z"/>
<path d="M271 107h106l24 21v41l-24 20 28 43h-49l-23-39h-19v39h-43ZM314 136v29h36l9-8v-14l-8-7Z"/>
<path d="M440 107h116l25 24v76l-26 25H440l-26-24v-77ZM467 136l-10 10v47l10 10h61l10-10v-47l-10-10Z"/>
<path d="M531 99h26l-94 141h-26Z" stroke="#071425" stroke-width="5" paint-order="stroke" />
</g></svg></div>`, Ld = { arrow: "M5 5l7 7-7 7m8-14 7 7-7 7", back: "M20 12H4m7 7-7-7 7-7", play: "M6 4v16l14-8z", more: "M9 5l7 7-7 7", pause: "M8 5v14M16 5v14", game: "M7 5h10q3 0 4 5l1 7q0 4-3 2l-4-4H9l-4 4q-3 2-3-2l1-7q1-5 4-5ZM6 10h5M8.5 7.5v5M15 11h.2M18 9h.2", modes: "M3 5h7v6H3zM14 5h7v6h-7zM3 15h7v5H3zM14 15h7v5h-7z", cross: "M12 1v6m0 10v6M1 12h6m10 0h6M12 4a8 8 0 1 1-.01 0M12 11v2", settings: "\
M3 6h4m4 0h10M7 4h4v4H7zM3 13h10m4 0h4m-8-2h4v4h-4zM3 20h4m4 0h10m-14-2h4v4H7z", full: "M3 9V3h6m6 0h6v6m0 6v6h-6M9 21H3v-6", mute: "M3 9h4l6-5v16l-6-5H3zM17 9l5 6m0-6-5 6", audio: "M3 9h4l6-5v16l-6-5H3zM16 8q4 4 0 8M19 5q6 7 0 14", language: "M12 2a10 10 0 1 0 .01 0M2 12h20M12 2c-6 6-6 14 0 20 6-6 6-14 0-20", cup: "M6 3h12v6a6 6 0 0 1-12 0ZM6 5H2q0 7 5 7m11-7h4q0 7-5 7m-5 3v6m-5 0h10", edit: "M4 \
4h10m6 8v9H3V4M8 16l1-4L19 2l3 3-10 10zM17 4l3 3", info: "M12 2a10 10 0 1 0 .01 0M12 10v7m0-11v.5", exit: "M10 3H3v18h7M8 12h13m-5-5 5 5-5 5", save: "M3 3h15l3 3v15H3zM7 3v6h9V3M8 21v-7h8v7" }, zn = (i, e = 30) => `<svg aria-hidden="true" width="${e}" height="${e}" viewBox="0 0 24 24" fill="${i === "play" ? "currentColor" : "none"}" stroke="currentColor" stroke-width="${i === "pause" ? 4 : i === "\
arrow" ? 2.8 : 1.8}" stroke-linecap="round" stroke-linejoin="round"><path d="${Ld[i]}"/></svg>`, qs = (i) => i.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
  var Wr = '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M2 5h13v14H2zM15 10l7-4v12l-7-4z"/></svg>', Dd = '<svg viewBox="0 0 24 24" width="31" height="31" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M2 3h20v14H2zM12 17v4M6 21h12"/></svg>';
  function hl(i, e, t) {
    let n = i.x, s = i.lens, r = (h, d, u = "", f = "") => `<button data-a="cam-${h}" class="${u}">${d}${f}</button>`, a = (h, d, u) => r(h, d, "camline", "<b>" + u + "　›</b>"), o = i.active ? n("En vivo", "Live") : i.status === "request" ? n("Esperando permiso…", "Waiting for permission…") : i.status === "loading" ? n("Iniciando el seguimiento…", "Starting tracker…") : i.status === "e\
rror" ? n("Revisá la cámara", "Check camera") : n("Cámara apagada", "Camera off"), c = i.devices.find((h) => h.deviceId === i.selected), l = c?.label ? qs(c.label) : n("Cámara", "Camera");
    return `<section class="sheet station">
 <div class="kicker">VECTOR ZERO　/　${n("SALA DE JUEGO", "PLAY ROOM")}</div>
 <h1>Webcam <span>+</span> TV</h1>
 <div class="camgrid"><div>
 <div class="feed">
 <canvas width="670" height="402" id="mirror" ${i.active ? "" : "hidden"}></canvas>
 ${i.active ? "" : `<div class="camoffline">${Wr}<h2>${o}</h2><p>${qs(i.message) || n("El análisis se hace en tu equipo. El juego no graba ni envía video y no pide micrófono.", "Analysis runs on this device. The game does not record or send video or request microphone access.")}</p></div>`}
 ${i.active ? '<div class="camLive" id="camLive"></div>' : ""}</div>
 <div class="camdeck">
 ${r(i.running ? "stop" : "on", Wr + (i.running ? i.active ? n("Apagar", "Stop") : n("Cancelar", "Cancel") : n("Activar cámara", "Enable camera")), i.running ? "camstop" : "camon")}
 ${i.active ? r("center", zn("cross") + n("Centrar mano", "Center hand"), "camon") : ""}
 ${i.active && i.devices.length > 1 ? r("switch", n("Cambiar", "Switch"), "camstop") : ""}</div>
 <div class="camdetail">${i.active ? l + "　·　" + n("Solo se ve acá", "Local preview only") : n("Ubicá la cámara cerca de la pantalla, mirando hacia vos.", "Place the camera near the screen facing you.")}</div>
 <div class="gestureBox"><b>${n("Palma", "Palm")}</b> ${n("Mové la mira", "Move cursor")}　 <b>${n("Pinza", "Pinch")}</b> ${n("Dispará", "Fire")}　 <b>${n("Puño", "Fist")}</b> ${n("Recargá", "Reload")}</div>
 </div><div class="panelRight">
 <h2>${zn("cross")}　${n("Control por gestos", "Gesture control")}</h2>
 ${a("fire", n("Disparo", "Fire"), s.dwell ? n("Mantener la mira", "Dwell") : n("Pinza", "Pinch"))}
 ${a("range", n("Sensibilidad", "Sensitivity"), Math.round(s.reach * 100) + "%")}
 ${a("mirror", n("Espejo horizontal", "Horizontal mirror"), s.mirror ? n("Sí", "On") : n("No", "Off"))}
 <p>${s.dwell ? n("Apuntá 0,42 s al mismo blanco. El disparo se repite mientras mantengas la mira. Evitá la cruz.", "Aim at one target for 0.42 s. Firing repeats while you hold aim. Avoid the cross.") : n("Juntá pulgar e índice con los otros dedos extendidos. Mantené la pinza para repetir. Abrí la mano para soltar.", "Touch thumb to index, keeping the other fingers extended. Hold to repeat. \
Open your hand to release.")}</p>
 <h2>${Dd}　${n("Tele o proyector", "TV or projector")}</h2>
 <div class="camdeck tvdeck">${document.fullscreenEnabled ? '<button class="camstop" data-a="full">' + zn("full", 24) + n("Pantalla completa", "Full screen") + "</button>" : ""}
 ${r("tv", e ? n("Cerrar salida", "Close output") : n("Segunda ventana", "Second window"), "camstop")}</div>
 <p>${n("Conectá por HDMI. Con pantalla extendida, mové la segunda ventana a la TV y hacé doble clic. El video de la cámara queda en la PC.", "Connect via HDMI. On an extended desktop, drag the second window to the TV and double-click. Your camera preview stays on the PC.")}</p>
 </div></div>
 <footer><button class="back" data-a="back">${zn("back")}${n("Volver", "Back")}</button>${r("reset", n("Restablecer ajustes de cámara", "Reset camera settings"), "camreset")}
 ${r("done", t ? n("Volver a la partida", "Back to game") : n("Ir al menú de juego", "Go to game menu"), "primary", zn("arrow"))}</footer>
 </section>`;
  }
  var Xr = class {
    constructor(e, t) {
      this.lang = e;
      this.closed = t;
      addEventListener("pagehide", () => this.close());
    }
    lang;
    closed;
    popup;
    surface;
    shell;
    menu;
    cursor;
    screen = "home";
    get open() {
      return !!this.popup && !this.popup.closed;
    }
    close() {
      let e = this.popup;
      this.popup = void 0, this.surface = void 0, this.shell = void 0, this.menu = void 0, this.cursor = void 0, e && !e.closed && e.close();
    }
    toggle() {
      if (this.open) return this.close(), true;
      let e = window.open("", "_blank", "popup=yes,width=1100,height=640");
      if (!e) return false;
      this.popup = e;
      let t = e.document;
      t.title = "VECTOR ZERO • TV", t.documentElement.lang = this.lang() ? "en" : "es", t.head.appendChild(t.importNode(document.querySelector("style"), true)), t.body.innerHTML = '<main id="stage"><div id="port"></div><canvas id="tvCanvas" width="1600" height="900" style="position:absolute;inset:0"></canvas><div id="ui" inert></div><div id="airCursor" hidden></div></main>';
      let n = this.shell = t.querySelector("#stage");
      this.surface = t.querySelector("canvas").getContext("2d", { alpha: false }), this.menu = t.querySelector("#ui"), this.cursor = t.querySelector("#airCursor");
      let s = () => {
        let a = Math.min(e.innerWidth / 1600, e.innerHeight / 900);
        n.style.transform = "translate(" + (e.innerWidth - 1600 * a) / 2 + "px," + (e.innerHeight - 900 * a) / 2 + "px) scale(" + a + ")";
      };
      e.addEventListener("resize", s), s();
      let r = () => {
        t.fullscreenElement ? t.exitFullscreen() : t.fullscreenEnabled && t.documentElement.requestFullscreen().catch(() => {
        });
      };
      return e.addEventListener("dblclick", r), e.addEventListener("keydown", (a) => {
        (a.key === "Enter" || a.key === "f") && r();
      }), e.addEventListener("pagehide", () => {
        this.popup === e && (this.popup = void 0, this.closed());
      }), true;
    }
    sync(e, t, n) {
      !this.open || !this.surface || !this.shell || !this.menu || (this.screen = e, this.shell.className = t.className, this.surface.canvas.hidden = e !== "game", this.cursor && (this.cursor.hidden = true), ["station", "cal", "editor"].includes(e) ? this.menu.innerHTML = '<section class="sheet small"><div class="kicker">VECTOR ZERO　/　TV</div><h1>' + (this.lang() ? "Display ready" : "Pantalla l\
ista") + "</h1><p>" + (this.lang() ? "Double-click for full screen. Continue on your computer." : "Doble clic para pantalla completa. Continuá en la PC.") + "</p></section>" : this.menu.replaceChildren(...Array.from(n.children, (s) => this.menu.ownerDocument.importNode(s, true))));
    }
    draw(e, t) {
      if (!this.open || !this.surface || this.screen !== "game") return;
      let n = this.surface;
      n.drawImage(e, 0, 0, 1600, 900), n.drawImage(t, 0, 0, 1600, 900);
    }
    pointer(e, t) {
      !this.open || !this.cursor || (this.cursor.hidden = !e || ["station", "game", "cal", "editor"].includes(this.screen), e && !this.cursor.hidden && ul(this.cursor, e, t));
    }
  };
  function ul(i, e, t) {
    i.style.transform = "translate(" + e.x * 1600 + "px," + e.y * 900 + "px) translate(-50%,-50%)", i.classList.toggle("press", t);
  }
  var qr = class {
    constructor(e, t, n, s) {
      this.cam = e;
      this.tv = t;
      this.stage = n;
      this.input = s;
      this.cursor.id = "airCursor", this.cursor.hidden = true, n.appendChild(this.cursor);
    }
    cam;
    tv;
    stage;
    input;
    lastPinch = 0;
    handCover = false;
    repeat = 0;
    holding = false;
    target = -1;
    lock = 0;
    gone = 0;
    lastMenu;
    progress = 0;
    pauseStart = 0;
    cursor = document.createElement("div");
    reset() {
      this.lastPinch = this.cam.palm.serial, this.target = -1, this.holding = false, this.gone = 0, this.progress = this.pauseStart = 0, this.lastMenu?.classList.remove("airTarget"), this.lastMenu = void 0, this.cursor.hidden = true, this.handCover = false;
    }
    menu(e, t, n) {
      let s = this.cam, r = s.palm, a = s.tracking && ["home", "paused", "turn", "result", "modes", "pick", "scenes", "rules", "records", "credits", "settings", "station"].includes(e), o = r.state === "pinch", c = r.serial !== this.lastPinch;
      this.lastPinch = r.serial, this.cursor.hidden = !a, this.tv.pointer(a ? r.aim : void 0, o);
      let l;
      if (a) {
        ul(this.cursor, r.aim, o);
        let h = this.stage.getBoundingClientRect(), u = document.elementFromPoint(h.left + r.aim.x * h.width, h.top + r.aim.y * h.height)?.closest("button:enabled"), f = u?.dataset.a || "";
        u && n.contains(u) && !["full", "cam-tv", "cam-on", "cam-switch", "cam-stop", "cam-reset", "exit"].includes(f) && !f.startsWith("bind-") && (e !== "station" || f === "cam-done") && (l = u);
      }
      l !== this.lastMenu && (this.lastMenu?.classList.remove("airTarget"), this.lastMenu = l, l?.classList.add("airTarget")), l && c && !s.calibrating && l.click();
    }
    play(e, t, n, s, r) {
      let a = this.cam, o = a.palm;
      if (!a.active || !t.playing) {
        this.lastPinch = o.serial, this.gone = 0;
        return;
      }
      if (!a.tracking) {
        this.lastPinch = o.serial, this.gone ||= e, this.holding = false, this.target = -1, this.progress = this.pauseStart = 0, e - this.gone > 1450 && r(a.x("Se perdió la mano. Mostrá la palma para continuar.", "Hand lost. Show your palm to continue."));
        return;
      }
      this.gone = 0, this.input.aim = { ...o.aim };
      let c = o.serial !== this.lastPinch;
      this.lastPinch = o.serial;
      let l = o.state === "fist";
      if (this.handCover !== l && (l && t.phase === "open" && s(true), !l && t.phase === "cover" && !this.input.covers.size && s(false), this.handCover = l), l || t.phase !== "open" || o.candidate === "fist") {
        this.target = -1, this.holding = false, this.progress = this.pauseStart = 0;
        return;
      }
      if (o.aim.x > 0.922 && o.aim.y < 0.135) {
        this.pauseStart ||= e, this.progress = Math.min(1, (e - this.pauseStart) / 950), (c || this.progress === 1) && r("");
        return;
      }
      if (this.pauseStart = 0, this.progress = 0, a.lens.dwell) {
        let h = t.pick(this.input.aim);
        if (!h || !t.ammo || o.state !== "open" || o.candidate !== "open") {
          this.target = -1;
          return;
        }
        this.target !== h.id && (this.target = h.id, this.lock = e, this.repeat = e + 420), this.progress = Math.min(1, (e - this.lock) / 420), e >= this.repeat && (n(), this.repeat = e + 205);
        return;
      }
      c && o.state === "pinch" && (n(), this.repeat = e + 355, this.holding = true), (o.state !== "pinch" || o.candidate !== "pinch") && (this.holding = false), this.holding && e >= this.repeat && t.ammo && (n(), this.repeat = e + 188);
    }
    draw(e, t) {
      if (!this.cam.active) return;
      let n = e.g, s = this.cam;
      n.save(), n.font = "800 21px Barlow", n.textAlign = "center", n.textBaseline = "middle";
      let r = "CAM   /   " + s.label().toUpperCase(), a = n.measureText(r).width + 38;
      n.fillStyle = "#04101ddd", n.fillRect(42, 111, a, 36), n.fillStyle = s.tracking ? "#69edff" : "#ffcb55", n.fillText(r, 42 + a / 2, 130), this.progress > 0 && t.playing && (n.beginPath(), n.arc(this.input.aim.x * 1600, this.input.aim.y * 900, 33, -Math.PI / 2, 2 * Math.PI * this.progress - Math.PI / 2), n.lineWidth = 5, n.strokeStyle = "#65edff", n.stroke()), n.restore();
    }
  };
  var ts = [["Rotor", "Rotor"], ["Torre", "Rook"], ["Manta", "Manta"], ["Ciervo", "Stag"], ["Hoz", "Sickle"], ["Rayo", "Bolt"], ["Erizo", "Urchin"], ["Pétalo", "Petal"], ["Muralla", "Rampart"], ["Sol", "Sun"], ["Gaviota", "Gull"], ["Oni", "Oni"], ["Corona", "Corona"], ["Polilla", "Moth"], ["Bastión", "Bastion"], ["Araña", "Spider"], ["Víbora", "Viper"], ["Reina", "Queen"], ["Cronos", "Chronos"],
  ["Centinela", "Sentinel"], ["Rescate", "Rescue"], ["Prisma", "Prism"]], ah = [[0.064, 1, 6.6], [0.071, 2, 6.1], [0.057, 1, 5], [0.062, 2, 4.8], [0.054, 1, 4.2], [0.051, 1, 3.4], [0.066, 2, 5.3], [0.056, 2, 4.5], [0.074, 3, 6.8], [0.068, 3, 4.3], [0.048, 1, 2.8], [0.069, 3, 3.8], [0.104, 9, 5.6], [0.11, 10, 5.2], [0.118, 12, 5], [0.112, 13, 4.8], [0.103, 14, 4.1], [0.115, 15, 4.5], [0.111, 16, 3.9],
  [0.12, 19, 3.6], [0.059, 1, 0], [0.038, 1, 0]];
  function B(i, e, t, n = 0, s = 0, r = ah[i][2]) {
    let [a, o] = ah[i];
    return { k: i, x: e, y: t, r: a, delay: n, hp: o, period: r, axis: s === 0 ? 0 : s > 0 ? 1 : 2, amp: Math.abs(s) };
  }
  function Ke(i, e, t, n, s, r, ...a) {
    return { title: [i, e], seconds: t, rail: n, shift: s, reload: r, targets: a };
  }
  var Mt = [{ title: ["Puerto Nácar", "Nacre Harbor"], brief: ["Ícaro cerró el puerto. Despejá los muelles sin tocar a los robots de rescate.", "Icarus sealed the port. Clear the docks and spare the rescue bots."], scenes: [Ke("Muelle 07", "Pier 07", 24, 1.35, -0.8, 0.65, B(0, 0.212, 0.507, 0, 0, 6.2), B(0, 0.448, 0.342, 0.4, 0, 6.9), B(0, 0.774, 0.476, 0.86, 0.019, 7.5), B(20, 0.556, 0.608)),
  Ke("Marea baja", "Low tide", 22, 1.45, 1.32, 0.68, B(1, 0.615, 0.498), B(0, 0.205, 0.594, 0.3, -0.025), B(21, 0.82, 0.323), B(0, 0.376, 0.37, 1, 0.03), B(2, 0.852, 0.596, 1.6, 0.032)), Ke("Última boya", "Last buoy", 21, 1.3, -1.46, 0.68, B(20, 0.283, 0.447), B(2, 0.502, 0.59, 0, 0.044), B(0, 0.59, 0.317, 0.56, -0.016), B(1, 0.82, 0.457, 1.44), B(2, 0.114, 0.55, 2, -0.032))] }, { title: ["Astill\
ero Ámbar", "Amber Yard"], brief: ["El tren de evacuación sigue varado. Cruzá el astillero y cortá el enlace de Corona.", "The evacuation train is stranded. Cross the yard and sever Corona’s link."], scenes: [Ke("Dique seco", "Dry dock", 21, 1.65, 0.92, 0.7, B(3, 0.415, 0.552), B(21, 0.557, 0.316), B(2, 0.187, 0.377, 0.65, 0.042), B(0, 0.657, 0.566, 1.4, -0.035), B(1, 0.854, 0.399, 1.9)), Ke(
  "Casco vacío", "Hollow hull", 23, 1.2, -1.25, 0.65, B(2, 0.688, 0.606, 0, 0.045), B(20, 0.51, 0.358), B(0, 0.306, 0.347, 0.38, 0.029), B(3, 0.138, 0.572, 1.05), B(1, 0.809, 0.323, 1.7), B(2, 0.412, 0.61, 2.25, -0.024)), Ke("Arco solar", "Solar arch", 26, 1.8, 0.22, 0.72, B(12, 0.508, 0.462, 0, 0.032), B(20, 0.212, 0.361), B(2, 0.791, 0.567, 0.48, -0.029), B(21, 0.268, 0.611), B(0, 0.849, 0.301,
  2.3)), Ke("Grúa orbital", "Orbital crane", 19, 1.85, 1.5, 0.6, B(21, 0.476, 0.467), B(4, 0.23, 0.346, 0, 0.05), B(3, 0.758, 0.36, 0.38, -0.042), B(2, 0.635, 0.62, 1.2, 0.042), B(4, 0.335, 0.61, 1.9, 0.045), B(21, 0.876, 0.576, 2.65))] }, { title: ["Fundición Roja", "Red Foundry"], brief: ["Corona cayó. Los hornos aún alimentan al enjambre. Seguí las chispas hasta Polilla.", "Corona is down.\
 The furnaces still power the swarm. Follow the sparks to Moth."], scenes: [Ke("Lluvia de hierro", "Iron rain", 21, 1.21, -1.4, 0.68, B(4, 0.715, 0.362, 0, -0.044), B(1, 0.5, 0.476), B(4, 0.292, 0.369, 0.64, 0.047), B(20, 0.197, 0.601), B(2, 0.834, 0.614, 1.6, 0.045)), Ke("Río de cobre", "Copper river", 23, 1.55, 0.95, 0.7, B(2, 0.149, 0.553, 0, -0.04), B(5, 0.397, 0.312, 0.47, 0.046), B(21, 0.498,
  0.595), B(3, 0.674, 0.402, 0.76, 0.028), B(1, 0.851, 0.59, 1.19), B(4, 0.322, 0.577, 2.65, -0.046)), Ke("Crisálida", "Chrysalis", 25, 1.7, -1.15, 0.73, B(13, 0.396, 0.512, 0, -0.033), B(4, 0.735, 0.339, 0.18, 0.044), B(20, 0.831, 0.565), B(5, 0.16, 0.364, 1.62, -0.045), B(2, 0.634, 0.592, 3, 0.012))] }, { title: ["Planta Delta", "Delta Plant"], brief: ["El depósito de carga está a oscuras. Libe\
rá a los rescatistas para reactivar el tren.", "The power depot is dark. Free the rescue bots to restart the train."], scenes: [Ke("Bobinas gemelas", "Twin coils", 21, 1.34, 1.43, 0.64, B(6, 0.275, 0.396), B(6, 0.729, 0.387, 0.54, -0.046), B(20, 0.502, 0.58, 0, 0.032), B(5, 0.47, 0.297, 1.4, 0.041), B(4, 0.14, 0.607, 2, 0.025), B(4, 0.868, 0.615, 2.6, 0.021)), Ke("Celda de carga", "Charge cell", 22,
  1.29, -0.9, 0.66, B(7, 0.564, 0.392, 0, 0.033), B(5, 0.173, 0.516, 0.3, -0.05), B(3, 0.343, 0.633, 0.88), B(21, 0.338, 0.319), B(6, 0.716, 0.602, 1.6), B(7, 0.818, 0.342, 2.38, 0.04)), Ke("Puerta de acero", "Steel gate", 27, 1.96, 0.32, 0.74, B(14, 0.502, 0.508), B(20, 0.186, 0.349), B(7, 0.8, 0.593, 0.24, 0.036), B(4, 0.244, 0.618, 0.48, 0.036), B(5, 0.756, 0.323, 2.6, -0.044))] }, { title: ["E\
xpreso Cenit", "Zenith Express"], brief: ["El tren vuelve a moverse. Mantené libre la vía elevada hasta llegar al túnel.", "The train is moving again. Keep the skyway clear to the tunnel."], scenes: [Ke("Salida norte", "Northbound", 21, 1.51, -1.16, 0.62, B(8, 0.296, 0.542), B(7, 0.49, 0.332, 0.45, 0.044), B(21, 0.142, 0.309), B(4, 0.719, 0.592, 0.93, 0.044), B(6, 0.825, 0.334, 1.6), B(5, 0.521,
  0.607, 2.48, -0.032)), Ke("Vagón de enlace", "Transfer car", 23, 1.37, 1.44, 0.65, B(20, 0.172, 0.385), B(20, 0.824, 0.575), B(8, 0.559, 0.514, 0.22), B(2, 0.324, 0.588, 0.53, 0.042), B(5, 0.372, 0.319, 1.18, -0.04), B(7, 0.716, 0.313, 1.92, 0.036)), Ke("Puente de nubes", "Cloud bridge", 20, 1.75, 0.49, 0.6, B(5, 0.863, 0.492, 0, -0.049), B(4, 0.139, 0.531, 0, -0.05), B(3, 0.497, 0.365, 0.38, 0.021),
  B(21, 0.502, 0.603), B(8, 0.686, 0.575, 0.82), B(6, 0.31, 0.587, 1.56), B(5, 0.712, 0.305, 2.98, 0.035)), Ke("Línea de fuga", "Vanishing point", 18, 1.13, -1.49, 0.55, B(5, 0.499, 0.429, 0, 0.045), B(21, 0.768, 0.577), B(21, 0.222, 0.56), B(7, 0.25, 0.314, 0.82, 0.04), B(7, 0.746, 0.313, 1.4, 0.04), B(4, 0.612, 0.643, 2.26, 0.025), B(5, 0.38, 0.639, 3.03, 0.035))] }, { title: ["Túnel Umbral", "\
Threshold Tunnel"], brief: ["Se perdió la señal del último vagón. Encontrá a Araña antes de que selle la salida.", "The rear car went silent. Find Spider before it seals the exit."], scenes: [Ke("Faros negros", "Black beacons", 21, 1.65, 0.93, 0.68, B(9, 0.658, 0.459), B(3, 0.428, 0.334, 0.18, 0.042), B(20, 0.37, 0.607), B(5, 0.862, 0.593, 0.61, 0.033), B(6, 0.144, 0.511, 1.34), B(7, 0.853, 0.325,
  2, 0.021)), Ke("Curva ciega", "Blind bend", 22, 1.24, -1.5, 0.63, B(7, 0.382, 0.483, 0, -0.043), B(5, 0.641, 0.307, 0.15, 0.044), B(21, 0.531, 0.603), B(9, 0.759, 0.595, 0.36, 0.028), B(4, 0.186, 0.322, 1.38, 0.036), B(8, 0.15, 0.585, 2.14), B(5, 0.886, 0.353, 3, -0.039)), Ke("Red de seda", "Silk web", 29, 1.84, 1.22, 0.72, B(15, 0.589, 0.457, 0, 0.04), B(5, 0.23, 0.31, 0.49, 0.04), B(20, 0.328,
  0.565), B(7, 0.856, 0.598, 1, -0.036), B(6, 0.135, 0.593, 1.5), B(21, 0.874, 0.305, 2.62))] }, { title: ["Jardín de vidrio", "Glass Garden"], brief: ["El convoy está a salvo. Un rastro de luz conduce al vivero donde nacen los drones.", "The convoy is safe. A trail of light leads to the drone nursery."], scenes: [Ke("Semillero", "Seed vault", 22, 1.76, -1.07, 0.67, B(10, 0.472, 0.589, 0, 0.049),
  B(7, 0.286, 0.32, 0, 0.044), B(20, 0.785, 0.558, 0, -0.045), B(8, 0.572, 0.329, 0.46), B(9, 0.216, 0.576, 1.36), B(5, 0.861, 0.297, 2.4, 0.018)), Ke("Reflejo doble", "Double reflection", 21, 1.38, 1.38, 0.65, B(6, 0.501, 0.547), B(9, 0.278, 0.53, 0.18, -0.044), B(9, 0.726, 0.528, 0.63, -0.044), B(21, 0.501, 0.286), B(10, 0.144, 0.295, 1.16, 0.031), B(10, 0.861, 0.297, 2.24, 0.029)), Ke("Muda de \
piel", "Molting", 28, 1.72, -1.33, 0.69, B(16, 0.397, 0.462, 0, 0.045), B(10, 0.739, 0.344, 0.17, -0.047), B(6, 0.651, 0.605, 0.76), B(20, 0.127, 0.546), B(21, 0.138, 0.286), B(7, 0.856, 0.575, 2.38, 0.032))] }, { title: ["Cámara de ecos", "Echo Chamber"], brief: ["Ícaro oculta su fortaleza. Rompé el espejo de la Reina para ver la ruta.", "Icarus hides its fortress. Break the Queen’s mirror to \
reveal the route."], scenes: [Ke("Eco residual", "Afterimage", 23, 1.29, 1.25, 0.61, B(11, 0.513, 0.391), B(7, 0.262, 0.614, 0.28, -0.029), B(10, 0.695, 0.568, 0.55, 0.044), B(20, 0.292, 0.338), B(5, 0.127, 0.428, 1.3, -0.042), B(9, 0.816, 0.319, 2.01), B(21, 0.479, 0.639)), Ke("Espejo líquido", "Liquid mirror", 24, 1.44, -1.26, 0.68, B(8, 0.151, 0.469), B(8, 0.867, 0.45, 0.62), B(20, 0.595, 0.36,
  0, -0.036), B(20, 0.337, 0.563, 0, -0.039), B(10, 0.339, 0.296, 0.11, 0.043), B(11, 0.703, 0.638, 1.14, 0.012), B(5, 0.509, 0.602, 2.8, 0.012)), Ke("Trono de cristal", "Crystal throne", 30, 1.86, 0.78, 0.73, B(17, 0.511, 0.445, 0, -0.046), B(9, 0.792, 0.57), B(20, 0.282, 0.312), B(5, 0.193, 0.612, 0.22, 0.043), B(7, 0.782, 0.306, 1.49, 0.047), B(10, 0.109, 0.361, 3.1, -0.047)), Ke("Prisma oculto",
  "Hidden prism", 19, 1.07, 1.45, 0.56, B(21, 0.38, 0.334), B(21, 0.605, 0.577), B(11, 0.597, 0.317, 0, 0.031), B(10, 0.381, 0.593, 0.03, 0.05), B(5, 0.146, 0.456, 0.81, -0.047), B(10, 0.834, 0.386, 1.94, -0.014), B(9, 0.796, 0.643, 2.92, 0.042))] }, { title: ["Bastión Boreal", "Boreal Keep"], brief: ["El corazón de Ícaro ya está a la vista. Superá a Cronos y abrí paso al equipo de rescate.",
  "The heart of Icarus is in sight. Get past Chronos to let the rescue crew through."], scenes: [Ke("Muralla exterior", "Outer wall", 24, 1.66, -1.39, 0.67, B(9, 0.314, 0.468, 0, -0.036), B(5, 0.131, 0.314, 0.2, 0.026), B(11, 0.716, 0.385, 0.49, 0.038), B(20, 0.517, 0.592), B(7, 0.861, 0.616, 1.32, 0.028), B(10, 0.489, 0.305, 2.04, 0.03), B(6, 0.127, 0.563, 2.75)), Ke("Patio del reloj", "Clock cou\
rt", 22, 1.35, 1.46, 0.62, B(10, 0.756, 0.345, 0, 0.036), B(8, 0.307, 0.569), B(11, 0.507, 0.34, 0.45, -0.029), B(21, 0.137, 0.38), B(9, 0.643, 0.588, 1.12), B(5, 0.855, 0.608, 1.89, 0.037), B(10, 0.298, 0.301, 3.18, 0.041)), Ke("Hora cero", "Zero hour", 32, 1.92, 0.38, 0.71, B(18, 0.461, 0.473, 0, 0.014), B(8, 0.822, 0.636), B(5, 0.716, 0.299, 0.21, 0.018), B(20, 0.231, 0.598), B(10, 0.154, 0.334,
  0.97, -0.045), B(21, 0.653, 0.624), B(7, 0.889, 0.362, 2.45, -0.025))] }, { title: ["Corazón de Ícaro", "Heart of Icarus"], brief: ["El Centinela guarda el último pulso. Protegé a los rescatistas y apagá el enjambre.", "The Sentinel guards the last pulse. Protect the rescue bots and shut down the swarm."], scenes: [Ke("Anillo interno", "Inner ring", 23, 1.52, 0.92, 0.64, B(11, 0.536, 0.56, 0,
  0.021), B(5, 0.169, 0.611, 0, 0.031), B(20, 0.557, 0.293), B(9, 0.739, 0.392, 0.43, -0.034), B(7, 0.31, 0.326, 0.85, 0.042), B(6, 0.854, 0.643, 1.57), B(10, 0.346, 0.603, 2.96, -0.04)), Ke("Cuenta regresiva", "Countdown", 24, 1.71, -1.42, 0.62, B(9, 0.391, 0.527), B(11, 0.71, 0.562, 0.21), B(8, 0.16, 0.527, 0.68), B(10, 0.555, 0.304, 0.52, 0.049), B(10, 0.284, 0.303, 1.75, 0.043), B(21, 0.551, 0.587),
  B(11, 0.834, 0.315, 2.65, 0.032)), Ke("Pulso de medianoche", "Midnight pulse", 40, 2, 0.14, 0.7, B(19, 0.507, 0.505, 0, -0.024), B(20, 0.173, 0.604), B(11, 0.794, 0.597, 0.37, 0.027), B(7, 0.276, 0.317, 1, 0.021), B(10, 0.724, 0.299, 1.88, 0.024), B(5, 0.895, 0.333, 2.7, -0.038), B(10, 0.102, 0.363, 3.48, -0.039))] }];
  var oh = (i) => [8, 5, 3][i.level], Nd = (i, e, t) => t && e === 1 && Mt[i].scenes.length === 4 ? 3 : e, Yr = class {
    constructor(e, t, n = 0, s = 0, r, a) {
      this.mode = e;
      this.p = t;
      this.custom = r;
      this.m = a?.m ?? n, this.i = a?.i ?? s, this.alt = a?.alt ?? false, this.stats = a ? { ...a.stats } : es(oh(t)), this.begin();
    }
    mode;
    p;
    custom;
    e;
    checkpoint;
    alt = false;
    m;
    i;
    stats;
    stage = 0;
    player = 1;
    get solo() {
      return ["tutorial", "practice", "editor", "bench"].includes(this.mode);
    }
    get competitive() {
      return !this.solo;
    }
    get record() {
      return this.mode === "attack" ? "attack." + this.m : this.mode;
    }
    begin() {
      let { p: e, mode: t, m: n, i: s, alt: r, stats: a } = this;
      this.checkpoint = { m: n, i: s, alt: r, stats: { ...a } }, this.player = t === "duo" ? (n * 3 + s) % 2 + 1 : 1, this.stage = Nd(n, s, r);
      let o = this.custom || Mt[n].scenes[this.stage], c = t === "practice" || t === "tutorial";
      // An optional prism powers the rescue link. Keep it out of moving lanes.
      if(t==="campaign"&&!o.targets.some(target=>target.k===21)){
        const slots=[[.81,.31],[.21,.31],[.68,.66],[.32,.65],[.5,.31]]
        const [x,y]=slots.map(([x,y])=>[x,y,Math.min(...o.targets.map(q=>
          Math.hypot(x-q.x,(y-q.y)/1.45)-q.r*e.size-q.amp
        ))]).sort((a,b)=>b[2]-a[2])[0]
        if(o.targets.every(q=>Math.hypot(x-q.x,(y-q.y)/1.45)>.057+q.r*e.size+q.amp)){
          o={...o,targets:[...o.targets,B(21,x,y,1.64)]}
        }
      }
      this.e = new zr(o, { link:t==="campaign",intro:t==="campaign"&&n===0&&s<2, size: e.size, assist: e.assist, clock: e.clock, level: e.level, motion: e.motion, training: c }, a), t === "tutorial" && (this.e.ammo = 2);
    }
    restart() {
      let e = this.checkpoint;
      this.m = e.m, this.i = e.i, this.alt = e.alt, this.stats = { ...e.stats }, this.begin();
    }
    get shortcut() {
      let e = this.stats, t = this.checkpoint.stats;
      return this.i === 0 && Mt[this.m].scenes.length === 4 && e.errors === t.errors && e.life === t.life && this.e.elapsed <= this.e.scene.seconds * 0.55;
    }
    get final() {
      return this.solo || this.i === 2 && (this.m === 9 || this.mode === "attack");
    }
    next() {
      return this.e.phase !== "won" || this.final ? false : (this.i === 0 && (this.alt = this.shortcut), ++this.i === 3 && (this.i = 0, this.m++, this.alt = false, this.mode !== "arcade" && (this.stats.life = Math.min(oh(this.p), this.stats.life + 1))), this.begin(), true);
    }
  };
  var $r = () => ({ v: 2, lang: 0, unlocked: 0, checkpoint: null, records: {}, level: 1, clock: 1, size: 1, assist: 0, auto: false, toggle: false, motion: true, flash: false, contrast: false, sub: true, large: false, quality: 1, master: 0.75, music: 0.56, sfx: 0.91, fire: "KeyF", cover: "Space", mouse: 0, padFire: 7, padCover: 6, sens: 1.05, dead: 0.16, calibration: {}, vibe: false }), Zr = "vz.ar\
cade.2", ns = (i, e = 1e9) => Number.isInteger(i) && Number(i) >= 0 && Number(i) <= e;
  function Ud(i) {
    let e = $r();
    try {
      let t = JSON.parse(i || "{}");
      if (!t || typeof t != "object" || ![1, 2].includes(t.v)) return e;
      t.v === 1 && Array.isArray(t.offset) && (t.calibration = { mouse: t.offset });
      for (let r of Object.keys(e)) typeof e[r] == "boolean" && typeof t[r] == "boolean" && Object.assign(e, { [r]: t[r] });
      for (let r of ["music", "sfx", "master"]) Number.isFinite(t[r]) && t[r] >= 0 && t[r] <= 1 && (e[r] = t[r]);
      let n = { level: [0, 1, 2], lang: [0, 1], quality: [0, 1, 2], clock: [1, 1.5, 2, 3], size: [1, 1.1, 1.2], assist: [0, 0.15, 0.3], mouse: [0, 2], sens: [0.45, 0.75, 1.05, 1.4, 1.8, 2.2], dead: [0.06, 0.1, 0.16, 0.22, 0.3] };
      for (let [r, a] of Object.entries(n)) a.includes(t[r]) && Object.assign(e, { [r]: t[r] });
      ns(t.unlocked, 9) && (e.unlocked = t.unlocked);
      for (let r of ["padCover", "padFire"]) ns(t[r], 15) && ![8, 9, 12, 13, 14, 15].includes(t[r]) && (e[r] = t[r]);
      e.padCover === e.padFire && (e.padFire = 7, e.padCover = 6);
      for (let r of ["fire", "cover"]) typeof t[r] == "string" && dl(t[r]) && (e[r] = t[r]);
      e.fire === e.cover && (e.fire = "KeyF", e.cover = "Space");
      for (let [r, a] of Object.entries(t.records || {})) /^[\w.-]{1,40}$/.test(r) && ns(a) && (e.records[r] = a);
      for (let [r, a] of Object.entries(t.calibration || {})) ["touch", "pen", "mouse"].includes(r) && Array.isArray(a) && a.length === 2 && a.every((o) => Number.isFinite(o) && Math.abs(o) <= 0.1) && (e.calibration[r] = [a[0], a[1]]);
      let s = t.checkpoint;
      if (s && ns(s.m, 9) && ns(s.i, 2) && typeof s.alt == "boolean" && s.stats && Object.keys(es()).every((r) => ns(s.stats[r])) && s.stats.life >= 1 && s.stats.life <= 8) {
        let r = es();
        for (let a of Object.keys(r)) r[a] = s.stats[a];
        e.checkpoint = { m: s.m, i: s.i, alt: s.alt, stats: r };
      }
    } catch {
    }
    return e;
  }
  function dl(i) {
    return /^(Key[A-Z]|Digit[0-9]|ShiftLeft|ShiftRight|ControlLeft|ControlRight|Space|Enter|Numpad\d)$/.test(i);
  }
  function lh() {
    try {
      return Ud(localStorage.getItem(Zr));
    } catch {
      return $r();
    }
  }
  function ch(i) {
    try {
      return localStorage.setItem(Zr, JSON.stringify(i)), true;
    } catch {
      return false;
    }
  }
  var Fd = ["title", "seconds", "rail", "shift", "reload", "targets"], hh = ["k", "x", "y", "r", "delay", "hp", "period", "axis", "amp"];
  function uh(i, e) {
    if (i === null || typeof i != "object" || Array.isArray(i)) return false;
    let t = Object.getPrototypeOf(i);
    return (t === Object.prototype || t === null) && Object.keys(i).length === e.length && e.every((n) => Object.hasOwn(i, n) && "value" in Object.getOwnPropertyDescriptor(i, n));
  }
  function cn(i, e, t) {
    return Number.isFinite(i) && i >= e && i <= t;
  }
  function dh(i) {
    return typeof i == "string" && i.length <= 64 && i.trim().length > 0 && /^[\p{L}\p{M}\p{N} .,:¡!¿?º°·+()\-–—_/]+$/u.test(i);
  }
  var fl = (i) => i.axis === 1 ? i.amp : 0, Jr = (i) => i.axis === 2 ? i.amp : 0;
  function jn(i) {
    if (!uh(i, Fd)) return ["SCENE_SCHEMA"];
    let e = [];
    if ((!Array.isArray(i.title) || i.title.length !== 2 || !dh(i.title[0]) || !dh(i.title[1])) && e.push("TITLE_ES_EN"), cn(i.seconds, 15, 40) || e.push("CLOCK_15_40"), cn(i.rail, 0.8, 2) || e.push("RAIL_0.8_2"), cn(i.shift, -1.5, 1.5) || e.push("SHIFT_±1.5"), cn(i.reload, 0.55, 0.95) || e.push("RELOAD_0.55_0.95"), !Array.isArray(i.targets) || !cn(i.targets.length, 1, 8)) return [...e, "COUNT_1_\
8"];
    let t = 0;
    for (let r = 0; r < i.targets.length; r++) {
      let a = i.targets[r], o = (d) => e.push(`#${r} ${d}`);
      if (!uh(a, hh)) {
        o("TARGET_SCHEMA");
        continue;
      }
      if (!hh.every((d) => Number.isFinite(a[d]))) {
        o("NUMBER");
        continue;
      }
      if (!Number.isInteger(a.k) || !cn(a.k, 0, 21)) {
        o("KIND_0_21");
        continue;
      }
      let c = a.k >= 12 && a.k < 20;
      c && t++, (!Number.isInteger(a.hp) || !(c ? cn(a.hp, 9, 19) : a.k < 12 ? cn(a.hp, 1, 3) : a.hp === 1)) && o("HP"), (a.k < 20 ? !cn(a.period, 2.8, 7.5) : a.period !== 0) && o("PERIOD"), cn(a.delay, 0, 3.5) || o("DELAY"), (c ? cn(a.r, 0.098, 0.12) : a.k === 20 ? a.r === 0.059 : a.k === 21 ? a.r === 0.038 : cn(a.r, 0.048, 0.074)) || o("RADIUS"), (![0, 1, 2].includes(a.axis) || (a.axis === 0 ? a.
      amp !== 0 : !cn(a.amp, 0.01, 0.05))) && o("MOTION");
      let l = fl(a) + a.r * 1.2, h = Jr(a) + a.r * 1.2 * 1.45;
      (a.x - l < 0.03 - 1e-9 || a.x + l > 0.97 + 1e-9 || a.y - h < 0.18 - 1e-9 || a.y + h > 0.79 + 1e-9 || a.y + Jr(a) > 0.645 + 1e-9) && o("VIEWPORT");
    }
    if (e.length) return e;
    t > 1 && e.push("BOSS_LIMIT");
    for (let [r, a] of i.targets.entries()) for (let o = 0; o < r; o++) {
      let c = i.targets[o], l = Math.max(0, Math.abs(a.x - c.x) - fl(a) - fl(c)), h = Math.max(0, Math.abs(a.y - c.y) - Jr(a) - Jr(c)) / 1.45;
      Math.hypot(l, h) + 1e-9 < (a.r + c.r) * 1.2 + 6e-3 && e.push(`OVERLAP #${o}/#${r}`);
    }
    let n = i.targets.filter((r) => r.k < 20).sort((r, a) => a.delay - r.delay);
    n.length || e.push("HOSTILE_REQUIRED");
    let s = 0;
    for (let r of n) {
      s += r.hp;
      let a = 1 + s * 0.4 + Math.floor((s - 1) / 6) * i.reload;
      if (r.delay + a > i.seconds + 1e-9) {
        e.push("RESPONSE_BUDGET");
        break;
      }
    }
    return e;
  }
  var Kr = class {
    constructor(e, t, n) {
      this.p = e;
      this.hooks = t;
      this.canvas = n;
      let s = t;
      window.addEventListener("keydown", (a) => {
        if (s.unlock(), a.code === "Escape") {
          a.preventDefault(), a.repeat || s.back();
          return;
        }
        if (s.bind()) {
          a.preventDefault(), a.repeat || s.binding(a.code);
          return;
        }
        if (!s.play()) {
          if (a.target instanceof HTMLInputElement || a.target instanceof HTMLSelectElement) return;
          a.code.startsWith("Arrow") && (a.preventDefault(), s.move(["ArrowUp", "ArrowLeft"].includes(a.code) ? -1 : 1)), (a.code === "Enter" || a.code === "Space") && (a.preventDefault(), a.repeat || s.accept());
          return;
        }
        a.metaKey || a.altKey || (([e.fire, e.cover, "Enter", "Tab", "Space"].includes(a.code) || a.code.startsWith("Arrow")) && a.preventDefault(), !a.repeat && (this.keys.add(a.code), a.code === "Enter" && s.skip(), a.code === e.fire && this.press(a.code, true), a.code === e.cover && this.press(a.code, false)));
      }), window.addEventListener("keyup", (a) => {
        this.keys.delete(a.code), (a.code === e.fire || a.code === e.cover) && this.release(a.code);
      });
      let r = (a) => {
        let o = "pointerType" in a ? a.pointerType : "mouse";
        this.touch = o === "touch";
        let [c, l] = e.calibration[o] || [0, 0];
        this.aim = Vr(a.clientX, a.clientY, n.getBoundingClientRect(), c, l);
      };
      n.onpointermove = (a) => {
        s.play() && r(a);
      }, n.onpointerdown = (a) => {
        !s.play() || a.pointerType === "mouse" || (a.preventDefault(), r(a), n.setPointerCapture(a.pointerId), this.press("pointer" + a.pointerId, true));
      }, n.onmousedown = (a) => {
        !s.play() || a.button === 1 || (a.preventDefault(), r(a), this.press("mouse" + a.button, a.button === e.mouse));
      }, window.addEventListener("mouseup", (a) => this.release("mouse" + a.button)), window.addEventListener("pointerdown", (a) => {
        s.unlock(), a.target.closest("#pedal") && s.play() && (this.touch = a.pointerType === "touch", a.preventDefault(), a.target.setPointerCapture(a.pointerId), this.press("pointer" + a.pointerId, false));
      }, true);
      for (let a of ["pointercancel", "pointerup"]) window.addEventListener(a, (o) => this.release("pointer" + o.pointerId));
      window.oncontextmenu = (a) => {
        s.play() && a.preventDefault();
      }, window.addEventListener("gamepaddisconnected", (a) => {
        a.gamepad.index === this.activePad && this.disconnect();
      }), window.addEventListener("blur", () => {
        this.clear(), s.play() && s.pause(false);
      }), document.addEventListener("visibilitychange", () => {
        document.hidden && (this.clear(), s.play() && s.pause(false));
      });
    }
    p;
    hooks;
    canvas;
    aim = { x: 0.5, y: 0.5 };
    touch = false;
    keys = /* @__PURE__ */ new Set();
    triggers = /* @__PURE__ */ new Set();
    covers = /* @__PURE__ */ new Set();
    activePad = -1;
    prev = [];
    repeat = 0;
    pad;
    clear() {
      this.triggers.clear(), this.keys.clear(), this.covers.clear();
    }
    press(e, t) {
      this.hooks.play() && (t ? (this.triggers.add(e), this.hooks.shot()) : (this.covers.add(e), this.hooks.shield(true)));
    }
    release(e) {
      this.triggers.delete(e), this.covers.delete(e) && !this.covers.size && this.hooks.play() && this.hooks.shield(false);
    }
    disconnect() {
      this.prev = [], this.activePad = -1, this.pad = void 0, this.clear(), this.hooks.play() && this.hooks.pause(true);
    }
    vibrate() {
      if (!(!this.p.vibe || !this.pad?.vibrationActuator)) try {
        this.pad.vibrationActuator.playEffect("dual-rumble", { duration: 135, strongMagnitude: 0.5, weakMagnitude: 0.2 }).catch(() => {
        });
      } catch {
      }
    }
    poll(e) {
      let t = this.hooks, n = this.p, s;
      try {
        let o = navigator.getGamepads?.();
        s = (this.activePad >= 0 ? o?.[this.activePad] : Array.from(o || []).find((c) => c?.connected && c.mapping === "standard")) || void 0;
      } catch {
      }
      let r = +this.keys.has("ArrowRight") - +this.keys.has("ArrowLeft"), a = +this.keys.has("ArrowDown") - +this.keys.has("ArrowUp");
      if (!s && this.activePad >= 0) {
        this.disconnect();
        return;
      }
      if (s) {
        this.activePad = s.index, this.pad = s;
        let o = s.buttons.map((f) => f.pressed), c = (f) => o[f] && !this.prev[f], l = (f) => !o[f] && this.prev[f], h = (f) => Math.sign(f) * Math.max(0, (Math.abs(f) - n.dead) / (1 - n.dead)), d = h(s.axes[0] || 0) || h(s.axes[2] || 0), u = h(s.axes[1] || 0) || h(s.axes[3] || 0);
        if (t.bind()) {
          let f = o.findIndex((g, y) => g && c(y));
          f === 9 ? t.back() : f >= 0 && t.binding(f);
        } else if (t.play()) r += d, a += u, c(9) ? t.back() : (c(0) && t.skip(), c(n.padCover) && this.press("pc", false), l(n.padCover) && this.release("pc"), c(n.padFire) && this.press("pf", true), l(n.padFire) && this.release("pf"));
        else {
          let f = o[12] || o[14] || u < -0.55 || d < -0.55 ? -1 : o[13] || o[15] || u > 0.55 || d > 0.55 ? 1 : 0;
          this.repeat = f ? this.repeat - e : 0, f && this.repeat <= 0 && (t.move(f), this.repeat = 0.19), c(0) ? (t.unlock(), t.accept()) : (c(1) || c(9)) && t.back();
        }
        this.prev = o;
      }
      if (t.play() && (r || a)) {
        let o = Math.min(0.065, e) * n.sens * 0.97 / Math.max(1, Math.hypot(r, a));
        this.aim = { x: Ct(this.aim.x + r * o * 9 / 16), y: Ct(this.aim.y + a * o) };
      }
    }
  };
  var Fh = 0, Xl = 1, Oh = 2;
  var gr = 1, Bh = 2, Cs = 3, wi = 0, en = 1, Xn = 2, qn = 0, Rs = 1, ri = 2, ql = 3, Yl = 4, kh = 5;
  var Wi = 100, zh = 101, Vh = 102, Gh = 103, Hh = 104, Wh = 200, Xh = 201, qh = 202, Yh = 203, $l = 204, Zl = 205, $h = 206, Zh = 207, Jh = 208, Kh = 209, jh = 210, Qh = 211, eu = 212, tu = 213, nu = 214, ba = 0, Ma = 1, Sa = 2, xs = 3, wa = 4, Ta = 5, Ea = 6, Aa = 7, Jl = 0, iu = 1, su = 2, Ln = 0, Kl = 1, jl = 2, Ql = 3, ec = 4, tc = 5, nc = 6, ic = 7;
  var sc = 300, Ti = 301, Xi = 302, ja = 303, Qa = 304, xr = 306, _s = 1e3, Gn = 1001, Ca = 1002, Bt = 1003, ru = 1004;
  var _r = 1005;
  var zt = 1006, eo = 1007;
  var Ei = 1008;
  var an = 1009, rc = 1010, ac = 1011, Ps = 1012, to = 1013, Dn = 1014, Nn = 1015, Un = 1016, no = 1017, io = 1018, Is = 1020, oc = 35902, lc = 35899, cc = 1021, hc = 1022, xn = 1023, Hn = 1026, Ai = 1027, uc = 1028, so = 1029, Ci = 1030, ro = 1031;
  var ao = 1033, vr = 33776, yr = 33777, br = 33778, Mr = 33779, oo = 35840, lo = 35841, co = 35842, ho = 35843, uo = 36196, fo = 37492, po = 37496, mo = 37488, go = 37489, Sr = 37490, xo = 37491, _o = 37808, vo = 37809, yo = 37810, bo = 37811, Mo = 37812, So = 37813, wo = 37814, To = 37815, Eo = 37816, Ao = 37817, Co = 37818, Ro = 37819, Po = 37820, Io = 37821, Lo = 36492, Do = 36494, No = 36495,
  Uo = 36283, Fo = 36284, wr = 36285, Oo = 36286;
  var js = 2300, Ra = 2301, va = 2302, Ol = 2303, Bl = 2400, kl = 2401, zl = 2402;
  var au = 3200;
  var dc = 0, ou = 1, ai = "", Jt = "srgb", Qs = "srgb-linear", er = "linear", tt = "srgb";
  var ya = 7680;
  var lu = 519, cu = 512, hu = 513, uu = 514, Bo = 515, du = 516, fu = 517, ko = 518, pu = 519, mu = 35044;
  var fc = "300 es", In = 2e3, vs = 2001;
  function Od(i) {
    for (let e = i.length - 1; e >= 0; --e) if (i[e] >= 65535) return true;
    return false;
  }
  function Bd(i) {
    return ArrayBuffer.isView(i) && !(i instanceof DataView);
  }
  function tr(i) {
    return document.createElementNS("http://www.w3.org/1999/xhtml", i);
  }
  function gu() {
    let i = tr("canvas");
    return i.style.display = "block", i;
  }
  var fh = {}, ys = null;
  function pc(...i) {
    let e = "THREE." + i.shift();
    ys ? ys("log", e, ...i) : console.log(e, ...i);
  }
  function xu(i) {
    let e = i[0];
    if (typeof e == "string" && e.startsWith("TSL:")) {
      let t = i[1];
      t && t.isStackTrace ? i[0] += " " + t.getLocation() : i[1] = 'Stack trace not available. Enable "THREE.Node.captureStackTrace" to capture stack traces.';
    }
    return i;
  }
  function Fe(...i) {
    i = xu(i);
    let e = "THREE." + i.shift();
    if (ys) ys("warn", e, ...i);
    else {
      let t = i[0];
      t && t.isStackTrace ? console.warn(t.getError(e)) : console.warn(e, ...i);
    }
  }
  function Oe(...i) {
    i = xu(i);
    let e = "THREE." + i.shift();
    if (ys) ys("error", e, ...i);
    else {
      let t = i[0];
      t && t.isStackTrace ? console.error(t.getError(e)) : console.error(e, ...i);
    }
  }
  function zi(...i) {
    let e = i.join(" ");
    e in fh || (fh[e] = true, Fe(...i));
  }
  function _u(i, e, t) {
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
  var vu = { [ba]: Ma, [Sa]: Ea, [wa]: Aa, [xs]: Ta, [Ma]: ba, [Ea]: Sa, [Aa]: wa, [Ta]: xs }, Wn = class {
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
  }, Xt = ["00", "01", "02", "03", "04", "05", "06", "07", "08", "09", "0a", "0b", "0c", "0d", "0e", "0f", "10", "11", "12", "13", "14", "15", "16", "17", "18", "19", "1a", "1b", "1c", "1d", "1e", "1f", "20", "21", "22", "23", "24", "25", "26", "27", "28", "29", "2a", "2b", "2c", "2d", "2e", "2f", "30", "31", "32", "33", "34", "35", "36", "37", "38", "39", "3a", "3b", "3c", "3d", "3e", "3f", "40",
  "41", "42", "43", "44", "45", "46", "47", "48", "49", "4a", "4b", "4c", "4d", "4e", "4f", "50", "51", "52", "53", "54", "55", "56", "57", "58", "59", "5a", "5b", "5c", "5d", "5e", "5f", "60", "61", "62", "63", "64", "65", "66", "67", "68", "69", "6a", "6b", "6c", "6d", "6e", "6f", "70", "71", "72", "73", "74", "75", "76", "77", "78", "79", "7a", "7b", "7c", "7d", "7e", "7f", "80", "81", "82", "8\
3", "84", "85", "86", "87", "88", "89", "8a", "8b", "8c", "8d", "8e", "8f", "90", "91", "92", "93", "94", "95", "96", "97", "98", "99", "9a", "9b", "9c", "9d", "9e", "9f", "a0", "a1", "a2", "a3", "a4", "a5", "a6", "a7", "a8", "a9", "aa", "ab", "ac", "ad", "ae", "af", "b0", "b1", "b2", "b3", "b4", "b5", "b6", "b7", "b8", "b9", "ba", "bb", "bc", "bd", "be", "bf", "c0", "c1", "c2", "c3", "c4", "c5", "\
c6", "c7", "c8", "c9", "ca", "cb", "cc", "cd", "ce", "cf", "d0", "d1", "d2", "d3", "d4", "d5", "d6", "d7", "d8", "d9", "da", "db", "dc", "dd", "de", "df", "e0", "e1", "e2", "e3", "e4", "e5", "e6", "e7", "e8", "e9", "ea", "eb", "ec", "ed", "ee", "ef", "f0", "f1", "f2", "f3", "f4", "f5", "f6", "f7", "f8", "f9", "fa", "fb", "fc", "fd", "fe", "ff"];
  var pl = Math.PI / 180, Pa = 180 / Math.PI;
  function Tr() {
    let i = Math.random() * 4294967295 | 0, e = Math.random() * 4294967295 | 0, t = Math.random() * 4294967295 | 0, n = Math.random() * 4294967295 | 0;
    return (Xt[i & 255] + Xt[i >> 8 & 255] + Xt[i >> 16 & 255] + Xt[i >> 24 & 255] + "-" + Xt[e & 255] + Xt[e >> 8 & 255] + "-" + Xt[e >> 16 & 15 | 64] + Xt[e >> 24 & 255] + "-" + Xt[t & 63 | 128] + Xt[t >> 8 & 255] + "-" + Xt[t >> 16 & 255] + Xt[t >> 24 & 255] + Xt[n & 255] + Xt[n >> 8 & 255] + Xt[n >> 16 & 255] + Xt[n >> 24 & 255]).toLowerCase();
  }
  function $e(i, e, t) {
    return Math.max(e, Math.min(t, i));
  }
  function kd(i, e) {
    return (i % e + e) % e;
  }
  function ml(i, e, t) {
    return (1 - t) * i + t * e;
  }
  function Ys(i, e) {
    switch (e.constructor) {
      case Float32Array:
        return i;
      case Uint32Array:
        return i / 4294967295;
      case Uint16Array:
        return i / 65535;
      case Uint8Array:
      case Uint8ClampedArray:
        return i / 255;
      case Int32Array:
        return Math.max(i / 2147483647, -1);
      case Int16Array:
        return Math.max(i / 32767, -1);
      case Int8Array:
        return Math.max(i / 127, -1);
      default:
        throw new Error("THREE.MathUtils: Invalid component type.");
    }
  }
  function nn(i, e) {
    switch (e.constructor) {
      case Float32Array:
        return i;
      case Uint32Array:
        return Math.round(i * 4294967295);
      case Uint16Array:
        return Math.round(i * 65535);
      case Uint8Array:
      case Uint8ClampedArray:
        return Math.round(i * 255);
      case Int32Array:
        return Math.round(i * 2147483647);
      case Int16Array:
        return Math.round(i * 32767);
      case Int8Array:
        return Math.round(i * 127);
      default:
        throw new Error("THREE.MathUtils: Invalid component type.");
    }
  }
  var Ze = class i {
    static {
      i.prototype.isVector2 = true;
    }
    constructor(e = 0, t = 0) {
      this.x = e, this.y = t;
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
          throw new Error("THREE.Vector2: index is out of range: " + e);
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
          throw new Error("THREE.Vector2: index is out of range: " + e);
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
      return this.x = $e(this.x, e.x, t.x), this.y = $e(this.y, e.y, t.y), this;
    }
    clampScalar(e, t) {
      return this.x = $e(this.x, e, t), this.y = $e(this.y, e, t), this;
    }
    clampLength(e, t) {
      let n = this.length();
      return this.divideScalar(n || 1).multiplyScalar($e(n, e, t));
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
      return Math.acos($e(n, -1, 1));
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
  }, Kt = class {
    constructor(e = 0, t = 0, n = 0, s = 1) {
      this.isQuaternion = true, this._x = e, this._y = t, this._z = n, this._w = s;
    }
    static slerpFlat(e, t, n, s, r, a, o) {
      let c = n[s + 0], l = n[s + 1], h = n[s + 2], d = n[s + 3], u = r[a + 0], f = r[a + 1], g = r[a + 2], y = r[a + 3];
      if (d !== y || c !== u || l !== f || h !== g) {
        let m = c * u + l * f + h * g + d * y;
        m < 0 && (u = -u, f = -f, g = -g, y = -y, m = -m);
        let p = 1 - o;
        if (m < 0.9995) {
          let E = Math.acos(m), P = Math.sin(E);
          p = Math.sin(p * E) / P, o = Math.sin(o * E) / P, c = c * p + u * o, l = l * p + f * o, h = h * p + g * o, d = d * p + y * o;
        } else {
          c = c * p + u * o, l = l * p + f * o, h = h * p + g * o, d = d * p + y * o;
          let E = 1 / Math.sqrt(c * c + l * l + h * h + d * d);
          c *= E, l *= E, h *= E, d *= E;
        }
      }
      e[t] = c, e[t + 1] = l, e[t + 2] = h, e[t + 3] = d;
    }
    static multiplyQuaternionsFlat(e, t, n, s, r, a) {
      let o = n[s], c = n[s + 1], l = n[s + 2], h = n[s + 3], d = r[a], u = r[a + 1], f = r[a + 2], g = r[a + 3];
      return e[t] = o * g + h * d + c * f - l * u, e[t + 1] = c * g + h * u + l * d - o * f, e[t + 2] = l * g + h * f + o * u - c * d, e[t + 3] = h * g - o * d - c * u - l * f, e;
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
      let n = e._x, s = e._y, r = e._z, a = e._order, o = Math.cos, c = Math.sin, l = o(n / 2), h = o(s / 2), d = o(r / 2), u = c(n / 2), f = c(s / 2), g = c(r / 2);
      switch (a) {
        case "XYZ":
          this._x = u * h * d + l * f * g, this._y = l * f * d - u * h * g, this._z = l * h * g + u * f * d, this._w = l * h * d - u * f * g;
          break;
        case "YXZ":
          this._x = u * h * d + l * f * g, this._y = l * f * d - u * h * g, this._z = l * h * g - u * f * d, this._w = l * h * d + u * f * g;
          break;
        case "ZXY":
          this._x = u * h * d - l * f * g, this._y = l * f * d + u * h * g, this._z = l * h * g + u * f * d, this._w = l * h * d - u * f * g;
          break;
        case "ZYX":
          this._x = u * h * d - l * f * g, this._y = l * f * d + u * h * g, this._z = l * h * g - u * f * d, this._w = l * h * d + u * f * g;
          break;
        case "YZX":
          this._x = u * h * d + l * f * g, this._y = l * f * d + u * h * g, this._z = l * h * g - u * f * d, this._w = l * h * d - u * f * g;
          break;
        case "XZY":
          this._x = u * h * d - l * f * g, this._y = l * f * d - u * h * g, this._z = l * h * g + u * f * d, this._w = l * h * d + u * f * g;
          break;
        default:
          Fe("Quaternion: .setFromEuler() encountered an unknown order: " + a);
      }
      return t === true && this._onChangeCallback(), this;
    }
    setFromAxisAngle(e, t) {
      let n = t / 2, s = Math.sin(n);
      return this._x = e.x * s, this._y = e.y * s, this._z = e.z * s, this._w = Math.cos(n), this._onChangeCallback(), this;
    }
    setFromRotationMatrix(e) {
      let t = e.elements, n = t[0], s = t[4], r = t[8], a = t[1], o = t[5], c = t[9], l = t[2], h = t[6], d = t[10], u = n + o + d;
      if (u > 0) {
        let f = 0.5 / Math.sqrt(u + 1);
        this._w = 0.25 / f, this._x = (h - c) * f, this._y = (r - l) * f, this._z = (a - s) * f;
      } else if (n > o && n > d) {
        let f = 2 * Math.sqrt(1 + n - o - d);
        this._w = (h - c) / f, this._x = 0.25 * f, this._y = (s + a) / f, this._z = (r + l) / f;
      } else if (o > d) {
        let f = 2 * Math.sqrt(1 + o - n - d);
        this._w = (r - l) / f, this._x = (s + a) / f, this._y = 0.25 * f, this._z = (c + h) / f;
      } else {
        let f = 2 * Math.sqrt(1 + d - n - o);
        this._w = (a - s) / f, this._x = (r + l) / f, this._y = (c + h) / f, this._z = 0.25 * f;
      }
      return this._onChangeCallback(), this;
    }
    setFromUnitVectors(e, t) {
      let n = e.dot(t) + 1;
      return n < 1e-8 ? (n = 0, Math.abs(e.x) > Math.abs(e.z) ? (this._x = -e.y, this._y = e.x, this._z = 0, this._w = n) : (this._x = 0, this._y = -e.z, this._z = e.y, this._w = n)) : (this._x = e.y * t.z - e.z * t.y, this._y = e.z * t.x - e.x * t.z, this._z = e.x * t.y - e.y * t.x, this._w = n), this.normalize();
    }
    angleTo(e) {
      return 2 * Math.acos(Math.abs($e(this.dot(e), -1, 1)));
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
      let n = e._x, s = e._y, r = e._z, a = e._w, o = this.dot(e);
      o < 0 && (n = -n, s = -s, r = -r, a = -a, o = -o);
      let c = 1 - t;
      if (o < 0.9995) {
        let l = Math.acos(o), h = Math.sin(l);
        c = Math.sin(c * l) / h, t = Math.sin(t * l) / h, this._x = this._x * c + n * t, this._y = this._y * c + s * t, this._z = this._z * c + r * t, this._w = this._w * c + a * t, this._onChangeCallback();
      } else this._x = this._x * c + n * t, this._y = this._y * c + s * t, this._z = this._z * c + r * t, this._w = this._w * c + a * t, this.normalize();
      return this;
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
  }, $ = class i {
    static {
      i.prototype.isVector3 = true;
    }
    constructor(e = 0, t = 0, n = 0) {
      this.x = e, this.y = t, this.z = n;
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
          throw new Error("THREE.Vector3: index is out of range: " + e);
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
          throw new Error("THREE.Vector3: index is out of range: " + e);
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
      return this.applyQuaternion(ph.setFromEuler(e));
    }
    applyAxisAngle(e, t) {
      return this.applyQuaternion(ph.setFromAxisAngle(e, t));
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
      let t = this.x, n = this.y, s = this.z, r = e.x, a = e.y, o = e.z, c = e.w, l = 2 * (a * s - o * n), h = 2 * (o * t - r * s), d = 2 * (r * n - a * t);
      return this.x = t + c * l + a * d - o * h, this.y = n + c * h + o * l - r * d, this.z = s + c * d + r * h - a * l, this;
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
      return this.x = $e(this.x, e.x, t.x), this.y = $e(this.y, e.y, t.y), this.z = $e(this.z, e.z, t.z), this;
    }
    clampScalar(e, t) {
      return this.x = $e(this.x, e, t), this.y = $e(this.y, e, t), this.z = $e(this.z, e, t), this;
    }
    clampLength(e, t) {
      let n = this.length();
      return this.divideScalar(n || 1).multiplyScalar($e(n, e, t));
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
      return gl.copy(this).projectOnVector(e), this.sub(gl);
    }
    reflect(e) {
      return this.sub(gl.copy(e).multiplyScalar(2 * this.dot(e)));
    }
    angleTo(e) {
      let t = Math.sqrt(this.lengthSq() * e.lengthSq());
      if (t === 0) return Math.PI / 2;
      let n = this.dot(e) / t;
      return Math.acos($e(n, -1, 1));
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
  }, gl = new $(), ph = new Kt(), Be = class i {
    static {
      i.prototype.isMatrix3 = true;
    }
    constructor(e, t, n, s, r, a, o, c, l) {
      this.elements = [1, 0, 0, 0, 1, 0, 0, 0, 1], e !== void 0 && this.set(e, t, n, s, r, a, o, c, l);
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
      let n = e.elements, s = t.elements, r = this.elements, a = n[0], o = n[3], c = n[6], l = n[1], h = n[4], d = n[7], u = n[2], f = n[5], g = n[8], y = s[0], m = s[3], p = s[6], E = s[1], P = s[4], v = s[7], S = s[2], w = s[5], I = s[8];
      return r[0] = a * y + o * E + c * S, r[3] = a * m + o * P + c * w, r[6] = a * p + o * v + c * I, r[1] = l * y + h * E + d * S, r[4] = l * m + h * P + d * w, r[7] = l * p + h * v + d * I, r[2] = u * y + f * E + g * S, r[5] = u * m + f * P + g * w, r[8] = u * p + f * v + g * I, this;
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
      let e = this.elements, t = e[0], n = e[1], s = e[2], r = e[3], a = e[4], o = e[5], c = e[6], l = e[7], h = e[8], d = h * a - o * l, u = o * c - h * r, f = l * r - a * c, g = t * d + n * u + s * f;
      if (g === 0) return this.set(0, 0, 0, 0, 0, 0, 0, 0, 0);
      let y = 1 / g;
      return e[0] = d * y, e[1] = (s * l - h * n) * y, e[2] = (o * n - s * a) * y, e[3] = u * y, e[4] = (h * t - s * c) * y, e[5] = (s * r - o * t) * y, e[6] = f * y, e[7] = (n * c - l * t) * y, e[8] = (a * t - n * r) * y, this;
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
      return zi("Matrix3: .scale() is deprecated. Use .makeScale() instead."), this.premultiply(xl.makeScale(e, t)), this;
    }
    rotate(e) {
      return zi("Matrix3: .rotate() is deprecated. Use .makeRotation() instead."), this.premultiply(xl.makeRotation(-e)), this;
    }
    translate(e, t) {
      return zi("Matrix3: .translate() is deprecated. Use .makeTranslation() instead."), this.premultiply(xl.makeTranslation(e, t)), this;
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
  }, xl = new Be(), mh = new Be().set(0.4123908, 0.3575843, 0.1804808, 0.212639, 0.7151687, 0.0721923, 0.0193308, 0.1191948, 0.9505322), gh = new Be().set(3.2409699, -1.5373832, -0.4986108, -0.9692436, 1.8759675, 0.0415551, 0.0556301, -0.203977, 1.0569715);
  function zd() {
    let i = { enabled: true, workingColorSpace: Qs, spaces: {}, convert: function(s, r, a) {
      return this.enabled === false || r === a || !r || !a || (this.spaces[r].transfer === tt && (s.r = si(s.r), s.g = si(s.g), s.b = si(s.b)), this.spaces[r].primaries !== this.spaces[a].primaries && (s.applyMatrix3(this.spaces[r].toXYZ), s.applyMatrix3(this.spaces[a].fromXYZ)), this.spaces[a].transfer === tt && (s.r = gs(s.r), s.g = gs(s.g), s.b = gs(s.b))), s;
    }, workingToColorSpace: function(s, r) {
      return this.convert(s, this.workingColorSpace, r);
    }, colorSpaceToWorking: function(s, r) {
      return this.convert(s, r, this.workingColorSpace);
    }, getPrimaries: function(s) {
      return this.spaces[s].primaries;
    }, getTransfer: function(s) {
      return s === ai ? er : this.spaces[s].transfer;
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
      return zi("ColorManagement: .fromWorkingColorSpace() has been renamed to .workingToColorSpace()."), i.workingToColorSpace(s, r);
    }, toWorkingColorSpace: function(s, r) {
      return zi("ColorManagement: .toWorkingColorSpace() has been renamed to .colorSpaceToWorking()."), i.colorSpaceToWorking(s, r);
    } }, e = [0.64, 0.33, 0.3, 0.6, 0.15, 0.06], t = [0.2126, 0.7152, 0.0722], n = [0.3127, 0.329];
    return i.define({ [Qs]: { primaries: e, whitePoint: n, transfer: er, toXYZ: mh, fromXYZ: gh, luminanceCoefficients: t, workingColorSpaceConfig: { unpackColorSpace: Jt }, outputColorSpaceConfig: { drawingBufferColorSpace: Jt } }, [Jt]: { primaries: e, whitePoint: n, transfer: tt, toXYZ: mh, fromXYZ: gh, luminanceCoefficients: t, outputColorSpaceConfig: { drawingBufferColorSpace: Jt } } }), i;
  }
  var qe = zd();
  function si(i) {
    return i < 0.04045 ? i * 0.0773993808 : Math.pow(i * 0.9478672986 + 0.0521327014, 2.4);
  }
  function gs(i) {
    return i < 31308e-7 ? i * 12.92 : 1.055 * Math.pow(i, 0.41666) - 0.055;
  }
  var is, Ia = class {
    static getDataURL(e, t = "image/png") {
      if (/^data:/i.test(e.src) || typeof HTMLCanvasElement > "u") return e.src;
      let n;
      if (e instanceof HTMLCanvasElement) n = e;
      else {
        is === void 0 && (is = tr("canvas")), is.width = e.width, is.height = e.height;
        let s = is.getContext("2d");
        e instanceof ImageData ? s.putImageData(e, 0, 0) : s.drawImage(e, 0, 0, e.width, e.height), n = is;
      }
      return n.toDataURL(t);
    }
    static sRGBToLinear(e) {
      if (typeof HTMLImageElement < "u" && e instanceof HTMLImageElement || typeof HTMLCanvasElement < "u" && e instanceof HTMLCanvasElement || typeof ImageBitmap < "u" && e instanceof ImageBitmap) {
        let t = tr("canvas");
        t.width = e.width, t.height = e.height;
        let n = t.getContext("2d");
        n.drawImage(e, 0, 0, e.width, e.height);
        let s = n.getImageData(0, 0, e.width, e.height), r = s.data;
        for (let a = 0; a < r.length; a++) r[a] = si(r[a] / 255) * 255;
        return n.putImageData(s, 0, 0), t;
      } else if (e.data) {
        let t = e.data.slice(0);
        for (let n = 0; n < t.length; n++) t instanceof Uint8Array || t instanceof Uint8ClampedArray ? t[n] = Math.floor(si(t[n] / 255) * 255) : t[n] = si(t[n]);
        return { data: t, width: e.width, height: e.height };
      } else return Fe("ImageUtils.sRGBToLinear(): Unsupported image type. No color space conversion applied."), e;
    }
  }, Vd = 0, bs = class {
    constructor(e = null) {
      this.isTextureSource = true, Object.defineProperty(this, "id", { value: Vd++ }), this.uuid = Tr(), this.data = e, this.dataReady = true, this.version = 0;
    }
    getSize(e) {
      let t = this.data;
      return typeof HTMLVideoElement < "u" && t instanceof HTMLVideoElement ? e.set(t.videoWidth, t.videoHeight, 0) : typeof VideoFrame < "u" && t instanceof VideoFrame ? e.set(t.displayWidth, t.displayHeight, 0) : t !== null ? e.set(t.width, t.height, t.depth || 0) : e.set(0, 0, 0), e;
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
    return typeof HTMLImageElement < "u" && i instanceof HTMLImageElement || typeof HTMLCanvasElement < "u" && i instanceof HTMLCanvasElement || typeof ImageBitmap < "u" && i instanceof ImageBitmap ? Ia.getDataURL(i) : i.data ? { data: Array.from(i.data), width: i.width, height: i.height, type: i.data.constructor.name } : (Fe("Texture: Unable to serialize Texture."), {});
  }
  var Gd = 0, vl = new $(), jt = class i extends Wn {
    constructor(e = i.DEFAULT_IMAGE, t = i.DEFAULT_MAPPING, n = Gn, s = Gn, r = zt, a = Ei, o = xn, c = an, l = i.DEFAULT_ANISOTROPY, h = ai) {
      super(), this.isTexture = true, Object.defineProperty(this, "id", { value: Gd++ }), this.uuid = Tr(), this.name = "", this.source = new bs(e), this.mipmaps = [], this.mapping = t, this.channel = 0, this.wrapS = n, this.wrapT = s, this.magFilter = r, this.minFilter = a, this.anisotropy = l, this.format = o, this.internalFormat = null, this.type = c, this.offset = new Ze(0, 0), this.repeat = new Ze(
      1, 1), this.center = new Ze(0, 0), this.rotation = 0, this.matrixAutoUpdate = true, this.matrix = new Be(), this.generateMipmaps = true, this.premultiplyAlpha = false, this.flipY = true, this.unpackAlignment = 4, this.colorSpace = h, this.userData = {}, this.updateRanges = [], this.version = 0, this.onUpdate = null, this.renderTarget = null, this.isRenderTargetTexture = false, this.isArrayTexture =
      !!(e && e.depth && e.depth > 1), this.pmremVersion = 0, this.normalized = false;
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
    set image(e) {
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
      return this.name = e.name, this.source = e.source, this.mipmaps = e.mipmaps.slice(0), this.mapping = e.mapping, this.channel = e.channel, this.wrapS = e.wrapS, this.wrapT = e.wrapT, this.magFilter = e.magFilter, this.minFilter = e.minFilter, this.anisotropy = e.anisotropy, this.format = e.format, this.internalFormat = e.internalFormat, this.type = e.type, this.normalized = e.normalized, this.
      offset.copy(e.offset), this.repeat.copy(e.repeat), this.center.copy(e.center), this.rotation = e.rotation, this.matrixAutoUpdate = e.matrixAutoUpdate, this.matrix.copy(e.matrix), this.generateMipmaps = e.generateMipmaps, this.premultiplyAlpha = e.premultiplyAlpha, this.flipY = e.flipY, this.unpackAlignment = e.unpackAlignment, this.colorSpace = e.colorSpace, this.renderTarget = e.renderTarget,
      this.isRenderTargetTexture = e.isRenderTargetTexture, this.isArrayTexture = e.isArrayTexture, this.userData = JSON.parse(JSON.stringify(e.userData)), this.needsUpdate = true, this;
    }
    setValues(e) {
      for (let t in e) {
        let n = e[t];
        if (n === void 0) {
          Fe(`Texture.setValues(): parameter '${t}' has value of undefined.`);
          continue;
        }
        let s = this[t];
        if (s === void 0) {
          Fe(`Texture.setValues(): property '${t}' does not exist.`);
          continue;
        }
        s && n && s.isVector2 && n.isVector2 || s && n && s.isVector3 && n.isVector3 || s && n && s.isMatrix3 && n.isMatrix3 ? s.copy(n) : this[t] = n;
      }
    }
    toJSON(e) {
      let t = e === void 0 || typeof e == "string";
      if (!t && e.textures[this.uuid] !== void 0) return e.textures[this.uuid];
      let n = { metadata: { version: 4.7, type: "Texture", generator: "Texture.toJSON" }, uuid: this.uuid, name: this.name, image: this.source.toJSON(e).uuid, mapping: this.mapping, channel: this.channel, repeat: [this.repeat.x, this.repeat.y], offset: [this.offset.x, this.offset.y], center: [this.center.x, this.center.y], rotation: this.rotation, wrap: [this.wrapS, this.wrapT], format: this.format,
      internalFormat: this.internalFormat, type: this.type, normalized: this.normalized, colorSpace: this.colorSpace, minFilter: this.minFilter, magFilter: this.magFilter, anisotropy: this.anisotropy, flipY: this.flipY, generateMipmaps: this.generateMipmaps, premultiplyAlpha: this.premultiplyAlpha, unpackAlignment: this.unpackAlignment };
      return Object.keys(this.userData).length > 0 && (n.userData = this.userData), t || (e.textures[this.uuid] = n), n;
    }
    dispose() {
      this.dispatchEvent({ type: "dispose" });
    }
    transformUv(e) {
      if (this.mapping !== sc) return e;
      if (e.applyMatrix3(this.matrix), e.x < 0 || e.x > 1) switch (this.wrapS) {
        case _s:
          e.x = e.x - Math.floor(e.x);
          break;
        case Gn:
          e.x = e.x < 0 ? 0 : 1;
          break;
        case Ca:
          Math.abs(Math.floor(e.x) % 2) === 1 ? e.x = Math.ceil(e.x) - e.x : e.x = e.x - Math.floor(e.x);
          break;
      }
      if (e.y < 0 || e.y > 1) switch (this.wrapT) {
        case _s:
          e.y = e.y - Math.floor(e.y);
          break;
        case Gn:
          e.y = e.y < 0 ? 0 : 1;
          break;
        case Ca:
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
  jt.DEFAULT_IMAGE = null;
  jt.DEFAULT_MAPPING = sc;
  jt.DEFAULT_ANISOTROPY = 1;
  var yt = class i {
    static {
      i.prototype.isVector4 = true;
    }
    constructor(e = 0, t = 0, n = 0, s = 1) {
      this.x = e, this.y = t, this.z = n, this.w = s;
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
          throw new Error("THREE.Vector4: index is out of range: " + e);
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
          throw new Error("THREE.Vector4: index is out of range: " + e);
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
      let t, n, s, r, c = e.elements, l = c[0], h = c[4], d = c[8], u = c[1], f = c[5], g = c[9], y = c[2], m = c[6], p = c[10];
      if (Math.abs(h - u) < 0.01 && Math.abs(d - y) < 0.01 && Math.abs(g - m) < 0.01) {
        if (Math.abs(h + u) < 0.1 && Math.abs(d + y) < 0.1 && Math.abs(g + m) < 0.1 && Math.abs(l + f + p - 3) < 0.1) return this.set(1, 0, 0, 0), this;
        t = Math.PI;
        let P = (l + 1) / 2, v = (f + 1) / 2, S = (p + 1) / 2, w = (h + u) / 4, I = (d + y) / 4, _ = (g + m) / 4;
        return P > v && P > S ? P < 0.01 ? (n = 0, s = 0.707106781, r = 0.707106781) : (n = Math.sqrt(P), s = w / n, r = I / n) : v > S ? v < 0.01 ? (n = 0.707106781, s = 0, r = 0.707106781) : (s = Math.sqrt(v), n = w / s, r = _ / s) : S < 0.01 ? (n = 0.707106781, s = 0.707106781, r = 0) : (r = Math.sqrt(S), n = I / r, s = _ / r), this.set(n, s, r, t), this;
      }
      let E = Math.sqrt((m - g) * (m - g) + (d - y) * (d - y) + (u - h) * (u - h));
      return Math.abs(E) < 1e-3 && (E = 1), this.x = (m - g) / E, this.y = (d - y) / E, this.z = (u - h) / E, this.w = Math.acos((l + f + p - 1) / 2), this;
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
      return this.x = $e(this.x, e.x, t.x), this.y = $e(this.y, e.y, t.y), this.z = $e(this.z, e.z, t.z), this.w = $e(this.w, e.w, t.w), this;
    }
    clampScalar(e, t) {
      return this.x = $e(this.x, e, t), this.y = $e(this.y, e, t), this.z = $e(this.z, e, t), this.w = $e(this.w, e, t), this;
    }
    clampLength(e, t) {
      let n = this.length();
      return this.divideScalar(n || 1).multiplyScalar($e(n, e, t));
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
  }, La = class extends Wn {
    constructor(e = 1, t = 1, n = {}) {
      super(), n = Object.assign({ generateMipmaps: false, internalFormat: null, minFilter: zt, depthBuffer: true, stencilBuffer: false, resolveColorBuffer: true, resolveDepthBuffer: true, resolveStencilBuffer: true, storeMultisampledColorBuffer: true, storeMultisampledDepthBuffer: true, storeMultisampledStencilBuffer: true, depthTexture: null, samples: 0, count: 1, depth: 1, multiview: false, useArrayDepthTexture: false },
      n), this.isRenderTarget = true, this.width = e, this.height = t, this.depth = n.depth, this.scissor = new yt(0, 0, e, t), this.scissorTest = false, this.viewport = new yt(0, 0, e, t), this.textures = [];
      let s = { width: e, height: t, depth: n.depth }, r = new jt(s), a = n.count;
      for (let o = 0; o < a; o++) this.textures[o] = r.clone(), this.textures[o].isRenderTargetTexture = true, this.textures[o].renderTarget = this;
      this._setTextureOptions(n), this.depthBuffer = n.depthBuffer, this.stencilBuffer = n.stencilBuffer, this.resolveColorBuffer = n.resolveColorBuffer, this.resolveDepthBuffer = n.resolveDepthBuffer, this.resolveStencilBuffer = n.resolveStencilBuffer, this.storeMultisampledColorBuffer = n.storeMultisampledColorBuffer, this.storeMultisampledDepthBuffer = n.storeMultisampledDepthBuffer, this.storeMultisampledStencilBuffer =
      n.storeMultisampledStencilBuffer, this._depthTexture = null, this.depthTexture = n.depthTexture, this.samples = n.samples, this.multiview = n.multiview, this.useArrayDepthTexture = n.useArrayDepthTexture;
    }
    _setTextureOptions(e = {}) {
      let t = { minFilter: zt, generateMipmaps: false, flipY: false, internalFormat: null };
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
      this._depthTexture !== null && this._depthTexture.renderTarget === this && (this._depthTexture.renderTarget = null), e !== null && e.renderTarget === null && (e.renderTarget = this), this._depthTexture = e;
    }
    get depthTexture() {
      return this._depthTexture;
    }
    setSize(e, t, n = 1) {
      if (this.width !== e || this.height !== t || this.depth !== n) {
        this.width = e, this.height = t, this.depth = n;
        for (let s = 0, r = this.textures.length; s < r; s++) this.textures[s].image.width = e, this.textures[s].image.height = t, this.textures[s].image.depth = n, this.textures[s].isData3DTexture !== true && (this.textures[s].isArrayTexture = this.textures[s].image.depth > 1);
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
        this.textures[t].source = new bs(s);
      }
      if (this.depthBuffer = e.depthBuffer, this.stencilBuffer = e.stencilBuffer, this.resolveColorBuffer = e.resolveColorBuffer, this.resolveDepthBuffer = e.resolveDepthBuffer, this.resolveStencilBuffer = e.resolveStencilBuffer, this.storeMultisampledColorBuffer = e.storeMultisampledColorBuffer, this.storeMultisampledDepthBuffer = e.storeMultisampledDepthBuffer, this.storeMultisampledStencilBuffer =
      e.storeMultisampledStencilBuffer, e.depthTexture !== null) if (e.depthTexture.renderTarget === e) {
        let t = e.depthTexture.clone();
        t.renderTarget = null, this.depthTexture = t;
      } else this.depthTexture = e.depthTexture;
      return this.samples = e.samples, this.multiview = e.multiview, this.useArrayDepthTexture = e.useArrayDepthTexture, this;
    }
    dispose() {
      this.dispatchEvent({ type: "dispose" });
    }
  }, rn = class extends La {
    constructor(e = 1, t = 1, n = {}) {
      super(e, t, n), this.isWebGLRenderTarget = true;
    }
  }, nr = class extends jt {
    constructor(e = null, t = 1, n = 1, s = 1) {
      super(null), this.isDataArrayTexture = true, this.image = { data: e, width: t, height: n, depth: s }, this.magFilter = Bt, this.minFilter = Bt, this.wrapR = Gn, this.generateMipmaps = false, this.flipY = false, this.unpackAlignment = 1, this.layerUpdates = /* @__PURE__ */ new Set();
    }
    copy(e) {
      return super.copy(e), this.wrapR = e.wrapR, this;
    }
    addLayerUpdate(e) {
      this.layerUpdates.add(e);
    }
    clearLayerUpdates() {
      this.layerUpdates.clear();
    }
  };
  var Da = class extends jt {
    constructor(e = null, t = 1, n = 1, s = 1) {
      super(null), this.isData3DTexture = true, this.image = { data: e, width: t, height: n, depth: s }, this.magFilter = Bt, this.minFilter = Bt, this.wrapR = Gn, this.generateMipmaps = false, this.flipY = false, this.unpackAlignment = 1;
    }
    copy(e) {
      return super.copy(e), this.wrapR = e.wrapR, this;
    }
  };
  var vt = class i {
    static {
      i.prototype.isMatrix4 = true;
    }
    constructor(e, t, n, s, r, a, o, c, l, h, d, u, f, g, y, m) {
      this.elements = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], e !== void 0 && this.set(e, t, n, s, r, a, o, c, l, h, d, u, f, g, y, m);
    }
    set(e, t, n, s, r, a, o, c, l, h, d, u, f, g, y, m) {
      let p = this.elements;
      return p[0] = e, p[4] = t, p[8] = n, p[12] = s, p[1] = r, p[5] = a, p[9] = o, p[13] = c, p[2] = l, p[6] = h, p[10] = d, p[14] = u, p[3] = f, p[7] = g, p[11] = y, p[15] = m, this;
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
      return this.determinantAffine() === 0 ? (e.set(1, 0, 0), t.set(0, 1, 0), n.set(0, 0, 1), this) : (e.setFromMatrixColumn(this, 0), t.setFromMatrixColumn(this, 1), n.setFromMatrixColumn(this, 2), this);
    }
    makeBasis(e, t, n) {
      return this.set(e.x, t.x, n.x, 0, e.y, t.y, n.y, 0, e.z, t.z, n.z, 0, 0, 0, 0, 1), this;
    }
    extractRotation(e) {
      if (e.determinantAffine() === 0) return this.identity();
      let t = this.elements, n = e.elements, s = 1 / ss.setFromMatrixColumn(e, 0).length(), r = 1 / ss.setFromMatrixColumn(e, 1).length(), a = 1 / ss.setFromMatrixColumn(e, 2).length();
      return t[0] = n[0] * s, t[1] = n[1] * s, t[2] = n[2] * s, t[3] = 0, t[4] = n[4] * r, t[5] = n[5] * r, t[6] = n[6] * r, t[7] = 0, t[8] = n[8] * a, t[9] = n[9] * a, t[10] = n[10] * a, t[11] = 0, t[12] = 0, t[13] = 0, t[14] = 0, t[15] = 1, this;
    }
    makeRotationFromEuler(e) {
      let t = this.elements, n = e.x, s = e.y, r = e.z, a = Math.cos(n), o = Math.sin(n), c = Math.cos(s), l = Math.sin(s), h = Math.cos(r), d = Math.sin(r);
      if (e.order === "XYZ") {
        let u = a * h, f = a * d, g = o * h, y = o * d;
        t[0] = c * h, t[4] = -c * d, t[8] = l, t[1] = f + g * l, t[5] = u - y * l, t[9] = -o * c, t[2] = y - u * l, t[6] = g + f * l, t[10] = a * c;
      } else if (e.order === "YXZ") {
        let u = c * h, f = c * d, g = l * h, y = l * d;
        t[0] = u + y * o, t[4] = g * o - f, t[8] = a * l, t[1] = a * d, t[5] = a * h, t[9] = -o, t[2] = f * o - g, t[6] = y + u * o, t[10] = a * c;
      } else if (e.order === "ZXY") {
        let u = c * h, f = c * d, g = l * h, y = l * d;
        t[0] = u - y * o, t[4] = -a * d, t[8] = g + f * o, t[1] = f + g * o, t[5] = a * h, t[9] = y - u * o, t[2] = -a * l, t[6] = o, t[10] = a * c;
      } else if (e.order === "ZYX") {
        let u = a * h, f = a * d, g = o * h, y = o * d;
        t[0] = c * h, t[4] = g * l - f, t[8] = u * l + y, t[1] = c * d, t[5] = y * l + u, t[9] = f * l - g, t[2] = -l, t[6] = o * c, t[10] = a * c;
      } else if (e.order === "YZX") {
        let u = a * c, f = a * l, g = o * c, y = o * l;
        t[0] = c * h, t[4] = y - u * d, t[8] = g * d + f, t[1] = d, t[5] = a * h, t[9] = -o * h, t[2] = -l * h, t[6] = f * d + g, t[10] = u - y * d;
      } else if (e.order === "XZY") {
        let u = a * c, f = a * l, g = o * c, y = o * l;
        t[0] = c * h, t[4] = -d, t[8] = l * h, t[1] = u * d + y, t[5] = a * h, t[9] = f * d - g, t[2] = g * d - f, t[6] = o * h, t[10] = y * d + u;
      }
      return t[3] = 0, t[7] = 0, t[11] = 0, t[12] = 0, t[13] = 0, t[14] = 0, t[15] = 1, this;
    }
    makeRotationFromQuaternion(e) {
      return this.compose(Hd, e, Wd);
    }
    lookAt(e, t, n) {
      let s = this.elements;
      return hn.subVectors(e, t), hn.lengthSq() === 0 && (hn.z = 1), hn.normalize(), ui.crossVectors(n, hn), ui.lengthSq() === 0 && (Math.abs(n.z) === 1 ? hn.x += 1e-4 : hn.z += 1e-4, hn.normalize(), ui.crossVectors(n, hn)), ui.normalize(), jr.crossVectors(hn, ui), s[0] = ui.x, s[4] = jr.x, s[8] = hn.x, s[1] = ui.y, s[5] = jr.y, s[9] = hn.y, s[2] = ui.z, s[6] = jr.z, s[10] = hn.z, this;
    }
    multiply(e) {
      return this.multiplyMatrices(this, e);
    }
    premultiply(e) {
      return this.multiplyMatrices(e, this);
    }
    multiplyMatrices(e, t) {
      let n = e.elements, s = t.elements, r = this.elements, a = n[0], o = n[4], c = n[8], l = n[12], h = n[1], d = n[5], u = n[9], f = n[13], g = n[2], y = n[6], m = n[10], p = n[14], E = n[3], P = n[7], v = n[11], S = n[15], w = s[0], I = s[4], _ = s[8], C = s[12], N = s[1], G = s[5], W = s[9], Y = s[13], U = s[2], D = s[6], F = s[10], H = s[14], ie = s[3], Z = s[7], ae = s[11], le = s[15];
      return r[0] = a * w + o * N + c * U + l * ie, r[4] = a * I + o * G + c * D + l * Z, r[8] = a * _ + o * W + c * F + l * ae, r[12] = a * C + o * Y + c * H + l * le, r[1] = h * w + d * N + u * U + f * ie, r[5] = h * I + d * G + u * D + f * Z, r[9] = h * _ + d * W + u * F + f * ae, r[13] = h * C + d * Y + u * H + f * le, r[2] = g * w + y * N + m * U + p * ie, r[6] = g * I + y * G + m * D + p * Z,
      r[10] = g * _ + y * W + m * F + p * ae, r[14] = g * C + y * Y + m * H + p * le, r[3] = E * w + P * N + v * U + S * ie, r[7] = E * I + P * G + v * D + S * Z, r[11] = E * _ + P * W + v * F + S * ae, r[15] = E * C + P * Y + v * H + S * le, this;
    }
    multiplyScalar(e) {
      let t = this.elements;
      return t[0] *= e, t[4] *= e, t[8] *= e, t[12] *= e, t[1] *= e, t[5] *= e, t[9] *= e, t[13] *= e, t[2] *= e, t[6] *= e, t[10] *= e, t[14] *= e, t[3] *= e, t[7] *= e, t[11] *= e, t[15] *= e, this;
    }
    determinant() {
      let e = this.elements, t = e[0], n = e[4], s = e[8], r = e[12], a = e[1], o = e[5], c = e[9], l = e[13], h = e[2], d = e[6], u = e[10], f = e[14], g = e[3], y = e[7], m = e[11], p = e[15], E = c * f - l * u, P = o * f - l * d, v = o * u - c * d, S = a * f - l * h, w = a * u - c * h, I = a * d - o * h;
      return t * (y * E - m * P + p * v) - n * (g * E - m * S + p * w) + s * (g * P - y * S + p * I) - r * (g * v - y * w + m * I);
    }
    determinantAffine() {
      let e = this.elements, t = e[0], n = e[4], s = e[8], r = e[1], a = e[5], o = e[9], c = e[2], l = e[6], h = e[10];
      return t * (a * h - o * l) - n * (r * h - o * c) + s * (r * l - a * c);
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
      let e = this.elements, t = e[0], n = e[1], s = e[2], r = e[3], a = e[4], o = e[5], c = e[6], l = e[7], h = e[8], d = e[9], u = e[10], f = e[11], g = e[12], y = e[13], m = e[14], p = e[15], E = t * o - n * a, P = t * c - s * a, v = t * l - r * a, S = n * c - s * o, w = n * l - r * o, I = s * l - r * c, _ = h * y - d * g, C = h * m - u * g, N = h * p - f * g, G = d * m - u * y, W = d * p - f *
      y, Y = u * p - f * m, U = E * Y - P * W + v * G + S * N - w * C + I * _;
      if (U === 0) return this.set(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      let D = 1 / U;
      return e[0] = (o * Y - c * W + l * G) * D, e[1] = (s * W - n * Y - r * G) * D, e[2] = (y * I - m * w + p * S) * D, e[3] = (u * w - d * I - f * S) * D, e[4] = (c * N - a * Y - l * C) * D, e[5] = (t * Y - s * N + r * C) * D, e[6] = (m * v - g * I - p * P) * D, e[7] = (h * I - u * v + f * P) * D, e[8] = (a * W - o * N + l * _) * D, e[9] = (n * N - t * W - r * _) * D, e[10] = (g * w - y * v + p *
      E) * D, e[11] = (d * v - h * w - f * E) * D, e[12] = (o * C - a * G - c * _) * D, e[13] = (t * G - n * C + s * _) * D, e[14] = (y * P - g * S - m * E) * D, e[15] = (h * S - d * P + u * E) * D, this;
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
      let s = this.elements, r = t._x, a = t._y, o = t._z, c = t._w, l = r + r, h = a + a, d = o + o, u = r * l, f = r * h, g = r * d, y = a * h, m = a * d, p = o * d, E = c * l, P = c * h, v = c * d, S = n.x, w = n.y, I = n.z;
      return s[0] = (1 - (y + p)) * S, s[1] = (f + v) * S, s[2] = (g - P) * S, s[3] = 0, s[4] = (f - v) * w, s[5] = (1 - (u + p)) * w, s[6] = (m + E) * w, s[7] = 0, s[8] = (g + P) * I, s[9] = (m - E) * I, s[10] = (1 - (u + y)) * I, s[11] = 0, s[12] = e.x, s[13] = e.y, s[14] = e.z, s[15] = 1, this;
    }
    decompose(e, t, n) {
      let s = this.elements;
      e.x = s[12], e.y = s[13], e.z = s[14];
      let r = this.determinantAffine();
      if (r === 0) return n.set(1, 1, 1), t.identity(), this;
      let a = ss.set(s[0], s[1], s[2]).length(), o = ss.set(s[4], s[5], s[6]).length(), c = ss.set(s[8], s[9], s[10]).length();
      r < 0 && (a = -a), An.copy(this);
      let l = 1 / a, h = 1 / o, d = 1 / c;
      return An.elements[0] *= l, An.elements[1] *= l, An.elements[2] *= l, An.elements[4] *= h, An.elements[5] *= h, An.elements[6] *= h, An.elements[8] *= d, An.elements[9] *= d, An.elements[10] *= d, t.setFromRotationMatrix(An), n.x = a, n.y = o, n.z = c, this;
    }
    makePerspective(e, t, n, s, r, a, o = In, c = false) {
      let l = this.elements, h = 2 * r / (t - e), d = 2 * r / (n - s), u = (t + e) / (t - e), f = (n + s) / (n - s), g, y;
      if (c) g = r / (a - r), y = a * r / (a - r);
      else if (o === In) g = -(a + r) / (a - r), y = -2 * a * r / (a - r);
      else if (o === vs) g = -a / (a - r), y = -a * r / (a - r);
      else throw new Error("THREE.Matrix4.makePerspective(): Invalid coordinate system: " + o);
      return l[0] = h, l[4] = 0, l[8] = u, l[12] = 0, l[1] = 0, l[5] = d, l[9] = f, l[13] = 0, l[2] = 0, l[6] = 0, l[10] = g, l[14] = y, l[3] = 0, l[7] = 0, l[11] = -1, l[15] = 0, this;
    }
    makeOrthographic(e, t, n, s, r, a, o = In, c = false) {
      let l = this.elements, h = 2 / (t - e), d = 2 / (n - s), u = -(t + e) / (t - e), f = -(n + s) / (n - s), g, y;
      if (c) g = 1 / (a - r), y = a / (a - r);
      else if (o === In) g = -2 / (a - r), y = -(a + r) / (a - r);
      else if (o === vs) g = -1 / (a - r), y = -r / (a - r);
      else throw new Error("THREE.Matrix4.makeOrthographic(): Invalid coordinate system: " + o);
      return l[0] = h, l[4] = 0, l[8] = 0, l[12] = u, l[1] = 0, l[5] = d, l[9] = 0, l[13] = f, l[2] = 0, l[6] = 0, l[10] = g, l[14] = y, l[3] = 0, l[7] = 0, l[11] = 0, l[15] = 1, this;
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
  }, ss = new $(), An = new vt(), Hd = new $(0, 0, 0), Wd = new $(1, 1, 1), ui = new $(), jr = new $(), hn = new $(), xh = new vt(), _h = new Kt(), xi = class i {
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
      let s = e.elements, r = s[0], a = s[4], o = s[8], c = s[1], l = s[5], h = s[9], d = s[2], u = s[6], f = s[10];
      switch (t) {
        case "XYZ":
          this._y = Math.asin($e(o, -1, 1)), Math.abs(o) < 0.9999999 ? (this._x = Math.atan2(-h, f), this._z = Math.atan2(-a, r)) : (this._x = Math.atan2(u, l), this._z = 0);
          break;
        case "YXZ":
          this._x = Math.asin(-$e(h, -1, 1)), Math.abs(h) < 0.9999999 ? (this._y = Math.atan2(o, f), this._z = Math.atan2(c, l)) : (this._y = Math.atan2(-d, r), this._z = 0);
          break;
        case "ZXY":
          this._x = Math.asin($e(u, -1, 1)), Math.abs(u) < 0.9999999 ? (this._y = Math.atan2(-d, f), this._z = Math.atan2(-a, l)) : (this._y = 0, this._z = Math.atan2(c, r));
          break;
        case "ZYX":
          this._y = Math.asin(-$e(d, -1, 1)), Math.abs(d) < 0.9999999 ? (this._x = Math.atan2(u, f), this._z = Math.atan2(c, r)) : (this._x = 0, this._z = Math.atan2(-a, l));
          break;
        case "YZX":
          this._z = Math.asin($e(c, -1, 1)), Math.abs(c) < 0.9999999 ? (this._x = Math.atan2(-h, l), this._y = Math.atan2(-d, r)) : (this._x = 0, this._y = Math.atan2(o, f));
          break;
        case "XZY":
          this._z = Math.asin(-$e(a, -1, 1)), Math.abs(a) < 0.9999999 ? (this._x = Math.atan2(u, l), this._y = Math.atan2(o, r)) : (this._x = Math.atan2(-h, f), this._y = 0);
          break;
        default:
          Fe("Euler: .setFromRotationMatrix() encountered an unknown order: " + t);
      }
      return this._order = t, n === true && this._onChangeCallback(), this;
    }
    setFromQuaternion(e, t, n) {
      return xh.makeRotationFromQuaternion(e), this.setFromRotationMatrix(xh, t, n);
    }
    setFromVector3(e, t = this._order) {
      return this.set(e.x, e.y, e.z, t);
    }
    reorder(e) {
      return _h.setFromEuler(this), this.setFromQuaternion(_h, e);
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
  xi.DEFAULT_ORDER = "XYZ";
  var ir = class {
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
  }, Xd = 0, vh = new $(), rs = new Kt(), Qn = new vt(), Qr = new $(), $s = new $(), qd = new $(), Yd = new Kt(), yh = new $(1, 0, 0), bh = new $(0, 1, 0), Mh = new $(0, 0, 1), Sh = { type: "added" }, $d = { type: "removed" }, as = { type: "childadded", child: null }, yl = { type: "childremoved", child: null }, Vt = class i extends Wn {
    constructor() {
      super(), this.isObject3D = true, Object.defineProperty(this, "id", { value: Xd++ }), this.uuid = Tr(), this.name = "", this.type = "Object3D", this.parent = null, this.children = [], this.up = i.DEFAULT_UP.clone();
      let e = new $(), t = new xi(), n = new Kt(), s = new $(1, 1, 1);
      function r() {
        n.setFromEuler(t, false);
      }
      function a() {
        t.setFromQuaternion(n, void 0, false);
      }
      t._onChange(r), n._onChange(a), Object.defineProperties(this, { position: { configurable: true, enumerable: true, value: e }, rotation: { configurable: true, enumerable: true, value: t }, quaternion: { configurable: true, enumerable: true, value: n }, scale: { configurable: true, enumerable: true, value: s }, modelViewMatrix: { value: new vt() }, normalMatrix: { value: new Be() } }), this.matrix =
      new vt(), this.matrixWorld = new vt(), this.matrixAutoUpdate = i.DEFAULT_MATRIX_AUTO_UPDATE, this.matrixWorldAutoUpdate = i.DEFAULT_MATRIX_WORLD_AUTO_UPDATE, this.matrixWorldNeedsUpdate = false, this.layers = new ir(), this.visible = true, this.castShadow = false, this.receiveShadow = false, this.frustumCulled = true, this.renderOrder = 0, this.animations = [], this.customDepthMaterial = void 0,
      this.customDistanceMaterial = void 0, this.static = false, this.userData = {}, this.pivot = null;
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
      return rs.setFromAxisAngle(e, t), this.quaternion.multiply(rs), this;
    }
    rotateOnWorldAxis(e, t) {
      return rs.setFromAxisAngle(e, t), this.quaternion.premultiply(rs), this;
    }
    rotateX(e) {
      return this.rotateOnAxis(yh, e);
    }
    rotateY(e) {
      return this.rotateOnAxis(bh, e);
    }
    rotateZ(e) {
      return this.rotateOnAxis(Mh, e);
    }
    translateOnAxis(e, t) {
      return vh.copy(e).applyQuaternion(this.quaternion), this.position.add(vh.multiplyScalar(t)), this;
    }
    translateX(e) {
      return this.translateOnAxis(yh, e);
    }
    translateY(e) {
      return this.translateOnAxis(bh, e);
    }
    translateZ(e) {
      return this.translateOnAxis(Mh, e);
    }
    localToWorld(e) {
      return this.updateWorldMatrix(true, false), e.applyMatrix4(this.matrixWorld);
    }
    worldToLocal(e) {
      return this.updateWorldMatrix(true, false), e.applyMatrix4(Qn.copy(this.matrixWorld).invert());
    }
    lookAt(e, t, n) {
      e.isVector3 ? Qr.copy(e) : Qr.set(e, t, n);
      let s = this.parent;
      this.updateWorldMatrix(true, false), $s.setFromMatrixPosition(this.matrixWorld), this.isCamera || this.isLight ? Qn.lookAt($s, Qr, this.up) : Qn.lookAt(Qr, $s, this.up), this.quaternion.setFromRotationMatrix(Qn), s && (Qn.extractRotation(s.matrixWorld), rs.setFromRotationMatrix(Qn), this.quaternion.premultiply(rs.invert()));
    }
    add(e) {
      if (arguments.length > 1) {
        for (let t = 0; t < arguments.length; t++) this.add(arguments[t]);
        return this;
      }
      return e === this ? (Oe("Object3D.add: object can't be added as a child of itself.", e), this) : (e && e.isObject3D ? (e.removeFromParent(), e.parent = this, this.children.push(e), e.dispatchEvent(Sh), as.child = e, this.dispatchEvent(as), as.child = null) : Oe("Object3D.add: object not an instance of THREE.Object3D.", e), this);
    }
    remove(e) {
      if (arguments.length > 1) {
        for (let n = 0; n < arguments.length; n++) this.remove(arguments[n]);
        return this;
      }
      let t = this.children.indexOf(e);
      return t !== -1 && (e.parent = null, this.children.splice(t, 1), e.dispatchEvent($d), yl.child = e, this.dispatchEvent(yl), yl.child = null), this;
    }
    removeFromParent() {
      let e = this.parent;
      return e !== null && e.remove(this), this;
    }
    clear() {
      return this.remove(...this.children);
    }
    attach(e) {
      return this.updateWorldMatrix(true, false), Qn.copy(this.matrixWorld).invert(), e.parent !== null && (e.parent.updateWorldMatrix(true, false), Qn.multiply(e.parent.matrixWorld)), e.applyMatrix4(Qn), e.removeFromParent(), e.parent = this, this.children.push(e), e.updateWorldMatrix(false, true), e.dispatchEvent(Sh), as.child = e, this.dispatchEvent(as), as.child = null, this;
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
      return this.updateWorldMatrix(true, false), this.matrixWorld.decompose($s, e, qd), e;
    }
    getWorldScale(e) {
      return this.updateWorldMatrix(true, false), this.matrixWorld.decompose($s, Yd, e), e;
    }
    getWorldDirection(e) {
      this.updateWorldMatrix(true, false);
      let t = this.matrixWorld.elements;
      return e.set(t[8], t[9], t[10]).normalize();
    }
    raycast() {
    }
    intersectsFrustum() {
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
      this.matrix.compose(this.position, this.quaternion, this.scale);
      let e = this.pivot;
      if (e !== null) {
        let t = e.x, n = e.y, s = e.z, r = this.matrix.elements;
        r[12] += t - r[0] * t - r[4] * n - r[8] * s, r[13] += n - r[1] * t - r[5] * n - r[9] * s, r[14] += s - r[2] * t - r[6] * n - r[10] * s;
      }
      this.matrixWorldNeedsUpdate = true;
    }
    updateMatrixWorld(e) {
      this.matrixAutoUpdate && this.updateMatrix(), (this.matrixWorldNeedsUpdate || e) && (this.matrixWorldAutoUpdate === true && (this.parent === null ? this.matrixWorld.copy(this.matrix) : this.matrixWorld.multiplyMatrices(this.parent.matrixWorld, this.matrix)), this.matrixWorldNeedsUpdate = false, e = true);
      let t = this.children;
      for (let n = 0, s = t.length; n < s; n++) t[n].updateMatrixWorld(e);
    }
    updateWorldMatrix(e, t, n = false) {
      let s = this.parent;
      if (e === true && s !== null && s.updateWorldMatrix(true, false), this.matrixAutoUpdate && this.updateMatrix(), (this.matrixWorldNeedsUpdate || n) && (this.matrixWorldAutoUpdate === true && (this.parent === null ? this.matrixWorld.copy(this.matrix) : this.matrixWorld.multiplyMatrices(this.parent.matrixWorld, this.matrix)), this.matrixWorldNeedsUpdate = false, n = true), t === true) {
        let r = this.children;
        for (let a = 0, o = r.length; a < o; a++) r[a].updateWorldMatrix(false, true, n);
      }
    }
    toJSON(e) {
      let t = e === void 0 || typeof e == "string", n = {};
      t && (e = { geometries: {}, materials: {}, textures: {}, images: {}, shapes: {}, skeletons: {}, animations: {}, nodes: {} }, n.metadata = { version: 4.7, type: "Object", generator: "Object3D.toJSON" });
      let s = {};
      s.uuid = this.uuid, s.type = this.type, s.name = this.name, s.castShadow = this.castShadow, s.receiveShadow = this.receiveShadow, s.visible = this.visible, s.frustumCulled = this.frustumCulled, s.renderOrder = this.renderOrder, s.static = this.static, s.matrixAutoUpdate = this.matrixAutoUpdate, Object.keys(this.userData).length > 0 && (s.userData = this.userData), s.layers = this.layers.mask,
      s.matrix = this.matrix.toArray(), s.up = this.up.toArray(), this.pivot !== null && (s.pivot = this.pivot.toArray()), this.morphTargetDictionary !== void 0 && (s.morphTargetDictionary = Object.assign({}, this.morphTargetDictionary)), this.morphTargetInfluences !== void 0 && (s.morphTargetInfluences = this.morphTargetInfluences.slice()), this.isInstancedMesh && (s.type = "InstancedMesh", s.count =
      this.count, s.instanceMatrix = this.instanceMatrix.toJSON(), this.instanceColor !== null && (s.instanceColor = this.instanceColor.toJSON())), this.isBatchedMesh && (s.type = "BatchedMesh", s.perObjectFrustumCulled = this.perObjectFrustumCulled, s.sortObjects = this.sortObjects, s.drawRanges = this._drawRanges, s.reservedRanges = this._reservedRanges, s.geometryInfo = this._geometryInfo.map((o) => ({
      ...o, boundingBox: o.boundingBox ? o.boundingBox.toJSON() : void 0, boundingSphere: o.boundingSphere ? o.boundingSphere.toJSON() : void 0 })), s.instanceInfo = this._instanceInfo.map((o) => ({ ...o })), s.availableInstanceIds = this._availableInstanceIds.slice(), s.availableGeometryIds = this._availableGeometryIds.slice(), s.nextIndexStart = this._nextIndexStart, s.nextVertexStart = this._nextVertexStart,
      s.geometryCount = this._geometryCount, s.maxInstanceCount = this._maxInstanceCount, s.maxVertexCount = this._maxVertexCount, s.maxIndexCount = this._maxIndexCount, s.geometryInitialized = this._geometryInitialized, s.matricesTexture = this._matricesTexture.toJSON(e), s.indirectTexture = this._indirectTexture.toJSON(e), this._colorsTexture !== null && (s.colorsTexture = this._colorsTexture.toJSON(
      e)), this.boundingSphere !== null && (s.boundingSphere = this.boundingSphere.toJSON()), this.boundingBox !== null && (s.boundingBox = this.boundingBox.toJSON()));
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
            let d = c[l];
            r(e.shapes, d);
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
        let o = a(e.geometries), c = a(e.materials), l = a(e.textures), h = a(e.images), d = a(e.shapes), u = a(e.skeletons), f = a(e.animations), g = a(e.nodes);
        o.length > 0 && (n.geometries = o), c.length > 0 && (n.materials = c), l.length > 0 && (n.textures = l), h.length > 0 && (n.images = h), d.length > 0 && (n.shapes = d), u.length > 0 && (n.skeletons = u), f.length > 0 && (n.animations = f), g.length > 0 && (n.nodes = g);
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
      if (this.name = e.name, this.up.copy(e.up), this.position.copy(e.position), this.rotation.order = e.rotation.order, this.quaternion.copy(e.quaternion), this.scale.copy(e.scale), this.pivot = e.pivot !== null ? e.pivot.clone() : null, this.matrix.copy(e.matrix), this.matrixWorld.copy(e.matrixWorld), this.matrixAutoUpdate = e.matrixAutoUpdate, this.matrixWorldAutoUpdate = e.matrixWorldAutoUpdate,
      this.matrixWorldNeedsUpdate = e.matrixWorldNeedsUpdate, this.layers.mask = e.layers.mask, this.visible = e.visible, this.castShadow = e.castShadow, this.receiveShadow = e.receiveShadow, this.frustumCulled = e.frustumCulled, this.renderOrder = e.renderOrder, this.static = e.static, this.animations = e.animations.slice(), this.userData = JSON.parse(JSON.stringify(e.userData)), t === true) for (let n = 0; n <
      e.children.length; n++) {
        let s = e.children[n];
        this.add(s.clone());
      }
      return this;
    }
    dispose() {
      this.dispatchEvent({ type: "dispose" });
    }
  };
  Vt.DEFAULT_UP = new $(0, 1, 0);
  Vt.DEFAULT_MATRIX_AUTO_UPDATE = true;
  Vt.DEFAULT_MATRIX_WORLD_AUTO_UPDATE = true;
  var Ot = class extends Vt {
    constructor() {
      super(), this.isGroup = true, this.type = "Group";
    }
  }, Zd = { type: "move" }, Ms = class {
    constructor() {
      this._targetRay = null, this._grip = null, this._hand = null;
    }
    getHandSpace() {
      return this._hand === null && (this._hand = new Ot(), this._hand.matrixAutoUpdate = false, this._hand.visible = false, this._hand.joints = {}, this._hand.inputState = { pinching: false }), this._hand;
    }
    getTargetRaySpace() {
      return this._targetRay === null && (this._targetRay = new Ot(), this._targetRay.matrixAutoUpdate = false, this._targetRay.visible = false, this._targetRay.hasLinearVelocity = false, this._targetRay.linearVelocity = new $(), this._targetRay.hasAngularVelocity = false, this._targetRay.angularVelocity = new $()), this._targetRay;
    }
    getGripSpace() {
      return this._grip === null && (this._grip = new Ot(), this._grip.matrixAutoUpdate = false, this._grip.visible = false, this._grip.hasLinearVelocity = false, this._grip.linearVelocity = new $(), this._grip.hasAngularVelocity = false, this._grip.angularVelocity = new $(), this._grip.eventsEnabled = false), this._grip;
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
          for (let y of e.hand.values()) {
            let m = t.getJointPose(y, n), p = this._getHandJoint(l, y);
            m !== null && (p.matrix.fromArray(m.transform.matrix), p.matrix.decompose(p.position, p.rotation, p.scale), p.matrixWorldNeedsUpdate = true, p.jointRadius = m.radius), p.visible = m !== null;
          }
          let h = l.joints["index-finger-tip"], d = l.joints["thumb-tip"], u = h.position.distanceTo(d.position), f = 0.02, g = 5e-3;
          l.inputState.pinching && u > f + g ? (l.inputState.pinching = false, this.dispatchEvent({ type: "pinchend", handedness: e.handedness, target: this })) : !l.inputState.pinching && u <= f - g && (l.inputState.pinching = true, this.dispatchEvent({ type: "pinchstart", handedness: e.handedness, target: this }));
        } else c !== null && e.gripSpace && (r = t.getPose(e.gripSpace, n), r !== null && (c.matrix.fromArray(r.transform.matrix), c.matrix.decompose(c.position, c.rotation, c.scale), c.matrixWorldNeedsUpdate = true, r.linearVelocity ? (c.hasLinearVelocity = true, c.linearVelocity.copy(r.linearVelocity)) : c.hasLinearVelocity = false, r.angularVelocity ? (c.hasAngularVelocity = true, c.angularVelocity.
        copy(r.angularVelocity)) : c.hasAngularVelocity = false, c.eventsEnabled && c.dispatchEvent({ type: "gripUpdated", data: e, target: this })));
        o !== null && (s = t.getPose(e.targetRaySpace, n), s === null && r !== null && (s = r), s !== null && (o.matrix.fromArray(s.transform.matrix), o.matrix.decompose(o.position, o.rotation, o.scale), o.matrixWorldNeedsUpdate = true, s.linearVelocity ? (o.hasLinearVelocity = true, o.linearVelocity.copy(s.linearVelocity)) : o.hasLinearVelocity = false, s.angularVelocity ? (o.hasAngularVelocity =
        true, o.angularVelocity.copy(s.angularVelocity)) : o.hasAngularVelocity = false, this.dispatchEvent(Zd)));
      }
      return o !== null && (o.visible = s !== null), c !== null && (c.visible = r !== null), l !== null && (l.visible = a !== null), this;
    }
    _getHandJoint(e, t) {
      if (e.joints[t.jointName] === void 0) {
        let n = new Ot();
        n.matrixAutoUpdate = false, n.visible = false, e.joints[t.jointName] = n, e.add(n);
      }
      return e.joints[t.jointName];
    }
  }, yu = { aliceblue: 15792383, antiquewhite: 16444375, aqua: 65535, aquamarine: 8388564, azure: 15794175, beige: 16119260, bisque: 16770244, black: 0, blanchedalmond: 16772045, blue: 255, blueviolet: 9055202, brown: 10824234, burlywood: 14596231, cadetblue: 6266528, chartreuse: 8388352, chocolate: 13789470, coral: 16744272, cornflowerblue: 6591981, cornsilk: 16775388, crimson: 14423100, cyan: 65535,
  darkblue: 139, darkcyan: 35723, darkgoldenrod: 12092939, darkgray: 11119017, darkgreen: 25600, darkgrey: 11119017, darkkhaki: 12433259, darkmagenta: 9109643, darkolivegreen: 5597999, darkorange: 16747520, darkorchid: 10040012, darkred: 9109504, darksalmon: 15308410, darkseagreen: 9419919, darkslateblue: 4734347, darkslategray: 3100495, darkslategrey: 3100495, darkturquoise: 52945, darkviolet: 9699539,
  deeppink: 16716947, deepskyblue: 49151, dimgray: 6908265, dimgrey: 6908265, dodgerblue: 2003199, firebrick: 11674146, floralwhite: 16775920, forestgreen: 2263842, fuchsia: 16711935, gainsboro: 14474460, ghostwhite: 16316671, gold: 16766720, goldenrod: 14329120, gray: 8421504, green: 32768, greenyellow: 11403055, grey: 8421504, honeydew: 15794160, hotpink: 16738740, indianred: 13458524, indigo: 4915330,
  ivory: 16777200, khaki: 15787660, lavender: 15132410, lavenderblush: 16773365, lawngreen: 8190976, lemonchiffon: 16775885, lightblue: 11393254, lightcoral: 15761536, lightcyan: 14745599, lightgoldenrodyellow: 16448210, lightgray: 13882323, lightgreen: 9498256, lightgrey: 13882323, lightpink: 16758465, lightsalmon: 16752762, lightseagreen: 2142890, lightskyblue: 8900346, lightslategray: 7833753, lightslategrey: 7833753,
  lightsteelblue: 11584734, lightyellow: 16777184, lime: 65280, limegreen: 3329330, linen: 16445670, magenta: 16711935, maroon: 8388608, mediumaquamarine: 6737322, mediumblue: 205, mediumorchid: 12211667, mediumpurple: 9662683, mediumseagreen: 3978097, mediumslateblue: 8087790, mediumspringgreen: 64154, mediumturquoise: 4772300, mediumvioletred: 13047173, midnightblue: 1644912, mintcream: 16121850,
  mistyrose: 16770273, moccasin: 16770229, navajowhite: 16768685, navy: 128, oldlace: 16643558, olive: 8421376, olivedrab: 7048739, orange: 16753920, orangered: 16729344, orchid: 14315734, palegoldenrod: 15657130, palegreen: 10025880, paleturquoise: 11529966, palevioletred: 14381203, papayawhip: 16773077, peachpuff: 16767673, peru: 13468991, pink: 16761035, plum: 14524637, powderblue: 11591910, purple: 8388736,
  rebeccapurple: 6697881, red: 16711680, rosybrown: 12357519, royalblue: 4286945, saddlebrown: 9127187, salmon: 16416882, sandybrown: 16032864, seagreen: 3050327, seashell: 16774638, sienna: 10506797, silver: 12632256, skyblue: 8900331, slateblue: 6970061, slategray: 7372944, slategrey: 7372944, snow: 16775930, springgreen: 65407, steelblue: 4620980, tan: 13808780, teal: 32896, thistle: 14204888, tomato: 16737095,
  turquoise: 4251856, violet: 15631086, wheat: 16113331, white: 16777215, whitesmoke: 16119285, yellow: 16776960, yellowgreen: 10145074 }, di = { h: 0, s: 0, l: 0 }, ea = { h: 0, s: 0, l: 0 };
  function bl(i, e, t) {
    return t < 0 && (t += 1), t > 1 && (t -= 1), t < 1 / 6 ? i + (e - i) * 6 * t : t < 1 / 2 ? e : t < 2 / 3 ? i + (e - i) * 6 * (2 / 3 - t) : i;
  }
  var Ve = class {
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
    setHex(e, t = Jt) {
      return e = Math.floor(e), this.r = (e >> 16 & 255) / 255, this.g = (e >> 8 & 255) / 255, this.b = (e & 255) / 255, qe.colorSpaceToWorking(this, t), this;
    }
    setRGB(e, t, n, s = qe.workingColorSpace) {
      return this.r = e, this.g = t, this.b = n, qe.colorSpaceToWorking(this, s), this;
    }
    setHSL(e, t, n, s = qe.workingColorSpace) {
      if (e = kd(e, 1), t = $e(t, 0, 1), n = $e(n, 0, 1), t === 0) this.r = this.g = this.b = n;
      else {
        let r = n <= 0.5 ? n * (1 + t) : n + t - n * t, a = 2 * n - r;
        this.r = bl(a, r, e + 1 / 3), this.g = bl(a, r, e), this.b = bl(a, r, e - 1 / 3);
      }
      return qe.colorSpaceToWorking(this, s), this;
    }
    setStyle(e, t = Jt) {
      function n(r) {
        r !== void 0 && parseFloat(r) < 1 && Fe("Color: Alpha component of " + e + " will be ignored.");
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
            Fe("Color: Unknown color model " + e);
        }
      } else if (s = /^\#([A-Fa-f\d]+)$/.exec(e)) {
        let r = s[1], a = r.length;
        if (a === 3) return this.setRGB(parseInt(r.charAt(0), 16) / 15, parseInt(r.charAt(1), 16) / 15, parseInt(r.charAt(2), 16) / 15, t);
        if (a === 6) return this.setHex(parseInt(r, 16), t);
        Fe("Color: Invalid hex color " + e);
      } else if (e && e.length > 0) return this.setColorName(e, t);
      return this;
    }
    setColorName(e, t = Jt) {
      let n = yu[e.toLowerCase()];
      return n !== void 0 ? this.setHex(n, t) : Fe("Color: Unknown color " + e), this;
    }
    clone() {
      return new this.constructor(this.r, this.g, this.b);
    }
    copy(e) {
      return this.r = e.r, this.g = e.g, this.b = e.b, this;
    }
    copySRGBToLinear(e) {
      return this.r = si(e.r), this.g = si(e.g), this.b = si(e.b), this;
    }
    copyLinearToSRGB(e) {
      return this.r = gs(e.r), this.g = gs(e.g), this.b = gs(e.b), this;
    }
    convertSRGBToLinear() {
      return this.copySRGBToLinear(this), this;
    }
    convertLinearToSRGB() {
      return this.copyLinearToSRGB(this), this;
    }
    getHex(e = Jt) {
      return qe.workingToColorSpace(qt.copy(this), e), Math.round($e(qt.r * 255, 0, 255)) * 65536 + Math.round($e(qt.g * 255, 0, 255)) * 256 + Math.round($e(qt.b * 255, 0, 255));
    }
    getHexString(e = Jt) {
      return ("000000" + this.getHex(e).toString(16)).slice(-6);
    }
    getHSL(e, t = qe.workingColorSpace) {
      qe.workingToColorSpace(qt.copy(this), t);
      let n = qt.r, s = qt.g, r = qt.b, a = Math.max(n, s, r), o = Math.min(n, s, r), c, l, h = (o + a) / 2;
      if (o === a) c = 0, l = 0;
      else {
        let d = a - o;
        switch (l = h <= 0.5 ? d / (a + o) : d / (2 - a - o), a) {
          case n:
            c = (s - r) / d + (s < r ? 6 : 0);
            break;
          case s:
            c = (r - n) / d + 2;
            break;
          case r:
            c = (n - s) / d + 4;
            break;
        }
        c /= 6;
      }
      return e.h = c, e.s = l, e.l = h, e;
    }
    getRGB(e, t = qe.workingColorSpace) {
      return qe.workingToColorSpace(qt.copy(this), t), e.r = qt.r, e.g = qt.g, e.b = qt.b, e;
    }
    getStyle(e = Jt) {
      qe.workingToColorSpace(qt.copy(this), e);
      let t = qt.r, n = qt.g, s = qt.b;
      return e !== Jt ? `color(${e} ${t.toFixed(3)} ${n.toFixed(3)} ${s.toFixed(3)})` : `rgb(${Math.round(t * 255)},${Math.round(n * 255)},${Math.round(s * 255)})`;
    }
    offsetHSL(e, t, n) {
      return this.getHSL(di), this.setHSL(di.h + e, di.s + t, di.l + n);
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
      this.getHSL(di), e.getHSL(ea);
      let n = ml(di.h, ea.h, t), s = ml(di.s, ea.s, t), r = ml(di.l, ea.l, t);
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
  }, qt = new Ve();
  Ve.NAMES = yu;
  var sr = class i {
    constructor(e, t = 25e-5) {
      this.isFogExp2 = true, this.name = "", this.color = new Ve(e), this.density = t;
    }
    clone() {
      return new i(this.color, this.density);
    }
    toJSON() {
      return { type: "FogExp2", name: this.name, color: this.color.getHex(), density: this.density };
    }
  };
  var rr = class extends Vt {
    constructor() {
      super(), this.isScene = true, this.type = "Scene", this.background = null, this.environment = null, this.fog = null, this.backgroundBlurriness = 0, this.backgroundIntensity = 1, this.backgroundRotation = new xi(), this.environmentIntensity = 1, this.environmentRotation = new xi(), this.overrideMaterial = null, typeof __THREE_DEVTOOLS__ < "u" && __THREE_DEVTOOLS__.dispatchEvent(new CustomEvent(
      "observe", { detail: this }));
    }
    copy(e, t) {
      return super.copy(e, t), e.background !== null && (this.background = e.background.clone()), e.environment !== null && (this.environment = e.environment.clone()), e.fog !== null && (this.fog = e.fog.clone()), this.backgroundBlurriness = e.backgroundBlurriness, this.backgroundIntensity = e.backgroundIntensity, this.backgroundRotation.copy(e.backgroundRotation), this.environmentIntensity = e.environmentIntensity,
      this.environmentRotation.copy(e.environmentRotation), e.overrideMaterial !== null && (this.overrideMaterial = e.overrideMaterial.clone()), this.matrixAutoUpdate = e.matrixAutoUpdate, this;
    }
    toJSON(e) {
      let t = super.toJSON(e);
      return this.fog !== null && (t.object.fog = this.fog.toJSON()), t.object.backgroundBlurriness = this.backgroundBlurriness, t.object.backgroundIntensity = this.backgroundIntensity, t.object.backgroundRotation = this.backgroundRotation.toArray(), t.object.environmentIntensity = this.environmentIntensity, t.object.environmentRotation = this.environmentRotation.toArray(), t;
    }
  }, Cn = new $(), ei = new $(), Ml = new $(), ti = new $(), os = new $(), ls = new $(), wh = new $(), Sl = new $(), wl = new $(), Tl = new $(), El = new yt(), Al = new yt(), Cl = new yt(), gi = class i {
    constructor(e = new $(), t = new $(), n = new $()) {
      this.a = e, this.b = t, this.c = n;
    }
    static getNormal(e, t, n, s) {
      s.subVectors(n, t), Cn.subVectors(e, t), s.cross(Cn);
      let r = s.lengthSq();
      return r > 0 ? s.multiplyScalar(1 / Math.sqrt(r)) : s.set(0, 0, 0);
    }
    static getBarycoord(e, t, n, s, r) {
      Cn.subVectors(s, t), ei.subVectors(n, t), Ml.subVectors(e, t);
      let a = Cn.dot(Cn), o = Cn.dot(ei), c = Cn.dot(Ml), l = ei.dot(ei), h = ei.dot(Ml), d = a * l - o * o;
      if (d === 0) return r.set(0, 0, 0), null;
      let u = 1 / d, f = (l * c - o * h) * u, g = (a * h - o * c) * u;
      return r.set(1 - f - g, g, f);
    }
    static containsPoint(e, t, n, s) {
      return this.getBarycoord(e, t, n, s, ti) === null ? false : ti.x >= 0 && ti.y >= 0 && ti.x + ti.y <= 1;
    }
    static getInterpolation(e, t, n, s, r, a, o, c) {
      return this.getBarycoord(e, t, n, s, ti) === null ? (c.x = 0, c.y = 0, "z" in c && (c.z = 0), "w" in c && (c.w = 0), null) : (c.setScalar(0), c.addScaledVector(r, ti.x), c.addScaledVector(a, ti.y), c.addScaledVector(o, ti.z), c);
    }
    static getInterpolatedAttribute(e, t, n, s, r, a) {
      return El.setScalar(0), Al.setScalar(0), Cl.setScalar(0), El.fromBufferAttribute(e, t), Al.fromBufferAttribute(e, n), Cl.fromBufferAttribute(e, s), a.setScalar(0), a.addScaledVector(El, r.x), a.addScaledVector(Al, r.y), a.addScaledVector(Cl, r.z), a;
    }
    static isFrontFacing(e, t, n, s) {
      return Cn.subVectors(n, t), ei.subVectors(e, t), Cn.cross(ei).dot(s) < 0;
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
      return Cn.subVectors(this.c, this.b), ei.subVectors(this.a, this.b), Cn.cross(ei).length() * 0.5;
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
      os.subVectors(s, n), ls.subVectors(r, n), Sl.subVectors(e, n);
      let c = os.dot(Sl), l = ls.dot(Sl);
      if (c <= 0 && l <= 0) return t.copy(n);
      wl.subVectors(e, s);
      let h = os.dot(wl), d = ls.dot(wl);
      if (h >= 0 && d <= h) return t.copy(s);
      let u = c * d - h * l;
      if (u <= 0 && c >= 0 && h <= 0) return a = c / (c - h), t.copy(n).addScaledVector(os, a);
      Tl.subVectors(e, r);
      let f = os.dot(Tl), g = ls.dot(Tl);
      if (g >= 0 && f <= g) return t.copy(r);
      let y = f * l - c * g;
      if (y <= 0 && l >= 0 && g <= 0) return o = l / (l - g), t.copy(n).addScaledVector(ls, o);
      let m = h * g - f * d;
      if (m <= 0 && d - h >= 0 && f - g >= 0) return wh.subVectors(r, s), o = (d - h) / (d - h + (f - g)), t.copy(s).addScaledVector(wh, o);
      let p = 1 / (m + y + u);
      return a = y * p, o = u * p, t.copy(n).addScaledVector(os, a).addScaledVector(ls, o);
    }
    equals(e) {
      return e.a.equals(this.a) && e.b.equals(this.b) && e.c.equals(this.c);
    }
  }, _i = class {
    constructor(e = new $(1 / 0, 1 / 0, 1 / 0), t = new $(-1 / 0, -1 / 0, -1 / 0)) {
      this.isBox3 = true, this.min = e, this.max = t;
    }
    set(e, t) {
      return this.min.copy(e), this.max.copy(t), this;
    }
    setFromArray(e) {
      this.makeEmpty();
      for (let t = 0, n = e.length; t < n; t += 3) this.expandByPoint(Rn.fromArray(e, t));
      return this;
    }
    setFromBufferAttribute(e) {
      this.makeEmpty();
      for (let t = 0, n = e.count; t < n; t++) this.expandByPoint(Rn.fromBufferAttribute(e, t));
      return this;
    }
    setFromPoints(e) {
      this.makeEmpty();
      for (let t = 0, n = e.length; t < n; t++) this.expandByPoint(e[t]);
      return this;
    }
    setFromCenterAndSize(e, t) {
      let n = Rn.copy(t).multiplyScalar(0.5);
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
        if (t === true && r !== void 0 && e.isInstancedMesh !== true) for (let a = 0, o = r.count; a < o; a++) e.isMesh === true ? e.getVertexPosition(a, Rn) : Rn.fromBufferAttribute(r, a), Rn.applyMatrix4(e.matrixWorld), this.expandByPoint(Rn);
        else e.boundingBox !== void 0 ? (e.boundingBox === null && e.computeBoundingBox(), ta.copy(e.boundingBox)) : (n.boundingBox === null && n.computeBoundingBox(), ta.copy(n.boundingBox)), ta.applyMatrix4(e.matrixWorld), this.union(ta);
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
      return this.clampPoint(e.center, Rn), Rn.distanceToSquared(e.center) <= e.radius * e.radius;
    }
    intersectsPlane(e) {
      let t, n;
      return e.normal.x > 0 ? (t = e.normal.x * this.min.x, n = e.normal.x * this.max.x) : (t = e.normal.x * this.max.x, n = e.normal.x * this.min.x), e.normal.y > 0 ? (t += e.normal.y * this.min.y, n += e.normal.y * this.max.y) : (t += e.normal.y * this.max.y, n += e.normal.y * this.min.y), e.normal.z > 0 ? (t += e.normal.z * this.min.z, n += e.normal.z * this.max.z) : (t += e.normal.z * this.max.
      z, n += e.normal.z * this.min.z), t <= -e.constant && n >= -e.constant;
    }
    intersectsTriangle(e) {
      if (this.isEmpty()) return false;
      this.getCenter(Zs), na.subVectors(this.max, Zs), cs.subVectors(e.a, Zs), hs.subVectors(e.b, Zs), us.subVectors(e.c, Zs), fi.subVectors(hs, cs), pi.subVectors(us, hs), Fi.subVectors(cs, us);
      let t = [0, -fi.z, fi.y, 0, -pi.z, pi.y, 0, -Fi.z, Fi.y, fi.z, 0, -fi.x, pi.z, 0, -pi.x, Fi.z, 0, -Fi.x, -fi.y, fi.x, 0, -pi.y, pi.x, 0, -Fi.y, Fi.x, 0];
      return !Rl(t, cs, hs, us, na) || (t = [1, 0, 0, 0, 1, 0, 0, 0, 1], !Rl(t, cs, hs, us, na)) ? false : (ia.crossVectors(fi, pi), t = [ia.x, ia.y, ia.z], Rl(t, cs, hs, us, na));
    }
    clampPoint(e, t) {
      return t.copy(e).clamp(this.min, this.max);
    }
    distanceToPoint(e) {
      return this.clampPoint(e, Rn).distanceTo(e);
    }
    getBoundingSphere(e) {
      return this.isEmpty() ? e.makeEmpty() : (this.getCenter(e.center), e.radius = this.getSize(Rn).length() * 0.5), e;
    }
    intersect(e) {
      return this.min.max(e.min), this.max.min(e.max), this.isEmpty() && this.makeEmpty(), this;
    }
    union(e) {
      return this.min.min(e.min), this.max.max(e.max), this;
    }
    applyMatrix4(e) {
      return this.isEmpty() ? this : (ni[0].set(this.min.x, this.min.y, this.min.z).applyMatrix4(e), ni[1].set(this.min.x, this.min.y, this.max.z).applyMatrix4(e), ni[2].set(this.min.x, this.max.y, this.min.z).applyMatrix4(e), ni[3].set(this.min.x, this.max.y, this.max.z).applyMatrix4(e), ni[4].set(this.max.x, this.min.y, this.min.z).applyMatrix4(e), ni[5].set(this.max.x, this.min.y, this.max.z).applyMatrix4(
      e), ni[6].set(this.max.x, this.max.y, this.min.z).applyMatrix4(e), ni[7].set(this.max.x, this.max.y, this.max.z).applyMatrix4(e), this.setFromPoints(ni), this);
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
  }, ni = [new $(), new $(), new $(), new $(), new $(), new $(), new $(), new $()], Rn = new $(), ta = new _i(), cs = new $(), hs = new $(), us = new $(), fi = new $(), pi = new $(), Fi = new $(), Zs = new $(), na = new $(), ia = new $(), Oi = new $();
  function Rl(i, e, t, n, s) {
    for (let r = 0, a = i.length - 3; r <= a; r += 3) {
      Oi.fromArray(i, r);
      let o = s.x * Math.abs(Oi.x) + s.y * Math.abs(Oi.y) + s.z * Math.abs(Oi.z), c = e.dot(Oi), l = t.dot(Oi), h = n.dot(Oi);
      if (Math.max(-Math.max(c, l, h), Math.min(c, l, h)) > o) return false;
    }
    return true;
  }
  var Rt = new $(), sa = new Ze(), Jd = 0, sn = class extends Wn {
    constructor(e, t, n = false) {
      if (super(), Array.isArray(e)) throw new TypeError("THREE.BufferAttribute: array should be a Typed Array.");
      this.isBufferAttribute = true, Object.defineProperty(this, "id", { value: Jd++ }), this.name = "", this.array = e, this.itemSize = t, this.count = e !== void 0 ? e.length / t : 0, this.normalized = n, this.usage = mu, this.updateRanges = [], this.gpuType = Nn, this.version = 0;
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
      if (this.itemSize === 2) for (let t = 0, n = this.count; t < n; t++) sa.fromBufferAttribute(this, t), sa.applyMatrix3(e), this.setXY(t, sa.x, sa.y);
      else if (this.itemSize === 3) for (let t = 0, n = this.count; t < n; t++) Rt.fromBufferAttribute(this, t), Rt.applyMatrix3(e), this.setXYZ(t, Rt.x, Rt.y, Rt.z);
      return this;
    }
    applyMatrix4(e) {
      for (let t = 0, n = this.count; t < n; t++) Rt.fromBufferAttribute(this, t), Rt.applyMatrix4(e), this.setXYZ(t, Rt.x, Rt.y, Rt.z);
      return this;
    }
    applyNormalMatrix(e) {
      for (let t = 0, n = this.count; t < n; t++) Rt.fromBufferAttribute(this, t), Rt.applyNormalMatrix(e), this.setXYZ(t, Rt.x, Rt.y, Rt.z);
      return this;
    }
    transformDirection(e) {
      for (let t = 0, n = this.count; t < n; t++) Rt.fromBufferAttribute(this, t), Rt.transformDirection(e), this.setXYZ(t, Rt.x, Rt.y, Rt.z);
      return this;
    }
    set(e, t = 0) {
      return this.array.set(e, t), this;
    }
    getComponent(e, t) {
      let n = this.array[e * this.itemSize + t];
      return this.normalized && (n = Ys(n, this.array)), n;
    }
    setComponent(e, t, n) {
      return this.normalized && (n = nn(n, this.array)), this.array[e * this.itemSize + t] = n, this;
    }
    getX(e) {
      let t = this.array[e * this.itemSize];
      return this.normalized && (t = Ys(t, this.array)), t;
    }
    setX(e, t) {
      return this.normalized && (t = nn(t, this.array)), this.array[e * this.itemSize] = t, this;
    }
    getY(e) {
      let t = this.array[e * this.itemSize + 1];
      return this.normalized && (t = Ys(t, this.array)), t;
    }
    setY(e, t) {
      return this.normalized && (t = nn(t, this.array)), this.array[e * this.itemSize + 1] = t, this;
    }
    getZ(e) {
      let t = this.array[e * this.itemSize + 2];
      return this.normalized && (t = Ys(t, this.array)), t;
    }
    setZ(e, t) {
      return this.normalized && (t = nn(t, this.array)), this.array[e * this.itemSize + 2] = t, this;
    }
    getW(e) {
      let t = this.array[e * this.itemSize + 3];
      return this.normalized && (t = Ys(t, this.array)), t;
    }
    setW(e, t) {
      return this.normalized && (t = nn(t, this.array)), this.array[e * this.itemSize + 3] = t, this;
    }
    setXY(e, t, n) {
      return e *= this.itemSize, this.normalized && (t = nn(t, this.array), n = nn(n, this.array)), this.array[e + 0] = t, this.array[e + 1] = n, this;
    }
    setXYZ(e, t, n, s) {
      return e *= this.itemSize, this.normalized && (t = nn(t, this.array), n = nn(n, this.array), s = nn(s, this.array)), this.array[e + 0] = t, this.array[e + 1] = n, this.array[e + 2] = s, this;
    }
    setXYZW(e, t, n, s, r) {
      return e *= this.itemSize, this.normalized && (t = nn(t, this.array), n = nn(n, this.array), s = nn(s, this.array), r = nn(r, this.array)), this.array[e + 0] = t, this.array[e + 1] = n, this.array[e + 2] = s, this.array[e + 3] = r, this;
    }
    onUpload(e) {
      return this.onUploadCallback = e, this;
    }
    clone() {
      return new this.constructor(this.array, this.itemSize).copy(this);
    }
    toJSON() {
      let e = { itemSize: this.itemSize, type: this.array.constructor.name, array: Array.from(this.array), normalized: this.normalized };
      return e.name = this.name, e.usage = this.usage, e.gpuType = this.gpuType, e;
    }
    dispose() {
      this.dispatchEvent({ type: "dispose" });
    }
  };
  var ar = class extends sn {
    constructor(e, t, n) {
      super(new Uint16Array(e), t, n);
    }
  };
  var or = class extends sn {
    constructor(e, t, n) {
      super(new Uint32Array(e), t, n);
    }
  };
  var rt = class extends sn {
    constructor(e, t, n) {
      super(new Float32Array(e), t, n);
    }
  }, Kd = new _i(), Js = new $(), Pl = new $(), Vi = class {
    constructor(e = new $(), t = -1) {
      this.isSphere = true, this.center = e, this.radius = t;
    }
    set(e, t) {
      return this.center.copy(e), this.radius = t, this;
    }
    setFromPoints(e, t) {
      let n = this.center;
      t !== void 0 ? n.copy(t) : Kd.setFromPoints(e).getCenter(n);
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
      Js.subVectors(e, this.center);
      let t = Js.lengthSq();
      if (t > this.radius * this.radius) {
        let n = Math.sqrt(t), s = (n - this.radius) * 0.5;
        this.center.addScaledVector(Js, s / n), this.radius += s;
      }
      return this;
    }
    union(e) {
      return e.isEmpty() ? this : this.isEmpty() ? (this.copy(e), this) : (this.center.equals(e.center) === true ? this.radius = Math.max(this.radius, e.radius) : (Pl.subVectors(e.center, this.center).setLength(e.radius), this.expandByPoint(Js.copy(e.center).add(Pl)), this.expandByPoint(Js.copy(e.center).sub(Pl))), this);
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
  }, jd = 0, mn = new vt(), Il = new Vt(), ds = new $(), un = new _i(), Ks = new _i(), Ft = new $(), Pt = class i extends Wn {
    constructor() {
      super(), this.isBufferGeometry = true, Object.defineProperty(this, "id", { value: jd++ }), this.uuid = Tr(), this.name = "", this.type = "BufferGeometry", this.index = null, this.indirect = null, this.indirectOffset = 0, this.attributes = {}, this.morphAttributes = {}, this.morphTargetsRelative = false, this.groups = [], this.boundingBox = null, this.boundingSphere = null, this.drawRange = {
      start: 0, count: 1 / 0 }, this.userData = {}, this._transformed = false;
    }
    getIndex() {
      return this.index;
    }
    setIndex(e) {
      return Array.isArray(e) ? this.index = new (Od(e) ? or : ar)(e, 1) : this.index = e, this;
    }
    setIndirect(e, t = 0) {
      return this.indirect = e, this.indirectOffset = t, this;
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
        let r = new Be().getNormalMatrix(e);
        n.applyNormalMatrix(r), n.needsUpdate = true;
      }
      let s = this.attributes.tangent;
      return s !== void 0 && (s.transformDirection(e), s.needsUpdate = true), this.boundingBox !== null && this.computeBoundingBox(), this.boundingSphere !== null && this.computeBoundingSphere(), this._transformed = true, this;
    }
    applyQuaternion(e) {
      return mn.makeRotationFromQuaternion(e), this.applyMatrix4(mn), this;
    }
    rotateX(e) {
      return mn.makeRotationX(e), this.applyMatrix4(mn), this;
    }
    rotateY(e) {
      return mn.makeRotationY(e), this.applyMatrix4(mn), this;
    }
    rotateZ(e) {
      return mn.makeRotationZ(e), this.applyMatrix4(mn), this;
    }
    translate(e, t, n) {
      return mn.makeTranslation(e, t, n), this.applyMatrix4(mn), this;
    }
    scale(e, t, n) {
      return mn.makeScale(e, t, n), this.applyMatrix4(mn), this;
    }
    lookAt(e) {
      return Il.lookAt(e), Il.updateMatrix(), this.applyMatrix4(Il.matrix), this;
    }
    center() {
      return this.computeBoundingBox(), this.boundingBox.getCenter(ds).negate(), this.translate(ds.x, ds.y, ds.z), this;
    }
    setFromPoints(e) {
      let t = this.getAttribute("position");
      if (t === void 0) {
        let n = [];
        for (let s = 0, r = e.length; s < r; s++) {
          let a = e[s];
          n.push(a.x, a.y, a.z || 0);
        }
        this.setAttribute("position", new rt(n, 3));
      } else {
        let n = Math.min(e.length, t.count);
        for (let s = 0; s < n; s++) {
          let r = e[s];
          t.setXYZ(s, r.x, r.y, r.z || 0);
        }
        e.length > t.count && Fe("BufferGeometry: Buffer size too small for points data. Use .dispose() and create a new geometry."), t.needsUpdate = true;
      }
      return this;
    }
    computeBoundingBox() {
      this.boundingBox === null && (this.boundingBox = new _i());
      let e = this.attributes.position, t = this.morphAttributes.position;
      if (e && e.isGLBufferAttribute) {
        Oe("BufferGeometry.computeBoundingBox(): GLBufferAttribute requires a manual bounding box.", this), this.boundingBox.set(new $(-1 / 0, -1 / 0, -1 / 0), new $(1 / 0, 1 / 0, 1 / 0));
        return;
      }
      if (e !== void 0) {
        if (this.boundingBox.setFromBufferAttribute(e), t) for (let n = 0, s = t.length; n < s; n++) {
          let r = t[n];
          un.setFromBufferAttribute(r), this.morphTargetsRelative ? (Ft.addVectors(this.boundingBox.min, un.min), this.boundingBox.expandByPoint(Ft), Ft.addVectors(this.boundingBox.max, un.max), this.boundingBox.expandByPoint(Ft)) : (this.boundingBox.expandByPoint(un.min), this.boundingBox.expandByPoint(un.max));
        }
      } else this.boundingBox.makeEmpty();
      (isNaN(this.boundingBox.min.x) || isNaN(this.boundingBox.min.y) || isNaN(this.boundingBox.min.z)) && Oe('BufferGeometry.computeBoundingBox(): Computed min/max have NaN values. The "position" attribute is likely to have NaN values.', this);
    }
    computeBoundingSphere() {
      this.boundingSphere === null && (this.boundingSphere = new Vi());
      let e = this.attributes.position, t = this.morphAttributes.position;
      if (e && e.isGLBufferAttribute) {
        Oe("BufferGeometry.computeBoundingSphere(): GLBufferAttribute requires a manual bounding sphere.", this), this.boundingSphere.set(new $(), 1 / 0);
        return;
      }
      if (e) {
        let n = this.boundingSphere.center;
        if (un.setFromBufferAttribute(e), t) for (let r = 0, a = t.length; r < a; r++) {
          let o = t[r];
          Ks.setFromBufferAttribute(o), this.morphTargetsRelative ? (Ft.addVectors(un.min, Ks.min), un.expandByPoint(Ft), Ft.addVectors(un.max, Ks.max), un.expandByPoint(Ft)) : (un.expandByPoint(Ks.min), un.expandByPoint(Ks.max));
        }
        un.getCenter(n);
        let s = 0;
        for (let r = 0, a = e.count; r < a; r++) Ft.fromBufferAttribute(e, r), s = Math.max(s, n.distanceToSquared(Ft));
        if (t) for (let r = 0, a = t.length; r < a; r++) {
          let o = t[r], c = this.morphTargetsRelative;
          for (let l = 0, h = o.count; l < h; l++) Ft.fromBufferAttribute(o, l), c && (ds.fromBufferAttribute(e, l), Ft.add(ds)), s = Math.max(s, n.distanceToSquared(Ft));
        }
        this.boundingSphere.radius = Math.sqrt(s), isNaN(this.boundingSphere.radius) && Oe('BufferGeometry.computeBoundingSphere(): Computed radius is NaN. The "position" attribute is likely to have NaN values.', this);
      }
    }
    computeTangents() {
      let e = this.index, t = this.attributes;
      if (e === null || t.position === void 0 || t.normal === void 0 || t.uv === void 0) {
        Oe("BufferGeometry: .computeTangents() failed. Missing required attributes (index, position, normal or uv)");
        return;
      }
      let n = t.position, s = t.normal, r = t.uv, a = this.getAttribute("tangent");
      (a === void 0 || a.count !== n.count) && (a = new sn(new Float32Array(4 * n.count), 4), this.setAttribute("tangent", a));
      let o = [], c = [];
      for (let _ = 0; _ < n.count; _++) o[_] = new $(), c[_] = new $();
      let l = new $(), h = new $(), d = new $(), u = new Ze(), f = new Ze(), g = new Ze(), y = new $(), m = new $();
      function p(_, C, N) {
        l.fromBufferAttribute(n, _), h.fromBufferAttribute(n, C), d.fromBufferAttribute(n, N), u.fromBufferAttribute(r, _), f.fromBufferAttribute(r, C), g.fromBufferAttribute(r, N), h.sub(l), d.sub(l), f.sub(u), g.sub(u);
        let G = 1 / (f.x * g.y - g.x * f.y);
        isFinite(G) && (y.copy(h).multiplyScalar(g.y).addScaledVector(d, -f.y).multiplyScalar(G), m.copy(d).multiplyScalar(f.x).addScaledVector(h, -g.x).multiplyScalar(G), o[_].add(y), o[C].add(y), o[N].add(y), c[_].add(m), c[C].add(m), c[N].add(m));
      }
      let E = this.groups;
      E.length === 0 && (E = [{ start: 0, count: e.count }]);
      for (let _ = 0, C = E.length; _ < C; ++_) {
        let N = E[_], G = N.start, W = N.count;
        for (let Y = G, U = G + W; Y < U; Y += 3) p(e.getX(Y + 0), e.getX(Y + 1), e.getX(Y + 2));
      }
      let P = new $(), v = new $(), S = new $(), w = new $();
      function I(_) {
        S.fromBufferAttribute(s, _), w.copy(S);
        let C = o[_];
        P.copy(C), P.sub(S.multiplyScalar(S.dot(C))).normalize(), v.crossVectors(w, C);
        let G = v.dot(c[_]) < 0 ? -1 : 1;
        a.setXYZW(_, P.x, P.y, P.z, G);
      }
      for (let _ = 0, C = E.length; _ < C; ++_) {
        let N = E[_], G = N.start, W = N.count;
        for (let Y = G, U = G + W; Y < U; Y += 3) I(e.getX(Y + 0)), I(e.getX(Y + 1)), I(e.getX(Y + 2));
      }
      this._transformed = true;
    }
    computeVertexNormals() {
      let e = this.index, t = this.getAttribute("position");
      if (t !== void 0) {
        let n = this.getAttribute("normal");
        if (n === void 0 || n.count !== t.count) n = new sn(new Float32Array(t.count * 3), 3), this.setAttribute("normal", n);
        else for (let u = 0, f = n.count; u < f; u++) n.setXYZ(u, 0, 0, 0);
        let s = new $(), r = new $(), a = new $(), o = new $(), c = new $(), l = new $(), h = new $(), d = new $();
        if (e) for (let u = 0, f = e.count; u < f; u += 3) {
          let g = e.getX(u + 0), y = e.getX(u + 1), m = e.getX(u + 2);
          s.fromBufferAttribute(t, g), r.fromBufferAttribute(t, y), a.fromBufferAttribute(t, m), h.subVectors(a, r), d.subVectors(s, r), h.cross(d), o.fromBufferAttribute(n, g), c.fromBufferAttribute(n, y), l.fromBufferAttribute(n, m), o.add(h), c.add(h), l.add(h), n.setXYZ(g, o.x, o.y, o.z), n.setXYZ(y, c.x, c.y, c.z), n.setXYZ(m, l.x, l.y, l.z);
        }
        else for (let u = 0, f = t.count; u < f; u += 3) s.fromBufferAttribute(t, u + 0), r.fromBufferAttribute(t, u + 1), a.fromBufferAttribute(t, u + 2), h.subVectors(a, r), d.subVectors(s, r), h.cross(d), n.setXYZ(u + 0, h.x, h.y, h.z), n.setXYZ(u + 1, h.x, h.y, h.z), n.setXYZ(u + 2, h.x, h.y, h.z);
        this.normalizeNormals(), n.needsUpdate = true;
      }
    }
    normalizeNormals() {
      let e = this.attributes.normal;
      for (let t = 0, n = e.count; t < n; t++) Ft.fromBufferAttribute(e, t), Ft.normalize(), e.setXYZ(t, Ft.x, Ft.y, Ft.z);
    }
    toNonIndexed() {
      function e(o, c) {
        let l = o.array, h = o.itemSize, d = o.normalized, u = new l.constructor(c.length * h), f = 0, g = 0;
        for (let y = 0, m = c.length; y < m; y++) {
          o.isInterleavedBufferAttribute ? f = c[y] * o.data.stride + o.offset : f = c[y] * h;
          for (let p = 0; p < h; p++) u[g++] = l[f++];
        }
        return new sn(u, h, d);
      }
      if (this.index === null) return Fe("BufferGeometry.toNonIndexed(): BufferGeometry is already non-indexed."), this;
      let t = new i(), n = this.index.array, s = this.attributes;
      for (let o in s) {
        let c = s[o], l = e(c, n);
        t.setAttribute(o, l);
      }
      let r = this.morphAttributes;
      for (let o in r) {
        let c = [], l = r[o];
        for (let h = 0, d = l.length; h < d; h++) {
          let u = l[h], f = e(u, n);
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
      if (e.uuid = this.uuid, e.type = this.parameters !== void 0 && this._transformed === true ? "BufferGeometry" : this.type, e.name = this.name, Object.keys(this.userData).length > 0 && (e.userData = this.userData), this.parameters !== void 0 && this._transformed !== true) {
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
        for (let d = 0, u = l.length; d < u; d++) {
          let f = l[d];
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
        let h = [], d = r[l];
        for (let u = 0, f = d.length; u < f; u++) h.push(d[u].clone(t));
        this.morphAttributes[l] = h;
      }
      this.morphTargetsRelative = e.morphTargetsRelative;
      let a = e.groups;
      for (let l = 0, h = a.length; l < h; l++) {
        let d = a[l];
        this.addGroup(d.start, d.count, d.materialIndex);
      }
      let o = e.boundingBox;
      o !== null && (this.boundingBox = o.clone());
      let c = e.boundingSphere;
      return c !== null && (this.boundingSphere = c.clone()), this.drawRange.start = e.drawRange.start, this.drawRange.count = e.drawRange.count, this.userData = e.userData, this._transformed = e._transformed, this;
    }
    dispose() {
      this.dispatchEvent({ type: "dispose" });
    }
  };
  var Ll = new $(), Qd = new $(), ef = new Be(), Pn = class {
    constructor(e = new $(1, 0, 0), t = 0) {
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
      let s = Ll.subVectors(n, t).cross(Qd.subVectors(e, t)).normalize();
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
    intersectLine(e, t, n = true) {
      let s = e.delta(Ll), r = this.normal.dot(s);
      if (r === 0) return this.distanceToPoint(e.start) === 0 ? t.copy(e.start) : null;
      let a = -(e.start.dot(this.normal) + this.constant) / r;
      return n === true && (a < 0 || a > 1) ? null : t.copy(e.start).addScaledVector(s, a);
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
      let n = t || ef.getNormalMatrix(e), s = this.coplanarPoint(Ll).applyMatrix4(e), r = this.normal.applyMatrix3(n).normalize();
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
    toJSON() {
      return { normal: this.normal.toArray(), constant: this.constant };
    }
    fromJSON(e) {
      return this.normal.fromArray(e.normal), this.constant = e.constant, this;
    }
  }, tf = 0, vi = class extends Wn {
    constructor() {
      super(), this.isMaterial = true, Object.defineProperty(this, "id", { value: tf++ }), this.uuid = Tr(), this.name = "", this.type = "Material", this.blending = Rs, this.side = wi, this.vertexColors = false, this.opacity = 1, this.transparent = false, this.alphaHash = false, this.blendSrc = $l, this.blendDst = Zl, this.blendEquation = Wi, this.blendSrcAlpha = null, this.blendDstAlpha = null, this.
      blendEquationAlpha = null, this.blendColor = new Ve(0, 0, 0), this.blendAlpha = 0, this.depthFunc = xs, this.depthTest = true, this.depthWrite = true, this.stencilWriteMask = 255, this.stencilFunc = lu, this.stencilRef = 0, this.stencilFuncMask = 255, this.stencilFail = ya, this.stencilZFail = ya, this.stencilZPass = ya, this.stencilWrite = false, this.clippingPlanes = null, this.clipIntersection =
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
          Fe(`Material: parameter '${t}' has value of undefined.`);
          continue;
        }
        let s = this[t];
        if (s === void 0) {
          Fe(`Material: '${t}' is not a property of THREE.${this.type}.`);
          continue;
        }
        s && s.isColor ? s.set(n) : s && s.isVector2 && n && n.isVector2 || s && s.isEuler && n && n.isEuler || s && s.isVector3 && n && n.isVector3 ? s.copy(n) : this[t] = n;
      }
    }
    toJSON(e) {
      let t = e === void 0 || typeof e == "string";
      t && (e = { textures: {}, images: {} });
      let n = { metadata: { version: 4.7, type: "Material", generator: "Material.toJSON" } };
      n.uuid = this.uuid, n.type = this.type, n.blending = this.blending, n.side = this.side, n.shadowSide = this.shadowSide, n.vertexColors = this.vertexColors, n.opacity = this.opacity, n.transparent = this.transparent, n.blendSrc = this.blendSrc, n.blendDst = this.blendDst, n.blendEquation = this.blendEquation, n.blendSrcAlpha = this.blendSrcAlpha, n.blendDstAlpha = this.blendDstAlpha, n.blendEquationAlpha =
      this.blendEquationAlpha, n.blendColor = this.blendColor.getHex(), n.blendAlpha = this.blendAlpha, n.depthFunc = this.depthFunc, n.depthTest = this.depthTest, n.depthWrite = this.depthWrite, n.colorWrite = this.colorWrite, n.clipIntersection = this.clipIntersection, n.clipShadows = this.clipShadows, n.stencilWriteMask = this.stencilWriteMask, n.stencilFunc = this.stencilFunc, n.stencilRef = this.
      stencilRef, n.stencilFuncMask = this.stencilFuncMask, n.stencilFail = this.stencilFail, n.stencilZFail = this.stencilZFail, n.stencilZPass = this.stencilZPass, n.stencilWrite = this.stencilWrite, n.polygonOffset = this.polygonOffset, n.polygonOffsetFactor = this.polygonOffsetFactor, n.polygonOffsetUnits = this.polygonOffsetUnits, n.dithering = this.dithering, n.alphaTest = this.alphaTest, n.
      alphaHash = this.alphaHash, n.alphaToCoverage = this.alphaToCoverage, n.premultipliedAlpha = this.premultipliedAlpha, n.forceSinglePass = this.forceSinglePass, n.allowOverride = this.allowOverride, n.visible = this.visible, n.toneMapped = this.toneMapped, n.name = this.name, this.color && this.color.isColor && (n.color = this.color.getHex()), this.roughness !== void 0 && (n.roughness = this.
      roughness), this.metalness !== void 0 && (n.metalness = this.metalness), this.sheen !== void 0 && (n.sheen = this.sheen), this.sheenColor && this.sheenColor.isColor && (n.sheenColor = this.sheenColor.getHex()), this.sheenRoughness !== void 0 && (n.sheenRoughness = this.sheenRoughness), this.emissive && this.emissive.isColor && (n.emissive = this.emissive.getHex()), this.emissiveIntensity !==
      void 0 && (n.emissiveIntensity = this.emissiveIntensity), this.specular && this.specular.isColor && (n.specular = this.specular.getHex()), this.specularIntensity !== void 0 && (n.specularIntensity = this.specularIntensity), this.specularColor && this.specularColor.isColor && (n.specularColor = this.specularColor.getHex()), this.shininess !== void 0 && (n.shininess = this.shininess), this.clearcoat !==
      void 0 && (n.clearcoat = this.clearcoat), this.clearcoatRoughness !== void 0 && (n.clearcoatRoughness = this.clearcoatRoughness), this.clearcoatMap && this.clearcoatMap.isTexture && (n.clearcoatMap = this.clearcoatMap.toJSON(e).uuid), this.clearcoatRoughnessMap && this.clearcoatRoughnessMap.isTexture && (n.clearcoatRoughnessMap = this.clearcoatRoughnessMap.toJSON(e).uuid), this.clearcoatNormalMap &&
      this.clearcoatNormalMap.isTexture && (n.clearcoatNormalMap = this.clearcoatNormalMap.toJSON(e).uuid, n.clearcoatNormalScale = this.clearcoatNormalScale.toArray()), this.sheenColorMap && this.sheenColorMap.isTexture && (n.sheenColorMap = this.sheenColorMap.toJSON(e).uuid), this.sheenRoughnessMap && this.sheenRoughnessMap.isTexture && (n.sheenRoughnessMap = this.sheenRoughnessMap.toJSON(e).uuid),
      this.dispersion !== void 0 && (n.dispersion = this.dispersion), this.retroreflectivity !== void 0 && (n.retroreflectivity = this.retroreflectivity), this.iridescence !== void 0 && (n.iridescence = this.iridescence), this.iridescenceIOR !== void 0 && (n.iridescenceIOR = this.iridescenceIOR), this.iridescenceThicknessRange !== void 0 && (n.iridescenceThicknessRange = this.iridescenceThicknessRange),
      this.iridescenceMap && this.iridescenceMap.isTexture && (n.iridescenceMap = this.iridescenceMap.toJSON(e).uuid), this.iridescenceThicknessMap && this.iridescenceThicknessMap.isTexture && (n.iridescenceThicknessMap = this.iridescenceThicknessMap.toJSON(e).uuid), this.anisotropy !== void 0 && (n.anisotropy = this.anisotropy), this.anisotropyRotation !== void 0 && (n.anisotropyRotation = this.anisotropyRotation),
      this.anisotropyMap && this.anisotropyMap.isTexture && (n.anisotropyMap = this.anisotropyMap.toJSON(e).uuid), this.map && this.map.isTexture && (n.map = this.map.toJSON(e).uuid), this.matcap && this.matcap.isTexture && (n.matcap = this.matcap.toJSON(e).uuid), this.alphaMap && this.alphaMap.isTexture && (n.alphaMap = this.alphaMap.toJSON(e).uuid), this.lightMap && this.lightMap.isTexture && (n.
      lightMap = this.lightMap.toJSON(e).uuid, n.lightMapIntensity = this.lightMapIntensity), this.aoMap && this.aoMap.isTexture && (n.aoMap = this.aoMap.toJSON(e).uuid, n.aoMapIntensity = this.aoMapIntensity), this.bumpMap && this.bumpMap.isTexture && (n.bumpMap = this.bumpMap.toJSON(e).uuid, n.bumpScale = this.bumpScale), this.normalMap && this.normalMap.isTexture && (n.normalMap = this.normalMap.
      toJSON(e).uuid, n.normalMapType = this.normalMapType, n.normalScale = this.normalScale.toArray()), this.displacementMap && this.displacementMap.isTexture && (n.displacementMap = this.displacementMap.toJSON(e).uuid, n.displacementScale = this.displacementScale, n.displacementBias = this.displacementBias), this.roughnessMap && this.roughnessMap.isTexture && (n.roughnessMap = this.roughnessMap.
      toJSON(e).uuid), this.metalnessMap && this.metalnessMap.isTexture && (n.metalnessMap = this.metalnessMap.toJSON(e).uuid), this.emissiveMap && this.emissiveMap.isTexture && (n.emissiveMap = this.emissiveMap.toJSON(e).uuid), this.specularMap && this.specularMap.isTexture && (n.specularMap = this.specularMap.toJSON(e).uuid), this.specularIntensityMap && this.specularIntensityMap.isTexture && (n.
      specularIntensityMap = this.specularIntensityMap.toJSON(e).uuid), this.specularColorMap && this.specularColorMap.isTexture && (n.specularColorMap = this.specularColorMap.toJSON(e).uuid), this.envMap && this.envMap.isTexture && (n.envMap = this.envMap.toJSON(e).uuid, this.combine !== void 0 && (n.combine = this.combine)), this.envMapRotation !== void 0 && (n.envMapRotation = this.envMapRotation.
      toArray()), this.envMapIntensity !== void 0 && (n.envMapIntensity = this.envMapIntensity), this.reflectivity !== void 0 && (n.reflectivity = this.reflectivity), this.refractionRatio !== void 0 && (n.refractionRatio = this.refractionRatio), this.gradientMap && this.gradientMap.isTexture && (n.gradientMap = this.gradientMap.toJSON(e).uuid), this.transmission !== void 0 && (n.transmission = this.
      transmission), this.transmissionMap && this.transmissionMap.isTexture && (n.transmissionMap = this.transmissionMap.toJSON(e).uuid), this.thickness !== void 0 && (n.thickness = this.thickness), this.thicknessMap && this.thicknessMap.isTexture && (n.thicknessMap = this.thicknessMap.toJSON(e).uuid), this.attenuationDistance !== void 0 && (n.attenuationDistance = this.attenuationDistance), this.
      attenuationColor !== void 0 && (n.attenuationColor = this.attenuationColor.getHex()), this.size !== void 0 && (n.size = this.size), this.sizeAttenuation !== void 0 && (n.sizeAttenuation = this.sizeAttenuation), Array.isArray(this.clippingPlanes) && this.clippingPlanes.length > 0 && (n.clippingPlanes = this.clippingPlanes.map((r) => r.toJSON())), this.rotation !== void 0 && (n.rotation = this.
      rotation), this.depthPacking !== void 0 && (n.depthPacking = this.depthPacking), this.linewidth !== void 0 && (n.linewidth = this.linewidth), this.linecap !== void 0 && (n.linecap = this.linecap), this.linejoin !== void 0 && (n.linejoin = this.linejoin), this.dashSize !== void 0 && (n.dashSize = this.dashSize), this.gapSize !== void 0 && (n.gapSize = this.gapSize), this.scale !== void 0 && (n.
      scale = this.scale), this.wireframe !== void 0 && (n.wireframe = this.wireframe), this.wireframeLinewidth !== void 0 && (n.wireframeLinewidth = this.wireframeLinewidth), this.wireframeLinecap !== void 0 && (n.wireframeLinecap = this.wireframeLinecap), this.wireframeLinejoin !== void 0 && (n.wireframeLinejoin = this.wireframeLinejoin), this.flatShading !== void 0 && (n.flatShading = this.flatShading),
      this.fog !== void 0 && (n.fog = this.fog), Object.keys(this.userData).length > 0 && (n.userData = this.userData);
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
    fromJSON(e, t) {
      if (e.uuid !== void 0 && (this.uuid = e.uuid), e.name !== void 0 && (this.name = e.name), e.color !== void 0 && this.color !== void 0 && this.color.setHex(e.color), e.roughness !== void 0 && (this.roughness = e.roughness), e.metalness !== void 0 && (this.metalness = e.metalness), e.sheen !== void 0 && (this.sheen = e.sheen), e.sheenColor !== void 0 && (this.sheenColor = new Ve().setHex(e.sheenColor)),
      e.sheenRoughness !== void 0 && (this.sheenRoughness = e.sheenRoughness), e.emissive !== void 0 && this.emissive !== void 0 && this.emissive.setHex(e.emissive), e.specular !== void 0 && this.specular !== void 0 && this.specular.setHex(e.specular), e.specularIntensity !== void 0 && (this.specularIntensity = e.specularIntensity), e.specularColor !== void 0 && this.specularColor !== void 0 && this.
      specularColor.setHex(e.specularColor), e.shininess !== void 0 && (this.shininess = e.shininess), e.clearcoat !== void 0 && (this.clearcoat = e.clearcoat), e.clearcoatRoughness !== void 0 && (this.clearcoatRoughness = e.clearcoatRoughness), e.dispersion !== void 0 && (this.dispersion = e.dispersion), e.retroreflectivity !== void 0 && (this.retroreflectivity = e.retroreflectivity), e.iridescence !==
      void 0 && (this.iridescence = e.iridescence), e.iridescenceIOR !== void 0 && (this.iridescenceIOR = e.iridescenceIOR), e.iridescenceThicknessRange !== void 0 && (this.iridescenceThicknessRange = e.iridescenceThicknessRange), e.transmission !== void 0 && (this.transmission = e.transmission), e.thickness !== void 0 && (this.thickness = e.thickness), e.attenuationDistance !== void 0 && (this.attenuationDistance =
      e.attenuationDistance), e.attenuationColor !== void 0 && this.attenuationColor !== void 0 && this.attenuationColor.setHex(e.attenuationColor), e.anisotropy !== void 0 && (this.anisotropy = e.anisotropy), e.anisotropyRotation !== void 0 && (this.anisotropyRotation = e.anisotropyRotation), e.fog !== void 0 && (this.fog = e.fog), e.flatShading !== void 0 && (this.flatShading = e.flatShading), e.
      blending !== void 0 && (this.blending = e.blending), e.combine !== void 0 && (this.combine = e.combine), e.side !== void 0 && (this.side = e.side), e.shadowSide !== void 0 && (this.shadowSide = e.shadowSide), e.opacity !== void 0 && (this.opacity = e.opacity), e.transparent !== void 0 && (this.transparent = e.transparent), e.alphaTest !== void 0 && (this.alphaTest = e.alphaTest), e.alphaHash !==
      void 0 && (this.alphaHash = e.alphaHash), e.depthFunc !== void 0 && (this.depthFunc = e.depthFunc), e.depthTest !== void 0 && (this.depthTest = e.depthTest), e.depthWrite !== void 0 && (this.depthWrite = e.depthWrite), e.colorWrite !== void 0 && (this.colorWrite = e.colorWrite), e.clippingPlanes !== void 0 && (this.clippingPlanes = e.clippingPlanes.map((n) => new Pn().fromJSON(n))), e.clipIntersection !==
      void 0 && (this.clipIntersection = e.clipIntersection), e.clipShadows !== void 0 && (this.clipShadows = e.clipShadows), e.depthPacking !== void 0 && (this.depthPacking = e.depthPacking), e.blendSrc !== void 0 && (this.blendSrc = e.blendSrc), e.blendDst !== void 0 && (this.blendDst = e.blendDst), e.blendEquation !== void 0 && (this.blendEquation = e.blendEquation), e.blendSrcAlpha !== void 0 &&
      (this.blendSrcAlpha = e.blendSrcAlpha), e.blendDstAlpha !== void 0 && (this.blendDstAlpha = e.blendDstAlpha), e.blendEquationAlpha !== void 0 && (this.blendEquationAlpha = e.blendEquationAlpha), e.blendColor !== void 0 && this.blendColor !== void 0 && this.blendColor.setHex(e.blendColor), e.blendAlpha !== void 0 && (this.blendAlpha = e.blendAlpha), e.stencilWriteMask !== void 0 && (this.stencilWriteMask =
      e.stencilWriteMask), e.stencilFunc !== void 0 && (this.stencilFunc = e.stencilFunc), e.stencilRef !== void 0 && (this.stencilRef = e.stencilRef), e.stencilFuncMask !== void 0 && (this.stencilFuncMask = e.stencilFuncMask), e.stencilFail !== void 0 && (this.stencilFail = e.stencilFail), e.stencilZFail !== void 0 && (this.stencilZFail = e.stencilZFail), e.stencilZPass !== void 0 && (this.stencilZPass =
      e.stencilZPass), e.stencilWrite !== void 0 && (this.stencilWrite = e.stencilWrite), e.wireframe !== void 0 && (this.wireframe = e.wireframe), e.wireframeLinewidth !== void 0 && (this.wireframeLinewidth = e.wireframeLinewidth), e.wireframeLinecap !== void 0 && (this.wireframeLinecap = e.wireframeLinecap), e.wireframeLinejoin !== void 0 && (this.wireframeLinejoin = e.wireframeLinejoin), e.rotation !==
      void 0 && (this.rotation = e.rotation), e.linewidth !== void 0 && (this.linewidth = e.linewidth), e.linecap !== void 0 && (this.linecap = e.linecap), e.linejoin !== void 0 && (this.linejoin = e.linejoin), e.dashSize !== void 0 && (this.dashSize = e.dashSize), e.gapSize !== void 0 && (this.gapSize = e.gapSize), e.scale !== void 0 && (this.scale = e.scale), e.polygonOffset !== void 0 && (this.
      polygonOffset = e.polygonOffset), e.polygonOffsetFactor !== void 0 && (this.polygonOffsetFactor = e.polygonOffsetFactor), e.polygonOffsetUnits !== void 0 && (this.polygonOffsetUnits = e.polygonOffsetUnits), e.dithering !== void 0 && (this.dithering = e.dithering), e.alphaToCoverage !== void 0 && (this.alphaToCoverage = e.alphaToCoverage), e.premultipliedAlpha !== void 0 && (this.premultipliedAlpha =
      e.premultipliedAlpha), e.forceSinglePass !== void 0 && (this.forceSinglePass = e.forceSinglePass), e.allowOverride !== void 0 && (this.allowOverride = e.allowOverride), e.visible !== void 0 && (this.visible = e.visible), e.toneMapped !== void 0 && (this.toneMapped = e.toneMapped), e.userData !== void 0 && (this.userData = e.userData), e.vertexColors !== void 0 && (typeof e.vertexColors == "n\
umber" ? this.vertexColors = e.vertexColors > 0 : this.vertexColors = e.vertexColors), e.size !== void 0 && (this.size = e.size), e.sizeAttenuation !== void 0 && (this.sizeAttenuation = e.sizeAttenuation), e.map !== void 0 && (this.map = t[e.map] || null), e.matcap !== void 0 && (this.matcap = t[e.matcap] || null), e.alphaMap !== void 0 && (this.alphaMap = t[e.alphaMap] || null), e.bumpMap !== void 0 &&
      (this.bumpMap = t[e.bumpMap] || null), e.bumpScale !== void 0 && (this.bumpScale = e.bumpScale), e.normalMap !== void 0 && (this.normalMap = t[e.normalMap] || null), e.normalMapType !== void 0 && (this.normalMapType = e.normalMapType), e.normalScale !== void 0) {
        let n = e.normalScale;
        Array.isArray(n) === false && (n = [n, n]), this.normalScale = new Ze().fromArray(n);
      }
      return e.displacementMap !== void 0 && (this.displacementMap = t[e.displacementMap] || null), e.displacementScale !== void 0 && (this.displacementScale = e.displacementScale), e.displacementBias !== void 0 && (this.displacementBias = e.displacementBias), e.roughnessMap !== void 0 && (this.roughnessMap = t[e.roughnessMap] || null), e.metalnessMap !== void 0 && (this.metalnessMap = t[e.metalnessMap] ||
      null), e.emissiveMap !== void 0 && (this.emissiveMap = t[e.emissiveMap] || null), e.emissiveIntensity !== void 0 && (this.emissiveIntensity = e.emissiveIntensity), e.specularMap !== void 0 && (this.specularMap = t[e.specularMap] || null), e.specularIntensityMap !== void 0 && (this.specularIntensityMap = t[e.specularIntensityMap] || null), e.specularColorMap !== void 0 && (this.specularColorMap =
      t[e.specularColorMap] || null), e.envMap !== void 0 && (this.envMap = t[e.envMap] || null), e.envMapRotation !== void 0 && this.envMapRotation.fromArray(e.envMapRotation), e.envMapIntensity !== void 0 && (this.envMapIntensity = e.envMapIntensity), e.reflectivity !== void 0 && (this.reflectivity = e.reflectivity), e.refractionRatio !== void 0 && (this.refractionRatio = e.refractionRatio), e.lightMap !==
      void 0 && (this.lightMap = t[e.lightMap] || null), e.lightMapIntensity !== void 0 && (this.lightMapIntensity = e.lightMapIntensity), e.aoMap !== void 0 && (this.aoMap = t[e.aoMap] || null), e.aoMapIntensity !== void 0 && (this.aoMapIntensity = e.aoMapIntensity), e.gradientMap !== void 0 && (this.gradientMap = t[e.gradientMap] || null), e.clearcoatMap !== void 0 && (this.clearcoatMap = t[e.clearcoatMap] ||
      null), e.clearcoatRoughnessMap !== void 0 && (this.clearcoatRoughnessMap = t[e.clearcoatRoughnessMap] || null), e.clearcoatNormalMap !== void 0 && (this.clearcoatNormalMap = t[e.clearcoatNormalMap] || null), e.clearcoatNormalScale !== void 0 && (this.clearcoatNormalScale = new Ze().fromArray(e.clearcoatNormalScale)), e.iridescenceMap !== void 0 && (this.iridescenceMap = t[e.iridescenceMap] ||
      null), e.iridescenceThicknessMap !== void 0 && (this.iridescenceThicknessMap = t[e.iridescenceThicknessMap] || null), e.transmissionMap !== void 0 && (this.transmissionMap = t[e.transmissionMap] || null), e.thicknessMap !== void 0 && (this.thicknessMap = t[e.thicknessMap] || null), e.anisotropyMap !== void 0 && (this.anisotropyMap = t[e.anisotropyMap] || null), e.sheenColorMap !== void 0 && (this.
      sheenColorMap = t[e.sheenColorMap] || null), e.sheenRoughnessMap !== void 0 && (this.sheenRoughnessMap = t[e.sheenRoughnessMap] || null), this;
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
      this.alphaHash = e.alphaHash, this.alphaToCoverage = e.alphaToCoverage, this.premultipliedAlpha = e.premultipliedAlpha, this.forceSinglePass = e.forceSinglePass, this.allowOverride = e.allowOverride, this.visible = e.visible, this.toneMapped = e.toneMapped, this.userData = JSON.parse(JSON.stringify(e.userData)), this;
    }
    dispose() {
      this.dispatchEvent({ type: "dispose" });
    }
    set needsUpdate(e) {
      e === true && this.version++;
    }
  };
  var ii = new $(), Dl = new $(), ra = new $(), aa = new $(), lr = class {
    constructor(e = new $(), t = new $(0, 0, -1)) {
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
      return this.origin.copy(this.at(e, ii)), this;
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
      let t = ii.subVectors(e, this.origin).dot(this.direction);
      return t < 0 ? this.origin.distanceToSquared(e) : (ii.copy(this.origin).addScaledVector(this.direction, t), ii.distanceToSquared(e));
    }
    distanceSqToSegment(e, t, n, s) {
      Dl.copy(e).add(t).multiplyScalar(0.5), ra.copy(t).sub(e).normalize(), aa.copy(this.origin).sub(Dl);
      let r = e.distanceTo(t) * 0.5, a = -this.direction.dot(ra), o = aa.dot(this.direction), c = -aa.dot(ra), l = aa.lengthSq(), h = Math.abs(1 - a * a), d, u, f, g;
      if (h > 0) if (d = a * c - o, u = a * o - c, g = r * h, d >= 0) if (u >= -g) if (u <= g) {
        let y = 1 / h;
        d *= y, u *= y, f = d * (d + a * u + 2 * o) + u * (a * d + u + 2 * c) + l;
      } else u = r, d = Math.max(0, -(a * u + o)), f = -d * d + u * (u + 2 * c) + l;
      else u = -r, d = Math.max(0, -(a * u + o)), f = -d * d + u * (u + 2 * c) + l;
      else u <= -g ? (d = Math.max(0, -(-a * r + o)), u = d > 0 ? -r : Math.min(Math.max(-r, -c), r), f = -d * d + u * (u + 2 * c) + l) : u <= g ? (d = 0, u = Math.min(Math.max(-r, -c), r), f = u * (u + 2 * c) + l) : (d = Math.max(0, -(a * r + o)), u = d > 0 ? r : Math.min(Math.max(-r, -c), r), f = -d * d + u * (u + 2 * c) + l);
      else u = a > 0 ? -r : r, d = Math.max(0, -(a * u + o)), f = -d * d + u * (u + 2 * c) + l;
      return n && n.copy(this.origin).addScaledVector(this.direction, d), s && s.copy(Dl).addScaledVector(ra, u), f;
    }
    intersectSphere(e, t) {
      if (e.radius < 0) return null;
      ii.subVectors(e.center, this.origin);
      let n = ii.dot(this.direction), s = ii.dot(ii) - n * n, r = e.radius * e.radius;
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
      let n, s, r, a, o, c, l = 1 / this.direction.x, h = 1 / this.direction.y, d = 1 / this.direction.z, u = this.origin;
      return l >= 0 ? (n = (e.min.x - u.x) * l, s = (e.max.x - u.x) * l) : (n = (e.max.x - u.x) * l, s = (e.min.x - u.x) * l), h >= 0 ? (r = (e.min.y - u.y) * h, a = (e.max.y - u.y) * h) : (r = (e.max.y - u.y) * h, a = (e.min.y - u.y) * h), n > a || r > s || ((r > n || isNaN(n)) && (n = r), (a < s || isNaN(s)) && (s = a), d >= 0 ? (o = (e.min.z - u.z) * d, c = (e.max.z - u.z) * d) : (o = (e.max.z -
      u.z) * d, c = (e.min.z - u.z) * d), n > c || o > s) || ((o > n || n !== n) && (n = o), (c < s || s !== s) && (s = c), s < 0) ? null : this.at(n >= 0 ? n : s, t);
    }
    intersectsBox(e) {
      return this.intersectBox(e, ii) !== null;
    }
    intersectTriangle(e, t, n, s, r) {
      let a = this.origin, o = this.direction, c = o.x, l = o.y, h = o.z, d = e.x - a.x, u = e.y - a.y, f = e.z - a.z, g = t.x - a.x, y = t.y - a.y, m = t.z - a.z, p = n.x - a.x, E = n.y - a.y, P = n.z - a.z, v = Math.abs(c), S = Math.abs(l), w = Math.abs(h), I, _, C, N, G, W, Y, U, D, F, H, ie;
      if (v >= S && v >= w ? (C = c, W = d, D = g, ie = p, c >= 0 ? (I = l, _ = h, N = u, G = f, Y = y, U = m, F = E, H = P) : (I = h, _ = l, N = f, G = u, Y = m, U = y, F = P, H = E)) : S >= w ? (C = l, W = u, D = y, ie = E, l >= 0 ? (I = h, _ = c, N = f, G = d, Y = m, U = g, F = P, H = p) : (I = c, _ = h, N = d, G = f, Y = g, U = m, F = p, H = P)) : (C = h, W = f, D = m, ie = P, h >= 0 ? (I = c,
      _ = l, N = d, G = u, Y = g, U = y, F = p, H = E) : (I = l, _ = c, N = u, G = d, Y = y, U = g, F = E, H = p)), C === 0) return null;
      let Z = I / C, ae = _ / C, le = 1 / C, me = N - Z * W, _e = G - ae * W, re = Y - Z * D, ee = U - ae * D, ne = F - Z * ie, O = H - ae * ie, X = ne * ee - O * re, de = me * O - _e * ne, we = re * _e - ee * me;
      if (s) {
        if (X < 0 || de < 0 || we < 0) return null;
      } else if ((X < 0 || de < 0 || we < 0) && (X > 0 || de > 0 || we > 0)) return null;
      let ge = X + de + we;
      if (ge === 0) return null;
      let ke = le * (X * W + de * D + we * ie);
      return (ge > 0 ? ke < 0 : ke > 0) ? null : this.at(ke / ge, r);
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
  }, Qt = class extends vi {
    constructor(e) {
      super(), this.isMeshBasicMaterial = true, this.type = "MeshBasicMaterial", this.color = new Ve(16777215), this.map = null, this.lightMap = null, this.lightMapIntensity = 1, this.aoMap = null, this.aoMapIntensity = 1, this.specularMap = null, this.alphaMap = null, this.envMap = null, this.envMapRotation = new xi(), this.combine = Jl, this.reflectivity = 1, this.refractionRatio = 0.98, this.wireframe =
      false, this.wireframeLinewidth = 1, this.wireframeLinecap = "round", this.wireframeLinejoin = "round", this.fog = true, this.setValues(e);
    }
    copy(e) {
      return super.copy(e), this.color.copy(e.color), this.map = e.map, this.lightMap = e.lightMap, this.lightMapIntensity = e.lightMapIntensity, this.aoMap = e.aoMap, this.aoMapIntensity = e.aoMapIntensity, this.specularMap = e.specularMap, this.alphaMap = e.alphaMap, this.envMap = e.envMap, this.envMapRotation.copy(e.envMapRotation), this.combine = e.combine, this.reflectivity = e.reflectivity, this.
      refractionRatio = e.refractionRatio, this.wireframe = e.wireframe, this.wireframeLinewidth = e.wireframeLinewidth, this.wireframeLinecap = e.wireframeLinecap, this.wireframeLinejoin = e.wireframeLinejoin, this.fog = e.fog, this;
    }
  }, Th = new vt(), Bi = new lr(), oa = new Vi(), Eh = new $(), la = new $(), ca = new $(), ha = new $(), Nl = new $(), ua = new $(), Ah = new $(), da = new $(), nt = class extends Vt {
    constructor(e = new Pt(), t = new Qt()) {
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
        ua.set(0, 0, 0);
        for (let c = 0, l = r.length; c < l; c++) {
          let h = o[c], d = r[c];
          h !== 0 && (Nl.fromBufferAttribute(d, e), a ? ua.addScaledVector(Nl, h) : ua.addScaledVector(Nl.sub(t), h));
        }
        t.add(ua);
      }
      return t;
    }
    intersectsFrustum(e) {
      return e.intersectsObject(this);
    }
    raycast(e, t) {
      let n = this.geometry, s = this.material, r = this.matrixWorld;
      s !== void 0 && (n.boundingSphere === null && n.computeBoundingSphere(), oa.copy(n.boundingSphere), oa.applyMatrix4(r), Bi.copy(e.ray).recast(e.near), !(oa.containsPoint(Bi.origin) === false && (Bi.intersectSphere(oa, Eh) === null || Bi.origin.distanceToSquared(Eh) > (e.far - e.near) ** 2)) && (Th.copy(r).invert(), Bi.copy(e.ray).applyMatrix4(Th), !(n.boundingBox !== null && Bi.intersectsBox(
      n.boundingBox) === false) && this._computeIntersections(e, t, Bi)));
    }
    _computeIntersections(e, t, n) {
      let s, r = this.geometry, a = this.material, o = r.index, c = r.attributes.position, l = r.attributes.uv, h = r.attributes.uv1, d = r.attributes.normal, u = r.groups, f = r.drawRange;
      if (o !== null) if (Array.isArray(a)) for (let g = 0, y = u.length; g < y; g++) {
        let m = u[g], p = a[m.materialIndex], E = Math.max(m.start, f.start), P = Math.min(o.count, Math.min(m.start + m.count, f.start + f.count));
        for (let v = E, S = P; v < S; v += 3) {
          let w = o.getX(v), I = o.getX(v + 1), _ = o.getX(v + 2);
          s = fa(this, p, e, n, l, h, d, w, I, _), s && (s.faceIndex = Math.floor(v / 3), s.face.materialIndex = m.materialIndex, t.push(s));
        }
      }
      else {
        let g = Math.max(0, f.start), y = Math.min(o.count, f.start + f.count);
        for (let m = g, p = y; m < p; m += 3) {
          let E = o.getX(m), P = o.getX(m + 1), v = o.getX(m + 2);
          s = fa(this, a, e, n, l, h, d, E, P, v), s && (s.faceIndex = Math.floor(m / 3), t.push(s));
        }
      }
      else if (c !== void 0) if (Array.isArray(a)) for (let g = 0, y = u.length; g < y; g++) {
        let m = u[g], p = a[m.materialIndex], E = Math.max(m.start, f.start), P = Math.min(c.count, Math.min(m.start + m.count, f.start + f.count));
        for (let v = E, S = P; v < S; v += 3) {
          let w = v, I = v + 1, _ = v + 2;
          s = fa(this, p, e, n, l, h, d, w, I, _), s && (s.faceIndex = Math.floor(v / 3), s.face.materialIndex = m.materialIndex, t.push(s));
        }
      }
      else {
        let g = Math.max(0, f.start), y = Math.min(c.count, f.start + f.count);
        for (let m = g, p = y; m < p; m += 3) {
          let E = m, P = m + 1, v = m + 2;
          s = fa(this, a, e, n, l, h, d, E, P, v), s && (s.faceIndex = Math.floor(m / 3), t.push(s));
        }
      }
    }
  };
  function nf(i, e, t, n, s, r, a, o) {
    let c;
    if (e.side === en ? c = n.intersectTriangle(a, r, s, true, o) : c = n.intersectTriangle(s, r, a, e.side === wi, o), c === null) return null;
    da.copy(o), da.applyMatrix4(i.matrixWorld);
    let l = t.ray.origin.distanceTo(da);
    return l < t.near || l > t.far ? null : { distance: l, point: da.clone(), object: i };
  }
  function fa(i, e, t, n, s, r, a, o, c, l) {
    i.getVertexPosition(o, la), i.getVertexPosition(c, ca), i.getVertexPosition(l, ha);
    let h = nf(i, e, t, n, la, ca, ha, Ah);
    if (h) {
      let d = new $();
      gi.getBarycoord(Ah, la, ca, ha, d), s && (h.uv = gi.getInterpolatedAttribute(s, o, c, l, d, new Ze())), r && (h.uv1 = gi.getInterpolatedAttribute(r, o, c, l, d, new Ze())), a && (h.normal = gi.getInterpolatedAttribute(a, o, c, l, d, new $()), h.normal.dot(n.direction) > 0 && h.normal.multiplyScalar(-1));
      let u = { a: o, b: c, c: l, normal: new $(), materialIndex: 0 };
      gi.getNormal(la, ca, ha, u.normal), h.face = u, h.barycoord = d;
    }
    return h;
  }
  var Na = class extends jt {
    constructor(e = null, t = 1, n = 1, s, r, a, o, c, l = Bt, h = Bt, d, u) {
      super(null, a, o, c, l, h, s, r, d, u), this.isDataTexture = true, this.image = { data: e, width: t, height: n }, this.generateMipmaps = false, this.flipY = false, this.unpackAlignment = 1;
    }
  };
  var ki = new Vi(), sf = new Ze(0.5, 0.5), pa = new $(), Ss = class {
    constructor(e = new Pn(), t = new Pn(), n = new Pn(), s = new Pn(), r = new Pn(), a = new Pn()) {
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
    setFromProjectionMatrix(e, t = In, n = false) {
      let s = this.planes, r = e.elements, a = r[0], o = r[1], c = r[2], l = r[3], h = r[4], d = r[5], u = r[6], f = r[7], g = r[8], y = r[9], m = r[10], p = r[11], E = r[12], P = r[13], v = r[14], S = r[15];
      if (s[0].setComponents(l - a, f - h, p - g, S - E).normalize(), s[1].setComponents(l + a, f + h, p + g, S + E).normalize(), s[2].setComponents(l + o, f + d, p + y, S + P).normalize(), s[3].setComponents(l - o, f - d, p - y, S - P).normalize(), n) s[4].setComponents(c, u, m, v).normalize(), s[5].setComponents(l - c, f - u, p - m, S - v).normalize();
      else if (s[4].setComponents(l - c, f - u, p - m, S - v).normalize(), t === In) s[5].setComponents(l + c, f + u, p + m, S + v).normalize();
      else if (t === vs) s[5].setComponents(c, u, m, v).normalize();
      else throw new Error("THREE.Frustum.setFromProjectionMatrix(): Invalid coordinate system: " + t);
      return this;
    }
    intersectsObject(e) {
      if (e.boundingSphere !== void 0) e.boundingSphere === null && e.computeBoundingSphere(), ki.copy(e.boundingSphere).applyMatrix4(e.matrixWorld);
      else {
        let t = e.geometry;
        t.boundingSphere === null && t.computeBoundingSphere(), ki.copy(t.boundingSphere).applyMatrix4(e.matrixWorld);
      }
      return this.intersectsSphere(ki);
    }
    intersectsSprite(e) {
      ki.center.set(0, 0, 0);
      let t = sf.distanceTo(e.center);
      return ki.radius = 0.7071067811865476 + t, ki.applyMatrix4(e.matrixWorld), this.intersectsSphere(ki);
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
        if (pa.x = s.normal.x > 0 ? e.max.x : e.min.x, pa.y = s.normal.y > 0 ? e.max.y : e.min.y, pa.z = s.normal.z > 0 ? e.max.z : e.min.z, s.distanceToPoint(pa) < 0) return false;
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
  var ws = class extends vi {
    constructor(e) {
      super(), this.isPointsMaterial = true, this.type = "PointsMaterial", this.color = new Ve(16777215), this.map = null, this.alphaMap = null, this.size = 1, this.sizeAttenuation = true, this.fog = true, this.setValues(e);
    }
    copy(e) {
      return super.copy(e), this.color.copy(e.color), this.map = e.map, this.alphaMap = e.alphaMap, this.size = e.size, this.sizeAttenuation = e.sizeAttenuation, this.fog = e.fog, this;
    }
  }, Ch = new vt(), Vl = new lr(), ma = new Vi(), ga = new $(), Ts = class extends Vt {
    constructor(e = new Pt(), t = new ws()) {
      super(), this.isPoints = true, this.type = "Points", this.geometry = e, this.material = t, this.morphTargetDictionary = void 0, this.morphTargetInfluences = void 0, this.updateMorphTargets();
    }
    copy(e, t) {
      return super.copy(e, t), this.material = Array.isArray(e.material) ? e.material.slice() : e.material, this.geometry = e.geometry, this;
    }
    intersectsFrustum(e) {
      return e.intersectsObject(this);
    }
    raycast(e, t) {
      let n = this.geometry, s = this.matrixWorld, r = e.params.Points.threshold, a = n.drawRange;
      if (n.boundingSphere === null && n.computeBoundingSphere(), ma.copy(n.boundingSphere), ma.applyMatrix4(s), ma.radius += r, e.ray.intersectsSphere(ma) === false) return;
      Ch.copy(s).invert(), Vl.copy(e.ray).applyMatrix4(Ch);
      let o = r / ((this.scale.x + this.scale.y + this.scale.z) / 3), c = o * o, l = n.index, d = n.attributes.position;
      if (l !== null) {
        let u = Math.max(0, a.start), f = Math.min(l.count, a.start + a.count);
        for (let g = u, y = f; g < y; g++) {
          let m = l.getX(g);
          ga.fromBufferAttribute(d, m), Rh(ga, m, c, s, e, t, this);
        }
      } else {
        let u = Math.max(0, a.start), f = Math.min(d.count, a.start + a.count);
        for (let g = u, y = f; g < y; g++) ga.fromBufferAttribute(d, g), Rh(ga, g, c, s, e, t, this);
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
  function Rh(i, e, t, n, s, r, a) {
    let o = Vl.distanceSqToPoint(i);
    if (o < t) {
      let c = new $();
      Vl.closestPointToPoint(i, c), c.applyMatrix4(n);
      let l = s.ray.origin.distanceTo(c);
      if (l < s.near || l > s.far) return;
      r.push({ distance: l, distanceToRay: Math.sqrt(o), point: c, index: e, face: null, faceIndex: null, barycoord: null, object: a });
    }
  }
  var cr = class extends jt {
    constructor(e = [], t = Ti, n, s, r, a, o, c, l, h) {
      super(e, t, n, s, r, a, o, c, l, h), this.isCubeTexture = true, this.flipY = false;
    }
    get images() {
      return this.image;
    }
    set images(e) {
      this.image = e;
    }
  }, Gi = class extends jt {
    constructor(e, t, n, s, r, a, o, c, l) {
      super(e, t, n, s, r, a, o, c, l), this.isCanvasTexture = true, this.needsUpdate = true;
    }
  };
  var yi = class extends jt {
    constructor(e, t, n = Dn, s, r, a, o = Bt, c = Bt, l, h = Hn, d = 1) {
      if (h !== Hn && h !== Ai) throw new Error("THREE.DepthTexture: format must be either THREE.DepthFormat or THREE.DepthStencilFormat");
      let u = { width: e, height: t, depth: d };
      super(u, s, r, a, o, c, h, n, l), this.isDepthTexture = true, this.flipY = false, this.generateMipmaps = false, this.compareFunction = null;
    }
    copy(e) {
      return super.copy(e), this.source = new bs(Object.assign({}, e.image)), this.compareFunction = e.compareFunction, this;
    }
    toJSON(e) {
      let t = super.toJSON(e);
      return t.compareFunction = this.compareFunction, t;
    }
  }, Ua = class extends yi {
    constructor(e, t = Dn, n = Ti, s, r, a = Bt, o = Bt, c, l = Hn) {
      let h = { width: e, height: e, depth: 1 }, d = [h, h, h, h, h, h];
      super(e, e, t, n, s, r, a, o, c, l), this.image = d, this.isCubeDepthTexture = true, this.isCubeTexture = true;
    }
    get images() {
      return this.image;
    }
    set images(e) {
      this.image = e;
    }
  }, hr = class extends jt {
    constructor(e = null) {
      super(), this.sourceTexture = e, this.isExternalTexture = true;
    }
    copy(e) {
      return super.copy(e), this.sourceTexture = e.sourceTexture, this;
    }
  }, gn = class i extends Pt {
    constructor(e = 1, t = 1, n = 1, s = 1, r = 1, a = 1) {
      super(), this.type = "BoxGeometry", this.parameters = { width: e, height: t, depth: n, widthSegments: s, heightSegments: r, depthSegments: a };
      let o = this;
      s = Math.floor(s), r = Math.floor(r), a = Math.floor(a);
      let c = [], l = [], h = [], d = [], u = 0, f = 0;
      g("z", "y", "x", -1, -1, n, t, e, a, r, 0), g("z", "y", "x", 1, -1, n, t, -e, a, r, 1), g("x", "z", "y", 1, 1, e, n, t, s, a, 2), g("x", "z", "y", 1, -1, e, n, -t, s, a, 3), g("x", "y", "z", 1, -1, e, t, n, s, r, 4), g("x", "y", "z", -1, -1, e, t, -n, s, r, 5), this.setIndex(c), this.setAttribute("position", new rt(l, 3)), this.setAttribute("normal", new rt(h, 3)), this.setAttribute("uv", new rt(
      d, 2));
      function g(y, m, p, E, P, v, S, w, I, _, C) {
        let N = v / I, G = S / _, W = v / 2, Y = S / 2, U = w / 2, D = I + 1, F = _ + 1, H = 0, ie = 0, Z = new $();
        for (let ae = 0; ae < F; ae++) {
          let le = ae * G - Y;
          for (let me = 0; me < D; me++) {
            let _e = me * N - W;
            Z[y] = _e * E, Z[m] = le * P, Z[p] = U, l.push(Z.x, Z.y, Z.z), Z[y] = 0, Z[m] = 0, Z[p] = w > 0 ? 1 : -1, h.push(Z.x, Z.y, Z.z), d.push(me / I), d.push(1 - ae / _), H += 1;
          }
        }
        for (let ae = 0; ae < _; ae++) for (let le = 0; le < I; le++) {
          let me = u + le + D * ae, _e = u + le + D * (ae + 1), re = u + (le + 1) + D * (ae + 1), ee = u + (le + 1) + D * ae;
          c.push(me, _e, ee), c.push(_e, re, ee), ie += 6;
        }
        o.addGroup(f, ie, C), f += ie, u += H;
      }
    }
    copy(e) {
      return super.copy(e), this.parameters = Object.assign({}, e.parameters), this;
    }
    static fromJSON(e) {
      return new i(e.width, e.height, e.depth, e.widthSegments, e.heightSegments, e.depthSegments);
    }
  };
  var Hi = class i extends Pt {
    constructor(e = 1, t = 1, n = 1, s = 32, r = 1, a = false, o = 0, c = Math.PI * 2) {
      super(), this.type = "CylinderGeometry", this.parameters = { radiusTop: e, radiusBottom: t, height: n, radialSegments: s, heightSegments: r, openEnded: a, thetaStart: o, thetaLength: c };
      let l = this;
      s = Math.floor(s), r = Math.floor(r);
      let h = [], d = [], u = [], f = [], g = 0, y = [], m = n / 2, p = 0;
      E(), a === false && (e > 0 && P(true), t > 0 && P(false)), this.setIndex(h), this.setAttribute("position", new rt(d, 3)), this.setAttribute("normal", new rt(u, 3)), this.setAttribute("uv", new rt(f, 2));
      function E() {
        let v = new $(), S = new $(), w = 0, I = (t - e) / n;
        for (let _ = 0; _ <= r; _++) {
          let C = [], N = _ / r, G = N * (t - e) + e;
          for (let W = 0; W <= s; W++) {
            let Y = W / s, U = Y * c + o, D = Math.sin(U), F = Math.cos(U);
            S.x = G * D, S.y = -N * n + m, S.z = G * F, d.push(S.x, S.y, S.z), v.set(D, I, F).normalize(), u.push(v.x, v.y, v.z), f.push(Y, 1 - N), C.push(g++);
          }
          y.push(C);
        }
        for (let _ = 0; _ < s; _++) for (let C = 0; C < r; C++) {
          let N = y[C][_], G = y[C + 1][_], W = y[C + 1][_ + 1], Y = y[C][_ + 1];
          (e > 0 || C !== 0) && (h.push(N, G, Y), w += 3), (t > 0 || C !== r - 1) && (h.push(G, W, Y), w += 3);
        }
        l.addGroup(p, w, 0), p += w;
      }
      function P(v) {
        let S = g, w = new Ze(), I = new $(), _ = 0, C = v === true ? e : t, N = v === true ? 1 : -1;
        for (let W = 1; W <= s; W++) d.push(0, m * N, 0), u.push(0, N, 0), f.push(0.5, 0.5), g++;
        let G = g;
        for (let W = 0; W <= s; W++) {
          let U = W / s * c + o, D = Math.cos(U), F = Math.sin(U);
          I.x = C * F, I.y = m * N, I.z = C * D, d.push(I.x, I.y, I.z), u.push(0, N, 0), w.x = D * 0.5 + 0.5, w.y = F * 0.5 * N + 0.5, f.push(w.x, w.y), g++;
        }
        for (let W = 0; W < s; W++) {
          let Y = S + W, U = G + W;
          v === true ? h.push(U, U + 1, Y) : h.push(U + 1, U, Y), _ += 3;
        }
        l.addGroup(p, _, v === true ? 1 : 2), p += _;
      }
    }
    copy(e) {
      return super.copy(e), this.parameters = Object.assign({}, e.parameters), this;
    }
    static fromJSON(e) {
      return new i(e.radiusTop, e.radiusBottom, e.height, e.radialSegments, e.heightSegments, e.openEnded, e.thetaStart, e.thetaLength);
    }
  };
  var Gt = class i extends Pt {
    constructor(e = 1, t = 1, n = 1, s = 1) {
      super(), this.type = "PlaneGeometry", this.parameters = { width: e, height: t, widthSegments: n, heightSegments: s };
      let r = e / 2, a = t / 2, o = Math.floor(n), c = Math.floor(s), l = o + 1, h = c + 1, d = e / o, u = t / c, f = [], g = [], y = [], m = [];
      for (let p = 0; p < h; p++) {
        let E = p * u - a;
        for (let P = 0; P < l; P++) {
          let v = P * d - r;
          g.push(v, -E, 0), y.push(0, 0, 1), m.push(P / o), m.push(1 - p / c);
        }
      }
      for (let p = 0; p < c; p++) for (let E = 0; E < o; E++) {
        let P = E + l * p, v = E + l * (p + 1), S = E + 1 + l * (p + 1), w = E + 1 + l * p;
        f.push(P, v, w), f.push(v, S, w);
      }
      this.setIndex(f), this.setAttribute("position", new rt(g, 3)), this.setAttribute("normal", new rt(y, 3)), this.setAttribute("uv", new rt(m, 2));
    }
    copy(e) {
      return super.copy(e), this.parameters = Object.assign({}, e.parameters), this;
    }
    static fromJSON(e) {
      return new i(e.width, e.height, e.widthSegments, e.heightSegments);
    }
  };
  var ur = class i extends Pt {
    constructor(e = 1, t = 0.4, n = 12, s = 48, r = Math.PI * 2, a = 0, o = Math.PI * 2) {
      super(), this.type = "TorusGeometry", this.parameters = { radius: e, tube: t, radialSegments: n, tubularSegments: s, arc: r, thetaStart: a, thetaLength: o }, n = Math.floor(n), s = Math.floor(s);
      let c = [], l = [], h = [], d = [], u = new $(), f = new $(), g = new $();
      for (let y = 0; y <= n; y++) {
        let m = a + y / n * o;
        for (let p = 0; p <= s; p++) {
          let E = p / s * r;
          f.x = (e + t * Math.cos(m)) * Math.cos(E), f.y = (e + t * Math.cos(m)) * Math.sin(E), f.z = t * Math.sin(m), l.push(f.x, f.y, f.z), u.x = e * Math.cos(E), u.y = e * Math.sin(E), g.subVectors(f, u).normalize(), h.push(g.x, g.y, g.z), d.push(p / s), d.push(y / n);
        }
      }
      for (let y = 1; y <= n; y++) for (let m = 1; m <= s; m++) {
        let p = (s + 1) * y + m - 1, E = (s + 1) * (y - 1) + m - 1, P = (s + 1) * (y - 1) + m, v = (s + 1) * y + m;
        c.push(p, E, v), c.push(E, P, v);
      }
      this.setIndex(c), this.setAttribute("position", new rt(l, 3)), this.setAttribute("normal", new rt(h, 3)), this.setAttribute("uv", new rt(d, 2));
    }
    copy(e) {
      return super.copy(e), this.parameters = Object.assign({}, e.parameters), this;
    }
    static fromJSON(e) {
      return new i(e.radius, e.tube, e.radialSegments, e.tubularSegments, e.arc, e.thetaStart, e.thetaLength);
    }
  };
  function qi(i) {
    let e = {};
    for (let t in i) {
      e[t] = {};
      for (let n in i[t]) {
        let s = i[t][n];
        if (Ph(s)) s.isRenderTargetTexture ? (Fe("UniformsUtils: Textures of render targets cannot be cloned via cloneUniforms() or mergeUniforms()."), e[t][n] = null) : e[t][n] = s.clone();
        else if (Array.isArray(s)) if (Ph(s[0])) {
          let r = [];
          for (let a = 0, o = s.length; a < o; a++) r[a] = s[a].clone();
          e[t][n] = r;
        } else e[t][n] = s.slice();
        else e[t][n] = s;
      }
    }
    return e;
  }
  function $t(i) {
    let e = {};
    for (let t = 0; t < i.length; t++) {
      let n = qi(i[t]);
      for (let s in n) e[s] = n[s];
    }
    return e;
  }
  function Ph(i) {
    return i && (i.isColor || i.isMatrix3 || i.isMatrix4 || i.isVector2 || i.isVector3 || i.isVector4 || i.isTexture || i.isQuaternion);
  }
  function rf(i) {
    let e = [];
    for (let t = 0; t < i.length; t++) e.push(i[t].clone());
    return e;
  }
  function mc(i) {
    let e = i.getRenderTarget();
    return e === null ? i.outputColorSpace : e.isXRRenderTarget === true ? e.texture.colorSpace : qe.workingColorSpace;
  }
  var bu = { clone: qi, merge: $t }, af = `void main() {
	gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`, of = `void main() {
	gl_FragColor = vec4( 1.0, 0.0, 0.0, 1.0 );
}`, Lt = class extends vi {
    constructor(e) {
      super(), this.isShaderMaterial = true, this.type = "ShaderMaterial", this.defines = {}, this.uniforms = {}, this.uniformsGroups = [], this.vertexShader = af, this.fragmentShader = of, this.linewidth = 1, this.wireframe = false, this.wireframeLinewidth = 1, this.fog = false, this.lights = false, this.clipping = false, this.forceSinglePass = true, this.extensions = { clipCullDistance: false, multiDraw: false },
      this.defaultAttributeValues = { color: [1, 1, 1], uv: [0, 0], uv1: [0, 0] }, this.index0AttributeName = void 0, this.uniformsNeedUpdate = false, this.glslVersion = null, e !== void 0 && this.setValues(e);
    }
    copy(e) {
      return super.copy(e), this.fragmentShader = e.fragmentShader, this.vertexShader = e.vertexShader, this.uniforms = qi(e.uniforms), this.uniformsGroups = rf(e.uniformsGroups), this.defines = Object.assign({}, e.defines), this.wireframe = e.wireframe, this.wireframeLinewidth = e.wireframeLinewidth, this.fog = e.fog, this.lights = e.lights, this.clipping = e.clipping, this.extensions = Object.assign(
      {}, e.extensions), this.glslVersion = e.glslVersion, this.defaultAttributeValues = Object.assign({}, e.defaultAttributeValues), this.index0AttributeName = e.index0AttributeName, this.uniformsNeedUpdate = e.uniformsNeedUpdate, this;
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
    fromJSON(e, t) {
      if (super.fromJSON(e, t), e.uniforms !== void 0) for (let n in e.uniforms) {
        let s = e.uniforms[n];
        switch (this.uniforms[n] = {}, s.type) {
          case "t":
            this.uniforms[n].value = t[s.value] || null;
            break;
          case "c":
            this.uniforms[n].value = new Ve().setHex(s.value);
            break;
          case "v2":
            this.uniforms[n].value = new Ze().fromArray(s.value);
            break;
          case "v3":
            this.uniforms[n].value = new $().fromArray(s.value);
            break;
          case "v4":
            this.uniforms[n].value = new yt().fromArray(s.value);
            break;
          case "m3":
            this.uniforms[n].value = new Be().fromArray(s.value);
            break;
          case "m4":
            this.uniforms[n].value = new vt().fromArray(s.value);
            break;
          default:
            this.uniforms[n].value = s.value;
        }
      }
      if (e.defines !== void 0 && (this.defines = e.defines), e.vertexShader !== void 0 && (this.vertexShader = e.vertexShader), e.fragmentShader !== void 0 && (this.fragmentShader = e.fragmentShader), e.glslVersion !== void 0 && (this.glslVersion = e.glslVersion), e.extensions !== void 0) for (let n in e.extensions) this.extensions[n] = e.extensions[n];
      return e.lights !== void 0 && (this.lights = e.lights), e.clipping !== void 0 && (this.clipping = e.clipping), this;
    }
  }, Fa = class extends Lt {
    constructor(e) {
      super(e), this.isRawShaderMaterial = true, this.type = "RawShaderMaterial";
    }
  };
  var Oa = class extends vi {
    constructor(e) {
      super(), this.isMeshDepthMaterial = true, this.type = "MeshDepthMaterial", this.depthPacking = au, this.map = null, this.alphaMap = null, this.displacementMap = null, this.displacementScale = 1, this.displacementBias = 0, this.wireframe = false, this.wireframeLinewidth = 1, this.setValues(e);
    }
    copy(e) {
      return super.copy(e), this.depthPacking = e.depthPacking, this.map = e.map, this.alphaMap = e.alphaMap, this.displacementMap = e.displacementMap, this.displacementScale = e.displacementScale, this.displacementBias = e.displacementBias, this.wireframe = e.wireframe, this.wireframeLinewidth = e.wireframeLinewidth, this;
    }
  }, Ba = class extends vi {
    constructor(e) {
      super(), this.isMeshDistanceMaterial = true, this.type = "MeshDistanceMaterial", this.map = null, this.alphaMap = null, this.displacementMap = null, this.displacementScale = 1, this.displacementBias = 0, this.setValues(e);
    }
    copy(e) {
      return super.copy(e), this.map = e.map, this.alphaMap = e.alphaMap, this.displacementMap = e.displacementMap, this.displacementScale = e.displacementScale, this.displacementBias = e.displacementBias, this;
    }
  };
  function fs(i, e) {
    return !i || i.constructor === e ? i : typeof e.BYTES_PER_ELEMENT == "number" ? new e(i) : Array.prototype.slice.call(i);
  }
  function Ul(i) {
    return i !== void 0 && i.inTangents !== void 0 && i.outTangents !== void 0;
  }
  var bi = class {
    constructor(e, t, n, s) {
      this.parameterPositions = e, this._cachedIndex = 0, this.resultBuffer = s !== void 0 ? s : new t.constructor(n), this.sampleValues = t, this.valueSize = n, this.settings = null, this.DefaultSettings_ = {};
    }
    evaluate(e) {
      let t = this.parameterPositions, n = this._cachedIndex, s = t[n], r = t[n - 1];
      e: {
        t: {
          let a;
          n: {
            i: if (!(e < s)) {
              for (let o = n + 2; ; ) {
                if (s === void 0) {
                  if (e < r) break i;
                  return n = t.length, this._cachedIndex = n, this.copySampleValue_(n - 1);
                }
                if (n === o) break;
                if (r = s, s = t[++n], e < s) break t;
              }
              a = t.length;
              break n;
            }
            if (!(e >= r)) {
              let o = t[1];
              e < o && (n = 2, r = o);
              for (let c = n - 2; ; ) {
                if (r === void 0) return this._cachedIndex = 0, this.copySampleValue_(0);
                if (n === c) break;
                if (s = r, r = t[--n - 1], e >= r) break t;
              }
              a = n, n = 0;
              break n;
            }
            break e;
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
      throw new Error("THREE.Interpolant: Call to abstract method.");
    }
    intervalChanged_() {
    }
  }, ka = class extends bi {
    constructor(e, t, n, s) {
      super(e, t, n, s), this._weightPrev = -0, this._offsetPrev = -0, this._weightNext = -0, this._offsetNext = -0, this.DefaultSettings_ = { endingStart: Bl, endingEnd: Bl };
    }
    intervalChanged_(e, t, n) {
      let s = this.parameterPositions, r = e - 2, a = e + 1, o = s[r], c = s[a];
      if (o === void 0) switch (this.getSettings_().endingStart) {
        case kl:
          r = e, o = 2 * t - n;
          break;
        case zl:
          r = s.length - 2, o = t + s[r] - s[r + 1];
          break;
        default:
          r = e, o = n;
      }
      if (c === void 0) switch (this.getSettings_().endingEnd) {
        case kl:
          a = e, c = 2 * n - t;
          break;
        case zl:
          a = 1, c = n + s[1] - s[0];
          break;
        default:
          a = e - 1, c = t;
      }
      let l = (n - t) * 0.5, h = this.valueSize;
      this._weightPrev = l / (t - o), this._weightNext = l / (c - n), this._offsetPrev = r * h, this._offsetNext = a * h;
    }
    interpolate_(e, t, n, s) {
      let r = this.resultBuffer, a = this.sampleValues, o = this.valueSize, c = e * o, l = c - o, h = this._offsetPrev, d = this._offsetNext, u = this._weightPrev, f = this._weightNext, g = (n - t) / (s - t), y = g * g, m = y * g, p = -u * m + 2 * u * y - u * g, E = (1 + u) * m + (-1.5 - 2 * u) * y + (-0.5 + u) * g + 1, P = (-1 - f) * m + (1.5 + f) * y + 0.5 * g, v = f * m - f * y;
      for (let S = 0; S !== o; ++S) r[S] = p * a[h + S] + E * a[l + S] + P * a[c + S] + v * a[d + S];
      return r;
    }
  }, za = class extends bi {
    constructor(e, t, n, s) {
      super(e, t, n, s);
    }
    interpolate_(e, t, n, s) {
      let r = this.resultBuffer, a = this.sampleValues, o = this.valueSize, c = e * o, l = c - o, h = (n - t) / (s - t), d = 1 - h;
      for (let u = 0; u !== o; ++u) r[u] = a[l + u] * d + a[c + u] * h;
      return r;
    }
  }, Va = class extends bi {
    constructor(e, t, n, s) {
      super(e, t, n, s);
    }
    interpolate_(e) {
      return this.copySampleValue_(e - 1);
    }
  }, Ga = class extends bi {
    interpolate_(e, t, n, s) {
      let r = this.resultBuffer, a = this.sampleValues, o = this.valueSize, c = e * o, l = c - o, h = this.inTangents, d = this.outTangents;
      if (!h || !d) {
        let g = (n - t) / (s - t), y = 1 - g;
        for (let m = 0; m !== o; ++m) r[m] = a[l + m] * y + a[c + m] * g;
        return r;
      }
      let u = o * 2, f = e - 1;
      for (let g = 0; g !== o; ++g) {
        let y = a[l + g], m = a[c + g], p = f * u + g * 2, E = d[p], P = d[p + 1], v = e * u + g * 2, S = h[v], w = h[v + 1], I = cf(n, t, E, S, s);
        r[g] = Mu(I, y, P, w, m);
      }
      return r;
    }
  };
  function Mu(i, e, t, n, s) {
    let r = 1 - i;
    return r * r * r * e + 3 * r * r * i * t + 3 * r * i * i * n + i * i * i * s;
  }
  function lf(i, e, t, n, s) {
    let r = 1 - i;
    return 3 * r * r * (t - e) + 6 * r * i * (n - t) + 3 * i * i * (s - n);
  }
  function cf(i, e, t, n, s) {
    let r = (i - e) / (s - e);
    for (let a = 0; a < 8; a++) {
      let o = Mu(r, e, t, n, s) - i;
      if (Math.abs(o) < 1e-10) break;
      let c = lf(r, e, t, n, s);
      if (Math.abs(c) < 1e-10) break;
      r = Math.max(0, Math.min(1, r - o / c));
    }
    return r;
  }
  var dn = class {
    constructor(e, t, n, s) {
      if (e === void 0) throw new Error("THREE.KeyframeTrack: track name is undefined");
      if (t === void 0 || t.length === 0) throw new Error("THREE.KeyframeTrack: no keyframes in track named " + e);
      this.name = e, this.times = fs(t, this.TimeBufferType), this.values = fs(n, this.ValueBufferType), this.setInterpolation(s || this.DefaultInterpolation);
    }
    static toJSON(e) {
      let t = e.constructor, n;
      if (t.toJSON !== this.toJSON) n = t.toJSON(e);
      else {
        n = { name: e.name, times: fs(e.times, Array), values: fs(e.values, Array) };
        let s = e.getInterpolation();
        s !== e.DefaultInterpolation && (n.interpolation = s), Ul(e.settings) && (n.settings = { inTangents: fs(e.settings.inTangents, Array), outTangents: fs(e.settings.outTangents, Array) });
      }
      return n.type = e.ValueTypeName, n;
    }
    InterpolantFactoryMethodDiscrete(e) {
      return new Va(this.times, this.values, this.getValueSize(), e);
    }
    InterpolantFactoryMethodLinear(e) {
      return new za(this.times, this.values, this.getValueSize(), e);
    }
    InterpolantFactoryMethodSmooth(e) {
      return new ka(this.times, this.values, this.getValueSize(), e);
    }
    InterpolantFactoryMethodBezier(e) {
      let t = new Ga(this.times, this.values, this.getValueSize(), e);
      return this.settings && (t.inTangents = this.settings.inTangents, t.outTangents = this.settings.outTangents), t;
    }
    setInterpolation(e) {
      let t;
      switch (e) {
        case js:
          t = this.InterpolantFactoryMethodDiscrete;
          break;
        case Ra:
          t = this.InterpolantFactoryMethodLinear;
          break;
        case va:
          t = this.InterpolantFactoryMethodSmooth;
          break;
        case Ol:
          t = this.InterpolantFactoryMethodBezier;
          break;
      }
      if (t === void 0) {
        let n = "unsupported interpolation for " + this.ValueTypeName + " keyframe track named " + this.name;
        if (this.createInterpolant === void 0) if (e !== this.DefaultInterpolation) this.setInterpolation(this.DefaultInterpolation);
        else throw new Error(n);
        return Fe("KeyframeTrack:", n), this;
      }
      return this.createInterpolant = t, this;
    }
    getInterpolation() {
      switch (this.createInterpolant) {
        case this.InterpolantFactoryMethodDiscrete:
          return js;
        case this.InterpolantFactoryMethodLinear:
          return Ra;
        case this.InterpolantFactoryMethodSmooth:
          return va;
        case this.InterpolantFactoryMethodBezier:
          return Ol;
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
        Ul(this.settings) && (Ih(this.settings.inTangents, e), Ih(this.settings.outTangents, e));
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
      t - Math.floor(t) !== 0 && (Oe("KeyframeTrack: Invalid value size in track.", this), e = false);
      let n = this.times, s = this.values, r = n.length;
      r === 0 && (Oe("KeyframeTrack: Track is empty.", this), e = false);
      let a = null;
      for (let o = 0; o !== r; o++) {
        let c = n[o];
        if (typeof c == "number" && isNaN(c)) {
          Oe("KeyframeTrack: Time is not a valid number.", this, o, c), e = false;
          break;
        }
        if (a !== null && a > c) {
          Oe("KeyframeTrack: Out of order keys.", this, o, c, a), e = false;
          break;
        }
        a = c;
      }
      if (s !== void 0 && Bd(s)) for (let o = 0, c = s.length; o !== c; ++o) {
        let l = s[o];
        if (isNaN(l)) {
          Oe("KeyframeTrack: Value is not a valid number.", this, o, l), e = false;
          break;
        }
      }
      return e;
    }
    optimize() {
      let e = this.times.slice(), t = this.values.slice(), n = this.getValueSize(), s = this.getInterpolation() === va, r = e.length - 1, a = 1;
      for (let o = 1; o < r; ++o) {
        let c = false, l = e[o], h = e[o + 1];
        if (l !== h && (o !== 1 || l !== e[0])) if (s) c = true;
        else {
          let d = o * n, u = d - n, f = d + n;
          for (let g = 0; g !== n; ++g) {
            let y = t[d + g];
            if (y !== t[u + g] || y !== t[f + g]) {
              c = true;
              break;
            }
          }
        }
        if (c) {
          if (o !== a) {
            e[a] = e[o];
            let d = o * n, u = a * n;
            for (let f = 0; f !== n; ++f) t[u + f] = t[d + f];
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
      return s.createInterpolant = this.createInterpolant, Ul(this.settings) && (s.settings = { inTangents: this.settings.inTangents.slice(), outTangents: this.settings.outTangents.slice() }), s;
    }
  };
  function Ih(i, e) {
    for (let t = 0, n = i.length; t !== n; t += 2) i[t] *= e;
  }
  dn.prototype.ValueTypeName = "";
  dn.prototype.TimeBufferType = Float32Array;
  dn.prototype.ValueBufferType = Float32Array;
  dn.prototype.DefaultInterpolation = Ra;
  var Mi = class extends dn {
    constructor(e, t, n) {
      super(e, t, n);
    }
  };
  Mi.prototype.ValueTypeName = "bool";
  Mi.prototype.ValueBufferType = Array;
  Mi.prototype.DefaultInterpolation = js;
  Mi.prototype.InterpolantFactoryMethodLinear = void 0;
  Mi.prototype.InterpolantFactoryMethodSmooth = void 0;
  var Ha = class extends dn {
    constructor(e, t, n, s) {
      super(e, t, n, s);
    }
  };
  Ha.prototype.ValueTypeName = "color";
  var Wa = class extends dn {
    constructor(e, t, n, s) {
      super(e, t, n, s);
    }
  };
  Wa.prototype.ValueTypeName = "number";
  var Xa = class extends bi {
    constructor(e, t, n, s) {
      super(e, t, n, s);
    }
    interpolate_(e, t, n, s) {
      let r = this.resultBuffer, a = this.sampleValues, o = this.valueSize, c = (n - t) / (s - t), l = e * o;
      for (let h = l + o; l !== h; l += 4) Kt.slerpFlat(r, 0, a, l - o, a, l, c);
      return r;
    }
  }, dr = class extends dn {
    constructor(e, t, n, s) {
      super(e, t, n, s);
    }
    InterpolantFactoryMethodLinear(e) {
      return new Xa(this.times, this.values, this.getValueSize(), e);
    }
  };
  dr.prototype.ValueTypeName = "quaternion";
  dr.prototype.InterpolantFactoryMethodSmooth = void 0;
  var Si = class extends dn {
    constructor(e, t, n) {
      super(e, t, n);
    }
  };
  Si.prototype.ValueTypeName = "string";
  Si.prototype.ValueBufferType = Array;
  Si.prototype.DefaultInterpolation = js;
  Si.prototype.InterpolantFactoryMethodLinear = void 0;
  Si.prototype.InterpolantFactoryMethodSmooth = void 0;
  var qa = class extends dn {
    constructor(e, t, n, s) {
      super(e, t, n, s);
    }
  };
  qa.prototype.ValueTypeName = "vector";
  var Ya = class {
    constructor(e, t, n) {
      let s = this, r = false, a = 0, o = 0, c, l = [];
      this.onStart = void 0, this.onLoad = e, this.onProgress = t, this.onError = n, this._abortController = null, this.itemStart = function(h) {
        o++, r === false && s.onStart !== void 0 && s.onStart(h, a, o), r = true;
      }, this.itemEnd = function(h) {
        a++, s.onProgress !== void 0 && s.onProgress(h, a, o), a === o && (r = false, s.onLoad !== void 0 && s.onLoad());
      }, this.itemError = function(h) {
        s.onError !== void 0 && s.onError(h);
      }, this.resolveURL = function(h) {
        return h = h.normalize("NFC"), c ? c(h) : h;
      }, this.setURLModifier = function(h) {
        return c = h, this;
      }, this.addHandler = function(h, d) {
        return l.push(h, d), this;
      }, this.removeHandler = function(h) {
        let d = l.indexOf(h);
        return d !== -1 && l.splice(d, 2), this;
      }, this.getHandler = function(h) {
        for (let d = 0, u = l.length; d < u; d += 2) {
          let f = l[d], g = l[d + 1];
          if (f.global && (f.lastIndex = 0), f.test(h)) return g;
        }
        return null;
      }, this.abort = function() {
        return this.abortController.abort(), this._abortController = null, this;
      };
    }
    get abortController() {
      return this._abortController || (this._abortController = new AbortController()), this._abortController;
    }
  }, Su = new Ya(), $a = class {
    constructor(e) {
      this.manager = e !== void 0 ? e : Su, this.crossOrigin = "anonymous", this.withCredentials = false, this.path = "", this.resourcePath = "", this.requestHeader = {}, typeof __THREE_DEVTOOLS__ < "u" && __THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe", { detail: this }));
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
  $a.DEFAULT_MATERIAL_NAME = "__DEFAULT";
  var fr = class extends Vt {
    constructor(e, t = 1) {
      super(), this.isLight = true, this.type = "Light", this.color = new Ve(e), this.intensity = t;
    }
    copy(e, t) {
      return super.copy(e, t), this.color.copy(e.color), this.intensity = e.intensity, this;
    }
    toJSON(e) {
      let t = super.toJSON(e);
      return t.object.color = this.color.getHex(), t.object.intensity = this.intensity, t;
    }
  }, pr = class extends fr {
    constructor(e, t, n) {
      super(e, n), this.isHemisphereLight = true, this.type = "HemisphereLight", this.position.copy(Vt.DEFAULT_UP), this.updateMatrix(), this.groundColor = new Ve(t);
    }
    copy(e, t) {
      return super.copy(e, t), this.groundColor.copy(e.groundColor), this;
    }
    toJSON(e) {
      let t = super.toJSON(e);
      return t.object.groundColor = this.groundColor.getHex(), t;
    }
  }, Fl = new vt(), Lh = new $(), Dh = new $(), Za = class {
    constructor(e) {
      this.camera = e, this.intensity = 1, this.bias = 0, this.biasNode = null, this.normalBias = 0, this.radius = 1, this.blurSamples = 8, this.mapSize = new Ze(512, 512), this.mapType = an, this.map = null, this.mapPass = null, this.matrix = new vt(), this.autoUpdate = true, this.needsUpdate = false, this._frustum = new Ss(), this._frameExtents = new Ze(1, 1), this._viewportCount = 1, this._viewports =
      [new yt(0, 0, 1, 1)];
    }
    getViewportCount() {
      return this._viewportCount;
    }
    getCamera() {
      return this.camera;
    }
    getFrustum() {
      return this._frustum;
    }
    updateMatrices(e) {
      let t = this.camera;
      Lh.setFromMatrixPosition(e.matrixWorld), t.position.copy(Lh), Dh.setFromMatrixPosition(e.target.matrixWorld), t.lookAt(Dh), t.updateMatrixWorld(), this._updateMatrix(t, this.matrix, this._frustum);
    }
    _updateMatrix(e, t, n, s) {
      Fl.multiplyMatrices(e.projectionMatrix, e.matrixWorldInverse), n.setFromProjectionMatrix(Fl, e.coordinateSystem, e.reversedDepth);
      let r = this._frameExtents, a = s ? s.z / r.x : 1, o = s ? s.w / r.y : 1, c = s ? s.x / r.x : 0, l = s ? s.y / r.y : 0;
      e.coordinateSystem === vs || e.reversedDepth ? t.set(0.5 * a, 0, 0, 0.5 * a + c, 0, 0.5 * o, 0, 0.5 * o + l, 0, 0, 1, 0, 0, 0, 0, 1) : t.set(0.5 * a, 0, 0, 0.5 * a + c, 0, 0.5 * o, 0, 0.5 * o + l, 0, 0, 0.5, 0.5, 0, 0, 0, 1), t.multiply(Fl);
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
      return this.camera = e.camera.clone(), this.intensity = e.intensity, this.bias = e.bias, this.radius = e.radius, this.autoUpdate = e.autoUpdate, this.needsUpdate = e.needsUpdate, this.normalBias = e.normalBias, this.blurSamples = e.blurSamples, this.mapSize.copy(e.mapSize), this.biasNode = e.biasNode, this;
    }
    clone() {
      return new this.constructor().copy(this);
    }
    toJSON() {
      let e = {};
      return e.intensity = this.intensity, e.bias = this.bias, e.normalBias = this.normalBias, e.radius = this.radius, e.blurSamples = this.blurSamples, e.mapSize = this.mapSize.toArray(), e.camera = this.camera.toJSON(false).object, delete e.camera.matrix, e;
    }
  }, xa = new $(), _a = new Kt(), Vn = new $(), mr = class extends Vt {
    constructor() {
      super(), this.isCamera = true, this.type = "Camera", this.matrixWorldInverse = new vt(), this.projectionMatrix = new vt(), this.projectionMatrixInverse = new vt(), this.coordinateSystem = In, this._reversedDepth = false;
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
      super.updateMatrixWorld(e), this.matrixWorld.decompose(xa, _a, Vn), Vn.x === 1 && Vn.y === 1 && Vn.z === 1 ? this.matrixWorldInverse.copy(this.matrixWorld).invert() : this.matrixWorldInverse.compose(xa, _a, Vn.set(1, 1, 1)).invert();
    }
    updateWorldMatrix(e, t, n = false) {
      super.updateWorldMatrix(e, t, n), this.matrixWorld.decompose(xa, _a, Vn), Vn.x === 1 && Vn.y === 1 && Vn.z === 1 ? this.matrixWorldInverse.copy(this.matrixWorld).invert() : this.matrixWorldInverse.compose(xa, _a, Vn.set(1, 1, 1)).invert();
    }
    clone() {
      return new this.constructor().copy(this);
    }
  }, mi = new $(), Nh = new Ze(), Uh = new Ze(), Yt = class extends mr {
    constructor(e = 50, t = 1, n = 0.1, s = 2e3) {
      super(), this.isPerspectiveCamera = true, this.type = "PerspectiveCamera", this.fov = e, this.zoom = 1, this.near = n, this.far = s, this.focus = 10, this.aspect = t, this.view = null, this.filmGauge = 35, this.filmOffset = 0, this.updateProjectionMatrix();
    }
    copy(e, t) {
      return super.copy(e, t), this.fov = e.fov, this.zoom = e.zoom, this.near = e.near, this.far = e.far, this.focus = e.focus, this.aspect = e.aspect, this.view = e.view === null ? null : Object.assign({}, e.view), this.filmGauge = e.filmGauge, this.filmOffset = e.filmOffset, this;
    }
    setFocalLength(e) {
      let t = 0.5 * this.getFilmHeight() / e;
      this.fov = Pa * 2 * Math.atan(t), this.updateProjectionMatrix();
    }
    getFocalLength() {
      let e = Math.tan(pl * 0.5 * this.fov);
      return 0.5 * this.getFilmHeight() / e;
    }
    getEffectiveFOV() {
      return Pa * 2 * Math.atan(Math.tan(pl * 0.5 * this.fov) / this.zoom);
    }
    getFilmWidth() {
      return this.filmGauge * Math.min(this.aspect, 1);
    }
    getFilmHeight() {
      return this.filmGauge / Math.max(this.aspect, 1);
    }
    getViewBounds(e, t, n) {
      mi.set(-1, -1, 0.5).applyMatrix4(this.projectionMatrixInverse), t.set(mi.x, mi.y).multiplyScalar(-e / mi.z), mi.set(1, 1, 0.5).applyMatrix4(this.projectionMatrixInverse), n.set(mi.x, mi.y).multiplyScalar(-e / mi.z);
    }
    getViewSize(e, t) {
      return this.getViewBounds(e, Nh, Uh), t.subVectors(Uh, Nh);
    }
    setViewOffset(e, t, n, s, r, a) {
      this.aspect = e / t, this.view === null && (this.view = { enabled: true, fullWidth: 1, fullHeight: 1, offsetX: 0, offsetY: 0, width: 1, height: 1 }), this.view.enabled = true, this.view.fullWidth = e, this.view.fullHeight = t, this.view.offsetX = n, this.view.offsetY = s, this.view.width = r, this.view.height = a, this.updateProjectionMatrix();
    }
    clearViewOffset() {
      this.view !== null && (this.view.enabled = false), this.updateProjectionMatrix();
    }
    updateProjectionMatrix() {
      let e = this.near, t = e * Math.tan(pl * 0.5 * this.fov) / this.zoom, n = 2 * t, s = this.aspect * n, r = -0.5 * s, a = this.view;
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
  };
  var Es = class extends mr {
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
  }, Gl = class extends Za {
    constructor() {
      super(new Es(-5, 5, 5, -5, 0.5, 500)), this.isDirectionalLightShadow = true;
    }
  }, As = class extends fr {
    constructor(e, t) {
      super(e, t), this.isDirectionalLight = true, this.type = "DirectionalLight", this.position.copy(Vt.DEFAULT_UP), this.updateMatrix(), this.target = new Vt(), this.shadow = new Gl();
    }
    dispose() {
      super.dispose(), this.shadow.dispose();
    }
    copy(e) {
      return super.copy(e), this.target = e.target.clone(), this.shadow = e.shadow.clone(), this;
    }
    toJSON(e) {
      let t = super.toJSON(e);
      return t.object.shadow = this.shadow.toJSON(), t.object.target = this.target.uuid, t;
    }
  };
  var ps = -90, ms = 1, Ja = class extends Vt {
    constructor(e, t, n) {
      super(), this.type = "CubeCamera", this.renderTarget = n, this.coordinateSystem = null, this.activeMipmapLevel = 0;
      let s = new Yt(ps, ms, e, t);
      s.layers = this.layers, this.add(s);
      let r = new Yt(ps, ms, e, t);
      r.layers = this.layers, this.add(r);
      let a = new Yt(ps, ms, e, t);
      a.layers = this.layers, this.add(a);
      let o = new Yt(ps, ms, e, t);
      o.layers = this.layers, this.add(o);
      let c = new Yt(ps, ms, e, t);
      c.layers = this.layers, this.add(c);
      let l = new Yt(ps, ms, e, t);
      l.layers = this.layers, this.add(l);
    }
    updateCoordinateSystem() {
      let e = this.coordinateSystem, t = this.children.concat(), [n, s, r, a, o, c] = t;
      for (let l of t) this.remove(l);
      if (e === In) n.up.set(0, 1, 0), n.lookAt(1, 0, 0), s.up.set(0, 1, 0), s.lookAt(-1, 0, 0), r.up.set(0, 0, -1), r.lookAt(0, 1, 0), a.up.set(0, 0, 1), a.lookAt(0, -1, 0), o.up.set(0, 1, 0), o.lookAt(0, 0, 1), c.up.set(0, 1, 0), c.lookAt(0, 0, -1);
      else if (e === vs) n.up.set(0, -1, 0), n.lookAt(-1, 0, 0), s.up.set(0, -1, 0), s.lookAt(1, 0, 0), r.up.set(0, 0, 1), r.lookAt(0, 1, 0), a.up.set(0, 0, -1), a.lookAt(0, -1, 0), o.up.set(0, -1, 0), o.lookAt(0, 0, 1), c.up.set(0, -1, 0), c.lookAt(0, 0, -1);
      else throw new Error("THREE.CubeCamera.updateCoordinateSystem(): Invalid coordinate system: " + e);
      for (let l of t) this.add(l), l.updateMatrixWorld();
    }
    update(e, t) {
      this.parent === null && this.updateMatrixWorld();
      let { renderTarget: n, activeMipmapLevel: s } = this;
      this.coordinateSystem !== e.coordinateSystem && (this.coordinateSystem = e.coordinateSystem, this.updateCoordinateSystem());
      let [r, a, o, c, l, h] = this.children, d = e.getRenderTarget(), u = e.getActiveCubeFace(), f = e.getActiveMipmapLevel(), g = e.xr.enabled;
      e.xr.enabled = false;
      let y = n.texture.generateMipmaps;
      n.texture.generateMipmaps = false;
      let m = false;
      e.isWebGLRenderer === true ? m = e.state.buffers.depth.getReversed() : m = e.reversedDepthBuffer, e.setRenderTarget(n, 0, s), m && e.autoClear === false && e.clearDepth(), e.render(t, r), e.setRenderTarget(n, 1, s), m && e.autoClear === false && e.clearDepth(), e.render(t, a), e.setRenderTarget(n, 2, s), m && e.autoClear === false && e.clearDepth(), e.render(t, o), e.setRenderTarget(n, 3, s),
      m && e.autoClear === false && e.clearDepth(), e.render(t, c), e.setRenderTarget(n, 4, s), m && e.autoClear === false && e.clearDepth(), e.render(t, l), n.texture.generateMipmaps = y, e.setRenderTarget(n, 5, s), m && e.autoClear === false && e.clearDepth(), e.render(t, h), e.setRenderTarget(d, u, f), e.xr.enabled = g, n.texture.needsPMREMUpdate = true;
    }
  }, Ka = class extends Yt {
    constructor(e = []) {
      super(), this.isArrayCamera = true, this.isMultiViewCamera = false, this.cameras = e;
    }
  };
  var gc = "\\[\\]\\.:\\/", hf = new RegExp("[" + gc + "]", "g"), xc = "[^" + gc + "]", uf = "[^" + gc.replace("\\.", "") + "]", df = /((?:WC+[\/:])*)/.source.replace("WC", xc), ff = /(WCOD+)?/.source.replace("WCOD", uf), pf = /(?:\.(WC+)(?:\[(.+)\])?)?/.source.replace("WC", xc), mf = /\.(WC+)(?:\[(.+)\])?/.source.replace("WC", xc), gf = new RegExp("^" + df + ff + pf + mf + "$"), xf = ["material",
  "materials", "bones", "map"], Hl = class {
    constructor(e, t, n) {
      let s = n || gt.parseTrackName(t);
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
  }, gt = class i {
    constructor(e, t, n) {
      this.path = t, this.parsedPath = n || i.parseTrackName(t), this.node = i.findNode(e, this.parsedPath.nodeName), this.rootNode = e, this.getValue = this._getValue_unbound, this.setValue = this._setValue_unbound;
    }
    static create(e, t, n) {
      return e && e.isAnimationObjectGroup ? new i.Composite(e, t, n) : new i(e, t, n);
    }
    static sanitizeNodeName(e) {
      return e.replace(/\s/g, "_").replace(hf, "");
    }
    static parseTrackName(e) {
      let t = gf.exec(e);
      if (t === null) throw new Error("THREE.PropertyBinding: Cannot parse trackName: " + e);
      let n = { nodeName: t[2], objectName: t[3], objectIndex: t[4], propertyName: t[5], propertyIndex: t[6] }, s = n.nodeName && n.nodeName.lastIndexOf(".");
      if (s !== void 0 && s !== -1) {
        let r = n.nodeName.substring(s + 1);
        xf.indexOf(r) !== -1 && (n.nodeName = n.nodeName.substring(0, s), n.objectName = r);
      }
      if (n.propertyName === null || n.propertyName.length === 0) throw new Error("THREE.PropertyBinding: can not parse propertyName from trackName: " + e);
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
        Fe("PropertyBinding: No target node found for track: " + this.path + ".");
        return;
      }
      if (n) {
        let l = t.objectIndex;
        switch (n) {
          case "materials":
            if (!e.material) {
              Oe("PropertyBinding: Can not bind to material as node does not have a material.", this);
              return;
            }
            if (!e.material.materials) {
              Oe("PropertyBinding: Can not bind to material.materials as node.material does not have a materials array.", this);
              return;
            }
            e = e.material.materials;
            break;
          case "bones":
            if (!e.skeleton) {
              Oe("PropertyBinding: Can not bind to bones as node does not have a skeleton.", this);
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
              Oe("PropertyBinding: Can not bind to material as node does not have a material.", this);
              return;
            }
            if (!e.material.map) {
              Oe("PropertyBinding: Can not bind to material.map as node.material does not have a map.", this);
              return;
            }
            e = e.material.map;
            break;
          default:
            if (e[n] === void 0) {
              Oe("PropertyBinding: Can not bind to objectName of node undefined.", this);
              return;
            }
            e = e[n];
        }
        if (l !== void 0) {
          if (e[l] === void 0) {
            Oe("PropertyBinding: Trying to bind to objectIndex of objectName, but is undefined.", this, e);
            return;
          }
          e = e[l];
        }
      }
      let a = e[s];
      if (a === void 0) {
        let l = t.nodeName;
        Oe("PropertyBinding: Trying to update property for track: " + l + "." + s + " but it wasn't found.", e);
        return;
      }
      let o = this.Versioning.None;
      this.targetObject = e, e.isMaterial === true ? o = this.Versioning.NeedsUpdate : e.isObject3D === true && (o = this.Versioning.MatrixWorldNeedsUpdate);
      let c = this.BindingType.Direct;
      if (r !== void 0) {
        if (s === "morphTargetInfluences") {
          if (!e.geometry) {
            Oe("PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.", this);
            return;
          }
          if (!e.geometry.morphAttributes) {
            Oe("PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.morphAttributes.", this);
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
  gt.Composite = Hl;
  gt.prototype.BindingType = { Direct: 0, EntireArray: 1, ArrayElement: 2, HasFromToArray: 3 };
  gt.prototype.Versioning = { None: 0, NeedsUpdate: 1, MatrixWorldNeedsUpdate: 2 };
  gt.prototype.GetterByBindingType = [gt.prototype._getValue_direct, gt.prototype._getValue_array, gt.prototype._getValue_arrayElement, gt.prototype._getValue_toArray];
  gt.prototype.SetterByBindingTypeAndVersioning = [[gt.prototype._setValue_direct, gt.prototype._setValue_direct_setNeedsUpdate, gt.prototype._setValue_direct_setMatrixWorldNeedsUpdate], [gt.prototype._setValue_array, gt.prototype._setValue_array_setNeedsUpdate, gt.prototype._setValue_array_setMatrixWorldNeedsUpdate], [gt.prototype._setValue_arrayElement, gt.prototype._setValue_arrayElement_setNeedsUpdate,
  gt.prototype._setValue_arrayElement_setMatrixWorldNeedsUpdate], [gt.prototype._setValue_fromArray, gt.prototype._setValue_fromArray_setNeedsUpdate, gt.prototype._setValue_fromArray_setMatrixWorldNeedsUpdate]];
  var i1 = new Float32Array(1);
  var Wl = class i {
    static {
      i.prototype.isMatrix2 = true;
    }
    constructor(e, t, n, s) {
      this.elements = [1, 0, 0, 1], e !== void 0 && this.set(e, t, n, s);
    }
    identity() {
      return this.set(1, 0, 0, 1), this;
    }
    fromArray(e, t = 0) {
      for (let n = 0; n < 4; n++) this.elements[n] = e[n + t];
      return this;
    }
    set(e, t, n, s) {
      let r = this.elements;
      return r[0] = e, r[2] = t, r[1] = n, r[3] = s, this;
    }
  };
  function _c(i, e, t, n) {
    let s = _f(n);
    switch (t) {
      case cc:
        return i * e;
      case uc:
        return i * e / s.components * s.byteLength;
      case so:
        return i * e / s.components * s.byteLength;
      case Ci:
        return i * e * 2 / s.components * s.byteLength;
      case ro:
        return i * e * 2 / s.components * s.byteLength;
      case hc:
        return i * e * 3 / s.components * s.byteLength;
      case xn:
        return i * e * 4 / s.components * s.byteLength;
      case ao:
        return i * e * 4 / s.components * s.byteLength;
      case vr:
      case yr:
        return Math.floor((i + 3) / 4) * Math.floor((e + 3) / 4) * 8;
      case br:
      case Mr:
        return Math.floor((i + 3) / 4) * Math.floor((e + 3) / 4) * 16;
      case lo:
      case ho:
        return Math.max(i, 16) * Math.max(e, 8) / 4;
      case oo:
      case co:
        return Math.max(i, 8) * Math.max(e, 8) / 2;
      case uo:
      case fo:
      case mo:
      case go:
        return Math.floor((i + 3) / 4) * Math.floor((e + 3) / 4) * 8;
      case po:
      case Sr:
      case xo:
        return Math.floor((i + 3) / 4) * Math.floor((e + 3) / 4) * 16;
      case _o:
        return Math.floor((i + 3) / 4) * Math.floor((e + 3) / 4) * 16;
      case vo:
        return Math.floor((i + 4) / 5) * Math.floor((e + 3) / 4) * 16;
      case yo:
        return Math.floor((i + 4) / 5) * Math.floor((e + 4) / 5) * 16;
      case bo:
        return Math.floor((i + 5) / 6) * Math.floor((e + 4) / 5) * 16;
      case Mo:
        return Math.floor((i + 5) / 6) * Math.floor((e + 5) / 6) * 16;
      case So:
        return Math.floor((i + 7) / 8) * Math.floor((e + 4) / 5) * 16;
      case wo:
        return Math.floor((i + 7) / 8) * Math.floor((e + 5) / 6) * 16;
      case To:
        return Math.floor((i + 7) / 8) * Math.floor((e + 7) / 8) * 16;
      case Eo:
        return Math.floor((i + 9) / 10) * Math.floor((e + 4) / 5) * 16;
      case Ao:
        return Math.floor((i + 9) / 10) * Math.floor((e + 5) / 6) * 16;
      case Co:
        return Math.floor((i + 9) / 10) * Math.floor((e + 7) / 8) * 16;
      case Ro:
        return Math.floor((i + 9) / 10) * Math.floor((e + 9) / 10) * 16;
      case Po:
        return Math.floor((i + 11) / 12) * Math.floor((e + 9) / 10) * 16;
      case Io:
        return Math.floor((i + 11) / 12) * Math.floor((e + 11) / 12) * 16;
      case Lo:
      case Do:
      case No:
        return Math.ceil(i / 4) * Math.ceil(e / 4) * 16;
      case Uo:
      case Fo:
        return Math.ceil(i / 4) * Math.ceil(e / 4) * 8;
      case wr:
      case Oo:
        return Math.ceil(i / 4) * Math.ceil(e / 4) * 16;
    }
    throw new Error(`Unable to determine texture byte length for ${t} format.`);
  }
  function _f(i) {
    switch (i) {
      case an:
      case rc:
        return { byteLength: 1, components: 1 };
      case Ps:
      case ac:
      case Un:
        return { byteLength: 2, components: 1 };
      case no:
      case io:
        return { byteLength: 2, components: 4 };
      case Dn:
      case to:
      case Nn:
        return { byteLength: 4, components: 1 };
      case oc:
      case lc:
        return { byteLength: 4, components: 3 };
    }
    throw new Error(`THREE.TextureUtils: Unknown texture type ${i}.`);
  }
  typeof __THREE_DEVTOOLS__ < "u" && __THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("register", { detail: { revision: "186" } }));
  typeof window < "u" && (window.__THREE__ ? Fe("WARNING: Multiple instances of Three.js being imported.") : window.__THREE__ = "186");
  function Xu() {
    let i = null, e = false, t = null, n = null;
    function s(r, a) {
      n = i.requestAnimationFrame(s), t(r, a);
    }
    return { start: function() {
      e !== true && t !== null && i !== null && (n = i.requestAnimationFrame(s), e = true);
    }, stop: function() {
      i !== null && i.cancelAnimationFrame(n), e = false;
    }, setAnimationLoop: function(r) {
      t = r;
    }, setContext: function(r) {
      i = r;
    } };
  }
  function yf(i) {
    let e = /* @__PURE__ */ new WeakMap();
    function t(o, c) {
      let l = o.array, h = o.usage, d = l.byteLength, u = i.createBuffer();
      i.bindBuffer(c, u), i.bufferData(c, l, h), o.onUploadCallback();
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
      return { buffer: u, type: f, bytesPerElement: l.BYTES_PER_ELEMENT, version: o.version, size: d };
    }
    function n(o, c, l) {
      let h = c.array, d = c.updateRanges;
      if (i.bindBuffer(l, o), d.length === 0) i.bufferSubData(l, 0, h);
      else {
        d.sort((f, g) => f.start - g.start);
        let u = 0;
        for (let f = 1; f < d.length; f++) {
          let g = d[u], y = d[f];
          y.start <= g.start + g.count + 1 ? g.count = Math.max(g.count, y.start + y.count - g.start) : (++u, d[u] = y);
        }
        d.length = u + 1;
        for (let f = 0, g = d.length; f < g; f++) {
          let y = d[f];
          i.bufferSubData(l, y.start * h.BYTES_PER_ELEMENT, h, y.start, y.count);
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
  var bf = `#ifdef USE_ALPHAHASH
	if ( diffuseColor.a < getAlphaHashThreshold( vPosition ) ) discard;
#endif`, Mf = `#ifdef USE_ALPHAHASH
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
#endif`, Sf = `#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, vAlphaMapUv ).g;
#endif`, wf = `#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`, Tf = `#ifdef USE_ALPHATEST
	#ifdef ALPHA_TO_COVERAGE
	diffuseColor.a = smoothstep( alphaTest, alphaTest + fwidth( diffuseColor.a ), diffuseColor.a );
	if ( diffuseColor.a == 0.0 ) discard;
	#else
	if ( diffuseColor.a < alphaTest ) discard;
	#endif
#endif`, Ef = `#ifdef USE_ALPHATEST
	uniform float alphaTest;
#endif`, Af = `#ifdef USE_AOMAP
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
#endif`, Cf = `#ifdef USE_AOMAP
	uniform sampler2D aoMap;
	uniform float aoMapIntensity;
#endif`, Rf = `#ifdef USE_BATCHING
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
	vec4 getBatchingColor( const in float i ) {
		int size = textureSize( batchingColorTexture, 0 ).x;
		int j = int( i );
		int x = j % size;
		int y = j / size;
		return texelFetch( batchingColorTexture, ivec2( x, y ), 0 );
	}
#endif`, Pf = `#ifdef USE_BATCHING
	mat4 batchingMatrix = getBatchingMatrix( getIndirectIndex( gl_DrawID ) );
#endif`, If = `vec3 transformed = vec3( position );
#ifdef USE_ALPHAHASH
	vPosition = vec3( position );
#endif`, Lf = `vec3 objectNormal = vec3( normal );
#ifdef USE_TANGENT
	vec3 objectTangent = vec3( tangent.xyz );
#endif`, Df = `float G_BlinnPhong_Implicit( ) {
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
} // validated`, Nf = `#ifdef USE_IRIDESCENCE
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
#endif`, Uf = `#ifdef USE_BUMPMAP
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
#endif`, Ff = `#if NUM_CLIPPING_PLANES > 0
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
#endif`, Of = `#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
	uniform vec4 clippingPlanes[ NUM_CLIPPING_PLANES ];
#endif`, Bf = `#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
#endif`, kf = `#if NUM_CLIPPING_PLANES > 0
	vClipPosition = - mvPosition.xyz;
#endif`, zf = `#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	diffuseColor *= vColor;
#endif`, Vf = `#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#endif`, Gf = `#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	varying vec4 vColor;
#endif`, Hf = `#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	vColor = vec4( 1.0 );
#endif
#ifdef USE_COLOR_ALPHA
	vColor *= color;
#elif defined( USE_COLOR )
	vColor.rgb *= color;
#endif
#ifdef USE_INSTANCING_COLOR
	vColor.rgb *= instanceColor.rgb;
#endif
#ifdef USE_BATCHING_COLOR
	vColor *= getBatchingColor( getIndirectIndex( gl_DrawID ) );
#endif`, Wf = `#define PI 3.141592653589793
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
#define inverseTransformDirection transformDirectionByInverseViewMatrix
vec3 transformNormalByInverseViewMatrix( in vec3 normal, in mat4 viewMatrix ) {
	return normalize( ( vec4( normal, 0.0 ) * viewMatrix ).xyz );
}
vec3 transformDirectionByInverseViewMatrix( in vec3 dir, in mat4 viewMatrix ) {
	return normalize( ( vec4( dir, 0.0 ) * viewMatrix ).xyz );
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
} // validated`, Xf = `#ifdef ENVMAP_TYPE_CUBE_UV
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
#endif`, qf = `vec3 transformedNormal = objectNormal;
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
#endif`, Yf = `#ifdef USE_DISPLACEMENTMAP
	uniform sampler2D displacementMap;
	uniform float displacementScale;
	uniform float displacementBias;
#endif`, $f = `#ifdef USE_DISPLACEMENTMAP
	transformed += normalize( objectNormal ) * ( texture2D( displacementMap, vDisplacementMapUv ).x * displacementScale + displacementBias );
#endif`, Zf = `#ifdef USE_EMISSIVEMAP
	vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
	#ifdef DECODE_VIDEO_TEXTURE_EMISSIVE
		emissiveColor = sRGBTransferEOTF( emissiveColor );
	#endif
	totalEmissiveRadiance *= emissiveColor.rgb;
#endif`, Jf = `#ifdef USE_EMISSIVEMAP
	uniform sampler2D emissiveMap;
#endif`, Kf = "gl_FragColor = linearToOutputTexel( gl_FragColor );", jf = `vec4 LinearTransferOETF( in vec4 value ) {
	return value;
}
vec4 sRGBTransferEOTF( in vec4 value ) {
	return vec4( mix( pow( value.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), value.rgb * 0.0773993808, vec3( lessThanEqual( value.rgb, vec3( 0.04045 ) ) ) ), value.a );
}
vec4 sRGBTransferOETF( in vec4 value ) {
	return vec4( mix( pow( value.rgb, vec3( 0.41666 ) ) * 1.055 - vec3( 0.055 ), value.rgb * 12.92, vec3( lessThanEqual( value.rgb, vec3( 0.0031308 ) ) ) ), value.a );
}`, Qf = `#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vec3 cameraToFrag;
		if ( isOrthographic ) {
			cameraToFrag = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToFrag = normalize( vWorldPosition - cameraPosition );
		}
		vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vec3 reflectVec = reflect( cameraToFrag, worldNormal );
		#else
			vec3 reflectVec = refract( cameraToFrag, worldNormal, refractionRatio );
		#endif
	#else
		vec3 reflectVec = vReflect;
	#endif
	#ifdef ENVMAP_TYPE_CUBE
		vec4 envColor = textureCube( envMap, envMapRotation * reflectVec );
		#ifdef ENVMAP_BLENDING_MULTIPLY
			outgoingLight = mix( outgoingLight, outgoingLight * envColor.xyz, specularStrength * reflectivity );
		#elif defined( ENVMAP_BLENDING_MIX )
			outgoingLight = mix( outgoingLight, envColor.xyz, specularStrength * reflectivity );
		#elif defined( ENVMAP_BLENDING_ADD )
			outgoingLight += envColor.xyz * specularStrength * reflectivity;
		#endif
	#endif
#endif`, ep = `#ifdef USE_ENVMAP
	uniform float envMapIntensity;
	uniform mat3 envMapRotation;
	#ifdef ENVMAP_TYPE_CUBE
		uniform samplerCube envMap;
	#else
		uniform sampler2D envMap;
	#endif
#endif`, tp = `#ifdef USE_ENVMAP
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
#endif`, np = `#ifdef USE_ENVMAP
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		
		varying vec3 vWorldPosition;
	#else
		varying vec3 vReflect;
		uniform float refractionRatio;
	#endif
#endif`, ip = `#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vWorldPosition = worldPosition.xyz;
	#else
		vec3 cameraToVertex;
		if ( isOrthographic ) {
			cameraToVertex = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToVertex = normalize( worldPosition.xyz - cameraPosition );
		}
		vec3 worldNormal = transformNormalByInverseViewMatrix( transformedNormal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vReflect = reflect( cameraToVertex, worldNormal );
		#else
			vReflect = refract( cameraToVertex, worldNormal, refractionRatio );
		#endif
	#endif
#endif`, sp = `#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
#endif`, rp = `#ifdef USE_FOG
	varying float vFogDepth;
#endif`, ap = `#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`, op = `#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
#endif`, lp = `#ifdef USE_GRADIENTMAP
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
}`, cp = `#ifdef USE_LIGHTMAP
	uniform sampler2D lightMap;
	uniform float lightMapIntensity;
#endif`, hp = `LambertMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularStrength = specularStrength;`, up = `varying vec3 vViewPosition;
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
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Lambert`, dp = `uniform bool receiveShadow;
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
	vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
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
#if NUM_SUN_LIGHTS > 0
	struct SunLight {
		vec3 direction;
		vec3 color;
	};
	uniform SunLight sunLights[ NUM_SUN_LIGHTS ];
	void getSunLightInfo( const in SunLight sunLight, out IncidentLight light ) {
		light.color = sunLight.color;
		light.direction = sunLight.direction;
		light.visible = true;
	}
#endif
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
#endif
#include <lightprobes_pars_fragment>`, fp = `#ifdef USE_ENVMAP
	vec3 getIBLIrradiance( const in vec3 normal ) {
		#ifdef ENVMAP_TYPE_CUBE_UV
			vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
			vec4 envMapColor = textureCubeUV( envMap, envMapRotation * worldNormal, 1.0 );
			return PI * envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	vec3 getIBLRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
		#ifdef ENVMAP_TYPE_CUBE_UV
			vec3 reflectVec = reflect( - viewDir, normal );
			reflectVec = normalize( mix( reflectVec, normal, pow4( roughness ) ) );
			reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );
			vec4 envMapColor = textureCubeUV( envMap, envMapRotation * reflectVec, roughness );
			return envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	#ifdef USE_RETROREFLECTION
		vec3 getIBLRetroRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
			#ifdef ENVMAP_TYPE_CUBE_UV
				vec3 retroVec = normalize( mix( viewDir, normal, pow4( roughness ) ) );
				retroVec = transformDirectionByInverseViewMatrix( retroVec, viewMatrix );
				vec4 envMapColor = textureCubeUV( envMap, envMapRotation * retroVec, roughness );
				return envMapColor.rgb * envMapIntensity;
			#else
				return vec3( 0.0 );
			#endif
		}
	#endif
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
		#ifdef USE_RETROREFLECTION
			vec3 getIBLAnisotropyRetroRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
				#ifdef ENVMAP_TYPE_CUBE_UV
					vec3 bentNormal = cross( bitangent, viewDir );
					bentNormal = normalize( cross( bentNormal, bitangent ) );
					bentNormal = normalize( mix( bentNormal, normal, pow2( pow2( 1.0 - anisotropy * ( 1.0 - roughness ) ) ) ) );
					return getIBLRetroRadiance( viewDir, bentNormal, roughness );
				#else
					return vec3( 0.0 );
				#endif
			}
		#endif
	#endif
#endif`, pp = `ToonMaterial material;
material.diffuseColor = diffuseColor.rgb;`, mp = `varying vec3 vViewPosition;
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
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Toon`, gp = `BlinnPhongMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularColor = specular;
material.specularShininess = shininess;
material.specularStrength = specularStrength;`, xp = `varying vec3 vViewPosition;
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
#define RE_IndirectDiffuse		RE_IndirectDiffuse_BlinnPhong`, _p = `PhysicalMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.diffuseContribution = diffuseColor.rgb * ( 1.0 - metalnessFactor );
material.metalness = metalnessFactor;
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
	material.specularColor = min( pow2( ( material.ior - 1.0 ) / ( material.ior + 1.0 ) ) * specularColorFactor, vec3( 1.0 ) ) * specularIntensityFactor;
	material.specularColorBlended = mix( material.specularColor, diffuseColor.rgb, metalnessFactor );
#else
	material.specularColor = vec3( 0.04 );
	material.specularColorBlended = mix( material.specularColor, diffuseColor.rgb, metalnessFactor );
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
#ifdef USE_RETROREFLECTION
	material.retroreflectivity = retroreflectivity;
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
	material.sheenRoughness = clamp( sheenRoughness, 0.0001, 1.0 );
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
#endif`, vp = `uniform sampler2D dfgLUT;
struct PhysicalMaterial {
	vec3 diffuseColor;
	vec3 diffuseContribution;
	vec3 specularColor;
	vec3 specularColorBlended;
	float roughness;
	float metalness;
	float specularF90;
	float dispersion;
	vec2 dfg;
	vec3 multiScatteringCompensation;
	#ifdef USE_RETROREFLECTION
		float retroreflectivity;
	#endif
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
		vec3 iridescenceF0Dielectric;
		vec3 iridescenceF0Metallic;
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
		return 0.5 / max( gv + gl, EPSILON );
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
	vec3 f0 = material.specularColorBlended;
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
	mat3 mat = mInv * transpose( mat3( T1, T2, N ) );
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
	float rInv = 1.0 / ( roughness + 0.1 );
	float a = -1.9362 + 1.0678 * roughness + 0.4573 * r2 - 0.8469 * rInv;
	float b = -0.6014 + 0.5538 * roughness - 0.4670 * r2 - 0.1255 * rInv;
	float DG = exp( a * dotNV + b );
	return saturate( DG );
}
vec3 EnvironmentBRDF( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	vec2 fab = texture2D( dfgLUT, vec2( roughness, dotNV ) ).rg;
	return specularColor * fab.x + specularF90 * fab.y;
}
#ifdef USE_IRIDESCENCE
void computeMultiscatteringIridescence( const in vec2 fab, const in vec3 specularColor, const in float specularF90, const in float iridescence, const in vec3 iridescenceF0, inout vec3 singleScatter, inout vec3 multiScatter ) {
#else
void computeMultiscattering( const in vec2 fab, const in vec3 specularColor, const in float specularF90, inout vec3 singleScatter, inout vec3 multiScatter ) {
#endif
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
		vec3 fresnel = ( material.specularColorBlended * t2.x + ( material.specularF90 - material.specularColorBlended ) * t2.y );
		reflectedLight.directSpecular += lightColor * fresnel * LTC_Evaluate( normal, viewDir, position, mInv, rectCoords );
		reflectedLight.directDiffuse += lightColor * material.diffuseContribution * LTC_Evaluate( normal, viewDir, position, mat3( 1.0 ), rectCoords );
		#ifdef USE_CLEARCOAT
			vec3 Ncc = geometryClearcoatNormal;
			vec2 uvClearcoat = LTC_Uv( Ncc, viewDir, material.clearcoatRoughness );
			vec4 t1Clearcoat = texture2D( ltc_1, uvClearcoat );
			vec4 t2Clearcoat = texture2D( ltc_2, uvClearcoat );
			mat3 mInvClearcoat = mat3(
				vec3( t1Clearcoat.x, 0, t1Clearcoat.y ),
				vec3(             0, 1,             0 ),
				vec3( t1Clearcoat.z, 0, t1Clearcoat.w )
			);
			vec3 fresnelClearcoat = material.clearcoatF0 * t2Clearcoat.x + ( material.clearcoatF90 - material.clearcoatF0 ) * t2Clearcoat.y;
			clearcoatSpecularDirect += lightColor * fresnelClearcoat * LTC_Evaluate( Ncc, viewDir, position, mInvClearcoat, rectCoords );
		#endif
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
 
 		float sheenAlbedoV = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
 		float sheenAlbedoL = IBLSheenBRDF( geometryNormal, directLight.direction, material.sheenRoughness );
 
 		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * max( sheenAlbedoV, sheenAlbedoL );
 
 		irradiance *= sheenEnergyComp;
 
 	#endif
	vec3 specularBRDF = BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );
	#ifdef USE_RETROREFLECTION
		vec3 retroViewDir = reflect( - geometryViewDir, geometryNormal );
		vec3 retroSpecularBRDF = BRDF_GGX( directLight.direction, retroViewDir, geometryNormal, material );
		specularBRDF = mix( specularBRDF, retroSpecularBRDF, saturate( material.retroreflectivity ) );
	#endif
	reflectedLight.directSpecular += irradiance * specularBRDF * material.multiScatteringCompensation;
	vec3 halfDir = normalize( directLight.direction + geometryViewDir );
	float dotVH = saturate( dot( geometryViewDir, halfDir ) );
	vec3 F = F_Schlick( material.specularColor, material.specularF90, dotVH );
	#ifdef USE_RETROREFLECTION
		vec3 retroHalfDir = normalize( directLight.direction + retroViewDir );
		float dotRetroVH = saturate( dot( retroViewDir, retroHalfDir ) );
		vec3 retroF = F_Schlick( material.specularColor, material.specularF90, dotRetroVH );
		F = mix( F, retroF, saturate( material.retroreflectivity ) );
	#endif
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseContribution ) * ( 1.0 - F );
}
void RE_IndirectDiffuse_Physical( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 singleScattering = vec3( 0.0 );
	vec3 multiScattering = vec3( 0.0 );
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( material.dfg, material.specularColor, material.specularF90, material.iridescence, material.iridescenceF0Dielectric, singleScattering, multiScattering );
	#else
		computeMultiscattering( material.dfg, material.specularColor, material.specularF90, singleScattering, multiScattering );
	#endif
	vec3 diffuse = irradiance * BRDF_Lambert( material.diffuseContribution ) * ( 1.0 - singleScattering - multiScattering );
	#ifdef USE_SHEEN
		float sheenAlbedo = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
		sheenSpecularIndirect += irradiance * material.sheenColor * sheenAlbedo * RECIPROCAL_PI;
		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * sheenAlbedo;
		diffuse *= sheenEnergyComp;
	#endif
	reflectedLight.indirectDiffuse += diffuse;
}
void RE_IndirectSpecular_Physical( const in vec3 radiance, const in vec3 irradiance, const in vec3 clearcoatRadiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
	#ifdef USE_CLEARCOAT
		clearcoatSpecularIndirect += clearcoatRadiance * EnvironmentBRDF( geometryClearcoatNormal, geometryViewDir, material.clearcoatF0, material.clearcoatF90, material.clearcoatRoughness );
	#endif
	#ifdef USE_SHEEN
		sheenSpecularIndirect += irradiance * material.sheenColor * IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness ) * RECIPROCAL_PI;
 	#endif
	vec3 singleScatteringDielectric = vec3( 0.0 );
	vec3 multiScatteringDielectric = vec3( 0.0 );
	vec3 singleScatteringMetallic = vec3( 0.0 );
	vec3 multiScatteringMetallic = vec3( 0.0 );
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( material.dfg, material.specularColor, material.specularF90, material.iridescence, material.iridescenceF0Dielectric, singleScatteringDielectric, multiScatteringDielectric );
		computeMultiscatteringIridescence( material.dfg, material.diffuseColor, material.specularF90, material.iridescence, material.iridescenceF0Metallic, singleScatteringMetallic, multiScatteringMetallic );
	#else
		computeMultiscattering( material.dfg, material.specularColor, material.specularF90, singleScatteringDielectric, multiScatteringDielectric );
		computeMultiscattering( material.dfg, material.diffuseColor, material.specularF90, singleScatteringMetallic, multiScatteringMetallic );
	#endif
	vec3 singleScattering = mix( singleScatteringDielectric, singleScatteringMetallic, material.metalness );
	vec3 multiScattering = mix( multiScatteringDielectric, multiScatteringMetallic, material.metalness );
	vec3 totalScatteringDielectric = singleScatteringDielectric + multiScatteringDielectric;
	vec3 diffuse = material.diffuseContribution * ( 1.0 - totalScatteringDielectric );
	vec3 cosineWeightedIrradiance = irradiance * RECIPROCAL_PI;
	vec3 indirectSpecular = radiance * singleScattering;
	indirectSpecular += multiScattering * cosineWeightedIrradiance;
	vec3 indirectDiffuse = diffuse * cosineWeightedIrradiance;
	#ifdef USE_SHEEN
		float sheenAlbedo = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * sheenAlbedo;
		indirectSpecular *= sheenEnergyComp;
		indirectDiffuse *= sheenEnergyComp;
	#endif
	reflectedLight.indirectSpecular += indirectSpecular;
	reflectedLight.indirectDiffuse += indirectDiffuse;
}
#define RE_Direct				RE_Direct_Physical
#define RE_Direct_RectArea		RE_Direct_RectArea_Physical
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Physical
#define RE_IndirectSpecular		RE_IndirectSpecular_Physical
float computeSpecularOcclusion( const in float dotNV, const in float ambientOcclusion, const in float roughness ) {
	return saturate( pow( dotNV + ambientOcclusion, exp2( - 16.0 * roughness - 1.0 ) ) - 1.0 + ambientOcclusion );
}`, yp = `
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
		vec3 iridescenceFresnelDielectric = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.specularColor );
		vec3 iridescenceFresnelMetallic = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.diffuseColor );
		material.iridescenceFresnel = mix( iridescenceFresnelDielectric, iridescenceFresnelMetallic, material.metalness );
		material.iridescenceF0Dielectric = Schlick_to_F0( iridescenceFresnelDielectric, 1.0, dotNVi );
		material.iridescenceF0Metallic = Schlick_to_F0( iridescenceFresnelMetallic, 1.0, dotNVi );
	}
#endif
#ifdef STANDARD
	float dotNVms = saturate( dot( geometryNormal, geometryViewDir ) );
	material.dfg = texture2D( dfgLUT, vec2( material.roughness, dotNVms ) ).rg;
	#if ( NUM_SUN_LIGHTS > 0 || NUM_DIR_LIGHTS > 0 || NUM_POINT_LIGHTS > 0 || NUM_SPOT_LIGHTS > 0 )
		float EssMs = material.dfg.x + material.dfg.y;
		material.multiScatteringCompensation = 1.0 + material.specularColorBlended * ( 1.0 / EssMs - 1.0 );
	#endif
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
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_POINT_LIGHT_SHADOWS ) && ( defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_BASIC ) )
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
#if ( NUM_SUN_LIGHTS > 0 ) && defined( RE_Direct )
	SunLight sunLight;
	#if defined( USE_SHADOWMAP ) && NUM_SUN_LIGHT_SHADOWS > 0
	SunLightShadow sunLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SUN_LIGHTS; i ++ ) {
		sunLight = sunLights[ i ];
		getSunLightInfo( sunLight, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SUN_LIGHT_SHADOWS )
		sunLightShadow = sunLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getSunShadow( sunShadowMap[ i ], sunLightShadow, UNROLLED_LOOP_INDEX ) : 1.0;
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
	#ifdef USE_LIGHT_PROBES_GRID
		vec3 probeWorldPos = ( ( vec4( geometryPosition, 1.0 ) - viewMatrix[ 3 ] ) * viewMatrix ).xyz;
		vec3 probeWorldNormal = transformNormalByInverseViewMatrix( geometryNormal, viewMatrix );
		irradiance += getLightProbeGridIrradiance( probeWorldPos, probeWorldNormal );
	#endif
#endif
#if defined( RE_IndirectSpecular )
	vec3 radiance = vec3( 0.0 );
	vec3 clearcoatRadiance = vec3( 0.0 );
#endif`, bp = `#if defined( RE_IndirectDiffuse )
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity;
		irradiance += lightMapIrradiance;
	#endif
	#if defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_CUBE_UV )
		#if defined( STANDARD ) || defined( LAMBERT ) || defined( PHONG )
			iblIrradiance += getIBLIrradiance( geometryNormal );
		#endif
	#endif
#endif
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
	#ifdef USE_ANISOTROPY
		vec3 iblRadiance = getIBLAnisotropyRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
	#else
		vec3 iblRadiance = getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );
	#endif
	#ifdef USE_RETROREFLECTION
		#ifdef USE_ANISOTROPY
			vec3 retroIBLRadiance = getIBLAnisotropyRetroRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
		#else
			vec3 retroIBLRadiance = getIBLRetroRadiance( geometryViewDir, geometryNormal, material.roughness );
		#endif
		iblRadiance = mix( iblRadiance, retroIBLRadiance, saturate( material.retroreflectivity ) );
	#endif
	radiance += iblRadiance;
	#ifdef USE_CLEARCOAT
		clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness );
	#endif
#endif`, Mp = `#if defined( RE_IndirectDiffuse )
	#if defined( LAMBERT ) || defined( PHONG )
		irradiance += iblIrradiance;
	#endif
	RE_IndirectDiffuse( irradiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
#if defined( RE_IndirectSpecular )
	RE_IndirectSpecular( radiance, iblIrradiance, clearcoatRadiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif`, Sp = `#ifdef USE_LIGHT_PROBES_GRID
uniform highp sampler3D probesSH;
uniform vec3 probesMin;
uniform vec3 probesMax;
uniform vec3 probesResolution;
vec3 getLightProbeGridIrradiance( vec3 worldPos, vec3 worldNormal ) {
	vec3 res = probesResolution;
	vec3 gridRange = probesMax - probesMin;
	vec3 resMinusOne = res - 1.0;
	vec3 probeSpacing = gridRange / resMinusOne;
	vec3 samplePos = worldPos + worldNormal * probeSpacing * 0.5;
	vec3 uvw = clamp( ( samplePos - probesMin ) / gridRange, 0.0, 1.0 );
	uvw = uvw * resMinusOne / res + 0.5 / res;
	float nz          = res.z;
	float paddedSlices = nz + 2.0;
	float atlasDepth  = 7.0 * paddedSlices;
	float uvZBase     = uvw.z * nz + 1.0;
	vec4 s0 = texture( probesSH, vec3( uvw.xy, ( uvZBase                       ) / atlasDepth ) );
	vec4 s1 = texture( probesSH, vec3( uvw.xy, ( uvZBase +       paddedSlices   ) / atlasDepth ) );
	vec4 s2 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 2.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s3 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 3.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s4 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 4.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s5 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 5.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s6 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 6.0 * paddedSlices   ) / atlasDepth ) );
	vec3 c0 = s0.xyz;
	vec3 c1 = vec3( s0.w, s1.xy );
	vec3 c2 = vec3( s1.zw, s2.x );
	vec3 c3 = s2.yzw;
	vec3 c4 = s3.xyz;
	vec3 c5 = vec3( s3.w, s4.xy );
	vec3 c6 = vec3( s4.zw, s5.x );
	vec3 c7 = s5.yzw;
	vec3 c8 = s6.xyz;
	float x = worldNormal.x, y = worldNormal.y, z = worldNormal.z;
	vec3 result = c0 * 0.886227;
	result += c1 * 2.0 * 0.511664 * y;
	result += c2 * 2.0 * 0.511664 * z;
	result += c3 * 2.0 * 0.511664 * x;
	result += c4 * 2.0 * 0.429043 * x * y;
	result += c5 * 2.0 * 0.429043 * y * z;
	result += c6 * ( 0.743125 * z * z - 0.247708 );
	result += c7 * 2.0 * 0.429043 * x * z;
	result += c8 * 0.429043 * ( x * x - y * y );
	return max( result, vec3( 0.0 ) );
}
#endif`, wp = `#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	gl_FragDepth = vIsPerspective == 0.0 ? gl_FragCoord.z : log2( vFragDepth ) * logDepthBufFC * 0.5;
#endif`, Tp = `#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	uniform float logDepthBufFC;
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`, Ep = `#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`, Ap = `#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	vFragDepth = 1.0 + gl_Position.w;
	vIsPerspective = float( isPerspectiveMatrix( projectionMatrix ) );
#endif`, Cp = `#ifdef USE_MAP
	vec4 sampledDiffuseColor = texture2D( map, vMapUv );
	#ifdef DECODE_VIDEO_TEXTURE
		sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
	#endif
	diffuseColor *= sampledDiffuseColor;
#endif`, Rp = `#ifdef USE_MAP
	uniform sampler2D map;
#endif`, Pp = `#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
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
#endif`, Ip = `#if defined( USE_POINTS_UV )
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
#endif`, Lp = `float metalnessFactor = metalness;
#ifdef USE_METALNESSMAP
	vec4 texelMetalness = texture2D( metalnessMap, vMetalnessMapUv );
	metalnessFactor *= texelMetalness.b;
#endif`, Dp = `#ifdef USE_METALNESSMAP
	uniform sampler2D metalnessMap;
#endif`, Np = `#ifdef USE_INSTANCING_MORPH
	float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	float morphTargetBaseInfluence = texelFetch( morphTexture, ivec2( 0, gl_InstanceID ), 0 ).r;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		morphTargetInfluences[i] =  texelFetch( morphTexture, ivec2( i + 1, gl_InstanceID ), 0 ).r;
	}
#endif`, Up = `#if defined( USE_MORPHCOLORS )
	vColor *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		#if defined( USE_COLOR_ALPHA )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ) * morphTargetInfluences[ i ];
		#elif defined( USE_COLOR )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ).rgb * morphTargetInfluences[ i ];
		#endif
	}
#endif`, Fp = `#ifdef USE_MORPHNORMALS
	objectNormal *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) objectNormal += getMorph( gl_VertexID, i, 1 ).xyz * morphTargetInfluences[ i ];
	}
#endif`, Op = `#ifdef USE_MORPHTARGETS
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
#endif`, Bp = `#ifdef USE_MORPHTARGETS
	transformed *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) transformed += getMorph( gl_VertexID, i, 0 ).xyz * morphTargetInfluences[ i ];
	}
#endif`, kp = `float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;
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
	#ifdef DOUBLE_SIDED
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
	#ifdef DOUBLE_SIDED
		tbn2[0] *= faceDirection;
		tbn2[1] *= faceDirection;
	#endif
#endif
vec3 nonPerturbedNormal = normal;`, zp = `#ifdef USE_NORMALMAP_OBJECTSPACE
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
	#if defined( USE_PACKED_NORMALMAP )
		mapN = vec3( mapN.xy, sqrt( saturate( 1.0 - dot( mapN.xy, mapN.xy ) ) ) );
	#endif
	mapN.xy *= normalScale;
	normal = normalize( tbn * mapN );
#elif defined( USE_BUMPMAP )
	normal = perturbNormalArb( - vViewPosition, normal, dHdxy_fwd(), faceDirection );
#endif`, Vp = `#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`, Gp = `#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`, Hp = `#ifndef FLAT_SHADED
	vNormal = normalize( transformedNormal );
	#ifdef USE_TANGENT
		vTangent = normalize( transformedTangent );
		vBitangent = normalize( cross( vNormal, vTangent ) * tangent.w );
		#ifdef FLIP_SIDED
			vBitangent = - vBitangent;
		#endif
	#endif
#endif`, Wp = `#ifdef USE_NORMALMAP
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
#endif`, Xp = `#ifdef USE_CLEARCOAT
	vec3 clearcoatNormal = nonPerturbedNormal;
#endif`, qp = `#ifdef USE_CLEARCOAT_NORMALMAP
	vec3 clearcoatMapN = texture2D( clearcoatNormalMap, vClearcoatNormalMapUv ).xyz * 2.0 - 1.0;
	clearcoatMapN.xy *= clearcoatNormalScale;
	clearcoatNormal = normalize( tbn2 * clearcoatMapN );
#endif`, Yp = `#ifdef USE_CLEARCOATMAP
	uniform sampler2D clearcoatMap;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform sampler2D clearcoatNormalMap;
	uniform vec2 clearcoatNormalScale;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform sampler2D clearcoatRoughnessMap;
#endif`, $p = `#ifdef USE_IRIDESCENCEMAP
	uniform sampler2D iridescenceMap;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform sampler2D iridescenceThicknessMap;
#endif`, Zp = `#ifdef OPAQUE
diffuseColor.a = 1.0;
#endif
#ifdef USE_TRANSMISSION
diffuseColor.a *= material.transmissionAlpha;
#endif
gl_FragColor = vec4( outgoingLight, diffuseColor.a );`, Jp = `vec3 packNormalToRGB( const in vec3 normal ) {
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
	#ifdef USE_REVERSED_DEPTH_BUFFER
	
		return depth * ( far - near ) - far;
	#else
		return depth * ( near - far ) - near;
	#endif
}
float viewZToPerspectiveDepth( const in float viewZ, const in float near, const in float far ) {
	return ( ( near + viewZ ) * far ) / ( ( far - near ) * viewZ );
}
float perspectiveDepthToViewZ( const in float depth, const in float near, const in float far ) {
	
	#ifdef USE_REVERSED_DEPTH_BUFFER
		return ( near * far ) / ( ( near - far ) * depth - near );
	#else
		return ( near * far ) / ( ( far - near ) * depth - far );
	#endif
}`, Kp = `#ifdef PREMULTIPLIED_ALPHA
	gl_FragColor.rgb *= gl_FragColor.a;
#endif`, jp = `vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
	mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
	mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`, Qp = `#ifdef DITHERING
	gl_FragColor.rgb = dithering( gl_FragColor.rgb );
#endif`, em = `#ifdef DITHERING
	vec3 dithering( vec3 color ) {
		float grid_position = rand( gl_FragCoord.xy );
		vec3 dither_shift_RGB = vec3( 0.25 / 255.0, -0.25 / 255.0, 0.25 / 255.0 );
		dither_shift_RGB = mix( 2.0 * dither_shift_RGB, -2.0 * dither_shift_RGB, grid_position );
		return color + dither_shift_RGB;
	}
#endif`, tm = `float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
	vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );
	roughnessFactor *= texelRoughness.g;
#endif`, nm = `#ifdef USE_ROUGHNESSMAP
	uniform sampler2D roughnessMap;
#endif`, im = `#if NUM_SPOT_LIGHT_COORDS > 0
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#if NUM_SPOT_LIGHT_MAPS > 0
	uniform sampler2D spotLightMap[ NUM_SPOT_LIGHT_MAPS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
		#define SUN_LIGHT_CASCADES 2
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow sunShadowMap[ NUM_SUN_LIGHT_SHADOWS ];
		#else
			uniform sampler2D sunShadowMap[ NUM_SUN_LIGHT_SHADOWS ];
		#endif
		uniform mat4 sunShadowMatrix[ NUM_SUN_LIGHT_SHADOWS * SUN_LIGHT_CASCADES ];
		uniform vec4 sunShadowCascade[ NUM_SUN_LIGHT_SHADOWS * SUN_LIGHT_CASCADES ];
		varying vec4 vSunShadowWorldPosition;
		varying vec3 vSunShadowWorldNormal;
		struct SunLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SunLightShadow sunLightShadows[ NUM_SUN_LIGHT_SHADOWS ];
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		#else
			uniform sampler2D directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		#endif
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
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		#else
			uniform sampler2D spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		#endif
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
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform samplerCubeShadow pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		#elif defined( SHADOWMAP_TYPE_BASIC )
			uniform samplerCube pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		#endif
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
	#if defined( SHADOWMAP_TYPE_PCF )
		float interleavedGradientNoise( vec2 position ) {
			return fract( 52.9829189 * fract( dot( position, vec2( 0.06711056, 0.00583715 ) ) ) );
		}
		vec2 vogelDiskSample( int sampleIndex, int samplesCount, float phi ) {
			const float goldenAngle = 2.399963229728653;
			float r = sqrt( ( float( sampleIndex ) + 0.5 ) / float( samplesCount ) );
			float theta = float( sampleIndex ) * goldenAngle + phi;
			return vec2( cos( theta ), sin( theta ) ) * r;
		}
	#endif
	#if defined( SHADOWMAP_TYPE_PCF )
		float getShadow( sampler2DShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			shadowCoord.z += shadowBias;
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
				float radius = shadowRadius * texelSize.x;
				float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;
				shadow = (
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 0, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 1, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 2, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 3, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 4, 5, phi ) * radius, shadowCoord.z ) )
				) * 0.2;
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#elif defined( SHADOWMAP_TYPE_VSM )
		float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				vec2 distribution = texture2D( shadowMap, shadowCoord.xy ).rg;
				float mean = distribution.x;
				float variance = distribution.y * distribution.y;
				#ifdef USE_REVERSED_DEPTH_BUFFER
					float hard_shadow = step( mean, shadowCoord.z );
				#else
					float hard_shadow = step( shadowCoord.z, mean );
				#endif
				
				if ( hard_shadow == 1.0 ) {
					shadow = 1.0;
				} else {
					variance = max( variance, 0.0000001 );
					float d = shadowCoord.z - mean;
					float p_max = variance / ( variance + d * d );
					p_max = clamp( ( p_max - 0.3 ) / 0.65, 0.0, 1.0 );
					shadow = max( hard_shadow, p_max );
				}
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#else
		float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				float depth = texture2D( shadowMap, shadowCoord.xy ).r;
				#ifdef USE_REVERSED_DEPTH_BUFFER
					shadow = step( depth, shadowCoord.z );
				#else
					shadow = step( shadowCoord.z, depth );
				#endif
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#endif
	#if NUM_SUN_LIGHT_SHADOWS > 0
		float getSunShadow(
			#if defined( SHADOWMAP_TYPE_PCF )
				sampler2DShadow shadowMap,
			#else
				sampler2D shadowMap,
			#endif
			SunLightShadow sunLightShadow,
			int shadowIndex
		) {
			vec4 shadowWorldPosition = vec4( vSunShadowWorldPosition.xyz + vSunShadowWorldNormal * sunLightShadow.shadowNormalBias, 1.0 );
			float viewDepth = vSunShadowWorldPosition.w;
			int cascadeOffset = shadowIndex * SUN_LIGHT_CASCADES;
			float shadow = 1.0;
			for ( int i = SUN_LIGHT_CASCADES - 1; i >= 0; i -- ) {
				vec4 cascade = sunShadowCascade[ cascadeOffset + i ];
				if ( viewDepth >= cascade.x && viewDepth < cascade.y ) {
					float cascadeShadow = getShadow(
						shadowMap,
						sunLightShadow.shadowMapSize,
						sunLightShadow.shadowIntensity,
						sunLightShadow.shadowBias,
						sunLightShadow.shadowRadius,
						sunShadowMatrix[ cascadeOffset + i ] * shadowWorldPosition
					);
					shadow = mix( cascadeShadow, shadow, smoothstep( cascade.z, cascade.y, viewDepth ) );
				}
			}
			return shadow;
		}
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
	#if defined( SHADOWMAP_TYPE_PCF )
	float getPointShadow( samplerCubeShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		vec3 bd3D = normalize( lightToPosition );
		vec3 absVec = abs( lightToPosition );
		float viewSpaceZ = max( max( absVec.x, absVec.y ), absVec.z );
		if ( viewSpaceZ - shadowCameraFar <= 0.0 && viewSpaceZ - shadowCameraNear >= 0.0 ) {
			#ifdef USE_REVERSED_DEPTH_BUFFER
				float dp = ( shadowCameraNear * ( shadowCameraFar - viewSpaceZ ) ) / ( viewSpaceZ * ( shadowCameraFar - shadowCameraNear ) );
				dp -= shadowBias;
			#else
				float dp = ( shadowCameraFar * ( viewSpaceZ - shadowCameraNear ) ) / ( viewSpaceZ * ( shadowCameraFar - shadowCameraNear ) );
				dp += shadowBias;
			#endif
			float texelSize = shadowRadius / shadowMapSize.x;
			vec3 absDir = abs( bd3D );
			vec3 tangent = absDir.x > absDir.z ? vec3( 0.0, 1.0, 0.0 ) : vec3( 1.0, 0.0, 0.0 );
			tangent = normalize( cross( bd3D, tangent ) );
			vec3 bitangent = cross( bd3D, tangent );
			float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;
			vec2 sample0 = vogelDiskSample( 0, 5, phi );
			vec2 sample1 = vogelDiskSample( 1, 5, phi );
			vec2 sample2 = vogelDiskSample( 2, 5, phi );
			vec2 sample3 = vogelDiskSample( 3, 5, phi );
			vec2 sample4 = vogelDiskSample( 4, 5, phi );
			shadow = (
				texture( shadowMap, vec4( bd3D + ( tangent * sample0.x + bitangent * sample0.y ) * texelSize, dp ) ) +
				texture( shadowMap, vec4( bd3D + ( tangent * sample1.x + bitangent * sample1.y ) * texelSize, dp ) ) +
				texture( shadowMap, vec4( bd3D + ( tangent * sample2.x + bitangent * sample2.y ) * texelSize, dp ) ) +
				texture( shadowMap, vec4( bd3D + ( tangent * sample3.x + bitangent * sample3.y ) * texelSize, dp ) ) +
				texture( shadowMap, vec4( bd3D + ( tangent * sample4.x + bitangent * sample4.y ) * texelSize, dp ) )
			) * 0.2;
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	#elif defined( SHADOWMAP_TYPE_BASIC )
	float getPointShadow( samplerCube shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		vec3 absVec = abs( lightToPosition );
		float viewSpaceZ = max( max( absVec.x, absVec.y ), absVec.z );
		if ( viewSpaceZ - shadowCameraFar <= 0.0 && viewSpaceZ - shadowCameraNear >= 0.0 ) {
			float dp = ( shadowCameraFar * ( viewSpaceZ - shadowCameraNear ) ) / ( viewSpaceZ * ( shadowCameraFar - shadowCameraNear ) );
			dp += shadowBias;
			vec3 bd3D = normalize( lightToPosition );
			float depth = textureCube( shadowMap, bd3D ).r;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				depth = 1.0 - depth;
			#endif
			shadow = step( dp, depth );
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	#endif
	#endif
#endif`, sm = `#if NUM_SPOT_LIGHT_COORDS > 0
	uniform mat4 spotLightMatrix[ NUM_SPOT_LIGHT_COORDS ];
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
		varying vec4 vSunShadowWorldPosition;
		varying vec3 vSunShadowWorldNormal;
	#endif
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
#endif`, rm = `#if ( defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 0 || NUM_SUN_LIGHT_SHADOWS > 0 || NUM_POINT_LIGHT_SHADOWS > 0 ) ) || ( NUM_SPOT_LIGHT_COORDS > 0 )
	#ifdef HAS_NORMAL
		vec3 shadowWorldNormal = transformNormalByInverseViewMatrix( transformedNormal, viewMatrix );
	#else
		vec3 shadowWorldNormal = vec3( 0.0 );
	#endif
	vec4 shadowWorldPosition;
#endif
#if defined( USE_SHADOWMAP )
	#if NUM_SUN_LIGHT_SHADOWS > 0
		vSunShadowWorldPosition = vec4( worldPosition.xyz, - mvPosition.z );
		vSunShadowWorldNormal = shadowWorldNormal;
	#endif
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
#endif`, am = `float getShadowMask() {
	float shadow = 1.0;
	#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
	SunLightShadow sunLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SUN_LIGHT_SHADOWS; i ++ ) {
		sunLight = sunLightShadows[ i ];
		shadow *= receiveShadow ? getSunShadow( sunShadowMap[ i ], sunLight, UNROLLED_LOOP_INDEX ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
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
	#if NUM_POINT_LIGHT_SHADOWS > 0 && ( defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_BASIC ) )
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
}`, om = `#ifdef USE_SKINNING
	mat4 boneMatX = getBoneMatrix( skinIndex.x );
	mat4 boneMatY = getBoneMatrix( skinIndex.y );
	mat4 boneMatZ = getBoneMatrix( skinIndex.z );
	mat4 boneMatW = getBoneMatrix( skinIndex.w );
#endif`, lm = `#ifdef USE_SKINNING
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
#endif`, cm = `#ifdef USE_SKINNING
	vec4 skinVertex = bindMatrix * vec4( transformed, 1.0 );
	vec4 skinned = vec4( 0.0 );
	skinned += boneMatX * skinVertex * skinWeight.x;
	skinned += boneMatY * skinVertex * skinWeight.y;
	skinned += boneMatZ * skinVertex * skinWeight.z;
	skinned += boneMatW * skinVertex * skinWeight.w;
	transformed = ( bindMatrixInverse * skinned ).xyz;
#endif`, hm = `#ifdef USE_SKINNING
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
#endif`, um = `float specularStrength;
#ifdef USE_SPECULARMAP
	vec4 texelSpecular = texture2D( specularMap, vSpecularMapUv );
	specularStrength = texelSpecular.r;
#else
	specularStrength = 1.0;
#endif`, dm = `#ifdef USE_SPECULARMAP
	uniform sampler2D specularMap;
#endif`, fm = `#if defined( TONE_MAPPING )
	gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
#endif`, pm = `#ifndef saturate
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
vec3 CustomToneMapping( vec3 color ) { return color; }`, mm = `#ifdef USE_TRANSMISSION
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
	vec3 n = transformNormalByInverseViewMatrix( normal, viewMatrix );
	vec4 transmitted = getIBLVolumeRefraction(
		n, v, material.roughness, material.diffuseContribution, material.specularColorBlended, material.specularF90,
		pos, modelMatrix, viewMatrix, projectionMatrix, material.dispersion, material.ior, material.thickness,
		material.attenuationColor, material.attenuationDistance );
	material.transmissionAlpha = mix( material.transmissionAlpha, transmitted.a, material.transmission );
	totalDiffuse = mix( totalDiffuse, transmitted.rgb, material.transmission );
#endif`, gm = `#ifdef USE_TRANSMISSION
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
#endif`, xm = `#if defined( USE_UV ) || defined( USE_ANISOTROPY )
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
#endif`, _m = `#if defined( USE_UV ) || defined( USE_ANISOTROPY )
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
#endif`, vm = `#if defined( USE_UV ) || defined( USE_ANISOTROPY )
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
#endif`, ym = `#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
	vec4 worldPosition = vec4( transformed, 1.0 );
	#ifdef USE_BATCHING
		worldPosition = batchingMatrix * worldPosition;
	#endif
	#ifdef USE_INSTANCING
		worldPosition = instanceMatrix * worldPosition;
	#endif
	worldPosition = modelMatrix * worldPosition;
#endif`, bm = `varying vec2 vUv;
uniform mat3 uvTransform;
void main() {
	vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	gl_Position = vec4( position.xy, 1.0, 1.0 );
}`, Mm = `uniform sampler2D t2D;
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
}`, Sm = `varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`, wm = `#ifdef ENVMAP_TYPE_CUBE
	uniform samplerCube envMap;
#elif defined( ENVMAP_TYPE_CUBE_UV )
	uniform sampler2D envMap;
#endif
uniform float backgroundBlurriness;
uniform float backgroundIntensity;
uniform mat3 backgroundRotation;
varying vec3 vWorldDirection;
#include <cube_uv_reflection_fragment>
void main() {
	#ifdef ENVMAP_TYPE_CUBE
		vec4 texColor = textureCube( envMap, backgroundRotation * vWorldDirection );
	#elif defined( ENVMAP_TYPE_CUBE_UV )
		vec4 texColor = textureCubeUV( envMap, backgroundRotation * vWorldDirection, backgroundBlurriness );
	#else
		vec4 texColor = vec4( 0.0, 0.0, 0.0, 1.0 );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`, Tm = `varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`, Em = `uniform samplerCube tCube;
uniform float tFlip;
uniform float opacity;
varying vec3 vWorldDirection;
void main() {
	vec4 texColor = textureCube( tCube, vec3( tFlip * vWorldDirection.x, vWorldDirection.yz ) );
	gl_FragColor = texColor;
	gl_FragColor.a *= opacity;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`, Am = `#include <common>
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
}`, Cm = `#if DEPTH_PACKING == 3200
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
}`, Rm = `#define DISTANCE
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
}`, Pm = `#define DISTANCE
uniform vec3 referencePosition;
uniform float nearDistance;
uniform float farDistance;
varying vec3 vWorldPosition;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	float dist = length( vWorldPosition - referencePosition );
	dist = ( dist - nearDistance ) / ( farDistance - nearDistance );
	dist = saturate( dist );
	gl_FragColor = vec4( dist, 0.0, 0.0, 1.0 );
}`, Im = `varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
}`, Lm = `uniform sampler2D tEquirect;
varying vec3 vWorldDirection;
#include <common>
void main() {
	vec3 direction = normalize( vWorldDirection );
	vec2 sampleUV = equirectUv( direction );
	gl_FragColor = texture2D( tEquirect, sampleUV );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`, Dm = `uniform float scale;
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
}`, Nm = `uniform vec3 diffuse;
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
}`, Um = `#include <common>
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
}`, Fm = `uniform vec3 diffuse;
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
}`, Om = `#define LAMBERT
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
}`, Bm = `#define LAMBERT
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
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
#include <emissivemap_pars_fragment>
#include <cube_uv_reflection_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <envmap_physical_pars_fragment>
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
}`, km = `#define MATCAP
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
}`, zm = `#define MATCAP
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
}`, Vm = `#define NORMAL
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
}`, Gm = `#define NORMAL
uniform float opacity;
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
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
	gl_FragColor = vec4( normalize( normal ) * 0.5 + 0.5, diffuseColor.a );
	#ifdef OPAQUE
		gl_FragColor.a = 1.0;
	#endif
}`, Hm = `#define PHONG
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
}`, Wm = `#define PHONG
uniform vec3 diffuse;
uniform vec3 emissive;
uniform vec3 specular;
uniform float shininess;
uniform float opacity;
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
#include <emissivemap_pars_fragment>
#include <cube_uv_reflection_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <envmap_physical_pars_fragment>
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
}`, Xm = `#define STANDARD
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
}`, qm = `#define STANDARD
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
#ifdef USE_RETROREFLECTION
	uniform float retroreflectivity;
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
 
		outgoingLight = outgoingLight + sheenSpecularDirect + sheenSpecularIndirect;
 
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
}`, Ym = `#define TOON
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
}`, $m = `#define TOON
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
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
}`, Zm = `uniform float size;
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
}`, Jm = `uniform vec3 diffuse;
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
}`, Km = `#include <common>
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
}`, jm = `uniform vec3 color;
uniform float opacity;
#include <common>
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
	#include <premultiplied_alpha_fragment>
}`, Qm = `uniform float rotation;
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
}`, e0 = `uniform vec3 diffuse;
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
}`, We = { alphahash_fragment: bf, alphahash_pars_fragment: Mf, alphamap_fragment: Sf, alphamap_pars_fragment: wf, alphatest_fragment: Tf, alphatest_pars_fragment: Ef, aomap_fragment: Af, aomap_pars_fragment: Cf, batching_pars_vertex: Rf, batching_vertex: Pf, begin_vertex: If, beginnormal_vertex: Lf, bsdfs: Df, iridescence_fragment: Nf, bumpmap_pars_fragment: Uf, clipping_planes_fragment: Ff, clipping_planes_pars_fragment: Of,
  clipping_planes_pars_vertex: Bf, clipping_planes_vertex: kf, color_fragment: zf, color_pars_fragment: Vf, color_pars_vertex: Gf, color_vertex: Hf, common: Wf, cube_uv_reflection_fragment: Xf, defaultnormal_vertex: qf, displacementmap_pars_vertex: Yf, displacementmap_vertex: $f, emissivemap_fragment: Zf, emissivemap_pars_fragment: Jf, colorspace_fragment: Kf, colorspace_pars_fragment: jf, envmap_fragment: Qf,
  envmap_common_pars_fragment: ep, envmap_pars_fragment: tp, envmap_pars_vertex: np, envmap_physical_pars_fragment: fp, envmap_vertex: ip, fog_vertex: sp, fog_pars_vertex: rp, fog_fragment: ap, fog_pars_fragment: op, gradientmap_pars_fragment: lp, lightmap_pars_fragment: cp, lights_lambert_fragment: hp, lights_lambert_pars_fragment: up, lights_pars_begin: dp, lights_toon_fragment: pp, lights_toon_pars_fragment: mp,
  lights_phong_fragment: gp, lights_phong_pars_fragment: xp, lights_physical_fragment: _p, lights_physical_pars_fragment: vp, lights_fragment_begin: yp, lights_fragment_maps: bp, lights_fragment_end: Mp, lightprobes_pars_fragment: Sp, logdepthbuf_fragment: wp, logdepthbuf_pars_fragment: Tp, logdepthbuf_pars_vertex: Ep, logdepthbuf_vertex: Ap, map_fragment: Cp, map_pars_fragment: Rp, map_particle_fragment: Pp,
  map_particle_pars_fragment: Ip, metalnessmap_fragment: Lp, metalnessmap_pars_fragment: Dp, morphinstance_vertex: Np, morphcolor_vertex: Up, morphnormal_vertex: Fp, morphtarget_pars_vertex: Op, morphtarget_vertex: Bp, normal_fragment_begin: kp, normal_fragment_maps: zp, normal_pars_fragment: Vp, normal_pars_vertex: Gp, normal_vertex: Hp, normalmap_pars_fragment: Wp, clearcoat_normal_fragment_begin: Xp,
  clearcoat_normal_fragment_maps: qp, clearcoat_pars_fragment: Yp, iridescence_pars_fragment: $p, opaque_fragment: Zp, packing: Jp, premultiplied_alpha_fragment: Kp, project_vertex: jp, dithering_fragment: Qp, dithering_pars_fragment: em, roughnessmap_fragment: tm, roughnessmap_pars_fragment: nm, shadowmap_pars_fragment: im, shadowmap_pars_vertex: sm, shadowmap_vertex: rm, shadowmask_pars_fragment: am,
  skinbase_vertex: om, skinning_pars_vertex: lm, skinning_vertex: cm, skinnormal_vertex: hm, specularmap_fragment: um, specularmap_pars_fragment: dm, tonemapping_fragment: fm, tonemapping_pars_fragment: pm, transmission_fragment: mm, transmission_pars_fragment: gm, uv_pars_fragment: xm, uv_pars_vertex: _m, uv_vertex: vm, worldpos_vertex: ym, background_vert: bm, background_frag: Mm, backgroundCube_vert: Sm,
  backgroundCube_frag: wm, cube_vert: Tm, cube_frag: Em, depth_vert: Am, depth_frag: Cm, distance_vert: Rm, distance_frag: Pm, equirect_vert: Im, equirect_frag: Lm, linedashed_vert: Dm, linedashed_frag: Nm, meshbasic_vert: Um, meshbasic_frag: Fm, meshlambert_vert: Om, meshlambert_frag: Bm, meshmatcap_vert: km, meshmatcap_frag: zm, meshnormal_vert: Vm, meshnormal_frag: Gm, meshphong_vert: Hm, meshphong_frag: Wm,
  meshphysical_vert: Xm, meshphysical_frag: qm, meshtoon_vert: Ym, meshtoon_frag: $m, points_vert: Zm, points_frag: Jm, shadow_vert: Km, shadow_frag: jm, sprite_vert: Qm, sprite_frag: e0 }, ye = { common: { diffuse: { value: new Ve(16777215) }, opacity: { value: 1 }, map: { value: null }, mapTransform: { value: new Be() }, alphaMap: { value: null }, alphaMapTransform: { value: new Be() }, alphaTest: {
  value: 0 } }, specularmap: { specularMap: { value: null }, specularMapTransform: { value: new Be() } }, envmap: { envMap: { value: null }, envMapRotation: { value: new Be() }, reflectivity: { value: 1 }, ior: { value: 1.5 }, refractionRatio: { value: 0.98 }, dfgLUT: { value: null } }, aomap: { aoMap: { value: null }, aoMapIntensity: { value: 1 }, aoMapTransform: { value: new Be() } }, lightmap: {
  lightMap: { value: null }, lightMapIntensity: { value: 1 }, lightMapTransform: { value: new Be() } }, bumpmap: { bumpMap: { value: null }, bumpMapTransform: { value: new Be() }, bumpScale: { value: 1 } }, normalmap: { normalMap: { value: null }, normalMapTransform: { value: new Be() }, normalScale: { value: new Ze(1, 1) } }, displacementmap: { displacementMap: { value: null }, displacementMapTransform: {
  value: new Be() }, displacementScale: { value: 1 }, displacementBias: { value: 0 } }, emissivemap: { emissiveMap: { value: null }, emissiveMapTransform: { value: new Be() } }, metalnessmap: { metalnessMap: { value: null }, metalnessMapTransform: { value: new Be() } }, roughnessmap: { roughnessMap: { value: null }, roughnessMapTransform: { value: new Be() } }, gradientmap: { gradientMap: { value: null } },
  fog: { fogDensity: { value: 25e-5 }, fogNear: { value: 1 }, fogFar: { value: 2e3 }, fogColor: { value: new Ve(16777215) } }, lights: { ambientLightColor: { value: [] }, lightProbe: { value: [] }, sunLights: { value: [], properties: { direction: {}, color: {} } }, sunLightShadows: { value: [], properties: { shadowIntensity: 1, shadowBias: {}, shadowNormalBias: {}, shadowRadius: {}, shadowMapSize: {} } },
  sunShadowMatrix: { value: [] }, sunShadowCascade: { value: [] }, directionalLights: { value: [], properties: { direction: {}, color: {} } }, directionalLightShadows: { value: [], properties: { shadowIntensity: 1, shadowBias: {}, shadowNormalBias: {}, shadowRadius: {}, shadowMapSize: {} } }, directionalShadowMatrix: { value: [] }, spotLights: { value: [], properties: { color: {}, position: {}, direction: {},
  distance: {}, coneCos: {}, penumbraCos: {}, decay: {} } }, spotLightShadows: { value: [], properties: { shadowIntensity: 1, shadowBias: {}, shadowNormalBias: {}, shadowRadius: {}, shadowMapSize: {} } }, spotLightMap: { value: [] }, spotLightMatrix: { value: [] }, pointLights: { value: [], properties: { color: {}, position: {}, decay: {}, distance: {} } }, pointLightShadows: { value: [], properties: {
  shadowIntensity: 1, shadowBias: {}, shadowNormalBias: {}, shadowRadius: {}, shadowMapSize: {}, shadowCameraNear: {}, shadowCameraFar: {} } }, pointShadowMatrix: { value: [] }, hemisphereLights: { value: [], properties: { direction: {}, skyColor: {}, groundColor: {} } }, rectAreaLights: { value: [], properties: { color: {}, position: {}, width: {}, height: {} } }, ltc_1: { value: null }, ltc_2: {
  value: null }, probesSH: { value: null }, probesMin: { value: new $() }, probesMax: { value: new $() }, probesResolution: { value: new $() } }, points: { diffuse: { value: new Ve(16777215) }, opacity: { value: 1 }, size: { value: 1 }, scale: { value: 1 }, map: { value: null }, alphaMap: { value: null }, alphaMapTransform: { value: new Be() }, alphaTest: { value: 0 }, uvTransform: { value: new Be() } },
  sprite: { diffuse: { value: new Ve(16777215) }, opacity: { value: 1 }, center: { value: new Ze(0.5, 0.5) }, rotation: { value: 0 }, map: { value: null }, mapTransform: { value: new Be() }, alphaMap: { value: null }, alphaMapTransform: { value: new Be() }, alphaTest: { value: 0 } } }, $n = { basic: { uniforms: $t([ye.common, ye.specularmap, ye.envmap, ye.aomap, ye.lightmap, ye.fog]), vertexShader: We.
  meshbasic_vert, fragmentShader: We.meshbasic_frag }, lambert: { uniforms: $t([ye.common, ye.specularmap, ye.envmap, ye.aomap, ye.lightmap, ye.emissivemap, ye.bumpmap, ye.normalmap, ye.displacementmap, ye.fog, ye.lights, { emissive: { value: new Ve(0) }, envMapIntensity: { value: 1 } }]), vertexShader: We.meshlambert_vert, fragmentShader: We.meshlambert_frag }, phong: { uniforms: $t([ye.common, ye.
  specularmap, ye.envmap, ye.aomap, ye.lightmap, ye.emissivemap, ye.bumpmap, ye.normalmap, ye.displacementmap, ye.fog, ye.lights, { emissive: { value: new Ve(0) }, specular: { value: new Ve(1118481) }, shininess: { value: 30 }, envMapIntensity: { value: 1 } }]), vertexShader: We.meshphong_vert, fragmentShader: We.meshphong_frag }, standard: { uniforms: $t([ye.common, ye.envmap, ye.aomap, ye.lightmap,
  ye.emissivemap, ye.bumpmap, ye.normalmap, ye.displacementmap, ye.roughnessmap, ye.metalnessmap, ye.fog, ye.lights, { emissive: { value: new Ve(0) }, roughness: { value: 1 }, metalness: { value: 0 }, envMapIntensity: { value: 1 } }]), vertexShader: We.meshphysical_vert, fragmentShader: We.meshphysical_frag }, toon: { uniforms: $t([ye.common, ye.aomap, ye.lightmap, ye.emissivemap, ye.bumpmap, ye.normalmap,
  ye.displacementmap, ye.gradientmap, ye.fog, ye.lights, { emissive: { value: new Ve(0) } }]), vertexShader: We.meshtoon_vert, fragmentShader: We.meshtoon_frag }, matcap: { uniforms: $t([ye.common, ye.bumpmap, ye.normalmap, ye.displacementmap, ye.fog, { matcap: { value: null } }]), vertexShader: We.meshmatcap_vert, fragmentShader: We.meshmatcap_frag }, points: { uniforms: $t([ye.points, ye.fog]), vertexShader: We.
  points_vert, fragmentShader: We.points_frag }, dashed: { uniforms: $t([ye.common, ye.fog, { scale: { value: 1 }, dashSize: { value: 1 }, totalSize: { value: 2 } }]), vertexShader: We.linedashed_vert, fragmentShader: We.linedashed_frag }, depth: { uniforms: $t([ye.common, ye.displacementmap]), vertexShader: We.depth_vert, fragmentShader: We.depth_frag }, normal: { uniforms: $t([ye.common, ye.bumpmap,
  ye.normalmap, ye.displacementmap, { opacity: { value: 1 } }]), vertexShader: We.meshnormal_vert, fragmentShader: We.meshnormal_frag }, sprite: { uniforms: $t([ye.sprite, ye.fog]), vertexShader: We.sprite_vert, fragmentShader: We.sprite_frag }, background: { uniforms: { uvTransform: { value: new Be() }, t2D: { value: null }, backgroundIntensity: { value: 1 } }, vertexShader: We.background_vert, fragmentShader: We.
  background_frag }, backgroundCube: { uniforms: { envMap: { value: null }, backgroundBlurriness: { value: 0 }, backgroundIntensity: { value: 1 }, backgroundRotation: { value: new Be() } }, vertexShader: We.backgroundCube_vert, fragmentShader: We.backgroundCube_frag }, cube: { uniforms: { tCube: { value: null }, tFlip: { value: -1 }, opacity: { value: 1 } }, vertexShader: We.cube_vert, fragmentShader: We.
  cube_frag }, equirect: { uniforms: { tEquirect: { value: null } }, vertexShader: We.equirect_vert, fragmentShader: We.equirect_frag }, distance: { uniforms: $t([ye.common, ye.displacementmap, { referencePosition: { value: new $() }, nearDistance: { value: 1 }, farDistance: { value: 1e3 } }]), vertexShader: We.distance_vert, fragmentShader: We.distance_frag }, shadow: { uniforms: $t([ye.lights, ye.
  fog, { color: { value: new Ve(0) }, opacity: { value: 1 } }]), vertexShader: We.shadow_vert, fragmentShader: We.shadow_frag } };
  $n.physical = { uniforms: $t([$n.standard.uniforms, { clearcoat: { value: 0 }, clearcoatMap: { value: null }, clearcoatMapTransform: { value: new Be() }, clearcoatNormalMap: { value: null }, clearcoatNormalMapTransform: { value: new Be() }, clearcoatNormalScale: { value: new Ze(1, 1) }, clearcoatRoughness: { value: 0 }, clearcoatRoughnessMap: { value: null }, clearcoatRoughnessMapTransform: { value: new Be() },
  dispersion: { value: 0 }, retroreflectivity: { value: 0 }, iridescence: { value: 0 }, iridescenceMap: { value: null }, iridescenceMapTransform: { value: new Be() }, iridescenceIOR: { value: 1.3 }, iridescenceThicknessMinimum: { value: 100 }, iridescenceThicknessMaximum: { value: 400 }, iridescenceThicknessMap: { value: null }, iridescenceThicknessMapTransform: { value: new Be() }, sheen: { value: 0 },
  sheenColor: { value: new Ve(0) }, sheenColorMap: { value: null }, sheenColorMapTransform: { value: new Be() }, sheenRoughness: { value: 1 }, sheenRoughnessMap: { value: null }, sheenRoughnessMapTransform: { value: new Be() }, transmission: { value: 0 }, transmissionMap: { value: null }, transmissionMapTransform: { value: new Be() }, transmissionSamplerSize: { value: new Ze() }, transmissionSamplerMap: {
  value: null }, thickness: { value: 0 }, thicknessMap: { value: null }, thicknessMapTransform: { value: new Be() }, attenuationDistance: { value: 0 }, attenuationColor: { value: new Ve(0) }, specularColor: { value: new Ve(1, 1, 1) }, specularColorMap: { value: null }, specularColorMapTransform: { value: new Be() }, specularIntensity: { value: 1 }, specularIntensityMap: { value: null }, specularIntensityMapTransform: {
  value: new Be() }, anisotropyVector: { value: new Ze() }, anisotropyMap: { value: null }, anisotropyMapTransform: { value: new Be() } }]), vertexShader: We.meshphysical_vert, fragmentShader: We.meshphysical_frag };
  var zo = { r: 0, b: 0, g: 0 }, t0 = new vt(), qu = new Be();
  qu.set(-1, 0, 0, 0, 1, 0, 0, 0, 1);
  function n0(i, e, t, n, s, r) {
    let a = new Ve(0), o = s === true ? 0 : 1, c, l, h = null, d = 0, u = null;
    function f(E) {
      let P = E.isScene === true ? E.background : null;
      if (P && P.isTexture) {
        let v = E.backgroundBlurriness > 0;
        P = e.get(P, v);
      }
      return P;
    }
    function g(E) {
      let P = false, v = f(E);
      v === null ? m(a, o) : v && v.isColor && (m(v, 1), P = true);
      let S = i.xr.getEnvironmentBlendMode();
      S === "additive" ? t.buffers.color.setClear(0, 0, 0, 1, r) : S === "alpha-blend" && t.buffers.color.setClear(0, 0, 0, 0, r), (i.autoClear || P) && (t.buffers.depth.setTest(true), t.buffers.depth.setMask(true), t.buffers.color.setMask(true), i.clear(i.autoClearColor, i.autoClearDepth, i.autoClearStencil));
    }
    function y(E, P) {
      let v = f(P);
      v && (v.isCubeTexture || v.mapping === xr) ? (l === void 0 && (l = new nt(new gn(1, 1, 1), new Lt({ name: "BackgroundCubeMaterial", uniforms: qi($n.backgroundCube.uniforms), vertexShader: $n.backgroundCube.vertexShader, fragmentShader: $n.backgroundCube.fragmentShader, side: en, depthTest: false, depthWrite: false, fog: false, allowOverride: false })), l.geometry.deleteAttribute("normal"), l.
      geometry.deleteAttribute("uv"), l.onBeforeRender = function(S, w, I) {
        this.matrixWorld.copyPosition(I.matrixWorld);
      }, Object.defineProperty(l.material, "envMap", { get: function() {
        return this.uniforms.envMap.value;
      } }), n.update(l)), l.material.uniforms.envMap.value = v, l.material.uniforms.backgroundBlurriness.value = P.backgroundBlurriness, l.material.uniforms.backgroundIntensity.value = P.backgroundIntensity, l.material.uniforms.backgroundRotation.value.setFromMatrix4(t0.makeRotationFromEuler(P.backgroundRotation)).transpose(), v.isCubeTexture && v.isRenderTargetTexture === false && l.material.uniforms.
      backgroundRotation.value.premultiply(qu), l.material.toneMapped = qe.getTransfer(v.colorSpace) !== tt, (h !== v || d !== v.version || u !== i.toneMapping) && (l.material.needsUpdate = true, h = v, d = v.version, u = i.toneMapping), l.layers.enableAll(), E.unshift(l, l.geometry, l.material, 0, 0, null)) : v && v.isTexture && (c === void 0 && (c = new nt(new Gt(2, 2), new Lt({ name: "Backgroun\
dMaterial", uniforms: qi($n.background.uniforms), vertexShader: $n.background.vertexShader, fragmentShader: $n.background.fragmentShader, side: wi, depthTest: false, depthWrite: false, fog: false, allowOverride: false })), c.geometry.deleteAttribute("normal"), Object.defineProperty(c.material, "map", { get: function() {
        return this.uniforms.t2D.value;
      } }), n.update(c)), c.material.uniforms.t2D.value = v, c.material.uniforms.backgroundIntensity.value = P.backgroundIntensity, c.material.toneMapped = qe.getTransfer(v.colorSpace) !== tt, v.matrixAutoUpdate === true && v.updateMatrix(), c.material.uniforms.uvTransform.value.copy(v.matrix), (h !== v || d !== v.version || u !== i.toneMapping) && (c.material.needsUpdate = true, h = v, d = v.version,
      u = i.toneMapping), c.layers.enableAll(), E.unshift(c, c.geometry, c.material, 0, 0, null));
    }
    function m(E, P) {
      E.getRGB(zo, mc(i)), t.buffers.color.setClear(zo.r, zo.g, zo.b, P, r);
    }
    function p() {
      l !== void 0 && (l.geometry.dispose(), l.material.dispose(), l = void 0), c !== void 0 && (c.geometry.dispose(), c.material.dispose(), c = void 0);
    }
    return { getClearColor: function() {
      return a;
    }, setClearColor: function(E, P = 1) {
      a.set(E), o = P, m(a, o);
    }, getClearAlpha: function() {
      return o;
    }, setClearAlpha: function(E) {
      o = E, m(a, o);
    }, render: g, addToRenderList: y, dispose: p };
  }
  function i0(i, e) {
    let t = i.getParameter(i.MAX_VERTEX_ATTRIBS), n = {}, s = u(null), r = s, a = false;
    function o(G, W, Y, U, D) {
      let F = false, H = d(G, U, Y, W);
      r !== H && (r = H, l(r.object)), F = f(G, U, Y, D), F && g(G, U, Y, D), D !== null && e.update(D, i.ELEMENT_ARRAY_BUFFER), (F || a) && (a = false, v(G, W, Y, U), D !== null && i.bindBuffer(i.ELEMENT_ARRAY_BUFFER, e.get(D).buffer));
    }
    function c() {
      return i.createVertexArray();
    }
    function l(G) {
      return i.bindVertexArray(G);
    }
    function h(G) {
      return i.deleteVertexArray(G);
    }
    function d(G, W, Y, U) {
      let D = U.wireframe === true, F = n[W.id];
      F === void 0 && (F = {}, n[W.id] = F);
      let H = G.isInstancedMesh === true ? G.id : 0, ie = F[H];
      ie === void 0 && (ie = {}, F[H] = ie);
      let Z = ie[Y.id];
      Z === void 0 && (Z = {}, ie[Y.id] = Z);
      let ae = Z[D];
      return ae === void 0 && (ae = u(c()), Z[D] = ae), ae;
    }
    function u(G) {
      let W = [], Y = [], U = [];
      for (let D = 0; D < t; D++) W[D] = 0, Y[D] = 0, U[D] = 0;
      return { geometry: null, program: null, wireframe: false, newAttributes: W, enabledAttributes: Y, attributeDivisors: U, object: G, attributes: {}, index: null };
    }
    function f(G, W, Y, U) {
      let D = r.attributes, F = W.attributes, H = 0, ie = Y.getAttributes();
      for (let Z in ie) if (ie[Z].location >= 0) {
        let le = D[Z], me = F[Z];
        if (me === void 0 && (Z === "instanceMatrix" && G.instanceMatrix && (me = G.instanceMatrix), Z === "instanceColor" && G.instanceColor && (me = G.instanceColor)), le === void 0 || le.attribute !== me || me && le.data !== me.data) return true;
        H++;
      }
      return r.attributesNum !== H || r.index !== U;
    }
    function g(G, W, Y, U) {
      let D = {}, F = W.attributes, H = 0, ie = Y.getAttributes();
      for (let Z in ie) if (ie[Z].location >= 0) {
        let le = F[Z];
        le === void 0 && (Z === "instanceMatrix" && G.instanceMatrix && (le = G.instanceMatrix), Z === "instanceColor" && G.instanceColor && (le = G.instanceColor));
        let me = {};
        me.attribute = le, le && le.data && (me.data = le.data), D[Z] = me, H++;
      }
      r.attributes = D, r.attributesNum = H, r.index = U;
    }
    function y() {
      let G = r.newAttributes;
      for (let W = 0, Y = G.length; W < Y; W++) G[W] = 0;
    }
    function m(G) {
      p(G, 0);
    }
    function p(G, W) {
      let Y = r.newAttributes, U = r.enabledAttributes, D = r.attributeDivisors;
      Y[G] = 1, U[G] === 0 && (i.enableVertexAttribArray(G), U[G] = 1), D[G] !== W && (i.vertexAttribDivisor(G, W), D[G] = W);
    }
    function E() {
      let G = r.newAttributes, W = r.enabledAttributes;
      for (let Y = 0, U = W.length; Y < U; Y++) W[Y] !== G[Y] && (i.disableVertexAttribArray(Y), W[Y] = 0);
    }
    function P(G, W, Y, U, D, F, H) {
      H === true ? i.vertexAttribIPointer(G, W, Y, D, F) : i.vertexAttribPointer(G, W, Y, U, D, F);
    }
    function v(G, W, Y, U) {
      y();
      let D = U.attributes, F = Y.getAttributes(), H = W.defaultAttributeValues;
      for (let ie in F) {
        let Z = F[ie];
        if (Z.location >= 0) {
          let ae = D[ie];
          if (ae === void 0 && (ie === "instanceMatrix" && G.instanceMatrix && (ae = G.instanceMatrix), ie === "instanceColor" && G.instanceColor && (ae = G.instanceColor)), ae !== void 0) {
            let le = ae.normalized, me = ae.itemSize, _e = e.get(ae);
            if (_e === void 0) continue;
            let re = _e.buffer, ee = _e.type, ne = _e.bytesPerElement, O = ee === i.INT || ee === i.UNSIGNED_INT || ae.gpuType === to;
            if (ae.isInterleavedBufferAttribute) {
              let X = ae.data, de = X.stride, we = ae.offset;
              if (X.isInstancedInterleavedBuffer) {
                for (let ge = 0; ge < Z.locationSize; ge++) p(Z.location + ge, X.meshPerAttribute);
                G.isInstancedMesh !== true && U._maxInstanceCount === void 0 && (U._maxInstanceCount = X.meshPerAttribute * X.count);
              } else for (let ge = 0; ge < Z.locationSize; ge++) m(Z.location + ge);
              i.bindBuffer(i.ARRAY_BUFFER, re);
              for (let ge = 0; ge < Z.locationSize; ge++) P(Z.location + ge, me / Z.locationSize, ee, le, de * ne, (we + me / Z.locationSize * ge) * ne, O);
            } else {
              if (ae.isInstancedBufferAttribute) {
                for (let X = 0; X < Z.locationSize; X++) p(Z.location + X, ae.meshPerAttribute);
                G.isInstancedMesh !== true && U._maxInstanceCount === void 0 && (U._maxInstanceCount = ae.meshPerAttribute * ae.count);
              } else for (let X = 0; X < Z.locationSize; X++) m(Z.location + X);
              i.bindBuffer(i.ARRAY_BUFFER, re);
              for (let X = 0; X < Z.locationSize; X++) P(Z.location + X, me / Z.locationSize, ee, le, me * ne, me / Z.locationSize * X * ne, O);
            }
          } else if (H !== void 0) {
            let le = H[ie];
            if (le !== void 0) switch (le.length) {
              case 2:
                i.vertexAttrib2fv(Z.location, le);
                break;
              case 3:
                i.vertexAttrib3fv(Z.location, le);
                break;
              case 4:
                i.vertexAttrib4fv(Z.location, le);
                break;
              default:
                i.vertexAttrib1fv(Z.location, le);
            }
          }
        }
      }
      E();
    }
    function S() {
      C();
      for (let G in n) {
        let W = n[G];
        for (let Y in W) {
          let U = W[Y];
          for (let D in U) {
            let F = U[D];
            for (let H in F) h(F[H].object), delete F[H];
            delete U[D];
          }
        }
        delete n[G];
      }
    }
    function w(G) {
      if (n[G.id] === void 0) return;
      let W = n[G.id];
      for (let Y in W) {
        let U = W[Y];
        for (let D in U) {
          let F = U[D];
          for (let H in F) h(F[H].object), delete F[H];
          delete U[D];
        }
      }
      delete n[G.id];
    }
    function I(G) {
      for (let W in n) {
        let Y = n[W];
        for (let U in Y) {
          let D = Y[U];
          if (D[G.id] === void 0) continue;
          let F = D[G.id];
          for (let H in F) h(F[H].object), delete F[H];
          delete D[G.id];
        }
      }
    }
    function _(G) {
      for (let W in n) {
        let Y = n[W], U = G.isInstancedMesh === true ? G.id : 0, D = Y[U];
        if (D !== void 0) {
          for (let F in D) {
            let H = D[F];
            for (let ie in H) h(H[ie].object), delete H[ie];
            delete D[F];
          }
          delete Y[U], Object.keys(Y).length === 0 && delete n[W];
        }
      }
    }
    function C() {
      N(), a = true, r !== s && (r = s, l(r.object));
    }
    function N() {
      s.geometry = null, s.program = null, s.wireframe = false;
    }
    return { setup: o, reset: C, resetDefaultState: N, dispose: S, releaseStatesOfGeometry: w, releaseStatesOfObject: _, releaseStatesOfProgram: I, initAttributes: y, enableAttribute: m, disableUnusedAttributes: E };
  }
  function s0(i, e, t) {
    let n;
    function s(c) {
      n = c;
    }
    function r(c, l) {
      i.drawArrays(n, c, l), t.update(l, n, 1);
    }
    function a(c, l, h) {
      h !== 0 && (i.drawArraysInstanced(n, c, l, h), t.update(l, n, h));
    }
    function o(c, l, h) {
      if (h === 0) return;
      e.get("WEBGL_multi_draw").multiDrawArraysWEBGL(n, c, 0, l, 0, h);
      let u = 0;
      for (let f = 0; f < h; f++) u += l[f];
      t.update(u, n, 1);
    }
    this.setMode = s, this.render = r, this.renderInstances = a, this.renderMultiDraw = o;
  }
  function r0(i, e, t, n) {
    let s;
    function r() {
      if (s !== void 0) return s;
      if (e.has("EXT_texture_filter_anisotropic") === true) {
        let I = e.get("EXT_texture_filter_anisotropic");
        s = i.getParameter(I.MAX_TEXTURE_MAX_ANISOTROPY_EXT);
      } else s = 0;
      return s;
    }
    function a(I) {
      return !(I !== xn && n.convert(I) !== i.getParameter(i.IMPLEMENTATION_COLOR_READ_FORMAT));
    }
    function o(I) {
      let _ = I === Un && (e.has("EXT_color_buffer_half_float") || e.has("EXT_color_buffer_float"));
      return !(I !== an && I !== Nn && !_ && n.convert(I) !== i.getParameter(i.IMPLEMENTATION_COLOR_READ_TYPE));
    }
    function c(I) {
      if (I === "highp") {
        if (i.getShaderPrecisionFormat(i.VERTEX_SHADER, i.HIGH_FLOAT).precision > 0 && i.getShaderPrecisionFormat(i.FRAGMENT_SHADER, i.HIGH_FLOAT).precision > 0) return "highp";
        I = "mediump";
      }
      return I === "mediump" && i.getShaderPrecisionFormat(i.VERTEX_SHADER, i.MEDIUM_FLOAT).precision > 0 && i.getShaderPrecisionFormat(i.FRAGMENT_SHADER, i.MEDIUM_FLOAT).precision > 0 ? "mediump" : "lowp";
    }
    let l = t.precision !== void 0 ? t.precision : "highp", h = c(l);
    h !== l && (Fe("WebGLRenderer:", l, "not supported, using", h, "instead."), l = h);
    let d = t.logarithmicDepthBuffer === true, u = t.reversedDepthBuffer === true && e.has("EXT_clip_control");
    t.reversedDepthBuffer === true && u === false && Fe("WebGLRenderer: Unable to use reversed depth buffer due to missing EXT_clip_control extension. Fallback to default depth buffer.");
    let f = i.getParameter(i.MAX_TEXTURE_IMAGE_UNITS), g = i.getParameter(i.MAX_VERTEX_TEXTURE_IMAGE_UNITS), y = i.getParameter(i.MAX_TEXTURE_SIZE), m = i.getParameter(i.MAX_CUBE_MAP_TEXTURE_SIZE), p = i.getParameter(i.MAX_VERTEX_ATTRIBS), E = i.getParameter(i.MAX_VERTEX_UNIFORM_VECTORS), P = i.getParameter(i.MAX_VARYING_VECTORS), v = i.getParameter(i.MAX_FRAGMENT_UNIFORM_VECTORS), S = i.getParameter(
    i.MAX_SAMPLES), w = i.getParameter(i.SAMPLES);
    return { isWebGL2: true, getMaxAnisotropy: r, getMaxPrecision: c, textureFormatReadable: a, textureTypeReadable: o, precision: l, logarithmicDepthBuffer: d, reversedDepthBuffer: u, maxTextures: f, maxVertexTextures: g, maxTextureSize: y, maxCubemapSize: m, maxAttributes: p, maxVertexUniforms: E, maxVaryings: P, maxFragmentUniforms: v, maxSamples: S, samples: w };
  }
  function a0(i) {
    let e = this, t = null, n = 0, s = false, r = false, a = new Pn(), o = new Be(), c = { value: null, needsUpdate: false };
    this.uniform = c, this.numPlanes = 0, this.numIntersection = 0, this.init = function(d, u) {
      let f = d.length !== 0 || u || n !== 0 || s;
      return s = u, n = d.length, f;
    }, this.beginShadows = function() {
      r = true, h(null);
    }, this.endShadows = function() {
      r = false;
    }, this.setGlobalState = function(d, u) {
      t = h(d, u, 0);
    }, this.setState = function(d, u, f) {
      let g = d.clippingPlanes, y = d.clipIntersection, m = d.clipShadows, p = i.get(d);
      if (!s || g === null || g.length === 0 || r && !m) r ? h(null) : l();
      else {
        let E = r ? 0 : n, P = E * 4, v = p.clippingState || null;
        c.value = v, v = h(g, u, P, f);
        for (let S = 0; S !== P; ++S) v[S] = t[S];
        p.clippingState = v, this.numIntersection = y ? this.numPlanes : 0, this.numPlanes += E;
      }
    };
    function l() {
      c.value !== t && (c.value = t, c.needsUpdate = n > 0), e.numPlanes = n, e.numIntersection = 0;
    }
    function h(d, u, f, g) {
      let y = d !== null ? d.length : 0, m = null;
      if (y !== 0) {
        if (m = c.value, g !== true || m === null) {
          let p = f + y * 4, E = u.matrixWorldInverse;
          o.getNormalMatrix(E), (m === null || m.length < p) && (m = new Float32Array(p));
          for (let P = 0, v = f; P !== y; ++P, v += 4) a.copy(d[P]).applyMatrix4(E, o), a.normal.toArray(m, v), m[v + 3] = a.constant;
        }
        c.value = m, c.needsUpdate = true;
      }
      return e.numPlanes = y, e.numIntersection = 0, m;
    }
  }
  var Ds = 4, o0 = 6, l0 = 20, c0 = 256, Er = new Es(), wu = new Ve(), vc = null, yc = 0, bc = 0, Mc = false, h0 = new $(), Yi = new $(), Go = class {
    constructor(e) {
      this._renderer = e, this._pingPongRenderTarget = null, this._lodMax = 0, this._cubeSize = 0, this._sizeLods = [], this._lodMeshes = [], this._backgroundBox = null, this._cubemapMaterial = null, this._equirectMaterial = null, this._blurMaterial = null, this._ggxMaterial = null;
    }
    fromScene(e, t = 0, n = 0.1, s = 100, r = {}) {
      let { size: a = 256, position: o = h0 } = r;
      vc = this._renderer.getRenderTarget(), yc = this._renderer.getActiveCubeFace(), bc = this._renderer.getActiveMipmapLevel(), Mc = this._renderer.xr.enabled, this._renderer.xr.enabled = false, this._setSize(a);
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
      this._cubemapMaterial === null && (this._cubemapMaterial = Au(), this._compileMaterial(this._cubemapMaterial));
    }
    compileEquirectangularShader() {
      this._equirectMaterial === null && (this._equirectMaterial = Eu(), this._compileMaterial(this._equirectMaterial));
    }
    dispose() {
      this._dispose(), this._cubemapMaterial !== null && this._cubemapMaterial.dispose(), this._equirectMaterial !== null && this._equirectMaterial.dispose(), this._backgroundBox !== null && (this._backgroundBox.geometry.dispose(), this._backgroundBox.material.dispose());
    }
    _setSize(e) {
      this._lodMax = Math.floor(Math.log2(e)), this._cubeSize = Math.pow(2, this._lodMax);
    }
    _dispose() {
      this._blurMaterial !== null && this._blurMaterial.dispose(), this._ggxMaterial !== null && this._ggxMaterial.dispose(), this._pingPongRenderTarget !== null && this._pingPongRenderTarget.dispose();
      for (let e = 0; e < this._lodMeshes.length; e++) this._lodMeshes[e].geometry.dispose();
    }
    _cleanup(e) {
      this._renderer.setRenderTarget(vc, yc, bc), this._renderer.xr.enabled = Mc, e.scissorTest = false, Ls(e, 0, 0, e.width, e.height);
    }
    _fromTexture(e, t) {
      e.mapping === Ti || e.mapping === Xi ? this._setSize(e.image.length === 0 ? 16 : e.image[0].width || e.image[0].image.width) : this._setSize(e.image.width / 4), vc = this._renderer.getRenderTarget(), yc = this._renderer.getActiveCubeFace(), bc = this._renderer.getActiveMipmapLevel(), Mc = this._renderer.xr.enabled, this._renderer.xr.enabled = false;
      let n = t || this._allocateTargets();
      return this._textureToCubeUV(e, n), this._applyPMREM(n), this._cleanup(n), n;
    }
    _allocateTargets() {
      let e = 3 * Math.max(this._cubeSize, 112), t = 4 * this._cubeSize, n = { magFilter: zt, minFilter: zt, generateMipmaps: false, type: Un, format: xn, colorSpace: Qs, depthBuffer: false }, s = Tu(e, t, n);
      if (this._pingPongRenderTarget === null || this._pingPongRenderTarget.width !== e || this._pingPongRenderTarget.height !== t) {
        this._pingPongRenderTarget !== null && this._dispose(), this._pingPongRenderTarget = Tu(e, t, n);
        let { _lodMax: r } = this;
        ({ lodMeshes: this._lodMeshes, sizeLods: this._sizeLods } = u0(r)), this._blurMaterial = f0(r, e, t), this._ggxMaterial = d0(r, e, t);
      }
      return s;
    }
    _compileMaterial(e) {
      let t = new nt(new Pt(), e);
      this._renderer.compile(t, Er);
    }
    _sceneToCubeUV(e, t, n, s, r) {
      let c = new Yt(90, 1, t, n), l = [1, -1, 1, 1, 1, 1], h = [1, 1, 1, -1, -1, -1], d = this._renderer, u = d.autoClear, f = d.toneMapping;
      d.getClearColor(wu), d.toneMapping = Ln, d.autoClear = false, d.state.buffers.depth.getReversed() && (d.setRenderTarget(s), d.clearDepth(), d.setRenderTarget(null)), this._backgroundBox === null && (this._backgroundBox = new nt(new gn(), new Qt({ name: "PMREM.Background", side: en, depthWrite: false, depthTest: false })));
      let y = this._backgroundBox, m = y.material, p = false, E = e.background;
      E ? E.isColor && (m.color.copy(E), e.background = null, p = true) : (m.color.copy(wu), p = true);
      for (let P = 0; P < 6; P++) {
        let v = P % 3;
        v === 0 ? (c.up.set(0, l[P], 0), c.position.set(r.x, r.y, r.z), c.lookAt(r.x + h[P], r.y, r.z)) : v === 1 ? (c.up.set(0, 0, l[P]), c.position.set(r.x, r.y, r.z), c.lookAt(r.x, r.y + h[P], r.z)) : (c.up.set(0, l[P], 0), c.position.set(r.x, r.y, r.z), c.lookAt(r.x, r.y, r.z + h[P]));
        let S = this._cubeSize;
        Ls(s, v * S, P > 2 ? S : 0, S, S), d.setRenderTarget(s), p && d.render(y, c), d.render(e, c);
      }
      d.toneMapping = f, d.autoClear = u, e.background = E;
    }
    _textureToCubeUV(e, t) {
      let n = this._renderer, s = e.mapping === Ti || e.mapping === Xi;
      s ? (this._cubemapMaterial === null && (this._cubemapMaterial = Au()), this._cubemapMaterial.uniforms.flipEnvMap.value = e.isRenderTargetTexture === false ? -1 : 1) : this._equirectMaterial === null && (this._equirectMaterial = Eu());
      let r = s ? this._cubemapMaterial : this._equirectMaterial, a = this._lodMeshes[0];
      a.material = r;
      let o = r.uniforms;
      o.envMap.value = e;
      let c = this._cubeSize;
      Ls(t, 0, 0, 3 * c, 2 * c), n.setRenderTarget(t), n.render(a, Er);
    }
    _applyPMREM(e) {
      let t = this._renderer, n = t.autoClear;
      t.autoClear = false;
      let s = this._lodMeshes.length;
      for (let r = 1; r < s; r++) this._applyGGXFilter(e, r - 1, r);
      t.autoClear = n;
    }
    _applyGGXFilter(e, t, n) {
      let s = this._renderer, r = this._pingPongRenderTarget, a = this._ggxMaterial, o = this._lodMeshes[n];
      o.material = a;
      let c = a.uniforms, l = n / (this._lodMeshes.length - 1), h = t / (this._lodMeshes.length - 1), d = Math.sqrt(l * l - h * h), u = l * 1.25, f = d * u, { _lodMax: g } = this, y = this._sizeLods[n], m = 3 * y * (n > g - Ds ? n - g + Ds : 0), p = 4 * (this._cubeSize - y);
      c.envMap.value = e.texture, c.roughness.value = f, c.mipInt.value = g - t, Ls(r, m, p, 3 * y, 2 * y), s.setRenderTarget(r), s.render(o, Er), c.envMap.value = r.texture, c.roughness.value = 0, c.mipInt.value = g - n, Ls(e, m, p, 3 * y, 2 * y), s.setRenderTarget(e), s.render(o, Er);
    }
    _blur(e, t, n, s) {
      let r = this._pingPongRenderTarget, a = Math.min(s, Math.PI) / Math.SQRT2;
      this._blurPass(e, r, t, n, a), this._blurPass(r, e, n, n, a);
    }
    _blurPass(e, t, n, s, r) {
      let a = this._renderer, o = this._blurMaterial, c = this._lodMeshes[s];
      c.material = o;
      let l = o.uniforms;
      l.envMap.value = e.texture, l.sigma.value = r, l.mipInt.value = this._lodMax - n;
      let h = this._sizeLods[s], d = 3 * h * (s > this._lodMax - Ds ? s - this._lodMax + Ds : 0), u = 4 * (this._cubeSize - h);
      Ls(t, d, u, 3 * h, 2 * h), a.setRenderTarget(t), a.render(c, Er);
    }
  };
  function u0(i) {
    let e = [], t = [], n = i, s = i - Ds + 1 + o0;
    for (let r = 0; r < s; r++) {
      let a = Math.pow(2, n);
      e.push(a);
      let o = 1 / (a - 2), c = -o, l = 1 + o, h = [c, c, l, c, l, l, c, c, l, l, c, l], d = 6, u = 6, f = 3, g = new Float32Array(f * u * d), y = new Float32Array(f * u * d);
      for (let p = 0; p < d; p++) {
        let E = p % 3 * 2 / 3 - 1, P = p > 2 ? 0 : -1, v = [E, P, 0, E + 2 / 3, P, 0, E + 2 / 3, P + 1, 0, E, P, 0, E + 2 / 3, P + 1, 0, E, P + 1, 0];
        g.set(v, f * u * p);
        for (let S = 0; S < u; S++) {
          let w = h[S * 2] * 2 - 1, I = h[S * 2 + 1] * 2 - 1;
          p === 0 ? Yi.set(1, I, w) : p === 1 ? Yi.set(-w, 1, -I) : p === 2 ? Yi.set(-w, I, 1) : p === 3 ? Yi.set(-1, I, -w) : p === 4 ? Yi.set(-w, -1, I) : Yi.set(w, I, -1), Yi.toArray(y, (p * u + S) * f);
        }
      }
      let m = new Pt();
      m.setAttribute("position", new sn(g, f)), m.setAttribute("outputDirection", new sn(y, f)), t.push(new nt(m, null)), n > Ds && n--;
    }
    return { lodMeshes: t, sizeLods: e };
  }
  function Tu(i, e, t) {
    let n = new rn(i, e, t);
    return n.texture.mapping = xr, n.texture.name = "PMREM.cubeUv", n.scissorTest = true, n;
  }
  function Ls(i, e, t, n, s) {
    i.viewport.set(e, t, n, s), i.scissor.set(e, t, n, s);
  }
  function d0(i, e, t) {
    return new Lt({ name: "PMREMGGXConvolution", defines: { GGX_SAMPLES: c0, CUBEUV_TEXEL_WIDTH: 1 / e, CUBEUV_TEXEL_HEIGHT: 1 / t, CUBEUV_MAX_MIP: `${i}.0` }, uniforms: { envMap: { value: null }, roughness: { value: 0 }, mipInt: { value: 0 } }, vertexShader: Xo(), fragmentShader: `

			precision highp float;
			precision highp int;

			varying vec3 vOutputDirection;

			uniform sampler2D envMap;
			uniform float roughness;
			uniform float mipInt;

			#define ENVMAP_TYPE_CUBE_UV
			#include <cube_uv_reflection_fragment>

			#define PI 3.14159265359

			// Van der Corput radical inverse
			float radicalInverse_VdC(uint bits) {
				bits = (bits << 16u) | (bits >> 16u);
				bits = ((bits & 0x55555555u) << 1u) | ((bits & 0xAAAAAAAAu) >> 1u);
				bits = ((bits & 0x33333333u) << 2u) | ((bits & 0xCCCCCCCCu) >> 2u);
				bits = ((bits & 0x0F0F0F0Fu) << 4u) | ((bits & 0xF0F0F0F0u) >> 4u);
				bits = ((bits & 0x00FF00FFu) << 8u) | ((bits & 0xFF00FF00u) >> 8u);
				return float(bits) * 2.3283064365386963e-10; // / 0x100000000
			}

			// Hammersley sequence
			vec2 hammersley(uint i, uint N) {
				return vec2(float(i) / float(N), radicalInverse_VdC(i));
			}

			// GGX VNDF importance sampling (Eric Heitz 2018)
			// "Sampling the GGX Distribution of Visible Normals"
			// https://jcgt.org/published/0007/04/01/
			vec3 importanceSampleGGX_VNDF(vec2 Xi, vec3 V, float roughness) {
				float alpha = roughness * roughness;

				// Section 4.1: Orthonormal basis
				vec3 T1 = vec3(1.0, 0.0, 0.0);
				vec3 T2 = cross(V, T1);

				// Section 4.2: Parameterization of projected area
				float r = sqrt(Xi.x);
				float phi = 2.0 * PI * Xi.y;
				float t1 = r * cos(phi);
				float t2 = r * sin(phi);
				float s = 0.5 * (1.0 + V.z);
				t2 = (1.0 - s) * sqrt(1.0 - t1 * t1) + s * t2;

				// Section 4.3: Reprojection onto hemisphere
				vec3 Nh = t1 * T1 + t2 * T2 + sqrt(max(0.0, 1.0 - t1 * t1 - t2 * t2)) * V;

				// Section 3.4: Transform back to ellipsoid configuration
				return normalize(vec3(alpha * Nh.x, alpha * Nh.y, max(0.0, Nh.z)));
			}

			void main() {
				vec3 N = normalize(vOutputDirection);
				vec3 V = N; // Assume view direction equals normal for pre-filtering

				vec3 prefilteredColor = vec3(0.0);
				float totalWeight = 0.0;

				// For very low roughness, just sample the environment directly
				if (roughness < 0.001) {
					gl_FragColor = vec4(bilinearCubeUV(envMap, N, mipInt), 1.0);
					return;
				}

				// Tangent space basis for VNDF sampling
				vec3 up = abs(N.z) < 0.999 ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0);
				vec3 tangent = normalize(cross(up, N));
				vec3 bitangent = cross(N, tangent);

				for(uint i = 0u; i < uint(GGX_SAMPLES); i++) {
					vec2 Xi = hammersley(i, uint(GGX_SAMPLES));

					// For PMREM, V = N, so in tangent space V is always (0, 0, 1)
					vec3 H_tangent = importanceSampleGGX_VNDF(Xi, vec3(0.0, 0.0, 1.0), roughness);

					// Transform H back to world space
					vec3 H = normalize(tangent * H_tangent.x + bitangent * H_tangent.y + N * H_tangent.z);
					vec3 L = normalize(2.0 * dot(V, H) * H - V);

					float NdotL = max(dot(N, L), 0.0);

					if(NdotL > 0.0) {
						// Sample environment at fixed mip level
						// VNDF importance sampling handles the distribution filtering
						vec3 sampleColor = bilinearCubeUV(envMap, L, mipInt);

						// Weight by NdotL for the split-sum approximation
						// VNDF PDF naturally accounts for the visible microfacet distribution
						prefilteredColor += sampleColor * NdotL;
						totalWeight += NdotL;
					}
				}

				if (totalWeight > 0.0) {
					prefilteredColor = prefilteredColor / totalWeight;
				}

				gl_FragColor = vec4(prefilteredColor, 1.0);
			}
		`, blending: qn, depthTest: false, depthWrite: false });
  }
  function f0(i, e, t) {
    return new Lt({ name: "SphericalGaussianBlur", defines: { SAMPLES: l0, CUBEUV_TEXEL_WIDTH: 1 / e, CUBEUV_TEXEL_HEIGHT: 1 / t, CUBEUV_MAX_MIP: `${i}.0` }, uniforms: { envMap: { value: null }, sigma: { value: 0 }, mipInt: { value: 0 } }, vertexShader: Xo(), fragmentShader: `

			precision highp float;
			precision highp int;

			varying vec3 vOutputDirection;

			uniform sampler2D envMap;
			uniform float sigma;
			uniform float mipInt;

			#define ENVMAP_TYPE_CUBE_UV
			#include <cube_uv_reflection_fragment>

			#define PI 3.14159265359
			#define GOLDEN_ANGLE 2.39996322973

			void main() {

				if ( sigma == 0.0 ) {

					gl_FragColor = vec4( bilinearCubeUV( envMap, vOutputDirection, mipInt ), 1.0 );
					return;

				}

				vec3 outputDirection = normalize( vOutputDirection );

				vec3 up = abs( outputDirection.z ) < 0.999 ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 );
				vec3 tangent = normalize( cross( up, outputDirection ) );
				vec3 bitangent = cross( outputDirection, tangent );

				// Truncate the kernel at three standard deviations or at the antipode.
				float thetaMax = min( 3.0 * sigma, PI );
				float truncation = 1.0 - exp( - 0.5 * thetaMax * thetaMax / ( sigma * sigma ) );

				vec3 accumColor = vec3( 0.0 );
				float accumWeight = 0.0;

				for ( int i = 0; i < SAMPLES; i ++ ) {

					// Stratified inverse-CDF sampling of the Gaussian, placed on a golden-angle spiral.
					float stratum = ( float( i ) + 0.5 ) / float( SAMPLES );
					float theta = sigma * sqrt( - 2.0 * log( 1.0 - stratum * truncation ) );
					float phi = float( i ) * GOLDEN_ANGLE;

					vec3 offset = cos( phi ) * tangent + sin( phi ) * bitangent;
					vec3 sampleDirection = cos( theta ) * outputDirection + sin( theta ) * offset;

					// Correct the planar sample density to solid angle.
					float weight = sin( theta ) / theta;

					accumColor += weight * bilinearCubeUV( envMap, sampleDirection, mipInt );
					accumWeight += weight;

				}

				gl_FragColor = vec4( accumColor / accumWeight, 1.0 );

			}
		`, blending: qn, depthTest: false, depthWrite: false });
  }
  function Eu() {
    return new Lt({ name: "EquirectangularToCubeUV", uniforms: { envMap: { value: null } }, vertexShader: Xo(), fragmentShader: `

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
		`, blending: qn, depthTest: false, depthWrite: false });
  }
  function Au() {
    return new Lt({ name: "CubemapToCubeUV", uniforms: { envMap: { value: null }, flipEnvMap: { value: -1 } }, vertexShader: Xo(), fragmentShader: `

			precision mediump float;
			precision mediump int;

			uniform float flipEnvMap;

			varying vec3 vOutputDirection;

			uniform samplerCube envMap;

			void main() {

				gl_FragColor = textureCube( envMap, vec3( flipEnvMap * vOutputDirection.x, vOutputDirection.yz ) );

			}
		`, blending: qn, depthTest: false, depthWrite: false });
  }
  function Xo() {
    return `

		precision mediump float;
		precision mediump int;

		attribute vec3 outputDirection;

		varying vec3 vOutputDirection;

		void main() {

			vOutputDirection = outputDirection;
			gl_Position = vec4( position, 1.0 );

		}
	`;
  }
  var Ho = class extends rn {
    constructor(e = 1, t = {}) {
      super(e, e, t), this.isWebGLCubeRenderTarget = true;
      let n = { width: e, height: e, depth: 1 }, s = [n, n, n, n, n, n];
      this.texture = new cr(s), this._setTextureOptions(t), this.texture.isRenderTargetTexture = true;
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
			` }, s = new gn(5, 5, 5), r = new Lt({ name: "CubemapFromEquirect", uniforms: qi(n.uniforms), vertexShader: n.vertexShader, fragmentShader: n.fragmentShader, side: en, blending: qn });
      r.uniforms.tEquirect.value = t;
      let a = new nt(s, r), o = t.minFilter;
      return t.minFilter === Ei && (t.minFilter = zt), new Ja(1, 10, this).update(e, a), t.minFilter = o, a.geometry.dispose(), a.material.dispose(), this;
    }
    clear(e, t = true, n = true, s = true) {
      let r = e.getRenderTarget();
      for (let a = 0; a < 6; a++) e.setRenderTarget(this, a), e.clear(t, n, s);
      e.setRenderTarget(r);
    }
  };
  function p0(i) {
    let e = /* @__PURE__ */ new WeakMap(), t = /* @__PURE__ */ new WeakMap(), n = null;
    function s(u, f = false) {
      return u == null ? null : f ? a(u) : r(u);
    }
    function r(u) {
      if (u && u.isTexture) {
        let f = u.mapping;
        if (f === ja || f === Qa) if (e.has(u)) {
          let g = e.get(u).texture;
          return o(g, u.mapping);
        } else {
          let g = u.image;
          if (g && g.height > 0) {
            let y = new Ho(g.height);
            return y.fromEquirectangularTexture(i, u), e.set(u, y), u.addEventListener("dispose", l), o(y.texture, u.mapping);
          } else return null;
        }
      }
      return u;
    }
    function a(u) {
      if (u && u.isTexture) {
        let f = u.mapping, g = f === ja || f === Qa, y = f === Ti || f === Xi;
        if (g || y) {
          let m = t.get(u), p = m !== void 0 ? m.texture.pmremVersion : 0;
          if (u.isRenderTargetTexture && u.pmremVersion !== p) return n === null && (n = new Go(i)), m = g ? n.fromEquirectangular(u, m) : n.fromCubemap(u, m), m.texture.pmremVersion = u.pmremVersion, t.set(u, m), m.texture;
          if (m !== void 0) return m.texture;
          {
            let E = u.image;
            return g && E && E.height > 0 || y && E && c(E) ? (n === null && (n = new Go(i)), m = g ? n.fromEquirectangular(u) : n.fromCubemap(u), m.texture.pmremVersion = u.pmremVersion, t.set(u, m), u.addEventListener("dispose", h), m.texture) : null;
          }
        }
      }
      return u;
    }
    function o(u, f) {
      return f === ja ? u.mapping = Ti : f === Qa && (u.mapping = Xi), u;
    }
    function c(u) {
      let f = 0, g = 6;
      for (let y = 0; y < g; y++) u[y] !== void 0 && f++;
      return f === g;
    }
    function l(u) {
      let f = u.target;
      f.removeEventListener("dispose", l);
      let g = e.get(f);
      g !== void 0 && (e.delete(f), g.dispose());
    }
    function h(u) {
      let f = u.target;
      f.removeEventListener("dispose", h);
      let g = t.get(f);
      g !== void 0 && (t.delete(f), g.dispose());
    }
    function d() {
      e = /* @__PURE__ */ new WeakMap(), t = /* @__PURE__ */ new WeakMap(), n !== null && (n.dispose(), n = null);
    }
    return { get: s, dispose: d };
  }
  function m0(i) {
    let e = {};
    function t(n) {
      if (e[n] !== void 0) return e[n];
      let s = i.getExtension(n);
      return e[n] = s, s;
    }
    return { has: function(n) {
      return t(n) !== null;
    }, init: function() {
      t("EXT_color_buffer_float"), t("WEBGL_clip_cull_distance"), t("OES_texture_float_linear"), t("EXT_color_buffer_half_float"), t("WEBGL_multisampled_render_to_texture"), t("WEBGL_render_shared_exponent");
    }, get: function(n) {
      let s = t(n);
      return s === null && zi("WebGLRenderer: " + n + " extension not supported."), s;
    } };
  }
  function g0(i, e, t, n) {
    let s = {}, r = /* @__PURE__ */ new WeakMap();
    function a(d) {
      let u = d.target;
      u.index !== null && e.remove(u.index);
      for (let g in u.attributes) e.remove(u.attributes[g]);
      u.removeEventListener("dispose", a), delete s[u.id];
      let f = r.get(u);
      f && (e.remove(f), r.delete(u)), n.releaseStatesOfGeometry(u), u.isInstancedBufferGeometry === true && delete u._maxInstanceCount, t.memory.geometries--;
    }
    function o(d, u) {
      return s[u.id] === true || (u.addEventListener("dispose", a), s[u.id] = true, t.memory.geometries++), u;
    }
    function c(d) {
      let u = d.attributes;
      for (let f in u) e.update(u[f], i.ARRAY_BUFFER);
    }
    function l(d) {
      let u = [], f = d.index, g = d.attributes.position, y = 0;
      if (g === void 0) return;
      if (f !== null) {
        let E = f.array;
        y = f.version;
        for (let P = 0, v = E.length; P < v; P += 3) {
          let S = E[P + 0], w = E[P + 1], I = E[P + 2];
          u.push(S, w, w, I, I, S);
        }
      } else {
        let E = g.array;
        y = g.version;
        for (let P = 0, v = E.length / 3 - 1; P < v; P += 3) {
          let S = P + 0, w = P + 1, I = P + 2;
          u.push(S, w, w, I, I, S);
        }
      }
      let m = new (g.count >= 65535 ? or : ar)(u, 1);
      m.version = y;
      let p = r.get(d);
      p && e.remove(p), r.set(d, m);
    }
    function h(d) {
      let u = r.get(d);
      if (u) {
        let f = d.index;
        f !== null && u.version < f.version && l(d);
      } else l(d);
      return r.get(d);
    }
    return { get: o, update: c, getWireframeAttribute: h };
  }
  function x0(i, e, t) {
    let n;
    function s(d) {
      n = d;
    }
    let r, a;
    function o(d) {
      r = d.type, a = d.bytesPerElement;
    }
    function c(d, u) {
      i.drawElements(n, u, r, d * a), t.update(u, n, 1);
    }
    function l(d, u, f) {
      f !== 0 && (i.drawElementsInstanced(n, u, r, d * a, f), t.update(u, n, f));
    }
    function h(d, u, f) {
      if (f === 0) return;
      e.get("WEBGL_multi_draw").multiDrawElementsWEBGL(n, u, 0, r, d, 0, f);
      let y = 0;
      for (let m = 0; m < f; m++) y += u[m];
      t.update(y, n, 1);
    }
    this.setMode = s, this.setIndex = o, this.render = c, this.renderInstances = l, this.renderMultiDraw = h;
  }
  function _0(i) {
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
          Oe("WebGLInfo: Unknown draw mode:", a);
          break;
      }
    }
    function s() {
      t.calls = 0, t.triangles = 0, t.points = 0, t.lines = 0;
    }
    return { memory: e, render: t, programs: null, autoReset: true, reset: s, update: n };
  }
  function v0(i, e, t) {
    let n = /* @__PURE__ */ new WeakMap(), s = new yt();
    function r(a, o, c) {
      let l = a.morphTargetInfluences, h = o.morphAttributes.position || o.morphAttributes.normal || o.morphAttributes.color, d = h !== void 0 ? h.length : 0, u = n.get(o);
      if (u === void 0 || u.count !== d) {
        let C = function() {
          I.dispose(), n.delete(o), o.removeEventListener("dispose", C);
        };
        u !== void 0 && u.texture.dispose();
        let f = o.morphAttributes.position !== void 0, g = o.morphAttributes.normal !== void 0, y = o.morphAttributes.color !== void 0, m = o.morphAttributes.position || [], p = o.morphAttributes.normal || [], E = o.morphAttributes.color || [], P = 0;
        f === true && (P = 1), g === true && (P = 2), y === true && (P = 3);
        let v = o.attributes.position.count * P, S = 1;
        v > e.maxTextureSize && (S = Math.ceil(v / e.maxTextureSize), v = e.maxTextureSize);
        let w = new Float32Array(v * S * 4 * d), I = new nr(w, v, S, d);
        I.type = Nn, I.needsUpdate = true;
        let _ = P * 4;
        for (let N = 0; N < d; N++) {
          let G = m[N], W = p[N], Y = E[N], U = v * S * 4 * N;
          for (let D = 0; D < G.count; D++) {
            let F = D * _;
            f === true && (s.fromBufferAttribute(G, D), w[U + F + 0] = s.x, w[U + F + 1] = s.y, w[U + F + 2] = s.z, w[U + F + 3] = 0), g === true && (s.fromBufferAttribute(W, D), w[U + F + 4] = s.x, w[U + F + 5] = s.y, w[U + F + 6] = s.z, w[U + F + 7] = 0), y === true && (s.fromBufferAttribute(Y, D), w[U + F + 8] = s.x, w[U + F + 9] = s.y, w[U + F + 10] = s.z, w[U + F + 11] = Y.itemSize === 4 ? s.
            w : 1);
          }
        }
        u = { count: d, texture: I, size: new Ze(v, S) }, n.set(o, u), o.addEventListener("dispose", C);
      }
      if (a.isInstancedMesh === true && a.morphTexture !== null) c.getUniforms().setValue(i, "morphTexture", a.morphTexture, t);
      else {
        let f = 0;
        for (let y = 0; y < l.length; y++) f += l[y];
        let g = o.morphTargetsRelative ? 1 : 1 - f;
        c.getUniforms().setValue(i, "morphTargetBaseInfluence", g), c.getUniforms().setValue(i, "morphTargetInfluences", l);
      }
      c.getUniforms().setValue(i, "morphTargetsTexture", u.texture, t), c.getUniforms().setValue(i, "morphTargetsTextureSize", u.size);
    }
    return { update: r };
  }
  function y0(i, e, t, n, s) {
    let r = /* @__PURE__ */ new WeakMap();
    function a(l) {
      let h = s.render.frame, d = l.geometry, u = e.get(l, d);
      if (r.get(u) !== h && (e.update(u), r.set(u, h)), l.isInstancedMesh && (l.hasEventListener("dispose", c) === false && l.addEventListener("dispose", c), r.get(l) !== h && (t.update(l.instanceMatrix, i.ARRAY_BUFFER), l.instanceColor !== null && t.update(l.instanceColor, i.ARRAY_BUFFER), r.set(l, h))), l.isSkinnedMesh) {
        let f = l.skeleton;
        r.get(f) !== h && (f.update(), r.set(f, h));
      }
      return u;
    }
    function o() {
      r = /* @__PURE__ */ new WeakMap();
    }
    function c(l) {
      let h = l.target;
      h.removeEventListener("dispose", c), n.releaseStatesOfObject(h), t.remove(h.instanceMatrix), h.instanceColor !== null && t.remove(h.instanceColor);
    }
    return { update: a, dispose: o };
  }
  var b0 = { [Kl]: "LINEAR_TONE_MAPPING", [jl]: "REINHARD_TONE_MAPPING", [Ql]: "CINEON_TONE_MAPPING", [ec]: "ACES_FILMIC_TONE_MAPPING", [nc]: "AGX_TONE_MAPPING", [ic]: "NEUTRAL_TONE_MAPPING", [tc]: "CUSTOM_TONE_MAPPING" };
  function M0(i, e, t, n, s, r) {
    let a = new rn(e, t, { type: i, depthBuffer: s, stencilBuffer: r, samples: n ? 4 : 0, storeMultisampledDepthBuffer: false, storeMultisampledStencilBuffer: false, resolveDepthBuffer: false, resolveStencilBuffer: false }), o = null, c = null, l = new Pt();
    l.setAttribute("position", new rt([-1, 3, 0, -1, -1, 0, 3, -1, 0], 3)), l.setAttribute("uv", new rt([0, 2, 0, 0, 2, 0], 2));
    let h = new Fa({ uniforms: { tDiffuse: { value: null } }, vertexShader: `
			precision highp float;

			uniform mat4 modelViewMatrix;
			uniform mat4 projectionMatrix;

			attribute vec3 position;
			attribute vec2 uv;

			varying vec2 vUv;

			void main() {
				vUv = uv;
				gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
			}`, fragmentShader: `
			precision highp float;

			uniform sampler2D tDiffuse;

			varying vec2 vUv;

			#include <tonemapping_pars_fragment>
			#include <colorspace_pars_fragment>

			void main() {
				gl_FragColor = texture2D( tDiffuse, vUv );

				#ifdef LINEAR_TONE_MAPPING
					gl_FragColor.rgb = LinearToneMapping( gl_FragColor.rgb );
				#elif defined( REINHARD_TONE_MAPPING )
					gl_FragColor.rgb = ReinhardToneMapping( gl_FragColor.rgb );
				#elif defined( CINEON_TONE_MAPPING )
					gl_FragColor.rgb = CineonToneMapping( gl_FragColor.rgb );
				#elif defined( ACES_FILMIC_TONE_MAPPING )
					gl_FragColor.rgb = ACESFilmicToneMapping( gl_FragColor.rgb );
				#elif defined( AGX_TONE_MAPPING )
					gl_FragColor.rgb = AgXToneMapping( gl_FragColor.rgb );
				#elif defined( NEUTRAL_TONE_MAPPING )
					gl_FragColor.rgb = NeutralToneMapping( gl_FragColor.rgb );
				#elif defined( CUSTOM_TONE_MAPPING )
					gl_FragColor.rgb = CustomToneMapping( gl_FragColor.rgb );
				#endif

				#ifdef SRGB_TRANSFER
					gl_FragColor = sRGBTransferOETF( gl_FragColor );
				#endif
			}`, depthTest: false, depthWrite: false }), d = new nt(l, h), u = new Es(-1, 1, 1, -1, 0, 1), f = null, g = null, y = false, m, p = null, E = [], P = false;
    this.setSize = function(v, S) {
      a.setSize(v, S), o !== null && o.setSize(v, S), c !== null && c.setSize(v, S);
      for (let w = 0; w < E.length; w++) {
        let I = E[w];
        I.setSize && I.setSize(v, S);
      }
    }, this.setEffects = function(v) {
      E = v, P = E.length > 0 && E[0].isRenderPass === true;
      let S = a.width, w = a.height;
      E.length > 0 && o === null && (o = new rn(S, w, { type: Un, depthBuffer: false, stencilBuffer: false }), c = new rn(S, w, { type: Un, depthBuffer: false, stencilBuffer: false }));
      for (let I = 0; I < E.length; I++) {
        let _ = E[I];
        _.setSize && _.setSize(S, w);
      }
    }, this.begin = function(v, S) {
      if (y || v.toneMapping === Ln && E.length === 0) return false;
      if (p = S, S !== null) {
        let w = S.width, I = S.height;
        (a.width !== w || a.height !== I) && this.setSize(w, I);
      }
      return P === false && v.setRenderTarget(a), m = v.toneMapping, v.toneMapping = Ln, true;
    }, this.hasRenderPass = function() {
      return P;
    }, this.end = function(v, S) {
      v.toneMapping = m, y = true;
      let w = a, I = o;
      for (let _ = 0; _ < E.length; _++) {
        let C = E[_];
        C.enabled !== false && (C.render(v, I, w, S), C.needsSwap !== false && (w = I, I = I === o ? c : o));
      }
      if (f !== v.outputColorSpace || g !== v.toneMapping) {
        f = v.outputColorSpace, g = v.toneMapping, h.defines = {}, qe.getTransfer(f) === tt && (h.defines.SRGB_TRANSFER = "");
        let _ = b0[g];
        _ && (h.defines[_] = ""), h.needsUpdate = true;
      }
      h.uniforms.tDiffuse.value = w.texture, v.setRenderTarget(p), v.render(d, u), p = null, y = false;
    }, this.isCompositing = function() {
      return y;
    }, this.dispose = function() {
      a.dispose(), o !== null && o.dispose(), c !== null && c.dispose(), l.dispose(), h.dispose();
    };
  }
  var Yu = new jt(), Tc = new yi(1, 1), $u = new nr(), Zu = new Da(), Ju = new cr(), Cu = [], Ru = [], Pu = new Float32Array(16), Iu = new Float32Array(9), Lu = new Float32Array(4);
  function Us(i, e, t) {
    let n = i[0];
    if (n <= 0 || n > 0) return i;
    let s = e * t, r = Cu[s];
    if (r === void 0 && (r = new Float32Array(s), Cu[s] = r), e !== 0) {
      n.toArray(r, 0);
      for (let a = 1, o = 0; a !== e; ++a) o += t, i[a].toArray(r, o);
    }
    return r;
  }
  function Dt(i, e) {
    if (i.length !== e.length) return false;
    for (let t = 0, n = i.length; t < n; t++) if (i[t] !== e[t]) return false;
    return true;
  }
  function Nt(i, e) {
    for (let t = 0, n = e.length; t < n; t++) i[t] = e[t];
  }
  function qo(i, e) {
    let t = Ru[e];
    t === void 0 && (t = new Int32Array(e), Ru[e] = t);
    for (let n = 0; n !== e; ++n) t[n] = i.allocateTextureUnit();
    return t;
  }
  function S0(i, e) {
    let t = this.cache;
    t[0] !== e && (i.uniform1f(this.addr, e), t[0] = e);
  }
  function w0(i, e) {
    let t = this.cache;
    if (e.x !== void 0) (t[0] !== e.x || t[1] !== e.y) && (i.uniform2f(this.addr, e.x, e.y), t[0] = e.x, t[1] = e.y);
    else {
      if (Dt(t, e)) return;
      i.uniform2fv(this.addr, e), Nt(t, e);
    }
  }
  function T0(i, e) {
    let t = this.cache;
    if (e.x !== void 0) (t[0] !== e.x || t[1] !== e.y || t[2] !== e.z) && (i.uniform3f(this.addr, e.x, e.y, e.z), t[0] = e.x, t[1] = e.y, t[2] = e.z);
    else if (e.r !== void 0) (t[0] !== e.r || t[1] !== e.g || t[2] !== e.b) && (i.uniform3f(this.addr, e.r, e.g, e.b), t[0] = e.r, t[1] = e.g, t[2] = e.b);
    else {
      if (Dt(t, e)) return;
      i.uniform3fv(this.addr, e), Nt(t, e);
    }
  }
  function E0(i, e) {
    let t = this.cache;
    if (e.x !== void 0) (t[0] !== e.x || t[1] !== e.y || t[2] !== e.z || t[3] !== e.w) && (i.uniform4f(this.addr, e.x, e.y, e.z, e.w), t[0] = e.x, t[1] = e.y, t[2] = e.z, t[3] = e.w);
    else {
      if (Dt(t, e)) return;
      i.uniform4fv(this.addr, e), Nt(t, e);
    }
  }
  function A0(i, e) {
    let t = this.cache, n = e.elements;
    if (n === void 0) {
      if (Dt(t, e)) return;
      i.uniformMatrix2fv(this.addr, false, e), Nt(t, e);
    } else {
      if (Dt(t, n)) return;
      Lu.set(n), i.uniformMatrix2fv(this.addr, false, Lu), Nt(t, n);
    }
  }
  function C0(i, e) {
    let t = this.cache, n = e.elements;
    if (n === void 0) {
      if (Dt(t, e)) return;
      i.uniformMatrix3fv(this.addr, false, e), Nt(t, e);
    } else {
      if (Dt(t, n)) return;
      Iu.set(n), i.uniformMatrix3fv(this.addr, false, Iu), Nt(t, n);
    }
  }
  function R0(i, e) {
    let t = this.cache, n = e.elements;
    if (n === void 0) {
      if (Dt(t, e)) return;
      i.uniformMatrix4fv(this.addr, false, e), Nt(t, e);
    } else {
      if (Dt(t, n)) return;
      Pu.set(n), i.uniformMatrix4fv(this.addr, false, Pu), Nt(t, n);
    }
  }
  function P0(i, e) {
    let t = this.cache;
    t[0] !== e && (i.uniform1i(this.addr, e), t[0] = e);
  }
  function I0(i, e) {
    let t = this.cache;
    if (e.x !== void 0) (t[0] !== e.x || t[1] !== e.y) && (i.uniform2i(this.addr, e.x, e.y), t[0] = e.x, t[1] = e.y);
    else {
      if (Dt(t, e)) return;
      i.uniform2iv(this.addr, e), Nt(t, e);
    }
  }
  function L0(i, e) {
    let t = this.cache;
    if (e.x !== void 0) (t[0] !== e.x || t[1] !== e.y || t[2] !== e.z) && (i.uniform3i(this.addr, e.x, e.y, e.z), t[0] = e.x, t[1] = e.y, t[2] = e.z);
    else {
      if (Dt(t, e)) return;
      i.uniform3iv(this.addr, e), Nt(t, e);
    }
  }
  function D0(i, e) {
    let t = this.cache;
    if (e.x !== void 0) (t[0] !== e.x || t[1] !== e.y || t[2] !== e.z || t[3] !== e.w) && (i.uniform4i(this.addr, e.x, e.y, e.z, e.w), t[0] = e.x, t[1] = e.y, t[2] = e.z, t[3] = e.w);
    else {
      if (Dt(t, e)) return;
      i.uniform4iv(this.addr, e), Nt(t, e);
    }
  }
  function N0(i, e) {
    let t = this.cache;
    t[0] !== e && (i.uniform1ui(this.addr, e), t[0] = e);
  }
  function U0(i, e) {
    let t = this.cache;
    if (e.x !== void 0) (t[0] !== e.x || t[1] !== e.y) && (i.uniform2ui(this.addr, e.x, e.y), t[0] = e.x, t[1] = e.y);
    else {
      if (Dt(t, e)) return;
      i.uniform2uiv(this.addr, e), Nt(t, e);
    }
  }
  function F0(i, e) {
    let t = this.cache;
    if (e.x !== void 0) (t[0] !== e.x || t[1] !== e.y || t[2] !== e.z) && (i.uniform3ui(this.addr, e.x, e.y, e.z), t[0] = e.x, t[1] = e.y, t[2] = e.z);
    else {
      if (Dt(t, e)) return;
      i.uniform3uiv(this.addr, e), Nt(t, e);
    }
  }
  function O0(i, e) {
    let t = this.cache;
    if (e.x !== void 0) (t[0] !== e.x || t[1] !== e.y || t[2] !== e.z || t[3] !== e.w) && (i.uniform4ui(this.addr, e.x, e.y, e.z, e.w), t[0] = e.x, t[1] = e.y, t[2] = e.z, t[3] = e.w);
    else {
      if (Dt(t, e)) return;
      i.uniform4uiv(this.addr, e), Nt(t, e);
    }
  }
  function B0(i, e, t) {
    let n = this.cache, s = t.allocateTextureUnit();
    n[0] !== s && (i.uniform1i(this.addr, s), n[0] = s);
    let r;
    this.type === i.SAMPLER_2D_SHADOW ? (Tc.compareFunction = t.isReversedDepthBuffer() ? ko : Bo, r = Tc) : r = Yu, t.setTexture2D(e || r, s);
  }
  function k0(i, e, t) {
    let n = this.cache, s = t.allocateTextureUnit();
    n[0] !== s && (i.uniform1i(this.addr, s), n[0] = s), t.setTexture3D(e || Zu, s);
  }
  function z0(i, e, t) {
    let n = this.cache, s = t.allocateTextureUnit();
    n[0] !== s && (i.uniform1i(this.addr, s), n[0] = s), t.setTextureCube(e || Ju, s);
  }
  function V0(i, e, t) {
    let n = this.cache, s = t.allocateTextureUnit();
    n[0] !== s && (i.uniform1i(this.addr, s), n[0] = s), t.setTexture2DArray(e || $u, s);
  }
  function G0(i) {
    switch (i) {
      case 5126:
        return S0;
      case 35664:
        return w0;
      case 35665:
        return T0;
      case 35666:
        return E0;
      case 35674:
        return A0;
      case 35675:
        return C0;
      case 35676:
        return R0;
      case 5124:
      case 35670:
        return P0;
      case 35667:
      case 35671:
        return I0;
      case 35668:
      case 35672:
        return L0;
      case 35669:
      case 35673:
        return D0;
      case 5125:
        return N0;
      case 36294:
        return U0;
      case 36295:
        return F0;
      case 36296:
        return O0;
      case 35678:
      case 36198:
      case 36298:
      case 36306:
      case 35682:
        return B0;
      case 35679:
      case 36299:
      case 36307:
        return k0;
      case 35680:
      case 36300:
      case 36308:
      case 36293:
        return z0;
      case 36289:
      case 36303:
      case 36311:
      case 36292:
        return V0;
    }
  }
  function H0(i, e) {
    i.uniform1fv(this.addr, e);
  }
  function W0(i, e) {
    let t = Us(e, this.size, 2);
    i.uniform2fv(this.addr, t);
  }
  function X0(i, e) {
    let t = Us(e, this.size, 3);
    i.uniform3fv(this.addr, t);
  }
  function q0(i, e) {
    let t = Us(e, this.size, 4);
    i.uniform4fv(this.addr, t);
  }
  function Y0(i, e) {
    let t = Us(e, this.size, 4);
    i.uniformMatrix2fv(this.addr, false, t);
  }
  function $0(i, e) {
    let t = Us(e, this.size, 9);
    i.uniformMatrix3fv(this.addr, false, t);
  }
  function Z0(i, e) {
    let t = Us(e, this.size, 16);
    i.uniformMatrix4fv(this.addr, false, t);
  }
  function J0(i, e) {
    i.uniform1iv(this.addr, e);
  }
  function K0(i, e) {
    i.uniform2iv(this.addr, e);
  }
  function j0(i, e) {
    i.uniform3iv(this.addr, e);
  }
  function Q0(i, e) {
    i.uniform4iv(this.addr, e);
  }
  function eg(i, e) {
    i.uniform1uiv(this.addr, e);
  }
  function tg(i, e) {
    i.uniform2uiv(this.addr, e);
  }
  function ng(i, e) {
    i.uniform3uiv(this.addr, e);
  }
  function ig(i, e) {
    i.uniform4uiv(this.addr, e);
  }
  function sg(i, e, t) {
    let n = this.cache, s = e.length, r = qo(t, s);
    Dt(n, r) || (i.uniform1iv(this.addr, r), Nt(n, r));
    let a;
    this.type === i.SAMPLER_2D_SHADOW ? a = Tc : a = Yu;
    for (let o = 0; o !== s; ++o) t.setTexture2D(e[o] || a, r[o]);
  }
  function rg(i, e, t) {
    let n = this.cache, s = e.length, r = qo(t, s);
    Dt(n, r) || (i.uniform1iv(this.addr, r), Nt(n, r));
    for (let a = 0; a !== s; ++a) t.setTexture3D(e[a] || Zu, r[a]);
  }
  function ag(i, e, t) {
    let n = this.cache, s = e.length, r = qo(t, s);
    Dt(n, r) || (i.uniform1iv(this.addr, r), Nt(n, r));
    for (let a = 0; a !== s; ++a) t.setTextureCube(e[a] || Ju, r[a]);
  }
  function og(i, e, t) {
    let n = this.cache, s = e.length, r = qo(t, s);
    Dt(n, r) || (i.uniform1iv(this.addr, r), Nt(n, r));
    for (let a = 0; a !== s; ++a) t.setTexture2DArray(e[a] || $u, r[a]);
  }
  function lg(i) {
    switch (i) {
      case 5126:
        return H0;
      case 35664:
        return W0;
      case 35665:
        return X0;
      case 35666:
        return q0;
      case 35674:
        return Y0;
      case 35675:
        return $0;
      case 35676:
        return Z0;
      case 5124:
      case 35670:
        return J0;
      case 35667:
      case 35671:
        return K0;
      case 35668:
      case 35672:
        return j0;
      case 35669:
      case 35673:
        return Q0;
      case 5125:
        return eg;
      case 36294:
        return tg;
      case 36295:
        return ng;
      case 36296:
        return ig;
      case 35678:
      case 36198:
      case 36298:
      case 36306:
      case 35682:
        return sg;
      case 35679:
      case 36299:
      case 36307:
        return rg;
      case 35680:
      case 36300:
      case 36308:
      case 36293:
        return ag;
      case 36289:
      case 36303:
      case 36311:
      case 36292:
        return og;
    }
  }
  var Ec = class {
    constructor(e, t, n) {
      this.id = e, this.addr = n, this.cache = [], this.type = t.type, this.setValue = G0(t.type);
    }
  }, Ac = class {
    constructor(e, t, n) {
      this.id = e, this.addr = n, this.cache = [], this.type = t.type, this.size = t.size, this.setValue = lg(t.type);
    }
  }, Cc = class {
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
  }, Sc = /(\w+)(\])?(\[|\.)?/g;
  function Du(i, e) {
    i.seq.push(e), i.map[e.id] = e;
  }
  function cg(i, e, t) {
    let n = i.name, s = n.length;
    for (Sc.lastIndex = 0; ; ) {
      let r = Sc.exec(n), a = Sc.lastIndex, o = r[1], c = r[2] === "]", l = r[3];
      if (c && (o = o | 0), l === void 0 || l === "[" && a + 2 === s) {
        Du(t, l === void 0 ? new Ec(o, i, e) : new Ac(o, i, e));
        break;
      } else {
        let d = t.map[o];
        d === void 0 && (d = new Cc(o), Du(t, d)), t = d;
      }
    }
  }
  var Ns = class {
    constructor(e, t) {
      this.seq = [], this.map = {};
      let n = e.getProgramParameter(t, e.ACTIVE_UNIFORMS);
      for (let a = 0; a < n; ++a) {
        let o = e.getActiveUniform(t, a), c = e.getUniformLocation(t, o.name);
        cg(o, c, this);
      }
      let s = [], r = [];
      for (let a of this.seq) a.type === e.SAMPLER_2D_SHADOW || a.type === e.SAMPLER_CUBE_SHADOW || a.type === e.SAMPLER_2D_ARRAY_SHADOW ? s.push(a) : r.push(a);
      s.length > 0 && (this.seq = s.concat(r));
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
  function Nu(i, e, t) {
    let n = i.createShader(e);
    return i.shaderSource(n, t), i.compileShader(n), n;
  }
  var hg = 37297, ug = 0;
  function dg(i, e) {
    let t = i.split(`
`), n = [], s = Math.max(e - 6, 0), r = Math.min(e + 6, t.length);
    for (let a = s; a < r; a++) {
      let o = a + 1;
      n.push(`${o === e ? ">" : " "} ${o}: ${t[a]}`);
    }
    return n.join(`
`);
  }
  var Uu = new Be();
  function fg(i) {
    qe._getMatrix(Uu, qe.workingColorSpace, i);
    let e = `mat3( ${Uu.elements.map((t) => t.toFixed(4))} )`;
    switch (qe.getTransfer(i)) {
      case er:
        return [e, "LinearTransferOETF"];
      case tt:
        return [e, "sRGBTransferOETF"];
      default:
        return Fe("WebGLProgram: Unsupported color space: ", i), [e, "LinearTransferOETF"];
    }
  }
  function Fu(i, e, t) {
    let n = i.getShaderParameter(e, i.COMPILE_STATUS), r = (i.getShaderInfoLog(e) || "").trim();
    if (n && r === "") return "";
    let a = /ERROR: 0:(\d+)/.exec(r);
    if (a) {
      let o = parseInt(a[1]);
      return t.toUpperCase() + `

` + r + `

` + dg(i.getShaderSource(e), o);
    } else return r;
  }
  function pg(i, e) {
    let t = fg(e);
    return [`vec4 ${i}( vec4 value ) {`, `	return ${t[1]}( vec4( value.rgb * ${t[0]}, value.a ) );`, "}"].join(`
`);
  }
  var mg = { [Kl]: "Linear", [jl]: "Reinhard", [Ql]: "Cineon", [ec]: "ACESFilmic", [nc]: "AgX", [ic]: "Neutral", [tc]: "Custom" };
  function gg(i, e) {
    let t = mg[e];
    return t === void 0 ? (Fe("WebGLProgram: Unsupported toneMapping:", e), "vec3 " + i + "( vec3 color ) { return LinearToneMapping( color ); }") : "vec3 " + i + "( vec3 color ) { return " + t + "ToneMapping( color ); }";
  }
  var Vo = new $();
  function xg() {
    qe.getLuminanceCoefficients(Vo);
    let i = Vo.x.toFixed(4), e = Vo.y.toFixed(4), t = Vo.z.toFixed(4);
    return ["float luminance( const in vec3 rgb ) {", `	const vec3 weights = vec3( ${i}, ${e}, ${t} );`, "	return dot( weights, rgb );", "}"].join(`
`);
  }
  function _g(i) {
    return [i.extensionClipCullDistance ? "#extension GL_ANGLE_clip_cull_distance : require" : "", i.extensionMultiDraw ? "#extension GL_ANGLE_multi_draw : require" : ""].filter(Cr).join(`
`);
  }
  function vg(i) {
    let e = [];
    for (let t in i) {
      let n = i[t];
      n !== false && e.push("#define " + t + " " + n);
    }
    return e.join(`
`);
  }
  function yg(i, e) {
    let t = {}, n = i.getProgramParameter(e, i.ACTIVE_ATTRIBUTES);
    for (let s = 0; s < n; s++) {
      let r = i.getActiveAttrib(e, s), a = r.name, o = 1;
      r.type === i.FLOAT_MAT2 && (o = 2), r.type === i.FLOAT_MAT3 && (o = 3), r.type === i.FLOAT_MAT4 && (o = 4), t[a] = { type: r.type, location: i.getAttribLocation(e, a), locationSize: o };
    }
    return t;
  }
  function Cr(i) {
    return i !== "";
  }
  function Ou(i, e) {
    let t = e.numSpotLightShadows + e.numSpotLightMaps - e.numSpotLightShadowsWithMaps;
    return i.replace(/NUM_SUN_LIGHTS/g, e.numSunLights).replace(/NUM_DIR_LIGHTS/g, e.numDirLights).replace(/NUM_SPOT_LIGHTS/g, e.numSpotLights).replace(/NUM_SPOT_LIGHT_MAPS/g, e.numSpotLightMaps).replace(/NUM_SPOT_LIGHT_COORDS/g, t).replace(/NUM_RECT_AREA_LIGHTS/g, e.numRectAreaLights).replace(/NUM_POINT_LIGHTS/g, e.numPointLights).replace(/NUM_HEMI_LIGHTS/g, e.numHemiLights).replace(/NUM_SUN_LIGHT_SHADOWS/g,
    e.numSunLightShadows).replace(/NUM_DIR_LIGHT_SHADOWS/g, e.numDirLightShadows).replace(/NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS/g, e.numSpotLightShadowsWithMaps).replace(/NUM_SPOT_LIGHT_SHADOWS/g, e.numSpotLightShadows).replace(/NUM_POINT_LIGHT_SHADOWS/g, e.numPointLightShadows);
  }
  function Bu(i, e) {
    return i.replace(/NUM_CLIPPING_PLANES/g, e.numClippingPlanes).replace(/UNION_CLIPPING_PLANES/g, e.numClippingPlanes - e.numClipIntersection);
  }
  var bg = /^[ \t]*#include +<([\w\d./]+)>/gm;
  function Rc(i) {
    return i.replace(bg, Sg);
  }
  var Mg = /* @__PURE__ */ new Map();
  function Sg(i, e) {
    let t = We[e];
    if (t === void 0) {
      let n = Mg.get(e);
      if (n !== void 0) t = We[n], Fe('WebGLRenderer: Shader chunk "%s" has been deprecated. Use "%s" instead.', e, n);
      else throw new Error("THREE.WebGLProgram: Can not resolve #include <" + e + ">");
    }
    return Rc(t);
  }
  var wg = /#pragma unroll_loop_start\s+for\s*\(\s*int\s+i\s*=\s*(\d+)\s*;\s*i\s*<\s*(\d+)\s*;\s*i\s*\+\+\s*\)\s*{([\s\S]+?)}\s+#pragma unroll_loop_end/g;
  function ku(i) {
    return i.replace(wg, Tg);
  }
  function Tg(i, e, t, n) {
    let s = "";
    for (let r = parseInt(e); r < parseInt(t); r++) s += n.replace(/\[\s*i\s*\]/g, "[ " + r + " ]").replace(/UNROLLED_LOOP_INDEX/g, r);
    return s;
  }
  function zu(i) {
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
  var Eg = { [gr]: "SHADOWMAP_TYPE_PCF", [Cs]: "SHADOWMAP_TYPE_VSM" };
  function Ag(i) {
    return Eg[i.shadowMapType] || "SHADOWMAP_TYPE_BASIC";
  }
  var Cg = { [Ti]: "ENVMAP_TYPE_CUBE", [Xi]: "ENVMAP_TYPE_CUBE", [xr]: "ENVMAP_TYPE_CUBE_UV" };
  function Rg(i) {
    return i.envMap === false ? "ENVMAP_TYPE_CUBE" : Cg[i.envMapMode] || "ENVMAP_TYPE_CUBE";
  }
  var Pg = { [Xi]: "ENVMAP_MODE_REFRACTION" };
  function Ig(i) {
    return i.envMap === false ? "ENVMAP_MODE_REFLECTION" : Pg[i.envMapMode] || "ENVMAP_MODE_REFLECTION";
  }
  var Lg = { [Jl]: "ENVMAP_BLENDING_MULTIPLY", [iu]: "ENVMAP_BLENDING_MIX", [su]: "ENVMAP_BLENDING_ADD" };
  function Dg(i) {
    return i.envMap === false ? "ENVMAP_BLENDING_NONE" : Lg[i.combine] || "ENVMAP_BLENDING_NONE";
  }
  function Ng(i) {
    let e = i.envMapCubeUVHeight;
    if (e === null) return null;
    let t = Math.log2(e) - 2, n = 1 / e;
    return { texelWidth: 1 / (3 * Math.max(Math.pow(2, t), 112)), texelHeight: n, maxMip: t };
  }
  function Ug(i, e, t, n) {
    let s = i.getContext(), r = t.defines, a = t.vertexShader, o = t.fragmentShader, c = Ag(t), l = Rg(t), h = Ig(t), d = Dg(t), u = Ng(t), f = _g(t), g = vg(r), y = s.createProgram(), m, p, E = t.glslVersion ? "#version " + t.glslVersion + `
` : "";
    t.isRawShaderMaterial ? (m = ["#define SHADER_TYPE " + t.shaderType, "#define SHADER_NAME " + t.shaderName, g].filter(Cr).join(`
`), m.length > 0 && (m += `
`), p = ["#define SHADER_TYPE " + t.shaderType, "#define SHADER_NAME " + t.shaderName, g].filter(Cr).join(`
`), p.length > 0 && (p += `
`)) : (m = [zu(t), "#define SHADER_TYPE " + t.shaderType, "#define SHADER_NAME " + t.shaderName, g, t.extensionClipCullDistance ? "#define USE_CLIP_DISTANCE" : "", t.batching ? "#define USE_BATCHING" : "", t.batchingColor ? "#define USE_BATCHING_COLOR" : "", t.instancing ? "#define USE_INSTANCING" : "", t.instancingColor ? "#define USE_INSTANCING_COLOR" : "", t.instancingMorph ? "#define USE_INSTA\
NCING_MORPH" : "", t.useFog && t.fog ? "#define USE_FOG" : "", t.useFog && t.fogExp2 ? "#define FOG_EXP2" : "", t.map ? "#define USE_MAP" : "", t.envMap ? "#define USE_ENVMAP" : "", t.envMap ? "#define " + h : "", t.lightMap ? "#define USE_LIGHTMAP" : "", t.aoMap ? "#define USE_AOMAP" : "", t.bumpMap ? "#define USE_BUMPMAP" : "", t.normalMap ? "#define USE_NORMALMAP" : "", t.normalMapObjectSpace ?
    "#define USE_NORMALMAP_OBJECTSPACE" : "", t.normalMapTangentSpace ? "#define USE_NORMALMAP_TANGENTSPACE" : "", t.displacementMap ? "#define USE_DISPLACEMENTMAP" : "", t.emissiveMap ? "#define USE_EMISSIVEMAP" : "", t.anisotropy ? "#define USE_ANISOTROPY" : "", t.anisotropyMap ? "#define USE_ANISOTROPYMAP" : "", t.clearcoatMap ? "#define USE_CLEARCOATMAP" : "", t.clearcoatRoughnessMap ? "#defin\
e USE_CLEARCOAT_ROUGHNESSMAP" : "", t.clearcoatNormalMap ? "#define USE_CLEARCOAT_NORMALMAP" : "", t.iridescenceMap ? "#define USE_IRIDESCENCEMAP" : "", t.iridescenceThicknessMap ? "#define USE_IRIDESCENCE_THICKNESSMAP" : "", t.specularMap ? "#define USE_SPECULARMAP" : "", t.specularColorMap ? "#define USE_SPECULAR_COLORMAP" : "", t.specularIntensityMap ? "#define USE_SPECULAR_INTENSITYMAP" : "", t.
    roughnessMap ? "#define USE_ROUGHNESSMAP" : "", t.metalnessMap ? "#define USE_METALNESSMAP" : "", t.alphaMap ? "#define USE_ALPHAMAP" : "", t.alphaHash ? "#define USE_ALPHAHASH" : "", t.transmission ? "#define USE_TRANSMISSION" : "", t.transmissionMap ? "#define USE_TRANSMISSIONMAP" : "", t.thicknessMap ? "#define USE_THICKNESSMAP" : "", t.sheenColorMap ? "#define USE_SHEEN_COLORMAP" : "", t.sheenRoughnessMap ?
    "#define USE_SHEEN_ROUGHNESSMAP" : "", t.mapUv ? "#define MAP_UV " + t.mapUv : "", t.alphaMapUv ? "#define ALPHAMAP_UV " + t.alphaMapUv : "", t.lightMapUv ? "#define LIGHTMAP_UV " + t.lightMapUv : "", t.aoMapUv ? "#define AOMAP_UV " + t.aoMapUv : "", t.emissiveMapUv ? "#define EMISSIVEMAP_UV " + t.emissiveMapUv : "", t.bumpMapUv ? "#define BUMPMAP_UV " + t.bumpMapUv : "", t.normalMapUv ? "#def\
ine NORMALMAP_UV " + t.normalMapUv : "", t.displacementMapUv ? "#define DISPLACEMENTMAP_UV " + t.displacementMapUv : "", t.metalnessMapUv ? "#define METALNESSMAP_UV " + t.metalnessMapUv : "", t.roughnessMapUv ? "#define ROUGHNESSMAP_UV " + t.roughnessMapUv : "", t.anisotropyMapUv ? "#define ANISOTROPYMAP_UV " + t.anisotropyMapUv : "", t.clearcoatMapUv ? "#define CLEARCOATMAP_UV " + t.clearcoatMapUv :
    "", t.clearcoatNormalMapUv ? "#define CLEARCOAT_NORMALMAP_UV " + t.clearcoatNormalMapUv : "", t.clearcoatRoughnessMapUv ? "#define CLEARCOAT_ROUGHNESSMAP_UV " + t.clearcoatRoughnessMapUv : "", t.iridescenceMapUv ? "#define IRIDESCENCEMAP_UV " + t.iridescenceMapUv : "", t.iridescenceThicknessMapUv ? "#define IRIDESCENCE_THICKNESSMAP_UV " + t.iridescenceThicknessMapUv : "", t.sheenColorMapUv ? "\
#define SHEEN_COLORMAP_UV " + t.sheenColorMapUv : "", t.sheenRoughnessMapUv ? "#define SHEEN_ROUGHNESSMAP_UV " + t.sheenRoughnessMapUv : "", t.specularMapUv ? "#define SPECULARMAP_UV " + t.specularMapUv : "", t.specularColorMapUv ? "#define SPECULAR_COLORMAP_UV " + t.specularColorMapUv : "", t.specularIntensityMapUv ? "#define SPECULAR_INTENSITYMAP_UV " + t.specularIntensityMapUv : "", t.transmissionMapUv ?
    "#define TRANSMISSIONMAP_UV " + t.transmissionMapUv : "", t.thicknessMapUv ? "#define THICKNESSMAP_UV " + t.thicknessMapUv : "", t.vertexTangents && t.flatShading === false ? "#define USE_TANGENT" : "", t.vertexNormals ? "#define HAS_NORMAL" : "", t.vertexColors ? "#define USE_COLOR" : "", t.vertexAlphas ? "#define USE_COLOR_ALPHA" : "", t.vertexUv1s ? "#define USE_UV1" : "", t.vertexUv2s ? "#\
define USE_UV2" : "", t.vertexUv3s ? "#define USE_UV3" : "", t.pointsUvs ? "#define USE_POINTS_UV" : "", t.flatShading ? "#define FLAT_SHADED" : "", t.skinning ? "#define USE_SKINNING" : "", t.morphTargets ? "#define USE_MORPHTARGETS" : "", t.morphNormals && t.flatShading === false ? "#define USE_MORPHNORMALS" : "", t.morphColors ? "#define USE_MORPHCOLORS" : "", t.morphTargetsCount > 0 ? "#define\
 MORPHTARGETS_TEXTURE_STRIDE " + t.morphTextureStride : "", t.morphTargetsCount > 0 ? "#define MORPHTARGETS_COUNT " + t.morphTargetsCount : "", t.doubleSided ? "#define DOUBLE_SIDED" : "", t.flipSided ? "#define FLIP_SIDED" : "", t.shadowMapEnabled ? "#define USE_SHADOWMAP" : "", t.shadowMapEnabled ? "#define " + c : "", t.sizeAttenuation ? "#define USE_SIZEATTENUATION" : "", t.numLightProbes > 0 ?
    "#define USE_LIGHT_PROBES" : "", t.logarithmicDepthBuffer ? "#define USE_LOGARITHMIC_DEPTH_BUFFER" : "", t.reversedDepthBuffer ? "#define USE_REVERSED_DEPTH_BUFFER" : "", "uniform mat4 modelMatrix;", "uniform mat4 modelViewMatrix;", "uniform mat4 projectionMatrix;", "uniform mat4 viewMatrix;", "uniform mat3 normalMatrix;", "uniform vec3 cameraPosition;", "uniform bool isOrthographic;", "#ifdef\
 USE_INSTANCING", "	attribute mat4 instanceMatrix;", "#endif", "#ifdef USE_INSTANCING_COLOR", "	attribute vec3 instanceColor;", "#endif", "#ifdef USE_INSTANCING_MORPH", "	uniform sampler2D morphTexture;", "#endif", "attribute vec3 position;", "attribute vec3 normal;", "attribute vec2 uv;", "#ifdef USE_UV1", "	attribute vec2 uv1;", "#endif", "#ifdef USE_UV2", "	attribute vec2 uv2;", "#endif", "#ifd\
ef USE_UV3", "	attribute vec2 uv3;", "#endif", "#ifdef USE_TANGENT", "	attribute vec4 tangent;", "#endif", "#if defined( USE_COLOR_ALPHA )", "	attribute vec4 color;", "#elif defined( USE_COLOR )", "	attribute vec3 color;", "#endif", "#ifdef USE_SKINNING", "	attribute vec4 skinIndex;", "	attribute vec4 skinWeight;", "#endif", `
`].filter(Cr).join(`
`), p = [zu(t), "#define SHADER_TYPE " + t.shaderType, "#define SHADER_NAME " + t.shaderName, g, t.useFog && t.fog ? "#define USE_FOG" : "", t.useFog && t.fogExp2 ? "#define FOG_EXP2" : "", t.alphaToCoverage ? "#define ALPHA_TO_COVERAGE" : "", t.map ? "#define USE_MAP" : "", t.matcap ? "#define USE_MATCAP" : "", t.envMap ? "#define USE_ENVMAP" : "", t.envMap ? "#define " + l : "", t.envMap ? "#def\
ine " + h : "", t.envMap ? "#define " + d : "", u ? "#define CUBEUV_TEXEL_WIDTH " + u.texelWidth : "", u ? "#define CUBEUV_TEXEL_HEIGHT " + u.texelHeight : "", u ? "#define CUBEUV_MAX_MIP " + u.maxMip + ".0" : "", t.lightMap ? "#define USE_LIGHTMAP" : "", t.aoMap ? "#define USE_AOMAP" : "", t.bumpMap ? "#define USE_BUMPMAP" : "", t.normalMap ? "#define USE_NORMALMAP" : "", t.normalMapObjectSpace ?
    "#define USE_NORMALMAP_OBJECTSPACE" : "", t.normalMapTangentSpace ? "#define USE_NORMALMAP_TANGENTSPACE" : "", t.packedNormalMap ? "#define USE_PACKED_NORMALMAP" : "", t.emissiveMap ? "#define USE_EMISSIVEMAP" : "", t.anisotropy ? "#define USE_ANISOTROPY" : "", t.anisotropyMap ? "#define USE_ANISOTROPYMAP" : "", t.clearcoat ? "#define USE_CLEARCOAT" : "", t.clearcoatMap ? "#define USE_CLEARCOA\
TMAP" : "", t.clearcoatRoughnessMap ? "#define USE_CLEARCOAT_ROUGHNESSMAP" : "", t.clearcoatNormalMap ? "#define USE_CLEARCOAT_NORMALMAP" : "", t.dispersion ? "#define USE_DISPERSION" : "", t.retroreflection ? "#define USE_RETROREFLECTION" : "", t.iridescence ? "#define USE_IRIDESCENCE" : "", t.iridescenceMap ? "#define USE_IRIDESCENCEMAP" : "", t.iridescenceThicknessMap ? "#define USE_IRIDESCENCE\
_THICKNESSMAP" : "", t.specularMap ? "#define USE_SPECULARMAP" : "", t.specularColorMap ? "#define USE_SPECULAR_COLORMAP" : "", t.specularIntensityMap ? "#define USE_SPECULAR_INTENSITYMAP" : "", t.roughnessMap ? "#define USE_ROUGHNESSMAP" : "", t.metalnessMap ? "#define USE_METALNESSMAP" : "", t.alphaMap ? "#define USE_ALPHAMAP" : "", t.alphaTest ? "#define USE_ALPHATEST" : "", t.alphaHash ? "#def\
ine USE_ALPHAHASH" : "", t.sheen ? "#define USE_SHEEN" : "", t.sheenColorMap ? "#define USE_SHEEN_COLORMAP" : "", t.sheenRoughnessMap ? "#define USE_SHEEN_ROUGHNESSMAP" : "", t.transmission ? "#define USE_TRANSMISSION" : "", t.transmissionMap ? "#define USE_TRANSMISSIONMAP" : "", t.thicknessMap ? "#define USE_THICKNESSMAP" : "", t.vertexTangents && t.flatShading === false ? "#define USE_TANGENT" :
    "", t.vertexColors || t.instancingColor ? "#define USE_COLOR" : "", t.vertexAlphas || t.batchingColor ? "#define USE_COLOR_ALPHA" : "", t.vertexUv1s ? "#define USE_UV1" : "", t.vertexUv2s ? "#define USE_UV2" : "", t.vertexUv3s ? "#define USE_UV3" : "", t.pointsUvs ? "#define USE_POINTS_UV" : "", t.gradientMap ? "#define USE_GRADIENTMAP" : "", t.flatShading ? "#define FLAT_SHADED" : "", t.doubleSided ?
    "#define DOUBLE_SIDED" : "", t.flipSided ? "#define FLIP_SIDED" : "", t.shadowMapEnabled ? "#define USE_SHADOWMAP" : "", t.shadowMapEnabled ? "#define " + c : "", t.premultipliedAlpha ? "#define PREMULTIPLIED_ALPHA" : "", t.numLightProbes > 0 ? "#define USE_LIGHT_PROBES" : "", t.numLightProbeGrids > 0 ? "#define USE_LIGHT_PROBES_GRID" : "", t.decodeVideoTexture ? "#define DECODE_VIDEO_TEXTURE" :
    "", t.decodeVideoTextureEmissive ? "#define DECODE_VIDEO_TEXTURE_EMISSIVE" : "", t.logarithmicDepthBuffer ? "#define USE_LOGARITHMIC_DEPTH_BUFFER" : "", t.reversedDepthBuffer ? "#define USE_REVERSED_DEPTH_BUFFER" : "", "uniform mat4 viewMatrix;", "uniform vec3 cameraPosition;", "uniform bool isOrthographic;", t.toneMapping !== Ln ? "#define TONE_MAPPING" : "", t.toneMapping !== Ln ? We.tonemapping_pars_fragment :
    "", t.toneMapping !== Ln ? gg("toneMapping", t.toneMapping) : "", t.dithering ? "#define DITHERING" : "", t.opaque ? "#define OPAQUE" : "", We.colorspace_pars_fragment, pg("linearToOutputTexel", t.outputColorSpace), xg(), t.useDepthPacking ? "#define DEPTH_PACKING " + t.depthPacking : "", `
`].filter(Cr).join(`
`)), a = Rc(a), a = Ou(a, t), a = Bu(a, t), o = Rc(o), o = Ou(o, t), o = Bu(o, t), a = ku(a), o = ku(o), t.isRawShaderMaterial !== true && (E = `#version 300 es
`, m = [f, "#define attribute in", "#define varying out", "#define texture2D texture"].join(`
`) + `
` + m, p = ["#define varying in", t.glslVersion === fc ? "" : "layout(location = 0) out highp vec4 pc_fragColor;", t.glslVersion === fc ? "" : "#define gl_FragColor pc_fragColor", "#define gl_FragDepthEXT gl_FragDepth", "#define texture2D texture", "#define textureCube texture", "#define texture2DProj textureProj", "#define texture2DLodEXT textureLod", "#define texture2DProjLodEXT textureProjLod",
    "#define textureCubeLodEXT textureLod", "#define texture2DGradEXT textureGrad", "#define texture2DProjGradEXT textureProjGrad", "#define textureCubeGradEXT textureGrad"].join(`
`) + `
` + p);
    let P = E + m + a, v = E + p + o, S = Nu(s, s.VERTEX_SHADER, P), w = Nu(s, s.FRAGMENT_SHADER, v);
    s.attachShader(y, S), s.attachShader(y, w), t.index0AttributeName !== void 0 ? s.bindAttribLocation(y, 0, t.index0AttributeName) : t.hasPositionAttribute === true && s.bindAttribLocation(y, 0, "position"), s.linkProgram(y);
    function I(G) {
      if (i.debug.checkShaderErrors) {
        let W = s.getProgramInfoLog(y) || "", Y = s.getShaderInfoLog(S) || "", U = s.getShaderInfoLog(w) || "", D = W.trim(), F = Y.trim(), H = U.trim(), ie = true, Z = true;
        if (s.getProgramParameter(y, s.LINK_STATUS) === false) if (ie = false, typeof i.debug.onShaderError == "function") i.debug.onShaderError(s, y, S, w);
        else {
          let ae = Fu(s, S, "vertex"), le = Fu(s, w, "fragment");
          Oe("WebGLProgram: Shader Error " + s.getError() + " - VALIDATE_STATUS " + s.getProgramParameter(y, s.VALIDATE_STATUS) + `

Material Name: ` + G.name + `
Material Type: ` + G.type + `

Program Info Log: ` + D + `
` + ae + `
` + le);
        }
        else D !== "" ? Fe("WebGLProgram: Program Info Log:", D) : (F === "" || H === "") && (Z = false);
        Z && (G.diagnostics = { runnable: ie, programLog: D, vertexShader: { log: F, prefix: m }, fragmentShader: { log: H, prefix: p } });
      }
      s.deleteShader(S), s.deleteShader(w), _ = new Ns(s, y), C = yg(s, y);
    }
    let _;
    this.getUniforms = function() {
      return _ === void 0 && I(this), _;
    };
    let C;
    this.getAttributes = function() {
      return C === void 0 && I(this), C;
    };
    let N = t.rendererExtensionParallelShaderCompile === false;
    return this.isReady = function() {
      return N === false && (N = s.getProgramParameter(y, hg)), N;
    }, this.destroy = function() {
      n.releaseStatesOfProgram(this), s.deleteProgram(y), this.program = void 0;
    }, this.type = t.shaderType, this.name = t.shaderName, this.id = ug++, this.cacheKey = e, this.usedTimes = 1, this.program = y, this.vertexShader = S, this.fragmentShader = w, this;
  }
  var Fg = 0, Pc = class {
    constructor() {
      this.shaderCache = /* @__PURE__ */ new Map(), this.materialCache = /* @__PURE__ */ new Map();
    }
    update(e, t, n) {
      let s = this._getShaderCacheForMaterial(e);
      return s.has(t) === false && (s.add(t), t.usedTimes++), s.has(n) === false && (s.add(n), n.usedTimes++), this;
    }
    remove(e) {
      let t = this.materialCache.get(e);
      for (let n of t) n.usedTimes--, n.usedTimes === 0 && this.shaderCache.delete(n.code);
      return this.materialCache.delete(e), this;
    }
    getVertexShaderStage(e) {
      return this._getShaderStage(e.vertexShader);
    }
    getFragmentShaderStage(e) {
      return this._getShaderStage(e.fragmentShader);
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
      return n === void 0 && (n = new Ic(e), t.set(e, n)), n;
    }
  }, Ic = class {
    constructor(e) {
      this.id = Fg++, this.code = e, this.usedTimes = 0;
    }
  };
  function Og(i) {
    return i === Ci || i === Sr || i === wr;
  }
  function Bg(i, e, t, n, s, r) {
    let a = new ir(), o = new Pc(), c = /* @__PURE__ */ new Set(), l = [], h = /* @__PURE__ */ new Map(), d = n.logarithmicDepthBuffer, u = n.precision, f = { MeshDepthMaterial: "depth", MeshDistanceMaterial: "distance", MeshNormalMaterial: "normal", MeshBasicMaterial: "basic", MeshLambertMaterial: "lambert", MeshPhongMaterial: "phong", MeshToonMaterial: "toon", MeshStandardMaterial: "physical", MeshPhysicalMaterial: "\
physical", MeshMatcapMaterial: "matcap", LineBasicMaterial: "basic", LineDashedMaterial: "dashed", PointsMaterial: "points", ShadowMaterial: "shadow", SpriteMaterial: "sprite" };
    function g(_) {
      return c.add(_), _ === 0 ? "uv" : `uv${_}`;
    }
    function y(_, C, N, G, W, Y) {
      let U = G.fog, D = W.geometry, F = _.isMeshStandardMaterial || _.isMeshLambertMaterial || _.isMeshPhongMaterial ? G.environment : null, H = _.isMeshStandardMaterial || _.isMeshLambertMaterial && !_.envMap || _.isMeshPhongMaterial && !_.envMap, ie = e.get(_.envMap || F, H), Z = ie && ie.mapping === xr ? ie.image.height : null, ae = f[_.type];
      _.precision !== null && (u = n.getMaxPrecision(_.precision), u !== _.precision && Fe("WebGLProgram.getParameters:", _.precision, "not supported, using", u, "instead."));
      let le = D.morphAttributes.position || D.morphAttributes.normal || D.morphAttributes.color, me = le !== void 0 ? le.length : 0, _e = 0;
      D.morphAttributes.position !== void 0 && (_e = 1), D.morphAttributes.normal !== void 0 && (_e = 2), D.morphAttributes.color !== void 0 && (_e = 3);
      let re, ee, ne, O;
      if (ae) {
        let ft = $n[ae];
        re = ft.vertexShader, ee = ft.fragmentShader;
      } else {
        re = _.vertexShader, ee = _.fragmentShader;
        let ft = o.getVertexShaderStage(_), Qe = o.getFragmentShaderStage(_);
        o.update(_, ft, Qe), ne = ft.id, O = Qe.id;
      }
      let X = i.getRenderTarget(), de = i.state.buffers.depth.getReversed(), we = W.isInstancedMesh === true, ge = W.isBatchedMesh === true, ke = !!_.map, ut = !!_.matcap, Ne = !!ie, ze = !!_.aoMap, it = !!_.lightMap, Ge = !!_.bumpMap && _.wireframe === false, st = !!_.normalMap, St = !!_.displacementMap, Ut = !!_.emissiveMap, dt = !!_.metalnessMap, _t = !!_.roughnessMap, V = _.anisotropy > 0, Et = _.
      clearcoat > 0, je = _.dispersion > 0, L = _.retroreflectivity > 0, x = _.iridescence > 0, q = _.sheen > 0, Q = _.transmission > 0, oe = V && !!_.anisotropyMap, fe = Et && !!_.clearcoatMap, R = Et && !!_.clearcoatNormalMap, b = Et && !!_.clearcoatRoughnessMap, A = x && !!_.iridescenceMap, T = x && !!_.iridescenceThicknessMap, J = q && !!_.sheenColorMap, te = q && !!_.sheenRoughnessMap, he = !!_.
      specularMap, ve = !!_.specularColorMap, Ce = !!_.specularIntensityMap, Ue = Q && !!_.transmissionMap, k = Q && !!_.thicknessMap, pe = !!_.gradientMap, ce = !!_.alphaMap, xe = _.alphaTest > 0, Se = !!_.alphaHash, ue = !!_.extensions, De = Ln;
      _.toneMapped && (X === null || X.isXRRenderTarget === true) && (De = i.toneMapping);
      let Ie = { shaderID: ae, shaderType: _.type, shaderName: _.name, vertexShader: re, fragmentShader: ee, defines: _.defines, customVertexShaderID: ne, customFragmentShaderID: O, isRawShaderMaterial: _.isRawShaderMaterial === true, glslVersion: _.glslVersion, precision: u, batching: ge, batchingColor: ge && W._colorsTexture !== null, instancing: we, instancingColor: we && W.instanceColor !== null,
      instancingMorph: we && W.morphTexture !== null, outputColorSpace: X === null ? i.outputColorSpace : X.isXRRenderTarget === true ? X.texture.colorSpace : qe.workingColorSpace, alphaToCoverage: !!_.alphaToCoverage, map: ke, matcap: ut, envMap: Ne, envMapMode: Ne && ie.mapping, envMapCubeUVHeight: Z, aoMap: ze, lightMap: it, bumpMap: Ge, normalMap: st, displacementMap: St, emissiveMap: Ut, normalMapObjectSpace: st &&
      _.normalMapType === ou, normalMapTangentSpace: st && _.normalMapType === dc, packedNormalMap: st && _.normalMapType === dc && Og(_.normalMap.format), metalnessMap: dt, roughnessMap: _t, anisotropy: V, anisotropyMap: oe, clearcoat: Et, clearcoatMap: fe, clearcoatNormalMap: R, clearcoatRoughnessMap: b, dispersion: je, retroreflection: L, iridescence: x, iridescenceMap: A, iridescenceThicknessMap: T,
      sheen: q, sheenColorMap: J, sheenRoughnessMap: te, specularMap: he, specularColorMap: ve, specularIntensityMap: Ce, transmission: Q, transmissionMap: Ue, thicknessMap: k, gradientMap: pe, opaque: _.transparent === false && _.blending === Rs && _.alphaToCoverage === false, alphaMap: ce, alphaTest: xe, alphaHash: Se, combine: _.combine, mapUv: ke && g(_.map.channel), aoMapUv: ze && g(_.aoMap.channel),
      lightMapUv: it && g(_.lightMap.channel), bumpMapUv: Ge && g(_.bumpMap.channel), normalMapUv: st && g(_.normalMap.channel), displacementMapUv: St && g(_.displacementMap.channel), emissiveMapUv: Ut && g(_.emissiveMap.channel), metalnessMapUv: dt && g(_.metalnessMap.channel), roughnessMapUv: _t && g(_.roughnessMap.channel), anisotropyMapUv: oe && g(_.anisotropyMap.channel), clearcoatMapUv: fe &&
      g(_.clearcoatMap.channel), clearcoatNormalMapUv: R && g(_.clearcoatNormalMap.channel), clearcoatRoughnessMapUv: b && g(_.clearcoatRoughnessMap.channel), iridescenceMapUv: A && g(_.iridescenceMap.channel), iridescenceThicknessMapUv: T && g(_.iridescenceThicknessMap.channel), sheenColorMapUv: J && g(_.sheenColorMap.channel), sheenRoughnessMapUv: te && g(_.sheenRoughnessMap.channel), specularMapUv: he &&
      g(_.specularMap.channel), specularColorMapUv: ve && g(_.specularColorMap.channel), specularIntensityMapUv: Ce && g(_.specularIntensityMap.channel), transmissionMapUv: Ue && g(_.transmissionMap.channel), thicknessMapUv: k && g(_.thicknessMap.channel), alphaMapUv: ce && g(_.alphaMap.channel), vertexTangents: !!D.attributes.tangent && (st || V), vertexNormals: !!D.attributes.normal, vertexColors: _.
      vertexColors, vertexAlphas: _.vertexColors === true && !!D.attributes.color && D.attributes.color.itemSize === 4, pointsUvs: W.isPoints === true && !!D.attributes.uv && (ke || ce), fog: !!U, useFog: _.fog === true, fogExp2: !!U && U.isFogExp2, flatShading: _.wireframe === false && (_.flatShading === true || D.attributes.normal === void 0 && st === false && (_.isMeshLambertMaterial || _.isMeshPhongMaterial ||
      _.isMeshStandardMaterial || _.isMeshPhysicalMaterial)), sizeAttenuation: _.sizeAttenuation === true, logarithmicDepthBuffer: d, reversedDepthBuffer: de, skinning: W.isSkinnedMesh === true, hasPositionAttribute: D.attributes.position !== void 0, morphTargets: D.morphAttributes.position !== void 0, morphNormals: D.morphAttributes.normal !== void 0, morphColors: D.morphAttributes.color !== void 0,
      morphTargetsCount: me, morphTextureStride: _e, numSunLights: C.sun.length, numDirLights: C.directional.length, numPointLights: C.point.length, numSpotLights: C.spot.length, numSpotLightMaps: C.spotLightMap.length, numRectAreaLights: C.rectArea.length, numHemiLights: C.hemi.length, numSunLightShadows: C.sunShadowMap.length, numDirLightShadows: C.directionalShadowMap.length, numPointLightShadows: C.
      pointShadowMap.length, numSpotLightShadows: C.spotShadowMap.length, numSpotLightShadowsWithMaps: C.numSpotLightShadowsWithMaps, numLightProbes: C.numLightProbes, numLightProbeGrids: Y.length, numClippingPlanes: r.numPlanes, numClipIntersection: r.numIntersection, dithering: _.dithering, shadowMapEnabled: i.shadowMap.enabled && N.length > 0, shadowMapType: i.shadowMap.type, toneMapping: De, decodeVideoTexture: ke &&
      _.map.isVideoTexture === true && qe.getTransfer(_.map.colorSpace) === tt, decodeVideoTextureEmissive: Ut && _.emissiveMap.isVideoTexture === true && qe.getTransfer(_.emissiveMap.colorSpace) === tt, premultipliedAlpha: _.premultipliedAlpha, doubleSided: _.side === Xn, flipSided: _.side === en, useDepthPacking: _.depthPacking >= 0, depthPacking: _.depthPacking || 0, index0AttributeName: _.index0AttributeName,
      extensionClipCullDistance: ue && _.extensions.clipCullDistance === true && t.has("WEBGL_clip_cull_distance"), extensionMultiDraw: (ue && _.extensions.multiDraw === true || ge) && t.has("WEBGL_multi_draw"), rendererExtensionParallelShaderCompile: t.has("KHR_parallel_shader_compile"), customProgramCacheKey: _.customProgramCacheKey() };
      return Ie.vertexUv1s = c.has(1), Ie.vertexUv2s = c.has(2), Ie.vertexUv3s = c.has(3), c.clear(), Ie;
    }
    function m(_) {
      let C = [];
      if (_.shaderID ? C.push(_.shaderID) : (C.push(_.customVertexShaderID), C.push(_.customFragmentShaderID)), _.defines !== void 0) for (let N in _.defines) C.push(N), C.push(_.defines[N]);
      return _.isRawShaderMaterial === false && (p(C, _), E(C, _), C.push(i.outputColorSpace)), C.push(_.customProgramCacheKey), C.join();
    }
    function p(_, C) {
      _.push(C.precision), _.push(C.outputColorSpace), _.push(C.envMapMode), _.push(C.envMapCubeUVHeight), _.push(C.mapUv), _.push(C.alphaMapUv), _.push(C.lightMapUv), _.push(C.aoMapUv), _.push(C.bumpMapUv), _.push(C.normalMapUv), _.push(C.displacementMapUv), _.push(C.emissiveMapUv), _.push(C.metalnessMapUv), _.push(C.roughnessMapUv), _.push(C.anisotropyMapUv), _.push(C.clearcoatMapUv), _.push(C.clearcoatNormalMapUv),
      _.push(C.clearcoatRoughnessMapUv), _.push(C.iridescenceMapUv), _.push(C.iridescenceThicknessMapUv), _.push(C.sheenColorMapUv), _.push(C.sheenRoughnessMapUv), _.push(C.specularMapUv), _.push(C.specularColorMapUv), _.push(C.specularIntensityMapUv), _.push(C.transmissionMapUv), _.push(C.thicknessMapUv), _.push(C.combine), _.push(C.fogExp2), _.push(C.sizeAttenuation), _.push(C.morphTargetsCount),
      _.push(C.morphAttributeCount), _.push(C.numSunLights), _.push(C.numDirLights), _.push(C.numPointLights), _.push(C.numSpotLights), _.push(C.numSpotLightMaps), _.push(C.numHemiLights), _.push(C.numRectAreaLights), _.push(C.numSunLightShadows), _.push(C.numDirLightShadows), _.push(C.numPointLightShadows), _.push(C.numSpotLightShadows), _.push(C.numSpotLightShadowsWithMaps), _.push(C.numLightProbes),
      _.push(C.shadowMapType), _.push(C.toneMapping), _.push(C.numClippingPlanes), _.push(C.numClipIntersection), _.push(C.depthPacking);
    }
    function E(_, C) {
      a.disableAll(), C.instancing && a.enable(0), C.instancingColor && a.enable(1), C.instancingMorph && a.enable(2), C.matcap && a.enable(3), C.envMap && a.enable(4), C.normalMapObjectSpace && a.enable(5), C.normalMapTangentSpace && a.enable(6), C.clearcoat && a.enable(7), C.iridescence && a.enable(8), C.alphaTest && a.enable(9), C.vertexColors && a.enable(10), C.vertexAlphas && a.enable(11), C.
      vertexUv1s && a.enable(12), C.vertexUv2s && a.enable(13), C.vertexUv3s && a.enable(14), C.vertexTangents && a.enable(15), C.anisotropy && a.enable(16), C.alphaHash && a.enable(17), C.batching && a.enable(18), C.dispersion && a.enable(19), C.retroreflection && a.enable(24), C.batchingColor && a.enable(20), C.gradientMap && a.enable(21), C.packedNormalMap && a.enable(22), C.vertexNormals && a.
      enable(23), _.push(a.mask), a.disableAll(), C.fog && a.enable(0), C.useFog && a.enable(1), C.flatShading && a.enable(2), C.logarithmicDepthBuffer && a.enable(3), C.reversedDepthBuffer && a.enable(4), C.skinning && a.enable(5), C.morphTargets && a.enable(6), C.morphNormals && a.enable(7), C.morphColors && a.enable(8), C.premultipliedAlpha && a.enable(9), C.shadowMapEnabled && a.enable(10), C.
      doubleSided && a.enable(11), C.flipSided && a.enable(12), C.useDepthPacking && a.enable(13), C.dithering && a.enable(14), C.transmission && a.enable(15), C.sheen && a.enable(16), C.opaque && a.enable(17), C.pointsUvs && a.enable(18), C.decodeVideoTexture && a.enable(19), C.decodeVideoTextureEmissive && a.enable(20), C.alphaToCoverage && a.enable(21), C.numLightProbeGrids > 0 && a.enable(22),
      C.hasPositionAttribute && a.enable(23), _.push(a.mask);
    }
    function P(_) {
      let C = f[_.type], N;
      if (C) {
        let G = $n[C];
        N = bu.clone(G.uniforms);
      } else N = _.uniforms;
      return N;
    }
    function v(_, C) {
      let N = h.get(C);
      return N !== void 0 ? ++N.usedTimes : (N = new Ug(i, C, _, s), l.push(N), h.set(C, N)), N;
    }
    function S(_) {
      if (--_.usedTimes === 0) {
        let C = l.indexOf(_);
        l[C] = l[l.length - 1], l.pop(), h.delete(_.cacheKey), _.destroy();
      }
    }
    function w(_) {
      o.remove(_);
    }
    function I() {
      o.dispose();
    }
    return { getParameters: y, getProgramCacheKey: m, getUniforms: P, acquireProgram: v, releaseProgram: S, releaseShaderCache: w, programs: l, dispose: I };
  }
  function kg() {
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
  function zg(i, e) {
    return i.groupOrder !== e.groupOrder ? i.groupOrder - e.groupOrder : i.renderOrder !== e.renderOrder ? i.renderOrder - e.renderOrder : i.material.id !== e.material.id ? i.material.id - e.material.id : i.materialVariant !== e.materialVariant ? i.materialVariant - e.materialVariant : i.z !== e.z ? i.z - e.z : i.id - e.id;
  }
  function Vu(i, e) {
    return i.groupOrder !== e.groupOrder ? i.groupOrder - e.groupOrder : i.renderOrder !== e.renderOrder ? i.renderOrder - e.renderOrder : i.z !== e.z ? e.z - i.z : i.id - e.id;
  }
  function Gu() {
    let i = [], e = 0, t = [], n = [], s = [];
    function r() {
      e = 0, t.length = 0, n.length = 0, s.length = 0;
    }
    function a(u) {
      let f = 0;
      return u.isInstancedMesh && (f += 2), u.isSkinnedMesh && (f += 1), f;
    }
    function o(u, f, g, y, m, p) {
      let E = i[e];
      return E === void 0 ? (E = { id: u.id, object: u, geometry: f, material: g, materialVariant: a(u), groupOrder: y, renderOrder: u.renderOrder, z: m, group: p }, i[e] = E) : (E.id = u.id, E.object = u, E.geometry = f, E.material = g, E.materialVariant = a(u), E.groupOrder = y, E.renderOrder = u.renderOrder, E.z = m, E.group = p), e++, E;
    }
    function c(u, f, g, y, m, p, E) {
      E.reversedDepth === true && (m = -m);
      let P = o(u, f, g, y, m, p);
      g.transmission > 0 ? n.push(P) : g.transparent === true ? s.push(P) : t.push(P);
    }
    function l(u, f, g, y, m, p) {
      let E = o(u, f, g, y, m, p);
      g.transmission > 0 ? n.unshift(E) : g.transparent === true ? s.unshift(E) : t.unshift(E);
    }
    function h(u, f) {
      t.length > 1 && t.sort(u || zg), n.length > 1 && n.sort(f || Vu), s.length > 1 && s.sort(f || Vu);
    }
    function d() {
      for (let u = e, f = i.length; u < f; u++) {
        let g = i[u];
        if (g.id === null) break;
        g.id = null, g.object = null, g.geometry = null, g.material = null, g.group = null;
      }
    }
    return { opaque: t, transmissive: n, transparent: s, init: r, push: c, unshift: l, finish: d, sort: h };
  }
  function Vg() {
    let i = /* @__PURE__ */ new WeakMap();
    function e(n, s) {
      let r = i.get(n), a;
      return r === void 0 ? (a = new Gu(), i.set(n, [a])) : s >= r.length ? (a = new Gu(), r.push(a)) : a = r[s], a;
    }
    function t() {
      i = /* @__PURE__ */ new WeakMap();
    }
    return { get: e, dispose: t };
  }
  function Gg() {
    let i = {};
    return { get: function(e) {
      if (i[e.id] !== void 0) return i[e.id];
      let t;
      switch (e.type) {
        case "SunLight":
        case "DirectionalLight":
          t = { direction: new $(), color: new Ve() };
          break;
        case "SpotLight":
          t = { position: new $(), direction: new $(), color: new Ve(), distance: 0, coneCos: 0, penumbraCos: 0, decay: 0 };
          break;
        case "PointLight":
          t = { position: new $(), color: new Ve(), distance: 0, decay: 0 };
          break;
        case "HemisphereLight":
          t = { direction: new $(), skyColor: new Ve(), groundColor: new Ve() };
          break;
        case "RectAreaLight":
          t = { color: new Ve(), position: new $(), halfWidth: new $(), halfHeight: new $() };
          break;
      }
      return i[e.id] = t, t;
    } };
  }
  function Hg() {
    let i = {};
    return { get: function(e) {
      if (i[e.id] !== void 0) return i[e.id];
      let t;
      switch (e.type) {
        case "SunLight":
        case "DirectionalLight":
          t = { shadowIntensity: 1, shadowBias: 0, shadowNormalBias: 0, shadowRadius: 1, shadowMapSize: new Ze() };
          break;
        case "SpotLight":
          t = { shadowIntensity: 1, shadowBias: 0, shadowNormalBias: 0, shadowRadius: 1, shadowMapSize: new Ze() };
          break;
        case "PointLight":
          t = { shadowIntensity: 1, shadowBias: 0, shadowNormalBias: 0, shadowRadius: 1, shadowMapSize: new Ze(), shadowCameraNear: 1, shadowCameraFar: 1e3 };
          break;
      }
      return i[e.id] = t, t;
    } };
  }
  var Wg = 0;
  function Xg(i, e) {
    return (e.castShadow ? 2 : 0) - (i.castShadow ? 2 : 0) + (e.map ? 1 : 0) - (i.map ? 1 : 0);
  }
  function qg(i) {
    let e = new Gg(), t = Hg(), n = { version: 0, hash: { sunLength: -1, directionalLength: -1, pointLength: -1, spotLength: -1, rectAreaLength: -1, hemiLength: -1, numSunShadows: -1, numDirectionalShadows: -1, numPointShadows: -1, numSpotShadows: -1, numSpotMaps: -1, numLightProbes: -1 }, ambient: [0, 0, 0], probe: [], sun: [], sunShadow: [], sunShadowMap: [], sunShadowMatrix: [], sunShadowCascade: [],
    directional: [], directionalShadow: [], directionalShadowMap: [], directionalShadowMatrix: [], spot: [], spotLightMap: [], spotShadow: [], spotShadowMap: [], spotLightMatrix: [], rectArea: [], rectAreaLTC1: null, rectAreaLTC2: null, point: [], pointShadow: [], pointShadowMap: [], pointShadowMatrix: [], hemi: [], numSpotLightShadowsWithMaps: 0, numLightProbes: 0 };
    for (let l = 0; l < 9; l++) n.probe.push(new $());
    let s = new $(), r = new vt(), a = new vt();
    function o(l) {
      let h = 0, d = 0, u = 0;
      for (let W = 0; W < 9; W++) n.probe[W].set(0, 0, 0);
      let f = 0, g = 0, y = 0, m = 0, p = 0, E = 0, P = 0, v = 0, S = 0, w = 0, I = 0, _ = 0, C = 0, N = 0;
      l.sort(Xg);
      for (let W = 0, Y = l.length; W < Y; W++) {
        let U = l[W], D = U.color, F = U.intensity, H = U.distance, ie = null;
        if (U.shadow && U.shadow.map && (U.shadow.map.texture.format === Ci ? ie = U.shadow.map.texture : ie = U.shadow.map.depthTexture || U.shadow.map.texture), U.isAmbientLight) h += D.r * F, d += D.g * F, u += D.b * F;
        else if (U.isLightProbe) {
          for (let Z = 0; Z < 9; Z++) n.probe[Z].addScaledVector(U.sh.coefficients[Z], F);
          N++;
        } else if (U.isSunLight) {
          let Z = e.get(U);
          if (Z.color.copy(U.color).multiplyScalar(U.intensity), U.castShadow) {
            let ae = U.shadow, le = t.get(U);
            le.shadowIntensity = ae.intensity, le.shadowBias = ae.bias, le.shadowNormalBias = ae.normalBias, le.shadowRadius = ae.radius, le.shadowMapSize.copy(ae.mapSize).multiply(ae.getFrameExtents()), n.sunShadow[g] = le, n.sunShadowMap[g] = ie;
            let me = ae.getViewportCount();
            for (let _e = 0; _e < me; _e++) n.sunShadowMatrix[y + _e] = ae.getMatrix(_e), n.sunShadowCascade[y + _e] = ae._cascadeData[_e];
            y += me, g++;
          }
          n.sun[f] = Z, f++;
        } else if (U.isDirectionalLight) {
          let Z = e.get(U);
          if (Z.color.copy(U.color).multiplyScalar(U.intensity), U.castShadow) {
            let ae = U.shadow, le = t.get(U);
            le.shadowIntensity = ae.intensity, le.shadowBias = ae.bias, le.shadowNormalBias = ae.normalBias, le.shadowRadius = ae.radius, le.shadowMapSize = ae.mapSize, n.directionalShadow[m] = le, n.directionalShadowMap[m] = ie, n.directionalShadowMatrix[m] = U.shadow.matrix, S++;
          }
          n.directional[m] = Z, m++;
        } else if (U.isSpotLight) {
          let Z = e.get(U);
          Z.position.setFromMatrixPosition(U.matrixWorld), Z.color.copy(D).multiplyScalar(F), Z.distance = H, Z.coneCos = Math.cos(U.angle), Z.penumbraCos = Math.cos(U.angle * (1 - U.penumbra)), Z.decay = U.decay, n.spot[E] = Z;
          let ae = U.shadow;
          if (U.map && (n.spotLightMap[_] = U.map, _++, ae.updateMatrices(U), U.castShadow && C++), n.spotLightMatrix[E] = ae.matrix, U.castShadow) {
            let le = t.get(U);
            le.shadowIntensity = ae.intensity, le.shadowBias = ae.bias, le.shadowNormalBias = ae.normalBias, le.shadowRadius = ae.radius, le.shadowMapSize = ae.mapSize, n.spotShadow[E] = le, n.spotShadowMap[E] = ie, I++;
          }
          E++;
        } else if (U.isRectAreaLight) {
          let Z = e.get(U);
          Z.color.copy(D).multiplyScalar(F), Z.halfWidth.set(U.width * 0.5, 0, 0), Z.halfHeight.set(0, U.height * 0.5, 0), n.rectArea[P] = Z, P++;
        } else if (U.isPointLight) {
          let Z = e.get(U);
          if (Z.color.copy(U.color).multiplyScalar(U.intensity), Z.distance = U.distance, Z.decay = U.decay, U.castShadow) {
            let ae = U.shadow, le = t.get(U);
            le.shadowIntensity = ae.intensity, le.shadowBias = ae.bias, le.shadowNormalBias = ae.normalBias, le.shadowRadius = ae.radius, le.shadowMapSize = ae.mapSize, le.shadowCameraNear = ae.camera.near, le.shadowCameraFar = ae.camera.far, n.pointShadow[p] = le, n.pointShadowMap[p] = ie, n.pointShadowMatrix[p] = U.shadow.matrix, w++;
          }
          n.point[p] = Z, p++;
        } else if (U.isHemisphereLight) {
          let Z = e.get(U);
          Z.skyColor.copy(U.color).multiplyScalar(F), Z.groundColor.copy(U.groundColor).multiplyScalar(F), n.hemi[v] = Z, v++;
        }
      }
      P > 0 && (i.has("OES_texture_float_linear") === true ? (n.rectAreaLTC1 = ye.LTC_FLOAT_1, n.rectAreaLTC2 = ye.LTC_FLOAT_2) : (n.rectAreaLTC1 = ye.LTC_HALF_1, n.rectAreaLTC2 = ye.LTC_HALF_2)), n.ambient[0] = h, n.ambient[1] = d, n.ambient[2] = u;
      let G = n.hash;
      (G.sunLength !== f || G.directionalLength !== m || G.pointLength !== p || G.spotLength !== E || G.rectAreaLength !== P || G.hemiLength !== v || G.numSunShadows !== g || G.numDirectionalShadows !== S || G.numPointShadows !== w || G.numSpotShadows !== I || G.numSpotMaps !== _ || G.numLightProbes !== N) && (n.sun.length = f, n.directional.length = m, n.spot.length = E, n.rectArea.length = P, n.
      point.length = p, n.hemi.length = v, n.sunShadow.length = g, n.sunShadowMap.length = g, n.sunShadowMatrix.length = y, n.sunShadowCascade.length = y, n.directionalShadow.length = S, n.directionalShadowMap.length = S, n.directionalShadowMatrix.length = S, n.pointShadow.length = w, n.pointShadowMap.length = w, n.pointShadowMatrix.length = w, n.spotShadow.length = I, n.spotShadowMap.length = I, n.
      spotLightMatrix.length = I + _ - C, n.spotLightMap.length = _, n.numSpotLightShadowsWithMaps = C, n.numLightProbes = N, G.sunLength = f, G.directionalLength = m, G.pointLength = p, G.spotLength = E, G.rectAreaLength = P, G.hemiLength = v, G.numSunShadows = g, G.numDirectionalShadows = S, G.numPointShadows = w, G.numSpotShadows = I, G.numSpotMaps = _, G.numLightProbes = N, n.version = Wg++);
    }
    function c(l, h) {
      let d = 0, u = 0, f = 0, g = 0, y = 0, m = 0, p = h.matrixWorldInverse;
      for (let E = 0, P = l.length; E < P; E++) {
        let v = l[E];
        if (v.isSunLight) {
          let S = n.sun[d];
          S.direction.setFromMatrixPosition(v.matrixWorld), S.direction.transformDirection(p), d++;
        } else if (v.isDirectionalLight) {
          let S = n.directional[u];
          S.direction.setFromMatrixPosition(v.matrixWorld), s.setFromMatrixPosition(v.target.matrixWorld), S.direction.sub(s), S.direction.transformDirection(p), u++;
        } else if (v.isSpotLight) {
          let S = n.spot[g];
          S.position.setFromMatrixPosition(v.matrixWorld), S.position.applyMatrix4(p), S.direction.setFromMatrixPosition(v.matrixWorld), s.setFromMatrixPosition(v.target.matrixWorld), S.direction.sub(s), S.direction.transformDirection(p), g++;
        } else if (v.isRectAreaLight) {
          let S = n.rectArea[y];
          S.position.setFromMatrixPosition(v.matrixWorld), S.position.applyMatrix4(p), a.identity(), r.copy(v.matrixWorld), r.premultiply(p), a.extractRotation(r), S.halfWidth.set(v.width * 0.5, 0, 0), S.halfHeight.set(0, v.height * 0.5, 0), S.halfWidth.applyMatrix4(a), S.halfHeight.applyMatrix4(a), y++;
        } else if (v.isPointLight) {
          let S = n.point[f];
          S.position.setFromMatrixPosition(v.matrixWorld), S.position.applyMatrix4(p), f++;
        } else if (v.isHemisphereLight) {
          let S = n.hemi[m];
          S.direction.setFromMatrixPosition(v.matrixWorld), S.direction.transformDirection(p), m++;
        }
      }
    }
    return { setup: o, setupView: c, state: n };
  }
  function Hu(i) {
    let e = new qg(i), t = [], n = [], s = [];
    function r(u) {
      d.camera = u, t.length = 0, n.length = 0, s.length = 0;
    }
    function a(u) {
      t.push(u);
    }
    function o(u) {
      n.push(u);
    }
    function c(u) {
      s.push(u);
    }
    function l() {
      e.setup(t);
    }
    function h(u) {
      e.setupView(t, u);
    }
    let d = { lightsArray: t, shadowsArray: n, lightProbeGridArray: s, camera: null, lights: e, transmissionRenderTarget: {}, textureUnits: 0 };
    return { init: r, state: d, setupLights: l, setupLightsView: h, pushLight: a, pushShadow: o, pushLightProbeGrid: c };
  }
  function Yg(i) {
    let e = /* @__PURE__ */ new WeakMap();
    function t(s, r = 0) {
      let a = e.get(s), o;
      return a === void 0 ? (o = new Hu(i), e.set(s, [o])) : r >= a.length ? (o = new Hu(i), a.push(o)) : o = a[r], o;
    }
    function n() {
      e = /* @__PURE__ */ new WeakMap();
    }
    return { get: t, dispose: n };
  }
  var $g = `void main() {
	gl_Position = vec4( position, 1.0 );
}`, Zg = `uniform sampler2D shadow_pass;
uniform vec2 resolution;
uniform float radius;
void main() {
	const float samples = float( VSM_SAMPLES );
	float mean = 0.0;
	float squared_mean = 0.0;
	float uvStride = samples <= 1.0 ? 0.0 : 2.0 / ( samples - 1.0 );
	float uvStart = samples <= 1.0 ? 0.0 : - 1.0;
	for ( float i = 0.0; i < samples; i ++ ) {
		float uvOffset = uvStart + i * uvStride;
		#ifdef HORIZONTAL_PASS
			vec2 distribution = texture2D( shadow_pass, ( gl_FragCoord.xy + vec2( uvOffset, 0.0 ) * radius ) / resolution ).rg;
			mean += distribution.x;
			squared_mean += distribution.y * distribution.y + distribution.x * distribution.x;
		#else
			float depth = texture2D( shadow_pass, ( gl_FragCoord.xy + vec2( 0.0, uvOffset ) * radius ) / resolution ).r;
			mean += depth;
			squared_mean += depth * depth;
		#endif
	}
	mean = mean / samples;
	squared_mean = squared_mean / samples;
	float std_dev = sqrt( max( 0.0, squared_mean - mean * mean ) );
	gl_FragColor = vec4( mean, std_dev, 0.0, 1.0 );
}`, Jg = [new $(1, 0, 0), new $(-1, 0, 0), new $(0, 1, 0), new $(0, -1, 0), new $(0, 0, 1), new $(0, 0, -1)], Kg = [new $(0, -1, 0), new $(0, -1, 0), new $(0, 0, 1), new $(0, 0, -1), new $(0, -1, 0), new $(0, -1, 0)], Wu = new vt(), Ar = new $(), wc = new $();
  function jg(i, e, t) {
    let n = new Ss(), s = new Ze(), r = new Ze(), a = new yt(), o = new Oa(), c = new Ba(), l = {}, h = t.maxTextureSize, d = { [wi]: en, [en]: wi, [Xn]: Xn }, u = new Lt({ defines: { VSM_SAMPLES: 8 }, uniforms: { shadow_pass: { value: null }, resolution: { value: new Ze() }, radius: { value: 4 } }, vertexShader: $g, fragmentShader: Zg }), f = u.clone();
    f.defines.HORIZONTAL_PASS = 1;
    let g = new Pt();
    g.setAttribute("position", new sn(new Float32Array([-1, -1, 0.5, 3, -1, 0.5, -1, 3, 0.5]), 3));
    let y = new nt(g, u), m = this;
    this.enabled = false, this.autoUpdate = true, this.needsUpdate = false, this.type = gr;
    let p = this.type;
    this.render = function(w, I, _) {
      if (m.enabled === false || m.autoUpdate === false && m.needsUpdate === false || w.length === 0) return;
      this.type === Bh && (Fe("WebGLShadowMap: PCFSoftShadowMap has been removed. Using PCFShadowMap instead."), this.type = gr);
      let C = i.getRenderTarget(), N = i.getActiveCubeFace(), G = i.getActiveMipmapLevel(), W = i.state;
      W.setBlending(qn), W.buffers.depth.getReversed() === true ? W.buffers.color.setClear(0, 0, 0, 0) : W.buffers.color.setClear(1, 1, 1, 1), W.buffers.depth.setTest(true), W.setScissorTest(false);
      let Y = p !== this.type;
      Y && I.traverse(function(U) {
        U.material && (Array.isArray(U.material) ? U.material.forEach((D) => D.needsUpdate = true) : U.material.needsUpdate = true);
      });
      for (let U = 0, D = w.length; U < D; U++) {
        let F = w[U], H = F.shadow;
        if (H === void 0) {
          Fe("WebGLShadowMap:", F, "has no shadow.");
          continue;
        }
        if (H.autoUpdate === false && H.needsUpdate === false) continue;
        s.copy(H.mapSize);
        let ie = H.getFrameExtents();
        s.multiply(ie), r.copy(H.mapSize), (s.x > h || s.y > h) && (s.x > h && (r.x = Math.floor(h / ie.x), s.x = r.x * ie.x, H.mapSize.x = r.x), s.y > h && (r.y = Math.floor(h / ie.y), s.y = r.y * ie.y, H.mapSize.y = r.y));
        let Z = i.state.buffers.depth.getReversed();
        if (H.camera._reversedDepth = Z, H.map === null || Y === true) {
          if (H.map !== null && (H.map.depthTexture !== null && (H.map.depthTexture.dispose(), H.map.depthTexture = null), H.map.dispose()), this.type === Cs) {
            if (F.isPointLight) {
              Fe("WebGLShadowMap: VSM shadow maps are not supported for PointLights. Use PCF or BasicShadowMap instead.");
              continue;
            }
            H.map = new rn(s.x, s.y, { format: Ci, type: Un, minFilter: zt, magFilter: zt, generateMipmaps: false }), H.map.texture.name = F.name + ".shadowMap", H.map.depthTexture = new yi(s.x, s.y, Nn), H.map.depthTexture.name = F.name + ".shadowMapDepth", H.map.depthTexture.format = Hn, H.map.depthTexture.compareFunction = null, H.map.depthTexture.minFilter = Bt, H.map.depthTexture.magFilter = Bt;
          } else F.isPointLight ? (H.map = new Ho(s.x), H.map.depthTexture = new Ua(s.x, Dn)) : (H.map = new rn(s.x, s.y), H.map.depthTexture = new yi(s.x, s.y, Dn)), H.map.depthTexture.name = F.name + ".shadowMap", H.map.depthTexture.format = Hn, this.type === gr ? (H.map.depthTexture.compareFunction = Z ? ko : Bo, H.map.depthTexture.minFilter = zt, H.map.depthTexture.magFilter = zt) : (H.map.depthTexture.
          compareFunction = null, H.map.depthTexture.minFilter = Bt, H.map.depthTexture.magFilter = Bt);
          H.camera.updateProjectionMatrix();
        }
        H.map.isWebGLCubeRenderTarget !== true && (H.map.width !== s.x || H.map.height !== s.y) && H.map.setSize(s.x, s.y);
        let ae = H.map.isWebGLCubeRenderTarget ? 6 : H.getViewportCount();
        F.isPointLight !== true && H.updateMatrices(F, _);
        for (let le = 0; le < ae; le++) {
          let me = H.getCamera(le);
          if (F.isPointLight) {
            let _e = H.camera, re = H.matrix, ee = F.distance || _e.far;
            ee !== _e.far && (_e.far = ee, _e.updateProjectionMatrix()), Ar.setFromMatrixPosition(F.matrixWorld), _e.position.copy(Ar), wc.copy(_e.position), wc.add(Jg[le]), _e.up.copy(Kg[le]), _e.lookAt(wc), _e.updateMatrixWorld(), re.makeTranslation(-Ar.x, -Ar.y, -Ar.z), Wu.multiplyMatrices(_e.projectionMatrix, _e.matrixWorldInverse), H._frustum.setFromProjectionMatrix(Wu, _e.coordinateSystem, _e.
            reversedDepth);
          }
          if (H.map.isWebGLCubeRenderTarget) i.setRenderTarget(H.map, le), i.clear();
          else {
            le === 0 && (i.setRenderTarget(H.map), i.clear());
            let _e = H.getViewport(le);
            a.set(r.x * _e.x, r.y * _e.y, r.x * _e.z, r.y * _e.w), W.viewport(a);
          }
          n = H.getFrustum(le), v(I, _, me, F, this.type);
        }
        H.isPointLightShadow !== true && this.type === Cs && E(H, _), H.needsUpdate = false;
      }
      p = this.type, m.needsUpdate = false, i.setRenderTarget(C, N, G);
    };
    function E(w, I) {
      let _ = e.update(y);
      u.defines.VSM_SAMPLES !== w.blurSamples && (u.defines.VSM_SAMPLES = w.blurSamples, f.defines.VSM_SAMPLES = w.blurSamples, u.needsUpdate = true, f.needsUpdate = true), w.mapPass === null ? w.mapPass = new rn(s.x, s.y, { format: Ci, type: Un }) : (w.mapPass.width !== w.map.width || w.mapPass.height !== w.map.height) && w.mapPass.setSize(w.map.width, w.map.height), u.uniforms.shadow_pass.value =
      w.map.depthTexture, u.uniforms.resolution.value.set(w.map.width, w.map.height), u.uniforms.radius.value = w.radius, i.setRenderTarget(w.mapPass), i.clear(), i.renderBufferDirect(I, null, _, u, y, null), f.uniforms.shadow_pass.value = w.mapPass.texture, f.uniforms.resolution.value.set(w.map.width, w.map.height), f.uniforms.radius.value = w.radius, i.setRenderTarget(w.map), i.clear(), i.renderBufferDirect(
      I, null, _, f, y, null);
    }
    function P(w, I, _, C) {
      let N = null, G = _.isPointLight === true ? w.customDistanceMaterial : w.customDepthMaterial;
      if (G !== void 0) N = G;
      else if (N = _.isPointLight === true ? c : o, i.localClippingEnabled && I.clipShadows === true && Array.isArray(I.clippingPlanes) && I.clippingPlanes.length !== 0 || I.displacementMap && I.displacementScale !== 0 || I.alphaMap && I.alphaTest > 0 || I.map && I.alphaTest > 0 || I.alphaToCoverage === true) {
        let W = N.uuid, Y = I.uuid, U = l[W];
        U === void 0 && (U = {}, l[W] = U);
        let D = U[Y];
        D === void 0 && (D = N.clone(), U[Y] = D, I.addEventListener("dispose", S)), N = D;
      }
      if (N.visible = I.visible, N.wireframe = I.wireframe, C === Cs ? N.side = I.shadowSide !== null ? I.shadowSide : I.side : N.side = I.shadowSide !== null ? I.shadowSide : d[I.side], N.alphaMap = I.alphaMap, N.alphaTest = I.alphaToCoverage === true ? 0.5 : I.alphaTest, N.map = I.map, N.clipShadows = I.clipShadows, N.clippingPlanes = I.clippingPlanes, N.clipIntersection = I.clipIntersection, N.
      displacementMap = I.displacementMap, N.displacementScale = I.displacementScale, N.displacementBias = I.displacementBias, N.wireframeLinewidth = I.wireframeLinewidth, N.linewidth = I.linewidth, _.isPointLight === true && N.isMeshDistanceMaterial === true) {
        let W = i.properties.get(N);
        W.light = _;
      }
      return N;
    }
    function v(w, I, _, C, N) {
      if (w.visible === false) return;
      if (w.layers.test(I.layers) && (w.isMesh || w.isLine || w.isPoints) && (w.castShadow || w.receiveShadow && N === Cs) && (!w.frustumCulled || w.intersectsFrustum(n))) {
        w.modelViewMatrix.multiplyMatrices(_.matrixWorldInverse, w.matrixWorld);
        let Y = e.update(w), U = w.material;
        if (Array.isArray(U)) {
          let D = Y.groups;
          for (let F = 0, H = D.length; F < H; F++) {
            let ie = D[F], Z = U[ie.materialIndex];
            if (Z && Z.visible) {
              let ae = P(w, Z, C, N);
              w.onBeforeShadow(i, w, I, _, Y, ae, ie), i.renderBufferDirect(_, null, Y, ae, w, ie), w.onAfterShadow(i, w, I, _, Y, ae, ie);
            }
          }
        } else if (U.visible) {
          let D = P(w, U, C, N);
          w.onBeforeShadow(i, w, I, _, Y, D, null), i.renderBufferDirect(_, null, Y, D, w, null), w.onAfterShadow(i, w, I, _, Y, D, null);
        }
      }
      let W = w.children;
      for (let Y = 0, U = W.length; Y < U; Y++) v(W[Y], I, _, C, N);
    }
    function S(w) {
      w.target.removeEventListener("dispose", S);
      for (let _ in l) {
        let C = l[_], N = w.target.uuid;
        N in C && (C[N].dispose(), delete C[N]);
      }
    }
  }
  function Qg(i, e) {
    function t() {
      let k = false, pe = new yt(), ce = null, xe = new yt(0, 0, 0, 0);
      return { setMask: function(Se) {
        ce !== Se && !k && (i.colorMask(Se, Se, Se, Se), ce = Se);
      }, setLocked: function(Se) {
        k = Se;
      }, setClear: function(Se, ue, De, Ie, ft) {
        ft === true && (Se *= Ie, ue *= Ie, De *= Ie), pe.set(Se, ue, De, Ie), xe.equals(pe) === false && (i.clearColor(Se, ue, De, Ie), xe.copy(pe));
      }, reset: function() {
        k = false, ce = null, xe.set(-1, 0, 0, 0);
      } };
    }
    function n() {
      let k = false, pe = false, ce = null, xe = null, Se = null;
      return { setReversed: function(ue) {
        if (pe !== ue) {
          let De = e.get("EXT_clip_control");
          ue ? De.clipControlEXT(De.LOWER_LEFT_EXT, De.ZERO_TO_ONE_EXT) : De.clipControlEXT(De.LOWER_LEFT_EXT, De.NEGATIVE_ONE_TO_ONE_EXT), pe = ue;
          let Ie = Se;
          Se = null, this.setClear(Ie);
        }
      }, getReversed: function() {
        return pe;
      }, setTest: function(ue) {
        ue ? X(i.DEPTH_TEST) : de(i.DEPTH_TEST);
      }, setMask: function(ue) {
        ce !== ue && !k && (i.depthMask(ue), ce = ue);
      }, setFunc: function(ue) {
        if (pe && (ue = vu[ue]), xe !== ue) {
          switch (ue) {
            case ba:
              i.depthFunc(i.NEVER);
              break;
            case Ma:
              i.depthFunc(i.ALWAYS);
              break;
            case Sa:
              i.depthFunc(i.LESS);
              break;
            case xs:
              i.depthFunc(i.LEQUAL);
              break;
            case wa:
              i.depthFunc(i.EQUAL);
              break;
            case Ta:
              i.depthFunc(i.GEQUAL);
              break;
            case Ea:
              i.depthFunc(i.GREATER);
              break;
            case Aa:
              i.depthFunc(i.NOTEQUAL);
              break;
            default:
              i.depthFunc(i.LEQUAL);
          }
          xe = ue;
        }
      }, setLocked: function(ue) {
        k = ue;
      }, setClear: function(ue) {
        Se !== ue && (Se = ue, pe && (ue = 1 - ue), i.clearDepth(ue));
      }, reset: function() {
        k = false, ce = null, xe = null, Se = null, pe = false;
      } };
    }
    function s() {
      let k = false, pe = null, ce = null, xe = null, Se = null, ue = null, De = null, Ie = null, ft = null;
      return { setTest: function(Qe) {
        k || (Qe ? X(i.STENCIL_TEST) : de(i.STENCIL_TEST));
      }, setMask: function(Qe) {
        pe !== Qe && !k && (i.stencilMask(Qe), pe = Qe);
      }, setFunc: function(Qe, En, Bn) {
        (ce !== Qe || xe !== En || Se !== Bn) && (i.stencilFunc(Qe, En, Bn), ce = Qe, xe = En, Se = Bn);
      }, setOp: function(Qe, En, Bn) {
        (ue !== Qe || De !== En || Ie !== Bn) && (i.stencilOp(Qe, En, Bn), ue = Qe, De = En, Ie = Bn);
      }, setLocked: function(Qe) {
        k = Qe;
      }, setClear: function(Qe) {
        ft !== Qe && (i.clearStencil(Qe), ft = Qe);
      }, reset: function() {
        k = false, pe = null, ce = null, xe = null, Se = null, ue = null, De = null, Ie = null, ft = null;
      } };
    }
    let r = new t(), a = new n(), o = new s(), c = /* @__PURE__ */ new WeakMap(), l = /* @__PURE__ */ new WeakMap(), h = {}, d = {}, u = {}, f = /* @__PURE__ */ new WeakMap(), g = [], y = null, m = false, p = null, E = null, P = null, v = null, S = null, w = null, I = null, _ = new Ve(0, 0, 0), C = 0, N = false, G = null, W = null, Y = null, U = null, D = null, F = i.getParameter(i.MAX_COMBINED_TEXTURE_IMAGE_UNITS),
    H = false, ie = 0, Z = i.getParameter(i.VERSION);
    Z.indexOf("WebGL") !== -1 ? (ie = parseFloat(/^WebGL (\d)/.exec(Z)[1]), H = ie >= 1) : Z.indexOf("OpenGL ES") !== -1 && (ie = parseFloat(/^OpenGL ES (\d)/.exec(Z)[1]), H = ie >= 2);
    let ae = null, le = {}, me = i.getParameter(i.SCISSOR_BOX), _e = i.getParameter(i.VIEWPORT), re = new yt().fromArray(me), ee = new yt().fromArray(_e);
    function ne(k, pe, ce, xe) {
      let Se = new Uint8Array(4), ue = i.createTexture();
      i.bindTexture(k, ue), i.texParameteri(k, i.TEXTURE_MIN_FILTER, i.NEAREST), i.texParameteri(k, i.TEXTURE_MAG_FILTER, i.NEAREST);
      for (let De = 0; De < ce; De++) k === i.TEXTURE_3D || k === i.TEXTURE_2D_ARRAY ? i.texImage3D(pe, 0, i.RGBA, 1, 1, xe, 0, i.RGBA, i.UNSIGNED_BYTE, Se) : i.texImage2D(pe + De, 0, i.RGBA, 1, 1, 0, i.RGBA, i.UNSIGNED_BYTE, Se);
      return ue;
    }
    let O = {};
    O[i.TEXTURE_2D] = ne(i.TEXTURE_2D, i.TEXTURE_2D, 1), O[i.TEXTURE_CUBE_MAP] = ne(i.TEXTURE_CUBE_MAP, i.TEXTURE_CUBE_MAP_POSITIVE_X, 6), O[i.TEXTURE_2D_ARRAY] = ne(i.TEXTURE_2D_ARRAY, i.TEXTURE_2D_ARRAY, 1, 1), O[i.TEXTURE_3D] = ne(i.TEXTURE_3D, i.TEXTURE_3D, 1, 1), r.setClear(0, 0, 0, 1), a.setClear(1), o.setClear(0), X(i.DEPTH_TEST), a.setFunc(xs), Ge(false), st(Xl), X(i.CULL_FACE), ze(qn);
    function X(k) {
      h[k] !== true && (i.enable(k), h[k] = true);
    }
    function de(k) {
      h[k] !== false && (i.disable(k), h[k] = false);
    }
    function we(k, pe) {
      return u[k] !== pe ? (i.bindFramebuffer(k, pe), u[k] = pe, k === i.DRAW_FRAMEBUFFER && (u[i.FRAMEBUFFER] = pe), k === i.FRAMEBUFFER && (u[i.DRAW_FRAMEBUFFER] = pe), true) : false;
    }
    function ge(k, pe) {
      let ce = g, xe = false;
      if (k) {
        ce = f.get(pe), ce === void 0 && (ce = [], f.set(pe, ce));
        let Se = k.textures;
        if (ce.length !== Se.length || ce[0] !== i.COLOR_ATTACHMENT0) {
          for (let ue = 0, De = Se.length; ue < De; ue++) ce[ue] = i.COLOR_ATTACHMENT0 + ue;
          ce.length = Se.length, xe = true;
        }
      } else ce[0] !== i.BACK && (ce[0] = i.BACK, xe = true);
      xe && i.drawBuffers(ce);
    }
    function ke(k) {
      return y !== k ? (i.useProgram(k), y = k, true) : false;
    }
    let ut = { [Wi]: i.FUNC_ADD, [zh]: i.FUNC_SUBTRACT, [Vh]: i.FUNC_REVERSE_SUBTRACT };
    ut[Gh] = i.MIN, ut[Hh] = i.MAX;
    let Ne = { [Wh]: i.ZERO, [Xh]: i.ONE, [qh]: i.SRC_COLOR, [$l]: i.SRC_ALPHA, [jh]: i.SRC_ALPHA_SATURATE, [Jh]: i.DST_COLOR, [$h]: i.DST_ALPHA, [Yh]: i.ONE_MINUS_SRC_COLOR, [Zl]: i.ONE_MINUS_SRC_ALPHA, [Kh]: i.ONE_MINUS_DST_COLOR, [Zh]: i.ONE_MINUS_DST_ALPHA, [Qh]: i.CONSTANT_COLOR, [eu]: i.ONE_MINUS_CONSTANT_COLOR, [tu]: i.CONSTANT_ALPHA, [nu]: i.ONE_MINUS_CONSTANT_ALPHA };
    function ze(k, pe, ce, xe, Se, ue, De, Ie, ft, Qe) {
      if (k === qn) {
        m === true && (de(i.BLEND), m = false);
        return;
      }
      if (m === false && (X(i.BLEND), m = true), k !== kh) {
        if (k !== p || Qe !== N) {
          if ((E !== Wi || S !== Wi) && (i.blendEquation(i.FUNC_ADD), E = Wi, S = Wi), Qe) switch (k) {
            case Rs:
              i.blendFuncSeparate(i.ONE, i.ONE_MINUS_SRC_ALPHA, i.ONE, i.ONE_MINUS_SRC_ALPHA);
              break;
            case ri:
              i.blendFunc(i.ONE, i.ONE);
              break;
            case ql:
              i.blendFuncSeparate(i.ZERO, i.ONE_MINUS_SRC_COLOR, i.ZERO, i.ONE);
              break;
            case Yl:
              i.blendFuncSeparate(i.DST_COLOR, i.ONE_MINUS_SRC_ALPHA, i.ZERO, i.ONE);
              break;
            default:
              Oe("WebGLState: Invalid blending: ", k);
              break;
          }
          else switch (k) {
            case Rs:
              i.blendFuncSeparate(i.SRC_ALPHA, i.ONE_MINUS_SRC_ALPHA, i.ONE, i.ONE_MINUS_SRC_ALPHA);
              break;
            case ri:
              i.blendFuncSeparate(i.SRC_ALPHA, i.ONE, i.ONE, i.ONE);
              break;
            case ql:
              Oe("WebGLState: SubtractiveBlending requires material.premultipliedAlpha = true");
              break;
            case Yl:
              Oe("WebGLState: MultiplyBlending requires material.premultipliedAlpha = true");
              break;
            default:
              Oe("WebGLState: Invalid blending: ", k);
              break;
          }
          P = null, v = null, w = null, I = null, _.set(0, 0, 0), C = 0, p = k, N = Qe;
        }
        return;
      }
      Se = Se || pe, ue = ue || ce, De = De || xe, (pe !== E || Se !== S) && (i.blendEquationSeparate(ut[pe], ut[Se]), E = pe, S = Se), (ce !== P || xe !== v || ue !== w || De !== I) && (i.blendFuncSeparate(Ne[ce], Ne[xe], Ne[ue], Ne[De]), P = ce, v = xe, w = ue, I = De), (Ie.equals(_) === false || ft !== C) && (i.blendColor(Ie.r, Ie.g, Ie.b, ft), _.copy(Ie), C = ft), p = k, N = false;
    }
    function it(k, pe) {
      k.side === Xn ? de(i.CULL_FACE) : X(i.CULL_FACE);
      let ce = k.side === en;
      pe && (ce = !ce), Ge(ce), k.blending === Rs && k.transparent === false ? ze(qn) : ze(k.blending, k.blendEquation, k.blendSrc, k.blendDst, k.blendEquationAlpha, k.blendSrcAlpha, k.blendDstAlpha, k.blendColor, k.blendAlpha, k.premultipliedAlpha), a.setFunc(k.depthFunc), a.setTest(k.depthTest), a.setMask(k.depthWrite), r.setMask(k.colorWrite);
      let xe = k.stencilWrite;
      o.setTest(xe), xe && (o.setMask(k.stencilWriteMask), o.setFunc(k.stencilFunc, k.stencilRef, k.stencilFuncMask), o.setOp(k.stencilFail, k.stencilZFail, k.stencilZPass)), Ut(k.polygonOffset, k.polygonOffsetFactor, k.polygonOffsetUnits), k.alphaToCoverage === true ? X(i.SAMPLE_ALPHA_TO_COVERAGE) : de(i.SAMPLE_ALPHA_TO_COVERAGE);
    }
    function Ge(k) {
      G !== k && (k ? i.frontFace(i.CW) : i.frontFace(i.CCW), G = k);
    }
    function st(k) {
      k !== Fh ? (X(i.CULL_FACE), k !== W && (k === Xl ? i.cullFace(i.BACK) : k === Oh ? i.cullFace(i.FRONT) : i.cullFace(i.FRONT_AND_BACK))) : de(i.CULL_FACE), W = k;
    }
    function St(k) {
      k !== Y && (H && i.lineWidth(k), Y = k);
    }
    function Ut(k, pe, ce) {
      k ? (X(i.POLYGON_OFFSET_FILL), (U !== pe || D !== ce) && (U = pe, D = ce, a.getReversed() && (pe = -pe), i.polygonOffset(pe, ce))) : de(i.POLYGON_OFFSET_FILL);
    }
    function dt(k) {
      k ? X(i.SCISSOR_TEST) : de(i.SCISSOR_TEST);
    }
    function _t(k) {
      k === void 0 && (k = i.TEXTURE0 + F - 1), ae !== k && (i.activeTexture(k), ae = k);
    }
    function V(k, pe, ce) {
      ce === void 0 && (ae === null ? ce = i.TEXTURE0 + F - 1 : ce = ae);
      let xe = le[ce];
      xe === void 0 && (xe = { type: void 0, texture: void 0 }, le[ce] = xe), (xe.type !== k || xe.texture !== pe) && (ae !== ce && (i.activeTexture(ce), ae = ce), i.bindTexture(k, pe || O[k]), xe.type = k, xe.texture = pe);
    }
    function Et() {
      let k = le[ae];
      k !== void 0 && k.type !== void 0 && (i.bindTexture(k.type, null), k.type = void 0, k.texture = void 0);
    }
    function je() {
      try {
        i.compressedTexImage2D(...arguments);
      } catch (k) {
        Oe("WebGLState:", k);
      }
    }
    function L() {
      try {
        i.compressedTexImage3D(...arguments);
      } catch (k) {
        Oe("WebGLState:", k);
      }
    }
    function x() {
      try {
        i.texSubImage2D(...arguments);
      } catch (k) {
        Oe("WebGLState:", k);
      }
    }
    function q() {
      try {
        i.texSubImage3D(...arguments);
      } catch (k) {
        Oe("WebGLState:", k);
      }
    }
    function Q() {
      try {
        i.compressedTexSubImage2D(...arguments);
      } catch (k) {
        Oe("WebGLState:", k);
      }
    }
    function oe() {
      try {
        i.compressedTexSubImage3D(...arguments);
      } catch (k) {
        Oe("WebGLState:", k);
      }
    }
    function fe() {
      try {
        i.texStorage2D(...arguments);
      } catch (k) {
        Oe("WebGLState:", k);
      }
    }
    function R() {
      try {
        i.texStorage3D(...arguments);
      } catch (k) {
        Oe("WebGLState:", k);
      }
    }
    function b() {
      try {
        i.texImage2D(...arguments);
      } catch (k) {
        Oe("WebGLState:", k);
      }
    }
    function A() {
      try {
        i.texImage3D(...arguments);
      } catch (k) {
        Oe("WebGLState:", k);
      }
    }
    function T(k) {
      return d[k] !== void 0 ? d[k] : i.getParameter(k);
    }
    function J(k, pe) {
      d[k] !== pe && (i.pixelStorei(k, pe), d[k] = pe);
    }
    function te(k) {
      re.equals(k) === false && (i.scissor(k.x, k.y, k.z, k.w), re.copy(k));
    }
    function he(k) {
      ee.equals(k) === false && (i.viewport(k.x, k.y, k.z, k.w), ee.copy(k));
    }
    function ve(k, pe) {
      let ce = l.get(pe);
      ce === void 0 && (ce = /* @__PURE__ */ new WeakMap(), l.set(pe, ce));
      let xe = ce.get(k);
      xe === void 0 && (xe = i.getUniformBlockIndex(pe, k.name), ce.set(k, xe));
    }
    function Ce(k, pe) {
      let xe = l.get(pe).get(k);
      c.get(pe) !== xe && (i.uniformBlockBinding(pe, xe, k.__bindingPointIndex), c.set(pe, xe));
    }
    function Ue() {
      i.disable(i.BLEND), i.disable(i.CULL_FACE), i.disable(i.DEPTH_TEST), i.disable(i.POLYGON_OFFSET_FILL), i.disable(i.SCISSOR_TEST), i.disable(i.STENCIL_TEST), i.disable(i.SAMPLE_ALPHA_TO_COVERAGE), i.blendEquation(i.FUNC_ADD), i.blendFunc(i.ONE, i.ZERO), i.blendFuncSeparate(i.ONE, i.ZERO, i.ONE, i.ZERO), i.blendColor(0, 0, 0, 0), i.colorMask(true, true, true, true), i.clearColor(0, 0, 0, 0), i.
      depthMask(true), i.depthFunc(i.LESS), a.setReversed(false), i.clearDepth(1), i.stencilMask(4294967295), i.stencilFunc(i.ALWAYS, 0, 4294967295), i.stencilOp(i.KEEP, i.KEEP, i.KEEP), i.clearStencil(0), i.cullFace(i.BACK), i.frontFace(i.CCW), i.polygonOffset(0, 0), i.activeTexture(i.TEXTURE0), i.bindFramebuffer(i.FRAMEBUFFER, null), i.bindFramebuffer(i.DRAW_FRAMEBUFFER, null), i.bindFramebuffer(
      i.READ_FRAMEBUFFER, null), i.useProgram(null), i.lineWidth(1), i.scissor(0, 0, i.canvas.width, i.canvas.height), i.viewport(0, 0, i.canvas.width, i.canvas.height), i.pixelStorei(i.PACK_ALIGNMENT, 4), i.pixelStorei(i.UNPACK_ALIGNMENT, 4), i.pixelStorei(i.UNPACK_FLIP_Y_WEBGL, false), i.pixelStorei(i.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false), i.pixelStorei(i.UNPACK_COLORSPACE_CONVERSION_WEBGL, i.BROWSER_DEFAULT_WEBGL),
      i.pixelStorei(i.PACK_ROW_LENGTH, 0), i.pixelStorei(i.PACK_SKIP_PIXELS, 0), i.pixelStorei(i.PACK_SKIP_ROWS, 0), i.pixelStorei(i.UNPACK_ROW_LENGTH, 0), i.pixelStorei(i.UNPACK_IMAGE_HEIGHT, 0), i.pixelStorei(i.UNPACK_SKIP_PIXELS, 0), i.pixelStorei(i.UNPACK_SKIP_ROWS, 0), i.pixelStorei(i.UNPACK_SKIP_IMAGES, 0), h = {}, d = {}, ae = null, le = {}, u = {}, f = /* @__PURE__ */ new WeakMap(), g = [],
      y = null, m = false, p = null, E = null, P = null, v = null, S = null, w = null, I = null, _ = new Ve(0, 0, 0), C = 0, N = false, G = null, W = null, Y = null, U = null, D = null, re.set(0, 0, i.canvas.width, i.canvas.height), ee.set(0, 0, i.canvas.width, i.canvas.height), r.reset(), a.reset(), o.reset();
    }
    return { buffers: { color: r, depth: a, stencil: o }, enable: X, disable: de, bindFramebuffer: we, drawBuffers: ge, useProgram: ke, setBlending: ze, setMaterial: it, setFlipSided: Ge, setCullFace: st, setLineWidth: St, setPolygonOffset: Ut, setScissorTest: dt, activeTexture: _t, bindTexture: V, unbindTexture: Et, compressedTexImage2D: je, compressedTexImage3D: L, texImage2D: b, texImage3D: A, pixelStorei: J,
    getParameter: T, updateUBOMapping: ve, uniformBlockBinding: Ce, texStorage2D: fe, texStorage3D: R, texSubImage2D: x, texSubImage3D: q, compressedTexSubImage2D: Q, compressedTexSubImage3D: oe, scissor: te, viewport: he, reset: Ue };
  }
  function ex(i, e, t, n, s, r, a) {
    let o = e.has("WEBGL_multisampled_render_to_texture") ? e.get("WEBGL_multisampled_render_to_texture") : null, c = typeof navigator > "u" ? false : /OculusBrowser/g.test(navigator.userAgent), l = new Ze(), h = /* @__PURE__ */ new WeakMap(), d = /* @__PURE__ */ new Set(), u, f = /* @__PURE__ */ new WeakMap(), g = false;
    try {
      g = typeof OffscreenCanvas < "u" && new OffscreenCanvas(1, 1).getContext("2d") !== null;
    } catch {
    }
    function y(L, x) {
      return g ? new OffscreenCanvas(L, x) : tr("canvas");
    }
    function m(L, x, q) {
      let Q = 1, oe = je(L);
      if ((oe.width > q || oe.height > q) && (Q = q / Math.max(oe.width, oe.height)), Q < 1) if (typeof HTMLImageElement < "u" && L instanceof HTMLImageElement || typeof HTMLCanvasElement < "u" && L instanceof HTMLCanvasElement || typeof ImageBitmap < "u" && L instanceof ImageBitmap || typeof VideoFrame < "u" && L instanceof VideoFrame) {
        let fe = Math.floor(Q * oe.width), R = Math.floor(Q * oe.height);
        u === void 0 && (u = y(fe, R));
        let b = x ? y(fe, R) : u;
        return b.width = fe, b.height = R, b.getContext("2d").drawImage(L, 0, 0, fe, R), Fe("WebGLRenderer: Texture has been resized from (" + oe.width + "x" + oe.height + ") to (" + fe + "x" + R + ")."), b;
      } else return "data" in L && Fe("WebGLRenderer: Image in DataTexture is too big (" + oe.width + "x" + oe.height + ")."), L;
      return L;
    }
    function p(L) {
      return L.generateMipmaps;
    }
    function E(L) {
      i.generateMipmap(L);
    }
    function P(L) {
      return L.isWebGLCubeRenderTarget ? i.TEXTURE_CUBE_MAP : L.isWebGL3DRenderTarget ? i.TEXTURE_3D : L.isWebGLArrayRenderTarget || L.isCompressedArrayTexture ? i.TEXTURE_2D_ARRAY : i.TEXTURE_2D;
    }
    function v(L, x, q, Q, oe, fe = false) {
      if (L !== null) {
        if (i[L] !== void 0) return i[L];
        Fe("WebGLRenderer: Attempt to use non-existing WebGL internal format '" + L + "'");
      }
      let R;
      Q && (R = e.get("EXT_texture_norm16"), R || Fe("WebGLRenderer: Unable to use normalized textures without EXT_texture_norm16 extension"));
      let b = x;
      if (x === i.RED && (q === i.FLOAT && (b = i.R32F), q === i.HALF_FLOAT && (b = i.R16F), q === i.UNSIGNED_BYTE && (b = i.R8), q === i.UNSIGNED_SHORT && R && (b = R.R16_EXT), q === i.SHORT && R && (b = R.R16_SNORM_EXT)), x === i.RED_INTEGER && (q === i.UNSIGNED_BYTE && (b = i.R8UI), q === i.UNSIGNED_SHORT && (b = i.R16UI), q === i.UNSIGNED_INT && (b = i.R32UI), q === i.BYTE && (b = i.R8I), q ===
      i.SHORT && (b = i.R16I), q === i.INT && (b = i.R32I)), x === i.RG && (q === i.FLOAT && (b = i.RG32F), q === i.HALF_FLOAT && (b = i.RG16F), q === i.UNSIGNED_BYTE && (b = i.RG8), q === i.UNSIGNED_SHORT && R && (b = R.RG16_EXT), q === i.SHORT && R && (b = R.RG16_SNORM_EXT)), x === i.RG_INTEGER && (q === i.UNSIGNED_BYTE && (b = i.RG8UI), q === i.UNSIGNED_SHORT && (b = i.RG16UI), q === i.UNSIGNED_INT &&
      (b = i.RG32UI), q === i.BYTE && (b = i.RG8I), q === i.SHORT && (b = i.RG16I), q === i.INT && (b = i.RG32I)), x === i.RGB_INTEGER && (q === i.UNSIGNED_BYTE && (b = i.RGB8UI), q === i.UNSIGNED_SHORT && (b = i.RGB16UI), q === i.UNSIGNED_INT && (b = i.RGB32UI), q === i.BYTE && (b = i.RGB8I), q === i.SHORT && (b = i.RGB16I), q === i.INT && (b = i.RGB32I)), x === i.RGBA_INTEGER && (q === i.UNSIGNED_BYTE &&
      (b = i.RGBA8UI), q === i.UNSIGNED_SHORT && (b = i.RGBA16UI), q === i.UNSIGNED_INT && (b = i.RGBA32UI), q === i.BYTE && (b = i.RGBA8I), q === i.SHORT && (b = i.RGBA16I), q === i.INT && (b = i.RGBA32I)), x === i.RGB && (q === i.UNSIGNED_SHORT && R && (b = R.RGB16_EXT), q === i.SHORT && R && (b = R.RGB16_SNORM_EXT), q === i.UNSIGNED_INT_5_9_9_9_REV && (b = i.RGB9_E5), q === i.UNSIGNED_INT_10F_11F_11F_REV &&
      (b = i.R11F_G11F_B10F)), x === i.RGBA) {
        let A = fe ? er : qe.getTransfer(oe);
        q === i.FLOAT && (b = i.RGBA32F), q === i.HALF_FLOAT && (b = i.RGBA16F), q === i.UNSIGNED_BYTE && (b = A === tt ? i.SRGB8_ALPHA8 : i.RGBA8), q === i.UNSIGNED_SHORT && R && (b = R.RGBA16_EXT), q === i.SHORT && R && (b = R.RGBA16_SNORM_EXT), q === i.UNSIGNED_SHORT_4_4_4_4 && (b = i.RGBA4), q === i.UNSIGNED_SHORT_5_5_5_1 && (b = i.RGB5_A1);
      }
      return (b === i.R16F || b === i.R32F || b === i.RG16F || b === i.RG32F || b === i.RGBA16F || b === i.RGBA32F) && e.get("EXT_color_buffer_float"), b;
    }
    function S(L, x) {
      let q;
      return L ? x === null || x === Dn || x === Is ? q = i.DEPTH24_STENCIL8 : x === Nn ? q = i.DEPTH32F_STENCIL8 : x === Ps && (q = i.DEPTH24_STENCIL8, Fe("DepthTexture: 16 bit depth attachment is not supported with stencil. Using 24-bit attachment.")) : x === null || x === Dn || x === Is ? q = i.DEPTH_COMPONENT24 : x === Nn ? q = i.DEPTH_COMPONENT32F : x === Ps && (q = i.DEPTH_COMPONENT16), q;
    }
    function w(L, x) {
      return p(L) === true || L.isFramebufferTexture && L.minFilter !== Bt && L.minFilter !== zt ? Math.log2(Math.max(x.width, x.height)) + 1 : L.mipmaps !== void 0 && L.mipmaps.length > 0 ? L.mipmaps.length : L.isCompressedTexture && Array.isArray(L.image) ? x.mipmaps.length : 1;
    }
    function I(L) {
      let x = L.target;
      x.removeEventListener("dispose", I), C(x), x.isVideoTexture && h.delete(x), x.isHTMLTexture && d.delete(x);
    }
    function _(L) {
      let x = L.target;
      x.removeEventListener("dispose", _), G(x);
    }
    function C(L) {
      let x = n.get(L);
      if (x.__webglInit === void 0) return;
      let q = L.source, Q = f.get(q);
      if (Q) {
        let oe = Q[x.__cacheKey];
        oe.usedTimes--, oe.usedTimes === 0 && N(L), Object.keys(Q).length === 0 && f.delete(q);
      }
      n.remove(L);
    }
    function N(L) {
      let x = n.get(L);
      i.deleteTexture(x.__webglTexture);
      let q = L.source, Q = f.get(q);
      delete Q[x.__cacheKey], a.memory.textures--;
    }
    function G(L) {
      let x = n.get(L);
      if (L.depthTexture && (L.depthTexture.dispose(), n.remove(L.depthTexture)), L.isWebGLCubeRenderTarget) for (let Q = 0; Q < 6; Q++) {
        if (Array.isArray(x.__webglFramebuffer[Q])) for (let oe = 0; oe < x.__webglFramebuffer[Q].length; oe++) i.deleteFramebuffer(x.__webglFramebuffer[Q][oe]);
        else i.deleteFramebuffer(x.__webglFramebuffer[Q]);
        x.__webglDepthbuffer && i.deleteRenderbuffer(x.__webglDepthbuffer[Q]);
      }
      else {
        if (Array.isArray(x.__webglFramebuffer)) for (let Q = 0; Q < x.__webglFramebuffer.length; Q++) i.deleteFramebuffer(x.__webglFramebuffer[Q]);
        else i.deleteFramebuffer(x.__webglFramebuffer);
        if (x.__webglDepthbuffer && i.deleteRenderbuffer(x.__webglDepthbuffer), x.__webglMultisampledFramebuffer && i.deleteFramebuffer(x.__webglMultisampledFramebuffer), x.__webglColorRenderbuffer) for (let Q = 0; Q < x.__webglColorRenderbuffer.length; Q++) x.__webglColorRenderbuffer[Q] && i.deleteRenderbuffer(x.__webglColorRenderbuffer[Q]);
        x.__webglDepthRenderbuffer && i.deleteRenderbuffer(x.__webglDepthRenderbuffer);
      }
      let q = L.textures;
      for (let Q = 0, oe = q.length; Q < oe; Q++) {
        let fe = n.get(q[Q]);
        fe.__webglTexture && (i.deleteTexture(fe.__webglTexture), a.memory.textures--), n.remove(q[Q]);
      }
      n.remove(L);
    }
    let W = 0;
    function Y() {
      W = 0;
    }
    function U() {
      return W;
    }
    function D(L) {
      W = L;
    }
    function F() {
      let L = W;
      return L >= s.maxTextures && Fe("WebGLTextures: Trying to use " + (L + 1) + " texture units while this GPU supports only " + s.maxTextures), W += 1, L;
    }
    function H(L) {
      let x = [];
      return x.push(L.wrapS), x.push(L.wrapT), x.push(L.wrapR || 0), x.push(L.magFilter), x.push(L.minFilter), x.push(L.anisotropy), x.push(L.internalFormat), x.push(L.format), x.push(L.type), x.push(L.generateMipmaps), x.push(L.premultiplyAlpha), x.push(L.flipY), x.push(L.unpackAlignment), x.push(L.colorSpace), x.join();
    }
    function ie(L, x) {
      let q = n.get(L);
      if (L.isVideoTexture && V(L), L.isRenderTargetTexture === false && L.isExternalTexture !== true && L.version > 0 && q.__version !== L.version) {
        let Q = L.image;
        if (Q === null) Fe("WebGLRenderer: Texture marked for update but no image data found.");
        else if (Q.complete === false) Fe("WebGLRenderer: Texture marked for update but image is incomplete");
        else {
          de(q, L, x);
          return;
        }
      } else L.isExternalTexture && (q.__webglTexture = L.sourceTexture ? L.sourceTexture : null);
      t.bindTexture(i.TEXTURE_2D, q.__webglTexture, i.TEXTURE0 + x);
    }
    function Z(L, x) {
      let q = n.get(L);
      if (L.isRenderTargetTexture === false && L.version > 0 && q.__version !== L.version) {
        de(q, L, x);
        return;
      } else L.isExternalTexture && (q.__webglTexture = L.sourceTexture ? L.sourceTexture : null);
      t.bindTexture(i.TEXTURE_2D_ARRAY, q.__webglTexture, i.TEXTURE0 + x);
    }
    function ae(L, x) {
      let q = n.get(L);
      if (L.isRenderTargetTexture === false && L.version > 0 && q.__version !== L.version) {
        de(q, L, x);
        return;
      }
      t.bindTexture(i.TEXTURE_3D, q.__webglTexture, i.TEXTURE0 + x);
    }
    function le(L, x) {
      let q = n.get(L);
      if (L.isCubeDepthTexture !== true && L.version > 0 && q.__version !== L.version) {
        we(q, L, x);
        return;
      }
      t.bindTexture(i.TEXTURE_CUBE_MAP, q.__webglTexture, i.TEXTURE0 + x);
    }
    let me = { [_s]: i.REPEAT, [Gn]: i.CLAMP_TO_EDGE, [Ca]: i.MIRRORED_REPEAT }, _e = { [Bt]: i.NEAREST, [ru]: i.NEAREST_MIPMAP_NEAREST, [_r]: i.NEAREST_MIPMAP_LINEAR, [zt]: i.LINEAR, [eo]: i.LINEAR_MIPMAP_NEAREST, [Ei]: i.LINEAR_MIPMAP_LINEAR }, re = { [cu]: i.NEVER, [pu]: i.ALWAYS, [hu]: i.LESS, [Bo]: i.LEQUAL, [uu]: i.EQUAL, [ko]: i.GEQUAL, [du]: i.GREATER, [fu]: i.NOTEQUAL };
    function ee(L, x) {
      if (x.type === Nn && e.has("OES_texture_float_linear") === false && (x.magFilter === zt || x.magFilter === eo || x.magFilter === _r || x.magFilter === Ei || x.minFilter === zt || x.minFilter === eo || x.minFilter === _r || x.minFilter === Ei) && Fe("WebGLRenderer: Unable to use linear filtering with floating point textures. OES_texture_float_linear not supported on this device."), i.texParameteri(
      L, i.TEXTURE_WRAP_S, me[x.wrapS]), i.texParameteri(L, i.TEXTURE_WRAP_T, me[x.wrapT]), (L === i.TEXTURE_3D || L === i.TEXTURE_2D_ARRAY) && i.texParameteri(L, i.TEXTURE_WRAP_R, me[x.wrapR]), i.texParameteri(L, i.TEXTURE_MAG_FILTER, _e[x.magFilter]), i.texParameteri(L, i.TEXTURE_MIN_FILTER, _e[x.minFilter]), x.compareFunction && (i.texParameteri(L, i.TEXTURE_COMPARE_MODE, i.COMPARE_REF_TO_TEXTURE),
      i.texParameteri(L, i.TEXTURE_COMPARE_FUNC, re[x.compareFunction])), e.has("EXT_texture_filter_anisotropic") === true) {
        if (x.magFilter === Bt || x.minFilter !== _r && x.minFilter !== Ei || x.type === Nn && e.has("OES_texture_float_linear") === false) return;
        if (x.anisotropy > 1 || n.get(x).__currentAnisotropy) {
          let q = e.get("EXT_texture_filter_anisotropic");
          i.texParameterf(L, q.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(x.anisotropy, s.getMaxAnisotropy())), n.get(x).__currentAnisotropy = x.anisotropy;
        }
      }
    }
    function ne(L, x) {
      let q = false;
      L.__webglInit === void 0 && (L.__webglInit = true, x.addEventListener("dispose", I));
      let Q = x.source, oe = f.get(Q);
      oe === void 0 && (oe = {}, f.set(Q, oe));
      let fe = H(x);
      if (fe !== L.__cacheKey) {
        oe[fe] === void 0 && (oe[fe] = { texture: i.createTexture(), usedTimes: 0 }, a.memory.textures++, q = true), oe[fe].usedTimes++;
        let R = oe[L.__cacheKey];
        R !== void 0 && (oe[L.__cacheKey].usedTimes--, R.usedTimes === 0 && N(x)), L.__cacheKey = fe, L.__webglTexture = oe[fe].texture;
      }
      return q;
    }
    function O(L, x, q) {
      return Math.floor(Math.floor(L / q) / x);
    }
    function X(L, x, q, Q) {
      let fe = L.updateRanges;
      if (fe.length === 0) t.texSubImage2D(i.TEXTURE_2D, 0, 0, 0, x.width, x.height, q, Q, x.data);
      else {
        fe.sort((J, te) => J.start - te.start);
        let R = 0;
        for (let J = 1; J < fe.length; J++) {
          let te = fe[R], he = fe[J], ve = te.start + te.count, Ce = O(he.start, x.width, 4), Ue = O(te.start, x.width, 4);
          he.start <= ve + 1 && Ce === Ue && O(he.start + he.count - 1, x.width, 4) === Ce ? te.count = Math.max(te.count, he.start + he.count - te.start) : (++R, fe[R] = he);
        }
        fe.length = R + 1;
        let b = t.getParameter(i.UNPACK_ROW_LENGTH), A = t.getParameter(i.UNPACK_SKIP_PIXELS), T = t.getParameter(i.UNPACK_SKIP_ROWS);
        t.pixelStorei(i.UNPACK_ROW_LENGTH, x.width);
        for (let J = 0, te = fe.length; J < te; J++) {
          let he = fe[J], ve = Math.floor(he.start / 4), Ce = Math.ceil(he.count / 4), Ue = ve % x.width, k = Math.floor(ve / x.width), pe = Ce, ce = 1;
          t.pixelStorei(i.UNPACK_SKIP_PIXELS, Ue), t.pixelStorei(i.UNPACK_SKIP_ROWS, k), t.texSubImage2D(i.TEXTURE_2D, 0, Ue, k, pe, ce, q, Q, x.data);
        }
        L.clearUpdateRanges(), t.pixelStorei(i.UNPACK_ROW_LENGTH, b), t.pixelStorei(i.UNPACK_SKIP_PIXELS, A), t.pixelStorei(i.UNPACK_SKIP_ROWS, T);
      }
    }
    function de(L, x, q) {
      let Q = i.TEXTURE_2D;
      (x.isDataArrayTexture || x.isCompressedArrayTexture) && (Q = i.TEXTURE_2D_ARRAY), x.isData3DTexture && (Q = i.TEXTURE_3D);
      let oe = ne(L, x), fe = x.source;
      t.bindTexture(Q, L.__webglTexture, i.TEXTURE0 + q);
      let R = n.get(fe);
      if (fe.version !== R.__version || oe === true) {
        if (t.activeTexture(i.TEXTURE0 + q), (typeof ImageBitmap < "u" && x.image instanceof ImageBitmap) === false) {
          let ce = qe.getPrimaries(qe.workingColorSpace), xe = x.colorSpace === ai ? null : qe.getPrimaries(x.colorSpace), Se = x.colorSpace === ai || ce === xe ? i.NONE : i.BROWSER_DEFAULT_WEBGL;
          t.pixelStorei(i.UNPACK_FLIP_Y_WEBGL, x.flipY), t.pixelStorei(i.UNPACK_PREMULTIPLY_ALPHA_WEBGL, x.premultiplyAlpha), t.pixelStorei(i.UNPACK_COLORSPACE_CONVERSION_WEBGL, Se);
        }
        t.pixelStorei(i.UNPACK_ALIGNMENT, x.unpackAlignment);
        let A = m(x.image, false, s.maxTextureSize);
        A = Et(x, A);
        let T = r.convert(x.format, x.colorSpace), J = r.convert(x.type), te = v(x.internalFormat, T, J, x.normalized, x.colorSpace, x.isVideoTexture);
        ee(Q, x);
        let he, ve = x.mipmaps, Ce = x.isVideoTexture !== true, Ue = R.__version === void 0 || oe === true, k = fe.dataReady, pe = w(x, A);
        if (x.isDepthTexture) te = S(x.format === Ai, x.type), Ue && (Ce ? t.texStorage2D(i.TEXTURE_2D, 1, te, A.width, A.height) : t.texImage2D(i.TEXTURE_2D, 0, te, A.width, A.height, 0, T, J, null));
        else if (x.isDataTexture) if (ve.length > 0) {
          Ce && Ue && t.texStorage2D(i.TEXTURE_2D, pe, te, ve[0].width, ve[0].height);
          for (let ce = 0, xe = ve.length; ce < xe; ce++) he = ve[ce], Ce ? k && t.texSubImage2D(i.TEXTURE_2D, ce, 0, 0, he.width, he.height, T, J, he.data) : t.texImage2D(i.TEXTURE_2D, ce, te, he.width, he.height, 0, T, J, he.data);
          x.generateMipmaps = false;
        } else Ce ? (Ue && t.texStorage2D(i.TEXTURE_2D, pe, te, A.width, A.height), k && X(x, A, T, J)) : t.texImage2D(i.TEXTURE_2D, 0, te, A.width, A.height, 0, T, J, A.data);
        else if (x.isCompressedTexture) if (x.isCompressedArrayTexture) {
          Ce && Ue && t.texStorage3D(i.TEXTURE_2D_ARRAY, pe, te, ve[0].width, ve[0].height, A.depth);
          for (let ce = 0, xe = ve.length; ce < xe; ce++) if (he = ve[ce], x.format !== xn) if (T !== null) if (Ce) {
            if (k) if (x.layerUpdates.size > 0) {
              let Se = _c(he.width, he.height, x.format, x.type);
              for (let ue of x.layerUpdates) {
                let De = he.data.subarray(ue * Se / he.data.BYTES_PER_ELEMENT, (ue + 1) * Se / he.data.BYTES_PER_ELEMENT);
                t.compressedTexSubImage3D(i.TEXTURE_2D_ARRAY, ce, 0, 0, ue, he.width, he.height, 1, T, De);
              }
            } else t.compressedTexSubImage3D(i.TEXTURE_2D_ARRAY, ce, 0, 0, 0, he.width, he.height, A.depth, T, he.data);
          } else t.compressedTexImage3D(i.TEXTURE_2D_ARRAY, ce, te, he.width, he.height, A.depth, 0, he.data, 0, 0);
          else Fe("WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()");
          else Ce ? k && t.texSubImage3D(i.TEXTURE_2D_ARRAY, ce, 0, 0, 0, he.width, he.height, A.depth, T, J, he.data) : t.texImage3D(i.TEXTURE_2D_ARRAY, ce, te, he.width, he.height, A.depth, 0, T, J, he.data);
          x.layerUpdates.size > 0 && x.clearLayerUpdates();
        } else {
          Ce && Ue && t.texStorage2D(i.TEXTURE_2D, pe, te, ve[0].width, ve[0].height);
          for (let ce = 0, xe = ve.length; ce < xe; ce++) he = ve[ce], x.format !== xn ? T !== null ? Ce ? k && t.compressedTexSubImage2D(i.TEXTURE_2D, ce, 0, 0, he.width, he.height, T, he.data) : t.compressedTexImage2D(i.TEXTURE_2D, ce, te, he.width, he.height, 0, he.data) : Fe("WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()") : Ce ? k && t.texSubImage2D(
          i.TEXTURE_2D, ce, 0, 0, he.width, he.height, T, J, he.data) : t.texImage2D(i.TEXTURE_2D, ce, te, he.width, he.height, 0, T, J, he.data);
        }
        else if (x.isDataArrayTexture) if (Ce) {
          if (Ue && t.texStorage3D(i.TEXTURE_2D_ARRAY, pe, te, A.width, A.height, A.depth), k) if (x.layerUpdates.size > 0) {
            let ce = _c(A.width, A.height, x.format, x.type);
            for (let xe of x.layerUpdates) {
              let Se = A.data.subarray(xe * ce / A.data.BYTES_PER_ELEMENT, (xe + 1) * ce / A.data.BYTES_PER_ELEMENT);
              t.texSubImage3D(i.TEXTURE_2D_ARRAY, 0, 0, 0, xe, A.width, A.height, 1, T, J, Se);
            }
            x.clearLayerUpdates();
          } else t.texSubImage3D(i.TEXTURE_2D_ARRAY, 0, 0, 0, 0, A.width, A.height, A.depth, T, J, A.data);
        } else t.texImage3D(i.TEXTURE_2D_ARRAY, 0, te, A.width, A.height, A.depth, 0, T, J, A.data);
        else if (x.isData3DTexture) Ce ? (Ue && t.texStorage3D(i.TEXTURE_3D, pe, te, A.width, A.height, A.depth), k && t.texSubImage3D(i.TEXTURE_3D, 0, 0, 0, 0, A.width, A.height, A.depth, T, J, A.data)) : t.texImage3D(i.TEXTURE_3D, 0, te, A.width, A.height, A.depth, 0, T, J, A.data);
        else if (x.isFramebufferTexture) {
          if (Ue) if (Ce) t.texStorage2D(i.TEXTURE_2D, pe, te, A.width, A.height);
          else {
            let ce = A.width, xe = A.height;
            for (let Se = 0; Se < pe; Se++) t.texImage2D(i.TEXTURE_2D, Se, te, ce, xe, 0, T, J, null), ce >>= 1, xe >>= 1;
          }
        } else if (x.isHTMLTexture) {
          if ("texElementImage2D" in i) {
            let ce = i.canvas;
            if (ce.hasAttribute("layoutsubtree") || ce.setAttribute("layoutsubtree", "true"), A.parentNode !== ce) {
              ce.appendChild(A), d.add(x), ce.onpaint = (xe) => {
                let Se = xe.changedElements;
                for (let ue of d) Se.includes(ue.image) && (ue.needsUpdate = true);
              }, ce.requestPaint();
              return;
            }
            if (i.texElementImage2D.length === 3) i.texElementImage2D(i.TEXTURE_2D, i.RGBA8, A);
            else {
              let Se = i.RGBA, ue = i.RGBA, De = i.UNSIGNED_BYTE;
              i.texElementImage2D(i.TEXTURE_2D, 0, Se, ue, De, A);
            }
            i.texParameteri(i.TEXTURE_2D, i.TEXTURE_MIN_FILTER, i.LINEAR), i.texParameteri(i.TEXTURE_2D, i.TEXTURE_WRAP_S, i.CLAMP_TO_EDGE), i.texParameteri(i.TEXTURE_2D, i.TEXTURE_WRAP_T, i.CLAMP_TO_EDGE);
          }
        } else if (ve.length > 0) {
          if (Ce && Ue) {
            let ce = je(ve[0]);
            t.texStorage2D(i.TEXTURE_2D, pe, te, ce.width, ce.height);
          }
          for (let ce = 0, xe = ve.length; ce < xe; ce++) he = ve[ce], Ce ? k && t.texSubImage2D(i.TEXTURE_2D, ce, 0, 0, T, J, he) : t.texImage2D(i.TEXTURE_2D, ce, te, T, J, he);
          x.generateMipmaps = false;
        } else if (Ce) {
          if (Ue) {
            let ce = je(A);
            t.texStorage2D(i.TEXTURE_2D, pe, te, ce.width, ce.height);
          }
          k && t.texSubImage2D(i.TEXTURE_2D, 0, 0, 0, T, J, A);
        } else t.texImage2D(i.TEXTURE_2D, 0, te, T, J, A);
        p(x) && E(Q), R.__version = fe.version, x.onUpdate && x.onUpdate(x);
      }
      L.__version = x.version;
    }
    function we(L, x, q) {
      if (x.image.length !== 6) return;
      let Q = ne(L, x), oe = x.source;
      t.bindTexture(i.TEXTURE_CUBE_MAP, L.__webglTexture, i.TEXTURE0 + q);
      let fe = n.get(oe);
      if (oe.version !== fe.__version || Q === true) {
        t.activeTexture(i.TEXTURE0 + q);
        let R = qe.getPrimaries(qe.workingColorSpace), b = x.colorSpace === ai ? null : qe.getPrimaries(x.colorSpace), A = x.colorSpace === ai || R === b ? i.NONE : i.BROWSER_DEFAULT_WEBGL;
        t.pixelStorei(i.UNPACK_FLIP_Y_WEBGL, x.flipY), t.pixelStorei(i.UNPACK_PREMULTIPLY_ALPHA_WEBGL, x.premultiplyAlpha), t.pixelStorei(i.UNPACK_ALIGNMENT, x.unpackAlignment), t.pixelStorei(i.UNPACK_COLORSPACE_CONVERSION_WEBGL, A);
        let T = x.isCompressedTexture || x.image[0].isCompressedTexture, J = x.image[0] && x.image[0].isDataTexture, te = [];
        for (let ue = 0; ue < 6; ue++) !T && !J ? te[ue] = m(x.image[ue], true, s.maxCubemapSize) : te[ue] = J ? x.image[ue].image : x.image[ue], te[ue] = Et(x, te[ue]);
        let he = te[0], ve = r.convert(x.format, x.colorSpace), Ce = r.convert(x.type), Ue = v(x.internalFormat, ve, Ce, x.normalized, x.colorSpace), k = x.isVideoTexture !== true, pe = fe.__version === void 0 || Q === true, ce = oe.dataReady, xe = w(x, he);
        ee(i.TEXTURE_CUBE_MAP, x);
        let Se;
        if (T) {
          k && pe && t.texStorage2D(i.TEXTURE_CUBE_MAP, xe, Ue, he.width, he.height);
          for (let ue = 0; ue < 6; ue++) {
            Se = te[ue].mipmaps;
            for (let De = 0; De < Se.length; De++) {
              let Ie = Se[De];
              x.format !== xn ? ve !== null ? k ? ce && t.compressedTexSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X + ue, De, 0, 0, Ie.width, Ie.height, ve, Ie.data) : t.compressedTexImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X + ue, De, Ue, Ie.width, Ie.height, 0, Ie.data) : Fe("WebGLRenderer: Attempt to load unsupported compressed texture format in .setTextureCube()") : k ? ce && t.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X +
              ue, De, 0, 0, Ie.width, Ie.height, ve, Ce, Ie.data) : t.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X + ue, De, Ue, Ie.width, Ie.height, 0, ve, Ce, Ie.data);
            }
          }
        } else {
          if (Se = x.mipmaps, k && pe) {
            Se.length > 0 && xe++;
            let ue = je(te[0]);
            t.texStorage2D(i.TEXTURE_CUBE_MAP, xe, Ue, ue.width, ue.height);
          }
          for (let ue = 0; ue < 6; ue++) if (J) {
            k ? ce && t.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X + ue, 0, 0, 0, te[ue].width, te[ue].height, ve, Ce, te[ue].data) : t.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X + ue, 0, Ue, te[ue].width, te[ue].height, 0, ve, Ce, te[ue].data);
            for (let De = 0; De < Se.length; De++) {
              let ft = Se[De].image[ue].image;
              k ? ce && t.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X + ue, De + 1, 0, 0, ft.width, ft.height, ve, Ce, ft.data) : t.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X + ue, De + 1, Ue, ft.width, ft.height, 0, ve, Ce, ft.data);
            }
          } else {
            k ? ce && t.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X + ue, 0, 0, 0, ve, Ce, te[ue]) : t.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X + ue, 0, Ue, ve, Ce, te[ue]);
            for (let De = 0; De < Se.length; De++) {
              let Ie = Se[De];
              k ? ce && t.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X + ue, De + 1, 0, 0, ve, Ce, Ie.image[ue]) : t.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X + ue, De + 1, Ue, ve, Ce, Ie.image[ue]);
            }
          }
        }
        p(x) && E(i.TEXTURE_CUBE_MAP), fe.__version = oe.version, x.onUpdate && x.onUpdate(x);
      }
      L.__version = x.version;
    }
    function ge(L, x, q, Q, oe, fe) {
      let R = r.convert(q.format, q.colorSpace), b = r.convert(q.type), A = v(q.internalFormat, R, b, q.normalized, q.colorSpace), T = n.get(x), J = n.get(q);
      if (J.__renderTarget = x, !T.__hasExternalTextures) {
        let te = Math.max(1, x.width >> fe), he = Math.max(1, x.height >> fe);
        oe === i.TEXTURE_3D || oe === i.TEXTURE_2D_ARRAY ? t.texImage3D(oe, fe, A, te, he, x.depth, 0, R, b, null) : t.texImage2D(oe, fe, A, te, he, 0, R, b, null);
      }
      t.bindFramebuffer(i.FRAMEBUFFER, L), _t(x) ? o.framebufferTexture2DMultisampleEXT(i.FRAMEBUFFER, Q, oe, J.__webglTexture, 0, dt(x)) : (oe === i.TEXTURE_2D || oe >= i.TEXTURE_CUBE_MAP_POSITIVE_X && oe <= i.TEXTURE_CUBE_MAP_NEGATIVE_Z) && i.framebufferTexture2D(i.FRAMEBUFFER, Q, oe, J.__webglTexture, fe), t.bindFramebuffer(i.FRAMEBUFFER, null);
    }
    function ke(L, x, q) {
      if (i.bindRenderbuffer(i.RENDERBUFFER, L), x.depthBuffer) {
        let Q = x.depthTexture, oe = Q && Q.isDepthTexture ? Q.type : null, fe = S(x.stencilBuffer, oe), R = x.stencilBuffer ? i.DEPTH_STENCIL_ATTACHMENT : i.DEPTH_ATTACHMENT;
        _t(x) ? o.renderbufferStorageMultisampleEXT(i.RENDERBUFFER, dt(x), fe, x.width, x.height) : q ? i.renderbufferStorageMultisample(i.RENDERBUFFER, dt(x), fe, x.width, x.height) : i.renderbufferStorage(i.RENDERBUFFER, fe, x.width, x.height), i.framebufferRenderbuffer(i.FRAMEBUFFER, R, i.RENDERBUFFER, L);
      } else {
        let Q = x.textures;
        for (let oe = 0; oe < Q.length; oe++) {
          let fe = Q[oe], R = r.convert(fe.format, fe.colorSpace), b = r.convert(fe.type), A = v(fe.internalFormat, R, b, fe.normalized, fe.colorSpace);
          _t(x) ? o.renderbufferStorageMultisampleEXT(i.RENDERBUFFER, dt(x), A, x.width, x.height) : q ? i.renderbufferStorageMultisample(i.RENDERBUFFER, dt(x), A, x.width, x.height) : i.renderbufferStorage(i.RENDERBUFFER, A, x.width, x.height);
        }
      }
      i.bindRenderbuffer(i.RENDERBUFFER, null);
    }
    function ut(L, x, q) {
      let Q = x.isWebGLCubeRenderTarget === true;
      if (t.bindFramebuffer(i.FRAMEBUFFER, L), !(x.depthTexture && x.depthTexture.isDepthTexture)) throw new Error("THREE.WebGLTextures: renderTarget.depthTexture must be an instance of THREE.DepthTexture.");
      let oe = n.get(x.depthTexture);
      if (oe.__renderTarget = x, (!oe.__webglTexture || x.depthTexture.image.width !== x.width || x.depthTexture.image.height !== x.height) && (x.depthTexture.image.width = x.width, x.depthTexture.image.height = x.height, x.depthTexture.needsUpdate = true), Q) {
        if (oe.__webglInit === void 0 && (oe.__webglInit = true, x.depthTexture.addEventListener("dispose", I)), oe.__webglTexture === void 0) {
          oe.__webglTexture = i.createTexture(), t.bindTexture(i.TEXTURE_CUBE_MAP, oe.__webglTexture), ee(i.TEXTURE_CUBE_MAP, x.depthTexture);
          let T = r.convert(x.depthTexture.format), J = r.convert(x.depthTexture.type), te;
          x.depthTexture.format === Hn ? te = i.DEPTH_COMPONENT24 : x.depthTexture.format === Ai && (te = i.DEPTH24_STENCIL8);
          for (let he = 0; he < 6; he++) i.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X + he, 0, te, x.width, x.height, 0, T, J, null);
        }
      } else ie(x.depthTexture, 0);
      let fe = oe.__webglTexture, R = dt(x), b = Q ? i.TEXTURE_CUBE_MAP_POSITIVE_X + q : i.TEXTURE_2D, A = x.depthTexture.format === Ai ? i.DEPTH_STENCIL_ATTACHMENT : i.DEPTH_ATTACHMENT;
      if (x.depthTexture.format === Hn) _t(x) ? o.framebufferTexture2DMultisampleEXT(i.FRAMEBUFFER, A, b, fe, 0, R) : i.framebufferTexture2D(i.FRAMEBUFFER, A, b, fe, 0);
      else if (x.depthTexture.format === Ai) _t(x) ? o.framebufferTexture2DMultisampleEXT(i.FRAMEBUFFER, A, b, fe, 0, R) : i.framebufferTexture2D(i.FRAMEBUFFER, A, b, fe, 0);
      else throw new Error("THREE.WebGLTextures: Unknown depthTexture format.");
    }
    function Ne(L) {
      let x = n.get(L), q = L.isWebGLCubeRenderTarget === true;
      if (x.__boundDepthTexture !== L.depthTexture) {
        let Q = L.depthTexture;
        if (x.__depthDisposeCallback && x.__depthDisposeCallback(), Q) {
          let oe = () => {
            delete x.__boundDepthTexture, delete x.__depthDisposeCallback, Q.removeEventListener("dispose", oe);
          };
          Q.addEventListener("dispose", oe), x.__depthDisposeCallback = oe;
        }
        x.__boundDepthTexture = Q;
      }
      if (L.depthTexture && !x.__autoAllocateDepthBuffer) if (q) for (let Q = 0; Q < 6; Q++) ut(x.__webglFramebuffer[Q], L, Q);
      else {
        let Q = L.texture.mipmaps;
        Q && Q.length > 0 ? ut(x.__webglFramebuffer[0], L, 0) : ut(x.__webglFramebuffer, L, 0);
      }
      else if (q) {
        x.__webglDepthbuffer = [];
        for (let Q = 0; Q < 6; Q++) if (t.bindFramebuffer(i.FRAMEBUFFER, x.__webglFramebuffer[Q]), x.__webglDepthbuffer[Q] === void 0) x.__webglDepthbuffer[Q] = i.createRenderbuffer(), ke(x.__webglDepthbuffer[Q], L, false);
        else {
          let oe = L.stencilBuffer ? i.DEPTH_STENCIL_ATTACHMENT : i.DEPTH_ATTACHMENT, fe = x.__webglDepthbuffer[Q];
          i.bindRenderbuffer(i.RENDERBUFFER, fe), i.framebufferRenderbuffer(i.FRAMEBUFFER, oe, i.RENDERBUFFER, fe);
        }
      } else {
        let Q = L.texture.mipmaps;
        if (Q && Q.length > 0 ? t.bindFramebuffer(i.FRAMEBUFFER, x.__webglFramebuffer[0]) : t.bindFramebuffer(i.FRAMEBUFFER, x.__webglFramebuffer), x.__webglDepthbuffer === void 0) x.__webglDepthbuffer = i.createRenderbuffer(), ke(x.__webglDepthbuffer, L, false);
        else {
          let oe = L.stencilBuffer ? i.DEPTH_STENCIL_ATTACHMENT : i.DEPTH_ATTACHMENT, fe = x.__webglDepthbuffer;
          i.bindRenderbuffer(i.RENDERBUFFER, fe), i.framebufferRenderbuffer(i.FRAMEBUFFER, oe, i.RENDERBUFFER, fe);
        }
      }
      t.bindFramebuffer(i.FRAMEBUFFER, null);
    }
    function ze(L, x, q) {
      let Q = n.get(L);
      x !== void 0 && ge(Q.__webglFramebuffer, L, L.texture, i.COLOR_ATTACHMENT0, i.TEXTURE_2D, 0), q !== void 0 && Ne(L);
    }
    function it(L) {
      let x = L.texture, q = n.get(L), Q = n.get(x);
      L.addEventListener("dispose", _);
      let oe = L.textures, fe = L.isWebGLCubeRenderTarget === true, R = oe.length > 1;
      if (R || (Q.__webglTexture === void 0 && (Q.__webglTexture = i.createTexture()), Q.__version = x.version, a.memory.textures++), fe) {
        q.__webglFramebuffer = [];
        for (let b = 0; b < 6; b++) if (x.mipmaps && x.mipmaps.length > 0) {
          q.__webglFramebuffer[b] = [];
          for (let A = 0; A < x.mipmaps.length; A++) q.__webglFramebuffer[b][A] = i.createFramebuffer();
        } else q.__webglFramebuffer[b] = i.createFramebuffer();
      } else {
        if (x.mipmaps && x.mipmaps.length > 0) {
          q.__webglFramebuffer = [];
          for (let b = 0; b < x.mipmaps.length; b++) q.__webglFramebuffer[b] = i.createFramebuffer();
        } else q.__webglFramebuffer = i.createFramebuffer();
        if (R) for (let b = 0, A = oe.length; b < A; b++) {
          let T = n.get(oe[b]);
          T.__webglTexture === void 0 && (T.__webglTexture = i.createTexture(), a.memory.textures++);
        }
        if (L.samples > 0 && _t(L) === false) {
          q.__webglMultisampledFramebuffer = i.createFramebuffer(), q.__webglColorRenderbuffer = [], t.bindFramebuffer(i.FRAMEBUFFER, q.__webglMultisampledFramebuffer);
          for (let b = 0; b < oe.length; b++) {
            let A = oe[b];
            q.__webglColorRenderbuffer[b] = i.createRenderbuffer(), i.bindRenderbuffer(i.RENDERBUFFER, q.__webglColorRenderbuffer[b]);
            let T = r.convert(A.format, A.colorSpace), J = r.convert(A.type), te = v(A.internalFormat, T, J, A.normalized, A.colorSpace, L.isXRRenderTarget === true), he = dt(L);
            i.renderbufferStorageMultisample(i.RENDERBUFFER, he, te, L.width, L.height), i.framebufferRenderbuffer(i.FRAMEBUFFER, i.COLOR_ATTACHMENT0 + b, i.RENDERBUFFER, q.__webglColorRenderbuffer[b]);
          }
          i.bindRenderbuffer(i.RENDERBUFFER, null), L.depthBuffer && (q.__webglDepthRenderbuffer = i.createRenderbuffer(), ke(q.__webglDepthRenderbuffer, L, true)), t.bindFramebuffer(i.FRAMEBUFFER, null);
        }
      }
      if (fe) {
        t.bindTexture(i.TEXTURE_CUBE_MAP, Q.__webglTexture), ee(i.TEXTURE_CUBE_MAP, x);
        for (let b = 0; b < 6; b++) if (x.mipmaps && x.mipmaps.length > 0) for (let A = 0; A < x.mipmaps.length; A++) ge(q.__webglFramebuffer[b][A], L, x, i.COLOR_ATTACHMENT0, i.TEXTURE_CUBE_MAP_POSITIVE_X + b, A);
        else ge(q.__webglFramebuffer[b], L, x, i.COLOR_ATTACHMENT0, i.TEXTURE_CUBE_MAP_POSITIVE_X + b, 0);
        p(x) && E(i.TEXTURE_CUBE_MAP), t.unbindTexture();
      } else if (R) {
        for (let b = 0, A = oe.length; b < A; b++) {
          let T = oe[b], J = n.get(T), te = i.TEXTURE_2D;
          (L.isWebGL3DRenderTarget || L.isWebGLArrayRenderTarget) && (te = L.isWebGL3DRenderTarget ? i.TEXTURE_3D : i.TEXTURE_2D_ARRAY), t.bindTexture(te, J.__webglTexture), ee(te, T), ge(q.__webglFramebuffer, L, T, i.COLOR_ATTACHMENT0 + b, te, 0), p(T) && E(te);
        }
        t.unbindTexture();
      } else {
        let b = i.TEXTURE_2D;
        if ((L.isWebGL3DRenderTarget || L.isWebGLArrayRenderTarget) && (b = L.isWebGL3DRenderTarget ? i.TEXTURE_3D : i.TEXTURE_2D_ARRAY), t.bindTexture(b, Q.__webglTexture), ee(b, x), x.mipmaps && x.mipmaps.length > 0) for (let A = 0; A < x.mipmaps.length; A++) ge(q.__webglFramebuffer[A], L, x, i.COLOR_ATTACHMENT0, b, A);
        else ge(q.__webglFramebuffer, L, x, i.COLOR_ATTACHMENT0, b, 0);
        p(x) && E(b), t.unbindTexture();
      }
      L.depthBuffer && Ne(L);
    }
    function Ge(L) {
      let x = L.textures;
      for (let q = 0, Q = x.length; q < Q; q++) {
        let oe = x[q];
        if (p(oe)) {
          let fe = P(L), R = n.get(oe).__webglTexture;
          t.bindTexture(fe, R), E(fe), t.unbindTexture();
        }
      }
    }
    let st = [], St = [];
    function Ut(L) {
      if (L.samples > 0) {
        if (_t(L) === false) {
          let x = L.textures, q = L.width, Q = L.height, oe = i.COLOR_BUFFER_BIT, fe = L.stencilBuffer ? i.DEPTH_STENCIL_ATTACHMENT : i.DEPTH_ATTACHMENT, R = n.get(L), b = x.length > 1;
          if (b) for (let T = 0; T < x.length; T++) t.bindFramebuffer(i.FRAMEBUFFER, R.__webglMultisampledFramebuffer), i.framebufferRenderbuffer(i.FRAMEBUFFER, i.COLOR_ATTACHMENT0 + T, i.RENDERBUFFER, null), t.bindFramebuffer(i.FRAMEBUFFER, R.__webglFramebuffer), i.framebufferTexture2D(i.DRAW_FRAMEBUFFER, i.COLOR_ATTACHMENT0 + T, i.TEXTURE_2D, null, 0);
          t.bindFramebuffer(i.READ_FRAMEBUFFER, R.__webglMultisampledFramebuffer);
          let A = L.texture.mipmaps;
          A && A.length > 0 ? t.bindFramebuffer(i.DRAW_FRAMEBUFFER, R.__webglFramebuffer[0]) : t.bindFramebuffer(i.DRAW_FRAMEBUFFER, R.__webglFramebuffer);
          for (let T = 0; T < x.length; T++) {
            if (L.resolveDepthBuffer && (L.depthBuffer && (oe |= i.DEPTH_BUFFER_BIT), L.stencilBuffer && L.resolveStencilBuffer && (oe |= i.STENCIL_BUFFER_BIT)), b) {
              i.framebufferRenderbuffer(i.READ_FRAMEBUFFER, i.COLOR_ATTACHMENT0, i.RENDERBUFFER, R.__webglColorRenderbuffer[T]);
              let J = n.get(x[T]).__webglTexture;
              i.framebufferTexture2D(i.DRAW_FRAMEBUFFER, i.COLOR_ATTACHMENT0, i.TEXTURE_2D, J, 0);
            }
            i.blitFramebuffer(0, 0, q, Q, 0, 0, q, Q, oe, i.NEAREST), c === true && (st.length = 0, St.length = 0, st.push(i.COLOR_ATTACHMENT0 + T), L.depthBuffer && L.storeMultisampledDepthBuffer === false && (st.push(fe), St.push(fe), i.invalidateFramebuffer(i.DRAW_FRAMEBUFFER, St)), i.invalidateFramebuffer(i.READ_FRAMEBUFFER, st));
          }
          if (t.bindFramebuffer(i.READ_FRAMEBUFFER, null), t.bindFramebuffer(i.DRAW_FRAMEBUFFER, null), b) for (let T = 0; T < x.length; T++) {
            t.bindFramebuffer(i.FRAMEBUFFER, R.__webglMultisampledFramebuffer), i.framebufferRenderbuffer(i.FRAMEBUFFER, i.COLOR_ATTACHMENT0 + T, i.RENDERBUFFER, R.__webglColorRenderbuffer[T]);
            let J = n.get(x[T]).__webglTexture;
            t.bindFramebuffer(i.FRAMEBUFFER, R.__webglFramebuffer), i.framebufferTexture2D(i.DRAW_FRAMEBUFFER, i.COLOR_ATTACHMENT0 + T, i.TEXTURE_2D, J, 0);
          }
          t.bindFramebuffer(i.DRAW_FRAMEBUFFER, R.__webglMultisampledFramebuffer);
        } else if (L.depthBuffer && L.storeMultisampledDepthBuffer === false && c) {
          let x = L.stencilBuffer ? i.DEPTH_STENCIL_ATTACHMENT : i.DEPTH_ATTACHMENT;
          i.invalidateFramebuffer(i.DRAW_FRAMEBUFFER, [x]);
        }
      }
    }
    function dt(L) {
      return Math.min(s.maxSamples, L.samples);
    }
    function _t(L) {
      let x = n.get(L);
      return L.samples > 0 && e.has("WEBGL_multisampled_render_to_texture") === true && x.__useRenderToTexture !== false;
    }
    function V(L) {
      let x = a.render.frame;
      h.get(L) !== x && (h.set(L, x), L.update());
    }
    function Et(L, x) {
      let q = L.colorSpace, Q = L.format, oe = L.type;
      return L.isCompressedTexture === true || L.isVideoTexture === true || q !== Qs && q !== ai && (qe.getTransfer(q) === tt ? (Q !== xn || oe !== an) && Fe("WebGLTextures: sRGB encoded textures have to use RGBAFormat and UnsignedByteType.") : Oe("WebGLTextures: Unsupported texture color space:", q)), x;
    }
    function je(L) {
      return typeof HTMLImageElement < "u" && L instanceof HTMLImageElement ? (l.width = L.naturalWidth || L.width, l.height = L.naturalHeight || L.height) : typeof VideoFrame < "u" && L instanceof VideoFrame ? (l.width = L.displayWidth, l.height = L.displayHeight) : (l.width = L.width, l.height = L.height), l;
    }
    this.allocateTextureUnit = F, this.resetTextureUnits = Y, this.getTextureUnits = U, this.setTextureUnits = D, this.setTexture2D = ie, this.setTexture2DArray = Z, this.setTexture3D = ae, this.setTextureCube = le, this.rebindTextures = ze, this.setupRenderTarget = it, this.updateRenderTargetMipmap = Ge, this.updateMultisampleRenderTarget = Ut, this.setupDepthRenderbuffer = Ne, this.setupFrameBufferTexture =
    ge, this.useMultisampledRTT = _t, this.isReversedDepthBuffer = function() {
      return t.buffers.depth.getReversed();
    };
  }
  function tx(i, e) {
    function t(n, s = ai) {
      let r, a = qe.getTransfer(s);
      if (n === an) return i.UNSIGNED_BYTE;
      if (n === no) return i.UNSIGNED_SHORT_4_4_4_4;
      if (n === io) return i.UNSIGNED_SHORT_5_5_5_1;
      if (n === oc) return i.UNSIGNED_INT_5_9_9_9_REV;
      if (n === lc) return i.UNSIGNED_INT_10F_11F_11F_REV;
      if (n === rc) return i.BYTE;
      if (n === ac) return i.SHORT;
      if (n === Ps) return i.UNSIGNED_SHORT;
      if (n === to) return i.INT;
      if (n === Dn) return i.UNSIGNED_INT;
      if (n === Nn) return i.FLOAT;
      if (n === Un) return i.HALF_FLOAT;
      if (n === cc) return i.ALPHA;
      if (n === hc) return i.RGB;
      if (n === xn) return i.RGBA;
      if (n === Hn) return i.DEPTH_COMPONENT;
      if (n === Ai) return i.DEPTH_STENCIL;
      if (n === uc) return i.RED;
      if (n === so) return i.RED_INTEGER;
      if (n === Ci) return i.RG;
      if (n === ro) return i.RG_INTEGER;
      if (n === ao) return i.RGBA_INTEGER;
      if (n === vr || n === yr || n === br || n === Mr) if (a === tt) if (r = e.get("WEBGL_compressed_texture_s3tc_srgb"), r !== null) {
        if (n === vr) return r.COMPRESSED_SRGB_S3TC_DXT1_EXT;
        if (n === yr) return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT1_EXT;
        if (n === br) return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT3_EXT;
        if (n === Mr) return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT5_EXT;
      } else return null;
      else if (r = e.get("WEBGL_compressed_texture_s3tc"), r !== null) {
        if (n === vr) return r.COMPRESSED_RGB_S3TC_DXT1_EXT;
        if (n === yr) return r.COMPRESSED_RGBA_S3TC_DXT1_EXT;
        if (n === br) return r.COMPRESSED_RGBA_S3TC_DXT3_EXT;
        if (n === Mr) return r.COMPRESSED_RGBA_S3TC_DXT5_EXT;
      } else return null;
      if (n === oo || n === lo || n === co || n === ho) if (r = e.get("WEBGL_compressed_texture_pvrtc"), r !== null) {
        if (n === oo) return r.COMPRESSED_RGB_PVRTC_4BPPV1_IMG;
        if (n === lo) return r.COMPRESSED_RGB_PVRTC_2BPPV1_IMG;
        if (n === co) return r.COMPRESSED_RGBA_PVRTC_4BPPV1_IMG;
        if (n === ho) return r.COMPRESSED_RGBA_PVRTC_2BPPV1_IMG;
      } else return null;
      if (n === uo || n === fo || n === po || n === mo || n === go || n === Sr || n === xo) if (r = e.get("WEBGL_compressed_texture_etc"), r !== null) {
        if (n === uo || n === fo) return a === tt ? r.COMPRESSED_SRGB8_ETC2 : r.COMPRESSED_RGB8_ETC2;
        if (n === po) return a === tt ? r.COMPRESSED_SRGB8_ALPHA8_ETC2_EAC : r.COMPRESSED_RGBA8_ETC2_EAC;
        if (n === mo) return r.COMPRESSED_R11_EAC;
        if (n === go) return r.COMPRESSED_SIGNED_R11_EAC;
        if (n === Sr) return r.COMPRESSED_RG11_EAC;
        if (n === xo) return r.COMPRESSED_SIGNED_RG11_EAC;
      } else return null;
      if (n === _o || n === vo || n === yo || n === bo || n === Mo || n === So || n === wo || n === To || n === Eo || n === Ao || n === Co || n === Ro || n === Po || n === Io) if (r = e.get("WEBGL_compressed_texture_astc"), r !== null) {
        if (n === _o) return a === tt ? r.COMPRESSED_SRGB8_ALPHA8_ASTC_4x4_KHR : r.COMPRESSED_RGBA_ASTC_4x4_KHR;
        if (n === vo) return a === tt ? r.COMPRESSED_SRGB8_ALPHA8_ASTC_5x4_KHR : r.COMPRESSED_RGBA_ASTC_5x4_KHR;
        if (n === yo) return a === tt ? r.COMPRESSED_SRGB8_ALPHA8_ASTC_5x5_KHR : r.COMPRESSED_RGBA_ASTC_5x5_KHR;
        if (n === bo) return a === tt ? r.COMPRESSED_SRGB8_ALPHA8_ASTC_6x5_KHR : r.COMPRESSED_RGBA_ASTC_6x5_KHR;
        if (n === Mo) return a === tt ? r.COMPRESSED_SRGB8_ALPHA8_ASTC_6x6_KHR : r.COMPRESSED_RGBA_ASTC_6x6_KHR;
        if (n === So) return a === tt ? r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x5_KHR : r.COMPRESSED_RGBA_ASTC_8x5_KHR;
        if (n === wo) return a === tt ? r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x6_KHR : r.COMPRESSED_RGBA_ASTC_8x6_KHR;
        if (n === To) return a === tt ? r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x8_KHR : r.COMPRESSED_RGBA_ASTC_8x8_KHR;
        if (n === Eo) return a === tt ? r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x5_KHR : r.COMPRESSED_RGBA_ASTC_10x5_KHR;
        if (n === Ao) return a === tt ? r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x6_KHR : r.COMPRESSED_RGBA_ASTC_10x6_KHR;
        if (n === Co) return a === tt ? r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x8_KHR : r.COMPRESSED_RGBA_ASTC_10x8_KHR;
        if (n === Ro) return a === tt ? r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x10_KHR : r.COMPRESSED_RGBA_ASTC_10x10_KHR;
        if (n === Po) return a === tt ? r.COMPRESSED_SRGB8_ALPHA8_ASTC_12x10_KHR : r.COMPRESSED_RGBA_ASTC_12x10_KHR;
        if (n === Io) return a === tt ? r.COMPRESSED_SRGB8_ALPHA8_ASTC_12x12_KHR : r.COMPRESSED_RGBA_ASTC_12x12_KHR;
      } else return null;
      if (n === Lo || n === Do || n === No) if (r = e.get("EXT_texture_compression_bptc"), r !== null) {
        if (n === Lo) return a === tt ? r.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT : r.COMPRESSED_RGBA_BPTC_UNORM_EXT;
        if (n === Do) return r.COMPRESSED_RGB_BPTC_SIGNED_FLOAT_EXT;
        if (n === No) return r.COMPRESSED_RGB_BPTC_UNSIGNED_FLOAT_EXT;
      } else return null;
      if (n === Uo || n === Fo || n === wr || n === Oo) if (r = e.get("EXT_texture_compression_rgtc"), r !== null) {
        if (n === Uo) return r.COMPRESSED_RED_RGTC1_EXT;
        if (n === Fo) return r.COMPRESSED_SIGNED_RED_RGTC1_EXT;
        if (n === wr) return r.COMPRESSED_RED_GREEN_RGTC2_EXT;
        if (n === Oo) return r.COMPRESSED_SIGNED_RED_GREEN_RGTC2_EXT;
      } else return null;
      return n === Is ? i.UNSIGNED_INT_24_8 : i[n] !== void 0 ? i[n] : null;
    }
    return { convert: t };
  }
  var nx = `
void main() {

	gl_Position = vec4( position, 1.0 );

}`, ix = `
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

}`, Lc = class {
    constructor() {
      this.texture = null, this.mesh = null, this.depthNear = 0, this.depthFar = 0;
    }
    init(e, t) {
      if (this.texture === null) {
        let n = new hr(e.texture);
        (e.depthNear !== t.depthNear || e.depthFar !== t.depthFar) && (this.depthNear = e.depthNear, this.depthFar = e.depthFar), this.texture = n;
      }
    }
    getMesh(e) {
      if (this.texture !== null && this.mesh === null) {
        let t = e.cameras[0].viewport, n = new Lt({ vertexShader: nx, fragmentShader: ix, uniforms: { depthColor: { value: this.texture }, depthWidth: { value: t.z }, depthHeight: { value: t.w } } });
        this.mesh = new nt(new Gt(20, 20), n);
      }
      return this.mesh;
    }
    reset() {
      this.texture = null, this.mesh = null;
    }
    getDepthTexture() {
      return this.texture;
    }
  }, Dc = class extends Wn {
    constructor(e, t) {
      super();
      let n = this, s = null, r = 1, a = null, o = "local-floor", c = 1, l = null, h = null, d = null, u = null, f = null, g = null, y = typeof XRWebGLBinding < "u", m = new Lc(), p = {}, E = t.getContextAttributes(), P = null, v = null, S = [], w = [], I = new Ze(), _ = null, C = null, N = new Yt();
      N.viewport = new yt();
      let G = new Yt();
      G.viewport = new yt();
      let W = [N, G], Y = new Ka(), U = null, D = null;
      this.cameraAutoUpdate = true, this.enabled = false, this.isPresenting = false, this.getController = function(O) {
        let X = S[O];
        return X === void 0 && (X = new Ms(), S[O] = X), X.getTargetRaySpace();
      }, this.getControllerGrip = function(O) {
        let X = S[O];
        return X === void 0 && (X = new Ms(), S[O] = X), X.getGripSpace();
      }, this.getHand = function(O) {
        let X = S[O];
        return X === void 0 && (X = new Ms(), S[O] = X), X.getHandSpace();
      };
      function F(O) {
        let X = w.indexOf(O.inputSource);
        if (X === -1) return;
        let de = S[X];
        de !== void 0 && (de.update(O.inputSource, O.frame, l || a), de.dispatchEvent({ type: O.type, data: O.inputSource }));
      }
      function H() {
        s.removeEventListener("select", F), s.removeEventListener("selectstart", F), s.removeEventListener("selectend", F), s.removeEventListener("squeeze", F), s.removeEventListener("squeezestart", F), s.removeEventListener("squeezeend", F), s.removeEventListener("end", H), s.removeEventListener("inputsourceschange", ie);
        for (let O = 0; O < S.length; O++) {
          let X = w[O];
          X !== null && (w[O] = null, S[O].disconnect(X));
        }
        U = null, D = null, m.reset();
        for (let O in p) delete p[O];
        if (e.setRenderTarget(P), f = null, u = null, d = null, s = null, v = null, ne.stop(), n.isPresenting = false, e.setPixelRatio(_), e.setSize(I.width, I.height, false), C !== null) {
          let O = C.camera;
          O.fov = C.fov, O.zoom = C.zoom, O.updateProjectionMatrix(), C = null;
        }
        n.dispatchEvent({ type: "sessionend" });
      }
      this.setFramebufferScaleFactor = function(O) {
        r = O, n.isPresenting === true && Fe("WebXRManager: Cannot change framebuffer scale while presenting.");
      }, this.setReferenceSpaceType = function(O) {
        o = O, n.isPresenting === true && Fe("WebXRManager: Cannot change reference space type while presenting.");
      }, this.getReferenceSpace = function() {
        return l || a;
      }, this.setReferenceSpace = function(O) {
        l = O;
      }, this.getBaseLayer = function() {
        return u !== null ? u : f;
      }, this.getBinding = function() {
        return d === null && y && (d = new XRWebGLBinding(s, t)), d;
      }, this.getFrame = function() {
        return g;
      }, this.getSession = function() {
        return s;
      }, this.setSession = async function(O) {
        if (s = O, s !== null) {
          if (P = e.getRenderTarget(), s.addEventListener("select", F), s.addEventListener("selectstart", F), s.addEventListener("selectend", F), s.addEventListener("squeeze", F), s.addEventListener("squeezestart", F), s.addEventListener("squeezeend", F), s.addEventListener("end", H), s.addEventListener("inputsourceschange", ie), E.xrCompatible !== true && await t.makeXRCompatible(), _ = e.getPixelRatio(),
          e.getSize(I), y && "createProjectionLayer" in XRWebGLBinding.prototype) {
            let de = null, we = null, ge = null;
            E.depth && (ge = E.stencil ? t.DEPTH24_STENCIL8 : t.DEPTH_COMPONENT24, de = E.stencil ? Ai : Hn, we = E.stencil ? Is : Dn);
            let ke = { colorFormat: t.RGBA8, depthFormat: ge, scaleFactor: r };
            d = this.getBinding(), u = d.createProjectionLayer(ke), s.updateRenderState({ layers: [u] }), e.setPixelRatio(1), e.setSize(u.textureWidth, u.textureHeight, false), v = new rn(u.textureWidth, u.textureHeight, { format: xn, type: an, depthTexture: new yi(u.textureWidth, u.textureHeight, we, void 0, void 0, void 0, void 0, void 0, void 0, de), stencilBuffer: E.stencil, colorSpace: e.outputColorSpace,
            samples: E.antialias ? 4 : 0, resolveDepthBuffer: u.ignoreDepthValues === false, resolveStencilBuffer: u.ignoreDepthValues === false, storeMultisampledDepthBuffer: u.ignoreDepthValues === false, storeMultisampledStencilBuffer: u.ignoreDepthValues === false });
          } else {
            let de = { antialias: E.antialias, alpha: true, depth: E.depth, stencil: E.stencil, framebufferScaleFactor: r };
            f = new XRWebGLLayer(s, t, de), s.updateRenderState({ baseLayer: f }), e.setPixelRatio(1), e.setSize(f.framebufferWidth, f.framebufferHeight, false), v = new rn(f.framebufferWidth, f.framebufferHeight, { format: xn, type: an, colorSpace: e.outputColorSpace, stencilBuffer: E.stencil, resolveDepthBuffer: f.ignoreDepthValues === false, resolveStencilBuffer: f.ignoreDepthValues === false, storeMultisampledDepthBuffer: f.
            ignoreDepthValues === false, storeMultisampledStencilBuffer: f.ignoreDepthValues === false });
          }
          v.isXRRenderTarget = true, this.setFoveation(c), l = null, a = await s.requestReferenceSpace(o), ne.setContext(s), ne.start(), n.isPresenting = true, n.dispatchEvent({ type: "sessionstart" });
        }
      }, this.getEnvironmentBlendMode = function() {
        if (s !== null) return s.environmentBlendMode;
      }, this.getDepthTexture = function() {
        return m.getDepthTexture();
      };
      function ie(O) {
        for (let X = 0; X < O.removed.length; X++) {
          let de = O.removed[X], we = w.indexOf(de);
          we >= 0 && (w[we] = null, S[we].disconnect(de));
        }
        for (let X = 0; X < O.added.length; X++) {
          let de = O.added[X], we = w.indexOf(de);
          if (we === -1) {
            for (let ke = 0; ke < S.length; ke++) if (ke >= w.length) {
              w.push(de), we = ke;
              break;
            } else if (w[ke] === null) {
              w[ke] = de, we = ke;
              break;
            }
            if (we === -1) break;
          }
          let ge = S[we];
          ge && ge.connect(de);
        }
      }
      let Z = new $(), ae = new $();
      function le(O, X, de) {
        Z.setFromMatrixPosition(X.matrixWorld), ae.setFromMatrixPosition(de.matrixWorld);
        let we = Z.distanceTo(ae), ge = X.projectionMatrix.elements, ke = de.projectionMatrix.elements, ut = ge[14] / (ge[10] - 1), Ne = ge[14] / (ge[10] + 1), ze = (ge[9] + 1) / ge[5], it = (ge[9] - 1) / ge[5], Ge = (ge[8] - 1) / ge[0], st = (ke[8] + 1) / ke[0], St = ut * Ge, Ut = ut * st, dt = we / (-Ge + st), _t = dt * -Ge;
        if (X.matrixWorld.decompose(O.position, O.quaternion, O.scale), O.translateX(_t), O.translateZ(dt), O.matrixWorld.compose(O.position, O.quaternion, O.scale), O.matrixWorldInverse.copy(O.matrixWorld).invert(), ge[10] === -1) O.projectionMatrix.copy(X.projectionMatrix), O.projectionMatrixInverse.copy(X.projectionMatrixInverse);
        else {
          let V = ut + dt, Et = Ne + dt, je = St - _t, L = Ut + (we - _t), x = ze * Ne / Et * V, q = it * Ne / Et * V;
          O.projectionMatrix.makePerspective(je, L, x, q, V, Et), O.projectionMatrixInverse.copy(O.projectionMatrix).invert();
        }
      }
      function me(O, X) {
        X === null ? O.matrixWorld.copy(O.matrix) : O.matrixWorld.multiplyMatrices(X.matrixWorld, O.matrix), O.matrixWorldInverse.copy(O.matrixWorld).invert();
      }
      this.updateCamera = function(O) {
        if (s === null) return;
        let X = O.near, de = O.far;
        m.texture !== null && (m.depthNear > 0 && (X = m.depthNear), m.depthFar > 0 && (de = m.depthFar)), Y.near = G.near = N.near = X, Y.far = G.far = N.far = de, (U !== Y.near || D !== Y.far) && (s.updateRenderState({ depthNear: Y.near, depthFar: Y.far }), U = Y.near, D = Y.far), Y.layers.mask = O.layers.mask | 6, N.layers.mask = Y.layers.mask & -5, G.layers.mask = Y.layers.mask & -3;
        let we = O.parent, ge = Y.cameras;
        me(Y, we);
        for (let ke = 0; ke < ge.length; ke++) me(ge[ke], we);
        ge.length === 2 ? le(Y, N, G) : Y.projectionMatrix.copy(N.projectionMatrix), C === null && O.isPerspectiveCamera && (C = { camera: O, fov: O.fov, zoom: O.zoom }), _e(O, Y, we);
      };
      function _e(O, X, de) {
        de === null ? O.matrix.copy(X.matrixWorld) : (O.matrix.copy(de.matrixWorld), O.matrix.invert(), O.matrix.multiply(X.matrixWorld)), O.matrix.decompose(O.position, O.quaternion, O.scale), O.updateMatrixWorld(true), O.projectionMatrix.copy(X.projectionMatrix), O.projectionMatrixInverse.copy(X.projectionMatrixInverse), O.isPerspectiveCamera && (O.fov = Pa * 2 * Math.atan(1 / O.projectionMatrix.
        elements[5]), O.zoom = 1);
      }
      this.getCamera = function() {
        return Y;
      }, this.getFoveation = function() {
        if (!(u === null && f === null)) return c;
      }, this.setFoveation = function(O) {
        c = O, u !== null && (u.fixedFoveation = O), f !== null && f.fixedFoveation !== void 0 && (f.fixedFoveation = O);
      }, this.hasDepthSensing = function() {
        return m.texture !== null;
      }, this.getDepthSensingMesh = function() {
        return m.getMesh(Y);
      }, this.getCameraTexture = function(O) {
        return p[O];
      };
      let re = null;
      function ee(O, X) {
        if (h = X.getViewerPose(l || a), g = X, h !== null) {
          let de = h.views;
          f !== null && (e.setRenderTargetFramebuffer(v, f.framebuffer), e.setRenderTarget(v));
          let we = false;
          de.length !== Y.cameras.length && (Y.cameras.length = 0, we = true);
          for (let Ne = 0; Ne < de.length; Ne++) {
            let ze = de[Ne], it = null;
            if (f !== null) it = f.getViewport(ze);
            else {
              let st = d.getViewSubImage(u, ze);
              it = st.viewport, Ne === 0 && (e.setRenderTargetTextures(v, st.colorTexture, st.depthStencilTexture), e.setRenderTarget(v));
            }
            let Ge = W[Ne];
            Ge === void 0 && (Ge = new Yt(), Ge.layers.enable(Ne), Ge.viewport = new yt(), W[Ne] = Ge), Ge.matrix.fromArray(ze.transform.matrix), Ge.matrix.decompose(Ge.position, Ge.quaternion, Ge.scale), Ge.projectionMatrix.fromArray(ze.projectionMatrix), Ge.projectionMatrixInverse.copy(Ge.projectionMatrix).invert(), Ge.viewport.set(it.x, it.y, it.width, it.height), Ne === 0 && (Y.matrix.copy(Ge.
            matrix), Y.matrix.decompose(Y.position, Y.quaternion, Y.scale)), we === true && Y.cameras.push(Ge);
          }
          let ge = s.enabledFeatures;
          if (ge && ge.includes("depth-sensing") && s.depthUsage == "gpu-optimized" && y) {
            d = n.getBinding();
            let Ne = d.getDepthInformation(de[0]);
            Ne && Ne.isValid && Ne.texture && m.init(Ne, s.renderState);
          }
          if (ge && ge.includes("camera-access") && y) {
            e.state.unbindTexture(), d = n.getBinding();
            for (let Ne = 0; Ne < de.length; Ne++) {
              let ze = de[Ne].camera;
              if (ze) {
                let it = p[ze];
                it || (it = new hr(), p[ze] = it);
                let Ge = d.getCameraImage(ze);
                it.sourceTexture = Ge;
              }
            }
          }
        }
        for (let de = 0; de < S.length; de++) {
          let we = w[de], ge = S[de];
          we !== null && ge !== void 0 && ge.update(we, X, l || a);
        }
        re && re(O, X), X.detectedPlanes && n.dispatchEvent({ type: "planesdetected", data: X }), g = null;
      }
      let ne = new Xu();
      ne.setAnimationLoop(ee), this.setAnimationLoop = function(O) {
        re = O;
      }, this.dispose = function() {
      };
    }
  }, sx = new vt(), Ku = new Be();
  Ku.set(-1, 0, 0, 0, 1, 0, 0, 0, 1);
  function rx(i, e) {
    function t(m, p) {
      m.matrixAutoUpdate === true && m.updateMatrix(), p.value.copy(m.matrix);
    }
    function n(m, p) {
      p.color.getRGB(m.fogColor.value, mc(i)), p.isFog ? (m.fogNear.value = p.near, m.fogFar.value = p.far) : p.isFogExp2 && (m.fogDensity.value = p.density);
    }
    function s(m, p, E, P, v) {
      p.isNodeMaterial ? p.uniformsNeedUpdate = false : p.isMeshBasicMaterial ? r(m, p) : p.isMeshLambertMaterial ? (r(m, p), p.envMap && (m.envMapIntensity.value = p.envMapIntensity)) : p.isMeshToonMaterial ? (r(m, p), d(m, p)) : p.isMeshPhongMaterial ? (r(m, p), h(m, p), p.envMap && (m.envMapIntensity.value = p.envMapIntensity)) : p.isMeshStandardMaterial ? (r(m, p), u(m, p), p.isMeshPhysicalMaterial &&
      f(m, p, v)) : p.isMeshMatcapMaterial ? (r(m, p), g(m, p)) : p.isMeshDepthMaterial ? r(m, p) : p.isMeshDistanceMaterial ? (r(m, p), y(m, p)) : p.isMeshNormalMaterial ? r(m, p) : p.isLineBasicMaterial ? (a(m, p), p.isLineDashedMaterial && o(m, p)) : p.isPointsMaterial ? c(m, p, E, P) : p.isSpriteMaterial ? l(m, p) : p.isShadowMaterial ? (m.color.value.copy(p.color), m.opacity.value = p.opacity) :
      p.isShaderMaterial && (p.uniformsNeedUpdate = false);
    }
    function r(m, p) {
      m.opacity.value = p.opacity, p.color && m.diffuse.value.copy(p.color), p.emissive && m.emissive.value.copy(p.emissive).multiplyScalar(p.emissiveIntensity), p.map && (m.map.value = p.map, t(p.map, m.mapTransform)), p.alphaMap && (m.alphaMap.value = p.alphaMap, t(p.alphaMap, m.alphaMapTransform)), p.bumpMap && (m.bumpMap.value = p.bumpMap, t(p.bumpMap, m.bumpMapTransform), m.bumpScale.value = p.
      bumpScale, p.side === en && (m.bumpScale.value *= -1)), p.normalMap && (m.normalMap.value = p.normalMap, t(p.normalMap, m.normalMapTransform), m.normalScale.value.copy(p.normalScale), p.side === en && m.normalScale.value.negate()), p.displacementMap && (m.displacementMap.value = p.displacementMap, t(p.displacementMap, m.displacementMapTransform), m.displacementScale.value = p.displacementScale,
      m.displacementBias.value = p.displacementBias), p.emissiveMap && (m.emissiveMap.value = p.emissiveMap, t(p.emissiveMap, m.emissiveMapTransform)), p.specularMap && (m.specularMap.value = p.specularMap, t(p.specularMap, m.specularMapTransform)), p.alphaTest > 0 && (m.alphaTest.value = p.alphaTest);
      let E = e.get(p), P = E.envMap, v = E.envMapRotation;
      P && (m.envMap.value = P, m.envMapRotation.value.setFromMatrix4(sx.makeRotationFromEuler(v)).transpose(), P.isCubeTexture && P.isRenderTargetTexture === false && m.envMapRotation.value.premultiply(Ku), m.reflectivity.value = p.reflectivity, m.ior.value = p.ior, m.refractionRatio.value = p.refractionRatio), p.lightMap && (m.lightMap.value = p.lightMap, m.lightMapIntensity.value = p.lightMapIntensity,
      t(p.lightMap, m.lightMapTransform)), p.aoMap && (m.aoMap.value = p.aoMap, m.aoMapIntensity.value = p.aoMapIntensity, t(p.aoMap, m.aoMapTransform));
    }
    function a(m, p) {
      m.diffuse.value.copy(p.color), m.opacity.value = p.opacity, p.map && (m.map.value = p.map, t(p.map, m.mapTransform));
    }
    function o(m, p) {
      m.dashSize.value = p.dashSize, m.totalSize.value = p.dashSize + p.gapSize, m.scale.value = p.scale;
    }
    function c(m, p, E, P) {
      m.diffuse.value.copy(p.color), m.opacity.value = p.opacity, m.size.value = p.size * E, m.scale.value = P * 0.5, p.map && (m.map.value = p.map, t(p.map, m.uvTransform)), p.alphaMap && (m.alphaMap.value = p.alphaMap, t(p.alphaMap, m.alphaMapTransform)), p.alphaTest > 0 && (m.alphaTest.value = p.alphaTest);
    }
    function l(m, p) {
      m.diffuse.value.copy(p.color), m.opacity.value = p.opacity, m.rotation.value = p.rotation, p.map && (m.map.value = p.map, t(p.map, m.mapTransform)), p.alphaMap && (m.alphaMap.value = p.alphaMap, t(p.alphaMap, m.alphaMapTransform)), p.alphaTest > 0 && (m.alphaTest.value = p.alphaTest);
    }
    function h(m, p) {
      m.specular.value.copy(p.specular), m.shininess.value = Math.max(p.shininess, 1e-4);
    }
    function d(m, p) {
      p.gradientMap && (m.gradientMap.value = p.gradientMap);
    }
    function u(m, p) {
      m.metalness.value = p.metalness, p.metalnessMap && (m.metalnessMap.value = p.metalnessMap, t(p.metalnessMap, m.metalnessMapTransform)), m.roughness.value = p.roughness, p.roughnessMap && (m.roughnessMap.value = p.roughnessMap, t(p.roughnessMap, m.roughnessMapTransform)), p.envMap && (m.envMapIntensity.value = p.envMapIntensity);
    }
    function f(m, p, E) {
      m.ior.value = p.ior, p.sheen > 0 && (m.sheenColor.value.copy(p.sheenColor).multiplyScalar(p.sheen), m.sheenRoughness.value = p.sheenRoughness, p.sheenColorMap && (m.sheenColorMap.value = p.sheenColorMap, t(p.sheenColorMap, m.sheenColorMapTransform)), p.sheenRoughnessMap && (m.sheenRoughnessMap.value = p.sheenRoughnessMap, t(p.sheenRoughnessMap, m.sheenRoughnessMapTransform))), p.clearcoat > 0 &&
      (m.clearcoat.value = p.clearcoat, m.clearcoatRoughness.value = p.clearcoatRoughness, p.clearcoatMap && (m.clearcoatMap.value = p.clearcoatMap, t(p.clearcoatMap, m.clearcoatMapTransform)), p.clearcoatRoughnessMap && (m.clearcoatRoughnessMap.value = p.clearcoatRoughnessMap, t(p.clearcoatRoughnessMap, m.clearcoatRoughnessMapTransform)), p.clearcoatNormalMap && (m.clearcoatNormalMap.value = p.clearcoatNormalMap,
      t(p.clearcoatNormalMap, m.clearcoatNormalMapTransform), m.clearcoatNormalScale.value.copy(p.clearcoatNormalScale), p.side === en && m.clearcoatNormalScale.value.negate())), p.dispersion > 0 && (m.dispersion.value = p.dispersion), p.retroreflectivity > 0 && (m.retroreflectivity.value = p.retroreflectivity), p.iridescence > 0 && (m.iridescence.value = p.iridescence, m.iridescenceIOR.value = p.
      iridescenceIOR, m.iridescenceThicknessMinimum.value = p.iridescenceThicknessRange[0], m.iridescenceThicknessMaximum.value = p.iridescenceThicknessRange[1], p.iridescenceMap && (m.iridescenceMap.value = p.iridescenceMap, t(p.iridescenceMap, m.iridescenceMapTransform)), p.iridescenceThicknessMap && (m.iridescenceThicknessMap.value = p.iridescenceThicknessMap, t(p.iridescenceThicknessMap, m.iridescenceThicknessMapTransform))),
      p.transmission > 0 && (m.transmission.value = p.transmission, m.transmissionSamplerMap.value = E.texture, m.transmissionSamplerSize.value.set(E.width, E.height), p.transmissionMap && (m.transmissionMap.value = p.transmissionMap, t(p.transmissionMap, m.transmissionMapTransform)), m.thickness.value = p.thickness, p.thicknessMap && (m.thicknessMap.value = p.thicknessMap, t(p.thicknessMap, m.thicknessMapTransform)),
      m.attenuationDistance.value = p.attenuationDistance, m.attenuationColor.value.copy(p.attenuationColor)), p.anisotropy > 0 && (m.anisotropyVector.value.set(p.anisotropy * Math.cos(p.anisotropyRotation), p.anisotropy * Math.sin(p.anisotropyRotation)), p.anisotropyMap && (m.anisotropyMap.value = p.anisotropyMap, t(p.anisotropyMap, m.anisotropyMapTransform))), m.specularIntensity.value = p.specularIntensity,
      m.specularColor.value.copy(p.specularColor), p.specularColorMap && (m.specularColorMap.value = p.specularColorMap, t(p.specularColorMap, m.specularColorMapTransform)), p.specularIntensityMap && (m.specularIntensityMap.value = p.specularIntensityMap, t(p.specularIntensityMap, m.specularIntensityMapTransform));
    }
    function g(m, p) {
      p.matcap && (m.matcap.value = p.matcap);
    }
    function y(m, p) {
      let E = e.get(p).light;
      m.referencePosition.value.setFromMatrixPosition(E.matrixWorld), m.nearDistance.value = E.shadow.camera.near, m.farDistance.value = E.shadow.camera.far;
    }
    return { refreshFogUniforms: n, refreshMaterialUniforms: s };
  }
  function ax(i, e, t, n) {
    let s = {}, r = {}, a = [], o = i.getParameter(i.MAX_UNIFORM_BUFFER_BINDINGS);
    function c(v, S) {
      let w = S.program;
      n.uniformBlockBinding(v, w);
    }
    function l(v, S) {
      let w = s[v.id];
      w === void 0 && (m(v), w = h(v), s[v.id] = w, v.addEventListener("dispose", E));
      let I = S.program;
      n.updateUBOMapping(v, I);
      let _ = e.render.frame;
      r[v.id] !== _ && (u(v), r[v.id] = _);
    }
    function h(v) {
      let S = d();
      v.__bindingPointIndex = S;
      let w = i.createBuffer(), I = v.__size, _ = v.usage;
      return i.bindBuffer(i.UNIFORM_BUFFER, w), i.bufferData(i.UNIFORM_BUFFER, I, _), i.bindBuffer(i.UNIFORM_BUFFER, null), i.bindBufferBase(i.UNIFORM_BUFFER, S, w), w;
    }
    function d() {
      for (let v = 0; v < o; v++) if (a.indexOf(v) === -1) return a.push(v), v;
      return Oe("WebGLRenderer: Maximum number of simultaneously usable uniforms groups reached."), 0;
    }
    function u(v) {
      let S = s[v.id], w = v.uniforms, I = v.__cache;
      i.bindBuffer(i.UNIFORM_BUFFER, S);
      for (let _ = 0, C = w.length; _ < C; _++) {
        let N = w[_];
        if (Array.isArray(N)) for (let G = 0, W = N.length; G < W; G++) f(N[G], _, G, I);
        else f(N, _, 0, I);
      }
      i.bindBuffer(i.UNIFORM_BUFFER, null);
    }
    function f(v, S, w, I) {
      if (y(v, S, w, I) === true) {
        let _ = v.__offset, C = v.value;
        if (Array.isArray(C)) {
          let N = 0;
          for (let G = 0; G < C.length; G++) {
            let W = C[G], Y = p(W);
            g(W, v.__data, N), typeof W != "number" && typeof W != "boolean" && !W.isMatrix3 && !ArrayBuffer.isView(W) && (N += Y.storage / Float32Array.BYTES_PER_ELEMENT);
          }
        } else g(C, v.__data, 0);
        i.bufferSubData(i.UNIFORM_BUFFER, _, v.__data);
      }
    }
    function g(v, S, w) {
      typeof v == "number" || typeof v == "boolean" ? S[0] = v : v.isMatrix3 ? (S[0] = v.elements[0], S[1] = v.elements[1], S[2] = v.elements[2], S[3] = 0, S[4] = v.elements[3], S[5] = v.elements[4], S[6] = v.elements[5], S[7] = 0, S[8] = v.elements[6], S[9] = v.elements[7], S[10] = v.elements[8], S[11] = 0) : ArrayBuffer.isView(v) ? S.set(new v.constructor(v.buffer, v.byteOffset, S.length)) : v.toArray(
      S, w);
    }
    function y(v, S, w, I) {
      let _ = v.value, C = S + "_" + w;
      if (I[C] === void 0) return typeof _ == "number" || typeof _ == "boolean" ? I[C] = _ : ArrayBuffer.isView(_) ? I[C] = _.slice() : I[C] = _.clone(), true;
      {
        let N = I[C];
        if (typeof _ == "number" || typeof _ == "boolean") {
          if (N !== _) return I[C] = _, true;
        } else {
          if (ArrayBuffer.isView(_)) return true;
          if (N.equals(_) === false) return N.copy(_), true;
        }
      }
      return false;
    }
    function m(v) {
      let S = v.uniforms, w = 0, I = 16;
      for (let C = 0, N = S.length; C < N; C++) {
        let G = Array.isArray(S[C]) ? S[C] : [S[C]];
        for (let W = 0, Y = G.length; W < Y; W++) {
          let U = G[W], D = Array.isArray(U.value) ? U.value : [U.value];
          for (let F = 0, H = D.length; F < H; F++) {
            let ie = D[F], Z = p(ie), ae = w % I, le = ae % Z.boundary, me = ae + le;
            w += le, me !== 0 && I - me < Z.storage && (w += I - me), U.__data = new Float32Array(Z.storage / Float32Array.BYTES_PER_ELEMENT), U.__offset = w, w += Z.storage;
          }
        }
      }
      let _ = w % I;
      return _ > 0 && (w += I - _), v.__size = w, v.__cache = {}, this;
    }
    function p(v) {
      let S = { boundary: 0, storage: 0 };
      return typeof v == "number" || typeof v == "boolean" ? (S.boundary = 4, S.storage = 4) : v.isVector2 ? (S.boundary = 8, S.storage = 8) : v.isVector3 || v.isColor ? (S.boundary = 16, S.storage = 12) : v.isVector4 ? (S.boundary = 16, S.storage = 16) : v.isMatrix3 ? (S.boundary = 48, S.storage = 48) : v.isMatrix4 ? (S.boundary = 64, S.storage = 64) : v.isTexture ? Fe("WebGLRenderer: Texture sam\
plers can not be part of an uniforms group.") : ArrayBuffer.isView(v) ? (S.boundary = 16, S.storage = v.byteLength) : Fe("WebGLRenderer: Unsupported uniform value type.", v), S;
    }
    function E(v) {
      let S = v.target;
      S.removeEventListener("dispose", E);
      let w = a.indexOf(S.__bindingPointIndex);
      a.splice(w, 1), i.deleteBuffer(s[S.id]), delete s[S.id], delete r[S.id];
    }
    function P() {
      for (let v in s) i.deleteBuffer(s[v]);
      a = [], s = {}, r = {};
    }
    return { bind: c, update: l, dispose: P };
  }
  var ox = new Uint16Array([12469, 15057, 12620, 14925, 13266, 14620, 13807, 14376, 14323, 13990, 14545, 13625, 14713, 13328, 14840, 12882, 14931, 12528, 14996, 12233, 15039, 11829, 15066, 11525, 15080, 11295, 15085, 10976, 15082, 10705, 15073, 10495, 13880, 14564, 13898, 14542, 13977, 14430, 14158, 14124, 14393, 13732, 14556, 13410, 14702, 12996, 14814, 12596, 14891, 12291, 14937, 11834, 14957, 11489,
  14958, 11194, 14943, 10803, 14921, 10506, 14893, 10278, 14858, 9960, 14484, 14039, 14487, 14025, 14499, 13941, 14524, 13740, 14574, 13468, 14654, 13106, 14743, 12678, 14818, 12344, 14867, 11893, 14889, 11509, 14893, 11180, 14881, 10751, 14852, 10428, 14812, 10128, 14765, 9754, 14712, 9466, 14764, 13480, 14764, 13475, 14766, 13440, 14766, 13347, 14769, 13070, 14786, 12713, 14816, 12387, 14844, 11957,
  14860, 11549, 14868, 11215, 14855, 10751, 14825, 10403, 14782, 10044, 14729, 9651, 14666, 9352, 14599, 9029, 14967, 12835, 14966, 12831, 14963, 12804, 14954, 12723, 14936, 12564, 14917, 12347, 14900, 11958, 14886, 11569, 14878, 11247, 14859, 10765, 14828, 10401, 14784, 10011, 14727, 9600, 14660, 9289, 14586, 8893, 14508, 8533, 15111, 12234, 15110, 12234, 15104, 12216, 15092, 12156, 15067, 12010,
  15028, 11776, 14981, 11500, 14942, 11205, 14902, 10752, 14861, 10393, 14812, 9991, 14752, 9570, 14682, 9252, 14603, 8808, 14519, 8445, 14431, 8145, 15209, 11449, 15208, 11451, 15202, 11451, 15190, 11438, 15163, 11384, 15117, 11274, 15055, 10979, 14994, 10648, 14932, 10343, 14871, 9936, 14803, 9532, 14729, 9218, 14645, 8742, 14556, 8381, 14461, 8020, 14365, 7603, 15273, 10603, 15272, 10607, 15267,
  10619, 15256, 10631, 15231, 10614, 15182, 10535, 15118, 10389, 15042, 10167, 14963, 9787, 14883, 9447, 14800, 9115, 14710, 8665, 14615, 8318, 14514, 7911, 14411, 7507, 14279, 7198, 15314, 9675, 15313, 9683, 15309, 9712, 15298, 9759, 15277, 9797, 15229, 9773, 15166, 9668, 15084, 9487, 14995, 9274, 14898, 8910, 14800, 8539, 14697, 8234, 14590, 7790, 14479, 7409, 14367, 7067, 14178, 6621, 15337, 8619,
  15337, 8631, 15333, 8677, 15325, 8769, 15305, 8871, 15264, 8940, 15202, 8909, 15119, 8775, 15022, 8565, 14916, 8328, 14804, 8009, 14688, 7614, 14569, 7287, 14448, 6888, 14321, 6483, 14088, 6171, 15350, 7402, 15350, 7419, 15347, 7480, 15340, 7613, 15322, 7804, 15287, 7973, 15229, 8057, 15148, 8012, 15046, 7846, 14933, 7611, 14810, 7357, 14682, 7069, 14552, 6656, 14421, 6316, 14251, 5948, 14007, 5528,
  15356, 5942, 15356, 5977, 15353, 6119, 15348, 6294, 15332, 6551, 15302, 6824, 15249, 7044, 15171, 7122, 15070, 7050, 14949, 6861, 14818, 6611, 14679, 6349, 14538, 6067, 14398, 5651, 14189, 5311, 13935, 4958, 15359, 4123, 15359, 4153, 15356, 4296, 15353, 4646, 15338, 5160, 15311, 5508, 15263, 5829, 15188, 6042, 15088, 6094, 14966, 6001, 14826, 5796, 14678, 5543, 14527, 5287, 14377, 4985, 14133, 4586,
  13869, 4257, 15360, 1563, 15360, 1642, 15358, 2076, 15354, 2636, 15341, 3350, 15317, 4019, 15273, 4429, 15203, 4732, 15105, 4911, 14981, 4932, 14836, 4818, 14679, 4621, 14517, 4386, 14359, 4156, 14083, 3795, 13808, 3437, 15360, 122, 15360, 137, 15358, 285, 15355, 636, 15344, 1274, 15322, 2177, 15281, 2765, 15215, 3223, 15120, 3451, 14995, 3569, 14846, 3567, 14681, 3466, 14511, 3305, 14344, 3121,
  14037, 2800, 13753, 2467, 15360, 0, 15360, 1, 15359, 21, 15355, 89, 15346, 253, 15325, 479, 15287, 796, 15225, 1148, 15133, 1492, 15008, 1749, 14856, 1882, 14685, 1886, 14506, 1783, 14324, 1608, 13996, 1398, 13702, 1183]), Yn = null;
  function lx() {
    return Yn === null && (Yn = new Na(ox, 16, 16, Ci, Un), Yn.name = "DFG_LUT", Yn.minFilter = zt, Yn.magFilter = zt, Yn.wrapS = Gn, Yn.wrapT = Gn, Yn.generateMipmaps = false, Yn.needsUpdate = true), Yn;
  }
  var Wo = class {
    constructor(e = {}) {
      let { canvas: t = gu(), context: n = null, depth: s = true, stencil: r = false, alpha: a = false, antialias: o = false, premultipliedAlpha: c = true, preserveDrawingBuffer: l = false, powerPreference: h = "default", failIfMajorPerformanceCaveat: d = false, reversedDepthBuffer: u = false, outputBufferType: f = an } = e;
      this.isWebGLRenderer = true;
      let g;
      if (n !== null) {
        if (typeof WebGLRenderingContext < "u" && n instanceof WebGLRenderingContext) throw new Error("THREE.WebGLRenderer: WebGL 1 is not supported since r163.");
        g = n.getContextAttributes().alpha;
      } else g = a;
      let y = f, m = /* @__PURE__ */ new Set([ao, ro, so]), p = /* @__PURE__ */ new Set([an, Dn, Ps, Is, no, io]), E = new Uint32Array(4), P = new Int32Array(4), v = new $(), S = null, w = null, I = [], _ = [], C = null;
      this.domElement = t, this.debug = { checkShaderErrors: true, diagnostics: { keywords: false }, onShaderError: null }, this.autoClear = true, this.autoClearColor = true, this.autoClearDepth = true, this.autoClearStencil = true, this.sortObjects = true, this.clippingPlanes = [], this.localClippingEnabled = false, this.toneMapping = Ln, this.toneMappingExposure = 1, this.transmissionResolutionScale =
      1;
      let N = this, G = false, W = null, Y = null, U = null, D = null;
      this._outputColorSpace = Jt;
      let F = 0, H = 0, ie = null, Z = -1, ae = null, le = new yt(), me = new yt(), _e = null, re = new Ve(0), ee = 0, ne = t.width, O = t.height, X = 1, de = null, we = null, ge = new yt(0, 0, ne, O), ke = new yt(0, 0, ne, O), ut = false, Ne = new Ss(), ze = false, it = false, Ge = new vt(), st = new $(), St = new yt(), Ut = { background: null, fog: null, environment: null, overrideMaterial: null,
      isScene: true }, dt = false;
      function _t() {
        return ie === null ? X : 1;
      }
      let V = n;
      function Et(M, z) {
        return t.getContext(M, z);
      }
      let je, L, x, q, Q, oe, fe, R, b, A, T, J, te, he, ve, Ce, Ue, k, pe, ce, xe, Se, ue;
      try {
        let M = { alpha: true, depth: s, stencil: r, antialias: o, premultipliedAlpha: c, preserveDrawingBuffer: l, powerPreference: h, failIfMajorPerformanceCaveat: d };
        if ("setAttribute" in t && t.setAttribute("data-engine", `three.js r${"186"}`), t.addEventListener("webglcontextlost", ft, false), t.addEventListener("webglcontextrestored", Qe, false), t.addEventListener("webglcontextcreationerror", En, false), V === null) {
          let z = "webgl2";
          if (V = Et(z, M), V === null) throw Et(z) ? new Error("THREE.WebGLRenderer: Error creating WebGL context with your selected attributes.") : new Error("THREE.WebGLRenderer: Error creating WebGL context.");
        }
        De();
      } catch (M) {
        throw t.removeEventListener("webglcontextlost", ft, false), t.removeEventListener("webglcontextrestored", Qe, false), t.removeEventListener("webglcontextcreationerror", En, false), Oe("WebGLRenderer: " + M.message), M;
      }
      function De() {
        je = new m0(V), je.init(), xe = new tx(V, je), L = new r0(V, je, e, xe), x = new Qg(V, je), L.reversedDepthBuffer && u && x.buffers.depth.setReversed(true), Y = V.createFramebuffer(), U = V.createFramebuffer(), D = V.createFramebuffer(), q = new _0(V), Q = new kg(), oe = new ex(V, je, x, Q, L, xe, q), fe = new p0(N), R = new yf(V), Se = new i0(V, R), b = new g0(V, R, q, Se), A = new y0(V, b,
        R, Se, q), k = new v0(V, L, oe), ve = new a0(Q), T = new Bg(N, fe, je, L, Se, ve), J = new rx(N, Q), te = new Vg(), he = new Yg(je), Ue = new n0(N, fe, x, A, g, c), Ce = new jg(N, A, L), ue = new ax(V, q, L, x), pe = new s0(V, je, q), ce = new x0(V, je, q), q.programs = T.programs, N.capabilities = L, N.extensions = je, N.properties = Q, N.renderLists = te, N.shadowMap = Ce, N.state = x, N.
        info = q;
      }
      y !== an && (C = new M0(y, t.width, t.height, o, s, r));
      let Ie = new Dc(N, V);
      this.xr = Ie, this.getContext = function() {
        return V;
      }, this.getContextAttributes = function() {
        return V.getContextAttributes();
      }, this.forceContextLoss = function() {
        let M = je.get("WEBGL_lose_context");
        M && M.loseContext();
      }, this.forceContextRestore = function() {
        let M = je.get("WEBGL_lose_context");
        M && M.restoreContext();
      }, this.getPixelRatio = function() {
        return X;
      }, this.setPixelRatio = function(M) {
        M !== void 0 && (X = M, this.setSize(ne, O, false));
      }, this.getSize = function(M) {
        return M.set(ne, O);
      }, this.setSize = function(M, z, se = true) {
        if (Ie.isPresenting) {
          Fe("WebGLRenderer: Can't change size while VR device is presenting.");
          return;
        }
        ne = M, O = z, t.width = Math.floor(M * X), t.height = Math.floor(z * X), se === true && (t.style.width = M + "px", t.style.height = z + "px"), C !== null && C.setSize(t.width, t.height), this.setViewport(0, 0, M, z);
      }, this.getDrawingBufferSize = function(M) {
        return M.set(ne * X, O * X).floor();
      }, this.setDrawingBufferSize = function(M, z, se) {
        ne = M, O = z, X = se, t.width = Math.floor(M * se), t.height = Math.floor(z * se), this.setViewport(0, 0, M, z);
      }, this.setEffects = function(M) {
        if (y === an) {
          Oe("WebGLRenderer: setEffects() requires outputBufferType set to HalfFloatType or FloatType.");
          return;
        }
        if (M) {
          for (let z = 0; z < M.length; z++) if (M[z].isOutputPass === true) {
            Fe("WebGLRenderer: OutputPass is not needed in setEffects(). Tone mapping and color space conversion are applied automatically.");
            break;
          }
        }
        C.setEffects(M || []);
      }, this.getCurrentViewport = function(M) {
        return M.copy(le);
      }, this.getViewport = function(M) {
        return M.copy(ge);
      }, this.setViewport = function(M, z, se, K) {
        M.isVector4 ? ge.set(M.x, M.y, M.z, M.w) : ge.set(M, z, se, K), x.viewport(le.copy(ge).multiplyScalar(X).round());
      }, this.getScissor = function(M) {
        return M.copy(ke);
      }, this.setScissor = function(M, z, se, K) {
        M.isVector4 ? ke.set(M.x, M.y, M.z, M.w) : ke.set(M, z, se, K), x.scissor(me.copy(ke).multiplyScalar(X).round());
      }, this.getScissorTest = function() {
        return ut;
      }, this.setScissorTest = function(M) {
        x.setScissorTest(ut = M);
      }, this.setOpaqueSort = function(M) {
        de = M;
      }, this.setTransparentSort = function(M) {
        we = M;
      }, this.getClearColor = function(M) {
        return M.copy(Ue.getClearColor());
      }, this.setClearColor = function() {
        Ue.setClearColor(...arguments);
      }, this.getClearAlpha = function() {
        return Ue.getClearAlpha();
      }, this.setClearAlpha = function() {
        Ue.setClearAlpha(...arguments);
      }, this.clear = function(M = true, z = true, se = true) {
        let K = 0;
        if (M) {
          let j = false;
          if (ie !== null) {
            let Me = ie.texture.format;
            j = m.has(Me);
          }
          if (j) {
            let Me = ie.texture.type, Ee = p.has(Me), be = Ue.getClearColor(), Re = Ue.getClearAlpha(), Le = be.r, He = be.g, Xe = be.b;
            Ee ? (E[0] = Le, E[1] = He, E[2] = Xe, E[3] = Re, V.clearBufferuiv(V.COLOR, 0, E)) : (P[0] = Le, P[1] = He, P[2] = Xe, P[3] = Re, V.clearBufferiv(V.COLOR, 0, P));
          } else K |= V.COLOR_BUFFER_BIT;
        }
        z && (K |= V.DEPTH_BUFFER_BIT, this.state.buffers.depth.setMask(true)), se && (K |= V.STENCIL_BUFFER_BIT, this.state.buffers.stencil.setMask(4294967295)), K !== 0 && V.clear(K);
      }, this.clearColor = function() {
        this.clear(true, false, false);
      }, this.clearDepth = function() {
        this.clear(false, true, false);
      }, this.clearStencil = function() {
        this.clear(false, false, true);
      }, this.setNodesHandler = function(M) {
        M.setRenderer(this), W = M;
      }, this.dispose = function() {
        t.removeEventListener("webglcontextlost", ft, false), t.removeEventListener("webglcontextrestored", Qe, false), t.removeEventListener("webglcontextcreationerror", En, false), Ue.dispose(), te.dispose(), he.dispose(), Q.dispose(), fe.dispose(), A.dispose(), Se.dispose(), ue.dispose(), T.dispose(), Ie.dispose(), Ie.removeEventListener("sessionstart", Zc), Ie.removeEventListener("sessionend",
        Jc), Ui.stop();
      };
      function ft(M) {
        M.preventDefault(), pc("WebGLRenderer: Context Lost."), G = true;
      }
      function Qe() {
        pc("WebGLRenderer: Context Restored."), G = false;
        let M = q.autoReset, z = Ce.enabled, se = Ce.autoUpdate, K = Ce.needsUpdate, j = Ce.type;
        De(), q.autoReset = M, Ce.enabled = z, Ce.autoUpdate = se, Ce.needsUpdate = K, Ce.type = j;
      }
      function En(M) {
        Oe("WebGLRenderer: A WebGL context could not be created. Reason: ", M.statusMessage);
      }
      function Bn(M) {
        let z = M.target;
        z.removeEventListener("dispose", Bn), bd(z);
      }
      function bd(M) {
        Md(M), Q.remove(M);
      }
      function Md(M) {
        let z = Q.get(M).programs;
        z !== void 0 && (z.forEach(function(se) {
          T.releaseProgram(se);
        }), M.isShaderMaterial && T.releaseShaderCache(M));
      }
      this.renderBufferDirect = function(M, z, se, K, j, Me) {
        z === null && (z = Ut);
        let Ee = j.isMesh && j.matrixWorld.determinant() < 0, be = Td(M, z, se, K, j);
        x.setMaterial(K, Ee);
        let Re = se.index, Le = 1;
        if (K.wireframe === true) {
          if (Re = b.getWireframeAttribute(se), Re === void 0) return;
          Le = 2;
        }
        let He = se.drawRange, Xe = se.attributes.position, Pe = He.start * Le, et = (He.start + He.count) * Le;
        Me !== null && (Pe = Math.max(Pe, Me.start * Le), et = Math.min(et, (Me.start + Me.count) * Le)), Re !== null ? (Pe = Math.max(Pe, 0), et = Math.min(et, Re.count)) : Xe != null && (Pe = Math.max(Pe, 0), et = Math.min(et, Xe.count));
        let At = et - Pe;
        if (At < 0 || At === 1 / 0) return;
        Se.setup(j, K, be, se, Re);
        let mt, ct = pe;
        if (Re !== null && (mt = R.get(Re), ct = ce, ct.setIndex(mt)), j.isMesh) K.wireframe === true ? (x.setLineWidth(K.wireframeLinewidth * _t()), ct.setMode(V.LINES)) : ct.setMode(V.TRIANGLES);
        else if (j.isLine) {
          let Wt = K.linewidth;
          Wt === void 0 && (Wt = 1), x.setLineWidth(Wt * _t()), j.isLineSegments ? ct.setMode(V.LINES) : j.isLineLoop ? ct.setMode(V.LINE_LOOP) : ct.setMode(V.LINE_STRIP);
        } else j.isPoints ? ct.setMode(V.POINTS) : j.isSprite && ct.setMode(V.TRIANGLES);
        if (j.isBatchedMesh) if (je.get("WEBGL_multi_draw")) ct.renderMultiDraw(j._multiDrawStarts, j._multiDrawCounts, j._multiDrawCount);
        else {
          let Wt = j._multiDrawStarts, Te = j._multiDrawCounts, Zt = j._multiDrawCount, Je = Re ? R.get(Re).bytesPerElement : 1, pn = Q.get(K).currentProgram.getUniforms();
          for (let kn = 0; kn < Zt; kn++) pn.setValue(V, "_gl_DrawID", kn), ct.render(Wt[kn] / Je, Te[kn]);
        }
        else if (j.isInstancedMesh) ct.renderInstances(Pe, At, j.count);
        else if (se.isInstancedBufferGeometry) {
          let Wt = se._maxInstanceCount !== void 0 ? se._maxInstanceCount : 1 / 0, Te = Math.min(se.instanceCount, Wt);
          ct.renderInstances(Pe, At, Te);
        } else ct.render(Pe, At);
      };
      function $c(M, z, se, K) {
        W !== null && M.isNodeMaterial && W.setObject(K, M), ze === true && ve.setState(M, se, false), M.transparent === true && M.side === Xn && M.forceSinglePass === false ? (M.side = en, M.needsUpdate = true, kr(M, z, K), M.side = wi, M.needsUpdate = true, kr(M, z, K), M.side = Xn) : kr(M, z, K);
      }
      this.compile = function(M, z, se = null) {
        se === null && (se = M), W !== null && W.renderStart(M, z, se), w = he.get(se), w.init(z), _.push(w), se.traverseVisible(function(j) {
          j.isLight && j.layers.test(z.layers) && (w.pushLight(j), j.castShadow && w.pushShadow(j));
        }), M !== se && M.traverseVisible(function(j) {
          j.isLight && j.layers.test(z.layers) && (w.pushLight(j), j.castShadow && w.pushShadow(j));
        }), w.setupLights(), W !== null && W.updateLights(w.state.lightsArray), it = this.localClippingEnabled, ze = ve.init(this.clippingPlanes, it), ze === true && ve.setGlobalState(this.clippingPlanes, z), W !== null && Ce.render(w.state.shadowsArray, se, z);
        let K = /* @__PURE__ */ new Set();
        return M.traverse(function(j) {
          if (!(j.isMesh || j.isPoints || j.isLine || j.isSprite)) return;
          let Me = j.material;
          if (Me) if (Array.isArray(Me)) for (let Ee = 0; Ee < Me.length; Ee++) {
            let be = Me[Ee];
            $c(be, se, z, j), K.add(be);
          }
          else $c(Me, se, z, j), K.add(Me);
        }), w = _.pop(), W !== null && W.renderEnd(), K;
      }, this.compileAsync = function(M, z, se = null) {
        let K = this.compile(M, z, se);
        return new Promise((j) => {
          function Me() {
            if (K.forEach(function(Ee) {
              let Re = Q.get(Ee).currentProgram;
              (Re === void 0 || Re.isReady()) && K.delete(Ee);
            }), K.size === 0) {
              j(M);
              return;
            }
            setTimeout(Me, 10);
          }
          je.get("KHR_parallel_shader_compile") !== null ? Me() : setTimeout(Me, 10);
        });
      };
      let sl = null;
      function Sd(M) {
        sl && sl(M);
      }
      function Zc() {
        Ui.stop();
      }
      function Jc() {
        Ui.start();
      }
      let Ui = new Xu();
      Ui.setAnimationLoop(Sd), typeof self < "u" && Ui.setContext(self), this.setAnimationLoop = function(M) {
        sl = M, Ie.setAnimationLoop(M), M === null ? Ui.stop() : Ui.start();
      }, Ie.addEventListener("sessionstart", Zc), Ie.addEventListener("sessionend", Jc), this.render = function(M, z) {
        if (z !== void 0 && z.isCamera !== true) {
          Oe("WebGLRenderer.render: camera is not an instance of THREE.Camera.");
          return;
        }
        if (G === true) return;
        W !== null && W.renderStart(M, z);
        let se = Ie.enabled === true && Ie.isPresenting === true, K = C !== null && (ie === null || se) && C.begin(N, ie);
        if (M.matrixWorldAutoUpdate === true && M.updateMatrixWorld(), z.parent === null && z.matrixWorldAutoUpdate === true && z.updateMatrixWorld(), Ie.enabled === true && Ie.isPresenting === true && (C === null || C.isCompositing() === false) && (Ie.cameraAutoUpdate === true && Ie.updateCamera(z), z = Ie.getCamera()), M.isScene === true && M.onBeforeRender(N, M, z, ie), w = he.get(M, _.length),
        w.init(z), w.state.textureUnits = oe.getTextureUnits(), _.push(w), Ge.multiplyMatrices(z.projectionMatrix, z.matrixWorldInverse), Ne.setFromProjectionMatrix(Ge, In, z.reversedDepth), it = this.localClippingEnabled, ze = ve.init(this.clippingPlanes, it), S = te.get(M, I.length), S.init(), I.push(S), Ie.enabled === true && Ie.isPresenting === true) {
          let Ee = N.xr.getDepthSensingMesh();
          Ee !== null && rl(Ee, z, -1 / 0, N.sortObjects);
        }
        rl(M, z, 0, N.sortObjects), S.finish(), W !== null && W.updateLights(w.state.lightsArray), N.sortObjects === true && S.sort(de, we), dt = Ie.enabled === false || Ie.isPresenting === false || Ie.hasDepthSensing() === false, dt && Ue.addToRenderList(S, M), this.info.render.frame++, this.info.autoReset === true && this.info.reset(), ze === true && ve.beginShadows();
        let j = w.state.shadowsArray;
        if (Ce.render(j, M, z), ze === true && ve.endShadows(), (K && C.hasRenderPass()) === false) {
          let Ee = S.opaque, be = S.transmissive;
          if (w.setupLights(), z.isArrayCamera) {
            let Re = z.cameras;
            if (be.length > 0) for (let Le = 0, He = Re.length; Le < He; Le++) {
              let Xe = Re[Le];
              jc(Ee, be, M, Xe);
            }
            dt && Ue.render(M);
            for (let Le = 0, He = Re.length; Le < He; Le++) {
              let Xe = Re[Le];
              Kc(S, M, Xe, Xe.viewport);
            }
          } else be.length > 0 && jc(Ee, be, M, z), dt && Ue.render(M), Kc(S, M, z);
        }
        ie !== null && H === 0 && (oe.updateMultisampleRenderTarget(ie), oe.updateRenderTargetMipmap(ie)), K && C.end(N), M.isScene === true && M.onAfterRender(N, M, z), Se.resetDefaultState(), Z = -1, ae = null, _.pop(), _.length > 0 ? (w = _[_.length - 1], oe.setTextureUnits(w.state.textureUnits), ze === true && ve.setGlobalState(N.clippingPlanes, w.state.camera)) : w = null, I.pop(), I.length >
        0 ? S = I[I.length - 1] : S = null, W !== null && W.renderEnd();
      };
      function rl(M, z, se, K) {
        if (M.visible === false) return;
        if (M.layers.test(z.layers)) {
          if (M.isGroup) se = M.renderOrder;
          else if (M.isLOD) M.autoUpdate === true && M.update(z);
          else if (M.isLightProbeGrid) w.pushLightProbeGrid(M);
          else if (M.isLight) w.pushLight(M), M.castShadow && w.pushShadow(M);
          else if (M.isSprite) {
            if (!M.frustumCulled || M.intersectsFrustum(Ne)) {
              K && St.setFromMatrixPosition(M.matrixWorld).applyMatrix4(Ge);
              let Ee = A.update(M), be = M.material;
              be.visible && S.push(M, Ee, be, se, St.z, null, z);
            }
          } else if ((M.isMesh || M.isLine || M.isPoints) && (!M.frustumCulled || Ne.intersectsObject(M))) {
            let Ee = A.update(M), be = M.material;
            if (K && (M.boundingSphere !== void 0 ? (M.boundingSphere === null && M.computeBoundingSphere(), St.copy(M.boundingSphere.center)) : (Ee.boundingSphere === null && Ee.computeBoundingSphere(), St.copy(Ee.boundingSphere.center)), St.applyMatrix4(M.matrixWorld).applyMatrix4(Ge)), Array.isArray(be)) {
              let Re = Ee.groups;
              for (let Le = 0, He = Re.length; Le < He; Le++) {
                let Xe = Re[Le], Pe = be[Xe.materialIndex];
                Pe && Pe.visible && S.push(M, Ee, Pe, se, St.z, Xe, z);
              }
            } else be.visible && S.push(M, Ee, be, se, St.z, null, z);
          }
        }
        let Me = M.children;
        for (let Ee = 0, be = Me.length; Ee < be; Ee++) rl(Me[Ee], z, se, K);
      }
      function Kc(M, z, se, K) {
        let { opaque: j, transmissive: Me, transparent: Ee } = M;
        w.setupLightsView(se), ze === true && ve.setGlobalState(N.clippingPlanes, se), K && x.viewport(le.copy(K)), j.length > 0 && Br(j, z, se), Me.length > 0 && Br(Me, z, se), Ee.length > 0 && Br(Ee, z, se), x.buffers.depth.setTest(true), x.buffers.depth.setMask(true), x.buffers.color.setMask(true), x.setPolygonOffset(false);
      }
      function jc(M, z, se, K) {
        if ((se.isScene === true ? se.overrideMaterial : null) !== null) return;
        if (w.state.transmissionRenderTarget[K.id] === void 0) {
          let Pe = je.has("EXT_color_buffer_half_float") || je.has("EXT_color_buffer_float");
          w.state.transmissionRenderTarget[K.id] = new rn(1, 1, { generateMipmaps: true, type: Pe ? Un : an, minFilter: Ei, samples: Math.max(4, L.samples), stencilBuffer: r, resolveDepthBuffer: false, resolveStencilBuffer: false, storeMultisampledDepthBuffer: false, storeMultisampledStencilBuffer: false, colorSpace: qe.workingColorSpace });
        }
        let Me = w.state.transmissionRenderTarget[K.id], Ee = K.viewport || le;
        Me.setSize(Ee.z * N.transmissionResolutionScale, Ee.w * N.transmissionResolutionScale);
        let be = N.getRenderTarget(), Re = N.getActiveCubeFace(), Le = N.getActiveMipmapLevel();
        N.setRenderTarget(Me), N.getClearColor(re), ee = N.getClearAlpha(), ee < 1 && N.setClearColor(16777215, 0.5), N.clear(), dt && Ue.render(se);
        let He = N.toneMapping;
        N.toneMapping = Ln;
        let Xe = K.viewport;
        if (K.viewport !== void 0 && (K.viewport = void 0), w.setupLightsView(K), ze === true && ve.setGlobalState(N.clippingPlanes, K), Br(M, se, K), oe.updateMultisampleRenderTarget(Me), oe.updateRenderTargetMipmap(Me), je.has("WEBGL_multisampled_render_to_texture") === false) {
          let Pe = false;
          for (let et = 0, At = z.length; et < At; et++) {
            let mt = z[et], { object: ct, geometry: Wt, material: Te, group: Zt } = mt;
            if (Te.side === Xn && ct.layers.test(K.layers)) {
              let Je = Te.side;
              Te.side = en, Te.needsUpdate = true, Qc(ct, se, K, Wt, Te, Zt), Te.side = Je, Te.needsUpdate = true, Pe = true;
            }
          }
          Pe === true && (oe.updateMultisampleRenderTarget(Me), oe.updateRenderTargetMipmap(Me));
        }
        N.setRenderTarget(be, Re, Le), N.setClearColor(re, ee), Xe !== void 0 && (K.viewport = Xe), N.toneMapping = He;
      }
      function Br(M, z, se) {
        let K = z.isScene === true ? z.overrideMaterial : null;
        for (let j = 0, Me = M.length; j < Me; j++) {
          let Ee = M[j], { object: be, geometry: Re, group: Le } = Ee, He = Ee.material;
          He.allowOverride === true && K !== null && (He = K), be.layers.test(se.layers) && Qc(be, z, se, Re, He, Le);
        }
      }
      function Qc(M, z, se, K, j, Me) {
        W !== null && j.isNodeMaterial && W.setObject(M, j), M.onBeforeRender(N, z, se, K, j, Me), M.modelViewMatrix.multiplyMatrices(se.matrixWorldInverse, M.matrixWorld), M.normalMatrix.getNormalMatrix(M.modelViewMatrix), j.onBeforeRender(N, z, se, K, M, Me), j.transparent === true && j.side === Xn && j.forceSinglePass === false ? (j.side = en, j.needsUpdate = true, N.renderBufferDirect(se, z, K,
        j, M, Me), j.side = wi, j.needsUpdate = true, N.renderBufferDirect(se, z, K, j, M, Me), j.side = Xn) : N.renderBufferDirect(se, z, K, j, M, Me), M.onAfterRender(N, z, se, K, j, Me);
      }
      function kr(M, z, se) {
        z.isScene !== true && (z = Ut);
        let K = Q.get(M), j = w.state.lights, Me = w.state.shadowsArray, Ee = j.state.version, be = T.getParameters(M, j.state, Me, z, se, w.state.lightProbeGridArray), Re = T.getProgramCacheKey(be), Le = K.programs;
        K.environment = M.isMeshStandardMaterial || M.isMeshLambertMaterial || M.isMeshPhongMaterial ? z.environment : null, K.fog = z.fog;
        let He = M.isMeshStandardMaterial || M.isMeshLambertMaterial && !M.envMap || M.isMeshPhongMaterial && !M.envMap;
        K.envMap = fe.get(M.envMap || K.environment, He), K.envMapRotation = K.environment !== null && M.envMap === null ? z.environmentRotation : M.envMapRotation, Le === void 0 && (M.addEventListener("dispose", Bn), Le = /* @__PURE__ */ new Map(), K.programs = Le);
        let Xe = Le.get(Re);
        if (Xe !== void 0) {
          if (K.currentProgram === Xe && K.lightsStateVersion === Ee) return th(M, be), Xe;
        } else be.uniforms = T.getUniforms(M), W !== null && M.isNodeMaterial && W.build(M, se, be), M.onBeforeCompile(be, N), Xe = T.acquireProgram(be, Re), Le.set(Re, Xe), K.uniforms = be.uniforms;
        let Pe = K.uniforms;
        return (!M.isShaderMaterial && !M.isRawShaderMaterial || M.clipping === true) && (Pe.clippingPlanes = ve.uniform), th(M, be), K.needsLights = Ad(M), K.lightsStateVersion = Ee, K.needsLights && (Pe.ambientLightColor.value = j.state.ambient, Pe.lightProbe.value = j.state.probe, Pe.sunLights.value = j.state.sun, Pe.sunLightShadows.value = j.state.sunShadow, Pe.directionalLights.value = j.state.
        directional, Pe.directionalLightShadows.value = j.state.directionalShadow, Pe.spotLights.value = j.state.spot, Pe.spotLightShadows.value = j.state.spotShadow, Pe.rectAreaLights.value = j.state.rectArea, Pe.ltc_1.value = j.state.rectAreaLTC1, Pe.ltc_2.value = j.state.rectAreaLTC2, Pe.pointLights.value = j.state.point, Pe.pointLightShadows.value = j.state.pointShadow, Pe.hemisphereLights.value =
        j.state.hemi, Pe.sunShadowMatrix.value = j.state.sunShadowMatrix, Pe.sunShadowCascade.value = j.state.sunShadowCascade, Pe.directionalShadowMatrix.value = j.state.directionalShadowMatrix, Pe.spotLightMatrix.value = j.state.spotLightMatrix, Pe.spotLightMap.value = j.state.spotLightMap, Pe.pointShadowMatrix.value = j.state.pointShadowMatrix), K.lightProbeGrid = w.state.lightProbeGridArray.length >
        0, K.currentProgram = Xe, K.uniformsList = null, Xe;
      }
      function eh(M) {
        if (M.uniformsList === null) {
          let z = M.currentProgram.getUniforms();
          M.uniformsList = Ns.seqWithValue(z.seq, M.uniforms);
        }
        return M.uniformsList;
      }
      function th(M, z) {
        let se = Q.get(M);
        se.outputColorSpace = z.outputColorSpace, se.batching = z.batching, se.batchingColor = z.batchingColor, se.instancing = z.instancing, se.instancingColor = z.instancingColor, se.instancingMorph = z.instancingMorph, se.skinning = z.skinning, se.morphTargets = z.morphTargets, se.morphNormals = z.morphNormals, se.morphColors = z.morphColors, se.morphTargetsCount = z.morphTargetsCount, se.numClippingPlanes =
        z.numClippingPlanes, se.numIntersection = z.numClipIntersection, se.vertexAlphas = z.vertexAlphas, se.vertexTangents = z.vertexTangents, se.toneMapping = z.toneMapping;
      }
      function wd(M, z) {
        if (M.length === 0) return null;
        if (M.length === 1) return M[0].texture !== null ? M[0] : null;
        v.setFromMatrixPosition(z.matrixWorld);
        for (let se = 0, K = M.length; se < K; se++) {
          let j = M[se];
          if (j.texture !== null && j.boundingBox.containsPoint(v)) return j;
        }
        return null;
      }
      function Td(M, z, se, K, j) {
        z.isScene !== true && (z = Ut), oe.resetTextureUnits();
        let Me = z.fog, Ee = K.isMeshStandardMaterial || K.isMeshLambertMaterial || K.isMeshPhongMaterial ? z.environment : null, be = ie === null ? N.outputColorSpace : ie.isXRRenderTarget === true ? ie.texture.colorSpace : qe.workingColorSpace, Re = K.isMeshStandardMaterial || K.isMeshLambertMaterial && !K.envMap || K.isMeshPhongMaterial && !K.envMap, Le = fe.get(K.envMap || Ee, Re), He = K.vertexColors ===
        true && !!se.attributes.color && se.attributes.color.itemSize === 4, Xe = !!se.attributes.tangent && (!!K.normalMap || K.anisotropy > 0), Pe = !!se.morphAttributes.position, et = !!se.morphAttributes.normal, At = !!se.morphAttributes.color, mt = Ln;
        K.toneMapped && (ie === null || ie.isXRRenderTarget === true) && (mt = N.toneMapping);
        let ct = se.morphAttributes.position || se.morphAttributes.normal || se.morphAttributes.color, Wt = ct !== void 0 ? ct.length : 0, Te = Q.get(K), Zt = w.state.lights;
        if (ze === true && (it === true || M !== ae)) {
          let pt = M === ae && K.id === Z;
          ve.setState(K, M, pt);
        }
        let Je = false;
        K.version === Te.__version ? (Te.needsLights && Te.lightsStateVersion !== Zt.state.version || Te.outputColorSpace !== be || j.isBatchedMesh && Te.batching === false || !j.isBatchedMesh && Te.batching === true || j.isBatchedMesh && Te.batchingColor === true && j._colorsTexture === null || j.isBatchedMesh && Te.batchingColor === false && j._colorsTexture !== null || j.isInstancedMesh && Te.instancing ===
        false || !j.isInstancedMesh && Te.instancing === true || j.isSkinnedMesh && Te.skinning === false || !j.isSkinnedMesh && Te.skinning === true || j.isInstancedMesh && Te.instancingColor === true && j.instanceColor === null || j.isInstancedMesh && Te.instancingColor === false && j.instanceColor !== null || j.isInstancedMesh && Te.instancingMorph === true && j.morphTexture === null || j.isInstancedMesh &&
        Te.instancingMorph === false && j.morphTexture !== null || Te.envMap !== Le || K.fog === true && Te.fog !== Me || Te.numClippingPlanes !== void 0 && (Te.numClippingPlanes !== ve.numPlanes || Te.numIntersection !== ve.numIntersection) || Te.vertexAlphas !== He || Te.vertexTangents !== Xe || Te.morphTargets !== Pe || Te.morphNormals !== et || Te.morphColors !== At || Te.toneMapping !== mt ||
        Te.morphTargetsCount !== Wt || !!Te.lightProbeGrid != w.state.lightProbeGridArray.length > 0) && (Je = true) : (Je = true, Te.__version = K.version);
        let pn = Te.currentProgram;
        Je === true && (pn = kr(K, z, j), W && K.isNodeMaterial && W.onUpdateProgram(K, pn, Te));
        let kn = false, li = false, Ki = false, ot = pn.getUniforms(), wt = Te.uniforms;
        if (x.useProgram(pn.program) && (kn = true, li = true, Ki = true), K.id !== Z && (Z = K.id, li = true), Te.needsLights) {
          let pt = wd(w.state.lightProbeGridArray, j);
          Te.lightProbeGrid !== pt && (Te.lightProbeGrid = pt, li = true);
        }
        if (kn || ae !== M) {
          x.buffers.depth.getReversed() && M.reversedDepth !== true && (M._reversedDepth = true, M.updateProjectionMatrix()), ot.setValue(V, "projectionMatrix", M.projectionMatrix), ot.setValue(V, "viewMatrix", M.matrixWorldInverse);
          let hi = ot.map.cameraPosition;
          hi !== void 0 && hi.setValue(V, st.setFromMatrixPosition(M.matrixWorld)), L.logarithmicDepthBuffer && ot.setValue(V, "logDepthBufFC", 2 / (Math.log(M.far + 1) / Math.LN2)), (K.isMeshPhongMaterial || K.isMeshToonMaterial || K.isMeshLambertMaterial || K.isMeshBasicMaterial || K.isMeshStandardMaterial || K.isShaderMaterial) && ot.setValue(V, "isOrthographic", M.isOrthographicCamera === true),
          ae !== M && (ae = M, li = true, Ki = true);
        }
        if (Te.needsLights && (Zt.state.sunShadowMap.length > 0 && ot.setValue(V, "sunShadowMap", Zt.state.sunShadowMap, oe), Zt.state.directionalShadowMap.length > 0 && ot.setValue(V, "directionalShadowMap", Zt.state.directionalShadowMap, oe), Zt.state.spotShadowMap.length > 0 && ot.setValue(V, "spotShadowMap", Zt.state.spotShadowMap, oe), Zt.state.pointShadowMap.length > 0 && ot.setValue(V, "poi\
ntShadowMap", Zt.state.pointShadowMap, oe)), j.isSkinnedMesh) {
          ot.setOptional(V, j, "bindMatrix"), ot.setOptional(V, j, "bindMatrixInverse");
          let pt = j.skeleton;
          pt && (pt.boneTexture === null && pt.computeBoneTexture(), ot.setValue(V, "boneTexture", pt.boneTexture, oe));
        }
        j.isBatchedMesh && (ot.setOptional(V, j, "batchingTexture"), ot.setValue(V, "batchingTexture", j._matricesTexture, oe), ot.setOptional(V, j, "batchingIdTexture"), ot.setValue(V, "batchingIdTexture", j._indirectTexture, oe), ot.setOptional(V, j, "batchingColorTexture"), j._colorsTexture !== null && ot.setValue(V, "batchingColorTexture", j._colorsTexture, oe));
        let ci = se.morphAttributes;
        if ((ci.position !== void 0 || ci.normal !== void 0 || ci.color !== void 0) && k.update(j, se, pn), (li || Te.receiveShadow !== j.receiveShadow) && (Te.receiveShadow = j.receiveShadow, ot.setValue(V, "receiveShadow", j.receiveShadow)), (K.isMeshStandardMaterial || K.isMeshLambertMaterial || K.isMeshPhongMaterial) && K.envMap === null && z.environment !== null && (wt.envMapIntensity.value =
        z.environmentIntensity), wt.dfgLUT !== void 0 && (wt.dfgLUT.value = lx()), li) {
          if (ot.setValue(V, "toneMappingExposure", N.toneMappingExposure), Te.needsLights && Ed(wt, Ki), Me && K.fog === true && J.refreshFogUniforms(wt, Me), J.refreshMaterialUniforms(wt, K, X, O, w.state.transmissionRenderTarget[M.id]), Te.needsLights && Te.lightProbeGrid) {
            let pt = Te.lightProbeGrid;
            wt.probesSH.value = pt.texture, wt.probesMin.value.copy(pt.boundingBox.min), wt.probesMax.value.copy(pt.boundingBox.max), wt.probesResolution.value.copy(pt.resolution);
          }
          Ns.upload(V, eh(Te), wt, oe);
        }
        if (K.isShaderMaterial && K.uniformsNeedUpdate === true && (Ns.upload(V, eh(Te), wt, oe), K.uniformsNeedUpdate = false), K.isSpriteMaterial && ot.setValue(V, "center", j.center), ot.setValue(V, "modelViewMatrix", j.modelViewMatrix), ot.setValue(V, "normalMatrix", j.normalMatrix), ot.setValue(V, "modelMatrix", j.matrixWorld), K.uniformsGroups !== void 0) {
          let pt = K.uniformsGroups;
          for (let hi = 0, ji = pt.length; hi < ji; hi++) {
            let ih = pt[hi];
            ue.update(ih, pn), ue.bind(ih, pn);
          }
        }
        return pn;
      }
      function Ed(M, z) {
        M.ambientLightColor.needsUpdate = z, M.lightProbe.needsUpdate = z, M.sunLights.needsUpdate = z, M.sunLightShadows.needsUpdate = z, M.directionalLights.needsUpdate = z, M.directionalLightShadows.needsUpdate = z, M.pointLights.needsUpdate = z, M.pointLightShadows.needsUpdate = z, M.spotLights.needsUpdate = z, M.spotLightShadows.needsUpdate = z, M.rectAreaLights.needsUpdate = z, M.hemisphereLights.
        needsUpdate = z;
      }
      function Ad(M) {
        return M.isMeshLambertMaterial || M.isMeshToonMaterial || M.isMeshPhongMaterial || M.isMeshStandardMaterial || M.isShadowMaterial || M.isShaderMaterial && M.lights === true;
      }
      this.getActiveCubeFace = function() {
        return F;
      }, this.getActiveMipmapLevel = function() {
        return H;
      }, this.getRenderTarget = function() {
        return ie;
      }, this.setRenderTargetTextures = function(M, z, se) {
        let K = Q.get(M);
        K.__autoAllocateDepthBuffer = M.resolveDepthBuffer === false, K.__autoAllocateDepthBuffer === false && (K.__useRenderToTexture = false), Q.get(M.texture).__webglTexture = z, Q.get(M.depthTexture).__webglTexture = K.__autoAllocateDepthBuffer ? void 0 : se, K.__hasExternalTextures = true;
      }, this.setRenderTargetFramebuffer = function(M, z) {
        let se = Q.get(M);
        se.__webglFramebuffer = z, se.__useDefaultFramebuffer = z === void 0;
      }, this.setRenderTarget = function(M, z = 0, se = 0) {
        ie = M, F = z, H = se;
        let K = null, j = false, Me = false;
        if (M) {
          let be = Q.get(M);
          if (be.__useDefaultFramebuffer !== void 0) {
            x.bindFramebuffer(V.FRAMEBUFFER, be.__webglFramebuffer), le.copy(M.viewport), me.copy(M.scissor), _e = M.scissorTest, x.viewport(le), x.scissor(me), x.setScissorTest(_e), Z = -1;
            return;
          } else if (be.__webglFramebuffer === void 0) oe.setupRenderTarget(M);
          else if (be.__hasExternalTextures) oe.rebindTextures(M, Q.get(M.texture).__webglTexture, Q.get(M.depthTexture).__webglTexture);
          else if (M.depthBuffer) {
            let He = M.depthTexture;
            if (be.__boundDepthTexture !== He) {
              if (He !== null && Q.has(He) && (M.width !== He.image.width || M.height !== He.image.height)) throw new Error("THREE.WebGLRenderer: Attached DepthTexture is initialized to the incorrect size.");
              oe.setupDepthRenderbuffer(M);
            }
          }
          let Re = M.texture;
          (Re.isData3DTexture || Re.isDataArrayTexture || Re.isCompressedArrayTexture) && (Me = true);
          let Le = Q.get(M).__webglFramebuffer;
          M.isWebGLCubeRenderTarget ? (Array.isArray(Le[z]) ? K = Le[z][se] : K = Le[z], j = true) : M.samples > 0 && oe.useMultisampledRTT(M) === false ? K = Q.get(M).__webglMultisampledFramebuffer : Array.isArray(Le) ? K = Le[se] : K = Le, le.copy(M.viewport), me.copy(M.scissor), _e = M.scissorTest;
        } else le.copy(ge).multiplyScalar(X).floor(), me.copy(ke).multiplyScalar(X).floor(), _e = ut;
        if (se !== 0 && (K = Y), x.bindFramebuffer(V.FRAMEBUFFER, K) && x.drawBuffers(M, K), x.viewport(le), x.scissor(me), x.setScissorTest(_e), j) {
          let be = Q.get(M.texture);
          V.framebufferTexture2D(V.FRAMEBUFFER, V.COLOR_ATTACHMENT0, V.TEXTURE_CUBE_MAP_POSITIVE_X + z, be.__webglTexture, se);
        } else if (Me) {
          let be = z;
          for (let Re = 0; Re < M.textures.length; Re++) {
            let Le = Q.get(M.textures[Re]);
            V.framebufferTextureLayer(V.FRAMEBUFFER, V.COLOR_ATTACHMENT0 + Re, Le.__webglTexture, se, be);
          }
        } else if (M !== null && se !== 0) {
          let be = Q.get(M.texture);
          V.framebufferTexture2D(V.FRAMEBUFFER, V.COLOR_ATTACHMENT0, V.TEXTURE_2D, be.__webglTexture, se);
        }
        Z = -1;
      };
      function nh(M) {
        let z = Q.get(M);
        return (z.__readFormat !== M.format || z.__readType !== M.type) && (z.__readFormat = M.format, z.__readType = M.type, z.__formatReadable = L.textureFormatReadable(M.format), z.__typeReadable = L.textureTypeReadable(M.type)), z;
      }
      this.readRenderTargetPixels = function(M, z, se, K, j, Me, Ee, be = 0) {
        if (!(M && M.isWebGLRenderTarget)) {
          Oe("WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");
          return;
        }
        let Re = Q.get(M).__webglFramebuffer;
        if (M.isWebGLCubeRenderTarget && Ee !== void 0 && (Re = Re[Ee]), Re) {
          x.bindFramebuffer(V.FRAMEBUFFER, Re);
          try {
            let Le = M.textures[be], He = Le.format, Xe = Le.type;
            M.textures.length > 1 && V.readBuffer(V.COLOR_ATTACHMENT0 + be);
            let Pe = nh(Le);
            if (Pe.__formatReadable === false) {
              Oe("WebGLRenderer.readRenderTargetPixels: renderTarget is not in RGBA or implementation defined format.");
              return;
            }
            if (Pe.__typeReadable === false) {
              Oe("WebGLRenderer.readRenderTargetPixels: renderTarget is not in UnsignedByteType or implementation defined type.");
              return;
            }
            z >= 0 && z <= M.width - K && se >= 0 && se <= M.height - j && V.readPixels(z, se, K, j, xe.convert(He), xe.convert(Xe), Me);
          } finally {
            let Le = ie !== null ? Q.get(ie).__webglFramebuffer : null;
            x.bindFramebuffer(V.FRAMEBUFFER, Le);
          }
        }
      }, this.readRenderTargetPixelsAsync = async function(M, z, se, K, j, Me, Ee, be = 0) {
        if (!(M && M.isWebGLRenderTarget)) throw new Error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");
        let Re = Q.get(M).__webglFramebuffer;
        if (M.isWebGLCubeRenderTarget && Ee !== void 0 && (Re = Re[Ee]), Re) if (z >= 0 && z <= M.width - K && se >= 0 && se <= M.height - j) {
          x.bindFramebuffer(V.FRAMEBUFFER, Re);
          let Le = M.textures[be], He = Le.format, Xe = Le.type;
          M.textures.length > 1 && V.readBuffer(V.COLOR_ATTACHMENT0 + be);
          let Pe = nh(Le);
          if (Pe.__formatReadable === false) throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in RGBA or implementation defined format.");
          if (Pe.__typeReadable === false) throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in UnsignedByteType or implementation defined type.");
          let et = V.createBuffer();
          V.bindBuffer(V.PIXEL_PACK_BUFFER, et), V.bufferData(V.PIXEL_PACK_BUFFER, Me.byteLength, V.STREAM_READ), V.readPixels(z, se, K, j, xe.convert(He), xe.convert(Xe), 0), V.bindBuffer(V.PIXEL_PACK_BUFFER, null);
          let At = ie !== null ? Q.get(ie).__webglFramebuffer : null;
          x.bindFramebuffer(V.FRAMEBUFFER, At);
          let mt = V.fenceSync(V.SYNC_GPU_COMMANDS_COMPLETE, 0);
          return V.flush(), await _u(V, mt, 4), V.bindBuffer(V.PIXEL_PACK_BUFFER, et), V.getBufferSubData(V.PIXEL_PACK_BUFFER, 0, Me), V.bindBuffer(V.PIXEL_PACK_BUFFER, null), V.deleteBuffer(et), V.deleteSync(mt), Me;
        } else throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: requested read bounds are out of range.");
      }, this.copyFramebufferToTexture = function(M, z = null, se = 0) {
        let K = Math.pow(2, -se), j = Math.floor(M.image.width * K), Me = Math.floor(M.image.height * K), Ee = z !== null ? z.x : 0, be = z !== null ? z.y : 0;
        oe.setTexture2D(M, 0), V.copyTexSubImage2D(V.TEXTURE_2D, se, 0, 0, Ee, be, j, Me), x.unbindTexture();
      }, this.copyTextureToTexture = function(M, z, se = null, K = null, j = 0, Me = 0) {
        let Ee, be, Re, Le, He, Xe, Pe, et, At, mt = M.isCompressedTexture ? M.mipmaps[Me] : M.image;
        if (se !== null) Ee = se.max.x - se.min.x, be = se.max.y - se.min.y, Re = se.isBox3 ? se.max.z - se.min.z : 1, Le = se.min.x, He = se.min.y, Xe = se.isBox3 ? se.min.z : 0;
        else {
          let wt = Math.pow(2, -j);
          Ee = Math.floor(mt.width * wt), be = Math.floor(mt.height * wt), M.isDataArrayTexture ? Re = mt.depth : M.isData3DTexture ? Re = Math.floor(mt.depth * wt) : Re = 1, Le = 0, He = 0, Xe = 0;
        }
        K !== null ? (Pe = K.x, et = K.y, At = K.z) : (Pe = 0, et = 0, At = 0);
        let ct = xe.convert(z.format), Wt = xe.convert(z.type), Te;
        z.isData3DTexture ? (oe.setTexture3D(z, 0), Te = V.TEXTURE_3D) : z.isDataArrayTexture || z.isCompressedArrayTexture ? (oe.setTexture2DArray(z, 0), Te = V.TEXTURE_2D_ARRAY) : (oe.setTexture2D(z, 0), Te = V.TEXTURE_2D), x.activeTexture(V.TEXTURE0), x.pixelStorei(V.UNPACK_FLIP_Y_WEBGL, z.flipY), x.pixelStorei(V.UNPACK_PREMULTIPLY_ALPHA_WEBGL, z.premultiplyAlpha), x.pixelStorei(V.UNPACK_ALIGNMENT,
        z.unpackAlignment);
        let Zt = x.getParameter(V.UNPACK_ROW_LENGTH), Je = x.getParameter(V.UNPACK_IMAGE_HEIGHT), pn = x.getParameter(V.UNPACK_SKIP_PIXELS), kn = x.getParameter(V.UNPACK_SKIP_ROWS), li = x.getParameter(V.UNPACK_SKIP_IMAGES);
        x.pixelStorei(V.UNPACK_ROW_LENGTH, mt.width), x.pixelStorei(V.UNPACK_IMAGE_HEIGHT, mt.height), x.pixelStorei(V.UNPACK_SKIP_PIXELS, Le), x.pixelStorei(V.UNPACK_SKIP_ROWS, He), x.pixelStorei(V.UNPACK_SKIP_IMAGES, Xe);
        let Ki = M.isDataArrayTexture || M.isData3DTexture, ot = z.isDataArrayTexture || z.isData3DTexture;
        if (M.isDepthTexture) {
          let wt = Q.get(M), ci = Q.get(z), pt = Q.get(wt.__renderTarget), hi = Q.get(ci.__renderTarget);
          x.bindFramebuffer(V.READ_FRAMEBUFFER, pt.__webglFramebuffer), x.bindFramebuffer(V.DRAW_FRAMEBUFFER, hi.__webglFramebuffer);
          for (let ji = 0; ji < Re; ji++) Ki && (V.framebufferTextureLayer(V.READ_FRAMEBUFFER, V.COLOR_ATTACHMENT0, Q.get(M).__webglTexture, j, Xe + ji), V.framebufferTextureLayer(V.DRAW_FRAMEBUFFER, V.COLOR_ATTACHMENT0, Q.get(z).__webglTexture, Me, At + ji)), V.blitFramebuffer(Le, He, Ee, be, Pe, et, Ee, be, V.DEPTH_BUFFER_BIT, V.NEAREST);
          x.bindFramebuffer(V.READ_FRAMEBUFFER, null), x.bindFramebuffer(V.DRAW_FRAMEBUFFER, null);
        } else if (j !== 0 || M.isRenderTargetTexture || Q.has(M)) {
          let wt = Q.get(M), ci = Q.get(z);
          x.bindFramebuffer(V.READ_FRAMEBUFFER, U), x.bindFramebuffer(V.DRAW_FRAMEBUFFER, D);
          for (let pt = 0; pt < Re; pt++) Ki ? V.framebufferTextureLayer(V.READ_FRAMEBUFFER, V.COLOR_ATTACHMENT0, wt.__webglTexture, j, Xe + pt) : V.framebufferTexture2D(V.READ_FRAMEBUFFER, V.COLOR_ATTACHMENT0, V.TEXTURE_2D, wt.__webglTexture, j), ot ? V.framebufferTextureLayer(V.DRAW_FRAMEBUFFER, V.COLOR_ATTACHMENT0, ci.__webglTexture, Me, At + pt) : V.framebufferTexture2D(V.DRAW_FRAMEBUFFER, V.COLOR_ATTACHMENT0,
          V.TEXTURE_2D, ci.__webglTexture, Me), j !== 0 ? V.blitFramebuffer(Le, He, Ee, be, Pe, et, Ee, be, V.COLOR_BUFFER_BIT, V.NEAREST) : ot ? V.copyTexSubImage3D(Te, Me, Pe, et, At + pt, Le, He, Ee, be) : V.copyTexSubImage2D(Te, Me, Pe, et, Le, He, Ee, be);
          x.bindFramebuffer(V.READ_FRAMEBUFFER, null), x.bindFramebuffer(V.DRAW_FRAMEBUFFER, null);
        } else ot ? M.isDataTexture || M.isData3DTexture ? V.texSubImage3D(Te, Me, Pe, et, At, Ee, be, Re, ct, Wt, mt.data) : z.isCompressedArrayTexture ? V.compressedTexSubImage3D(Te, Me, Pe, et, At, Ee, be, Re, ct, mt.data) : V.texSubImage3D(Te, Me, Pe, et, At, Ee, be, Re, ct, Wt, mt) : M.isDataTexture ? V.texSubImage2D(V.TEXTURE_2D, Me, Pe, et, Ee, be, ct, Wt, mt.data) : M.isCompressedTexture ?
        V.compressedTexSubImage2D(V.TEXTURE_2D, Me, Pe, et, mt.width, mt.height, ct, mt.data) : V.texSubImage2D(V.TEXTURE_2D, Me, Pe, et, Ee, be, ct, Wt, mt);
        x.pixelStorei(V.UNPACK_ROW_LENGTH, Zt), x.pixelStorei(V.UNPACK_IMAGE_HEIGHT, Je), x.pixelStorei(V.UNPACK_SKIP_PIXELS, pn), x.pixelStorei(V.UNPACK_SKIP_ROWS, kn), x.pixelStorei(V.UNPACK_SKIP_IMAGES, li), Me === 0 && z.generateMipmaps && V.generateMipmap(Te), x.unbindTexture();
      }, this.initRenderTarget = function(M) {
        Q.get(M).__webglFramebuffer === void 0 && oe.setupRenderTarget(M);
      }, this.initTexture = function(M) {
        M.isCubeTexture ? oe.setTextureCube(M, 0) : M.isData3DTexture ? oe.setTexture3D(M, 0) : M.isDataArrayTexture || M.isCompressedArrayTexture ? oe.setTexture2DArray(M, 0) : oe.setTexture2D(M, 0), x.unbindTexture();
      }, this.resetState = function() {
        F = 0, H = 0, ie = null, x.reset(), Se.reset();
      }, typeof __THREE_DEVTOOLS__ < "u" && __THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe", { detail: this }));
    }
    get coordinateSystem() {
      return In;
    }
    get outputColorSpace() {
      return this._outputColorSpace;
    }
    set outputColorSpace(e) {
      this._outputColorSpace = e;
      let t = this.getContext();
      t.drawingBufferColorSpace = qe._getDrawingBufferColorSpace(e), t.unpackColorSpace = qe._getUnpackColorSpace();
    }
  };
  var Rr = new $();
  function _n(i, e, t, n, s, r) {
    let a = 2 * Math.PI * s / 4, o = Math.max(r - 2 * s, 0), c = Math.PI / 4;
    Rr.copy(e), Rr[n] = 0, Rr.normalize();
    let l = 0.5 * a / (a + o), h = 1 - Rr.angleTo(i) / c;
    return Math.sign(Rr[t]) === 1 ? h * l : o / (a + o) + l + l * (1 - h);
  }
  var $o = class i extends gn {
    constructor(e = 1, t = 1, n = 1, s = 2, r = 0.1) {
      let a = s * 2 + 1;
      if (r = Math.min(e / 2, t / 2, n / 2, r), super(1, 1, 1, a, a, a), this.type = "RoundedBoxGeometry", this.parameters = { width: e, height: t, depth: n, segments: s, radius: r }, a === 1) return;
      let o = this.toNonIndexed();
      this.index = null, this.attributes.position = o.attributes.position, this.attributes.normal = o.attributes.normal, this.attributes.uv = o.attributes.uv;
      let c = new $(), l = new $(), h = new $(e, t, n).divideScalar(2).subScalar(r), d = this.attributes.position.array, u = this.attributes.normal.array, f = this.attributes.uv.array, g = d.length / 6, y = new $(), m = 0.5 / a;
      for (let p = 0, E = 0; p < d.length; p += 3, E += 2) switch (c.fromArray(d, p), l.copy(c), l.x -= Math.sign(l.x) * m, l.y -= Math.sign(l.y) * m, l.z -= Math.sign(l.z) * m, l.normalize(), d[p + 0] = h.x * Math.sign(c.x) + l.x * r, d[p + 1] = h.y * Math.sign(c.y) + l.y * r, d[p + 2] = h.z * Math.sign(c.z) + l.z * r, u[p + 0] = l.x, u[p + 1] = l.y, u[p + 2] = l.z, Math.floor(p / g)) {
        case 0:
          y.set(1, 0, 0), f[E + 0] = _n(y, l, "z", "y", r, n), f[E + 1] = 1 - _n(y, l, "y", "z", r, t);
          break;
        case 1:
          y.set(-1, 0, 0), f[E + 0] = 1 - _n(y, l, "z", "y", r, n), f[E + 1] = 1 - _n(y, l, "y", "z", r, t);
          break;
        case 2:
          y.set(0, 1, 0), f[E + 0] = 1 - _n(y, l, "x", "z", r, e), f[E + 1] = _n(y, l, "z", "x", r, n);
          break;
        case 3:
          y.set(0, -1, 0), f[E + 0] = 1 - _n(y, l, "x", "z", r, e), f[E + 1] = 1 - _n(y, l, "z", "x", r, n);
          break;
        case 4:
          y.set(0, 0, 1), f[E + 0] = 1 - _n(y, l, "x", "y", r, e), f[E + 1] = 1 - _n(y, l, "y", "x", r, t);
          break;
        case 5:
          y.set(0, 0, -1), f[E + 0] = _n(y, l, "x", "y", r, e), f[E + 1] = 1 - _n(y, l, "y", "x", r, t);
          break;
      }
    }
    static fromJSON(e) {
      return new i(e.width, e.height, e.depth, e.segments, e.radius);
    }
  };
  function ju(i, e = 1e-4) {
    e = Math.max(e, Number.EPSILON);
    let t = {}, n = i.getIndex(), s = i.getAttribute("position"), r = n ? n.count : s.count, a = 0, o = Object.keys(i.attributes), c = {}, l = {}, h = [], d = ["getX", "getY", "getZ", "getW"], u = ["setX", "setY", "setZ", "setW"];
    for (let E = 0, P = o.length; E < P; E++) {
      let v = o[E], S = i.attributes[v];
      c[v] = new S.constructor(new S.array.constructor(S.count * S.itemSize), S.itemSize, S.normalized);
      let w = i.morphAttributes[v];
      w && (l[v] || (l[v] = []), w.forEach((I, _) => {
        let C = new I.array.constructor(I.count * I.itemSize);
        l[v][_] = new I.constructor(C, I.itemSize, I.normalized);
      }));
    }
    let f = e * 0.5, g = Math.log10(1 / e), y = Math.pow(10, g), m = f * y;
    for (let E = 0; E < r; E++) {
      let P = n ? n.getX(E) : E, v = "";
      for (let S = 0, w = o.length; S < w; S++) {
        let I = o[S], _ = i.getAttribute(I), C = _.itemSize;
        for (let N = 0; N < C; N++) v += `${Math.trunc(_[d[N]](P) * y + m)},`;
      }
      if (v in t) h.push(t[v]);
      else {
        for (let S = 0, w = o.length; S < w; S++) {
          let I = o[S], _ = i.getAttribute(I), C = i.morphAttributes[I], N = _.itemSize, G = c[I], W = l[I];
          for (let Y = 0; Y < N; Y++) {
            let U = d[Y], D = u[Y];
            if (G[D](a, _[U](P)), C) for (let F = 0, H = C.length; F < H; F++) W[F][D](a, C[F][U](P));
          }
        }
        t[v] = a, h.push(a), a++;
      }
    }
    let p = i.clone();
    for (let E in i.attributes) {
      let P = c[E];
      if (p.setAttribute(E, new P.constructor(P.array.slice(0, a * P.itemSize), P.itemSize, P.normalized)), E in l) for (let v = 0; v < l[E].length; v++) {
        let S = l[E][v];
        p.morphAttributes[E][v] = new S.constructor(S.array.slice(0, a * S.itemSize), S.itemSize, S.normalized);
      }
    }
    return p.setIndex(h), p;
  }
  var $i = 12567766, Os = 6910856, kt = 1054248, Ri = 4279136, Fs = 15926540, Zn = 55551, Qu = 14548991, ed = Math.PI / 2, cx = ju(new $o(1, 1, 1, 1, 0.2).deleteAttribute("uv"));
  function hx(i, e) {
    if (!e) return new gn(...i);
    let t = cx.clone(), n = t.attributes.position, s = t.attributes.normal;
    e = Math.min(e, Math.min(...i) * 0.5);
    for (let r = 0; r < n.count; r++) n.setXYZ(r, Math.sign(n.getX(r)) * (i[0] / 2 - e) + s.getX(r) * e, Math.sign(n.getY(r)) * (i[1] / 2 - e) + s.getY(r) * e, Math.sign(n.getZ(r)) * (i[2] / 2 - e) + s.getZ(r) * e);
    return t;
  }
  var Pr = class {
    indices = [];
    pos = [];
    nor = [];
    tint = [];
    add(e, t, n, s) {
      e.rotateX(s[0]).rotateY(s[1]).rotateZ(s[2]).translate(...t);
      let r = new Ve(n), a = e.attributes.normal, o = e.attributes.position, c = n === Zn || n === Qu ? 1 : 0, l = this.pos.length / 3;
      for (let h = 0; h < (e.index?.count ?? o.count); h++) this.indices.push(l + (e.index ? e.index.getX(h) : h));
      for (let h = 0; h < o.count; h++) this.pos.push(o.getX(h), o.getY(h), o.getZ(h)), this.nor.push(a.getX(h), a.getY(h), a.getZ(h)), this.tint.push(r.r, r.g, r.b, c);
      e.dispose();
    }
    box(e, t, n, s = 0, r = 0, a = 0, o = 0) {
      this.add(hx(t, s), e, n, [r, a, o]);
    }
    dial(e, t, n, s, r = 12, a = ed, o = 0) {
      this.add(new Hi(t, t * 1.06, n, r), e, s, [a, 0, o]);
    }
    mesh(e) {
      let t = new Pt();
      return t.setAttribute("position", new rt(this.pos, 3)), t.setAttribute("normal", new rt(this.nor, 3)), t.setAttribute("tint", new rt(this.tint, 4)), t.setIndex(this.indices), new nt(t, e);
    }
  };
  function ux() {
    return new Lt({ uniforms: { spark: { value: 0 }, idle: { value: 0 } }, vertexShader: `
      attribute vec4 tint;
      varying vec4 base;
      varying vec3 eye, normalV,local;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*p;
        base=tint;
        eye=-p.xyz;
        normalV=normalMatrix*normal;
        local=position.xyz;
      }`, fragmentShader: `
      varying vec4 base;
      varying vec3 eye, normalV,local;
      uniform float spark,idle;
      void main(){
        vec3 n=normalize(normalV),v=normalize(eye);
        vec3 refl=reflect(-v,n);
        float side=pow(1.-max(0.,dot(n,v)),2.);
        float key=max(0.,dot(n,vec3(-.63,.74,.23)));
        float red=pow(max(0.,dot(n,vec3(.92,.25,-.28))),2.);
        float card=smoothstep(.88,.99,dot(refl,vec3(-.21,.87,.44)));
        float stripe=1.-smoothstep(.02,.22,abs(refl.y-.28*refl.x-.65));
        float cool=max(0.,dot(n,vec3(-.55,.80,-.22)));
        float ao=clamp(.70+local.z*.138,.25,1.);
        vec3 bounce=vec3(.081,.133,.231)+vec3(.72,.76,.85)*key;
        vec3 rim=vec3(.12,.52,1.)*cool*cool*(.39+.91*side);
        vec3 hot=vec3(.97,.086,.034)*red;
        vec3 finish=base.rgb*bounce*ao+rim+hot+vec3(.63,.79,1.)*(.083*stripe+.6*card+.089*side);
        float dust=fract(sin(dot(floor(local*7.),vec3(1.55,89.32,4.278)))*2314.);
        finish*=.973+.052*dust;
        finish*=.932+.104*smoothstep(-.74,.14,local.x);
        if(base.r>.802 && base.b<.005)finish.gb*=.37;
        finish+=vec3(.052,.36,.91)*spark*(.065+side*.74);
        if(base.w>.5)finish=base.rgb*(1.53+idle*.15)+spark*vec3(.55,1.,1.);
        gl_FragColor=vec4(finish,1.);
        #include <colorspace_fragment>
      }` });
  }
  function dx() {
    let i = new Pr();
    i.box([-3.636, -1.467, -0.414], [3.641, 5.022, 2.736], kt, 1.19, 0, -0.081, -0.394), i.box([-4.262, -1.776, 0.214], [2.364, 4.235, 1.544], Ri, 0.645, 0, -0.191, -0.402), i.box([-4.675, -1.778, 0.719], [1.492, 2.897, 1.009], $i, 0.418, 0, -0.24, -0.418), i.box([-4.853, -1.731, 1.21], [0.417, 1.885, 0.114], Fs, 0, 0, -0.238, -0.412), i.box([0, -0.1, -0.1], [8.44, 9.23, 3.34], kt, 1.12), i.box([0,
    -0.26, 1.03], [8.29, 7.78, 2.12], Ri, 0.845), i.box([0, -0.23, 1.35], [7.71, 7.18, 1.82], $i, 0.88), i.box([0, -0.25, 2.226], [6.412, 1.36, 0.143], Fs, 0, 0, 0, -0.29);
    for (let e of [-1, 1]) {
      i.box([e * 3.945, -0.207, 0.714], [0.77, 6.77, 1.842], Os, 0.34, 0, e * 0.22, -e * 0.111), i.box([e * 1.923, 3.281, 0.86], [3.69, 1.89, 1.96], $i, 0.634, -0.23, -e * 0.138, -e * 0.09), i.box([e * 2.314, 3.184, 1.808], [1.946, 0.284, 0.216], kt, 0.081, -0.23, -e * 0.138, -e * 0.09), i.box([e * 2.314, 3.264, 1.936], [1.226, 0.123, 0.087], Zn, 0, -0.23, -e * 0.138, -e * 0.09), i.box([e * 3.885,
      0.167, 1.214], [0.494, 3.639, 1.23], kt, 0.21, 0, e * 0.28, -e * 0.111), i.box([e * 3.739, 0.222, 1.768], [0.214, 2.546, 0.248], Zn, 0, 0, e * 0.28, -e * 0.111);
      for (let t of [-2.494, 2.1]) i.dial([e * 2.843, t, 2.254], 0.183, 0.102, Ri, 8), i.box([e * 2.843, t, 2.316], [0.214, 0.074, 0.032], kt, 0, 0, 0, 0.821);
    }
    i.dial([0, -0.299, 2.26], 2.577, 0.386, kt, 10), i.dial([0, -0.299, 2.44], 2.313, 0.304, Ri, 10), i.dial([0, -0.299, 2.563], 2.043, 0.271, kt, 24), i.dial([0, -0.299, 2.68], 1.872, 0.246, Zn, 28), i.dial([0, -0.299, 2.76], 1.658, 0.223, kt, 24), i.dial([0, -0.299, 2.889], 1.39, 0.298, 20925, 10), i.dial([0, -0.299, 2.984], 0.962, 0.316, Zn, 10), i.dial([0, -0.299, 3.116], 0.514, 0.182, Qu, 6);
    for (let e = 0; e < 4; e++) i.box([e * 0.48 - 0.72, -3.027, 2.253], [0.237, 0.438, 0.094], kt, 0, 0, 0, -0.208);
    for (let e = 0; e < 10; e++) {
      let t = e * 0.2 * Math.PI;
      i.box([2.154 * Math.cos(t), -0.299 + 2.154 * Math.sin(t), 2.61], [0.113, 0.313, 0.086], e % 2 ? Os : Zn, 0, 0, 0, t);
    }
    return i;
  }
  function fx() {
    let i = new Pr();
    i.box([0, -5.4, 0], [6.34, 12.93, 4.23], kt, 1.21);
    for (let e = 0; e < 4; e++) i.box([0, 0.34 - e * 0.49, 0], [6.83, 0.338, 4.652], Ri, 0.168);
    i.box([0, -3.85, 0], [8.133, 4.3, 5.643], Os, 0.86), i.box([0, -2.142, 0], [8.253, 1.191, 5.862], kt, 0.447), i.box([0, -2.116, 0], [8.312, 0.367, 5.928], Zn, 0.163), i.box([0, -4.048, 2.51], [6.761, 2.441, 1.232], $i, 0.397), i.box([0, -4.167, 3.221], [3.855, 0.841, 0.293], kt, 0.112);
    for (let e = 0; e < 5; e++) i.box([e * 0.636 - 1.272, -4.167, 3.371], [0.416, 0.506, 0.102], e === 4 ? Fs : Zn, 0, 0, 0, -0.254);
    i.box([0, -14.031, 0], [8.677, 16.46, 6.36], $i, 1.152), i.box([0, -13.11, 3.04], [4.875, 14.133, 0.762], kt, 0.281), i.box([0.318, -12.771, 3.533], [2.334, 12.755, 0.53], Fs, 0.211, 0, 0, -0.125), i.box([-0.812, -9.404, 3.539], [0.472, 6.339, 0.438], Os, 0.079, 0, 0, -0.125);
    for (let e = 0; e < 3; e++) i.box([0.763 - 0.085 * e, -7.261 - e * 0.643, 3.82], [1.678, 0.28, 0.132], kt, 0, 0, 0, 0.154);
    for (let e of [-1, 1]) {
      i.box([e * 3.447, -11.675, 2.542], [2.716, 11.577, 1.974], $i, 0.714, 0, e * 0.155, e * 0.043), i.box([e * 3.45, -7.665, 3.533], [1.323, 1.478, 0.375], kt, 0.138, 0, e * 0.214, e * 0.079);
      for (let t = 0; t < 3; t++) i.box([e * 3.45, -7.213 - t * 0.422, 3.713], [1.018, 0.233, 0.159], Ri, 0, 0, e * 0.214, e * 0.111);
      i.box([e * 3.793, -4.345, 1.211], [1.74, 3.522, 2.889], Fs, 0.513, 0, e * 0.143, e * 0.147);
    }
    return i;
  }
  function px(i) {
    let e = new Pr(), t = i === 4, n = [1.84, 1.884, 1.74, 1.53, 2.04][i], s = t ? [2.464, 2.344, 2.381] : [3.684, 2.45, 2.18], r = t ? [-0.112, -0.682, -1.311] : [0.035, -0.359 - i * 0.109, -0.973 - i * 0.135], a = 0, o = 0;
    for (let c = 0; c < 3; c++) {
      let l = r[c], h = Math.cos(l), d = Math.sin(l), u = s[c], f = n * (1 - c * 0.103), g = (y, m) => [0, a + y * h - d * m, o + y * d + h * m];
      e.dial([0, a, o], f * 0.486, f * 0.974, kt, 10, 0, ed), e.box(g(u * 0.5, 0), [f * 0.961, u + 0.237, f * 0.867], kt, 0.463, l), e.box(g(u * 0.492, f * 0.215), [f * 0.992, u * 0.784, f * 0.732], c === 1 ? Os : $i, 0.316, l), e.box(g(u * 0.577, f * 0.585), [f * 0.627, 0.263, 0.057], c === 0 ? Fs : Ri, 0, l), c === 0 && (e.box(g(-0.208, 0.26), [f * 0.942, 1.642, 1.91], Os, 0.383, -0.377), e.box(
      g(-0.172, 1.082), [f * 0.672, 0.583, 0.47], kt, 0.14, -0.377), e.box(g(-0.148, 1.31), [f * 0.444, 0.206, 0.079], Zn, 0, -0.377)), c === 1 && e.box(g(u * 0.334, f * 0.57), [f * 0.678, 0.15, 0.099], Zn, 0, l), c === 2 && e.box(g(u - 0.11, 0), [f * 0.852, 0.724, f * 0.796], Ri, 0.357, l), a += u * h, o += u * d;
    }
    return e;
  }
  function td() {
    let i = new Ot(), e = new Ot(), t = ux();
    i.add(e), i.name = "Vector/Gauntlet";
    let n = dx().mesh(t), s = fx().mesh(t);
    e.add(n, s), s.position.set(0, -4.08, 0), s.scale.set(0.868, 1, 0.926), s.rotation.set(-0.188, 0.095, -0.142);
    let r = Array.from({ length: 5 }, (h, d) => {
      let u = px(d).mesh(t);
      return d === 4 ? u.position.set(-3.28, -2.37, -0.206) : u.position.set(-3.024 + 2.052 * d, [3.82, 4.09, 3.793, 3.168][d], 0.114), u.scale.y = [0.985, 1.068, 0.979, 0.796, 1.022][d], e.add(u), u;
    }), a = new nt(new Gt(8, 5.94), new Lt({ transparent: true, blending: ri, depthWrite: false, uniforms: t.uniforms, vertexShader: `
      varying vec2 pt;
      void main(){pt=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, fragmentShader: `
      varying vec2 pt;
      uniform float idle,spark;
      void main(){
        float da=length(pt*vec2(1.29,1.));
        float wave=1.-smoothstep(.005,.027,abs(da-.425+.314*spark));
        float a=pow(1.-smoothstep(.02,.495,da),2.)+.76*wave*spark;
        float b=(1.-smoothstep(.001,.024,abs(pt.y)))*(1.-smoothstep(.06,.5,abs(pt.x)));
        gl_FragColor=vec4(.015,.62,1.,(a+b)*(.36+.05*idle+spark*.536));
      }` }));
    a.position.set(0, -0.299, 3.266), e.add(a);
    let o = new $(0, 0, 1), c = new $();
    i.scale.setScalar(0.0127);
    function l(h, d, u, f, g, y) {
      let m = y ? h : 0, p = y ? d : 0, E = y ? f - 0.5 : 0, P = y ? g - 0.5 : 0;
      i.visible = u < 0.995, i.position.set(0.483 + 9e-3 * E, -0.341 - 0.389 * u + 28e-4 * Math.sin(2.2 * m), -1 + 0.018 * p), i.quaternion.setFromUnitVectors(o, c.copy(i.position).negate().normalize()), e.rotation.set(-0.288 + 0.081 * P - 0.102 * p, 0.538 - 0.16 * E, 0.831 - 0.067 * E + 0.037 * P + 9e-3 * Math.sin(m * 1.88), "ZXY"), s.rotation.z = -0.142 + 0.029 * p - 0.018 * P;
      for (let v = 0; v < 5; v++) {
        let S = r[v], w = 0.021 * Math.sin(m * 2.69 + v * 0.884);
        S.rotation.set((v === 4 ? -0.107 : -3e-3 - v * 0.058) + w + 0.081 * p, v === 4 ? -0.795 : 0, [0.262, 0.062, -0.141, -0.371, 1.215][v] * (1 + 0.156 * p), "ZXY");
      }
      t.uniforms.spark.value = d, t.uniforms.idle.value = Math.sin(m * 3.76);
    }
    return l(0, 0, 0, 0.5, 0.5, false), { root: i, animate: l };
  }
  var ks = $, Nc = Ve, Bs = Math.PI * 2, zs = class {
    p = [];
    c = [];
    uv = [];
    i = [];
    casing=[];
    add(e, t, n, s, r, a = true) {
      let { position: o, normal: c, uv: l } = e.attributes, h = new Nc(s), d = this.p.length / 3, u = new ks(), f = new ks(), g = new Nc();
      for (let y = 0; y < o.count; y++) {
        f.fromBufferAttribute(o, y), f.set(f.x * n[0], f.y * n[1], f.z * n[2]).applyQuaternion(r), this.p.push(f.x + t[0], f.y + t[1], f.z + t[2]), u.fromBufferAttribute(c, y).applyQuaternion(r);
        let m = 0.89 + 0.15 * f.y / Math.max(0.05, n[1]) + 0.26 * Math.min(1, Math.max(-1, f.y * 1.08)), p = a ? Math.max(0.17, 0.81 + u.y * 0.64 - u.x * 0.39 + u.z * 0.05) * m : 1;
        this.casing.push(u.x,u.y,u.z,a?1:0)
        g.copy(h).multiplyScalar(p), this.c.push(g.r, g.g, g.b), !a || Math.max(...n) > 0.62 ? this.uv.push(l.getX(y), l.getY(y)) : this.uv.push(0.5, 0.5);
      }
      if (e.index) for (let y = 0; y < e.index.count; y++) this.i.push(d + e.index.getX(y));
      else for (let y = 0; y < o.count; y++) this.i.push(d + y);
    }
    draw(e, t) {
      let n = new Pt();
      n.setIndex(this.i), n.setAttribute("position", new rt(this.p, 3)), n.setAttribute("color", new rt(this.c, 3)), t.map && n.setAttribute("uv", new rt(this.uv, 2));
      if(t.map&&t.vertexColors&&!t.transparent)n.setAttribute('casing',new rt(this.casing,4))
      this.casing=[]
      let s = new nt(n, t);
      return e.add(s), this.p = [], this.c = [], this.uv = [], this.i = [], s;
    }
  }, mx = [[199714, 6204360, 4291224, 2442339, 7510441, 14706999, 6352639], [3876694, 16756066, 12023400, 4470098, 10119794, 15766083, 16769444], [1117725, 15821361, 9912617, 4667461, 9794406, 15489059, 16756543], [463390, 6336422, 3308406, 2442068, 5343367, 14917438, 6356955], [1250606, 14644108, 9001613, 3487827, 8163248, 15030609, 8842751], [723996, 2781374, 2969474, 2438226, 5994662, 16741954,
  6737151], [1128022, 14086644, 8432829, 4022645, 8890300, 2254715, 8650733], [1511729, 9598153, 6770583, 4207959, 10327749, 11555485, 8772607], [592926, 10307952, 5325156, 3223894, 8222361, 11940416, 16732773], [854558, 14764860, 9250611, 4335940, 9332599, 11677253, 16743496]], fn = (i) => "#" + i.toString(16).padStart(6, "0");
  function Ir(i, e, t) {
    let n = document.createElement("canvas");
    n.width = i, n.height = e, t(n.getContext("2d"));
    let s = new Gi(n);
    return s.colorSpace = Jt, s;
  }
  function nd(i, e, t) {
    let n = new Ot(), s = Math.max(0, Math.min(9, Math.floor(i))), r = t, [a, o, c, l, h, d, u] = mx[s], f = 661032, g = 13955578, y = 16757065, m = 16728363, p = new Nc(a), E = new sr(c, s >= 6 ? 0.016 : 0.019), P = new pr(s === 2 ? 16766131 : 14939903, 9340333, 1.65), v = new As(s === 1 ? 16766133 : 16772833, 2.25);
    v.position.set(-4, 7, 5);
    let S = new As(u, 2.55);
    S.position.set(4, 3, -6), n.add(P, v, S);
    let w = (s + 3) * 151 + e * 1073, I = () => (w = Math.imul(1664525, w) + 1013904223 >>> 0, w / 4294967296), _ = e % 2 ? 1 : -1, C = [0, -1.15, 1.6, 0.6][e % 4] || 0, N = Ir(1024, 512, (R) => {
      let b = R.createLinearGradient(0, 0, 0, 325);
      b.addColorStop(0.02, fn(a)), b.addColorStop(0.49, fn(c)), b.addColorStop(0.8, fn(o)), b.addColorStop(1, fn(a)), R.fillStyle = b, R.fillRect(0, 0, 1024, 512);
      for (let he = 0; he < 300; he++) R.fillStyle = "rgba(218,236,255," + I() * 0.65 + ")", R.fillRect(I() * 1024, I() * 190, I() * 1.65, I() * 1.5);
      let A = 512 + _ * (166 + e * 42), T = s === 1 ? 185 : 119, J = s === 1 ? 44 : s === 8 ? 62 : 29, te = R.createRadialGradient(A, T, J * 0.5, A, T, J * 5);
      te.addColorStop(0, fn(u) + "aa"), te.addColorStop(1, fn(u) + "00"), R.fillStyle = te, R.fillRect(0, 0, 1024, 512), R.fillStyle = s === 1 ? "#fff5c7" : s === 8 ? "#ff9b85" : "#d8f5ff", R.beginPath(), R.arc(A, T, J, 0, Bs), R.fill(), s === 8 && (R.fillStyle = fn(a), R.beginPath(), R.arc(A + 6, T - 4, J * 0.95, 0, Bs), R.fill());
      for (let he = 0; he < 210; he++) {
        let ve = I() * 1160 - 140, Ce = I() * 200 + 33, Ue = I() * 188 + 16, k = R.createLinearGradient(ve, 0, ve + Ue, 0), pe = fn(he % 5 ? a : o);
        k.addColorStop(0, pe + "00"), k.addColorStop(0.55, pe + "26"), k.addColorStop(1, pe + "00"), R.fillStyle = k, R.fillRect(ve, Ce, Ue, 1 + I() ** 3 * 11);
      }
    }), G = new nt(new Gt(192, 96), new Qt({ map: N, fog: false }));
    G.position.set(0, 2.6, -92), n.add(G);
    let W = Ir(64, 64, (R) => {
      let b = R.createRadialGradient(32, 32, 0, 32, 32, 32);
      for (let [A, T] of [[0, 0.8], [0.07, 0.55], [0.24, 0.21], [0.6, 0.055], [1, 0]]) b.addColorStop(A, "rgba(255,255,255," + T + ")");
      R.fillStyle = b, R.fillRect(0, 0, 64, 64);
    }), Y = new gn(), U = new Hi(1, 1, 1, r === 0 ? 8 : 12), D = new Gt(), F = new ur(1, 0.044, 4, r === 0 ? 24 : 40), H = new ks(0, 1, 0), ie = new Kt(), Z = new zs(), ae = new zs(), le = new zs(), me = new zs(), _e = Z, re = (R, b, A, T, J, te, he, ve = 0) => _e.add(Y, [R, b, A], [T, J, te], he, ve ? new Kt().setFromAxisAngle(new ks(0, 0, 1), ve) : ie), ee = (R, b, A, T, J, te) => _e.add(D, [R, b,
    A], [T, J, 1], te, ie, false);
    function ne(R, b, A, T, J = false) {
      let te = new ks(b[0] - R[0], b[1] - R[1], b[2] - R[2]), he = te.length();
      _e.add(J ? U : Y, [(R[0] + b[0]) / 2, (R[1] + b[1]) / 2, (R[2] + b[2]) / 2], [A, he, A], T, new Kt().setFromUnitVectors(H, te.normalize()));
    }
    function O(R, b, A, T, J, te = false) {
      _e.add(F, [R, b, A], [T, T, T], J, te ? new Kt().setFromAxisAngle(new ks(1, 0, 0), Bs * 0.25) : ie);
    }
    function X(R, b, A, T, J, te = u, he = 1.6) {
      ee(R, b, A, T, J, te), r > 0 && _e === Z && ae.add(D, [R, b, A + 0.035], [he + T * 1.8, he + J * 1.8, 1], te, ie, false);
    }
    function de(R, b, A, T) {
      re(R, b, A, T + 0.1, 0.18, 0.32, f), re(R, b + 0.94, A, T, 0.069, 0.07, h), re(R, b + 0.46, A, T, 0.048, 0.05, l);
      for (let J = -T / 2; J <= T / 2; J += 1.6) re(R + J, b + 0.48, A, 0.055, 0.96, 0.06, h);
    }
    function we(R, b, A, T = 0.034) {
      let J = R;
      for (let te = 1; te <= 9; te++) {
        let he = te / 9, ve = [R[0] + (b[0] - R[0]) * he, R[1] + (b[1] - R[1]) * he - 4 * A * he * (1 - he), R[2] + (b[2] - R[2]) * he];
        ne(J, ve, T, f), J = ve;
      }
    }
    if (s < 5 || s === 8) for (let R = 0; R < 2; R++) for (let b = -62; b < 62; ) {
      let A = -45 - R * 19 - I() * 7, T = 1.3 + I() * 5, J = 3 + I() ** 1.5 * (s === 4 ? 26 : 16);
      re(b, J / 2 - 3, A, T, J, 2, R ? l : f);
      let te = J - 3;
      if (I() > 0.48 && (re(b, te + 0.6, A, T * 0.65, 1.2, 1, f), re(b, te + 1.4, A, 0.08, 3.6, 0.08, l), ee(b, te + 3.2, A + 0.1, 0.25, 0.22, m)), r || !R) for (let he = 0; he < J / 2; he++) {
        let ve = b + (I() - 0.5) * T * 0.7, Ce = I() > 0.55 ? u : y;
        if (ee(ve, te - 0.5 - he * 1.4, A + 1.04, T * 0.29, 0.11 + I() * 0.23, Ce), r && !R) for (let Ue = -2; Ue <= 2; Ue++) (he + Ue) % 3 && ee(b + Ue * T * 0.16, te - 0.99 - he * 1.4, A + 1.041, T * 0.082, 0.13, Ue % 3 ? h : Ce);
      }
      b += T + 0.2;
    }
    function ge(R, b, A, T, J, te, he) {
      re(R, b + J / 2, A, T, J, te, he);
      let ve = A + te / 2 + 0.011;
      for (let Ce = -T / 2 + 0.15; Ce < T / 2; Ce += 0.28) re(R + Ce, b + J * 0.5, ve, 0.075, J - 0.17, 0.075, he);
      for (let Ce of [-1, 1]) re(R + Ce * (T / 2 - 0.06), b + J * 0.5, ve, 0.13, J, 0.12, l), re(R, b + J * (Ce + 1) / 2, ve, T, 0.09, 0.13, l);
      ee(R - T * 0.29, b + J * 0.71, ve + 0.055, 0.65, 0.19, g), ee(R - T * 0.32, b + J * 0.56, ve + 0.055, 0.41, 0.059, f);
    }
    function ke(R, b, A, T) {
      for (let te of [-1, 1]) ne([R + te * 3.2, 0, b], [R + te * 0.9, T * 0.67, b], 0.64, d), ne([R + te * 1.3, T * 0.69, b], [R, T + 3, b], 0.23, d), ne([R, T + 3, b], [R + te * 5 + A * 3, T, b], 0.065, f);
      re(R, T * 0.68, b, 4.4, 0.77, 1.2, l), de(R, T * 0.72, b + 0.68, 4.7), re(R, T * 0.84, b, 1.16, T * 0.32, 1, d), re(R + 4 * A, T, b, 16, 0.58, 1.1, d), re(R - 3 * A, T - 0.55, b, 2, 1.15, 1.5, l);
      for (let te = 0; te < 15; te++) ne([R + (te - 4) * A, T + 0.24, b], [R + (te - 3) * A, T + 0.87, b], 0.085, h);
      re(R + 4 * A, T + 0.9, b, 16, 0.11, 0.3, d), X(R, T + 3, b + 0.26, 0.28, 0.19, m, 2.7), X(R + A * 12, T, b + 0.65, 0.23, 0.19, y, 2.1);
      let J = R + A * (5.85 + C);
      for (let te of [-1, 1]) ne([J + te * 0.44, T, b], [J + te * 0.44, T - 3.25, b], 0.05, f);
      re(J, T - 3.27, b, 1.1, 0.32, 0.45, h), ge(J, T - 4.63, b, 2.97, 1.32, 1.7, s ? l : d);
    }
    function ut(R, b, A, T) {
      for (let J = 0; J < 12; J++) {
        let te = J * Bs / 12;
        re(R + T * 0.61 * Math.cos(te), b + T * 0.61 * Math.sin(te), A, T * 0.74, T * 0.21, 0.17, l, te + 0.34);
      }
      O(R, b, A + 0.17, T, h), O(R, b, A + 0.18, T * 0.88, u), O(R, b, A + 0.23, T * 0.33, f)
      // Retén, protección y buje con pilotos embutidos. Se hornean en
      // el lote de la máquina y en su reflejo, sin sumar pasadas.
      const z=A+.32
      ne([R,b,A],[R,b,z],T*.291,f,true)
      O(R,b,z,T*.265,h)
      O(R,b,z+.012,T*.17,u)
      if(r){
        for(let k=0;k<4;k++)O(R,b,z,T*(.4+.116*k),f)
        for(let k=0;k<12;k++){
          const a=Bs*k/12,x=Math.cos(a),y=Math.sin(a)
          re(R+T*.63*x,b+T*.63*y,z+.032,T*.68,.032,.046,f,a)
          re(R+T*.961*x,b+T*.961*y,z+.032,T*.084,T*.084,.081,l,a)
          ne([R+T*.963*x,b+T*.963*y,z+.06],[R+T*.963*x,b+T*.963*y,z+.109],T*.021,h,true)
          if(k%2===0)X(R+T*.214*x,b+T*.214*y,z+.055,.055,.055,u,.25)
        }
      }
    }
    if (s < 2) {
      let R = -24 + e * 1.3;
      ke(-_ * 15 + C, R, _, 11 + 0.65 * e), ke(_ * 22, -34, -_, 10.5);
      let b = _ * 6 + C;
      re(b, 0.48, -19, 23, 1.8, 4.7, l), re(b, 0.35, -16.57, 23, 0.51, 0.14, d), de(b, 1.36, -16.62, 22.8);
      for (let T = 0; T < 13; T++) X(b - 10 + T * 1.65, 1, -16.52, 0.35, 0.125, T % 4 ? g : y, 0.75);
      for (let T = 0; T < 5; T++) {
        let J = b + _ * (8.5 - 3.4 * T);
        for (let te = 0; te < (T === 1 ? 3 : T === 3 ? 2 : 1); te++) ge(J, 1.4 + 1.46 * te, -19, 3.28, 1.42, 1.9, [d, h, l, f][(T + te + e) % 4]);
      }
      let A = b - _ * 8.2;
      re(A, 3.52, -18.6, 3.5, 4.3, 2.5, h);
      for (let T = 0; T < 3; T++) {
        for (let J = -2; J <= 2; J++) ee(A + J * 0.56, 2.38 + T * 0.99, -17.331, 0.36, 0.24, (J + T) % 3 ? f : y);
        re(A, 2.12 + T * 0.99, -17.3, 3.64, 0.065, 0.22, l);
      }
      re(A, 5.65, -18.5, 4.85, 1.12, 2.98, l), re(A, 6.27, -18.5, 5.07, 0.16, 3, h);
      for (let T = -3; T <= 3; T++) X(A + T * 0.65, 5.8, -16.98, 0.48, 0.43, T % 3 ? u : y, 0.8);
      for (let T = -1; T <= 1; T++) re(A + T * 1.07, 7.37, -18, 0.13, 3 + T * 0.9, 0.13, f), X(A + T * 1.07, 8.88 + T * 0.45, -17.89, 0.17, 0.15, m, 1.4);
      we([A, 8.8, -18], [A + _ * 14, 5, -18], 0.96), we([-17, 10, -13], [22, 12, -18], 2), we([-17, 10, -13], [22, 12, -18], 2.3);
      for (let T of [-1, 1]) {
        let J = T * 11.35 + C;
        ge(J, 0.05, -13.8, 4.48, 2.2, 2.6, T === _ ? d : l), (T === _ || e === 2) && ge(J + 0.15, 2.25, -13.8, 4.48, 2.2, 2.6, T === _ ? l : h), re(T * 9.22, 3.4, -12.81, 0.16, 6.8, 0.16, f), re(T * 9.22, 6.81, -12.8, 1.3, 0.31, 1.41, l), X(T * 9.22, 6.78, -12.07, 1.18, 0.19, u, 3.15);
      }
      if (e === 1) for (let T of [-1, 1]) {
        re(T * 7.3, 1.19, -13.6, 4.94, 2.4, 1.6, l), re(T * 7.3, 2.46, -13.59, 4.97, 0.13, 1.69, h), de(T * 7.3, 2.52, -12.74, 4.96);
        for (let J = 0; J < 6; J++) ee(T * (5.36 + J * 0.76), 1.62, -12.77, 0.42, 0.16, J % 3 ? f : u);
      }
      if (e === 2) {
        for (let T of [-1, 1]) ne([T * 5, 0, -14], [T * 5, 1.7, -14], 0.47, d, true), ne([T * 5, 1.7, -14], [T * 5, 2.1, -14], 0.37, g, true), X(T * 5, 2.11, -13.6, 0.52, 0.19, m, 1.85);
        we([-5, 1.56, -14], [5, 1.56, -14], 0.81, 0.06);
      }
      if (s === 1) {
        for (let T of [-1, 1]) re(13 * T, 6, -17, 1.6, 12, 1.8, d), ne([13 * T, 6.5, -17], [8 * T, 11, -17], 0.69, d);
        re(0, 10.28, -16.98, 28, 1.27, 1.7, d), re(0, 9.7, -16.11, 28, 0.12, 0.19, g);
        for (let T = -4; T <= 4; T++) X(T * 3, 9.44, -16.1, 0.81, 0.13, y, 2.1);
      }
    } else if (s < 4) {
      let R = _ * (6 + C);
      for (let b = -3; b <= 3; b++) {
        let A = b * 6.1 + C, T = 7 + 6 * I();
        ne([A, 0, -27], [A, T, -27], 2.63, l, true);
        for (let J of [1.9, 4.5, T - 0.7, T]) ne([A, J, -27], [A, J + 0.3, -27], 2.89, h, true);
        ne([A, T, -27], [A, T + 1.6, -27], 1.87, l, true), X(A, T + 0.5, -25.04, 2.67, 0.17, u, 4.1);
        for (let J of [-1, 1]) ne([A + 2.6 * J, 0, -25], [A + 2.6 * J, T - 1, -25], 0.22, d, true);
      }
      for (let b of [-1, 1]) {
        let A = b * 11.6;
        re(A, 4.2, -16, 5, 8.4, 2, l);
        for (let T = 0; T < 4; T++) {
          let J = A + b * (T - 1.5) * 0.94;
          ne([J, 0, -14], [J, 8.6 - T * 0.34, -14], 0.35, T % 2 ? h : d, true), ne([J, 8.6 - T * 0.34, -14], [J, 8.6 - T * 0.34, -27], 0.35, T % 2 ? h : d, true);
          for (let te = 0; te < 4; te++){
            const y=1+2*te
            ne([J,y,-14],[J,y+.18,-14],.41,f,true)
            if(r){
              for(const dy of [-.036,.16])ne([J,y+dy,-14],[J,y+dy+.055,-14],.438,h,true)
              for(const side of [-1,1])re(J+.265*side,y+.09,-13.69,.076,.29,.09,l)
              ne([J,y+.31,-14],[J,y+.369,-14],.355,h,true)
            }
          }
        }
        re(b * 7.9, 5.5, -15.5, 0.51, 11, 0.71, f), X(b * 7.9, 4.2, -15, 0.13, 5.3, u, 2.36), ne([b * 7.9, 3, -15.5], [b * 3.9, 7.8, -15.5], 0.35, h), we([b * 7.8, 7.7, -15], [b * 12, 8.3, -14], 2.15, 0.07);
      }
      re(0, 3.3, -21, 25, 6.6, 2, l);
      for (let b = -5; b <= 5; b++) {
        let A = b * 1.74;
        re(A, 2.6, -19.9, 1.33, 4.2, 0.48, f), X(A, 2.4, -19.6, 0.98, 3.35, u, 2.8);
        for (let T = 0; T < 7; T++) re(A, 1 + T * 0.48, -19.43, 1.27, 0.22, 0.18, l);
      }
      re(R, 4, -17.9, 6.9, 7.9, 2, f), ut(R, 4.21, -16.8, 3);
      for (let b of [1.6, 6.2]) {
        re(0, b, -15.9, 29, 0.4, 1.4, f), de(0, b + 0.22, -15.16, 29);
        for (let A = -4; A <= 4; A++) X(A * 3.45, b, -15.11, 1, 0.119, u, 1.7);
      }
      if (ne([-13, 8.2, -13], [13, 8.2, -13], 0.48, l, true), we([-13, 8.2, -13], [13, 8.2, -13], 1.92, 0.075), e === 1) for (let b = 0; b < 6; b++) {
        let A = (b - 2.5) * 1.48;
        re(A, 1.67, -13.85, 1.39, 3.34, 1.38, l), re(A, 1.7, -13.14, 1.18, 2.84, 0.11, f);
        for (let T = 0; T < 7; T++) X(A, 0.62 + T * 0.344, -13.075, 0.74, 0.12, T < b + 2 ? u : h, 0.44);
      }
      if (e === 2) {
        for (let b of [-1, 1]) re(b * 4.64, 3.5, -13.4, 0.59, 7.2, 0.94, f), ne([b * 4.64, 1.5, -12.99], [b * 4.64, 6.24, -12.99], 0.16, h, true), ne([b * 4.64, 5.7, -13.4], [b * 2.84, 7.4, -13.4], 0.55, l), X(b * 4.64, 3.74, -12.79, 0.08, 4.74, u);
        re(0, 7.42, -13.4, 9.8, 0.63, 0.97, f);
      }
      if (s === 3) {
        ut(-R * 0.8, 4.41, -17, 1.4);
        for (let b = 0; b < 8; b++) re(0, 8.35, -12 - b * 3, 31, 0.74, 0.63, h);
        re(0, 8.95, -24, 43, 0.54, 27, l);
      }
    } else if (s < 6) {
      if (s === 5) {
        for (let b of [-1, 1]) {
          re(b * 10.5, 4.53, -36, 0.63, 11, 74, f);
          for (let A of [1, 4.7, 7.8]) re(b * 10.11, A, -36, 0.16, 0.21, 73, u);
          ne([b * 9.8, 3.74, -66], [b * 9.8, 3.74, 2], 0.31, l, true);
        }
        re(0, 9, -34, 22, 0.5, 75, l), re(0, 4, -67, 21, 10, 1, f);
      }
      for (let b of [-1, 1]) {
        re(b * 4.05, 0.18, -32, 0.43, 0.38, 77, l), re(b * 4.31, 0.22, -32, 0.14, 0.18, 77, u), re(b * 4.92, 0.37, -41, 0.23, 0.77, 60, f);
        for (let A = 0; A < 9; A++) {
          let T = -16 - A * 6;
          re(b * 4.75, 0.85, T, 0.3, 1.62, 0.45, h), X(b * 4.75, 1.18, T + 0.24, 0.21, 0.44, y, 1.4);
        }
      }
      let R = C * 0.67;
      re(R, 1.97, -24, 6.41, 3.97, 7, h), re(R, 3.97, -23.75, 5.97, 0.39, 6.9, l), re(R, 2.65, -20.32, 6.17, 1.59, 0.43, f), re(R, 1.73, -20.32, 6.39, 0.24, 0.43, d);
      for (let b of [-1, 1]) if (X(R + b * 2.41, 1.21, -20.06, 0.94, 0.32, m, 2.37), ee(R + b * 1.46, 2.81, -20.09, 2.62, 0.84, l), ee(R + b * 1.46, 3.19, -20.075, 2.62, 0.07, u), s === 4) {
        ne([b * 10, 0, -16], [b * 10, 15, -16], 0.87, l);
        for (let A = 0; A < 5; A++) ne([b * 10, 14, -16], [b * 6, 0, -22 - A * 5.7], 0.071, f);
      }
      for (let b = 0; b < 9; b++) ee(R - 1.33 + b * 0.329, 0.95, -20.12, 0.21, 0.61, f);
      for (let b of [-1, 1]) re(R + b * 3.2, 2.16, -20.63, 0.15, 3.27, 0.34, l);
      if (e === 1) for (let b of [-1, 1]) re(b * 7.01, 2.63, -16, 3.24, 5.26, 6.4, l), re(b * 7.01, 2.69, -12.74, 2.88, 4.94, 0.4, h), re(b * 7.01, 3.4, -12.47, 2.6, 1.71, 0.18, f), X(b * 7.01, 1.01, -12.47, 2.7, 0.16, u, 1.73);
      if (e === 2) for (let b = 0; b < 6; b++) {
        let A = -16 - b * 4.83;
        O(0, 5.86, A, 6.18, h), s === 5 && O(0, 5.86, A + 0.22, 5.84, u);
      }
      _e = le;
      for (let b = 0; b < 8; b++) {
        let A = -b * 9 - 9;
        for (let T of [-1, 1]) re(T * 9.61, 2, A, 0.67, 12, 0.76, l), re(T * 9.35, 1.61, A + 0.35, 0.69, 3.42, 0.85, f), re(T * 9.51, 4.23, A + 0.42, 0.66, 0.16, 0.2, h), re(T * 9.51, 4, A + 0.42, 0.14, 5, 0.12, u), ne([T * 9.52, 5.1, A], [T * 6.1, 8.33, A], 0.42, h), re(T * 5.41, 7.76, A, 0.7, 0.28, 0.35, d), ee(T * 5.41, 7.76, A + 0.2, 0.59, 0.17, g);
        re(0, 8.23, A, 20, 0.67, 0.74, l), ee(0, 8.29, A + 0.41, 8, 0.12, u);
      }
      _e = Z;
    } else if (s < 8) {
      re(0, 6, -29, 50, 16, 1, l), re(0, 9, -20, 37, 0.5, 24, h);
      for (let R = -3; R <= 3; R++) {
        let b = R * 5.1 + 0.7 * C, A = -22 + Math.abs(R) * 2.18;
        re(b, 5, A - 2.85, 4.83, 10, 0.6, h), re(b, 4.26, A - 2.47, 3.76, 7.3, 0.45, l), X(b, 4.57, A - 2.2, 0.41, 6.1, u, 1.85);
        for (let T of [-1, 1]) re(b + T * 2.29, 4.2, A - 1.74, 0.34, 8.4, 0.78, l), X(b + T * 2.29, 4.6, A - 1.31, 0.09, 5.62, g, 1.18);
        ne([b, 0.73, A], [b, 7.64, A], 1.81, f, true);
        for (let T of [0.56, 1.2, 7.2, 7.75]) ne([b, T - 0.29, A], [b, T + 0.29, A], 2.03, h, true), O(b, T + 0.21, A, 2.064, u, true);
        ee(b, 4.23, A + 1.82, 3.33, 5.31, l);
        for (let T = 0; T < 12; T++) {
          let J = T * 0.61 + R * 2.4, te = Math.sin(J) * 0.94, he = 1.82 + T * 0.427;
          re(b + te, he, A + 2.05, 0.31, 0.31, 0.31, T % 3 ? u : d, J), re(b - te, he, A + 2.05, 0.26, 0.26, 0.26, g, J), re(b, he, A + 1.99, Math.abs(te) * 2 + 0.08, 0.047, 0.04, h);
        }
        for (let T of [-1, 1]) ne([b + T * 1.75, 1.4, A + 0.65], [b + T * 1.75, 6.91, A + 0.65], 0.065, u, true), X(b + T * 1.53, 4.19, A + 1.93, 0.05, 5.29, g, 0.63);
        r && me.add(U, [b, 4.23, A + 0.46], [1.96, 5.45, 1.96], u, ie, true);
      }
      for (let R of [-1, 1]) {
        let b = R * (8 + C * 0.5);
        re(b, 4, -13, 1, 8, 1, h), re(b, 3, -12.46, 0.71, 5.24, 0.14, l), X(b, 2.9, -12.36, 0.21, 3.17, u, 1.59), ne([b, 5.5, -13], [b * 0.72, 8.4, -13], 0.69, h);
      }
      if (re(0, 7.9, -13, 24, 0.53, 1, h), X(0, 7.76, -12.46, 8, 0.13, u, 1.87), de(0, 0.76, -12.32, 21), e === 1) for (let R of [-1, 1]) {
        re(R * 4.55, 3.97, -12.96, 1.52, 7.92, 0.48, f), X(R * 4.55, 3.82, -12.7, 0.38, 6.32, u, 1.84);
        for (let b = 0; b < 8; b++) re(R * 4.55, 1.07 + b * 0.84, -12.67, 1.65, 0.16, 0.17, h);
      }
      if (e > 1) {
        let R = e === 2 ? 7 : 3;
        for (let b = 0; b < R; b++) {
          let A = (b - (R - 1) / 2) * 1.34, T = 1.5 + Math.sin(Math.PI * (b + 0.5) / R) * 2.16, J = -14.46 + Math.abs(A) * 0.37;
          re(A, T / 2, J, 0.94, T * 1.18, 0.95, f), re(A, T / 2, J + 0.5, 0.65, T * 1.12, 0.15, l), X(A, T * 0.54, J + 0.596, 0.07, T, u, 0.9), re(A, T * 1.18 + 0.25, J, 0.81, 0.81, 0.81, d, Math.PI * 0.25), re(A, T * 1.18 + 0.25, J + 0.44, 0.51, 0.51, 0.22, u, Math.PI * 0.25);
        }
      }
    } else {
      let R = C * 1.74, b = -23 + e * 1.6;
      s === 9 && re(0, 7, -32, 59, 24, 2, f);
      for (let A of [-1, 1]) {
        for (let T = 0; T < 4; T++) {
          let J = A * (8.18 + T * 3.07), te = 10.4 + Math.sin(T * 2.72 + e) * 2.93, he = -16 - T * 2.5;
          re(J, te / 2, he, 2.88, te, 2.71, l), re(J, te * 0.51, he + 1.41, 2.29, te * 0.8, 0.26, f), X(J, te * 0.58, he + 1.59, 0.21, te * 0.64, u, 2.58), re(J, te + 0.48, he, 1.25, 0.96, 1.05, h), re(J, te + 1.45, he, 0.33, 2.39, 0.37, l), X(J, te + 2.61, he + 0.22, 0.16, 0.16, m, 2.12), ne([J, 0, he + 3.6], [J, te * 0.73, he + 1.35], 0.71, h);
        }
        for (let T = 0; T < 4; T++) ne([A * (10 + T), 1.8, -15], [R + A * 4.4, 4 + T * 0.75, b], 0.34, l, true), we([A * 9.2, 7.83, -16], [R + A * 3.45, 8.72, b], 1.43 + T * 0.51, 0.08);
      }
      re(R, 1, b - 0.44, 16, 2.5, 3.15, l);
      for (let A = 0; A < 8; A++) re(R, 2 + A * 0.11, b + 4.5 - A * 0.34, 8, 0.12, 0.38, h);
      for (let A = 0; A < 18; A++) {
        let T = A * Bs / 18;
        re(R + Math.cos(T) * 5.32, 5.55 + Math.sin(T) * 5.32, b, 1.55, 1.79, 1.44, l, T), re(R + Math.cos(T) * 5.44, 5.55 + Math.sin(T) * 5.44, b + 0.76, 0.93, 0.27, 0.18, A % 3 ? h : d, T);
      }
      if (O(R, 5.55, b + 0.82, 4.67, u), O(R, 5.55, b + 0.68, 5.89, h), e === 1 || s === 9) for (let A = 0; A < 12; A++) {
        let T = Bs * A / 12;
        re(R + Math.cos(T) * 3.61, 5.55 + Math.sin(T) * 3.61, b + 1.6, 0.8, 0.115, 0.08, g, T);
      }
      if (s === 9) {
        for (let A = -2; A <= 2; A++) re(R + A * 2.3, 10.3, -29, 1.46, 8, 1, l), X(R + A * 2.3, 10.46, -28.48, 0.13, 5.8, d);
        ut(R, 5.55, b + 0.93, 3.92), X(R, 5.55, b + 1.22, 0.35, 8, u, 6), O(R, 5.55, b + 1.45, 2.51, d);
      } else for (let A of [-1, 1]) ne([R, 3.6, b + 0.61], [R + A * 3.19, 7.84, b + 0.61], 0.48, d);
      de(0, 1.21, -13.22, 23);
    }
    let Ne = s === 4 || s === 5;
    for (let R of [-1, 1]) {
      re(R * 2.71, 7e-3, -8.6, 0.18, 0.018, 15, f), re(R * 2.75, 0.022, -8.6, 0.026, 0.024, 15, h), re(R * 3.44, 0.013, -8.6, 0.068, 0.018, 15, s >= 6 ? u : y), re(R * 3.6, 0.016, -8.6, 0.027, 0.018, 15, s >= 6 ? g : y);
      for (let b = 0; b < 12; b++) re(R * 3.21, 0.021, -b * 1.19, 0.22, 0.04, 0.51, b % 4 ? h : u);
      if (!Ne) {
        re(R * 7.36, 0.08, -8.6, 0.43, 0.16, 13, l);
        for (let b = 0; b < 2; b++) {
          let A = R * (6.38 + b * 2.87), T = -6.32 - b * 3.35;
          re(A, 0.49, T, 1.84, 0.95, 1.14, l), re(A, 0.94, T, 1.95, 0.18, 1.23, h), re(A, 0.61, T + 0.59, 1.62, 0.29, 0.06, f), X(A, 0.67, T + 0.634, 1.42, 0.067, u, 1.31);
          for (let J = -2; J <= 2; J++) re(A + J * 0.25, 0.34, T + 0.62, 0.095, 0.21, 0.04, d, -0.41);
        }
      }
    }
    let ze = Ir(512, 512, (R) => {
      R.fillStyle = fn(s >= 6 && s < 8 ? h : l) + (r === 0 ? "ff" : "d3"), R.fillRect(0, 0, 512, 512), R.globalCompositeOperation = "source-atop";
      for (let b = 0; b < 5300; b++) R.fillStyle = b % 3 ? "rgba(2,14,28,.26)" : "rgba(206,236,255,.12)", R.fillRect(I() * 512, I() * 512, 2 + I() ** 3 * 32, 0.5 + I() * 1.5);
      for (let b = 0; b < 4; b++) {
        let A = b % 2 * 256, T = Math.floor(b / 2) * 256;
        R.strokeStyle = "#08162ad7", R.lineWidth = 2, R.strokeRect(A, T, 256, 256), R.strokeStyle = "#cee4f044", R.lineWidth = 1, R.strokeRect(A + 3, T + 3, 250, 250), R.fillStyle = "#081727bf";
        for (let J of [10, 246]) for (let te of [10, 246]) R.fillRect(A + J - 2, T + te - 2, 4, 4);
        for (let J = 0; J < 8; J++) R.fillRect(A + 18 + J * 5, T + 20, 2.5, 27);
      }
      if (r) {
        R.globalCompositeOperation = "destination-out";
        for (let b = 0; b < 1600; b++) R.fillStyle = "rgba(0,0,0," + I() * 0.24 + ")", R.fillRect(I() * 512, I() * 512, I() * 45, I() * 3);
      }
    });
    ze.wrapS = ze.wrapT = _s, ze.anisotropy = r === 2 ? 4 : 1;
    let it = Ne ? 8.8 : 42, Ge = s < 2 ? 22 : 67;
    ze.repeat.set(it / 5.3, Ge / 5.3);
    let st = new nt(new Gt(it, Ge), new Qt({ map: ze, transparent: r > 0, depthWrite: true }));
    if (st.position.set(0, 0, 7 - Ge / 2), st.rotation.x = -Math.PI / 2, st.renderOrder = -2, n.add(st), s < 2) {
      let R = new nt(new Gt(85, 50), new Qt({ color: 800852, transparent: true, opacity: 0.69 }));
      R.position.set(0, -0.11, -39.98), R.rotation.x = -Math.PI / 2, R.renderOrder = -2, n.add(R);
    }
    let St = Ir(384, 152, (R) => {
      R.fillStyle = fn(f), R.fillRect(0, 0, 384, 152), R.fillStyle = fn(d), R.fillRect(0, 0, 17, 152), R.fillRect(0, 0, 384, 7), R.fillStyle = fn(g), R.font = "bold 132px sans-serif", R.fillText(String(s + 1).padStart(2, "0"), 28, 129), R.font = "bold 33px monospace", R.fillText(["DOCK", "YARD", "HEAT", "FLOW", "RAIL", "LINK", "CRYO", "GENE", "GATE", "CORE"][s], 234, 72), R.fillStyle = fn(u), R.fillText(
      " // " + (e + 1), 210, 115);
    }), Ut = new nt(new Gt(2.47, 0.99), new Qt({ map: St }));
    if (Ne) Ut.position.set(0, 2.77, -20.04);
    else {
      let R = _ * 8.42;
      re(R, 3.2, -12.44, 0.12, 6.4, 0.12, f), re(R, 5.16, -12.3, 2.62, 1.13, 0.22, l), Ut.position.set(R, 5.16, -12.16), X(R, 5.72, -12.14, 2.52, 0.064, u, 1.27);
    }
    n.add(Ut);
    let dt = Ir(256, 256, (R) => {
      R.fillStyle = "#edf1f5", R.fillRect(0, 0, 256, 256);
      for (let b = 0; b < 780; b++) R.fillStyle = b % 4 ? "#15263510" : "#ffffff48", R.fillRect(I() * 256, I() * 256, I() * 91, 1);
      R.strokeStyle = "#04122642", R.lineWidth = 3, R.strokeRect(1, 1, 254, 254), R.strokeStyle = "#ffffffce", R.lineWidth = 1, R.strokeRect(3, 3, 250, 250), R.fillStyle = "#ffffff", R.fillRect(123, 123, 10, 10);
    }), _t = new Qt({ vertexColors: true, map: r ? dt : null });
    if(r){
      // Los emisores conservan su color. El metal usa las luces rasantes
      // del sector, juntas y oclusión sobre la geometría ya combinada.
      const hot=new Nc(u),cold=new Nc(c)
      _t.onBeforeCompile=shader=>{
        shader.uniforms.bank={value:hot}
        shader.uniforms.ambientCard={value:cold}
        shader.vertexShader='attribute vec4 casing; varying vec4 faceV; varying vec3 localPanel;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
          #include <begin_vertex>
          faceV=vec4(normalMatrix*casing.xyz,casing.w);
          localPanel=position;
        `)
        shader.fragmentShader='varying vec4 faceV; varying vec3 localPanel; uniform vec3 bank,ambientCard;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
          #include <map_fragment>
        `).replace('#include <color_fragment>',`
          #include <color_fragment>
          vec3 N=normalize(faceV.xyz);
          vec2 uvSafe=abs(vMapUv-.5),width=max(fwidth(vMapUv),vec2(.002));
          vec2 border=(.5-uvSafe)/width;
          float edge=(1.-smoothstep(.0,1.45,min(border.x,border.y)))*faceV.w;
          float contact=smoothstep(-.04,.48,localPanel.y);
          float tool=sin(localPanel.x*4.8+localPanel.z*3.7+1.4*sin(localPanel.y*2.6));
          float polish=pow(max(0.,dot(N,vec3(-.53,.29,.796))),14.);
          float fill=pow(max(0.,dot(N,vec3(.73,.22,.647))),7.);
          vec3 skylight=mix(vec3(.36,.59,.83),ambientCard,.24);
          vec3 stripe=skylight*(.17*polish+.02*max(0.,N.y))+bank*.087*fill;
          float wet=1.+.08*tool;
          diffuseColor.rgb=diffuseColor.rgb*mix(1.,wet*(.58+.42*contact),faceV.w)
            +faceV.w*stripe*wet+edge*(.039*skylight+.05*bank);
        `)
      }
    }
    me.p.length && me.draw(n, new Qt({ vertexColors: true, transparent: true, depthWrite: false, opacity: 0.16 }));
    let V = Z.draw(n, _t);
    if (r > 0) {
      let R = V.clone();
      R.scale.y = -1, R.position.y = -0.042, n.add(R);
    }
    let Et = new Qt({ map: W, vertexColors: true, transparent: true, depthWrite: false, blending: ri });
    r && ae.draw(n, Et);
    let je = Ne ? le.draw(n, _t) : void 0, L = new Pt(), x = r ? 48 * r : 0, q = new Float32Array(x * 3);
    for (let R = 0; R < x; R++) q[R * 3] = I() * 26 - 13, q[R * 3 + 1] = I() * 10, q[R * 3 + 2] = -12 - I() * 10;
    L.setAttribute("position", new sn(q, 3));
    let Q = new Ts(L, new ws({ size: 0.1, color: u, transparent: true, opacity: 0.7, depthWrite: false }));
    n.add(Q);
    // Reflejos sobre la pista húmeda y balizas laterales vistas en perspectiva.
    // Se dibujan en un plano en el mundo, detrás de las unidades y de la mira.
    const runway=new Lt({
      uniforms:{t:{value:0},cold:{value:new ks(.13,.69,1.)},warm:{value:new ks(1.,.32,.048)}},
      transparent:true,depthWrite:false,blending:ri,
      vertexShader:`varying vec2 track;
      void main(){track=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 track;uniform float t;uniform vec3 cold,warm;
      void main(){
       float x=abs(track.x),z=track.y;
       float puddle=sin(z*24.+sin(x*13.2))*.046+sin(z*53.-x*11.)*.032;
       float dx=abs(x-2.12);
       float lane=abs(fract(z*.41)-.5);
       float lamp=(1.-smoothstep(.025,.055,dx))*(1.-smoothstep(.23,.29,lane));
       float glow=exp(-dx*6.7)*(1.-smoothstep(.25,.47,lane));
       float spread=exp(-abs(x-2.08+puddle)*3.7);
       float blink=.64+.36*cos(z*1.7-t*3.7);
       float band=exp(-abs(x-3.35+puddle*3.)*2.3);
       vec3 light=cold*(lamp*.9+glow*.55+spread*(.19+puddle))*blink+warm*band*(.2+puddle);
       gl_FragColor=vec4(light,1.);
      }`
    })
    if(r){
      const strip=new nt(new Gt(8.6,21),runway)
      strip.rotation.x=-Math.PI/2;strip.position.set(0,.011,-4.5)
      strip.renderOrder=-1
      n.add(strip)
    }
    function oe(R, b) {
      runway.uniforms.t.value=b?R:0;
      let A = b ? R : 0;
      if (je && (je.position.z = A * 6 % 9), Et.opacity = 0.81 + Math.sin(A * 2.05) * 0.075, r && b) {
        for (let T = 0; T < x; T++) q[T * 3 + 1] = (A * (0.36 + 0.044 * (T % 11)) + T * 3.71) % 10;
        L.attributes.position.needsUpdate = true;
      }
    }
    function fe() {
      let R = /* @__PURE__ */ new Set([Y, U, D, F]), b = /* @__PURE__ */ new Set([_t, Et,runway]);
      n.traverse((A) => {
        (A instanceof nt || A instanceof Ts) && (R.add(A.geometry), b.add(A.material));
      }), R.forEach((A) => A.dispose()), b.forEach((A) => A.dispose());
      for (let A of [St, N, W, ze, dt]) A.dispose();
      n.clear();
    }
    return { root: n, bg: p, fog: E, animate: oe, dispose: fe };
  }
  var vn = 594210, bt = 4674154, oi = 16774886, Vs = 16067094, gx = 7870002, Fc = 16753954, ht = 16757300, Uc = 16724300, Pi = 6488053, Zo = 374711, id = Math.PI, Oc = id * 2, Lr = class {
    xyz = [];
    paint = [];
    color = new Ve();
    finish = 0;
    set(e, t) {
      this.color.setHex(e), this.finish = t;
    }
    tri(e, t, n) {
      let { r: s, g: r, b: a } = this.color, o = this.finish;
      this.xyz.push(...e, ...t, ...n), this.paint.push(s, r, a, o, s, r, a, o, s, r, a, o);
    }
    quad(e, t, n, s) {
      this.tri(e, t, n), this.tri(e, n, s);
    }
    plate(e, t, n, s, r = 0, a = 0.16) {
      let o = 0, c = 0, l = 0;
      for (let g = 0; g < e.length; g++) {
        let y = e[g], m = e[(g + 1) % e.length];
        c += y[0], l += y[1], o += y[0] * m[1] - m[0] * y[1];
      }
      o < 0 && (e = [...e].reverse()), c /= e.length, l /= e.length, this.set(s, r);
      let h = (g, y) => e.map(([m, p]) => [c + (m - c) * g, l + (p - l) * g, y]), d = h(1 - a, t), u = h(1, t - n), f = a ? h(1, t - n * 0.36) : d;
      for (let g = 1; g < e.length - 1; g++) this.tri(d[0], d[g], d[g + 1]), this.tri(u[0], u[g + 1], u[g]);
      for (let g = 0; g < e.length; g++) {
        let y = (g + 1) % e.length;
        a && this.quad(d[g], f[g], f[y], d[y]), this.quad(f[g], u[g], u[y], f[y]);
      }
    }
    strip(e, t, n, s, r, a, o = 0, c = 0, l = 0.024) {
      let h = Math.cos(c), d = Math.sin(c);
      this.plate([[-s, -r], [s, -r], [s, r], [-s, r]].map(([u, f]) => [e + (h * u - d * f) / 2, t + (d * u + h * f) / 2]), n, l, a, o, 0);
    }
    lathe(e, t, n, s, r, a = 0, o = 12, c = id / o, l = Oc) {
      this.set(r, a);
      let h = (u) => s.map(([f, g]) => [e + f * Math.cos(u), t + f * n * Math.sin(u), g]), d = h(c);
      for (let u = 1; u <= o; u++) {
        let f = h(c + l * u / o);
        for (let g = 0; g < s.length - 1; g++) s[g][0] && this.tri(d[g], d[g + 1], f[g]), s[g + 1][0] && this.tri(d[g + 1], f[g + 1], f[g]);
        d = f;
      }
    }
    disc(e, t, n, s, r, a, o = 0, c = 12, l = 1) {
      this.lathe(e, t, l, [[0, n], [s * 0.84, n], [s, n - 0.25 * r], [s, n - r], [0, n - r]], a, o, c);
    }
    ring(e, t, n, s, r, a, o = 0, c = 12, l = 1, h = r) {
      this.lathe(e, t, l, [[s - r, n - h], [s - r, n - r * 0.2], [s - r * 0.73, n], [s - r * 0.23, n], [s, n - r * 0.2], [s, n - h], [s - r, n - h]], a, o, c);
    }
    shape() {
      let e = new Pt();
      return e.setAttribute("position", new rt(this.xyz, 3)), e.setAttribute("paint", new rt(this.paint, 4)), e.computeVertexNormals(), e.computeBoundingSphere(), e;
    }
  };
  function xx() {
    return new Lt({ uniforms: { charge: { value: 0 }, hit: { value: 0 }, pulse: { value: 0 } }, vertexShader: `
    attribute vec4 paint;
    varying vec4 pigment;
    varying vec2 facet;
    varying vec3 viewN,eye;
    void main(){
      vec4 p=modelViewMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*p;
      eye=-p.xyz;
      viewN=normalMatrix*normal;
      pigment=paint;
      facet=position.xy;
    }`, fragmentShader: `
    uniform float hit,pulse,charge;
    varying vec4 pigment;
    varying vec2 facet;
    varying vec3 viewN,eye;
    void main(){
      vec3 N=normalize(viewN),V=normalize(eye);
      vec3 P=pigment.rgb;
      float finish=pigment.w;
      float metal=step(.5,finish);
      float nv=max(dot(N,V),0.);
      float fres=pow(clamp(1.-nv,0.,1.),2.);
      vec3 soft=normalize(N+vec3(facet*.28,0.));
      vec3 r=reflect(-V,soft);
      float card=smoothstep(.9,.998,dot(r,vec3(-.48,.73,.49)));
      float slash=1.-smoothstep(.012,.11,abs(r.y-.43*r.x-.63));
      float up=max(0.,dot(N,vec3(-.51,.80,.31)));
      vec3 key=vec3(1.08,.97,.9)*up;
      vec3 sky=vec3(.27,.38,.55)*(.79+.49*N.y);
      float side=pow(max(0.,dot(N,vec3(.86,.3,-.41))),3.);
      vec3 rim=vec3(.32,.76,1.)*side + fres*vec3(.27,.44,.68);
      float bounce=.58+.7*smoothstep(-.57,.65,facet.y);
      vec3 sheen=mix(P+vec3(.05,.035,.04),vec3(1.),.32*metal);
      vec3 shade=P*(key+sky+.23)*bounce+rim+sheen*((.29+.36*metal)*slash+(.29+.57*metal)*card);
      shade+=vec3(.48,.091,.021)*max(0.,-N.y)*(.4+.31*metal);
      // Persiana de reflejos en la chapa. Usar el vector reflejado mantiene
      // el brillo en movimiento cuando el dron inclina las alas.
      float slat=abs(fract((r.x*.31+r.y)*4.5)-.5);
      float gloss=(1.-smoothstep(.04,.115+fwidth(slat),slat))*smoothstep(.13,.57,r.y);
      float micro=sin((facet.x*.24+facet.y)*188.)*(1.-smoothstep(.005,.027,fwidth(facet.y)));
      shade+=metal*vec3(.24,.39,.49)*gloss*(.76+.24*micro);
      shade+=fres*vec3(.087,.23,.31)*smoothstep(.15,.68,-N.x);
      shade+=vec3(.57,.12,.033)*charge*charge*(1.-smoothstep(.07,.44,length(facet)));
      shade+=fres*vec3(.85,.09,.012)*charge;
      shade+=hit*(.07+.43*fres)*vec3(1.,.62,.28);
      if(finish>1.5){
        shade=P*(1.35+.22*pulse);
        if(finish>2.5) shade=mix(shade,vec3(1.6,1.23,.75),charge*charge);
      }
      gl_FragColor=vec4(shade,1.);
      #include <colorspace_fragment>
    }` });
  }
  function _x(i, e, t, n, s) {
    let r = [8, 10, 6, 12][e % 4], a = [0.98, 1.06, 0.91, 1.08][e % 4];
    i.disc(0, 0, 0.08, 0.493, 0.42, vn, 0, r, a), i.disc(0, 0, 0.19, 0.464, 0.27, s, 0, r, a), i.ring(0, 0, 0.213, 0.413, 0.035, t ? ht : bt, 1, r, a), i.disc(0, 0, 0.243, 0.381, 0.13, vn, 0, r, 0.91);
    for (let o of [-1, 1]) i.plate([[o * 0.47, 0.15], [o * 0.53, -0.02], [o * 0.33, -0.43], [o * 0.15, -0.37], [o * 0.32, -0.07]], 0.256, 0.24, s), i.plate([[o * 0.39, -0.2], [o * 0.23, -0.51], [o * 0.08, -0.49], [o * 0.14, -0.36]], 0.291, 0.18, bt, 1), i.strip(o * 0.37, -0.185, 0.265, 0.12, 0.034, n, 2, o * 1.07), i.disc(o * 0.418, 0.013, 0.264, 0.047, 0.036, vn, 1, 6), i.disc(o * 0.418, 0.013, 0.271,
    0.022, 0.022, bt, 1, 6), i.plate([[o * 0.12, -0.35], [o * 0.3, -0.36], [o * 0.29, -0.55], [o * 0.19, -0.63], [o * 0.12, -0.47]], 0.058, 0.25, gx), i.strip(o * 0.22, -0.55, 0.068, 0.099, 0.03, Uc, 3);
    i.plate([[-0.2, -0.285], [0.2, -0.285], [0.104, -0.51], [-0.104, -0.51]], 0.325, 0.2, vn);
    for (let o = 0; o < 3; o++) i.strip(0, -0.34 - o * 0.056, 0.33, 0.237 - 0.041 * o, 0.025, o === 0 ? n : bt, o === 0 ? 3 : 1);
    i.ring(0, 0, 0.28, 0.297, 0.042, bt, 1, 16, 0.89), i.ring(0, 0, 0.305, 0.25, 0.024, Uc, 3, 16, 0.85), i.disc(0, 0, 0.335, 0.204, 0.083, 5770018, 0, 12, 0.88), i.disc(0, 0, 0.351, 0.17, 0.049, Uc, 3, r, 0.83), i.disc(0, 0, 0.363, 0.124, 0.04, Fc, 3, r, 0.85), i.disc(0, 0, 0.375, 0.074, 0.025, oi, 2, 10, 0.93), i.strip(0, 6e-3, 0.354, 0.633, 0.035, Fc, 3);
    for (let o of [-1, 1]) i.plate([[o * 0.022, 0.24], [o * 0.14, 0.461], [o * 0.39, 0.395], [o * 0.512, 0.22], [o * 0.42, 0.165], [o * 0.053, 0.095]], 0.34, 0.238, s), i.plate([[o * 0.042, 0.1], [o * 0.42, 0.167], [o * 0.377, 0.122], [o * 0.038, 0.062]], 0.351, 0.044, t ? ht : vn, 1, 0.02), i.strip(o * 0.312, 0.273, 0.347, 0.052, 0.114, oi, 0, o * 0.57), i.strip(o * 0.365, 0.245, 0.347, 0.018, 0.098,
    oi, 0, o * 0.57);
    if (i.plate([[-0.116, 0.486], [0.116, 0.486], [0.077, 0.226], [0, 0.158], [-0.077, 0.226]], 0.359, 0.248, t ? ht : bt, 1), i.strip(0, 0.306, 0.362, 0.037, 0.11, n, 2), t) {
      for (let o of [-1, 1]) i.plate([[o * 0.04, 0.374], [o * 0.32, 0.514], [o * 0.53, 0.818], [o * 0.18, 0.65]], 0.216, 0.164, ht, 1), i.plate([[o * 0.054, -0.39], [o * 0.146, -0.35], [o * 0.129, -0.59], [o * 0.065, -0.697]], 0.34, 0.125, ht, 1);
      i.plate([[-0.108, 0.42], [0, 0.805], [0.108, 0.42], [0, 0.28]], 0.37, 0.229, s), i.plate([[-0.044, 0.44], [0, 0.638], [0.044, 0.44], [0, 0.356]], 0.383, 0.034, n, 2);
    }
  }
  function vx(i, e, t, n) {
    let s = e >= 12, r = s ? ht : oi;
    function a(l, h, d, u = n, f = 0.09) {
      let [g, y] = l, [m, p] = h, E = Math.atan2(p - y, m - g), P = Math.cos(E), v = Math.sin(E), S = Math.hypot(m - g, p - y), w = (I, _) => [g + S * I * P - v * _ * d, y + S * I * v + P * _ * d];
      i.plate([w(0, -0.33), w(0.36, -0.5), h, w(0.34, 0.5), w(0, 0.34)], f, 0.145, u), i.strip(...w(0.43, 0.085), f + 4e-3, S * 0.45, d * 0.116, t, 3, E), i.strip(...w(0.2, -0.2), f + 8e-3, S * 0.073, d * 0.36, r, 1, E);
    }
    function o(l, h, d, u) {
      i.disc(l, h, u, d, 0.165, vn, 0, 10), i.ring(l, h, u + 0.017, d * 0.88, d * 0.25, s ? ht : bt, 1, 10), i.disc(l, h, u + 0.022, d * 0.417, 0.05, t, 3, 8);
    }
    function c(l, h) {
      let d = h;
      i.plate([[0.45, l + 0.22], [0.73, l + 0.405], [0.94, l + 0.263], [0.936 + d, l - 0.054], [0.69 + d, l - 0.414], [0.49 + d, l - 0.326]], 0.175, 0.355, n), i.plate([[0.547, l + 0.209], [0.776, l + 0.315], [0.885, l + 0.17], [0.836 + d, l - 0.068], [0.637 + d, l - 0.292]], 0.198, 0.052, vn), i.plate([[0.59, l + 0.19], [0.754, l + 0.255], [0.841, l + 0.139], [0.784 + d, l - 0.057], [0.68 + d, l -
      0.217]], 0.214, 0.041, s ? ht : bt, 1);
      for (let u = 0; u < 3; u++) i.strip(0.716 + u * 6e-3, l + 0.127 - u * 0.064, 0.222, 0.138 - u * 0.018, 0.031, t, 3, 0.21);
    }
    switch (i.strip(0.51, 0, -0.025, 0.433, 0.175, bt, 1, 0, 0.181), e) {
      case 0:
        i.plate([[0.41, 0.14], [0.513, 0.484], [0.684, 0.58], [0.897, 0.305], [0.766, 0.119]], 0.011, 0.237, n), i.strip(0.683, 0.388, 0.016, 0.146, 0.04, r, 1, -0.172), i.ring(0.691, 0.02, 0.13, 0.314, 0.112, n, 0, 12, 1, 0.24), i.ring(0.691, 0.02, 0.136, 0.247, 0.032, t, 3, 12);
        for (let l = 0; l < 6; l++) {
          let h = l * Oc / 6;
          i.strip(0.691 + Math.cos(h) * 0.117, 0.02 + Math.sin(h) * 0.117, 0.076, 0.204, 0.06, bt, 1, h - 0.29);
        }
        o(0.691, 0.02, 0.106, 0.126), a([0.598, -0.2], [0.737, -0.62], 0.218);
        break;
      case 1:
        i.plate([[0.47, -0.27], [0.55, 0.527], [0.754, 0.803], [0.898, 0.43], [0.826, -0.5], [0.67, -0.627]], 0.133, 0.35, n), i.strip(0.695, 0.025, 0.154, 0.209, 0.709, vn, 0, -0.074), i.strip(0.708, 0.211, 0.168, 0.104, 0.237, t, 3, -0.074);
        for (let l = 0; l < 4; l++) i.strip(0.692 - l * 5e-3, -0.017 - l * 0.077, 0.164, 0.163, 0.037, bt, 1, 0.085);
        a([0.768, 0.135], [0.961, 0.475], 0.141, bt);
        break;
      case 2:
        i.plate([[0.315, 0.308], [0.961, 0.521], [0.917, -0.109], [0.65, -0.464], [0.423, -0.197]], 0.114, 0.201, n), i.plate([[0.538, 0.181], [0.906, 0.393], [0.849, -0.064], [0.707, -0.277]], 0.135, 0.064, vn), i.strip(0.763, 0.142, 0.151, 0.241, 0.047, t, 3, 0.535), i.strip(0.783, 0.039, 0.151, 0.137, 0.035, r, 1, 0.535), a([0.344, 0.314], [0.677, 0.66], 0.2, bt, 0.045), a([0.464, -0.234], [0.734,
        -0.623], 0.13, bt, -0.05);
        break;
      case 3:
        a([0.519, 0.231], [0.482, 0.783], 0.191), a([0.51, 0.303], [0.931, 0.73], 0.24), a([0.491, 0.122], [0.963, 0.334], 0.196, bt), i.plate([[0.382, -0.177], [0.465, 0.478], [0.693, 0.302], [0.725, -0.03], [0.523, -0.311]], 0.109, 0.283, n), o(0.541, 0.107, 0.116, 0.134), a([0.524, -0.089], [0.858, -0.477], 0.23);
        break;
      case 4:
        i.plate([[0.319, 0.36], [0.515, 0.685], [0.82, 0.462], [0.94, 0.085], [0.662, 0.115]], 0.067, 0.243, n), i.plate([[0.643, 0.188], [0.934, 0.235], [0.98, -0.148], [0.811, -0.438], [0.647, -0.233]], 0.124, 0.16, bt, 1), i.plate([[0.648, -0.159], [0.911, -0.242], [0.716, -0.549], [0.326, -0.739]], 0.143, 0.22, n), i.strip(0.702, -0.381, 0.149, 0.281, 0.046, t, 3, 0.902), o(0.792, 0.061, 0.134,
        0.148);
        break;
      case 5:
        for (let l = -1; l <= 1; l++) a([0.41, l * 0.176], [0.995 - 0.16 * Math.abs(l), 0.113 + l * 0.555], 0.219, l === 0 ? bt : n);
        o(0.557, 0.04, 0.116, 0.151);
        break;
      case 6:
        for (let l = -2; l <= 2; l++) {
          let h = l * 0.505;
          a([0.36 * Math.cos(h), 0.34 * Math.sin(h)], [Math.cos(h) * 0.995, 0.915 * Math.sin(h)], 0.204, l % 2 === 0 ? n : bt, 0.055);
        }
        o(0.578, 0, 0.113, 0.124);
        break;
      case 7:
        for (let l = -1; l <= 1; l++) {
          let h = 0.781 - 0.226 * Math.abs(l), d = 0.453 * l;
          i.disc(h, d, 0.086, 0.214, 0.214, n, 0, 10, 1.247), i.ring(h, d, 0.105, 0.155, 0.037, r, 1, 10, 1.214), i.disc(h, d, 0.132, 0.108, 0.068, vn, 0, 8, 1.3), i.strip(h, d, 0.14, 0.034, 0.169, t, 3, -l * 0.2);
        }
        break;
      case 8:
        c(0, 0.013), a([0.551, 0.346], [0.738, 0.65], 0.204, bt, -0.011), a([0.56, -0.269], [0.594, -0.648], 0.258, n, 0.022);
        break;
      case 9:
        a([0.455, 0], [1.02, 0.01], 0.255, n, 0.032), o(0.633, 0.01, 0.12, 0.084);
        break;
      case 10:
        i.plate([[0.327, 0.141], [0.734, 0.503], [0.923, 0.73], [0.91, 0.186], [0.615, -0.091], [0.321, -0.056]], 0.146, 0.287, n), i.strip(0.73, 0.268, 0.15, 0.352, 0.057, r, 1, 0.695), a([0.523, -0.099], [1, 0.108], 0.156, bt), a([0.459, -0.182], [0.851, -0.516], 0.19);
        break;
      case 11:
        i.plate([[0.32, 0.313], [0.639, 0.374], [0.736, 0.019], [0.587, -0.58], [0.432, -0.437]], 0.105, 0.221, n);
        for (let l = 0; l < 3; l++) i.strip(0.57, -0.082 - 0.086 * l, 0.136, 0.174, 0.048, vn, 0, -0.314);
        a([0.454, 0.127], [0.896, 0.796], 0.256, ht, 0.158), a([0.613, 0.025], [0.982, -0.309], 0.192, bt);
        break;
      case 12:
        for (let l of [-1, 1]) a([0.355, 0.335 * l], [0.789, 0.723 * l], 0.222, ht);
        a([0.418, 0], [1.017, 0], 0.25), o(0.671, 0, 0.113, 0.126);
        break;
      case 13:
        i.plate([[0.301, 0.086], [0.712, 0.798], [0.933, 0.841], [0.973, 0.282], [0.863, 0.027], [0.406, -0.156]], 0.134, 0.183, n), i.plate([[0.47, 0.088], [0.835, 0.68], [0.919, 0.29], [0.779, 0.117]], 0.152, 0.078, ht, 1), o(0.756, 0.318, 0.127, 0.169), i.plate([[0.428, -0.076], [0.883, -0.097], [0.957, -0.393], [0.671, -0.805], [0.432, -0.482]], 0.096, 0.236, n), a([0.586, -0.228], [0.699, -0.669],
        0.215, ht, 0.147);
        break;
      case 14:
        c(0.217, -0.023), i.plate([[0.435, -0.096], [0.94, 0.093], [0.866, -0.426], [0.615, -0.841], [0.379, -0.443]], 0.253, 0.243, n);
        for (let l = 0; l < 3; l++) i.strip(0.669, -0.16 - l * 0.094, 0.269, 0.309 - l * 0.04, 0.041, l === 1 ? t : ht, l === 1 ? 3 : 1, 0.283);
        a([0.483, 0.269], [0.858, 0.86], 0.197, ht);
        break;
      case 15:
        for (let l = 0; l < 4; l++) {
          let h = l / 3 * 2 - 1, d = 0.867 - Math.abs(h) * 0.262;
          i.strip(0.564, h * 0.315, 0.018, 0.522, 0.113, bt, 1, h * 0.677, 0.176), a([d, 0.492 * h], [d + 0.209, 0.843 * h], 0.181, n, 0.097), o(d, h * 0.492, 0.111, 0.169);
        }
        break;
      case 16:
        i.plate([[0.326, 0.318], [0.647, 0.724], [0.946, 0.396], [0.895, -0.138], [0.643, -0.377], [0.387, -0.169]], 0.073, 0.35, n);
        for (let l = 0; l < 4; l++) i.strip(0.699, 0.416 - l * 0.105, 0.103, 0.213 + l * 0.02, 0.046, l === 2 ? t : ht, l === 2 ? 3 : 1, -0.441);
        i.plate([[0.489, -0.103], [0.831, -0.199], [0.699, -0.647], [0.463, -0.923]], 0.207, 0.177, oi, 1), i.strip(0.664, -0.377, 0.21, 0.262, 0.043, ht, 1, 1.836);
        break;
      case 17:
        for (let l = 0; l < 3; l++) a([0.356, 0.14], [0.526 + l * 0.211, 0.902 - l * 0.135], 0.186, l === 1 ? n : ht, -0.027 + l * 0.068);
        i.plate([[0.358, 0.274], [0.88, 0.145], [0.94, -0.091], [0.603, -0.754], [0.456, -0.448]], 0.157, 0.328, n), a([0.739, -0.087], [0.568, -0.598], 0.18, ht, 0.185), o(0.692, 0.026, 0.142, 0.2);
        break;
      case 18:
        a([0.429, 0.041], [1.001, 0.387], 0.235, ht), a([0.369, -0.152], [0.98, -0.467], 0.232), o(0.648, 0, 0.218, 0.201);
        break;
      case 19:
        a([0.377, 0.274], [0.825, 0.856], 0.226, ht), a([0.381, 0.148], [0.984, 0.463], 0.222, n), a([0.334, -0.317], [0.754, -0.879], 0.284, ht), a([0.473, -0.133], [0.99, -0.481], 0.209, n), i.plate([[0.388, 0.25], [0.711, 0.363], [0.926, 0.192], [0.865, -0.212], [0.636, -0.373], [0.425, -0.27]], 0.191, 0.282, ht, 1), o(0.699, 0, 0.232, 0.222), i.ring(0.699, 0, 0.253, 0.132, 0.029, n, 0, 8), i.strip(
        0.699, 0, 0.254, 0.052, 0.129, oi, 2);
        break;
    }
  }
  function yx(i, e, t) {
    let n = e === 9 ? 0.765 : 0.909, s = e === 18 ? 12 : e === 19 ? 8 : 16;
    i.ring(0, 0, -0.177, n, 0.084, vn, 1, 32), i.ring(0, 0, -0.162, n - 0.031, 0.024, t, 3, 32), i.ring(0, 0, -0.228, n - 0.142, 0.026, ht, 1, 32);
    for (let r = 0; r < s; r++) {
      let a = r * Oc / s, o = Math.cos(a), c = Math.sin(a);
      i.strip((n - 0.09) * o, (n - 0.09) * c, -0.109, 0.212, r % 3 === 0 ? 0.092 : 0.052, e === 9 ? Vs : ht, 1, a, 0.143), (e === 19 || e === 12) && i.disc((n - 0.098) * o, (n - 0.098) * c, -0.096, 0.045, 0.042, t, 3, 6);
    }
  }
  function bx(i, e, t) {
    i.disc(0, -0.207, 0.113, 0.438, 0.424, Zo, 0, 16), i.ring(0, -0.205, 0.173, 0.433, 0.071, 14874623, 0, 16), i.disc(0, -0.208, 0.188, 0.362, 0.08, 206144, 0, 16), i.ring(0, -0.208, 0.194, 0.347, 0.024, Pi, 2, 16), i.strip(0, -0.208, 0.208, 0.536, 0.16, Pi, 2), i.strip(0, -0.208, 0.209, 0.16, 0.536, Pi, 2), i.disc(0, 0.344, 0.121, 0.528, 0.382, 14874623, 0, 18, 0.587), i.disc(0, 0.341, 0.181, 0.452,
    0.114, 206144, 0, 18, 0.506), i.strip(0, 0.65, -0.024, 0.038, 0.173, bt, 1), i.disc(0, 0.744, 0.021, 0.086, 0.109, Pi, 2, 10);
    for (let r of [-1, 1]) i.disc(r * 0.506, 0.325, 0.075, 0.093, 0.201, Zo, 0, 8, 1.374), i.disc(r * 0.513, 0.32, 0.09, 0.049, 0.047, Pi, 2, 8, 1.425), i.disc(r * 0.238, -0.582, 0.018, 0.134, 0.157, 14874623, 0, 10, 0.846), i.strip(r * 0.236, -0.683, 0.016, 0.148, 0.051, Pi, 2), t.disc(r * 0.174, 0, 0.203, 0.062, 0.031, Pi, 2, 12, 1.57), i.strip(r * 0.049, 0.279, 0.202, 0.121, 0.024, Pi, 2, r * 0.426);
    e.strip(0.533, -0.054, 0.041, 0.322, 0.148, 14874623, 0, 0.602, 0.165), e.strip(0.696, 0.092, 0.061, 0.129, 0.326, Zo, 0, -0.473, 0.174), e.disc(0.659, 9e-3, 0.072, 0.124, 0.132, 14874623), e.disc(0.793, 0.256, 0.129, 0.17, 0.213, 0x79abc0, 0, 12), e.disc(0.784, 0.241, 0.14, 0.084, 0.055, Zo);
    for (let r = -1; r <= 1; r++) {
      let a = 0.795 + r * 0.119, o = 0.457 - 0.025 * Math.abs(r);
      e.strip(a, o-.019, .066, .092, .16, 0x6094a5, 0, -r*.229, .129);
      e.disc(a+r*.012,o+.037,.07,.052,.126,0x183c4d,0,8);
      e.disc(a+r*.022,o+.112,.078,.046,.109,0x9bcad6,0,8);
    }
    e.disc(0.627, 0.313, 0.104, 0.075, 0.152, 14874623, 0, 8, 1.311);
  }
  function Mx(i, e) {
    e.ring(0, 0, 8e-3, 0.774, 0.075, ht, 1, 20), e.ring(0, 0, 0.021, 0.734, 0.025, Fc, 2, 20);
    for (let t of [-1, 1]) e.plate([[t * 0.675, 0], [t * 0.783, 0.108], [t * 0.987, 0], [t * 0.783, -0.108]], 0.081, 0.176, ht, 1), e.disc(t * 0.78, 0, 0.092, 0.046, 0.061, oi, 2, 8);
    i.plate([[0, 0.844], [0.551, 0], [0, -0.844], [-0.551, 0]], 0.309, 0.995, ht, 1, 0.396), i.plate([[0, 0.584], [0.361, 0], [0, -0.584], [-0.361, 0]], 0.336, 0.154, 16742420, 2);
    for (let t of [-1, 1]) i.plate([[-0.096, 0], [0, 0.444 * t], [0.096, 0]], 0.349, 0.024, oi, 2), i.plate([[0, -0.12], [0.28 * t, 0], [0, 0.12]], 0.35, 0.024, oi, 2);
  }
  function sd(i) {
    let e = new Ot(), t = new Ot(), n = i >= 12 && i < 20, s = i === 20, r = i === 21;
    e.name = "Vector/" + i, e.add(t);
    let a = xx(), o = new Lr(), c = new Lr(), l = new Lr(), h = [16759332, 16731184, 16762165, 16738384, 16730487, 16764471, 16462656, 16739383][i % 8], d = [Vs, 16732195, Vs, 13176103, 16725530, Vs, 14357302, 16265780, 13112611, Vs, 16729636, 13899059, 13504549, 15409749, 11408186, Vs, 16726297, 15409496, 12523047, 15538975][i];
    s ? bx(o, c, l) : r ? Mx(o, l) : (_x(o, i, n, h, d), vx(c, i, h, d), [9, 12, 18, 19].includes(i) && yx(l, i, h));
    let u = o.shape();
    t.add(new nt(u, a));
    let f = c.xyz.length ? c.shape().translate(-0.388, 0, 0) : null, g = new Ot(), y = new Ot();
    f && (g.add(new nt(f, a)), y.add(new nt(f, a)), g.scale.x = -1, g.position.x = -0.388, y.position.x = 0.388, t.add(g, y));
    let m = l.xyz.length ? l.shape() : null, p = new Ot();
    m && (p.add(new nt(m, a)), t.add(p)), s && (p.position.y = 0.364);
    let E = !s && !r ? new nt(new Gt(1.74, 1), new Lt({ uniforms: a.uniforms, transparent: true, depthWrite: false, blending: ri, vertexShader: `
    varying vec2 st;
    void main(){
      st=position.xy;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`, fragmentShader: `
    varying vec2 st;
    uniform float charge,pulse;
    void main(){
      float c=charge*charge;
      float fade=1.-smoothstep(.11,.48,length(st));
      float ray=1.-smoothstep(0.,.021+c*.028,abs(st.y));
      ray*=1.-smoothstep(.05,.54+.31*c,abs(st.x));
      float intensity=fade*fade*(.19+.32*c+.04*pulse)+ray*(.21+.68*c);
      gl_FragColor=vec4(1.,.17+.33*c,.02,intensity);
    }` })) : null;
    E && (E.position.z = 0.404, t.add(E));
    function P(v, S, w, I) {
      let _ = v + I * 1.71;
      if (a.uniforms.charge.value = S, a.uniforms.pulse.value = Math.sin(_ * 4 + S * 6), a.uniforms.hit.value = w, t.rotation.y = Math.sin(_ * 1.724) * 0.092 * (1 - S), t.rotation.x = Math.sin(_ * 2.412) * 0.053 - 0.102 * S + 0.148 * w, t.rotation.z = Math.sin(_ * 1.917) * 0.032 + 0.045 * w, s) g.rotation.z = 0.093 * Math.cos(_ * 5), y.rotation.z = 0.093 * Math.sin(_ * 5), p.scale.y = 1 - 0.92 * Math.
      pow(Math.max(0, Math.cos(_ * 1.84)), 120);
      else if (r) p.rotation.x = Math.sin(_ * 1.849) * 0.76, p.rotation.z = Math.cos(_ * 1.422) * 0.301, t.rotation.y = Math.sin(_ * 2.15) * 0.438;
      else {
        p.rotation.z = _ * (i === 18 ? -0.27 : 0.452);
        let C = (Math.sin(_ * (2.51 + 0.133 * i)) * 0.044 + 0.077 * S - 0.071 * w) * (n ? 0.7 : 1);
        g.rotation.z = -C, y.rotation.z = C;
      }
    }
    return { root: e, wings:[g,y], animate: P, dispose() {
      e.removeFromParent(), E?.geometry.dispose(), E?.material.dispose(), u.dispose(), f?.dispose(), m?.dispose(), a.dispose();
    } };
  }
  var ad = 2 * Math.tan(26 * Math.PI / 180), rd = ad * 16 / 9, Sx = () => {
    let i = document.createElement("canvas");
    i.width = i.height = 64;
    let e = i.getContext("2d"), t = e.createRadialGradient(32, 32, 0, 32, 32, 31);
    return t.addColorStop(0, "#000b"), t.addColorStop(1, "#0000"), e.fillStyle = t, e.fillRect(0, 0, 64, 64), new Gi(i);
  }, Jo = class {
    scene = new rr();
    camera = new Yt(52, 16 / 9, 0.08, 160);
    gl;
    world;
    units = [];
    pool = /* @__PURE__ */ new Map();
    decals = [];
    shadow = new Qt({ map: Sx(), transparent: true, depthWrite: false });
    plane = new Gt(1, 1);
    hand = td();
    fireTime = -1;
    cover = 0;
    prev = 0;
    quality = 1;
    constructor(e) {
      this.camera.add(this.hand.root), this.scene.add(this.camera), this.gl = new Wo({ canvas: e, alpha: false, antialias: false, powerPreference: "high-performance", preserveDrawingBuffer: false });
    }
    resize(e = this.quality) {
      this.quality = e;
      let t = Math.min([768, 1920, 2560][e], Math.round(Math.min(innerWidth, innerHeight * 16 / 9) * Math.min(devicePixelRatio, 2) * [0.66, 1, 1.25][e]));
      this.gl.setSize(t, Math.round(t * 9 / 16), false);
    }
    clear() {
      this.world && (this.scene.remove(this.world.root), this.world.dispose(), this.world = void 0);
      for (let e of this.units) {
        this.scene.remove(e.root);
        let t = e.root.userData.type, n = this.pool.get(t) || [];
        n.length < 3 ? (n.push(e), this.pool.set(t, n)) : e.dispose();
      }
      for (let e of this.decals) this.scene.remove(e);
      this.units = [], this.decals = [];
    }
    load(e) {
      this.prev = 0, this.cover = 0, this.fireTime = -1, this.clear(), this.resize(e.p.quality);
      let t = this.world = nd(e.m, e.stage, this.quality);
      this.scene.add(t.root), this.scene.background = t.bg, this.scene.fog = t.fog;
      for (let n of e.e.actors) {
        let s = this.pool.get(n.k)?.pop() || sd(n.k);
        for(const wing of s.wings)wing.visible=true
        s.root.userData.type = n.k, this.units.push(s), this.scene.add(s.root);
        let r = new nt(this.plane, this.shadow);
        r.rotation.x = -Math.PI / 2, this.decals.push(r), this.scene.add(r);
      }
      this.draw(e.e, 0);
    }
    draw(e, t, n = { x: 0.5, y: 0.5 }) {
      let s = Math.max(0, t - this.prev);
      this.prev = t;
      let r = e.phase === "cover" || e.moving ? 1 : 0;
      this.cover = e.rules.motion ? this.cover + (r - this.cover) * Math.min(1, s * 11) : r, this.hand.animate(t, Ct(1 - (t - this.fireTime) / 0.24), this.cover, n.x, n.y, e.rules.motion), this.hand.root.visible = !e.moving && this.cover < 0.995, this.world?.animate(t, e.rules.motion);
      let { x: a, z: o } = e.camera;
      this.camera.position.set(a, 2.6, o), this.camera.rotation.set(-0.021 * o, 0.095 * a, -0.024 * a);
      // The encounter clock stops at victory. Use the remaining presentation
      // time for the rescue flight and the last drone's breakup only.
      const afterClear=e.phase==="won"?Math.max(0,t-e.elapsed-e.rail):0
      for (let c of e.actors) {
        let l = this.units[c.id], h = l.root, d = this.decals[c.id];
        if(c.life<=0&&c.k<20&&e.rules.motion&&this.quality&&story.options.cinematic&&h.visible&&l.wings[0].visible){
          story.stage.fx?.detach(l)
        }
        const death=c.death+afterClear
        const rescue=c.k===20&&c.life>0&&e.phase==="won"
        const lift=rescue?Qi((afterClear-.065)/(e.rules.motion?.62:.22)):0
        d.visible=h.visible=!e.moving&&c.age>=0&&(c.life>0||death<.21)&&lift<1
        if(!h.visible)continue
        let u = 6.15 + (1 - c.pos.y) * 3.1, f = c.r * u * rd * e.rules.size, g = c.life === 0 ? 1 - Qi(death / 0.21) : 1;
        h.position.set((c.pos.x - 0.5) * u * rd, 2.6 + (0.5 - c.pos.y) * u * ad, -u), h.scale.setScalar(f * g * (e.rules.motion ? 0.85 + 0.15 * Qi(c.age / 0.16) : 1)), d.position.set(h.position.x, 0.018, -u), d.scale.set(f * 2.4 * g, f * 1.4 * g, 1), l.animate(e.rules.motion ? t : 0, c.warn, c.hit, c.id);
        if(c.k===13&&e.rules.link&&c.life<=c.hp/2&&e.rules.motion){
          const spread=.28*(1-c.warn)+.27*c.hit
          l.wings[0].rotation.z-=spread;l.wings[1].rotation.z+=spread
        }
        if(rescue){
          if(e.rules.motion){
            const side=c.pos.x<.5?-1:1,turn=Math.sin(Math.PI*lift)
            h.position.x+=side*.84*lift
            h.position.y+=lift*(u*ad*(.16+c.pos.y))-.13*turn
            h.position.z-=1.3*lift
            l.wings[0].rotation.z-=.56*turn
            l.wings[1].rotation.z+=.56*turn
            d.position.x=h.position.x;d.position.z=h.position.z
          }
          d.scale.multiplyScalar(1-lift)
          h.scale.multiplyScalar(1-(e.rules.motion?Qi((lift-.57)/.43):lift))
        }
      }
      story.stage.state=e;story.stage.aim=n;story.render(this,Tt==="game")
    }
  };
  var Ko = (i) => Number.isFinite(i) ? Math.min(1, Math.max(0, i)) : 0, Ii = (i) => 440 * 2 ** ((i - 69) / 12);
  var wx = [[0, 7, 15, 26], [-4, 7, 12, 15], [-7, 0, 8, 15], [-5, 2, 11, 14]], Tx = [[[0, 19, 3], [3, 22, 1], [6, 26, 3], [10, 19, 2], [12, 15, 3]], [[2, 19, 2], [5, 24, 4], [10, 22, 2], [14, 15, 1]], [[0, 17, 3], [3, 19, 1], [6, 24, 3], [9, 27, 1], [11, 26, 3]], [[0, 23, 3], [4, 19, 2], [7, 14, 3], [13, 11, 2]]], Ex = [[[0, 12, 5], [6, 15, 2], [11, 19, 4]], [[3, 20, 3], [8, 19, 5]], [[0, 15, 4], [
  5, 17, 2], [10, 12, 4]], [[1, 11, 3], [7, 14, 4], [12, 19, 3]]], Ax = [40, 38, 41, 36, 42, 39, 38, 43, 37, 40, 38], Cx = [112, 117, 120, 116, 130, 135, 114, 126, 132, 138, 88], Rx = { nav: 0.065, danger: 0.32, tick: 0.35, empty: 0.22, damage: 0.17, kill: 0.055 };
  function Dr(i, e, t, n = 0.018) {
    let s = i.value;
    i.cancelScheduledValues(t), t === 0 ? i.setValueAtTime(e, t) : (i.setValueAtTime(s, t), i.linearRampToValueAtTime(e, t + n));
  }
  var Bc = class {
    constructor(e) {
      this.ctx = e;
      this.master = e.createGain(), this.score = e.createGain(), this.effects = e.createGain(), this.duck = e.createGain(), this.room = e.createGain(), this.dry = e.createGain(), this.master.gain.value = 0;
      let t = e.createDynamicsCompressor();
      t.threshold.value = -10, t.knee.value = 8, t.ratio.value = 8, t.attack.value = 3e-3, t.release.value = 0.16, this.master.connect(t).connect(e.destination), this.effects.connect(this.master), this.dry.connect(this.duck).connect(this.score).connect(this.master), this.room.connect(this.dry), this.parts = this.section();
      let n = e.createDelay(1);
      n.delayTime.value = 0.322;
      let s = e.createBiquadFilter();
      s.frequency.value = 2150;
      let r = e.createGain();
      r.gain.value = 0.24;
      let a = e.createStereoPanner();
      a.pan.value = 0.45, this.room.connect(n).connect(s).connect(r), r.connect(a).connect(this.dry), r.connect(n), this.noise = e.createBuffer(1, e.sampleRate * 3, e.sampleRate);
      let o = this.noise.getChannelData(0), c = 1907105831;
      for (let d = 0; d < o.length; d++) c = Math.imul(c, 1664525) + 1013904223 >>> 0, o[d] = c / 2147483648 - 1;
      let l = (...d) => e.createPeriodicWave(new Float32Array(d.length + 1), new Float32Array([0, ...d]));
      this.waves = { celli: l(1, 0.44, 0.35, 0.14, 0.12, 0.1, 0.16, 0.085, 0.055, 0.04, 0.05, 0.03), reed: l(1, 0.12, 0.45, 0.28, 0.24, 0.065, 0.08, 0.088, 0.04, 0.02), bell: l(1, 0.27, 0.08, 0.02, 0.12, 0, 0, 0.035), sub: l(1, 0.38, 0.21, 0.15, 0.03, 0.035) };
      let h = window.setInterval(() => {
        this.ctx.state === "closed" ? window.clearInterval(h) : this.schedule();
      }, 50);
    }
    ctx;
    master;
    score;
    effects;
    duck;
    room;
    dry;
    parts;
    noise;
    waves;
    mission = -1;
    danger = 0;
    boss = false;
    paused = false;
    next = 0;
    step = 0;
    last = /* @__PURE__ */ new Map();
    duckUntil = 0;
    canPlay = true;
    canScore = true;
    offset = 0;
    section() {
      let e = this.ctx.createGain(), t = this.ctx.createGain();
      return e.connect(this.dry), t.connect(this.room), [e, t];
    }
    mix([e, t, n]) {
      let s = this.ctx.currentTime;
      Dr(this.master.gain, e, s), Dr(this.score.gain, t, s), Dr(this.effects.gain, n, s), this.canPlay = e * n > 0, this.canScore = e * t > 0;
    }
    envelope(e, t, n, s, r, a) {
      let o = this.ctx.createGain();
      if (o.gain.setValueAtTime(0, t), o.gain.linearRampToValueAtTime(s, t + r), r > 0.04 && o.gain.linearRampToValueAtTime(s * 0.68, t + n * 0.68), o.gain.exponentialRampToValueAtTime(5e-5, t + n), o.gain.linearRampToValueAtTime(0, t + n + 4e-3), a) {
        let c = this.ctx.createStereoPanner();
        c.pan.value = a, o.connect(c).connect(e);
      } else o.connect(e);
      return o;
    }
    tone(e, t, n, s, r, a, o = s, c = 4e-3, l = 0) {
      let h = this.ctx.createOscillator();
      n === "sine" || n === "triangle" ? h.type = n : h.setPeriodicWave(this.waves[n]), h.frequency.setValueAtTime(s, t), o !== s && h.frequency.exponentialRampToValueAtTime(o, t + r * 0.72), h.connect(this.envelope(e, t, r, a, c, l)), h.start(t), h.stop(t + r + 6e-3);
    }
    air(e, t, n, s, r, a, o = 2e-3, c = 0) {
      let l = this.ctx.createBufferSource();
      l.buffer = this.noise, l.loop = true;
      let h = this.ctx.createBiquadFilter();
      h.type = "bandpass", h.Q.value = 1.25, h.frequency.setValueAtTime(n, t), h.frequency.exponentialRampToValueAtTime(s, t + r), l.connect(h).connect(this.envelope(e, t, r, a, o, c)), this.offset = (this.offset + 0.217) % 3, l.start(t, this.offset), l.stop(t + r + 6e-3);
    }
    update(e, t, n, s) {
      let r = this.ctx.currentTime;
      if (this.mission !== e) {
        for (let a of this.parts) Dr(a.gain, 0, r, 0.15);
        this.parts = this.section(), this.mission = e, this.step = 0, this.next = r + 0.055;
      }
      this.danger = Ko(t), this.boss = n, this.paused !== s && (this.paused = s, Dr(this.dry.gain, s ? 0 : 1, r, 0.035), s || (this.next = r + 0.05)), this.schedule();
    }
    schedule() {
      if (this.paused || !this.canScore || this.ctx.state !== "running" || document.hidden) return;
      let e = this.ctx.currentTime;
      if (this.next > e + 0.18) return;
      let t = Number.isInteger(this.mission) && this.mission >= 0 && this.mission <= 9 ? this.mission : 10, n = t !== 10 && this.boss, s = 15 / (Cx[t] + (n ? 10 : 0));
      for (this.next < e && (this.next = e + 9e-3); this.next < e + 0.18; ) this.bar(t, n, this.next, s), this.next += s, this.step = (this.step + 1) % 256;
    }
    bar(e, t, n, s) {
      let r = Ax[e], a = e === 10, o = this.danger > 0.48, c = this.step % 16, l = Math.floor(this.step / 16), h = l % 4, d = l >> 2, u = wx[h], f = r + u[0], [g, y] = this.parts;
      if (c === 0) {
        this.air(g, n, e < 2 ? 2600 : 420, e < 2 ? 5200 : 120, s * 17, e < 2 ? 0.039 : 0.085, s * 4, h % 2 ? 0.4 : -0.4);
        for (let m = 1; m <= 3; m++) {
          let p = Ii(r + u[m]);
          this.tone(g, n, "celli", p, s * 17, m === 3 ? 0.029 : 0.044, p * (m === 2 ? 1.004 : 0.997), s * (m + 0.65), m === 2 ? -0.42 : 0.36);
        }
        t && this.tone(y, n, "reed", Ii(f + 12), s * 6, 0.092, Ii(f + 12) * 0.99, 0.08, -0.3);
      }
      if (c === 0 || !a && (c === 6 || c === 10 || c === 12 || t && c === 15)) {
        let m = Ii(f + (c === 10 ? 12 : 0));
        this.tone(g, n, "sub", m * 1.02, s * (a ? 17 : c === 0 ? 6 : 3), 0.18, m, a ? 0.14 : 9e-3);
      }
      if (!a && (c % 4 === 2 || c === 5 || t && c % 2 === 1 || o && c === 11)) {
        let m = Ii(r + u[[1, 2, 1, 3][(c >> 2) % 4]]);
        this.tone(g, n, "celli", m, s * 1.84, 0.073 + 0.023 * this.danger, m, 0.014, c < 8 ? -0.34 : 0.34);
      }
      if (d !== 3 || a || t) {
        let m = d % 2 === 0 ? Tx[h] : Ex[h];
        for (let [p, E, P] of m) if (c === p) {
          let v = Ii(r + E + (a || d === 2 ? 12 : 0));
          this.tone(y, n, a ? "bell" : t ? "reed" : "triangle", v, s * (P + 1.15), a ? 0.094 : 0.125, v, 0.017, -0.13), a || this.tone(y, n + 0.012, "bell", v * 2.005, s * 2, 0.032);
        }
      }
      (c === 0 || !a && (c === 8 || c === 6 || t && c % 4 === 0 || o && c === 14)) && (this.tone(g, n, "sine", 157, 0.315, a ? 0.145 : 0.265, 43, 2e-3), this.air(g, n, 3100, 200, 0.048, 0.047)), a || ((c === 4 || c === 12) && (this.air(g, n, 3300, 870, 0.24, 0.124), this.tone(g, n, "triangle", 208, 0.17, 0.094, 128)), (c % 2 === 0 || o || t) && this.air(g, n, 8800, 5400, c % 4 === 2 ? 0.115 : 0.052,
      c % 2 ? 0.024 : 0.041, 2e-3, c % 4 ? 0.34 : -0.24), (e === 4 || e === 5) && (c === 3 || c === 7 || c === 10 || c === 15) && this.tone(y, n, "bell", c === 7 ? 807 : 1210, 0.099, 0.031, 754, 2e-3, c < 8 ? -0.56 : 0.56), h === 3 && c >= 13 && (t || o || d === 3) && this.tone(g, n, "sub", 162 - (c - 13) * 24, 0.224, 0.127, 68));
    }
    duckFor(e, t) {
      if (e + t < this.duckUntil) return;
      let n = this.duck.gain;
      n.cancelScheduledValues(e), n.setTargetAtTime(0.31, e, 0.012), this.duckUntil = e + t, n.setTargetAtTime(1, this.duckUntil, 0.14);
    }
    play(e,x=.5) {
      if (!this.canPlay || this.ctx.state === "closed") return;
      let t = this.ctx.currentTime + 3e-3, n = this.effects;
      if (t - (this.last.get(e) ?? -1) < (Rx[e] ?? 0.025)) return;
      this.last.set(e, t);
      const pan=Ct((x-.5)*1.52,-.72,.72)
      const s = (o, c, l, h, d = "triangle", u = 0) => this.tone(n, t + u, d, o, l, h, c, .004, pan), r = (o, c, l, h, d = 3e-3) => this.air(n, t, o, c, l, h, d,pan), a = (o, c = 0.082, l = 0.33, h = 0.16, d = "bell") => {
        o.forEach((u, f) => this.tone(n, t + c * f, d, Ii(u), l, h, Ii(u), 6e-3, f % 2 ? 0.18 : -0.18));
      };
      switch (e) {
        case "nav":
          s(608, 872, 0.079, 0.095, "sine");
          break;
        case "start":
          this.duckFor(t, 0.33), a([50, 57, 62, 64, 69], 0.067, 0.48), r(400, 5800, 0.38, 0.064, 0.112);
          break;
        case "shot":
          // Transitorio central y cola corta. Variación independiente del azar del juego.
          this.pulse=((this.pulse??0)+1)%5
          this.tone(n,t,"sine",205+4*this.pulse,.158,.235,53,.002)
          this.tone(n,t,"triangle",550+14*this.pulse,.067,.125,94,.002)
          this.air(n,t,5200+this.pulse*170,1380,.123,.34,.0015)
          this.air(n,t+.012,1400,266,.192,.217,.005,pan*.4)
          this.air(n,t+.067,4220,2100,.055,.12,.002,-.11)
          this.tone(n,t+.016,"sine",109,.164,.12,53,.002);
          break;
        case "hit":
          s(1120, 1830, 0.105, 0.12, "bell", 0.031), r(3100, 7e3, 0.091, 0.089);
          break;
        case "kill":
          r(4900, 140, 0.31, 0.21), s(327, 52, 0.245, 0.175, "sub"), a([76, 83], 0.048, 0.24, 0.11);
          break;
        case "miss":
          r(1520, 370, 0.143, 0.12), s(119, 78, 0.14, 0.115, "sine", 0.066);
          break;
        case "empty":
          s(331, 167, 0.115, 0.148, "reed");
          break;
        case "cover":
          r(4600, 244, 0.28, 0.238, 0.024), s(410, 121, 0.286, 0.145, "sub");
          break;
        case "uncover":
          r(1530,3720,.095,.077);s(154,244,.11,.066,"sine")
          break;
        case "molt":
          this.duckFor(t,.29);r(460,3900,.28,.134,.08);s(140,690,.32,.095,"reed")
          break;
        case "reload":
          this.air(n,t,5600,670,.078,.32,.001,-.12)
          this.air(n,t+.061,4200,910,.095,.245,.001,.12)
          this.tone(n,t+.058,"triangle",219,.096,.15,101,.002)
          a([67, 74, 79], 0.052, 0.231, 0.097), r(1020, 6500, 0.146, 0.101, 0.038);
          break;
        case "danger":
          this.duckFor(t, 0.28), s(678, 924, 0.159, 0.17, "reed"), s(785, 1030, 0.175, 0.17, "reed", 0.142);
          break;
        case "tick":
          s(1342, 954, 0.062, 0.127, "bell");
          break;
        case "damage":
          this.duckFor(t, 0.375), r(3720, 123, 0.48, 0.27), s(185, 40, 0.456, 0.28, "reed"), s(369, 81, 0.31, 0.19, "celli", 0.058);
          break;
        case "rescue":
          a([74, 81, 85, 86], 0.096, 0.615, 0.142);
          break;
        case "protected":
          this.duckFor(t, 0.33), a([63, 57, 51], 0.125, 0.332, 0.18, "reed");
          break;
        case "bonus":
          a([76, 81, 88, 90], 0.066, 0.39, 0.144);
          break;
        case "boss":
          this.duckFor(t, 0.82), r(302, 1020, 0.95, 0.13, 0.365), s(116, 58, 1.21, 0.215, "celli"), s(174, 87, 1.19, 0.2, "reed", 0.112);
          break;
        case "travel":
          r(162, 6150, 0.793, 0.197, 0.36), s(88, 392, 0.756, 0.117, "sine");
          break;
        case "win":
          this.duckFor(t, 1.48), a([50, 57, 64, 66, 69, 74, 81], 0.146, 1.19, 0.158), a([38, 45, 50], 0.462, 1.01, 0.175, "celli");
          break;
        case "lose":
          this.duckFor(t, 1.27), a([62, 57, 53, 49, 38], 0.189, 0.946, 0.179, "celli");
          break;
        case "clear":
          this.duckFor(t, 0.44), a([62, 69, 76, 78], 0.108, 0.532, 0.147);
          break;
      }
    }
  }, jo = class {
    rack;
    levels = [0.75, 0.56, 0.91];
    state = [-1, 0, false, false];
    disabled = false;
    unlock() {
      if (!(this.disabled || typeof window > "u")) try {
        if (!this.rack) {
          let e = window.AudioContext || window.webkitAudioContext;
          if (!e) return;
          this.rack = new Bc(new e({ latencyHint: "interactive" })), this.rack.mix(this.levels), this.rack.update(...this.state);
        }
        this.rack.ctx.state !== "running" && this.rack.ctx.resume().catch(() => {
        });
      } catch {
        this.disabled = true, this.rack = void 0;
      }
    }
    mix(e, t, n) {
      this.levels[0] === e && this.levels[1] === t && this.levels[2] === n || (this.levels = [Ko(e), Ko(t), Ko(n)], this.rack?.mix(this.levels));
    }
    update(e, t, n, s) {
      this.state[0] = e, this.state[1] = t, this.state[2] = n, this.state[3] = s, this.rack?.update(e, t, n, s);
    }
    play(e,x) {
      this.rack?.play(e,x);
    }
  };
  var Fn = { start: ["Jugar campaña", "Play campaign"], resume: ["Continuar", "Continue"], modes: ["Modos de juego", "Game modes"], settings: ["Opciones", "Options"], tutorial: ["Tutorial", "Tutorial"], editor: ["Editor de secuencias", "Sequence editor"], credits: ["Créditos", "Credits"], records: ["Récords", "Records"], exit: ["Salir", "Exit"], back: ["Volver", "Back"], home: ["Menú principal",
  "Main menu"], restart: ["Reintentar", "Retry"], again: ["Volver a jugar", "Play again"], pause: ["Pausa", "Paused"], ready: ["Listo", "Ready"], next: ["Siguiente misión", "Next mission"], new: ["Nueva campaña", "New campaign"], campaign: ["Campaña", "Campaign"], arcade: ["Arcade", "Arcade"], attack: ["Score attack", "Score attack"], duo: ["Cooperativo por turnos", "Turn-based co-op"], practice: ["Práctica", "Prac\
tice"], bench: ["Rendimiento", "Performance"], mission: ["Misión", "Mission"], sector: ["Sector", "Sector"], life: ["Integridad", "Integrity"], shots: ["Pulsos", "Pulses"], open: ["Expuesto", "Exposed"], cover: ["Cubrirse", "Cover"], safe: ["A cubierto", "In cover"], release: ["Salir de cobertura", "Leave cover"], empty: ["¡Recargá!", "Reload!"], loading: ["Recargando", "Reloading"], loaded: ["\
Carga completa", "Fully charged"], objective: ["Drones restantes", "Drones left"], help: ["No disparar", "Do not shoot"], rescue: ["Rescate", "Rescue"], danger: ["¡Cubrite!", "Take cover!"], bonus: ["Prisma", "Prism"], clear: ["Sector superado", "Sector clear"], boss: ["Guardián", "Guardian"], blocked: ["Bloqueado", "Blocked"], hit: ["Impacto", "Hit"], damage: ["Daño", "Damage"], prevent: [
  "Protegé la cruz", "Protect the cross"], player: ["Jugador", "Player"], turn: ["Cambio de turno", "Switch player"], score: ["Puntaje", "Score"], accuracy: ["Precisión", "Accuracy"], kills: ["Drones", "Drones"], saved: ["Rescates", "Rescues"], maxcombo: ["Mejor combo", "Best combo"], loss: ["Señal perdida", "Signal lost"], timeout: ["Se acabó el tiempo", "Time expired"], passed: ["Misión cump\
lida", "Mission clear"], final: ["Nácar a salvo", "Nacre is safe"], victory: ["Victoria", "Victory"], gameover: ["Fin de la partida", "Game over"], alt: ["Vía rápida", "Express route"], no: ["No", "Off"], yes: ["Sí", "On"], access: ["Accesibilidad", "Accessibility"], controls: ["Controles", "Controls"], audio: ["Sonido y video", "Audio & video"], lang: ["Idioma", "Language"], clock: ["Reloj", "\
Timer"], hifi: ["Gráficos", "Graphics"], difficulty: ["Dificultad", "Difficulty"], contrast: ["Alto contraste", "High contrast"], motion: ["Movimiento de cámara", "Camera motion"], flash: ["Destellos leves", "Subtle flashes"], subtitle: ["Avisos de sonido", "Audio captions"], text: ["Texto grande", "Large text"], size: ["Tamaño del blanco", "Target size"], assist: ["Margen de puntería", "Aim t\
olerance"], fire: ["Disparar", "Fire"], auto: ["Disparo continuo", "Hold to fire"], toggle: ["Alternar cobertura", "Toggle cover"], sens: ["Sensibilidad", "Sensitivity"], dead: ["Zona muerta", "Dead zone"], rumble: ["Vibración", "Vibration"], cal: ["Calibrar puntero", "Calibrate pointer"], master: ["Volumen general", "Master volume"], music: ["Música", "Music"], sfx: ["Efectos", "Effects"], mouse: [
  "Botón de disparo", "Fire button"], pad: ["Mando", "Gamepad"], reset: ["Restablecer", "Reset"], sound: ["Sonido", "Sound"], full: ["Pantalla completa", "Full screen"], retry: ["Reiniciar sector", "Restart sector"], skip: ["Saltar", "Skip"], route: ["Ruta", "Route"], wait: ["En tránsito", "In transit"], settingsSaved: ["Guardado local", "Local save"], disconnected: ["Mando desconectado", "Contr\
oller disconnected"], nosave: ["Almacenamiento no disponible. Progreso temporal.", "Storage unavailable. Session progress only."], time: ["Tiempo", "Time"], continue: ["Reanudar", "Resume"], activate: ["Activar", "Activate"], training: ["Campo de práctica", "Practice range"], test: ["Probar secuencia", "Play sequence"], menu: ["Volver al menú", "Return to menu"], resumeCP: ["Continuar campaña",
  "Resume campaign"], intro: ["Pulso de medianoche", "Midnight pulse"], complete: ["Entrenamiento completo", "Training complete"], low: ["Bajo", "Low"], med: ["Medio", "Medium"], high: ["Alto", "High"], normal: ["Normal", "Normal"], easy: ["Asistida", "Assisted"], hard: ["Experta", "Expert"], manual: ["Controles y reglas", "Controls & rules"], focus: ["Juego en pausa al perder el foco", "Paused on\
 focus loss"] }, yn = (i) => String(i).padStart(2, "0"), Zi = (i) => String(i).padStart(7, "0"), Li = (i, e) => i === "Space" ? e ? "SPACE" : "ESPACIO" : i.replace(/Key|Digit/, "").replace("Left", " L").replace("Right", " R").toUpperCase();
  var bn = "#05101e", It = "#f5faff", on = "#54edff", Mn = "#ff4846", Di = "#ffcd50", od = Math.PI * 2, Qo = class {
    g;
    fx = [];
    time = 0;
    shield = 0;
    caption = "";
    until = 0;
    constructor(e) {
      this.g = e.getContext("2d");
    }
    reset() {
      this.time = this.shield = this.until = 0, this.fx.length = 0;
    }
    signal(e, t) {
      let n = { danger: "danger", damage: "damage", protected: "prevent", bonus: "bonus", reload: "loaded", blocked: "blocked", empty: "empty", rescue: "rescue" };
      n[e.name] && (this.caption = Fn[n[e.name]][t], this.until = this.time + 0.82), ["damage", "kill", "hit", "bonus", "miss", "protected", "shot", "rescue", "blocked"].includes(e.name) && this.fx.push({ ...e, t: 0 });
    }
    draw(e, t, n, s = "", r = false, a = false) {
      let o = this.g, c = e.e, l = c.stats, h = e.p, d = h.lang, u = (D) => Fn[D][d], f = h.quality === 0 ? 1024 : h.quality === 2 ? 1920 : 1600;
      o.canvas.width !== f && (o.canvas.width = f, o.canvas.height = f * 9 / 16, o.setTransform(f / 1600, 0, 0, f / 1600, 0, 0)), this.time += n;
      let g = this.time, y = c.phase === "cover", m = h.motion, p = (D, F, H, ie = 24, Z = It, ae = "left", le = "800") => {
        o.fillStyle = Z, o.textAlign = ae, o.font = le === "m" ? "500 " + ie + "px Mono" : le + " " + Math.round(ie * (h.large && ie < 36 ? 1.19 : 1)) + "px Barlow", o.fillText(D, F, H);
      };
      function E(D, F, H, ie, Z) {
        o.fillStyle = Z, o.fillRect(D, F, H, ie);
      }
      function P(D, F, H = 0) {
        o.beginPath(), o.moveTo(D[0], D[1]);
        for (let ie = 2; ie < D.length; ie += 2) o.lineTo(D[ie], D[ie + 1]);
        H ? (o.lineWidth = H, o.strokeStyle = F, o.stroke()) : (o.closePath(), o.fillStyle = F, o.fill());
      }
      function v(D, F, H, ie, Z, ae = 1, le = -Math.PI / 2) {
        o.strokeStyle = ie, o.lineWidth = Z, o.beginPath(), o.arc(D, F, H, le, le + ae * od), o.stroke();
      }
      function S(D, F, H, ie = It, Z = 21) {
        o.font = "800 " + Math.round(Z * (h.large ? 1.19 : 1)) + "px Barlow";
        let ae = o.measureText(D).width + 28;
        F = Ct(F, ae / 2 + 4, 1596 - ae / 2), E(F - ae / 2, H - 18, ae, 36, bn + "e8"), p(D, F, H, Z, ie, "center");
      }
      o.clearRect(0, 0, 1600, 900), o.textBaseline = "middle";
      for (let D of [1, -1]) {
        let F = D > 0 ? 0 : 900, H = o.createLinearGradient(0, F, 0, F + D * 190);
        H.addColorStop(0, h.contrast ? "#000" : "#030916f7"), H.addColorStop(0.57, "#03091680"), H.addColorStop(1, "#03091600"), o.fillStyle = H, o.fillRect(0, F, 1600, 190 * D);
      }
      if (m && h.quality > 0 && [0, 1, 4, 8].includes(e.m)) {
        o.beginPath();
        for (let D = 0; D < (h.quality === 2 ? 180 : 89); D++) {
          let F = (D * 257 + g * (650 + D % 8 * 78)) % 950 - 30, H = D * 673 % 1750 - F * 0.17;
          o.moveTo(H, F), o.lineTo(H - 3, F + 14 + D % 13);
        }
        o.lineWidth = 1.45, o.strokeStyle = "#b3dff838", o.stroke();
      }
      if (!c.moving) for (let D of c.actors) {
        if (D.age < 0 || D.life <= 0 || D.k === 20 && c.phase === "won") continue;
        let F = D.pos.x * 1600, H = D.pos.y * 900, ie = D.r * 1600 * c.rules.size, Z = ie * 0.816, ae = D.k === 20 ? on : D.k === 21 ? Di : Mn;
        if (h.contrast && (o.beginPath(), o.ellipse(F, H, ie, Z, 0, 0, od), o.lineWidth = 6, o.strokeStyle = bn, o.stroke(), o.lineWidth = 3, o.strokeStyle = It, o.stroke()), D.k === 20) S("+  " + u("help").toUpperCase(), F, H - Z - 21, ae, 22);
        else if (D.k === 21) S("+3 s", F, H + Z + 10, ae, 21);
        else {
          let le = H - Z - 12;
          if (D.hp > 1) {
            let me = Kn(D.k) ? ie * 1.35 : D.hp * 21;
            E(F - me / 2 - 3, le - 6, me + 6, 13, bn), E(F - me / 2, le - 3, me * D.life / D.hp, 7, Kn(D.k) ? Di : Mn);
            for (let _e = 1; _e < D.hp; _e++) E(F - me / 2 + _e * me / D.hp - 1, le - 3, 2, 7, bn);
            Kn(D.k) && S(ts[D.k][d].toUpperCase()+(D.k===13&&c.rules.link&&D.life<=D.hp/2?(d?" · PHASE 2":" · FASE 2"):""), F, le - 24, Di);
          } else E(F-23,le-14,46,23,"#031527ef"), P([F - 17, le - 7, F, le + 5, F + 17, le - 7], bn, 9), P([F - 16, le - 8, F, le + 3, F + 16, le - 8], h.contrast ? It : Mn, 5);
          if (D.warn) {
            let me = D.warn > 0.63 ? Mn : Di;
            v(F, H, ie * 0.68, bn, 8), v(F, H, ie * 0.68, me, 6, D.warn);
            let _e = H + Z + 4;
            S("!   " + D.attack.toFixed(1) + " s", F, _e, me, 22);
          }
        }
      }
      if(!y&&this.shield>0)this.shield=0
      if (this.shield = m ? this.shield + ((y ? 1 : 0) - this.shield) * Math.min(1, n * 14) : y ? 1 : 0, this.shield > 0.01) {
        let D = 900 - 217 * this.shield;
        o.save(), o.globalAlpha = this.shield, E(0, 0, 1600, 900, "#07487950"), P([0, D, 410, D, 480, D + 45, 1120, D + 45, 1190, D, 1600, D, 1600, 900, 0, 900], "#0d1e30f0"), P([0, D, 410, D, 480, D + 45, 1120, D + 45, 1190, D, 1600, D], on, 5);
        for (let F of [10, 1220]) for (let H = 0; H < 12; H++) P([F + H * 31, D + 15, F + H * 31 + 19, D + 15, F + H * 31 + 9, D + 30, F + H * 31 - 10, D + 30], "#31485d");
        p(u(c.loaded ? "loaded" : "loading").toUpperCase(), 800, 751, 27, on, "center"), E(636, 771, 328, 8, "#3e5264"), E(636, 771, 328 * (c.loaded ? 1 : Ct(c.covered / c.scene.reload)), 8, on), o.restore();
      }
      for (let D of this.fx) {
        D.t += n;
        let F = Ct(D.t / 0.56), H = D.p.x * 1600, ie = D.p.y * 900;
        if (o.save(), o.globalAlpha = 1 - F, D.name === "damage") {
          let Z = o.createRadialGradient(800, 450, 310, 800, 450, 820);
          Z.addColorStop(0, "#ff1e1e00"), Z.addColorStop(1, h.flash ? "#f92626ad" : "#d4222255"), o.fillStyle = Z, o.fillRect(0, 0, 1600, 900), S("−1", 800, 206, Mn, 32);
        }
        if (D.name === "shot" && F < 0.3 && (m && (o.globalAlpha *= 0.55 * (1 - F / 0.3), P([1230, 745, H, ie], on, 2.4)), v(H, ie, 14 + F * 106, It, 3)), ["kill", "bonus", "hit"].includes(D.name) && m && h.quality > 0) for (let Z = 0; Z < 16; Z++) {
          let ae = Z * 2.4, le = (1 - (1 - F) ** 3) * (44 + 91 * (Z % 6) / 5), me = Math.cos(ae) * le, _e = Math.sin(ae) * le;
          P([H + me * 0.76, ie + _e * 0.76 + F * F * 78, H + me, ie + _e + F * F * 78], Z % 2 ? Di : It, 2 + Z % 4);
        }
        D.n && (o.globalAlpha=1-Ct((F-.64)/.36),o.shadowBlur = 8, o.shadowColor = bn, p((D.n > 0 ? "+" : "") + D.n, Ct(H + 39, 65, 1530), ie - 32 - 52 * F, 34, D.n > 0 ? Di : "#ff8b89", "center", "italic 800")), o.restore();
      }
      if (this.fx = this.fx.filter((D) => D.t < 0.56), c.moving) {
        let D = (e.stage === 3 ? u("alt") : u("mission") + "  " + yn(e.m + 1)) + "    /    " + u("sector") + "  " + yn(e.i + 1), F = Qi(c.rail / 0.28);
        o.save(), o.globalAlpha = F, P([0, 333, 1060, 333, 965, 544, 0, 544], "#061528dc"), E(68, 369, 8, 139, Mn), p(D.toUpperCase(), 105, 381, 23, on, "left", "m"), p(c.scene.title[d].toUpperCase(), 105, 450, 70, It, "left", "italic 800"), p((e.mode==="campaign"&&e.i?e.i===1?["RIEL   /   Yo abro paso. Cubrí a los de la cruz.","RIEL   /   I’ll clear a path. Protect the rescue units."][d]:["MARA   /   Voy al núcleo. Riel, sacalos de acá.","MARA   /   I’m on the core. Riel, get them out."][d]:e.i ? Mt[e.m].title[d] : Mt[e.m].brief[d]).slice(0, 100), 105, 507, 22, It, "left", "600"), o.restore();
      }
      let w = e.mode === "duo" ? "P" + e.player + " / " : e.mode === "campaign" ? "" : u(e.mode).toUpperCase() + "  /  ";
      p(w + (e.mode === "editor" ? u("test") : yn(e.m + 1) + "   " + Mt[e.m].title[d]).toUpperCase(), 48, 48, 31, It, "left", "italic 800"), p(u("objective") + "   " + c.left, 48, 86, 24, h.contrast ? It : "#c6deeb", "left", "600");
      let I = c.rules.training ? "∞" : yn(Math.floor(c.clock));
      P([673, 0, 927, 0, 897, 99, 703, 99], bn + "eb"), E(703, 96, 194, 4, c.clock < 6 ? Mn : on), p(I, 810, 48, 78, c.clock < 6 ? Mn : It, c.rules.training ? "center" : "right", "italic 800"), c.rules.training || p("." + yn(Math.floor(c.clock % 1 * 100)), 815, 61, 39, c.clock < 6 ? Mn : on, "left", "italic 800"), p(Zi(l.score), 1454, 48, 47, It, "right", "italic 800"), l.combo > 1 && p("COMBO  ×" +
      l.combo, 1454, 91, 26, Di, "right", "italic 800"), e.mode === "duo" && p("P" + e.player, 1531, 129, 26, on, "center"), o.save(), o.translate(46, 834), o.transform(1, 0, -0.19, 1, 0, 0);
      let _ = Math.max(l.life, [8, 5, 3][c.rules.level]);
      for (let D = 0; D < _; D++) E(D * 39, 0, 33, 25, D < l.life ? l.life === 1 ? Mn : on : "#405363");
      o.restore(), p(u("life").toUpperCase(), 46, 808, 23, It);
      let C = a ? d ? "FIST" : "PUÑO" : r ? "" : Li(h.cover, d), N = y ? h.toggle && !a ? u("release") : u("safe") : u("cover");
      P([574, 800, 1027, 800, 1012, 872, 559, 872], y ? "#11465b" : bn + "e5"), P([570, 800, 1028, 800, 1012, 872, 555, 872, 570, 800], y ? on : "#8296ae", 2), p((C ? C + "   /   " : "") + N.toUpperCase(), 792, c.playing&&!y?849:836, 27, y ? on : It, "center", "800");
      if(c.playing&&!y){
        const urgent=c.ammo<=2
        p(u("open").toUpperCase(),792,817,17,urgent?Di:It,"center")
      }
      let G = 1553;
      P([1251, 780, 1600, 780, 1600, 900, 1220, 900], bn + "ca"), o.save(), o.translate(G, 831), o.transform(1, 0, -0.2, 1, 0, 0);
      for (let D = 0; D < 8; D++) E(-D * 22 - 17, -12, 17, 41, D < c.ammo ? It : "#46576a");
      o.restore(), p(yn(c.ammo), 1351, 831, 62, c.ammo ? It : Mn, "right", "italic 800"), p(u("shots").toUpperCase(), 1552, 795, 21, It, "right");
      let W = c.playing && c.actors.some((D) => D.life && D.warn > 0.62);
      !y && (!c.ammo || W) ? S(u(c.ammo ? "danger" : "empty").toUpperCase(), 800, 743, Di, 28) : !y && h.sub && this.until > g && S(this.caption.toUpperCase(), 800, 741, It, 23), s && S(s, 800, 142, It, 26);
      let Y = t.x * 1600, U = t.y * 900;
      for (let [D, F] of [[6, bn], [2.6, y ? on : It]]) {
        v(Y, U, 19, F, D);
        for (let H = 0; H < 4; H++) {
          let ie = H * Math.PI / 2;
          P([Y + Math.cos(ie) * 11, U + Math.sin(ie) * 11, Y + Math.cos(ie) * 29, U + Math.sin(ie) * 29], F, D);
        }
      }
      v(Y, U, 2.6, bn, 5), v(Y, U, 2, y ? on : Mn, 4);
    }
  };
  var Px = `
.ed, .ed * {box-sizing:border-box}
.ed {pointer-events:auto;position:absolute;inset:0;width:1600px;height:900px;background:radial-gradient(ellipse at left top,#142838,transparent 65%),#07101c;color:#edf7ff;font:600 24px/1 Barlow,sans-serif;text-transform:none;letter-spacing:0;text-align:left;padding:24px 36px;color-scheme:dark;user-select:none;--c:var(--cyan,#56edff);--r:var(--red,#ff4140)}
.ed .ed-flex {display:flex;align-items:center;gap:12px}
.ed .ed-main {display:grid;grid-template-columns:960px 544px;gap:24px;margin-top:18px}
.ed label {color:#b4cbd9;display:block;min-width:0;font:600 22px/1.1 Barlow,sans-serif}
.ed label>* {margin-top:6px}
.ed :is(input,button,select) {position:static;display:block;margin-bottom:0;width:100%;height:45px;min-height:0;min-width:0;padding:0 10px;border:1px solid #456073;border-radius:2px;outline:0;background:#081422;color:#f6fcff;letter-spacing:0;text-align:left;text-transform:none;font:600 24px/1 Barlow,sans-serif;box-shadow:none;clip-path:none;transform:none;animation:none;transition:none;opacity:1;c\
ursor:pointer;touch-action:manipulation}
.ed input {user-select:auto;cursor:text;font:500 20px/1 Mono,monospace}
.ed input[type=range] {accent-color:var(--c);cursor:pointer;height:30px;padding:0}
.ed button {width:auto;text-align:center;padding:0 20px;font-weight:600;white-space:nowrap;background:#162c3e}
.ed button:before,.ed button:after {content:none}
.ed button.ed-cta {background:var(--r);color:white;border:0;font:800 27px Barlow,sans-serif;text-transform:uppercase;padding:0 34px}
.ed :is(button,select,input):enabled:hover {border-color:var(--c);filter:brightness(1.17)}
.ed :is(button,select,input):focus-visible {outline:3px solid #f5f8f9;outline-offset:2px}
.ed :disabled {opacity:.45;cursor:default}
.ed .ed-h1 {font:800 italic 46px/.98 Barlow,sans-serif;letter-spacing:-1px;text-transform:uppercase;margin-right:auto}
.ed .ed-heading {font:800 25px/1.2 Barlow,sans-serif;text-transform:uppercase;letter-spacing:1.4px;color:var(--c);margin-right:auto}
.ed .ed-panel {background:#102332;border:1px solid #274555;padding:18px 22px}
.ed .ed-cols {display:grid;gap:12px;margin-top:13px;grid-template-columns:repeat(2,minmax(0,1fr))}
.ed .ed-three {grid-template-columns:repeat(3,minmax(0,1fr))}
.ed .ed-board {position:relative;width:960px;height:540px;touch-action:none;margin:14px 0;background:radial-gradient(ellipse at 50% 50%,#18415c5c,transparent 64%),#04111f;overflow:hidden;box-shadow:inset 0 0 0 1px #416070}
.ed .ed-plan {position:absolute;inset:0;pointer-events:none}
.ed .ed-marker {position:absolute;display:grid;gap:0;place-content:center;border:2px solid var(--ink);background:color-mix(in srgb,var(--ink) 16%,#081522);color:white;transform:translate(-50%,-50%);padding:0;font:500 21px Mono,monospace;touch-action:none;cursor:grab}
.ed .ed-marker[data-role="0"] {border-radius:50%}
.ed .ed-marker[data-role="1"] {border-width:5px;border-style:double;border-radius:24%}
.ed .ed-marker[data-role="2"] {border-radius:12px}
.ed .ed-marker[data-role="3"] {border-style:dashed;border-radius:50%}
.ed .ed-marker[aria-pressed="true"] {outline:3px solid white;outline-offset:4px;z-index:2}
.ed .ed-marker span {pointer-events:none;display:block;font:800 26px/.96 Barlow,sans-serif;color:var(--ink)}
.ed .ed-marker em {color:#edf7ff;position:absolute;left:50%;top:calc(100% + 9px);transform:translateX(-50%);font:600 20px/1.2 Barlow,sans-serif;pointer-events:none;background:#05101c;padding:0 5px}
.ed .ed-note {font:500 17px/1.4 Mono,monospace;letter-spacing:.25px;color:#bad6e7}
.ed .ed-badge {color:var(--c);font:500 18px/1.3 Mono,monospace}
.ed .ed-issue {display:flex;align-items:center;border-left:5px solid currentColor;background:#0c1f2e;height:60px;margin-top:14px;padding:0 15px;font:600 23px/1.1 Barlow,sans-serif;color:var(--c)}
.ed .ed-issue[data-error="true"] {color:#ffb190}
.ed [hidden] {display:none!important}
`, ld = "vz.editor.1";
  function cd(i, e) {
    if (!(i.length > 65536)) try {
      let t = JSON.parse(i);
      if (!t || typeof t != "object") return;
      if (!jn(t).length) return { version: 1, mission: e, scene: t };
      if (t.version === 1 && Number.isInteger(t.mission) && Mt[t.mission] && Object.keys(t).length === 3 && !jn(t.scene).length) return t;
    } catch {
    }
  }
  function hd(i, e, t, n) {
    let s = (ee, ne) => e ? ne : ee, r = (ee) => structuredClone(ee), a = 0, o = r(Mt[0].scenes[0]), c = 0, l = false, h = true;
    try {
      let ee = cd(localStorage.getItem(ld) || "", 0);
      ee && (a = ee.mission, o = ee.scene, l = true);
    } catch {
      h = false;
    }
    let d = document.createElement("div");
    d.className = "ed", i.replaceChildren(d);
    let u = (ee, ne, O = "number") => `<label>${ne}<input type="${O}" id="ed-${ee}" ${O === "text" ? 'maxlength="64"' : 'inputmode="decimal"'}></label>`, f = (ee) => ee.map((ne, O) => `<option value="${O}">${ne}</option>`).join(""), g = [s("Hostil", "Hostile"), s("Jefe", "Boss"), s("Rescate", "Rescue"), s("Bonus", "Bonus")], y = ["▼", "◆", "✚", "◇"], m = ["#ff7665", "#ffad85", "#58f3e7", "\
#fdd778"], p = (ee) => ee < 12 ? 0 : ee < 20 ? 1 : ee - 18, E = (ee) => String(ee).padStart(2, "0"), P = (ee, ne, O) => `<label>${ne}<select id="ed-${ee}">${f(O)}</select></label>`;
    d.innerHTML = `<style>${Px}</style>
    <div class="ed-flex" style="height:56px;gap:18px">
      <button id="ed-exit">‹ &nbsp;${s("Volver", "Back")}</button>
      <div class="ed-h1">${s("Editor de secuencias", "Sequence editor")}</div>
      <input type="file" accept=".json,application/json" id="ed-file" hidden>
      <button id="ed-import">${s("Importar", "Import")} JSON</button>
      <button id="ed-export">${s("Exportar", "Export")} JSON</button>
      <button id="ed-play" class="ed-cta"><svg width="17" height="18" viewBox="0 0 17 18" aria-hidden="true"><path d="M1 1L16 9L1 17Z" fill="currentColor"/></svg> &nbsp;${s("Probar", "Playtest")}</button>
    </div>
    <div class="ed-main">
      <div>
        <div class="ed-flex" style="align-items:flex-end;display:grid;grid-template-columns:350px 1fr auto">
          ${P("mission", s("Escenario 3D", "3D environment"), Mt.map((ee, ne) => E(ne + 1) + " · " + ee.title[e]))}
          ${P("template", s("Plantilla de encuentro", "Encounter template"), [])}
          <button id="ed-load">${s("Cargar plantilla", "Load template")}</button>
        </div>
        <div id="ed-board" class="ed-board">
          <svg class="ed-plan" width="960" height="540" viewBox="0 0 960 540" aria-hidden="true">
            <defs><pattern id="ed-grid" width="48" height="27" patternUnits="userSpaceOnUse">
            <path d="M48 0 H0 V27" fill="none" stroke="#416078" stroke-opacity=".5"/></pattern></defs>
            <rect width="960" height="540" fill="url(#ed-grid)"/>
            <path d="M0 270 H960 M480 0 V540" stroke="#82c6eb" opacity=".5" stroke-dasharray="7 5"/>
            <path d="M0 0H960V540H0Z M29 97H931V427H29Z" fill="#132b3c" fill-rule="evenodd" opacity=".54"/>
            <rect x="29" y="97" width="902" height="330" fill="none" stroke="#79c3d8" stroke-opacity=".7" stroke-dasharray="6 4"/>
            <path d="M29 122V97H54 M906 97H931V122 M29 402V427H54 M906 427H931V402" stroke="#caf8ff" stroke-width="3" fill="none"/>
            <g id="ed-sweep" fill="none" stroke-dasharray="3 4" stroke-width="2"></g>
          </svg>
          <div class="ed-flex" style="position:absolute;left:29px;right:29px;top:23px;gap:24px">
            ${g.map((ee, ne) => `<div style="color:${m[ne]}">${y[ne]} ${ee}</div>`).join("")}
            <div class="ed-note" style="margin-left:auto" id="ed-count"></div>
          </div>
          <div id="ed-pins"></div>
          <div class="ed-flex" style="position:absolute;left:29px;right:29px;bottom:22px;justify-content:space-between">
            <span class="ed-note">${s("Arrastrá para mover · Contorno máximo", "Drag to place · Maximum envelope")}</span>
            <span class="ed-badge" id="ed-readout"></span>
          </div>
        </div>
        <div class="ed-flex" style="height:42px">
          <div class="ed-heading" style="min-width:155px">${s("Apariciones", "Spawn times")}</div>
          <input id="ed-preview" type="range" aria-label="${s("Vista previa en segundos", "Preview in seconds")}" min="0" max="3.5" value="3.5" step=".01">
          <div class="ed-badge" style="min-width:84px;text-align:right" id="ed-time"></div>
        </div>
        <div class="ed-issue" role="status" id="ed-status"></div>
      </div>
      <div>
        <div class="ed-panel">
          <div class="ed-heading">01 &nbsp; / &nbsp; ${s("Escena y cobertura", "Scene and cover")}</div>
          <div class="ed-cols">${u("es", s("Nombre ES", "Name ES"), "text")}${u("en", s("Nombre EN", "Name EN"), "text")}</div>
          <div class="ed-cols">${u("seconds", s("Reloj (s)", "Clock (s)"))}${u("reload", s("Recarga al cubrirte (s)", "Cover reload (s)"))}</div>
          <div class="ed-cols">${u("rail", s("Entrada de cámara (s)", "Camera entry (s)"))}${u("shift", s("Desplazamiento lateral", "Lateral offset"))}</div>
        </div>
        <div class="ed-panel" style="margin-top:14px">
          <div class="ed-flex">
            <div class="ed-heading" id="ed-unit"></div>
            <button id="ed-add">+ ${s("Añadir", "Add")}</button>
            <button id="ed-remove">− ${s("Quitar", "Remove")}</button>
          </div>
          <div class="ed-cols" style="grid-template-columns:2fr 1fr">
            ${P("k", s("Clase", "Class"), ts.map((ee, ne) => g[p(ne)] + " · " + ee[e]))}
            ${u("hp", s("Resistencia", "Health"))}
          </div>
          <div class="ed-cols ed-three">${u("x", "X")}${u("y", "Y")}${u("r", s("Radio", "Radius"))}</div>
          <div class="ed-cols">${u("delay", s("Aparición (s)", "Spawn (s)"))}${u("period", s("Cada ataque (s)", "Attack interval (s)"))}</div>
          <div class="ed-cols">${P("axis", s("Trayectoria", "Path"), [s("Fija", "Fixed"), "Horizontal", "Vertical"])}${u("amp", s("Amplitud", "Amplitude"))}</div>
        </div>
      </div>
    </div>`;
    let v = (ee) => d.querySelector("#ed-" + ee), S = (ee) => v(ee), w = (ee) => v(ee), I = (ee) => v(ee), _ = () => o.targets[c], C = () => JSON.stringify({ version: 1, mission: a, scene: o }, null, 2), N = (ee) => {
      let ne = ee.replace(/#(\d+)/g, (X, de) => "#" + E(+de + 1));
      return ne.startsWith("OVERLAP") ? s("Separá los objetivos ", "Move targets apart ") + ne.slice(8) : ne.endsWith("VIEWPORT") ? ne.split(" ")[0] + s(" fuera de zona. Acercalo al centro.", " out of bounds. Move it toward the center.") : { TITLE_ES_EN: s("Revisá los nombres. Usá letras y números.", "Check both names. Use letters and numbers."), BOSS_LIMIT: s("Solo se permite un jefe.", "Only\
 one boss allowed."), HOSTILE_REQUIRED: s("Añadí al menos un hostil.", "Add at least one hostile."), RESPONSE_BUDGET: s("Aumentá el reloj o bajá la resistencia.", "Increase the clock or lower health.") }[ee] || s("Revisá el valor de ", "Check the value of ") + ne;
    };
    function G(ee, ne = false) {
      v("status").dataset.error = String(ne), v("status").textContent = ee;
    }
    function W() {
      try {
        localStorage.setItem(ld, C()), h = true;
      } catch {
        h = false;
      }
    }
    let Y = v("pins");
    function U() {
      Y.replaceChildren(...o.targets.map((ee, ne) => {
        let O = document.createElement("button");
        return O.type = "button", O.className = "ed-marker", O.dataset.index = String(ne), O;
      }));
    }
    function D() {
      let ee = +S("preview").value;
      v("time").textContent = ee.toFixed(2) + " s", o.targets.forEach((ne, O) => {
        let X = Y.children[O];
        X.style.opacity = ne.delay > ee ? ".28" : "1";
      });
    }
    function F(ee = true) {
      let ne = jn(o)[0];
      I("export").disabled = I("play").disabled = !!ne, I("add").disabled = o.targets.length >= 8, I("remove").disabled = o.targets.length === 1, !ne && ee && W(), G(ne ? N(ne) : h ? s("✓ Secuencia válida · Borrador guardado", "✓ Valid sequence · Draft saved") : s("Sin guardado local. Exportá el JSON antes de salir.", "Storage unavailable. Export JSON before leaving."), !!ne || !h), v("cou\
nt").textContent = o.targets.length + " / 8", v("unit").textContent = "02  /  " + s("Objetivo", "Target") + " " + E(c + 1);
      let O = _();
      v("readout").textContent = "X " + O.x.toFixed(3) + "    Y " + O.y.toFixed(3), v("sweep").innerHTML = o.targets.map((X, de) => {
        let we = X.r * 960 * 1.2, ge = X.r * 1.45 * 540 * 1.2, ke = we + (X.axis === 1 ? X.amp * 960 : 0), ut = ge + (X.axis === 2 ? X.amp * 540 : 0), Ne = Y.children[de], ze = p(X.k);
        return Ne.dataset.role = String(ze), Ne.style.setProperty("--ink", m[ze]), Ne.style.left = X.x * 100 + "%", Ne.style.top = X.y * 100 + "%", Ne.style.width = X.r * 1920 + "px", Ne.style.height = X.r * 1.45 * 1080 + "px", Ne.setAttribute("aria-label", E(de + 1) + " · " + ts[X.k][e]), Ne.setAttribute("aria-pressed", String(c === de)), Ne.innerHTML = `<span>${y[ze]}</span>${E(de + 1)}<em>${ts[X.
        k][e]} · ${X.delay}s</em>`, `<rect stroke="${m[ze]}" opacity="${de === c ? 1 : 0.45}" x="${X.x * 960 - ke}" y="${X.y * 540 - ut}" width="${2 * ke}" height="${2 * ut}" rx="${we}" ry="${ge}"/>`;
      }).join(""), D();
    }
    function H(ee, ne, O, X, de) {
      let we = S(ee);
      we.disabled = O === X, we.min = String(O), we.max = String(X), we.step = String(de), we.value = String(ne), we.title = O + " … " + X;
    }
    function ie(ee, ne = false) {
      c = ee;
      let O = _(), X = O.k >= 12 && O.k < 20, de = O.k >= 20;
      w("k").selectedIndex = O.k, w("axis").selectedIndex = O.axis, H("hp", O.hp, X ? 9 : 1, de ? 1 : X ? 19 : 3, 1), H("x", O.x, 0.03, 0.97, 1e-3), H("y", O.y, 0.18, 0.645, 1e-3), H("r", O.r, de ? O.r : X ? 0.098 : 0.048, de ? O.r : X ? 0.12 : 0.074, 1e-3), H("period", O.period, de ? 0 : 2.8, de ? 0 : 7.5, 0.01), H("delay", O.delay, 0, 3.5, 0.01), H("amp", O.amp, O.axis ? 0.01 : 0, O.axis ? 0.05 :
      0, 1e-3), F(ne);
    }
    function Z() {
      w("mission").selectedIndex = a, w("template").innerHTML = f(Mt[a].scenes.map((ee, ne) => E(ne + 1) + " · " + ee.title[e]));
    }
    function ae() {
      S("es").value = o.title[0], S("en").value = o.title[1], H("seconds", o.seconds, 15, 40, 0.1), H("reload", o.reload, 0.55, 0.95, 0.01), H("rail", o.rail, 0.8, 2, 0.01), H("shift", o.shift, -1.5, 1.5, 0.01), S("preview").value = "3.5", U(), ie(0, true);
    }
    Z(), ae(), l && h && G(s("✓ Último borrador recuperado", "✓ Last draft restored")), I("exit").onclick = n, I("play").onclick = () => {
      jn(o).length || (W(), t(r(o), a));
    }, w("mission").onchange = () => {
      a = w("mission").selectedIndex, Z(), F();
    }, I("load").onclick = () => {
      o = r(Mt[a].scenes[w("template").selectedIndex]), ae();
    }, S("preview").oninput = D, I("export").onclick = () => {
      if (jn(o).length) return;
      let ee = document.createElement("a");
      ee.href = URL.createObjectURL(new Blob([C()], { type: "application/json" })), ee.download = "vector-zero-" + E(a + 1) + ".json", ee.click(), setTimeout(() => URL.revokeObjectURL(ee.href), 2e3);
    }, I("import").onclick = () => S("file").click(), S("file").onchange = async () => {
      let ee = S("file").files?.[0];
      if (S("file").value = "", !ee) return;
      let ne;
      try {
        ee.size <= 65536 && (ne = cd(await ee.text(), a));
      } catch {
      }
      if (d.isConnected) {
        if (!ne) {
          G(s("Archivo inválido. Se conserva tu escena. Máximo 64 KB.", "Invalid file. Scene unchanged. Maximum 64 KB."), true);
          return;
        }
        a = ne.mission, o = ne.scene, Z(), ae();
      }
    };
    let le = Mt.flatMap((ee) => ee.scenes.flatMap((ne) => ne.targets));
    w("k").onchange = () => {
      let ee = _(), ne = w("k").selectedIndex, O = le.find((X) => X.k === ne);
      Object.assign(ee, { k: ne, hp: O.hp, r: O.r, period: O.period }), ie(c, true);
    }, w("axis").onchange = () => {
      let ee = _();
      ee.axis = w("axis").selectedIndex, ee.amp = ee.axis ? ee.amp || 0.025 : 0, ie(c, true);
    }, I("remove").onclick = () => {
      o.targets.length <= 1 || (o.targets.splice(c, 1), U(), ie(Math.min(c, o.targets.length - 1), true));
    }, I("add").onclick = () => {
      if (o.targets.length >= 8) return;
      let ee = { k: 0, x: 0.5, y: 0.5, hp: 1, delay: 0, period: 5, axis: 0, amp: 0, r: 0.05 };
      o.targets.push(ee);
      e: for (let ne = 30; ne <= 64; ne += 2) for (let O = 10; O <= 90; O += 2) if (ee.x = O / 100, ee.y = ne / 100, !jn(o).length) break e;
      U(), ie(o.targets.length - 1, true);
    };
    for (let [ee, ne] of ["es", "en"].entries()) S(ne).oninput = () => {
      o.title[ee] = S(ne).value, F();
    };
    for (let ee of ["seconds", "reload", "rail", "shift", "x", "y", "r", "hp", "delay", "period", "amp"]) {
      let ne = S(ee), O = (X) => {
        let de = Number.isFinite(ne.valueAsNumber) ? ne.valueAsNumber : +ne.min, we = Math.min(+ne.max, Math.max(+ne.min, de)), ge = ee === "hp" ? Math.round(we) : we;
        ee === "seconds" || ee === "reload" || ee === "rail" || ee === "shift" ? o[ee] = ge : _()[ee] = ge, X && (ne.value = String(ge)), F();
      };
      ne.onchange = () => O(true), ne.oninput = () => {
        ne.validity.valid && ne.value !== "" && O(false);
      };
    }
    let me, _e = v("board"), re = (ee) => {
      let ne = _e.getBoundingClientRect();
      return { x: (ee.clientX - ne.left) / ne.width, y: (ee.clientY - ne.top) / ne.height };
    };
    Y.onpointerdown = (ee) => {
      let ne = ee.target.closest("button[data-index]");
      if (!ne || me || ee.button !== 0) return;
      ie(Number(ne.dataset.index)), ne.focus({ preventScroll: true }), ne.setPointerCapture(ee.pointerId);
      let O = re(ee);
      me = { id: ee.pointerId, dx: _().x - O.x, dy: _().y - O.y };
    }, Y.onpointermove = (ee) => {
      if (me?.id !== ee.pointerId) return;
      let ne = re(ee), O = _(), X = 1.2 * O.r + (O.axis === 1 ? O.amp : 0), de = 1.2 * O.r * 1.45, we = O.axis === 2 ? O.amp : 0;
      O.x = Math.max(Math.ceil(1e3 * (0.03 + X)), Math.min(Math.floor(1e3 * (0.97 - X)), Math.round((ne.x + me.dx) * 1e3))) / 1e3, O.y = Math.max(Math.ceil(1e3 * (0.18 + de + we)), Math.min(Math.floor(1e3 * (Math.min(0.79 - de, 0.645) - we)), Math.round((ne.y + me.dy) * 1e3))) / 1e3, S("x").value = String(O.x), S("y").value = String(O.y), F(false);
    }, Y.onlostpointercapture = (ee) => {
      me?.id === ee.pointerId && (me = void 0, F());
    }, Y.onclick = (ee) => {
      let ne = ee.target.closest("button[data-index]");
      ne && ie(Number(ne.dataset.index));
    };
  }
  var ud = { level: [0, 1, 2], clock: [1, 1.5, 2, 3], size: [1, 1.1, 1.2], assist: [0, 0.15, 0.3], master: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1], music: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1], sfx: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1], quality: [0, 1, 2], sens: [0.45, 0.75, 1.05, 1.4, 1.8, 2.2], dead: [0.06, 0.1, 0.16, 0.22, 0.3], mouse: [0, 2], lang: [0, 1] },
  kc = [[0.2, 0.25], [0.8, 0.27], [0.51, 0.72]];
  function dd(i, e, t, n) {
    let s = e.lang, r = (P) => Fn[P][s], a = (P, v) => s ? v : P, o = (P) => zn(P, 28), c = (P, v, S = "action", w, I) => `<button data-a="${P}" class="${S}">${w ? o(w) : ""}${v}${I ? o(I) : ""}</button>`, l = (P, v) => c(P, r(v), "menurow", void 0, "more"), h = (P, v) => c(P, r(v), "primary", "play", "arrow"), d = (P, v, S, w = "") => `<button data-a="${P}" class="tool" title="${r(v)}" aria-label\
="${r(v)}">${o(S)}${w}</button>`, u = (P, v, S = "VECTOR ZERO", w = "", I = "", _ = true) => `<section class="sheet ${w}"><div class="kicker">${S}</div><h1>${P}</h1>${v}${_ ? c("back", r("back"), "back", "back") : ""}${I ? '<div class="tip">' + I + "</div>" : ""}</section>`, f = (P) => '<div class="stack">' + P + "</div>", g = (P, v, S) => c(P, `<span>${v}</span><b>${S}</b>`, "row"), y = (P) => Math.
    round(P * 100) + "%", m = e.mouse ? a("Derecho", "Right") : a("Izquierdo", "Left"), p = Li(e.cover, s), E = Li(e.fire, s);
    switch (i) {
      case "home":
        return `<section class="home">${rh}<div class="tag">${r("intro")}</div><div class="front">
 ${c(e.checkpoint?"resumeCP":"campaign",story.title(!!e.checkpoint),"primary","play","arrow")}
 ${c("modes", r("modes"), "menurow", "game")}
 ${c("tutorial", r("tutorial"), "menurow", "cross")}
 ${c("settings", r("settings"), "menurow", "settings")}</div>
 <button data-a="station" class="camLaunch">${Wr} Webcam + TV</button><div class="topTools">${d("lang", "lang", "language", s ? "EN" : "ES")}${d("mute", "sound", e.master ? "audio" : "mute")}${document.fullscreenEnabled ? d("full", "full", "full") : ""}</div>
 <footer class="foot">${c("records", r("records"), "", "cup")}${c("editor", r("editor"), "", "edit")}${c("credits", r("credits"), "", "info")}${c("exit", r("exit"), "", "exit")}<div class="version">V 0.10.0</div></footer></section>`;
      case "modes": {
        let P = (v, S, w, I) => c(v, `<b>${r(S)}</b><span>${a(w, I)}</span>`, "", void 0, "more");
        return u(r("modes"), '<div class="list">' + P("arcade", "arcade", "Una partida de principio a fin. Sin reintentos ni curas.", "One run from start to finish. No retries or healing.") + P("pick-attack", "attack", "Una misión, tres sectores. Superá tu\
 mejor puntaje.", "One mission, three sectors. Beat your high score.") + P("duo", "duo", "Dos personas por turnos. Compartan los controles, la vida y los puntos.", "Two players take turns. Share the controls, health and score.") + P("pick-practice", "practice", "Cualquier sector, sin daño ni límite de tiempo.", "Any sector, no damage or time limit.") + P("rules", "manual", "Consultá los controle\
s, las señales y las rutas.", "Review the controls, signals and routes.") + "</div>");
      }
      case "pick":
        return u(r(n.mode), '<div class="grid">' + Mt.map((P, v) => `<button data-a="mission-${v}" ${n.mode === "campaign" && v > e.unlocked ? "disabled" : ""}><small>${yn(v + 1)}</small><b>${P.title[s]}</b><small class="end">${n.mode === "attack" ? Zi(e.records["attack." + v] || 0) : n.mode === "campaign" && v > e.unlocked ? a("BLOQUEADA", "LOCKED") : o("more")}</small></button>`).join("") + "</d\
iv>", "VECTOR ZERO", "", n.mode === "campaign" ? a("Al empezar se reemplaza el punto de control de campaña.", "Starting replaces the campaign checkpoint.") : "");
      case "scenes":
        return u(Mt[n.m].title[s], f(Mt[n.m].scenes.map((P, v) => c("scene-" + v, (v === 3 ? r("alt") : yn(v + 1)) + "  /  " + P.title[s], "menurow", void 0, "more")).join("")), r("training"), "small");
      case "records":
        return u(r("records"), '<div class="summary">' + ["campaign", "arcade", "duo"].map((P) => `<div><span>${r(P)}</span><b>${Zi(e.records[P] || 0)}</b></div>`).join("") + '</div><h2>Score attack</h2><div class="grid">' + Mt.map((P, v) => `<div class="row">${yn(v + 1)}　${P.title[s]}<b>${Zi(e.records["attack." + v] || 0)}</b></div>`).join("") + "</div>", "VECTOR ZERO", "dense");
      case "settings": {
        let P = ["access", "controls", "audio"].map((C, N) => c("tab-" + N, r(C), n.tab === N ? "selected" : "")).join(""), extra = c("studio",story.settingsName(),""), v = (C, N) => g("option-" + C, r(N), r(e[C] ? "yes" : "no")), S = (C, N, G) => g("option-" + C, r(N), "‹ " + G + " ›"), w = (C, N) => g("bind-" + C, N, n.binding === C ? a("Pulsá ahora", "Press now") : typeof e[C] == "string" ? Li(String(e[C]), s) : "B" + e[C]), I = [S("\
level", "difficulty", r(["easy", "normal", "hard"][e.level])) + S("clock", "clock", "×" + e.clock) + S("size", "size", y(e.size)) + S("assist", "assist", "+" + y(e.assist)) + v("motion", "motion") + v("flash", "flash") + v("contrast", "contrast") + v("large", "text") + v("sub", "subtitle") + S("lang", "lang", s ? "English" : "Español"), w("fire", r("fire")) + w("cover", r("cover")) + S("mouse", "\
mouse", m) + g("cal", r("cal"), a("Ajustar", "Adjust")) + v("auto", "auto") + v("toggle", "toggle") + w("padFire", r("pad") + " · " + r("fire")) + w("padCover", r("pad") + " · " + r("cover")) + S("sens", "sens", e.sens.toFixed(2)) + S("dead", "dead", y(e.dead)) + v("vibe", "rumble") + g("rules", r("manual"), "›"), S("master", "master", y(e.master)) + S("music", "music", y(e.music)) + S("sfx", "\
sfx", y(e.sfx)) + S("quality", "hifi", r(["low", "med", "high"][e.quality])) + g("default", r("reset"), a("Solo opciones", "Options only"))][n.tab], _ = n.fromGame ? a("El reloj y la dificultad cambian al iniciar el próximo sector.", "Timer and difficulty changes apply in the next sector.") : a("Los cambios se guardan automáticamente.", "Changes are saved automatically.");
        return n.binding && (_ = a("Pulsá una tecla o botón libre del dispositivo elegido. Esc cancela.", "Press an available key or button on the chosen device. Esc cancels.")), u(r("settings"), '<div class="tabs">' + P + extra + '</div><div class="options">' + I + "</div>", "VECTOR ZERO", "dense", _);
      }
      case "cal": {
        let [P, v] = kc[n.cal];
        return `<section class="sheet dense center" id="calArea"><div style="position:absolute;left:${P * 1600 - 32}px;top:${v * 900 - 32}px;color:var(--cyan);pointer-events:none">${zn("cross", 64)}</div><h2>${r("cal")} · ${n.cal + 1}/3</h2><p>${a("Tocá cada centro con el mismo mouse, lápiz o dedo.", "Tap each center with the same mouse, pen or finger.")}</p>${c("back", r("back"), "back", "back")}\
<div style="position:absolute;right:87px;bottom:48px">${c("uncal", r("reset"), "action")}</div></section>`;
      }
      case "credits":
        return u(r("credits"), `<h2>VECTOR ZERO　/　${r("intro")}</h2>
 <p>${a("Juego original de ciencia ficción. Diseño, producción y pruebas automatizadas con Codex.", "An original science-fiction game. Design, production and automated testing with Codex.")}</p>
 <p><em>${a("Arte", "Art")}</em><br>${a("Modelos, animación y escenarios generados por código. Ilustración de portada creada con OpenAI.", "Models, animation and scenery generated with code. Cover illustration created with OpenAI.")}</p>
 <p><em>${r("music")}</em><br>Faro de Nácar · Web Audio</p><p><em>${a("Tecnología", "Technology")}</em><br>Three.js · MIT　 /　 Barlow Condensed + IBM Plex Mono · OFL</p>`, "VECTOR ZERO", "small");
      case "rules":
        return u(r("manual"), `<div style="display:grid;grid-template-columns:1fr 1fr;gap:0 65px;width:1340px">
 <article><h2>${r("fire")}</h2><p>${a("Apuntá con el mouse, las flechas, el stick o el dedo. Dispará con clic " + m.toLowerCase() + ", un toque, " + E + " o B" + e.padFire + ".", "Aim with the mouse, arrows, stick or finger. Fire with a " + m.toLowerCase() + " click, tap, " + E + " or B" + e.padFire + ".")}</p>
 <h2>${r("cover")}</h2><p>${a("Usá " + p + ", el otro botón del mouse, B" + e.padCover + " o el botón inferior. La cobertura bloquea ataques y recarga. El reloj sigue.", "Use " + p + ", the other mouse button, B" + e.padCover + " or the bottom button. Cover blocks attacks and reloads. The clock runs on.")}</p>
 <h2>${r("pause")}</h2><p>Esc / B9　·　${a("Enter o B0 salta el viaje en cámara.", "Enter or B0 skips the camera move.")}</p></article>
 <article><h2>${r("danger")}</h2><p>${a("El anillo con ! marca un ataque inminente. Cubrite antes de que se cierre. Los guardianes aceleran a media vida.", "The ! ring marks a pending attack. Take cover before it closes. Guardians speed up at half health.")}</p>
 <h2>+　${r("rescue")}</h2><p>${a("Salvá al robot de la cruz (+300). Si le das, perdés 500. El prisma dorado suma 350 y 3 s. Cada error cuesta 25 y rompe la cadena.", "Save the cross bot (+300). Hitting it costs 500. Gold prisms grant 350 and 3 s. A miss costs 25 and breaks the chain.")}</p>
 <h2>${r("alt")}</h2><p>${a("En las misiones 2, 5 y 8, superá el primer sector sin errores ni daño en el 55 % del tiempo base.", "In missions 2, 5 and 8, clear the first sector without damage or misses in 55% of base time.")}</p></article></div>`, "VECTOR ZERO", "dense");
      case "paused":
        return u(r("pause"), (n.reason ? "<p>" + qs(n.reason) + "</p>" : "") + f(h("resume", "continue") + (t?.mode !== "arcade" && t?.mode !== "attack" ? l("retry", "retry") : "") + c("station", "Webcam + TV", "menurow", void 0, "more") + l("settings", "settings") + l("rules", "manual") + (t?.mode === "editor" ? l("editor", "editor") : "") + l("home", "home")), t ? r(t.mode) : "", "small", "", false);
      case "game":
        return `<button data-a="pause" aria-label="${r("pause")}" class="pause">${zn("pause", 29)}</button><button id="pedal" class="touch" aria-label="${r("cover")}"></button>`;
      case "turn":
        return u(r("player") + " " + t.player, `<h2>${Mt[t.m].title[s]}　/　${t.e.scene.title[s]}</h2><p>${a("Pasá los controles. La vida y los puntos se comparten.", "Pass the controls. Health and score are shared.")}</p>` + f(h("take", "ready") + l("home", "home")), r("turn"), "small", "", false);
      case "result": {
        let P = t, v = P.stats, S = n.won, w = P.final, I = S && w && P.m === 9 && !P.solo && P.mode !== "attack", _ = S ? I ? r("final") : P.mode === "tutorial" ? r("complete") : P.solo ? r("clear") : r("passed") : P.mode === "tutorial" && P.e.cost ? a("Rescatista perdido", "Rescue bot lost") : P.e.phase === "timeout" ? r("timeout") : r("loss"), C = (W, Y) => `<div><span>${r(W)}</span><b>${Y}</b>\
</div>`, N = P.mode === "tutorial" && P.e.cost ? a("El robot blanco con la cruz debe sobrevivir. Volvé a intentarlo.", "The white bot with a cross must survive. Please try again.") : I ? a("El núcleo de Ícaro se apagó. El tren cruzó el último puente y los rescatistas volvieron a casa.", "The core of Icarus is offline. The train crossed the last bridge and the rescue units are home.") : S && !w ?
        Mt[P.m + 1].brief[s] : S && P.mode === "tutorial" ? a("En campaña, cubrite antes de que el anillo se cierre. Con el reloj en cero termina el intento.", "In campaign, take cover before the ring closes. At zero the attempt ends.") : S ? "" : a("Usá la cobertura para bloquear el ataque y recargar los ocho pulsos.", "Take cover to block incoming attacks and recharge all eight pulses."), G = S &&
        !w ? h("next", "next") : P.mode === "tutorial" && S ? h(e.checkpoint ? "resumeCP" : "campaign", "start") : !S && !["arcade", "attack"].includes(P.mode) ? h("retry", "restart") : h("again", "again");
        return u(_, `<div class="summary">${C("score", Zi(v.score))}${C("accuracy", y(v.hits / Math.max(1, v.shots)))}${C("kills", v.kills)}${C("saved", v.saves)}${C("maxcombo", v.best)}</div><p>${N}</p>` + f(G + (P.mode === "editor" ? l("editor", "editor") : "") + l("home", "home")), r(P.mode) + "　/　" + yn(P.m + 1) + (n.record ? "　★ " + a("Nuevo récord", "New record") : ""), "", "", false);
      }
      case "exit":
        return u("VECTOR ZERO", "<p>" + a("Sesión cerrada. Podés cerrar esta pestaña.", "Session ended. You can close this tab.") + "</p>" + f(h("home", "home")), r("exit"), "small", "", false);
      case "failed":
        return u("WebGL 2", "<p>" + a("No se pudo iniciar el renderizado 3D. Abrí el HTML en un navegador con WebGL 2 y aceleración gráfica.", "Could not start 3D rendering. Open the HTML in a browser with WebGL 2 and graphics acceleration.") + "</p>", "VECTOR ZERO", "small");
      default:
        return "";
    }
  }
  var wn = document.querySelector("#stage"), tn = document.querySelector("#ui"), zc = document.querySelector("#notice"), Hc = document.querySelector("#hud"), il = document.querySelector("#world"), On = new jo(), Ur = new Qo(Hc), ln, at, Ae = lh(), lt = { tab: 0, mode: "campaign", fromGame: false, reason: "", cal: 0, device: "mouse", m: 0, won: false, record: false, binding: null }, Tt = "home", md = "\
modes", Gs = 0, el = 0, Nr = 0, Tn = 0, fd = 0, pd = Ae.master || 0.75, Wc = false, gd = false;
  try {
    gd = !!localStorage.getItem(Zr);
  } catch {
  }
  if (!gd) {
    matchMedia("(prefers-reduced-motion: reduce)").matches && (Ae.motion = false);
    try {
      let i = document.createElement("canvas").getContext("webgl2"), e = i?.getExtension("WEBGL_debug_renderer_info");
      i && e && /swiftshader|llvmpipe|software/i.test(i.getParameter(e.UNMASKED_RENDERER_WEBGL)) && (Ae.quality = 0), i?.getExtension("WEBGL_lose_context")?.loseContext();
    } catch {
    }
  }
  var Ht = (i, e) => Ae.lang ? e : i;
  function Ji(i) {
    zc.textContent = i, zc.style.opacity = "1", clearTimeout(fd), fd = window.setTimeout(() => zc.style.opacity = "0", 2400);
  }
  function Jn() {
    On.mix(Ae.master, Ae.music, Ae.sfx), ch(Ae) || Ji(Fn.nosave[Ae.lang]);
  }
  var Sn = new Kr(Ae, { play: () => Tt === "game", pause: (i) => Ws(i ? Fn.disconnected[Ae.lang] : Fn.focus[Ae.lang]), unlock: () => On.unlock(), shot: Vc, shield: _d, skip: () => at?.mode!=="campaign"&&at?.e.skip(), back: vd, move: Ix, accept: Lx, bind: () => lt.binding, binding: (i) => {
    let e = lt.binding;
    if (e) {
      if (typeof i == "string" && (e === "cover" || e === "fire") && dl(i) && i !== Ae[e === "cover" ? "fire" : "cover"]) Ae[e] = i;
      else if (typeof i == "number" && (e === "padFire" || e === "padCover") && i < 12 && i !== 8 && i !== 9 && i !== Ae[e === "padFire" ? "padCover" : "padFire"]) Ae[e] = i;
      else {
        Ji(Ht("Entrada reservada u ocupada", "Reserved or assigned input"));
        return;
      }
      lt.binding = null, Jn(), Ye("settings", "bind-" + e);
    }
  } }, Hc), Or = false, Ni = new Xr(() => Ae.lang, () => {
    Tt === "station" && Xc();
  }), xt = new Hr(() => Ae.lang, Xc, Ji), tl = new qr(xt, Ni, wn, Sn);

  const story=createStory('ve',CHAPTERS,{
    audioEngine:()=>{
      On.unlock()
      const rack=On.rack
      if(!rack)return
      return {ctx:rack.ctx,fx:rack.effects,samples:{noise:rack.noise},bus(dest){
        const gain=rack.ctx.createGain()
        gain.gain.value=0
        gain.connect(dest)
        return gain
      }}
    },
    targets:()=>Math.max(1,at.e.actors.filter(a=>a.k<20).length),
    en:()=>!!Ae.lang,volume:()=>Ae.master,effects:()=>Ae.sfx,still:()=>!Ae.motion,flash:()=>Ae.flash,quality:()=>Ae.quality,
    summary:()=>Ht("Misión ","Mission ")+(story.progress.finished?10:(Ae.checkpoint?.m??0)+1)+' / 10',
    camera:()=>xt,playing:()=>Tt==='game',pause:()=>Ws(),home:()=>{Ae.checkpoint=null;Jn();Ye('home')},
    erase:()=>{Object.assign(Ae,{unlocked:0,checkpoint:null,records:{}});Jn()},
    resetTime:()=>{el=0},pump:now=>xt.update(now),
    duck:on=>{On.mix(Ae.master,Ae.music*(on?.24:1),Ae.sfx*(on?.32:1));if(!on)tl.reset()},
    film:(t,dt,cut)=>{
      ln.draw(at.e,t,Sn.aim)
      if(Ni.open&&Ni.surface){
        const ctx=Ni.surface
        ctx.drawImage(il,0,0,1600,900)
        ctx.fillStyle='rgba(0,5,12,.82)';ctx.fillRect(0,738,1600,162)
        ctx.textAlign='center';ctx.fillStyle='#68ffe3';ctx.font='bold 30px Arial'
        ctx.fillText(cut.line.who,800,787)
        ctx.fillStyle='white';ctx.font='bold 35px Arial'
        ctx.fillText(Ht(cut.line.es,cut.line.en),800,849,1480)
      }
    }
  })
  if(location.hash==='#qa')window.storyTest={story,audio:On,input:Sn,settings:Ae,duo:()=>Hs("duo",2),get world(){return ln},start:n=>Hs('campaign',n),cam:xt,get game(){return at},get page(){return Tt}}
 
  function Xc() {
    wn.classList.toggle("tracking", xt.active), Tt === "station" && (tn.innerHTML = hl(xt, Ni.open, Or)), Tt === "game" && xt.status === "error" && Ws(xt.message);
  }
  document.addEventListener("visibilitychange", () => {
    document.hidden && xt.running && xt.stop();
  });
  function qc() {
    return Array.from(tn.querySelectorAll("button:enabled,select:enabled,input:enabled")).filter((i) => i.offsetWidth > 0);
  }
  function Ix(i) {
    if (Tt === "game") return;
    let e = qc(), t = e.indexOf(document.activeElement);
    Wc = true, wn.classList.add("nav"), e.length && e[t < 0 ? 0 : (t + e.length + i) % e.length].focus({ preventScroll: true }), On.play("nav");
  }
  function Lx() {
    let i = document.activeElement;
    tn.contains(i) && i.matches("button:enabled") ? i.click() : tn.contains(i) && i instanceof HTMLSelectElement ? (i.selectedIndex = (i.selectedIndex + 1) % i.options.length, i.dispatchEvent(new Event("change", { bubbles: true }))) : tn.contains(i) && i instanceof HTMLInputElement && ["number", "range"].includes(i.type) ? (i.stepUp(), i.dispatchEvent(new Event("input", { bubbles: true })), i.dispatchEvent(
    new Event("change", { bubbles: true }))) : qc()[0]?.click();
  }
  window.addEventListener("pointerdown", () => {
    Wc = false, wn.classList.remove("nav");
  }, true);
  function xd() {
    let i = Math.min(innerWidth / 1600, innerHeight / 900);
    wn.style.transform = "translate(" + (innerWidth - 1600 * i) / 2 + "px," + (innerHeight - 900 * i) / 2 + "px) scale(" + i + ")", ln && Tt === "game" && ln.resize();
  }
  window.addEventListener("resize", xd);
  function Ye(i, e = "") {
    i !== "station" && xt.cancelCenter(), Tt = i, tl.reset(), Sn.clear(), Gs = el = 0, document.documentElement.lang = Ae.lang ? "en" : "es", wn.classList.toggle("ingame", i === "game"), wn.classList.toggle("reduced", !Ae.motion), wn.classList.toggle("contrast", Ae.contrast), wn.classList.toggle("big", Ae.large), i === "home" && (at = void 0, lt.fromGame = false, ln?.clear()), tn.innerHTML = i ===
    "station" ? hl(xt, Ni.open, Or) : dd(i, Ae, at, lt), Ni.sync(i, wn, tn), i === "editor" && hd(tn, Ae.lang, (t, n) => {
      jn(t).length || Hs("editor", n, 0, t);
    }, () => Ye("home")), i !== "game" && (e || Wc) && (e ? tn.querySelector('[data-a="' + e + '"]') : qc()[0])?.focus({ preventScroll: true });
  }
  function Hs(i, e = 0, t = 0, n, s = false) {
    if(i==="campaign" && story.progress.pending)e=9; at = new Yr(i, Ae, e, t, n, s && Ae.checkpoint ? Ae.checkpoint : void 0), Fr();
  }
  function Fr(i = false) {
    let e = at;
    if (e.mode === "campaign" && (Ae.checkpoint = e.checkpoint, Jn()), !i && e.mode === "duo") {
      Ye("turn");
      return;
    }
    try {
      ln ??= new Jo(il), ln.load(e);
    } catch (t) {
      console.error(t), Ye("failed");
      return;
    }
    Ur.reset(), Sn.aim = { x: 0.5, y: 0.5 }, Nr = 0, Tn = 0, Ye("game"), On.play("travel"), Ur.draw(e, Sn.aim, 0);
    story.start(e.mode==="campaign"?e.m:-1,e.i)
  }
  function Vc() {
    let i = at.e;
    at.mode === "tutorial" && Tn < 2 || i.fire(Sn.aim);
  }
  function Yc() {
    Tn = 2;
    let i = at.e;
    i.rules.training = false, i.rules.level = 0;
    for (let e of i.actors) e.attack = e.interval = e.period * 1.5;
  }
  function Dx(i) {
    let e = at, t = e.e;
    !i && t.phase === "cover" && t.loaded && e.mode === "tutorial" && Tn === 1 && Yc(), t.cover(i);
  }
  function _d(i) {
    let e = at, t = e.e;
    if (Ae.toggle && !i) return;
    let n = Ae.toggle ? t.phase !== "cover" : i;
    !n && t.phase === "cover" && t.loaded && e.mode === "tutorial" && Tn === 1 && Yc(), t.cover(n);
  }
  function Ws(i = "") {
    if(story.active)return
    Tt !== "game" || !at || at.e.phase !== "rail" && !at.e.playing || (lt.reason = i, Ye("paused"));
  }
  function Gc() {
    let i = at.e;
    (!Ae.toggle || xt.active) && i.cover(false), at?.mode === "tutorial" && Tn === 1 && i.phase === "open" && Yc(), i.rules.size = Ae.size, i.rules.assist = Ae.assist, i.rules.motion = Ae.motion, Ye("game"), ln.quality !== Ae.quality && ln.load(at), ln.resize(Ae.quality);
  }
  function Nx() {
    let i = at, e = i.e.phase === "won" && !(i.mode === "tutorial" && i.e.cost);
    if (e && i.i < 2 && !i.solo) {
      i.next(), Fr();
      return;
    }
    if (lt.won = e, lt.record = false, i.competitive) {
      let t = Ae.records[i.record] || 0;
      (e || i.mode === "arcade") && i.stats.score > t && (Ae.records[i.record] = i.stats.score, lt.record = true), i.mode === "campaign" && e && (Ae.unlocked = Math.max(Ae.unlocked, Math.min(9, i.m + 1)), i.final ? Ae.checkpoint = null : Ae.checkpoint = { m: i.m + 1, i: 0, alt: false, stats: { ...i.stats, life: Math.min([8, 5, 3][Ae.level], i.stats.life + 1) } }), Jn();
    }
    e && i.final && On.play("win"), e&&i.final&&i.mode==="campaign"?story.end(()=>Ye("result")):Ye("result");
  }
  function vd() {
    if (lt.binding) {
      lt.binding = null, Ye("settings");
      return;
    }
    switch (Tt) {
      case "game":
        Ws();
        break;
      case "paused":
        Gc();
        break;
      case "station":
        Ye(Or ? "paused" : "home");
        break;
      case "settings":
        Ye(lt.fromGame ? "paused" : "home");
        break;
      case "rules":
        Ye(md);
        break;
      case "cal":
        Ye("settings");
        break;
      case "pick":
        Ye("modes");
        break;
      case "scenes":
        Ye("pick");
        break;
      case "result":
        Ye(at?.mode === "editor" ? "editor" : "home");
        break;
      case "home":
        break;
      default:
        Ye("home");
    }
  }
  var nl = [];
  function Ux(i) {
    if(i==="studio")return story.settings();if(i==="cam-center")story.cam.resetCenter()
    let [e, t] = i.split("-");
    switch (e) {
      case "station":
        Or = Tt === "paused", Ye("station");
        return;
      case "cam": {
        t === "on" ? xt.start() : t === "stop" ? xt.stop() : t === "switch" ? xt.cycle() : t === "tv" ? (Ni.toggle() || Ji(Ht("Permití las ventanas emergentes para abrir la salida de TV.", "Allow pop-ups to open the display window.")), Xc(), Ni.sync(Tt, wn, tn)) : t === "done" ? Or ? Gc() : Ye("home") : xt.configure(t);
        return;
      }
      case "back":
        vd();
        return;
      case "pause":
        Ws();
        return;
      case "resume":
        Gc();
        return;
      case "resumeCP":
        Hs("campaign", 0, 0, void 0, true);
        return;
      case "campaign":
      case "arcade":
      case "tutorial":
      case "duo":
        Hs(e);
        return;
      case "again": {
        let n = at;
        Hs(n.mode, n.solo || n.mode === "attack" ? n.m : 0, n.solo ? n.i : 0, n.custom);
        return;
      }
      case "next":
        at.next(), Fr();
        return;
      case "take":
        Fr(true);
        return;
      case "retry":
        at.restart(), Fr(true);
        return;
      case "pick":
        lt.mode = t, Ye("pick");
        return;
      case "mission":
        lt.m = +t, lt.mode === "practice" ? Ye("scenes") : Hs(lt.mode, +t);
        return;
      case "scene":
        Hs("practice", lt.m, +t);
        return;
      case "rules":
        md = Tt, Ye("rules");
        return;
      case "settings":
        lt.fromGame = Tt === "paused", lt.tab = 0, Ye("settings");
        return;
      case "tab":
        lt.tab = +t, Ye("settings", i);
        return;
      case "bind":
        lt.binding = t, Ye("settings", i);
        return;
      case "option": {
        let n = ud[t], s = Ae;
        if (n) {
          let r = Number(s[t]);
          s[t] = n.find((a) => a > r) ?? n[0];
        } else typeof s[t] == "boolean" && (s[t] = !s[t]);
        Jn(), Ye("settings", i);
        return;
      }
      case "default":
        Object.assign(Ae, $r(), { lang: Ae.lang, checkpoint: Ae.checkpoint, records: Ae.records, unlocked: Ae.unlocked }), Jn(), Ye("settings");
        return;
      case "cal":
        lt.cal = 0, nl = [], Ye("cal");
        return;
      case "uncal":
        Ae.calibration = {}, Jn(), Ye("settings");
        return;
      case "lang":
        Ae.lang = 1 - Ae.lang, Jn(), Ye("home", "lang");
        return;
      case "mute":
        Ae.master ? (pd = Ae.master, Ae.master = 0) : Ae.master = pd, Jn(), Ye("home", "mute");
        return;
      case "full":
        (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => Ji(Ht("Pantalla completa no disponible", "Full screen unavailable")));
        return;
      case "exit":
        xt.stop(), Ni.close(), ln?.clear(), at = void 0, document.fullscreenElement && document.exitFullscreen(), Ye("exit");
        return;
      case "home":
      case "credits":
      case "editor":
      case "modes":
      case "records":
        Ye(e);
        return;
    }
  }
  tn.addEventListener("click", (i) => {
    let e = i.target.closest("[data-a]")?.dataset.a;
    e && (On.unlock(), On.play("nav"), Ux(e));
  });
  tn.addEventListener("pointerdown", (i) => {
    if (Tt !== "cal" || i.target.closest("button")) return;
    i.preventDefault();
    let e = i.pointerType, t = Vr(i.clientX, i.clientY, wn.getBoundingClientRect()), n = kc[lt.cal], s = n[0] - t.x, r = n[1] - t.y;
    if (Math.abs(s) > 0.1 || Math.abs(r) > 0.1 || lt.cal && e !== lt.device) {
      Ji(Ht("Tocá el centro con el mismo dispositivo", "Use the same device and tap the center"));
      return;
    }
    lt.device = e, nl.push({ x: s, y: r }), On.play("nav"), ++lt.cal === 3 ? (Ae.calibration[e] = [nl.reduce((a, o) => a + o.x, 0) / 3, nl.reduce((a, o) => a + o.y, 0) / 3], Jn(), Ye("settings"), Ji(Ht("Calibración guardada", "Calibration saved") + " · " + e)) : Ye("cal");
  });
  il.addEventListener("webglcontextlost", (i) => {
    i.preventDefault(), Ws(Ht("Contexto gráfico interrumpido", "Graphics context lost"));
  });
  il.addEventListener("webglcontextrestored", () => {
    at && ln && ln.load(at);
  });
  function Fx() {
    let i = at, e = i.e;
    if (e.moving) return "";
    if (e.phase === "won") return e.cost ? Ht("Rescatista perdido", "Rescue bot lost") : Fn.clear[Ae.lang];
    if (i.mode === "tutorial") {
      if (xt.active) return Tn ? Tn === 1 ? Ht("2 / 3    Volvé a abrir la mano.", "2 / 3    Open your hand again.") : xt.lens.dwell ? Ht("3 / 3    Mantené la mira en los drones. Evitá la cruz.", "3 / 3    Hold aim on drones. Spare the cross.") : Ht("3 / 3    Hacé pinza para disparar. Evitá la cruz.", "3 / 3    Pinch to fire. Spare the cross.") : Ht("1 / 3    Cerrá el puño hasta cargar los 8 p\
ulsos.", "1 / 3    Make a fist until all 8 pulses reload.");
      let t = Li(Ae.cover, Ae.lang);
      return Tn ? Tn === 1 ? Ht("2 / 3    Salí de la cobertura para volver a disparar.", "2 / 3    Leave cover to enable firing.") : Ht("3 / 3    El reloj corre. Tocá o hacé clic en los drones. Evitá la cruz.", "3 / 3    Timer running. Tap or click the drones. Spare the cross.") : Ht("1 / 3    Cubrite con " + t + " o el botón inferior hasta cargar 8 pulsos.", "1 / 3    Use " + t + " or the bo\
ttom button to take cover until 8 pulses are charged.");
    }
    if(e.charged)return Ht("Enlace cargado   ·   El próximo pulso frena otro dron","Link charged   ·   Next pulse slows a second drone")
    if(e.rules.link&&e.elapsed>7&&e.elapsed<11&&e.panels.some(p=>!p.broken))return Ht("Rompé el cristal turquesa para cargar el enlace","Break turquoise glass to charge your link")
    if(e.rules.link && e.elapsed>3.5&&e.elapsed<7 && e.actors.some(a=>a.k===21&&a.life))return Ht("Prisma  ·  +3 s y pausa de los drones", "Prism  ·  +3 s and drone delay");
    return xt.active && e.elapsed < 3 ? xt.lens.dwell ? Ht("Mantené la mira para disparar   •   Puño para recargar", "Dwell to fire   •   Fist to reload") : Ht("Pinza para disparar   •   Puño para recargar", "Pinch to fire   •   Fist to reload") : i.mode === "campaign" && i.m === 0 && !i.i && e.elapsed < 4 && !e.stats.shots ? Ht("Clic o toque para disparar  •  Evitá la cruz", "Click \
or tap to fire  •  Spare the cross") : i.mode === "duo" && e.elapsed < 2 ? Fn.player[Ae.lang] + " " + i.player : "";
  }
  function yd(i) {
    if(story.frame()){el=0;requestAnimationFrame(yd);return}
    let e = el ? Math.max(0, (i - el) / 1e3) : 0;
    el = i;
    let t = Math.min(0.25, e), n = performance.now();
    if (xt.update(n), Sn.poll(t), Tt === "station" && xt.active) {
      xt.preview(tn.querySelector("#mirror"));
      let s = tn.querySelector("#camLive");
      s.textContent !== xt.label() && (s.textContent = xt.label());
    }
    if (Tt !== "game" ? tl.menu(Tt, n, tn) : at && tl.play(n, at.e, Vc, Dx, Ws), Tt === "game" && at && ln) {
      let s = at, r = s.e;
      for (Gs += t; Gs >= Xs; ) r.playing || r.moving ? (Ae.auto && Sn.triggers.size && r.ammo && r.phase === "open" && Vc(), r.update(), r.phase === "open" && !Ae.toggle && Sn.covers.size && _d(true), s.mode === "tutorial" && r.loaded && r.phase === "cover" && Tn === 0 && (Tn = 1)) : Nr += Xs, Gs -= Xs;
      for (let a of r.events.splice(0)) a.name === "shot" && (ln.fireTime = r.elapsed + r.rail + Nr + Gs), story.foley.play(a.name,a.p.x),story.stage.fx?.signal(a.name,a.p.x,a.p.y),!["charge","cascade","break"].includes(a.name)&&(On.play(a.name,a.p.x), Ur.signal(a,Ae.lang)),story.event(a.name,r.stats.combo),["kill","hit","bonus","rescue","break","cascade"].includes(a.name)&&story.stage.hit(a.p.x,a.p.y,["rescue","bonus"].includes(a.name),6.15+(1-a.p.y)*3.1), a.name === "damage" && Sn.vibrate();
      On.update(s.m, Math.max(...r.actors.map((a) => a.life ? a.warn : 0)), r.actors.some((a) => Kn(a.k) && a.life > 0), false), ln.draw(r, r.elapsed + r.rail + Nr + Gs, Sn.aim), Ur.draw(s, Sn.aim, t, Fx(), Sn.touch, xt.active), tl.draw(Ur, r), Ni.draw(il, Hc), Nr > (Ae.motion ? 0.75 : 0.36) && Nx();
    } else On.update(-1, 0, false, Tt === "paused" || Tt === "exit" || document.hidden || lt.fromGame && ["settings", "rules", "cal"].includes(Tt));
    requestAnimationFrame(yd);
  }
  // Preferencia de sesión. El silencio elegido durante el juego sí se respeta.
  const defaults=$r()
  for(const k of ["master","sfx","music"])if(Ae[k]===0)Ae[k]=defaults[k]
  xd();
  Jn();
  Ye("home");
  requestAnimationFrame(yd);
})();
