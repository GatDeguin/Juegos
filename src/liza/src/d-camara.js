/* ---------- Webcam: mano (MediaPipe) u objeto de color (sin internet) ---------- */
const LIZA_OFFLINE = !document.querySelector('[data-v="js"]').dataset.url;
class OneEuro { // filtro: suave en reposo, inmediato en el tajo
  constructor(min, beta) { this.min = min; this.beta = beta; this.x = null; this.dx = 0; }
  a(fc, dt) { const r = 2 * Math.PI * fc * dt; return r / (r + 1); }
  f(x, dt) { if (this.x === null) { this.x = x; return x; } const d = (x - this.x) / dt; this.dx += this.a(3, dt) * (d - this.dx); this.x += this.a(this.min + this.beta * Math.abs(this.dx), dt) * (x - this.x); return this.x; }
}
/* El rastreo corre en otro hilo para que nunca frene la imagen. Si el navegador no lo permite, vuelve al hilo principal. */
const RASTREO = `let H,F;const mk=async(C,fs,m,o)=>{for(const d of ['GPU','CPU']){try{return await C.createFromOptions(fs,{baseOptions:{modelAssetPath:m,delegate:d},runningMode:'VIDEO',...o})}catch(e){if(d==='CPU')throw e}}};
const ini=async c=>{for(const k in c)if(c[k] instanceof Blob)c[k]=URL.createObjectURL(c[k]);const v=await import(c.js);const fs={wasmLoaderPath:c.loader,wasmBinaryPath:c.wasm};H=await mk(v.HandLandmarker,fs,c.mano,{numHands:2,minHandDetectionConfidence:.5,minHandPresenceConfidence:.45,minTrackingConfidence:.4});try{F=await mk(v.FaceDetector,fs,c.cara,{minDetectionConfidence:.5})}catch(e){}};
const ver=(im,ts,cara)=>{const r=H.detectForVideo(im,ts);let f=null;if(cara&&F){const d=F.detectForVideo(im,ts).detections[0];f=d?d.boundingBox:0}return{l:r.landmarks,w:r.worldLandmarks,s:(r.handedness||r.handednesses||[]).map(h=>h[0]?h[0].score:1),f}};`;
const Cam = {
  mode: null, video: $('#vid'), ready: false, lefty: false, seen: false, lost: 9, half: 0, two: false, n: 0, fps: 0,
  raw: { u: .5, v: .5, s: 1, d: V(0, 1, 0), fu: .5, fv: .4, fs: .2, face: false }, cal: null, vel: V(),
  epoch:0,
  async open(epoch=this.epoch) {
    if (this.video.srcObject) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('El navegador no da acceso a la cámara desde esta página. Descargá el archivo y abrilo en Chrome, Edge o Firefox.');
    let stream
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 60, min: 15 }, facingMode: 'user' } }); }
    catch (e) { throw new Error(e.name === 'NotAllowedError' ? 'La cámara está bloqueada. Permitila desde el ícono de cámara en la barra de direcciones y volvé a intentar.' : e.name === 'NotFoundError' || e.name === 'OverconstrainedError' ? 'No encontré ninguna cámara conectada.' : e.name === 'NotReadableError' ? 'Otra aplicación está usando la cámara. Cerrala y volvé a intentar.' : 'No se pudo abrir la cámara: ' + e.message); }
    if(epoch!==this.epoch){stream.getTracks().forEach(t=>t.stop());return}
    this.video.srcObject=stream
    try {await this.video.play()}catch(e){
      stream.getTracks().forEach(t=>t.stop())
      if(this.video.srcObject===stream)this.video.srcObject=null
      if(epoch===this.epoch)throw e
    }
  },
  async start(mode, status) {
    this.stop();const id=this.epoch
    this.mode = mode; this.cal = null; this.ready = false; this.tv = 0; this.lost = 9; this.seen = false; this.busy = false; this.reset(); status('Abriendo la cámara…'); await this.open(id);if(id!==this.epoch)return;
    if (mode === 'mano' && !this.wk && !this.hands) { status(LIZA_OFFLINE ? 'Preparando el rastreador de manos…' : 'Descargando el rastreador de manos (la primera vez son unos 22 MB)…'); await (this.preparando??=this.motor().finally(()=>{this.preparando=null})); }
    if(id===this.epoch)this.ready=true;
  },
  async rutas() {
    const urls = {}, types = { js: 'text/javascript', loader: 'text/javascript', wasm: 'application/wasm' };
    for (const el of document.querySelectorAll('script[data-v]')) {
      const { v, url } = el.dataset;
      if (url) {
        urls[v] = new URL(url, document.baseURI).href;
      } else {
        const data = await (await fetch('data:;base64,' + el.textContent)).blob();
        const stream = data.stream().pipeThrough(new DecompressionStream('gzip'));
        urls[v] = new Blob([await new Response(stream).arrayBuffer()], { type: types[v] || 'application/octet-stream' });
      }
    }
    return urls;
  },
  async motor() {
    const assets = await this.rutas();
    try {
      if (typeof OffscreenCanvas === 'undefined' || !window.Worker || Opc.sinHilo) throw 0; const src = RASTREO + `onmessage=async e=>{const m=e.data;if(m.c){try{await ini(m.c);postMessage({ok:1})}catch(x){postMessage({err:String(x&&x.message||x)})}}else{let r=null;try{r=ver(m.b,m.ts,m.cara)}catch(x){}m.b.close();postMessage({r,t:m.t,epoch:m.epoch})}}`;
      const w = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' }))); await new Promise((ok, no) => { const to = setTimeout(() => no('tiempo'), 90000); w.onerror = e => { clearTimeout(to); no(e.message || 'hilo bloqueado'); }; w.onmessage = e => { clearTimeout(to); e.data.ok ? ok() : no(e.data.err); }; w.postMessage({ c: assets }); });
      w.onmessage = e => { if(e.data.epoch!==this.epoch||!this.ready)return; this.busy = false; if (e.data.r) this.llega(e.data.r, e.data.t); else this.pierde(performance.now()); }; w.onerror = () => { this.busy = false; }; this.wk = w; this.hilo = 'aparte';
    } catch (e) { this.err = String(e); try { const m = await (new Function('return (async()=>{' + RASTREO + 'return{ini,ver}})()'))(); await m.ini(assets); this.hands = m; this.hilo = 'principal'; } catch (x) { throw new Error(LIZA_OFFLINE ? 'No se pudo iniciar el rastreador de manos: ' + (x.message || x) : 'No se pudo descargar el rastreador de manos. Revisá la conexión, usá la versión sin conexión, o elegí el modo «Un objeto».'); } }
  },
  stop() {
    this.epoch++;clearTimeout(this.retry);this.rec=false;this.busy=false
    this.seen=false;this.tv=this.pt=0;this.vt=-1;this.lost=9;this.vac=true
    this.raw.face=false;this.libre=null;this.dots=null;this.blob=null;this.half=0;this.two=this.isHalf=false
    this.vel.set(0,0,0)
    const s = this.video.srcObject; if (s) s.getTracks().forEach(t => t.stop()); this.video.srcObject = null; this.ready = false; this.mode = null; },
  reset() { this.libre=null;this.F = { u: new OneEuro(1.8, 5), v: new OneEuro(1.8, 5), s: new OneEuro(1.2, .02), x: new OneEuro(1.6, 2.5), y: new OneEuro(1.6, 2.5), z: new OneEuro(1.4, 1.6), fu: new OneEuro(1.2, 3), fv: new OneEuro(1.2, 3), fs: new OneEuro(1, 3) }; this.last = null; this.vel.set(0, 0, 0); },
  /* se llama en cada cuadro del juego; procesa sólo imágenes nuevas */
  poll(now) {
    if(!this.ready)return
    const tk=this.video.srcObject?.getVideoTracks()[0]
    if(tk?.readyState==='ended'&&!this.rec){
      const id=++this.epoch
      this.rec=true;this.ready=false;this.busy=false;this.seen=false;this.lost=9
      this.vac=true;this.vel.set(0,0,0);this.video.srcObject=null
      const again=async()=>{
        if(id!==this.epoch)return
        try{
          await this.open(id)
          if(id!==this.epoch)return
          this.ready=true;this.rec=false;this.pt=this.tv=0;this.vt=-1;this.reset()
        }catch{
          if(id===this.epoch)this.retry=setTimeout(again,1600)
        }
      }
      this.retry=setTimeout(again,550);return
    }
    this.lost = this.tv ? (now - this.tv) / 1000 : 9; if (this.lost > Math.max(.5, 3 / (this.fps || 30)) && !this.vac) { this.vac = true; this.reset(); } this.seen = this.lost < Math.min(.9, Math.max(.24, 2.2 / (this.fps || 30)));
    if(!this.seen){this.libre=null;this.two=this.isHalf=false;this.half=0}
    if(this.video.readyState<2)return
    const vt = this.video.currentTime; if (vt === this.vt) return; 
    if (this.mode === 'color') { this.vt = vt; const dt = clamp((now - (this.pt || now - 33)) / 1000, .008, .2); this.pt = now; this.n++; this.fps = lerp(this.fps || 30, 1 / dt, .1); this.lat = 8; if (this.doColor(dt)) { this.tv = now; this.vac = false; } return; }
    if (this.wk) { if (this.busy) return; this.vt = vt; this.busy = true; this.ts = Math.max((this.ts || 0) + 1, Math.round(now)); const epoch=this.epoch,ts = this.ts, cara = this.n % 2 === 0; createImageBitmap(this.video, { resizeWidth: 480, resizeHeight: Math.round(480 * this.video.videoHeight / this.video.videoWidth) }).then(b=>{if(epoch!==this.epoch){b.close();return}this.wk.postMessage({b,ts,cara,t:now,epoch},[b])}).catch(()=>{if(epoch===this.epoch)this.busy=false}); }
    else { this.vt = vt; this.ts = Math.max((this.ts || 0) + 1, Math.round(now)); let r = null; try { r = this.hands.ver(this.video, this.ts, this.n % 3 === 0); } catch (e) { } if (r) this.llega(r, now); }
  },
  llega(r, t) { const now = performance.now(), dt = clamp((t - (this.pt || t - 33)) / 1000, .008, .2); this.pt = t; this.n++; this.lat = lerp(this.lat || 30, now - t, .15); this.fps = lerp(this.fps || 30, 1 / dt, .1); if (this.doHand(r, dt)) { this.tv = now; this.vac = false; } },
  pierde() { this.n++; },
  push(u, v, s, d, dt) {
    const F = this.F, R = this.raw, pu = R.u, pv = R.v; R.u = F.u.f(u, dt); R.v = F.v.f(v, dt); R.s = F.s.f(s, dt); R.d.set(F.x.f(d.x, dt), F.y.f(d.y, dt), F.z.f(d.z, dt)).normalize();
    if(this.vac||dt>.14)this.vel.set(0,0,0)
    else this.vel.lerp(_a.set((R.u-pu)/dt,(R.v-pv)/dt,0),1-Math.exp(-30*dt)).clampLength(0,2.1)
  },
  doHand(r, dt) {
    const W = this.video.videoWidth || 640, H = this.video.videoHeight || 480, asp = W / H, bw = this.wk ? 480 : W, bh = bw / asp;
    if (r.f !== null) { if (r.f) { const b = r.f, fd = dt * 2; this.raw.fu = this.F.fu.f((1 - (b.originX + b.width / 2) / bw) * asp, fd); this.raw.fv = this.F.fv.f((b.originY + b.height / 2) / bh, fd); this.raw.fs = this.F.fs.f(b.width / bh, fd); this.raw.face = true; this.faceN = this.n; } else if (this.n - (this.faceN || 0) > 30) this.raw.face = false; }
    const hs = r.l.map((l, i) => { const w = r.w[i], u = (1 - (l[0].x + l[5].x + l[17].x) / 3) * asp, v = (l[0].y + l[5].y + l[17].y) / 3; let a = 0, b = 0; for (const [p, q] of [[0, 5], [0, 17], [5, 17], [0, 9], [1, 5]]) { a += Math.hypot((l[p].x - l[q].x) * asp, l[p].y - l[q].y); b += Math.hypot(w[p].x - w[q].x, w[p].y - w[q].y); }
      return { l, u, v, s: a / Math.max(b, .02), d: V(-(w[5].x - w[17].x), -(w[5].y - w[17].y), -(w[5].z - w[17].z)).normalize() }; });
    this.dots = hs; this.libre=null; if (!hs.length) return false;
    let m = hs[0], o = hs[1];
    if (o) { let sw; if (this.cal && this.last && this.lost < .4) sw = Math.hypot(o.u - this.last.u, o.v - this.last.v) < Math.hypot(m.u - this.last.u, m.v - this.last.v); else sw = this.lefty ? o.u < m.u : o.u > m.u; if (sw) [m, o] = [o, m]; }
    this.last = m; const d = m.d.clone()
    // Separar la palma abierta del agarre. Las distancias son relativas
    // a la palma en 3D, también cuando el usuario gira la muñeca.
    let abierta=false
    if(o && this.cal && o.s>.15 && m.s>.15){
      const w=r.w[o===hs[0]?0:1]
      const radio=i=>Math.hypot(w[i].x-w[0].x,w[i].y-w[0].y,w[i].z-w[0].z)
      let largos=0
      for(const i of [8,12,16,20])if(radio(i)>radio(i-2)+.22*radio(9))largos++
      abierta=largos>=3
      if(abierta)this.libre=o
    }
    const near = o && !abierta && this.cal && m.s>.15 && Math.hypot(o.u - m.u, o.v - m.v) < .8 * m.s && Math.abs(o.v - m.v) < .42 * m.s; this.half = clamp(this.half + (near ? dt : -dt * 2), 0, .4); this.two = false;
    if (near && this.half > .15) { const du = o.u - m.u, dv = m.v - o.v, sep = Math.hypot(du, dv) / m.s; if (sep > .16) { d.set(du / m.s, dv / m.s, .34 + clamp((m.s > 0 ? o.s / m.s - 1 : 0), -.2, .6) * .9).normalize(); this.isHalf = true; } else { this.isHalf = false; this.two = true; } } else if (this.half < .05) this.isHalf = false;
    this.push(m.u, m.v, m.s, d, dt); return true;
  },
  /* --- objeto de color: centroide y eje principal de la mancha --- */
  cW: 160, cH: 120,
  grab() { if (!this.cc) { this.cc = document.createElement('canvas'); this.cc.width = this.cW; this.cc.height = this.cH; this.cg = this.cc.getContext('2d', { willReadFrequently: true }); } this.cg.drawImage(this.video, 0, 0, this.cW, this.cH); return this.cg.getImageData(0, 0, this.cW, this.cH).data; },
  chroma(r, g, b) { const y = .3 * r + .59 * g + .11 * b, k = 1 / (y + 24); return [(r - y) * k, (b - y) * k]; },
  /* dentro del círculo se queda con los píxeles más vivos: alcanza con un fibrón fino */
  sample() {
    const d = this.grab(), cx = this.cW / 2, cy = this.cH / 2, P = []; for (let y = -10; y <= 10; y++) for (let x = -10; x <= 10; x++) if (x * x + y * y < 100) { const i = ((cy + y) * this.cW + cx + x) * 4; if (d[i] + d[i + 1] + d[i + 2] < 130) continue; const c = this.chroma(d[i], d[i + 1], d[i + 2]); P.push([c[0], c[1], Math.hypot(c[0], c[1])]); }
    P.sort((p, q) => q[2] - p[2]); const n = P.length >> 2, top = P.slice(0, Math.max(n, 14)); if (top.length < 14 || top[top.length >> 1][2] < .24) return false;
    const md = k => top.map(p => p[k]).sort((p, q) => p - q)[top.length >> 1], a = md(0), b = md(1); this.key = [a, b, Math.max(.13, Math.hypot(a, b) * .38)]; this.last = this.blob = null; this.maxLen = 0; return true;
  },
  doColor(dt) {
    if (!this.key) return false; const d = this.grab(), W = this.cW, H = this.cH, [ka, kb, tol] = this.key, t2 = tol * tol, lab = this.lab || (this.lab = new Uint8Array(W * H)), stk = this.stk || (this.stk = new Int32Array(W * H));
    for (let i = 0, j = 0; j < W * H; i += 4, j++) { const c = this.chroma(d[i], d[i + 1], d[i + 2]), a = c[0] - ka, b = c[1] - kb; lab[j] = d[i] + d[i + 1] + d[i + 2] > 75 && a * a + b * b < t2 ? 1 : 0; }
    let best = null; for (let j = 0; j < W * H; j++) if (lab[j] === 1) { let n = 0, sx = 0, sy = 0, xx = 0, yy = 0, xy = 0, top = 0; stk[top++] = j; lab[j] = 2; while (top) { const q = stk[--top], x = q % W, y = q / W | 0; n++; sx += x; sy += y; xx += x * x; yy += y * y; xy += x * y; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < W && Y < H && lab[Y * W + X] === 1) { lab[Y * W + X] = 2; stk[top++] = Y * W + X; } } } const sc = this.blob ? n / (1 + Math.hypot(sx / n - this.blob.mx, sy / n - this.blob.my) / 40) : n; if (n >= 16 && (!best || sc > best.sc)) best = { n, sc, sx, sy, xx, yy, xy }; }
    this.dots = null; if (!best) { if (this.lost > .4) this.blob = null; return false; }
    const n = best.n, mx = best.sx / n, my = best.sy / n, a = best.xx / n - mx * mx, b = best.xy / n - mx * my, c = best.yy / n - my * my, q = Math.sqrt((a - c) * (a - c) / 4 + b * b), l1 = (a + c) / 2 + q, l2 = Math.max(.1, (a + c) / 2 - q); let th = .5 * Math.atan2(2 * b, a - c), ax = Math.cos(th), ay = Math.sin(th); if (ay > 0) { ax = -ax; ay = -ay; }
    if (this.blob && this.blob.ax * ax + this.blob.ay * ay < -.3) { ax = -ax; ay = -ay; } const len = Math.sqrt(12 * l1), el = Math.sqrt(l1 / l2), long = el > 1.7; const hx = long ? mx - ax * len * .42 : mx, hy = long ? my - ay * len * .42 : my; this.blob = { mx, my, ax, ay, len, long };
    this.maxLen = Math.max((this.maxLen || len) * .9995, len); const sc = Math.sqrt(n) / 60, dv = V(); if (long) { const k = clamp(len / this.maxLen, .1, 1); dv.set(-ax * k, -ay * k, .35 + Math.sqrt(1 - k * k)).normalize(); } else dv.set(0, 0, 0);
    this.isHalf = this.two = false; this.round = !long; this.push((1 - hx / W) * (W / H), hy / H, sc, long ? dv : V(0, .8, .6), dt); return true;
  },
  setNeutral(a) { const n = V(0, .8, .6), q = new THREE.Quaternion().setFromUnitVectors(a.d.clone().normalize(), n), ang = 2 * Math.acos(clamp(Math.abs(q.w), 0, 1)); if (ang > 1.35) q.slerp(new THREE.Quaternion(), 1 - 1.35 / ang); if (this.mode === 'color') q.identity(); this.cal = { u: a.u, v: a.v, s: a.s, q, fu: this.raw.fu, fv: this.raw.fv, fs: this.raw.fs, face: this.raw.face }; },
  /* vista previa espejada con el esqueleto */
  preview(cv, big) {
    const g = cv.getContext('2d'), W = cv.width, H = cv.height; if (this.video.readyState < 2) return; const va = this.video.videoWidth / this.video.videoHeight; g.save(); g.translate(W, 0); g.scale(-1, 1); g.drawImage(this.video, 0, 0, W, H); g.fillStyle = 'rgba(28,24,20,.34)'; g.fillRect(0, 0, W, H);
    const lw = W / 240; g.lineCap = 'round'; const C = [[0, 1, 2, 3, 4], [0, 5, 6, 7, 8], [5, 9, 13, 17, 0], [9, 10, 11, 12], [13, 14, 15, 16], [17, 18, 19, 20]];
    if (this.mode === 'mano' && this.dots) this.dots.forEach(h => { g.strokeStyle = h === this.last ? '#f0dcae' : '#8fa9bd'; g.lineWidth = 2.2 * lw; for (const c of C) { g.beginPath(); c.forEach((k, i) => g[i ? 'lineTo' : 'moveTo'](h.l[k].x * W, h.l[k].y * H)); g.stroke(); } });
    if (this.mode === 'color' && this.blob) { const b = this.blob, sx = W / this.cW, sy = H / this.cH; g.strokeStyle = '#f0dcae'; g.lineWidth = 4 * lw; g.beginPath(); if (b.long) { g.moveTo((b.mx - b.ax * b.len / 2) * sx, (b.my - b.ay * b.len / 2) * sy); g.lineTo((b.mx + b.ax * b.len / 2) * sx, (b.my + b.ay * b.len / 2) * sy); } else g.arc(b.mx * sx, b.my * sy, 10 * lw, 0, 7); g.stroke(); }
    if (big && this.mode === 'color' && !this.key) { g.strokeStyle = '#f0dcae'; g.lineWidth = 2.5 * lw; g.beginPath(); g.arc(W / 2, H / 2, W * .075, 0, 7); g.stroke(); }
    g.restore();
    if (this.seen && this.cal && !big) { const x = this.raw.u / va * W, y = this.raw.v * H, d = input.d; g.strokeStyle = '#fff8e6'; g.lineWidth = 3 * lw; g.beginPath(); g.moveTo(x, y); g.lineTo(x + d.x * W * .24, y - d.y * W * .24); g.stroke(); }
  }
};

/* ---------- Entrada común: posición de la mano y dirección de la hoja en ejes locales ---------- */
const input = {
  libre: V(-.24,-.66,.30), palma: V(.25,.9,.35).normalize(), guardia:0,
  mode: 'mouse', sens: 1, h: V(.16, -.28, .46), d: V(0, .8, .6), half: false, two: false, mx: .1, my: -.1, sx: .1, sy: -.1, lmb: false, rmb: false, keys: {}, mvx: 0, mvz: 0, lean: 0, duck: 0, adv: 0, swing: 0, th: 0, tt: 0, prev: V(), ok: true,
  update(dt) {
    const K = this.keys, k = c => K[c] ? 1 : 0; this.mvx = k('KeyD') + k('ArrowRight') - k('KeyA') - k('ArrowLeft'); this.mvz = (this.paso?1:0) + k('KeyW') + k('ArrowUp') - k('KeyS') - k('ArrowDown'); let lean = k('KeyE') - k('KeyQ'), duck = k('KeyC') + k('ShiftLeft'); this.adv = 0; const h = _f, d = _g; let half = false; this.mando(k);
    if (this.mode === 'mouse' || !Cam.cal) {
      this.ok = true; this.sx = damp(this.sx, this.mx, 26, dt); this.sy = damp(this.sy, this.my, 26, dt); const x = this.sx, y = this.sy; half = this.rmb || this.gL; this.tt = clamp(this.lmb || this.gR ? this.tt + dt : Math.min(this.tt, .3) - dt * 1.8, 0, .6); this.th = smooth((this.tt - .09) / .13);
      if (half) { h.set(.26 + x * .2, -.34 + y * .3, .40); d.set(-.6 + x * .45, .24 + y * .4, .8); } else { h.set(.10 + x * .46, -.27 + y * .36, .44); d.set(x * .98, .36 + y * .88, .85); }
      d.normalize(); if (this.tt > 0) { const al = smooth(this.tt / .1), a = this.th, pt = _h.set(x * 1.4, 2 * Math.tan(this.pitch || 0) + y * 1.05, 2.0); h.z -= .15 * al * (1 - a); h.lerp(_a.set(lerp(h.x, pt.x * .3 + .05, .7), lerp(h.y, pt.y * .4 - .16, .7), .8), a); d.lerp(_b.copy(pt).sub(h).normalize(), al).normalize(); }
    } else {
      const R = Cam.raw, c = Cam.cal; this.ok = Cam.seen; const s = Math.max(R.s, c.s * .4), pr = Cam.seen ? Math.min(.062, Math.max(0,Cam.lost) + (Cam.lat || 20)*.00065)*(1-smooth((Cam.lost-.045)/.125)) : 0, u = R.u + Cam.vel.x * pr, v = R.v + Cam.vel.y * pr; // predicción corta para tapar la latencia
      const g = Cam.mode === 'mano' ? 1.45 / c.s : 1.05; let x = (u - c.u) * g, y = (c.v - v) * g; const z = Cam.mode === 'mano' ? .62 * (1 - c.s / s) * 1.5 : (R.s / c.s - 1) * .5;
      if (Cam.lefty) x = -x; h.set(clamp(.12 + x, -.55, .62), clamp(-.29 + y, -.68, .34), clamp(.45 + z, .24, .80)); d.copy(R.d); half = Cam.mode === 'mano' && Cam.isHalf;
      if (Cam.mode === 'color' && Cam.round) d.set(x * 2, .4 + y * 1.8, .85); else if (!half) d.applyQuaternion(c.q); if (Cam.lefty) d.x = -d.x; if (d.z < -.1) d.z = -.1; d.normalize();
      if (!Cam.seen && Cam.lost > .35) { half=false;lean=0;duck=0;this.adv=0;h.set(.14, -.28, .44); d.set(-.05, .75, .6).normalize(); }
      if (c.face && R.face) { const m = .16 / c.fs, dx = (R.fu - c.fu) * m * 1.6, dy = (R.fv - c.fv) * m * 1.5, q = R.fs / c.fs; lean += clamp(dx / .3, -1.2, 1.2) * (Cam.lefty ? -1 : 1); duck += clamp(dy / .3, 0, 1); this.adv = q > 1.12 ? Math.min(1, (q - 1.12) * 5) : q < .88 ? Math.max(-1, (q - .88) * 6) : 0; if (Math.abs(lean) > .75) this.mvx += Math.sign(lean) * (Math.abs(lean) - .75) * 1.6; }
    }
    // La segunda mano sólo guía la guardia libre. Al cerrarse, el arma
    // vuelve a dirigir ambas muñecas. Retirar la mano relaja el brazo.
    const o=this.mode==='cam'&&Cam.mode==='mano'&&Cam.seen&&!half&&!Cam.two&&Cam.libre
    this.guardia=damp(this.guardia,o?1:0,o?17:9,dt)
    if(o){
      const c=Cam.cal, k=Cam.lefty?-1:1
      const local=_a.set(clamp(.12+k*(o.u-c.u)*1.18/c.s,-.58,.045),
        clamp(-.29+(c.v-o.v)*1.18/c.s,-.64,.08),
        clamp(.38+.72*(1-c.s/o.s),.20,.63))
      this.libre.lerp(local,1-Math.exp(-19*dt))
      const l=o.l,dx=k*(l[0].x-l[9].x)*((Cam.video.videoWidth||640)/(Cam.video.videoHeight||480))
      this.palma.lerp(_a.set(dx,l[0].y-l[9].y,.035).normalize(),1-Math.exp(-15*dt)).normalize()
    }
    // asistencia de tajo: cuanto más rápida la mano, más se tiende la hoja hacia el rival
    const sp = Math.hypot(h.x - this.prev.x, h.y - this.prev.y) / Math.max(dt, .004); this.prev.copy(h); this.swing = damp(this.swing, sp, sp > this.swing ? 22 : 6, dt); const a = clamp((this.swing - .9) / 2.6, 0, 1) * (half ? .3 : 1); if (a > 0) { d.lerp(_a.set(d.x * .7, d.y * .55, 1), a * .6).normalize(); h.z = Math.min(.8, h.z + a * .2); }
    this.h.lerp(h, 1 - Math.exp(-40 * dt)); this.d.lerp(d, 1 - Math.exp(-40 * dt)).normalize(); this.half = half; this.two = this.mode==='cam'&&Cam.seen&&Cam.two; this.lean = damp(this.lean, clamp(lean, -1.2, 1.2), 11, dt); this.duck = damp(this.duck, clamp(duck + (this.gD || 0), 0, 1), 11, dt);
  },
  /* mando estándar: palanca derecha = mano, RT estocada, LT media espada, izquierda moverse */
  mando() { this.gL = this.gR = false; this.gD = 0; const g = navigator.getGamepads && [...navigator.getGamepads()].find(p => p && p.mapping === 'standard'); if (!g){this.pad=null;return} const z = v => Math.abs(v) < .14 ? 0 : v, x = z(g.axes[2]), y = z(g.axes[3]); this.pad = g; if (x || y || this.pu) { this.mx = clamp(x * 1.05, -1, 1); this.my = clamp(-y * 1.05, -1, 1); this.pu = !!(x || y); } this.mvx += z(g.axes[0]); this.mvz -= z(g.axes[1]); const b = i => g.buttons[i] && g.buttons[i].value > .35; this.gR = b(7); this.gL = b(6); this.gD = b(1) || b(10) ? 1 : 0; for (const [i, f] of [[9, 'pausa'], [0, 'ok'], [3, 'foto']]) { const q = b(i); if (q && !(this.pb || (this.pb = {}))[i]) Game.boton(f); (this.pb || (this.pb = {}))[i] = q; } }
};
